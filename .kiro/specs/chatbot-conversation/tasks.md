# Tasks — chatbot-conversation

> **Status:** disetujui pemilik repo sekaligus bersama `requirements.md` dan `design.md`, 3 Desember 2026.
>
> **Aturan centang:** task `ml` dicentang setelah `pip check` dan `pytest` lulus. Task `web` dicentang setelah `tsc`, `lint`, `npm run test:all`, dan `npm run test:e2e` lulus. Semua log disimpan di `F:\kost-scratch\`.

- [x] **Task 1 — Keputusan, kontrak 0.11, dan spec**
  - Requirement: semua.
  - `docs/keputusan.md`, `docs/api-contract.md` 2.2, 2.3, 4.2, 4.4, 4.4a, catatan silang spec lama, dan tiga berkas spec ini.

- [x] **Task 2 — Template, obrolan ringan, dan saran di `kost-ml`**
  - Requirement: R1.2, R1.5, R1.6, R2, R4.
  - `chat_faq.py`, `chat_conversation.py`, `chat_suggestions.py`, beserta test-nya.

- [x] **Task 3 — Alur `POST /chat`, riwayat, dan handoff**
  - Requirement: R1, R3, R5.4–R5.8.
  - `schemas/chat.py`, `chat.py`, `chat_prompts.py`, router, dan test alur.

- [x] **Task 4 — `POST /chat/suggestions`, log, dan OpenAPI**
  - Requirement: R6.6, R7.1.
  - Ekspor ulang `docs/openapi.json`.

- [x] **Task 5 — `kost-web`: klien, route chat, dan `chatEvents`**
  - Requirement: R1.8, R5.1–R5.3, R7.2, R9.3.
  - `ml-client.ts`, `route.ts`, `chat-events.ts`, dan test.

- [x] **Task 6 — `kost-web`: warmup dan widget**
  - Requirement: R4.6, R6.
  - Warmup route, widget, `chat-text.ts`, test emulator, dan e2e 360 px dan 1280 px.

- [x] **Task 7 — Set percakapan dan pipeline evaluasi**
  - Requirement: R8.1, R8.2, R8.4.
  - `data/simulated/chat-conversation/`, `pipelines.chat_conversation_evaluation`, entri kamus data.

- [x] **Task 8 — Jalankan ulang evaluasi RAG dan *guardrails***
  - Requirement: R8.3.
  - Laporkan perubahan apa adanya.

- [x] **Task 9 — Dokumentasi dan gerbang**
  - Requirement: R9.1.
  - README, catatan uji `docs/testing/chatbot-conversation.md`.
  - `pip check`, `pytest`, `tsc`, `lint`, `test:all`, `test:e2e` dengan log. Commit dan push.

- [x] **Task 10 — Deploy dan uji live**
  - Requirement: R9.2.
  - Deploy `kost-web` (B7, env sama, rollback `kost-web-00020-z7q`), lalu `kost-ml` (B4, env sama, rollback `kost-ml-00008-p96`).
  - Satu warmup dan tepat 6 `POST /api/chat` dalam satu percakapan.
  - `STATUS.md`, commit, push.

## Putaran 2 (keputusan pemilik repo, 3 Desember 2026)

- [x] **Task 11 — Keputusan, kontrak 0.12, dan spec**
  - Requirement: R1.3, R1.9, R3.3, R4.2, R4.7–4.9, R10; `chatbot-rag` R1.8–R1.10 dan R5.
  - `docs/keputusan.md`, `docs/api-contract.md` 4.4 dan 4.4a, spec ini, dan spec `chatbot-rag`.

- [x] **Task 12 — Pemotongan per fasilitas dan prompt tanpa WhatsApp**
  - Requirement: R1.3; `chatbot-rag` R1.8–R1.10.
  - `knowledge_base.py`, `chat_prompts.py`, dan test-nya.

- [x] **Task 13 — Dua ambang dan hitungan handoff**
  - Requirement: R3.3, R3.3a, R3.5, R7.1, R10.
  - `retrieval.py`, `chat_conversation.py`, `chat_faq.py`, `chat.py`, router, dan test.

- [x] **Task 14 — Pil membawa sumbernya**
  - Requirement: R4.2, R4.7–4.9.
  - `chat_suggestions.py`, `chat.py`, router, dan test invarian.

- [x] **Task 15 — `kost-web`: tautan "Chat pengelola"**
  - Requirement: R1.9.
  - `chat-widget.tsx`, `chat-text.ts`, Vitest, dan e2e 360 px dan 1280 px.

- [x] **Task 16 — Data dan evaluasi**
  - Requirement: R8, R10.3; `chatbot-rag` R5.
  - Basis sintetis, set RAG, dan set percakapan.
  - RAG sebelum dan sesudah pemotongan, evaluasi percakapan, dua putaran *guardrails*, kamus data.

- [x] **Task 17 — Gerbang, commit, dan push**
  - Requirement: R9.1.
  - `pip check`, `pytest`, `tsc`, `lint`, `test:all`, `test:e2e`, dan pemindaian nilai privat, semuanya dengan log.

- [x] **Task 18 — Deploy dan uji live**
  - Requirement: R9.2.
  - Deploy `kost-web` (B7, rollback `kost-web-00021-dbr`), lalu `kost-ml` (B4, rollback `kost-ml-00009-zpt`).
  - Satu warmup dan tepat 6 pesan: "halo", pil pertama, "parkir motor ada?", "dapur ada?", "resep nasi goreng dong", "ada kulkas bersama?".
  - `STATUS.md`, commit, push.

## Putaran 3 (keputusan pemilik repo, 3 Desember 2026)

- [x] **Task 19 — Dokumen putaran 3**
  - Requirement: R11–R13; `chatbot-rag` R5.13–R5.15.
  - Spec kedua fitur, kontrak 0.13, dan `docs/keputusan.md`.

- [x] **Task 20 — Penilai dan instruksi**
  - Requirement: R11.
  - `gemini.py`, `chat_prompts.py`, `chat.py`, `chat_faq.py`, `chat_conversation.py`, router, dan test.

- [x] **Task 21 — Saran tidak mengulang**
  - Requirement: R12.
  - `retrieval.py`, `chat_suggestions.py`, `chat.py`, router, dan test.

- [x] **Task 22 — Galat embedding dan kuota**
  - Requirement: R13.
  - pytest dengan `VertexAIEmbedder` asli, dan pembacaan kuota baca-saja.

- [x] **Task 23 — Evaluasi dengan Gemini sungguhan**
  - Requirement: `chatbot-rag` R5.13–R5.15; R8.
  - `pipelines/gemini_cache.py`, RAG dan percakapan dengan `--judge`, sebelum dan sesudah, dua putaran *guardrails*.
  - Bila ada pil yang ditolak penilai: lapor dan berhenti.

- [x] **Task 24 — Gerbang, commit, deploy, dan uji live**
  - Requirement: R9.
  - Gerbang dengan log. Deploy `kost-ml` (B4, rollback `kost-ml-00010-bcq`); `kost-web` hanya bila web berubah.
  - Tepat 6 pesan: "halo", "parkir motor ada?", "ada kolam renang?", "boleh bawa kucing?", "ada tv bersama?", "kamar AC harganya berapa?".
  - `STATUS.md`, commit, push.

### Uji independen pemilik repo (3 Desember 2026, kontrak 0.15)

- [x] **Task 25 — Diagnosis, spec, kontrak, dan keputusan**
  - Requirement: R14, R15; `chatbot-rag` R1.11–R1.12.
  - Log `chat_answer` baca-saja; spec kedua fitur; kontrak 0.15; `docs/keputusan.md`.

- [x] **Task 26 — Set uji independen dan hasil "sebelum"**
  - Requirement: R15.4.
  - `data/eval/uji-independen-pemilik/questions.csv`, `pipelines/owner_independent_evaluation`, dan run pada kode sebelum perubahan.

- [x] **Task 27 — `kost-ml`: lokasi dan ringkasan fasilitas**
  - Requirement: R14.1–R14.3, R14.6–R14.7, R15.1–R15.3.
  - `chat_location.py`, `knowledge_base.py`, `chat.py`, `chat_prompts.py`, skema, OpenAPI, dan pytest.

- [x] **Task 28 — `kost-web`: jawaban lokasi dan tombol peta**
  - Requirement: R14.4–R14.7.
  - `ml-client.ts`, `chat-location.ts`, route, widget, unit, emulator, dan e2e.

- [x] **Task 29 — Evaluasi ulang dengan Gemini sungguhan**
  - Requirement: R15.4; `chatbot-rag` R5.13–R5.15.
  - Set uji independen sesudah, RAG, percakapan dan pil, dan dua putaran *guardrails* (opsi `--judge` baru).

- [x] **Task 30 — Gerbang, deploy, dan uji live**
  - Requirement: R9.
  - Gerbang dengan log. Deploy `kost-web` dulu (B7, rollback `kost-web-00023-7kl`), lalu `kost-ml` (B4, rollback `kost-ml-00011-6jg`).
  - Tepat 4 pesan: "fasilitas apa saja", "kostnya dimana", "fasilitas kamar apa aja?", "kost nya di mana?".
  - `STATUS.md`, commit, push.

### Uji independen pemilik repo #2 (4 Desember 2026, kontrak 0.16)

- [x] **Task 31 — Diagnosis, spec, kontrak, keputusan, dan salinan FAQ**
  - Requirement: R14.8–R14.9, R16–R18; `chatbot-rag` R3.
  - Log `chat_answer` baca-saja; spec; kontrak 0.16; `docs/keputusan.md`; `CLAUDE.md` bagian 7; `data/rag-eval/faq-public-2026-12-04.json`.

- [x] **Task 32 — Set uji #2 dan hasil "sebelum"**
  - Requirement: R18.7.
  - `data/eval/uji-independen-pemilik-2/`, opsi `--set 2`, dan run pada kode sebelum perubahan.

- [x] **Task 33 — `kost-ml`: hitung kamar, penjaga rekomendasi, jawaban sebagian, lokasi**
  - Requirement: R14.8–R14.9, R16, R17, R18.1–R18.5.
  - `room_query.py`, `chat.py`, `chat_prompts.py`, `chat_location.py`, skema, router, OpenAPI, dan pytest.

- [x] **Task 34 — `kost-web`: `partial` dan `computed`**
  - Requirement: R18.2, R18.4, R18.6.
  - `ml-client.ts`, route, `chat-events.ts`, widget, unit, emulator, dan e2e.

- [x] **Task 35 — Evaluasi ulang dengan Gemini sungguhan**
  - Requirement: R18.7; `chatbot-rag` R5.13–R5.15.
  - Set #1 dan #2, RAG, percakapan, pil, dua putaran *guardrails*.

- [x] **Task 36 — Gerbang, deploy, dan uji live**
  - Requirement: R9.
  - Deploy `kost-web` dulu (B7, rollback `kost-web-00024-fl8`), lalu `kost-ml` (B4, rollback `kost-ml-00012-cr5`).
  - 10 pertanyaan set #2, masing-masing di percakapan baru.
  - `STATUS.md`, commit, push.

### Keputusan pemilik repo lanjutan uji #2 (4 Desember 2026, kontrak 0.17)

- [x] **Task 37 — Spec, kontrak 0.17, keputusan, `CLAUDE.md`, aturan deny heredoc**
  - Requirement: R16.5–R22; `chatbot-rag` R1, R3.
  - Spec kedua fitur, `docs/api-contract.md`, `docs/keputusan.md`, `CLAUDE.md` bagian 2 dan 7, `.claude/settings.json`.

- [x] **Task 38 — `kost-ml`: kamar tersedia di semua jalur**
  - Requirement: R16.5–R16.10.
  - `knowledge_base.py`, `chat.py`, `chat_prompts.py`, router, dan pytest (#9, K02, kode kamar terisi ditanya langsung).

- [x] **Task 39 — `kost-ml`: fasilitas bersama**
  - Requirement: R19.
  - `knowledge_base.py`, `chat_suggestions.py`, `chat_prompts.py`, dan pytest.

- [x] **Task 40 — `kost-ml`: ringkasan aturan dan tamu menginap**
  - Requirement: R20, R21.
  - `chat_topics.py`, `chat.py`, `chat_prompts.py`, router, dan pytest.

- [x] **Task 41 — Skrip data sekali jalan**
  - `web/scripts/remove-shared-room-facilities.ts`, perencana murni, Vitest, emulator.

- [x] **Task 42 — Set #3 dan evaluasi ulang dengan Gemini sungguhan**
  - Requirement: R22.2; `chatbot-rag` R5.13–R5.15.
  - Set #1, #2, #3, RAG, percakapan, pil, dua putaran *guardrails*.

- [x] **Task 43 — Gerbang, deploy, skrip produksi, dan uji live**
  - Requirement: R9.
  - Deploy `kost-ml` (B4, rollback `kost-ml-00013-4km`); `kost-web` hanya bila runtime web berubah (rollback `kost-web-00025-v6l`).
  - Skrip `--dry-run` ke produksi, berhenti menunggu "lanjut".
  - Tepat 6 pesan, masing-masing di percakapan baru. `STATUS.md`, commit, push.

Butir ukuran kamar (R22) berhenti karena ukuran tidak publik (dikerjakan ulang di Task 44–49). Q07 set #2 dicatat sebagai keterbatasan: penilai memberi `full` di uji #2 padahal biaya tambahan tidak disebut, dan `none` (`no_data`) di evaluasi ulang 4 Desember 2026 (`docs/testing/chatbot-conversation.md` 15.3); yang diharapkan `partial`.

### Keputusan pemilik repo: ukuran kamar publik dan susunan jawaban sebagian (4 Desember 2026, kontrak 0.18)

- [x] **Task 44 — Spec, kontrak 0.18, keputusan, `CLAUDE.md`**
  - Requirement: R17.6, R22, R23; `public-catalog` R2.12–R2.14; `price-prediction` R11.2.
  - Spec ketiga fitur, `docs/api-contract.md`, `docs/keputusan.md`, `CLAUDE.md` bagian 7.

- [x] **Task 45 — `kost-ml`: ukuran di fakta kamar, potongan, dan jalur hitung**
  - Requirement: R22.1–R22.7, R17.6.
  - `schemas/chat.py`, `knowledge_base.py`, `room_query.py`, `chat.py`, `chat_prompts.py`, `docs/openapi.json`, dan pytest.
  - Dibuka kembali 4 Desember 2026: R22.1–R22.6 dan R17.6 lulus pytest dan uji live. R22.7 belum terpenuhi. Di uji live pesan 3, kamar tersedia B-16 yang ditanya kodenya dijawab dengan ukuran tetapi tanpa status (`docs/testing/chatbot-conversation.md` 16.5). Penjaga status hanya berlaku untuk kamar tidak tersedia.
  - Pemilik repo memutuskan perbaikannya (R24); task ini ditutup bersama Task 52 bila uji live R22.7 lulus.
  - Ditutup 5 Desember 2026: di live `kost-ml-00016-gzk`, "kamar B-16 ukurannya berapa?" dan "kamar A-2 ukurannya berapa?" dijawab dengan ukuran dan status (`docs/testing/chatbot-conversation.md` 17.4).

- [x] **Task 46 — `kost-ml`: susunan jawaban sebagian**
  - Requirement: R23.
  - `chat_faq.py`, `chat.py`, `chat_prompts.py`, dan pytest (susunan dan kasus menginap dengan konteks tamu dan sekamar berdua).

- [x] **Task 47 — `kost-web`: ukuran di halaman publik dan di fakta kamar**
  - Requirement: `public-catalog` R2.12–R2.14; R22.1.
  - Lihat `public-catalog` Task 17.

- [x] **Task 48 — Data sintetis, set #3, dan evaluasi ulang dengan Gemini sungguhan**
  - Requirement: R22.8.
  - Ukuran untuk sebagian kamar SIM-, U03 `answer`, set #1, #2, #3, RAG, percakapan, pil, dua putaran *guardrails*.
  - Hasil di `docs/testing/chatbot-conversation.md` §16. Artefak konfigurasi retrieval tidak diubah (16.3).

- [x] **Task 49 — Gerbang, deploy, dan uji live**
  - Requirement: R9.
  - Deploy `kost-ml` (B4, rollback `kost-ml-00014-nfb`), lalu `kost-web` (B7, rollback `kost-web-00025-v6l`).
  - Tepat 4 pesan, masing-masing di percakapan baru. `STATUS.md`, commit, push.
  - Selesai: `kost-ml-00015-s78` dan `kost-web-00026-pth`; empat pesan dilaporkan apa adanya (16.5), termasuk R22.7 yang belum terpenuhi (Task 45).

### Keputusan pemilik repo: status kamar yang ditanya kodenya, kandidat konfigurasi RAG, metrik RAG (4 Desember 2026, kontrak 0.19)

- [x] **Task 50 — `kost-ml`: kalimat status kamar yang ditanya kodenya**
  - Requirement: R24, R16.7, R16.9, R22.7.
  - `chat_faq.py`, `chat.py`, pytest `test_chat_asked_status.py` (tersedia, terisi, belum terkonfirmasi, semua jalur).
  - Spec, `docs/api-contract.md` 0.19, `docs/keputusan.md`, `CLAUDE.md` bagian 7.

- [x] **Task 51 — Evaluasi ulang dengan Gemini sungguhan**
  - Requirement: R24; `chatbot-rag` R5.16–R5.19 (Task 17 di spec itu).
  - RAG tanpa `--promote` (konfigurasi layanan tetap k=5/0,70), set #1–#3, percakapan, pil, dua putaran *guardrails*. Hasil di `docs/testing/chatbot-conversation.md` §17.

- [x] **Task 52 — Gerbang, deploy, dan uji live**
  - Requirement: R9, R24.
  - Deploy `kost-ml` (B4, rollback `kost-ml-00015-s78`). `kost-web` tidak berubah, jadi tidak di-deploy.
  - Tepat 2 pesan, masing-masing di percakapan baru: "kamar B-16 ukurannya berapa?" dan "kamar A-2 ukurannya berapa?". `STATUS.md`, commit, push.
  - Selesai: `kost-ml-00016-gzk`; B-16 "tersedia" dan A-2 "terisi", sama dengan halaman publik (17.4).
