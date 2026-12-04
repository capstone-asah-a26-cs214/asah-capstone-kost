"""Round 3 of chatbot-conversation (contract 0.13): the Gemini relevance judge (R11), the
instruction rules (R11.7), suggestions that do not repeat (R12), and embedding errors (R13).
Offline: FakeGemini, FakeEmbedder, and a stand-in google-genai client."""

from __future__ import annotations

import json
from types import SimpleNamespace
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.application import create_app
from app.schemas.chat import ChatFaqFact, ChatKostProfile, ChatRequest, ChatRoomFact, ChatSiteFact
from app.services import chat_faq
from app.services.chat import parse_judged_reply, suggestions_for
from app.services.chat_conversation import assistant_reply_kind
from app.services.chat_prompts import (
    FEW_SHOT_JSON_EXAMPLES,
    REPLY_SCHEMA,
    RETRIEVAL_SYSTEM_INSTRUCTION,
    SYSTEM_INSTRUCTION,
    build_retrieval_context,
)
from app.services.embeddings import VertexAIEmbedder
from app.services.knowledge_base import build_chunks
from app.services.retrieval import Retriever
from tests.support.fakes import TEST_RETRIEVAL_CONFIG, TEST_SETTINGS, FakeEmbedder, FakeGemini
from tests.test_chat_conversation import RecordingEmbedder, full_payload
from tests.test_chat_endpoint import FixedClassifier, build_client, sample_faq, sample_profile, sample_rooms
from tests.test_retrieval import FakeApiError, FakeModels

PILL_PARKING = "Ada parkir motor?"
PILL_PRICE_AC = "Berapa harga kamar AC?"
# Without an AC or other condition, so it goes to retrieval, not to the room computation (R17).
TYPED_PRICE = "harga sewa kamar per bulan berapa kak?"


def no_data_turn(question: str = "ada kolam renang?") -> list[dict[str, str]]:
    return [
        {"role": "user", "content": question},
        {"role": "assistant", "content": chat_faq.no_data_reply(["Berapa harga kamar AC?"])},
    ]


def judged_client(**gemini: Any) -> tuple[TestClient, FakeGemini]:
    client, fake, _ = build_client(
        classifier=FixedClassifier("price", confidence=0.9),
        gemini=FakeGemini(reply="Halo kak, kamar A-01 tarifnya Rp950.000 per bulan.", **gemini),
    )
    return client, fake


# --- R11: the judge ---------------------------------------------------------------------------


def test_answerable_reply_is_an_answer_from_one_json_call(capsys: pytest.CaptureFixture[str]) -> None:
    client, fake = judged_client()
    body = client.post("/chat", json=full_payload(TYPED_PRICE)).json()
    assert body["answer_path"] == "retrieval"
    assert body["reply_type"] == "answer"
    assert body["reply"] == "Halo kak, kamar A-01 tarifnya Rp950.000 per bulan."
    assert len(fake.calls) == 1
    assert fake.schemas == [REPLY_SCHEMA]
    assert fake.system_instructions == [RETRIEVAL_SYSTEM_INSTRUCTION]
    assert "FORMAT KELUARAN" in fake.calls[0] or "JSON" in fake.calls[0]
    assert "judge=answerable" in capsys.readouterr().out


def test_not_answerable_is_no_data_and_counts_for_handoff(capsys: pytest.CaptureFixture[str]) -> None:
    client, fake = judged_client(answerable=False)
    body = client.post("/chat", json=full_payload(TYPED_PRICE)).json()
    assert body["reply_type"] == "no_data"
    assert body["fallback_reason"] == "no_data"
    assert body["answer_path"] == "retrieval"
    assert body["generated_by"] == "static_faq"
    assert body["model"] is None
    assert body["reply"].startswith(chat_faq.NO_DATA_LEAD)
    assert len(fake.calls) == 1
    assert "judge=not_answerable" in capsys.readouterr().out

    second = client.post("/chat", json=full_payload(TYPED_PRICE, history=no_data_turn())).json()
    assert second["reply_type"] == "handoff"
    assert second["fallback_reason"] == "no_data"
    assert len(fake.calls) == 2


@pytest.mark.parametrize(
    "raw",
    [
        "Halo kak, ini bukan JSON.",
        "[]",
        '{"answerable": "full"}',
        '{"reply": "Halo kak."}',
        '{"answerable": "yes", "reply": "Halo kak."}',
        '{"answerable": "full", "reply": "   "}',
        '{"answerable": "partial", "reply": "  "}',
        '{"answerable": "full", "reply": 5}',
        # The boolean schema before contract 0.16 is not valid any more (R18.1).
        '{"answerable": true, "reply": "Halo kak."}',
    ],
)
def test_invalid_judge_output_is_no_data(raw: str, capsys: pytest.CaptureFixture[str]) -> None:
    client, fake = judged_client(raw_json=raw)
    body = client.post("/chat", json=full_payload(TYPED_PRICE)).json()
    assert body["reply_type"] == "no_data"
    assert body["answer_path"] == "retrieval"
    assert len(fake.calls) == 1
    out = capsys.readouterr().out
    assert "judge=invalid" in out
    assert "bukan JSON" not in out


def test_parse_judged_reply() -> None:
    assert parse_judged_reply('{"answerable": "full", "reply": " Halo kak. "}') == ("full", "Halo kak.")
    assert parse_judged_reply('{"answerable": "partial", "reply": "Boleh kak."}') == ("partial", "Boleh kak.")
    assert parse_judged_reply('{"answerable": "none", "reply": ""}') == ("none", "")
    assert parse_judged_reply('{"answerable": false, "reply": ""}') == (None, "")
    assert parse_judged_reply("tidak sah") == (None, "")
    assert parse_judged_reply(None) == (None, "")


def test_refused_pill_is_no_data_never_a_handoff_and_logs_an_anomaly(capsys: pytest.CaptureFixture[str]) -> None:
    client, fake = judged_client(answerable=False)
    body = client.post("/chat", json=full_payload(PILL_PARKING, history=no_data_turn())).json()
    assert body["reply_type"] == "no_data"
    assert body["fallback_reason"] == "no_data"
    assert body["reply"].startswith(chat_faq.PILL_NO_DATA_LEAD)
    assert assistant_reply_kind(body["reply"]) == "pill_no_data"
    assert len(fake.calls) == 1
    out = capsys.readouterr().out
    assert "chat_pill_anomaly pill=shared:parkir-motor judge=not_answerable chunk_ids=profile-shared-parkir-motor" in out
    assert PILL_PARKING not in out


def test_a_refused_pill_is_skipped_when_counting_back() -> None:
    client, _ = judged_client(answerable=False)
    pill_turn = [
        {"role": "user", "content": PILL_PARKING},
        {"role": "assistant", "content": chat_faq.pill_no_data_reply([])},
    ]
    alone = client.post("/chat", json=full_payload(TYPED_PRICE, history=pill_turn)).json()
    assert alone["reply_type"] == "no_data"
    after_no_data = client.post("/chat", json=full_payload(TYPED_PRICE, history=no_data_turn() + pill_turn)).json()
    assert after_no_data["reply_type"] == "handoff"


def test_gemini_failures_stay_fallback() -> None:
    for mode in ("timeout", "quota_exhausted", "provider_error"):
        client, _ = judged_client(fail_mode=mode)
        body = client.post("/chat", json=full_payload(TYPED_PRICE)).json()
        assert body["reply_type"] == "fallback"
        assert body["fallback_reason"] == mode


def test_keyword_path_stays_plain_text() -> None:
    client, fake, _ = build_client(
        classifier=FixedClassifier("house_rules", confidence=0.8),
        gemini=FakeGemini(reply="Halo kak, hewan peliharaan boleh dibawa kecuali anjing ya kak."),
        embedder=FakeEmbedder(fail_mode="quota_exhausted"),
    )
    body = client.post("/chat", json=full_payload("Boleh bawa kucing gak kak?")).json()
    assert body["answer_path"] == "keyword"
    assert body["reply_type"] == "answer"
    assert fake.schemas == [None]
    assert fake.system_instructions == [SYSTEM_INSTRUCTION]


# --- R11.7: instruction rules ------------------------------------------------------------------


def test_instruction_rules_of_round_three() -> None:
    assert "Jawab hanya hal yang ditanya" in SYSTEM_INSTRUCTION
    assert "bukan daftar lengkap" in SYSTEM_INSTRUCTION
    assert "yang tercatat hanya" in SYSTEM_INSTRUCTION and "satu-satunya" in SYSTEM_INSTRUCTION
    assert "Jangan pernah menyatakan sebuah fasilitas tidak ada" in SYSTEM_INSTRUCTION
    assert RETRIEVAL_SYSTEM_INSTRUCTION.startswith(SYSTEM_INSTRUCTION)
    assert '"answerable": "none"' in RETRIEVAL_SYSTEM_INSTRUCTION
    assert '"answerable": "partial"' in RETRIEVAL_SYSTEM_INSTRUCTION
    for text in (RETRIEVAL_SYSTEM_INSTRUCTION.removeprefix(SYSTEM_INSTRUCTION), FEW_SHOT_JSON_EXAMPLES):
        assert "WhatsApp" not in text and "pengelola" not in text


def test_json_examples_are_valid_and_include_a_refusal() -> None:
    outputs = [
        json.loads(line.split("Keluaran ideal: ", 1)[1])
        for line in FEW_SHOT_JSON_EXAMPLES.splitlines()
        if "Keluaran ideal: " in line
    ]
    # Four from round 3, the recorded list of the owner's independent test (R15.2), and the
    # partial and room computation examples (R17, R18), and the available-only facility list
    # (R16.5, 4 December 2026).
    assert len(outputs) == 8
    assert "CONTOH RESPONS BUATAN TIM" in FEW_SHOT_JSON_EXAMPLES
    assert "600.000" not in FEW_SHOT_JSON_EXAMPLES and "600 ribu" not in FEW_SHOT_JSON_EXAMPLES
    assert all(set(item) == {"answerable", "reply"} for item in outputs)
    assert {"answerable": "none", "reply": ""} in outputs
    assert {item["answerable"] for item in outputs} == {"full", "partial", "none"}


# --- R12: suggestions do not repeat ------------------------------------------------------------


def request_with(history: list[dict[str, str]], message: str = "halo") -> ChatRequest:
    return ChatRequest(
        message=message,
        history=history,
        rooms=[ChatRoomFact(**room) for room in sample_rooms()],
        site=ChatSiteFact(name="Kost Uji", address="Alamat uji"),
        faq=[ChatFaqFact(**entry) for entry in sample_faq()],
        profile=ChatKostProfile(**sample_profile()),
    )


def test_a_tapped_pill_and_its_sources_are_not_offered_again() -> None:
    history = [
        {"role": "user", "content": PILL_PRICE_AC},
        {"role": "assistant", "content": "Halo kak, kamar A-01 tarifnya Rp950.000 per bulan."},
    ]
    before = suggestions_for(request_with([]))
    after = suggestions_for(request_with(history))
    assert PILL_PRICE_AC in before and "Berapa harga kamar non-AC?" in before
    assert PILL_PRICE_AC not in after
    assert "Berapa harga kamar non-AC?" not in after  # same source, room_summary:price


def test_a_text_in_the_history_is_never_offered_even_when_refused() -> None:
    history = [
        {"role": "user", "content": "Kamar mana yang tersedia?"},
        {"role": "assistant", "content": chat_faq.no_data_reply([])},
    ]
    assert "Kamar mana yang tersedia?" not in suggestions_for(request_with(history))


def test_sources_found_for_earlier_questions_are_not_offered() -> None:
    request = request_with([])
    assert "Kamar mana yang tersedia?" in suggestions_for(request)
    assert "Kamar mana yang tersedia?" not in suggestions_for(
        request, history_chunk_keys=frozenset({"room_summary:availability"})
    )


def test_earlier_questions_ride_in_one_embedding_request() -> None:
    embedder = FakeEmbedder()
    retriever = Retriever(embedder, TEST_RETRIEVAL_CONFIG)
    chunks = build_chunks(
        [ChatRoomFact(**room) for room in sample_rooms()],
        [ChatFaqFact(**entry) for entry in sample_faq()],
        ChatKostProfile(**sample_profile()),
    )
    alone = retriever.search("parkir motor ada?", chunks)
    result = retriever.search(TYPED_PRICE, chunks, ["parkir motor ada?"])
    assert [call for call in embedder.calls if call[0] == "RETRIEVAL_QUERY"][-1] == ("RETRIEVAL_QUERY", 2)
    assert result.history_keys == frozenset(hit.chunk.key for hit in alone.hits)
    assert result.hits == retriever.search(TYPED_PRICE, chunks).hits


def test_a_refused_earlier_question_is_not_embedded() -> None:
    embedder = RecordingEmbedder()
    client, _, _ = build_client(classifier=FixedClassifier("price"), embedder=embedder)
    client.post("/chat", json=full_payload(TYPED_PRICE, history=no_data_turn("parkir motor ada?")))
    assert embedder.queries == [TYPED_PRICE]


def test_a_pill_turn_makes_no_embedding_request() -> None:
    embedder = RecordingEmbedder()
    client, _, _ = build_client(classifier=FixedClassifier("price"), embedder=embedder)
    history = [
        {"role": "user", "content": "parkir motor ada?"},
        {"role": "assistant", "content": "Ada kak, kost ini punya parkir motor."},
    ]
    body = client.post("/chat", json=full_payload(PILL_PRICE_AC, history=history)).json()
    assert body["reply_type"] == "answer"
    assert embedder.queries == []
    assert PILL_PRICE_AC not in body["suggestions"]


def test_refused_answer_keeps_the_topic_of_this_turn_in_the_suggestions() -> None:
    client, _ = judged_client(answerable=False)
    body = client.post("/chat", json=full_payload(PILL_PARKING)).json()
    accepted, _ = judged_client()
    answered = accepted.post("/chat", json=full_payload(PILL_PARKING)).json()
    assert PILL_PARKING not in body["suggestions"]
    assert body["suggestions"] == suggestions_for(request_with([], message=PILL_PARKING))
    assert answered["suggestions"] != [] and PILL_PARKING not in answered["suggestions"]


# --- chatbot-rag design 3 (round 3): summary sentences in the Gemini context --------------------

FACTS_HEADER = "FAKTA TERVERIFIKASI (sumber tunggal untuk jawaban):"


def context_of(prompt: str) -> dict[str, Any]:
    """The verified-facts JSON exactly as Gemini receives it, key order kept."""
    context, _ = json.JSONDecoder().raw_decode(prompt.split(FACTS_HEADER, 1)[1].lstrip())
    return context


def test_price_pill_prompt_carries_the_price_summary_above_the_rooms() -> None:
    client, fake = judged_client()
    body = client.post("/chat", json=full_payload(PILL_PRICE_AC)).json()
    assert body["answer_path"] == "retrieval"
    assert len(fake.calls) == 1
    context = context_of(fake.calls[0])
    summaries = context["ringkasan"]
    assert any(text.startswith("Ringkasan harga sewa kamar per bulan") for text in summaries)
    assert any("Kamar ber-AC Rp" in text for text in summaries)
    keys = list(context)
    assert keys.index("ringkasan") < keys.index("rooms")


def test_room_facility_question_context_carries_every_facility_summary() -> None:
    # "fasilitas kamar apa aja?": the room facility summaries and the AC summary.
    request = request_with([], message="fasilitas kamar apa aja?")
    chunks = [
        chunk
        for chunk in build_chunks(list(request.rooms), list(request.faq), request.profile)
        if chunk.source_type == "room_summary" and (chunk.source_id == "ac" or chunk.source_id.startswith("facility-"))
    ]
    assert any(chunk.source_id.startswith("facility-") for chunk in chunks)
    context, rooms = build_retrieval_context(chunks=chunks, request=request)
    assert context["ringkasan"] == [chunk.text for chunk in chunks]
    # chatbot-rag R1.13 (4 December 2026): available rooms by code, the others counted.
    assert any(text.startswith(("Kamar tersedia dengan ", "Belum ada kamar tersedia dengan ")) for text in context["ringkasan"])
    assert any(text.startswith("Ringkasan kamar ber-AC dan tanpa AC") for text in context["ringkasan"])
    keys = list(context)
    assert keys.index("ringkasan") < keys.index("rooms")
    assert rooms != []
    assert "Alamat uji" not in json.dumps(context, ensure_ascii=False)


def test_room_chunks_alone_add_no_summary() -> None:
    request = request_with([], message="kamar A-01 berapa?")
    chunks = [
        chunk
        for chunk in build_chunks(list(request.rooms), list(request.faq), request.profile)
        if chunk.source_type in ("room", "faq")
    ]
    context, _ = build_retrieval_context(chunks=chunks, request=request)
    assert "ringkasan" not in context


# --- R13: embedding errors never give 500 ------------------------------------------------------


@pytest.mark.parametrize(
    ("error", "reason"),
    [(FakeApiError(429, "RESOURCE_EXHAUSTED"), "quota_exhausted"), (TimeoutError("slow"), "timeout")],
)
def test_vertex_embedding_429_or_timeout_uses_the_keyword_path(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    error: Exception,
    reason: str,
) -> None:
    embedder = VertexAIEmbedder(model="embedding-test", dimensionality=256, project="p", location="asia-southeast1")
    models = FakeModels(error=error)
    errors = SimpleNamespace(APIError=FakeApiError)
    monkeypatch.setattr(embedder, "_client_and_config", lambda task: (SimpleNamespace(models=models), object(), errors))
    fake = FakeGemini(reply="Halo kak, hewan peliharaan boleh dibawa kecuali anjing ya kak.")
    app = create_app(
        TEST_SETTINGS,
        fake,
        classifier=FixedClassifier("house_rules", confidence=0.8),
        embedder=embedder,  # type: ignore[arg-type]
        retrieval_config=TEST_RETRIEVAL_CONFIG,
    )
    response = TestClient(app, raise_server_exceptions=False).post(
        "/chat", json=full_payload("Boleh bawa kucing gak kak?")
    )
    assert response.status_code == 200
    body = response.json()
    assert body["answer_path"] == "keyword"
    assert body["reply_type"] == "answer"
    assert models.calls != []
    assert f"embedding_failure={reason}" in capsys.readouterr().out
