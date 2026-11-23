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
