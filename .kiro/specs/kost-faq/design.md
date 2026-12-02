# Design — Spec `kost-faq`

## Overview

Spec `kost-faq` menambahkan pengelolaan FAQ terverifikasi dari pengelola ke dalam katalog online Kost Umik Susi, menghubungkannya ke halaman publik `/biaya-dan-aturan`, panel pengelola `/pengelola/faq`, endpoint `POST /chat` di `kost-ml`, serta skrip Admin SDK satu kali `web/scripts/seed-from-interview.ts` untuk mengisi data hasil wawancara Desember 2026 secara aditif tanpa menimpa data yang sudah ada.

## Architecture & Components

### 1. Model Data Firestore

- **Koleksi baru `faqEntries`:**
  - ID dokumen: auto-ID Firestore (`collection.doc()`), sehingga teks pertanyaan atau topik dapat diubah pengelola tanpa mengubah ID dokumen.
  - Field:
    - `topic: FaqTopic` (daftar tertutup 15 nilai: `jenis_kost`, `sekamar_berdua`, `jam_malam`, `tamu`, `merokok`, `hewan`, `survei`, `akses`, `pembayaran`, `jaminan`, `fasilitas`, `keamanan`, `layanan`, `listrik`, `lainnya`)
    - `question: string` (`1..200` karakter Unicode setelah `trim()`)
    - `answer: string` (`1..600` karakter Unicode setelah `trim()`)
    - `status: "draft" | "verified"`
    - `active: boolean`
    - `sourceNote: string` (`0..200` karakter setelah `trim()`)
    - `updatedAt: Timestamp` (`serverTimestamp()`)
  - **Tanpa composite index:** pembacaan memakai `getDb().collection("faqEntries").get()`, lalu penyaringan (`status === "verified" && active === true`) dan pengurutan deterministik (urutan 15 topik baku, lalu `question` alfabetis `id-ID`, lalu `id`) dilakukan di memori.
  - **Security rules:** `firestore.rules` sudah menolak seluruh baca/tulis klien (`allow read, write: if false`). Tidak ada perubahan rules.
- **Perluasan opsional `siteSettings/kostProfile` (aditif tanpa migrasi):**
  - Menambah 3 key pada `KOST_PROFILE_FACILITY_OPTIONS` (`web/lib/schemas/kost-profile.ts`, 8 → 11 opsi):
    - `shared_wifi` → `fac_share_wifi` (pada `web/lib/price-estimate.ts` dihitung `roomFacSet.has("wifi") || sharedFacSet.has("shared_wifi") ? 1 : 0`)
    - `cctv` → `fac_share_cctv`
    - `gate_key` → `fac_share_kunci_gerbang`
  - Ketiga kolom tersebut sudah terdapat pada `binary_fac` artefak model aktif v4 (`ml/artifacts/price-model-meta.json`).

### 2. Kontrak API (`docs/api-contract.md` v0.8)

- **`POST /api/visits` (bagian 2.6):** `page` menerima `"katalog" | "kamar" | "biaya_dan_aturan"`. Untuk `"biaya_dan_aturan"`, `room_code` dan `filters` dilarang.
- **`POST /chat` (bagian 4.4):** field opsional `faq` berupa array maksimal `30` objek ketat `{ topic, question, answer }`. `kost-web` hanya mengirim entri `verified` dan `active`.

### 3. Alur Chatbot di `kost-ml`

- **`ml/app/schemas/chat.py`:** `FaqTopic`, `ChatFaqFact(ContractModel)`, dan `ChatRequest.faq` (default `[]`, `max_length=30`).
- **`ml/app/services/chat_faq_match.py`:**
  - `select_relevant_faq(message, intent, faq, max_entries=6)`:
    - Memetakan tiap topik dari 15 topik tertutup ke daftar kata kunci/frasa bahasa Indonesia (mis. `hewan` → `kucing`, `anjing`, `peliharaan`, `hewan`, `binatang`; `jam_malam` → `jam malam`, `pulang malam`, `gerbang`, `kunci`, `24 jam`; dst.).
    - Menghitung kecocokan kata kunci topik + irisan token isi (di luar *stopword* umum) terhadap `question` dan `answer` pada `request.faq`.
    - Hanya memilih entri dengan skor kecocokan > 0 (dibatasi `max_entries=6`).
- **`ml/app/services/chat.py`:**
  - Urutan pemeriksaan deterministik sebelum Gemini:
    1. Klasifikasi tersedia (`classification is not None`).
    2. `is_prompt_injection(message)` → `OUT_OF_SCOPE_REPLY`.
    3. `is_sensitive_data_request(message)` → `PRIVACY_REFUSAL_REPLY` (diperluas mencakup permintaan nomor rekening, `no rek`, `norek`, bank + transfer/nomor, foto bukti bayar/transfer/struk, selain kredensial dan data penghuni; tanpa memblokir `"ada DP?"` atau `"harga bisa dinego?"`).
    4. `not is_confident or intent == "unknown"` → `LOW_CONFIDENCE_REPLY` (**Opsi A**, patuh aturan 5 intent; *guardrails* `14/14` tetap 100%).
    5. `intent == "out_of_scope"` → `OUT_OF_SCOPE_REPLY`.
    6. `intent == "ambiguous_or_general"` → `CLARIFICATION_REPLY`.
    7. `intent == "house_rules"`: panggil `select_relevant_faq`; bila kosong → `HOUSE_RULES_REPLY` (`fallback_reason="no_data"`, tanpa Gemini). Bila tidak kosong → bangun konteks khusus `house_rules` hanya berisi `site_name` dan `faq` relevan, kirim ke Gemini.
    8. `intent in {"price", "facilities", "availability", "location_and_contact"}`: pertahankan aturan fakta kamar/situs yang ada + sertakan `relevant_faq` (jika ada) di dalam `context["faq"]`.
  - Penjaga keluaran pasca-Gemini (`_is_safe_generated_reply`): ditambah penolakan bila keluaran menyebut nomor rekening, bukti bayar/transfer, atau deret `>= 10` digit angka.
  - `_extract_reply_room_codes`: untuk `house_rules`, kembalikan `[]` kecuali ada kode kamar yang disebut eksplisit.

### 4. Komponen `kost-web`

- **Skema & konstanta:** `web/lib/schemas/faq.ts` (murni tanpa `lib/server`, berisi 15 topik, label Indonesia, batas konstanta, skema Zod, `groupFaqByTopic`, `normalizeFaqKey`).
- **Repositori server:** `web/lib/server/faq.ts` (`import "server-only";`, seluruh baca/tulis melalui `firestoreRead`/`firestoreWrite`) dan loader per request `web/lib/server/faq-page.ts` (`cache()` + `await connection()`).
- **Revalidasi:** `revalidateAfterFaqChange()` di `web/lib/server/revalidate.ts` merevalidasi `/`, `/biaya-dan-aturan`, dan layout `/pengelola`.
- **Panel pengelola `/pengelola/faq`:**
  - `web/app/pengelola/(panel)/faq/page.tsx` (`AdminGate` dalam `<Suspense>`, 1 kolom maks `480 px`).
  - `web/components/panel/faq-manager.tsx` (tambah, ubah inline, verifikasi/draf, nonaktifkan/aktifkan kembali).
  - 4 Server Action di `web/app/pengelola/(panel)/actions.ts` (`createFaqEntryAction`, `updateFaqEntryAction`, `setFaqVerificationAction`, `setFaqActiveAction`), semua dibungkus `adminAction(..., revalidateAfterFaqChange)`.
  - Tautan ditambahkan di `PanelHeader` dan `DashboardView`.
- **Halaman publik `/biaya-dan-aturan` & tautan kondisional:**
  - `web/app/(public)/biaya-dan-aturan/page.tsx` (`generateMetadata`, `CatalogHeader`, `VisitTracker page="biaya_dan_aturan"`, `PublicFaqView`, `ChatWidget` bila `mlBaseUrl` aktif).
  - `web/components/catalog/public-faq-link.tsx`: async Server Component di dalam `<Suspense fallback={null}>` yang merender tautan ke `/biaya-dan-aturan` **hanya** bila `loadPublicFaqEntries().length > 0`, ditempatkan di `/` (katalog) dan `/kamar/[code]` (halaman kamar).
- **Chatbot web:** `web/app/api/chat/route.ts` membaca `listPublicFaqEntries()` (degradasi aman ke `[]` jika gagal) dan meneruskannya lewat `web/lib/server/ml-client.ts` (allowlist `topic`, `question`, `answer`, maks `30` entri).

### 5. Skrip Admin SDK (`web/scripts/seed-from-interview.ts`)

- Logika rencana & eksekusi dipisahkan ke `web/scripts/interview-seed.ts` agar dapat diuji langsung terhadap emulator di Vitest.
- Menjaga aturan `rooms-repository-guard.test.ts` (seluruh perubahan kamar tetap memakai `updateRoom()` dari `web/lib/server/rooms.ts`).
- Mode `--dry-run` mencetak ringkasan lengkap tanpa menulis apa pun.
- Menolak proyek sungguhan bila `GOOGLE_APPLICATION_CREDENTIALS` terisi (`keyFileRefusal`).

## Error Handling & Fallbacks

- Firestore mati di `/biaya-dan-aturan` → kartu `role="alert"` dengan tautan muat ulang & kembali ke katalog.
- Firestore mati saat membaca FAQ di `/` atau `/kamar/[code]` → tautan FAQ tidak tampil; halaman katalog/kamar tetap bekerja normal.
- Firestore mati saat membaca FAQ di `POST /api/chat` → `faq: []`, pertanyaan fakta kamar tetap dilayani.
- `kost-ml` mati → `/biaya-dan-aturan` dan `/pengelola/faq` tidak pernah mengimpor `ml-client.ts` dan tetap bekerja penuh.

## Testing Strategy

- **ML (`pytest`):** validasi 422 batas FAQ, FAQ dipakai pada `house_rules` & intent lain, FAQ kosong fallback, aturan tidak di FAQ tidak dikarang, penolakan permintaan rekening & bukti bayar (input + output guard), `test_openapi.py`, `test_chatbot_guardrails.py`, `test_boundaries.py`.
- **Web unit (`vitest`):** skema FAQ, pengelompokan & normalisasi, tampilan publik `/biaya-dan-aturan`, `ml-client` pengiriman `faq`, pemetaan 3 key baru `kostProfile` di `price-estimate`, `dashboard-view`, `manager-guide`, `revalidate`, `panel-actions-guard`, `panel-pages-guard`, `ml-boundary`, `structure`.
- **Web emulator (`vitest`):** repositori `faqEntries`, `panel-actions` (4 action FAQ baru otomatis diuji tanpa sesi), `seed-interview` (`--dry-run`, idempoten 2× run, tidak menimpa data ada, tidak menyentuh rumah depan/simulasi/harga/status).
- **Web E2E (`playwright`):** `/biaya-dan-aturan` pada `360 px` & `1280 px`, tautan kondisional di `/` & `/kamar/[code]`, panel `/pengelola/faq` (tambah/ubah/verifikasi/nonaktifkan), serta chatbot memakai FAQ dengan `kost-ml` tiruan.
