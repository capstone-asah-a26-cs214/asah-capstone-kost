# Status proyek

Diperbarui 17 November 2026 (setelah task 8). Berkas ini dibaca di awal sesi dan diperbarui di
akhir setiap sesi kerja (`CLAUDE.md`, bagian "Cara bekerja").

## Ringkasan

Aplikasi katalog online kamar Kost Umik Susi, Surabaya. Repo ini repo pribadi
sebagai pembanding versi tim capstone Asah 2026 (A26-CS214). Stack-nya sengaja
menyimpang dari Project Plan; rinciannya ada di `docs/keputusan.md`, bagian
"Penyimpangan dari Project Plan".

## Stack

Yang sudah ada di repo: kerangka `web`, Vitest, aturan lint batas impor, modul
`config`, pemeriksaan saat mulai, `GET /health`, konfigurasi emulator, dan
security rules tolak-semua. Sisanya baru tertulis di dokumen.

- `web`: Next.js (App Router) dan TypeScript, dirender di server, tanpa Express.
  Terpasang: Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3.
  `next.config.ts`: output standalone, `cacheComponents: true`,
  `partialPrefetching: true`.
- Tampilan: Tailwind CSS, mobile-first. Terpasang: 4.3.5.
- Validasi: Zod. Belum dipasang (task 10).
- `ml`: Python 3.12, FastAPI, scikit-learn, pandas. Belum ada kode.
- Database: Firestore di `asia-southeast2`.
- Foto: Cloud Storage, bucket privat, lewat modul adaptor. Olah gambar dengan
  `sharp`, dipasang di dalam build container.
- Login pengelola: Firebase Authentication, lalu cookie sesi httpOnly.
- Model generatif: Gemini di Vertex AI, hanya dipanggil dari `ml`.
- Hosting: Cloud Run di `asia-southeast2`, dua layanan: `kost-web` publik dan
  `kost-ml` privat. Image dibangun Cloud Build.
- Uji: Vitest (terpasang, 5.1.0), Playwright, pytest. Uji rules:
  `@firebase/rules-unit-testing` 6.0.0 dan `firebase` 13.4.0 (dependensi
  pengembangan).
- Perintah test `web` (keputusan pemilik repo, 17 November 2026): `npm test`
  hanya test unit; `npm run test:emulator` menjalankan `web/tests/emulator`
  lewat `firebase emulators:exec`; `npm run test:all` menjalankan keduanya.
  **Task baru boleh dicentang setelah `npm run test:all` lulus.**
- Lint: ESLint 9.39.5 dengan `eslint-config-next`, diterima sementara
  (`docs/keputusan.md`).
- Lokal: Firebase Emulator Suite, project `demo-kost-umik-susi` **[turunan]**.
  Docker tidak dipasang.

## Status spec

| Spec | Fase | Disetujui |
| --- | --- | --- |
| `project-foundation` | Implementasi. Task 1 sampai 8 selesai dan dicentang, dari 59 task. | Requirements, design, dan tasks: ya, 17 November 2026. Kontrak v0.5: ya, 17 November 2026. |
| Sebelas spec lain | Belum dibuat. Daftarnya di `CLAUDE.md`, bagian "Daftar spec dan pemilik". | Belum |

## Pekerjaan terakhir dan langkah berikutnya

Sesi 17 November 2026, bagian kelima: task 8. Java 21.0.13 dan firebase CLI
15.36.0 kini terpasang dan berjalan. Dua commit: task 8 dan berkas ini.

- `firebase.json`, `.firebaserc`, `firestore.rules`, dan `storage.rules` di
  akar repo. Log emulator diabaikan git.
- Test emulator dipisah sesuai keputusan pemilik repo; aturan centang setelah
  `npm run test:all` dicatat di `CLAUDE.md` bagian 2, `docs/keputusan.md`,
  `requirements.md` 21.3, `design.md`, dan `tasks.md`. Daftar perintah di
  `CLAUDE.md` bagian 4 ikut diperbarui.
- Hasil (catatan 8-1 sampai 8-c di `docs/testing/project-foundation.md`):
  `firebase emulators:start` menjalankan ketiga emulator; `npm run test:all`
  kode keluar 0 (unit 7 berkas, 114 test; emulator 1 berkas, 98 test); lint
  dan build kode keluar 0. Rules yang sengaja dibuat longgar membuat test
  gagal; konfigurasi emulator tanpa emulator gagal dengan pesan jelas; test
  unit yang gagal menghentikan `test:all` sebelum emulator dinyalakan.
- Dua percobaan gagal ikut dicatat: percobaan rules longgar pertama tidak sah
  karena PowerShell menulis BOM, dan build pertama gagal di pemeriksaan jenis
  test (sudah diperbaiki lewat `web/vitest.shared.ts`).

Sesi sebelumnya, bagian keempat. Pekerjaannya terputus satu kali karena
batas pemakaian, lalu dilanjutkan. Tujuh commit:

1. Kontrak v0.5 disetujui pemilik repo; task 1 dicentang. Keputusan ESLint
   9.39.5 (dan TypeScript 6.0.3) dicatat di `docs/keputusan.md` dengan
   alasannya, ditandai untuk ditinjau saat konfigurasi lint Next.js mendukung
   ESLint 10.
2. `partialPrefetching: true`. Peringatannya tidak muncul lagi di build dan
   dev.
3. Task 4: aturan lint batas impor dan test susunan folder.
4. Task 5: modul `config` dan `web/.env.example`.
5. Task 6: pemeriksaan konfigurasi saat server mulai.
6. Task 7: `GET /health`.
7. Berkas ini.

Di luar repo: telemetri Next.js dimatikan permanen di laptop ini dengan
`npx next telemetry disable`.

Hasil uji pada akhir bagian keempat (sebelum task 8), semuanya dijalankan di
laptop ini dan dicatat di `docs/testing/project-foundation.md`:

- `npm test`: 6 berkas test, 102 test lulus, kode keluar 0.
- `npm run lint`: kode keluar 0.
- `npm run build`: kode keluar 0, tanpa environment variable dan tanpa
  peringatan.
- Lint gagal dan menyebut berkasnya pada contoh pelanggaran Admin SDK (1.5).
- Build gagal saat modul `server-only` diimpor komponen klien (1.4).
- Server standalone: berhenti dengan kode keluar 1 untuk variabel wajib
  kosong dan untuk tiap variabel emulator dengan `K_SERVICE` tiruan; mulai
  dalam tiga keadaan sah lainnya. Saat berhenti, tidak ada permintaan yang
  mendapat jawaban HTTP (diukur tiga kali).
- `GET /health` di server standalone tanpa emulator: 200, body datar sesuai
  kontrak, `time` berubah tiap permintaan. `GET /healthz`: 404.
- Percobaan yang gagal juga dicatat: dua test yang keliru di task 5 (sudah
  diperbaiki), peringatan Edge Runtime di versi pertama `instrumentation.ts`
  (sudah diperbaiki), dan dua skrip pemeriksa yang tidak menghasilkan data.

Berikutnya, berurutan:

1. Task 9 (modul `firebase` dan penyiapan test terhadap emulator). Konfigurasi
   dasar emulator untuk Vitest sudah ada dari task 8.
2. Task 10 (skema Zod kamar) tidak butuh emulator, jadi bisa dikerjakan lebih
   dulu bila diminta.
3. Temuan `npm audit` dari `@grpc/grpc-js` (dependensi pengembangan
   `firebase` 13.4.0) belum ditangani; dibahas lagi saat `firebase` menjadi
   dependensi halaman masuk.
4. Pemilik repo menjalankan `docs/setup-gcp.md`. Bisa dikerjakan kapan saja
   sebelum task 23.
5. Task 23 (uji nyata). Tidak dimulai sebelum pemilik repo mengonfirmasi P1
   sampai P5 dan Q1 sampai Q6 siap dan menyetujui deploy.

## Hal yang perlu diketahui dari task 4 sampai 7

- **`npm run dev` sekarang butuh `web/.env.local`.** Tanpa variabel wajib,
  server dev berhenti dengan kode keluar 1. Contoh isi dengan nilai palsu ada
  di catatan uji task 6. Berkas itu diabaikan git dan tidak dibuat di repo.
- **Asumsi: komponen form masuk** adalah berkas bernama `login-form.tsx` di
  bawah `web/components`. Aturan lint 1.8 memakai nama itu. Spec `admin-auth`
  bisa mengubahnya.
- **Turunan:** variabel opsional yang terisi tetapi salah bentuk
  (`ML_TIMEOUT_SECONDS`, `KOST_MAP_LAT`, `KOST_MAP_LNG`, `ML_BASE_URL`, serta
  `PUBLIC_BASE_URL` yang bukan URL) ditolak saat mulai. `version` di
  `GET /health` diambil dari `web/package.json`.
- **Pemeriksaan saat mulai ada di `web/lib/server/startup-check.ts`**, bukan
  langsung di `instrumentation.ts`, supaya Turbopack tidak memperingatkan
  pemakaian `process.exit` di runtime Edge.
- **Server sempat menerima sambungan sebelum berhenti.** Server standalone
  mencetak "Ready" dan membuka port, lalu `register()` gagal dan proses
  berhenti. Sambungan yang masuk di jeda itu diputus tanpa jawaban.
- **`Content-Type` `GET /health`** dipasang eksplisit
  `application/json; charset=utf-8`, karena `Response.json()` tidak
  menyertakan `charset` sedangkan kontrak 1.2 menuntutnya.
- **Batas aturan lint:** nama modul yang dihitung saat berjalan tidak
  tertangkap.
- **`web/AGENTS.md`** sudah dibaca; tidak ada yang bertentangan dengan
  `CLAUDE.md`. Isinya menyuruh membaca dokumentasi di
  `web/node_modules/next/dist/docs/`, dan itu yang dipakai di task 6 dan 7.

## Keputusan yang masih terbuka

Semua merujuk `docs/keputusan.md`.

- Terbuka (bagian "Fitur, data, dan model"): objek clustering; sumber dataset
  harga, yang hanya diperlukan bila `price-prediction` dibuka.
- Ditinjau ulang nanti: ESLint 10 saat konfigurasi lint Next.js mendukungnya.
- Asumsi yang menunggu konfirmasi pemilik repo: rincian T1 sampai T16 tanpa
  T12 (`design.md`, bagian "Design Decisions", subbagian "Rincian turunan"),
  nilai bawaan batas waktu (keputusan 12), perintah `web` dan `ml`, rincian
  yang diturunkan dari "Docker lokal tidak dipasang" (`tasks.md`, bagian "Yang
  saya putuskan saat menyusun task"), dan asumsi baru dari task 4 dan 5 di
  bagian sebelumnya.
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
- gcloud CLI belum terpasang. Cara memasangnya ada di `docs/setup-gcp.md`,
  langkah 0.
- Sudah terpasang (diperiksa 17 November 2026, bagian kelima): OpenJDK
  21.0.13 (Temurin) dan firebase CLI 15.36.0 (global). Jar emulator dan UI
  sudah diunduh ke cache firebase CLI.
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
