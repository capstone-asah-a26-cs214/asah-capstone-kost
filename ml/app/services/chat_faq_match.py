"""Deterministic relevance selection for verified FAQ entries in POST /chat (spec kost-faq)."""

from __future__ import annotations

import re

from app.schemas.chat import ChatFaqFact

MAX_RELEVANT_FAQ_ENTRIES = 6

# Generic Indonesian words excluded from raw token overlap so unrelated FAQ entries
# are not matched solely by common words such as "apakah", "boleh", "kamar", or "harga".
_GENERIC_STOPWORDS: frozenset[str] = frozenset(
    {
        "ada",
        "aja",
        "apa",
        "apakah",
        "asalkan",
        "atau",
        "bagaimana",
        "bawa",
        "bayar",
        "belum",
        "berapa",
        "bila",
        "bisa",
        "boleh",
        "bu",
        "buat",
        "bulan",
        "cek",
        "dalam",
        "dan",
        "dari",
        "dengan",
        "dg",
        "dgn",
        "di",
        "dimana",
        "dipakai",
        "disini",
        "dong",
        "enggak",
        "ga",
        "gak",
        "gimana",
        "harga",
        "harus",
        "hubungi",
        "info",
        "ingin",
        "ini",
        "itu",
        "jika",
        "juga",
        "kak",
        "kalau",
        "kalo",
        "kamar",
        "kapan",
        "ke",
        "kos",
        "kost",
        "lagi",
        "lewat",
        "masih",
        "masuk",
        "mau",
        "min",
        "nggak",
        "nih",
        "nya",
        "orang",
        "pada",
        "pak",
        "pakai",
        "penghuni",
        "pengelola",
        "per",
        "perlu",
        "saat",
        "saja",
        "sendiri",
        "setiap",
        "sewa",
        "siapa",
        "sih",
        "silakan",
        "sini",
        "situ",
        "sudah",
        "surabaya",
        "susi",
        "syarat",
        "tahu",
        "tambahan",
        "tanya",
        "termasuk",
        "tersedia",
        "tidak",
        "tinggal",
        "umik",
        "untuk",
        "utk",
        "wa",
        "waktu",
        "whatsapp",
        "ya",
        "yang",
        "yg",
        "area",
        "bersama",
        "calon",
        "khusus",
        "mendapat",
        "menuju",
    }
)

# Topic-specific Indonesian keywords and colloquial synonyms used alongside direct
# entry token matching. Broad topics ("fasilitas", "pembayaran", "layanan", "lainnya")
# intentionally avoid catch-all words so unknown rules (e.g. "dapur bersama", "kulkas mini")
# do not spuriously match unrelated verified FAQ entries.
_TOPIC_PHRASES: dict[str, tuple[str, ...]] = {
    "jenis_kost": ("putra", "putri", "campur", "cowok", "cewek", "laki-laki", "perempuan", "khusus putra", "khusus putri", "jenis kost"),
    "sekamar_berdua": ("sekamar berdua", "berdua", "dua orang", "2 orang", "kasur tambahan", "sharing kamar"),
    "jam_malam": ("jam malam", "pulang malam", "tutup gerbang", "kunci gerbang", "24 jam", "bebas jam"),
    "tamu": ("tamu", "menginap", "nginep", "teman main", "pacar", "bertamu", "bawa teman"),
    "merokok": ("merokok", "rokok", "ngerokok", "puntung", "vape", "vaping", "rokok elektrik"),
    "hewan": ("hewan", "peliharaan", "kucing", "anjing", "burung", "binatang", "pet", "melihara", "pelihara"),
    "survei": ("survei", "survey", "lihat kamar", "liat kamar", "kunjungan", "cek lokasi", "datang lihat"),
    "akses": ("mobil", "jalan", "gang", "akses", "parkir mobil", "masuk mobil", "lewat mobil"),
    "pembayaran": (
        "uang muka",
        "dp",
        "nego",
        "dinego",
        "dinegosiasikan",
        "negosiasi",
        "ditawar",
        "nawar",
        "diskon",
        "potongan",
        "tengah bulan",
        "setengah bulan",
        "tanggal 15",
        "pembayaran",
    ),
    "jaminan": ("ktp", "jaminan", "identitas", "deposit", "sim", "kartu identitas"),
    "fasilitas": ("wifi", "wi-fi", "internet", "galon", "air minum"),
    "keamanan": ("cctv", "keamanan", "aman", "pagar", "gerbang", "kunci gerbang"),
    "layanan": ("tinggal di lokasi", "jaga kost", "kerusakan", "rusak", "lampu", "perbaikan", "tengah malam", "balas wa"),
    "listrik": ("listrik", "prabayar", "meteran", "kwh", "watt", "tagihan listrik", "biaya listrik"),
    "lainnya": ("booking online", "booking", "pesan online", "reservasi"),
}

# Broad topics hold heterogeneous sub-questions, so a phrase in the message must also
# appear in the entry. These groups name phrases that mean the same thing, so asking
# "ada DP?" still finds an entry that says "uang muka", and "bisa nego?" finds "dinego"
# (kost-faq R6.6, 3 December 2026). Phrases outside any group stand alone.
_EQUIVALENT_PHRASES: tuple[tuple[str, ...], ...] = (
    ("uang muka", "dp"),
    ("nego", "dinego", "dinegosiasikan", "negosiasi", "ditawar", "nawar"),
    ("diskon", "potongan"),
    ("tengah bulan", "setengah bulan", "tanggal 15"),
    ("wifi", "wi-fi", "internet"),
    ("galon", "air minum"),
    ("tinggal di lokasi", "jaga kost"),
    ("kerusakan", "rusak", "lampu", "perbaikan"),
    ("booking online", "booking", "pesan online", "reservasi"),
)

_BROAD_TOPICS = frozenset({"fasilitas", "pembayaran", "layanan", "lainnya"})

_TOKEN_RE = re.compile(r"[a-z0-9]+")


def _normalize_space(text: str) -> str:
    return " ".join(text.casefold().split()).replace("wi-fi", "wifi")


def _content_tokens(text: str) -> set[str]:
    normalized = text.casefold().replace("wi-fi", "wifi")
    tokens = set(_TOKEN_RE.findall(normalized))
    return {tok for tok in tokens if (len(tok) >= 2 and tok not in _GENERIC_STOPWORDS)}


def _contains_phrase(normalized_text: str, phrase: str) -> bool:
    """Whole word or phrase, optionally followed by the suffix "-nya" ("dp" never matches "dpr")."""
    escaped = re.escape(phrase)
    return bool(re.search(rf"(?<![a-z0-9]){escaped}(?:nya)?(?![a-z0-9])", normalized_text))


def _equivalents(phrase: str) -> tuple[str, ...]:
    for group in _EQUIVALENT_PHRASES:
        if phrase in group:
            return group
    return (phrase,)


def _keyword_hits(normalized_message: str, entry: ChatFaqFact) -> int:
    """Number of the entry topic's phrases found in the message.

    For broad topics a phrase only counts when it, or one of its equivalents, also
    appears in the entry itself.
    """
    matched = [phrase for phrase in _TOPIC_PHRASES.get(entry.topic, ()) if _contains_phrase(normalized_message, phrase)]
    if entry.topic not in _BROAD_TOPICS:
        return len(matched)
    entry_norm = _normalize_space(f"{entry.question} {entry.answer}")
    return sum(
        1 for phrase in matched if any(_contains_phrase(entry_norm, alias) for alias in _equivalents(phrase))
    )


def select_relevant_faq(
    message: str,
    *,
    intent: str,
    faq: list[ChatFaqFact],
    max_entries: int = MAX_RELEVANT_FAQ_ENTRIES,
) -> list[ChatFaqFact]:
    """Select verified FAQ entries relevant to the user's message.

    Returns an empty list when no FAQ entries were provided or none match the
    message's topic/terms, so `house_rules` safely falls back without hallucinating.
    """
    if not faq or max_entries <= 0:
        return []

    _ = intent  # Reserved for future intent-aware weighting; selection stays message-grounded.
    normalized_msg = _normalize_space(message)
    msg_tokens = _content_tokens(message)

    scored: list[tuple[int, int, ChatFaqFact]] = []
    for index, entry in enumerate(faq):
        entry_tokens = _content_tokens(f"{entry.question} {entry.answer}")
        overlap = msg_tokens & entry_tokens

        # Broad topics with heterogeneous sub-questions (e.g. fasilitas: wifi vs galon;
        # pembayaran: DP vs nego; layanan: lokasi pengelola vs kerusakan lampu):
        # _keyword_hits requires the matched phrase (or an equivalent) to also appear in
        # the entry itself so asking "ada wifi?" does not pull "galon", and asking "ada DP?"
        # does not pull "nego".
        score = len(overlap) * 3 + _keyword_hits(normalized_msg, entry) * 4

        if score > 0:
            scored.append((score, index, entry))

    if not scored:
        return []

    scored.sort(key=lambda item: (-item[0], item[1]))
    return [entry for _, _, entry in scored[:max_entries]]


def match_faq_by_keyword(
    message: str,
    faq: list[ChatFaqFact],
    *,
    max_entries: int = MAX_RELEVANT_FAQ_ENTRIES,
) -> tuple[str, list[ChatFaqFact]] | None:
    """Keyword-only FAQ match for questions the classifier was not sure about (kost-faq R6).

    Only topic phrases count (no content-token overlap), so a message without a topic
    keyword never matches. Returns (topic, entries) when every matching entry belongs to
    exactly one topic; returns None for no match, several topics, or an empty FAQ.
    """
    if not faq or max_entries <= 0:
        return None
    normalized_msg = _normalize_space(message)
    matched = [entry for entry in faq if _keyword_hits(normalized_msg, entry) > 0]
    topics = {entry.topic for entry in matched}
    if len(topics) != 1:
        return None
    return topics.pop(), matched[:max_entries]
