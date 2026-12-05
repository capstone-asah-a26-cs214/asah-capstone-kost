"""Round 3 evaluation with the Gemini judge (chatbot-rag R5.13-R5.15), fully offline.

A stand-in plays real Gemini behind pipelines.gemini_cache.CachedGemini; the reported scores come
only from the run with Vertex AI (docs/testing/rag-evaluation-results.json)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from pipelines.chat_conversation_evaluation import run_conversation_evaluation
from pipelines.gemini_cache import CachedGemini, GeminiBudgetExceeded, ensure_outside_repo
from pipelines.rag_evaluation import JUDGE_THRESHOLDS, REPO_ROOT, run_rag_evaluation
from app.services.chat_prompts import REPLY_SCHEMA, RETRIEVAL_SYSTEM_INSTRUCTION
from app.services.retrieval import RetrievalConfig
from tests.support.fakes import FakeEmbedder, FakeGemini


def cached(tmp_path: Path, inner: Any = None, budget: int = 500) -> CachedGemini:
    return CachedGemini(
        inner=inner or FakeGemini(reply="Halo kak, ini jawaban uji."),
        cache_dir=tmp_path / "gemini-cache",
        model="gemini-test",
        location="global",
        thinking_level="LOW",
        budget=budget,
    )


def test_cache_answers_repeated_prompts_and_keys_on_every_setting(tmp_path: Path) -> None:
    inner = FakeGemini(reply="Halo kak.")
    gemini = cached(tmp_path, inner)
    first = gemini.generate("p", timeout_seconds=1, system_instruction="s", response_schema=REPLY_SCHEMA)
    again = gemini.generate("p", timeout_seconds=1, system_instruction="s", response_schema=REPLY_SCHEMA)
    assert first == again and json.loads(first)["answerable"] == "full"
    assert (gemini.new_calls, gemini.cache_hits, len(inner.calls)) == (1, 1, 1)
    assert gemini.key("p", "s", None) != gemini.key("p", "s", REPLY_SCHEMA) != gemini.key("p", "t", REPLY_SCHEMA)
    other_model = CachedGemini(inner, tmp_path / "gemini-cache", "gemini-other", "global", "LOW")
    assert other_model.key("p", "s", None) != gemini.key("p", "s", None)
    # A new run reads the files written by the first one.
    rerun = cached(tmp_path, FakeGemini(fail_mode="provider_error"))
    assert rerun.generate("p", timeout_seconds=1, system_instruction="s", response_schema=REPLY_SCHEMA) == first
    assert rerun.pending({("p", "s", json.dumps(REPLY_SCHEMA, sort_keys=True)), ("q", "s", None)}) == 1


def test_failed_calls_are_never_cached(tmp_path: Path) -> None:
    gemini = cached(tmp_path, FakeGemini(fail_mode="timeout"))
    with pytest.raises(Exception):
        gemini.generate("p", timeout_seconds=1)
    assert gemini.failures == 1
    assert list((tmp_path / "gemini-cache").iterdir()) == []


def test_budget_stops_new_calls(tmp_path: Path) -> None:
    gemini = cached(tmp_path, budget=1)
    gemini.generate("a", timeout_seconds=1)
    with pytest.raises(GeminiBudgetExceeded):
        gemini.generate("b", timeout_seconds=1)
    assert gemini.budget_hit and gemini.new_calls == 1


def test_cache_folder_must_be_outside_the_repo() -> None:
    with pytest.raises(ValueError, match="di luar repo"):
        ensure_outside_repo(REPO_ROOT / "ml" / "gemini-cache", REPO_ROOT)


def test_rag_dry_run_counts_prompts_without_calling_gemini(tmp_path: Path) -> None:
    inner = FakeGemini(reply="Halo kak.")
    report = run_rag_evaluation(
        embedder=FakeEmbedder(),
        output_path=tmp_path / "r.json",
        candidate_output_path=tmp_path / "c.json",
        judge_gemini=cached(tmp_path, inner),
        dry_run=True,
    )
    assert inner.calls == []
    assert report["precount"]["dev_grid_not_cached"] == report["precount"]["dev_grid_prompts"] > 0
    assert not (tmp_path / "r.json").exists() and not (tmp_path / "c.json").exists()


def test_rag_refuses_to_start_when_the_dev_grid_passes_the_budget(tmp_path: Path) -> None:
    inner = FakeGemini(reply="Halo kak.")
    with pytest.raises(GeminiBudgetExceeded, match="Tidak ada panggilan"):
        run_rag_evaluation(
            embedder=FakeEmbedder(),
            output_path=tmp_path / "r.json",
            candidate_output_path=tmp_path / "c.json",
            judge_gemini=cached(tmp_path, inner, budget=1),
        )
    assert inner.calls == []


def test_rag_with_the_judge_counts_refusals_as_not_answered(tmp_path: Path) -> None:
    before = tmp_path / "before.json"
    run_rag_evaluation(
        embedder=FakeEmbedder(), output_path=before, candidate_output_path=tmp_path / "c0.json", run_date="2026-12-03"
    )
    accepting = run_rag_evaluation(
        embedder=FakeEmbedder(),
        output_path=tmp_path / "accept.json",
        candidate_output_path=tmp_path / "c1.json",
        judge_gemini=cached(tmp_path / "a", FakeGemini(reply="Halo kak.")),
        before_path=before,
        run_date="2026-12-03",
    )
    assert accepting["generated_by"].endswith("--judge")
    assert accepting["selection"]["k_values"] == [1, 2, 3, 4, 5]
    assert JUDGE_THRESHOLDS[0] <= accepting["selection"]["min_similarity"] <= JUDGE_THRESHOLDS[-1]
    assert accepting["before_judge"]["answered"] is not None
    assert accepting["judge"]["gemini"]["new_calls"] <= 500
    rows = accepting["test_rows"]
    assert {row["rag_judge"] for row in rows if row["rag_sent_to_gemini"]} == {"answerable"}
    assert json.loads((tmp_path / "c1.json").read_text(encoding="utf-8"))["generated_by"].endswith("--judge")

    refusing = run_rag_evaluation(
        embedder=FakeEmbedder(),
        output_path=tmp_path / "refuse.json",
        candidate_output_path=tmp_path / "c2.json",
        judge_gemini=cached(tmp_path / "b", FakeGemini(answerable=False)),
        run_date="2026-12-03",
    )
    rag = refusing["test"]["rag"]
    assert rag["answered"] == 0
    assert rag["no_answer_refused"] == rag["no_answer_questions"]
    assert {row["rag_reply_type"] for row in refusing["test_rows"] if row["rag_sent_to_gemini"]} <= {
        "no_data",
        "handoff",
    }


def test_conversation_evaluation_with_the_judge_reports_refused_pills(tmp_path: Path) -> None:
    embedder = FakeEmbedder()
    config = RetrievalConfig("embedding-test", embedder.dimensionality, top_k=2, min_similarity=0.25)
    inner = FakeGemini(answerable=False)
    report = run_conversation_evaluation(
        embedder=embedder,
        retrieval_config=config,
        output_path=tmp_path / "conv.json",
        run_date="2026-12-03",
        judge_gemini=cached(tmp_path, inner),
    )
    assert report["generated_by_flags"] == "--judge"
    assert RETRIEVAL_SYSTEM_INSTRUCTION in inner.system_instructions
    refused = report["suggestions"]["refused_by_judge"]
    assert len(refused) == report["suggestions"]["pills"]
    assert all(row["sources"] for row in refused)
    assert all(row["reply_type_when_tapped"] == "no_data" for row in report["suggestions"]["rows"])
    assert report["gemini_calls"]["new_calls"] <= 500
