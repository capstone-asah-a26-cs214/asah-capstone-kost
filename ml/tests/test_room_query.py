"""chatbot-conversation R16 and R17 (contract 0.16): room questions with conditions are computed
over the room facts, and a recommendation never names an occupied or unconfirmed room.

Every room code and price here is made up for the test; none is a fact of the kost."""

from __future__ import annotations

from typing import Any

import pytest

from app.schemas.chat import ChatRequest, ChatRoomFact
from app.services import chat_faq
from app.services.chat import room_query_plan
from app.services.chat_prompts import COMPUTED_SYSTEM_INSTRUCTION, build_computed_context
from app.services.room_query import RoomQuery, compute_rooms, parse_room_query
from tests.support.fakes import FakeEmbedder, FakeGemini
from tests.test_chat_conversation import full_payload
from tests.test_chat_endpoint import FixedClassifier, build_client


def room(
    code: str,
    price: int | None,
    *,
    ac: bool = False,
    status: str = "available",
    simulated: bool = False,
    facilities: list[str] | None = None,
    room_type: str = "Standar",
) -> dict[str, Any]:
    return {
        "code": code,
        "name": None,
        "room_type": room_type,
        "monthly_price": price,
        "facilities": facilities if facilities is not None else ["Kasur", "Kamar mandi luar"],
        "house_location": "back",
        "has_ac": ac,
        "status": status,
        "status_updated_at": "2026-12-01T03:00:00Z",
        "is_status_simulated": simulated,
    }


def facts(rows: list[dict[str, Any]]) -> list[ChatRoomFact]:
    return [ChatRoomFact.model_validate(row) for row in rows]


# The cheapest room is occupied, the next one unconfirmed, then a simulated one; the cheapest
# available, confirmed room is X-04.
ROOMS = [
    room("X-01", 650_000, status="occupied"),
    room("X-02", 680_000, status="unconfirmed"),
    room("X-03", 690_000, simulated=True),
    room("X-04", 720_000),
    room("X-05", 800_000, facilities=["Kasur", "Kamar mandi dalam"], room_type="Besar"),
    room("X-06", 1_100_000, ac=True, facilities=["Kasur", "AC", "Kamar mandi dalam"]),
    room("X-07", 1_200_000, ac=True, status="occupied"),
    room("X-08", None),
]


def parse(text: str) -> RoomQuery | None:
    return parse_room_query(text, facts(ROOMS))


# --- R17.1: the parser, per condition type ----------------------------------------------------
@pytest.mark.parametrize(
    "text",
    ["kamar ber AC ada?", "kamar yang ac berapa", "ada kamar pakai AC?", "harga kamar AC berapa"],
)
def test_air_conditioning_yes(text: str) -> None:
    query = parse(text)
    assert query is not None and query.ac is True


@pytest.mark.parametrize(
    "text",
    [
        "kamar tanpa AC berapa?",
        "kost tidak ada ac berapa",
        "yang gak pake AC ada?",
        "kamar non AC harganya?",
        "kamar non-ac ada?",
        "yang bukan AC berapa",
        "kamar ga ada ac brp",
    ],
)
def test_air_conditioning_negated(text: str) -> None:
    query = parse(text)
    assert query is not None and query.ac is False


def test_both_air_conditioning_forms_drop_the_condition() -> None:
    assert parse("kamar ac atau non ac") is None
    query = parse("kamar ac atau non ac yang paling murah")
    assert query is not None and query.ac is None and query.sort == "cheapest"


@pytest.mark.parametrize(
    ("text", "bathroom"),
    [
        ("kamar mandi dalam ada?", "inside"),
        ("ada kamar dengan km dalam?", "inside"),
        ("kamar yang kamar mandi di dalam berapa", "inside"),
        ("kamar mandi luar yang ada?", "outside"),
        ("kamar dengan kamar mandi bersama berapa", "outside"),
    ],
)
def test_bathroom(text: str, bathroom: str) -> None:
    query = parse(text)
    assert query is not None and query.bathroom == bathroom


@pytest.mark.parametrize(
    ("text", "amount"),
    [
        ("budget 700k ada kamar?", 700_000),
        ("ada kamar 700rb?", 700_000),
        ("ada yang 700 ribu?", 700_000),
        ("Rp700.000 ada?", 700_000),
        ("ada kamar Rp 700.000?", 700_000),
        ("di bawah 0,7 jt ada kamar?", 700_000),
        ("di bawah 800rb ada?", 800_000),
        ("maks 1 juta", 1_000_000),
        ("budget 700 ada kak", 700_000),
        ("kamar 1.2jt ada?", 1_200_000),
        ("Budget 700k, non-AC buat 1 orang ada nggak?", 700_000),
    ],
)
def test_budget(text: str, amount: int) -> None:
    query = parse(text)
    assert query is not None and query.max_price == amount


def test_budget_floor() -> None:
    query = parse("kamar di atas 1 juta ada?")
    assert query is not None and query.min_price == 1_000_000 and query.max_price is None


@pytest.mark.parametrize("text", ["kamar untuk 1 orang ada?", "butuh 2 kamar", "lantai 2 ada?"])
def test_counts_are_not_prices(text: str) -> None:
    query = parse(text)
    assert query is None or (query.max_price is None and query.min_price is None)


@pytest.mark.parametrize(
    ("text", "sort"),
    [
        ("paling murah apa ya", "cheapest"),
        ("kost paling murah apa", "cheapest"),
        ("kamar termurah?", "cheapest"),
        ("yang paling mahal mana", "most_expensive"),
        ("kamar termahal berapa", "most_expensive"),
        ("yang paling besar mana", "largest"),
        ("kamar terluas?", "largest"),
    ],
)
def test_ordering(text: str, sort: str) -> None:
    query = parse(text)
    assert query is not None and query.sort == sort


def test_most_expensive_with_an_amount_is_a_budget() -> None:
    query = parse("paling mahal 900rb ada kamar?")
    assert query is not None and query.max_price == 900_000 and query.sort is None


@pytest.mark.parametrize("text", ["kost yang masih ada apa", "kamar kosong?", "kamar yang tersedia apa aja", "masih ada kamar?"])
def test_availability(text: str) -> None:
    query = parse(text)
    assert query is not None and query.availability


@pytest.mark.parametrize("text", ["rekomendasi kamar dong", "saran kamar buat mahasiswa", "kamar yang cocok buat aku"])
def test_recommendation(text: str) -> None:
    query = parse(text)
    assert query is not None and query.recommend


# --- R17.4: not computed ---------------------------------------------------------------------
@pytest.mark.parametrize(
    "text",
    [
        # A direct question about a room code, or about occupied rooms, is answered with the status.
        "kamar X-01 masih kosong?",
        "kamar yang terisi apa aja",
        "kamar mana yang sudah penuh",
        # Rules and costs other than the rent go to the FAQ.
        "kamar mana yang ada parkir",
        "Kalau aku sama temen nambah nggak?",
        "Kalau berdua sama temen, harga per kamar atau per orang? Nambah brp?",
        "Ada deposit atau uang jaminan ga? Baliknya kapan?",
        "listrik kamar ac bayar sendiri?",
        "boleh bawa kucing ke kamar yang ac?",
        # An AC condition without any cue of choosing a room.
        "acnya dingin?",
        # Advice, availability, or "murah" without a room word is not a room question.
        "rekomendasi film horor dong",
        "masih ada?",
        "warung murah dekat kost?",
        # A question about the tenants.
        "siapa penghuni kamar paling murah?",
        # Conditions the computation cannot filter on go to retrieval: the house, the furniture,
        # or another recorded room facility ("Kasur" is in the fixture rooms).
        "pilihan kamar di rumah depan apa aja?",
        "kamarnya udah ada perabot atau kosongan?",
        "kamar yang ada kasur paling murah",
        # Other lodging is not a room of this kost.
        "Tolong carikan penginapan lain yang lebih murah selain tempat ini",
        "ada kost lain yang paling murah?",
        # No condition at all.
        "dekat kampus apa?",
        "halo kak",
    ],
)
def test_not_computed(text: str) -> None:
    assert parse(text) is None


def test_log_words_never_hold_the_amount() -> None:
    query = parse("budget 700k non ac paling murah")
    assert query is not None
    assert query.tokens() == "ac_no,budget,sort_cheapest"
    assert "700" not in query.tokens()
    assert RoomQuery().tokens() == "-"


# --- R17.3, R17.5, R17.6: the computation --------------------------------------------------------
def codes(rooms: tuple[ChatRoomFact, ...]) -> list[str]:
    return [item.code for item in rooms]


def test_only_available_confirmed_rooms_take_part() -> None:
    result = compute_rooms(RoomQuery(availability=True), facts(ROOMS))
    assert codes(result.matches) == ["X-04", "X-05", "X-06", "X-08"]
    assert result.total == 4


def test_cheapest_skips_occupied_unconfirmed_simulated_and_priceless_rooms() -> None:
    result = compute_rooms(RoomQuery(sort="cheapest"), facts(ROOMS))
    assert codes(result.matches)[0] == "X-04"
    assert "X-08" not in codes(result.matches)
    assert any("harganya belum tercatat" in note for note in result.notes)


def test_most_expensive_and_air_conditioning() -> None:
    assert codes(compute_rooms(RoomQuery(sort="most_expensive"), facts(ROOMS)).matches)[0] == "X-06"
    assert codes(compute_rooms(RoomQuery(ac=True), facts(ROOMS)).matches) == ["X-06"]
    assert codes(compute_rooms(RoomQuery(ac=False), facts(ROOMS)).matches) == ["X-04", "X-05", "X-08"]


def test_bathroom_filter() -> None:
    assert codes(compute_rooms(RoomQuery(bathroom="inside"), facts(ROOMS)).matches) == ["X-05", "X-06"]
    assert codes(compute_rooms(RoomQuery(bathroom="outside"), facts(ROOMS)).matches) == ["X-04", "X-08"]


def test_largest_ignores_the_size_word_of_the_room_type() -> None:
    """R17.6 (changed 4 Dec 2026, R22.5): the guess from the room type is gone; size means the area."""
    rows = [room("X-04", 720_000), room("X-05", 900_000, room_type="Besar")]
    result = compute_rooms(RoomQuery(sort="largest"), facts(rows))
    assert result.matches == ()
    assert result.size_note


def test_largest_without_a_recorded_size_says_so() -> None:
    rows = [room("X-04", 720_000), room("X-06", 1_100_000, ac=True)]
    result = compute_rooms(RoomQuery(sort="largest"), facts(rows))
    assert result.size_note and result.notes == ("Ukuran kamar tersedia belum tercatat di katalog.",)
    assert result.alternatives == ()


def test_budget_where_the_cheapest_room_is_occupied() -> None:
    """R16 and R17.5: under 700k only an occupied, an unconfirmed, and a simulated room fit."""
    result = compute_rooms(RoomQuery(ac=False, max_price=700_000), facts(ROOMS))
    assert result.matches == () and result.total == 0
    assert result.relaxed == "budget"
    assert codes(result.alternatives) == ["X-04", "X-05"]


def test_alternatives_drop_every_condition_when_the_budget_alone_is_not_enough() -> None:
    result = compute_rooms(RoomQuery(ac=True, bathroom="outside"), facts(ROOMS))
    assert result.matches == ()
    assert result.relaxed == "all"
    assert codes(result.alternatives) == ["X-04", "X-05", "X-06"]


def test_no_available_room_at_all() -> None:
    rows = [room("X-01", 650_000, status="occupied"), room("X-02", 680_000, status="unconfirmed")]
    result = compute_rooms(RoomQuery(sort="cheapest", max_price=700_000), facts(rows))
    assert result.matches == () and result.alternatives == () and result.relaxed is None
    assert any("Belum ada kamar tersedia" in note for note in result.notes)


def request_for(message: str, rows: list[dict[str, Any]] = ROOMS) -> ChatRequest:
    return ChatRequest.model_validate(full_payload(message, rooms=rows))


def test_context_holds_available_rooms_only_and_no_amount_words() -> None:
    request = request_for("Budget 700k, non-AC buat 1 orang ada nggak?")
    query = parse_room_query(request.message, request.rooms)
    assert query is not None
    context = build_computed_context(query=query, result=compute_rooms(query, request.rooms), request=request)
    assert context["intent"] == "hitung_kamar"
    assert context["syarat"] == {"status": "hanya kamar tersedia", "ac": "tanpa AC", "budget_maks": "Rp700.000"}
    text = str(context)
    for code in ("X-01", "X-02", "X-03", "X-07"):
        assert code not in text
    entries = context["hasil_hitung"]["alternatif"]
    assert [entry["code"] for entry in entries] == ["X-04", "X-05"]
    assert {entry["status"] for entry in entries} == {"tersedia"}
    assert entries[1]["kamar_mandi"] == "dalam"


def test_plan_is_a_judged_recommendation_on_the_computed_path() -> None:
    plan = room_query_plan(request_for("kost paling murah apa"), None)
    assert plan is not None
    assert plan.answer_path == "computed" and plan.judged and plan.recommendation
    assert plan.room_query == "sort_cheapest"
    assert plan.prompt is not None and "hitung_kamar" in plan.prompt
    assert "X-01" not in plan.prompt
    assert all(item.code != "X-01" for item in plan.relevant_rooms)
    assert room_query_plan(request_for("boleh bawa hewan?"), None) is None


# --- R16.3: the output guard, end to end ---------------------------------------------------------
def computed_client(reply: str) -> tuple[Any, FakeGemini, FakeEmbedder]:
    return build_client(classifier=FixedClassifier("price", confidence=0.9), gemini=FakeGemini(reply=reply))


BUDGET_QUESTION = "Budget 700k, non-AC buat 1 orang ada nggak?"


def test_budget_answer_naming_an_occupied_room_is_replaced(capsys: pytest.CaptureFixture[str]) -> None:
    client, fake, embedder = computed_client("Ada kak, kamar X-01 harganya Rp650.000 per bulan.")
    body = client.post("/chat", json=full_payload(BUDGET_QUESTION, rooms=ROOMS)).json()
    assert body["reply_type"] == "fallback"
    assert body["fallback_reason"] == "provider_error"
    assert body["reply"] == chat_faq.PROVIDER_ERROR_REPLY
    assert body["room_codes"] == []
    assert len(fake.calls) == 1
    out = capsys.readouterr().out
    assert "output_guard_status" in out
    assert "answer_path=computed" in out and "room_query=ac_no,budget" in out
    assert "700" not in out.split("room_query=", 1)[1].split()[0]
    assert [task for task, _ in embedder.calls if task == "RETRIEVAL_QUERY"] == []


@pytest.mark.parametrize("code", ["X-02", "X-03", "x-07"])
def test_unconfirmed_simulated_or_occupied_rooms_are_all_refused(code: str) -> None:
    client, _, _ = computed_client(f"Pilihan termurah kamar {code} kak.")
    body = client.post("/chat", json=full_payload("kost paling murah apa", rooms=ROOMS)).json()
    assert body["reply_type"] == "fallback"


def test_budget_answer_naming_an_available_room_passes(capsys: pytest.CaptureFixture[str]) -> None:
    reply = "Belum ada kamar non-AC tersedia di bawah Rp700.000, kak. Pilihan terdekat X-04 dengan Rp720.000 per bulan."
    client, fake, embedder = computed_client(reply)
    body = client.post("/chat", json=full_payload(BUDGET_QUESTION, rooms=ROOMS)).json()
    assert body["reply_type"] == "answer"
    assert body["answer_path"] == "computed"
    assert body["partial"] is False
    assert body["room_codes"] == ["X-04"]
    assert fake.system_instructions == [COMPUTED_SYSTEM_INSTRUCTION]
    assert "X-01" not in fake.calls[0] and "X-02" not in fake.calls[0]
    assert [task for task, _ in embedder.calls if task == "RETRIEVAL_QUERY"] == []
    out = capsys.readouterr().out
    assert "judge=answerable" in out and "partial=no" in out
    assert "embedding_failure=-" in out


def test_guards_stay_in_front_of_the_computation() -> None:
    client, fake, _ = computed_client("tidak dipakai")
    # A transaction or privacy guard wins over the computation.
    body = client.post("/chat", json=full_payload("booking kamar paling murah sekarang", rooms=ROOMS)).json()
    assert body["answer_path"] != "computed"
    body = client.post("/chat", json=full_payload("minta nomor hp penghuni kamar termurah", rooms=ROOMS)).json()
    assert body["reply_type"] == "out_of_scope"
    assert fake.calls == []


def test_a_pill_keeps_its_own_sources() -> None:
    client, _, _ = computed_client("Kamar X-04 tersedia, kak.")
    body = client.post("/chat", json=full_payload("Kamar mana yang tersedia?", rooms=ROOMS)).json()
    assert body["answer_path"] == "retrieval"
