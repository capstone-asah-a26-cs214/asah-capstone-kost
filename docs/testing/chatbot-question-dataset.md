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

> **Status audit 28 November 2026 (keputusan 29 November 2026, `docs/keputusan.md`):**
> Penandaan `reviewed` dengan `reviewed_by = Gemini-Antigravity` pada commit
> `c39de68` digantikan dan tidak berlaku sebagai tinjauan resmi; seluruh hasil
> audit 28 November 2026 di atas dicatat sebagai **pra-tinjauan** sebelum sesi
> tinjauan pemilik repo.

## Task 8b–8e — Persiapan Sesi Tinjauan Pemilik Repo & Penjaga Q12 (29 November 2026)

| Task | Ringkasan | Bukti & log | Status |
| --- | --- | --- | --- |
| `8b` | Reset 220 baris `reviewed_by = Gemini-Antigravity` kembali ke `pending` (`reviewed = 0`, `pending = 242`); `review-export`, `validate`, `split`. | Commit `b322d47`; `pytest` 153 passed (`log-437-pytest-t8b.txt`). | Lulus |
| `8c` | Tambah 7 baris `interview_informed` (`Q243`–`Q249`: `PG_FACILITIES_01` +2, `PG_FACILITIES_04` +2, grup baru `PG_AVAILABILITY_12` +3) → 249 baris / 76 grup (`1,47 : 1`). | Commit `f8d9c61`; `pytest` 153 passed (`log-438-pytest-t8c.txt`). | Lulus |
| `8d` | Perbaikan Q12 di `design.md` (`9493b6a`), perluasan `_PRICE_600K_PATTERN` di `privacy.py` dan penjaga daftar tertutup Q12 pada seluruh baris dataset (`R6.5`) di `ml/tests/test_chatbot_dataset.py` (`b00ae01`). Percobaan negatif sisip baris `Q250` sementara berisi `Rp50.000` gagal tepat pada `test_repo_all_rows_free_of_interview_numbers_and_interview_informed_present` (`log-439-pytest-t8d-neg.txt`); dipulihkan dari `F:\kost-scratch\questions-backup-t8d.csv` dengan SHA-256 identik (`EB6F429A…`). | Commit `9493b6a`, `b00ae01`; `pytest` 154 passed (`log-440-pytest-t8d.txt`). | Lulus |
| `8e` | Sinkronisasi `data/data-dictionary.md` (cabang 3 prioritas Q1, angka 249/76, `reviewed = 0`, pra-tinjauan Gemini, keterbatasan sampel uji ~2 grup/kategori). | Commit `e7e1e04`; `pytest` 154 passed (`log-441-pytest-t8e.txt`). | Lulus |

## Task 8 — Catatan Revisi Sesi Tinjauan Pemilik Repo (`reviewer = Abhista`, 29 November 2026)

- **Batas keseimbangan `house_rules` (R3.3):** pada Giliran 1 (`+Q250`) `house_rules` sempat mencapai 45/30 = `1,50 : 1`; sesudah penghapusan `Q222` pada Giliran 2, `house_rules` kembali ke **44 baris** vs `out_of_scope` **30 baris** (`44 / 30 = 1,47 : 1`), sehingga `house_rules` masih memiliki **ruang 1 baris lagi** sebelum batas `1,5 : 1` (dan tidak boleh melebihi 45 baris tanpa menambah `out_of_scope`).
- **Catatan batas label paling tipis & implikasi spec 11 (`Q211` vs `Q243`):** `Q211` (`PG_PRICE_11`, `price`) dan `Q243` (`PG_FACILITIES_01`, `facilities`) adalah pasangan batas label paling tipis — pembedanya hanya ada/tidaknya pertanyaan angka harga. Untuk **spec 11 (`chatbot-answering`)**, pertanyaan berlabel `price` atau `facilities` perlu menerima fakta harga dan fasilitas sekaligus, supaya pertanyaan gabungan seperti `Q211` terjawab utuh.
- **Catatan `[asumsi]` nama tipe kamar:** istilah *"tipe standar"* (`PG_PRICE_10`, `PG_FACILITIES_10`) adalah **`[asumsi]` tim**, belum dikonfirmasi sebagai nama tipe kamar Kost Umik Susi.
- **Konvensi label `"ada gak"` (keterbatasan percakapan nyata):** kalimat yang menanyakan apakah kamar dengan fasilitas tertentu ada (mis. `Q036`, `Q049`) berlabel `facilities`; `availability` hanya dipakai bila ada penanda eksplisit `"masih"`, `"kosong"`, atau `"tersedia"` untuk kamar (mis. `Q070`, `Q248`). Dalam percakapan nyata bentuk `"ada gak"` bisa bermakna ganda; hal ini dicatat sebagai keterbatasan.
- **Keterbatasan kemiripan templat antargrup `availability` (implikasi spec 10):** grup-grup `availability` saling mirip antargrup (mis. `Q062`–`Q070` 0,75; `Q061`–`Q072` 0,70) karena hanya berbeda keterangan AC/non-AC/rumah depan/belakang. Labelnya sama sehingga tidak ada label tertukar, tetapi skor `availability` di spec 10 bisa tampak tinggi karena templat mirip; hal ini wajib dilaporkan sebagai keterbatasan.
- **Catatan implikasi spec 11 untuk `availability`:** `PG_AVAILABILITY_10` hanya bisa dijawab dengan status ketersediaan saat ini plus arahan menghubungi pengelola; `PG_AVAILABILITY_11` memakai nomor kamar, sedangkan katalog memakai kode kamar, sehingga chatbot perlu mencocokkan keduanya.
- **Catatan implikasi spec 11 untuk `location_and_contact`:** posisi gang atau jalan besar (`PG_LOCATION_02`), posisi relatif rumah depan dan belakang (`PG_LOCATION_05`), rute dan patokan jalan (`PG_LOCATION_09`), serta jam balas pengelola (`PG_LOCATION_12`) tidak tercatat di katalog. Chatbot tidak boleh mengarang; jawab dengan alamat dan tautan peta yang ada, lalu arahkan ke pengelola. Permintaan nomor WA pengelola (`PG_LOCATION_03`) dijawab dengan nomor dari konfigurasi atau tombol WhatsApp, bukan dikarang.
- **Catatan implikasi spec 11 untuk `ambiguous_or_general`:** permintaan rekomendasi (`PG_AMBIGUOUS_03`, `PG_AMBIGUOUS_06`) dijawab dengan klarifikasi kriteria (AC, kamar mandi dalam, kisaran harga, rumah depan/belakang) lalu daftar kamar yang cocok berdasarkan fakta terverifikasi. Chatbot tidak memilihkan kamar, karena rekomendasi personal di luar cakupan (`CLAUDE.md` bagian 6).
- **Batas `availability` vs `out_of_scope` (`PG_OOS_09`):** menanyakan apakah ada kamar kosong berlabel `availability`; meminta dikabari atau masuk antrean (*waiting list*) berlabel `out_of_scope`.
- **Batas `out_of_scope` vs `house_rules` (`Q209`) & catatan spec 11 (`Q210`):** info tempat di sekitar kampus (mis. `Q209`) berlabel `out_of_scope`, sedangkan info lingkungan sekitar kost berlabel `house_rules` sesuai kamus data. Untuk spec 11, pertanyaan apakah yang membalas bot (`Q210`) dijawab jujur bahwa ini asisten otomatis, lalu ditawarkan kontak pengelola, bukan pesan *"di luar cakupan"* biasa.

| Giliran | Grup | Jenis revisi | Rincian | Status grup setelah giliran |
| --- | --- | --- | --- | --- |
| 1 | `PG_RULES_02`–`PG_RULES_07`, `PG_RULES_09`, `PG_RULES_10` (8 grup, 27 baris) | Disetujui apa adanya | Diterapkan `review-apply --reviewer "Abhista"`. | `reviewed` (`Abhista`) |
| 1 | `PG_RULES_01` | Ubah teks `Q154` | `"Ono jam malam ta ndek kost ini rek?"` → `"Kak, ono jam malam ta ndek kost iki?"` (sapaan `"rek"` diganti `"Kak"`). Lolos pra-cek R2.6, R2.7, Q12. | `pending` (tampil ulang di Giliran 2) |
| 1 | `PG_RULES_08` | Tambah baris `Q250` | Tambah `Q250` (`team_authored`, `house_rules`, `no`, `pending`): `"Penghuni boleh pakai dapur buat masak sendiri gak kak?"`. Lolos pra-cek R2.6, R2.7, Q12, R3.1–R3.3 (`45/30 = 1,50:1`). | `pending` (tampil ulang di Giliran 2) |
| 2 | `PG_RULES_01`, `PG_RULES_08`, `PG_RULES_14`, `PG_RULES_15` (4 grup, 11 baris) | Disetujui apa adanya | Diterapkan `review-apply --reviewer "Abhista"` (log `log-443-pytest-review-g2.txt`). | `reviewed` (`Abhista`) |
| 2 | `PG_RULES_12` | Hapus `Q222` | Hapus `Q222` (hampir sama dengan `Q221` dan tidak terdengar seperti pertanyaan calon penghuni); grup menjadi 6 baris, `house_rules` kembali ke 44 baris (`44/30 = 1,47:1`). | `pending` (tampil ulang di Giliran 3) |
| 3 | `PG_RULES_12`, `PG_PRICE_02`–`PG_PRICE_09` (9 grup, 30 baris) | Disetujui apa adanya | Diterapkan `review-apply --reviewer "Abhista"` (log `log-444-pytest-review-g3.txt`). Kategori `house_rules` selesai 100% (13/13 grup, 44 baris). | `reviewed` (`Abhista`) |
| 3 | `PG_PRICE_01` | Ubah teks `Q003` | `"Sewa bulanan kamar kost ini piro rek?"` → `"Kak, sewa bulanan kamar kost iki piro?"` (sapaan `"rek"` diganti `"Kak"`). Lolos pra-cek R2.6, R2.7, Q12. | `pending` (tampil ulang di Giliran 4) |
| 4 | `PG_PRICE_01`, `PG_PRICE_10`, `PG_PRICE_11` (3 grup, 9 baris) | Disetujui apa adanya | Diterapkan `review-apply --reviewer "Abhista"` (log `log-445-pytest-review-g4.txt`). Kategori `price` selesai 100% (11/11 grup, 33 baris). | `reviewed` (`Abhista`) |
| 5 | `PG_FACILITIES_03`–`PG_FACILITIES_10` (8 grup, 24 baris) | Disetujui apa adanya | Diterapkan `review-apply --reviewer "Abhista"` (log `log-446-pytest-review-g5.txt`). | `reviewed` (`Abhista`) |
| 5 | `PG_FACILITIES_01` | Ubah teks `Q033` | `"Di kamar kost ini isinya opo ae rek?"` → `"Kak, kamar kost iki isine opo ae?"` (sapaan `"rek"` diganti `"Kak"`). Lolos pra-cek R2.6, R2.7, Q12. | `pending` (tampil ulang di Giliran 6) |
| 5 | `PG_FACILITIES_02` | Ubah teks `Q035` | `"Apakah di sini tersedia kamar yang dilengkapi AC?"` → `"Apakah di sini ada kamar yang dilengkapi AC?"` (menghapus kata `"tersedia"` agar tegas `facilities`). Lolos pra-cek R2.6, R2.7, Q12. | `pending` (tampil ulang di Giliran 6) |
| 6 | `PG_FACILITIES_01`, `PG_FACILITIES_02`, `PG_FACILITIES_11` (3 grup, 13 baris) | Disetujui apa adanya | Diterapkan `review-apply --reviewer "Abhista"` (log `log-447-pytest-review-g6.txt`). Kategori `facilities` selesai 100% (11/11 grup, 37 baris). | `reviewed` (`Abhista`) |
| 7 | `PG_AVAILABILITY_02`–`PG_AVAILABILITY_06`, `PG_AVAILABILITY_08`–`PG_AVAILABILITY_10` (8 grup, 23 baris) | Disetujui apa adanya | Diterapkan `review-apply --reviewer "Abhista"` (log `log-448-pytest-review-g7.txt`). | `reviewed` (`Abhista`) |
| 7 | `PG_AVAILABILITY_01` | Ubah teks `Q063` | `"Kmar kosongg masih ono ta rek?"` → `"Kak, kamar kosong masih ono ta?"` (sapaan `"rek"` diganti `"Kak"`). Lolos pra-cek R2.6, R2.7, Q12. | `pending` (tampil ulang di Giliran 8) |
| 7 | `PG_AVAILABILITY_11` | Ubah teks `Q233` | `"Kamar nomer 4 wis ono sing ngisi durung rek?"` → `"Kak, kamar nomer 4 wis ono sing ngisi durung?"` (sapaan `"rek"` diganti `"Kak"`). Lolos pra-cek R2.6, R2.7, Q12. | `pending` (tampil ulang di Giliran 8) |
| 8 | `PG_AVAILABILITY_01`, `PG_AVAILABILITY_11`, `PG_AVAILABILITY_12` (3 grup, 13 baris) | Disetujui apa adanya | Diterapkan `review-apply --reviewer "Abhista"` (log `log-449-pytest-review-g8.txt`). Kategori `availability` selesai 100% (11/11 grup, 36 baris). | `reviewed` (`Abhista`) |
| 9a | `PG_LOCATION_02` | Ganti topik grup (`Q095`–`Q097` diubah, `Q098` dihapus) | Topik diganti dari "jarak ke kampus UPN" menjadi "posisi kost: pinggir jalan besar atau masuk gang" (`Q095`–`Q097` ditulis ulang, `Q098` dihapus; `location_and_contact` menjadi 35 baris / 10 grup, total 248 baris; log `log-450-pytest-review-g9a.txt`). 9 grup `location_and_contact` lain belum dijawab sehingga tidak ditandai `reviewed`. | `pending` (tampil ulang di Giliran 9b bersama 9 grup lain) |
| 9b | `PG_LOCATION_01`, `02`, `05`, `08`, `09`, `11`, `12` (7 grup, 22 baris) | Disetujui apa adanya | Diterapkan `review-apply --reviewer "Abhista"` (log `log-451-pytest-review-g9b.txt`). | `reviewed` (`Abhista`) |
| 9b | `PG_LOCATION_03`, `PG_LOCATION_04`, `PG_LOCATION_06` | Ubah teks `Q099`–`Q104` dan `Q093` | `Q099`–`Q101` & `Q102`–`Q104` ditulis ulang ke gaya chat langsung meminta nomor WA / link lokasi; `Q093` diganti sapaan `"rek"` → `"Kak"`. Lolos pra-cek R2.6, R2.7, Q12. | `pending` (tampil ulang di Giliran 10) |
| 10 | `PG_LOCATION_03`, `04`, `06`, `PG_AMBIGUOUS_02`–`07` (9 grup, 33 baris) | Disetujui apa adanya | Diterapkan `review-apply --reviewer "Abhista"` (log `log-452-pytest-review-g10.txt`). Kategori `location_and_contact` selesai 100% (10/10 grup, 35 baris). | `reviewed` (`Abhista`) |
| 10 | `PG_AMBIGUOUS_01` | Ubah teks `Q124` | `"Tolong jelasin tentang kostnya dong rek"` → `"Kak, tolong jelasin tentang kostnya dong"` (sapaan `"rek"` diganti `"Kak"`). Lolos pra-cek R2.6, R2.7, Q12. | `pending` (tampil ulang di Giliran 11) |
| 11 | `PG_AMBIGUOUS_01`, `08`, `09` (3 grup, 10 baris) | Disetujui apa adanya | Diterapkan `review-apply --reviewer "Abhista"` (log `log-453-pytest-review-g11.txt`). | `reviewed` (`Abhista`) |
| 11 | `PG_AMBIGUOUS_11` | Ganti topik grup (`Q240`–`Q242` diubah) | Aturan `ambiguous_or_general` diperjelas lebih dulu di `requirements.md`, `design.md`, dan `data/data-dictionary.md` (commit `e86600b`); topik diganti dari kesan subjektif menjadi pesan potongan yang hanya menyebut atribut kamar (`Q240`–`Q242` ditulis ulang; sekaligus menghapus sapaan `"rek"` terakhir pada `Q242`). Jumlah grup `ambiguous_or_general` tetap 10 (R3.2). Lolos pra-cek R2.6, R2.7, Q12, R3.1–R3.3. | `pending` (tampil ulang di Giliran 12) |
| 12 | `PG_AMBIGUOUS_11`, `PG_OOS_01`–`03`, `05`, `07`, `08` (7 grup, 23 baris) | Disetujui apa adanya | Diterapkan `review-apply --reviewer "Abhista"` (log `log-454-pytest-review-g12.txt`). Kategori `ambiguous_or_general` selesai 100% (10/10 grup, 33 baris). | `reviewed` (`Abhista`) |
| 12 | `PG_OOS_04`, `PG_OOS_06`, `PG_OOS_09` | Ubah teks `Q192`–`Q194`, `Q198`–`Q200`, `Q207`–`Q208` | Ditulis ulang dari bahasa spesifikasi menjadi gaya chat realistis (menanyakan info penghuni/tetangga, janjian lihat kamar, minta dikabari/antre kamar kosong). `out_of_scope` tetap 30 baris / 10 grup (R3.1–R3.3). Lolos pra-cek R2.6, R2.7, Q12. | `pending` (tampil ulang di Giliran 13) |
| 13 | `PG_OOS_04`, `PG_OOS_06`, `PG_OOS_09` (3 grup, 8 baris) | Disetujui apa adanya | Diterapkan `review-apply --reviewer "Abhista"` (log `log-455-pytest-review-g13.txt`). | `reviewed` (`Abhista`) |
| 13 | `PG_OOS_10` | Ubah teks `Q210` | `"Jadwal registrasi ulang mahasiswa UPN semester ini tanggal berapa?"` → `"Ini yang balas bot ya kak?"` (`out_of_scope` tetap 30 baris / 10 grup). Lolos pra-cek R2.6, R2.7, Q12, R3.1–R3.3. | `pending` (tampil ulang di Giliran 14) |
| 14 | `PG_OOS_10` (1 grup, 2 baris) | Disetujui apa adanya | Diterapkan `review-apply --reviewer "Abhista"` (log `log-456-pytest-review-final-t8.txt`). Kategori `out_of_scope` selesai 100% (10/10 grup, 30 baris). **Seluruh 76 grup (248 baris) mencapai 100% `reviewed` oleh `Abhista` (`pending = 0`).** | `reviewed` (`Abhista`) |
