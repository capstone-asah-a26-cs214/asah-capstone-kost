# Catatan uji — public-catalog

Berkas ini memuat hasil pemeriksaan yang dijalankan sungguhan saat task spec
`public-catalog` dikerjakan. Setiap catatan menyebut tanggal, perintah, hasil
yang diharapkan, dan hasil aktual dari log run. Kriteria "Rn.m" merujuk
`.kiro/specs/public-catalog/requirements.md`; "Cn" dan "CPn" merujuk
`design.md` spec yang sama.

Lingkungan untuk semua catatan di bawah, kecuali disebut lain: PC pengembang,
Windows 11, Node.js v24.11.1, npm 11.6.2. Hanya Firebase Emulator Suite dengan
proyek `demo-kost-umik-susi`; tidak ada proyek Google Cloud sungguhan yang
disentuh. Output lengkap setiap run disimpan ke berkas log di scratchpad sesi
(`CLAUDE.md` bagian 2); jumlah di bawah disalin dari log itu. Data test berupa
kamar buatan atau simulasi berlabel, tanpa Rp600 ribu, dan nomor WhatsApp,
alamat, serta koordinat berupa nilai uji dari `web/e2e/env.ts` (R5.6, R6.3).

## Task 1 — Pasang `qrcode-generator` 2.0.4 (23 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 1-1 | `npm view qrcode-generator@2.0.4 name version license dependencies dist.integrity --json`, `npm view qrcode-generator dist-tags --json` | 2.0.4, MIT, tanpa dependensi | `version` 2.0.4, `license` MIT, tanpa field `dependencies`; `latest` 2.0.4. | Lulus |
| 1-2 | `npm install --save-exact qrcode-generator@2.0.4` | Tercatat persis di `dependencies` | `package.json`: `"qrcode-generator": "2.0.4"`. `package-lock.json`: `node_modules/qrcode-generator` 2.0.4, `license` MIT, tanpa `dependencies`. | Lulus |
| 1-3 | `npm ls qrcode-generator --all` | 2.0.4 tanpa dependensi turunan | `kost-web@0.1.0` └── `qrcode-generator@2.0.4`. | Lulus |
| 1-4 | `npm run test:all` | Lulus | Unit: 51 berkas, 845 test lulus. Emulator: 37 berkas, 634 test lulus. | Lulus |
| 1-5 | `npm run test:e2e` (termasuk `npm run build`) | Lulus | Build lulus; 121 test lulus. | Lulus |

Catatan:

- npm 11.6.2 juga menulis ulang `package-lock.json` di luar paket ini: dua entri
  opsional `@emnapi/core` dan `@emnapi/runtime` dihapus, dan tanda `peer` di 26
  entri disesuaikan. **Koreksi (23 November 2026):** catatan ini tidak
  lengkap dan sebagian salah. npm juga membuang 44 baris `"libc"` di entri
  `@img/sharp-*`, dan lockfile itu tidak sinkron: `npm ci` gagal dengan
  `Missing: @emnapi/runtime@1.11.3` dan `Missing: @emnapi/core@2.0.0-beta.2`
  (ditemukan pemilik repo). `@tailwindcss/oxide-wasm32-wasi` ternyata ikut
  dipasang `npm ci` di Windows. Lockfile diperbaiki di bagian "Perbaikan
  lockfile" di bawah. Pemeriksaan `npm ci --dry-run` tidak dijalankan di task
  ini; aturan `CLAUDE.md` bagian 2 kini mewajibkannya.
- `npm install` melaporkan 5 kerentanan "high". `npm audit` menunjuk rantai
  `firebase` (`@firebase/firestore`), bukan `qrcode-generator`; tidak diubah
  di sini.

## Task 2 — Tautan WhatsApp (23 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 2-1 | `npx vitest run tests/whatsapp.test.ts` | Lulus | 20 test lulus. | Lulus |
| 2-2 | `npx tsc --noEmit`, `npm run lint` | Tanpa error | Kode keluar 0. | Lulus |
| 2-3 | Percobaan negatif: `encodeURIComponent` di `chatUrl` dibuang | Gagal | 3 test gagal: "opens a chat with the number and the encoded room message", "encodes characters that would break the link", dan "opens a chat with the general message and no room code". `lib/whatsapp.ts` dikembalikan dari salinan di scratchpad, SHA-256 sama. | Lulus |
| 2-4 | `npm run test:all` | Lulus | Unit: 52 berkas, 865 test lulus. Emulator: 37 berkas, 634 test lulus. | Lulus |
| 2-5 | `npm run test:e2e` | Lulus | 121 test lulus. | Lulus |

Berkas:

- `web/lib/whatsapp.ts` (baru, murni): `roomMessage` dan `generalMessage`
  **[asumsi]** dengan nama kost sebagai argumen, `whatsappDigits` (C6),
  `whatsappRoomUrl`, `whatsappGeneralUrl`, dan `WHATSAPP_MISSING_NOTE` (C7).
- `web/tests/whatsapp.test.ts` (baru): kedua pesan dengan `KOST_NAME`,
  pengodean URL, nomor dengan spasi, tanda hubung, atau `+`, awalan 0 tidak
  diubah, nomor tanpa angka memberi `null`, dan pesan kamar hanya memuat nama
  kost, kode, dan tipe (CP5).
- `.kiro/specs/public-catalog/design.md`: tanda tangan fungsi di bagian
  "Tombol WhatsApp" disesuaikan dengan task 2, yang memberikan nama kost
  sebagai argumen.

## Task 3 — Urutan katalog, tanggal WIB, dan teks status (23 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 3-1 | `npx vitest run tests/room-format.test.ts tests/catalog.test.ts` | Lulus | 19 test lulus. | Lulus |
| 3-2 | `npx tsc --noEmit`, `npm run lint` | Tanpa error | Kode keluar 0. | Lulus |
| 3-3 | Percobaan negatif: `shownStatus` membaca status di luar daftar sebagai `available` | Gagal | 2 test gagal: "puts a status outside the list in the unconfirmed group, never with available rooms" dan "reads a status outside the list as unconfirmed, never as available". `lib/room-format.ts` dikembalikan dari salinan di scratchpad, SHA-256 sama. | Lulus |
| 3-4 | `npm run test:all` | Lulus | Unit: 53 berkas, 878 test lulus. Emulator: 37 berkas, 634 test lulus. | Lulus |
| 3-5 | `npm run test:e2e` | Lulus | 121 test lulus. | Lulus |

Berkas:

- `web/lib/catalog.ts` (baru, murni): `sortCatalogRooms`, kelompok tersedia,
  belum terkonfirmasi, lalu terisi, dengan kode di dalam kelompok; status di
  luar daftar masuk kelompok belum terkonfirmasi (CP2).
- `web/lib/room-format.ts`: `formatWibDate`, `shownStatus`, `UNCONFIRMED_NOTE`,
  dan `statusNote` ("Diperbarui {tanggal WIB}" untuk tersedia dan terisi,
  tanpa tanggal bila waktunya kosong; "Ketersediaan belum dikonfirmasi" untuk
  belum terkonfirmasi). Label tetap `ROOM_STATUS_LABELS` yang sudah ada.
- `web/tests/catalog.test.ts` (baru) dan `web/tests/room-format.test.ts`:
  batas hari WIB 16.59 dan 17.00 UTC, `statusUpdatedAt` kosong, status di
  luar daftar, dan label serta teks ketiga status yang tidak kosong dan saling
  berbeda. Keterangan tersedia dan terisi sama-sama "Diperbarui {tanggal}",
  jadi yang diuji saling berbeda adalah label dan gabungan label dengan
  keterangannya.

## Task 4 — QR Code di server (23 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 4-1 | `npx vitest run tests/qr-code.test.ts` | Lulus | 7 test lulus. | Lulus |
| 4-2 | `npx tsc --noEmit`, `npm run lint` | Tanpa error | Kode keluar 0. | Lulus |
| 4-3 | Percobaan negatif: koreksi kesalahan `L` dan zona tepi 1 modul | Gagal | 3 test gagal: "is the library's SVG for exactly that URL, with error correction M and a quiet zone of 4 modules", "has a quiet zone of 4 modules around the code", dan "gives different codes for different URLs". `lib/server/qr-code.ts` dikembalikan dari salinan di scratchpad, SHA-256 sama. | Lulus |
| 4-4 | `npm run test:all` | Lulus | Unit: 54 berkas, 885 test lulus. Emulator: 37 berkas, 634 test lulus. | Lulus |
| 4-5 | `npm run test:e2e` | Lulus | 121 test lulus. | Lulus |

Berkas:

- `web/lib/server/qr-code.ts` (baru, `server-only`): `qrCodeSvg(url)` dengan
  `qrcode-generator`, koreksi kesalahan M, zona tepi 4 modul (C8), dibuat
  setiap panggilan (C9), `null` bila pustaka gagal.
- `web/components/catalog/qr-code.tsx` (baru, server): data URI SVG 192 × 192
  px, alt "QR Code untuk {url}", keterangan "Pindai untuk membuka halaman
  ini", dan tidak merender apa pun bila hasilnya `null`.
- `web/tests/qr-code.test.ts` (baru): SVG sama dengan keluaran pustaka untuk
  URL itu, zona tepi 4 modul, URL berbeda memberi SVG berbeda, pustaka yang
  gagal memberi `null` dan komponen kosong, serta isi data URI sama dengan
  SVG. Komponen belum dipakai halaman mana pun; itu task 8 dan 11. Pemindaian
  sungguhan tetap **[nyata]** R4.8.

## Task 4a — Token tampilan, huruf, dan ikon (23 November 2026)

Pemeriksaan awal:

- **Lisensi Plus Jakarta Sans:** SIL Open Font License 1.1. Sumber, diunduh 23
  November 2026: `https://raw.githubusercontent.com/google/fonts/main/ofl/plusjakartasans/METADATA.pb`
  (`license: "OFL"`, `name: "Plus Jakarta Sans"`, `designer: "Tokotype"`) dan
  `OFL.txt` di folder yang sama ("Copyright 2020 The Plus Jakarta Sans Project
  Authors (https://github.com/tokotype/PlusJakartaSans)"; "licensed under the
  SIL Open Font License, Version 1.1").
- **Data huruf di `next` 16.4.6** (`dist/compiled/@next/font/dist/google/font-data.json`):
  berat 200 sampai 800 dan `variable`, sumbu `wght` 200–800, subset `latin`
  tersedia. Berat 400–800 tercakup berkas variabel.
- **Unduhan saat build di PC:** `npm run build` lulus (log
  `113-pc4a-build-font.log`); empat berkas `.woff2` di `.next/static/media/`,
  satu bertanda preload (`.p.`).
- **Nama keluarga di CSS hasil build:** `@font-face{font-family:Plus Jakarta Sans`
  dan `Plus Jakarta Sans Fallback`, tanpa awalan buatan. Nama ini yang
  diperiksa `fonts.spec.ts`. Build di Cloud Build tetap **[belum
  terverifikasi]** sampai `gcp-deployment`.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 4a-1 | `npx vitest run tests/design-tokens.test.ts tests/no-emoji.test.ts tests/status-pill.test.ts` | Lulus | 38 test kontras dan token, lalu 55 test emoji dan `StatusPill`, lulus. | Lulus |
| 4a-2 | `npx tsc --noEmit`, `npm run lint` | Tanpa error | Kode keluar 0. | Lulus |
| 4a-3 | `npm run test:all` (run pertama) | Lulus | Unit: 57 berkas, 978 test lulus. Emulator: 37 berkas, 634 test lulus. | Lulus |
| 4a-4 | `npm run test:e2e` (run pertama) | Lulus | **Gagal:** 18 gagal, 107 lulus. 13 test `rooms-panel.spec.ts` dan `rooms-photos.spec.ts` gagal di `expectFitsPhoneWidth` ("page width at 360 px", diterima 405), dan 5 test unggah foto habis waktu (60 detik). Penyebab: kolom berkas bawaan browser di `photo-manager.tsx` lebih lebar dengan huruf baru dan melebarkan halaman ubah kamar. `fonts.spec.ts` sudah lulus. | Gagal, diperbaiki |
| 4a-5 | Perbaikan: kolom berkas diberi `w-full max-w-full min-w-0`; `npm run build`, lalu `playwright test e2e/rooms-panel.spec.ts e2e/rooms-photos.spec.ts` lewat emulator | Lulus | 35 test lulus. | Lulus |
| 4a-6 | Percobaan negatif: `placeholder-ink` menjadi #6E6658 (nilai mockup lama, 3,96:1) di `docs/tampilan.md` dan `web/app/globals.css` | Gagal | 3 test gagal: "keep the values set by the owner (C16)", "placeholder-ink on placeholder-a (teks) meets its minimum, and the written ratio is the computed one", dan "placeholder-ink on placeholder-b (teks) …". Kedua berkas dikembalikan dari salinan di scratchpad, SHA-256 sama. | Lulus |
| 4a-7 | `npm run test:all` (run kedua) | Lulus | Unit: 57 berkas, 978 test lulus. Emulator: 37 berkas, 634 test lulus. | Lulus |
| 4a-8 | `npm run test:e2e` (run kedua, termasuk `npm run build`) | Lulus | 125 test lulus, termasuk 4 test `fonts.spec.ts`. | Lulus |

Berkas:

- `web/app/globals.css`: 27 token `@theme` dari "Token warna", `--font-sans`
  dari variabel huruf (`@theme inline`), `color-scheme: light` (C15), dan
  penanda fokus 2 px `accent`.
- `web/app/layout.tsx`: `Plus_Jakarta_Sans` (`subsets: ["latin"]`,
  `display: "swap"`, `variable: "--font-plus-jakarta-sans"`) di `<html>`;
  `body` berlatar `page` dengan teks `ink`.
- `web/components/ui/icons.tsx` (baru): sepuluh ikon SVG garis, `aria-hidden`,
  `stroke="currentColor"`.
- `web/components/ui/status-pill.tsx` (baru): `StatusPill` dengan teks, ikon,
  dan warna; belum terkonfirmasi memakai lingkaran info dan garis putus.
- `web/app/error.tsx`, `global-error.tsx`, `not-found.tsx`: token, kolom 480 px,
  tautan dan tombol setinggi 44 px; teks tetap, termasuk "Kembali ke katalog".
  `global-error.tsx` mengganti tata letak akar, jadi memakai huruf cadangan
  sistem.
- `web/components/rooms/photo-manager.tsx`: kolom berkas tidak lagi melebarkan
  halaman (4a-4).
- Test baru: `web/tests/design-tokens.test.ts`, `no-emoji.test.ts`,
  `status-pill.test.ts`, dan `web/e2e/fonts.spec.ts`.
- Dokumen: `docs/tampilan.md` (hasil uji dan catatan huruf), dan
  `.kiro/specs/public-catalog/design.md` (risiko huruf terjawab, C16
  disetujui).

## Perbaikan lockfile (23 November 2026)

Lingkungan: PC, Windows 11, Node.js v24.16.0, npm 11.13.0 (Node.js di PC
sudah diperbarui pemilik repo, sama dengan image). Pemilik repo menemukan
bahwa `web/package-lock.json` sejak `fd90ddf` (task 1) gagal di
`npm ci --dry-run --ignore-scripts` dengan npm 11 di Linux. Setiap pemeriksaan
lockfile dijalankan di folder kosong di scratchpad yang hanya berisi salinan
`package.json` dan `package-lock.json`.

| No | Perintah | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| L-1 | `npm ci --dry-run --ignore-scripts` dengan lockfile `HEAD` (`36a58f8`, sama dengan `fd90ddf`) | Gagal seperti temuan pemilik repo | Kode keluar 1, `EUSAGE`: `Missing: @emnapi/runtime@1.11.3 from lock file`, `Missing: @emnapi/core@2.0.0-beta.2 from lock file`. Masalahnya juga muncul di Windows. | Lulus |
| L-2 | Sama, dengan `package.json` dan lockfile `fd90ddf~1` | Lulus (pembanding) | Kode keluar 0, 580 paket. | Lulus |
| L-3 | Cara A: lockfile `fd90ddf~1` dan `package.json` saat ini, lalu `npm install --package-lock-only --ignore-scripts --no-audit --no-fund` | Hanya entri `qrcode-generator` bertambah | Dry-run lulus, tetapi npm juga menambah `"devOptional": true` di `@types/react` dan `csstype`. Tidak dipakai. | Ditolak |
| L-4 | Cara B: lockfile `fd90ddf~1`, lalu dua bagian ditambah dengan alat Edit: `"qrcode-generator": "2.0.4"` di dependensi root dan entri `node_modules/qrcode-generator` (`resolved`, `integrity`, dan `license` sama dengan `npm view qrcode-generator@2.0.4`) | Dry-run lulus | Kode keluar 0, 581 paket, termasuk `qrcode-generator 2.0.4`. | Lulus |
| L-5 | `git diff fd90ddf~1 -- web/package-lock.json` | Hanya entri `qrcode-generator` | 7 baris ditambah: satu baris dependensi root dan satu entri paket. Tidak ada baris lain. | Lulus |
| L-6 | `git diff HEAD -- web/package-lock.json` | Entri yang hilang kembali | 182 baris ditambah, 26 dihapus: `node_modules/@emnapi/core` dan `node_modules/@emnapi/runtime` kembali, 44 baris `"libc"` kembali, tanda `peer` kembali seperti `fd90ddf~1`. | Lulus |
| L-7 | `npm ci` di `web`, lalu `npm ls qrcode-generator sharp @emnapi/runtime --all` dan `npm ls --all` | Lulus | `npm ci` kode keluar 0; `qrcode-generator@2.0.4`, `sharp@0.35.5`, `@emnapi/runtime@1.11.3`; `npm ls --all` kode keluar 0. SHA-256 lockfile sama sebelum dan sesudah `npm ci`. | Lulus |
| L-8 | `npm run test:all` | Lulus | Unit: 57 berkas, 988 test lulus. Emulator: 37 berkas, 636 test lulus. 3,7 menit. | Lulus |
| L-9 | `npm run test:e2e` (termasuk `npm run build`) | Lulus | Build lulus; 130 test lulus. | Lulus |

Catatan:

- L-1 sekaligus percobaan negatif untuk pengaman baru: lockfile yang rusak
  memang gagal di pemeriksaan itu. Lockfile rusak disimpan di scratchpad;
  `web/package-lock.json` diganti dengan hasil L-4, bukan dengan
  `git checkout`.
- Pengaman **[turunan]**: `CLAUDE.md` bagian 2 kini mewajibkan
  `npm ci --dry-run --ignore-scripts` di folder kosong untuk setiap commit yang
  mengubah `web/package-lock.json`. `README.md` bagian 2 memuat langkah
  PowerShell yang sama.
- Pemeriksaan otomatis tanpa jaringan diusulkan ke pemilik repo, lalu
  disetujui dan dipasang (bagian berikut).
- Firebase membutuhkan Node.js >= 24.12.0 (`engines` di 14 paket `@firebase/*`
  di lockfile), jadi Node.js 24.11.1 yang dipakai di PC sebelumnya sudah di
  bawah syarat. `engines.node` di `web/package.json` masih `>=22.12.0`; tidak
  diubah di sini; dinaikkan di bagian berikut.
- `npm ci` melaporkan 5 kerentanan "high", sama dengan task 1.

## Test lockfile dan `engines.node` (23 November 2026)

Keputusan pemilik repo atas laporan perbaikan lockfile. Lingkungan sama:
PC, Node.js v24.16.0, npm 11.13.0.

Perubahan:

- `web/tests/lockfile.test.ts` (baru, **[turunan]**). Test ini hanya membaca
  `package.json` dan `package-lock.json`, tanpa jaringan dan tanpa
  `node_modules`. Isinya:
  - lockfile versi 3;
  - dependensi root dan `engines` di lockfile sama dengan `package.json`;
  - setiap nama di `dependencies`, `optionalDependencies`, dan peer yang
    tidak opsional pada setiap entri ditemukan lewat penelusuran
    `node_modules` ke atas, seperti Node.js. Untuk root, `devDependencies`
    juga diperiksa.

  Yang diperiksa hanya nama, tanpa rentang versi, karena tidak ada paket
  `semver`. Pemeriksaan `npm ci --dry-run` tetap wajib.
- `web/package.json` dan root `web/package-lock.json`: `engines.node` dari
  `>=22.12.0` menjadi `>=24.12.0`. Keduanya diubah satu baris dengan alat
  Edit; `npm install --package-lock-only` tidak dipakai, karena npm 11.13.0
  ikut menambah `devOptional` (L-3).
- `web/tests/dockerfile.test.ts`: test baru "uses a Node.js image that meets
  engines.node". `engines.node` harus berbentuk `>=X.Y.Z`, dan setiap
  `FROM node:X.Y.Z` di `web/Dockerfile` (kini 24.16.0 di ketiga tahap) harus
  memenuhinya.
- `README.md` bagian 1: Node.js 24.12.0 atau lebih baru, diuji 24.16.0.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| E-1 | `npx vitest run tests/lockfile.test.ts` dengan lockfile saat ini | Lulus | 4 test lulus. | Lulus |
| E-2 | Percobaan negatif: lockfile rusak dari `git show fd90ddf:web/package-lock.json`, sebelum `engines` diubah | Gagal, menyebut `@emnapi/runtime` | 1 dari 4 gagal: "has an entry for every dependency each package needs, on every platform". Daftar yang hilang antara lain `node_modules/@img/sharp-wasm32 -> @emnapi/runtime`, `node_modules/@napi-rs/wasm-runtime -> @emnapi/core`, dan `node_modules/@rolldown/binding-wasm32-wasi -> @emnapi/core`. Lockfile dikembalikan dari salinan di scratchpad, SHA-256 sama. | Lulus |
| E-3 | `npx vitest run tests/lockfile.test.ts tests/dockerfile.test.ts`, `npx tsc --noEmit`, `npx eslint` kedua berkas | Lulus | 29 test lulus; tsc dan eslint kode keluar 0. | Lulus |
| E-4 | Percobaan negatif: `engines.node` di `package.json` menjadi `>=24.17.0` (satu baris, `sed`) | Gagal | 2 dari 29 gagal: "uses a Node.js image that meets engines.node" (`FROM node:24.16.0 does not meet engines.node >=24.17.0`) dan "records the same root dependencies and engines as package.json". `package.json` dikembalikan dari salinan, SHA-256 sama. | Lulus |
| E-5 | `npm ci --dry-run --ignore-scripts` di folder kosong berisi `package.json` dan `package-lock.json` baru | Lulus | Kode keluar 0, 581 paket. | Lulus |
| E-6 | `git diff -- web/package-lock.json` | Satu baris | Hanya `"node": ">=22.12.0"` menjadi `">=24.12.0"` di root. | Lulus |
| E-7 | `npm ci`, `npm ls --all` | Lulus | 581 paket, tanpa peringatan `EBADENGINE`; kedua kode keluar 0. | Lulus |
| E-8 | `npm run test:all` | Lulus | Unit: 58 berkas, 993 test lulus. Emulator: 37 berkas, 636 test lulus. 3,8 menit. Tanpa crash 0xC0000409. | Lulus |
| E-9 | `npm run test:e2e` (termasuk build) | Lulus | Build lulus; 130 test lulus. Tanpa crash 0xC0000409. | Lulus |

## Task 5 — Kartu kamar, status, dan foto pengganti (24 November 2026)

PC, Windows 11, Node.js v24.16.0, npm 11.13.0; hanya emulator
`demo-kost-umik-susi`. Kamar di test adalah kamar buatan (`UJI-K1`), tanpa
Rp600 ribu. Log di scratchpad sesi, nomor 182 sampai 186. Tidak ada paket
baru; `web/package-lock.json` tidak berubah.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 5-1 | `npx vitest run tests/room-card.test.ts tests/catalog.test.ts` | Lulus | 22 test lulus (log 182). | Lulus |
| 5-2 | N-5a dan N-5b: `StatusPill` belum terkonfirmasi memakai `CheckIcon` di `components/ui/status-pill.tsx`; `CARD_FACILITY_LIMIT` menjadi 5 di `lib/catalog.ts`; test yang sama | Gagal | 4 test gagal: "has no Tersedia, no check icon, no available colours, and no date", "shows four facilities and counts the rest (C3)", "shows at most four labels", dan "counts the rest after four" (log 183). Kedua berkas dikembalikan dari salinan, SHA-256 sama (`dc6cbcdb…`, `872cd9b9…`). | Lulus |
| 5-3 | `npx tsc --noEmit`, `npm run lint` | Tanpa error | Kode keluar 0 (log 184). | Lulus |
| 5-4 | `npm run test:all` | Lulus | Unit: 59 berkas, 1017 test lulus. Emulator: 37 berkas, 636 test lulus (log 185). | Lulus |
| 5-5 | `npm run test:e2e` (termasuk build) | Lulus | 131 test lulus (log 186). Kartu belum dipakai halaman; e2e kartu di task 6. | Lulus |

Crash 0xC0000409 tidak muncul di log 182 sampai 186.

Bukti per kriteria (unit, `web/tests/room-card.test.ts`): satu tautan ke
`/kamar/{kode}` (R1.3); kode, tipe, nama, harga, letak, AC, tanggal, dan
fasilitas (R1.2, C17); foto `thumb.webp` dengan lebar dan tinggi tersimpan
serta alt `photoAltText` (R7.4); `loading="eager"` untuk tiga kartu pertama
dan `lazy` sesudahnya (C2); kotak "Foto belum tersedia" tanpa foto (R2.7);
"Harga belum tersedia" tanpa angka (R2.5); AC tepat sekali dari `hasAc`
(`room-management` R11.9); empat fasilitas lalu "dan {n} lainnya" (C3);
label data dan status simulasi terpisah (R6.1); belum terkonfirmasi tanpa
"Tersedia", tanpa centang, tanpa warna tersedia, dan tanpa tanggal (R1.5,
CP1); `RoomStatus` menulis label dan keterangan sebagai teks (C4, R7.11);
`room-card.tsx` tanpa `wa.me` dan tanpa `sendBeacon` (R3.7). Foto gagal
dimuat (R2.6) diuji e2e di task 9.

Berkas:

- `web/components/catalog/room-card.tsx`, `room-status.tsx`,
  `photo-with-fallback.tsx` (klien), dan `photo-placeholder.tsx` (baru).
- `web/lib/catalog.ts`: `cardFacilityText` dan `CARD_FACILITY_LIMIT`.
- `web/lib/room-format.ts`: `acLabel`.
- Test: `web/tests/room-card.test.ts` (baru), `web/tests/catalog.test.ts`.
- Spec: `design.md` C17 dan catatan foto pengganti.

## Task 6 — Halaman katalog `/` (24 November 2026)

Lingkungan sama dengan task 5. Kamar buatan `E2E-K-…`, termasuk satu kamar
berlabel simulasi, tanpa Rp600 ribu. Log nomor 188 sampai 193.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 6-1 | `npx tsc --noEmit`, `npm run lint` | Tanpa error | `tsc` keluar 0. Lint run pertama menolak `<a href="/">` di pesan gagal (`no-html-link-for-pages`); tautan itu sengaja memuat ulang penuh, jadi diberi `eslint-disable-next-line` dengan alasannya, lalu lint keluar 0 (log 188). | Lulus |
| 6-2 | `npm run build`, lalu `playwright test e2e/catalog.spec.ts e2e/room-page.spec.ts e2e/fonts.spec.ts e2e/firebase-bundle.spec.ts` | Lulus | Run pertama: 41 lulus, 1 gagal. `src` foto kartu terbaca sebagai URL lengkap, karena `next/image` memasang ulang `src` sesudah hydration (penangkap error awal, lihat design "Foto dengan pengganti"); test diubah memeriksa path-nya. Server juga mencatat satu `unhandledRejection: Cannot pipe to a closed or destroyed stream` saat test K16 berpindah dari panel sebelum halaman selesai dialirkan; test kini menunggu `load` dulu (log 189). | Gagal, diperbaiki |
| 6-3 | `playwright test e2e/catalog.spec.ts` | Lulus | 9 test lulus, tanpa pesan `unhandledRejection` (log 190). | Lulus |
| 6-4 | N-6a dan N-6b: `CatalogRooms` tidak memanggil `sortCatalogRooms`, dan kotak simulasi selalu tampil, di `components/catalog/catalog-rooms.tsx`; build dan `e2e/catalog.spec.ts` | Gagal | 2 test gagal: "shows every public room as a card, in catalogue order, …" (urutan menurut kode saja) dan "shows one simulation notice only while a simulated room is public (R1.12, R6.1)" (`toHaveCount(0)`); 7 lulus (log 191). Berkas dikembalikan dari salinan, SHA-256 sama (`641cecbe…`). | Lulus |
| 6-5 | `npm run test:all` | Lulus | Unit: 59 berkas, 1019 test lulus. Emulator: 37 berkas, 636 test lulus (log 192). | Lulus |
| 6-6 | `npm run test:e2e` | Lulus | 140 test lulus (log 193). | Lulus |

Crash 0xC0000409 tidak muncul di log 188 sampai 193.

Bukti per kriteria (`web/e2e/catalog.spec.ts`, 360 px):

- R1.1, R1.4, CP2: kartu urut tersedia (kode), belum terkonfirmasi, terisi
  (kode); kamar `E2E-K-A0` terisi sengaja paling awal menurut kode supaya
  urutan menurut kode saja gagal. Draf dan tidak aktif tidak tampil.
- R1.2, R1.3, R1.6, R1.11, R2.7, R7.4: fakta kartu, tautan ke
  `/kamar/{kode}`, kamar terisi tetap tampil, foto `thumb.webp` setinggi
  190 px, dan kotak "Foto belum tersedia".
- R1.5, CP1, C4: kartu belum terkonfirmasi tanpa "Tersedia", tanpa tanggal,
  dan tanpa centang; dengan `forcedColors: "active"` setiap status tetap
  terbaca sebagai teks.
- `room-management` R11.9: "AC" tepat sekali per kartu, termasuk dokumen lama
  yang menulis "AC" di `facilities`.
- R1.12, R6.1: satu kotak simulasi saat kamar simulasi tampil, hilang setelah
  kamar itu menjadi draf; label per kartu.
- R1.7: keterangan kosong. R1.8: server dengan Firestore di port tertutup
  menampilkan pesan gagal dan "Muat ulang", tanpa keterangan kosong.
- R1.9, R6.2, R7.6: HTML awal memuat "Memuat daftar kamar…" dan kode setiap
  kamar publik, tanpa draf, kamar tidak aktif, `createRequestId`,
  `verificationStatus`, `dataSource`, atau `statusSource`.
- `room-management` R1.11, K16: angka ketiga kotak jumlah di
  `/pengelola/kamar` sama dengan jumlah kartu per status di `/`, untuk data
  yang memuat draf dan kamar tidak aktif.
- R3.7: tidak ada tautan `wa.me` di katalog (tautan umum menyusul di task 8).
- R1.10, C1: tempat "Paling banyak ditanyakan" dan widget chat berupa
  komentar di `page.tsx`.

Tiga baris harapan di `catalog.spec.ts` (urutan, kode di HTML, jumlah K16)
diubah dengan `sed` satu baris per tempat saat kamar `E2E-K-A0` ditambahkan;
`git diff` diperiksa sebelum commit.

Berkas:

- `web/app/(public)/page.tsx`: katalog menggantikan placeholder.
- `web/components/catalog/catalog-header.tsx` dan `catalog-rooms.tsx` (baru).
- `web/lib/server/site.ts`: `KOST_CITY`.
- Test: `web/e2e/catalog.spec.ts` (baru).
- Spec: `design.md` C18 dan letak komponen.

## Task 7 — Alamat dan peta (24 November 2026)

Lingkungan sama dengan task 5. Alamat, nomor WhatsApp, dan titik peta berupa
nilai uji berlabel di `web/e2e/env.ts`: "Alamat uji e2e", 620000000000, dan
-0,25, 0,75 (laut di Teluk Guinea, jelas bukan lokasi kost) (R5.6). Log nomor
195 sampai 208.

Pemeriksaan awal (agen pembaca halaman, 24 November 2026):

- **Tile Usage Policy OSMF**, `https://operations.osmfoundation.org/policies/tiles/`
  (halaman tanpa tanggal pembaruan). Tidak meminta kunci API ("We welcome
  creative uses and do not require you to use a specific API"), mengizinkan
  "Normal interactive viewing by a human", dan mewajibkan atribusi yang
  terlihat, HTTPS, dan Referer yang sah. Kebijakan itu melarang "Set a
  restrictive Referrer-Policy that prevents the HTTP Referer header being
  sent", dan lalu lintas yang membuang referer "may be blocked without
  notice". Larangan ini bertentangan dengan `referrerPolicy="no-referrer"` di
  C10.
- **Wiki OpenStreetMap "Export"**, `https://wiki.openstreetmap.org/wiki/Export`
  (terakhir disunting 9 September 2026). Potongan HTML embed memuat peta
  "within an iframe" dan boleh dipakai "on any web page elsewhere on the
  web". Tidak ada larangan embed. Atribusi baku: "© OpenStreetMap
  contributors" dengan tautan ke `https://www.openstreetmap.org/copyright`.
- Pemilik repo memutuskan, 24 November 2026: iframe memakai
  `referrerPolicy="strict-origin-when-cross-origin"`, C10 diubah, dan test
  membuktikan bahwa OpenStreetMap hanya menerima origin, tanpa path halaman.
  Header `Referrer-Policy` aplikasi tidak boleh mengalahkannya. Atribusi
  selalu tampil di dekat peta, dan tidak ada request ke OpenStreetMap sebelum
  diketuk (`docs/keputusan.md`).

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 7-1 | `npx tsc --noEmit`, `npm run lint` | Tanpa error | Run pertama `tsc` gagal di `playwright.config.ts` (tipe `env` server baru tidak cocok dengan `TestConfigWebServer`); daftar server diberi tipe `ServerRun[]`, lalu `tsc` dan lint keluar 0 (log 195). | Lulus |
| 7-2 | `npx vitest run tests/map-links.test.ts` | Lulus | 5 test lulus (log 196). | Lulus |
| 7-3 | `npm run build`, lalu `playwright test e2e/site-location.spec.ts e2e/catalog.spec.ts e2e/no-google-credentials.spec.ts` | Lulus | 17 test lulus (log 197). | Lulus |
| 7-4 | N-7b: `MAP_BBOX_MARGIN` 0,05 di `lib/map-links.ts`; `tests/map-links.test.ts` | Gagal | 2 test gagal: "frames the point with a margin of 0.005 degrees and puts a marker on it" dan "rounds the box to six decimals" (log 198). | Lulus |
| 7-5 | N-7a: iframe langsung dimuat (`useState(true)`) di `components/catalog/map-preview.tsx`; build dan `e2e/site-location.spec.ts` | Gagal | 5 test gagal, semuanya karena tombol "Tampilkan peta" tidak ada (log 199). Percobaan ini tidak membuktikan pemeriksaan request, jadi ditambah 7-6. | Lulus |
| 7-6 | N-7a2: tombol tetap ada, tetapi kotak awal memuat `<img src="https://tile.openstreetmap.org/0/0/0.png">` | Gagal | "loads nothing from OpenStreetMap or any other host before the tap (R5.8, R6.4, CP6)" gagal dengan daftar request berisi `https://tile.openstreetmap.org/0/0/0.png`. Test kedua ikut gagal karena request pertama yang dibatalkan bukan embed (log 200). Di test pertama request itu tidak dibatalkan, jadi browser uji kemungkinan sungguh meminta satu tile dari `tile.openstreetmap.org` sekali. | Lulus |
| 7-7 | N-7c: `MAP_REFERRER_POLICY` menjadi `no-referrer` | Gagal | Test Referer gagal pada atribut `referrerpolicy` (diterima `no-referrer`) (log 201). Sesudah run ini, test diubah memeriksa header Referer lebih dulu, lalu atribut. | Lulus |
| 7-8 | N-7d: `MAP_REFERRER_POLICY` menjadi `unsafe-url` | Gagal | "after the tap, embeds the test point and sends OpenStreetMap only the origin as Referer (R5.3, C10)" gagal: Referer diharapkan `http://127.0.0.1:3100/`, diterima `http://127.0.0.1:3100/?asal=uji-peta` (log 202). | Lulus |
| 7-9 | `npm run test:all` (run pertama) | Lulus | **Gagal:** "components/catalog/map-preview.tsx holds no emoji". Tanda © (U+00A9) termasuk `Extended_Pictographic`. Unit: 1 gagal, 1026 lulus (log 203). | Gagal, diperbaiki |
| 7-10 | Perbaikan: `tests/no-emoji.test.ts` mengecualikan hanya © tanpa penanda variasi emoji (U+FE0F), dengan test bahwa ©+FE0F, ®, dan emoji lain tetap tertangkap; `npx vitest run tests/no-emoji.test.ts` | Lulus | 59 test lulus (log 205). | Lulus |
| 7-11 | `npm run test:all` (run kedua) | Lulus | **Gagal:** unit 60 berkas, 1028 test lulus. Emulator: 1 gagal, 635 lulus. Yang gagal "lets at most 20 of 25 messages of one visitor through, and never counts more than 20" (`tests/emulator/chat-quota.test.ts`), `expected 0 to be greater than 0` setelah 20,9 detik: tidak satu pun dari 25 transaksi bersamaan lolos. Task ini tidak menyentuh kode chat; test ini peka pada perebutan transaksi di emulator (lihat `project-foundation.md`, "Penyelidikan kegagalan chat-quota"). Dijalankan ulang tanpa perubahan (log 206). | Gagal, tidak terkait |
| 7-12 | `npm run test:all` (run ketiga, tanpa perubahan) | Lulus | Unit: 60 berkas, 1028 test lulus. Emulator: 37 berkas, 636 test lulus (log 207). | Lulus |
| 7-13 | `npm run test:e2e` | Lulus | 146 test lulus (log 208). | Lulus |

Setiap percobaan negatif dikembalikan dari salinan di scratchpad, dan SHA-256
kedua berkas sama dengan sebelum diubah (`d7f15991…` untuk `map-preview.tsx`,
`a7b12413…` untuk `map-links.ts`). Crash 0xC0000409 tidak muncul di log 195
sampai 208.

Bukti per kriteria (`web/e2e/site-location.spec.ts` di `/`, 360 px, dan
`web/tests/map-links.test.ts`):

- R5.8, R6.4, CP6: sejak sebelum halaman dimuat sampai `networkidle`, setiap
  request menuju origin `kost-web`, tidak ada request ke OpenStreetMap, dan
  tidak ada iframe. Jawaban `/` tanpa header `Referrer-Policy`.
- R5.3, C10: sesudah diketuk, iframe `src` sama dengan URL embed dengan bbox
  `0.745,-0.255,0.755,-0.245` dan penanda di titik uji, `title` "Peta lokasi
  Kost Umik Susi", tinggi 240 px. Request embed (dibatalkan `page.route`)
  membawa Referer `http://127.0.0.1:3100/`, bukan
  `http://127.0.0.1:3100/?asal=uji-peta`.
- R5.1, R5.2, R5.4, R5.6: alamat dari konfigurasi dan tautan "Buka di Google
  Maps" ke Maps URLs resmi (`target="_blank"`, `rel="noopener noreferrer"`)
  tetap tampil saat OpenStreetMap diblokir.
- Atribusi "© kontributor OpenStreetMap" bertaut ke halaman copyright, tampil
  sebelum dan sesudah peta dimuat.
- R5.5: server `BARE_SITE_SERVER` tanpa koordinat hanya menampilkan alamat,
  tanpa tombol, tautan Maps, atau atribusi.
- R7.9: tombol "Tampilkan peta" dan tautan Maps setinggi minimal 44 px; kotak
  awal 240 px, sama dengan iframe.
- Unit: Maps URLs tanpa kunci, bbox ±0,005 dibulatkan enam desimal, dan URL
  embed tetap di `https://www.openstreetmap.org`.

Berkas:

- `web/components/catalog/site-location.tsx`, `map-preview.tsx` (klien), dan
  `catalog-contact.tsx` (baru); `web/app/(public)/page.tsx` memasang bagian
  lokasi di luar batas Suspense kamar.
- `web/lib/map-links.ts` (baru).
- `web/e2e/env.ts`: nilai uji `WHATSAPP_NUMBER`, `KOST_MAP_LAT`, dan
  `KOST_MAP_LNG` di `SERVER_ENV`, `E2E_SITE`, dan `BARE_SITE_SERVER`;
  `web/playwright.config.ts`: server keempat.
- Test: `web/e2e/site-location.spec.ts`, `web/tests/map-links.test.ts` (baru),
  `web/tests/no-emoji.test.ts` (pengecualian ©).
- Spec dan dokumen: `design.md` C10 dan risiko embed, `docs/keputusan.md`,
  `docs/tampilan.md` (catatan ©).

## Task 8 — "Tanya pengelola" dan nomor WhatsApp kosong (24 November 2026)

Lingkungan sama dengan task 5. Nomor WhatsApp uji 620000000000;
`https://wa.me/` tidak pernah dihubungi, karena tab baru dijawab
`context.route`. Log nomor 210 sampai 216.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 8-1 | `npx tsc --noEmit`, `npm run lint` | Tanpa error | Kode keluar 0 (log 210). | Lulus |
| 8-2 | `npx vitest run tests/catalog-static.test.ts tests/no-emoji.test.ts` | Lulus | 64 test lulus (log 211). | Lulus |
| 8-3 | `npm run build`, lalu `playwright test e2e/catalog.spec.ts e2e/site-location.spec.ts` | Lulus | 22 test lulus (log 212). | Lulus |
| 8-4 | N-8a: `ask-manager-link.tsx` menjadi komponen klien yang mengirim `sendBeacon` ke `/api/whatsapp-clicks` saat diklik; `tests/catalog-static.test.ts` | Gagal | "sends no beacon and makes no request, so it is never counted as a click" gagal (log 213). | Lulus |
| 8-5 | N-8a dan N-8b: yang sama, ditambah `share-link.tsx` tidak memfokuskan dan memilih kolom saat salin gagal; build dan `e2e/catalog.spec.ts` | Gagal | 2 test gagal: "links to WhatsApp with the general message and records no click (R3.9)" (daftar request klik tidak kosong) dan "copies the catalogue link, and selects it with a message when copying fails (R4.2, R4.9)" (`toBeFocused`); 14 lulus (log 214). Kedua berkas dikembalikan dari salinan, SHA-256 sama (`44e4b070…`, `f7556a5a…`). | Lulus |
| 8-6 | `npm run test:all` | Lulus | Unit: 61 berkas, 1033 test lulus. Emulator: 37 berkas, 636 test lulus (log 215). | Lulus |
| 8-7 | `npm run test:e2e` | Lulus | 153 test lulus (log 216). | Lulus |

Crash 0xC0000409 tidak muncul di log 210 sampai 216.

Bukti per kriteria (`web/e2e/catalog.spec.ts`, describe "ask the manager and
share the catalogue", dan `web/tests/catalog-static.test.ts`):

- R3.9: tautan umum `href` sama dengan `whatsappGeneralUrl` untuk nomor uji
  dan berisi pesan template umum, `target="_blank"`, tinggi minimal 48 px. Saat
  diklik, tab baru membuka URL itu dan tidak ada request ke
  `/api/whatsapp-clicks`. Sumbernya tanpa `sendBeacon`, `fetch`, atau
  `"use client"`.
- R3.6, R3.9, C7: di `BARE_SITE_SERVER` tampil "Kontak WhatsApp pengelola
  belum tersedia." tanpa tautan `wa.me`; tautan "Tanya" di kepala tetap
  menuju `#tanya-pengelola`. Unit: nomor `null`, kosong, dan tanpa angka
  memberi keterangan itu.
- R1.7, R5.1: saat katalog kosong dan saat Firestore tidak terjangkau,
  alamat, "Tanya pengelola", dan kartu "Bagikan katalog" tetap tampil.
- R4.5, CP3: di kedua server satu build, QR Code katalog beralt
  "QR Code untuk {PUBLIC_BASE_URL}/", dan SVG di data URI sama dengan keluaran
  `qrcode-generator` untuk URL itu dengan pengaturan C8. Kolom tautan berisi
  URL yang sama.
- R4.2, R4.9: dengan izin clipboard, "Salin tautan" menulis
  `{PUBLIC_BASE_URL}/` ke clipboard dan tampil "Tautan tersalin."; dengan
  clipboard yang menolak, kolom difokuskan dan seluruh teksnya terpilih,
  dengan pesan salin manual. Tombol setinggi minimal 44 px.
- C14: tautan "Tanya" di kepala setinggi minimal 44 px dan membawa blok
  `#tanya-pengelola` ke layar. Catatan kaki C13 tampil; halaman tanpa gulir
  mendatar di 360 px.

Berkas:

- `web/components/catalog/ask-manager-link.tsx`, `share-link.tsx` (klien,
  dipakai ulang task 11) (baru); `catalog-contact.tsx`: blok "Tanya
  pengelola", kartu "Bagikan katalog", dan catatan kaki.
- Test: `web/tests/catalog-static.test.ts` (baru), `web/e2e/catalog.spec.ts`
  (describe baru; pemeriksaan "tanpa `wa.me`" di test task 6 kini hanya untuk
  kartu, karena tautan umum ada di halaman).
- Spec: `design.md` C19.

## Task 9 — Halaman detail `/kamar/{code}` (24 November 2026)

Lingkungan sama dengan task 5. Kamar buatan `E2E-D-…`, termasuk satu kamar
berlabel simulasi, tanpa Rp600 ribu. Log nomor 218 sampai 224.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 9-1 | `npx tsc --noEmit`, `npm run lint` | Tanpa error | Kode keluar 0 (log 218). | Lulus |
| 9-2 | `npx vitest run tests/room-card.test.ts tests/room-page-static.test.ts tests/room-metadata.test.ts tests/no-emoji.test.ts` | Lulus | 92 test lulus, termasuk test metadata (R2.11) dan struktur Suspense halaman kamar (log 219). | Lulus |
| 9-3 | `npm run build`, lalu `playwright test` untuk `room-detail`, `room-page`, `room-facilities`, `room-photo-alt`, `sample-room`, `ml-down`, `rooms-photos`, dan `catalog` | Lulus | 67 test lulus (log 220). | Lulus |
| 9-4 | N-9a dan N-9b: galeri membalik urutan foto di `components/catalog/room-gallery.tsx`; `generateMetadata` melempar lagi error `SERVICE_UNAVAILABLE` (tanpa C5) di `app/(public)/kamar/[code]/page.tsx`; build dan `e2e/room-detail.spec.ts` | Gagal | 2 test gagal: "shows every photo in the stored order, with k / n and thumbnails to #foto-k (R2.1, C11)" (urutan terbalik) dan "shows a failure, not the not-found page, with noindex when Firestore is out of reach (R2.9, C5)" (pesan gagal tidak ada, halaman jatuh ke `error.tsx`); 10 lulus (log 221). Kedua berkas dikembalikan dari salinan, SHA-256 sama (`bdbf1220…`, `2b8e44ba…`). | Lulus |
| 9-5 | `npm run test:all` (run pertama) | Lulus | **Gagal:** "the default text has one source (R7.10) › is written only in lib/room-format.ts". `aria-label="Foto kamar"` di daftar galeri memuat teks bawaan alt foto. Label diganti "Galeri foto" (log 222). | Gagal, diperbaiki |
| 9-6 | `npm run test:all` (run kedua) | Lulus | Unit: 61 berkas, 1036 test lulus. Emulator: 37 berkas, 636 test lulus (log 223). | Lulus |
| 9-7 | `npm run test:e2e` (termasuk build dengan perbaikan 9-5) | Lulus | 165 test lulus (log 224). | Lulus |

Crash 0xC0000409 tidak muncul di log 218 sampai 224.

Bukti per kriteria (`web/e2e/room-detail.spec.ts`, 360 px):

- R2.1, R2.2, CP7: heading "Kamar E2E-D-A1 {nama}", tipe, harga, letak,
  pendingin, dan fasilitas sama dengan dokumen yang dibaca lewat Admin SDK
  (`toPublicFacilities` untuk fasilitas); "AC" tepat sekali
  (`room-management` R11.9); tautan "Semua kamar" ke `/` setinggi minimal
  44 px.
- R2.1, C11: tiga foto `large.webp` dalam urutan tersimpan dengan `id`
  `foto-1` sampai `foto-3` dan penanda "1 / 3" sampai "3 / 3"; gambar kecil
  menuju `#foto-k`, dan mengetuk yang ketiga menggeser baris foto
  (`scrollLeft` > 0) tanpa gulir mendatar halaman; urutan baru tampil setelah
  dokumen diubah. Satu foto: "1 / 1" tanpa gambar kecil. Foto 290 px.
- R2.6: dengan `/foto/**` dibatalkan, kotak pengganti 290 px berisi alt dan
  "Foto belum bisa dimuat.", dan fakta tetap tampil. Ini juga membuktikan
  bahwa error foto sebelum hydration tertangkap (design "Foto dengan
  pengganti").
- R2.7: kamar tanpa foto menampilkan "Foto belum tersedia" tanpa `<img>`.
- R2.5: harga kosong yang ditulis langsung ke dokumen menjadi "Harga belum
  tersedia" tanpa angka.
- R2.3, R2.4, CP1: tersedia dan terisi dengan "Diperbarui {tanggal WIB}";
  belum terkonfirmasi dengan "Ketersediaan belum dikonfirmasi" dan ajakan ke
  pengelola, tanpa "Tersedia", tanpa tanggal, dan tanpa centang.
- R6.1: label data dan status simulasi.
- R2.8, R4.7: kode tidak dikenal, draf, dan tidak aktif mendapat halaman tidak
  ditemukan yang sama dengan "Kembali ke katalog".
- R2.9, C5: dengan Firestore di port tertutup, pesan gagal dengan "Muat
  ulang" ke URL yang sama dan "Kembali ke katalog", bukan halaman tidak
  ditemukan; setiap `meta robots` berisi `noindex`; judul "Kost Umik Susi".
- R2.10, R7.6, R6.2: HTML awal memuat "Memuat data kamar…", nama, dan harga,
  tanpa `createRequestId`, `verificationStatus`, atau `dataSource`.
- R5.1, C10: kartu Lokasi dengan alamat dari konfigurasi; dari halaman kamar,
  request embed OpenStreetMap juga hanya membawa origin sebagai Referer.

Test lama yang disesuaikan, judulnya tetap: `web/e2e/room-facilities.spec.ts`
membaca kotak "Pendingin" (dulu "AC": "Ada"/"Tidak ada") dan daftar
`facility`. Tiga baris harapannya diubah dengan `sed` satu baris per tempat;
`git diff` diperiksa sebelum commit. `room-page.spec.ts`, `sample-room.spec.ts`,
`room-photo-alt.spec.ts`, `ml-down.spec.ts`, dan `rooms-photos.spec.ts` lulus
tanpa perubahan.

Berkas:

- `web/app/(public)/kamar/[code]/page.tsx`: halaman detail, tampilan gagal,
  dan metadata C5.
- `web/components/catalog/room-detail-view.tsx`, `room-gallery.tsx`, dan
  `simulated-labels.tsx` (baru); `room-card.tsx` memakai `SimulatedLabels`.
- Test: `web/e2e/room-detail.spec.ts` (baru), `web/e2e/room-facilities.spec.ts`.
- Spec: `design.md` C20 dan C21.

## Task 9a — Lanjutan kartu katalog dan kartu "Bagikan katalog" (24 November 2026)

Pemilik repo menerima C18, C20, C21, tambahan C10, pengecualian © di test
emoji, dan nilai uji e2e, lalu menerima C17 dan C19 dengan empat perubahan.
R1.11 dan R6.1 (dan `room-management` R1.3, R1.10, K17) diubah lebih dulu,
lalu kode dan test. Lingkungan sama dengan task 5. Log nomor 228 sampai 237.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 9a-1 | Ukur baris panel UJI-S1 dengan `s1-cause.shots.ts` (scratchpad) | Penyebab tinggi baris | Label "Data simulasi" turun ke baris kedua; rincian di `docs/testing/room-management.md`, bagian "Label "Simulasi" di baris (24 November 2026, `public-catalog` task 9a)" (log 228). | Lulus |
| 9a-2 | `npx tsc --noEmit`, `npm run lint` | Tanpa error | Kode keluar 0 (log 229). | Lulus |
| 9a-3 | `npm test` | Lulus | 61 berkas, 1045 test lulus (log 230). | Lulus |
| 9a-4 | N-A2: kartu menulis lagi "Ketersediaan belum dikonfirmasi" untuk belum terkonfirmasi di `components/catalog/room-card.tsx`; `npx vitest run tests/room-card.test.ts` | Gagal | 1 test gagal: "writes its status once, as the pill label, and not again in the facts line (R1.11, C4)"; 15 lulus (log 231). Berkas dikembalikan dari salinan, SHA-256 sama (`242efcc6…`). | Lulus |
| 9a-5 | N-A3: `cardStatusDate` memakai tanggal lengkap di `lib/room-format.ts`; `npx vitest run tests/room-card.test.ts tests/room-format.test.ts` | Gagal | 3 test gagal: "gives Diperbarui with the short date for an available or occupied room", "is one link to the room page with the code, type, price, house, AC, date, and facilities", dan "writes the short WIB date in a time element with the full date as its title (R1.11)"; 35 lulus (log 232). Berkas dikembalikan dari salinan, SHA-256 sama (`7fcd2794…`). | Lulus |
| 9a-6 | `npm run test:all` | Lulus | Unit: 61 berkas, 1045 test lulus. Emulator: 37 berkas, 636 test lulus (log 233). | Lulus |
| 9a-7 | `npm run test:e2e` (run pertama) | Lulus | **Gagal:** "shows one simulation notice only while a simulated room is public (R1.12, R6.1)". Selector test mengambil `<p>` pertama kartu, yang untuk kamar tanpa foto adalah kotak pengganti; selector diganti induk label. 164 lulus (log 234). | Gagal, diperbaiki |
| 9a-8 | `playwright test e2e/catalog.spec.ts e2e/rooms-panel.spec.ts` | Lulus | 43 test lulus (log 235). | Lulus |
| 9a-9 | `npm run test:e2e` (run kedua) | Lulus | 165 test lulus (log 236). | Lulus |
| 9a-10 | `heights.shots.ts` dan `catalog.shots.ts` (scratchpad), build log 236 | Tinggi baris dan tangkapan | UJI-S1 149 menjadi 121 px, baris lain tetap (log 237). | Lulus |

Crash 0xC0000409 tidak muncul di log 228 sampai 237.

Bukti per kriteria:

- R1.11: kartu tersedia dan terisi "Rumah depan · AC · Diperbarui 20 Nov"
  dengan `<time>` ber-`title` tanggal lengkap; kartu belum terkonfirmasi
  "Rumah depan · AC", label "Belum terkonfirmasi" tepat sekali, tanpa
  "Ketersediaan belum dikonfirmasi" (`web/tests/room-card.test.ts`,
  `web/e2e/catalog.spec.ts`). Halaman detail tetap menulis tanggal lengkap
  dan keterangan itu (`web/e2e/room-detail.spec.ts`, tanpa perubahan).
- R6.1: kartu simulasi (data, status, atau keduanya) punya tepat satu label
  "Simulasi" di baris kode, tanpa kedua kalimat penjelasan; kotak
  pemberitahuan tetap (R1.12).
- R4.9, C19: kartu "Bagikan katalog" hanya memuat keterangan QR Code
  "Pindai untuk membuka halaman ini" sebagai kalimat.
- `room-management` R1.3, R1.10: label baris "Simulasi"
  (`web/e2e/rooms-panel.spec.ts`).

`katalog-penuh.png` di `F:\tangkapan-tampilan\` diganti dengan tangkapan log
237 (di luar repo, tidak di-commit); SHA-256 salinan sama dengan sumbernya
(`03f55950…`).

Berkas: `web/lib/room-format.ts` (`formatWibShortDate`, `cardStatusDate`,
`SIMULATED_SHORT_LABEL`), `web/components/catalog/room-card.tsx`,
`catalog-contact.tsx`, `web/components/rooms/room-list.tsx`; test
`web/tests/room-card.test.ts`, `web/tests/room-format.test.ts`,
`web/e2e/catalog.spec.ts`, `web/e2e/rooms-panel.spec.ts`.

## Task 10 — Tombol WhatsApp di halaman detail (24 November 2026)

Lingkungan sama dengan task 5. Kamar buatan `E2E-D-…` dari task 9, tanpa
Rp600 ribu. Nomor WhatsApp nilai uji 620000000000; setiap request ke `wa.me`
dijawab halaman kosong oleh test, jadi tidak ada yang keluar ke WhatsApp.
Log nomor 239 sampai 251.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 10-1 | `npx tsc --noEmit`, `npm run lint`, `npm test` | Lulus | Kode keluar 0; 61 berkas, 1051 test lulus (log 239, 240). | Lulus |
| 10-2 | `npm run build`, lalu `playwright test` untuk `room-detail`, `whatsapp-click`, `ml-down`, `room-page`, dan `sample-room` | Lulus | 42 test lulus (log 241). Test tanpa JavaScript mencatat `link visible=false`. | Lulus |
| 10-3 | Pemeriksaan tanpa JavaScript dengan `nojs.shots.ts` (scratchpad) di `/kamar/{code}` dan `/` | Catatan | Di kedua halaman, browser tanpa JavaScript hanya menampilkan status memuat; fakta kamar, harga, dan tautan `wa.me` tidak terlihat (log 242, 243). Dilaporkan ke pemilik repo; diterima sebagai batas dan dicatat di design "Risks". | Temuan |
| 10-4 | `playwright test e2e/room-detail.spec.ts` dengan test metadata tanpa JavaScript | Lulus | 18 test lulus (log 245). Crawler WhatsApp: tautan terlihat, metadata di `<head>`. Browser biasa tanpa JavaScript: tautan ada tetapi tidak terlihat, metadata ada di HTML awal (di body). | Lulus |
| 10-5 | N-10a: `onClick` memanggil `event.preventDefault()` di `components/catalog/whatsapp-button.tsx`; `vitest run tests/catalog-static.test.ts`, build, dan test bilah WhatsApp | Gagal | Unit: "sends the beacon inside try and never prevents the link (R3.4, R3.5, CP4)" gagal (log 246). E2E: 3 test gagal, "opens a chat with the room message and records one click (R3.1 to R3.4, R3.10, CP5)", "still opens the chat when the click cannot be recorded (R3.5, CP4)", dan "does not count a click from the manager's session (project-foundation 15.5)"; 3 lulus (log 247). Berkas dikembalikan dari salinan, SHA-256 sama (`c1cf9b01…`). | Lulus |
| 10-6 | N-10b: bilah `fixed inset-x-0` menggantikan `sticky` di `components/catalog/whatsapp-bar.tsx`; unit test dan build, lalu test "sticks…" | Gagal | Unit: "is sticky at the bottom, never fixed, so it covers no content at the end (C12)" gagal (log 248). E2E: "sticks to the bottom of the screen and covers nothing at the end (C12)" gagal, bawah kartu Lokasi 740 px sedangkan atas bilah 681,5 px (log 249). Berkas dikembalikan dari salinan, SHA-256 sama (`b701b1fd…`). | Lulus |
| 10-7 | `npm run test:all` | Lulus | Unit: 61 berkas, 1051 test lulus. Emulator: 37 berkas, 636 test lulus (log 250). | Lulus |
| 10-8 | `npm run test:e2e` | Lulus | 171 test lulus (log 251). | Lulus |

Crash 0xC0000409 tidak muncul di log 239 sampai 251.

Bukti per kriteria (`web/e2e/room-detail.spec.ts`, 360 px, dan
`web/tests/catalog-static.test.ts`):

- R3.1, R3.2, CP5: `href` sama dengan `whatsappRoomUrl` untuk nomor uji;
  pesan tepat "Halo, saya ingin bertanya tentang kamar E2E-D-A1 (Besar) di
  Kost Umik Susi. Apakah kamar ini masih tersedia?"; satu tautan `wa.me` di
  halaman; tab baru membuka URL itu.
- R3.3: tidak ada pengiriman dari `kost-web`; tautan biasa.
- R3.4, `project-foundation` 15.13: satu klik mengirim tepat satu `POST
  /api/whatsapp-clicks` berisi `{"room_code":"E2E-D-A1"}`, dijawab 204, dan
  hitungan hari ini menjadi 1.
- R3.5, CP4, `project-foundation` 15.14: dengan beacon dibatalkan
  `page.route` dan dengan `sendBeacon` yang melempar error, tab percakapan
  tetap terbuka dengan URL yang sama, tanpa klik tercatat. JavaScript mati:
  tautan ada di HTML awal (**lulus sebagian**, lihat 10-3 dan design "Risks").
- R2.11 dan pratinjau tanpa JavaScript (permintaan pemilik repo): untuk
  crawler WhatsApp tanpa JavaScript, `<head>` memuat judul "Kamar E2E-D-A1
  (Besar) | Kost Umik Susi", deskripsi berawalan "Rp850.000 per bulan.", dan
  `og:image` `PUBLIC_BASE_URL/foto/E2E-D-A1/{foto pertama}/og.jpg`; untuk
  browser biasa tanpa JavaScript, ketiganya ada di HTML awal.
- `project-foundation` 15.5: klik dari sesi pengelola dijawab 204 tanpa
  dihitung; klik pengunjung sesudahnya dihitung 1.
- R3.6: server tanpa nomor (port 3108) menampilkan "Kontak WhatsApp pengelola
  belum tersedia." di bilah, tanpa tautan `wa.me` dan tanpa keterangan R3.10.
- R3.10: "Pesan bisa diubah sebelum dikirim." tepat di bawah tombol, di bilah
  yang sama (jarak < 16 px).
- C12: tombol 48 sampai 52 px; di atas halaman, bilah menempel di bawah
  layar; setelah digulir ke bawah, kartu Lokasi berakhir di atas bilah dan
  titik bawahnya tidak tertutup; tanpa gulir mendatar.
- R3.7: kartu katalog tetap tanpa tautan `wa.me` (`web/e2e/catalog.spec.ts`).

Berkas: `web/components/catalog/whatsapp-button.tsx` dan `whatsapp-bar.tsx`
(baru), `room-detail-view.tsx` (`RoomDetailPage`),
`web/app/(public)/kamar/[code]/page.tsx`; test
`web/tests/catalog-static.test.ts`, `web/e2e/room-detail.spec.ts`; design
"Risks" (browser tanpa JavaScript).

## Task 11 — Tautan berbagi dan QR Code di halaman detail (24 November 2026)

Lingkungan sama dengan task 5. Kamar buatan `E2E-D-…` dari task 9. Log nomor
253 sampai 259.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 11-1 | `npx tsc --noEmit`, `npm run lint`, `npm test` | Lulus | Kode keluar 0; 61 berkas, 1052 test lulus (log 253, 254). Test tambahan adalah `no-emoji` untuk berkas baru `share-room.tsx` (log 259, reporter verbose). | Lulus |
| 11-2 | `npm run build`, lalu `playwright test` untuk `room-detail`, `room-page`, `sample-room`, `room-photo-alt`, dan `fonts` | Lulus | 48 test lulus (log 255). | Lulus |
| 11-3 | N-11a: URL bagikan tanpa `PUBLIC_BASE_URL` (`roomPageUrl("", code)`) di `app/(public)/kamar/[code]/page.tsx`; build dan test kartu bagikan | Gagal | 2 test gagal: "shares PUBLIC_BASE_URL/kamar/{code} as a link and a QR Code on both servers of one build (R4.1, R4.3, R4.6, CP3)" dan "copies the room link, and selects it with a message when copying fails (R4.2)"; 1 lulus (log 256). Berkas dikembalikan dari salinan, SHA-256 sama (`ef9b0feb…`). | Lulus |
| 11-4 | `npm run test:all` | Lulus | Unit: 61 berkas, 1052 test lulus. Emulator: 37 berkas, 636 test lulus (log 257). | Lulus |
| 11-5 | `npm run test:e2e` | Lulus | 174 test lulus (log 258). | Lulus |

Crash 0xC0000409 tidak muncul di log 253 sampai 259.

Bukti per kriteria (`web/e2e/room-detail.spec.ts`, 360 px):

- R4.1, R4.6, CP3, `project-foundation` 18.8: di kedua server satu build
  (port 3100 dan 3101, `PUBLIC_BASE_URL` berbeda), kolom "Tautan kamar ini"
  berisi `{PUBLIC_BASE_URL}/kamar/E2E-D-A1`, tanpa `/pengelola`, sama dengan
  `link rel="canonical"`.
- R4.3: QR Code dengan alt "QR Code untuk {URL}"; SVG di data URI sama
  dengan keluaran `qrcode-generator` untuk URL itu (koreksi M, C8).
- R4.2: "Salin tautan" setinggi minimal 44 px; berhasil dengan izin
  clipboard ("Tautan tersalin.", isi clipboard sama dengan URL); gagal saat
  clipboard menolak (pesan salin manual, kolom difokuskan dan seluruh teks
  terpilih).
- R4.4: halaman dibuka tanpa cookie sesi.
- R4.7: kode salah, draf, dan tidak aktif tetap halaman tidak ditemukan
  (test task 9).
- C22: kartu sesudah fasilitas dan sebelum Lokasi; tanpa gulir mendatar.

Test lama yang disesuaikan, judulnya tetap: "shows a stand-in box for a room
without photos (R2.7)" kini mengecualikan gambar QR Code dari hitungan
`main img`.

Berkas: `web/components/catalog/share-room.tsx` (baru),
`room-detail-view.tsx`, `web/app/(public)/kamar/[code]/page.tsx`; test
`web/e2e/room-detail.spec.ts`; design C22.

## Task 12 — Ketahanan, lebar layar, dan berkas bukti spec 1 (24 November 2026)

Lingkungan sama dengan task 5. Kamar buatan dari `seedCatalog` (`E2E-K-…`)
dan `E2E-ML`. Log nomor 261 sampai 269.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 12-1 | `npm run build`, lalu `playwright test e2e/catalog.spec.ts -g "task 12"` | Lulus | 10 test lulus (log 262): tiga halaman × (lebar, sasaran sentuh, pihak ketiga), dan tombol utama. | Lulus |
| 12-2 | `playwright test e2e/ml-down.spec.ts e2e/site-location.spec.ts` | Lulus | 8 test lulus (log 264). | Lulus |
| 12-3 | N-12b: judul rujukan 14.10 di `docs/testing/project-foundation-bukti.md` dipendekkan; `vitest run tests/evidence-map.test.ts` | Gagal | "points every reference at a file, test, or section that exists" gagal; 8 lulus (log 265). Berkas dikembalikan dari salinan, SHA-256 sama (`2ce3a9ec…`). | Lulus |
| 12-4 | N-12a: kelas `inline-flex min-h-11 items-center` dibuang dari tautan atribusi di `components/catalog/map-preview.tsx`; build dan test sasaran sentuh | Gagal | 2 test gagal, "catalogue: every link and button is at least 44 px high (R7.9)" dan "room page: …", keduanya karena tautan "kontributor OpenStreetMap" 15 px; halaman tidak ditemukan lulus (log 266). Berkas dikembalikan dari salinan, SHA-256 sama (`f382e51e…`). | Lulus |
| 12-5 | `npx tsc --noEmit`, `npm run lint` | Tanpa error | Kode keluar 0 (log 267). | Lulus |
| 12-6 | `npm run test:all` | Lulus | Unit: 61 berkas, 1052 test lulus. Emulator: 37 berkas, 636 test lulus (log 268). | Lulus |
| 12-7 | `npm run test:e2e` | Lulus | 185 test lulus (log 269). | Lulus |

Crash 0xC0000409 tidak muncul di log 260 sampai 269.

Perubahan kode: tautan atribusi OpenStreetMap kini setinggi minimal 44 px
(`map-preview.tsx`); sebelumnya 15 px, ditemukan oleh test sasaran sentuh
(12-4). Design C10 menyebutnya.

Test baru: `web/e2e/catalog.spec.ts` › "the public screens at 360 px and
1280 px (public-catalog task 12)" untuk katalog, halaman kamar, dan halaman
tidak ditemukan:

- tanpa gulir mendatar di 360 px dan 1280 px, dan kolom isi paling lebar
  480 px di 1280 px (R7.1, R7.2, C15);
- `expectTouchTargets` dari `web/e2e/panel-helpers.ts`: setiap tautan,
  tombol, dan kolom di `header` dan `main` minimal 44 px (R7.9);
- tanpa request ke host lain sampai `networkidle`, dan tanpa `script`,
  `iframe`, `img`, atau stylesheet dari host lain (R6.4).

Ditambah "main buttons are 48 to 52 px high (R7.9)" untuk "Tanya pengelola"
dan tombol WhatsApp, dan `web/e2e/ml-down.spec.ts` › "the catalogue and the
room page with its WhatsApp button keep working with kost-ml down (R7.5)":
dengan stand-in `kost-ml` yang terbukti terjangkau lewat warm-up, katalog,
halaman kamar, kartu bagikan, dan klik WhatsApp (beacon 204, hitungan naik)
tidak memanggilnya; sesudah stand-in dimatikan, semuanya tetap berjalan.

`docs/testing/project-foundation-bukti.md`: baris 7.9, 15.12 sampai 15.14,
dan 18.10 (kriteria [layar], status tetap "dikerjakan spec lain") diberi
rujukan test spec ini; 14.10 tinggal dashboard; 18.8 menjadi lulus.
`web/tests/evidence-map.test.ts` lulus.

### Bukti per kriteria `public-catalog`

Status mengikuti bentuk berkas bukti spec 1: lulus, lulus sebagian (isi
kurung menyebut bagian yang belum), atau belum diuji. Test e2e berjalan di
360 px terhadap build standalone dan emulator `demo-`; "task n" menunjuk
bagian catatan uji di berkas ini.

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 1.1 | lulus | `web/e2e/catalog.spec.ts` › "shows every public room as a card, in catalogue order, with its facts (R1.1 to R1.6, R1.11, CP2)" (draf dan tidak aktif tidak tampil) |
| 1.2 | lulus | `catalog.spec.ts`, test yang sama; `web/tests/room-card.test.ts` |
| 1.3 | lulus | `catalog.spec.ts`, test yang sama (`href` dan klik ke `/kamar/E2E-K-A1`) |
| 1.4 | lulus | `catalog.spec.ts`, test yang sama (CP2); `web/tests/catalog.test.ts` |
| 1.5 | lulus | `catalog.spec.ts` › "never shows an unconfirmed room as available, also with forced colours (R1.5, CP1, C4)"; `room-card.test.ts` |
| 1.6 | lulus | `catalog.spec.ts`, test task 6 pertama (kartu terisi tampil dengan "Terisi") |
| 1.7 | lulus | `catalog.spec.ts` › "says that no room can be shown yet when none is public (R1.7)" dan "keeps the address and Tanya pengelola when the catalogue is empty or fails (R1.7, R5.1)" |
| 1.8 | lulus | `catalog.spec.ts` › "shows a failure with a reload link, not the empty text, when Firestore is out of reach (R1.8)" |
| 1.9 | lulus | `catalog.spec.ts` › "has the rooms in the first HTML after the loading view, without fields outside the public shape (R1.9, R6.2, R7.6)" |
| 1.10 | lulus | Komentar tempat bagian lain di `web/app/(public)/page.tsx` tanpa elemen kosong (C1); diperiksa di task 6 |
| 1.11 | lulus | `room-card.test.ts`; `catalog.spec.ts` (tanggal pendek, belum terkonfirmasi tanpa keterangan; task 9a) |
| 1.12 | lulus | `catalog.spec.ts` › "shows one simulation notice only while a simulated room is public (R1.12, R6.1)" |
| 2.1 | lulus | `web/e2e/room-detail.spec.ts` › "shows the same values as the stored document (R2.1, R2.2, CP7)" dan "shows every photo in the stored order, with k / n and thumbnails to #foto-k (R2.1, C11)" |
| 2.2 | lulus | `room-detail.spec.ts` › "shows the same values as the stored document (R2.1, R2.2, CP7)" |
| 2.3, 2.4 | lulus | `room-detail.spec.ts` › "shows each status with its date or note, and unconfirmed never as available (R2.3, R2.4, CP1)" |
| 2.5 | lulus | `room-detail.spec.ts` › "says Harga belum tersedia, without a number, for an empty price (R2.5)"; `room-card.test.ts` |
| 2.6 | lulus | `room-detail.spec.ts` › "replaces photos that fail to load and keeps the facts (R2.6)" |
| 2.7 | lulus | `room-detail.spec.ts` › "shows a stand-in box for a room without photos (R2.7)"; `catalog.spec.ts` (kartu tanpa foto) |
| 2.8 | lulus | `room-detail.spec.ts` › "gives an unknown code, a draft, and an inactive room the same not-found page (R2.8, R4.7)" |
| 2.9 | lulus | `room-detail.spec.ts` › "shows a failure, not the not-found page, with noindex when Firestore is out of reach (R2.9, C5)" |
| 2.10 | lulus | `room-detail.spec.ts` › "has the loading view and the room in the first HTML (R2.10, R7.6)" |
| 2.11 | lulus | `web/tests/room-metadata.test.ts`; `room-detail.spec.ts` › "keeps the link and the preview metadata in the first HTML without JavaScript (R3.5, R2.11)" |
| 3.1, 3.2, 3.3 | lulus | `room-detail.spec.ts` › "opens a chat with the room message, shows no editable note, and records one click (R3.1 to R3.4, CP5)" (nama diperbarui 3 Desember 2026, task 16) dan "builds the WhatsApp room link from PUBLIC_BASE_URL, not Host, on both servers of one build (R3.2, C24)" (task 15); `web/tests/whatsapp.test.ts`; `web/tests/catalog-static.test.ts` |
| 3.4 | lulus | `room-detail.spec.ts`, test yang sama (satu beacon, hitungan 1) |
| 3.5 | lulus sebagian (JavaScript mati: tautan ada di HTML awal tetapi isi yang di-stream tidak tampil di browser biasa; batas yang diterima pemilik repo, design "Risks") | `room-detail.spec.ts` › "still opens the chat when the click cannot be recorded (R3.5, CP4)" dan "keeps the link and the preview metadata in the first HTML without JavaScript (R3.5, R2.11)" |
| 3.6 | lulus | `room-detail.spec.ts` › "shows the note instead of the button on a server without a number (R3.6)"; `catalog.spec.ts` › "shows the note instead of the link on a server without a number (R3.6, R3.9)" |
| 3.7 | lulus | `catalog.spec.ts`, test task 6 pertama (tanpa `wa.me` di kartu); `room-card.test.ts` |
| 3.8 | belum diuji | **[nyata]**: HP dengan WhatsApp, spec `gcp-deployment` atau demo |
| 3.9 | lulus | `catalog.spec.ts` › "links to WhatsApp with the general message and records no click (R3.9)" |
| 3.10 | dicabut 3 Desember 2026 (keputusan pemilik repo; sebelumnya lulus di task 10) | Sejak task 16, `room-detail.spec.ts` (test task 10 pertama) dan `catalog-static.test.ts` memastikan keterangan **tidak** tampil |
| 4.1, 4.3, 4.6 | lulus | `room-detail.spec.ts` › "shares PUBLIC_BASE_URL/kamar/{code} as a link and a QR Code on both servers of one build (R4.1, R4.3, R4.6, CP3)" |
| 4.2 | lulus | `room-detail.spec.ts` › "copies the room link, and selects it with a message when copying fails (R4.2)" |
| 4.4 | lulus | `room-detail.spec.ts`, test task 11 pertama (tanpa cookie sesi) |
| 4.5 | lulus | `catalog.spec.ts` › "shows a QR Code of PUBLIC_BASE_URL/ on both servers of one build (R4.5, CP3)" |
| 4.7 | lulus | Sama dengan 2.8 |
| 4.8 | belum diuji | **[nyata]**: pemindaian kamera HP, spec `gcp-deployment` atau demo |
| 4.9 | lulus | `catalog.spec.ts` › "copies the catalogue link, and selects it with a message when copying fails (R4.2, R4.9)" |
| 5.1 | lulus | `web/e2e/site-location.spec.ts` › "keeps the address and the Google Maps link when the map is blocked (R5.1, R5.2, R5.4, R5.6)" dan blok task 14; `room-detail.spec.ts` (kartu Lokasi) |
| 5.2, 5.4, 5.6 | lulus | `site-location.spec.ts` (cabang terisi `KOST_MAPS_URL` & cabang kosong cadangan koordinat); `web/tests/config.test.ts` (validasi Zod `KOST_MAPS_URL` & `KOST_MAPS_EMBED_URL`, tanpa nilai di `ConfigError`); `web/tests/site.test.ts`; `web/tests/site-location.test.ts`; `web/tests/map-links.test.ts` |
| 5.3 | lulus | `site-location.spec.ts` › "loads KOST_MAPS_EMBED_URL after the tap, keeps address when blocked, and links to KOST_MAPS_URL (R5.2 to R5.4, R7.9)" (cabang Google Maps) dan "after the tap, embeds the test point and sends OpenStreetMap only the origin as Referer (R5.3, C10)" (cadangan OSM) |
| 5.5 | lulus | `site-location.spec.ts` › "shows only the address on a server without coordinates (R5.5)"; `web/tests/site-location.test.ts` |
| 5.7 | belum diuji | **[nyata]**: alamat, tautan, dan peta sungguhan diperiksa bersama pengelola |
| 5.8 | lulus | `site-location.spec.ts` › "loads nothing from Google or OpenStreetMap before the tap (R5.8, R6.4, CP6)" dan "loads nothing from OpenStreetMap or any other host before the tap (R5.8, R6.4, CP6)" |
| 6.1 | lulus | `catalog.spec.ts` (label "Simulasi"); `room-detail.spec.ts` › "labels simulated data and simulated status (R6.1)" |
| 6.2 | lulus | `catalog.spec.ts` › "has the rooms in the first HTML after the loading view, without fields outside the public shape (R1.9, R6.2, R7.6)"; `room-detail.spec.ts` › "has the loading view and the room in the first HTML (R2.10, R7.6)" |
| 6.3 | lulus | Data uji spec ini tanpa Rp600 ribu; diperiksa dengan grep diff setiap commit |
| 6.4 | lulus | `catalog.spec.ts` › "the public screens at 360 px and 1280 px (public-catalog task 12)" (tanpa request dan sumber skrip, frame, gambar, atau stylesheet dari host lain di katalog, detail, dan halaman tidak ditemukan); `site-location.spec.ts` (peta hanya setelah diketuk) |
| 7.1, 7.2 | lulus | `catalog.spec.ts` › "the public screens at 360 px and 1280 px (public-catalog task 12)" (tanpa gulir mendatar di 360 dan 1280 px, kolom paling lebar 480 px) |
| 7.3 | lulus | Memuat, berhasil, dan gagal: 1.8, 1.9, 2.9, 2.10 |
| 7.4 | lulus | `room-card.test.ts` (lebar dan tinggi tersimpan); `catalog.spec.ts` dan `room-detail.spec.ts` (kotak 190 px dan 290 px) |
| 7.5 | lulus | `web/e2e/ml-down.spec.ts` › "the catalogue and the room page with its WhatsApp button keep working with kost-ml down (R7.5)" |
| 7.6 | lulus | Sama dengan 1.9 dan 2.10 |
| 7.7, 7.8 | lulus | `web/tests/design-tokens.test.ts` (task 4a) |
| 7.9 | lulus | `catalog.spec.ts` › "the public screens at 360 px and 1280 px (public-catalog task 12)" (setiap tautan dan tombol minimal 44 px di ketiga halaman) dan "main buttons are 48 to 52 px high (R7.9)" |
| 7.10 | lulus | `web/e2e/fonts.spec.ts` |
| 7.11 | lulus | `web/tests/status-pill.test.ts`; `catalog.spec.ts` (forced colours) |
| 8.1, 8.2 | lulus | `web/e2e/main-flow.spec.ts` › "main flow at 360 px: sign in, add and publish a room, see it in the catalogue, change it, sign out (project-foundation 21.8)" (task 13) |

## Task 13 — Test alur utama `project-foundation` 21.8 (24 November 2026)

Lingkungan sama dengan task 5. Kamar buatan `E2E-ALUR` (Standar, 825.000),
akun pengelola buatan `@example.test` dengan kata sandi acak per run, dan
foto uji 1200 × 900 yang dibuat `sharp` saat test berjalan. Tidak ada kode
aplikasi yang berubah. Log nomor 271 sampai 275.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 13-1 | `npx tsc --noEmit`, `npm run lint` | Tanpa error | Kode keluar 0 (log 271). | Lulus |
| 13-2 | `playwright test e2e/main-flow.spec.ts` (build task 12, kode aplikasi sama) | Lulus | 1 test lulus, 15,5 detik (log 272). | Lulus |
| 13-3 | N-13a: langkah 7 mengharapkan kartu "Tersedia" sesudah status diubah ke terisi | Gagal di langkah 7 | Gagal di baris 137: `data-status` diharapkan "available", diterima "occupied" (log 273). Berkas dikembalikan dari salinan, SHA-256 sama (`722acedc…`). | Lulus |
| 13-4 | `npm run test:all` | Lulus | Unit: 61 berkas, 1052 test lulus. Emulator: 37 berkas, 636 test lulus (log 274). | Lulus |
| 13-5 | `npm run test:e2e` | Lulus | 186 test lulus (log 275). | Lulus |

Crash 0xC0000409 tidak muncul di log 270 sampai 275.

Langkah `web/e2e/main-flow.spec.ts` (360 px, hanya lewat layar kecuali
pembacaan dokumen untuk pembanding):

1. Masuk lewat form `/pengelola/masuk`; cookie sesi terpasang.
2. "Tambah kamar" dari `/pengelola/kamar`: kode, tipe, harga "825.000",
   rumah depan, ada AC, Kasur dan Meja belajar. Tersimpan sebagai draf, dan
   `/kamar/E2E-ALUR` masih 404 untuk crawler.
3. Unggah satu foto uji: "Foto tersimpan.".
4. "Tandai terverifikasi", lalu status "Tersedia".
5. Katalog `/`: kartu `available` dengan pil "Tersedia", "Rp825.000 per
   bulan", "Rumah depan · AC · Diperbarui {tanggal pendek}", fasilitas, dan
   `thumb.webp` foto itu yang termuat; tanpa gulir mendatar.
6. Klik kartu: heading "Kamar E2E-ALUR Standar", harga, Letak dan Pendingin,
   fasilitas, tanggal lengkap, satu foto galeri dengan id yang tersimpan,
   `href` WhatsApp sama dengan `whatsappRoomUrl` (kode, tipe, template), QR
   Code dan tautan `PUBLIC_BASE_URL/kamar/E2E-ALUR`.
7. Status "Terisi" di panel; katalog menampilkan kartu `occupied` "Terisi"
   tanpa "Tersedia" (R8.2).
8. "Kembalikan ke draf": katalog menampilkan "Belum ada kamar yang bisa
   ditampilkan.", dan `/kamar/E2E-ALUR` menjadi halaman tidak ditemukan
   (R8.2).
9. "Keluar": kembali ke `/pengelola/masuk` tanpa cookie sesi;
   `/pengelola/kamar` diarahkan ke halaman masuk tanpa baris kamar.

Catatan uji spec lain yang diperbarui: `docs/testing/admin-auth.md` R6.3 dan
`docs/testing/room-management.md` R10.4, R5.3, R5.4 menjadi lulus;
`docs/testing/project-foundation-bukti.md` baris 21.8 menunjuk test ini.
Di `room-management`, R3.5, R6.2, dan R8.6 tetap lulus sebagian: alur ini
tidak menyimpan perubahan data lewat form ubah, tidak menonaktifkan kamar,
dan tidak mengubah sampul, jadi bagian katalog dari ketiganya belum diuji
lewat layar (katalog tidak menampilkan kamar tidak aktif sudah diuji dengan
data yang ditulis langsung, `web/e2e/catalog.spec.ts`).

## Tangkapan layar sesudah task 9a dan 13 (24 November 2026)

Skrip `catalog.shots.ts` di scratchpad sesi (di luar repo), data sama dengan
bagian di bawah. `katalog-penuh.png` diambil ulang sesudah task 9a (log 237,
SHA-256 `03f55950…`). Sesudah task 13, terhadap build log 275, tiga
tangkapan halaman detail diambil ulang dan menimpa yang lama di
`F:\tangkapan-tampilan\` (log 277 sampai 279), dengan SHA-256 salinan sama
dengan sumbernya: `detail-tersedia.png` (`8775eb75…`), `detail-terisi.png`
(`f9b741f5…`), dan `detail-tanpa-foto.png` (`b0f66e75…`).

Tangkapan `fullPage` pertama (log 277) menggambar bilah WhatsApp yang
menempel di posisi bawah layar pertama, menutupi isi, karena tangkapan
`fullPage` Chromium tidak menata ulang elemen sticky. Di browser bilah itu
tidak menutup isi (test C12 task 10). Untuk tangkapan, viewport disamakan
dengan tinggi halaman, sehingga bilah tergambar di tempatnya di akhir
halaman, dan baris foto dikembalikan ke foto pertama (log 279).

## Tangkapan layar sesudah task 9 (24 November 2026)

Skrip `catalog.shots.ts` di scratchpad sesi (di luar repo) dijalankan dengan
config Playwright tangkapan layar yang memakai `web/playwright.config.ts`,
terhadap build log 224 (sama dengan commit task 9) dan emulator (log 226).
Data: kamar uji `UJI-A1` (tersedia, dua foto), `UJI-B1` (belum
terkonfirmasi), `UJI-C1` (terisi), `UJI-T1` (tanpa foto), dan `UJI-S1`
(berlabel simulasi); harga 700.000 sampai 950.000. Peta tidak diketuk, jadi
tidak ada yang dimuat dari OpenStreetMap. Skrip hanya mengisi emulator dan
mengambil gambar; tidak ada berkas repo yang diubah.

Enam berkas 360 px disalin ke `F:\tangkapan-tampilan\` (di luar repo, tidak
di-commit), dan SHA-256 setiap salinan sama dengan sumbernya:
`katalog-atas.png` (sampai kartu pertama), `katalog-penuh.png`,
`katalog-kosong.png`, `detail-tersedia.png`, `detail-terisi.png`, dan
`detail-tanpa-foto.png`.

## Task 14 — Sematan resmi Google Maps dan tautan tempat lewat konfigurasi (30 November 2026)

Perubahan pemilik repo 30 November 2026 (menggantikan sebagian Jawaban 3):
menambahkan `KOST_MAPS_URL` dan `KOST_MAPS_EMBED_URL` (opsional, dibaca di
server saat request, divalidasi Zod di `web/lib/server/config.ts` tanpa API key
dan tanpa mencetak nilai pada `ConfigError`), memperbarui `SiteInfo`,
`SiteLocation`, dan `MapPreview` (tetap opt-in setelah "Tampilkan peta", dengan
cadangan OpenStreetMap dan pencarian koordinat bila kosong). Nilai uji di e2e
(`MAPS_EMBED_SERVER` port `3109`) adalah nilai buatan berlabel di laut.
Lingkungan: Windows 11, Node.js `v24.16.0`. Log nomor 472 sampai 475 di
`F:\kost-scratch\`.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 14-1 | `npx tsc --noEmit` | 0 error | `EXIT=0` (`log-472-maps-tsc.txt`) | Lulus |
| 14-2 | `npm run lint` | 0 error | `EXIT=0` (`log-473-maps-lint.txt`) | Lulus |
| 14-3 | `npm run test:all` | Lulus | `EXIT=0` — unit **66 berkas / 1138 lulus** (7,42 dtk) + emulator **38 berkas / 640 lulus** (210,50 dtk); tanpa crash `0xC0000409` (`log-474-maps-test-all.txt`) | Lulus |
| 14-4 | `npm run test:e2e` | Lulus | `EXIT=0` — build standalone + Playwright 360 px **215 lulus** (4,7 mnt), termasuk cabang terisi `KOST_MAPS_URL`/`KOST_MAPS_EMBED_URL` dan cabang kosong cadangan OSM/koordinat; tanpa crash `0xC0000409` (`log-475-maps-test-e2e.txt`) | Lulus |

## Task 15 — Tautan publik halaman kamar pada pesan template tombol WhatsApp (30 November 2026)

Perubahan pemilik repo 30 November 2026 (menggantikan sebagian Jawaban 1):
pesan template tombol WhatsApp di halaman detail kamar menyertakan tautan
absolut halaman kamar publik (`<PUBLIC_BASE_URL>/kamar/<encodeURIComponent(kode)>`)
di baris terakhir (baris baru `\n` di-encode menjadi `%0A` di parameter `text`
`wa.me`), dibuat di server saat request dari `getConfig().publicBaseUrl`
(bukan dari header `Host` atau URL permintaan), selalu ke jalur publik
`/kamar/...` dan tidak pernah ke `/pengelola`. Tautan "Tanya pengelola" di
katalog (`generalMessage` / `whatsappGeneralUrl`), sifat pesan bisa diedit
dan tidak terkirim otomatis, serta `sendBeacon` / pengecualian sesi pengelola
tidak berubah. Lingkungan: Windows 11, Node.js `v24.16.0`. Log nomor 485
sampai 489 di `F:\kost-scratch\`.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 15-1 | `npx tsc --noEmit` | 0 error | `EXIT=0` (`0x00000000`, `log-485-wa-link-tsc.txt`) | Lulus |
| 15-2 | `npm run lint` | 0 error | `EXIT=0` (`0x00000000`, `log-486-wa-link-lint.txt`) | Lulus |
| 15-3 | `npm run test:all` (run pertama) | Lulus | Unit **66 berkas / 1141 lulus** (7,55 dtk). Emulator: 37 berkas / 626 lulus, 1 worker crash `exit code 3221226505` (**`0xC0000409`**) pada `web/tests/emulator/photo-upload-checks.test.ts` (tidak terkait perubahan WhatsApp; `log-487-wa-link-test-all.txt`). Dijalankan ulang tanpa perubahan kode. | Crash `0xC0000409` pada worker emulator, diulang |
| 15-4 | `npm run test:all` (run kedua, tanpa perubahan) | Lulus | `EXIT=0` (`0x00000000`) — unit **66 berkas / 1141 lulus** + emulator **38 berkas / 640 lulus** (217,32 dtk); tanpa crash `0xC0000409` (`log-488-wa-link-test-all-retry.txt`) | Lulus |
| 15-5 | `npm run test:e2e` | Lulus | `EXIT=0` (`0x00000000`) — build standalone + Playwright 360 px **216 lulus** (5,1 mnt), termasuk verifikasi `href` tombol WhatsApp `/kamar/E2E-D-A1` lintas dua server satu build (`SERVERS[0]` & `SERVERS[1]` dengan `PUBLIC_BASE_URL` berbeda), `main-flow.spec.ts`, dan `Tanya pengelola` tetap tanpa tautan kamar; tanpa crash `0xC0000409` (`log-489-wa-link-test-e2e.txt`) | Lulus |

Berkas: `web/lib/whatsapp.ts` (`publicRoomUrl`, `roomMessage`, `whatsappRoomUrl`),
`web/components/catalog/whatsapp-bar.tsx`, `web/components/catalog/room-detail-view.tsx`,
`web/app/(public)/kamar/[code]/page.tsx`; test `web/tests/whatsapp.test.ts`,
`web/tests/catalog-static.test.ts`, `web/e2e/room-detail.spec.ts`,
`web/e2e/main-flow.spec.ts`, `web/e2e/catalog.spec.ts`; aturan dan spec
`CLAUDE.md` bagian 7, `docs/keputusan.md`, `.kiro/specs/public-catalog/{requirements,design,tasks}.md`.

## Task 16 — Pencabutan keterangan R3.10 dan titik galeri di atas foto (3 Desember 2026)

Ini keputusan pemilik repo, 3 Desember 2026, dengan dua perubahan.

1. Keterangan "Pesan bisa diubah sebelum dikirim." dihapus dari bilah WhatsApp halaman kamar. R3.10 dicabut karena teksnya **[turunan]**.
   - `MESSAGE_EDITABLE_NOTE` dihapus.
   - Tombol, `href`, dan beacon tidak berubah (R3.3).
   - `/pengelola/bagikan` tidak diubah.
2. Titik penanda galeri di HP pindah ke atas foto.
   - Letaknya di tengah bawah, di dalam pil `bg-black/45`.
   - Area ketuk tiap titik 24×44 px, tanpa jarak antartitik. Ukuran ini pilihan pemilik repo, supaya 8 foto (`MAX_PHOTOS_PER_ROOM`) muat di 360 px di samping penghitung.
   - Penghitung "k / n" dan titik hanya tampil bila foto lebih dari satu. Sebelumnya, satu foto tetap menampilkan "1 / 1".

Spec dan dokumen diperbarui sebelum kode:
- `public-catalog` `requirements.md`, `design.md` (C11, C12), dan `tasks.md`;
- `responsive-public` `requirements.md` (R3.1–R3.3), `design.md`, dan `tasks.md` (Task 15);
- `docs/tampilan.md` dan `docs/keputusan.md`.

Lingkungan: Windows 11, Node.js `v24.16.0`. Log nomor 836 sampai 841 ada di `F:\kost-scratch\`.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 16-1 | `npx tsc --noEmit` | 0 error | `TSC_EXIT=0` (`log-836-tsc.txt`) | Lulus |
| 16-2 | `npm run lint` | 0 error | `LINT_EXIT=0` (`log-837-lint.txt`) | Lulus |
| 16-3 | `npm run test:all` | Lulus | Unit **75 berkas / 1280 lulus**, emulator **44 berkas / 752 lulus**, `TEST_ALL_EXIT=0` (`log-838-test-all.txt`) | Lulus |
| 16-4 | `npm run test:e2e` (run pertama) | Lulus | **253 lulus, 2 gagal**, `E2E_EXIT=1` (`log-839-e2e.txt`). Kedua test yang gagal tidak menyentuh berkas yang diubah: `photo-upload-body.spec.ts:156` › "answers 413 to an honest Content-Length of 6 MB" (`status` `null`, bukan 413) dan `rooms-panel.spec.ts:569` › "shows the stored room with the code and sources as text, and sends only the changed field" (judul "Perkiraan harga pasar" belum ada saat `allInnerTexts` dibaca) | Gagal |
| 16-5 | Kedua test itu saja, `--repeat-each=3`, di bawah `firebase emulators:exec` | Lulus | **6/6 lulus**, `RERUN_EXIT=0` (`log-840-e2e-rerun-two.txt`) | Lulus |
| 16-6 | `npm run test:e2e` (run kedua, tanpa perubahan kode) | Lulus | **255 lulus**, `E2E_EXIT=0` (`log-841-e2e-rerun.txt`) | Lulus |

Kegagalan di 16-4 dicatat sebagai test yang tidak stabil saat suite berjalan penuh. Penyebabnya belum diselidiki, dan tidak ada kode yang diubah untuk menutupinya.

Bukti test:
- `web/tests/catalog-static.test.ts`:
  - "…without the revoked editable note": bilah dengan nomor tidak memuat teks maupun `data-testid="message-editable"`; R3.6 juga tetap tanpa teks itu;
  - "gives 8 photos (MAX_PHOTOS_PER_ROOM) 8 dots of 24 x 44 px…": 8 titik `h-11 w-6`, masing-masing dengan `aria-label` dan `href`; daftar titik `absolute bottom-3 left-1/2 bg-black/45 md:hidden` tanpa `gap`, di dalam kotak `relative` yang sama dengan baris foto;
  - "shows no counter, dots, or thumbnails for one photo".
- `web/e2e/room-detail.spec.ts` (360 px):
  - teks keterangan tidak ada di halaman;
  - tiap titik minimal 24×44 px;
  - pil dan semua titik berada di dalam kotak foto, di tengah (selisih ≤ 2 px);
  - warna pil hitam dengan alfa 0,45;
  - pembungkus galeri tetap 270 px, jadi tidak ada ruang di bawah foto;
  - satu foto tanpa penghitung, titik, dan thumbnail.
- `web/e2e/responsive-public.spec.ts`:
  - di 360 px titik berada di dalam kotak foto dan penghitung tampil;
  - di 1024/1280/1920 px titik tersembunyi, sedangkan penghitung serta tombol sebelumnya/berikutnya tampil.
- Tangkapan layar `docs/testing/responsive-public/contoh-01-360x800.png` dan `contoh-01-1280x800.png` dari run 16-6 diperiksa visual:
  - di 360 px pil dua titik ada di atas foto, tengah bawah, sejajar penghitung "1 / 2", tanpa baris kosong di bawah foto;
  - di kedua ukuran keterangan tidak tampil.
  Run itu menulis ulang 10 tangkapan layar `contoh-01-*` dan `katalog-*`, dan semuanya ikut di-commit.
- `docs/testing/project-foundation-bukti.md` baris 15.12 dan 15.13 memakai nama test yang baru, dan `evidence-map.test.ts` lulus di 16-3.

Berkas yang diubah:
- `web/components/catalog/whatsapp-bar.tsx`;
- `web/components/catalog/room-gallery.tsx`;
- `web/components/catalog/room-detail-view.tsx` (komentar).

## Task 17 — Ukuran kamar di halaman detail, kartu katalog, dan fakta kamar `kost-ml` (4 Desember 2026)

Keputusan pemilik repo, 4 Desember 2026: ukuran kamar adalah informasi publik (R2.12–R2.14, C25; `chatbot-conversation` R22, kontrak 0.18).

- `PublicRoom` mendapat `roomLengthM` dan `roomWidthM` (`number | null`). Dokumen lama tanpa field ini dibaca sebagai `null`.
- `web/lib/room-size.ts` (baru, murni): ukuran dianggap tercatat hanya bila panjang dan lebar sama-sama positif dan terhingga. Luas dibulatkan 2 desimal, dengan koma desimal ("2,5 x 3 m", "7,5 m²").
- Halaman detail: tile keempat "Ukuran" di **akhir** daftar fakta, berisi "3 x 4 m" dan "12 m²". Tile hanya dirender bila ukuran tercatat. Grid 2 kolom di HP, 4 kolom di `sm`, 2 kolom di `lg`. Tanpa ukuran, grid tetap 3 kolom dan tidak ada teks "belum diisi".
- Kartu katalog: " · 12 m²" sesudah label AC, hanya bila ukuran tercatat. Kartu tanpa ukuran menghasilkan teks `card-facts` yang sama dengan sebelumnya.
- `ml-client.ts`: `length_m` dan `width_m` dikirim ke `kost-ml`. Nilai di luar (0, 20] atau tidak terhingga dikirim sebagai `null`, supaya dokumen yang aneh tidak memicu 422.
- JSON-LD tidak ada di `web` dan tidak ditambah.

Lingkungan: Windows 11. Log ada di `F:\kost-scratch\`.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 17-1 | `npx tsc --noEmit` (run pertama) | 0 error | Gagal di 3 fixture `PublicRoom` tanpa `roomLengthM` (`log-1105-tsc.txt`); fixture diberi `null` | Gagal |
| 17-2 | `npx tsc --noEmit` | 0 error | exit 0 (`log-1106-tsc.txt`) | Lulus |
| 17-3 | `npm run lint` | 0 error | exit 0 (`log-1107-lint.txt`) | Lulus |
| 17-4 | `npm run test:all` | Lulus | Unit **78 berkas / 1350 lulus**, emulator **45 berkas / 771 lulus**, exit 0 (`log-1109-test-all.txt`) | Lulus |
| 17-5 | `npm run test:e2e` | Lulus | **265 lulus**, exit 0 (`log-1110-test-e2e.txt`), termasuk 8 test `room-size.spec.ts` | Lulus |

Bukti test:
- `web/tests/room-size.test.ts`: luas, koma desimal, pembulatan, satu field kosong, nol, negatif, dan nilai tak terhingga.
- `web/tests/room-card.test.ts`: luas tampil sesudah label AC bila tercatat; tanpa luas dan tanpa teks pengganti bila kosong.
- `web/tests/ml-client.test.ts`: `length_m`/`width_m` dikirim; `null` bila kosong atau di luar (0, 20].
- `web/tests/emulator/rooms-public.test.ts`: daftar field publik memuat `roomLengthM` dan `roomWidthM`; dokumen tanpa field memberi `null`.
- `web/tests/emulator/kost-profile.test.ts`: dokumen lama dibaca `null`; sesudah diisi 3,5 dan 4, nilai yang sama ada di `AdminRoom` dan `PublicRoom`.
- `web/tests/emulator/chat-route.test.ts`: kunci fakta kamar ke `kost-ml` memuat `length_m` dan `width_m`.
- `web/e2e/room-size.spec.ts`, di 360 px dan 1280 px:
  - tile "Ukuran" berisi "3 x 4 m" dan "12 m²", di urutan keempat sesudah "Letak", "Pendingin", "Kamar mandi";
  - "2,5 x 3 m" dan "7,5 m²";
  - kamar tanpa ukuran tidak punya tile, dan isi `main` tidak memuat "Ukuran", "m²", atau "belum diisi";
  - kartu katalog berukuran menampilkan "12 m²", dan kartu tanpa ukuran tidak;
  - baris fakta kartu tidak melewati tepi kartu, dan halaman tidak bergulir ke samping.
  Di 360 px luas muat di kartu, jadi luas di kartu tidak dibatalkan.

`web/package-lock.json` tidak berubah. Tangkapan layar `katalog-*.png` yang ditulis ulang run e2e tidak di-commit.

Berkas yang diubah:
- `web/lib/room-size.ts` (baru);
- `web/lib/server/rooms.ts`;
- `web/lib/server/ml-client.ts`;
- `web/components/catalog/room-detail-view.tsx`;
- `web/components/catalog/room-card.tsx`;
- test di atas dan `web/tests/room-metadata.test.ts` (fixture).
