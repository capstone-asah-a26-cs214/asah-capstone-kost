# Design — maintenance-budget-forecast

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Kebutuhan](requirements.md) · [Tugas](tasks.md)

## R1 — Pembentukan data

Dari `ml/`, jalankan `python -m pipelines.maintenance_budget`. Gunakan seed 42. **[asumsi]** Desember 2023 hingga November 2026. Setiap aset mendapat jadwal berulang dan hari yang tetap. Empat aset AC memakai contoh tiga atau enam bulan, lainnya enam bulan. Tambahkan perbaikan acak hingga 240 kejadian dengan peluang dan rentang biaya berbeda per kategori. Catat pengeluaran pada bulan penyelesaian. Simpan CSV aset, kejadian, rekap, jadwal dan JSON di `data/simulated/maintenance-budget-forecast/`.

Validasi sebelum menjumlahkan. Sertakan bulan tanpa kegiatan dengan nol bila periode observasi diketahui lengkap. Urutkan biaya dari terbesar, hitung persentase dan akumulasi. Jadwal berasal dari tanggal servis terakhir dan interval aset. Perbandingan dua skenario AC menghitung tanggal berikut dan kebutuhan pemeriksaan enam bulan ke depan termasuk pekerjaan yang sudah lewat jatuh tempo.

## R2 — Validasi waktu

**[asumsi]** Minimal 24 bulan latih dan satu bulan uji. Gunakan jendela yang semakin panjang. Prediksi satu bulan berdasarkan nilai terakhir, rata-rata tiga bulan, atau regresi Ridge (α 1) dengan lag 1, 2, 3 dan 12 bulan. Bakukan hanya data latih pada setiap titik. Batasi estimasi pada nol di sisi bawah. Catat seluruh titik uji dan hasil bulan berikutnya. Utamakan MAE terkecil, gunakan RMSE jika seri. WAPE membagi total galat absolut dengan jumlah aktual. Laporkan skor sebagai perbandingan historis untuk simulasi, tanpa janji ketepatan setelah pemilihan.

## R3 — Pengujian

Laporan [analisis](../../../docs/analysis/maintenance-budget-forecast.md) dan JSON menyertakan batas pemakaian. Uji jumlah baris, rekonsiliasi, bulan tidak lengkap, input rusak, kalender tahun baru, pembagi nol, riwayat pendek, pengaruh perubahan masa depan terhadap prediksi terdahulu dan reproduksi. Tidak ada perubahan panel, `maintenanceLogs`, endpoint atau layanan.
