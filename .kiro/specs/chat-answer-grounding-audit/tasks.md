# Tasks — chat-answer-grounding-audit

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Kebutuhan](requirements.md) · [Rancangan](design.md)

- [x] 1. Dokumentasikan kontrak privat, implementasikan aturan dan ekspor OpenAPI, lalu uji dengan pipeline evaluasi sintetis dan laporan (R2–R4).
- [ ] 2. Sambungkan pemeriksaan sesuai permintaan, jaga privasi dan asal fakta, tampilkan hasil dan panduan di panel, uji regresi dan kegagalan (R1–R3).

## Pengujian dan bukti

Ikuti [K-E](../../../docs/keputusan.md#keputusan-pemilik-repo-pada-14-desember-2026) untuk spec ini. Simpan log di scratchpad. Sebelum mencentang, lulus lint, pemeriksaan tipe, `npm test`, Playwright terarah dan pengujian lain yang berlaku. Sebelum menutup spec, lulus kedua run penuh, perbarui bukti uji dan STATUS, lalu catat kemajuan. Playwright terarah mencakup `owner-insights.spec.ts`. Jalankan pytest saat `ml` berubah serta emulator saat modul server web berubah.
