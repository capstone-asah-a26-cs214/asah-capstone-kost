# Tasks — promotion-channel-insights

**Disetujui pemilik repo pada 13 Desember 2026.** Indikator adalah fitur ketiga Q1A. Rujukan nomor mengikuti [requirements](requirements.md) dan pelaksanaannya mengikuti [design](design.md).

## Urutan pelaksanaan

- [x] 1. Buat penentu periode resmi di `web/lib/promotion-channel-insights.ts` dengan uji Vitest untuk tanggal kosong, tidak sah, di masa depan, tepat 55 dan 56 hari, pergantian hari WIB, tahun baru dan tahun kabisat. Pastikan hari ini tidak ikut dalam perbandingan. (R1.1–R1.4)
- [x] 2. Implementasikan agregasi per sumber dan aturan saran. Uji keempat sumber, hari dengan kunjungan sekaligus klik, hari tanpa dokumen, penghitung rusak, klik lama tanpa sumber, nol penyebut, rasio di atas 100%, selisih bertanda serta batas interpretasi. (R1.4, R2.1–R2.6)
- [x] 3. Pisahkan pembaca daftar tanggal di `web/lib/server/visits.ts` dan `web/lib/server/whatsapp-clicks.ts`. Uji dengan emulator bahwa 27 tanggal tambahan melengkapi bacaan lama tanpa tumpang tindih. Pastikan rekap 30 hari, Paling banyak ditanyakan serta CSV tetap sama. (R1.1, R1.4, R2.1–R2.3, R3.4)
- [x] 4. Tambahkan bagian Perbandingan saluran promosi di `web/components/indicators/`. Uji tampilan tanggal, empat sumber, angka, penjelasan, kondisi kosong, belum siap dan kegagalan setempat. Periksa tautan ke Profil kost dan Muat ulang. (R1.2–R1.4, R2.1–R2.6, R3.2–R3.3, R3.5)
- [x] 5. Hubungkan pembaca profil, bacaan tambahan bersyarat dan tampilan ke halaman Indikator setelah pemeriksaan sesi. Uji kegagalan terpisah, saringan GET, penolakan akses, operasi tanpa ML serta kondisi siap dan belum siap pada 360 dan 1280 px melalui Playwright. (R1–R3)
- [x] 6. Perbarui bagian Indikator di `docs/panduan-pengelola.md`, termasuk cara membaca dua rentang dan keterbatasan atribusi. Catat hasil, lokasi log dan batas pengukuran di `docs/testing/promotion-channel-insights.md` serta perbarui bagian terkait di `docs/STATUS.md`. (R1–R3)

## Syarat penyelesaian

Kerjakan satu tugas setiap kali. Setiap tugas cukup kecil untuk satu commit. Periksa tipe dan lint untuk perubahan `web`. Sebelum mencentang tugas, jalankan `npm run test:all` lalu `npm run test:e2e` dari `web`. Keduanya harus lulus dan log tiap eksekusi disimpan terpisah di `F:\kost-scratch\`. Bila gagal, laporkan nama uji dari log. Bila emulator atau e2e tidak dapat dijalankan, tulis **belum dijalankan** untuk bagian itu. Biarkan tugas terbuka sampai syaratnya terpenuhi.

Gunakan emulator lokal saja. Tanpa push, deploy, atau perintah cloud. Rancangan ini tidak mengubah kontrak API. Jika kebutuhan kontrak berubah, perbarui spesifikasi dan `docs/api-contract.md` sebelum kode terkait.
