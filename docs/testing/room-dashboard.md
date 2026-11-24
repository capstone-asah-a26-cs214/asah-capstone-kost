# Catatan uji — room-dashboard

Berkas ini memuat hasil pemeriksaan yang dijalankan sungguhan saat task spec
`room-dashboard` dikerjakan. Setiap catatan menyebut tanggal, perintah, hasil
yang diharapkan, dan hasil aktual dari log run. Kriteria "Rn.m" merujuk
`.kiro/specs/room-dashboard/requirements.md`; "Dn", "CPn", dan "N1" sampai
"N3" merujuk `design.md` spec yang sama.

Lingkungan untuk semua catatan di bawah, kecuali disebut lain: PC pengembang,
Windows 11, Node.js 24.16.0, npm 11.13.0. Hanya Firebase Emulator Suite
dengan proyek `demo-kost-umik-susi`; tidak ada proyek Google Cloud sungguhan
yang disentuh. Output lengkap setiap run disimpan ke berkas log bernomor di
scratchpad sesi (`CLAUDE.md` bagian 2); jumlah di bawah disalin dari log itu,
dan nomornya sama dengan kolom "Log" di tabel crash
`docs/testing/project-foundation.md`. Data test berupa kamar buatan atau
simulasi berlabel, tanpa Rp600 ribu.

## Task 1 — Catatan uji dan aturan kamar simulasi di `room-format` (24 November 2026)

`isSimulatedRoom` pindah dari `web/components/rooms/simulated-badge.tsx` ke
`web/lib/room-format.ts` tanpa perubahan isi; `room-list.tsx` mengimpornya
dari sana, dan `simulated-badge.tsx` tidak lagi mengekspornya (D2).

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 1-1 | `npx vitest run tests/room-format.test.ts`, `npx tsc --noEmit`, `npx eslint` berkas yang diubah (log 282) | Lulus | 23 test lulus, termasuk test baru `isSimulatedRoom` untuk 3 × 3 pasangan `ROOM_SOURCES`; `tsc` dan lint tanpa temuan. | Lulus |
| 1-2 | `npm run test:all` (log 283) | Lulus | Unit: 61 berkas, 1053 test. Emulator: 37 berkas, 636 test. | Lulus |
| 1-3 | `npm run test:e2e` (log 284) | Lulus | Build lulus; 186 test lulus. | Lulus |

Crash 0xC0000409 tidak muncul di ketiga log.

## Task 2 — `summarizeDashboard` (24 November 2026)

Berkas baru `web/lib/server/room-dashboard.ts` (`server-only`), dengan
`DashboardSummary` dan `summarizeDashboard(rooms, computedAt)` di atas
`summarizeRooms` dan `summarizeCatalogRooms` (D2). Test unit
`web/tests/room-dashboard.test.ts` menyusun 144 kamar, satu per kombinasi
status (tiga nilai dan "tersedia" di luar daftar) × verifikasi × aktif ×
`dataSource` × `statusSource`. Test emulator
`web/tests/emulator/room-dashboard.test.ts` menulis kamar lewat repositori.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 2-1 | `npx vitest run tests/room-dashboard.test.ts tests/structure.test.ts tests/lint-boundaries.test.ts`, `tsc`, lint (log 286) | Lulus | 65 test lulus (13 di antaranya test baru: CP1, CP3, CP4, CP6, kasus tertulis, CP5, `computedAt`); modul baru bertanda `server-only`; `tsc` dan lint tanpa temuan. | Lulus |
| 2-2 | `tests/emulator/room-dashboard.test.ts` lewat `firebase emulators:exec` (log 287) | Lulus | 2 test lulus: setiap kotak sama dengan jumlah kamar `listPublicRooms()` per status (CP2), total = kotak + draf (CP1), dan angka mengikuti perubahan status, verifikasi, dan penonaktifan. | Lulus |
| 2-3 | Percobaan negatif: `catalog` sementara diisi `summarizeRooms(rooms).byStatus`, yang ikut menghitung draf (log 288) | Test CP4 gagal | 4 test gagal: CP1, CP3, CP4, dan "keeps an available draft and an occupied draft out of the boxes". Berkas dikembalikan dari salinan scratchpad; SHA-256 `c7f95e26…` sama dengan salinan. | Lulus |
| 2-4 | `npm run test:all` (log 289) | Lulus | Unit: 62 berkas, 1066 test. Emulator: 38 berkas, 638 test. | Lulus |
| 2-5 | `npm run test:e2e` (log 290) | Lulus | Build lulus; 186 test lulus. | Lulus |

Crash 0xC0000409 tidak muncul di log 286 sampai 290.

## Task 3 — `DashboardView` (24 November 2026)

Berkas baru `web/components/dashboard/dashboard-view.tsx`, komponen server
murni yang hanya menerima `summary`, dengan susunan dan teks D3 dan keadaan
kosong D4. `RoomCounts` dari `room-list.tsx` dipakai apa adanya. Tidak ada
pasangan warna baru: teks `ink`, `ink-2`, `ink-3` di `surface` dan `page`,
tombol `surface` di `accent`, dan tautan bergaris `control-line`. Test
statis baru `web/tests/dashboard-view.test.ts`.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 3-1 | `npx vitest run tests/dashboard-view.test.ts tests/no-emoji.test.ts tests/design-tokens.test.ts tests/lint-boundaries.test.ts tests/structure.test.ts`, `tsc`, lint (log 292) | Lulus | 173 test lulus; `tsc` dan lint tanpa temuan. | Lulus |
| 3-2 | Percobaan negatif pertama: baris simulasi sementara tampil juga saat nol (log 293) | Test baris nol gagal | **Tidak gagal**: pembungkus kedua baris ikut tersembunyi bila keduanya nol, jadi test hanya memeriksa keadaan keduanya nol. Berkas dikembalikan; SHA-256 `97a9b9a1…` sama. | Celah ditemukan |
| 3-3 | Test ditambah: satu baris nol saat baris lain tampil (log 294) | Lulus | 10 test lulus. | Lulus |
| 3-4 | Percobaan negatif diulang dengan test baru (log 295) | Test baru gagal | 1 test gagal: "leaves out only the line that is zero when the other one is shown". Berkas dikembalikan; SHA-256 `97a9b9a1…` sama. | Lulus |
| 3-5 | `npm run test:all` (log 296) | Lulus | Unit: 63 berkas, 1077 test. Emulator: 38 berkas, 638 test. | Lulus |
| 3-6 | `npm run test:e2e` (log 297) | Lulus | Build lulus; 186 test lulus. | Lulus |

Yang diperiksa test statis: judul h1; total dengan "kamar aktif" dan
keterangannya; tepat tiga `room-count` dengan label dan angka dari
`catalog.byStatus`, dan baris draf; baris tidak aktif dan "Termasuk 2 kamar
simulasi."; kedua waktu di dalam `<time dateTime>` dengan
`formatWibDateTime`, dan "Belum ada pembaruan status." bila null; hanya dua
tautan, `/pengelola/kamar` dan `/`, tanpa gambar, QR Code, "Bagikan",
"Salin tautan", atau unduh (R4.5); keadaan kosong dengan angka 0, "Belum ada
kamar aktif.", dan tautan "Tambah kamar" ke `/pengelola/kamar/baru`, dengan
baris tidak aktif tetap tampil. Crash 0xC0000409 tidak muncul di log 292
sampai 297.
