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
- `ml`: Python, FastAPI, scikit-learn, pandas.
- Database: Firestore.
- Foto: Cloud Storage, bucket privat, lewat modul adaptor.
- Login pengelola: Firebase Authentication, lalu cookie sesi httpOnly.
- Model generatif: Gemini di Vertex AI, hanya dipanggil dari `ml`.
- Hosting: Cloud Run, dua layanan: `kost-web` publik dan `kost-ml` privat.
- Uji: Vitest, Playwright, pytest.
- Lokal: Firebase Emulator Suite.

## Status spec

| Spec | Fase | Disetujui |
| --- | --- | --- |
| `project-foundation` | `requirements.md` (22 requirement, 258 kriteria) dan `design.md` sudah ditulis. `tasks.md` belum ada. | Design: ya, 16 November 2026. Requirements: belum dinyatakan. |
| Sebelas spec lain | Belum dibuat. Daftarnya di `CLAUDE.md`, bagian "Daftar spec dan pemilik". | Belum |

## Pekerjaan terakhir dan langkah berikutnya

Terakhir selesai: commit `cb384db` (16 November 2026) menulis ulang
requirements `project-foundation` dan menerapkan 15 keputusan pemilik repo ke
`design.md` dan `docs/keputusan.md`. Pada 17 November 2026 berkas ini dibuat
dan aturan sesi ditambahkan ke `CLAUDE.md`. Belum ada test yang dijalankan.

Berikutnya, berurutan:

1. Pemilik repo menyetujui atau mengoreksi requirements `project-foundation`.
2. `docs/api-contract.md` (masih v0.4) disesuaikan dengan keputusan 4, 7, 8,
   9, dan 10. Daftarnya di `requirements.md`, bagian "Kontrak yang belum
   disesuaikan". Perlu diminta pemilik repo.
3. `tasks.md` ditulis, lalu menunggu persetujuan.

## Keputusan yang masih terbuka

Semua merujuk `docs/keputusan.md`.

- Terbuka (bagian "Fitur, data, dan model"): objek clustering; sumber dataset
  harga, yang hanya diperlukan bila `price-prediction` dibuka.
- Asumsi yang menunggu konfirmasi pemilik repo: rincian T1 sampai T16
  (`design.md`, bagian "Design Decisions", subbagian "Rincian turunan"),
  nilai bawaan batas waktu (keputusan 12), dan perintah `web` dan `ml`.
- Asumsi yang menunggu konfirmasi anggota tim: cara klasifikasi pertanyaan,
  pemisahan endpoint, letak logika cleaning, letak template prompt.
- Hal yang belum terverifikasi di dokumentasi: `design.md`, bagian "Risks and
  Open Verification".

## Belum siap

Diperiksa di laptop ini pada 17 November 2026.

- Node.js v24.16.0 dan npm 11.13.0 terpasang.
- Python: `py` menjalankan 3.8.0 (32-bit). Python 3.11.5 (64-bit, Anaconda)
  ada lewat `py -3.11`. Perintah `python` gagal dijalankan. Versi Python
  untuk `ml` belum ditetapkan di design.
- gcloud CLI dan firebase CLI belum terpasang.
- Java dan Docker belum terpasang. Emulator butuh Java (`design.md`, bagian
  "Pengembangan lokal").
- Login gcloud dan Firebase belum ada: folder konfigurasi keduanya tidak
  ditemukan.
- Proyek Google Cloud, billing, dan budget alert belum bisa diperiksa dari
  laptop ini, karena gcloud belum terpasang. Repo tidak memuat ID proyek.
- Remote GitHub privat belum dibuat: `git remote -v` kosong, dan hanya ada
  branch `main` lokal.

## Catatan perangkat

Menurut pemilik repo (17 November 2026): folder ini disalin dari PC pada
16 November 2026; salinan di PC dibekukan dan akan diganti dengan clone dari
GitHub. Yang bisa diperiksa di laptop ini hanya waktu folder dibuat, yaitu
16 November 2026 pukul 19.02.
