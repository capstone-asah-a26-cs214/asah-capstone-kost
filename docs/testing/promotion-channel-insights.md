# Uji perbandingan saluran promosi di Indikator

Pada 14 Desember 2026, pengujian lokal memakai Windows, Node.js 24.16.0, Vitest, emulator Firebase proyek `demo-kost-umik-susi` dan Playwright Chromium. Semua data uji dibuat untuk pengujian. Tidak ada akses ke produksi atau perubahan tanggal resmi usaha.

## Hasil per tugas

Log ada di `F:\kost-scratch\q1a-20261213\`. Tambahkan akhiran `-all.txt` untuk `npm run test:all` dan `-e2e.txt` untuk `npm run test:e2e`. Pemeriksaan tipe dan lint lulus untuk tugas 1–5 yang mengubah web, dengan akhiran `-types.txt` dan `-lint.txt`.

| Tugas | Unit lulus | Emulator lulus | E2E lulus | Awalan log |
| --- | ---: | ---: | ---: | --- |
| 1. Periode resmi | 2092 | 850 | 584 | `indikator-1` |
| 2. Angka dan saran per sumber | 2096 | 850 | 584 | `indikator-2` |
| 3. Pembaca tanggal | 2096 | 852 | 584 | `indikator-3` |
| 4. Tampilan | 2101 | 852 | 584 | `indikator-4` |
| 5. Integrasi halaman | 2113 | 852 | 586 | `indikator-5` |
| 6. Panduan dan bukti uji | 2113 | 852 | 586 | `indikator-6b` |

Pada percobaan pertama tugas 6, 2113 uji unit lulus. Vitest berhenti saat menjalankan `web/tests/emulator/photo-upload-checks.test.ts` dengan kode keluar 3221226505 (`0xC0000409`). Log `indikator-6-all.txt` mencatat 838 dari 852 uji emulator lulus tanpa nama kasus individual yang gagal. E2E belum berjalan pada percobaan itu. Pada pengulangan tanpa perubahan kode, kedua rangkaian lulus penuh. Penyebab berhentinya proses belum diketahui.

## Cakupan dan hasil pengamatan

- **R1.** `web/tests/promotion-channel-insights.test.ts` memeriksa tanggal kosong, keliru dan masa depan, batas 55 dan 56 hari, tengah malam WIB, tahun baru dan 29 Februari. Untuk 1 Maret 2027, rentang uji adalah 4–31 Januari dan 1–28 Februari. Hari ini hanya masuk rekap 30 hari.
- **R2.** Uji yang sama memeriksa keempat sumber, tanggal berulang, nilai rusak, klik lama tanpa sumber, selisih bertanda serta aturan saran. `web/tests/promotion-channel-view.test.ts` memeriksa keterangan rasio, tanggal, angka nol, data kosong, tautan dan pesan kesalahan.
- **R1 dan R3.4.** `web/tests/emulator/promotion-channel-insights.test.ts` memastikan dua panggilan tambahan `getAll` masing-masing membaca 27 tanggal, satu untuk kunjungan dan satu untuk klik. Rentang itu tidak bertumpang tindih dengan 30 tanggal yang sudah dibaca. Rekap lama, Paling banyak ditanyakan dan CSV tetap sama.
- **R3.2–R3.3.** Dalam 12 uji terarah di `web/tests/indicator-traffic.test.ts` (`indikator-5-unit.txt`), pembaca pengganti memeriksa bahwa hari tambahan dilewati ketika tanggal belum memenuhi syarat. Kegagalan profil atau salah satu bacaan tambahan hanya menghentikan perbandingan dan menyisakan tautan Muat ulang dengan saringan sah. Kegagalan pembaca utama tetap diteruskan ke halaman.
- **R1–R3.** `web/e2e/business-indicators.spec.ts` memeriksa akses tanpa izin, Auth dan Firestore gagal, saringan sah dan keliru, unduhan CSV serta operasi tanpa ML. Dua uji terarah (`indikator-5-focus.txt`) memeriksa profil kosong, 55 hari, 56 hari, aktivitas kosong dan berisi, fokus, sasaran sentuh dan lebar tabel pada 360 dan 1280 piksel. Tangkapan layar kedua ukuran juga diperiksa. Kartu Teks bagikan menampilkan perubahan dari 5 ke 2 kunjungan dan dari 0 ke 3 klik, dengan rasio terbaru 150%. Kartu Langsung tetap menampilkan 2 klik saat kunjungan nol dan menandai rasio dengan —.

## Batas pengukuran

Kedua periode mengukur waktu kalender resmi. Hari dengan catatan menghitung sekali setiap tanggal yang memiliki kunjungan atau klik untuk sumber itu. Hari tanpa catatan bisa terjadi karena sepi atau pencatatan yang tidak lengkap. Kunjungan memerlukan JavaScript, klik bisa berulang dan sumber Teks bagikan tidak memisahkan grup atau aplikasi. Klik lama tanpa sumber tidak dialihkan ke Langsung. Perubahan jumlah tidak membuktikan penyebab, jumlah orang, paparan atau penyewaan.

**Uji langsung dengan pengelola belum dijalankan.** Saat uji, minta pengelola membaca satu selisih kunjungan dan satu selisih klik, menjelaskan rasio di atas 100% serta memilih satu langkah pemeriksaan sesuai keadaan saluran tersebut.

## Revisi 14 Desember 2026, tugas 7 (R4)

Log di `F:\kost-scratch\goal-all\logs\`, awalan `demo-channel-7-`, ekstensi `.txt`.

| Pemeriksaan | Hasil dan akhiran log |
| --- | --- |
| Pembangkit dan reproduksi | `pipeline` menulis 56 tanggal. `pytest` lulus 887 uji termasuk konsistensi sumber dan label. |
| Tipe, lint dan unit | `types`, `lint` lulus. `unit` 2131 lulus termasuk pemeriksaan tanggal hilang, urutan salah, sumber asing dan penanda simulasi. |
| Terarah | `build`, `prepare`, `focus` lulus, 8 uji Playwright di `business-indicators.spec.ts`. |
| Run penuh | `all` 2131 unit, 852 emulator dan `e2e` 588 lulus. |
| Cetak | `pdf` satu A4 tegak. Render memperlihatkan label Data simulasi, dua periode, empat kartu dan penjelasan lengkap. |

Skenario **Data simulasi** mencatat 75 lalu 83 kunjungan dan 19 lalu 0 klik untuk Teks bagikan. Nilainya sama di berkas, layar dan cetakan. Uji memeriksa ketiadaan profil serta 55 hari resmi, saringan kembali, akses tanpa izin, Auth dan Firestore mati, ketiadaan CSV serta rekap usaha di demo. Setelah 56 hari, halaman biasa hanya menawarkan perbandingan usaha. Pengujian mencakup lebar 360 dan 1280 px. Build dengan konteks `web/` saja tidak memuat contoh. Cetak fisik dan uji bersama pengelola belum dijalankan.
