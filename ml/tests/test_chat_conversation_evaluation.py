"""pipelines.chat_conversation_evaluation with the offline stand-in embedder (spec chatbot-conversation R8).

These tests check the data and the method, not the scores: the reported scores come only from
the run with Vertex AI embeddings (docs/testing/chat-conversation-results.json).
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from app.services.retrieval import RetrievalConfig
from pipelines.chat_conversation_evaluation import (
    CONVERSATION_LABEL,
    DEFAULT_CONVERSATIONS_PATH,
    REPLY_TYPES,
    load_conversations,
    run_conversation_evaluation,
)
from tests.support.fakes import FakeEmbedder

REQUIRED_CATEGORIES = {"sapaan", "terima_kasih", "lanjutan", "di_luar_topik", "tanpa_data", "handoff_beruntun"}


def test_conversation_set_is_labelled_covers_the_categories_and_does_not_overlap() -> None:
    conversations = load_conversations(DEFAULT_CONVERSATIONS_PATH)
    assert {conversation["category"] for conversation in conversations} >= REQUIRED_CATEGORIES
    for conversation in conversations:
        for turn in conversation["turns"]:
            assert turn["expected_reply_type"] in REPLY_TYPES
    raw = json.loads(DEFAULT_CONVERSATIONS_PATH.read_text(encoding="utf-8"))
    assert raw["label"] == CONVERSATION_LABEL
    assert raw["used_for_training"] is False


def test_a_wrong_label_or_an_overlapping_message_is_refused(tmp_path: Path) -> None:
    raw = json.loads(DEFAULT_CONVERSATIONS_PATH.read_text(encoding="utf-8"))
    wrong_label = tmp_path / "label.json"
    wrong_label.write_text(json.dumps({**raw, "label": "lain"}), encoding="utf-8")
    with pytest.raises(ValueError, match="Label"):
        load_conversations(wrong_label)
    rag_question = "kost cowok atau cewek ya?"  # R001 of the RAG set
    overlapping = tmp_path / "overlap.json"
    conversations = [
        {"id": "X01", "category": "lanjutan", "turns": [{"message": rag_question, "expected_reply_type": "answer"}]}
    ]
    overlapping.write_text(json.dumps({**raw, "conversations": conversations}), encoding="utf-8")
    with pytest.raises(ValueError, match="tumpang tindih"):
        load_conversations(overlapping)


def test_pipeline_runs_offline_sends_widget_history_and_writes_the_report(tmp_path: Path) -> None:
    embedder = FakeEmbedder(model="embedding-test")
    config = RetrievalConfig("embedding-test", embedder.dimensionality, top_k=2, min_similarity=0.25)
    output = tmp_path / "report.json"
    report = run_conversation_evaluation(
        embedder=embedder, retrieval_config=config, output_path=output, run_date="2026-12-03"
    )
    assert json.loads(output.read_text(encoding="utf-8")) == report
    rows = report["turn_rows"]
    assert report["summary"]["total"] == len(rows)
    # The history grows as the widget builds it, and never past 6 entries.
    for row in rows:
        assert row["history_entries_sent"] == min(2 * (row["turn"] - 1), 6)
    # Deterministic: greetings and small talk never depend on the embedder.
    by_id = {(row["conversation_id"], row["turn"]): row for row in rows}
    assert by_id[("C01", 1)]["reply_type"] == "greeting"
    assert by_id[("C07", 1)]["reply_type"] == "thanks"
    assert by_id[("C23", 1)]["reply_type"] == "handoff"
    assert set(report["summary"]["by_category"]) >= REQUIRED_CATEGORIES
    suggestions = report["suggestions"]["rows"]
    assert suggestions and all(row["sources"] for row in suggestions)
    assert all(row["topic"] != "location" for row in suggestions)
    # R4.9: every pill the knowledge base can produce is answered when tapped.
    assert all(row["reply_type_when_tapped"] == "answer" for row in suggestions)
    assert report["suggestions"]["answered_when_tapped"] == report["suggestions"]["pills"]
    assert "Lokasi" not in json.dumps(suggestions)


def test_pipeline_refuses_a_retrieval_config_of_another_model(tmp_path: Path) -> None:
    embedder = FakeEmbedder(model="embedding-test")
    config = RetrievalConfig("other-model", embedder.dimensionality, top_k=2, min_similarity=0.25)
    with pytest.raises(ValueError, match="modelnya berbeda"):
        run_conversation_evaluation(embedder=embedder, retrieval_config=config, output_path=tmp_path / "r.json")
