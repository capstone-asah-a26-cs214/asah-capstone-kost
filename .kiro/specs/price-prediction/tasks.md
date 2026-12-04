# Tasks — price-prediction

> **Status:** Iterasi 1 (Task 0–6), Iterasi 2 (Task 7–11, fitur lokasi, `PP9`–`PP12`), dan **Iterasi 3 (Task 12–15, keluarkan `kontrakan`, `PP13`–`PP14`)** disetujui pemilik repo sekaligus bersama `requirements.md` dan `design.md` pada 2 Desember 2026 (`docs/keputusan.md`).
>
> **Aturan centang:** tidak ada task yang dicentang sebelum implementasi dan test terkait lulus dengan log tersimpan di scratchpad (`F:\kost-scratch\`). Tidak ada endpoint baru, tidak ada perubahan `web/`, dan tidak ada deploy.

- [x] **Task 0 — Pembaruan tata kelola & penjaga git (commit tersendiri sebelum kode)** (R1.3, R1.4)
  - Perbarui `CLAUDE.md` bagian 3, 6 (pencabutan batas "tanpa scraping" khusus dataset Mamikos pada `price-prediction`), dan 10.
  - Perbarui `docs/keputusan.md` (menandai baris 16 November digantikan keputusan 2 Desember 2026, sumber data jujur, risiko ToS diterima pemilik repo, tidak dipublikasikan ulang, `PP1`–`PP8`).
  - Tambahkan pola `data/external/*.csv`, `data/external/**/*.csv`, `kos_surabaya*.csv`, dan `surabaya_kos*.csv` ke `.gitignore`.
  - Tambahkan `test_no_mamikos_csv_data_is_tracked_by_git` dan `test_gitignore_blocks_mamikos_csv_patterns` di `ml/tests/test_boundaries.py`.
  - Jalankan `pytest tests/test_boundaries.py` (log `log-725`) dan commit tersendiri (`3a8ebb3`).

- [x] **Task 1 — Dependensi `pandas` dev-only dan kamus data** (R1.5, R7.3)
  - Tambahkan `pandas==3.1.2`, `python-dateutil==4.0.0`, dan `tzdata==2026.6` hanya di `ml/requirements-dev.txt` (`ml/requirements.txt` tidak berubah).
  - Perbarui `ml/tests/test_requirements.py` (tetap melarang `pandas` di `requirements.txt`, izinkan khusus di `requirements-dev.txt`, pertahankan nama `test_no_forbidden_packages`).
  - Pasang di `ml/.venv`, lulus `pip check` dan test penjaga (`log-726`, `log-727`).
  - Lengkapi `data/data-dictionary.md` dengan bagian dataset harga eksternal (sumber, `scraped_at`, baris/kolom, SHA-256, arti kolom, cara mendapatkan, keterbatasan).

- [x] **Task 2 — Tulis spec `.kiro/specs/price-prediction/`** (R1–R7)
  - Tulis `requirements.md` (EARS + kasus gagal), `design.md` (`PP1`–`PP8`, daftar kolom diizinkan & dilarang), dan `tasks.md`.

- [x] **Task 3 — Implementasi pipeline `ml/pipelines/price_prediction/`** (R1.1–R1.2, R2.1–R2.6, R3.1–R3.4, R4.1–R4.3, R5.1–R5.4, R6.1–R6.5, R7.1–R7.2)
  - Buat modul `schema.py`, `data.py`, `models.py`, `training.py`, `__main__.py`, dan `__init__.py`.
  - Pastikan path hanya dari `--data` atau `PRICE_DATA_PATH` tanpa default ke repo, allowlist 82 fitur + denylist keras, `group_id` 4 desimal + `subdistrict`, split 80/20 (`seed=42`), `GroupKFold(5)` di data latih saja, 4 keluarga model × (`raw`, `log`), metrik skala rupiah, galat per rentang harga & `subdistrict`, `permutation_importance`, serta penulisan `price-model.joblib`, `price-model-meta.json`, dan `price-eval.json`.

- [x] **Task 4 — Suite `pytest` sintetis** (R1.2, R1.5, R2.5–R2.6, R3.2–R3.4, R4.3, R7.1–R7.2, R7.4)
  - Tulis `ml/tests/test_price_prediction.py` memakai data sintetis kecil di `tmp_path` (gerbang kolom terlarang, determinisme dua kali run, 0 kebocoran `group_id`, data uji tidak dipakai memilih model, pesan jelas saat `--data` tidak ada, penyaringan baris, pemuatan artefak).
  - Jalankan `pytest -v` penuh di `ml/` dengan log di scratchpad (`log-728`: `230 passed`).

- [x] **Task 5 — Eksekusi pipeline resmi sekali** (R1.1, R2.5, R5.1–R5.4, R6.1–R6.5, R7.1–R7.2)
  - Jalankan `python -m pipelines.price_prediction --data F:\kost-scratch\data\mamikos\kos_surabaya_clean.csv` satu kali dengan log di scratchpad (`log-729`: `EXIT=0`, `218,74 dtk`).
  - Verifikasi `ml/artifacts/price-model.joblib`, `price-model-meta.json`, dan `price-eval.json` terbentuk bersih (tanpa data mentah, sampel baris, URL, judul iklan, atau path lokal absolut).

- [x] **Task 6 — Dokumentasi hasil nyata, verifikasi akhir, commit, dan push** (R1.4–R1.5, R6.2, R6.5, R7.5)
  - Catat hasil lengkap dari `price-eval.json` di `docs/testing/price-prediction.md`.
  - Tambahkan bagian `"Prediksi harga"` di `README.md` (masalah bisnis, sumber jujur, preprocessing, tabel perbandingan CV & uji, alasan pemilihan, keterbatasan; angka hanya dari `price-eval.json`).
  - Perbarui `docs/STATUS.md` (`<= 80` baris, hanya bagian yang berubah) dan centang seluruh task selesai.
  - Jalankan `pytest -v` penuh di `ml/`, `npm test` di `web/` (cek `evidence-map.test.ts` & penjaga lintas layanan), pastikan `git status` bebas berkas CSV Mamikos dan tanpa kebocoran data sensitif, commit, push, dan laporkan tabel hasil.

### Iterasi 2 — Penambahan Fitur Lokasi (Keputusan 2 Desember 2026, `PP9`–`PP12`)

- [x] **Task 7 — Arsipkan pembanding v1 dan perbarui spec, keputusan, serta kamus data** (R1.5, R4.1, R8.1–R8.6)
  - Salin `ml/artifacts/price-eval.json` → `price-eval-v1.json` dan `price-model-meta.json` → `price-model-meta-v1.json` apa adanya (verifikasi SHA-256 identik).
  - Perbarui `.kiro/specs/price-prediction/{requirements.md, design.md, tasks.md}` (termasuk aturan pemilihan `CV R² v2 > 0,7152` sebelum run, `PP9`–`PP12`), `docs/keputusan.md`, dan `data/data-dictionary.md`.

- [x] **Task 8 — Implementasi `LocationFeatureTransformer`, grid HGB v2, dan gerbang v2 vs v1** (R4.1, R8.2–R8.6)
  - Buat `ml/pipelines/price_prediction/location.py` (`haversine_km` + `LocationFeatureTransformer` agregat grid 2D `0,0025°` bebas koordinat iklan individual & `group_id`).
  - Perbarui `schema.py` (`latitude`, `longitude` masuk allowlist `CORE_NUMERIC_FEATURES`; `FORBIDDEN_COLUMNS` & `FORBIDDEN_PREFIXES` tidak berubah), `models.py` (bungkus `LocationFeatureTransformer` di dalam `Pipeline` + grid HGB 24 kombinasi), `training.py` (gerbang `CV R² v2 > CV R² v1`, 2 lapis *permutation importance*, penulisan artefak bersyarat), dan `__main__.py` (`--baseline-eval`).

- [x] **Task 9 — Perluas `pytest` sintetis anti-kebocoran fitur lokasi dan jalankan `pytest` penuh** (R8.7)
  - Tambah uji sintetis di `ml/tests/test_price_prediction.py`: centroid & kepadatan hanya dari data fit, pengecualian `group_id` sama pada `fit_transform`, audit 0 koordinat iklan individual / `group_id` di `.joblib`, serta kedua cabang gerbang `v2_replaces_v1` (`True` dan `False`).
  - Jalankan `pytest -v` penuh di `ml/` dengan log di scratchpad.

- [x] **Task 10 — Eksekusi pipeline resmi Iterasi 2 sekali dan audit artefak** (R1.5, R8.2, R8.6)
  - Jalankan `python -m pipelines.price_prediction --data F:\kost-scratch\data\mamikos\kos_surabaya_clean.csv --baseline-eval artifacts\price-eval-v1.json` sekali dengan log di scratchpad (`log-733`: `EXIT=0`, `895,1 dtk`; `CV R² 0,7281 > 0,7152` → v2 menggantikan v1).
  - Verifikasi split 100% identik dengan v1 (`row_counts`, `group_counts`, `train_price_quantiles`) dan artefak commit bebas CSV Mamikos, sampel baris, URL/judul iklan, path lokal, maupun koordinat iklan individual (`LOC_FITTED_ATTRS` hanya 5 atribut agregat, `ARTIFACT_LEAK_HITS=0`).

- [x] **Task 11 — Laporan perbandingan v1 vs v2, verifikasi akhir, commit, dan push** (R8.8)
  - Perbarui `docs/testing/price-prediction.md`, `README.md` (bagian `"Prediksi harga"`), dan `docs/STATUS.md` (`<= 80` baris) dengan tabel v1 vs v2 berdampingan, status `R² > 0,80`, galat per rentang harga, *permutation importance* v2, serta catatan jujur iterasi kedua pada split yang sama.
  - Jalankan `pytest -v` penuh di `ml/` (`log-734`: `234 passed`) dan `npm test` di `web/` (`log-735`: `73/73` berkas, `1.234/1.234` test lulus), pastikan tidak ada kebocoran data sensitif, commit, push, dan laporkan tabel v1 vs v2.

### Iterasi 3 — Cakupan Pasar Kamar Kost Tanpa `kontrakan` (Keputusan 2 Desember 2026, `PP13`–`PP14`)

- [x] **Task 12 — Arsipkan pembanding v2 dan perbarui spec serta keputusan** (R9.1–R9.4)
  - Salin `ml/artifacts/price-eval.json` → `price-eval-v2.json` dan `ml/artifacts/price-model-meta.json` → `price-model-meta-v2.json` apa adanya (verifikasi SHA-256 identik).
  - Perbarui `.kiro/specs/price-prediction/{requirements.md, design.md, tasks.md}` (`PP13`–`PP14`, termasuk alasan gerbang CV v3 vs v2 tidak dipakai karena cakupan data berubah) dan `docs/keputusan.md`.

- [x] **Task 13 — Implementasi filter `kontrakan` sebelum split dan uji gerbang `pytest`** (R9.2–R9.5)
  - Perbarui `schema.py` (wajibkan `property_category` di masukan, tetap di luar allowlist fitur), `data.py` (Tahap 1 buang `property_category = kontrakan` sebelum split + catat `dropped_kontrakan`, `after_scope_filter_rows`, `kontrakan_in_train = 0`, `kontrakan_in_test = 0`), `training.py` (`ARTIFACT_VERSION = "3.0.0"`, `ITERATION_NUMBER = 3`, `ITERATION_DISCLOSURE` Iterasi 3, `EVAL_CANDIDATE_FILENAME = "price-eval-candidate.json"` agar arsip v2 tidak pernah tertimpa, `leakage_check`), dan `__main__.py`.
  - Perluas `ml/tests/test_price_prediction.py` dengan test gerbang 0 baris kontrakan di latih & uji, kasus gagal seluruh kontrakan / kolom hilang, dan audit `.joblib` tetap bebas koordinat iklan individual.
  - Jalankan `pytest -v` penuh pra-run resmi di `ml/` (`log-741`: `241 passed`).

- [x] **Task 14 — Eksekusi pipeline resmi Iterasi 3 sekali dan audit artefak** (R9.1, R9.3–R9.5)
  - Jalankan `python -m pipelines.price_prediction --data F:\kost-scratch\data\mamikos\kos_surabaya_clean.csv` (tanpa `--baseline-eval`) sekali dengan log di scratchpad (`log-742`: `EXIT=0`, `896,42 dtk`; `hist_gradient_boosting_log` terpilih dari CV, `CV R² 0,7321 ± 0,0248`, `Test R² 0,7670`, `Test MAE Rp167.887`, `Test MAPE 16,29%`, `Test RMSE Rp253.957`; aktif atas perbaikan cakupan data).
  - Verifikasi `0` baris kontrakan, arsip v1 & v2 utuh, dan `price-model.joblib` bebas koordinat iklan individual maupun `group_id` (`LOC_FITTED_ATTRS` 5 atribut agregat saja, `ARTIFACT_LEAK_HITS=0`).

- [x] **Task 15 — Laporan perbandingan v1/v2/v3, verifikasi akhir, dan commit Bagian A** (R9.6)
  - Perbarui `docs/testing/price-prediction.md`, `README.md` (`## 10. Prediksi harga`), dan `data/data-dictionary.md` (bagian dataset harga) dengan tabel v1, v2, v3 berdampingan, status `R² > 0,80`, alasan penggantian aktif tanpa gerbang skor CV, galat & *permutation importance* v3, serta catatan jujur Iterasi 3.
  - Jalankan `pytest -v` penuh pasca-run di `ml/` (`log-743`: `241 passed`), pastikan `git status` bersih dari CSV Mamikos dan nilai sensitif, lalu commit Bagian A.

### Iterasi 4 — Fitur Jarak ke Kampus (Bagian A, Keputusan 2 Desember 2026, `PP15`–`PP16`)

- [x] **Task 16 — Arsipkan pembanding v3 dan perbarui spec serta keputusan** (R10.1–R10.4)
  - Salin `ml/artifacts/price-eval.json` → `price-eval-v3.json` dan `ml/artifacts/price-model-meta.json` → `price-model-meta-v3.json` apa adanya (verifikasi SHA-256 identik).
  - Perbarui `.kiro/specs/price-prediction/{requirements.md, design.md, tasks.md}` (`PP15`–`PP16`) dan `docs/keputusan.md`.

- [x] **Task 17 — Implementasi fitur `nearest_campus` & `dist_nearest_campus_km` serta `pytest`** (R10.2–R10.6)
  - Perbarui `schema.py` (`nearest_campus` di `CORE_CATEGORICAL_FEATURES`, `dist_nearest_campus_km` di `CORE_NUMERIC_FEATURES`), `training.py` (`ARTIFACT_VERSION = "4.0.0"`, `ITERATION_NUMBER = 4`, `ITERATION_DISCLOSURE` Iterasi 4, `cv_mape_pct_mean` di meta, `top_by_group` di `permutation_importance`).
  - Perluas `ml/tests/test_price_prediction.py` (kolom kampus di generator sintetis, gerbang fitur kampus, kedua cabang `--baseline-eval`, `0` kontrakan, 0 koordinat individual di `.joblib`) dan jalankan `pytest` pra-run (`log-749`, `log-750`).

- [x] **Task 18 — Eksekusi pipeline resmi Iterasi 4 sekali, laporan v1–v4, dan commit Bagian A** (R10.1, R10.4, R10.7)
  - Jalankan `python -m pipelines.price_prediction --data F:\kost-scratch\data\mamikos\kos_surabaya_clean.csv --baseline-eval artifacts\price-eval-v3.json` sekali (`log-751`: `EXIT=0`, `CV R² 0,7321 → 0,7348`, `delta=+0,0026`, `Test R² 0,7728`, `MAE Rp166.656`, `MAPE 16,19%`, `RMSE Rp250.805` → v4 menggantikan v3 sebagai model aktif).
  - Audit `.joblib` aktif (5 atribut agregat saja, 0 koordinat individual, 0 `group_id`) dan verifikasi arsip v1/v2/v3 utuh.
  - Perbarui `docs/testing/price-prediction.md`, `README.md`, `data/data-dictionary.md`, dan `docs/STATUS.md` dengan tabel **v1–v4** berdampingan + catatan jujur (*data uji sudah dibuka pada iterasi 1–3; v4 dipilih dari CV*), jalankan `pytest -v` pasca-run, lalu commit Bagian A.

### Tahap 2 — Integrasi ke Panel Pengelola (Bagian B, Model Aktif v4, `PP17`–`PP24`)

- [x] **Task 19 — Perbarui spec Tahap 2 & `docs/api-contract.md` (v0.7)** (R11–R13, R12.1)
  - Perbarui `.kiro/specs/price-prediction/{requirements.md, design.md, tasks.md}` dengan tabel pemetaan fasilitas v4 lengkap (`PP17`–`PP20`) dan rancangan integrasi.
  - Perbarui `docs/api-contract.md` ke v0.7 menambahkan kontrak `POST /predict-price` (bagian 1.1, 4.5, dan 5).

- [x] **Task 20 — Implementasi `POST /predict-price` di `kost-ml`, `pandas` runtime, & `docs/openapi.json`** (R12.1–R12.6)
  - Pindahkan `pandas==3.1.2`, `python-dateutil==4.0.0`, dan `tzdata==2026.6` ke `ml/requirements.txt` (perbarui `ml/requirements-dev.txt` dan `ml/tests/test_requirements.py`; lulus `pip check`).
  - Buat `ml/app/services/price_location.py`, `ml/app/services/price_predictor.py` (penjaga versi paket `503`, redirect unpickler tanpa `pipelines/`, resolusi kecamatan dari centroid), `ml/app/schemas/predict_price.py`, dan `ml/app/routers/predict_price.py`, lalu daftarkan di `ml/app/application.py`.
  - Ekspor ulang `docs/openapi.json`, perbarui `ml/tests/test_openapi.py` & baris `19.7` di `docs/testing/project-foundation-bukti.md`, dan tambahkan `ml/tests/test_predict_price_endpoint.py`.

- [x] **Task 21 — Skema fasilitas baru, ukuran kamar opsional, profil kost Firestore, & klien `kost-ml` di `kost-web`** (R11.1–R11.6, R13.5)
  - Tambahkan 4 key fasilitas baru (`hot_water`, `tv`, `shower`, `sitting_toilet`) ke `web/lib/schemas/facilities.ts`.
  - Tambahkan `roomLengthM` & `roomWidthM` opsional ke `room.ts`, `rooms.ts` (`AdminRoom` saja; `PublicRoom` menyusul 4 Desember 2026 lewat `public-catalog` Task 17), `room-form.ts`, dan `room-form.tsx`.
  - Buat `web/lib/schemas/kost-profile.ts`, `web/lib/server/kost-profile.ts` (`siteSettings/kostProfile`), `web/lib/price-estimate.ts`, `web/lib/server/price-prediction.ts`, serta perluas `web/lib/server/ml-client.ts`, `revalidate.ts`, dan `(panel)/actions.ts`.
  - Perbarui penjaga `cross-service.test.ts`, `ml-boundary.test.ts`, `security-rules.test.ts`, dan baris `14.9` `docs/testing/project-foundation-bukti.md`.

- [x] **Task 22 — Halaman `/pengelola/profil-kost` & kartu "Perkiraan harga pasar" + simulasi di `/pengelola/kamar/[code]`** (R11.3–R11.6, R13.1–R13.5)
  - Buat `/pengelola/profil-kost/page.tsx`, `kost-profile-form.tsx`, dan tautan di `panel-header.tsx` & `dashboard-view.tsx`.
  - Buat `price-estimate-card.tsx`, `room-price-estimate-section.tsx`, dan pasang di `/pengelola/kamar/[code]/page.tsx` dalam `<Suspense>` terpisah (panel-only).

- [x] **Task 23 — Uji lengkap (unit, emulator, E2E 360 px & 1280 px), dokumentasi, commit, & push** (R13.6)
  - Tulis `web/tests/price-estimate.test.ts`, `web/tests/emulator/kost-profile.test.ts`, dan `web/e2e/price-prediction.spec.ts` (360 px & 1280 px).
  - Perbarui `docs/panduan-pengelola.md` (sinkron dengan `manager-guide.test.ts`), `docs/testing/price-prediction.md`, `README.md`, `docs/STATUS.md`, dan `docs/keputusan.md`.
  - Jalankan seluruh gerbang dengan log (`ml`: `pip check` `log-760` + `pytest -v` 266/266 `log-761`; `web`: `tsc` `log-765`, `lint` `log-766`, unit 74/1259 `log-767`, emulator 43/734 `log-762`, `test:e2e` 251/251 `log-768`), commit, dan push.

- [x] **Task 24 — Deploy berurutan `kost-ml` (B4) → `kost-web` (B7) & verifikasi live** (R13.6)
  - Deploy `kost-ml` lebih dulu (prosedur B4, `ml-env-stage-b.yaml`, rollback `kost-ml-00003-crn`), verifikasi IAM/403/log.
  - Deploy `kost-web` (prosedur B7, `web-env-stage-b.yaml`, rollback `kost-web-00015-xx5`), verifikasi `GET`/publik bersih/`307`/log + 1 panggilan perkiraan kamar simulasi tanpa asisten menyentuh kata sandi.
  - Catat hasil deploy di `docs/testing/gcp-deployment.md`, `docs/testing/price-prediction.md`, dan `docs/STATUS.md`, commit, push, dan serahkan langkah uji di HP.
  - *Dicentang 3 Desember 2026 dari bukti yang sudah ada:*
    - `docs/testing/gcp-deployment.md`, bagian "Deploy bertahap `price-prediction` Tahap 2": commit `a0d0a11` dideploy.
    - `kost-ml-00004-czd` (B4): `log-770` revisi melayani `100%`; `log-771` `BUILD_STATUS=SUCCESS`, tanpa token `GET /health` dan `POST /predict-price` `403`.
    - `kost-web-00016-tkg` (B7): `log-772`–`log-773` `/health` `200`; `/` dan `/kamar/...` `200` tanpa teks prediksi; panel `307` ke `/pengelola/masuk`.
    - Uji HP Android oleh pemilik repo (`docs/testing/price-prediction.md` 7.3): kartu "Perkiraan harga pasar" muncul tanpa galat, dan asisten tidak menyentuh kata sandi.
    - **Catatan:** panggilan perkiraan itu dilakukan pemilik repo pada kamar sungguhan (bukan kamar simulasi), dengan harga isian panel Rp600.000 (keterangan pemilik repo, 3 Desember 2026; `docs/testing/price-prediction.md` 7.3).
    - Pembulatan Rp5.000 dideploy belakangan di `kost-web-00017-cv5` (commit `58965f0`).
