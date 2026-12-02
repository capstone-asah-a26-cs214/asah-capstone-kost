# Laporan Analisis Data Pasar Kost — Kost Umik Susi

> **Draf — menunggu tinjauan pemilik repo**

- **Spec:** Spec 7 `room-data-analysis` (pemilik: Abhista; Revisi 1 — cakupan khusus kamar kost tanpa `kontrakan`, definisi persis BQ2, pemecahan status listrik, dan rujukan model v3)
- **Tanggal penyusunan:** 2 Desember 2026
- **Tujuan:** membantu pemilik dan pengelola Kost Umik Susi memahami posisi pasar sekitar berdasarkan data yang benar-benar tersedia, untuk menjawab masalah usaha dari wawancara 21 Oktober 2026 (*kost baru sekali penuh selama sekitar empat tahun pengelolaan, promosi masih bergantung pada mulut ke mulut dan grup kampus, kamar AC paling dicari padahal baru 4 dari sekitar 20 kamar, pesaing berada tepat di seberang, dan pemilik kesulitan membaca berkas Excel*).
- **Sumber angka:** seluruh angka pada laporan ini diambil langsung dari 6 berkas agregat hasil `python -m pipelines.market_analysis` (`data/clean/market-analysis/*.csv`, `seed = 42`, seluruh kelompok ringkasan yang ditampilkan memenuhi `n >= 10`) dan rujukan baca-saja `ml/artifacts/price-eval.json` (model `price-prediction` **v3**, khusus kamar kost tanpa `kontrakan`). Tidak ada alamat resmi, koordinat, nomor WhatsApp, maupun baris iklan individual yang dicantumkan di laporan ini.

---

## Ringkasan 5 Temuan Utama

1. **Pasar kamar kost sekitar Rungkut (tanpa rumah kontrakan) terbelah tegas ke empat tingkat harga iklan per bulan (BQ1).** Di **Rungkut** (`n = 887` iklan kamar kost bersih; `817` properti unik), median harga iklan bulanan adalah **Rp750.000** untuk Non-AC + KM Luar/lainnya (P25–P75: Rp600.000–Rp850.000), **Rp800.000** untuk Non-AC + KM Dalam (Rp700.000–Rp1.000.000), **Rp1.200.000** untuk AC + KM Luar/lainnya (Rp1.000.000–Rp1.395.000), dan **Rp1.450.000** untuk AC + KM Dalam (Rp1.250.000–Rp1.600.000). Pola bertingkat serupa muncul di 5 kecamatan tetangga (`Gunung Anyar`, `Sukolilo`, `Tenggilis Mejoyo`, `Wonocolo`, `Wonokromo`).
2. **Keberadaan AC berkaitan erat dengan selisih harga iklan sekitar +Rp450.000 hingga +Rp650.000/bulan di Rungkut, sejalan dengan kecamatan sekitar (BQ2).** Di Rungkut, selisih median kamar AC vs Non-AC adalah **+Rp650.000 (+81,2%)** pada kelompok KM Dalam (tetangga: +Rp550.000 s.d. +Rp700.000 atau +68,8% s.d. +87,5%) dan **+Rp450.000 (+60,0%)** pada kelompok KM Luar/lainnya (tetangga: +Rp400.000 s.d. +Rp600.000 atau +57,1% s.d. +95,9%); pada strata fasilitas serupa tertimbang (`8` strata valid), selisih di Rungkut **+Rp543.641 (+69,0%)** dibandingkan **Area sekitar** (**+Rp563.328 / +74,0%**, `31` strata). Perbedaan beberapa poin persentase ini tidak cukup kuat untuk disimpulkan sebagai selisih yang berbeda secara berarti (median harga iklan lazim bulat kelipatan Rp50.000). Pada pemecahan `electricity_included`, selisih AC tetap muncul baik ketika listrik termasuk tarif (**+Rp600.000 / +80,0%**, `n = 73/170` di Rungkut; **+Rp800.000 / +114,3%**, `n = 234/976` di Area sekitar) maupun tidak termasuk tarif (**+Rp600.000 / +92,3%**, `n = 27/17` di Rungkut; **+Rp600.000 / +85,7%**, `n = 146/90` di Area sekitar), sehingga selisih itu tidak hanya mencerminkan biaya listrik yang ditanggung pemilik (pada sel `tidak termasuk + KM Luar/lainnya` di Rungkut berstatus `data terlalu sedikit`, `n = 9/7`). Temuan ini sejalan dengan model `price-prediction` **v3** (`fac_room_ac` peringkat **#1** dari 84 fitur, `ΔR² = 0,4969 ± 0,0169`), tetapi tetap merupakan **hubungan asosiatif pada harga iklan, bukan sebab-akibat dan bukan harga transaksi**.
3. **Di Rungkut, lebih dari separuh iklan kamar kost sudah mencantumkan AC dan kamar mandi dalam, sedangkan parkir motor–kasur–lemari–Wi-Fi–dapur sudah menjadi standar dasar (BQ3).** Pada `887` iklan kamar kost di Rungkut, fasilitas yang paling umum adalah parkir motor (**95,6%**), kasur (**90,9%**), lemari (**85,6%**), Wi-Fi (**77,8%**), dapur bersama (**77,2%**), dan meja (**71,0%**). Proporsi iklan ber-AC di Rungkut mencapai **55,5%** (di atas rata-rata area sekitar **49,4%**) dan kamar mandi dalam **51,6%**. Sebagai konteks wawancara 21 Oktober, Kost Umik Susi baru memiliki 4 kamar AC dari ~20 kamar (~20%), sedangkan rincian fasilitas resmi tiap kamar masih menunggu konfirmasi pengelola (`[perlu data pengelola]`).
4. **Topik aturan kost & biaya tambahan (`house_rules`) dan fasilitas (`facilities`) mendominasi pertanyaan berbasis wawancara pada dataset chatbot (BQ4).** Pada `248` pertanyaan Spec 8 (`76` grup parafrasa), `house_rules` berjumlah **44 baris (17,7%)** — termasuk separuh (`13` dari `26`) baris berbasis topik wawancara pengelola — diikuti `facilities` (**37 / 14,9%**) dan `availability` (**36 / 14,5%**). Namun **89,5% (`222` baris) adalah buatan tim (`team_authored`) dan 0 baris dari chat pengunjung nyata**, sehingga sebaran ini hanyalah perkiraan, bukan bukti perilaku pengunjung nyata.
5. **Keterisian bulanan dan efektivitas saluran promosi belum dapat dijawab dengan angka (BQ5).** Belum tersedia rekap hunian bulanan teranonimisasi dari pengelola maupun data indikator katalog (`/pengelola/indikator`) selama minimal 2–4 minggu sesudah kamar asli aktif. Bagian BQ5 di bawah merinci data minimal dan rencana analisisnya tanpa menulis angka perkiraan.

---

## Ringkasan Penyiapan Data (Data Wrangling)

Seluruh penyiapan data dijalankan secara otomatis dan dapat diulang oleh `python -m pipelines.market_analysis` (`data/clean/market-analysis/wrangling-summary.csv` dan `sanity-checks.csv`) dengan aturan penyaringan kos-saja dan pengelompokan properti yang identik dengan spec `price-prediction` **v3**:

| Tahap | Ringkasan hasil nyata (`wrangling-summary.csv` & `sanity-checks.csv`) |
| --- | --- |
| **1. Gathering** | Berkas eksternal `kos_surabaya_clean.csv` di luar repo (hasil *scraping* Mamikos oleh anggota tim Andi; SHA-256 `97a622dec9acf69f4a79f473af756ae0b7cd99579f32e64bbbb4512b24f714ff`), **9.500 baris × 158 kolom**, rentang pengambilan `2026-11-12T07:25:38+00:00` s.d. `11:48:30+00:00` (potret satu waktu ~4 jam 23 menit). |
| **2. Assessing** | Nilai kosong pada kolom kunci: `price_monthly = 0`, `subdistrict = 0`, `gender = 0`, `electricity_included = 0`, `latitude = 23`, `longitude = 23`, `size_m2 = 47`. Keunikan `listing_id`: `9.500` unik (`0` duplikat persis). Kategori properti mentah: `kos = 9.398`, **`kontrakan = 102`** (`kontrakan` dikeluarkan pada Tahap 1 cleaning agar BQ1–BQ3 khusus pasar kamar kost). Pengelompokan properti `group_id = subdistrict\|lat_4dp\|lon_4dp` pada data bersih kos-saja: **`8.429` grup properti unik** (`715` grup multi-iklan dengan `880` baris ekstra; maks `9` iklan/grup). Flag kualitas bawaan (mentah): `flag_price_any = 34` (`out_of_range = 3`, `per_m2_extreme = 20`, `title_mismatch = 13`), `flag_size_invalid = 47`, `flag_coord_invalid = 23`, `flag_coord_far_from_subdistrict = 12`. Satuan judul `title_price_unit`: `bulan = 8.269`, `hari = 1.230`, `6 bulan = 1`; pada iklan bersatuan `bulan`, `7.784` cocok persis dengan `price_monthly`, `485` berbeda `> 0`, dan `130` berbeda `> 10%`. Outlier harga deskriptif pada data bersih kos-saja (tidak dibuang tambahan): `172` baris di atas `Q3 + 1,5 × IQR` (Rp2.575.000) dan `94` baris di atas `P99` (Rp2.986.800). |
| **3. Cleaning** | **Tahap 1 (cakupan pasar kamar kost — buang `property_category = kontrakan`):** **`102`** dibuang (`9.398` baris `kos` tersisa; `14` dari `102` kontrakan tersebut juga bertanda flag kualitas sehingga dampak bersih terhadap penyaringan sebelumnya adalah `-88` baris). **Tahap 2 (harga tidak valid/`<= 0`):** **`0`** dibuang (`9.398` tersisa). **Tahap 3 (gabungan `flag_price_any` [32], `flag_size_invalid` [35], `flag_coord_invalid` [22], atau koordinat kosong [22] pada data `kos`):** **`89`** dibuang. **Data bersih akhir kos-saja: `9.309` baris** (retensi **97,99%** dari 9.500 mentah / **99,05%** dari 9.398 kos; `8.429` grup properti unik; `31` kecamatan). |
| **4. Memeriksa ketepatan** | **10 dari 11** uji kewajaran berstatus **`LULUS`** dan **1** berstatus **`CATATAN`**: (a) `0` selisih pada `has_ac` vs `fac_room_ac`, `has_private_bathroom` vs `fac_bath_k_mandi_dalam`, `has_wifi`, `has_car_parking`, dan `has_hot_water`; (b) median seluruh 31 kecamatan wajar di rentang Rp600.000–Rp1.300.000; (c) median keseluruhan AC (Rp1.500.000) > Non-AC (Rp700.000) dan KM Dalam (Rp1.300.000) > KM Luar/lainnya (Rp750.000); (d) `SC10` jumlah baris bersih (`9.309`) dan grup unik (`8.429`) **cocok 100%** dengan `ml/artifacts/price-eval.json` (model **v3**); (e) `SC11` mengonfirmasi **`0` baris `kontrakan`** dari `9.309` baris bersih. **Catatan jujur (`SC06`):** `fac_bath_k_mandi_dalam` dan `fac_bath_k_mandi_luar` tidak saling eksklusif (`614` baris keduanya `0`; `595` baris keduanya `1`), sehingga analisis memakai `fac_bath_k_mandi_dalam == 1` (`KM Dalam`, cocok 100% dengan `has_private_bathroom`) vs `0` (`KM Luar / lainnya`). |

---

## BQ1 — Kisaran Harga Pasar Bulanan di Wilayah Sekitar

- **Pertanyaan:** Berapa kisaran harga pasar per bulan (median, P25–P75, `n`) di kecamatan Kost Umik Susi dan kecamatan tetangganya, dipisah AC vs Non-AC dan kamar mandi dalam vs luar?
- **Status:** **Terjawab** *(berbasis harga iklan kamar kost tanpa kontrakan, bukan harga transaksi).*
- **Data:** `9.309` baris bersih kos-saja Mamikos Surabaya (`3.742` baris di wilayah sekitar; berkas `data/clean/market-analysis/bq1-price-by-area-segment.csv`).
- **Metode singkat:** Kecamatan Kost Umik Susi ditentukan secara lokal di memori dari `KOST_MAP_LAT`/`KOST_MAP_LNG` sebagai kecamatan dengan titik tengah median terdekat (**`Rungkut`**), lalu dipilih 5 kecamatan dengan titik tengah terdekat terhadap titik tengah `Rungkut` (**`Gunung Anyar`**, **`Sukolilo`**, **`Tenggilis Mejoyo`**, **`Wonocolo`**, **`Wonokromo`**). Hanya nama kecamatan yang disimpan. Pada tiap kecamatan dan segmen `AC/Non-AC × KM Dalam/KM Luar`, dihitung median dan rentang tengah (P25–P75) karena lebih tahan terhadap kost eksklusif berharga sangat tinggi. Seluruh 24 sel kecamatan fokus memenuhi `n >= 38` (jauh di atas batas `n >= 10`).

### Hasil BQ1

![Kisaran harga sewa bulanan di Rungkut dan 5 kecamatan tetangga](figures/bq1-harga-ac-kmd-area-sekitar.png)

| Wilayah | Segmen | `n` iklan (`n` properti) | P25 (Rp/bln) | **Median (Rp/bln)** | P75 (Rp/bln) |
| --- | --- | ---: | ---: | ---: | ---: |
| **Rungkut** *(Kecamatan Kost)* | Non-AC + KM Luar/lainnya | 252 (240) | 600.000 | **750.000** | 850.000 |
| **Rungkut** *(Kecamatan Kost)* | Non-AC + KM Dalam | 143 (138) | 700.000 | **800.000** | 1.000.000 |
| **Rungkut** *(Kecamatan Kost)* | AC + KM Luar/lainnya | 177 (164) | 1.000.000 | **1.200.000** | 1.395.000 |
| **Rungkut** *(Kecamatan Kost)* | AC + KM Dalam | 315 (297) | 1.250.000 | **1.450.000** | 1.600.000 |
| **Rungkut** *(Semua segmen)* | Semua | 887 (817) | 800.000 | **1.050.000** | 1.400.000 |
| **Area sekitar** *(Rungkut + 5 tetangga)* | Non-AC + KM Luar/lainnya | 1.385 (1.278) | 550.000 | **700.000** | 800.000 |
| **Area sekitar** *(Rungkut + 5 tetangga)* | Non-AC + KM Dalam | 509 (489) | 700.000 | **800.000** | 950.000 |
| **Area sekitar** *(Rungkut + 5 tetangga)* | AC + KM Luar/lainnya | 555 (523) | 1.000.000 | **1.200.000** | 1.400.000 |
| **Area sekitar** *(Rungkut + 5 tetangga)* | AC + KM Dalam | 1.293 (1.216) | 1.300.000 | **1.500.000** | 1.700.000 |
| **Surabaya keseluruhan** | Non-AC + KM Luar/lainnya | 3.378 (3.125) | 550.000 | **650.000** | 800.000 |
| **Surabaya keseluruhan** | Non-AC + KM Dalam | 1.691 (1.640) | 650.000 | **800.000** | 900.000 |
| **Surabaya keseluruhan** | AC + KM Luar/lainnya | 1.216 (1.149) | 1.100.000 | **1.300.000** | 1.500.000 |
| **Surabaya keseluruhan** | AC + KM Dalam | 3.024 (2.816) | 1.300.000 | **1.500.000** | 1.800.000 |

Ringkasan median per kecamatan tetangga (rincian P25–P75 lengkap di `bq1-price-by-area-segment.csv`):

| Kecamatan | Non-AC + KM Luar | Non-AC + KM Dalam | AC + KM Luar | AC + KM Dalam | Total `n` iklan |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Rungkut** *(Kecamatan Kost)* | **Rp750.000** (`252`) | **Rp800.000** (`143`) | **Rp1.200.000** (`177`) | **Rp1.450.000** (`315`) | **887** |
| Gunung Anyar | Rp700.000 (`99`) | Rp800.000 (`68`) | Rp1.100.000 (`47`) | Rp1.350.000 (`113`) | 327 |
| Sukolilo | Rp650.000 (`582`) | Rp850.000 (`107`) | Rp1.250.000 (`185`) | Rp1.500.000 (`384`) | 1.258 |
| Tenggilis Mejoyo | Rp650.000 (`78`) | Rp800.000 (`45`) | Rp1.100.000 (`38`) | Rp1.500.000 (`133`) | 294 |
| Wonocolo | Rp650.000 (`140`) | Rp800.000 (`79`) | Rp1.200.000 (`67`) | Rp1.500.000 (`189`) | 475 |
| Wonokromo | Rp612.500 (`234`) | Rp800.000 (`67`) | Rp1.200.000 (`41`) | Rp1.500.000 (`159`) | 501 |

- **Arti untuk Kost Umik Susi:** Pemilik dapat memakai empat kisaran P25–P75 di **Rungkut** di atas sebagai cermin pembanding saat meninjau tarif resmi kamar di katalog. Setelah rumah kontrakan dikeluarkan, median kamar **Non-AC + KM Dalam** di Rungkut menjadi **Rp800.000** (sejajar dengan Gunung Anyar, Tenggilis Mejoyo, Wonocolo, dan Wonokromo), sedangkan median **Non-AC + KM Luar** di Rungkut (**Rp750.000**) tetap Rp50.000–Rp137.500 lebih tinggi dibanding lima kecamatan tetangganya, dan median **AC + KM Dalam** di Rungkut (**Rp1.450.000**) sedikit di bawah Sukolilo/Tenggilis Mejoyo/Wonocolo/Wonokromo (Rp1.500.000). Rentang P25–P75 di tiap segmen tetap lebar (Rp250.000–Rp395.000), menandakan kondisi bangunan, luas kamar, dan kelengkapan fasilitas tetap membedakan harga di dalam segmen yang sama.
- **Keterbatasan:** (1) harga adalah **harga iklan**, bukan harga kesepakatan akhir; (2) potret satu hari (12 November 2026) sehingga tidak mencerminkan musim masuk kuliah; (3) bias platform Mamikos (kost tradisional yang tidak beriklan daring tidak tercatat); (4) status listrik (*termasuk* vs *tidak*) tidak diketahui pada `60,1%` iklan bersih kos-saja.

---

## BQ2 — Selisih Harga Kamar AC dibanding Non-AC pada Fasilitas Serupa & Menurut Status Listrik

- **Pertanyaan:** Seberapa besar selisih harga kamar AC dibanding non-AC dengan fasilitas lain serupa (di dalam kecamatan yang sama, kelompok fasilitas serupa, dan dipisah status listrik `electricity_included`), dan bagaimana kaitannya dengan *permutation importance* model prediksi harga **v3**?
- **Status:** **Terjawab** *(hubungan asosiatif pada harga iklan kamar kost — bukan sebab-akibat dan bukan harga transaksi).*
- **Data:** `9.309` baris bersih kos-saja (`data/clean/market-analysis/bq2-ac-price-gap.csv`) dan rujukan baca-saja `ml/artifacts/price-eval.json` (model **v3** `hist_gradient_boosting_log`, tanpa pelatihan ulang).

### Definisi Persis Setiap Angka BQ2 (Konsisten di CSV, Tabel, Grafik, & Kamus Data)

Agar seluruh angka dapat diperiksa ulang langsung dengan kalkulator tanpa kerancuan (`RA10`):

1. **Untuk baris sel tunggal** (`kecamatan_kmd`, `wilayah_listrik`, dan `wilayah_listrik_kmd`, hanya dihitung jika $n_{\text{AC}} \ge 10$ **dan** $n_{\text{Non-AC}} \ge 10$; jika salah satu $< 10$, kolom statistik dikosongkan dan ditandai `"data terlalu sedikit"`):
   - `median_ac_rp` $= \text{median}(\text{price\_monthly})$ seluruh iklan AC pada sel tersebut (dibulatkan ke rupiah terdekat).
   - `median_non_ac_rp` $= \text{median}(\text{price\_monthly})$ seluruh iklan Non-AC pada sel tersebut.
   - `selisih_rp` $= \text{median\_ac\_rp} - \text{median\_non\_ac\_rp}$.
   - `selisih_persen` $= \frac{\text{selisih\_rp}}{\text{median\_non\_ac\_rp}} \times 100\%$ (dibulatkan 1 angka di belakang koma).
2. **Untuk baris strata fasilitas serupa tertimbang** (`strata_fasilitas_serupa`, yaitu strata `kecamatan × KMD × Wi-Fi × kelompok luas <12 / 12–<16 / >=16 m² / tidak tercatat`, hanya menyertakan strata $s$ yang memenuhi $n_{\text{AC},s} \ge 10$ **dan** $n_{\text{Non-AC},s} \ge 10$):
   - Bobot tiap strata valid: $w_s = n_{\text{AC},s} + n_{\text{Non-AC},s}$.
   - `median_ac_rp` tertimbang $= \frac{\sum_s w_s \cdot \text{median}_{\text{AC},s}}{\sum_s w_s}$.
   - `median_non_ac_rp` tertimbang $= \frac{\sum_s w_s \cdot \text{median}_{\text{Non-AC},s}}{\sum_s w_s}$.
   - `selisih_rp` tertimbang $= \frac{\sum_s w_s \cdot (\text{median}_{\text{AC},s} - \text{median}_{\text{Non-AC},s})}{\sum_s w_s}$ *(secara aljabar identik dengan `median_ac_rp` tertimbang $-$ `median_non_ac_rp` tertimbang)*.
   - `selisih_persen` tertimbang $= \frac{\text{selisih\_rp tertimbang}}{\text{median\_non\_ac\_rp tertimbang}} \times 100\%$ *(rasio selisih tertimbang terhadap median non-AC tertimbang, dibulatkan 1 desimal — dipilih menggantikan rata-rata persen per strata agar 100% konsisten secara aritmetika dengan kolom rupiah pada tabel)*.

### Hasil BQ2 — Menurut Kecamatan × Kamar Mandi dan Strata Fasilitas Serupa

![Perbandingan median harga kamar AC vs Non-AC pada kecamatan dan kamar mandi serupa](figures/bq2-selisih-harga-ac-non-ac.png)

| Tingkat perbandingan | Wilayah | Kelompok fasilitas | `n` AC / Non-AC (`strata`) | Median AC (Rp) | Median Non-AC (Rp) | **Selisih (Rp)** | **Selisih (%)** |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| Kecamatan × KMD | **Rungkut** *(Kec. Kost)* | KM Dalam | 315 / 143 (`1`) | 1.450.000 | 800.000 | **+650.000** | **+81,2%** |
| Kecamatan × KMD | **Rungkut** *(Kec. Kost)* | KM Luar / lainnya | 177 / 252 (`1`) | 1.200.000 | 750.000 | **+450.000** | **+60,0%** |
| Kecamatan × KMD | Gunung Anyar | KM Dalam | 113 / 68 (`1`) | 1.350.000 | 800.000 | +550.000 | +68,8% |
| Kecamatan × KMD | Gunung Anyar | KM Luar / lainnya | 47 / 99 (`1`) | 1.100.000 | 700.000 | +400.000 | +57,1% |
| Kecamatan × KMD | Sukolilo | KM Dalam | 384 / 107 (`1`) | 1.500.000 | 850.000 | +650.000 | +76,5% |
| Kecamatan × KMD | Sukolilo | KM Luar / lainnya | 185 / 582 (`1`) | 1.250.000 | 650.000 | +600.000 | +92,3% |
| Kecamatan × KMD | Tenggilis Mejoyo | KM Dalam | 133 / 45 (`1`) | 1.500.000 | 800.000 | +700.000 | +87,5% |
| Kecamatan × KMD | Tenggilis Mejoyo | KM Luar / lainnya | 38 / 78 (`1`) | 1.100.000 | 650.000 | +450.000 | +69,2% |
| Kecamatan × KMD | Wonocolo | KM Dalam | 189 / 79 (`1`) | 1.500.000 | 800.000 | +700.000 | +87,5% |
| Kecamatan × KMD | Wonocolo | KM Luar / lainnya | 67 / 140 (`1`) | 1.200.000 | 650.000 | +550.000 | +84,6% |
| Kecamatan × KMD | Wonokromo | KM Dalam | 159 / 67 (`1`) | 1.500.000 | 800.000 | +700.000 | +87,5% |
| Kecamatan × KMD | Wonokromo | KM Luar / lainnya | 41 / 234 (`1`) | 1.200.000 | 612.500 | +587.500 | +95,9% |
| Kecamatan × KMD | Area sekitar *(6 kec.)* | KM Dalam | 1.293 / 509 (`1`) | 1.500.000 | 800.000 | **+700.000** | **+87,5%** |
| Kecamatan × KMD | Area sekitar *(6 kec.)* | KM Luar / lainnya | 555 / 1.385 (`1`) | 1.200.000 | 700.000 | **+500.000** | **+71,4%** |
| Kecamatan × KMD | Surabaya keseluruhan | KM Dalam | 3.024 / 1.691 (`1`) | 1.500.000 | 800.000 | **+700.000** | **+87,5%** |
| Kecamatan × KMD | Surabaya keseluruhan | KM Luar / lainnya | 1.216 / 3.378 (`1`) | 1.300.000 | 650.000 | **+650.000** | **+100,0%** |
| **Strata fasilitas serupa** | **Rungkut** | `Kec × KMD × Wi-Fi × Luas` | 467 / 335 (`8` strata) | 1.331.484 | 787.843 | **+543.641** | **+69,0%** |
| **Strata fasilitas serupa** | **Area sekitar** *(6 kec.)* | `Kec × KMD × Wi-Fi × Luas` | 1.486 / 1.385 (`31` strata) | 1.324.441 | 761.113 | **+563.328** | **+74,0%** |
| **Strata fasilitas serupa** | **Surabaya keseluruhan** | `Kec × KMD × Wi-Fi × Luas` | 2.893 / 2.751 (`72` strata) | 1.375.380 | 765.207 | **+610.173** | **+79,7%** |

**Pengamatan: selisih harga AC di Rungkut sejalan dengan kecamatan sekitar.**
Dari tabel `bq2-ac-price-gap.csv` di atas, selisih harga iklan kamar AC vs Non-AC di **Rungkut** berada di dalam rentang yang sejalan dengan lima kecamatan tetangganya dan rata-rata **Area sekitar**:
- Pada **strata fasilitas serupa**, selisih tertimbang di Rungkut adalah **+Rp543.641 (+69,0%, `8` strata)** dibandingkan **Area sekitar** sebesar **+Rp563.328 (+74,0%, `31` strata)** — hanya terpaut `Rp19.687` (`5,0` poin persentase).
- Pada segmen **KM Dalam**, selisih di Rungkut (**+Rp650.000 / +81,2%**) berada di tengah kisaran lima kecamatan tetangga (**+Rp550.000 s.d. +Rp700.000**, atau **+68,8% s.d. +87,5%**: Gunung Anyar `+Rp550.000 / +68,8%`, Sukolilo `+Rp650.000 / +76,5%`, serta Tenggilis Mejoyo, Wonocolo, dan Wonokromo masing-masing `+Rp700.000 / +87,5%`; Area sekitar `+Rp700.000 / +87,5%`).
- Pada segmen **KM Luar / lainnya**, selisih di Rungkut (**+Rp450.000 / +60,0%**) juga masih berada dalam kisaran lima kecamatan tetangga (**+Rp400.000 s.d. +Rp600.000**, atau **+57,1% s.d. +95,9%**: Gunung Anyar `+Rp400.000 / +57,1%`, Tenggilis Mejoyo `+Rp450.000 / +69,2%`, Wonocolo `+Rp550.000 / +84,6%`, Wonokromo `+Rp587.500 / +95,9%`, dan Sukolilo `+Rp600.000 / +92,3%`; Area sekitar `+Rp500.000 / +71,4%`).

Perbedaan antarwilayah yang hanya beberapa poin persentase (atau Rp50.000 pada median) **tidak cukup kuat untuk disimpulkan** bahwa selisih AC di Rungkut berbeda secara berarti dibanding kecamatan sekitar, terlebih karena median harga iklan cenderung bulat pada kelipatan **Rp50.000** (satu langkah Rp50.000 saja sudah menggeser persentase sebesar 6–8 poin persentase). Pola ini tetap bersifat asosiatif pada potret iklan dan tidak dapat dibaca sebagai bukti sebab-akibat.

### Hasil BQ2 Tambahan — Pembandingan AC vs Non-AC Dipisah Status Listrik (`electricity_included`)

Karena biaya listrik merupakan komponen penting pada kamar ber-AC, pembandingan AC vs Non-AC di **Rungkut** dan **Area sekitar** diulang dengan memisahkan nilai `electricity_included` (`termasuk`, `tidak`, `tidak_diketahui`), baik secara keseluruhan maupun dipisah jenis kamar mandi, hanya menampilkan angka bila kedua sisi memenuhi `n >= 10` (`RA11`):

| Lapis | Wilayah | Status listrik (`electricity_included`) | `n` AC / Non-AC | Median AC (Rp) | Median Non-AC (Rp) | **Selisih (Rp)** | **Selisih (%)** | Status sampel |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| Keseluruhan | **Rungkut** | Termasuk tarif | 73 / 170 | 1.350.000 | 750.000 | **+600.000** | **+80,0%** | cukup |
| Keseluruhan | **Rungkut** | Tidak termasuk tarif | 27 / 17 | 1.250.000 | 650.000 | **+600.000** | **+92,3%** | cukup |
| Keseluruhan | **Rungkut** | Tidak diketahui | 392 / 208 | 1.300.000 | 762.500 | **+537.500** | **+70,5%** | cukup |
| Keseluruhan | **Area sekitar** *(6 kec.)* | Termasuk tarif | 234 / 976 | 1.500.000 | 700.000 | **+800.000** | **+114,3%** | cukup |
| Keseluruhan | **Area sekitar** *(6 kec.)* | Tidak termasuk tarif | 146 / 90 | 1.300.000 | 700.000 | **+600.000** | **+85,7%** | cukup |
| Keseluruhan | **Area sekitar** *(6 kec.)* | Tidak diketahui | 1.468 / 828 | 1.400.000 | 750.000 | **+650.000** | **+86,7%** | cukup |
| Dipisah KMD | **Rungkut** | Termasuk tarif \| KM Dalam | 32 / 33 | 1.500.000 | 900.000 | +600.000 | +66,7% | cukup |
| Dipisah KMD | **Rungkut** | Termasuk tarif \| KM Luar / lainnya | 41 / 137 | 1.350.000 | 750.000 | +600.000 | +80,0% | cukup |
| Dipisah KMD | **Rungkut** | Tidak termasuk tarif \| KM Dalam | 18 / 10 | 1.275.000 | 675.000 | +600.000 | +88,9% | cukup |
| Dipisah KMD | **Rungkut** | Tidak termasuk tarif \| KM Luar / lainnya | **9 / 7** | — | — | — | — | **data terlalu sedikit** |
| Dipisah KMD | **Rungkut** | Tidak diketahui \| KM Dalam | 265 / 100 | 1.500.000 | 800.000 | +700.000 | +87,5% | cukup |
| Dipisah KMD | **Rungkut** | Tidak diketahui \| KM Luar / lainnya | 127 / 108 | 1.150.000 | 750.000 | +400.000 | +53,3% | cukup |
| Dipisah KMD | **Area sekitar** *(6 kec.)* | Termasuk tarif \| KM Dalam | 129 / 147 | 1.600.000 | 850.000 | +750.000 | +88,2% | cukup |
| Dipisah KMD | **Area sekitar** *(6 kec.)* | Termasuk tarif \| KM Luar / lainnya | 105 / 829 | 1.400.000 | 650.000 | +750.000 | +115,4% | cukup |
| Dipisah KMD | **Area sekitar** *(6 kec.)* | Tidak termasuk tarif \| KM Dalam | 103 / 39 | 1.500.000 | 750.000 | +750.000 | +100,0% | cukup |
| Dipisah KMD | **Area sekitar** *(6 kec.)* | Tidak termasuk tarif \| KM Luar / lainnya | 43 / 51 | 1.100.000 | 650.000 | +450.000 | +69,2% | cukup |
| Dipisah KMD | **Area sekitar** *(6 kec.)* | Tidak diketahui \| KM Dalam | 1.061 / 323 | 1.500.000 | 800.000 | +700.000 | +87,5% | cukup |
| Dipisah KMD | **Area sekitar** *(6 kec.)* | Tidak diketahui \| KM Luar / lainnya | 407 / 505 | 1.200.000 | 700.000 | +500.000 | +71,4% | cukup |

**Pengamatan dari pemecahan status listrik (`electricity_included`):** selisih harga iklan kamar AC dibanding Non-AC **tetap ada baik ketika listrik termasuk tarif maupun ketika listrik tidak termasuk tarif**:
- Di **Rungkut**, selisih median keseluruhan tercatat **+Rp600.000 (+80,0%, `n = 73/170`)** saat listrik termasuk tarif dan **+Rp600.000 (+92,3%, `n = 27/17`)** saat listrik tidak termasuk tarif; pada lapis dipisah KM Dalam, keduanya juga menunjukkan selisih **+Rp600.000** (`+66,7%`, `n = 32/33` saat termasuk; `+88,9%`, `n = 18/10` saat tidak termasuk), sedangkan sel `tidak termasuk | KM Luar / lainnya` (`n = 9/7`) tidak dihitung karena berstatus **`data terlalu sedikit`**.
- Di **Area sekitar (6 kecamatan)**, selisih median keseluruhan tercatat **+Rp800.000 (+114,3%, `n = 234/976`)** saat listrik termasuk tarif dan **+Rp600.000 (+85,7%, `n = 146/90`)** saat listrik tidak termasuk tarif; pada lapis dipisah kamar mandi, selisih tetap muncul pada KM Dalam (`+Rp750.000 / +88,2%`, `n = 129/147` saat termasuk vs `+Rp750.000 / +100,0%`, `n = 103/39` saat tidak termasuk) maupun KM Luar/lainnya (`+Rp750.000 / +115,4%`, `n = 105/829` saat termasuk vs `+Rp450.000 / +69,2%`, `n = 43/51` saat tidak termasuk).

Secara asosiatif, karena selisih harga AC tetap muncul sekalipun listrik dibayar terpisah oleh penghuni, **selisih tersebut tidak hanya mencerminkan biaya listrik yang ditanggung pemilik**, melainkan juga berkaitan dengan perbedaan lain pada segmen kamar ber-AC (misalnya kelas bangunan, kelengkapan perabot, atau tingkat penawaran harga iklan). Pola ini tetap bersifat asosiatif pada harga iklan (bukan sebab-akibat), dan perlu dicatat bahwa kelompok `tidak termasuk tarif` di Rungkut relatif kecil (`n = 27/17` keseluruhan, dengan sel `KM Luar / lainnya` `n = 9/7` berstatus `data terlalu sedikit`) sementara `60,1%` iklan kos-saja berstatus `tidak_diketahui`.

**Rujukan model prediksi harga v3 (`ml/artifacts/price-eval.json`, baca-saja tanpa dilatih ulang):**
Pada model aktif **v3** kos-saja (`hist_gradient_boosting_log`, `CV R² = 0,7321`, `Test R² = 0,7670`, `Test MAE = Rp167.887`), fitur **`fac_room_ac`** tetap menempati **peringkat #1 dari 84 fitur masukan** dengan *permutation importance* **`ΔR² = 0,4969 ± 0,0169`** — lebih dari **10 kali** lebih besar dibanding peringkat #2 (`size_m2`, `ΔR² = 0,0454`) dan #3 (`fac_bath_air_panas`, `ΔR² = 0,0386`).

- **Arti untuk Kost Umik Susi:** Di pasar iklan kamar kost sekitar Rungkut, keberadaan AC secara konsisten berkorelasi kuat dengan tingkat harga iklan lebih tinggi (sekitar **+Rp450.000 hingga +Rp650.000/bulan** menurut kamar mandi, atau **+Rp543.641 / +69,0%** pada strata fasilitas serupa, dan tetap tampak di seluruh kelompok status listrik yang cukup sampel). Ini membantu memahami temuan wawancara 21 Oktober bahwa 4 kamar AC di Kost Umik Susi paling cepat dicari. Namun, **angka ini bukan jaminan** kenaikan pendapatan bersih apabila memasang AC di kamar lama, karena selisih harga iklan belum memperhitungkan biaya pemasangan, konsumsi listrik bulanan, maupun skema listrik kost.
- **Keterbatasan:** (1) analisis bersifat **hubungan asosiatif (observasional), bukan sebab-akibat**; (2) `60,1%` iklan kos-saja berstatus `electricity_included = tidak_diketahui` dan beberapa sel `tidak termasuk` di Rungkut berukuran kecil (bahkan `data terlalu sedikit` pada `KM Luar / lainnya`); (3) faktor tak tercatat seperti kebersihan, umur bangunan, lebar gang, perabot, dan daya listrik dapat ikut memengaruhi selisih; (4) data biaya pemasangan, perawatan, dan tagihan listrik tidak tersedia di dataset ini dan hanya dapat dihitung dari data pengelola.

---

## BQ3 — Fasilitas Paling Umum di Kost Sekitar

- **Pertanyaan:** Fasilitas apa yang paling umum ditawarkan kost sekitar (`Rungkut` dan 5 kecamatan tetangga), dan bagaimana tabel pembandingnya terhadap Kost Umik Susi?
- **Status:** **Terjawab untuk pasar sekitar** *(kolom Kost Umik Susi bernilai `[perlu data pengelola]` sampai fasilitas resmi tiap kamar dikonfirmasi).*
- **Data:** `887` iklan (`817` properti unik) di `Rungkut`, `3.742` iklan (`3.382` properti unik) di `Area sekitar`, dan `9.309` iklan (`8.429` properti unik) di Surabaya keseluruhan (`data/clean/market-analysis/bq3-facility-prevalence.csv`, khusus kamar kost tanpa `kontrakan`).
- **Metode singkat:** Menghitung persentase iklan yang mencantumkan masing-masing dari 16 fasilitas utama, ditambah persentase tingkat properti unik (`group_id`) sebagai pemeriksaan kepekaan agar kost besar dengan banyak tipe kamar tidak mendistorsi angka (selisih antara basis iklan dan basis properti di seluruh fasilitas hanya `<= 1,8` poin persentase).

### Hasil BQ3

![Fasilitas paling umum di kost sekitar Rungkut dan 5 kecamatan tetangga](figures/bq3-fasilitas-umum-sekitar.png)

| Peringkat *(Area sekitar)* | Fasilitas | Kategori | Rungkut (`n=887` iklan / `817` properti) | Area sekitar (`n=3.742` / `3.382`) | Surabaya (`n=9.309` / `8.429`) | Kost Umik Susi |
| ---: | --- | --- | ---: | ---: | ---: | --- |
| 1 | Parkir motor | Parkir | 95,6% *(96,0%)* | 94,4% *(94,9%)* | 94,0% *(94,5%)* | `[perlu data pengelola]` |
| 2 | Kasur | Kamar | 90,9% *(90,9%)* | 91,8% *(92,2%)* | 88,5% *(88,7%)* | `[perlu data pengelola]` |
| 3 | Lemari / penyimpanan | Kamar | 85,6% *(85,6%)* | 85,7% *(85,9%)* | 82,5% *(82,4%)* | `[perlu data pengelola]` |
| 4 | Wi-Fi | Bersama / kamar | 77,8% *(78,3%)* | 75,2% *(76,3%)* | 68,9% *(69,7%)* | `[perlu data pengelola]` |
| 5 | Dapur bersama | Bersama | 77,2% *(77,6%)* | 71,8% *(72,7%)* | 69,3% *(70,2%)* | `[perlu data pengelola]` |
| 6 | Meja | Kamar | 71,0% *(70,4%)* | 69,0% *(69,3%)* | 60,5% *(60,6%)* | `[perlu data pengelola]` |
| 7 | Kloset duduk | Kamar mandi | 68,8% *(68,8%)* | 60,4% *(61,8%)* | 57,0% *(57,8%)* | `[perlu data pengelola]` |
| 8 | Shower | Kamar mandi | 59,4% *(59,5%)* | 51,1% *(52,4%)* | 46,4% *(47,1%)* | `[perlu data pengelola]` |
| 9 | AC | Kamar | 55,5% *(55,6%)* | 49,4% *(50,5%)* | 45,5% *(46,3%)* | `[perlu data pengelola]` |
| 10 | Kulkas bersama | Bersama | 59,0% *(59,0%)* | 49,3% *(50,0%)* | 43,3% *(43,9%)* | `[perlu data pengelola]` |
| 11 | Kamar mandi dalam | Kamar mandi | 51,6% *(53,0%)* | 48,2% *(50,0%)* | 50,6% *(52,3%)* | `[perlu data pengelola]` |
| 12 | CCTV | Bersama / keamanan | 48,1% *(48,5%)* | 41,2% *(42,8%)* | 37,6% *(38,8%)* | `[perlu data pengelola]` |
| 13 | Listrik termasuk tarif | Biaya sewa | 27,4% *(27,4%)* | 32,3% *(32,8%)* | 33,7% *(34,2%)* | `[perlu data pengelola]` |
| 14 | Parkir mobil | Parkir | 35,2% *(35,7%)* | 30,9% *(31,8%)* | 28,7% *(29,3%)* | `[perlu data pengelola]` |
| 15 | Mesin cuci bersama | Bersama | 11,3% *(11,5%)* | 10,5% *(10,8%)* | 9,1% *(9,3%)* | `[perlu data pengelola]` |
| 16 | Air panas / water heater | Kamar mandi | 9,8% *(10,5%)* | 9,9% *(10,4%)* | 10,4% *(10,7%)* | `[perlu data pengelola]` |

*(Angka dalam tanda kurung adalah persentase unik per properti `group_id`.)*

- **Arti untuk Kost Umik Susi:** Di **Rungkut**, kost yang beriklan daring memiliki standar fasilitas lebih tinggi dibanding rata-rata Surabaya maupun area sekitarnya: 6 fasilitas (parkir motor, kasur, lemari, Wi-Fi, dapur bersama, meja) sudah hadir pada **71%–96%** iklan kamar kost, dan fasilitas pembeda seperti **AC (55,5%)**, **kamar mandi dalam (51,6%)**, **kulkas bersama (59,0%)**, serta **CCTV (48,1%)** sudah ditawarkan oleh sekitar separuh iklan. Ini berarti calon penghuni di sekitar kampus terbiasa membandingkan daftar fasilitas lengkap sebelum bertanya. Begitu pengelola mengonfirmasi fasilitas resmi Kost Umik Susi, tabel ini dapat langsung dipakai untuk melihat fasilitas mana yang sudah dimiliki (dan perlu ditonjolkan jelas di katalog) serta mana yang menjadi pembeda terhadap pesaing sekitar.
- **Keterbatasan:** (1) data berasal dari kolom fasilitas iklan Mamikos — fasilitas yang tidak dicentang pengiklan bisa saja sebenarnya ada di lapangan (terutama `listrik_termasuk`, karena `60,1%` baris kos-saja berstatus `tidak_diketahui`); (2) daftar fasilitas resmi tiap kamar Kost Umik Susi belum dikonfirmasi sehingga perbandingan langsung belum dapat dilakukan.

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

> **Catatan penting:** Poin-poin berikut disusun sebagai **bahan pertimbangan** pemilik dan pengelola Kost Umik Susi berdasarkan potret pasar iklan kamar kost sekitar, **bukan janji kenaikan hunian atau omzet**. Keputusan tarif, perbaikan fasilitas, dan promosi sepenuhnya berada di tangan pemilik.

1. **Lengkapi data fasilitas resmi & aturan kost sebelum katalog dibagikan luas.** Di Rungkut, calon penghuni terbiasa melihat daftar fasilitas jelas (parkir motor, kasur, lemari, Wi-Fi, dapur, meja, AC, KM dalam) dan sering menanyakan listrik/aturan kost. Begitu pengelola mengonfirmasi fasilitas tiap kamar (mengganti `[perlu data pengelola]` di BQ3) dan aturan dasar kost, katalog dan chatbot dapat menyajikan informasi lengkap dalam satu tautan tanpa perlu dijawab berulang kali di WhatsApp.
2. **Gunakan kisaran Rungkut per segmen (BQ1) sebagai pembanding wajar, bukan patokan kaku.** Saat meninjau tarif tiap kamar di katalog, bedakan evaluasi kamar **Non-AC + KM Luar** (P25–P75 Rungkut Rp600.000–Rp850.000), **Non-AC + KM Dalam** (Rp700.000–Rp1.000.000), **AC + KM Luar** (Rp1.000.000–Rp1.395.000), dan **AC + KM Dalam** (Rp1.250.000–Rp1.600.000), lalu sesuaikan dengan kondisi nyata kamar, luas, dan skema listrik Kost Umik Susi.
3. **Jadikan penambahan kamar AC sebagai bahan pertimbangan yang dibandingkan langsung dengan biaya pemasangan, tagihan listrik, dan kebijakan listrik kost (data dari pengelola).** Data iklan memang menunjukkan selisih median sekitar +Rp450.000–Rp650.000/bulan pada segmen AC di Rungkut (+Rp543.641 atau +69,0% pada strata fasilitas serupa, sejalan dengan kecamatan sekitar) dan AC tercatat paling dicari pada wawancara 21 Oktober. Namun, laporan ini sengaja tidak mencantumkan angka biaya karangan; keputusan menambah unit AC perlu dihitung oleh pemilik menggunakan data nyata dari pengelola mengenai **biaya pembelian dan pemasangan AC (termasuk kebutuhan daya listrik dan perawatan)**, **perkiraan tambahan tagihan listrik bulanan**, serta **kebijakan listrik kost** (apakah listrik termasuk tarif sewa atau dibayar terpisah oleh penghuni, yang di data pasar juga berkaitan dengan besaran selisih harga). Untuk jangka pendek tanpa investasi besar, menonjolkan dengan jelas nilai lebih kamar Non-AC (mis. lokasi, kasur/lemari/Wi-Fi/dapur bila tersedia, serta foto terang dan jujur) di katalog dapat membantu menjangkau pencari kost pada segmen Non-AC Rungkut.
4. **Manfaatkan fitur promosi katalog yang sudah tersedia agar tidak hanya mengandalkan mulut ke mulut pasif.** Pengelola sudah dapat menggunakan `/pengelola/bagikan` (untuk membagikan daftar kamar tersedia ke grup kampus/WhatsApp dengan penanda `?dari=bagikan`) dan `/pengelola/poster` (poster cetak A4 ber-QR dengan `?dari=poster`), serta mendorong penghuni yang merekomendasikan kost untuk memakai tombol salin tautan (`?dari=tautan`).
5. **Mulai pencatatan indikator dasar selama 2–4 minggu setelah kamar asli dimasukkan (Task A9).** Cukup dengan rutin memperbarui status kamar (`tersedia`/`terisi`) lewat HP di `/pengelola` dan memantau `/pengelola/indikator`, pemilik akan memperoleh data nyata untuk menjawab BQ5 tanpa harus membaca berkas Excel yang rumit.

---

## Bagian yang Perlu Ditinjau Pemilik Repo

1. **Konfirmasi isi & bahasa laporan:** apakah susunan 5 temuan utama, definisi metrik BQ2, tabel listrik, pengamatan Rungkut vs tetangga, rekomendasi AC, dan 4 grafik sudah cukup jelas dan mudah dipahami untuk pemilik Kost Umik Susi sebelum penanda `"Draf — menunggu tinjauan pemilik repo"` dicabut.
2. **Konfirmasi kolom Kost Umik Susi pada BQ3:** seluruh 16 baris saat ini bernilai `"[perlu data pengelola]"`; pengisian baru dilakukan setelah fasilitas resmi tiap kamar dikonfirmasi pengelola.
3. **Penentuan kelanjutan BQ5 & Spec 9 (`clustering-comparison`):** kapan rekap hunian teranonimisasi / data indikator 2–4 minggu akan dikumpulkan, dan apakah dataset pasar kos-saja ini juga akan dijadikan objek Spec 9 (`clustering-comparison`).
