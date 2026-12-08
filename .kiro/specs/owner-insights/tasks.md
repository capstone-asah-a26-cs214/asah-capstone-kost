# Tasks — owner-insights

> **Status:** disetujui pemilik repo, 8 Desember 2026, sekaligus dengan requirements dan design.
>
> Setiap task yang menyentuh `web` baru dicentang setelah `npm run test:all` dan `npm run test:e2e` lulus, dengan log di scratchpad (`CLAUDE.md` bagian 2). Catatan uji ada di `docs/testing/owner-insights.md`.

- [x] 1. Dokumen lebih dulu: `docs/api-contract.md` 0.22, berkas spec, `docs/keputusan.md`. (R3.1, R4.1, R2.6)
- [x] 2. `kost-ml`: `RetrievalResult.nearest`, `chat_nearest_topic.py`, field `nearest_topic` dan `source_ids`, log, pytest, ekspor `docs/openapi.json`. (R3.1, R3.2, R3.8)
- [x] 3. `kost-web`: `ml-client` membaca field baru; `chatEvents.nearestTopic`; `chat-topics.ts`. (R3.3, R3.4)
- [x] 4. `kost-web`: penyamar, `chatAnswers`, penulisan di `POST /api/chat`, konstanta koleksi dan uji rules. (R4.1–R4.6, R4.10)
- [x] 5. `kost-web`: halaman `/pengelola/chatbot` dan tautannya. (R4.7–R4.9, R4.12)
- [x] 6. `kost-web`: tabel topik belum terjawab di `/pengelola/indikator`. (R3.5–R3.7)
- [x] 7. `kost-web`: field profil `officialDataFrom` dan kolom CSV `masa_uji_coba`. (R2.1–R2.3, R2.6, R2.7)
- [x] 8. `kost-web`: logika dan halaman `/pengelola/ringkasan`, tautan dashboard dan kepala panel, cetak A4. (R1, R2.4, R2.5)
- [x] 9. Skrip baca-saja `npm run inspect-chat-log`. (R4.1, R3.3)
- [x] 10. e2e `owner-insights.spec.ts` (360 px dan 1280 px, cetak), lalu gerbang penuh `web` dan `ml`, dua putaran guardrails, percobaan negatif. (R6.1)
- [x] 11. Dokumen pendukung: mockup (bila berkas ada), `docs/biaya-dan-kuota.md`, `docs/menjalankan-lokal.md`, README bagian 8, `data/data-dictionary.md`, `docs/panduan-pengelola.md`. (R5)
- [x] 12. Commit, push, deploy `kost-web` lalu `kost-ml` setelah pemeriksaan pradeploy, uji live baca-saja. (R6.2)
- [x] 13. TTL `chatAnswers.expiresAt`: tampilkan perintah, tunggu "lanjut", jalankan, verifikasi; `docs/STATUS.md`, commit, push. (R4.11)
