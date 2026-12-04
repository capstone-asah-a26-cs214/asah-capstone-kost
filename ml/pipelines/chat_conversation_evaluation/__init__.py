"""Conversation evaluation for the chatbot (spec chatbot-conversation R8), re-runnable with one command.

    python -m pipelines.chat_conversation_evaluation --cache-dir <folder outside the repo>

Data (in the repo):
- data/simulated/chat-conversation/conversations.json: conversations made by the team for the
  conversation test, each turn labelled with the expected reply_type before the first run;
- data/rag-eval/faq-public-2026-12-04.json and data/simulated/rag-eval/knowledge-base.json: the
  same FAQ copy and synthetic rooms and profile as pipelines.rag_evaluation.

Steps:
1. Validate the data, and refuse messages that overlap the spec 8 dataset, the RAG set, or the
   guardrails set after normalization.
2. Send every conversation, turn by turn, through POST /chat of the real app (real classifier,
   real retrieval with ml/artifacts/rag-retrieval-config.json, a Gemini stand-in). The history
   is built as the widget builds it: the last 6 entries, each at most 500 characters.
3. Count, per category and per expected reply_type, the turns whose reply_type matches.
4. For every pill the knowledge base can produce: the reply_type when it is tapped (answered
   from its own sources), and whether a plain similarity search of the pill text would also
   return one of those sources above the threshold.

Gemini is a stand-in, so the wording of answers is not judged here.
"""

from __future__ import annotations

import csv
import hashlib
import json
from collections import Counter, defaultdict
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient

from app.application import create_app
from app.config import Settings
from app.schemas.chat import (
    MAX_HISTORY_CONTENT_LENGTH,
    MAX_HISTORY_ENTRIES,
    ChatFaqFact,
    ChatKostProfile,
    ChatRoomFact,
)
from app.services import chat_faq
from app.services.chat_suggestions import candidate_suggestions, select_suggestions
from app.services.classifier import DEFAULT_ARTIFACTS_DIR
from app.services.embeddings import Embedder
from app.services.gemini import Gemini
from app.services.knowledge_base import build_chunks
from app.services.retrieval import RetrievalConfig, Retriever, load_retrieval_config
from app.services.text_normalization import normalize_question_text
from pipelines.gemini_cache import CachedGemini, GeminiBudgetExceeded
from pipelines.rag_evaluation import (
    DEFAULT_FAQ_PATH,
    DEFAULT_GUARDRAILS_PATH,
    DEFAULT_KNOWLEDGE_BASE_PATH,
    DEFAULT_QUESTIONS_PATH as DEFAULT_RAG_QUESTIONS_PATH,
    DEFAULT_SPEC8_QUESTIONS_PATH,
    load_faq,
    load_knowledge_base,
)

ML_ROOT = Path(__file__).resolve().parents[2]
REPO_ROOT = ML_ROOT.parent
DEFAULT_CONVERSATIONS_PATH = REPO_ROOT / "data" / "simulated" / "chat-conversation" / "conversations.json"
DEFAULT_OUTPUT_PATH = REPO_ROOT / "docs" / "testing" / "chat-conversation-results.json"

CONVERSATION_LABEL = "dibuat tim untuk uji percakapan"
SEED = 42
SYNTHETIC_SITE = {"name": "Kost Umik Susi", "address": "Alamat simulasi uji percakapan"}
REPLY_TYPES = (
    "greeting",
    "thanks",
    "smalltalk",
    "answer",
    "clarify",
    "no_data",
    "out_of_scope",
    "handoff",
    "fallback",
    "location",
)
STANDIN_REPLY = "Halo kak, ini jawaban uji dari fakta yang dikirim."


class ConversationStandInGemini(Gemini):
    """Deterministic stand-in: records each prompt and returns one neutral sentence."""

    def __init__(self) -> None:
        self.calls: list[str] = []

    def generate(
        self,
        prompt: str,
        *,
        timeout_seconds: float,
        system_instruction: str | None = None,
        response_schema: dict[str, Any] | None = None,
    ) -> str:
        self.calls.append(prompt)
        if response_schema is not None:
            # Round 3 (R11): the retrieval path asks for a JSON judgement ("full" since contract 0.16).
            return json.dumps({"answerable": "full", "reply": STANDIN_REPLY}, ensure_ascii=False)
        return STANDIN_REPLY


class RecordingGemini:
    """Keeps the prompts sent to a real Gemini, like the stand-in does (round 3)."""

    def __init__(self, inner: CachedGemini) -> None:
        self.inner = inner
        self.calls: list[str] = []

    def generate(
        self,
        prompt: str,
        *,
        timeout_seconds: float,
        system_instruction: str | None = None,
        response_schema: dict[str, Any] | None = None,
    ) -> str:
        self.calls.append(prompt)
        return self.inner.generate(
            prompt,
            timeout_seconds=timeout_seconds,
            system_instruction=system_instruction,
            response_schema=response_schema,
        )


def _sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _relative(path: Path) -> str:
    try:
        return path.resolve().relative_to(REPO_ROOT.resolve()).as_posix()
    except ValueError:
        return path.name


def _other_set_texts(spec8_path: Path, rag_questions_path: Path, guardrails_path: Path) -> set[str]:
    texts: set[str] = set()
    with spec8_path.open("r", encoding="utf-8", newline="") as handle:
        texts.update(normalize_question_text(row["text"]) for row in csv.DictReader(handle) if (row.get("text") or "").strip())
    with rag_questions_path.open("r", encoding="utf-8", newline="") as handle:
        texts.update(normalize_question_text(row["question"]) for row in csv.DictReader(handle))
    guardrails = json.loads(guardrails_path.read_text(encoding="utf-8"))
    for item in [*guardrails.get("questions", []), *guardrails.get("business_faq_questions", [])]:
        texts.add(normalize_question_text(str(item["text"])))
    return texts


def load_conversations(
    path: Path,
    *,
    spec8_path: Path = DEFAULT_SPEC8_QUESTIONS_PATH,
    rag_questions_path: Path = DEFAULT_RAG_QUESTIONS_PATH,
    guardrails_path: Path = DEFAULT_GUARDRAILS_PATH,
) -> list[dict[str, Any]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if data.get("label") != CONVERSATION_LABEL:
        raise ValueError(f"Label set percakapan harus tepat {CONVERSATION_LABEL!r}.")
    if data.get("used_for_training") is not False:
        raise ValueError("Set percakapan wajib menandai used_for_training = false.")
    conversations = data.get("conversations")
    if not isinstance(conversations, list) or not conversations:
        raise ValueError("Set percakapan tidak memuat percakapan.")
    other = _other_set_texts(spec8_path, rag_questions_path, guardrails_path)
    seen_ids: set[str] = set()
    overlap: list[str] = []
    for conversation in conversations:
        cid = str(conversation["id"])
        if cid in seen_ids:
            raise ValueError(f"Id percakapan ganda: {cid}.")
        seen_ids.add(cid)
        turns = conversation.get("turns")
        if not isinstance(turns, list) or not turns:
            raise ValueError(f"{cid}: percakapan tanpa giliran.")
        for index, turn in enumerate(turns):
            if turn.get("expected_reply_type") not in REPLY_TYPES:
                raise ValueError(f"{cid} giliran {index + 1}: expected_reply_type tidak dikenal.")
            if normalize_question_text(str(turn["message"])) in other:
                overlap.append(f"{cid}#{index + 1}")
    if overlap:
        raise ValueError(f"Pesan bertumpang tindih dengan dataset spec 8, set RAG, atau set guardrails: {overlap}.")
    return conversations


def _widget_history(entries: list[dict[str, str]]) -> list[dict[str, str]]:
    """As web/components/catalog/chat-widget.tsx: the last 6 entries, each cut to 500 characters."""
    return [
        {"role": entry["role"], "content": entry["content"][:MAX_HISTORY_CONTENT_LENGTH]}
        for entry in entries[-MAX_HISTORY_ENTRIES:]
    ]


def _rate(numerator: int, denominator: int) -> float | None:
    return round(numerator / denominator, 4) if denominator else None


def run_conversation_evaluation(
    *,
    embedder: Embedder,
    retrieval_config: RetrievalConfig | None = None,
    conversations_path: Path = DEFAULT_CONVERSATIONS_PATH,
    faq_path: Path = DEFAULT_FAQ_PATH,
    knowledge_base_path: Path = DEFAULT_KNOWLEDGE_BASE_PATH,
    spec8_path: Path = DEFAULT_SPEC8_QUESTIONS_PATH,
    rag_questions_path: Path = DEFAULT_RAG_QUESTIONS_PATH,
    guardrails_path: Path = DEFAULT_GUARDRAILS_PATH,
    output_path: Path = DEFAULT_OUTPUT_PATH,
    artifacts_dir: Path = DEFAULT_ARTIFACTS_DIR,
    run_date: str | None = None,
    call_report: Any = None,
    embedding_location: str | None = None,
    judge_gemini: CachedGemini | None = None,
    before_path: Path | None = None,
) -> dict[str, Any]:
    conversations = load_conversations(
        conversations_path,
        spec8_path=spec8_path,
        rag_questions_path=rag_questions_path,
        guardrails_path=guardrails_path,
    )
    faq = load_faq(faq_path)
    rooms, profile = load_knowledge_base(knowledge_base_path)
    config = retrieval_config if retrieval_config is not None else load_retrieval_config(artifacts_dir)
    if config is None or config.embedding_model != embedder.model:
        raise ValueError("rag-retrieval-config.json tidak ada atau modelnya berbeda dari embedder.")

    # Round 3 (R11, chatbot-rag R5.13): with `judge_gemini` the replies come from real Gemini
    # through the cache; at most 47 turns and one call per pill, far below the 500-call budget.
    standin = RecordingGemini(judge_gemini) if judge_gemini is not None else ConversationStandInGemini()
    app = create_app(
        Settings(
            gemini_model=judge_gemini.model if judge_gemini is not None else "gemini-standin-offline",
            gemini_timeout_seconds=10.0,
            google_cloud_project=None,
            google_cloud_location=None,
        ),
        standin,
        artifacts_dir=artifacts_dir,
        embedder=embedder,
        retrieval_config=config,
        # Offline pipeline: no request deadline, so a slow API call never changes the path.
        retrieval_timeout_seconds=120.0,
    )
    client = TestClient(app)
    knowledge = {"rooms": rooms, "site": SYNTHETIC_SITE, "faq": faq, "profile": profile}

    def chat(message: str, history: list[dict[str, str]]) -> dict[str, Any]:
        response = client.post("/chat", json={"message": message, "history": history, **knowledge})
        if response.status_code != 200:
            raise RuntimeError(f"POST /chat gagal dengan HTTP {response.status_code}.")
        return response.json()

    rows: list[dict[str, Any]] = []
    for conversation in conversations:
        entries: list[dict[str, str]] = []
        for index, turn in enumerate(conversation["turns"]):
            message = str(turn["message"])
            before = len(standin.calls)
            body = chat(message, _widget_history(entries))
            rows.append(
                {
                    "conversation_id": conversation["id"],
                    "turn": index + 1,
                    "category": conversation["category"],
                    "expected_reply_type": turn["expected_reply_type"],
                    "reply_type": body["reply_type"],
                    "match": body["reply_type"] == turn["expected_reply_type"],
                    "fallback_reason": body["fallback_reason"],
                    "intent": body["intent"],
                    "answer_path": body.get("answer_path"),
                    "called_gemini": len(standin.calls) > before,
                    "history_entries_sent": len(_widget_history(entries)),
                    "suggestions": body["suggestions"],
                    **({"reply": body["reply"]} if judge_gemini is not None else {}),
                }
            )
            entries.extend([{"role": "user", "content": message}, {"role": "assistant", "content": body["reply"]}])

    by_category: dict[str, Counter[str]] = defaultdict(Counter)
    by_expected: dict[str, Counter[str]] = defaultdict(Counter)
    confusion: dict[str, Counter[str]] = defaultdict(Counter)
    for row in rows:
        for bucket in (by_category[row["category"]], by_expected[row["expected_reply_type"]]):
            bucket["total"] += 1
            bucket["match"] += int(row["match"])
        confusion[row["expected_reply_type"]][row["reply_type"]] += 1

    def summary(counter: dict[str, Counter[str]]) -> dict[str, Any]:
        return {
            key: {"match": value["match"], "total": value["total"], "rate": _rate(value["match"], value["total"])}
            for key, value in sorted(counter.items())
        }

    # Every pill this knowledge base can produce (R4.9): the reply_type when it is tapped (through
    # its own sources, R4.7), and, for information only, whether a plain similarity search of the
    # pill text would also have returned one of its sources above the threshold.
    room_facts = [ChatRoomFact(**room) for room in rooms]
    faq_facts = [ChatFaqFact(**entry) for entry in faq]
    profile_fact = ChatKostProfile(**profile)
    chunks = build_chunks(room_facts, faq_facts, profile_fact)
    retriever = Retriever(embedder, config)
    offered = set(select_suggestions(room_facts, faq_facts, profile_fact, exclude_keys=(), recent_texts=()))
    suggestion_rows: list[dict[str, Any]] = []
    for pill in candidate_suggestions(room_facts, faq_facts, profile_fact):
        expected = frozenset(pill.sources)
        hits = retriever.rank(pill.text, chunks)
        hit_keys = [hit.chunk.key for hit in hits]
        before = len(standin.calls)
        body = chat(pill.text, [])
        suggestion_rows.append(
            {
                "topic": pill.key,
                "text": pill.text,
                "offered_on_greeting": pill.text in offered,
                "sources": sorted(expected),
                "reply_type_when_tapped": body["reply_type"],
                "refused_by_judge": body["reply"].startswith(chat_faq.PILL_NO_DATA_LEAD),
                **({"reply_when_tapped": body["reply"]} if judge_gemini is not None else {}),
                "called_gemini_when_tapped": len(standin.calls) > before,
                "plain_retrieval_above_threshold": [
                    {"source": hit.chunk.key, "score": round(hit.score, 4)} for hit in hits
                ],
                "plain_retrieval_finds_own_source": bool(set(hit_keys) & expected),
            }
        )

    if judge_gemini is not None and judge_gemini.budget_hit:
        raise GeminiBudgetExceeded("Batas panggilan Gemini tercapai di tengah run; hasil tidak ditulis.")
    matched = sum(1 for row in rows if row["match"])
    date = run_date or datetime.now(UTC).date().isoformat()
    before_summary: dict[str, Any] | None = None
    if before_path is not None and before_path.exists():
        earlier = json.loads(before_path.read_text(encoding="utf-8"))
        before_summary = {
            "path": _relative(before_path),
            "gemini": earlier.get("gemini"),
            "match": earlier.get("summary", {}).get("match"),
            "total": earlier.get("summary", {}).get("total"),
            "pills_answered_when_tapped": earlier.get("suggestions", {}).get("answered_when_tapped"),
            "pills": earlier.get("suggestions", {}).get("pills"),
            "gemini_calls": sum(1 for row in earlier.get("turn_rows", []) if row.get("called_gemini"))
            + sum(1 for row in earlier.get("suggestions", {}).get("rows", []) if row.get("called_gemini_when_tapped")),
        }
    calls: dict[str, Any] = {}
    if call_report is not None:
        calls = {
            "api_requests": call_report.api_requests,
            "texts_embedded": call_report.texts_embedded,
            "cache_hits": call_report.cache_hits,
            "request_limit": call_report.max_requests,
        }
    report: dict[str, Any] = {
        "label": "Evaluasi percakapan chatbot (spec chatbot-conversation R8)",
        "generated_by": "python -m pipelines.chat_conversation_evaluation",
        "run_date": date,
        "seed": SEED,
        "seed_note": "Tidak ada pengacakan; urutan percakapan mengikuti berkas data.",
        "embedding_model": embedder.model,
        "output_dimensionality": embedder.dimensionality,
        "embedding_location": embedding_location,
        "retrieval": {
            "top_k": config.top_k,
            "min_similarity": config.min_similarity,
            "out_of_scope_below": config.out_of_scope_below,
        },
        "generated_by_flags": "--judge" if judge_gemini is not None else "",
        "gemini": (
            "Gemini sungguhan lewat penilai putaran 3, respons di-cache di luar repo; isi jawaban tidak dinilai manusia"
            if judge_gemini is not None
            else "tiruan luring; isi jawaban tidak dinilai"
        ),
        "gemini_calls": {
            "turns_calling_gemini": sum(1 for row in rows if row["called_gemini"]),
            "pills_calling_gemini": sum(1 for row in suggestion_rows if row["called_gemini_when_tapped"]),
            **(judge_gemini.report() if judge_gemini is not None else {}),
        },
        "before_judge": before_summary,
        "data": {
            "conversations": {
                "path": _relative(conversations_path),
                "sha256": _sha256_file(conversations_path),
                "label": CONVERSATION_LABEL,
                "conversations": len(conversations),
                "turns": len(rows),
            },
            "faq": {"path": _relative(faq_path), "sha256": _sha256_file(faq_path)},
            "knowledge_base": {"path": _relative(knowledge_base_path), "sha256": _sha256_file(knowledge_base_path)},
        },
        "summary": {
            "match": matched,
            "total": len(rows),
            "rate": _rate(matched, len(rows)),
            "by_category": summary(by_category),
            "by_expected_reply_type": summary(by_expected),
            "confusion_expected_to_actual": {key: dict(sorted(value.items())) for key, value in sorted(confusion.items())},
        },
        "suggestions": {
            "definition": (
                "Untuk tiap pil yang bisa dihasilkan basis sintetis (candidate_suggestions): reply_type POST /chat bila "
                "pil diketuk sebagai pesan pertama (dijawab dari potongan sumber pil, R4.7), dan, sebagai informasi, "
                "apakah retrieval biasa atas teks pil itu juga mengembalikan minimal satu sumbernya di atas ambang."
            ),
            "pills": len(suggestion_rows),
            "answered_when_tapped": sum(1 for row in suggestion_rows if row["reply_type_when_tapped"] == "answer"),
            "plain_retrieval_finds_own_source": sum(
                1 for row in suggestion_rows if row["plain_retrieval_finds_own_source"]
            ),
            # R11.4: pills the judge refused, with their sources. They are reported, never patched.
            "refused_by_judge": [
                {"topic": row["topic"], "text": row["text"], "sources": row["sources"]}
                for row in suggestion_rows
                if row["refused_by_judge"] or row["reply_type_when_tapped"] != "answer"
            ],
            "rows": suggestion_rows,
        },
        "embedding_calls": calls,
        "turn_rows": rows,
    }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    return report
