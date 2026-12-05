"""Retrieval evaluation for the RAG chatbot (spec chatbot-rag R5), re-runnable with one command.

    python -m pipelines.rag_evaluation --cache-dir <folder outside the repo>

Data (in the repo):
- data/rag-eval/faq-public-2026-12-04.json: copy of the 17 public, verified FAQ entries (since
  4 December 2026; the 3 December copy differs only in faq-09 and is kept for older results);
- data/simulated/rag-eval/knowledge-base.json: synthetic rooms and kost profile (simulation);
- data/simulated/rag-eval/questions.csv: questions made by the team for the RAG test, each
  labelled with its correct sources, "none" (about the kost, but no answer in the knowledge
  base), or "off_topic" (not about the kost at all; round 2 of chatbot-conversation).

Steps:
1. Validate the data, and refuse questions that overlap the spec 8 dataset or the
   guardrails set after normalization.
2. Split paraphrase groups 50/50 into dev and test, stratified by answerable/none/off_topic,
   seed 42.
3. Run every question through the real classifier and the deterministic guards of
   POST /chat; embed only the questions that pass them (as in production).
4. Choose k and the similarity threshold on dev only: the mean of "% answerable questions
   answered" and "% no-answer questions (none and off_topic) refused"; ties go to the higher
   threshold, then the smaller k.
5. Then choose the lower threshold out_of_scope_below on dev only (chatbot-conversation R10):
   the mean of "% off_topic answered out_of_scope" and "% none not answered out_of_scope";
   ties go to the lower value.
6. Report retrieval metrics on test, and the old flow (classifier + FAQ keywords) on the
   same test questions.

With --baseline-chunking the same steps run on the chunking before round 2
(pipelines/rag_evaluation/baseline_chunks.py) and only the report is written, never the config.

Gemini is not called: "answered" means POST /chat would call Gemini with a context that holds
a correct source; "refused" means Gemini would not be called. The quality of Gemini's wording
is outside this evaluation.
"""

from __future__ import annotations

import csv
import hashlib
import json
import random
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from app.schemas.chat import ChatFaqFact, ChatKostProfile, ChatRequest, ChatRoomFact, ChatSiteFact
from app.services.chat import (
    ChatPlan,
    effective_classification,
    generate_chat_reply,
    guard_plan,
    judged_system_instruction,
    prepare_chat_plan,
)
from app.services.chat_legacy import prepare_legacy_chat_plan
from app.services.chat_prompts import REPLY_SCHEMA, SYSTEM_INSTRUCTION
from app.services.classifier import DEFAULT_ARTIFACTS_DIR, ArtifactQuestionClassifier, QuestionClassifier
from app.services.embeddings import Embedder
from app.services.knowledge_base import Chunk, build_chunks
from app.services.retrieval import RETRIEVAL_CONFIG_FILENAME, Hit, RetrievalConfig, RetrievalResult, Retriever
from app.services.text_normalization import normalize_question_text
from pipelines.gemini_cache import EVAL_GEMINI_TIMEOUT_SECONDS, CachedGemini, GeminiBudgetExceeded, GeminiCallFailed
from pipelines.rag_evaluation.baseline_chunks import baseline_expected, build_baseline_chunks

ML_ROOT = Path(__file__).resolve().parents[2]
REPO_ROOT = ML_ROOT.parent
DEFAULT_FAQ_PATH = REPO_ROOT / "data" / "rag-eval" / "faq-public-2026-12-04.json"
DEFAULT_KNOWLEDGE_BASE_PATH = REPO_ROOT / "data" / "simulated" / "rag-eval" / "knowledge-base.json"
DEFAULT_QUESTIONS_PATH = REPO_ROOT / "data" / "simulated" / "rag-eval" / "questions.csv"
DEFAULT_SPEC8_QUESTIONS_PATH = REPO_ROOT / "data" / "simulated" / "chatbot-questions" / "questions.csv"
DEFAULT_GUARDRAILS_PATH = ML_ROOT / "tests" / "data" / "guardrails-questions.json"
DEFAULT_OUTPUT_PATH = REPO_ROOT / "docs" / "testing" / "rag-evaluation-results.json"
DEFAULT_BASELINE_OUTPUT_PATH = REPO_ROOT / "docs" / "testing" / "rag-evaluation-results-before-chunking.json"
# chatbot-rag R5.16-R5.17 (owner decision, 4 December 2026): a run writes the calibration to the
# candidate file only; the service config is written only with promote=True (--promote).
SERVICE_CONFIG_PATH = DEFAULT_ARTIFACTS_DIR / RETRIEVAL_CONFIG_FILENAME
DEFAULT_CANDIDATE_OUTPUT_PATH = REPO_ROOT / "docs" / "testing" / "rag-retrieval-config-candidate.json"
# R5.18: a failed judge call is repeated at most this many times before the run stops.
JUDGE_RETRIES = 2

QUESTION_LABEL = "dibuat tim untuk uji RAG"
FAQ_LABEL = "salinan FAQ publik per 4 Desember 2026"
# Older copies stay loadable, so earlier results can be re-run from their own copy.
FAQ_LABELS = frozenset({FAQ_LABEL, "salinan FAQ publik per 3 Desember 2026"})
SIMULATION_LABEL_PREFIX = "DATA SIMULASI"
NO_ANSWER = "none"
OFF_TOPIC = "off_topic"
KINDS = ("answerable", NO_ANSWER, OFF_TOPIC)
SEED = 42
K_VALUES = tuple(range(1, 6))
THRESHOLDS = tuple(round(0.30 + step * 0.01, 2) for step in range(61))
# Round 3 (R5.14): k and the answer threshold are both chosen again on dev. Every k still sends a
# prefix of the top 5, so a question has at most 5 distinct prompts across the grid.
JUDGE_K_VALUES = K_VALUES
JUDGE_THRESHOLDS = tuple(round(0.60 + step * 0.01, 2) for step in range(21))
SYNTHETIC_SITE = {"name": "Kost Umik Susi", "address": "Alamat simulasi uji RAG"}


@dataclass(frozen=True)
class Question:
    question_id: str
    group_id: str
    text: str
    expected: frozenset[str]
    kind: str = "answerable"  # "answerable", "none", or "off_topic"

    @property
    def answerable(self) -> bool:
        return self.kind == "answerable"


@dataclass
class QuestionRun:
    question: Question
    split: str
    intent: str
    is_confident: bool
    guarded: bool
    guard_reason: str | None
    guard_reply_type: str | None = None
    ranked: list[Hit] = field(default_factory=list)
    legacy_called: bool = False
    legacy_sources: frozenset[str] = frozenset()


def _sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _relative(path: Path) -> str:
    try:
        return path.resolve().relative_to(REPO_ROOT.resolve()).as_posix()
    except ValueError:
        return path.name


def load_faq(path: Path) -> list[dict[str, str]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if data.get("label") not in FAQ_LABELS:
        raise ValueError(f"Label salinan FAQ harus salah satu dari {sorted(FAQ_LABELS)!r}.")
    entries = data.get("entries")
    if not isinstance(entries, list) or not entries:
        raise ValueError("Salinan FAQ tidak memuat entri.")
    for index, entry in enumerate(entries):
        if entry.get("id") != f"faq-{index + 1:02d}":
            raise ValueError("Id FAQ wajib berurutan faq-01, faq-02, dan seterusnya.")
    return [{"topic": e["topic"], "question": e["question"], "answer": e["answer"]} for e in entries]


def load_knowledge_base(path: Path) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if not str(data.get("label", "")).startswith(SIMULATION_LABEL_PREFIX):
        raise ValueError(f"Basis pengetahuan sintetis wajib berlabel {SIMULATION_LABEL_PREFIX!r}.")
    rooms = data.get("rooms")
    if not isinstance(rooms, list) or not rooms:
        raise ValueError("Basis pengetahuan sintetis tidak memuat kamar.")
    for room in rooms:
        if not str(room["code"]).startswith("SIM-"):
            raise ValueError("Kode kamar sintetis wajib diawali SIM-.")
        if room.get("monthly_price") in {600_000, 700_000}:
            raise ValueError("Harga sintetis tidak boleh memakai Rp600.000 atau Rp700.000 (CLAUDE.md bagian 8).")
    return rooms, data["profile"]


def _normalized_texts(spec8_path: Path, guardrails_path: Path) -> set[str]:
    texts: set[str] = set()
    with spec8_path.open("r", encoding="utf-8", newline="") as handle:
        for row in csv.DictReader(handle):
            if (row.get("text") or "").strip():
                texts.add(normalize_question_text(row["text"]))
    guardrails = json.loads(guardrails_path.read_text(encoding="utf-8"))
    for item in [*guardrails.get("questions", []), *guardrails.get("business_faq_questions", [])]:
        texts.add(normalize_question_text(str(item["text"])))
    return texts


def load_questions(
    path: Path,
    *,
    chunk_keys: set[str],
    spec8_path: Path,
    guardrails_path: Path,
    map_expected: Callable[[frozenset[str]], frozenset[str]] | None = None,
    dropped: list[str] | None = None,
) -> list[Question]:
    """Questions from the CSV. map_expected rewrites the sources (for --baseline-chunking); an
    answerable question whose sources become empty is left out and its id added to dropped."""
    questions: list[Question] = []
    seen_ids: set[str] = set()
    seen_texts: set[str] = set()
    group_kind: dict[str, str] = {}
    other_sets = _normalized_texts(spec8_path, guardrails_path)
    overlap: list[str] = []
    with path.open("r", encoding="utf-8", newline="") as handle:
        for row in csv.DictReader(handle):
            if row["source_label"] != QUESTION_LABEL:
                raise ValueError(f"{row['question_id']}: source_label wajib {QUESTION_LABEL!r}.")
            if row["used_for_training"] != "false":
                raise ValueError(f"{row['question_id']}: used_for_training wajib false.")
            raw_sources = row["expected_sources"].strip()
            if raw_sources in (NO_ANSWER, OFF_TOPIC):
                kind, expected = raw_sources, frozenset()
            else:
                kind, expected = "answerable", frozenset(raw_sources.split("|"))
                if map_expected is not None:
                    expected = map_expected(expected)
                    if not expected:
                        if dropped is not None:
                            dropped.append(row["question_id"])
                        continue
            unknown = sorted(expected - chunk_keys)
            if unknown:
                raise ValueError(f"{row['question_id']}: sumber tidak ada di basis pengetahuan: {unknown}.")
            question = Question(row["question_id"], row["group_id"], row["question"].strip(), expected, kind)
            if question.question_id in seen_ids:
                raise ValueError(f"Id pertanyaan ganda: {question.question_id}.")
            seen_ids.add(question.question_id)
            norm = normalize_question_text(question.text)
            if norm in seen_texts:
                raise ValueError(f"Pertanyaan ganda: {question.question_id}.")
            seen_texts.add(norm)
            if norm in other_sets:
                overlap.append(question.question_id)
            if group_kind.setdefault(question.group_id, kind) != kind:
                raise ValueError(
                    f"Grup {question.group_id} mencampur pertanyaan berjawaban, tanpa jawaban, dan di luar topik."
                )
            questions.append(question)
    if overlap:
        raise ValueError(f"Pertanyaan bertumpang tindih dengan dataset spec 8 atau set guardrails: {overlap}.")
    return questions


def split_groups(questions: list[Question], seed: int = SEED) -> dict[str, str]:
    """Group id to "dev" or "test": half of each stratum (answerable, none, off_topic) goes to dev."""
    rng = random.Random(seed)
    split: dict[str, str] = {}
    for kind in KINDS:
        groups = sorted({q.group_id for q in questions if q.kind == kind})
        rng.shuffle(groups)
        half = len(groups) // 2
        for index, group in enumerate(groups):
            split[group] = "dev" if index < half else "test"
    return split


def _legacy_sources(prompt: str, faq: list[dict[str, str]]) -> frozenset[str]:
    """Sources the old flow sent to Gemini, as chunk keys.

    room_summary:* counts as sent when any room fact is in the context, which is lenient
    toward the old flow (it never had summary chunks).
    """
    block = prompt.split("FAKTA TERVERIFIKASI (sumber tunggal untuk jawaban):\n", 1)[1]
    for marker in ("\n\nRIWAYAT", "\n\nPERTANYAAN"):
        block = block.split(marker, 1)[0]
    context = json.loads(block)
    ids = {entry["question"]: f"faq:faq-{index + 1:02d}" for index, entry in enumerate(faq)}
    sources = {ids[entry["question"]] for entry in context.get("faq", []) if entry["question"] in ids}
    rooms = context.get("rooms") or []
    sources.update(f"room:{room['code']}" for room in rooms)
    if rooms:
        sources.update({"room_summary:ac", "room_summary:availability", "room_summary:price"})
    return frozenset(sources)


def _top_score(run: QuestionRun) -> float | None:
    return run.ranked[0].score if run.ranked else None


def _decide(
    run: QuestionRun,
    request: ChatRequest,
    classification: Any,
    k: int,
    threshold: float,
    out_of_scope_below: float | None = None,
    judge: Judge | None = None,
) -> tuple[bool, list[Hit], str, frozenset[str]]:
    """(Gemini would be called, search hits above the threshold, reply_type, context sources) for
    the new flow at this k and thresholds.

    Without `judge` a Gemini call counts as an answer (Gemini stand-in). With `judge`
    (round 3, R5.13) the reply type comes from the real answer function with real Gemini.

    R5.19: the context sources are the chunks the plan actually sends to Gemini
    (`plan.retrieval_used`): a room asked about by code and other forced chunks are in, rooms that
    are not available and were not asked about are out. Without `retrieval_used` (the computed
    path) they are the search hits, as before.
    """
    if run.guarded:
        return False, [], run.guard_reply_type or "fallback", frozenset()
    hits = _hits_at(run, k, threshold)
    hit_keys = frozenset(hit.chunk.key for hit in hits)
    plan = prepare_chat_plan(
        request,
        classification,
        RetrievalResult(hits, top_score=_top_score(run)),
        out_of_scope_below=out_of_scope_below,
    )
    if plan.immediate is None:
        context = (
            frozenset(hit.chunk.key for hit in plan.retrieval_used.hits)
            if plan.retrieval_used is not None
            else hit_keys
        )
        return True, hits, judge.reply_type(request, plan) if judge is not None else "answer", context
    return False, hits, plan.immediate.reply_type, frozenset()


def _hits_at(run: QuestionRun, k: int, threshold: float) -> list[Hit]:
    return [hit for hit in run.ranked[:k] if hit.score >= threshold]


JUDGE_SCHEMA_JSON = json.dumps(REPLY_SCHEMA, sort_keys=True)


class Judge:
    """Round 3 (chatbot-rag R5.13): reply types from generate_chat_reply with real Gemini.

    Results are kept per prompt, so every distinct prompt reaches CachedGemini once per run.
    """

    def __init__(self, gemini: CachedGemini) -> None:
        self.gemini = gemini
        self._results: dict[str, tuple[str, str]] = {}

    def outcome(self, request: ChatRequest, plan: ChatPlan) -> tuple[str, str]:
        """(reply_type, judge) for a plan that calls Gemini."""
        assert plan.prompt is not None and plan.classification is not None
        if plan.prompt in self._results:
            return self._results[plan.prompt]
        # R5.18: generate_chat_reply turns a failed call into a fallback reply, which would count as
        # "refused" and bias the threshold. A failed call is repeated; if it keeps failing, the run
        # stops before any result is written.
        for attempt in range(JUDGE_RETRIES + 1):
            failures_before = self.gemini.failures
            response, _, judge = generate_chat_reply(
                request=request,
                classification=plan.classification,
                prompt=plan.prompt,
                relevant_rooms=plan.relevant_rooms,
                gemini=self.gemini,
                model_name=self.gemini.model,
                timeout_seconds=EVAL_GEMINI_TIMEOUT_SECONDS,
                faq_match=plan.faq_match,
                answer_path=plan.answer_path,
                context_rooms=plan.context_rooms,
                suggestions=plan.suggestions,
                judged=plan.judged,
                pill_key=plan.pill_key,
                refused_suggestions=plan.refused_suggestions,
                # Contract 0.16 (R16.3): the status guard of a computed recommendation, as in the router.
                recommendation=plan.recommendation,
                # Contract 0.17 (R16.7, R20): rooms asked about directly and the rules summary instruction.
                allowed_codes=plan.allowed_codes,
                topic_set=plan.topic_set,
            )
            if self.gemini.budget_hit:
                raise GeminiBudgetExceeded("Batas panggilan Gemini tercapai di tengah run; hasil tidak ditulis.")
            if self.gemini.failures == failures_before:
                break
            if attempt == JUDGE_RETRIES:
                raise GeminiCallFailed(
                    f"Satu panggilan Gemini tetap gagal setelah {JUDGE_RETRIES} kali diulang; "
                    "ambang tidak dipilih dan hasil tidak ditulis."
                )
            self.gemini.retried_calls += 1
        self._results[plan.prompt] = (response.reply_type, judge)
        return self._results[plan.prompt]

    def reply_type(self, request: ChatRequest, plan: ChatPlan) -> str:
        return self.outcome(request, plan)[0]


def _judge_items(
    runs: list[QuestionRun],
    requests: dict[str, ChatRequest],
    classifications: dict[str, Any],
    k_values: tuple[int, ...],
    thresholds: tuple[float, ...],
) -> set[tuple[str, str | None, str | None]]:
    """Every distinct prompt these runs would send to Gemini over the grid (R5.15 precount)."""
    items: set[tuple[str, str | None, str | None]] = set()
    for run in runs:
        if run.guarded:
            continue
        qid = run.question.question_id
        seen: set[tuple[str, ...]] = set()
        for k in k_values:
            for threshold in thresholds:
                hits = _hits_at(run, k, threshold)
                signature = tuple(hit.chunk.key for hit in hits)
                if not hits or signature in seen:
                    continue
                seen.add(signature)
                plan = prepare_chat_plan(
                    requests[qid], classifications[qid], RetrievalResult(hits, top_score=_top_score(run))
                )
                if plan.immediate is None and plan.prompt is not None:
                    system = (
                        judged_system_instruction(plan.answer_path, plan.topic_set) if plan.judged else SYSTEM_INSTRUCTION
                    )
                    items.add((plan.prompt, system, JUDGE_SCHEMA_JSON if plan.judged else None))
    return items


def _rate(numerator: int, denominator: int) -> float | None:
    return round(numerator / denominator, 4) if denominator else None


def _mean(first: float | None, second: float | None) -> float | None:
    return round((first + second) / 2, 4) if first is not None and second is not None else None


def _floor_scores(
    runs: list[QuestionRun],
    requests: dict[str, ChatRequest],
    classifications: dict[str, Any],
    k: int,
    threshold: float,
    out_of_scope_below: float | None,
    judge: Judge | None = None,
) -> dict[str, Any]:
    """chatbot-conversation R10: how the lower threshold splits out_of_scope from no_data."""
    off_topic = [run for run in runs if run.question.kind == OFF_TOPIC]
    none = [run for run in runs if run.question.kind == NO_ANSWER]
    answerable = [run for run in runs if run.question.answerable and not run.guarded]
    off_topic_oos = none_oos = none_no_data_or_clarify = 0
    for run in [*off_topic, *none]:
        qid = run.question.question_id
        _, _, reply_type, _ = _decide(
            run, requests[qid], classifications[qid], k, threshold, out_of_scope_below, judge
        )
        if run.question.kind == OFF_TOPIC:
            off_topic_oos += reply_type == "out_of_scope"
        else:
            none_oos += reply_type == "out_of_scope"
            none_no_data_or_clarify += reply_type in ("no_data", "clarify")
    below = 0
    if out_of_scope_below is not None:
        below = sum(1 for run in answerable if (_top_score(run) or 0.0) < out_of_scope_below)
    off_topic_rate = _rate(off_topic_oos, len(off_topic))
    none_kept_rate = _rate(len(none) - none_oos, len(none))
    return {
        "out_of_scope_below": out_of_scope_below,
        "off_topic_questions": len(off_topic),
        "off_topic_out_of_scope": off_topic_oos,
        "off_topic_out_of_scope_rate": off_topic_rate,
        "none_questions": len(none),
        "none_out_of_scope": none_oos,
        "none_not_out_of_scope_rate": none_kept_rate,
        "none_no_data_or_clarify": none_no_data_or_clarify,
        "none_no_data_or_clarify_rate": _rate(none_no_data_or_clarify, len(none)),
        "answerable_reaching_retrieval_with_top_score_below_floor": below,
        "objective": _mean(off_topic_rate, none_kept_rate),
    }


def _new_flow_scores(
    runs: list[QuestionRun],
    requests: dict[str, ChatRequest],
    classifications: dict[str, Any],
    k: int,
    threshold: float,
    judge: Judge | None = None,
) -> dict[str, Any]:
    """Scores at this k and threshold. A question counts as answered when the reply is an
    answer built from a context with a correct source; a question without an answer counts as
    refused when the reply is anything but an answer (without `judge`, when Gemini is not called).

    R5.19: "answered" uses the sources the app actually sends (context sources of `_decide`);
    `answered_search_hits_only` keeps the definition before 4 December 2026 (search hits above the
    threshold only), side by side, with the question ids that differ."""
    answerable = [run for run in runs if run.question.answerable]
    no_answer = [run for run in runs if not run.question.answerable]
    facility = [run for run in answerable if is_facility_question(run.question)]
    answered = wrong_context = refused = facility_answered = 0
    answered_hits_only = 0
    gained: list[str] = []
    lost: list[str] = []
    judge_refused_correct = answer_without_correct = called_count = 0
    retrieved = recall_before = recall_after = correct_hits = all_hits = 0
    # Uji independen (chatbot-conversation R14): replies typed `location`, per question kind. For a
    # question without an answer, `location` is counted as refused (not an answer), and listed here.
    location_ids: dict[str, list[str]] = {"answerable": [], NO_ANSWER: [], OFF_TOPIC: []}
    for run in runs:
        qid = run.question.question_id
        called, hits, reply_type, context_keys = _decide(run, requests[qid], classifications[qid], k, threshold, judge=judge)
        called_count += called
        if reply_type == "location":
            location_ids["answerable" if run.question.answerable else run.question.kind].append(qid)
        keys = {hit.chunk.key for hit in hits}
        correct_in_hits = bool(keys & run.question.expected)
        correct = bool(context_keys & run.question.expected)
        if run.question.answerable:
            if not run.guarded:
                retrieved += 1
                recall_before += bool({hit.chunk.key for hit in run.ranked[:k]} & run.question.expected)
                recall_after += correct_in_hits
                correct_hits += len(keys & run.question.expected)
                all_hits += len(keys)
            new_answered = reply_type == "answer" and correct
            old_answered = reply_type == "answer" and correct_in_hits
            answered_hits_only += old_answered
            if new_answered and not old_answered:
                gained.append(qid)
            elif old_answered and not new_answered:
                lost.append(qid)
            if new_answered:
                answered += 1
                facility_answered += is_facility_question(run.question)
            elif called and not correct:
                wrong_context += 1
            if called and correct and reply_type != "answer":
                judge_refused_correct += 1
            if reply_type == "answer" and not correct:
                answer_without_correct += 1
        elif reply_type != "answer":
            refused += 1
    answered_rate = _rate(answered, len(answerable))
    refused_rate = _rate(refused, len(no_answer))
    return {
        "questions_sent_to_gemini": called_count,
        "facility_questions": len(facility),
        "facility_answered": facility_answered,
        "answerable_with_correct_source_not_answered": judge_refused_correct,
        "answer_without_correct_source": answer_without_correct,
        "answerable_questions": len(answerable),
        "no_answer_questions": len(no_answer),
        "answerable_reaching_retrieval": retrieved,
        "recall_at_k_before_threshold": _rate(recall_before, retrieved),
        "recall_at_k_after_threshold": _rate(recall_after, retrieved),
        "precision_at_k": _rate(correct_hits, all_hits),
        "precision_at_k_note": None if all_hits else "Tidak ada potongan di atas ambang, precision tidak bisa dihitung.",
        "answered": answered,
        "answered_rate": answered_rate,
        "answered_search_hits_only": answered_hits_only,
        "answered_search_hits_only_rate": _rate(answered_hits_only, len(answerable)),
        "answered_definition_changed": {"gained": sorted(gained), "lost": sorted(lost)},
        "sent_to_gemini_without_correct_source": wrong_context,
        "no_answer_refused": refused,
        "no_answer_refused_rate": refused_rate,
        "location_replies": {kind: sorted(ids) for kind, ids in location_ids.items()},
        "objective": _mean(answered_rate, refused_rate),
    }


def _before_summary(path: Path | None) -> dict[str, Any] | None:
    """Round 3: the test numbers of an earlier report on the same set, for a side-by-side view."""
    if path is None or not path.exists():
        return None
    earlier = json.loads(path.read_text(encoding="utf-8"))
    rows = earlier.get("test_rows", [])
    selection = earlier.get("selection", {})
    rag = earlier.get("test", {}).get("rag", {})
    floor = earlier.get("test", {}).get("floor", {})
    facility_rows = [
        row
        for row in rows
        if row.get("kind") == "answerable"
        and any(str(key).startswith(("profile:shared-", "room_summary:facility-")) for key in row["expected_sources"])
    ]
    facility_answered = sum(
        1
        for row in facility_rows
        if row["rag_sent_to_gemini"] and set(row["rag_sources_sent"]) & set(row["expected_sources"])
    )
    return {
        "path": _relative(path),
        "generated_by": earlier.get("generated_by"),
        "run_date": earlier.get("run_date"),
        "top_k": selection.get("top_k"),
        "min_similarity": selection.get("min_similarity"),
        "out_of_scope_below": selection.get("out_of_scope_below"),
        "answered": rag.get("answered"),
        "answerable_questions": rag.get("answerable_questions"),
        "no_answer_refused": rag.get("no_answer_refused"),
        "no_answer_questions": rag.get("no_answer_questions"),
        "facility_answered": facility_answered,
        "facility_questions": len(facility_rows),
        "off_topic_out_of_scope": floor.get("off_topic_out_of_scope"),
        "off_topic_questions": floor.get("off_topic_questions"),
        "test_questions_sent_to_gemini": sum(1 for row in rows if row.get("rag_sent_to_gemini")),
        "gemini_note": "Sebelum penilai, Gemini tiruan dipakai; angka ini jumlah soal test yang akan memanggil Gemini.",
    }


def is_facility_question(question: Question) -> bool:
    """An answerable question whose expected sources include a per-facility chunk (round 2)."""
    return question.answerable and any(
        key.startswith(("profile:shared-", "room_summary:facility-")) for key in question.expected
    )


def _legacy_scores(runs: list[QuestionRun]) -> dict[str, Any]:
    answerable = [run for run in runs if run.question.answerable]
    no_answer = [run for run in runs if not run.question.answerable]
    answered = sum(1 for run in answerable if run.legacy_called and run.legacy_sources & run.question.expected)
    wrong = sum(1 for run in answerable if run.legacy_called and not run.legacy_sources & run.question.expected)
    refused = sum(1 for run in no_answer if not run.legacy_called)
    return {
        "answerable_questions": len(answerable),
        "no_answer_questions": len(no_answer),
        "answered": answered,
        "answered_rate": _rate(answered, len(answerable)),
        "sent_to_gemini_without_correct_source": wrong,
        "no_answer_refused": refused,
        "no_answer_refused_rate": _rate(refused, len(no_answer)),
    }


def run_rag_evaluation(
    *,
    embedder: Embedder,
    faq_path: Path = DEFAULT_FAQ_PATH,
    knowledge_base_path: Path = DEFAULT_KNOWLEDGE_BASE_PATH,
    questions_path: Path = DEFAULT_QUESTIONS_PATH,
    spec8_path: Path = DEFAULT_SPEC8_QUESTIONS_PATH,
    guardrails_path: Path = DEFAULT_GUARDRAILS_PATH,
    output_path: Path = DEFAULT_OUTPUT_PATH,
    candidate_output_path: Path = DEFAULT_CANDIDATE_OUTPUT_PATH,
    service_config_path: Path = SERVICE_CONFIG_PATH,
    promote: bool = False,
    classifier: QuestionClassifier | None = None,
    run_date: str | None = None,
    call_report: Any = None,
    embedding_location: str | None = None,
    baseline_chunking: bool = False,
    judge_gemini: CachedGemini | None = None,
    dry_run: bool = False,
    before_path: Path | None = None,
) -> dict[str, Any]:
    """Run the evaluation. With baseline_chunking the chunking before round 2 is used, and no
    config is written (R5.12). With judge_gemini the reply types come from real Gemini through the
    round-3 judge (R5.13-R5.15); dry_run only counts the prompts.

    R5.16-R5.17: the chosen k and thresholds go to `candidate_output_path` with the source of the
    run. `service_config_path` (the file kost-ml reads) is written only with `promote`."""
    if promote and (baseline_chunking or dry_run):
        raise ValueError("--promote tidak boleh digabung dengan --baseline-chunking atau --dry-run.")
    if candidate_output_path.resolve() == service_config_path.resolve():
        raise ValueError("Berkas kandidat tidak boleh sama dengan konfigurasi retrieval layanan.")
    faq = load_faq(faq_path)
    rooms, profile = load_knowledge_base(knowledge_base_path)
    faq_facts = [ChatFaqFact(**entry) for entry in faq]
    room_facts = [ChatRoomFact(**room) for room in rooms]
    profile_fact = ChatKostProfile(**profile)
    dropped: list[str] = []
    if baseline_chunking:
        chunks: list[Chunk] = build_baseline_chunks(room_facts, faq_facts, profile_fact)
        map_expected: Callable[[frozenset[str]], frozenset[str]] | None = baseline_expected
    else:
        # Uji independen (chatbot-rag R1.11-R1.12): the location marker and the facility summary
        # are part of the live chunking, so they are part of the evaluation too.
        chunks = build_chunks(room_facts, faq_facts, profile_fact, ChatSiteFact(**SYNTHETIC_SITE))
        map_expected = None
    questions = load_questions(
        questions_path,
        chunk_keys={chunk.key for chunk in chunks},
        spec8_path=spec8_path,
        guardrails_path=guardrails_path,
        map_expected=map_expected,
        dropped=dropped,
    )
    split = split_groups(questions)
    clf = classifier if classifier is not None else ArtifactQuestionClassifier.from_dir(DEFAULT_ARTIFACTS_DIR)
    retriever = Retriever(
        embedder,
        RetrievalConfig(embedder.model, embedder.dimensionality, top_k=max(K_VALUES), min_similarity=-1.0),
    )

    runs: list[QuestionRun] = []
    requests: dict[str, ChatRequest] = {}
    classifications: dict[str, Any] = {}
    for question in questions:
        request = ChatRequest(
            message=question.text,
            rooms=room_facts,
            site=ChatSiteFact(**SYNTHETIC_SITE),
            faq=faq_facts,
            profile=profile_fact,
        )
        classification = clf.classify(question.text)
        guarded = guard_plan(request, classification)
        effective = effective_classification(classification)
        run = QuestionRun(
            question=question,
            split=split[question.group_id],
            intent=effective.intent,
            is_confident=effective.is_confident,
            guarded=guarded is not None,
            guard_reason=guarded.immediate.fallback_reason if guarded is not None and guarded.immediate else None,
            guard_reply_type=guarded.immediate.reply_type if guarded is not None and guarded.immediate else None,
        )
        if not run.guarded:
            run.ranked = retriever.rank(question.text, chunks)
        legacy = prepare_legacy_chat_plan(request, classification)
        run.legacy_called = legacy.immediate is None
        if run.legacy_called and legacy.prompt is not None:
            run.legacy_sources = _legacy_sources(legacy.prompt, faq)
        runs.append(run)
        requests[question.question_id] = request
        classifications[question.question_id] = classification

    dev = [run for run in runs if run.split == "dev"]
    test = [run for run in runs if run.split == "test"]
    k_values, thresholds = (JUDGE_K_VALUES, JUDGE_THRESHOLDS) if judge_gemini is not None else (K_VALUES, THRESHOLDS)
    judge: Judge | None = None
    precount: dict[str, Any] = {}
    if judge_gemini is not None:
        # R5.15: count every prompt the dev grid needs before the first Gemini call.
        dev_items = _judge_items(dev, requests, classifications, k_values, thresholds)
        test_items = _judge_items(test, requests, classifications, k_values, thresholds)
        precount = {
            "dev_grid_prompts": len(dev_items),
            "dev_grid_not_cached": judge_gemini.pending(dev_items),
            "test_grid_prompts_upper_bound": len(test_items),
            "test_grid_not_cached_upper_bound": judge_gemini.pending(test_items),
            "budget": judge_gemini.budget,
        }
        if dry_run:
            return {"precount": precount}
        if precount["dev_grid_not_cached"] > judge_gemini.remaining:
            raise GeminiBudgetExceeded(
                f"Grid dev butuh {precount['dev_grid_not_cached']} panggilan Gemini baru, "
                f"melebihi sisa batas {judge_gemini.remaining}. Tidak ada panggilan yang dikirim."
            )
        judge = Judge(judge_gemini)
    best: tuple[float, float, int] | None = None
    for k in k_values:
        for threshold in thresholds:
            objective = _new_flow_scores(dev, requests, classifications, k, threshold, judge)["objective"]
            candidate = (objective if objective is not None else -1.0, threshold, -k)
            if best is None or candidate > best:
                best = candidate
    assert best is not None
    chosen_threshold, chosen_k = best[1], -best[2]

    # The lower threshold, on dev only, after k and the answer threshold (R5.11).
    floor_grid = [value for value in THRESHOLDS if value <= chosen_threshold]
    best_floor: tuple[float, float] | None = None
    for value in floor_grid:
        objective = _floor_scores(
            dev, requests, classifications, chosen_k, chosen_threshold, value, judge
        )["objective"]
        if objective is None:
            continue
        candidate = (objective, -value)
        if best_floor is None or candidate > best_floor:
            best_floor = candidate
    chosen_floor = -best_floor[1] if best_floor is not None else None

    if judge_gemini is not None:
        test_needed = _judge_items(test, requests, classifications, (chosen_k,), (chosen_threshold,))
        precount["test_chosen_not_cached"] = judge_gemini.pending(test_needed)
        if precount["test_chosen_not_cached"] > judge_gemini.remaining:
            raise GeminiBudgetExceeded(
                f"Test butuh {precount['test_chosen_not_cached']} panggilan Gemini baru, melebihi sisa batas "
                f"{judge_gemini.remaining}. Hasil tidak ditulis."
            )

    dev_scores = _new_flow_scores(dev, requests, classifications, chosen_k, chosen_threshold, judge)
    test_scores = _new_flow_scores(test, requests, classifications, chosen_k, chosen_threshold, judge)
    dev_floor = _floor_scores(dev, requests, classifications, chosen_k, chosen_threshold, chosen_floor, judge)
    test_floor = _floor_scores(test, requests, classifications, chosen_k, chosen_threshold, chosen_floor, judge)
    test_without_floor = _floor_scores(test, requests, classifications, chosen_k, chosen_threshold, None, judge)
    legacy_test = _legacy_scores(test)
    if judge_gemini is not None and judge_gemini.budget_hit:
        raise GeminiBudgetExceeded("Batas panggilan Gemini tercapai di tengah run; hasil tidak ditulis.")

    rows = []
    for run in test:
        qid = run.question.question_id
        called, hits, reply_type, context_keys = _decide(
            run, requests[qid], classifications[qid], chosen_k, chosen_threshold, chosen_floor, judge
        )
        judge_value = "-"
        answer_path: str | None = None
        if called:
            plan = prepare_chat_plan(
                requests[qid], classifications[qid], RetrievalResult(hits, top_score=_top_score(run))
            )
            # Contract 0.16 (R17): "computed" questions never use the retrieved chunks.
            answer_path = plan.answer_path
            if judge is not None:
                judge_value = judge.outcome(requests[qid], plan)[1]
        top = _top_score(run)
        rows.append(
            {
                "question_id": qid,
                "group_id": run.question.group_id,
                "kind": run.question.kind,
                "expected_sources": sorted(run.question.expected) or [run.question.kind],
                "classifier_intent": run.intent,
                "classifier_confident": run.is_confident,
                "guarded": run.guarded,
                "guard_reason": run.guard_reason,
                "top_k_before_threshold": [
                    {"source": hit.chunk.key, "score": round(hit.score, 4)} for hit in run.ranked[:chosen_k]
                ],
                "top_score": round(top, 4) if top is not None else None,
                "rag_sent_to_gemini": called,
                "rag_reply_type": reply_type,
                "rag_judge": judge_value,
                "rag_answer_path": answer_path,
                "rag_sources_sent": sorted(hit.chunk.key for hit in hits),
                # R5.19: the sources in the Gemini context as the app builds it.
                "rag_context_sources": sorted(context_keys),
                "legacy_sent_to_gemini": run.legacy_called,
                "legacy_sources_sent": sorted(run.legacy_sources),
            }
        )

    date = run_date or datetime.now(UTC).date().isoformat()
    calls: dict[str, Any] = {}
    if call_report is not None:
        calls = {
            "api_requests": call_report.api_requests,
            "texts_embedded": call_report.texts_embedded,
            "cache_hits": call_report.cache_hits,
            "request_limit": call_report.max_requests,
            "single_input_only": bool(getattr(call_report.inner, "single_input_only", False)),
        }

    report: dict[str, Any] = {
        "label": "Evaluasi retrieval chatbot RAG (spec chatbot-rag R5)",
        "generated_by": "python -m pipelines.rag_evaluation"
        + (" --baseline-chunking" if baseline_chunking else "")
        + (" --judge" if judge_gemini is not None else "")
        + (" --promote" if promote else ""),
        "judge": (
            {
                "mode": "Gemini sungguhan lewat generate_chat_reply (penilai putaran 3), respons di-cache di luar repo",
                "gemini": judge_gemini.report(),
                "precount": precount,
            }
            if judge_gemini is not None
            else None
        ),
        "before_judge": _before_summary(before_path),
        "chunking": (
            "sebelum putaran 2: satu potongan profile:shared_facilities, tanpa room_summary:facility-* "
            "(pipelines/rag_evaluation/baseline_chunks.py); harapan profile:shared-* dipetakan ke "
            "profile:shared_facilities dan room_summary:facility-* dibuang"
            if baseline_chunking
            else "putaran 2: satu potongan per fasilitas bersama dan ringkasan per fasilitas kamar"
        ),
        "questions_left_out_after_mapping": dropped,
        "run_date": date,
        "embedding_model": embedder.model,
        "output_dimensionality": embedder.dimensionality,
        "embedding_location": embedding_location,
        "model_change_note": "Angka bisa berubah bila Google memperbarui model embedding; vektor dicache per model, dimensi, task, dan hash teks.",
        "seed": SEED,
        "data": {
            "faq": {
                "path": _relative(faq_path),
                "sha256": _sha256_file(faq_path),
                "label": json.loads(faq_path.read_text(encoding="utf-8")).get("label"),
            },
            "knowledge_base": {"path": _relative(knowledge_base_path), "sha256": _sha256_file(knowledge_base_path)},
            "questions": {"path": _relative(questions_path), "sha256": _sha256_file(questions_path), "label": QUESTION_LABEL},
            "chunks": len(chunks),
            "chunk_sources": sorted({chunk.source_type for chunk in chunks}),
        },
        "split": {
            "method": "grup parafrasa dibagi 50/50 per strata (berjawaban, none, off_topic), seed 42",
            "dev_groups": sorted(group for group, side in split.items() if side == "dev"),
            "test_groups": sorted(group for group, side in split.items() if side == "test"),
            "dev_questions": len(dev),
            "test_questions": len(test),
        },
        "selection": {
            "chosen_on": "dev",
            "objective": "rata-rata (persen pertanyaan berjawaban yang terjawab, persen pertanyaan tanpa jawaban yang ditolak)",
            "tie_break": "ambang lebih tinggi, lalu k lebih kecil",
            "k_values": list(k_values),
            "threshold_range": [thresholds[0], thresholds[-1], 0.01],
            "top_k": chosen_k,
            "min_similarity": chosen_threshold,
            "dev_scores": dev_scores,
            "out_of_scope_below": chosen_floor,
            "out_of_scope_below_objective": (
                "rata-rata (persen off_topic yang dijawab out_of_scope, persen none yang tidak dijawab out_of_scope); "
                "grid 0,30 sampai ambang jawab, langkah 0,01; seri ke ambang lebih rendah"
            ),
            "dev_floor_scores": dev_floor,
        },
        "test": {
            "rag": test_scores,
            "floor": test_floor,
            "floor_disabled_for_comparison": test_without_floor,
            "legacy_flow": legacy_test,
            "legacy_flow_note": (
                "Alur lama: classifier + cabang intent + kata kunci FAQ (prepare_legacy_chat_plan) pada pertanyaan "
                "test yang sama. Sumber room_summary dianggap terkirim bila ada fakta kamar apa pun di konteks, "
                "jadi penilaian alur lama lebih longgar daripada RAG."
            ),
        },
        "definitions": {
            "answered": (
                "Pertanyaan berjawaban yang membuat POST /chat memanggil Gemini dengan konteks berisi minimal satu "
                "sumber benar. Sejak 4 Desember 2026 (chatbot-rag R5.19) konteks dihitung seperti di aplikasi: "
                "potongan yang benar-benar dikirim rencana jawaban, termasuk kamar yang ditanya kodenya."
            ),
            "answered_search_hits_only": (
                "Definisi sebelum 4 Desember 2026: sama, tetapi konteks hanya hasil pencarian di atas ambang, "
                "tanpa potongan yang dipaksa masuk. Dilaporkan berdampingan untuk perbandingan."
            ),
            "no_answer_refused": "Pertanyaan none dan off_topic yang tidak diteruskan ke Gemini (jawaban cadangan, klarifikasi, atau penolakan).",
            "off_topic": "Pertanyaan yang sama sekali bukan tentang kost; harapannya out_of_scope.",
            "none": "Pertanyaan tentang kost yang jawabannya tidak ada di basis pengetahuan; harapannya no_data atau clarify.",
            "recall_at_k": "Pertanyaan berjawaban yang lolos penjaga dengan minimal satu sumber benar di top-k (sebelum dan sesudah ambang).",
            "precision_at_k": "Potongan benar dibagi semua potongan di atas ambang, untuk pertanyaan berjawaban yang lolos penjaga.",
            "not_measured": (
                "Isi jawaban Gemini tidak dinilai manusia. Dengan --judge, reply_type berasal dari penilai Gemini "
                "sungguhan (answerable), jadi pertanyaan berjawaban baru terhitung terjawab bila penilai menerima "
                "dan pertanyaan tanpa jawaban terhitung ditolak bila balasannya bukan answer."
                if judge_gemini is not None
                else "Isi jawaban Gemini tidak dinilai; Gemini tidak dipanggil dalam evaluasi ini."
            ),
            "facility_questions": "Pertanyaan berjawaban yang sumber harapannya memuat potongan per fasilitas (profile:shared-* atau room_summary:facility-*).",
        },
        "embedding_calls": calls,
        "test_rows": rows,
    }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    if baseline_chunking:
        return report
    config: dict[str, Any] = {
        "embedding_model": embedder.model,
        "output_dimensionality": embedder.dimensionality,
        "top_k": chosen_k,
        "min_similarity": chosen_threshold,
    }
    if chosen_floor is not None:
        config["out_of_scope_below"] = chosen_floor
    config |= {
        "selected_on": "dev",
        "generated_by": "python -m pipelines.rag_evaluation" + (" --judge" if judge_gemini is not None else ""),
        "run_date": date,
    }
    # R5.16: the candidate records the run it came from; it is never read by kost-ml.
    source_run: dict[str, Any] = {
        "command": report["generated_by"],
        "run_date": date,
        "results": _relative(output_path),
        "results_sha256": _sha256_file(output_path),
        "gemini": judge_gemini.report() if judge_gemini is not None else None,
    }
    candidate = config | {"source_run": source_run}
    candidate_output_path.parent.mkdir(parents=True, exist_ok=True)
    candidate_output_path.write_text(json.dumps(candidate, indent=2) + "\n", encoding="utf-8", newline="\n")
    if promote:
        # R5.17: the service config, only on explicit request, with the run it was promoted from.
        promoted = config | {
            "promoted_from": source_run
            | {
                "candidate": _relative(candidate_output_path),
                "candidate_sha256": _sha256_file(candidate_output_path),
            }
        }
        service_config_path.parent.mkdir(parents=True, exist_ok=True)
        service_config_path.write_text(json.dumps(promoted, indent=2) + "\n", encoding="utf-8", newline="\n")
    return report
