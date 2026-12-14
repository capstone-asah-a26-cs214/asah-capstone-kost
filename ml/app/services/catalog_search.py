"""Explicit catalogue constraints only. No fallback to a generative model."""

import re
import unicodedata
from typing import Literal

from app.schemas.catalog_search import CatalogCriteria
from app.services.room_query import (
    _AC_TOKENS, _ASKS_OCCUPIED, _AVAILABILITY, _BATH_INSIDE, _BATH_OUTSIDE,
    _MONEY, _NEGATIONS, _OTHER_LODGING, _OTHER_TOPIC, _ROOM_NOUN, _UNSUPPORTED,
    _air_conditioning, _budget,
)
from app.services.text_normalization import normalize_question_text

# After consuming complete expressions, any unrecognised constraint must
# result in a clarification instead of silently broadening the search.
_FILLERS = frozenset(
    "cari carikan butuh perlu mau ingin nyari pengen pengin tolong saya aku dong kak ya deh "
    "kamar kamarnya kmr kost kos kosan kostan unit yang yg dengan dan ada masih untuk itu ini "
    "harga harganya sewa sewanya bulanan per bulan sebulan berapa apakah bisa minta "
    "aja saja pilihan pilih pakai pake pakek pk ber dilengkapi punya di".split()
)
_PREFIX = re.compile(
    r"\b(?:budget|budjet|bujet|budged|maks|maksimal|max|maximal|maksimum|di ?bawah|kurang dari|"
    r"paling mahal|sampai|sampe|hingga|cuma|cuman|under)\b"
)
_AMBIGUOUS = re.compile(
    r"\b(?:atau|ataupun|bebas|sekitar|kira|antara|minimal|lebih dari|di ?atas|murah|terjangkau|"
    r"termurah|termahal|bagus|mungkin|kecuali|selain|bisa jadi|boleh|terserah|mahalan)\b"
)


def _empty(status: Literal["ambiguous", "out_of_scope"]) -> CatalogCriteria:
    return CatalogCriteria(status=status, ac=None, bathroom=None, price_limit=None, operator=None, available_only=False)


def parse_catalog_search(text: str) -> CatalogCriteria:
    raw = " ".join(unicodedata.normalize("NFKC", text).casefold().split())
    normalized = normalize_question_text(raw)
    if any(rule.search(normalized) for rule in (_OTHER_TOPIC, _OTHER_LODGING, _ASKS_OCCUPIED, _UNSUPPORTED)):
        return _empty("out_of_scope")
    if _AMBIGUOUS.search(normalized) or re.search(r"[<>/=−]|-\s*\d", raw.replace("/bulan", "")):
        return _empty("ambiguous")
    amounts = list(_MONEY.finditer(raw))
    ceiling, floor, strict = _budget(raw)
    if (floor is not None or len(amounts) > 1 or
            (amounts and (ceiling is None or not 1 <= ceiling <= 99_999_999))):
        return _empty("ambiguous")
    # Reject unsupported numeric forms or misplaced operators.
    without_money = raw
    if amounts:
        match = amounts[0]
        prefix = raw[:match.start()].rstrip()
        limits = list(_PREFIX.finditer(prefix))
        if limits:
            if limits[-1].end() != len(prefix):
                return _empty("ambiguous")
            if len(limits) > 1 and not (len(limits) == 2 and limits[0].group() in {"budget", "bujet"}):
                return _empty("ambiguous")
            prefix = _PREFIX.sub(" ", prefix)
        without_money = prefix + " " + raw[match.end():]
    remaining = normalize_question_text(without_money)
    if _PREFIX.search(remaining) or re.search(r"\d", remaining):
        return _empty("ambiguous")
    remaining = re.sub(r"\bnonac\b", "non ac", remaining)
    remaining = re.sub(r"\bberac\b", "ber ac", remaining)
    tokens = remaining.split()
    ac = _air_conditioning(tokens)
    if ac is None and _AC_TOKENS.intersection(tokens):
        return _empty("ambiguous")
    negatives = [i for i, word in enumerate(tokens) if word in _NEGATIONS]
    if negatives and (ac is not False or len(negatives) != 1):
        return _empty("ambiguous")
    inside, outside = _BATH_INSIDE.search(remaining), _BATH_OUTSIDE.search(remaining)
    if inside and outside:
        return _empty("ambiguous")
    bathroom = "inside" if inside else "outside" if outside else None
    rest = _BATH_OUTSIDE.sub(" ", _BATH_INSIDE.sub(" ", remaining))
    # "Tidak ada AC" states the AC requirement, not vacancy.
    if ac is False:
        rest = re.sub(r"\bada (?:ac|acnya)\b", "ac", rest)
    available = bool(_AVAILABILITY.search(rest))
    words = set(_AVAILABILITY.sub(" ", rest).split())
    unsupported = words - _FILLERS - _AC_TOKENS - _NEGATIONS
    if unsupported:
        return _empty("out_of_scope")
    if ac is None and bathroom is None and ceiling is None and not available:
        return _empty("ambiguous" if _ROOM_NOUN.search(normalized) else "out_of_scope")
    return CatalogCriteria(
        status="parsed", ac=ac, bathroom=bathroom, price_limit=ceiling,
        operator=("lt" if strict else "lte") if ceiling is not None else None,
        available_only=available,
    )
