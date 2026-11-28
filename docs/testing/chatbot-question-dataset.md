# Catatan uji — chatbot-question-dataset

Berkas ini memuat hasil pemeriksaan yang dijalankan sungguhan saat task spec
`chatbot-question-dataset` dikerjakan. Setiap catatan menyebut tanggal,
perintah, hasil yang diharapkan, dan hasil aktual dari log run. Kriteria "Rn.m"
merujuk `.kiro/specs/chatbot-question-dataset/requirements.md`; "Qn", "CPn",
dan "N1"–"N6" merujuk `design.md` spec yang sama.

Lingkungan untuk semua catatan di bawah, kecuali disebut lain: PC pengembang,
Windows 11, Python 3.12.10 di `ml/.venv` (`pytest 9.2.0`), Node.js 24.16.0,
npm 11.13.0. Seluruh pipeline dan uji berjalan 100% luring (*offline*) tanpa
menyentuh proyek Google Cloud, Firebase, Firestore, Cloud Storage, atau Gemini.
Output lengkap setiap run disimpan ke berkas log bernomor di scratchpad
(`F:\kost-scratch\`, `CLAUDE.md` bagian 2). Percobaan negatif selalu menyalin
berkas asli ke `F:\kost-scratch\`, memulihkannya dari salinan itu, dan
memverifikasi SHA-256 identik.

**Pelaporan jujur (Jawaban 5; `CLAUDE.md` bagian 12):** pertanyaan buatan tim
di `data/simulated/chatbot-questions/questions.csv` disusun dengan bantuan
asisten AI lalu ditinjau pemilik repo, **bukan** dikumpulkan dari calon
penghuni. Selama task 8 (tinjauan pemilik repo dan pembagian ulang) belum
selesai 100% `reviewed`, indikator "label yang diperiksa" di
`docs/project-plan.md` baris 49 dilaporkan sebagai *sebagian (menunggu
peninjauan pemilik repo)*, dan hasil pembagian dari task 6 ditandai **belum
final** (`preliminary_unreviewed`, `ready_for_spec_10: false`).

## Task 1 — Catatan uji dan pembaruan kontrak API 4.3 (25 November 2026)

Berkas catatan uji ini dibuat. `docs/api-contract.md` bagian 4.3
(`POST /classify`) diperbarui dengan tabel tujuh kategori intent yang disetujui
pemilik repo (`price`, `facilities`, `availability`, `location_and_contact`,
`ambiguous_or_general`, `house_rules`, `out_of_scope`) serta catatan bahwa
`unknown` hanya keluaran runtime saat keyakinan rendah; satu baris catatan v0.5
ditambahkan ke bagian 6 "Riwayat perubahan" tanpa mengubah endpoint, field,
atau kode error (Jawaban 1, Jawaban 6; `CLAUDE.md` bagian 5).

| No | Perintah | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 1-1 | `.\.venv\Scripts\pytest.exe -v` di `ml/` (log 378) | Lulus | 130 passed (1 warning depresiasi `httpx` bawaan Starlette), termasuk `test_boundaries.py`. | Lulus |
| 1-2 | `npm test` di `web/` (log 379) | Lulus | 64 berkas, 1100 test lulus, termasuk `repo-secrets.test.ts` dan `evidence-map.test.ts`. | Lulus |
| 1-3 | Pemeriksaan manual daftar 7 kategori di `docs/api-contract.md` bagian 4.3 | Persis sama dengan Jawaban 1 | Memuat tepat `price`, `facilities`, `availability`, `location_and_contact`, `ambiguous_or_general`, `house_rules`, `out_of_scope` dan catatan `unknown` hanya keluaran runtime. | Lulus |

## Task 2 — Kerangka paket `chatbot_dataset`, skema, dan modul validasi (25 November 2026)

Dibuat `ml/pipelines/__init__.py` dan paket `ml/pipelines/chatbot_dataset/`
(`__init__.py`, `schema.py`, `validate.py`, `__main__.py`) dengan 100% pustaka
standar Python 3.12 (tanpa paket baru) serta suite awal
`ml/tests/test_chatbot_dataset.py` (7 test).

| No | Perintah | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 2-1 | `.\.venv\Scripts\pytest.exe -v` di `ml/` (log 380) | Lulus | 137 passed (7 test baru di `test_chatbot_dataset.py` + 130 test lama termasuk `test_boundaries.py` dan `test_gcloudignore.py`). | Lulus |
| 2-2 | `npm test` di `web/` (log 381) | Lulus | 64 berkas, 1100 test lulus. | Lulus |

## Task 3 — Pemindai privasi dan integrasi ke validasi (25 November 2026)

Dibuat `ml/pipelines/chatbot_dataset/privacy.py` (Q8) dan disambungkan sebagai
pemindai bawaan `validate_dataset` di `validate.py`. Pola URL WhatsApp dan nama
platform properti yang dikecualikan dibangun dari potongan string agar
`ml/tests/test_boundaries.py` tetap lulus.

| No | Perintah | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 3-1 | `.\.venv\Scripts\pytest.exe -v` di `ml/` (log 382) | Lulus | 1 gagal dari 140: `test_privacy_scanner_detects_all_prohibited_patterns_without_echoing_sensitive_text` karena pesan error `forbidden_price_600k` sempat menulis `"Rp600 ribu"`. Pesan diubah menjadi `"Teks memuat nominal harga contoh wawancara yang dilarang (CLAUDE.md bagian 8)."`. | Diperbaiki |
| 3-2 | `.\.venv\Scripts\pytest.exe -v` di `ml/` (log 383) | Lulus | 140 passed (3 test baru: deteksi CP7 tanpa bocor teks sensitif, anti-*false positive*, dan integrasi ke `validate_dataset`), termasuk `test_boundaries.py`. | Lulus |
| 3-3 | `npm test` di `web/` (log 384) | Lulus | 64 berkas, 1100 test lulus. | Lulus |

## Task 4 — Draf dataset pertanyaan buatan tim oleh asisten AI (25 November 2026)

Disusun `data/simulated/chatbot-questions/questions.csv` oleh asisten AI
(bukan dari calon penghuni nyata; Jawaban 5): 210 baris, 70 grup parafrasa
(tepat 30 contoh dan 10 grup per kategori untuk 7 kategori, rasio 1,00 : 1,
seluruh grup 2–4 variasi), 100% `source_type = team_authored`, 100%
`review_status = pending`, `reviewed_by = ""`. Ditambahkan
`data/clean/chatbot-questions/.gitkeep` serta aturan `text eol=lf` di
`.gitattributes` untuk berkas dataset chatbot.

| No | Perintah | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 4-1 | `.\.venv\Scripts\python.exe -m pipelines.chatbot_dataset validate` di `ml/` (log 385) | Keluar kode `0` | Lulus: `210 baris, 70 grup parafrasa, 7 kategori (reviewed=0, pending=210).` | Lulus |
| 4-2 | Percobaan negatif **N2**: `Q001` di `PG_PRICE_01` sementara diubah ke `facilities` (log 386) | Test CP4 gagal | Gagal tepat pada `group_mixed_intent` (`Grup PG_PRICE_01 memuat lebih dari satu intent: facilities, price.`). | Lulus |
| 4-3 | Percobaan negatif **N3**: sisipkan `081234567890` di `Q002` dan `600rb` di `Q003` (log 387) | Test CP7 gagal pada keduanya | Gagal tepat pada `privacy_phone` (baris 3, tanpa mencetak nomor HP) dan `forbidden_price_600k` (baris 4). | Lulus |
| 4-4 | Percobaan negatif **N4**: ubah `source_type` baris `Q004` menjadi `real_anonymized` (log 388) | Test CP6 gagal | Gagal tepat pada `source_type_folder_mismatch` (`wajib 'team_authored'`). Berkas dipulihkan dari `F:\kost-scratch\questions-task4.csv.bak`; SHA-256 `4EBCA4E3…` identik. | Lulus |
| 4-5 | `.\.venv\Scripts\pytest.exe -v` di `ml/` (log 389) | Lulus | 143 passed (3 test baru untuk `questions.csv` repo nyata dan sinkronisasi kontrak API 4.3), termasuk `test_boundaries.py` dan `test_gitattributes.py`. | Lulus |
| 4-6 | `npm test` di `web/` (log 390) | Lulus | 64 berkas, 1100 test lulus. | Lulus |

## Task 5 — Modul tinjauan pemilik repo dan ekspor 7 berkas tinjauan (25 November 2026)

Dibuat `ml/pipelines/chatbot_dataset/review.py` (`compute_group_hash`,
`export_review_files`, `apply_review_files`) serta subperintah CLI
`review-export` dan `review-apply --reviewer <inisial>` di `__main__.py`.
Tujuh berkas `data/simulated/chatbot-questions/review/<intent>.md` diekspor
dengan seluruh kotak centang `[ ]` (tidak dicentang asisten; Jawaban 5).

| No | Perintah | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 5-1 | `.\.venv\Scripts\python.exe -m pipelines.chatbot_dataset review-export` di `ml/` (log 391) | 7 berkas `<intent>.md` terbentuk | Lulus: 7 berkas kategori di `data/simulated/chatbot-questions/review/` (70 grup parafrasa, 210 baris, seluruhnya `[ ]`). | Lulus |
| 5-2 | Percobaan negatif **N5(a)**: centang `[x]` pada `PG_PRICE_01` di `review/price.md` lalu ubah satu kata di `Q001`, panggil `review-apply --reviewer "UjiN5"` (log 392) | Keluar kode `1` (hash tidak cocok), `questions.csv` tidak diubah | Keluar kode `1`: `Hash tidak cocok pada PG_PRICE_01: di questions.csv=d265432d91e5, di berkas tinjauan=802677671c53`. Hash `questions.csv` tidak berubah. | Lulus |
| 5-3 | Percobaan negatif **N5(b)**: centang `[x]` sekaligus isi `Label seharusnya: facilities` pada `PG_PRICE_01`, panggil `review-apply --reviewer "UjiN5"` (log 393) | Keluar kode `1` (konflik), `questions.csv` tidak diubah | Keluar kode `1`: `Konflik pada PG_PRICE_01: dicentang [x] sekaligus mengisi 'Label seharusnya: facilities'`. Hash `questions.csv` tidak berubah. Kedua berkas dipulihkan dari salinan di `F:\kost-scratch\`; SHA-256 `questions.csv` (`4EBCA4E3…`) dan `review/price.md` (`5361D723…`) identik. | Lulus |
| 5-4 | `.\.venv\Scripts\pytest.exe -v` di `ml/` (log 394) | Lulus | 1 gagal dari 146 di test unit `test_review_apply_rejects_conflict_and_hash_mismatch_without_modifying_csv`: subkasus (b) memakai ulang direktori tinjauan subkasus (a), sehingga `export_review_files` mempertahankan konflik lama yang `group_hash`-nya belum berubah. Test diperbaiki memakai `review_dir_b` terpisah. | Diperbaiki |
| 5-5 | `.\.venv\Scripts\pytest.exe -v` di `ml/` (log 395) | Lulus | 146 passed (3 test baru untuk CP8 dan sinkronisasi 7 berkas `review/*.md` nyata di repo), termasuk `test_boundaries.py`. | Lulus |
| 5-6 | `npm test` di `web/` (log 396) | Lulus | 64 berkas, 1100 test lulus. | Lulus |

## Task 6 — Modul dan eksekusi pembagian data latih dan uji deterministik (25 November 2026)

Dibuat `ml/pipelines/chatbot_dataset/split.py` (`stratified_group_split`,
`build_summary`, `render_split_bytes`, `write_split_outputs`) dan subperintah
CLI `split` (`--seed 42`, `--test-ratio 0.2`, `--out-dir`). Hasil keluaran di
`data/simulated/chatbot-questions/` (`train.csv`, `test.csv`,
`split-summary.json`) **hanya bukti bahwa pipeline berjalan dan ditandai belum
final** (`split_status: "preliminary_unreviewed"`, `ready_for_spec_10: false`,
`reviewed_rows: 0`, `pending_rows: 210`, `fully_reviewed: false`) sampai task 8
selesai.

| No | Perintah | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 6-1 | `.\.venv\Scripts\python.exe -m pipelines.chatbot_dataset split` di `ml/` (log 397) | Keluar kode `0`; 0 kebocoran; status `preliminary_unreviewed` | Lulus: `train=170 baris (56 grup)`, `test=40 baris (14 grup)`, 5–6 contoh uji dan 2 grup uji per kategori, `overlapping_groups=0`, `overlapping_normalized_texts=0`, `ready_for_spec_10=False`. | Lulus |
| 6-2 | Percobaan negatif **N1**: sisipkan satu baris dari grup `PG_PRICE_01` milik `train.csv` ke `test.csv` (log 398) | Test CP1 dan CP3/Q10 gagal | Keduanya gagal: `test_repo_split_files_have_zero_leakage_and_meet_thresholds` (`Kebocoran paraphrase_group: ['PG_PRICE_01']`) dan `test_repo_split_files_match_fresh_seed_42_run_byte_for_byte`. | Lulus |
| 6-3 | Percobaan negatif **N6**: tukar seluruh grup `PG_PRICE_01` <-> `PG_PRICE_04` antara `train.csv` dan `test.csv` tanpa mengubah `questions.csv` (log 399) | Test CP3/Q10 gagal sementara CP1 tetap lulus | Tepat: zero-leakage test lulus, tetapi `test_repo_split_files_match_fresh_seed_42_run_byte_for_byte` gagal. Kedua berkas dipulihkan dari salinan `F:\kost-scratch\`; SHA-256 `train.csv` (`01E7D419…`) dan `test.csv` (`73EF5E66…`) identik. | Lulus |
| 6-4 | `.\.venv\Scripts\pytest.exe -v` di `ml/` (log 400) | Lulus | 150 passed (4 test baru mencakup CP1–CP3, CP5, penukaran grup kecil, gabungan `simulated`+`clean`, R4.6, finalitas split, dan Q10 byte-per-byte), termasuk `test_boundaries.py`. | Lulus |
| 6-5 | `npm test` di `web/` (log 401) | Lulus | 64 berkas, 1100 test lulus. | Lulus |

## Task 7 — Kamus data (`data/data-dictionary.md`) (25 November 2026)

Ditambahkan bagian `## Dataset pertanyaan chatbot` di `data/data-dictionary.md`
yang memuat seluruh butir R7.1, Jawaban 1–5, contoh pertanyaan campuran Q1
(*"Kamar AC yang kosong harganya berapa?"* -> `price`), catatan bahwa nilai
`answerable` dapat berubah bila UMKM menambah data, keterbatasan ukuran sampel
uji kecil (R3.5), angka dan status peninjauan apa adanya (`reviewed = 0`,
`pending = 210`), serta penanda tegas bahwa hasil pembagian dari task 6 **belum
final** (`preliminary_unreviewed`, `ready_for_spec_10: false`) sampai task 8
selesai. Tidak menyebut nama literal platform properti yang dikecualikan.

| No | Perintah | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 7-1 | `.\.venv\Scripts\pytest.exe -v` di `ml/` (log 402) | Lulus | 150 passed, termasuk `test_boundaries.py` pada `data/data-dictionary.md`. | Lulus |
| 7-2 | `npm test` di `web/` (log 403) | Lulus | 64 berkas, 1100 test lulus, termasuk `repo-secrets.test.ts`. | Lulus |
| 7-3 | Pemeriksaan manual kelengkapan seluruh butir R7.1 dan aturan finalitas | Lengkap | Seluruh butir R7.1, contoh Q1, pengungkapan pembuatan berbantuan AI, dan status belum final tercantum. | Lulus |

## Status berhenti sebelum Task 8 (25 November 2026)

Task 1 sampai 7 selesai. Eksekusi berhenti sebelum **Task 8 (`[Pemilik repo]`)**
karena tinjauan label pada `data/simulated/chatbot-questions/review/*.md`
dikerjakan langsung oleh pemilik repo. Indikator "label yang diperiksa" di
`docs/project-plan.md` baris 49 tetap dilaporkan *sebagian (menunggu peninjauan
pemilik repo)* hingga Task 8 selesai 100% `reviewed` dan pembagian ulang
menghasilkan `split_status: "final_reviewed"`.

## Revisi draf dataset dari wawancara pengelola (27 November 2026)

Selama Task 8 masih ditunda, `requirements.md`, `design.md`, dan `tasks.md`
spec 8 diperbarui lebih dulu (`CLAUDE.md` bagian 2) untuk menambahkan nilai
`source_type = interview_informed` di folder `data/simulated/chatbot-questions/`
serta contoh aturan prioritas *"harga itu sudah termasuk apa saja"*
(`house_rules` vs `price`). Pipeline (`schema.py`, `validate.py`, `split.py`,
`review.py`, `__main__.py`), `questions.csv` (+20 baris `Q211`–`Q230`
berstatus `interview_informed` tanpa angka wawancara, pemindahan `Q175` ke
`PG_RULES_13` untuk mencegah kebocoran parafrasa), `review/*.md`,
`train.csv`/`test.csv`/`split-summary.json` (tetap `preliminary_unreviewed`,
`ready_for_spec_10: false`, `pending = 230`), `data/data-dictionary.md`, dan
`ml/tests/test_chatbot_dataset.py` (+2 test baru) diperbarui.

| No | Perintah | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| R1-1 | `.\.venv\Scripts\python.exe -m pipelines.chatbot_dataset validate && review-export && split` di `ml/` (log 422) | Keluar kode `0`; 230 baris, 77 grup, rasio ≤ 1,5:1, 0 kebocoran, tetap `preliminary_unreviewed` | Lulus: `230 baris, 77 grup parafrasa, 7 kategori (reviewed=0, pending=230)`, rasio `1,47 : 1` (`house_rules` 44 vs min 30), `train=186 baris (62 grup)`, `test=44 baris (15 grup)`, `overlapping_groups=0`, `overlapping_normalized_texts=0`, `ready_for_spec_10=False`. | Lulus |
| R1-2 | `.\.venv\Scripts\pytest.exe -v` di `ml/` (log 423) | Lulus | 152 passed (termasuk 2 test baru `interview_informed` dan `test_boundaries.py`). | Lulus |

## Task 8a & Revisi Audit 77 Grup (28 November 2026)

Atas persetujuan pemilik repo (Jawaban 5a & Q11 di `docs/keputusan.md`), pipeline
diperbarui pada Task 8a (kotak centang netral `- [ ] Sudah ditinjau`, pelestarian
`reviewed_by` multi-peninjau, dan field `review.reviewers` di `split-summary.json`;
log 431 `pytest` 153 passed, log 432 `npm test` 1104 passed).

Selanjutnya seluruh 77 grup (230 baris) direvisi berdasarkan audit 28 November
2026 (58 grup tidak berubah; 19 grup diperbaiki untuk menutup potensi kebocoran
parafrasa antar-grup dan ketidakcocokan kalimat; 4 grup baru ditambahkan agar
setiap kategori tetap memiliki ≥10 grup):

| Jenis revisi | Rincian perubahan |
| --- | --- |
| 6 penggabungan grup | `PG_AVAILABILITY_07` → `PG_AVAILABILITY_01` (7 baris); `PG_LOCATION_07` → `PG_LOCATION_03` (6 baris); `PG_LOCATION_10` → `PG_LOCATION_05` (4 baris); `PG_AMBIGUOUS_10` (`Q150` → `PG_AMBIGUOUS_01`, `Q149` → `PG_AMBIGUOUS_04`); `PG_RULES_11` → `PG_RULES_02` (7 baris campuran); `PG_RULES_13` → `PG_RULES_12` (7 baris campuran). |
| 2 pemindahan baris | `Q093` (`PG_LOCATION_01` → `PG_LOCATION_06`, wilayah); `Q107` (`PG_LOCATION_05` → `PG_LOCATION_01`, alamat lengkap). |
| 4 penulisan ulang | `Q059` (`PG_FACILITIES_10`), `Q215` (`PG_FACILITIES_11`), `Q136` (`PG_AMBIGUOUS_05`), `Q174` (`PG_RULES_08`). |
| 4 grup baru (`Q231`–`Q242`, `team_authored`) | `PG_AVAILABILITY_11` (status kamar tertentu), `PG_LOCATION_11` (letak rumah kamar tertentu), `PG_LOCATION_12` (jam pengelola bisa dihubungi), `PG_AMBIGUOUS_11` (kesan umum kost). |

Hasil setelah revisi (sebelum `review-apply`, seluruh baris tetap `pending`):
**242 baris, 75 grup** (`price` 33/11, `facilities` 33/11, `availability` 33/10,
`location_and_contact` 36/10, `ambiguous_or_general` 33/10, `house_rules` 44/13,
`out_of_scope` 30/10; rasio maks/min `1,47 : 1` ≤ `1,5 : 1`; 222 `team_authored` +
20 `interview_informed`). Log verifikasi Task 4: `log-433-pytest-t4.txt` dan
`log-434-unit-t4.txt`.
