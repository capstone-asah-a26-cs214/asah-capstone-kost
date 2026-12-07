# Tasks — catalog-reach

> **Status:** disetujui pemilik repo, 5 Desember 2026, sekaligus dengan requirements dan design.
>
> Setiap task yang menyentuh `web` baru dicentang setelah `npm run test:all` dan `npm run test:e2e` lulus, dengan log di scratchpad (`CLAUDE.md` bagian 2). Catatan uji ada di `docs/testing/catalog-reach.md`.

- [x] 1. Dokumen lebih dulu: berkas spec, `docs/keputusan.md`, `CLAUDE.md` (bagian 7 dan 11), `docs/api-contract.md` 0.20, dan model data di `project-foundation/design.md`. (R2.1, R5.1, R8.5)
- [x] 2. Aturan tanggal `web/lib/available-from.ts` dan skema aksi status, dengan test unit. (R2.6–R2.8, R3.3, CR2, CR12)
- [x] 3. Repositori: `setRoomStatus` dan `reactivateRoom` menulis `availableFrom`; `PublicRoom` dan `AdminRoom` membawa `availableFrom`; `listSitemapRooms`. Disertai test emulator. (R2.3–R2.5, R3.3, R6.1)
- [x] 4. Panel: isian tanggal di `StatusControl` dan halaman edit kamar. (R2.2, R2.10)
- [x] 5. Dashboard: kartu "Data kamar yang perlu dilengkapi" dan pengingat tanggal lewat. (R1, R3.4, R3.5, CR1, CR13)
- [x] 6. Publik: label "Tersedia mulai" di kartu dan detail. (R3.1, R3.2, R3.6)
- [x] 7. Publik: "Kamar lain yang mirip". (R4, CR3, CR4, CR9)
- [x] 8. `kost-ml`: `available_from`, kalimat basis pengetahuan, penjaga "segera tersedia", kalimat status, prompt, ekspor `docs/openapi.json`, dan pytest. (R5.3–R5.9)
- [x] 9. `kost-web`: `available_from` di payload `kost-ml`. (R5.2)
- [x] 10. SEO: `sitemap.ts`, `robots.ts`, JSON-LD halaman utama dan halaman kamar. (R6, R7, CR6, CR7, CR10)
- [x] 11. `GOOGLE_SITE_VERIFICATION`: konfigurasi, `.env.example`, tag meta, dan daftar periksa pradeploy. (R8, CR8, CR11)
- [x] 12. Panduan pengelola: fitur baru, Search Console, dan Google Business Profile. (R9)
- [x] 13. Perapian: gerbang `UPDATE_SCREENSHOTS`, penyelidikan dan perbaikan dua test e2e. (R10)
- [x] 14. Skrip baca-saja `report-room-completeness`. (CR14)
- [x] 15. e2e `catalog-reach.spec.ts` (360 px dan 1280 px), lalu gerbang penuh `web` dan `ml`. (R1–R4)
- [x] 16. Evaluasi chatbot dengan Gemini sungguhan, dilaporkan apa adanya. (R5.11)
- [x] 17. Commit, push, deploy `kost-ml` lalu `kost-web`, verifikasi live baca-saja, `docs/STATUS.md`. (R5.10, R6, R7)

Tindak lanjut (keputusan pemilik repo, 7 Desember 2026):

- [x] 18. Dokumen lebih dulu: berkas spec, `docs/api-contract.md` 0.21, `docs/keputusan.md`, `docs/panduan-pengelola.md`. (R4.8–R4.12, R11.6)
- [x] 19. Publik: "Kamar yang masih tersedia", dengan test unit dan e2e pada 360 px dan 1280 px. (R4.8–R4.12, CR15)
- [x] 20. `kost-ml`: fasilitas bersama tanpa Gemini, pytest, dan ekspor `docs/openapi.json`. (R11.1–R11.5, CR16, CR17)
- [x] 21. Prefetch: test e2e build standalone untuk halaman pengelola, dengan bukti sebelum dan sesudah, lalu perbaikan tautan yang terbukti bocor. (R10.5, R10.6)
- [x] 22. Gerbang penuh `web` dan `ml`, lalu evaluasi chatbot dengan Gemini sungguhan, dilaporkan apa adanya. (R11.7)
- [x] 23. Skrip pemeriksaan pradeploy dan cek live, dengan uji diri penahan keluaran. (R12)
- [ ] 24. Commit, push, deploy `kost-ml` lalu `kost-web` setelah pemeriksaan pradeploy lulus, uji live baca-saja, `docs/STATUS.md`. (R12.1, R12.4)
