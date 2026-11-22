# Status proyek

Diperbarui 22 November 2026. Dibaca di awal sesi; tiap sesi hanya memperbarui
bagian yang berubah (`CLAUDE.md` bagian 2). Riwayat per sesi, rincian
lingkungan kerja, dan catatan tiap task ada di
`docs/testing/project-foundation.md`.

## Ringkasan

Katalog online kamar Kost Umik Susi, Surabaya. Repo pribadi sebagai pembanding
versi tim capstone Asah 2026 (A26-CS214). Stack-nya sengaja menyimpang dari
Project Plan (`docs/keputusan.md`, "Penyimpangan dari Project Plan").

Yang sudah ada (bagian A sampai F `tasks.md`): kerangka, `config`, rules,
repository kamar, foto, `/kamar/{code}`, sesi pengelola, `adminAction()`,
`proxy.ts`, panel minimal, `create-admin`, `revalidate`, unggah foto, modul
`day`, klik WhatsApp, dan `getMostAskedRooms` (tampilannya milik spec lain).
Uji nyata (task 23) lulus di Cloud Run; `kost-web` masih berjalan di sana.

## Stack

- `web`: Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3; output standalone,
  `cacheComponents` dan `partialPrefetching` aktif. Tailwind CSS 4.3.5, Zod
  4.6.7, `firebase-admin` 14.5.1, `sharp` 0.35.5.
- Uji: Vitest 5.1.0 (`npm test`, `npm run test:emulator`, `npm run test:all`,
  yang wajib lulus sebelum centang); Playwright 1.65.1, Chromium saja
  (`npm run test:e2e`). Skrip `web/scripts` lewat `tsx` 4.23.15. Lint: ESLint
  9.39.5. Lokal: Firebase Emulator Suite, `demo-kost-umik-susi`.
- `ml`: Python 3.12, FastAPI. Belum ada kode.
- Google Cloud: Firestore dan bucket foto privat di `asia-southeast2`; Cloud
  Run dan Cloud Build untuk deploy.

## Status spec

| Spec | Fase | Disetujui |
| --- | --- | --- |
| `project-foundation` | Implementasi. Task 1 sampai 45 dan 60 selesai, dari 60 task. | Requirements, design, tasks: ya, 17 November 2026, dengan perubahan 18 sampai 22 November 2026 yang ditetapkan pemilik repo (`docs/keputusan.md`, `design.md` "Design Decisions"). Rincian T1 sampai T50, T53, dan T54 diterima. Kontrak v0.5: ya. |
| Sebelas spec lain | Belum dibuat (`CLAUDE.md` bagian 3). | Belum |

## Langkah berikutnya

1. Task 46 (`ml-client`): kode dan test ada di working tree, belum
   di-commit; `test:all` dengan kode itu lulus. Menunggu izin pemilik repo
   untuk lanjut, lalu task 47 sampai 49 di bagian G.
2. Selesai 22 November 2026: perbaikan test chat-quota (transaksi sisa
   setelah batas waktu; "Penyelidikan kegagalan chat-quota" di
   `docs/testing/project-foundation.md`), T54 (ABORTED dan
   RESOURCE_EXHAUSTED menjadi 503), T53 (objek foto dibiarkan bila
   penulisan entri tidak pasti; 11.14 diubah).
3. Hasil uji terakhir (22 November 2026, PC, Node.js 24.11.1): unit 602,
   emulator 462; `test:all` 2,7 menit; e2e terakhir 36 (21 November).
   Crash 0xC0000409: 1 dari 10 `test:all` sejak task 41 (task 42).

## Keputusan terbuka

Rincian di `docs/keputusan.md`.

- Terbuka: objek clustering; sumber dataset harga (hanya bila
  `price-prediction` dibuka).
- Menunggu konfirmasi pemilik repo: perintah `web` dan `ml`, asumsi task 4
  dan 5. T1 sampai T50 diterima (22 November 2026).
- Dibawa ke spec `model-service-chatbot` (T48): penghitung karakter widget
  chat menghitung per karakter Unicode seperti server, bukan hanya
  `maxlength`.
- Crash worker 0xC0000409 (`tests/photos.test.ts`, task 42): tidak
  diselidiki; tiap `test:all` dicatat di `docs/testing/project-foundation.md`
  ("Catatan crash worker"); bila muncul lagi, laporkan dan tanya dulu.
- Dibawa ke tasks spec `gcp-deployment`: batasi instans `kost-ml` (T7); ukur
  cold start `kost-ml` dan durasi Gemini (T14); pantau memori `kost-web`;
  periksa ulang penguraian multipart di Node.js 24.16.0 (image); perilaku
  lapisan depan Cloud Run terhadap body besar dan 413 dengan
  `Connection: close` di browser HP.
- Ditinjau nanti: daftar di `docs/testing/project-foundation.md`,
  "Lingkungan kerja".
- Menunggu anggota tim: cara klasifikasi pertanyaan, pemisahan endpoint, letak
  logika cleaning, letak template prompt.
- Belum terverifikasi: `design.md` "Risks and Open Verification",
  `docs/setup-gcp.md`, dan sesi pengelola di proyek sungguhan (spec 12: 8.14,
  8.15, 10.9).

## Belum siap

Rincian versi alat di `docs/testing/project-foundation.md`, "Lingkungan kerja".

- Docker tidak dipasang (keputusan pemilik repo); image dibangun Cloud Build.
  Uji panjang memakai penahan bangun (`SetThreadExecutionState`).
- PC: siap untuk semua test web (32 GB, Node.js 24.11.1, JDK 21, firebase CLI
  tanpa login, Python 3.12.10 lewat `py -3.12`). Claude Code dijalankan di
  luar Kiro.
- Laptop: 8 GB dan Modern Standby membuat test emulator rawan gagal; Python
  3.12 belum ada. Masih di `wip/task-38` (sudah dihapus di origin): sebelum
  dipakai, `git switch main`, `git pull`, `git fetch --prune`. Branch lokal
  itu dihapus pemilik repo (`-d` bisa menolak karena squash; isinya sama
  dengan 94fc7da).
