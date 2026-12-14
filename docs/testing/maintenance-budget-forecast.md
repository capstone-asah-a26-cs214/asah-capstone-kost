# Uji proyeksi biaya dan jadwal (Q4A)

14 Desember 2026, tugas 1. [Kebutuhan](../../.kiro/specs/maintenance-budget-forecast/requirements.md) dan [laporan simulasi](../analysis/maintenance-budget-forecast.md).

Log di `F:\kost-scratch\goal-all\logs\`, awalan `budget-1b-`, ekstensi `.txt`. Pengujian menggunakan Windows, Node.js 24.16.0, Chromium, Python 3.12 dan emulator lokal `demo-kost-umik-susi`.

| Pemeriksaan | Hasil | Akhiran log |
| --- | --- | --- |
| Tipe dan lint | Lulus | `types`, `lint` |
| `npm test` | 2131 lulus | `unit` |
| Playwright `maintenance-log.spec.ts` | 5 lulus | `build`, `prepare`, `focus` |
| `pytest` penuh | 903 lulus | `pytest` |
| `npm run test:all` | 2131 unit dan 852 emulator lulus | `all` |
| `npm run test:e2e` | 588 lulus | `e2e` |

## Pemeriksaan analisis

- **R1.** Dari `ml/`, jalankan `python -m pipelines.maintenance_budget`. Setelah percobaan `budget-1-pipeline.txt`, hari servis diseragamkan per aset sesuai rancangan. Seluruh bukti memakai pengulangan `budget-1b-pipeline.txt`. Enam uji terarah lulus (`budget-1b-target.txt`). Rekap 36 bulan cocok dengan 240 kejadian, termasuk porsi pekerjaan terjadwal. Input kosong, ganda, tak berlabel dan nilai tak sah ditolak.
- **R2.** Pemeriksaan tenggat mencakup tahun kabisat, jadwal yang lewat dan dua interval alternatif untuk empat aset AC. Ketiga metode diuji pada 12 bulan yang sama. Perubahan mulai bulan ke-29 tidak mengubah prediksi sampai bulan ke-29. Uji memeriksa MAE, RMSE, WAPE, jumlah aktual nol dan penahanan skor pada riwayat pendek.
- **R3.** Dua putaran dalam direktori sementara menghasilkan enam berkas identik dan cocok dengan keluaran tersimpan. Kegagalan tulis diuji. Tidak ada perubahan catatan perawatan usaha, transaksi atau pengiriman pengingat. Tidak ada validasi biaya lapangan atau jadwal teknisi.
