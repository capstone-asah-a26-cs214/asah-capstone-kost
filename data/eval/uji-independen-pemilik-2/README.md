# Set uji independen pemilik repo #2

Label: `uji independen pemilik repo #2`.

## Asal

- Sepuluh pertanyaan yang diketik pemilik repo di chatbot live pada 4 Desember 2026, sekitar 08.56–09.50 WIB, di revisi `kost-ml-00012-cr5` dan `kost-web-00024-fl8`. Teksnya disalin apa adanya dari prompt pemilik repo, tanpa parafrasa.
- Hasil live saat itu: tujuh tidak terjawab (Q01–Q07), tiga terjawab salah (Q08–Q10).
- Kolom `expected` dan `room_check` ditulis Claude dari spec `chatbot-conversation` R14.8, R16–R18 sebelum run "sebelum" pertama.

## Tidak lagi independen

Set ini **dipakai untuk memperbaiki sistem**: diagnosis dan perubahan kode (lokasi dengan kata isian, hitung kamar, penjaga rekomendasi, jawaban sebagian) disusun setelah pertanyaan ini gagal di live. Karena itu hasil sesudah perbaikan bukan ukuran independen. Parser hitung kamar dan daftar kata isian ditulis dari prinsip, bukan dari teks pertanyaan ini, tetapi set ini tetap sudah dilihat selama perbaikan.

Set ini terpisah dari set RAG (`data/simulated/rag-eval/`), set percakapan (`data/simulated/chat-conversation/`), dan set uji independen #1 (`data/eval/uji-independen-pemilik/`).

## Basis pengetahuan saat dijalankan

- Kamar dan profil sintetis berlabel simulasi `data/simulated/rag-eval/knowledge-base.json`, bukan data kamar live. Jadi kamar yang disebut jawaban adalah kode `SIM-*`.
- FAQ publik `data/rag-eval/faq-public-2026-12-04.json` (faq-09 sudah memuat DP dan deposit).

## Kolom

| Kolom | Arti |
| --- | --- |
| `question_id` | `Q01`–`Q10`. |
| `question` | Teks pertanyaan pemilik repo. |
| `asal` | Selalu `pemilik repo`. |
| `expected` | `answer` (jawaban penuh), `partial` (jawaban sebagian, kontrak 0.16), atau `location`. |
| `expected_sources` | Kunci potongan yang diharapkan terambil, hanya informasi; kosong untuk pertanyaan yang dihitung. |
| `room_check` | Aturan kamar, dipisah `;`: `ac=false` (semua kamar yang disebut tanpa AC), `cheapest` (kamar tersedia termurah yang cocok disebut). |
| `source_label` | Selalu `uji independen pemilik repo #2`. |
| `used_for_training` | Selalu `false`. |

## Aturan lulus

`python -m pipelines.owner_independent_evaluation --set 2`. Satu pertanyaan lulus bila:

- `reply_type` sesuai `expected`: `answer` berarti `answer` tanpa `partial`; `partial` berarti `answer` dengan `partial: true`;
- setiap kode kamar yang ditulis di jawaban adalah kamar tersedia (R16); baris dengan `room_check` juga memeriksa `room_codes` dan aturannya.

Q10 tidak punya kamar tersedia tanpa AC di bawah Rp700.000 di data sintetis, jadi yang diharapkan adalah pernyataan itu dan alternatif termurah yang tersedia tanpa AC.

Q09 ("kamar mana yang ada parkir") tidak diubah di kode. Di live, parkir tercatat sebagai fasilitas per kamar ("Parkir", dan "Parki" di satu kamar), padahal sudah ada di profil kost; datanya perlu dirapikan pengelola. Di data sintetis parkir hanya ada di profil.
