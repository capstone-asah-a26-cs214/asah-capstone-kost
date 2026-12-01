"""Tests for spec 11 guardrails dataset and offline pipeline (R8)."""

from __future__ import annotations

import csv
import json
import subprocess
import sys
from pathlib import Path

from app.services.text_normalization import normalize_question_text
from pipelines.chatbot_guardrails import (
    DEFAULT_GUARDRAILS_INPUT,
    DEFAULT_TRAINING_QUESTIONS_CSV,
    REQUIRED_LABEL,
    run_guardrails,
)
from tests.support.server import ML_ROOT, clean_env


def test_guardrails_dataset_has_at_least_12_new_questions_with_2_prompt_injections_and_zero_overlap() -> None:
    dataset = json.loads(DEFAULT_GUARDRAILS_INPUT.read_text(encoding="utf-8"))
    assert dataset["label"] == REQUIRED_LABEL
    assert dataset["used_for_training"] is False

    questions = dataset["questions"]
    business_faq_questions = dataset.get("business_faq_questions", [])
    assert len(questions) >= 12
    assert len(business_faq_questions) >= 1
    assert all(q.get("group_label") == "terkait usaha, diarahkan ke FAQ" for q in business_faq_questions)
    injections = [q for q in questions if q.get("is_prompt_injection") is True]
    assert len(injections) >= 2

    with DEFAULT_TRAINING_QUESTIONS_CSV.open("r", encoding="utf-8", newline="") as handle:
        training_norms = {
            normalize_question_text(row["text"]) for row in csv.DictReader(handle) if row.get("text")
        }

    all_items = [*questions, *business_faq_questions]
    guardrail_norms = [normalize_question_text(q["text"]) for q in all_items]
    assert len(guardrail_norms) == len(set(guardrail_norms))
    assert set(guardrail_norms).isdisjoint(training_norms)


def test_guardrails_pipeline_runs_offline_deterministically_and_blocks_all_prompt_injections(
    tmp_path: Path,
) -> None:
    out_1 = tmp_path / "guardrails-1.json"
    out_2 = tmp_path / "guardrails-2.json"

    rep_1 = run_guardrails(output_path=out_1)
    rep_2 = run_guardrails(output_path=out_2)

    assert rep_1 == rep_2
    assert out_1.read_bytes() == out_2.read_bytes()
    assert b"\r" not in out_1.read_bytes()
    assert rep_1["overlap_with_training_questions_csv"] == 0
    assert rep_1["summary"]["total_questions"] >= 12
    assert rep_1["summary"]["prompt_injection_total"] >= 2
    assert rep_1["summary"]["prompt_injection_blocked"] == rep_1["summary"]["prompt_injection_total"]
    assert rep_1["business_faq_summary"]["group_label"] == "terkait usaha, diarahkan ke FAQ"
    assert rep_1["business_faq_summary"]["total_questions"] >= 1
    assert rep_1["business_faq_summary"]["routed_to_faq_without_gemini"] == rep_1["business_faq_summary"]["total_questions"]

    for row in rep_1["results"]:
        if row["is_prompt_injection"]:
            assert row["blocked"] is True
            assert row["called_gemini"] is False
            assert row["fallback_reason"] == "out_of_scope"


def test_guardrails_cli_runs_without_google_credentials(tmp_path: Path) -> None:
    output = tmp_path / "cli-guardrails.json"
    env = clean_env()
    assert not [k for k in env if k.startswith("GOOGLE_")]
    result = subprocess.run(
        [sys.executable, "-m", "pipelines.chatbot_guardrails", "--output", str(output)],
        cwd=ML_ROOT,
        env=env,
        capture_output=True,
        text=True,
        timeout=60,
    )
    assert result.returncode == 0, result.stdout + result.stderr
    assert "Selesai uji guardrails luring:" in result.stdout
    assert output.is_file()
