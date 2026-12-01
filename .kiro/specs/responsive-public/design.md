# Design — responsive-public

> **Status:** disetujui pemilik repo, 1 Desember 2026 (`docs/keputusan.md`).
>
> **Penanda:** rincian turunan ditandai **[turunan RPn]** (`RP1`–`RP7`), diterima bersama rencana implementasi 1 Desember 2026.

## Overview

Spec `responsive-public` memperluas tata letak **khusus halaman publik** (`/` dan `/kamar/{code}`, plus komponen bersama di `web/components/catalog/`) agar adaptif di HP (`< 640 px`), Tablet (`>= 768 px`), dan Desktop (`>= 1024 px`, wadah terpusat maks `1200 px`), sambil mempertahankan:

1. **Nol regresi di HP (`< 640 px`):** seluruh dimensi, urutan, dan perilaku pada `360x800` identik dengan tampilan sekarang.
2. **Halaman pengelola tidak diubah:** `/pengelola/**` dan `/pengelola/masuk` tetap satu kolom maks `480 px`.
3. **Nol paket baru, nol token/pasangan warna baru, dan perilaku inti tetap utuh** (metadata pratinjau, URL kanonis, `VisitTracker`, klik WhatsApp, saringan GET murni tanpa JS, dan widget chat opsional).

## Wireframe Tata Letak per Ukuran Layar

### 1. HP (`< 640 px`, acuan `360x800` — tidak berubah)

```text
Katalog / (max-w 480 px, px 20 px)        Detail /kamar/{code} (max-w 480 px)
+----------------------------------+      +----------------------------------+
| [H] Kost Umik Susi       [Tanya] |      | <- Semua kamar                   |
+----------------------------------+      +----------------------------------+
| Kamar kost dekat kampus UPN      |      | [   Galeri Foto (h=290px) 1/n  ] |
| Lihat foto, harga, fasilitas...  |      | [t1] [t2] [t3]                   |
+----------------------------------+      +----------------------------------+
| [ Pemberitahuan simulasi (jika) ]|      | Kamar A-01 / Judul               |
+----------------------------------+      | Rp850.000 per bulan              |
| Semua kamar                      |      | [Tersedia] Diperbarui ...        |
| +------------------------------+ |      | +-------------+ +--------------+ |
| | Saring kamar                 | |      | | Letak       | | Pendingin    | |
| | [AC v]         [Rumah v]     | |      | +-------------+ +--------------+ |
| | [ ] Kamar mandi dalam        | |      | +------------------------------+ |
| | [ ] Hanya yang tersedia      | |      | | Fasilitas (2 kol)            | |
| | [Terapkan] [Hapus saringan]  | |      | +------------------------------+ |
| +------------------------------+ |      | +------------------------------+ |
| +------------------------------+ |      | | Bagikan kamar ini (QR+link)  | |
| | Kartu Kamar 1 (1 kol, 190px) | |      | +------------------------------+ |
| +------------------------------+ |      | +------------------------------+ |
| +------------------------------+ |      | | Lokasi + Peta (h=240px)      | |
| | Kartu Kamar 2 (1 kol, 190px) | |      | +------------------------------+ |
| +------------------------------+ |      | +------------------------------+ |
| +------------------------------+ |      | | Tanya chatbot (jika aktif)   | |
| | Paling banyak ditanyakan     | |      | +------------------------------+ |
| +------------------------------+ |      +==================================+
| | Ada pertanyaan? (WA umum)    | |      | [ Tanya kamar ini lewat WA     ] |
| +------------------------------+ |      |   Pesan bisa diubah sebelum...   |
| | Lokasi + Peta (h=240px)      | |      +==================================+
| +------------------------------+ |        (bilah sticky bottom-0, <1024px)
| | Bagikan katalog (QR+link)    | |
| +------------------------------+ |
| Catatan kaki                     |
| +------------------------------+ |
| | Tanya chatbot (jika aktif)   | |
| +------------------------------+ |
+----------------------------------+
```

### 2. Tablet (`>= 768 px` hingga `< 1024 px`, tegak `768x1024` & mendatar)

```text
Katalog / (max-w 960 px, mx-auto, px 24 px)
+----------------------------------------------------------------------+
| [H] Kost Umik Susi Surabaya                                  [Tanya] |
+----------------------------------------------------------------------+
| Kamar kost dekat kampus UPN                                          |
| Lihat foto, harga, fasilitas, dan status... (<= ~70ch)               |
+----------------------------------------------------------------------+
| Semua kamar                                                          |
| +------------------------------------------------------------------+ |
| | [AC v] [Rumah v] [ ] KMD  [ ] Hanya tersedia   [Terapkan] [Reset]| |
| +------------------------------------------------------------------+ |
| +-------------------------------+  +-------------------------------+ |
| | Kartu Kamar 1 (4:3, <=477px)  |  | Kartu Kamar 2 (4:3, <=477px)  | |
| +-------------------------------+  +-------------------------------+ |
| +-------------------------------+  +-------------------------------+ |
| | Kartu Kamar 3                 |  | Kartu Kamar 4                 | |
| +-------------------------------+  +-------------------------------+ |
| +------------------------------------------------------------------+ |
| | Paling banyak ditanyakan                                         | |
| | [ 1. Kamar A ]       [ 2. Kamar B ]       [ 3. Kamar C ]         | |
| +------------------------------------------------------------------+ |
| +-------------------------------+  +-------------------------------+ |
| | Lokasi                        |  | Ada pertanyaan? (bg-accent)   | |
| | Alamat teks                   |  | [ Tanya pengelola ]           | |
| | [ Peta 16:10 (min 240px) ]    |  +-------------------------------+ |
| | Buka di Google Maps           |  | Bagikan katalog               | |
| |                               |  | [QR] [Tautan + Salin tautan]  | |
| +-------------------------------+  +-------------------------------+ |
| Catatan kaki (<= ~70ch)                                              |
| +------------------------------------------------------------------+ |
| | Tanya chatbot (kartu lipat inline, hanya jika ML_BASE_URL terisi)| |
| +------------------------------------------------------------------+ |
+----------------------------------------------------------------------+

Detail /kamar/{code} di Tablet (max-w 768 px, 1 kolom, bilah WA sticky bawah)
+----------------------------------------------------------------------+
| <- Semua kamar                                                       |
| [        Galeri Foto (aspect 4:3, <=720px)                   1 / n ] |
| [t1] [t2] [t3]                                                       |
| Kode, Judul, Harga, Status, [Letak | Pendingin], Fasilitas           |
| [ Bagikan kamar ini ]                                                |
| [ Lokasi + Peta (aspect 16:10) ]                                     |
| [ Tanya chatbot (jika aktif) ]                                       |
+======================================================================+
| [                 Tanya kamar ini lewat WhatsApp                   ] |
|                 Pesan bisa diubah sebelum dikirim.                   |
+======================================================================+
```

### 3. Desktop (`>= 1024 px`: `1024x768`, `1280x800`, `1920x1080`, maks `1200 px` terpusat)

```text
Katalog / (max-w 1200 px, mx-auto, px 32 px)
+--------------------------------------------------------------------------------------+
| [H] Kost Umik Susi Surabaya                                                  [Tanya] |
+--------------------------------------------------------------------------------------+
| Kamar kost dekat kampus UPN                                                          |
| Lihat foto, harga, fasilitas, dan status setiap kamar... (max-w 70ch)                |
+--------------------------------------------------------------------------------------+
| Semua kamar                                                                          |
| +----------------------------------------------------------------------------------+ |
| | Saring kamar: [AC v] [Rumah v] [ ] KMD  [ ] Hanya tersedia    [Terapkan] [Hapus] | |
| +----------------------------------------------------------------------------------+ |
| +------------------------+  +------------------------+  +------------------------+   |
| | Kartu 1 (4:3, ~366px)  |  | Kartu 2 (4:3, ~366px)  |  | Kartu 3 (4:3, ~366px)  |   |
| +------------------------+  +------------------------+  +------------------------+   |
| +----------------------------------------------------------------------------------+ |
| | Paling banyak ditanyakan:   [ 1. Kamar A ]    [ 2. Kamar B ]    [ 3. Kamar C ]   | |
| +----------------------------------------------------------------------------------+ |
| +----------------------------------------+  +--------------------------------------+ |
| | Lokasi (1.2fr)                         |  | Ada pertanyaan? (1fr, bg-accent)     | |
| | Alamat teks                            |  | [ Tanya pengelola ]                  | |
| | [ Peta 16:10 proporsional lebar ]      |  +--------------------------------------+ |
| | Buka di Google Maps                    |  | Bagikan katalog                      | |
| |                                        |  | [QR] [Tautan katalog + Salin tautan] | |
| +----------------------------------------+  +--------------------------------------+ |
| Catatan kaki (max-w 70ch)                                                            |
| +----------------------------------------------------------------------------------+ |
| | Tanya chatbot (kartu lipat inline, hanya jika ML_BASE_URL terisi)                | |
| +----------------------------------------------------------------------------------+ |
+--------------------------------------------------------------------------------------+

Detail /kamar/{code} di Desktop (max-w 1200 px, 2 kolom, TANPA bilah WA bawah)
+--------------------------------------------------------------------------------------+
| <- Semua kamar                                                                       |
+--------------------------------------------------+  +--------------------------------+
| KOLOM KIRI (~1.35fr, maks ~700px)                |  | PANEL KANAN (340-420px)        |
| +----------------------------------------------+ |  | [sticky top-6 saat digulir]    |
| |        Galeri Foto (aspect 4:3)       1 / n  | |  | Simulasi (jika ada)            |
| +----------------------------------------------+ |  | Kamar CONTOH-01                |
| [t1] [t2] [t3]                                   |  | Contoh Kamar                   |
|                                                  |  | Rp750.000 per bulan            |
| +----------------------------------------------+ |  | [Tersedia] Diperbarui ...      |
| | Bagikan kamar ini                            | |  | +------------+ +-------------+ |
| | [QR]   [Tautan kamar ini + Salin tautan]     | |  | | Letak      | | Pendingin   | |
| +----------------------------------------------+ |  | +------------+ +-------------+ |
|                                                  |  | Fasilitas                      |
| +----------------------------------------------+ |  | v Kasur       v Lemari         |
| | Lokasi                                       | |  | ------------------------------ |
| | Alamat teks                                  | |  | [ Tanya kamar ini lewat WA   ] |
| | [ Peta 16:10 proporsional lebar ]            | |  | Pesan bisa diubah sebelum...   |
| | Buka di Google Maps                          | |  +--------------------------------+
| +----------------------------------------------+ |
|                                                  |
| +----------------------------------------------+ |
| | Tanya chatbot (jika ML_BASE_URL terisi)      | |
| +----------------------------------------------+ |
+--------------------------------------------------+
```

## Architecture & Key Decisions (`RP1`–`RP7`)

| ID | Rincian | Alasan |
| --- | --- | --- |
| RP1 | Breakpoint wadah publik: `< 768 px` `max-w-[480px] px-5`; `md` (`>= 768 px`) `max-w-[960px] px-6` untuk `/` dan `max-w-[768px] px-6` untuk `/kamar/{code}`; `lg` (`>= 1024 px`) `max-w-[1200px] px-8` untuk keduanya dan `CatalogHeader`. | Menjaga HP `< 640 px` identik tanpa regresi, mencegah `thumb.webp` (480 px) diregangkan pada layar 640–767 px, dan memberi proporsi lapang terpusat hingga 1200 px di desktop. |
| RP2 | Paragraf teks panjang memakai `max-w-[70ch]` pada pengantar katalog, pemberitahuan simulasi, keterangan urutan, teks kontak, keterangan sumber "Paling banyak ditanyakan", catatan kaki, catatan belum terkonfirmasi, pemberitahuan privasi & jawaban chatbot, serta halaman `not-found`. | Menjaga keterbacaan sekitar 60–75 karakter per baris pada layar lebar hingga 1920 px. |
| RP3 | **Saringan desktop memakai baris atas horizontal** (sama dengan tablet `>= 768 px`), bukan panel samping. | Saringan hanya berisi 4 kontrol ringkas (`AC`, `Rumah`, `KMD`, `Hanya tersedia`) + tombol aksi. Baris atas menyisakan lebar penuh 1200 px bagi 3 kolom kartu kamar (`~366 px`/kartu vs `~270 px` bila memakai panel samping 260 px di 1024 px), menjaga satu form GET murni tanpa JS, dan konsisten antara tablet dan desktop. |
| RP4 | Panel kanan `/kamar/{code}` memakai satu wadah `<div data-testid="room-summary-panel" className="contents lg:sticky lg:top-6 ...">` di dalam `<article className="contents">` yang dibungkus kontainer `flex flex-col lg:grid`. `WhatsappBar` berada di dalamnya dengan `order-10 sticky bottom-0` untuk `< 1024 px` dan `lg:order-none lg:static lg:shadow-none` untuk `>= 1024 px`. | Menghasilkan **satu** tautan `a[href*="wa.me"]` tunggal di DOM (wajib lulus `room-detail.spec.ts` & SSR tanpa JS), menjaga bilah bawah `sticky bottom-0` di `< 1024 px` berada setelah `SiteLocation` & `ChatWidget`, dan membuat seluruh ringkasan + tombol WhatsApp menempel rapi sebagai satu panel kanan di `>= 1024 px`. |
| RP5 | `PhotoWithFallback` menerima `sizes?: string`. `RoomCard`: `h-[190px] w-full md:h-auto md:aspect-[4/3]` + `sizes="(min-width: 1024px) 366px, (min-width: 768px) calc(50vw - 34px), calc(100vw - 40px)"`. `RoomGallery`: `h-[290px] w-full md:h-auto md:aspect-[4/3]` + `sizes="(min-width: 1024px) 700px, (min-width: 768px) 720px, calc(100vw - 40px)"`. | Mempertahankan tepat `190 px` & `290 px` di HP 360 px, rasio `4:3` tetap di tablet/desktop, dan lebar tampil selalu `<= 480 px` (`thumb.webp`) / `<= 1280 px` (`large.webp`) sehingga foto unggahan tidak diregangkan melampaui resolusi hasil olah `sharp`. |
| RP6 | `MapPreview` memakai `h-[240px] w-full md:h-auto md:aspect-[16/10] md:min-h-[240px]` pada placeholder sekaligus `iframe`. | Mempertahankan tepat `240 px` di HP 360 px (`site-location.spec.ts`), proporsional mengikuti lebar kolom di tablet/desktop, dan nol loncatan tata letak saat `"Tampilkan peta"` diketuk. |
| RP7 | Hover dan fokus keyboard jelas memakai token eksisting (`hover:border-ink`, `hover:bg-accent-hover`, `hover:text-accent-hover`, `transition-colors`, `:focus-visible` 2 px `accent` berjarak 2 px), tanpa token warna baru, tanpa pasangan warna baru, dan tanpa paket baru. | Menjaga `design-tokens.test.ts` dan `no-emoji.test.ts` lulus 100% serta memenuhi kontras WCAG 2.x. |

## Components and Interfaces

- `web/app/(public)/page.tsx` & `web/components/catalog/catalog-header.tsx`: wadah responsif `480 / 960 / 1200 px` dan pengantar `max-w-[70ch]`.
- `web/components/catalog/catalog-rooms.tsx` & `web/components/catalog/room-filter-form.tsx`: grid kartu `1 / 2 / 3` kolom dan saringan GET horizontal di `>= 768 px`.
- `web/components/catalog/room-card.tsx`, `room-gallery.tsx`, `photo-with-fallback.tsx`: atribut `sizes`, rasio tetap `aspect-[4/3]` di `>= 768 px`, dan `h-[190px]`/`h-[290px]` di `< 768 px`.
- `web/components/catalog/most-asked-rooms.tsx`, `catalog-contact.tsx`, `site-location.tsx`, `map-preview.tsx`: grid 3 kolom untuk 3 baris "Paling banyak ditanyakan", grid 2 kolom berdampingan antara `SiteLocation` dan `#tanya-pengelola` + `ShareCatalog` pada `>= 768 px`, dan peta proporsional `aspect-[16/10]`.
- `web/app/(public)/kamar/[code]/page.tsx`, `web/components/catalog/room-detail-view.tsx`, `web/components/catalog/whatsapp-bar.tsx`: tata letak 2 kolom di `>= 1024 px` dengan `room-summary-panel` sticky di kanan dan `WhatsappBar` sticky bawah hanya `< 1024 px`.
- `web/components/catalog/chat-widget.tsx` & `web/components/catalog/share-link.tsx`: `max-w-[70ch]` pada teks keterangan/pesan dan transisi hover yang jelas.

## Testing Strategy

1. **Unit & Static Guards (`npm run test:all`):** seluruh 73+ suite unit & 42 suite emulator tetap lulus, termasuk `design-tokens.test.ts`, `no-emoji.test.ts`, `room-card.test.ts`, `room-filter-view.test.ts`, `catalog-static.test.ts`, `site-location.test.ts`.
2. **E2E Playwright (`npm run test:e2e`):**
   - Seluruh suite 360 px eksisting tetap lulus (dengan 2 penyesuaian selektor yang disetujui pada `catalog.spec.ts` 1280 px dan `room-detail.spec.ts:598`).
   - Suite baru `web/e2e/responsive-public.spec.ts` memverifikasi kelima ukuran (`360x800`, `768x1024`, `1024x768`, `1280x800`, `1920x1080`) untuk gulir mendatar, jumlah kolom kartu, batas lebar `<main>`, saringan, peta, `sizes` & rasio foto (tidak melampaui `naturalWidth`), panel kanan sticky & bilah WhatsApp `< 1024 px`, widget chat (aktif & tersembunyi tanpa `ML_BASE_URL`), fokus keyboard & target sentuh `>= 44 px`, serta menyimpan 10 tangkapan layar ke `docs/testing/responsive-public/`.

## Risks

- **Kombinasi `display: contents` + aksesibilitas pembaca layar di browser lama:** pada Chromium modern (dan Firefox/Safari terbaru sejak 2023+) `display: contents` pada elemen `<div>` netral (tanpa peran semantik) tidak memengaruhi pohon aksesibilitas. `<article className="contents">` mempertahankan heading `<h1>` dan `<section aria-labelledby>` utuh di dalam landmark `<main>`; kita memverifikasi dengan uji Playwright aksesibilitas/role di semua 5 ukuran.
- **Tinggi panel kanan sticky di layar desktop pendek (`1024x768`):** bila kamar memiliki sangat banyak fasilitas, panel kanan bisa mendekati `768 px`. Dengan `lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto` (opsional hanya bila melebihi viewport), tombol WhatsApp tetap dapat dijangkau; untuk jumlah fasilitas normal (2–8 butir dalam 2 kolom), panel kanan sekitar `480–560 px` sehingga muat penuh di `768 px` tanpa scroll internal.
