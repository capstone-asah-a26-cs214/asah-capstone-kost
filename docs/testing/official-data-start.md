# Uji tanggal mulai data resmi

14 Desember 2026, Q6A, tugas 1. [Kebutuhan](../../.kiro/specs/official-data-start/requirements.md). Pengujian lokal menggunakan Windows, Node.js 24.16.0, Chromium dan emulator `demo-kost-umik-susi`. Semua tanggal uji berada dalam fixture atau emulator. Belum ada tanggal operasional yang disepakati dalam pekerjaan ini.

Log di `F:\kost-scratch\goal-all\logs\`, awalan `official-1c-`, ekstensi `.txt`.

| Pemeriksaan | Hasil | Akhiran log |
| --- | --- | --- |
| Tipe, lint, unit | Lulus, 2137 uji unit | `types`, `lint`, `unit` |
| Playwright terarah | 21 lulus | `build`, `prepare`, `focus` |
| `npm run test:all` | 2137 unit, 852 emulator lulus | `all` |
| `npm run test:e2e` | 589 lulus | `e2e` |

- **R1.** Vitest memeriksa hari pertama dua periode lengkap, tanggal kosong, tidak sah, mendatang, tahun kabisat dan tahun baru. `price-prediction.spec.ts` memeriksa pilihan awal kosong, pratinjau tanpa penulisan, penolakan tanggal mendatang, simpan dan kosongkan secara eksplisit.
- **R2.** Playwright menguji sesi dan gangguan layanan, deskripsi kolom, HP 360 dan desktop 1280 px. `business-indicators.spec.ts` dan `owner-insights.spec.ts` menguji regresi Indikator, CSV, demo dan cetak A4. Tidak ada perubahan `ml`.
- **Percobaan awal.** `official-1-unit.txt` gagal pada `quotes every exported UI label and message verbatim`. Kutipan galat tanggal dikembalikan di panduan. `official-1b-focus.txt` gagal pada `handles AUTH_DOWN and FIRESTORE_DOWN cleanly without leaking data or showing fake empty state (R4.3, R4.4)`. Pencarian alert juga menemukan pengumuman navigasi Next.js, sehingga uji kini memeriksa pesan di dalam konten utama.
