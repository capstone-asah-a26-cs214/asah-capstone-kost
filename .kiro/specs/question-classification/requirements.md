# Requirements — question-classification

> **Status:** disetujui pemilik repo sekaligus (`requirements.md`, `design.md`, dan `tasks.md`, 1 Desember 2026). Penahanan "menunggu Andi" dicabut karena repo ini proyek pribadi referensi (`docs/keputusan.md`, 1 Desember 2026).
>
> **Pemilik spec:** proyek pribadi pemilik repo (rujukan peran tim awal: Andi, `CLAUDE.md` bagian 3).
>
> **Sumber:**
>
> - Keputusan pemilik repo (1 Desember 2026): melanjutkan Spec 10 dengan model klasifikasi teks ringan yang dilatih (bukan Gemini), endpoint `POST /classify` terpisah dari `POST /chat`, paket `scikit-learn` + dependensi transitifnya (diperiksa ulang di PyPI pada 1 Desember 2026), ambang keyakinan awal `0,45` yang diverifikasi/disetel hanya dari `StratifiedGroupKFold` di `train.csv` tanpa margin tambahan, nama modul `pipelines.question_classification`, keluaran `ml/artifacts/classification-eval.json` dan ringkasan di `docs/testing/question-classification.md`, pelatihan resmi langsung dijalankan karena dataset spec 8 sudah `final_reviewed` (`ready_for_spec_10: true`), tanpa target minimum `macro-F1` (laporkan apa adanya), serta Requirement 7 (perbandingan konfigurasi A, B, dan baseline `DummyClassifier`, pemeriksaan keseimbangan kelas, keterbatasan sampel, artefak tunggal terpilih, dan *learning curve*);
> - `docs/project-plan.md` (rujukan saja, bukan batasan wajib):
>   - baris 60 (bagian B, tabel indikator: "Model klasifikasi pertanyaan calon penghuni");
>   - baris 89 (bagian D, tabel sumber daya: endpoint klasifikasi dan chatbot dipisah);
>   - baris 99 (bagian D: evaluasi klasifikasi secara terpisah dengan `accuracy`, `precision`, `recall`, `macro-F1`, dan `confusion matrix` pada data uji yang tidak dipakai melatih model);
>   - baris 110 (bagian E, tabel risiko: "Parafrasa atau duplikat bocor ke data uji klasifikasi" dan "Parameter pengolahan data ditentukan hanya dari data latih, lalu diterapkan pada data uji");
>   - baris 130 (bagian F, rencana pengujian: "Dataset dan klasifikasi pertanyaan" — melaporkan `accuracy`, `precision`, `recall`, `macro-F1`, `confusion matrix`, dan jumlah data per kategori; tidak dinilai dengan metrik clustering);
> - `CLAUDE.md` bagian 4, 5, 8, 9, 10, 11, dan 12;
> - `docs/keputusan.md`: baris "Dokumen tim (`docs/project-plan.md` dan `docs/use-case.md`)", "Cara klasifikasi pertanyaan", "Pemisahan endpoint klasifikasi dan chatbot", dan "Spec 10 `question-classification` dilanjutkan (1 Desember 2026)";
> - `docs/api-contract.md` bagian 1.3 (bentuk error), 4.3 (`POST /classify`, termasuk tujuh kategori intent yang disetujui di spec 8), dan 4.5 (`docs/openapi.json`);
> - `.kiro/specs/chatbot-question-dataset/requirements.md` dan `tasks.md` (spec 8, pembagian final `final_reviewed` / `ready_for_spec_10: true` dan keterbatasan ukuran sampel uji R3.5);
> - `.kiro/specs/project-foundation/requirements.md` (spec 1: Requirement 1.9, 1.11, 2.11, 4.4–4.5, 14.11, 19.1–19.7, 20.5, 21.4).
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, `WHERE`, dan `SHALL` tetap berbahasa Inggris. Subjek "THE SYSTEM" diganti nama komponen yang diuji (`pipeline`, `model`, `POST /classify`, `kost-ml`, `laporan evaluasi`, atau `test`).
>
> **Penanda:**
>
> - **[turunan]**: rincian yang diturunkan supaya kriteria dapat diuji; rincian `QC1`–`QC5` diterima pemilik repo pada 1 Desember 2026 lewat persetujuan rencana kerja.
> - **[asumsi]**: keadaan data/pemakaian yang belum berasal dari data pengguna nyata.
> - "`project-foundation` n.m" atau "`chatbot-question-dataset` R.m" menunjuk kriteria spec lain yang sudah ada; spec ini memakainya atau mematuhinya tanpa menulis ulang.

## Cakupan

Termasuk:

- Gerbang validasi dataset masukan dari spec 8 (`chatbot-question-dataset`): pelatihan dan evaluasi resmi hanya boleh memakai pembagian final sesudah tinjauan pemilik repo (`split_status = "final_reviewed"`, `ready_for_spec_10 = true`, 100% `reviewed`, 0 kebocoran), dan menolak `preliminary_unreviewed`.
- Mode uji pipeline pada data buatan kecil di dalam suite `pytest` (direktori sementara test) agar mekanisme pipeline dapat diuji otomatis tanpa pernah menulis hasil uji tersebut ke `ml/artifacts/` repo atau berkas laporan evaluasi resmi.
- Pipeline pelatihan, perbandingan model, dan evaluasi yang dapat dijalankan ulang lewat satu perintah `python -m pipelines.question_classification` dengan seed tetap (`seed = 42`), parameter preprocessing yang hanya ditentukan dari data latih (`train.csv`), pemilihan konfigurasi & hyperparameter murni lewat `StratifiedGroupKFold` per `paraphrase_group` di `train.csv`, verifikasi/penyetelan ambang keyakinan dari validasi silang `train.csv` tanpa margin tambahan, perhitungan *learning curve* (`25%`, `50%`, `75%`, `100%` grup latih), penyimpanan hanya artefak model terpilih ke `ml/artifacts/`, dan penulisan hasil evaluasi lengkap ke `ml/artifacts/classification-eval.json` serta ringkasan di `docs/testing/question-classification.md` dan `README.md`.
- Perhitungan dan pelaporan metrik evaluasi klasifikasi pada `test.csv` untuk seluruh konfigurasi (baseline `DummyClassifier`, Konfigurasi A, dan Konfigurasi B): `accuracy`, `precision` (per kelas dan macro), `recall` (per kelas dan macro), `macro-F1` (serta F1 per kelas), `confusion matrix` 7 × 7, jumlah data (`support`) per kategori pada `train` dan `test`, pemeriksaan keseimbangan kelas (`1,47:1`) dan dampak `class_weight`, serta keterbatasan sampel kecil dan data simulasi (`simulated_only`).
- Mekanisme skor keyakinan (`confidence`) dan ambang keyakinan rendah (`is_confident: false`, `intent: "unknown"`) untuk memicu jawaban cadangan pada spec 11 (`model-service-chatbot`).
- Implementasi endpoint `POST /classify` di `kost-ml` sesuai `docs/api-contract.md` bagian 4.3, pemuatan artefak terpilih dari `ml/artifacts/`, serta ekspor ulang `docs/openapi.json` lewat `python -m app.export_openapi`.
- Pemasangan dan peminan persis (`==`) paket `scikit-learn` beserta seluruh dependensi transitifnya versi PyPI **1 Desember 2026** yang mendukung Python 3.12 di `ml/requirements.txt` dan lulus `pip check`.

Tidak termasuk:

- Penyusunan, revisi, peninjauan manual, dan pembagian dataset pertanyaan (sudah selesai di spec 8 `chatbot-question-dataset`).
- Pemanggilan Gemini di Vertex AI, penyusunan jawaban chatbot, FAQ statis, endpoint `POST /chat`, dan widget chat di `web` (milik spec 11 `model-service-chatbot`).
- Clustering kamar atau metrik evaluasi clustering (milik spec 9 `clustering-comparison`; `docs/project-plan.md` baris 130 melarang penilaian klasifikasi dengan metrik clustering).
- Prediksi harga kamar kost (`price-prediction` tetap ditutup, `CLAUDE.md` bagian 10; `project-foundation` 19.7).
- Deploy `kost-ml` ke Cloud Run dan perintah apa pun ke proyek Google Cloud (Tahap B `gcp-deployment` tetap terkunci sampai spec 11 selesai).

## Dibangun di atas `project-foundation` dan `chatbot-question-dataset`

| Mekanisme / kontrak | Kriteria rujukan | Dipakai spec ini untuk |
| --- | --- | --- |
| Batas lintas layanan `kost-ml` | `project-foundation` 1.9, 1.11, 14.11, 19.7 | `ml` tidak mengimpor `web`, tidak menyentuh Firestore/Storage, tidak memeriksa header token bersama, tidak mendaftarkan prediksi harga, dan bebas data platform terlarang. |
| Bentuk error kontrak dan log aman | `project-foundation` 2.11, 19.1 sampai 19.4; `docs/api-contract.md` 1.3 | 400 `BAD_REQUEST`, 422 `VALIDATION_ERROR`, 404 `NOT_FOUND`, 500 `INTERNAL_ERROR`, 503 `SERVICE_UNAVAILABLE`, 504 `UPSTREAM_TIMEOUT`, dan log ke stdout tanpa isi pesan pengguna. |
| Kesehatan layanan dan ekspor OpenAPI | `project-foundation` 4.4, 4.5, 19.5, 19.6; `docs/api-contract.md` 4.5 | `GET /health` tetap 200 tanpa memanggil Gemini atau bergantung pada artefak model; `docs/openapi.json` diekspor ulang dari kode tanpa kredensial dan tanpa skema error bawaan FastAPI. |
| Bundel artefak di container dan uji luring | `project-foundation` 20.5, 21.4 | Artefak model dibundel di `ml/artifacts/` (tidak diunduh saat layanan mulai); seluruh test berjalan luring tanpa kredensial Google. |
| Dataset terbagi per grup parafrasa dan gerbang finalitas | `chatbot-question-dataset` R1.1–R1.5, R2.1–R2.7, R3.1–R3.5, R4.1–R4.6, R5.1–R5.5, task 8 | Menyediakan `train.csv` (200 baris / 61 grup), `test.csv` (48 baris / 15 grup), dan `split-summary.json` dengan tujuh kategori resmi (`price`, `facilities`, `availability`, `location_and_contact`, `ambiguous_or_general`, `house_rules`, `out_of_scope`) serta status `final_reviewed` / `ready_for_spec_10: true`. |

## Istilah

| Istilah | Arti |
| --- | --- |
| Pembagian final terverifikasi | Pasangan `train.csv`, `test.csv`, dan `split-summary.json` hasil `split` ulang sesudah `review-apply` pada task 8 spec 8, dengan `split_status = "final_reviewed"`, `ready_for_spec_10 = true`, `fully_reviewed = true`, `pending_rows = 0`, `overlapping_groups = 0`, `overlapping_normalized_texts = 0`, dan 100% baris berstatus `reviewed`. |
| Pembagian sementara (`preliminary_unreviewed`) | Hasil pembagian sebelum tinjauan selesai (`ready_for_spec_10 = false`), yang ditolak gerbang dataset untuk menghasilkan artefak model maupun laporan evaluasi resmi spec 10. |
| Kebocoran data (*data leakage*) | Pengaruh informasi dari `test.csv` ke tahap preprocessing, pemilihan konfigurasi/hiperparameter, pelatihan model, *learning curve*, atau penentuan ambang keyakinan, maupun adanya grup parafrasa atau teks ternormalisasi yang muncul di `train.csv` sekaligus `test.csv`. |
| Ambang keyakinan | Nilai batas minimum pada skor keyakinan (`confidence`) kandidat teratas (awal `0,45`, diverifikasi atau disetel hanya lewat `StratifiedGroupKFold` di `train.csv`, tanpa margin tambahan) untuk memutuskan `is_confident = true` atau `is_confident = false` (`intent = "unknown"`). |
| Mode uji pipeline | Pemanggilan fungsi atau CLI pipeline di dalam suite `pytest` memakai dataset sintetis kecil di direktori sementara (`tmp_path`) untuk memverifikasi alur kode pelatihan/evaluasi tanpa menulis ke `ml/artifacts/` repo atau berkas laporan evaluasi resmi. |

## Requirement 1 — Gerbang finalitas dataset dari spec 8 (`chatbot-question-dataset`)

**User story:** Sebagai peninjau model dan pemilik repo, saya ingin pipeline pelatihan dan evaluasi resmi hanya menerima pembagian dataset yang sudah 100% ditinjau pemilik repo dan bebas kebocoran, supaya tidak ada skor model yang berasal dari draf mentah `preliminary_unreviewed`.

Acceptance criteria:

- **1.1** WHEN perintah pipeline pelatihan dan evaluasi dijalankan terhadap direktori pembagian dataset, THE pipeline SHALL memeriksa berkas `split-summary.json`, `train.csv`, dan `test.csv` sebelum melatih model, dan SHALL hanya melanjutkan pelatihan resmi bila seluruh syarat berikut terpenuhi:
  - `split-summary.json` memiliki `split_status == "final_reviewed"`, `ready_for_spec_10 == true`, `review.fully_reviewed == true`, `review.pending_rows == 0`, `leakage.overlapping_groups == 0`, dan `leakage.overlapping_normalized_texts == 0`;
  - seluruh baris pada `train.csv` dan `test.csv` memiliki `review_status == "reviewed"` dengan `reviewed_by` tidak kosong;
  - himpunan `intent` pada `train.csv` dan `test.csv` tepat memuat tujuh kategori resmi dari `docs/api-contract.md` bagian 4.3 (`price`, `facilities`, `availability`, `location_and_contact`, `ambiguous_or_general`, `house_rules`, `out_of_scope`) dan tidak memuat `unknown`;
  - irisan `paraphrase_group` maupun teks ternormalisasi antara `train.csv` dan `test.csv` benar-benar kosong (diverifikasi ulang secara independen, tidak hanya mempercayai isi `split-summary.json`).
- **1.2** IF `split-summary.json` berstatus `preliminary_unreviewed`, `ready_for_spec_10` bukan `true`, masih ada baris `review_status == "pending"`, `split-summary.json` hilang/rusak, atau verifikasi ulang menemukan kebocoran `paraphrase_group` atau teks ternormalisasi, THEN THE pipeline SHALL berhenti dengan kode keluar bukan nol, menampilkan pesan berbahasa Indonesia yang menjelaskan syarat mana yang belum terpenuhi, dan SHALL tidak menulis atau menimpa artefak model di `ml/artifacts/` maupun berkas laporan evaluasi.
- **1.3** THE pipeline SHALL tidak menyediakan flag atau opsi baris perintah untuk memaksa penulisan laporan evaluasi resmi atau artefak model repo dari data `preliminary_unreviewed`.
- **1.4** WHERE suite `pytest` menguji alur pelatihan dan evaluasi menggunakan data buatan kecil pada direktori sementara test (`tmp_path`) dengan metadata simulasi lengkap, THE mode uji pipeline SHALL diperbolehkan berjalan untuk membuktikan kebenaran mekanisme pipeline, dengan syarat berkas keluarannya hanya ditulis di direktori sementara test dan SHALL tidak pernah ditulis ke `ml/artifacts/` repo atau berkas laporan evaluasi resmi maupun dilaporkan sebagai skor model (`CLAUDE.md` bagian 9 dan 12).

## Requirement 2 — Preprocessing tanpa kebocoran, seed tetap, dan pelatihan deterministik

**User story:** Sebagai pengembang dan peninjau ML, saya ingin seluruh parameter preprocessing hanya dihitung dari data latih dan pipeline bisa dijalankan ulang dengan satu perintah dan seed tetap, supaya tidak ada kebocoran data uji dan hasil pelatihan selalu bisa direproduksi.

Acceptance criteria:

- **2.1** THE pendekatan klasifikasi SHALL memakai model klasifikasi teks ringan yang dilatih dari `train.csv` dan diuji pada `test.csv` (bukan Gemini), sesuai keputusan pemilik repo 1 Desember 2026.
- **2.2** WHEN pipeline melatih model, THE seluruh parameter preprocessing (normalisasi teks, kosakata dan bobot fitur TF-IDF, pemetaan label, bobot kelas, pemilihan konfigurasi/hiperparameter, *learning curve*, dan verifikasi/penyetelan ambang keyakinan) SHALL di-fit hanya dari `train.csv`. Validasi internal SHALL dilakukan di dalam `train.csv` memakai `StratifiedGroupKFold` berdasarkan `paraphrase_group` (tanpa memecah grup parafrasa) dan SHALL tidak pernah membaca `test.csv` sebelum model terpilih dan ambang keyakinan terkunci.
- **2.3** THE fungsi preprocessing yang sama (`normalize_question_text` di modul bersama `app/services/text_normalization.py`) dan vektorizer yang di-fit pada `train.csv` SHALL diterapkan identik saat evaluasi pada `test.csv` maupun saat inferensi `POST /classify` tanpa melakukan `fit` ulang.
- **2.4** WHEN pipeline dijalankan dengan satu perintah `python -m pipelines.question_classification` dari folder `ml/` menggunakan seed tetap (`seed = 42`), THE pipeline SHALL menjalankan validasi gerbang dataset, perbandingan konfigurasi & penyetelan CV pada `train.csv`, verifikasi/penyetelan ambang keyakinan pada OOF CV `train.csv`, perhitungan *learning curve* pada `train.csv`, evaluasi terkunci pada `test.csv`, penyimpanan hanya artefak model terpilih ke `ml/artifacts/`, dan penulisan laporan terstruktur ke `ml/artifacts/classification-eval.json` secara otomatis.
- **2.5** WHEN pipeline dijalankan dua kali pada `train.csv`, `test.csv`, `split-summary.json`, dan seed yang sama, THE prediksi pada `test.csv`, skor CV, *learning curve*, dan seluruh metrik evaluasi yang ditulis ke `ml/artifacts/classification-eval.json` SHALL identik (deterministik) (`CLAUDE.md` bagian 9).
- **2.6** THE langkah preprocessing, parameter model terpilih, nilai seed, dan versi paket pelatihan SHALL terdokumentasi di dalam metadata artefak (`ml/artifacts/question-classifier-meta.json`) dan laporan evaluasi (`ml/artifacts/classification-eval.json` dan `docs/testing/question-classification.md`).

## Requirement 3 — Evaluasi dan pelaporan metrik klasifikasi

**User story:** Sebagai penilai proyek dan pemilik repo, saya ingin hasil evaluasi model pada data uji tertulis lengkap dan jujur di berkas laporan serta `README.md`, supaya kekuatan, kelemahan per kategori, dan keterbatasan ukuran sampel uji terlihat jelas.

Acceptance criteria:

- **3.1** WHEN evaluasi pada `test.csv` selesai dijalankan oleh pipeline resmi, THE pipeline SHALL menulis `ml/artifacts/classification-eval.json` (dan ringkasannya dicatat di `docs/testing/question-classification.md` serta bagian "Model klasifikasi pertanyaan" di `README.md`) yang memuat seluruh angka berikut dari eksekusi nyata pada `test.csv` (tanpa target minimum `macro-F1`, dilaporkan apa adanya):
  - `accuracy` keseluruhan;
  - `precision`, `recall`, dan `F1` untuk masing-masing dari tujuh kategori intent;
  - `macro_precision`, `macro_recall`, dan `macro_f1`;
  - `confusion_matrix` 7 × 7 dengan urutan label tujuh kategori yang tetap dan eksplisit;
  - jumlah data (`support`) per kategori pada `train.csv` dan `test.csv`, serta jumlah grup parafrasa per kategori pada `train.csv` dan `test.csv`;
  - ringkasan perilaku ambang keyakinan pada `test.csv` (jumlah contoh uji `is_confident = true` vs `false` / `unknown`, cakupan, dan akurasi pada subset yang yakin).
- **3.2** THE laporan evaluasi SHALL tidak memuat metrik clustering (seperti Silhouette Score, Davies-Bouldin Index, atau Calinski-Harabasz Index) sebagai penilaian klasifikasi (`CLAUDE.md` bagian 9).
- **3.3** THE laporan evaluasi dan `README.md` SHALL hanya memuat angka hasil eksekusi nyata pipeline pada pembagian final terverifikasi (`ml/artifacts/classification-eval.json`), tanpa angka perkiraan, skor contoh, atau nilai placeholder (`CLAUDE.md` bagian 9 dan 12). IF suatu metrik per kelas tidak terdefinisi secara matematis (misalnya pembagi 0 karena tidak ada prediksi untuk suatu kelas), THEN THE pipeline SHALL mencatat sebabnya secara eksplisit alih-alih menyembunyikannya.
- **3.4** THE laporan evaluasi SHALL mencantumkan asal data (`dataset_kind = "simulated_only"`, 222 `team_authored` + 26 `interview_informed`, `real_anonymized = 0`, bukan chat calon penghuni asli), `split_status`, `seed`, `classifier.version`, dan catatan keterbatasan ukuran sampel uji kecil (`48` baris / `15` grup).
- **3.5** THE data uji `test.csv` SHALL tidak pernah diubah, disaring ulang, atau disesuaikan demi menaikkan skor evaluasi (`CLAUDE.md` bagian 9).

## Requirement 4 — Ambang keyakinan rendah (`confidence` dan `is_confident`)

**User story:** Sebagai pembuat chatbot (spec 11), saya ingin pengklasifikasi mengembalikan `is_confident = false` dan `intent = "unknown"` saat pertanyaan terlalu samar atau berada di luar pola latih, supaya chatbot tidak salah memilih fakta kamar dan langsung beralih ke jawaban cadangan.

Acceptance criteria:

- **4.1** WHEN pengklasifikasi memprediksi satu teks pertanyaan, THE pengklasifikasi SHALL menghitung skor keyakinan (`confidence`) berupa bilangan riil pada rentang `[0, 1]` untuk setiap kategori resmi dan memilih kandidat teratas beserta daftar kandidat alternatif (`alternatives`) terurut dari skor tertinggi ke terendah (`docs/api-contract.md` bagian 4.3).
- **4.2** THE pengklasifikasi SHALL menerapkan ambang keyakinan tetap yang tersimpan di metadata artefak model (`ml/artifacts/question-classifier-meta.json`), dengan ambang awal `0,45` yang diverifikasi atau disetel HANYA melalui validasi silang per grup (`StratifiedGroupKFold` per `paraphrase_group`) di `train.csv` dan tanpa aturan margin tambahan antara kandidat #1 dan #2 (keputusan pemilik repo, 1 Desember 2026; rincian `[turunan QC1]`).
- **4.3** IF skor keyakinan kandidat teratas berada di bawah ambang keyakinan (atau bila teks masukan setelah normalisasi tidak memuat satu pun fitur yang dikenal model), THEN THE pengklasifikasi SHALL mengembalikan `intent = "unknown"` dan `is_confident = false`, sambil tetap menyertakan nilai `confidence` kandidat teratas (atau `0.0` bila tidak ada fitur yang cocok) dan `alternatives` yang sesuai (`[turunan QC2]`).
- **4.4** WHEN skor keyakinan kandidat teratas mencapai atau melampaui ambang keyakinan, THE pengklasifikasi SHALL mengembalikan `intent` berupa salah satu dari tujuh kategori resmi dan `is_confident = true`.
- **4.5** THE ambang keyakinan SHALL menjadi urusan dalam layanan `kost-ml`; pemanggil `POST /classify` (termasuk `POST /chat` di spec 11) hanya membaca `intent` dan `is_confident` dan tidak menggandakan nilai ambang di luar pengklasifikasi (`docs/api-contract.md` bagian 4.3).

## Requirement 5 — Endpoint `POST /classify` di `kost-ml`

**User story:** Sebagai pengembang `kost-ml` dan peninjau API, saya ingin endpoint `POST /classify` berjalan sesuai kontrak dan terpisah dari `POST /chat`, supaya klasifikasi bisa diuji secara mandiri dan dipakai ulang oleh alur chatbot.

Acceptance criteria:

- **5.1** WHEN `POST /classify` menerima body JSON `{ "text": "<pertanyaan>" }` dengan `text` sepanjang 1 sampai 500 karakter Unicode setelah spasi tepi dibuang dan artefak model siap digunakan, THE `kost-ml` SHALL menjawab HTTP 200 dengan `Cache-Control: no-store` dan body JSON langsung (tanpa pembungkus `data`) memuat tepat field pada `docs/api-contract.md` bagian 4.3: `intent`, `confidence`, `is_confident`, `alternatives`, dan `classifier` (`kind: "trained"`, `version`).
- **5.2** IF body permintaan bukan JSON yang sah, tidak ber-`Content-Type` JSON, atau kosong, THEN THE `kost-ml` SHALL menjawab 400 `BAD_REQUEST` dalam bentuk error kontrak (`project-foundation` 19.2).
- **5.3** IF `text` tidak ada, bukan string, kosong setelah spasi tepi dibuang, melebihi 500 karakter Unicode, atau body memuat field yang tidak dikenal, THEN THE `kost-ml` SHALL menjawab 422 `VALIDATION_ERROR` dalam bentuk error kontrak dengan `details` pada kolom terkait (`docs/api-contract.md` bagian 1.3 dan 4.3; `project-foundation` 19.1). Teks tepat 500 karakter Unicode (termasuk emoji) SHALL diterima.
- **5.4** IF artefak model klasifikasi belum tersedia di `ml/artifacts/`, tidak valid, atau gagal dimuat, THEN THE `kost-ml` SHALL tetap berhasil mulai, `GET /health` SHALL tetap menjawab 200 (`project-foundation` 4.4–4.5), dan `POST /classify` SHALL menjawab 503 `SERVICE_UNAVAILABLE` dalam bentuk error kontrak dengan pesan berbahasa Indonesia yang menjelaskan pengklasifikasi belum siap (`docs/api-contract.md` bagian 4.3).
- **5.5** IF klasifikasi melewati batas waktu inferensi internal (`[turunan QC4]`), THEN THE `kost-ml` SHALL menjawab 504 `UPSTREAM_TIMEOUT` dalam bentuk error kontrak (`docs/api-contract.md` bagian 4.3).
- **5.6** THE `kost-ml` SHALL memuat artefak model hanya dari folder lokal `ml/artifacts/` (yang ikut disalin ke image Docker di `ml/Dockerfile`) dan SHALL tidak mengunduh berkas dari jaringan saat mulai atau saat melayani request (`project-foundation` 20.5).
- **5.7** WHILE melayani atau menolak `POST /classify`, THE `kost-ml` SHALL tidak menulis isi teks pertanyaan pengguna (`text`) ke log stdout/stderr maupun ke body error (`project-foundation` 2.11, 19.3).
- **5.8** WHEN `POST /classify` ditambahkan ke `kost-ml`, THE skema OpenAPI SHALL diekspor ulang ke `docs/openapi.json` lewat `python -m app.export_openapi` tanpa memerlukan `GEMINI_MODEL`, artefak model yang terlatih, atau kredensial Google, tanpa menyertakan skema `HTTPValidationError`/`ValidationError` bawaan FastAPI, dan `ml/tests/test_openapi.py` SHALL lulus (`project-foundation` 19.5–19.6; `docs/api-contract.md` bagian 4.5).

## Requirement 6 — Dependensi paket Python baru dan batas luring

**User story:** Sebagai pemilik repo, saya ingin setiap paket Python baru yang dibutuhkan pelatihan dan inferensi klasifikasi dicatat beserta versi PyPI terbaru yang mendukung Python 3.12, dipin persis, lulus `pip check`, dan tetap berjalan sepenuhnya luring.

Daftar paket Python baru yang disetujui pemilik repo (**versi diperiksa langsung dari PyPI pada 1 Desember 2026 untuk Python 3.12**):

| Paket | Versi PyPI (1 Des 2026) | Syarat Python | Jenis | Alasan |
| --- | --- | --- | --- | --- |
| `scikit-learn` | `1.9.1` | `>=3.11` | Langsung | Vektorisasi teks TF-IDF (kata & karakter), `LogisticRegression`, `DummyClassifier`, `StratifiedGroupKFold`, dan perhitungan metrik evaluasi klasifikasi. |
| `numpy` | `2.5.5` | `>=3.12` | Transitif `scikit-learn`, `scipy` | Array numerik dasar yang dibutuhkan `scikit-learn` dan `scipy`. |
| `scipy` | `1.18.1` | `>=3.12` | Transitif `scikit-learn` | Matriks jarang (*sparse matrix*) TF-IDF dan rutinitas optimasi `scikit-learn`. |
| `joblib` | `1.6.0` | `>=3.10` | Transitif `scikit-learn` | Dependensi runtime `scikit-learn` dan serialisasi/pemuatan artefak model terpilih. |
| `cloudpickle` | `3.1.3` | `>=3.8` | Transitif `joblib` | Dependensi runtime `joblib==1.6.0` (`cloudpickle>=3.0`). |
| `narwhals` | `2.30.0` | `>=3.10` | Transitif `scikit-learn` | Dependensi runtime `scikit-learn==1.9.1`. |
| `threadpoolctl` | `3.8.0` | `>=3.10` | Transitif `scikit-learn` | Dependensi runtime `scikit-learn` untuk pengendalian jumlah thread BLAS/OpenMP. |

Acceptance criteria:

- **6.1** THE seluruh paket pada tabel di atas (langsung maupun transitif) SHALL dipin persis dengan `==` di `ml/requirements.txt`, dipasang di `ml/.venv`, dan lulus `pip check` tanpa peringatan konflik dependensi; tanggal pemeriksaan PyPI (1 Desember 2026) SHALL dicatat pada komentar `ml/requirements.txt` dan laporan evaluasi.
- **6.2** THE pipeline, endpoint `POST /classify`, dan seluruh `pytest` spec ini SHALL berjalan sepenuhnya luring (*offline*): tidak memanggil Gemini, Firestore, Cloud Storage, atau jaringan luar, dan tidak memerlukan kredensial Google (`project-foundation` 1.9, 1.11, 21.4).
- **6.3** THE seluruh berkas baru di `ml/`, artefak di `ml/artifacts/`, dan laporan spec ini SHALL lulus seluruh pemeriksaan penjaga yang ada: `ml/tests/test_boundaries.py`, `ml/tests/test_requirements.py`, `ml/tests/test_openapi.py`, `ml/tests/test_dockerfile.py`, `ml/tests/test_image_secrets.py`, dan `web/tests/repo-secrets.test.ts` serta `web/tests/evidence-map.test.ts`.

## Requirement 7 — Perbandingan konfigurasi, penyetelan berbasis CV grup, keseimbangan kelas, dan kurva belajar

**User story:** Sebagai pemilik repo dan peninjau ML, saya ingin beberapa konfigurasi model dibandingkan secara adil pada data dan preprocessing yang sama dengan pemilihan murni lewat validasi silang grup di `train.csv`, disertai analisis keseimbangan kelas dan *learning curve*, supaya pilihan model dapat dipertanggungjawabkan secara empiris dan keterbatasannya terlihat jujur.

Acceptance criteria:

- **7.1** WHEN pipeline pelatihan dan evaluasi dijalankan, THE pipeline SHALL membandingkan minimal dua konfigurasi model terlatih pada `train.csv`/`test.csv` dan preprocessing yang sama, ditambah satu baseline pembanding:
  - **Baseline (`dummy_most_frequent`):** `DummyClassifier(strategy="most_frequent")`;
  - **Konfigurasi A (`word_tfidf_logreg`):** TF-IDF kata (`analyzer="word"`, `ngram_range=(1, 2)`) + `LogisticRegression`;
  - **Konfigurasi B (`char_wb_tfidf_logreg`):** TF-IDF karakter dalam batas kata (`analyzer="char_wb"`, `ngram_range=(2, 5)`) + `LogisticRegression`.
- **7.2** WHEN pipeline menyetel hyperparameter (termasuk kekuatan regularisasi `C` dan `class_weight` berupa `None` vs `"balanced"`), THE pipeline SHALL mengevaluasi seluruh kandidat hanya melalui `StratifiedGroupKFold` per `paraphrase_group` di `train.csv` (tanpa membaca `test.csv`), dan SHALL mencatat rata-rata serta simpangan baku `macro-F1` CV untuk setiap kandidat di `ml/artifacts/classification-eval.json` dan `docs/testing/question-classification.md` agar pengaruh penyetelan terlihat jelas.
- **7.3** WHEN pipeline memilih konfigurasi dan hyperparameter terbaik, THE pipeline SHALL menentukan pilihan hanya dari skor CV di `train.csv`, BUKAN dari `test.csv`. AFTER pilihan model dan ambang keyakinan dikunci, THE pipeline SHALL melatih ulang baseline, Konfigurasi A terbaik, dan Konfigurasi B terbaik pada seluruh `train.csv`, lalu mengevaluasi dan melaporkan ketiga konfigurasi tersebut pada `test.csv` lengkap dengan `accuracy`, `precision` (per kelas dan macro), `recall` (per kelas dan macro), `macro-F1`, `F1` per kelas, `confusion_matrix` 7 × 7, dan jumlah data per kelas.
- **7.4** THE laporan evaluasi (`docs/testing/question-classification.md`) dan `README.md` SHALL menjelaskan hasil pemeriksaan keseimbangan kelas dataset (rasio kategori terbanyak terhadap tersedikit `1,47:1` pada dataset keseluruhan, beserta distribusi pada `train.csv`) dan menyimpulkan secara objektif apakah `class_weight="balanced"` membantu atau tidak menurut skor CV di `train.csv`.
- **7.5** THE laporan evaluasi dan `README.md` SHALL menyatakan keterbatasan secara eksplisit: data uji hanya terdiri atas `48` baris / `15` grup parafrasa, dan seluruh data adalah data buatan tim (`simulated_only`: 222 `team_authored` + 26 `interview_informed`, `real_anonymized = 0`), bukan rekaman percakapan calon penghuni asli.
- **7.6** WHEN pipeline menyimpan artefak hasil pelatihan ke `ml/artifacts/`, THE pipeline SHALL menyimpan hanya artefak model terpilih (`question-classifier.joblib` dan `question-classifier-meta.json`), bukan model konfigurasi lain yang tidak terpilih, dan `POST /classify` SHALL memuat hanya artefak model terpilih tersebut.
- **7.7** WHEN pipeline selesai mengunci model terpilih, THE pipeline SHALL menghitung *learning curve* berupa rata-rata dan simpangan baku `macro-F1` hasil `StratifiedGroupKFold` di `train.csv` ketika model terpilih dilatih pada `25%`, `50%`, `75%`, dan `100%` grup latih dengan seed tetap (`seed = 42`, `[turunan QC3]`), menyimpannya ke `ml/artifacts/classification-eval.json`, dan laporan evaluasi serta `README.md` SHALL menyimpulkan dari angka nyata tersebut apakah kurva masih naik (penambahan data berpotensi membantu) atau sudah mendatar.
- **7.8** IF suatu fraksi *learning curve* (`25%`) pada dataset uji sintetis yang sangat kecil tidak cukup untuk menyediakan minimal 1 grup per kelas pada salah satu fold, THEN THE pipeline SHALL tetap menjamin minimal 1 grup per kategori pada subset latih fold atau menolak dengan pesan kesalahan yang jelas (bukan menghasilkan error tak tertangani atau skor semu).

## Kasus gagal

| Kategori | Kriteria |
| --- | --- |
| Input salah | 5.2 (body bukan JSON, non-JSON Content-Type, atau kosong -> 400 `BAD_REQUEST`), 5.3 (`text` kosong/spasi saja, bukan string, >500 karakter Unicode, atau field asing -> 422 `VALIDATION_ERROR`). |
| Akses tanpa izin / privasi | 5.7 (isi pertanyaan tidak masuk log atau body error), 6.2 dan 6.3 (tidak ada header token bersama, tidak ada akses Firestore/Storage, tidak ada rahasia atau data platform terlarang). |
| Data kosong / belum final / kebocoran | 1.1–1.3 (`split_status` masih `preliminary_unreviewed`, `ready_for_spec_10` bukan `true`, masih ada baris `pending`, `split-summary.json` hilang/rusak, atau kebocoran `paraphrase_group`/teks -> pipeline keluar non-nol tanpa menimpa artefak/laporan), 2.2 & 7.3 (perubahan `test.csv` tidak memengaruhi pilihan CV, ambang, atau bobot model), 3.3 (metrik tidak terdefinisi dicatat alasannya), 4.3 (teks tanpa fitur dikenal atau skor di bawah ambang -> `intent: "unknown"`, `is_confident: false`), 7.8 (subset *learning curve* kecil tetap menjaga minimal 1 grup per kelas). |
| Layanan / artefak gagal | 5.4 (artefak model belum ada atau rusak -> `GET /health` tetap 200, `POST /classify` menjawab 503 `SERVICE_UNAVAILABLE`), 5.5 (inferensi melewati batas waktu -> 504 `UPSTREAM_TIMEOUT`), 6.2 (berjalan tanpa Gemini atau layanan luar). |

## Keterlacakan

| Requirement | Rujukan `docs/project-plan.md` | Sumber / spec lain |
| --- | --- | --- |
| 1 | B baris 60; E baris 110; F baris 130 | `CLAUDE.md` bagian 9, 12; `chatbot-question-dataset` R4, R5, task 8 |
| 2 | B baris 60; D baris 99; E baris 110; F baris 130 | `CLAUDE.md` bagian 5, 9, 10; `docs/keputusan.md` (1 Des 2026); `project-foundation` 20.5 |
| 3 | B baris 60; D baris 99; F baris 130 | `CLAUDE.md` bagian 9, 12; `chatbot-question-dataset` R3.5; keputusan pemilik repo 1 Des 2026 |
| 4 | B baris 51 | `docs/api-contract.md` 4.3; `model-service-chatbot` (spec 11); keputusan pemilik repo 1 Des 2026 (`QC1`–`QC2`) |
| 5 | B baris 52; D baris 89 | `docs/api-contract.md` 1.3, 4.3, 4.5; `project-foundation` 2.11, 4.4–4.5, 19.1–19.7, 20.5 (`QC4`–`QC5`) |
| 6 | — (dependensi dan batas layanan) | `CLAUDE.md` bagian 4, 11; `docs/keputusan.md` T55 & 1 Des 2026; `project-foundation` 1.9, 1.11, 14.11, 19.7, 21.4 |
| 7 | B baris 60; D baris 99; E baris 110; F baris 130 | Keputusan pemilik repo 1 Desember 2026 (perbandingan A/B/baseline, CV tuning, keseimbangan kelas, artefak tunggal, *learning curve* `QC3`, `README.md`) |

## Jawaban pemilik repo (1 Desember 2026)

1. **Paket Python baru (R6.1):** `scikit-learn` beserta seluruh dependensi transitifnya disetujui. Versi PyPI diperiksa ulang pada 1 Desember 2026 untuk Python 3.12 (`scikit-learn==1.9.1`, `numpy==2.5.5`, `scipy==1.18.1`, `joblib==1.6.0`, `cloudpickle==3.1.3`, `narwhals==2.30.0`, `threadpoolctl==3.8.0`), seluruhnya dipin `==` di `ml/requirements.txt` dan diverifikasi lulus `pip check`.
2. **Ambang keyakinan (R4.2):** ambang awal `0,45`, diverifikasi atau disetel hanya melalui `StratifiedGroupKFold` per `paraphrase_group` di `train.csv`, tanpa aturan margin tambahan.
3. **Nama modul & lokasi keluaran (R2.4, R3.1):** `pipelines.question_classification`; keluaran di `ml/artifacts/classification-eval.json` dan ringkasan di `docs/testing/question-classification.md` (ditambah bagian "Model klasifikasi pertanyaan" di `README.md` root).
4. **Status dataset spec 8 (R1.1):** dataset sudah final (`final_reviewed`, `ready_for_spec_10: true`), sehingga pelatihan resmi langsung dijalankan sesudah pipeline dan seluruh test lulus.
5–6. **Cara klasifikasi, pemisahan endpoint, dan target metrik (R2.1, R3.1, R5.1):** penahanan "menunggu Andi" dicabut karena repo ini proyek pribadi; memakai model klasifikasi teks ringan terlatih dengan endpoint `POST /classify` terpisah dari `POST /chat`, tanpa target minimum `macro-F1` (semua hasil dilaporkan apa adanya).

## Pertanyaan terbuka (opsional, tidak memblokir spec 10)

- **UMKM / pengelola (melanjutkan spec 8):** bila di masa depan UMKM mengizinkan contoh pertanyaan WhatsApp nyata yang teranonimkan di `data/clean/chatbot-questions/`, pipeline spec 8 dan spec 10 dapat dijalankan ulang untuk mengevaluasi pengaruhnya pada data nyata.
