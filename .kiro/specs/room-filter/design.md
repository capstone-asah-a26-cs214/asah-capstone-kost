# Design — room-filter

> **Status:** disetujui pemilik repo, 1 Desember 2026 (bersama rencana implementasi `implementation_plan_room_filter.md`, termasuk rincian turunan `F1`–`F8`).
>
> **Pemilik spec:** Azim.

## Overview

Spec `room-filter` menambahkan penyaringan kamar di sisi server pada halaman katalog publik `/` tanpa JavaScript klien, tanpa paket baru, dan tanpa mengubah bentuk dokumen Firestore, allow-list `PublicRoom`, ataupun bagian katalog lainnya (`MostAskedRooms`, `CatalogContact`, metadata pratinjau).

Nilai saringan dibawa lewat parameter URL berbahasa Indonesia (`?ac=ya|tidak&kmd=1&rumah=depan|belakang&tersedia=1`) menggunakan `<form method="get" action="/">`. `CatalogPage` meneruskan `searchParams` hanya ke `CatalogRooms` (di dalam batas `<Suspense>` yang sudah ada), lalu `CatalogRooms` membaca `listPublicRooms()`, memvalidasi parameter lewat modul murni `web/lib/room-filter.ts`, menyaring hasil, dan mengurutkannya dengan `sortCatalogRooms()`.

## Architecture

```
Browser (GET /?ac=ya&kmd=1&rumah=depan&tersedia=1)
  │
  ▼
web/app/(public)/page.tsx (CatalogPage — Server Component)
  ├── CatalogHeader (statis, tanpa searchParams)
  ├── <Suspense fallback={<CatalogLoading />}>
  │     └── CatalogRooms(searchParams)
  │           ├── connection() + await searchParams
  │           ├── parseRoomFilter(raw)          [web/lib/room-filter.ts]
  │           ├── listPublicRooms()             [web/lib/server/rooms.ts]
  │           ├── filterPublicRooms(rooms, f)   [web/lib/room-filter.ts]
  │           ├── sortCatalogRooms(filtered)    [web/lib/catalog.ts]
  │           ├── RoomFilterForm(filter)        [Server Component, <form method="get">]
  │           └── RoomCard[] atau kotak "Tidak ada kamar yang cocok"
  ├── <Suspense fallback={<MostAskedLoading />}>
  │     └── MostAskedRooms()                    (tidak menerima searchParams)
  └── <Suspense fallback={null}>
        └── CatalogContact()                    (tidak menerima searchParams)
```

Alur data penting:
- **Sumber tunggal:** `CatalogRooms` tetap memanggil `listPublicRooms()` yang sama dengan katalog sebelumnya (R1.6).
- **Isolasi invarian:** `MostAskedRooms`, `CatalogContact`, dan `generateMetadata` di `web/app/layout.tsx` tidak menerima maupun membaca `searchParams`, sehingga QR Code, tautan "Bagikan katalog", "Paling banyak ditanyakan", "Tanya pengelola", dan metadata pratinjau dijamin tidak berubah oleh parameter saringan (R4.1–R4.4).
- **Nol JavaScript klien:** `RoomFilterForm` tidak memakai `"use client"` dan tidak memiliki event handler JS (R2.2).

## Components and Interfaces

### 1. Modul murni `web/lib/room-filter.ts`

Tanpa impor dari `web/lib/server` dan tanpa ketergantungan browser, sehingga dapat diuji langsung oleh Vitest unit test.

```ts
export type RawSearchParams = Record<string, string | string[] | undefined>;

export type RoomFilter = {
  ac: boolean | null;
  privateBathroom: boolean;
  house: HouseLocation | null;
  availableOnly: boolean;
};

export type FilterableRoom = {
  hasAc: boolean;
  facilities: readonly string[];
  houseLocation: HouseLocation;
  status: string;
};
```

Konstanta & fungsi yang diekspor:
- `FILTER_PARAMS = { ac: "ac", privateBathroom: "kmd", house: "rumah", availableOnly: "tersedia" } as const`
- `EMPTY_ROOM_FILTER: RoomFilter = { ac: null, privateBathroom: false, house: null, availableOnly: false }`
- `PRIVATE_BATHROOM_LABEL = facilityLabel("private_bathroom")` (**[turunan F1]**)
- `parseRoomFilter(raw?: RawSearchParams): RoomFilter` (**[turunan F2]**):
  - Mengambil nilai pertama jika `Array.isArray(value)` (sama seperti `URLSearchParams.get()`).
  - `ac`: `"ya"` → `true`, `"tidak"` → `false`, selain itu (`""`, `"xyz"`, `"YA"`, dsb.) → `null`.
  - `kmd`: `"1"` → `true`, selain itu → `false`.
  - `rumah`: `"depan"` → `"front"`, `"belakang"` → `"back"`, selain itu → `null`.
  - `tersedia`: `"1"` → `true`, selain itu → `false`.
  - Parameter asing diabaikan total; tidak pernah melempar error.
- `hasActiveRoomFilter(filter: RoomFilter): boolean`: `true` bila minimal satu field berbeda dari `EMPTY_ROOM_FILTER`.
- `roomFilterQuery(filter: RoomFilter): string`: membentuk query kanonis hanya untuk saringan aktif (mis. `"?ac=ya&kmd=1"` atau `""` bila tidak ada saringan aktif). Dipakai untuk `key` form dan tautan `Muat ulang` saat gagal (`F5`).
- `filterPublicRooms<T extends FilterableRoom>(rooms: readonly T[], filter: RoomFilter): T[]`:
  - Mengembalikan array baru tanpa memutasi `rooms`.
  - Memeriksa:
    - `filter.ac !== null`: `room.hasAc === filter.ac`
    - `filter.privateBathroom`: `room.facilities.includes(PRIVATE_BATHROOM_LABEL)`
    - `filter.house !== null`: `room.houseLocation === filter.house`
    - `filter.availableOnly`: `shownStatus(room.status) === "available"` (kamar `unconfirmed`, `occupied`, atau nilai asing tidak pernah cocok).
- `filterResultCountText(matched: number, total: number, active: boolean): string` (**[turunan F3]**):
  - `active === false`: `` `Menampilkan ${total} kamar.` ``
  - `active === true`: `` `Menampilkan ${matched} dari ${total} kamar.` ``

### 2. Komponen `web/components/catalog/room-filter-form.tsx` (Server Component)

**[turunan F6]** Susunan kartu putih (`rounded-2xl border border-card-line bg-surface p-4 space-y-3`) di dalam bagian `"Semua kamar"`, sebelum daftar kartu kamar:
- `<form key={query} method="get" action="/" aria-label="Saring kamar" data-testid="room-filter-form" className="space-y-3">`.
- `key={query}` memastikan nilai `defaultValue` / `defaultChecked` selalu sinkron jika terjadi navigasi ulang.
- Dua `<select>` dalam `grid grid-cols-2 gap-3`:
  - Label `AC` (`htmlFor="filter-ac"`), `name="ac"`: `""` ("Semua"), `"ya"` ("AC"), `"tidak"` ("Tanpa AC").
  - Label `Rumah` (`htmlFor="filter-rumah"`), `name="rumah"`: `""` ("Semua"), `"depan"` ("Depan"), `"belakang"` ("Belakang").
  - Gaya: `min-h-11 w-full rounded-xl border border-control-line bg-surface px-3 text-sm text-ink`.
- Dua kotak centang bertumpuk (`space-y-2`), masing-masing dibungkus `<label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-control-line bg-surface px-3 py-2 text-sm text-ink">`:
  - `<input type="checkbox" name="kmd" value="1" defaultChecked={filter.privateBathroom} className="h-5 w-5 shrink-0 accent-accent" />` + `<span>Kamar mandi dalam</span>`
  - `<input type="checkbox" name="tersedia" value="1" defaultChecked={filter.availableOnly} className="h-5 w-5 shrink-0 accent-accent" />` + `<span>Hanya yang tersedia</span>`
- Baris aksi (`flex flex-wrap items-center gap-3`):
  - `<button type="submit" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-surface hover:bg-accent-hover">Terapkan</button>`
  - Jika `hasActiveRoomFilter(filter)`: `<a href="/" className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-sm font-semibold text-ink">Hapus saringan</a>` (tautan HTML biasa agar selalu memicu permintaan penuh ke `/`).
- Tidak memakai `role="note"` (menjaga uji `getByRole("note")` di `catalog.spec.ts` hanya menunjuk pemberitahuan simulasi), tidak memakai emoji, dan tidak menambah pasangan warna baru di `docs/tampilan.md`.

### 3. Perubahan `web/components/catalog/catalog-rooms.tsx` dan `web/app/(public)/page.tsx`

- `CatalogPage` (`web/app/(public)/page.tsx`) menerima `{ searchParams }: { searchParams: Promise<RawSearchParams> }` dan meneruskannya hanya ke `<CatalogRooms searchParams={searchParams} />` di dalam `<Suspense fallback={<CatalogLoading />}>`.
- `CatalogRooms`:
  - Memanggil `await connection()`, membaca `const filter = parseRoomFilter(searchParams ? await searchParams : undefined)`.
  - Memanggil `listPublicRooms()`.
  - Bila `AppError` dengan `code === "SERVICE_UNAVAILABLE"`: merender `<CatalogFailed retryHref={retryHref} />`, dengan `retryHref = query ? \`/\${query}\` : "/"` (**[turunan F5]**).
  - Bila `rooms.length === 0`: tetap merender `<p data-testid="catalog-empty">Belum ada kamar yang bisa ditampilkan.</p>` (`public-catalog` R1.7); jika `active`, menambahkan tautan `"Hapus saringan"` menuju `/` di luar elemen `catalog-empty` (**[turunan F3]**).
  - Bila `rooms.length > 0`:
    - `const filtered = sortCatalogRooms(filterPublicRooms(rooms, filter));`
    - `const hasSimulated = filtered.some((room) => room.isDataSimulated || room.isStatusSimulated);` (**[turunan F4]**)
    - Merender kotak pemberitahuan simulasi (bila `hasSimulated`), lalu `<section aria-labelledby="all-rooms-title">` berisi:
      - `<h2 id="all-rooms-title">Semua kamar</h2>` dan `ROOM_ORDER_TEXT`
      - `<RoomFilterForm filter={filter} />`
      - `<p data-testid="filter-result-count">{filterResultCountText(filtered.length, rooms.length, active)}</p>`
      - Bila `filtered.length > 0`: `<ul aria-label="Daftar kamar">` dengan `<RoomCard>`
      - Bila `filtered.length === 0`: kotak `data-testid="filter-empty"` berisi `"Tidak ada kamar yang cocok"` dan tautan `<a href="/">Hapus saringan</a>` (tinggi `min-h-11`).

## Data Models

Tidak ada perubahan skema Firestore, tidak ada koleksi baru, dan tidak ada perubahan pada allow-list `PublicRoom` (`project-foundation` 7.2) maupun ekspor `web/lib/server/rooms.ts`.

Deteksi kamar mandi dalam (`private_bathroom`) membaca label standar `"Kamar mandi dalam"` yang dihasilkan `toPublicFacilities` lewat `facilityLabel("private_bathroom")` (**[turunan F1]**).

## Error Handling

| Kasus | Perilaku |
| --- | --- |
| Parameter query rusak / tidak dikenal / duplikat / kosong | `parseRoomFilter` menormalkan secara aman menjadi `"semua"` / `false`; status HTTP tetap 200; nilai mentah tidak pernah dicetak ke DOM. |
| Firestore tidak terjangkau (`SERVICE_UNAVAILABLE`) | `CatalogRooms` merender `CatalogFailed` (`role="alert"`) dengan tautan `"Muat ulang"` ke `/${query}` (atau `/`), tanpa menampilkan pesan kosong katalog maupun pesan hasil saringan kosong. |
| `rooms.length === 0` (tidak ada kamar publik) | Tetap menampilkan `catalog-empty` (`"Belum ada kamar yang bisa ditampilkan."`); bagian `MostAskedRooms` dan `CatalogContact` tetap tampil. |
| `rooms.length > 0 && filtered.length === 0` | Menampilkan `filter-empty` (`"Tidak ada kamar yang cocok"`) dengan tautan `"Hapus saringan"` menuju `/` dan form tetap terbuka untuk diubah. |
| `kost-ml` / Gemini mati | Tidak berpengaruh karena saringan tidak memanggil `kost-ml`. |

## Testing Strategy

1. **Uji unit (`web/tests/room-filter.test.ts`):** menguji `parseRoomFilter`, `hasActiveRoomFilter`, `roomFilterQuery`, `filterPublicRooms`, dan `filterResultCountText` untuk seluruh kasus valid, kombinasi, `unconfirmed`/status asing pada `tersedia=1`, `private_bathroom` lewat `facilityLabel`, nilai salah/kosong/array/asing/XSS, dan immutability input.
2. **Uji statis komponen (`web/tests/room-filter-view.test.ts`):** `renderToStaticMarkup` pada `RoomFilterForm` (default & aktif), memastikan `<form method="get" action="/">`, atribut `selected`/`checked`, tombol `"Terapkan"`, kemunculan `"Hapus saringan"` hanya saat aktif, ketiadaan `"use client"` / event handler JS / `wa.me`, serta penjaga sumber `page.tsx` tidak mengirim `searchParams` ke `MostAskedRooms` atau `CatalogContact`.
3. **Uji E2E Playwright (`web/e2e/room-filter.spec.ts`):** di 360 px (dan 1280 px) terhadap standalone build + Firebase Emulator Suite:
   - setiap saringan tunggal (`ac=ya`, `ac=tidak`, `kmd=1`, `rumah=depan`, `rumah=belakang`, `tersedia=1`);
   - kombinasi saringan lewat form GET;
   - hasil kosong (`"Tidak ada kamar yang cocok"` + `"Hapus saringan"`);
   - parameter salah & asing (HTTP 200, dianggap semua, tidak dipantulkan ke DOM);
   - URL dapat dibagikan + invarian QR Code & `"Tautan katalog"` di kedua server (`SERVERS[0]` & `SERVERS[1]`);
   - tanpa JavaScript (`javaScriptEnabled: false`): pengiriman form interaktif dengan UA non-streaming (`WhatsApp/2`) dan verifikasi HTML awal + metadata pratinjau dengan UA browser biasa (**[turunan F7]**);
   - invarian `"Paling banyak ditanyakan"` tidak ikut tersaring, `"Tanya pengelola"` tidak berubah, target sentuh minimal 44 px (`expectTouchTargets`), tanpa gulir mendatar 360/1280 px, tanpa request host luar, dan kondisi Firestore mati di `/?ac=ya`.
4. **Uji regresi penuh:** `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, `npm run test:e2e`, dengan log di `F:\kost-scratch\`.

## Design Decisions

| ID | Keputusan `[turunan]` | Alasan |
| --- | --- | --- |
| `F1` | Memeriksa kamar mandi dalam lewat `room.facilities.includes(facilityLabel("private_bathroom"))` pada `PublicRoom` | Menjaga allow-list `PublicRoom` (`project-foundation` 7.2), daftar ekspor `rooms.ts`, dan sumber data tunggal `listPublicRooms()`, sekaligus tetap kompatibel dengan dokumen lama. |
| `F2` | Parameter `ac=ya\|tidak`, `kmd=1`, `rumah=depan\|belakang`, `tersedia=1`; array ambil elemen pertama; nilai lain/kosong/asing diabaikan | Berbahasa Indonesia, seragam dengan `URLSearchParams.get()`, aman terhadap input sembarang dan `<option value="">` milik HTML form GET. |
| `F3` | Jumlah hasil `"Menampilkan {n} kamar."` / `"Menampilkan {m} dari {n} kamar."`; hasil saringan kosong menampilkan `"Tidak ada kamar yang cocok"` + `"Hapus saringan"`; 0 kamar publik tetap `catalog-empty` | Membedakan dengan jelas antara katalog belum punya kamar vs saringan tidak cocok, tanpa mematahkan `public-catalog` R1.7. |
| `F4` | Kotak pemberitahuan simulasi mengikuti kamar yang tampil (`filtered.some(...)`) | Menghindari pemberitahuan simulasi muncul saat tidak ada kamar simulasi di daftar yang terlihat; identik dengan sebelumnya di `/`. |
| `F5` | Tautan `"Muat ulang"` di `CatalogFailed` menuju `/${query}` (atau `/` bila tanpa saringan) | Mempertahankan pilihan saringan saat mencoba ulang, dan tetap `href="/"` di `/` (`public-catalog` R1.8). |
| `F6` | `RoomFilterForm` Server Component murni, `<form method="get" action="/" key={query}>`, dua `<select>` (`AC`, `Rumah`), dua `<label>`-membungkus checkbox, tombol `Terapkan`, tautan `<a href="/">Hapus saringan</a>`, tanpa token warna baru | Memenuhi 360 px, target sentuh >= 44 px (`expectTouchTargets`), kontras `docs/tampilan.md`, dan reset kontrol yang andal tanpa JS klien. |
| `F7` | Pengujian tanpa JavaScript (`javaScriptEnabled: false`) memverifikasi pada UA `WhatsApp/2` dan UA browser biasa bahwa HTML awal dari server memuat `<form method="get" action="/">`, atribut `selected`/`checked`, hanya kamar yang cocok, hasil kosong + `"Hapus saringan"`, serta metadata pratinjau yang identik dengan `/` | Jujur terhadap batas streaming Next.js 16.4.6 `cacheComponents` yang sudah diterima pemilik repo pada 24 November 2026 (`docs/keputusan.md`): pada Next.js 16.4.6, isi `<Suspense>` di `/` tetap di-stream dalam `<div hidden>` saat JS mati (hanya `<head>` metadata yang tidak di-stream untuk `WhatsApp/2`). |
| `F8` | Tanpa paket baru, tanpa perubahan env Cloud Run, nol kebocoran nilai sensitif di repo/log/output | Mematuhi `CLAUDE.md` bagian 4 & 12 serta instruksi pemilik repo 1 Desember 2026. |

## Risks and Open Verification

- **Batas streaming Next.js 16.4.6 `cacheComponents` tanpa JavaScript (`F7`):** seperti tercatat di `docs/keputusan.md` (24 November 2026) dan `public-catalog` design bagian *Risks*, karena `CatalogRooms` membaca `searchParams` dan Firestore secara dinamis di dalam `<Suspense>`, saat JavaScript dimatikan isi `<Suspense>` dikirim sebagai `<div hidden>` dan membutuhkan `$RC(...)` untuk ditampilkan (baik pada UA browser biasa maupun `WhatsApp/2` untuk tubuh halaman; untuk `WhatsApp/2`, `<head>` metadata tetap utuh tanpa streaming). Form saringan sendiri murni HTML `<form method="get" action="/">` tanpa `"use client"` maupun handler JS, dan HTML awal untuk setiap URL tersaring sudah memuat form, kontrol terpilih, daftar kamar tersaring, dan tautan `"Hapus saringan"`. Batas tampilan saat JS mati ini konsisten dengan batas yang sudah diterima untuk seluruh halaman publik dan dicatat jujur di `docs/testing/room-filter.md`.
- **Dokumen dengan `"Kamar mandi dalam"` di `otherFacilities`:** karena `PublicRoom.facilities` menggabungkan label baku dan `otherFacilities`, kamar yang menulis persis `"Kamar mandi dalam"` di `otherFacilities` juga akan cocok dengan `kmd=1`. Dalam alur normal panel pengelola, kamar mandi dalam dipilih dari daftar baku `private_bathroom`; perilaku ini konsisten dengan tampilan publik.
- **Query kosong dari form GET (`/?ac=&rumah=&kmd=1`):** `<select>` dengan `<option value="">Semua</option>` mengirim `ac=` dan `rumah=` saat tombol `Terapkan` ditekan. `parseRoomFilter` mengabaikan nilai kosong dengan aman, sehingga `/?ac=&rumah=&kmd=1` dan `/?kmd=1` menghasilkan perilaku identik.
