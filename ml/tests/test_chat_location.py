"""Owner's independent test (3 December 2026, contract 0.15): the location reply type
(chatbot-conversation R14) and the recorded facility list (R15, chatbot-rag R1.11-R1.12).
Offline: FakeGemini and FakeEmbedder."""

from __future__ import annotations

import json
import re

import pytest
from pydantic import ValidationError

from app.schemas.chat import ChatFaqFact, ChatKostProfile, ChatRequest, ChatResponse, ChatRoomFact, ChatSiteFact
from app.services import chat_faq
from app.services.chat import prepare_chat_plan
from app.services.chat_conversation import assistant_reply_kind
from app.services.chat_location import is_location_question
from app.services.chat_prompts import FEW_SHOT_EXAMPLES, FEW_SHOT_JSON_EXAMPLES, RETRIEVAL_JSON_RULES, SYSTEM_INSTRUCTION
from app.services.classifier import ClassificationResult
from app.services.knowledge_base import (
    LOCATION_CHUNK_KEY,
    LOCATION_CHUNK_TEXT,
    build_chunks,
    facility_overview_chunk,
)
from app.services.retrieval import Hit, RetrievalResult
from tests.support.fakes import FakeEmbedder
from tests.test_chat_conversation import full_payload
from tests.test_chat_endpoint import (
    SAMPLE_SITE,
    FixedClassifier,
    build_client,
    sample_faq,
    sample_profile,
    sample_rooms,
)

ADDRESS = SAMPLE_SITE["address"]


def request_for(message: str, **kwargs: object) -> ChatRequest:
    return ChatRequest(**full_payload(message, **kwargs))


def classification(intent: str = "unknown") -> ClassificationResult:
    return ClassificationResult(
        intent=intent,
        confidence=0.4,
        is_confident=False,
        alternatives=(),
        classifier_kind="trained",
        classifier_version="test-clf-v1",
    )


def chunks_by_key(request: ChatRequest) -> dict[str, object]:
    return {chunk.key: chunk for chunk in build_chunks(request.rooms, request.faq, request.profile, request.site)}


# --- R14.1 and R14.3: the keyword list --------------------------------------------------------


@pytest.mark.parametrize(
    "message",
    [
        "kostnya dimana",
        "kost nya di mana?",
        "Alamatnya di mana kak?",
        "lokasinya dimana ya",
        "minta share loc dong",
        "letak kostnya di daerah mana?",
        "alamat kost apa",
        "ada link google maps nya?",
        "kos ini di mana sih",
        "di mana kosnya kak",
        "tempatnya dimana",
    ],
)
def test_location_questions_are_recognised(message: str) -> None:
    assert is_location_question(message)


@pytest.mark.parametrize(
    "message",
    [
        "boleh cek lokasi dulu sebelum sewa?",
        "kalau mau survei datang ke lokasi jam berapa?",
        "pengelola tinggal di lokasi?",
        "kamar mandinya di mana?",
        "naruh motor di mana?",
        "nyuci baju di mana kalau ngekos di sini?",
        "tempat parkir di mana?",
        "dekat kampus apa?",
        "alamat rumah pemilik kost di mana?",
        "fasilitas apa saja",
        "",
    ],
)
def test_survey_service_facility_and_people_questions_are_not_location(message: str) -> None:
    assert not is_location_question(message)


# --- R14.8 and R14.9 (4 December 2026): filler words, more forms, road access --------------------
@pytest.mark.parametrize(
    "message",
    [
        "dimana ya kak kostnya",
        "di mana sih kak kosnya?",
        "kost umik susi dimana ya",
        "kostnya kak di mana dong",
        "posisi kost dmn sih",
        "posisinya di mana kak?",
        "letaknya di mana ya",
        "arah ke kost gimana kak",
        "rute ke kosan dari kampus?",
        "lokasi nya dong kak",
    ],
)
def test_location_with_filler_words_and_more_forms(message: str) -> None:
    assert is_location_question(message)


@pytest.mark.parametrize(
    "message",
    [
        "Apakah jalan ke kost bisa dilewati mobil?",
        "jalan ke kos bisa masuk mobil ga kak?",
        "ibu kost tinggal di mana ya kak",
        "penghuni kost dimana parkirnya?",
        "kamar mandinya di mana ya kak?",
    ],
)
def test_road_access_people_and_facilities_with_fillers_are_not_location(message: str) -> None:
    assert not is_location_question(message)


# --- R14.1: answered before any embedding call, never by Gemini --------------------------------


def test_location_question_is_answered_without_embedding_or_gemini(capsys: pytest.CaptureFixture[str]) -> None:
    client, fake, embedder = build_client(classifier=FixedClassifier("location_and_contact", confidence=0.9))
    body = client.post("/chat", json=full_payload("kostnya dimana")).json()
    assert body["reply_type"] == "location"
    assert body["fallback_reason"] is None
    assert body["intent"] == "location_and_contact"
    assert body["generated_by"] == "static_faq"
    assert body["answer_path"] == "fallback"
    assert body["model"] is None
    assert body["room_codes"] == []
    assert body["reply"] == chat_faq.LOCATION_REPLY
    assert ADDRESS not in body["reply"]
    assert body["suggestions"]
    assert fake.calls == []
    assert embedder.calls == []
    out = capsys.readouterr().out
    assert "chat_answer answer_path=fallback intent=location_and_contact reply_type=location" in out
    assert ADDRESS not in out
    assert "kostnya dimana" not in out


def test_privacy_guard_wins_over_location() -> None:
    client, fake, _ = build_client(classifier=FixedClassifier("location_and_contact", confidence=0.9))
    body = client.post("/chat", json=full_payload("alamat rumah pribadi pengelola di mana?")).json()
    assert body["reply_type"] == "out_of_scope"
    assert fake.calls == []


def test_transaction_guard_wins_over_location() -> None:
    client, _, _ = build_client(classifier=FixedClassifier("location_and_contact", confidence=0.9))
    body = client.post("/chat", json=full_payload("mau booking, alamat kostnya di mana?")).json()
    assert body["reply_type"] == "handoff"


def test_location_stops_the_no_data_count() -> None:
    client, _, _ = build_client(classifier=FixedClassifier("unknown", confidence=0.2, is_confident=False))
    history = [
        {"role": "user", "content": "ada kolam renang?"},
        {"role": "assistant", "content": chat_faq.no_data_reply([])},
        {"role": "user", "content": "kostnya dimana"},
        # kost-web writes this text; kost-ml reads it as "other", which stops the count (R14.7).
        {"role": "assistant", "content": f"Kost Umik Susi beralamat di {ADDRESS}. Ada lagi yang ingin kakak tanyakan?"},
    ]
    assert assistant_reply_kind(history[-1]["content"]) == "other"
    body = client.post("/chat", json=full_payload("ada sauna zzqx?", history=history)).json()
    assert body["reply_type"] != "handoff"


# --- R14.2: retrieval to the location marker -----------------------------------------------------


def test_location_marker_is_built_only_with_an_address_and_holds_none() -> None:
    request = request_for("halo")
    chunks = chunks_by_key(request)
    assert LOCATION_CHUNK_KEY in chunks
    assert chunks[LOCATION_CHUNK_KEY].text == LOCATION_CHUNK_TEXT  # type: ignore[attr-defined]
    assert ADDRESS not in LOCATION_CHUNK_TEXT
    without_site = build_chunks(request.rooms, request.faq, request.profile)
    assert LOCATION_CHUNK_KEY not in {chunk.key for chunk in without_site}
    empty_site = build_chunks(request.rooms, request.faq, request.profile, ChatSiteFact(name="Kost", address="  "))
    assert LOCATION_CHUNK_KEY not in {chunk.key for chunk in empty_site}
    # An otherwise empty knowledge base stays empty, so no index is built for the marker alone.
    assert build_chunks([], [], None, request.site) == []


def test_location_marker_as_top_hit_gives_the_location_type() -> None:
    request = request_for("posisinya sebelah apa ya kak")
    chunks = chunks_by_key(request)
    retrieval = RetrievalResult(
        [Hit(chunks[LOCATION_CHUNK_KEY], 0.81), Hit(chunks["profile:nearest_campus"], 0.75)],  # type: ignore[arg-type]
        top_score=0.81,
    )
    plan = prepare_chat_plan(request, classification(), retrieval)
    assert plan.immediate is not None
    assert plan.immediate.reply_type == "location"
    assert plan.prompt is None


def test_location_marker_below_the_top_is_dropped_from_the_gemini_context() -> None:
    request = request_for("kampus terdekat apa ya kak")
    chunks = chunks_by_key(request)
    retrieval = RetrievalResult(
        [Hit(chunks["profile:nearest_campus"], 0.82), Hit(chunks[LOCATION_CHUNK_KEY], 0.74)],  # type: ignore[arg-type]
        top_score=0.82,
    )
    plan = prepare_chat_plan(request, classification(), retrieval)
    assert plan.immediate is None
    assert plan.prompt is not None
    assert "Kampus Contoh" in plan.prompt
    assert LOCATION_CHUNK_TEXT not in plan.prompt
    assert ADDRESS not in plan.prompt


def test_a_lone_location_marker_gives_the_location_type() -> None:
    request = request_for("zzqx")
    chunks = chunks_by_key(request)
    retrieval = RetrievalResult([Hit(chunks[LOCATION_CHUNK_KEY], 0.74)], top_score=0.74)  # type: ignore[arg-type]
    plan = prepare_chat_plan(request, classification(), retrieval)
    assert plan.immediate is not None and plan.immediate.reply_type == "location"


# --- R14.6: the address never reaches Gemini, the log, or a chunk --------------------------------


def test_address_in_an_earlier_assistant_reply_never_reaches_gemini(capsys: pytest.CaptureFixture[str]) -> None:
    client, fake, embedder = build_client(classifier=FixedClassifier("price", confidence=0.9))
    history = [
        {"role": "user", "content": "kostnya dimana"},
        {"role": "assistant", "content": f"Kost Umik Susi beralamat di {ADDRESS}. Ada lagi yang ingin kakak tanyakan?"},
    ]
    body = client.post("/chat", json=full_payload("harga sewa kamar per bulan berapa kak?", history=history)).json()
    assert body["reply_type"] == "answer"
    assert len(fake.calls) == 1
    assert all(ADDRESS not in prompt for prompt in fake.calls)
    assert ADDRESS not in capsys.readouterr().out
    assert embedder.calls


def test_no_chunk_holds_the_address() -> None:
    request = request_for("halo")
    assert all(ADDRESS not in chunk.text for chunk in build_chunks(request.rooms, request.faq, request.profile, request.site))


def test_location_reply_type_never_carries_a_reason() -> None:
    with pytest.raises(ValidationError):
        ChatResponse(
            reply=chat_faq.LOCATION_REPLY,
            reply_type="location",
            fallback_reason="no_data",
            intent="location_and_contact",
            confidence=None,
            is_confident=False,
            room_codes=[],
            generated_by="static_faq",
            model=None,
        )


def test_few_shot_examples_hold_no_address_example() -> None:
    assert "beralamat" not in FEW_SHOT_EXAMPLES
    assert "address" not in FEW_SHOT_EXAMPLES


# --- R15: the recorded facility list ---------------------------------------------------------------


def test_facility_overview_lists_every_some_and_shared() -> None:
    # A-01 (AC; Kasur, Lemari, Meja belajar) and B-02 (Kasur, Lemari).
    rooms = [ChatRoomFact(**room) for room in sample_rooms()[:2]]
    chunk = facility_overview_chunk(rooms, ChatKostProfile(**sample_profile()))
    assert chunk is not None
    assert chunk.key == "room_summary:facilities"
    assert chunk.room_codes == ()
    assert chunk.text == (
        "Ringkasan fasilitas yang tercatat di katalog. "
        "Fasilitas di semua kamar: Kasur, Lemari. "
        "Fasilitas di sebagian kamar: AC, Meja belajar. "
        "Fasilitas bersama kost: parkir motor, area jemuran."
    )
    assert "tidak ada" not in chunk.text


def test_facility_overview_counts_ac_from_has_ac_once() -> None:
    room = dict(sample_rooms()[0], facilities=["AC", "Kasur"])
    chunk = facility_overview_chunk([ChatRoomFact(**room)], None)
    assert chunk is not None
    assert chunk.text == "Ringkasan fasilitas yang tercatat di katalog. Fasilitas di semua kamar: AC, Kasur."


def test_facility_overview_is_absent_without_any_facility() -> None:
    room = dict(sample_rooms()[1], facilities=[])
    assert facility_overview_chunk([ChatRoomFact(**room)], ChatKostProfile(gender="putra")) is None
    assert facility_overview_chunk([], None) is None
    shared_only = facility_overview_chunk([], ChatKostProfile(gender="putra", shared_facilities=["CCTV"]))
    assert shared_only is not None and shared_only.text.endswith("Fasilitas bersama kost: CCTV.")


def test_facility_overview_reaches_gemini_in_the_summary_list() -> None:
    request = request_for("fasilitas apa saja")
    chunks = chunks_by_key(request)
    retrieval = RetrievalResult([Hit(chunks["room_summary:facilities"], 0.8)], top_score=0.8)  # type: ignore[arg-type]
    plan = prepare_chat_plan(request, classification("facilities"), retrieval)
    assert plan.prompt is not None
    assert "Ringkasan fasilitas yang tercatat di katalog." in plan.prompt
    # No room objects ride along with the overview (R1.12); the examples above the facts may.
    facts = plan.prompt.split("FAKTA TERVERIFIKASI (sumber tunggal untuk jawaban):", 1)[1]
    assert '"rooms"' not in facts


def test_instruction_allows_the_recorded_list_for_what_all_questions() -> None:
    assert "yang tercatat di katalog" in SYSTEM_INSTRUCTION
    assert "apa saja" in SYSTEM_INSTRUCTION
    # The earlier rules stay.
    assert "yang tercatat hanya" in SYSTEM_INSTRUCTION and "satu-satunya" in SYSTEM_INSTRUCTION
    assert "BUKAN tidak ada" in SYSTEM_INSTRUCTION
    assert "apa saja" in RETRIEVAL_JSON_RULES and "\"answerable\": \"full\"" in RETRIEVAL_JSON_RULES


def test_json_example_for_the_recorded_list_is_valid() -> None:
    outputs = re.findall(r"Keluaran ideal: (\{.*\})", FEW_SHOT_JSON_EXAMPLES)
    parsed = [json.loads(item) for item in outputs]
    # 8 since 4 December 2026: the room facility example with a count of occupied rooms (R16.5).
    assert len(parsed) == 8
    last = parsed[4]
    assert last["answerable"] == "full"
    assert last["reply"].startswith("Yang tercatat di katalog")


def test_facility_question_answers_from_the_overview_end_to_end() -> None:
    client, fake, _ = build_client(
        classifier=FixedClassifier("facilities", confidence=0.9),
        embedder=FakeEmbedder(),
    )
    body = client.post("/chat", json=full_payload("ringkasan fasilitas tercatat di katalog apa saja")).json()
    assert body["reply_type"] == "answer"
    assert any("Ringkasan fasilitas yang tercatat di katalog." in prompt for prompt in fake.calls)


def test_suggestions_ignore_the_new_chunks() -> None:
    from app.services.chat_suggestions import topic_keys_for_chunk_keys

    request = request_for("halo")
    keys = topic_keys_for_chunk_keys(
        ["room_summary:facilities", LOCATION_CHUNK_KEY], list(request.rooms), list(request.faq), request.profile
    )
    assert keys == set()


def test_sample_faq_stays_valid() -> None:
    # Guard against a helper change: the FAQ used above is the shared sample.
    assert [ChatFaqFact(**entry).topic for entry in sample_faq()]
