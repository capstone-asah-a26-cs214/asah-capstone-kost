# Uji prioritas promosi di Bagikan

Pada 13–14 Desember 2026, pengujian lokal memakai Windows, Node.js 24.16.0, Vitest, emulator Firebase proyek `demo-kost-umik-susi` dan Playwright Chromium. Semua kamar dan laporan uji adalah contoh buatan. Tidak ada pesan keluar atau akses produksi.

## Hasil per tugas

Log ada di `F:\kost-scratch\q1a-20261213\`. Tambahkan akhiran `-all.txt` untuk `npm run test:all` dan `-e2e.txt` untuk `npm run test:e2e`. Untuk tugas yang menyentuh web, pemeriksaan tipe dan lint juga lulus dengan akhiran `-types.txt` dan `-lint.txt`.

| Tugas | Unit lulus | Emulator lulus | E2E lulus | Awalan log |
| --- | ---: | ---: | ---: | --- |
| 1. Kelengkapan dan awal kosong | 2040 | 848 | 579 | `bagikan-1` |
| 2. Pengelompokan | 2045 | 848 | 579 | `bagikan-2` |
| 3. Tampilan | 2052 | 848 | 579 | `bagikan-3c` |
| 4. Pembaca server dan alur lengkap | 2060 | 849 | 582 | `bagikan-4` |
| 5. Panduan dan bukti uji | 2060 | 849 | 582 | `bagikan-5` |

**Percobaan sebelumnya.** Pada tugas 3, `bagikan-3-types.txt` mencatat TS1501 di ekspresi reguler tes. Sintaks disesuaikan dengan ES2017. Di `bagikan-3b-all.txt`, tiga kasus `room-promotion-view.test.ts` gagal karena membandingkan `&amp;` pada HTML dengan `&` pada teks. Kasusnya adalah `puts ordered groups with reasons and room links before the unmodified copy field` dan `doesn't claim readiness without maintenance` untuk `history failure false` dan `true`. Setelah tes membaca isi bidang dengan benar, semuanya lulus. Pada tugas 4 perintah Playwright di luar npm tidak mengenali `test` (`bagikan-4-focus.txt`). Menjalankan CLI dari paket proyek menghasilkan tiga uji terarah lulus (`bagikan-4b-focus.txt`).

## Cakupan dan batas

| Kriteria | Bukti otomatis di `web/` |
| --- | --- |
| R1 | `tests/room-promotion-priority.test.ts`, `tests/emulator/promotion-priority.test.ts` dan `e2e/room-promotion.spec.ts` memeriksa ketersediaan, verifikasi, simulasi, kamar nonaktif dan keadaan kosong. |
| R2 | `tests/room-completeness.test.ts`, `tests/business-indicators.test.ts`, `tests/room-promotion-priority.test.ts` dan `tests/room-promotion-view.test.ts` menguji gabungan laporan dan kekurangan, batas WIB, pengaktifan ulang, urutan, jumlah dan tautan. Emulator memeriksa laporan selesai dan kamar yang kemudian terisi. |
| R3.1–R3.2 | `tests/promotion-priority-reads.test.ts` mengganti pembaca perawatan dan riwayat satu per satu dan bersamaan. Uji tampilan memeriksa pesan dan tautan muat ulang. Emulator tidak memutus koneksi per koleksi. |
| R3.3–R3.7 | `e2e/room-promotion.spec.ts` memeriksa akses tanpa izin, Auth dan Firestore mati, operasi tanpa ML, fokus, tinggi sasaran sentuh, kode 20 karakter, dan lebar 360 serta 1280 px. Clipboard dan Web Share API tiruan menerima teks persis dari bidang baca-saja. Catatan internal tidak muncul di HTML. |

**Uji langsung dengan pengelola belum dijalankan.** Saat uji, minta pengelola menunjukkan satu kamar yang perlu diperiksa dan memilih kamar siap yang ingin dibagikan lebih dulu beserta alasannya. Lama kosong mengacu pada status yang tercatat. Pengujian ini tidak mengukur minat atau pergantian penghuni.
