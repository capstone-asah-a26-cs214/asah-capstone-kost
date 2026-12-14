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

## Revisi 14 Desember 2026, tugas 6 (R4)

Semua log berikut ada di `F:\kost-scratch\goal-all\logs\` dengan awalan `demo-owner-6-` dan ekstensi `.txt`.

| Pengujian | Hasil dan akhiran log |
| --- | --- |
| Pembangkit dan reproduksi | `pipeline` menghasilkan satu contoh. `pytest` lulus 886 uji termasuk reproduksi dan kesetaraan berkas. |
| Tipe, lint, unit | `types` dan `lint` lulus. `unit` lulus 2129 uji termasuk JSON tidak valid, bidang asing, label salah dan hitungan di luar batas. |
| Playwright terarah | `build`, `prepare`, `focus` lulus, 11 uji di `owner-insights.spec.ts`. |
| Run penuh | `all` lulus 2129 unit dan 852 emulator. `e2e` lulus 587 uji. |
| Cetak | `pdf` mencatat satu A4 tegak. Render memperlihatkan label Data simulasi dan tiga tindakan lengkap untuk November contoh. |

Dengan sesi admin dan tanggal resmi kosong, demo hanya memuat contoh berlabel. Uji memeriksa profil tetap sama, bulan tetap terpilih saat kembali, lebar 360 dan 1280 px, Firestore mati, Auth mati, sesi palsu dan non-admin serta parameter ganda atau keliru. Mode biasa tetap tanpa saran jika tanggal belum diisi. Untuk presentasi, bangun `web` dari checkout lengkap sesudah menyiapkan data. Build dengan konteks Docker `web/` saja tidak menyertakan berkas simulasi sehingga tautan tidak muncul. Tidak ada pengujian printer fisik atau perubahan produksi.
