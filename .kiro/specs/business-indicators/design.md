# Design — business-indicators

> **Status:** disetujui pemilik repo, 1 Desember 2026 (`docs/keputusan.md`). **Revisi 1 Desember 2026:** (1) menambah sumber `"tautan"` (`"Tautan dibagikan pengunjung"`) pada QR Code dan tombol `"Salin tautan"` di `/` dan `/kamar/<kode>`; (2) menghapus sumber `"label"` seiring pencabutan `/pengelola/poster/label` — `?dari=label` diperlakukan sebagai `"langsung"`.
>
> **Penanda:** rincian turunan ditandai **[turunan BIn]** (`BI1`–`BI9`), diterima bersama rencana implementasi 1 Desember 2026.

## Overview

Spec `business-indicators` menambahkan pencatatan data usaha Kost Umik Susi di sisi server tanpa menambah layanan, database, composite index, maupun paket baru:

1. **Pencatatan transaksional `roomStatusEvents`** di `web/lib/server/rooms.ts` (melalui helper `web/lib/server/room-status-events.ts`) pada setiap pembuatan kamar dan perubahan `status`, `verificationStatus`, serta `isActive`.
2. **Atribusi saluran promosi dan mulut ke mulut (`?dari=poster|bagikan|tautan`)** pada `room-promotion` serta kartu bagikan halaman publik (`CatalogContact` dan `ShareRoom`), komponen klien `VisitTracker` (`sessionStorage` + `POST /api/visits`), koleksi counter harian WIB `visitDays`, serta field opsional `source` pada `POST /api/whatsapp-clicks` yang menambah `bySource` di dokumen `whatsappClickDays/{YYYY-MM-DD}` yang sama.
3. **Halaman panel `/pengelola/indikator`** (hanya admin, `no-store`, ditautkan dari dashboard dan kepala panel) yang menghitung keterisian bulanan WIB, lama kamar kosong, tabel 30 hari per sumber (4 sumber), dan pemakaian saringan, dilengkapi **unduhan CSV UTF-8** di `GET /pengelola/indikator/unduh?jenis=status|harian`.

## Architecture

```mermaid
flowchart TB
    subgraph Public["Halaman Publik (/ & /kamar/[code])"]
        VT["VisitTracker (client)<br>baca ?dari= -> sessionStorage<br>dedup per halaman/saringan"]
        WA["WhatsappButton (client)<br>kirim room_code + source"]
    end

    subgraph PublicAPI["Route API Publik (selalu 204 no-store)"]
        PV["POST /api/visits<br>Zod + getPublicRoom + skip admin"]
        PW["POST /api/whatsapp-clicks<br>Zod (source opsional) + skip admin"]
    end

    subgraph Panel["Panel Pengelola (hanya admin, no-store)"]
        RM["Server Actions kamar -> rooms.ts<br>transaksi atomik rooms + roomStatusEvents"]
        PR["/pengelola/poster, /bagikan<br>tautan ?dari=poster|bagikan"]
        IP["/pengelola/indikator<br>AdminGate + GET filter"]
        DL["GET /pengelola/indikator/unduh<br>requireAdminRequest (BI6) -> CSV UTF-8"]
    end

    subgraph FS["Firestore (deny-all client rules, tanpa composite index baru)"]
        C1[("rooms")]
        C2[("roomStatusEvents")]
        C3[("visitDays/{YYYY-MM-DD}")]
        C4[("whatsappClickDays/{YYYY-MM-DD}<br>counts + bySource")]
    end

    VT -->|"sendBeacon"| PV --> C3
    WA -->|"sendBeacon"| PW --> C4
    RM --> C1
    RM --> C2
    IP --> C1 & C2 & C3 & C4
    DL --> C1 & C2 & C3 & C4
```

## Data Models

Hanya menambah koleksi baru dan field baru (disetujui 1 Desember 2026); field lama tidak diubah/dihapus, tanpa backfill, tanpa composite index baru:

1. **Koleksi baru `roomStatusEvents/{autoId}`** (**[turunan BI1]**):
   - `roomCode: string` — kode kamar yang diubah.
   - `kind: "created" | "status" | "verified" | "active"` — jenis peristiwa.
   - `from: string | null` — nilai sebelum perubahan (`null` pada `created`).
   - `to: string` — nilai sesudah perubahan (`"unconfirmed"`, status baru, `"draft"`/`"verified"`, `"active"`/`"inactive"`).
   - `at: Timestamp` — `serverTimestamp()` yang sama dengan dokumen `rooms/{code}` pada transaksi itu.
   - `isSimulated: boolean` — salinan `dataSource === "simulated" || statusSource === "simulated"` saat transaksi.
   - Tidak ada `uid`, `email`, atau data penghuni.
2. **Koleksi baru `visitDays/{YYYY-MM-DD}`** (ID = tanggal kalender WIB `UTC+7`):
   - `sources?: Partial<Record<"poster" | "bagikan" | "tautan" | "langsung", number>>`
   - `pages?: Partial<Record<"katalog" | "kamar", number>>`
   - `rooms?: Record<string, number>` (kode kamar publik, hanya untuk `page = "kamar"`)
   - `filters?: Partial<Record<"ac" | "kmd" | "rumah" | "tersedia", number>>` (hanya untuk `page = "katalog"` saat flag `true`)
   - `updatedAt: Timestamp`
   - Tidak ada IP, user agent, referrer, atau ID pengunjung.
3. **Field opsional baru pada `whatsappClickDays/{YYYY-MM-DD}`** (**[turunan BI5]**):
   - `bySource?: Partial<Record<"poster" | "bagikan" | "tautan" | "langsung", number>>`
   - Field lama `counts` dan `updatedAt` tidak berubah; `getMostAskedRooms()` tetap hanya membaca `counts`.

## Components and Interfaces

### 1. Pencatatan Event Transaksional (`web/lib/server/room-status-events.ts` & `rooms.ts`) **[turunan BI1]**

- `writeRoomStatusEvent(transaction, event)` menulis 1 dokumen ke `roomStatusEvents` memakai `transaction.create(...)` di dalam transaksi `rooms.ts`.
- `createRoom` menjalankan `transaction.create(ref, ...)` + `writeRoomStatusEvent(..., kind: "created", from: null, to: "unconfirmed")` di satu `runTransaction`; bila kode sudah ada, transaksi gagal atomik dengan `ALREADY_EXISTS` tanpa meninggalkan event yatim, lalu blok `catch` membedakan pengulangan idempoten (`createRequestId` sama) dari `DUPLICATE_ROOM_CODE`.
- `updateRoom` hanya menulis `kind: "verified"` bila `verificationStatus` berubah.
- `setRoomStatus` menulis `kind: "status"` pada setiap penyimpanan status (termasuk konfirmasi ulang status sama).
- `deactivateRoom` berjalan dalam transaksi; menulis `kind: "active"` (`from: "active"`, `to: "inactive"`) hanya bila sebelumnya `isActive !== false`.
- `reactivateRoom` menulis `kind: "active"` (`from: "inactive"`, `to: "active"`) bila sebelumnya tidak aktif; perhitungan keterisian memperlakukan aktivasi kembali itu sebagai `active = true` dan `status = "unconfirmed"` sesuai logika `rooms.ts`.
- `listRoomStatusEvents()` membaca seluruh koleksi via `firestoreRead` dan mengurutkan di memori (tanpa composite index).

### 2. Perhitungan Murni Indikator (`web/lib/business-indicators.ts`, `web/lib/traffic-source.ts`, `web/lib/indicators-csv.ts`) **[turunan BI2, BI3, BI7]**

- `parseIndicatorFilter(raw)`: memvalidasi `rumah` (`depan|belakang`), `ac` (`ya|tidak`), dan `periode` (`1-bulan|3-bulan|6-bulan`, bawaan `3-bulan`); nilai salah diabaikan aman.
- `computeOccupancyIndicators(rooms, events, filter, now)`:
  - Mengecualikan kamar simulasi (`dataSource === "simulated" || statusSource === "simulated"`).
  - Menelusuri keadaan kamar mundur dari keadaan saat ini ke sebelum event pertama untuk menentukan status awal kamar lama yang belum punya event `created`, lalu berjalan maju per hari kalender WIB dari `firstRecordedDate` (event pertama atau `statusUpdatedAt` bila tanpa event) sampai hari ini WIB.
  - Hari hanya dihitung bila pada hari tersebut `active && verified`; hari sebelum catatan pertama tidak pernah dihitung.
  - Per bulan WIB: `occupancyRate = occupiedDays + availableDays > 0 ? occupiedDays / (occupiedDays + availableDays) : null`; `unconfirmedDays` dipisah.
  - Untuk kamar tersedia saat ini (`isActive && verified && !isSimulated && status === "available"`): menelusuri mundur melewati konfirmasi ulang `available -> available` untuk menemukan tanggal mulai kosong (`vacantSinceWib`) dan `vacantDays`, mengurutkan menurun lalu menurut kode kamar, dan mengambil `longestVacantRoom`.
- `summarizeTrafficWindow(visitDays, clickDays, window)`: menjumlahkan 30 hari WIB untuk 4 sumber (`poster`, `bagikan`, `tautan`, `langsung`) dengan `clicksPerVisit = visits > 0 ? whatsappClicks / visits : null`, serta 4 counter saringan.
- `buildStatusHistoryCsv` (8 kolom `kode,rumah,ac,jenis,dari,ke,tanggal_wib,simulasi`) dan `buildDailyRecapCsv` (5 kolom `tanggal,sumber,kunjungan,klik,saringan`, 4 baris sumber + 1 baris `saringan_harian` per tanggal WIB tercatat).

### 3. Pelacakan Publik & Route API (`POST /api/visits`, `POST /api/whatsapp-clicks`, `VisitTracker`) **[turunan BI4, BI5, BI9]**

- `room-promotion.ts`: menambahkan `?dari=poster` (poster) dan `?dari=bagikan` (teks bagikan).
- Kartu bagikan halaman publik (**[turunan BI9]**): `CatalogContact` (`web/components/catalog/catalog-contact.tsx`) membangun URL QR Code & tombol `"Salin tautan"` di server dengan `appendTrafficSource(`${getConfig().publicBaseUrl}/`, "tautan")`, sedangkan `RoomDetail` (`web/app/(public)/kamar/[code]/page.tsx`) meneruskan `shareUrl = appendTrafficSource(roomPageUrl(publicBaseUrl, room.code), "tautan")` ke `ShareRoom`. Keduanya tidak membaca `searchParams` halaman yang sedang dibuka, sehingga kunjungan yang sudah membawa `?dari=...` tidak pernah meneruskan sumber lama; `appendTrafficSource` juga menimpa parameter `dari` lama jika pernah dipanggil pada URL ber-query. URL kanonis (`link[rel="canonical"]`), metadata pratinjau (`og:url`), dan pesan tombol WhatsApp (`WhatsappBar`) tetap memakai URL bersih tanpa `?dari=`.
- `VisitTracker`: klien ringan (merender `null`) di `CatalogRooms` dan `RoomDetailPage`; menyimpan `?dari=` sah (`poster | bagikan | tautan`, mengabaikan `label` atau nilai asing lain sebagai `"langsung"`) ke `sessionStorage` (`kost_traffic_source`), melakukan dedup sesi tab pada kunci `katalog[:filter]` atau `kamar:<code>`, lalu mengirim `POST /api/visits` via `navigator.sendBeacon` (fallback `fetch` `keepalive: true`) di dalam `try/catch`.
- `WhatsappButton`: membaca sumber dari `sessionStorage` / URL (bawaan `"langsung"`) dan mengirim `{ room_code, source }` ke `POST /api/whatsapp-clicks`.
- `POST /api/visits` mengikuti urutan dan perlindungan penuh `POST /api/whatsapp-clicks` (Origin, batas 1 KiB, JSON apa pun `Content-Type`, Zod ketat, kamar publik, abaikan sesi pengelola / Auth mati, selalu `204 no-store`, log tanpa PII).

### 4. Halaman Panel & Unduh CSV (`/pengelola/indikator`, `/pengelola/indikator/unduh`) **[turunan BI6, BI8]**

- `requireAdminRequest(request, { allowMissingOriginOnGet?: boolean })`: default `false` (tidak mengubah route POST). Saat `true` pada `GET`, menolak `Origin` asing/`"null"` dan `Sec-Fetch-Site: cross-site` dengan `403`, lalu memeriksa sesi & claim admin (`401`/`503`).
- `PanelHeader` menambah tautan `"Indikator"` (`/pengelola/indikator`) dan `DashboardView` menambah tautan `"Indikator usaha"` (`/pengelola/indikator`).
- `/pengelola/indikator/page.tsx`: `<Suspense>` + `<AdminGate>`, membaca `rooms`, `roomStatusEvents`, `visitDays` (30 hari), dan `whatsappClickDays` (30 hari) secara paralel, tanpa cache dan tanpa `kost-ml`.
- `/pengelola/indikator/unduh/route.ts`: `requireAdminRequest(..., { allowMissingOriginOnGet: true })`, validasi `?jenis=status|harian`, mengembalikan `text/csv; charset=utf-8` dengan `Cache-Control: no-store`.

## Design Decisions (`BI1`–`BI9`)

| ID | Rincian | Untuk |
| --- | --- | --- |
| BI1 | Modul terpisah `room-status-events.ts` dipanggil di dalam transaksi `rooms.ts`; nilai `active`/`inactive` pada `kind: "active"`; `reactivateRoom` menulis 1 event dan dihitung mereset status ke `unconfirmed`. | R1.1, R1.2 |
| BI2 | Rekonstruksi harian WIB dari tanggal catatan pertama; hanya menghitung hari saat kamar aktif, terverifikasi, non-simulasi; bulan penuh `unconfirmed` bernilai `null` (tampil `"—"`, bukan `0%`); re-konfirmasi `available -> available` tidak mereset lama kosong. | R1.3–R1.6, R1.8 |
| BI3 | Filter GET `/pengelola/indikator`: `rumah=depan\|belakang`, `ac=ya\|tidak`, `periode=1-bulan\|3-bulan\|6-bulan` (bawaan `3-bulan`); nilai salah diabaikan aman. | R1.7 |
| BI4 | Dedup `VisitTracker` di `sessionStorage` per kunci halaman + kombinasi saringan kanonis (mengabaikan `dari`); tidak pernah menyentuh `sessionStorage` di `/pengelola/masuk`. | R2.3, R2.4 |
| BI5 | Field baru `whatsappClickDays.bySource` ditulis atomik bersama `counts.{code}` hanya saat `source` dikirim; `WhatsappButton` mengirim `source` (`langsung` bila tanpa `dari`). | R2.6 |
| BI6 | Opsi `{ allowMissingOriginOnGet: true }` di `requireAdminRequest` khusus untuk `GET /pengelola/indikator/unduh`, tetap menolak `Origin` asing dan `Sec-Fetch-Site: cross-site`. | R3.1, R4.2 |
| BI7 | CSV `harian` 5 kolom memakai 4 baris sumber (`poster`, `bagikan`, `tautan`, `langsung`) + 1 baris `saringan_harian` per hari WIB agar counter saringan tidak terhitung ganda; CSV `status` 8 kolom. | R3.1, R3.2, R3.4 |
| BI8 | Tautan `"Indikator"` di `PanelHeader` (6 kontrol) dan `"Indikator usaha"` di `DashboardView` (5 tautan); nol token/pasangan warna baru; nol paket baru. | R1.3, R5.1 |
| BI9 | URL QR Code dan tombol `"Salin tautan"` di katalog (`/`) serta halaman kamar (`/kamar/<kode>`) dibangun di server langsung dari `PUBLIC_BASE_URL` + `?dari=tautan` (tanpa membaca `searchParams`), sehingga tidak meneruskan `?dari=` lama sementara URL kanonis, `og:url`, dan pesan tombol WhatsApp tetap bersih tanpa `?dari=`. | R2.1, R2.2 |

## Error Handling

- **Tanpa sesi / cookie palsu / non-admin**: `proxy.ts` mengalihkan `GET` tanpa cookie (`307` -> `/pengelola/masuk`); `AdminGate` mengalihkan cookie palsu/non-admin (`no-store`); `/pengelola/indikator/unduh` mengembalikan `401 UNAUTHENTICATED` + hapus cookie tidak sah.
- **Cross-site request pada `/pengelola/indikator/unduh`**: `403 FORBIDDEN` sebelum sesi diperiksa.
- **Auth mati**: `/pengelola/indikator` menampilkan `Sesi belum bisa diperiksa`; `/pengelola/indikator/unduh` mengembalikan `503 SERVICE_UNAVAILABLE`; `POST /api/visits` mengabaikan kunjungan (`204`, cookie tidak dihapus).
- **Firestore mati**: `/pengelola/indikator` menampilkan `<LoadFailed>` dengan tautan muat ulang mempertahankan query filter; `/pengelola/indikator/unduh` mengembalikan `503 SERVICE_UNAVAILABLE`; `POST /api/visits` tetap `204`.
- **`jenis` CSV tidak sah**: `422 VALIDATION_ERROR` JSON (`no-store`).

## Testing Strategy

1. **Unit (`npm test`)**: `business-indicators.test.ts` (pergantian bulan, nonaktif/reaktif tengah bulan, `unconfirmed`, tanpa event, `vacantDays`, filter GET, 30 hari trafik, CSV), `indicators-view.test.ts`, serta pembaruan `room-promotion.test.ts`, `room-promotion-view.test.ts`, `dashboard-view.test.ts`, dan `manager-guide.test.ts`.
2. **Emulator (`npm run test:emulator`)**: `security-rules.test.ts` (`roomStatusEvents`, `visitDays`), `room-status-events.test.ts` (transaksi atomik & idempotensi), `visits.test.ts` (`POST /api/visits` & `visitDays`), `whatsapp-clicks.test.ts` (`bySource`), `admin-request.test.ts` (`allowMissingOriginOnGet`), `indicators-download.test.ts` (`/pengelola/indikator/unduh`).
3. **E2E Playwright (`npm run test:e2e`, 360 px & 1280 px)**: `business-indicators.spec.ts` (akses ditolak, `AUTH_DOWN`/`FIRESTORE_DOWN`, kosong tanpa `0%`, filter GET, unduh CSV, atribusi `?dari=poster` sampai klik WA, sesi pengelola tidak dihitung, 360 px & 1280 px, target sentuh `>= 44 px`, nol request asing), pembaruan `room-promotion.spec.ts`, `room-detail.spec.ts`, `sign-out.spec.ts`, `firebase-bundle.spec.ts`, `ml-down.spec.ts`.

## Risks

- **Kunjungan tanpa JavaScript dan pemblokir `sendBeacon`**: kunjungan tidak tercatat, sehingga angka di `/pengelola/indikator` dan CSV `harian` adalah batas bawah; keterbatasan ini ditampilkan eksplisit di layar dan di `data/data-dictionary.md`.
- **Kamar sebelum fitur aktif tidak memiliki histori event**: tidak dilakukan backfill (keputusan pemilik repo); awal pencatatan memakai `statusUpdatedAt` dengan keterangan eksplisit `"Data tercatat sejak <tanggal>"`.
- **Counter kunjungan publik bisa digelembungkan**: sama seperti `whatsapp-clicks`, route publik tidak menyimpan IP atau pengenal pengunjung demi privasi; keterbatasan dicatat di layar dan kamus data.
