# Requirements — price-prediction

> **Status:** Iterasi 1 disetujui sekaligus (`requirements.md`, `design.md`, `tasks.md`, 2 Desember 2026); Iterasi 2 (fitur lokasi, `PP9`–`PP12`) disetujui sekaligus 2 Desember 2026; Iterasi 3 (keluarkan `property_category = kontrakan`, `PP13`–`PP14`) disetujui sekaligus 2 Desember 2026; **Iterasi 4 (fitur jarak ke kampus, `PP15`–`PP16`)** disetujui pemilik repo sekaligus pada 2 Desember 2026 (`docs/keputusan.md`).
>
> **Pemilik spec:** proyek pribadi pemilik repo (rujukan peran tim awal: tim data / Andi, `CLAUDE.md` bagian 3 dan 10).
>
> **Sumber:**
>
> - Keputusan pemilik repo (2 Desember 2026, `docs/keputusan.md`): membuka spec `price-prediction` dengan dataset eksternal iklan kost Surabaya hasil *scraping* Mamikos oleh anggota tim (Andi) sekitar 12 November 2026 (`kos_surabaya_clean.csv`, disimpan sengaja di luar repo dan tidak boleh disalin atau di-commit ke repo); pengecualian tunggal terhadap batas "tanpa scraping" di `CLAUDE.md` bagian 6 khusus untuk dataset ini; syarat penggunaan Mamikos belum diperiksa (risiko diterima pemilik repo); data hanya dipakai untuk analisis dan perkiraan harga pasar internal (bahan pertimbangan pemilik, bukan harga resmi Kost Umik Susi) dan tidak dipublikasikan ulang; rincian turunan `PP1`–`PP8`;
> - Keputusan pemilik repo — Iterasi 2 fitur lokasi (2 Desember 2026, `docs/keputusan.md`): menambah fitur lokasi (`latitude`, `longitude`, jarak haversine ke titik tengah kecamatan, dan kepadatan iklan radius 1 km) atas **alasan domain yang ditetapkan sebelum melihat hasil iterasi 2** (harga kost sangat bergantung pada lokasi tepat dekat kampus/jalan besar/pusat kegiatan, dan koordinat juga tersedia untuk Kost Umik Susi dari konfigurasi); arsip pembanding v1; gerbang penggantian `CV R² > 0,7152`; larangan koordinat iklan individual di artefak commit; rincian turunan `PP9`–`PP12`;
> - Keputusan pemilik repo — Iterasi 3 cakupan kamar kost tanpa `kontrakan` (2 Desember 2026, `docs/keputusan.md`): mengeluarkan baris `property_category = kontrakan` (rumah sewa utuh) **sebelum** pembagian data karena model ini ditujukan khusus bagi pasar **kamar kost**; mengarsipkan hasil v2 (`price-eval-v2.json` & `price-model-meta-v2.json`); mempertahankan aturan pembagian, daftar fitur v2, dan grid model tanpa perubahan; menjadikan v3 model aktif atas dasar **perbaikan cakupan data** (bukan gerbang skor CV, karena data latih/uji v2 dan v3 berbeda dan skor CV-nya tidak sebanding langsung); rincian turunan `PP13`–`PP14`;
> - `CLAUDE.md` bagian 2, 3, 5, 6, 8, 9, 10, dan 12;
> - `data/data-dictionary.md` bagian "Dataset harga kost Surabaya (eksternal — di luar repo)".
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, `WHERE`, dan `SHALL` tetap berbahasa Inggris.
>
> **Penanda:**
>
> - **[turunan]**: rincian teknis `PP1`–`PP8` (Iterasi 1), `PP9`–`PP12` (Iterasi 2), dan `PP13`–`PP14` (Iterasi 3) yang diterima pemilik repo pada 2 Desember 2026 lewat persetujuan rencana kerja.

## Cakupan

Termasuk:

- Tata kelola dan penjaga repositori agar berkas CSV data Mamikos tidak pernah masuk atau ter-track git (`.gitignore` + test penjaga git di `ml/tests/test_boundaries.py`).
- Pipeline luring deterministik `python -m pipelines.price_prediction --data <path>` (atau env `PRICE_DATA_PATH`, tanpa nilai bawaan ke dalam repo) yang menjalankan validasi masukan, penyaringan baris bertahap, pengelompokan anti-bocor `group_id`, pembagian latih/uji 80/20 (`seed = 42`), `GroupKFold` 5 lipatan di data latih saja, perbandingan 4 keluarga model (`baseline_subdistrict_median`, `Ridge`, `RandomForestRegressor`, `HistGradientBoostingRegressor` — hanya `scikit-learn`) pada target asli dan `log(harga)`, pemilihan model murni dari CV, evaluasi satu kali pada data uji, analisis galat per rentang harga dan per `subdistrict`, serta *permutation importance*.
- Artefak keluaran yang boleh di-commit di `ml/artifacts/`: `price-model.joblib`, `price-model-meta.json`, dan `price-eval.json` (bebas data mentah, sampel baris, URL, maupun judul iklan).
- Suite uji `pytest` di `ml/tests/test_price_prediction.py` memakai data sintetis kecil buatan test (bukan potongan data Mamikos).
- Dokumentasi kamus data di `data/data-dictionary.md`, catatan uji di `docs/testing/price-prediction.md`, bagian `"Prediksi harga"` di `README.md` (seluruh angka dari `price-eval.json`), dan pembaruan `docs/STATUS.md`.
- Penambahan `pandas` terpin hanya di `ml/requirements-dev.txt` agar `ml/requirements.txt` dan image `kost-ml` tetap tidak berubah.

Tidak termasuk:

- Endpoint HTTP baru di `kost-ml` maupun perubahan `docs/openapi.json` (`test_no_price_prediction_endpoint_is_registered` tetap berlaku).
- Tampilan web atau integrasi dengan `kost-web` (`web/` tidak diubah).
- Deploy ke Google Cloud Run atau perintah apa pun ke proyek Google Cloud.
- Publikasi ulang atau penyimpanan salinan dataset mentah Mamikos di dalam repo.

## Istilah

| Istilah | Arti |
| --- | --- |
| Dataset eksternal | Berkas CSV `kos_surabaya_clean.csv` di luar repo yang path-nya hanya diberikan lewat `--data` atau env `PRICE_DATA_PATH`. |
| `group_id` | Pengenal properti kost berbasis pembulatan koordinat 4 desimal digabung nama `subdistrict` ternormalisasi (`"<subdistrict_norm>\|<lat:.4f>\|<lon:.4f>"`) agar beberapa tipe kamar pada kost yang sama tidak terpecah antara data latih dan data uji. |
| Kolom terlarang | Kolom yang membocorkan target harga (harga periode lain, `price_per_m2`, `price_tag`, `title_price*`, `offers_*`, `flag_*`) atau tidak tersedia untuk kamar Kost Umik Susi (rating, ulasan, klik/view/love, status promo platform, URL, ID iklan, judul iklan, waktu scrape). |
| Skala target `raw` vs `log` | Pelatihan langsung pada `price_monthly` rupiah (`raw`) dibandingkan pelatihan pada `ln(price_monthly)` melalui `TransformedTargetRegressor(func=np.log, inverse_func=np.exp)` (`log`), dengan seluruh metrik evaluasi tetap dihitung pada skala rupiah asli. |
| Nilai perkiraan internal | Keluaran model sebagai pembanding harga pasar untuk membantu pertimbangan pemilik Kost Umik Susi; **bukan** harga resmi dan tidak menggantikan harga yang ditetapkan pengelola (`CLAUDE.md` bagian 9). |

## Requirement 1 — Sumber data eksternal, validasi path, dan tata kelola git

**User story:** Sebagai pemilik repo, saya ingin pipeline hanya membaca dataset harga dari path eksternal yang diberikan eksplisit dan repositori memiliki penjaga otomatis terhadap berkas data Mamikos, supaya data mentah tidak pernah bocor ke git.

Acceptance criteria:

- **1.1** WHEN `python -m pipelines.price_prediction` dijalankan, THE pipeline SHALL membaca path berkas CSV dari argumen `--data` (prioritas utama) atau variabel lingkungan `PRICE_DATA_PATH` bila `--data` tidak diberikan, dan SHALL tidak memiliki nilai bawaan yang menunjuk ke dalam repositori.
- **1.2** IF `--data` dan `PRICE_DATA_PATH` keduanya kosong, atau path yang diberikan tidak ada, berupa direktori, tidak terbaca, atau bukan berkas CSV valid, THEN THE pipeline SHALL berhenti dengan kode keluar bukan nol, mencetak pesan error berbahasa Indonesia yang jelas, dan SHALL tidak menulis atau menimpa artefak apa pun.
- **1.3** THE `.gitignore` repositori SHALL memblokir pola `data/external/*.csv`, `data/external/**/*.csv`, `kos_surabaya*.csv`, dan `surabaya_kos*.csv`.
- **1.4** THE suite `pytest` (`ml/tests/test_boundaries.py`) SHALL menyertakan test penjaga yang memeriksa daftar berkas ter-track git (`git ls-files`) dan pola `.gitignore`, dan SHALL gagal apabila ada berkas CSV data Mamikos yang ter-track git atau tidak terblokir `.gitignore`.
- **1.5** THE artefak yang ditulis pipeline (`price-model.joblib`, `price-model-meta.json`, `price-eval.json`, `price-eval-v1.json`, `price-model-meta-v1.json`, serta `price-eval-v2.json` bila v1 dipertahankan) dan seluruh dokumentasi repo SHALL tidak pernah memuat data mentah, sampel baris iklan, daftar iklan, URL iklan, `listing_id`, `room_title`, koordinat iklan individual (`PP9`), koordinat/alamat Kost Umik Susi, maupun path absolut lokal mesin pengembang (`PP7`).

## Requirement 2 — Target `price_monthly` dan penyaringan baris bertahap

**User story:** Sebagai peninjau model, saya ingin baris yang tidak valid atau bertanda cacat dibuang secara transparan dengan jumlah baris tercatat di setiap tahap, supaya kualitas data latih dan uji dapat diaudit.

Acceptance criteria:

- **2.1** THE pipeline SHALL memakai `price_monthly` (rupiah per bulan) sebagai satu-satunya variabel target.
- **2.2** WHEN dataset dibaca, THE pipeline SHALL membuang baris apabila `price_monthly` kosong, non-numerik, non-finite, atau `<= 0`.
- **2.3** WHEN dataset disaring, THE pipeline SHALL membuang baris apabila salah satu dari `flag_price_any`, `flag_size_invalid`, atau `flag_coord_invalid` bernilai benar (`True`/`1`), atau apabila koordinat pembentuk `group_id` (`latitude`/`longitude`) kosong atau non-finite.
- **2.4** IF ambang outlier tambahan diterapkan di luar penyaringan R2.2–R2.3, THEN ambang tersebut SHALL dihitung hanya dari data latih (tidak pernah dari gabungan atau data uji). Pada rancangan ini (`PP2`), tidak ada pembuangan baris tambahan di luar R2.2–R2.3, data uji tidak pernah disaring ulang demi mengejar skor (`CLAUDE.md` bagian 9), dan statistik kuantil `price_monthly` pada data latih saja dicatat di `price-eval.json`.
- **2.5** THE pipeline SHALL mencatat jumlah baris di setiap tahap (total baris mentah, dibuang karena harga tidak valid, dibuang per masing-masing flag `flag_price_any`/`flag_size_invalid`/`flag_coord_invalid`, total baris valid tersisa, jumlah baris latih, jumlah baris uji, serta jumlah `group_id` unik di masing-masing bagian) di `price-model-meta.json` dan `price-eval.json`.
- **2.6** IF berkas CSV kehilangan salah satu kolom wajib (target, flag penyaringan, kolom `group_id`, atau fitur inti) atau seluruh baris gugur penyaringan sehingga tidak cukup untuk split/CV, THEN THE pipeline SHALL berhenti dengan kode keluar bukan nol dan pesan jelas tanpa menulis artefak.

## Requirement 3 — Pengelompokan anti-bocor dan pembagian latih/uji

**User story:** Sebagai pengembang ML, saya ingin kamar-kamar dari kost yang sama selalu berada di sisi pembagian yang sama dan data uji hanya dibuka sekali sesudah model dikunci, supaya skor evaluasi tidak menggelembung akibat kebocoran data.

Acceptance criteria:

- **3.1** THE pipeline SHALL membentuk `group_id` per properti kost dari kombinasi nama `subdistrict` ternormalisasi (huruf kecil, spasi tepi dibuang) dan koordinat `(latitude, longitude)` dibulatkan 4 desimal (`"<subdistrict_norm>|<lat:.4f>|<lon:.4f>"`, `PP1`).
- **3.2** WHEN membagi data valid menjadi latih dan uji, THE pipeline SHALL membagi 80% latih / 20% uji berdasarkan `group_id` dengan `seed = 42` (`GroupShuffleSplit`), lalu memverifikasi secara independen bahwa irisan `group_id` antara data latih dan data uji adalah `0`.
- **3.3** WHEN menyetel hyperparameter dan memilih konfigurasi pemenang, THE pipeline SHALL memakai `GroupKFold` 5 lipatan berdasarkan `group_id` di dalam data latih saja, tanpa pernah membaca target maupun fitur data uji.
- **3.4** THE data uji SHALL dibuka tepat satu kali setelah seluruh pilihan hyperparameter dan model pemenang terkunci dari hasil CV data latih; mengubah nilai target di data uji SHALL tidak mengubah model terpilih, hyperparameter terpilih, maupun satu pun angka skor CV.

## Requirement 4 — Fitur terbatas yang tersedia untuk Kost Umik Susi dan penjaga kolom terlarang

**User story:** Sebagai pemilik kost dan pengembang ML, saya ingin model hanya memakai fitur yang benar-benar bisa diisi untuk kamar Kost Umik Susi dan menolak keras seluruh kolom bocor atau khusus platform, supaya model valid dipakai sebagai pembanding internal.

Acceptance criteria:

- **4.1** THE pipeline SHALL hanya mengizinkan kolom fitur masukan dari daftar izin (*allowlist*): `subdistrict`, `gender` (sebagai kategori string, bukan angka berurutan), `size_m2`, `electricity_included`, `facility_total`, **`latitude`**, **`longitude`** (ditambahkan pada Iterasi 2 setelah baris `flag_coord_invalid` dibuang, karena koordinat juga tersedia untuk Kost Umik Susi dari konfigurasi), dan kolom biner berawalan `fac_*` (kamar, kamar mandi, bersama, parkir, dan sekitar `fac_near_*`), ditambah 2 fitur lokasi turunan (`dist_to_subdistrict_center_km`, `listing_density_1km`) yang dihitung hanya di dalam `Pipeline` dari data fit per lipatan (`R8`).
- **4.2** THE pipeline SHALL melarang keras seluruh kolom bocor atau tidak tersedia untuk Kost Umik Susi masuk sebagai fitur: semua kolom harga lain dan turunannya (`price_monthly`, `price_yearly`, `price_quarterly`, `price_weekly`, `price_daily`, `price_semiannual`, `title_price`, `title_price_unit`, `price_per_m2`, `price_title_time`, `price_remark`, `price_monthly_source`, `price_tag`), seluruh `offers_*`, seluruh `flag_*`, `rating`, `review_count`, `view_count`, `love_count`, `is_booking`, `is_mamirooms`, `goldplus_status`, `level_name`, `available_room`, `booking_type`, `room_tier`, `url`, `listing_id`, `room_title`, `scraped_at`, `property_group`, `kost_type`, dan `room_type_clean`.
- **4.3** IF suatu daftar fitur memuat satu saja kolom terlarang, kolom berawalan `offers_`/`price_`/`flag_`, atau kolom di luar daftar izin R4.1, THEN fungsi validasi fitur SHALL melempar error (`PricePipelineError`) dan menolak pelatihan; perilaku ini SHALL dibuktikan oleh test unit di `ml/tests/test_price_prediction.py`.

## Requirement 5 — Perbandingan model pada preprocessing identik dan skala target asli vs `log`

**User story:** Sebagai peninjau model, saya ingin beberapa keluarga model `scikit-learn` dibandingkan secara adil pada preprocessing dan pembagian yang sama, baik pada skala rupiah langsung maupun transformasi logaritma, supaya pemilihan model berbasis bukti CV.

Acceptance criteria:

- **5.1** THE pipeline SHALL membandingkan empat keluarga model berbasis `scikit-learn` saja (tanpa menambah paket model baru seperti XGBoost/LightGBM/CatBoost) pada pembagian dan preprocessing yang sama (`PP4`, `PP5`):
  - baseline median harga per `subdistrict` (cadangan median global data latih untuk kecamatan tak dikenal);
  - `Ridge`;
  - `RandomForestRegressor`;
  - `HistGradientBoostingRegressor`.
- **5.2** WHEN mengevaluasi keempat keluarga model pada R5.1, THE pipeline SHALL menguji baik target asli (`price_monthly`) maupun target logaritma (`log(price_monthly)` melalui `TransformedTargetRegressor`) untuk setiap keluarga model (total 8 konfigurasi), dan SHALL selalu menghitung seluruh metrik (`R²`, `MAE`, `MAPE`, `RMSE`) pada **skala rupiah asli**.
- **5.3** THE seluruh parameter preprocessing (median/modus imputasi, skala numerik, kategori `OneHotEncoder`, median per `subdistrict` baseline) SHALL di-fit hanya di dalam fold latih saat CV dan di data latih saat pelatihan akhir, tidak pernah menyentuh data uji.
- **5.4** THE pemilihan hyperparameter per konfigurasi dan pemilihan model pemenang akhir SHALL ditentukan murni dari rata-rata CV `R²` skala rupiah di data latih (tie-breaker: rata-rata CV `MAE` terendah), bukan dari skor data uji.

## Requirement 6 — Pelaporan metrik lengkap, analisis galat, *permutation importance*, dan keterbatasan

**User story:** Sebagai pemilik repo dan penilai, saya ingin laporan evaluasi menyajikan angka nyata secara lengkap dan jujur — termasuk bila target `R² > 0,80` tidak tercapai — beserta sebaran galat dan fitur paling berpengaruh.

Acceptance criteria:

- **6.1** WHEN evaluasi pada data uji selesai, THE `ml/artifacts/price-eval.json` SHALL mencatat untuk seluruh 8 konfigurasi:
  - skor CV rata-rata ± simpangan baku (`mean`, `std`, dan daftar skor per fold) untuk `R²`, `MAE`, `MAPE`, dan `RMSE`;
  - skor data uji untuk `R²`, `MAE`, `MAPE`, dan `RMSE` secara berdampingan dengan skor CV;
  - status ketercapaian target `R² > 0,80` pada data uji (`target_r2_threshold = 0.80`, `target_r2_met = true|false`).
- **6.2** IF `R²` model terpilih pada data uji tidak mencapai `0,80`, THEN laporan evaluasi, `docs/testing/price-prediction.md`, dan `README.md` SHALL melaporkannya apa adanya secara jujur tanpa mengubah data uji atau menyembunyikan hasil (`CLAUDE.md` bagian 9 dan 12).
- **6.3** THE laporan evaluasi SHALL menyajikan analisis galat model terpilih pada data uji menurut:
  - rentang harga bulanan (`< Rp750.000`, `Rp750.000–< Rp1.250.000`, `Rp1.250.000–< Rp2.000.000`, `>= Rp2.000.000`) berisi jumlah data, `MAE`, `MAPE`, `RMSE`, median galat absolut, dan bias;
  - `subdistrict` untuk kecamatan dengan jumlah data uji memadai (`n >= 20`, `PP6`), serta ringkasan jumlah kecamatan di bawah ambang dukungan.
- **6.4** THE laporan evaluasi SHALL menghitung *permutation importance* (`scoring="r2"`, `n_repeats=10`, seed tetap) pada pipeline model terpilih di data uji setelah model dikunci, melaporkan top 15 fitur paling berpengaruh (`importance_mean`, `importance_std`), dan menjelaskan secara eksplisit bahwa perhitungan dilakukan pasca-kunci (bukan untuk seleksi fitur).
- **6.5** THE laporan evaluasi dan `README.md` SHALL mencantumkan daftar keterbatasan (harga iklan bukan transaksi, potret satu waktu 12 November 2026, bias platform Mamikos, `electricity_included` mayoritas `tidak_diketahui`, 88 baris `kontrakan`, syarat penggunaan Mamikos belum diperiksa, dan hasil prediksi bukan harga resmi Kost Umik Susi).

## Requirement 7 — Artefak deterministik, `pytest` sintetis, dan dokumentasi `README.md`

**User story:** Sebagai pengembang dan peninjau, saya ingin pipeline dapat dijalankan ulang secara deterministik, teruji otomatis tanpa bergantung pada data eksternal, dan terdokumentasi jelas di `README.md`.

Acceptance criteria:

- **7.1** WHEN `python -m pipelines.price_prediction --data <path>` dijalankan dua kali berturut-turut dengan `seed = 42` pada berkas masukan yang sama, THE isi `price-model-meta.json`, `price-eval.json`, dan prediksi pada data uji SHALL identik (deterministik).
- **7.2** THE `ml/artifacts/price-model-meta.json` SHALL mencatat versi Python, versi paket terpin (`scikit-learn`, `numpy`, `scipy`, `joblib`, `pandas`, dsb.), daftar fitur lengkap, SHA-256 dataset, basename berkas (tanpa path absolut lokal), rentang `scraped_at`, jumlah baris/grup per tahap, dan parameter model terpilih; `ml/artifacts/price-model.joblib` SHALL dapat dimuat kembali dengan `joblib.load` dan menghasilkan prediksi numerik pada masukan fitur kamar baru.
- **7.3** THE `ml/requirements.txt` dan image `kost-ml` SHALL tidak berubah; paket `pandas` terpin hanya boleh berada di `ml/requirements-dev.txt` dan lingkungan `ml/.venv` SHALL lulus `pip check`.
- **7.4** THE suite `pytest` (`ml/tests/test_price_prediction.py`) SHALL berjalan luring hanya menggunakan data sintetis kecil buatan test di direktori sementara (`tmp_path`, bukan potongan data Mamikos) dan SHALL menguji: gerbang kolom terlarang, determinisme dua kali run, 0 kebocoran `group_id`, data uji tidak dipakai memilih model, pesan jelas bila `--data` / `PRICE_DATA_PATH` tidak ada, serta penyaringan baris.
- **7.5** THE `README.md` SHALL memiliki bagian `"Prediksi harga"` yang menjelaskan masalah bisnis (perkiraan harga pasar untuk bahan pertimbangan pemilik, bukan harga resmi), sumber data secara jujur, preprocessing, tabel perbandingan seluruh konfigurasi (CV vs uji), alasan pemilihan model, keterbatasan, serta perintah menjalankan ulang pipeline, dengan seluruh angka diambil langsung dari `ml/artifacts/price-eval.json` (serta `price-eval-v1.json` dan `price-eval-v2.json` bila v1 dipertahankan).

## Requirement 8 — Iterasi 2: Fitur lokasi anti-bocor, arsip v1, gerbang CV `R² > 0,7152`, dan pelaporan jujur v1 vs v2

**User story:** Sebagai pemilik repo, saya ingin menguji penambahan fitur lokasi atas alasan domain pada pembagian data yang identik dengan Iterasi 1, menyimpan hasil Iterasi 1 apa adanya sebagai pembanding, mengganti model aktif hanya bila CV `R²` benar-benar meningkat, dan memastikan artefak commit bebas koordinat iklan individual.

Acceptance criteria:

- **8.1** BEFORE menjalankan Iterasi 2, THE repositori SHALL menyimpan salinan apa adanya dari `ml/artifacts/price-eval.json` dan `ml/artifacts/price-model-meta.json` Iterasi 1 sebagai `ml/artifacts/price-eval-v1.json` dan `ml/artifacts/price-model-meta-v1.json`.
- **8.2** WHILE menjalankan Iterasi 2, THE pembagian data latih/uji (`80/20` per `group_id`), aturan pembentukan `group_id`, `seed = 42`, penyaringan baris R2, dan daftar kolom terlarang R4.2 (`FORBIDDEN_COLUMNS` & `FORBIDDEN_PREFIXES`) SHALL tetap identik dengan Iterasi 1.
- **8.3** WHEN melatih setiap lipatan CV maupun pelatihan akhir, THE `LocationFeatureTransformer` di dalam `Pipeline` `scikit-learn` SHALL menghasilkan:
  - fitur langsung `latitude` dan `longitude` (sesudah `flag_coord_invalid` dibuang);
  - `dist_to_subdistrict_center_km`: jarak haversine (km) ke titik tengah (median `(lat, lon)`) kecamatannya yang dihitung **hanya dari data fit** (di dalam tiap lipatan CV dari data latih lipatan itu, dengan cadangan median global data fit untuk kecamatan tak dikenal);
  - `listing_density_1km`: jumlah iklan dalam radius `1,0 km` yang dihitung **hanya dari data fit**, tanpa menghitung iklan dengan `group_id` yang sama pada saat `fit_transform`, dan menyimpan **hanya statistik agregat** (grid spasial 2D berkuantisasi + median per kecamatan, tanpa koordinat iklan individual maupun daftar `group_id`, `PP9`).
- **8.4** IF baris inferensi baru memiliki `subdistrict` tak dikenal atau `latitude`/`longitude` hilang (`NaN`), THEN `LocationFeatureTransformer` + `SimpleImputer` SHALL tetap menghasilkan prediksi numerik finite (memakai median global data fit untuk kecamatan tak dikenal dan imputasi median untuk nilai hilang) tanpa error.
- **8.5** WHEN membandingkan 4 keluarga model × (`raw`, `log`) pada Iterasi 2, THE pipeline SHALL tetap memakai `scikit-learn` saja dan boleh memperluas grid `HistGradientBoostingRegressor` (`max_iter`, `l2_regularization`, `PP10`) yang dicatat eksplisit di `design.md` dan `price-eval*.json`.
- **8.6** WHEN kandidat terbaik Iterasi 2 dipilih murni dari rata-rata CV `R²` data latih, THE pipeline SHALL membandingkannya dengan CV `R²` Iterasi 1 (`0,715203` di `price-eval-v1.json`) **sebelum** data uji dibuka (`PP11`):
  - IF `CV R² v2 > CV R² v1`, THEN model v2 menggantikan `price-model.joblib`, `price-model-meta.json`, dan `price-eval.json` aktif;
  - IF `CV R² v2 <= CV R² v1`, THEN `price-model.joblib`, `price-model-meta.json`, dan `price-eval.json` milik v1 SHALL tidak ditimpa (v1 tetap dipakai), sementara hasil evaluasi v2 ditulis ke `ml/artifacts/price-eval-v2.json`.
- **8.7** THE suite `pytest` sintetis (`ml/tests/test_price_prediction.py`) SHALL membuktikan bahwa titik tengah kecamatan dan kepadatan 1 km hanya dihitung dari data fit, iklan dengan `group_id` sama tidak ikut terhitung saat `fit_transform`, artefak `price-model.joblib` tidak menyimpan koordinat iklan individual maupun `group_id`, dan kedua cabang gerbang penggantian v2 vs v1 bekerja benar.
- **8.8** THE `docs/testing/price-prediction.md` dan `README.md` SHALL memuat tabel perbandingan v1 vs v2 berdampingan (CV dan uji; `R²`, `MAE`, `MAPE`, `RMSE`), status target `R² > 0,80` apa adanya, galat per rentang harga, *permutation importance* v2 (`PP12`), serta catatan jujur: *"iterasi kedua pada pembagian data yang sama; data uji sudah pernah dibuka di iterasi 1; perubahan fitur ditetapkan dari alasan domain, bukan dari skor uji"*, dengan seluruh angka hanya berasal dari berkas eval.

## Requirement 9 — Iterasi 3: Cakupan khusus kamar kost (keluarkan `kontrakan`), arsip v2, dan pelaporan jujur v1/v2/v3

**User story:** Sebagai pemilik repo, saya ingin model prediksi harga hanya dilatih dan dievaluasi pada iklan **kamar kost** (tanpa baris rumah sewa utuh `property_category = kontrakan`), menyimpan arsip v2 utuh, menjadikan v3 model aktif atas dasar perbaikan cakupan data, dan melaporkan perbandingan v1/v2/v3 secara jujur termasuk fakta bahwa data uji berubah dan sudah pernah dibuka pada iterasi sebelumnya.

Acceptance criteria:

- **9.1** BEFORE menjalankan Iterasi 3, THE repositori SHALL menyimpan salinan byte-per-byte dari `ml/artifacts/price-eval.json` dan `ml/artifacts/price-model-meta.json` Iterasi 2 sebagai `ml/artifacts/price-eval-v2.json` dan `ml/artifacts/price-model-meta-v2.json`, dan kedua berkas arsip tersebut SHALL tidak pernah tertimpa oleh eksekusi pipeline mana pun (`PP14`).
- **9.2** WHEN dataset dibaca pada Iterasi 3, THE pipeline SHALL mewajibkan kolom `property_category` tersedia di CSV masukan (namun tetap menolaknya sebagai fitur model) dan SHALL mengeluarkan seluruh baris dengan `property_category` bernilai `kontrakan` (tidak peka huruf besar/kecil dan spasi tepi) pada **Tahap 1 penyaringan sebelum pembagian data** (`PP13`), lalu mencatat `dropped_kontrakan` dan `after_scope_filter_rows` di `price-model-meta.json` dan `price-eval.json`.
- **9.3** WHILE menjalankan Iterasi 3, THE aturan pembagian (`group_id` 4 desimal + `subdistrict`, `GroupShuffleSplit` 80/20, `seed = 42`, `GroupKFold` 5 lipatan di data latih saja), daftar fitur v2 (`84` masukan + `2` lokasi turunan = `86`), daftar kolom terlarang (`FORBIDDEN_COLUMNS` & `FORBIDDEN_PREFIXES`), dan grid hyperparameter 4 keluarga model × (`raw`, `log`) SHALL tidak berubah.
- **9.4** WHEN model terbaik Iterasi 3 dipilih murni dari rata-rata CV `R²` skala rupiah di data latih kos-saja, THE model v3 SHALL langsung menggantikan v2 sebagai model aktif (`ml/artifacts/price-model.joblib`, `price-model-meta.json`, `price-eval.json`) **tanpa** gerbang perbandingan `CV R² v3 > CV R² v2`, karena skor CV v2 dan v3 dihitung pada dataset berbeda dan tidak sebanding langsung (`PP14`). Gerbang `--baseline-eval` tetap dipertahankan untuk iterasi mendatang pada dataset yang sama (dengan berkas cadangan saat ditolak `price-eval-candidate.json`).
- **9.5** THE suite `pytest` sintetis (`ml/tests/test_price_prediction.py`) SHALL menyediakan test gerbang yang membuktikan tidak ada satu pun baris `kontrakan` di data latih maupun data uji (`kontrakan_in_train == 0`, `kontrakan_in_test == 0`), kegagalan bersih bila seluruh baris adalah `kontrakan` atau kolom `property_category` hilang, serta audit bahwa artefak `price-model.joblib` tetap tidak menyimpan koordinat iklan individual maupun `group_id`.
- **9.6** THE `docs/testing/price-prediction.md` dan `README.md` SHALL memuat tabel perbandingan berdampingan **v1, v2, dan v3** (CV dan uji; `R²`, `MAE`, `MAPE`, `RMSE`; jumlah baris valid/latih/uji; status target `R² > 0,80`), galat per rentang harga dan `subdistrict` v3, *permutation importance* v3 (84 & 86 fitur), alasan penggantian aktif atas dasar perbaikan cakupan data (bukan gerbang skor), serta catatan jujur: *"iterasi 3 memperbaiki cakupan data (mengeluarkan rumah kontrakan); data uji ikut berubah karena baris kontrakan dikeluarkan; data uji sudah pernah dibuka pada iterasi 1 dan 2"*.

## Requirement 10 — Iterasi 4: Fitur jarak ke kampus, arsip v3, gerbang CV `R² v4 > CV R² v3`, dan pelaporan v1–v4

**User story:** Sebagai pemilik repo, saya ingin menguji penambahan fitur jarak garis lurus ke kampus terdekat (`dist_nearest_campus_km` dan `nearest_campus`) atas alasan domain pasar kost mahasiswa Surabaya pada pembagian data kos-saja yang identik dengan Iterasi 3, menyimpan arsip v3 utuh, dan mengganti model aktif hanya bila rata-rata CV `R²` benar-benar meningkat dibanding v3.

Acceptance criteria:

- **10.1** BEFORE menjalankan Iterasi 4, THE repositori SHALL menyimpan salinan byte-per-byte dari `ml/artifacts/price-eval.json` dan `ml/artifacts/price-model-meta.json` Iterasi 3 sebagai `ml/artifacts/price-eval-v3.json` dan `ml/artifacts/price-model-meta-v3.json`, dan seluruh berkas arsip v1, v2, serta v3 SHALL tidak pernah tertimpa oleh eksekusi pipeline mana pun (`PP15`).
- **10.2** WHILE menjalankan Iterasi 4, THE data bersih kos-saja (tanpa `property_category = kontrakan`), aturan `group_id`, pembagian 80/20, `seed = 42`, `GroupKFold` 5 lipatan di data latih saja, seluruh fitur v3 lain, daftar kolom terlarang (`FORBIDDEN_COLUMNS` & `FORBIDDEN_PREFIXES`), serta 8 konfigurasi dan grid model SHALL tetap identik dengan Iterasi 3.
- **10.3** WHEN daftar fitur disusun pada Iterasi 4, THE allowlist SHALL menambah tepat dua fitur masukan: `nearest_campus` (kategorikal, 8 kampus di dataset Surabaya) dan `dist_nearest_campus_km` (numerik, jarak garis lurus dalam km), sehingga total fitur menjadi `86` masukan + `2` lokasi turunan = `88` fitur terolah (`PP15`).
- **10.4** WHEN kandidat terbaik Iterasi 4 dipilih murni dari rata-rata CV `R²` skala rupiah di data latih kos-saja, THE pipeline SHALL menerapkan gerbang `--baseline-eval artifacts/price-eval-v3.json` **sebelum** membuka data uji (`PP16`):
  - IF `CV R² v4 > CV R² v3` (`0,732132`), THEN model v4 menggantikan `price-model.joblib`, `price-model-meta.json`, dan `price-eval.json` aktif;
  - IF `CV R² v4 <= CV R² v3`, THEN artefak aktif v3 (`price-model.joblib`, `price-model-meta.json`, `price-eval.json`) SHALL tidak ditimpa dan hasil evaluasi kandidat v4 ditulis ke `ml/artifacts/price-eval-candidate.json`.
- **10.5** THE `price-eval*.json` Iterasi 4 SHALL juga mencatat rincian *permutation importance* per kelompok (`room_bath` dan `share_park_near`) di samping `top_features` top 15, serta `cv_mape_pct_mean` pada metadata model terpilih agar integrasi tahap 2 merujuk langsung angka resmi artefak.
- **10.6** THE suite `pytest` sintetis (`ml/tests/test_price_prediction.py`) SHALL memverifikasi masuknya `nearest_campus` dan `dist_nearest_campus_km`, penolakan kolom terlarang, `0` kontrakan di latih & uji, kedua cabang gerbang `--baseline-eval` (`v4 > v3` vs `v4 <= v3`), dan 0 koordinat iklan individual di `.joblib`.
- **10.7** THE `docs/testing/price-prediction.md` dan `README.md` SHALL memuat tabel perbandingan berdampingan **v1, v2, v3, dan v4** (CV dan uji; `R²`, `MAE`, `MAPE`, `RMSE`; jumlah baris; model aktif), status target `R² > 0,80`, serta catatan jujur: *"data uji sudah dibuka pada iterasi 1–3; v4 dipilih dari CV"*.

## Requirement 11 — Tahap 2: Pemetaan fasilitas kamar, ukuran kamar opsional, dan profil kost Firestore (`PP17`–`PP20`)

**User story:** Sebagai pengelola, saya ingin melengkapi ukuran kamar di form kamar yang sudah ada dan mengisi profil umum kost sekali saja di halaman khusus pengelola tanpa mengganggu data kamar lama maupun katalog publik.

Acceptance criteria:

- **11.1** THE `web/lib/schemas/facilities.ts` (`FACILITY_OPTIONS`) SHALL tetap mempertahankan seluruh 7 key fasilitas baku lama (`bed`, `wardrobe`, `desk`, `chair`, `private_bathroom`, `fan`, `wifi`) dan menambahkan tepat **4 key baru** berdasar *permutation importance* tertinggi pada `ml/artifacts/price-eval.json` v4 aktif: `hot_water` (`"Air panas"`, `0,0421`), `tv` (`"TV"`, `0,0087`), `shower` (`"Shower"`, `0,0080`), dan `sitting_toilet` (`"Kloset duduk"`, pasangan `fac_bath_kloset_jongkok` `0,0064`), tanpa migrasi dokumen kamar lama; keempat key baru tampil di form kamar yang sama dan di halaman publik seperti fasilitas baku lainnya (`PP17`).
- **11.2** THE `rooms/{code}` SHALL menambah hanya dua field opsional baru: `roomLengthM` (panjang kamar dalam meter) dan `roomWidthM` (lebar kamar dalam meter), keduanya berupa angka positif `0,5–20` meter (maks 2 desimal) atau `null` (aturan pasangan: isi keduanya atau kosongkan keduanya; tanpa `.default()` di `room.ts`). Dokumen kamar lama tanpa kedua field terbaca sebagai `null` tanpa migrasi. Bunyi lama "`PublicRoom` SHALL tidak mengekspor `roomLengthM` maupun `roomWidthM`" dicabut 4 Desember 2026 atas keputusan pemilik repo: ukuran kamar menjadi informasi publik (`public-catalog` R2.12–R2.14).
- **11.3** THE Firestore SHALL menambah tepat satu dokumen baru `siteSettings/kostProfile` (aturan `firestore.rules` tetap tolak-semua untuk seluruh akses klien; tanpa migrasi atau perubahan field lama), dikelola lewat halaman pengelola baru `/pengelola/profil-kost` (`AdminGate` + `<Suspense>`, `no-store`, `adminAction`, skema Zod tunggal form & server, tautan di kepala panel dan dashboard `/pengelola`).
- **11.4** THE `/pengelola/profil-kost` SHALL memuat hanya:
  - jenis kost (`putra`, `putri`, `campur`);
  - listrik termasuk harga (`termasuk` / `tidak` / `tidak_diketahui`);
  - 8 fasilitas bersama/parkir/sekitar terpilih berdasar *permutation importance* tertinggi pada `price-eval.json` v4 (`car_parking`, `drying_area`, `shared_dispenser`, `near_minimarket`, `living_room`, `shared_tv`, `laundry_area`, `motorcycle_parking`);
  - karena model aktif v4 memakai fitur kampus: pilihan 8 kampus terdekat (`ITS`, `UBAYA`, `UINSA`, `UK_Petra`, `UNAIR_B`, `UNAIR_C`, `UNESA_Ketintang`, `UPN_Veteran`) dan jarak garis lurus ke kampus dalam km (`0–20`, maks 2 desimal) dengan petunjuk di layar: *"Ukur garis lurus dengan fitur Ukur jarak di Google Maps, dari pin kost ke pin kampus."*
- **11.5** IF pengelola mengirim data profil kost atau ukuran kamar tidak sah (di luar rentang, satu sisi pasangan kosong, atau key tidak dikenal), THEN sistem SHALL menolak dengan pesan berbahasa Indonesia pada kolom terkait dan tidak menulis ke Firestore.
- **11.6** IF pengguna tanpa sesi pengelola sah mengakses `/pengelola/profil-kost` atau memanggil aksi simpannya, THEN halaman dialihkan ke `/pengelola/masuk` (`307`) dan aksi ditolak dengan `UNAUTHENTICATED` tanpa membaca atau menulis Firestore.

## Requirement 12 — Tahap 2: Endpoint internal `POST /predict-price` di `kost-ml` (`PP21`–`PP22`)

**User story:** Sebagai layanan `kost-web`, saya ingin memanggil endpoint internal `POST /predict-price` di `kost-ml` secara deterministik, tervalidasi ketat, terlindungi dari ketidakcocokan versi paket, dan bebas kebocoran log.

Acceptance criteria:

- **12.1** THE `docs/api-contract.md` SHALL diperbarui lebih dulu (v0.7) mendokumentasikan `POST /predict-price`, lalu skema OpenAPI diekspor ulang ke `docs/openapi.json` (`python -m app.export_openapi`) dan terverifikasi byte-per-byte.
- **12.2** WHEN `kost-ml` menerima `POST /predict-price` dengan fitur model aktif v4 yang sah (`size_m2`, `gender`, `electricity_included`, `latitude`, `longitude`, `nearest_campus`, `dist_nearest_campus_km`, `facilities`, opsional `subdistrict` & `facility_total`), THE layanan SHALL:
  - menentukan kecamatan dari `(latitude, longitude)` terhadap titik tengah 31 kecamatan pada `LocationFeatureTransformer` artefak model (dipetakan ke nama kecamatan Title Case pada `OneHotEncoder`) bila `subdistrict` tidak diberikan, tanpa menyimpan koordinat atau nama kecamatan kost secara statis di repo;
  - menghitung perkiraan harga deterministik (`predicted_price`), batas bawah (`max(0, round(pred * (1 - cv_mape_pct / 100)))`), batas atas (`round(pred * (1 + cv_mape_pct / 100))`), `cv_mape_pct`, `model_version`, `resolved_subdistrict`, dan `assumed_absent_features` (daftar terurut kolom biner `fac_*` model yang tidak dikirim / dianggap `0`);
  - membalas `200` dengan `Cache-Control: no-store`.
- **12.3** WHEN `kost-ml` memuat `ml/artifacts/price-model.joblib` saat mulai, THE layanan SHALL memeriksa kecocokan `package_versions` (`scikit-learn`, `numpy`, `scipy`, `joblib`, `pandas`, `python-dateutil`, `tzdata`) terhadap `price-model-meta.json` **sebelum** `joblib.load`. IF versi paket berbeda, artefak hilang, atau artefak rusak, THEN `/health` SHALL tetap menjawab `200` dan `POST /predict-price` SHALL menjawab `503 SERVICE_UNAVAILABLE`.
- **12.4** THE `ml/requirements.txt` SHALL memin `pandas==3.1.2`, `python-dateutil==4.0.0`, dan `tzdata==2026.6` (dipindah dari `requirements-dev.txt`, lulus `pip check`), dan pemuatan `price-model.joblib` SHALL berhasil di dalam image `kost-ml` yang hanya menyalin `app`, `artifacts`, dan `requirements.txt` (tanpa `pipelines/`).
- **12.5** IF body `POST /predict-price` bukan JSON sah → `400 BAD_REQUEST`; IF ada field wajib hilang, nilai di luar rentang, field tak dikenal, atau kunci kolom terlarang (`FORBIDDEN_COLUMNS` / `offers_*` / `price_*` / `flag_*` / di luar allowlist `fac_*`) → `422 VALIDATION_ERROR`; IF inferensi melewati batas waktu → `504 UPSTREAM_TIMEOUT`.
- **12.6** THE log `kost-ml` pada jalur normal maupun error `POST /predict-price` SHALL tidak pernah mencetak nilai fitur (koordinat, ukuran, fasilitas, kecamatan, atau hasil rupiah).

## Requirement 13 — Tahap 2: Kartu "Perkiraan harga pasar" & simulasi di halaman edit kamar (`PP17`–`PP20`)

**User story:** Sebagai pengelola, saya ingin melihat kisaran perkiraan harga pasar kamar dan mencoba simulasi perubahan fasilitas di halaman edit kamar, tanpa pernah menampilkan perkiraan di halaman publik dan tanpa mengganggu pekerjaan harian saat layanan ML mati.

Acceptance criteria:

- **13.1** THE kartu **"Perkiraan harga pasar"** SHALL tampil **hanya** pada halaman edit kamar pengelola `/pengelola/kamar/[code]` di dalam batas `<Suspense>` terpisah, dan SHALL tidak pernah tampil pada halaman publik `/` maupun `/kamar/[code]`.
- **13.2** WHEN isian minimum belum lengkap (salah satu dari: `roomLengthM`/`roomWidthM`, `hasAc`, jenis kost `gender`, atau `nearestCampus`/`distNearestCampusKm` untuk model aktif v4; catatan: `private_bathroom` tidak dicentang berarti KM luar), THE kartu SHALL menampilkan `"Data kamar belum cukup untuk perkiraan"`, daftar isian yang kurang beserta tautan ke tempat mengisinya (`/pengelola/profil-kost` dan/atau `#room-data-heading`), dan SHALL **tidak memanggil `kost-ml`**. Begitu isian lengkap, perkiraan tampil otomatis tanpa deploy ulang.
- **13.3** WHEN isian minimum lengkap dan `kost-ml` menjawab `200`, THE kartu SHALL menampilkan:
  - kisaran `"Rp X – Rp Y per bulan"`;
  - harga resmi kamar di sebelahnya beserta posisi terhadap kisaran (`Di bawah kisaran`, `Dalam kisaran`, `Di atas kisaran`, atau `"Harga resmi belum diisi (draf)"` bila `monthlyPrice` kosong);
  - label **`Simulasi`** bila kamar bersumber data atau status simulasi (`dataSource === "simulated" || statusSource === "simulated"`);
  - keterangan tetap: *"Perkiraan dari iklan Mamikos Surabaya (Nov 2026). Bukan harga resmi. Fasilitas lain dianggap tidak ada."*
- **13.4** WHILE melihat kartu yang berhasil dimuat, pengelola SHALL dapat mencentang/melepas kotak centang sementara (**Simulasi "bagaimana jika"**, tidak disimpan ke Firestore) untuk `AC`, `Kamar mandi dalam`, dan 3 fasilitas paling berpengaruh lainnya (`Air panas`, `TV`, `Parkir mobil`), yang memanggil Server Action `adminAction` untuk menghitung ulang perkiraan, menampilkan kisaran baru dan selisihnya dalam rupiah & persen, serta catatan: *"Bandingkan dengan biaya pemasangan dan listrik."*
- **13.5** THE pemanggilan `kost-web` ke `kost-ml` SHALL berjalan di server melalui `ml-client.ts` memakai ID token metadata server saat `https:` (pola sama dengan chat), tanpa menulis apa pun ke Firestore. IF `ML_BASE_URL` kosong atau `kost-ml` mati, mengembalikan `503`, atau timeout, THEN kartu SHALL menampilkan `"Perkiraan sedang tidak tersedia"` sementara seluruh bagian lain halaman edit kamar dan halaman lain tetap berfungsi normal.
- **13.6** THE fitur Tahap 2 SHALL diverifikasi dengan test unit, emulator, dan Playwright E2E pada lebar `360 px` dan `1280 px`, didokumentasikan di `docs/panduan-pengelola.md`, `docs/testing/price-prediction.md`, `docs/STATUS.md`, dan `docs/keputusan.md`, serta di-deploy berurutan (`kost-ml` B4 lebih dulu, lalu `kost-web` B7) hanya sesudah seluruh gerbang lulus.
