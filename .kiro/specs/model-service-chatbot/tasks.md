# Tasks — `model-service-chatbot` (Spec 11)

> **Status:** disetujui sekaligus bersama `requirements.md` dan `design.md` oleh pemilik repo pada **1 Desember 2026**.

- [x] **Task 1 — Dokumen spec, kontrak API, keputusan, dan dependensi `google-genai==3.6.1`** *(R3.1, R3.6, R6.4)*
  - Perbarui `docs/keputusan.md`, `docs/api-contract.md` (§2.2, §4.4, §6), `.kiro/specs/model-service-chatbot/requirements.md`, `design.md`, dan `tasks.md`.
  - Pin `google-genai==3.6.1` beserta 17 dependensi transitif (hasil cek PyPI 1 Desember 2026 untuk Python 3.12) di `ml/requirements.txt`, pindahkan `certifi==2026.11.20` dari `ml/requirements-dev.txt`, perbarui `ml/tests/test_requirements.py`, pasang ke `ml/.venv`, dan pastikan `pip check` lulus bersih.

- [x] **Task 2 — Klien Gemini Vertex AI, FAQ statis, prompt sistem + *few-shot*, dan `POST /chat`** *(R1.1–R1.7, R2.1–R2.8, R3.1–R3.5, R3.8, R6.1–R6.2, R6.4)*
  - Perbarui `ml/app/services/gemini.py` (subtipe error `timeout`/`quota_exhausted`/`provider_error`, `VertexAIGemini` *lazy import* dengan ADC tanpa API key) dan `ml/app/application.py`.
  - Buat `ml/app/schemas/chat.py`, `ml/app/services/chat_faq.py`, `ml/app/services/chat_prompts.py`, `ml/app/services/chat.py`, dan `ml/app/routers/chat.py`.
  - Perbarui `ml/tests/test_dockerfile.py` (izinkan `google.genai` *lazy* hanya di `app/services/gemini.py`) dan `ml/tests/test_errors.py` (`GET /chat` untuk 404).
  - Ekspor ulang `docs/openapi.json` (`python -m app.export_openapi`) dan tambah `ml/tests/test_chat_endpoint.py` penuh secara luring dengan Gemini tiruan.

- [x] **Task 3 — Dataset uji *guardrails* baru dan pipeline `pipelines.chatbot_guardrails`** *(R8.1–R8.4)*
  - Buat `ml/tests/data/guardrails-questions.json` (14 pertanyaan baru termasuk 2 *prompt injection*, label `"dibuat tim untuk uji guardrails"`, `used_for_training: false`, 0 tumpang tindih dengan `questions.csv`).
  - Buat `ml/pipelines/chatbot_guardrails/` dan `ml/tests/test_chatbot_guardrails.py`.
  - Jalankan `pytest` penuh di `ml/` dengan log di scratchpad.

- [x] **Task 4 — Koleksi `chatEvents` dan tabel 30 hari aktivitas chatbot di `/pengelola/indikator`** *(R7.1–R7.5, R6.4)*
  - Buat `web/lib/server/chat-events.ts` (`CHAT_EVENTS_COLLECTION = "chatEvents"`, metadata saja, kueri bidang tunggal `day` tanpa *composite index*, penulisan *fail-safe*).
  - Tambah `askKostMlWithMeta()` di `web/lib/server/ml-client.ts` dan hubungkan `recordChatEventSafe()` di `web/app/api/chat/route.ts`.
  - Tambah `summarizeChatEventsWindow()` di `web/lib/business-indicators.ts`, tampilkan tabel 30 hari chatbot di `web/components/indicators/indicators-view.tsx` dan `web/app/pengelola/(panel)/indikator/page.tsx`.
  - Perbarui `web/tests/cross-service.test.ts` dan `web/tests/emulator/security-rules.test.ts`, serta tambah test unit & emulator (`chat-events`, `indicators`).

- [x] **Task 5 — Widget chat kartu lipat inline di `/` dan `/kamar/{code}`** *(R4.1–R4.9, R5.1–R5.6, R6.3–R6.4)*
  - Buat `web/lib/chat-text.ts`, `web/components/catalog/chat-widget.tsx`, dan `web/components/catalog/catalog-chat.tsx` (tidak dirender bila `ML_BASE_URL` kosong; kartu lipat inline tertutup secara bawaan; pemanasan 1×; penghitung Unicode T48; tombol WhatsApp/tautan kamar; 0 storage browser).
  - Tambah `ChevronDownIcon` di `web/components/ui/icons.tsx` dan perbarui `docs/tampilan.md`.
  - Pasang di `web/app/(public)/page.tsx` dan `web/app/(public)/kamar/[code]/page.tsx` + `web/components/catalog/room-detail-view.tsx` tanpa bertabrakan dengan bilah WhatsApp di 360 px.
  - Tambah test unit (`chat-text.test.ts`, `chat-widget.test.ts`) dan e2e Playwright 360 px (`web/e2e/chatbot-widget.spec.ts`).

- [x] **Task 6 — Eksekusi pipeline *guardrails*, gerbang uji penuh `ml` & `web`, dokumentasi, commit, dan push** *(R6.1–R6.4, R8.2–R8.4)*
  - Jalankan `python -m pipelines.chatbot_guardrails` (menulis `docs/testing/chatbot-guardrails-results.json`).
  - Jalankan `pytest` penuh (`ml`), serta `tsc`, `lint`, `npm run test:all`, dan `npm run test:e2e` (`web`), seluruh log tersimpan di `F:\kost-scratch\`.
  - Tulis laporan jujur di `docs/testing/model-service-chatbot.md`, perbarui `README.md`, `docs/testing/project-foundation-bukti.md`, dan `docs/panduan-pengelola.md` (+ `web/tests/manager-guide.test.ts`). Commit dan push ke `origin/main`.

- [x] **Task 7 — Deploy ulang `kost-web` prosedur Task A4 tanpa `ML_BASE_URL` dan pembaruan akhir** *(Deployment langkah 4–5)*
  - Validasi pra-deploy (env sama `web-env-stage-a.yaml` tanpa `ML_BASE_URL`, `gcloud meta list-files-for-upload .`, `web\.env.local` tidak ada, `GOOGLE_APPLICATION_CREDENTIALS` kosong).
  - Deploy `kost-web` ke Cloud Run (`1Gi`, `--max-instances 2`, SA `kost-web`); rollback ke `kost-web-00009-tfk` bila pemeriksaan gagal.
  - Verifikasi baca-saja pasca-deploy (**0 `POST` ke situs live**): `/health`, `/` dan `/kamar/CONTOH-01` `200` **tanpa widget chat**, `/pengelola` & `/pengelola/indikator` `307`, dan log Cloud Run bersih.
  - Catat di `docs/testing/gcp-deployment.md`, perbarui `docs/STATUS.md` (`<= 80` baris), commit, push, dan berhenti.

- [x] **Task 8 — Pemberitahuan privasi widget chat (R4.10), `max_output_tokens=2048` untuk `thinking=MEDIUM`, & catatan keputusan Tahap B** *(R3.1, R4.10)*
  - Perbarui `requirements.md` (R4.10), `design.md`, `tasks.md`, dan `docs/keputusan.md` (pemrosesan `gemini-4-hydrogen` multi-region `us`/`eu` via `global`, pilihan `thinking=MEDIUM`, `GEMINI_TIMEOUT_SECONDS=15`, `max_output_tokens=2048`, `ML_TIMEOUT_SECONDS=20`).
  - Naikkan `max_output_tokens` ke `2048` dan catat jumlah token `usage_metadata` bebas-PII di `ml/app/services/gemini.py`; perbarui `ml/tests/test_chat_endpoint.py`.
  - Tampilkan `CHAT_PRIVACY_NOTICE` di atas kolom pesan saat panel `ChatWidget` dibuka (`web/lib/chat-text.ts`, `web/components/catalog/chat-widget.tsx`), perbarui `web/tests/chat-widget.test.ts` & `web/e2e/chatbot-widget.spec.ts`.
  - Lulus `pytest`, `tsc`, `lint`, `npm run test:all`, dan `npm run test:e2e` (360 px) sebelum commit/push dan deploy B4/B7.

- [x] **Task 9 — Perapian widget chat mengambang ringkas, pil pertanyaan cepat, R4.10 padat, dan launcher tombol tutup (2 Desember 2026)** *(R4.1, R4.3, R4.5, R4.10, R5.1–R5.4)*
  - Perbarui `requirements.md`, `design.md`, dan `tasks.md` spec ini bersama revisi `responsive-public` Fase 3.
  - Ringkas `ChatWidget` & `web/lib/chat-text.ts`: header tanpa subjudul, gelembung pembuka `"Halo kak, mau tanya apa soal kamar?"`, 4 pil pertanyaan cepat (`>= 44 px`, langsung mengirim lalu hilang), kolom ketik 1–4 baris auto-grow + `Enter`/`Shift+Enter` + tombol kirim ikon panah `44 px` (`aria-label="Kirim"`), penghitung tampil mulai `>= 400` karakter, privasi R4.10 padat satu baris + `"Info"` (`<details>`/`<summary>`) di bawah input, dan launcher berubah menjadi tombol tutup `×` (`aria-label="Tutup chatbot"`) saat panel terbuka.
  - Perbarui unit (`web/tests/chat-widget.test.ts`) dan e2e (`web/e2e/chatbot-widget.spec.ts`, `web/e2e/responsive-public.spec.ts`), lulus `tsc`, `lint`, `npm run test:all`, `npm run test:e2e` dengan log, serta verifikasi pasca-deploy `kost-web` B7.
