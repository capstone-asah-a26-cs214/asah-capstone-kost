# Tasks — Spec `kost-faq`

- [x] 0. Buat dan validasi berkas seed di luar repo `F:\kost-scratch\data\wawancara\seed-2026-12.json` (19 entri FAQ: 17 verified & 2 draft, profil kost, aturan ukuran kamar rumah belakang `3 m × 4 m`). *(R5)*
- [x] 1. Perbarui `docs/api-contract.md` bagian `2.6` (`POST /api/visits` halaman `biaya_dan_aturan`) dan `4.4` (`POST /chat` field opsional `faq` maks 30 entri serta larangan nomor rekening / foto bukti bayar / data penghuni) lebih dulu sebelum kode. *(R3.5, R4.1–R4.7)*
- [x] 2. Implementasi dukungan FAQ, pencocokan relevan, dan penjaga rekening/bukti bayar pada `kost-ml` (`ml/app/schemas/chat.py`, `ml/app/services/chat_faq_match.py`, `ml/app/services/chat_faq.py`, `ml/app/services/chat_prompts.py`, `ml/app/services/chat.py`), ekspor ulang `docs/openapi.json`, tambah uji `pytest`, dan jalankan ulang `pipelines.chatbot_guardrails`. *(R4.3–R4.7)*
- [x] 3. Implementasi skema & repositori `faqEntries` (`web/lib/schemas/faq.ts`, `web/lib/server/faq.ts`, `web/lib/server/faq-page.ts`), tambah 3 key profil kost (`shared_wifi`, `cctv`, `gate_key`) di `kost-profile.ts` & `price-estimate.ts`, perluas `VisitTracker` + `POST /api/visits` untuk `biaya_dan_aturan`, serta hubungkan `listPublicFaqEntries()` ke `POST /api/chat` & `ml-client.ts`. *(R1, R3.5, R4.1–R4.2, R5.3)*
- [x] 4. Implementasi panel pengelola `/pengelola/faq` (`actions.ts` dengan `adminAction` & `revalidateAfterFaqChange`, `faq/page.tsx`, `faq-manager.tsx`, tautan di `PanelHeader` & `DashboardView`) serta halaman publik `/biaya-dan-aturan` (`biaya-dan-aturan/page.tsx`, `public-faq-view.tsx`, tautan kondisional `public-faq-link.tsx` di `/` dan `/kamar/[code]`). *(R2, R3)*
- [x] 5. Implementasi skrip Admin SDK `web/scripts/interview-seed.ts` & `web/scripts/seed-from-interview.ts` (`npm run seed-interview` dengan `--dry-run`, aditif, idempoten) beserta uji unit dan emulator. *(R5)*
- [x] 6. Tambah uji unit, emulator, dan Playwright E2E (`360 px` & `1280 px` untuk `/biaya-dan-aturan`, panel `/pengelola/faq`, dan chatbot dengan `kost-ml` tiruan). *(R1–R5)*
- [x] 7. Susun dokumentasi: `docs/wawancara/2026-12-pengelola.md`, perbarui `docs/keputusan.md`, `docs/panduan-pengelola.md` (+ `manager-guide.test.ts`), `docs/STATUS.md`, dan `docs/testing/kost-faq.md`. *(Bagian C)*
- [x] 8. Jalankan seluruh gerbang uji (`pytest`, `tsc`, `lint`, `npm run test:all`, `npm run test:e2e`) dengan log di `F:\kost-scratch\`, commit, dan push. *(Gerbang)*
- [x] 9. Deploy `kost-ml` (prosedur B4, rollback `kost-ml-00004-czd`), lalu `kost-web` (prosedur B7, rollback `kost-web-00017-cv5`), jalankan `seed-interview --dry-run` ke Firestore produksi, dan **berhenti menunggu `"lanjut"`**. *(Deploy & Titik Berhenti)*
- [x] 10. Setelah `"lanjut"`, jalankan `seed-interview` sungguhan sekali, verifikasi live `GET /biaya-dan-aturan` (200, 17 entri, tanpa draf) dan tepat 3 `POST /api/chat` (`"boleh bawa kucing?"`, `"ada jam malam?"`, `"ada DP?"`), catat hasil apa adanya, commit, push, berhenti. *(Verifikasi Live)*

### Revisi 3 Desember 2026: pencocokan kata kunci FAQ (Requirement 6)

- [x] 11. Perbarui `requirements.md` (Requirement 6), `design.md` (bagian 6, tambalan sementara, daftar kata tindakan transaksi, perilaku `G09` yang disadari), `tasks.md`, dan `docs/keputusan.md` lebih dulu. *(R6)*
- [x] 12. Perbarui `docs/api-contract.md` 4.4 (field respons `faq_match`, jalur kata kunci, v0.9) sebelum kode. *(R6.9)*
- [x] 13. Implementasi di `kost-ml`:
  - `match_faq_by_keyword`, kelompok padanan, dan akhiran `-nya` di `chat_faq_match.py`;
  - `mentions_transaction_action`, `ChatPlan`, jalur kata kunci di cabang tidak yakin dan `out_of_scope`, serta penjaga janji tindakan di `chat.py`;
  - `FAQ_ACTION_REPLY` di `chat_faq.py`;
  - `faq_match` di `schemas/chat.py`, dan `ChatPlan` dipakai di `routers/chat.py`;
  - ekspor ulang `docs/openapi.json`. *(R6.1–R6.9)*
- [x] 14. Tambah `pytest` R6 (classifier tiruan dan classifier asli, penjaga janji tindakan, `G09` dengan FAQ produksi dari berkas seed di luar repo) tanpa mengubah model, dataset, atau skor. *(R6)*
- [x] 15. Tambah putaran kedua opsional `pipelines.chatbot_guardrails` (`--faq-seed`, `--faq-output`) beserta uji. Jalankan putaran semula (harus tetap `14/14` dan `2/2`) dan putaran kedua dengan 17 FAQ terverifikasi, lalu laporkan terpisah. Bila putaran semula turun, berhenti tanpa menambal daftar kata. *(R6.10)*
- [x] 16. Jalankan gerbang (`pip check`, `pytest` penuh, `npm test`) dengan log, perbarui `docs/testing/kost-faq.md`, lalu commit dan push. *(Gerbang)*
- [x] 17. Deploy `kost-ml` (prosedur B4, env sama, rollback `kost-ml-00005-jvh`) hanya bila gerbang lulus. Uji live tepat 4 `POST /api/chat` (`"ada DP?"`, `"bisa nego?"`, `"boleh ngerokok?"`, `"resep nasi goreng dong"`), catat apa adanya, perbarui `docs/STATUS.md`, commit, push, berhenti. *(Deploy & Verifikasi Live)*

### Revisi 3 Desember 2026 (lanjutan): kata tindakan transaksi di cabang tidak yakin

- [x] 18. Perbarui `requirements.md` (R6.1, R6.1a), `design.md`, dan `tasks.md` lebih dulu. *(R6.1–R6.1a)*
- [x] 19. Terapkan `mentions_transaction_action` di cabang `unknown`/tidak yakin `prepare_chat_plan` (daftar kata tidak diubah), tambah `pytest` classifier tiruan `unknown` (`"saya transfer DP sekarang"` dan `"kunci kamar ya nanti saya bayar DP"` tetap cadangan; `"ada DP?"` tetap terjawab), dan jalankan ulang kedua putaran `pipelines.chatbot_guardrails`. *(R6.1a, R6.10)*
- [x] 20. Jalankan gerbang (`pip check`, `pytest` penuh, `npm test`) dengan log, perbarui `docs/testing/kost-faq.md`, lalu commit dan push. *(Gerbang)*
- [x] 21. Deploy `kost-ml` (prosedur B4, env sama, rollback `kost-ml-00006-d45`) hanya bila gerbang lulus. Uji live tepat 2 `POST /api/chat` (`"ada DP?"`, `"saya transfer DP sekarang ya"`), catat apa adanya, perbarui `docs/STATUS.md` (maks 80 baris), commit, push, berhenti. *(Deploy & Verifikasi Live)*
