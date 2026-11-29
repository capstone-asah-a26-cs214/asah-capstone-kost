# Tasks — chatbot-question-dataset

> **Status:** disetujui pemilik repo, 25 November 2026, dari `requirements.md` dan `design.md` di folder ini (Jawaban 1–6; rincian Q1–Q10 diterima dengan tambahan pada Q1, Q3, dan Q4; dicatat di `docs/keputusan.md`), dengan satu tambahan sebelum implementasi: hasil pembagian dari task 6 hanya bukti bahwa pipeline berjalan dan ditandai **belum final** di `split-summary.json` serta `data/data-dictionary.md`; task 8 wajib menjalankan ulang pembagian sesudah `review-apply`, dan hanya pembagian sesudah 100% `reviewed` yang boleh dipakai spec 10. Pada 27 November 2026 (selama task 8 masih ditunda), draf dataset direvisi atas persetujuan pemilik repo dengan penambahan `source_type = interview_informed` (20 baris baru dari topik wawancara pengelola tanpa angka wawancara; seluruh baris tetap `pending` dan split tetap `preliminary_unreviewed`). Pada 28 November 2026 (Jawaban 5a & Q11), pipeline tinjauan diperbarui (task 8a, commit `869f962`) dan struktur grup direvisi sesuai audit 77 grup menjadi 242 baris / 75 grup (commit `89db373`), sempat diikuti penerapan `reviewed_by = "Gemini-Antigravity"` pada 67 grup (commit `c39de68`). **Pada 29 November 2026 (Revisi pemilik repo & Q12):** pemilik repo menetapkan bahwa status `reviewed` dengan `reviewed_by = "Gemini-Antigravity"` **tidak berlaku sebagai tinjauan** dan menambahkan task bernomor **8b–8e** sebelum sesi tinjauan pemilik repo (**task 8**) dan split final (**task 9**): (a) mengembalikan baris `Gemini-Antigravity` ke `pending`, (b) menambah 7 baris `interview_informed` baru (Usulan A, B, C mulai `Q243`; tanpa Usulan D), (c) menutup celah penjaga angka wawancara (`privacy.py` + test Q12), (d) menyinkronkan `data/data-dictionary.md`, (e) sesi tinjauan interaktif pemilik repo atas seluruh 76 grup memakai inisial pemilik repo, dan (f) split final & dokumen akhir. Kotak centang tiap task menunjukkan keadaan terakhir.
>
> **Penanda:** sama dengan `requirements.md` dan `design.md`. "Rn.m" menunjuk kriteria `requirements.md` spec ini; "`project-foundation` n.m" menunjuk kriteria spec `project-foundation`; "CPn" menunjuk "Correctness Properties" di `design.md`; "Q1" sampai "Q12" menunjuk "Rincian turunan" di `design.md`; "N1" sampai "N6" menunjuk percobaan negatif di `design.md`.
>
> **Pelaporan jujur:** pertanyaan buatan tim di `data/simulated/chatbot-questions/` disusun dengan bantuan asisten AI lalu ditinjau pemilik repo, **bukan** dikumpulkan dari calon penghuni (Jawaban 5). Hasil audit AI sebelumnya dicatat di catatan uji sebagai **pra-tinjauan**, bukan tinjauan resmi. Selama task 8 (sesi tinjauan pemilik repo) belum selesai 100%, indikator "label yang diperiksa" di `docs/project-plan.md` baris 49 dilaporkan sebagai *sebagian (menunggu peninjauan pemilik repo)* (`CLAUDE.md` bagian 12). Pertanyaan 7–11 untuk Andi dan UMKM tetap terbuka dengan bawaan **[asumsi]**.

## Urutan dan ketergantungan

Spec ini tidak menyentuh `web/`, `ml/app/`, atau proyek Google Cloud, dan tidak bergantung pada spec 7 (`room-data-analysis`) maupun spec 9 (`clustering-comparison`). Hasilnya menjadi masukan spec 10 (`question-classification`) dan spec 11 (`model-service-chatbot`).

Di dalam spec ini, task dikerjakan berurutan menurut nomornya (`1`–`7` -> `8a` -> `8b` -> `8c` -> `8d` -> `8e` -> `8` -> `9`). Baris `Menunggu:` menyebut task yang harus selesai lebih dulu. Pada **task 8**, pemilik repo memutuskan setiap grup secara eksplisit dalam sesi tinjauan, dan asisten hanya menuliskan hasilnya lewat `review-export`/`review-apply` memakai inisial pemilik repo.

## Aturan kerja

- Satu task per giliran: ubah berkas/kode, jalankan test, laporkan berkas yang berubah dan hasil test, lalu centang. Task berikutnya menunggu diminta.
- Satu task satu commit. Pesan commit berbahasa Inggris.
- Gerbang uji untuk spec ini (tidak menyentuh `web/`): setelah setiap task implementasi (`8b`–`8e`) dan setiap giliran sesi tinjauan (`8`), jalankan `.venv\Scripts\python -m pytest` di folder `ml/` dengan output lengkap tersimpan ke berkas log bernomor di scratchpad (`F:\kost-scratch\`); pada pemeriksaan akhir (`task 9`) jalankan `pytest` di `ml/` **dan** `npm test` di `web/` (penjaga `repo-secrets.test.ts` dan `evidence-map.test.ts`). Bila ada test gagal, sebutkan nama test dari log. Working tree tidak diubah selama sebuah run test berjalan (`CLAUDE.md` bagian 2).
- Percobaan negatif (N1–N6): salin berkas asli ke `F:\kost-scratch\` sebelum diubah, jalankan `pytest` dengan log tersimpan dan pastikan gagal tepat pada pemeriksaan yang dimaksud, pulihkan dari salinan di `F:\kost-scratch\`, lalu pastikan SHA-256 identik dengan sebelum diubah. Dilarang memakai `git checkout --` atau `git stash`. Hasilnya dicatat di `docs/testing/chatbot-question-dataset.md`.
- Tidak ada paket Python baru; seluruh modul memakai pustaka standar Python 3.12 dan `pytest==9.2.0` yang sudah terpasang (`ml/requirements.txt` dan `ml/requirements-dev.txt` tidak diubah).
- Kepatuhan `ml/tests/test_boundaries.py`: tidak ada impor atau path ke `web/`, tidak ada Firestore/Storage, tidak ada konstanta string memuat `tok`+`en` / `authorization` / `bearer` / `x-api-key` di `ml/pipelines/`, dan tidak ada byte nama platform properti yang dikecualikan di `ml/` maupun `data/`.
- Aturan kejujuran tinjauan (Jawaban 5; revisi 29 November 2026): asisten **dilarang** mengisi `review_status = reviewed` atas penilaiannya sendiri dan **tidak pernah** menulis nama asisten pada `reviewed_by`. Status `reviewed` hanya ditulis lewat `review-apply --reviewer "<inisial>"` untuk grup yang dijawab secara eksplisit oleh pemilik repo (*"setuju"* / *"setuju semua"*) dalam sesi tinjauan; diam, *"oke"*, *"lanjut"*, atau jawaban tidak jelas bukan persetujuan dan wajib ditanyakan ulang.
- Tanpa data pribadi (nama asli, nomor HP/WA, email, rekening, NIK/KTP/NIM, tautan akun pribadi), tanpa Rp600 ribu (bentuk angka maupun huruf), tanpa angka wawancara (daftar tertutup Q12), dan tanpa perintah ke proyek Google Cloud sungguhan.
- Hasil uji tiap task dicatat di `docs/testing/chatbot-question-dataset.md`, yang dibuat di task 1.

## Tasks

- [x] **1. Catatan uji dan pembaruan kontrak API 4.3**
  - Buat `docs/testing/chatbot-question-dataset.md` sebagai catatan uji spec ini.
  - Perbarui `docs/api-contract.md` bagian 4.3 (`POST /classify`) dengan tabel tujuh kategori intent yang disetujui (`price`, `facilities`, `availability`, `location_and_contact`, `ambiguous_or_general`, `house_rules`, `out_of_scope`) serta catatan bahwa `unknown` hanya keluaran runtime saat keyakinan rendah; tambahkan satu baris di bagian 6 "Riwayat perubahan" (catatan v0.5, tanpa mengubah endpoint, field, atau kode error). Dilakukan lebih dulu sebelum kode yang memakainya ditulis (`CLAUDE.md` bagian 5; Jawaban 6).
  - Bukti: `pytest` di `ml/` dan `npm test` di `web/` lulus dengan log tersimpan di `F:\kost-scratch\`; pemeriksaan manual bahwa daftar 7 kategori di kontrak 4.3 persis sama dengan Jawaban 1.
  - _Requirements: R1.1, R1.5, R7.4, R7.5_

- [x] **2. Kerangka paket `chatbot_dataset`, skema, dan modul validasi**
  - Buat paket `ml/pipelines/chatbot_dataset/` (100% pustaka standar Python 3.12, tanpa paket baru):
    - `__init__.py`
    - `schema.py`: konstanta `INTENTS`, `INTENT_ANSWERABLE`, `CSV_COLUMNS`, dataclass `QuestionRow`, `normalize_text(text)` (Q7), dan aturan urutan prioritas Q1.
    - `validate.py`: `load_sources(sim_path, clean_path)` yang menggabungkan `data/simulated/chatbot-questions/questions.csv` dan (bila ada) `data/clean/chatbot-questions/questions.csv`, lalu `validate_dataset(...)` yang memeriksa seluruh aturan 8 kolom CSV (UTF-8 tanpa BOM, LF, tanpa kolom asing/kosong), `source_type` vs folder (CP6), konsistensi `paraphrase_group` (CP4), keunikan `id` dan teks ternormalisasi (CP2), penolakan `unknown`, keselarasan `review_status` (`pending`/`reviewed`) dan `reviewed_by` (Q3), serta ambang minimum ≥30 contoh, ≥10 grup/kategori, dan rasio maks 1,5:1 (CP5).
    - `__main__.py`: CLI `python -m pipelines.chatbot_dataset validate` (kode keluar `0` bila lulus, `1` bila gagal dengan pesan bahasa Indonesia ke stderr).
  - Buat `ml/tests/test_chatbot_dataset.py` (bagian skema, normalisasi termasuk 500 karakter Unicode/emoji, semua kasus gagal validasi, dan penggabungan `simulated` + `clean`).
  - Bukti: `pytest` di `ml/` (termasuk `test_chatbot_dataset.py` dan `test_boundaries.py`) dan `npm test` di `web/` lulus dengan log tersimpan.
  - Menunggu: task 1.
  - _Requirements: R1.1, R1.4, R1.5, R2.1, R2.2, R2.3, R2.4, R2.6, R3.1, R3.2, R3.3, R4.6, R7.2, R7.3, R7.4; Q1, Q3, Q5, Q7_

- [x] **3. Pemindai privasi dan integrasi ke validasi**
  - Buat `ml/pipelines/chatbot_dataset/privacy.py` (Q8): memindai `row.text` terhadap nomor HP/WA (`08`/`+62`/`628`), deretan ≥9 digit (rekening/NIK/KTP/NIM), alamat email, tautan chat/media sosial pribadi (`wa.me/`, `t.me/`, `instagram.com/`, dll.), nominal terlarang Rp600 ribu (`600rb`, `600.000`, `600 ribu`, `600k`), dan nama platform properti yang dikecualikan (dibangun dari potongan string agar lolos `test_boundaries.py`); memindai `row.reviewed_by` agar tidak memuat `@` atau ≥6 digit. Pelanggaran hanya melaporkan berkas, nomor baris, dan jenis temuan tanpa mencetak teks sensitif.
  - Integrasikan `privacy.py` ke `validate.py`.
  - Tambah test di `ml/tests/test_chatbot_dataset.py`: deteksi seluruh pola larangan (CP7) serta uji anti-*false positive* (*"Kamar 750 ribu masih ada?"*, *"Harga 1.200.000 sudah termasuk Wi-Fi?"*, *"Bisa bayar DP lewat transfer ke rekening kost?"*).
  - Bukti: `pytest` (termasuk `test_boundaries.py`) dan `npm test` lulus dengan log tersimpan.
  - Menunggu: task 2.
  - _Requirements: R2.7, R6.1, R6.4, R7.2, R7.4; Q8_

- [x] **4. Draf dataset pertanyaan buatan tim oleh asisten AI (berstatus `pending`)**
  - **Pekerjaan asisten AI (bukan dari calon penghuni nyata):** susun draf `data/simulated/chatbot-questions/questions.csv` (`source_type = team_authored`) dan siapkan `data/clean/chatbot-questions/.gitkeep`.
  - Isi dataset: tepat 7 kategori resmi, masing-masing minimal 30 contoh dan minimal 10 grup parafrasa unik (total ≥210 contoh, mayoritas grup 2–4 variasi, rasio maks/min ≤1,5:1), variasi gaya bahasa formal dan santai calon penghuni Surabaya/UPN, mengikuti batas kategori & urutan prioritas Q1, bebas duplikat/PII/Rp600 ribu/platform terlarang.
  - **Wajib `pending`:** seluruh baris ditulis dengan `review_status = pending` dan `reviewed_by = ""`. Asisten tidak mengisi `reviewed` pada satu baris pun (Jawaban 5).
  - Tambah test pada `ml/tests/test_chatbot_dataset.py` untuk data nyata di repo (`questions.csv` lulus `validate_dataset` dengan 0 pelanggaran, seluruh baris `pending`, `docs/api-contract.md` 4.3 memuat ketujuh `INTENTS`).
  - Percobaan negatif di `questions.csv` (salinan di `F:\kost-scratch\`, pulihkan & cek SHA-256):
    - **N2:** mengubah `intent` satu baris di dalam sebuah `paraphrase_group` -> test CP4 wajib gagal.
    - **N3:** menyisipkan nomor HP buatan (`081234567890`) di satu baris dan `600rb` di baris lain -> test CP7 wajib gagal pada kedua pelanggaran.
    - **N4:** mengubah `source_type` satu baris menjadi `real_anonymized` -> test CP6 wajib gagal.
  - Bukti: `python -m pipelines.chatbot_dataset validate` keluar kode `0`, `pytest` (termasuk `test_boundaries.py`) dan `npm test` lulus, hasil N2–N4 dicatat di `docs/testing/chatbot-question-dataset.md`.
  - Menunggu: task 1, 2, 3.
  - _Requirements: R1.1–R1.5, R2.1–R2.7, R3.1–R3.4, R5.2, R6.1, R6.3, R6.4, R7.4_

- [x] **5. Modul tinjauan pemilik repo dan ekspor berkas tinjauan per kategori**
  - Buat `ml/pipelines/chatbot_dataset/review.py` dan tambahkan subperintah `review-export` serta `review-apply --reviewer <inisial>` di `__main__.py` (Q3, Q4):
    - `compute_group_hash(rows)`: 12 hex pertama SHA-256 kanonis atas isi grup.
    - `export_review_files`: menghasilkan 7 berkas Markdown per kategori di `data/simulated/chatbot-questions/review/<intent>.md`, tiap grup memuat `group_hash`, daftar baris, `- [ ] Sudah ditinjau pemilik repo`, `- Label seharusnya:`, dan `- Catatan:`. Mempertahankan centang/catatan lama hanya bila `group_hash` tidak berubah.
    - `apply_review_files`:
      - `[x]` + `Label seharusnya:` terisi -> **konflik**, keluar kode `1` tanpa mengubah `questions.csv`;
      - `Label seharusnya:` terisi (pada `[ ]`) atau `Catatan:` terisi (pada `[ ]` maupun `[x]`) -> tidak ditandai `reviewed`, dilaporkan **perlu diperbaiki** (tetap `pending`);
      - `[x]` + `group_hash` tidak cocok -> ditolak dengan kode `1` tanpa mengubah `questions.csv`;
      - `[x]` + `Label seharusnya:` kosong + `Catatan:` kosong + `group_hash` cocok -> ditandai `reviewed` dengan `reviewed_by = <inisial>`.
  - Jalankan `python -m pipelines.chatbot_dataset review-export` untuk menghasilkan 7 berkas `data/simulated/chatbot-questions/review/<intent>.md` (seluruhnya `[ ]`, tidak dicentang asisten).
  - Tambah unit test di `ml/tests/test_chatbot_dataset.py` untuk semua cabang `review-export` dan `review-apply` (CP8), serta verifikasi 7 berkas `review/*.md` di repo sinkron dengan `questions.csv`.
  - Percobaan negatif **N5** (pada salinan di `F:\kost-scratch\` / direktori sementara dari data repo, pulihkan & cek SHA-256 bila menyentuh berkas repo): (a) centang `[x]` lalu ubah satu kata di `questions.csv` -> `review-apply` gagal karena hash tidak cocok; (b) centang `[x]` sekaligus isi `Label seharusnya: facilities` -> `review-apply` gagal melaporkan konflik tanpa mengubah `questions.csv`.
  - Bukti: `pytest` dan `npm test` lulus; hasil N5 dicatat di `docs/testing/chatbot-question-dataset.md`.
  - Menunggu: task 2, 3, 4.
  - _Requirements: R5.1, R5.2, R5.3, R5.4, R5.5, R7.2; Q3, Q4_

- [x] **6. Modul dan eksekusi pembagian data latih dan uji deterministik**
  - Buat `ml/pipelines/chatbot_dataset/split.py` dan tambahkan subperintah `split` (`--seed 42`, `--test-ratio 0.2`, `--out-dir`) di `__main__.py` (Q2, Q6, Q9):
    - `stratified_group_split`: stratifikasi per `intent` berdasarkan `paraphrase_group` dengan `random.Random(seed)`, ≥2 grup & ≥5 contoh uji per kategori (dengan penukaran deterministik bila perlu), post-condition assertion CP1, CP2, CP5.
    - `build_summary` & `write_split_outputs`: validasi penuh sebelum menulis satu byte pun (R4.6), menulis `train.csv`, `test.csv` (8 kolom Q9, LF), dan `split-summary.json` (melaporkan `split_status` bernilai `"preliminary_unreviewed"` bila masih ada baris `pending` atau `"final_reviewed"` bila 100% `reviewed`, `ready_for_spec_10` bernilai `false`/`true`, `reviewed_rows`, `pending_rows`, `fully_reviewed`, `dataset_kind`, `by_source_type`, `by_intent`, `leakage`).
  - Jalankan `python -m pipelines.chatbot_dataset split` untuk menghasilkan `data/simulated/chatbot-questions/train.csv`, `test.csv`, dan `split-summary.json`. **Hasil pembagian dari task 6 ini hanya bukti bahwa pipeline berjalan dan berstatus belum final** (`split_status: "preliminary_unreviewed"`, `ready_for_spec_10: false`, `reviewed_rows: 0`, `fully_reviewed: false`); tidak boleh dipakai untuk melatih/mengevaluasi spec 10 sampai task 8 selesai.
  - Tambah test di `ml/tests/test_chatbot_dataset.py`: CP1–CP3, CP5, kasus batas penukaran grup kecil, penggabungan `simulated` + `clean`, R4.6 (gagal tanpa menimpa keluaran), status finalitas (`preliminary_unreviewed` vs `final_reviewed`), dan **Q10** (berkas `train.csv`, `test.csv`, `split-summary.json` di repo identik byte-per-byte dengan hasil run ulang `seed = 42`).
  - Percobaan negatif (salinan di `F:\kost-scratch\`, pulihkan & cek SHA-256):
    - **N1:** sisipkan satu baris dari sebuah `paraphrase_group` milik `train.csv` ke `test.csv` -> test CP1 dan CP3 wajib gagal.
    - **N6:** tukar satu grup antara `train.csv` dan `test.csv` tanpa mengubah `questions.csv` -> test CP3 / Q10 wajib gagal.
  - Bukti: `pytest` dan `npm test` lulus; hasil N1 dan N6 dicatat di `docs/testing/chatbot-question-dataset.md`.
  - Menunggu: task 2, 3, 4.
  - _Requirements: R4.1, R4.2, R4.3, R4.4, R4.5, R4.6, R7.2, R7.3; Q2, Q6, Q9, Q10_

- [x] **7. Kamus data (`data/data-dictionary.md`)**
  - Tambahkan bagian `## Dataset pertanyaan chatbot` di `data/data-dictionary.md` sesuai R7.1, Jawaban 1–5, dan tambahan Q1:
    - pengungkapan eksplisit bahwa pertanyaan buatan tim disusun dengan bantuan asisten AI lalu ditinjau pemilik repo, **bukan** dikumpulkan dari calon penghuni (Jawaban 5);
    - lokasi kedua folder sumber (`data/simulated/chatbot-questions/` dan `data/clean/chatbot-questions/`), lisensi/izin, dan tanggal dibuat;
    - definisi 7 kategori intent, batas inklusi/eksklusi, urutan prioritas pelabelan tunggal beserta contoh pertanyaan campuran (*"Kamar AC yang kosong harganya berapa?"* berlabel `price` karena intinya harga; pemecah seri hanya dipakai bila inti pertanyaan benar-benar tidak jelas), nilai `answerable` saat dataset dibuat beserta catatan bahwa nilainya dapat berubah bila UMKM menambah data (Jawaban 1, Q1);
    - tabel 8 kolom CSV, metode pembagian 80/20 per `paraphrase_group` dengan `seed = 42`, perintah `python -m pipelines.chatbot_dataset ...`, catatan keterbatasan ukuran sampel uji kecil (R3.5), ringkasan angka serta status tinjauan apa adanya (`reviewed: 0`, `pending: N` sebelum task 8), dan penanda tegas bahwa hasil pembagian dari task 6 **belum final** (hanya bukti pipeline berjalan; tidak boleh dipakai spec 10 sampai task 8 selesai).
  - Tanpa menyebut nama literal platform properti yang dikecualikan agar `ml/tests/test_boundaries.py` tetap lulus.
  - Bukti: pemeriksaan kelengkapan seluruh butir R7.1; `pytest` (termasuk `test_boundaries.py`) dan `npm test` (`repo-secrets.test.ts`) lulus dengan log tersimpan.
  - Menunggu: task 5 dan 6.
  - _Requirements: R1.3, R3.5, R5.4, R6.3, R7.1, R7.4; Q1_

- [x] **8a. Pembaruan pipeline peninjau netral, multi-peninjau, dan `review.reviewers` (Q11 — selesai di commit `869f962`)**
  - Ubah `ml/pipelines/chatbot_dataset/review.py`: teks kotak centang menjadi `- [ ] Sudah ditinjau` (dan regex `_CHECKBOX_RE` selaras), petunjuk header netral, serta pelestarian `reviewed_by` lama pada baris yang sudah `reviewed` dan hash-nya tetap cocok.
  - Ubah `ml/pipelines/chatbot_dataset/split.py`: tambah `review.reviewers` (jumlah baris per `reviewed_by`) dan teks `review.note` yang netral saat `fully_reviewed = true`.
  - Ubah teks bantuan di `ml/pipelines/chatbot_dataset/__main__.py` agar netral; perbarui dan tambah test di `ml/tests/test_chatbot_dataset.py`.
  - Bukti: commit `869f962`, `pytest` 153 lulus (`log-431`) dan `npm test` 1104 lulus (`log-432`); struktur grup audit 77 grup juga sudah diterapkan di commit `89db373` (242 baris / 75 grup, `log-433` & `log-434`) dan dicatat sebagai pra-tinjauan.
  - Menunggu: task 5, 6, 7.
  - _Requirements: R5.1, R5.2, R5.5, R7.2; Q11_

- [x] **8b. Kembalikan seluruh baris `reviewed_by = Gemini-Antigravity` ke `pending` (`reviewed_by` kosong)**
  - Kembalikan 220 baris (67 grup) pada `data/simulated/chatbot-questions/questions.csv` dari `reviewed`/`Gemini-Antigravity` menjadi `pending` dengan `reviewed_by` kosong (`""`), sehingga seluruh 242 baris berstatus `pending` (`reviewed = 0`).
  - Jalankan `python -m pipelines.chatbot_dataset review-export` (seluruh 7 berkas `review/<intent>.md` kembali `- [ ] Sudah ditinjau`, tanpa `[x]`), `validate`, dan `split` (tetap `preliminary_unreviewed`, `ready_for_spec_10: false`, `reviewers: {}`).
  - Bukti: `.venv\Scripts\python -m pytest` di `ml/` lulus dengan log tersimpan di `F:\kost-scratch\`; 0 baris `reviewed` di `questions.csv` dan `split-summary.json`.
  - Menunggu: task 8a.
  - _Requirements: R5.1, R5.2, R5.4, R7.2_

- [x] **8c. Tambah 7 baris `interview_informed` baru (Usulan A, B, dan C; mulai `Q243`)**
  - Tambahkan 7 baris baru pada `data/simulated/chatbot-questions/questions.csv` (semua `source_type = interview_informed`, `review_status = pending`, `reviewed_by = ""`, tanpa Usulan D agar rasio `house_rules` tetap 44:30 = 1,47:1):
    - **Usulan A (`PG_FACILITIES_01`, `facilities`, `answerable=yes`, +2):** `Q243` (*"Harga segitu udah dapat apa aja kak?"*), `Q244` (*"Dengan harga sewa itu, kamarnya sudah dapat fasilitas apa saja?"*);
    - **Usulan B (`PG_FACILITIES_04`, `facilities`, `answerable=yes`, +2):** `Q245` (*"Tempat tidur sama lemari itu masuk nggak ya?"*), `Q246` (*"Kamarnya udah dikasih kasur sama lemari belum kak?"*);
    - **Usulan C (grup baru `PG_AVAILABILITY_12`, `availability`, `answerable=yes`, +3):** `Q247` (*"Kamar yang ada kamar mandi dalamnya masih ada yang kosong?"*), `Q248` (*"Msh ada kmr kosong yg km mandi dlm gak kak?"*), `Q249` (*"Buat keluarga, kamar dengan kamar mandi dalam yang kosong sekarang ada?"*).
  - Total menjadi **249 baris / 76 grup** (`team_authored` 222, `interview_informed` 27; `facilities` 37/11, `availability` 36/11, lainnya tetap; rasio `44 / 30 = 1,47 : 1`).
  - Jalankan `validate`, `review-export`, dan `split` (`preliminary_unreviewed`, `ready_for_spec_10: false`).
  - Bukti: `.venv\Scripts\python -m pytest` di `ml/` lulus dengan log tersimpan di `F:\kost-scratch\`.
  - Menunggu: task 8b.
  - _Requirements: R1.3, R2.2, R2.3, R2.4, R2.6, R2.7, R3.1, R3.2, R3.3, R5.2_

- [x] **8d. Penjaga angka wawancara tertutup di `privacy.py` dan `ml/tests/test_chatbot_dataset.py` (Q12)**
  - Perluas `_PRICE_600K_PATTERN` di `ml/pipelines/chatbot_dataset/privacy.py` untuk menangkap bentuk huruf (`enam ratus`, `enam ratus ribu`, `enam ratus rb`, `enam ratusan`) dan bentuk `600an`/`600ribuan` dengan batas kata.
  - Perbarui `ml/tests/test_chatbot_dataset.py`:
    - tambah uji unit `privacy.py` untuk bentuk huruf (`enam ratus`, `enam ratus ribu`, `enam ratus rb`, `enam ratusan`), `600an`, `600ribuan`, `Rp600rb`, `Rp.600.000`, serta uji anti-*false positive* (`750rb`, `900rb`, `1 juta`, `1.500.000`, `Rp750rb`);
    - perbarui pemeriksaan angka wawancara agar memindai **seluruh baris dataset** (semua `source_type`) terhadap daftar tertutup Q12 di `design.md` (pola angka dengan awalan `(?:rp\.?\s*)?` dan satuan `rb`/`ribu`/`k`/`watt`/`w` yang boleh diikuti `-an` atau akhiran `-an` langsung di dalam pola sebelum batas belakang, serta bentuk huruf termasuk akhiran `-an` seperti `seratusan`, `lima puluhan`, `tiga ratusan`);
    - tambah uji unit daftar tertutup Q12 dengan kasus positif wajib tertangkap (`50rb`, `50 ribu`, `50an`, `50ribuan`, `Rp50.000`, `rp50rb`, `Rp.50.000`, `Rp 350`, `100w`, `100 watt`, `350watt`, `600rb`, `600.000`, `seratus watt`, `seratusan`, `tiga ratusan`, `lima puluh ribu`, `lima puluhan`, `enam ratus ribu`) dan kasus negatif wajib lolos (`750rb`, `900rb`, `1 juta`, `1.500.000`, `Rp750rb`).
  - Bukti: `.venv\Scripts\python -m pytest` di `ml/` lulus dengan log tersimpan di `F:\kost-scratch\`.
  - Menunggu: task 8c.
  - _Requirements: R2.7, R6.4, R6.5, R7.2; Q8, Q12_

- [x] **8e. Sinkronkan `data/data-dictionary.md` sebelum sesi tinjauan**
  - Perbarui bagian `## Dataset pertanyaan chatbot` di `data/data-dictionary.md`:
    - perbarui tabel kategori (`price`, `facilities`, `availability`) dan aturan prioritas Q1 dengan pemisahan tiga bentuk *"harga itu sudah dapat/termasuk apa saja"* beserta contoh *"Harga segitu udah dapat apa aja kak?"* -> `facilities`;
    - perbarui ringkasan jumlah baris dan grup aktual (**249 baris / 76 grup**, `Q001`–`Q249`; `team_authored = 222`, `interview_informed = 27`; rincian per kategori dan hasil `split` sementara `seed = 42`);
    - perbarui status tinjauan apa adanya (`reviewed = 0`, `pending = 249`, `preliminary_unreviewed`, `ready_for_spec_10: false`) dan catat bahwa hasil audit AI sebelumnya adalah pra-tinjauan sebelum sesi tinjauan pemilik repo.
  - Bukti: `.venv\Scripts\python -m pytest` di `ml/` lulus dengan log tersimpan di `F:\kost-scratch\`.
  - Menunggu: task 8d.
  - _Requirements: R1.3, R3.5, R5.4, R6.3, R7.1, R7.4; Q1_

- [x] **8. Sesi tinjauan pemilik repo atas seluruh 76 grup (`review-export` / `review-apply`)**
  - Sebelum sesi dimulai, tanyakan inisial pemilik repo untuk `--reviewer`.
  - Tampilkan grup per kategori `intent`, paling banyak **10 grup per giliran** (ID grup, `intent`, `answerable`, seluruh teks baris + ID + `source_type`, serta catatan pra-tinjauan bila ada atau *"tidak ada catatan"*).
  - Terapkan hanya keputusan eksplisit pemilik repo (*"setuju"*, *"setuju semua"*, *"ubah label ke X"*, *"ubah teks QNNN menjadi ..."*, *"pindah QNNN ke grup Y"*, *"hapus QNNN"*); diam, *"oke"*, *"lanjut"*, atau jawaban ambigu bukan persetujuan dan wajib ditanyakan ulang.
  - Untuk setiap perubahan: periksa R2.4, R2.6, R2.7, dan R3.1–R3.3 sebelum menerapkan (laporkan bila melanggar); terapkan ke seluruh grup (R5.3), catat di catatan revisi terpisah, jalankan `review-export`, dan tampilkan ulang grup yang berubah di giliran berikutnya.
  - Di setiap akhir giliran: centang `[x]` hanya grup yang disetujui eksplisit di `review/<intent>.md`, jalankan `review-apply --reviewer "<inisial>"` (tidak pernah nama asisten) dan `.venv\Scripts\python -m pytest` (log di `F:\kost-scratch\`), lalu laporkan sisa grup `pending`.
  - Bukti: seluruh 76 grup (100% baris) berstatus `reviewed` dengan `reviewed_by` = inisial pemilik repo lewat `review-apply`, seluruh revisi tercatat, dan `pytest` lulus dengan log tersimpan.
  - Menunggu: task 8e.
  - _Requirements: R5.1, R5.2, R5.3, R5.4, R5.5, R7.2; Q3, Q4, Q11_

- [ ] **9. Split final, berkas bukti spec 8, dan pembaruan dokumen akhir**
  - Syarat mulai: 100% baris berstatus `reviewed` dengan `reviewed_by` = inisial pemilik repo (`pending_rows = 0`).
  - Jalankan ulang `python -m pipelines.chatbot_dataset split` (`seed = 42`) dan pastikan `split-summary.json` menunjukkan `split_status: "final_reviewed"`, `ready_for_spec_10: true`, `fully_reviewed: true`, `pending_rows: 0`, `reviewers: {"<inisial>": N}`, `overlapping_groups: 0`, dan `overlapping_normalized_texts: 0`.
  - Perbarui `data/data-dictionary.md` dengan angka pembagian final, status `final_reviewed` (`ready_for_spec_10: true`), identitas tinjauan pemilik repo, catatan bahwa audit AI hanyalah pra-tinjauan, dan keterbatasan belum ditinjau Andi.
  - Lengkapi `docs/testing/chatbot-question-dataset.md`:
    - tabel keterlacakan seluruh kriteria R1.1 sampai R7.5 (termasuk R6.5) dengan test atau catatannya, dan ringkasan hasil seluruh percobaan negatif N1–N6;
    - catatan pra-tinjauan audit AI sebelumnya dan catatan revisi selama sesi tinjauan pemilik repo;
    - status jujur indikator `docs/project-plan.md` baris 49 (ditinjau 100% oleh pemilik repo di repo pembanding pribadi ini, tetapi belum ditinjau Andi sesuai peran tim), pengungkapan asal data buatan tim berbantuan AI, keterbatasan ukuran data uji kecil (R3.5), dan Pertanyaan 7–11 `[asumsi]`.
  - Perbarui `docs/STATUS.md` (hanya bagian yang berubah, tetap ≤ ~80 baris).
  - Pemeriksaan akhir: tanpa Rp600 ribu (angka/huruf), angka wawancara (Q12), data pribadi, rahasia, platform terlarang, atau paket Python baru; jalankan `.venv\Scripts\python -m pytest` di `ml/` **dan** `npm test` di `web/` dengan log tersimpan di `F:\kost-scratch\`.
  - Menunggu: task 1 sampai 8.
  - _Requirements: semua kriteria spec ini (R1.1–R7.5), R3.5, R4.1–R4.5, R5.5, R6.3, R6.5, R7.1, R7.4; Q10, Q12_
