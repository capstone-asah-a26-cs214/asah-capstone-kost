# Design — Spec 7 `room-data-analysis`

Dokumen ini menjelaskan arsitektur, alur data, skema keluaran agregat, penanganan error, rincian turunan (`RA1`–`RA8`), dan strategi pengujian untuk Spec 7 `room-data-analysis` (`python -m pipelines.market_analysis`).

---

## Architecture Overview

Pipeline `ml/pipelines/market_analysis/` adalah pipeline luring (*offline*) murni di bawah `ml/pipelines/` (mengikuti `CLAUDE.md` bagian 5: seluruh logika pengolahan dan visualisasi berada di `ml/pipelines/`, sedangkan `ml/notebooks/analisis-pasar.ipynb` hanya memanggilnya). Pipeline ini **tidak** menyentuh `web/`, **tidak** mengakses Firestore atau internet, **tidak** melatih ulang model `price-prediction`, dan **tidak** mengubah image Docker `kost-ml` (`ml/requirements.txt` tetap utuh).

```mermaid
flowchart TD
    A["External CSV (--data / PRICE_DATA_PATH)"] --> W["wrangling.py (Gathering, Assessing, Cleaning, Sanity)"]
    B["Local Env (--kost-env / KOST_ENV_FILE, in-memory only)"] --> L["location_lookup.py (Home + 5 Nearest Subdistricts)"]
    W --> L
    W --> AN["analysis.py (BQ1, BQ2, BQ3, BQ4)"]
    L --> AN
    C["Chatbot Dataset Spec 8 (load_sources)"] --> AN
    D["ml/artifacts/price-eval.json (read-only)"] --> AN
    AN --> CSV["data/clean/market-analysis/*.csv (6 aggregate CSVs, n >= 10)"]
    AN --> CH["charts.py (matplotlib Agg -> 4 Indonesian PNGs)"]
    CH --> PNG["docs/analysis/figures/*.png"]
    CSV --> NB["ml/notebooks/analisis-pasar.ipynb (thin caller)"]
    PNG --> NB
    CSV --> RPT["docs/analysis/laporan-analisis-data.md (Draft)"]
    PNG --> RPT
```

---

## Components and Responsibilities

| Berkas | Tanggung jawab |
| --- | --- |
| `ml/pipelines/market_analysis/__init__.py` | Mengekspor `run_market_analysis(...)`, `MarketAnalysisResult`, dan `MarketAnalysisError` sebagai antarmuka tunggal untuk CLI dan notebook. |
| `ml/pipelines/market_analysis/schema.py` | Konstanta domain (`DEFAULT_SEED=42`, `MIN_GROUP_N=10`, `NEIGHBOR_COUNT=5`, `INSUFFICIENT_DATA_LABEL`, `KOST_PLACEHOLDER_VALUE`), daftar 16 fasilitas terkurasi BQ3, pemetaan label intent bahasa Indonesia, pengelompokan `size_band`, dan pengecualian `MarketAnalysisError`. |
| `ml/pipelines/market_analysis/location_lookup.py` | Membaca `KOST_MAP_LAT`/`KOST_MAP_LNG` hanya di memori dari `--kost-env` / `KOST_ENV_FILE` / env atau menerima `--home-subdistrict`, lalu menghitung `FocusArea(home_subdistrict, neighbor_subdistricts)` menggunakan `haversine_km` dari `pipelines.price_prediction.location`. Tidak pernah menyimpan, mengembalikan, atau mencetak angka koordinat/alamat. |
| `ml/pipelines/market_analysis/wrangling.py` | Memakai ulang `resolve_data_path`, `compute_sha256`, `build_group_ids`, `_parse_flag_series`, dan `_normalize_text` dari `pipelines.price_prediction.data`. Menjalankan Gathering, Assessing, Cleaning, dan Sanity Checks serta membangun baris agregat untuk `wrangling-summary.csv` dan `sanity-checks.csv`. |
| `ml/pipelines/market_analysis/analysis.py` | Menghitung agregat BQ1, BQ2 (termasuk pembacaan baca-saja `price-eval.json`), BQ3 (berbasis iklan dan berbasis `group_id` properti unik), dan BQ4 (memanggil `pipelines.chatbot_dataset.validate.load_sources`). Menegakkan aturan `n >= 10` secara konsisten di seluruh tabel. |
| `ml/pipelines/market_analysis/charts.py` | Menghasilkan 4 grafik PNG polos berbahasa Indonesia dengan `matplotlib` (backend `Agg`, 150 DPI, latar putih, sumber data di keterangan bawah, metadata PNG kosong agar deterministik). |
| `ml/pipelines/market_analysis/__main__.py` | Antarmuka CLI `python -m pipelines.market_analysis` dengan validasi argumen dan pesan error aman privasi. |
| `ml/notebooks/analisis-pasar.ipynb` | Notebook tipis `nbformat` 4.5 yang hanya memanggil `run_market_analysis(...)` dan menampilkan CSV agregat serta grafik PNG. |

---

## Data Models and Aggregate CSV Schemas

Seluruh berkas CSV di `data/clean/market-analysis/` ditulis dalam **UTF-8 tanpa BOM**, pemisah koma (`,`), akhiran baris **LF (`\n`)**, urutan baris deterministik, **tanpa baris per iklan**, **tanpa `listing_id`/`url`/`room_title`/`group_id`**, dan **tanpa koordinat**.

### 1. `wrangling-summary.csv`
Kolom: `tahap, metrik, nilai, satuan, catatan`
- Mencatat tahap `gathering` (nama berkas, SHA-256, rentang `scraped_at`, baris mentah, kolom mentah), `assessing` (nilai kosong per kolom kunci, keunikan `listing_id`, duplikasi `group_id`, cacah 7 `flag_*`, outlier IQR & P99, sebaran `title_price_unit`, kesesuaian `price_monthly` vs `title_price`, `property_category`), dan `cleaning` (jumlah baris masuk, dibuang per tahap, dan baris bersih akhir `9.397` serta `8.514` grup properti unik).

### 2. `sanity-checks.csv`
Kolom: `kode_cek, pemeriksaan, status, nilai_terukur, batas_atau_acuan, catatan`
- Status bernilai `LULUS` atau `CATATAN` (mis. `CATATAN` jujur untuk ketidak-eksklusifan `fac_bath_k_mandi_dalam` vs `fac_bath_k_mandi_luar`).
- Memeriksa konsistensi `has_ac` vs `fac_room_ac`, `has_private_bathroom` vs `fac_bath_k_mandi_dalam`, `has_wifi` vs `(fac_share_wifi | fac_room_wifi)`, `has_car_parking` vs `fac_park_parkir_mobil`, `has_hot_water` vs `(fac_bath_air_panas | fac_room_water_heater)`, kewajaran median harga kecamatan (`Rp300.000`–`Rp5.000.000`), median AC > Non-AC, median KM Dalam > KM Luar, dan kecocokan jumlah baris bersih & grup dengan `price-eval.json`.

### 3. `bq1-price-by-area-segment.csv`
Kolom: `cakupan, kecamatan, peran_wilayah, status_ac, status_kamar_mandi, n_iklan, n_grup_properti, median_rp, p25_rp, p75_rp, status_sampel`
- `peran_wilayah`: `kecamatan_kost` (`Rungkut`), `tetangga_1`..`tetangga_5`, `gabungan_sekitar`, `seluruh_surabaya`.
- `status_ac`: `AC`, `Non-AC`, `Semua`.
- `status_kamar_mandi`: `KM Dalam`, `KM Luar / lainnya`, `Semua`.
- Aturan `n >= 10`: jika `n_iklan < 10`, maka `status_sampel = "data terlalu sedikit"` dan `median_rp`, `p25_rp`, `p75_rp` bernilai `""`.

### 4. `bq2-ac-price-gap.csv`
Kolom: `tingkat_perbandingan, wilayah, kelompok_fasilitas, n_ac, n_non_ac, jumlah_strata_valid, median_ac_rp, median_non_ac_rp, selisih_rp, selisih_persen, status_sampel, catatan`
- Dua tingkat perbandingan:
  1. `kecamatan_kmd`: per kecamatan fokus × `KM Dalam` / `KM Luar / lainnya` (plus gabungan `Area sekitar` dan `Surabaya keseluruhan`).
  2. `strata_fasilitas_serupa`: rata-rata tertimbang jumlah sampel atas strata `(kecamatan, KMD, Wi-Fi, kelompok_luas)` yang memenuhi `n_ac >= 10` **dan** `n_non_ac >= 10`, untuk `Rungkut`, `Area sekitar (Rungkut + 5 tetangga)`, dan `Surabaya keseluruhan`.
  3. Baris rujukan baca-saja (`tingkat_perbandingan = "rujukan_model_v2"`) yang mencatat peringkat #1 dan nilai `permutation_importance` `fac_room_ac` dari `ml/artifacts/price-eval.json` (baik pada 84 fitur masukan maupun 86 fitur pasca-lokasi) tanpa melatih ulang.
- Aturan `n >= 10`: bila `n_ac < 10` atau `n_non_ac < 10` (atau `jumlah_strata_valid == 0`), `status_sampel = "data terlalu sedikit"` dan kolom harga/selisih dikosongkan (`""`).

### 5. `bq3-facility-prevalence.csv`
Kolom: `cakupan, kode_fasilitas, nama_fasilitas, kategori, n_iklan_ada, n_iklan_total, persen_iklan, n_properti_ada, n_properti_total, persen_properti, status_sampel, kost_umik_susi`
- 16 fasilitas terkurasi dihitung pada 3 cakupan (`Rungkut`, `Area sekitar (Rungkut + 5 tetangga)`, `Surabaya keseluruhan`), diurutkan berdasarkan `persen_iklan` menurun pada `Area sekitar` (lalu `kode_fasilitas` sebagai pemecah seri).
- `kost_umik_susi` selalu bernilai `"[perlu data pengelola]"`.

### 6. `bq4-chatbot-intent-distribution.csv`
Kolom: `intent, label_bahasa_indonesia, answerable_saat_dibuat, n_baris, persen_baris, n_grup_parafrasa, n_team_authored, n_interview_informed, n_real_anonymized, status_sampel, catatan_sumber`
- Membaca gabungan `data/simulated/chatbot-questions/questions.csv` dan `data/clean/chatbot-questions/questions.csv` (bila ada) lewat `pipelines.chatbot_dataset.validate.load_sources(...)`.
- Setiap baris memuat catatan sumber yang menegaskan proporsi `team_authored` vs `interview_informed` vs `real_anonymized`.

---

## Design Decisions (`RA1`–`RA8`)

- **`RA1` [turunan — diterima 2 Des 2026]:** Pemilik Spec 7 di `CLAUDE.md` diperbarui menjadi `Abhista (pemilik repo)`, dan pengecualian terbatas dataset eksternal Mamikos diperluas mencakup `price-prediction` serta `room-data-analysis` dengan syarat privasi dan larangan publikasi ulang yang identik.
- **`RA2` [turunan — diterima 2 Des 2026]:** BQ4 memuat dataset pertanyaan Spec 8 melalui `pipelines.chatbot_dataset.validate.load_sources(...)` agar membaca 248 baris aktual di `data/simulated/chatbot-questions/questions.csv` sekaligus otomatis menyerap `data/clean/chatbot-questions/questions.csv` bila kelak terisi data nyata.
- **`RA3` [turunan — diterima 2 Des 2026]:** Penentuan wilayah fokus membaca `KOST_MAP_LAT`/`KOST_MAP_LNG` dari env lokal scratchpad di memori untuk menemukan kecamatan terdekat (`Rungkut`), lalu memilih **5 kecamatan tetangga** terdekat terhadap titik tengah `Rungkut` (`Gunung Anyar`, `Sukolilo`, `Tenggilis Mejoyo`, `Wonocolo`, `Wonokromo`) sehingga urutan tetangga pun tidak membocorkan posisi presisi Kost Umik Susi. Hanya nama kecamatan yang ditulis ke keluaran.
- **`RA4` [turunan — diterima 2 Des 2026]:** Pemisahan kamar mandi memakai `fac_bath_k_mandi_dalam == 1` (`KM Dalam`) vs `0` (`KM Luar / lainnya`) karena cocok 100% dengan `has_private_bathroom` sedangkan `fac_bath_k_mandi_luar` memiliki tumpang-tindih (`629` keduanya 0 dan `602` keduanya 1; dicatat jujur di `sanity-checks.csv`). Kelompok `n < 10` ditandai `"data terlalu sedikit"` dengan statistik kosong (`""`).
- **`RA5` [turunan — diterima 2 Des 2026]:** Pembandingan fasilitas serupa BQ2 menggabungkan rincian `(kecamatan × KMD)` dengan ringkasan strata tertimbang `(kecamatan, KMD, Wi-Fi, kelompok_luas <12 / 12–<16 / >=16 m² / tidak tercatat)` hanya pada strata `n_ac >= 10` dan `n_non_ac >= 10`, plus rujukan baca-saja *permutation importance* `fac_room_ac` dari `price-eval.json`.
- **`RA6` [turunan — diterima 2 Des 2026]:** Visualisasi memakai `matplotlib` terpin `==` (beserta transitifnya) **hanya di `ml/requirements-dev.txt`** (`ml/requirements.txt` tidak disentuh), backend `Agg`, desain polos berlatar putih berbahasa Indonesia dengan sumber data di keterangan bawah.
- **`RA7` [turunan — diterima 2 Des 2026]:** Keluaran dibatasi tepat pada 6 CSV agregat di `data/clean/market-analysis/` dan 4 PNG di `docs/analysis/figures/`; metadata PNG dinonaktifkan agar deterministik byte-for-byte lintas dua run; nama berkas tidak memicu pola penjaga CSV Mamikos.
- **`RA8` [turunan — diterima 2 Des 2026]:** `ml/notebooks/analisis-pasar.ipynb` ditulis sebagai JSON `nbformat` 4.5 valid yang memanggil `pipelines.market_analysis` tanpa menambah paket `jupyter`/`ipykernel` ke `ml/requirements-dev.txt`.

---

## Error Handling & Privacy Safeguards

- Seluruh kegagalan masukan, skema, path tidak ditemukan, atau konfigurasi wilayah melempar `MarketAnalysisError` yang ditangkap `__main__.py` menjadi pesan bahasa Indonesia jelas di `stderr` dan kode keluar `1`.
- Fungsi pembaca env di `location_lookup.py` tidak pernah menyertakan nilai `KOST_MAP_LAT`, `KOST_MAP_LNG`, `KOST_ADDRESS`, `WHATSAPP_NUMBER`, atau `KOST_MAPS_URL` di dalam pesan error, log, maupun nilai balik.
- Penulisan berkas CSV dan PNG dilakukan ke direktori tujuan hanya sesudah seluruh validasi dan komputasi selesai (menghindari keluaran setengah jadi pada kasus gagal).

---

## Testing Strategy

Pengujian dilakukan melalui `ml/tests/test_market_analysis.py` menggunakan **data sintetis buatan test** (tanpa membaca `kos_surabaya_clean.csv` atau berkas env scratchpad sungguhan), dijalankan bersama seluruh suite `pytest` di `ml/`:

1. **Kebersihan baris iklan:** memindai seluruh 6 CSV hasil run sintetis untuk memastikan tidak ada `listing_id`, `url`, `room_title`, `group_id`, atau koordinat individual.
2. **Aturan `n >= 10`:** menguji kecamatan sintetis dengan kelompok `n = 5` (wajib `"data terlalu sedikit"` dengan angka kosong) dan kelompok `n = 20` (wajib terisi lengkap).
3. **Determinisme:** dua kali eksekusi identik ke dua direktori berbeda menghasilkan byte identik untuk seluruh 6 CSV dan 4 PNG.
4. **Privasi Kost Umik Susi:** env sintetis berisi koordinat/alamat/WA/Maps unik tidak pernah muncul di CSV, PNG, stdout, maupun stderr.
5. **Kasus gagal:** `--data` kosong/tidak ada, kolom wajib hilang, seluruh baris gugur cleaning, `--kost-env` tidak ada/rusak, `price-eval.json` hilang.
6. **Validasi notebook & BQ3/BQ4:** `analisis-pasar.ipynb` adalah `nbformat` 4 valid tanpa logika duplikat/koordinat; seluruh baris BQ3 memiliki `kost_umik_susi == "[perlu data pengelola]"`; BQ4 memuat 7 intent valid.
7. **Penjaga lintas layanan (`ml/tests/test_boundaries.py`):** memastikan tidak ada CSV Mamikos ter-track git, tidak ada referensi `web`, dan tidak ada konstanta terlarang di `ml/pipelines/market_analysis/`.
