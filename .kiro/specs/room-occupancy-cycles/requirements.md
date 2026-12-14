# Requirements — room-occupancy-cycles

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Rancangan](design.md) · [Tugas](tasks.md)

Ide 4 · Sebagai pengelola, saya ingin meninjau masa kosong dan perawatan berulang tiap kamar agar tahu bagian yang perlu saya periksa tanpa melacak penghuni.

## R1 · Status pada akhir hari WIB

1. WHEN status akhir hari berturut-turut membentuk terisi, tersedia selama satu hari atau lebih, lalu terisi kembali, THE SYSTEM SHALL mencatat satu siklus pengisian ulang dan menghitung durasi kosongnya.
2. IF terjadi perubahan berulang pada satu hari, THEN THE SYSTEM SHALL menunjukkan hari yang perlu ditinjau dan hanya memakai status penutup hari. IF status belum terkonfirmasi atau hari tidak teramati, THEN THE SYSTEM SHALL memutus rangkaian.
3. THE SYSTEM SHALL membedakan hari tersedia, hari belum terkonfirmasi, median durasi kosong yang selesai dan kekosongan yang masih berlangsung sampai kemarin. IF durasi lengkap tidak ada, THEN THE SYSTEM SHALL menahan median.

## R2 · Cakupan dan perawatan

1. WHEN pengelola membuka rincian, THE SYSTEM SHALL menunjukkan periode, hari tercatat, jumlah laporan pada hari teramati dan kategori berulang per kamar, tanpa menyebut penyebab pindah atau jumlah penghuni.
2. IF tanggal resmi belum ditetapkan, THEN THE SYSTEM SHALL melabeli masa uji coba tersendiri. WHEN tanggal resmi ditetapkan, THE SYSTEM SHALL mengabaikan hari sebelumnya dan hanya menampilkan label setahun penuh untuk kamar dengan setahun riwayat resmi yang lengkap.
3. IF kamar simulasi, draf, tidak aktif, data tak valid, area bersama atau kode telah hilang, THEN THE SYSTEM SHALL tidak mengatribusikan riwayat itu ke kamar terverifikasi lain. IF belum ada data, THEN THE SYSTEM SHALL menjelaskan cakupan kosong.

## R3 · Akses dan ketersediaan

1. IF sesi atau hak admin tidak sah, THEN THE SYSTEM SHALL menolak akses sebelum membaca data. IF parameter tidak sah, THEN THE SYSTEM SHALL tidak membentuk kueri dari nilai itu.
2. IF sumber data gagal, THEN THE SYSTEM SHALL menawarkan muat ulang dan menjaga indikator utama terpisah. WHILE layanan model tidak tersedia, THE SYSTEM SHALL tetap menghitung dari sumber lokal aplikasi.

## R4 · Demonstrasi luring

1. WHEN pipeline dijalankan, THE SYSTEM SHALL menghasilkan 7.300 status harian, 80 laporan dan ringkasan siklus simulasi berlabel, termasuk koreksi dan status belum terkonfirmasi. THE SYSTEM SHALL memisahkannya dari panel usaha.
2. IF data kosong, tanggal ganda atau sumber tidak berlabel, THEN THE SYSTEM SHALL menolak analisis simulasi.
