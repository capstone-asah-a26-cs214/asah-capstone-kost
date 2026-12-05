"""Knowledge-base chunks for chatbot retrieval (spec chatbot-rag, R1.5 to R1.7).

kost-web sends rooms, FAQ, and the kost profile with every POST /chat; kost-ml
turns them into short Indonesian text chunks here. site.address is never a chunk: the
location chunk (R1.11) is a fixed sentence without the address, and it never reaches Gemini.
"""

from __future__ import annotations

import hashlib
import json
import re
import unicodedata
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, timezone
from typing import Literal

from app.schemas.chat import ChatFaqFact, ChatKostProfile, ChatRoomFact, ChatSiteFact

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

# chatbot-rag R1.8 (round 2, 3 December 2026): one natural sentence per shared facility, keyed by
# the labels kost-web sends (web/lib/schemas/kost-profile.ts). A label not listed here gets the
# generic sentence. No sentence ever says a facility is missing (R1.10).
# chatbot-conversation R19.3 (4 December 2026): a shared facility serves every tenant, so the
# sentence says so ("untuk semua penghuni"), which keeps Gemini from answering it per room.
SHARED_FACILITY_SENTENCES: dict[str, str] = {
    "parkir mobil": "Kost ini punya parkir mobil untuk semua penghuni.",
    "ruang jemur": "Kost ini punya ruang jemur pakaian untuk semua penghuni.",
    "dispenser bersama": "Kost ini punya dispenser air minum bersama untuk semua penghuni.",
    "dekat minimarket / warung": "Kost ini dekat minimarket atau warung.",
    "ruang tamu bersama": "Kost ini punya ruang tamu bersama untuk semua penghuni.",
    "tv bersama": "Kost ini punya TV bersama untuk semua penghuni.",
    "ruang cuci": "Kost ini punya ruang cuci untuk semua penghuni.",
    "parkir motor": "Kost ini punya parkir motor untuk semua penghuni.",
    "wi-fi bersama": "Kost ini punya Wi-Fi bersama untuk semua penghuni.",
    "cctv": "Kost ini dipasang CCTV.",
    "kunci gerbang untuk penghuni": "Semua penghuni kost ini mendapat kunci gerbang.",
}

# A room summary per facility skips air conditioning: room_summary:ac already covers it.
_SKIPPED_ROOM_FACILITIES = frozenset({"ac"})

_SLUG_SEPARATOR = re.compile(r"[^a-z0-9]+")


def slug(label: str) -> str:
    """"Wi-Fi bersama" -> "wi-fi-bersama"; used in chunk ids, never shown to visitors."""
    ascii_text = unicodedata.normalize("NFKD", label.casefold()).encode("ascii", "ignore").decode("ascii")
    return _SLUG_SEPARATOR.sub("-", ascii_text).strip("-") or "fasilitas"


def in_sentence(label: str) -> str:
    """A label inside a sentence: "Kamar mandi dalam" -> "kamar mandi dalam"; "Wi-Fi", "TV", "CCTV" stay."""
    text = label.strip()
    first_word = text.split(" ", 1)[0]
    if first_word[:1].isupper() and first_word[1:] == first_word[1:].lower() and "-" not in first_word:
        return text[:1].lower() + text[1:]
    return text


def shared_facility_sentence(label: str) -> str:
    return SHARED_FACILITY_SENTENCES.get(
        label.strip().casefold(), f"Kost ini punya {in_sentence(label)} untuk semua penghuni."
    )


_KEY_SEPARATOR = re.compile(r"[^a-z0-9]+")


def facility_key(label: str) -> list[str]:
    """The words of a facility name: casefolded, accents dropped, punctuation read as a space.

    "Wi-Fi bersama" -> ["wi", "fi", "bersama"]; "  Parkir  " -> ["parkir"].
    """
    ascii_text = unicodedata.normalize("NFKD", label.casefold()).encode("ascii", "ignore").decode("ascii")
    return _KEY_SEPARATOR.sub(" ", ascii_text).split()


def is_shared_facility(label: str, shared_labels: list[str] | tuple[str, ...]) -> bool:
    """chatbot-conversation R19.1: a room facility that is really one of the kost's shared facilities.

    True when the room facility's name, written without spaces, equals the shared facility's name
    without spaces, or equals the first whole words of it: "Parkir" and "Parkir motor", "wifi" and
    "Wi-Fi bersama", "TV" and "TV bersama". Written from that principle, not from a test set. There
    is no other loose matching, so "Parki" (a typo) or "Parkiran" are not shared facilities.
    """
    compact = "".join(facility_key(label))
    if not compact:
        return False
    for shared in shared_labels:
        words = facility_key(shared)
        if any("".join(words[:end]) == compact for end in range(1, len(words) + 1)):
            return True
    return False


def room_facilities(room: ChatRoomFact, profile: ChatKostProfile | None) -> list[str]:
    """The room's own facilities: the ones that are shared facilities of the kost left out (R19.2)."""
    if profile is None or not profile.shared_facilities:
        return list(room.facilities)
    return [label for label in room.facilities if not is_shared_facility(label, profile.shared_facilities)]


def shared_facility_source_id(label: str) -> str:
    return f"shared-{slug(label)}"


def room_facility_source_id(label: str) -> str:
    return f"facility-{slug(label)}"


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


def is_available(room: ChatRoomFact) -> bool:
    """Available and confirmed: never simulated, never unconfirmed (chatbot-conversation R16.1)."""
    return room.status == "available" and not room.is_status_simulated


def _not_available_counts(rooms: list[ChatRoomFact]) -> tuple[int, int]:
    """(occupied, unconfirmed) among these rooms; their codes are never written (R16.5)."""
    occupied = sum(1 for room in rooms if is_status_confirmed(room) and room.status == "occupied")
    unconfirmed = sum(1 for room in rooms if not is_status_confirmed(room))
    return occupied, unconfirmed


def status_text(room: ChatRoomFact) -> str:
    if not is_status_confirmed(room):
        return "belum terkonfirmasi"
    return "tersedia" if room.status == "available" else "terisi"


# catalog-reach R5.3: Waktu Indonesia Barat is a fixed UTC+7 (no daylight saving), as in kost-web
# (lib/server/day.ts), so no time zone database is needed in the image.
WIB = timezone(timedelta(hours=7))

MONTHS_ID = (
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
)


def wib_today() -> date:
    return datetime.now(WIB).date()


def format_date_id(value: date) -> str:
    """"12 Januari 2027"."""
    return f"{value.day} {MONTHS_ID[value.month - 1]} {value.year}"


def soon_available_date(room: ChatRoomFact, today: date | None = None) -> date | None:
    """catalog-reach R5.3: the date of an occupied room with a real status, from today (WIB) on.

    Any other room, a past date, or no date gives None, and the field is ignored.
    """
    if room.available_from is None or room.status != "occupied" or room.is_status_simulated:
        return None
    return room.available_from if room.available_from >= (today or wib_today()) else None


def soon_available_sentence(room: ChatRoomFact, today: date | None = None) -> str | None:
    """R5.5: "Kamar A-2 tersedia mulai 12 Januari 2027.", or None."""
    when = soon_available_date(room, today)
    return None if when is None else f"Kamar {room.code} tersedia mulai {format_date_id(when)}."


def status_sentence_text(room: ChatRoomFact, today: date | None = None) -> str:
    """R5.8: the status as the R24 sentence writes it: "terisi, tersedia mulai 12 Januari 2027" for a
    room that is soon available, otherwise status_text."""
    when = soon_available_date(room, today)
    if when is None:
        return status_text(room)
    return f"{status_text(room)}, tersedia mulai {format_date_id(when)}"


def format_rupiah(value: int) -> str:
    return "Rp" + f"{value:,}".replace(",", ".")


def format_number(value: float) -> str:
    """At most two decimals, no trailing zeros, a comma as the decimal mark: 3.0 -> "3", 2.5 -> "2,5"."""
    text = f"{round(value, 2):.2f}".rstrip("0").rstrip(".")
    return text.replace(".", ",")


def room_area(room: ChatRoomFact) -> float | None:
    """chatbot-conversation R22.1: length times width, rounded to two decimals; None unless both are known."""
    if room.length_m is None or room.width_m is None:
        return None
    return round(room.length_m * room.width_m, 2)


def size_phrase(room: ChatRoomFact) -> str | None:
    """"3 x 4 m (12 m²)", or None when the size is not recorded."""
    area = room_area(room)
    if area is None or room.length_m is None or room.width_m is None:
        return None
    return f"{format_number(room.length_m)} x {format_number(room.width_m)} m ({format_number(area)} m²)"


def size_text(room: ChatRoomFact) -> str:
    """R22.3: "ukuran 3 x 4 m (12 m²)" or "ukuran belum tercatat"."""
    phrase = size_phrase(room)
    return f"ukuran {phrase}" if phrase is not None else "ukuran belum tercatat"


def faq_source_id(index: int) -> str:
    """The id of the FAQ entry at this position of request.faq, counted from 1."""
    return f"faq-{index + 1:02d}"


def _room_chunk(room: ChatRoomFact, profile: ChatKostProfile | None = None) -> Chunk:
    name = f" ({room.name})" if room.name else ""
    ac = "ber-AC" if room.has_ac else "tanpa AC"
    price = (
        f"Harga sewa {format_rupiah(room.monthly_price)} per bulan."
        if room.monthly_price is not None
        else "Harga sewa belum tercatat."
    )
    own = room_facilities(room, profile)
    facilities = ", ".join(own) if own else "belum tercatat"
    text = (
        f"Kamar {room.code}{name}: tipe {room.room_type}, {ac}, {HOUSE_TEXT[room.house_location]}. "
        f"{price} U{size_text(room)[1:]}. Fasilitas kamar: {facilities}. Status: {status_text(room)}."
    )
    soon = soon_available_sentence(room)
    if soon is not None:
        # catalog-reach R5.5: an occupied room that is soon available says when.
        text = f"{text} {soon}"
    return Chunk("room", room.code, text, (room.code,))


def _faq_chunk(index: int, entry: ChatFaqFact) -> Chunk:
    label = FAQ_TOPIC_LABELS.get(entry.topic, entry.topic)
    text = f"Aturan dan info kost, topik {label}. Pertanyaan: {entry.question} Jawaban: {entry.answer}"
    return Chunk("faq", faq_source_id(index), text)


def faq_chunk(index: int, entry: ChatFaqFact) -> Chunk:
    """The chunk of the FAQ entry at this position of request.faq (same key as in build_chunks)."""
    return _faq_chunk(index, entry)


def gender_chunk(profile: ChatKostProfile) -> Chunk:
    return Chunk("profile", "gender", f"Jenis kost: {GENDER_TEXT[profile.gender]}.")


def _profile_chunks(profile: ChatKostProfile) -> list[Chunk]:
    chunks = [gender_chunk(profile)]
    seen: set[str] = set()
    for label in profile.shared_facilities:
        source_id = shared_facility_source_id(label)
        if source_id in seen:
            continue
        seen.add(source_id)
        chunks.append(Chunk("profile", source_id, shared_facility_sentence(label)))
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


def _available_codes(rooms: list[ChatRoomFact]) -> tuple[str, ...]:
    return tuple(room.code for room in rooms if is_available(room))


def _ac_group(label: str, rooms: list[ChatRoomFact]) -> str:
    """R16.6: "Kamar ber-AC tersedia: A-1. 3 kamar ber-AC lain sedang terisi." Never an occupied code."""
    available = _available_codes(rooms)
    occupied, unconfirmed = _not_available_counts(rooms)
    other = " lain" if available else ""
    parts = [f"Kamar {label} tersedia: {', '.join(available) or 'tidak ada'}."]
    if occupied:
        parts.append(f"{occupied} kamar {label}{other} sedang terisi.")
    if unconfirmed:
        parts.append(f"{unconfirmed} kamar {label}{other} belum terkonfirmasi statusnya.")
    return " ".join(parts)


def _price_range(rooms: list[ChatRoomFact]) -> str | None:
    prices = sorted(room.monthly_price for room in rooms if room.monthly_price is not None)
    if not prices:
        return None
    if prices[0] == prices[-1]:
        return format_rupiah(prices[0])
    return f"{format_rupiah(prices[0])} sampai {format_rupiah(prices[-1])}"


def _summary_chunks(rooms: list[ChatRoomFact], profile: ChatKostProfile | None = None) -> list[Chunk]:
    """chatbot-rag R1.13: room summaries name available rooms only; the others are counted."""
    codes = _available_codes(rooms)
    with_ac = [room for room in rooms if room.has_ac]
    without_ac = [room for room in rooms if not room.has_ac]
    chunks = [
        Chunk(
            "room_summary",
            "ac",
            f"Ringkasan kamar ber-AC dan tanpa AC. {_ac_group('ber-AC', with_ac)} {_ac_group('tanpa AC', without_ac)}",
            codes,
        )
    ]
    occupied, unconfirmed = _not_available_counts(rooms)
    # catalog-reach R5.5-R5.6: occupied rooms that are soon available are named only with their date,
    # apart from the available ones; the count of occupied rooms does not change.
    soon_rooms = [room for room in rooms if soon_available_date(room) is not None]
    soon_text = (
        " Segera tersedia: " + " ".join(soon_available_sentence(room) or "" for room in soon_rooms)
        if soon_rooms
        else ""
    )
    chunks.append(
        Chunk(
            "room_summary",
            "availability",
            "Ringkasan ketersediaan kamar kosong. "
            f"Tersedia: {', '.join(codes) or 'tidak ada'}. "
            f"Terisi: {occupied} kamar. "
            f"Belum terkonfirmasi: {unconfirmed} kamar.{soon_text}",
            codes + tuple(room.code for room in soon_rooms),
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
    chunks.append(size_summary_chunk(rooms))
    chunks.extend(room_facility_chunks(rooms, profile))
    return chunks


SIZE_SUMMARY_KEY = "room_summary:size"


def size_summary_chunk(rooms: list[ChatRoomFact]) -> Chunk:
    """chatbot-conversation R22.4: the size range of the available rooms and counts, never an
    occupied or unconfirmed code (R16.6)."""
    available = [room for room in rooms if is_available(room)]
    sized = sorted(
        (room for room in available if room_area(room) is not None),
        key=lambda room: (room_area(room) or 0.0, room.code),
    )
    unsized = len(available) - len(sized)
    if sized:
        smallest = size_phrase(sized[0])
        largest = size_phrase(sized[-1])
        if smallest == largest:
            parts = [f"Ringkasan ukuran kamar tersedia: {smallest}."]
        else:
            parts = [f"Ringkasan ukuran kamar tersedia: dari {smallest} sampai {largest}."]
        if unsized:
            parts.append(f"{unsized} kamar tersedia belum tercatat ukurannya.")
    else:
        parts = ["Ringkasan ukuran kamar: ukuran kamar tersedia belum tercatat."]
    others = [room for room in rooms if not is_available(room) and room_area(room) is not None]
    if others:
        parts.append(f"{len(others)} kamar yang tidak tersedia juga tercatat ukurannya.")
    return Chunk("room_summary", "size", " ".join(parts), tuple(room.code for room in sized))


def room_facility_labels(rooms: list[ChatRoomFact], profile: ChatKostProfile | None = None) -> list[str]:
    """Room facility labels in order of first appearance, one per slug, air conditioning and the
    kost's shared facilities skipped (R19.2)."""
    labels: list[str] = []
    seen: set[str] = set()
    for room in rooms:
        for label in room_facilities(room, profile):
            key = slug(label)
            if label.strip().casefold() in _SKIPPED_ROOM_FACILITIES or key in seen:
                continue
            seen.add(key)
            labels.append(label.strip())
    return labels


def rooms_with_facility(rooms: list[ChatRoomFact], label: str) -> list[ChatRoomFact]:
    key = slug(label)
    return [room for room in rooms if any(slug(item) == key for item in room.facilities)]


def room_facility_chunks(rooms: list[ChatRoomFact], profile: ChatKostProfile | None = None) -> list[Chunk]:
    """chatbot-rag R1.9 and R1.13: the available rooms with a facility, and a count of the others.

    Never a list of rooms without it, and never the code of an occupied or unconfirmed room.
    """
    chunks: list[Chunk] = []
    for label in room_facility_labels(rooms, profile):
        holders = rooms_with_facility(rooms, label)
        codes = _available_codes(holders)
        occupied, unconfirmed = _not_available_counts(holders)
        name = in_sentence(label)
        other = " lain" if codes else ""
        if codes:
            parts = [f"Kamar tersedia dengan {name}: {', '.join(codes)}."]
        else:
            parts = [f"Belum ada kamar tersedia dengan {name}."]
        if occupied:
            parts.append(f"{occupied} kamar{other} dengan {name} sedang terisi.")
        if unconfirmed:
            parts.append(f"{unconfirmed} kamar{other} dengan {name} belum terkonfirmasi statusnya.")
        chunks.append(Chunk("room_summary", room_facility_source_id(label), " ".join(parts), codes))
    return chunks


def _all_and_some(labels_per_room: list[list[str]]) -> tuple[list[str], list[str]]:
    """Facility labels held by every room, and by only some rooms, in order of first appearance."""
    order: list[str] = []
    label_of: dict[str, str] = {}
    count: dict[str, int] = {}
    for labels in labels_per_room:
        seen: set[str] = set()
        for label in labels:
            key = slug(label)
            if key in seen:
                continue
            seen.add(key)
            if key not in label_of:
                label_of[key] = label.strip()
                order.append(key)
            count[key] = count.get(key, 0) + 1
    every = [label_of[key] for key in order if count[key] == len(labels_per_room)]
    some = [label_of[key] for key in order if count[key] < len(labels_per_room)]
    return every, some


def facility_overview_chunk(rooms: list[ChatRoomFact], profile: ChatKostProfile | None) -> Chunk | None:
    """chatbot-rag R1.12: one summary of the recorded facilities, never a statement that one is missing.

    Air conditioning is counted from `has_ac`, so a room's "AC" label is not counted twice.
    """
    labels_per_room = []
    for room in rooms:
        labels = [
            label
            for label in room_facilities(room, profile)
            if label.strip().casefold() not in _SKIPPED_ROOM_FACILITIES
        ]
        if room.has_ac:
            labels.insert(0, "AC")
        labels_per_room.append(labels)
    every, some = _all_and_some(labels_per_room) if rooms else ([], [])
    shared: list[str] = []
    if profile is not None:
        seen: set[str] = set()
        for label in profile.shared_facilities:
            if slug(label) not in seen:
                seen.add(slug(label))
                shared.append(in_sentence(label))
    if not (every or some or shared):
        return None
    parts = ["Ringkasan fasilitas yang tercatat di katalog."]
    if every:
        parts.append(f"Fasilitas di semua kamar: {', '.join(every)}.")
    if some:
        parts.append(f"Fasilitas di sebagian kamar: {', '.join(some)}.")
    if shared:
        parts.append(f"Fasilitas bersama kost: {', '.join(shared)}.")
    return Chunk("room_summary", "facilities", " ".join(parts))


# chatbot-rag R1.11: the retrieval marker of a location question. It holds no address, and
# chat.prepare_chat_plan never sends it to Gemini. It avoids the word "kost", which nearly every
# question holds, so a general question ("info kost dong") does not land on it.
LOCATION_CHUNK_TEXT = "Alamat, lokasi, dan letak di peta Google Maps."
LOCATION_CHUNK_KEY = "profile:location"


def build_chunks(
    rooms: list[ChatRoomFact],
    faq: list[ChatFaqFact],
    profile: ChatKostProfile | None,
    site: ChatSiteFact | None = None,
) -> list[Chunk]:
    chunks = [_room_chunk(room, profile) for room in rooms]
    chunks.extend(_faq_chunk(index, entry) for index, entry in enumerate(faq))
    if profile is not None:
        chunks.extend(_profile_chunks(profile))
    if rooms:
        chunks.extend(_summary_chunks(rooms, profile))
    overview = facility_overview_chunk(rooms, profile)
    if overview is not None:
        chunks.append(overview)
    # The marker only joins a knowledge base that holds something else: an empty knowledge base
    # still builds no index, and the location keywords (chat_location) still answer there.
    if chunks and site is not None and site.address.strip():
        chunks.append(Chunk("profile", "location", LOCATION_CHUNK_TEXT))
    return chunks


def knowledge_base_hash(chunks: list[Chunk]) -> str:
    payload = json.dumps([[chunk.key, chunk.text] for chunk in chunks], ensure_ascii=False)
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()
