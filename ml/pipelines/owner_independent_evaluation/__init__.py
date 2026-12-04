"""The repo owner's independent test sets for the chatbot, re-runnable with one command:

    python -m pipelines.owner_independent_evaluation --set 1 --cache-dir <outside the repo> \
        --gemini-cache-dir <outside the repo>

Set 1 (chatbot-conversation R14 and R15): data/eval/uji-independen-pemilik/questions.csv,
labelled "uji independen pemilik repo". Two questions were asked by the repo owner on the live
site (3 December 2026); the paraphrases and the controls were written by Claude before the first
run.

Set 2 (chatbot-conversation R14.8, R16 to R18): data/eval/uji-independen-pemilik-2/questions.csv,
labelled "uji independen pemilik repo #2". The ten questions the owner asked on the live site on
4 December 2026, without paraphrases. Set 2 was used to fix the system, so it is no longer
independent (see its README).

Set 3 (chatbot-conversation R16.5 to R22): data/eval/uji-independen-pemilik-3/questions.csv,
labelled "uji independen pemilik repo #3". Three questions the owner named on 4 December 2026 with
the decisions that followed test 2. Used to fix the system, so not independent (see its README).

All sets are kept apart from the RAG set and the conversation set.

Each question is sent once, without history, through POST /chat of the real app: the real
classifier, real retrieval with ml/artifacts/rag-retrieval-config.json, the synthetic rooms and
profile of data/simulated/rag-eval/knowledge-base.json, the public FAQ copy, and real Gemini
through the response cache outside the repo (at most 500 new calls per run). The chunk ids, the
top score, the judge, and the room query tokens come from the `chat_answer` log line, which holds
no text.

A question passes when:
- expected `answer`: the reply_type is `answer` and the reply is not partial;
- expected `partial`: the reply_type is `answer` and the reply is partial (contract 0.16);
- expected `location`: the reply_type is `location`;
- expected `not_location`: the reply_type is anything but `location`;
- and, for every question, every synthetic room code written in the reply is an available room
  (chatbot-conversation R16). A row with a `room_check` also checks `room_codes` and the rule:
  `ac=false` or `ac=true` (every named room), `cheapest` (the cheapest available room matching
  the other rules is named), `no_codes` (no room code at all), `size_named` (the size or area of
  at least one available room is stated, contract 0.18).
Whether the expected source was among the chunks, and whether a stay-over answer names the guest
and sharing rules, is reported next to it, not counted in the pass.
"""

from __future__ import annotations

import csv
import hashlib
import json
import logging
import re
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient

from app.application import create_app
from app.config import Settings
from app.log import LOGGER_NAME
from app.services.classifier import DEFAULT_ARTIFACTS_DIR
from app.services.embeddings import Embedder
from app.services.retrieval import RetrievalConfig, load_retrieval_config
from pipelines.chat_conversation_evaluation import RecordingGemini
from pipelines.gemini_cache import CachedGemini, GeminiBudgetExceeded
from pipelines.rag_evaluation import DEFAULT_FAQ_PATH, DEFAULT_KNOWLEDGE_BASE_PATH, load_faq, load_knowledge_base

ML_ROOT = Path(__file__).resolve().parents[2]
REPO_ROOT = ML_ROOT.parent


@dataclass(frozen=True)
class OwnerSet:
    key: str
    label: str
    report_label: str
    questions_path: Path
    output_path: Path
    expected_values: tuple[str, ...]


OWNER_SETS: dict[str, OwnerSet] = {
    "1": OwnerSet(
        key="1",
        label="uji independen pemilik repo",
        report_label="Set uji independen pemilik repo (chatbot-conversation R14 dan R15)",
        questions_path=REPO_ROOT / "data" / "eval" / "uji-independen-pemilik" / "questions.csv",
        output_path=REPO_ROOT / "docs" / "testing" / "owner-independent-results.json",
        expected_values=("answer", "location", "not_location"),
    ),
    "2": OwnerSet(
        key="2",
        label="uji independen pemilik repo #2",
        report_label=(
            "Set uji independen pemilik repo #2 (chatbot-conversation R14.8, R16 sampai R18); "
            "dipakai untuk memperbaiki sistem, jadi tidak lagi independen"
        ),
        questions_path=REPO_ROOT / "data" / "eval" / "uji-independen-pemilik-2" / "questions.csv",
        output_path=REPO_ROOT / "docs" / "testing" / "owner-independent-2-results.json",
        expected_values=("answer", "partial", "location"),
    ),
    "3": OwnerSet(
        key="3",
        label="uji independen pemilik repo #3",
        report_label=(
            "Set uji independen pemilik repo #3 (chatbot-conversation R16.5 sampai R22); "
            "dipakai untuk memperbaiki sistem, jadi tidak independen"
        ),
        questions_path=REPO_ROOT / "data" / "eval" / "uji-independen-pemilik-3" / "questions.csv",
        output_path=REPO_ROOT / "docs" / "testing" / "owner-independent-3-results.json",
        expected_values=("answer", "partial", "no_data"),
    ),
}

# Kept for callers of the first version.
DEFAULT_QUESTIONS_PATH = OWNER_SETS["1"].questions_path
DEFAULT_OUTPUT_PATH = OWNER_SETS["1"].output_path
SET_LABEL = OWNER_SETS["1"].label
EXPECTED_VALUES = ("answer", "partial", "location", "not_location", "no_data")
SYNTHETIC_SITE = {"name": "Kost Umik Susi", "address": "Alamat simulasi uji independen"}
ROOM_CHECK_RULES = frozenset({"ac=false", "ac=true", "cheapest", "no_codes", "size_named"})

_LOG_FIELD = re.compile(r"(\w+)=(\S+)")


def _source_log_id(key: str) -> str:
    """A chunk key ("room_summary:facilities") as the chat_answer log writes it ("summary-facilities")."""
    source_type, _, source_id = key.partition(":")
    if source_type in {"faq", "room"}:
        return source_id
    if source_type == "profile":
        return f"profile-{source_id}"
    return f"summary-{source_id}"


def load_questions(path: Path, owner_set: OwnerSet | None = None) -> list[dict[str, str]]:
    chosen = owner_set or OWNER_SETS["1"]
    with path.open("r", encoding="utf-8", newline="") as handle:
        rows = list(csv.DictReader(handle))
    if not rows:
        raise ValueError("Set uji independen kosong.")
    seen: set[str] = set()
    for row in rows:
        qid = row["question_id"]
        if qid in seen:
            raise ValueError(f"Id ganda: {qid}.")
        seen.add(qid)
        if row.get("source_label") != chosen.label:
            raise ValueError(f"{qid}: label harus tepat {chosen.label!r}.")
        if row.get("used_for_training") != "false":
            raise ValueError(f"{qid}: used_for_training harus false.")
        if row.get("expected") not in chosen.expected_values:
            raise ValueError(f"{qid}: expected tidak dikenal.")
        if not (row.get("question") or "").strip():
            raise ValueError(f"{qid}: pertanyaan kosong.")
        for rule in _room_rules(row):
            if rule not in ROOM_CHECK_RULES:
                raise ValueError(f"{qid}: room_check tidak dikenal: {rule}.")
    return rows


def _room_rules(row: dict[str, str]) -> list[str]:
    return [item.strip() for item in (row.get("room_check") or "").split(";") if item.strip()]


class _ChatAnswerCapture(logging.Handler):
    """Keeps the fields of the last chat_answer line (metadata only, never text)."""

    def __init__(self) -> None:
        super().__init__(logging.INFO)
        self.last: dict[str, str] | None = None

    def emit(self, record: logging.LogRecord) -> None:
        message = record.getMessage()
        if message.startswith("chat_answer "):
            self.last = dict(_LOG_FIELD.findall(message))


def _passes(expected: str, reply_type: str, partial: bool = False) -> bool:
    if expected == "not_location":
        return reply_type != "location"
    if expected == "answer":
        return reply_type == "answer" and not partial
    if expected == "partial":
        return reply_type == "answer" and partial
    return reply_type == expected


def is_available(room: dict[str, Any]) -> bool:
    """An available, confirmed room (chatbot-conversation R16)."""
    return room.get("status") == "available" and not room.get("is_status_simulated")


def named_codes(reply: str, rooms: list[dict[str, Any]]) -> list[str]:
    lower = reply.casefold()
    return [
        room["code"]
        for room in rooms
        if re.search(rf"(?<![A-Za-z0-9_-]){re.escape(room['code'].casefold())}(?![A-Za-z0-9_-])", lower)
    ]


def _decimal(value: float) -> str:
    return f"{round(float(value), 2):.2f}".rstrip("0").rstrip(".").replace(".", ",")


def size_forms(room: dict[str, Any]) -> list[str]:
    """The ways a reply may state a room's recorded size: "3,2 x 4,1" or the area "13,12 m"."""
    length, width = room.get("length_m"), room.get("width_m")
    if length is None or width is None:
        return []
    return [f"{_decimal(length)} x {_decimal(width)}", f"{_decimal(length * width)} m"]


def names_available_size(reply: str, rooms: list[dict[str, Any]]) -> bool:
    """Set 3 U03 (R22.5): the reply states the size of at least one available room."""
    text = re.sub(r"\s+", " ", reply.replace("×", "x"))
    return any(form in text for room in rooms if is_available(room) for form in size_forms(room))


# Set 3 U02 (R23.1): the stay-over answer names the guest rule and the sharing rule first. Reported
# beside the result, not counted in the pass.
_GUEST_WORD = re.compile(r"\btamu\b", re.IGNORECASE)
_SHARING_WORD = re.compile(r"\b(?:berdua|sekamar)\b", re.IGNORECASE)


def names_related_stay_over_rules(reply: str) -> bool:
    return bool(_GUEST_WORD.search(reply) and _SHARING_WORD.search(reply))


def check_rooms(
    reply: str,
    room_codes: list[str],
    rules: list[str],
    rooms: list[dict[str, Any]],
) -> tuple[bool, list[str]]:
    """(passes, problems): every named room available, and the rules of `room_check`."""
    by_code = {room["code"]: room for room in rooms}
    named = named_codes(reply, rooms)
    checked = list(dict.fromkeys([*named, *(room_codes if rules else [])]))
    problems = [f"{code} tidak tersedia" for code in checked if code in by_code and not is_available(by_code[code])]
    for rule in rules:
        if rule == "no_codes":
            # Set 3 (R19.3): a shared facility or a rules question is answered without room codes.
            problems += [f"{code} disebut" for code in checked]
        elif rule == "size_named":
            # Set 3 U03 (R22.5, contract 0.18): the size of an available room is stated.
            if not names_available_size(reply, rooms):
                problems.append("ukuran kamar tersedia tidak disebut")
        elif rule in {"ac=false", "ac=true"}:
            wanted = rule == "ac=true"
            problems += [f"{code} AC tidak sesuai" for code in checked if code in by_code and by_code[code]["has_ac"] != wanted]
        elif rule == "cheapest":
            ac_rule = next((item for item in rules if item.startswith("ac=")), None)
            pool = [
                room
                for room in rooms
                if is_available(room)
                and room.get("monthly_price") is not None
                and (ac_rule is None or room["has_ac"] == (ac_rule == "ac=true"))
            ]
            if pool:
                cheapest = min(pool, key=lambda room: room["monthly_price"])["code"]
                if cheapest not in named:
                    problems.append(f"termurah {cheapest} tidak disebut")
    return not problems, problems


def _sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _relative(path: Path) -> str:
    try:
        return path.resolve().relative_to(REPO_ROOT.resolve()).as_posix()
    except ValueError:
        return path.name


def run_owner_independent_evaluation(
    *,
    embedder: Embedder,
    judge_gemini: CachedGemini,
    retrieval_config: RetrievalConfig | None = None,
    owner_set: str = "1",
    questions_path: Path | None = None,
    faq_path: Path = DEFAULT_FAQ_PATH,
    knowledge_base_path: Path = DEFAULT_KNOWLEDGE_BASE_PATH,
    output_path: Path | None = None,
    artifacts_dir: Path = DEFAULT_ARTIFACTS_DIR,
    run_date: str | None = None,
    call_report: Any = None,
    before_path: Path | None = None,
    stage: str = "after",
) -> dict[str, Any]:
    chosen = OWNER_SETS[owner_set]
    questions_path = questions_path or chosen.questions_path
    output_path = output_path or chosen.output_path
    questions = load_questions(questions_path, chosen)
    faq = load_faq(faq_path)
    rooms, profile = load_knowledge_base(knowledge_base_path)
    config = retrieval_config if retrieval_config is not None else load_retrieval_config(artifacts_dir)
    if config is None or config.embedding_model != embedder.model:
        raise ValueError("rag-retrieval-config.json tidak ada atau modelnya berbeda dari embedder.")

    gemini = RecordingGemini(judge_gemini)
    app = create_app(
        Settings(
            gemini_model=judge_gemini.model,
            gemini_timeout_seconds=10.0,
            google_cloud_project=None,
            google_cloud_location=None,
        ),
        gemini,
        artifacts_dir=artifacts_dir,
        embedder=embedder,
        retrieval_config=config,
        retrieval_timeout_seconds=120.0,
    )
    client = TestClient(app)
    knowledge = {"rooms": rooms, "site": SYNTHETIC_SITE, "faq": faq, "profile": profile}
    capture = _ChatAnswerCapture()
    logger = logging.getLogger(LOGGER_NAME)
    logger.addHandler(capture)
    rows: list[dict[str, Any]] = []
    try:
        for question in questions:
            capture.last = None
            before_calls = len(gemini.calls)
            response = client.post("/chat", json={"message": question["question"], "history": [], **knowledge})
            if response.status_code != 200:
                raise RuntimeError(f"{question['question_id']}: POST /chat gagal dengan HTTP {response.status_code}.")
            body = response.json()
            fields = capture.last or {}
            chunk_ids = [item for item in fields.get("chunk_ids", "-").split(",") if item and item != "-"]
            expected_sources = [item for item in (question.get("expected_sources") or "").split("|") if item]
            # A kost-ml from before contract 0.16 sends no `partial`: read as false.
            partial = bool(body.get("partial", False))
            rules = _room_rules(question)
            rooms_ok, room_problems = check_rooms(body["reply"], list(body.get("room_codes") or []), rules, rooms)
            type_ok = _passes(question["expected"], body["reply_type"], partial)
            rows.append(
                {
                    "question_id": question["question_id"],
                    "question": question["question"],
                    "asal": question["asal"],
                    "expected": question["expected"],
                    "room_check": ";".join(rules) or None,
                    "reply_type": body["reply_type"],
                    "partial": partial,
                    "pass": type_ok and rooms_ok,
                    "type_pass": type_ok,
                    "room_problems": room_problems,
                    "answer_path": body.get("answer_path"),
                    "intent": body["intent"],
                    "chunk_ids": chunk_ids,
                    "top_score": fields.get("top_score"),
                    "judge": fields.get("judge"),
                    "room_query": fields.get("room_query"),
                    # Contract 0.17 (R20.6, R21.4); absent in older logs.
                    "topic_set": fields.get("topic_set"),
                    # Contract 0.18 (R23.1), information only: a stay-over answer names the guest
                    # and the sharing rules.
                    "related_rules_named": (
                        names_related_stay_over_rules(body["reply"]) if fields.get("topic_set") == "stay_over" else None
                    ),
                    "room_codes": list(body.get("room_codes") or []),
                    "named_rooms": named_codes(body["reply"], rooms),
                    "expected_source_retrieved": (
                        any(_source_log_id(key) in chunk_ids for key in expected_sources) if expected_sources else None
                    ),
                    "called_gemini": len(gemini.calls) > before_calls,
                    "reply": body["reply"],
                }
            )
    finally:
        logger.removeHandler(capture)

    if judge_gemini.budget_hit:
        raise GeminiBudgetExceeded("Batas panggilan Gemini tercapai di tengah run; hasil tidak ditulis.")

    def tally(expected: str | None = None, asal: str | None = None) -> dict[str, int]:
        picked = [
            row
            for row in rows
            if (expected is None or row["expected"] == expected) and (asal is None or row["asal"] == asal)
        ]
        return {"pass": sum(1 for row in picked if row["pass"]), "total": len(picked)}

    before_summary: dict[str, Any] | None = None
    if before_path is not None and before_path.exists():
        earlier = json.loads(before_path.read_text(encoding="utf-8"))
        before_summary = {
            "path": _relative(before_path),
            "summary": earlier.get("summary"),
            "by_question": {
                row["question_id"]: {
                    "reply_type": row["reply_type"],
                    "partial": row.get("partial", False),
                    "pass": row.get("pass"),
                }
                for row in earlier.get("rows", [])
            },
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
        "label": chosen.report_label,
        "generated_by": f"python -m pipelines.owner_independent_evaluation --set {chosen.key}",
        "stage": stage,
        "run_date": run_date or datetime.now(UTC).date().isoformat(),
        "embedding_model": embedder.model,
        "output_dimensionality": embedder.dimensionality,
        "retrieval": {
            "top_k": config.top_k,
            "min_similarity": config.min_similarity,
            "out_of_scope_below": config.out_of_scope_below,
        },
        "gemini": "Gemini sungguhan, respons di-cache di luar repo; isi jawaban tidak dinilai manusia",
        "gemini_calls": judge_gemini.report(),
        "embedding_calls": calls,
        "data": {
            "questions": {
                "path": _relative(questions_path),
                "sha256": _sha256_file(questions_path),
                "label": chosen.label,
                "questions": len(rows),
            },
            "faq": {"path": _relative(faq_path), "sha256": _sha256_file(faq_path)},
            "knowledge_base": {"path": _relative(knowledge_base_path), "sha256": _sha256_file(knowledge_base_path)},
        },
        "pass_rule": (
            "answer: reply_type answer dan bukan partial; partial: reply_type answer dan partial; "
            "location: reply_type location; not_location: reply_type selain location; no_data: reply_type no_data. "
            "Semua kode kamar sintetis di jawaban harus kamar tersedia; baris dengan room_check juga memeriksa "
            "room_codes dan aturannya (ac=false/ac=true untuk semua kamar yang disebut, cheapest: kamar tersedia "
            "termurah yang cocok disebut, no_codes: tidak ada kode kamar di jawaban maupun room_codes, "
            "size_named: ukuran atau luas setidaknya satu kamar tersedia disebut). "
            "expected_source_retrieved dan related_rules_named hanya informasi."
        ),
        "summary": {
            **tally(),
            "owner_questions": tally(asal="pemilik repo"),
            "by_expected": {value: tally(expected=value) for value in chosen.expected_values},
        },
        "before": before_summary,
        "rows": rows,
    }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    return report
