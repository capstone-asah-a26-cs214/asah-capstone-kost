"""owner-insights R3 (contract 0.22): nearest_topic and source_ids on POST /chat."""

from __future__ import annotations

from typing import Any

import pytest

from app.schemas.chat import ChatRequest, ChatResponse
from app.services.chat_nearest_topic import NEAREST_TOPICS, topic_for_chunk, topic_for_pill
from app.services.knowledge_base import Chunk
from app.services.retrieval import RetrievalConfig
from tests.support.fakes import FakeGemini
from tests.test_chat_endpoint import (
    FixedClassifier,
    build_client,
    chat_payload,
    sample_faq,
    sample_profile,
)

HIGH_THRESHOLD = RetrievalConfig(
    embedding_model="embedding-test",
    output_dimensionality=256,
    top_k=4,
    min_similarity=0.99,
)


def ask(message: str, *, intent: str = "house_rules", confident: bool = True, **kwargs: Any) -> dict[str, Any]:
    client, _, _ = build_client(
        classifier=FixedClassifier(intent, is_confident=confident),
        gemini=kwargs.pop("gemini", FakeGemini(reply="Boleh kak, kecuali anjing. Ada lagi yang ingin ditanyakan?")),
        **{key: kwargs.pop(key) for key in ("retrieval_config", "use_embedder") if key in kwargs},
    )
    response = client.post(
        "/chat",
        json=chat_payload(message, faq=sample_faq(), profile=sample_profile(), **kwargs),
    )
    assert response.status_code == 200
    return response.json()


def test_retrieval_answer_names_the_faq_topic_and_its_sources() -> None:
    body = ask("kalau hewan peliharaan seperti kucing gimana kak")
    assert body["reply_type"] == "answer"
    assert body["answer_path"] == "retrieval"
    assert body["nearest_topic"] == "faq:hewan"
    assert "faq-01" in body["source_ids"]
    assert len(body["source_ids"]) <= 10


def test_below_threshold_still_names_the_nearest_topic() -> None:
    body = ask("kalau hewan peliharaan seperti kucing gimana kak", retrieval_config=HIGH_THRESHOLD)
    assert body["reply_type"] == "no_data"
    assert body["nearest_topic"] == "faq:hewan"
    assert body["source_ids"] == []


@pytest.mark.parametrize(
    ("message", "reply_type", "topic"),
    [
        ("halo kak", "greeting", None),
        ("saya mau transfer DP sekarang ya", "handoff", None),
        ("kamar Z-99 harganya berapa?", "no_data", "room"),
        ("alamatnya di mana kak?", "location", "location"),
        ("parkir", "answer", "shared_facility"),
    ],
)
def test_stage_topics(message: str, reply_type: str, topic: str | None) -> None:
    body = ask(message, intent="price")
    assert body["reply_type"] == reply_type
    assert body["nearest_topic"] == topic
    assert body["source_ids"] == []


def test_computed_room_question_is_a_room_topic() -> None:
    body = ask("kamar AC paling murah yang mana?", intent="price")
    assert body["answer_path"] == "computed"
    assert body["nearest_topic"] == "room"


def test_keyword_path_names_the_matched_faq_topic() -> None:
    body = ask("boleh bawa kucing?", intent="unknown", confident=False, use_embedder=False)
    assert body["answer_path"] == "keyword"
    assert body["nearest_topic"] == "faq:hewan"


def test_pill_names_the_topic_of_its_source() -> None:
    body = ask("Boleh membawa hewan peliharaan?")
    assert body["nearest_topic"] == "faq:hewan"


def test_log_line_ends_with_the_nearest_topic(capsys: pytest.CaptureFixture[str]) -> None:
    marker = "kucingpenanda"
    ask(f"kalau hewan peliharaan seperti kucing gimana kak {marker}")
    captured = capsys.readouterr().out
    line = next(row for row in captured.splitlines() if "chat_answer " in row)
    assert line.rstrip().endswith("nearest_topic=faq:hewan")
    assert marker not in captured


def test_chunk_and_pill_mapping_stay_in_the_closed_list() -> None:
    request = ChatRequest.model_validate(chat_payload("x", faq=sample_faq(), profile=sample_profile()))
    chunks = [
        Chunk("faq", "faq-02", "t"),
        Chunk("faq", "faq-99", "t"),
        Chunk("room", "A-01", "t"),
        Chunk("room_summary", "price", "t"),
        Chunk("profile", "location", "t"),
        Chunk("profile", "nearest_campus", "t"),
        Chunk("profile", "shared-parkir-motor", "t"),
        Chunk("profile", "gender", "t"),
    ]
    topics = [topic_for_chunk(chunk, request) for chunk in chunks]
    assert topics == ["faq:jam_malam", "other", "room", "room", "location", "location", "shared_facility", "other"]
    pills = ["faq:hewan", "faq:tidak_ada", "shared:parkir-motor", "nearest_campus", "gender", "available", "price_ac"]
    assert [topic_for_pill(key) for key in pills] == [
        "faq:hewan",
        "other",
        "shared_facility",
        "location",
        "other",
        "room",
        "room",
    ]
    assert all(topic in NEAREST_TOPICS for topic in topics)


def test_search_keeps_the_best_chunk_below_the_threshold() -> None:
    from app.services.retrieval import Retriever
    from tests.support.fakes import FakeEmbedder

    chunks = [Chunk("faq", "faq-01", "hewan peliharaan kucing"), Chunk("room", "A-01", "kamar ac harga")]
    result = Retriever(FakeEmbedder(), HIGH_THRESHOLD).search("kucing peliharaan", chunks)
    assert result.hits == []
    assert result.nearest is not None and result.nearest.chunk.source_id == "faq-01"
    assert result.top_score == result.nearest.score


def test_response_defaults_for_the_new_fields() -> None:
    response = ChatResponse(
        reply="x",
        reply_type="answer",
        fallback_reason=None,
        intent="price",
        is_confident=True,
        room_codes=[],
        generated_by="generative",
        model=None,
    )
    assert response.nearest_topic is None
    assert response.source_ids == []
