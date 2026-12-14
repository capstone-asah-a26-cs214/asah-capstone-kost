# Uji bahan pertimbangan pemilik

Pengujian lokal pada 14 Desember 2026 memakai Windows, Node.js 24.16.0, Vitest, emulator Firebase proyek `demo-kost-umik-susi` dan Playwright Chromium. Data pengujian dibuat untuk memeriksa aturan. Tanggal mulai data resmi di produksi tidak diubah.

## Hasil per tugas

Lokasi log berada di `F:\kost-scratch\q1a-20261213\`. Tiap awalan memiliki `-all.txt` untuk `npm run test:all` dan `-e2e.txt` untuk `npm run test:e2e`. Pemeriksaan tipe dan lint juga lulus untuk perubahan web, masing-masing dengan akhiran `-types.txt` dan `-lint.txt`.

| Tugas | Unit lulus | Emulator lulus | E2E lulus | Awalan log |
| --- | ---: | ---: | ---: | --- |
| 1. Periode resmi | 2072 | 849 | 582 | `ringkasan-1` |
| 2. Bukti dan tindakan | 2079 | 849 | 582 | `ringkasan-2` |
| 3. Integrasi rekap bulanan | 2081 | 850 | 582 | `ringkasan-3b` |
| 4. Layar dan cetak | 2081 | 850 | 584 | `ringkasan-4b` |
| 5. Panduan dan bukti uji | 2081 | 850 | 584 | `ringkasan-5b` |

Tugas 5 sempat terhenti saat proses Vitest menjalankan `web/tests/photos.test.ts` (kode keluar 3221226505 atau `0xC0000409`, `ringkasan-5-all.txt`). Tidak ada nama kasus gagal di log. Kedua rangkaian lulus pada pengulangan tanpa perubahan kode.

Pada tugas 3, pemeriksaan tipe pertama menemukan `answerPath` belum terisi pada data uji (`ringkasan-3-types.txt`). Pada tugas 4, uji `owner actions use official evidence and fit a dense mixed month on one A4 without ML` menghasilkan dua halaman (`ringkasan-4-focus.txt`). Total pertanyaan dan perawatan kini sejajar dengan judul saat dicetak. Uji terarah ulang lulus (`ringkasan-4b-focus.txt`).

## Bukti dan keterbatasan

- **R1.** `web/tests/owner-action-brief.test.ts` menguji hari WIB, bulan berjalan dan lampau, masukan tidak sah, tanggal resmi kosong atau sesudah acuan, masa uji coba dan bulan campuran. `web/tests/owner-insights.test.ts` membandingkan rekap lama dengan tanggal resmi berbeda.
- **R2.** Uji unit memeriksa urutan, jumlah, batas tiga tindakan, aturan cadangan, kejadian setelah acuan, simulasi, hitungan ID unik dan hasil berulang. `web/tests/emulator/owner-insights.test.ts` memadukan pembaca lama untuk status lampau, dua kueri perawatan, lokasi bersama, penyelesaian setelah acuan dan metadata jawaban tepat di batas hari. Halaman tetap membaca tujuh sumber yang sama.
- **R3.** `web/e2e/owner-insights.spec.ts` memeriksa akses, Auth dan Firestore gagal, pemilihan bulan, operasi tanpa ML, lebar 360 dan 1280 px, serta hasil cetak. Uji `web/e2e/maintenance-log.spec.ts` ikut lulus.
- **PDF.** Playwright memeriksa warna cetak, lebar, ukuran huruf minimal 12 piksel CSS, jumlah halaman serta ukuran kertas. Poppler mengonfirmasi tiga PDF masing-masing satu halaman A4 tegak (594,96 × 841,92 poin, `ringkasan-4b-pdf.txt`). Hasil render diperiksa untuk bulan campuran padat, resmi kosong dan uji coba. Lembar padat memuat tiga tindakan, tiga kamar, empat sumber, sepuluh jenis jawaban dan satu kategori tanpa jenis, serta tujuh kategori perawatan sampai baris terakhir.
- **Batas riwayat.** Laporan yang dibuka kembali dapat kehilangan tanggal penyelesaian lama. Dasar saran terbatas pada laporan yang masuk dalam rentang resmi dan belum tercatat selesai pada tanggal acuan menurut data yang tersisa. Klik tanpa atribusi tidak masuk angka empat sumber.

**Uji pemahaman langsung oleh pemilik belum dijalankan.** Saat tersedia, minta pemilik menyebut tindakan beserta alasannya dari lembar yang dibaca. Hasil cetak fisik pada printer pengelola juga belum diuji.
