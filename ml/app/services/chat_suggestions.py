"""Suggested follow-up questions (spec chatbot-conversation R4, R6.6; round 2: R4.2, R4.7-R4.9).

One function, `select_suggestions`, serves both POST /chat and POST /chat/suggestions. A pill is
offered only when the request carries data for it, and every pill is tied to the chunks it is
answered from (`Suggestion.sources`). Pill texts are verified FAQ questions as written, or questions
built from the data in the request; never a generic label. A pill that a deterministic guard would
hold back is never offered. "Lokasi kost" is never offered: the address is not part of the
knowledge base (chatbot-rag R1.5).
"""

from __future__ import annotations

import re
from collections.abc import Iterable
from dataclasses import dataclass

from app.schemas.chat import MAX_SUGGESTIONS, ChatFaqFact, ChatKostProfile, ChatRoomFact
from app.services.knowledge_base import (
    Chunk,
    build_chunks,
    faq_source_id,
    in_sentence,
    is_status_confirmed,
    room_facility_labels,
    room_facility_source_id,
    rooms_with_facility,
    shared_facility_source_id,
    slug,
)

MAX_SUGGESTION_LENGTH = 40

# Priority of FAQ topics. A topic missing here comes after these, in request order.
_FAQ_TOPIC_ORDER = (
    "hewan",
    "jam_malam",
    "tamu",
    "jenis_kost",
    "pembayaran",
    "listrik",
    "survei",
    "merokok",
    "sekamar_berdua",
    "jaminan",
    "keamanan",
    "fasilitas",
    "akses",
    "layanan",
    "lainnya",
)

# Questions for shared facilities whose label does not read well after "Ada ...?".
_SHARED_FACILITY_QUESTIONS: dict[str, str] = {
    "dekat minimarket / warung": "Dekat minimarket atau warung?",
    "kunci gerbang untuk penghuni": "Penghuni dapat kunci gerbang?",
}

_NON_WORD = re.compile(r"[^\w]+", re.UNICODE)


@dataclass(frozen=True)
class Suggestion:
    key: str
    # At most one pill per group is offered at a time (room facilities, shared facilities).
    group: str
    text: str
    # Chunk keys (Chunk.key) this pill is answered from (R4.7).
    sources: tuple[str, ...]


def normalized(text: str) -> str:
    return _NON_WORD.sub(" ", text.casefold()).strip()


def _blocked_by_guards(text: str, rooms: list[ChatRoomFact]) -> bool:
    """R4.8: the deterministic guards of POST /chat, applied to the pill text with no history."""
    # Imported here: app.services.chat imports this module.
    from app.services.chat import (
        _match_mentioned_rooms,
        is_payment_data_request,
        is_privacy_request,
        is_prompt_injection,
        mentions_transaction_action,
    )
    from app.services.chat_conversation import detect_small_talk, is_handoff_request

    return (
        is_prompt_injection(text)
        or detect_small_talk(text) is not None
        or is_privacy_request(text)
        or is_payment_data_request(text)
        or mentions_transaction_action(text)
        or is_handoff_request(text)
        or _match_mentioned_rooms(text, rooms)[1]
    )


def _faq_suggestions(faq: list[ChatFaqFact], rooms: list[ChatRoomFact]) -> dict[str, Suggestion]:
    """The first usable verified question per FAQ topic, as written."""
    chosen: dict[str, Suggestion] = {}
    for index, entry in enumerate(faq):
        if entry.topic in chosen:
            continue
        text = entry.question.strip()
        if not text or len(text) > MAX_SUGGESTION_LENGTH or _blocked_by_guards(text, rooms):
            continue
        key = "gender" if entry.topic == "jenis_kost" else f"faq:{entry.topic}"
        chosen[entry.topic] = Suggestion(key, key, text, (f"faq:{faq_source_id(index)}",))
    return chosen


def _room_facility_suggestions(rooms: list[ChatRoomFact], profile: ChatKostProfile | None) -> list[Suggestion]:
    # chatbot-conversation R19.2: a shared facility of the kost is never a per-room pill.
    labels = room_facility_labels(rooms, profile)
    # A facility only some rooms have tells more than one every room has.
    partial = [label for label in labels if len(rooms_with_facility(rooms, label)) < len(rooms)]
    ordered = partial + [label for label in labels if label not in partial]
    suggestions = []
    for label in ordered:
        text = f"Kamar mana yang ada {in_sentence(label)}?"
        if len(text) <= MAX_SUGGESTION_LENGTH:
            source = f"room_summary:{room_facility_source_id(label)}"
            suggestions.append(Suggestion(f"room_facility:{slug(label)}", "room_facility", text, (source,)))
    return suggestions


def _shared_facility_suggestions(profile: ChatKostProfile | None) -> list[Suggestion]:
    if profile is None:
        return []
    suggestions = []
    seen: set[str] = set()
    for label in profile.shared_facilities:
        if slug(label) in seen:
            continue
        seen.add(slug(label))
        text = _SHARED_FACILITY_QUESTIONS.get(label.strip().casefold(), f"Ada {in_sentence(label)}?")
        if len(text) <= MAX_SUGGESTION_LENGTH:
            source = f"profile:{shared_facility_source_id(label)}"
            suggestions.append(Suggestion(f"shared:{slug(label)}", "shared", text, (source,)))
    return suggestions


def candidate_suggestions(
    rooms: list[ChatRoomFact],
    faq: list[ChatFaqFact],
    profile: ChatKostProfile | None,
) -> list[Suggestion]:
    """Every pill this request has data for, in priority order, guards already applied (R4.2, R4.8)."""
    rooms = list(rooms)
    faq_pills = _faq_suggestions(list(faq), rooms)
    data_pills: list[Suggestion] = []

    def faq_pill(topic: str) -> list[Suggestion]:
        pill = faq_pills.pop(topic, None)
        return [pill] if pill is not None else []

    if any(is_status_confirmed(room) for room in rooms):
        data_pills.append(
            Suggestion("available", "available", "Kamar mana yang tersedia?", ("room_summary:availability",))
        )
    if any(room.has_ac and room.monthly_price is not None for room in rooms):
        data_pills.append(Suggestion("price_ac", "price_ac", "Berapa harga kamar AC?", ("room_summary:price",)))
    data_pills += faq_pill("hewan")
    if any(not room.has_ac and room.monthly_price is not None for room in rooms):
        data_pills.append(
            Suggestion("price_non_ac", "price_non_ac", "Berapa harga kamar non-AC?", ("room_summary:price",))
        )
    data_pills += faq_pill("jam_malam")
    data_pills += _room_facility_suggestions(rooms, profile)
    data_pills += faq_pill("tamu")
    gender = faq_pill("jenis_kost")
    if not gender and profile is not None:
        gender = [Suggestion("gender", "gender", "Kost ini untuk putra atau putri?", ("profile:gender",))]
    data_pills += gender
    data_pills += faq_pill("pembayaran")
    data_pills += _shared_facility_suggestions(profile)
    data_pills += faq_pill("listrik")
    if profile is not None and profile.nearest_campus:
        text = f"Seberapa jauh ke {profile.nearest_campus.strip()}?"
        if len(text) > MAX_SUGGESTION_LENGTH:
            text = "Seberapa jauh ke kampus terdekat?"
        data_pills.append(Suggestion("nearest_campus", "nearest_campus", text, ("profile:nearest_campus",)))
    for topic in _FAQ_TOPIC_ORDER:
        data_pills += faq_pill(topic)
    data_pills += list(faq_pills.values())

    unique: list[Suggestion] = []
    seen_texts: set[str] = set()
    for pill in data_pills:
        text = normalized(pill.text)
        if text in seen_texts:
            continue
        seen_texts.add(text)
        unique.append(pill)
    return unique


def match_suggestion(
    message: str,
    rooms: list[ChatRoomFact],
    faq: list[ChatFaqFact],
    profile: ChatKostProfile | None,
) -> Suggestion | None:
    """R4.7: the pill whose text equals the message after normalization, from this request's data."""
    text = normalized(message)
    if not text:
        return None
    for pill in candidate_suggestions(rooms, faq, profile):
        if normalized(pill.text) == text:
            return pill
    return None


def used_topic_keys(chunks: Iterable[Chunk], faq: list[ChatFaqFact]) -> set[str]:
    """Pill keys of the chunks a reply was built from (R4.5)."""
    faq_topics = {faq_source_id(index): entry.topic for index, entry in enumerate(faq)}
    keys: set[str] = set()
    for chunk in chunks:
        if chunk.source_type == "faq" and chunk.source_id in faq_topics:
            topic = faq_topics[chunk.source_id]
            keys.add("gender" if topic == "jenis_kost" else f"faq:{topic}")
        elif chunk.source_type == "room_summary":
            if chunk.source_id == "availability":
                keys.add("available")
            elif chunk.source_id == "price":
                keys.update({"price_ac", "price_non_ac"})
            elif chunk.source_id.startswith("facility-"):
                keys.add(f"room_facility:{chunk.source_id.removeprefix('facility-')}")
        elif chunk.source_type == "profile":
            if chunk.source_id in {"gender", "nearest_campus"}:
                keys.add(chunk.source_id)
            elif chunk.source_id.startswith("shared-"):
                keys.add(f"shared:{chunk.source_id.removeprefix('shared-')}")
    return keys


def topic_keys_for_chunk_keys(
    chunk_keys: Iterable[str],
    rooms: list[ChatRoomFact],
    faq: list[ChatFaqFact],
    profile: ChatKostProfile | None,
) -> set[str]:
    """Pill keys of the chunks with these keys (R12.2)."""
    wanted = set(chunk_keys)
    if not wanted:
        return set()
    chunks = [chunk for chunk in build_chunks(rooms, faq, profile) if chunk.key in wanted]
    return used_topic_keys(chunks, list(faq))


def pill_topic_keys(
    texts: Iterable[str],
    rooms: list[ChatRoomFact],
    faq: list[ChatFaqFact],
    profile: ChatKostProfile | None,
) -> set[str]:
    """R12.2: the pill keys answered by these earlier messages that equal a pill, with every pill
    that shares their sources."""
    keys: set[str] = set()
    sources: set[str] = set()
    for text in texts:
        pill = match_suggestion(text, rooms, faq, profile)
        if pill is not None:
            keys.add(pill.key)
            sources.update(pill.sources)
    return keys | topic_keys_for_chunk_keys(sources, rooms, faq, profile)


def select_suggestions(
    rooms: list[ChatRoomFact],
    faq: list[ChatFaqFact],
    profile: ChatKostProfile | None,
    *,
    exclude_keys: Iterable[str] = (),
    recent_texts: Iterable[str] = (),
) -> list[str]:
    """Up to four pills, only from topics that have data in this request, one per group (R4.1-R4.5)."""
    excluded = set(exclude_keys)
    recent = {normalized(text) for text in recent_texts}
    chosen: list[str] = []
    groups: set[str] = set()
    for pill in candidate_suggestions(rooms, faq, profile):
        if pill.key in excluded or pill.group in groups or normalized(pill.text) in recent:
            continue
        chosen.append(pill.text)
        groups.add(pill.group)
        if len(chosen) == MAX_SUGGESTIONS:
            break
    return chosen
