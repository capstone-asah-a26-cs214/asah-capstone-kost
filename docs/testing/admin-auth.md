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

## Task 5 — Halaman masuk dan form masuk (23 November 2026)

Berkas baru: `web/app/pengelola/masuk/page.tsx`, `web/lib/firebase-client.ts`,
`web/components/sign-in/login-form.tsx`, `sign-in-fields.tsx`,
`password-field.tsx`, `web/e2e/sign-in.spec.ts`, dan
`web/e2e/sign-in-helpers.ts`. `web/e2e/secrets-and-logs.spec.ts` kini
mewajibkan kedua nilai Firebase web ada di `/pengelola/masuk` dan tetap
melarangnya di halaman dan aset lain; judul test-nya diganti dan berkas bukti
spec 1 baris 2.8 ikut diperbarui.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 5-1 | E2E terarah `sign-in.spec.ts` dan `secrets-and-logs.spec.ts`, run pertama | Lulus | 15 lulus, 2 gagal. "without JavaScript, says JavaScript is needed and cannot send anything (R1.8, A2)": teks `<noscript>` tidak ditemukan dan layar berhenti di tampilan memuat. "after success, the email and password are in no log, URL, request to kost-web, or browser storage": `indexedDB.databases()` berisi `firebase-heartbeat-database`. | Dilaporkan ke pemilik repo |
| 5-2 | Keputusan pemilik repo atas kedua temuan | — | Diterima dengan test yang diperketat; design diperbarui lebih dulu di commit `5a18d84` (A2 diubah, A11 baru). | — |
| 5-3 | E2E terarah `sign-in.spec.ts`, dua run berikutnya | Lulus | Run kedua gagal 1 test karena salah test (handler `response` async belum selesai); run ketiga gagal 1 test karena `getByRole("alert")` juga menemukan `__next-route-announcer__`. Keduanya diperbaiki di test. | Diperbaiki |
| 5-4 | E2E terarah `sign-in.spec.ts`, run keempat | Lulus | 16 test lulus. | Lulus |
| 5-5 | Percobaan negatif lint: salin `components/sign-in/sign-in-fields.tsx`, tambahkan impor `@/lib/firebase-client`, `npm run lint` | Gagal di berkas itu | Kode keluar 1: "'@/lib/firebase-client' import is restricted … lib/firebase-client may only be imported by the login form component". Berkas dikembalikan; `sha256sum -c` OK. | Lulus |
| 5-6 | `npm run lint`, `npx tsc --noEmit` | Tanpa error | Kode keluar 0. | Lulus |
| 5-7 | `npm run test:all` | Lulus | Unit: 43 berkas, 712 test lulus. Emulator: 31 berkas, 500 test lulus. | Lulus |
| 5-8 | `npm run test:e2e` | Lulus | 59 test lulus (43 lama, 16 baru). | Lulus |

Hal yang dibuktikan di task ini:

- **Pengalihan dari `exchangeIdToken`** yang dipanggil dari komponen klien
  berjalan: setelah masuk, browser tiba di `/pengelola` dengan cookie
  `__session` (sebelumnya **[belum terverifikasi]**).
- **Kode error emulator.** Kata sandi salah dan email tidak terdaftar memberi
  teks yang identik, "Email atau kata sandi salah."
- **IndexedDB.** Di ketiga skenario (berhasil, kata sandi salah, tanpa
  claim), log run mencatat `IndexedDB databases [firebase-heartbeat-database]`.
  `localStorage` dan `sessionStorage` kosong, dan isi database itu tidak
  memuat email, kata sandi, ID token, refresh token, atau uid akun uji. Token
  diambil dari jawaban emulator untuk `signInWithPassword`.
- **Jejak isian.** Server dari `startStandalone` (port 3106): email dan kata
  sandi tidak ada di output server, di URL request mana pun, atau di body
  request ke `kost-web`.
- **Tanpa JavaScript.** HTML mentah memuat teks `<noscript>` dan kolom serta
  tombol `disabled`, dan `<form>` tanpa `action` atau `method`. Di browser
  tanpa JavaScript, form tidak terlihat, dan tidak ada POST, URL berisi
  email atau kata sandi, atau request ke emulator Authentication.
- **Urutan keluar klien.** `signOut` klien dipanggil segera setelah ID token
  dibaca dan sebelum `exchangeIdToken`, lalu sekali lagi di `finally`,
  karena saat pengalihan berhasil fungsi tidak kembali ke pemanggil. Design
  menyebut `signOut` di `finally`; urutan ini memenuhi R2.10 lebih awal.
- R1.1 (tombol "Lupa kata sandi") dilengkapi di task 6.

## Task 6 — Lupa kata sandi (23 November 2026)

Berkas baru: `web/components/sign-in/password-reset-fields.tsx`. Diubah:
`web/lib/firebase-client.ts` (`requestPasswordReset`),
`web/components/sign-in/login-form.tsx` (tombol "Lupa kata sandi" dan form
reset), `web/e2e/sign-in.spec.ts`, dan `web/e2e/sign-in-helpers.ts`.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 6-1 | E2E terarah `sign-in.spec.ts` | Lulus | 22 test lulus (16 lama, 6 baru). | Lulus |
| 6-2 | `npm run lint`, `npx tsc --noEmit` | Tanpa error | Kode keluar 0. | Lulus |
| 6-3 | `npm run test:all` | Lulus | Unit: 43 berkas, 712 test lulus. Emulator: 31 berkas, 500 test lulus. | Lulus |
| 6-4 | `npm run test:e2e` | Lulus | 65 test lulus. | Lulus |

Hal yang dibuktikan:

- **Pesan sama dan kode emulator.** Email terdaftar dan tidak terdaftar
  memberi teks berhasil yang identik. `GET /emulator/v1/projects/demo-kost-umik-susi/oobCodes`
  mencatat tepat satu `PASSWORD_RESET` untuk email terdaftar dan nol untuk
  yang tidak terdaftar (R3.6). Kode dan kata "oobCode" tidak ada di halaman
  (R3.7).
- **Status memuat.** Selama request `sendOobCode` ditahan, tombol berlabel
  "Mengirim…" dan nonaktif, dan kiriman kedua tidak menambah request.
- **Gagal.** Request yang dibatalkan memberi pesan gagal di `role="alert"`
  tanpa pesan berhasil; validasi tidak menghubungi emulator.
- **Jejak isian.** Setelah reset di server yang output-nya dibaca: email
  tidak ada di log, URL, body request ke `kost-web`, atau penyimpanan
  browser; `localStorage` dan `sessionStorage` kosong; log run mencatat
  `password reset: IndexedDB databases [firebase-heartbeat-database]`, dan
  isinya tidak memuat email atau uid akun uji (A11).

## Task 7 — SDK dan nilai Firebase web hanya di halaman masuk (23 November 2026)

Berkas baru: `web/e2e/firebase-bundle.spec.ts` (A10). Penanda SDK:
`securetoken.googleapis.com`, host layanan token yang hanya ditulis
`@firebase/auth`. Sebelum dipilih, penanda itu dicari di build: hanya ada di
satu chunk (yang juga memuat `identitytoolkit.googleapis.com` dan
`firebase-heartbeat-database`), dan tidak ada di `app`, `components`, atau
`lib`. Nilai Firebase web sendiri sudah diperiksa
`e2e/secrets-and-logs.spec.ts` sejak task 5.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 7-1 | E2E terarah `firebase-bundle.spec.ts` | Lulus | 6 test lulus. | Lulus |
| 7-2 | Percobaan negatif: salin `app/(public)/page.tsx` ke scratchpad, buat komponen klien sementara `components/negative-firebase-probe.tsx` yang mengimpor `firebase/auth`, render di katalog, build ulang, jalankan test yang sama | Gagal di `/` | Kode keluar 1. "is not loaded by the public page /" gagal dengan chunk `/_next/static/chunks/0pav75ri8r-4-.js`; "is not loaded by the public page /kamar/TIDAK-ADA-1" juga gagal dengan chunk yang sama; 4 test lain lulus. | Lulus |
| 7-3 | Kembalikan halaman dari salinan, hapus komponen sementara, `sha256sum -c` | SHA-256 sama | `app/(public)/page.tsx: OK` (`b3473db9…be60`); `git status` hanya menyebut berkas task ini. | Lulus |
| 7-4 | `npm run lint`, `npx tsc --noEmit` | Tanpa error | Kode keluar 0. | Lulus |
| 7-5 | `npm run test:all` | Lulus | Unit: 43 berkas, 712 test lulus. Emulator: 31 berkas, 500 test lulus. | Lulus |
| 7-6 | `npm run test:e2e` (build bersih sesudah percobaan negatif) | Lulus | 71 test lulus. Log run: `chunks with the SDK marker: /_next/static/chunks/1_c5tqbe5x8ga.js`. | Lulus |

Catatan:

- Pada percobaan negatif, halaman tidak ditemukan juga memuat chunk SDK.
  Dugaan saya, sebabnya tautan "Kembali ke katalog" di halaman itu yang
  mem-prefetch `/`; dugaan ini belum dibuktikan. Akibatnya, halaman publik
  yang kelak menautkan ke `/pengelola/masuk` bisa ikut memuat SDK lewat
  prefetch, dan test ini akan menangkapnya.
- `/pengelola/kamar` ditambahkan ke daftar halaman test ini di
  `room-management` task 9, saat halamannya dibuat.

## Task 8 — Keluar dan kepala panel (23 November 2026)

Berkas baru: `web/components/panel/panel-header.tsx`,
`web/components/panel/sign-out-button.tsx`, dan `web/e2e/sign-out.spec.ts`.
Diubah: `web/app/pengelola/(panel)/layout.tsx`.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 8-1 | E2E terarah `sign-out.spec.ts`, `panel-page.spec.ts`, `firebase-bundle.spec.ts`, run pertama | Lulus | 14 lulus, 3 gagal. Dua test `panel-page.spec.ts` ("with a made-up cookie that gets past proxy.ts, …" dan "shows the failure page with status 200, …") menemukan teks "Panel pengelola" dari tautan header di HTML. "after signing out, Back and opening the panel again show the sign-in page, not panel data (R4.4)" gagal di pemeriksaan tambahan: cookie lama masih diterima. | Diperbaiki |
| 8-2 | Perbaikan | — | Teks tautan header diganti "Pengelola Kost Umik Susi" (dari `KOST_NAME`), sehingga test spec 1 tidak diubah. Test R4.4 menunggu sampai detik berikutnya setelah `auth_time` sebelum keluar, karena pencabutan sesi dihitung per detik penuh (design spec 1, Risks; pola `tests/emulator/panel-sign-out.test.ts`). | — |
| 8-3 | E2E terarah yang sama, run kedua | Lulus | 17 test lulus. | Lulus |
| 8-4 | `npm run lint`, `npx tsc --noEmit` | Tanpa error | Kode keluar 0. | Lulus |
| 8-5 | `npm run test:all` | Lulus | Unit: 43 berkas, 712 test lulus (termasuk `panel-actions-guard` dan `panel-pages-guard` tanpa diubah). Emulator: 31 berkas, 500 test lulus. | Lulus |
| 8-6 | `npm run test:e2e` | Lulus | 77 test lulus. | Lulus |

Hal yang dibuktikan:

- **Memuat, berhasil, gagal.** Selama POST aksi ditahan, tombol berlabel
  "Keluar…" dan nonaktif; tekanan kedua tidak menambah POST (satu POST).
  Berhasil: tiba di `/pengelola/masuk` tanpa cookie `__session`. Gagal:
  cookie dihapus sebelum tombol ditekan, `adminAction()` menjawab
  `UNAUTHENTICATED`, pesannya tampil di `role="alert"`, dan tombol bisa
  ditekan lagi (R4.5, tanpa test komponen dan tanpa paket baru).
- **Kembali dan buka ulang.** Setelah keluar, Kembali dan membuka
  `/pengelola` lagi tiba di halaman masuk tanpa judul panel; cookie lama yang
  dipasang lagi juga ditolak (R4.4, `project-foundation` 8.7).
- **Sesi tidak bisa diperiksa.** Di server dengan Authentication tidak
  terjangkau, halaman gagal punya tombol "Keluar"; menekannya tiba di
  `/pengelola/masuk?keluar=perangkat-ini` dengan pemberitahuannya, tanpa
  cookie (A3).
- **Tanpa sesi.** `/pengelola` di 360 px tiba di halaman masuk tanpa judul
  panel dan tanpa tombol "Keluar" (R5.3).
- Kepala panel di 360 px tanpa gulir mendatar; tombol "Keluar" setinggi
  paling kecil 44 px; tautan "Kamar" ber-`href` `/pengelola/kamar` (halaman
  itu dibuat `room-management` task 9).
