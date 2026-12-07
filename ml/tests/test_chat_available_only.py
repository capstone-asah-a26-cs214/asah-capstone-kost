"""chatbot-conversation R16.5-R16.10 and R19 (contract 0.17, owner decision 4 December 2026).

Occupied or unconfirmed rooms are never named as a choice on any path (pill, retrieval, computed):
summaries name available rooms and count the others; a room asked about directly is answered
with its status. Shared facilities of the kost are not room facilities.

The rooms are synthetic (code prefixes SIM-*), not data of the business.
"""

from __future__ import annotations

from typing import Any

import pytest

from app.schemas.chat import ChatKostProfile, ChatRequest, ChatRoomFact
from app.services.chat import directly_asked_codes, prepare_chat_plan
from app.services.chat_suggestions import candidate_suggestions
from app.services.classifier import ClassificationResult
from app.services.knowledge_base import build_chunks, is_shared_facility, room_facilities
from app.services.retrieval import Hit, RetrievalResult
from tests.support.fakes import FakeGemini
from tests.test_chat_endpoint import FixedClassifier, build_client, chat_payload, sent_context

PROFILE: dict[str, Any] = {
    "gender": "putra",
    "shared_facilities": ["Parkir motor", "Wi-Fi bersama"],
    "nearest_campus": "Kampus Contoh",
    "distance_km": 1.5,
}


def room(code: str, *, status: str = "available", simulated: bool = False, facilities: list[str], **extra: Any) -> dict[str, Any]:
    return {
        "code": code,
        "name": None,
        "room_type": "Standar",
        "monthly_price": 700_000,
        "facilities": facilities,
        "house_location": "back",
        "has_ac": False,
        "status": status,
        "status_updated_at": "2026-12-01T03:00:00Z",
        "is_status_simulated": simulated,
        **extra,
    }


def rooms() -> list[dict[str, Any]]:
    return [
        room("SIM-B16", facilities=["Kamar mandi dalam", "Parkir", "Kasur", "Wi-Fi"]),
        room("SIM-A2", status="occupied", facilities=["Kamar mandi dalam", "Parkir", "Parki", "Kasur", "Shower"]),
        room("SIM-A3", status="occupied", facilities=["Kamar mandi dalam", "Parkir", "Kasur", "Shower"]),
        room("SIM-C9", status="unconfirmed", facilities=["Kamar mandi dalam", "Kasur"]),
    ]


def facts() -> list[ChatRoomFact]:
    return [ChatRoomFact(**item) for item in rooms()]


def chunks_by_key() -> dict[str, Any]:
    return {chunk.key: chunk for chunk in build_chunks(facts(), [], ChatKostProfile(**PROFILE))}


UNAVAILABLE = ("SIM-A2", "SIM-A3", "SIM-C9")


def classification() -> ClassificationResult:
    return ClassificationResult(
        intent="facilities",
        confidence=0.9,
        is_confident=True,
        alternatives=(),
        classifier_kind="trained",
        classifier_version="test",
    )


def request(message: str, history: list[dict[str, str]] | None = None) -> ChatRequest:
    return ChatRequest(**chat_payload(message, rooms=rooms(), profile=PROFILE, faq=[], history=history))


def client_with(reply: str) -> tuple[Any, FakeGemini]:
    client, fake, _ = build_client(classifier=FixedClassifier("facilities", confidence=0.9), gemini=FakeGemini(reply=reply))
    return client, fake


# --- R16.6: summaries name available rooms and count the others -----------------------------


def test_facility_summary_names_available_rooms_and_counts_the_others() -> None:
    chunk = chunks_by_key()["room_summary:facility-kamar-mandi-dalam"]
    assert chunk.text == (
        "Kamar tersedia dengan kamar mandi dalam: SIM-B16. 2 kamar lain dengan kamar mandi dalam sedang terisi. "
        "1 kamar lain dengan kamar mandi dalam belum terkonfirmasi statusnya."
    )
    assert chunk.room_codes == ("SIM-B16",)


def test_facility_without_an_available_room_says_so() -> None:
    chunk = chunks_by_key()["room_summary:facility-shower"]
    assert chunk.text == "Belum ada kamar tersedia dengan shower. 2 kamar dengan shower sedang terisi."
    assert chunk.room_codes == ()


def test_availability_and_ac_summaries_count_rooms_that_are_not_available() -> None:
    chunks = chunks_by_key()
    assert chunks["room_summary:availability"].text == (
        "Ringkasan ketersediaan kamar kosong. Tersedia: SIM-B16. Terisi: 2 kamar. Belum terkonfirmasi: 1 kamar."
    )
    assert chunks["room_summary:ac"].text == (
        "Ringkasan kamar ber-AC dan tanpa AC. Kamar ber-AC tersedia: tidak ada. "
        "Kamar tanpa AC tersedia: SIM-B16. 2 kamar tanpa AC lain sedang terisi. "
        "1 kamar tanpa AC lain belum terkonfirmasi statusnya."
    )
    for key in ("room_summary:availability", "room_summary:ac", "room_summary:price"):
        assert chunks[key].room_codes == ("SIM-B16",)


def test_no_summary_chunk_names_a_room_that_is_not_available() -> None:
    for chunk in chunks_by_key().values():
        if chunk.source_type == "room_summary":
            assert not any(code in chunk.text for code in UNAVAILABLE), chunk.key
            assert not set(chunk.room_codes) & set(UNAVAILABLE), chunk.key


# --- K02 and #9 of the live test: pill and retrieval paths -----------------------------------


def test_bathroom_pill_sends_only_the_available_room(capsys: pytest.CaptureFixture[str]) -> None:
    client, fake = client_with("Kamar mandi dalam yang masih tersedia ada di SIM-B16, kak. 2 kamar lain sedang terisi.")
    body = client.post("/chat", json=chat_payload("Kamar mana yang ada kamar mandi dalam?", rooms=rooms(), profile=PROFILE)).json()
    assert body["reply_type"] == "answer"
    assert body["room_codes"] == ["SIM-B16"]
    context = sent_context(fake.calls[0])
    assert [item["code"] for item in context["rooms"]] == ["SIM-B16"]
    assert not any(code in fake.calls[0].split("FAKTA TERVERIFIKASI", 2)[-1] for code in UNAVAILABLE)
    assert "pill=yes" in capsys.readouterr().out


def test_pill_reply_naming_an_occupied_room_is_replaced(capsys: pytest.CaptureFixture[str]) -> None:
    client, _ = client_with("Kamar mandi dalam ada di SIM-B16 dan SIM-A2, kak.")
    body = client.post("/chat", json=chat_payload("Kamar mana yang ada kamar mandi dalam?", rooms=rooms(), profile=PROFILE)).json()
    assert body["reply_type"] == "fallback"
    assert body["room_codes"] == []
    assert "Chat fallback (output_guard_status)" in capsys.readouterr().out


def test_retrieval_reply_naming_an_occupied_room_is_replaced(capsys: pytest.CaptureFixture[str]) -> None:
    client, _ = client_with("Kak, kamar SIM-A3 punya kasur.")
    body = client.post("/chat", json=chat_payload("kasur nya ada di kamar mana", rooms=rooms(), profile=PROFILE)).json()
    assert body["answer_path"] == "retrieval"
    assert body["reply_type"] == "fallback"
    assert "Chat fallback (output_guard_status)" in capsys.readouterr().out


def test_retrieval_leaves_out_the_chunk_of_a_room_not_asked_about() -> None:
    chunks = chunks_by_key()
    retrieval = RetrievalResult(
        [Hit(chunks["room:SIM-A2"], 0.9), Hit(chunks["room:SIM-B16"], 0.8)],
        top_score=0.9,
    )
    plan = prepare_chat_plan(request("info kasur dong"), classification(), retrieval)
    assert plan.prompt is not None
    assert [item["code"] for item in sent_context(plan.prompt)["rooms"]] == ["SIM-B16"]
    assert plan.allowed_codes == ()


def test_only_unavailable_room_chunks_found_is_no_data() -> None:
    chunks = chunks_by_key()
    plan = prepare_chat_plan(
        request("info kasur dong"), classification(), RetrievalResult([Hit(chunks["room:SIM-A2"], 0.9)], top_score=0.9)
    )
    assert plan.immediate is not None
    assert plan.immediate.reply_type == "no_data"


# --- R16.7: a room asked about directly is answered with its status ---------------------------


def test_occupied_room_asked_directly_is_answered_with_its_status(capsys: pytest.CaptureFixture[str]) -> None:
    client, fake = client_with("Kamar SIM-A2 sedang terisi, kak. Mau tanya kamar lain?")
    body = client.post("/chat", json=chat_payload("kamar SIM-A2 masih ada?", rooms=rooms(), profile=PROFILE)).json()
    assert body["reply_type"] == "answer"
    assert body["room_codes"] == ["SIM-A2"]
    context = sent_context(fake.calls[0])
    asked = [item for item in context["rooms"] if item["code"] == "SIM-A2"]
    assert asked and asked[0]["status"] == "occupied"
    assert "output_guard_status" not in capsys.readouterr().out


def test_occupied_room_asked_directly_without_a_status_word_gets_a_status_sentence(
    capsys: pytest.CaptureFixture[str],
) -> None:
    # Contract 0.19 (R24): the reply is kept and a status sentence is added, not a fallback.
    client, _ = client_with("Kamar SIM-A2 ada kamar mandi dalam, kak.")
    body = client.post("/chat", json=chat_payload("kamar SIM-A2 masih ada?", rooms=rooms(), profile=PROFILE)).json()
    assert body["reply_type"] == "answer"
    assert body["reply"] == "Kamar SIM-A2 ada kamar mandi dalam, kak. Status kamar SIM-A2: terisi."
    out = capsys.readouterr().out
    assert "output_guard_status" not in out
    assert "chat_status_added count=1" in out


def test_another_occupied_room_beside_the_one_asked_is_replaced() -> None:
    client, _ = client_with("Kamar SIM-A2 sedang terisi, SIM-A3 juga terisi.")
    body = client.post("/chat", json=chat_payload("kamar SIM-A2 masih ada?", rooms=rooms(), profile=PROFILE)).json()
    assert body["reply_type"] == "fallback"


def test_room_asked_directly_is_in_the_context_when_the_search_missed_it() -> None:
    plan = prepare_chat_plan(request("kamar SIM-A2 masih ada?"), classification(), RetrievalResult([], top_score=0.2))
    assert plan.prompt is not None
    assert plan.allowed_codes == ("SIM-A2",)
    assert [item["code"] for item in sent_context(plan.prompt)["rooms"]] == ["SIM-A2"]


def test_follow_up_keeps_the_room_asked_in_the_previous_message() -> None:
    history = [
        {"role": "user", "content": "kamar SIM-A2 masih ada?"},
        {"role": "assistant", "content": "Kamar SIM-A2 sedang terisi, kak."},
    ]
    assert directly_asked_codes(request("harganya berapa?", history), follow_up=True) == ("SIM-A2",)
    assert directly_asked_codes(request("harganya berapa?", history), follow_up=False) == ()


# --- R19: shared facilities are not room facilities -------------------------------------------


@pytest.mark.parametrize(
    ("label", "shared", "expected"),
    [
        ("Parkir", ["Parkir motor"], True),
        ("parkir ", ["Parkir motor", "Parkir mobil"], True),
        ("Parkir motor", ["Parkir motor"], True),
        ("wifi", ["Wi-Fi bersama"], True),
        ("Wi-Fi", ["Wi-Fi bersama"], True),
        ("TV", ["TV bersama"], True),
        ("Parki", ["Parkir motor"], False),
        ("Parkiran", ["Parkir motor"], False),
        ("Kamar mandi dalam", ["Parkir motor", "Wi-Fi bersama"], False),
        ("Kasur", ["Parkir motor"], False),
        ("Parkir", [], False),
    ],
)
def test_shared_facility_matching_is_by_whole_words(label: str, shared: list[str], expected: bool) -> None:
    assert is_shared_facility(label, shared) is expected


def test_shared_facilities_leave_the_room_lists_and_pills() -> None:
    profile = ChatKostProfile(**PROFILE)
    b16 = facts()[0]
    assert room_facilities(b16, profile) == ["Kamar mandi dalam", "Kasur"]
    assert room_facilities(b16, None) == ["Kamar mandi dalam", "Parkir", "Kasur", "Wi-Fi"]
    chunks = chunks_by_key()
    assert "room_summary:facility-parkir" not in chunks
    assert "room_summary:facility-wi-fi" not in chunks
    # "Parki" is a typo, not a shared facility; it is cleared from the data by a script instead.
    assert "room_summary:facility-parki" in chunks
    assert "Parkir" not in chunks["room:SIM-B16"].text
    assert "Fasilitas di semua kamar: Kamar mandi dalam, Kasur." in chunks["room_summary:facilities"].text
    pills = {pill.text for pill in candidate_suggestions(facts(), [], profile)}
    assert "Kamar mana yang ada parkir?" not in pills
    assert "Kamar mana yang ada kamar mandi dalam?" in pills


def test_without_a_profile_room_facilities_are_unchanged() -> None:
    chunks = {chunk.key: chunk for chunk in build_chunks(facts(), [], None)}
    assert "room_summary:facility-parkir" in chunks


def test_parking_question_is_answered_from_the_profile_without_room_codes() -> None:
    # Since catalog-reach R11 (7 December 2026) "kamar mana yang ada parkir" gets the fixed sentence
    # without Gemini (test_chat_shared_facility.py); "saja" keeps this question on the Gemini path.
    # The live search of 4 December 2026 found the shared parking chunk and the per-room parking
    # summaries; the per-room summaries no longer exist, and room chunks of occupied rooms are dropped.
    chunks = chunks_by_key()
    retrieval = RetrievalResult(
        [
            Hit(chunks["profile:shared-parkir-motor"], 0.79),
            Hit(chunks["room:SIM-A2"], 0.75),
            Hit(chunks["room:SIM-B16"], 0.74),
        ],
        top_score=0.79,
    )
    plan = prepare_chat_plan(request("kamar mana saja yang ada parkir"), classification(), retrieval)
    assert plan.prompt is not None
    context = sent_context(plan.prompt)
    assert context["profile"]["fasilitas_bersama"] == ["Parkir motor"]
    assert [item["code"] for item in context["rooms"]] == ["SIM-B16"]
    assert "Parkir" not in context["rooms"][0]["facilities"]
    assert "ringkasan" not in context


def test_parking_reply_naming_an_occupied_room_is_replaced(capsys: pytest.CaptureFixture[str]) -> None:
    client, _ = client_with("Kamar dengan parkir: SIM-B16, SIM-A2, SIM-A3.")
    body = client.post("/chat", json=chat_payload("kamar mana saja yang ada parkir", rooms=rooms(), profile=PROFILE)).json()
    assert body["reply_type"] == "fallback"
    assert "Chat fallback (output_guard_status)" in capsys.readouterr().out


def test_shared_facility_sentence_says_every_tenant() -> None:
    chunks = chunks_by_key()
    assert chunks["profile:shared-parkir-motor"].text == "Kost ini punya parkir motor untuk semua penghuni."
