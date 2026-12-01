# Tasks — question-classification

> **Status:** disetujui pemilik repo sekaligus (1 Desember 2026) bersama `requirements.md` dan `design.md`.
>
> **Aturan eksekusi:** setiap task diselesaikan berurutan, diverifikasi dengan log di `F:\kost-scratch\`, tanpa deploy `kost-ml` dan tanpa perintah ke proyek Google Cloud (Tahap B tetap terkunci sampai spec 11).

- [x] **Task 1 — Pembaruan spec, keputusan, dan klarifikasi kontrak API**
  - Perbarui `.kiro/specs/question-classification/requirements.md` (pencabutan penahanan menunggu Andi, Jawaban 1–6, tabel PyPI 1 Desember 2026, dan Requirement 7 EARS), tulis `design.md` dan `tasks.md`.
  - Perbarui `docs/keputusan.md` (pencabutan penahanan menunggu Andi dan keputusan pemilik repo 1 Desember 2026 untuk Spec 10 + `QC1`–`QC5`) serta klarifikasi baris `400 BAD_REQUEST` pada tabel error 4.3 `docs/api-contract.md`.
  - *Rujukan:* Requirements 1–7.

- [x] **Task 2 — Pemasangan dan peminan dependensi `scikit-learn` (PyPI 1 Desember 2026)**
  - Tambahkan 7 paket terpin persis `==` (`scikit-learn==1.9.1`, `numpy==2.5.5`, `scipy==1.18.1`, `joblib==1.6.0`, `cloudpickle==3.1.3`, `narwhals==2.30.0`, `threadpoolctl==3.8.0`) ke `ml/requirements.txt` dengan catatan tanggal pemeriksaan PyPI (1 Desember 2026).
  - Pasang ke `ml/.venv`, jalankan `pip check` (lulus 0 error).
  - Perbarui `ml/tests/test_requirements.py` (mengizinkan `scikit-learn`, tetap melarang paket yang belum disetujui, memverifikasi 7 paket terpin `==`) dan tambahkan `ml/artifacts/*.json text eol=lf` di `.gitattributes`.
  - Jalankan `pytest` dengan log di scratchpad.
  - *Rujukan:* Requirement 6.1, 6.3.

- [x] **Task 3 — Modul normalisasi teks bersama dan gerbang finalitas dataset**
  - Buat `ml/app/services/text_normalization.py` (`INTENTS`, `UNKNOWN_INTENT`, `normalize_question_text`).
  - Buat paket `ml/pipelines/question_classification/` (`__init__.py`, `gate.py`) yang memverifikasi seluruh syarat R1.1–R1.3 terhadap `split-summary.json`, `train.csv`, dan `test.csv` tanpa flag bypass.
  - Tambah test gerbang dataset di `ml/tests/test_question_classification.py` (menolak `preliminary_unreviewed`, `ready_for_spec_10=false`, baris `pending`, `reviewed_by` kosong, intent `unknown`, kebocoran grup/teks, `split-summary.json` rusak/hilang tanpa menulis artefak).
  - Jalankan `pytest` dengan log di scratchpad.
  - *Rujukan:* Requirement 1.1–1.4, 2.3, 6.2–6.3.

- [x] **Task 4 — Pipeline pelatihan, perbandingan A/B/baseline, CV, ambang, *learning curve*, dan CLI**
  - Implementasikan `ml/pipelines/question_classification/training.py` dan `__main__.py` (`python -m pipelines.question_classification`):
    - Perbandingan Konfigurasi A (`word` 1–2 + `LogisticRegression`), Konfigurasi B (`char_wb` 2–5 + `LogisticRegression`), dan baseline `DummyClassifier(most_frequent)` pada preprocessing sama.
    - Penyetelan hyperparameter (`C`, `class_weight` `None`/`"balanced"`) murni lewat `StratifiedGroupKFold` di `train.csv` dengan rata-rata & simpangan baku `macro-F1` setiap kandidat, serta analisis keseimbangan kelas.
    - Pemilihan model terbaik murni dari CV `train.csv` (bukan `test.csv`), verifikasi/penyetelan ambang keyakinan (awal `0,45`, tanpa margin) pada OOF CV `train.csv` (`QC1`), dan *learning curve* (`25%`, `50%`, `75%`, `100%` grup latih, seed `42`, `QC3`).
    - Evaluasi pasca-kunci pada `test.csv` untuk ketiga konfigurasi (`accuracy`, `precision`, `recall`, `macro-F1`, per kelas + `undefined_reason`, `confusion_matrix` 7×7, support/grup, dan ringkasan ambang), penyimpanan hanya artefak model terpilih (`question-classifier.joblib`, `question-classifier-meta.json`) dan `classification-eval.json`.
  - Tambah unit test di `ml/tests/test_question_classification.py` (mode uji di `tmp_path`, determinisme 2x run, anti-kebocoran `test.csv`, ambang keyakinan, fitur kosong, keseimbangan kelas, artefak tunggal, tanpa metrik clustering).
  - Jalankan `pytest` dengan log di scratchpad.
  - *Rujukan:* Requirement 2.1–2.6, 3.1–3.5, 4.1–4.4, 6.2–6.3, 7.1–7.8.

- [x] **Task 5 — Layanan inferensi, endpoint `POST /classify`, dan ekspor `docs/openapi.json`**
  - Buat `ml/app/services/classifier.py`, `ml/app/schemas/error.py`, `ml/app/schemas/classify.py`, dan `ml/app/routers/classify.py`; sambungkan di `ml/app/application.py` (`QC2`, `QC4`, `QC5`).
  - Ekspor ulang `docs/openapi.json` dengan `python -m app.export_openapi`.
  - Perbarui `ml/tests/test_errors.py` (`("POST", "/classify")` -> `("GET", "/classify")`, menjaga nama test `test_unknown_paths_and_methods_give_404` tetap persis).
  - Tambah `ml/tests/test_classify_endpoint.py` (`200` termasuk 500 emoji Unicode, `400`, `422`, `503` saat artefak hilang/rusak sambil `GET /health` tetap `200`, `504` timeout inferensi, `404`, log uvicorn bebas teks pertanyaan, dan luring 100%).
  - Jalankan `pytest` penuh dan `npm test` di `web` dengan log di scratchpad; commit kode implementasi.
  - *Rujukan:* Requirement 4.1–4.5, 5.1–5.8, 6.2–6.3.

- [ ] **Task 6 — Eksekusi pipeline resmi sekali dan verifikasi artefak**
  - Jalankan `ml\.venv\Scripts\python -m pipelines.question_classification` sekali terhadap `data/simulated/chatbot-questions/` dengan log tersimpan di scratchpad.
  - Verifikasi `ml/artifacts/` hanya menyimpan satu model terpilih (`question-classifier.joblib`), `question-classifier-meta.json`, dan `classification-eval.json`.
  - Jalankan `pytest -v` penuh di `ml/` (termasuk verifikasi `POST /classify` memakai artefak resmi dan seluruh penjaga) serta `npm test` di `web/` (`repo-secrets.test.ts`, `evidence-map.test.ts`, `cross-service.test.ts`), dengan log di scratchpad.
  - *Rujukan:* Requirement 1.1, 2.4–2.6, 3.1–3.5, 5.1, 6.3, 7.1–7.7.

- [ ] **Task 7 — Laporan evaluasi, `README.md`, `docs/STATUS.md`, dan push**
  - Tulis `docs/testing/question-classification.md` lengkap berdasarkan angka nyata dari `ml/artifacts/classification-eval.json` dan log run di scratchpad.
  - Tambahkan bagian **"Model klasifikasi pertanyaan"** di `README.md` root (masalah, sumber data `simulated_only`, preprocessing, tabel perbandingan CV & test, alasan pemilihan, keseimbangan kelas & `class_weight`, *learning curve*, keterbatasan, dan perintah jalankan ulang — seluruh angka persis dari `ml/artifacts/classification-eval.json`).
  - Perbarui `docs/STATUS.md` (`<= 80` baris) dan centang seluruh task di `tasks.md`.
  - Jalankan verifikasi akhir (`pytest`, `npm test` di `web`, pemindaian kebocoran, `git status`), commit & push ke `origin/main`, lalu berhenti.
  - *Rujukan:* Requirement 3.1–3.4, 6.1, 6.3, 7.2–7.7.
