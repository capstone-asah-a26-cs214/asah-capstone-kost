# Catatan uji — panel-figma-v4

Spec: `.kiro/specs/panel-figma-v4/` (disetujui pemilik repo 11 Desember 2026, commit `c861999`). Log uji ada di `F:\kost-scratch\` (di luar repo).

Semua data contoh di test dan tangkapan memakai `CONTOH-0x`, `Rp[HARGA]` (atau angka sintetis), dan `[ALAMAT KOST]`.

## Tangkapan publik sebelum dan sesudah (R17)

Untuk membuktikan halaman publik tidak berubah saat token akar (Task 1) dan huruf (Task 2) berubah, tangkapan layar penuh diambil dengan Playwright di luar repo:

- konfigurasi dan spec: `F:\kost-scratch\pf-public.shots.config.ts` dan `F:\kost-scratch\pf-public.shots.spec.ts` (tidak di-commit);
- data: tiga kamar contoh `CONTOH-01` (tersedia), `CONTOH-02` (terisi), `CONTOH-03` (belum terkonfirmasi) dengan harga sintetis dan waktu tetap, ditambah satu entri FAQ contoh;
- halaman: `/`, `/kamar/CONTOH-01`, `/biaya-dan-aturan`, masing-masing di 360 × 800 dan 1280 × 800, `fullPage`, animasi mati;
- pembanding: `toHaveScreenshot({ maxDiffPixels: 0 })`. *(Koreksi 12 Desember 2026: kalimat lama "jadi lulus berarti tidak ada satu piksel pun yang berbeda" keliru. Toleransi warna bawaan Playwright, `threshold` 0,2, tetap berlaku per piksel, sehingga perubahan warna kecil tidak terhitung. Lihat "Tangkapan publik sesudah Task 11" di bawah; sejak itu perbandingan memakai toleransi 0. Semua "0 piksel berbeda" di Task 1 sampai Task 9 berarti "tidak ada selisih di atas toleransi bawaan".)*

Dasar dibuat sesudah commit `5231897` dan sebelum Task 1 (`log-2056`, `--update-snapshots`), lalu dijalankan ulang tanpa perubahan kode untuk memastikan dasarnya stabil: 6/6 lulus (`log-2056b`). Gambar dasar ada di `F:\kost-scratch\pf-public-shots\`.

## Task 1 — Token akar v4, pemetaan `accent`, dan fokus satu aturan (11 Desember 2026)

Requirement: R1.1–R1.8, R4.1, R4.2, R4.5, R14.3, R17.1, R17.2.

### Yang berubah

- `web/app/globals.css`:
  - nilai `@theme` menjadi nilai v4 (sama dengan timpaan publik lama), `inactive-bg` #F1F5F9 **[turunan PF1]**; token `panel-*` tetap sampai Task 4;
  - penanda fokus satu aturan akar: `:focus-visible` 3 px `ink` dengan jarak 2 px, dan putih di dalam `.on-primary` dan `.on-navy` (R4.5); aturan `[data-theme="public"]` yang sama dan garis 2 px `accent` panel dihapus;
  - aturan pil `span[data-status]` (12/16, 500, 0,2 px) berlaku di semua halaman **[turunan PF8]**.
- `web/lib/public-theme.ts`: `publicThemeStyle` dihapus; `PUBLIC_THEME_OVERRIDES` tetap dengan nilai yang sama (penyesuaian R1.2, `docs/keputusan.md`).
- `web/app/(public)/layout.tsx`: `style={publicThemeStyle}` dan impornya dihapus; `data-theme="public"` tetap.
- Kelas `accent` di panel dan halaman error akar diganti `primary` (design 2.2), dengan alat Edit per berkas, tanpa skrip: `app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx`, `app/pengelola/masuk/page.tsx`, `app/pengelola/(panel)/{faq,kamar,kamar/baru,kamar/[code],perawatan,profil-kost}/page.tsx`, `components/dashboard/dashboard-view.tsx`, `components/indicators/indicators-view.tsx`, `components/panel/kost-profile-form.tsx`, `components/promotion/{print-button,share-available-rooms}.tsx`, `components/rooms/{activity-control,facility-fields,photo-manager,price-estimate-card,room-form,status-control}.tsx`, `components/ui/form-styles.ts`. Pola: `bg-accent` → `bg-primary`, `hover:bg-accent-hover` → `hover:bg-primary-strong`, `text-accent` → `text-primary`, `hover:text-accent(-hover)` → `hover:text-primary-strong`, `accent-accent` → `accent-primary`, `has-[:checked]:border-accent`/`ring-accent` → `primary`. Penanda fokus tombol unggah foto menjadi `outline-3 outline-ink` (bukan `outline-primary`), supaya sama dengan R4.5. Berkas `components/catalog/*` tidak disentuh: di sana `accent` memang kuning.
- `web/app/icon.svg`: kotak `#2563EB` (dipindah dari Task 12, R14.3).
- `docs/tampilan.md`: "Token warna" bernilai v4 dengan catatan riwayat palet lama; "Pasangan warna" menjadi satu tabel 63 pasangan untuk semua halaman, dihitung ulang (`log-2057a`; terendah teks 4,72 `primary`/`inactive-bg`, batas 3,19 `control-line`/`inactive-bg`); bagian "Token timpaan halaman publik" dan "Pasangan warna halaman publik" diganti satu paragraf riwayat; Arah, Bentuk (fokus), dan Status diperbarui.
- Spec: status ketiga berkas menjadi disetujui; catatan penyesuaian di R1.2, R14.3, dan `tasks.md` Task 1, 3, 12. `docs/keputusan.md`: tiga baris (persetujuan spec, jawaban Q1–Q6, penyesuaian Task 1).

### Test lama yang diganti dan padanannya

| Test lama | Padanan |
| --- | --- |
| `design-tokens.test.ts` "keep the values set by the owner (C16)" (`control-line` #8C8475, `inactive-bg` #EEEBE5) | "are the v4 Biru values for every page" dan "keep the owner's photo placeholder label and the new inactive ground (C16, PF1)" (`inactive-bg` #F1F5F9) |
| `design-tokens.test.ts` lima test "public page overrides" (tabel timpaan sama dengan `PUBLIC_THEME_OVERRIDES`, nilai beda dari panel, layout memakai `publicThemeStyle`, palet v4, warna status v4) | "no public override is left": setiap nilai `PUBLIC_THEME_OVERRIDES` sama dengan token akar dan CSS; layout publik tanpa `style` dan tanpa `publicThemeStyle` tetapi tetap `data-theme`; tabel timpaan tidak ada lagi di `docs/tampilan.md`; nilai v4 diperiksa di "are the v4 Biru values for every page" |
| `design-tokens.test.ts` "are not overridden, and are not used by the panel" (biru dilarang di panel) | Dibalik: "the panel and the error pages never use the accent" (setiap berkas panel dan error tanpa kelas warna `accent`, ditambah uji bahwa pola itu menangkap kelas lama) |
| `design-tokens.test.ts` "public colour pairs" (tabel publik, minimal 20 pasangan) dan "colour pairs" (tabel panel teal) | Satu "colour pairs": minimal 60 pasangan, setiap pasangan memenuhi minimum dengan nilai akar, pasangan yang diminta pemilik termasuk `inactive-bg`, pasangan baru design 3 (kuning di atas navy, garis segmen Terisi, Lembut di atas biru), tidak ada teks biru di atas biru muda, kuning tidak pernah teks atau batas di latar terang dan tidak pernah latar teks putih |
| `design-tokens.test.ts` pil publik `[data-theme="public"] span[data-status]` dan fokus putih `[data-theme="public"] :is(.on-primary, .on-navy)` | "focus indicator and status pill": aturan fokus akar 3 px `ink` dan putih di `.on-primary`/`.on-navy`, tanpa salinan khusus publik dan tanpa garis `accent`; aturan pil `span[data-status]` tanpa `data-theme`, tetap di luar layer |
| `site-icon.test.ts` "uses the accent and surface colours" | "uses the primary and surface colours" (`#2563EB`) |
| `public-refresh.spec.ts` bagian panel test "'Belum terkonfirmasi' … stays yellow in the panel" (pil panel #FFF6D6/#5F4700/#9A7300) | Pil panel sama dengan pil publik (`publicLook`); judul test disesuaikan; bagian publik test tidak berubah |
| `public-refresh.spec.ts` "the manager panel keeps the shared teal accent" (`PANEL_ACCENT` #0E6B5E) | "the manager panel uses the v4 blue, not the yellow accent" (`PANEL_PRIMARY` #2563EB) |
| `public-figma-v4.spec.ts` "the panel pill keeps its 13 px type and the shared dark 'Terisi' colours" | "the panel pill has the public 12 px type and the v4 'Terisi' colours" (12 px, 500, #E2E8F0/#334155) |
| `rooms-panel.spec.ts` warna kotak jumlah (teal lama) | Warna v4: tersedia 220,252,231 / 22,101,52; belum 255,247,230 / 146,64,14; terisi 226,232,240 / 51,65,85 |
| `rooms-panel.spec.ts` latar "Tidak aktif" 238,235,229 | 241,245,249 (#F1F5F9) |

Diff ketiga berkas e2e: `F:\kost-scratch\log-2057b-pf-task1-test-diff.txt`. Hanya baris tentang panel yang berubah; baris publik di berkas itu tidak berubah. Test e2e diubah sebelum dijalankan, bukan setelah gagal. `sign-out.spec.ts:57` (latar kepala panel `rgb(30, 42, 43)`) tidak diubah, karena token `panel-bg` baru dihapus di Task 4.

### Hasil

- `npx tsc --noEmit` 0 dan `npm run lint` 0 (`log-2057`).
- `npm run test:all`: unit 108 berkas / 1820 test, emulator 49 / 848, semua lulus (`log-2058`).
- `npm run test:e2e`: 468 / 468 lulus (`log-2059`).
- Tangkapan publik: 6 / 6 sama dengan dasar, 0 piksel berbeda (`log-2060`).

## Task 2 — Poppins untuk semua halaman (11 Desember 2026)

Requirement: R2.1–R2.4.

### Yang berubah

- `web/app/layout.tsx`: `publicFont` (Poppins 400/500/600/700) dipasang sekali di `<html className={publicFont.variable}>` **[turunan PF2]**; komentar lama "layout akar tidak memuat huruf" diganti.
- `web/app/global-error.tsx`: variabel Poppins yang sama di `<html>`, karena halaman ini menggantikan layout akar.
- `web/app/(public)/layout.tsx`: `publicFont.variable` dan impornya dihapus; kelas `font-public` tetap.
- `web/app/pengelola/layout.tsx`: `panelFont` dihapus; pembungkus tinggal `contents font-sans`.
- `web/app/globals.css`: `--font-sans` membaca `--font-poppins`; `--font-public` tetap sebagai alias.
- `web/lib/fonts/panel-font.ts` dihapus (`git rm`); komentar `web/lib/fonts/public-font.ts` diperbarui.
- `docs/tampilan.md`, "Huruf": satu keluarga untuk semua halaman, Plus Jakarta Sans menjadi riwayat. Berat 800 lama di panel tampil 700 sampai layar dirombak (Task 4 dan seterusnya).

### Test lama yang diganti dan padanannya

| Test lama (`web/e2e/fonts.spec.ts`) | Padanan |
| --- | --- |
| "/pengelola/masuk loads only Plus Jakarta Sans …" | "/pengelola/masuk loads only Poppins …", dengan `everyDownload` true (setiap berkas huruf yang diunduh harus Poppins) |
| "/pengelola/kamar with a manager session loads only Plus Jakarta Sans …" | "/pengelola/kamar with a manager session loads only Poppins …", `everyDownload` true |
| (baru) | "the root not-found page loads only Poppins …" dan "the manager pages declare Poppins in exactly the weights 400, 500, 600, and 700" |

Konstanta `PANEL_FAMILY` tetap "Plus Jakarta Sans", sekarang sebagai keluarga lama yang tidak boleh dimuat di halaman mana pun; karena itu tiga test publik di berkas yang sama tidak berubah. Komentar kepala berkas diperbarui. Diff: `F:\kost-scratch\log-2061b-pf-task2-test-diff.txt`. Test panel diubah sebelum dijalankan.

Satu test baru gagal di run pertama (`log-2063`, 469 lulus, 1 gagal): "the root not-found page loads only Poppins from /_next/static/media and nothing from Google", di pemeriksaan "font preloads in the HTML" (0). Next.js 16.4.6 tidak menulis preload huruf di HTML halaman tidak ditemukan akar; berkas yang diunduh dan huruf yang tampil sudah Poppins (pemeriksaan sebelumnya lulus). Test diubah setelah gagal: `expectServedFont` mendapat parameter opsional `expectPreloads` (bawaan `true`, jadi panggilan lain tidak berubah), dan test 404 memakai `false`. Diff: `F:\kost-scratch\log-2063b-pf-task2-test-diff-after-fail.txt`.

### Hasil

- `npx tsc --noEmit` dan `npm run lint`: EXIT 0 (`log-2061`).
- `npm run test:all`: unit 108 berkas / 1820 test, emulator 49 / 848, EXIT 0 (`log-2062`).
- `npm run test:e2e`: run pertama 469 lulus, 1 gagal (`log-2063`, lihat di atas); run ulang setelah perbaikan test 470 lulus, EXIT 0 (`log-2063c`).
- Tangkapan publik (`/`, `/kamar/CONTOH-01`, `/biaya-dan-aturan` di 360 dan 1280 px): 6 / 6 sama dengan dasar sebelum Task 1, 0 piksel berbeda (`log-2064`).

## Task 3 — Komponen dasar panel (11 Desember 2026)

Requirement: R3.1–R3.3, R3.5, R4.4, R4.6, R12.2, R17.3. Komponen baru belum dipasang di halaman (Task 4 dan seterusnya), kecuali `form-styles.ts`, yang sudah dipakai form masuk dan form kamar.

### Yang berubah

- Baru `web/components/ui/button-class.ts`: `buttonClass`, `ButtonVariant`, `ButtonSize`, `FILLED_VARIANTS`, dipindah tanpa perubahan kelas dari `web/components/catalog/public-button.ts` **[turunan PF9]**. `public-button.ts` sekarang mengekspor ulang `publicButtonClass = buttonClass` dan tipe lamanya; `ACCENT_ON_PRIMARY_PILL` dan `FILLED_BUTTON_VARIANTS` tetap di sana. `web/tests/public-button.test.ts` tidak diubah dan lulus.
- Baru `web/components/ui/chip-class.ts`: `chipClass({ active })`, minimal 44 px, 14 px berat 500. Biasa: putih, garis 1 px `control-line`, teks `ink`. Aktif: Lembut (`primary-soft`, teks dan garis 1,5 px `primary-strong`) (Q1).
- Baru `web/lib/status-segment.ts` (`SEGMENT_STATUSES`, `segmentKeyAction`) dan `web/components/rooms/room-status-segment.tsx` (`RoomStatusSegment`): `radiogroup` berlabel "Status kamar [kode]", tiga `radio` minimal 44 px dengan ikon centang, gembok, info dan teks Tersedia, Terisi, Belum; "Belum" bernama "Belum terkonfirmasi"; warna terpilih sesuai design 4 (Belum bergaris putus `unconfirmed-line`); *roving tabindex*; panah, Home, End memindah fokus tanpa menyimpan; Enter, Spasi, atau ketuk menyimpan lewat `onSelect` (klik bawaan tombol, jadi satu tekan satu simpan) **[turunan PF11]**; tanpa `onSelect` atau saat `pending`, semua pilihan nonaktif.
- Baru `web/components/panel/status-toast.tsx` (`StatusToast`, `UNDO_LABEL`, `CLOSE_NOTICE_LABEL`): wilayah `aria-live="polite"` selalu ada; error di dalam `role="alert"`; latar navy, teks putih, kelas `on-navy` (fokus putih); "Urungkan" teks dan garis kuning (10,41:1 di navy), 44 px, hanya bila ada handler; tombol tutup ikon 44 × 44 px; HP di atas navigasi bawah, lebar 1024 px ke atas pojok kanan bawah 420 px; disembunyikan saat dicetak.
- `web/components/ui/icons.tsx`: `BarChartIcon` (Indikator) dan `LogOutIcon` (Keluar). Uang, Lainnya, dan mata memakai `BanknoteIcon`, `GridIcon`, `EyeIcon` yang sudah ada.
- `web/components/ui/form-styles.ts` v4: label 13/18 berat 500; petunjuk 12/16 `ink-3`; kolom 48 px sudut 12 berlatar `page`, garis `primary` saat fokus, nonaktif `inactive-bg`. Pasangan di tabel: `ink` di `page` 16,65, `control-line` di `page` 3,26, `ink-3` di `inactive-bg` 5,03.

### Test

- Baru: `web/tests/button-class.test.ts` (sama dengan `publicButtonClass` untuk 4 varian × 2 ukuran × `onPrimary`, ui tidak mengimpor `components/catalog`), `web/tests/chip-class.test.ts`, `web/tests/room-status-segment.test.ts` (markup, nama, 44 px, warna, nonaktif tanpa handler, `segmentKeyAction`), `web/tests/status-toast.test.ts` (`aria-live`, `role="alert"`, navy, "Urungkan" 44 px dan kuning, tutup 44 px, teks minimal 12 px).
- `web/tests/design-tokens.test.ts` (test Task 1): penjaga "tanpa kelas `accent` di panel" sekarang punya daftar izin `ACCENT_ALLOWED` sesuai R3.5: `components/ui/button-class.ts` hanya `bg-accent` dan `hover:bg-accent-hover` (varian Kuning bersama), `components/panel/status-toast.tsx` hanya `border-accent` dan `text-accent` ("Urungkan" di navy); ditambah test bahwa kuning notifikasi hanya di atas navy. Diubah sebelum run gerbang, karena memindah `buttonClass` ke `components/ui` membuat varian Kuning masuk daftar berkas panel. Diff: `F:\kost-scratch\log-2065d-pf-task3-design-tokens-diff.txt`.
- Diubah setelah gagal: run unit awal (`log-2065a`) gagal di "buttonClass … is plain code: the public module re-exports it and the ui module imports nothing from the catalog", karena regex `components\/catalog` menangkap komentar riwayat di `button-class.ts`, bukan impor. Regex diubah menjadi `from\s+"[^"]*components\/catalog`. Diff: `F:\kost-scratch\log-2065b-pf-task3-test-diff-after-fail.txt`; run ulang lulus (`log-2065c`).
- Tidak ada test lama yang diganti.

### Hasil

- `npx tsc --noEmit` dan `npm run lint`: EXIT 0 (`log-2065`).
- `npm run test:all`: unit 112 berkas / 1870 test, emulator 49 / 848, EXIT 0 (`log-2066`).
- `npm run test:e2e`: 470 lulus, EXIT 0 (`log-2067`).
- Tangkapan publik: 6 / 6 sama dengan dasar, 0 piksel berbeda (`log-2067b`).

## Task 4 — Layout, navigasi bawah, menu samping, dan `/pengelola/lainnya` (11 Desember 2026)

Requirement: R5.1–R5.11, R15.1, R15.3, R16.4; Q1, Q6. Asumsi baru PF14–PF16 ditulis di `design.md` bagian 11 sebelum kode.

### Yang berubah

- Baru `web/lib/panel-nav.ts` **[turunan PF16]**: satu daftar navigasi murni (label, `href`, ikon, `prefetch`), `BOTTOM_TABS` (Beranda, Kamar, Indikator, Lainnya), `SIDE_MENU_ITEMS` (urutan PF3), `MORE_ITEMS`, `activeTab`, `activeSideItem`, `isFormPage`. Rute ditulis sebagai teks supaya modul klien tidak memuat Zod; test memastikan sama dengan konstanta rute.
- Baru `web/components/panel/panel-nav.tsx` (klien, `usePathname`, tanpa data) dan `panel-nav-icon.tsx`. Dua `<nav aria-label="Navigasi panel">`, keduanya `print:hidden`:
  - navigasi bawah di bawah 1024 px, empat tab 64 px, pil biru di belakang ikon untuk tab aktif, `aria-current="page"`, tidak dirender di Tambah dan Ubah kamar;
  - menu samping 256 px mulai 1024 px, dengan nama kost, sepuluh butir, kartu Lembut "Lihat katalog publik" (`target="_blank" rel="noopener"`), dan Keluar.
- `web/app/pengelola/(panel)/layout.tsx`: navigasi lalu `<main>`; di bawah 1024 px lebar 640 px dan ruang bawah untuk tab, mulai 1024 px berdampingan dengan menu samping dan lebar isi 960 px. Navigasi dibungkus `<Suspense>`, karena `usePathname()` di luar `Suspense` membuat build gagal di rute dinamis `/pengelola/kamar/[code]` (`log-2070`, lihat di bawah).
- Baru `web/app/pengelola/(panel)/lainnya/page.tsx` di dalam `AdminGate`: H1 "Lainnya", baris tautan halaman lain (56 px, ikon dalam kotak Lembut), "Lihat katalog" di tab baru, dan Keluar. `panel-pages-guard.test.ts` menemukannya sendiri dan lulus.
- `web/components/panel/sign-out-button.tsx`: hanya tampilan, `variant` `side`, `row`, `icon` (ikon 44 × 44 px dengan nama "Keluar" lewat teks `sr-only`); aksi dan alurnya tidak berubah.
- `admin-gate.tsx` **[turunan PF14]**: halaman "Sesi belum bisa diperiksa" memuat Keluar.
- `dashboard-view.tsx` dan `page.tsx` **[turunan PF15]**: baris sepuluh tautan dihapus; kepala biru HP `DashboardHeader` (nama kost, "Halo, Pengelola", tanggal WIB, Keluar ikon, lingkaran hiasan di luar teks), juga saat bacaan kamar gagal. H1 tetap "Ringkasan kamar".
- `git rm web/components/panel/panel-header.tsx`. `globals.css`: token `panel-bg`, `panel-ink`, `panel-label` dihapus; `scroll-padding-bottom: 96px` di bawah 1024 px saat ada navigasi bawah (R16.4).
- Dokumen: `docs/tampilan.md` (baris token dan tiga pasangan `panel-*` dihapus; bagian "Navigasi panel"), `docs/panduan-pengelola.md` (teks saja: Keluar di tiga tempat, "Berpindah halaman" menggantikan tombol pintasan dan bilah gelap, langkah navigasi di bagian 3, 11–14, 17–19). Tangkapan `docs/panduan/` tetap di Task 14.

### Test lama yang diganti dan padanannya

| Test lama | Padanan |
| --- | --- |
| `dashboard-view.test.ts` "links to the room list, …" (baris sepuluh tautan) | "has no row of page links, only the hidden rooms …" (tautan beranda hanya tautan kamar tersembunyi; teks tautan lama tidak ada) dan describe baru "DashboardHeader" (sapaan, tanggal, Keluar ikon dengan nama "Keluar", `on-primary lg:hidden print:hidden`, dirender sebelum `LoadFailed`) |
| `manager-guide.test.ts`: kutipan `panel-header.tsx` dan konstanta tautan beranda (`MANAGE_ROOMS_TEXT`, `KOST_PROFILE_LINK_TEXT`, `INDICATORS_LINK_TEXT`, `SHARE_AVAILABLE_TEXT`, `POSTER_PRINT_TEXT`, `VIEW_CATALOG_TEXT`) | label `BOTTOM_TABS` dan `MORE_ITEMS`, `LAINNYA_TITLE`/`LAINNYA_NOTE`, `VIEW_CATALOG_*`, `DASHBOARD_GREETING`, semuanya harus dikutip panduan |
| `owner-insights.test.ts` dan `maintenance-log.test.ts`: penjaga `prefetch={false}` di `panel-header.tsx` | `SIDE_MENU_ITEMS` memberi `prefetch: false` untuk Ringkasan, Chatbot, Perawatan, dan `panel-nav.tsx` serta `lainnya/page.tsx` meneruskan `prefetch={item.prefetch}` |
| `room-promotion-view.test.ts`: kepala panel `print:hidden` | kedua `<nav>` di `panel-nav.tsx` `print:hidden` |
| `design-tokens.test.ts`: pasangan `panel-ink`/`panel-bg`, `panel-label`/`panel-bg` | dihapus bersama tokennya dan barisnya di `tampilan.md` |
| `sign-out.spec.ts` "the panel header (R4.1, A3)", dua test | "the panel navigation and Keluar": tautan Kamar dan Beranda di navigasi, Keluar minimal 44 × 44 px, tanpa email di navigasi dan kepala; semua kontrol navigasi 44 px (4 di 360 px, 13 di 1280 px), tanpa `.bg-panel-bg` |
| `rooms-panel.spec.ts` "is reached from the panel header" | "is reached from the panel navigation (R1.9)", lewat `Navigasi panel` |
| `maintenance-log.spec.ts`: tautan Perawatan di "Menu panel" | baris Perawatan di Lainnya (360 px) dan butir Perawatan di menu samping (1280 px), `href` sama |
| `main-flow.spec.ts` langkah 9: Keluar dari `/pengelola/kamar` | tab Lainnya dari `/pengelola/kamar`, lalu Keluar |
| `dashboard.spec.ts`: "Kelola kamar" dan "Lihat katalog" 44 px | tab Kamar dan Lainnya (360 px) atau butir Kamar dan "Lihat katalog publik" (1280 px), 44 px |
| `business-indicators.spec.ts`: tautan "Indikator usaha" | tab Indikator |
| `room-promotion.spec.ts`: "Bagikan kamar kosong", "Poster cetak" | baris Bagikan dan Poster di Lainnya (`href` sama; tanpa kata "label") |
| `owner-insights.spec.ts`: "Ringkasan bulanan", "Riwayat chatbot" | baris Ringkasan dan Chatbot di Lainnya |
| `owner-insights.spec.ts` (2×), `room-promotion.spec.ts`: `header` tersembunyi saat dicetak | `expectPanelNavigationHidden` (helper baru di `e2e/panel-helpers.ts`): setiap `nav[aria-label="Navigasi panel"]` ada dan tersembunyi |

Tambahan: `expectTouchTargets` ikut memeriksa tautan dan tombol `Navigasi panel`; `standalone-prefetch.spec.ts` ikut membuka `/pengelola/lainnya`.

Test baru: `web/tests/panel-nav.test.ts` (urutan tab dan menu, `href` sama dengan konstanta rute, `prefetch`, `activeTab`/`activeSideItem`/`isFormPage`, tanpa impor `lib/server` atau Firestore, `target="_blank"`, varian Keluar per tempat) dan `web/e2e/panel-nav.spec.ts` (empat tab dan `aria-current` di enam jenis halaman, 360 px; tanpa tab di Tambah dan `CONTOH-01`; `scroll-padding-bottom`; menu samping 1280 px dengan butir PF3, kartu katalog Lembut di tab baru; Keluar dari menu samping, Lainnya, dan kepala beranda; `/pengelola/lainnya` 307 tanpa sesi; navigasi tersembunyi saat dicetak).

### Kegagalan dan test yang diubah setelah gagal

- Draf unit (`log-2068a`): "tests/panel-nav.test.ts > … opens the public catalogue in a new tab from the side menu and from Lainnya" gagal karena regex test baru mengharapkan atribut JSX satu baris; diubah ke `\s+` (`log-2068b`), lulus (`log-2068c`).
- `log-2070`: build gagal sebelum test berjalan ("Next.js encountered URL data `usePathname()` in a Client Component outside of `<Suspense>`" di `/pengelola/kamar/[code]`). Perbaikan di kode: `PanelNav` di dalam `<Suspense>` di layout (`log-2071`, `log-2071a`).
- `log-2072` (476 lulus, 3 gagal):
  - "owner-insights.spec.ts › /pengelola/chatbot … opens from the dashboard, lists answers newest first …": tautan "Riwayat chatbot" di beranda sudah dihapus dan terlewat saat penggantian selektor. Test diubah: masuk lewat baris Chatbot di Lainnya.
  - "standalone-prefetch.spec.ts › manager pages write no room or session data to the route cache": habis waktu 240 detik (sebelumnya 19,6 detik), karena `scrollThrough` menggulir ke setiap `a[href]`, termasuk tautan menu samping yang tersembunyi di 360 px. Test diubah: hanya `a[href]:visible`; tautan tersembunyi tidak pernah masuk viewport, jadi tidak pernah di-prefetch, sehingga isi pemeriksaan sama.
  - "rooms-photos.spec.ts › … saves the alternative text of a photo, and an emptied text as none (R8.7)": dua `role="status"` sekaligus (perkiraan harga pasar masih dihitung). Test ini dikenal goyah, tidak diubah; lulus di run tiga berkas (`log-2072c`).
  - Diff kedua test: `F:\kost-scratch\log-2072b-pf-task4-test-diff-after-fail.txt`. Run tiga berkas setelah perubahan: 18 lulus (`log-2072c`).

### Hasil

- `npx tsc --noEmit` dan `npm run lint`: EXIT 0 (`log-2073`).
- `npm run test:all`: unit 113 berkas / 1905 test, emulator 49 / 848, EXIT 0 (`log-2074`).
- `npm run test:e2e`: 479 lulus, EXIT 0 (`log-2075`).

## Task 5 — Masuk (11 Desember 2026)

Requirement: R6.1–R6.5, R4.6; Figma `28:3`. Tidak ada asumsi baru; susunan mengikuti design 6.6.

### Yang berubah

- `web/app/pengelola/masuk/page.tsx`: satu kartu putih paling lebar 420 px di tengah (tegak di tengah mulai 640 px) berisi logo rumah di kotak `primary` 48 px (hiasan), nama kost, "Panel pengelola" (`PANEL_NAME_LABEL` dari `lib/panel-nav.ts`), H1 "Masuk pengelola" 26/34, satu kalimat, `<noscript>`, dan form. Keterangan pengelola dan "Lihat katalog kamar" tetap di bawah kartu, di luar `Suspense`.
- `web/components/sign-in/sign-in-fields.tsx`: `SIGN_IN_SUBMIT_CLASS` = `buttonClass` Biru Besar, selebar kartu, abu-abu `ink-3` saat nonaktif; dipakai "Masuk" dan "Kirim tautan atur ulang".
- `web/components/sign-in/password-reset-fields.tsx`: "Kembali ke masuk" menjadi tautan biru 44 px (`textButtonClass`, sama dengan "Lupa kata sandi?"); sebelumnya tombol bergaris.
- Kolom dan tombol mata sudah v4 sejak Task 3 (`form-styles`), tidak diubah. Teks, pesan, `<noscript>`, alur, dan pengalihan sesi tidak berubah.
- `docs/tampilan.md` bagian "Masuk". Panduan tidak berubah (tidak ada teks yang berubah).

### Test

- Baru `web/tests/sign-in-v4.test.ts`: kelas tombol isi sama dengan `buttonClass` Biru Besar plus `w-full` dan abu-abu saat nonaktif; satu tombol isi di form masuk dan form atur ulang; "Kembali ke masuk" bergaya tautan; halaman memuat logo hiasan, `KOST_NAME`, "Panel pengelola", `<noscript>`, tanpa `PanelNav`; catatan pengelola di luar `Suspense`.
- `web/e2e/sign-in.spec.ts`: blok baru "the v4 sign-in card" (dua test): logo, nama, "Panel pengelola", H1, dan kolom di satu kartu; tanpa `Navigasi panel`; satu tombol isi ("Masuk"); tombol mata minimal 44 × 44 px; garis kolom `control-line`; "Lupa kata sandi?" tautan 44 px tanpa latar; mode atur ulang dengan satu tombol isi; "Kembali ke masuk" biru 44 px dan kembali ke form masuk; tanpa gulir mendatar di 360 px. Test lama di berkas itu tidak diubah.
- Tidak ada test lama yang diganti.
- Diubah setelah gagal: `log-2079` (480 lulus, 1 gagal) "sign-in.spec.ts › the v4 sign-in card (panel-figma-v4 R6) › shows the logo, the kost name, and Panel pengelola in one card, with one blue button and no panel navigation (R6.1, R6.5)": daftar tombol isi kosong, karena `buttonClass` memakai `transition-colors` dan warna tombol "Masuk" masih bergerak dari abu-abu ke biru tepat setelah tombol aktif. Pemeriksaan diganti `expect.poll` (juga di test kedua untuk "Kirim tautan atur ulang"). Diff: `F:\kost-scratch\log-2079b-pf-task5-test-diff-after-fail.txt`. Run ulang `sign-in.spec.ts` pada build yang sama (build 20.50, sebelum berkas Task 6 pertama 20.51): 26 lulus (`log-2079c`).

### Hasil

- `npx tsc --noEmit` dan `npm run lint`: EXIT 0 (`log-2077`); draf unit tiga berkas 48 lulus (`log-2077a`).
- `npm run test:all`: unit 114 berkas / 1907 test, emulator 49 / 848, EXIT 0 (`log-2078`).
- `npm run test:e2e`: 480 lulus, 1 gagal (`log-2079`, di atas); `sign-in.spec.ts` setelah perbaikan 26/26 (`log-2079c`). Gerbang e2e penuh berikutnya (Task 6) ikut menjalankan berkas ini.

## Task 6 — Beranda: angka, Klik WhatsApp, dan "Perlu perhatian" (11 Desember 2026)

Requirement: R7.1–R7.9, R7.11, R8.1–R8.9, R15.4; K7, K8, Q3, Q6. Asumsi baru PF17–PF19 ditulis di `design.md` bagian 11 sebelum kode. Catatan R3.1 di `.kiro/specs/room-dashboard/requirements.md` ditulis lebih dulu (K8).

### Yang berubah

- Baru `web/lib/settled.ts` (`Settled<T>`), `web/lib/whatsapp-click-total.ts` (`sumWhatsappClicks`: jumlah semua sumber semua hari, nilai bukan bilangan bulat diabaikan), `web/lib/panel-attention.ts` (murni: teks, `countDraftFaq`, `buildAttentionItems` urutan K7), `web/lib/server/dashboard-reads.ts` (`settle` hanya untuk `SERVICE_UNAVAILABLE`, `readDashboardExtras`: perawatan, FAQ, profil, klik WhatsApp 30 hari WIB), `web/components/dashboard/attention-card.tsx`.
- `web/app/pengelola/(panel)/page.tsx`: bacaan tambahan dimulai sebelum `await listAdminRooms()`, sehingga berjalan paralel; kamar tetap satu baca. Bila kamar gagal, janji tambahan ditangkap supaya tidak menjadi penolakan tak tertangani.
- `web/components/dashboard/dashboard-view.tsx` ditulis ulang: H1 dengan "Tambah kamar" Biru Sedang mulai 1024 px; kotak status milik beranda (`room-count`/`data-status`, `dt`/`dd`, urutan katalog) dan kartu Klik WhatsApp (empat kolom mulai 1024 px); kartu total dengan dua waktu; kartu "Perlu perhatian". Dihapus: tombol kamar tersembunyi, keterangan simulasi, kartu kelengkapan, pengingat tanggal lewat, kartu perawatan, beserta ekspor teksnya.
- `web/lib/room-completeness.ts`: konstanta judul kartu kelengkapan dan pengingat dihapus (pindah ke butir).
- Dokumen: `docs/panduan-pengelola.md` bagian 2 (kotak, Klik WhatsApp, "Perlu perhatian" dengan tujuh butir dan teks gagalnya) dan bagian 8; `docs/tampilan.md` bagian Dashboard; `docs/testing/project-foundation-bukti.md` 7.11 (judul test baru).
- `tests/emulator/room-dashboard.test.ts`: hanya komentar (kamar tersembunyi tidak lagi di balik tombol beranda); isi test tetap.

### Test lama yang diganti dan padanannya

| Test lama | Padanan |
| --- | --- |
| `dashboard-view.test.ts` "has exactly the three count boxes of /pengelola/kamar, with their numbers, and the draft line" | "has exactly the three status boxes with their numbers in the order of the catalogue, and the draft line (… panel-figma-v4 R7.1, R7.2)" (kotak milik beranda, angka dan baris draf sama) |
| `dashboard-view.test.ts` "writes the simulated line (R1.9)" | `panel-attention.test.ts` "labels the simulated rooms as information, and only them" (butir 7 berlabel Simulasi) |
| `dashboard-view.test.ts` "puts the drafts and inactive rooms behind one closed button …" | "holds the Perlu perhatian card and none of the cards it replaced"; draf di rincian butir 3: `panel-attention.test.ts` "joins the drafts and the incomplete rooms by code …" |
| `dashboard-view.test.ts` "has no row of page links, only the hidden rooms and the maintenance link …" | "links only to Tambah kamar and the items of Perlu perhatian, and has nothing to export" |
| `dashboard-view.test.ts` "leaves out the hidden-rooms button and the simulated line when they are zero" dan "leaves out only the part that is zero …" | `panel-attention.test.ts` "shows each item only when its case is there (R8.4)" |
| `dashboard-view.test.ts` "labels a draft row of the completeness card 'draf', and only the drafts" | `panel-attention.test.ts` "joins the drafts and the incomplete rooms by code, with the draft label and what is missing" |
| `dashboard-view.test.ts` "keeps the numbers at 0 and offers to add a room" | "keeps the numbers at 0 and offers to add a room, below 1024 px only, …" |
| `dashboard-view.test.ts` "still offers the hidden-rooms button, so no catalogue room does not read as no rooms" | "still lists the drafts in Perlu perhatian, so no catalogue room does not read as no rooms" |
| `room-completeness.test.ts` "the dashboard card": "shows the short note when every room is complete, and no reminder", "links every row …", "shows the reminder …" | "the dashboard items": "shows no item of either kind when every room is complete and no date has passed", "links every incomplete room to its edit page … in the details of item (3)", "shows item (1) with the code, the date, and a link" |
| `maintenance-log.test.ts` "shows the dashboard card with rows, empty, and failed states" | "shows the open notes as an item of Perlu perhatian, none when there are none, and a failed item"; penjaga `prefetch` ditambah `attention-card.tsx` dan butir perawatan `prefetch: false` |
| `manager-guide.test.ts`: kutipan `hiddenRoomRowText`, `OPEN_MAINTENANCE_*`, judul kelengkapan dan pengingat | kutipan "Perlu perhatian", teks butir, teks gagal, "Lihat rincian", "Simulasi", dan teks Klik WhatsApp |
| `dashboard.spec.ts` "each box equals …; total, drafts, and inactive rooms reconcile" (tombol kamar tersembunyi) | judul sama; draf D1, D2 di rincian butir 3, X1 (tidak aktif) tidak ada, butir simulasi ada |
| `dashboard.spec.ts` "without catalogue rooms shows 0, says so, keeps the hidden-rooms button, and links to adding a room" | "without catalogue rooms shows 0, says so, and links to adding a room (… R7.8, R9.6)" |
| `hidden-rooms.spec.ts` "the dashboard totals the catalogue, lists hidden rooms behind the button, labels drafts in the completeness card" | "the dashboard totals the catalogue and lists the drafts, labelled, in Perlu perhatian, without the inactive room" |
| `catalog-reach.spec.ts` "lists incomplete active rooms with reasons and links" dan "shows the short line instead of rows" (judul sama) | isi: kartu kelengkapan dan pengingat diganti butir 1 dan 3 serta rinciannya; "semua lengkap" berarti tanpa butir 1 dan 3 |
| `maintenance-log.spec.ts`: kartu perawatan beranda | butir perawatan "Perlu perhatian" (`href` daftar belum selesai) |

Test baru: `panel-attention.test.ts` (10), `dashboard-reads.test.ts` (settle, pembaca, dan satu bacaan gagal yang merender beranda penuh: kotak jumlah dan kartu lain tetap, PF18), `dashboard-view.test.ts` kartu Klik WhatsApp (isi, 0, gagal tanpa angka) dan satu bacaan tambahan gagal per sumber, penjaga sumber "starts the extra reads before it waits for the rooms"; `dashboard.spec.ts` blok "the v4 dashboard cards" (klik WhatsApp 30 hari dari semua sumber dengan periode dan catatan; "Tidak ada yang perlu diperhatikan."; butir urutan K7 di 360 dan 1280 px sebagai tautan 44 px dengan lencana `accent`/`ink`, status kamar tetap; "Tambah kamar" di kepala hanya mulai 1024 px). `design-tokens.test.ts`: daftar izin `accent` ditambah lencana `attention-card.tsx`.

Draf unit sebelum gerbang (`log-2080`, 7 gagal dari 238): helper `byTestId` di `dashboard-view.test.ts` berhenti di `</span>` pertama di dalam `room-total`, dan regex butir perawatan di `maintenance-log.test.ts` mengandaikan `href` sebelum `data-kind`. Keduanya test baru di task ini yang belum pernah lulus, diperbaiki sebelum gerbang (`log-2080a`, 49/49).

### Kegagalan dan test yang diubah setelah gagal

Gerbang e2e pertama `log-2083`: 481 lulus, 4 gagal, semuanya di `dashboard.spec.ts`:

1. "the dashboard's states, access, and screen › without catalogue rooms shows 0, says so, and links to adding a room …": dua tautan "Tambah kamar" terlihat di 360 px. **Bug kode:** tombol kepala memakai `hidden lg:inline-flex` di belakang `buttonClass`, yang sudah memuat `inline-flex`; `inline-flex` menang atas `hidden`. Diperbaiki di kode menjadi `max-lg:hidden`; test ini tidak diubah.
2. "the v4 dashboard cards › puts Tambah kamar in the heading row from 1024 px only …": sebab yang sama, test tidak diubah.
3. "the v4 dashboard cards › says there is nothing to look at when nothing needs the manager (R8.8)": test baru salah memakai `seedPhoto` (fungsi itu mengembalikan satu entri foto, bukan `{ photos }`), sehingga kamar tanpa foto dan butir 3 muncul. Diubah menjadi `photos: [await seedPhoto(…)]`.
4. "the v4 dashboard cards › lists the items in the order of K7 as 44 px links with the badge …": tinggi butir 0, karena diukur saat isi beranda masih di bagian streaming yang tersembunyi (tangkapan gagal menunjukkan "Memuat ringkasan kamar…"). Ditambah `await expect(items.first()).toBeVisible()` sebelum mengukur, dan `seedPhoto` diperbaiki seperti nomor 3.

Ikut diubah: `dashboard-view.test.ts` "has Tambah kamar as the one blue button from 1024 px" mengikuti kelas `max-lg:hidden`. Diff semua test yang diubah: `F:\kost-scratch\log-2083b-pf-task6-test-diff-after-fail.txt`.

Bersamaan, keterangan butir 3 diganti dari "Belum tampil di katalog sampai lengkap dan terverifikasi." menjadi "Lengkapi datanya, lalu verifikasi kamar draf.", karena kamar terverifikasi yang datanya belum lengkap tetap tampil di katalog (teks lama keliru; terlihat di tangkapan nomor 3).

### Hasil

- `npx tsc --noEmit` dan `npm run lint`: EXIT 0 (`log-2081`; setelah perbaikan `log-2084`).
- `npm run test:all`: unit 116 berkas / 1932 test, emulator 49 / 848, EXIT 0 (`log-2082`; setelah perbaikan `log-2085`, angka sama).
- `npm run test:e2e`: `log-2083` 481/485 (di atas); setelah perbaikan 485 lulus, EXIT 0 (`log-2086`).
- `tests/emulator/room-dashboard.test.ts` hanya berubah komentar setelah `log-2082`; `log-2085` menjalankannya ulang.

## Task 7 — Beranda: "Paling banyak ditanyakan", Aksi cepat, Promosikan, kartu Kamar desktop (11 Desember 2026)

Requirement: R9.1–R9.6, R3.4, R3.5, R4.3; Q1, Q2. Asumsi baru PF20–PF21 ditulis di `design.md` bagian 11 sebelum kode.

### Yang berubah

- Baru `web/lib/room-list-filter.ts` (chip daftar kamar: Semua, Tersedia, Terisi, Belum, dan `roomListHref`; dipakai lagi di Task 8), `web/lib/dashboard-recent-rooms.ts` (`recentCatalogRooms`: kamar katalog, waktu status terbaru dulu, tanpa waktu di akhir, seri menurut kode, paling banyak 6).
- Baru `web/components/dashboard/panel-most-asked.tsx`, `quick-actions.tsx` (Aksi cepat dan Promosikan), `recent-rooms-card.tsx`; ikon baru `PencilIcon` di `components/ui/icons.tsx` (tombol ubah).
- `web/lib/server/dashboard-reads.ts`: bacaan kelima `getMostAskedRooms(now)` lewat `settle` (gagal sendiri, PF18).
- `web/components/dashboard/dashboard-view.tsx`: prop `recentRooms`; di bawah kartu total, mulai 1280 px dua kolom (kartu Kamar kiri; Perlu perhatian, Paling banyak ditanyakan, Promosikan kanan), di bawah 1024 px satu kolom urutan Figma `28:48` dengan Aksi cepat; tombol "Tambah kamar" katalog kosong diberi `data-testid="dashboard-empty-add-room"`.
- `web/app/pengelola/(panel)/page.tsx`: `recentRooms={recentCatalogRooms(rooms)}` dari bacaan kamar yang sama.
- Dokumen: panduan bagian 2 (Aksi cepat, Promosikan, kartu Kamar, kartu "Paling banyak ditanyakan" di ringkasan), 10, 11, 12 (jalur dari ringkasan); `docs/tampilan.md` bagian Dashboard.

### Test lama yang diubah sebelum dijalankan (makna sama atau diperluas)

| Test lama | Padanan |
| --- | --- |
| `dashboard-view.test.ts` "links only to Tambah kamar and the items of Perlu perhatian, and has nothing to export" | "links only to Tambah kamar, the Kamar card, the items of Perlu perhatian, Aksi cepat, and Promosikan, and has nothing to export (… R9.3 to R9.6)": daftar `href` ditambah chip, "Lihat semua", Aksi cepat, Promosikan; pemeriksaan "tanpa teks katalog kosong" diarahkan ke `no-active-rooms`, karena kartu Kamar (diberi nol kamar di fixture) punya baris kosongnya sendiri |
| `dashboard-view.test.ts` "has Tambah kamar as the one blue button from 1024 px" | sama, ditambah: tepat satu tombol Kuning ("Bagikan" di kartu biru) |
| `dashboard.spec.ts` "without catalogue rooms shows 0, says so, and links to adding a room": klik `link` "Tambah kamar" | klik `dashboard-empty-add-room` (Aksi cepat juga punya tautan "Tambah kamar" di 360 px) |
| `dashboard.spec.ts` "puts Tambah kamar in the heading row from 1024 px only": di 360 px satu tautan "Tambah kamar" | di 360 px tombol kepala tersembunyi, tombol katalog kosong dan kotak Aksi cepat terlihat (dua tautan) |
| `dashboard-reads.test.ts`, `maintenance-log.test.ts`, `room-completeness.test.ts` | fixture ditambah `mostAsked` dan `recentRooms`; `dashboard-reads` "uses the real data sources", "reads every source once", dan `it.each` bacaan gagal ditambah `mostAsked` |
| `design-tokens.test.ts` daftar izin `accent` | ditambah `panel-most-asked.tsx` (`bg-accent` ubin bintang) |
| `manager-guide.test.ts` | kutipan baru: Aksi cepat, label kotaknya, Promosikan, teks "Paling banyak ditanyakan" panel, "Lihat semua", label chip |

Test baru: `tests/dashboard-cards.test.ts` (18: `recentCatalogRooms`, chip, kartu Kamar `hidden lg:block` dengan chip, baris, tombol ubah 44 px tanpa prefetch, tanpa kontrol status, kosong; "Paling banyak ditanyakan" urut, sumber dan periode, batang hiasan, Simulasi, kosong, gagal tanpa 0, tanpa impor katalog; Aksi cepat `lg:hidden` empat tautan 44 px, katalog di tab baru; Promosikan Kuning `onPrimary` dan Lembut, lingkaran di sudut dengan isi berjarak; prefetch mengikuti navigasi); `dashboard-view.test.ts` "gives the Kamar card the rooms of the same read"; `dashboard.spec.ts` blok "the lower dashboard cards" (5): klik per kamar dengan sumber, periode, dan catatan lalu pesan kosong; Aksi cepat hanya di 360 px; Promosikan di 360 dan 1280 px (warna Kuning dan Lembut terhitung, tombol 44 px, bagian lingkaran di dalam kartu tidak berpotongan dengan judul, kalimat, atau tombol); kartu Kamar 1280 px (enam kamar katalog terbaru, draf dan nonaktif tidak masuk, chip dan jumlah, tanpa radiogroup atau tombol, ubah 44 px, status tidak berubah, tersembunyi di 360 px, chip membuka `?status=terisi`).

Draf unit `log-2088` (1 gagal dari 357): pemeriksaan baru di test `href` di atas menemukan teks kosong kartu Kamar; diarahkan ke `no-active-rooms` sebelum gerbang (`log-2088a`, 22/22).

### Kegagalan dan test yang diubah setelah gagal

Gerbang e2e `log-2091`: 489 lulus, 1 gagal: "dashboard.spec.ts › the dashboard agrees with the room list and the catalogue › each box equals the room list's box and the catalogue's cards; total, drafts, and inactive rooms reconcile (R1.3 to R1.9, R3.4)". Pemeriksaan "hanya satu teks `Tersedia`" (R1.6, tidak ada angka kedua yang menghitung draf) menemukan 3, karena pil status baris kartu Kamar (tersembunyi di 360 px, tetap di DOM) juga bertuliskan "Tersedia". Pil itu label satu kamar, bukan angka, jadi pemeriksaan mengecualikan isi `recent-rooms-card`. Diff: `F:\kost-scratch\log-2091b-pf-task7-test-diff-after-fail.txt`. Run ulang `dashboard.spec.ts` pada build yang sama: 19/19 (`log-2091c`).

### Hasil

- `npx tsc --noEmit` dan `npm run lint`: EXIT 0 (`log-2089`).
- `npm run test:all`: unit 117 berkas / 1958 test, emulator 49 / 848, EXIT 0 (`log-2090`).
- `npm run test:e2e`: 489/490 (`log-2091`, di atas); `dashboard.spec.ts` setelah perbaikan 19/19 (`log-2091c`).
- Tangkapan publik di akhir Task 7 terhadap dasar `log-2056`: 6/6 lulus, `maxDiffPixels: 0` (`log-2092`). Berkas test publik tidak diubah di Task 4–7; yang berubah hanya spec panel (termasuk bagian panel `catalog-reach.spec.ts` dan `standalone-prefetch.spec.ts`).
- Risiko untuk test "satu tombol isi per layar" (design 5, belum ada): mulai 1280 px, bila "Perlu perhatian" pendek, kartu Promosikan dengan "Bagikan" Kuning bisa terlihat di layar pertama bersama "Tambah kamar" Biru di kepala. Design 5 memetakannya ke "layar berikutnya"; belum diuji di task ini. *(Diselesaikan oleh perbaikan di bawah.)*

## Perbaikan setelah Task 7 — "Bagikan" Promosikan bergaris putih mulai 1024 px (11 Desember 2026)

Keputusan pemilik 11 Desember 2026 (`docs/keputusan.md`): mulai 1024 px "Bagikan" di kartu Promosikan memakai Garis putih di atas biru, dan tetap Kuning di bawah 1024 px. "Tambah kamar" menjadi satu-satunya tombol isi beranda desktop.

### Yang berubah

- `web/components/dashboard/quick-actions.tsx`: `PROMOTE_SHARE_CLASS` = kelas Kuning `onPrimary` ditambah `lg:border-[1.5px] lg:border-surface lg:bg-transparent lg:text-surface lg:hover:bg-surface/10` (ditulis utuh supaya Tailwind membuatnya). `button-class.ts` tidak berubah, jadi halaman publik tetap.
- `design.md` bagian 5 (baris "Beranda desktop, layar berikutnya") dan PF21; `docs/tampilan.md`; `docs/panduan-pengelola.md` (bagian 2 dan 11); `docs/keputusan.md`.

### Test

| Test lama | Padanan |
| --- | --- |
| `tests/dashboard-cards.test.ts` "Promosikan is blue with the yellow Bagikan and the soft Poster" | "… Bagikan is yellow below 1024 px and a white outline from 1024 px": kelas sama dengan `PROMOTE_SHARE_CLASS`, diawali kelas Kuning `onPrimary`, dengan lima kelas `lg:` |
| `e2e/dashboard.spec.ts` "Promosikan has the yellow Bagikan on blue … at 1280 px" | "… the white outline Bagikan … at 1280 px": latar transparan, garis 1,5 px dan teks putih; 360 px tetap kuning |

Test baru: `dashboard.spec.ts` "at 1280 px Tambah kamar is the only filled button of the whole dashboard": di seluruh halaman, tombol atau tautan terlihat berlatar `primary` atau `accent` (selain penanda `aria-current`) hanya "Tambah kamar".

### Kegagalan dan test yang diubah setelah gagal

- `log-2096` (e2e penuh): 490 lulus, 1 gagal: "dashboard.spec.ts › the lower dashboard cards (panel-figma-v4 R9) › Promosikan has the white outline Bagikan on blue and the soft Poster, and its circle is behind no text, at 1280 px (R9.4, R3.4, R4.3)". Latar, warna garis, dan teks sesuai; lebar garis terhitung `1px`, bukan `1.5px`, karena Chromium membulatkan garis ke piksel perangkat utuh (tombol Garis publik sama). Kode tidak diubah; pernyataan test diubah menjadi "garis ada (≥ 1 px)", diff `log-2096b-pf-fix-promote-test-diff-after-fail.txt`. `dashboard.spec.ts` diulang pada build yang sama: 20/20 (`log-2096c`).

### Hasil

- `npx tsc --noEmit` dan `npm run lint`: EXIT 0 (`log-2094`).
- `npm run test:all`: unit 117/1958, emulator 49/848, EXIT 0 (`log-2095`).
- `npm run test:e2e`: 490/491 (`log-2096`, di atas); `dashboard.spec.ts` 20/20 (`log-2096c`).

## Task 8 — Daftar kamar dan chip saringan (11 Desember 2026)

Asumsi PF22 ditulis di `design.md` bagian 11 sebelum kode.

### Yang berubah

- `web/lib/room-list-filter.ts`: `parsePanelStatusFilter` (`tersedia`/`terisi`/`belum`; selain itu "Semua").
- Baru `web/lib/room-facts.ts` (`roomFactsText`, dipindah dari `recent-rooms-card.tsx`, yang mengekspornya ulang).
- Baru `web/components/rooms/room-status-chips.tsx` (`RoomStatusChips`, `chipCount`), dipakai daftar kamar dan kartu Kamar beranda.
- `web/components/rooms/room-list.tsx`: prop `filter`; baris satu markup (wadah `room-row`, tautan `room-row-link`, segmen di luar tautan, kaki); judul kolom `>= 1024 px`; "Kamar draf"; saringan kosong; `RoomCounts` dihapus (tidak dipakai lagi).
- `web/app/pengelola/(panel)/kamar/page.tsx`: `searchParams`, kepala dengan jumlah katalog, tombol "Tambah"/"Tambah kamar", chip, keterangan, kerangka memuat.
- `web/components/rooms/room-status-segment.tsx`: pilihan `flex-auto` dengan `px-1.5 gap-1` (sebelumnya `flex-1 px-2 gap-1.5`), karena "Tersedia" tidak muat di sepertiga baris 360 px.
- `web/components/dashboard/recent-rooms-card.tsx`: memakai `RoomStatusChips` (markup chip sama, ditambah `data-status` dan `span` jumlah).
- Dokumen: `design.md` PF22, `docs/tampilan.md`, `docs/panduan-pengelola.md` (bagian 3 "Membaca daftar kamar dan menyaring per status").

### Temuan draf sebelum gerbang (`log-2100a`, `log-2100c`, `log-2100e`; bukan gerbang)

- Halaman melebar 380–389 px di 360 px: bagian `sr-only` " terkonfirmasi" chip "Belum" berposisi absolut tanpa leluhur ber-posisi, sehingga lolos dari pemotongan baris chip `overflow-x-auto`. Diperbaiki di kode: `li` chip `relative`. Kerangka memuat juga diberi `overflow-hidden` pada baris chipnya (428 px saat status memuat masih tampil).
- Segmen tiga bagian sama tidak memuat "Tersedia" dengan ikon di 360 px; diperbaiki di kode (`flex-auto`).
- Browser dengan JavaScript mati hanya menampilkan status memuat, karena isi panel dialirkan di balik `Suspense` (berlaku untuk seluruh panel sejak `room-management`; masuk pengelola pun butuh JavaScript). R10.4 dan R11.13 karena itu diuji pada HTML server (PF22).

### Test lama yang diganti dan padanannya

| Test lama | Padanan |
| --- | --- |
| `tests/room-list-hidden.test.ts` (5): katalog di luar tombol; draf lalu nonaktif di balik satu tombol; tanpa tombol bila semua di katalog; "Belum ada kamar di katalog."; aturan publik | Lima test yang sama ditulis ulang untuk daftar v4 (judul "Kamar draf" ditambah), plus dua test saringan (katalog tersaring, draf dan nonaktif tidak; saringan kosong dan "Lihat semua kamar") dan enam test baris (satu tautan tanpa kontrol di dalamnya; isi tautan dan segmen di luar; segmen nonaktif sebelum JS; pil untuk kamar nonaktif; ikon ubah `aria-hidden`; judul kolom `aria-hidden`) |
| `e2e/rooms-panel.spec.ts:60` pil "Terisi" di baris, "Standar · Kamar sudut", baris sebagai tautan | radio "Terisi" `aria-checked`; "E2E-RM-C · Kamar sudut" dan "Standar · AC · depan"; `room-row-link` berisi `href` |
| `e2e/rooms-panel.spec.ts:162` kotak jumlah, warnanya, kalimat kotak, baris draf, label Simulasi sebaris pil | angka chip sama dengan dokumen Firestore; teks chip; "4 kamar di katalog."; tanpa kotak dan baris draf; keterangan baris; label Simulasi di dalam baris dan sebaris waktu |
| `e2e/rooms-panel.spec.ts:280` "Tidak ada draf." dan angka kotak | tanpa "Kamar draf", "Tidak aktif", dan tombol; angka chip `2, 1, 1, 0` |
| `e2e/rooms-panel.spec.ts:986` baris memuat "Belum terkonfirmasi" | radio "Belum terkonfirmasi" `aria-checked` |
| `e2e/dashboard.spec.ts:122` kotak jumlah daftar kamar sama dengan beranda | angka chip daftar kamar sama dengan kotak beranda dan "Semua" sama dengan total |
| `e2e/catalog.spec.ts:280` (bagian panel saja, pengecualian `design.md` 9.2) kotak jumlah `/pengelola/kamar` | angka chip `/pengelola/kamar` selain "Semua"; bagian katalog publik tidak diubah |
| `e2e/public-figma-v4.spec.ts:1538` (bagian panel saja, 9.2) pil panel di `/pengelola/kamar` | pil panel di kartu Kamar beranda 1280 px (baris daftar kini segmen) |
| `e2e/public-refresh.spec.ts:147` (bagian panel saja, 9.2) pil "Belum terkonfirmasi" di baris `/pengelola/kamar` | pil yang sama di baris kartu Kamar beranda 1280 px |

Test baru: `tests/room-list-filter.test.ts` (9: `parsePanelStatusFilter`, chip, sumber halaman, `roomFactsText`); `e2e/room-list-filter.spec.ts` (9: chip, saringan, nonaktif dan draf tidak tersaring; saringan kosong; empat nilai tak dikenal; satu tautan terpisah dari segmen; grid 1280 px dan "Tambah" 360 px; HTML server).

### Kegagalan dan test yang diubah setelah gagal

- `log-2103` (e2e penuh): 499 lulus, 1 gagal: "standalone-prefetch.spec.ts › manager pages write no room or session data to the route cache (R10.5, R10.6)". Test itu menghitung tepat satu `<a>` ke halaman Ubah per kamar; baris v4 punya tautan baris dan ikon ubah desktop (`aria-hidden`, `tabIndex=-1`, keduanya `prefetch={false}`) ke alamat yang sama (PF22). Kode tidak diubah; pernyataan diubah menjadi "tautan itu ada", diff `log-2103b-pf-task8-test-diff-after-fail.txt`. Berkas itu diulang pada build yang sama: 1/1 (`log-2103c`), termasuk pemeriksaan bahwa cache rute tidak memuat data kamar.

### Hasil

- `npx tsc --noEmit` dan `npm run lint`: EXIT 0 (`log-2101`).
- `npm run test:all`: unit 118/1977, emulator 49/848, EXIT 0 (`log-2102`).
- `npm run test:e2e`: 499/500 (`log-2103`, di atas); `standalone-prefetch.spec.ts` 1/1 (`log-2103c`).

## Task 9 — Ubah status dari daftar, notifikasi, "Urungkan" (11 Desember 2026)

Asumsi PF23 ditulis di `design.md` bagian 11 sebelum kode.

### Yang berubah

- Baru `web/components/panel/status-notice.tsx`: `StatusNoticeProvider` (konteks klien tanpa data) dan `useStatusNotice`; satu `StatusToast`; ditutup saat `usePathname` berubah.
- `web/app/pengelola/(panel)/layout.tsx`: memasang `StatusNoticeProvider` di sekitar isi halaman.
- `web/components/panel/status-toast.tsx`: `signIn` pada notifikasi, tautan "Masuk lagi" 44 px ke `/pengelola/masuk`.
- Baru `web/components/rooms/room-row-status.tsx`: segmen yang menyimpan saat diketuk lewat `callAction(setRoomStatusAction, …)`, nonaktif sebelum hidrasi, kembali ke status tersimpan saat gagal, dan "Urungkan".
- Baru `web/lib/undo-status.ts`: `undoStatusInput`, `wibDateOf`, teks notifikasi.
- `web/components/rooms/room-list.tsx`: baris aktif memakai `RoomRowStatus`; keterangan "Ketuk status untuk mengubah langsung. Ketuk baris untuk ubah data dan foto."
- Tidak ada Server Action baru; `actions.ts` tidak berubah.
- Dokumen: `design.md` PF23, `docs/tampilan.md` (termasuk keterbatasan dua catatan `roomStatusEvents`), `docs/panduan-pengelola.md` bagian 6 "Mengubah status langsung dari daftar kamar".

### Test lama yang diganti dan padanannya

| Test lama | Padanan |
| --- | --- |
| `e2e/rooms-panel.spec.ts:209` keterangan "Ketuk baris untuk ubah data dan foto." | keterangan baru dengan kalimat status di depannya |
| `tests/room-list-hidden.test.ts` (render server daftar) | sama, ditambah tiruan `next/navigation` dan `actions.ts` karena baris aktif kini memuat komponen klien `RoomRowStatus`; test "segmen nonaktif sebelum JavaScript" kini menguji `RoomRowStatus` |

### Test baru

- `tests/undo-status.test.ts` (11): tanggal belum lewat, hari ini, sudah lewat, tanpa tanggal, status lain; `wibDateOf` sama dengan `wibDate` server termasuk batas 17.00 UTC; teks notifikasi; baris memanggil `setRoomStatusAction` dari `actions.ts` lewat `callAction`, dan aksi itu dibungkus `adminAction` dengan `setRoomStatus` dan `revalidateAfterRoomChange`.
- `tests/status-toast.test.ts` (+1): tautan "Masuk lagi" 44 px hanya untuk notifikasi sesi.
- `e2e/room-list-status.spec.ts` (10): simpan dari daftar (segmen, notifikasi di `aria-live`, dokumen Firestore dengan `availableFrom` kosong dan `statusUpdatedAt` baru, katalog `/` dan `/kamar/CONTOH-01`); status yang sama tidak mengirim apa pun; notifikasi tanpa hitung mundur (masih ada setelah 8 detik, diganti, tetap setelah chip saringan, tombol tutup 44 px, hilang saat pindah halaman); "Urungkan" dengan tanggal belum lewat (dan dua catatan `roomStatusEvents`); "Urungkan" dengan tanggal sudah lewat; gagal simpan; "Urungkan" gagal lalu dicoba lagi; sesi berakhir; 44 px dan tanpa gulir mendatar di 360 px; notifikasi 420 px di pojok kanan bawah 1280 px.
- Aksi tanpa sesi ditolak: dirujuk ke test yang sudah ada, `tests/emulator/panel-actions.test.ts` "every panel action … returns UNAUTHENTICATED and changes nothing" (setiap ekspor `actions.ts`, termasuk `setRoomStatusAction`, tanpa cookie dan dengan cookie tidak sah; lulus di `log-2108`) dan `tests/panel-actions-guard.test.ts` (setiap aksi dibungkus `adminAction`). Task 9 tidak menambah aksi; e2e "an ended session" di atas memastikan aksi dari daftar ditolak dan dokumen tidak berubah.
- "Tanpa JavaScript": `e2e/room-list-filter.spec.ts` "server HTML" (Task 8) tetap memeriksa semua segmen `disabled` di HTML server, kini lewat `RoomRowStatus`.

### Draf sebelum gerbang (bukan gerbang)

- `log-2105`: `tsc`, eslint, build OK. `log-2106`: `room-list-status`, `room-list-filter`, `rooms-panel` 46/46.

### Kegagalan

- `log-2109` (e2e penuh run 1): 509 lulus, 1 gagal: "photo-upload-body.spec.ts › upload route body limit in the built server (11.3, T40) › answers 413 to a chunked body and stops long before 64 MB" (`Expected: 413 Received: null`, soket `ECANCELED`). Task 9 tidak menyentuh route unggah; kegagalan ini adalah kegagalan lama yang penyebabnya belum terbukti (`photo-upload-body` status `null`, sama seperti `log-1888`, `log-1670`, `log-1467`). Tidak ada berkas yang diubah; e2e penuh diulang: `log-2110` 510/510.

### Hasil

- `npx tsc --noEmit` dan `npm run lint`: EXIT 0 (`log-2107`).
- `npm run test:all`: unit 119/1992, emulator 49/848, EXIT 0 (`log-2108`).
- `npm run test:e2e`: 509/510 (`log-2109`, di atas), run 2 tanpa perubahan 510/510 (`log-2110`).
- Tangkapan publik (`log-2111`) terhadap dasar `log-2056`: `kamar-contoh-01` dan `biaya-dan-aturan` di 360 dan 1280 px sama persis (4/4). `beranda` di 360 px (590 piksel) dan 1280 px (601 piksel) berbeda hanya pada baris periode "Paling banyak ditanyakan": tangkapan diambil 12 Desember 2026 (WIB), sehingga periode 30 hari menjadi "13 Nov – 12 Des 2026", sedangkan dasar "12 Nov – 11 Des 2026". Periode itu dihitung dari jam server, yang tidak dipatok oleh skrip tangkapan; gambar beda (`pf-public-results/…-diff.png`) hanya menandai baris itu. Pada 11 Desember perbandingan yang sama 6/6 sama persis (`log-2092`), dan Task 8–9 tidak mengubah berkas halaman publik.

## Task 10 — Tambah kamar (12 Desember 2026)

Asumsi PF24 ditulis di `design.md` bagian 11 sebelum kode, setelah tangkapan Figma `82:496` dan `86:1160` dibaca (`get_screenshot`, baca saja).

### Yang berubah

- `web/app/pengelola/(panel)/kamar/baru/page.tsx`: kepala dengan tautan Kembali bersama, H1 "Tambah kamar", keterangan draf; kerangka memuat dengan kotak kartu.
- Baru `web/components/rooms/back-to-rooms-link.tsx`: tombol ikon panah 44 px di HP, tautan biru berteks mulai 1024 px, nama "Kembali ke daftar kamar" (dipakai juga Ubah kamar di Task 11).
- `web/components/rooms/room-form.tsx`: kartu "Data kamar", "Fasilitas kamar", "Sumber data" (`FormCard`), dua kolom mulai 1024 px; chip radio "Letak kamar" dan "Pendingin" (`ChoiceChips`); ikon uang di harga (`TextField` `icon`); bilah menempel `SaveBar` dengan "Simpan kamar" dan keterangan; kolom memakai `form-styles` v4. Validasi, aksi, request ID, dan pesan tidak berubah.
- `web/components/rooms/facility-fields.tsx`: pilihan AC dipindah ke kartu Data kamar ("Pendingin"); kotak centang dua kolom; tombol memakai kelas bersama.
- `web/app/globals.css`: `scroll-padding-bottom: 160px` di halaman yang memuat `data-panel-save-bar`.
- Dokumen: `design.md` PF24, `docs/tampilan.md`, `docs/panduan-pengelola.md` bagian 3.

### Test lama yang diganti dan padanannya

| Test lama | Padanan |
| --- | --- |
| `tests/manager-guide.test.ts` sumber kutipan "Kembali ke daftar kamar" (`kamar/baru/page.tsx`), "Ada AC" dan "Tanpa AC" (`facility-fields.tsx`) | sumber baru `back-to-rooms-link.tsx` dan `room-form.tsx`; kutipan baru "Data kamar", "Fasilitas kamar", "Pendingin" |

Tidak ada test e2e lama yang diubah: blok "add-room page" `rooms-panel.spec.ts` (isian kosong, pesan per isian termasuk harga negatif, kode dipakai, 503 dengan request ID sama, dua tekan, Firestore mati) dan `main-flow.spec.ts` lulus tanpa diubah. Kartu tidak dinamai lewat `aria-labelledby`, karena "Sumber data" lalu terhitung sebagai elemen berlabel dan `rooms-panel.spec.ts:382` ("tanpa isian sumber") gagal di draf `log-2113`; komponennya yang diubah, test-nya tidak.

### Test baru

- `tests/room-form-layout.test.ts` (4): urutan dan judul kartu; radio Letak dan Pendingin di dalam label chip 44 px di kartu Data kamar, AC bukan kotak fasilitas; ikon uang `aria-hidden` dan tanpa ikon petir; satu tombol submit di dalam bilah `sticky bottom-0` di dalam `<form>` yang sama dengan keterangan draf.
- `e2e/room-add-v4.spec.ts` (5): 360 px (tanpa navigasi bawah, Kembali 44 px, urutan kartu, chip radio 44 px Lembut terpilih dan putih tidak terpilih, panah kiri berpindah pilihan, ikon uang dan teks di kanan ikon, siap HP); bilah di dasar layar dan tidak menutupi isian yang difokus dengan Tab; 1280 px dua kolom dan tombol 260 px; 1280 px data kosong, harga negatif, dan kode dipakai (`create()` menolak, dokumen pertama tetap) dengan pesan di isian; simpan yang tidak sampai menyimpan semua isian dan menampilkan pesan di bilah.
- Kode duplikat lewat `create()` tetap dibuktikan emulator `tests/emulator/rooms-create.test.ts` dan `room-actions.test.ts` (lulus di `log-2118`).

### Draf sebelum gerbang (bukan gerbang)

- `log-2113`: build dan `room-add-v4`, `rooms-panel`, `main-flow`: 2 gagal (locator chip di test baru; `rooms-panel.spec.ts:382` karena kartu berlabel, lihat di atas). `log-2114`: 1 gagal (warna chip dibaca saat transisi; test baru memakai `toHaveCSS`). `log-2115`: `room-add-v4` 5/5. `log-2116`: tangkapan scratch untuk dicocokkan dengan Figma.

### Hasil

- `npx tsc --noEmit` dan `npm run lint`: EXIT 0 (`log-2117`).
- `npm run test:all`: unit 120/1998, emulator 49/848, EXIT 0 (`log-2118`).
- `npm run test:e2e`: 515/515 (`log-2119`).

## Task 11 — Ubah kamar (12 Desember 2026)

Keputusan pemilik 12 Desember 2026 dicatat lebih dulu: `requirements.md` K15, K16, R13.1 (urutan dan kolom), R13.13 ("Status masih benar"); `docs/keputusan.md` dua baris; `design.md` koreksi Figma `86:744`, tabel tombol bagian 5, 6.5, dan asumsi PF25, sebelum kode. Tangkapan Figma `28:438` dan `86:744` dibaca (baca saja).

### Yang berubah

- `web/app/pengelola/(panel)/kamar/[code]/page.tsx`: kepala (Kembali, "Ubah kamar", H1 "Kamar [kode]", "Lihat publik" hanya untuk kamar katalog); delapan kartu `EditCard` dalam urutan K16; dua kolom mulai 1024 px tanpa CSS `order`; kerangka memuat dan tempat Perkiraan harga berbentuk kartu.
- Baru `web/components/rooms/edit-card.tsx`, `room-edit-status.tsx` (segmen, "Status masih benar", tanggal dengan "Simpan tanggal"), `use-room-status-save.ts` (hook bersama daftar dan Ubah kamar).
- `room-row-status.tsx` memakai hook bersama (perilaku daftar tidak berubah).
- `room-form.tsx` `RoomEditForm`: kartu Data kamar dan Fasilitas, kode terkunci bergembok, bilah "Simpan perubahan" dengan "Terakhir disimpan".
- `verification-control.tsx`: segmen Draf/Terverifikasi tersimpan saat diketuk.
- Kelas saja: `activity-control.tsx`, `photo-manager.tsx`, `price-estimate-card.tsx` (kartu dan label "Internal"), `not-found.tsx`.
- `status-toast.tsx` (`data-status-toast`) dan `globals.css`: notifikasi naik di atas bilah simpan di bawah 1024 px.
- `lib/undo-status.ts` `statusConfirmedText`; `lib/price-estimate.ts` `PRICE_ESTIMATE_INTERNAL_LABEL`; `lib/room-format.ts` `PHOTOS_TITLE` (judul kartu foto; kata yang sama dengan teks alternatif bawaan, jadi tetap satu sumber sesuai `tests/room-format.test.ts` R7.10).
- `status-control.tsx` dihapus dengan `git rm` (salinan di `F:\kost-scratch\pf-task11-status-control.tsx.bak`).
- Dokumen: `docs/panduan-pengelola.md` bagian 4 sampai 8, `docs/tampilan.md`.

### Test lama yang diganti dan padanannya

| Test lama | Padanan |
| --- | --- |
| `rooms-panel.spec.ts` "shows the stored room…" daftar H2 enam bagian | daftar H2 delapan kartu K16 di test yang sama |
| `rooms-panel.spec.ts` "saves each of the three statuses…" (radio, "Simpan status", `current-status`, pesan "Status tersimpan: …"; R4.3 lewat "Simpan status" status sama) | test yang sama: ketuk segmen, `aria-checked`, notifikasi dengan "Urungkan", waktu baru; R4.3 lewat "Status masih benar", satu permintaan setelah mengetuk status terpilih, notifikasi tanpa "Urungkan" |
| `rooms-panel.spec.ts` "keeps the sources of a simulated room…" | ketuk segmen, sumber tetap |
| `rooms-panel.spec.ts` "shows the failure and the stored status…" (pesan di form status) | pesan di notifikasi tata letak, segmen kembali ke status tersimpan |
| `rooms-panel.spec.ts` "refuses to verify a room without a price…" ("Tandai terverifikasi", "Kembalikan ke draf", `verification-status`) | segmen Draf/Terverifikasi; ditolak tanpa harga dan segmen kembali ke Draf; pesan berhasil sama |
| `rooms-panel.spec.ts` "makes an inactive room active…" (`current-status`, `verification-status`) | `aria-checked` segmen status dan verifikasi |
| `rooms-panel.spec.ts` `addAndChangeRoom` ("Simpan status") | ketuk segmen dan notifikasi |
| `catalog-reach.spec.ts` "shows the date only with Terisi and saves it with the status" (bagian panel; status dan tanggal bersama "Simpan status") | ketuk Terisi, isi tanggal, "Simpan tanggal", pesan "Tanggal tersimpan: …"; ketuk Tersedia menghapus tanggal. Bagian publik test itu tidak berubah. |
| `dashboard.spec.ts` "shows new numbers after a status is saved" ("Simpan status") | ketuk segmen dan notifikasi |
| `main-flow.spec.ts` `saveStatus`, "Tandai terverifikasi", "Kembalikan ke draf", `verification-status` | segmen status dan verifikasi |
| `tests/undo-status.test.ts` sumber aksi di `room-row-status.tsx` dan `status-control.tsx` | `use-room-status-save.ts` dipakai `room-row-status.tsx` dan `room-edit-status.tsx` |
| `tests/status-pill.test.ts` pil di `status-control.tsx` | dihapus dari daftar; status Ubah kamar kini segmen |
| `tests/manager-guide.test.ts` "Simpan status", "Tandai terverifikasi", "Kembalikan ke draf" dari komponen Ubah kamar | kutipan baru "Status masih benar", "Simpan tanggal", judul kartu, "Lihat publik", "Kode tidak bisa diubah setelah kamar dibuat.", "Terakhir disimpan", "Internal" |

`price-prediction.spec.ts`, `rooms-photos.spec.ts`, dan `room-list-status.spec.ts` lulus tanpa diubah. Tidak ada berkas test publik yang diubah.

### Test baru

- `tests/room-edit-status.test.ts` (5): segmen nonaktif sebelum hidrasi, "Status masih benar" Garis 44 px di bawah segmen, tanggal dan "Simpan tanggal" hanya untuk Terisi, segmen verifikasi dua radio 44 px Lembut berikon centang.
- `tests/room-edit-actions-guard.test.ts` (9): setiap aksi yang dipanggil bagian halaman Ubah kamar berasal dari `actions.ts` dan dibuat `adminAction()`.
- `tests/undo-status.test.ts` +1: teks "Status masih benar" dengan dan tanpa tanggal lewat.
- `e2e/room-edit-v4.spec.ts` (13): 360 px kartu, kode terkunci, ikon uang, bilah; "Lihat publik" di tab baru hanya untuk kamar katalog; 1280 px empat kartu kiri dan empat kanan; urutan fokus Tab di 360 dan 1280 px; ketuk status, "Urungkan", dan halaman publik; "Status masih benar" untuk Terisi dengan tanggal (waktu baru, tanggal tetap, satu event `from === to`); tanggal di luar rentang ditolak dan isian tetap, lalu "Simpan tanggal" dan halaman publik; isian belum disimpan tetap setelah ketuk status, "Status masih benar", "Simpan tanggal", dan ketuk verifikasi, lalu "Simpan perubahan" dan katalog publik ikut berubah; notifikasi di atas bilah; HTML server dengan segmen nonaktif; setiap aksi tanpa sesi ditolak (segmen status, "Status masih benar", "Simpan tanggal", unggah, urutan, teks alternatif, hapus foto, "Simpan perubahan", verifikasi, "Ya, nonaktifkan", "Aktifkan kembali") dan dokumen tidak berubah; target 44 px. Simulasi harga butuh `kost-ml`, jadi penolakannya tanpa sesi dibuktikan oleh guard unit di atas dan `tests/emulator/panel-actions.test.ts`.

### Draf sebelum gerbang (bukan gerbang)

- `log-2121`, `log-2122`: unit draf, satu test baru salah mengira urutan atribut lalu diperbaiki.
- `log-2123`: `tsc` dan `lint` draf.
- `log-2124`: build lalu test gagal dimuat karena spec baru mengimpor `lib/server/day.ts` (`server-only`); diganti `wibDateOf`.
- `log-2125` (tanpa build ulang): 99 lulus, 4 gagal di spec baru (urutan Tab berputar ke awal halaman, urutan atribut tautan di HTML, locator teks alternatif ganda). Semuanya test baru yang diperbaiki; `log-2126`: `room-edit-v4` 13/13.
- `log-2127`: tangkapan scratch 360 dan 1280 untuk dicocokkan dengan Figma.

### Kegagalan gerbang

- `log-2129` `npm run test:all`: 1 gagal, `tests/room-format.test.ts` "the default text has one source (R7.10) > is written only in lib/room-format.ts": judul kartu "Foto kamar" sama dengan teks alternatif bawaan. Kode diperbaiki (`PHOTOS_TITLE` di `lib/room-format.ts`); gerbang diulang dari awal.

### Hasil

- `npx tsc --noEmit` dan `npm run lint`: EXIT 0 (`log-2128`, ulang setelah perbaikan `log-2130`).
- `npm run test:all`: unit 122/2017, emulator 49/848, EXIT 0 (`log-2131`).
- `npm run test:e2e` penuh setelah perbaikan kode: 528/528 (`log-2132`).

## Tangkapan publik sesudah Task 11 dan keterangan QR (12 Desember 2026)

Dasar tetap `log-2056` dan tidak diambil ulang. Beranda dibandingkan per piksel tanpa toleransi warna; yang ditutup hanya baris periode "Paling banyak ditanyakan" (`[data-testid="most-asked-source"]`).

**Temuan (`log-2134`–`log-2140`).** Beranda berbeda 1.321 piksel (360 px) dan 1.319 piksel (1280 px) di luar baris yang ditutup, hampir semuanya di keterangan QR Code "Pindai untuk membuka halaman ini". Selisih terbesar 25 dari 255 per kanal. Menghapus dua blok baru `globals.css` tidak mengubahnya (`log-2137`). Build `abd8800` di worktree scratch gagal, karena Turbopack menolak `node_modules` di luar akar ruang kerja, jadi tidak ada perbandingan dari sana (`log-2139`). Saat itu penyebabnya dilaporkan belum terbukti, dan pemilik repo menerimanya sebagai perbedaan render teks.

**Penyebab yang kemudian terbukti (`log-2142`).** Ini perubahan warna, bukan perbedaan render. Piksel tergelap di teks itu persis `#1E2A2B` di dasar dan persis `#0F172A` sekarang, dan jumlah piksel berbeda sama persis (1.319) di setiap halaman yang memuatnya. Keterangan QR mewarisi warna `<body>` (`text-ink`), yang nilainya diganti di Task 1; sebelum itu hanya anak `[data-theme="public"]` yang memakai kelas warna sendiri yang memakai tinta v4. Jadi selisih ini sudah ada sejak Task 1 dan tidak terlihat oleh `toHaveScreenshot` karena toleransi bawaannya.

**Keputusan pemilik repo (12 Desember 2026, K17):** tinta v4 `#0F172A` diterima untuk teks itu.

**Perbandingan ketat enam tangkapan sebelum Task 12** (build `317cf88`, toleransi 0, `F:\kost-scratch\pf-strict-compare.mjs`, `log-2142`); cara lama dijalankan juga dan lulus 6/6:

| Tangkapan | Area ditutup | Piksel berbeda | Letak selisih |
| --- | --- | --- | --- |
| beranda 360 | x 40, y 2119, 280 × 39 (10.920 px) | 1.321 | 1.319 keterangan QR; 2 di tepi ikon tombol "Tanya chatbot" (x 307–308, y 696) |
| kamar-contoh-01 360 | — | 1.319 | keterangan QR |
| biaya-dan-aturan 360 | — | 0 | — |
| beranda 1280 | x 104, y 1548, 572 × 20 (11.440 px) | 1.319 | keterangan QR |
| kamar-contoh-01 1280 | — | 1.319 | keterangan QR |
| biaya-dan-aturan 1280 | — | 0 | — |

Laporan sebelumnya bahwa tangkapan `kamar-contoh-01` sama persis dengan dasar juga keliru karena toleransi yang sama. Selisih 2 piksel di tepi ikon chat (paling besar 14 dari 255) penyebabnya tidak terbukti; di 1280 px selisih itu tidak ada.

**Berkas jalur publik.** `git diff abd8800 317cf88 --stat -- web/components/catalog "web/app/(public)" web/app/layout.tsx web/lib/fonts web/next.config.ts web/package.json web/package-lock.json` kosong. Dua berkas di luar daftar itu juga dipakai halaman publik dan berubah di Task 10–11: `web/app/globals.css` (+17 baris, hanya selektor panel `[data-panel-save-bar]` dan `[data-status-toast]`) dan `web/lib/room-format.ts` (konstanta `PHOTOS_TITLE`; teks hasil `photoAltText` sama). Sejak sekarang setiap perbandingan tangkapan publik juga melaporkan `git diff abd8800 HEAD --stat` untuk jalur ini.

**Worktree scratch** `F:\kost-scratch\wt-abd8800` dihapus (`log-2141`). Di dalamnya ada *junction* `web\node_modules` ke `node_modules` repo, jadi junction itu dilepas dulu tanpa rekursi, baru `git worktree remove` dijalankan tanpa `--force`; `web/node_modules` repo tetap utuh.

## Task 12 — Halaman panel tanpa frame, poster, dan bagikan (12 Desember 2026)

Keputusan pemilik 12 Desember 2026 dicatat lebih dulu: K17 (keterangan QR), K18 (tombol sekunder Garis biru v4 di semua panel), K19 (tombol FAQ) di `requirements.md`; PF26 di `design.md`; baru kode. Hanya kelas yang berubah; susunan, teks, dan perilaku tetap.

### Yang berubah

- `web/components/ui/form-styles.ts`: baru `pageTitleClass`, `sectionTitleClass`, `textAreaClass`, `outlineToneClass`, dan `narrowChoiceRowClass`; `secondaryButtonClass` memakai varian `outline` dari `button-class.ts` (`variantClass` diekspor; kelas tombol publik tidak berubah).
- Halaman tanpa frame: `indicators-view.tsx`, `owner-summary-view.tsx`, `chat-answers-view.tsx`, `faq-manager.tsx`, `maintenance-manager.tsx`, `kost-profile-form.tsx`, `print-button.tsx`, `poster-view.tsx`, `share-available-rooms.tsx`, dan judul di `faq/page.tsx`, `perawatan/page.tsx`, `profil-kost/page.tsx`, `kamar/page.tsx`.
- K18 di layar yang sudah diterima: `facility-fields.tsx`, `photo-manager.tsx`, `photo-list.tsx`, `activity-control.tsx`, `price-estimate-card.tsx`, `room-list.tsx` ("Tampilkan kamar nonaktif"), `load-failed.tsx`, `admin-gate.tsx` (judul).
- K19: "Tambah FAQ" Garis selama sebuah entri diubah, tinggi tetap 48 px.
- Dibetulkan setelah dilihat di tangkapan 360 px: "Campur" di baris "Jenis kost" Profil kost melewati kotaknya, karena Poppins lebih lebar dari huruf lama (sejak Task 2). Baris tiga pilihan memakai teks 14 px dan jarak lebih kecil di bawah 640 px.

### Test

- Baru `tests/panel-buttons.test.ts` (3): tombol sekunder memakai kelas varian Garis, dan tidak ada tombol, tautan, atau `summary` panel yang masih bergaris `control-line` (dibaca dari pohon JSX; ada contoh yang harus tertangkap).
- Baru di `e2e/room-promotion.spec.ts`: "prints the poster sheet in black and white only, readable and on one page": semua teks, latar, garis, dan ikon di lembar poster hitam, putih, atau transparan saat dicetak; QR minimal 302 px; satu halaman A4; navigasi dan tombol tersembunyi.
- Baru di `e2e/kost-faq.spec.ts` (bagian panel): "makes 'Tambah FAQ' an outline while an entry is being changed, and blue again afterwards".
- Tambahan di `e2e/price-prediction.spec.ts`: teks tiga pilihan "Jenis kost" tetap di dalam kotaknya pada 360 px.

| Penegasan lama | Padanan |
| --- | --- |
| `tests/room-edit-status.test.ts` "has the outlined "Status masih benar" button…" dan "shows the date and its own outlined save button…": `border-control-line`, tanpa teks `bg-primary` | `outlineToneClass` (K18) dan tanpa kelas `bg-primary` utuh; `hover:bg-primary-soft` dari varian Garis diperbolehkan |

Penegasan itu diganti karena K18, sebelum gerbang dijalankan, bukan setelah gagal.

**Percobaan negatif** (`log-2151`): `print:text-black` dihapus dari lembar poster; "prints the poster sheet in black and white only…" gagal seperti seharusnya. Berkas dikembalikan dari salinan `F:\kost-scratch\pf-task12-poster-view.tsx.bak` dan isinya sama persis (hash).

### Selama pengerjaan

- `log-2143` (unit saja) 123/2020; `log-2144` tangkapan lihat semua halaman panel di 360 dan 1280 px lalu e2e terarah `kost-faq`, `owner-insights`, `room-promotion` 22/22, termasuk ringkasan bulanan satu halaman A4.
- `log-2145`: `tsc` gagal satu kali di test baru `e2e/price-prediction.spec.ts` (`offsetHeight` tidak ada di tipe `HTMLElement | SVGElement`); diganti `getBoundingClientRect().height`. Run e2e yang sudah dimulai dihentikan saat masih build (`log-2147`) dan diulang dari awal.

### Hasil

- `npx tsc --noEmit` dan `npm run lint`: EXIT 0 (`log-2148`).
- `npm run test:all`: unit 123/2020, emulator 49/848, EXIT 0 (`log-2146`).
- `npm run test:e2e` penuh: 530/530 (`log-2149`).
- Test dokumen (`doc-links`, `evidence-map`, `manager-guide`, `design-tokens`): 171/171 (`log-2150`).

## Task 13 — Satu tombol isi, target 44 px, dan lebar panel di 5 ukuran (12 Desember 2026)

Tanpa perubahan kode aplikasi; hanya test baru `web/e2e/panel-one-filled-button.spec.ts` (24 test). Tidak ada test lama yang diganti.

### Yang diperiksa

23 layar panel, masing-masing di 360x800, 768x1024, 1024x768, 1280x800, dan 1920x1080: Masuk, atur ulang kata sandi, Beranda (dengan kamar dan kosong), daftar kamar (biasa, dengan kamar nonaktif dan notifikasi status, kosong), Tambah kamar, Ubah kamar (tersedia dengan foto, terisi, tidak aktif), kamar tidak ditemukan, Lainnya, Indikator, Ringkasan, Chatbot, FAQ (biasa dan mengubah entri), Perawatan, Bagikan (dengan dan tanpa kamar), Poster, dan Profil kost. Di setiap layar:

- digulir per tinggi layar, paling banyak satu tombol isi (latar biru `#2563EB` atau kuning `#FFC83D`) di dalam jendela; penanda halaman aktif di navigasi tidak dihitung (Q1);
- setiap kontrol minimal 44 px tinggi **dan lebar** (helper lama hanya tinggi); radio, kotak centang, dan berkas diukur dari labelnya; tautan di dalam kalimat dikecualikan (R4.6);
- teks tombol, tautan, dan label tidak melewati kotaknya;
- tanpa gulir mendatar, satu H1;
- tanpa animasi, dan tanpa transisi yang memindahkan, memutar, atau mengubah ukuran saat `prefers-reduced-motion: reduce`. Perubahan warna tombol (`transition-colors`) tidak dihitung sebagai gerak **[asumsi]**.

Satu test khusus kartu Promosikan: di 1024, 1280, dan 1920 px "Bagikan" transparan dengan teks dan garis putih dan "Tambah kamar" satu-satunya tombol isi di isi halaman; di 360 dan 768 px "Bagikan" kuning dan satu-satunya.

### Temuan Task 13

Sesuai permintaan pemilik repo, temuan yang butuh keputusan tidak diperbaiki. T13-1 sampai T13-3 melanggar requirement dan ditandai sebagai pengecualian bernama di `KNOWN_FINDINGS`; test gagal bila temuan lain muncul, dan juga gagal bila temuan itu sudah hilang tetapi pengecualiannya belum dihapus.

| No | Temuan | Bukti | Pilihan |
| --- | --- | --- | --- |
| T13-1 | Beranda **tanpa kamar katalog** menampilkan dua tombol isi sekaligus, "Tambah kamar" biru dan "Bagikan" kuning, di 768x1024 (R3.4). Jarak keduanya 647 px mulai lebar 768 px, jadi berlaku untuk jendela yang cukup tinggi di bawah 1024 px. Dengan kamar, tidak terjadi. | `log-2152`, `log-2153` | (a) "Bagikan" Garis putih bila belum ada kamar katalog; (b) "Tambah kamar" di keadaan kosong menjadi Garis; (c) biarkan |
| T13-2 | **Daftar kamar rusak di 1024 sampai sekitar 1150 px** (misalnya tablet mendatar): kolom nama menyempit menjadi 0 px, kode kamar tersusun satu huruf per baris, baris setinggi 354 px, dan di 1024 px harga menimpa segmen status 54 px. Mulai 1200 px normal (tinggi baris 90 px). Sudah ada sejak Task 8: isi halaman di 1024 px hanya 704 px, sedangkan kolom tetapnya 304 + 136 + 44 + 128 px. Test lama hanya memeriksa gulir halaman. | `log-2152`, `log-2153`, `F:\kost-scratch\pf-look\finding-list-1024.png` | (a) susunan kolom baru dimulai 1280 px, di bawahnya baris seperti HP; (b) kolom diperkecil khusus 1024–1279 px; (c) biarkan |
| T13-3 | Panah `<details>` "Tampilkan kamar nonaktif" dan "Lihat rincian" berputar dengan transisi juga saat pengguna meminta gerak dikurangi (R16.3). | `log-2152`, `log-2154` | (a) tambah `motion-reduce:transition-none`; (b) biarkan |

Tinjauan Web Interface Guidelines (skill `web-design-guidelines`, aturan `434b7f9`) atas komponen panel, lewat pembacaan dan pencarian pola. Yang sudah sesuai: label atau `aria-label` di semua kolom dan tombol ikon, `role="status"`/`role="alert"` untuk pesan, fokus akar 3 px tanpa `outline-none`, `scroll-padding` untuk bilah menempel, konfirmasi sebelum menonaktifkan kamar dan menghapus foto, "Urungkan" untuk status, saringan di URL, teks memuat dengan `…`, tanpa `transition: all`, tanpa `autoFocus`, tanpa `onClick` di `div`. Temuan yang tidak melanggar requirement tetapi butuh keputusan:

| No | Temuan | Pilihan |
| --- | --- | --- |
| T13-4 | Teks tombol Garis saat disorot tetikus: `primary` di atas `primary-soft` 4,48:1, sedikit di bawah 4,5:1. Varian ini sama dengan halaman publik; sejak K18 dipakai di semua panel. Keadaan diam 5,17:1. | (a) teks `primary-strong` (5,81) saat disorot, juga mengubah halaman publik; (b) biarkan |
| T13-5 | Tidak ada peringatan saat meninggalkan formulir yang belum disimpan (Tambah dan Ubah kamar, Profil kost, FAQ). | (a) peringatan bawaan peramban; (b) biarkan |
| T13-6 | Setelah ditolak, fokus tidak pindah ke kolom pertama yang salah; di FAQ dan Perawatan pesan kolom juga tidak terhubung ke kolomnya (`aria-invalid`, `aria-describedby`). Pesannya tetap terlihat. | (a) fokus dan hubungkan; (b) biarkan |
| T13-7 | "Nonaktifkan" entri FAQ langsung berlaku tanpa konfirmasi, berbeda dari kamar dan foto. Bisa dikembalikan dengan "Aktifkan kembali". | (a) konfirmasi; (b) biarkan |
| T13-8 | Di 360 px tabel Indikator digulir mendatar di dalam kartunya (sesuai spec `business-indicators`), dan angkanya tidak memakai `tabular-nums`. | (a) `tabular-nums`; (b) biarkan |
| T13-9 | `touch-action: manipulation` dan warna sorot ketuk hanya dipasang di halaman publik, belum di panel. | (a) pasang di panel; (b) biarkan |
| T13-10 | (Ditemukan di tangkapan panduan, Task 14.) Beranda di 360 px: "Belum terkonfirmasi" di kotak status berakhir 1,1 px dari tepi kartu, padahal jarak dalam kartunya 12 px. Kata "terkonfirmasi" lebih lebar dari ruangnya sejak huruf Poppins; belum melewati kartu (`log-2162`). Test Task 13 hanya memeriksa kontrol, bukan kotak angka. | (a) huruf 12 px atau jarak dalam lebih kecil; (b) label "Belum"; (c) biarkan |

### Selama pengerjaan

- `log-2152` (run pertama spec baru): 20 lulus, 4 gagal: "Masuk", "Beranda tanpa kamar", "Daftar kamar", dan "Daftar kamar dengan kamar nonaktif dan notifikasi status". Dua di antaranya temuan T13-1 dan T13-2. "Masuk" dan sebagian kegagalan daftar kamar berasal dari pudar warna tombol yang kebetulan masih berjalan saat diperiksa; pemeriksaan gerak diganti dari animasi yang sedang berjalan menjadi gaya hitung (bukan soal waktu), dan dari situ T13-3 ditemukan.
- `log-2153`: ukuran dan gambar temuan T13-1 dan T13-2 (spec scratch `pf-findings.spec.ts`).
- `log-2154`: 24/24.
- **Percobaan negatif** (`log-2155` build, `log-2156`): "Simpan status" di Perawatan dibuat biru dan baris pilihan dikecilkan ke 32 px; test "Perawatan" gagal karena dua tombol isi di kelima ukuran, dan "Profil kost" gagal karena target 32 px. Kedua berkas dikembalikan dari salinan scratch; `git status` bersih untuk keduanya.

### Hasil

- `npx tsc --noEmit` dan `npm run lint`: EXIT 0 (`log-2157`).
- `npm run test:all`: unit 123/2020, emulator 49/848, EXIT 0 (`log-2158`).
- `npm run test:e2e` penuh: 554/554 (`log-2159`).
- Test dokumen: 171/171 (`log-2160`).

## Task 14 — Dokumen akhir dan tangkapan panduan (12 Desember 2026)

Tanpa perubahan kode aplikasi dan tanpa perubahan test.

### Yang berubah

- `docs/panduan-pengelola.md`: urutan pengantar bagian 2, warna tombol FAQ saat mengubah entri (bagian 14), dan "Bilah atas" yang sudah tidak ada (bagian 12 dan 17).
- `docs/panduan/*.png`: enam tangkapan baru, nama berkas tetap.
- `docs/tampilan.md`: satu daftar "Keterbatasan panel pengelola", termasuk "Urungkan" yang menambah dua catatan di indikator dan isi panel tanpa JavaScript yang hanya menampilkan status memuat; dua keterangan usang dibetulkan.
- `docs/keputusan.md`: K1–K14 dan Q1–Q6 sudah tercatat sejak Task 1; "Bagikan" desktop, K15, dan K16 sejak Task 7 dan 11; K17–K19 sejak Task 12. Baris penutup spec ditambahkan.
- `docs/STATUS.md`: 14 dari 14, revisi live tetap `kost-web-00035-qb4`, dan koreksi catatan kartu bagikan "teal" (R14.5).

### Tangkapan panduan

Dibuat dari emulator lokal (`F:\kost-scratch\panduan-shots\guide-v4.spec.ts`, tidak di-commit) di 360 px: kamar `CONTOH-01` sampai `CONTOH-04`, foto buatan bertulisan "FOTO CONTOH, bukan foto asli", alamat `[ALAMAT KOST]`, nomor WhatsApp nol, akun uji yang tidak terlihat. Semua harga di layar, termasuk isi kolom, diganti `Rp[HARGA]` di halaman tepat sebelum ditangkap, jadi tulisan itu bukan keluaran aplikasi; skrip gagal bila masih ada angka rupiah. Halaman Ringkasan dan Daftar kamar diambil dengan jendela setinggi halaman supaya tab bawah tetap di bawah, dan bilah simpan disembunyikan di dua tangkapan kartu. Run pertama (`log-2161`) diulang (`log-2162`) karena tab bawah menutupi tengah gambar dan jumlah klik contoh tidak cocok antara dua kartu. Keenam gambar diperiksa dengan mata.

### Pindai kebocoran

`F:\kost-scratch\pf-leak-scan.mjs` terhadap semua berkas yang berubah sejak `317cf88`, baris yang ditambahkan, pesan commit, dan potongan metadata PNG. Nilai asli (nomor WhatsApp dalam dua bentuk, alamat, tautan Maps, koordinat, kunci web Firebase, bucket, URL layanan) dibaca dari konfigurasi lokal dan tidak dicetak. Dicari juga pola nomor proyek, URL Cloud Run, tautan Maps, nomor telepon, email, dan kunci API.

Hasil: tidak ada nilai asli, dan tidak ada angka rupiah di baris baru. Satu kecocokan pola email di `docs/keputusan.md` adalah nama peran `PROJECT_NUMBER-compute@…` yang sudah ada sebelumnya dan tidak memuat nomor proyek. PNG hanya memuat `IHDR`, `IDAT`, dan `IEND`, tanpa metadata (`log-2164`).

### Tangkapan publik akhir

Build dengan kode yang sama dengan `79e6d84` (Task 14 hanya dokumen), `log-2163`:

- terhadap `log-2056` dengan toleransi 0: persis tabel sebelum Task 12 di atas, yaitu 1.321 piksel (beranda 360), 1.319 (kamar 360, beranda 1280, kamar 1280), dan 0 (kedua `biaya-dan-aturan`), dengan letak dan warna yang sama: keterangan QR (K17) dan 2 piksel di tepi ikon "Tanya chatbot" yang penyebabnya tidak terbukti;
- terhadap tangkapan ketat sebelum Task 12: **0 piksel berbeda di keenam tangkapan** di luar baris periode yang ditutup (beranda 360: x 40, y 2119, 280 × 39; beranda 1280: x 104, y 1548, 572 × 20);
- cara lama (`toHaveScreenshot`): 6/6 lulus;
- `git diff abd8800 HEAD --stat` untuk jalur publik (komponen katalog, `app/(public)`, `app/layout.tsx`, `lib/fonts`, `next.config.ts`, `package.json`, `package-lock.json`): kosong. Di luar daftar itu, berkas yang dipakai halaman publik dan berubah hanya `globals.css`, `lib/room-format.ts` (Task 10–11), dan `components/ui/button-class.ts` (Task 12: satu `export` dan satu nilai bawaan).

### Hasil

- `npx tsc --noEmit` dan `npm run lint`: EXIT 0 (`log-2165`).
- `npm run test:all`: unit 123/2020, emulator 49/848, EXIT 0 (`log-2166`).
- `npm run test:e2e` penuh: 554/554 (`log-2167`).
- Test dokumen (`doc-links`, `evidence-map`, `manager-guide`, `design-tokens`, `screenshot-gate`): `log-2168`.

## Task 15 — T13-2: daftar kamar di 1024–1199 px (12 Desember 2026)

Keputusan pemilik repo K20 atas temuan Task 13 dikerjakan di Task 15 sampai 21, satu commit per kelompok.

### Yang berubah

- `web/components/rooms/room-list.tsx` dan kerangka memuat di `kamar/page.tsx`: susunan berkolom mulai 1200 px, bukan 1024 px. Di 1024–1199 px baris berupa kartu. Kolom status baris "Tidak aktif" 280 px (PF27).
- Test baru di `e2e/room-list-filter.spec.ts`, di 1024, 1100, 1152, dan 1200 px, dengan delapan baris (katalog, draf, dan tidak aktif): kode satu baris, harga tidak menimpa segmen, tidak ada teks atau tombol yang keluar dari barisnya, tinggi baris di bawah 240 px (baris rusak 354 px), tanpa gulir mendatar.
- `panel-one-filled-button.spec.ts`: pengecualian T13-2 dihapus dari kedua layar daftar kamar.

Test lama yang diganti: `tests/room-list-hidden.test.ts` "keeps the column titles from 1024 px away from screen readers" menjadi "… from 1200 px …" (kelas `lg:grid` menjadi `min-[1200px]:grid`), ditambah satu test bahwa semua kelas kolom mulai di lebar yang sama. Judul test "lays the rows out as columns …" ikut menjadi 1200 px; isinya tetap (1280 px).

### Selama pengerjaan

- `log-2170`: run pertama test baru gagal di keempat lebar. Di 1200 px temuan nyata: kode di bagian "Tidak aktif" terpecah dua baris, karena baris itu 24 px lebih sempit; kode diperbaiki. Di 1024, 1100, dan 1152 px batas tinggi 220 px di test terlalu ketat untuk kartu draf yang normal (222,5 px); batasnya menjadi 240 px (diff test `log-2170b`). Run berikutnya 13/13 (`log-2171`; perintah tangkapan sesudahnya di log yang sama gagal karena `NODE_PATH` belum diisi, lalu berhasil di `log-2172`).
- `log-2175`: e2e penuh 557 lulus, 1 gagal: `public-figma-v4.spec.ts:566` "the survey invite shows only with a verified survei entry …". Halaman dan test itu tidak disentuh. `boundingBox()` kartu "Bagikan katalog" kosong; kartu itu dialirkan di balik `Suspense` sendiri dan test tidak menunggunya, jadi dugaannya balapan waktu. Tanpa perubahan apa pun test itu diulang 10 kali: 3 gagal, 7 lulus (`log-2176`). Dengan susunan kolom lama dipasang kembali test itu juga tidak stabil: 2 gagal, 18 lulus (`log-2178b`). Jadi ketidakstabilannya tidak berasal dari Task 15. Test publik itu tidak diubah.
- `log-2177`: e2e penuh kedua 557 lulus, 1 gagal: `business-indicators.spec.ts:39` "rejects unauthenticated, forged-cookie, and non-admin requests …" dengan `apiRequestContext.get: read ECONNRESET`, test tidak stabil yang sudah dikenal. Test survei lulus di run ini.
- Percobaan negatif (`log-2178`): kelas kolom baris dikembalikan ke `lg:`, lalu test baru gagal di 1024, 1100, dan 1152 px dan lulus di 1200 px, sesuai harapan. Dua perintah di dalamnya terbaca sebagai satu, sehingga keempat test itu berjalan 20 kali (60 gagal, 20 lulus) dan test survei tidak ikut berjalan; karena itu test survei dijalankan terpisah di `log-2178b`. Berkas dikembalikan dan sama persis dengan salinannya.

### Hasil

- `npx tsc --noEmit` dan `npm run lint`: EXIT 0 (`log-2173`).
- `npm run test:all`: unit 123/2021, emulator 49/848, EXIT 0 (`log-2174`).
- `npm run test:e2e` penuh, run ketiga: 558/558 (`log-2179`).
- Tangkapan daftar kamar di 360, 768, 1024, 1152, 1200, dan 1280 px dibuat (`log-2172`); 1024 dan 1200 px diperiksa dengan mata.

## Task 16 — T13-1: kartu Promosikan hanya bila ada kamar tersedia (12 Desember 2026)

- `dashboard-view.tsx`: kartu Promosikan dirender hanya bila kotak "Tersedia" lebih dari 0 (PF28). "Bagikan" dan "Poster" tetap ada di "Aksi cepat" dan navigasi. `docs/panduan-pengelola.md` menyebut kapan kartunya tampil.
- Test baru: `tests/dashboard-view.test.ts` (0 kamar; kamar tanpa yang tersedia; satu tersedia) dan `e2e/dashboard.spec.ts` (kamar terisi, belum terkonfirmasi, tersedia tetapi tidak aktif, dan tersedia tetapi draf tidak menampilkan kartu).
- `panel-one-filled-button.spec.ts`: pengecualian T13-1 dihapus.

Test lama yang diganti: `tests/dashboard-reads.test.ts` mengharapkan kartu Promosikan pada ringkasan tanpa kamar; sekarang mengharapkan kartu itu tidak ada dan "Aksi cepat" tetap ada. Dua test "Promosikan has …" di `e2e/dashboard.spec.ts` mengisi satu kamar tersedia lebih dulu; pemeriksaannya tetap.

Hasil: tsc dan lint EXIT 0 (`log-2181`); `test:all` unit 123/2022, emulator 49/848 (`log-2182`); e2e penuh 559/559 (`log-2183`). Tanpa kegagalan, jadi tidak ada test yang diubah setelah gagal.

## Task 17 — T13-3: panah tanpa animasi saat gerak dikurangi (12 Desember 2026)

- `room-list.tsx` ("Tampilkan kamar nonaktif") dan `attention-card.tsx` ("Lihat rincian"): `motion-reduce:transition-none` pada panahnya (PF29). Arah panah tetap berganti saat dibuka.
- `panel-one-filled-button.spec.ts`: tiga pengecualian T13-3 dihapus. Daftar `KNOWN_FINDINGS` menjadi kosong, jadi daftar dan pemeriksaannya dihapus; setiap layar sekarang harus tanpa masalah sama sekali. Sampai Task 16 test itu masih menemukan ketiga transisi ini (`log-2183`; entri yang tidak lagi ditemukan akan menggagalkannya), jadi pemeriksaannya terbukti bekerja.
- Test baru di berkas yang sama: dengan dan tanpa gerak dikurangi, panah berputar ke 180 atau 90 derajat, dan transisinya hanya ada tanpa permintaan itu.
- **Temuan publik, dilaporkan dan tidak diubah:** panah saringan HP `"Cari kamar"` di `components/catalog/room-filter-form.tsx` memakai transisi yang sama dan masih berputar saat gerak dikurangi.

Hasil: `panel-one-filled-button.spec.ts` 25/25 (`log-2184`); tsc dan lint EXIT 0 (`log-2185`); `test:all` unit 123/2022, emulator 49/848 (`log-2186`); e2e penuh 560/560 (`log-2187`). Tanpa kegagalan.

## Task 18 — T13-4: teks tombol Garis saat disorot (12 Desember 2026)

- Varian `outline` di `ui/button-class.ts`: teks saat disorot `primary-strong` (5,81:1 di atas `primary-soft`, sebelumnya `primary` 4,48:1). Tepi dan tampilan tanpa sorotan tidak berubah (PF30).
- Kelas Garis yang ditulis tangan ikut: "Tampilkan kamar nonaktif" dan "Pilih foto" (keadaan nonaktifnya tetap abu).

Satu-satunya perubahan halaman publik di Task 15–21 yang mengubah warna (izin pemilik repo, K20):

| Berkas publik | Perubahan |
| --- | --- |
| `components/catalog/chat-widget.tsx` | peluncur chat tertutup: `hover:text-primary-strong` |
| `components/catalog/room-filter-form.tsx` | "Cari kamar" mulai 1024 px (biru berisi): `lg:hover:text-surface`, supaya teksnya tetap putih |
| lewat `publicButtonClass` (berkasnya tidak diubah) | kepala katalog, "Reset"/"Lihat semua", "Buka di Google Maps", "Muat ulang", Biaya & aturan, detail kamar, WhatsApp di jawaban chat |

Test publik yang tersentuh: `tests/chat-widget.test.ts` (string kelas peluncur tertutup ditambah kelas sorotan) dan `tests/public-button.test.ts` (satu test baru; test lama tetap).

Test baru `e2e/outline-hover.spec.ts`, dengan tetikus: setiap tombol Garis yang terlihat, ditemukan dari warnanya dan bukan dari kelasnya, disorot dan diukur di enam halaman panel dan di tiga halaman publik pada 768 dan 1280 px; "Cari kamar" biru tetap berteks putih; "Pilih foto" yang nonaktif tetap abu.

### Selama pengerjaan

- `log-2189`: dua dari tiga test baru gagal karena testnya. Indikator tanpa saringan tidak punya "Reset filter", dan daftar katalog belum tampil saat tombol ditandai, karena dialirkan di balik `Suspense` dan muncul setelah `load`. `log-2190`: satu gagal, karena penantian atas "Tanya chatbot" memilih elemen yang tersembunyi di 1280 px. `log-2191`: 3/3. Diff test: `log-2190b` dan `log-2191b`. Kode tidak berubah.
- Balapan yang sama sangat mungkin menjadi sebab test survei publik yang tidak stabil di Task 15 (kartu "Bagikan katalog" juga dialirkan di balik `Suspense`).
- Percobaan negatif (`log-2192`): tanpa `lg:hover:text-surface` teks "Cari kamar" menjadi `rgb(29, 78, 216)` di atas latar yang sama, dan tanpa `group-enabled:` "Pilih foto" nonaktif ikut biru; kedua test gagal. Berkas dikembalikan dan sama persis dengan salinannya.

Hasil: tsc dan lint EXIT 0 (`log-2193`); `test:all` unit 123/2023, emulator 49/848 (`log-2194`); e2e penuh 563/563 (`log-2195`).

## Task 19 — T13-8: angka tabel Indikator (12 Desember 2026)

- `indicators-view.tsx`: `tabular-nums` di keempat tabel dan di jumlah pemakaian saringan. Semua kolom angka sudah rata kanan sebelumnya; sekarang dijaga test. Gulir di dalam kartu di 360 px tidak berubah.
- **`tabular-nums` belum terlihat hasilnya.** Berkas Poppins yang disajikan `next/font/google` tidak memuat angka berlebar sama. Diukur di browser pada keempat berkas Latin (`log-2196`): misalnya satu berkas memberi "1" 32,0 dan "4" 62,9 (per 100 px huruf), sama persis dengan dan tanpa `tabular-nums`. Jadi digit antarbaris belum sejajar. Huruf tidak diganti; bila ingin benar-benar sejajar, perlu keputusan tentang huruf untuk angka. Harga di halaman publik (`tabular-nums` sejak `public-redesign`) punya keterbatasan yang sama.
- Test baru di `e2e/owner-insights.spec.ts`, di 360 dan 1280 px: setiap kolom sesudah kolom pertama di keempat tabel rata kanan, `tabular-nums` terpasang, tabel berada di dalam kartunya, dan di 360 px tabel keterisian masih bisa digulir di dalam kartu tanpa gulir halaman. Percobaan negatif tidak dijalankan untuk test ini.

Hasil: `owner-insights.spec.ts` 8/8 (`log-2197`); tsc dan lint EXIT 0 (`log-2198`); `test:all` unit 123/2023, emulator 49/848 (`log-2199`); e2e penuh 565/565 (`log-2200`). Tanpa kegagalan.

## Task 20 — T13-9: sentuh di akar (12 Desember 2026)

- `app/globals.css`: warna sorot ketuk (`primary` 15%) di `html` dan `touch-action: manipulation` pada semua kontrol, tanpa `[data-theme="public"]` (PF32). Nilai di halaman publik sama seperti sebelumnya. Di `app/(public)/layout.tsx` hanya komentar yang dibetulkan.
- Test lama yang diganti: `tests/design-tokens.test.ts` "keeps primary at 15% as the public tap highlight" memeriksa selektor publik; sekarang memeriksa kedua aturan di akar dan memastikan masing-masing hanya ada satu.
- Test baru `e2e/touch-controls.spec.ts`: setiap kontrol di halaman masuk, sepuluh halaman panel, dan tiga halaman publik punya kedua nilai itu. Test publik `responsive-public.spec.ts` yang memeriksa peluncur chat lulus tanpa diubah.

Hasil: `touch-controls.spec.ts` 2/2 (`log-2201`); tsc dan lint EXIT 0 (`log-2202`); unit 123/2023 (`log-2203`); e2e penuh 567/567 (`log-2204`).

`log-2203`: satu test emulator gagal, 847 lulus: `tests/emulator/owner-insights.test.ts` "lists the latest 50 answers, newest first" mengharapkan "Jawaban 51" dan menerima "Jawaban 50". Daftarnya diurutkan menurut `createdAt`; dugaannya dua jawaban tercatat di milidetik yang sama. Test dan modulnya tidak disentuh Task 20 (perubahannya hanya CSS). Test emulator diulang penuh tanpa perubahan test: 848/848 (`log-2206`; saat itu kode Task 21 sudah ada di folder kerja).

## Task 21 — T13-10, kode kamar, dan penutup K20 (12 Desember 2026)

- Komponen baru `components/ui/room-code.tsx` (`RoomCode`, `TextWithRoomCode`; PF33) dipakai di semua tempat panel menampilkan kode kamar. Teks halaman tidak berubah, hanya dibungkus elemen.
- "Paling banyak ditanyakan" di beranda: satu kolom kode selebar kode terpanjang, batang mengisi sisanya.
- Kotak status beranda di bawah 640 px: jarak samping 8 px dan label 12/16 px.
- Daftar kamar mulai 1200 px: kode di atas 9 karakter melebar ke atas kolom harga.
- **Temuan baru yang ikut diperbaiki:** di beranda mulai 1280 px, tabel kartu "Kamar" lebih lebar dari kartunya. Dengan aturan lama (kode boleh terpecah) lebarnya 550 sampai 558 px di ruang 484 px, jadi kolom tombol pensil keluar dari kartu dan sebagian tertutup kartu di sebelahnya (`log-2211`). Kode satu baris menambah lebarnya menjadi 572 px untuk `CONTOH-01`. Mulai 1280 px waktunya sekarang di bawah pil status dan jarak sel 8 px.

Test baru:

- `e2e/room-code-one-line.spec.ts`, 9 test: kode 9, 10, dan 20 karakter di setiap halaman panel pada 360, 768, 1024, 1200, dan 1280 px (satu baris, tidak keluar dari kartu, dan tidak ada isi lain yang terdorong keluar); notifikasi status dan pesan Tambah kamar pada 360 dan 1280 px; tabel kartu "Kamar" tanpa gulir dengan kode sampai 12 karakter; jarak label kotak status.
- `tests/room-code.test.ts`, 3 test.

Test lama yang diubah setelah gagal (`log-2205`, diff di `log-2205b-test-diff.txt`). Ketiganya mencari teks di HTML mentah, dan kode sekarang berada di elemennya sendiri; pembandingnya menjadi teks tanpa tag, isinya sama:

- `tests/owner-insights.test.ts` "shows answers as escaped plain text with labels and sources";
- `tests/room-completeness.test.ts` "links every incomplete room to its edit page with its reasons as text, in the details of item (3)";
- `tests/room-completeness.test.ts` "shows item (1) with the code, the date, and a link".

Riwayat test baru (diff di `log-2212b-test-diff.txt`):

- `log-2207`: 5 gagal, 3 lulus. Empat gagal karena test menghitung dialog "Nonaktifkan" sebagai isi kartu tempat ia ditulis, padahal dialog tampil di atas halaman. Satu gagal karena test mengukur sebelum isi yang dialirkan tampil. Keduanya kesalahan test.
- Gambar yang dilihat dengan mata memperlihatkan tabel kartu "Kamar" keluar dari kartunya, yang tidak tertangkap test. Test ditambah pemeriksaan isi kartu dan satu test lebar tabel.
- `log-2209`: 1 gagal (data contoh test tidak sah). `log-2210`: 1 gagal, tabel 598 px; kodenya diperbaiki. `log-2212`: `room-code-one-line.spec.ts` dan `dashboard.spec.ts` 30/30.
- Gerbang: tsc dan lint EXIT 0 (`log-2218`); unit 124/2028 dan emulator 49/848 (`log-2219`); e2e penuh 575 lulus, 1 gagal (`log-2220`): `room-list-status.spec.ts` "Urungkan gives back the status and a date that has not passed (R11.6)". Penyebabnya bug lama dari Task 9, bukan Task 21; lihat bagian "Sesudah Task 21" di bawah.
- Percobaan negatif (`log-2213`): tanpa `whitespace-nowrap`, dengan kotak status lama, dan dengan kolom waktu di 1280 px, 8 dari 9 test gagal. Yang tetap lulus adalah pesan di 1280 px, karena di sana kalimatnya memang muat satu baris. Tiga berkas dikembalikan dari salinan dan sama persis (`cmp`).

Tangkapan panduan: keenamnya diambil ulang (`log-2212`). Hanya `docs/panduan/02-ringkasan.png` yang diganti. Gambar 03 dan 04 hanya berbeda jam pembaruan, dan 01, 05, dan 06 identik.

Halaman publik (R17):

- Enam tangkapan, toleransi 0, hanya baris periode yang ditutup, terhadap keadaan sebelum Task 15: 0 piksel berbeda di keenamnya (`log-2214`, `log-2215`).
- Terhadap dasar `log-2056`: selisihnya sama dengan yang dicatat di Task 14, yaitu 1.319 piksel keterangan QR (K17) di beranda dan halaman kamar, ditambah 2 piksel ikon "Tanya chatbot" di beranda 360 px; `/biaya-dan-aturan` 0 (`log-2217`).
- `git diff abd8800 --stat` untuk jalur publik (`components/catalog`, `app/(public)`, `app/layout.tsx`, `lib/fonts`, `next.config.ts`, `package.json`, `package-lock.json`): `app/(public)/layout.tsx` (komentar, Task 20), `chat-widget.tsx`, dan `room-filter-form.tsx` (Task 18).

## Sesudah Task 21 — "Urungkan" yang cepat menampilkan status lama (PF34, 13 Desember 2026)

Ditemukan oleh e2e penuh Task 21 (`log-2220`), di luar daftar K20, dan diperbaiki di commit terpisah.

- Gejala: setelah "Urungkan", notifikasi berkata "dikembalikan ke Terisi", tetapi segmen tetap "Tersedia" sampai halaman dimuat ulang. Data di Firestore benar.
- Seberapa sering: test R11.6 diulang 40 kali, 7 gagal (`log-2222`); dengan `use-room-status-save.ts` dan `status-toast.tsx` dari commit Task 20, 3 dari 40 gagal (`log-2223`). Jadi bug ini sudah ada sejak Task 9.
- Sebab: pilihan di layar hanya dibuang saat status dari server berubah. Bila "Urungkan" mendahului muat ulang pertama, statusnya tidak pernah berubah.
- Perbaikan: satu baris di `use-room-status-save.ts`.
- Test baru di `e2e/room-list-status.spec.ts`, "Urungkan before the page has refreshed shows the earlier status again (R11.6)", menahan muat ulang sampai "Urungkan" selesai. Tanpa perbaikan gagal (`log-2224`). Dengan perbaikan, kedua test R11.6 diulang 40 kali: 80/80, dan berkasnya 11/11 (`log-2225`). Tidak ada test lama yang diubah.
- Gerbang, dengan kode Task 21 dan perbaikan ini: tsc dan lint EXIT 0 (`log-2226`); unit 124/2028 dan emulator 49/848 (`log-2227`); e2e penuh 577/577 (`log-2228`).

## Temuan 3 — Ketukan cepat pada simpan status (PF35, 13 Desember 2026)

Asumsi `PF35` ditulis di `.kiro/specs/panel-figma-v4/design.md` sebelum kode diubah.

### Hasil sebelum perbaikan (terhadap `a870336`)

- Test unit baru `web/tests/use-room-status-save.test.ts` (6 test dengan aksi palsu `setRoomStatusAction` yang janjinya diselesaikan berurutan): **6/6 gagal** (`log-2231`).
- Test e2e baru di `web/e2e/room-edit-v4.spec.ts` ("rapid taps: Status masih benar after a change, then a second change and Urungkan, keep the latest status and drop the old date (PF35)"):
  - run tanpa menahan `router.refresh()` 40 kali: 40/40 lulus (`log-2232`), karena di localhost muat ulang selesai sebelum polling tombol;
  - run dengan menahan permintaan RSC `GET /pengelola/kamar/CONTOH-03` sampai rangkaian ketukan selesai (seperti `PF34`), diulang 40 kali: **40/40 gagal** (`log-2233`; `"Status masih benar"` menimpa status `"available"` kembali menjadi `"occupied"` beserta tanggal lama).

### Yang berubah

- `web/components/rooms/use-room-status-save.ts`: melacak `{ status, availableFrom }` terakhir tersimpan (`saved` + `savedRef`) dan prop yang diharapkan (`expected`), mengabaikan prop `router.refresh()` yang tertinggal sambil tetap menyinkronkan pembaruan dari luar ("Simpan tanggal" dan "Aktifkan kembali"), serta mengunci `select`, `confirm`, dan `undo` secara sinkron dengan `busyRef`.
- `web/components/panel/status-notice.tsx`: menambah `runningUndo` ref di `StatusNoticeProvider` dan mengizinkan `UndoRun` mengembalikan `null` saat baris sedang sibuk menyimpan.
- `.kiro/specs/panel-figma-v4/design.md`: asumsi `PF35`.
- Test baru: `web/tests/use-room-status-save.test.ts` (6 test; satu baris komentar `eslint-disable-next-line react-hooks/rules-of-hooks` ditambahkan di runner uji setelah `log-2235`), dan 1 test baru di `web/e2e/room-edit-v4.spec.ts`. Tidak ada test lama yang diubah.

### Hasil sesudah perbaikan

- Test unit `use-room-status-save.test.ts` (+ `undo-status` & `room-edit-status`): **6/6 lulus** (22/22, `log-2234`).
- Test e2e ketukan cepat `PF35` diulang 40 kali: **40/40 lulus** (`log-2237`).
- Gerbang penuh: `tsc` dan `lint` EXIT 0 (`log-2236`); `npm run test:all` unit 125/2034 dan emulator 49/848, 0 crash `0xC0000409` (`log-2238`); `npm run test:e2e` penuh **578/578 lulus** (`log-2239`).

## Temuan 2 — Panah saringan HP publik saat gerak dikurangi (13 Desember 2026)

Perubahan publik yang diizinkan pemilik repo (melengkapi Task 17 untuk temuan publik yang dilaporkan di sana).

### Yang berubah

- `web/components/catalog/room-filter-form.tsx` baris 75: menambahkan `motion-reduce:transition-none` pada `<ChevronDownIcon>` di `<summary data-testid="mobile-filter-toggle">`.
- Test baru: 1 test unit di `web/tests/room-filter-view.test.ts` (panah memuat `group-open:rotate-180` dan `motion-reduce:transition-none`) dan 1 test e2e di `web/e2e/room-filter.spec.ts` (di `360x800`, pada `no-preference` dan `reduce`, transisi hanya aktif tanpa permintaan gerak dikurangi dan panah tetap berbalik antara `180deg` dan `none`). Tidak ada test lama yang diubah.

### Hasil dan tangkapan publik

- Gerbang penuh: `tsc` dan `lint` EXIT 0 (`log-2241`); `npm run test:all` unit 125/2035 dan emulator 49/848, 0 crash `0xC0000409` (`log-2242`); `npm run test:e2e` penuh **579/579 lulus** (`log-2243`).
- Enam tangkapan publik (`log-2244`), toleransi warna 0, hanya baris periode `[data-testid="most-asked-source"]` yang ditutup:
  - terhadap dasar `log-2056` (`log-2245`): 1.321 piksel (`beranda-360x800`: 1.319 keterangan QR K17 + 2 piksel tepi ikon "Tanya chatbot"), 1.319 (`kamar-contoh-01-360x800`, `beranda-1280x800`, `kamar-contoh-01-1280x800`: keterangan QR K17), dan 0 (`biaya-dan-aturan` 360 dan 1280 px) — identik dengan Task 14 & Task 21;
  - terhadap tangkapan ketat Task 21 (`pf-strict-fix7`, `log-2246`): **0 piksel berbeda di keenam tangkapan**.
