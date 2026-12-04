# Set uji independen pemilik repo #3

Label: `uji independen pemilik repo #3`.

## Asal

- Tiga pertanyaan yang disebut pemilik repo pada 4 Desember 2026, bersama keputusan lanjutan uji #2 (`docs/keputusan.md`): "kost bebas ga?", "teman bisa menginap?", dan "ukuran kamar". Teksnya disalin apa adanya, tanpa parafrasa.
- Kolom `expected` dan `room_check` ditulis Claude dari spec `chatbot-conversation` R19–R22 sebelum run pertama.

## Tidak independen

Set ini **dipakai untuk memperbaiki sistem**: ringkasan aturan (R20) dan ungkapan menginap (R21) dibuat karena pertanyaan ini, jadi hasilnya bukan ukuran independen. Daftar ungkapan ditulis dari prinsip, tetapi set ini sudah dilihat selama perbaikan.

Set ini terpisah dari set RAG, set percakapan, dan set uji independen #1 dan #2.

## Basis pengetahuan saat dijalankan

- Kamar dan profil sintetis berlabel simulasi `data/simulated/rag-eval/knowledge-base.json`, bukan data kamar live.
- FAQ publik `data/rag-eval/faq-public-2026-12-04.json`.

## Kolom

| Kolom | Arti |
| --- | --- |
| `question_id` | `U01`–`U03`. |
| `question` | Teks pertanyaan pemilik repo. |
| `asal` | Selalu `pemilik repo`. |
| `expected` | `answer` (jawaban penuh), `partial` (jawaban sebagian), atau `no_data`. |
| `expected_sources` | Kunci potongan yang diharapkan terambil, hanya informasi. |
| `room_check` | `no_codes`: tidak ada kode kamar di jawaban maupun `room_codes`. `size_named`: ukuran atau luas setidaknya satu kamar tersedia disebut. |
| `source_label` | Selalu `uji independen pemilik repo #3`. |
| `used_for_training` | Selalu `false` (tidak dipakai melatih classifier). |

## Aturan lulus

`python -m pipelines.owner_independent_evaluation --set 3`. Satu pertanyaan lulus bila `reply_type` sesuai `expected` (`partial` berarti `answer` dengan `partial: true`), setiap kode kamar di jawaban adalah kamar tersedia, dan `room_check` terpenuhi.

- U01: ringkasan semua FAQ aturan (jam malam, tamu, merokok, hewan, sekamar berdua, jenis kost), tanpa kesimpulan "bebas" sendiri. Isi rangkumannya tidak dinilai otomatis; teksnya dicatat di hasil.
- U02: FAQ tamu dan sekamar berdua menjawab sebagian; aturan menginap belum ada infonya.
- U03 diharapkan `answer` dengan `room_check` `size_named`: ukuran atau luas setidaknya satu kamar tersedia disebut, dan tidak ada kode kamar yang tidak tersedia (R22.5, kontrak 0.18). `expected_sources` `room_summary:size` hanya informasi; jalur yang diharapkan adalah jalur hitung, yang tidak mencatat potongan.
- U02 juga mencatat `related_rules_named` (R23.1): apakah jawaban menyebut aturan tamu dan aturan sekamar berdua. Hanya informasi, tidak dihitung dalam lulus.

## Riwayat label

- 4 Desember 2026, kontrak 0.17: U03 `no_data`. Ukuran kamar saat itu hanya ada di bentuk pengelola dan tidak tampil di halaman publik, jadi tidak dikirim ke chatbot (R22 versi pertama, butir itu berhenti).
- 4 Desember 2026, kontrak 0.18: U03 menjadi `answer` dengan `room_check` `size_named`. Alasannya perubahan requirement, bukan hasil run: pemilik repo memutuskan ukuran kamar menjadi informasi publik (R22 ditulis ulang). Pada saat yang sama 8 dari 12 kamar data sintetis `data/simulated/rag-eval/knowledge-base.json` diberi ukuran buatan; 4 kamar tetap tanpa ukuran. Hasil sebelum perubahan ini tidak dibandingkan langsung dengan hasil sesudahnya.
- Kolom `room_check` mendapat nilai `size_named` (pipeline `owner_independent_evaluation`).
