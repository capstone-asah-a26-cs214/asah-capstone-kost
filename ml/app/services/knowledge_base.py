"""Knowledge-base chunks for chatbot retrieval (spec chatbot-rag, R1.5 to R1.7).

kost-web sends rooms, FAQ, and the kost profile with every POST /chat; kost-ml
turns them into short Indonesian text chunks here. site.address is never a chunk.
"""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from typing import Literal

from app.schemas.chat import ChatFaqFact, ChatKostProfile, ChatRoomFact

ChunkSource = Literal["room", "faq", "profile", "room_summary"]

FAQ_TOPIC_LABELS: dict[str, str] = {
    "jenis_kost": "jenis kost",
    "sekamar_berdua": "tinggal sekamar berdua",
    "jam_malam": "jam malam",
    "tamu": "tamu",
    "merokok": "merokok",
    "hewan": "hewan peliharaan",
    "survei": "survei kamar",
    "akses": "akses jalan",
    "pembayaran": "pembayaran",
    "jaminan": "jaminan",
    "fasilitas": "fasilitas",
    "keamanan": "keamanan",
    "layanan": "layanan pengelola",
    "listrik": "listrik",
    "lainnya": "lainnya",
}

GENDER_TEXT: dict[str, str] = {
    "putra": "kost putra, khusus penghuni laki-laki",
    "putri": "kost putri, khusus penghuni perempuan",
    "campur": "kost campur, untuk penghuni laki-laki dan perempuan",
}

HOUSE_TEXT = {"front": "rumah depan", "back": "rumah belakang"}


@dataclass(frozen=True)
class Chunk:
    source_type: ChunkSource
    source_id: str
    text: str
    # Room codes whose facts belong in the Gemini context when this chunk is retrieved.
    room_codes: tuple[str, ...] = field(default_factory=tuple)

    @property
    def key(self) -> str:
        return f"{self.source_type}:{self.source_id}"


def is_status_confirmed(room: ChatRoomFact) -> bool:
    return not room.is_status_simulated and room.status != "unconfirmed"


def status_text(room: ChatRoomFact) -> str:
    if not is_status_confirmed(room):
        return "belum terkonfirmasi"
    return "tersedia" if room.status == "available" else "terisi"


def format_rupiah(value: int) -> str:
    return "Rp" + f"{value:,}".replace(",", ".")


def faq_source_id(index: int) -> str:
    """The id of the FAQ entry at this position of request.faq, counted from 1."""
    return f"faq-{index + 1:02d}"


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


def build_chunks(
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


def knowledge_base_hash(chunks: list[Chunk]) -> str:
    payload = json.dumps([[chunk.key, chunk.text] for chunk in chunks], ensure_ascii=False)
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()
