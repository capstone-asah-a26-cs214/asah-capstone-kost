# Catatan uji — panel-figma-v4

Spec: `.kiro/specs/panel-figma-v4/` (disetujui pemilik repo 11 Desember 2026, commit `c861999`). Log uji ada di `F:\kost-scratch\` (di luar repo).

Semua data contoh di test dan tangkapan memakai `CONTOH-0x`, `Rp[HARGA]` (atau angka sintetis), dan `[ALAMAT KOST]`.

## Tangkapan publik sebelum dan sesudah (R17)

Untuk membuktikan halaman publik tidak berubah saat token akar (Task 1) dan huruf (Task 2) berubah, tangkapan layar penuh diambil dengan Playwright di luar repo:

- konfigurasi dan spec: `F:\kost-scratch\pf-public.shots.config.ts` dan `F:\kost-scratch\pf-public.shots.spec.ts` (tidak di-commit);
- data: tiga kamar contoh `CONTOH-01` (tersedia), `CONTOH-02` (terisi), `CONTOH-03` (belum terkonfirmasi) dengan harga sintetis dan waktu tetap, ditambah satu entri FAQ contoh;
- halaman: `/`, `/kamar/CONTOH-01`, `/biaya-dan-aturan`, masing-masing di 360 × 800 dan 1280 × 800, `fullPage`, animasi mati;
- pembanding: `toHaveScreenshot({ maxDiffPixels: 0 })`, jadi lulus berarti tidak ada satu piksel pun yang berbeda.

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
