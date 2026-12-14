# Uji laboratorium A/B promosi (Q5A)

14 Desember 2026, tugas 1. [Laporan simulasi](../analysis/promotion-experiment-lab.md) dan [kebutuhan](../../.kiro/specs/promotion-experiment-lab/requirements.md).

Log di `F:\kost-scratch\goal-all\logs\`, awalan `ab-1b-`, ekstensi `.txt`. Pengujian menggunakan Windows, Node.js 24.16.0, Chromium, Python 3.12 dan emulator lokal `demo-kost-umik-susi`.

| Pemeriksaan | Hasil | Akhiran log |
| --- | --- | --- |
| Tipe dan lint | Lulus | `types`, `lint` |
| `npm test` | 2131 lulus | `unit` |
| Playwright `room-promotion.spec.ts` | 11 lulus | `build`, `prepare`, `focus` |
| `pytest` penuh | 892 lulus | `pytest` |
| `npm run test:all` | 2131 unit dan 852 emulator lulus | `all` |
| `npm run test:e2e` | 588 lulus | `e2e` |

## Pemeriksaan analisis

- **R1.** Jalankan `python -m pipelines.promotion_experiment` dari `ml/`. Log pertama `ab-1-pipeline.txt`, kemudian `ab-1b-pipeline.txt` setelah menampilkan proporsi dan selisih dengan tiga desimal. Kebutuhan 686 per varian, pelaksanaan 800 per varian per skenario.
- **R2.** Lima uji terarah lulus (`ab-1b-target.txt`). `ml/tests/test_promotion_experiment.py` membandingkan dengan fungsi distribusi normal SciPy 1.18.1 yang sudah terpasang. Diperiksa pula pembalikan varian, proporsi identik, penyebut nol, kelompok kosong, data tidak lengkap, parameter keliru, duplikasi dan label hilang.
- **R3.** Dua pengulangan di direktori sementara menghasilkan empat berkas identik dan sama dengan keluaran yang dicatat. Pembacaan ulang CSV memeriksa ID, penanda dan jumlah klik tiap varian. Kegagalan tulis diuji. Sintaks sel notebook diperiksa dan pipeline dieksekusi lewat CLI. Tidak ada eksperimen langsung atau pengukuran pemahaman pemilik.
