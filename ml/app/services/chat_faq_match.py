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
    "merokok": ("merokok", "rokok", "ngerokok", "puntung", "vape"),
    "hewan": ("hewan", "peliharaan", "kucing", "anjing", "burung", "binatang", "pet", "melihara", "pelihara"),
    "survei": ("survei", "survey", "lihat kamar", "liat kamar", "kunjungan", "cek lokasi", "datang lihat"),
    "akses": ("mobil", "jalan", "gang", "akses", "parkir mobil", "masuk mobil", "lewat mobil"),
    "pembayaran": ("uang muka", "dp", "nego", "dinego", "dinegosiasikan", "diskon", "potongan", "tengah bulan", "setengah bulan", "tanggal 15", "pembayaran"),
    "jaminan": ("ktp", "jaminan", "identitas", "deposit", "sim", "kartu identitas"),
    "fasilitas": ("wifi", "wi-fi", "internet", "galon", "air minum"),
    "keamanan": ("cctv", "keamanan", "aman", "pagar", "gerbang", "kunci gerbang"),
    "layanan": ("tinggal di lokasi", "jaga kost", "kerusakan", "rusak", "lampu", "perbaikan", "tengah malam", "balas wa"),
    "listrik": ("listrik", "prabayar", "meteran", "kwh", "watt", "tagihan listrik", "biaya listrik"),
    "lainnya": ("booking online", "booking", "pesan online", "reservasi"),
}

_TOKEN_RE = re.compile(r"[a-z0-9]+")


def _normalize_space(text: str) -> str:
    return " ".join(text.casefold().split())


def _content_tokens(text: str) -> set[str]:
    normalized = text.casefold().replace("wi-fi", "wifi")
    tokens = set(_TOKEN_RE.findall(normalized))
    return {tok for tok in tokens if (len(tok) >= 2 and tok not in _GENERIC_STOPWORDS)}


def _contains_phrase(normalized_message: str, phrase: str) -> bool:
    escaped = re.escape(phrase)
    return bool(re.search(rf"(?<![a-z0-9]){escaped}(?![a-z0-9])", normalized_message))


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
    normalized_msg = _normalize_space(message).replace("wi-fi", "wifi")
    msg_tokens = _content_tokens(message)

    scored: list[tuple[int, int, ChatFaqFact]] = []
    for index, entry in enumerate(faq):
        entry_tokens = _content_tokens(f"{entry.question} {entry.answer}")
        overlap = msg_tokens & entry_tokens

        topic_phrases = _TOPIC_PHRASES.get(entry.topic, ())
        matched_phrases = [phrase for phrase in topic_phrases if _contains_phrase(normalized_msg, phrase)]

        # Broad topics with heterogeneous sub-questions (e.g. fasilitas: wifi vs galon;
        # pembayaran: DP vs nego; layanan: lokasi pengelola vs kerusakan lampu):
        # require the matched phrase or content token to also appear in the entry itself
        # so asking "ada wifi?" does not pull "galon", and asking "ada DP?" does not pull "nego".
        if entry.topic in {"fasilitas", "pembayaran", "layanan", "lainnya"}:
            entry_norm = _normalize_space(f"{entry.question} {entry.answer}").replace("wi-fi", "wifi")
            phrase_hits = sum(1 for phrase in matched_phrases if _contains_phrase(entry_norm, phrase))
            score = len(overlap) * 3 + phrase_hits * 4
        else:
            score = len(overlap) * 3 + len(matched_phrases) * 4

        if score > 0:
            scored.append((score, index, entry))

    if not scored:
        return []

    scored.sort(key=lambda item: (-item[0], item[1]))
    return [entry for _, _, entry in scored[:max_entries]]
