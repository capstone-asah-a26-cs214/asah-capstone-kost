# Laporan Analisis Data Pasar Kost — Kost Umik Susi

> **Draf — menunggu tinjauan pemilik repo**

- **Spec:** Spec 7 `room-data-analysis` (pemilik: Abhista)
- **Tanggal penyusunan:** 2 Desember 2026
- **Tujuan:** membantu pemilik dan pengelola Kost Umik Susi memahami posisi pasar sekitar berdasarkan data yang benar-benar tersedia, untuk menjawab masalah usaha dari wawancara 21 Oktober 2026 (*kost baru sekali penuh selama sekitar empat tahun pengelolaan, promosi masih bergantung pada mulut ke mulut dan grup kampus, kamar AC paling dicari padahal baru 4 dari sekitar 20 kamar, pesaing berada tepat di seberang, dan pemilik kesulitan membaca berkas Excel*).
- **Sumber angka:** seluruh angka pada laporan ini diambil langsung dari 6 berkas agregat hasil `python -m pipelines.market_analysis` (`data/clean/market-analysis/*.csv`, `seed = 42`, seluruh kelompok ringkasan memenuhi `n >= 10`) dan rujukan baca-saja `ml/artifacts/price-eval.json` (model `price-prediction` v2). Tidak ada alamat resmi, koordinat, nomor WhatsApp, maupun baris iklan individual yang dicantumkan di laporan ini.

---

## Ringkasan 5 Temuan Utama

1. **Pasar kost sekitar Rungkut terbelah tegas ke empat tingkat harga iklan per bulan (BQ1).** Di **Rungkut** (`n = 893` iklan bersih; `823` properti unik), median harga iklan bulanan adalah **Rp750.000** untuk Non-AC + KM Luar/lainnya (P25–P75: Rp600.000–Rp850.000), **Rp850.000** untuk Non-AC + KM Dalam (Rp700.000–Rp1.000.000), **Rp1.200.000** untuk AC + KM Luar/lainnya (Rp1.000.000–Rp1.398.750), dan **Rp1.450.000** untuk AC + KM Dalam (Rp1.250.000–Rp1.600.000). Pola serupa muncul di 5 kecamatan tetangga (`Gunung Anyar`, `Sukolilo`, `Tenggilis Mejoyo`, `Wonocolo`, `Wonokromo`).
2. **Keberadaan AC berkaitan erat dengan lompatan harga iklan sekitar Rp450.000–Rp600.000 per bulan di Rungkut (BQ2).** Saat dibandingkan pada kecamatan dan jenis kamar mandi yang sama di Rungkut, median iklan kamar AC lebih tinggi **+Rp600.000 (+70,6%)** pada kelompok KM Dalam dan **+Rp450.000 (+60,0%)** pada kelompok KM Luar/lainnya. Pada pembandingan strata fasilitas lebih ketat (`kecamatan × KMD × Wi-Fi × kelompok luas`, `8` strata valid di Rungkut), selisih rata-rata tertimbangnya **+Rp548.451 (+70,6%)**, dan di area sekitar (`31` strata valid) **+Rp569.279 (+75,5%)**. Temuan ini sejalan dengan model prediksi harga v2 (`fac_room_ac` peringkat **#1** dari 84 fitur, `ΔR² = 0,4517`), namun tetap merupakan **hubungan asosiatif pada harga iklan, bukan sebab-akibat dan bukan harga transaksi**.
3. **Di Rungkut, lebih dari separuh iklan kost sudah mencantumkan AC dan kamar mandi dalam, sedangkan parkir motor–kasur–lemari–Wi-Fi–dapur sudah menjadi standar dasar (BQ3).** Pada `893` iklan di Rungkut, fasilitas yang paling umum ditawarkan adalah parkir motor (**95,5%**), kasur (**90,5%**), lemari (**85,2%**), Wi-Fi (**77,4%**), dapur bersama (**77,4%**), dan meja (**70,5%**). Proporsi iklan ber-AC di Rungkut mencapai **55,2%** (lebih tinggi dari rata-rata area sekitar **49,1%**) dan kamar mandi dalam **51,5%**. Sebagai konteks wawancara 21 Oktober, Kost Umik Susi baru memiliki 4 kamar AC dari ~20 kamar (~20%), sedangkan rincian fasilitas resmi tiap kamar masih menunggu konfirmasi pengelola (`[perlu data pengelola]`).
4. **Topik aturan kost & biaya tambahan (`house_rules`) dan fasilitas (`facilities`) mendominasi pertanyaan berbasis wawancara pada dataset chatbot (BQ4).** Pada `248` pertanyaan Spec 8 (`76` grup parafrasa), `house_rules` berjumlah **44 baris (17,7%)** — termasuk separuh (`13` dari `26`) baris berbasis topik wawancara pengelola — diikuti `facilities` (**37 / 14,9%**) dan `availability` (**36 / 14,5%**). Namun **89,5% (`222` baris) adalah buatan tim (`team_authored`) dan 0 baris dari chat pengunjung nyata**, sehingga sebaran ini hanyalah perkiraan, bukan bukti perilaku pengunjung nyata.
5. **Keterisian bulanan dan efektivitas saluran promosi belum dapat dijawab dengan angka (BQ5).** Belum tersedia rekap hunian bulanan teranonimisasi dari pengelola maupun data indikator katalog (`/pengelola/indikator`) selama minimal 2–4 minggu sesudah kamar asli aktif. Bagian BQ5 di bawah merinci data minimal dan rencana analisisnya tanpa menulis angka perkiraan.

---

## Ringkasan Penyiapan Data (Data Wrangling)

Seluruh penyiapan data dijalankan secara otomatis dan dapat diulang oleh `python -m pipelines.market_analysis` (`data/clean/market-analysis/wrangling-summary.csv` dan `sanity-checks.csv`) dengan aturan penyaringan dan pengelompokan properti yang identik dengan spec `price-prediction`:

| Tahap | Ringkasan hasil nyata (`wrangling-summary.csv` & `sanity-checks.csv`) |
| --- | --- |
| **1. Gathering** | Berkas eksternal `kos_surabaya_clean.csv` di luar repo (hasil *scraping* Mamikos oleh anggota tim Andi; SHA-256 `97a622dec9acf69f4a79f473af756ae0b7cd99579f32e64bbbb4512b24f714ff`), **9.500 baris × 158 kolom**, rentang pengambilan `2026-11-12T07:25:38+00:00` s.d. `11:48:30+00:00` (potret satu waktu ~4 jam 23 menit). |
| **2. Assessing** | Nilai kosong pada kolom kunci: `price_monthly = 0`, `subdistrict = 0`, `gender = 0`, `electricity_included = 0`, `latitude = 23`, `longitude = 23`, `size_m2 = 47`. Keunikan `listing_id`: `9.500` unik (`0` duplikat persis). Pengelompokan properti `group_id = subdistrict\|lat_4dp\|lon_4dp`: `8.514` grup properti unik pada data bersih (`718` grup multi-iklan dengan `883` baris ekstra; maks `9` iklan/grup). Flag kualitas bawaan: `flag_price_any = 34` (`out_of_range = 3`, `per_m2_extreme = 20`, `title_mismatch = 13`), `flag_size_invalid = 47`, `flag_coord_invalid = 23`, `flag_coord_far_from_subdistrict = 12`. Satuan judul `title_price_unit`: `bulan = 8.269`, `hari = 1.230`, `6 bulan = 1`; pada iklan bersatuan `bulan`, `7.784` cocok persis dengan `price_monthly`, `485` berbeda `> 0`, dan `130` berbeda `> 10%`. Kategori properti: `kos = 9.398`, `kontrakan = 102`. Outlier harga deskriptif (tidak dibuang tambahan): `145` baris di atas `Q3 + 1,5 × IQR` (Rp2.700.000) dan `67` baris di atas `P99` (Rp3.000.000). |
| **3. Cleaning** | Tahap 1 (harga tidak valid/`<= 0`): **0** dibuang (`9.500` tersisa). Tahap 2 (gabungan `flag_price_any`, `flag_size_invalid`, `flag_coord_invalid`, atau koordinat kosong): **103** dibuang. **Data bersih akhir: 9.397 baris** (retensi **98,92%**, `8.514` grup properti unik, `31` kecamatan). |
| **4. Memeriksa ketepatan** | **9 dari 10** uji kewajaran berstatus **`LULUS`** dan **1** berstatus **`CATATAN`**: (a) `0` selisih pada `has_ac` vs `fac_room_ac`, `has_private_bathroom` vs `fac_bath_k_mandi_dalam`, `has_wifi`, `has_car_parking`, dan `has_hot_water`; (b) median seluruh 31 kecamatan wajar di rentang Rp600.000–Rp1.300.000; (c) median keseluruhan AC (Rp1.500.000) > Non-AC (Rp700.000) dan KM Dalam (Rp1.300.000) > KM Luar/lainnya (Rp750.000); (d) jumlah baris bersih (`9.397`) dan grup unik (`8.514`) **cocok 100%** dengan `ml/artifacts/price-eval.json`. **Catatan jujur (`SC06`):** kolom `fac_bath_k_mandi_dalam` dan `fac_bath_k_mandi_luar` tidak saling eksklusif (`629` baris bernilai `0` di keduanya dan `602` baris bernilai `1` di keduanya), sehingga analisis ini memakai `fac_bath_k_mandi_dalam == 1` (`KM Dalam`, cocok 100% dengan `has_private_bathroom`) vs `0` (`KM Luar / lainnya`). |

---

## BQ1 — Kisaran Harga Pasar Bulanan di Wilayah Sekitar

- **Pertanyaan:** Berapa kisaran harga pasar per bulan (median, P25–P75, `n`) di kecamatan Kost Umik Susi dan kecamatan tetangganya, dipisah AC vs Non-AC dan kamar mandi dalam vs luar?
- **Status:** **Terjawab** *(berbasis harga iklan, bukan harga transaksi).*
- **Data:** `9.397` baris bersih Mamikos Surabaya (`3.780` baris di wilayah sekitar; berkas `data/clean/market-analysis/bq1-price-by-area-segment.csv`).
- **Metode singkat:** Kecamatan Kost Umik Susi ditentukan secara lokal di memori dari `KOST_MAP_LAT`/`KOST_MAP_LNG` sebagai kecamatan dengan titik tengah median terdekat (**`Rungkut`**), lalu dipilih 5 kecamatan dengan titik tengah terdekat terhadap titik tengah `Rungkut` (**`Gunung Anyar`**, **`Sukolilo`**, **`Tenggilis Mejoyo`**, **`Wonocolo`**, **`Wonokromo`**). Hanya nama kecamatan yang disimpan. Pada tiap kecamatan dan segmen `AC/Non-AC × KM Dalam/KM Luar`, dihitung median dan rentang tengah (P25–P75) karena lebih tahan terhadap kost eksklusif berharga sangat tinggi. Seluruh 24 sel kecamatan fokus memenuhi `n >= 39` (jauh di atas batas `n >= 10`).

### Hasil BQ1

![Kisaran harga sewa bulanan di Rungkut dan 5 kecamatan tetangga](figures/bq1-harga-ac-kmd-area-sekitar.png)

| Wilayah | Segmen | `n` iklan (`n` properti) | P25 (Rp/bln) | **Median (Rp/bln)** | P75 (Rp/bln) |
| --- | --- | ---: | ---: | ---: | ---: |
| **Rungkut** *(Kecamatan Kost)* | Non-AC + KM Luar/lainnya | 255 (243) | 600.000 | **750.000** | 850.000 |
| **Rungkut** *(Kecamatan Kost)* | Non-AC + KM Dalam | 145 (140) | 700.000 | **850.000** | 1.000.000 |
| **Rungkut** *(Kecamatan Kost)* | AC + KM Luar/lainnya | 178 (165) | 1.000.000 | **1.200.000** | 1.398.750 |
| **Rungkut** *(Kecamatan Kost)* | AC + KM Dalam | 315 (297) | 1.250.000 | **1.450.000** | 1.600.000 |
| **Rungkut** *(Semua segmen)* | Semua | 893 (823) | 800.000 | **1.100.000** | 1.400.000 |
| **Area sekitar** *(Rungkut + 5 tetangga)* | Non-AC + KM Luar/lainnya | 1.400 (1.292) | 571.250 | **700.000** | 800.000 |
| **Area sekitar** *(Rungkut + 5 tetangga)* | Non-AC + KM Dalam | 524 (503) | 700.000 | **800.000** | 1.000.000 |
| **Area sekitar** *(Rungkut + 5 tetangga)* | AC + KM Luar/lainnya | 562 (530) | 1.000.000 | **1.200.000** | 1.400.000 |
| **Area sekitar** *(Rungkut + 5 tetangga)* | AC + KM Dalam | 1.294 (1.217) | 1.300.000 | **1.500.000** | 1.700.000 |
| **Surabaya keseluruhan** | Non-AC + KM Luar/lainnya | 3.415 (3.161) | 550.000 | **650.000** | 800.000 |
| **Surabaya keseluruhan** | Non-AC + KM Dalam | 1.724 (1.672) | 650.000 | **800.000** | 938.750 |
| **Surabaya keseluruhan** | AC + KM Luar/lainnya | 1.225 (1.158) | 1.100.000 | **1.300.000** | 1.500.000 |
| **Surabaya keseluruhan** | AC + KM Dalam | 3.033 (2.824) | 1.300.000 | **1.500.000** | 1.800.000 |

Ringkasan median per kecamatan tetangga (rincian P25–P75 lengkap di `bq1-price-by-area-segment.csv`):

| Kecamatan | Non-AC + KM Luar | Non-AC + KM Dalam | AC + KM Luar | AC + KM Dalam | Total `n` iklan |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Rungkut** *(Kecamatan Kost)* | **Rp750.000** (`255`) | **Rp850.000** (`145`) | **Rp1.200.000** (`178`) | **Rp1.450.000** (`315`) | **893** |
| Gunung Anyar | Rp700.000 (`100`) | Rp850.000 (`72`) | Rp1.100.000 (`47`) | Rp1.350.000 (`113`) | 332 |
| Sukolilo | Rp650.000 (`589`) | Rp850.000 (`110`) | Rp1.250.000 (`190`) | Rp1.500.000 (`384`) | 1.273 |
| Tenggilis Mejoyo | Rp650.000 (`79`) | Rp800.000 (`45`) | Rp1.100.000 (`39`) | Rp1.500.000 (`134`) | 297 |
| Wonocolo | Rp650.000 (`141`) | Rp800.000 (`81`) | Rp1.200.000 (`67`) | Rp1.500.000 (`189`) | 478 |
| Wonokromo | Rp627.500 (`236`) | Rp800.000 (`71`) | Rp1.200.000 (`41`) | Rp1.500.000 (`159`) | 507 |

- **Arti untuk Kost Umik Susi:** Pemilik dapat memakai empat kisaran P25–P75 di **Rungkut** di atas sebagai cermin pembanding saat meninjau tarif resmi kamar di katalog. Menariknya, median kamar **Non-AC + KM Luar** di Rungkut (Rp750.000) lebih tinggi Rp50.000–Rp122.500 dibanding lima kecamatan tetangganya, sedangkan median **AC + KM Dalam** di Rungkut (Rp1.450.000) sedikit di bawah Sukolilo/Tenggilis Mejoyo/Wonocolo/Wonokromo (Rp1.500.000) dan di atas Gunung Anyar (Rp1.350.000). Rentang P25–P75 di tiap segmen juga masih lebar (Rp250.000–Rp400.000), menandakan kondisi bangunan, luas kamar, dan kelengkapan fasilitas tetap membedakan harga di dalam segmen yang sama.
- **Keterbatasan:** (1) harga adalah **harga iklan**, bukan harga kesepakatan akhir; (2) potret satu hari (12 November 2026) sehingga tidak mencerminkan musim masuk kuliah; (3) bias platform Mamikos (kost tradisional yang tidak beriklan daring tidak tercatat); (4) status listrik (*termasuk* vs *tidak*) tidak diketahui pada `60,5%` iklan bersih.

---

## BQ2 — Selisih Harga Kamar AC dibanding Non-AC pada Fasilitas Serupa

- **Pertanyaan:** Seberapa besar selisih harga kamar AC dibanding non-AC dengan fasilitas lain serupa (di dalam kecamatan yang sama dan kelompok fasilitas serupa), dan bagaimana kaitannya dengan *permutation importance* model prediksi harga v2?
- **Status:** **Terjawab** *(hubungan asosiatif pada harga iklan — bukan sebab-akibat dan bukan harga transaksi).*
- **Data:** `9.397` baris bersih Mamikos (`data/clean/market-analysis/bq2-ac-price-gap.csv`) dan rujukan baca-saja `ml/artifacts/price-eval.json` (model v2 `hist_gradient_boosting_raw`, tanpa pelatihan ulang).
- **Metode singkat:** Membandingkan median harga kamar AC vs Non-AC pada dua tingkat keserupaan: (1) di dalam kecamatan yang sama dan jenis kamar mandi yang sama (`KM Dalam` vs `KM Luar/lainnya`); dan (2) di dalam strata fasilitas lebih ketat `(kecamatan × KMD × Wi-Fi × kelompok luas <12 / 12–<16 / >=16 m² / tidak tercatat)` dengan syarat tiap strata punya `n_ac >= 10` dan `n_non_ac >= 10`, lalu dirata-ratakan tertimbang berdasarkan jumlah iklan tiap strata.

### Hasil BQ2

![Perbandingan median harga kamar AC vs Non-AC pada kecamatan dan kamar mandi serupa](figures/bq2-selisih-harga-ac-non-ac.png)

| Tingkat perbandingan | Wilayah | Kelompok fasilitas | `n` AC / Non-AC (`strata`) | Median AC (Rp) | Median Non-AC (Rp) | **Selisih (Rp)** | **Selisih (%)** |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| Kecamatan × KMD | **Rungkut** | KM Dalam | 315 / 145 (`1`) | 1.450.000 | 850.000 | **+600.000** | **+70,6%** |
| Kecamatan × KMD | **Rungkut** | KM Luar / lainnya | 178 / 255 (`1`) | 1.200.000 | 750.000 | **+450.000** | **+60,0%** |
| Kecamatan × KMD | Area sekitar *(6 kec.)* | KM Dalam | 1.294 / 524 (`1`) | 1.500.000 | 800.000 | **+700.000** | **+87,5%** |
| Kecamatan × KMD | Area sekitar *(6 kec.)* | KM Luar / lainnya | 562 / 1.400 (`1`) | 1.200.000 | 700.000 | **+500.000** | **+71,4%** |
| Kecamatan × KMD | Surabaya keseluruhan | KM Dalam | 3.033 / 1.724 (`1`) | 1.500.000 | 800.000 | **+700.000** | **+87,5%** |
| Kecamatan × KMD | Surabaya keseluruhan | KM Luar / lainnya | 1.225 / 3.415 (`1`) | 1.300.000 | 650.000 | **+650.000** | **+100,0%** |
| **Strata fasilitas serupa** | **Rungkut** | `Kec × KMD × Wi-Fi × Luas` | 468 / 339 (`8` strata) | 1.338.321 | 789.870 | **+548.451** | **+70,6%** |
| **Strata fasilitas serupa** | **Area sekitar** *(6 kec.)* | `Kec × KMD × Wi-Fi × Luas` | 1.492 / 1.398 (`31` strata) | 1.331.348 | 762.069 | **+569.279** | **+75,5%** |
| **Strata fasilitas serupa** | **Surabaya keseluruhan** | `Kec × KMD × Wi-Fi × Luas` | 2.912 / 2.818 (`73` strata) | 1.380.182 | 765.594 | **+614.588** | **+81,2%** |

**Rujukan model prediksi harga v2 (`ml/artifacts/price-eval.json`, baca-saja tanpa dilatih ulang):**
Pada model aktif `hist_gradient_boosting_raw` (`CV R² = 0,7281`, `Test R² = 0,6975`, `Test MAE = Rp189.922`), fitur **`fac_room_ac`** menempati **peringkat #1 dari 84 fitur masukan** dengan *permutation importance* **`ΔR² = 0,4517 ± 0,0198`** — lebih dari 12 kali lebih besar dibanding peringkat #2 (`latitude`, `ΔR² = 0,0352`) dan #3 (`fac_bath_air_panas`, `ΔR² = 0,0352`).

- **Arti untuk Kost Umik Susi:** Di pasar iklan sekitar Rungkut, segmen kamar AC secara konsisten berada pada tingkat harga jauh lebih tinggi dibanding kamar Non-AC yang serupa kecamatan, kamar mandi, Wi-Fi, dan kisaran luasnya (sekitar **+Rp450.000 hingga +Rp600.000 per bulan**, atau sekitar **+60% hingga +71%**). Ini membantu menjelaskan temuan wawancara 21 Oktober bahwa 4 kamar AC di Kost Umik Susi paling cepat dicari. Namun, **angka ini bukan jaminan** bahwa memasang AC di kamar lama otomatis menaikkan harga sebesar Rp550.000/bulan: kamar ber-AC di pasaran biasanya juga berbeda kualitas bangunan, perabot, sirkulasi, atau daya listrik.
- **Keterbatasan:** (1) analisis bersifat **hubungan asosiatif (observasional), bukan sebab-akibat**; (2) faktor tak tercatat seperti kebersihan, umur bangunan, lebar gang, pencahayaan, dan skema listrik (token vs termasuk) dapat ikut membesarkan selisih; (3) biaya investasi pembelian AC, tambah daya listrik, dan perawatan bulanan tidak tercakup di data ini dan wajib dihitung terpisah oleh pemilik.

---

## BQ3 — Fasilitas Paling Umum di Kost Sekitar

- **Pertanyaan:** Fasilitas apa yang paling umum ditawarkan kost sekitar (`Rungkut` dan 5 kecamatan tetangga), dan bagaimana tabel pembandingnya terhadap Kost Umik Susi?
- **Status:** **Terjawab untuk pasar sekitar** *(kolom Kost Umik Susi bernilai `[perlu data pengelola]` sampai fasilitas resmi tiap kamar dikonfirmasi).*
- **Data:** `893` iklan (`823` properti unik) di `Rungkut`, `3.780` iklan (`3.418` properti unik) di `Area sekitar`, dan `9.397` iklan (`8.514` properti unik) di Surabaya keseluruhan (`data/clean/market-analysis/bq3-facility-prevalence.csv`).
- **Metode singkat:** Menghitung persentase iklan yang mencantumkan masing-masing dari 16 fasilitas utama, ditambah persentase tingkat properti unik (`group_id`) sebagai pemeriksaan kepekaan agar kost besar dengan banyak tipe kamar tidak mendistorsi angka (selisih antara basis iklan dan basis properti di seluruh fasilitas hanya `<= 1,8` poin persentase).

### Hasil BQ3

![Fasilitas paling umum di kost sekitar Rungkut dan 5 kecamatan tetangga](figures/bq3-fasilitas-umum-sekitar.png)

| Peringkat *(Area sekitar)* | Fasilitas | Kategori | Rungkut (`n=893` iklan / `823` properti) | Area sekitar (`n=3.780` / `3.418`) | Surabaya (`n=9.397` / `8.514`) | Kost Umik Susi |
| ---: | --- | --- | ---: | ---: | ---: | --- |
| 1 | Parkir motor | Parkir | 95,5% *(95,9%)* | 94,3% *(94,8%)* | 94,0% *(94,4%)* | `[perlu data pengelola]` |
| 2 | Kasur | Kamar | 90,5% *(90,5%)* | 91,1% *(91,5%)* | 87,9% *(88,0%)* | `[perlu data pengelola]` |
| 3 | Lemari / penyimpanan | Kamar | 85,2% *(85,2%)* | 85,2% *(85,4%)* | 81,9% *(81,8%)* | `[perlu data pengelola]` |
| 4 | Wi-Fi | Bersama / kamar | 77,4% *(77,9%)* | 74,7% *(75,7%)* | 68,5% *(69,2%)* | `[perlu data pengelola]` |
| 5 | Dapur bersama | Bersama | 77,4% *(77,8%)* | 71,9% *(72,8%)* | 69,4% *(70,3%)* | `[perlu data pengelola]` |
| 6 | Meja | Kamar | 70,5% *(69,9%)* | 68,4% *(68,7%)* | 60,0% *(60,0%)* | `[perlu data pengelola]` |
| 7 | Kloset duduk | Kamar mandi | 68,9% *(68,9%)* | 60,3% *(61,6%)* | 56,8% *(57,6%)* | `[perlu data pengelola]` |
| 8 | Shower | Kamar mandi | 59,5% *(59,5%)* | 51,0% *(52,3%)* | 46,3% *(47,0%)* | `[perlu data pengelola]` |
| 9 | AC | Kamar | 55,2% *(55,3%)* | 49,1% *(50,2%)* | 45,3% *(46,0%)* | `[perlu data pengelola]` |
| 10 | Kulkas bersama | Bersama | 58,7% *(58,7%)* | 48,8% *(49,5%)* | 43,0% *(43,6%)* | `[perlu data pengelola]` |
| 11 | Kamar mandi dalam | Kamar mandi | 51,5% *(52,9%)* | 48,1% *(49,9%)* | 50,6% *(52,2%)* | `[perlu data pengelola]` |
| 12 | CCTV | Bersama / keamanan | 47,9% *(48,2%)* | 40,9% *(42,6%)* | 37,3% *(38,5%)* | `[perlu data pengelola]` |
| 13 | Listrik termasuk tarif | Biaya sewa | 27,2% *(27,2%)* | 32,0% *(32,5%)* | 33,5% *(33,9%)* | `[perlu data pengelola]` |
| 14 | Parkir mobil | Parkir | 35,6% *(36,2%)* | 31,2% *(32,1%)* | 28,9% *(29,5%)* | `[perlu data pengelola]` |
| 15 | Mesin cuci bersama | Bersama | 11,2% *(11,4%)* | 10,5% *(10,8%)* | 9,1% *(9,3%)* | `[perlu data pengelola]` |
| 16 | Air panas / water heater | Kamar mandi | 9,7% *(10,4%)* | 9,8% *(10,4%)* | 10,4% *(10,6%)* | `[perlu data pengelola]` |

*(Angka dalam tanda kurung adalah persentase unik per properti `group_id`.)*

- **Arti untuk Kost Umik Susi:** Di **Rungkut**, kost yang beriklan daring memiliki standar fasilitas lebih tinggi dibanding rata-rata Surabaya maupun area sekitarnya: 6 fasilitas (parkir motor, kasur, lemari, Wi-Fi, dapur bersama, meja) sudah hadir pada **70%–95%** iklan, dan fasilitas pembeda seperti **AC (55,2%)**, **kamar mandi dalam (51,5%)**, **kulkas bersama (58,7%)**, serta **CCTV (47,9%)** sudah ditawarkan oleh sekitar separuh iklan. Ini berarti calon penghuni yang mencari kost di sekitar kampus UPN terbiasa membandingkan daftar fasilitas lengkap sebelum bertanya. Begitu pengelola mengonfirmasi fasilitas resmi Kost Umik Susi, tabel ini dapat langsung dipakai untuk melihat fasilitas mana yang sudah dimiliki (dan perlu ditonjolkan jelas di katalog) serta mana yang menjadi pembeda terhadap pesaing sekitar.
- **Keterbatasan:** (1) data berasal dari kolom fasilitas iklan Mamikos — fasilitas yang tidak dicentang pengiklan bisa saja sebenarnya ada di lapangan (terutama `listrik_termasuk`, karena `60,5%` baris berstatus `tidak_diketahui`); (2) daftar fasilitas resmi tiap kamar Kost Umik Susi belum dikonfirmasi sehingga perbandingan langsung belum dapat dilakukan.

---

## BQ4 — Jenis Pertanyaan pada Dataset Chatbot (Spec 8)

- **Pertanyaan:** Jenis pertanyaan apa yang paling banyak muncul dalam dataset pertanyaan chatbot calon penghuni (sebaran kategori intent Spec 8)?
- **Status:** **Terjawab sebagian — perkiraan berbasis dataset mayoritas buatan tim** *(bukan perilaku pengunjung nyata).*
- **Data:** Gabungan dataset pertanyaan chatbot Spec 8 (`data/simulated/chatbot-questions/questions.csv` dan folder `data/clean/chatbot-questions/` yang saat ini masih kosong; keluaran `data/clean/market-analysis/bq4-chatbot-intent-distribution.csv`): total **248 baris / 76 grup parafrasa** (`222` `team_authored` [89,5%], `26` `interview_informed` [10,5%], `0` `real_anonymized` [0,0%]).
- **Metode singkat:** Menghitung jumlah baris, persentase baris, jumlah grup parafrasa, status keterjawaban saat katalog dibuat (`answerable`), dan pemisahan asal baris (`team_authored` vs `interview_informed` vs `real_anonymized`) pada ketujuh kategori intent resmi.

### Hasil BQ4

![Sebaran kategori pertanyaan pada dataset chatbot Spec 8](figures/bq4-sebaran-intent-chatbot.png)

| Kategori (`intent`) | Arti singkat | Status di katalog saat dibuat | Jumlah baris (%) | Jumlah grup | Buatan tim (`team_authored`) | Berbasis wawancara (`interview_informed`) | Nyata (`real_anonymized`) |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| `house_rules` | Aturan kost & biaya tambahan | `no` *(belum tercatat)* | **44 (17,7%)** | 13 | 31 | **13** | 0 |
| `facilities` | Fasilitas kamar & umum | `yes` | **37 (14,9%)** | 11 | 30 | **7** | 0 |
| `availability` | Ketersediaan kamar kosong | `yes` | **36 (14,5%)** | 11 | 33 | 3 | 0 |
| `location_and_contact` | Lokasi, alamat & kontak pengelola | `yes` | **35 (14,1%)** | 10 | 35 | 0 | 0 |
| `ambiguous_or_general` | Pertanyaan umum / perlu klarifikasi | `clarify` | **33 (13,3%)** | 10 | 33 | 0 | 0 |
| `price` | Harga sewa bulanan | `yes` | **33 (13,3%)** | 11 | 30 | 3 | 0 |
| `out_of_scope` | Di luar cakupan (booking/bayar/dll.) | `no` *(diarahkan ke WA)* | **30 (12,1%)** | 10 | 30 | 0 | 0 |
| **Total** | — | — | **248 (100,0%)** | **76** | **222 (89,5%)** | **26 (10,5%)** | **0 (0,0%)** |

- **Arti untuk Kost Umik Susi:** Meskipun jumlah baris per kategori sengaja dibuat relatif seimbang untuk melatih pengklasifikasi Spec 10 (`rasio maks/min = 1,47:1`), rincian baris berbasis wawancara pengelola (`interview_informed`, 26 baris dari topik wawancara 24 November 2026) terkonsentrasi paling kuat pada **`house_rules` (`13` dari `26` baris, 50%)** — seperti cakupan listrik/air, biaya alat listrik, dan aturan sekamar berdua — serta **`facilities` (`7` dari `26` baris, 26,9%)**. Saat ini `house_rules` masih berstatus `answerable = no` karena aturan resmi kost belum dikonfirmasi dan dimasukkan ke FAQ/katalog; bila kelak aturan resmi sudah dikonfirmasi pengelola, pertanyaan berulang di WhatsApp berpeluang berkurang.
- **Keterbatasan (penting):** **Dataset ini sebagian besar (`89,5%`) adalah buatan tim, dengan `0` pertanyaan asli pengunjung (`real_anonymized = 0`).** Oleh karena itu, angka sebaran di atas **bukan** mencerminkan perilaku pengunjung nyata Kost Umik Susi. Gambaran perilaku nyata baru bisa dilihat setelah katalog dan chatbot digunakan pengunjung sungguhan lewat tabel ringkasan `chatEvents` 30 hari di `/pengelola/indikator`.

---

## BQ5 — Keterisian Bulanan dan Saluran Promosi Paling Efektif

- **Pertanyaan:** Berapa tingkat keterisian kamar bulanan Kost Umik Susi dan saluran promosi mana (`poster`, `bagikan`, `tautan`, `langsung`) yang paling efektif mendatangkan pengunjung dan ketukan WhatsApp?
- **Status:** **`BELUM DAPAT DIJAWAB`** *(tanpa angka).*
- **Alasan:** Data aplikasi di Firestore belum mencukupi dan sengaja **tidak** diambil dari Firestore sungguhan pada spec ini (kamar asli UMKM belum dimasukkan — Task A9 `gcp-deployment` ditunda sampai presentasi/serah terima), serta rekap hunian bulanan teranonimisasi dari catatan pengelola belum tersedia.

### Data yang Dibutuhkan agar BQ5 Dapat Dijawab

1. **Rekap hunian bulanan dari pengelola (teranonimisasi):** jumlah kamar terisi, tersedia, dan belum terkonfirmasi per bulan (minimal 3–6 bulan) dipisah menurut rumah depan/belakang dan AC/Non-AC — **tanpa nama penghuni, nomor HP, atau nominal pembayaran** (`CLAUDE.md` bagian 6 & 8; hanya atas izin eksplisit pengelola).
2. **Ekspor CSV indikator aplikasi (`/pengelola/indikator/unduh`) minimal 2–4 minggu setelah kamar asli aktif:**
   - `?jenis=status` (`roomStatusEvents`): riwayat perubahan status tiap kamar asli (`simulasi = tidak`), untuk menghitung keterisian bulanan WIB dan lama kamar kosong (`kosong sejak N hari`).
   - `?jenis=harian` (`visitDays` + `whatsappClickDays.bySource`): jumlah kunjungan halaman publik, ketukan tombol WhatsApp per saluran (`poster`, `bagikan`, `tautan`, `langsung`), dan pemakaian saringan (`ac`, `kmd`, `rumah`, `tersedia`).
3. **Ringkasan `chatEvents` 30 hari di `/pengelola/indikator`:** untuk membandingkan pertanyaan pengunjung nyata terhadap perkiraan BQ4.

### Rencana Analisis Setelah Data Tersedia

1. **Keterisian bulanan:** menghitung rasio hari terisi terhadap total hari terkonfirmasi per bulan (hari `unconfirmed` dipisah, kamar simulasi dikeluarkan) serta membandingkan kecepatan terisi kamar AC vs Non-AC dan rumah depan vs belakang.
2. **Efektivitas saluran promosi:** menghitung jumlah kunjungan, jumlah ketukan tombol WhatsApp, dan rasio ketukan per kunjungan untuk tiap saluran (`poster` cetak, pesan `bagikan` grup kampus, `tautan` yang dibagikan pengunjung/mulut ke mulut, dan kunjungan `langsung`), dengan catatan bahwa klik WhatsApp bukan jumlah penyewaan final dan hanya mencatat browser dengan JavaScript aktif.
3. **Minat fasilitas nyata:** membandingkan frekuensi pemakaian saringan katalog (`ac`, `kmd`, `rumah`, `tersedia`) dan distribusi intent `chatEvents` nyata terhadap temuan pasar BQ1–BQ4.

---

## Rekomendasi sebagai Bahan Pertimbangan Pemilik

> **Catatan penting:** Poin-poin berikut disusun sebagai **bahan pertimbangan** pemilik dan pengelola Kost Umik Susi berdasarkan potret pasar iklan sekitar, **bukan janji kenaikan hunian atau omzet**. Keputusan tarif, perbaikan fasilitas, dan promosi sepenuhnya berada di tangan pemilik.

1. **Lengkapi data fasilitas resmi & aturan kost sebelum katalog dibagikan luas.** Di Rungkut, calon penghuni terbiasa melihat daftar fasilitas jelas (parkir motor, kasur, lemari, Wi-Fi, dapur, meja, AC, KM dalam) dan sering menanyakan listrik/aturan kost. Begitu pengelola mengonfirmasi fasilitas tiap kamar (mengganti `[perlu data pengelola]` di BQ3) dan aturan dasar kost, katalog dan chatbot dapat menyajikan informasi lengkap dalam satu tautan tanpa perlu dijawab berulang kali di WhatsApp.
2. **Gunakan kisaran Rungkut per segmen (BQ1) sebagai pembanding wajar, bukan patokan kaku.** Saat meninjau tarif tiap kamar di katalog, bedakan evaluasi kamar **Non-AC + KM Luar** (P25–P75 Rungkut Rp600.000–Rp850.000), **Non-AC + KM Dalam** (Rp700.000–Rp1.000.000), **AC + KM Luar** (Rp1.000.000–Rp1.398.750), dan **AC + KM Dalam** (Rp1.250.000–Rp1.600.000), lalu sesuaikan dengan kondisi nyata kamar, luas, dan skema listrik Kost Umik Susi.
3. **Hitung kelayakan biaya–manfaat secara terpisah bila mempertimbangkan penambahan kamar AC.** Data iklan memang menunjukkan selisih median sekitar +Rp450.000–Rp600.000/bulan pada segmen AC di Rungkut (BQ2) dan AC tercatat paling dicari pada wawancara 21 Oktober, tetapi penambahan unit AC membutuhkan biaya unit, instalasi/daya listrik, dan perawatan yang harus dihitung pemilik terhadap kemampuan bayar calon penghuni sekitar. Untuk jangka pendek tanpa renovasi besar, menonjolkan dengan jelas nilai lebih kamar Non-AC (mis. lokasi dekat kampus, kasur/lemari/Wi-Fi/dapur bila tersedia, serta foto terang dan jujur) di katalog dapat membantu calon penghuni yang mencari segmen harga Rp600.000–Rp850.000.
4. **Manfaatkan fitur promosi katalog yang sudah tersedia agar tidak hanya mengandalkan mulut ke mulut pasif.** Pengelola sudah dapat menggunakan `/pengelola/bagikan` (untuk membagikan daftar kamar tersedia ke grup kampus/WhatsApp dengan penanda `?dari=bagikan`) dan `/pengelola/poster` (poster cetak A4 ber-QR dengan `?dari=poster`), serta mendorong penghuni yang merekomendasikan kost untuk memakai tombol salin tautan (`?dari=tautan`).
5. **Mulai pencatatan indikator dasar selama 2–4 minggu setelah kamar asli dimasukkan (Task A9).** Cukup dengan rutin memperbarui status kamar (`tersedia`/`terisi`) lewat HP di `/pengelola` dan memantau `/pengelola/indikator`, pemilik akan memperoleh data nyata untuk menjawab BQ5 tanpa harus membaca berkas Excel yang rumit.

---

## Bagian yang Perlu Ditinjau Pemilik Repo

1. **Konfirmasi isi & bahasa laporan:** apakah susunan 5 temuan utama, tabel, dan 4 grafik sudah cukup jelas dan mudah dipahami untuk pemilik Kost Umik Susi sebelum penanda `"Draf — menunggu tinjauan pemilik repo"` dicabut.
2. **Konfirmasi kolom Kost Umik Susi pada BQ3:** seluruh 16 baris saat ini bernilai `"[perlu data pengelola]"`; pengisian baru dilakukan setelah fasilitas resmi tiap kamar dikonfirmasi pengelola.
3. **Penentuan kelanjutan BQ5 & Spec 9 (`clustering-comparison`):** kapan rekap hunian teranonimisasi / data indikator 2–4 minggu akan dikumpulkan, dan apakah dataset pasar ini juga akan dijadikan objek Spec 9 (`clustering-comparison`).
