# Requirements — maintenance-log

> **Status:** disetujui pemilik repo sekaligus (`requirements.md`, `design.md`, dan `tasks.md`), 8 Desember 2026 (`docs/keputusan.md`).
>
> **Konteks bisnis:** pemilik repo memutuskan fitur "pelacakan keluhan" (`CLAUDE.md` bagian 6) dalam bentuk catatan perawatan kamar yang hanya diisi pengelola. Saat ini kerusakan kamar (listrik, air, kamar mandi, perabot, kunci, internet) tidak tercatat di satu tempat, sehingga pengelola tidak tahu perbaikan mana yang belum selesai dan pemilik tidak tahu berapa lama perbaikan biasanya berlangsung.
>
> **Persetujuan perubahan bentuk data Firestore (8 Desember 2026):** HANYA menambah koleksi baru `maintenanceLogs`. Koleksi dan field lain tidak diubah, tanpa migrasi data lama, tanpa composite index, dan security rules tetap menolak semua akses klien.
>
> **Di luar cakupan:** formulir untuk penghuni atau calon penghuni; tampilan di halaman publik; pemakaian oleh chatbot atau `kost-ml`; nama, kontak, atau data lain penghuni; biaya perbaikan, pembayaran, atau pembukuan; foto kerusakan; penghapusan catatan; TTL; notifikasi.

## Requirement 1 — Menambah catatan perawatan

**User story:** Sebagai pengelola, saya ingin mencatat kerusakan atau perawatan kamar dari HP, supaya tidak ada perbaikan yang terlupa.

### Acceptance Criteria

- **R1.1** WHEN pengelola dengan sesi sah dan claim admin mengirim formulir tambah di `/pengelola/perawatan`, THE SYSTEM SHALL menyimpan satu dokumen baru di koleksi `maintenanceLogs` berisi lokasi, kategori, keterangan, tanggal lapor, status `reported` ("Dilaporkan"), tanggal selesai kosong, serta waktu dibuat dan diperbarui (waktu server).
- **R1.2** THE SYSTEM SHALL menerima lokasi berupa kode kamar yang tercatat di koleksi `rooms` (aktif maupun tidak aktif) atau "Area bersama".
- **R1.3** THE SYSTEM SHALL menerima kategori hanya dari daftar tertutup: Listrik, Air, Kamar mandi, Perabot, Pintu/kunci, Internet, Lainnya.
- **R1.4** THE SYSTEM SHALL menerima keterangan singkat 1 sampai 200 karakter setelah spasi di awal dan akhir dibuang.
- **R1.5** THE SYSTEM SHALL menerima tanggal lapor berformat tanggal yang sah dan tidak lebih lambat dari hari ini (WIB); formulir mengisinya dengan hari ini sebagai bawaan.
- **R1.6** THE SYSTEM SHALL memvalidasi formulir dan server dengan skema Zod yang sama.
- **R1.7** THE SYSTEM SHALL tidak menyediakan isian nama penghuni, kontak penghuni, atau biaya, dan tidak menyimpan field itu.

## Requirement 2 — Menolak data yang salah atau data pribadi

### Acceptance Criteria

- **R2.1** IF keterangan memuat pola nomor telepon (deret 9 digit atau lebih, boleh dipisah spasi, titik, atau strip, termasuk awalan `+62`) atau alamat email, THEN THE SYSTEM SHALL menolak penyimpanan dengan pesan yang menjelaskan bahwa nomor telepon dan email tidak boleh ditulis di catatan perawatan.
- **R2.2** THE SYSTEM SHALL menampilkan teks bantuan di bawah isian keterangan yang mengingatkan agar tidak menulis nama, nomor telepon, atau data pribadi penghuni.
- **R2.3** IF lokasi kosong, bukan "Area bersama", atau kode kamar yang tidak tercatat, THEN THE SYSTEM SHALL menolak penyimpanan dengan pesan yang menjelaskan apa yang harus diperbaiki.
- **R2.4** IF kategori kosong atau di luar daftar, keterangan kosong atau lebih dari 200 karakter, atau tanggal lapor tidak sah atau lebih lambat dari hari ini, THEN THE SYSTEM SHALL menolak penyimpanan dengan pesan per isian.
- **R2.5** IF Firestore tidak terjangkau saat menyimpan, THEN THE SYSTEM SHALL menampilkan pesan gagal tanpa mengosongkan formulir.

## Requirement 3 — Mengubah status

**User story:** Sebagai pengelola, saya ingin menandai perbaikan sedang dikerjakan atau selesai, supaya daftar yang belum selesai selalu benar.

### Acceptance Criteria

- **R3.1** WHEN pengelola mengubah status sebuah catatan menjadi "Dilaporkan", "Dikerjakan", atau "Selesai", THE SYSTEM SHALL menyimpan status baru dan waktu diperbarui dalam satu transaksi.
- **R3.2** WHEN status diubah menjadi "Selesai", THE SYSTEM SHALL menyimpan tanggal selesai (bawaan hari ini, WIB) yang tidak lebih awal dari tanggal lapor dan tidak lebih lambat dari hari ini.
- **R3.3** IF tanggal selesai lebih awal dari tanggal lapor, tidak sah, atau lebih lambat dari hari ini, THEN THE SYSTEM SHALL menolak perubahan dengan pesan yang menjelaskan.
- **R3.4** WHEN status diubah dari "Selesai" ke status lain, THE SYSTEM SHALL mengosongkan tanggal selesai. **[turunan]**
- **R3.5** IF catatan yang diubah tidak ditemukan, THEN THE SYSTEM SHALL menolak dengan pesan "Catatan perawatan tidak ditemukan."
- **R3.6** THE SYSTEM SHALL tidak mengubah lokasi, kategori, keterangan, atau tanggal lapor saat mengubah status.

## Requirement 4 — Halaman catatan perawatan

### Acceptance Criteria

- **R4.1** WHEN pengelola dengan sesi sah dan claim admin membuka `/pengelola/perawatan`, THE SYSTEM SHALL merender halaman di server tanpa cache dan menampilkan catatan terbaru di atas (urut tanggal lapor, lalu waktu dibuat), paling banyak 500 catatan, dengan lokasi, kategori, keterangan, status, tanggal lapor, dan tanggal selesai.
- **R4.2** THE SYSTEM SHALL menyediakan saringan per status (`?status=`: semua, belum selesai, dilaporkan, dikerjakan, selesai) dan per lokasi (`?lokasi=`: semua, area bersama, atau kode kamar) lewat formulir GET.
- **R4.3** IF nilai saringan tidak dikenal, THEN THE SYSTEM SHALL memakai "semua" untuk saringan itu dan menampilkan keterangan bahwa saringan yang diminta tidak bisa dipakai, tanpa error 500.
- **R4.4** IF belum ada catatan, atau tidak ada catatan yang cocok dengan saringan, THEN THE SYSTEM SHALL menampilkan kalimat kosong yang jelas.
- **R4.5** WHILE data sedang dimuat, THE SYSTEM SHALL menampilkan status memuat; IF Firestore tidak terjangkau, THEN THE SYSTEM SHALL menampilkan pesan gagal dengan tautan muat ulang.
- **R4.6** THE SYSTEM SHALL menampilkan halaman tanpa geser samping pada lebar 360 px dan 1280 px, dengan target sentuh paling kecil 44 px.
- **R4.7** THE SYSTEM SHALL menyediakan tautan "Perawatan" di kepala panel dan dashboard, tanpa prefetch.

## Requirement 5 — Akses

### Acceptance Criteria

- **R5.1** IF `/pengelola/perawatan` diminta tanpa cookie sesi, dengan cookie palsu, atau oleh akun tanpa claim admin, THEN THE SYSTEM SHALL mengalihkan ke `/pengelola/masuk` tanpa data perawatan; IF Firebase Authentication tidak terjangkau, THEN THE SYSTEM SHALL menampilkan layar "Sesi belum bisa diperiksa".
- **R5.2** THE SYSTEM SHALL membungkus setiap aksi baru dengan `adminAction()`, dan uji yang memanggil setiap aksi panel tanpa sesi sah SHALL mencakup aksi baru itu.
- **R5.3** THE SYSTEM SHALL menjaga `firestore.rules` menolak semua baca dan tulis klien pada `maintenanceLogs` (dibuktikan uji emulator).

## Requirement 6 — Kartu dashboard

### Acceptance Criteria

- **R6.1** WHEN pengelola membuka dashboard `/pengelola`, THE SYSTEM SHALL menampilkan kartu "Perawatan belum selesai" berisi jumlah catatan berstatus "Dilaporkan" atau "Dikerjakan" dan paling banyak tiga catatan terlama (lokasi, kategori, lama dalam hari sejak tanggal lapor), dengan tautan ke `/pengelola/perawatan?status=belum-selesai`.
- **R6.2** IF tidak ada catatan yang belum selesai, THEN THE SYSTEM SHALL menampilkan kalimat bahwa semua perawatan sudah selesai atau belum ada catatan.
- **R6.3** IF pembacaan `maintenanceLogs` gagal, THEN THE SYSTEM SHALL menampilkan pesan gagal di kartu itu saja, sementara bagian dashboard lain tetap tampil.

## Requirement 7 — Ringkasan bulanan

### Acceptance Criteria

- **R7.1** WHEN pengelola membuka `/pengelola/ringkasan?bulan=YYYY-MM`, THE SYSTEM SHALL menampilkan bagian "Perawatan kamar" berisi jumlah laporan masuk (tanggal lapor di bulan itu), jumlah selesai (tanggal selesai di bulan itu), dan per kategori rata-rata hari sampai selesai (tanggal selesai dikurangi tanggal lapor, satu angka desimal dengan koma) untuk catatan yang selesai di bulan itu.
- **R7.2** IF bulan itu tidak punya laporan masuk maupun selesai, THEN THE SYSTEM SHALL menampilkan kalimat kosong yang jelas tanpa angka rata-rata palsu.
- **R7.3** THE SYSTEM SHALL menulis bagian ini dengan kalimat sederhana dan tanpa tabel lebih dari dua kolom, tanpa angka uang, dan tetap memuat seluruh ringkasan dalam satu halaman A4 tegak saat dicetak.

## Requirement 8 — Batas data

### Acceptance Criteria

- **R8.1** THE SYSTEM SHALL tidak menampilkan catatan perawatan di halaman publik, `sitemap.xml`, atau data terstruktur, dan tidak mengirimnya ke `kost-ml`.
- **R8.2** THE SYSTEM SHALL tidak menulis keterangan catatan ke log.

## Requirement 9 — Dokumen dan uji

### Acceptance Criteria

- **R9.1** THE SYSTEM SHALL memperbarui `docs/panduan-pengelola.md` (bagian baru catatan perawatan, kartu dashboard, ringkasan), `data/data-dictionary.md` (koleksi `maintenanceLogs`), `docs/biaya-dan-kuota.md` (daftar koleksi), dan catatan uji `docs/testing/maintenance-log.md`.
- **R9.2** THE SYSTEM SHALL lulus `tsc`, `lint`, `npm run test:all`, dan `npm run test:e2e` (termasuk `/pengelola/perawatan` pada 360 px dan 1280 px dan ringkasan tetap satu halaman A4), semuanya dengan log.
- **R9.3** WHEN di-deploy, THE SYSTEM SHALL men-deploy `kost-web` saja (B7, env sama) setelah pemeriksaan pradeploy lulus, lalu menguji live tanpa sesi (`/pengelola/perawatan` 307) tanpa POST ke situs live.
