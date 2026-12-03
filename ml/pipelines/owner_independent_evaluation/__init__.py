"""Owner's independent test set for the chatbot (chatbot-conversation R14 and R15), re-runnable
with one command:

    python -m pipelines.owner_independent_evaluation --cache-dir <outside the repo> \
        --gemini-cache-dir <outside the repo>

Data: data/eval/uji-independen-pemilik/questions.csv, labelled "uji independen pemilik repo".
Two questions were asked by the repo owner on the live site (3 December 2026); the paraphrases
and the controls were written by Claude before the first run. The set is kept apart from the RAG
set and the conversation set.

Each question is sent once, without history, through POST /chat of the real app: the real
classifier, real retrieval with ml/artifacts/rag-retrieval-config.json, the synthetic rooms and
profile of data/simulated/rag-eval/knowledge-base.json, the public FAQ copy, and real Gemini
through the response cache outside the repo (at most 500 new calls per run). The chunk ids, the
top score and the judge come from the `chat_answer` log line, which holds no text.

A question passes when:
- expected `answer`: the reply_type is `answer`;
- expected `location`: the reply_type is `location`;
- expected `not_location`: the reply_type is anything but `location`.
Whether the expected source was among the chunks is reported next to it, not counted in the pass.
"""

from __future__ import annotations

import csv
import hashlib
import json
import logging
import re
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
DEFAULT_QUESTIONS_PATH = REPO_ROOT / "data" / "eval" / "uji-independen-pemilik" / "questions.csv"
DEFAULT_OUTPUT_PATH = REPO_ROOT / "docs" / "testing" / "owner-independent-results.json"

SET_LABEL = "uji independen pemilik repo"
EXPECTED_VALUES = ("answer", "location", "not_location")
SYNTHETIC_SITE = {"name": "Kost Umik Susi", "address": "Alamat simulasi uji independen"}

_LOG_FIELD = re.compile(r"(\w+)=(\S+)")


def _source_log_id(key: str) -> str:
    """A chunk key ("room_summary:facilities") as the chat_answer log writes it ("summary-facilities")."""
    source_type, _, source_id = key.partition(":")
    if source_type in {"faq", "room"}:
        return source_id
    if source_type == "profile":
        return f"profile-{source_id}"
    return f"summary-{source_id}"


def load_questions(path: Path) -> list[dict[str, str]]:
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
        if row.get("source_label") != SET_LABEL:
            raise ValueError(f"{qid}: label harus tepat {SET_LABEL!r}.")
        if row.get("used_for_training") != "false":
            raise ValueError(f"{qid}: used_for_training harus false.")
        if row.get("expected") not in EXPECTED_VALUES:
            raise ValueError(f"{qid}: expected tidak dikenal.")
        if not (row.get("question") or "").strip():
            raise ValueError(f"{qid}: pertanyaan kosong.")
    return rows


class _ChatAnswerCapture(logging.Handler):
    """Keeps the fields of the last chat_answer line (metadata only, never text)."""

    def __init__(self) -> None:
        super().__init__(logging.INFO)
        self.last: dict[str, str] | None = None

    def emit(self, record: logging.LogRecord) -> None:
        message = record.getMessage()
        if message.startswith("chat_answer "):
            self.last = dict(_LOG_FIELD.findall(message))


def _passes(expected: str, reply_type: str) -> bool:
    if expected == "not_location":
        return reply_type != "location"
    return reply_type == expected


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
    questions_path: Path = DEFAULT_QUESTIONS_PATH,
    faq_path: Path = DEFAULT_FAQ_PATH,
    knowledge_base_path: Path = DEFAULT_KNOWLEDGE_BASE_PATH,
    output_path: Path = DEFAULT_OUTPUT_PATH,
    artifacts_dir: Path = DEFAULT_ARTIFACTS_DIR,
    run_date: str | None = None,
    call_report: Any = None,
    before_path: Path | None = None,
    stage: str = "after",
) -> dict[str, Any]:
    questions = load_questions(questions_path)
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
            rows.append(
                {
                    "question_id": question["question_id"],
                    "question": question["question"],
                    "asal": question["asal"],
                    "expected": question["expected"],
                    "reply_type": body["reply_type"],
                    "pass": _passes(question["expected"], body["reply_type"]),
                    "answer_path": body.get("answer_path"),
                    "intent": body["intent"],
                    "chunk_ids": chunk_ids,
                    "top_score": fields.get("top_score"),
                    "judge": fields.get("judge"),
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
        chosen = [
            row
            for row in rows
            if (expected is None or row["expected"] == expected) and (asal is None or row["asal"] == asal)
        ]
        return {"pass": sum(1 for row in chosen if row["pass"]), "total": len(chosen)}

    before_summary: dict[str, Any] | None = None
    if before_path is not None and before_path.exists():
        earlier = json.loads(before_path.read_text(encoding="utf-8"))
        before_summary = {
            "path": _relative(before_path),
            "summary": earlier.get("summary"),
            "by_question": {row["question_id"]: row["reply_type"] for row in earlier.get("rows", [])},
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
        "label": "Set uji independen pemilik repo (chatbot-conversation R14 dan R15)",
        "generated_by": "python -m pipelines.owner_independent_evaluation",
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
                "label": SET_LABEL,
                "questions": len(rows),
            },
            "faq": {"path": _relative(faq_path), "sha256": _sha256_file(faq_path)},
            "knowledge_base": {"path": _relative(knowledge_base_path), "sha256": _sha256_file(knowledge_base_path)},
        },
        "pass_rule": (
            "answer: reply_type answer; location: reply_type location; not_location: reply_type selain location. "
            "expected_source_retrieved hanya informasi."
        ),
        "summary": {
            **tally(),
            "owner_questions": tally(asal="pemilik repo"),
            "by_expected": {value: tally(expected=value) for value in EXPECTED_VALUES},
        },
        "before": before_summary,
        "rows": rows,
    }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    return report
