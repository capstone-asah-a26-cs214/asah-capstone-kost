# Status proyek

Diperbarui 17 November 2026. Berkas ini dibaca di awal sesi dan diperbarui di
akhir setiap sesi kerja (`CLAUDE.md`, bagian "Cara bekerja").

## Ringkasan

Aplikasi katalog online kamar Kost Umik Susi, Surabaya. Repo ini repo pribadi
sebagai pembanding versi tim capstone Asah 2026 (A26-CS214). Stack-nya sengaja
menyimpang dari Project Plan; rinciannya ada di `docs/keputusan.md`, bagian
"Penyimpangan dari Project Plan".

## Stack

Baru tertulis di dokumen. Repo belum berisi kode.

- `web`: Next.js (App Router) dan TypeScript, dirender di server, tanpa Express.
- Tampilan: Tailwind CSS, mobile-first.
- Validasi: Zod.
- `ml`: Python 3.12, FastAPI, scikit-learn, pandas.
- Database: Firestore di `asia-southeast2`.
- Foto: Cloud Storage, bucket privat, lewat modul adaptor. Olah gambar dengan
  `sharp`, dipasang di dalam build container.
- Login pengelola: Firebase Authentication, lalu cookie sesi httpOnly.
- Model generatif: Gemini di Vertex AI, hanya dipanggil dari `ml`.
- Hosting: Cloud Run di `asia-southeast2`, dua layanan: `kost-web` publik dan
  `kost-ml` privat. Image dibangun Cloud Build.
- Uji: Vitest, Playwright, pytest.
- Lokal: Firebase Emulator Suite. Docker tidak dipasang.

## Status spec

| Spec | Fase | Disetujui |
| --- | --- | --- |
| `project-foundation` | `requirements.md` (22 requirement, 262 kriteria), `design.md`, dan `tasks.md` (59 task) sudah ditulis. Belum ada task yang dikerjakan. | Requirements, design, dan tasks: ya, 17 November 2026. |
| Sebelas spec lain | Belum dibuat. Daftarnya di `CLAUDE.md`, bagian "Daftar spec dan pemilik". | Belum |

## Pekerjaan terakhir dan langkah berikutnya

Sesi 17 November 2026, dua bagian:

1. Pemilik repo memindahkan uji nyata pratinjau WhatsApp menjadi task pertama
   setelah kerangka (irisan tipis). `requirements.md`, `design.md`, dan
   `docs/keputusan.md` diselaraskan, lalu `tasks.md` ditulis: 59 task, uji
   nyata di task 23.
2. Pemilik repo menyetujui ketiga berkas spec dan memberi keputusan baru:
   prasyarat Q1 sampai Q6 dijalankan sendiri; `sharp` dengan syarat dipasang
   di build container; harga kamar contoh Rp750.000 (data simulasi); Python
   3.12; Docker lokal tidak dipasang; `CLAUDE.md` bagian 3 diselaraskan.
   Keputusan itu diterapkan di ketiga berkas spec dan di `docs/keputusan.md`.
   `docs/setup-gcp.md` ditulis: perintah untuk P1 sampai P5 dan Q1 sampai Q6.
   Perintahnya belum pernah dijalankan.

Belum ada test yang dijalankan, karena repo belum berisi kode. Setiap kriteria
di `requirements.md` punya task atau tercantum di daftar "tidak dikerjakan
spec ini" (diperiksa dengan mencocokkan nomor kriteria kedua berkas).

Berikutnya, berurutan:

1. Task 1: `docs/api-contract.md` (masih v0.4) disesuaikan dengan keputusan 4,
   7, 8, 9, dan 10. Belum dimulai; menunggu diminta.
2. Task 2 sampai 22 (kerangka), satu task per giliran. Task 8 butuh Java dan
   firebase CLI.
3. Pemilik repo menjalankan `docs/setup-gcp.md`. Bisa dikerjakan kapan saja
   sebelum task 23.
4. Task 23 (uji nyata). Tidak dimulai sebelum pemilik repo mengonfirmasi P1
   sampai P5 dan Q1 sampai Q6 siap dan menyetujui deploy.

## Keputusan yang masih terbuka

Semua merujuk `docs/keputusan.md`.

- Terbuka (bagian "Fitur, data, dan model"): objek clustering; sumber dataset
  harga, yang hanya diperlukan bila `price-prediction` dibuka.
- Asumsi yang menunggu konfirmasi pemilik repo: rincian T1 sampai T16 tanpa
  T12 (`design.md`, bagian "Design Decisions", subbagian "Rincian turunan"),
  nilai bawaan batas waktu (keputusan 12), perintah `web` dan `ml`, dan
  rincian yang diturunkan dari "Docker lokal tidak dipasang" (`tasks.md`,
  bagian "Yang saya putuskan saat menyusun task").
- Asumsi yang menunggu konfirmasi anggota tim: cara klasifikasi pertanyaan,
  pemisahan endpoint, letak logika cleaning, letak template prompt.
- Hal yang belum terverifikasi di dokumentasi: `design.md`, bagian "Risks and
  Open Verification"; dan butir bertanda [belum terverifikasi] di
  `docs/setup-gcp.md`.

## Belum siap

Diperiksa di laptop ini pada 17 November 2026.

- Node.js v24.16.0 dan npm 11.13.0 terpasang.
- Python: yang terpasang 3.8.0 (32-bit) dan 3.11.5 (64-bit, Anaconda).
  Python 3.12, versi yang ditetapkan untuk `ml`, belum terpasang. Perintah
  `python` gagal dijalankan.
- gcloud CLI dan firebase CLI belum terpasang. Cara memasangnya ada di
  `docs/setup-gcp.md`, langkah 0.
- Java belum terpasang. Emulator butuh Java (`design.md`, bagian
  "Pengembangan lokal").
- Docker tidak terpasang dan tidak akan dipasang (keputusan pemilik repo).
- Login gcloud dan Firebase belum ada.
- Proyek Google Cloud, billing, budget alert, dan Firestore belum bisa
  diperiksa dari laptop ini, karena gcloud belum terpasang. Repo tidak memuat
  ID proyek.
- Remote GitHub `origin` sudah ada, dan `main` melacak `origin/main`. Catatan
  sebelumnya di berkas ini, bahwa remote belum dibuat, sudah tidak berlaku.

## Catatan perangkat

Menurut pemilik repo (17 November 2026): folder ini disalin dari PC pada
16 November 2026; salinan di PC dibekukan dan akan diganti dengan clone dari
GitHub. Yang bisa diperiksa di laptop ini hanya waktu folder dibuat, yaitu
16 November 2026 pukul 19.02.
