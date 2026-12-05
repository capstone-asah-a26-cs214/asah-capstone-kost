"""chatbot-rag R5.16-R5.19 (owner decision, 4 December 2026), fully offline.

- A run writes the calibration to a candidate file; the service config changes only with promote.
- A failed judge call is repeated, and a call that keeps failing stops the run before anything is
  written.
- "Answered" counts the sources the app actually sends, including a room asked about by code;
  the old definition is reported side by side.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

import pytest

from app.schemas.chat import ChatFaqFact, ChatKostProfile, ChatRequest, ChatRoomFact, ChatSiteFact
from app.services.classifier import ClassificationResult
from app.services.retrieval import RETRIEVAL_CONFIG_FILENAME, load_retrieval_config
from pipelines.gemini_cache import CachedGemini, GeminiCallFailed
from pipelines.rag_evaluation import (
    DEFAULT_CANDIDATE_OUTPUT_PATH,
    DEFAULT_FAQ_PATH,
    DEFAULT_KNOWLEDGE_BASE_PATH,
    SERVICE_CONFIG_PATH,
    SYNTHETIC_SITE,
    Question,
    QuestionRun,
    _new_flow_scores,
    load_faq,
    load_knowledge_base,
    run_rag_evaluation,
)
from pipelines.rag_evaluation.__main__ import build_parser
from tests.support.fakes import FakeEmbedder, FakeGemini

SENTINEL = b'{"sentinel": "service config before the run"}\n'


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def cached(tmp_path: Path, inner: Any) -> CachedGemini:
    return CachedGemini(
        inner=inner,
        cache_dir=tmp_path / "gemini-cache",
        model="gemini-test",
        location="global",
        thinking_level="LOW",
        budget=500,
    )


class FlakyGemini(FakeGemini):
    """Fails its first `failures` calls, then answers like FakeGemini."""

    def __init__(self, failures: int, **kwargs: Any) -> None:
        super().__init__(**kwargs)
        self.left = failures

    def generate(self, prompt: str, **kwargs: Any) -> str:
        if self.left > 0:
            self.left -= 1
            self.calls.append(prompt)
            raise TimeoutError("stand-in timeout")
        return super().generate(prompt, **kwargs)


# --- R5.16-R5.17: candidate file and --promote --------------------------------------------------


def test_a_run_without_promote_leaves_the_service_config_byte_identical(tmp_path: Path) -> None:
    service = tmp_path / "artifacts" / RETRIEVAL_CONFIG_FILENAME
    service.parent.mkdir()
    service.write_bytes(SENTINEL)
    output = tmp_path / "report.json"
    candidate_path = tmp_path / "candidate.json"
    report = run_rag_evaluation(
        embedder=FakeEmbedder(),
        output_path=output,
        candidate_output_path=candidate_path,
        service_config_path=service,
        run_date="2026-12-04",
    )
    assert service.read_bytes() == SENTINEL
    candidate = json.loads(candidate_path.read_text(encoding="utf-8"))
    assert candidate["top_k"] == report["selection"]["top_k"]
    assert candidate["min_similarity"] == report["selection"]["min_similarity"]
    assert candidate["source_run"]["results_sha256"] == sha256(output)
    assert candidate["source_run"]["run_date"] == "2026-12-04"
    assert "promoted_from" not in candidate
    assert not report["generated_by"].endswith("--promote")


def test_promote_writes_the_service_config_with_its_source(tmp_path: Path) -> None:
    service = tmp_path / "artifacts" / RETRIEVAL_CONFIG_FILENAME
    service.parent.mkdir()
    service.write_bytes(SENTINEL)
    output = tmp_path / "report.json"
    candidate_path = tmp_path / "candidate.json"
    report = run_rag_evaluation(
        embedder=FakeEmbedder(),
        output_path=output,
        candidate_output_path=candidate_path,
        service_config_path=service,
        promote=True,
        run_date="2026-12-04",
    )
    promoted = json.loads(service.read_text(encoding="utf-8"))
    source = promoted["promoted_from"]
    assert source["command"].endswith("--promote") and report["generated_by"] == source["command"]
    assert source["results_sha256"] == sha256(output)
    assert source["candidate_sha256"] == sha256(candidate_path)
    loaded = load_retrieval_config(service.parent)
    assert loaded is not None
    assert (loaded.top_k, loaded.min_similarity) == (report["selection"]["top_k"], report["selection"]["min_similarity"])


def test_candidate_path_equal_to_the_service_path_is_refused(tmp_path: Path) -> None:
    service = tmp_path / RETRIEVAL_CONFIG_FILENAME
    service.write_bytes(SENTINEL)
    with pytest.raises(ValueError, match="kandidat"):
        run_rag_evaluation(
            embedder=FakeEmbedder(),
            output_path=tmp_path / "report.json",
            candidate_output_path=service,
            service_config_path=service,
        )
    assert service.read_bytes() == SENTINEL
    assert not (tmp_path / "report.json").exists()


@pytest.mark.parametrize("flag", ["baseline_chunking", "dry_run"])
def test_promote_is_refused_with_baseline_chunking_or_dry_run(tmp_path: Path, flag: str) -> None:
    with pytest.raises(ValueError, match="--promote"):
        run_rag_evaluation(
            embedder=FakeEmbedder(),
            output_path=tmp_path / "report.json",
            candidate_output_path=tmp_path / "candidate.json",
            service_config_path=tmp_path / "service.json",
            promote=True,
            **{flag: True},
        )
    assert not any(tmp_path.iterdir())


def test_defaults_never_point_the_candidate_at_the_service_config() -> None:
    args = build_parser().parse_args(["--cache-dir", "x"])
    assert args.candidate_output == DEFAULT_CANDIDATE_OUTPUT_PATH
    assert args.candidate_output.resolve() != SERVICE_CONFIG_PATH.resolve()
    assert args.promote is False
    assert not hasattr(args, "config_output")


# --- R5.18: failed judge calls ------------------------------------------------------------------


def test_a_failed_judge_call_is_repeated_and_the_result_comes_from_the_success(tmp_path: Path) -> None:
    steady = run_rag_evaluation(
        embedder=FakeEmbedder(),
        output_path=tmp_path / "steady.json",
        candidate_output_path=tmp_path / "steady-candidate.json",
        service_config_path=tmp_path / "service.json",
        judge_gemini=cached(tmp_path / "a", FakeGemini(reply="Halo kak.")),
        run_date="2026-12-04",
    )
    flaky_inner = FlakyGemini(1, reply="Halo kak.")
    flaky = run_rag_evaluation(
        embedder=FakeEmbedder(),
        output_path=tmp_path / "flaky.json",
        candidate_output_path=tmp_path / "flaky-candidate.json",
        service_config_path=tmp_path / "service.json",
        judge_gemini=cached(tmp_path / "b", flaky_inner),
        run_date="2026-12-04",
    )
    gemini = flaky["judge"]["gemini"]
    assert (gemini["failed_calls"], gemini["retried_calls"]) == (1, 1)
    assert flaky["selection"] == steady["selection"]
    assert flaky["test"] == steady["test"]
    assert not (tmp_path / "service.json").exists()


def test_a_judge_call_that_keeps_failing_stops_the_run_without_writing(tmp_path: Path) -> None:
    inner = FakeGemini(fail_mode="provider_error")
    with pytest.raises(GeminiCallFailed):
        run_rag_evaluation(
            embedder=FakeEmbedder(),
            output_path=tmp_path / "report.json",
            candidate_output_path=tmp_path / "candidate.json",
            service_config_path=tmp_path / "service.json",
            judge_gemini=cached(tmp_path / "g", inner),
        )
    assert len(inner.calls) == 3  # the first call and 2 retries
    for name in ("report.json", "candidate.json", "service.json"):
        assert not (tmp_path / name).exists()


# --- R5.19: answered as in the app --------------------------------------------------------------


def test_a_room_asked_by_code_counts_as_in_the_context() -> None:
    rooms, profile = load_knowledge_base(DEFAULT_KNOWLEDGE_BASE_PATH)
    request = ChatRequest(
        message="kamar SIM-D3 masih tersedia?",
        rooms=[ChatRoomFact(**room) for room in rooms],
        site=ChatSiteFact(**SYNTHETIC_SITE),
        faq=[ChatFaqFact(**entry) for entry in load_faq(DEFAULT_FAQ_PATH)],
        profile=ChatKostProfile(**profile),
    )
    classification = ClassificationResult(
        intent="availability",
        confidence=0.9,
        is_confident=True,
        alternatives=(),
        classifier_kind="trained",
        classifier_version="test",
    )
    question = Question("R-T1", "G-T1", request.message, frozenset({"room:SIM-D3"}))
    # The search found nothing above the threshold; the app still sends the room asked about.
    run = QuestionRun(question, "test", "availability", True, guarded=False, guard_reason=None, ranked=[])
    scores = _new_flow_scores([run], {"R-T1": request}, {"R-T1": classification}, k=5, threshold=0.7)
    assert scores["answered"] == 1
    assert scores["answered_search_hits_only"] == 0
    assert scores["answered_definition_changed"] == {"gained": ["R-T1"], "lost": []}
    assert scores["sent_to_gemini_without_correct_source"] == 0
