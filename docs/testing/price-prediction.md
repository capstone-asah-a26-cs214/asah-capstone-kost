# Catatan Uji dan Evaluasi — `price-prediction`

Diperbarui: 2 Desember 2026 (Iterasi 1, Iterasi 2 — Fitur Lokasi, Iterasi 3 — Cakupan Khusus Kamar Kost Tanpa `kontrakan`, & **Iterasi 4 — Fitur Jarak ke Kampus**). Seluruh angka model pada dokumen ini berasal langsung dari eksekusi nyata pipeline `python -m pipelines.price_prediction` yang tersimpan di `ml/artifacts/price-eval-v1.json` (arsip v1), `ml/artifacts/price-eval-v2.json` (arsip v2), `ml/artifacts/price-eval-v3.json` (arsip v3), `ml/artifacts/price-eval.json` (v4 aktif), serta `price-model-meta-{v1,v2,v3}.json` dan `price-model-meta.json` (`CLAUDE.md` bagian 9 dan 12).

## Ringkasan Perbandingan Iterasi 1 (v1) vs Iterasi 2 (v2) vs Iterasi 3 (v3) vs Iterasi 4 (v4)

> **Catatan jujur (pengungkapan metodologi Iterasi 4):** **data uji sudah dibuka pada iterasi 1–3; v4 dipilih dari CV.** Penambahan fitur `nearest_campus` dan `dist_nearest_campus_km` ditetapkan dari alasan domain pasar kost mahasiswa Surabaya **sebelum** melihat hasil Iterasi 4. Karena data bersih kos-saja (`9.309` baris / `8.429` grup, `0` kontrakan), aturan `group_id`, split `80/20`, `seed = 42`, `GroupKFold(5)`, fitur v3 lain, dan grid model identik dengan Iterasi 3, gerbang `--baseline-eval artifacts/price-eval-v3.json` berlaku kembali: `v4` (`CV R² = 0,7348 ± 0,0253`) melampaui `v3` (`CV R² = 0,7321 ± 0,0248`, `delta = +0,0026`) sehingga menggantikan `v3` sebagai model aktif (`train_cv_r2_strictly_greater`). Arsip v1, v2, dan v3 tersimpan utuh dan tidak tertimpa.

| Metrik (Model terpilih per iterasi) | Iterasi 1 (v1, arsip `price-eval-v1.json`) | Iterasi 2 (v2, arsip `price-eval-v2.json`) | Iterasi 3 (v3, arsip `price-eval-v3.json`) | **Iterasi 4 (v4 aktif, `price-eval.json`)** |
| --- | ---: | ---: | ---: | ---: |
| **Cakupan data & jumlah baris** | `9.397` valid (`7.528` latih / `1.869` uji; termasuk `88` kontrakan) | `9.397` valid (`7.528` latih / `1.869` uji; termasuk `88` kontrakan) | `9.309` valid (`7.470` latih / `1.839` uji; `0` kontrakan) | **`9.309` valid (`7.470` latih / `1.839` uji; `0` kontrakan)** |
| **Jumlah `group_id` (latih / uji / irisan)** | `8.514` (`6.811` / `1.703` / `0`) | `8.514` (`6.811` / `1.703` / `0`) | `8.429` (`6.743` / `1.686` / `0`) | **`8.429` (`6.743` / `1.686` / `0`)** |
| **Fitur** | `82` (tanpa koordinat) | `84` input + `2` lokasi (`86`) | `84` input + `2` lokasi (`86`) | **`86` input (+2 kampus) + `2` lokasi (`88`)** |
| **Model terpilih (murni dari CV latih)** | `hist_gradient_boosting_raw` | `hist_gradient_boosting_raw` | `hist_gradient_boosting_log` | **`hist_gradient_boosting_log`** |
| **CV `R²` (`mean ± std`, 5-fold latih)** | `0.7152 ± 0.0104` | `0.7281 ± 0.0041` | `0.7321 ± 0.0248` | **`0.7348 ± 0.0253`** |
| **Test `R²`** | `0.7041` | `0.6975` | `0.7670` | **`0.7728`** |
| **CV `MAE` (Rp)** | `196.816 ± 3.106` | `191.656 ± 3.152` | `185.284 ± 5.077` | **`184.072 ± 4.584`** |
| **Test `MAE` (Rp)** | `191.952` | `189.922` | `167.887` | **`166.656`** |
| **CV `MAPE` (%)** | `19.13 ± 0.51` | `18.65 ± 0.49` | `17.16 ± 0.52` | **`17.10 ± 0.49`** |
| **Test `MAPE` (%)** | `18.07` | `17.89` | `16.29` | **`16.19`** |
| **CV `RMSE` (Rp)** | `301.183 ± 8.308` | `294.345 ± 8.183` | `293.826 ± 22.100` | **`292.384 ± 22.404`** |
| **Test `RMSE` (Rp)** | `314.526` | `318.017` | `253.957` | **`250.805`** |
| **Status target `R² > 0,80` (data uji)** | **BELUM TERCAPAI** | **BELUM TERCAPAI** | **BELUM TERCAPAI** | **BELUM TERCAPAI** |
| **Status artefak aktif** | Diarsipkan | Diarsipkan | Diarsipkan | **Aktif (gerbang CV lulus `+0,0026`, `PP16`)** |

### Membaca hasil v3 dan v4

- **v2 → v3 (cakupan data berubah):** `CV R²` naik tipis (`0,7281` → `0,7321`, `+0,0040`), sedangkan `Test R²` melonjak jauh lebih besar (`0,6975` → `0,7670`, `+0,0695`) dan `Test RMSE` turun tajam (`Rp318.017` → `Rp253.957`, `-Rp64.060`), terutama karena **himpunan data uji ikut berubah** (`1.869 → 1.839` baris; baris rumah `kontrakan` yang mahal dan sulit ditebak ikut keluar).
- **v3 → v4 (data identik kos-saja, +2 fitur kampus):** pada pembagian data kos-saja yang 100% identik (`7.470` latih / `1.839` uji), seluruh metrik CV maupun uji membaik konsisten — `CV R²` naik tipis **`0,7321` → `0,7348`** (`+0,0026`), `CV MAE` turun **`Rp185.284` → `Rp184.072`**, `CV MAPE` turun **`17,16%` → `17,10%`**, `Test R²` naik **`0,7670` → `0,7728`** (`+0,0057`), `Test MAE` turun **`Rp167.887` → `Rp166.656`**, dan `Test RMSE` turun **`Rp253.957` → `Rp250.805`**.
- **Perkiraan kinerja utama & varians CV:** **`CV R²` (`0,7348`, `CV MAE Rp184.072`, `CV MAPE 17,10%`) dipakai sebagai perkiraan kinerja utama**, bukan `Test R²` (`0,7728`). **Simpangan baku CV v4 (`±0,0253`)** tetap lebih lebar dibanding v2 (`±0,0041`) maupun v1 (`±0,0104`), sama seperti v3 (`±0,0248`), akibat sebagian kecil kamar kost eksklusif bertarif tinggi di data latih. Target `R² > 0,80` pada data uji tetap **BELUM TERCAPAI** (`Test R² = 0,7728`, `-0,0272` di bawah `0,80`).

---

## Iterasi 4 — Fitur Jarak ke Kampus (Aktif, 2 Desember 2026)

### 4.1 Lingkungan, Log, dan Audit Artefak Iterasi 4

- **Perintah pipeline resmi Iterasi 4 (dijalankan sekali dengan gerbang `--baseline-eval` terhadap v3):**
  ```powershell
  cd ml
  .venv\Scripts\python -m pipelines.price_prediction --data <path-eksternal>\kos_surabaya_clean.csv --baseline-eval artifacts\price-eval-v3.json
  ```
- **Log tersimpan di scratchpad (`F:\kost-scratch\`):**
  - `log-749-pytest-v4-pre.txt` & `log-750-pytest-v4-fix.txt` — `pytest` pra-run resmi (sesudah penyesuaian asersi `iteration == 4`, seluruh test lulus)
  - `log-751-price-v4-official.txt` — eksekusi resmi pipeline Iterasi 4: `EXIT=0`, `CV R² 0,7321 → 0,7348 (delta=+0,0026) => KANDIDAT MENGGANTIKAN AKTIF`
- **Fitur Iterasi 4 (`86` masukan → `88` terolah):** `84` masukan v3 + `nearest_campus` (kategorikal, 8 kampus Surabaya: `ITS`, `UBAYA`, `UINSA`, `UK_Petra`, `UNAIR_B`, `UNAIR_C`, `UNESA_Ketintang`, `UPN_Veteran`) + `dist_nearest_campus_km` (numerik, jarak garis lurus km) + `2` lokasi turunan.
- **Audit privasi artefak (`ml/artifacts/`):**
  - `price-model.joblib` (`758.999` byte, `compress=3`): atribut `LocationFeatureTransformer` terverifikasi hanya menyimpan **5 atribut agregat** (`31` centroid kecamatan, `global_centroid_`, `grid_origin_lat_`, `grid_origin_lon_`, `grid_counts_` `(76, 86)` total `7.470`), **0 koordinat iklan individual dan 0 `group_id`**.
  - Arsip v3 tersimpan utuh byte-per-byte: `price-eval-v3.json` (SHA-256 `C314452A9B6ED372...`) dan `price-model-meta-v3.json` (SHA-256 `7A7DF3883209A4FA...`).

### 4.2 Tabel Perbandingan 8 Konfigurasi Iterasi 4 (CV 5-Fold `GroupKFold` vs Data Uji)

Seluruh angka dari `ml/artifacts/price-eval.json` (`7.470` latih / `1.839` uji kos-saja, `seed = 42`).

| Konfigurasi | Skala target | Parameter terbaik (CV latih) | CV `R²` (`mean ± std`) | Test `R²` | CV `MAE` (Rp) | Test `MAE` (Rp) | CV `MAPE` (%) | Test `MAPE` (%) | CV `RMSE` (Rp) | Test `RMSE` (Rp) |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `baseline_subdistrict_median_raw` | `raw` | — | `-0.0631 ± 0.0156` | `-0.0374` | `422.768 ± 4.454` | `392.860` | `40.08 ± 1.11` | `37.68` | `585.153 ± 15.230` | `535.864` |
| `baseline_subdistrict_median_log` | `log` | — | `-0.0631 ± 0.0156` | `-0.0374` | `422.768 ± 4.454` | `392.861` | `40.08 ± 1.10` | `37.68` | `585.157 ± 15.231` | `535.871` |
| `ridge_raw` | `raw` | `alpha=50.0` | `0.6952 ± 0.0271` | `0.7160` | `206.345 ± 3.733` | `195.844` | `20.17 ± 0.44` | `19.85` | `313.454 ± 22.846` | `280.382` |
| `ridge_log` | `log` | `alpha=10.0` | `0.6952 ± 0.0265` | `0.7270` | `197.412 ± 3.566` | `180.738` | `18.14 ± 0.37` | `17.28` | `313.439 ± 22.615` | `274.896` |
| `random_forest_raw` | `raw` | `max_depth=20, min_samples_leaf=2, max_features=0.5` | `0.7216 ± 0.0227` | `0.7522` | `188.714 ± 2.542` | `177.028` | `18.18 ± 0.29` | `17.63` | `299.614 ± 21.204` | `261.916` |
| `random_forest_log` | `log` | `max_depth=20, min_samples_leaf=2, max_features=0.5` | `0.7144 ± 0.0223` | `0.7552` | `185.650 ± 2.720` | `172.515` | `17.10 ± 0.29` | `16.49` | `303.469 ± 20.879` | `260.323` |
| `hist_gradient_boosting_raw` | `raw` | `lr=0.05, max_leaf_nodes=31, min_samples_leaf=20, max_iter=300, l2=1.0` | `0.7324 ± 0.0210` | `0.7650` | `188.144 ± 3.939` | `172.748` | `17.98 ± 0.34` | `17.27` | `293.771 ± 20.669` | `255.062` |
| **`hist_gradient_boosting_log` (terpilih, aktif)** | **`log`** | **`lr=0.05, max_leaf_nodes=31, min_samples_leaf=10, max_iter=500, l2=5.0`** | **`0.7348 ± 0.0253`** | **`0.7728`** | **`184.072 ± 4.584`** | **`166.656`** | **`17.10 ± 0.49`** | **`16.19`** | **`292.384 ± 22.404`** | **`250.805`** |

### 4.3 Analisis Galat & *Permutation Importance* Iterasi 4 (`hist_gradient_boosting_log`)

#### Galat per Rentang Harga Bulanan (`n = 1.839`)

| Rentang harga aktual | Jumlah (`n`) | `MAE` (Rp) | Median galat absolut (Rp) | `MAPE` (%) | `RMSE` (Rp) | Bias `mean(pred - aktual)` (Rp) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `< Rp750.000` | `553` | `102.198` | `78.984` | `19.44` | `143.542` | `+64.329` |
| `Rp750.000 – < Rp1.250.000` | `676` | `151.620` | `115.846` | `15.97` | `200.147` | `+22.588` |
| `Rp1.250.000 – < Rp2.000.000` | `483` | `186.306` | `147.221` | `12.31` | `241.652` | `-51.367` |
| `>= Rp2.000.000` | `127` | `452.628` | `310.857` | `18.01` | `621.147` | `-384.903` |

#### Top 15 *Permutation Importance* Iterasi 4 (`86` Fitur Input, Pasca-Kunci)

| Peringkat | Fitur | Penurunan `R²` rata-rata | Simpangan baku |
| ---: | --- | ---: | ---: |
| 1 | `fac_room_ac` | `0.5070` | `0.0158` |
| 2 | `size_m2` | `0.0463` | `0.0048` |
| 3 | `fac_bath_air_panas` | `0.0421` | `0.0049` |
| 4 | `latitude` | `0.0360` | `0.0020` |
| 5 | `fac_park_parkir_mobil` | `0.0247` | `0.0040` |
| 6 | `longitude` | `0.0181` | `0.0040` |
| 7 | `electricity_included` | `0.0144` | `0.0024` |
| 8 | `fac_bath_k_mandi_luar` | `0.0133` | `0.0016` |
| 9 | `fac_bath_k_mandi_dalam` | `0.0110` | `0.0019` |
| 10 | `subdistrict` | `0.0098` | `0.0013` |
| 11 | `fac_room_tv` | `0.0087` | `0.0008` |
| 12 | `dist_nearest_campus_km` | `0.0085` | `0.0011` |
| 13 | `fac_bath_shower` | `0.0080` | `0.0008` |
| 14 | `gender` | `0.0067` | `0.0025` |
| 15 | `fac_bath_kloset_jongkok` | `0.0064` | `0.0019` |

`dist_nearest_campus_km` langsung masuk peringkat **#12** (`0,0085 ± 0,0011`), sedangkan pada rincian `top_by_group.share_park_near` (di luar `fac_share_k_mandi_luar` & `fac_share_wifi` yang sudah terpetakan dari fasilitas kamar), 8 teratas adalah `fac_park_parkir_mobil` (`0,0247`), `fac_share_r_jemur` (`0,0039`), `fac_share_dispenser` (`0,0031`), `fac_near_mini_market_warung_kelontong` (`0,0027`), `fac_share_r_tamu` (`0,0018`), `fac_share_tv` (`0,0017`), `fac_share_r_cuci` (`0,0016`), dan `fac_park_parkir_motor` (`0,0016`).

---

## Arsip Iterasi 3 — Cakupan Khusus Kamar Kost Tanpa `kontrakan` (`ml/artifacts/price-eval-v3.json`)

### 3.1 Lingkungan, Penyaringan Baris, Log, dan Audit Artefak Iterasi 3

- **Perintah pipeline resmi Iterasi 3 (dijalankan sekali, tanpa `--baseline-eval` sesuai `PP14`):**
  ```powershell
  cd ml
  .venv\Scripts\python -m pipelines.price_prediction --data <path-eksternal>\kos_surabaya_clean.csv
  ```
- **Log tersimpan di scratchpad (`F:\kost-scratch\`):**
  - `log-741-ml-pytest-v3-pre.txt` — `pytest -v` penuh di `ml/` (pra-run resmi): `241 passed` (`254,98 dtk`, termasuk gerbang baru `test_kontrakan_rows_are_excluded_from_train_and_test`)
  - `log-742-price-prediction-v3-official.txt` — eksekusi resmi pipeline Iterasi 3: `EXIT=0`, durasi `896,42 dtk`
  - `log-743-ml-pytest-v3-post.txt` — `pytest -v` penuh di `ml/` (pasca-run resmi): `241 passed` (`256,93 dtk`)
- **Penyaringan baris bertahap Iterasi 3 (`PP13`, `0` baris kontrakan di latih maupun uji):**

| Tahap | Jumlah | Keterangan |
| --- | ---: | --- |
| Baris mentah CSV | `9.500` | `158` kolom (SHA-256 identik dengan v1/v2) |
| **Tahap 1 — Dibuang: `property_category = kontrakan`** | **`102`** | Tersisa `9.398` baris `kos` (`14` kontrakan juga bertanda flag kualitas; dampak bersih terhadap `9.397` di v1/v2 adalah `-88` baris) |
| Tahap 2 — Dibuang: `price_monthly` tidak valid (`<= 0`/NaN) | `0` | Tersisa `9.398` |
| Tahap 3 — Bertanda `flag_price_any` / `flag_size_invalid` / `flag_coord_invalid` (koordinat kosong) | `32` / `35` / `22` (`22`) | Gabungan unik dibuang: **`89`** baris |
| **Baris valid tersisa (kos-saja)** | **`9.309`** | **`8.429` `group_id` unik**, `kontrakan_excluded = true` |
| **Data latih (80% grup, `seed = 42`)** | **`7.470`** | **`6.743` grup**, `kontrakan_in_train = 0` (median `Rp975.000`, p25 `Rp700.000`, p75 `Rp1.500.000`, p99 `Rp3.000.000`, maks `Rp9.500.000`) |
| **Data uji (20% grup, `seed = 42`, dibuka sekali)** | **`1.839`** | **`1.686` grup**, `kontrakan_in_test = 0`, `0` tumpang tindih `group_id` |

- **Audit privasi artefak (`ml/artifacts/`):**
  - `price-model.joblib` (`742.667` byte, `compress=3`, `TransformedTargetRegressor` → `Pipeline` `hist_gradient_boosting_log`): atribut `LocationFeatureTransformer` terverifikasi hanya menyimpan **5 atribut statistik agregat** (`subdistrict_centroids_` untuk `31` kecamatan, `global_centroid_`, `grid_origin_lat_`, `grid_origin_lon_`, `grid_counts_` matriks `int32` berukuran `76 × 86` dengan `1.727` sel non-nol dan total cacah `7.470`). **Nol koordinat iklan individual dan nol `group_id` tersimpan** (`stores_individual_coordinates = false`, `stores_group_ids = false`).
  - `price-model-meta.json` (`7.167` byte), `price-eval.json` (`26.671` byte), arsip v2 `price-eval-v2.json` (`27.270` byte, SHA-256 `63aa84df21c6c427...`) & `price-model-meta-v2.json` (`7.036` byte, SHA-256 `5d9b8316acfd3208...`), arsip v1 `price-eval-v1.json` (`21.832` byte) & `price-model-meta-v1.json` (`6.479` byte): pemindaian URL/judul/path lokal/`group_id` menghasilkan `0` temuan (`ARTIFACT_LEAK_HITS = 0`).
  - Tidak ada endpoint baru di `kost-ml`, tidak ada perubahan `docs/openapi.json`, tidak ada perubahan `ml/requirements.txt` atau `web/`, dan tidak ada deploy.

### 3.2 Tabel Perbandingan 8 Konfigurasi Iterasi 3 (CV 5-Fold `GroupKFold` vs Data Uji)

Fitur (`84` masukan + `2` lokasi turunan = `86`), aturan split, dan grid hyperparameter 100% sama dengan Iterasi 2. Seluruh angka dari `ml/artifacts/price-eval.json`.

| Konfigurasi | Skala target | Parameter terbaik (CV latih) | CV `R²` (`mean ± std`) | Test `R²` | CV `MAE` (Rp) | Test `MAE` (Rp) | CV `MAPE` (%) | Test `MAPE` (%) | CV `RMSE` (Rp) | Test `RMSE` (Rp) |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `baseline_subdistrict_median_raw` | `raw` | — | `-0.0631 ± 0.0156` | `-0.0374` | `422.768 ± 4.454` | `392.860` | `40.08 ± 1.11` | `37.68` | `585.153 ± 15.230` | `535.864` |
| `baseline_subdistrict_median_log` | `log` | — | `-0.0631 ± 0.0156` | `-0.0374` | `422.768 ± 4.454` | `392.861` | `40.08 ± 1.10` | `37.68` | `585.157 ± 15.231` | `535.871` |
| `ridge_raw` | `raw` | `alpha=50.0` | `0.6926 ± 0.0281` | `0.7103` | `207.179 ± 4.145` | `197.585` | `20.20 ± 0.49` | `20.01` | `314.759 ± 23.211` | `283.192` |
| `ridge_log` | `log` | `alpha=10.0` | `0.6921 ± 0.0274` | `0.7208` | `198.411 ± 3.763` | `182.300` | `18.20 ± 0.41` | `17.42` | `315.033 ± 22.983` | `277.975` |
| `random_forest_raw` | `raw` | `max_depth=None, min_samples_leaf=5, max_features=0.5` | `0.7231 ± 0.0224` | `0.7505` | `189.197 ± 3.199` | `178.085` | `18.18 ± 0.34` | `17.73` | `298.825 ± 21.113` | `262.773` |
| `random_forest_log` | `log` | `max_depth=20, min_samples_leaf=2, max_features=0.5` | `0.7159 ± 0.0199` | `0.7574` | `185.399 ± 1.971` | `171.559` | `17.08 ± 0.24` | `16.41` | `302.647 ± 19.671` | `259.134` |
| `hist_gradient_boosting_raw` | `raw` | `lr=0.05, max_leaf_nodes=31, min_samples_leaf=20, max_iter=300, l2=1.0` | `0.7300 ± 0.0213` | `0.7620` | `188.691 ± 3.632` | `174.602` | `18.03 ± 0.37` | `17.42` | `295.102 ± 20.837` | `256.647` |
| **`hist_gradient_boosting_log` (terpilih, aktif)** | **`log`** | **`lr=0.05, max_leaf_nodes=31, min_samples_leaf=20, max_iter=500, l2=5.0`** | **`0.7321 ± 0.0248`** | **`0.7670`** | **`185.284 ± 5.077`** | **`167.887`** | **`17.16 ± 0.52`** | **`16.29`** | **`293.826 ± 22.100`** | **`253.957`** |

### 3.3 Analisis Galat Model Terpilih Iterasi 3 (`hist_gradient_boosting_log`) pada Data Uji

#### Per Rentang Harga Bulanan (`n = 1.839`)

| Rentang harga aktual | Jumlah (`n`) | `MAE` (Rp) | Median galat absolut (Rp) | `MAPE` (%) | `RMSE` (Rp) | Bias `mean(pred - aktual)` (Rp) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `< Rp750.000` | `553` | `101.876` | `79.822` | `19.39` | `144.205` | `+65.577` |
| `Rp750.000 – < Rp1.250.000` | `676` | `153.286` | `117.861` | `16.15` | `204.838` | `+26.364` |
| `Rp1.250.000 – < Rp2.000.000` | `483` | `188.698` | `150.454` | `12.46` | `245.925` | `-51.904` |
| `>= Rp2.000.000` | `127` | `453.889` | `320.023` | `18.09` | `624.500` | `-377.185` |

Seluruh empat rentang harga membaik dibanding v1/v2 (terutama `< Rp750.000` dan `>= Rp2.000.000`), namun pola bias sistematis yang wajar tetap tampak: model agak melebihkan harga pada kost termurah (`+Rp65.577`) dan masih meremehkan kost premium `>= Rp2.000.000` (`bias = -Rp377.185`, `RMSE = Rp624.500`) karena faktor fisik/interior tidak tercatat.

#### Per `subdistrict` pada Data Uji (`min_support = 20`; `21` kecamatan memenuhi syarat, `10` kecamatan dengan total `108` baris di bawah ambang)

| Kecamatan | `n` | Median aktual (Rp) | `MAE` (Rp) | `MAPE` (%) | `RMSE` (Rp) | `R²` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Gubeng | `259` | `900.000` | `176.542` | `16.71` | `254.289` | `0.7951` |
| Sukolilo | `258` | `942.500` | `155.754` | `14.93` | `241.498` | `0.7559` |
| Rungkut | `156` | `1.100.000` | `153.662` | `14.90` | `221.513` | `0.7772` |
| Wonokromo | `114` | `800.000` | `147.555` | `17.16` | `194.167` | `0.8574` |
| Mulyorejo | `104` | `1.350.000` | `209.655` | `16.32` | `331.138` | `0.6724` |
| Wonocolo | `94` | `950.000` | `170.878` | `16.61` | `222.133` | `0.7442` |
| Dukuh Pakis | `82` | `1.150.000` | `184.254` | `14.90` | `258.160` | `0.8219` |
| Sawahan | `79` | `900.000` | `189.582` | `17.81` | `271.151` | `0.7966` |
| Tambaksari | `73` | `850.000` | `159.950` | `15.07` | `324.223` | `0.5365` |
| Gayungan | `59` | `1.000.000` | `192.444` | `21.72` | `285.730` | `0.7247` |
| Gunung Anyar | `59` | `1.000.000` | `136.308` | `12.82` | `212.913` | `0.7087` |
| Sambikerep | `58` | `1.000.000` | `162.414` | `14.52` | `230.033` | `0.8363` |
| Tenggilis Mejoyo | `57` | `1.050.000` | `180.040` | `15.20` | `302.056` | `0.6823` |
| Tegalsari | `50` | `750.000` | `139.390` | `16.55` | `191.049` | `0.8357` |
| Lakarsantri | `45` | `800.000` | `160.320` | `17.94` | `233.356` | `0.7105` |
| Sukomanunggal | `45` | `900.000` | `231.372` | `20.02` | `323.501` | `0.7770` |
| Wiyung | `41` | `900.000` | `135.342` | `13.46` | `169.923` | `0.7754` |
| Jambangan | `33` | `1.400.000` | `185.233` | `15.82` | `228.825` | `0.7305` |
| Krembangan | `23` | `700.000` | `145.321` | `15.09` | `342.605` | `-0.3847` |
| Bubutan | `21` | `750.000` | `177.216` | `20.62` | `228.852` | `0.6570` |
| Karang Pilang | `21` | `950.000` | `125.831` | `12.56` | `184.771` | `0.8495` |

*(Catatan: di `Krembangan`, meski `MAE = Rp145.321` dan `MAPE = 15,09%` wajar, sampel uji yang kecil `n = 23` dengan sebaran harga sempit membuat satu galat besar menghasilkan `R² = -0,3847`.)*

### 3.4 Pentingnya Fitur Iterasi 3 (*Permutation Importance*, Pasca-Kunci)

#### Lapis 1 — 84 Fitur Input Mentah (`scoring="r2"`, `n_repeats=10`, `seed=42`)

| Peringkat | Fitur | Penurunan `R²` rata-rata | Simpangan baku |
| ---: | --- | ---: | ---: |
| 1 | `fac_room_ac` | `0.4969` | `0.0169` |
| 2 | `size_m2` | `0.0454` | `0.0051` |
| 3 | `fac_bath_air_panas` | `0.0386` | `0.0052` |
| 4 | `latitude` | `0.0385` | `0.0021` |
| 5 | `longitude` | `0.0254` | `0.0030` |
| 6 | `fac_park_parkir_mobil` | `0.0231` | `0.0040` |
| 7 | `electricity_included` | `0.0153` | `0.0025` |
| 8 | `fac_bath_k_mandi_luar` | `0.0142` | `0.0014` |
| 9 | `fac_room_tv` | `0.0093` | `0.0009` |
| 10 | `fac_bath_k_mandi_dalam` | `0.0092` | `0.0021` |
| 11 | `fac_bath_ember_mandi` | `0.0077` | `0.0006` |
| 12 | `fac_bath_shower` | `0.0076` | `0.0012` |
| 13 | `fac_bath_kloset_jongkok` | `0.0072` | `0.0016` |
| 14 | `gender` | `0.0058` | `0.0023` |
| 15 | `subdistrict` | `0.0052` | `0.0015` |

#### Lapis 2 — Rincian Fitur Lokasi pada 86 Fitur Pasca-`LocationFeatureTransformer` (`PP12`)

| Fitur lokasi | Penurunan `R²` rata-rata | Simpangan baku | Keterangan |
| --- | ---: | ---: | --- |
| `latitude` | `0.0248` | `0.0031` | Peringkat #4 keseluruhan pasca-lokasi |
| `listing_density_1km` | `0.0102` | `0.0024` | Peringkat #8 keseluruhan pasca-lokasi |
| `longitude` | `0.0078` | `0.0027` | Peringkat #11 keseluruhan pasca-lokasi |
| `dist_to_subdistrict_center_km` | `0.0033` | `0.0026` | Pengaruh kecil dibanding koordinat dan kepadatan |
| `subdistrict` | `0.0006` | `0.0017` | Sinyal lokasi mayoritas terserap koordinat kontinu & kepadatan |

---

## Arsip Iterasi 2 — Fitur Lokasi Anti-Bocor (`ml/artifacts/price-eval-v2.json`)

> **Catatan historis Iterasi 2:** *iterasi kedua pada pembagian data yang sama dengan Iterasi 1 (`9.397` baris termasuk `88` kontrakan); data uji sudah pernah dibuka di iterasi 1; perubahan fitur ditetapkan dari alasan domain, bukan dari skor uji.* Pada Iterasi 2, CV `R²` naik dari `0,7152 ± 0,0104` (v1) ke `0,7281 ± 0,0041` (v2, `+0,0129`), sehingga v2 sempat menggantikan v1 sebelum digantikan v3 karena perbaikan cakupan kos-saja.

### 2.1 Lingkungan, Log, dan Audit Artefak Iterasi 2

- **Perintah pipeline resmi Iterasi 2 (dijalankan sekali):**
  ```powershell
  cd ml
  .venv\Scripts\python -m pipelines.price_prediction --data <path-eksternal>\kos_surabaya_clean.csv --baseline-eval artifacts\price-eval-v1.json
  ```
- **Log tersimpan di scratchpad (`F:\kost-scratch\`):**
  - `log-732-ml-pytest-v2-pre.txt` — `pytest -v` penuh di `ml/` (pra-run resmi): `234 passed` (`247,34 dtk`, termasuk 4 uji sintetis baru Iterasi 2)
  - `log-733-price-prediction-v2-official.txt` — eksekusi resmi pipeline Iterasi 2: `EXIT=0`, durasi `895,1 dtk`
  - `log-734-ml-pytest-v2-post.txt` — `pytest -v` penuh di `ml/` (pasca-run resmi): `234 passed` (`252,18 dtk`)
  - `log-735-web-unit-v2-final.txt` — `npm test` di `web/` (verifikasi penjaga lintas layanan & `evidence-map.test.ts`): `73/73` berkas, `1.234/1.234` test lulus (`9,00 dtk`, `0` crash `0xC0000409`)
- **Fitur Iterasi 2 (`84` masukan → `86` terolah, `forbidden_columns_verified = true`):**
  - `82` fitur v1 + `latitude` dan `longitude` (sesudah baris `flag_coord_invalid` dibuang) + `2` fitur lokasi turunan di dalam `LocationFeatureTransformer` (di-fit hanya pada data latih per fold):
    1. `dist_to_subdistrict_center_km`: jarak haversine (km) ke median `(lat, lon)` kecamatan dari data fit (cadangan median global data fit untuk kecamatan tak dikenal);
    2. `listing_density_1km`: jumlah iklan latih dalam radius `1,0 km` melalui matriks histogram sel grid spasial 2D berkuantisasi (`cell_size_deg = 0,0025°` ≈ `278 m × 276 m`), tanpa menghitung baris dengan `group_id` yang sama pada `fit_transform`.
- **Audit privasi artefak (`ml/artifacts/`):**
  - `price-model.joblib` (`453.302` byte, `compress=3`): atribut `LocationFeatureTransformer` terverifikasi hanya menyimpan 5 atribut statistik agregat (`subdistrict_centroids_` untuk `31` kecamatan, `global_centroid_`, `grid_origin_lat_`, `grid_origin_lon_`, `grid_counts_` matriks `int32` berukuran `77 × 91` dengan `1.733` sel non-nol dan total cacah `7.528`). **Nol koordinat iklan individual dan nol `group_id` tersimpan** (`stores_individual_coordinates = false`, `stores_group_ids = false`).
  - `price-model-meta.json` (`7.036` byte), `price-eval.json` (`27.270` byte), arsip `price-eval-v1.json` (`21.832` byte), `price-model-meta-v1.json` (`6.479` byte): pemindaian URL/judul/path lokal/`group_id` menghasilkan `0` temuan (`ARTIFACT_LEAK_HITS = 0`).
  - Tidak ada endpoint baru di `kost-ml`, tidak ada perubahan `docs/openapi.json`, tidak ada perubahan `ml/requirements.txt` atau `web/`, dan tidak ada deploy.

### 2.2 Tabel Perbandingan 8 Konfigurasi Iterasi 2 (CV 5-Fold `GroupKFold` vs Data Uji)

Grid `HistGradientBoostingRegressor` diperluas menjadi **24 kombinasi** (superset ketat 8 kombinasi v1: `lr ∈ {0.05, 0.1}` × `max_leaf_nodes ∈ {31, 63}` × `min_samples_leaf ∈ {10, 20}` × `(max_iter, l2_regularization) ∈ {(300, 1.0), (500, 1.0), (500, 5.0)}`). Grid baseline, `Ridge`, dan `RandomForestRegressor` tetap identik dengan v1. Seluruh angka dari `ml/artifacts/price-eval.json`.

| Konfigurasi | Skala target | Parameter terbaik (CV latih) | CV `R²` (`mean ± std`) | Test `R²` | CV `MAE` (Rp) | Test `MAE` (Rp) | CV `MAPE` (%) | Test `MAPE` (%) | CV `RMSE` (Rp) | Test `RMSE` (Rp) |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `baseline_subdistrict_median_raw` | `raw` | — | `-0.0624 ± 0.0238` | `-0.0616` | `421.333 ± 11.205` | `422.523` | `39.71 ± 1.60` | `38.70` | `581.819 ± 15.675` | `595.766` |
| `baseline_subdistrict_median_log` | `log` | — | `-0.0624 ± 0.0238` | `-0.0617` | `421.335 ± 11.204` | `422.524` | `39.71 ± 1.60` | `38.69` | `581.825 ± 15.678` | `595.780` |
| `ridge_raw` | `raw` | `alpha=10.0` | `0.6725 ± 0.0070` | `0.6657` | `214.391 ± 4.264` | `209.734` | `21.05 ± 0.78` | `20.05` | `323.170 ± 12.276` | `334.320` |
| `ridge_log` | `log` | `alpha=0.1` | `0.6680 ± 0.0066` | `0.6811` | `204.067 ± 3.008` | `196.839` | `18.80 ± 0.64` | `17.65` | `325.357 ± 12.068` | `326.532` |
| `random_forest_raw` | `raw` | `max_depth=20, min_samples_leaf=2, max_features=0.5` | `0.7137 ± 0.0114` | `0.6849` | `194.749 ± 3.486` | `190.642` | `18.91 ± 0.38` | `17.93` | `302.160 ± 13.438` | `324.552` |
| `random_forest_log` | `log` | `max_depth=20, min_samples_leaf=2, max_features=0.5` | `0.7026 ± 0.0164` | `0.6862` | `190.849 ± 4.027` | `185.364` | `17.61 ± 0.39` | `16.57` | `307.941 ± 16.120` | `323.889` |
| **`hist_gradient_boosting_raw` (terpilih, aktif)** | **`raw`** | **`lr=0.05, max_leaf_nodes=31, min_samples_leaf=10, max_iter=300, l2=1.0`** | **`0.7281 ± 0.0041`** | **`0.6975`** | **`191.656 ± 3.152`** | **`189.922`** | **`18.65 ± 0.49`** | **`17.89`** | **`294.345 ± 8.183`** | **`318.017`** |
| `hist_gradient_boosting_log` | `log` | `lr=0.05, max_leaf_nodes=63, min_samples_leaf=10, max_iter=500, l2=5.0` | `0.7223 ± 0.0101` | `0.7127` | `188.462 ± 2.663` | `182.786` | `17.66 ± 0.37` | `16.63` | `297.470 ± 11.022` | `309.931` |

### 2.3 Analisis Galat Model Terpilih Iterasi 2 (`hist_gradient_boosting_raw`) pada Data Uji

#### Per Rentang Harga Bulanan (`n = 1.869`)

| Rentang harga aktual | Jumlah (`n`) | `MAE` (Rp) | Median galat absolut (Rp) | `MAPE` (%) | `RMSE` (Rp) | Bias `mean(pred - aktual)` (Rp) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `< Rp750.000` | `545` | `123.393` | `87.007` | `23.04` | `178.133` | `+100.130` |
| `Rp750.000 – < Rp1.250.000` | `646` | `164.508` | `122.541` | `17.27` | `232.898` | `+34.207` |
| `Rp1.250.000 – < Rp2.000.000` | `535` | `198.967` | `152.393` | `12.80` | `273.979` | `-37.147` |
| `>= Rp2.000.000` | `143` | `524.446` | `404.940` | `20.02` | `821.595` | `-435.339` |

Dibanding v1, galat pada dua segmen menengah (`Rp750.000–< Rp1.250.000` dan `Rp1.250.000–< Rp2.000.000`, `63,2%` data uji) membaik (`MAE` turun `-Rp3.925` dan `-Rp6.876`; `MAPE` turun ke `17,27%` dan `12,80%`), sementara segmen `>= Rp2.000.000` masih menjadi sumber galat kuadrat terbesar (`bias = -Rp435.339`, `RMSE = Rp821.595`).

#### Per `subdistrict` pada Data Uji (`min_support = 20`; `21` kecamatan memenuhi syarat, `10` kecamatan dengan total `104` baris di bawah ambang)

| Kecamatan | `n` | Median aktual (Rp) | `MAE` (Rp) | `MAPE` (%) | `RMSE` (Rp) | `R²` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Gubeng | `256` | `850.000` | `171.948` | `15.99` | `271.705` | `0.7836` |
| Sukolilo | `241` | `1.000.000` | `181.916` | `16.95` | `271.898` | `0.7071` |
| Rungkut | `173` | `1.149.999` | `182.468` | `16.86` | `286.442` | `0.6100` |
| Mulyorejo | `119` | `1.500.000` | `217.934` | `15.97` | `328.807` | `0.7001` |
| Wonokromo | `105` | `850.000` | `156.042` | `15.69` | `215.547` | `0.7528` |
| Sawahan | `96` | `950.000` | `206.992` | `19.40` | `293.953` | `0.8176` |
| Tambaksari | `90` | `1.000.000` | `204.378` | `20.99` | `276.316` | `0.6589` |
| Dukuh Pakis | `87` | `900.000` | `172.664` | `17.62` | `242.637` | `0.8312` |
| Wonocolo | `75` | `900.000` | `189.120` | `19.57` | `251.678` | `0.7751` |
| Tenggilis Mejoyo | `64` | `1.100.000` | `224.327` | `19.58` | `370.963` | `0.6083` |
| Sambikerep | `62` | `1.200.000` | `206.268` | `16.72` | `305.613` | `0.7880` |
| Gayungan | `59` | `1.300.000` | `198.488` | `16.91` | `266.134` | `0.7249` |
| Gunung Anyar | `58` | `1.075.000` | `184.227` | `19.90` | `278.943` | `0.4574` |
| Tegalsari | `47` | `900.000` | `300.733` | `20.70` | `964.607` | `0.4525` |
| Wiyung | `47` | `900.000` | `218.241` | `23.65` | `396.906` | `0.3089` |
| Sukomanunggal | `37` | `850.000` | `181.611` | `18.97` | `226.371` | `0.8193` |
| Lakarsantri | `35` | `800.000` | `169.218` | `17.55` | `241.076` | `0.6408` |
| Jambangan | `34` | `1.100.000` | `231.149` | `21.10` | `286.707` | `0.6529` |
| Karang Pilang | `30` | `775.000` | `132.415` | `17.47` | `195.034` | `0.8428` |
| Krembangan | `27` | `950.000` | `188.420` | `15.22` | `308.467` | `0.5405` |
| Bubutan | `23` | `750.000` | `150.151` | `16.38` | `227.644` | `0.8432` |

### 2.4 Pentingnya Fitur Iterasi 2 (*Permutation Importance*, Pasca-Kunci)

#### Lapis 1 — 84 Fitur Input Mentah (sebanding langsung dengan v1; `scoring="r2"`, `n_repeats=10`, `seed=42`)

| Peringkat | Fitur | Penurunan `R²` rata-rata | Simpangan baku |
| ---: | --- | ---: | ---: |
| 1 | `fac_room_ac` | `0.4517` | `0.0198` |
| 2 | `latitude` | `0.0352` | `0.0059` |
| 3 | `fac_bath_air_panas` | `0.0352` | `0.0094` |
| 4 | `size_m2` | `0.0322` | `0.0058` |
| 5 | `fac_park_parkir_mobil` | `0.0244` | `0.0045` |
| 6 | `electricity_included` | `0.0177` | `0.0038` |
| 7 | `longitude` | `0.0167` | `0.0025` |
| 8 | `gender` | `0.0134` | `0.0070` |
| 9 | `fac_bath_k_mandi_dalam` | `0.0116` | `0.0017` |
| 10 | `fac_bath_shower` | `0.0102` | `0.0019` |
| 11 | `fac_share_r_tamu` | `0.0092` | `0.0029` |
| 12 | `fac_bath_k_mandi_luar` | `0.0065` | `0.0011` |
| 13 | `fac_room_tv` | `0.0053` | `0.0019` |
| 14 | `fac_room_kursi` | `0.0045` | `0.0011` |
| 15 | `subdistrict` | `0.0043` | `0.0019` |

#### Lapis 2 — Rincian Fitur Lokasi pada 86 Fitur Pasca-`LocationFeatureTransformer` (`PP12`)

| Fitur lokasi | Penurunan `R²` rata-rata | Simpangan baku | Keterangan |
| --- | ---: | ---: | --- |
| `latitude` | `0.0232` | `0.0038` | Peringkat #5 keseluruhan pasca-lokasi |
| `longitude` | `0.0101` | `0.0020` | Peringkat #10 keseluruhan pasca-lokasi |
| `listing_density_1km` | `0.0067` | `0.0017` | Peringkat #12 keseluruhan pasca-lokasi |
| `subdistrict` | `0.0022` | `0.0014` | Sebagian besar sinyal lokasi kini diserap koordinat kontinu |
| `dist_to_subdistrict_center_km` | `0.0015` | `0.0018` | Pengaruh kecil (dalam rentang simpangan baku) |

---

## Arsip Iterasi 1 (Pembanding — `ml/artifacts/price-eval-v1.json`)

## 1. Lingkungan dan Ringkasan Run (Iterasi 1)

- **Python & paket (`ml/.venv`):** Python `3.12.10`, `scikit-learn==1.9.1`, `numpy==2.5.5`, `scipy==1.18.1`, `joblib==1.6.0`, `pandas==3.1.2` (hanya di `ml/requirements-dev.txt`; `ml/requirements.txt` dan image `kost-ml` tidak berubah), `python-dateutil==4.0.0`, `tzdata==2026.6`.
- **Perintah pipeline resmi (dijalankan sekali):**
  ```powershell
  cd ml
  .venv\Scripts\python -m pipelines.price_prediction --data <path-eksternal>\kos_surabaya_clean.csv
  ```
- **Seed tetap:** `42`.
- **Log tersimpan di scratchpad (`F:\kost-scratch\`):**
  - `log-725-governance-boundaries.txt` — `pytest tests/test_boundaries.py`: `16 passed` (`8.22s`, commit tata kelola `3a8ebb3`)
  - `log-726-pip-install-pandas.txt` — `pip install -r requirements-dev.txt` + `pip check` (`0` masalah)
  - `log-727-ml-deps-guards.txt` — `pytest tests/test_requirements.py tests/test_dockerfile.py tests/test_gcloudignore.py tests/test_boundaries.py`: `56 passed` (`23.62s`)
  - `log-728-ml-pytest-price.txt` — `pytest -v` penuh di `ml/`: `230 passed` (`162.30s`)
  - `log-729-price-prediction-official.txt` — eksekusi resmi pipeline `pipelines.price_prediction`: `EXIT=0`, durasi `218,74 dtk`
- **Artefak keluaran di `ml/artifacts/`:**
  - `price-model.joblib` (`409.823` byte, `compress=3`, hanya model pemenang)
  - `price-model-meta.json` (`6.479` byte)
  - `price-eval.json` (`21.832` byte)
  - Tidak ada endpoint baru di `kost-ml`, tidak ada perubahan `docs/openapi.json` (`test_no_price_prediction_endpoint_is_registered` lulus), tidak ada perubahan `web/`, dan tidak ada deploy.

## 2. Dataset, Penyaringan Bertahap, dan Anti-Kebocoran

- **Sumber jujur:** berkas eksternal `kos_surabaya_clean.csv` di luar repo (hasil *scraping* Mamikos Kota Surabaya oleh anggota tim Andi pada `2026-11-12T07:25:38+00:00` s.d. `2026-11-12T11:48:30+00:00`, SHA-256 `97a622dec9acf69f4a79f473af756ae0b7cd99579f32e64bbbb4512b24f714ff`). Syarat penggunaan Mamikos belum diperiksa (risiko diterima pemilik repo); data hanya untuk analisis dan perkiraan internal, tidak disalin/di-commit ke repo, dan tidak dipublikasikan ulang.
- **Jumlah baris & grup di tiap tahap:**

| Tahap | Jumlah | Keterangan |
| --- | ---: | --- |
| Baris mentah CSV | `9.500` | `158` kolom |
| Dibuang: `price_monthly` tidak valid (`<= 0`/NaN) | `0` | Tersisa `9.500` |
| Bertanda `flag_price_any = True` | `34` | Tumpang tindih antarflag mungkin terjadi |
| Bertanda `flag_size_invalid = True` | `47` | Tumpang tindih antarflag mungkin terjadi |
| Bertanda `flag_coord_invalid = True` (koordinat kosong: `23`) | `23` | Tumpang tindih antarflag mungkin terjadi |
| Total dibuang gabungan 3 flag & koordinat | `103` | Gabungan unik |
| **Baris valid tersisa** | **`9.397`** | **`8.514` `group_id` unik** (`subdistrict_norm\|round(lat,4)\|round(lon,4)`) |
| **Data latih (80% grup, `seed = 42`)** | **`7.528`** | **`6.811` grup** (median `price_monthly` latih `Rp975.000`, p25 `Rp700.000`, p75 `Rp1.450.000`, p99 `Rp3.000.000`, maks `Rp5.500.000`) |
| **Data uji (20% grup, `seed = 42`, dibuka sekali)** | **`1.869`** | **`1.703` grup**, **`0` tumpang tindih `group_id`** |

- **Fitur yang dipakai (`82` fitur, `forbidden_columns_verified = true`):** `3` kategorikal (`subdistrict`, `gender` sebagai string kategori, `electricity_included`), `2` numerik (`size_m2`, `facility_total`), dan `77` biner fasilitas `fac_*`. Seluruh kolom harga lain, `price_tag`, `offers_*`, `flag_*`, popularitas/platform, dan pengenal/teks iklan ditolak otomatis.

## 3. Tabel Perbandingan 8 Konfigurasi (CV 5-Fold `GroupKFold` vs Data Uji)

Seluruh metrik dihitung pada **skala rupiah asli**. Model dan hyperparameter dipilih **murni dari rata-rata CV `R²` di data latih** (`test_used_for_selection = false`) sebelum data uji dibuka satu kali.

| Konfigurasi | Skala target | Parameter terbaik (CV latih) | CV `R²` (`mean ± std`) | Test `R²` | CV `MAE` (Rp) | Test `MAE` (Rp) | CV `MAPE` (%) | Test `MAPE` (%) | CV `RMSE` (Rp) | Test `RMSE` (Rp) |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `baseline_subdistrict_median_raw` | `raw` | — | `-0.0624 ± 0.0238` | `-0.0616` | `421.333 ± 11.205` | `422.523` | `39.71 ± 1.60` | `38.70` | `581.819 ± 15.675` | `595.766` |
| `baseline_subdistrict_median_log` | `log` | — | `-0.0624 ± 0.0238` | `-0.0617` | `421.335 ± 11.204` | `422.524` | `39.71 ± 1.60` | `38.69` | `581.825 ± 15.678` | `595.780` |
| `ridge_raw` | `raw` | `alpha=10.0` | `0.6713 ± 0.0071` | `0.6657` | `215.064 ± 4.478` | `209.453` | `21.13 ± 0.83` | `20.02` | `323.741 ± 12.250` | `334.334` |
| `ridge_log` | `log` | `alpha=1.0` | `0.6672 ± 0.0065` | `0.6820` | `204.641 ± 3.120` | `196.884` | `18.86 ± 0.65` | `17.66` | `325.767 ± 12.143` | `326.049` |
| `random_forest_raw` | `raw` | `max_depth=20, min_samples_leaf=2, max_features=0.5` | `0.7068 ± 0.0112` | `0.6810` | `197.024 ± 3.383` | `195.256` | `19.08 ± 0.47` | `18.35` | `305.733 ± 12.344` | `326.560` |
| `random_forest_log` | `log` | `max_depth=20, min_samples_leaf=2, max_features=0.5` | `0.6950 ± 0.0161` | `0.6795` | `195.174 ± 4.133` | `190.880` | `18.05 ± 0.44` | `17.11` | `311.830 ± 15.848` | `327.354` |
| **`hist_gradient_boosting_raw` (terpilih)** | **`raw`** | **`lr=0.05, max_leaf_nodes=31, min_samples_leaf=10`** | **`0.7152 ± 0.0104`** | **`0.7041`** | **`196.816 ± 3.106`** | **`191.952`** | **`19.13 ± 0.51`** | **`18.07`** | **`301.183 ± 8.308`** | **`314.526`** |
| `hist_gradient_boosting_log` | `log` | `lr=0.05, max_leaf_nodes=31, min_samples_leaf=10` | `0.7116 ± 0.0087` | `0.7112` | `193.038 ± 3.210` | `187.640` | `18.03 ± 0.44` | `17.00` | `303.186 ± 10.431` | `310.760` |

### Status Target `R² > 0,80` & Pembacaan Jujur

- **Target `R² > 0,80` pada data uji BELUM TERCAPAI:** model terpilih `hist_gradient_boosting_raw` memperoleh Test `R² = 0,7041` (CV `R² = 0,7152 ± 0,0104`, jauh melampaui baseline median per kecamatan `-0,0616`, namun masih `-0,0959` di bawah `0,80`).
- **Catatan pemilihan dari CV:** `hist_gradient_boosting_raw` dikunci sebagai pemenang murni karena CV `R²` tertingginya (`0,7152` vs `0,7116` pada `hist_gradient_boosting_log`). Setelah data uji dibuka satu kali, `hist_gradient_boosting_log` ternyata sedikit lebih unggul di data uji (`R² = 0,7112`, `MAE = Rp187.640`, `MAPE = 17,00%`) dan juga memiliki CV `MAE`/`MAPE` lebih rendah (`Rp193.038` / `18,03%`). Sesuai aturan anti-kebocoran, pemenang tidak diganti secara retroaktif setelah melihat data uji.

## 4. Analisis Galat Model Terpilih (`hist_gradient_boosting_raw`) pada Data Uji

### Per Rentang Harga Bulanan (`n = 1.869`)

| Rentang harga aktual | Jumlah (`n`) | `MAE` (Rp) | Median galat absolut (Rp) | `MAPE` (%) | `RMSE` (Rp) | Bias `mean(pred - aktual)` (Rp) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `< Rp750.000` | `545` | `122.110` | `87.631` | `22.92` | `178.174` | `+99.494` |
| `Rp750.000 – < Rp1.250.000` | `646` | `168.433` | `131.030` | `17.63` | `230.363` | `+34.759` |
| `Rp1.250.000 – < Rp2.000.000` | `535` | `205.843` | `156.920` | `13.24` | `278.116` | `-38.047` |
| `>= Rp2.000.000` | `143` | `512.412` | `392.050` | `19.62` | `801.789` | `-435.550` |

Model paling akurat pada segmen kost menengah (`Rp750.000 – < Rp2.000.000`, `63,2%` data uji, `MAPE` `13,24%`–`17,63%`), cenderung agak melebihkan harga pada segmen termurah (`< Rp750.000`, bias `+Rp99.494`), dan cenderung meremehkan kost premium `>= Rp2.000.000` (bias `-Rp435.550`, `RMSE` `Rp801.789`) di mana faktor non-terstruktur seperti kualitas bangunan/interior dominan.

### Per `subdistrict` pada Data Uji (`min_support = 20`; `21` kecamatan memenuhi syarat, `10` kecamatan dengan total `104` baris di bawah ambang)

| Kecamatan | `n` | Median aktual (Rp) | `MAE` (Rp) | `MAPE` (%) | `RMSE` (Rp) | `R²` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Gubeng | `256` | `850.000` | `177.031` | `16.08` | `285.178` | `0.7616` |
| Sukolilo | `241` | `1.000.000` | `191.747` | `17.89` | `276.856` | `0.6963` |
| Rungkut | `173` | `1.149.999` | `182.737` | `16.28` | `277.082` | `0.6350` |
| Mulyorejo | `119` | `1.500.000` | `212.628` | `15.40` | `300.706` | `0.7492` |
| Wonokromo | `105` | `850.000` | `158.045` | `15.99` | `210.339` | `0.7646` |
| Sawahan | `96` | `950.000` | `218.886` | `20.41` | `295.394` | `0.8159` |
| Tambaksari | `90` | `1.000.000` | `197.515` | `21.75` | `289.178` | `0.6264` |
| Dukuh Pakis | `87` | `900.000` | `173.233` | `17.26` | `238.385` | `0.8371` |
| Wonocolo | `75` | `900.000` | `174.811` | `17.92` | `227.830` | `0.8157` |
| Tenggilis Mejoyo | `64` | `1.100.000` | `228.969` | `20.54` | `350.501` | `0.6504` |
| Sambikerep | `62` | `1.200.000` | `227.284` | `19.39` | `307.578` | `0.7853` |
| Gayungan | `59` | `1.300.000` | `200.601` | `17.48` | `275.369` | `0.7054` |
| Gunung Anyar | `58` | `1.075.000` | `191.214` | `19.60` | `265.223` | `0.5095` |
| Tegalsari | `47` | `900.000` | `305.621` | `21.27` | `962.939` | `0.4544` |
| Wiyung | `47` | `900.000` | `220.928` | `23.75` | `393.669` | `0.3201` |
| Sukomanunggal | `37` | `850.000` | `162.802` | `17.55` | `207.560` | `0.8481` |
| Lakarsantri | `35` | `800.000` | `169.922` | `17.48` | `233.088` | `0.6642` |
| Jambangan | `34` | `1.100.000` | `208.249` | `18.54` | `267.546` | `0.6978` |
| Karang Pilang | `30` | `775.000` | `130.252` | `16.41` | `221.289` | `0.7977` |
| Krembangan | `27` | `950.000` | `178.307` | `15.09` | `281.063` | `0.6186` |
| Bubutan | `23` | `750.000` | `131.891` | `15.53` | `178.670` | `0.9034` |

## 5. Pentingnya Fitur (*Permutation Importance*, Pasca-Kunci)

Dihitung sekali pada data uji (`scoring="r2"`, `n_repeats=10`, `seed=42`, tidak dipakai untuk seleksi fitur) terhadap `82` fitur mentah:

| Peringkat | Fitur | Penurunan `R²` rata-rata | Simpangan baku |
| ---: | --- | ---: | ---: |
| 1 | `fac_room_ac` | `0.4370` | `0.0203` |
| 2 | `size_m2` | `0.0371` | `0.0066` |
| 3 | `fac_bath_air_panas` | `0.0336` | `0.0091` |
| 4 | `subdistrict` | `0.0308` | `0.0025` |
| 5 | `fac_park_parkir_mobil` | `0.0259` | `0.0037` |
| 6 | `electricity_included` | `0.0199` | `0.0044` |
| 7 | `fac_bath_k_mandi_dalam` | `0.0115` | `0.0015` |
| 8 | `fac_bath_shower` | `0.0108` | `0.0017` |
| 9 | `fac_room_tv` | `0.0107` | `0.0024` |
| 10 | `gender` | `0.0099` | `0.0055` |
| 11 | `fac_share_r_tamu` | `0.0099` | `0.0037` |
| 12 | `fac_bath_k_mandi_luar` | `0.0082` | `0.0016` |
| 13 | `fac_room_kursi` | `0.0049` | `0.0008` |
| 14 | `fac_share_r_makan` | `0.0048` | `0.0019` |
| 15 | `fac_bath_bak_mandi` | `0.0048` | `0.0035` |

## 6. Keterbatasan

1. Hasil prediksi adalah perkiraan harga pasar sebagai bahan pertimbangan pemilik Kost Umik Susi, bukan harga resmi.
2. Harga pada dataset (`price_monthly`) merupakan harga iklan di Mamikos, bukan harga transaksi akhir setelah negosiasi.
3. Potret satu waktu (12 November 2026), tidak menangkap dinamika musiman atau inflasi.
4. Bias platform: hanya mencakup kost Surabaya yang beriklan di Mamikos.
5. Faktor non-terstruktur (foto/kondisi fisik kamar, kebersihan, lebar gang, reputasi pengelola) tidak tersedia sebagai fitur yang setara, menjelaskan mengapa `R²` pada data uji berhenti di `0,7670` (`CV R² 0,7321`).
6. Keterangan `electricity_included` didominasi `tidak_diketahui` (`~60,1%` pada data bersih kos-saja); baris `property_category = kontrakan` (`102` mentah; `88` lolos flag kualitas) telah dikeluarkan pada Iterasi 3 agar model khusus pasar kamar kost.
7. Iterasi 3 memperbaiki cakupan data (mengeluarkan rumah kontrakan); data uji ikut berubah karena baris kontrakan dikeluarkan; data uji sudah pernah dibuka pada iterasi 1 dan 2.
8. Syarat penggunaan (*Terms of Service*) Mamikos belum diperiksa (risiko diterima pemilik repo); dataset tidak disimpan di repo dan tidak dipublikasikan ulang.

---

## 7. Tahap 2 — Integrasi ke Panel Pengelola (Model Aktif v4, 2 Desember 2026)

Integrasi Tahap 2 menghubungkan model aktif **v4 (`4.0.0`, `hist_gradient_boosting_log`, `CV MAPE = 17,10%`)** ke **panel pengelola saja** (tidak ada satu pun tampilan atau teks prediksi harga di halaman publik `/` maupun `/kamar/[code]`).

### 7.1 Ringkasan Perubahan
- **Kontrak & `kost-ml`:**
  - `docs/api-contract.md` v0.7 menambahkan kontrak `POST /predict-price` (bagian 4.5); `docs/openapi.json` diekspor ulang (`python -m app.export_openapi`).
  - `pandas==3.1.2`, `python-dateutil==4.0.0`, dan `tzdata==2026.6` dipindahkan ke `ml/requirements.txt` (`pip check` bersih, `log-760`).
  - `ml/app/services/price_location.py` menyediakan `LocationFeatureTransformer` mandiri tanpa impor `pipelines.*`, dan `ml/app/services/price_predictor.py` memeriksa `package_versions` sebelum memuat `price-model.joblib` (beda versi → `503 SERVICE_UNAVAILABLE` sementara `/health` tetap `200`), memakai unpickler portabel yang teruji di subproses tanpa paket `pipelines` (paritas image Docker), serta menentukan kecamatan otomatis dari titik tengah terdekat pada artefak.
  - `ml/tests/test_predict_price_endpoint.py` (25 tes): determinisme, kisaran `±MAPE CV`, AC > non-AC, beda versi paket `503`, masukan tidak sah / kolom terlarang `422`, JSON rusak `400`, batas waktu `504`, log bebas nilai fitur, dan pemuatan tanpa `pipelines`.
- **`kost-web` (panel pengelola saja):**
  - 4 key fasilitas baru di `web/lib/schemas/facilities.ts` (`hot_water`, `tv`, `shower`, `sitting_toilet`) tanpa migrasi (tampil di form kamar & halaman publik).
  - Dimensi kamar opsional `roomLengthM` & `roomWidthM` pada `rooms/{code}` (dibaca di `AdminRoom` saja, tidak ada di `PublicRoom`; dokumen lama tanpa keduanya terbaca `null`).
  - Dokumen profil kost `siteSettings/kostProfile` dikelola di `/pengelola/profil-kost` (`AdminGate`, `adminAction`, Zod, `no-store`; `firestore.rules` tetap tolak-semua untuk klien).
  - Kartu **Perkiraan harga pasar** + **Simulasi ubah fasilitas** di `/pengelola/kamar/[code]` dalam `<Suspense>` terpisah (memanggil `kost-ml` lewat ID token pada `https:`, 0 panggilan saat data belum lengkap, degradasi aman saat `kost-ml` mati, 0 tulis Firestore saat simulasi, badge `Simulasi` pada kamar simulasi).
  - `docs/panduan-pengelola.md` diperbarui dan terverifikasi verbatim lewat `web/tests/manager-guide.test.ts`.

### 7.2 Verifikasi Lokal Tahap 2 (Log Scratchpad `F:\kost-scratch\`)
- `log-760-ml-pip-check.txt`: `pip check` bersih (`No broken requirements found.`, `EXIT=0`).
- `log-761-ml-pytest-full.txt`: `pytest -v` penuh di `ml/` — **266 passed** (`348,94 dtk`, `EXIT=0`).
- `log-765-web-tsc.txt`, `log-766-web-lint.txt`, `log-767-web-unit.txt`: `tsc --noEmit` (`0` error), `eslint .` (`0` error), unit **74/74 berkas, 1.259/1.259 tes lulus** (`0` crash `0xC0000409`).
- `log-762-web-test-all.txt`: emulator **43/43 berkas, 734/734 tes lulus** (`0` crash `0xC0000409`), termasuk `price-estimate.test.ts`, `emulator/kost-profile.test.ts`, `emulator/security-rules.test.ts`, `ml-boundary.test.ts`, `cross-service.test.ts`, `manager-guide.test.ts`, dan `evidence-map.test.ts`.
- `log-768-web-e2e.txt`: Playwright E2E penuh **251/251 tes lulus** (`6,9 m`, `EXIT=0`, `360×800` & `1280×800`, termasuk `e2e/price-prediction.spec.ts` yang memverifikasi redirect `307`, data tidak lengkap dengan 0 panggilan `kost-ml`, `siteSettings/kostProfile`, 4 fasilitas baru, simulasi 0 tulis Firestore, degradasi aman saat `kost-ml` mati, label `Simulasi`, dan ketiadaan elemen prediksi harga di halaman publik `/` maupun `/kamar/[code]`).

### 7.3 Uji HP Prediksi Harga (Dilakukan Pemilik Repo, 2 Desember 2026)
- **Lingkungan live:** `kost-ml-00004-czd` + `kost-web-00016-tkg` (sebelum pembulatan tampilan Rp5.000).
- **Perangkat:** HP Android.
- **Hasil apa adanya:**
  - Kartu `"Perkiraan harga pasar"` muncul di panel kamar.
  - Kisaran `Rp525.453 – Rp742.189` per bulan, titik tengah `Rp633.821`, harga resmi kamar `Rp600.000` dengan lencana `"Dalam kisaran"`.
  - *Keterangan pemilik repo (3 Desember 2026):* kamar ini kamar sungguhan, bukan kamar simulasi. Harga `Rp600.000` adalah harga isian panel kamar itu, bukan nilai bawaan dari wawancara (`CLAUDE.md` bagian 8; `docs/keputusan.md`, "Kedudukan angka Rp600 ribu").
  - Keterangan sumber Mamikos (Nov 2026) dan `"Bukan harga resmi"` tampil.
  - Simulasi fasilitas (AC, kamar mandi dalam, air panas, TV, parkir mobil) tampil.
  - Tidak ada galat.
