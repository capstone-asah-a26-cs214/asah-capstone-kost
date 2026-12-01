# Requirements — responsive-public

> **Status:** disetujui pemilik repo sekaligus (`requirements.md`, `design.md`, dan `tasks.md`), 1 Desember 2026 (`docs/keputusan.md`).
>
> **Pemilik spec:** Pemilik repo (`CLAUDE.md` bagian 1 & 3).
>
> **Sumber:**
>
> - Keputusan pemilik repo, 1 Desember 2026 (`docs/keputusan.md`): mengganti aturan `"satu kolom paling lebar 480 px"` (C15) khusus halaman publik;
> - `docs/tampilan.md`;
> - `public-catalog`, `room-filter`, `popular-rooms`, `business-indicators`, dan `model-service-chatbot`.
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, dan `SHALL` tetap berbahasa Inggris. Subjek "THE SYSTEM" diganti nama bagian aplikasi yang diuji.
>
> **Penanda:**
>
> - **[turunan]**: rincian turunan `RP1`–`RP7` di `design.md` (disetujui bersama rencana implementasi, 1 Desember 2026).

## Cakupan

Termasuk:

- Tata letak responsif **HANYA untuk halaman publik**: katalog `/`, halaman detail kamar `/kamar/{code}`, dan komponen bersama di `web/components/catalog/`.
- Pembaruan `docs/keputusan.md` dan `docs/tampilan.md` untuk aturan per ukuran layar (HP `< 640 px`, Tablet `>= 768 px`, Desktop `>= 1024 px`).
- Pengujian Playwright pada 5 ukuran layar (`360x800`, `768x1024`, `1024x768`, `1280x800`, `1920x1080`) serta 10 tangkapan layar (`/` dan `/kamar/CONTOH-01`) di `docs/testing/responsive-public/`.

Tidak termasuk:

- Halaman pengelola (`/pengelola/**` dan `/pengelola/masuk`), yang tetap satu kolom maks `480 px`.
- Penambahan paket npm baru, token warna baru, pasangan warna baru, endpoint baru, maupun fitur FAQ/data chatbot (tetap ditunda).
- Perubahan metadata pratinjau (`generateMetadata`, `og:*`, `twitter:*`), URL kanonis, `VisitTracker`, pencatatan klik WhatsApp, maupun cara kerja `POST /api/chat`.

## Requirement 1 — Wadah per Ukuran Layar, Keterbacaan, dan Tanpa Regresi HP

**User story:** Sebagai calon penghuni yang membuka katalog dari HP, tablet, atau laptop, saya ingin tampilan rapi dan proporsional tanpa ruang kosong berlebihan maupun gulir mendatar, sementara tampilan HP tetap nyaman seperti sebelumnya.

Acceptance criteria:

- **1.1** WHILE viewport kurang dari `640 px` (termasuk `360x800`), THE halaman katalog `/` dan `/kamar/{code}` SHALL mempertahankan tampilan mobile-first yang berlaku sebelumnya tanpa regresi (satu kolom maks `480 px`, foto kartu `190 px`, foto galeri `290 px`, peta `240 px`, bilah WhatsApp menempel di bawah layar).
- **1.2** WHILE viewport `>= 768 px` dan `< 1024 px` (tablet tegak dan mendatar, termasuk `768x1024`), THE wadah utama katalog `/` SHALL melebar terpusat hingga paling lebar `960 px` dan `/kamar/{code}` hingga paling lebar `768 px` (**[turunan RP1]**).
- **1.3** WHILE viewport `>= 1024 px` (desktop, termasuk `1024x768`, `1280x800`, dan `1920x1080`), THE wadah utama `/` dan `/kamar/{code}` serta isi `CatalogHeader` SHALL terpusat dengan lebar maksimal `1200 px` (**[turunan RP1]**).
- **1.4** THE seluruh halaman publik (`/` dan `/kamar/{code}`) SHALL tidak memiliki gulir mendatar (`scrollWidth <= viewportWidth`) pada ukuran `360x800`, `768x1024`, `1024x768`, `1280x800`, dan `1920x1080`.
- **1.5** THE paragraf teks penjelasan di halaman publik (pengantar katalog, pemberitahuan simulasi, keterangan urutan, teks kontak, keterangan sumber "Paling banyak ditanyakan", catatan kaki, catatan status belum terkonfirmasi, pemberitahuan privasi dan pesan asisten chatbot) SHALL dibatasi lebar maksimal sekitar `70` karakter (`max-w-[70ch]`) agar nyaman dibaca pada layar lebar (**[turunan RP2]**).

## Requirement 2 — Katalog `/` Responsif (Tablet & Desktop)

**User story:** Sebagai calon penghuni di tablet atau desktop, saya ingin membandingkan beberapa kamar sekaligus dalam kisi multi-kolom dengan saringan ringkas di atas daftar serta alamat/peta dan kontak/bagikan yang tersusun rapi.

Acceptance criteria:

- **2.1** THE daftar kartu kamar di `/` SHALL menampilkan **1 kolom** pada `< 768 px`, **2 kolom** pada `>= 768 px` hingga `< 1024 px`, dan **3 kolom** pada `>= 1024 px`, dengan tinggi kartu seragam dalam satu baris.
- **2.2** WHILE viewport `>= 768 px` (tablet dan desktop), THE kartu saringan `RoomFilterForm` SHALL tersusun sebagai satu baris kontrol di atas daftar kartu (tetap form HTML GET murni tanpa JavaScript, **[turunan RP3]**) dan tetap menyaring kamar di server sama seperti sebelumnya.
- **2.3** WHILE viewport `>= 768 px`, THE bagian bawah katalog (`CatalogContact`) SHALL menampilkan kartu Lokasi (alamat dan peta) berdampingan dengan blok `"Ada pertanyaan?"` / `"Tanya pengelola"` dan kartu `"Bagikan katalog"` dalam dua kolom, sementara pada `< 768 px` susunan vertikal awal tetap terjaga.
- **2.4** WHILE viewport `>= 768 px`, THE daftar kamar pada bagian `"Paling banyak ditanyakan"` SHALL tersusun horizontal (hingga 3 kolom) bila berisi baris kamar, tanpa mengubah teks, sumber, periode, maupun keadaan kosong/gagal.

## Requirement 3 — Halaman Kamar `/kamar/{code}` Dua Kolom & Bilah WhatsApp

**User story:** Sebagai calon penghuni di laptop/desktop, saya ingin melihat galeri foto kamar di kiri sambil tetap melihat harga, status, fasilitas, dan tombol WhatsApp di panel kanan saat menggulir, tanpa terganggu bilah bawah penuh layar.

Acceptance criteria:

- **3.1** WHILE viewport `>= 1024 px` (`1024x768`, `1280x800`, `1920x1080`), THE halaman `/kamar/{code}` SHALL tersusun dalam dua kolom: kolom kiri memuat galeri foto, kartu `"Bagikan kamar ini"`, kartu `"Lokasi"`, dan widget chat (bila aktif); kolom kanan (`room-summary-panel`) memuat label simulasi, kode/judul, harga, status, letak/AC, fasilitas, dan tombol WhatsApp (serta keterangan `"Pesan bisa diubah sebelum dikirim."`) dalam satu panel yang menempel saat halaman digulir (`position: sticky`, **[turunan RP4]**).
- **3.2** WHILE viewport `< 1024 px` (`360x800` dan `768x1024`), THE tombol WhatsApp SHALL tampil di dalam bilah bawah yang menempel di bawah layar (`position: sticky; bottom: 0`) dan tidak menutupi kartu terakhir di akhir halaman.
- **3.3** WHILE viewport `>= 1024 px`, THE bilah WhatsApp menempel di bawah layar SHALL tidak aktif (`whatsapp-bar` berposisi `static` di dalam panel kanan tanpa bayangan bilah bawah).
- **3.4** THE halaman `/kamar/{code}` SHALL tetap merender tepat **satu** tautan `a[href*="wa.me"]` di DOM (baik dengan maupun tanpa JavaScript) ketika `WHATSAPP_NUMBER` terkonfigurasi, dan nol tautan `wa.me` beserta catatan `WHATSAPP_MISSING_NOTE` ketika `WHATSAPP_NUMBER` kosong (**[turunan RP4]**).

## Requirement 4 — Foto, Peta, dan Widget Chat Responsif

**User story:** Sebagai calon penghuni, saya ingin foto kamar tajam tanpa terdistorsi atau diregangkan melampaui resolusi unggah, peta mudah dilihat pada layar lebar, dan widget chat tetap bekerja rapi.

Acceptance criteria:

- **4.1** THE komponen `PhotoWithFallback` pada kartu kamar (`RoomCard`) dan galeri kamar (`RoomGallery`) SHALL menyertakan atribut `sizes` yang sesuai tiap ukuran layar (**[turunan RP5]**).
- **4.2** THE foto kartu kamar (`thumb.webp`, maks lebar `480 px`) dan foto galeri utama (`large.webp`, maks lebar `1280 px`) SHALL mempertahankan rasio tetap (`object-cover`, `190 px`/`290 px` di `< 768 px` dan `aspect-[4/3]` di `>= 768 px`) serta tidak diregangkan melampaui lebar resolusi hasil unggah pada kelima ukuran uji (**[turunan RP5]**).
- **4.3** THE kotak pratinjau dan `iframe` peta di `MapPreview` SHALL mengikuti lebar kolom dengan tinggi proporsional (`240 px` pada `< 768 px`; `aspect-[16/10]` dengan tinggi minimal `240 px` pada `>= 768 px`), tanpa loncatan tata letak saat `"Tampilkan peta"` diketuk dan tetap tidak memuat host peta sebelum diketuk (**[turunan RP6]**).
- **4.4** THE widget chat inline (`ChatWidget`) SHALL tetap berfungsi penuh pada seluruh ukuran layar ketika `ML_BASE_URL` terisi, dan SHALL tidak dirender sama sekali ketika `ML_BASE_URL` kosong (`model-service-chatbot` R4.1).

## Requirement 5 — Aksesibilitas, Interaksi Layar Lebar, dan Non-Regresi

**User story:** Sebagai pengunjung yang memakai mouse maupun keyboard di berbagai perangkat, saya ingin status hover dan fokus terlihat jelas, kontrol mudah diketuk, kontras terjaga, dan seluruh fungsi katalog tetap berjalan normal.

Acceptance criteria:

- **5.1** THE seluruh kontrol interaktif di halaman publik (kartu kamar, kontrol saringan, tautan navigasi, thumbnail galeri, tombol peta, tombol salin tautan, tombol WhatsApp, tombol/input widget chat) SHALL menampilkan status `:hover` dan fokus keyboard `:focus-visible` yang jelas (garis 2 px `accent` berjarak 2 px) dengan kontras sesuai token `docs/tampilan.md` tanpa token atau pasangan warna baru (**[turunan RP7]**).
- **5.2** THE setiap tautan dan tombol mandiri pada halaman publik SHALL mempertahankan tinggi target sentuh minimal `44 px` (`48–52 px` untuk tombol utama) pada seluruh ukuran layar.
- **5.3** THE implementasi SHALL tidak menambah paket baru ke `web/package.json` atau `web/package-lock.json`, tidak mengubah halaman pengelola (`/pengelola/**`), dan tidak mengubah metadata pratinjau, URL kanonis, `VisitTracker`, maupun pencatatan klik WhatsApp.
- **5.4** THE seluruh test `360 px` yang sudah ada (kecuali yang terkait pencabutan label QR pada Bagian A) SHALL tetap lulus tanpa mengubah ekspektasinya.

## Kasus gagal

| Kategori | Kondisi dan penanganan | Kriteria |
| --- | --- | --- |
| Data kosong / saringan nihil | Katalog kosong (`rooms.length === 0`) atau hasil saringan 0 kamar → kotak kosong tetap tampil rapi di dalam wadah responsif tanpa grid pecah; `CatalogContact` dan peta tetap tampil. | 1.4, 2.2, 2.3 |
| Layanan luar mati | Firestore mati (`SERVICE_UNAVAILABLE`) → kotak gagal dengan tombol `"Muat ulang"` tampil rapi tanpa gulir mendatar di semua ukuran; `kost-ml` mati → katalog & halaman kamar tetap utuh dan widget chat menampilkan fallback; `ML_BASE_URL` kosong → widget tidak dirender. | 1.4, 4.4 |
| Foto / peta / WA kosong | Kamar tanpa foto atau foto gagal muat → kotak pengganti (`PhotoPlaceholder` / `photo-failed`) memakai kelas dimensi dan rasio yang sama persis (`h-[190px]`/`h-[290px]` di HP, `aspect-[4/3]` di `>= 768 px`). Koordinat & embed peta kosong → hanya alamat tampil. `WHATSAPP_NUMBER` kosong → `WHATSAPP_MISSING_NOTE` tampil di bilah `< 1024 px` maupun panel kanan `>= 1024 px` tanpa tautan `wa.me`. | 3.4, 4.2, 4.3 |
| Layar ekstrem & tanpa JS | Viewport sempit `360x800` maupun sangat lebar `1920x1080` → `scrollWidth <= viewportWidth`, wadah tetap `<= 1200 px` terpusat, teks tetap `<= ~70ch`. Tanpa JavaScript → metadata pratinjau, tautan `wa.me` tunggal, dan form GET saringan tetap tersedia di HTML awal. | 1.3, 1.4, 1.5, 3.4, 5.3 |

## Keterlacakan

| Requirement | Rujukan |
| --- | --- |
| 1 | Keputusan pemilik repo 1 Des 2026 (Bagian B); `docs/tampilan.md`; `public-catalog` R7.1, R7.2 |
| 2 | Keputusan pemilik repo 1 Des 2026 (Bagian B); `public-catalog` R1; `room-filter` R2; `popular-rooms` R1 |
| 3 | Keputusan pemilik repo 1 Des 2026 (Bagian B); `public-catalog` R2, R3; `model-service-chatbot` R4 |
| 4 | Keputusan pemilik repo 1 Des 2026 (Bagian B); `web/lib/server/photos.ts`; `public-catalog` R2.6, R2.7, R5; `model-service-chatbot` R4.1 |
| 5 | Keputusan pemilik repo 1 Des 2026 (Bagian B); `docs/tampilan.md`; `CLAUDE.md` bagian 4 & 7 |
