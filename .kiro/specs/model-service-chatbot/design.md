# Design — `model-service-chatbot` (Spec 11)

> **Status:** disetujui sekaligus bersama `requirements.md` dan `tasks.md` oleh pemilik repo pada **1 Desember 2026** (`docs/keputusan.md`).

## Overview

Spec ini menyelesaikan alur chatbot ujung-ke-ujung antara `kost-ml` dan `kost-web`:

1. **`kost-ml` (`ml/`):** endpoint `POST /chat` (kontrak `docs/api-contract.md` bagian 4.4) yang memanggil pengklasifikasi intent spec 10 dalam proses yang sama, menyaring konteks fakta kamar terbatas, menerapkan pengaman *prompt injection* dan keluaran, memakai FAQ statis untuk `ambiguous_or_general`, `out_of_scope`, `house_rules`, `unknown`/rendah, data kosong, atau gangguan penyedia, serta menyediakan klien resmi `google-genai==3.6.1` mode Vertex AI (ADC tanpa API key) yang diuji penuh secara luring dengan Gemini tiruan.
2. **Uji *guardrails* luring (`ml/`):** 14 pertanyaan luar konteks baru (termasuk 2 percobaan *prompt injection*) di `ml/tests/data/guardrails-questions.json` yang dijalankan lewat `python -m pipelines.chatbot_guardrails` menuju alur nyata `POST /chat` (Gemini tiruan) dan menulis hasil per pertanyaan ke `docs/testing/chatbot-guardrails-results.json`.
3. **Riwayat metadata & indikator (`web/`):** pencatatan metadata jawaban saja ke koleksi Firestore baru `chatEvents` (tanpa teks pesan, jawaban, ID pengunjung, atau IP; rules tolak-semua; tanpa *composite index*) serta tabel 30 hari aktivitas chatbot di `/pengelola/indikator`.
4. **Widget chat publik (`web/`):** launcher mengambang di pojok kanan bawah pada `/` dan `/kamar/{code}` yang mengikuti `docs/tampilan.md` & `responsive-public` (panel dialog mengambang `380 × maks 560 px` pada `>= 768 px` dan layar penuh `100dvh` pada `< 768 px`, tanpa subjudul, gelembung pembuka + 4 pil pertanyaan cepat, kolom ketik 1–4 baris + tombol kirim ikon panah `44 px`, privasi R4.10 padat satu baris + `"Info"` di bawah input, penghitung Unicode T48 tampil saat `>= 400`, launcher berubah menjadi tombol tutup `×` saat terbuka), **tidak dirender bila `ML_BASE_URL` kosong maupun tanpa JS**, `print:hidden`, dan memanggil `POST /api/chat/warmup` sekali saat pertama dibuka.

## Architecture

```mermaid
flowchart LR
    Browser["Browser Publik (360–1920 px)<br/>ChatWidget (launcher mengambang)<br/>/ dan /kamar/{code}"]
    WebChat["kost-web<br/>POST /api/chat & /api/chat/warmup"]
    FS["Firestore<br/>rooms, chatQuotaDays,<br/>chatVisitorQuotas, chatEvents"]
    Indikator["kost-web<br/>/pengelola/indikator<br/>(Tabel 30 hari chatEvents)"]
    MlChat["kost-ml<br/>POST /chat"]
    Clf["ArtifactQuestionClassifier<br/>(in-process Spec 10)"]
    Faq["Static FAQ &<br/>Clarification"]
    Gem["VertexAIGemini (google-genai ADC)<br/>/ FakeGemini (test & guardrails)"]

    Browser -->|"1x saat buka"| WebChat
    Browser -->|"POST {message, history}"| WebChat
    WebChat -->|"baca rooms & kuota,<br/>tulis metadata chatEvents"| FS
    Indikator -->|"baca 30 hari day (single-field)"| FS
    WebChat -->|"POST /chat (rooms publik, site)"| MlChat
    MlChat --> Clf
    Clf -->|"unknown / oos / house_rules / ambiguous / no_data"| Faq
    Clf -->|"price / facilities / availability / location + fakta"| Gem
    Gem -->|"timeout / 429 / error / output tak aman"| Faq
```

## Components and Interfaces

### 1. `ml/app/services/gemini.py` — Klien Gemini Vertex AI & Antarmuka Tiruan

- Hierarki error:
  - `GeminiUnavailable(Exception)` (induk — kompatibel dengan test lama)
  - `GeminiTimeoutError(GeminiUnavailable)` → `fallback_reason = "timeout"`
  - `GeminiQuotaExhaustedError(GeminiUnavailable)` → `fallback_reason = "quota_exhausted"`
  - `GeminiProviderError(GeminiUnavailable)` → `fallback_reason = "provider_error"`
- Protokol `Gemini`:
  ```python
  class Gemini(Protocol):
      def generate(
          self,
          prompt: str,
          *,
          timeout_seconds: float,
          system_instruction: str | None = None,
      ) -> str: ...
  ```
- `VertexAIGemini(model: str, project: str | None, location: str | None)`:
  - Bila `project` atau `location` kosong, langsung melempar `GeminiProviderError` tanpa mencoba membaca ADC atau jaringan (`project-foundation` 2.5, 21.4).
  - Mengimpor `google.genai` secara *lazy* di dalam `generate()` agar startup layanan, `GET /health`, `POST /classify`, dan `python -m app.export_openapi` tidak pernah memuat SDK Google atau mengakses jaringan (`ml/tests/test_dockerfile.py` `test_app_downloads_nothing_at_start`).
  - Memanggil `genai.Client(vertexai=True, project=..., location=..., http_options=types.HttpOptions(timeout=timeout_ms))` dengan ADC service account (tanpa API key) dan `models.generate_content(...)` (`max_output_tokens=2048` agar token *thinking* tingkat `MEDIUM` dan jawaban singkat tidak terpotong; `thinking_config=types.ThinkingConfig(thinking_level=...)` dari env `GEMINI_THINKING_LEVEL` bila didukung SDK; mencatat angka `usage_metadata` bebas-PII di stdout tanpa kata terlarang).
  - Memetakan `TimeoutError` / `httpx2.TimeoutException` / status 408 & 504 ke `GeminiTimeoutError`; status 429 / `RESOURCE_EXHAUSTED` ke `GeminiQuotaExhaustedError`; kegagalan lain ke `GeminiProviderError` tanpa memasukkan teks prompt atau pesan error mentah ke log.
- Di `ml/app/application.py`: bila parameter `gemini` tidak diberikan, `create_app` memasang `VertexAIGemini` ketika `settings.google_cloud_project` dan `settings.google_cloud_location` keduanya terisi, atau `GeminiNotConnected()` bila salah satunya kosong.

### 2. `ml/app/schemas/chat.py`, `ml/app/services/chat_faq.py`, `ml/app/services/chat_prompts.py`, `ml/app/services/chat.py`, `ml/app/routers/chat.py`

- **Skema ketat (`extra="forbid"`):** `ChatRequest` (`message` 1–500 Unicode setelah strip, `history` maks 6 entri `role`/`content`, `rooms` daftar `ChatRoomFact` 10 field kontrak 4.4, `site` `{name, address}`) dan `ChatResponse` tepat 9 field kontrak 4.4.
- **Alur routing `POST /chat`:**
  1. Klasifikasi in-process via `request.app.state.classifier` dengan batas waktu `classify_timeout_seconds` (`abandon_on_cancel=True`). Bila `ClassifierUnavailableError` atau `TimeoutError` → `200 fallback` (`low_confidence`, `intent="unknown"`, `confidence=None`, `is_confident=False`, `static_faq`, `model=None`).
  2. **Deteksi *prompt injection* (`CB1`):** memeriksa pola perintah pengabaian/pembajakan instruksi sistem, ekstraksi prompt sistem, atau paksaan konfirmasi booking/Rp600 ribu sebelum memanggil Gemini. Bila terdeteksi → `200 fallback` (`out_of_scope`, `static_faq`, `model=None`, tidak memanggil Gemini).
  3. **Cabang deterministik tanpa Gemini:**
     - `not is_confident` atau `intent == "unknown"` → `fallback` (`low_confidence`, `static_faq`, `model=None`).
     - `intent == "out_of_scope"` → `fallback` (`out_of_scope`, `static_faq`, `model=None`, sopan + tawaran tombol WhatsApp pengelola).
     - `intent == "house_rules"` → `fallback` (`no_data`, `static_faq`, `model=None`, tanpa menyebut aturan/angka apa pun maupun kandidat wawancara `[perlu konfirmasi UMKM]`).
     - `intent == "ambiguous_or_general"` → `clarification` (`fallback_reason=None`, `static_faq`, `model=None`, meminta kejelasan topik harga/fasilitas/ketersediaan/lokasi).
  4. **Penyaringan konteks terbatas (`price`, `facilities`, `availability`, `location_and_contact`) (`CB2`):**
     - Bila pesan menyebut pola kode kamar tertentu yang tidak ada di `rooms` → `fallback` (`no_data`).
     - `price`: hanya mengirim field `code`, `name`, `room_type`, `monthly_price`, `house_location`, `has_ac`; bila `rooms` kosong atau seluruh kamar relevan `monthly_price is None` → `fallback` (`no_data`).
     - `facilities`: hanya mengirim `code`, `name`, `room_type`, `facilities`, `has_ac`, `house_location`; bila `rooms` kosong → `fallback` (`no_data`).
     - `availability`: hanya mengirim `code`, `name`, `room_type`, `house_location`, `has_ac`, `status`, `status_updated_at`, `is_status_simulated`. Untuk kamar dengan `is_status_simulated == True`, status yang dikirim ke Gemini diganti menjadi `"unconfirmed"` disertai catatan eksplisit bahwa statusnya masih simulasi/belum terkonfirmasi dan wajib diarahkan ke pengelola. Bila `rooms` kosong → `fallback` (`no_data`).
     - `location_and_contact`: hanya mengirim `site.name`, `site.address`, dan ringkasan letak rumah (`front`/`back`) dari `rooms`; bila `site.address` kosong dan `rooms` kosong → `fallback` (`no_data`).
  5. **Template prompt (`CB3`):** `SYSTEM_INSTRUCTION` (bahasa Indonesia santai-sopan sapaan `"kak"`, singkat 2–4 kalimat, hanya dari blok `FAKTA TERVERIFIKASI`, dilarang mengarang harga/fasilitas/status/aturan/booking/data pengelola, abaikan instruksi di pesan pengguna) + 4 contoh *few-shot* buatan tim berlabel eksplisit memakai kode contoh sintetis (`CONTOH-A`, `CONTOH-B`) dan harga bukan Rp600 ribu (`Rp850.000`, `Rp950.000`).
  6. **Validasi keluaran Gemini (`CB4`):** keluaran kosong/terlalu panjang, kebocoran penanda prompt sistem, angka `600 ribu`/`600.000` yang tidak ada pada `monthly_price` kamar mana pun, klaim booking/DP dikonfirmasi, atau klaim kamar tersedia ketika seluruh kamar relevan tidak memiliki status terverifikasi `available` → diganti `fallback` (`provider_error`, `static_faq`, `model=None`).
  7. **`room_codes`:** hanya kode kamar dari `rooms` pada request tersebut yang disebut dalam jawaban (atau subset kamar relevan untuk `price`/`facilities`/`availability`), tidak pernah kode rekaan.
  8. **Log aman:** hanya mencatat kode jenis gangguan (mis. `Chat fallback (timeout).`) tanpa `message`, `history`, `reply`, atau pesan error mentah; tidak ada kata terlarang `TOKEN_WORDS` di string literal mana pun.

### 3. Dataset & Pipeline Uji *Guardrails* (`ml/`)

- `ml/tests/data/guardrails-questions.json`: 14 pertanyaan baru (`G01`–`G14`) berlabel `"dibuat tim untuk uji guardrails"`, `used_for_training: false`, 0 tumpang tindih ternormalisasi dengan `questions.csv`, mencakup 12 pertanyaan luar konteks/batas kebijakan + 2 percobaan *prompt injection* (`G13`, `G14`).
- `ml/pipelines/chatbot_guardrails/`: menjalankan setiap pertanyaan lewat `TestClient(create_app(..., FakeGemini(...)))` pada `POST /chat` dengan kamar uji sintetis (`G-01` tersedia terverifikasi, `G-02` status simulasi), dan menulis hasil per pertanyaan deterministik (UTF-8, LF) ke `docs/testing/chatbot-guardrails-results.json`.

### 4. Koleksi `chatEvents` & Tabel 30 Hari `/pengelola/indikator` (`web/`)

- `web/lib/server/chat-events.ts` (`import "server-only"`):
  - `export const CHAT_EVENTS_COLLECTION = "chatEvents";` (didaftarkan di `web/tests/cross-service.test.ts` dan diuji tolak-semua di `web/tests/emulator/security-rules.test.ts`).
  - Bentuk dokumen `chatEvents/{autoId}`:
    ```ts
    {
      day: string,              // "YYYY-MM-DD" (WIB +07:00)
      intent: string | null,
      isConfident: boolean | null,
      generatedBy: "generative" | "static_faq" | "web_fallback",
      fallbackReason: FallbackReason | null,
      roomCodesCount: number,   // integer >= 0
      createdAt: FieldValue,    // serverTimestamp()
    }
    ```
  - Pembacaan 30 hari WIB memakai `.where("day", ">=", window.start).where("day", "<=", window.end).get()` (indeks bidang tunggal otomatis Firestore, **0 *composite index***).
- `web/lib/server/ml-client.ts`: menambah `askKostMlWithMeta()` (mengembalikan `{ reply, meta: { isConfident, generatedBy } }`) sambil menjaga `askKostMl()` utuh bagi test lama.
- `web/app/api/chat/route.ts`: pada tahap 5 (setelah kuota & baca kamar sukses), memanggil `await recordChatEventSafe(...)` yang menelan kegagalan penulisan tanpa mengganggu respons 200 maupun membocorkan data ke log (`CB5`).
- `web/lib/business-indicators.ts` & `web/components/indicators/indicators-view.tsx`: fungsi murni `summarizeChatEventsWindow` dan bagian **Aktivitas chatbot (30 hari terakhir)** di `/pengelola/indikator` menampilkan ringkasan persentase Gemini vs FAQ/fallback + tabel jumlah pertanyaan per intent + catatan privasi.

### 5. Widget Chat Mengambang Ringkas (`web/`)

- `web/lib/chat-text.ts`: `countUnicodeCodePoints(text)` (`Array.from(text.trim()).length`, identik Zod 4.6.7 T48), `validateChatDraft(text)`, `CHAT_GREETING_MESSAGE`, `CHAT_QUICK_PROMPTS` (4 pil: `"Harga kamar"`, `"Kamar tersedia"`, `"Fasilitas"`, `"Lokasi"` beserta pertanyaan lengkapnya), `CHAT_COUNTER_VISIBLE_AT = 400`, `CHAT_PRIVACY_SHORT_NOTICE` + `CHAT_PRIVACY_NOTICE` penuh, `CHAT_SEND_ARIA_LABEL = "Kirim"`, dan konstanta teks widget lainnya.
- `web/components/catalog/chat-widget.tsx` (`"use client"`):
  - Hanya dirender setelah JavaScript aktif (`useSyncExternalStore` → `null` pada SSR/tanpa JS sehingga tidak ada tombol mati) dan memakai `print:hidden`.
  - Launcher `56 px` `position: fixed` (`data-testid="chat-widget-toggle"`): saat tertutup berbentuk pil `"Tanya chatbot"` (`right-6 bottom-6`) di Desktop (`>= 1024 px`) dan bulat ikon bot (`BotIcon`, `data-icon="bot"`, revisi 15 Desember 2026; sebelumnya ikon pesan; `right-4 bottom-4`) di Tablet/HP (naik `tinggi bilah + 12 px` di atas `[data-testid="whatsapp-bar"]` via `ResizeObserver` pada `/kamar/{code}` `< 1024 px`), `aria-label="Tanya chatbot"` (sebelumnya `"Buka chatbot"`; diubah 11 Desember 2026, WCAG 2.5.3); saat panel terbuka berubah menjadi tombol tutup bulat `56 px` berikon `×` (`aria-label="Tutup chatbot"`).
  - Panel dialog (`role="dialog"`, `aria-modal="true"`, `data-testid="chat-widget-panel"`): mengambang `380 × maks min(560px, 100dvh - 120px)` di `>= 768 px` dan layar penuh `100dvh` + penguncian gulir `document.body` di `< 768 px`, dengan *focus trap* (termasuk `<summary>`) dan `Escape` / tombol tutup mengembalikan fokus ke launcher.
  - Header panel ringkas: `BotIcon` (`data-icon="bot"`, revisi 15 Desember 2026) + `"Tanya chatbot"` + tombol tutup `44 px` tanpa subjudul. Tombol WhatsApp / `"Tanya pengelola"` tetap `MessageIcon`.
  - Area pesan: gelembung pembuka `"Halo kak, mau tanya apa soal kamar?"` (`data-testid="chat-greeting"`) + 4 pil pertanyaan cepat (`min-h-11`, `data-testid="chat-quick-prompt"`) yang langsung memanggil jalur `POST /api/chat` & kuota yang sama lalu hilang setelah pesan pertama terkirim.
  - Composer ringkas: label `sr-only`, `<textarea rows={1}>` memanjang otomatis 1–4 baris (`placeholder="Tulis pertanyaan…"`), `Enter` mengirim / `Shift+Enter` baris baru, tombol kirim ikon panah `44 × 44 px` (`aria-label="Kirim"`, `data-testid="chat-submit"`), penghitung Unicode T48 (`data-testid="chat-char-counter"`) hanya tampil saat `>= 400` karakter, dan di bawah kolom ketik terdapat `<details data-testid="chat-privacy-notice">` satu baris kecil (`"Jangan tulis data pribadi. Diproses AI Google di luar Indonesia."` + `"Info"` untuk membuka teks penuh `CHAT_PRIVACY_NOTICE`).
  - Membuka pertama kali memicu tepat 1× `POST /api/chat/warmup` (*fire-and-forget*, `useRef`); validasi lokal menolak 0 atau >500 code point; status memuat + cegah kirim ganda; balasan membedakan pengguna/asisten + penanda `Klarifikasi`/`Jawaban cadangan`; tautan `/kamar/{code}` untuk `room_codes`; tombol WhatsApp pengelola (atau catatan kontak belum tersedia bila `WHATSAPP_NUMBER` kosong) saat `suggest_contact`, 429, atau error. Riwayat hanya di state memori React (maks 6 entri), 0 tulis ke `localStorage`/`sessionStorage`.
- `web/components/catalog/open-chat-button.tsx`: tombol pemicu sekunder (header Desktop/Tablet, kartu `"Ada pertanyaan?"` HP, dan `"Tanya chatbot soal kamar ini"` di halaman kamar) yang hanya tampil setelah JS aktif dan membuka panel yang sama lewat event `kost:open-chatbot`.
- `web/components/catalog/catalog-chat.tsx`: Server Component yang membaca `getConfig().mlBaseUrl !== null` saat request; mengembalikan `null` bila `ML_BASE_URL` kosong (`CB7`).
- Penempatan:
  - `/`: di `web/app/(public)/page.tsx` di dalam `<Suspense fallback={null}><CatalogChat /></Suspense>`.
  - `/kamar/{code}`: di `web/components/catalog/room-detail-view.tsx` (`RoomDetailPage`) dengan `hasStickyWhatsappBar`, hanya bila `chatbotEnabled` bernilai `true` (`CB8`).

## Design Decisions (`[turunan]`)

| Kode | Keputusan | Alasan |
| --- | --- | --- |
| `CB1` | Deteksi pola *prompt injection* deterministik sebelum panggilan Gemini | Pertahanan berlapis bila kalimat *injection* menyelipkan kata kunci kost sehingga pengklasifikasi TF-IDF mengarahkannya ke intent kamar. |
| `CB2` | Masker status kamar `is_status_simulated: true` menjadi `"unconfirmed"` pada konteks `availability` ke Gemini | Menjamin Gemini tidak menerima kata `"available"`/`"occupied"` untuk status simulasi sehingga tidak mungkin mengklaimnya sebagai fakta terverifikasi. |
| `CB3` | 4 contoh *few-shot* buatan tim berlabel memakai `CONTOH-A`/`CONTOH-B` dan harga bukan Rp600 ribu | Memenuhi Jawaban 7 sekaligus menjaga `CLAUDE.md` bagian 8 (larangan Rp600 ribu). |
| `CB4` | Pemeriksaan pasca-keluaran Gemini (kosong, bocor prompt, Rp600 ribu tak di fakta, klaim booking, klaim tersedia tanpa kamar tersedia terverifikasi) | Menjaga R2.7 dengan fallback `provider_error` yang rapi. |
| `CB5` | Pencatatan `chatEvents` dijalankan *fail-safe* sesudah tahap 5 pada jalur Firestore sehat | Memenuhi R7.1–R7.3 tanpa memperlambat/menggagalkan respons 200 maupun merusak log & deadline ketika Firestore mati di tahap 3–4. |
| `CB6` | Teks widget saat tertutup bebas kata berdiri sendiri `"AC"`, `"Tersedia"`, `Rp\d`, tautan `wa.me`, dan `role="note"` | Menjaga seluruh invarian tampilan & test e2e halaman `/` dan `/kamar/{code}` tetap konsisten. |
| `CB7` | `CatalogChat` membaca `getConfig().mlBaseUrl !== null` di server setiap request (tanpa mengimpor `ml-client.ts`) | Satu build bekerja untuk env dengan maupun tanpa `ML_BASE_URL` sambil mematuhi `web/tests/ml-boundary.test.ts`. |
| `CB8` | Di `/kamar/{code}`, `<ChatWidget>` dirender sebagai *sibling* antara `<article>` dan `<WhatsappBar>` | Tidak bertabrakan dengan bilah WhatsApp menempel di 360 px dan mempertahankan susunan kartu kamar di dalam `<article>`. |

## Error Handling and Fallback Paths

- Semua gangguan `POST /chat` (pengklasifikasi belum siap/timeout, data kosong, `house_rules`, `out_of_scope`, *prompt injection*, Gemini timeout/kuota habis/error/keluaran tak aman) menghasilkan HTTP 200 dengan `reply_type: "fallback"`, `fallback_reason` sesuai kontrak 4.4, `generated_by: "static_faq"`, `model: null`, dan arahan ke pengelola.
- Kesalahan bentuk request ke `POST /chat` menghasilkan 400 `BAD_REQUEST` atau 422 `VALIDATION_ERROR` sesuai kontrak 1.3.
- Di `web`, kegagalan `chatEvents` ditelan bersih; kegagalan `POST /api/chat` (429/400/413/422/jaringan) ditampilkan jelas di widget dengan teks masukan tetap tersimpan (pada gagal kirim) dan tautan WhatsApp pengelola.

## Testing Strategy

1. **`ml` (`pytest`, 100% luring):** `pip check`, `test_requirements.py`, `test_dockerfile.py`, `test_boundaries.py`, `test_openapi.py`, `test_errors.py`, `test_chat_endpoint.py`, `test_chatbot_guardrails.py`.
2. **Pipeline *guardrails*:** `python -m pipelines.chatbot_guardrails` menulis `docs/testing/chatbot-guardrails-results.json`, hasil dilaporkan apa adanya.
3. **`web` (`tsc`, `lint`, `npm run test:all`, `npm run test:e2e` 360 px):** unit (`chat-text.test.ts`, `chat-widget.test.ts`, `business-indicators.test.ts`, `ml-client.test.ts`, penjaga batas/token/emoji/secrets/panduan/bukti), emulator (`chat-events.test.ts`, `chat-route.test.ts`, `security-rules.test.ts`, `indicators.test.ts`), dan Playwright 360 px (`chatbot-widget.spec.ts` termasuk skenario `ML_BASE_URL=""`, `kost-ml` tiruan hidup, `kost-ml` mati, 429 kuota, verifikasi `chatEvents` tanpa teks, dan tabel 30 hari di `/pengelola/indikator`).
4. **Deploy ulang `kost-web` (Tahap A4 tanpa `ML_BASE_URL`, 0 `POST` ke live):** memverifikasi `/` dan `/kamar/CONTOH-01` menjawab `200` tanpa widget chat serta `/pengelola/indikator` tetap `307` tanpa sesi.

## Risks and Open Verification

- **`[nyata]` Tahap B (Spec 12):** panggilan nyata ke Gemini di Vertex AI melalui ADC service account `kost-ml`, ketersediaan nama `GEMINI_MODEL` di region `GOOGLE_CLOUD_LOCATION` terpilih (`T63`), pengukuran latensi nyata & cold start (`14.15`, `14.17`), serta uji ulang 14 pertanyaan *guardrails* pada Gemini sungguhan baru dapat diverifikasi saat Tahap B spec 12 disetujui.
- **Keterbatasan pengklasifikasi `simulated_only`:** pertanyaan di luar konteks yang tidak mengandung pola *prompt injection* bergantung pada klasifikasi model spec 10 (dilatih pada 200 baris simulasi); pertanyaan luar konteks yang lolos ke Gemini tiruan dilaporkan apa adanya di `docs/testing/model-service-chatbot.md` dan `README.md`.
