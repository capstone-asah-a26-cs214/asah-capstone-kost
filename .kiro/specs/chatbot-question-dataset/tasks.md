# Tasks — chatbot-question-dataset

> **Status:** disetujui pemilik repo, 25 November 2026, dari `requirements.md` dan `design.md` di folder ini (Jawaban 1–6; rincian Q1–Q10 diterima dengan tambahan pada Q1, Q3, dan Q4; dicatat di `docs/keputusan.md`), dengan satu tambahan sebelum implementasi: hasil pembagian dari task 6 hanya bukti bahwa pipeline berjalan dan ditandai **belum final** di `split-summary.json` serta `data/data-dictionary.md`; task 8 wajib menjalankan ulang pembagian sesudah `review-apply`, dan hanya pembagian sesudah 100% `reviewed` yang boleh dipakai spec 10. Pada 27 November 2026 (selama task 8 masih ditunda), draf dataset direvisi atas persetujuan pemilik repo dengan penambahan `source_type = interview_informed` (20 baris baru dari topik wawancara pengelola tanpa angka wawancara; seluruh baris tetap `pending` dan split tetap `preliminary_unreviewed`). Pada 28 November 2026 (Jawaban 5a & Q11), pemilik repo menyetujui penambahan task 8a (pipeline peninjau netral + multi-peninjau + `review.reviewers`), revisi 77 grup hasil audit (242 baris / 75 grup), penerapan tinjauan `Gemini-Antigravity` pada 67 grup (220 baris), dan tinjauan pemilik repo atas 8 grup berisi kalimat baru/ubah (22 baris) sebelum split final (`final_reviewed`, `ready_for_spec_10: true`), dengan indikator Project Plan baris 49 dilaporkan `sebagian`. Kotak centang tiap task menunjukkan keadaan terakhir.
>
> **Penanda:** sama dengan `requirements.md` dan `design.md`. "Rn.m" menunjuk kriteria `requirements.md` spec ini; "`project-foundation` n.m" menunjuk kriteria spec `project-foundation`; "CPn" menunjuk "Correctness Properties" di `design.md`; "Q1" sampai "Q10" menunjuk "Rincian turunan" di `design.md`; "N1" sampai "N6" menunjuk percobaan negatif di `design.md`.
>
> **Pelaporan jujur:** pertanyaan buatan tim di `data/simulated/chatbot-questions/` disusun dengan bantuan asisten AI lalu ditinjau pemilik repo, **bukan** dikumpulkan dari calon penghuni (Jawaban 5). Selama task 8 (tinjauan pemilik repo) belum selesai 100%, indikator "label yang diperiksa" di `docs/project-plan.md` baris 49 dilaporkan sebagai *sebagian (menunggu peninjauan pemilik repo)* (`CLAUDE.md` bagian 12). Pertanyaan 7–11 untuk Andi dan UMKM tetap terbuka dengan bawaan **[asumsi]**.

## Urutan dan ketergantungan

Spec ini tidak menyentuh `web/`, `ml/app/`, atau proyek Google Cloud, dan tidak bergantung pada spec 7 (`room-data-analysis`) maupun spec 9 (`clustering-comparison`). Hasilnya menjadi masukan spec 10 (`question-classification`) dan spec 11 (`model-service-chatbot`).

Di dalam spec ini, task dikerjakan berurutan menurut nomornya. Baris `Menunggu:` menyebut task yang harus selesai lebih dulu. Task 8 (**[Pemilik repo]**) dikerjakan oleh pemilik repo sendiri, bukan asisten.

## Aturan kerja

- Satu task per giliran: ubah berkas/kode, jalankan test, laporkan berkas yang berubah dan hasil test, lalu centang. Task berikutnya menunggu diminta.
- Satu task satu commit. Pesan commit berbahasa Inggris.
- Gerbang uji untuk spec ini (tidak menyentuh `web/`): setiap task baru boleh dicentang setelah `.\.venv\Scripts\pytest.exe` di `ml/` **dan** `npm test` di `web/` (penjaga `repo-secrets.test.ts` dan `evidence-map.test.ts`) lulus, dengan output lengkap tersimpan ke berkas log bernomor di scratchpad (`F:\kost-scratch\`). Working tree tidak diubah selama sebuah run test berjalan (`CLAUDE.md` bagian 2).
- Percobaan negatif (N1–N6): salin berkas asli ke `F:\kost-scratch\` sebelum diubah, jalankan `pytest` dengan log tersimpan dan pastikan gagal tepat pada pemeriksaan yang dimaksud, pulihkan dari salinan di `F:\kost-scratch\`, lalu pastikan SHA-256 identik dengan sebelum diubah. Dilarang memakai `git checkout --` atau `git stash`. Hasilnya dicatat di `docs/testing/chatbot-question-dataset.md`.
- Tidak ada paket Python baru; seluruh modul memakai pustaka standar Python 3.12 dan `pytest==9.2.0` yang sudah terpasang (`ml/requirements.txt` dan `ml/requirements-dev.txt` tidak diubah).
- Kepatuhan `ml/tests/test_boundaries.py`: tidak ada impor atau path ke `web/`, tidak ada Firestore/Storage, tidak ada konstanta string memuat `tok`+`en` / `authorization` / `bearer` / `x-api-key` di `ml/pipelines/`, dan tidak ada byte nama platform properti yang dikecualikan di `ml/` maupun `data/`.
- Aturan kejujuran tinjauan (Jawaban 5 & Jawaban 5a): asisten **dilarang** memakai nama/inisial pemilik repo pada `reviewed_by`; asisten hanya boleh menerapkan `reviewed_by = "Gemini-Antigravity"` pada 67 grup yang telah diaudit atas persetujuan tertulis pemilik repo (28 November 2026), sementara 8 grup berisi kalimat baru/ubah wajib dibiarkan `[ ]` dan `pending` sampai pemilik repo meninjaunya sendiri.
- Tanpa data pribadi (nama asli, nomor HP/WA, email, rekening, NIK/KTP/NIM, tautan akun pribadi), tanpa Rp600 ribu, dan tanpa perintah ke proyek Google Cloud sungguhan.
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

- [ ] **8a. Pembaruan pipeline peninjau netral, multi-peninjau, dan `review.reviewers` (Jawaban 5a, Q11)**
  - Ubah `ml/pipelines/chatbot_dataset/review.py`: teks kotak centang menjadi `- [ ] Sudah ditinjau` (dan regex `_CHECKBOX_RE` selaras), petunjuk header netral, serta pelestarian `reviewed_by` lama pada baris yang sudah `reviewed` dan hash-nya tetap cocok saat `review-apply` dijalankan oleh peninjau berbeda.
  - Ubah `ml/pipelines/chatbot_dataset/split.py`: tambah `review.reviewers` (jumlah baris per `reviewed_by`) dan teks `review.note` yang netral saat `fully_reviewed = true`.
  - Ubah teks bantuan di `ml/pipelines/chatbot_dataset/__main__.py` agar netral.
  - Perbarui dan tambah test di `ml/tests/test_chatbot_dataset.py` (kotak centang baru, pelestarian multi-peninjau, dan `review.reviewers`), jalankan `review-export` dan `split` ulang (masih `preliminary_unreviewed`).
  - Bukti: `pytest` dan `npm test` lulus dengan log tersimpan di `F:\kost-scratch\`.
  - Menunggu: task 5, 6, 7.
  - _Requirements: R5.1, R5.2, R5.5, R7.2; Q11_

- [ ] **8. Revisi audit 77 grup, penerapan tinjauan `Gemini-Antigravity` (67 grup), tinjauan pemilik repo (8 grup), dan `split` final**
  - **8.1 Revisi `questions.csv` sesuai audit 77 grup** (6 penggabungan, 2 pemindahan, 4 penulisan ulang, 4 grup baru `Q231`–`Q242` -> 242 baris / 75 grup, rasio 1,47:1, 0 kebocoran, semua tetap `pending`), jalankan `validate`, `review-export`, `split` (sementara), dan catat tabel audit ke `docs/testing/chatbot-question-dataset.md`.
  - **8.2 Penerapan tinjauan `Gemini-Antigravity` (67 grup / 220 baris):** centang `[x]` pada 67 grup yang tidak diubah kalimatnya atau hanya digabung/dipindah, biarkan 8 grup berisi kalimat baru/ubah (22 baris: `PG_FACILITIES_10`, `PG_FACILITIES_11`, `PG_AVAILABILITY_11`, `PG_LOCATION_11`, `PG_LOCATION_12`, `PG_AMBIGUOUS_05`, `PG_AMBIGUOUS_11`, `PG_RULES_08`) tetap `[ ]`, jalankan `review-apply --reviewer "Gemini-Antigravity"` dan `split` (masih `preliminary_unreviewed`), lalu berhenti menampilkan 8 grup tersebut untuk ditinjau pemilik repo.
  - **8.3 Tinjauan pemilik repo atas 8 grup (22 baris) & `split` final:** setelah pemilik repo menyetujui/merevisi 8 grup tersebut dan memberi inisial `--reviewer`, jalankan `review-apply --reviewer "<inisial>"` (melestarikan `Gemini-Antigravity` pada 220 baris sebelumnya), jalankan ulang `split` (`seed = 42`) hingga `split_status: "final_reviewed"`, `ready_for_spec_10: true`, `fully_reviewed: true`, `pending_rows: 0`, dan perbarui `data/data-dictionary.md` (termasuk komposisi `reviewers` dan keterbatasan tinjauan AI).
  - Bukti: `split-summary.json` menunjukkan `split_status: "final_reviewed"`, `ready_for_spec_10: true`, `fully_reviewed: true` (`pending_rows: 0`, 100% `reviewed`, rincian `reviewers` lengkap), `pytest` dan `npm test` lulus dengan log tersimpan, catatan audit dan hasil tinjauan dicatat di `docs/testing/chatbot-question-dataset.md`.
  - Menunggu: task 8a.
  - _Requirements: R5.1, R5.2, R5.3, R5.4, R5.5, R7.1; Q11_

- [ ] **9. Pemeriksaan akhir dan berkas bukti spec 8**
  - Lengkapi `docs/testing/chatbot-question-dataset.md`:
    - tabel keterlacakan seluruh kriteria R1.1 sampai R7.5 dengan test atau catatannya, dan ringkasan hasil seluruh percobaan negatif N1–N6;
    - status jujur indikator `docs/project-plan.md` baris 49 dilaporkan sebagai **`sebagian`** (Jawaban 5a, `3b`: 67 grup ditinjau oleh asisten AI `Gemini-Antigravity`, 8 grup revisi ditinjau pemilik repo, belum ditinjau Andi/manusia secara menyeluruh), pengungkapan asal data buatan tim berbantuan AI, keterbatasan tinjauan AI yang sama dengan penyusun draf, keterbatasan ukuran data uji kecil (R3.5), dan catatan bahwa Pertanyaan 7–11 untuk Andi dan UMKM masih terbuka dengan bawaan **[asumsi]**.
  - Pemeriksaan akhir: tanpa Rp600 ribu, angka wawancara, data pribadi, rahasia, platform terlarang, atau paket Python baru; `pytest` di `ml/` dan `npm test` di `web/` lulus seluruhnya dengan log tersimpan di `F:\kost-scratch\`. Perbarui `docs/STATUS.md` (≤ 80 baris).
  - Menunggu: task 1 sampai 8.
  - _Requirements: semua kriteria spec ini (rekap), R3.5, R5.4, R5.5, R7.4_
