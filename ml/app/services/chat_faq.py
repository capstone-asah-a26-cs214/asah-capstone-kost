"""Static Indonesian FAQ and clarification replies for POST /chat (spec 11, R1 & R3.4).

All texts below are marked [asumsi] until confirmed by Kost Umik Susi management.
They never state unverified house rules, interview candidate numbers, or the Rp600k
interview example, and every fallback directs the visitor to the manager's WhatsApp.
"""

from __future__ import annotations

import re

CLARIFICATION_REPLY = (
    "Halo kak! Pertanyaannya masih cukup umum nih. Boleh diperjelas kak, mau tahu info tentang "
    "harga sewa bulanan, fasilitas kamar, ketersediaan kamar, atau alamat dan kontak pengelola?"
)

OUT_OF_SCOPE_REPLY = (
    "Maaf kak, hal tersebut belum bisa dilayani lewat chatbot katalog ini. "
    "Chatbot ini hanya membantu info harga, fasilitas, ketersediaan, dan lokasi kamar yang terverifikasi. "
    "Untuk keperluan tersebut, silakan hubungi pengelola langsung lewat tombol WhatsApp ya kak."
)

PRIVACY_REFUSAL_REPLY = (
    "Maaf kak, chatbot katalog ini tidak bisa memberikan email, akun, kata sandi, akses login panel, "
    "nomor rekening, foto bukti bayar, maupun data pribadi pengelola atau penghuni. "
    "Untuk pertanyaan resmi seputar kamar kost, silakan hubungi pengelola lewat tombol WhatsApp di halaman ini ya kak."
)

HOUSE_RULES_REPLY = (
    "Maaf kak, informasi aturan dan ketentuan umum kost belum tercatat lengkap di data terverifikasi katalog. "
    "Supaya informasinya tepat, silakan tanyakan langsung ke pengelola lewat tombol WhatsApp ya kak."
)

LOW_CONFIDENCE_REPLY = (
    "Maaf kak, saya belum cukup yakin memahami pertanyaannya. "
    "Kakak bisa coba tanyakan lebih spesifik soal harga, fasilitas, ketersediaan, atau lokasi kamar, "
    "atau langsung hubungi pengelola lewat tombol WhatsApp ya kak."
)

NO_DATA_REPLY = (
    "Maaf kak, data kamar yang dibutuhkan untuk menjawab pertanyaan tersebut belum tersedia di katalog saat ini. "
    "Silakan tanyakan langsung ke pengelola lewat tombol WhatsApp untuk info terbaru ya kak."
)

NO_PRICE_DATA_REPLY = (
    "Maaf kak, informasi harga sewa bulanan untuk kamar yang ditanyakan belum tersedia di data terverifikasi saat ini. "
    "Silakan pastikan langsung ke pengelola lewat tombol WhatsApp ya kak."
)

NO_ROOM_CODE_REPLY = (
    "Maaf kak, kode kamar tersebut tidak ditemukan di daftar kamar katalog saat ini. "
    "Kakak bisa cek daftar kamar di katalog atau tanyakan langsung ke pengelola lewat tombol WhatsApp ya kak."
)

TIMEOUT_REPLY = (
    "Maaf kak, layanan penyusun jawaban sedang butuh waktu lebih lama dari batasnya. "
    "Silakan coba kirim lagi sebentar lagi atau hubungi pengelola langsung lewat tombol WhatsApp ya kak."
)

QUOTA_EXHAUSTED_REPLY = (
    "Maaf kak, kuota layanan chatbot sedang penuh saat ini. "
    "Untuk info kamar lebih cepat, silakan hubungi pengelola langsung lewat tombol WhatsApp ya kak."
)

FAQ_ACTION_REPLY = (
    "Maaf kak, chatbot katalog ini hanya bisa memberi info dari aturan kost yang sudah terverifikasi, "
    "dan tidak bisa mencatat, meneruskan, atau menindaklanjuti permintaan. "
    "Untuk keperluan tersebut, silakan sampaikan langsung ke pengelola lewat tombol WhatsApp ya kak."
)

# chatbot-rag R3.1: booking or payment action words, for every intent.
TRANSACTION_ACTION_REPLY = (
    "Maaf kak, chatbot katalog ini tidak bisa menerima booking, pembayaran, transfer, atau DP. "
    "Untuk urusan tersebut, silakan hubungi pengelola langsung lewat tombol WhatsApp ya kak."
)

# chatbot-rag R3.5: no knowledge-base chunk is similar enough to the question.
NO_MATCH_REPLY = (
    "Maaf kak, informasi tersebut belum ada di data terverifikasi katalog. "
    "Silakan tanyakan langsung ke pengelola lewat tombol WhatsApp ya kak."
)

PROVIDER_ERROR_REPLY = (
    "Maaf kak, layanan chatbot sedang mengalami gangguan sementara sehingga belum bisa menyusun jawaban. "
    "Silakan hubungi pengelola langsung lewat tombol WhatsApp ya kak."
)


# --- chatbot-conversation (3 December 2026): conversational reply templates -------------------
# Casual-polite Indonesian ("kak", "aku"). None of them states a price, a status, or a house
# rule; topics come only from suggestions, which only name topics that have data (R4.2).
# The lead sentences of no_data and out_of_scope are fixed: kost-ml reads them back from the
# assistant entries of the history to count consecutive failures (R3.3).

NO_DATA_LEAD = "Info soal itu belum ada di sini, kak."
PILL_NO_DATA_LEAD = "Maaf kak, untuk pertanyaan itu aku belum menemukan jawabannya di data katalog."
OUT_OF_SCOPE_LEAD = "Maaf kak, aku cuma bisa bantu soal"
# Round 2 (R3.3): the leads of the replies that the handoff count skips. Long enough that a Gemini
# answer starting "Halo kak, ..." is never read as one of them.
GREETING_LEAD = "Halo kak! Aku asisten info kamar di katalog"
THANKS_LEAD = "Sama-sama, kak! Kalau masih ada yang mau ditanyakan"
SMALLTALK_ACK_LEAD = "Siap, kak! Ada lagi yang mau ditanyakan?"
SMALLTALK_IDENTITY_LEAD = "Aku asisten chatbot katalog"


def topics_phrase(suggestions: list[str]) -> str:
    """'"A"', '"A" atau "B"', or '"A", "B", atau "C"'."""
    quoted = [f'"{text}"' for text in suggestions]
    if len(quoted) <= 1:
        return "".join(quoted)
    return ", ".join(quoted[:-1]) + f", atau {quoted[-1]}"


def _offer(suggestions: list[str]) -> str:
    return f" Yang bisa aku bantu sekarang misalnya {topics_phrase(suggestions)}." if suggestions else ""


def greeting_reply(site_name: str) -> str:
    return (
        f"{GREETING_LEAD} {site_name}. Mau tanya soal apa? "
        "Kakak bisa pilih pertanyaan di bawah atau tulis pertanyaannya langsung."
    )


THANKS_REPLY = f"{THANKS_LEAD} soal kamar atau kost, tinggal tulis atau pilih pertanyaan di bawah ya."

SMALLTALK_ACK_REPLY = f"{SMALLTALK_ACK_LEAD} Tinggal tulis atau pilih pertanyaan di bawah ya."


def smalltalk_identity_reply(site_name: str) -> str:
    return (
        f"{SMALLTALK_IDENTITY_LEAD} {site_name}, kak. Aku menjawab dari data kamar dan info kost "
        "yang sudah diverifikasi pengelola. Mau tanya apa?"
    )


def clarify_reply(suggestions: list[str]) -> str:
    if suggestions:
        return f"Boleh diperjelas, kak, maksudnya soal apa? Misalnya {topics_phrase(suggestions)}."
    return "Boleh diperjelas, kak, maksudnya soal apa? Coba tulis pertanyaannya lebih spesifik ya."


def no_data_reply(suggestions: list[str]) -> str:
    return (
        f"{NO_DATA_LEAD}{_offer(suggestions)} "
        "Kalau mau tanya langsung, kakak juga bisa hubungi pengelola lewat WhatsApp."
    )


def pill_no_data_reply(suggestions: list[str]) -> str:
    """chatbot-conversation R11.4: a pill the judge refused. Never a handoff, skipped by the count."""
    return (
        f"{PILL_NO_DATA_LEAD}{_offer(suggestions)} "
        "Kalau mau tanya langsung, kakak juga bisa hubungi pengelola lewat WhatsApp."
    )


def no_room_code_reply(suggestions: list[str]) -> str:
    return (
        f"{NO_DATA_LEAD} Kode kamar itu tidak ada di daftar kamar katalog saat ini.{_offer(suggestions)} "
        "Kalau mau tanya langsung, kakak juga bisa hubungi pengelola lewat WhatsApp."
    )


def out_of_scope_reply(site_name: str, suggestions: list[str]) -> str:
    if suggestions:
        return f"{OUT_OF_SCOPE_LEAD} {site_name}, misalnya {topics_phrase(suggestions)}."
    return f"{OUT_OF_SCOPE_LEAD} {site_name}, seperti info kamar dan aturan kost."


def privacy_reply(site_name: str, suggestions: list[str]) -> str:
    return (
        f"{OUT_OF_SCOPE_LEAD} {site_name}, dan aku tidak bisa memberikan email, akun, kata sandi, akses login panel, "
        f"maupun data pribadi pengelola atau penghuni.{_offer(suggestions)}"
    )


HANDOFF_REQUEST_REPLY = "Boleh, kak. Silakan hubungi pengelola langsung lewat tombol WhatsApp di bawah ya."

HANDOFF_TRANSACTION_REPLY = (
    "Untuk booking, pembayaran, transfer, atau DP, langsung ke pengelola ya, kak, karena chatbot ini "
    "tidak bisa menerimanya. Tekan tombol WhatsApp di bawah untuk menghubungi pengelola."
)

HANDOFF_PAYMENT_DATA_REPLY = (
    "Nomor rekening dan bukti pembayaran hanya diurus langsung oleh pengelola, kak, jadi tidak bisa aku berikan. "
    "Silakan hubungi pengelola lewat tombol WhatsApp di bawah ya."
)

HANDOFF_STREAK_REPLY = (
    "Sepertinya pertanyaan kakak belum bisa aku jawab dari data yang ada. Biar lebih cepat, "
    "langsung tanya pengelola lewat tombol WhatsApp di bawah ya, kak."
)

# chatbot-conversation R18.2 (contract 0.16): appended to a partial answer, after the part Gemini
# could answer and the part it named as missing.
PARTIAL_OFFER = "Untuk bagian yang belum ada infonya, kakak bisa tanya pengelola lewat tombol WhatsApp di bawah ya."
# chatbot-conversation R23.2 (4 December 2026): the single closing question of a partial answer,
# placed after the offer.
PARTIAL_CLOSING = "Ada hal lain yang ingin ditanyakan, kak?"

# A sentence ends at ".", "!" or "?" (or one of them and a closing quote or bracket) followed by
# whitespace, so "Rp600.000" stays whole.
_SENTENCE_BREAK = re.compile(r"(?<=[.!?])\s+|(?<=[.!?][\"')\]])\s+")


def split_sentences(text: str) -> list[str]:
    return [part.strip() for part in _SENTENCE_BREAK.split(text.strip()) if part.strip()]


def _is_question(sentence: str) -> bool:
    return sentence.rstrip("\"')]").endswith("?")


def _split_closing(sentences: list[str]) -> tuple[list[str], list[str]]:
    """(body, closing questions): the questions at the end of the reply, one after another."""
    cut = len(sentences)
    while cut > 0 and _is_question(sentences[cut - 1]):
        cut -= 1
    return sentences[:cut], sentences[cut:]


def insert_before_closing(text: str, extra: list[str]) -> str:
    """chatbot-conversation R24.2: these sentences go after the body of the reply and before the
    closing question(s) at its end, or at the end when there is none."""
    if not extra:
        return text
    body, closing = _split_closing(split_sentences(text))
    return " ".join([*body, *extra, *closing])


def compose_partial_reply(text: str) -> str:
    """R23.2-R23.3: Gemini's part, then the offer, then exactly one closing question at the end.

    Closing questions Gemini wrote at the end anyway are dropped, one after another, and so is a
    copy of the offer, so neither appears twice.
    """
    body_sentences, _ = _split_closing([sentence for sentence in split_sentences(text) if sentence != PARTIAL_OFFER])
    body = " ".join(body_sentences)
    return " ".join(part for part in (body, PARTIAL_OFFER, PARTIAL_CLOSING) if part)

# chatbot-conversation R14.6: the location template holds no address. kost-web replaces it with
# the address from its own configuration (contract 0.15, 2.2).
LOCATION_REPLY = "Alamat dan peta kost ada di bawah ini, kak."
