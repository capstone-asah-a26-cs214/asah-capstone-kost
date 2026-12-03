"""Suggestion pills carry their sources (spec chatbot-conversation round 2, R4.2 and R4.7-R4.9). Offline."""

from __future__ import annotations

import json
from typing import Any

import pytest

from app.schemas.chat import ChatFaqFact, ChatKostProfile, ChatRequest, ChatRoomFact
from app.services.chat import guard_plan
from app.services.chat_suggestions import candidate_suggestions, match_suggestion, select_suggestions
from app.services.knowledge_base import build_chunks
from pipelines.rag_evaluation import DEFAULT_FAQ_PATH, DEFAULT_KNOWLEDGE_BASE_PATH, load_faq, load_knowledge_base
from tests.support.fakes import FakeEmbedder, FakeGemini
from tests.test_chat_endpoint import FixedClassifier, build_client, sample_faq, sample_profile, sample_rooms

NEUTRAL_REPLY = "Halo kak, ini jawaban dari data yang dikirim. Ada lagi yang ingin kakak tanyakan?"
SITE = {"name": "Kost Umik Susi", "address": "Alamat uji"}


def synthetic_knowledge() -> dict[str, Any]:
    rooms, profile = load_knowledge_base(DEFAULT_KNOWLEDGE_BASE_PATH)
    return {"rooms": rooms, "faq": load_faq(DEFAULT_FAQ_PATH), "profile": profile}


def sample_knowledge() -> dict[str, Any]:
    return {"rooms": sample_rooms(), "faq": sample_faq(), "profile": sample_profile()}


def knowledge_without_profile() -> dict[str, Any]:
    return {"rooms": sample_rooms(), "faq": sample_faq(), "profile": None}


def _candidates(knowledge: dict[str, Any]) -> list[Any]:
    profile = knowledge.get("profile")
    return candidate_suggestions(
        [ChatRoomFact(**room) for room in knowledge["rooms"]],
        [ChatFaqFact(**entry) for entry in knowledge["faq"]],
        ChatKostProfile(**profile) if profile else None,
    )


def _payload(message: str, knowledge: dict[str, Any]) -> dict[str, Any]:
    payload = {"message": message, "rooms": knowledge["rooms"], "faq": knowledge["faq"], "site": SITE}
    if knowledge.get("profile"):
        payload["profile"] = knowledge["profile"]
    return payload


@pytest.mark.parametrize("knowledge_factory", [synthetic_knowledge, sample_knowledge, knowledge_without_profile])
def test_every_pill_that_can_be_produced_is_answered_when_sent(knowledge_factory: Any) -> None:
    """R4.9: the invariant, through POST /chat, for three knowledge bases. No embedding is used."""
    knowledge = knowledge_factory()
    pills = _candidates(knowledge)
    assert len(pills) >= 4
    embedder = FakeEmbedder()
    client, fake, _ = build_client(
        classifier=FixedClassifier("unknown", confidence=0.2, is_confident=False),
        gemini=FakeGemini(reply=NEUTRAL_REPLY),
        embedder=embedder,
    )
    chunk_keys = {
        chunk.key
        for chunk in build_chunks(
            [ChatRoomFact(**room) for room in knowledge["rooms"]],
            [ChatFaqFact(**entry) for entry in knowledge["faq"]],
            ChatKostProfile(**knowledge["profile"]) if knowledge.get("profile") else None,
        )
    }
    for pill in pills:
        assert set(pill.sources) <= chunk_keys, pill
        before = len(fake.calls)
        body = client.post("/chat", json=_payload(pill.text, knowledge)).json()
        assert body["reply_type"] == "answer", (pill.text, body["reply_type"], body["fallback_reason"])
        assert body["answer_path"] == "retrieval"
        assert len(fake.calls) == before + 1
        assert pill.text not in body["suggestions"]
    assert all(task != "RETRIEVAL_QUERY" for task, _ in embedder.calls)


def test_a_pill_is_answered_from_its_own_sources_only() -> None:
    knowledge = synthetic_knowledge()
    client, fake, _ = build_client(
        classifier=FixedClassifier("unknown", confidence=0.2, is_confident=False), gemini=FakeGemini(reply=NEUTRAL_REPLY)
    )
    pills = {pill.key: pill for pill in _candidates(knowledge)}
    parking = pills["shared:parkir-motor"]
    assert parking.text == "Ada parkir motor?"
    client.post("/chat", json=_payload(parking.text, knowledge))
    block = fake.calls[-1].split("FAKTA TERVERIFIKASI (sumber tunggal untuk jawaban):\n", 1)[1]
    context = json.loads(block.split("\n\nPERTANYAAN", 1)[0])
    assert context["profile"] == {"fasilitas_bersama": ["Parkir motor"]}
    assert "faq" not in context and "rooms" not in context


def test_pill_texts_are_faq_questions_as_written_or_questions_from_the_data() -> None:
    knowledge = synthetic_knowledge()
    pills = _candidates(knowledge)
    faq_questions = {entry["question"] for entry in knowledge["faq"]}
    for pill in pills:
        assert 1 <= len(pill.text) <= 40
        assert pill.text.endswith("?"), pill.text
        if pill.sources[0].startswith("faq:"):
            assert pill.text in faq_questions
    texts = {pill.text for pill in pills}
    # The generic labels of round 1 are gone (owner decision, 3 December 2026).
    assert not texts & {"Cara pembayaran sewa", "Fasilitas bersama", "Fasilitas kamar", "Kamar yang tersedia"}
    assert "Kamar mana yang tersedia?" in texts
    assert "Ada parkir motor?" in texts


def test_pills_a_guard_would_hold_back_are_never_offered() -> None:
    """R4.8: FAQ questions with booking or DP words, longer than 40 characters, or unknown room codes."""
    faq = [
        {"topic": "lainnya", "question": "Apakah bisa booking online?", "answer": "Contoh jawaban."},
        {"topic": "pembayaran", "question": "Bisa transfer DP dulu?", "answer": "Contoh jawaban."},
        {"topic": "akses", "question": "Apakah jalan ke kost bisa dilewati mobil?", "answer": "Contoh jawaban."},
        {"topic": "tamu", "question": "Kamar Z-99 boleh dikunjungi tamu?", "answer": "Contoh jawaban."},
        {"topic": "hewan", "question": "Boleh membawa hewan peliharaan?", "answer": "Contoh jawaban."},
    ]
    knowledge = {"rooms": sample_rooms(), "faq": faq, "profile": sample_profile()}
    texts = {pill.text for pill in _candidates(knowledge)}
    assert "Boleh membawa hewan peliharaan?" in texts
    for blocked in (entry["question"] for entry in faq[:4]):
        assert blocked not in texts
    for pill in _candidates(knowledge):
        request = ChatRequest(**_payload(pill.text, knowledge))
        assert guard_plan(request, None) is None, pill.text


def test_one_pill_per_facility_group_and_the_used_one_is_not_offered_again() -> None:
    knowledge = synthetic_knowledge()
    rooms = [ChatRoomFact(**room) for room in knowledge["rooms"]]
    faq = [ChatFaqFact(**entry) for entry in knowledge["faq"]]
    profile = ChatKostProfile(**knowledge["profile"])
    offered = select_suggestions(rooms, faq, profile)
    assert len(offered) == 4
    everything = select_suggestions(rooms, faq, profile, exclude_keys={"available", "price_ac", "price_non_ac"})
    assert sum(text.startswith("Kamar mana yang ada") for text in everything) <= 1
    assert sum(text.startswith("Ada ") for text in everything) <= 1
    after_parking = select_suggestions(rooms, faq, profile, exclude_keys={"shared:parkir-motor"})
    assert "Ada parkir motor?" not in after_parking


def test_a_message_matches_a_pill_after_normalization_only() -> None:
    knowledge = synthetic_knowledge()
    rooms = [ChatRoomFact(**room) for room in knowledge["rooms"]]
    faq = [ChatFaqFact(**entry) for entry in knowledge["faq"]]
    profile = ChatKostProfile(**knowledge["profile"])
    assert match_suggestion("ada parkir motor", rooms, faq, profile) is not None
    assert match_suggestion("  Ada Parkir Motor?? ", rooms, faq, profile) is not None
    assert match_suggestion("parkir motor ada?", rooms, faq, profile) is None
    # Without that facility in the profile there is no such pill.
    bare = ChatKostProfile(gender="putra", shared_facilities=["CCTV"])
    assert match_suggestion("Ada parkir motor?", rooms, faq, bare) is None
