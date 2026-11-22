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
uji dimulai ulang, rahasia, log, konstanta, `README.md`, berkas bukti),
ditambah task 61 (test tanpa kredensial Google) dan 62 (skrip menolak berkas
kunci). Uji nyata (task 23) lulus; `kost-web` masih di Cloud Run. Requirements
spec 2 sampai 4 disetujui; design-nya ditulis. Cara menjalankan semuanya ada
di `README.md`.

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
| `project-foundation` | Implementasi semua 62 task selesai, dengan kriteria yang menunggu spec lain. Dari 279 kriteria: 233 lulus, 14 lulus sebagian, 13 belum diuji (kriteria [nyata] yang menunggu spec 11 dan 12), 19 dikerjakan spec lain (kriteria [layar]). Rincian di `docs/testing/project-foundation-bukti.md`. | Requirements, design, tasks: ya, 17 November 2026, dengan perubahan 18 sampai 22 November 2026 yang ditetapkan pemilik repo (`docs/keputusan.md`, `design.md` "Design Decisions"). Rincian T1 sampai T66 diterima. Kontrak v0.5: ya. |
| `admin-auth` | Design ditulis (rincian A1 sampai A9, 3 pertanyaan). Tasks belum. | Requirements: ya, 22 November 2026, dengan jawaban pemilik repo. Design: menunggu persetujuan |
| `room-management` | Design ditulis (K1 sampai K10, 5 pertanyaan), termasuk perubahan bentuk dokumen fasilitas dan rencana migrasi. Tasks belum. | Requirements: ya, 22 November 2026, dengan jawaban pemilik repo (Requirement 11 baru). Design: menunggu persetujuan |
| `public-catalog` | Design ditulis (C1 sampai C10, 4 pertanyaan), termasuk test alur utama 21.8. Tasks belum. | Requirements: ya, 22 November 2026, dengan jawaban pemilik repo. Design: menunggu persetujuan |
| Delapan spec lain | Belum dibuat (`CLAUDE.md` bagian 3). | Belum |

## Langkah berikutnya

1. Menunggu pemilik repo: persetujuan design `admin-auth`,
   `room-management`, dan `public-catalog`, jawaban pertanyaan di akhir tiap
   design, dan persetujuan dependensi `qrcode-generator` 2.0.4 (belum
   dipasang); lalu fase tasks.
2. Hasil uji terakhir (22 November 2026, PC, Node.js 24.11.1, task 62):
   `test:all` (unit 674, emulator 500), `test:e2e` 43, pytest 130, lulus.
   Commit docs sesudahnya hanya menjalankan `npm test` (674).

## Keputusan terbuka

Rincian di `docs/keputusan.md`.

- Terbuka: objek clustering; sumber dataset harga (hanya bila
  `price-prediction` dibuka).
- Menunggu konfirmasi pemilik repo: perintah `web` dan `ml`, asumsi task 4
  dan 5, rincian A, K, dan C di design spec 2 sampai 4.
- Menunggu UMKM: isi daftar fasilitas baku (lewat Bondan), teks kedua
  template WhatsApp, dan kamar terisi tetap tampil.
- PC: gcloud masuk dengan akun pemilik, ADC `authorized_user` ada, dan
  `GOOGLE_APPLICATION_CREDENTIALS` kosong. Test tidak membacanya (task 61).
  Folder uji `F:\readme-uji-58` dan `F:\readme-uji-58-2` diserahkan ke pemilik.
- Dibawa ke spec lain: akhir `docs/testing/project-foundation-bukti.md`;
  untuk `gcp-deployment` antara lain pemeriksaan awal (berkas kunci, `gcloud
  config list`), `WHATSAPP_NUMBER`, template email atur ulang, dan migrasi
  fasilitas CONTOH-01 dengan persetujuan.
- Crash worker 0xC0000409 (task 42) tidak diselidiki; bila muncul lagi,
  laporkan. Peringatan lain: catatan uji, "Lingkungan kerja".
- Menunggu anggota tim: cara klasifikasi pertanyaan, pemisahan endpoint, letak
  logika cleaning, letak template prompt.
- Belum terverifikasi: `design.md` "Risks and Open Verification",
  `docs/setup-gcp.md`, dan sesi pengelola di proyek sungguhan (spec 12: 8.14,
  8.15, 10.9).

## Belum siap

- Docker tidak dipasang (keputusan pemilik repo); image dibangun Cloud Build.
- PC siap untuk test `web` dan `ml`. Laptop belum: 8 GB, Python 3.12 belum
  ada, masih di branch lama. Rincian di catatan uji, "Lingkungan kerja".
