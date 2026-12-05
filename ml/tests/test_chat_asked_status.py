"""chatbot-conversation R24 (contract 0.19, owner decision 4 December 2026): a room asked about by
code is always answered with its status. When Gemini leaves the status out, kost-ml adds one fixed
sentence before the closing question instead of replacing the reply with a fallback.

The rooms are synthetic (code prefixes SIM-*), not data of the business.
"""

from __future__ import annotations

from typing import Any

import pytest

from app.schemas.chat import ChatRoomFact
from app.services import chat_faq
from app.services.chat import ensure_asked_room_status, generate_chat_reply, prepare_chat_plan
from app.services.retrieval import RetrievalResult
from tests.support.fakes import FakeGemini
from tests.test_chat_available_only import PROFILE, classification, request, rooms
from tests.test_chat_endpoint import FixedClassifier, build_client, chat_payload
from tests.test_chat_topics import RULES_FAQ


def facts() -> list[ChatRoomFact]:
    return [ChatRoomFact(**item) for item in rooms()]


def post(reply: str, message: str, *, intent: str = "facilities", **kwargs: Any) -> dict[str, Any]:
    history = kwargs.pop("history", None)
    faq = kwargs.pop("faq", None)
    gemini = FakeGemini(reply=reply, answerable=kwargs.pop("answerable", True))
    client, _, _ = build_client(classifier=FixedClassifier(intent, confidence=0.9), gemini=gemini, **kwargs)
    payload = chat_payload(message, rooms=rooms(), profile=PROFILE, history=history, faq=faq)
    return client.post("/chat", json=payload).json()


# --- R24.2: one fixed sentence before the closing question, for each status -----------------


@pytest.mark.parametrize(
    ("code", "status"),
    [("SIM-B16", "tersedia"), ("SIM-A2", "terisi"), ("SIM-C9", "belum terkonfirmasi")],
)
def test_status_sentence_is_added_before_the_closing_question(
    code: str, status: str, capsys: pytest.CaptureFixture[str]
) -> None:
    body = post(f"Halo kak, kamar {code} memiliki kamar mandi dalam. Ada lagi yang ingin kakak tanyakan?", f"kamar {code} ada kamar mandi dalam?")
    assert body["reply_type"] == "answer"
    assert body["reply"] == (
        f"Halo kak, kamar {code} memiliki kamar mandi dalam. Status kamar {code}: {status}. "
        "Ada lagi yang ingin kakak tanyakan?"
    )
    assert body["room_codes"] == [code]
    out = capsys.readouterr().out
    assert "chat_status_added count=1" in out
    assert "output_guard_status" not in out
    assert "kamar mandi dalam" not in out.split("chat_status_added", 1)[1].split("\n", 1)[0]


def test_status_sentence_goes_at_the_end_without_a_closing_question() -> None:
    body = post("Kamar SIM-A2 punya shower, kak.", "kamar SIM-A2 ada shower?")
    assert body["reply"] == "Kamar SIM-A2 punya shower, kak. Status kamar SIM-A2: terisi."


@pytest.mark.parametrize(
    ("code", "reply"),
    [
        ("SIM-B16", "Kamar SIM-B16 masih tersedia dan punya kamar mandi dalam, kak. Mau tanya yang lain?"),
        ("SIM-A2", "Kamar SIM-A2 sedang terisi, kak. Mau tanya kamar lain?"),
        ("SIM-C9", "Status kamar SIM-C9 belum terkonfirmasi, kak."),
        ("SIM-A2", "Kamar SIM-A2 punya shower. Saat ini kamar tersebut terisi, kak."),
        ("SIM-B16", "Ukurannya belum tercatat, kak. Kamar ini masih tersedia."),
    ],
)
def test_a_stated_status_leaves_the_reply_unchanged(code: str, reply: str, capsys: pytest.CaptureFixture[str]) -> None:
    body = post(reply, f"kamar {code} gimana?")
    assert body["reply_type"] == "answer"
    assert body["reply"] == reply
    assert "chat_status_added" not in capsys.readouterr().out


def test_not_available_is_not_the_status_of_an_occupied_room() -> None:
    body = post("Kamar SIM-A2 tidak tersedia, kak.", "kamar SIM-A2 masih ada?")
    assert body["reply_type"] == "answer"
    assert body["reply"] == "Kamar SIM-A2 tidak tersedia, kak. Status kamar SIM-A2: terisi."


def test_negated_available_word_does_not_count() -> None:
    reply, added = ensure_asked_room_status("Kamar SIM-B16 belum tersedia.", facts(), ("SIM-B16",))
    assert added == ["SIM-B16"]
    assert reply == "Kamar SIM-B16 belum tersedia. Status kamar SIM-B16: tersedia."


def test_two_rooms_asked_only_the_one_without_a_status_gets_a_sentence() -> None:
    body = post(
        "Kamar SIM-B16 masih tersedia. Kamar SIM-A2 punya shower. Ada lagi, kak?",
        "kamar SIM-B16 sama SIM-A2 gimana?",
    )
    assert body["reply_type"] == "answer"
    assert body["reply"] == "Kamar SIM-B16 masih tersedia. Kamar SIM-A2 punya shower. Status kamar SIM-A2: terisi. Ada lagi, kak?"


def test_status_word_of_another_room_does_not_count() -> None:
    reply, added = ensure_asked_room_status(
        "Kamar SIM-B16 ukurannya 3 x 2 m. Kamar SIM-A2 sedang terisi.", facts(), ("SIM-B16",)
    )
    assert added == ["SIM-B16"]
    assert reply.endswith("Status kamar SIM-B16: tersedia.")


def test_no_room_asked_leaves_the_reply_unchanged(capsys: pytest.CaptureFixture[str]) -> None:
    body = post("Kamar mandi dalam ada di SIM-B16, kak.", "kamar mana yang ada kamar mandi dalam?")
    assert body["reply_type"] == "answer"
    assert body["reply"] == "Kamar mandi dalam ada di SIM-B16, kak."
    assert "chat_status_added" not in capsys.readouterr().out


def test_an_unavailable_room_not_asked_about_is_still_a_fallback(capsys: pytest.CaptureFixture[str]) -> None:
    body = post("Kamar SIM-B16 tersedia, SIM-A3 juga ada kamar mandi dalam.", "kamar SIM-B16 masih ada?")
    assert body["reply_type"] == "fallback"
    assert "Chat fallback (output_guard_status)" in capsys.readouterr().out


# --- R24.3: partial answer ---------------------------------------------------------------------


def test_partial_answer_puts_the_status_before_the_offer() -> None:
    body = post(
        "Kamar SIM-B16 memiliki kamar mandi dalam. Info ukuran kamar belum ada. Mau tanya yang lain?",
        "kamar SIM-B16 kamar mandinya dalam dan ukurannya berapa?",
        answerable="partial",
    )
    assert body["reply_type"] == "answer"
    assert body["partial"] is True
    assert body["reply"] == (
        "Kamar SIM-B16 memiliki kamar mandi dalam. Info ukuran kamar belum ada. Status kamar SIM-B16: tersedia. "
        f"{chat_faq.PARTIAL_OFFER} {chat_faq.PARTIAL_CLOSING}"
    )
    assert body["reply"].count("?") == 1


# --- R24.1: every Gemini path ------------------------------------------------------------------


def test_follow_up_question_states_the_status_of_the_room_asked_before() -> None:
    history = [
        {"role": "user", "content": "kamar SIM-A2 masih ada?"},
        {"role": "assistant", "content": "Kamar SIM-A2 sedang terisi, kak."},
    ]
    # Whether a message is a follow-up is decided by the route (R5.4); here it is given.
    req = request("harganya berapa?", history)
    plan = prepare_chat_plan(req, classification(), RetrievalResult([], top_score=0.2), follow_up=True)
    assert plan.prompt is not None and plan.classification is not None
    assert plan.allowed_codes == ("SIM-A2",)
    response, reason, _ = generate_chat_reply(
        request=req,
        classification=plan.classification,
        prompt=plan.prompt,
        relevant_rooms=plan.relevant_rooms,
        gemini=FakeGemini(reply="Harganya Rp700.000 per bulan, kak."),
        model_name="fake",
        timeout_seconds=5.0,
        answer_path=plan.answer_path,
        context_rooms=plan.context_rooms,
        judged=plan.judged,
        allowed_codes=plan.allowed_codes,
    )
    assert reason is None
    assert response.reply_type == "answer"
    assert response.reply == "Harganya Rp700.000 per bulan, kak. Status kamar SIM-A2: terisi."


def test_rules_summary_path_states_the_status() -> None:
    body = post("Tidak ada jam malam, kak.", "kost bebas ga? kamar SIM-A2", intent="house_rules", faq=RULES_FAQ)
    assert body["answer_path"] == "retrieval"
    assert body["reply_type"] == "answer"
    assert body["reply"] == "Tidak ada jam malam, kak. Status kamar SIM-A2: terisi."


def test_keyword_path_states_the_status() -> None:
    body = post(
        "Tidak ada jam malam, kak.",
        "kamar SIM-C9 ada jam malam?",
        intent="house_rules",
        faq=RULES_FAQ,
        use_embedder=False,
    )
    assert body["answer_path"] == "keyword"
    assert body["reply_type"] == "answer"
    assert body["reply"] == "Tidak ada jam malam, kak. Status kamar SIM-C9: belum terkonfirmasi."


# --- chat_faq.insert_before_closing ------------------------------------------------------------


def test_insert_before_closing_keeps_every_closing_question_at_the_end() -> None:
    text = "Isi pertama. Isi kedua. Ada lagi? Mau tanya apa?"
    assert chat_faq.insert_before_closing(text, ["Status kamar X: tersedia."]) == (
        "Isi pertama. Isi kedua. Status kamar X: tersedia. Ada lagi? Mau tanya apa?"
    )
    assert chat_faq.insert_before_closing(text, []) == text
