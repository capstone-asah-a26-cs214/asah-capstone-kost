# Tasks — room-promotion-priority

**Disetujui pemilik repo pada 13 Desember 2026.** Bagikan adalah fitur pertama Q1A. Rujukan nomor mengikuti [requirements](requirements.md) dan pelaksanaannya mengikuti [design](design.md).

## Urutan pelaksanaan

- [x] 1. Pisahkan pemeriksaan foto, ukuran dan fasilitas di `web/lib/room-completeness.ts` serta gunakan kembali perhitungan awal kosong di `web/lib/business-indicators.ts`. Tambahkan uji kesetaraan hasil lama untuk beranda dan Indikator, fasilitas isian lain, riwayat simulasi, konfirmasi ulang, pengaktifan ulang dan batas hari WIB. (R1.3, R2.3–R2.5)
- [x] 2. Buat fungsi murni pengelompokan di `web/lib/room-promotion-priority.ts` dengan uji Vitest untuk pemilihan kandidat, tiga kelompok, laporan ganda, kondisi bertumpuk, durasi tak diketahui dan urutan seri. Pastikan hasil tidak mengubah daftar yang dipakai teks biasa. (R1.1–R1.4, R2.1–R2.6, R3.1–R3.3)
- [x] 3. Tambahkan komponen Prioritas promosi di `web/components/promotion/` dan tempatnya di `ShareAvailableRooms`. Uji alasan, jumlah, tautan Perawatan dan Ubah kamar, penanda simulasi, status memuat, pesan gagal terpisah dan pemisahan isi pesan dari data internal. (R1.3–R1.4, R2.1–R2.6, R3.1–R3.3, R3.5, R3.7)
- [x] 4. Hubungkan komponen ke pembaca server di halaman Bagikan setelah pemeriksaan sesi. Uji pembaca dengan emulator, kegagalan kamar, perawatan dan riwayat secara terpisah serta bersamaan, dan regresi salin atau bagikan melalui Playwright pada 360 dan 1280 px. Periksa akses tanpa izin dan operasi tanpa ML. (R1–R3)
- [x] 5. Perbarui bagian Bagikan di `docs/panduan-pengelola.md` dan catat cakupan, hasil, lokasi log serta keterbatasan di `docs/testing/room-promotion-priority.md`. Bedakan hasil otomatis dari uji penggunaan langsung. Perbarui bagian terkait di `docs/STATUS.md`. (R1–R3)

## Syarat penyelesaian

Kerjakan satu tugas setiap kali. Setiap tugas cukup kecil untuk satu commit. Periksa tipe dan lint untuk perubahan `web`. Sebelum mencentang tugas, jalankan `npm run test:all` lalu `npm run test:e2e` dari `web`. Keduanya harus lulus dan log tiap eksekusi disimpan terpisah di `F:\kost-scratch\`. Bila gagal, laporkan nama uji dari log. Bila emulator atau e2e tidak dapat dijalankan, tulis **belum dijalankan** untuk bagian itu. Biarkan tugas terbuka sampai syaratnya terpenuhi.

Gunakan emulator lokal saja. Tanpa push, deploy, atau perintah cloud. Rancangan ini tidak mengubah kontrak API. Jika kebutuhan kontrak berubah, perbarui spesifikasi dan `docs/api-contract.md` sebelum kode terkait.
