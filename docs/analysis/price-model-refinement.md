# Membaca perkiraan harga v4 untuk Rungkut

**Q7A · Bahan internal pemilik.** Pada 156 iklan uji di Rungkut, selisih absolut perkiraan dengan harga iklan rata-rata **Rp152.535 sebulan**. Selisih satu kamar bisa jauh lebih besar. Angka ini tidak memberi batas aman untuk menaikkan atau menurunkan sewa.

Sebelum memutuskan harga, periksa ukuran, AC, kamar mandi, biaya listrik, kondisi fisik dan tanggal informasi. Bandingkan harga bulanan dan harga per m² pada segmen serupa di [panel pengelola](../panduan-pengelola.md). Harga resmi tetap keputusan pengelola.

## Bukti historis

| Sampel | Baris | R² | MAE | RMSE | MAPE |
| --- | ---: | ---: | ---: | ---: | ---: |
| Surabaya, validasi silang latih | 7470 | 0,7348 | Rp184.072 | Rp292.384 | 17,10% |
| Surabaya, uji historis | 1839 | 0,7728 | Rp166.656 | Rp250.805 | 16,19% |
| Rungkut, bagian dari uji | 156 | 0,7779 | Rp152.535 | Rp221.172 | 14,86% |

MAE merangkum besar galat dalam rupiah per bulan. RMSE memberi bobot lebih pada kesalahan besar. MAPE mengukur galat absolut relatif terhadap harga iklan. R² mengukur kemampuan menjelaskan variasi harga. Target R² uji seluruh kota di atas 0,80 **belum tercapai**.

Utamakan hasil validasi silang. V4 dipilih dari rerata R² 5 lipatan latih yang memisahkan grup properti. Arsip mencatat 8429 grup dan nol tumpang tindih latih dengan uji. Data uji pernah dilihat pada iterasi 1–3. Angka uji tidak memberi validasi independen baru.

## Arah selisih pada iklan uji seluruh Surabaya

| Harga iklan per bulan | Baris | MAE | Prediksi rata-rata dibanding iklan |
| --- | ---: | ---: | --- |
| < Rp750.000 | 553 | Rp102.198 | Rp64.329 lebih tinggi |
| Rp750.000 - < Rp1.250.000 | 676 | Rp151.620 | Rp22.588 lebih tinggi |
| Rp1.250.000 - < Rp2.000.000 | 483 | Rp186.306 | Rp51.367 lebih rendah |
| >= Rp2.000.000 | 127 | Rp452.628 | Rp384.903 lebih rendah |

Rentang mengikuti harga iklan yang diamati. Kolom terakhir memakai rata-rata prediksi dikurangi harga iklan. Jangan mengoreksi prediksi satu kamar dengan mengurangkan selisih kelompok. Potret Mamikos 12 November 2026 hanya mewakili iklan satu platform pada satu hari. Harga kesepakatan akhir tidak diketahui.

## Keputusan atas ide 8

Pertahankan v4. E0 di sini terbatas pada pemeriksaan bukti yang tersimpan. E1 sudah menjadi perilaku v4, dengan listrik tidak diketahui sebagai kategori tersendiri. Tahun bangunan tidak termasuk fitur v4.

Eksperimen v5 menunggu keputusan Q7B. Bila disetujui, ukur pemulihan listrik dengan menyembunyikan nilai yang diketahui pada validasi. E2 memerlukan informasi properti yang tersedia saat prediksi. E3 hanya boleh belajar dari fitur lipatan latih tanpa harga. Laporkan cakupan, akurasi dan galat regresi per segmen. Uji redundansi dan eliminasi fitur E4 di dalam CV serta bandingkan MLP E5 pada grup yang sama. Tentukan syarat pemilihan dari CV latih sebelum melihat hasil uji. Perubahan model aktif memerlukan keputusan tersendiri.

## Cara memeriksa

Dari `ml`, jalankan `python -m pipelines.price_prediction.refinement`. Pemeriksaan menggunakan `artifacts/price-eval.json`, `artifacts/price-model-meta.json` dan SHA-256 model v4. Seed pelatihan arsip 42. Pemeriksaan mencocokkan ringkasan, rerata lipatan dan agregat rentang harga tanpa memuat model, membaca data mentah, memeriksa ulang setiap baris atau melatih ulang. Lihat [riwayat pemilihan](../model/prediksi-harga.md).
