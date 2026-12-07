# Design — Spec 7 `room-data-analysis`

Dokumen ini menjelaskan arsitektur, alur data, skema keluaran agregat, penanganan error, rincian turunan (`RA1`–`RA11`), dan strategi pengujian untuk Spec 7 `room-data-analysis` (`python -m pipelines.market_analysis`).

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
    S["web/scripts/export-rooms-snapshot.ts (read-only, run once)"] --> SNAP["data/clean/rooms-snapshot / kost-profile-snapshot / indicator-coverage CSV"]
    SNAP --> SN["snapshot.py (Revision 2)"]
    SN --> AN
    SNAP --> RPT
```

Revisi 2 (7 Desember 2026): skrip `web/scripts/export-rooms-snapshot.ts` adalah satu-satunya bagian yang membaca Firestore. Ia dijalankan sekali oleh pemilik repo dan menulis tiga CSV potret ke `data/clean/`. Pipeline `ml` tetap tidak menyentuh Firestore; ia hanya membaca CSV potret lewat argumen path.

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
| `ml/pipelines/market_analysis/snapshot.py` | (Revisi 2) Membaca dan memvalidasi `rooms-snapshot-<tanggal>.csv` dan `kost-profile-snapshot-<tanggal>.csv`, mengambil tanggal dari nama berkas, dan mengembalikan `KostSnapshot`. |
| `web/scripts/rooms-snapshot.ts` | (Revisi 2) Fungsi murni: baris potret kamar, baris profil, baris cakupan indikator, dan penulis CSV. |
| `web/scripts/export-rooms-snapshot.ts` | (Revisi 2) I/O baca-saja: menolak berkas kunci dan emulator non-`demo-`, membaca Firestore lewat fungsi repositori yang sudah ada, lalu menulis 3 CSV setelah semua baca berhasil. |
| `ml/notebooks/analisis-pasar.ipynb` | Notebook tipis `nbformat` 4.5 yang hanya memanggil `run_market_analysis(...)` dan menampilkan CSV agregat serta grafik PNG. |

---

## Data Models and Aggregate CSV Schemas

Seluruh berkas CSV di `data/clean/market-analysis/` ditulis dalam **UTF-8 tanpa BOM**, pemisah koma (`,`), akhiran baris **LF (`\n`)**, urutan baris deterministik, **tanpa baris per iklan**, **tanpa `listing_id`/`url`/`room_title`/`group_id`**, dan **tanpa koordinat**.

### 1. `wrangling-summary.csv`
Kolom: `tahap, metrik, nilai, satuan, catatan`
- Mencatat tahap `gathering` (nama berkas, SHA-256, rentang `scraped_at`, baris mentah, kolom mentah), `assessing` (nilai kosong per kolom kunci, keunikan `listing_id`, duplikasi `group_id`, cacah 7 `flag_*`, outlier IQR & P99, sebaran `title_price_unit`, kesesuaian `price_monthly` vs `title_price`, `property_category`), dan `cleaning` (Tahap 1 `tahap_1_dibuang_kontrakan` `102` baris, Tahap 2 harga tak valid `0`, Tahap 3 flag kualitas/koordinat `89`, dan baris bersih akhir kos-saja **`9.309`** serta **`8.429`** grup properti unik — identik dengan `price-prediction` v3).

### 2. `sanity-checks.csv`
Kolom: `kode_cek, pemeriksaan, status, nilai_terukur, batas_atau_acuan, catatan`
- Status bernilai `LULUS` atau `CATATAN` (mis. `CATATAN` jujur untuk ketidak-eksklusifan `fac_bath_k_mandi_dalam` vs `fac_bath_k_mandi_luar`).
- Memeriksa `SC01`–`SC05` konsistensi kolom ringkasan vs `fac_*`, `SC06` eksklusivitas kamar mandi, `SC07` kewajaran median harga kecamatan (`Rp300.000`–`Rp5.000.000`), `SC08` median AC > Non-AC, `SC09` median KM Dalam > KM Luar, `SC10` kecocokan jumlah baris bersih & grup dengan `price-eval.json` (model **v3**), dan `SC11` bahwa `0` baris `property_category = kontrakan` tersisa di data bersih.

### 3. `bq1-price-by-area-segment.csv`
Kolom: `cakupan, kecamatan, peran_wilayah, status_ac, status_kamar_mandi, n_iklan, n_grup_properti, median_rp, p25_rp, p75_rp, status_sampel`
- `peran_wilayah`: `kecamatan_kost` (`Rungkut`), `tetangga_1`..`tetangga_5`, `gabungan_sekitar`, `seluruh_surabaya`.
- `status_ac`: `AC`, `Non-AC`, `Semua`.
- `status_kamar_mandi`: `KM Dalam`, `KM Luar / lainnya`, `Semua`.
- Aturan `n >= 10`: jika `n_iklan < 10`, maka `status_sampel = "data terlalu sedikit"` dan `median_rp`, `p25_rp`, `p75_rp` bernilai `""`.

### 4. `bq2-ac-price-gap.csv`
Kolom: `tingkat_perbandingan, wilayah, kelompok_fasilitas, n_ac, n_non_ac, jumlah_strata_valid, median_ac_rp, median_non_ac_rp, selisih_rp, selisih_persen, status_sampel, catatan`
- Lima kelompok baris pada skema 12 kolom yang sama:
  1. `kecamatan_kmd`: per kecamatan fokus × `KM Dalam` / `KM Luar / lainnya` (plus gabungan `Area sekitar` dan `Surabaya keseluruhan`). Rumus sel tunggal: `selisih_rp = median_ac_rp - median_non_ac_rp`; `selisih_persen = (selisih_rp / median_non_ac_rp) × 100%`.
  2. `wilayah_listrik` (`RA11`): `Rungkut` dan `Area sekitar` dipisah `electricity_included` (`termasuk`, `tidak`, `tidak_diketahui`), syarat `n_ac >= 10` dan `n_non_ac >= 10`.
  3. `wilayah_listrik_kmd` (`RA11`): `Rungkut` dan `Area sekitar` dipisah `electricity_included × (KM Dalam, KM Luar / lainnya)`, syarat `n_ac >= 10` dan `n_non_ac >= 10` (sel di bawah ambang ditandai `"data terlalu sedikit"` dengan angka kosong).
  4. `strata_fasilitas_serupa` (`RA10`): rata-rata tertimbang bobot `w_s = n_ac_s + n_non_ac_s` hanya atas strata `(kecamatan, KMD, Wi-Fi, kelompok_luas)` dengan `n_ac_s >= 10` **dan** `n_non_ac_s >= 10`:
     - `median_ac_rp` tertimbang = `Σ(w_s × median_ac_s) / Σ w_s`
     - `median_non_ac_rp` tertimbang = `Σ(w_s × median_non_ac_s) / Σ w_s`
     - `selisih_rp` tertimbang = `Σ(w_s × (median_ac_s - median_non_ac_s)) / Σ w_s` *(identik dengan `median_ac_rp` tertimbang − `median_non_ac_rp` tertimbang)*
     - `selisih_persen` tertimbang = `(selisih_rp tertimbang / median_non_ac_rp tertimbang) × 100%` (dibulatkan 1 desimal).
  5. Baris rujukan baca-saja (`tingkat_perbandingan = "rujukan_model_v3"`, `status_sampel = "rujukan_eval_v3"`) yang mencatat peringkat #1 dan nilai `permutation_importance` `fac_room_ac` dari `ml/artifacts/price-eval.json` model **v3** tanpa melatih ulang.
- Aturan `n >= 10`: bila `n_ac < 10` atau `n_non_ac < 10` (atau `jumlah_strata_valid == 0`), `status_sampel = "data terlalu sedikit"` dan kolom harga/selisih dikosongkan (`""`).

### 5. `bq3-facility-prevalence.csv`
Kolom: `cakupan, kode_fasilitas, nama_fasilitas, kategori, n_iklan_ada, n_iklan_total, persen_iklan, n_properti_ada, n_properti_total, persen_properti, status_sampel, kost_umik_susi`
- 16 fasilitas terkurasi dihitung pada 3 cakupan (`Rungkut`, `Area sekitar (Rungkut + 5 tetangga)`, `Surabaya keseluruhan`), diurutkan berdasarkan `persen_iklan` menurun pada `Area sekitar` (lalu `kode_fasilitas` sebagai pemecah seri).
- `kost_umik_susi` selalu bernilai `"[perlu data pengelola]"`.

### 6. `bq4-chatbot-intent-distribution.csv`
Kolom: `intent, label_bahasa_indonesia, answerable_saat_dibuat, n_baris, persen_baris, n_grup_parafrasa, n_team_authored, n_interview_informed, n_real_anonymized, status_sampel, catatan_sumber`
- Membaca gabungan `data/simulated/chatbot-questions/questions.csv` dan `data/clean/chatbot-questions/questions.csv` (bila ada) lewat `pipelines.chatbot_dataset.validate.load_sources(...)`.
- Setiap baris memuat catatan sumber yang menegaskan proporsi `team_authored` vs `interview_informed` vs `real_anonymized`.

### 7. `posisi-harga-kost.csv` (Revisi 2, hanya bila `--rooms-snapshot` diberikan)
Kolom: `segmen, status_ac, status_kamar_mandi, tanggal_snapshot, n_kamar_kost, n_tersedia, n_terisi, n_belum_terkonfirmasi, n_status_simulasi, n_kamar_berharga, harga_kost_min_rp, harga_kost_median_rp, harga_kost_maks_rp, n_di_bawah_p25, n_di_p25_p75, n_di_atas_p75, n_kamar_berukuran, luas_kost_min_m2, luas_kost_maks_m2, harga_per_m2_kost_min_rp, harga_per_m2_kost_maks_rp, wilayah_pasar, n_iklan_pasar, median_pasar_rp, p25_pasar_rp, p75_pasar_rp, n_iklan_pasar_berukuran, median_luas_pasar_m2, p25_luas_pasar_m2, p75_luas_pasar_m2, median_harga_per_m2_pasar_rp, p25_harga_per_m2_pasar_rp, p75_harga_per_m2_pasar_rp, status_sampel`
- 5 baris: 4 segmen `AC/Non-AC × KM Dalam/KM Luar / lainnya` dan `Semua`, pasar = kecamatan Kost Umik Susi (`Rungkut`).
- Sisi pasar memakai aturan `n >= 10` (`n_iklan_pasar` untuk harga, `n_iklan_pasar_berukuran` untuk luas dan harga per m²); bila kurang, kolom statistik pasar kosong dan `status_sampel = "data terlalu sedikit"`.
- Posisi dihitung inklusif: harga `< P25` di bawah, `P25 <= harga <= P75` di dalam, `> P75` di atas. Kosong bila statistik pasar kosong.
- Harga per m² = `harga_bulanan / luas_m2`, dibulatkan ke rupiah; luas pasar dari `size_m2 > 0`.

### 8. Potret Revisi 2 di `data/clean/` (ditulis skrip `web`, bukan pipeline)
- `rooms-snapshot-<tanggal>.csv`: kolom pada Requirement 7.1. `rumah` = `depan`/`belakang`; `ac` dan `status_simulasi` = `ya`/`tidak`; `kamar_mandi` = `dalam` bila kunci `private_bathroom` dicentang, selain itu `luar`; `luas_m2` = panjang × lebar dibulatkan 2 desimal, kosong bila salah satu kosong; `status` = `tersedia`/`terisi`/`belum_terkonfirmasi`; `fasilitas_kamar` = label baku lalu fasilitas lain, dipisah `;`.
- `kost-profile-snapshot-<tanggal>.csv`: kolom `butir, label, nilai`; 11 kunci fasilitas bersama (`ya`/`tidak`) dan `listrik_termasuk_harga` (`termasuk`/`tidak`/`tidak_diketahui`).
- `indicator-coverage-<tanggal>.csv`: kolom `jenis, sumber, hari_terkumpul, hari_pertama, hari_terakhir, total`; jenis `kunjungan` dan `klik_whatsapp` (sumber `poster`, `bagikan`, `tautan`, `langsung`, `semua`), `chat_30_hari` (`semua`), `riwayat_status` (`semua`, hanya `kind = status` non-simulasi).

---

## Design Decisions (`RA1`–`RA11`)

- **`RA1` [turunan — diterima 2 Des 2026]:** Pemilik Spec 7 di `CLAUDE.md` diperbarui menjadi `Abhista (pemilik repo)`, dan pengecualian terbatas dataset eksternal Mamikos diperluas mencakup `price-prediction` serta `room-data-analysis` dengan syarat privasi dan larangan publikasi ulang yang identik.
- **`RA2` [turunan — diterima 2 Des 2026]:** BQ4 memuat dataset pertanyaan Spec 8 melalui `pipelines.chatbot_dataset.validate.load_sources(...)` agar membaca 248 baris aktual di `data/simulated/chatbot-questions/questions.csv` sekaligus otomatis menyerap `data/clean/chatbot-questions/questions.csv` bila kelak terisi data nyata.
- **`RA3` [turunan — diterima 2 Des 2026]:** Penentuan wilayah fokus membaca `KOST_MAP_LAT`/`KOST_MAP_LNG` dari env lokal scratchpad di memori untuk menemukan kecamatan terdekat (`Rungkut`), lalu memilih **5 kecamatan tetangga** terdekat terhadap titik tengah `Rungkut` (`Gunung Anyar`, `Sukolilo`, `Tenggilis Mejoyo`, `Wonocolo`, `Wonokromo`) sehingga urutan tetangga pun tidak membocorkan posisi presisi Kost Umik Susi. Hanya nama kecamatan yang ditulis ke keluaran.
- **`RA4` [turunan — diterima 2 Des 2026]:** Pemisahan kamar mandi memakai `fac_bath_k_mandi_dalam == 1` (`KM Dalam`) vs `0` (`KM Luar / lainnya`) karena cocok 100% dengan `has_private_bathroom` sedangkan `fac_bath_k_mandi_luar` memiliki tumpang-tindih (`629` keduanya 0 dan `602` keduanya 1; dicatat jujur di `sanity-checks.csv`). Kelompok `n < 10` ditandai `"data terlalu sedikit"` dengan statistik kosong (`""`).
- **`RA5` [turunan — diterima 2 Des 2026]:** Pembandingan fasilitas serupa BQ2 menggabungkan rincian `(kecamatan × KMD)` dengan ringkasan strata tertimbang `(kecamatan, KMD, Wi-Fi, kelompok_luas <12 / 12–<16 / >=16 m² / tidak tercatat)` hanya pada strata `n_ac >= 10` dan `n_non_ac >= 10`, plus rujukan baca-saja *permutation importance* `fac_room_ac` dari `price-eval.json`.
- **`RA6` [turunan — diterima 2 Des 2026]:** Visualisasi memakai `matplotlib` terpin `==` (beserta transitifnya) **hanya di `ml/requirements-dev.txt`** (`ml/requirements.txt` tidak disentuh), backend `Agg`, desain polos berlatar putih berbahasa Indonesia dengan sumber data di keterangan bawah.
- **`RA7` [turunan — diterima 2 Des 2026]:** Keluaran dibatasi tepat pada 6 CSV agregat di `data/clean/market-analysis/` dan 4 PNG di `docs/analysis/figures/`; metadata PNG dinonaktifkan agar deterministik byte-for-byte lintas dua run; nama berkas tidak memicu pola penjaga CSV Mamikos.
- **`RA8` [turunan — diterima 2 Des 2026]:** `ml/notebooks/analisis-pasar.ipynb` ditulis sebagai JSON `nbformat` 4.5 valid yang memanggil `pipelines.market_analysis` tanpa menambah paket `jupyter`/`ipykernel` ke `ml/requirements-dev.txt`.
- **`RA9` [turunan — diterima 2 Des 2026]:** Penyaringan Spec 7 diselaraskan dengan `price-prediction` v3: `property_category = kontrakan` dibuang di Tahap 1 sebelum BQ1–BQ3 (`9.500 → 9.309` baris bersih kos-saja / `8.429` grup unik; 5 kecamatan tetangga `Rungkut` terverifikasi tetap identik), menambah cek `SC11` (`0` kontrakan), dan memutakhirkan rujukan baca-saja ke model v3 (`rujukan_model_v3`).
- **`RA10` [turunan — diterima 2 Des 2026]:** Untuk `selisih_persen` tertimbang pada `strata_fasilitas_serupa`, dipilih rumus rasio `(selisih_rp tertimbang / median_non_ac_rp tertimbang) × 100%` (bobot `w_s = n_ac_s + n_non_ac_s` pada strata dengan kedua sisi `n >= 10`) agar konsisten 100% secara aritmetika dengan kolom rupiah pada tabel dan sel tunggal.
- **`RA11` [turunan — diterima 2 Des 2026]:** Pemecahan BQ2 menurut `electricity_included` (`termasuk` / `tidak` / `tidak_diketahui`) pada `Rungkut` dan `Area sekitar` ditulis dalam dua lapis di `bq2-ac-price-gap.csv`: `wilayah_listrik` (keseluruhan, 6 baris) dan `wilayah_listrik_kmd` (dipisah KM Dalam vs KM Luar/lainnya, 12 baris), keduanya dengan syarat kedua sisi `n >= 10` dan melaporkan sel kurang data sebagai `"data terlalu sedikit"`.

### Revisi 2 (`RA12`–`RA17`, disetujui pemilik repo 7 Desember 2026)

- **`RA12`:** Rujukan model memakai `price-eval.json` aktif tanpa kode versi yang ditanam: kini v4 (`fac_room_ac` peringkat #1 dari 86 fitur). Data v4 sama dengan v3 (SHA, `9.309` baris, `8.429` grup), sehingga `SC10` tetap berlaku.
- **`RA13`:** Potret kamar diambil sekali lewat skrip Admin SDK baca-saja yang mengikuti pola `report-room-completeness.ts` (penolakan berkas kunci, guard emulator `demo-`, error hanya nama kelas). Penyaringan memakai aturan kamar publik (`isActive`, `verified`) ditambah `dataSource != simulated`, seperti sitemap. Hanya kolom pada Requirement 7.1 yang ditulis.
- **`RA14`:** Pemetaan 16 fasilitas BQ3 ke data Kost Umik Susi: kunci kamar (`bed`→kasur, `wardrobe`→lemari, `desk`→meja, `sitting_toilet`→kloset duduk, `shower`→shower, `private_bathroom`→kamar mandi dalam, `hot_water`→air panas), `ac`→AC, Wi-Fi = kunci kamar `wifi` atau profil `shared_wifi`, profil (`motorcycle_parking`→parkir motor, `car_parking`→parkir mobil, `cctv`→CCTV, `listrik_termasuk_harga`→listrik termasuk tarif), dan dapur bersama, kulkas bersama, serta mesin cuci bersama ditulis `"tidak ada pilihan di panel"`. Fasilitas yang tidak dicentang ditulis "tidak dicentang", bukan "tidak ada".
- **`RA15`:** Posisi harga dibandingkan dengan kecamatan Kost Umik Susi saja (Rungkut), per segmen BQ1, ditambah harga per m². Ini potret per tanggal, bukan penilaian harga.
- **`RA16`:** BQ5 dilaporkan sebagai potret status pada tanggal potret dan cakupan hari indikator. Chat dibaca lewat `listChatEventsWindow()` (jendela 30 hari, satu-satunya pembaca chat yang ada); kunjungan dan klik lewat pembaca "semua hari" yang sudah dipakai unduhan CSV.
- **`RA17`:** Grafik ke-5 `posisi-harga-kamar-kost.png`: per segmen, batang P25–P75 Rungkut, tanda median, dan titik harga kamar Kost Umik Susi dengan offset vertikal tetap menurut urutan kode. Laporan ditulis dua lapis (Requirement 5.3).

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
8. **Revisi 2 (`ml`):** potret sintetis di `tmp_path`: 7 CSV dan 5 PNG dengan potret, 6 dan 4 tanpa; isi BQ3 dari potret; posisi harga (segmen pasar `n < 10` kosong, hitungan di bawah/di dalam/di atas, harga per m²); determinisme dengan potret; kolom potret hilang dan nama berkas tanpa tanggal gagal dengan kode `1`.
9. **Revisi 2 (`web/tests/export-rooms-snapshot.test.ts`):** penyaringan draf, nonaktif, dan simulasi; kolom persis; nama kamar tidak keluar; luas dan harga kosong; escaping CSV; profil kosong; cakupan indikator; sumber skrip tanpa fungsi tulis, dengan penolakan berkas kunci dan guard `demo-`; entri npm.
