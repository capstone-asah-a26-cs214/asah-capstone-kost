"""chatbot-conversation R18 (contract 0.16): the judge answers "full", "partial", or "none"; a
partial answer is an "answer" with partial true and a fixed WhatsApp offer, and never counts
toward the handoff after repeated no_data replies."""

from __future__ import annotations

from typing import Any

import pytest
from pydantic import ValidationError

from app.schemas.chat import ChatResponse
from app.services import chat_faq
from app.services.chat_conversation import assistant_reply_kind
from app.services.chat_prompts import REPLY_SCHEMA, RETRIEVAL_JSON_RULES
from tests.support.fakes import FakeGemini
from tests.test_chat_conversation import full_payload
from tests.test_chat_endpoint import FixedClassifier, build_client

PARTIAL_REPLY = "Boleh kak, hewan peliharaan diperbolehkan kecuali anjing. Soal biaya tambahannya, infonya belum ada di data katalog."
# Shares words with the sample FAQ entry on pets, so the offline embedder retrieves it.
QUESTION = "boleh membawa hewan peliharaan? ada biaya tambahan?"


def judged(answerable: Any, reply: str = PARTIAL_REPLY) -> tuple[Any, FakeGemini]:
    client, fake, _ = build_client(
        classifier=FixedClassifier("house_rules", confidence=0.9),
        gemini=FakeGemini(reply=reply, answerable=answerable),
    )
    return client, fake


def test_schema_and_rules_name_three_verdicts() -> None:
    assert REPLY_SCHEMA["properties"]["answerable"] == {"type": "STRING", "enum": ["full", "partial", "none"]}
    for verdict in ("full", "partial", "none"):
        assert f'"answerable": "{verdict}"' in RETRIEVAL_JSON_RULES


def test_partial_is_an_answer_with_the_offer(capsys: pytest.CaptureFixture[str]) -> None:
    client, fake = judged("partial")
    body = client.post("/chat", json=full_payload(QUESTION)).json()
    assert body["reply_type"] == "answer"
    assert body["partial"] is True
    assert body["fallback_reason"] is None
    assert body["reply"] == f"{PARTIAL_REPLY} {chat_faq.PARTIAL_OFFER}"
    assert len(fake.calls) == 1
    out = capsys.readouterr().out
    assert "judge=partial" in out and "partial=yes" in out
    assert "peliharaan" not in out and "biaya tambahan" not in out


def test_full_is_an_answer_without_the_offer() -> None:
    client, _ = judged("full", reply="Boleh kak, kecuali anjing.")
    body = client.post("/chat", json=full_payload("boleh membawa hewan peliharaan?")).json()
    assert body["reply_type"] == "answer"
    assert body["partial"] is False
    assert chat_faq.PARTIAL_OFFER not in body["reply"]


def test_none_stays_no_data(capsys: pytest.CaptureFixture[str]) -> None:
    client, _ = judged("none")
    body = client.post("/chat", json=full_payload(QUESTION)).json()
    assert body["reply_type"] == "no_data"
    assert body["partial"] is False
    assert "judge=not_answerable" in capsys.readouterr().out


def test_partial_with_an_empty_reply_is_invalid(capsys: pytest.CaptureFixture[str]) -> None:
    client, _ = judged("partial", reply="   ")
    body = client.post("/chat", json=full_payload(QUESTION)).json()
    assert body["reply_type"] == "no_data"
    assert "judge=invalid" in capsys.readouterr().out


def test_partial_reply_still_passes_the_output_guards() -> None:
    client, _ = judged("partial", reply="Boleh kak. Soal biayanya akan segera kami proses dengan pengelola.")
    body = client.post("/chat", json=full_payload(QUESTION)).json()
    assert body["reply_type"] != "answer"
    assert body["partial"] is False


def test_partial_reply_in_the_history_is_an_answer_not_no_data() -> None:
    """R18.3: a partial answer never counts toward the handoff after repeated no_data replies."""
    assert assistant_reply_kind(f"{PARTIAL_REPLY} {chat_faq.PARTIAL_OFFER}") != "no_data"
    client, fake = judged("partial")
    history = [
        {"role": "user", "content": "boleh bawa kucing?"},
        {"role": "assistant", "content": f"{PARTIAL_REPLY} {chat_faq.PARTIAL_OFFER}"},
        {"role": "user", "content": "kalau anjing?"},
        {"role": "assistant", "content": f"{PARTIAL_REPLY} {chat_faq.PARTIAL_OFFER}"},
    ]
    body = client.post("/chat", json=full_payload(QUESTION, history=history)).json()
    assert body["reply_type"] == "answer"
    assert len(fake.calls) == 1


def test_partial_is_only_valid_on_an_answer() -> None:
    base: dict[str, Any] = {
        "reply": "Halo kak.",
        "fallback_reason": None,
        "intent": "unknown",
        "confidence": None,
        "is_confident": False,
        "room_codes": [],
        "generated_by": "static_faq",
        "model": None,
    }
    assert ChatResponse(**base, reply_type="answer", partial=True).partial is True
    with pytest.raises(ValidationError):
        ChatResponse(**base, reply_type="greeting", partial=True)
    assert ChatResponse(**base, reply_type="greeting").partial is False
