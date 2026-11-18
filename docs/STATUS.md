# Status proyek

Diperbarui 18 November 2026 (setelah task 19). Berkas ini dibaca di awal sesi dan diperbarui di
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
waktu panggilan Firestore dan Cloud Storage, repository kamar (buat, ubah, baca
publik), modul `site`, adaptor `storage`, modul `photos`, route `/foto/...`,
halaman `/kamar/{code}` minimal dengan metadata pratinjau, halaman tidak
ditemukan dan error, gambar pratinjau cadangan, dan `robots.txt`. Sisanya baru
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
  `sharp` 0.35.5, dependensi langsung `web` sejak 18 November 2026; di image
  dipasang di dalam build container.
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
| `project-foundation` | Implementasi. Task 1 sampai 19 selesai dan dicentang, dari 59 task. | Requirements, design, dan tasks: ya, 17 November 2026; perubahan batas waktu Firestore dan simpan kamar yang aman diulang, serta batas waktu Cloud Storage (5.9), ditetapkan pemilik repo 18 November 2026. Kontrak v0.5: ya, 17 November 2026. |
| Sebelas spec lain | Belum dibuat. Daftarnya di `CLAUDE.md`, bagian "Daftar spec dan pemilik". | Belum |

## Pekerjaan terakhir dan langkah berikutnya

Sesi 18 November 2026, bagian keempat: keputusan pemilik repo setelah task 15, lalu task 16 sampai 19. Tidak ada perintah gcloud atau firebase ke proyek sungguhan; emulator hanya dengan `demo-kost-umik-susi`. Rincian di `docs/testing/project-foundation.md`.

| Commit | Isi | `npm run test:all` |
| --- | --- | --- |
| `545077d` | Keputusan: empat rincian [turunan] diterima, kriteria 5.9 (batas waktu Storage, T21), `sharp` dependensi langsung, dan dua butir `CLAUDE.md` bagian 2 (teks multi-baris lewat Edit/Write; balas dalam bahasa Indonesia). | Unit 235 (dokumen saja) |
| `609f1cc` | Batas waktu Storage: `withDeadline` bersama di `deadline.ts`; baca 10 detik, tulis 30 detik, `UPSTREAM_ERROR`. Di emulator: buka 10,0 detik, simpan dan hapus 30,0 detik, port tertutup 10,0 detik. | Lulus: unit 246, emulator 166 |
| `087b7f6` | `sharp` 0.35.5 sebagai dependensi langsung; satu salinan di `node_modules`. | Lulus: unit 246, emulator 166 |
| `3202a33` | Task 16: `processPhoto` (orientasi, EXIF dan GPS dibuang, tiga turunan, di memori). | Lulus: unit 259, emulator 166 |
| `72b2276` | Task 17: route `/foto/...` untuk kamar publik; 404 seragam, 503, 502. | Lulus: unit 259, emulator 179 |
| `d08865f` | Task 18: halaman `/kamar/{code}` minimal, `not-found`, `error`, `global-error`, `loadPublicRoom`. | Lulus: unit 264, emulator 179 |
| `cfb22a9` | Task 19: `generateMetadata`, `opengraph-image`, `robots.ts`. | Lulus: unit 273, emulator 179 |

Yang perlu diketahui:

- **Terbukti pada build standalone di laptop** (skrip pemeriksaan terhadap emulator, dua user agent):
  - `generateMetadata` dengan `cacheComponents` berjalan tanpa error.
  - Untuk user agent WhatsApp (ada di daftar bot bawaan Next.js 16.4.6), judul, deskripsi, dan `og:*` ada di `<head>`, dan kamar yang tidak ada dijawab 404 dengan `noindex`.
  - Untuk browser, metadata di-stream ke `<body>`. Halaman tidak ditemukan berstatus 200 + `noindex` dan tampil setelah JavaScript berjalan (sesuai dok Next.js).
  - Perayap WhatsApp sungguhan tetap di task 23.
- **Temuan yang mengubah rencana:**
  - Next.js menjalankan pembacaan Firestore saat prerender URL dan menolak ID acak klien Firestore (`blocking-prerender-random`). `loadPublicRoom` kini memanggil `connection()` lebih dulu.
  - Di Windows, `.next/standalone` hanya berisi `sharp-win32-x64-0.35.5.node` tanpa DLL libvips, sehingga `sharp` gagal dimuat dan route foto menjawab 500. Route foto kini tidak memuat `sharp` (`photo-files.ts`). Untuk image Linux **[belum terverifikasi]**; diperiksa di task 22.
  - `load-room.ts` dipindah ke `lib/server/room-page.ts`, karena test 1.2 melarang modul lain di `web/app`.
- **Temuan yang belum diperbaiki:** `og:image` di `/` dan di halaman tidak ditemukan menunjuk `http://localhost:<port>/opengraph-image`, karena `metadataBase` belum di-set. Halaman kamar publik tidak terkena. Perlu keputusan bersama spec `public-catalog` (`design.md` "Risks").
- **Percobaan yang gagal atau tidak sah**, dicatat apa adanya:
  - test Storage tak terjangkau pertama salah sasaran (klien memakai `STORAGE_EMULATOR_HOST` mendahului `apiEndpoint`);
  - percobaan negatif task 17 pertama tidak menggagalkan test apa pun, sehingga satu test ditambah;
  - pola `'use cache'` saya sempat menangkap komentar.
- **Insiden git:** saat membandingkan `npm audit`, `git stash` lalu `git stash pop` meninggalkan index kosong, sedangkan berkas di disk utuh. Diperbaiki dengan `git reset` tanpa `--hard`. Penyebabnya **[belum terverifikasi]**.
- **`npm audit`:** 21 kerentanan tinggi, semuanya di alat pengembangan (`vite`, `vitest`, `picomatch`, `tinyglobby`, `typescript-eslint`); `--omit=dev`: 0. Tidak diperbaiki.
- **Rincian baru bertanda [turunan]:**
  - `Cache-Control` foto publik `public, max-age=31536000, immutable`;
  - route foto hanya melayani kode dalam bentuk yang disimpan;
  - foto terdaftar tanpa objek dijawab 404;
  - berkas rusak bertanda JPEG ditolak `UNSUPPORTED_MEDIA_TYPE`;
  - wording judul, deskripsi, dan label simulasi (halaman dan pratinjau).
- **Berikutnya:** task 20 (Playwright pada layar 360 px). Playwright belum terpasang di `web`; pemasangannya menambah dependensi dan mengunduh browser, jadi perlu diminta.

Sesi 18 November 2026, bagian ketiga: task 12 sampai 15, satu commit per task.
Tidak ada perintah gcloud atau firebase ke proyek sungguhan; emulator hanya
dengan `demo-kost-umik-susi`. Rincian tiap task ada di
`docs/testing/project-foundation.md`.

| Task | Commit | Isi | `npm run test:all` |
| --- | --- | --- | --- |
| 12 | `70af7e0` | `updateRoom`: transaksi di dalam `firestoreWrite`; aturan harga untuk `verified`; `NOT_FOUND` tanpa membuat dokumen; `statusUpdatedAt` tidak disentuh. Ke port tertutup gagal `SERVICE_UNAVAILABLE` setelah 15,0 detik. | Lulus: unit 227, emulator 143 |
| 13 | `d320776` | `getPublicRoom` dan `listPublicRooms` dari daftar izin, tanpa `createRequestId`. Ke port tertutup gagal setelah 10,0 detik. | Lulus: unit 227, emulator 155 |
| 14 | `c61cdda` | `site.ts`: `KOST_NAME` sebagai konstanta; `getSiteInfo` dari config. | Lulus: unit 233, emulator 155 |
| 15 | `ee16499` | `storage.ts`: simpan, hapus, buka aliran baca; `getAdminStorage` di `firebase.ts`. | Lulus: unit 235, emulator 162 |

Yang perlu diketahui:

- **Percobaan yang gagal atau tidak sah**, dicatat apa adanya:
  - Task 12, jalan pertama: test statis 6.21 dari task 11 menolak `transaction.get` dan `transaction.update`, karena keduanya lebih dari 80 karakter dari `firestoreWrite(`. Test itu disesuaikan: panggilan pada `transaction` hanya diterima di dalam `runTransaction(`, yang sendiri wajib dibungkus.
  - Task 12, jalan kedua: harapan test saya terlalu sempit terhadap pesan skema task 10. Skemanya tidak diubah.
  - Task 15: satu jalan tidak sah, karena perintah shell saya meninggalkan salinan test yang rusak.
  - Saat menulis berkas ini, satu perintah `node -e` saya gagal karena backtick di dalamnya dijalankan bash sebagai substitusi perintah. Akibatnya `npm run test:all` sempat jalan di root repo dan gagal karena tidak ada `package.json`; potongan lain tidak dikenal sebagai perintah. Tidak ada berkas yang berubah (`git status` bersih), dan berkas ini lalu ditulis dengan alat Edit.
- **Rincian baru bertanda [turunan]:**
  - `statusUpdatedAt` publik berupa string ISO 8601 UTC, dan daftar publik diurutkan menurut kode (`design.md`, "Bentuk publik kamar");
  - titik peta hanya terisi bila kedua koordinat ada;
  - menghapus objek Storage yang sudah tidak ada bukan error.
- **Terbukti:** emulator Storage menerima bucket `demo-kost-umik-susi-photos`, dan objek tersimpan di emulator (dibaca lewat JSON API emulator).
- **Belum ada:** batas waktu sendiri untuk panggilan Storage. Requirements tidak memintanya; 6.21 hanya untuk Firestore. Bila unggah atau route foto (task 16 dan 17) membutuhkannya, perlu diputuskan lebih dulu.
- **Peringatan Vite `configLoader: native`** tetap muncul dan tidak diperbaiki (keputusan task 11).
- **Berikutnya:** task 16 (modul `photos`) memakai `sharp`. `sharp` 0.35.5 sudah ada di `web/node_modules`, tetapi hanya sebagai dependensi Next.js 16.4.6 (`npm ls sharp`), belum sebagai dependensi langsung di `web/package.json`. Menjadikannya dependensi langsung menambah baris di `package.json`, jadi perlu diminta. Di container, `sharp` dipasang saat build (`CLAUDE.md` bagian 4).

Sesi 18 November 2026, bagian kedua: setup Google Cloud lewat
`docs/setup-gcp.md`, dimulai dari langkah setelah billing. ID proyek, nomor
proyek, nama bucket, ID akun billing, App ID, dan dua nilai Firebase tidak
ditulis di repo (`setup-gcp.md` langkah 1); semuanya ada di percakapan sesi ini.

1. **Aturan baru**, commit `5ae04f9`. Claude boleh menjalankan perintah gcloud
   dan firebase di proyek sungguhan dengan pengaman berikut (`CLAUDE.md`
   bagian 12, `docs/keputusan.md`):
   - `.claude/settings.json` memuat aturan deny `Bash(...)` dan
     `PowerShell(...)` untuk perintah yang menghapus, perintah billing yang
     mengubah, IAM tingkat proyek, dan pembuatan kunci service account;
   - Claude berhenti sebelum `firestore databases create` dan
     `storage buckets create`;
   - Claude berhenti bila ada perintah yang gagal.

   Bukti bahwa deny berlaku: lima perintah `--help` yang cocok dengan pola
   ditolak, empat lewat PowerShell dan satu lewat Bash. Semua subperintah
   `gcloud billing` yang mengubah (`link`, `unlink`, `create`, `update`,
   `delete`, `*-iam-policy*`) tercakup. Deny juga menolak satu perintah baca
   yang teksnya memuat `deleteProtectionState` di `--format`; perintah itu
   diganti `describe` tanpa `--format`.
2. **Hasil per prasyarat:**

   | Prasyarat | Hasil | Bukti |
   | --- | --- | --- |
   | P1 proyek | Siap | `projects describe`: `ACTIVE`, nomor cocok. `gcloud config set project` dijalankan; sebelumnya `(unset)`. |
   | P2 billing | Siap (disiapkan pemilik repo) | `billing projects describe`: `billingEnabled: true`. Nama field yang sebelumnya [belum terverifikasi] terbukti. |
   | P3 budget alert | Siap (disiapkan pemilik repo) | `billing budgets list`: IDR 100.000 per bulan, hanya untuk proyek ini, ambang 50, 90, dan 100 persen. Namanya `budget-umik-susi`, bukan `kost-umik-susi` seperti contoh di berkas. Percobaan pertama "Listed 0 items"; budget terlihat setelah pemilik repo memeriksa konsol. |
   | P4 Firestore | Siap | `databases create --location=asia-southeast2`. `describe`: `locationId: asia-southeast2`, `type: FIRESTORE_NATIVE`; nama field terbukti. Perlindungan hapus dinyalakan pemilik repo dengan `--delete-protection`, karena teks perintahnya kena pola deny `gcloud *delete*`. `describe` sesudahnya: `deleteProtectionState: DELETE_PROTECTION_ENABLED`. |
   | P5 login dan ADC | Siap | gcloud dan firebase CLI memakai akun yang sama. ADC dibuat pemilik repo; panjang token 253, dan token tidak dicetak. `quota_project_id` sudah proyek ini. |
   | Q1 API | Siap | `services enable` dengan tujuh nama; ketujuhnya ada di `services list --enabled`. Nama layanan yang [belum terverifikasi] terbukti. |
   | Q2 bucket foto | Siap | `describe`: `ASIA-SOUTHEAST2`, `uniform_bucket_level_access: true`, `public_access_prevention: enforced`, soft delete 7 hari (bawaan). |
   | Q3 `kost-web` | Siap | Service account dibuat. Binding `roles/datastore.user` tingkat proyek dijalankan pemilik repo, karena kena pola deny. `roles/storage.objectUser` dipasang di bucket. `keys list --managed-by=user`: 0 kunci. |
   | Q4 nilai Firebase | Siap | `projects:addfirebase` dilewati, karena Firebase sudah ditambahkan pemilik repo. `apps:create WEB "kost-web"` dijalankan satu kali. `apps:list` memuat satu aplikasi web, dan `apps:sdkconfig` memuat `apiKey` dan `authDomain`. |
   | Q5 foto contoh | Belum | Disiapkan pemilik repo. |
   | Q6 HP dengan WhatsApp | Belum | Disiapkan pemilik repo. |
3. **Yang gagal atau menyimpang di tengah jalan**, dicatat apa adanya:
   - `firebase projects:list` pertama kali menjawab "No projects found." Pemilik
     repo lalu menambahkan Firebase ke proyek, dan pemeriksaan awal diulang dari
     awal.
   - Perintah gcloud yang dijalankan pemilik repo dengan `!` di Claude Code
     berjalan di Git Bash. Skrip Bash gcloud memanggil pintasan `python3` dari
     WindowsApps dan gagal dengan "Permission denied". Solusinya
     `gcloud.cmd ...`.
   - firebase CLI 15.36.0 keluar dengan kode 9 setelah mencetak hasil
     `apps:list` dan `apps:sdkconfig`, karena
     `Assertion failed: !(handle->flags & UV_HANDLE_CLOSING), file src\win\async.c, line 94`.
     Hasilnya tetap tercetak lengkap; penyebabnya **[belum terverifikasi]**.
     `apps:create` keluar normal.
4. **Aturan tambahan pemilik repo**, ikut commit penutup:
   - setiap deploy Cloud Run memakai `--service-account` `kost-web` atau
     `kost-ml`, tidak pernah service account compute bawaan (`CLAUDE.md`
     bagian 11, `docs/keputusan.md`);
   - EXIF, termasuk lokasi GPS, dibuang sebelum foto disimpan ke bucket, juga
     untuk skrip kamar contoh: requirement 11.10, `design.md` bagian unggah
     foto dan P8, serta task 16 dan 21. Tidak ada kode yang berubah.

5. **Rules Firestore dipasang lebih awal.** Pemilik repo mendapati bahwa rules
   Firestore di proyek sungguhan terbuka. Dengan persetujuan eksplisitnya,
   `firestore.rules` (tolak semua akses klien) dipasang lewat
   `firebase deploy --only firestore:rules --project <ID proyek>`. Hanya rules
   Firestore yang terpasang: rules Storage, indexes, dan yang lain tidak ikut.
   Keluarannya memuat "rules file firestore.rules compiled successfully",
   "released rules firestore.rules to cloud.firestore", dan "Deploy complete!".
   Kode keluarnya 0, tanpa assertion. firebase CLI hanya memeriksa
   `firestore.googleapis.com`, yang sudah menyala, jadi tidak ada API baru
   yang diaktifkan. Pemeriksaan di konsol (tab Rules Firestore) belum
   dilakukan Claude.

Yang tidak disentuh: rules Storage (bucket tidak ditautkan ke Firebase
Storage), deploy Cloud Run, akun pengelola, `kost-ml`, dan `run.invoker`.
Task 23 langkah c tetap memeriksa rules Firestore lagi sebelum kamar contoh
ditulis, dan kotaknya belum dicentang.

Sesi 18 November 2026, bagian pertama: keputusan pemilik repo untuk 6.18, lalu task 11. Tiga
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
- gcloud CLI terpasang (diperiksa 18 November 2026): Google Cloud SDK 594.0.0.
  Dari Git Bash, misalnya lewat `!` di Claude Code, pakai `gcloud.cmd`.
- Sudah terpasang (diperiksa 17 November 2026, bagian kelima): OpenJDK
  21.0.13 (Temurin) dan firebase CLI 15.36.0 (global). Jar emulator dan UI
  sudah diunduh ke cache firebase CLI.
- Docker tidak terpasang dan tidak akan dipasang (keputusan pemilik repo).
- Login gcloud, firebase CLI, dan ADC sudah ada (18 November 2026).
- Prasyarat P1 sampai P5 dan Q1 sampai Q4 siap (18 November 2026, lihat
  "Pekerjaan terakhir"). Q5 (foto contoh) dan Q6 (HP dengan WhatsApp) masih
  menunggu pemilik repo. Repo tidak memuat ID proyek.

## Catatan perangkat

Menurut pemilik repo (17 November 2026): folder ini disalin dari PC pada
16 November 2026; salinan di PC dibekukan dan akan diganti dengan clone dari
GitHub. Yang bisa diperiksa di laptop ini hanya waktu folder dibuat, yaitu
16 November 2026 pukul 19.02.
