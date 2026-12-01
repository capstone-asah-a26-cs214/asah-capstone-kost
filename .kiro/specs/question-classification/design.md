# Design — question-classification

> **Status:** disetujui pemilik repo (1 Desember 2026) bersama `requirements.md` dan `tasks.md`.
>
> **Judul bagian** mengikuti konvensi Kiro bahasa Inggris dengan isi bahasa Indonesia (`docs/keputusan.md`).

## Overview

Spec `question-classification` membangun sistem klasifikasi kategori pertanyaan calon penghuni untuk layanan `kost-ml` dalam dua lapisan yang terpisah rapi namun berbagi normalisasi teks yang identik:

1. **Pipeline luring deterministik (`ml/pipelines/question_classification/`)** yang dijalankan dengan satu perintah `python -m pipelines.question_classification` (seed tetap `42`): memverifikasi gerbang finalitas dataset spec 8, membandingkan Konfigurasi A (`word_tfidf_logreg`), Konfigurasi B (`char_wb_tfidf_logreg`), dan baseline (`dummy_most_frequent`) lewat `StratifiedGroupKFold` per `paraphrase_group` di `train.csv` saja, memeriksa dampak `class_weight`, memverifikasi/menyetel ambang keyakinan dari probabilitas OOF `train.csv`, menghitung *learning curve* (`25%`, `50%`, `75%`, `100%` grup latih), lalu setelah pilihan terkunci mengevaluasi seluruh konfigurasi pada `test.csv`, menyimpan **hanya artefak model terpilih** ke `ml/artifacts/`, dan menulis hasil lengkap ke `ml/artifacts/classification-eval.json`.
2. **Layanan inferensi & endpoint `POST /classify` (`ml/app/`)** yang memuat artefak terpilih hanya dari disk lokal (`ml/artifacts/`), menerapkan normalisasi teks yang sama persis (`app/services/text_normalization.py`), menangani ambang keyakinan & masukan tanpa fitur dikenal (`intent: "unknown"`, `is_confident: false`), menjaga `GET /health` tetap `200` dan `POST /classify` menjawab `503 SERVICE_UNAVAILABLE` saat artefak belum tersedia/rusak, memberi batas waktu inferensi (`504 UPSTREAM_TIMEOUT`), tidak pernah mencatat teks pertanyaan ke log/error, dan mengekspor ulang `docs/openapi.json`.

Seluruh implementasi berjalan 100% luring tanpa Gemini, tanpa Firestore/Storage, tanpa kredensial Google, dan tanpa deploy `kost-ml` (Tahap B `gcp-deployment` tetap terkunci sampai spec 11).

## Architecture

### Alir Pipeline Pelatihan & Evaluasi (Anti-Kebocoran)

```mermaid
flowchart TD
    D["data/simulated/chatbot-questions<br/>(split-summary.json, train.csv, test.csv)"] --> G["gate.py: Verifikasi final_reviewed,<br/>ready_for_spec_10, 100% reviewed, 0 kebocoran"]
    G -- Gagal --> E["Keluar kode 1, tanpa ubah ml/artifacts/"]
    G -- Lulus --> N["Normalisasi teks bersama<br/>app.services.text_normalization"]
    N --> T["HANYA train.csv (200 baris / 61 grup)"]
    T --> CV["StratifiedGroupKFold (5 fold, seed=42)<br/>Baseline + Grid A (word 1-2) + Grid B (char_wb 2-5)"]
    CV --> SEL["Kunci model terbaik + analisis class_weight<br/>(murni dari CV macro-F1 di train.csv)"]
    SEL --> THR["Verifikasi / setel ambang keyakinan<br/>dari OOF CV train.csv (awal 0,45, tanpa margin)"]
    SEL --> LC["Learning curve 25%, 50%, 75%, 100% grup latih<br/>pada 5 fold StratifiedGroupKFold yang sama"]
    THR --> LOCK["Kunci pilihan & fit final pada 100% train.csv<br/>(Baseline, A terbaik, B terbaik)"]
    LOCK --> TEST["Buka & evaluasi pada test.csv (48 baris / 15 grup)"]
    TEST --> ART["Simpan HANYA artefak terpilih:<br/>question-classifier.joblib + question-classifier-meta.json<br/>+ classification-eval.json"]
```

### Alir Runtime `POST /classify`

```mermaid
flowchart LR
    REQ["POST /classify<br/>{ text }"] --> VAL["Pydantic ClassifyRequest<br/>400 BAD_REQUEST / 422 VALIDATION_ERROR"]
    VAL --> RDY["Cek app.state.classifier"]
    RDY -- Belum ada / rusak --> S503["503 SERVICE_UNAVAILABLE"]
    RDY -- Siap --> TO["Batas waktu inferensi internal<br/>(504 UPSTREAM_TIMEOUT bila lewat)"]
    TO --> NORM["normalize_question_text(text)"]
    NORM --> VEC["vectorizer.transform([norm])"]
    VEC -- nnz == 0 --> UNK0["200: intent=unknown,<br/>confidence=0.0, is_confident=false,<br/>alternatives=[]"]
    VEC -- nnz > 0 --> PROB["clf.predict_proba -> urut descending"]
    PROB -- "top >= threshold" --> OK["200: intent=top, is_confident=true,<br/>alternatives=ranked[1:4]"]
    PROB -- "top < threshold" --> UNKL["200: intent=unknown, is_confident=false,<br/>confidence=top, alternatives=ranked[:3]"]
```

## Components and Interfaces

| Modul | Peran | Ketergantungan utama |
| --- | --- | --- |
| `ml/app/services/text_normalization.py` | Fungsi murni `normalize_question_text(text)` + konstanta `INTENTS` (7 kategori resmi) dan `UNKNOWN_INTENT = "unknown"`. | Pustaka standar (`re`, `unicodedata`). |
| `ml/app/services/classifier.py` | Protocol `QuestionClassifier`, `ClassificationResult`, `ArtifactQuestionClassifier`, `UnavailableQuestionClassifier`, exception `ClassifierUnavailableError` & `ClassifierTimeoutError`. | `joblib`, `json`, `text_normalization`. |
| `ml/app/schemas/error.py` | Skema OpenAPI `ErrorDetail`, `ErrorObject`, `ErrorBody` sesuai `docs/api-contract.md` 1.3. | `ContractModel` (`pydantic`). |
| `ml/app/schemas/classify.py` | `ClassifyRequest` (`text` strip, `1..500` code point Unicode, `extra="forbid"`), `ClassifyAlternative`, `ClassifierInfo`, `ClassifyResponse`. | `ContractModel`, `text_normalization`. |
| `ml/app/routers/classify.py` | Route `POST /classify` (`operation_id="classify_question"`, `summary="Classify question"`, `Cache-Control: no-store`), batas waktu inferensi via `anyio.fail_after` + `anyio.to_thread.run_sync`. | `fastapi`, `anyio`, `classifier`, `errors`, `log`. |
| `ml/app/application.py` | Memuat `ArtifactQuestionClassifier.from_dir(...)` secara aman (tidak gagal saat artefak absen), mendaftarkan `classify.router`, dan membersihkan `HTTPValidationError`/`ValidationError` dari skema OpenAPI. | `fastapi`, `routers.classify`, `services.classifier`. |
| `ml/pipelines/question_classification/gate.py` | Gerbang validasi finalitas dataset spec 8 (`load_and_verify_split`, `VerifiedSplit`, `DatasetGateError`). | `pipelines.chatbot_dataset.validate` & `schema`. |
| `ml/pipelines/question_classification/training.py` | Eksperimen A/B/baseline, `StratifiedGroupKFold`, analisis keseimbangan kelas, verifikasi ambang OOF (`QC1`), *learning curve* (`QC3`), evaluasi `test.csv`, serialisasi artefak tunggal & `classification-eval.json`. | `scikit-learn`, `numpy`, `joblib`, `text_normalization`, `gate`. |
| `ml/pipelines/question_classification/__main__.py` | CLI satu perintah `python -m pipelines.question_classification` (`--data-dir`, `--artifacts-dir`, `--seed`). | `gate`, `training`. |

### Kompatibilitas Container Docker (`ml/Dockerfile`)

`ml/Dockerfile` menyalin `COPY app ./app`, `COPY artifacts ./artifacts`, dan `COPY requirements.txt ./` (tidak menyalin `pipelines/`). Karena itu:
- `normalize_question_text` berada di `ml/app/services/text_normalization.py` (ikut tersalin ke image).
- `ml/artifacts/question-classifier.joblib` hanya menyimpan objek `sklearn.pipeline.Pipeline([("tfidf", TfidfVectorizer(...)), ("clf", LogisticRegression(...))])` bawaan `scikit-learn`, tanpa objek/fungsi kustom dari modul `pipelines.*`.

## Data Models & Artifact Format

### 1. Artefak di `ml/artifacts/` (hanya model terpilih)

1. **`ml/artifacts/question-classifier.joblib`**: satu objek `sklearn.pipeline.Pipeline` terlatih pada 100% `train.csv` untuk konfigurasi terbaik berdasarkan CV. Tidak ada `.joblib` milik konfigurasi lain di `ml/artifacts/`.
2. **`ml/artifacts/question-classifier-meta.json`** (UTF-8, LF, kunci terurut):
   - `schema_version`: `1`
   - `model_version`: string (`qc-v1-<config_name>-seed42`)
   - `classifier_kind`: `"trained"`
   - `selected_config`: `"word_tfidf_logreg"` atau `"char_wb_tfidf_logreg"`
   - `selected_params`: `{ "C": ..., "class_weight": ..., "analyzer": ..., "ngram_range": [...], "sublinear_tf": true, "min_df": 1 }`
   - `threshold`: float dalam `(0, 1)` (hasil verifikasi/penyetelan OOF CV `train.csv`)
   - `intents`: daftar 7 kategori resmi dalam urutan tetap
   - `preprocessing`: deskripsi langkah `normalize_question_text`
   - `seed`: `42`
   - `dataset`: `{ "dataset_kind": ..., "split_status": ..., "train_rows": ..., "train_groups": ..., "test_rows": ..., "test_groups": ... }`
   - `package_versions`: `{ "python": ..., "scikit-learn": ..., "numpy": ..., "scipy": ..., "joblib": ..., "cloudpickle": ..., "narwhals": ..., "threadpoolctl": ... }`
3. **`ml/artifacts/classification-eval.json`** (UTF-8, LF, kunci terurut):
   - `schema_version`, `seed`, `classifier_version`, `package_versions`, `pypi_checked_date` (`"2026-12-01"`)
   - `dataset`: gerbang finalitas, `dataset_kind`, `split_status`, total & per-intent support/group pada `train` dan `test`, `by_source_type`
   - `class_balance`: rasio maks/min keseluruhan (`1.47`) dan `train.csv`, distribusi per kelas, serta ringkasan empiris CV `class_weight=None` vs `"balanced"` untuk A dan B
   - `preprocessing`: spesifikasi lengkap
   - `cv_setup`: `{ "splitter": "StratifiedGroupKFold", "n_splits": 5, "group_column": "paraphrase_group", "seed": 42 }`
   - `cv_candidates`: daftar lengkap seluruh kandidat (baseline + 10 kandidat A + 10 kandidat B) dengan `cv_macro_f1_mean`, `cv_macro_f1_std`, dan `cv_fold_scores`
   - `selection`: `selected_config`, `selected_params`, `selection_basis` (murni CV `train.csv`), perbandingan A terbaik vs B terbaik vs baseline di CV
   - `threshold_calibration`: `initial_threshold` (`0.45`), `selected_threshold`, `rule`, `oof_raw_accuracy`, `oof_raw_macro_f1`, dan tabel seluruh kandidat ambang `[0.30..0.60]` pada OOF `train.csv`
   - `learning_curve`: daftar 4 titik (`0.25`, `0.50`, `0.75`, `1.00`) dengan rata-rata jumlah grup latih, rata-rata jumlah baris latih, `cv_macro_f1_mean`, `cv_macro_f1_std`, `cv_fold_scores`, serta `trend` (`"still_rising"` / `"plateauing"`) dan penjelasannya
   - `test_evaluation`: evaluasi terkunci pada `test.csv` untuk `dummy_most_frequent`, `word_tfidf_logreg`, dan `char_wb_tfidf_logreg` — masing-masing memuat `accuracy`, `macro_precision`, `macro_recall`, `macro_f1`, `per_class` (`precision`, `recall`, `f1`, `support`, `undefined_reason`), `confusion_matrix` (`labels` + matriks 7×7); ditambah `selected_model_threshold_summary` (`threshold`, `confident_count`, `low_confidence_count`, `coverage`, `confident_accuracy`, `effective_accuracy_with_threshold`)
   - `limitations`: daftar keterbatasan eksplisit (`48` baris / `15` grup uji, `simulated_only`, bukan chat calon penghuni asli, tanpa metrik clustering).

### 2. Skema HTTP `POST /classify`

Sesuai `docs/api-contract.md` bagian 4.3:
- **Request:** `{ "text": "..." }` — `text` string wajib, spasi tepi dibuang, panjang `1..500` code point Unicode, `extra="forbid"`.
- **Response `200` (`Cache-Control: no-store`, `Content-Type: application/json; charset=utf-8`):**
  ```json
  {
    "intent": "price",
    "confidence": 0.812345,
    "is_confident": true,
    "alternatives": [
      { "intent": "facilities", "confidence": 0.061234 }
    ],
    "classifier": {
      "kind": "trained",
      "version": "qc-v1-..."
    }
  }
  ```

## Error Handling & Fallback

| Kondisi | HTTP | Kode error kontrak | Perilaku |
| --- | --- | --- | --- |
| Body kosong, JSON rusak, bukan UTF-8, atau bukan `application/json` | `400` | `BAD_REQUEST` | Ditangani handler terpusat `app/errors.py`; log `Request rejected (BAD_REQUEST).` tanpa teks. |
| `text` hilang/bukan string/kosong setelah strip/>500 karakter Unicode, atau field asing | `422` | `VALIDATION_ERROR` | Ditangani `app/errors.py` dengan `details` per kolom; log `Request rejected (VALIDATION_ERROR).` tanpa teks. |
| Metode selain `POST` di `/classify` (mis. `GET /classify`) | `404` | `NOT_FOUND` | Ditangani `app/errors.py` (kontrak tanpa 405). |
| Artefak tidak ada, tidak lengkap, rusak saat dimuat, atau versi paket runtime (`scikit-learn`, `numpy`, `scipy`, `joblib`) tidak cocok dengan `package_versions` di `question-classifier-meta.json` | `503` | `SERVICE_UNAVAILABLE` | `kost-ml` tetap hidup, `GET /health` tetap `200`; `joblib.load` tidak dipanggil saat versi tidak cocok (alasan internal `"version_mismatch"` tidak ditulis ke body respons); `POST /classify` membalas pesan umum bahasa Indonesia dan mencatat `Classify rejected (SERVICE_UNAVAILABLE).`. |
| Inferensi melewati batas waktu internal (`5,0` detik) | `504` | `UPSTREAM_TIMEOUT` | `POST /classify` membalas pesan bahasa Indonesia dan mencatat `Classify failed (UPSTREAM_TIMEOUT).`. |
| Kesalahan tak terduga lain | `500` | `INTERNAL_ERROR` | Ditangani middleware `ErrorBoundary`; tanpa traceback dan tanpa teks pertanyaan. |

## Design Decisions

Rincian **[turunan]** yang disetujui pemilik repo (1 Desember 2026):

- **`QC1` (Verifikasi/penyetelan ambang keyakinan dari OOF CV `train.csv`):** mengevaluasi grid `[0.30, 0.35, 0.40, 0.45, 0.50, 0.55, 0.60]` pada probabilitas OOF `StratifiedGroupKFold` di `train.csv` tanpa aturan margin tambahan. Ambang awal `0.45` dipertahankan bila menghasilkan `coverage >= 0.70` dan `confident_accuracy >= oof_raw_accuracy`; jika `coverage < 0.70`, memilih kandidat yang memaksimalkan `confident_accuracy` dengan `coverage >= 0.70` (tie-breaker: paling dekat ke `0.45`, lalu ambang lebih tinggi); jika seluruh kandidat memiliki `coverage < 0.70`, memilih kandidat dengan `coverage` tertinggi (tie-breaker: paling dekat ke `0.45`).
- **`QC2` (Bentuk `alternatives` dan masukan tanpa fitur dikenal):** bila setelah `normalize_question_text` vektor TF-IDF berjumlah fitur non-nol `== 0`, hasil langsung `intent = "unknown"`, `confidence = 0.0`, `is_confident = False`, `alternatives = []`. Bila `nnz > 0` dan `top >= threshold`, `alternatives` memuat 3 kandidat berikutnya (`ranked[1:4]`). Bila `nnz > 0` dan `top < threshold`, `intent = "unknown"`, `confidence = top`, `is_confident = False`, dan `alternatives` memuat 3 kandidat teratas (`ranked[:3]`).
- **`QC3` (Perhitungan *learning curve* 25/50/75/100% grup latih):** dijalankan pada 5 fold `StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=42)` yang sama di `train.csv`. Di tiap fold, bagian validasi tetap 100% utuh, sedangkan bagian latih fold diambil sub-sampel terstratifikasi per `intent` sebesar `max(1, round(n_class_groups * fraction))` grup dengan RNG deterministik `seed + fold_idx * 1009 + int(fraction * 100)`, sehingga semua 7 kelas selalu ada dan titik `100%` identik persis dengan skor CV model terpilih.
- **`QC4` (Batas waktu inferensi internal & format `classifier.version`):** konstanta `DEFAULT_CLASSIFY_TIMEOUT_SECONDS = 5.0` di `app/services/classifier.py` (tidak menambah env baru agar `ml/tests/test_env_example.py` tetap sinkron dengan `CLAUDE.md` bagian 11), dapat di-override lewat `create_app(..., classify_timeout_seconds=...)` untuk uji 504; `classifier.version` berpola `qc-v1-<selected_config>-seed<seed>`.
- **`QC5` (Batas statis `test_boundaries.py`, kebersihan OpenAPI, & penyimpangan terkelola dari R2.3):** seluruh kode baru di `ml/app/` dan `ml/pipelines/` tidak memakai string literal non-docstring yang memuat kata terlarang di `TOKEN_WORDS` (`test_boundaries.py`) serta tidak memakai kata `price`/`harga`/`predict`/`prediksi` di `path`, `operationId`, `summary`, atau `tags` OpenAPI (`test_openapi.py`). `create_app` menimpa skema respons error `POST /classify` dengan `ErrorBody` dan menghapus `HTTPValidationError`/`ValidationError` yang tidak dirujuk dari `components.schemas`.
  - **Penyimpangan dari rumusan literal R2.3:** R2.3 menyebut fungsi preprocessing *"dibungkus bersama model di dalam artefak tersimpan"*, sedangkan implementasi ini menjalankan `normalize_question_text` sebagai fungsi bersama tanpa state (*stateless*) di `ml/app/services/text_normalization.py` **di luar** `Pipeline` `joblib` (`question-classifier.joblib` hanya menyimpan `TfidfVectorizer(lowercase=False)` dan `LogisticRegression` standar `scikit-learn`). **Alasannya:** (1) `ml/Dockerfile` hanya menyalin `app/` dan `artifacts/` tanpa `pipelines/`, dan menyimpan objek standar `scikit-learn` saja menghindari ketergantungan *unpickle* pada fungsi kustom lintas lingkungan; (2) memanggil `normalize_question_text` secara eksplisit sebelum `vectorizer.transform` memungkinkan deteksi teks kosong dan 0 fitur dikenal (`nnz == 0`) secara deterministik sebelum `predict_proba` (R4.3, `QC2`). **Jaminan kesamaan:** `ml/tests/test_question_classification.py` (`test_training_and_inference_share_identical_text_normalization_function`) memverifikasi bahwa `pipelines.question_classification.training` dan `app.services.classifier` mereferensikan objek fungsi `normalize_question_text` yang persis sama, `TfidfVectorizer.lowercase` pada artefak bernilai `False`, serta prediksi jalur pelatihan dan jalur runtime `ArtifactQuestionClassifier.classify` menghasilkan label teratas dan probabilitas identik pada input mentah yang sama.

## Testing Strategy

1. **Uji dependensi (`ml/tests/test_requirements.py` + `pip check`):** memastikan seluruh 7 paket baru terpin `==`, paket terlarang lain (`google`, `vertexai`, `pandas`, `opentelemetry-sdk`) tetap diblokir, dan `pip check` bersih.
2. **Uji gerbang dataset (`ml/tests/test_question_classification.py`):** menolak `preliminary_unreviewed`, `ready_for_spec_10=false`, baris `pending`, `reviewed_by` kosong, intent `unknown`/kurang, kebocoran grup maupun teks ternormalisasi, `split-summary.json` rusak/hilang tanpa menimpa artefak; memastikan CLI tidak punya opsi bypass.
3. **Uji pipeline, determinisme, & anti-kebocoran (`ml/tests/test_question_classification.py`):** mode uji di `tmp_path` memverifikasi 2x run deterministik, perubahan `test.csv` tidak mengubah hasil CV/pilihan/ambang/*learning curve*/bobot model, hanya 1 file `.joblib` tersimpan, tanpa metrik clustering, dan verifikasi artefak resmi di `ml/artifacts/` setelah pipeline resmi dijalankan.
4. **Uji endpoint `POST /classify` & keamanan log (`ml/tests/test_classify_endpoint.py`):** `200` (termasuk 500 emoji Unicode), `400`, `422`, `503` (artefak hilang & korup, sambil `GET /health` tetap `200`), `504` (timeout inferensi), `404` (`GET /classify`), ambang keyakinan + teks tanpa fitur dikenal, log stdout/stderr (termasuk proses uvicorn sungguhan) bebas teks pertanyaan, dan berjalan 100% luring tanpa kredensial Google.
5. **Uji penjaga repo (`pytest` penuh + `web` `npm test`):** `test_openapi.py`, `test_boundaries.py`, `test_dockerfile.py`, `test_image_secrets.py`, `test_errors.py`, `test_error_logs.py`, `web/tests/repo-secrets.test.ts`, `web/tests/evidence-map.test.ts`, dan `web/tests/cross-service.test.ts`.

## Risks and Limitations

- **Ukuran sampel uji kecil (`48` baris / `15` grup, 6–8 contoh dan 2–3 grup per kategori):** satu grup uji yang salah prediksi dapat menggeser `macro-F1` beberapa poin persentase; semua metrik dilaporkan apa adanya dengan keterbatasan ini.
- **Data simulasi (`simulated_only`):** 222 `team_authored` + 26 `interview_informed` (`real_anonymized = 0`), bukan rekaman percakapan calon penghuni asli, sehingga performa di dunia nyata bisa berbeda ketika pengguna memakai gaya bahasa/typo di luar pola latih.
- **Ketergantungan format artefak pada versi `scikit-learn`:** model disimpan dengan `joblib` di `ml/artifacts/` dan dipin persis `scikit-learn==1.9.1` di `ml/requirements.txt`. Untuk mencegah *unpickle* lintas versi yang tidak kompatibel, `ArtifactQuestionClassifier.from_dir` memeriksa kesesuaian `package_versions` di `question-classifier-meta.json` terhadap versi terpasang `scikit-learn`, `numpy`, `scipy`, dan `joblib` *sebelum* memanggil `joblib.load`; bila berbeda, model tidak dimuat (`UnavailableQuestionClassifier("version_mismatch")`, `POST /classify` -> `503 SERVICE_UNAVAILABLE` dengan pesan umum bahasa Indonesia, `GET /health` tetap `200`). Bila versi paket dinaikkan di masa depan, pipeline wajib dijalankan ulang untuk membuat ulang artefak.
