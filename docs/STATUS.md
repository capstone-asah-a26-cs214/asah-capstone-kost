# Status proyek

Diperbarui 17 November 2026. Berkas ini dibaca di awal sesi dan diperbarui di
akhir setiap sesi kerja (`CLAUDE.md`, bagian "Cara bekerja").

## Ringkasan

Aplikasi katalog online kamar Kost Umik Susi, Surabaya. Repo ini repo pribadi
sebagai pembanding versi tim capstone Asah 2026 (A26-CS214). Stack-nya sengaja
menyimpang dari Project Plan; rinciannya ada di `docs/keputusan.md`, bagian
"Penyimpangan dari Project Plan".

## Stack

Yang sudah ada di repo hanya kerangka `web` (task 2) dan Vitest (task 3).
Sisanya baru tertulis di dokumen.

- `web`: Next.js (App Router) dan TypeScript, dirender di server, tanpa Express.
  Terpasang: Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3.
- Tampilan: Tailwind CSS, mobile-first. Terpasang: 4.3.5.
- Validasi: Zod. Belum dipasang.
- `ml`: Python 3.12, FastAPI, scikit-learn, pandas. Belum ada kode.
- Database: Firestore di `asia-southeast2`.
- Foto: Cloud Storage, bucket privat, lewat modul adaptor. Olah gambar dengan
  `sharp`, dipasang di dalam build container.
- Login pengelola: Firebase Authentication, lalu cookie sesi httpOnly.
- Model generatif: Gemini di Vertex AI, hanya dipanggil dari `ml`.
- Hosting: Cloud Run di `asia-southeast2`, dua layanan: `kost-web` publik dan
  `kost-ml` privat. Image dibangun Cloud Build.
- Uji: Vitest (terpasang, 5.1.0), Playwright, pytest.
- Lint: ESLint 9.39.5 dengan `eslint-config-next`.
- Lokal: Firebase Emulator Suite. Docker tidak dipasang.

## Status spec

| Spec | Fase | Disetujui |
| --- | --- | --- |
| `project-foundation` | Implementasi. Dari 59 task: task 2 dan 3 selesai; task 1 sudah ditulis tetapi belum dicentang, karena buktinya tinjauan pemilik repo. | Requirements, design, dan tasks: ya, 17 November 2026. |
| Sebelas spec lain | Belum dibuat. Daftarnya di `CLAUDE.md`, bagian "Daftar spec dan pemilik". | Belum |

## Pekerjaan terakhir dan langkah berikutnya

Sesi 17 November 2026, bagian ketiga. Lima commit:

1. `CLAUDE.md` bagian 4 ditambah Python 3.12 dan `sharp` beserta syarat
   pemasangannya.
2. Task 1: `docs/api-contract.md` menjadi v0.5 dan memuat keputusan 4, 7, 8,
   9, dan 10. Catatan "kontrak belum disesuaikan" dihapus dari
   `requirements.md`, `design.md`, dan `docs/keputusan.md`. Tidak ada endpoint
   yang ditambah atau dihapus.
3. Task 2: kerangka `web`. Berkas ditulis tangan, bukan lewat
   `create-next-app`.
4. Task 3: Vitest, dengan alias yang mengalihkan `server-only` ke modul kosong.
5. Berkas ini.

Hasil uji, semuanya dijalankan di laptop ini dan dicatat di
`docs/testing/project-foundation.md`:

- `npm run build`: kode keluar 0, tanpa environment variable dan tanpa
  kredensial. Keluaran standalone terbentuk; tidak ada error symlink.
- `npm run lint`: kode keluar 0.
- `npm run dev`: mulai di port 3000; `GET /` menjawab 200.
- `npm test`: 2 test lulus, kode keluar 0. Dengan satu test yang sengaja
  dibuat gagal, kode keluar 1.
- `npm run test:e2e` belum bisa dijalankan: Playwright dipasang di task 20.
- `GET /health` menjawab 404: route-nya dibuat di task 7.

Kriteria yang dirujuk task 2 dan 3 (1.1, 1.2, 17.5, 21.2, 21.3) baru terpenuhi
sebagian. Sisanya dikerjakan task 4, 7, 18, 20, dan 50; rinciannya di catatan
uji.

Berikutnya, berurutan:

1. Pemilik repo meninjau `docs/api-contract.md` v0.5. Setelah itu task 1 bisa
   dicentang.
2. Task 4 (penjaga batas impor). Tidak butuh alat baru.
3. Task 5 sampai 7. Task 8 butuh Java dan firebase CLI, yang belum terpasang.
4. Pemilik repo menjalankan `docs/setup-gcp.md`. Bisa dikerjakan kapan saja
   sebelum task 23.
5. Task 23 (uji nyata). Tidak dimulai sebelum pemilik repo mengonfirmasi P1
   sampai P5 dan Q1 sampai Q6 siap dan menyetujui deploy.

## Keputusan yang masih terbuka

Semua merujuk `docs/keputusan.md`.

- Terbuka, baru: opsi `partialPrefetching` di `web/next.config.ts`. Belum
  dipasang; build dan dev menampilkan peringatan. Sebaiknya diputuskan sebelum
  halaman yang punya tautan dibuat (task 18).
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

## Hal yang perlu diketahui dari task 2 dan 3

- TypeScript 6.0.3 dan ESLint 9.39.5 dipilih npm, bukan versi terbaru (7.0.2
  dan 10.15.0), karena versi terbaru memunculkan peringatan peer dependency.
  npm menandai ESLint 9.39.5 "no longer supported".
- `web/AGENTS.md` ditulis `next dev` sendiri dan ikut di-commit, supaya tidak
  muncul terus sebagai perubahan. Isinya menunjuk dokumentasi Next.js di
  `web/node_modules/next/dist/docs/`.
- Halaman `/` masih halaman sementara berisi satu kalimat. Katalog sebenarnya
  milik spec `public-catalog`.
- Next.js mengumpulkan telemetri anonim secara bawaan. Build pertama di sesi
  ini berjalan sebelum telemetri dimatikan; perintah sesudahnya memakai
  `NEXT_TELEMETRY_DISABLED=1`. Untuk mematikannya seterusnya di laptop ini:
  `npx next telemetry disable` di folder `web`.
- Di dalam Vitest, penanda `server-only` tidak menjaga apa pun karena
  dialihkan ke modul kosong. Bukti bahwa build menolak modul server yang
  terimpor ke kode browser dijadwalkan di task 4.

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

## Catatan perangkat

Menurut pemilik repo (17 November 2026): folder ini disalin dari PC pada
16 November 2026; salinan di PC dibekukan dan akan diganti dengan clone dari
GitHub. Yang bisa diperiksa di laptop ini hanya waktu folder dibuat, yaitu
16 November 2026 pukul 19.02.
