# Uji pembanding harga kamar

14 Desember 2026, Q7A tugas 1. [Kebutuhan](../../.kiro/specs/room-price-context/requirements.md).

Log di `F:\kost-scratch\goal-all\logs\`, awalan `price-1-`, ekstensi `.txt`. Pengujian menggunakan Windows, Node.js 24.16.0, Chromium, Python 3.12 dan emulator lokal `demo-kost-umik-susi`.

| Pemeriksaan | Hasil | Akhiran log |
| --- | --- | --- |
| Tipe dan lint | Lulus | `types`, `lint` |
| `npm test` | 2144 lulus | `unit` |
| Playwright `price-prediction.spec.ts` | 2 lulus | `build`, `prepare`, `focus` |
| `pytest` penuh | 911 lulus | `pytest` |
| `npm run test:all` | 2144 unit dan 852 emulator lulus | `all` |
| `npm run test:e2e` | 589 lulus | `e2e` |
| Uji emulator tersendiri | 852 lulus | `emulator` |
| Ekspor agregat dan uji Python terarah | 4 segmen, 8 uji lulus | `pipeline`, `target` |

- **R1.** Kasus Playwright 3 × 4 m, harga uji Rp950.000, non-AC tanpa kamar mandi dalam. Sewa bulanan di atas P75, Rp79.167 per m² di rentang tengah. Perbandingan tetap ketika mencentang AC, dokumen kamar dan profil identik. Layar 360 dan 1280 px.
- **R2.** Uji ekspor mencocokkan kuartil, segmen dan jumlah kedua sumber spec 7. Sampel 9 ditahan dan 10 diterima. Uji unit mencakup harga atau ukuran hilang, segmen ganda, rasio, wilayah berbeda dan kedua penanda simulasi. Playwright menguji gangguan layanan dan penyuntingan.
- **R3.** Gerbang panel tetap berlaku. Kartu tidak muncul di katalog dan detail publik. Tidak ada pembacaan CSV iklan, pelatihan, perubahan endpoint atau data produksi oleh fitur ini. Tanggal iklan mengikuti laporan spec 7. Pembaruan ke potret lain memerlukan peninjauan ulang tanggal sumber dan validasinya.
