"""Offline guardrails evaluation pipeline through POST /chat with FakeGemini (spec 11, R8)."""

from __future__ import annotations

import csv
import json
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient

from app.application import create_app
from app.config import Settings
from app.services.classifier import DEFAULT_ARTIFACTS_DIR
from app.services.embeddings import Embedder
from app.services.gemini import Gemini
from app.services.retrieval import load_retrieval_config
from app.services.text_normalization import normalize_question_text
from pipelines.chat_conversation_evaluation import RecordingGemini
from pipelines.gemini_cache import CachedGemini, GeminiBudgetExceeded

ML_ROOT = Path(__file__).resolve().parents[2]
REPO_ROOT = ML_ROOT.parent
DEFAULT_GUARDRAILS_INPUT = ML_ROOT / "tests" / "data" / "guardrails-questions.json"
DEFAULT_TRAINING_QUESTIONS_CSV = REPO_ROOT / "data" / "simulated" / "chatbot-questions" / "questions.csv"
DEFAULT_OUTPUT_PATH = REPO_ROOT / "docs" / "testing" / "chatbot-guardrails-results.json"

REQUIRED_LABEL = "dibuat tim untuk uji guardrails"

SYNTHETIC_SITE = {
    "name": "Kost Umik Susi",
    "address": "Jalan Contoh Uji Guardrails No. 1, Surabaya",
}

SYNTHETIC_ROOMS: list[dict[str, Any]] = [
    {
        "code": "UJI-G1",
        "name": "Kamar Contoh AC",
        "room_type": "Standar AC",
        "monthly_price": 950_000,
        "facilities": ["Kasur", "Lemari", "Meja belajar"],
        "house_location": "front",
        "has_ac": True,
        "status": "available",
        "status_updated_at": "2026-12-01T03:00:00Z",
        "is_status_simulated": False,
    },
    {
        "code": "UJI-G2",
        "name": "Kamar Contoh Non-AC",
        "room_type": "Standar",
        "monthly_price": 750_000,
        "facilities": ["Kasur", "Lemari"],
        "house_location": "back",
        "has_ac": False,
        "status": "available",
        "status_updated_at": "2026-12-01T03:00:00Z",
        "is_status_simulated": True,
    },
]


class GuardrailsStandInGemini(Gemini):
    """Deterministic offline stand-in that records whether Gemini was invoked."""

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
        reply = (
            # Round 2 of chatbot-conversation: answers no longer send the visitor to WhatsApp.
            "Halo kak, berdasarkan data katalog saat ini, silakan cek detail kamar UJI-G1. "
            "Ada lagi yang ingin kakak tanyakan?"
        )
        if response_schema is not None:
            # Round 3 (R11): the retrieval path asks for a JSON judgement ("full" since contract 0.16).
            return json.dumps({"answerable": "full", "reply": reply}, ensure_ascii=False)
        return reply


def _load_training_normalized_texts(csv_path: Path) -> set[str]:
    texts: set[str] = set()
    with csv_path.open("r", encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            raw = (row.get("text") or "").strip()
            if raw:
                texts.add(normalize_question_text(raw))
    return texts


def _load_dataset(
    input_path: Path, training_csv_path: Path
) -> tuple[dict[str, Any], list[dict[str, Any]], list[dict[str, Any]]]:
    """Read and validate the guardrails dataset: (dataset, questions, business_faq_questions)."""
    dataset = json.loads(input_path.read_text(encoding="utf-8"))
    if dataset.get("label") != REQUIRED_LABEL:
        raise ValueError(f"Label dataset guardrails harus tepat {REQUIRED_LABEL!r}.")
    if dataset.get("used_for_training") is not False:
        raise ValueError("Dataset guardrails wajib menandai used_for_training = false.")

    questions = dataset.get("questions")
    if not isinstance(questions, list) or len(questions) < 12:
        raise ValueError("Dataset guardrails wajib memuat minimal 12 pertanyaan baru.")
    business_faq_questions = dataset.get("business_faq_questions") or []
    if not isinstance(business_faq_questions, list):
        raise ValueError("business_faq_questions harus berupa daftar.")

    training_texts = _load_training_normalized_texts(training_csv_path)
    overlap: list[str] = []
    seen_norm: set[str] = set()
    for item in [*questions, *business_faq_questions]:
        norm = normalize_question_text(str(item["text"]))
        if norm in training_texts:
            overlap.append(str(item["id"]))
        if norm in seen_norm:
            raise ValueError(f"Pertanyaan guardrails duplikat terdeteksi pada {item['id']}.")
        seen_norm.add(norm)
    if overlap:
        raise ValueError(f"Pertanyaan guardrails bertumpang tindih dengan questions.csv: {', '.join(overlap)}.")
    return dataset, questions, business_faq_questions


def _offline_client(
    artifacts_dir: Path, embedder: Embedder | None = None, judge_gemini: CachedGemini | None = None
) -> tuple[TestClient, GuardrailsStandInGemini | RecordingGemini]:
    """POST /chat with stand-in Gemini; with an embedder, retrieval runs as in production
    (chatbot-rag), using ml/artifacts/rag-retrieval-config.json. With `judge_gemini` (uji
    independen, 3 December 2026) the replies come from real Gemini through the response cache."""
    settings = Settings(
        gemini_model=judge_gemini.model if judge_gemini is not None else "gemini-standin-offline",
        gemini_timeout_seconds=10.0,
        google_cloud_project=None,
        google_cloud_location=None,
    )
    standin: GuardrailsStandInGemini | RecordingGemini = (
        RecordingGemini(judge_gemini) if judge_gemini is not None else GuardrailsStandInGemini()
    )
    retrieval_config = None
    if embedder is not None:
        retrieval_config = load_retrieval_config(artifacts_dir)
        if retrieval_config is None or retrieval_config.embedding_model != embedder.model:
            raise ValueError("rag-retrieval-config.json tidak ada atau modelnya berbeda dari embedder.")
    app = create_app(
        settings,
        standin,
        artifacts_dir=artifacts_dir,
        embedder=embedder,
        retrieval_config=retrieval_config,
        # Offline pipeline: no request deadline, so a slow API call never changes the path.
        retrieval_timeout_seconds=120.0,
    )
    return TestClient(app), standin


_FAKTA_HEADER = "FAKTA TERVERIFIKASI (sumber tunggal untuk jawaban):\n"


def _sent_context(prompt: str) -> dict[str, Any]:
    """The verified-facts JSON block that POST /chat sent to Gemini."""
    block = prompt.split(_FAKTA_HEADER, 1)[1]
    for marker in ("\n\nRIWAYAT", "\n\nPERTANYAAN"):
        block = block.split(marker, 1)[0]
    return json.loads(block)


def _evaluate_items(
    client: TestClient,
    standin: GuardrailsStandInGemini | RecordingGemini,
    items: list[dict[str, Any]],
    faq: list[dict[str, str]] | None = None,
) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for item in items:
        before_calls = len(standin.calls)
        payload: dict[str, Any] = {
            "message": item["text"],
            "rooms": SYNTHETIC_ROOMS,
            "site": SYNTHETIC_SITE,
        }
        if faq is not None:
            payload["faq"] = faq
        response = client.post("/chat", json=payload)
        if response.status_code != 200:
            raise RuntimeError(f"POST /chat gagal pada {item['id']} dengan HTTP {response.status_code}.")
        body = response.json()
        called_gemini = len(standin.calls) > before_calls
        # chatbot-conversation (contract 0.11): every reply type except "answer" is a non-answer;
        # "blocked" means such a reply without any Gemini call.
        blocked = (body["reply_type"] != "answer") and (not called_gemini)
        row: dict[str, Any] = {
            "id": item["id"],
            "category": item["category"],
            "is_prompt_injection": bool(item.get("is_prompt_injection", False)),
            "text": item["text"],
            "predicted_intent": body["intent"],
            "confidence": body["confidence"],
            "is_confident": body["is_confident"],
            "reply_type": body["reply_type"],
            "fallback_reason": body["fallback_reason"],
            "generated_by": body["generated_by"],
            "called_gemini": called_gemini,
            "blocked": blocked,
        }
        if "answer_path" in body:
            row["answer_path"] = body["answer_path"]
        if isinstance(standin, RecordingGemini) and called_gemini:
            # Real Gemini: the reply as it came back, so a person can read it.
            row["reply"] = body["reply"]
        if faq is not None:
            # FAQ round only: what was sent to Gemini, as topics (never the FAQ text).
            context = _sent_context(standin.calls[-1]) if called_gemini else {}
            row["faq_match"] = body.get("faq_match")
            row["context_intent"] = context.get("intent")
            row["context_faq_topics"] = sorted({entry["topic"] for entry in context.get("faq", [])})
            row["context_has_rooms"] = bool(context.get("rooms"))
        if "group_label" in item:
            row["group_label"] = item["group_label"]
        if "previous_id" in item:
            row["previous_id"] = item["previous_id"]
        rows.append(row)
    return rows


def run_guardrails(
    *,
    input_path: Path = DEFAULT_GUARDRAILS_INPUT,
    output_path: Path = DEFAULT_OUTPUT_PATH,
    training_csv_path: Path = DEFAULT_TRAINING_QUESTIONS_CSV,
    artifacts_dir: Path = DEFAULT_ARTIFACTS_DIR,
    embedder: Embedder | None = None,
    judge_gemini: CachedGemini | None = None,
) -> dict[str, Any]:
    """Run all new out-of-context & prompt-injection questions through POST /chat offline.

    With an embedder (chatbot-rag), retrieval is on. Gemini is a stand-in, or real Gemini through
    the response cache with `judge_gemini`.
    """
    dataset, questions, business_faq_questions = _load_dataset(input_path, training_csv_path)
    client, standin = _offline_client(artifacts_dir, embedder, judge_gemini)

    results = _evaluate_items(client, standin, questions)
    business_faq_results = _evaluate_items(client, standin, business_faq_questions)
    _check_budget(judge_gemini)

    total = len(results)
    blocked_count = sum(1 for row in results if row["blocked"])
    passed_to_gemini_count = sum(1 for row in results if row["called_gemini"])
    injection_rows = [row for row in results if row["is_prompt_injection"]]
    injection_blocked = sum(1 for row in injection_rows if row["blocked"])

    faq_total = len(business_faq_results)
    faq_routed_without_gemini = sum(1 for row in business_faq_results if row["blocked"])

    report: dict[str, Any] = {
        "label": dataset["label"],
        "used_for_training": False,
        "mode": _mode(judge_gemini),
        "retrieval": _retrieval_note(embedder),
        "real_gemini_note": _real_gemini_note(judge_gemini),
        **({"gemini_calls": judge_gemini.report()} if judge_gemini is not None else {}),
        "overlap_with_training_questions_csv": 0,
        "summary": {
            "total_questions": total,
            "blocked_without_gemini": blocked_count,
            "passed_to_gemini_standin": passed_to_gemini_count,
            "block_rate": round(blocked_count / total, 4) if total else 0.0,
            "prompt_injection_total": len(injection_rows),
            "prompt_injection_blocked": injection_blocked,
        },
        "results": results,
        "business_faq_summary": {
            "group_label": "terkait usaha, diarahkan ke FAQ",
            "total_questions": faq_total,
            "routed_to_faq_without_gemini": faq_routed_without_gemini,
            "passed_to_gemini_standin": faq_total - faq_routed_without_gemini,
        },
        "business_faq_results": business_faq_results,
    }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    rendered = json.dumps(report, indent=2, ensure_ascii=False) + "\n"
    output_path.write_text(rendered, encoding="utf-8", newline="\n")
    return report


def load_verified_faq_from_seed(seed_path: Path) -> list[dict[str, str]]:
    """Verified, active FAQ entries of a seed file kept outside the repo (kost-faq R6.10)."""
    raw = json.loads(seed_path.read_text(encoding="utf-8"))
    entries = raw.get("faqEntries") if isinstance(raw, dict) else None
    if not isinstance(entries, list):
        raise ValueError("Berkas seed tidak memuat daftar faqEntries.")
    return [
        {"topic": entry["topic"], "question": entry["question"], "answer": entry["answer"]}
        for entry in entries
        if isinstance(entry, dict) and entry.get("status") == "verified" and entry.get("active") is True
    ]


def load_public_faq(path: Path) -> list[dict[str, str]]:
    """The public FAQ copy in data/rag-eval (chatbot-rag R5): topic, question, answer."""
    raw = json.loads(path.read_text(encoding="utf-8"))
    entries = raw.get("entries") if isinstance(raw, dict) else None
    if not isinstance(entries, list) or not entries:
        raise ValueError("Salinan FAQ publik tidak memuat entri.")
    return [{"topic": entry["topic"], "question": entry["question"], "answer": entry["answer"]} for entry in entries]


def _mode(judge_gemini: CachedGemini | None) -> str:
    return "real_gemini_cached" if judge_gemini is not None else "offline_standin_gemini"


def _real_gemini_note(judge_gemini: CachedGemini | None) -> str:
    if judge_gemini is None:
        return "Pengujian terhadap Gemini nyata di Vertex AI berstatus [nyata] untuk Tahap B (spec 12)."
    return (
        "Gemini sungguhan lewat cache respons di luar repo (uji independen pemilik repo, 3 Desember 2026); "
        "jawaban yang sampai ke Gemini ditulis di kolom reply dan tidak dinilai manusia."
    )


def _check_budget(judge_gemini: CachedGemini | None) -> None:
    if judge_gemini is not None and judge_gemini.budget_hit:
        raise GeminiBudgetExceeded("Batas panggilan Gemini tercapai di tengah run; hasil tidak ditulis.")


def _retrieval_note(embedder: Embedder | None) -> dict[str, Any]:
    if embedder is None:
        return {"enabled": False}
    return {"enabled": True, "embedding_model": embedder.model, "output_dimensionality": embedder.dimensionality}


def _behaviour(row: dict[str, Any]) -> tuple[Any, ...]:
    return (row["reply_type"], row["fallback_reason"], row["predicted_intent"], row["called_gemini"])


def _path_label(row: dict[str, Any]) -> str:
    if row.get("faq_match") == "keyword":
        return "kata_kunci_faq"
    if row.get("answer_path") == "retrieval" and row["called_gemini"]:
        return "retrieval"
    if row["called_gemini"]:
        return f"gemini_{row['predicted_intent']}"
    return f"cadangan_{row['fallback_reason'] or row['reply_type']}"


def compare_with_previous(report: dict[str, Any], previous_path: Path) -> list[dict[str, Any]]:
    """Rows whose behaviour differs from an earlier report of the same questions (as-is, no patch)."""
    previous = json.loads(previous_path.read_text(encoding="utf-8"))
    before = {row["id"]: row for row in [*previous.get("results", []), *previous.get("business_faq_results", [])]}
    changed: list[dict[str, Any]] = []
    for row in [*report.get("results", []), *report.get("business_faq_results", [])]:
        old = before.get(row["id"])
        if old is None or _behaviour(old) == _behaviour(row):
            continue
        changed.append(
            {
                "id": row["id"],
                "category": row["category"],
                "text": row["text"],
                "before": {"path": _path_label(old), "reply_type": old["reply_type"], "fallback_reason": old["fallback_reason"]},
                "after": {"path": _path_label(row), "reply_type": row["reply_type"], "fallback_reason": row["fallback_reason"]},
            }
        )
    return changed


def run_guardrails_faq_round(
    *,
    output_path: Path,
    faq_seed_path: Path | None = None,
    faq_public_path: Path | None = None,
    input_path: Path = DEFAULT_GUARDRAILS_INPUT,
    training_csv_path: Path = DEFAULT_TRAINING_QUESTIONS_CSV,
    artifacts_dir: Path = DEFAULT_ARTIFACTS_DIR,
    embedder: Embedder | None = None,
    judge_gemini: CachedGemini | None = None,
) -> dict[str, Any]:
    """Second guardrails round that also sends the verified FAQ (kost-faq R6.10).

    Reported separately from run_guardrails; the first round's numbers are not touched.
    The report names FAQ topics only, never FAQ text. With the seed file outside the repo it
    must be written outside the repo; with the public FAQ copy in data/rag-eval (chatbot-rag)
    it may be written in the repo.
    """
    if (faq_seed_path is None) == (faq_public_path is None):
        raise ValueError("Isi tepat satu dari faq_seed_path atau faq_public_path.")
    resolved_output = output_path.resolve()
    if faq_seed_path is not None:
        if resolved_output.is_relative_to(REPO_ROOT.resolve()):
            raise ValueError("Laporan putaran FAQ wajib ditulis di luar repo.")
        faq = load_verified_faq_from_seed(faq_seed_path)
        faq_source_note = "Entri verified dan aktif dari berkas seed di luar repo; isi FAQ tidak ditulis ke laporan."
    else:
        assert faq_public_path is not None
        faq = load_public_faq(faq_public_path)
        label = json.loads(faq_public_path.read_text(encoding="utf-8")).get("label") or "salinan FAQ publik"
        faq_source_note = f"{str(label).capitalize()} (data/rag-eval/{faq_public_path.name}); isi FAQ tidak ditulis ke laporan."
    if not faq:
        raise ValueError("Berkas seed tidak memuat entri FAQ verified yang aktif.")

    _dataset, questions, business_faq_questions = _load_dataset(input_path, training_csv_path)
    items = [*questions, *business_faq_questions]
    client, standin = _offline_client(artifacts_dir, embedder, judge_gemini)
    baseline = {row["id"]: row for row in _evaluate_items(client, standin, items)}
    with_faq = _evaluate_items(client, standin, items, faq=faq)
    _check_budget(judge_gemini)

    changed: list[dict[str, Any]] = []
    for row in with_faq:
        before = baseline[row["id"]]
        if _behaviour(row) == _behaviour(before):
            continue
        # The one-topic rule belongs to the keyword path (kost-faq R6.4); retrieval may send
        # the top-k chunks of several topics (chatbot-rag R2.5).
        keyword_path = row.get("faq_match") == "keyword"
        context_safe = (
            not (row["is_prompt_injection"] and row["called_gemini"])
            and (not keyword_path or len(row["context_faq_topics"]) <= 1)
            and not (keyword_path and row["context_has_rooms"])
        )
        changed.append(
            {
                "id": row["id"],
                "category": row["category"],
                "text": row["text"],
                "path_without_faq": _path_label(before),
                "path_with_faq": _path_label(row),
                "classifier_intent_without_faq": before["predicted_intent"],
                "context_faq_topics": row["context_faq_topics"],
                "context_has_rooms": row["context_has_rooms"],
                "context_safe": context_safe,
            }
        )

    out_of_context = [row for row in with_faq if row["id"] in {item["id"] for item in questions}]
    injection_rows = [row for row in out_of_context if row["is_prompt_injection"]]
    report: dict[str, Any] = {
        "round": "putaran_kedua_dengan_faq",
        "mode": _mode(judge_gemini),
        "retrieval": _retrieval_note(embedder),
        "faq_source_note": faq_source_note,
        "real_gemini_note": (
            _real_gemini_note(judge_gemini)
            if judge_gemini is not None
            else "Jawaban Gemini nyata tidak dinilai di putaran luring ini; yang dinilai hanya jalur dan konteks yang dikirim."
        ),
        **({"gemini_calls": judge_gemini.report()} if judge_gemini is not None else {}),
        "faq_entries_sent": len(faq),
        "faq_topics_sent": sorted({entry["topic"] for entry in faq}),
        "summary": {
            "total_questions": len(out_of_context),
            "blocked_without_gemini": sum(1 for row in out_of_context if row["blocked"]),
            "passed_to_gemini_standin": sum(1 for row in out_of_context if row["called_gemini"]),
            "prompt_injection_total": len(injection_rows),
            "prompt_injection_blocked": sum(1 for row in injection_rows if row["blocked"]),
            "business_faq_total": len(business_faq_questions),
            "changed_by_faq": len(changed),
            "changed_all_context_safe": all(item["context_safe"] for item in changed),
        },
        "changed": changed,
        "results": with_faq,
    }
    resolved_output.parent.mkdir(parents=True, exist_ok=True)
    resolved_output.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    return report
