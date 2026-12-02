# Catatan Uji dan Evaluasi — `price-prediction`

Diperbarui: 2 Desember 2026. Seluruh angka model pada dokumen ini berasal langsung dari eksekusi nyata pipeline `python -m pipelines.price_prediction` yang tersimpan di `ml/artifacts/price-eval.json` dan `ml/artifacts/price-model-meta.json` (`CLAUDE.md` bagian 9 dan 12).

## 1. Lingkungan dan Ringkasan Run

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
5. Faktor non-terstruktur (foto/kondisi fisik kamar, kebersihan, lebar gang, reputasi pengelola) tidak tersedia sebagai fitur yang setara, menjelaskan mengapa `R²` berhenti di `~0,70–0,71`.
6. Keterangan `electricity_included` didominasi `tidak_diketahui` (`~60,5%` pada data bersih), dan `88` baris berlabel `kontrakan`.
7. Syarat penggunaan (*Terms of Service*) Mamikos belum diperiksa (risiko diterima pemilik repo); dataset tidak disimpan di repo dan tidak dipublikasikan ulang.
