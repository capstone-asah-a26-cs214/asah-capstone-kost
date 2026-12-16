# Catatan uji — public-figma-v4

Spec `.kiro/specs/public-figma-v4/` (disetujui pemilik repo 10 Desember 2026; Q1–Q13 memakai usulan bawaan). Setiap task `web` dicentang hanya setelah `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` lulus. Log ada di `F:\kost-scratch\` (di luar repo). Data uji hanya data buatan (`E2E-*`, `CONTOH-0x`); tidak ada alamat, nomor, harga, atau kode kamar asli.

## Task 1 — Token v4, aturan tautan, dan fokus

Tanggal: 10 Desember 2026.

Berkas yang berubah:

- `docs/tampilan.md`:
  - "Token warna": enam token bersama baru `primary`, `primary-strong`, `primary-soft`, `navy`, `photo`, `photo-ink`;
  - "Token timpaan halaman publik": nilai v4;
  - "Pasangan warna halaman publik": dihitung ulang dan ditambah pasangan v4;
  - "Arah" (warna, tombol isi, tautan, fokus) dan "Status" (pil publik v4).
- `docs/keputusan.md`: persetujuan spec dan jawaban Q1–Q13.
- `.kiro/specs/public-figma-v4/*.md`: status disetujui, Task 1 dicentang.
- `docs/STATUS.md`: baris spec dan langkah berikutnya.
- `web/app/globals.css`: enam token baru; penanda fokus putih kini juga di dalam `.on-primary` dan `.on-navy`.
- `web/lib/public-theme.ts`: nilai v4 untuk `page`, `card-line`, `control-line`, `ink`, `ink-2`, `ink-3`, `accent`, `accent-hover`, `available-*`, `occupied-soft-*`, `unconfirmed-*`.
- `web/tests/design-tokens.test.ts`, `web/tests/public-link-style.test.ts`, `web/e2e/chatbot-widget.spec.ts`.

Kontras dihitung dengan skrip Node baca-saja di scratchpad, memakai rumus yang sama dengan `design-tokens.test.ts`. Test memastikan setiap angka di tabel sama dengan hitungannya.

Test lama yang diganti dan padanannya:

| Test lama | Padanan |
| --- | --- |
| `design-tokens.test.ts` "set the Arah 2 palette of the owner's choice (public-redesign K1, K6)" | "set the v4 Biru palette of the owner's choice (public-figma-v4 R1.1)" |
| `design-tokens.test.ts` "make 'Belum terkonfirmasi' grey on the public pages, not yellow (public-redesign R3.1, R3.4)" | "give the v4 status colours …" (krem bergaris putus oranye, tidak pernah sama dengan warna tersedia, panel tetap nilai bersama) |
| `chatbot-widget.spec.ts` warna tautan WhatsApp `option` ditulis tetap `rgb(19, 36, 59)` (tinta Arah 2) | warna dibaca dari `PUBLIC_THEME_OVERRIDES.ink`; makna test (tautan tinta bergaris bawah, tinggi minimal 44 px) tetap |

Test baru:

- `design-tokens.test.ts`:
  - "include the v4 pairs of public-figma-v4 design.md 3";
  - "never list blue text on light blue, which is only 4.48:1 (R3.2)";
  - "shared v4 tokens …": nilai Figma; tidak ditimpa dan tidak dipakai berkas panel; aturan fokus putih di `.on-primary` dan `.on-navy` (R3.6).
- `public-link-style.test.ts`:
  - "never put blue `text-primary` on the light blue `bg-primary-soft` (R3.8)";
  - satu test bahwa pemeriksaan itu memang menangkap pelanggaran.

Hasil:

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| `npx tsc --noEmit` | 0 galat | `log-1858-v4-task1-tsc-lint.txt` |
| `npm run lint` | 0 galat | `log-1858-v4-task1-tsc-lint.txt` |
| `npm run test:all` | unit 102 berkas / 1722 test lulus; emulator 49 / 848 lulus | `log-1859-v4-task1-test-all.txt` |
| `npm run test:e2e` | 388 lulus, 0 gagal | `log-1860-v4-task1-e2e.txt` |

Catatan:

- Komponen publik belum dirombak. Papan `sign`, jalur `route-*`, dan tombol lama masih tampil, kini dengan tinta, latar, kuning, dan warna status v4.
- Test e2e yang membaca warna dari `PUBLIC_THEME_OVERRIDES` tetap lulus tanpa perubahan.

## Task 2 — Huruf Poppins di halaman publik

Tanggal: 10 Desember 2026.

Pemeriksaan lisensi dilakukan sebelum mengubah kode. Unduhan baca-saja dari `raw.githubusercontent.com/google/fonts/main/ofl/poppins/` disimpan di `log-1861-poppins-METADATA.pb` dan `log-1861-poppins-OFL.txt`. Hasilnya:

- `license: "OFL"`, `name: "Poppins"`;
- `OFL.txt`: "Copyright 2020 The Poppins Project Authors", "SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007".

Lisensi OFL membolehkan penyajian web, jadi pekerjaan dilanjutkan.

Berkas yang berubah:

- `web/lib/fonts/public-font.ts`: Poppins 400/500/600/700, `latin`, `swap`, `--font-poppins`.
- `web/app/globals.css`: `--font-public` membaca `--font-poppins`.
- Komentar saja: `web/app/(public)/layout.tsx`, `web/app/layout.tsx`, `web/lib/fonts/panel-font.ts`. Dua baris komentar satu-baris diganti mekanis dengan `sed -i`; `git diff` sudah diperiksa.
- `web/e2e/fonts.spec.ts`.
- `docs/tampilan.md` "Huruf": Poppins dan lisensinya; aturan "`font-semibold` diganti `font-bold`" dicabut.
- `docs/keputusan.md`: baris Poppins menggantikan K5 `public-redesign`.
- `.kiro/specs/public-figma-v4/design.md` 4.1: FV9 direvisi, keempat berat di-*preload*.
- `.kiro/specs/public-figma-v4/tasks.md` dan `docs/STATUS.md`.

Komponen publik tidak diubah. Kelas `font-bold` yang ada sekarang dirender dengan Poppins 700.

Test lama yang diganti dan padanannya:

| Test lama | Padanan |
| --- | --- |
| `fonts.spec.ts` "Atkinson Hyperlegible on the public pages …": 3 test (`/`, `/kamar/E2E-HURUF`, `/biaya-dan-aturan`), keluarga "Atkinson Hyperlegible" | "Poppins on the public pages, served by kost-web (public-figma-v4 R1.2–R1.6)": 3 test yang sama dengan keluarga "Poppins" (hanya berkas Poppins dari `/_next/static/media`, tanpa Google, tanpa Plus Jakarta) |

Test baru: `fonts.spec.ts` "/ declares Poppins in exactly the weights 400, 500, 600, and 700" (R1.2). Kedua test panel tetap; padanannya kini memastikan halaman pengelola tidak memuat berkas Poppins.

Hasil:

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| `npx tsc --noEmit` | 0 galat | `log-1862-v4-task2-tsc-lint.txt` |
| `npm run lint` | 0 galat | `log-1862-v4-task2-tsc-lint.txt` |
| `npm run test:all` | unit 102 / 1722 lulus; emulator 49 / 848 lulus | `log-1863-v4-task2-test-all.txt` |
| `npm run test:e2e` | 389 lulus, 0 gagal (termasuk 6 test `fonts.spec.ts`) | `log-1864-v4-task2-e2e.txt` |

## Task 3 — Varian tombol, pil status v4, dan ikon baru

Tanggal: 10 Desember 2026.

Berkas yang berubah:

- `web/components/catalog/public-button.ts` (baru). Fungsi `publicButtonClass({ variant, size, onPrimary })` menghasilkan empat varian (`primary` Biru, `accent` Kuning, `outline` Garis, `soft` Lembut) dan dua ukuran (`lg` 48 px, `md` 44 px). Belum dipakai komponen; dipakai mulai Task 4.
- `web/lib/public-theme.ts`: timpaan baru `occupied-bg` #E2E8F0 dan `occupied-ink` #334155, sehingga pil "Terisi" publik berwarna abu kebiruan muda sesuai Figma `v4/Status`. Panel tetap memakai pil gelap.
- `web/app/globals.css`: aturan `[data-theme="public"] span[data-status]` di luar layer untuk ukuran pil:
  - teks gaya Mikro 11/16, berat 500, jarak huruf 0,2 px;
  - padding 4/10/4/8 px.

  `web/components/ui/status-pill.tsx` tidak diubah (R1.7).
- `web/components/ui/icons.tsx`: ikon baru `send`, `image`, `grid`, `user`, `plus`, `arrow-left`. Ikon lama tidak berubah.
- `docs/tampilan.md`:
  - token timpaan dan pasangan `occupied-ink`/`occupied-bg` (8,40);
  - "Bentuk": varian tombol v4;
  - "Ikon": daftar ikon baru;
  - "Status": pil publik v4 beserta hitungan kontras di atas papan.
- Test: `web/tests/public-button.test.ts` (baru), `web/tests/design-tokens.test.ts`, dan `web/e2e/public-figma-v4.spec.ts` (baru).
- `.kiro/specs/public-figma-v4/tasks.md` dan `docs/STATUS.md`.

Test lama yang diganti: tidak ada. `status-pill.test.ts` tetap lulus tanpa perubahan, yang menjadi bukti kelas `StatusPill` dan pil panel tidak berubah. Test `design-tokens.test.ts` "give the v4 status colours …" diperluas dengan `occupied-*`, dan pasangan `occupied-ink`/`occupied-bg` ditambahkan ke daftar pasangan v4 wajib.

Test baru:

- `public-button.test.ts`, 14 test:
  - tinggi minimal 44 px per varian dan ukuran;
  - warna per varian;
  - Lembut tidak pernah `text-primary`;
  - Kuning bertepi tinta, kecuali di atas biru;
  - aksen tidak pernah menjadi warna teks atau garis;
  - hanya Biru dan Kuning yang tergolong tombol isi.
- `design-tokens.test.ts`: aturan pil publik memuat nilai Mikro dan berada di luar `@layer base`.
- `public-figma-v4.spec.ts`:
  - pil di kartu katalog untuk tiga status: 11 px, berat 500, padding Figma, warna v4, garis putus oranye untuk belum terkonfirmasi;
  - pil di panel `/pengelola/kamar` tetap 13 px, berat 600, gelap #3E4747 dengan teks putih.

Kegagalan di run e2e pertama (`log-1867-v4-task3-e2e.txt`): 1 gagal, 390 lulus. Test yang gagal adalah `public-figma-v4.spec.ts:51` "the catalogue pills take the Mikro type …", dengan pesan `Expected: "11px" Received: "13px"`.

- Penyebab: daftar kamar di `/` dialirkan (streaming). Sebelum React memindahkannya ke tempatnya, isinya berada di wadah tersembunyi di akhir `<body>`, di luar pembungkus `data-theme="public"`. Test membaca gaya pada saat itu.
- Aturan CSS-nya sudah benar; pemeriksaan berkas CSS hasil build menemukan aturan itu di luar layer.
- Perbaikan: test menunggu pil terlihat sebelum membaca gaya.
- Spec itu saja dijalankan ulang lewat `firebase emulators:exec` lokal (proyek demo): 2/2 lulus (`log-1868-v4-task3-e2e-pill-only.txt`). Sesudah itu gerbang penuh dijalankan ulang.

Hasil:

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| `npx tsc --noEmit`, `npm run lint` | 0 galat (sebelum dan sesudah perbaikan test) | `log-1865-v4-task3-tsc-lint.txt`, `log-1869-v4-task3-tsc-lint-2.txt` |
| `npm run test:all` | unit 103 / 1739 lulus; emulator 49 / 848 lulus | `log-1866-v4-task3-test-all.txt` |
| `npm run test:e2e` run 1 | 390 lulus, 1 gagal (test baru, lihat di atas) | `log-1867-v4-task3-e2e.txt` |
| `npm run test:e2e` run 2 (setelah perbaikan test) | 391 lulus, 0 gagal | `log-1870-v4-task3-e2e-2.txt` |

Perbaikan hanya menyentuh berkas e2e, sehingga `test:all` (Vitest) tidak perlu dijalankan ulang.

## Perbaikan sesudah Task 3 — pil status publik 12 px

Tanggal: 10 Desember 2026. Keputusan pemilik repo: pil status publik naik dari 11 px ke 12 px (tinggi baris 16 px, berat 500, padding tetap), supaya sesuai aturan keterangan 12–13 px di `docs/tampilan.md`. Ini menyimpang dari gaya "Mikro" Figma `v4/Status`.

Berkas yang berubah, berurutan:

- `.kiro/specs/public-figma-v4/design.md` 4.1: baris baru "Pil status" 12/16 di tabel gaya; "Mikro" tetap 11/16 untuk lencana dan keterangan kecil. Tabel gaya ada di bagian 4.1, bukan 4.2.
- `web/app/globals.css`: aturan `[data-theme="public"] span[data-status]` memakai `font-size: 12px`.
- `docs/tampilan.md` "Status": paragraf ukuran pil.
- `web/e2e/public-figma-v4.spec.ts`: test pil katalog mengharapkan 12 px.
- `web/tests/design-tokens.test.ts`: test aturan pil publik mengharapkan `font-size: 12px`.
- `docs/keputusan.md`: baris "Pil status publik 12 px".

Test lama yang diganti, beserta padanannya:

| Test lama | Padanan |
| --- | --- |
| `public-figma-v4.spec.ts` "the catalogue pills take the Mikro type …" (11 px) | "the catalogue pills take the 12/16 pill type …" (12 px; sisa isi sama) |
| `design-tokens.test.ts` "give the public status pill the Figma Mikro type …" (11 px) | "give the public status pill the 12/16 type …" (12 px; sisa isi sama) |

Hasil:

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-1872-v4-fix-pill-tsc-lint.txt` |
| `npm run test:all` | unit 103 / 1739 lulus; emulator 49 / 848 lulus | `log-1873-v4-fix-pill-test-all.txt` |
| `npm run test:e2e` | 391 lulus, 0 gagal | `log-1874-v4-fix-pill-e2e.txt` |

## Task 4 — Kepala HP dan navigasi desktop

Tanggal: 10 Desember 2026. Requirement R4.1–R4.5.

Berkas yang berubah:

- `web/components/catalog/catalog-header.tsx`:
  - kepala putih dengan garis bawah 1 px `card-line`;
  - kotak rumah `primary` 40 px, nama kost 15/22 berat 600, dan baris penanda peta + `KOST_CITY` 12/16 `ink-3`. Ukuran 12 px adalah **[asumsi]**, mengikuti aturan keterangan 12–13 px, bukan Mikro 11 px Figma;
  - HP: tombol ikon chatbot bulat 44 px `header-chatbot-icon`, tanpa tautan WhatsApp;
  - mulai 768 px: tombol Garis Sedang "Tanya chatbot" (`header-chatbot-button`) dan "Tanya pengelola" (`header-whatsapp-link`);
  - mulai 1024 px: navigasi "Navigasi utama" berisi Beranda, Kamar, Lokasi, dan Biaya & aturan;
  - tanpa nomor WA tidak ada tombol pengelola; `header-whatsapp-fallback` dihapus (R4.4).
- `web/components/catalog/open-chat-button.tsx`: varian `icon` (ikon saja, `aria-label`). Tetap `null` saat SSR dan tanpa JS, dan klik tetap lewat antrean `requestChatOpen`.
- `web/app/globals.css`: token `--shadow-card` (Figma "bayangan kartu HP", `design.md` 2.2).
- `.kiro/specs/public-figma-v4/design.md` 6.2 (catatan pelaksanaan kepala) dan `docs/tampilan.md` (paragraf kepala v4).
- Test: `web/e2e/catalog.spec.ts`, `web/e2e/responsive-public.spec.ts`, `web/e2e/public-refresh.spec.ts`, dan `web/e2e/public-figma-v4.spec.ts`.

Test lama yang diganti, beserta padanannya:

| Test lama | Padanan |
| --- | --- |
| `catalog.spec.ts` "keeps Chat on phone and Chat pengelola without anchor nav on desktop" | "phone header has the chatbot icon button only; desktop header has the anchor nav and Tanya pengelola": HP tombol ikon 44 × 44 berlabel "Tanya chatbot", tautan WA dan navigasi tersembunyi; 1280 px navigasi empat tautan dengan href dan tinggi 44 px, "Tanya pengelola" `wa.me` 44 px |
| `catalog.spec.ts` "shows the note instead of the link …", bagian `header-whatsapp-fallback` ke `#tanya-pengelola` | test yang sama: catatan tetap di blok tanya, 0 `wa.me`, dan di 1280 px kepala tanpa "Tanya pengelola" dan tanpa fallback |
| `responsive-public.spec.ts` "… match layout rules …", bagian desktop `header nav` berjumlah 0 | bagian yang sama: tautan `header nav` adalah Beranda, Kamar, Lokasi, Biaya & aturan |
| `public-refresh.spec.ts` "the board is navy, the header has a navy rule …", bagian garis kepala 4 px `sign` | "… the header has a thin card-line rule and a blue logo box …": garis 1 px `card-line` dan kotak logo `primary`; bagian papan tetap (diganti di Task 5) |
| `public-refresh.spec.ts` "the header logo and header buttons are not accent …", bagian `header-whatsapp-link` terlihat di 360 px | bagian yang sama: `header-chatbot-icon` terlihat dan `header-whatsapp-link` tersembunyi di 360 px; 0 latar aksen di kepala tetap |

Test baru di `public-figma-v4.spec.ts`:

- HP: tombol ikon chatbot 44 × 44, bulat dan putih, membuka `chat-widget-panel`; tautan WA dan tombol teks chatbot tersembunyi.
- 1280 px:
  - navigasi empat tautan, dengan "Beranda" `aria-current="page"`;
  - kedua tombol Garis berlatar putih dengan garis dan teks `primary`;
  - Tab pertama memfokuskan `skip-link` (R4.5);
  - di `/kamar/E2E-V4-A` jangkarnya `/#kamar` dan `/#lokasi`.

Tetap lulus tanpa diubah:

- `responsive-public.spec.ts`: antrean klik di 1280 px (`header-chatbot-button`), chatbot tanpa JS dan tanpa ML, tautan lewati, dan fokus yang tidak tertutup kepala;
- `chatbot-widget.spec.ts` (widget tidak dirender tanpa `ML_BASE_URL`);
- `site-icon.test.ts` (`HomeIcon` di kepala).

Hasil:

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-1875-v4-task4-tsc-lint.txt` |
| `npm run test:all` | unit 103 / 1739 lulus; emulator 49 / 848 lulus | `log-1876-v4-task4-test-all.txt` |
| `npm run test:e2e` | 393 lulus, 0 gagal (2 test baru) | `log-1877-v4-task4-e2e.txt` |

## Task 5 — Banner Beranda dan "Mulai dari"

Tanggal: 10 Desember 2026. Requirement R5.1–R5.6 dan R6.1–R6.6, dengan jawaban Q1 usulan bawaan.

Berkas yang berubah:

- `web/lib/catalog.ts`: fungsi murni baru `startingMonthlyPrice(rooms)`.
  - Kamar yang dihitung: berstatus tersedia (`shownStatus`), tanpa `isDataSimulated` dan tanpa `isStatusSimulated`, dengan `monthlyPrice` berupa angka berhingga di atas 0.
  - Hasilnya harga terendah, atau `null`. Tanpa bacaan baru dan tanpa nilai cadangan.
- `web/app/(public)/page.tsx`: `startingPrice={startingMonthlyPrice(rooms)}` dari `readCatalogRooms()` yang sudah ada. Prop `whatsappUrl` hero dihapus.
- `web/components/catalog/catalog-hero.tsx`: banner biru. Isinya:
  - pil kuning "N kamar tersedia";
  - H1 dari profil dan paragraf;
  - mulai 768 px, kartu "Mulai dari" dan kartu "Listrik termasuk";
  - lingkaran hiasan `aria-hidden`.

  Yang dihapus: papan `sign`, butir AC dan rumah, tombol aksen, dan "Tanya pengelola" di tepi papan.
- `web/components/catalog/public-button.ts`: `ACCENT_ON_PRIMARY_PILL`, pil kuning tanpa tepi khusus di atas biru.
- `web/lib/catalog-hero-text.ts`: `HERO_CTA_*` dihapus; `STARTING_PRICE_LABEL` dan `STARTING_PRICE_UNIT` ditambahkan.
- `web/components/catalog/public-faq-link.tsx`: komentar saja.
- `.kiro/specs/public-figma-v4/design.md` 6.2: catatan pelaksanaan, ditulis sebelum kode. **[asumsi]**:
  - kartu harga dan listrik mulai 768 px;
  - fakta listrik tetap tampil sebagai baris di HP sampai Task 8;
  - tautan FAQ tetap di banner sampai Task 8;
  - kartu "Cari kamar" yang menumpang di tepi banner ditunda ke Task 7.
- `docs/tampilan.md`: banner v4.
- Test:
  - unit: `web/tests/catalog.test.ts`, `web/tests/catalog-hero.test.ts`, `web/tests/public-button.test.ts`, `web/tests/public-link-style.test.ts`;
  - e2e: `web/e2e/public-refresh.spec.ts`, `web/e2e/responsive-public.spec.ts`, `web/e2e/public-figma-v4.spec.ts`.

Test lama yang diganti, beserta padanannya:

| Test lama | Padanan |
| --- | --- |
| `catalog-hero.test.ts` "shows the gendered title once and all four facts …" | "… the count of available rooms only, the starting price, and one link …": dua tersedia dihitung, belum terkonfirmasi dan terisi tidak; `Rp123.456` + `/bln`; satu tautan biaya; tanpa butir AC dan rumah |
| `catalog-hero.test.ts` "gives the general title and no electricity fact …" | nama sama: ditambah pil dan harga tetap ada |
| `catalog-hero.test.ts` "shows no room fact and 'Lihat semua kamar' …" | "shows no pill and no price when the rooms could not be read" |
| `catalog-hero.test.ts` "keeps the electricity fact alone when no room is available" | "… without pill or price …" |
| `catalog-hero.test.ts` "is a navy sign board with pictograms, one accent button …" | "is a blue banner with a yellow pill, decorative shapes hidden …, and no button" |
| `catalog-hero.test.ts` "keeps the FAQ link white on the board …" | "… on the banner …" (isi sama) |
| `catalog-hero.test.ts` "uses the ask-manager anchor when no WhatsApp number is set" | "never links to WhatsApp" (tombol WA hero pindah ke kepala) |
| `public-refresh.spec.ts` "title, facts, and one primary button above the fold" (×4) | "count pill, title, and electricity fact above the fold, no button" (×4) |
| `public-refresh.spec.ts` "the primary button reads 'Lihat semua kamar' …" | "without an available room the banner has no count pill and no starting price" |
| `public-refresh.spec.ts` "the available fact keeps text, a check icon, and a green …" | "the count pill is yellow with ink text and a check icon on the blue banner" |
| `public-refresh.spec.ts` "the response for / carries … the facts before any streamed part" | test yang sama dengan penanda pil, listrik, dan harga; tanpa `hero-available-cta` |
| `public-refresh.spec.ts` "with JavaScript off … the facts, and the button show" | "… the count pill, the electricity fact, and the starting price show" (1280 px) |
| `public-refresh.spec.ts` "at W px the title and the facts are only as tall as their content" (×5) | test yang sama; lingkaran hiasan yang `absolute` tidak dihitung |
| `public-refresh.spec.ts` "with Firestore out of reach … no facts, and 'Lihat semua kamar'" | "… no count pill, and no starting price" |
| `public-refresh.spec.ts` "the board is navy, …" | "the banner is blue, …": hiasan `aria-hidden` |
| `public-refresh.spec.ts` "no element of the opening moves …" | test yang sama; `hero-chip-available` menggantikan tombol |
| `public-refresh.spec.ts` "at W px the accent button sits half on the board edge …" (×5) | "at W px the banner holds its text and no button, with the price card beside the title from 768 px" (×5) |
| `public-refresh.spec.ts` "the focus of the accent button shows on the board and on the ground" | "the focus of the link on the blue banner is a white 3 px line" |
| `responsive-public.spec.ts` "… match layout rules …", baris `hero-chip-ac` dan `hero-chip-houses` | baris yang sama: keduanya tidak ada; pil "2 kamar tersedia" tetap |
| `responsive-public.spec.ts` "… match layout rules …" ≥ 1024 px, `hero-facts` di kanan judul dan melewati tengah papan | bagian yang sama: kedua kamar tersedia di katalog ini data simulasi dan profil tidak diisi, sehingga tanpa `hero-starting-price` dan tanpa `hero-facts` (Q1); lebar banner tetap. Letak kartu harga di kanan judul diuji dengan kamar nyata di `public-refresh.spec.ts` "at W px the banner holds its text and no button …" |

Test yang diubah setelah gagal: `web/tests/public-link-style.test.ts` "never put white text on the accent fill …". Saat menjalankan unit terkait sebelum gerbang (bukan run gerbang), test ini gagal dengan `expected 2 to be greater than or equal to 3`, karena tombol aksen hero hilang. Batas bawah jumlah isi aksen yang ditemukan pindaian diturunkan dari 3 ke 2. Aturan per isi tidak berubah: teks `ink`, tepi `ink`, tanpa teks putih. Diff tersimpan di `log-1878-v4-task5-public-link-style-diff.txt`:

```diff
-    expect(fills.length).toBeGreaterThanOrEqual(3);
+    // public-figma-v4 Task 5 removed the banner's accent button, so two fills
+    // are left in the components (the yellow banner pill lives in
+    // public-button.ts as ACCENT_ON_PRIMARY_PILL, tested there). The floor
+    // only proves the scan still finds fills.
+    expect(fills.length).toBeGreaterThanOrEqual(2);
```

Run e2e pertama (`log-1881-v4-task5-e2e.txt`): 391 lulus, 3 gagal. Ketiganya `responsive-public.spec.ts:230` "catalogue / and /kamar/CONTOH-01 match layout rules and capture screenshots", di 1024x768, 1280x800, dan 1920x1080. Pesannya `locator.boundingBox: Test timeout of 60000ms exceeded … waiting for getByTestId('hero-facts')`.

- Penyebab: bagian desktop test ini masih memeriksa letak `hero-facts`, padanan yang terlewat saat Task 5 ditulis. Di katalog test ini kedua kamar tersedia adalah data simulasi dan profil kost kosong, sehingga sesuai Q1 tidak ada harga "Mulai dari", tidak ada butir listrik, dan kolom kanan banner tidak dirender. Perilaku komponen benar; test yang belum diganti.
- Perbaikan test: memeriksa bahwa `hero-starting-price` dan `hero-facts` tidak ada, dan lebar banner tetap. Diff penuh berkas ini terhadap commit Task 4 ada di `log-1882-v4-task5-responsive-diff.txt`. Potongan yang diubah setelah gagal:

```diff
-        const titleBox = await page.locator("#catalog-hero-title").boundingBox();
-        const factsBox = await page.getByTestId("hero-facts").boundingBox();
+        await expect(page.getByTestId("hero-starting-price")).toHaveCount(0);
+        await expect(page.getByTestId("hero-facts")).toHaveCount(0);
 ...
-        expect(heroBox && mainBox && titleBox && factsBox && listBox && asideBox).toBeTruthy();
-        if (heroBox && mainBox && titleBox && factsBox && listBox && asideBox) {
+        expect(heroBox && mainBox && listBox && asideBox).toBeTruthy();
+        if (heroBox && mainBox && listBox && asideBox) {
 ...
-          expect(factsBox.x).toBeGreaterThanOrEqual(titleBox.x + titleBox.width);
-          expect(factsBox.x).toBeGreaterThan(heroBox.x + heroBox.width / 2);
```

- Test itu saja dijalankan ulang lewat `firebase emulators:exec` lokal (proyek demo): 5/5 lulus (`log-1883-v4-task5-e2e-responsive-only.txt`). Sesudah itu `tsc`, `lint`, dan e2e penuh dijalankan ulang. `test:all` tidak diulang karena hanya berkas e2e yang berubah.

Test baru:

- `catalog.test.ts`: 5 test `startingMonthlyPrice`, dengan angka sintetis:
  - `null` dan daftar kosong;
  - semua terisi atau belum terkonfirmasi;
  - harga `null`, 0, negatif, NaN, atau tak hingga;
  - simulasi data dan simulasi status;
  - daftar campuran.
- `catalog-hero.test.ts`:
  - harga tidak tampil bila kamar tersedia semuanya simulasi atau tanpa harga;
  - `page.tsx` menghitung harga dari `rooms` yang sudah dibaca.
- `public-button.test.ts`: 2 test `ACCENT_ON_PRIMARY_PILL` (kuning, teks `ink`, tanpa tepi; pil dan bukan tombol).
- `public-figma-v4.spec.ts`: di 1280 px kartu "Mulai dari" menampilkan `Rp234.567/bln`. Kamar simulasi `Rp123.456` dan kamar terisi `Rp100.000` tidak dihitung. Harga berwarna `primary` 20 px. Di 360 px kartu tersembunyi.

Hasil:

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-1879-v4-task5-tsc-lint.txt` |
| `npm run test:all` | unit 103 / 1748 lulus; emulator 49 / 848 lulus | `log-1880-v4-task5-test-all.txt` |
| `npm run test:e2e` run 1 | 391 lulus, 3 gagal (lihat di atas) | `log-1881-v4-task5-e2e.txt` |
| `npx tsc --noEmit`, `npm run lint` (setelah perbaikan test) | 0 galat | `log-1884-v4-task5-tsc-lint-2.txt` |
| `npm run test:e2e` run 2 | 394 lulus, 0 gagal (1 test baru) | `log-1885-v4-task5-e2e-2.txt` |

## Task 6 — Kartu "Cari kamar" dan saringan aktif

Tanggal: 10 Desember 2026. Requirement R7.1–R7.8.

Berkas yang berubah:

- `web/components/catalog/room-filter-form.tsx`:
  - Kartu putih berisi tiga `<select>` asli dengan label terlihat (`ac`, `rumah`, `kmd`), garis `control-line`, dan tinggi minimal 44 px. Kotak centang `tersedia` tetap.
  - Tombol "Cari kamar": Garis di HP, Biru mulai 768 px. "Reset" Lembut.
  - `<details>` terbuka bawaan tanpa saringan; `summary` "Cari kamar" / "Cari kamar · N".
  - Chip aktif biru 44 px.
  - `FILTER_FORM_TITLE` dan `APPLY_FILTER_LABEL` menjadi "Cari kamar".
  - Parameter GET, `parseRoomFilter`, dan `VisitTracker` tidak berubah.
- `.kiro/specs/public-figma-v4/design.md` 6.2: catatan pelaksanaan dan **[asumsi]**:
  - label 12 px;
  - dua baris di 768–1023 px;
  - "Reset" Lembut;
  - kartu tetap di "Semua kamar" sampai Task 7.
- `docs/tampilan.md`: kartu "Cari kamar" v4.
- Test:
  - unit: `web/tests/room-filter-view.test.ts`;
  - e2e: `web/e2e/room-filter.spec.ts`, `web/e2e/responsive-public.spec.ts`, `web/e2e/public-refresh.spec.ts`, `web/e2e/public-figma-v4.spec.ts`.

Test lama yang diganti atau disesuaikan, beserta padanannya (makna perilaku tetap, selektor berubah dari radio ke `<select>`):

| Test lama | Padanan |
| --- | --- |
| `room-filter-view.test.ts` "renders a plain HTML GET form with segmented radios, `<details>` …" | "… with labelled native selects, an open `<details>` …": tiga `<select>` dengan `label for`, opsi dan nilai sama, nilai kosong terpilih |
| `room-filter-view.test.ts` "pre-selects active filter values …" (radio `checked`) | nama sama: opsi `selected` per `<select>`, "Cari kamar · 4", `<details>` tertutup |
| `room-filter.spec.ts` "combines filters through the GET form and resets cleanly" | nama sama: tanpa klik toggle saat kartu terbuka, `selectOption` untuk ketiga pemilih, tombol "Cari kamar", nilai dibaca lewat `toHaveValue`; URL, kartu hasil, chip, dan Reset sama |
| `room-filter.spec.ts` "preserves shareable URL state …" | nama sama: `toHaveValue` per pemilih |
| `room-filter.spec.ts` "renders the GET form … without JavaScript" | nama sama: `option[selected]` menggantikan radio `checked`; "Cari kamar · 4" |
| `room-filter.spec.ts` "fits 360 px and 1280 px, meets 44 px touch targets …" | nama sama: di `/` kartu sudah terbuka, jadi toggle hanya diklik untuk URL bersaringan |
| `responsive-public.spec.ts` "… match layout rules …" HP: form tidak terlihat (terlipat bawaan) | form terlihat (terbuka bawaan tanpa saringan, R7.8) |
| `responsive-public.spec.ts` "mobile `<details>` filter opens and submits without JS …": `input[type=radio][name=ac][value=ya]` | `select[name=ac] option[value=ya]` |
| `responsive-public.spec.ts` "floating chatbot works across 360/768/1280 …": klik label radio dan "Terapkan" | `selectOption("ya")` dan tombol "Cari kamar" |
| `public-refresh.spec.ts` "the selected filter segment and the apply button are ink, not accent" | "the 'Cari kamar' button is blue at 1280 px and every select row has the control-line edge, never accent" |

Test baru:

- `room-filter-view.test.ts`: tidak ada pemilih tipe kamar; tepat tiga `<select>` (R7.1, R7.6).
- `public-figma-v4.spec.ts`, di 360 px:
  - kartu terbuka;
  - tiga pemilih berlabel terlihat, tinggi ≥ 44 px, dengan baris bergaris `control-line`;
  - tanpa "Tipe kamar" dan tanpa baris chip;
  - mencari dengan AC dan kamar mandi dalam mengirim `filters` `{ ac: true, kmd: true, rumah: false, tersedia: false }` ke `/api/visits` (R7.7);
  - chip aktif biru, teks putih, tinggi ≥ 44 px.

Hasil:

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-1886-v4-task6-tsc-lint.txt` |
| `npm run test:all` | unit 103 / 1749 lulus; emulator 49 / 848 lulus | `log-1887-v4-task6-test-all.txt` |
| `npm run test:e2e` run 1 | 394 lulus, 1 gagal: `photo-upload-body.spec.ts:230` "never treats the bytes after a lying Content-Length as part of the upload" (`Expected: 400 Received: null`) | `log-1888-v4-task6-e2e.txt` |
| `npm run test:e2e` run 2 (tanpa perubahan apa pun) | 395 lulus, 0 gagal (1 test baru) | `log-1889-v4-task6-e2e-2.txt` |

Test yang gagal di run 1 adalah test panel unggah foto. Task 6 tidak menyentuhnya, dan kegagalan ini sudah tercatat sebagai kegagalan lama yang penyebabnya belum terbukti (`photo-upload-body` status `null`, `docs/STATUS.md` baris `catalog-reach`). Tidak ada berkas yang diubah; e2e penuh dijalankan ulang.

## Perbaikan sebelum Task 7 — chip saringan Lembut dan letak "Mulai dari"

Tanggal: 11 Desember 2026. Keputusan pemilik 11 Desember 2026.

Berkas yang berubah:

- `web/components/catalog/room-filter-form.tsx`: chip saringan aktif `filter-chip-*` dari biru penuh (`bg-primary text-surface`) menjadi Lembut: `bg-primary-soft text-primary-strong`, garis bawah saat hover. Tinggi 44 px, 13 px 500, dan ikon tutup tetap.
- `.kiro/specs/public-figma-v4/design.md`: 6.2 baris "Saringan aktif", dan bagian 5 kolom Lembut Beranda HP.
- `docs/tampilan.md`: butir chip aktif.
- `docs/keputusan.md`: baris "Chip saringan aktif publik bergaya Lembut".
- `web/e2e/public-figma-v4.spec.ts`:
  - Test Task 6 sekarang mengharapkan latar `#E8EFFE` dan teks `#1D4ED8`; judulnya "… shows 44 px soft chips".
  - Test baru ×3 (1024x768, 1280x800, 1920x1080): "the 'Mulai dari' card sits right of the title, inside the banner". Seed-nya kamar tersedia bukan simulasi `E2E-V4-D` dengan harga sintetis 234567. Test membuktikan kartu terlihat, tepi kirinya tidak lebih kiri dari tepi kanan H1, dan seluruh kotaknya di dalam kotak `hero-sign`. Ini mengembalikan pemeriksaan letak yang hilang di Task 5 (`responsive-public.spec.ts:230` desktop, yang kamar contohnya semua simulasi).

Run terarah:

- `log-1891`: 8 lulus, 1 gagal. Test chip Task 6 gagal (`Expected: "rgb(232, 239, 254)" Received: "rgb(37, 99, 235)"`) karena run terarah memakai build standalone lama; test tidak diubah.
- `log-1892`: setelah `npm run build` dan `prepare-standalone`, 9 lulus.

Hasil:

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-1893-v4-fix2-tsc-lint.txt` |
| `npm run test:all` | unit 103 / 1749 lulus; emulator 49 / 848 lulus | `log-1894-v4-fix2-test-all.txt` |
| `npm run test:e2e` | 398 lulus, 0 gagal (3 test baru) | `log-1895-v4-fix2-e2e.txt` |

## Task 7 — Daftar kartu kamar dan grid status

Tanggal: 11 Desember 2026. Requirement R8.1–R8.10, R9.1–R9.6, R2.6. Jawaban Q4, Q5, Q11, Q13: usulan bawaan.

Berkas yang berubah:

- `web/components/catalog/catalog-rooms.tsx`:
  - Tanpa saringan, daftar berisi kamar tersedia saja dengan judul "Kamar tersedia" dan tautan "Lihat semua N kamar" ke `#status-kamar` (Q4). Dengan saringan, judulnya "Hasil saringan" dan hitungannya tetap.
  - `RoomCardList` baru: satu kolom di HP, dua di 768 px, kartu mendatar mulai 1024 px.
  - Kartu "Info kosong" (`rooms-info-card`).
  - Kartu "Cari kamar" menumpang ke tepi bawah banner.
  - Jalur rumah (`HouseRoutes`), `ROUTE_COLOURS`, dan `ROOM_ORDER_TEXT` dihapus.
- `web/components/catalog/room-card.tsx`: kartu v4, berisi:
  - foto 180 px, atau 340 × 260 mulai 1024 px;
  - pil status dan pelat kode putih di atas foto;
  - judul "Kamar {kode}";
  - chip ukuran, AC, dan fasilitas;
  - harga biru;
  - "Lihat kamar" Lembut di dalam satu tautan kartu.

  AC kini ditulis sekali sebagai chip, bukan di baris fakta.
- Baru `web/components/catalog/status-grid.tsx`: grid "Status N kamar" dari semua kamar publik.
  - Tidak tersaring, dikelompokkan per rumah termasuk "Letak belum dicatat".
  - Petak tautan 44 × 44 dengan ikon dan `aria-label` "Kamar X, status".
  - Petak belum terkonfirmasi bergaris putus.
  - Legenda tiga pil.
- `web/components/catalog/photo-placeholder.tsx`, `photo-with-fallback.tsx`: `tone="photo"` (latar `photo`/`photo-ink`, R8.7).
- `web/components/catalog/catalog-hero.tsx`: ruang bawah banner untuk kartu cari.
- `web/components/catalog/catalog-contact.tsx`: kelas grid pita.
- `web/app/(public)/page.tsx`: kolom samping menempel dihapus. "Paling banyak ditanyakan" (8/12) dan "Ada pertanyaan?" (4/12) berdampingan.
- `web/components/catalog/most-asked-rooms.tsx`: tinggi status memuat 176 → 128 px (lihat kegagalan run terarah 1).
- `web/app/globals.css`: token `route-*`, `.route-line`, dan `@keyframes route-line-draw` dihapus (R2.6, Q11).
- Dokumen:
  - `.kiro/specs/public-figma-v4/design.md` 6.2/6.3, berisi **[asumsi]** Task 7 (a)–(e) yang ditulis sebelum kode;
  - `docs/tampilan.md`;
  - `docs/panduan-pengelola.md` bagian 9.

Test lama yang diganti atau disesuaikan, beserta padanannya:

| Test lama | Padanan |
| --- | --- |
| `catalog-routes.test.ts` (5 test `HouseRoutes`; berkas dihapus) | `status-grid.test.ts`: urutan rumah depan, belakang, "Letak belum dicatat", dan semua kamar ada; tanpa grup "Letak belum dicatat" bila semua rumah diketahui; ikon, `aria-label`, `data-status`, dan 44 px per status; belum terkonfirmasi tanpa warna tersedia; legenda; grid menerima semua kamar, bukan daftar tersaring. Test "eager 3 + satu `fetchPriority`" pindah ke `RoomCardList` |
| `route-line-motion.test.ts` (3 test gerak garis jalur) | 2 test di berkas yang sama: tanpa `route-line`, `animation-timeline`, dan `view()`; setiap animasi di dalam `prefers-reduced-motion: no-preference` |
| `room-card.test.ts` "is a row: photo, navy code plate …" | "is a v4 card: photo with the pill and a white code plate over it, …" |
| `room-card.test.ts` "is one link …", "writes 'Letak belum dicatat' …", "leaves the date … out …", "writes its status once …" | nama sama; baris fakta tanpa AC, AC sebagai chip `card-ac` |
| `room-card.test.ts` "shows the thumbnail … placeholder pattern background …" | "… photo ground …": `sizes` v4, latar `bg-photo`, placeholder `bg-photo text-photo-ink` |
| `room-card.test.ts` "writes AC once, from hasAc only" | nama sama: dihitung di markup, chip `card-ac` "AC"/"Tanpa AC" |
| `room-card.test.ts` "shows the area in the facts line …" | "shows the area as the first chip …" |
| `catalog-layout.test.ts` "puts the side column after the list …", "is 8/12 and 4/12 …, with a sticky side column" | "keeps the phone order …", "is 8/12 and 4/12 …, nothing sticky" |
| `catalog-loading.test.ts` "takes the desktop grid cell of the list, left of the side column" | "spans the page while the rooms load, and the most-asked loading view sits in its own placed cell" |
| `design-tokens.test.ts` token jalur | token papan tanpa `route-*` di dokumen dan CSS |
| `manager-guide.test.ts` kutipan `ROOM_ORDER_TEXT` | kutipan "Kamar tersedia" dan "Hasil saringan" |
| `most-asked-view.test.ts` "keeps room …" (`min-h-44`) | nama sama, `min-h-32` (diubah setelah gagal, lihat bawah) |
| `catalog.spec.ts` "shows every public room as a card, in catalogue order …" | "shows every public room in the status grid, the available rooms as cards …": kartu tanpa saringan A1, A2; petak grid per rumah sama dengan urutan jalur lama; fakta kamar terisi dan foto pengganti lewat `/?rumah=depan`; foto kartu 180 px (was 96) |
| `catalog.spec.ts` "never shows an unconfirmed room as available …" | nama sama: kartu lewat `/?rumah=depan`, ditambah petak grid belum terkonfirmasi (nama, ikon, kelas) |
| `catalog.spec.ts` "writes AC once per card …" | nama sama, lewat `/?rumah=depan` |
| `catalog.spec.ts` "counts the same rooms per status as the count boxes …" | nama sama: dihitung dari petak grid |
| `room-filter.spec.ts` "filters by each criterion …" | nama sama: urutan datar `sortCatalogRooms` (`?ac=tidak`: A2, C1); kelompok rumah dibuktikan lewat grid yang tidak tersaring; kamar terisi dan belum terkonfirmasi tidak pernah jadi kartu di `?tersedia=1` |
| `room-filter.spec.ts` "combines filters …", "shows Tidak ada kamar …", "safely ignores …" | nama sama: daftar tanpa saringan A1, A2 dan "Menampilkan 2 kamar." |
| `room-filter.spec.ts` "renders the GET form … without JavaScript" | nama sama: HTML diperiksa per kartu (`data-testid="room-card" data-code`), karena grid selalu memuat semua kamar |
| `main-flow.spec.ts` langkah 5 dan 7 | langkah 5: AC sebagai chip; langkah 7: petak grid "terisi" di `/`, kartu Terisi lewat `/?rumah=depan` (diubah setelah gagal) |
| `ml-down.spec.ts` "the catalogue and the room page … with kost-ml down" | nama sama: kartu dan harga lewat `/?rumah=depan`; di `/` petak grid terlihat dan diklik ke halaman kamar (diubah setelah gagal) |
| `dashboard.spec.ts` "… the cards per status, and the total (R12.5)" | dihitung dari petak grid; jumlah kartu sama dengan kotak "Tersedia" |
| `catalog-reach.spec.ts` "shows the date on the card …" | nama sama, lewat `/?ac=ya` |
| `hidden-rooms.spec.ts` "… never name it" | 2 petak grid dan 1 kartu (was 2 kartu) |
| `room-detail.spec.ts` pil kartu terisi | lewat `/?ac=tidak` |
| `public-figma-v4.spec.ts` "the catalogue pills take the 12/16 pill type …" | nama sama, lewat `/?rumah=depan` |
| `public-refresh.spec.ts` "'Belum terkonfirmasi' is a grey dashed pill …" | nama sama, lewat `/?rumah=depan` |
| `public-refresh.spec.ts` "no element of the opening moves, and the route line is the only scroll motion", "with reduced motion the route line is still and drawn in full" | 2 test "no element of the opening moves and nothing moves with the scroll, with reduced motion no-preference / reduce": tanpa `animation-timeline` dan tanpa garis jalur |
| `public-refresh.spec.ts` "at W px a room is one row with its photo, navy plate …" (×3) | "at W px a room is one v4 card with its photo, white plate over the photo, house, and blue price" (×3) |
| `responsive-public.spec.ts` "… match layout rules …" (×5) | nama sama: 2 kartu + 4 petak; kolom 1/2/1; `sizes` v4 dan latar `photo`; foto 180 px atau 340 × 260; urutan HP ditambah grid; kartu cari di tepi banner (menggantikan "bar selebar daftar, tinggi ≤ 180 px"); desktop tanpa kolom samping menempel, "Paling banyak ditanyakan" dan "Ada pertanyaan?" berdampingan sekitar 2:1 |
| `responsive-public.spec.ts` "floating chatbot works …" | jumlah kartu tanpa saringan 2 (was 4) |

Test baru di `public-figma-v4.spec.ts`:

- kartu v4 di 360 dan 1280 px: judul, chip AC, "Lihat kamar" Lembut ≥ 44 px tanpa tautan bersarang, kamar tanpa fasilitas tanpa chip fasilitas, harga sintetis 123456, tanpa geser samping;
- grid: 3 petak dengan nama status, tautan, dan ≥ 44 × 44; belum terkonfirmasi bergaris putus; tidak tersaring di `?ac=tidak`;
- tautan "Lihat semua 3 kamar" ke `#status-kamar`;
- "Info kosong" di 1280 px dengan 1 tersedia, tidak tampil di HP;
- 0 tersedia di HP: "Info kosong" menggantikan daftar, dan grid tetap memuat semua kamar.

Run terarah dan test yang diubah setelah gagal (diff lengkap: `log-1899-task7-tests-changed-after-failure.diff`):

- `log-1896` (14 berkas spec): 226 lulus, 3 gagal:
  - `main-flow.spec.ts:47` (langkah 7 mencari kartu kamar terisi di `/`; padanannya terlewat);
  - `ml-down.spec.ts:165` (kamar seed belum terkonfirmasi, jadi tidak ada kartu di `/`);
  - `most-asked.spec.ts:251` di 1280 px (`Expected: <= 145.5 Received: 176`: kartu "Paling banyak ditanyakan" kini lebar sehingga lebih pendek dari ruang muat). Perbaikannya di kode, `min-h-44` → `min-h-32`, ditambah test unit yang memeriksanya.
- `log-1897`: 21 lulus, 1 gagal: `ml-down.spec.ts:170` (klik kartu di `/` yang sudah tidak ada; diganti klik petak grid).
- `log-1898`: `ml-down.spec.ts` 2 lulus.

Hasil:

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-1900-v4-task7-tsc-lint.txt` |
| `npm run test:all` | unit 103 / 1745 lulus; emulator 49 / 848 lulus | `log-1901-v4-task7-test-all.txt` |
| `npm run test:e2e` | 404 lulus, 0 gagal | `log-1902-v4-task7-e2e.txt` |

## Task 8 — Fakta dari data dan tanya-jawab Beranda

Tanggal: 11 Desember 2026. Requirement R10.1–R10.8, R11.1–R11.4. Jawaban Q3 dan Q6: usulan bawaan.

Berkas yang berubah:

- Baru `web/lib/kost-facts.ts`:
  - `HOME_FACT_TOPICS` (jaminan, jam malam, listrik, keamanan);
  - `ROOM_FACT_TOPICS` (listrik, jaminan, pembayaran, sekamar berdua; dipakai Task 11);
  - `pickKostFacts`, yang membuat satu butir per topik dari entri publik. Judulnya pertanyaan dan isinya jawaban. Butir listrik berjudul teks yang sudah ada, hanya bila profil berkata termasuk.

  Tidak ada fakta kost yang ditulis di kode. Masuk tengah bulan dan sekamar berdua hanya muncul dengan entri terverifikasi dan bukan topik Beranda.
- `web/lib/server/catalog-page.ts`: `readCatalogFaqEntries()` mengembalikan daftar entri, atau `null` bila bacaan gagal. Fungsi ini menggantikan `readCatalogFaqLinkShown()`.
- Baru `web/components/catalog/kost-facts.tsx` ("Kenapa di sini") dan `web/components/catalog/home-faq.tsx` ("Biaya & aturan", `<details>`, tautan `catalog-faq-link`).
- `web/app/(public)/page.tsx`: entri FAQ dibaca di `Promise.all` yang sama, lalu dipakai untuk fakta dan tanya-jawab.
- `web/components/catalog/catalog-hero.tsx`:
  - Baris listrik HP dan tautan FAQ banner dihapus.
  - Sisi kanan hanya tampil mulai 768 px, tanpa `.on-primary`.
  - Prop `faqLinkShown` dihapus.
- Dokumen:
  - `.kiro/specs/public-figma-v4/design.md` 6.2 dan 7.2, berisi **[asumsi]** Task 8 yang ditulis sebelum kode;
  - `docs/tampilan.md`.

Test lama yang diganti atau disesuaikan, beserta padanannya:

| Test lama | Padanan |
| --- | --- |
| `catalog-hero.test.ts` "gives the general title and no electricity fact when the profile was not read" (tautan FAQ kembali ke banner) | nama sama: tanpa tautan FAQ di banner; tautannya diuji di `kost-facts.test.ts` "links to /biaya-dan-aturan with the catalogue FAQ link" |
| `catalog-hero.test.ts` "keeps the FAQ link white and underlined on the banner when the electricity fact is absent" | "has no FAQ link of its own on the banner, with or without the electricity fact" |
| `catalog-hero.test.ts` "allows a blocking route and reads rooms, profile, and FAQ count side by side" | "… and FAQ entries side by side": `readCatalogFaqEntries()` di `Promise.all` yang sama, fakta kosong bila `null`, `HomeFaq` memakai daftar yang sama |
| `public-refresh.spec.ts` "{profil}: count pill, title, and electricity fact above the fold, no button" (×4) | "{profil}: count pill and title above the fold, electricity in "Kenapa di sini", no button" (×4): kartu listrik banner tersembunyi di 360 px; butir listrik "Kenapa di sini" ada hanya bila profil berkata termasuk; tanpa catatan alat listrik |
| `public-refresh.spec.ts` "the focus of the link on the blue banner is a white 3 px line" | "the focus of the link in the white electricity card of the banner is an ink 3 px line" (1280 px; diubah setelah gagal, lihat bawah) |
| `kost-faq.spec.ts` "hides conditional links when 0 public FAQ entries exist …" | tidak diubah: `catalog-faq-link` di `/` kini tautan tanya-jawab dan tetap tidak ada dengan draf saja, ada dengan entri terverifikasi |

Test baru:

- `kost-facts.test.ts` (unit, 12 test):
  - `pickKostFacts`: urutan topik; topik tanpa entri dilewati; topik lain tidak dipakai; entri pertama per topik; listrik dari profil dengan dan tanpa entri; pembayaran dan sekamar berdua hanya dengan entri, dan bukan topik Beranda.
  - `readCatalogFaqEntries`: daftar apa adanya, dan `null` saat gagal.
  - `KostFacts`: kosong tidak dirender; butir dengan ikon hiasan.
  - `HomeFaq`: `null` dan kosong tidak dirender; 5 `<details>` tertutup, ke-4 dan ke-5 `hidden lg:block`; `<summary>` `min-h-11`; tautan "Lihat semua".
- `catalog-hero.test.ts`: "keeps the price and electricity cards for 768 px and up only".
- `public-figma-v4.spec.ts`:
  - tanpa entri terverifikasi (draf dan nonaktif saja), kedua bagian dan tautan tidak ada;
  - fakta hanya dari entri terverifikasi dalam urutan topik; draf, pembayaran, dan sekamar berdua tidak tampil di Beranda;
  - 1280 px: "Kenapa di sini" di kanan grid status;
  - 360 px tiga dan 1280 px lima entri, baris ≥ 44 px, urutan sama dengan `/biaya-dan-aturan`, terbuka saat diklik, tanpa geser samping;
  - akordeon terbuka tanpa JavaScript.

  Kegagalan baca FAQ tanpa Firestore mati sepenuhnya tidak bisa dibuat terpisah di e2e; perilakunya dicakup test unit `readCatalogFaqEntries`. Uji Firestore mati yang ada (`public-refresh.spec.ts` "with Firestore out of reach …", `catalog.spec.ts` R1.8) tetap lulus.

Run terarah dan test yang diubah setelah gagal (diff: `log-1906-task8-tests-changed-after-failure.diff`):

- `log-1903` (6 berkas spec): 151 lulus, 2 gagal:
  - `public-figma-v4.spec.ts:380` "at 1280 px 'Kenapa di sini' sits right of the status grid" (`Received: null`). Test baru mengukur grid sebelum bagian streaming terpasang; test diubah agar menunggu grid dan fakta terlihat.
  - `public-refresh.spec.ts:566` fokus (`Expected: "rgb(15, 23, 42)" Received: "rgb(29, 78, 216)"`). Kode diubah: wadah sisi kanan banner tidak lagi `.on-primary` dan kelas fokus tautan dihapus, jadi fokus ikut aturan publik `ink`.
- `log-1904`: 78 lulus, 1 gagal, test fokus yang sama (`Received: "rgb(29, 78, 216)"`). Penyebabnya `transition-colors` ikut menggeser warna garis fokus dari warna tautan ke `ink`, dan test membaca terlalu cepat. Test diubah menjadi `expect.poll` sampai warnanya `ink`.
- `log-1905`: test fokus 1 lulus.

Hasil:

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-1907-v4-task8-tsc-lint.txt` |
| `npm run test:all` | unit 104 / 1760 lulus; emulator 49 / 848 lulus | `log-1908-v4-task8-test-all.txt` |
| `npm run test:e2e` | 410 lulus, 0 gagal | `log-1909-v4-task8-e2e.txt` |

## Task 9 — Ajakan survei, lokasi, "Paling banyak ditanyakan", dan kaki

Tanggal: 11 Desember 2026. Requirement R12.1–R12.4 dan R13.1–R13.5.

Berkas yang berubah:

- Baru `web/components/catalog/survey-invite.tsx`:
  - `pickSurveyEntry` mengambil entri `survei` pertama dari daftar entri publik yang sama.
  - `SurveyInvite` menampilkan judul dan teks dari entri itu, dengan tautan `whatsappGeneralUrl` yang sudah ada.
  - Tidak ada templat baru dan tidak ada jadwal survei di kode.
- `web/components/catalog/site-location.tsx`:
  - kartu v4;
  - "Buka di Google Maps" menjadi tombol Garis Sedang (`publicButtonClass`), dengan `data-testid="open-in-maps"`;
  - peta tetap minimal 240 px;
  - perubahan ini berlaku juga di halaman kamar.
- `web/components/catalog/most-asked-rooms.tsx`: kartu v4, dan pemisah `" · "` diganti koma (R13.4).
- `web/components/catalog/catalog-contact.tsx`:
  - `CatalogBand` dipecah, dan `CatalogShare` menjadi kartu sendiri;
  - `CatalogFooter` menjadi kaki navy v4 dengan kolom "Jelajahi" dan "Bantuan" mulai 1024 px. Tanpa nomor WA, kolom Bantuan menampilkan `WHATSAPP_MISSING_NOTE`.
- `web/app/(public)/page.tsx`:
  - "Lokasi" di kiri tanya-jawab Beranda mulai 1024 px, atau selebar halaman bila tanya-jawab tidak dirender;
  - urutan berikutnya: ajakan survei, "Bagikan katalog", lalu kaki dengan `chatbotEnabled`.
- Dokumen:
  - `.kiro/specs/public-figma-v4/design.md` 6.2 berisi **[asumsi]** Task 9 untuk "Paling banyak ditanyakan", Lokasi, Ajakan survei, dan Kaki, ditulis sebelum kode;
  - `docs/tampilan.md`.

Asumsi yang perlu dikonfirmasi pemilik:

- Peta tetap 240 px (Figma 150 px).
- Tombol survei di bawah 1024 px berwarna putih dengan teks `primary-strong`.
- Keterangan kaki memakai 12 px, bukan Mikro 11.
- *Koreksi* R13.3: status memuat "Paling banyak ditanyakan" 128 px (`min-h-32`), bukan 176 px, sejak Task 7 (`log-1896`).

Test lama yang diganti atau disesuaikan, beserta padanannya:

| Test lama | Padanan |
| --- | --- |
| `catalog-layout.test.ts` "is navy with white and light-blue text, and keeps the same words" (papan `sign`) | "is navy with white text and the same locked note in light blue" (`on-navy bg-navy`; teks keterangan dikunci sama persis) |
| `catalog-layout.test.ts` "keeps every link it may get white and underlined" | "has the two link columns from 1024 px only, light blue, underlined, 44 px high" dan "shows the missing-number note in Bantuan without a number, and no chatbot button without JS" |
| `catalog-layout.test.ts` "sits after <main>, across the whole width" | nama sama: `<CatalogFooter site={site} chatbotEnabled={…} />` |
| `catalog-layout.test.ts` "keeps the phone order: rooms, then most asked, then the ask card, then the band" | "keeps the phone order: rooms, most asked, ask card, location, questions, survey, share" |
| `catalog-layout.test.ts` "gives Lokasi 3fr and Bagikan katalog 2fr in the band" | "puts Lokasi left of the questions from 1024 px, or across the row without them" |
| `room-filter-view.test.ts` "passes searchParams only to CatalogRooms…" | nama sama: memeriksa `SiteLocation`, `SurveyInvite`, `CatalogShare`, dan kaki baru; tetap satu `searchParams` |
| `most-asked-view.test.ts` "writes the type and the name, or the type alone" (`" · "`) | "writes the type and the name split by a comma, or the type alone" (R13.4; tanpa `·`) |
| `most-asked.spec.ts:146` `"Standar · Kamar depan"` | `"Standar, Kamar depan"` (R13.4) |
| `public-refresh.spec.ts` "the public pages use … ink underlined links and an ink focus line": bagian "Buka di Google Maps" berwarna `ink` bergaris bawah | tombol Garis: teks dan tepi `#2563EB`, latar putih, ≥ 44 px; fokus tetap `ink` 3 px (dibaca dengan `expect.poll` karena `transition-colors`) |
| `public-refresh.spec.ts` "at W px the footer is navy with white and light-blue text" (×2, `sign`/`sign-ink-2`, tautan putih) | "at W px the footer is navy with white text and a light-blue note" (×2): latar `#0F1E4A`, nama dan alamat putih, keterangan `#E8EFFE`, 5 tautan `#E8EFFE` bergaris bawah di 1280 px dan 0 di 360 px |
| `responsive-public.spec.ts` `expectBand` (Lokasi 3fr di kiri Bagikan 2fr, sama tinggi) | `expectBand`: katalog uji tanpa FAQ, jadi Lokasi selebar isi di bawah bagian sebelumnya dan Bagikan selebar isi di bawah Lokasi |

Test baru:

- `survey-invite.test.ts` (unit, 6 test):
  - `pickSurveyEntry`;
  - tidak dirender tanpa entri;
  - judul dan teks dari entri, dengan satu tautan umum;
  - tanpa nomor hanya teks;
  - kelas tombol putih di bawah 1024 px dan Kuning mulai 1024 px;
  - tanpa jadwal atau pesan WA baru di kode, dan halaman memakai `whatsappGeneralUrl`.
- `public-figma-v4.spec.ts` (e2e, 5 test):
  - Ajakan survei:
    - entri `survei` draf tidak tampil;
    - entri terverifikasi tampil dengan judul dan teks dari entri;
    - `href` sama dengan tautan umum "Ada pertanyaan?", ≥ 44 px;
    - di 360 px putih, di 1280 px Kuning;
    - letaknya sesudah lokasi dan sebelum bagikan.
  - Server tanpa nomor (`BARE_SITE_SERVER`): ajakan survei tanpa tautan, dan kolom Bantuan menampilkan catatan tanpa `wa.me`.
  - 1280 px: Lokasi di kiri tanya-jawab, alamat tampil, peta ≥ 240 px, tombol peta ≥ 44 px.
  - 360 px: tombol peta selebar kartu.
  - Kaki:
    - di 1280 px, kolom Jelajahi menuju target yang ada dan setiap tautan ≥ 44 px;
    - kolom Bantuan: Biaya & aturan, Tanya pengelola sama dengan tautan umum, dan Tanya chatbot membuka panel;
    - di 360 px kolom tautan tersembunyi dan keterangan terkunci tetap ada.

  Alamat yang tetap tampil saat peta gagal sudah dicakup `site-location.spec.ts`, yang tetap lulus tanpa diubah.

Run terarah dan test yang diubah setelah gagal (diff: `log-1912-task9-tests-changed-after-failure.diff`):

- `log-1910` (8 berkas spec): 192 lulus, 1 gagal, yaitu `public-figma-v4.spec.ts:435` "the survey invite shows only with a verified survei entry …". Penyebabnya warna tombol dibaca saat transisi setelah ukuran layar berubah (`Received: rgb(255, 255, 255), rgb(29, 78, 216)`). Test baru ini diubah memakai `expect.poll`.
- `log-1911`: 5 test Task 9 lulus.

Hasil:

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-1913-v4-task9-tsc-lint.txt` |
| `npm run test:all` | unit 105 / 1768 lulus; emulator 49 / 848 lulus | `log-1914-v4-task9-test-all.txt` |
| `npm run test:e2e` | 415 lulus, 0 gagal | `log-1915-v4-task9-e2e.txt` |

## Task 10 — Bilah bawah Beranda HP, `scroll-padding`, dan blok tanya dihapus

Tanggal: 11 Desember 2026. Requirement R6.3, R6.5, R15.13 (posisi peluncur), R16.2, dan FV12. Keputusan pemilik 11 Desember 2026: blok "Ada pertanyaan?" dihapus dari `/`.

Berkas yang berubah:

- Baru `web/components/catalog/home-bottom-bar.tsx`, berisi "Mulai dari", harga, "/bln", dan tombol Biru "Tanya pengelola" (`whatsappGeneralUrl`). Tanpa nomor WA tombol diganti `WHATSAPP_MISSING_NOTE`. Bilah hanya tampil di bawah 768 px dan memuat `data-sticky-bar`.
- `web/app/(public)/page.tsx`:
  - `CatalogAsk` dihapus;
  - "Paling banyak ditanyakan" `md:col-span-2`;
  - `startingPrice` dihitung sekali untuk banner dan bilah;
  - bilah dipasang sesudah `main` dan sebelum kaki;
  - `<CatalogChat hasStickyBar />`.
- `web/components/catalog/catalog-contact.tsx`:
  - `CatalogAsk`, `ASK_MANAGER_TITLE`, dan `ASK_MANAGER_TEXT` dihapus;
  - ruang bawah kaki HP 160 px.
- `web/components/catalog/ask-manager-link.tsx`: varian `catalog` dihapus. Pemakainya tinggal `/biaya-dan-aturan`.
- `web/components/catalog/catalog-header.tsx` dan `public-faq-view.tsx`: `ASK_MANAGER_ANCHOR` pindah ke `public-faq-view.tsx`, satu-satunya pemilik `#tanya-pengelola`. Sejak Task 4 tidak ada tautan aplikasi ke jangkar itu, jadi tidak ada tautan yang perlu dialihkan.
- Peluncur chat:
  - `chat-widget.tsx`: peluncur mengukur `[data-sticky-bar]`, dan bila bilah tersembunyi (tinggi 0) jaraknya 16 px dari bawah;
  - `hasStickyWhatsappBar` diganti nama menjadi `hasStickyBar` (juga di `catalog-chat.tsx` dan `room-detail-view.tsx`);
  - `whatsapp-bar.tsx` memuat `data-sticky-bar`.
- `web/app/globals.css`: `scroll-padding-bottom: 96px` di bawah 768 px saat bilah Beranda ada.
- Dokumen:
  - `.kiro/specs/public-figma-v4/design.md` 6.2 berisi **[asumsi]** Task 10 (a)–(f) dan catatan blok "Ada pertanyaan?", ditulis sebelum kode;
  - `docs/tampilan.md`;
  - `docs/keputusan.md`.

Asumsi baru:

- Di 768–1023 px tanpa nomor WA, catatan tidak tampil di `/`, karena keputusan pemilik hanya menyebut bilah HP dan kaki desktop.
- "Paling banyak ditanyakan" selebar halaman mulai 768 px.
- Bilah ditaruh di DOM sebelum kaki.
- Ruang bawah kaki HP 160 px.

Test yang memakai `#tanya-pengelola` di `/` (atau blok tanya), beserta padanannya:

| Test lama | Padanan |
| --- | --- |
| `catalog.spec.ts` `askBlock` = `#tanya-pengelola`, dipakai oleh "links to WhatsApp with the general message and records no click (R3.9)", "shows the note instead of the link on a server without a number", "keeps the address and Tanya pengelola when the catalogue is empty or fails (R1.7, R5.1)", "main buttons are 48 to 52 px high (R7.9)" | `askBlock` = `home-bottom-bar` (360 px): tautan umum yang sama, catatan tanpa nomor, tetap ada saat katalog kosong/gagal, tinggi 48 px |
| `ml-down.spec.ts` `#tanya-pengelola` "Tanya pengelola" terlihat | tautan "Tanya pengelola" di `home-bottom-bar` |
| `most-asked.spec.ts` "sits after the room list and before Tanya pengelola (R1.1)" | "sits after the room list and before the location (R1.1)" (`#lokasi`; `#tanya-pengelola` tidak ada) |
| `most-asked.spec.ts` (Firestore gagal) `#tanya-pengelola` "Tanya pengelola" terlihat | tautan di `home-bottom-bar` |
| `room-filter.spec.ts` "preserves shareable URL state and keeps QR, share link, and Tanya pengelola unchanged" (`#tanya-pengelola`) | `href` tautan di `home-bottom-bar` sama dengan pesan umum |
| `public-refresh.spec.ts` "each information panel starts with one navy pictogram" (memuat `ask-manager-title`) | tanpa `ask-manager-title`, dan judul itu dipastikan tidak ada |
| `public-refresh.spec.ts` "the header logo and header buttons are not accent; the ask block is a white card with one accent button" | "…; the phone bottom bar holds one blue Tanya pengelola" (bilah putih, tombol `#2563EB` teks putih, tanpa `#tanya-pengelola`) |
| `public-refresh.spec.ts` "the catalogue ask button from 1024 px (R2.2a)": "at W px it is outlined on white with ink text" (×3) | "the catalogue ask link from 768 px": "at W px there is no ask block and no bottom bar; the header holds the outlined Tanya pengelola" (×4, 768/1024/1280/1920); "on /biaya-dan-aturan at 1280 px it keeps the accent" tetap |
| `responsive-public.spec.ts` urutan HP (`#tanya-pengelola` di antara most asked dan Lokasi) | urutan tanpa blok tanya; `#tanya-pengelola` tidak ada; bilah menempel di bawah layar |
| `responsive-public.spec.ts` Tablet "most asked and ask side by side" | tanpa blok tanya, most asked selebar isi, bilah tersembunyi |
| `responsive-public.spec.ts` Desktop "most asked (8/12) and ask (4/12) side by side", `catalog-ask` berisi `#tanya-pengelola` | most asked selebar isi; `catalog-ask`, `#tanya-pengelola`, dan bilah tidak ada |
| `responsive-public.spec.ts` "a chatbot click before the widget is ready opens the panel once: "Ada pertanyaan?" button on / at 360x800" | "…: header icon on / at 360x800" (`header-chatbot-icon`) |
| `responsive-public.spec.ts` tanpa JS dan tanpa ML: `ask-card-chatbot-button` tidak ada | `header-chatbot-icon` tidak ada |
| `responsive-public.spec.ts` "Mobile "Ada pertanyaan?" card "Tanya chatbot"" (klik) | klik `header-chatbot-icon` |
| `responsive-public.spec.ts` "keyboard focus is never hidden by the sticky header, the WhatsApp bar, or the launcher" | bilah diukur lewat `[data-sticky-bar]` (bilah kamar atau bilah Beranda); di `/` di bawah 768 px peluncur dipastikan di atas bilah |
| `public-figma-v4.spec.ts` (Task 9) pembanding `ask-manager-link` di `/` | `home-bar-ask-link` (360 px) dan `header-whatsapp-link` (1280 px) |
| `catalog-layout.test.ts`: "keeps the phone order … ask card …", "is 8/12 and 4/12 … the ask card on the right", panel title `ask-manager-title`, "sits after <main>" | urutan tanpa `CatalogAsk`; "… most asked across the row, no ask block, nothing sticky"; baris judul panel blok tanya dihapus; "sits after <main> and the phone bottom bar" |
| `catalog-static.test.ts` "is outlined from 1024 px in the catalogue only (public-redesign R2.2a)" | "keeps one look, the accent fill, used by the FAQ page only" |
| `room-filter-view.test.ts` "passes searchParams only to CatalogRooms…" (`<CatalogAsk />`) | tanpa `CatalogAsk`, dengan `HomeBottomBar` |
| `catalog-hero.test.ts` "computes the starting price from the rooms already read" (`startingPrice={startingMonthlyPrice(rooms)}`) | `startingMonthlyPrice` dipanggil sekali, nilainya dipakai banner dan bilah |
| `catalog-loading.test.ts` "spans the page while the rooms load, and the most-asked loading view sits in its own placed cell" (`lg:col-start-1`) | sel `md:col-span-2` |

`kost-faq.spec.ts` tidak diubah: `#tanya-pengelola` di `/biaya-dan-aturan` tetap ada.

Test baru:

- `home-bottom-bar.test.ts` (unit, 6 test):
  - bilah `fixed` hanya di bawah 768 px, dengan `data-sticky-bar` dan tidak dicetak;
  - "Mulai dari", harga, dan "/bln" dalam satu baris, dengan satu tautan Biru umum;
  - tanpa harga tombol tetap ada;
  - tanpa nomor ada catatan, dengan atau tanpa harga;
  - peluncur mengukur `[data-sticky-bar]`, atau 16 px bila tersembunyi;
  - `scroll-padding-bottom` 96 px.
- `catalog-layout.test.ts`: "puts the phone bottom bar after main and before the footer, and raises the chat launcher above it".
- `public-figma-v4.spec.ts` (e2e, 6 test):
  - 360 px:
    - "Mulai dari", "Rp1.234.567", dan "/bln" utuh di dalam bilah tanpa luapan;
    - bilah menempel di bawah layar selebar layar;
    - tombol Biru ≥ 48 px.
  - Tanpa harga sah, tombol tetap ada.
  - Server tanpa nomor: catatan muncul bersama harga, tanpa tautan.
  - Peluncur:
    - di 360 px, 12 px di atas bilah, dan tombol bilah tidak tertutup;
    - di 768 px bilah tersembunyi dan peluncur 16 px dari bawah.
  - 360 dan 1280 px:
    - tanpa `#tanya-pengelola`, `catalog-ask`, teks "Ada pertanyaan?", atau tautan ke jangkar itu;
    - setiap `a[href^="#"]` punya target;
    - bilah hanya tampil di 360 px.

Run terarah dan test yang diubah setelah gagal (diff: `log-1918-task10-tests-changed-after-failure.diff`):

- `log-1916` (10 berkas spec): 207 lulus, 3 gagal.
  - `public-figma-v4.spec.ts:557` "at 360 px 'Mulai dari', the price, and '/bln' fit in the bar…" (`Expected: 800 Received: 780`). Test baru menganggap tinggi layar 800, padahal bawaan 780; diubah memakai tinggi viewport.
  - `responsive-public.spec.ts:730` "a chatbot click before the widget is ready opens the panel once" ×2, yaitu "header button on / at 1280x800" dan "header icon on / at 360x800" (`no empty last boundary for the chat widget on /`). Penyebabnya bilah ditaruh di antara kaki dan batas Suspense widget chat. Kode diubah: bilah dipindah sebelum kaki, dan test tidak diubah. Unit test urutan `catalog-layout.test.ts` disesuaikan dengan letak itu.
- `log-1917` (`public-figma-v4`, `responsive-public`): 53 lulus.
- `log-1920` (`test:all` pertama): 2 gagal, yaitu `catalog-hero.test.ts` "computes the starting price from the rooms already read, with no other read" dan `catalog-loading.test.ts` "spans the page while the rooms load, and the most-asked loading view sits in its own placed cell". Keduanya membaca sumber halaman yang berubah (`startingPrice` sekali, sel `md:col-span-2`), lalu disesuaikan.

Hasil:

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-1919-v4-task10-tsc-lint.txt`, ulang `log-1921-v4-task10-tsc-lint-2.txt` |
| `npm run test:all` | pertama 2 gagal (`log-1920`); ulang: unit 106 / 1775 lulus, emulator 49 / 848 lulus | `log-1922-v4-task10-test-all-2.txt` |
| `npm run test:e2e` | 422 lulus, 0 gagal | `log-1923-v4-task10-e2e.txt` |

## Perbaikan sesudah Task 10 — ruang memuat 128 px dan catatan WA di 768–1023 px

Tanggal: 11 Desember 2026. Ini memuat dua keputusan pemilik pada 11 Desember 2026.

**R13.3, ruang memuat "Paling banyak ditanyakan" 128 px diterima.**

- `requirements.md` R13.3, `design.md` 6.2, `docs/tampilan.md`, dan `docs/keputusan.md` diperbarui.
- Test `most-asked.spec.ts` "the loading views keep room" kini juga memeriksa 1024 px. Test itu mencetak tinggi kartu tanpa klik ke log run.
- Hasil ukur di build produksi lokal (`log-1925`), dibandingkan ruang muat 128 px:

| Lebar | Tinggi kartu tanpa klik |
| --- | --- |
| 360 px | 196 px |
| 768 px | 143,5 px |
| 1024 px | 151,5 px |
| 1280 px | 151,5 px |

**Catatan `WHATSAPP_MISSING_NOTE` di 768–1023 px.**

- Tanpa nomor WA, kaki `/` memuat blok `footer-help-tablet` (judul "Bantuan" dan catatan), terlihat hanya di 768–1023 px.
- **[asumsi]** Tautan Bantuan lain tetap mulai 1024 px.
- Berkas: `web/components/catalog/catalog-contact.tsx`.

Test baru:

- Unit `catalog-layout.test.ts` "shows the missing-number note from 768 to 1023 px too, only without a number": blok memuat `hidden md:block lg:hidden` dan catatan, dan tidak ada bila nomor ada.
- E2e `public-figma-v4.spec.ts` "without a WhatsApp number the note shows once at every width…":
  - di 360, 768, 1000, dan 1280 px tepat satu catatan terlihat;
  - letaknya bilah bawah di 360, blok tablet di 768 dan 1000, kolom Bantuan di 1280;
  - bilah tersembunyi mulai 768;
  - tanpa gulir mendatar.

Tidak ada test lama yang diganti.

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| Run terarah `most-asked`, `public-figma-v4` | 53 lulus | `log-1925-fix3-targeted.txt` |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-1926-fix3-tsc-lint.txt` |
| `npm run test:all` | unit 106 / 1776 lulus, emulator 49 / 848 lulus | `log-1927-fix3-test-all.txt` |
| `npm run test:e2e` | 424 lulus, 0 gagal | `log-1928-fix3-e2e.txt` |

## Task 11 — Halaman kamar HP

Tanggal: 11 Desember 2026. Q7 dan Q12 memakai usulan bawaan (keputusan pemilik 11 Desember 2026). Asumsi (a)–(j) dicatat di `design.md` 6.5 sebelum kode; (h) dan (i) diperbarui selama pengerjaan: pil tipe tanpa AC, dan label tombol WhatsApp terlihat di bawah 768 px hanya "WhatsApp" dengan awalan khusus pembaca layar.

Berkas yang berubah:

- Baru: `web/components/catalog/room-know.tsx` ("Yang perlu diketahui"), `web/tests/room-know.test.ts`.
- Dihapus: `web/components/catalog/public-faq-link.tsx` (tidak ada pemakai lain).
- Diubah: `room-detail-view.tsx`, `room-gallery.tsx`, `whatsapp-bar.tsx`, `whatsapp-button.tsx`, `share-room.tsx`, `similar-rooms.tsx`, `kost-facts.tsx` (peta ikon diekspor), `chat-widget.tsx` (`hideLauncherBelow`, fokus kembali ke pembuka), `web/app/(public)/kamar/[code]/page.tsx` (slot `Suspense` "Yang perlu diketahui").
- Tidak berubah: `generateMetadata`, JSON-LD, templat pesan WhatsApp kamar, pencatatan klik, `/api/chat`, `docs/api-contract.md`, `kost-ml`, batas chat.

Test lama yang diganti dan padanannya:

| Test lama | Padanan baru |
| --- | --- |
| `room-detail.spec.ts` "shows the same values…" (tautan "Semua kamar" di 360 px) | Tautan bulat "Kembali ke katalog" ke `/`, tinggi ≥ 44 px |
| `room-detail.spec.ts` tinggi galeri 270 px (tiga test) | 320 px |
| `room-detail.spec.ts` "at 360x800 the navy board comes before the gallery…" | "at 360x800 the gallery comes first with round Kembali and Bagikan buttons, the white sheet overlaps it…": galeri di y = 0, tombol 44 × 44 putih, Bagikan ke `#bagikan`, lembar putih sudut 28 menumpang 28 px, urutan galeri < lembar < petak < fasilitas < lokasi < bagikan, foto pertama tetap di layar pertama (PD7) |
| `room-detail.spec.ts` "the facts are pictogram rows on a white card" | "the spec tiles: a 48 px light blue circle, the value, then the label; three without a size, four with one" |
| `room-detail.spec.ts` "the bar below 1024 px is navy … one yellow button" | "the bar below 1024 px is white with a blue price, the soft 48 px chatbot button, and the one blue WhatsApp button; no launcher" (360 dan 768) |
| `room-detail.spec.ts` "from 1024 px only the navy board sticks on the right…" | "from 1024 px only the white room card sticks on the right, with the blue WhatsApp button and the outlined chatbot button"; aturan kolom kiri/kanan tetap |
| `room-detail.spec.ts` "every status pill on the board has a light 1 px ring…" | "the status pill of the room page has no ring at 360 and 1280 px, like the catalogue card pill" |
| `public-refresh.spec.ts` "the room page keeps the accent for the WhatsApp button only" | "the room page has the blue WhatsApp button as its one fill, on a white bar with a blue price": tanpa latar aksen di `main`, tanpa `room-sign-board` |
| `responsive-public.spec.ts` papan navy sebelum galeri, bilah navy, peluncur di atas bilah (360, 768) | Galeri sebelum lembar, bilah putih, peluncur tidak ada, tombol chatbot bilah tidak menimpa tombol WhatsApp |
| `responsive-public.spec.ts` papan kanan navy (1024+) | Kartu kanan putih |
| `responsive-public.spec.ts` "the chat launcher covers no gallery control…" di 360 dan 768 | Di bawah 1024 px peluncur tidak dirender dan tombol chatbot ada di bilah; di 1024 px test lama tetap |
| `responsive-public.spec.ts` fokus keyboard: peluncur di atas bilah halaman kamar | Halaman kamar tanpa peluncur di 360 dan 768; aturan fokus tidak tertutup kepala dan bilah tetap |
| `chatbot-widget.spec.ts` "room detail widget handles kost-ml down…": peluncur di atas bilah | Tanpa peluncur; tombol chatbot bilah di kiri tombol WhatsApp membuka panel yang sama; cadangan dan 429 tetap |
| `ml-down`, `room-page` (dua test), `sample-room`, `rooms-panel` "Rp… per bulan" terlihat di 360 px | Harga terlihat di bilah (`whatsapp-bar-price`, "Rp…") dan teks `room-price` tetap "Rp… per bulan" (asumsi (e)) |
| `room-size.spec.ts` `room-price` terlihat (360 dan 1280) | Tepat satu harga terlihat: bilah di 360, kartu kanan di 1280 |
| Unit `status-pill.test.ts` "is used on the sign board only…" | "is no longer used: the room page pill has no ring…" |
| Unit `catalog-static.test.ts` label HP utuh di HTML | Label utuh setelah tag dibuang, dan awalan `sr-only` |
| Unit `catalog-static.test.ts` titik galeri `bottom-3` | `bottom-10` |
| Unit `public-link-style.test.ts` K1, minimal dua latar aksen | Minimal satu (tombol WhatsApp kamar kini biru) |

Test baru:

- Unit `room-know.test.ts` (6 test): urutan listrik, jaminan, masuk tengah bulan, sekamar berdua; topik tanpa entri dilewati; judul listrik dari profil; tanpa entri hanya butir listrik tanpa tautan; entri tanpa butir kamar hanya tautan; tanpa apa pun atau FAQ gagal dibaca tidak merender apa pun.
- E2e `public-figma-v4.spec.ts` (6 test): "Yang perlu diketahui" hanya dari entri terverifikasi dan aktif, letaknya antara fasilitas dan lokasi; tanpa entri tidak ada bagian dan tautan; kamar tanpa ukuran, kamar mandi, dan fasilitas; peluncur tidak ada di 360 dan 768, tombol bilah membuka panel, Escape mengembalikan fokus ke tombol bilah, peluncur ada di 1280; tepat satu `wa.me` di `main` dan satu tautan berkode kamar di 360 dan 1280, baris terakhir pesan tautan kamar; `<title>`, meta, kanonik, dan JSON-LD sama persis dengan dan tanpa "Yang perlu diketahui".
- E2e `responsive-public.spec.ts` tanpa `ML_BASE_URL`: tidak ada tombol chatbot di bilah 360 px, tombol WhatsApp tetap, satu `wa.me`.

Kegagalan selama pengerjaan:

- Run unit pertama (`log-1929`) gagal 4: `public-link-style` K1, `catalog-static` "is a plain link to wa.me…" dan "gives 8 photos…", `status-pill` "is used on the sign board only…". Test diganti seperti tabel; diff di `log-1935`.
- Test baru `room-know` gagal sekali karena `&` ditulis `&amp;` di HTML; diperbaiki di test sebelum log disimpan (`log-1930` lulus).
- Run terarah pertama (`log-1933`) gagal 3:
  - `public-figma-v4` "exactly one wa.me link…": dua `wa.me` di halaman, karena kaki memuat tautan umum "Tanya pengelola" (tersembunyi di bawah 1024 px). Test dibatasi ke `main` dan tautan berkode kamar.
  - `room-detail` "at 360x800 the gallery comes first…": lembar menumpang 18 px, bukan 28. Penyebab: `space-y-2.5` galeri memberi jarak 10 px di bawah foto walau thumbnail tersembunyi. Kode diperbaiki menjadi `md:space-y-2.5`.
  - `room-detail` "the bar below 1024 px is white…": pemeriksa lebar 360 px dipakai juga di 768. Test memakai lebar layar masing-masing.
- Gerbang e2e pertama (`log-1938`) gagal 7: `chatbot-widget` "room detail widget handles kost-ml down…", `ml-down` "pages and routes keep working…", `room-page` "shows the room, its price…" dan "a new price shows…", `room-size` "a room without a size…", `rooms-panel` "shows the stored room…", `sample-room` "the sample room written by the script…". Penyebab: test memakai peluncur di halaman kamar 360 px atau mencari "Rp… per bulan" yang kini hanya di bilah. Harga bilah diberi `data-testid="whatsapp-bar-price"`; test diganti seperti tabel; diff di `log-1941`. Run ulang terarah `log-1939` (gagal 1, `room-size` di 1280 px, diperbaiki) dan `log-1940` lulus.

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| Unit penuh setelah perbaikan | 1782 lulus | `log-1932-v4-task11-unit.txt` |
| Run terarah kedua | 89 lulus | `log-1934-v4-task11-e2e-targeted-2.txt` |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-1942-v4-task11-tsc-lint.txt` |
| `npm run test:all` | unit 107 / 1782 lulus, emulator 49 / 848 lulus | `log-1943-v4-task11-test-all.txt` |
| `npm run test:e2e` | 430 lulus, 0 gagal | `log-1944-v4-task11-e2e.txt` |

## Task 12 — Widget chat: tampilan v4

Tanggal: 11 Desember 2026. Q8, Q9, Q11, dan Q12 memakai usulan bawaan (keputusan pemilik 11 Desember 2026). Asumsi (a)–(j) dicatat di `design.md` 6.6 sebelum kode; (e) disesuaikan selama pengerjaan menjadi varian Garis yang sama dengan `publicButtonClass` (`outline`: tepi dan teks `primary`).

Berkas yang berubah: `web/components/catalog/chat-widget.tsx` (tampilan saja), `web/lib/chat-text.ts` (fungsi tampilan `chatReplyBadgeTone`), `web/app/globals.css` (`@keyframes chat-dot` di dalam `prefers-reduced-motion: no-preference`). Tidak berubah: `/api/chat`, `docs/api-contract.md`, `kost-ml`, batas chat, teks jawaban, antrean klik R13.1, pemanasan sekali per 30 detik, wilayah `aria-live`, jebakan fokus, dan Escape.

Test lama yang diganti dan padanannya:

| Test lama | Padanan baru |
| --- | --- |
| Unit `chat-widget.test.ts` "gives the launcher a navy fill with a 2 px white edge (R9.1)" | "gives the closed launcher the outlined look and the open one a navy fill, 56 px round" |
| Unit "makes the header a navy sign … (R9.2)" | "makes the header blue with a white title, a white underlined link, and a 44 px close button" |
| Unit "uses navy user bubbles, outlined 6 px question pills, and an ink send button (R9.3, R9.4)" | "uses blue user bubbles, white chatbot bubbles, wrapping text, outlined 6 px pills, and a 48 px round send button" |
| Unit "writes the WhatsApp option as an ink underlined link … (R9.5)" | "writes the WhatsApp option as a strong blue underlined link and the prominent one as the outlined medium button" |
| `public-refresh.spec.ts` "at N px the launcher is navy with a white edge, the header is a navy sign, … the send button is ink" (360, 768, 1280) | "at N px the launcher is outlined and turns navy when open, the header is blue, the open panel has no accent fill, and the send button is soft when empty and blue with text" |
| `responsive-public.spec.ts` gelembung pengunjung navy | Gelembung pengunjung `primary` teks putih |
| `chatbot-widget.spec.ts` "conversation reply types…" warna tautan opsi WhatsApp `ink` | Warna `primary-strong`; tanpa tepi dan minimal 44 px tetap |

Test unit "has no accent fill, accent text, or accent edge anywhere" tetap tanpa perubahan.

Test baru:

- Unit `chat-widget.test.ts`: kirim hanya `disabled` selama mengirim; warna lencana per jenis jawaban dan avatar bot di sapaan, jawaban, dan status memuat; titik memuat hanya bergerak di dalam `prefers-reduced-motion: no-preference`.
- E2e `public-figma-v4.spec.ts` (4 test):
  - di 360 px sapaan dan pesan panjang tanpa spasi tidak keluar dari panel; tombol tutup 44 × 44; avatar 28 px; lencana "Jawaban cadangan" biru muda; WhatsApp `prominent` Garis minimal 44 px;
  - tombol kirim saat kosong tetap aktif dan memunculkan "Tulis pertanyaan lebih dulu.";
  - status memuat dengan tiga titik dan teks, `role="status"`; titik bergerak tanpa reduced-motion dan diam (`animation-name: none`) dengan reduced-motion.

Kegagalan selama pengerjaan:

- Run terarah pertama (`log-1946`) gagal 5:
  - `public-refresh` "at 360/768/1280 px the launcher is outlined…": test mengharap tepi `1.5px`, sedangkan Chromium menggambar 1,5 px sebagai `1px` pada rasio piksel 1. Test kini menerima `1px` atau `1.5px`.
  - `chatbot-widget` "conversation reply types, pills, and tab memory at 360x780" dan "at 1280x800": warna tautan opsi WhatsApp masih diharap `ink`. Test diganti ke padanan v4 (`primary-strong`).
  - Diff kedua berkas test di `log-1948`. Run ulang `log-1947`: 64 lulus.

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| Unit terarah | 28 lulus | `log-1945-v4-task12-unit-targeted.txt` |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-1949-v4-task12-tsc-lint.txt` |
| `npm run test:all` | unit 107 / 1785 lulus, emulator 49 / 848 lulus | `log-1950-v4-task12-test-all.txt` |
| `npm run test:e2e` run 1 | 433 lulus, 1 gagal (lihat di bawah) | `log-1951-v4-task12-e2e.txt` |
| `npm run test:e2e` run 2, tanpa perubahan | 434 lulus, 0 gagal | `log-1952-v4-task12-e2e-rerun.txt` |

Kegagalan run 1 (`log-1951`): `room-page.spec.ts` "not-found page for unknown, draft, and inactive rooms (17.3) › /kamar/E2E-DRAF for the WhatsApp crawler". Pola `/Rp\d/` cocok dengan kunci acak di muatan RSC Next.js (`"Rp5b95…"`), bukan dengan harga; halaman tidak ditemukan tidak memuat harga. Test tidak diubah dan kode tidak diubah; run 2 lulus. Pola test ini bisa gagal lagi secara acak bila kunci acak kebetulan diawali "Rp" dan angka. Itu temuan terbuka, tidak diperbaiki di Task 12.

## Task 13 — Widget chat: pemberitahuan batas dan kartu "Kamar terkait"

Tanggal: 11 Desember 2026. Q2 jawaban A dan Q10 usulan bawaan (keputusan pemilik 11 Desember 2026). Asumsi (a)–(e) dicatat di `design.md` 6.6 sebelum kode. Tidak ada perubahan pada `/api/chat`, `docs/api-contract.md`, `kost-ml`, atau batas chat; widget hanya mulai membaca `error.code` yang sudah ada di kontrak 2.2.

Berkas yang berubah: `web/lib/chat-text.ts` (`CHAT_LIMIT_TITLE`, `CHAT_LIMIT_CODES`, `chatErrorKind`, `CHAT_ROOM_CARD_ACTION`), `web/components/catalog/chat-widget.tsx` (kartu batas, kartu kamar terkait), `web/tests/chat-widget.test.ts`, `web/e2e/chatbot-widget.spec.ts`.

Catatan cara kerja: dua baris baru di `chat-text.ts` (komentar dan `CHAT_ROOM_CARD_ACTION`) disisipkan lewat satu perintah `sed` dengan `\n`, bukan lewat alat Edit. Itu menyimpang dari aturan `CLAUDE.md` bagian 2 untuk isi lebih dari satu baris. Isinya diperiksa di `git diff` sebelum commit.

Test lama yang diganti dan padanannya:

| Test lama | Padanan baru |
| --- | --- |
| `chatbot-widget.spec.ts` "room detail widget handles kost-ml down fallback and 429 quota limit…": batas harian tampil di `chat-error` | Batas harian tampil di `chat-limit-notice` (`role="alert"`) dengan judul "Batas chat hari ini tercapai", pesan server, tombol WhatsApp Garis; tanpa `chat-error`; kolom tulis dan tombol kirim tetap aktif |

Test baru:

- Unit `chat-widget.test.ts` (3 test): `chatErrorKind` memberi `"limit"` hanya untuk 429 dengan `RATE_LIMITED` atau `CHAT_DAILY_LIMIT_REACHED`, dan `"error"` untuk 429 tanpa kode yang dikenal, 503, 400, dan galat jaringan; kartu batas berisi ikon jam, judul, `error.message`, dan tombol WhatsApp, serta tidak ada `disabled` selain selama mengirim; kartu kamar terkait menaut ke `/kamar/{code}` tanpa harga, ukuran, atau tipe.
- E2e `chatbot-widget.spec.ts`:
  - "the visitor limit (429 RATE_LIMITED) shows the limit notice…": cookie `visitor` UUID buatan dan hitungan pengunjung diisi sampai batas 100 di emulator; kartu batas tampil dengan pesan per pengunjung; pesan berikutnya tetap dikirim dan tetap dijawab 429.
  - "a network failure keeps the error box without the limit title".
  - Test percakapan yang ada kini juga memeriksa kartu kamar terkait: satu kartu per kode, teks "Kamar E2E-CHAT-01" dan "Lihat kamar", tanpa "Rp", minimal 64 px, kotak ikon 52 px.

Kegagalan selama pengerjaan: tidak ada. Run terarah pertama lulus.

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| Unit terarah | 23 lulus | `log-1953-v4-task13-unit-targeted.txt` |
| Run terarah `chatbot-widget`, `public-figma-v4`, `public-refresh`, `responsive-public`, `kost-faq` | 137 lulus | `log-1954-v4-task13-e2e-targeted.txt` |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-1955-v4-task13-tsc-lint.txt` |
| `npm run test:all` | unit 107 / 1788 lulus, emulator 49 / 848 lulus | `log-1956-v4-task13-test-all.txt` |
| `npm run test:e2e` | 436 lulus, 0 gagal | `log-1957-v4-task13-e2e.txt` |

## Task 14 — Halaman kamar desktop

Tanggal: 11 Desember 2026. Frame `65:74` Desktop · Halaman kamar di halaman Figma "◆ v4 Biru · Layar tambahan (bagian 9)", disetujui pemilik 11 Desember 2026 bersama penyesuaiannya. `requirements.md` (R14.6, R15.13, Q12, R17.1) dan `design.md` (bagian 5, 6.6, 9, 9.1 (a)–(j)) diperbarui sebelum kode. Teks frame tidak disalin; harga, alamat, tipe, dan URL bagikan berasal dari data dan konfigurasi.

Berkas yang berubah:

- `web/components/catalog/room-detail-view.tsx`: grid desktop enam baris, `room-back-link` menggantikan `room-breadcrumb` (konstanta `ALL_ROOMS_LABEL` dihapus), tombol Bagikan di foto mulai 1024 px, kartu kamar (tanggal sebelum garis `room-card-rule` dan harga), petak spesifikasi mendatar, `room-gallery-area`, `ChatWidget hideLauncher`.
- Baru `web/components/catalog/back-link.tsx` (`BackLink`, dipakai juga Task 15).
- `web/components/catalog/room-gallery.tsx` (sudut 24, gambar kecil 96 px, tepi terpilih `primary`), `share-room.tsx` (QR 160 px bertepi), `site-location.tsx` (varian `desktopTwoColumn` dihapus).
- `web/components/catalog/chat-widget.tsx` (`hideLauncher` menggantikan `hideLauncherBelow`), `catalog-contact.tsx` (`CatalogFooter` dengan `anchorBase` dan `floatingSpace`).
- `web/app/(public)/kamar/[code]/page.tsx` (kaki navy dalam `Suspense` sendiri).
- Test: `web/e2e/public-figma-v4.spec.ts`, `room-detail.spec.ts`, `responsive-public.spec.ts`, `web/tests/chat-widget.test.ts`, `catalog-layout.test.ts`.

Test lama yang diganti dan padanannya:

| Test lama | Padanan baru |
| --- | --- |
| `public-figma-v4.spec.ts` Task 11 "no launcher below 1024 px … the launcher shows at 1280 px" | Bagian akhir menjadi "no launcher at 1280 px either": widget terpasang, `chat-widget-toggle` 0 |
| `room-detail.spec.ts` "from 1024 px only the white room card sticks on the right…": peluncur terlihat; fakta dan Bagikan di kolom kiri; lingkaran di atas nilai | Peluncur 0; kanan tetap hanya kartu kamar; spesifikasi selebar grid di bawah galeri; Lokasi di kiri dan Bagikan di sebelah kanannya, sejajar atas; lingkaran di kiri nilai |
| `responsive-public.spec.ts` "match layout rules" 1024/1280/1920: remah roti `"Semua kamar"` / `"CONTOH-01"` | `room-back-link` berteks `"Kembali ke katalog"` ke `/` |
| idem: peluncur terlihat mulai 1024 px | Peluncur 0; `header-chatbot-button` dan `room-chatbot-button` terlihat |
| idem: input tautan Bagikan `>= lebar kartu - 40` | `>= lebar kartu - 48` (bantalan kartu 24 px mulai 1024 px, frame `65:303`) |
| idem (D3): tombol Maps paling jauh 24 px di bawah alamat | Peta di bawah alamat, tombol Maps paling jauh 24 px di bawah peta (kartu Lokasi satu kolom seperti Beranda) |
| `responsive-public.spec.ts` "the chat launcher covers no gallery control … at 1024x768 (R7.7)": pemeriksaan tumpang tindih saat menggulir | Di semua ukuran: widget terpasang, peluncur 0, tombol chatbot bilah (`< 1024`) atau kartu (1024) terlihat; pemeriksaan gulir dihapus karena tidak ada peluncur |
| `responsive-public.spec.ts` "the chat launcher covers no fact tile or control of the room grid at 1024x768/1280x800 (R13.8)" | "no chat launcher over the room grid at …: the room page renders none (R13.8, R14.6)": peluncur 0, tombol kepala dan kartu terlihat |

Test baru:

- E2e `public-figma-v4.spec.ts` describe "room page on desktop (Task 14, Figma 65:74)":
  - di 1280: urutan baris (tautan kembali 44 px ke `/`, tanpa remah roti; galeri dan kartu sejajar atas; hanya tombol Bagikan 44 px di foto ke `#bagikan`; garis dan harga `"Rp123.456 per bulan"`; empat petak satu baris selebar grid; fasilitas dan "Yang perlu diketahui" berdampingan; Lokasi dan Bagikan berdampingan; kaki dengan `/#kamar` dan `/#status-kamar`);
  - di 1024, 1280, 1920: tepat satu tombol berisi biru (`whatsapp-button`), peluncur 0, tanpa gulir mendatar;
  - di 1280: tombol kepala dan tombol kartu membuka panel, Escape menutup dan fokus kembali ke pembukanya.
- Unit `chat-widget.test.ts`: `hideLauncher` tanpa syarat lebar dan dipakai halaman kamar. Unit `catalog-layout.test.ts`: `anchorBase="/"` memberi `/#…`, `floatingSpace={false}` memberi `pb-10`; halaman kamar merender kaki dalam `Suspense` sendiri.

Kegagalan selama pengerjaan:

- Run terarah pertama (`log-1960`): 9 gagal.
  - `public-figma-v4.spec.ts:854` (test baru): kamar contoh tanpa foto tidak punya `gallery`; diperbaiki dengan `room-gallery-area` di kode dan test.
  - `responsive-public.spec.ts:239` di 1024/1280/1920, `:562` di 1024, `:632` di 1024/1280, `room-detail.spec.ts:870`: peluncur yang diharapkan terlihat. Diganti sesuai tabel di atas.
  - `public-figma-v4.spec.ts:435` (ajakan survei, Beranda 360): kotak `share-catalog` belum ada saat dibaca. Tanpa perubahan apa pun lulus di run berikutnya (`log-1961`, `log-1963`); dicatat sebagai tidak stabil.
- Run kedua (`log-1961`): `responsive-public.spec.ts:239` di 1024/1280/1920 gagal pada lebar input Bagikan; run ketiga (`log-1962`) gagal pada D3 tombol Maps. Keduanya diganti sesuai tabel.
- Diff test yang diubah sesudah gagal: `log-1970-v4-task14-test-diff-after-failure.txt`.

Perbedaan frame `65:74` yang sengaja tidak diikuti:

- Pil peluncur "Tanya chatbot" tidak dirender (keputusan pemilik, R14.6).
- URL di kartu Bagikan dibuat dari `PUBLIC_BASE_URL`, bukan URL frame; tombol frame "Bagikan" tetap tombol salin `"Salin tautan"`, tanpa Web Share API.
- Catatan "Tanyakan dulu…" hanya untuk kamar belum terkonfirmasi (C21).
- `"Kamar lain yang mirip"` tetap ada sesudah Lokasi dan Bagikan.
- Judul bagian tetap berpiktogram `PanelTitle`.
- Tombol geser galeri tetap untuk mouse dan keyboard.
- Tautan "Kamar" di kepala tidak ditandai aktif.
- Jarak kolom grid 32 px, bukan 24 px.
- Lokasi memakai kartu satu kolom Beranda (judul, alamat, peta 16:7, tombol), bukan peta di atas alamat setinggi 240 px.

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| Unit penuh sesudah kode | 1789 lulus | `log-1959-v4-task14-unit-first.txt` |
| Run terarah 1 (9 berkas) | 196 lulus, 9 gagal | `log-1960-v4-task14-e2e-targeted.txt` |
| Run terarah 2 (3 berkas) | 93 lulus, 3 gagal | `log-1961-v4-task14-e2e-targeted-2.txt` |
| Run terarah `responsive-public` "match layout rules" | 2 lulus, 3 gagal | `log-1962-v4-task14-e2e-responsive.txt` |
| Run terarah 3 (10 berkas) | 232 lulus | `log-1963-v4-task14-e2e-targeted-3.txt` |
| Run terarah 4 sesudah peta 16:7 (5 berkas) | 124 lulus | `log-1964-v4-task14-e2e-targeted-4.txt` |
| Unit terarah | 41 lulus; 24 lulus | `log-1965-v4-task14-unit-targeted.txt`, `log-1966-v4-task14-unit-chat.txt` |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-1967-v4-task14-tsc-lint.txt` |
| `npm run test:all` | unit 107 / 1792 lulus, emulator 49 / 848 lulus | `log-1968-v4-task14-test-all.txt` |
| `npm run test:e2e` | 439 lulus, 0 gagal | `log-1969-v4-task14-e2e.txt` |

## Task 15 — `/biaya-dan-aturan` HP dan desktop

Tanggal: 11 Desember 2026. Frame `66:167` HP · Biaya & aturan dan `66:301` Desktop · Biaya & aturan, disetujui pemilik 11 Desember 2026. Asumsi (a)–(j) dicatat di `design.md` 9.2 sebelum kode. Isi FAQ, urutan topik, dan semua teks tetap dari data dan kode; teks frame tidak disalin.

Berkas yang berubah:

- `web/components/catalog/public-faq-view.tsx`: `BackLink`, blok judul `faq-heading` menggantikan `faq-sign-board`, tautan topik Lembut / kartu putih 260 px, panel v4, kartu tanya `faq-ask` di kolom kanan desktop, keadaan kosong bersama kartu tanya.
- `web/components/catalog/ask-manager-link.tsx`: tombol Biru Besar dari `publicButtonClass`, tanpa kuning.
- `web/components/catalog/catalog-header.tsx`: `context="faq"`, `aria-current="page"` dan gaya biru 600 untuk "Biaya & aturan".
- `web/app/(public)/biaya-dan-aturan/page.tsx`: kepala `context="faq"`, kaki navy (`FaqFooter`, `anchorBase="/"`), `pb-24` di `main` diganti `pb-10`/`lg:pb-16` karena kaki memberi ruang peluncur.
- Test: `web/tests/faq.test.ts`, `catalog-static.test.ts`, `public-link-style.test.ts`, `web/e2e/kost-faq.spec.ts`, `public-refresh.spec.ts`, `responsive-public.spec.ts`.

Test lama yang diganti dan padanannya:

| Test lama | Padanan baru |
| --- | --- |
| `faq.test.ts` "renders grouped verified entries…": `faq-sign-board` bergaya `on-sign bg-sign` | `faq-heading` tanpa latar, tanpa `bg-sign`/`on-sign`; piktogram `primary-soft`/`primary-strong`; hitungan piktogram tetap (topik + 1) |
| `catalog-static.test.ts` "keeps one look, the accent fill, used by the FAQ page only" | "keeps one look, the blue Biru button, used by the FAQ page only": `bg-primary text-surface min-h-12`, tanpa `bg-accent`; larangan prop varian katalog dipersempit ke `variant?:`/`"catalog"`/`CATALOG_CLASS` karena `publicButtonClass({ variant })` kini dipakai |
| `public-link-style.test.ts` "never put white text on the accent fill…": batas bawah "paling sedikit satu latar aksen di komponen" | Tidak ada latar aksen tersisa di komponen (`fills` kosong); aturan teks `ink` dan tepi `ink` tetap untuk latar aksen yang muncul lagi; satu baris membuktikan pemindai masih mengenali `bg-accent` |
| `kost-faq.spec.ts:239` "is laid out in the public style: navy board, outlined topic links, pictogram panels, one accent in the ask block" | "is laid out in the v4 look…" di 360 dan 1280: tautan kembali `primary-strong` 44 px, blok judul tanpa latar, label `ink-3`, H1 `ink` 30/36 px; tautan topik ≥ 44 px, `href="#topik-…"`, tanpa `aria-current`, Lembut di HP dan bening di desktop; panel putih dengan piktogram `primary-soft`; catatan desainer tidak ada; tepat satu tombol isi ("Tanya pengelola" biru); "Lihat semua kamar" Garis; kaki ada; mulai 1024 kepala `aria-current="page"` biru, kaki `/#kamar`, kartu topik putih 260 px menempel, kartu tanya di kolom kanan di bawah panel |
| `kost-faq.spec.ts:332` "keeps the empty state in the public style (R8.5)": tombol garis `control-line`, `faq-sign-board` terlihat | "keeps the empty state in the v4 look": tombol Garis (tepi `primary`), `faq-heading` terlihat, `faq-sign-board` 0 |
| `public-refresh.spec.ts:720` "on /biaya-dan-aturan the label sits on the navy board…": label `#C9D6E8`, papan `sign`, tombol aksen | Label `ink-3`, `faq-sign-board` 0, `faq-heading` tanpa latar, kartu putih, tombol biru `#2563EB` |
| `public-refresh.spec.ts:835` "on /biaya-dan-aturan at 1280 px it keeps the accent (R8.4)" | "on /biaya-dan-aturan at 1280 px it is the blue Biru button" |
| `responsive-public.spec.ts:840` penanda siap `faq-sign-board` | penanda siap `faq-heading` |

`kost-faq.spec.ts:446` (keadaan gagal) tidak diubah di task ini; keadaan gagal dirombak di Task 17.

Test baru: unit `faq.test.ts` "keeps the topic links plain anchors without an active state, and the ask button blue (Task 15)": tautan topik tanpa `aria-current` dan berkelas Lembut, catatan desainer tidak dirender, berkas tanpa `"use client"`, `IntersectionObserver`, `addEventListener`, atau `useEffect`, dan tepat satu `bg-primary text-surface`.

Kegagalan selama pengerjaan:

- Unit penuh pertama (`log-1971`): 2 gagal, `catalog-static.test.ts` "keeps one look, the accent fill…" dan `public-link-style.test.ts` "never put white text on the accent fill…". Keduanya menguji kuning yang memang diganti; diganti sesuai tabel. Unit terarah berikutnya (`log-1972`) gagal 1 karena larangan `variant` terlalu luas; dipersempit (`log-1973` lulus).
- Run terarah e2e (`log-1974`): 1 gagal, `public-refresh.spec.ts:835` "on /biaya-dan-aturan at 1280 px it keeps the accent (R8.4)"; diganti sesuai tabel (`log-1975` lulus).
- Diff test yang diubah sesudah gagal: `log-1979-v4-task15-test-diff-after-failure.txt` (berkas `public-refresh.spec.ts` di diff itu juga memuat penggantian `:720` yang direncanakan sebelum run).

Pemeriksaan tampilan: tangkapan 360 dan 1280 dengan entri FAQ contoh di emulator, dibuat lewat berkas uji sementara yang dihapus sesudahnya dan tidak di-commit (`F:\kost-scratch\t15-faq-360.png`, `t15-faq-1280.png`).

Perbedaan frame yang sengaja tidak diikuti:

- Topik pertama di kartu desktop tidak ditandai aktif; tidak ada pelacak gulir (keputusan pemilik).
- "Topik berikutnya memakai panel yang sama." tidak dirender (catatan desainer).
- Kaki navy ditambahkan, walau frame tanpa kaki (keputusan pemilik).
- Label "Topik (N)" tetap dari kode.
- Pil peluncur chat tetap ada di halaman ini (R15.13).

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| Unit penuh sesudah kode | 1791 lulus, 2 gagal | `log-1971-v4-task15-unit-first.txt` |
| Unit terarah | 21 lulus, 1 gagal; lalu 22 lulus | `log-1972-v4-task15-unit-targeted.txt`, `log-1973-v4-task15-unit-targeted-2.txt` |
| Run terarah e2e (8 berkas) | 194 lulus, 1 gagal | `log-1974-v4-task15-e2e-targeted.txt` |
| Run terarah `public-refresh`, `kost-faq` | 66 lulus | `log-1975-v4-task15-e2e-targeted-2.txt` |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-1976-v4-task15-tsc-lint.txt` |
| `npm run test:all` | unit 107 / 1793 lulus, emulator 49 / 848 lulus | `log-1977-v4-task15-test-all.txt` |
| `npm run test:e2e` | 439 lulus, 0 gagal | `log-1978-v4-task15-e2e.txt` |

## Task 16 — Lebar 768, 1024, dan 1920

Tanggal: 11 Desember 2026. Frame disetujui pemilik 11 Desember 2026: Beranda `72:73` (1280, dasar terkoreksi), `72:533` (1024), `72:929` (1920), `73:620` (768); Halaman kamar `72:1489` (1024), `72:1331` (1920), `74:730` (768). Asumsi frame pemilik dan pelaksanaan (a)–(i) dicatat di `design.md` 9 dan 9.5 sebelum kode. Teks, harga, alamat, dan data "Paling banyak ditanyakan" di frame tidak disalin.

Berkas yang berubah:

- Lebar isi `lg:max-w-[1184px]` (isi 960 di 1024, 1120 di tengah mulai 1184): `web/app/(public)/page.tsx`, `web/app/(public)/kamar/[code]/page.tsx`, `web/app/(public)/biaya-dan-aturan/page.tsx`, `web/components/catalog/catalog-header.tsx`, `web/components/catalog/catalog-contact.tsx`.
- Beranda mulai 1024 px grid 12 kolom berjarak 24, baris berjarak 64: `page.tsx`, `catalog-rooms.tsx` (daftar 8 + info 4, grid status 8, bagian lain 12, kartu "Cari kamar" menumpang 56 px).
- `catalog-hero.tsx`: ilustrasi hanya mulai 1280 px; kartu listrik di atas "Mulai dari"; kedua kartu rata kanan di 1024–1279.
- `room-card.tsx`: foto 260 × 260 di 1024–1279, 340 × 260 mulai 1280; `sizes` ikut.
- `status-grid.tsx`: petak tetap 51 × 44 berjarak 6 di 1024, 54 × 44 berjarak 8 mulai 1280.
- `catalog-contact.tsx`: kaki desktop kolom nama mengisi sisa, dua kolom tautan rapat berjarak 48.
- `room-filter-form.tsx`: "Cari kamar" Garis sampai 1023 px, Biru mulai 1024.
- `room-detail-view.tsx`, `room-gallery.tsx`, `similar-rooms.tsx`: halaman kamar 768–1023 memakai susunan HP (galeri selebar layar 16:10 dengan titik, tanpa gambar kecil; lembar menumpang 28 px; kartu bertumpuk).
- Test: `web/e2e/public-figma-v4.spec.ts`, `web/e2e/responsive-public.spec.ts`, `web/tests/catalog-layout.test.ts`, `catalog-loading.test.ts`, `catalog-static.test.ts`, `room-card.test.ts`, `room-filter-view.test.ts`.
- Dokumen: `design.md` 5, 9, 9.5; `requirements.md` R17.1; `tasks.md`; `docs/tampilan.md`.

Test lama yang diganti dan padanannya. Salinan sebelum diubah: `F:\kost-scratch\t16-before\`.

Diganti sebelum run (susunan memang diubah task ini):

| Test lama | Padanan baru |
| --- | --- |
| `catalog-layout.test.ts` grid `8fr/4fr` berjarak 32 | 12 kolom `lg:gap-x-6 lg:gap-y-16`, rentang per bagian |
| `catalog-layout.test.ts` Lokasi 8/12 + tanya-jawab 4/12 | Lokasi 6/12 + tanya-jawab 6/12, tanpa tanya-jawab Lokasi 12 |
| `catalog-loading.test.ts` kelas memuat | `lg:col-span-12` |
| `room-card.test.ts` foto 340 mulai 1024 | 260 di `lg`, 340 di `xl`, `sizes` baru |

Diganti sesudah gagal (diff di `log-2000b-v4-task16-test-diffs-after-failure.txt`):

| Test lama | Gagal di | Padanan baru |
| --- | --- | --- |
| `catalog-static.test.ts` "RoomGallery dots on the photo …": titik `md:hidden`, kotak `relative` tanpa margin | `log-1996` | titik `lg:hidden` (tampil di 768), kotak `relative -mx-5 md:-mx-6 lg:mx-0` |
| `room-filter-view.test.ts` "catalogue page filter isolation …": kelas `CatalogShare` lama | `log-1996` | `md:col-span-2 lg:col-span-12` |
| `responsive-public.spec.ts:239` (5 ukuran): `sizes` 340 mulai 1024 | `log-1998` | `sizes` 340 mulai 1280, 260 mulai 1024 |
| `responsive-public.spec.ts:239`: foto kartu `[340, 260]` di semua `>= 1024` | `log-1998` | `[260, 260]` di 1024–1279, `[340, 260]` mulai 1280 |
| `responsive-public.spec.ts:239` 768 halaman kamar: gambar kecil terlihat | ditulis bersama perbaikan di atas | galeri selebar layar, gambar kecil tersembunyi, titik terlihat |

Test baru Task 16 yang gagal di run pertama (`log-1998`): "room page at 768 px …" memeriksa teks tombol WhatsApp dengan `toHaveText`, padahal label pendek HP ada di DOM dan disembunyikan mulai 768 px. Diganti: label penuh terlihat dan label pendek tersembunyi.

Test baru (`public-figma-v4.spec.ts`, describe "widths 768, 1024, and 1920 (public-figma-v4 Task 16)", 10 test):

- Beranda 1024/1280/1920: banner 960/1120 di tengah, kepala dan kaki sama x; ilustrasi hanya mulai 1280; listrik di atas harga; foto kartu 260/340 × 260; petak 51/54 × 44; info 4/12 dan daftar 8/12 berjarak 24; Lokasi dan tanya-jawab 6/12 sejajar; jarak baris 64; kartu cari menumpang 56; tanpa gulir mendatar.
- Beranda 768: "Cari kamar" Garis putih, tanpa tombol isi di layar pertama, tanpa navigasi jangkar, kartu setengah lebar, info tersembunyi, grid 8 kolom, 4 fakta sejajar, Lokasi 720 lalu tanya-jawab 3 entri, peluncur 56 × 56, tanpa kolom tautan kaki.
- Halaman kamar 768: tanpa kepala, galeri x 0 lebar 768 tinggi 480 (16:10), lembar menumpang 28, 4 petak fakta sejajar, "Yang perlu diketahui"/Lokasi/Bagikan bertumpuk 720 px, label bilah penuh, bilah di dasar layar, tanpa peluncur.
- Halaman kamar 1024/1920: galeri 7/12 dan kartu 5/12 berjarak 32, isi 960/1120 di tengah.
- `/biaya-dan-aturan` 768/1024/1920 **[asumsi]**: tanpa gulir mendatar, lebar `main` bersama.

Pemeriksaan tampilan: tangkapan `katalog-1024x768.png` dan `contoh-01-768x1024.png` dari run `log-1999` dilihat dan dibandingkan dengan `72:533` dan `74:730`; tangkapan Figma tidak disimpan.

Perbedaan frame yang sengaja tidak diikuti:

- Rasio galeri 768 tetap 16:10 (keputusan pemilik).
- Posisi peluncur chat di frame diabaikan; peluncur tetap mengambang dan tidak dirender di halaman kamar.
- `/biaya-dan-aturan` dan panel chat di 768/1024/1920 hanya mengikuti lebar isi **[asumsi]**.
- Tombol geser galeri di 768 tetap ada (keputusan Task 14 (c)); frame 768 tidak menggambarnya.
- Lebar per baris desktop mengikuti grid 12 kolom: frame `776/320` dan `716/380` (1920) berbeda sampai sekitar 40 px dari 8/4 kolom.
- Kode kamar panjang (misalnya data contoh `CONTOH-01`) terpotong elipsis di petak 51/54 px; nama aksesibel tetap lengkap. Frame memakai kode pendek.
- Teks, angka, dan alamat frame tidak disalin.

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| `npx tsc --noEmit` + unit pertama | tsc 0; unit gagal 2 (test lama di atas) | `log-1996-task16-unit.txt` |
| Unit sesudah penggantian | 108 / 1801 lulus | `log-1997-task16-unit.txt` |
| Run terarah e2e (12 berkas) | 265 lulus, 6 gagal (test di atas) | `log-1998-task16-e2e-targeted.txt` |
| Run terarah ulang (2 berkas) | 84 lulus | `log-1999-task16-e2e-targeted2.txt` |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-2000-v4-task16-tsc-lint.txt` |
| `npm run test:all` | unit 108 / 1801 lulus, emulator 49 / 848 lulus | `log-2001-v4-task16-test-all.txt` |
| `npm run test:e2e` | 456 lulus, 0 gagal | `log-2002-v4-task16-e2e.txt` |

## Task 17 — Status memuat, gagal, dan tidak ditemukan

Tanggal: 11 Desember 2026. Frame `67:238` HP · memuat (Beranda), `67:306` HP · gagal (halaman kamar), dan `67:339` HP · tidak ditemukan, disetujui pemilik 11 Desember 2026. Asumsi (a)–(f) dicatat di `design.md` 9.3 sebelum kode. Teks tetap dari kode; teks gagal lama dipecah menjadi judul dan isi tanpa mengubah kata.

Berkas yang berubah:

- `web/components/catalog/page-state-card.tsx` (baru): `PageStateCard` (kartu putih sudut 20, lingkaran info 48 px `primary-soft`, judul `h1`/`h2`, isi, "Muat ulang" berupa `<a href>` biasa selebar kartu, `BackLink`) dan `LoadingLine` (baris `role="status"` dengan ikon diam).
- `web/components/ui/icons.tsx`: `LoadingIcon` (lingkaran setengah, tanpa animasi).
- `web/app/(public)/kamar/[code]/page.tsx`: `room-failed` memakai `PageStateCard`; `RoomLoading` memakai `LoadingLine`; kepala HP tampil saat `room-failed` ada (`[body:has([data-testid=room-failed])_&]:block`).
- `web/app/(public)/kamar/[code]/not-found.tsx`: kepala `context="room"`, lalu `PageStateCard` tanpa "Muat ulang" (`room-not-found-card`).
- `web/app/(public)/biaya-dan-aturan/page.tsx`: `public-faq-failed` memakai `PageStateCard`; `FaqPageLoading` memakai `LoadingLine`.
- `web/components/catalog/catalog-rooms.tsx`: `CatalogLoading` (baris status, kerangka diam `aria-hidden` kartu cari dan dua kartu kamar, di dalam `min-h-[100svh]` yang sama); `catalog-failed` memakai `PageStateCard` dengan `h2`; `CATALOG_FAILED_TEXT` kini gabungan `CATALOG_FAILED_TITLE` dan `CATALOG_FAILED_BODY`.
- `web/components/catalog/most-asked-rooms.tsx`: `MostAskedLoading` kartu putih `min-h-32` dengan `LoadingLine`.
- Test: `web/tests/page-state-card.test.ts` (baru), `catalog-loading.test.ts`, `most-asked-view.test.ts`, `web/e2e/public-figma-v4.spec.ts`, `room-detail.spec.ts`, `kost-faq.spec.ts`, `most-asked.spec.ts`.
- Dokumen: `design.md` 9.3, `tasks.md`, `docs/tampilan.md`.

Test lama yang diganti dan padanannya:

| Test lama | Padanan baru |
| --- | --- |
| `catalog-loading.test.ts` "is the same status message, keeping at least one screen for the list" (markup persis `<p role="status">`) | "keeps at least one screen for the list, with the still loading line and a hidden still skeleton": pembungkus `catalog-loading` dengan `min-h-[100svh]`, tepat satu `role="status"` berisi ikon `loading` dan teks, kerangka `aria-hidden` (dua foto 180 px, tiga bilah 44 px), tanpa `animate-`/`transition` di keluaran dan di `page-state-card.tsx` |
| `most-asked-view.test.ts` "is a status message" (markup persis `<p role="status">`) | "is a status message in a white card, with a still loading icon": kartu `most-asked-loading` `min-h-32 bg-surface shadow-card`, baris status berisi teks, ikon `loading`, tanpa `animate-` |
| `most-asked.spec.ts:257` "at {360,768,1024,1280} px the list keeps a screen…": kelas diambil dari `<p role="status" class>` | Kelas diambil dari pembungkus `catalog-loading` dan `most-asked-loading`; kedua teks memuat tetap diperiksa ada di HTML pertama; batas tinggi (≥ satu layar, ≤ kartu tanpa klik, ≥ 120 px) tidak berubah |
| `room-detail.spec.ts` "shows the failure…" bagian "the way back is an ink underlined link" | Tautan kembali `primary-strong` bergaris bawah, kartu putih |
| `room-detail.spec.ts` "the not-found view takes the public style (R7.6)": tautan `ink` | "the not-found view takes the v4 card under the header": H1, kepala terlihat, kartu putih tanpa "Muat ulang", tautan kembali `primary-strong` bergaris bawah, tetap satu `<main>` |
| `kost-faq.spec.ts:446` "shows the failure with an outlined retry and an ink underlined way back": tepi `control-line`, tautan `ink` | "shows the failure in the v4 card with an outlined retry and the v4 way back": teks lama utuh, H1 judul, kartu putih, tepi "Muat ulang" `primary`, tautan kembali `primary-strong` |

Tetap lulus tanpa diubah: `ml-down.spec.ts`, `catalog.spec.ts` dan `room-filter.spec.ts` untuk `catalog-failed` (teks lama dan `href` "Muat ulang" yang mempertahankan saringan), `public-refresh.spec.ts:447`.

Test baru:

- Unit `page-state-card.test.ts` (3): kartu `alert` dengan lingkaran info, judul dan isi yang terbaca sebagai teks lama, "Muat ulang" `<a>` Garis selebar kartu ke URL yang sama, tautan kembali; tanpa "Muat ulang" dan tanpa `role="alert"` bila tidak diminta, `h2` bila diminta; keempat pemakai memakai kartu dengan URL ulang masing-masing, kepala HP berkelas `has()`, tanpa `bg-error-bg`.
- E2e `public-figma-v4.spec.ts` describe "loading, failed, and not-found states (public-figma-v4 Task 17)" (4): halaman kamar gagal di 360 px (server Firestore mati) dengan kepala terlihat, H1, kartu putih, "Muat ulang" `<a href="/kamar/E2E-V4-A">` di HTML server, tinggi ≥ 48 px, selebar kartu, tepi biru, klik memuat dokumen baru di URL yang sama; katalog gagal dengan `h2` dan ulang ke `/?ac=ya`; kamar tidak ditemukan di 360 px dengan kepala dan tanpa "Muat ulang"; HTML pertama `/` dan halaman kamar memuat baris status berikon diam, kerangka di `/`, tanpa kelas `animate-`.

Kegagalan selama pengerjaan:

- Unit penuh pertama (`log-1980`): 3 gagal, `catalog-loading.test.ts` "is the same status message…", `most-asked-view.test.ts` "is a status message", dan `skip-link.test.ts` "gives the <main> of kamar/[code]/not-found.tsx the target id and focusability". Dua yang pertama menguji markup memuat yang memang diganti; diganti sesuai tabel. Yang ketiga membaca tag `<main …>` dalam satu baris; tag `main` di `not-found.tsx` dikembalikan ke satu baris, test tidak diubah (`log-1981` lulus 26).
- Unit baru `page-state-card.test.ts` (`log-1982`): 1 gagal karena regex mengandaikan urutan atribut `href` sebelum `data-testid`; regex diperbaiki (`log-1983` lulus 3).
- Run terarah e2e 10 berkas (`log-1984`): 6 gagal:
  - `catalog.spec.ts:591` "not-found page: no sideways scrolling at 360 px and 1280 px": `main` 560 px > 480 px; `md:max-w-[560px]` dilepas dari `main` kamar tidak ditemukan, test tidak diubah.
  - `most-asked.spec.ts:257` di 360, 768, 1024, 1280 px: kelas memuat dicari dari `<p role="status">`; diganti sesuai tabel.
  - Test baru `public-figma-v4.spec.ts` "at 360 px a failed room page…": konteks `javaScriptEnabled: false` hanya menampilkan tampilan memuat (batas lama halaman publik tanpa JavaScript, kartu tiba lewat stream). Test ditulis ulang: "Muat ulang" diperiksa sebagai `<a href>` biasa di HTML server dan klik memuat dokumen baru.
  - Run ulang (`log-1985`, `public-figma-v4`, `catalog`, `most-asked`): 97 lulus.
- Diff test yang diubah sesudah gagal, beserta penggantian yang direncanakan: `log-1986-v4-task17-test-diff.txt`.

Perbedaan frame yang sengaja tidak diikuti:

- Ikon memuat diam, tanpa putaran (keputusan pemilik).
- Kerangka hanya di Beranda; halaman kamar dan `/biaya-dan-aturan` memakai baris status saja (frame kerangka hanya untuk Beranda).
- "Muat ulang" tautan biasa ke URL yang sama, bukan tombol skrip (keputusan pemilik).
- Teks kartu tetap dari kode (teks gagal lama dipecah), bukan teks frame.
- Katalog gagal tanpa tautan kembali (sudah di katalog), judul `h2` karena H1 Beranda ada di banner.

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| Unit penuh sesudah kode | 1791 lulus, 3 gagal | `log-1980-v4-task17-unit-first.txt` |
| Unit terarah | 26 lulus | `log-1981-v4-task17-unit-targeted.txt` |
| Unit baru `page-state-card` | 2 lulus, 1 gagal; lalu 3 lulus | `log-1982-v4-task17-unit-new.txt`, `log-1983-v4-task17-unit-new-2.txt` |
| Run terarah e2e (10 berkas) | 218 lulus, 6 gagal | `log-1984-v4-task17-e2e-targeted.txt` |
| Run terarah `public-figma-v4`, `catalog`, `most-asked` | 97 lulus | `log-1985-v4-task17-e2e-targeted-2.txt` |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-1987-v4-task17-tsc-lint.txt` |
| `npm run test:all` | unit 108 / 1797 lulus, emulator 49 / 848 lulus | `log-1988-v4-task17-test-all.txt` |
| `npm run test:e2e` | 443 lulus, 0 gagal | `log-1989-v4-task17-e2e.txt` |

## Task 18 — 0 kamar tersedia di HP

Tanggal: 11 Desember 2026. Frame `67:366` HP · 0 kamar tersedia (Beranda), disetujui pemilik 11 Desember 2026. Asumsi (a)–(e) dicatat di `design.md` 9.4 sebelum kode. Angka di frame tidak disalin; kalimat jumlah dihitung dari data.

Berkas yang berubah:

- `web/lib/catalog.ts`: fungsi murni `roomsInfoCountText(occupied, unconfirmed)`.
- `web/components/catalog/catalog-rooms.tsx`: hitungan belum terkonfirmasi; tanpa saringan dan 0 tersedia, bagian daftar tidak dirender dan kartu info memegang `#kamar` (sel kiri mulai 1024 px); `RoomsInfoCard` menerima kalimat jumlah; gaya `none` sesuai frame (lingkaran putih 44 px, judul 18/26, kalimat 15/24, tombol Garis Besar selebar kartu berikon pesan, tautan bergaris bawah berikon chevron, `rooms-info-status-link`). Jenis `few` tetap bentuknya.
- Test: `web/tests/catalog.test.ts`, `web/e2e/public-figma-v4.spec.ts`.
- Dokumen: `design.md` 9.4, `tasks.md`, `docs/tampilan.md`.

Test lama yang diganti dan padanannya:

| Test lama | Padanan baru |
| --- | --- |
| `public-figma-v4.spec.ts` "at 1280 px with one available room the info card sits right of the list…": kalimat `"1 kamar terisi saat ini."` | Kalimat `"1 kamar terisi dan 1 kamar belum terkonfirmasi saat ini."` (data contoh berisi satu kamar terisi dan satu belum terkonfirmasi); letak dan tautan tetap |

Diganti sebelum run (kalimat memang diubah task ini), bukan sesudah gagal. Salinan sebelum diubah: `F:\kost-scratch\t18-before\public-figma-v4.spec.ts`.

Tetap lulus tanpa diubah: "on a phone with no available room the info card replaces the list…" (Task 7), `catalog.spec.ts` "Kamar tersedia", `most-asked.spec.ts` urutan daftar.

Test baru:

- Unit `catalog.test.ts` "roomsInfoCountText (public-figma-v4 Task 18)" (4): keduanya disebut terpisah; hanya terisi; hanya belum terkonfirmasi tanpa kata "terisi"; `null` bila 0 dan 0.
- E2e `public-figma-v4.spec.ts` (3):
  - 360 px, dua kamar terisi dan satu belum terkonfirmasi: kartu `none` memegang `#kamar` (satu-satunya), kalimat dari data, gaya frame (latar `primary-soft`, sudut 20, lingkaran putih 44 px, 18/26, 15/24), tautan status ≥ 44 px berikon chevron ke `#status-kamar` dan menggulir ke grid; tanpa judul "Kamar tersedia", hitungan, "Lihat semua N kamar", pil jumlah, "Mulai dari", atau harga bilah; tanpa gulir mendatar.
  - 360 px dengan nomor WA uji: "Tanya pengelola" di kartu Garis selebar kartu berikon pesan; tombol bilah bawah selebar bilah.
  - 1280 px: kartu di sel kiri tempat daftar, di atas grid status, tanpa judul "Kamar tersedia".

Kegagalan selama pengerjaan: tidak ada. Unit penuh (`log-1990`) dan run terarah e2e 7 berkas (`log-1991`) lulus pada run pertama.

Pemeriksaan tampilan: gaya kartu diuji lewat nilai terhitung di e2e; tidak ada tangkapan layar tambahan.

Perbedaan frame yang sengaja tidak diikuti:

- Kalimat jumlah memisahkan kamar belum terkonfirmasi dari kamar terisi (keputusan pemilik); frame hanya menulis "N kamar terisi saat ini.".
- Angka, nama, dan alamat di frame tidak disalin; semuanya dari data dan konfigurasi.
- Pil peluncur chat tetap seperti sekarang di Beranda (Garis, di atas bilah), tidak diubah task ini.
- Mulai 1024 px kartu mengambil sel kiri tempat daftar (frame hanya HP).

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| Unit penuh sesudah kode | 1801 lulus | `log-1990-v4-task18-unit-first.txt` |
| Run terarah e2e (7 berkas) | 189 lulus | `log-1991-v4-task18-e2e-targeted.txt` |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-1992-v4-task18-tsc-lint.txt` |
| `npm run test:all` | unit 108 / 1801 lulus, emulator 49 / 848 lulus | `log-1993-v4-task18-test-all.txt` |
| `npm run test:e2e` | 446 lulus, 0 gagal | `log-1994-v4-task18-e2e.txt` |

## Task 19 — Satu tombol isi per layar dan tinjauan Web Interface Guidelines

Tanggal: 11 Desember 2026. Tanpa perubahan kode aplikasi; hanya test.

Berkas yang berubah:

- `web/e2e/one-filled-button.spec.ts` (baru).
- `web/e2e/public-refresh.spec.ts`: describe "one accent button per screen (R2.2, R2.3)" dan fungsi `accentButtonsPerScreen` dihapus; test Task 15 di dalamnya dipindah ke describe "costs and rules page (R2.3, R5.2)" tanpa perubahan isi. Salinan sebelum diubah: `F:\kost-scratch\t19-before\public-refresh.spec.ts`.
- Dokumen: `tasks.md`, catatan ini, `docs/STATUS.md`.

Test lama yang diganti dan padanannya:

| Test lama (`public-refresh.spec.ts`) | Padanan baru (`one-filled-button.spec.ts`) |
| --- | --- |
| "one accent button per screen › catalogue / at {5 ukuran}" (hanya kuning) | "/ at {5 ukuran}": biru `#2563EB` dan kuning dihitung bersama, paling banyak satu per layar |
| "… › room page /kamar/E2E-R-01 at {5 ukuran} (R5.1)" | "/kamar/E2E-F-01 at {5 ukuran}" |
| "… › costs and rules /biaya-dan-aturan at {5 ukuran} (R5.2)" | "/biaya-dan-aturan at {5 ukuran}" |

Diganti sebelum run (R2.2 v4 menghitung biru juga), bukan sesudah gagal.

Test baru (21):

- 15 test halaman: `/`, `/kamar/E2E-F-01`, `/biaya-dan-aturan` di 360x800, 768x1024, 1024x768, 1280x800, 1920x1080. Halaman digulir per tinggi layar; di setiap posisi dihitung `a` dan `button` terlihat di dalam jendela yang latar terhitungnya biru atau kuning. Data uji: dua kamar tersedia, satu terisi, satu belum terkonfirmasi (kode `E2E-F-…`, harga sintetis), profil listrik termasuk, enam entri FAQ "(uji)" termasuk topik `survei` (supaya ajakan survei kuning di desktop ikut dihitung). Kamar contoh `CONTOH-01` tidak dipakai karena data e2e memakai kode buatan; `CONTOH-01` tetap diuji di `responsive-public.spec.ts`.
- 5 test panel chat terbuka di `/` (dihitung satu layar): kosong tanpa tombol isi; dengan teks satu tombol isi (kirim); sesudah jawaban cadangan tanpa tombol isi (WhatsApp `prominent` bergaris).
- 1 test reduced-motion: di 360 dan 1280 px, sesudah menggulir ketiga halaman dan membuka panel chat, `document.getAnimations()` tidak memuat animasi yang berjalan.

Kegagalan selama pengerjaan: run terarah `log-2003` gagal 2 test baru, "the open chat panel on / at 768x1024 …" dan "… at 1920x1080 …": tepat sesudah jawaban tampil, tombol kirim masih biru satu bingkai sebelum kolom dikosongkan. Pemeriksaan diganti menjadi `expect.poll` (diff di `log-2004b-v4-task19-test-diff-after-failure.txt`); run ulang dua kali per test (`log-2004`) 42 lulus. Batas R2.2 (paling banyak satu) tidak pernah dilanggar.

Tinjauan Web Interface Guidelines (skill `web-design-guidelines`, aturan tersimpan versi `434b7f9`) atas `web/components/catalog/*.tsx` dan `web/app/(public)/**/*.tsx`, lewat pembacaan dan pencarian pola. Yang sudah sesuai: tautan lewati, `aria-label` tombol ikon, label `<select>`/kotak centang/`<textarea>`, `…` di placeholder dan teks memuat, `width`/`height` di `<img>`, `touch-action: manipulation`, `color-scheme: light`, `theme-color`, `overscroll-behavior: contain` di panel chat, reduced-motion, tanpa `transition: all`, tanpa `user-scalable=no`, tanpa `onClick` di `div`/`span`. `outline-none` hanya pada `<main tabIndex={-1}>` (tujuan tautan lewati, fokus terprogram) dan `<select>` yang bingkainya memakai `has-[:focus-visible]:outline`.

Temuan yang tidak diperbaiki tanpa keputusan pemilik (keputusan pemilik 11 Desember 2026 dan pelaksanaannya: Task 21 di bawah):

1. Petak grid status mulai 1024 px lebarnya tetap 51/54 px (Task 16, frame). Kode kamar panjang terpotong elipsis (di data contoh `CONTOH-01` tampil "CON…"); nama aksesibel tetap lengkap. Pilihan: biarkan (kode kamar asli diasumsikan pendek), perkecil huruf kode, atau kembali ke petak selebar baris.
2. Warna sorot ketuk (`-webkit-tap-highlight-color`) di halaman publik masih biru tua lama `sign` 15% (`app/globals.css`), bukan warna v4. Pilihan: `primary` 15% atau tetap.
3. Kode kamar dan nama kost tidak diberi `translate="no"`; penerjemah peramban bisa mengubahnya. Menyentuh beberapa komponen (pelat kode, petak, judul kamar, kepala).
4. Aturan Title Case untuk judul dan tombol tidak berlaku untuk teks berbahasa Indonesia; teks tetap huruf kalimat. Dicatat saja.

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| Run terarah e2e (2 berkas) | 63 lulus, 2 gagal (di atas) | `log-2003-v4-task19-e2e-targeted.txt` |
| Run terarah ulang, `--repeat-each=2` | 42 lulus | `log-2004-v4-task19-e2e-targeted2.txt` |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-2005-v4-task19-tsc-lint.txt` |
| `npm run test:all` | unit 108 / 1801 lulus, emulator 49 / 848 lulus | `log-2006-v4-task19-test-all.txt` |
| `npm run test:e2e` | 462 lulus, 0 gagal (456 − 15 test lama + 21 test baru) | `log-2007-v4-task19-e2e.txt` |

## Task 20 — Lighthouse

Tanggal: 11 Desember 2026. Hanya dokumen; angka lengkap di `docs/testing/lighthouse.md` bagian 11 (build lokal, emulator, 6 kamar `CONTOH-0x`, 3 putaran per halaman per mode, median).

| Halaman | Mode | Sebelum (bagian 10; `/biaya-dan-aturan` bagian 9) | Sesudah (median) |
| --- | --- | --- | --- |
| `/` | HP | 100 / 100 / 100 / 100 | 99 / 99 / 100 / 100 |
| `/` | Desktop | 100 / 100 / 100 / 100 | 100 / 99 / 100 / 100 |
| `/kamar/CONTOH-01` | HP | 99 / 100 / 100 / 92 | 99 / 100 / 100 / 92 |
| `/kamar/CONTOH-01` | Desktop | 100 / 100 / 100 / 92 | 100 / 100 / 100 / 92 |
| `/biaya-dan-aturan` | HP | 100 / 100 / 100 / 91 | 100 / 100 / 100 / 91 |
| `/biaya-dan-aturan` | Desktop | 100 / 100 / 100 / 91 | 100 / 100 / 100 / 91 |

Penurunan dan penyebabnya (dilaporkan ke pemilik repo; Task 21 tidak dimulai):

- Accessibility `/` 99: audit `heading-order`, `h3.sr-only` "Cari kamar" (laporan awal keliru menyebut "Saring kamar") di kartu "Cari kamar" langsung sesudah H1 banner. Diperbaiki di Task 21.
- Performance HP `/` median 99 (putaran 86, 100, 99): TBT 552 ms di putaran pertama karena long task tanpa atribusi script 534 ms; pola sama dengan bagian 9 lighthouse.md. Penyebab belum terbukti.

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| Build produksi lokal | lulus | `log-2008-v4-task20-build.txt` |
| Seed emulator | 6 kamar simulasi, 4 FAQ, profil kosong | `log-2009-v4-task20-lighthouse-seed.txt` |
| Lighthouse 18 putaran | 18 exit 0 | `log-2010-v4-task20-lighthouse-runs.txt` |
| Ringkasan, audit gagal, long task | di atas | `log-2011`, `log-2012`, `log-2013` |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-2014-v4-task20-tsc-lint.txt` |
| `npm run test:all` | unit 108 / 1801 lulus, emulator 49 / 848 lulus | `log-2015-v4-task20-test-all.txt` |
| `npm run test:e2e` | 462 lulus, 0 gagal | `log-2016-v4-task20-e2e.txt` |

## Task 21 — Dokumen akhir, pembersihan, dan keputusan pemilik

Tanggal: 11 Desember 2026. Keputusan pemilik repo (11 Desember 2026) atas laporan Task 19 dan Task 20 dicatat di `docs/keputusan.md` dan `design.md` 9.6.

Kode:

- `room-filter-form.tsx`: judul tersembunyi "Cari kamar" `h3` menjadi `h2` (Lighthouse `heading-order`).
- `panel-title.tsx`: kotak piktogram `h-9 w-9 rounded-[10px] bg-primary-soft text-primary-strong` (frame `72:73`).
- `globals.css`: token `--color-sign` dan `--color-sign-ink-2` dihapus; aturan fokus `:is(.on-primary, .on-navy)`; `-webkit-tap-highlight-color: rgb(37 99 235 / 0.15)` (`primary` 15%).
- `status-pill.tsx`: `ON_SIGN_RING` dan prop `onSign` dihapus. Kelas pil tidak berubah, jadi pil panel sama persis; test panel tidak diubah dan lulus.
- `room-status.tsx`: prop `onSign` dihapus; catatan selalu `text-sm text-ink-2`.
- `translate="no"`:
  - kode kamar: pelat dan judul kartu (`room-card.tsx`), petak status (`status-grid.tsx`), pelat H1 halaman kamar (`room-detail-view.tsx`), "Paling banyak ditanyakan" (`most-asked-rooms.tsx`), kartu kamar terkait chat (`chat-widget.tsx`);
  - nama kost: kepala (`catalog-header.tsx`), kaki (`catalog-contact.tsx`, `data-testid="footer-name"`), label `/biaya-dan-aturan` (`public-faq-view.tsx`).
- Test id `hero-sign` menjadi `hero-banner` (`catalog-hero.tsx` dan test). Komentar papan lama di `icons.tsx` dan `lib/catalog.ts` ditulis ulang.
- `route-*` sudah tidak ada sejak Task 7 (grep di bawah).

Test yang diganti dan padanannya:

| Test lama | Padanan |
| --- | --- |
| `status-pill.test.ts` describe "StatusPill on the sign board" (6 test: cincin per status ×3, tanpa cincin bawaan, kontras cincin terhadap papan, pilihan tidak dipakai) | describe "StatusPill has one look everywhere (public-figma-v4 Task 21)" (3 test): tanpa `ring-` untuk ketiga status; `StatusPill` dan `RoomStatus` hanya menerima status; kartu, halaman kamar, dan panel memanggil `<StatusPill status={…} />` |
| `design-tokens.test.ts` "shared tokens of the sign board …" (3 test: nilai token, tidak ditimpa, tanpa route) | "old board and route tokens are gone" (3 test): tidak ada di tabel, timpaan, dan `globals.css`; tidak dipakai berkas `web/app`, `web/components`, `web/lib`; tidak ada di pasangan warna publik |
| Pemeriksaan negatif tersebar `bg-sign`/`on-sign`/`text-sign-ink-2` (`catalog-hero.test`, `catalog-layout.test`, `chat-widget.test` ×2, `faq.test`, `room-card.test`) | dipindah ke penjaga terpusat `design-tokens.test.ts` di atas (nama lama dibangun dari potongan, sehingga hanya berkas itu yang mengejanya) |
| `design-tokens.test.ts` regex fokus dengan `.on-sign` dan pasangan `sign` di "pairs the owner asked" | regex `:is(.on-primary, .on-navy)`; pasangan `sign` dihapus; daftar batas v4 ditambah `primary-strong`/`primary-soft`; test baru sorot ketuk `primary` 15% |
| `catalog-layout.test.ts` "reads as its text only, with a decorative navy pictogram" | "… light-blue pictogram": `h-9`, `w-9`, `rounded-[10px]`, `bg-primary-soft`, `text-primary-strong` |
| `public-refresh.spec.ts` "each information panel starts with one navy pictogram and its title" | "… one light-blue pictogram …": latar `#E8EFFE`, ikon `#1D4ED8`, 36 × 36, sudut 10 |
| `room-detail.spec.ts` "the facilities, location, and share cards each start with one navy pictogram (R7.8)" | "… one light-blue pictogram (R7.8, public-figma-v4 Task 21)", pemeriksaan sama |
| `responsive-public.spec.ts` sorot ketuk `rgba(18, 48, 87, 0.15)` | `rgba(37, 99, 235, 0.15)` |
| `room-card.test.ts`, `catalog-layout.test.ts`, `faq.test.ts`, `chat-widget.test.ts` (markup kode dan nama) | markup yang sama dengan `<span translate="no">` |

Test baru:
- `room-filter-view.test.ts`: `<h2 class="sr-only">Cari kamar</h2>`, tanpa `h3`.
- `public-figma-v4.spec.ts` describe "heading order and translate='no' (public-figma-v4 Task 21)", 3 test:
  - di 360 dan 1280 px tidak ada tingkat heading yang dilompati di `/` dan halaman kamar;
  - kode kamar dan nama kost ber-`translate="no"`.

Semua penggantian di atas dibuat sebelum run, kecuali `chat-widget.test.ts` "links each related room as one card …": run terarah `log-2018` gagal karena test masih mencari `Kamar {code}` sesudah kode dibungkus `<span translate="no">`. Diff di `log-2019b-v4-task21-test-diff-after-failure.txt`. Empat kegagalan `design-tokens.test.ts` di `log-2018` karena `docs/tampilan.md` belum diubah; test tidak diubah sesudahnya.

Dokumen:
- `docs/tampilan.md`:
  - susunan v4 per lebar;
  - token `sign` dan lima pasangannya dihapus, dengan catatan riwayat;
  - pasangan baru `primary-strong`/`primary-soft` batas 5,81;
  - fokus, sorot ketuk, `translate="no"`, dan Title Case;
  - kepala panel;
  - bagian Arah 2 lama ditandai riwayat;
  - keterbatasan petak status dan keterbatasan tanpa JavaScript.
- `docs/keputusan.md`, `design.md` 9.6, `tasks.md`, `docs/STATUS.md`.
- `docs/testing/lighthouse.md`: bagian 12, dan koreksi bagian 11 ("Cari kamar", bukan "Saring kamar").
- 13 tangkapan `docs/testing/responsive-public/` dibuat ulang dengan `UPDATE_SCREENSHOTS=1` (data CONTOH, alamat uji, URL contoh) dan dilihat sebelum commit.

Keterbatasan yang dicatat:

- **Tanpa JavaScript:** tampilan gagal halaman kamar dikirim bertahap (streaming di dalam `Suspense`), jadi tanpa JavaScript yang terlihat hanya "Memuat data kamar…". Dengan JavaScript, kartu gagal dan "Muat ulang" tampil.
- **Petak status:** mulai 1024 px kode panjang terpotong di petak 51/54 px (`CONTOH-01` tampil "CON…"). Kode produksi saat ini muat, dan nama aksesibel tetap lengkap.
- **Title Case:** tidak dipakai untuk teks berbahasa Indonesia.

Temuan baru, tidak diperbaiki (tidak termasuk keputusan Task 21): di tangkapan `katalog-1280x800.png`, peluncur mengambang "Tanya chatbot" (kanan bawah, `fixed`) pada layar pertama 1280 × 800 jatuh di atas tautan "Lihat semua N kamar" di kepala daftar. Tautan tetap bisa dipakai setelah digulir.

Grep akhir (`log-2024-v4-task21-sign-grep.txt`, `git grep` atas berkas yang dilacak dan belum dilacak):

1. Pola ketat `--color-sign|bg-sign|text-sign|ring-sign|border-sign|sign-ink-2|on-sign|ON_SIGN_RING|onSign|hero-sign|route-front|route-back|--color-route` di `web/`: 5 baris, tanpa pemakaian aktif.
   - `e2e/public-refresh.spec.ts:420,423`: komentar riwayat test kaki;
   - `tests/catalog-hero.test.ts:149`: komentar riwayat penggantian test id;
   - `tests/design-tokens.test.ts:312,318`: penjaga terpusat (nama token rute yang harus tidak ada).
2. Kata `sign` di `web/`:
   - bukan token: "sign-in", "sign-out", "minus sign", "copyright sign", dan variabel `sign` di `lib/price-estimate.ts`;
   - penjaga riwayat: `faq-sign-board` dan `room-sign-board` `toHaveCount(0)`;
   - komentar riwayat di test.
3. `docs/tampilan.md`: semua baris yang menyebut `sign`, `sign-ink-2`, `.on-sign`, atau `onSign` berada di butir atau bagian bertanda riwayat.

Lighthouse ulang (`docs/testing/lighthouse.md` bagian 12; median 3 putaran, Performance / Accessibility / Best Practices / SEO):

| Halaman | Mode | Bagian 11 (Task 20) | Bagian 12 (Task 21) |
| --- | --- | --- | --- |
| `/` | HP | 99 / 99 / 100 / 100 | 100 / 100 / 100 / 100 |
| `/` | Desktop | 100 / 99 / 100 / 100 | 100 / 100 / 100 / 100 |
| `/kamar/CONTOH-01` | HP | 99 / 100 / 100 / 92 | 100 / 100 / 100 / 92 |
| `/kamar/CONTOH-01` | Desktop | 100 / 100 / 100 / 92 | 100 / 100 / 100 / 92 |
| `/biaya-dan-aturan` | HP | 100 / 100 / 100 / 91 | 100 / 100 / 100 / 91 (putaran 95, 100, 100) |
| `/biaya-dan-aturan` | Desktop | 100 / 100 / 100 / 91 | 100 / 100 / 100 / 91 |

| Pemeriksaan | Hasil | Log |
| --- | --- | --- |
| Vitest terarah (11 berkas) | 223 lulus, 5 gagal (di atas) | `log-2018-v4-task21-vitest-targeted.txt` |
| Vitest terarah ulang | 224 lulus | `log-2019-v4-task21-vitest-targeted.txt` |
| `npx tsc --noEmit`, `npm run lint` | 0 galat | `log-2020-v4-task21-tsc-lint.txt` |
| E2e terarah (9 berkas) | 213 lulus | `log-2021-v4-task21-e2e-targeted.txt` |
| `npm run test:all` | unit 108 / 1795 lulus, emulator 49 / 848 lulus. Unit 1795 = 1801 − 3 (pil) + 1 (token: −3 test lama, +4 test baru) − 4 (pasangan tabel: −5 baris `sign`, +1 baris baru) | `log-2022-v4-task21-test-all.txt` |
| `npm run test:e2e` | 465 lulus, 0 gagal (462 + 3 test baru) | `log-2023-v4-task21-e2e.txt` |
| Grep `sign` | di atas | `log-2024-v4-task21-sign-grep.txt` |
| Lighthouse: seed, 18 putaran, ringkasan, audit gagal | semua exit 0 | `log-2025` sampai `log-2028` |
| Tangkapan layar `UPDATE_SCREENSHOTS=1` | 21 lulus, 13 PNG diperbarui | `log-2029-v4-task21-screenshots.txt` |
| Pindai kebocoran `git diff` (harga asli, alamat, nomor, koordinat, tautan peta, URL produksi) | 0 temuan | `log-2030-v4-task21-leak-scan.txt` |
| `npm test` sesudah dokumen akhir | 108 / 1795 lulus | `log-2031-v4-task21-unit-after-docs.txt` |

## Deploy (11 Desember 2026)

Spec dan Task 21 diterima pemilik repo, 11 Desember 2026. Temuan peluncur di 1280 × 800 di atas tidak menahan deploy dan tetap menjadi keterbatasan. `ba014b7` dideploy sebagai **`kost-web-00035-qb4`**, 100% trafik, dengan rollback `kost-web-00034-fc9`. `kost-ml` tidak berubah.

- Uji asap live lulus (`log-2039`).
- Lighthouse produksi, median 3 putaran: `/` 99 HP dan 100 Desktop, `/kamar/B-16` 97 HP dan 99 Desktop, `/biaya-dan-aturan` 98 HP dan 100 Desktop. Accessibility 100 di semua halaman.
- Temuan `label-content-name-mismatch` pada peluncur Desktop belum diputuskan.

Rincian: `docs/testing/gcp-deployment.md`, "Deploy `public-figma-v4`", dan `docs/testing/lighthouse.md` bagian 13.

## Perubahan kecil sesudah deploy (11 Desember 2026)

Permintaan pemilik repo, 11 Desember 2026. Perubahan kecil tanpa spec baru (`CLAUDE.md` bagian 2) dan tanpa deploy. Isinya menutup dua temuan di atas.

1. **Nama peluncur chat (WCAG 2.5.3):** `CHAT_LAUNCHER_ARIA_LABEL` di `web/lib/chat-text.ts` sekarang `CHAT_WIDGET_TITLE` ("Tanya chatbot") di semua lebar, sama dengan teks pil Desktop. Sebelumnya "Buka chatbot". Nama tombol tutup tetap "Tutup chatbot".
2. **Tautan "Lihat semua N kamar":** di `web/components/catalog/catalog-rooms.tsx` tautan pindah ke bawah judul "Kamar tersedia" dan jumlah hasil, rata kiri, di semua lebar. Sebelumnya di ujung kanan baris judul. Tidak ada elemen baru; hanya pembungkus `flex` yang berubah.

Test baru (`web/e2e/public-figma-v4.spec.ts`), di 1024 × 800, 1280 × 800, dan 1920 × 800 dengan 4 kamar tersedia:

- tautan dan peluncur tidak bertumpuk di layar pertama;
- tepi kanan tautan selalu di kiri tepi kiri peluncur, jadi keduanya tidak bisa bertumpuk di posisi gulir mana pun (peluncur `fixed`, tautan hanya bergeser tegak);
- tautan tetap membuka `#status-kamar`.

Bukti test itu menangkap masalahnya: dijalankan dulu ke kode lama. Di 1024 dan 1280 gagal (tautan berakhir di x 992 dan 1200, peluncur mulai di x 821 dan 1077); di 1920 lulus (`log-2047`, `log-2048`).

Test lama yang disesuaikan (maknanya tetap):

| Berkas | Sebelumnya | Sekarang |
| --- | --- | --- |
| `web/tests/chat-widget.test.ts` | `CHAT_LAUNCHER_ARIA_LABEL` "Buka chatbot" | "Tanya chatbot" |
| `web/e2e/chatbot-widget.spec.ts` | `aria-label` "Buka chatbot" (3 tempat) | "Tanya chatbot" |
| `web/e2e/responsive-public.spec.ts` | peluncur dicari dengan `getByRole("button", { name: "Buka chatbot" })` (2 tempat); `aria-label` "Buka chatbot" (2 tempat) | dicari dengan `getByTestId("chat-widget-toggle")`, karena nama "Tanya chatbot" juga dipakai tombol chatbot di kepala; namanya diperiksa dengan `toHaveAccessibleName`; `aria-label` "Tanya chatbot" |

Spec yang diperbarui (hanya baris yang sudah ada): `model-service-chatbot` requirements R4.1 dan design (launcher), `responsive-public` requirements R4.2. `docs/tampilan.md`: butir keterbatasan "peluncur menutupi tautan" dan temuan nama peluncur dihapus, diganti letak tautan dan nama yang baru.

Gerbang (11 Desember 2026):

- `npx tsc --noEmit` 0 (`log-2049`);
- `npm run lint` 0 (`log-2050`);
- `npm run test:all`: unit 108 berkas / 1795 test, emulator 49 / 848 (`log-2051`);
- `npm run test:e2e`: 468 / 468 lulus (`log-2052`).

## Tombol chatbot publik (16 Desember 2026)

Perubahan R4.1–4.3, R14.6 dan R15.13 atas permintaan pemilik. Pemicu di kepala dihapus di semua lebar. Beranda dan Biaya & aturan memakai tombol mengambang. Kamar memakai tombol di kartu atau bilah. Saat kamar gagal dimuat atau tidak ditemukan, tombol umum membuka panel di bawah pemberitahuan tanpa peluncur. Tautan Bantuan di kaki desktop tetap tersedia.

| Uji sebelumnya | Pemeriksaan pengganti |
| --- | --- |
| Ikon 44 px dan tombol "Tanya chatbot" di kepala | `catalog.spec.ts`, `public-figma-v4.spec.ts` dan `responsive-public.spec.ts` memeriksa ketiadaan pemicu di kepala, navigasi, tautan pengelola, pembukaan chat, Escape dan fokus. |
| Lingkaran 44 px saat kartu pencarian terlihat | `catalog-search.spec.ts` dan `public-refresh.spec.ts` mengukur lingkaran 56 × 56 px, jarak kanan 16 px, ruang di atas bilah dan posisi kontrol formulir. Uji mencakup posisi awal, sesudah menggulir dan kembali ke atas. |
| Menahan potongan HTML widget untuk menguji klik di kepala | `responsive-public.spec.ts` menekan tombol yang masih ada tiga kali saat muncul. Panel terbuka sekali dengan satu pemanasan. `chat-open-request.test.ts` menguji antrean secara terpisah sebelum dan sesudah widget siap. |

Log dan tangkapan layar data simulasi ada di `F:\kost-scratch\chat-buttons\logs\`. Pada lebar 320, 360, 390, 430, 768, 1024 dan 1280 px, ketiga halaman membuka serta menutup panel dan mengembalikan fokus (`final-ui.log`). Di HP peluncur berada 12 px di atas bilah pada ketiga posisi gulir. Teks contoh pencarian diringkas di bawah 352 px agar muat di samping tombol Cari.

### Kendala pengujian lokal dan penanganannya

- `target.log` dan `target-fix.log` mencatat kegagalan uji klik awal kaki Biaya & aturan dan Beranda (R13.1). Urutan pengiriman HTML tidak tetap. Uji kini menunggu tombol muncul di DOM. Uji "floating chatbot works across 360/768/1280" (R4) membaca 382 px saat panel masih membesar. Pengukuran kini menunggu akhir animasi dengan batas tetap 380 px. Keempat kasus lulus di `target-fix2.log`.
- `all.log` mencatat 2.183 unit dan 853 emulator lulus. Saat pengulangan unit, proses `photos.test.ts` berhenti dengan kode Windows `0xC0000409` (`final-unit.log`). Pengulangan dengan dua proses lulus 2.183/2.183 (`unit-2.log`).
- Pada percobaan pertama `e2e.log`, dua emulator Storage di port berbeda memakai direktori sementara yang sama. Saat satu berhenti, penyiapan foto simulasi gagal dengan `ENOENT` untuk 11 kasus `catalog.spec.ts` (nomor 45–55). Kasusnya mencakup kaki, lebar dan tinggi tombol utama, serta gulir horizontal, tinggi target dan pemuatan sumber luar di katalog, detail dan halaman tidak ditemukan. Percobaan itu dihentikan. Pengulangan memakai direktori sementara tersendiri.
- Pada pengulangan `e2e-final.log`, 640/641 lulus. Uji `room-detail.spec.ts` "the not-found view takes the v4 card under the header" membaca nilai warna kosong saat halaman belum stabil. Uji kini menunggu pemicu chatbot terlihat lalu memeriksa warna putih, tautan kembali dan satu elemen `main` dengan pemeriksaan Playwright pada DOM terkini. Kelima pengulangan lulus (`room-check.log`).

**Hasil akhir.** Lint dan pemeriksaan tipe lulus (`lint-room.log` dan `tsc-room.log`). Satu putaran penuh `npm run test:e2e` pada versi rilis lulus 641/641 dalam 15,2 menit (`e2e-release.log`). Empat uji lokal Lighthouse memastikan permintaan tulis dan beacon diblokir sebelum pemeriksaan produksi (`guard-proof-b.log`).
