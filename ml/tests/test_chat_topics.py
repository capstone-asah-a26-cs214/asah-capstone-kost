"""chatbot-conversation R20 and R21 (contract 0.17, owner decision 4 December 2026): a general
rules question is answered from every rules FAQ entry, and a question about staying the night
gets the FAQ entries on guests and on sharing a room."""

from __future__ import annotations

from typing import Any

import pytest

from app.services import chat_faq
from app.services.chat_prompts import (
    RETRIEVAL_SYSTEM_INSTRUCTION,
    RULES_SYSTEM_INSTRUCTION,
    STAY_OVER_SYSTEM_INSTRUCTION,
)
from app.services.chat_topics import is_general_rules_question, mentions_stay_over
from tests.support.fakes import FakeEmbedder, FakeGemini
from tests.test_chat_endpoint import FixedClassifier, build_client, chat_payload, sent_context

RULES_FAQ: list[dict[str, str]] = [
    {"topic": "jenis_kost", "question": "Kost ini untuk putra atau putri?", "answer": "Kost putra."},
    {"topic": "sekamar_berdua", "question": "Boleh tinggal berdua sekamar?", "answer": "Boleh, tanpa syarat khusus."},
    {"topic": "jam_malam", "question": "Apakah ada jam malam?", "answer": "Tidak ada jam malam."},
    {"topic": "tamu", "question": "Apakah tamu boleh masuk kamar?", "answer": "Tamu perempuan tidak boleh masuk kamar."},
    {"topic": "merokok", "question": "Boleh merokok di kamar?", "answer": "Boleh, asal jendela dibuka."},
    {"topic": "hewan", "question": "Boleh bawa hewan?", "answer": "Boleh, kecuali anjing."},
    {"topic": "pembayaran", "question": "Bayarnya kapan?", "answer": "Setiap awal bulan."},
]
RULE_TOPIC_QUESTIONS = {entry["question"] for entry in RULES_FAQ if entry["topic"] != "pembayaran"}


@pytest.mark.parametrize(
    "message",
    ["kost bebas ga?", "Kostnya bebas nggak kak?", "aturannya apa aja?", "ketat ga?", "ada larangan apa?", "peraturan kost gimana?"],
)
def test_general_rules_questions_are_recognised(message: str) -> None:
    assert is_general_rules_question(message)


@pytest.mark.parametrize(
    "message",
    [
        "kos ini bebas asap rokok atau gimana?",
        "bebas banjir ga?",
        "aturan jam malam gimana?",
        "aturan tamu apa?",
        "boleh bawa kucing?",
        "harga kamar berapa?",
        "teman bisa menginap?",
    ],
)
def test_other_questions_are_not_general_rules_questions(message: str) -> None:
    assert not is_general_rules_question(message)


@pytest.mark.parametrize("message", ["teman bisa menginap?", "boleh nginep?", "temen nginap semalam", "boleh bermalam?"])
def test_stay_over_phrases(message: str) -> None:
    assert mentions_stay_over(message)


def test_stay_over_is_whole_words_only() -> None:
    assert not mentions_stay_over("penginapan lain di dekat sini?")


def client(gemini: FakeGemini, **kwargs: Any) -> tuple[Any, FakeGemini, FakeEmbedder]:
    return build_client(classifier=FixedClassifier("house_rules", confidence=0.9), gemini=gemini, **kwargs)


def test_rules_question_gets_every_rules_entry_without_embedding(capsys: pytest.CaptureFixture[str]) -> None:
    test_client, fake, embedder = client(FakeGemini(reply="Tidak ada jam malam, tamu perempuan tidak boleh masuk kamar."))
    body = test_client.post("/chat", json=chat_payload("kost bebas ga?", faq=RULES_FAQ)).json()
    assert body["reply_type"] == "answer"
    assert body["answer_path"] == "retrieval"
    assert embedder.calls == []
    context = sent_context(fake.calls[0])
    assert context["ringkasan_aturan"] is True
    assert {entry["question"] for entry in context["faq"]} == RULE_TOPIC_QUESTIONS
    assert fake.system_instructions[0] == RULES_SYSTEM_INSTRUCTION
    out = capsys.readouterr().out
    assert "topic_set=rules" in out
    assert "embedding_failure=-" in out
    assert "bebas" not in out


def test_rules_question_without_a_kost_type_entry_takes_it_from_the_profile() -> None:
    faq = [entry for entry in RULES_FAQ if entry["topic"] != "jenis_kost"]
    test_client, fake, _ = client(FakeGemini(reply="Kost putra, tidak ada jam malam."))
    test_client.post("/chat", json=chat_payload("aturannya apa aja?", faq=faq, profile={"gender": "putra"}))
    context = sent_context(fake.calls[0])
    assert context["profile"]["jenis_kost"].startswith("kost putra")


def test_rules_question_without_rules_entries_goes_to_retrieval(capsys: pytest.CaptureFixture[str]) -> None:
    faq = [entry for entry in RULES_FAQ if entry["topic"] == "pembayaran"]
    test_client, fake, _ = client(FakeGemini(reply="x", answerable="none"))
    test_client.post("/chat", json=chat_payload("aturannya apa aja?", faq=faq))
    assert "topic_set=rules" not in capsys.readouterr().out
    assert all(instruction != RULES_SYSTEM_INSTRUCTION for instruction in fake.system_instructions)


def test_specific_rules_question_is_not_summarized() -> None:
    test_client, fake, _ = client(FakeGemini(reply="Tidak ada jam malam, kak."))
    test_client.post("/chat", json=chat_payload("aturan jam malam gimana?", faq=RULES_FAQ))
    assert fake.system_instructions[0] == RETRIEVAL_SYSTEM_INSTRUCTION
    assert "ringkasan_aturan" not in sent_context(fake.calls[0])
    assert "topik_menginap" not in sent_context(fake.calls[0])


STAY_REPLY = "Tamu perempuan tidak boleh masuk kamar dan tinggal berdua boleh. Soal menginap, infonya belum ada di data katalog."


def stay_over_context(fake: FakeGemini) -> set[str]:
    return {entry["question"] for entry in sent_context(fake.calls[0])["faq"]}


def test_stay_over_question_gets_guests_and_sharing_entries(capsys: pytest.CaptureFixture[str]) -> None:
    test_client, fake, _ = client(FakeGemini(reply=STAY_REPLY, answerable="partial"))
    body = test_client.post("/chat", json=chat_payload("teman bisa menginap?", faq=RULES_FAQ)).json()
    assert body["reply_type"] == "answer"
    assert body["partial"] is True
    assert {"Apakah tamu boleh masuk kamar?", "Boleh tinggal berdua sekamar?"} <= stay_over_context(fake)
    assert sent_context(fake.calls[0])["topik_menginap"] is True
    assert fake.system_instructions[0] == STAY_OVER_SYSTEM_INSTRUCTION
    assert "topic_set=stay_over" in capsys.readouterr().out


def test_stay_over_entries_answer_when_the_embedding_fails() -> None:
    test_client, fake, _ = client(
        FakeGemini(reply=STAY_REPLY, answerable="partial"), embedder=FakeEmbedder(fail_mode="provider_error")
    )
    body = test_client.post("/chat", json=chat_payload("teman bisa menginap?", faq=RULES_FAQ)).json()
    assert body["reply_type"] == "answer"
    assert stay_over_context(fake) == {"Apakah tamu boleh masuk kamar?", "Boleh tinggal berdua sekamar?"}


def test_stay_over_partial_reply_layout_with_guests_and_sharing_context() -> None:
    """R23 with the stay-over case: the related rules first, then the missing part, then the offer,
    then one closing question; Gemini's own closing question is dropped."""
    gemini_reply = (
        "Tamu laki-laki boleh masuk kamar, tamu perempuan tidak. Tinggal sekamar berdua boleh, tanpa syarat khusus. "
        "Aturan tentang teman yang menginap belum ada infonya di data katalog. Ada lagi yang ingin ditanyakan, kak?"
    )
    test_client, fake, _ = client(FakeGemini(reply=gemini_reply, answerable="partial"))
    body = test_client.post("/chat", json=chat_payload("teman bisa menginap?", faq=RULES_FAQ)).json()
    assert body["reply_type"] == "answer" and body["partial"] is True
    assert {"Apakah tamu boleh masuk kamar?", "Boleh tinggal berdua sekamar?"} <= stay_over_context(fake)
    reply = body["reply"]
    assert reply == (
        "Tamu laki-laki boleh masuk kamar, tamu perempuan tidak. Tinggal sekamar berdua boleh, tanpa syarat khusus. "
        f"Aturan tentang teman yang menginap belum ada infonya di data katalog. {chat_faq.PARTIAL_OFFER} "
        f"{chat_faq.PARTIAL_CLOSING}"
    )
    assert reply.index("Tamu") < reply.index("sekamar berdua") < reply.index("belum ada infonya")
    assert reply.index("belum ada infonya") < reply.index(chat_faq.PARTIAL_OFFER) < reply.index(chat_faq.PARTIAL_CLOSING)
    assert reply.count("?") == 1 and reply.endswith("?")


def test_stay_over_rules_require_the_related_rules_first() -> None:
    """R23.1: the instruction asks for the guest and sharing rules before the missing part."""
    assert "WAJIB sebutkan lebih dulu semua aturan itu" in STAY_OVER_SYSTEM_INSTRUCTION
    assert "baru setelah itu sebutkan bagian yang belum ada infonya" in STAY_OVER_SYSTEM_INSTRUCTION


def test_stay_over_entries_answer_when_retrieval_is_off() -> None:
    test_client, fake, _ = client(FakeGemini(reply=STAY_REPLY, answerable="partial"), use_embedder=False)
    body = test_client.post("/chat", json=chat_payload("teman bisa menginap?", faq=RULES_FAQ)).json()
    assert body["reply_type"] == "answer"
    assert body["partial"] is True
    assert stay_over_context(fake) == {"Apakah tamu boleh masuk kamar?", "Boleh tinggal berdua sekamar?"}
