# Design — room-promotion

> **Status:** disetujui pemilik repo, 1 Desember 2026 (`docs/keputusan.md`).
>
> **Penanda:** rincian turunan ditandai **[turunan PRn]** (`PR1`–`PR8`), diterima bersama rencana implementasi 1 Desember 2026.

## Overview

Spec `room-promotion` menambahkan tiga halaman baca-saja di dalam panel pengelola yang terautentikasi:

1. `/pengelola/bagikan` — penyusun teks promosi kamar tersedia (salin ke clipboard atau bagikan via Web Share API bila didukung).
2. `/pengelola/poster` — poster cetak A4 hitam-putih dengan QR besar (`9 cm × 9 cm` saat dicetak) menuju `<PUBLIC_BASE_URL>/?tersedia=1`.
3. `/pengelola/poster/label` — pemilih kamar terverifikasi dan lembar cetak A4 label QR bergaris potong menuju `<PUBLIC_BASE_URL>/kamar/<kode>`.

Seluruh data kamar dibaca dari `listPublicRooms()` (sumber tunggal yang sama dengan katalog `/`), seluruh tautan dan QR dibentuk di server dari `PUBLIC_BASE_URL` saat request, dan tidak ada endpoint API baru, Server Action baru, paket baru, maupun ketergantungan ke `kost-ml`.

## Architecture

```
Request GET /pengelola/{bagikan | poster | poster/label}
  │
  ├─ proxy.ts (matcher "/pengelola/:path*"): tanpa cookie __session -> 307 /pengelola/masuk
  │
  └─ PanelLayout (robots: noindex; PanelHeader print:hidden; main print:max-w-none print:p-0)
       └─ <Suspense fallback={Loading role="status"}>
            └─ <AdminGate> (connection() + requireAdmin() -> redirect /pengelola/masuk | SessionUnavailable)
                 └─ Server Section:
                      ├─ listPublicRooms()        (Firestore; SERVICE_UNAVAILABLE -> LoadFailed)
                      ├─ getConfig().publicBaseUrl (request-time)
                      ├─ getSiteInfo()            (KOST_NAME + KOST_ADDRESS untuk poster)
                      └─ qrCodeDataUri(url)       (server-only qrcode-generator untuk poster & label)
                           │
                           ├─ /pengelola/bagikan      -> ShareAvailableRooms (client: clipboard + conditional navigator.share)
                           ├─ /pengelola/poster       -> PosterView (server) + PrintButton (client: window.print)
                           └─ /pengelola/poster/label -> RoomQrLabels (client: checkbox selection + PrintButton)
```

## Components and Interfaces

### 1. Modul murni `web/lib/room-promotion.ts`

Tanpa `import "server-only"` dan tanpa dependensi browser, sehingga dapat diuji langsung di Vitest unit dan dipakai di komponen server maupun klien:

- `PROMOTION_ROUTES`: `{ share: "/pengelola/bagikan", poster: "/pengelola/poster", labels: "/pengelola/poster/label" }`.
- `EMPTY_SHARE_ROOMS_MESSAGE = "Belum ada kamar tersedia untuk dibagikan"`.
- `POSTER_HEADLINE = "Cek kamar kosong dan harga terbaru"`.
- `PRINT_BUTTON_LABEL = "Cetak / simpan PDF"`.
- `COPY_TEXT_LABEL = "Salin teks"`.
- `SHARE_TEXT_LABEL = "Bagikan"`.
- `publicAvailableCatalogUrl(publicBaseUrl: string): string`: menghapus garis miring akhir dan mengembalikan `${base}/?tersedia=1`. Tidak pernah membaca `Host` dan tidak pernah menunjuk `/pengelola`.
- `filterAvailablePromotionRooms<T extends PromotionRoom>(rooms: readonly T[]): T[]`: menyaring `shownStatus(room.status) === "available"` dan mengurutkan menaik menurut `room.code` tanpa memutasi masukan.
- `buildAvailableRoomsShareText(rooms, kostName, publicBaseUrl, now = new Date()): string | null`:
  - Memanggil `filterAvailablePromotionRooms(rooms)`. Bila kosong → `null`.
  - Memformat tanggal dengan `formatWibDate(now.toISOString())` (`Asia/Jakarta`).
  - Menyusun blok per kamar:
    - `- {code} ({roomType}) — {formatMonthlyPrice(monthlyPrice)}` (+ ` [Simulasi]` bila `isDataSimulated || isStatusSimulated`)
    - `  {AC | Non-AC}` (+ `, kamar mandi dalam` bila `facilities.includes(PRIVATE_BATHROOM_LABEL)`)
    - `  {publicRoomUrl(publicBaseUrl, code)}`
  - Penutup:
    - `Lihat semua kamar tersedia:\n${publicAvailableCatalogUrl(publicBaseUrl)}`
    - `Minat atau mau tanya-tanya? Silakan hubungi pengelola lewat tombol WhatsApp di halaman kamar.`
- `derivePosterHighlights(rooms: readonly PromotionRoom[]): string[]`:
  - Menyaring kamar asli terverifikasi saja: `rooms.filter((room) => !room.isDataSimulated)` (**[turunan PR3]**).
  - Mengembalikan butir yang terbukti benar dari data (**[turunan PR4]**):
    1. `hasAc === true` → `"Tersedia kamar ber-AC"`
    2. `hasAc === false` → `"Tersedia pilihan kamar non-AC"`
    3. `facilities.includes(PRIVATE_BATHROOM_LABEL)` → `"Tersedia kamar mandi dalam"`
    4. `facilities.includes(facilityLabel("wifi"))` → `"Tersedia Wi-Fi"`
    5. `facilities.includes(facilityLabel("bed")) && facilities.includes(facilityLabel("wardrobe"))` → `"Kamar dilengkapi kasur dan lemari"`
    6. `facilities.includes(facilityLabel("desk")) && facilities.includes(facilityLabel("chair"))` → `"Tersedia meja belajar dan kursi"`
  - Tidak pernah memuat angka jumlah kamar maupun `Rp`.

### 2. Helper QR server `web/lib/server/qr-code.ts` **[turunan PR6]**

- Menambahkan `export function qrCodeDataUri(url: string): string | null`: memanggil `qrCodeSvg(url)` dan mengembalikan `data:image/svg+xml;base64,...` atau `null` bila `qrCodeSvg` gagal.
- `qrcode-generator` tetap hanya berada di server; nol kode QR dibundle ke browser.

### 3. Navigasi panel dan layout cetak **[turunan PR1, PR5]**

- `web/components/panel/panel-header.tsx`: `<header className="bg-panel-bg text-panel-ink print:hidden">` dan `<nav aria-label="Menu panel">` dengan tautan `Kamar` (`/pengelola/kamar`), `Bagikan` (`/pengelola/bagikan`), dan `Poster` (`/pengelola/poster`), masing-masing `min-h-11`, `flex flex-wrap gap-x-4`.
- `web/app/pengelola/(panel)/layout.tsx`: `<main className="mx-auto max-w-[480px] px-5 py-6 print:max-w-none print:p-0">`.
- `web/components/dashboard/dashboard-view.tsx`: menambahkan dua tautan mandiri `min-h-11` (`OUTLINE_LINK_CLASS`): `"Bagikan kamar kosong"` (`/pengelola/bagikan`) dan `"Poster & label cetak"` (`/pengelola/poster`). `web/tests/dashboard-view.test.ts` disesuaikan untuk 4 tautan navigasi internal tersebut sambil tetap mempertahankan larangan ekspor/berbagi ringkasan dashboard (`room-dashboard` R4.5).
- `web/app/globals.css`: menambahkan blok `@media print` dengan `@page { size: A4 portrait; margin: 12mm; }` dan latar `#FFFFFF` / teks `#000000` tanpa menambah `--color-*` token baru (**[turunan PR8]**).
- `web/components/ui/icons.tsx`: menambahkan ikon garis SVG `PrinterIcon` dan `ShareIcon` (`aria-hidden="true"`, tanpa emoji).

### 4. Halaman dan komponen promosi

- `web/app/pengelola/(panel)/bagikan/page.tsx` + `web/components/promotion/share-available-rooms.tsx` (`"use client"`):
  - `<Suspense>` (`role="status"` `"Memuat daftar kamar tersedia…"`) + `<AdminGate>`.
  - Memanggil `listPublicRooms()` sekali per request. `SERVICE_UNAVAILABLE` → `<LoadFailed retryHref="/pengelola/bagikan" />`.
  - `ShareAvailableRooms` menerima `{ shareText, availableCount, hasSimulated }`. Deteksi Web Share API (`typeof navigator.share === "function"`) dilakukan lewat `useSyncExternalStore` (nilai server `false`) agar tidak memicu hydration mismatch (**[turunan PR7]**).
- `web/app/pengelola/(panel)/poster/page.tsx` + `web/components/promotion/poster-view.tsx` + `web/components/promotion/print-button.tsx`:
  - `<Suspense>` (`role="status"` `"Memuat poster cetak…"`) + `<AdminGate>`.
  - Memanggil `listPublicRooms()`, `getSiteInfo()`, `getConfig().publicBaseUrl`, dan `qrCodeDataUri(availableUrl)`.
  - QR poster: `w-56 h-56 max-w-full print:h-[9cm] print:w-[9cm]` (`>= 8 cm` saat dicetak, **[turunan PR5]**).
- `web/app/pengelola/(panel)/poster/label/page.tsx` + `web/components/promotion/room-qr-labels.tsx` (`"use client"`):
  - `<Suspense>` (`role="status"` `"Memuat label QR kamar…"`) + `<AdminGate>`.
  - Memanggil `listPublicRooms()` (diurutkan menurut kode kamar) dan membuat `{ code, roomType, url, qrDataUri, isSimulated }[]` di server.
  - `RoomQrLabels` menyimpan `selectedCodes` (default semua kode terpilih), menyediakan `"Pilih semua"`, `"Kosongkan pilihan"`, checkbox per kamar (`min-h-11`), `PrintButton` (nonaktif bila 0 terpilih), dan kisi cetak `grid-cols-1 gap-3 print:grid-cols-2 print:gap-0` dengan `break-inside-avoid` dan `border-dashed`.

## Data Models

Tidak ada perubahan skema Firestore maupun `PublicRoom`. Semua fungsi promosi mengonsumsi tipe `PublicRoom` (atau subset `PromotionRoom` yang kompatibel dengannya) dari `listPublicRooms()`.

## Design Decisions (Rincian Turunan `PR1`–`PR8`)

| ID | Rincian | Alasan |
| --- | --- | --- |
| PR1 | Tautan `"Bagikan kamar kosong"` dan `"Poster & label cetak"` di dashboard, plus `"Bagikan"` dan `"Poster"` di `PanelHeader` | Akses cepat dari layar pertama setelah login maupun dari halaman panel mana pun tanpa mengganggu `room-dashboard` R4.5. |
| PR2 | Format teks bagikan memakai `formatWibDate` (`Asia/Jakarta`), `AC`/`Non-AC`, `, kamar mandi dalam`, `publicRoomUrl`, dan penutup `/?tersedia=1` tanpa nomor WA | Selaras dengan permintaan pemilik repo, bebas hardcode nomor telepon, dan tetap jalan meski `WHATSAPP_NUMBER` kosong. |
| PR3 | Kamar simulasi diberi `[Simulasi]` + peringatan di `/pengelola/bagikan` dan `Simulasi` di label, tetapi dikecualikan dari keunggulan `/pengelola/poster` | Menegakkan `CLAUDE.md` bagian 8 agar data simulasi tetap bisa diuji namun tidak pernah dicetak sebagai klaim usaha Kost Umik Susi. |
| PR4 | Maksimal 6 butir keunggulan faktual di poster berdasarkan `hasAc` dan fasilitas baku kamar asli terverifikasi | Memastikan setiap klaim poster benar-benar diturunkan dari data dan tidak mencantumkan jumlah atau harga. |
| PR5 | `@page { size: A4 portrait; margin: 12mm }`, QR poster `9cm × 9cm` (`>= 8 cm`), label 2 kolom A4 dengan `break-inside-avoid` dan `border-dashed`, `PanelHeader` & kontrol layar `print:hidden` | Memenuhi syarat cetak A4 hitam-putih kontras tinggi yang terbaca saat difotokopi tanpa navigasi panel ikut tercetak. |
| PR6 | Helper `qrCodeDataUri` di `web/lib/server/qr-code.ts` | Memakai ulang `qrcode-generator` yang sudah ada, nol paket baru, nol JS QR di bundle browser. |
| PR7 | Tombol `"Bagikan"` (Web Share API) hanya tampil sesudah deteksi `navigator.share` via `useSyncExternalStore` (nilai SSR `false`); `AbortError` diabaikan | Menghindari ketidakcocokan SSR/hydration, menghindari `setState` sinkron di `useEffect`, dan mencegah error palsu ketika pengelola membatalkan menu bagikan. |
| PR8 | Nol token warna dan nol pasangan warna baru di `docs/tampilan.md` / `globals.css`; hanya dua ikon SVG garis (`PrinterIcon`, `ShareIcon`) | Menjaga `web/tests/design-tokens.test.ts` dan `web/tests/no-emoji.test.ts` lulus tanpa kompromi. |

## Error Handling

- **Sesi tidak sah / non-admin**: `proxy.ts` mengalihkan GET tanpa cookie (`307`), dan `AdminGate` mengalihkan cookie palsu atau akun non-admin ke `/pengelola/masuk` di server sebelum membaca Firestore.
- **Auth mati**: `AdminGate` merender `Sesi belum bisa diperiksa` (`role="alert"`, `no-store`, `noindex`) tanpa data kamar.
- **Firestore mati (`SERVICE_UNAVAILABLE`)**: setiap halaman menangkap `AppError("SERVICE_UNAVAILABLE")` dan merender `<LoadFailed>` dengan tautan `"Muat ulang"` ke path halaman itu sendiri.
- **Pembuat QR gagal**: `qrCodeDataUri` mengembalikan `null`; poster dan label tetap merender URL tertulis dan catatan singkat tanpa crash.
- **Clipboard / Web Share gagal**: `ShareAvailableRooms` memilih teks di `<textarea>` dan memberi pesan salin manual.

## Testing Strategy

1. **Unit (`web/tests/room-promotion.test.ts`)**: penyaringan status `available`, format harga/tanggal WIB/AC/Non-AC/kamar mandi dalam/simulasi, tautan dari `PUBLIC_BASE_URL` dan encoding kode kamar, kasus kosong `null`, `derivePosterHighlights` (termasuk pengecualian simulasi dan larangan jumlah/harga), serta `qrCodeDataUri`.
2. **Render statis & penjaga (`web/tests/room-promotion-view.test.ts`, `web/tests/dashboard-view.test.ts`, `web/tests/panel-pages-guard.test.ts`)**: `AdminGate` + `Suspense` pada ketiga halaman, tanpa cache dan tanpa `kost-ml`, `ShareAvailableRooms` (kosong, berisi, SSR tanpa `"Bagikan"`), `PosterView` (`print:h-[9cm] print:w-[9cm]`, tanpa `Rp`/jumlah), `RoomQrLabels` (`border-dashed`, kosong).
3. **E2E Playwright (`web/e2e/room-promotion.spec.ts`, `web/e2e/firebase-bundle.spec.ts`)**: akses tanpa sesi & non-admin ditolak, `no-store`, `AUTH_DOWN` & `FIRESTORE_DOWN`, alur salin teks + Web Share API + kasus kosong, poster & label QR diverifikasi terhadap `qrCodeSvg` pada dua `PUBLIC_BASE_URL`, emulasi `@media print` (navigasi tersembunyi, QR `>= 8 cm`), pemilih kamar di `/pengelola/poster/label`, 360 px & 1280 px, target sentuh `>= 44 px`, nol SDK Firebase browser, dan ketahanan saat `kost-ml` mati.

## Risks

- **Skala cetak browser bergantung pada pengaturan dialog cetak pengguna**: aturan CSS `@page { size: A4 portrait; margin: 12mm; }` dan dimensi `9cm × 9cm` memastikan ukuran fisik `>= 8 cm` pada skala 100% ("Ukuran sebenarnya" / default); bila pengguna memilih "Fit to page" secara ekstrem, ukuran fisik dapat menyusut sedikit — `9 cm` memberi ruang pengaman 1 cm di atas batas minimum 8 cm.
- **Dukungan Web Share API bervariasi antar browser**: desktop tertentu tidak memiliki `navigator.share`; deteksi runtime di klien menyembunyikan tombol `"Bagikan"` sehingga `"Salin teks"` selalu menjadi jalur utama yang andal.
