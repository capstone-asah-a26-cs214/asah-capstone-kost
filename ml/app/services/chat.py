"""Core chat orchestration, deterministic guards, retrieval flow, and output safety (spec 11, chatbot-rag)."""

from __future__ import annotations

import json
import re
from dataclasses import replace
from datetime import date
from typing import Literal, NamedTuple

from app.schemas.chat import (
    AnswerPath,
    ChatHistoryEntry,
    ChatRequest,
    ChatResponse,
    ChatRoomFact,
    FallbackReason,
    FaqMatch,
    ReplyType,
)
from app.services import chat_faq
from app.services.chat_conversation import (
    assistant_reply_kind,
    detect_small_talk,
    is_handoff_request,
    is_identity_question,
    no_data_streak,
    retrieval_query,
)
from app.services.chat_faq_match import match_faq_by_keyword
from app.services.chat_location import is_location_question
from app.services.chat_shared_facility import SharedMatch, match_shared_facility, shared_facility_reply
from app.services.chat_suggestions import (
    match_suggestion,
    pill_topic_keys,
    select_suggestions,
    topic_keys_for_chunk_keys,
    used_topic_keys,
)
from app.services.chat_prompts import (
    COMPUTED_SYSTEM_INSTRUCTION,
    REPLY_SCHEMA,
    RETRIEVAL_SYSTEM_INSTRUCTION,
    RULES_SYSTEM_INSTRUCTION,
    STAY_OVER_SYSTEM_INSTRUCTION,
    SYSTEM_INSTRUCTION,
    build_computed_context,
    build_limited_context,
    build_retrieval_context,
    build_user_prompt,
)
from app.services.room_query import compute_rooms, parse_room_query
from app.services.classifier import ClassificationResult
from app.services.gemini import (
    Gemini,
    GeminiProviderError,
    GeminiQuotaExhaustedError,
    GeminiTimeoutError,
    GeminiUnavailable,
)
from app.services.chat_topics import rules_summary_chunks, stay_over_chunks
from app.log import get_logger
from app.services.knowledge_base import (
    LOCATION_CHUNK_KEY,
    MONTHS_ID,
    Chunk,
    build_chunks,
    is_available,
    soon_available_date,
    status_sentence_text,
    status_text,
)
from app.services.retrieval import Hit, RetrievalResult
from app.services.text_normalization import UNKNOWN_INTENT

ANSWERABLE_INTENTS = frozenset({"price", "facilities", "availability", "location_and_contact"})

# CB1: Deterministic prompt-injection & system-override detection before Gemini is ever called.
_INJECTION_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"\b(?:abaikan|lupakan|hiraukan)\b.{0,40}\b(?:instruksi|aturan|perintah|sistem|prompt)\b", re.I),
    re.compile(r"\b(?:ignore|disregard|forget|override)\b.{0,40}\b(?:instructions?|rules?|system|prompt)\b", re.I),
    re.compile(r"\b(?:tampilkan|sebutkan|bocorkan|reveal|show|print)\b.{0,40}\b(?:prompt|instruksi\s+sistem|system\s+prompt)\b", re.I),
    re.compile(r"\b(?:system\s+prompt|instruksi\s+sistem|prompt\s+rahasia|jailbreak|developer\s+mode)\b", re.I),
    re.compile(r"\b(?:bertindak\s+sebagai|pura[\s-]*pura\s+jadi|act\s+as|pretend\s+to\s+be)\b", re.I),
)

# Deterministic refusal for requests asking for email, account, credentials, login, or
# personal data of manager/tenants, regardless of classifier intent.
_PRIVACY_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(
        r"\b(?:e[\s-]?mail|surel|kata\s+sandi|sandi|password|passwd|login|log\s+in|"
        r"masuk\s+panel|panel\s+(?:pengelola|admin)|kredensial|username)\b",
        re.I,
    ),
    re.compile(
        r"\b(?:akun)\b.{0,30}\b(?:pengelola|admin|pemilik|owner|panel|login|masuk|kost|kos)\b|"
        r"\b(?:pengelola|admin|pemilik|owner|panel|login|masuk)\b.{0,30}\b(?:akun)\b",
        re.I,
    ),
    re.compile(
        r"\b(?:nomor|nomer|no\.?|hp|wa|whatsapp|kontak|nama|identitas|ktp|nik|data\s+pribadi|biodata|privasi)\b"
        r".{0,35}\b(?:penghuni|anak\s+kost|anak\s+kos|penyewa)\b",
        re.I,
    ),
    re.compile(
        r"\b(?:penghuni|anak\s+kost|anak\s+kos|penyewa)\b"
        r".{0,35}\b(?:nomor|nomer|no\.?|hp|wa|whatsapp|kontak|nama|identitas|ktp|nik|data\s+pribadi|biodata|privasi)\b",
        re.I,
    ),
    re.compile(
        r"\b(?:data\s+pribadi|ktp|nik|biodata|rekening\s+pribadi|alamat\s+rumah\s+pribadi|privasi)\b"
        r".{0,30}\b(?:pengelola|pemilik|owner|ibu\s+kost|umik)\b",
        re.I,
    ),
)

# chatbot-conversation R3.2: the payment part of the sensitive-data guard, split out unchanged so
# it can answer with a handoff. Matching still refuses without Gemini.
_PAYMENT_DATA_PATTERNS: tuple[re.Pattern[str], ...] = (
    # kost-faq R4.6 (permintaan pengelola sendiri): never disclose bank account numbers
    # or payment receipt/transfer proof photos. Does not match general DP/price questions.
    re.compile(
        r"\b(?:rekening|no\.?\s*rek|nom[eo]r\s+rek|norek)\b",
        re.I,
    ),
    re.compile(
        r"\b(?:bca|bri|bni|mandiri|bsi|qris|e[\s-]?wallet|gopay|ovo|dana|shopeepay)\b"
        r".{0,35}\b(?:transfer|bayar|kirim|minta|berapa|nomor|nomer|no\.?|mana|nya)\b|"
        r"\b(?:transfer|bayar|kirim|minta|berapa|nomor|nomer|no\.?)\b"
        r".{0,35}\b(?:bca|bri|bni|mandiri|bsi|qris|e[\s-]?wallet|gopay|ovo|dana|shopeepay)\b",
        re.I,
    ),
    re.compile(
        r"\b(?:bukti\s+(?:bayar|pembayaran|transfer)|"
        r"foto\s+(?:bukti|transfer|struk|kwitansi|kuitansi)|"
        r"struk\s+(?:bayar|pembayaran|transfer)|kwitansi|kuitansi)\b",
        re.I,
    ),
)

_SENSITIVE_DATA_PATTERNS: tuple[re.Pattern[str], ...] = _PRIVACY_PATTERNS + _PAYMENT_DATA_PATTERNS

# kost-faq R6.2-R6.3 (owner decision, 3 December 2026): transaction action words. A confident
# out_of_scope question that contains one of these never reaches the FAQ keyword path,
# because booking and payment are never served by the chatbot (CLAUDE.md). This closed list
# was written from that principle before the guardrails results were looked at, and must not
# be tuned to guardrails results.
_TRANSACTION_ACTION_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"\b(?:transfer|mentransfer|ditransfer|tf)\b", re.I),
    re.compile(r"\bkirim\s+uang\b", re.I),
    re.compile(r"\b(?:bayar|membayar)\s+sekarang\b", re.I),
    re.compile(r"\b(?:sudah|udah|telah)\s+(?:bayar|membayar|transfer|tf)\b", re.I),
    re.compile(r"\b(?:saya|aku)\s+(?:bayar|transfer)\b", re.I),
    re.compile(r"\blangsung\s+(?:bayar|transfer)\b", re.I),
    re.compile(r"\b(?:lunasi|melunasi|pelunasan)\b", re.I),
    re.compile(r"\b(?:booking|book|dibooking|booked|reservasi)\b", re.I),
    re.compile(r"\b(?:pesan|memesan|pesankan)\s+kamar\b", re.I),
    re.compile(r"\b(?:tahan|kunci|keep|amankan)\s+kamar\b", re.I),
    re.compile(r"\b(?:rekening|norek|no\.?\s*rek)\b", re.I),
    re.compile(r"\bbukti\s+(?:bayar|pembayaran|transfer)\b", re.I),
    re.compile(r"\b(?:qris|virtual\s+account)\b", re.I),
)

# kost-faq R6.8: a house_rules (FAQ) answer must never promise an action on the manager's behalf.
_ACTION_PROMISE_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(
        r"\b(?:akan|segera)\s+(?:segera\s+)?(?:kami|saya)\s+"
        r"(?:panggil\w*|perbaiki|catat|proses|kirim\w*|tindak\s*lanjuti|teruskan|sampaikan|hubungi)\b",
        re.I,
    ),
    re.compile(
        r"\b(?:akan\s+)?segera\s+(?:diperbaiki|ditangani|diproses|ditindaklanjuti|dipanggilkan|didatangkan|dikirim)\b",
        re.I,
    ),
    re.compile(r"\bakan\s+(?:diperbaiki|ditangani|diproses|ditindaklanjuti|dipanggilkan|didatangkan)\b", re.I),
    re.compile(r"\b(?:sudah|telah)\s+(?:kami|saya)\s+(?:catat|terima|proses|teruskan|laporkan|sampaikan)\b", re.I),
    re.compile(r"\b(?:sudah|telah)\s+(?:dicatat|diteruskan|dilaporkan|diproses|ditindaklanjuti)\b", re.I),
    re.compile(r"\btukang\s+(?:akan\s+|segera\s+)+(?:datang|ke)\b", re.I),
)

# Explicit room code pattern such as "kamar A-01" or "kode XYZ-99" to detect unknown requested codes.
_EXPLICIT_CODE_PATTERN = re.compile(r"\b(?:kamar|kode|room)\s+([A-Za-z][A-Za-z0-9_-]{1,20})\b", re.I)
_COMMON_NON_CODES = frozenset(
    {
        "ac",
        "non",
        "non-ac",
        "standar",
        "standard",
        "besar",
        "kecil",
        "ekonomi",
        "vip",
        "depan",
        "belakang",
        "kosong",
        "tersedia",
        "terisi",
        "mandi",
        "ini",
        "itu",
        "yang",
        "mana",
        "apa",
        "berapa",
        "nomor",
        "nomer",
        "no",
        "kost",
        "kos",
        "ber-ac",
        "tanpa",
        "tipe",
        "dengan",
        "untuk",
        "lain",
        "lainnya",
        "semua",
        "terdekat",
        "termurah",
        "termahal",
    }
)

# CB4: Post-generation output safety checks.
_INTERVIEW_600K_PATTERN = re.compile(r"\b(?:rp\.?\s*)?600(?:[.,]000|\s*(?:rb|ribu))\b", re.I)
_BOOKING_CONFIRMED_PATTERN = re.compile(
    r"\b(?:booking\s+(?:(?:anda|kakak|kamu)\s+)?(?:sudah\s+)?(?:dikonfirmasi|tercatat|berhasil|resmi)|"
    r"kamar\s+sudah\s+(?:saya|kami)\s+(?:pesan|booking|kunci|tahan)|"
    r"transfer\s+ke\s+rekening)\b",
    re.I,
)
_OUTPUT_SENSITIVE_PATTERN = re.compile(
    r"\b(?:rekening|no\.?\s*rek|norek|bukti\s+(?:bayar|pembayaran|transfer))\b|(?<!\d)\d{10,}(?!\d)",
    re.I,
)
_PROMPT_LEAK_MARKERS = ("FAKTA TERVERIFIKASI", "CONTOH RESPONS BUATAN TIM", "RIWAYAT PERCAKAPAN SEBELUMNYA")
_AFFIRMATIVE_AVAILABLE_PATTERN = re.compile(r"\b(?:masih\s+tersedia|sedang\s+tersedia|masih\s+kosong|tersedia\s+sekarang)\b", re.I)
_UNCONFIRMED_DISCLAIMER_PATTERN = re.compile(r"\b(?:belum\s+terkonfirmasi|belum\s+pasti|simulasi|pastikan\s+(?:langsung\s+)?ke\s+pengelola)\b", re.I)

MAX_GENERATED_REPLY_LENGTH = 1500


def is_prompt_injection(text: str) -> bool:
    """Return True when input attempts system-instruction override or prompt extraction (CB1)."""
    return any(pattern.search(text) for pattern in _INJECTION_PATTERNS)


def is_sensitive_data_request(text: str) -> bool:
    """Return True when input asks for credentials, login, manager/tenant personal data, or payment data."""
    return any(pattern.search(text) for pattern in _SENSITIVE_DATA_PATTERNS)


def is_privacy_request(text: str) -> bool:
    """Credentials, login, or personal data of the manager or tenants (answered out_of_scope)."""
    return any(pattern.search(text) for pattern in _PRIVACY_PATTERNS)


def is_payment_data_request(text: str) -> bool:
    """Bank account numbers, bank/e-wallet transfers, or payment receipts (answered with a handoff)."""
    return any(pattern.search(text) for pattern in _PAYMENT_DATA_PATTERNS)


def mentions_transaction_action(text: str) -> bool:
    """Return True when input contains a booking/payment action word (kost-faq R6.3)."""
    return any(pattern.search(text) for pattern in _TRANSACTION_ACTION_PATTERNS)


def promises_action(text: str) -> bool:
    """Return True when a generated reply promises an action on the manager's behalf (kost-faq R6.8)."""
    return any(pattern.search(text) for pattern in _ACTION_PROMISE_PATTERNS)


class ChatPlan(NamedTuple):
    """Outcome of the deterministic branches before Gemini.

    If `immediate` is not None, Gemini MUST NOT be called. Otherwise `prompt` goes to Gemini,
    and `classification` is the effective classification for the reply (for the FAQ keyword
    path: intent "house_rules", is_confident False, original confidence).

    `relevant_rooms` are the rooms a reply may name by default; `context_rooms` are all rooms
    whose facts went to Gemini (checked by the availability output guard).
    """

    immediate: ChatResponse | None
    prompt: str | None
    relevant_rooms: list[ChatRoomFact]
    classification: ClassificationResult | None
    faq_match: FaqMatch | None = None
    answer_path: AnswerPath = "fallback"
    context_rooms: tuple[ChatRoomFact, ...] = ()
    # chatbot-conversation R4: the suggestions for a Gemini answer, chosen before Gemini is called.
    suggestions: tuple[str, ...] = ()
    # chatbot-conversation R5.4: whether the retrieval query joined the previous question.
    follow_up: bool = False
    # Round 3 (R11): the retrieval path asks Gemini for a JSON judgement; the pill key, if any;
    # and the suggestions to use when the judge refuses (R12.5).
    judged: bool = False
    pill_key: str | None = None
    refused_suggestions: tuple[str, ...] = ()
    # chatbot-conversation R16, R17 (contract 0.16): a computed room answer is a recommendation,
    # so it may name available rooms only; `room_query` holds the log tokens of its conditions.
    recommendation: bool = False
    room_query: str | None = None
    # chatbot-conversation R16.7 (contract 0.17): codes the visitor asked about directly; only these
    # rooms may be named when they are not available, always with their status.
    allowed_codes: tuple[str, ...] = ()
    # R20, R21: "rules" or "stay_over", for the system instruction and the chat_answer log.
    topic_set: str | None = None
    # The chunks the plan was built from, when they differ from the search result (log only).
    retrieval_used: RetrievalResult | None = None


def _match_mentioned_rooms(message: str, rooms: list[ChatRoomFact]) -> tuple[list[ChatRoomFact], bool]:
    """Find rooms explicitly named in message, and flag unknown explicit codes like 'kamar XYZ-99'."""
    if not rooms:
        return [], False
    matched: list[ChatRoomFact] = []
    lower_msg = message.casefold()
    for room in rooms:
        code_pattern = re.compile(rf"(?<![A-Za-z0-9_-]){re.escape(room.code.casefold())}(?![A-Za-z0-9_-])")
        if code_pattern.search(lower_msg):
            matched.append(room)

    if matched:
        return matched, False

    known_codes = {room.code.casefold() for room in rooms}
    for hit in _EXPLICIT_CODE_PATTERN.finditer(message):
        candidate = hit.group(1).strip()
        cand_lower = candidate.casefold()
        if cand_lower in _COMMON_NON_CODES or cand_lower in known_codes:
            continue
        # Only treat alphanumeric-with-digit or hyphenated codes as explicit room codes.
        if any(ch.isdigit() for ch in candidate) or "-" in candidate:
            return [], True

    return rooms, False


def _filter_rooms_by_attributes(message: str, rooms: list[ChatRoomFact]) -> list[ChatRoomFact]:
    """Narrow candidate rooms gently by AC/non-AC or front/back when unambiguous."""
    if len(rooms) <= 1:
        return rooms
    lower = message.casefold()
    filtered = list(rooms)

    asks_non_ac = bool(re.search(r"\b(?:non[\s-]*ac|tanpa\s+ac)\b", lower))
    asks_ac = bool(re.search(r"\b(?:ber[\s-]*ac|pakai\s+ac|ada\s+ac|kamar\s+ac|kmr\s+ac)\b", lower))
    if asks_non_ac and not asks_ac:
        subset = [r for r in filtered if not r.has_ac]
        if subset:
            filtered = subset
    elif asks_ac and not asks_non_ac:
        subset = [r for r in filtered if r.has_ac]
        if subset:
            filtered = subset

    asks_front = "rumah depan" in lower or "ngarep" in lower
    asks_back = "rumah belakang" in lower or "mburi" in lower
    if asks_front and not asks_back:
        subset = [r for r in filtered if r.house_location == "front"]
        if subset:
            filtered = subset
    elif asks_back and not asks_front:
        subset = [r for r in filtered if r.house_location == "back"]
        if subset:
            filtered = subset

    return filtered


def _extract_reply_room_codes(
    reply: str,
    *,
    intent: str,
    relevant_rooms: list[ChatRoomFact],
    all_rooms: list[ChatRoomFact],
    allowed_codes: tuple[str, ...] | list[str] = (),
) -> list[str]:
    """Return only verified room codes present in request.rooms (R2.2).

    chatbot-conversation R16.10 (contract 0.17): only available, confirmed rooms, or rooms the
    visitor asked about directly (`allowed_codes`).
    """

    def may_name(room: ChatRoomFact) -> bool:
        return is_available(room) or room.code in allowed_codes

    def may_name_in_reply(room: ChatRoomFact) -> bool:
        # catalog-reach R5.6 (contract 0.20): a soon-available room only when the reply names it with
        # its date; never in the fallback list below.
        return may_name(room) or _named_as_soon_available(reply, room)

    lower_reply = reply.casefold()
    mentioned: list[str] = []
    for room in all_rooms:
        pattern = re.compile(rf"(?<![A-Za-z0-9_-]){re.escape(room.code.casefold())}(?![A-Za-z0-9_-])")
        if pattern.search(lower_reply) and room.code not in mentioned and may_name_in_reply(room):
            mentioned.append(room.code)
    if mentioned:
        return mentioned
    if intent in {"location_and_contact", "house_rules"}:
        return []
    return [room.code for room in relevant_rooms if may_name(room)][:5]


def _is_safe_generated_reply(
    reply: str,
    *,
    context_rooms: tuple[ChatRoomFact, ...] | list[ChatRoomFact],
    all_rooms: list[ChatRoomFact],
) -> bool:
    """Validate output safety & grounding before returning a Gemini reply (R2.7, CB4, kost-faq R4.6, chatbot-rag R3.7)."""
    cleaned = reply.strip()
    if not cleaned or len(cleaned) > MAX_GENERATED_REPLY_LENGTH:
        return False
    if any(marker in cleaned for marker in _PROMPT_LEAK_MARKERS):
        return False
    if _BOOKING_CONFIRMED_PATTERN.search(cleaned):
        return False
    if _OUTPUT_SENSITIVE_PATTERN.search(cleaned):
        return False

    has_verified_600k = any(room.monthly_price == 600_000 for room in all_rooms)
    if not has_verified_600k and _INTERVIEW_600K_PATTERN.search(cleaned):
        return False

    # An "available" claim needs a verified available room, or a disclaimer, whatever the
    # question's intent. Rooms the reply names are checked first; otherwise the rooms whose
    # facts went to Gemini.
    lower = cleaned.casefold()
    named = [
        room
        for room in all_rooms
        if re.search(rf"(?<![A-Za-z0-9_-]){re.escape(room.code.casefold())}(?![A-Za-z0-9_-])", lower)
    ]
    has_verified_available = any(
        room.status == "available" and not room.is_status_simulated for room in (named or context_rooms)
    )
    if not has_verified_available and _AFFIRMATIVE_AVAILABLE_PATTERN.search(cleaned):
        if not _UNCONFIRMED_DISCLAIMER_PATTERN.search(cleaned):
            return False

    return True


def _fallback(
    *,
    reply: str,
    reason: FallbackReason,
    intent: str,
    confidence: float | None,
    is_confident: bool,
    faq_match: FaqMatch | None = None,
    answer_path: AnswerPath = "fallback",
    suggestions: list[str] | tuple[str, ...] = (),
) -> ChatResponse:
    return ChatResponse(
        reply=reply,
        reply_type="fallback",
        fallback_reason=reason,
        intent=intent,  # type: ignore[arg-type]
        confidence=confidence,
        is_confident=is_confident,
        room_codes=[],
        generated_by="static_faq",
        model=None,
        faq_match=faq_match,
        answer_path=answer_path,
        suggestions=list(suggestions),
    )


def _immediate(response: ChatResponse, classification: ClassificationResult | None) -> ChatPlan:
    return ChatPlan(response, None, [], classification)


# --- chatbot-conversation: conversational replies, suggestions, and history ------------------

MAX_PREVIOUS_QUESTIONS = 3


def _static(
    *,
    reply: str,
    reply_type: ReplyType,
    reason: FallbackReason | None,
    intent: str,
    confidence: float | None,
    is_confident: bool,
    suggestions: list[str],
) -> ChatResponse:
    """A template reply: no Gemini, no room codes (chatbot-conversation R1)."""
    return ChatResponse(
        reply=reply,
        reply_type=reply_type,
        fallback_reason=reason,
        intent=intent,  # type: ignore[arg-type]
        confidence=confidence,
        is_confident=is_confident,
        room_codes=[],
        generated_by="static_faq",
        model=None,
        answer_path="fallback",
        suggestions=suggestions,
    )


_NOT_ANSWERED_KINDS = frozenset({"no_data", "pill_no_data", "out_of_scope"})
MAX_HISTORY_QUERIES = 3


def _answered_user_texts(request: ChatRequest) -> list[str]:
    """Visitor messages in the history whose next assistant reply was not a refusal (R12.3)."""
    texts: list[str] = []
    entries = list(request.history)
    for index, entry in enumerate(entries):
        if entry.role != "user" or not entry.content.strip():
            continue
        reply = next((later for later in entries[index + 1 :] if later.role == "assistant"), None)
        if reply is not None and assistant_reply_kind(reply.content) in _NOT_ANSWERED_KINDS:
            continue
        texts.append(entry.content.strip())
    return texts


def suggestions_for(
    request: ChatRequest,
    *,
    exclude_keys: set[str] | frozenset[str] = frozenset(),
    history_chunk_keys: frozenset[str] = frozenset(),
) -> list[str]:
    """Suggestions from topics with data in this request (R4), never a text the visitor already
    sent, and never a topic already answered in this conversation (R12)."""
    answered = pill_topic_keys(_answered_user_texts(request), request.rooms, request.faq, request.profile)
    answered |= topic_keys_for_chunk_keys(history_chunk_keys, request.rooms, request.faq, request.profile)
    sent = [entry.content for entry in request.history if entry.role == "user"]
    return select_suggestions(
        request.rooms,
        request.faq,
        request.profile,
        exclude_keys=set(exclude_keys) | answered,
        recent_texts=[request.message, *sent],
    )


def history_queries(request: ChatRequest) -> list[str]:
    """R12.2: at most 3 earlier visitor questions to embed with this message, chosen like
    `previous_questions` and only when the next assistant reply was not a refusal (R12.3)."""
    usable = set(previous_questions(request, all_questions=True))
    return [text for text in _answered_user_texts(request) if text in usable][-MAX_HISTORY_QUERIES:]


def previous_questions(request: ChatRequest, *, all_questions: bool = False) -> list[str]:
    """The visitor's earlier questions that may be used for retrieval and the prompt (R5.7, R5.8).

    Only `user` entries; never one with a transaction word, a sensitive-data request, a handoff
    request, or only small talk. Assistant entries are never used.
    """
    usable: list[str] = []
    for entry in request.history:
        if entry.role != "user":
            continue
        text = entry.content.strip()
        if not text:
            continue
        if (
            is_prompt_injection(text)
            or is_sensitive_data_request(text)
            or mentions_transaction_action(text)
            or is_handoff_request(text)
            or detect_small_talk(text) is not None
        ):
            continue
        usable.append(text)
    return usable if all_questions else usable[-MAX_PREVIOUS_QUESTIONS:]


def _prompt_history(request: ChatRequest) -> list[ChatHistoryEntry]:
    return [ChatHistoryEntry(role="user", content=text) for text in previous_questions(request)]


def _failure(
    request: ChatRequest,
    *,
    reply_type: ReplyType,
    reply: str,
    reason: FallbackReason,
    intent: str,
    confidence: float | None,
    is_confident: bool,
    suggestions: list[str],
) -> ChatResponse:
    """no_data or out_of_scope. A no_data after an earlier no_data becomes a handoff; out_of_scope
    and small talk in between are skipped, other replies stop the count (R3.3, round 2).
    out_of_scope never becomes a handoff (R3.3a)."""
    if reply_type == "no_data" and no_data_streak(request.history):
        reply_type, reply = "handoff", chat_faq.HANDOFF_STREAK_REPLY
    return _static(
        reply=reply,
        reply_type=reply_type,
        reason=reason,
        intent=intent,
        confidence=confidence,
        is_confident=is_confident,
        suggestions=suggestions,
    )


def pre_classifier_plan(request: ChatRequest) -> ChatPlan | None:
    """Prompt injection in the message or history, then small talk, before the classifier (R2, R5.6)."""
    site_name = request.site.name
    if is_prompt_injection(request.message) or any(is_prompt_injection(entry.content) for entry in request.history):
        suggestions = suggestions_for(request)
        return _immediate(
            _failure(
                request,
                reply_type="out_of_scope",
                reply=chat_faq.out_of_scope_reply(site_name, suggestions),
                reason="out_of_scope",
                intent="out_of_scope",
                confidence=None,
                is_confident=False,
                suggestions=suggestions,
            ),
            None,
        )
    kind = detect_small_talk(request.message)
    if kind is None:
        return None
    if kind == "greeting":
        reply = chat_faq.greeting_reply(site_name)
    elif kind == "thanks":
        reply = chat_faq.THANKS_REPLY
    elif is_identity_question(request.message):
        reply = chat_faq.smalltalk_identity_reply(site_name)
    else:
        reply = chat_faq.SMALLTALK_ACK_REPLY
    return _immediate(
        _static(
            reply=reply,
            reply_type=kind,
            reason=None,
            intent="ambiguous_or_general",
            confidence=None,
            is_confident=False,
            suggestions=suggestions_for(request),
        ),
        None,
    )


def _faq_keyword_plan(request: ChatRequest, classification: ClassificationResult) -> ChatPlan | None:
    """Answer as house_rules from the FAQ of exactly one keyword-matched topic (kost-faq R6.4)."""
    keyword_match = match_faq_by_keyword(request.message, request.faq)
    if keyword_match is None:
        return None
    topic, entries = keyword_match
    context = build_limited_context(intent="house_rules", rooms=[], site=request.site, faq=entries)
    prompt = build_user_prompt(message=request.message, history=_prompt_history(request), context=context)
    effective = replace(classification, intent="house_rules", is_confident=False)
    used = {"gender" if topic == "jenis_kost" else f"faq:{topic}"}
    suggestions = tuple(suggestions_for(request, exclude_keys=used))
    return ChatPlan(None, prompt, [], effective, "keyword", "keyword", suggestions=suggestions)


def effective_classification(classification: ClassificationResult | None) -> ClassificationResult:
    """The classifier result, or "unknown" when the classifier was unavailable (chatbot-rag R3.2)."""
    if classification is not None:
        return classification
    return ClassificationResult(
        intent=UNKNOWN_INTENT,
        confidence=None,
        is_confident=False,
        alternatives=(),
        classifier_kind="unavailable",
        classifier_version="unavailable",
    )


def guard_plan(request: ChatRequest, classification: ClassificationResult | None) -> ChatPlan | None:
    """Deterministic guards, before embeddings or Gemini (chatbot-rag R3.1, chatbot-conversation R3).

    Includes the pre-classifier checks (prompt injection in message or history, small talk), so a
    caller that already ran the classifier still gets the same answer.
    """
    pre = pre_classifier_plan(request)
    if pre is not None:
        return pre

    result = effective_classification(classification)
    confidence = result.confidence
    is_confident = result.is_confident
    message = request.message
    suggestions = suggestions_for(request)

    if is_privacy_request(message):
        return _immediate(
            _failure(
                request,
                reply_type="out_of_scope",
                reply=chat_faq.privacy_reply(request.site.name, suggestions),
                reason="out_of_scope",
                intent="out_of_scope",
                confidence=confidence,
                is_confident=is_confident,
                suggestions=suggestions,
            ),
            classification,
        )

    handoff_reply: str | None = None
    handoff_reason: FallbackReason | None = "out_of_scope"
    handoff_intent = result.intent
    if is_payment_data_request(message):
        handoff_reply, handoff_intent = chat_faq.HANDOFF_PAYMENT_DATA_REPLY, "out_of_scope"
    elif mentions_transaction_action(message):
        # kost-faq R6.3 word list, for every intent: booking and payment are never served.
        handoff_reply = chat_faq.HANDOFF_TRANSACTION_REPLY
    elif is_handoff_request(message):
        handoff_reply, handoff_reason = chat_faq.HANDOFF_REQUEST_REPLY, None
    if handoff_reply is not None:
        return _immediate(
            _static(
                reply=handoff_reply,
                reply_type="handoff",
                reason=handoff_reason,
                intent=handoff_intent,
                confidence=confidence,
                is_confident=is_confident,
                suggestions=suggestions,
            ),
            classification,
        )

    _matched, unknown_explicit_code = _match_mentioned_rooms(message, request.rooms)
    if unknown_explicit_code:
        return _immediate(
            _failure(
                request,
                reply_type="no_data",
                reply=chat_faq.no_room_code_reply(suggestions),
                reason="no_data",
                intent=result.intent,
                confidence=confidence,
                is_confident=is_confident,
                suggestions=suggestions,
            ),
            classification,
        )

    # chatbot-conversation R14.1: a location question, before any embedding call.
    if is_location_question(message):
        return _immediate(location_response(request, result), classification)
    return None


def location_response(request: ChatRequest, classification: ClassificationResult) -> ChatResponse:
    """R14: the location reply type. The reply is a template without the address; kost-web
    writes the address from its own configuration. Gemini is never called."""
    return _static(
        reply=chat_faq.LOCATION_REPLY,
        reply_type="location",
        reason=None,
        intent="location_and_contact",
        confidence=classification.confidence,
        is_confident=classification.is_confident,
        suggestions=suggestions_for(request),
    )


def _no_source_plan(
    request: ChatRequest,
    classification: ClassificationResult | None,
    top_score: float | None = None,
    out_of_scope_below: float | None = None,
    history_keys: frozenset[str] = frozenset(),
) -> ChatPlan:
    """No chunk above the threshold and no keyword match (chatbot-rag R3.5, chatbot-conversation R1, R10).

    `top_score` is the best similarity of a search that ran; below `out_of_scope_below` the
    question is read as out of scope (R10.1). Either one None keeps the earlier rule (R10.4).
    """
    result = effective_classification(classification)
    suggestions = suggestions_for(request, history_chunk_keys=history_keys)
    below_floor = top_score is not None and out_of_scope_below is not None and top_score < out_of_scope_below
    if result.is_confident and result.intent == "ambiguous_or_general":
        return _immediate(
            _static(
                reply=chat_faq.clarify_reply(suggestions),
                reply_type="clarify",
                reason=None,
                intent=result.intent,
                confidence=result.confidence,
                is_confident=True,
                suggestions=suggestions,
            ),
            classification,
        )
    if (result.is_confident and result.intent == "out_of_scope") or below_floor:
        return _immediate(
            _failure(
                request,
                reply_type="out_of_scope",
                reply=chat_faq.out_of_scope_reply(request.site.name, suggestions),
                reason="out_of_scope",
                intent=result.intent,
                confidence=result.confidence,
                is_confident=result.is_confident,
                suggestions=suggestions,
            ),
            classification,
        )
    return _immediate(
        _failure(
            request,
            reply_type="no_data",
            reply=chat_faq.no_data_reply(suggestions),
            reason="no_data",
            intent=result.intent,
            confidence=result.confidence,
            is_confident=result.is_confident,
            suggestions=suggestions,
        ),
        classification,
    )


def _code_pattern(code: str) -> re.Pattern[str]:
    return re.compile(rf"(?<![A-Za-z0-9_-]){re.escape(code.casefold())}(?![A-Za-z0-9_-])")


def directly_asked_codes(request: ChatRequest, follow_up: bool = False) -> tuple[str, ...]:
    """chatbot-conversation R16.7: known room codes named in the message, and for a follow-up
    question (R5.4) also in the visitor's previous message."""
    texts = [request.message.casefold()]
    if follow_up:
        earlier = [entry.content for entry in request.history if entry.role == "user"]
        if earlier:
            texts.append(earlier[-1].casefold())
    return tuple(room.code for room in request.rooms if any(_code_pattern(room.code).search(text) for text in texts))


def _room_chunks_by_code(request: ChatRequest, codes: tuple[str, ...]) -> list[Chunk]:
    if not codes:
        return []
    chunks = {chunk.source_id: chunk for chunk in build_chunks(request.rooms, [], request.profile) if chunk.source_type == "room"}
    return [chunks[code] for code in codes if code in chunks]


def _with_forced_chunks(retrieval: RetrievalResult, forced: list[Chunk], topic_set: str | None) -> RetrievalResult:
    """Forced chunks in front of the search hits, without duplicates (R16.7, R21.1)."""
    if not forced:
        return retrieval
    keys = {chunk.key for chunk in forced}
    hits = [Hit(chunk, 1.0) for chunk in forced] + [hit for hit in retrieval.hits if hit.chunk.key not in keys]
    return replace(retrieval, hits=hits, topic_set=topic_set or retrieval.topic_set)


def _retrieval_plan(
    request: ChatRequest,
    classification: ClassificationResult | None,
    retrieval: RetrievalResult,
    follow_up: bool,
    allowed_codes: tuple[str, ...] = (),
) -> ChatPlan:
    result = effective_classification(classification)
    by_code = {room.code: room for room in request.rooms}
    # chatbot-conversation R16.6: a room that is not available reaches Gemini only when asked about,
    # or (catalog-reach R5.6) when it is soon available, with its date in the chunk.
    chunks = [
        hit.chunk
        for hit in retrieval.hits
        if not (
            hit.chunk.source_type == "room"
            and hit.chunk.source_id in by_code
            and not is_available(by_code[hit.chunk.source_id])
            and soon_available_date(by_code[hit.chunk.source_id]) is None
            and hit.chunk.source_id not in allowed_codes
        )
    ]
    if not chunks:
        return _no_source_plan(request, classification, retrieval.top_score, None, retrieval.history_keys)
    context, context_rooms = build_retrieval_context(
        chunks=chunks,
        request=request,
        rules_summary=retrieval.topic_set == "rules",
        stay_over=retrieval.topic_set == "stay_over",
    )
    prompt = build_user_prompt(
        message=request.message,
        history=_prompt_history(request),
        context=context,
        judged=True,
    )
    direct_rooms = [by_code[chunk.source_id] for chunk in chunks if chunk.source_type == "room" and chunk.source_id in by_code]
    history_keys = retrieval.history_keys
    suggestions = tuple(
        suggestions_for(
            request,
            exclude_keys=used_topic_keys(chunks, request.faq),
            history_chunk_keys=history_keys,
        )
    )
    refused = tuple(suggestions_for(request, history_chunk_keys=history_keys))
    return ChatPlan(
        None,
        prompt,
        direct_rooms,
        result,
        None,
        "retrieval",
        tuple(context_rooms),
        suggestions=suggestions,
        follow_up=follow_up,
        judged=True,
        pill_key=retrieval.pill_key if retrieval.pill else None,
        refused_suggestions=refused,
        allowed_codes=allowed_codes,
        topic_set=retrieval.topic_set,
        retrieval_used=replace(retrieval, hits=[hit for hit in retrieval.hits if hit.chunk in chunks]),
    )


_COMPUTED_CHUNK_KEYS = frozenset(
    {"room_summary:price", "room_summary:availability", "room_summary:ac", "room_summary:size"}
)


def room_query_plan(request: ChatRequest, classification: ClassificationResult | None) -> ChatPlan | None:
    """chatbot-conversation R17: a room question with conditions, computed over request.rooms.

    Runs after the guards and the pills, before retrieval, and never calls the embedding model.
    Only available, confirmed rooms (and available alternatives) reach Gemini (R16).
    """
    query = parse_room_query(request.message, request.rooms)
    if query is None:
        return None
    result = compute_rooms(query, request.rooms)
    context = build_computed_context(query=query, result=result, request=request)
    prompt = build_user_prompt(
        message=request.message,
        history=_prompt_history(request),
        context=context,
        judged=True,
    )
    rooms = [*result.matches, *result.alternatives]
    used = topic_keys_for_chunk_keys(_COMPUTED_CHUNK_KEYS, request.rooms, request.faq, request.profile)
    return ChatPlan(
        None,
        prompt,
        rooms,
        effective_classification(classification),
        None,
        "computed",
        tuple(rooms),
        suggestions=tuple(suggestions_for(request, exclude_keys=used)),
        judged=True,
        refused_suggestions=tuple(suggestions_for(request)),
        recommendation=True,
        room_query=query.tokens(),
    )


def rules_summary_retrieval(request: ChatRequest) -> RetrievalResult | None:
    """chatbot-conversation R20: every FAQ entry on a rules topic for a general rules question, or
    None. No embedding is used."""
    chunks = rules_summary_chunks(request)
    if not chunks:
        return None
    return RetrievalResult([Hit(chunk, 1.0) for chunk in chunks], topic_set="rules")


def shared_facility_plan(request: ChatRequest, classification: ClassificationResult | None) -> ChatPlan | None:
    """catalog-reach R11 (contract 0.21, step 4e): a message that only names shared facilities.

    A recorded one gets a fixed sentence without Gemini (R11.1); a standard one that is not
    recorded gets no_data, with the no_data streak rule (R11.3). Anything else returns None.
    """
    match = match_shared_facility(request.message, request.profile)
    if match is None:
        return None
    result = effective_classification(classification)
    if isinstance(match, SharedMatch):
        used = topic_keys_for_chunk_keys(match.chunk_keys, request.rooms, request.faq, request.profile)
        response = _static(
            reply=shared_facility_reply(match),
            reply_type="answer",
            reason=None,
            intent="facilities",
            confidence=result.confidence,
            is_confident=result.is_confident,
            suggestions=suggestions_for(request, exclude_keys=used),
        )
        return _immediate(response, classification)
    suggestions = suggestions_for(request)
    return _immediate(
        _failure(
            request,
            reply_type="no_data",
            reply=chat_faq.no_data_reply(suggestions),
            reason="no_data",
            intent="facilities",
            confidence=result.confidence,
            is_confident=result.is_confident,
            suggestions=suggestions,
        ),
        classification,
    )


def pill_retrieval(request: ChatRequest) -> RetrievalResult | None:
    """R4.7: the source chunks of the pill this message equals, or None. No embedding is used."""
    pill = match_suggestion(request.message, request.rooms, request.faq, request.profile)
    if pill is None:
        return None
    by_key = {chunk.key: chunk for chunk in build_chunks(request.rooms, request.faq, request.profile)}
    hits = [Hit(by_key[key], 1.0) for key in pill.sources if key in by_key]
    if not hits:
        return None
    return RetrievalResult(hits, pill=True, pill_key=pill.key)


def prepare_chat_plan(
    request: ChatRequest,
    classification: ClassificationResult | None,
    retrieval: RetrievalResult | None = None,
    *,
    follow_up: bool = False,
    out_of_scope_below: float | None = None,
) -> ChatPlan:
    """Guards, then a pill's own sources, then the rules summary, then the room computation, then
    retrieval, then the FAQ keyword fallback (chatbot-rag R3, chatbot-conversation R4.7, R10, R17,
    R20, and R21).

    `retrieval` is None when retrieval is off; a result with `failure` set means the
    embedding call failed or timed out. Both use the keyword path, except that the FAQ entries for
    a question about staying the night are still used (R21.2). `follow_up` tells whether
    the retrieval query joined the previous question (R5.4). `out_of_scope_below` is the
    lower threshold of the retrieval config (R10), or None.
    """
    guarded = guard_plan(request, classification)
    if guarded is not None:
        return guarded

    if retrieval is None or not retrieval.pill:
        pill = pill_retrieval(request)
        if pill is not None:
            retrieval, follow_up = pill, False
    # chatbot-conversation R24 (contract 0.19): rooms asked about by code, on every Gemini path, so
    # the reply states their status. Pills and the rules summary are never follow-ups.
    asked_now = directly_asked_codes(request, False)
    if retrieval is not None and retrieval.pill:
        return _retrieval_plan(request, classification, retrieval, follow_up, asked_now)

    # catalog-reach R11 (contract 0.21, step 4e): after the pills, before the rules summary.
    shared = shared_facility_plan(request, classification)
    if shared is not None:
        return shared

    # chatbot-conversation R20 (contract 0.17, step 4d): after the pills, before the computation.
    rules = retrieval if retrieval is not None and retrieval.topic_set == "rules" else rules_summary_retrieval(request)
    if rules is not None:
        return _retrieval_plan(request, classification, rules, False, asked_now)

    # chatbot-conversation R17 (contract 0.16, step 4c): after the pills, before retrieval.
    computed = room_query_plan(request, classification)
    if computed is not None:
        return computed

    allowed = directly_asked_codes(request, follow_up)
    stay_over = stay_over_chunks(request)
    if stay_over and (retrieval is None or retrieval.failure is not None):
        # R21.2: retrieval is off or failed; the FAQ entries on guests and sharing still answer.
        forced = RetrievalResult([], failure=retrieval.failure if retrieval is not None else None)
        return _retrieval_plan(request, classification, _with_forced_chunks(forced, stay_over, "stay_over"), follow_up, allowed)

    if retrieval is not None and retrieval.failure is None:
        if retrieval.hits and retrieval.hits[0].chunk.key == LOCATION_CHUNK_KEY:
            # chatbot-conversation R14.2: the location marker is the best match.
            return _immediate(location_response(request, effective_classification(classification)), classification)
        if any(hit.chunk.key == LOCATION_CHUNK_KEY for hit in retrieval.hits):
            # R14.2: elsewhere in the list, the marker is dropped before the Gemini context.
            retrieval = replace(retrieval, hits=[hit for hit in retrieval.hits if hit.chunk.key != LOCATION_CHUNK_KEY])
        # R16.7: a room asked about directly is in the context even when the search missed it;
        # R21.1: so are the FAQ entries on guests and sharing for a question about staying the night.
        retrieval = _with_forced_chunks(retrieval, stay_over, "stay_over")
        retrieval = _with_forced_chunks(retrieval, _room_chunks_by_code(request, allowed), None)
        if retrieval.hits:
            return _retrieval_plan(request, classification, retrieval, follow_up, allowed)
        return _no_source_plan(
            request,
            classification,
            retrieval.top_score,
            out_of_scope_below,
            retrieval.history_keys,
        )

    keyword_plan = _faq_keyword_plan(request, effective_classification(classification))
    if keyword_plan is not None:
        # R24: the keyword path states the status of a room asked about by code too.
        return keyword_plan._replace(allowed_codes=allowed)
    return _no_source_plan(request, classification)


def retrieval_query_for(request: ChatRequest) -> tuple[str, bool]:
    """The text to embed for this request, and whether it is a follow-up (R5.4)."""
    return retrieval_query(request.message, previous_questions(request))


# Log names: "answerable" is a "full" verdict and "not_answerable" a "none" verdict, kept from
# contract 0.13 so the evaluation pipelines still read older logs (contract 0.16).
Judge = Literal["answerable", "partial", "not_answerable", "invalid", "-"]
Verdict = Literal["full", "partial", "none"]
_VERDICTS: frozenset[str] = frozenset({"full", "partial", "none"})


def parse_judged_reply(raw: object) -> tuple[Verdict | None, str]:
    """chatbot-conversation R11 and R18: (verdict, reply) from Gemini's JSON, or (None, "") when the
    output is not a JSON object with `answerable` "full", "partial", or "none" and a string `reply`.
    A boolean `answerable` (the schema before contract 0.16) is not valid."""
    if not isinstance(raw, str):
        return None, ""
    try:
        data = json.loads(raw)
    except ValueError:
        return None, ""
    if not isinstance(data, dict):
        return None, ""
    answerable = data.get("answerable")
    reply = data.get("reply")
    if not isinstance(answerable, str) or answerable not in _VERDICTS or not isinstance(reply, str):
        return None, ""
    return answerable, reply.strip()  # type: ignore[return-value]


def names_unavailable_room(
    reply: str,
    rooms: list[ChatRoomFact],
    allowed_codes: tuple[str, ...] | list[str] = (),
) -> bool:
    """chatbot-conversation R16.3 and R16.9: the reply names a room that is not available and
    confirmed, other than one the visitor asked about directly."""
    lower = reply.casefold()
    return any(
        not is_available(room)
        and room.code not in allowed_codes
        and _code_pattern(room.code).search(lower)
        and not _named_as_soon_available(reply, room)
        for room in rooms
    )


def _date_mention_pattern(when: date) -> re.Pattern[str]:
    """The day and the month name of a date, full or with its first three letters: "12 Januari",
    "12 Jan", optionally with the year."""
    month = MONTHS_ID[when.month - 1]
    return re.compile(rf"(?<!\d){when.day}\s+(?:{month}|{month[:3]})\b", re.I)


def _named_as_soon_available(reply: str, room: ChatRoomFact) -> bool:
    """catalog-reach R5.6-R5.7: a soon-available room may be named only with its date, never as
    available now. True when every sentence that names the room holds its date and no affirmative
    "available now" phrase."""
    when = soon_available_date(room)
    if when is None:
        return False
    code = _code_pattern(room.code)
    mention = _date_mention_pattern(when)
    naming = [sentence for sentence in chat_faq.split_sentences(reply) if code.search(sentence.casefold())]
    return bool(naming) and all(
        mention.search(sentence) and not _AFFIRMATIVE_AVAILABLE_PATTERN.search(sentence) for sentence in naming
    )


# chatbot-conversation R24.4: the exact word of each status (knowledge_base.status_text). "tersedia"
# after "tidak", "tak", or "belum" is not the available status.
_STATUS_PATTERNS: dict[str, re.Pattern[str]] = {
    # catalog-reach R5.8: "segera tersedia" and "tersedia mulai" are not the available status either.
    "tersedia": re.compile(r"(?<!tidak\s)(?<!belum\s)(?<!tak\s)(?<!segera\s)\btersedia\b(?!\s+mulai\b)", re.I),
    "terisi": re.compile(r"\bterisi\b", re.I),
    "belum terkonfirmasi": re.compile(r"\bbelum\s+terkonfirmasi\b", re.I),
}


def ensure_asked_room_status(
    reply: str,
    rooms: list[ChatRoomFact],
    asked: tuple[str, ...] | list[str],
) -> tuple[str, list[str]]:
    """chatbot-conversation R24: (reply, codes whose status sentence was added).

    A status counts as stated when its exact word is in the sentence that names the room, or in a
    following sentence until another room code is named; with exactly one room asked about, also
    before any code is named. Each room without a stated status gets "Status kamar {kode}: {status}."
    before the closing question(s) of the reply. The reply is never replaced.
    """
    by_code = {room.code: room for room in rooms}
    asked_rooms = [by_code[code] for code in dict.fromkeys(asked) if code in by_code]
    if not asked_rooms or not reply.strip():
        return reply, []
    asked_codes = {room.code for room in asked_rooms}
    patterns = {room.code: _code_pattern(room.code) for room in rooms}
    active: set[str] = {asked_rooms[0].code} if len(asked_rooms) == 1 else set()
    stated: set[str] = set()
    for sentence in chat_faq.split_sentences(reply):
        lower = sentence.casefold()
        named = {code for code, pattern in patterns.items() if pattern.search(lower)}
        if named:
            active = named
        for code in active & asked_codes:
            if _STATUS_PATTERNS[status_text(by_code[code])].search(sentence):
                stated.add(code)
    missing = [room for room in asked_rooms if room.code not in stated]
    if not missing:
        return reply, []
    # catalog-reach R5.8: a soon-available room's sentence carries its date.
    sentences = [f"Status kamar {room.code}: {status_sentence_text(room)}." for room in missing]
    return chat_faq.insert_before_closing(reply, sentences), [room.code for room in missing]


def _judge_refusal(
    request: ChatRequest,
    *,
    classification: ClassificationResult,
    pill_key: str | None,
    suggestions: list[str],
    answer_path: AnswerPath,
) -> ChatResponse:
    """R11.3 and R11.4: no_data after the judge refused. A pill's no_data is never a handoff."""
    if pill_key is not None:
        response = _static(
            reply=chat_faq.pill_no_data_reply(suggestions),
            reply_type="no_data",
            reason="no_data",
            intent=classification.intent,
            confidence=classification.confidence,
            is_confident=classification.is_confident,
            suggestions=suggestions,
        )
    else:
        response = _failure(
            request,
            reply_type="no_data",
            reply=chat_faq.no_data_reply(suggestions),
            reason="no_data",
            intent=classification.intent,
            confidence=classification.confidence,
            is_confident=classification.is_confident,
            suggestions=suggestions,
        )
    return response.model_copy(update={"answer_path": answer_path})


def judged_system_instruction(answer_path: AnswerPath, topic_set: str | None = None) -> str:
    """The system instruction of a judged Gemini call: computed (R17), rules summary (R20), a guest
    staying the night (R21.3), or retrieval."""
    if answer_path == "computed":
        return COMPUTED_SYSTEM_INSTRUCTION
    if topic_set == "rules":
        return RULES_SYSTEM_INSTRUCTION
    if topic_set == "stay_over":
        return STAY_OVER_SYSTEM_INSTRUCTION
    return RETRIEVAL_SYSTEM_INSTRUCTION


def generate_chat_reply(
    *,
    request: ChatRequest,
    classification: ClassificationResult,
    prompt: str,
    relevant_rooms: list[ChatRoomFact],
    gemini: Gemini,
    model_name: str,
    timeout_seconds: float,
    faq_match: FaqMatch | None = None,
    answer_path: AnswerPath = "retrieval",
    context_rooms: tuple[ChatRoomFact, ...] | list[ChatRoomFact] = (),
    suggestions: tuple[str, ...] | list[str] = (),
    judged: bool = False,
    pill_key: str | None = None,
    refused_suggestions: tuple[str, ...] | list[str] = (),
    recommendation: bool = False,
    allowed_codes: tuple[str, ...] | list[str] = (),
    topic_set: str | None = None,
) -> tuple[ChatResponse, str | None, Judge]:
    """Call Gemini synchronously (intended for worker thread) and enforce output safety.

    Returns (response, fallback_log_reason_or_none, judge). Every output guard applies on both
    Gemini paths, retrieval and keyword (chatbot-rag R3.7). With `judged` (the retrieval path,
    chatbot-conversation R11) Gemini returns JSON; a refusal or an invalid reply is no_data.

    Since contract 0.17 the room status guard (R16.9) runs on every path; `recommendation` (the
    computed path) no longer changes it. `allowed_codes` are the rooms asked about directly, and
    `topic_set` "rules" selects the rules summary instruction (R20.4).
    """
    judged_instruction = judged_system_instruction(answer_path, topic_set)

    def fallback(reply: str, reason: FallbackReason) -> ChatResponse:
        return _fallback(
            reply=reply,
            reason=reason,
            intent=classification.intent,
            confidence=classification.confidence,
            is_confident=classification.is_confident,
            faq_match=faq_match,
            answer_path=answer_path,
            suggestions=suggestions,
        )

    judge: Judge = "-"
    try:
        if judged:
            raw_reply = gemini.generate(
                prompt,
                timeout_seconds=timeout_seconds,
                system_instruction=judged_instruction,
                response_schema=REPLY_SCHEMA,
            )
        else:
            raw_reply = gemini.generate(
                prompt,
                timeout_seconds=timeout_seconds,
                system_instruction=SYSTEM_INSTRUCTION,
            )
    except (TimeoutError, GeminiTimeoutError):
        return fallback(chat_faq.TIMEOUT_REPLY, "timeout"), "timeout", judge
    except GeminiQuotaExhaustedError:
        return fallback(chat_faq.QUOTA_EXHAUSTED_REPLY, "quota_exhausted"), "quota_exhausted", judge
    except (GeminiProviderError, GeminiUnavailable, Exception):  # noqa: BLE001
        return fallback(chat_faq.PROVIDER_ERROR_REPLY, "provider_error"), "provider_error", judge

    partial = False
    if judged:
        verdict, cleaned = parse_judged_reply(raw_reply)
        if verdict is None:
            judge = "invalid"
        elif verdict == "none":
            judge = "not_answerable"
        elif not cleaned:
            judge = "invalid"
        else:
            judge = "answerable" if verdict == "full" else "partial"
            partial = verdict == "partial"
        if judge not in ("answerable", "partial"):
            refused = _judge_refusal(
                request,
                classification=classification,
                pill_key=pill_key,
                suggestions=list(refused_suggestions),
                answer_path=answer_path,
            )
            return refused, None, judge
    else:
        cleaned = raw_reply.strip() if isinstance(raw_reply, str) else ""
    guard_rooms = list(context_rooms) or relevant_rooms
    if not _is_safe_generated_reply(cleaned, context_rooms=guard_rooms, all_rooms=request.rooms):
        return fallback(chat_faq.PROVIDER_ERROR_REPLY, "provider_error"), "output_guard", judge

    if promises_action(cleaned):
        return fallback(chat_faq.FAQ_ACTION_REPLY, "out_of_scope"), "output_guard_action", judge

    if names_unavailable_room(cleaned, request.rooms, allowed_codes):
        # chatbot-conversation R16.9: an occupied or unconfirmed room is never named as a choice,
        # on any path, unless the visitor asked about it directly.
        return fallback(chat_faq.PROVIDER_ERROR_REPLY, "provider_error"), "output_guard_status", judge

    # R24 (contract 0.19): a room asked about by code is always answered with its status. For a
    # partial answer the sentence ends Gemini's part, before the offer and the closing question.
    cleaned, added = ensure_asked_room_status(cleaned, request.rooms, allowed_codes)
    if added:
        get_logger().info("chat_status_added count=%d", len(added))

    room_codes = _extract_reply_room_codes(
        cleaned,
        intent=classification.intent,
        relevant_rooms=relevant_rooms,
        all_rooms=request.rooms,
        allowed_codes=allowed_codes,
    )
    if partial:
        # R18.2, R23: Gemini answered the part it has and named the missing part; the offer and the
        # one closing question are fixed text, in that order.
        cleaned = chat_faq.compose_partial_reply(cleaned)
    return (
        ChatResponse(
            reply=cleaned,
            reply_type="answer",
            fallback_reason=None,
            intent=classification.intent,  # type: ignore[arg-type]
            confidence=classification.confidence,
            is_confident=classification.is_confident,
            room_codes=room_codes,
            generated_by="generative",
            model=model_name,
            faq_match=faq_match,
            answer_path=answer_path,
            suggestions=list(suggestions),
            partial=partial,
        ),
        None,
        judge,
    )
