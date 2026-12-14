# Uji ringkasan galat harga v4

14 Desember 2026, ide 8 dalam pilihan Q7A. [Kebutuhan](../../.kiro/specs/price-model-refinement/requirements.md), [laporan untuk pemilik](../analysis/price-model-refinement.md) dan [riwayat model](../model/prediksi-harga.md).

Log di `F:\kost-scratch\goal-all\logs\`, awalan `refine-1-`, ekstensi `.txt`. Pengujian menggunakan Windows, Node.js 24.16.0, Chromium, Python 3.12 dan emulator lokal `demo-kost-umik-susi`.

| Pemeriksaan | Hasil | Akhiran log |
| --- | --- | --- |
| Tipe dan lint | Lulus | `types`, `lint` |
| `npm test` | 2165 lulus | `unit` |
| Playwright `price-prediction.spec.ts` | 2 lulus | `build`, `prepare`, `focus` |
| `pytest` penuh | 986 lulus | `pytest` |
| `npm run test:all` | 2165 unit dan 853 emulator lulus | `all` |
| `npm run test:e2e` | 593 lulus | `e2e` |
| Ringkasan v4 dan uji Python terarah | Laporan dihasilkan, 20 uji lulus | `pipeline`, `target` |

- R1. Dari `ml` jalankan `python -m pipelines.price_prediction.refinement`. Rerata lima lipatan cocok dengan arsip. Jumlah empat kelompok harga sama dengan 1.839 baris uji. MAE dan MAPE dibobot dengan jumlah pengamatan. Untuk RMSE, bobot diterapkan pada kuadrat galat sebelum akar diambil. Semua cocok dalam ketelitian pembulatan arsip. Dari 156 iklan uji di Rungkut diperoleh MAE Rp152.535 per bulan. Skor ini berasal dari arsip v4. Tidak ada pelatihan baru.
- R2. Dua pembuatan laporan dari salinan artefak menghasilkan byte identik dengan masukan tetap sama. Uji memblokir pemuatan objek model dan koneksi jaringan. Skenario berkas hilang, kosong, rusak, model berbeda, data tidak cocok, pemakaian uji untuk seleksi, tumpang tindih, angka tidak hingga, kekurangan dukungan atau agregat keliru menolak pembuatan tanpa menimpa laporan sebelumnya.
- Hash SHA-256 model v4 yang diperiksa adalah `5042468c97eba62e8d23a23ab0e95ec4e6ad8fcfab38d08b18b3314ef75e5b30`. Pemeriksaan menguji konsistensi bukti agregat. Tidak ada akses ke iklan mentah atau verifikasi baru atas baris individu. Model, tarif, endpoint dan berkas artefak tetap. Tugas ini tidak mengubah server web maupun uji emulator. Regresi emulator termasuk dalam `test:all`.
