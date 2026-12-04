# Design — public-catalog

> **Status:** ditulis 22 November 2026 dan disetujui pemilik repo pada tanggal yang sama, dengan jawaban di bagian akhir. Requirements disetujui pemilik repo pada tanggal yang sama. Tasks ada di `tasks.md`.
>
> **Perubahan 23 November 2026, disetujui pemilik repo pada tanggal yang sama:** bagian "Arahan tampilan", susunan katalog dan detail, kolom gaya tabel status, serta C11 sampai C16, dari arahan tampilan pemilik repo (`docs/tampilan.md`), untuk R1.12, R3.10, R4.9, dan R7.7 sampai R7.11.
>
> **Perubahan 24 November 2026, saat implementasi task 5 sampai 9:** rincian **[turunan]** C17 dan seterusnya ditambahkan di task yang memakainya, dan menunggu konfirmasi pemilik repo. Pada hari yang sama pemilik repo menerima C18, C20, C21, dan tambahan C10, dan menerima C17 serta C19 dengan perubahan (R1.11 dan R6.1 diubah): kartu memakai tanggal pendek dan satu label "Simulasi", kartu belum terkonfirmasi tidak mengulang teks statusnya, dan kartu "Bagikan katalog" memakai satu kalimat.
>
> **Perubahan 30 November 2026, disetujui pemilik repo pada tanggal yang sama:** menggantikan sebagian Jawaban 3. Menambahkan dua variabel konfigurasi opsional tervalidasi Zod (`KOST_MAPS_URL` dan `KOST_MAPS_EMBED_URL`, dibaca di server saat request, bukan `NEXT_PUBLIC_*`) untuk tautan tempat resmi dan sematan resmi Google Maps (*Bagikan > Sematkan peta*, tanpa API key) dengan cadangan pencarian koordinat dan OpenStreetMap bila kosong, serta rincian `C23`. Peta tetap baru dimuat setelah pengunjung mengetuk "Tampilkan peta".
>
> **Perubahan 30 November 2026 (pesan tombol WhatsApp halaman kamar), disetujui pemilik repo pada tanggal yang sama:** menggantikan sebagian Jawaban 1. `web/lib/whatsapp.ts` menerima `publicBaseUrl` dari server (`getConfig().publicBaseUrl` saat request, bukan dari header `Host` atau URL permintaan) dan menyusun tautan publik `<PUBLIC_BASE_URL>/kamar/<encodeURIComponent(kode)>` di baris terakhir pesan kamar (baris baru menjadi `%0A` di parameter `text` `wa.me`), selalu ke jalur publik `/kamar/...` dan tidak pernah ke `/pengelola`. "Tanya pengelola" di katalog (`generalMessage`/`whatsappGeneralUrl`) tidak berubah. Rincian `C24` ditambahkan.
>
> **Perubahan 3 Desember 2026 (keputusan pemilik repo):** R3.10 dicabut. Bilah WhatsApp halaman kamar tidak lagi menampilkan "Pesan bisa diubah sebelum dikirim." (teksnya **[turunan]**), dan konstanta `MESSAGE_EDITABLE_NOTE` dihapus. Perilaku tombol tidak berubah (R3.3). Teks serupa di `/pengelola/bagikan` tidak diubah. C11 juga diperbarui:
> - titik penanda foto di HP berada di atas foto, di tengah bawah, di dalam pil gelap semi-transparan;
> - setiap titik punya area ketuk 24×44 px, `aria-label`, dan tidak ada jarak antartitik, supaya 8 foto (`MAX_PHOTOS_PER_ROOM`) muat di 360 px;
> - penanda "{k} / {n}" dan titik hanya tampil bila foto lebih dari satu;
> - tidak ada lagi baris kosong di bawah foto.
>
> **Judul bagian:** judul tingkat dua memakai nama baku Kiro dalam bahasa Inggris, seperti `project-foundation/design.md`. Isinya berbahasa Indonesia.
>
> **Penanda:**
>
> - **[turunan]**: rincian yang saya tetapkan supaya requirement bisa dikerjakan dan diuji. Nomornya **C1**, **C2**, dan seterusnya, di tabel "Rincian turunan"; awalan C membedakannya dari T (`project-foundation`), A (`admin-auth`), dan K (`room-management`). C1 sampai C10 diterima pemilik repo, 22 November 2026, dengan tambahan pada C4.
> - **[asumsi]**, **[belum terverifikasi]**, dan **[nyata]**: seperti di `requirements.md` spec ini.
> - "`project-foundation` n.m" menunjuk kriteria spec 1; "Rn.m" menunjuk kriteria `requirements.md` spec ini.
>
> **Yang diperiksa (22 November 2026):** kode di `web` pada commit `1ceba7f`, terutama `app/(public)/page.tsx`, `app/(public)/kamar/[code]/page.tsx`, `lib/server/rooms.ts`, `lib/server/room-page.ts`, `lib/server/room-metadata.ts`, `lib/server/site.ts`, `lib/server/config.ts`, `lib/room-format.ts`, `app/api/whatsapp-clicks/route.ts`, `next.config.ts`; `docs/api-contract.md` 2.4 dan 2.5; indeks npm untuk pustaka QR Code.
>
> **Hasil uji:** 15 dari 15 task selesai (23–24 November 2026); bukti per kriteria ada di `docs/testing/public-catalog.md`. Bagian "Testing Strategy" tetap rencananya.

## Overview

Spec ini membuat dua halaman publik di atas pembacaan dan route spec 1:

- katalog `/`: kartu semua kamar publik, urut menurut status lalu kode, alamat dan peta, tautan "Tanya pengelola", dan QR Code katalog;
- halaman detail `/kamar/{code}`: menggantikan halaman minimal uji nyata dengan semua foto, fakta kamar, status, tombol WhatsApp, tautan berbagi, QR Code, alamat, dan peta;
- test Playwright alur utama `project-foundation` 21.8, yang mencakup bagian `admin-auth` dan `room-management`.

Tidak ada koleksi, field, route API, atau Server Action baru. Kontrak tidak berubah: tombol WhatsApp memakai `POST /api/whatsapp-clicks` (2.4) dan foto memakai `GET /foto/...` (2.5) apa adanya. Satu dependensi baru untuk QR Code, `qrcode-generator` 2.0.4, disetujui pemilik repo pada 22 November 2026 dan dipasang di task.

## Architecture

```mermaid
flowchart TB
    subgraph Server["kost-web, dirender saat request"]
        C["/ katalog<br>listPublicRooms, getSiteInfo"]
        D["/kamar/{code}<br>loadPublicRoom, getSiteInfo"]
        Q["lib/server/qr-code.ts<br>qrCodeSvg(url)"]
        WA["lib/whatsapp.ts<br>URL wa.me"]
    end
    subgraph Browser["Browser HP pengunjung"]
        B1["Tombol WhatsApp<br>(tautan biasa + sendBeacon)"]
        B2["Tanya pengelola<br>(tautan biasa)"]
        B3["Tampilkan peta<br>(iframe setelah diketuk)"]
        B4["Salin tautan"]
    end
    GME["www.google.com/maps/embed<br>(sematan resmi; cadangan OSM)"]
    GM["Google Maps<br>(KOST_MAPS_URL atau Maps URLs)"]
    WAPP["wa.me"]

    C --> Q
    D --> Q
    C --> WA
    D --> WA
    B1 -->|"POST /api/whatsapp-clicks"| Server
    B1 --> WAPP
    B2 --> WAPP
    B3 -->|"hanya setelah diketuk"| GME
    D -.->|"tautan"| GM
    C -.->|"tautan"| GM
```

Aturan yang dipakai:

- Halaman dirender di server, dan isi kamar ada di HTML awal (R7.6). Komponen klien hanya untuk tombol WhatsApp, salin tautan, peta, dan foto pengganti.
- Data dibaca saat request dari Firestore, tanpa `'use cache'` (`project-foundation` 17.4). Bagian yang membaca data berada di dalam `<Suspense>` dengan tampilan memuat (R1.9, R2.10).
- Tidak ada panggilan ke `kost-ml` (R7.5).
- Tidak ada isi pihak ketiga sebelum pengunjung mengetuk "Tampilkan peta" (R5.8, R6.4).

## Components and Interfaces

### Arahan tampilan

Semua layar spec ini, dan layar `admin-auth` serta `room-management`, mengikuti `docs/tampilan.md`: token warna, pasangan warna dengan minimum kontrasnya, huruf, bentuk, ikon, status, dan susunan layar. Berkas itu menjadi rujukan. Nilai di bawah ini hanya menunjuk letaknya di kode.

- **Token:** blok `@theme` di `web/app/globals.css`, yang kini hanya berisi `@import "tailwindcss"`. Nama dan nilai token sama dengan tabel "Token warna" di `docs/tampilan.md`, sehingga kelas Tailwind seperti `bg-page` atau `text-ink-3` tersedia. `body` berlatar `page` dengan teks `ink`, menggantikan `bg-white` dan `text-neutral-900` di `web/app/layout.tsx`.
- **Huruf:** `Plus_Jakarta_Sans` dari `next/font/google` di `web/app/layout.tsx`, dengan `subsets: ["latin"]`, `display: "swap"`, dan `variable` yang dipakai `--font-sans` di `@theme`. Berkas huruf diunduh saat build dan disajikan dari `/_next/static/media/` milik `kost-web` (R7.10). Tidak ada paket baru, karena `next/font` bagian dari `next`.
- **Ikon:** `web/components/ui/icons.tsx` (server), berisi komponen SVG garis dengan `aria-hidden="true"` dan `stroke="currentColor"`, sesuai daftar di `docs/tampilan.md`. Tanpa emoji dan tanpa logo WhatsApp resmi.
- **Pil status:** `web/components/ui/status-pill.tsx` (server), `StatusPill({ status })` berisi ikon, label dari `ROOM_STATUS_LABELS`, dan warna token (R7.11). Dipakai `room-status.tsx` di spec ini dan baris daftar `room-management` (K17).
- **Foto pengganti:** satu pola garis diagonal `placeholder-a` dan `placeholder-b` dengan label dan ikon `placeholder-ink` (C16), dipakai kartu, detail, dan gambar kecil panel.
- **Kolom isi:** paling lebar 480 px di tengah layar, dengan margin samping 20 px (C15).
- **Kontras:** `web/tests/design-tokens.test.ts` membaca tabel "Token warna" dan "Pasangan warna" di `docs/tampilan.md` serta `@theme` di `globals.css`. Test gagal bila sebuah token berbeda atau sebuah pasangan kurang dari minimumnya (R7.7, R7.8).

### Katalog `/`

`web/app/(public)/page.tsx` menggantikan placeholder.

- Kepala putih **[turunan C14]**:
  - ikon rumah di kotak `accent`;
  - "Kost Umik Susi" dari `KOST_NAME`, dan "Surabaya" dari konstanta baru `KOST_CITY` di samping `KOST_NAME` di `lib/server/site.ts`;
  - tautan "Tanya" bergaris ke `#tanya-pengelola`, setinggi minimal 44 px. Tautan ini tetap ada saat nomor WhatsApp kosong, karena bagian itu tetap memuat keterangan C7.
- Judul "Kamar kost dekat kampus UPN" dan satu kalimat pengantar "Lihat foto, harga, fasilitas, dan status setiap kamar, lalu tanyakan langsung ke pengelola." **[turunan C13]**.
- Lalu `<Suspense fallback={<CatalogLoading/>}>` berisi `CatalogRooms`, lalu bagian lokasi dan kontak. `CatalogLoading` menulis "Memuat daftar kamar…" dengan `role="status"` **[turunan C18]**. `CatalogRooms`, `CatalogLoading`, dan teksnya ada di `web/components/catalog/catalog-rooms.tsx`, dan kepala di `catalog-header.tsx`, karena berkas `page.tsx` hanya boleh mengekspor halaman.
- `CatalogRooms` (server): `await connection()` lalu `listPublicRooms()`:
  - berhasil dan berisi:
    - kotak pemberitahuan berlatar `simulated-bg` bila minimal satu kamar punya `isDataSimulated` atau `isStatusSimulated` benar: "Sebagian kamar di halaman ini memakai data simulasi untuk uji coba, bukan data usaha. Kamar itu diberi label Simulasi." (R1.12) **[turunan C13]**;
    - judul "Semua kamar" dengan keterangan "Kamar tersedia tampil lebih dulu, lalu yang belum terkonfirmasi, lalu yang terisi." **[turunan C13]**;
    - kartu dalam urutan `sortCatalogRooms` (R1.1 sampai R1.6);
  - berhasil dan kosong: "Belum ada kamar yang bisa ditampilkan." (R1.7);
  - `AppError` `SERVICE_UNAVAILABLE`: "Data kamar belum bisa dimuat. Muat ulang halaman ini sebentar lagi." dengan tautan `<a href="/">Muat ulang</a>`, dan tanpa keterangan kosong (R1.8). Error lain diteruskan ke `error.tsx`.
- Bagian lokasi dan kontak berada di luar batas Suspense kamar, sehingga tetap tampil saat daftar kamar kosong atau gagal (R1.7). Urutannya dari arahan tampilan:
  1. tempat bagian "Paling banyak ditanyakan" (komentar, C1);
  2. blok "Tanya pengelola" (`id="tanya-pengelola"`) berlatar `accent`, dengan `AskManagerLink` sebagai tombol putih, atau keterangan C7 bila nomor kosong (R3.9);
  3. kartu Lokasi dengan `SiteLocation` (R5);
  4. kartu "Bagikan katalog": `QrCode` untuk `${PUBLIC_BASE_URL}/` di kiri dengan keterangannya (R4.5), dan di kanan `ShareLink` untuk URL yang sama dengan tombol "Salin tautan" (R4.9). Satu-satunya kalimat di kartu adalah keterangan QR Code (C19). Di layar sempit kedua kolom tetap berdampingan selama muat dalam 360 px, dan menumpuk bila tidak **[turunan C13]**;
  5. catatan kaki kecil: "Harga dan ketersediaan bisa berubah. Pastikan ke pengelola sebelum datang." **[turunan C13]**.
- Tempat bagian "Paling banyak ditanyakan" (spec `popular-rooms`) dan widget chat (spec `model-service-chatbot`) ditandai dengan komentar di `page.tsx`, tanpa isi dan tanpa elemen kosong (R1.10) **[turunan C1]**.

`sortCatalogRooms(rooms)` di `web/lib/catalog.ts` (baru, murni) **[Jawaban 6]**: kelompok `available`, lalu `unconfirmed`, lalu `occupied`; di dalam kelompok menurut kode. Status di luar tiga nilai masuk kelompok `unconfirmed`, seperti `summarizeRooms`. `listPublicRooms` tidak diubah, karena dipakai juga oleh chat dan "Paling banyak ditanyakan".

### Kartu kamar

`web/components/catalog/room-card.tsx` (server). Seluruh kartu adalah tautan ke `/kamar/{code}` (R1.3). Kartu berlatar `surface`, radius 16 px, garis 1 px `card-line`, tanpa bayangan.

- Foto sampul `thumb.webp` di kotak setinggi 190 px dengan `object-cover`. Atribut lebar dan tinggi dari entri foto tetap dinyatakan, dan kotaknya berukuran tetap, sehingga halaman tidak bergeser (R1.2, R7.4). `loading="lazy"` kecuali tiga kartu pertama **[turunan C2]**. `StatusPill` di pojok kiri atas foto. Tanpa foto: tempat pengganti "Foto belum tersedia" (R2.7). Gagal dimuat: `PhotoWithFallback` (di bawah).
- Urutan isi dari arahan tampilan: kode dan tipe dengan label kecil "Simulasi" di sampingnya bila perlu, harga 20 px berat 800 dengan "per bulan", lalu satu baris letak, AC, dan tanggal pembaruan, lalu fasilitas. Baris fakta ditulis "{letak} · {AC atau Tanpa AC} · Diperbarui {tanggal pendek}" untuk kamar tersedia dan terisi, dengan titik tengah sebagai pemisah; tanggal pendek dari `formatWibShortDate` di `web/lib/room-format.ts` ("23 Nov", WIB, tanpa tahun), di dalam `<time dateTime>` dengan `title` berisi tanggal lengkap. Teksnya dari `cardStatusDate(status, statusUpdatedAt)`. Kamar belum terkonfirmasi, dan kamar tersedia atau terisi tanpa waktu status, hanya "{letak} · {AC atau Tanpa AC}": pil status sudah menulis "Belum terkonfirmasi" (R1.11, C4; C17 diubah pemilik repo, 24 November 2026).
- Fasilitas kartu dari fungsi murni `cardFacilityText(facilities)` di `web/lib/catalog.ts`: paling banyak empat label dipisah koma, lalu ", dan {n} lainnya" bila lebih (C3); tanpa fasilitas, baris itu tidak tampil **[turunan C17]**.
- Kode, tipe, nama bila ada, harga `formatMonthlyPrice` (termasuk "Harga belum tersedia", R2.5), letak `HOUSE_LABELS`, "AC" atau "Tanpa AC", fasilitas (paling banyak empat, lalu "dan {n} lainnya") **[turunan C3]**.
- `StatusPill` di foto dan tanggal pendek di baris fakta (R1.5, R1.11).
- Satu label kecil "Simulasi" (`SIMULATED_SHORT_LABEL` di `web/lib/room-format.ts`, dipakai juga baris panel) di samping kode bila `isDataSimulated` atau `isStatusSimulated` benar (R6.1). Penjelasannya ada di kotak pemberitahuan katalog (R1.12) dan di halaman detail, yang memakai `SIMULATED_DATA_LABEL` dan `SIMULATED_STATUS_LABEL`.
- Tanpa tombol WhatsApp (R3.7).

### Status

`web/components/catalog/room-status.tsx` (server) dan teks di `web/lib/room-format.ts`:

| Status | Label | Keterangan | Gaya (`docs/tampilan.md`) | Ikon |
| --- | --- | --- | --- | --- |
| `available` | Tersedia | "Diperbarui {tanggal WIB}" | `available-bg`, `available-ink` | centang |
| `occupied` | Terisi | "Diperbarui {tanggal WIB}" | `occupied-bg`, `occupied-ink` | gembok |
| `unconfirmed` | Belum terkonfirmasi | "Ketersediaan belum dikonfirmasi" | `unconfirmed-bg`, `unconfirmed-ink`, garis 1,5 px putus-putus `unconfirmed-line` | lingkaran info, tidak pernah centang |

Kolom "Keterangan" berlaku untuk halaman detail. Kartu katalog memakai tanggal pendek "Diperbarui {d MMM}" untuk tersedia dan terisi, dan tidak menulis keterangan untuk belum terkonfirmasi, karena label pilnya sudah tertulis (R1.11, pemilik repo 24 November 2026).

Label status tetap "Belum terkonfirmasi"; mockup menulis "Belum dikonfirmasi", dan teks mockup mengikuti label yang berlaku (pemilik repo, 23 November 2026). Ikon disembunyikan dari pembaca layar (R7.11).

- Belum terkonfirmasi tidak pernah memakai label, warna, atau ikon tersedia (R1.5, R2.4) **[turunan C4]** untuk warnanya.
- Status tidak pernah dibedakan hanya dengan warna: setiap status selalu ditulis sebagai teks, yaitu label dan keterangannya di tabel, di kartu maupun halaman detail. Warna dan garis hanya tambahan (C4, tambahan pemilik repo 22 November 2026).
- `formatWibDate(iso)` (baru) di `lib/room-format.ts`: `Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" })`, misalnya "22 November 2026". `statusUpdatedAt` kosong membuat keterangan tanggal tidak tampil (R2.3).

### Halaman detail `/kamar/{code}`

`web/app/(public)/kamar/[code]/page.tsx` diperluas. `loadPublicRoom` tetap satu pembacaan untuk metadata dan halaman (`project-foundation` 18.7).

- `RoomDetail` (server, di dalam Suspense):
  - `null`: `notFound()`, halaman tidak ditemukan yang sama untuk kode tidak dikenal, draf, dan tidak aktif (R2.8, R4.7);
  - `AppError` `SERVICE_UNAVAILABLE`: "Data kamar belum bisa dimuat. Muat ulang halaman ini sebentar lagi." dengan tautan ke URL yang sama dan ke katalog, bukan halaman tidak ditemukan (R2.9);
  - isi, dalam urutan arahan tampilan:
    - tautan "Semua kamar" ke `/` di atas, setinggi minimal 44 px. Di halaman ini tautan itu menggantikan "Kembali ke katalog". Halaman tidak ditemukan, `error.tsx`, dan `global-error.tsx` tetap memakai "Kembali ke katalog", yang dicari `web/e2e/room-page.spec.ts`;
    - galeri semua foto `large.webp` dalam urutan tersimpan (C11), dengan lebar dan tinggi, foto pertama `priority` dan sisanya `loading="lazy"` (R2.1, R7.4);
    - label simulasi (R6.1) dan kode kamar; judul (tipe, atau nama bila ada) **[turunan C20]**; harga 26 px berat 800 dengan "per bulan";
    - `StatusPill` dengan tanggal pembaruan atau keterangannya, dan ajakan menanyakan ke pengelola untuk belum terkonfirmasi (R2.3, R2.4);
    - dua kotak info "Letak" (`HOUSE_LABELS`) dan "Pendingin" ("AC" atau "Tanpa AC") (R2.1);
    - kartu fasilitas dua kolom dengan ikon centang per fasilitas, berisi semua fasilitas (R2.1). Centang di sini menandai fasilitas yang ada, bukan status;
    - kartu bagikan `share-room.tsx`: `QrCode` dan `ShareLink` untuk URL kamar dari `roomPageUrl`, yang dihitung `page.tsx` saat request (R4.1 sampai R4.3, R4.6), dengan tata letak kartu "Bagikan katalog" **[turunan C22]**;
    - kartu lokasi: `SiteLocation` (R5);
    - bilah WhatsApp yang menempel (C12): `WhatsappButton` tanpa keterangan tambahan (R3.10 dicabut 3 Desember 2026), atau keterangan nomor kosong (R3.6).
- Teks alternatif setiap foto dari `photoAltText(code, altText)` (design `room-management`, "Teks alternatif bawaan").
- `generateMetadata` tetap memakai `buildRoomMetadata` (R2.11). Bila `loadPublicRoom` gagal dengan `SERVICE_UNAVAILABLE`, metadata menjadi judul situs dengan `robots: { index: false }`, supaya halaman tidak jatuh ke `error.tsx` dan pratinjau tidak menyimpan halaman gagal **[turunan C5]**. Status HTTP tetap 200 karena Cache Components, seperti halaman panel (`project-foundation` design, "Status halaman gagal: 200, bukan 503").

### Foto dengan pengganti

`web/components/catalog/photo-with-fallback.tsx` (klien): `<img>` lewat `next/image` dengan `unoptimized`, seperti halaman minimal sekarang. `onError` mengganti gambar dengan kotak berukuran sama berisi teks alternatifnya dan "Foto belum bisa dimuat." (R2.6). Error yang terjadi sebelum hydration tidak hilang: `next/image` 16.4.6 memasang ulang `src` sesudah hydration bila ada `onError` (`dist/client/image-component.js`), sehingga error terulang dan tertangkap; dibuktikan e2e di task 9. Kotak pengganti adalah `PhotoPlaceholder` di `web/components/catalog/photo-placeholder.tsx` (server), dipakai juga untuk "Foto belum tersedia". Keterangan kamar tidak bergantung pada foto. Kotak pengganti, termasuk "Foto belum tersedia" (R2.7), memakai pola garis diagonal dengan label dan ikon `placeholder-ink` (C16).

### Galeri halaman detail

`web/components/catalog/room-gallery.tsx` (server) **[turunan C11]**:

- Foto utama setinggi 290 px dalam satu baris geser mendatar dengan `scroll-snap-type: x mandatory`. Setiap foto mengisi lebar kolom dengan `object-cover`, dan punya `id="foto-{k}"` serta penanda "{k} / {n}" di pojoknya. Baris ini menggulir di dalam dirinya sendiri, jadi halaman tidak bergulir mendatar (R7.1).
- Di bawahnya, baris gambar kecil (`thumb.webp`) berupa tautan `#foto-{k}`, setinggi minimal 44 px, dengan alt yang sama dari `photoAltText`. Tautan menggeser baris foto tanpa JavaScript.
- Semua foto ada di HTML awal dalam urutan tersimpan, sehingga test "semua foto dalam urutan" tetap berlaku.
- Satu foto: tanpa penanda "k / n", tanpa titik, dan tanpa baris gambar kecil (diubah 3 Desember 2026; sebelumnya "1 / 1"). Tanpa foto: satu kotak pengganti setinggi 290 px (R2.7).
- Di HP (pembaruan 3 Desember 2026), titik penanda `#foto-{k}` berada di atas foto, di tengah bawah, di dalam pil gelap semi-transparan. Area ketuk tiap titik 24×44 px tanpa jarak antartitik, dengan `aria-label` "Foto {k} dari {n}". Tidak ada baris kosong di bawah foto.

### Tombol WhatsApp dan "Tanya pengelola"

`web/lib/whatsapp.ts` (baru, murni, tanpa impor server):

```ts
export function publicRoomUrl(publicBaseUrl: string, code: string): string;
export function roomMessage(kostName: string, room: { code: string; roomType: string }, publicBaseUrl: string): string;
export function generalMessage(kostName: string): string;
export function whatsappDigits(number: string | null): string | null;
export function whatsappRoomUrl(
  number: string | null,
  kostName: string,
  room: { code: string; roomType: string },
  publicBaseUrl: string,
): string | null;
export function whatsappGeneralUrl(number: string | null, kostName: string): string | null;
export const WHATSAPP_MISSING_NOTE: string; // C7
```

- Pesan kamar **[asumsi]** (diperbarui 30 November 2026): `"Halo, saya ingin bertanya tentang kamar {kode} ({tipe}) di Kost Umik Susi. Apakah kamar ini masih tersedia?\n{PUBLIC_BASE_URL}/kamar/{encodeURIComponent(kode)}"` (R3.2). Tautan pada baris terakhir dibangun oleh `publicRoomUrl(publicBaseUrl, room.code)` dengan `publicBaseUrl` yang dibaca di server saat request (`getConfig().publicBaseUrl` di `web/app/(public)/kamar/[code]/page.tsx`, diteruskan ke `RoomDetailPage` → `WhatsappBar`, keduanya komponen server), bukan dari header `Host` atau URL permintaan, selalu menunjuk jalur publik `/kamar/...`, dan tidak pernah `/pengelola` **[turunan C24]**. Pesan umum **[asumsi]**: "Halo, saya ingin bertanya tentang kamar di Kost Umik Susi." (R3.9), tidak berubah dan tanpa tautan kamar. "Kost Umik Susi" diambil dari `KOST_NAME` di `lib/server/site.ts`, diberikan halaman sebagai argumen, bukan ditulis ulang.
- URL: `https://wa.me/{digit}?text={encodeURIComponent(pesan)}` (R3.1), sehingga `\n` di pesan kamar menjadi `%0A` dan kode kamar di dalam tautan ter-encode dengan benar.
- `whatsappDigits` hanya menyimpan angka dari `WHATSAPP_NUMBER`; hasil tanpa angka dianggap kosong dan URL menjadi `null` **[turunan C6]**. Bahwa nomor harus berawalan 62 (format wa.me, tanpa `+` dan tanpa 0 di depan) menjadi pemeriksaan di `gcp-deployment`, di daftar bawaan berkas bukti spec 1 (jawaban pemilik repo atas design); kode tidak mengubah awalan 0 menjadi 62.
- URL `null`: tombol dan tautan umum tidak dirender, diganti "Kontak WhatsApp pengelola belum tersedia." (R3.6, R3.9) **[turunan C7]**.

`web/components/catalog/whatsapp-button.tsx` (klien), hanya di halaman detail (R3.7):

- `<a href={url} target="_blank" rel="noopener noreferrer">Tanya kamar ini lewat WhatsApp</a>`, jadi tautannya tidak bergantung pada JavaScript (R3.5). Di browser biasa tanpa JavaScript, isi halaman yang di-stream, termasuk tombol ini, tidak tampil; lihat "Risks" (pemilik repo, 24 November 2026).
- `onClick`: di dalam `try`, `navigator.sendBeacon("/api/whatsapp-clicks", JSON.stringify({ room_code: code }))` bila tersedia; tanpa `preventDefault` dan tanpa menunggu (R3.4, R3.5). Body string dikirim sebagai `text/plain`, yang sudah diterima route (`project-foundation` design, "Klik WhatsApp", task 42).
- Tidak ada pengiriman pesan dari `kost-web` (R3.3).
- Tampil di bilah yang menempel di bawah layar **[turunan C12]**:
  - `position: sticky; bottom: 0` di dalam kolom halaman detail, latar `surface`, garis atas `card-line`, dan bayangan tipis, satu-satunya bayangan di aplikasi;
  - isinya tombol utama 48 sampai 52 px berlatar `accent` dengan ikon gelembung pesan (bukan logo WhatsApp resmi), tanpa keterangan "Pesan bisa diubah sebelum dikirim." (R3.10 dicabut 3 Desember 2026);
  - karena bilah itu sticky, bukan fixed, isi terakhir halaman tidak tertutup bilah;
  - bila URL `null`, bilah berisi keterangan C7.

`web/components/catalog/ask-manager-link.tsx` (server), hanya di katalog: tautan biasa ke `whatsappGeneralUrl`, berlabel "Tanya pengelola", tanpa beacon, sehingga tidak dihitung di "Paling banyak ditanyakan" (R3.9).

### Tautan berbagi

`web/components/catalog/share-link.tsx` (klien), dengan URL dari server:

- URL kamar dari `roomPageUrl(publicBaseUrl, code)` yang sudah ada di `lib/server/room-metadata.ts`, dibaca saat request (R4.1, R4.6). Kode kamar hanya berisi `A-Z`, angka, dan tanda hubung, jadi URL tidak pernah menunjuk `/pengelola` (R4.1).
- Tampilan: URL sebagai `<input readonly>` yang bisa dipilih, dan tombol "Salin tautan" bergaris `control-line` dengan ikon salin.
- Dipakai juga di kartu "Bagikan katalog" untuk `${PUBLIC_BASE_URL}/`, dengan perilaku salin dan cadangan yang sama (R4.9).
- `navigator.clipboard.writeText(url)`: berhasil menampilkan "Tautan tersalin." (`role="status"`). Gagal atau tidak tersedia: teks di kolom dipilih (`select()`) dan tampil "Tautan belum tersalin. Salin teks di kolom ini secara manual." (R4.2).

### QR Code

`web/lib/server/qr-code.ts` (baru, `server-only`):

```ts
export function qrCodeSvg(url: string): string | null;
```

- Membuat SVG dengan tingkat koreksi kesalahan M dan zona tepi 4 modul **[turunan C8]**, dari URL tepat yang sama dengan tautan berbagi (R4.3) atau `${PUBLIC_BASE_URL}/` untuk katalog (R4.5).
- `web/components/catalog/qr-code.tsx` (server) merender `<img src="data:image/svg+xml;base64,…" width="192" height="192" alt="QR Code untuk {url}">` dan keterangan "Pindai untuk membuka halaman ini". Gambar data URI tidak memuat apa pun dari luar dan bisa disimpan atau dicetak.
- Pustaka gagal (`null`): QR Code tidak tampil; tautan teks tetap ada.
- Dibuat setiap request, tanpa cache. Untuk sekitar 20 kamar biayanya kecil **[turunan C9]**.

**Dependensi baru, disetujui pemilik repo 22 November 2026, dipasang di task:**

| Paket | Versi (indeks npm, 22 November 2026) | Lisensi | Alasan |
| --- | --- | --- | --- |
| `qrcode-generator` | 2.0.4 | MIT | Tanpa dependensi, tipe TypeScript bawaan (`dist/qrcode.d.ts`), ESM, dan bisa membuat SVG di server tanpa kanvas. |

Dibandingkan:

- `qrcode` 1.5.4 (MIT) membawa `yargs`, `pngjs`, dan `dijkstrajs` untuk fitur CLI dan PNG yang tidak dipakai, dan butuh `@types/qrcode` 1.5.6;
- `uqr` 0.1.3 (MIT) masih versi 0.x.

Paket dipasang dengan versi persis di `dependencies` di task tersendiri.

### Alamat dan peta

Konfigurasi di `web/lib/server/config.ts` (server-only, dibaca saat request, bukan `NEXT_PUBLIC_*`, divalidasi Zod; pembaruan pemilik repo 30 November 2026):

- `KOST_MAPS_URL` (opsional): URL `https`, tanpa `port`/userinfo dan tanpa parameter `key`, dengan host salah satu dari `maps.app.goo.gl` (path non-root), `maps.google.com`, atau `www.google.com` dengan path `/maps` atau diawali `/maps/`.
- `KOST_MAPS_EMBED_URL` (opsional): URL `https`, tanpa `port`/userinfo, host `www.google.com`, path `/maps/embed` atau diawali `/maps/embed/`, tanpa parameter `key` dan bukan jalur API berbayar `/maps/embed/v1`.
- Nilai tidak valid ditolak saat mulai (`checkConfigAtStartup`) maupun saat request dengan `ConfigError` yang hanya menyebut nama variabel dan aturan, tanpa pernah mencetak nilainya.
- `getSiteInfo()` di `web/lib/server/site.ts` menambahkan `mapsUrl: string | null` dan `mapsEmbedUrl: string | null` pada `SiteInfo` (payload ke `kost-ml` di `/api/chat` tetap hanya mengirim `name` dan `address`).

`web/components/catalog/site-location.tsx` (server) dengan `getSiteInfo()`:

- Alamat teks `KOST_ADDRESS` selalu tampil, di luar komponen peta (R5.1, R5.4).
- Tautan "Buka di Google Maps" (`target="_blank"`, `rel="noopener noreferrer"`): memakai `site.mapsUrl` bila terisi, atau cadangan `https://www.google.com/maps/search/?api=1&query={lat},{lng}` bila kosong dan kedua koordinat ada (R5.2).
- `MapPreview`: memakai sematan resmi Google Maps (`provider: "google"`, `embedUrl: site.mapsEmbedUrl`) bila `site.mapsEmbedUrl` terisi, atau cadangan OpenStreetMap (`provider: "osm"`, `lat`, `lng`) bila kosong dan kedua koordinat ada (R5.3).
- Bila `mapsUrl`, `mapsEmbedUrl`, dan salah satu koordinat kosong: hanya alamat teks (R5.5).

`web/components/catalog/map-preview.tsx` (klien) **[turunan C10, C23]**:

- Awal: kotak setinggi 240 px berlatar pola foto pengganti, berisi ikon penanda peta, tombol "Tampilkan peta" bergaris, dan keterangan sumber: `"Peta dimuat dari Google Maps."` untuk mode Google Maps, atau `"Peta dimuat dari OpenStreetMap."` untuk cadangan OSM. Tidak ada elemen yang memuat apa pun dari luar (R5.8). Kotak itu sama tingginya dengan iframe, sehingga halaman tidak bergeser setelah diketuk.
- Setelah diketuk: `<iframe>` dengan `src` sesuai mode (`embedUrl` Google Maps atau `osmEmbedUrl(lat, lng)`):
  - `title="Peta lokasi {KOST_NAME}"`;
  - tinggi tetap 240 px dan lebar penuh, pas di layar 360 px tanpa gulir mendatar;
  - `loading="lazy"` dan `referrerPolicy="strict-origin-when-cross-origin"`, sehingga layanan peta hanya menerima Referer berisi origin `kost-web` saja, tanpa path halaman (tetap memenuhi Tile Usage Policy OSMF pada mode cadangan OSM **[turunan C10]**);
  - untuk cadangan OSM: bbox dibulatkan enam desimal (`Number(x.toFixed(6))`) **[turunan C10]**.
- Atribusi `"© kontributor OpenStreetMap"` (`https://www.openstreetmap.org/copyright`, tinggi minimal 44 px) hanya tampil pada mode cadangan OpenStreetMap (sebelum dan sesudah peta dimuat); pada mode sematan resmi Google Maps, atribusi Google tampil di dalam sematan resmi itu sendiri **[turunan C23]**.
- Kegagalan iframe tidak bisa dideteksi dengan andal dari halaman. Karena itu alamat dan tautan Google Maps selalu tampil di luar komponen ini dan tidak menunggu iframe (R5.4).
- Tidak ada skrip peta dan tidak ada API key Google Maps di halaman kita; sematan hanya dimuat di dalam iframe setelah diketuk (R6.4).
- `next.config.ts` saat ini belum memasang CSP. Bila kelak dipasang untuk membatasi frame, `frame-src` mengizinkan hanya `https://www.google.com` untuk sematan Google Maps ini (dan `https://www.openstreetmap.org` hanya bila cadangan OSM dipakai); ini dicatat di "Risks".

## Data Models

Tidak ada perubahan oleh spec ini. Halaman memakai bentuk publik kamar (`project-foundation` design, "Bentuk publik kamar"), dengan `facilities` berupa daftar label setelah perubahan di spec `room-management` (K9 dan "PERUBAHAN BENTUK DOKUMEN" di sana). Spec ini tidak bergantung pada bentuk dokumen fasilitas, karena hanya membaca bentuk publik.

Tidak ada data pengunjung yang disimpan. Klik tombol WhatsApp dicatat route spec 1 sebagai kode kamar dan angka saja (`project-foundation` 15.9).

## Correctness Properties

| No | Sifat |
| --- | --- |
| CP1 | **Tidak pernah tersedia palsu.** Untuk setiap kamar `unconfirmed`, kartu dan halaman detail tidak memuat label "Tersedia", gaya tersedia, atau tanggal pembaruan. |
| CP2 | **Urutan.** Untuk setiap daftar kamar publik, katalog menampilkan semua kamar tersedia sebelum semua belum terkonfirmasi, dan semuanya sebelum semua terisi; di dalam kelompok, kode naik. |
| CP3 | **Tautan publik.** Setiap tautan berbagi dan isi QR Code berawalan `PUBLIC_BASE_URL` dan menunjuk `/` atau `/kamar/{code}`. |
| CP4 | **WhatsApp tetap terbuka.** Untuk setiap kegagalan pencatatan klik, termasuk JavaScript mati, tombol tetap berupa tautan `wa.me` yang bisa diikuti. |
| CP5 | **Pesan kamar.** URL tombol WhatsApp memuat kode, tipe kamar itu, dan tautan publik halaman kamar (`PUBLIC_BASE_URL/kamar/{encoded-code}`) di baris terakhir, dan tidak memuat data lain selain nama kost (diperbarui 30 November 2026). |
| CP6 | **Tanpa pihak ketiga sebelum diketuk.** Sebelum "Tampilkan peta" diketuk, halaman tidak membuat request ke host selain `kost-web`. |
| CP7 | **Isi sama dengan dokumen.** Setiap nilai kamar di halaman detail sama dengan dokumen Firestore kamar itu. |

## Error Handling

| Keadaan | Perilaku | Kriteria |
| --- | --- | --- |
| Firestore tidak terjangkau di katalog | Pesan gagal dengan tautan muat ulang; alamat dan kontak tetap tampil | R1.8 |
| Firestore tidak terjangkau di detail | Pesan gagal, bukan halaman tidak ditemukan; metadata situs dengan `noindex` | R2.9 |
| Tidak ada kamar publik | Keterangan kosong; alamat dan "Tanya pengelola" tetap tampil | R1.7 |
| Kode tidak dikenal, draf, tidak aktif, tautan salah | Halaman tidak ditemukan yang sama, dengan tautan ke katalog | R2.8, R4.7 |
| Harga kosong | "Harga belum tersedia" | R2.5 |
| Foto tidak ada atau gagal dimuat | Tempat pengganti dengan teks alternatif | R2.6, R2.7 |
| `WHATSAPP_NUMBER` kosong atau tanpa angka | Tombol dan tautan umum disembunyikan; keterangan tampil | R3.6, R3.9 |
| Pencatatan klik gagal atau JavaScript mati | Percakapan tetap terbuka | R3.5 |
| Salin tautan gagal | Teks dipilih dengan pesan salin manual | R4.2 |
| Pustaka QR Code gagal | QR Code tidak tampil; tautan teks tetap | R4.3 |
| Koordinat kosong | Hanya alamat teks | R5.5 |
| Pratinjau peta gagal atau diblokir | Alamat dan tautan Google Maps tetap tampil | R5.4 |
| `kost-ml` mati | Tidak berpengaruh; halaman tidak memanggilnya | R7.5 |

## Testing Strategy

Rencana; belum ada yang dijalankan.

**Vitest unit (`npm test`):**

- `sortCatalogRooms`: tiga kelompok, kode di dalam kelompok, status di luar daftar (CP2).
- `whatsapp.ts`: kedua pesan, `encodeURIComponent`, nomor dengan spasi, tanda hubung, atau `+`, nomor tanpa angka, dan `null` (CP5).
- `formatWibDate`: batas hari WIB, yaitu 16.59 dan 17.00 UTC.
- Teks status (C4): setiap status punya label dan keterangan teks yang tidak kosong dan saling berbeda, sehingga status terbaca tanpa warna.
- `qrCodeSvg`: SVG dari URL yang diberikan sama dengan keluaran pustaka untuk string itu, dan URL berbeda menghasilkan SVG berbeda. Pemindaian sungguhan tetap **[nyata]** R4.8.
- Test statis: `whatsapp-button.tsx` tidak memanggil `preventDefault`, dan `ask-manager-link.tsx` tidak memanggil `sendBeacon` atau `fetch`.
- Test metadata yang ada (`room-metadata.test.ts`) tetap lulus (R2.11).
- `design-tokens.test.ts` (R7.7, R7.8):
  - setiap token di tabel "Token warna" `docs/tampilan.md` ada di `@theme` `web/app/globals.css` dengan nilai sama, dan sebaliknya;
  - setiap pasangan di tabel "Pasangan warna" memenuhi minimumnya menurut rumus kontras WCAG 2.x, termasuk `placeholder-ink` terhadap kedua garis diagonal dan `unconfirmed-line` terhadap ketiga latarnya;
  - percobaan negatif saat task: satu nilai di salinan diubah sampai kurang dari minimum, dan test harus gagal.
- Test statis tanpa emoji: tidak ada karakter `\p{Extended_Pictographic}` di `web/app` dan `web/components`.
- `StatusPill`: setiap status punya ikon sendiri, dan `unconfirmed` tidak memakai ikon centang (R7.11).

**Playwright (`npm run test:e2e`, 360 px dan 1280 px, build standalone dengan emulator):**

Berkas `web/e2e/catalog.spec.ts`, `web/e2e/room-detail.spec.ts`, dan `web/e2e/main-flow.spec.ts`. Data kamar buatan atau simulasi berlabel; nomor WhatsApp, alamat, dan koordinat berupa nilai uji dari `e2e/env.ts`; tanpa Rp600 ribu (R5.6, R6.3).

- Katalog:
  - berisi: urutan kelompok, kartu memuat semua fakta, label simulasi, belum terkonfirmasi tanpa gaya tersedia (CP1, CP2);
  - status terbaca tanpa warna: dengan `page.emulateMedia({ forcedColors: "active" })` dan dengan CSS warna dimatikan, setiap kartu tetap memuat teks label statusnya (C4);
  - teks AC tepat sekali di setiap kartu, juga untuk dokumen lama yang menulis "AC" di fasilitas (`room-management` R11.9);
  - kosong: keterangan, alamat, dan "Tanya pengelola" tampil (R1.7);
  - gagal: server standalone dengan `FIRESTORE_EMULATOR_HOST` ke port tertutup (pola `standalone-process.ts`), dengan pesan gagal tanpa keterangan kosong (R1.8);
  - draf dan tidak aktif tidak tampil (R1.1);
  - isi kamar ada di HTML awal (`request.get`, tanpa JavaScript) (R7.6).
- Detail:
  - nilai sama dengan dokumen emulator (CP7);
  - teks AC tepat sekali (`room-management` R11.9);
  - semua foto dalam urutan;
  - foto gagal lewat `page.route` yang membatalkan `/foto/**`;
  - tanpa foto;
  - harga kosong pada dokumen yang ditulis langsung lewat Admin SDK;
  - status dan tanggal untuk ketiga status;
  - tidak ditemukan untuk kode salah, draf, dan tidak aktif;
  - gagal saat Firestore tidak terjangkau, bukan tidak ditemukan (R2).
- WhatsApp:
  - `href` memuat nomor uji dan pesan berisi kode dan tipe (CP5);
  - klik mengirim satu beacon, dan percakapan (halaman baru) tetap terbuka saat `page.route` membatalkan `/api/whatsapp-clicks` (CP4);
  - JavaScript mati: tautan tetap ada;
  - tautan umum di katalog tanpa beacon;
  - server dengan `WHATSAPP_NUMBER` kosong: tombol dan tautan umum tidak ada, keterangan tampil (R3).
- Tautan dan QR Code:
  - URL berawalan `PUBLIC_BASE_URL` uji;
  - salin berhasil dengan izin clipboard, dan gagal tanpa izin;
  - QR Code tampil di katalog dan detail;
  - satu build dijalankan dengan `PUBLIC_BASE_URL` lain memakai nilai baru (pola test 2.7 yang ada) (CP3, R4.6).
- Peta:
  - tidak ada request ke host selain `kost-web` sebelum diketuk (CP6);
  - setelah diketuk, `iframe` dengan `src` OpenStreetMap dan koordinat uji. Request ke `openstreetmap.org` dibatalkan dengan `page.route`, jadi test tidak bergantung pada internet; alamat dan tautan Google Maps tetap tampil (R5.3, R5.4);
  - koordinat kosong: hanya alamat (R5.5).
- `kost-ml` mati: katalog dan detail tetap tampil, memakai pola `ml-down.spec.ts` (R7.5).
- Tanpa gulir mendatar di 360 px dan 1280 px untuk katalog, detail, dan halaman tidak ditemukan (R7.1, R7.2).
- Arahan tampilan:
  - kotak simulasi tampil bila ada kamar simulasi dan tidak tampil bila tidak ada (R1.12);
  - keterangan "Pesan bisa diubah sebelum dikirim." **tidak** tampil di halaman kamar (R3.10 dicabut 3 Desember 2026);
  - "Salin tautan" di katalog untuk `PUBLIC_BASE_URL/`, berhasil dan gagal (R4.9);
  - setiap tautan dan tombol mandiri setinggi minimal 44 px, dan tombol utama 48 sampai 52 px (R7.9), dengan pola `MIN_TOUCH_TARGET_PX` di `web/e2e/panel-helpers.ts`;
  - bilah WhatsApp tidak menutup elemen terakhir halaman detail di 360 px setelah digulir ke bawah (C12);
  - galeri: penanda "k / n" di setiap foto bila foto lebih dari satu, titik `#foto-k` di atas foto di HP, dan tautan gambar kecil menunjuk `#foto-k` (C11).
- `web/e2e/fonts.spec.ts` (R7.10), di `/`, `/kamar/{code}`, `/pengelola/masuk`, dan `/pengelola/kamar`:
  - tidak ada request ke `fonts.googleapis.com` atau `fonts.gstatic.com`;
  - minimal satu berkas huruf dimuat dari `/_next/static/media/`;
  - `font-family` di `body` memuat nama keluarga hasil `next/font`, "Plus Jakarta Sans" (diperiksa di task 4a).

**Alur utama `web/e2e/main-flow.spec.ts`** (360 px; R8.1, R8.2; `project-foundation` 21.8):

1. Pengelola masuk lewat `/pengelola/masuk` dengan akun emulator (`admin-auth`).
2. Menambah kamar berlabel uji (`room-management`).
3. Mengunggah satu foto uji.
4. Menandainya terverifikasi, lalu tersedia.
5. Katalog: kartu kamar itu di kelompok tersedia, dengan foto, harga, dan tanggal.
6. Detail: nilai sama dengan dokumen; `href` WhatsApp memuat kode, tipe, dan template; QR Code ada.
7. Mengubah status menjadi terisi; katalog menampilkan "Terisi" setelah dimuat ulang (R8.2).
8. Mengembalikan kamar ke draf; kamar hilang dari katalog dan detail menjadi halaman tidak ditemukan (R8.2).
9. Keluar; halaman panel tidak bisa dibuka lagi tanpa masuk.

**Tidak diuji di sini:** R3.8, R4.8, dan R5.7 (**[nyata]**: pemeriksaan manusia di HP, di spec `gcp-deployment` atau saat demo).

## Design Decisions

### Ditetapkan pemilik repo, 22 November 2026

Jawaban atas requirements dan jawaban lanjutan, lihat `requirements.md` bagian "Jawaban pemilik repo". Jawaban atas design ada di bagian akhir berkas ini.

### Rincian turunan

C1 sampai C10 diterima pemilik repo, 22 November 2026, dengan tambahan pada C4.

| No | Hal | Rincian |
| --- | --- | --- |
| C1 | Tempat bagian spec lain | Ditandai komentar di `page.tsx` katalog, tanpa elemen kosong. |
| C2 | Pemuatan foto katalog | `loading="lazy"` kecuali tiga kartu pertama. |
| C3 | Fasilitas di kartu | Paling banyak empat, lalu "dan {n} lainnya"; halaman detail menampilkan semuanya. |
| C4 | Gaya status | Hijau untuk tersedia, abu-abu tua untuk terisi, kuning pucat bergaris putus untuk belum terkonfirmasi. Tambahan pemilik repo: status tidak hanya dibedakan dengan warna; setiap status selalu ditulis sebagai teks juga. |
| C5 | Metadata saat Firestore tidak terjangkau | Judul situs dengan `noindex`, bukan halaman error. |
| C6 | Nomor WhatsApp | Hanya angka yang dipakai; tanpa angka berarti kosong; awalan tidak diubah. Awalan 62 diperiksa di `gcp-deployment`. |
| C7 | Keterangan nomor kosong | "Kontak WhatsApp pengelola belum tersedia." di katalog dan detail. |
| C8 | Bentuk QR Code | SVG, koreksi kesalahan M, zona tepi 4 modul, tampil 192 × 192 px sebagai data URI. |
| C9 | QR Code per request | Dibuat setiap request, tanpa cache. |
| C10 | Embed peta | URL `export/embed.html` dengan `bbox` ±0,005 derajat dan penanda, tinggi 240 px, atribusi ODbL, keterangan sumber peta. Diubah pemilik repo, 24 November 2026 (task 7): `referrerPolicy="strict-origin-when-cross-origin"` menggantikan `no-referrer`, karena Tile Usage Policy OSMF (dibaca 24 November 2026) melarang Referrer-Policy yang membuang Referer; atribusi selalu tampil di dekat peta, sebelum dan sesudah dimuat. Pembulatan bbox enam desimal, diterima pemilik repo, 24 November 2026. |
| C11 | Galeri detail tanpa JavaScript | Baris geser `scroll-snap` dengan foto utama 290 px, penanda "{k} / {n}" di setiap foto, dan gambar kecil berupa tautan `#foto-{k}`. Semua foto ada di HTML awal. Ditambahkan 23 November 2026 dari arahan tampilan; disetujui pemilik repo pada tanggal yang sama. Diperbarui 3 Desember 2026 (keputusan pemilik repo): penanda dan titik hanya tampil bila foto lebih dari satu; titik di HP berada di atas foto di tengah bawah, di dalam pil gelap semi-transparan, dengan area ketuk 24×44 px. |
| C12 | Bilah WhatsApp yang menempel | `position: sticky; bottom: 0`, latar putih, garis atas, bayangan tipis; tombol utama 48 sampai 52 px dengan ikon gelembung pesan; keterangan C7 bila nomor kosong. Keterangan R3.10 dihapus 3 Desember 2026 (R3.10 dicabut). Ditambahkan 23 November 2026 dari arahan tampilan; disetujui pemilik repo pada tanggal yang sama. |
| C13 | Teks katalog | Pengantar: "Lihat foto, harga, fasilitas, dan status setiap kamar, lalu tanyakan langsung ke pengelola." Kotak simulasi: "Sebagian kamar di halaman ini memakai data simulasi untuk uji coba, bukan data usaha. Kamar itu diberi label Simulasi." Keterangan urutan: "Kamar tersedia tampil lebih dulu, lalu yang belum terkonfirmasi, lalu yang terisi." Catatan kaki: "Harga dan ketersediaan bisa berubah. Pastikan ke pengelola sebelum datang." Kartu "Bagikan katalog" menumpuk bila tidak muat dalam 360 px. Ditambahkan 23 November 2026 dari arahan tampilan; disetujui pemilik repo pada tanggal yang sama. |
| C14 | Kepala katalog | Ikon rumah di kotak `accent`, `KOST_NAME`, `KOST_CITY` = "Surabaya" (konstanta baru di `lib/server/site.ts`, bukan konfigurasi, karena kota bukan alamat), dan tautan "Tanya" bergaris ke `#tanya-pengelola`. Ditambahkan 23 November 2026 dari arahan tampilan; disetujui pemilik repo pada tanggal yang sama. |
| C15 | Kolom dan tema | Kolom isi paling lebar 480 px di tengah layar, margin samping 20 px; satu tema terang tanpa mode gelap. Ditambahkan 23 November 2026 dari arahan tampilan; disetujui pemilik repo pada tanggal yang sama. |
| C16 | Warna di luar mockup | `control-line` #8C8475 untuk batas komponen (menggantikan #CFC8BB), `placeholder-ink` #5B5446 untuk label dan ikon foto pengganti (menggantikan #6E6658), dan `inactive-bg` #EEEBE5 untuk bagian "Tidak aktif" panel. #8C8475 dan #5B5446 diusulkan pemilik repo, 23 November 2026; #EEEBE5 dipilih di sini. Disetujui pemilik repo, 23 November 2026. |
| C17 | Baris kartu | Baris fakta "{letak} · {AC atau Tanpa AC} · Diperbarui {tanggal pendek}" untuk tersedia dan terisi bertanggal, misalnya "Rumah depan · AC · Diperbarui 23 Nov"; "{letak} · {AC atau Tanpa AC}" untuk belum terkonfirmasi dan untuk kamar tanpa waktu status. Satu label kecil "Simulasi" di samping kode. Fasilitas paling banyak empat dipisah koma, lalu ", dan {n} lainnya"; tanpa fasilitas, baris fasilitas tidak tampil. Ditambahkan di task 5, 24 November 2026; diterima pemilik repo pada tanggal yang sama dengan perubahan tanggal pendek, label "Simulasi", dan tanpa keterangan status untuk belum terkonfirmasi. |
| C18 | Tampilan memuat dan kosong katalog | "Memuat daftar kamar…" dengan `role="status"`; keterangan kosong dan pesan gagal di kartu sendiri, pesan gagal berlatar `error-bg` dengan tautan bergaris "Muat ulang" setinggi 44 px. Ditambahkan di task 6, 24 November 2026; diterima pemilik repo pada tanggal yang sama. |
| C19 | Teks blok "Tanya pengelola" dan kartu "Bagikan katalog" | Blok berjudul "Ada pertanyaan?" dengan kalimat "Tanyakan kamar, harga, atau waktu melihat kamar langsung ke pengelola lewat WhatsApp." dan tombol putih "Tanya pengelola" setinggi minimal 48 px. Kartu "Bagikan katalog": QR Code dengan keterangan "Pindai untuk membuka halaman ini" sebagai satu-satunya kalimat, kolom "Tautan katalog" yang bisa dipilih, dan tombol "Salin tautan". Saat salin gagal, kolom difokuskan lalu teksnya dipilih. Ditambahkan di task 8, 24 November 2026; diterima pemilik repo pada tanggal yang sama dengan perubahan: kalimat "Pindai QR Code atau salin tautan untuk membagikan katalog ini." dibuang karena maksudnya sama dengan keterangan QR Code, yang juga dipakai di halaman detail. |
| C20 | Judul halaman detail | `<h1>` berisi baris kecil "Kamar {kode}" lalu judul besar (nama, atau tipe bila nama kosong), sehingga judul dokumen dan heading menyebut kamar yang sama dan test lama yang mencari "Kamar {kode}" tetap berlaku. Bila nama ada, tipe ditulis di bawahnya. Ditambahkan di task 9, 24 November 2026; diterima pemilik repo pada tanggal yang sama. |
| C21 | Teks halaman detail | Ajakan untuk belum terkonfirmasi: "Tanyakan dulu ke pengelola apakah kamar ini masih kosong sebelum datang." Tanpa fasilitas: "Fasilitas belum dicatat." Pesan gagal memakai kalimat katalog dengan tautan "Muat ulang" ke URL yang sama dan "Kembali ke katalog". Penanda "{k} / {n}" berlatar `panel-bg` dengan teks `panel-ink` (pasangan yang sudah ada). Ditambahkan di task 9, 24 November 2026; diterima pemilik repo pada tanggal yang sama. |
| C22 | Kartu bagikan halaman detail | Judul "Bagikan kamar ini", QR Code dengan keterangan "Pindai untuk membuka halaman ini" sebagai satu-satunya kalimat, kolom "Tautan kamar ini" yang bisa dipilih, dan tombol "Salin tautan", dengan tata letak kartu "Bagikan katalog" (C13, C19). Letaknya sesudah kartu fasilitas dan sebelum kartu Lokasi. Ditambahkan di task 11, 24 November 2026; diterima pemilik repo pada tanggal yang sama. |
| C23 | Sematan resmi Google Maps & tautan tempat | Validasi Zod di `config.ts` menolak `port`, userinfo, parameter `key`, dan jalur `/maps/embed/v1`; pesan `ConfigError` statis tanpa nilai. Mode `"google"` memakai teks `"Peta dimuat dari Google Maps."` tanpa baris atribusi OSM; cadangan `"osm"` mempertahankan teks dan atribusi ODbL. Tinggi iframe tetap 240 px, `loading="lazy"`, `referrerPolicy="strict-origin-when-cross-origin"`. Ditambahkan 30 November 2026 dari persetujuan pemilik repo atas perubahan peta. |
| C24 | Tautan publik kamar di pesan WhatsApp | `publicRoomUrl(publicBaseUrl, code)` di `web/lib/whatsapp.ts` menghapus garis miring di akhir `publicBaseUrl` dan menggabungkan `/kamar/${encodeURIComponent(code)}`. `RoomDetail` membaca `getConfig().publicBaseUrl` sekali saat request lalu meneruskannya ke `RoomDetailPage` → `WhatsappBar` (server-side), sehingga `WhatsappButton` (klien) hanya menerima `url` jadi tanpa membaca `Host` atau URL browser. Baris baru `\n` di-encode menjadi `%0A` di parameter `text` `wa.me`; "Tanya pengelola" di katalog tetap tanpa tautan kamar. Ditambahkan 30 November 2026 atas persetujuan pemilik repo. |
| C25 | Ukuran kamar publik (R2.12–R2.14) | `PublicRoom` mendapat `roomLengthM` dan `roomWidthM` (`number \| null`, dibaca dengan `toOptionalNumber` sehingga dokumen lama menjadi `null`). Modul murni `web/lib/room-size.ts`: `roomSize(length, width)` mengembalikan `{ lengthM, widthM, areaM2 }` atau `null` bila salah satu kosong; `formatRoomSize` ("3 x 4 m", "2,5 x 3 m") dan `formatRoomArea` ("12 m²", paling banyak dua desimal, koma desimal). Halaman detail: tile keempat "Ukuran" di **akhir** `dl` fakta kamar (urutan tile lama tetap), hanya bila ukuran terisi; grid `grid-cols-2 sm:grid-cols-4` saat empat tile, `grid-cols-3` bila tiga. Kartu: " · 12 m²" sesudah label AC di `card-facts`, hanya bila terisi. `toMlRoom` mengirim `length_m` dan `width_m` ke `kost-ml` (kontrak 0.18). Ditambahkan 4 Desember 2026 atas keputusan pemilik repo. |

### Perubahan pada `project-foundation`

Dikerjakan di task spec ini:

- Halaman `/kamar/{code}` minimal diganti halaman detail lengkap; metadata tetap.
- Berkas bukti spec 1: 7.9 (bagian katalog dan detail), 14.10 (bagian katalog dan tombol WhatsApp), 15.12 sampai 15.14, 18.8 (bagian layar), 18.10, dan 21.8 menunjuk test spec ini.

### Dependensi baru

`qrcode-generator` 2.0.4, disetujui pemilik repo 22 November 2026 (bagian "QR Code"). Dipasang di task tersendiri.

Arahan tampilan tidak menambah paket: `next/font/google` bagian dari `next` 16.4.6 yang sudah terpasang, dan ikon ditulis sebagai SVG di kode.

## Risks and Open Verification

- **Kebijakan pemakaian embed OpenStreetMap**: diperiksa di task 7, 24 November 2026 (`docs/testing/public-catalog.md`, bagian "Task 7"). Kebijakan tile OSMF tidak meminta kunci API dan tidak melarang embed; halaman wiki "Export" menyebut potongan HTML embed boleh dipakai "on any web page elsewhere on the web". Syaratnya atribusi yang terlihat, HTTPS, tanpa unduhan massal, dan Referer yang tidak dibuang, sehingga C10 diubah. Lalu lintas yang dianggap berlebihan tetap bisa diblokir tanpa pemberitahuan; bila itu terjadi, alamat dan tautan Google Maps tetap tampil (R5.4).
- **CSP kelak:** bila `next.config.ts` memasang Content-Security-Policy, `frame-src` mengizinkan hanya `https://www.google.com` untuk sematan resmi Google Maps ini (serta `https://www.openstreetmap.org` hanya bila cadangan OSM dipakai) dan `img-src data:` untuk QR Code.
- **Ukuran QR Code** untuk URL Cloud Run yang panjang: 192 px **[belum terverifikasi]** terbaca kamera HP dari layar dan cetakan; diperiksa manusia (R4.8).
- **`next/font/google` saat build**: berkas huruf diunduh dari Google saat `npm run build`. Di PC terbukti di task 4a (`docs/testing/public-catalog.md`); di Cloud Build tetap **[belum terverifikasi]** sampai spec `gcp-deployment`. Bila build tanpa internet gagal, pekerjaan berhenti dan dilaporkan. Huruf sistem tidak dipakai diam-diam sebagai pengganti.
- **Lisensi Plus Jakarta Sans**: SIL Open Font License 1.1, diperiksa di task 4a dari `METADATA.pb` dan `OFL.txt` di repo `google/fonts` (`docs/testing/public-catalog.md`).
- **Nama keluarga huruf hasil `next/font`**: CSS hasil build memakai `font-family: Plus Jakarta Sans` dan cadangan `Plus Jakarta Sans Fallback`, tanpa awalan buatan; diperiksa di task 4a sebelum `fonts.spec.ts` ditulis.
- **`sendBeacon` saat halaman berpindah** ke aplikasi WhatsApp di HP **[belum terverifikasi]** sampai ke server; sudah terbukti di Chromium desktop (task 42 spec 1), di HP diperiksa saat demo. Bila hilang, hanya hitungan yang berkurang.
- **Browser tanpa JavaScript** (temuan task 10, 24 November 2026; diterima pemilik repo pada tanggal yang sama sebagai batas): data kamar sengaja dibaca dinamis setiap request, tanpa cache antarinstans (`project-foundation` 17.4), sehingga isi di dalam Suspense, termasuk fakta kamar dan tombol WhatsApp di halaman detail serta daftar kamar di katalog, di-stream dan baru ditampilkan oleh JavaScript. Tanpa JavaScript, browser biasa hanya menampilkan status memuat, walaupun tautan `wa.me` sudah ada di HTML awal. Karena itu bagian "JavaScript mati" di R3.5 dan CP4 terbukti untuk isi HTML, bukan untuk tombol yang terlihat. Yang dibaca WhatsApp tetap utuh: crawler WhatsApp (`htmlLimitedBots` Next.js) mendapat halaman tanpa streaming, dengan judul, deskripsi, dan `og:image` di `<head>` dan tombol yang terlihat; untuk browser biasa tanpa JavaScript, metadata yang sama ada di HTML awal, di body. Dibuktikan `web/e2e/room-detail.spec.ts` › "keeps the link and the preview metadata in the first HTML without JavaScript (R3.5, R2.11)". Kegagalan pencatatan klik (beacon dibatalkan atau `sendBeacon` melempar error) tetap membuka percakapan (CP4).

## Jawaban pemilik repo atas design (22 November 2026)

Nomor mengikuti pertanyaan yang diajukan bersama draf design ini. Design disetujui.

1. `qrcode-generator` 2.0.4 disetujui (MIT, tanpa dependensi).
2. C5: setuju.
3. C6: setuju. Daftar bawaan `gcp-deployment` ditambah: `WHATSAPP_NUMBER` harus berawalan 62 (format wa.me).
4. C10: setuju.

Rincian turunan C1 sampai C10 diterima, dengan tambahan C4: status tidak hanya dibedakan dengan warna; setiap status selalu ditulis sebagai teks juga.
