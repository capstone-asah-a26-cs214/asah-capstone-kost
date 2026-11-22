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
`.gcloudignore`). Bagian I: task 55 sampai 57 (pemeriksaan statis, uji
dimulai ulang, rahasia, log, konstanta). Uji nyata (task 23) lulus;
`kost-web` masih di Cloud Run.

## Stack

- `web`: Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3, Tailwind CSS 4.3.5,
  Zod 4.6.7, `firebase-admin` 14.5.1, `sharp` 0.35.5. Uji: Vitest
  (`npm test`, `npm run test:emulator`, `npm run test:all`, wajib lulus
  sebelum centang) dan Playwright (`npm run test:e2e`).
- `ml`: Python 3.12.10 di venv `ml/.venv` (tidak dilacak); fastapi 0.165.0,
  uvicorn 0.54.0, pydantic 2.14.4; pytest 9.2.0 dan httpx 0.28.1 di
  `requirements-dev.txt`; semua dipin `==`. Terbukti jalan dari folder `ml`:
  `py -3.12 -m venv .venv`, `.venv\Scripts\python -m pip install -r
  requirements-dev.txt`, `pip check`, `-m pytest`, `-m app.export_openapi`,
  `-m uvicorn app.main:app --reload` (dengan `GEMINI_MODEL`). Image
  `python:3.12.16-slim-trixie`; CMD jalan di PC dengan `PORT` yang diberikan.
- Google Cloud: Firestore dan bucket foto privat di `asia-southeast2`; Cloud
  Run dan Cloud Build untuk deploy.

## Status spec

| Spec | Fase | Disetujui |
| --- | --- | --- |
| `project-foundation` | Implementasi. Task 1 sampai 57 dan 60 selesai, dari 60 task. | Requirements, design, tasks: ya, 17 November 2026, dengan perubahan 18 sampai 22 November 2026 yang ditetapkan pemilik repo (`docs/keputusan.md`, `design.md` "Design Decisions"). Rincian T1 sampai T59 diterima; T60 (pemeriksaan statis), T61 (uji dimulai ulang), dan T62 (rahasia, log, konstanta) menunggu konfirmasi. Kontrak v0.5: ya. |
| Sebelas spec lain | Belum dibuat (`CLAUDE.md` bagian 3). | Belum |

## Langkah berikutnya

1. Task 58 (`README.md`), atas izin pemilik repo.
2. Hasil uji terakhir (22 November 2026, PC, Node.js 24.11.1, task 57):
   `test:all` (unit 655, emulator 496), `test:e2e` 41, pytest 130, semua
   lulus. Rincian di catatan uji.
3. Working tree tidak diubah selama test sebuah commit masih berjalan
   (`CLAUDE.md` bagian 2).

## Keputusan terbuka

Rincian di `docs/keputusan.md`.

- Terbuka: objek clustering; sumber dataset harga (hanya bila
  `price-prediction` dibuka).
- Menunggu konfirmasi pemilik repo: perintah `web` dan `ml`, asumsi task 4
  dan 5, T60 sampai T62.
- Dibawa ke spec `gcp-deployment` (22 November 2026): uvicorn sebagai PID 1
  yang berhenti rapi saat SIGTERM; ukuran `route-cache` Next.js di Cloud Run
  (`design.md` Risks, "Cache halaman di disk").
- Dibawa ke spec `model-service-chatbot` (T48): penghitung karakter widget
  chat menghitung per karakter Unicode seperti server.
- Crash worker 0xC0000409 (task 42): tidak diselidiki; bila muncul lagi,
  laporkan dan tanya dulu.
- Ditinjau nanti: starlette 1.10.0 memperingatkan `httpx` untuk `TestClient`
  sudah usang dan menyarankan `httpx2`; paket tidak diganti sekarang, dan
  penggantinya dicek dulu di PyPI. Daftar lain (termasuk yang dibawa ke spec
  `gcp-deployment`) di catatan uji, "Lingkungan kerja".
- Menunggu anggota tim: cara klasifikasi pertanyaan, pemisahan endpoint, letak
  logika cleaning, letak template prompt.
- Belum terverifikasi: `design.md` "Risks and Open Verification",
  `docs/setup-gcp.md`, dan sesi pengelola di proyek sungguhan (spec 12: 8.14,
  8.15, 10.9).

## Belum siap

- Docker tidak dipasang (keputusan pemilik repo); image dibangun Cloud Build.
- PC siap untuk test `web` dan `ml`. Laptop belum: 8 GB, Python 3.12 belum
  ada, masih di branch lama. Rincian di catatan uji, "Lingkungan kerja".
