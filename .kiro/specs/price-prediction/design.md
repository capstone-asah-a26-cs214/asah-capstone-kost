# Design — price-prediction

> **Status:** Iterasi 1 disetujui sekaligus bersama `requirements.md` dan `tasks.md` pada 2 Desember 2026 (`PP1`–`PP8`); **Iterasi 2 (fitur lokasi, `PP9`–`PP12`)** disetujui pemilik repo sekaligus pada 2 Desember 2026 (`docs/keputusan.md`). Aturan pemilihan v2 vs v1 pada dokumen ini ditulis **sebelum** menjalankan Iterasi 2.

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
    C --> D["Allowlist 84 fitur (+lat, lon)\n+ Denylist keras tetap sama"]
    C --> E["Bangun group_id\nsubdistrict_norm|lat_4dp|lon_4dp"]
    D --> F["GroupShuffleSplit 80/20\n(seed = 42, 0 group overlap)"]
    E --> F
    F --> G["Data Latih (80% grup)\nGroupKFold 5 lipatan"]
    F --> H["Data Uji (20% grup)\nTERKUNCI sampai pilihan dikunci"]
    G --> I["LocationFeatureTransformer (fit per fold:\nmedian centroid + grid agregat 1 km)\n+ ColumnTransformer + 4 model x (raw, log)"]
    I --> J["Pilih kandidat v2 dari CV R2 latih\n& kunci gerbang: CV R2 v2 > 0.715203 (v1)?"]
    J --> K["Refit 8 konfigurasi terbaik\npada 100% data latih"]
    K --> L["Buka Data Uji SEKALI:\nR2, MAE, MAPE, RMSE, Galat,\nPermutation Importance (84 & 86 fitur)"]
    H --> L
    L --> M["ml/artifacts/\nArsip: price-eval-v1.json, price-model-meta-v1.json\nAktif v2 (jika menang) atau v1 tetap + price-eval-v2.json"]
```

## Components and Modules

| Berkas | Tanggung jawab |
| --- | --- |
| `ml/pipelines/price_prediction/schema.py` | Definisi konstanta target, 3 flag penyaringan, kolom `group_id`, allowlist fitur inti (`84` masukan termasuk `latitude`, `longitude`) + `DERIVED_LOCATION_FEATURES` + pola `fac_*`, daftar lengkap `FORBIDDEN_COLUMNS` & `FORBIDDEN_PREFIXES` (tidak berubah dari v1), `PricePipelineError`, dan fungsi penjaga `resolve_feature_columns()` / `assert_no_forbidden_features()`. |
| `ml/pipelines/price_prediction/location.py` | Rumus `haversine_km()` dan `LocationFeatureTransformer(BaseEstimator, TransformerMixin)` (`PP9`) yang menghitung `dist_to_subdistrict_center_km` dan `listing_density_1km` murni dari data fit per fold tanpa menyimpan koordinat iklan individual maupun `group_id`. |
| `ml/pipelines/price_prediction/data.py` | Resolusi path `--data` / `PRICE_DATA_PATH`, SHA-256 streaming, pembacaan CSV via `pandas.read_csv`, penyaringan baris bertahap dengan pencatatan `row_counts`, normalisasi tipe fitur (`gender` → string kategorikal), pembentukan `group_id` (`PP1`), dan `GroupShuffleSplit` 80/20 (identik dengan v1) dengan verifikasi ulang 0 kebocoran. |
| `ml/pipelines/price_prediction/models.py` | Estimator baseline kustom `SubdistrictMedianRegressor(BaseEstimator, RegressorMixin)`, pembuat preprocessing bersama `build_preprocessor(...)` (`PP4`), pembungkusan `LocationFeatureTransformer` di dalam `Pipeline`, pembungkus target `raw` vs `log` (`TransformedTargetRegressor`), dan definisi 8 konfigurasi + grid hyperparameter deterministik (termasuk grid HGB v2 24 kombinasi, `PP5`, `PP10`). |
| `ml/pipelines/price_prediction/training.py` | Perhitungan metrik skala rupiah (`R²`, `MAE`, `MAPE`, `RMSE`), `GroupKFold(n_splits=5)` di data latih saja, gerbang keputusan `CV R² v2 > CV R² v1 (0.715203)` sebelum data uji dibuka (`PP11`), evaluasi satu kali pada data uji, galat per rentang harga & `subdistrict`, *permutation importance* 2 lapis (`PP12`), serta penulisan deterministik artefak v2 atau pemertahanan artefak aktif v1. |
| `ml/pipelines/price_prediction/__main__.py` | Titik masuk CLI `python -m pipelines.price_prediction` dengan argumen `--data`, `--artifacts-dir`, `--seed`, dan `--baseline-eval`. |
| `ml/tests/test_price_prediction.py` | Suite uji `pytest` dengan generator data sintetis kecil di `tmp_path` (`PP8`), termasuk uji anti-kebocoran `LocationFeatureTransformer`, pengecualian `group_id` sama, audit 0 koordinat individual di `.joblib`, dan gerbang v2 vs v1. |
| `ml/tests/test_boundaries.py` | Penjaga git untuk memastikan tidak ada berkas CSV Mamikos ter-track git dan `.gitignore` memblokir polanya. |
| `ml/requirements-dev.txt` & `ml/tests/test_requirements.py` | Menambahkan `pandas==3.1.2`, `python-dateutil==4.0.0`, dan `tzdata==2026.6` hanya untuk lingkungan dev/pipeline (tidak masuk `ml/requirements.txt`). |

## Feature Allowlist and Forbidden Column List (`PP3`, `PP9`)

### Kolom yang Diizinkan (Iterasi 2: 84 fitur masukan → 86 fitur terolah)

Seluruh fitur masukan dapat diisi secara realistis untuk kamar Kost Umik Susi (koordinat Kost Umik Susi tersedia dari konfigurasi lingkungan, tidak pernah ditulis ke repo):

1. **Kategorikal (3):**
   - `subdistrict` (kecamatan di Kota Surabaya)
   - `gender` (dikonversi ke string kategori `"0"` campur, `"1"` putra, `"2"` putri — tidak pernah dipakai sebagai bilangan berurutan)
   - `electricity_included` (`"termasuk"`, `"tidak"`, `"tidak_diketahui"`)
2. **Numerik masukan (4):**
   - `size_m2` (luas kamar dalam m²)
   - `facility_total` (jumlah fasilitas tercatat)
   - **`latitude`** (ditambahkan pada Iterasi 2 setelah baris `flag_coord_invalid` dibuang)
   - **`longitude`** (ditambahkan pada Iterasi 2 setelah baris `flag_coord_invalid` dibuang)
3. **Numerik turunan lokasi di dalam `Pipeline` (2, dihitung murni dari data fit per fold, `PP9`):**
   - **`dist_to_subdistrict_center_km`**: jarak haversine (`R = 6371,0088 km`) ke titik tengah (median `latitude`, median `longitude`) kecamatan dari data fit; cadangan median global data fit untuk kecamatan tak dikenal.
   - **`listing_density_1km`**: jumlah iklan dalam radius `1,0 km` dari data fit saja (di-agregasi lewat matriks sel grid spasial 2D berukuran `0,0025°` ≈ `278 m × 276 m` berkuantisasi), tanpa menghitung iklan dengan `group_id` yang sama pada saat `fit_transform`.
4. **Biner fasilitas `fac_*` (77 kolom pada dataset Surabaya, 0/1):**
   - `fac_room_*` (23), `fac_bath_*` (10), `fac_share_*` (33), `fac_park_*` (3), `fac_near_*` (8).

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

### Preprocessing Bersama & Fitur Lokasi (`PP4`, `PP9`)

Semua model ML (`Ridge`, `RandomForestRegressor`, `HistGradientBoostingRegressor`) membungkus `LocationFeatureTransformer` diikuti `ColumnTransformer` identik di dalam `Pipeline` (di-fit ulang di setiap fold CV dan di 100% data latih):

1. **`LocationFeatureTransformer` (`PP9`, bebas koordinat iklan individual):**
   - Pada `fit(X_fit)`:
     - Menghitung median `(latitude, longitude)` per `subdistrict` ternormalisasi (`subdistrict_centroids_`) serta `global_centroid_` sebagai cadangan untuk kecamatan tak dikenal.
     - Mengagregasi titik valid `X_fit` ke matriks histogram sel 2D (`grid_counts_`, `dtype=int32`) dengan ukuran sel tetap `cell_size_deg = 0.0025°` (~`278 m × 276 m` di Surabaya) dan titik asal grid terkuantisasi (`floor(min_val / cell_size_deg) * cell_size_deg`) agar nilai minimum iklan individual tidak tersimpan.
     - Tidak menyimpan array koordinat mentah maupun daftar `group_id` pada atribut estimator.
   - Pada `fit_transform(X_fit)`:
     - Menghitung `dist_to_subdistrict_center_km` (haversine, `R = 6371,0088 km`) ke centroid kecamatan hasil `fit`.
     - Menghitung `listing_density_1km` dari jumlah cacah seluruh sel `grid_counts_` yang pusatnya berjarak haversine `<= 1,0 km`, lalu mengurangi jumlah baris pada `X_fit` dengan `group_id` sama yang jatuh di dalam radius itu (dihitung sementara di memori saat `fit_transform` lalu dibuang).
   - Pada `transform(X_new)`:
     - Menghitung `dist_to_subdistrict_center_km` dan `listing_density_1km` murni dari `subdistrict_centroids_`, `global_centroid_`, dan `grid_counts_` hasil `fit`. Untuk data validasi CV, data uji, dan inferensi kamar baru, irisan `group_id` dengan data latih dijamin `0`. Koordinat `NaN` menghasilkan `np.nan` agar diimputasi aman oleh `SimpleImputer(strategy="median")`.
2. **`ColumnTransformer` (`PP4`):**
   - Numerik (`size_m2`, `facility_total`, `latitude`, `longitude`, `dist_to_subdistrict_center_km`, `listing_density_1km`): `SimpleImputer(strategy="median")` → `StandardScaler()`
   - Biner (`fac_*`): `SimpleImputer(strategy="most_frequent")`
   - Kategorikal (`subdistrict`, `gender`, `electricity_included`): `SimpleImputer(strategy="constant", fill_value="__missing__")` → `OneHotEncoder(handle_unknown="ignore", sparse_output=False)`

Untuk baseline `SubdistrictMedianRegressor`: membaca kolom `subdistrict` dari DataFrame fitur, menyimpan median target `y` per `subdistrict` dari data latih fold, dan memakai median global data latih fold untuk `subdistrict` yang tidak dikenal (identik dengan v1).

### 8 Konfigurasi Model & Grid HGB Iterasi 2 (`PP5`, `PP10`)

Seluruh keluarga model diuji dengan `raw` (langsung pada `price_monthly`) dan `log` (`TransformedTargetRegressor(regressor=..., func=np.log, inverse_func=np.exp)`):

| Konfigurasi | Keluarga | Skala target | Grid hyperparameter CV (`GroupKFold(5)`, `seed=42`) |
| --- | --- | --- | --- |
| `baseline_subdistrict_median_raw` | `SubdistrictMedianRegressor` | `raw` | tanpa hyperparameter |
| `baseline_subdistrict_median_log` | `SubdistrictMedianRegressor` | `log` | tanpa hyperparameter |
| `ridge_raw` / `ridge_log` | `Ridge` | `raw`, `log` | `alpha ∈ [0.1, 1.0, 10.0, 50.0, 100.0]` |
| `random_forest_raw` / `random_forest_log` | `RandomForestRegressor` | `raw`, `log` | `n_estimators=150`, `random_state=seed`, `n_jobs=1`; 6 kombinasi `(max_depth, min_samples_leaf, max_features)`: `(16,2,"sqrt")`, `(16,5,"sqrt")`, `(None,1,"sqrt")`, `(None,3,"sqrt")`, `(20,2,0.5)`, `(None,5,0.5)` |
| `hist_gradient_boosting_raw` / `hist_gradient_boosting_log` | `HistGradientBoostingRegressor` | `raw`, `log` | `early_stopping=False`, `random_state=seed`; **24 kombinasi (`PP10`, superset ketat 8 kombinasi v1)**: `learning_rate ∈ [0.05, 0.1]` × `max_leaf_nodes ∈ [31, 63]` × `min_samples_leaf ∈ [10, 20]` × `(max_iter, l2_regularization) ∈ [(300, 1.0), (500, 1.0), (500, 5.0)]` |

### Aturan Pemilihan Iterasi 2 vs Iterasi 1 (`PP11`, ditetapkan SEBELUM menjalankan Iterasi 2)

1. Kandidat terbaik Iterasi 2 dipilih murni dari rata-rata CV `R²` skala rupiah di data latih (`GroupKFold` 5 lipatan, tie-breaker CV `MAE` terendah) **tanpa menyentuh data uji**.
2. Rata-rata CV `R²` kandidat terbaik Iterasi 2 dibandingkan secara ketat (`>`) dengan CV `R²` pemenang Iterasi 1 yang tersimpan di `ml/artifacts/price-eval-v1.json` (**`0.715203`**, dibulatkan `0,7152`):
   - **Bila `CV R² v2 > 0.715203`:** model v2 menggantikan artefak aktif (`ml/artifacts/price-model.joblib`, `price-model-meta.json`, `price-eval.json`), sementara `price-eval-v1.json` dan `price-model-meta-v1.json` tetap disimpan sebagai pembanding.
   - **Bila `CV R² v2 <= 0.715203`:** artefak aktif v1 (`price-model.joblib`, `price-model-meta.json`, `price-eval.json`) **tidak ditimpa** (v1 tetap dipakai), dan hasil evaluasi lengkap Iterasi 2 ditulis ke `ml/artifacts/price-eval-v2.json`.
3. Data uji dibuka tepat **satu kali** setelah kandidat terbaik Iterasi 2 dan keputusan gerbang `v2_replaces_v1` terkunci.

## Output Artifacts Schema (`PP6`, `PP7`, `PP11`, `PP12`)

1. **`ml/artifacts/price-eval-v1.json` & `ml/artifacts/price-model-meta-v1.json`**: arsip byte-per-byte apa adanya dari Iterasi 1 sebagai pembanding historis.
2. **`ml/artifacts/price-model.joblib`**: hanya pipeline model pemenang aktif (`joblib.dump(..., compress=3)`). Bebas koordinat iklan individual dan bebas `group_id` (hanya statistik agregat: median per kecamatan + matriks grid integer 2D).
3. **`ml/artifacts/price-model-meta.json`**:
   - `artifact_version` (`"2.0.0"` jika v2 aktif), `iteration`, `seed`, `python_version`, `package_versions`
   - `dataset`: `source_filename` (basename saja, tanpa path lokal), `sha256`, `scraped_at_min`, `scraped_at_max`, `row_counts`, `group_counts`
   - `selected_model`: `config_name`, `model_family`, `target_transform`, `best_params`, `selection_basis`, `cv_r2_mean`, `cv_r2_std`, `test_r2`
   - `target_column`, `grouping_rule`, `feature_columns` (daftar eksplisit masukan 84 kolom + `derived_location` 2 kolom), `location_transformer` (ringkasan parameter agregat saja: `cell_size_deg`, `radius_km`, `subdistrict_centroids_count`, `grid_shape`), `forbidden_columns_verified`
4. **`ml/artifacts/price-eval.json`** (atau `price-eval-v2.json` bila v1 dipertahankan):
   - `artifact_version`, `iteration`, `iteration_disclosure`, `seed`, `target_r2_threshold` (`0.80`)
   - `baseline_comparison` (perbandingan langsung v1 vs v2: CV `R²`, delta CV, `v2_replaces_v1`, `active_model_iteration`, dan metrik uji berdampingan)
   - `dataset` (metadata tanpa baris mentah + `row_counts` + `group_counts` + `train_price_quantiles` + `leakage_check`)
   - `selection`, `models` (8 konfigurasi CV + uji), `error_by_price_band`, `error_by_subdistrict` (`min_support = 20`)
   - `permutation_importance`: pada **84 kolom input** (`scoring="r2"`, `n_repeats=10`, `computed_on="locked_test_set_post_selection"`, top 15)
   - `permutation_importance_post_location` (`PP12`): pada **86 fitur pasca-`LocationFeatureTransformer`** pada data uji pasca-kunci agar kontribusi `dist_to_subdistrict_center_km` dan `listing_density_1km` terlihat terpisah dari `latitude`/`longitude`
   - `limitations`: daftar keterbatasan data, model, serta catatan aproksimasi grid agregat `~278 m` dan keterbukaan iterasi kedua pada pembagian data yang sama.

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
