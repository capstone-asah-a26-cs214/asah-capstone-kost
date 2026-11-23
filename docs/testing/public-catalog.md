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
  opsional `@emnapi/core` dan `@emnapi/runtime` (dependensi peer pustaka wasm
  `@tailwindcss/oxide-wasm32-wasi` dan `@img/sharp-wasm32`, yang tidak dipasang
  di Windows maupun Linux x64) dihapus, dan tanda `peer` di 26 entri
  disesuaikan. Tidak ada paket lain yang ditambah atau berubah versi.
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
