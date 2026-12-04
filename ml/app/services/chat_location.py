"""Location questions (spec chatbot-conversation R14, owner decision 3 December 2026).

A question about where the kost is gets reply_type "location". kost-ml never sees the address in
a prompt or a chunk for this: it only marks the reply type and sends a fixed template, and kost-web
writes the address from its own configuration at request time.

The word list was written from the principle (asking for the address, the location, the map, or
"where is the kost"), before the owner's independent test set was run, and is not tuned to it.
Since 4 December 2026 (R14.8) the words are matched after filler tokens (ways of addressing
someone and particles such as "ya", "kak", "sih", "dong") are dropped, so "dimana ya kak kostnya"
reads as "dimana kostnya". The filler list comes from the small-talk lists of chat_conversation.
"""

from __future__ import annotations

import re

from app.services.chat_conversation import ADDRESS_TOKENS, PARTICLE_TOKENS
from app.services.text_normalization import normalize_question_text

# Particles that carry meaning for the patterns below stay ("yang", "semua", "sudah", ...).
_MEANINGFUL = frozenset({"yang", "semua", "semuanya", "all", "sudah", "udah", "infonya", "jawabannya", "banyak",
                         "sekali", "juga", "banget", "aja"})
FILLER_TOKENS = (ADDRESS_TOKENS | PARTICLE_TOKENS | frozenset({"kah", "kok", "tuh", "ni", "toh"})) - _MEANINGFUL

# "alamat", "lokasi", "letak", "posisi", the map, or sharing a location.
_LOCATION_WORDS = re.compile(
    r"\b(?:alamat|alamatnya|lokasi|lokasinya|letak|letaknya|posisi|posisinya|maps|gmaps|gmap|peta|petanya|"
    r"share\s?loc|share\s?lok|sharelok|shareloc|titik\s+lokasi)\b"
)

# "kostnya di mana", "kost umik susi dimana", "tempatnya daerah mana", "di mana kostnya", and
# "arah ke kost". "ngekos" and a bare "tempat" are left out: "nyuci baju di mana kalau ngekos" and
# "tempat parkir di mana" ask about a facility, not the address.
_KOST_WORD = r"(?:kost|kos|kosan|kostan)(?:\s?nya)?"
_WHERE_WORD = r"(?:di\s?mana|dmn|daerah\s+mana|di\s+daerah\s+mana|sebelah\s+mana)"
_WHERE_IS_KOST = re.compile(
    rf"\b{_KOST_WORD}\s+(?:\w+\s+){{0,2}}{_WHERE_WORD}\b|\b{_WHERE_WORD}\s+{_KOST_WORD}\b|"
    rf"\btempatnya\s+{_WHERE_WORD}\b|\b(?:arah|rute|petunjuk\s+arah)\s+(?:ke\s+|menuju\s+)?{_KOST_WORD}\b"
)

# Visiting the place (survey) or someone staying at the place (manager service) is not a question
# about the address (R14.3). A question about where the manager or a tenant lives is not either,
# nor whether the road to the kost takes a car (R14.9, the access FAQ).
_NOT_LOCATION = re.compile(
    r"\b(?:cek|lihat|liat|ke|di|datang\s+ke|survei|survey|kunjungi)\s+lokasi\b|\bsurvei\b|\bsurvey\b|"
    r"\b(?:pengelola|pemilik|owner|ibu\s+kost|ibu\s+kos|penghuni|penyewa|anak\s+kost|anak\s+kos)\b|"
    r"\b(?:dilewati|dilalui|bisa\s+lewat|masuk\s+mobil|akses\s+jalan)\b"
)


def without_fillers(normalized: str) -> str:
    return " ".join(token for token in normalized.split() if token not in FILLER_TOKENS)


def is_location_question(text: str) -> bool:
    """True when the message asks where the kost is (R14.1, R14.8), False for R14.3 and R14.9."""
    normalized = normalize_question_text(text)
    # The exceptions read the full text: "ibu kost tinggal di mana" must keep "ibu".
    if not normalized or _NOT_LOCATION.search(normalized):
        return False
    stripped = without_fillers(normalized)
    return bool(_LOCATION_WORDS.search(stripped) or _WHERE_IS_KOST.search(stripped))
