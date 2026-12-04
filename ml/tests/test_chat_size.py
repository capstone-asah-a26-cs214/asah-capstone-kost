"""chatbot-conversation R22 and R17.6 (contract 0.18, owner decision 4 December 2026): room size is
public. kost-web sends length and width; room chunks, a size summary, and the computed path
use them, available rooms only.

The rooms are synthetic (code prefixes SIM-*), not data of the business.
"""

from __future__ import annotations

from typing import Any

import pytest

from app.schemas.chat import ChatRequest, ChatRoomFact
from app.services.chat import prepare_chat_plan
from app.services.chat_prompts import COMPUTED_SYSTEM_INSTRUCTION
from app.services.classifier import ClassificationResult
from app.services.knowledge_base import build_chunks, format_number, room_area, size_summary_chunk, size_text
from app.services.retrieval import RetrievalResult
from app.services.room_query import RoomQuery, compute_rooms, parse_room_query
from tests.support.fakes import FakeGemini
from tests.test_chat_endpoint import FixedClassifier, build_client, chat_payload, sent_context


def room(code: str, *, status: str = "available", simulated: bool = False, **size: Any) -> dict[str, Any]:
    return {
        "code": code,
        "name": None,
        "room_type": "Standar",
        "monthly_price": 700_000,
        "facilities": ["Kasur"],
        "house_location": "back",
        "has_ac": False,
        "status": status,
        "status_updated_at": "2026-12-01T03:00:00Z",
        "is_status_simulated": simulated,
        **size,
    }


def rooms() -> list[dict[str, Any]]:
    return [
        room("SIM-B16", length_m=3, width_m=4),
        room("SIM-B17", length_m=2.5, width_m=3),
        room("SIM-B18"),
        room("SIM-A2", status="occupied", length_m=4, width_m=5),
        room("SIM-C9", status="unconfirmed", length_m=3.5, width_m=4),
    ]


def facts(items: list[dict[str, Any]] | None = None) -> list[ChatRoomFact]:
    return [ChatRoomFact(**item) for item in (rooms() if items is None else items)]


UNAVAILABLE = ("SIM-A2", "SIM-C9")


def classification() -> ClassificationResult:
    return ClassificationResult(
        intent="facilities",
        confidence=0.9,
        is_confident=True,
        alternatives=(),
        classifier_kind="trained",
        classifier_version="test",
    )


def client_with(reply: str) -> tuple[Any, FakeGemini]:
    client, fake, _ = build_client(classifier=FixedClassifier("facilities", confidence=0.9), gemini=FakeGemini(reply=reply))
    return client, fake


# --- R22.1-R22.2: the fields ------------------------------------------------------------------


def test_area_needs_both_dimensions() -> None:
    b16, b17, b18, *_ = facts()
    assert room_area(b16) == 12
    assert room_area(b17) == 7.5
    assert room_area(b18) is None
    assert room_area(ChatRoomFact(**room("SIM-X", length_m=3))) is None


@pytest.mark.parametrize(("value", "text"), [(3.0, "3"), (2.5, "2,5"), (12.0, "12"), (7.25, "7,25"), (3.333, "3,33")])
def test_numbers_use_a_decimal_comma(value: float, text: str) -> None:
    assert format_number(value) == text


def test_request_without_size_fields_is_accepted() -> None:
    client, _ = client_with("Ada kasur, kak.")
    old = [{key: value for key, value in item.items() if key not in {"length_m", "width_m"}} for item in rooms()]
    response = client.post("/chat", json=chat_payload("kamar SIM-B16 ada kasur?", rooms=old))
    assert response.status_code == 200


@pytest.mark.parametrize("bad", [{"length_m": 0}, {"width_m": -1}, {"length_m": 20.5}, {"width_m": "lebar"}])
def test_size_out_of_range_is_refused(bad: dict[str, Any]) -> None:
    client, _ = client_with("x")
    response = client.post("/chat", json=chat_payload("halo", rooms=[room("SIM-B16", **bad)]))
    assert response.status_code == 422


# --- R22.3-R22.4: chunks ---------------------------------------------------------------------


def test_room_chunk_states_the_size_or_that_it_is_not_recorded() -> None:
    chunks = {chunk.key: chunk for chunk in build_chunks(facts(), [], None)}
    assert "Ukuran 3 x 4 m (12 m²)." in chunks["room:SIM-B16"].text
    assert "Ukuran 2,5 x 3 m (7,5 m²)." in chunks["room:SIM-B17"].text
    assert "Ukuran belum tercatat." in chunks["room:SIM-B18"].text
    assert size_text(facts()[0]) == "ukuran 3 x 4 m (12 m²)"


def test_size_summary_covers_available_rooms_and_counts_the_rest() -> None:
    chunk = size_summary_chunk(facts())
    assert chunk.key == "room_summary:size"
    assert chunk.text == (
        "Ringkasan ukuran kamar tersedia: dari 2,5 x 3 m (7,5 m²) sampai 3 x 4 m (12 m²). "
        "1 kamar tersedia belum tercatat ukurannya. 2 kamar yang tidak tersedia juga tercatat ukurannya."
    )
    assert chunk.room_codes == ("SIM-B17", "SIM-B16")
    assert not any(code in chunk.text for code in UNAVAILABLE)


def test_size_summary_when_no_available_room_has_a_size() -> None:
    chunk = size_summary_chunk(facts([room("SIM-B18"), room("SIM-A2", status="occupied", length_m=4, width_m=5)]))
    assert chunk.text == (
        "Ringkasan ukuran kamar: ukuran kamar tersedia belum tercatat. 1 kamar yang tidak tersedia juga tercatat ukurannya."
    )
    assert chunk.room_codes == ()


def test_size_summary_is_part_of_the_knowledge_base() -> None:
    keys = [chunk.key for chunk in build_chunks(facts(), [], None)]
    assert "room_summary:size" in keys


# --- R22.5-R22.6: the computed path ----------------------------------------------------------


@pytest.mark.parametrize(
    ("message", "sort", "size"),
    [
        ("ukuran kamar", "largest", True),
        ("ukuran kamarnya berapa kak?", "largest", True),
        ("luas kamar berapa meter?", "largest", True),
        ("kamar paling besar yang masih ada?", "largest", False),
        ("kamar terluas", "largest", False),
        ("kamar paling kecil apa?", "smallest", False),
        ("yang terkecil mana", "smallest", False),
        ("kamar termurah ukurannya berapa", "cheapest", True),
    ],
)
def test_size_questions_are_computed(message: str, sort: str, size: bool) -> None:
    query = parse_room_query(message, facts())
    assert query is not None
    assert query.sort == sort
    assert query.size is size


def test_size_question_naming_a_room_is_not_computed() -> None:
    assert parse_room_query("kamar SIM-B16 ukurannya berapa?", facts()) is None


def test_largest_and_smallest_use_the_area_of_available_rooms_only() -> None:
    largest = compute_rooms(RoomQuery(sort="largest"), facts())
    assert [item.code for item in largest.matches] == ["SIM-B16", "SIM-B17"]
    assert largest.notes == ("1 kamar tersedia belum tercatat ukurannya, jadi tidak ikut diurutkan.",)
    smallest = compute_rooms(RoomQuery(sort="smallest"), facts())
    assert [item.code for item in smallest.matches] == ["SIM-B17", "SIM-B16"]


def test_no_recorded_size_says_so_without_alternatives() -> None:
    result = compute_rooms(RoomQuery(sort="largest", size=True), facts([room("SIM-B18"), room("SIM-B19")]))
    assert result.matches == () and result.alternatives == ()
    assert result.size_note
    assert result.notes == ("Ukuran kamar tersedia belum tercatat di katalog.",)


def test_size_question_sends_only_available_rooms_with_their_size(capsys: pytest.CaptureFixture[str]) -> None:
    client, fake = client_with("Kamar tersedia terbesar SIM-B16, 3 x 4 m (12 m²), kak. Ada lagi?")
    body = client.post("/chat", json=chat_payload("kamar paling besar yang masih ada?", rooms=rooms())).json()
    assert body["reply_type"] == "answer"
    assert body["answer_path"] == "computed"
    assert body["room_codes"] == ["SIM-B16"]
    context = sent_context(fake.calls[0])
    matched = context["hasil_hitung"]["kamar_cocok"]
    assert [item["code"] for item in matched] == ["SIM-B16", "SIM-B17"]
    assert matched[0]["ukuran"] == "3 x 4 m" and matched[0]["luas_m2"] == "12"
    assert context["syarat"]["urutan"] == "terbesar"
    assert not any(code in fake.calls[0].split("FAKTA TERVERIFIKASI", 2)[-1] for code in UNAVAILABLE)
    assert fake.system_instructions[0] == COMPUTED_SYSTEM_INSTRUCTION
    assert "room_query=sort_largest,availability" in capsys.readouterr().out


def test_size_reply_naming_an_occupied_room_is_replaced() -> None:
    client, _ = client_with("Kamar terbesar SIM-A2, 4 x 5 m, kak.")
    body = client.post("/chat", json=chat_payload("ukuran kamar", rooms=rooms())).json()
    assert body["reply_type"] == "fallback"


# --- R22.7: a room asked about directly -------------------------------------------------------


def request(message: str) -> ChatRequest:
    return ChatRequest(**chat_payload(message, rooms=rooms(), faq=[]))


@pytest.mark.parametrize(
    ("code", "status", "size"),
    [("SIM-B16", "available", "3 x 4 m"), ("SIM-A2", "occupied", "4 x 5 m"), ("SIM-B18", "available", "belum tercatat")],
)
def test_room_asked_directly_reaches_gemini_with_size_and_status(code: str, status: str, size: str) -> None:
    plan = prepare_chat_plan(request(f"kamar {code} ukurannya berapa?"), classification(), RetrievalResult([], top_score=0.2))
    assert plan.prompt is not None
    entries = sent_context(plan.prompt)["rooms"]
    assert [item["code"] for item in entries] == [code]
    assert entries[0]["status"] == status
    assert entries[0]["ukuran"] == size


def test_occupied_room_asked_directly_answered_with_size_and_status() -> None:
    client, _ = client_with("Kamar SIM-A2 berukuran 4 x 5 m (20 m²), tetapi sedang terisi, kak.")
    body = client.post("/chat", json=chat_payload("kamar SIM-A2 ukurannya berapa?", rooms=rooms())).json()
    assert body["reply_type"] == "answer"
    assert body["room_codes"] == ["SIM-A2"]
