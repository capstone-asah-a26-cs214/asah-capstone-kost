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
