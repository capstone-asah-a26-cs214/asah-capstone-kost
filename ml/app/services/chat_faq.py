"""Static Indonesian FAQ and clarification replies for POST /chat (spec 11, R1 & R3.4).

All texts below are marked [asumsi] until confirmed by Kost Umik Susi management.
They never state unverified house rules, interview candidate numbers, or the Rp600k
interview example, and every fallback directs the visitor to the manager's WhatsApp.
"""

from __future__ import annotations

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
