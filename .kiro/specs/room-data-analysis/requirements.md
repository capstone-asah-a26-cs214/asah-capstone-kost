# Requirements — Spec 7 `room-data-analysis`

- **Pemilik spec:** Abhista (pemilik repo).
- **Status persetujuan:** disetujui sekaligus bersama `design.md`, `tasks.md`, dan rincian turunan `RA1`–`RA8` (2 Desember 2026); **Revisi 1 (`RA9`–`RA11`: keluarkan `kontrakan`, rujukan model v3, definisi persis BQ2, pemecahan `electricity_included`, pengamatan Rungkut & rekomendasi AC)** disetujui pemilik repo pada 2 Desember 2026 (`docs/keputusan.md`); **Revisi 2 (`RA12`–`RA17`: potret baca-saja data kamar Kost Umik Susi dari produksi, posisi harga terhadap pasar Rungkut, rujukan model v4, laporan dua lapis)** disetujui pemilik repo pada 7 Desember 2026 (`docs/keputusan.md`).
- **Tujuan bisnis:** menyusun analisis data terstruktur, dapat diulang, dan mudah dibaca pemilik untuk menjawab masalah bisnis Kost Umik Susi dari wawancara 21 Oktober 2026 (`docs/use-case.md`: kost jarang penuh — baru sekali penuh dalam ~4 tahun, promosi bergantung pada mulut ke mulut dan grup kampus, kamar AC paling dicari padahal hanya 4 dari ~20 kamar, pesaing berada tepat di seberang, dan pemilik kesulitan membaca Excel), menggunakan sumber data yang benar-benar tersedia secara jujur.
- **Cakupan:** analisis luring (*offline*) di `ml/pipelines/market_analysis/`, `data/clean/market-analysis/`, `docs/analysis/`, `ml/notebooks/`, dan `data/data-dictionary.md`. Tidak menambah endpoint baru, tidak mengubah `ml/requirements.txt` / image `kost-ml`, dan tidak menjalankan deploy Google Cloud. Perubahan `web/` hanya satu skrip Admin SDK baca-saja `web/scripts/export-rooms-snapshot.ts` beserta fungsi murninya dan test-nya (Revisi 2); kode aplikasi tidak diubah.

---

## Ringkasan Sumber Data

1. **Iklan kost Surabaya (Mamikos, eksternal di luar repo):** `kos_surabaya_clean.csv` hasil *scraping* anggota tim (Andi) sekitar 12 November 2026 (`9.500` baris × `158` kolom). Aturan tata kelola sama dengan spec `price-prediction`: disimpan sengaja di luar repo, tidak disalin/di-commit ke repo, syarat penggunaan Mamikos belum diperiksa (risiko diterima pemilik repo), hanya untuk analisis internal dan tidak dipublikasikan ulang; dibaca lewat `--data` atau env `PRICE_DATA_PATH`.
2. **Dataset pertanyaan chatbot (Spec 8):** gabungan `data/simulated/chatbot-questions/questions.csv` (`222 team_authored` + `26 interview_informed`) dan `data/clean/chatbot-questions/questions.csv` (bila tersedia; saat ini kosong / `0 real_anonymized`).
3. **Hasil evaluasi model `price-prediction` aktif (v4 sejak Revisi 2; sebelumnya v3):** `ml/artifacts/price-eval.json` (kos-saja tanpa `kontrakan`, `hist_gradient_boosting_log`) — hanya dirujuk baca-saja untuk *permutation importance* dan kecocokan jumlah baris bersih, **tidak dilatih ulang**.
4. **Potret data Kost Umik Susi dari Firestore produksi (Revisi 2):** tiga berkas CSV hasil satu kali eksekusi skrip baca-saja `web/scripts/export-rooms-snapshot.ts` (Requirement 7): kamar publik non-simulasi, profil kost (fasilitas bersama dan status listrik), dan cakupan hari data indikator (`visitDays`, `whatsappClickDays`, `chatEvents` 30 hari, `roomStatusEvents`). Data indikator masih terlalu sedikit untuk analisis tren; hanya jumlah hari dan total yang dilaporkan.

---

## Requirement 1 — Tata Kelola Data, Privasi, dan Penentuan Wilayah Fokus

**User Story:** Sebagai pemilik repo dan pemilik Kost Umik Susi, saya ingin analisis pasar membaca dataset eksternal dari luar repo dan menentukan kecamatan Kost Umik Susi dari konfigurasi lokal tanpa pernah menulis data mentah iklan maupun alamat/koordinat Kost Umik Susi ke dalam repo.

### Acceptance Criteria (EARS)

1.1. WHEN pipeline `python -m pipelines.market_analysis` dijalankan dengan argumen `--data <path>` atau variabel lingkungan `PRICE_DATA_PATH`, THE SYSTEM SHALL membaca berkas CSV eksternal dari path tersebut tanpa menyediakan nilai bawaan yang menunjuk ke dalam repo.

1.2. WHEN penentuan kecamatan Kost Umik Susi dilakukan melalui `--kost-env <path>` (atau `KOST_ENV_FILE`, atau env `KOST_MAP_LAT`/`KOST_MAP_LNG`), THE SYSTEM SHALL membaca `KOST_MAP_LAT` dan `KOST_MAP_LNG` hanya di memori untuk mencari kecamatan dengan jarak *haversine* terdekat terhadap median `(latitude, longitude)` data bersih Mamikos, lalu menentukan 3–5 kecamatan tetangga (ditetapkan 5 kecamatan, `RA3`) berdasarkan jarak terdekat ke titik tengah kecamatan tersebut.

1.3. WHILE pipeline berjalan maupun saat menulis keluaran (CSV, PNG, stdout, stderr, laporan, notebook), THE SYSTEM SHALL memastikan hanya **nama kecamatan** yang ditulis ke repo dan TIDAK PERNAH menulis alamat resmi, `KOST_MAP_LAT`/`KOST_MAP_LNG`, nomor proyek GCP, nomor WhatsApp, tautan Google Maps, maupun baris iklan individual (`listing_id`, `url`, `room_title`, `group_id`, koordinat iklan) ke berkas mana pun.

1.4. THE SYSTEM SHALL memastikan berkas `kos_surabaya_clean.csv` tidak pernah disalin ke dalam repo maupun ter-track oleh git (tetap dilindungi `.gitignore` dan `ml/tests/test_boundaries.py`).

---

## Requirement 2 — Data Wrangling 4 Tahap yang Tercatat dan Dapat Diulang

**User Story:** Sebagai analis data (Abhista), saya ingin seluruh langkah penyiapan data (Gathering, Assessing, Cleaning, dan Memeriksa ketepatan) tercatat otomatis dari eksekusi pipeline agar hasil analisis dapat diaudit dan diulang.

### Acceptance Criteria (EARS)

2.1. WHEN tahap **Gathering** dijalankan, THE SYSTEM SHALL mencatat nama berkas sumber, SHA-256, rentang `scraped_at`, jumlah baris mentah, dan jumlah kolom mentah ke `wrangling-summary.csv`.

2.2. WHEN tahap **Assessing** dijalankan, THE SYSTEM SHALL mengukur dan mencatat secara agregat: jumlah nilai kosong pada kolom kunci (`subdistrict`, `size_m2`, `gender`, `electricity_included`, `latitude`, `longitude`, `price_monthly`), keunikan `listing_id` serta duplikasi per `group_id` (memakai aturan identik `price-prediction`: `subdistrict_norm|round(latitude,4)|round(longitude,4)`), jumlah outlier harga (IQR dan P99, dilaporkan tanpa pembuangan diam-diam), cacah seluruh kolom `flag_*`, sebaran `title_price_unit`, konsistensi `price_monthly` vs `title_price` pada iklan bersatuan `bulan`, serta proporsi `property_category` (`kos` vs `kontrakan`).

2.3. WHEN tahap **Cleaning** dijalankan, THE SYSTEM SHALL menerapkan aturan penyaringan kos-saja yang konsisten dengan `price-prediction` v3 (`RA9`): (1) membuang seluruh baris `property_category = kontrakan` sebelum BQ1–BQ3, (2) membuang baris dengan `price_monthly` tidak valid/`<= 0`, dan (3) membuang baris dengan `flag_price_any = True`, `flag_size_invalid = True`, `flag_coord_invalid = True`, atau koordinat tidak finite, serta mencatat jumlah baris sebelum, dibuang (termasuk `tahap_1_dibuang_kontrakan`), dan tersisa di setiap tahap di `wrangling-summary.csv` dan laporan.

2.4. WHEN tahap **Memeriksa ketepatan (*sanity checks*)** dijalankan, THE SYSTEM SHALL menulis hasil pemeriksaan kewajaran ke `sanity-checks.csv`, sekurang-kurangnya mencakup konsistensi `has_ac` vs `fac_room_ac`, `has_private_bathroom` vs `fac_bath_k_mandi_dalam`, `has_wifi`, `has_car_parking`, `has_hot_water`, rentang kewajaran median harga per kecamatan, perbandingan median AC > Non-AC dan KM Dalam > KM Luar, catatan tumpang-tindih `fac_bath_k_mandi_dalam` vs `fac_bath_k_mandi_luar`, kecocokan jumlah baris bersih dan grup unik dengan `ml/artifacts/price-eval.json` (model v3), serta pemeriksaan `SC11` bahwa `0` baris `kontrakan` tersisa pada data bersih.

---

## Requirement 3 — Pertanyaan Bisnis (BQ1–BQ5)

**User Story:** Sebagai pemilik Kost Umik Susi, saya ingin mendapatkan jawaban jujur atas lima pertanyaan bisnis utama (termasuk pengakuan jujur atas pertanyaan yang belum dapat dijawab) agar keputusan harga, fasilitas, dan promosi memiliki dasar data yang jelas.

### Acceptance Criteria (EARS)

3.1. **BQ1 — Kisaran harga pasar per bulan di wilayah sekitar** *(Data: Mamikos bersih + env lokal untuk nama kecamatan; Metode: median, P25–P75, dan `n` per kecamatan fokus × segmen AC/Non-AC × KM Dalam/KM Luar; Status: Terjawab — harga iklan)*:
WHEN BQ1 dihitung, THE SYSTEM SHALL menghasilkan `bq1-price-by-area-segment.csv` yang menyajikan `n_iklan`, `n_grup_properti`, median, P25, dan P75 per bulan di kecamatan Kost Umik Susi dan 5 kecamatan tetangganya, dipisah AC vs Non-AC dan KM Dalam vs KM Luar/lainnya (`RA4`), beserta pembanding ringkas Surabaya keseluruhan.

3.2. **BQ2 — Selisih harga kamar AC dibanding non-AC pada fasilitas serupa & menurut status listrik** *(Data: Mamikos bersih kos-saja + rujukan `ml/artifacts/price-eval.json` v3; Metode: pembandingan selisih median di dalam kecamatan yang sama, kelompok fasilitas serupa, dan pemecahan `electricity_included`, dirujuk ke *permutation importance* model v3 tanpa melatih ulang; Status: Terjawab — hubungan asosiatif pada harga iklan)*:
WHEN BQ2 dihitung, THE SYSTEM SHALL menghasilkan `bq2-ac-price-gap.csv` yang menyajikan selisih median (Rp dan %) AC vs Non-AC pada:
- (a) tiap kecamatan fokus × status kamar mandi (`kecamatan_kmd`);
- (b) pemecahan menurut `electricity_included` (`termasuk`, `tidak`, `tidak_diketahui`) untuk kecamatan Kost Umik Susi (`Rungkut`) dan `Area sekitar`, baik keseluruhan (`wilayah_listrik`) maupun dipisah kamar mandi (`wilayah_listrik_kmd`), hanya untuk sel dengan kedua sisi `n_ac >= 10` dan `n_non_ac >= 10`, serta melaporkan sel yang tidak cukup data sebagai `"data terlalu sedikit"` apa adanya (`RA11`);
- (c) strata fasilitas serupa `(kecamatan, KMD, Wi-Fi, kelompok luas)` tertimbang untuk wilayah sekitar dan Surabaya keseluruhan dengan definisi matematis persis dan konsisten di tabel, grafik, teks laporan, dan kamus data (`RA10`: `selisih_persen = (selisih_rp tertimbang / median_non_ac_rp tertimbang) × 100%`);
- (d) rujukan baca-saja skor *permutation importance* `fac_room_ac` dari `price-eval.json` model aktif (`rujukan_model_v<iterasi>`; **v4** sejak Revisi 2, `RA12`).
Bahasa laporan wajib menyatakan hubungan asosiatif (bukan sebab-akibat) dan harga iklan (bukan harga transaksi), serta mencatat perbandingan hati-hati selisih AC kecamatan kost terhadap kecamatan tetangganya (berbasis angka CSV, termasuk kehati-hatian terhadap pembulatan median iklan).

3.3. **BQ3 — Fasilitas paling umum di kost sekitar** *(Data: Mamikos bersih; Metode: persentase iklan dan persentase properti unik per `group_id` yang memiliki tiap fasilitas; Status: Terjawab — pembanding Kost Umik Susi menunggu konfirmasi pengelola)*:
WHEN BQ3 dihitung, THE SYSTEM SHALL menghasilkan `bq3-facility-prevalence.csv` berisi persentase kost sekitar (kecamatan Kost Umik Susi, area sekitar + 5 tetangga, dan Surabaya keseluruhan) untuk fasilitas utama (Wi-Fi, kasur, lemari, parkir motor, AC, kamar mandi dalam, kloset duduk, meja, dapur bersama, CCTV, kulkas bersama, parkir mobil, air panas, shower, mesin cuci, listrik termasuk), dengan kolom `kost_umik_susi` bernilai `"[perlu data pengelola]"` di seluruh baris sampai fasilitas resmi dikonfirmasi.
WHEN pipeline dijalankan dengan `--rooms-snapshot` (Revisi 2, `RA14`), THE SYSTEM SHALL mengisi kolom `kost_umik_susi` dari potret: fasilitas kamar sebagai jumlah dan proporsi kamar (`"<x> dari <n> kamar (<p>%)"`), fasilitas bersama dari profil kost sebagai fasilitas bersama (bukan fasilitas kamar), dan fasilitas yang tidak punya pilihan di panel pengelola sebagai `"tidak ada pilihan di panel"`; tanggal potret ditulis di laporan.

3.4. **BQ4 — Jenis pertanyaan paling banyak ditanyakan calon penghuni** *(Data: gabungan dataset pertanyaan chatbot Spec 8; Metode: sebaran frekuensi dan proporsi 7 kategori intent beserta rincian `source_type`; Status: Terjawab sebagian — perkiraan berbasis dataset mayoritas buatan tim)*:
WHEN BQ4 dihitung, THE SYSTEM SHALL menghasilkan `bq4-chatbot-intent-distribution.csv` yang menyajikan jumlah baris, persentase, jumlah grup parafrasa, status `answerable`, serta rincian `team_authored`, `interview_informed`, dan `real_anonymized` per intent, dengan penegasan eksplisit bahwa sebagian besar baris adalah buatan tim sehingga merupakan perkiraan, bukan perilaku pengunjung nyata. Laporan Revisi 2 menambahkan bahwa chatbot kini menjawab dari FAQ terverifikasi dan retrieval (RAG), sedangkan sebaran intent dataset tetap perkiraan.

3.5. **BQ5 — Keterisian bulanan dan saluran promosi paling efektif** *(Data: tidak tersedia / belum cukup; Metode: belum dijalankan; Status: **BELUM DAPAT DIJAWAB**)*:
WHILE data rekap hunian bulanan teranonimisasi dari pengelola dan data indikator aplikasi (`/pengelola/indikator`) minimal 2–4 minggu belum tersedia, THE SYSTEM SHALL melaporkan status BQ5 sebagai **`BELUM DAPAT DIJAWAB`** tanpa angka perkiraan/placeholder, serta menuliskan daftar data yang dibutuhkan dan rencana analisisnya secara rinci di laporan.
WHEN potret Revisi 2 tersedia (`RA16`), THE SYSTEM SHALL tetap menyatakan BQ5 belum dapat dijawab sebagai tren, dan menambahkan potret awal: jumlah kamar tersedia, terisi, dan belum terkonfirmasi pada tanggal potret (status simulasi tidak dihitung), serta jumlah hari dan total data indikator yang sudah terkumpul, tanpa menyimpulkan saluran terbaik, beserta kapan data dianggap cukup untuk dianalisis.

3.6. **Posisi harga kamar Kost Umik Susi terhadap pasar Rungkut** *(Revisi 2, `RA15`; Data: potret kamar + Mamikos bersih kecamatan Kost Umik Susi; Metode: per segmen AC/Non-AC × KM Dalam/KM Luar, rentang harga Kost Umik Susi dibanding median dan P25–P75 Rungkut, plus harga per m² bila ukuran tercatat; Status: potret per tanggal, bukan penilaian benar atau salah harga)*:
WHEN pipeline dijalankan dengan `--rooms-snapshot`, THE SYSTEM SHALL menghasilkan `posisi-harga-kost.csv` berisi, untuk 4 segmen dan baris `Semua`: jumlah kamar Kost Umik Susi per status, harga minimum, median, dan maksimum, jumlah kamar yang harganya di bawah P25, di P25–P75, dan di atas P75 pasar, rentang luas dan harga per m² kamar yang ukurannya tercatat, serta `n_iklan`, median, P25, P75 harga, luas, dan harga per m² iklan Rungkut. IF sisi pasar suatu segmen memiliki `n < 10`, THEN THE SYSTEM SHALL mengosongkan statistik pasar segmen itu dan menandainya `"data terlalu sedikit"`.

---

## Requirement 4 — Keluaran Agregat, Aturan `n >= 10`, Grafik, dan Notebook

**User Story:** Sebagai pengembang dan pemilik repo, saya ingin seluruh keluaran pipeline deterministik, aman privasi, mudah dilihat sebagai grafik polos berbahasa Indonesia, dan dapat dipanggil ulang dari notebook tipis.

### Acceptance Criteria (EARS)

4.1. WHEN pipeline dijalankan dengan `--seed` tetap (bawaan `42`), THE SYSTEM SHALL menulis **hanya berkas CSV agregat** ke `data/clean/market-analysis/` (UTF-8 tanpa BOM, akhiran baris LF, urutan baris deterministik) dan **4 grafik PNG** ke `docs/analysis/figures/` sehingga dua kali eksekusi pada masukan yang sama menghasilkan byte berkas yang identik. WHEN `--rooms-snapshot` diberikan (Revisi 2), THE SYSTEM SHALL menulis 7 CSV (ditambah `posisi-harga-kost.csv`) dan 5 PNG (ditambah `posisi-harga-kamar-kost.png`) dengan aturan determinisme yang sama; tanpa potret, keluaran tetap 6 CSV dan 4 PNG.

4.2. IF suatu kelompok ringkasan pada tabel CSV agregat memiliki `n < 10`, THEN THE SYSTEM SHALL tidak menerbitkan angka statistik untuk kelompok tersebut, melainkan menggabungkannya atau menandainya dengan `status_sampel = "data terlalu sedikit"` serta mengosongkan kolom statistiknya (`""`).

4.3. WHEN grafik PNG dihasilkan memakai `matplotlib` (dipin `==` hanya di `ml/requirements-dev.txt`), THE SYSTEM SHALL menghasilkan 4 grafik polos berlatar putih dengan judul, label sumbu, dan legenda berbahasa Indonesia serta keterangan sumber data di bagian bawah grafik.

4.4. THE SYSTEM SHALL menyediakan notebook `ml/notebooks/analisis-pasar.ipynb` berformat valid yang hanya memanggil fungsi di `ml/pipelines/market_analysis/` dan menampilkan hasil tabel/grafik tanpa menduplikasi logika pengolahan data.

---

## Requirement 5 — Draf Laporan Pemilik dan Kamus Data

**User Story:** Sebagai pemilik Kost Umik Susi yang kesulitan membaca Excel, saya ingin laporan berbahasa Indonesia yang sederhana, jujur, langsung menyajikan 5 temuan utama, serta rekomendasi sebagai bahan pertimbangan tanpa janji kosong.

### Acceptance Criteria (EARS)

5.1. WHEN pipeline resmi selesai dijalankan, THE SYSTEM SHALL menyediakan draf laporan `docs/analysis/laporan-analisis-data.md` yang:
- ditandai jelas di bagian atas: **"Draf — menunggu tinjauan pemilik repo"**, sampai pemilik repo menyetujuinya; sesudah itu tanda draf diganti keterangan persetujuan beserta tanggalnya (disetujui 8 Desember 2026);
- diawali bagian **Ringkasan 5 Temuan Utama**;
- memuat ringkasan Data Wrangling 4 tahap;
- menyajikan setiap BQ1–BQ5 dengan struktur konsisten (*Pertanyaan*, *Data*, *Metode singkat*, *Hasil berupa tabel/grafik*, *Arti untuk Kost Umik Susi*, *Keterbatasan*);
- menyajikan bagian **Rekomendasi** secara tegas sebagai *bahan pertimbangan pemilik*, tanpa janji kenaikan hunian atau omzet, dan khusus saran tentang AC membingkainya sebagai bahan pertimbangan yang harus dibandingkan dengan biaya pemasangan, tagihan listrik, dan kebijakan listrik kost (data dari pengelola) tanpa angka biaya karangan;
- seluruh angkanya bersumber langsung dari berkas CSV keluaran pipeline, potret Revisi 2, dan `ml/artifacts/price-eval.json` (model aktif, v4 sejak Revisi 2), serta definisi persis metrik BQ2 tertulis di laporan dan kamus data.

5.3. (Revisi 2, `RA17`) THE SYSTEM SHALL menyusun laporan dalam dua lapis: (1) bagian depan untuk pemilik dan pengelola, berbahasa awam, orang pertama ("saya", pemilik spec), tanpa nama kolom atau nama berkas, berisi latar masalah singkat, 5 temuan utama, rekomendasi, dan keterbatasan, termasuk satu kalimat jujur tentang sumber data Mamikos; (2) lampiran teknis untuk penilai berisi sumber data lengkap, definisi metrik, wrangling, uji kewajaran, tabel lengkap, dan grafik. Rekomendasi yang sudah dikerjakan ditulis sebagai "sudah berjalan" beserta langkah lanjutnya; rekomendasi baru hanya ditulis bila didukung angka potret, tanpa angka biaya karangan. Tarif yang disebut pada wawancara Desember 2026 ditulis dengan tanda "perlu konfirmasi rekaman" dan tidak dipakai sebagai harga katalog.

5.2. THE SYSTEM SHALL mendokumentasikan seluruh sumber data spec ini dan arti setiap kolom pada keenam berkas CSV agregat `data/clean/market-analysis/*.csv` di `data/data-dictionary.md`.

---

## Requirement 6 — Penanganan Kasus Gagal

**User Story:** Sebagai pengembang, saya ingin pipeline gagal cepat dengan pesan bahasa Indonesia yang jelas apabila berkas masukan, kolom, konfigurasi wilayah, atau rujukan tidak valid.

### Acceptance Criteria (EARS)

6.1. IF argumen `--data` dan variabel lingkungan `PRICE_DATA_PATH` sama-sama kosong atau menunjuk path yang tidak ada / bukan berkas, THEN THE SYSTEM SHALL berhenti dengan kode keluar bukan nol (`1`) dan pesan error berbahasa Indonesia yang jelas tanpa nilai bawaan ke dalam repo.

6.2. IF berkas CSV masukan kosong, tidak dapat dibaca, kehilangan kolom wajib, atau seluruh baris gugur pada tahap cleaning, THEN THE SYSTEM SHALL berhenti dengan kode keluar `1` dan pesan error yang menyebut penyebabnya tanpa menulis berkas keluaran setengah jadi.

6.3. IF penentu wilayah fokus (`--kost-env`, `KOST_ENV_FILE`, env `KOST_MAP_LAT`/`KOST_MAP_LNG`, atau `--home-subdistrict`) tidak tersedia, tidak dapat dibaca, atau memuat nilai koordinat/kecamatan tidak valid, THEN THE SYSTEM SHALL berhenti dengan kode keluar `1` dan pesan error yang menyebut nama parameter/variabel saja **tanpa pernah mencetak nilai koordinat, alamat, atau isi berkas env**.

6.4. IF berkas `ml/artifacts/price-eval.json` atau sumber dataset pertanyaan chatbot Spec 8 tidak ditemukan atau skemanya rusak, THEN THE SYSTEM SHALL berhenti dengan kode keluar `1` dan pesan error yang jelas.

6.5. (Revisi 2) IF berkas `--rooms-snapshot` atau `--kost-profile-snapshot` tidak ada, kehilangan kolom wajib, tidak memuat satu kamar pun, atau nama berkas potret kamar tidak memuat tanggal `YYYY-MM-DD`, THEN THE SYSTEM SHALL berhenti dengan kode keluar `1` dan pesan error berbahasa Indonesia tanpa menulis keluaran setengah jadi.

---

## Requirement 7 — Potret Data Kamar Kost Umik Susi (Revisi 2, 7 Desember 2026)

**User Story:** Sebagai pemilik repo, saya ingin satu potret baca-saja data kamar publik Kost Umik Susi dari produksi, agar laporan bisa membandingkan kamar nyata dengan pasar tanpa menyentuh data penghuni.

### Acceptance Criteria (EARS)

7.1. WHEN `npm run export-rooms-snapshot` dijalankan, THE SYSTEM SHALL membaca koleksi kamar sekali lewat `listAdminRooms()` dan menulis `data/clean/rooms-snapshot-<tanggal WIB>.csv` yang hanya memuat kamar aktif, terverifikasi, dan `dataSource` bukan `simulated`, urut kode, dengan kolom tetap: `kode`, `rumah`, `ac`, `kamar_mandi`, `panjang_m`, `lebar_m`, `luas_m2`, `harga_bulanan`, `status`, `status_simulasi`, `fasilitas_kamar`, `diperbarui`.

7.2. WHEN profil kost terbaca, THE SYSTEM SHALL menulis `data/clean/kost-profile-snapshot-<tanggal>.csv` berisi hanya 11 butir fasilitas bersama (ya/tidak) dan status listrik termasuk harga; IF profil kost belum pernah disimpan, THEN semua fasilitas bersama ditulis `tidak` dan status listrik `tidak_diketahui`.

7.3. WHEN data indikator terbaca, THE SYSTEM SHALL menulis `data/clean/indicator-coverage-<tanggal>.csv` berisi, per jenis (kunjungan, klik WhatsApp, chat 30 hari, riwayat status non-simulasi) dan per sumber bila ada, jumlah hari yang memuat data, tanggal pertama, tanggal terakhir, dan total, tanpa rasio atau peringkat saluran.

7.4. THE SYSTEM SHALL TIDAK menulis nama kamar, foto, data penghuni, alamat, koordinat, nomor WhatsApp, tautan peta, maupun nilai konfigurasi ke berkas atau keluaran mana pun, dan stdout hanya memuat jumlah baris per berkas.

7.5. THE SYSTEM SHALL TIDAK memanggil fungsi tulis Firestore mana pun; IF `GOOGLE_APPLICATION_CREDENTIALS` terisi, atau `FIRESTORE_EMULATOR_HOST` terpasang dengan proyek tanpa awalan `demo-`, THEN THE SYSTEM SHALL berhenti tanpa membaca apa pun.

7.6. IF Firestore tidak dapat dijangkau atau 0 kamar lolos penyaringan, THEN THE SYSTEM SHALL berhenti dengan kode keluar `1` dan tidak menulis berkas apa pun; pesan error hanya menyebut nama jenis galat.
