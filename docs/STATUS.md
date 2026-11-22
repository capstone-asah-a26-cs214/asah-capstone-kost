# Status proyek

Diperbarui 22 November 2026. Dibaca di awal sesi; tiap sesi hanya memperbarui
bagian yang berubah (`CLAUDE.md` bagian 2). Riwayat per sesi, rincian
lingkungan kerja, versi lengkap, dan catatan tiap task ada di
`docs/testing/project-foundation.md`.

## Ringkasan

Katalog online kamar Kost Umik Susi, Surabaya. Repo pribadi sebagai pembanding
versi tim capstone Asah 2026 (A26-CS214). Stack-nya sengaja menyimpang dari
Project Plan (`docs/keputusan.md`, "Penyimpangan dari Project Plan").

Bagian A sampai H `tasks.md` selesai (`kost-web`: kerangka sampai chat dan
`ml-client`; `kost-ml`: konfigurasi, `/health`, error, OpenAPI, Dockerfile,
`.gcloudignore`). Bagian I selesai: task 55 sampai 59 (pemeriksaan statis,
uji dimulai ulang, rahasia, log, konstanta, `README.md`, berkas bukti). Uji
nyata (task 23) lulus; `kost-web` masih di Cloud Run. Cara memasang dan
menjalankan semuanya ada di `README.md`.

## Stack

- `web`: Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3, Tailwind CSS 4.3.5,
  Zod 4.6.7, `firebase-admin` 14.5.1, `sharp` 0.35.5. Uji: Vitest
  (`npm test`, `npm run test:emulator`, `npm run test:all`, wajib lulus
  sebelum centang) dan Playwright (`npm run test:e2e`).
- `ml`: Python 3.12.10 di venv `ml/.venv` (tidak dilacak); fastapi 0.165.0,
  uvicorn 0.54.0, pydantic 2.14.4; pytest 9.2.0 dan httpx 0.28.1; semua
  dipin `==`. Image `python:3.12.16-slim-trixie`. Perintah di `README.md`.
- Google Cloud: Firestore dan bucket foto privat di `asia-southeast2`; Cloud
  Run dan Cloud Build untuk deploy.

## Status spec

| Spec | Fase | Disetujui |
| --- | --- | --- |
| `project-foundation` | Implementasi semua 60 task selesai, dengan kriteria yang menunggu spec lain. Dari 278 kriteria: 231 lulus, 15 lulus sebagian, 13 belum diuji (kriteria [nyata] yang menunggu spec 11 dan 12), 19 dikerjakan spec lain (kriteria [layar]). Rincian di `docs/testing/project-foundation-bukti.md`. | Requirements, design, tasks: ya, 17 November 2026, dengan perubahan 18 sampai 22 November 2026 yang ditetapkan pemilik repo (`docs/keputusan.md`, `design.md` "Design Decisions"). Rincian T1 sampai T62 diterima; T63 (README dan nilai lokal `.env.example`) dan T64 (berkas bukti) menunggu konfirmasi. Kontrak v0.5: ya. |
| Sebelas spec lain | Belum dibuat (`CLAUDE.md` bagian 3). | Belum |

## Langkah berikutnya

1. Menunggu pemilik repo: konfirmasi T63, T64, dan usulan [turunan] skrip
   yang menolak proyek sungguhan bila `GOOGLE_APPLICATION_CREDENTIALS`
   terisi; lalu spec berikutnya (`CLAUDE.md` bagian 3).
2. Hasil uji terakhir (22 November 2026, PC, Node.js 24.11.1, task 59,
   tanpa `GOOGLE_APPLICATION_CREDENTIALS`): `test:all` (unit 671, emulator
   496), `test:e2e` 41, pytest 130, semua lulus. Rincian di catatan uji.
3. Working tree tidak diubah selama test sebuah commit masih berjalan
   (`CLAUDE.md` bagian 2).

## Keputusan terbuka

Rincian di `docs/keputusan.md`.

- Terbuka: objek clustering; sumber dataset harga (hanya bila
  `price-prediction` dibuka).
- Menunggu konfirmasi pemilik repo: perintah `web` dan `ml`, asumsi task 4
  dan 5, T63, T64.
- Dibereskan pemilik repo: `GOOGLE_APPLICATION_CREDENTIALS` User di PC yang
  menunjuk ke berkas kunci service account (task 58); folder uji
  `F:\readme-uji-58` dan `F:\readme-uji-58-2` (penghapusan ditolak izin).
- Dibawa ke spec lain: daftar lengkap di akhir
  `docs/testing/project-foundation-bukti.md`, termasuk untuk `gcp-deployment`
  uvicorn sebagai PID 1, ukuran `route-cache`, dan pemeriksaan
  `GOOGLE_APPLICATION_CREDENTIALS` kosong sebelum perintah ke proyek
  sungguhan.
- Dibawa ke spec `model-service-chatbot` (T48): penghitung karakter widget
  chat menghitung per karakter Unicode seperti server.
- Crash worker 0xC0000409 (task 42): tidak diselidiki; bila muncul lagi,
  laporkan dan tanya dulu.
- Ditinjau nanti: peringatan starlette tentang `httpx` dan daftar lain di
  catatan uji, "Lingkungan kerja".
- Menunggu anggota tim: cara klasifikasi pertanyaan, pemisahan endpoint, letak
  logika cleaning, letak template prompt.
- Belum terverifikasi: `design.md` "Risks and Open Verification",
  `docs/setup-gcp.md`, dan sesi pengelola di proyek sungguhan (spec 12: 8.14,
  8.15, 10.9).

## Belum siap

- Docker tidak dipasang (keputusan pemilik repo); image dibangun Cloud Build.
- PC siap untuk test `web` dan `ml`. Laptop belum: 8 GB, Python 3.12 belum
  ada, masih di branch lama. Rincian di catatan uji, "Lingkungan kerja".
