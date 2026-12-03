"""Location questions (spec chatbot-conversation R14, owner decision 3 December 2026).

A question about where the kost is gets reply_type "location". kost-ml never sees the address in
a prompt or a chunk for this: it only marks the reply type and sends a fixed template, and kost-web
writes the address from its own configuration at request time.

The word list was written from the principle (asking for the address, the location, the map, or
"where is the kost"), before the owner's independent test set was run, and is not tuned to it.
"""

from __future__ import annotations

import re

from app.services.text_normalization import normalize_question_text

# "alamat", "lokasi", "letak", the map, or sharing a location.
_LOCATION_WORDS = re.compile(
    r"\b(?:alamat|alamatnya|lokasi|lokasinya|letak|letaknya|maps|gmaps|gmap|peta|petanya|"
    r"share\s?loc|share\s?lok|sharelok|shareloc|titik\s+lokasi)\b"
)

# "kostnya di mana", "kost ini dimana", "tempatnya daerah mana", and "di mana kostnya". "ngekos"
# and a bare "tempat" are left out: "nyuci baju di mana kalau ngekos" and "tempat parkir di mana"
# ask about a facility, not the address.
_KOST_WORD = r"(?:kost|kos|kosan|kostan)(?:\s?nya)?"
_WHERE_WORD = r"(?:di\s?mana|dmn|daerah\s+mana|di\s+daerah\s+mana|sebelah\s+mana)"
_WHERE_IS_KOST = re.compile(
    rf"\b{_KOST_WORD}\s+(?:\w+\s+)?{_WHERE_WORD}\b|\b{_WHERE_WORD}\s+{_KOST_WORD}\b|\btempatnya\s+{_WHERE_WORD}\b"
)

# Visiting the place (survey) or someone staying at the place (manager service) is not a question
# about the address (R14.3). A question about where the manager or a tenant lives is not either.
_NOT_LOCATION = re.compile(
    r"\b(?:cek|lihat|liat|ke|di|datang\s+ke|survei|survey|kunjungi)\s+lokasi\b|\bsurvei\b|\bsurvey\b|"
    r"\b(?:pengelola|pemilik|owner|ibu\s+kost|ibu\s+kos|penghuni|penyewa|anak\s+kost|anak\s+kos)\b"
)


def is_location_question(text: str) -> bool:
    """True when the message asks where the kost is (R14.1), False for the R14.3 exceptions."""
    normalized = normalize_question_text(text)
    if not normalized or _NOT_LOCATION.search(normalized):
        return False
    return bool(_LOCATION_WORDS.search(normalized) or _WHERE_IS_KOST.search(normalized))
