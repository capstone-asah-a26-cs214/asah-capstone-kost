# Tasks — natural-language-room-search

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Kebutuhan](requirements.md) · [Rancangan](design.md)

- [x] 1. Ubah kontrak lebih dahulu, buat parser privat dan selaraskan batas chatbot, ekspor OpenAPI, buat dan uji evaluasi luring (R1, R3).
- [ ] 2. Sambungkan rute penerjemah web dan kolom pencarian, terapkan kriteria lewat katalog, uji privasi, akses publik dan jalur cadangan, perbarui panduan (R1–R2).

## Pengujian dan bukti

Ikuti [K-E](../../../docs/keputusan.md#keputusan-pemilik-repo-pada-14-desember-2026) untuk spec ini. Simpan log di scratchpad. Sebelum mencentang, lulus lint, pemeriksaan tipe, `npm test`, Playwright terarah dan pengujian lain yang berlaku. Sebelum menutup spec, lulus kedua run penuh, perbarui bukti uji dan STATUS, lalu catat kemajuan. Playwright `room-filter.spec.ts` dan alur pencarian terkait. Jalankan pytest untuk perubahan `ml` dan `npm run test:emulator` untuk kode server web.
