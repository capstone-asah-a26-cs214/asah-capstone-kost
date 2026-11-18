# Status proyek

Diperbarui 19 November 2026. Dibaca di awal sesi; tiap sesi hanya memperbarui
bagian yang berubah (`CLAUDE.md` bagian 2). Riwayat per sesi ada di
`docs/testing/project-foundation.md`, bagian "Riwayat sesi" dan catatan tiap task.

## Ringkasan

Katalog online kamar Kost Umik Susi, Surabaya. Repo pribadi sebagai pembanding
versi tim capstone Asah 2026 (A26-CS214). Stack-nya sengaja menyimpang dari
Project Plan (`docs/keputusan.md`, "Penyimpangan dari Project Plan").

Yang sudah ada: kerangka `web`, modul `config` dan pemeriksaan saat mulai,
`GET /health`, emulator dan security rules tolak-semua, Admin SDK, skema kamar,
batas waktu Firestore dan Cloud Storage, repository kamar (buat, ubah, baca
publik), modul `site`, adaptor `storage`, modul `photos`, route `/foto/...`,
halaman `/kamar/{code}` dengan metadata pratinjau, halaman tidak ditemukan dan
error, gambar pratinjau cadangan, `robots.txt`, `metadataBase` dari
`PUBLIC_BASE_URL`, test Playwright 360 px, tambah foto dengan batas 8, skrip
kamar contoh simulasi, dan `web/Dockerfile`.

## Stack

- `web`: Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3; output standalone,
  `cacheComponents` dan `partialPrefetching` aktif. Tailwind CSS 4.3.5, Zod
  4.6.7, `firebase-admin` 14.5.1, `sharp` 0.35.5 (dependensi langsung).
- Uji: Vitest 5.1.0 (`npm test` unit, `npm run test:emulator`,
  `npm run test:all`); `@firebase/rules-unit-testing` 6.0.0. Task dicentang
  setelah `npm run test:all` lulus. Playwright 1.65.1, Chromium saja
  (`npm run test:e2e`: build, salin statis, emulator, dua server). Skrip
  `web/scripts` lewat `tsx` 4.23.15 dengan `--conditions=react-server`.
- Lint: ESLint 9.39.5 dengan `eslint-config-next` (diterima sementara).
- Lokal: Firebase Emulator Suite, project `demo-kost-umik-susi`.
- `ml`: Python 3.12, FastAPI. Belum ada kode.
- Google Cloud: Firestore dan bucket foto privat di `asia-southeast2`; Cloud
  Run dan Cloud Build untuk deploy. ID proyek tidak ditulis di repo.

## Status spec

| Spec | Fase | Disetujui |
| --- | --- | --- |
| `project-foundation` | Implementasi. Task 1 sampai 21 dan 37 selesai, dari 59 task. Task 22 di-commit tetapi belum dicentang. | Requirements, design, tasks: ya, 17 November 2026; perubahan 18 November 2026 (batas waktu, `metadataBase` 18.12) ditetapkan pemilik repo. Kontrak v0.5: ya. |
| Sebelas spec lain | Belum dibuat (`CLAUDE.md` bagian 3). | Belum |

## Langkah berikutnya

1. Task 22: jalankan ulang `npm run test:e2e` (19 November 2026 dihentikan
   Claude Code karena memori laptop hampir habis, sebelum test pertama), lalu
   centang. `test:all` sudah lulus (unit 305, emulator 201).
2. Task 23 (uji nyata): menunggu Q5, Q6, dan persetujuan deploy dan seed.
   `sharp` di image Linux baru terbukti di Cloud Build.

## Keputusan terbuka

Rincian di `docs/keputusan.md`.

- Terbuka: objek clustering; sumber dataset harga (hanya bila
  `price-prediction` dibuka).
- Ditinjau nanti: ESLint 10; `npm audit` dependensi pengembangan (runtime 0)
  di akhir spec `project-foundation`; susunan kata pratinjau dari tangkapan
  layar task 23.
- Perlu keputusan pemilik repo: percobaan negatif pada berkas yang belum
  di-commit, karena `git checkout --` ikut membuang perubahan task (dipakai
  salinan di scratchpad di task 37, 21, dan 22).
- Rincian [turunan] baru: ID foto UUID v4, tambah foto dengan ID sama dianggap
  selesai, pesan batas 8 foto, penjaga emulator skrip, image
  `node:24.16.0-bookworm-slim` dengan `USER node`, `outputFileTracingIncludes`.
- Menunggu konfirmasi pemilik repo: rincian [turunan] T1 sampai T16 tanpa T12,
  nilai bawaan batas waktu, perintah `web` dan `ml`, asumsi task 4 dan 5.
- Menunggu anggota tim: cara klasifikasi pertanyaan, pemisahan endpoint, letak
  logika cleaning, letak template prompt.
- Belum terverifikasi: `design.md` "Risks and Open Verification" dan
  `docs/setup-gcp.md`.

## Belum siap

- Prasyarat uji nyata: P1 sampai P5 dan Q1 sampai Q4 siap (18 November 2026).
  Q5 (foto contoh yang boleh dipakai) dan Q6 (HP dengan WhatsApp) belum.
- Python 3.12 belum terpasang (ada 3.8 dan 3.11). Dibutuhkan mulai task 50.
- Docker tidak dipasang (keputusan pemilik repo); image dibangun Cloud Build.
- Terpasang: Node.js 24.16.0, npm 11.13.0, OpenJDK 21.0.13, firebase CLI
  15.36.0, Google Cloud SDK 594.0.0 (dari Git Bash pakai `gcloud.cmd`). Login
  gcloud, firebase CLI, dan ADC ada.
