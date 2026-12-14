# Uji siklus pengisian ulang

14 Desember 2026, ide 4 tugas 1. [Kebutuhan](../../.kiro/specs/room-occupancy-cycles/requirements.md) dan [laporan luring](../analysis/room-occupancy-cycles.md).

Log di `F:\kost-scratch\goal-all\logs\`, awalan `cycles-1-`, ekstensi `.txt`. Pengujian menggunakan Windows, Node.js 24.16.0, Chromium, Python 3.12 dan emulator lokal `demo-kost-umik-susi`.

| Pemeriksaan | Hasil | Akhiran log |
| --- | --- | --- |
| Tipe dan lint | Lulus | `types`, `lint` |
| `npm test` | 2156 lulus | `unit` |
| Playwright `business-indicators.spec.ts` | 9 lulus | `build`, `prepare`, `focus` |
| `pytest` penuh | 938 lulus | `pytest` |
| `npm run test:all` | 2156 unit dan 853 emulator lulus | `all` |
| `npm run test:e2e` | 591 lulus | `e2e` |
| Simulasi dan uji Python terarah | 7.300 hari-kamar dan 80 laporan, 3 uji lulus | `pipeline`, `target` |

- R1 dan R2. Uji unit memeriksa batas WIB, tahun kabisat, tanggal kosong, belum lewat dan tidak sah, koreksi dalam sehari, jeda karena belum terkonfirmasi, tidak aktif atau draf, median, riwayat sebelum pembuatan kamar dan pengabaian simulasi. Median tertutup dan masa kosong berjalan dihitung terpisah.
- R3. Playwright memeriksa 307 tanpa sesi, pesan dan tautan muat ulang saat Firestore mati, layar 360 dan 1280 px, catatan area lain atau di luar periode dan perubahan cakupan saat awal resmi diisi di emulator. Tidak diperlukan layanan model, indeks atau field baru.
- R4. Uji silang 20 kamar menggunakan CSV contoh sebagai fixture pengujian. Jumlah siklus, hari, median, hari koreksi, laporan dan kategori berulang sama dengan keluaran pipeline untuk seluruh kode. Halaman tidak membaca fixture.
