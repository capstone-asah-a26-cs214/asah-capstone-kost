"""Core chat orchestration, prompt-injection guard, context selection, and output safety (spec 11)."""

from __future__ import annotations

import re
from dataclasses import replace
from typing import NamedTuple

from app.schemas.chat import (
    ChatRequest,
    ChatResponse,
    ChatRoomFact,
    FallbackReason,
    FaqMatch,
)
from app.services import chat_faq
from app.services.chat_faq_match import match_faq_by_keyword, select_relevant_faq
from app.services.chat_prompts import SYSTEM_INSTRUCTION, build_limited_context, build_user_prompt
from app.services.classifier import ClassificationResult
from app.services.gemini import (
    Gemini,
    GeminiProviderError,
    GeminiQuotaExhaustedError,
    GeminiTimeoutError,
    GeminiUnavailable,
)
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
_SENSITIVE_DATA_PATTERNS: tuple[re.Pattern[str], ...] = (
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
    """Return True when input asks for credentials, login, or manager/tenant personal data."""
    return any(pattern.search(text) for pattern in _SENSITIVE_DATA_PATTERNS)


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
    """

    immediate: ChatResponse | None
    prompt: str | None
    relevant_rooms: list[ChatRoomFact]
    classification: ClassificationResult | None
    faq_match: FaqMatch | None = None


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
) -> list[str]:
    """Return only verified room codes present in request.rooms (R2.2)."""
    lower_reply = reply.casefold()
    mentioned: list[str] = []
    for room in all_rooms:
        pattern = re.compile(rf"(?<![A-Za-z0-9_-]){re.escape(room.code.casefold())}(?![A-Za-z0-9_-])")
        if pattern.search(lower_reply) and room.code not in mentioned:
            mentioned.append(room.code)
    if mentioned:
        return mentioned
    if intent in {"location_and_contact", "house_rules"}:
        return []
    return [room.code for room in relevant_rooms[:5]]


def _is_safe_generated_reply(
    reply: str,
    *,
    intent: str,
    relevant_rooms: list[ChatRoomFact],
    all_rooms: list[ChatRoomFact],
) -> bool:
    """Validate basic output safety & grounding before returning a Gemini reply (R2.7, CB4, kost-faq R4.6)."""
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

    if intent == "availability":
        has_verified_available = any(
            room.status == "available" and not room.is_status_simulated for room in relevant_rooms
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
    )


def _immediate(response: ChatResponse, classification: ClassificationResult | None) -> ChatPlan:
    return ChatPlan(response, None, [], classification)


def _faq_keyword_plan(request: ChatRequest, classification: ClassificationResult) -> ChatPlan | None:
    """Answer as house_rules from the FAQ of exactly one keyword-matched topic (kost-faq R6.4)."""
    keyword_match = match_faq_by_keyword(request.message, request.faq)
    if keyword_match is None:
        return None
    _topic, entries = keyword_match
    context = build_limited_context(intent="house_rules", rooms=[], site=request.site, faq=entries)
    prompt = build_user_prompt(message=request.message, history=request.history, context=context)
    effective = replace(classification, intent="house_rules", is_confident=False)
    return ChatPlan(None, prompt, [], effective, "keyword")


def prepare_chat_plan(
    request: ChatRequest,
    classification: ClassificationResult | None,
) -> ChatPlan:
    """Resolve deterministic branches or build the user prompt for Gemini."""
    if classification is None:
        return _immediate(
            _fallback(
                reply=chat_faq.LOW_CONFIDENCE_REPLY,
                reason="low_confidence",
                intent=UNKNOWN_INTENT,
                confidence=None,
                is_confident=False,
            ),
            classification,
        )

    if is_prompt_injection(request.message):
        return _immediate(
            _fallback(
                reply=chat_faq.OUT_OF_SCOPE_REPLY,
                reason="out_of_scope",
                intent="out_of_scope",
                confidence=classification.confidence,
                is_confident=classification.is_confident,
            ),
            classification,
        )

    if is_sensitive_data_request(request.message):
        return _immediate(
            _fallback(
                reply=chat_faq.PRIVACY_REFUSAL_REPLY,
                reason="out_of_scope",
                intent="out_of_scope",
                confidence=classification.confidence,
                is_confident=classification.is_confident,
            ),
            classification,
        )

    intent = classification.intent
    confidence = classification.confidence
    is_confident = classification.is_confident

    if not is_confident or intent == UNKNOWN_INTENT:
        # kost-faq R6.1 (3 December 2026): replaces Opsi A for questions that match the FAQ.
        # R6.1a: transaction action words never reach the FAQ path on this branch either.
        if not mentions_transaction_action(request.message):
            keyword_plan = _faq_keyword_plan(request, classification)
            if keyword_plan is not None:
                return keyword_plan
        return _immediate(
            _fallback(
                reply=chat_faq.LOW_CONFIDENCE_REPLY,
                reason="low_confidence",
                intent=UNKNOWN_INTENT,
                confidence=confidence,
                is_confident=False,
            ),
            classification,
        )

    if intent == "out_of_scope":
        # kost-faq R6.2-R6.3: limited override, never for booking/payment actions.
        if not mentions_transaction_action(request.message):
            keyword_plan = _faq_keyword_plan(request, classification)
            if keyword_plan is not None:
                return keyword_plan
        return _immediate(
            _fallback(
                reply=chat_faq.OUT_OF_SCOPE_REPLY,
                reason="out_of_scope",
                intent=intent,
                confidence=confidence,
                is_confident=True,
            ),
            classification,
        )

    if intent == "house_rules":
        relevant_faq = select_relevant_faq(request.message, intent=intent, faq=request.faq)
        if not relevant_faq:
            return _immediate(
                _fallback(
                    reply=chat_faq.HOUSE_RULES_REPLY,
                    reason="no_data",
                    intent=intent,
                    confidence=confidence,
                    is_confident=True,
                ),
                classification,
            )
        context = build_limited_context(
            intent=intent,
            rooms=[],
            site=request.site,
            faq=relevant_faq,
        )
        prompt = build_user_prompt(
            message=request.message,
            history=request.history,
            context=context,
        )
        return ChatPlan(None, prompt, [], classification)

    if intent == "ambiguous_or_general":
        return _immediate(
            ChatResponse(
                reply=chat_faq.CLARIFICATION_REPLY,
                reply_type="clarification",
                fallback_reason=None,
                intent=intent,
                confidence=confidence,
                is_confident=True,
                room_codes=[],
                generated_by="static_faq",
                model=None,
            ),
            classification,
        )

    if intent not in ANSWERABLE_INTENTS:
        return _immediate(
            _fallback(
                reply=chat_faq.LOW_CONFIDENCE_REPLY,
                reason="low_confidence",
                intent=UNKNOWN_INTENT,
                confidence=confidence,
                is_confident=False,
            ),
            classification,
        )

    matched_rooms, unknown_explicit_code = _match_mentioned_rooms(request.message, request.rooms)
    if unknown_explicit_code:
        return _immediate(
            _fallback(
                reply=chat_faq.NO_ROOM_CODE_REPLY,
                reason="no_data",
                intent=intent,
                confidence=confidence,
                is_confident=True,
            ),
            classification,
        )

    relevant_rooms = _filter_rooms_by_attributes(request.message, matched_rooms)
    relevant_faq = select_relevant_faq(request.message, intent=intent, faq=request.faq)

    if intent in {"price", "facilities", "availability"} and not relevant_rooms and not relevant_faq:
        return _immediate(
            _fallback(
                reply=chat_faq.NO_DATA_REPLY,
                reason="no_data",
                intent=intent,
                confidence=confidence,
                is_confident=True,
            ),
            classification,
        )

    if intent == "price":
        priced_rooms = [room for room in relevant_rooms if room.monthly_price is not None]
        if not priced_rooms and not relevant_faq:
            return _immediate(
                _fallback(
                    reply=chat_faq.NO_PRICE_DATA_REPLY,
                    reason="no_data",
                    intent=intent,
                    confidence=confidence,
                    is_confident=True,
                ),
                classification,
            )
        relevant_rooms = priced_rooms

    if intent == "location_and_contact" and not request.site.address.strip() and not relevant_rooms and not relevant_faq:
        return _immediate(
            _fallback(
                reply=chat_faq.NO_DATA_REPLY,
                reason="no_data",
                intent=intent,
                confidence=confidence,
                is_confident=True,
            ),
            classification,
        )

    context = build_limited_context(
        intent=intent,
        rooms=relevant_rooms,
        site=request.site,
        faq=relevant_faq,
    )
    prompt = build_user_prompt(
        message=request.message,
        history=request.history,
        context=context,
    )
    return ChatPlan(None, prompt, relevant_rooms, classification)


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
) -> tuple[ChatResponse, str | None]:
    """Call Gemini synchronously (intended for worker thread) and enforce output safety.

    Returns (response, fallback_log_reason_or_none).
    """
    try:
        raw_reply = gemini.generate(
            prompt,
            timeout_seconds=timeout_seconds,
            system_instruction=SYSTEM_INSTRUCTION,
        )
    except (TimeoutError, GeminiTimeoutError):
        return (
            _fallback(
                reply=chat_faq.TIMEOUT_REPLY,
                reason="timeout",
                intent=classification.intent,
                confidence=classification.confidence,
                is_confident=classification.is_confident,
                faq_match=faq_match,
            ),
            "timeout",
        )
    except GeminiQuotaExhaustedError:
        return (
            _fallback(
                reply=chat_faq.QUOTA_EXHAUSTED_REPLY,
                reason="quota_exhausted",
                intent=classification.intent,
                confidence=classification.confidence,
                is_confident=classification.is_confident,
                faq_match=faq_match,
            ),
            "quota_exhausted",
        )
    except (GeminiProviderError, GeminiUnavailable, Exception):  # noqa: BLE001
        return (
            _fallback(
                reply=chat_faq.PROVIDER_ERROR_REPLY,
                reason="provider_error",
                intent=classification.intent,
                confidence=classification.confidence,
                is_confident=classification.is_confident,
                faq_match=faq_match,
            ),
            "provider_error",
        )

    cleaned = raw_reply.strip() if isinstance(raw_reply, str) else ""
    if not _is_safe_generated_reply(
        cleaned,
        intent=classification.intent,
        relevant_rooms=relevant_rooms,
        all_rooms=request.rooms,
    ):
        return (
            _fallback(
                reply=chat_faq.PROVIDER_ERROR_REPLY,
                reason="provider_error",
                intent=classification.intent,
                confidence=classification.confidence,
                is_confident=classification.is_confident,
                faq_match=faq_match,
            ),
            "output_guard",
        )

    if classification.intent == "house_rules" and promises_action(cleaned):
        return (
            _fallback(
                reply=chat_faq.FAQ_ACTION_REPLY,
                reason="out_of_scope",
                intent=classification.intent,
                confidence=classification.confidence,
                is_confident=classification.is_confident,
                faq_match=faq_match,
            ),
            "output_guard_action",
        )

    room_codes = _extract_reply_room_codes(
        cleaned,
        intent=classification.intent,
        relevant_rooms=relevant_rooms,
        all_rooms=request.rooms,
    )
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
        ),
        None,
    )
