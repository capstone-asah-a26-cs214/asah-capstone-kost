# Status proyek

Diperbarui 25 November 2026. Dibaca di awal sesi; tiap sesi hanya memperbarui
bagian yang berubah (`CLAUDE.md` bagian 2). Riwayat per sesi dan lingkungan
kerja ada di `docs/testing/project-foundation.md`.

## Ringkasan

Katalog online kamar Kost Umik Susi, Surabaya. Repo pribadi sebagai pembanding
versi tim capstone Asah 2026 (A26-CS214). Stack-nya sengaja menyimpang dari
Project Plan (`docs/keputusan.md`, "Penyimpangan dari Project Plan").

Selesai: spec 1 sampai 6 (`project-foundation` sampai `popular-rooms`;
`kost-web` uji nyata masih di Cloud Run). Arahan tampilan di
`docs/tampilan.md`; cara menjalankan di `README.md`.

## Stack

- `web` (Node.js >= 24.12.0; image 24.16.0): Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3, Tailwind CSS 4.3.5,
  Zod 4.6.7, `firebase-admin` 14.5.1, `firebase` 13.4.0 (hanya halaman masuk),
  `sharp` 0.35.5, `qrcode-generator` 2.0.4; huruf lewat `next/font`. Uji: Vitest (`npm run test:all`) dan Playwright (`npm run test:e2e`), keduanya wajib lulus sebelum centang untuk task `web`.
- `ml`: Python 3.12.10 di venv `ml/.venv` (tidak dilacak); fastapi 0.165.0,
  uvicorn 0.54.0, pydantic 2.14.4; pytest 9.2.0 dan httpx 0.28.1; semua
  dipin `==`. Image `python:3.12.16-slim-trixie`. Perintah di `README.md`.
- Google Cloud: Firestore dan bucket foto privat di `asia-southeast2`; Cloud
  Run dan Cloud Build untuk deploy.

## Status spec

| Spec | Fase | Disetujui |
| --- | --- | --- |
| `project-foundation` | Semua 62 task selesai. Dari 279 kriteria: 237 lulus, 11 lulus sebagian, 12 belum diuji ([nyata], menunggu spec 11 dan 12), 19 dikerjakan spec lain ([layar]). Rincian di `docs/testing/project-foundation-bukti.md`. | Requirements, design, tasks: ya, 17 November 2026, dengan perubahan 18–22 November 2026 (`docs/keputusan.md`, `design.md` "Design Decisions"). T1–T67 diterima. Kontrak v0.5: ya. |
| `admin-auth` | 10 dari 10 task selesai (23 November 2026). Lulus kecuali R2.7, R2.9, R3.4, R6.3 (sebagian) dan R3.8, R5.4 ([nyata]). Rincian di `docs/testing/admin-auth.md`. | Semua fase: ya, 22 November 2026; A10, A11, K11, dan perubahan A2 diterima |
| `room-management` | 17 dari 17 task selesai (24 November 2026; task 17: R1.2, R1.3, R1.11 diubah, R3.8 dan R7.11 baru). Bukti di `docs/testing/room-management.md`, bagian "Task 15"; R3.4, R3.5, R6.2, R8.6 lulus sebagian; R11.7 [nyata]. | Requirements, design, tasks: ya, 22 November 2026. K12–K15 dan rincian task 17: ya |
| `public-catalog` | 15 dari 15 task selesai (23–24 November 2026). Lulus kecuali R3.5 (sebagian: tanpa JavaScript, batas yang diterima) dan R3.8, R4.8, R5.7 ([nyata]). C17–C22 diterima. Rincian di `docs/testing/public-catalog.md`. | Requirements, design, tasks: ya, 22 November 2026; arahan tampilan dan C11–C16: ya, 23 November 2026 |
| `room-dashboard` | 7 dari 7 task selesai (24 November 2026). Semua 31 kriteria lulus; tidak ada [nyata]. Judul lama diganti di lima e2e dengan percobaan negatif N1–N3 dan N2b. `new Date()` terbukti sesuai design. Rincian di `docs/testing/room-dashboard.md`. | Requirements, design, tasks: ya, 24 November 2026; D1–D5 diterima |
| `popular-rooms` | 7 dari 7 task selesai (24 November 2026); perbaikan pemecahan tanggal 360 px dengan `U+00A0` selesai (25 November 2026). Semua 32 kriteria lulus, dengan data emulator saja (R3.3). Indikator "Kamar paling diminati" tidak diklaim. Rincian di `docs/testing/popular-rooms.md`. | Requirements, design, tasks: ya, 24 November 2026; P1–P6 diterima |
| `chatbot-question-dataset` | 7 dari 9 task selesai (25 November 2026). Task 8 (tinjauan pemilik repo) dan task 9 ditunda menunggu pemilik repo; `train.csv` dan `test.csv` tetap berstatus `preliminary_unreviewed` (`ready_for_spec_10: false`). Rincian di `docs/testing/chatbot-question-dataset.md`. | Requirements, design, tasks: ya, 25 November 2026 (Jawaban 1–6; Q1–Q10; aturan finalitas split) |
| `question-classification` | Draf requirements selesai (25 November 2026); menunggu persetujuan. | Belum |
| `model-service-chatbot` | Draf requirements selesai (25 November 2026); menunggu persetujuan. | Belum |
| Tiga spec lain | Belum dibuat (`room-data-analysis`, `clustering-comparison`, `gcp-deployment`). | Belum |

## Langkah berikutnya

1. Menunggu persetujuan pemilik repo atas requirements `question-classification` (spec 10) dan `model-service-chatbot` (spec 11), serta keputusan prasyarat spec 7 dan 9. Task 8 dan 9 spec 8 (`chatbot-question-dataset`) ditunda menunggu tinjauan pemilik repo (`train.csv`/`test.csv` tetap `preliminary_unreviewed`).
2. Deploy pratinjau berhenti sesudah langkah 6 dan 8a.1
   (`docs/testing/deploy-pratinjau.md`). Tanpa perintah ke proyek sungguhan
   (`CLAUDE.md` bagian 12).
3. Uji terakhir (25 November 2026, Node.js 24.16.0): `test:all` (unit 1100,
   emulator 640), `test:e2e` 213; `pytest` 150 (spec 8 task 7). Build Cloud Build
   dengan `next/font` belum diuji (`gcp-deployment`).

## Keputusan terbuka

Rincian di `docs/keputusan.md`.

- Terbuka: objek clustering; sumber dataset harga (hanya bila
  `price-prediction` dibuka).
- Menunggu konfirmasi pemilik repo: perintah `web` dan `ml`, asumsi
  `project-foundation` task 5 (dan akibat "Docker lokal tidak dipasang").
- Batas yang diterima: tanpa JavaScript, halaman publik hanya menampilkan
  status memuat; metadata pratinjau tetap di HTML awal.
- Menunggu UMKM: daftar fasilitas baku (lewat Bondan), teks kedua template
  WhatsApp, kamar terisi tetap tampil, dan rincian dashboard per rumah atau AC.
- PC: gcloud masuk dengan akun pemilik, ADC `authorized_user` ada,
  `GOOGLE_APPLICATION_CREDENTIALS` kosong; test tidak membacanya (task 61).
  Folder `F:\readme-uji-58` dan `F:\readme-uji-58-2` diserahkan ke pemilik.
- Dibawa ke spec lain: akhir `docs/testing/project-foundation-bukti.md`.
- Crash 0xC0000409 (worker task 42, `create-admin`, deploy pratinjau) dipantau
  di setiap run di Node.js 24.16.0 dan belum muncul; tabel di catatan uji.
- Menunggu anggota tim: klasifikasi pertanyaan, pemisahan endpoint, letak
  logika cleaning, letak template prompt.
- Belum terverifikasi: `design.md` "Risks and Open Verification",
  `docs/setup-gcp.md`, sesi pengelola di proyek sungguhan (8.14, 8.15).

## Belum siap

- Docker tidak dipasang (keputusan pemilik repo); image dibangun Cloud Build.
- PC siap untuk test `web` dan `ml`. Laptop belum: 8 GB, Python 3.12 belum
  ada, masih di branch lama. Rincian di catatan uji, "Lingkungan kerja".
