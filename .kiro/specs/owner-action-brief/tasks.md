# Tasks — owner-action-brief

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

**Disetujui pemilik repo pada 13 Desember 2026.** Ringkasan adalah fitur kedua Q1A. Rujukan nomor mengikuti [requirements](requirements.md) dan pelaksanaannya mengikuti [design](design.md).

## Urutan pelaksanaan

- [x] 1. Buat penentu rentang bukti resmi di `web/lib/owner-action-brief.ts`. Uji bulan berjalan dan lampau, parameter bulan keliru, tanggal kosong, tidak sah dan masa depan, seluruh bulan uji coba, awal resmi di tengah bulan dan batas inklusif WIB. (R1.1–R1.4, R3.5)
- [x] 2. Hitung bukti dan susun maksimal tiga tindakan secara deterministik. Uji dua laporan berbeda yang masuk dan selesai dalam bulan yang sama, duplikasi ID, penyelesaian sesudah tanggal acuan, data simulasi, ketiadaan bukti, aturan cadangan, jawaban sebagian dan klik tanpa sumber. (R1.4, R2.1–R2.6, R3.5)
- [x] 3. Hubungkan fungsi dengan `computeOwnerSummary` dan hasil pembaca yang sudah ada. Perluas uji unit dan emulator `owner-insights` untuk status historis, perawatan, metadata chatbot dan pemisahan masa uji coba. Pastikan bagian lama tidak berubah dan tidak ada bacaan tambahan. (R1–R2, R3.3–R3.5)
- [x] 4. Tampilkan bagian Bahan pertimbangan pemilik di `OwnerSummaryView`. Uji layar 360 dan 1280 px, navigasi, akses ditolak, Firestore gagal, ML mati dan isi cetak. Periksa satu halaman PDF A4 tegak pada data padat, kosong dan masa uji coba, termasuk regresi perawatan. (R1–R3)
- [x] 5. Perbarui bagian Ringkasan di `docs/panduan-pengelola.md`. Catat hasil, lokasi log, pemeriksaan PDF dan batas riwayat di `docs/testing/owner-action-brief.md`. Pisahkan penilaian pemilik yang benar-benar dilakukan dari uji otomatis. Perbarui bagian terkait di `docs/STATUS.md`. (R1–R3)

## Syarat penyelesaian

Kerjakan satu tugas setiap kali. Setiap tugas cukup kecil untuk satu commit. Periksa tipe dan lint untuk perubahan `web`. Sebelum mencentang tugas, jalankan `npm run test:all` lalu `npm run test:e2e` dari `web`. Keduanya harus lulus dan log tiap eksekusi disimpan terpisah di `F:\kost-scratch\`. Bila gagal, laporkan nama uji dari log. Bila emulator atau e2e tidak dapat dijalankan, tulis **belum dijalankan** untuk bagian itu. Biarkan tugas terbuka sampai syaratnya terpenuhi.

Gunakan emulator lokal saja. Tanpa push, deploy, atau perintah cloud. Rancangan ini tidak mengubah kontrak API. Jika kebutuhan kontrak berubah, perbarui spesifikasi dan `docs/api-contract.md` sebelum kode terkait.

## Revisi 14 Desember 2026

- [x] 6. Tambahkan demo terpisah untuk tiga tindakan pemilik, dari pembangkit potret berlabel sampai layar dan cetak. Uji kegagalan data, hak akses, isolasi dari catatan usaha dan satu A4. Perbarui kamus data, panduan, bukti dan status. (R4.1–R4.4, regresi R1–R3)

Ikuti [K-E](../../../docs/keputusan.md#keputusan-pemilik-repo-pada-14-desember-2026) untuk revisi ini. Simpan log di scratchpad. Sebelum mencentang, lulus lint, pemeriksaan tipe, `npm test`, Playwright terarah dan pengujian lain yang berlaku. Sebelum menutup spec, lulus kedua run penuh, perbarui bukti uji dan STATUS, lalu catat kemajuan. Jalankan pula `pytest` dan gunakan `owner-insights.spec.ts` untuk Playwright.
