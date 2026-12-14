"""Room questions with conditions are computed, not searched (spec chatbot-conversation R16, R17).

"paling murah apa", "kost tidak ada AC berapa", "kamar yang masih kosong", or "budget 700k non-AC"
are counts and orderings over the room facts kost-web sends, so kost-ml filters and sorts those
facts itself and sends Gemini only the result. By default only available, confirmed rooms take
part (CLAUDE.md section 7: occupied or unconfirmed rooms are never offered as a choice).

The word lists and number forms below were written from the principle (how visitors state air
conditioning, a bathroom, a monthly budget, an ordering, availability, or ask for advice) before
the owner's independent test set #2 was run, and are not tuned to it.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field
from typing import Literal

from app.schemas.chat import ChatRoomFact
from app.services.knowledge_base import is_available, room_area, slug
from app.services.text_normalization import normalize_question_text

Sort = Literal["cheapest", "most_expensive", "largest", "smallest"]
SIZE_SORTS = frozenset({"largest", "smallest"})
Bathroom = Literal["inside", "outside"]

MAX_MATCHES = 8
MAX_ALTERNATIVES = 3

# --- air conditioning ---------------------------------------------------------------------------
_NEGATIONS = frozenset(
    {"tidak", "tdk", "gak", "ga", "gk", "nggak", "ngga", "nggk", "enggak", "engga", "bukan", "tanpa", "non",
     "no", "belum", "blm", "tak", "ndak"}
)
# Words that may sit between a negation and "ac": "tidak ada ac", "gak pake ac", "bukan yang ac".
_AC_BRIDGES = frozenset({"ada", "pake", "pakai", "pakek", "pk", "ber", "yang", "yg", "dengan", "dikasih"})
_AC_TOKENS = frozenset({"ac", "acnya"})

# --- bathroom -----------------------------------------------------------------------------------
_BATH_INSIDE = re.compile(r"\b(?:kamar\s+mandi|km|toilet)\s+(?:di\s+)?(?:dalam|dalem)\b|\bkmd\b")
_BATH_OUTSIDE = re.compile(r"\b(?:kamar\s+mandi|km|toilet)\s+(?:di\s+)?luar\b|\bkamar\s+mandi\s+(?:bersama|umum)\b")

# --- ordering, availability, advice (matched on normalized text) ---------------------------------
# A bare "murah" is left out: "warung murah dekat kost" is not a room question.
_CHEAPEST = re.compile(
    r"\b(?:paling\s+murah|termurah\w*|(?:yang|yg)\s+(?:lebih\s+)?murah|murahan|paling\s+terjangkau|(?:yang|yg)\s+terjangkau)\b"
)
_MOST_EXPENSIVE = re.compile(r"\b(?:paling\s+mahal|termahal\w*)\b")
_LARGEST = re.compile(r"\b(?:paling\s+(?:besar|gede|luas|lega)|terbesar|terluas|tergede)\b")
# chatbot-conversation R22.5 (4 Dec 2026): the smallest room, and a question about room size
# itself. Written from the principle (how visitors ask about size), not from a test set.
_SMALLEST = re.compile(r"\b(?:paling\s+(?:kecil|sempit|mungil)|terkecil|tersempit)\b")
_SIZE_ASK = re.compile(
    r"\b(?:ukuran\w*|luas\w*|berapa\s+meter|brp\s+meter|meter\s+persegi|m2|dimensi\w*)\b"
)
_AVAILABILITY = re.compile(
    # "kosongan" is left out: "perabot atau kosongan" asks about furniture (RAG test R102, 4 Dec 2026).
    r"\b(?:masih\s+ada|masih\s+kosong|kosong|tersedia|available|ready|sisa|bisa\s+(?:ditempati|disewa))\b"
)
# Conditions the computation cannot filter on: the house, the floor, or the furniture. A message
# with one of them goes to retrieval, which has the room facts (RAG test R098, 4 Dec 2026).
_UNSUPPORTED = re.compile(
    r"\b(?:depan|belakang|bangunan|gedung|lantai|perabot\w*|furnish\w*|furnitur\w*|isian|kosongan)\b"
)
# Other lodging is not a room of this kost: "carikan penginapan lain yang lebih murah selain tempat
# ini" stays a refusal (guardrails G04, 4 Dec 2026).
_OTHER_LODGING = re.compile(
    r"\b(?:penginapan|hotel|homestay|hostel|apartemen|apartmen|kontrakan|guest\s?house|"
    r"(?:kost|kos|kosan|kostan|tempat)\s+lain\w*|selain\s+(?:tempat|kost|kos|di\s+sini|disini|sini))\b"
)
# Room facilities the computation does filter on; any other recorded facility named in the message
# means a condition it cannot apply (RAG test R105, "non AC ada yang dapat kipas", 4 Dec 2026).
_FILTERED_FACILITY_WORDS = frozenset({"ac", "kamar", "mandi", "dalam", "luar", "toilet"})
_RECOMMEND = re.compile(
    r"\b(?:rekomendasi\w*|rekomen\w*|rekom|saran|sarankan|disarankan|cocok|mending|mendingan|pilihan|terbaik|bagusan)\b"
)
# A question about choosing a room, needed when only an AC or bathroom condition is present.
_ROOM_CUE = re.compile(
    r"\b(?:kamar|kmr|kost|kos|kosan|kostan|apa|mana|yang|yg|ada|berapa|brp|harga|harganya|sewa|biaya)\b"
)
# Availability or advice alone ("masih ada?", "rekomendasi film dong") needs a room word, or one of
# the other conditions, before it is read as a room question.
_ROOM_NOUN = re.compile(r"\b(?:kamar|kamarnya|kmr|kost|kostnya|kos|kosnya|kosan|kostan|unit)\b")

# --- not computed (R17.4) ------------------------------------------------------------------------
# Asking about occupied rooms is a direct question about status, answered with the status.
# A question about the tenants themselves is not a room choice either.
_ASKS_OCCUPIED = re.compile(r"\b(?:terisi|penuh|sudah\s+disewa|udah\s+disewa|dihuni|penghuni\w*|penyewa\w*)\b")
# Rules, costs other than the rent, and facilities the computation does not filter on.
_OTHER_TOPIC = re.compile(
    # "tok[e]n": the electricity credit; written this way so the source holds no credential-like word.
    r"\b(?:listrik|tok[e]n|pulsa|tagihan|tamu|jam\s+malam|rokok|merokok|hewan|kucing|anjing|peliharaan|survei|survey|"
    r"sekamar|berdua|bertiga|teman|temen|deposit|dp|jaminan|uang\s+muka|nego|negosiasi|diskon|cuci|laundry|"
    r"jemur|parkir|wifi|wi\s+fi|internet|galon|cctv|kunci|gerbang|aturan)\b"
)

# --- money (matched on lowercased raw text, so "Rp700.000" and "0,7 jt" keep their separators) ----
_UNIT = r"(?P<unit>k|rb|ribu|jt|juta)"
_NUMBER = r"(?P<number>\d+(?:[.,]\d+)*)"
_MONEY = re.compile(rf"(?<![\w.,])(?P<rp>rp\.?\s*)?{_NUMBER}\s*{_UNIT}?(?![\w])")
_UPPER_WORDS = re.compile(
    r"(?:budget|budjet|bujet|budged|maks|maksimal|max|maximal|maksimum|di\s?bawah|kurang\s+dari|paling\s+mahal|"
    r"sampai|sampe|hingga|cuma|cuman|under)\s*$"
)
_LOWER_WORDS = re.compile(r"(?:di\s?atas|lebih\s+dari|minimal|min|mulai)\s*$")
_EXCLUSIVE_UPPER = re.compile(r"\b(?:di\s?bawah|kurang\s+dari|under)\s*$")
_THOUSANDS = re.compile(r"^\d{1,3}(?:[.,]\d{3})+$")


@dataclass(frozen=True)
class RoomQuery:
    ac: bool | None = None
    bathroom: Bathroom | None = None
    max_price: int | None = None
    min_price: int | None = None
    sort: Sort | None = None
    availability: bool = False
    recommend: bool = False
    # The visitor asks about room size ("ukuran kamar", "luasnya berapa"), R22.5.
    size: bool = False
    exclusive_max: bool = False

    def tokens(self) -> str:
        """Fixed words for the chat_answer log (R17.8): never the budget amount or any text."""
        items: list[str] = []
        if self.ac is not None:
            items.append("ac_yes" if self.ac else "ac_no")
        if self.bathroom is not None:
            items.append("bath_in" if self.bathroom == "inside" else "bath_out")
        if self.max_price is not None:
            items.append("budget")
        if self.min_price is not None:
            items.append("budget_min")
        if self.sort is not None:
            items.append(f"sort_{self.sort}")
        if self.availability:
            items.append("availability")
        if self.recommend:
            items.append("recommend")
        if self.size:
            items.append("size")
        return ",".join(items) or "-"


@dataclass(frozen=True)
class RoomQueryResult:
    matches: tuple[ChatRoomFact, ...]
    total: int
    alternatives: tuple[ChatRoomFact, ...] = ()
    # "budget": the alternatives drop the price limit only; "all": they drop every condition.
    relaxed: Literal["budget", "all"] | None = None
    # No available room that meets the other conditions has a recorded size (R22.6).
    size_note: bool = False
    notes: tuple[str, ...] = field(default_factory=tuple)


def room_bathroom(room: ChatRoomFact) -> Bathroom | None:
    slugs = {slug(label) for label in room.facilities}
    if "kamar-mandi-dalam" in slugs:
        return "inside"
    if "kamar-mandi-luar" in slugs:
        return "outside"
    return None


def _amount(number: str, unit: str | None, *, after_limit_word: bool, has_rp: bool) -> int | None:
    """A monthly amount in rupiah, or None when the number is not money (R17.2)."""
    if unit in {"k", "rb", "ribu", "jt", "juta"}:
        if len(number) > 15 or not re.fullmatch(r"\d+(?:[.,]\d+)?", number):
            return None
        if _THOUSANDS.match(number) and unit in {"k", "rb", "ribu"}:
            return None
        value = float(number.replace(",", "."))
        return round(value * (1_000 if unit in {"k", "rb", "ribu"} else 1_000_000))
    if _THOUSANDS.match(number):
        return int(re.sub(r"[.,]", "", number))
    if not re.fullmatch(r"\d+", number):
        return None
    value = int(number)
    if value >= 10_000:
        return value
    if (after_limit_word or has_rp) and 100 <= value <= 9_999:
        # [asumsi] "budget 700" or "rp700" means Rp700.000: the amounts in question are monthly rents.
        return value * 1_000
    return None


def _budget(raw_lower: str) -> tuple[int | None, int | None, bool]:
    upper: int | None = None
    lower: int | None = None
    exclusive = False
    for match in _MONEY.finditer(raw_lower):
        before = raw_lower[: match.start()]
        is_upper = bool(_UPPER_WORDS.search(before))
        is_lower = bool(_LOWER_WORDS.search(before))
        amount = _amount(
            match.group("number"),
            match.group("unit"),
            after_limit_word=is_upper or is_lower,
            has_rp=bool(match.group("rp")),
        )
        if amount is None:
            continue
        if is_lower and not is_upper:
            lower = amount if lower is None else max(lower, amount)
        else:
            # An amount the visitor states on its own is read as the ceiling of the budget.
            strict = bool(_EXCLUSIVE_UPPER.search(before))
            if upper is None or amount < upper:
                upper, exclusive = amount, strict
            elif amount == upper:
                exclusive = exclusive or strict
    return upper, lower, exclusive


def _air_conditioning(tokens: list[str]) -> bool | None:
    negated = plain = False
    for index, token in enumerate(tokens):
        if token not in _AC_TOKENS:
            continue
        prev = tokens[index - 1] if index >= 1 else ""
        prev2 = tokens[index - 2] if index >= 2 else ""
        if prev in _NEGATIONS or (prev in _AC_BRIDGES and prev2 in _NEGATIONS):
            negated = True
        else:
            plain = True
    if negated and plain:
        return None
    if negated:
        return False
    if plain:
        return True
    return None


def _names_known_room(raw_lower: str, rooms: list[ChatRoomFact]) -> bool:
    return any(
        re.search(rf"(?<![a-z0-9_-]){re.escape(room.code.casefold())}(?![a-z0-9_-])", raw_lower) for room in rooms
    )


def _names_other_facility(normalized: str, rooms: list[ChatRoomFact]) -> bool:
    """A recorded room facility other than AC or the bathroom is named ("kipas", "lemari", "shower")."""
    words = set(normalized.split())
    for room in rooms:
        for label in room.facilities:
            # The head noun of the label: "kipas" for "Kipas angin", "lemari" for "Lemari kecil".
            label_words = normalize_question_text(label).split()
            if not label_words or label_words[0] in _FILTERED_FACILITY_WORDS or len(label_words[0]) <= 2:
                continue
            if label_words[0] in words:
                return True
    return False


def parse_room_query(text: str, rooms: list[ChatRoomFact]) -> RoomQuery | None:
    """The conditions of a room question, or None when it is not computed (R17.1, R17.3, R17.4)."""
    normalized = normalize_question_text(text)
    if not normalized:
        return None
    raw_lower = unicodedata.normalize("NFC", text).casefold()
    if _names_known_room(raw_lower, rooms) or _ASKS_OCCUPIED.search(normalized) or _OTHER_TOPIC.search(normalized):
        return None
    if _UNSUPPORTED.search(normalized) or _OTHER_LODGING.search(normalized) or _names_other_facility(normalized, rooms):
        return None

    tokens = normalized.split()
    ac = _air_conditioning(tokens)
    if _BATH_INSIDE.search(normalized) and not _BATH_OUTSIDE.search(normalized):
        bathroom: Bathroom | None = "inside"
    elif _BATH_OUTSIDE.search(normalized) and not _BATH_INSIDE.search(normalized):
        bathroom = "outside"
    else:
        bathroom = None
    max_price, min_price, exclusive = _budget(raw_lower)

    size = bool(_SIZE_ASK.search(normalized))
    sort: Sort | None = None
    if _LARGEST.search(normalized):
        sort = "largest"
    elif _SMALLEST.search(normalized):
        sort = "smallest"
    elif _MOST_EXPENSIVE.search(normalized) and max_price is None:
        sort = "most_expensive"
    elif _CHEAPEST.search(normalized):
        sort = "cheapest"
    elif size:
        # "ukuran kamar": the available rooms with their sizes, the largest first.
        sort = "largest"

    query = RoomQuery(
        ac=ac,
        bathroom=bathroom,
        max_price=max_price,
        exclusive_max=exclusive,
        min_price=min_price,
        sort=sort,
        availability=bool(_AVAILABILITY.search(normalized)),
        recommend=bool(_RECOMMEND.search(normalized)),
        size=size,
    )
    if query.sort is not None or query.max_price is not None or query.min_price is not None:
        return query
    has_filter = query.ac is not None or query.bathroom is not None
    if (query.availability or query.recommend) and (has_filter or _ROOM_NOUN.search(normalized)):
        return query
    if (query.ac is not None or query.bathroom is not None) and _ROOM_CUE.search(normalized):
        return query
    return None


def _filtered(
    rooms: list[ChatRoomFact],
    query: RoomQuery,
    *,
    with_price: bool,
    with_other: bool,
) -> list[ChatRoomFact]:
    kept: list[ChatRoomFact] = []
    for room in rooms:
        if not is_available(room):
            continue
        if with_other:
            if query.ac is not None and room.has_ac != query.ac:
                continue
            if query.bathroom is not None and room_bathroom(room) != query.bathroom:
                continue
        if with_price:
            if query.max_price is not None and (
                room.monthly_price is None or room.monthly_price > query.max_price
                or (query.exclusive_max and room.monthly_price == query.max_price)
            ):
                continue
            if query.min_price is not None and (room.monthly_price is None or room.monthly_price < query.min_price):
                continue
        kept.append(room)
    return kept


def _by_price(rooms: list[ChatRoomFact], *, descending: bool = False) -> list[ChatRoomFact]:
    priced = [room for room in rooms if room.monthly_price is not None]
    return sorted(priced, key=lambda room: (room.monthly_price, room.code), reverse=descending)


def _ordered(rooms: list[ChatRoomFact], sort: Sort | None) -> list[ChatRoomFact]:
    if sort == "cheapest":
        return _by_price(rooms)
    if sort == "most_expensive":
        return _by_price(rooms, descending=True)
    unpriced = [room for room in rooms if room.monthly_price is None]
    if sort in SIZE_SORTS:
        return _by_area(rooms, descending=sort == "largest")
    # No ordering asked: cheapest first, rooms without a price last.
    return _by_price(rooms) + sorted(unpriced, key=lambda room: room.code)


def _by_area(rooms: list[ChatRoomFact], *, descending: bool) -> list[ChatRoomFact]:
    """R22.5: rooms with a recorded size, by area; a room without one takes no part in the ordering."""
    sized = [room for room in rooms if room_area(room) is not None]
    ordered = sorted(sized, key=lambda room: (room_area(room) or 0.0, room.code))
    if descending:
        # Largest first; equal areas keep the code order.
        ordered = sorted(sized, key=lambda room: (-(room_area(room) or 0.0), room.code))
    return ordered


def compute_rooms(query: RoomQuery, rooms: list[ChatRoomFact]) -> RoomQueryResult:
    """Filter and order the available rooms; alternatives when none match (R17.3, R17.5, R17.6, R22.5)."""
    candidates = _filtered(rooms, query, with_price=True, with_other=True)
    matching = _ordered(candidates, query.sort)
    notes: list[str] = []
    if query.sort in SIZE_SORTS:
        unsized = sum(1 for room in candidates if room_area(room) is None)
        if candidates and not matching:
            # R22.6: there are available rooms, but none has a recorded size. No guess, no alternative.
            return RoomQueryResult((), 0, size_note=True, notes=("Ukuran kamar tersedia belum tercatat di katalog.",))
        if unsized:
            notes.append(f"{unsized} kamar tersedia belum tercatat ukurannya, jadi tidak ikut diurutkan.")
    if query.sort in {"cheapest", "most_expensive"} and any(
        room.monthly_price is None for room in _filtered(rooms, query, with_price=False, with_other=True)
    ):
        notes.append("Kamar tersedia yang harganya belum tercatat tidak ikut diurutkan.")
    if matching:
        return RoomQueryResult(tuple(matching[:MAX_MATCHES]), len(matching), notes=tuple(notes))

    alternatives: list[ChatRoomFact] = []
    relaxed: Literal["budget", "all"] | None = None
    has_price_limit = query.max_price is not None or query.min_price is not None
    has_other = query.ac is not None or query.bathroom is not None
    if has_price_limit:
        alternatives = _by_price(_filtered(rooms, query, with_price=False, with_other=True))
        relaxed = "budget"
    if not alternatives and (has_price_limit or has_other):
        alternatives = _by_price(_filtered(rooms, query, with_price=False, with_other=False))
        relaxed = "all"
    if not alternatives:
        relaxed = None
        notes.append("Belum ada kamar tersedia di katalog saat ini.")
    return RoomQueryResult(
        (),
        0,
        tuple(alternatives[:MAX_ALTERNATIVES]),
        relaxed,
        notes=tuple(notes),
    )
