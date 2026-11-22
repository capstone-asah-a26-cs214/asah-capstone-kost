# Status proyek

Diperbarui 22 November 2026. Dibaca di awal sesi; tiap sesi hanya memperbarui
bagian yang berubah (`CLAUDE.md` bagian 2). Riwayat per sesi, rincian
lingkungan kerja, versi lengkap, dan catatan tiap task ada di
`docs/testing/project-foundation.md`.

## Ringkasan

Katalog online kamar Kost Umik Susi, Surabaya. Repo pribadi sebagai pembanding
versi tim capstone Asah 2026 (A26-CS214). Stack-nya sengaja menyimpang dari
Project Plan (`docs/keputusan.md`, "Penyimpangan dari Project Plan").

Yang sudah ada (bagian A sampai G `tasks.md`): kerangka, `config`, rules,
repository kamar, foto, `/kamar/{code}`, sesi pengelola, `adminAction()`,
`proxy.ts`, panel minimal, `create-admin`, `revalidate`, unggah foto, klik
WhatsApp, `getMostAskedRooms`, `POST /api/chat`, `ml-client`, dan
`POST /api/chat/warmup`. Dari bagian H: konfigurasi `kost-ml`, `GET /health`,
bentuk error, `docs/openapi.json`, dan `ml/Dockerfile`. Uji nyata (task 23)
lulus; `kost-web` masih di Cloud Run.

## Stack

- `web`: Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3, Tailwind CSS 4.3.5,
  Zod 4.6.7, `firebase-admin` 14.5.1, `sharp` 0.35.5. Uji: Vitest
  (`npm test`, `npm run test:emulator`, `npm run test:all`, wajib lulus
  sebelum centang) dan Playwright (`npm run test:e2e`).
- `ml`: Python 3.12.10 di venv `ml/.venv` (tidak dilacak); fastapi 0.165.0,
  uvicorn 0.54.0, pydantic 2.14.4; pytest 9.2.0 dan httpx 0.28.1 di
  `requirements-dev.txt`; semua dipin `==`. Perintah yang terbukti jalan, dari
  folder `ml`: `py -3.12 -m venv .venv`,
  `.venv\Scripts\python -m pip install -r requirements-dev.txt`, `pip check`,
  `.venv\Scripts\python -m pytest`, `.venv\Scripts\python -m app.export_openapi`,
  dan `.venv\Scripts\python -m uvicorn app.main:app --reload` dengan
  `GEMINI_MODEL` terisi (port 8000). Image `python:3.12.16-slim-trixie`; CMD
  terbukti jalan di PC dengan `PORT` yang diberikan.
- Google Cloud: Firestore dan bucket foto privat di `asia-southeast2`; Cloud
  Run dan Cloud Build untuk deploy.

## Status spec

| Spec | Fase | Disetujui |
| --- | --- | --- |
| `project-foundation` | Implementasi. Task 1 sampai 54 dan 60 selesai, dari 60 task. | Requirements, design, tasks: ya, 17 November 2026, dengan perubahan 18 sampai 22 November 2026 yang ditetapkan pemilik repo (`docs/keputusan.md`, `design.md` "Design Decisions"). Rincian T1 sampai T57 diterima; T58 (ekspor OpenAPI) dan T59 (`ml/Dockerfile`) menunggu konfirmasi. Kontrak v0.5: ya. |
| Sebelas spec lain | Belum dibuat (`CLAUDE.md` bagian 3). | Belum |

## Langkah berikutnya

1. Task 55 (pemeriksaan statis lintas layanan), atas izin pemilik repo.
2. Hasil uji terakhir (22 November 2026, PC): `ml` pytest 88 test; `web`
   (task 49): `test:all` dan e2e lulus. Rincian di catatan uji.
3. Working tree tidak diubah selama test sebuah commit masih berjalan
   (`CLAUDE.md` bagian 2).

## Keputusan terbuka

Rincian di `docs/keputusan.md`.

- Terbuka: objek clustering; sumber dataset harga (hanya bila
  `price-prediction` dibuka).
- Menunggu konfirmasi pemilik repo: perintah `web` dan `ml`, asumsi task 4
  dan 5, T58 dan T59.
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
