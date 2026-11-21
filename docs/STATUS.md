# Status proyek

Diperbarui 21 November 2026. Dibaca di awal sesi; tiap sesi hanya memperbarui
bagian yang berubah (`CLAUDE.md` bagian 2). Riwayat per sesi, rincian
lingkungan kerja, dan catatan tiap task ada di
`docs/testing/project-foundation.md`.

## Ringkasan

Katalog online kamar Kost Umik Susi, Surabaya. Repo pribadi sebagai pembanding
versi tim capstone Asah 2026 (A26-CS214). Stack-nya sengaja menyimpang dari
Project Plan (`docs/keputusan.md`, "Penyimpangan dari Project Plan").

Yang sudah ada (bagian A sampai E `tasks.md`): kerangka, `config`, rules,
repository kamar, foto dan `/foto/...` (dengan cabang sesi pengelola),
`/kamar/{code}`, sesi pengelola, `adminAction()`, `proxy.ts`, halaman panel
minimal, `create-admin` (emulator saja), `revalidate`, dan route unggah foto.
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
| `project-foundation` | Implementasi. Task 1 sampai 40 dan 60 selesai, dari 60 task. | Requirements, design, tasks: ya, 17 November 2026, dengan perubahan 18 sampai 21 November 2026 yang ditetapkan pemilik repo (`docs/keputusan.md`, `design.md` "Design Decisions"). Rincian T1 sampai T44 diterima. Kontrak v0.5: ya. |
| Sebelas spec lain | Belum dibuat (`CLAUDE.md` bagian 3). | Belum |

## Langkah berikutnya

1. Task 41 sampai 43 (bagian F: modul `day`, klik WhatsApp,
   `getMostAskedRooms`), lalu bagian G.
2. Hasil uji terakhir (21 November 2026, PC, Node.js 24.11.1): unit 448,
   emulator 373, e2e 34; `test:all` 2,2 menit.
3. Branch `wip/task-38` sudah dihapus lokal dan di origin; isinya ada di
   `main` sebagai commit 94fc7da.

## Keputusan terbuka

Rincian di `docs/keputusan.md`.

- Terbuka: objek clustering; sumber dataset harga (hanya bila
  `price-prediction` dibuka).
- Menunggu konfirmasi pemilik repo: perintah `web` dan `ml`, asumsi task 4
  dan 5.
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
- Laptop: 8 GB dan Modern Standby membuat test emulator lambat dan rawan
  gagal; Python 3.12 belum ada. Masih di `wip/task-38`: sebelum dipakai lagi,
  `git switch main`, `git pull`, dan `git fetch --prune`. Branch lokal itu
  dihapus pemilik repo; `git branch -d` bisa menolak karena isinya masuk
  `main` sebagai squash (periksa dulu `git diff wip/task-38 94fc7da`).
