"""catalog-reach R11 (owner's decision, 7 December 2026; contract 0.21, step 4e): shared facilities
answered with a fixed sentence, without Gemini. Offline: FakeGemini and FakeEmbedder."""

from __future__ import annotations

from typing import Any

import pytest

from app.schemas.chat import ChatKostProfile
from app.services import chat_faq
from app.services.chat_shared_facility import (
    SharedMatch,
    SharedUnrecorded,
    match_shared_facility,
    shared_facility_reply,
)
from tests.test_chat_conversation import full_payload
from tests.test_chat_endpoint import FixedClassifier, build_client, chat_payload, sample_faq, sample_rooms

PARKING_REPLY = "Parkir motor tersedia sebagai fasilitas bersama untuk semua penghuni."


def profile(*labels: str) -> ChatKostProfile:
    return ChatKostProfile(gender="putra", shared_facilities=list(labels), nearest_campus=None, distance_km=None)


def profile_payload(*labels: str) -> dict[str, Any]:
    return {"gender": "putra", "shared_facilities": list(labels), "nearest_campus": "Kampus Contoh", "distance_km": 1.5}


# --- the mapping (R11.2, R11.3, R11.4) ---------------------------------------------------------


@pytest.mark.parametrize(
    "message",
    [
        "kamar mana yang ada parkir",
        "Kamar mana yang ada parkir?",
        "ada parkir?",
        "parkirnya ada kak?",
        "ada parkir motor ga?",
        "di sini ada tempat parkir?",
    ],
)
def test_parking_questions_map_to_the_recorded_motorcycle_parking(message: str) -> None:
    assert match_shared_facility(message, profile("Parkir motor", "Wi-Fi bersama")) == SharedMatch(("Parkir motor",))


@pytest.mark.parametrize("message", ["ada wifi?", "wi-fi ada ga", "ada wi fi bersama?", "wifinya ada?"])
def test_wifi_written_with_or_without_a_space_maps_to_the_label(message: str) -> None:
    assert match_shared_facility(message, profile("Parkir motor", "Wi-Fi bersama")) == SharedMatch(("Wi-Fi bersama",))


def test_a_standard_facility_not_in_the_profile_is_unrecorded_never_its_sibling() -> None:
    recorded = profile("Parkir motor")
    assert match_shared_facility("ada parkir mobil?", recorded) == SharedUnrecorded()
    assert match_shared_facility("parkir mobil ada ga kak", recorded) == SharedUnrecorded()
    assert match_shared_facility("ada cctv?", recorded) == SharedUnrecorded()


def test_both_parkings_are_answered_when_both_are_recorded() -> None:
    both = profile("Parkir motor", "Parkir mobil")
    assert match_shared_facility("ada parkir?", both) == SharedMatch(("Parkir motor", "Parkir mobil"))
    assert match_shared_facility("ada parkir mobil?", both) == SharedMatch(("Parkir mobil",))


def test_two_facilities_in_one_question() -> None:
    assert match_shared_facility("ada parkir dan wifi?", profile("Parkir motor", "Wi-Fi bersama")) == SharedMatch(
        ("Parkir motor", "Wi-Fi bersama")
    )


def test_a_recorded_and_an_unrecorded_facility_together_use_the_earlier_flow() -> None:
    assert match_shared_facility("ada parkir motor dan parkir mobil?", profile("Parkir motor")) is None


@pytest.mark.parametrize(
    "message",
    [
        "kamar A-01 ada parkir?",  # a room code (R24 keeps its status)
        "ada parkir dan AC?",  # an AC condition
        "parkir kamar mandi dalam",  # a bathroom condition
        "parkir bayar berapa?",  # a cost
        "budget 800rb ada parkir?",  # a budget
        "parkiran luas ga?",  # "parkiran" is not "parkir" (R19.1 has no loose matching)
        "boleh parkir mobil tamu?",  # another word
        "ada kipas angin?",  # no shared facility at all
        "halo",
        "",
    ],
)
def test_other_words_send_the_message_back_to_the_earlier_flow(message: str) -> None:
    assert match_shared_facility(message, profile("Parkir motor", "Wi-Fi bersama")) is None


def test_no_profile_or_no_shared_facility_uses_the_earlier_flow() -> None:
    assert match_shared_facility("ada parkir?", None) is None
    assert match_shared_facility("ada parkir?", profile()) is None


def test_a_custom_label_maps_by_its_first_words() -> None:
    assert match_shared_facility("ada area jemuran?", profile("Area jemuran")) == SharedMatch(("Area jemuran",))
    assert match_shared_facility("ada area?", profile("Area jemuran")) == SharedMatch(("Area jemuran",))


# --- the reply (R11.1, CR17) ---------------------------------------------------------------------


def test_the_reply_is_the_owners_sentence() -> None:
    assert shared_facility_reply(SharedMatch(("Parkir motor",))) == PARKING_REPLY
    assert (
        shared_facility_reply(SharedMatch(("Parkir motor", "Wi-Fi bersama")))
        == "Parkir motor dan Wi-Fi bersama tersedia sebagai fasilitas bersama untuk semua penghuni."
    )
    assert (
        shared_facility_reply(SharedMatch(("Parkir motor", "Parkir mobil", "Ruang jemur")))
        == "Parkir motor, parkir mobil dan ruang jemur tersedia sebagai fasilitas bersama untuk semua penghuni."
    )


def test_labels_that_are_not_for_every_tenant_keep_their_own_sentence() -> None:
    assert shared_facility_reply(SharedMatch(("CCTV",))) == "Kost ini dipasang CCTV."
    assert (
        shared_facility_reply(SharedMatch(("Parkir motor", "Kunci gerbang untuk penghuni")))
        == f"{PARKING_REPLY} Semua penghuni kost ini mendapat kunci gerbang."
    )


# --- POST /chat (R11.1, R11.3, R11.5) -------------------------------------------------------------


def test_the_endpoint_answers_without_gemini_or_embedding() -> None:
    client, gemini, embedder = build_client(classifier=FixedClassifier("facilities"))
    before = len(embedder.calls)
    body = client.post("/chat", json=full_payload("kamar mana yang ada parkir")).json()
    assert body["reply"] == PARKING_REPLY
    assert body["reply_type"] == "answer"
    assert body["fallback_reason"] is None
    assert body["generated_by"] == "static_faq"
    assert body["answer_path"] == "fallback"
    assert body["room_codes"] == []
    assert body["intent"] == "facilities"
    assert gemini.calls == []
    assert len(embedder.calls) == before
    # The suggestions never offer the parking pill just answered.
    assert all("parkir" not in text.casefold() for text in body["suggestions"])


def test_the_endpoint_gives_no_data_for_an_unrecorded_facility_then_a_handoff() -> None:
    client, gemini, _ = build_client(classifier=FixedClassifier("facilities"))
    first = client.post("/chat", json=full_payload("ada parkir mobil?")).json()
    assert first["reply_type"] == "no_data"
    assert first["fallback_reason"] == "no_data"
    assert first["answer_path"] == "fallback"
    assert first["room_codes"] == []
    history = [
        {"role": "user", "content": "ada parkir mobil?"},
        {"role": "assistant", "content": first["reply"]},
    ]
    second = client.post("/chat", json=full_payload("ada cctv?", history=history)).json()
    assert second["reply_type"] == "handoff"
    assert second["reply"] == chat_faq.HANDOFF_STREAK_REPLY
    assert gemini.calls == []


def test_a_room_code_question_still_reaches_gemini() -> None:
    client, gemini, _ = build_client(classifier=FixedClassifier("facilities"))
    code = sample_rooms()[0]["code"]
    client.post("/chat", json=full_payload(f"kamar {code} ada parkir?"))
    assert len(gemini.calls) == 1


def test_without_a_profile_the_earlier_flow_runs() -> None:
    client, gemini, _ = build_client(classifier=FixedClassifier("facilities"))
    client.post("/chat", json=chat_payload("ada parkir?", faq=sample_faq()))
    assert len(gemini.calls) <= 1
    body = client.post("/chat", json=chat_payload("ada parkir?", faq=sample_faq(), profile=profile_payload("Wi-Fi bersama"))).json()
    assert body["reply"] != PARKING_REPLY
