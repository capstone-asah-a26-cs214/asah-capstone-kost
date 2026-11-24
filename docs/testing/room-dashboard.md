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
