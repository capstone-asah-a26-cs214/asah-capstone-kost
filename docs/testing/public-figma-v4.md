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
