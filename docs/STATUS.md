# Status proyek

Diperbarui 18 November 2026 (setelah task 11). Berkas ini dibaca di awal sesi dan diperbarui di
akhir setiap sesi kerja (`CLAUDE.md`, bagian "Cara bekerja").

## Ringkasan

Aplikasi katalog online kamar Kost Umik Susi, Surabaya. Repo ini repo pribadi
sebagai pembanding versi tim capstone Asah 2026 (A26-CS214). Stack-nya sengaja
menyimpang dari Project Plan; rinciannya ada di `docs/keputusan.md`, bagian
"Penyimpangan dari Project Plan".

## Stack

Yang sudah ada di repo: kerangka `web`, Vitest, aturan lint batas impor, modul
`config`, pemeriksaan saat mulai, `GET /health`, konfigurasi emulator,
security rules tolak-semua, modul `firebase` (Admin SDK), skema Zod kamar, batas
waktu panggilan Firestore, dan fungsi buat kamar di repository. Sisanya baru
tertulis di dokumen.

- `web`: Next.js (App Router) dan TypeScript, dirender di server, tanpa Express.
  Terpasang: Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3.
  `next.config.ts`: output standalone, `cacheComponents: true`,
  `partialPrefetching: true`.
- Tampilan: Tailwind CSS, mobile-first. Terpasang: 4.3.5.
- Validasi: Zod 4.6.7 (task 10).
- Admin SDK: `firebase-admin` 14.5.1, hanya diimpor `web/lib/server/firebase.ts` (task 9).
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
| `project-foundation` | Implementasi. Task 1 sampai 11 selesai dan dicentang, dari 59 task. | Requirements, design, dan tasks: ya, 17 November 2026; perubahan batas waktu Firestore dan simpan kamar yang aman diulang ditetapkan pemilik repo 18 November 2026. Kontrak v0.5: ya, 17 November 2026. |
| Sebelas spec lain | Belum dibuat. Daftarnya di `CLAUDE.md`, bagian "Daftar spec dan pemilik". | Belum |

## Pekerjaan terakhir dan langkah berikutnya

Sesi 18 November 2026: keputusan pemilik repo untuk 6.18, lalu task 11. Tiga
commit dan berkas ini:

1. `233d416` (dokumen dulu): `requirements.md` (6.1, 6.4, 6.5, 6.18 diubah;
   6.21 sampai 6.24 dan 7.12 baru; bagian "Perubahan 18 November 2026"),
   `design.md` (modul `firestore-call`, field `createRequestId`, T20, catatan
   risiko bahwa panggilan yang dihentikan bisa tetap diproses pustaka di latar
   belakang), `docs/keputusan.md`, dan deskripsi task 11, 12, 13, dan 21.
2. `1664dd8`, **task 11**:
   - `web/lib/server/firestore-call.ts`: baca 10 detik, tulis 15 detik
     **[turunan]** T20, disetel ulang setelah pengukuran di Cloud Run;
     pengaturan percobaan ulang pustaka tidak diubah.
   - `createRoom` memakai `requestId` UUID versi 4 yang disimpan sebagai
     `createRequestId`; simpan ulang dengan ID sama dijawab berhasil.
   - `npm run test:all` lulus: unit 227 test, emulator 129 test.
     `firestoreRead` dan `createRoom` ke port tertutup gagal
     `SERVICE_UNAVAILABLE` setelah 10,0 dan 15,0 detik.
   - Dua percobaan tidak sah ikut dicatat, lalu diulang: satu jalan
     `test:all` saat laptop masuk standby (durasi terukur 7178 detik), dan
     satu percobaan negatif yang salah sintaks.
3. Berkas ini.

- **Peringatan Vite `configLoader: native` tidak diperbaiki.** Perbaikannya butuh
  dua pengaturan (`allowImportingTsExtensions` di `tsconfig.json` dan
  `"type": "module"` di `web/package.json`). Satu-satunya pengaturan tunggal,
  `VITE_CONFIG_NATIVE_IGNORE_WARNING`, hanya menyembunyikan peringatan.
  Rinciannya di catatan uji task 11.
- **Untuk spec `room-management`:** form tambah kamar wajib membuat satu UUID
  versi 4 saat dibuka dan mengirimnya sebagai `requestId` setiap kali disimpan
  (6.24).
- **Laptop masuk standby saat test panjang berjalan.** Test durasi di
  `rooms-unreachable.test.ts` gagal bila itu terjadi; jalankan ulang.

Sisa task sebelum task 23: 11 task (12 sampai 22).

Sesi 17 November 2026, bagian keenam (task 11 di bawah ini sudah diselesaikan
pada 18 November): diminta mengerjakan paling banyak empat
task berikutnya (9 sampai 12). Task 9 dan 10 selesai; task 11 tertahan; task
12 tidak dimulai. Tiga commit: task 9, task 10, dan berkas ini bersama
catatan task 11.

- **Task 9** (`a9c8dec`): `web/lib/server/firebase.ts` dengan Application
  Default Credentials; test emulator berjalan satu berkas per giliran,
  mengosongkan Firestore dan Authentication di antara test, dan berjalan tanpa
  kredensial Google (`METADATA_SERVER_DETECTION=none` di proses test).
  `npm run test:all` lulus: unit 117, emulator 108. Lint pertama gagal karena
  nama helper test mirip React Hook; sudah diperbaiki.
- **Task 10** (`971e5fe`): `web/lib/schemas/room.ts` dan
  `web/lib/schemas/errors.ts`. 82 test skema lulus pada percobaan pertama;
  `npm run test:all` lulus: unit 199, emulator 108. Rincian baru **[turunan]**
  T19 di `design.md` (batas panjang, field tak dikenal ditolak, kolom `input`).
- **Task 11 tertahan, belum dicentang dan belum di-commit.** `createRoom` dan
  12 test emulatornya lulus, termasuk kode duplikat dan 10 permintaan
  bersamaan. Kriteria 6.18 gagal: saat Firestore tidak terjangkau, klien
  Firestore mencoba ulang `Commit` sampai 10 menit (bawaan
  `total_timeout_millis` 600000), dan `get` baru ditolak setelah 45 detik.
  Catatan 11-1 sampai 11-m3 di `docs/testing/project-foundation.md`. Empat
  berkas di pohon kerja laptop ini belum di-commit: `web/lib/server/errors.ts`,
  `web/lib/server/rooms.ts`, `web/tests/emulator/rooms-create.test.ts`, dan
  `web/tests/emulator/rooms-unreachable.test.ts`. Selama berkas itu ada,
  `npm run test:all` gagal di `rooms-unreachable.test.ts`.
- **Keputusan yang dibutuhkan untuk melanjutkan task 11:** batas waktu
  panggilan Firestore (berapa detik, dan caranya: mengubah pengaturan percobaan
  ulang klien Firestore, atau membungkus panggilan dengan batas waktu di
  repository). Hal yang perlu ditimbang: `create()` yang dihentikan karena
  batas waktu mungkin tetap tertulis belakangan, sehingga percobaan ulang oleh
  pengelola bisa mendapat `DUPLICATE_ROOM_CODE`. Setelah diputuskan,
  `requirements.md` dan `design.md` diperbarui dulu, baru kode.
- `npm audit --omit=dev`: 0 temuan setelah `firebase-admin` dan `zod`
  dipasang. 5 temuan `@grpc/grpc-js` tetap di dependensi pengembangan
  `firebase`.
- Peringatan Vite `configLoader: native` muncul di setiap jalan Vitest sejak
  task 8; tidak memengaruhi hasil, belum diubah.

Sesi sebelumnya, bagian kelima: task 8. Java 21.0.13 dan firebase CLI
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

1. Task 12 (ubah data kamar dan verifikasi). Transaksinya dibungkus
   `firestoreWrite`.
2. Task 13 (fungsi baca publik), termasuk test bahwa `createRequestId` tidak
   ikut bentuk publik (7.12). Task 14 sampai 22 menyusul.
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
