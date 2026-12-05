"""pipelines.rag_evaluation with the offline stand-in embedder (spec chatbot-rag R5).

These tests check the data and the method, not the scores: the reported scores come only
from the run with Vertex AI embeddings (docs/testing/rag-evaluation-results.json).
"""

from __future__ import annotations

import csv
import json
from pathlib import Path

import pytest

from pipelines.rag_evaluation import (
    DEFAULT_FAQ_PATH,
    DEFAULT_KNOWLEDGE_BASE_PATH,
    DEFAULT_QUESTIONS_PATH,
    KINDS,
    NO_ANSWER,
    OFF_TOPIC,
    QUESTION_LABEL,
    REPO_ROOT,
    load_knowledge_base,
    run_rag_evaluation,
    split_groups,
    load_questions,
    DEFAULT_SPEC8_QUESTIONS_PATH,
    DEFAULT_GUARDRAILS_PATH,
)
from pipelines.rag_evaluation.baseline_chunks import baseline_expected
from pipelines.rag_evaluation.embedding_cache import CachingCountingEmbedder, EmbeddingCallLimitExceeded
from app.schemas.chat import ChatFaqFact, ChatKostProfile, ChatRoomFact
from app.services.knowledge_base import build_chunks, slug
from tests.support.fakes import FakeEmbedder


def chunk_keys() -> set[str]:
    rooms, profile = load_knowledge_base(DEFAULT_KNOWLEDGE_BASE_PATH)
    faq = json.loads(DEFAULT_FAQ_PATH.read_text(encoding="utf-8"))["entries"]
    chunks = build_chunks(
        [ChatRoomFact(**room) for room in rooms],
        [ChatFaqFact(topic=e["topic"], question=e["question"], answer=e["answer"]) for e in faq],
        ChatKostProfile(**profile),
    )
    return {chunk.key for chunk in chunks}


def test_question_set_is_labelled_grouped_and_free_of_overlap() -> None:
    questions = load_questions(
        DEFAULT_QUESTIONS_PATH,
        chunk_keys=chunk_keys(),
        spec8_path=DEFAULT_SPEC8_QUESTIONS_PATH,
        guardrails_path=DEFAULT_GUARDRAILS_PATH,
    )
    assert len(questions) >= 150
    no_answer = [q for q in questions if not q.answerable]
    assert 0.2 <= len(no_answer) / len(questions) <= 0.35
    with DEFAULT_QUESTIONS_PATH.open(encoding="utf-8", newline="") as handle:
        rows = list(csv.DictReader(handle))
    assert {row["source_label"] for row in rows} == {QUESTION_LABEL}
    assert {row["used_for_training"] for row in rows} == {"false"}
    assert NO_ANSWER in {row["expected_sources"] for row in rows}


def test_synthetic_knowledge_base_avoids_the_interview_prices() -> None:
    raw = DEFAULT_KNOWLEDGE_BASE_PATH.read_text(encoding="utf-8")
    assert "600000" not in raw and "700000" not in raw
    rooms, _profile = load_knowledge_base(DEFAULT_KNOWLEDGE_BASE_PATH)
    assert all(room["code"].startswith("SIM-") for room in rooms)


def test_split_keeps_groups_whole_and_is_stratified_and_seeded() -> None:
    questions = load_questions(
        DEFAULT_QUESTIONS_PATH,
        chunk_keys=chunk_keys(),
        spec8_path=DEFAULT_SPEC8_QUESTIONS_PATH,
        guardrails_path=DEFAULT_GUARDRAILS_PATH,
    )
    split = split_groups(questions)
    assert split == split_groups(questions)
    for kind in KINDS:
        groups = {q.group_id for q in questions if q.kind == kind}
        assert groups, kind
        dev = [g for g in groups if split[g] == "dev"]
        assert len(dev) == len(groups) // 2


def test_round_two_groups_cover_each_facility_unticked_ones_and_off_topic() -> None:
    """chatbot-rag R5.10: per-facility questions, unticked facilities stay none, off_topic exists."""
    questions = load_questions(
        DEFAULT_QUESTIONS_PATH,
        chunk_keys=chunk_keys(),
        spec8_path=DEFAULT_SPEC8_QUESTIONS_PATH,
        guardrails_path=DEFAULT_GUARDRAILS_PATH,
    )
    _rooms, profile = load_knowledge_base(DEFAULT_KNOWLEDGE_BASE_PATH)
    expected = set().union(*(q.expected for q in questions))
    for label in profile["shared_facilities"]:
        assert f"profile:shared-{slug(label)}" in expected, label
    assert "profile:shared_facilities" not in expected
    assert not {"Parkir mobil", "TV bersama"} & set(profile["shared_facilities"])
    assert len({q.group_id for q in questions if q.kind == OFF_TOPIC}) >= 6
    texts = {q.text: q.kind for q in questions}
    assert texts["bisa parkir mobil di kos?"] == NO_ANSWER
    assert texts["ada kulkas bersama?"] == NO_ANSWER


def test_baseline_mapping_joins_shared_facilities_and_drops_facility_summaries() -> None:
    assert baseline_expected(frozenset({"profile:shared-cctv", "faq:faq-14"})) == frozenset(
        {"profile:shared_facilities", "faq:faq-14"}
    )
    assert baseline_expected(frozenset({"room_summary:facility-shower", "room:SIM-D1"})) == frozenset({"room:SIM-D1"})
    assert baseline_expected(frozenset({"room_summary:facility-shower"})) == frozenset()


def test_overlap_with_the_spec8_dataset_is_refused(tmp_path: Path) -> None:
    with DEFAULT_SPEC8_QUESTIONS_PATH.open(encoding="utf-8", newline="") as handle:
        spec8_text = next(csv.DictReader(handle))["text"]
    path = tmp_path / "questions.csv"
    path.write_text(
        "question_id,group_id,question,expected_sources,source_label,used_for_training\n"
        f'X1,G1,"{spec8_text}",none,{QUESTION_LABEL},false\n',
        encoding="utf-8",
    )
    with pytest.raises(ValueError, match="tumpang tindih"):
        load_questions(path, chunk_keys=chunk_keys(), spec8_path=DEFAULT_SPEC8_QUESTIONS_PATH, guardrails_path=DEFAULT_GUARDRAILS_PATH)


def test_pipeline_runs_offline_and_writes_report_and_config(tmp_path: Path) -> None:
    cached = CachingCountingEmbedder(FakeEmbedder(), tmp_path / "cache", repo_root=REPO_ROOT)
    output = tmp_path / "report.json"
    config = tmp_path / "config.json"
    report = run_rag_evaluation(
        embedder=cached, output_path=output, candidate_output_path=config, run_date="2026-12-03", call_report=cached
    )
    assert report["selection"]["chosen_on"] == "dev"
    assert 1 <= report["selection"]["top_k"] <= 5
    assert 0.30 <= report["selection"]["min_similarity"] <= 0.90
    assert report["embedding_model"] == "embedding-test"
    assert report["run_date"] == "2026-12-03"
    assert {"rag", "legacy_flow"} <= set(report["test"])
    assert report["embedding_calls"]["api_requests"] > 0
    written = json.loads(config.read_text(encoding="utf-8"))
    assert written["selected_on"] == "dev"
    # chatbot-conversation R10: the lower threshold comes from dev and never passes the answer threshold.
    floor = report["selection"]["out_of_scope_below"]
    assert floor is not None and 0.30 <= floor <= report["selection"]["min_similarity"]
    assert written["out_of_scope_below"] == floor
    assert {"floor", "floor_disabled_for_comparison"} <= set(report["test"])
    assert report["test"]["floor"]["off_topic_questions"] > 0
    assert {row["kind"] for row in report["test_rows"]} == {"answerable", NO_ANSWER, OFF_TOPIC}

    # A rerun hits the cache only and gives the same report.
    again = CachingCountingEmbedder(FakeEmbedder(), tmp_path / "cache", repo_root=REPO_ROOT)
    second = run_rag_evaluation(
        embedder=again, output_path=tmp_path / "again.json", candidate_output_path=tmp_path / "c2.json", run_date="2026-12-03", call_report=again
    )
    assert again.api_requests == 0
    assert second["selection"] == report["selection"]
    assert second["test"] == report["test"]

    # Baseline chunking: same questions, old chunks, report only (R5.12).
    baseline_config = tmp_path / "baseline-config.json"
    baseline = run_rag_evaluation(
        embedder=FakeEmbedder(),
        output_path=tmp_path / "baseline.json",
        candidate_output_path=baseline_config,
        run_date="2026-12-03",
        baseline_chunking=True,
    )
    assert not baseline_config.exists()
    assert baseline["generated_by"].endswith("--baseline-chunking")
    assert "profile" in baseline["data"]["chunk_sources"]
    assert baseline["data"]["chunks"] < report["data"]["chunks"]
    assert baseline["questions_left_out_after_mapping"] == []
    sent = {source for row in baseline["test_rows"] for source in row["rag_sources_sent"]}
    assert not any(source.startswith(("profile:shared-", "room_summary:facility-")) for source in sent)


def test_cache_refuses_a_folder_inside_the_repo() -> None:
    with pytest.raises(ValueError, match="di luar repo"):
        CachingCountingEmbedder(FakeEmbedder(), REPO_ROOT / "ml" / "cache", repo_root=REPO_ROOT)


def test_cache_keys_include_model_and_dimensionality(tmp_path: Path) -> None:
    first = CachingCountingEmbedder(FakeEmbedder(model="m1"), tmp_path, repo_root=REPO_ROOT)
    first.embed(["parkir motor"], task="RETRIEVAL_QUERY")
    other_model = CachingCountingEmbedder(FakeEmbedder(model="m2"), tmp_path, repo_root=REPO_ROOT)
    other_model.embed(["parkir motor"], task="RETRIEVAL_QUERY")
    other_dim = CachingCountingEmbedder(FakeEmbedder(model="m1", dimensionality=128), tmp_path, repo_root=REPO_ROOT)
    other_dim.embed(["parkir motor"], task="RETRIEVAL_QUERY")
    other_task = CachingCountingEmbedder(FakeEmbedder(model="m1"), tmp_path, repo_root=REPO_ROOT)
    other_task.embed(["parkir motor"], task="RETRIEVAL_DOCUMENT")
    assert (other_model.cache_hits, other_dim.cache_hits, other_task.cache_hits) == (0, 0, 0)
    same = CachingCountingEmbedder(FakeEmbedder(model="m1"), tmp_path, repo_root=REPO_ROOT)
    same.embed(["parkir motor"], task="RETRIEVAL_QUERY")
    assert (same.cache_hits, same.api_requests) == (1, 0)
    stored = "".join(path.read_text(encoding="utf-8") for path in tmp_path.rglob("*.json"))
    assert "parkir" not in stored


def test_request_limit_stops_before_passing_it(tmp_path: Path) -> None:
    embedder = CachingCountingEmbedder(FakeEmbedder(), tmp_path, repo_root=REPO_ROOT, max_requests=2)
    embedder.embed(["satu", "dua"], task="RETRIEVAL_DOCUMENT")
    with pytest.raises(EmbeddingCallLimitExceeded):
        embedder.embed(["tiga", "empat"], task="RETRIEVAL_DOCUMENT")
    assert embedder.api_requests == 1
