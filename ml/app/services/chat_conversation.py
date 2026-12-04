"""Small talk, handoff requests, consecutive failures, and follow-up questions (spec chatbot-conversation).

All lists below were written from principles (time-of-day greetings, salam, thanks, short
acknowledgements, questions about the bot itself, follow-up markers), before any test set was
run, and must not be tuned to evaluation results.
"""

from __future__ import annotations

import re
from typing import Literal

from app.schemas.chat import ChatHistoryEntry
from app.services.chat_faq import (
    GREETING_LEAD,
    NO_DATA_LEAD,
    OUT_OF_SCOPE_LEAD,
    PILL_NO_DATA_LEAD,
    SMALLTALK_ACK_LEAD,
    SMALLTALK_IDENTITY_LEAD,
    THANKS_LEAD,
)

SmallTalkKind = Literal["greeting", "thanks", "smalltalk"]

_NON_WORD = re.compile(r"[^\w\s]+", re.UNICODE)
_SPACES = re.compile(r"\s+")

# Ways of addressing someone; they carry no request on their own.
_ADDRESS_TOKENS = frozenset(
    {"kak", "ka", "kk", "kakak", "min", "mimin", "admin", "bu", "ibu", "pak", "bapak", "mas", "mbak", "mba",
     "gan", "sis", "sist", "bro", "dek"}
)
# Particles and softeners that may accompany small talk.
_PARTICLE_TOKENS = frozenset(
    {"ya", "yaa", "yaaa", "yah", "nih", "dong", "deh", "sih", "lah", "loh", "aja", "banget", "banyak",
     "sekali", "juga", "semua", "semuanya", "all", "nya", "yang", "sudah", "udah", "infonya", "jawabannya"}
)
_GREETING_TOKENS = frozenset(
    {"halo", "hallo", "haloo", "halooo", "hello", "helo", "hai", "haii", "hay", "hi", "hii", "hey", "hei",
     "pagi", "siang", "sore", "malam", "malem", "selamat", "met", "good", "morning", "afternoon", "evening",
     "assalamualaikum", "asalamualaikum", "assalamualaikom", "salam", "wr", "wb", "warahmatullahi",
     "wabarakatuh", "permisi", "punten", "misi", "p", "ping", "sugeng", "enjing", "sonten", "dalu"}
)
_THANKS_CORE_TOKENS = frozenset(
    {"makasih", "makasi", "makasii", "makasihh", "mksh", "terimakasih", "trimakasih", "trims", "thanks",
     "thank", "thx", "tq", "ty", "tengkyu", "suwun", "nuwun", "nuhun", "kasih"}
)
_THANKS_EXTRA_TOKENS = frozenset({"terima", "matur", "hatur", "you", "u", "infonya", "bantuannya"})
_ACK_TOKENS = frozenset(
    {"ok", "oke", "okay", "okey", "okeh", "oce", "okee", "sip", "sipp", "siap", "baik", "baiklah", "mantap",
     "mantab", "mantul", "noted", "paham", "oh", "ohh", "oo", "gitu", "begitu", "iya", "iyaa", "yaudah",
     "yasudah", "wkwk", "wkwkwk", "haha", "hehe", "hihi", "jelas", "mengerti", "ngerti", "good", "nice"}
)
# Questions about the bot itself. An anchor must be present for the identity reply.
_IDENTITY_ANCHORS = frozenset({"siapa", "bot", "robot", "manusia", "kabar"})
_IDENTITY_TOKENS = frozenset(
    {"siapa", "kamu", "ini", "bot", "robot", "manusia", "atau", "apa", "kabar", "kah", "beneran", "asli"}
)

_MAX_SMALL_TALK_TOKENS = 8

# Shared with chat_location (R14.8), which drops these filler tokens before its patterns.
ADDRESS_TOKENS = _ADDRESS_TOKENS
PARTICLE_TOKENS = _PARTICLE_TOKENS


def _tokens(text: str) -> list[str]:
    cleaned = _NON_WORD.sub(" ", text.casefold().replace("'", "").replace("’", ""))
    return [token for token in _SPACES.split(cleaned.strip()) if token]


def detect_small_talk(message: str) -> SmallTalkKind | None:
    """Greeting, thanks, or other small talk when the whole message is only that (R2.1, R2.3)."""
    tokens = _tokens(message)
    if not tokens or len(tokens) > _MAX_SMALL_TALK_TOKENS:
        return None
    content = [token for token in tokens if token not in _ADDRESS_TOKENS and token not in _PARTICLE_TOKENS]
    if not content:
        # Only a way of addressing someone ("kak?", "min"): a summon, answered as a greeting.
        return "greeting" if any(token in _ADDRESS_TOKENS for token in tokens) else None
    vocabulary = _GREETING_TOKENS | _THANKS_CORE_TOKENS | _THANKS_EXTRA_TOKENS | _ACK_TOKENS | _IDENTITY_TOKENS
    if any(token not in vocabulary for token in content):
        return None
    if any(token in _THANKS_CORE_TOKENS for token in content):
        return "thanks"
    if any(token in _GREETING_TOKENS for token in content) and not any(
        token in _IDENTITY_ANCHORS for token in content
    ):
        return "greeting"
    if any(token in _IDENTITY_ANCHORS for token in content) or any(token in _ACK_TOKENS for token in content):
        return "smalltalk"
    return None


def is_identity_question(message: str) -> bool:
    return any(token in _IDENTITY_ANCHORS for token in _tokens(message))


# R3.1: asking to talk with the manager. A closed list: a contact verb, then a person who runs the kost.
_HANDOFF_REQUEST_PATTERN = re.compile(
    r"\b(?:bicara|berbicara|ngobrol|ngomong|hubungi|menghubungi|dihubungi|kontak|contact|chat|telepon|telpon|"
    r"telfon|call|nomor|nomer|no\.?|wa|whatsapp|minta|sambungkan|sambungin|hubungkan|tanya\s+langsung)\b"
    r".{0,30}\b(?:pengelola|admin|pemilik|owner|ibu\s+kost|ibu\s+kos|bu\s+kost|bu\s+kos|pak\s+kost|"
    r"penjaga\s+kost|orangnya|manusia|cs|customer\s+service|operator)\b",
    re.I,
)


def is_handoff_request(message: str) -> bool:
    return bool(_HANDOFF_REQUEST_PATTERN.search(message))


AssistantReplyKind = Literal["no_data", "pill_no_data", "out_of_scope", "greeting", "thanks", "smalltalk", "other"]

_LEADS: tuple[tuple[str, AssistantReplyKind], ...] = (
    (NO_DATA_LEAD, "no_data"),
    (PILL_NO_DATA_LEAD, "pill_no_data"),
    (OUT_OF_SCOPE_LEAD, "out_of_scope"),
    (GREETING_LEAD, "greeting"),
    (THANKS_LEAD, "thanks"),
    (SMALLTALK_ACK_LEAD, "smalltalk"),
    (SMALLTALK_IDENTITY_LEAD, "smalltalk"),
)
# R3.3 (round 2): kinds the count walks past. "other" is answer, clarify, handoff, or fallback,
# which stop the count.
_SKIPPED_KINDS = frozenset({"pill_no_data", "out_of_scope", "greeting", "thanks", "smalltalk"})


def assistant_reply_kind(text: str) -> AssistantReplyKind:
    """The kind of an assistant reply in the history, read from its fixed lead sentence."""
    stripped = text.lstrip()
    for lead, kind in _LEADS:
        if stripped.startswith(lead):
            return kind
    return "other"


def no_data_streak(history: list[ChatHistoryEntry]) -> bool:
    """True when an earlier no_data is found walking back past out_of_scope and small talk (R3.3)."""
    for entry in reversed(history):
        if entry.role != "assistant":
            continue
        kind = assistant_reply_kind(entry.content)
        if kind == "no_data":
            return True
        if kind not in _SKIPPED_KINDS:
            return False
    return False


# R5.4: a short message that starts with one of these is read as a follow-up question.
_FOLLOW_UP_MARKERS = frozenset(
    {"yang", "yg", "kalau", "kalo", "klo", "kl", "terus", "trus", "trs", "lalu", "gimana", "bagaimana",
     "dan", "sama", "buat", "untuk"}
)
_MAX_FOLLOW_UP_TOKENS = 4


def is_follow_up(message: str) -> bool:
    tokens = _tokens(message)
    return 0 < len(tokens) <= _MAX_FOLLOW_UP_TOKENS and tokens[0] in _FOLLOW_UP_MARKERS


def retrieval_query(message: str, previous_questions: list[str]) -> tuple[str, bool]:
    """The text to embed, and whether the message was read as a follow-up (R5.4)."""
    if previous_questions and is_follow_up(message):
        return f"{previous_questions[-1]} {message}", True
    return message, False
