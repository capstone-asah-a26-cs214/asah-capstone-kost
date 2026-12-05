"""catalog-reach R5 (contract 0.20, owner decision 5 December 2026): `available_from`.

An occupied room with a real status and a date from today (WIB) on is "segera tersedia": its chunk
and the availability summary say "Kamar X tersedia mulai <tanggal>.", and a reply may name it by
code only together with that date, never as available now. Any other room, a past date, or a
simulated status leaves the field ignored.

The rooms are synthetic (code prefixes SIM-*), not data of the business. Dates are relative to
today, so the test holds on any day.
"""

from __future__ import annotations

from datetime import date, timedelta
from typing import Any

import pytest
from pydantic import ValidationError

from app.schemas.chat import ChatKostProfile, ChatRequest, ChatRoomFact
from app.services.chat import ensure_asked_room_status, names_unavailable_room, prepare_chat_plan
from app.services.chat_prompts import SYSTEM_INSTRUCTION
from app.services.knowledge_base import (
    build_chunks,
    format_date_id,
    soon_available_date,
    status_sentence_text,
    wib_today,
)
from app.services.retrieval import Hit, RetrievalResult
from tests.support.fakes import FakeGemini
from tests.test_chat_available_only import PROFILE, classification, room
from tests.test_chat_endpoint import FixedClassifier, build_client, chat_payload, sent_context

SOON = wib_today() + timedelta(days=40)
SOON_TEXT = format_date_id(SOON)


def rooms(available_from: str | None = SOON.isoformat()) -> list[dict[str, Any]]:
    return [
        room("SIM-B16", facilities=["Kamar mandi dalam", "Kasur"]),
        room("SIM-A2", status="occupied", facilities=["Kamar mandi dalam", "Kasur"], available_from=available_from),
        room("SIM-A3", status="occupied", facilities=["Kamar mandi dalam", "Kasur"]),
        room("SIM-C9", status="unconfirmed", facilities=["Kasur"]),
    ]


def facts(available_from: str | None = SOON.isoformat()) -> list[ChatRoomFact]:
    return [ChatRoomFact(**item) for item in rooms(available_from)]


def chunks_by_key(available_from: str | None = SOON.isoformat()) -> dict[str, Any]:
    return {chunk.key: chunk for chunk in build_chunks(facts(available_from), [], ChatKostProfile(**PROFILE))}


def post(reply: str, message: str, *, intent: str = "facilities") -> tuple[dict[str, Any], FakeGemini]:
    gemini = FakeGemini(reply=reply)
    client, _, _ = build_client(classifier=FixedClassifier(intent, confidence=0.9), gemini=gemini)
    body = client.post("/chat", json=chat_payload(message, rooms=rooms(), profile=PROFILE, faq=[])).json()
    return body, gemini


# --- R5.1-R5.4: the field ----------------------------------------------------------------------


def test_the_field_is_optional_and_takes_a_date() -> None:
    assert ChatRoomFact(**room("SIM-A2", status="occupied", facilities=[])).available_from is None
    fact = ChatRoomFact(**room("SIM-A2", status="occupied", facilities=[], available_from="2027-01-12"))
    assert fact.available_from == date(2027, 1, 12)
    assert ChatRoomFact(**room("SIM-A2", status="occupied", facilities=[], available_from=None)).available_from is None


@pytest.mark.parametrize("value", ["2027-02-30", "12-01-2027", "2027-01-12T00:00:00", "besok", 20270112, ""])
def test_a_wrong_date_is_refused(value: object) -> None:
    with pytest.raises(ValidationError):
        ChatRoomFact(**room("SIM-A2", status="occupied", facilities=[], available_from=value))


def test_a_wrong_date_is_a_422() -> None:
    client, _, _ = build_client()
    payload = chat_payload("halo", rooms=rooms("2027/01/12"))
    assert client.post("/chat", json=payload).status_code == 422


@pytest.mark.parametrize(
    ("status", "simulated", "when", "expected"),
    [
        ("occupied", False, SOON, SOON),
        ("occupied", False, wib_today(), wib_today()),
        ("occupied", False, wib_today() - timedelta(days=1), None),
        ("occupied", True, SOON, None),
        ("available", False, SOON, None),
        ("unconfirmed", False, SOON, None),
    ],
)
def test_only_an_occupied_real_room_from_today_on_counts(
    status: str, simulated: bool, when: date, expected: date | None
) -> None:
    fact = ChatRoomFact(**room("SIM-X1", status=status, simulated=simulated, facilities=[], available_from=when.isoformat()))
    assert soon_available_date(fact) == expected


def test_today_is_the_wib_date() -> None:
    fact = ChatRoomFact(**room("SIM-X1", status="occupied", facilities=[], available_from="2027-01-12"))
    assert soon_available_date(fact, today=date(2027, 1, 12)) == date(2027, 1, 12)
    assert soon_available_date(fact, today=date(2027, 1, 13)) is None


def test_the_date_is_written_in_indonesian() -> None:
    assert format_date_id(date(2027, 1, 12)) == "12 Januari 2027"
    assert format_date_id(date(2026, 12, 5)) == "5 Desember 2026"


# --- R5.5: the knowledge base ------------------------------------------------------------------


def test_room_chunk_says_when_the_room_is_free() -> None:
    chunk = chunks_by_key()["room:SIM-A2"]
    assert chunk.text.endswith(f"Status: terisi. Kamar SIM-A2 tersedia mulai {SOON_TEXT}.")
    assert "tersedia mulai" not in chunks_by_key()["room:SIM-A3"].text


def test_availability_summary_names_the_soon_available_room_with_its_date_only() -> None:
    chunk = chunks_by_key()["room_summary:availability"]
    assert chunk.text == (
        "Ringkasan ketersediaan kamar kosong. Tersedia: SIM-B16. Terisi: 2 kamar. Belum terkonfirmasi: 1 kamar. "
        f"Segera tersedia: Kamar SIM-A2 tersedia mulai {SOON_TEXT}."
    )
    assert chunk.room_codes == ("SIM-B16", "SIM-A2")


@pytest.mark.parametrize("available_from", [None, (wib_today() - timedelta(days=1)).isoformat()])
def test_no_date_or_a_past_date_changes_nothing(available_from: str | None) -> None:
    chunks = chunks_by_key(available_from)
    assert "tersedia mulai" not in chunks["room:SIM-A2"].text
    assert chunks["room_summary:availability"].text == (
        "Ringkasan ketersediaan kamar kosong. Tersedia: SIM-B16. Terisi: 2 kamar. Belum terkonfirmasi: 1 kamar."
    )
    for chunk in chunks.values():
        if chunk.source_type == "room_summary":
            assert "SIM-A2" not in chunk.text, chunk.key


def test_other_summaries_still_name_available_rooms_only() -> None:
    for key, chunk in chunks_by_key().items():
        if chunk.source_type == "room_summary" and key != "room_summary:availability":
            assert "SIM-A2" not in chunk.text, key


# --- R5.6: what reaches Gemini -----------------------------------------------------------------


def test_retrieval_keeps_the_chunk_of_a_soon_available_room_with_its_date() -> None:
    chunks = chunks_by_key()
    retrieval = RetrievalResult(
        [Hit(chunks["room:SIM-A2"], 0.9), Hit(chunks["room:SIM-A3"], 0.85), Hit(chunks["room:SIM-B16"], 0.8)],
        top_score=0.9,
    )
    request_payload = chat_payload("info kasur dong", rooms=rooms(), profile=PROFILE, faq=[])
    plan = prepare_chat_plan(ChatRequest(**request_payload), classification(), retrieval)
    assert plan.prompt is not None
    sent = sent_context(plan.prompt)["rooms"]
    assert [item["code"] for item in sent] == ["SIM-A2", "SIM-B16"]
    assert sent[0]["tersedia_mulai"] == SOON_TEXT
    assert "tersedia_mulai" not in sent[1]


def test_the_prompt_allows_soon_available_only_with_the_date() -> None:
    assert "tersedia_mulai" in SYSTEM_INSTRUCTION
    assert "segera tersedia" in SYSTEM_INSTRUCTION


# --- R5.6-R5.7: the output guard ---------------------------------------------------------------


@pytest.mark.parametrize(
    "reply",
    [
        f"Kamar SIM-A2 segera tersedia mulai {SOON_TEXT}, kak.",
        f"Kamar tersedia sekarang SIM-B16. Kamar SIM-A2 tersedia mulai {SOON.day} {SOON_TEXT.split()[1][:3]} {SOON.year}.",
    ],
)
def test_a_soon_available_room_with_its_date_may_be_named(reply: str) -> None:
    assert not names_unavailable_room(reply, facts())


@pytest.mark.parametrize(
    "reply",
    [
        "Kamar SIM-A2 punya kamar mandi dalam, kak.",
        f"Kamar SIM-A2 masih tersedia mulai {SOON_TEXT}.",
        f"Kamar SIM-A2 tersedia mulai {SOON_TEXT}. Kamar SIM-A2 juga punya kasur.",
        f"Kamar SIM-A2 tersedia mulai {SOON.day + 1 if SOON.day < 28 else 1} {SOON_TEXT.split()[1]}.",
        f"Kamar SIM-A3 tersedia mulai {SOON_TEXT}.",
    ],
)
def test_without_the_date_or_as_available_now_is_refused(reply: str) -> None:
    assert names_unavailable_room(reply, facts())


def test_a_past_date_gives_no_exception() -> None:
    past = wib_today() - timedelta(days=1)
    reply = f"Kamar SIM-A2 tersedia mulai {format_date_id(past)}."
    assert names_unavailable_room(reply, facts(past.isoformat()))


def test_reply_naming_the_room_with_its_date_is_an_answer_with_its_code() -> None:
    body, _ = post(
        f"Kamar SIM-B16 tersedia sekarang, kak. Kamar SIM-A2 segera tersedia mulai {SOON_TEXT}. Ada lagi?",
        "kamar dengan kamar mandi dalam ada?",
    )
    assert body["reply_type"] == "answer"
    assert body["room_codes"] == ["SIM-B16", "SIM-A2"]


def test_reply_naming_the_room_without_its_date_is_replaced(capsys: pytest.CaptureFixture[str]) -> None:
    body, _ = post("Kamar SIM-A2 punya kamar mandi dalam, kak.", "kamar dengan kamar mandi dalam ada?")
    assert body["reply_type"] == "fallback"
    assert body["room_codes"] == []
    assert "Chat fallback (output_guard_status)" in capsys.readouterr().out


def test_reply_naming_the_room_as_available_now_is_replaced() -> None:
    # The older guard (an "available" claim needs a verified available room) refuses it first.
    body, _ = post("Kamar SIM-A2 masih kosong, kak.", "kamar dengan kamar mandi dalam ada?")
    assert body["reply_type"] == "fallback"
    assert body["room_codes"] == []


# --- R5.8: the status sentence of a room asked by code ------------------------------------------


def test_status_sentence_carries_the_date() -> None:
    fact = facts()[1]
    assert status_sentence_text(fact) == f"terisi, tersedia mulai {SOON_TEXT}"
    reply, added = ensure_asked_room_status("Kamar SIM-A2 punya kasur, kak.", facts(), ("SIM-A2",))
    assert added == ["SIM-A2"]
    assert reply == f"Kamar SIM-A2 punya kasur, kak. Status kamar SIM-A2: terisi, tersedia mulai {SOON_TEXT}."


def test_tersedia_mulai_is_not_the_available_status() -> None:
    reply, added = ensure_asked_room_status(
        f"Kamar SIM-A2 segera tersedia mulai {SOON_TEXT}.", facts(), ("SIM-A2",)
    )
    assert added == ["SIM-A2"]
    reply, added = ensure_asked_room_status(f"Kamar SIM-A2 terisi, tersedia mulai {SOON_TEXT}.", facts(), ("SIM-A2",))
    assert added == []


def test_available_room_asked_by_code_still_reads_tersedia() -> None:
    reply, added = ensure_asked_room_status("Kamar SIM-B16 tersedia, kak.", facts(), ("SIM-B16",))
    assert added == []
