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
