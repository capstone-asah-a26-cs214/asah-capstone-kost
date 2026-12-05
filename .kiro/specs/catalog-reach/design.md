# Design — catalog-reach

> **Status:** disetujui pemilik repo, 5 Desember 2026, sekaligus dengan requirements dan tasks.
>
> **Rujukan:** `requirements.md` spec ini; `CLAUDE.md` bagian 4, 5, 7, 11; `docs/api-contract.md` 0.20.

## 1. Komponen yang disentuh

| Bagian | Berkas | Requirement |
| --- | --- | --- |
| Skema | `web/lib/schemas/room.ts` (`availableFromSchema`, `setRoomStatusActionSchema`) | R2 |
| Fungsi murni | `web/lib/available-from.ts` (rentang, berlaku, format), `web/lib/room-completeness.ts`, `web/lib/similar-rooms.ts` | R1, R2, R3, R4 |
| Repositori | `web/lib/server/rooms.ts` (`setRoomStatus`, `reactivateRoom`, `PublicRoom`, `AdminRoom`, `listSitemapRooms`) | R2, R3, R6 |
| Dashboard | `web/lib/server/room-dashboard.ts`, `web/components/dashboard/dashboard-view.tsx` | R1, R3.4 |
| Panel | `web/components/rooms/status-control.tsx`, `web/app/pengelola/(panel)/kamar/[code]/page.tsx`, `actions.ts` | R2 |
| Publik | `room-card.tsx`, `room-detail-view.tsx`, `similar-rooms.tsx`, `app/(public)/kamar/[code]/page.tsx`, `app/(public)/page.tsx` | R3, R4, R7, R8 |
| SEO | `web/app/sitemap.ts`, `web/app/robots.ts`, `web/lib/server/json-ld.ts`, `web/components/catalog/json-ld.tsx` | R6, R7 |
| Konfigurasi | `web/lib/server/config.ts`, `web/.env.example` | R8 |
| Chatbot `web` | `web/lib/server/ml-client.ts` (`MlRoom.available_from`) | R5.2 |
| Chatbot `ml` | `ml/app/schemas/chat.py`, `ml/app/services/knowledge_base.py`, `chat.py`, `chat_prompts.py` | R5 |
| Skrip baca-saja | `web/scripts/report-room-completeness.ts` | Laporan live |
| e2e | `web/e2e/catalog-reach.spec.ts`, `responsive-public.spec.ts`, `rooms-panel.spec.ts`, `room-detail.spec.ts` | R1–R4, R10 |

## 2. Model data

`rooms/{code}` mendapat satu field opsional:

| Field | Tipe | Arti |
| --- | --- | --- |
| `availableFrom` | string `YYYY-MM-DD` atau `null` | Tanggal kamar terisi diperkirakan kosong lagi (WIB). Hanya ditulis oleh `setRoomStatus` dan `reactivateRoom`. |

- Dokumen lama tanpa field ini dibaca sebagai `null`. Tidak ada migrasi.
- Field ini **tidak** masuk `roomStateSchema` atau isi form "Data kamar", karena ia bagian dari status.
- **Bentuk publik:** `PublicRoom.availableFrom` berisi tanggal tersedia yang berlaku (R3.3), dihitung di `toPublicRoom` dengan `wibDate(new Date())`. `getPublicRoom` dan `listPublicRooms` membaca per request, jadi tanggal yang sudah lewat langsung hilang tanpa penulisan.
- **Bentuk pengelola:** `AdminRoom.availableFrom` berisi nilai mentah yang tersimpan, karena dashboard perlu melihat tanggal yang sudah lewat.

## 3. Aturan tanggal (`web/lib/available-from.ts`)

- `isCalendarDate(text)`: memeriksa pola `^\d{4}-\d{2}-\d{2}$` dan tanggal kalender yang ada (dibandingkan bolak-balik dengan `Date.UTC`).
- `availableFromRange(today)` mengembalikan `{ min: today, max: today + 6 bulan kalender }`. Tanggal yang tidak ada di bulan tujuan dibulatkan ke hari terakhir bulan itu, misalnya 31 Agustus + 6 bulan = 28 atau 29 Februari **[turunan CR2]**.
- `effectiveAvailableFrom({ status, statusSource, availableFrom }, today)`: tanggal bila status `occupied`, `statusSource !== "simulated"`, dan `availableFrom >= today`; selain itu `null`.
- `isExpiredAvailableFrom(...)`: status `occupied` dengan tanggal `< today`.
- `formatAvailableFrom(date)` memberi "12 Januari 2027"; `formatAvailableFromShort(date)` memberi "12 Jan 2027", dengan U+00A0 antara hari dan bulan. Keduanya dibaca dalam UTC dari tanggal kalender, memakai pola `calendarDayParts`.
- Teks: `AVAILABLE_FROM_PREFIX = "Tersedia mulai"`, `AVAILABLE_FROM_FIELD_LABEL = "Tersedia mulai (opsional)"`.

`today` selalu dihitung di server dengan `wibDate()` (`lib/server/day.ts`). Fungsi di atas murni, jadi juga dipakai form klien dengan `today` dari server.

## 4. Status dan tanggal (R2)

- `setRoomStatusActionSchema = { code, status, availableFrom?: string | null }`.
  - Tanggal ikut divalidasi format.
  - `superRefine` menolak tanggal yang dikirim bersama status selain `occupied` (R2.8).
- `setRoomStatus(code, status, availableFrom = null)` bekerja di dalam transaksi yang sama:
  1. hitung `today = wibDate(new Date())`;
  2. periksa rentang tanggal (R2.7) dan lempar `VALIDATION_ERROR` dengan `fieldErrors.availableFrom`;
  3. tulis `availableFrom: status === "occupied" ? date : null` bersama `status`, `statusUpdatedAt`, dan `updatedAt`.

  Peristiwa status (`roomStatusEvents`) tidak berubah bentuknya.
- `reactivateRoom` menambah `availableFrom: null`.
- **`StatusControl`:**
  - menerima `availableFrom` (nilai tersimpan), `min`, dan `max`;
  - isian `type="date"` hanya tampil saat "Terisi" dipilih;
  - tinggi minimal 44 px;
  - nilai kosong dikirim sebagai `null`.

## 5. Kartu kelengkapan dan pengingat (R1, R3.4)

- `roomCompletenessIssues(rooms, now)` mengembalikan `Array<{ code, reasons: CompletenessReason[] }>`.
  - Alasan: `no_photo`, `no_size`, `no_facilities`, `stale`.
  - Labelnya diekspor sebagai konstanta: "Belum ada foto", "Ukuran belum diisi", "Fasilitas belum diisi", "Belum diperbarui lebih dari 30 hari".
  - Hanya kamar aktif yang bukan simulasi **[turunan CR1]**.
- `expiredAvailableFromRooms(rooms, today)` mengembalikan `Array<{ code, availableFrom }>`, untuk kamar aktif yang bukan simulasi.
- `DashboardSummary` mendapat `incompleteRooms` dan `expiredAvailability`. `summarizeDashboard(rooms, computedAt)` menghitung `today` dengan `wibDate(computedAt)`.
- `DashboardView` menampilkan:
  - kartu `data-testid="completeness-card"` dengan daftar `data-testid="completeness-row"`;
  - pengingat `data-testid="expired-available-from"` hanya bila ada.

  Teksnya menghindari kata "Tersedia" yang berdiri sendiri (`dashboard.spec.ts`).

## 6. Halaman publik (R3, R4)

- **Kartu:** baris `data-testid="card-available-from"` di bawah baris fakta, "Tersedia mulai 12 Jan 2027".
- **Detail:** `data-testid="available-from"` di bawah status, "Tersedia mulai 12 Januari 2027".
- **Kamar mirip:** `similarRooms(base, rooms, limit = 3)` adalah fungsi murni.
  - Penyaring dan urutan sesuai R4.2 dan R4.3.
  - Kamar mandi dalam dibaca dari label `PRIVATE_BATHROOM_LABEL` di `PublicRoom.facilities` **[turunan CR3]**.
- Komponen server `SimilarRoomsSection`:
  - memanggil `loadPublicRooms()` hanya bila status kamar `occupied` atau `unconfirmed`;
  - dibungkus `Suspense fallback={null}`;
  - galat baca menghasilkan `null` (R4.6);
  - menampilkan `RoomCard` di bagian `aria-labelledby` berjudul "Kamar lain yang mirip" (`data-testid="similar-rooms"`).
- **Catatan baca:** halaman detail kamar terisi atau belum terkonfirmasi kini membaca Firestore dua kali (`loadPublicRoom` dan daftar publik). Ini pengecualian sadar terhadap `public-catalog` 18.7 **[turunan CR9]**. Kamar tersedia tetap sekali baca.

## 7. Chatbot (R5, kontrak 0.20)

- **`web`:** `MlRoom.available_from = room.availableFrom`, yang sudah berupa tanggal yang berlaku.
- **`ml`, skema:** `ChatRoomFact.available_from: date | None = None`. Format yang salah ditolak 422 oleh pydantic.
- **`ml`, `knowledge_base`:**
  - `wib_today()` (UTC+7 tetap) dan `soon_available_date(room, today=None)` sesuai R5.3;
  - `format_date_id(date)` memberi "12 Januari 2027";
  - potongan kamar ditambah " Kamar {kode} tersedia mulai {tanggal}.";
  - ringkasan ketersediaan ditambah " Segera tersedia: Kamar A-2 tersedia mulai ...", dan `room_codes` ringkasan itu ikut memuat kode kamar tersebut;
  - penghitungan "Terisi: N kamar" tidak berubah.
- **`ml`, `chat.py`:**
  - `_retrieval_plan` tidak membuang potongan kamar yang segera tersedia;
  - `names_unavailable_room` menganggap kamar segera tersedia aman hanya bila setiap kalimat yang menyebut kodenya memuat tanggalnya dan tidak memuat `_AFFIRMATIVE_AVAILABLE_PATTERN`. Tanggal dianggap ada bila angka hari dan nama bulannya muncul, nama bulan lengkap atau tiga huruf;
  - `_extract_reply_room_codes.may_name` ikut menerima kamar segera tersedia;
  - `ensure_asked_room_status` memakai `status_sentence(room)`, yang memberi "Status kamar X: terisi, tersedia mulai 12 Januari 2027." untuk kamar seperti itu.
- **`ml`, `chat_prompts.py`:**
  - aturan 12 diberi pengecualian: kamar dengan `tersedia_mulai` boleh disebut hanya sebagai "segera tersedia mulai {tanggal}", tidak pernah sebagai tersedia sekarang;
  - `_room_fact` menambah `tersedia_mulai` bila berlaku.
- **Jalur hitung:** tidak berubah **[turunan CR5]**.
- **Urutan deploy:** `kost-ml` lebih dulu, karena `kost-ml` lama menolak field tak dikenal dengan 422.

## 8. Sitemap, robots, JSON-LD, verifikasi (R6–R8)

- **`app/sitemap.ts`:**
  - `await connection()`; `base = getConfig().publicBaseUrl`;
  - `listSitemapRooms()` (baru di `rooms.ts`) mengembalikan `{ code, updatedAt }` untuk kamar publik yang datanya bukan simulasi;
  - `listPublicFaqEntries()` untuk `/biaya-dan-aturan`;
  - setiap baca dibungkus try/catch. Bila gagal, entri itu dilewati dan satu baris log dicatat (`sitemap_partial source=rooms|faq`).
- **`app/robots.ts`:** `await connection()` dan `sitemap: ${base}/sitemap.xml`.
- **`lib/server/json-ld.ts`:**
  - `serializeJsonLd(value)`;
  - `homeJsonLd({ baseUrl, name, address })`;
  - `roomJsonLd(room, baseUrl)`. Gambar memakai `/foto/{kode}/{id}/large.webp` sebagai URL penuh **[turunan CR10]**.
- **`components/catalog/json-ld.tsx`:** `<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />`. Ini satu-satunya pemakaian `dangerouslySetInnerHTML`, dengan isi yang sudah di-escape (R7.3).
- **Halaman utama:**
  - `HomeJsonLd` dalam `Suspense fallback={null}`;
  - `generateMetadata` memberi `verification: { google }` hanya bila `getConfig().googleSiteVerification` ada **[turunan CR11]**.
- **Konfigurasi:** `GOOGLE_SITE_VERIFICATION` ditambahkan ke `OPTIONAL_VARIABLES`, sehingga `Config.googleSiteVerification` bertipe `string | null`.

## 9. Penanganan error dan jalur cadangan

| Kejadian | Perilaku |
| --- | --- |
| Firestore mati di dashboard | Pesan gagal yang sudah ada (R1.7). |
| Firestore mati saat membaca kamar mirip | Bagian tidak tampil (R4.6). |
| Firestore mati saat membuat sitemap | 200 dengan URL yang pasti, satu baris log (R6.4). |
| Tanggal salah atau di luar rentang | `VALIDATION_ERROR` dengan pesan per kolom, tanpa penulisan (R2.6–R2.8). |
| Tanpa sesi | Ditolak `adminAction()` (R2.9). |
| `kost-ml` lama menerima `available_from` | 422. Dicegah dengan urutan deploy (R5.10). |
| Gemini menyebut kamar segera tersedia sebagai tersedia | `output_guard_status` (R5.7). |
| `GOOGLE_SITE_VERIFICATION` salah | `ConfigError` saat start tanpa nilai (R8.4). |

## 10. Strategi uji

- **Vitest unit:**
  - `available-from.test.ts`: rentang, akhir bulan, berlaku, lewat, format;
  - `room-completeness.test.ts`;
  - `similar-rooms.test.ts`: syarat, urutan, batas 3, tanpa harga;
  - `json-ld.test.ts`: validasi struktur `@context`, `@type`, dan kunci wajib; escape `</script>`; tanpa field privat;
  - `sitemap.test.ts` dan `robots` (diperbarui), dengan modul tiruan;
  - `config.test.ts` untuk variabel baru;
  - `room-schema.test.ts` untuk skema aksi status;
  - `dashboard-view.test.ts`;
  - `ml-client.test.ts` untuk kunci `available_from`;
  - `screenshot-gate.test.ts`, yang memeriksa `responsive-public.spec.ts` memakai `UPDATE_SCREENSHOTS`;
  - `report-room-completeness.test.ts`, yang memeriksa skrip hanya memanggil fungsi baca.
- **Vitest emulator:**
  - `rooms-status.test.ts`: tulis dan hapus tanggal, rentang, status lain, aktifkan kembali;
  - `rooms-public.test.ts`: daftar field publik dan tanggal yang lewat;
  - `chat-route.test.ts`: kunci payload `kost-ml`;
  - sitemap terhadap emulator.
- **Playwright (`catalog-reach.spec.ts`)** pada 360 px dan 1280 px:
  - kartu kelengkapan dan pengingat tanggal lewat;
  - isian tanggal di bagian Status (tampil hanya saat Terisi; menyimpan; tolak tanggal di luar rentang);
  - label "Tersedia mulai" di kartu dan detail;
  - kamar mirip (ada, urutan, tidak ada).
- **pytest:** `test_chat_available_from.py`, serta penyesuaian teks di test basis pengetahuan.
- **Evaluasi:** dengan Gemini sungguhan. Data evaluasi tidak memuat `available_from`, jadi hasilnya hanya pemeriksaan regresi.

## 11. Rincian [turunan]

| No | Rincian |
| --- | --- |
| CR1 | Kartu kelengkapan hanya menghitung kamar aktif yang bukan simulasi, draf maupun terverifikasi. "Tanpa fasilitas" berarti `facilities` dan `otherFacilities` keduanya kosong. "Belum diperbarui" berarti `updatedAt` lebih dari 30 × 24 jam lalu atau tidak ada. |
| CR2 | Rentang tanggal: hari ini (WIB) sampai hari ini + 6 bulan kalender, dengan hari dibulatkan ke akhir bulan. Kedua batas termasuk. |
| CR3 | Kamar mandi dalam dibaca dari kunci fasilitas `private_bathroom` (label "Kamar mandi dalam"). Kamar tanpa kunci itu dianggap "tidak punya", sesuai saringan `room-filter`. |
| CR4 | Kamar tanpa harga diurutkan sesudah kamar berharga. Bila kamar yang dibuka tanpa harga, selisih harga tidak dipakai dan urutan memakai rumah lalu kode. |
| CR5 | Jalur hitung chatbot tetap hanya untuk kamar tersedia sekarang. Kamar segera tersedia hanya muncul lewat retrieval, ringkasan, dan kamar yang ditanya langsung. |
| CR6 | JSON-LD halaman utama tanpa telepon, koordinat, dan tautan peta, supaya tidak ada nilai privat baru di HTML selain alamat yang memang sudah tampil. |
| CR7 | Halaman kamar memakai `@type: ["Product", "Room"]`, supaya `offers` (milik `Product`) dan `floorSize` (milik `Room`) sah dalam satu entitas. |
| CR8 | Pola token verifikasi: `^[A-Za-z0-9_-]{10,100}$`. |
| CR9 | Halaman detail kamar terisi atau belum terkonfirmasi membaca Firestore dua kali, yaitu kamar itu dan daftar publik. |
| CR10 | Gambar JSON-LD kamar memakai foto sampul ukuran besar sebagai URL penuh dari `PUBLIC_BASE_URL`. Kamar tanpa foto tidak diberi `image`. |
| CR11 | Tag verifikasi hanya di halaman utama `/`. |
| CR12 | Tanggal pendek di kartu memakai tahun, misalnya "12 Jan 2027", karena tanggal tersedia bisa melewati pergantian tahun. |
| CR13 | Pengingat tanggal lewat memakai teks "Tanggal tersedia sudah lewat, perbarui status" dengan kode kamar dan tanggalnya. |
| CR14 | Skrip `report-room-completeness` hanya membaca koleksi `rooms` lewat `listAdminRooms()` dan mencetak jumlah, kode, dan kunci alasan, tanpa nama, harga, atau nilai lain. |
