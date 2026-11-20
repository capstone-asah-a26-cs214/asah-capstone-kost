# Status proyek

Diperbarui 20 November 2026. Dibaca di awal sesi; tiap sesi hanya memperbarui
bagian yang berubah (`CLAUDE.md` bagian 2). Riwayat per sesi ada di
`docs/testing/project-foundation.md`, bagian "Riwayat sesi" dan catatan tiap task.

## Ringkasan

Katalog online kamar Kost Umik Susi, Surabaya. Repo pribadi sebagai pembanding
versi tim capstone Asah 2026 (A26-CS214). Stack-nya sengaja menyimpang dari
Project Plan (`docs/keputusan.md`, "Penyimpangan dari Project Plan").

Yang sudah ada: kerangka `web`, `config`, `GET /health`, emulator dan rules
tolak-semua, repository kamar, `storage`, `photos`, route `/foto/...`, halaman
`/kamar/{code}` dengan pratinjau, skrip kamar contoh, `web/Dockerfile`, sesi
pengelola, `adminAction()`, `requireAdminRequest()`, aksi masuk dan keluar,
test penjaga aksi panel, `proxy.ts`, halaman panel minimal dengan halaman
gagal, dan `create-admin` (emulator saja). Uji nyata (task 23) lulus di Cloud
Run: halaman di HP, pratinjau WhatsApp, dan perubahan data tanpa build ulang.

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
  Run dan Cloud Build untuk deploy. ID proyek boleh muncul di dokumen
  (pengenal, bukan rahasia; `docs/keputusan.md`); kode membacanya dari env.

## Status spec

| Spec | Fase | Disetujui |
| --- | --- | --- |
| `project-foundation` | Implementasi. Task 1 sampai 33, 37, dan 60 selesai, dari 60 task. | Requirements, design, tasks: ya, 17 November 2026; perubahan 18 November 2026 (batas waktu, `metadataBase` 18.12), 19 November 2026 (sesi: T22 sampai T26, 8.17, 8.18, 9.17), dan 20 November 2026 (pengalihan dan tipe aksi 9.11, 9.19; halaman gagal 200 dan `no-store` 8.9, 8.19; email atur kata sandi 10.1, 10.4) ditetapkan pemilik repo. Kontrak v0.5: ya. |
| Sebelas spec lain | Belum dibuat (`CLAUDE.md` bagian 3). | Belum |

## Langkah berikutnya

1. Task 34 (ubah status dan nonaktifkan) dan seterusnya di bagian D.
2. Layanan `kost-web` dibiarkan berjalan: revisi `kost-web-00001-kl2`, paling
   banyak 2 instans, kamar `CONTOH-01` berlabel simulasi. Hasil uji terakhir
   (20 November 2026): unit 398, emulator 301, e2e 30.

## Keputusan terbuka

Rincian di `docs/keputusan.md`.

- Terbuka: objek clustering; sumber dataset harga (hanya bila
  `price-prediction` dibuka).
- Ditinjau nanti: ESLint 10; `npm audit` dependensi pengembangan (runtime 0)
  di akhir spec `project-foundation`; susunan kata pratinjau dari tangkapan
  layar task 23; peringatan pendengar saat `firebase-admin` memakai
  `@google-cloud/storage` baru (kini 8.4.0); pantau memori `kost-web` di Cloud
  Run setelah demo (masuk tasks spec `gcp-deployment`); kirim atau tidaknya
  `docs/testing/draf-laporan-google-cloud-storage.md` (pemilik repo).
- Menunggu konfirmasi pemilik repo: rincian [turunan] T1 sampai T16 tanpa T12,
  nilai bawaan batas waktu, perintah `web` dan `ml`, asumsi task 4 dan 5.
- Menunggu anggota tim: cara klasifikasi pertanyaan, pemisahan endpoint, letak
  logika cleaning, letak template prompt.
- Belum terverifikasi: `design.md` "Risks and Open Verification" dan
  `docs/setup-gcp.md`.
- Proyek sungguhan, sesi pengelola (spec 12, belum dijalankan): peran
  Firebase Authentication untuk `kost-web`, masuk email dan kata sandi,
  Identity Toolkit API, pendaftaran dimatikan (8.15), bukti 8.14, dan
  `npm run create-admin` ke proyek sungguhan (10.9, menunggu persetujuan).

## Belum siap

- Uji emulator butuh memori (laptop 8 GB); tutup aplikasi berat sebelum uji.
  Modern Standby saat layar terkunci membuat test batas waktu gagal; uji
  dijalankan dengan penahan bangun sementara (`SetThreadExecutionState`).
- Python 3.12 belum terpasang (ada 3.8 dan 3.11). Dibutuhkan mulai task 50.
- Docker tidak dipasang (keputusan pemilik repo); image dibangun Cloud Build.
- Terpasang: Node.js 24.16.0, npm 11.13.0, OpenJDK 21.0.13, firebase CLI
  15.36.0, Google Cloud SDK 594.0.0 (dari Git Bash pakai `gcloud.cmd`). Login
  gcloud, firebase CLI, dan ADC ada.
