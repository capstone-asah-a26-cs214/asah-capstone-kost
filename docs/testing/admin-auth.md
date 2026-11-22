# Catatan uji — admin-auth

Berkas ini memuat hasil pemeriksaan yang dijalankan sungguhan saat task spec
`admin-auth` dikerjakan. Setiap catatan menyebut tanggal, perintah, hasil yang
diharapkan, dan hasil aktual dari log run. Kriteria "Rn.m" merujuk
`.kiro/specs/admin-auth/requirements.md`.

Lingkungan untuk semua catatan di bawah, kecuali disebut lain: PC pengembang,
Windows 11, Node.js v24.11.1, npm 11.6.2. Hanya Firebase Emulator Suite dengan
proyek `demo-kost-umik-susi`; tidak ada proyek Google Cloud sungguhan yang
disentuh. Output lengkap setiap run disimpan ke berkas log di scratchpad sesi
(`CLAUDE.md` bagian 2); jumlah di bawah disalin dari log itu.

## Task 1 — `firebase` ke `dependencies` (22 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 1-1 | `npm ls firebase` sebelum dan sesudah | Versi tetap 13.4.0 | 13.4.0 sebelum dan sesudah. | Lulus |
| 1-2 | `git diff web/package.json` | `firebase` `^13.4.0` pindah dari `devDependencies` ke `dependencies`, tanpa perubahan lain | Sesuai. | Lulus |
| 1-3 | `git diff web/package-lock.json` | Hanya entri akar dan penanda `dev`/`devOptional` paket yang kini dibutuhkan saat jalan | Akar: `firebase` pindah; 97 penanda `dev`/`devOptional` dihapus dari `firebase`, `@firebase/*`, dan dependensinya. Tidak ada versi, paket, atau `integrity` yang berubah. | Lulus |
| 1-4 | `npm ci` dari lockfile itu | Terpasang tanpa error, lockfile tidak berubah | "added 582 packages"; SHA-256 `package-lock.json` sama sebelum dan sesudah. | Lulus |
| 1-5 | `npm run lint`, `npx tsc --noEmit` | Tanpa error | Kode keluar 0. | Lulus |
| 1-6 | `npm run test:all` | Lulus | Unit: 39 berkas, 674 test lulus. Emulator: 31 berkas, 500 test lulus. | Lulus |
| 1-7 | `npm run test:e2e` | Lulus | 43 test lulus. | Lulus |

Catatan:

- **`npm install` tidak dipakai untuk lockfile akhir.** `npm install` (npm
  11.6.2) setelah `package.json` diubah ternyata juga menulis ulang entri
  dependensi opsional (antara lain menghapus `@emnapi/core` dan
  `@emnapi/runtime` dari lockfile dan menambah penanda `peer`). Perubahan itu
  di luar task ini, jadi lockfile dikembalikan dari salinan, lalu hanya entri
  akar dan penanda `dev`/`devOptional` yang dihitung npm itu yang diterapkan.
  Setelah itu `node_modules` dipasang ulang dengan `npm ci` supaya sama
  dengan lockfile.
- `npm ls` masih menyebut `@emnapi/runtime` dan `@img/sharp-wasm32` sebagai
  "extraneous" setelah `npm ci`. Keduanya ada di lockfile sebagai dependensi
  opsional `sharp`; tidak ada test yang terdampak.
- Syarat pemilik repo untuk A4, SDK Firebase hanya dimuat di
  `/pengelola/masuk` (R1.9), dibuktikan di task 7.

## Task 2 — Skema form dan pesan masuk (22 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 2-1 | `npx vitest run tests/sign-in-schema.test.ts tests/sign-in-messages.test.ts` | Lulus | 2 berkas, 28 test lulus. | Lulus |
| 2-2 | `npm run lint`, `npx tsc --noEmit` | Tanpa error | Kode keluar 0. | Lulus |
| 2-3 | `npm run test:all` | Lulus | Unit: 41 berkas, 703 test lulus. Emulator: 31 berkas, 500 test lulus. | Lulus |
| 2-4 | `npm run test:e2e` | Lulus | 43 test lulus. | Lulus |

Catatan:

- `signInSchema` merapikan email saja; kata sandi dipakai persis seperti
  diketik. Pesan per kolom tidak pernah memuat isian.
- `signInErrorMessage` memberi satu pesan untuk `auth/invalid-credential`,
  `auth/user-not-found`, dan `auth/wrong-password` (R2.3).
  `passwordResetResult` menganggap `auth/user-not-found` berhasil, sehingga
  layar sama untuk email terdaftar dan tidak (R3.2). Kode emulator yang
  sebenarnya dibuktikan di task 5.
- **Kegagalan sesaat sebelum commit.** `npm test` setelah catatan ini ditulis
  gagal 2 test di `tests/limits-constants.test.ts` ("CHAT_VISITOR_DAILY_LIMIT
  has the same value when its module is loaded" dan "CHAT_DAILY_LIMIT has the
  same value when its module is loaded"), keduanya "Test timed out in
  5000ms" saat `import()` modulnya. Run itu berlangsung 41,6 detik, sedangkan
  run biasa 7,7 detik, jadi PC sedang sibuk; tidak ada proses `java` atau
  `node` lain yang tertinggal sesudahnya. Run ulang langsung lulus (41 berkas,
  703 test). Berkas task ini tidak dimuat test itu. Kemungkinan ini juga
  sebab satu run gagal tanpa log pada 22 November 2026 sebelumnya (1 berkas,
  10 test); bila muncul lagi, dilaporkan dengan log.

## Task 3 — Konfigurasi klien halaman masuk (22 sampai 23 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 3-1 | `npx vitest run tests/sign-in-config.test.ts` | Lulus | 1 berkas, 6 test lulus. | Lulus |
| 3-2 | `npm run test:all`, run pertama | Lulus | Gagal 1 test: `tests/config.test.ts` › "no NEXT_PUBLIC_ variables in web code (2.6)" › "finds none in application code". Penyebabnya komentar di `lib/server/sign-in-config.ts` yang menyebut nama awalan itu. Komentar diubah tanpa nama awalan. | Diperbaiki |
| 3-3 | `npm run lint`, `npx tsc --noEmit` | Tanpa error | Kode keluar 0. | Lulus |
| 3-4 | `npm run test:all`, run ulang | Lulus | Unit: 42 berkas, 709 test lulus. Emulator: 31 berkas, 500 test lulus. | Lulus |
| 3-5 | `npm run test:e2e` | Lulus | 43 test lulus. | Lulus |

Catatan:

- `getSignInClientConfig()` hanya memberi `apiKey`, `authDomain`, dan
  `authEmulatorUrl`. `authEmulatorUrl` berisi `http://` ditambah
  `FIREBASE_AUTH_EMULATOR_HOST` hanya bila variabel itu terisi (A1); di Cloud
  Run variabel itu membuat `getConfig()` menolak, dan test-nya membuktikan
  penolakan itu.

## Task 4 — Test statis tanpa pendaftaran (23 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 4-1 | `npx vitest run tests/no-sign-up.test.ts` | Lulus | 1 berkas, 3 test lulus. | Lulus |
| 4-2 | Percobaan negatif: salin `lib/sign-out-notice.ts` ke scratchpad, tambahkan komentar `await createUserWithEmailAndPassword(auth, email, password);`, jalankan test yang sama | Gagal dan menyebut berkas serta fungsinya | Kode keluar 1. "finds no Firebase function that makes an account or signs in another way" gagal dengan `"lib/sign-out-notice.ts: createUserWithEmailAndPassword"`. | Lulus |
| 4-3 | Kembalikan berkas dari salinan, `sha256sum -c` | SHA-256 sama dengan sebelum diubah | `lib/sign-out-notice.ts: OK` (`88ff460a…11ad`); `git status` tidak menyebut berkas itu. | Lulus |
| 4-4 | `npm run lint`, `npx tsc --noEmit` | Tanpa error | Kode keluar 0. | Lulus |
| 4-5 | `npm run test:all` | Lulus | Unit: 43 berkas, 712 test lulus. Emulator: 31 berkas, 500 test lulus. | Lulus |
| 4-6 | `npm run test:e2e` | Lulus | 43 test lulus. | Lulus |
