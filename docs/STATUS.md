# Status proyek

Diperbarui 21 November 2026. Dibaca di awal sesi; tiap sesi hanya memperbarui
bagian yang berubah (`CLAUDE.md` bagian 2). Riwayat per sesi ada di
`docs/testing/project-foundation.md`, bagian "Riwayat sesi" dan catatan tiap task.

## Ringkasan

Katalog online kamar Kost Umik Susi, Surabaya. Repo pribadi sebagai pembanding
versi tim capstone Asah 2026 (A26-CS214). Stack-nya sengaja menyimpang dari
Project Plan (`docs/keputusan.md`, "Penyimpangan dari Project Plan").

Yang sudah ada (bagian A sampai E `tasks.md`): kerangka, `config`, rules,
repository kamar, foto dan `/foto/...` (dengan cabang sesi pengelola),
`/kamar/{code}`, sesi pengelola, `adminAction()`, `proxy.ts`, halaman panel
minimal, `create-admin` (emulator saja), `revalidate`, dan route unggah foto
(pemeriksaan, batas body, simpan). Uji nyata (task 23) lulus di Cloud Run.

## Stack

- `web`: Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3; output standalone,
  `cacheComponents` dan `partialPrefetching` aktif. Tailwind CSS 4.3.5, Zod
  4.6.7, `firebase-admin` 14.5.1, `sharp` 0.35.5 (dependensi langsung).
- Uji: Vitest 5.1.0 (`npm test`, `npm run test:emulator`, `npm run test:all`,
  yang wajib lulus sebelum centang); Playwright 1.65.1, Chromium saja
  (`npm run test:e2e`). Skrip `web/scripts` lewat `tsx` 4.23.15. Lint: ESLint
  9.39.5 (sementara). Lokal: Firebase Emulator Suite, `demo-kost-umik-susi`.
- `ml`: Python 3.12, FastAPI. Belum ada kode.
- Google Cloud: Firestore dan bucket foto privat di `asia-southeast2`; Cloud
  Run dan Cloud Build untuk deploy.

## Status spec

| Spec | Fase | Disetujui |
| --- | --- | --- |
| `project-foundation` | Implementasi. Task 1 sampai 40 dan 60 selesai, dari 60 task. | Requirements, design, tasks: ya, 17 November 2026, dengan perubahan 18 sampai 21 November 2026 yang ditetapkan pemilik repo (rinciannya di `docs/keputusan.md` dan `design.md` "Design Decisions"). Kontrak v0.5: ya. |
| Sebelas spec lain | Belum dibuat (`CLAUDE.md` bagian 3). | Belum |

## Langkah berikutnya

1. Konfirmasi T42 sampai T44 (di bawah), lalu task 41 (modul `day`) dan
   seterusnya di bagian F.
2. `kost-web` dibiarkan berjalan: revisi `kost-web-00001-kl2`, paling banyak
   2 instans, kamar `CONTOH-01` berlabel simulasi.
3. Hasil uji terakhir (21 November 2026, PC, Node.js 24.11.1): unit 448,
   emulator 373, e2e 34; `test:all` 2,2 menit (laptop: 4,3 sampai 4,7 menit).
4. Branch `wip/task-38` (bded7ef) masih ada lokal dan di origin; isinya sudah
   di `main` sebagai satu commit (94fc7da). Dihapus atau tidak: keputusan
   pemilik repo.

## Keputusan terbuka

Rincian di `docs/keputusan.md`.

- Terbuka: objek clustering; sumber dataset harga (hanya bila
  `price-prediction` dibuka).
- Menunggu konfirmasi pemilik repo: T42 (`Connection: close` pada penolakan
  unggahan sebelum body terbaca, karena tanpa itu Node.js menguras sisa body),
  T43 (penyimpanan unggahan dan penghapusan balik), T44 (cabang sesi `/foto`);
  perintah `web` dan `ml`, asumsi task 4 dan 5.
- Dibawa ke tasks spec `gcp-deployment`: batasi instans `kost-ml` (T7); ukur
  cold start `kost-ml` dan durasi Gemini (T14); pantau memori `kost-web`;
  periksa ulang penguraian multipart di Node.js 24.16.0 (image); perilaku
  lapisan depan Cloud Run terhadap body besar dan 413 dengan
  `Connection: close` di browser HP.
- Ditinjau nanti: ESLint 10; `npm audit` dev (runtime 0); susunan kata
  pratinjau task 23; peringatan pendengar `@google-cloud/storage`; kirim atau
  tidaknya draf laporan Storage; durasi `create-admin` dan `seed-sample-room`.
- Menunggu anggota tim: cara klasifikasi pertanyaan, pemisahan endpoint, letak
  logika cleaning, letak template prompt.
- Belum terverifikasi: `design.md` "Risks and Open Verification",
  `docs/setup-gcp.md`, dan sesi pengelola di proyek sungguhan (spec 12: 8.14,
  8.15, 10.9).

## Belum siap

- Docker tidak dipasang (keputusan pemilik repo); image dibangun Cloud Build.
  Uji panjang berjalan di latar belakang dengan penahan bangun
  (`SetThreadExecutionState`), tanpa mengubah pengaturan daya.
- PC (sejak 21 November 2026): 32 GB; Node.js 24.11.1 dan npm 11.6.2 (image
  24.16.0; tidak diganti); OpenJDK 21.0.13.1; firebase CLI 15.36.0 tanpa
  login; Chromium Playwright 159.0.8154.6; Google Cloud SDK 568.0.0; Python
  3.12.10 lewat `py -3.12`. Claude Code dijalankan di luar Kiro, karena Kiro
  yang dibuka sebelum JDK dipasang membawa PATH lama.
- Laptop: 8 GB, jadi uji emulator butuh memori; Modern Standby menggagalkan
  test batas waktu. Python 3.12 belum ada (3.8 dan 3.11; dibutuhkan mulai
  task 50). Node.js 24.16.0, npm 11.13.0, OpenJDK 21.0.13, firebase CLI
  15.36.0, Google Cloud SDK 594.0.0 (Git Bash: `gcloud.cmd`); login gcloud,
  firebase CLI, dan ADC ada. Laptop masih di `wip/task-38`: sebelum dipakai
  lagi, `git switch main` lalu `git pull`.
