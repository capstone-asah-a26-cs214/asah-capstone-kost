# Design — chatbot-question-dataset

> **Status:** disetujui pemilik repo, 25 November 2026. Rincian turunan **Q1** sampai **Q10** diterima, dengan tambahan pada Q1 (contoh pertanyaan campuran di kamus data) serta Q3 dan Q4 (baris `Label seharusnya:` dan `Catatan:`, serta pelaporan konflik dan perlu diperbaiki di `review-apply`). Diperbarui 27 November 2026 atas persetujuan pemilik repo (task 8 masih ditunda): menambah nilai `source_type = interview_informed` di folder `simulated`, memperbarui `by_source_type` dan penanda tinjauan `[interview_informed]`, serta menambah contoh Q1 untuk grup *"harga itu sudah termasuk apa saja"* (`house_rules` vs `price`). Diperbarui 28 November 2026 (Jawaban 5a & rincian turunan **Q11**): kotak centang tinjauan netral (`- [ ] Sudah ditinjau`), pelestarian `reviewed_by` lama pada baris `reviewed` yang hash-nya tidak berubah, serta field `review.reviewers` dan catatan netral di `split-summary.json`. **Diperbarui 29 November 2026 (Revisi pemilik repo & rincian turunan Q12):** (1) melengkapi Q1 dengan cabang ketiga *"harga segitu dapat apa aja"* tanpa angka harga dan tanpa listrik/biaya tambahan -> `facilities` (`PG_FACILITIES_01`); (2) menggantikan penggunaan `reviewed_by = "Gemini-Antigravity"` menjadi sesi tinjauan interaktif pemilik repo per kategori (maks 10 grup/giliran, keputusan eksplisit per grup, `reviewed_by` selalu inisial pemilik repo, audit AI dicatat sebagai pra-tinjauan); (3) menetapkan **Q12** berupa daftar tertutup angka terlarang wawancara (`100`, `350`, `50`, `600`, bentuk huruf, dan satuannya dengan batas kata) yang dipindai di seluruh baris dataset serta perluasan `_PRICE_600K_PATTERN` di `privacy.py` untuk bentuk huruf. Pertanyaan 7 sampai 11 tetap terbuka dengan bawaan **[asumsi]**. Tasks diperbarui selaras.
>
> **Judul bagian:** judul tingkat dua memakai nama baku Kiro dalam bahasa Inggris, seperti design spec lain. Isinya berbahasa Indonesia. Peringatan format Kiro di editor diabaikan; susunan spec repo ini tetap (`docs/keputusan.md`, 24 November 2026).
>
> **Penanda:**
>
> - **[turunan]**: rincian yang saya tetapkan supaya requirement bisa dikerjakan dan diuji. Nomornya **Q1**, **Q2**, dan seterusnya, di tabel "Rincian turunan". Awalan **Q** (*question dataset*) membedakannya dari T (`project-foundation`), A (`admin-auth`), K (`room-management`), C (`public-catalog`), D (`room-dashboard`), dan P (`popular-rooms`). Berstatus asumsi sampai dikonfirmasi.
> - **[asumsi]** dan **[belum terverifikasi]**: seperti di spec lain.
> - "Rn.m" menunjuk kriteria `requirements.md` spec ini; "`project-foundation` n.m" menunjuk kriteria spec `project-foundation`.
>
> **Yang diperiksa (25 November 2026):** kode dan konfigurasi pada commit `467fa78`, terutama `ml/requirements.txt`, `ml/requirements-dev.txt`, `ml/pytest.ini`, `ml/tests/test_boundaries.py`, `data/data-dictionary.md`, `docs/api-contract.md` (bagian 4.3 dan 4.4), dan `web/tests/repo-secrets.test.ts`.

## Overview

Spec ini menyediakan dataset pertanyaan calon penghuni berbahasa Indonesia yang tervalidasi, terpisah secara deterministik tanpa kebocoran parafrasa, mudah ditinjau oleh pemilik repo, serta terdokumentasi di `data/data-dictionary.md` dan `docs/api-contract.md` bagian 4.3.

Yang dibangun spec ini:

1. Pembaruan daftar tujuh kategori intent pada `docs/api-contract.md` bagian 4.3 sebelum kode yang memakainya ditulis (R7.5; Jawaban 6).
2. Paket pipeline Python murni di `ml/pipelines/chatbot_dataset/` (tanpa paket Python baru) dengan empat subperintah: `validate`, `split`, `review-export`, dan `review-apply`.
3. Berkas dataset sumber buatan tim di `data/simulated/chatbot-questions/questions.csv` (minimal 30 contoh dan 10 grup parafrasa per kategori untuk 7 kategori = minimal 210 contoh, seluruhnya berstatus awal `pending`), serta dukungan penggabungan otomatis dengan `data/clean/chatbot-questions/questions.csv` bila kelak ada pertanyaan nyata berizin.
4. Berkas hasil pembagian deterministik (`train.csv`, `test.csv`, `split-summary.json`) dengan rasio 80/20 per grup parafrasa (`seed = 42`) dan 0 kebocoran grup.
5. Berkas tinjauan Markdown per kategori di `data/simulated/chatbot-questions/review/<intent>.md` yang dapat langsung dibaca dan dicentang pemilik repo, dilindungi `group_hash` agar perubahan isi membatalkan centang secara otomatis.
6. Pembaruan `data/data-dictionary.md` dan suite uji `ml/tests/test_chatbot_dataset.py` (termasuk 6 percobaan negatif N1–N6).

Spec ini tidak menyentuh `web/`, tidak menambah endpoint FastAPI, tidak memanggil Gemini/Firestore/Storage, dan **tidak menambah paket Python baru**.

## Architecture

```mermaid
flowchart TB
    subgraph Sumber["Berkas sumber dataset (CSV UTF-8 LF)"]
        S1["data/simulated/chatbot-questions/questions.csv<br>(source_type = team_authored | interview_informed)"]
        S2["data/clean/chatbot-questions/questions.csv<br>(opsional; source_type = real_anonymized)"]
    end

    subgraph Pipeline["ml/pipelines/chatbot_dataset (Python 3.12 stdlib)"]
        SCH["schema.py<br>konstanta kategori, urutan prioritas, QuestionRow"]
        PRV["privacy.py<br>pemindai PII, Rp600rb, platform terlarang"]
        VAL["validate.py<br>skema, folder vs source_type, duplikat, grup, ambang"]
        SPL["split.py<br>stratifikasi 80/20 per paraphrase_group (seed=42)"]
        REV["review.py<br>review-export & review-apply + group_hash"]
    end

    subgraph Keluaran["Keluaran & artefak review"]
        TR["train.csv"]
        TE["test.csv"]
        SM["split-summary.json"]
        RM["review/<intent>.md<br>(7 berkas tinjauan pemilik repo)"]
    end

    subgraph Dokumen["Dokumen terkait"]
        AC["docs/api-contract.md<br>(bagian 4.3: 7 kategori)"]
        DD["data/data-dictionary.md<br>(sumber, kolom, batas, status tinjauan)"]
    end

    S1 --> VAL
    S2 --> VAL
    SCH --> VAL
    PRV --> VAL
    VAL -->|"lolos validasi"| SPL
    SPL --> TR
    SPL --> TE
    SPL --> SM
    VAL --> REV
    REV -->|"review-export"| RM
    RM -->|"dicentang pemilik repo -> review-apply"| S1
    SCH -.->|"selaras"| AC
    SM -.->|"angka dicatat"| DD
```

Aturan arsitektur:

- **Luring dan mandiri (R7.3):** seluruh modul di `ml/pipelines/chatbot_dataset/` hanya membaca/menulis berkas lokal di repo (atau direktori sementara saat `pytest`), tanpa sambungan jaringan, tanpa kredensial Google, tanpa Firestore/Storage, dan tanpa mengimpor `web/` (`project-foundation` 1.9, 1.11, 21.4).
- **Kepatuhan batas statis `ml/tests/test_boundaries.py` (R7.4):**
  - `test_boundaries.py` memindai seluruh konstanta string di `ml/app` dan `ml/pipelines` terhadap kata `authorization`, `bearer`, `x-api-key`, dan kata `tok` + `en`. Seluruh kode di `ml/pipelines/chatbot_dataset/` tidak boleh memuat kata-kata tersebut di dalam konstanta string (misalnya di teks pesan error atau definisi pola regex).
  - `test_boundaries.py` juga memindai seluruh byte di `data/` dan `ml/` terhadap nama platform properti yang dikecualikan. Karena itu, pola pencocokan platform terlarang di `privacy.py` dan di `ml/tests/test_chatbot_dataset.py` dibangun lewat penggabungan string di runtime (pola yang sama dengan `test_boundaries.py` baris 267), dan `data/data-dictionary.md` menyebutnya *"platform properti yang dikecualikan"*.
- **Gagal tanpa menimpa keluaran (R4.6):** subperintah `split` selalu menyelesaikan validasi penuh di memori sebelum menulis satu byte pun ke `train.csv`, `test.csv`, atau `split-summary.json`.

## Components and Interfaces

### 1. Struktur direktori dan berkas dataset

```text
data/
  data-dictionary.md                        # Diperbarui: bagian dataset pertanyaan chatbot
  simulated/
    chatbot-questions/
      questions.csv                         # Sumber pertanyaan buatan tim (source_type=team_authored)
      train.csv                             # Hasil pipeline split (80% grup per kategori)
      test.csv                              # Hasil pipeline split (20% grup per kategori)
      split-summary.json                    # Ringkasan statistik, seed, status tinjauan
      review/
        price.md                            # Berkas tinjauan pemilik repo: kategori price
        facilities.md                       # Berkas tinjauan pemilik repo: kategori facilities
        availability.md                     # Berkas tinjauan pemilik repo: kategori availability
        location_and_contact.md             # Berkas tinjauan pemilik repo: kategori location_and_contact
        ambiguous_or_general.md             # Berkas tinjauan pemilik repo: kategori ambiguous_or_general
        house_rules.md                      # Berkas tinjauan pemilik repo: kategori house_rules
        out_of_scope.md                     # Berkas tinjauan pemilik repo: kategori out_of_scope
  clean/
    chatbot-questions/
      .gitkeep                              # Tempat questions.csv nyata berizin bila kelak ada (source_type=real_anonymized)
```

Aturan letak berkas:

- `data/simulated/chatbot-questions/questions.csv` hanya boleh berisi baris dengan `source_type` bernilai `team_authored` atau `interview_informed` (R2.2; Jawaban 3; pembaruan 27 November 2026). Satu `paraphrase_group` boleh memuat campuran `team_authored` dan `interview_informed` bila keduanya merupakan parafrasa bermakna sama agar tidak terjadi kebocoran parafrasa lintas `train`/`test`.
- `data/clean/chatbot-questions/questions.csv` bersifat opsional; bila berkas itu ada, semua barisnya wajib `source_type = real_anonymized` (R2.2; Jawaban 3).
- Selama sumber gabungan masih mengandung baris `team_authored` atau `interview_informed`, berkas keluaran `train.csv`, `test.csv`, dan `split-summary.json` ditulis ke `data/simulated/chatbot-questions/` agar data simulasi tidak pernah masuk ke `data/clean/` (`CLAUDE.md` bagian 8) **[turunan Q2]**. Apabila suatu hari seluruh sumber adalah `real_anonymized`, argumen `--out-dir` dapat mengarahkannya ke `data/clean/chatbot-questions/`.

### 2. Skema kolom CSV (`schema.py`)

Semua berkas CSV (`questions.csv`, `train.csv`, `test.csv`) memakai UTF-8 tanpa BOM, koma `,`, header eksplisit, dan akhiran baris LF (`\n`) (R2.1). Delapan kolom wajib dalam urutan tetap:

| Urutan | Kolom | Tipe / format | Aturan validasi |
| --- | --- | --- | --- |
| 1 | `id` | string `^[A-Z][A-Z0-9_-]{2,31}$` (mis. `Q001` untuk `simulated`, `R001` untuk `clean`) | Unik lintas seluruh berkas sumber gabungan. |
| 2 | `text` | string UTF-8 | 1 sampai 500 karakter Unicode (`len(text.strip())`) setelah spasi tepi dibuang; tidak boleh punya spasi tepi atau baris baru (`\r`/`\n`); teks ternormalisasi unik di seluruh gabungan (R2.3, R2.6). |
| 3 | `intent` | enum 7 nilai | Salah satu dari: `price`, `facilities`, `availability`, `location_and_contact`, `ambiguous_or_general`, `house_rules`, `out_of_scope` (Jawaban 1). Nilai `unknown` ditolak (R1.5). |
| 4 | `paraphrase_group` | string `^PG_[A-Z0-9_]+$` (mis. `PG_PRICE_01`) | Semua baris dengan `paraphrase_group` sama wajib punya `intent` dan `answerable` yang identik (R2.4). |
| 5 | `answerable` | enum 3 nilai | `yes`, `clarify`, atau `no`. Saat dataset dibuat wajib cocok dengan peta bawaan kategori (`price`/`facilities`/`availability`/`location_and_contact` -> `yes`; `ambiguous_or_general` -> `clarify`; `house_rules`/`out_of_scope` -> `no`). Dicatat di kamus data bahwa nilai `house_rules` bisa berubah bila UMKM menambah data aturan kost (Jawaban 1). |
| 6 | `source_type` | enum 3 nilai | `team_authored` (buatan tim) atau `interview_informed` (ditulis tim berdasarkan ringkasan wawancara pengelola, bukan chat calon penghuni) — keduanya hanya di `data/simulated/chatbot-questions/`; atau `real_anonymized` (hanya di `data/clean/chatbot-questions/`) (Jawaban 3; pembaruan 27 November 2026). |
| 7 | `review_status` | enum 2 nilai | `pending` atau `reviewed` **[turunan Q3]** (Jawaban 5). |
| 8 | `reviewed_by` | string | Wajib kosong `""` bila `review_status == "pending"`; wajib terisi (2–40 karakter, huruf/angka/spasi/tanda hubung, tanpa `@` dan tanpa deretan ≥6 digit) bila `review_status == "reviewed"` (R5.1, R6.1). |

`train.csv` dan `test.csv` mempertahankan seluruh 8 kolom yang sama **[turunan Q9]** agar spec 10 (`question-classification`) dapat langsung mengaudit `paraphrase_group`, `source_type`, dan `review_status` tanpa menggabung ulang berkas.

Urutan prioritas pelabelan tunggal untuk pertanyaan campuran dua topik **[turunan Q1]** (Jawaban 2):

1. `out_of_scope` — jika kalimat mengandung permintaan transaksi/layanan di luar cakupan (booking, DP, transfer, negosiasi, keluhan penghuni, data pribadi, topik luar kost).
2. `house_rules` — jika fokus utama menanyakan aturan atau info umum kost di luar fakta kamar (jam malam, tamu, parkir, listrik/air, cakupan *"harga itu sudah termasuk apa saja"* bila intinya listrik atau biaya tambahan, biaya alat listrik, sekamar berdua dan kasurnya, deposit, khusus putra/putri, bawa hewan/memasak, keamanan). Contoh: *"Harga sewa kamar itu sudah termasuk apa saja, apakah listrik ikut atau masih ada biaya tambahan?"* -> **`house_rules`**.
3. Topik inti kalimat di antara empat kategori fakta kamar (`price`, `availability`, `facilities`, `location_and_contact`) sesuai pertanyaan utamanya:
   - *"Kamar AC yang kosong harganya berapa?"* atau *"Harga kamar per bulan di sini berapa dan harga segitu sudah dapat apa saja?"* -> **`price`** (intinya menanyakan angka harga sewa).
   - *"Harga segitu udah dapat apa aja kak?"* atau *"Dengan harga sewa itu, kamarnya sudah dapat fasilitas apa saja?"* -> **`facilities`** (harga sudah dianggap diketahui, tidak menanyakan angka harga dan tidak menyinggung listrik/biaya tambahan; masuk ke `PG_FACILITIES_01` agar tidak bocor dengan *"Apa saja fasilitas kamar"*).
   - *"Kamar yang ada kamar mandi dalamnya masih ada yang kosong?"* -> **`availability`** (menanyakan status kamar kosong saat ini).
   Pemecah seri tetap (`availability` > `price` > `facilities` > `location_and_contact`) **hanya** dipakai bila inti pertanyaan benar-benar tidak jelas (persetujuan pemilik repo, 25, 27, dan 29 November 2026).
4. `ambiguous_or_general` — bila tidak menanyakan topik spesifik mana pun, termasuk pesan potongan yang hanya menyebut atribut kamar (`AC`, `non-AC`, `rumah depan`/`belakang`) tanpa menanyakan harga, fasilitas, ketersediaan, atau lokasi (misalnya *"Yang AC kak?"*, *"Kalau yang non-AC kak?"*, *"Nek sing rumah ngarep piye kak?"*; revisi 29 November 2026).

### 3. Paket modul `ml/pipelines/chatbot_dataset/` **[turunan Q5]**

Dipanggil dari folder `ml/` dengan `python -m pipelines.chatbot_dataset <subcommand>` (`CLAUDE.md` bagian 4). Rincian tanggung jawab tiap berkas:

| Berkas | Fungsi utama | Tugas |
| --- | --- | --- |
| `ml/pipelines/chatbot_dataset/__init__.py` | Ekspor konstanta & tipe publik | Penanda paket Python. |
| `ml/pipelines/chatbot_dataset/schema.py` | `INTENTS`, `INTENT_ANSWERABLE`, `CSV_COLUMNS`, `QuestionRow`, `normalize_text(text)` | Definisi 7 kategori resmi, peta `answerable`, aturan kolom, dan fungsi normalisasi duplikat **[turunan Q7]**. |
| `ml/pipelines/chatbot_dataset/privacy.py` | `scan_row_privacy(row)`, `scan_text_privacy(text)` | Pemindai data pribadi, nominal Rp600 ribu, tautan pribadi, dan platform terlarang **[turunan Q8]**. |
| `ml/pipelines/chatbot_dataset/validate.py` | `load_sources(sim_path, clean_path)`, `validate_dataset(rows, ...)` | Membaca dan menggabungkan kedua sumber, memeriksa seluruh aturan skema, folder vs `source_type`, konsistensi `paraphrase_group`, keunikan `id` & teks ternormalisasi, ambang minimum (≥30 contoh, ≥10 grup, rasio ≤1,5:1), dan memanggil `privacy.py`. Mengembalikan daftar `ValidationIssue` terstruktur. |
| `ml/pipelines/chatbot_dataset/split.py` | `stratified_group_split(rows, seed=42, test_ratio=0.2)`, `write_split_outputs(...)`, `build_summary(...)` | Pemisahan terstratifikasi per `paraphrase_group` dengan `random.Random(seed)` **[turunan Q6]**, verifikasi pasca-pisah (0 grup bocor, 0 teks bocor, tiap kategori ≥2 grup & ≥5 contoh di `test`), penulisan atomik `train.csv`, `test.csv`, dan `split-summary.json`. |
| `ml/pipelines/chatbot_dataset/review.py` | `compute_group_hash(rows)`, `export_review_files(rows, review_dir)`, `apply_review_files(sim_path, review_dir, reviewer)` | Ekspor 7 berkas tinjauan Markdown per kategori dan penerapan hasil centang pemilik repo dengan validasi `group_hash` **[turunan Q4]**. |
| `ml/pipelines/chatbot_dataset/__main__.py` | CLI `argparse`: `validate`, `split`, `review-export`, `review-apply` | Antarmuka satu perintah yang mengembalikan kode keluar `0` (berhasil) atau `1` (gagal validasi/tinjauan, pesan ke stderr dalam bahasa Indonesia). |

### 4. Normalisasi teks dan algoritma pembagian per grup

**Normalisasi duplikat (`normalize_text`) [turunan Q7]:**

1. Normalisasi Unicode NFC (`unicodedata.normalize("NFC", text)`).
2. `casefold()` (huruf kecil konsisten).
3. Ringkas semua spasi beruntun menjadi satu spasi (`re.sub(r"\s+", " ", s)`).
4. Buang spasi dan tanda baca tepi (`?.!,:;'"()[]`).

Dua baris dianggap duplikat bila `normalize_text(row.text)` sama (R2.6).

**Algoritma `stratified_group_split` [turunan Q6] (R4.1–R4.5):**

1. Kelompokkan semua baris menurut `(intent, paraphrase_group)`. Urutkan `intent` mengikuti urutan tetap `INTENTS` dan urutkan `paraphrase_group` secara leksikal agar tidak bergantung pada urutan baris CSV.
2. Buat generator lokal `rng = random.Random(seed)` (bawaan `seed = 42`; tidak menyentuh state global `random`).
3. Untuk setiap `intent`:
   - Salin daftar grup terurut lalu acak dengan `rng.shuffle(groups)`.
   - Hitung target jumlah grup uji `k = max(2, round(len(groups) * test_ratio))` (untuk 10 grup, `k = 2`; untuk 15 grup, `k = 3`), dengan batas atas `k <= len(groups) - 2` agar `train` selalu menyisakan minimal 2 grup.
   - Ambil `test_groups = groups[:k]` dan `train_groups = groups[k:]`.
   - Periksa syarat minimal 5 contoh uji per kategori (R4.4): bila total baris di `test_groups` kurang dari 5, cari secara deterministik indeks grup terkecil di `test_groups` dan tukar dengan grup pertama di `train_groups` yang berukuran lebih besar hingga total baris `test_groups >= 5`. Bila secara matematis tidak mungkin mencapai ≥5 contoh dengan `k` grup, gagalkan dengan pesan error yang jelas.
4. Kumpulkan baris `train` dan `test`, masing-masing diurutkan stabil menurut `(urutan INTENTS, paraphrase_group, id)` sebelum ditulis ke CSV dengan akhiran baris LF (`\n`).
5. Jalankan pemeriksaan pasca-pisah (*post-condition assertion*):
   - `set(train_groups) & set(test_groups) == set()` (0 grup bocor, R4.2);
   - `set(train_norm_texts) & set(test_norm_texts) == set()` (0 teks bocor, R4.3);
   - `len(train) + len(test) == len(rows)` (tidak ada baris hilang/ganda, R4.3);
   - setiap `intent` di `INTENTS` muncul di `train` dan `test`, dengan ≥2 grup dan ≥5 contoh di `test` (R4.4).

### 5. Cara peninjauan label (`review.py`) **[turunan Q4, Q11]**

Dirancang agar peninjauan seluruh grup nyaman dilakukan per kategori tanpa mengedit CSV mentah secara manual dan menjaga keutuhan isi grup dengan `group_hash`. Sesuai revisi 29 November 2026, status `reviewed` dengan `reviewed_by = "Gemini-Antigravity"` dari 28 November 2026 tidak berlaku sebagai tinjauan; seluruh baris dikembalikan ke `pending` lalu ditinjau ulang dalam **sesi tinjauan interaktif pemilik repo**:

1. **Ekspor berkas tinjauan (`review-export`)**:
   Perintah `python -m pipelines.chatbot_dataset review-export` menghasilkan 7 berkas di `data/simulated/chatbot-questions/review/<intent>.md`. Contoh isi satu blok grup:

   ```markdown
   # Tinjauan Label — `price`

   Petunjuk: periksa label dan teks tiap grup. Centang `[x]` pada grup yang sudah
   sesuai (dengan `Label seharusnya:` dan `Catatan:` dibiarkan kosong). Bila perlu
   diperbaiki, biarkan `[ ]` kosong dan isi `Label seharusnya:` dan/atau `Catatan:`.
   Jangan ubah baris `group_hash`.

   ## PG_PRICE_01 (`price`, `answerable=yes`)
   <!-- group_hash: 8f3a1c2d9e4b -->

   - `Q001` — Harga kamar per bulan berapa kak?
   - `Q002` — Sewa bulanan di sini berapaan ya?
   - `Q003` — Berapa tarif kamar sebulan?

   - [ ] Sudah ditinjau
   - Label seharusnya:
   - Catatan:
   ```

   - `group_hash` adalah 12 karakter pertama SHA-256 atas gabungan kanonis `(id, text, intent, answerable, source_type)` semua baris pada grup tersebut. Baris dengan `source_type = interview_informed` ditandai `` [`interview_informed`] `` di samping ID baris pada berkas tinjauan agar peninjau mudah membedakannya.
   - Bila berkas tinjauan sudah ada, `review-export` mempertahankan centang `[x]`, `Label seharusnya:`, dan `Catatan:` hanya untuk grup yang `group_hash`-nya tidak berubah; grup yang isinya diubah selalu kembali ke `[ ]` dengan kedua baris koreksi kosong (belum ditinjau).
2. **Sesi tinjauan interaktif pemilik repo (revisi 29 November 2026)**:
   - Sebelum sesi dimulai, asisten menanyakan inisial pemilik repo untuk `--reviewer`.
   - Asisten menampilkan grup per kategori `intent`, paling banyak **10 grup per giliran**, memuat: ID grup, `intent`, `answerable`, seluruh teks baris beserta ID baris dan `source_type`, serta catatan pra-tinjauan bila ada (atau *"tidak ada catatan"*).
   - Pemilik repo menjawab per grup dengan salah satu keputusan eksplisit: *"setuju"*, *"setuju semua"* (untuk seluruh grup di giliran itu), *"ubah label ke X"*, *"ubah teks QNNN menjadi ..."*, *"pindah QNNN ke grup Y"*, atau *"hapus QNNN"*. Diam, *"oke"*, *"lanjut"*, atau jawaban tidak jelas **bukan** persetujuan dan wajib ditanyakan ulang.
   - Hanya grup yang disetujui eksplisit yang dicentang `[x]` pada `review/<intent>.md` oleh asisten lalu diterapkan dengan `review-apply --reviewer "<inisial>"`.
   - Bila pemilik repo meminta perubahan label/teks/pemindahan/penghapusan: periksa dulu kepatuhan R2.4, R2.6, R2.7, dan R3.1–R3.3 (laporkan sebelum menerapkan bila melanggar); terapkan konsisten ke seluruh grup (R5.3), catat di catatan revisi terpisah, jalankan `review-export` agar `group_hash` diperbarui dan grup kembali `[ ]`, lalu tampilkan ulang grup tersebut di giliran berikutnya.
3. **Penerapan hasil tinjauan (`review-apply`)**:
   - Perintah `python -m pipelines.chatbot_dataset review-apply --reviewer "<inisial>"` memeriksa setiap blok grup dengan aturan berikut (persetujuan pemilik repo, 25, 28, dan 29 November 2026):
     - **Konflik:** grup yang dicentang `[x]` **sekaligus** memiliki `Label seharusnya:` terisi dianggap konflik; `review-apply` melaporkannya dengan ID grup, tidak menandai grup itu `reviewed`, dan keluar dengan kode `1` tanpa mengubah `questions.csv`.
     - **Perlu diperbaiki:** grup yang memiliki `Label seharusnya:` terisi (pada `[ ]`) atau `Catatan:` terisi (baik pada `[ ]` maupun `[x]`) **tidak** ditandai `reviewed`, tetap `pending` dengan `reviewed_by = ""`, dan dilaporkan dalam daftar grup yang perlu diperbaiki.
     - **Hash tidak cocok:** grup yang dicentang `[x]` dengan `group_hash` tidak cocok terhadap `compute_group_hash` di `questions.csv` ditolak dengan kode `1` tanpa mengubah `questions.csv`.
     - **Disetujui (`reviewed`) & dukungan multi-peninjau (Q11):** hanya grup yang bertanda `[x]`, `Label seharusnya:` kosong, `Catatan:` kosong, dan `group_hash` cocok yang berstatus `review_status = reviewed`. Secara mekanisme di `review.py`, baris `reviewed` yang hash-nya tetap cocok melestarikan `reviewed_by` lamanya; pada repo ini, karena seluruh baris terlebih dahulu dikembalikan ke `pending`, hasil akhir seluruh `reviewed_by` berisi inisial pemilik repo.
     - **Belum ditinjau:** grup bertanda `[ ]` tanpa isian koreksi tetap `review_status = pending` dan `reviewed_by = ""`.
     - Bila tidak ada konflik atau ketidakcocokan hash, `review-apply` menulis ulang `questions.csv` secara deterministik (LF) dan mencetak ringkasan jumlah grup/baris `reviewed`, `pending`, dan `perlu diperbaiki`.
4. **Aturan kejujuran peninjau (R5.1, R5.2, Jawaban 5, revisi 29 November 2026)**:
   - Asisten **dilarang** mengisi `review_status = reviewed` atas penilaiannya sendiri dan **tidak pernah** menulis nama asisten pada `reviewed_by`. Asisten hanya menuliskan centang dan menjalankan `review-apply --reviewer "<inisial>"` atas keputusan eksplisit pemilik repo per grup dalam sesi tinjauan. Hasil audit AI sebelumnya dicatat di `docs/testing/chatbot-question-dataset.md` sebagai **pra-tinjauan**, bukan tinjauan resmi.

### 6. Pemeriksaan privasi dan larangan data (`privacy.py` & daftar tertutup Q12) **[turunan Q8, Q12]**

Pemindaian berjalan pada setiap `row.text` dan `row.reviewed_by` (R2.7, R6.1, R6.4):

| Pemeriksaan | Pola / aturan | Alasan & catatan pencegahan *false positive* |
| --- | --- | --- |
| Nomor HP / WhatsApp | `(?<!\d)(?:\+?62[\s\-]?\|0)8[\d\s\-().]{7,14}\d(?!\d)` | Menangkap nomor HP Indonesia dengan atau tanpa spasi/tanda hubung. |
| Deretan angka sensitif ≥9 digit | Hapus spasi dan tanda `-`/`.` di antara digit, lalu cari `(?<!\d)\d{9,}(?!\d)` | Menangkap nomor rekening (10–16 digit), NIK/KTP (16 digit), NIM, atau nomor telepon tanpa awalan `08`; nominal harga kamar 6–7 digit (mis. `750.000`, `1.200.000`) aman dan tidak kena *false positive*. |
| Alamat email | `[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}` | Mencegah email pribadi. |
| Tautan chat / media sosial pribadi | `(?i)(?:wa\.me/\|api\.whatsapp\.com\|t\.me/\|instagram\.com/\|facebook\.com/\|tiktok\.com/)` | Mencegah tautan akun pribadi atau nomor WA tertanam. |
| Harga contoh terlarang Rp600 ribu (angka & huruf) | `(?i)(?:(?<![\d.,A-Za-z])(?:rp\.?\s*)?600(?:[.,]000)?(?:\s*(?:rb\|ribu\|k)(?:an)?\|an)(?![\dA-Za-z])\|(?<![\d.,A-Za-z])(?:rp\.?\s*)?600[.,]000(?![\dA-Za-z])\|\benam\s+ratus(?:an)?(?:\s+(?:rb\|ribu)(?:an)?)?\b)` | Mematuhi `CLAUDE.md` bagian 8 (Rp600 ribu adalah contoh wawancara, bukan tarif resmi), mencakup bentuk angka (`600rb`, `600.000`, `600 ribu`, `600k`, `600an`, `600ribuan`, `Rp600rb`, `Rp.600.000`) maupun bentuk huruf (`enam ratus`, `enam ratus ribu`, `enam ratus rb`, `enam ratusan`) dengan batas kata. |
| Platform properti dikecualikan | Substring `("mami" + "kost")` (case-insensitive, dibangun lewat penggabungan string) | Mematuhi `CLAUDE.md` bagian 10 dan `ml/tests/test_boundaries.py`. |
| Kolom `reviewed_by` | Tolak jika memuat `@` atau ≥6 digit | Memastikan `reviewed_by` hanya nama panggilan/inisial pemilik repo (R5.1). |

Catatan: kata umum seperti *"rekening"*, *"transfer"*, atau *"DP"* **tanpa angka** tetap diizinkan pada teks pertanyaan karena dibutuhkan oleh kategori `out_of_scope` (mis. *"Bisa bayar DP lewat transfer bank?"*). Keterbatasan deteksi nama orang asli dicatat di bagian "Risks and Open Verification".

#### Daftar tertutup angka terlarang wawancara (R2.7, R6.5) **[turunan Q12]**

Selain pemindaian `privacy.py` di atas, `ml/tests/test_chatbot_dataset.py` memindai **seluruh baris dataset** (semua `source_type`: `team_authored`, `interview_informed`, dan `real_anonymized`) terhadap daftar tertutup berikut dengan pencocokan batas kata (*case-insensitive*):

| Nilai wawancara | Bentuk angka (dengan/tanpa awalan `Rp`, satuan, atau `-an`) | Bentuk huruf (termasuk akhiran `-an`) | Bentuk satuan / akhiran opsional |
| --- | --- | --- | --- |
| `100` (batas watt) | `100` | `seratus`, `seratusan` | `rb`, `ribu`, `k`, `watt`, `w` (masing-masing boleh diikuti `-an`), atau `an` langsung |
| `350` (daya setrika) | `350` (termasuk `Rp 350`) | `tiga ratus lima puluh`, `tiga ratus lima puluhan`, `tiga ratus`, `tiga ratusan` | `rb`, `ribu`, `k`, `watt`, `w` (masing-masing boleh diikuti `-an`), atau `an` langsung |
| `50` (perkiraan biaya) | `50` (termasuk `50.000` / `50,000`, `Rp50.000`, `rp50rb`, `Rp.50.000`, `50ribuan`) | `lima puluh`, `lima puluhan` *(muncul persis di wawancara)* | `rb`, `ribu`, `k`, `watt`, `w` (masing-masing boleh diikuti `-an`), atau `an` langsung |
| `600` (contoh harga) | `600` (termasuk `600.000` / `600,000`, `Rp600rb`, `600ribuan`) | `enam ratus`, `enam ratusan` | `rb`, `ribu`, `k`, `watt`, `w` (masing-masing boleh diikuti `-an`), atau `an` langsung |

Pola pencocokan batas kata (Q12):

- **Bentuk angka (awalan `Rp` menempel opsional, dan satuan beserta akhiran `-an` di dalam pola sebelum pemeriksaan batas belakang):** `(?i)(?<![\d.,A-Za-z])(?:rp\.?\s*)?(?:100|350|50|600)(?:[.,]000)?(?:\s*(?:rb|ribu|k|watt|w)(?:an)?|an)?(?![\dA-Za-z])`
- **Bentuk huruf (termasuk akhiran `-an` seperti `seratusan`, `lima puluhan`, ratusan yang didahului angka huruf seperti `tiga ratusan`, `enam ratusan`, serta satuan berakhiran `-an`):** `(?i)\b(?:seratus(?:an)?|tiga\s+ratus(?:\s+lima\s+puluh(?:an)?|an)?|lima\s+puluh(?:an)?|enam\s+ratus(?:an)?)(?:\s+(?:rb|ribu|k|watt|w)(?:an)?)?\b`
- **Kasus positif yang wajib tertangkap di test:** `50rb`, `50 ribu`, `50an`, `50ribuan`, `Rp50.000`, `rp50rb`, `Rp.50.000`, `Rp 350`, `100w`, `100 watt`, `350watt`, `600rb`, `600.000`, `seratus watt`, `seratusan`, `tiga ratusan`, `lima puluh ribu`, `lima puluhan`, `enam ratus ribu` (plus bentuk berdiri sendiri di daftar tertutup di atas).
- **Kasus negatif yang wajib lolos di test (anti-*false positive*):** `750rb`, `900rb`, `1 juta`, `1.500.000`, `Rp750rb` (serta `750 ribu` dan `1.200.000` yang sudah diuji di `privacy.py`). Karena batas kata di depan menolak digit maupun titik/koma sebelum angka target (dan `Rp` diikuti `750` bukan `50`), `"750rb"`, `"Rp750rb"`, dan `"1.500.000"` tidak memicu temuan.

### 7. Pembaruan dokumen lain

1. **`docs/api-contract.md` bagian 4.3 (`POST /classify`)** (R7.5; Jawaban 6):
   - Diperbarui di task awal implementasi spec 8, sebelum kode `ml/pipelines/chatbot_dataset/` ditulis (`CLAUDE.md` bagian 5).
   - Menambahkan tabel tujuh kategori intent yang disetujui (`price`, `facilities`, `availability`, `location_and_contact`, `ambiguous_or_general`, `house_rules`, `out_of_scope`) beserta catatan bahwa `unknown` hanya keluaran runtime saat keyakinan rendah.
   - Menambahkan satu baris di bagian 6 "Riwayat perubahan" (catatan v0.5, tanpa mengubah endpoint, field, atau kode error).
2. **`data/data-dictionary.md`** (R7.1; Jawaban 1, 3, 4, 5):
   - Menambahkan bagian `## Dataset pertanyaan chatbot` yang memuat:
     - pernyataan jujur bahwa pertanyaan di `data/simulated/chatbot-questions/questions.csv` disusun dengan bantuan asisten AI lalu ditinjau pemilik repo, **bukan** dikumpulkan dari calon penghuni (Jawaban 5);
     - kedua folder sumber (`data/simulated/chatbot-questions/` dan `data/clean/chatbot-questions/`), lisensi (buatan sendiri / izin pengelola), dan tanggal dibuat;
     - tabel tujuh kategori intent, batas inklusi/eksklusi, urutan prioritas pertanyaan campuran (Q1) lengkap dengan contoh nyata (*"Kamar AC yang kosong harganya berapa?"* berlabel `price` karena intinya harga, dan pemecah seri hanya dipakai bila inti pertanyaan benar-benar tidak jelas), nilai `answerable` saat dataset dibuat, dan catatan bahwa nilai `answerable` bisa berubah bila UMKM menambah data (Jawaban 1);
     - tabel 8 kolom CSV, aturan pemisahan 80/20 per `paraphrase_group` dengan `seed = 42`, perintah `python -m pipelines.chatbot_dataset ...`, serta ringkasan angka dan status peninjauan (`reviewed` vs `pending`) apa adanya.
   - Tidak menyebut nama literal platform properti yang dikecualikan agar `ml/tests/test_boundaries.py` tetap lulus.

## Data Models

### Baris dataset (`QuestionRow`)

```python
@dataclass(frozen=True)
class QuestionRow:
    id: str
    text: str
    intent: str
    paraphrase_group: str
    answerable: str
    source_type: str
    review_status: str
    reviewed_by: str
    source_file: str  # metadata internal untuk pesan error, tidak ditulis ke CSV
    line_number: int  # nomor baris di berkas sumber untuk pesan error
```

### Bentuk `split-summary.json`

```json
{
  "dataset_kind": "simulated_only",
  "seed": 42,
  "test_ratio": 0.2,
  "sources": {
    "simulated": "data/simulated/chatbot-questions/questions.csv",
    "clean": null
  },
  "totals": {
    "rows": 210,
    "groups": 70,
    "train_rows": 168,
    "test_rows": 42,
    "train_groups": 56,
    "test_groups": 14
  },
  "by_source_type": {
    "team_authored": 210,
    "interview_informed": 20,
    "real_anonymized": 0
  },
  "review": {
    "reviewed_rows": 0,
    "pending_rows": 210,
    "fully_reviewed": false,
    "reviewers": {},
    "note": "..."
  },
  "by_intent": {
    "price": {
      "total_rows": 30,
      "total_groups": 10,
      "train_rows": 24,
      "train_groups": 8,
      "test_rows": 6,
      "test_groups": 2
    }
  },
  "leakage": {
    "overlapping_groups": 0,
    "overlapping_normalized_texts": 0
  }
}
```

(`dataset_kind` bernilai `"simulated_only"` bila 100% `team_authored`/`interview_informed` tanpa `real_anonymized`, `"mixed"` bila gabungan `simulated` dan `real_anonymized`, atau `"real_only"` bila 100% `real_anonymized`.)

## Correctness Properties

| No | Sifat |
| --- | --- |
| CP1 | **Nol kebocoran grup parafrasa.** Irisan `paraphrase_group` antara `train.csv` dan `test.csv` selalu kosong (R4.2; `docs/project-plan.md` baris 110). |
| CP2 | **Nol duplikat teks dan keutuhan baris.** Irisan `normalize_text(text)` antara `train.csv` dan `test.csv` selalu kosong, tidak ada duplikat di dalam sumber gabungan, dan `len(train) + len(test) == len(sumber)` (R2.6, R4.3). |
| CP3 | **Determinisme byte-per-byte.** Menjalankan ulang `split` pada sumber dan `seed = 42` yang sama menghasilkan `train.csv`, `test.csv`, dan `split-summary.json` yang identik byte-per-byte, serta cocok dengan berkas tersimpan di repo (R4.5; Q10). |
| CP4 | **Konsistensi grup parafrasa.** Setiap `paraphrase_group` punya tepat satu `intent` dan satu `answerable` (R2.4). |
| CP5 | **Ambang minimum dan stratifikasi.** Setiap dari 7 kategori punya ≥30 contoh dan ≥10 grup di sumber, rasio maks/min ≤1,5:1, dan muncul di `train` maupun `test` dengan ≥2 grup dan ≥5 contoh di `test` (R3.1–R3.3, R4.4). |
| CP6 | **Keterpisahan sumber dan folder.** Berkas di `data/simulated/chatbot-questions/` hanya berisi `team_authored` atau `interview_informed`; berkas di `data/clean/chatbot-questions/` hanya berisi `real_anonymized` (R2.2). |
| CP7 | **Kebersihan privasi dan data terlarang.** Tidak ada nomor HP/WA, deretan ≥9 digit, email, tautan pribadi, Rp600 ribu, atau nama platform terlarang di dataset maupun `reviewed_by` (R2.7, R6.1, R6.4). |
| CP8 | **Integritas tinjauan pemilik repo.** `review-apply` hanya menandai `reviewed` untuk grup yang dicentang `[x]`, `Label seharusnya:` dan `Catatan:` kosong, serta `group_hash`-nya cocok dengan `questions.csv`; perubahan isi membatalkan hash, isian koreksi membuat grup dilaporkan perlu diperbaiki (`pending`), dan `[x]` + `Label seharusnya:` dilaporkan sebagai konflik dengan kode keluar `1` (R5.2; Q3, Q4). |

## Error Handling

| Keadaan | Perilaku pipeline | Kode keluar | Kriteria |
| --- | --- | --- | --- |
| Berkas `simulated/questions.csv` tidak ada atau kosong | Berhenti dengan pesan jelas menyebutkan path berkas; tidak menulis keluaran. | `1` | R4.6 |
| Header CSV salah, kolom hilang, atau kolom asing | Berhenti menyebutkan kolom yang hilang/asing; tidak menulis keluaran. | `1` | R2.3, R4.6 |
| Baris melanggar skema (`id` ganda, `text` kosong/>500, `intent` bukan 7 resmi, `unknown`, `answerable` tak cocok, `source_type` salah folder, `review_status`/`reviewed_by` tak konsisten) | Kumpulkan **semua** pelanggaran (berkas, nomor baris, kolom, alasan), cetak ke stderr, keluar tanpa menimpa `train.csv`/`test.csv`. | `1` | R1.5, R2.2, R2.3, R4.6 |
| Satu `paraphrase_group` bercampur `intent` atau `answerable` | Laporan menyebut ID grup dan daftar label yang bentrok; keluar tanpa menimpa keluaran. | `1` | R2.4, R4.6 |
| Duplikat `normalize_text(text)` | Laporan menyebut kedua nomor baris/ID yang duplikat; keluar tanpa menimpa keluaran. | `1` | R2.6, R4.6 |
| Temuan privasi, Rp600 ribu, atau platform terlarang | Laporan menyebut berkas, nomor baris, dan **jenis temuan saja** (tanpa mencetak ulang isi teks sensitif ke log); keluar tanpa menimpa keluaran. | `1` | R2.7, R6.1, R6.4 |
| Kategori <30 contoh, <10 grup, rasio >1,5:1, atau tidak dapat memenuhi ≥5 contoh uji per kategori | Laporan menyebut kategori dan angka aktual vs minimum; keluar tanpa menimpa keluaran. | `1` | R3.1–R3.3, R4.4, R4.6 |
| `review-apply` menemukan `[x]` dengan `group_hash` tidak cocok, konflik (`[x]` sekaligus `Label seharusnya:` terisi), atau `--reviewer` kosong/memuat `@`/digit | Menolak menerapkan tinjauan, menyebutkan ID grup dan alasannya (konflik / hash tidak cocok), dan tidak mengubah `questions.csv`. | `1` | R5.1, R5.2 |
| `review-apply` menemukan `Label seharusnya:` atau `Catatan:` terisi tanpa konflik centang | Tidak menandai grup itu `reviewed` (tetap `pending`), melaporkannya dalam daftar "perlu diperbaiki", dan tetap memproses grup lain yang sah. | `0` | R5.2, R5.3 |

### Jalur cadangan bila Andi memilih pendekatan `docs/project-plan.md` baris 86 (R4.7)

Apabila Andi mengonfirmasi bahwa klasifikasi dilakukan langsung lewat Gemini API tanpa pelatihan model lokal, pipeline spec ini tidak perlu dibuang: berkas `test.csv` yang sudah dipisahkan per `paraphrase_group` tetap dipakai sebagai *benchmark* evaluasi tanpa menyentuh atau menyesuaikan isinya (`CLAUDE.md` bagian 9), dan `requirements.md` serta `design.md` spec ini dan spec 10 diperbarui lebih dulu sebelum perubahan kode (`CLAUDE.md` bagian 2).

## Testing Strategy

Rencana; belum ada yang dijalankan. Seluruh uji berjalan luring lewat `pytest` di `ml/` (output disimpan ke berkas log bernomor di `F:\kost-scratch\`).

### Suite `ml/tests/test_chatbot_dataset.py`

1. **Uji unit skema & normalisasi (`schema.py`)**: 7 kategori resmi, penolakan `unknown`, normalisasi NFC/casefold/spasi/tanda baca tepi, panjang 500 karakter Unicode (termasuk emoji sebagai 1 code point).
2. **Uji unit pemindai privasi (`privacy.py`) dan penjaga angka tertutup (`Q12`)**:
   - mendeteksi nomor HP (`0812...`, `+62 812-...`, `62812...`), nomor rekening 10–16 digit, NIK 16 digit, email, tautan `wa.me/`, `Rp600.000` / `600rb` / `600 ribu` / `600k` / `600an` / `600ribuan` **serta bentuk huruf** `enam ratus` / `enam ratus ribu` / `enam ratus rb` / `enam ratusan`, dan platform terlarang (dibangun dari potongan string);
   - memeriksa daftar tertutup angka terlarang wawancara Q12 beserta seluruh kasus positif yang wajib tertangkap (`50rb`, `50 ribu`, `50an`, `50ribuan`, `Rp50.000`, `rp50rb`, `Rp.50.000`, `Rp 350`, `100w`, `100 watt`, `350watt`, `600rb`, `600.000`, `seratus watt`, `seratusan`, `tiga ratusan`, `lima puluh ribu`, `lima puluhan`, `enam ratus ribu`);
   - **tidak** memicu *false positive* pada kasus negatif yang wajib lolos (`750rb`, `900rb`, `1 juta`, `1.500.000`, `Rp750rb`, serta *"Kamar 750 ribu masih ada?"*, *"Harga 1.200.000 sudah termasuk Wi-Fi?"*, dan *"Bisa bayar DP lewat transfer ke rekening kost?"*).
3. **Uji validasi kasus gagal (`validate.py`)**: dataset buatan di `tmp_path` untuk setiap baris tabel Error Handling (kolom hilang/asing, `source_type` salah folder, `id` ganda, `text` kosong / >500, `intent` tidak sah, `paraphrase_group` bercampur label, duplikat ternormalisasi, <30 contoh, <10 grup, rasio >1,5:1, `reviewed` tanpa `reviewed_by`, `pending` dengan `reviewed_by` terisi).
4. **Uji penggabungan `simulated` + `clean`**: membuktikan `load_sources` menggabungkan keduanya, menjaga `source_type`, menolak duplikat lintas berkas, dan mencatat `by_source_type` serta `dataset_kind = "mixed"` di ringkasan.
5. **Uji pembagian per grup (`split.py`)**:
   - CP1 (0 irisan `paraphrase_group`), CP2 (0 irisan teks ternormalisasi, `train + test == all`), CP5 (tiap kategori muncul di `train` dan `test`, ≥2 grup & ≥5 contoh di `test`);
   - kasus batas: grup berukuran kecil yang memerlukan penukaran deterministik agar `test` tetap ≥5 contoh;
   - CP3 (determinisme: dua kali pemanggilan pada direktori sementara menghasilkan byte SHA-256 identik untuk `train.csv`, `test.csv`, `split-summary.json`);
   - R4.6: kegagalan validasi tidak menulis atau menimpa berkas keluaran yang sudah ada.
6. **Uji alur tinjauan (`review.py`)**:
   - `review-export` menulis 7 berkas `<intent>.md` dengan `group_hash`, `- [ ] Sudah ditinjau`, `- Label seharusnya:`, dan `- Catatan:`;
   - menandai `[x]` pada satu grup (dengan `Label seharusnya:` dan `Catatan:` kosong) lalu `review-apply --reviewer "Adis"` mengubah hanya baris di grup itu menjadi `reviewed` dengan `reviewed_by="Adis"`, sementara grup lain tetap `pending`;
   - mengisi `Label seharusnya:` (pada `[ ]`) atau `Catatan:` (pada `[ ]` maupun `[x]`) membuat grup tidak ditandai `reviewed` dan dilaporkan sebagai "perlu diperbaiki";
   - mencentang `[x]` sekaligus mengisi `Label seharusnya:` dilaporkan sebagai **konflik** dengan kode keluar `1` dan tidak mengubah `questions.csv`;
   - mengubah satu kata di `questions.csv` setelah `[x]` dicentang membuat `review-apply` gagal dan menolak menandai `reviewed` (CP8);
   - menjalankan `review-export` ulang setelah revisi mengembalikan grup berubah ke `[ ]` sambil mempertahankan `[x]` pada grup yang tidak berubah.
7. **Uji dataset nyata di repo (Q10, Q12)**:
   - berkas `data/simulated/chatbot-questions/questions.csv` lulus seluruh validasi (`validate_dataset` mengembalikan 0 pelanggaran);
   - **seluruh baris dataset** (semua `source_type`) bebas dari daftar tertutup angka terlarang wawancara Q12 (`R6.5`);
   - menjalankan ulang `stratified_group_split(..., seed=42)` di memori menghasilkan `train.csv`, `test.csv`, dan `split-summary.json` yang identik byte-per-byte dengan berkas tersimpan di `data/simulated/chatbot-questions/`;
   - seluruh 7 berkas `review/<intent>.md` ada dan sinkron dengan `questions.csv`;
   - `docs/api-contract.md` bagian 4.3 memuat ketujuh kategori `INTENTS`.
8. **Uji penjaga lama tetap lulus**: `ml/tests/test_boundaries.py` (termasuk `TOKEN_WORDS` dan platform terlarang pada semua berkas baru di `ml/pipelines/` dan `data/`) serta `web/tests/repo-secrets.test.ts` (`npm test` di `web/`).

### Percobaan negatif wajib (`CLAUDE.md` bagian 2)

Setiap percobaan negatif menyalin berkas asli ke `F:\kost-scratch\`, menyisipkan pelanggaran sementara, menjalankan `pytest` (dengan log tersimpan) untuk memastikan gagal tepat pada pemeriksaan yang dimaksud, memulihkan dari salinan di `F:\kost-scratch\`, lalu memverifikasi SHA-256 kembali identik:

| No | Berkas yang diuji sementara | Mutasi negatif | Test yang wajib gagal |
| --- | --- | --- | --- |
| N1 | `data/simulated/chatbot-questions/test.csv` | Menyisipkan satu baris dari sebuah `paraphrase_group` yang ada di `train.csv` | Pemeriksaan CP1 (kebocoran grup) dan CP3 (sinkronisasi split) |
| N2 | `data/simulated/chatbot-questions/questions.csv` | Mengubah `intent` satu baris di dalam sebuah `paraphrase_group` | Pemeriksaan CP4 (konsistensi `paraphrase_group`) |
| N3 | `data/simulated/chatbot-questions/questions.csv` | Menyisipkan nomor HP buatan (`081234567890`) di satu baris dan `600rb` di baris lain | Pemeriksaan CP7 (`privacy.py`: nomor HP dan Rp600 ribu) |
| N4 | `data/simulated/chatbot-questions/questions.csv` | Mengubah `source_type` satu baris menjadi `real_anonymized` | Pemeriksaan CP6 (folder `simulated` vs `source_type`) |
| N5 | `data/simulated/chatbot-questions/questions.csv` + berkas `review/price.md` | (a) Mencentang `[x]` pada satu grup lalu mengubah satu kata pada teks baris grup itu di `questions.csv`, kemudian memanggil `review-apply`; (b) mencentang `[x]` sekaligus mengisi `Label seharusnya: facilities` pada satu grup | Pemeriksaan CP8: (a) `group_hash` tidak cocok, menolak menandai `reviewed`; (b) dilaporkan sebagai konflik dengan kode keluar `1` tanpa menandai `reviewed` |
| N6 | `data/simulated/chatbot-questions/train.csv` & `test.csv` | Menukar satu grup antara `train.csv` dan `test.csv` tanpa mengubah `questions.csv` | Pemeriksaan CP3 / Q10 (split tersimpan tidak cocok dengan hasil run ulang `seed = 42`) |

## Design Decisions

### Ditetapkan pemilik repo, 25 November 2026

Enam jawaban pemilik repo di `requirements.md`: 7 kategori final dengan `house_rules` menggantikan `unavailable_info` dan `answerable` sebagai potret data saat dibuat (Jawaban 1); pelabelan tunggal berprioritas (Jawaban 2); pemisahan folder `data/simulated/chatbot-questions/` dan `data/clean/chatbot-questions/` yang digabung pipeline (Jawaban 3); ambang minimal 30 contoh, 10 grup, rasio maks 1,5:1, 80/20 per grup, `seed = 42` dengan pelaporan evaluasi kecil apa adanya (Jawaban 4); peninjau kedua adalah pemilik repo, pengungkapan jujur pembuatan berbantuan AI di `data/data-dictionary.md`, dan larangan asisten mengisi `reviewed` sendiri (Jawaban 5); penambahan daftar kategori ke `docs/api-contract.md` bagian 4.3 di fase implementasi spec 8 sebelum kode yang memakainya (Jawaban 6).

Persetujuan design (25 November 2026): rincian **Q1** sampai **Q10** diterima semua, dengan dua tambahan yang langsung dimasukkan ke berkas ini: (1) pada Q3/Q4, setiap grup di berkas tinjauan memuat baris `Label seharusnya:` dan `Catatan:` selain kotak centang; bila salah satunya terisi, `review-apply` tidak menandai grup itu `reviewed` dan melaporkannya sebagai perlu diperbaiki, dan grup yang dicentang sekaligus punya label koreksi dianggap konflik dan dilaporkan; (2) pada Q1, aturan pelabelan di `data/data-dictionary.md` mencantumkan contoh pertanyaan campuran (misalnya *"Kamar AC yang kosong harganya berapa?"* berlabel `price` karena intinya harga) dan menegaskan pemecah seri hanya dipakai bila inti pertanyaan benar-benar tidak jelas. Dicatat juga di `docs/keputusan.md`.

### Rincian turunan

| No | Rincian | Untuk |
| --- | --- | --- |
| Q1 | Urutan prioritas pelabelan tunggal pertanyaan campuran: `out_of_scope` > `house_rules` (termasuk *"harga itu sudah termasuk apa saja"* bila intinya listrik atau biaya tambahan) > pertanyaan inti di antara (`price`, `availability`, `facilities`, `location_and_contact`) termasuk pemisahan *"harga segitu dapat apa aja"* -> `price` bila menanyakan angka harga dan -> `facilities` (`PG_FACILITIES_01`) bila harga sudah dianggap diketahui, tidak menanyakan angka harga, dan tidak menyinggung listrik/biaya tambahan, dengan pemecah seri (`availability` > `price` > `facilities` > `location_and_contact`) hanya dipakai bila inti pertanyaan benar-benar tidak jelas > `ambiguous_or_general` (termasuk pesan potongan yang hanya menyebut atribut kamar `AC`, `non-AC`, `rumah depan`/`belakang` tanpa menanyakan harga, fasilitas, ketersediaan, atau lokasi); dicontohkan di `data/data-dictionary.md` (diterima pemilik repo, 25, 27, dan 29 November 2026). | R1.3, R1.4 |
| Q2 | Lokasi berkas keluaran `train.csv`, `test.csv`, dan `split-summary.json` berada di `data/simulated/chatbot-questions/` selama sumber gabungan masih memuat baris `team_authored` (dapat diarahkan via `--out-dir` ke `data/clean/chatbot-questions/` bila suatu hari 100% `real_anonymized`) (diterima pemilik repo, 25 November 2026). | R2.2, R4.1 |
| Q3 | Kolom `review_status` memakai tepat dua nilai: `pending` (bawaan untuk baris baru atau direvisi) dan `reviewed` (hanya setelah pemilik repo menyetujui secara eksplisit per grup tanpa isian koreksi dan diterapkan lewat `review-apply` memakai inisial pemilik repo) (diterima pemilik repo, 25 dan 29 November 2026). | R2.3, R5.1, R5.2 |
| Q4 | Berkas tinjauan pemilik repo berupa 7 berkas Markdown per kategori di `data/simulated/chatbot-questions/review/<intent>.md`, dikelompokkan per `paraphrase_group` dengan kotak centang `- [ ]`, baris `Label seharusnya:`, baris `Catatan:`, dan `group_hash` (12 hex SHA-256). `review-apply` menolak perubahan isi diam-diam, melaporkan grup berisi koreksi sebagai perlu diperbaiki (`pending`), dan melaporkan `[x]` + `Label seharusnya:` sebagai konflik dengan kode `1` (diterima pemilik repo, 25 November 2026). | R5.2, R5.3 |
| Q5 | Paket modul `ml/pipelines/chatbot_dataset/` (`schema.py`, `privacy.py`, `validate.py`, `split.py`, `review.py`, `__main__.py`) dengan CLI `python -m pipelines.chatbot_dataset <validate\|split\|review-export\|review-apply>` (diterima pemilik repo, 25 November 2026). | R4.1, R7.2 |
| Q6 | Algoritma `stratified_group_split`: pengacakan grup terurut per kategori memakai `random.Random(seed)` (`seed = 42`), memilih `max(2, round(0.2 * n_grup))` grup ke `test`, dengan penukaran deterministik bila jumlah contoh uji kategori itu < 5 (diterima pemilik repo, 25 November 2026). | R4.2–R4.5 |
| Q7 | Normalisasi duplikat: NFC + `casefold()` + ringkas spasi beruntun + buang spasi dan tanda baca tepi (`?.!,:;'"()[]`) (diterima pemilik repo, 25 November 2026). | R2.6, R4.3 |
| Q8 | Pola pemindaian privasi (`privacy.py`): nomor HP/WA, deretan ≥9 digit, email, tautan chat/sosmed pribadi, Rp600 ribu bentuk angka (`600rb`, `600.000`, `600 ribu`, `600k`, `600an`, `600ribuan`, `Rp600rb`, `Rp.600.000`) maupun bentuk huruf (`enam ratus`, `enam ratus ribu`, `enam ratus rb`, `enam ratusan`) dengan batas kata, platform terlarang (dibangun lewat penggabungan string), dan larangan `@`/≥6 digit pada `reviewed_by`; kata umum tanpa angka pada `out_of_scope` tetap diizinkan (diterima pemilik repo, 25 dan 29 November 2026). | R2.7, R6.1, R6.4 |
| Q9 | `train.csv` dan `test.csv` mempertahankan seluruh 8 kolom yang sama dengan `questions.csv` agar spec 10 bisa memeriksa `paraphrase_group`, `source_type`, dan `review_status` langsung (diterima pemilik repo, 25 November 2026). | R2.1, R4.1 |
| Q10 | `test_chatbot_dataset.py` memverifikasi bahwa `train.csv`, `test.csv`, dan `split-summary.json` yang tersimpan di repo identik byte-per-byte dengan hasil pemisahan ulang `questions.csv` memakai `seed = 42` (diterima pemilik repo, 25 November 2026). | R4.5, R7.2 |
| Q11 | Mekanisme berkas tinjauan dan ringkasan split: kotak centang tinjauan memakai teks netral `- [ ] Sudah ditinjau`; `review-apply` mempertahankan nilai `reviewed_by` lama pada baris `reviewed` yang hash-nya cocok; `split-summary.json` memuat `review.reviewers` (jumlah baris per `reviewed_by`) dan `review.note` netral. Pada 29 November 2026 pemilik repo menegaskan bahwa di repo ini seluruh baris ditinjau ulang dalam sesi tinjauan pemilik repo sehingga `reviewed_by` final hanya berisi inisial pemilik repo (bukan nama asisten). | R5.1, R5.2, R5.5, R7.1 |
| Q12 | Daftar tertutup penjaga angka terlarang wawancara (`R2.7`, `R6.5`) di `ml/tests/test_chatbot_dataset.py`: memindai **seluruh baris dataset** (semua `source_type`) terhadap nilai `100`, `350`, `50`, `600` (menerima awalan `(?:rp\.?\s*)?`, `[.,]000`, serta satuan `rb`/`ribu`/`k`/`watt`/`w` yang boleh diikuti `-an` atau akhiran `-an` langsung di dalam pola sebelum batas belakang `(?![\dA-Za-z])`) serta bentuk huruf termasuk akhiran `-an` (`seratus`/`seratusan`, `tiga ratus`/`tiga ratusan`/`tiga ratus lima puluh`/`tiga ratus lima puluhan`, `lima puluh`/`lima puluhan`, `enam ratus`/`enam ratusan`), diuji dengan kasus positif wajib tertangkap (`50rb`, `50 ribu`, `50an`, `50ribuan`, `Rp50.000`, `rp50rb`, `Rp.50.000`, `Rp 350`, `100w`, `100 watt`, `350watt`, `600rb`, `600.000`, `seratus watt`, `seratusan`, `tiga ratusan`, `lima puluh ribu`, `lima puluhan`, `enam ratus ribu`) dan kasus negatif wajib lolos (`750rb`, `900rb`, `1 juta`, `1.500.000`, `Rp750rb`) (ditetapkan pemilik repo, 29 November 2026). | R2.7, R6.4, R6.5, R7.2 |

### Perubahan pada dokumen dan spec lain

- `docs/api-contract.md`: bagian 4.3 ditambah tabel 7 kategori intent (plus `unknown` runtime) dan bagian 6 ditambah satu baris catatan v0.5, di task pertama implementasi spec 8 sebelum kode ditulis (Jawaban 6).
- `data/data-dictionary.md`: ditambah bagian `## Dataset pertanyaan chatbot` (R7.1).
- Tidak ada perubahan pada `web/`, `ml/app/`, `docs/openapi.json`, `ml/Dockerfile`, maupun spec 1 sampai 6.

### Dependensi baru

**Tidak ada paket Python baru.** Seluruh modul `ml/pipelines/chatbot_dataset/` hanya memakai pustaka standar Python 3.12 (`argparse`, `csv`, `dataclasses`, `hashlib`, `json`, `pathlib`, `random`, `re`, `sys`, `unicodedata`) dan diuji memakai `pytest==9.2.0` yang sudah terpasang di `ml/requirements-dev.txt`. `ml/requirements.txt` dan `ml/requirements-dev.txt` tidak diubah di spec ini.

## Risks and Open Verification

- **Deteksi nama orang asli tidak bisa 100% otomatis:** regex di `privacy.py` tidak memiliki kamus seluruh nama orang Indonesia. Risiko nama asli masuk ke dataset ditutup oleh dua lapis: (1) seluruh baris awal adalah `team_authored` tanpa mengambil nama sungguhan, dan (2) tinjauan manusia oleh pemilik repo pada berkas `review/<intent>.md` sebelum baris ditandai `reviewed`.
- **Ukuran data uji kecil pada batas minimum:** pada 30 contoh (10 grup) per kategori dan rasio 80/20, tiap kategori di `test.csv` berisi sekitar 6–8 contoh (2 grup). Satu kesalahan prediksi menggeser recall kelas itu sekitar 12–17 poin persentase. Sesuai Jawaban 4, keterbatasan ini dicatat terbuka di `data/data-dictionary.md` dan dilaporkan apa adanya pada evaluasi spec 10.
- **Kepatuhan statis `ml/tests/test_boundaries.py`:** `test_boundaries.py` menolak konstanta string yang memuat kata `tok`+`en` di `ml/pipelines/` serta byte nama platform terlarang di `ml/` dan `data/`. Setiap task implementasi spec ini wajib menjalankan seluruh suite `pytest` (termasuk `test_boundaries.py`) agar pelanggaran tertangkap seketika.
- **Pertanyaan terbuka 7–11 untuk Andi dan UMKM (`requirements.md`):**
  - Kontradiksi `docs/project-plan.md` baris 86 vs baris 49/60/97/99/110/130 masih berstatus **[asumsi]** menunggu konfirmasi Andi.
  - Kesesuaian 7 kategori dan kecukupan batas minimum 30 contoh/kategori untuk spec 10 & 11 menunggu konfirmasi Andi.
  - Topik pertanyaan nyata dan izin contoh pertanyaan dari chat WhatsApp menunggu konfirmasi UMKM lewat pemilik repo.
- **Status kelulusan indikator Project Plan baris 49 selama tinjauan belum selesai:** saat task implementasi menyusun `questions.csv`, semua baris berstatus `pending`. Selama pemilik repo belum meninjau dan menerapkan `review-apply`, laporan uji spec 8 wajib mencatat kriteria "label yang diperiksa" sebagai *sebagian (menunggu peninjauan pemilik repo)* (`CLAUDE.md` bagian 12).
