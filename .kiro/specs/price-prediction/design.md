# Design — price-prediction

> **Status:** disetujui pemilik repo sekaligus bersama `requirements.md` dan `tasks.md` pada 2 Desember 2026 (`docs/keputusan.md`). Rincian turunan `PP1`–`PP8` diterima melalui persetujuan rencana kerja 2 Desember 2026.

## Overview

Spec `price-prediction` menambahkan pipeline regresi luring di `ml/pipelines/price_prediction/` untuk memperkirakan harga pasar bulanan (`price_monthly`, rupiah/bulan) kamar kost di Kota Surabaya berdasarkan fitur kamar dan fasilitas yang juga tersedia untuk Kost Umik Susi. Pipeline dijalankan manual dengan satu perintah:

```powershell
cd ml
.venv\Scripts\python -m pipelines.price_prediction --data <path-csv-eksternal>
```

Pipeline ini **tidak menambahkan endpoint HTTP**, **tidak mengubah `ml/app/` atau `docs/openapi.json`**, **tidak mengubah `ml/requirements.txt` atau image `kost-ml`**, **tidak menyentuh `web/`**, dan **tidak melakukan deploy ke Google Cloud**.

## Architecture

```mermaid
flowchart TD
    A["CLI --data / env PRICE_DATA_PATH\n(CSV eksternal di luar repo)"] --> B["Validasi path + SHA-256\n(tanpa default ke repo)"]
    B --> C["Penyaringan baris bertahap\n(price_monthly > 0 & 3 flag False)"]
    C --> D["Allowlist 82 fitur + Denylist keras\n(assert_no_forbidden_features)"]
    C --> E["Bangun group_id\nsubdistrict_norm|lat_4dp|lon_4dp"]
    D --> F["GroupShuffleSplit 80/20\n(seed = 42, 0 group overlap)"]
    E --> F
    F --> G["Data Latih (80% grup)\nGroupKFold 5 lipatan"]
    F --> H["Data Uji (20% grup)\nTERKUNCI sampai model dipilih"]
    G --> I["Preprocessing identik per fold\n(ColumnTransformer) +\n4 model x (raw, log)"]
    I --> J["Pilih hyperparameter & pemenang\nmurni dari CV R2 skala rupiah"]
    J --> K["Refit 8 konfigurasi terbaik\npada 100% data latih"]
    K --> L["Buka Data Uji SEKALI:\nR2, MAE, MAPE, RMSE,\nGalat rentang harga & kecamatan,\nPermutation Importance"]
    H --> L
    L --> M["ml/artifacts/\nprice-model.joblib\nprice-model-meta.json\nprice-eval.json"]
```

## Components and Modules

| Berkas | Tanggung jawab |
| --- | --- |
| `ml/pipelines/price_prediction/schema.py` | Definisi konstanta target, 3 flag penyaringan, kolom `group_id`, allowlist fitur inti + pola `fac_*`, daftar lengkap `FORBIDDEN_COLUMNS` & `FORBIDDEN_PREFIXES`, `PricePipelineError`, dan fungsi penjaga `resolve_feature_columns()` / `assert_no_forbidden_features()`. |
| `ml/pipelines/price_prediction/data.py` | Resolusi path `--data` / `PRICE_DATA_PATH`, SHA-256 streaming, pembacaan CSV via `pandas.read_csv`, penyaringan baris bertahap dengan pencatatan `row_counts`, normalisasi tipe fitur (`gender` → string kategorikal), pembentukan `group_id` (`PP1`), dan `GroupShuffleSplit` 80/20 dengan verifikasi ulang 0 kebocoran. |
| `ml/pipelines/price_prediction/models.py` | Estimator baseline kustom `SubdistrictMedianRegressor(BaseEstimator, RegressorMixin)`, pembuat preprocessing bersama `build_preprocessor(...)` (`PP4`), pembungkus target `raw` vs `log` (`TransformedTargetRegressor`), dan definisi 8 konfigurasi + grid hyperparameter deterministik (`PP5`). |
| `ml/pipelines/price_prediction/training.py` | Perhitungan metrik skala rupiah (`R²`, `MAE`, `MAPE`, `RMSE`), `GroupKFold(n_splits=5)` di data latih saja, pemilihan pemenang murni dari CV, evaluasi satu kali pada data uji, galat per rentang harga dan per `subdistrict` (`min_support=20`), `permutation_importance` pasca-kunci (`PP6`), serta penulisan atomik `price-model.joblib`, `price-model-meta.json`, dan `price-eval.json` (`PP7`). |
| `ml/pipelines/price_prediction/__main__.py` | Titik masuk CLI `python -m pipelines.price_prediction` dengan argumen `--data`, `--artifacts-dir`, dan `--seed`. |
| `ml/tests/test_price_prediction.py` | Suite uji `pytest` dengan generator data sintetis kecil di `tmp_path` (`PP8`). |
| `ml/tests/test_boundaries.py` | Penjaga git untuk memastikan tidak ada berkas CSV Mamikos ter-track git dan `.gitignore` memblokir polanya. |
| `ml/requirements-dev.txt` & `ml/tests/test_requirements.py` | Menambahkan `pandas==3.1.2`, `python-dateutil==4.0.0`, dan `tzdata==2026.6` hanya untuk lingkungan dev/pipeline (tidak masuk `ml/requirements.txt`). |

## Feature Allowlist and Forbidden Column List (`PP3`)

### Kolom yang Diizinkan (82 fitur pada dataset Surabaya)

Seluruh fitur yang diizinkan dapat diisi secara realistis untuk kamar Kost Umik Susi:

1. **Kategorikal (3):**
   - `subdistrict` (kecamatan di Kota Surabaya)
   - `gender` (dikonversi ke string kategori `"0"` campur, `"1"` putra, `"2"` putri — tidak pernah dipakai sebagai bilangan berurutan)
   - `electricity_included` (`"termasuk"`, `"tidak"`, `"tidak_diketahui"`)
2. **Numerik kontinu/hitungan (2):**
   - `size_m2` (luas kamar dalam m²)
   - `facility_total` (jumlah fasilitas tercatat)
3. **Biner fasilitas `fac_*` (77 kolom pada dataset Surabaya, 0/1):**
   - `fac_room_*` (23 kolom: AC, bantal, cermin, cleaning service, dapur pribadi, dispenser, guling, jendela, kasur, kipas angin, kulkas, kursi, lemari storage, meja, meja makan, meja rias, microwave, sofa, TV, ventilasi, wastafel, water heater, wifi kamar)
   - `fac_bath_*` (10 kolom: air panas, bak mandi, bathtub, ember mandi, kamar mandi dalam, kamar mandi luar, kloset duduk, kloset jongkok, shower, wastafel)
   - `fac_share_*` (33 kolom: air jernih, balkon, bebas banjir, CCTV, dapur, dispenser, duplikat gerbang, gazebo, joglo, jual makanan, k. mandi luar, kartu akses, kompor, kulkas, kunci gerbang, laundry, loker, meja umum, mesin cuci, mushola, pengurus kos, penjaga kos, ruang cuci, ruang jemur, ruang keluarga, ruang makan, ruang santai, ruang tamu, rice cooker, rooftop, taman, TV, wifi bersama)
   - `fac_park_*` (3 kolom: parkir mobil, parkir motor, parkir sepeda)
   - `fac_near_*` (8 kolom: apotek/klinik, ATM/bank, halte bus/pos ojek, kampus/sekolah, masjid, minimarket/warung kelontong, pusat belanja/mall, warung makan/rumah makan)

### Kolom yang Dilarang (`FORBIDDEN_COLUMNS` & `FORBIDDEN_PREFIXES`)

Daftar berikut **dilarang keras** masuk sebagai fitur karena membocorkan target harga atau tidak tersedia untuk kamar Kost Umik Susi:

- **Target & harga lain / turunan harga:** `price_monthly`, `price_yearly`, `price_quarterly`, `price_weekly`, `price_daily`, `price_semiannual`, `title_price`, `title_price_unit`, `price_per_m2`, `price_title_time`, `price_remark`, `price_monthly_source`, `price_tag`
- **Penawaran periode lain (`offers_*`):** `offers_yearly`, `offers_quarterly`, `offers_weekly`, `offers_daily`, `offers_semiannual`, serta segala kolom berawalan `offers_`
- **Popularitas / status platform (tidak tersedia di Kost Umik Susi):** `rating`, `review_count`, `view_count`, `love_count`, `is_booking`, `is_mamirooms`, `goldplus_status`, `level_name`, `available_room`, `booking_type`, `room_tier`
- **Pengenal / teks mentah / metadata scrape:** `url`, `listing_id`, `room_title`, `scraped_at`, `property_group`, `kost_type`, `room_type_clean`
- **Flag kualitas (`flag_*`):** `flag_price_any`, `flag_size_invalid`, `flag_coord_invalid`, `flag_coord_far_from_subdistrict`, `flag_price_out_of_range`, `flag_price_per_m2_extreme`, `flag_price_title_mismatch`, serta segala kolom berawalan `flag_`
- **Penegakan berlapis:** `assert_no_forbidden_features(feature_cols)` gagal jika ada kolom yang (a) ada di `FORBIDDEN_COLUMNS`, (b) berawalan `offers_`, `price_`, atau `flag_`, atau (c) berada di luar himpunan izin (`CORE_CATEGORICAL_FEATURES | CORE_NUMERIC_FEATURES` atau berawalan `fac_`).

## Anti-Leakage Grouping, Preprocessing, and Model Matrix (`PP1`, `PP2`, `PP4`, `PP5`)

### Pengelompokan `group_id` (`PP1`)

```text
subdistrict_norm = subdistrict.strip().lower() (spasi ganda diruntuhkan)
group_id = f"{subdistrict_norm}|{latitude:.4f}|{longitude:.4f}"
```

Pembulatan 4 desimal koordinat (~11 meter di Surabaya) digabung nama kecamatan menyatukan beberapa iklan kamar dari rumah kost yang sama ke satu `group_id`. Sebelum `GroupShuffleSplit` (`test_size=0.2`, `random_state=seed`) dan `GroupKFold(n_splits=5)`, urutan baris dinormalisasi secara deterministik (berdasarkan urutan baca asli) dan irisan `set(train_groups) & set(test_groups)` diverifikasi tepat kosong (`0`).

### Penyaringan Baris (`PP2`)

1. Buang baris dengan `price_monthly` kosong, non-numerik, non-finite, atau `<= 0`.
2. Buang baris dengan salah satu flag `flag_price_any`, `flag_size_invalid`, atau `flag_coord_invalid` bernilai benar (`True`/`1`), atau dengan `latitude`/`longitude` kosong/non-finite.
3. Tidak ada pembuangan baris outlier tambahan di luar langkah 1–2; data uji tidak pernah disaring ulang demi mengejar skor. Ekor kanan distribusi harga ditangani secara matematis melalui variasi target `log(price_monthly)`.

### Preprocessing Bersama (`PP4`)

Semua model (`Ridge`, `RandomForestRegressor`, `HistGradientBoostingRegressor`) memakai objek `ColumnTransformer` identik di dalam `Pipeline` (di-fit ulang di setiap fold CV dan di 100% data latih):

- Numerik (`size_m2`, `facility_total`): `SimpleImputer(strategy="median")` → `StandardScaler()`
- Biner (`fac_*`): `SimpleImputer(strategy="most_frequent")`
- Kategorikal (`subdistrict`, `gender`, `electricity_included`): `SimpleImputer(strategy="constant", fill_value="__missing__")` → `OneHotEncoder(handle_unknown="ignore", sparse_output=False)`

Untuk baseline `SubdistrictMedianRegressor`: membaca kolom `subdistrict` dari DataFrame fitur (sesudah `SimpleImputer` / normalisasi string), menyimpan median target `y` per `subdistrict` dari data latih fold, dan memakai median global data latih fold untuk `subdistrict` yang tidak dikenal.

### 8 Konfigurasi Model (`PP5`)

Seluruh keluarga model diuji dengan `raw` (langsung pada `price_monthly`) dan `log` (`TransformedTargetRegressor(regressor=..., func=np.log, inverse_func=np.exp)`):

| Konfigurasi | Keluarga | Skala target | Grid hyperparameter CV (`GroupKFold(5)`, `seed=42`) |
| --- | --- | --- | --- |
| `baseline_subdistrict_median_raw` | `SubdistrictMedianRegressor` | `raw` | tanpa hyperparameter |
| `baseline_subdistrict_median_log` | `SubdistrictMedianRegressor` | `log` | tanpa hyperparameter |
| `ridge_raw` / `ridge_log` | `Ridge` | `raw`, `log` | `alpha ∈ [0.1, 1.0, 10.0, 50.0, 100.0]` |
| `random_forest_raw` / `random_forest_log` | `RandomForestRegressor` | `raw`, `log` | `n_estimators=150`, `random_state=seed`, `n_jobs=1`; 6 kombinasi `(max_depth, min_samples_leaf, max_features)`: `(16,2,"sqrt")`, `(16,5,"sqrt")`, `(None,1,"sqrt")`, `(None,3,"sqrt")`, `(20,2,0.5)`, `(None,5,0.5)` |
| `hist_gradient_boosting_raw` / `hist_gradient_boosting_log` | `HistGradientBoostingRegressor` | `raw`, `log` | `max_iter=300`, `l2_regularization=1.0`, `early_stopping=False`, `random_state=seed`; 8 kombinasi `learning_rate ∈ [0.05, 0.1]` × `max_leaf_nodes ∈ [31, 63]` × `min_samples_leaf ∈ [10, 20]` |

## Output Artifacts Schema (`PP6`, `PP7`)

1. **`ml/artifacts/price-model.joblib`**: hanya pipeline model pemenang akhir (`joblib.dump(..., compress=3)`).
2. **`ml/artifacts/price-model-meta.json`**:
   - `artifact_version`, `seed`, `python_version`, `package_versions`
   - `dataset`: `filename` (basename saja, tanpa path lokal), `sha256`, `scraped_at_min`, `scraped_at_max`, `row_counts`
   - `selected_model`: `config_name`, `model_family`, `target_transform`, `best_params`, `selection_metric`
   - `target_column`, `grouping_rule`, `feature_columns` (daftar eksplisit + rincian kategori/numerik/biner), `forbidden_columns_verified`
3. **`ml/artifacts/price-eval.json`**:
   - `dataset` (metadata tanpa baris mentah + `row_counts` + `group_counts` + `train_price_quantiles` + `leakage_check`)
   - `target_r2_threshold` (`0.80`)
   - `selection` (`selected_config`, `selected_cv_r2_mean`, `selected_cv_r2_std`, `selection_basis: "train_group_kfold_cv_only"`)
   - `models`: pemetaan ke-8 konfigurasi dengan `cv` (`r2`, `mae`, `mape`, `rmse` masing-masing `mean`, `std`, `folds`), `test` (`r2`, `mae`, `mape`, `rmse`), `best_params`, dan `target_r2_met`
   - `error_by_price_band`: 4 rentang harga pada data uji untuk model terpilih
   - `error_by_subdistrict`: `min_support = 20`, daftar kecamatan memenuhi syarat + ringkasan jumlah kecamatan `< 20`
   - `permutation_importance`: `scoring="r2"`, `n_repeats=10`, `computed_on="locked_test_set_post_selection"`, `top_features` (15 teratas)
   - `limitations`: daftar keterbatasan data dan model

## Error Handling

- Path kosong / tidak ada / direktori / gagal baca CSV / kolom wajib hilang / data terlalu kecil untuk split atau 5-fold CV / kolom terlarang masuk daftar fitur → melempar `PricePipelineError`, mencetak pesan jelas berbahasa Indonesia ke `stderr`, keluar dengan kode `1`, dan **tidak menulis/menimpa berkas apa pun di `artifacts_dir`**.
- Penjaga `test_boundaries.py`: seluruh string literal di `ml/pipelines/price_prediction/` bebas dari kata `token`, `authorization`, `bearer`, `x-api-key`, maupun referensi ke `"web"`.

## Testing Strategy (`PP8`)

- **Uji unit & integrasi sintetis (`ml/tests/test_price_prediction.py`):** memakai generator DataFrame/CSV sintetis kecil di `tmp_path` (~120–160 baris, ~40 grup, 4 kecamatan, harga sintetis berkorelasi dengan ukuran & fasilitas) tanpa potongan data Mamikos. Menguji:
  1. Gerbang kolom terlarang (menolak setiap nama pada `FORBIDDEN_COLUMNS` serta awalan `offers_`, `price_`, `flag_`, dan kolom tak dikenal).
  2. Kegagalan jelas saat `--data` dan `PRICE_DATA_PATH` kosong atau path tidak ada (tanpa menyentuh `artifacts_dir`).
  3. Penyaringan baris tidak valid & 3 flag beserta akurasi `row_counts`.
  4. Nol kebocoran `group_id` antara latih dan uji (termasuk verifikasi bahwa dua baris pada koordinat sama hingga 4 desimal di kecamatan sama selalu berada di sisi yang sama).
  5. Isolasi data uji: mengacak/mengubah nilai `price_monthly` pada seluruh baris uji tidak mengubah `selected_config`, `best_params`, maupun satu pun nilai `cv`.
  6. Determinisme: dua eksekusi berurutan dengan `seed = 42` menghasilkan `price-model-meta.json` dan `price-eval.json` identik byte-per-byte serta prediksi uji identik.
  7. Pemuatan ulang `price-model.joblib` dan pemastian tidak ada URL/judul iklan/path absolut lokal di artefak JSON.
- **Penjaga repo & dependensi (`ml/tests/test_boundaries.py`, `ml/tests/test_requirements.py`, `ml/tests/test_dockerfile.py`, `ml/tests/test_gcloudignore.py`, `ml/tests/test_openapi.py`, `web/tests/evidence-map.test.ts`):** memastikan CSV Mamikos tidak ter-track git, `.gitignore` memblokirnya, `ml/requirements.txt` tidak berubah, dan tidak ada endpoint prediksi harga terdaftar.

## Risks and Limitations

- **Target `R² > 0,80` mungkin tidak tercapai** dengan hanya fitur terstruktur yang tersedia untuk Kost Umik Susi (karena foto, kondisi bangunan, kualitas lingkungan mikro/gang, reputasi pemilik, dan teks deskripsi tidak tersedia sebagai fitur yang setara). Sesuai `CLAUDE.md` bagian 9 dan 12, bila tidak tercapai, hasil tetap dilaporkan apa adanya.
- **Ukuran artefak `price-model.joblib`:** bila `RandomForestRegressor` menang, berkas bisa lebih besar dari `HistGradientBoostingRegressor` atau `Ridge`; penggunaan `compress=3` dan `n_estimators=150` menjaga ukuran tetap terkendali di git.
- **Data mentah tetap di luar repo:** siapapun yang ingin menjalankan ulang pelatihan resmi harus meminta berkas CSV ke pemilik repo; sementara seluruh `pytest` tetap berjalan luring tanpa berkas eksternal.
