# Status proyek

Diperbarui 24 November 2026. Dibaca di awal sesi; tiap sesi hanya memperbarui
bagian yang berubah (`CLAUDE.md` bagian 2). Riwayat per sesi dan lingkungan
kerja ada di `docs/testing/project-foundation.md`.

## Ringkasan

Katalog online kamar Kost Umik Susi, Surabaya. Repo pribadi sebagai pembanding
versi tim capstone Asah 2026 (A26-CS214). Stack-nya sengaja menyimpang dari
Project Plan (`docs/keputusan.md`, "Penyimpangan dari Project Plan").

`project-foundation` selesai (62 task; uji nyata task 23 lulus, `kost-web`
masih di Cloud Run). `admin-auth` selesai (masuk, lupa kata sandi, keluar,
tampilan baru). `room-management` selesai (17 task, termasuk tampilan panel
dan penyesuaian setelah tinjauan). `public-catalog` selesai (15 task):
katalog `/`, halaman detail `/kamar/{code}` dengan bilah WhatsApp, kartu
bagikan dan QR Code, peta OpenStreetMap opsional, dan test alur utama
`project-foundation` 21.8. Arahan tampilan di `docs/tampilan.md`. Cara
menjalankan semuanya di `README.md`.

## Stack

- `web` (Node.js >= 24.12.0; image 24.16.0): Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3, Tailwind CSS 4.3.5,
  Zod 4.6.7, `firebase-admin` 14.5.1, `firebase` 13.4.0 (hanya halaman masuk),
  `sharp` 0.35.5, `qrcode-generator` 2.0.4; huruf lewat `next/font`. Uji: Vitest (`npm run test:all`, wajib lulus sebelum
  centang) dan Playwright (`npm run test:e2e`).
- `ml`: Python 3.12.10 di venv `ml/.venv` (tidak dilacak); fastapi 0.165.0,
  uvicorn 0.54.0, pydantic 2.14.4; pytest 9.2.0 dan httpx 0.28.1; semua
  dipin `==`. Image `python:3.12.16-slim-trixie`. Perintah di `README.md`.
- Google Cloud: Firestore dan bucket foto privat di `asia-southeast2`; Cloud
  Run dan Cloud Build untuk deploy.

## Status spec

| Spec | Fase | Disetujui |
| --- | --- | --- |
| `project-foundation` | Implementasi semua 62 task selesai, dengan kriteria yang menunggu spec lain. Dari 279 kriteria: 235 lulus, 13 lulus sebagian, 12 belum diuji (kriteria [nyata] yang menunggu spec 11 dan 12), 19 dikerjakan spec lain (kriteria [layar]). Rincian di `docs/testing/project-foundation-bukti.md`. | Requirements, design, tasks: ya, 17 November 2026, dengan perubahan 18 sampai 22 November 2026 yang ditetapkan pemilik repo (`docs/keputusan.md`, `design.md` "Design Decisions"). Rincian T1 sampai T66 diterima. Kontrak v0.5: ya. |
| `admin-auth` | Implementasi 10 dari 10 task selesai (23 November 2026; task 10 tampilan). Kriteria: lulus kecuali R2.7, R2.9, R3.4, R6.3 (lulus sebagian) dan R3.8, R5.4 ([nyata], `gcp-deployment`). Rincian di `docs/testing/admin-auth.md`. | Requirements, design, tasks: ya, 22 November 2026; A10, K11, A11 dan perubahan A2 (temuan task 5) diterima |
| `room-management` | Implementasi 17 dari 17 task selesai (24 November 2026; task 16 tampilan, task 17 penyesuaian setelah tinjauan tangkapan layar: R1.2, R1.3, R1.11 diubah, R3.8 dan R7.11 baru, lalu R1.2 tanpa label "Terverifikasi"; rincian [turunan] task 17 diterima). Label simulasi baris menjadi "Simulasi" (`public-catalog` task 9a). Bukti per kriteria di `docs/testing/room-management.md`, bagian "Task 15": R5.3, R5.4, dan R10.4 lulus lewat alur utama (`public-catalog` task 13); bagian katalog R3.5, R6.2, R8.6 dan R3.4 lulus sebagian; R11.7 **[nyata]** di `gcp-deployment`. | Requirements dan design: ya, 22 November 2026, dengan jawaban pemilik repo (11.9 baru: AC di `hasAc`). Tasks: ya, 22 November 2026. K12: rencana kerja 23 November 2026. K13 sampai K15: ya, 23 November 2026 |
| `public-catalog` | Implementasi 15 dari 15 task selesai (1–4 dan 4a, 23 November 2026; 5–13 dan 9a, 24 November 2026). Kriteria: lulus kecuali R3.5 (lulus sebagian: browser tanpa JavaScript, batas yang diterima, design "Risks") dan R3.8, R4.8, R5.7 (**[nyata]**). C17–C22 diterima (C17, C19 dengan perubahan, task 9a; C22 kartu bagikan detail, 24 November 2026). Rincian di `docs/testing/public-catalog.md`. | Requirements dan design: ya, 22 November 2026, dengan jawaban pemilik repo; `qrcode-generator` 2.0.4 disetujui dan dipasang. Tasks: ya, 22 November 2026. Arahan tampilan (R1.12, R3.10, R4.9, R7.7–R7.11, task 4a, C11–C16): ya, 23 November 2026 |
| `room-dashboard` | Requirements ditulis (24 November 2026): ringkasan di `/pengelola` dengan kotak jumlah yang sama dengan `/pengelola/kamar` (K16), total kamar aktif, draf dan tidak aktif terpisah, waktu pembaruan, rekonsiliasi dengan daftar dan katalog; empat pertanyaan di akhir berkas. Design dan tasks belum. | Requirements: menunggu |
| `popular-rooms` | Requirements ditulis (24 November 2026): bagian "Paling banyak ditanyakan" di katalog (tempat C1) dari `getMostAskedRooms` tanpa mengubah aturan hitung; sumber dan periode selalu tampil, kosong, gagal; empat pertanyaan di akhir berkas. Design dan tasks belum. | Requirements: menunggu |
| Enam spec lain | Belum dibuat (`CLAUDE.md` bagian 3). | Belum |

## Langkah berikutnya

1. Persetujuan requirements `room-dashboard` dan `popular-rooms` beserta
   jawaban pertanyaannya, lalu fase design. Tangkapan layar
   di `F:\tangkapan-tampilan\`. Deploy pratinjau berhenti sesudah langkah 6
   dan 8a.1 (`docs/testing/deploy-pratinjau.md`). Tanpa perintah ke proyek
   sungguhan (`CLAUDE.md` bagian 12).
2. Uji terakhir (24 November 2026, Node.js 24.16.0, `public-catalog` task 13):
   `test:all` (unit 1052, emulator 636), `test:e2e` 186; pytest 130 (task 62).
   Build Cloud Build dengan `next/font` belum diuji (`gcp-deployment`).

## Keputusan terbuka

Rincian di `docs/keputusan.md`.

- Terbuka: objek clustering; sumber dataset harga (hanya bila
  `price-prediction` dibuka).
- Menunggu konfirmasi pemilik repo: perintah `web` dan `ml`, asumsi task 4
  dan 5; pertanyaan requirements `room-dashboard` dan `popular-rooms`.
- Batas yang diterima: tanpa JavaScript, halaman publik hanya menampilkan
  status memuat; metadata pratinjau tetap di HTML awal.
- Menunggu UMKM: isi daftar fasilitas baku (lewat Bondan), teks kedua
  template WhatsApp, dan kamar terisi tetap tampil.
- PC: gcloud masuk dengan akun pemilik, ADC `authorized_user` ada, dan
  `GOOGLE_APPLICATION_CREDENTIALS` kosong. Test tidak membacanya (task 61).
  Folder uji `F:\readme-uji-58` dan `F:\readme-uji-58-2` diserahkan ke pemilik.
- Dibawa ke spec lain: akhir `docs/testing/project-foundation-bukti.md`
  (untuk `gcp-deployment` antara lain berkas kunci, `WHATSAPP_NUMBER`
  berawalan 62, template email, migrasi fasilitas CONTOH-01).
- Crash 0xC0000409 (worker task 42; `create-admin` saat keluar, deploy
  pratinjau) diamati di setiap run di Node.js 24.16.0; belum muncul (tabel di
  catatan uji `project-foundation`). Lainnya: catatan uji, "Lingkungan kerja".
- Menunggu anggota tim: cara klasifikasi pertanyaan, pemisahan endpoint, letak
  logika cleaning, letak template prompt.
- Belum terverifikasi: `design.md` "Risks and Open Verification",
  `docs/setup-gcp.md`, sesi pengelola di proyek sungguhan (8.14, 8.15).

## Belum siap

- Docker tidak dipasang (keputusan pemilik repo); image dibangun Cloud Build.
- PC siap untuk test `web` dan `ml`. Laptop belum: 8 GB, Python 3.12 belum
  ada, masih di branch lama. Rincian di catatan uji, "Lingkungan kerja".
