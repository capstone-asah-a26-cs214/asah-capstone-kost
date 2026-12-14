"""Conservative, deterministic comparisons. No generation, retrieval or storage."""

from __future__ import annotations

from collections.abc import Iterator
import re
import unicodedata

from app.schemas.answer_audit import AuditFaq, AuditItem, AuditResult, AuditRoom, Topic

UNCERTAIN = re.compile(
    r"\b(?:mungkin|belum tentu|kalau|jika|apabila|seandainya|katanya|belum pasti|tergantung|"
    r"tanya(?:kan)?|cek|konfirmasikan|pastikan|hubungi|silakan)\b"
)
POLICY_NEG = re.compile(r"\b(?:tidak (?:diizinkan|diperbolehkan|boleh)|dilarang|tak boleh|jangan)\b")
POLICY_POS = re.compile(r"\b(?:diizinkan|diperbolehkan|boleh)\b")
TIME = re.compile(r"\b(?:pukul |jam )?([01]?\d|2[0-3])[:.]([0-5]\d)\b")
PRICE = re.compile(r"(?<!\w)rp\.?\s*(\d{1,3}(?:\.\d{3})+|\d+)(?![\w.,]\d|\w)")
FACILITIES = {
    "ac": r"ac", "private_bathroom": r"(?:kamar mandi|toilet|km) dalam", "wifi": r"wi[ -]?fi",
    "bed": r"kasur", "desk": r"meja(?: belajar)?", "chair": r"kursi", "wardrobe": r"lemari",
    "fan": r"kipas(?: angin)?", "hot_water": r"air panas", "tv": r"tv|televisi",
    "sitting_toilet": r"kloset duduk", "shower": r"shower",
}


def _sentences(text: str) -> Iterator[str]:
    cleaned = unicodedata.normalize("NFKC", text).casefold().replace("rp.", "rp")
    # A period between two digits can be a thousands separator or a time.
    for part in re.split(r"(?<!\d)\.|\.(?!\d)|[!\n;]|(?<=\?)", cleaned):
        phrase = " ".join(part.split())
        if phrase and "?" not in phrase and not UNCERTAIN.search(phrase):
            yield phrase


def _pet_policy(text: str) -> tuple[str, bool, str | None] | None:
    rule, *exception = re.split(r"\b(?:kecuali|selain)\b", text)
    subjects = set(re.findall(r"\b(?:hewan|binatang|anjing|kucing)\b", rule))
    if len(subjects) != 1 or len(exception) > 1 or "tidak dilarang" in rule:
        return None
    subject = subjects.pop()
    if subject == "binatang":
        subject = "hewan"
    excluded = exception[0].strip(" ,") if exception else None
    if exception and (subject != "hewan" or excluded not in {"anjing", "kucing"}):
        return None
    neg = bool(POLICY_NEG.search(rule))
    pos = bool(POLICY_POS.search(POLICY_NEG.sub("", rule)))
    if pos == neg:
        return None
    return subject, pos, excluded


def _pets(claim: str, fact: str) -> bool | None:
    stated, rule = _pet_policy(claim), _pet_policy(fact)
    if not stated or not rule:
        return None
    animal, allowed, except_for = stated
    subject, permission, excluded = rule
    if subject == animal:
        if excluded and not except_for and allowed == permission and "semua" not in claim:
            return None  # May have omitted the exception in a longer answer.
        return permission == allowed and excluded == except_for
    if subject == "hewan":
        return allowed == (not permission if animal == excluded else permission)
    return None


def _curfew(text: str) -> tuple[bool, tuple[int, int] | None] | None:
    if "jam malam" not in text:
        return None
    if re.search(r"\b(?:(?:tidak|tak|tanpa) (?:ada |berlaku )?jam malam|jam malam tidak (?:ada|berlaku))\b", text):
        return False, None
    times = TIME.findall(text)
    if len(times) == 1:
        hour, minute = times[0]
        return True, (int(hour), int(minute))
    if not times and re.search(r"\b(?:ada jam malam|jam malam berlaku|berlaku jam malam)\b", text):
        return True, None
    return None


def _faq_checks(text: str, source: AuditFaq) -> Iterator[tuple[Topic, bool]]:
    for fact in _sentences(source.text):
        if source.topic == "hewan":
            match = _pets(text, fact)
            if match is not None:
                yield "pets", match
        else:
            stated, actual = _curfew(text), _curfew(fact)
            if stated and actual:
                if stated[0] != actual[0]:
                    yield "curfew", False
                elif stated[1] is None or actual[1] is not None:
                    yield "curfew", stated[1] is None or stated[1] == actual[1]


def _room_checks(text: str, source: AuditRoom) -> Iterator[tuple[Topic, bool]]:
    code = re.escape(source.code.casefold())
    if not re.search(rf"(?<![\w-])(?:kamar |kode |^){code}(?![\w-])", text):
        return
    if re.search(r"\b(?:segera|mulai|besok|nanti|akan|sebelumnya|pernah|tanggal|hingga|atau)\b", text):
        return
    # Remove the identifier so a room named AC or TV isn't a facility.
    text = re.sub(rf"(?<![\w-]){code}(?![\w-])", "unit", text)
    if not re.search(r"\b(?:belum|tidak|tak|bukan) (?:tersedia|kosong|terisi|penuh)\b", text):
        if re.search(r"\bbelum (?:terkonfirmasi|dikonfirmasi)\b", text):
            yield "status", source.status == "unconfirmed"
        elif re.search(r"\b(?:terisi|penuh|dihuni|tersewa)\b", text):
            yield "status", source.status == "occupied"
        elif re.search(r"\b(?:unit|statusnya|status) (?:saat ini )?(?:masih |sudah )?(?:kosong|tersedia)\b", text):
            yield "status", source.status == "available"

    prices = PRICE.findall(text)
    if len(prices) == 1 and source.monthly_price is not None and re.search(r"(?:per |se|/)bulan|bulanan", text):
        if not re.search(r"\b(?:bukan|sekitar|tambahan|deposit|listrik|diskon|biaya|ribu|juta)\b", text):
            yield "price", int(prices[0].replace(".", "")) == source.monthly_price

    if "bersama" in text:
        return
    for key, pattern in FACILITIES.items():
        # An unchecked optional feature does not establish its absence.
        if key != "ac" and key not in source.facilities:
            continue
        present = source.has_ac if key == "ac" else True
        if re.search(rf"\b(?:non[ -]?|tanpa |tidak (?:ada |memiliki |dilengkapi |punya |ber-?))(?:{pattern})\b", text):
            yield "facility", not present
        elif re.search(rf"\b(?:ber-?|dengan |memiliki |ada |dilengkapi |punya )(?:{pattern})\b", text):
            yield "facility", present


def check_answer(item: AuditItem) -> AuditResult:
    supported: AuditResult | None = None
    rooms = [s for s in item.sources if isinstance(s, AuditRoom)]
    for statement in _sentences(item.answer):
        matched_rooms = sum(
            bool(re.search(rf"(?<![\w-]){re.escape(s.code.casefold())}(?![\w-])", statement))
            for s in rooms
        )
        for index, source in enumerate(item.sources):
            if isinstance(source, AuditFaq):
                checks = _faq_checks(statement, source)
            elif matched_rooms == 1:
                checks = _room_checks(statement, source)
            else:
                continue
            for topic, agrees in checks:
                if not agrees:
                    return AuditResult(label="review", topic=topic, source_index=index)
                if supported is None:
                    supported = AuditResult(label="consistent", topic=topic, source_index=index)
    return supported or AuditResult(label="insufficient", topic=None, source_index=None)
