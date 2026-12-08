# Tasks — maintenance-log

> **Status:** disetujui pemilik repo, 8 Desember 2026, sekaligus dengan requirements dan design.
>
> Setiap task yang menyentuh `web` baru dicentang setelah `npm run test:all` dan `npm run test:e2e` lulus, dengan log di scratchpad (`CLAUDE.md` bagian 2). Catatan uji ada di `docs/testing/maintenance-log.md`.

- [x] 1. Dokumen lebih dulu: berkas spec, `docs/keputusan.md`. (R9.1)
- [x] 2. `web/lib/private-contact.ts` dan `redactChatAnswer` memakainya tanpa ubah perilaku. (R2.1)
- [x] 3. Skema, label, dan saringan `web/lib/schemas/maintenance-log.ts`; logika murni `web/lib/maintenance-summary.ts`. (R1.2–R1.7, R2, R3.2–R3.4, R4.2–R4.3, R6.1, R7.1)
- [x] 4. Repositori `web/lib/server/maintenance-logs.ts`, revalidasi, dua aksi `adminAction`, konstanta koleksi dan uji rules. (R1.1, R2.3, R2.5, R3, R5.2, R5.3, R8.2)
- [x] 5. Halaman `/pengelola/perawatan` dan `MaintenanceManager`; tautan kepala panel dan dashboard. (R4, R5.1)
- [x] 6. Kartu dashboard "Perawatan belum selesai". (R6)
- [x] 7. Bagian "Perawatan kamar" di ringkasan bulanan. (R7)
- [x] 8. Uji unit, emulator, dan e2e `maintenance-log.spec.ts`; percobaan negatif; gerbang `tsc`, `lint`, `test:all`, `test:e2e`. (R9.2)
- [x] 9. Dokumen pendukung: panduan pengelola, kamus data, biaya dan kuota, catatan uji. (R9.1)
- [x] 10. Commit, push, pemeriksaan pradeploy, deploy `kost-web` B7, uji live baca-saja, `docs/STATUS.md`. (R9.3)
