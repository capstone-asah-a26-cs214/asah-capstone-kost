# Design — responsive-public

> **Status:** direvisi 1 Desember 2026 dan dirapikan 2 Desember 2026 (disetujui pemilik repo sekaligus, `docs/keputusan.md`). Diperbarui 3 Desember 2026 atas keputusan pemilik repo: catatan pesan di bilah WhatsApp dihapus dan titik galeri HP dipindah ke atas foto (lihat wireframe halaman kamar).
>
> **Penanda:** rincian turunan ditandai **[turunan RPn]** (`RP1`–`RP17`), diterima bersama rencana implementasi 1–2 Desember 2026.

## Overview

Revisi spec `responsive-public` menerapkan tata letak baru **khusus halaman publik** (`/` dan `/kamar/{code}`, serta komponen bersama di `web/components/catalog/`) untuk Desktop (`>= 1024 px`, dengan kisi 2 kolom di `1024–1279 px` dan 3 kolom di `>= 1280 px`), Tablet (`768–1023 px`), dan HP (`< 768 px`), sekaligus mengganti kartu chat inline menjadi **chatbot mengambang di pojok kanan bawah** (`model-service-chatbot` R4).

Prinsip arsitektur yang dijaga:
1. **Tanpa duplikasi komponen di DOM:** `SiteLocation`, `MostAskedRooms`, `AskManager`, `ShareCatalog`, `RoomFilterForm`, dan tautan `wa.me` kamar masing-masing dirender tepat satu kali di DOM melalui penempatan CSS Grid/Flex responsif.
2. **Halaman pengelola tidak diubah:** `/pengelola/**` dan `/pengelola/masuk` tetap satu kolom maks `480 px`.
3. **Nol paket baru & nol token warna baru:** hanya menambah 1 pasangan batas komponen (`surface` di atas `accent`, kontras `6,40:1`) di `docs/tampilan.md` dan 4 ikon SVG garis di `web/components/ui/icons.tsx`.
4. **Tetap jalan tanpa JS untuk alur inti:** saringan GET (termasuk `<details>`/`<summary>`, radio segmen, dan chip hapus tautan di HP), tautan `wa.me`, dan metadata pratinjau tetap tersedia tanpa JS; sedangkan launcher & tombol pemicu chatbot hanya tampil setelah JS aktif agar tidak ada tombol mati.

## Wireframe Tata Letak per Ukuran Layar

### 1. Katalog `/` — Desktop (`>= 1024 px`, wadah maks `1200 px` terpusat)

```text
+======================================================================================+
| [H] Kost Umik Susi / Surabaya                            [Tanya chatbot*] [Chat WA]  |
+======================================================================================+
| HERO 2 KOLOM (7:5, kolom kiri rata tengah vertikal terhadap Lokasi)                  |
| +----------------------------------------------+  +--------------------------------+ |
| | Kost dekat kampus UPN · Surabaya             |  | Lokasi                         | |
| | Lihat kamar, harga, dan statusnya            |  | Alamat teks                    | |
| | sebelum datang.                              |  | +----------------------------+ | |
| | Paragraf pengantar singkat (<= 70ch)...      |  | | Peta muat-saat-diketuk     | | |
| | [N kamar tersedia] [Ada kamar ber-AC]        |  | | (aspect 16:10)             | | |
| | [Rumah depan & belakang]                     |  | +----------------------------+ | |
| | [Lihat kamar tersedia] [Tanya pengelola]     |  | Buka di Google Maps  © OSM     | |
| +----------------------------------------------+  +--------------------------------+ |
| [ Pemberitahuan simulasi: satu baris ringkas (hanya bila ada kamar simulasi) ]       |
|                                                                                      |
| ISI UTAMA 2 KOLOM (Sidebar 272px + Kanan fleksibel)                                  |
| +--------------------+  Semua kamar · Menampilkan N kamar                            |
| | Saring kamar       |  Keterangan urutan kamar...                                   |
| | Pendingin          |  +-----------------+ +-----------------+ +-----------------+  |
| | [Semua|AC|Non-AC]  |  | Kartu 1 (4:3)   | | Kartu 2 (4:3)   | | Kartu 3 (4:3)   |  |
| | Rumah              |  +-----------------+ +-----------------+ +-----------------+  |
| | [Semua|Depan|Blkg] |  (>= 1280px: 3 kolom | 1024-1279px: 2 kolom)                  |
| | [ ] KM dalam       |  +-----------------+ +-----------------+ +-----------------+  |
| | [ ] Hanya tersedia |  | Kartu 4         | | ...             | | ...             |  |
| | [Terapkan] [Reset] |  +-----------------+ +-----------------+ +-----------------+  |
| +--------------------+                                                               |
| +--------------------+                                                               |
| | Paling banyak      |                                                               |
| | ditanyakan (1 kol) |                                                               |
| | 1. Kode ...        |                                                               |
| +--------------------+                                                               |
|                                                                                      |
| PITA BAWAH 2 KARTU SAMA TINGGI (50:50)                                               |
| +-----------------------------------------+  +-------------------------------------+ |
| | Ada pertanyaan? (hijau bg-accent)       |  | Bagikan katalog                     | |
| | Tanyakan kamar, harga, atau jadwal...   |  | [QR ~104px]  [Tautan katalog      ] | |
| | [ Tanya pengelola (WhatsApp) ]          |  |              [Salin tautan]         | |
| +-----------------------------------------+  +-------------------------------------+ |
| Footer: Kost Umik Susi · Alamat | Harga dan ketersediaan bisa berubah...   (pb-24)   |
|                                                         [ (o) Tanya chatbot ] (fixed)|
+======================================================================================+
  * Tombol chatbot hanya tampil bila ML_BASE_URL terisi & JS aktif.
```

### 2. Katalog `/` — Tablet (`768–1023 px`, wadah maks `960 px` terpusat)

```text
+======================================================================+
| [H] Kost Umik Susi / Surabaya      [Tanya chatbot*] [Chat pengelola] |
+======================================================================+
| Kost dekat kampus UPN · Surabaya                                     |
| Lihat kamar, harga, dan statusnya sebelum datang.                    |
| Paragraf singkat... [chips data nyata]                               |
| [Lihat kamar tersedia] [Tanya pengelola]                             |
| [ Pemberitahuan simulasi: satu baris ringkas (jika ada) ]            |
| +------------------------------------------------------------------+ |
| | Saring kamar (kartu horizontal)                                  | |
| | Pendingin [Semua|AC|Non-AC]  Rumah [Semua|Depan|Blkg]            | |
| | [ ] Kamar mandi dalam   [ ] Hanya yang tersedia                  | |
| | Menampilkan N kamar.                         [Reset] [Terapkan]  | |
| +------------------------------------------------------------------+ |
| Semua kamar                                                          |
| +-------------------------------+  +-------------------------------+ |
| | Kartu Kamar 1 (4:3, 2 kolom)  |  | Kartu Kamar 2 (4:3, 2 kolom)  | |
| +-------------------------------+  +-------------------------------+ |
| +------------------------------------------------------------------+ |
| | Paling banyak ditanyakan (3 kolom horizontal)                    | |
| +------------------------------------------------------------------+ |
| +-------------------------------+  +-------------------------------+ |
| | Lokasi                        |  | Ada pertanyaan? (bg-accent)   | |
| | Alamat + Peta 16:10           |  | [ Tanya pengelola ]           | |
| | Buka di Google Maps           |  +-------------------------------+ |
| |                               |  | Bagikan katalog (QR 88px)     | |
| +-------------------------------+  +-------------------------------+ |
| Footer: Kost Umik Susi · Alamat | Harga dan ketersediaan...  (pb-24) |
|                                                        [(o)] (fixed) |
+======================================================================+
```

### 3. Katalog `/` — HP (`< 768 px`, acuan `360x800`, maks `480 px`)

```text
+----------------------------------+
| [H] Kost Umik Susi      [ Chat ] |  (sticky top-0)
+----------------------------------+
| Kost dekat kampus UPN · Surabaya |
| Lihat kamar, harga, dan          |
| statusnya sebelum datang.        |
| Paragraf singkat + chips nyata   |
| [ Pemberitahuan simulasi (jika) ]|
| [v Saring · N ] [AC x] [Depan x] |  (<details>/<summary> tanpa JS)
| Semua kamar · Menampilkan N      |
| +------------------------------+ |
| | Kartu Kamar 1 (1 kol, 190px) | |
| +------------------------------+ |
| +------------------------------+ |
| | Paling banyak ditanyakan     | |
| +------------------------------+ |
| +------------------------------+ |
| | Ada pertanyaan? (hijau)      | |
| | [ Tanya pengelola (WA) ]     | |
| | [ Tanya chatbot* ]           | |
| +------------------------------+ |
| +------------------------------+ |
| | Lokasi + Peta (240px)        | |
| +------------------------------+ |
| +------------------------------+ |
| | Bagikan katalog (QR 80px)    | |
| +------------------------------+ |
| Footer (pb-24)             [(o)] |  (launcher 56px right-16 bottom-16)
+----------------------------------+
```

### 4. Halaman Kamar `/kamar/{code}` — Desktop (`>= 1024 px`), Tablet (`768–1023 px`), HP (`< 768 px`)

```text
DESKTOP (>= 1024 px, maks 1200 px, TANPA bilah WA bawah)
+======================================================================================+
| [H] Kost Umik Susi / Surabaya                            [Tanya chatbot*] [Chat WA]  |
+======================================================================================+
| Semua kamar / KODE                                                                   |
| +----------------------------------------------+  +--------------------------------+ |
| | KOLOM KIRI (7/12)                            |  | KOLOM KANAN (5/12, sticky)     | |
| | +------------------------------------------+ |  | +----------------------------+ | |
| | | [<]  Galeri 4:3                    [>]   | |  | | Simulasi (jika ada)        | | |
| | |                                    1 / N | |  | | Kamar KODE · tipe          | | |
| | +------------------------------------------+ |  | | H1 Nama kamar              | | |
| | [t1] [t2] [t3] [t4] (thumbnail 4 kolom)      |  | | Rp750.000 per bulan        | | |
| |                                              |  | | [Tersedia] Diperbarui ...  | | |
| | +------------------------------------------+ |  | | [Letak] [AC] [KM] (3 petak)| | |
| | | Fasilitas kamar (3 kolom ikon centang)   | |  | | [Tanya kamar lewat WA 52px]| | |
| | +------------------------------------------+ |  | | [Tanya chatbot soal kamar*]| | |
| |                                              |  | |                            | | |
| | +------------------------------------------+ |  | +----------------------------+ | |
| | | Lokasi (2 kol: teks+Maps rapat atas kiri | |  | +----------------------------+ | |
| | |         | peta 16:10 kanan)              | |  | | Bagikan kamar ini          | | |
| | +------------------------------------------+ |  | | [QR 88px] Pindai untuk...  | | |
| +----------------------------------------------+  | | [Tautan selebar kartu    ] | | |
|                                                   | | [Salin tautan]             | | |
|                                                   | +----------------------------+ | |
|                                                   +--------------------------------+ |
|                                                         [ (o) Tanya chatbot ] (fixed)|
+======================================================================================+

TABLET (768–1023 px, maks 768 px)                   HP (< 768 px, maks 480 px)
+----------------------------------------------+    +----------------------------------+
| <- Semua kamar               Kost Umik Susi  |    | <- Semua kamar                   |
+----------------------------------------------+    +----------------------------------+
| [ Galeri 16:10 + tombol prev/next     1 / N ]|    |[  Galeri full-bleed 270px       ]|
| [t1] [t2] [t3] [t4]                          |    |[       (o • o)            1 / N ]|
| +------------------------------------------+ |    | Simulasi / Kamar KODE · tipe     |
| | Judul & kode              Rp750.000 /bln | |    | H1 Nama / Harga / Status         |
| | [Status] Diperbarui ...                  | |    | [Letak]  [Pendingin]  [KM]       |
| | [Letak]     [Pendingin]    [Kamar mandi] | |    | [Tanya chatbot soal kamar ini*]  |
| | [Tanya chatbot soal kamar ini*]          | |    | +------------------------------+ |
| +------------------------------------------+ |    | | Fasilitas kamar (2 kolom)    | |
| +------------------------------------------+ |    | +------------------------------+ |
| | Fasilitas kamar (3 kolom)                | |    | | Lokasi + Peta (240px)        | |
| +------------------------------------------+ |    | +------------------------------+ |
| +-------------------------+ +--------------+ |    | | Bagikan ringkas (QR 80px)    | |
| | Lokasi (3fr)            | | Bagikan(2fr) | |    | +------------------------------+ |
| | Alamat + Peta 16:10     | | QR 88px+Link | |    |                           [(o)]  | <- bottom = barH + 12px
| +-------------------------+ +--------------+ |    +==================================+
|                                       [(o)]  |    | Rp750.000 [Tanya lewat WhatsApp] |
+==============================================+    +==================================+
| Rp750.000 per bulan · Status [Tanya kamar WA]|
+==============================================+
```

Pembaruan 3 Desember 2026 (keputusan pemilik repo):

- Catatan "Pesan bisa diubah sebelum dikirim." dihapus dari bilah bawah dan panel kanan (`public-catalog` R3.10 dicabut).
- Di HP, titik indikator `(o • o)` berada di atas foto, di tengah bawah, di dalam pil gelap semi-transparan (`bg-black/45`). Tiap titik punya area ketuk `24 × 44 px` tanpa jarak antartitik, sehingga 8 foto muat di `360 px` di samping penghitung `k / N` di kanan bawah.
- Titik dan penghitung hanya tampil bila foto lebih dari satu.
- Tablet dan Desktop tidak berubah: tanpa titik, dengan thumbnail dan tombol sebelumnya/berikutnya.

### 5. Panel Chatbot Mengambang Ringkas (`>= 768 px` vs `< 768 px`)

```text
>= 768 px (380 px x maks min(560px, 100dvh - 120px))     < 768 px (100dvh layar penuh)
+--------------------------------------+                 +----------------------------------+
| [o] Tanya chatbot                [X] |                 | [o] Tanya chatbot            [X] |
+--------------------------------------+                 +----------------------------------+
| [Halo kak, mau tanya apa soal kamar?]|                 | [Halo kak, mau tanya apa...]     |
| (Harga kamar) (Kamar tersedia)       |                 | (Harga kamar) (Kamar tersedia)   |
| (Fasilitas)   (Lokasi)               |                 | (Fasilitas)   (Lokasi)           |
|   [Pesan pengguna]                   |                 |   [Pesan pengguna]               |
| [Balasan asisten + tautan kamar/WA]  |                 | [Balasan asisten + kamar / WA]   |
+--------------------------------------+                 +----------------------------------+
| [ Tulis pertanyaan…          ] [ -> ]|                 | [ Tulis pertanyaan…      ] [ -> ]|
| (penghitung hanya tampil >= 400)     |                 | (penghitung hanya tampil >= 400) |
| Jangan tulis data pribadi... Info    |                 | Jangan tulis data pribadi... Info|
+--------------------------------------+                 +----------------------------------+
                                  [ X ]                   (gulir body belakang dikunci)
```

## Architecture & Key Decisions (`RP1`–`RP17`)

| ID | Rincian | Alasan |
| --- | --- | --- |
| RP1 | Wadah publik: `< 768 px` `max-w-[480px] px-5`; `md` (`768–1023 px`) `max-w-[960px] px-6` (`/`) dan `max-w-[768px] px-6` (`/kamar/{code}`); `lg` (`>= 1024 px`) `max-w-[1200px] px-8` untuk keduanya & header. | Proporsi lapang terpusat tanpa gulir mendatar pada 5 ukuran uji. |
| RP2 | Paragraf teks penjelasan dibatasi `max-w-[70ch]`. | Keterbacaan optimal sekitar 60–75 karakter per baris. |
| RP3 | **Grid 4-track Desktop pada `/`** (`272px`, `calc(50% - 308px)`, `calc(8.3333% - 24px)`, `minmax(0, 1fr)` dengan `gap-x-6`): memberi Hero 7:5 tepat, sidebar `272 px` tepat, dan pita bawah 50:50 tepat sambil merender `SiteLocation`, `MostAskedRooms`, `AskManager`, dan `ShareCatalog` **tepat 1 kali** di DOM. | Nol duplikasi ID/peta/test-id, menjaga isolasi `<Suspense>` pada `page.tsx`, dan mempertahankan urutan DOM `all-rooms-title → most-asked → tanya-pengelola`. |
| RP4 | Panel kanan `/kamar/{code}` memakai `lg:grid-cols-12` (7:5) dengan wadah `contents lg:sticky lg:top-6 lg:col-start-8 lg:col-span-5` agar `room-summary-panel` + `ShareRoom` menempel di Desktop sementara `< 1024 px` mengikuti urutan vertikal Tablet/HP tanpa menduplikasi `WhatsappBar`. | Tepat **satu** tautan `wa.me` kamar di DOM, panel kanan sticky di Desktop, bilah bawah sticky hanya `< 1024 px`. |
| RP5 | `PhotoWithFallback` memakai `<img>` asli + `srcSet` (`480w`, `1280w`) + `sizes` per breakpoint (`RoomCard`: `190 px` di HP, `aspect-[4/3]` di `>= 768 px`, maks lebar kartu `<= 420 px <= 480 px`; `RoomGallery`: `270 px` full-bleed di HP, `aspect-[16/10]` di Tablet, `aspect-[4/3]` di Desktop `<= 660 px <= 1280 px`). | Tidak pernah meregangkan foto melampaui resolusi unggah `sharp`. |
| RP6 | `MapPreview`: `h-[240px]` pada `< 768 px`, `aspect-[16/10] min-h-[240px]` pada `>= 768 px`, tetap opt-in tanpa permintaan ke host peta sebelum diketuk. | Proporsional di layar lebar, nol pergeseran tata letak, lulus `site-location.spec.ts`. |
| RP7 | Hover & fokus jelas dengan token eksisting + 1 pasangan warna batas baru (`surface` di atas `accent`, kontras `6,40:1`) di `docs/tampilan.md` + 4 ikon SVG baru (`close`, `chevron-left`, `chevron-right`, `sliders`). | Nol token warna baru, nol paket npm baru, lulus `design-tokens.test.ts` & `no-emoji.test.ts`. |
| RP8 | **Chatbot mengambang (`ChatWidget` + `OpenChatButton`)**: `mounted` guard (`useEffect`) sehingga tidak dirender saat SSR / tanpa JS; `print:hidden`; `ResizeObserver` pada `[data-testid="whatsapp-bar"]` untuk menaikkan launcher `barHeight + 12 px` di `/kamar/{code}` `< 1024 px`; focus trap + `Escape` mengembalikan fokus ke launcher; penguncian gulir `document.body` pada `< 768 px`; event `kost:open-chatbot` menghubungkan tombol header, kartu HP, dan halaman kamar ke satu panel yang sama. | Tanpa tombol mati saat JS mati, tidak pernah menumpuk tombol WhatsApp di 360/768 px, aksesibel penuh lewat keyboard. |
| RP9 | **Saringan HP `<details>`/`<summary>` tanpa JS + auto-terbuka `>= 768 px`**: tombol `"Saring"` (saat `0` aktif) / `"Saring · N"` (saat `N > 0` aktif) + chip hapus `<a href>` (GET murni); CSS `@media (min-width: 768px) { .filter-details::details-content { display: block; content-visibility: visible; } }` membuka formulir di Tablet/Desktop tanpa `"use client"`. Radio segmen `Pendingin` & `Rumah` memakai `<input type="radio" className="peer sr-only">` dalam `<label className="min-h-11 ... has-[:checked]:bg-accent has-[:checked]:text-surface">`. | Pure Server Component tanpa JS, target sentuh `>= 44 px`, bekerja di semua 5 ukuran layar. |
| RP10 | **Deduplikasi pembacaan katalog (`loadPublicRooms = cache(listPublicRooms)`)**: dipakai bersama oleh `CatalogHeroChips` dan `CatalogRooms` sehingga Firestore tetap hanya dibaca 1 kali per request tanpa menyentuh isolasi `searchParams`. | Chip data nyata akurat, performa terjaga, dan `CatalogRooms`/`MostAskedRooms`/`CatalogContact` tetap terisolasi. |
| RP11 | **Petak ke-3 `"Kamar mandi"` pada `/kamar/{code}`**: `"Dalam"` jika `room.facilities` memuat `"Kamar mandi dalam"`, `"Luar"` jika tertulis `"Kamar mandi luar"`, selain itu `"Belum dicatat"`. | Factual dan tidak mengarang fasilitas bila pengelola belum mencatat (`CLAUDE.md` bagian 8). |
| RP12 | **Tautan `wa.me` header & kamar**: di `/`, header `"Chat"` (HP) / `"Chat pengelola"` (Tablet/Desktop) dan hero `"Tanya pengelola"` (`>= 768`) memakai `whatsappGeneralUrl` (jatuh ke `#tanya-pengelola` bila `WHATSAPP_NUMBER` kosong). Di `/kamar/{code}`, `<main>` hanya memiliki **1** tautan `wa.me` kamar (`[data-testid="whatsapp-button"]`) yang berganti teks responsif (`"Tanya lewat WhatsApp"` di HP, `"Tanya kamar ini lewat WhatsApp"` di Tablet/Desktop). | Nol tautan rusak saat nomor WA kosong, tepat 1 tautan `wa.me` kamar di DOM. |
| RP13 | **Ruang bawah halaman (`pb-24`)**: memastikan launcher mengambang `56 px` di pojok kanan bawah tidak menutupi teks footer di `/`, maupun kartu terakhir di `/kamar/{code}`. | Footer selalu terbaca utuh pada seluruh ukuran layar. |
| RP14 | **Penjaga mojibake `KOST_ADDRESS` (`web/lib/server/config.ts`)**: `getConfig()` menolak nilai `KOST_ADDRESS` yang mengandung urutan mojibake umum (`"â€"`, `"Ã"`, `"Â"`) sebagai `ConfigError` (`variables: ["KOST_ADDRESS"]`) tanpa menampilkan nilainya. | Mencegah alamat rusak tampil di situs produksi bila berkas env tersimpan bukan UTF-8. |
| RP15 | **Widget chat ringkas (`ChatWidget` + `chat-text.ts`)**: header tanpa subjudul, gelembung pembuka `"Halo kak, mau tanya apa soal kamar?"` + 4 pil pertanyaan cepat (`>= 44 px`, langsung mengirim lalu hilang), textarea 1–4 baris auto-grow + `Enter`/`Shift+Enter` + tombol kirim ikon panah `44 px` (`aria-label="Kirim"`), penghitung tampil mulai `>= 400`, privasi R4.10 padat 1 baris + `"Info"` (`<details>`/`<summary>`) di bawah input, dan launcher berubah menjadi tombol tutup bulat `×` (`aria-label="Tutup chatbot"`) saat terbuka. | Memaksimalkan ruang percakapan, mempercepat interaksi satu ketukan, dan menjaga privasi R4.10 tetap jelas tanpa memakan ruang. |
| RP16 | **Perapian `CatalogHero`, `SiteLocation`, dan `ShareRoom`**: `CatalogHero` memakai `lg:self-center`; `SiteLocation` mode satu kolom meneruskan `"Buka di Google Maps"` ke baris bawah `MapPreview` (`flex-wrap justify-between`, `>= 44 px`), sedangkan mode dua kolom memakai `lg:grid-rows-[auto_1fr] lg:gap-y-1`; `ShareRoom` memakai tumpukan vertikal di Desktop (`lg:flex-col`) dengan QR + keterangan di atas dan `<ShareLink>` selebar kartu (`lg:w-full`) di bawahnya. | Menghilangkan celah kosong besar dan mencegah kolom tautan terpotong di panel kanan Desktop tanpa duplikasi DOM. |
| RP17 | **Latar pola foto pengganti saat memuat (`PhotoWithFallback`)**: `<img>` memakai `PLACEHOLDER_PATTERN_CLASS` (`placeholder-a`/`placeholder-b`) sehingga kotak foto tidak pernah tampil putih polos selama gambar diunduh. | Transisi pemuatan hangat selaras `docs/tampilan.md` tanpa token warna atau pembungkus DOM baru. |

## Testing Strategy

1. **Unit & Penjaga Statis (`npm run test:all`):** `design-tokens.test.ts`, `no-emoji.test.ts`, `evidence-map.test.ts`, `repo-secrets.test.ts`, `room-filter.test.ts`, `room-filter-view.test.ts`, `chat-widget.test.ts`, `catalog-static.test.ts`, `room-card.test.ts`, `qr-code.test.ts`, `site-location.test.ts`, `most-asked-view.test.ts`, dan seluruh suite emulator.
2. **E2E Playwright (`npm run test:e2e`):**
   - Seluruh suite eksisting (`catalog.spec.ts`, `room-filter.spec.ts`, `room-detail.spec.ts`, `chatbot-widget.spec.ts`, `site-location.spec.ts`, `most-asked.spec.ts`, `main-flow.spec.ts`, `ml-down.spec.ts`, dll.) lulus dengan penyesuaian yang disetujui.
   - `web/e2e/responsive-public.spec.ts` memverifikasi 5 ukuran layar (`360x800`, `768x1024`, `1024x768`, `1280x800`, `1920x1080`): kolom kisi (`1/2/2/3/3`), panel samping `272 px`, panel kanan sticky, bilah bawah `< 1024 px`, saringan HP `<details>` tanpa JS, tanpa gulir mendatar, launcher hilang tanpa `ML_BASE_URL` dan tanpa JS, panel layar penuh `< 768` & mengambang `>= 768`, `Escape` + fokus kembali ke launcher + focus trap, launcher tidak menumpuk tombol WhatsApp di `/kamar/CONTOH-01` pada `360` & `768`, pemberitahuan privasi R4.10, dan menyimpan **13 tangkapan layar** (`10` halaman + `3` panel chat terbuka `360/768/1280`) ke `docs/testing/responsive-public/`.
3. **Verifikasi Live Cloud Run (`kost-web`):** prosedur B7 dengan 13 env yang sama, GET checks (`/health`, `/`, `/kamar/CONTOH-01`, `/pengelola` 307), log Cloud Run 0 error/0 kebocoran, dan tepat **1** `POST /api/chat` untuk memastikan chatbot live tetap menjawab.
