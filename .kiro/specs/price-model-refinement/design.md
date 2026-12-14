# Design — price-model-refinement

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Kebutuhan](requirements.md) · [Tugas](tasks.md)

## Pemakaian

- Dari `ml`, jalankan `python -m pipelines.price_prediction.refinement`. Tulis ulang [ringkasan internal](../../../docs/analysis/price-model-refinement.md) secara deterministik. Tidak ada parameter pengguna atau akses web. Seed historis 42, tanpa pengacakan baru. Tautkan dari [catatan model](../../../docs/model/prediksi-harga.md).
- **[asumsi]** Gunakan dua JSON agregat v4 yang sudah dilacak dan periksa SHA-256 berkas model terhadap versi lokal yang disetujui. Baca hanya byte untuk hash. Gunakan identitas data, populasi, pernyataan anti-kebocoran dan pilihan model yang tercatat. Jelaskan bahwa pemeriksaan ini tidak mengulang pelatihan atau membuktikan pemisahan per baris.
- **[asumsi]** Gunakan kecamatan Rungkut dari kelompok dengan dukungan minimal 20 pada evaluasi lama dan empat rentang tetap dari pipeline lama. Cocokkan total dengan jumlah baris uji. Periksa ulang rerata lipatan serta MAE, MAPE dan RMSE gabungan dari jumlah dan galat tiap rentang, dengan toleransi pembulatan arsip. Bias adalah rata-rata prediksi dikurangi harga iklan. Hindari anggapan bahwa MAE merupakan rentang kepastian satu prediksi.
- Tampilkan hanya angka tervalidasi dan teks tetap. Selesaikan pemeriksaan sebelum menulis. Bila gagal, pertahankan laporan lama dan kembalikan kode keluar gagal. Tanpa perubahan data sumber, sesi, harga, layanan, skema, paket atau konfigurasi.

## Bukti dan pengujian

Cocokkan hasil dengan artefak, uji ulang keluaran identik, data kosong, hash berbeda, angka tidak hingga, dukungan kecil, kebocoran, pemilihan berdasarkan uji dan selisih agregat. Buat kasus rusak di direktori sementara. Pastikan harga resmi dan kontrak tetap. Uji regresi panel melalui Playwright. Pelatihan v5, perubahan sumber atau promosi model menunggu keputusan terpisah.
