"""Frozen copy of the chunking before round 2 of chatbot-conversation (commit 15cb8f4), for evaluation only.

Used by `python -m pipelines.rag_evaluation --baseline-chunking` to report the test results before
the per-facility chunks (spec chatbot-rag R5.12). The application never imports this module: the
live chunking is app.services.knowledge_base.build_chunks.

Differences from the live chunking:
- all shared facilities in one chunk, `profile:shared_facilities`;
- no room-facility summary chunks (`room_summary:facility-*`).
"""

from __future__ import annotations

from app.schemas.chat import ChatFaqFact, ChatKostProfile, ChatRoomFact
from app.services.knowledge_base import (
    FAQ_TOPIC_LABELS,
    GENDER_TEXT,
    HOUSE_TEXT,
    Chunk,
    faq_source_id,
    format_rupiah,
    is_status_confirmed,
    status_text,
)

BASELINE_SHARED_FACILITIES_KEY = "profile:shared_facilities"


def _room_chunk(room: ChatRoomFact) -> Chunk:
    name = f" ({room.name})" if room.name else ""
    ac = "ber-AC" if room.has_ac else "tanpa AC"
    price = (
        f"Harga sewa {format_rupiah(room.monthly_price)} per bulan."
        if room.monthly_price is not None
        else "Harga sewa belum tercatat."
    )
    facilities = ", ".join(room.facilities) if room.facilities else "belum tercatat"
    text = (
        f"Kamar {room.code}{name}: tipe {room.room_type}, {ac}, {HOUSE_TEXT[room.house_location]}. "
        f"{price} Fasilitas kamar: {facilities}. Status: {status_text(room)}."
    )
    return Chunk("room", room.code, text, (room.code,))


def _faq_chunk(index: int, entry: ChatFaqFact) -> Chunk:
    label = FAQ_TOPIC_LABELS.get(entry.topic, entry.topic)
    text = f"Aturan dan info kost, topik {label}. Pertanyaan: {entry.question} Jawaban: {entry.answer}"
    return Chunk("faq", faq_source_id(index), text)


def _profile_chunks(profile: ChatKostProfile) -> list[Chunk]:
    chunks = [Chunk("profile", "gender", f"Jenis kost: {GENDER_TEXT[profile.gender]}.")]
    if profile.shared_facilities:
        chunks.append(
            Chunk(
                "profile",
                "shared_facilities",
                "Fasilitas bersama di kost: " + ", ".join(profile.shared_facilities) + ".",
            )
        )
    if profile.nearest_campus:
        distance = (
            f", jarak sekitar {str(profile.distance_km).replace('.', ',')} km"
            if profile.distance_km is not None
            else ""
        )
        chunks.append(
            Chunk("profile", "nearest_campus", f"Kampus terdekat dari kost: {profile.nearest_campus}{distance}.")
        )
    return chunks


def _codes_with_status(rooms: list[ChatRoomFact]) -> str:
    return ", ".join(f"{room.code} ({status_text(room)})" for room in rooms) or "tidak ada"


def _price_range(rooms: list[ChatRoomFact]) -> str | None:
    prices = sorted(room.monthly_price for room in rooms if room.monthly_price is not None)
    if not prices:
        return None
    if prices[0] == prices[-1]:
        return format_rupiah(prices[0])
    return f"{format_rupiah(prices[0])} sampai {format_rupiah(prices[-1])}"


def _summary_chunks(rooms: list[ChatRoomFact]) -> list[Chunk]:
    codes = tuple(room.code for room in rooms)
    with_ac = [room for room in rooms if room.has_ac]
    without_ac = [room for room in rooms if not room.has_ac]
    chunks = [
        Chunk(
            "room_summary",
            "ac",
            "Ringkasan kamar ber-AC dan tanpa AC. "
            f"Kamar ber-AC: {_codes_with_status(with_ac)}. Kamar tanpa AC: {_codes_with_status(without_ac)}.",
            codes,
        )
    ]
    available = [room.code for room in rooms if is_status_confirmed(room) and room.status == "available"]
    occupied = [room.code for room in rooms if is_status_confirmed(room) and room.status == "occupied"]
    unconfirmed = [room.code for room in rooms if not is_status_confirmed(room)]
    chunks.append(
        Chunk(
            "room_summary",
            "availability",
            "Ringkasan ketersediaan kamar kosong. "
            f"Tersedia: {', '.join(available) or 'tidak ada'}. "
            f"Terisi: {', '.join(occupied) or 'tidak ada'}. "
            f"Belum terkonfirmasi: {', '.join(unconfirmed) or 'tidak ada'}.",
            codes,
        )
    )
    overall = _price_range(rooms)
    if overall is not None:
        parts = [f"Ringkasan harga sewa kamar per bulan: {overall}."]
        ac_range = _price_range(with_ac)
        non_ac_range = _price_range(without_ac)
        if ac_range is not None:
            parts.append(f"Kamar ber-AC {ac_range}.")
        if non_ac_range is not None:
            parts.append(f"Kamar tanpa AC {non_ac_range}.")
        chunks.append(Chunk("room_summary", "price", " ".join(parts), codes))
    return chunks


def build_baseline_chunks(
    rooms: list[ChatRoomFact],
    faq: list[ChatFaqFact],
    profile: ChatKostProfile | None,
) -> list[Chunk]:
    chunks = [_room_chunk(room) for room in rooms]
    chunks.extend(_faq_chunk(index, entry) for index, entry in enumerate(faq))
    if profile is not None:
        chunks.extend(_profile_chunks(profile))
    if rooms:
        chunks.extend(_summary_chunks(rooms))
    return chunks


def baseline_expected(expected: frozenset[str]) -> frozenset[str]:
    """Map round-2 source labels to the chunks that existed before: shared-* to the joined
    chunk, room_summary:facility-* dropped (R5.12)."""
    mapped: set[str] = set()
    for key in expected:
        if key.startswith("profile:shared-"):
            mapped.add(BASELINE_SHARED_FACILITIES_KEY)
        elif key.startswith("room_summary:facility-"):
            continue
        else:
            mapped.add(key)
    return frozenset(mapped)
