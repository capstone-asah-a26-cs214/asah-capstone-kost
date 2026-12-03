# Tasks — project-foundation

> **Status:** ditulis 17 November 2026 dari `requirements.md` dan `design.md` di folder ini. Disetujui pemilik repo pada 17 November 2026, bersama `requirements.md` dan `design.md`. Kotak centang tiap task menunjukkan keadaan terakhir. Hasil uji ada di `docs/testing/project-foundation.md`.
>
> **Urutan:** bagian A (kerangka) lebih dulu, lalu task 23 (uji nyata), baru bagian C sampai I. Urutan ini ditetapkan pemilik repo pada 17 November 2026. Pengecualian: task 37 dikerjakan sebelum task 21 (pemilik repo, 18 November 2026), dan task 60 dikerjakan setelah task 23 dan sebelum task 24 (pemilik repo, 19 November 2026).
>
> **Penanda:** sama dengan `requirements.md`. **[turunan]** dan **[asumsi]** belum dikonfirmasi pemilik repo, kecuali rincian T1 sampai T67 di `design.md`, yang sudah diterima (terakhir 23 November 2026). **[belum terverifikasi]** dibuktikan saat task dikerjakan, dan hasilnya dicatat apa adanya. **[nyata]** tidak bisa dibuktikan di emulator.

## Aturan kerja

- Satu task per giliran: ubah kode, jalankan test, laporkan berkas yang berubah dan hasil test, lalu centang. Task berikutnya menunggu diminta.
- Satu task satu commit. Pesan commit berbahasa Inggris.
- Task tidak dicentang bila test-nya gagal atau belum dijalankan. Mulai task 8, task baru boleh dicentang setelah `npm run test:all` di `web` lulus, bukan hanya `npm test` (keputusan pemilik repo, 17 November 2026).
- Nomor di baris `Requirements:` merujuk kriteria di `requirements.md`.
- Kriteria yang dirujuk sebuah task harus punya test otomatis yang lulus, atau catatan pemeriksaan di `docs/testing/`, sebelum task dicentang (21.7).
- Bila sebuah hal **[belum terverifikasi]** ternyata tidak berjalan seperti di design, task berhenti dan dilaporkan. Design diperbarui dulu, baru kode.
- Angka dan nama bertanda **[turunan]** dipakai apa adanya dari `design.md`. Bila pemilik repo mengubahnya, `requirements.md` dan `design.md` diperbarui dulu.

## Alat yang belum siap di laptop

Diperiksa di laptop ini pada 17 November 2026. Dipasang pemilik repo, bukan lewat task.

| Alat | Dibutuhkan mulai | Catatan |
| --- | --- | --- |
| Java JDK 11 atau lebih baru dan firebase CLI | Task 8 | Belum terpasang. Tanpa keduanya task yang memakai emulator tidak bisa dijalankan. |
| gcloud CLI dan login gcloud | Task 23 | Belum terpasang. Cara memasang ada di `docs/setup-gcp.md`. Tanpa itu task 23 tidak dimulai (22.8). |
| Python 3.12 | Task 50 | Versi ditetapkan pemilik repo. Belum terpasang; yang ada 3.8 dan 3.11. |
| Docker | Tidak dipakai | Tidak dipasang (keputusan pemilik repo). Kriteria container dicatat "diuji lewat Cloud Build saat deploy", dan hasilnya ditulis hanya setelah deploy itu dijalankan. |

## A. Kerangka (irisan tipis)

Isi bagian ini mengikuti `design.md` bagian "Uji nyata setelah kerangka": cukup untuk menyajikan satu halaman kamar publik dari Cloud Run.

- [x] **1. Sesuaikan `docs/api-contract.md` menjadi v0.5**
  - Tulis lima keputusan yang belum ada di kontrak: body `GET /health` milik `kost-web` datar (bagian 1.2 dan 2.1); `SERVICE_UNAVAILABLE` saat Firebase Authentication tidak terjangkau ketika sesi diperiksa (1.3 dan 3.1); `FORBIDDEN` untuk permintaan tanpa header `Origin` pada route pengelola (1.3 dan 3.1); pola cookie `visitor` UUID versi 4 (2.2); kode `CHAT_DAILY_LIMIT_REACHED` bila kedua batas tercapai (2.2).
  - Tambah baris riwayat perubahan. Hapus bagian "Kontrak yang belum disesuaikan" dari `requirements.md` dan catatan serupa di `design.md` dan `docs/keputusan.md`.
  - Bukti: tinjauan pemilik repo. Tidak ada kode.
  - Hasil 17 November 2026: kontrak v0.5 ditulis, ketiga catatan dihapus, dan pemilik repo menyetujui v0.5 pada hari yang sama.
  - _Requirements: 4.1, 8.9, 9.13, 9.15, 9.16, 13.4, 13.17_

- [x] **2. Scaffold `web`**
  - Next.js App Router, TypeScript, Tailwind CSS, tanpa `src/`. `next.config.ts` dengan output standalone dan `cacheComponents: true`. `app/layout.tsx`, `app/globals.css`, folder `(public)/` dan `pengelola/`.
  - `package.json` dengan skrip `dev` (port selain 8080), `build`, `lint`, `test`, dan `test:e2e`. Hapus `web/.gitkeep`.
  - Versi Next.js dicocokkan dengan dokumentasi yang diperiksa design (16.4) saat dipasang; bila berbeda, dilaporkan.
  - Bukti: `npm run build` selesai tanpa kredensial dan tanpa sambungan ke Firestore; `npm run dev` mulai.
  - Hasil 17 November 2026: build, lint, dan dev lulus dengan Next.js 16.4.6; catatan 2-1 sampai 2-4 di `docs/testing/project-foundation.md`. Keempat kriteria di bawah baru terpenuhi sebagian; sisanya dikerjakan task 4, 7, 18, dan 50. Skrip `test` baru jalan setelah task 3 dan `test:e2e` setelah task 20. Opsi `partialPrefetching` belum dipasang dan menunggu keputusan pemilik repo.
  - _Requirements: 1.1, 1.2, 17.5, 21.2_

- [x] **3. Vitest**
  - Konfigurasi Vitest di `web`, folder `web/tests`, dan satu test pertama supaya perintahnya terbukti.
  - Modul bertanda `server-only` harus bisa dimuat di test. Caranya sudah dibuktikan pada 17 November 2026: alias `server-only` ke modul kosong di `web/vitest.config.mts`. Tanpa alias itu test gagal.
  - Bukti: `npm test` keluar dengan kode nol bila lulus dan bukan nol bila ada test yang gagal.
  - Hasil 17 November 2026: kode keluar 0 saat semua lulus dan 1 saat satu test sengaja dibuat gagal; catatan 3-A sampai 3-E di `docs/testing/project-foundation.md`. Bagian `test:e2e` dan `pytest` dari 21.3 dikerjakan task 20 dan 50.
  - _Requirements: 21.3_

- [x] **4. Penjaga batas impor**
  - Aturan lint: impor Admin SDK dan pustaka Google Cloud hanya boleh di `web/lib/server`, `web/scripts`, `web/tests`, dan `web/e2e`; kode aplikasi tidak boleh mengimpor dari tiga folder terakhir; `web/lib/schemas` tidak boleh mengimpor dari `web/lib/server`; `web/lib/firebase-client.ts` hanya boleh diimpor komponen form masuk.
  - Test statis: setiap modul di `web/lib/server` ditandai `server-only`; `web/app` hanya memuat berkas route, berkas metadata, dan `actions.ts`.
  - Bukti: test yang menjalankan lint pada contoh pelanggaran dan memastikan lint gagal sambil menyebut berkasnya. Untuk 1.4: satu percobaan build dengan modul server yang sengaja diimpor dari komponen klien, hasilnya dicatat di `docs/testing/`, lalu impor itu dibuang.
  - Hasil 17 November 2026: 50 test lulus; lint gagal dan menyebut berkas pada contoh pelanggaran; build gagal saat modul `server-only` diimpor komponen klien. Catatan 4-1 sampai 4-4 di `docs/testing/project-foundation.md`. Test 1.3 baru bermakna setelah `web/lib/server` berisi modul (task 5). Letak komponen form masuk untuk 1.8 **[asumsi]**: berkas bernama `login-form.tsx` di bawah `web/components`.
  - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.7, 1.8, 1.12_

- [x] **5. Modul `config` dan `.env.example`**
  - `web/lib/server/config.ts`: membaca dan memvalidasi variabel pada tabel Requirement 2; melempar error yang menyebut nama variabel tanpa menampilkan nilai; menolak bila `K_SERVICE` terisi dan salah satu dari tiga variabel emulator terpasang, diperiksa setiap kali modul dipakai.
  - `web/.env.example` berisi nama variabel tanpa nilai. Periksa `.gitignore`: `.env` diabaikan, `.env.example` dilacak.
  - Test Vitest: tiap variabel wajib kosong; tiap variabel emulator dengan `K_SERVICE` tiruan, satu per satu; variabel emulator tanpa `K_SERVICE`; `K_SERVICE` tanpa variabel emulator; pesan tidak memuat nilai; kode `web` tidak membaca `NEXT_PUBLIC_*`.
  - Hasil 17 November 2026: 91 test lulus, setelah dua test yang keliru di percobaan pertama diperbaiki; catatan 5-1 sampai 5-4 di `docs/testing/project-foundation.md`. Variabel opsional yang salah bentuk juga ditolak **[turunan]**.
  - _Requirements: 2.1, 2.2, 2.6, 2.10, 3.2, 3.3, 3.4, 3.5, 3.6_

- [x] **6. Pemeriksaan saat mulai di `instrumentation.ts`**
  - Memanggil `config` satu kali saat server mulai dan menghentikan proses dengan `process.exit(1)` bila gagal.
  - Penghentian proses dari `instrumentation.ts` pada server standalone **[belum terverifikasi]**. Dibuktikan dengan menjalankan hasil build: variabel wajib kosong; `K_SERVICE` tiruan dengan tiap variabel emulator; semua variabel wajib terisi dan opsional kosong.
  - Bukti: kode keluar dan pesan tiap percobaan dicatat di `docs/testing/`. Ini satu-satunya bukti 3.1 di luar test modul, karena Docker lokal tidak dipasang dan pengaman tidak diuji di Cloud Run.
  - Hasil 17 November 2026: delapan percobaan pada server standalone sesuai harapan; tidak ada permintaan yang dijawab sebelum proses berhenti; `register()` tidak dijalankan saat build; 96 test lulus. Catatan 6-1 sampai 6-l di `docs/testing/project-foundation.md`. Pemeriksaan ditaruh di `web/lib/server/startup-check.ts`. Akibatnya `npm run dev` tanpa `web/.env.local` juga berhenti. Bagian `GET /health` dari 2.4 dibuktikan di task 7.
  - _Requirements: 2.2, 2.4, 3.1, 3.2, 3.4, 3.5_

- [x] **7. `GET /health` milik `kost-web`**
  - `web/app/health/route.ts`: 200, body datar berisi `status`, `service`, `version`, dan `time`, sesuai kontrak v0.5. Tidak mengimpor modul yang menyentuh Firestore, Storage, Authentication, atau `kost-ml`.
  - Test: bentuk body; dijawab tanpa cookie; tetap 200 tanpa emulator; `GET /healthz` dijawab sebagai path tak dikenal.
  - Hasil 17 November 2026: build menandai `/health` dinamis; pada server standalone tanpa emulator `GET /health` menjawab 200 dengan body sesuai kontrak dan `time` yang berubah, `GET /healthz` 404; 102 test lulus. Catatan 7-1 sampai 7-l di `docs/testing/project-foundation.md`. `version` diambil dari `web/package.json` **[turunan]**.
  - _Requirements: 4.1, 4.2, 4.3, 4.6_

- [x] **8. Emulator dan security rules**
  - `firebase.json` untuk emulator Authentication, Firestore, dan Storage dengan project ID berawalan `demo-`. `firestore.rules` dan `storage.rules` menolak semua akses klien.
  - `.firebaserc` dengan project bawaan `demo-kost-umik-susi` **[turunan]**, supaya `firebase emulators:start` tanpa flag memakai project demo.
  - Pemisahan test (keputusan pemilik repo, 17 November 2026): test emulator di `web/tests/emulator/` dengan `web/vitest.emulator.config.mts`; `npm test` tidak mengumpulkannya; `npm run test:emulator` lewat `firebase emulators:exec`; `npm run test:all` menjalankan keduanya berurutan.
  - Test rules: klien tanpa login, klien dengan login, dan klien dengan claim `admin` ditolak membaca dan menulis Firestore dan Storage.
  - Butuh Java dan firebase CLI.
  - Hasil 17 November 2026: `firebase emulators:start` menjalankan ketiga emulator untuk `demo-kost-umik-susi`; `npm run test:all` lulus (unit 114 test, emulator 98 test); dengan rules yang sengaja dibuat longgar, test Firestore dan Storage gagal di kedua bucket; tanpa emulator konfigurasi emulator gagal dengan pesan jelas; test unit yang gagal menghentikan `test:all` sebelum emulator dinyalakan. Catatan 8-1 sampai 8-c di `docs/testing/project-foundation.md`. Pengaturan Vitest bersama ada di `web/vitest.shared.ts`, karena pemeriksaan jenis Next.js menolak impor `.mts`. `npm audit` melaporkan 5 temuan tingkat tinggi dari `@grpc/grpc-js` di dependensi pengembangan `firebase`; dicatat, belum ditangani.
  - _Requirements: 5.1, 5.2, 5.3, 21.1, 21.3_

- [x] **9. Modul `firebase` dan penyiapan test terhadap emulator**
  - `web/lib/server/firebase.ts`: inisialisasi Admin SDK dengan Application Default Credentials; satu-satunya modul kode aplikasi yang mengimpor Admin SDK.
  - Penyiapan Vitest yang menyambung ke emulator dan mengosongkan data di antara test, tanpa kredensial Google. Konfigurasi dasar `web/vitest.emulator.config.mts` dan pemeriksaan variabel emulator di `web/tests/emulator/setup.ts` sudah dibuat di task 8; task ini menambah sambungan Admin SDK dan pengosongan data.
  - Test: tulis dan baca lewat Admin SDK dilayani walaupun rules menolak klien.
  - Hasil 17 November 2026: `npm run test:all` lulus (unit 117 test, emulator 108 test); Admin SDK menulis dan membaca Firestore dan Authentication emulator tanpa kredensial Google, sementara klien ditolak; hanya `lib/server/firebase.ts` di kode aplikasi yang mengimpor Admin SDK. Catatan 9-1 sampai 9-d di `docs/testing/project-foundation.md`. Percobaan lint pertama gagal karena nama helper test mirip React Hook, sudah diperbaiki. Test emulator kini berjalan satu berkas per giliran dan memasang `METADATA_SERVER_DETECTION=none`. Bagian akun pengelola dari 21.4 di task 24.
  - _Requirements: 1.6, 5.4, 21.4_

- [x] **10. Skema Zod kamar**
  - `web/lib/schemas/room.ts`: perapian kode (spasi tepi dibuang, huruf besar), pola 1 sampai 20 karakter, kolom wajib, nilai pilihan, harga bilangan bulat tidak negatif, harga wajib saat `verified` dan boleh kosong saat `draft`, tanpa nilai bawaan untuk `monthlyPrice`, `hasAc`, `statusSource`, dan `dataSource`.
  - Pesan kesalahan per kolom berbahasa Indonesia dan menjelaskan apa yang harus diperbaiki.
  - Test Vitest untuk tiap aturan. Data contoh di test tidak memakai Rp600 ribu.
  - Hasil 17 November 2026: 82 test skema lulus pada percobaan pertama; `npm run test:all` lulus (unit 199 test, emulator 108 test); mematikan aturan harga `verified` atau menambah nilai bawaan pada `hasAc` membuat test gagal. Catatan 10-1 sampai 10-b di `docs/testing/project-foundation.md`. Lint pertama memberi 6 peringatan di test, sudah dibersihkan. Batas panjang dan penolakan field tak dikenal **[turunan]** T19.
  - _Requirements: 6.2, 6.3, 6.7, 6.8, 6.9, 6.10, 6.11, 6.12, 6.20_

- [x] **11. Repository: buat kamar**
  - `web/lib/server/rooms.ts`, fungsi buat: validasi dengan skema, lalu `create()` pada `rooms/{code}` dengan nilai awal `unconfirmed`, `draft`, `isActive` benar, `photos` kosong, `createRequestId` dari `requestId`, dan tiga field waktu dari waktu server.
  - Kode sudah dipakai menjadi `DUPLICATE_ROOM_CODE` dengan pesan yang menyebut kodenya, kecuali `createRequestId` kamar itu sama dengan `requestId`: dijawab berhasil tanpa mengubah kamar (6.22). Firestore tidak terjangkau atau melewati batas waktu menjadi `SERVICE_UNAVAILABLE`.
  - `web/lib/server/firestore-call.ts`: batas waktu baca 10 detik dan tulis 15 detik sebagai konstanta **[turunan]** T20, dan pembungkus `firestoreRead` dan `firestoreWrite` (keputusan pemilik repo, 18 November 2026). Skema buat kamar ditambah `requestId` UUID versi 4 yang wajib.
  - Test terhadap emulator: kamar sah; simpan ulang dengan ID permintaan sama setelah simpan pertama berhasil; kode sama dengan ID permintaan berbeda tidak mengubah kamar lama; dua permintaan bersamaan dengan ID berbeda menghasilkan tepat satu kamar; tipe sama dengan kode berbeda diterima; Firestore tidak terjangkau menjadi `SERVICE_UNAVAILABLE` dalam batas waktu.
  - Keadaan 17 November 2026 (sudah lewat): `createRoom` dan 12 test emulatornya lulus (kamar sah, kode duplikat, 10 permintaan bersamaan, tipe sama, masukan tidak sah). 6.18 gagal: saat Firestore tidak terjangkau, klien Firestore mencoba ulang `Commit` sampai 10 menit (bawaan `total_timeout_millis` 600000), sehingga `createRoom` tidak gagal dengan `SERVICE_UNAVAILABLE` dalam waktu wajar. Menunggu keputusan pemilik repo tentang batas waktu panggilan Firestore. Catatan 11-1 sampai 11-m3 di `docs/testing/project-foundation.md`.
  - Hasil 18 November 2026: setelah keputusan pemilik repo (batas waktu Firestore dan simpan yang aman diulang), `npm run test:all` lulus (unit 227 test, emulator 129 test); `firestoreRead` dan `createRoom` ke port tertutup gagal `SERVICE_UNAVAILABLE` setelah 10,0 dan 15,0 detik; simpan ulang dengan ID sama berhasil tanpa mengubah kamar, ID berbeda menghasilkan `DUPLICATE_ROOM_CODE`. Satu jalan `test:all` tidak sah karena laptop masuk standby, dan percobaan negatif pertama tidak sah karena salah sintaks; keduanya diulang. Catatan 11-4 sampai 11-c di `docs/testing/project-foundation.md`. 7.12 diuji di task 13; 6.24 milik spec `room-management`.
  - _Requirements: 5.7, 6.1, 6.4, 6.5, 6.6, 6.18, 6.19, 6.21, 6.22, 6.23_

- [x] **12. Repository: ubah data kamar dan verifikasi**
  - Fungsi ubah untuk field selain `status`, termasuk `verificationStatus`: validasi dengan skema, memperbarui `updatedAt`, tidak menyentuh `statusUpdatedAt`. Transaksinya dibungkus `firestoreWrite` (6.21).
  - Test: `verified` tanpa harga ditolak; kode yang tidak ada menjawab `NOT_FOUND` tanpa membuat dokumen; `statusUpdatedAt` tidak berubah.
  - Hasil 18 November 2026: `updateRoom` di `rooms.ts`; `npm run test:all` lulus (unit 227 test, emulator 143 test); `updateRoom` ke port tertutup gagal `SERVICE_UNAVAILABLE` setelah 15,0 detik. Test statis 6.21 disesuaikan untuk panggilan di dalam `runTransaction`. Catatan 12-1 sampai 12-a di `docs/testing/project-foundation.md`.
  - _Requirements: 6.10, 6.14, 6.17, 6.19_

- [x] **13. Fungsi baca publik**
  - `getPublicRoom` dan `listPublicRooms`: hanya kamar aktif dan `verified`; objek disusun dari daftar izin di `design.md` bagian "Bentuk publik kamar", ditambah `isDataSimulated` dan `isStatusSimulated`.
  - Pembacaan dibungkus `firestoreRead` (6.21).
  - Test terhadap emulator: draf dan tidak aktif tidak ikut; field di luar daftar izin tidak ikut, termasuk `createRequestId` (7.12) dan field tambahan yang sengaja ditulis ke dokumen; kode tidak dikenal, draf, dan tidak aktif menghasilkan "tidak ada" yang sama; `unconfirmed` tetap `unconfirmed`; daftar kosong bukan error; Firestore tidak terjangkau menjadi `SERVICE_UNAVAILABLE`.
  - Hasil 18 November 2026: `getPublicRoom` dan `listPublicRooms` di `rooms.ts`; `npm run test:all` lulus (unit 227 test, emulator 155 test); keduanya ke port tertutup gagal `SERVICE_UNAVAILABLE` setelah 10,0 detik. `statusUpdatedAt` dikembalikan sebagai string ISO 8601 UTC dan daftar diurutkan menurut kode, keduanya **[turunan]** di `design.md`. Catatan 13-1 sampai 13-a di `docs/testing/project-foundation.md`.
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.8, 7.12_

- [x] **14. Modul `site`**
  - `web/lib/server/site.ts`: nama kost sebagai satu konstanta; alamat, titik peta, dan nomor WhatsApp dari `config`.
  - Test: nama kost tidak dibaca dari environment variable.
  - Hasil 18 November 2026: `KOST_NAME` dan `getSiteInfo`; `npm run test:all` lulus (unit 233 test, emulator 155 test). Titik peta hanya terisi bila kedua koordinat ada **[turunan]**. Catatan 14-1 sampai 14-a di `docs/testing/project-foundation.md`.
  - _Requirements: 18.11_

- [x] **15. Adaptor `storage`**
  - `web/lib/server/storage.ts`: simpan, hapus, dan buka aliran baca pada bucket dari `STORAGE_BUCKET`; satu-satunya modul yang menyentuh bucket.
  - Test terhadap emulator Storage: simpan lalu baca; hapus; objek tidak ada.
  - Hasil 18 November 2026: `saveObject`, `deleteObject`, dan `openObjectStream` (objek tidak ada menjadi `null`); `getAdminStorage` di `firebase.ts`; `npm run test:all` lulus (unit 235 test, emulator 162 test). Emulator Storage menerima bucket demo, dan objek terbukti tersimpan di emulator. Menghapus objek yang sudah tidak ada bukan error **[turunan]**. Panggilan Storage belum diberi batas waktu, karena tidak diminta requirements. Catatan 15-1 sampai 15-a di `docs/testing/project-foundation.md`.
  - _Requirements: 1.6, 5.4_

- [x] **16. Modul `photos`: validasi dan olah foto**
  - `web/lib/server/photos.ts`: mengenali JPEG, PNG, dan WebP dari isi berkas; memeriksa ukuran paling besar 5 MB; memperbaiki orientasi; membuang EXIF; membuat `thumb.webp` (lebar paling besar 480 px), `large.webp` (lebar paling besar 1280 px), dan `og.jpg` (1200 × 630 px). Semuanya di memori. Berkas asli tidak disimpan.
  - Pustaka olah gambar: `sharp` (diterima pemilik repo). Di laptop `sharp` dipasang `npm install` biasa untuk test; untuk image syaratnya ada di task 22.
  - Test: tiga turunan dengan ukuran yang benar; turunan tanpa EXIF dan tanpa lokasi GPS, diuji dengan foto yang dibuat di test dan diberi EXIF GPS buatan (bukan foto nyata); foto berorientasi miring; berkas bukan gambar dan berkas terlalu besar ditolak.
  - Hasil 18 November 2026: `processPhoto`, `checkPhoto`, `detectPhotoFormat`, `PHOTO_FILES`, dan `photoObjectPath`; `npm run test:all` lulus (unit 259 test, emulator 166 test). Berkas rusak dengan tanda tangan JPEG ditolak `UNSUPPORTED_MEDIA_TYPE` **[turunan]**. Catatan 16-1 sampai 16-b di `docs/testing/project-foundation.md`.
  - _Requirements: 11.10, 11.11_

- [x] **17. Route `/foto/...` untuk kamar publik**
  - `web/app/foto/[...path]/route.ts`: membaca dokumen kamar; kamar publik dengan `photo_id` terdaftar dan nama berkas yang sah dijawab 200 dengan `Content-Type` yang sesuai dan `Cache-Control: public` berumur panjang, tanpa memanggil Firebase Authentication.
  - Semua keadaan lain dijawab 404 `NOT_FOUND` dengan status dan body yang sama. Pada tahap ini kamar draf dan tidak aktif selalu 404; cabang sesi pengelola ditambahkan di task 40.
  - Test: kamar publik; path salah; kode tidak dikenal; `photo_id` asing; nama berkas lain; kamar yang ditarik dari katalog; Storage gagal menjadi 502; Firestore tidak terjangkau menjadi 503.
  - Hasil 18 November 2026: route dan `errorResponse` di `lib/server/http.ts`; `npm run test:all` lulus (unit 259 test, emulator 179 test); `npm run build` sukses. `Cache-Control: public, max-age=31536000, immutable`, hanya bentuk kode yang disimpan yang dilayani, dan foto terdaftar tanpa objek dijawab 404; ketiganya **[turunan]**. Percobaan negatif pertama menunjukkan test kurang dan test ditambah. Catatan 17-1 sampai 17-b di `docs/testing/project-foundation.md`.
  - _Requirements: 12.1, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8_

- [x] **18. Halaman `/kamar/{code}` minimal dan halaman tidak ditemukan**
  - `web/app/(public)/kamar/[code]/page.tsx`: dirender di server; bagian yang membaca data berada di dalam Suspense dengan tampilan memuat; tanpa `'use cache'`; satu pembacaan Firestore per request, dipakai bersama metadata.
  - Isi halaman sebatas yang dibutuhkan uji nyata: kode, tipe, harga, foto, dan label simulasi yang jelas. Layar detail lengkap tetap milik spec `public-catalog`.
  - `app/not-found.tsx`, `error.tsx`, dan `global-error.tsx`: pesan jelas dan tautan kembali ke katalog. Kode tidak dikenal, draf, dan tidak aktif dijawab halaman tidak ditemukan yang sama.
  - Dokumentasi Next.js menyebut pengalihan dan `notFound` dari dalam Suspense terjadi setelah sebagian halaman terkirim **[belum terverifikasi]**; status HTTP halaman tidak ditemukan dicatat.
  - Bukti lewat Playwright di task 20.
  - Hasil 18 November 2026:
    - halaman, `not-found`, `error`, `global-error`, dan `loadPublicRoom` (`cache()` + `connection()`) di `lib/server/room-page.ts`;
    - `npm run test:all` lulus (unit 264 test, emulator 179 test); `npm run build` sukses;
    - pemeriksaan hasil build standalone terhadap emulator lulus;
    - **[belum terverifikasi]** terbukti: `notFound()` dari dalam Suspense menjawab 200 dengan `noindex`, dan halaman tidak ditemukan tampil setelah JavaScript berjalan;
    - dua temuan mengubah rencana: `connection()` sebelum membaca Firestore (`blocking-prerender-random`), dan route foto dipisah dari `sharp`, karena DLL libvips tidak ikut ke `.next/standalone` di Windows;
    - catatan 18-1 sampai 18-a di `docs/testing/project-foundation.md`.
  - _Requirements: 17.3, 17.4, 17.5, 18.5, 18.7_

- [x] **19. `generateMetadata`, gambar cadangan, dan `robots.ts`**
  - Judul: kode dan tipe kamar diikuti nama kost. Deskripsi: harga per bulan di awal, lalu fakta kamar; tanpa status hunian; menyebut simulasi bila kamar membawa penanda simulasi.
  - Gambar pratinjau: URL absolut dari `PUBLIC_BASE_URL` ke `og.jpg` foto pertama; `app/opengraph-image` sebagai cadangan bila kamar belum punya foto.
  - `app/robots.ts` melarang perayapan `/pengelola`.
  - `generateMetadata` yang membaca data saat request dengan `cacheComponents` aktif **[belum terverifikasi]**. Bila build atau halaman error, task berhenti dan dilaporkan.
  - Test: fungsi penyusun judul dan deskripsi (Vitest); semua URL berawalan `PUBLIC_BASE_URL` dan tidak pernah menunjuk `/pengelola`.
  - Hasil 18 November 2026:
    - `buildRoomMetadata` di `lib/server/room-metadata.ts`, `generateMetadata`, `opengraph-image`, dan `robots.ts`;
    - `npm run test:all` lulus (unit 273 test, emulator 179 test); `npm run build` sukses;
    - **[belum terverifikasi]** terbukti: `generateMetadata` dengan `cacheComponents` berjalan tanpa error;
    - untuk user agent WhatsApp, metadata ada di `<head>`, dan kamar yang tidak ada dijawab 404;
    - wording judul, deskripsi, dan label simulasi **[turunan]**;
    - temuan: `og:image` di `/` dan halaman tidak ditemukan menunjuk `localhost`, karena `metadataBase` belum di-set; dicatat di `design.md` "Risks" untuk spec `public-catalog`;
    - catatan 19-1 sampai 19-a di `docs/testing/project-foundation.md`.
  - Tambahan 18 November 2026 (keputusan pemilik repo, 18.12): `metadataBase` dari `PUBLIC_BASE_URL` di layout akar. `npm run test:all` lulus (unit 285, emulator 179); pada build standalone, `og:image` di `/` dan halaman tidak ditemukan berawalan `PUBLIC_BASE_URL`. Catatan "`metadataBase` dari `PUBLIC_BASE_URL`" di `docs/testing/project-foundation.md`.
  - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.8, 18.9, 18.12_

- [x] **20. Playwright pada layar 360 px**
  - Konfigurasi Playwright di `web/e2e` terhadap hasil build yang dijalankan bersama emulator.
  - Uji: halaman kamar publik; halaman tidak ditemukan untuk kode tidak dikenal, draf, dan tidak aktif; HTML awal memuat judul, deskripsi, dan gambar pratinjau, termasuk saat diminta dengan user agent perayap pratinjau WhatsApp; data kamar diubah di emulator lalu halaman dan metadatanya berubah tanpa build ulang; kamar yang dijadikan draf dijawab halaman tidak ditemukan.
  - Satu hasil build dijalankan dua kali dengan `PUBLIC_BASE_URL` berbeda, dan URL gambar pratinjau mengikuti nilai saat berjalan.
  - Perlakuan Next.js terhadap perayap WhatsApp **[belum terverifikasi]**. Bila metadata tidak ada di HTML awal untuk user agent itu, cadangannya opsi `htmlLimitedBots`, dan hasilnya dicatat.
  - Gambar pratinjau di `/` dan di halaman tidak ditemukan berupa URL lengkap berawalan `PUBLIC_BASE_URL` (18.12; keputusan pemilik repo, 18 November 2026).
  - Browser: Chromium saja (keputusan pemilik repo, 18 November 2026).
  - Hasil 18 November 2026:
    - `@playwright/test` 1.65.1; `playwright.config.ts`, `e2e/room-page.spec.ts` (20 test), `e2e/helpers.ts`, `e2e/prepare-standalone.mjs`;
    - `npm run test:e2e` lulus (20 test, termasuk build ulang); `npm run test:all` lulus (unit 285, emulator 179);
    - **[belum terverifikasi]** terbukti di Chromium: halaman tidak ditemukan tampil setelah JavaScript berjalan (status 200 dan `noindex` untuk browser, 404 untuk perayap WhatsApp); `htmlLimitedBots` tidak perlu diubah;
    - jalan pertama 3 test gagal karena locator test saya, bukan aplikasi;
    - catatan task 20 di `docs/testing/project-foundation.md`.

- [x] **21. Skrip kamar contoh simulasi**
  - `data/simulated/sample-room.json`: satu kamar dengan `dataSource` dan `statusSource` bernilai `simulated`, berlabel simulasi di dalam berkas. Kode `CONTOH-01`. Harga Rp750.000, ditetapkan pemilik repo sebagai data simulasi, bukan tarif Kost Umik Susi.
  - `web/scripts/seed-sample-room.ts` dan `npm run seed-sample-room`: menampilkan proyek yang dituju dan meminta konfirmasi; menulis kamar lewat repository dengan satu ID permintaan acak; mengolah satu foto lewat `photos` (EXIF dan lokasi GPS dibuang sebelum disimpan; berkas asli tidak diunggah) dan menyimpannya lewat `storage`; menandai kamar `verified`. Path foto diberikan saat skrip dijalankan. Berkas foto tidak di-commit kecuali pemilik repo menyatakan boleh.
  - Entri di `data/data-dictionary.md` untuk berkas simulasi itu.
  - Menjalankan modul bertanda `server-only` dari skrip **[belum terverifikasi]**. Skrip dijalankan dengan `tsx --conditions=react-server` (`tsx` devDependency versi persis; keputusan pemilik repo, 18 November 2026).
  - Entri foto ditambahkan lewat `addRoomPhoto` dari task 37, yang dikerjakan lebih dulu (keputusan pemilik repo, 18 November 2026).
  - Bukti: skrip dijalankan terhadap emulator; halaman `/kamar/CONTOH-01` menampilkan kamar dengan label simulasi dan foto.
  - Hasil 19 November 2026:
    - `data/simulated/sample-room.json`, `data/data-dictionary.md`, `web/scripts/seed-sample-room.ts`, `npm run seed-sample-room`;
    - **[belum terverifikasi]** terbukti: `tsx --conditions=react-server` memuat modul `server-only`; tanpa condition gagal;
    - `npm run test:all` lulus (unit 289, emulator 201); `npm run test:e2e` lulus (21), termasuk `/kamar/CONTOH-01` hasil skrip di layar 360 px dengan label simulasi dan foto;
    - foto tersimpan tanpa EXIF dan GPS; berkas asli tidak diunggah;
    - rincian [turunan], diterima pemilik repo 19 November 2026: penjaga emulator dan `demo-`, konfirmasi ketik `ya`, kode yang sudah ada tidak ditimpa;
    - catatan task 21 di `docs/testing/project-foundation.md`.
  - _Requirements: 6.20, 7.5, 18.4, 22.9_

- [x] **22. `web/Dockerfile`**
  - Build output standalone; `public` dan `.next/static` disalin; `HOSTNAME` dipasang `0.0.0.0`.
  - `sharp` dipasang di dalam build container lewat `npm ci`. `node_modules` lokal tidak pernah disalin: `.dockerignore` mengecualikan `node_modules`, `.next`, `.env`, dan berkas kunci. Tahap akhir image memuat `sharp` satu kali saat dibangun, supaya build gagal bila binernya tidak ikut.
  - Pastikan `sharp` berjalan di image Linux (keputusan pemilik repo, 18 November 2026). Temuan task 18: di Windows, `.next/standalone` hanya memuat berkas `.node` `sharp` tanpa libvips. `sharp` dan `@img` dimasukkan ke standalone lewat `outputFileTracingIncludes`; tahap akhir image memuat `sharp` dan membuat satu gambar. Buktinya di Linux baru ada di Cloud Build (task 23).
  - Docker lokal tidak dipasang, jadi image tidak dibangun di task ini. Kriteria di bawah dicatat "diuji lewat Cloud Build saat deploy"; hasilnya ditulis di task 23, setelah deploy benar-benar dijalankan.
  - Bukti di task ini: test statis atas isi `Dockerfile` dan `.dockerignore` (tidak ada `COPY` atas `node_modules`; `node_modules` dan `.env` dikecualikan), dan `npm run build` standalone di laptop selesai tanpa kredensial.
  - Task dicentang setelah bukti di atas lulus. Kriteria 20.1 sampai 20.4 baru dinyatakan terbukti setelah task 23.
  - Hasil 19 November 2026:
    - `web/Dockerfile`, `web/.dockerignore`, `outputFileTracingIncludes` untuk `sharp` dan `@img`, `tests/dockerfile.test.ts` (16 test);
    - `npm run test:all` lulus (unit 305, emulator 201); build tanpa kredensial lulus;
    - DLL libvips kini ikut ke `.next/standalone`, dan `sharp` jalan dari sana di Windows;
    - `npm run test:e2e`: jalan pertama dihentikan Claude Code karena memori laptop hampir habis, sebelum test pertama; jalan ulang atas permintaan pemilik repo lulus (21 test, kode keluar 0);
    - 20.1 sampai 20.4 dibuktikan lewat Cloud Build di task 23;
    - insiden: build tanpa kredensial sekali berjalan dengan telemetri Next.js aktif;
    - catatan task 22 di `docs/testing/project-foundation.md`.
  - _Requirements: 20.1, 20.2, 20.3, 20.4_

## B. Uji nyata

### Prasyarat manual (dikerjakan pemilik repo)

Task 23 tidak dimulai sebelum pemilik repo mengonfirmasi semua butir ini siap (22.8). Semuanya dijalankan pemilik repo sendiri. Perintah persis dan cara memeriksa tiap langkah ada di `docs/setup-gcp.md`. Kotak dicentang hanya atas konfirmasi pemilik repo: P1 sampai P5 dan Q1 sampai Q4 dikonfirmasi pada 18 November 2026; semua butir P1 sampai P5 dan Q1 sampai Q6 dikonfirmasi lagi siap pada 19 November 2026.

- [x] P1. Proyek Google Cloud tersedia. Dikonfirmasi pemilik repo 18 November 2026.
- [x] P2. Billing aktif pada proyek itu. Dikonfirmasi pemilik repo 18 November 2026.
- [x] P3. Budget alert terpasang. Dikonfirmasi pemilik repo 18 November 2026.
- [x] P4. Database Firestore (default) dibuat di `asia-southeast2`. Dikonfirmasi pemilik repo 18 November 2026.
- [x] P5. Login gcloud di laptop ini, termasuk Application Default Credentials untuk skrip kamar contoh. Dikonfirmasi pemilik repo 18 November 2026.
- [x] Q1. API yang dibutuhkan aktif: Cloud Run, Cloud Build, Artifact Registry, Firestore, Cloud Storage, Firebase. Dikonfirmasi pemilik repo 18 November 2026.
- [x] Q2. Bucket foto privat tersedia, dan namanya dipakai untuk `STORAGE_BUCKET`. Bucket Cloud Storage biasa, tidak ditautkan ke Firebase Storage. Dikonfirmasi pemilik repo 18 November 2026.
- [x] Q3. Service account `kost-web` dengan `roles/datastore.user` dan `roles/storage.objectUser` pada bucket foto. Tanpa berkas kunci. Dikonfirmasi pemilik repo 18 November 2026.
- [x] Q4. Nilai `FIREBASE_WEB_API_KEY` dan `FIREBASE_AUTH_DOMAIN`. Keduanya wajib saat mulai (2.2) walaupun login belum dipakai di irisan ini, jadi Firebase harus sudah ditambahkan ke proyek. Dikonfirmasi pemilik repo 18 November 2026.
- [x] Q5. Satu foto contoh yang boleh dipakai, untuk kamar contoh. Dikonfirmasi pemilik repo 19 November 2026: dipenuhi gambar buatan `data/simulated/foto-contoh.jpg` (bukan foto kamar asli), dibuat dengan `sharp` dari SVG dan di-commit.
- [x] Q6. HP dengan WhatsApp untuk pemeriksaan. Dikonfirmasi pemilik repo 19 November 2026.

### Task

- [x] **23. Uji nyata pratinjau tautan kamar di WhatsApp** **[nyata]**
  - Langkah a: catat tanggal pemilik repo mengonfirmasi P1 sampai P5 dan Q1 sampai Q6. Tanpa konfirmasi, task tidak dimulai dan dicatat "belum diuji".
  - Langkah b: minta persetujuan eksplisit untuk deploy dan untuk memasang rules. Tanpa persetujuan, task tidak dijalankan dan dicatat "belum diuji". Tiap perintah ditunjukkan lebih dulu.
  - Langkah c: pastikan aturan tolak-semua di `firestore.rules` berlaku di proyek itu, dengan memasangnya lewat firebase CLI lalu memeriksanya di konsol. Perilaku bawaan rules untuk database yang dibuat lewat gcloud **[belum terverifikasi]**, jadi langkah ini tidak dilewati.
  - Langkah d: deploy `kost-web` ke Cloud Run di `asia-southeast2`, memori 1 GiB, akses publik, service account `kost-web`, variabel wajib terisi, `ML_BASE_URL` kosong, tanpa variabel emulator. Image dibangun Cloud Build dari `web/Dockerfile`. Izin akun build di proyek baru **[belum terverifikasi]**; bila build ditolak karena izin, berhenti dan laporkan.
  - Langkah d2: catat hasil Cloud Build dan jalannya container sebagai bukti 20.1 sampai 20.4: build selesai tanpa kredensial, termasuk langkah yang memuat `sharp`; layanan menjawab `GET /health` dari luar pada `PORT` yang diberikan Cloud Run; berkas statis tersaji; isi image tanpa `.env`.
  - Langkah d3: jalankan `npm run seed-sample-room` terhadap proyek itu, setelah disetujui.
  - Langkah e: periksa layanan mulai dan `GET /health` menjawab 200; periksa daftar variabel layanan tidak memuat variabel emulator.
  - Langkah f (manusia): buka `/kamar/CONTOH-01` di HP lewat URL Cloud Run tanpa login. Ambil tangkapan layar.
  - Langkah g (manusia): bagikan tautan itu di WhatsApp. Periksa pratinjau menampilkan judul, harga, dan foto. Ambil tangkapan layar tanpa nomor telepon, nama kontak, atau isi percakapan pribadi.
  - Langkah h: ubah data kamar contoh, lalu minta halaman lagi. Halaman dan metadata di HTML berubah tanpa build ulang dan tanpa deploy ulang. Perubahan metadata diperiksa dari HTML, karena WhatsApp menyimpan pratinjau yang sudah pernah tampil.
  - Langkah i: catat di `docs/testing/` apa adanya: versi, perangkat, langkah, hasil yang diharapkan, hasil aktual, status, dan tangkapan layar. Hasil langkah f dan g ditulis hanya dari tangkapan layar yang diberikan pemilik repo.
  - Yang juga tercatat dari uji ini: `kost-web` membaca Firestore dan bucket tanpa berkas kunci. Ini hanya sebagian dari 20.8; sisanya tetap di spec 12.
  - Setelah uji, layanan dibiarkan berjalan atau dihapus menurut keputusan pemilik repo. Penghapusan butuh persetujuan.
  - Keputusan pemilik repo, 19 November 2026:
    - langkah a: P1 sampai P5 dan Q1 sampai Q6 dikonfirmasi siap;
    - langkah b: disetujui Cloud Build dan deploy `kost-web` (termasuk satu pembaruan layanan untuk `PUBLIC_BASE_URL`), pengisian kamar contoh (d3), dan pengubahan data kamar contoh (h);
    - langkah c: rules Firestore sudah dipasang 18 November 2026; pemilik repo memeriksa tab Rules di konsol dan isinya menolak semua akses. Rules tidak dipasang ulang;
    - d3 dijalankan pemilik repo sendiri di jendela PowerShell terpisah, karena skrip meminta konfirmasi ketik;
    - `KOST_ADDRESS` "Surabaya (alamat contoh)"; `WHATSAPP_NUMBER`, `KOST_MAP_LAT`, dan `KOST_MAP_LNG` kosong (opsional);
    - layanan dibiarkan berjalan setelah uji.
  - `web/.gcloudignore` **[turunan]** supaya unggahan sumber tidak memuat `node_modules`, `.next`, `.env`, atau berkas kunci.
  - Hasil 19 November 2026, rinciannya di `docs/testing/project-foundation.md`, bagian task 23:
    - d dan d2: build `6b5a760c-b74a-4975-83f0-1ac6638aa6bd` SUCCESS, revisi `kost-web-00001-kl2`, paling banyak 2 instans. 20.1 sampai 20.4 terbukti lewat Cloud Build: `npm ci` dan `next build` tanpa kredensial, langkah `sharp ok`, `/health` 200 dari luar pada `PORT` Cloud Run, berkas statis 200, unggahan sumber tanpa `.env`;
    - d3 dijalankan pemilik repo; e lulus;
    - f lulus; g lulus pada percobaan 10.11 (judul, harga, dan foto tampil). Percobaan 10.08 terkirim tanpa pratinjau walaupun server menjawab 200; dicatat di Risks `design.md` sebagai pengetahuan, penyebab **[belum terverifikasi]**;
    - h lulus: Rp775.000 tampil di halaman dan metadata tanpa build atau deploy ulang, lalu dikembalikan ke Rp750.000;
    - tangkapan layar di `docs/testing/task-23/`;
    - `npm run test:all` lulus sesudah langkah h: unit 16 berkas, 315 test; emulator 12 berkas, 201 test. Percobaan pertama terhenti di tengah uji emulator karena memori laptop menipis, lalu diulang atas permintaan pemilik repo.
  - _Requirements: 3.7, 20.1, 20.2, 20.3, 20.4, 22.1, 22.2, 22.3, 22.4, 22.5, 22.6, 22.7, 22.8, 22.9, 22.10, 22.11_

### Gerbang

Bila pratinjau di langkah g tidak menampilkan judul, harga, atau foto, atau data yang diubah di langkah h tidak tampil tanpa build ulang: berhenti, catat hasilnya, dan laporkan. Task 24 dan seterusnya tidak dikerjakan sampai pemilik repo memutuskan kelanjutannya (22.10).

### Temuan uji nyata

Ditambahkan atas keputusan pemilik repo, 19 November 2026. Dikerjakan setelah task 23 dan sebelum task 24.

- [x] **60. Peringatan `MaxListenersExceededWarning` di route foto**
  - Temuan task 23: di log Cloud Run, setiap permintaan `/foto/...` diikuti `MaxListenersExceededWarning: Possible EventEmitter memory leak detected. 11 error/close listeners`. Jawabannya tetap 200.
  - Cari penyebabnya di route `web/app/foto/[...path]/route.ts` atau di modul batas waktu (`web/lib/server/deadline.ts`, `web/lib/server/storage.ts`).
  - Buat test yang memperlihatkan peringatan itu sebelum diperbaiki, lalu perbaiki. Test tetap lulus sesudahnya dan peringatan tidak muncul lagi.
  - Perilaku route tidak berubah: status, header, dan body tetap sesuai 12.1 dan 12.7, dan batas waktu Storage tetap sesuai 5.9.
  - Diubah pemilik repo, 19 November 2026, sesudah penyebabnya ditemukan di pustaka (pilihan 2):
    - peringatan diterima sebagai perilaku pustaka, tanpa perubahan dependensi dan tanpa `setMaxListeners`;
    - test memastikan tidak ada pendengar yang tertinggal antarpermintaan, sebagai ganti test "peringatan tidak muncul";
    - dua pengukuran heap di emulator, dengan aturan keputusan A, B, atau C dari pemilik repo;
    - catatan di Risks `design.md` dan draf laporan untuk pemelihara, tidak dikirim.
  - Hasil 19 November 2026, rinciannya di `docs/testing/project-foundation.md`, bagian task 60:
    - penyebab: pada body respons `node-fetch` untuk satu unduhan, `node-fetch` (5), `teeny-request` (3), dan `@google-cloud/storage` 8.4.0 (3) memasang 11 pendengar `error` dan 11 `close`. Pendengar itu hilang bersama stream-nya. Kode kita memanggil `createReadStream()` sekali per permintaan;
    - heap, foto 512 KB: 520 permintaan, 43,98 menjadi 41,16 MB. 3.000 permintaan: 41,22 MB di +500 menjadi 41,42 MB di +3.000, mendatar tetapi naik di setiap titik;
    - heap, objek 64 byte: 45,09 menjadi 41,33 MB;
    - menurut aturan pemilik repo berlaku keputusan C. Kesimpulan "perilaku pustaka, bukan kebocoran" **[belum terverifikasi]**, dan pemantauan memori `kost-web` setelah demo dibawa ke spec `gcp-deployment`;
    - `web/tests/emulator/photo-route-listeners.test.ts` lulus, dan peringatannya tetap tercetak. Percobaan negatif dengan pendengar `process` tambahan gagal (14 menjadi 34);
    - reproduksi minimal hanya dengan `@google-cloud/storage`: 6 peringatan untuk 512 KB, 0 untuk 64 byte. Draf `docs/testing/draf-laporan-google-cloud-storage.md` belum dikirim;
    - `npm run test:all` lulus: unit 16 berkas, 315 test; emulator 13 berkas, 202 test. Dependensi dan layanan tidak berubah.
  - _Requirements: 5.9, 12.1, 12.7_

## C. Sesi pengelola dan aksi

- [x] **24. Akun pengelola untuk test dan `createSession`**
  - Pembantu test yang membuat akun dengan dan tanpa claim `admin` di emulator Authentication. Tidak ada kata sandi sungguhan di repo.
  - `web/lib/server/auth.ts`, `createSession`: memverifikasi ID token; menolak login lebih dari 5 menit lalu; menolak akun tanpa claim `admin`; membuat cookie `__session` (`HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, 7 hari). Firebase Authentication tidak terjangkau atau tidak menjawab dalam 10 detik (T22) menjadi `SERVICE_UNAVAILABLE` tanpa cookie.
  - Test terhadap emulator untuk tiap cabang, termasuk Authentication yang tidak menjawab.
  - Percobaan negatif: pemeriksaan claim `admin`, pemeriksaan waktu login, dan atribut `Secure` diubah sementara; test terkait harus gagal.
  - Hasil 19 November 2026, rinciannya di `docs/testing/project-foundation.md`, bagian task 24:
    - `auth.ts` dengan `createSession` dan `authCall`; pembantu akun test dan Authentication yang tidak terjangkau;
    - 12 test emulator dan 19 test unit lulus;
    - percobaan negatif: claim dihapus (2 test gagal), waktu login dihapus (1 gagal), `secure: false` (1 gagal); semuanya dikembalikan dengan `diff` kosong;
    - `npm run test:all`: percobaan pertama gagal 1 test lama di `storage-unreachable.test.ts`, terukur 9,9 detik terhadap batas bawah 9,9 detik, dan test itu tidak tersentuh task ini. Percobaan kedua lulus: unit 17 berkas, 334 test; emulator 14 berkas, 214 test;
    - 8.14 (tanda tangan palsu) tetap belum diuji: emulator menerima token tanpa tanda tangan.
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.16, 21.4_

- [x] **25. `getSession`, `requireAdmin`, dan `destroySession`**
  - `getSession` memverifikasi cookie, pencabutan, dan claim `admin`, dan mengembalikan tiga hasil: sesi sah, tanpa sesi yang sah, sesi tidak bisa diperiksa.
  - `destroySession` mencabut token pengguna dan menghapus cookie. Bila pencabutan gagal atau melewati batas waktu, cookie tetap dihapus, kegagalan dicatat di log tanpa data pribadi, dan hasilnya menyebut keluar hanya berhasil di perangkat ini (8.17, T24).
  - `requireAdmin` untuk halaman: tanpa sesi sah dialihkan ke `/pengelola/masuk`; sesi tidak bisa diperiksa menjadi `SERVICE_UNAVAILABLE`. Halaman 503 sungguhan dibuktikan di task 32.
  - Test: tiga hasil itu; cookie rusak, dari proyek lain, kedaluwarsa, dicabut, akun dinonaktifkan atau dihapus, dan claim yang dicabut; cookie yang dibuat sebelum keluar ditolak; keluar saat Authentication tidak terjangkau atau tidak menjawab. Argumen pemeriksaan pencabutan dijaga test unit, karena emulator selalu memeriksa pencabutan.
  - Percobaan negatif: pemeriksaan claim dihapus, verifikasi cookie diganti dengan pembacaan isi tanpa verifikasi, dan pencabutan dilewati; test terkait harus gagal.
  - Hasil 19 November 2026, rinciannya di `docs/testing/project-foundation.md`, bagian task 25:
    - 18 test emulator dan 23 test unit lulus. Claim yang dicabut sesudah login tetap sah sampai token dicabut, sesuai Risks;
    - percobaan negatif:
      - claim dihapus: 1 gagal;
      - cookie dibaca tanpa verifikasi: 12 dari 18 gagal;
      - pencabutan dilewati: 3 gagal;
      - `checkRevoked: false`: hanya test unit yang gagal, karena emulator selalu memeriksa pencabutan;
      - semuanya dikembalikan dengan `diff` kosong;
    - `npm run test:all` lulus: unit 17 berkas, 338 test; emulator 15 berkas, 232 test.
  - _Requirements: 8.6, 8.7, 8.8, 8.17_

- [x] **26. `adminAction()`**
  - `web/lib/server/admin-action.ts`: memeriksa sesi, memvalidasi masukan dengan skema Zod, menjalankan `handler`, lalu memanggil `revalidate`. Hasil selalu satu bentuk.
  - Test: tanpa cookie; cookie tidak sah atau dicabut (cookie dihapus); akun tanpa claim (cookie dihapus, T23); masukan tidak sah; `handler` melempar error (tanpa stack trace, token, atau isi cookie); sesi tidak bisa diperiksa karena Authentication tidak terjangkau atau tidak menjawab (`SERVICE_UNAVAILABLE`, cookie tidak dihapus). Di tiap kegagalan `handler` tidak dijalankan dan isi emulator tidak berubah.
  - Pemanggilan `revalidate` memakai fungsi dari task 36; sampai task itu selesai, test memakai tiruan. `revalidate` menjadi parameter ketiga `adminAction()`.
  - Percobaan negatif: pemeriksaan sesi dilewati, cookie juga dihapus saat sesi tidak bisa diperiksa, dan pesan error asli dimasukkan ke hasil; test terkait harus gagal.
  - Hasil 19 November 2026, rinciannya di `docs/testing/project-foundation.md`, bagian task 26:
    - `admin-action.ts` dan `emulatorContents()`; 12 test emulator lulus;
    - percobaan negatif:
      - sesi dilewati: 9 dari 12 gagal, handler berjalan;
      - cookie dihapus saat tidak bisa diperiksa: 2 gagal;
      - pesan asli bocor: 1 gagal;
      - semuanya dikembalikan dengan `diff` kosong;
    - `npm run test:all` lulus: unit 17 berkas, 338 test; emulator 16 berkas, 244 test.
  - Tambahan 20 November 2026 (pemilik repo, atas laporan task 28 sampai 30): tipe hasil `adminAction()` membolehkan aksi tanpa masukan dipanggil tanpa argumen, dan tetap mewajibkan argumen bagi aksi yang butuh masukan (9.19). Dijaga `tests/admin-action-types.test.ts`, yang mengompilasi `tests/types/admin-action-calls.ts`. Percobaan negatif: tipe selalu opsional (gagal: `@ts-expect-error` tak terpakai) dan selalu wajib (gagal: 3 panggilan tanpa argumen); dikembalikan dengan `diff` kosong. `npm run test:all` lulus: unit 20 berkas, 362 test; emulator 20 berkas, 290 test.
  - _Requirements: 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 9.9, 9.15, 9.19_

- [x] **27. `requireAdminRequest()`**
  - Untuk route handler pengelola: tanpa header `Origin` atau `Origin` tidak cocok dijawab 403 sebelum sesi diperiksa; tanpa sesi sah 401, dengan cookie yang tidak sah dihapus (T23); sesi tidak bisa diperiksa 503, tanpa menyentuh cookie. Body dalam bentuk error kontrak.
  - Test untuk tiap cabang dan urutannya.
  - Percobaan negatif: sesi diperiksa sebelum `Origin`, dan permintaan tanpa `Origin` diterima; test terkait harus gagal.
  - Hasil 19 November 2026, rinciannya di `docs/testing/project-foundation.md`, bagian task 27:
    - `requireAdminRequest` di `admin-action.ts`. Host pembanding `Origin` diambil dari header `Host`, dengan cadangan `request.url` **[turunan]**;
    - 14 test emulator lulus, termasuk 403 tanpa memanggil Authentication saat Authentication mati;
    - percobaan negatif: urutan dibalik (1 gagal, 503 bukan 403), tanpa `Origin` diterima (1 gagal, 401 bukan 403); dikembalikan dengan `diff` kosong;
    - `npm run test:all` lulus: unit 17 berkas, 338 test; emulator 17 berkas, 258 test.
  - _Requirements: 9.13, 9.14, 9.16_

- [x] **28. Aksi tukar token**
  - `web/app/pengelola/masuk/actions.ts`: `exchangeIdToken(idToken)` menerima ID token, memanggil `createSession`, memasang cookie, dan mengalihkan ke `/pengelola`. Satu-satunya aksi di luar `adminAction()`. Masukan yang bukan string, kosong, atau lebih dari 8.192 karakter ditolak tanpa menghubungi Authentication (T27).
  - Halaman dan form masuk tetap milik spec `admin-auth`.
  - Test: ID token dari emulator ditukar menjadi cookie. Setiap penolakan tidak memasang cookie: token sampah, token proyek lain, akun tanpa claim, login lebih dari 5 menit lalu, masukan tidak sah, serta Authentication tidak terjangkau atau tidak menjawab.
  - Percobaan negatif: cookie dibuat tanpa `createSession`, `SERVICE_UNAVAILABLE` diubah menjadi `UNAUTHENTICATED`, dan pengalihan dihapus; test terkait harus gagal.
  - Bukti lewat build: halaman dan spec Playwright sementara memanggil aksi lewat server hasil `next build`, lalu dibuang dari repo.
  - Hasil 20 November 2026, rinciannya di `docs/testing/project-foundation.md`, bagian task 28:
    - `exchangeIdToken` di `masuk/actions.ts`; 13 test emulator lulus;
    - percobaan negatif: tanpa `createSession` (7 gagal), `SERVICE_UNAVAILABLE` diubah (2 gagal), tanpa pengalihan (1 gagal); semuanya dikembalikan dengan `diff` kosong;
    - lewat build sungguhan: cookie `__session` terpasang di Chromium dengan `HttpOnly`, `Secure`, dan `SameSite=Lax`, dan URL menjadi `/pengelola`; akun tanpa claim ditolak tanpa cookie. Probe dihapus dari repo;
    - `npm run test:all` lulus: unit 17 berkas, 338 test; emulator 18 berkas, 271 test.
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.16_

- [x] **29. Aksi keluar di `actions.ts` panel**
  - `web/app/pengelola/(panel)/actions.ts`: aksi keluar `signOut` sebagai hasil `adminAction()` dengan opsi `signOutWhenAuthUnavailable` (T25). Aksi ini mencabut token, menghapus cookie, dan mengalihkan ke `/pengelola/masuk`. Bila pencabutan gagal, atau sesi tidak bisa diperiksa, aksi mengalihkan ke `/pengelola/masuk?keluar=perangkat-ini`.
  - `adminAction()` meneruskan `redirect()` dari `handler` (T28). `web/lib/sign-out-notice.ts` mengenali parameter `keluar` (T26).
  - Test: keluar sah dan cookie lama ditolak; pencabutan gagal; Authentication tidak terjangkau atau diam (cookie dihapus, `handler` tidak jalan); tanpa sesi sah seperti aksi lain; nilai parameter yang tidak dikenal diabaikan.
  - Percobaan negatif: `unstable_rethrow` dihapus, pencabutan dilewati, cabang opsi menjalankan `handler` atau tidak menghapus cookie, dan fungsi pesan memantulkan masukan; test terkait harus gagal.
  - Pola mengekspor hasil pembungkus dari berkas `'use server'` **[belum terverifikasi]**. Dibuktikan di task ini lewat build dan pemanggilan aksi; bila tidak berjalan, task berhenti dan dilaporkan.
  - Hasil 20 November 2026, rinciannya di `docs/testing/project-foundation.md`, bagian task 29:
    - `signOut`, opsi `signOutWhenAuthUnavailable`, `unstable_rethrow`, catatan `adminActionOptions`, dan `sign-out-notice.ts`;
    - 8 test keluar dan 6 test `adminAction` baru di emulator, serta 14 test unit pesan keluar, semuanya lulus;
    - percobaan negatif: tanpa `unstable_rethrow` (5 gagal), tanpa `destroySession` (3 gagal), hanya hapus cookie tanpa cabut (2 gagal), opsi tidak menghapus cookie (3 gagal), opsi menjalankan handler (3 gagal), pesan memantulkan masukan (7 gagal); semuanya dikembalikan dengan `diff` kosong;
    - pola `'use server'` terbukti di `next build` lokal: keluar lewat tombol dan form mencabut token, menghapus `__session`, dan membuka `/pengelola/masuk`. Di Cloud Run belum dicoba. Probe dihapus;
    - `npm run test:all` lulus: unit 18 berkas, 352 test; emulator 19 berkas, 285 test.
  - _Requirements: 8.6, 8.17, 8.18, 9.1, 9.2, 9.17, 9.18_

- [x] **30. Test penjaga semua aksi panel**
  - Test yang menemukan sendiri setiap berkas `actions.ts` di bawah `web/app/pengelola/(panel)/`, memanggil setiap ekspornya tanpa cookie, dengan cookie tidak sah, dan dengan akun tanpa claim `admin`, lalu memastikan hasilnya `UNAUTHENTICATED` dan isi Firestore serta Storage di emulator tidak berubah.
  - Test gagal bila ada ekspor yang bukan hasil `adminAction()`, ada `'use server'` di luar dua tempat yang diizinkan, atau opsi `signOutWhenAuthUnavailable` dipakai aksi selain `signOut`.
  - Bukti tambahan: aksi percobaan tanpa pembungkus (di berkas yang ada dan di berkas `actions.ts` baru di subfolder), aksi lain yang memakai opsi keluar, dan `'use server'` di berkas lain. Test harus gagal untuk masing-masing, lalu perubahan itu dibuang.
  - Hasil 20 November 2026, rinciannya di `docs/testing/project-foundation.md`, bagian task 30:
    - `tests/helpers/panel-actions.ts`, test unit `panel-actions-guard.test.ts` (6 test), dan test emulator `panel-actions.test.ts` (4 test untuk satu ekspor, `signOut`); semuanya lulus;
    - percobaan negatif:
      - aksi tanpa pembungkus: unit 1 gagal, emulator 3 gagal;
      - aksi tanpa pembungkus yang meniru hasil `UNAUTHENTICATED`: emulator 3 gagal, karena isi emulator berubah;
      - aksi lain dengan opsi keluar: 1 gagal;
      - `'use server'` di berkas lain, juga di dalam badan fungsi: 1 gagal untuk masing-masing;
      - `actions.ts` baru di subfolder: unit 1 gagal, emulator 3 gagal, dan berkasnya ditemukan tanpa mengubah test;
      - semua dikembalikan atau dihapus;
    - `npm run test:all` lulus: unit 19 berkas, 358 test; emulator 20 berkas, 289 test.
  - Tambahan 20 November 2026 (pemilik repo): aksi yang mengubah data lalu mengalihkan dari `handler` membuat test gagal. Diterapkan sebagai "hanya `signOut` yang boleh mengalihkan" (9.11):
    - unit: setiap ekspor harus berbentuk `export const NAMA = adminAction(...)`, lalu `handler` dan fungsi di berkas yang sama dipindai untuk `redirect` dan `permanentRedirect` (3 test baru);
    - emulator: keadaan keempat, sesi admin sah tanpa masukan; pengalihan hanya boleh dari `signOut` dan tanpa perubahan isi emulator (1 test baru per ekspor);
    - percobaan negatif:
      - aksi yang menulis `rooms/PENJAGA-01` lalu `redirect()`: unit 1 gagal, emulator 1 gagal;
      - aksi yang sama, mengalihkan lewat fungsi di modul lain: unit lulus, emulator 1 gagal, sebagai bukti batas pemindaian statis;
      - aksi itu dimasukkan ke daftar izin: emulator tetap gagal karena isi Firestore berubah;
      - semuanya dikembalikan dengan `diff` kosong atau dihapus;
    - batas yang tersisa: pengalihan lewat modul lain dari aksi yang skemanya menolak `undefined` tidak tertangkap;
    - `npm run test:all` lulus: unit 20 berkas, 362 test; emulator 20 berkas, 290 test.
  - _Requirements: 9.10, 9.11, 9.12, 9.17_

- [x] **31. `proxy.ts`**
  - Mengalihkan permintaan GET dan HEAD ke `/pengelola/...` selain `/pengelola/masuk` yang tidak membawa cookie `__session` (T29). Matcher `/pengelola/:path*`, jadi tidak dipasang pada `/api/...`. Tidak memeriksa isi cookie dan tidak memanggil Firebase.
  - Test unit: pengalihan 307; `/pengelola/masuk` tidak dialihkan; permintaan dengan cookie dan POST tanpa cookie diteruskan; matcher tidak cocok dengan `/api/...`, halaman publik, dan `/pengelolaan`; `proxy.ts` tidak mengimpor modul sesi.
  - Test Playwright pada server hasil build: pengalihan tanpa cookie; `/api/...` dan `/pengelola/masuk` tidak dialihkan.
  - Percobaan negatif: matcher mencakup `/api/...`, pengecualian `/pengelola/masuk` dihapus, pemeriksaan cookie dihapus, dan syarat metode dihapus; test terkait harus gagal.
  - Hasil 20 November 2026, rinciannya di `docs/testing/project-foundation.md`, bagian task 31:
    - `web/proxy.ts`, dan `web/lib/panel-routes.ts` untuk nama cookie dan path yang dipakai bersama `auth.ts`;
    - 33 test unit lulus; 4 test Playwright lulus pada server hasil build, dengan `Location` relatif `/pengelola/masuk`; seluruh e2e 25 lulus;
    - percobaan negatif: matcher dengan `/api` (3 gagal), tanpa pengecualian halaman masuk (3 gagal), tanpa pemeriksaan cookie (1 gagal), tanpa syarat metode (4 gagal); dikembalikan dengan `diff` kosong;
    - `npm run test:all`: percobaan pertama gagal 3 test emulator lama (`seed-sample-room` 2, `rooms-unreachable` 1) karena laptop masuk Modern Standby di tengah uji, terlihat di log sistem. Percobaan kedua, dengan laptop ditahan bangun selama uji, lulus: unit 21 berkas, 395 test; emulator 20 berkas, 290 test.
  - _Requirements: 8.10, 8.11_

- [x] **32. Halaman panel minimal dan halaman gagal**
  - `web/app/pengelola/(panel)/page.tsx` sebagai kerangka yang memakai `AdminGate` (`web/components/panel/admin-gate.tsx`), yang memanggil `requireAdmin()` sebelum isi dirender (diterima pemilik repo). Isinya tetap milik spec `room-dashboard`. Layout `(panel)` hanya memasang `noindex`.
  - Tanpa sesi sah: dialihkan ke `/pengelola/masuk`. Sesi tidak bisa diperiksa: halaman gagal berisi pesan coba lagi, tanpa data panel apa pun termasuk nama atau email, tanpa pengalihan, dan tanpa menghapus cookie. Statusnya 200, bukan 503, karena Cache Components (8.9; pemilik repo, 20 November 2026). Halaman panel, termasuk halaman gagal, dikirim dengan `Cache-Control` yang memuat `no-store` (8.19).
  - Test unit: setiap `page.tsx` panel memakai `AdminGate`.
  - Test Playwright: tanpa cookie; cookie palsu yang lolos `proxy.ts`; akun tanpa claim; sesi sah; Firebase Authentication dibuat tidak terjangkau. Status dan `Cache-Control` diperiksa di setiap keadaan yang merender halaman panel.
  - Percobaan negatif: halaman tanpa `AdminGate`, `AdminGate` yang mengalihkan saat sesi tidak bisa diperiksa, dan halaman gagal yang menampilkan email; test terkait harus gagal.
  - Hasil 20 November 2026, rinciannya di `docs/testing/project-foundation.md`, bagian task 32:
    - `AdminGate`, layout `(panel)` dengan `noindex`, dan `page.tsx`. `AdminGate` memanggil `connection()` lebih dulu; tanpa itu server mencatat `blocking-prerender-current-time` di setiap permintaan `/pengelola`;
    - 3 test unit dan 5 test Playwright lulus. Server ketiga di port 3102 memakai Authentication yang tidak terjangkau. Seluruh e2e: 30 lulus;
    - terukur: halaman gagal berstatus 200, `Cache-Control` di setiap keadaan memuat `no-store`, dan pengalihan dengan cookie palsu terjadi di browser sesudah respons 200;
    - percobaan negatif:
      - tanpa `AdminGate`: unit 1 gagal, e2e 3 gagal;
      - `AdminGate` mengalihkan saat sesi tidak bisa diperiksa: e2e 1 gagal;
      - halaman gagal menampilkan email dari isi cookie: e2e 1 gagal;
      - tambahan: `Cache-Control: public, max-age=600` di `next.config.ts`: e2e 3 gagal;
      - semuanya dikembalikan dengan `diff` kosong;
    - temuan: dugaan di rencana bahwa `no-store` hilang bila halaman tanpa `AdminGate` tidak terbukti. Halaman tetap ◐ karena layout akar dinamis, jadi `no-store` berasal dari Next.js untuk semua halaman dinamis;
    - `npm run test:all` lulus: unit 22 berkas, 398 test; emulator 20 berkas, 290 test.
  - _Requirements: 8.5, 8.9, 8.19_

- [x] **33. Skrip `create-admin`**
  - `web/scripts/create-admin.ts` dan `npm run create-admin`, dengan pola skrip kamar contoh:
    - tidak menerima argumen;
    - mencetak tujuan lebih dulu;
    - email diketik saat berjalan;
    - konfirmasi dengan mengetik "ya";
    - membuat akun tanpa kata sandi bila belum ada;
    - memasang claim `admin` dengan claim lain dipertahankan;
    - meminta Firebase mengirim email atur kata sandi bila akun belum punya kata sandi (T30, T31).
  - Tidak pernah mencetak kata sandi, token, kode, tautan, email, atau uid, dan tidak menulis ke berkas.
  - Test terhadap emulator:
    - akun baru, dengan email terkirim di emulator;
    - akun yang sudah ada tidak digandakan;
    - akun yang sudah punya kata sandi tidak dikirimi email;
    - konfirmasi ditolak;
    - email tidak sah;
    - argumen ditolak tanpa dicetak;
    - variabel emulator dengan proyek bukan `demo-`;
    - Authentication tidak terjangkau;
    - pernyataan "menulis ke emulator" tampil;
    - tujuan proyek sungguhan hanya sampai konfirmasi ditolak, tanpa kredensial yang bisa dipakai.
  - Percobaan negatif: konfirmasi dilewati, tautan dicetak, email diterima dari argumen, dan akun dibuat tanpa dicari lebih dulu; test terkait harus gagal.
  - Menjalankan skrip ke proyek sungguhan menunggu persetujuan pemilik repo di spec `gcp-deployment` (10.9).
  - Hasil 20 November 2026, rinciannya di `docs/testing/project-foundation.md`, bagian task 33:
    - `scripts/create-admin.ts` dan `npm run create-admin`. `authCall`, `isInvalidAuthError`, dan `AUTH_TIMEOUT_MS` dipindah ke `lib/server/auth-call.ts`, karena `auth.ts` memuat `next/headers` dan `next/navigation`, yang gagal dimuat skrip di luar Next.js; `auth.ts` mengekspor ulang ketiganya;
    - 11 test emulator lulus. Terlihat di emulator: akun yang dibuat tanpa kata sandi tidak punya penyedia `password`, dan satu kode `PASSWORD_RESET` tercatat per pengiriman;
    - percobaan negatif:
      - konfirmasi dilewati: 2 gagal;
      - tautan dari `generatePasswordResetLink` dicetak: 3 gagal, termasuk pemeriksaan cetak;
      - uid dicetak: 2 gagal;
      - email diterima dari argumen: 1 gagal;
      - akun dibuat tanpa dicari: 3 gagal;
      - semuanya dikembalikan dengan `diff` kosong;
    - tidak ada perintah ke proyek sungguhan. Test tujuan sungguhan berhenti di konfirmasi, tanpa kredensial yang bisa dipakai;
    - `npm run test:all` lulus: unit 22 berkas, 398 test; emulator 21 berkas, 301 test.
  - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.10_

- [x] **Tambahan 20 November 2026: batas waktu pendek di test** (permintaan pemilik repo, sebelum task 34)
  - Ukur durasi tiap berkas test emulator lebih dulu.
  - Batas waktu bisa dipendekkan khusus di test lewat satu skala (T32). Nilai produksi Firestore 10/15 detik, Storage 10/30 detik, dan Authentication 10 detik tidak berubah dan tetap dijaga test nilainya.
  - Percobaan negatif: batas pendek yang tidak pernah tercapai, batas pendek yang tidak dipasang, dan skala yang tidak dijaga `NODE_ENV`.
  - Hasil 20 November 2026, rinciannya di `docs/testing/project-foundation.md`, bagian "Percepatan `npm run test:all`":
    - `effectiveTimeoutMs` di `lib/server/deadline.ts`, helper `tests/helpers/short-deadlines.ts`, dan 16 test unit di `tests/deadline-scale.test.ts`. Sembilan berkas test emulator memakai batas pendek;
    - sembilan berkas yang menunggu batas waktu turun dari 242,6 detik menjadi 14,9 detik. `npm run test:all` turun dari 6,7 menjadi 4,7 menit. Dua berkas yang menyalakan proses `tsx` lebih lambat pada run sesudah, sebabnya belum terverifikasi;
    - percobaan negatif:
      - skala 1000 di helper: 11 test kena batas waktu test 30 detik;
      - variabel tidak dipasang: 13 gagal di batas atas;
      - tanpa pemeriksaan `NODE_ENV`: 3 test unit gagal;
    - `npm run test:all` lulus: unit 23 berkas, 414 test; emulator 21 berkas, 301 test.
  - _Requirements: 21.9_

## D. Repository lanjutan dan revalidasi

- [x] **34. Repository: ubah status dan nonaktifkan**
  - Ubah status menulis `status` dan `statusUpdatedAt` dalam satu penulisan. Nonaktifkan mengisi `isActive` dengan `false` dan mempertahankan dokumen.
  - Test statis: repository tidak punya operasi yang mengubah kode kamar atau menghapus dokumen kamar.
  - Hasil 20 November 2026, rinciannya di `docs/testing/project-foundation.md`, bagian task 34:
    - `setRoomStatus` dan `deactivateRoom` di `lib/server/rooms.ts`, masing-masing satu `update()` (T33 sampai T35 **[turunan]**);
    - 21 test emulator di `rooms-status.test.ts`, 2 test tidak terjangkau, dan 6 test statis di `tests/rooms-repository-guard.test.ts`;
    - percobaan negatif:
      - `deleteRoom` dan `renameRoom`: statis 3 gagal;
      - tanpa `statusUpdatedAt`: 2 gagal;
      - nonaktifkan dengan `delete()`: emulator 3 dan statis 1 gagal;
      - `set` dengan `merge`: emulator 1 dan statis 1 gagal;
      - semuanya dikembalikan dengan `diff` kosong;
    - `npm run test:all` lulus dalam 4,5 menit: unit 24 berkas, 420 test; emulator 22 berkas, 324 test.
  - _Requirements: 6.13, 6.15, 6.16, 6.17_

- [x] **35. Daftar kamar pengelola dan ringkasan dashboard**
  - Fungsi daftar semua kamar dalam bentuk pengelola, dan ringkasan yang dihitung dari pembacaan koleksi yang sama: total kamar aktif termasuk draf, jumlah per status, dan jumlah draf sebagai angka terpisah.
  - Test: jumlah per status bila dijumlahkan sama dengan total; total dikurangi draf sama dengan jumlah `listPublicRooms` dari isi koleksi yang sama; kamar tidak aktif tidak dihitung.
  - Hasil 20 November 2026, rinciannya di `docs/testing/project-foundation.md`, bagian task 35:
    - `listAdminRooms`, `summarizeRooms`, dan `getRoomSummary` di `lib/server/rooms.ts`. Ketiganya dan `listPublicRooms` berangkat dari satu fungsi baca koleksi (T36 dan T37 **[turunan]**);
    - 9 test unit, 7 test emulator, dan 2 test tidak terjangkau;
    - percobaan negatif:
      - kamar tidak aktif ikut dihitung: 7 gagal;
      - draf tidak di `total`: 6 gagal;
      - daftar tanpa kamar tidak aktif: 2 gagal;
      - `unconfirmed` tidak dihitung: 7 gagal;
      - semuanya dikembalikan dengan `diff` kosong;
    - `npm run test:all` lulus: unit 25 berkas, 429 test; emulator 23 berkas, 333 test.
  - _Requirements: 7.7, 7.8, 7.10_

- [x] **36. Modul `revalidate`**
  - Satu fungsi yang menjalankan `revalidatePath` untuk katalog, halaman kamar yang berubah, dan halaman pengelola. Dipakai `adminAction()`.
  - Test: path yang direvalidasi untuk satu kode kamar.
  - Hasil 20 November 2026, rinciannya di `docs/testing/project-foundation.md`, bagian task 36:
    - `revalidateRoomPages` dan `revalidateAfterRoomChange` di `lib/server/revalidate.ts`. Path-nya `/`, `/kamar/{code}` yang dirapikan, dan `/pengelola` sebagai layout (T38 **[turunan]**);
    - "Dipakai `adminAction()`" ditegakkan test penjaga: setiap aksi panel selain `signOut` harus memberi fungsi dari modul ini (T39 **[turunan]**). Belum ada aksi simpan; yang pertama datang dari spec `room-management`;
    - 9 test unit dan 1 test penjaga;
    - percobaan negatif:
      - path kamar dibuang: 3 gagal;
      - panel tanpa `layout`: 8 gagal;
      - aksi baru dengan fungsi revalidasi lokal: penjaga 1 gagal. Kontrol dengan fungsi modul: lulus;
      - semuanya dikembalikan dengan `diff` kosong;
    - `npm run test:all` lulus: unit 26 berkas, 439 test; emulator 23 berkas, 333 test.
  - _Requirements: 9.7, 17.1_

## E. Unggah foto

- [x] **37. Repository: tambah foto dengan batas 8**
  - Dikerjakan sebelum task 21, karena skrip kamar contoh menambah fotonya lewat fungsi ini (keputusan pemilik repo, 18 November 2026).
  - Fungsi yang menambahkan entri foto ber-ID acak ke dokumen kamar dalam transaksi yang memeriksa batas 8.
  - Test: foto ke-9 ditolak; dua penambahan bersamaan pada kamar dengan 7 foto menghasilkan paling banyak 8.
  - Hasil 19 November 2026:
    - `addRoomPhoto` di `lib/server/rooms.ts`, `photoEntrySchema` di `lib/schemas/photo.ts`, `newPhotoId` di `lib/server/photo-files.ts`;
    - `npm run test:all` lulus (unit 285, emulator 194); `npm run test:e2e` lulus (20);
    - dua tambahan bersamaan pada kamar dengan 7 foto menghasilkan tepat 8; ke port tertutup gagal setelah 15,0 detik;
    - rincian [turunan], diterima pemilik repo 19 November 2026: ID UUID versi 4, `id` yang sama dianggap selesai, wording pesan batas;
    - catatan task 37 di `docs/testing/project-foundation.md`.
  - _Requirements: 11.6, 11.12_

- [x] **38. Route unggah: pemeriksaan dan kode error**
  - `web/app/api/admin/rooms/[code]/photos/route.ts`: urutan `Origin`, sesi dan claim admin, kamar, ukuran, format, jumlah foto. Penerimaan dihentikan begitu melewati 5 MB walaupun header ukuran menyatakan lebih kecil.
  - Test: 400 body bukan multipart; 403; 401; 404 kode tidak dikenal; 413; 415 dengan ekstensi dan `Content-Type` palsu; 409 foto ke-9; 422 tanpa bagian `file` dan `alt_text` terlalu panjang; permintaan yang gagal di dua pemeriksaan mendapat error yang paling awal; tidak ada objek baru dan dokumen kamar tidak berubah di tiap penolakan.
  - Test statis: tidak ada Server Action yang menerima berkas.
  - Batas body route handler di Next.js 16.4.6: tidak ada batas bawaan; dibuktikan e2e pada build standalone (catatan task 38).
  - Hasil 21 November 2026 (PC, Node.js 24.11.1):
    - route `POST /api/admin/rooms/{code}/photos` dengan urutan 11.2; `readLimitedBody` (T40) dan `parsePhotoForm` (T41); `Connection: close` pada penolakan sebelum body selesai dibaca (T42, diterima pemilik repo 21 November 2026), karena tanpa itu Node.js menguras sisa body; semua pemeriksaan lulus dijawab 501 sementara sampai task 39;
    - `npm run test:e2e` lulus (34), tanpa "Request body exceeded" di log server;
    - percobaan negatif (a) sampai (e) gagal sesuai harapan, berkas dikembalikan dengan `diff` kosong;
    - `npm run test:all` lulus dalam 2,2 menit: unit 28 berkas, 448 test; emulator 24 berkas, 357 test;
    - catatan task 38 di `docs/testing/project-foundation.md`.
  - _Requirements: 11.2, 11.3, 11.4, 11.5, 11.7, 11.8, 11.9, 11.13, 11.17_

- [x] **39. Route unggah: simpan, penghapusan balik, dan revalidasi**
  - Unggahan sah: tiga turunan disimpan, entri foto ditambahkan lewat fungsi task 37, `revalidate` dipanggil, jawaban 201 sesuai kontrak 3.1.
  - Penulisan Firestore gagal setelah objek tersimpan: objek dicoba dihapus dan route menjawab error. Cloud Storage gagal: 502, dan data kamar tetap bisa dibaca dan diubah.
  - Diubah 22 November 2026 (T53, disetujui pemilik repo; 11.14 diubah lebih dulu): objek hanya dihapus bila penulisan entri gagal secara pasti (`NOT_FOUND`, `PHOTO_LIMIT_REACHED`, `VALIDATION_ERROR`). Bila hasilnya tidak pasti (batas waktu, Firestore tidak terjangkau, ABORTED, atau error lain), objek dibiarkan dan route menjawab 503 dengan pesan bahwa foto mungkin sudah tersimpan dan daftar foto perlu dimuat ulang sebelum mengunggah ulang. Hasilnya di `docs/testing/project-foundation.md`, "T53".
  - Test untuk tiap cabang, termasuk dua unggahan bersamaan pada kamar dengan 7 foto.
  - Jawaban 501 sementara dari task 38 dihapus, dan ada test yang memastikan route unggah tidak pernah menjawab 501 (keputusan pemilik repo, 21 November 2026).
  - Hasil 21 November 2026 (PC, Node.js 24.11.1):
    - `storeRoomPhoto` di `lib/server/photo-store.ts`; `addRoomPhoto` mengembalikan `createdAt`; ketiga objek dihapus lagi bila langkah sesudah olah foto gagal (T43, diterima pemilik repo 21 November 2026);
    - `photo-upload-store.test.ts` (9 test), termasuk dua unggahan bersamaan dan test bahwa route tidak pernah menjawab 501;
    - percobaan negatif (f) sampai (h) gagal sesuai harapan;
    - `npm run test:all` lulus dalam 2,1 menit: unit 28 berkas, 448 test; emulator 25 berkas, 366 test; `npm run test:e2e` lulus (34);
    - catatan task 39 di `docs/testing/project-foundation.md`.
  - _Requirements: 11.1, 11.6, 11.12, 11.13, 11.14, 11.15, 11.16_

- [x] **40. Route `/foto/...`: cabang sesi pengelola**
  - Kamar draf atau tidak aktif dengan sesi pengelola yang sah dijawab 200 dengan `Cache-Control: private, no-store`. Dengan cookie tetapi sesi tidak bisa diperiksa, jawabannya 404 yang sama.
  - Test: draf dengan sesi; draf tanpa sesi; draf dengan sesi yang tidak bisa diperiksa; kamar publik tetap tidak memanggil Firebase Authentication.
  - Hasil 21 November 2026 (PC, Node.js 24.11.1):
    - satu pembacaan `getAdminRoom`; sesi diperiksa hanya untuk kamar yang bukan kamar publik dan hanya bila cookie tidak kosong; cookie tidak dihapus dari route foto (T44, diterima pemilik repo 21 November 2026);
    - `photo-route-session.test.ts` (7 test); percobaan negatif (i) sampai (k) gagal sesuai harapan;
    - `npm run test:all` lulus dalam 2,2 menit: unit 28 berkas, 448 test; emulator 26 berkas, 373 test; `npm run test:e2e` lulus (34);
    - catatan task 40 di `docs/testing/project-foundation.md`.
  - _Requirements: 12.2, 12.3, 12.5, 12.9_

## F. Klik WhatsApp dan "Paling banyak ditanyakan"

- [x] **41. Modul `day`**
  - Tanggal kalender WIB dan jendela 30 hari (hari ini dan 29 hari sebelumnya).
  - Test: pergantian hari pada pukul 17.00 UTC; batas jendela.
  - Hasil 21 November 2026 (PC, Node.js 24.11.1):
    - `wibDate` dan `dayWindow` di `lib/server/day.ts`, offset tetap +07:00 tanpa `Intl` dan tanpa zona waktu proses (T45, diterima pemilik repo 21 November 2026);
    - `tests/day.test.ts` (14 test): 16.59.59.999 dan 17.00.00 UTC di setiap hari 2026 sampai 2028, setiap jam 2026 sampai 2028 sama dengan zona `Asia/Jakarta`, zona proses yang memakai daylight saving tidak berpengaruh, jendela 30 hari bergeser di 17.00.00 UTC;
    - percobaan negatif (l) sampai (o) gagal sesuai harapan;
    - `npm run test:all` lulus dalam 2,1 menit: unit 29 berkas, 462 test; emulator 26 berkas, 373 test;
    - catatan task 41 di `docs/testing/project-foundation.md`.
  - _Requirements: 13.12, 16.8_

- [x] **42. Pencatatan klik WhatsApp**
  - Skema klik di `web/lib/schemas`. `recordWhatsappClick` di `web/lib/server/whatsapp-clicks.ts`. `web/app/api/whatsapp-clicks/route.ts` yang selalu menjawab 204.
  - Klik dihitung hanya untuk kamar publik, tanpa sesi pengelola yang sah, dengan `Origin` tidak ada atau cocok. Penambahan atomik pada `whatsappClickDays/{tanggal WIB}`.
  - Test: klik sah; body tidak sah; kamar tidak dikenal, draf, dan tidak aktif; sesi pengelola; cookie sesi yang tidak bisa diperiksa; `Origin` asing; Firestore tidak terjangkau tetap 204; N klik bersamaan dan berulang bertambah tepat N; dokumen hanya memuat `counts` dan `updatedAt`; dokumen hari yang sudah lewat tidak berubah.
  - Hasil 21 November 2026 (PC, Node.js 24.11.1):
    - kontrak 1.2 dan 2.4 lebih dulu: `navigator.sendBeacon` dengan body string mengirim `text/plain;charset=UTF-8`, route membaca body sebagai JSON apa pun `Content-Type`-nya, batas 1 KiB; urutan pemeriksaan dan rincian lain T46, diterima pemilik repo 21 November 2026;
    - `tests/emulator/whatsapp-clicks.test.ts` (37 test), termasuk 25 klik bersamaan, privasi dokumen dan log, dan jawaban yang sama persis; `e2e/whatsapp-click.spec.ts` (2 test) membuktikan di Chromium 159 bahwa `sendBeacon` mengirim `text/plain;charset=UTF-8` dan route menghitungnya;
    - percobaan negatif (p) sampai (u) gagal sesuai harapan;
    - `npm run test:all` percobaan pertama gagal karena worker `tests/photos.test.ts` berhenti (0xC0000409, berkas tidak diubah, penyebab **[belum terverifikasi]**); dijalankan ulang tanpa perubahan dan lulus dalam 2,2 menit: unit 29 berkas, 463 test; emulator 27 berkas, 410 test; `npm run test:e2e` lulus (36);
    - catatan task 42 di `docs/testing/project-foundation.md`.
  - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7, 15.8, 15.9, 15.10, 15.15_

- [x] **43. `getMostAskedRooms`**
  - Membaca dokumen klik dalam jendela 30 hari, menjumlahkan per kamar, hanya kamar publik, paling banyak tiga **[turunan]**, tanpa kamar nol klik, dengan aturan seri dari keputusan 13. Mengembalikan jumlah klik, tanggal awal dan akhir periode, dan keterangan sumber.
  - Jumlah kamar berupa konstanta di kode.
  - Test: urutan; seri di dalam dan di batas tiga; kamar yang kini draf tidak tampil; daftar kosong dengan periode yang sama; klik baru terhitung pada pemanggilan berikutnya; hari yang keluar dari jendela tidak dihitung; angka bisa dihitung ulang dari dokumen harian.
  - Hasil 21 November 2026 (PC, Node.js 24.11.1):
    - `getMostAskedRooms(now)` di `lib/server/whatsapp-clicks.ts`; label di data menyebut klik tombol WhatsApp saja; keadaan kosong `state: "empty"` dengan periode dan label yang sama; peringkat kompetisi dan bentuk hasil T47, diterima pemilik repo 21 November 2026;
    - `tests/emulator/most-asked-rooms.test.ts` (17 test), termasuk pola kata terlarang pada JSON hasil dan penjumlahan ulang dari dokumen mentah;
    - percobaan negatif (v) sampai (z) gagal sesuai harapan;
    - `npm run test:all` lulus dalam 2,2 menit: unit 29 berkas, 463 test; emulator 28 berkas, 427 test;
    - catatan task 43 di `docs/testing/project-foundation.md`.
  - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.7, 16.8, 16.9, 16.13_

## G. Chat: batas, pemanasan, dan klien `kost-ml`

- [x] **44. Skema chat dan validasi `POST /api/chat`**
  - Skema di `web/lib/schemas`. `web/app/api/chat/route.ts` sebatas validasi: body bukan JSON menjadi 400; `message` kosong atau lebih dari 500 karakter, `history` lebih dari 6 entri, `role` asing, `content` terlalu panjang, dan field tidak dikenal menjadi 422.
  - Test untuk tiap kasus, termasuk pesan tepat 500 karakter diterima.
  - Hasil 21 November 2026 (PC, Node.js 24.11.1):
    - kontrak 2.2 lebih dulu (catatan T48, diterima 22 November 2026): karakter dihitung dalam code point Unicode, karena Zod 4.6.7 mengukur string begitu; body paling besar 64 KiB dengan 413 `PAYLOAD_TOO_LARGE`;
    - `lib/schemas/chat.ts`, `lib/server/chat-request.ts`, dan `app/api/chat/route.ts`; body sah dijawab 501 sementara sampai task 47;
    - `tests/chat-schema.test.ts` (34 test) dan `tests/chat-validation.test.ts` (26 test);
    - percobaan negatif (aa) sampai (ad) gagal sesuai harapan;
    - `npm run test:all` lulus dalam 2,5 menit: unit 31 berkas, 524 test; emulator 28 berkas, 427 test; crash worker tidak muncul;
    - catatan task 44 di `docs/testing/project-foundation.md`.
  - _Requirements: 13.1, 13.2, 13.3_

- [x] **45. Modul `chat-quota`**
  - Cookie `visitor` berisi UUID versi 4 (`HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/api/chat`, 24 jam). Satu transaksi yang membaca batas harian lebih dulu, lalu batas pengunjung, lalu menambah keduanya. Angka batas 20 dan 500 **[turunan]** berupa konstanta di kode (diganti 100 dan 2.000, keputusan pemilik repo 3 Desember 2026).
  - Pesan 429 menyebut batas mana yang tercapai, kapan bisa mencoba lagi, dan arahan ke tombol WhatsApp.
  - Test: cookie baru bila tidak ada atau polanya salah; pesan ke-21; pesan setelah batas harian; kedua batas tercapai menjawab `CHAT_DAILY_LIMIT_REACHED`; request yang ditolak tidak menambah penghitung; request bersamaan tidak melewati batas; pergantian hari WIB mulai dari nol; dokumen hanya memuat ID acak, tanggal, jumlah, dan waktu.
  - Hasil 21 November 2026 (PC, Node.js 24.11.1):
    - `lib/server/chat-quota.ts` (`visitorOf`, `visitorCookieHeader`, `consumeChatQuota`), `nextWibDayStart` di `lib/server/day.ts`, `requestCookie` di `lib/server/http.ts`; rincian T49, diterima 22 November 2026;
    - `expiresAt` dipakai sesuai design 17 November atas keputusan pemilik repo saat rencana disusun; nilainya awal hari WIB berikutnya; `chatQuotaDays` tanpa `expiresAt`; kebijakan TTL tidak dipasang;
    - `tests/emulator/chat-quota.test.ts` (31 test), termasuk 25 pesan bersamaan, kunci dokumen yang tepat, dan ID pengunjung yang tidak pernah masuk log; `tests/day.test.ts` +3 test;
    - percobaan negatif (ae) sampai (ai) gagal sesuai harapan;
    - `npm run test:all` lulus dalam 2,8 menit: unit 31 berkas, 527 test; emulator 29 berkas, 458 test; crash worker tidak muncul;
    - catatan task 45 di `docs/testing/project-foundation.md`.
  - _Requirements: 13.4, 13.5, 13.6, 13.7, 13.8, 13.9, 13.10, 13.11, 13.12, 13.15, 13.17_

- [x] **46. Modul `ml-client`**
  - Memanggil `kost-ml` dengan batas waktu dari `ML_TIMEOUT_SECONDS` (bawaan 15 detik **[turunan]**); menyertakan ID token dengan audience URL `kost-ml` hanya bila `ML_BASE_URL` memakai HTTPS; memetakan fakta kamar ke `snake_case` sesuai kontrak 4.4; `ML_BASE_URL` kosong langsung menjadi jawaban cadangan tanpa sambungan jaringan.
  - Test dengan server `kost-ml` tiruan: tidak terjangkau, menolak, lambat, jawaban bukan 2xx, jawaban 2xx dengan bentuk asing; ada atau tidaknya header `Authorization`; pemetaan field; nilai bawaan `kost-web` lebih panjang daripada nilai bawaan `kost-ml` (konstanta `kost-ml` diperiksa di task 50).
  - Hasil 22 November 2026 (PC, Node.js 24.11.1):
    - `lib/server/ml-client.ts` (`askKostMl`, `warmKostMl`, `fallbackReply`, `toMlRoom`, ID token dari metadata server); `testOverridesAllowed` di `lib/server/deadline.ts`; rincian T50, diterima 22 November 2026;
    - `tests/ml-client.test.ts` (61 test) dengan `kost-ml` dan metadata server tiruan;
    - percobaan negatif (aj) sampai (ao) gagal sesuai harapan;
    - run pertama (21 November) gagal di test chat-quota, bukan di kode ini; sesudah perbaikan test itu, `npm run test:all` lulus dalam 3,8 menit: unit 32 berkas, 602 test; emulator 29 berkas, 462 test; crash worker tidak muncul;
    - catatan task 46 di `docs/testing/project-foundation.md`.
  - _Requirements: 14.4, 14.5, 14.6, 14.7, 14.8, 14.16_

- [x] **47. `POST /api/chat`: rangkaian penuh**
  - Validasi, lalu `chat-quota`, lalu fakta kamar publik tanpa kamar ber-`dataSource` `simulated`, lalu `ml-client`. Jawaban 200 termasuk saat memakai jawaban cadangan.
  - Firestore tidak terjangkau: `kost-ml` tidak dipanggil, jawaban cadangan dengan `fallback_reason` bernilai `no_data`.
  - Rincian urutan dan cookie `visitor`: **[turunan]** T51 di `design.md`. Jawaban 501 sementara dari task 44 dihapus, dengan test bahwa route chat tidak pernah menjawab 501.
  - Test dengan `kost-ml` tiruan: isi request ke `kost-ml` tidak memuat kamar draf, kamar simulasi, data pengelola, atau pengenal pengunjung; penghitung bertambah sebelum `kost-ml` dipanggil; request yang ditolak batas tidak sampai ke `kost-ml`; jawaban cadangan saat `kost-ml` mati tetap dihitung.
  - Hasil 22 November 2026 (PC, Node.js 24.11.1):
    - `app/api/chat/route.ts` dirangkai penuh sesuai T51; jawaban 501 sementara dihapus; 13.13 tidak diubah (keputusan pemilik repo): kuota yang gagal dijawab 200 cadangan `no_data` tanpa `kost-ml`, dengan cookie `visitor` untuk ID baru;
    - `tests/emulator/chat-route.test.ts` (19 test) dengan `kost-ml` tiruan, termasuk 0 permintaan ke `kost-ml` saat kuota gagal dan route yang tidak pernah menjawab 501; `tests/chat-validation.test.ts` memakai tiruan untuk kuota, kamar, dan `kost-ml`;
    - percobaan negatif (ap) sampai (at) gagal sesuai harapan;
    - `npm run test:all` lulus dalam 3,9 menit: unit 32 berkas, 602 test; emulator 30 berkas, 481 test; crash worker tidak muncul;
    - catatan task 47 di `docs/testing/project-foundation.md`.
  - _Requirements: 13.5, 13.9, 13.10, 13.11, 13.13, 13.14, 14.4, 14.5_

- [x] **48. `POST /api/chat/warmup`**
  - Memanggil `GET /health` milik `kost-ml` dengan batas waktu pendek dan selalu menjawab 204 tanpa body.
  - Test: `kost-ml` hidup, mati, lambat, dan `ML_BASE_URL` kosong; tidak ada pembacaan Firestore; penghitung batas chat tidak berubah.
  - Rincian: **[turunan]** T52 di `design.md`. Dengan `ML_BASE_URL` http, route tidak pernah meminta ID token, dan route tidak menulis apa pun ke Firestore (permintaan pemilik repo, 22 November 2026).
  - Hasil 22 November 2026 (PC, Node.js 24.11.1):
    - `app/api/chat/warmup/route.ts` menunggu `warmKostMl()` dan selalu menjawab 204 tanpa body, `no-store`;
    - `tests/emulator/chat-warmup.test.ts` (8 test): hidup, mati, menolak, lambat, `ML_BASE_URL` kosong atau tidak sah memberi 204 yang sama; http tanpa permintaan ke metadata server, dengan kontrol positif https; `getDb` tidak dipanggil dan isi emulator tidak berubah;
    - percobaan negatif (bn) sampai (br) gagal sesuai harapan;
    - `npm run test:all` lulus dalam 4,1 menit: unit 32 berkas, 602 test; emulator 31 berkas, 496 test; crash worker tidak muncul;
    - catatan task 48 di `docs/testing/project-foundation.md`.
  - _Requirements: 14.1, 14.2, 14.3_

- [x] **49. Uji ketahanan saat `kost-ml` mati**
  - Test statis: `ml-client` hanya diimpor route chat dan route pemanasan.
  - Test dengan `kost-ml` dimatikan: halaman kamar, route foto, route klik, dan halaman panel minimal tetap berfungsi. Katalog dan dashboard diuji ulang oleh spec pemiliknya saat layarnya ada.
  - Hasil 22 November 2026 (PC, Node.js 24.11.1):
    - `tests/ml-boundary.test.ts` (2 test): `ml-client` hanya diimpor `app/api/chat/route.ts` dan `app/api/chat/warmup/route.ts`;
    - `e2e/ml-down.spec.ts` (1 test): `kost-ml` tiruan di port 3190 dibuktikan terjangkau lewat pemanasan, lalu dimatikan; halaman kamar, foto, klik WhatsApp, dan panel tetap berfungsi dan tidak pernah memanggil `kost-ml`; chat memberi `ml_unavailable`, pemanasan 204;
    - percobaan negatif (bs) sampai (bu) gagal sesuai harapan;
    - `npm run test:all` lulus dalam 3,8 menit: unit 33 berkas, 604 test; emulator 31 berkas, 496 test; crash worker tidak muncul; `npm run test:e2e` lulus, 37 test;
    - catatan task 49 di `docs/testing/project-foundation.md`.
  - _Requirements: 14.9, 14.10_

## H. Dasar `kost-ml`

- [x] **50. Scaffold `ml` dan konfigurasi**
  - Python 3.12, ditetapkan pemilik repo. Belum terpasang di laptop pada 17 November 2026; task ini tidak dimulai sebelum terpasang.
  - `ml/app` dengan FastAPI, `ml/requirements.txt`, `ml/.env.example`, `ml/tests` dengan pytest. Konfigurasi: `GEMINI_MODEL` wajib, dan proses berhenti dengan kode bukan nol serta pesan yang menyebut namanya bila kosong; `GEMINI_TIMEOUT_SECONDS` bawaan 10 detik **[turunan]**. Layanan tetap mulai tanpa kredensial Vertex AI.
  - Bukti: `uvicorn app.main:app --reload` mulai pada port selain 8080; `pytest` keluar bukan nol bila ada test yang gagal; test berjalan tanpa kredensial Google dengan Gemini tiruan.
  - Rincian: **[turunan]** T55 di `design.md`. Venv `ml/.venv`; `ml/requirements.txt` (runtime) dan `ml/requirements-dev.txt` (test), semua paket dipin `==` (pemilik repo, 22 November 2026).
  - Hasil 22 November 2026 (PC, Windows 11, Python 3.12.10 di `ml/.venv`):
    - `pip check`: "No broken requirements found."; `pip freeze` sama dengan 23 paket di kedua berkas;
    - `tests/test_config.py`, `test_startup.py`, `test_requirements.py`, `test_env_example.py`: 29 test lulus; test startup menjalankan uvicorn sungguhan tanpa variabel Google dan dengan konfigurasi gcloud kosong;
    - `GEMINI_MODEL` kosong: kode keluar 1 dan pesan "Variabel wajib belum diisi: GEMINI_MODEL. Lihat ml/.env.example untuk daftar variabel."; `uvicorn app.main:app --reload` mulai di port 8000;
    - percobaan negatif (bv) sampai (by) gagal sesuai harapan; (by) membuktikan pytest keluar dengan kode 1 bila sebuah test gagal;
    - catatan task 50 di `docs/testing/project-foundation.md`.
  - _Requirements: 1.1, 2.1, 2.3, 2.4, 2.5, 14.16, 21.2, 21.3, 21.4_

- [x] **51. `GET /health` milik `kost-ml`**
  - 200 dengan `status`, `service` bernilai `kost-ml`, `version`, dan `time`, tanpa memanggil Gemini. `GET /healthz` dijawab sebagai path tak dikenal.
  - Rincian: **[turunan]** T56 di `design.md`. Sumber nilai `version` adalah konstanta `VERSION` di `ml/app/version.py`, sama dengan `version` di `web/package.json` (permintaan pemilik repo: dicatat sebagai [turunan], 22 November 2026).
  - Hasil 22 November 2026 (PC, Windows 11, Python 3.12.10 di `ml/.venv`):
    - `tests/test_health.py` (9 test): body datar, versi sama dengan `kost-web`, waktu UTC, header, tanpa cookie, Gemini tiruan tidak dipanggil, tetap 200 saat Gemini tiruan selalu gagal, `/healthz` 404 dan satu-satunya path `/health`, route tanpa `Request`; `test_startup.py` memeriksa `GET /health` dari uvicorn sungguhan tanpa kredensial Google;
    - percobaan negatif (bz) sampai (cc) gagal sesuai harapan;
    - pytest: 38 test lulus;
    - catatan task 51 di `docs/testing/project-foundation.md`.
  - _Requirements: 4.4, 4.5, 4.6_

- [x] **52. Bentuk error kontrak di `kost-ml`**
  - Penangan error: 422 `VALIDATION_ERROR` untuk validasi dan field tidak dikenal; 400 `BAD_REQUEST` untuk body bukan JSON; 404 `NOT_FOUND` untuk path yang belum ada; 500 `INTERNAL_ERROR` tanpa stack trace atau isi pesan pengguna. Log ke stdout tanpa isi pesan pengguna.
  - Test pytest untuk tiap bentuk. Karena `POST /classify` dan `POST /chat` belum ada, validasi diuji lewat model request yang dipasang hanya di test.
  - Rincian: **[turunan]** T57 di `design.md`. Bentuk error sama dengan kontrak 1.3 yang dipakai `kost-web`; log dibuktikan tanpa isi pesan dengan teks penanda (permintaan pemilik repo, 22 November 2026).
  - Hasil 22 November 2026 (PC, Windows 11, Python 3.12.10 di `ml/.venv`):
    - `app/errors.py`, `app/log.py`, `app/schemas/__init__.py` (`ContractModel`); route khusus test di `tests/support/echo_routes.py`;
    - `tests/test_errors.py` (24 test): 422 dengan `details`, 400 untuk enam bentuk body yang bukan JSON, 404 untuk path dan metode tak dikenal, 500 dengan body tetap, `no-store`, dan log hanya berisi jenis;
    - `tests/test_error_logs.py` (1 test): uvicorn sungguhan menerima teks penanda acak di setiap jalur error, dan seluruh stdout dan stderr tidak memuatnya maupun traceback;
    - percobaan negatif (cd) sampai (ch) gagal sesuai harapan;
    - pytest: 63 test lulus;
    - catatan task 52 di `docs/testing/project-foundation.md`.
  - _Requirements: 2.11, 19.1, 19.2, 19.3, 19.4_

- [x] **53. Ekspor OpenAPI**
  - `python -m app.export_openapi` menulis `docs/openapi.json` tanpa memanggil Gemini dan tanpa kredensial. Test pytest gagal bila berkas itu berbeda dari skema aplikasi.
  - Test: tidak ada endpoint prediksi harga yang terdaftar.
  - Rincian: **[turunan]** T58 di `design.md`. Berkas deterministik (indentasi 2, UTF-8, LF, satu baris baru di akhir) dan `.gitattributes` untuk berkas itu; body `/health` didokumentasikan dengan `HealthBody` tanpa mengubah jawabannya (pemilik repo, 22 November 2026).
  - Hasil 22 November 2026 (PC, Windows 11, Python 3.12.10 di `ml/.venv`):
    - `app/export_openapi.py`, `app/schemas/health.py`, `docs/openapi.json`, `.gitattributes`;
    - `tests/test_openapi.py` (12 test): byte berkas sama dengan ekspor, format tetap, perintah sungguhan tanpa `GEMINI_MODEL` dan variabel Google dengan dua `PYTHONHASHSEED`, Gemini tiruan 0 panggilan, tanpa endpoint prediksi harga, empat field wajib `HealthBody`, jawaban `/health` lolos `HealthBody` dan tidak berubah, tanpa skema galat bawaan FastAPI, aturan `.gitattributes`;
    - percobaan negatif (ci) sampai (cl) gagal sesuai harapan;
    - pytest: 75 test lulus; di repo sementara berisi `.gitattributes`, `docs/openapi.json`, dan `ml`, clone dengan `core.autocrlf` true (seperti Windows) dan false (seperti Linux) memberi `docs/openapi.json` LF dengan SHA-256 yang sama, dan `tests/test_openapi.py` lulus di keduanya; Linux sungguhan tidak dijalankan;
    - catatan task 53 di `docs/testing/project-foundation.md`.
  - _Requirements: 19.5, 19.6, 19.7_

- [x] **54. `ml/Dockerfile`**
  - Image berbasis Python 3.12; memuat dependensi dan isi `ml/artifacts`; mendengarkan `0.0.0.0` pada `PORT`; tanpa `.env` dan berkas kunci; tidak mengunduh artefak saat mulai.
  - Docker lokal tidak dipasang, jadi image tidak dibangun di task ini. Kriteria di bawah dicatat "diuji lewat Cloud Build saat deploy". Spec ini tidak men-deploy `kost-ml`, jadi hasilnya baru ditulis saat `kost-ml` di-deploy di spec 12.
  - Bukti di task ini: test statis atas isi `Dockerfile` dan `.dockerignore`, dan layanan mulai di laptop dengan `PORT` yang diberikan.
  - Rincian: **[turunan]** T59 di `design.md`. Tag patch yang tepat dari sumber resmi; hanya `requirements.txt`; pengguna bukan root; CMD tanpa `--reload` yang membaca `PORT`; `PYTHONUNBUFFERED=1`; log uvicorn ke stdout dengan format `kost_ml` dan tanpa baris akses (pemilik repo, 22 November 2026). Bukti di PC menggantikan laptop, karena Python 3.12 hanya ada di PC.
  - Hasil 22 November 2026 (PC, Windows 11, Python 3.12.10 di `ml/.venv`):
    - `ml/Dockerfile` (`python:3.12.16-slim-trixie`, tag terverifikasi di official-images dan Docker Hub), `ml/.dockerignore`, `ml/app/uvicorn_log.json`, `LOG_FORMAT` di `app/log.py`; `running_server` menerima `command` dan `port`;
    - `tests/test_dockerfile.py` (12 test): tag, hanya `requirements.txt` dan `pip check`, hanya `app`, `artifacts`, dan `requirements.txt` yang disalin, `USER 10001:10001` sesudah semua `RUN`, CMD `sh -c` dengan `--port "$PORT"`, `--host 0.0.0.0`, log-config, `--no-access-log`, tanpa `--reload`, `PYTHONUNBUFFERED=1`, log-config ke stdout dengan `LOG_FORMAT`, `.dockerignore` atas path contoh dan pohon `ml` sungguhan, `ml/app` tanpa impor jaringan;
    - `tests/test_image_command.py` (1 test): script CMD dari Dockerfile dijalankan dengan `PORT` acak tanpa `--reload`; `/health` 200; stderr kosong; semua baris stdout satu format; tanpa `127.0.0.1`, port klien, atau baris akses;
    - bukti manual: script CMD persis dijalankan `sh -c` Git Bash dengan `PORT=8123`, `/health` 200 di `0.0.0.0:8123`, stderr 0 byte;
    - percobaan negatif (cm) sampai (cu) gagal sesuai harapan;
    - pytest: 88 test lulus;
    - build image, `useradd`, pengguna bukan root di container, dan `exec` sebagai PID 1: diuji lewat Cloud Build saat deploy (spec 12), **[belum terverifikasi]**;
    - catatan task 54 di `docs/testing/project-foundation.md`.
  - _Requirements: 20.1, 20.2, 20.4, 20.5_

## I. Penutup

- [x] **55. Pemeriksaan statis lintas layanan**
  - Test yang memeriksa isi repo: `web` dan `ml` tidak saling mengimpor; tidak ada pemanggilan Gemini atau Vertex AI di luar `ml`; `ml` tidak memuat kode Firestore atau Cloud Storage; `kost-ml` tidak memeriksa token bersama; tidak ada endpoint yang mengirim pesan WhatsApp; tidak ada halaman, aksi, atau route yang membuat akun atau memasang claim `admin`; nama koleksi yang ditulis kode hanya empat koleksi di design; `'use cache'` tidak dipakai pada fungsi baca; `data` dan `ml` tidak memuat data Mamikost.
  - Rincian: **[turunan]** T60 di `design.md`. Setiap pemeriksaan punya percobaan negatif yang menanam pelanggaran di salinan berkas kode sungguhan (pemilik repo, 22 November 2026, pelajaran dari (ck)).
  - Hasil 22 November 2026 (PC, Windows 11, Node.js 24.11.1, Python 3.12.10 di `ml/.venv`):
    - `web/tests/cross-service.test.ts` (21 test) dan `web/tests/helpers/source-text.ts`; `ml/tests/test_boundaries.py` (13 test) dan `ml/tests/support/routes.py`;
    - temuan: FastAPI 0.165.0 menyimpan router yang di-include sebagai satu entri di `app.routes`, sehingga test prediksi harga task 53 tidak melihat route `include_in_schema=False` di router itu (dibuktikan dengan percobaan (di2) atas versi lama test); `test_openapi.py` kini memakai `all_route_paths`;
    - percobaan negatif (cy) sampai (dj), ditambah (di2), gagal sesuai harapan;
    - `npm run test:all` lulus (unit 625, emulator 496); pytest: 127 test lulus;
    - catatan task 55 di `docs/testing/project-foundation.md`.
  - _Requirements: 1.9, 1.10, 1.11, 5.5, 5.6, 10.8, 14.11, 15.11, 17.4, 19.7_

- [x] **56. Uji hasil build standalone `kost-web` terhadap emulator**
  - Hasil build standalone dijalankan di laptop terhadap emulator, tanpa container: unggah foto menghasilkan tiga turunan; setelah proses dimulai ulang cookie sesi yang masih berlaku tetap diterima dan data tidak hilang.
  - Bagian container dari dua kriteria ini dicatat "diuji lewat Cloud Build saat deploy" dan baru terbukti saat sesi dan unggah foto diuji di Cloud Run pada spec 12. Variabel emulator dilarang di Cloud Run, jadi uji terhadap emulator tidak bisa dipindah ke sana.
  - Rincian: **[turunan]** T61 di `design.md`. Proses dihentikan sungguhan, lalu dijalankan lagi (pemilik repo, 22 November 2026). Bukti di PC menggantikan laptop.
  - Hasil 22 November 2026 (PC, Windows 11, Node.js 24.11.1, Next.js 16.4.6, OpenJDK 21.0.13.1, firebase CLI 15.36.0, Playwright 1.65.1):
    - `web/e2e/standalone-restart.spec.ts`, `web/e2e/standalone-process.ts`, `RESTART_SERVER` di `e2e/env.ts`;
    - unggah memberi `thumb.webp`, `large.webp`, dan `og.jpg`; proses A dihentikan (PID tidak hidup, port menolak), proses B dengan PID lain menerima cookie yang sama di panel, unggah, dan `/foto/...` (byte foto sama), dan data kamar tetap;
    - temuan: Next.js menulis kerangka statis halaman ke `.next/server/route-cache/`; diselidiki dengan penanda unik dan tanpa data kamar maupun sesi, lalu diterima pemilik repo (Risks, "Cache halaman di disk"); test menjaga letak dan isinya;
    - percobaan negatif (dk), (dl), (dl2), dan (dl3) gagal sesuai harapan;
    - `npm run test:all` lulus (unit 625, emulator 496); `npm run test:e2e` lulus (38 test); pytest: 127 test lulus;
    - catatan task 56 di `docs/testing/project-foundation.md`.
  - _Requirements: 20.6, 20.7_

- [x] **57. Pemeriksaan rahasia, log, dan konstanta**
  - Test yang memindai hasil build dan HTML halaman yang ada: tidak ada kunci, token, atau kredensial, dan nilai `FIREBASE_WEB_API_KEY` serta `FIREBASE_AUTH_DOMAIN` tidak muncul di halaman selain `/pengelola/masuk`. Halaman masuk dibuat spec `admin-auth`, jadi separuh kriteria 2.8 (nilai itu memang dikirim ke halaman masuk) dibuktikan di sana.
  - Pemindaian repo dan image: tidak ada berkas kunci, token bersama, atau rujukan Secret Manager.
  - Test log `kost-web`: jalur error tidak menulis cookie, token, email, atau isi pesan pengguna.
  - Test statis: batas chat, batas foto, dan jumlah kamar "Paling banyak ditanyakan" berupa konstanta di kode, bukan environment variable.
  - Rincian: **[turunan]** T62 di `design.md`. Pemindaian hanya melaporkan nama berkas dan jenis temuan, tidak pernah nilainya; temuan sungguhan menghentikan task sebelum apa pun diubah (pemilik repo, 22 November 2026).
  - Hasil 22 November 2026 (PC, Windows 11, Node.js 24.11.1, Next.js 16.4.6, Python 3.12.10 di `ml/.venv`):
    - pemindaian pertama, sebelum apa pun diubah: repo 244 berkas, `.next/standalone` 2.547 berkas, `.next/static` 16 berkas, tanpa temuan;
    - `web/tests/helpers/secret-scan.ts`, `web/tests/repo-secrets.test.ts` (9 test), `web/tests/limits-constants.test.ts` (21 test), `web/e2e/secrets-and-logs.spec.ts` (3 test), `ml/tests/test_image_secrets.py` (3 test), `SECRETS_SERVER` dan `SECRETS_AUTH_DOWN_SERVER` di `e2e/env.ts`;
    - percobaan negatif (dm) sampai (ds) gagal sesuai harapan, dan keluarannya tidak memuat nilai yang ditanam;
    - `npm run test:all` lulus (unit 655, emulator 496); `npm run test:e2e` lulus (41 test); pytest: 130 test lulus;
    - image sungguhan kedua layanan diperiksa di spec 12, **[belum terverifikasi]**;
    - catatan task 57 di `docs/testing/project-foundation.md`.
  - _Requirements: 2.8, 2.9, 2.11, 2.12_

- [x] **58. `README.md`**
  - Cara memasang dependensi, menyiapkan `.env`, menjalankan emulator termasuk kebutuhan Java, menjalankan tiap layanan, menjalankan test, dan menjalankan `npm run create-admin`.
  - Bukti: langkah di README diikuti dari awal di laptop ini, dan hasilnya dicatat.
  - Rincian: **[turunan]** T63 di `design.md`. README berbahasa Indonesia tanpa nilai lingkungan, email, atau kata sandi; nilai lokal siap pakai ada di `web/.env.example` dan `ml/.env.example` (requirement 2.1 diubah, pemilik repo, 22 November 2026), dan pengaman `K_SERVICE` menolak nilai itu di Cloud Run. Bukti: clone dari folder kerja lokal ke folder terpisah, tanpa `node_modules`, `.venv`, atau `.env` dari folder kerja, lalu README diikuti dari awal; bila ada yang diperbaiki, commit lokal di-amend dan clone diulang dari awal. Bukti di PC menggantikan laptop.
  - Hasil 22 November 2026 (PC, Windows 11, Node.js 24.11.1, npm 11.6.2, OpenJDK 21.0.13.1, firebase CLI 15.36.0, Python 3.12.10):
    - `README.md`; nilai lokal di `web/.env.example` dan `ml/.env.example`; `web/tests/helpers/env-example.ts`; test `.env.example` di `tests/config.test.ts`, `tests/startup-check.test.ts`, dan `ml/tests/test_env_example.py`;
    - temuan: `GOOGLE_APPLICATION_CREDENTIALS` di lingkungan User PC menunjuk ke berkas kunci service account di luar repo; pemeriksaan ditambahkan ke README dan `docs/setup-gcp.md`, dibawa ke spec `gcp-deployment`, dan penolakan di skrip diusulkan sebagai [turunan] (`design.md` Risks);
    - perbaikan: baris T62 di `design.md` tidak lagi memuat pola Secret Manager secara harfiah, sehingga `tests/repo-secrets.test.ts` akan gagal di setiap commit sejak task 57;
    - uji clone pertama: semua langkah lulus, dua kekurangan README diperbaiki (pemeriksaan kredensial, `MetadataLookupWarning`); uji clone kedua dari awal: semua langkah lulus, termasuk `create-admin` ke emulator dan penolakan `K_SERVICE` pada hasil build standalone;
    - percobaan negatif (dt), (dt2), (du), (dv), (dw), dan (dw2) gagal sesuai harapan;
    - `npm run test:all` lulus (unit 662, emulator 496); `npm run test:e2e` lulus (41 test); pytest: 130 test lulus;
    - catatan task 58 di `docs/testing/project-foundation.md`.
  - _Requirements: 2.1, 3.1, 21.6_

- [x] **59. Catatan bukti per kriteria**
  - Satu berkas di `docs/testing/` yang memetakan tiap kriteria spec ini ke test otomatis atau catatan pemeriksaannya. Kriteria **[nyata]** yang belum dibuktikan dicatat "belum diuji", bukan lulus.
  - Perbarui `docs/STATUS.md`.
  - Rincian: **[turunan]** T64 di `design.md`. Status hanya salah satu dari empat bentuk; di akhir berkas ada daftar semua yang dibawa ke spec lain; `web/tests/evidence-map.test.ts` memeriksa bentuk dan rujukan berkas itu; aturan baru di `CLAUDE.md` bagian 2 (pemilik repo, 22 November 2026).
  - Hasil 22 November 2026 (PC, Windows 11, Node.js 24.11.1, Python 3.12.10 di `ml/.venv`):
    - `docs/testing/project-foundation-bukti.md`: 278 kriteria; 231 lulus, 15 lulus sebagian, 13 belum diuji (menunggu spec 11 dan 12), 19 dikerjakan spec lain; daftar "Dibawa ke spec lain" di akhir berkas;
    - `web/tests/evidence-map.test.ts` (9 test);
    - percobaan negatif (dx) sampai (ed) gagal sesuai harapan;
    - `npm run test:all` lulus (unit 671, emulator 496); `npm run test:e2e` lulus (41 test); pytest: 130 test lulus;
    - catatan task 59 di `docs/testing/project-foundation.md`.
  - _Requirements: 21.7_

- [x] **61. Test tanpa kredensial Google**
  - Test unit, proses Playwright beserta worker-nya, dan server standalone e2e tidak bisa menemukan kredensial Google di mesin yang menjalankannya, termasuk Application Default Credentials di folder pengguna. Test emulator dan pytest sudah begitu sebelumnya.
  - Gerbang dijalankan lebih dulu dalam keadaan sekarang, dan perbedaannya dari hasil task 59 dicatat sebelum isolasi dipasang.
  - Rincian: **[turunan]** T65 di `design.md`. Diminta pemilik repo, 22 November 2026, setelah PC masuk gcloud dengan akun pemilik proyek dan ADC `authorized_user` dibuat; test tidak boleh memakai ADC itu. Percobaan negatif menghapus isolasi di salah satu dari tiga tempat.
  - Hasil 22 November 2026 (PC, Windows 11, Node.js 24.11.1, Python 3.12.10 di `ml/.venv`):
    - gerbang awal tanpa perubahan: unit 671, emulator 496, e2e 41, pytest 130, sama dengan task 59, tanpa pesan kredensial baru;
    - `web/tests/helpers/no-google-credentials.ts`, `web/tests/setup-unit.ts`, `web/tests/no-google-credentials.test.ts`, `web/e2e/no-google-credentials.spec.ts`; `web/vitest.shared.ts`, `web/playwright.config.ts`, `web/e2e/env.ts`, dan `web/tests/emulator/setup.ts` diubah;
    - test `ml-client` dengan metadata server tiruan (T50) tetap lulus;
    - percobaan negatif (ee), (ef), dan (eg) gagal sesuai harapan;
    - `npm run test:all` lulus (unit 672, emulator 496); `npm run test:e2e` lulus (43 test); pytest: 130 test lulus;
    - 21.4 di berkas bukti menjadi `lulus`;
    - catatan task 61 di `docs/testing/project-foundation.md`.
  - _Requirements: 21.4_

- [x] **62. Skrip menolak proyek sungguhan bila ada berkas kunci**
  - `create-admin` dan `seed-sample-room` berhenti sebelum meminta masukan atau menghubungi Google bila akan menulis ke proyek sungguhan dan `GOOGLE_APPLICATION_CREDENTIALS` terisi, dengan pesan yang menyebut nama variabel saja. Ke emulator tetap boleh.
  - Rincian: **[turunan]** T66 di `design.md`. Usulan temuan task 58, diterima pemilik repo, 22 November 2026; requirement 10.12 ditulis lebih dulu. Satu commit `fix(scripts)` dengan test dan percobaan negatif.
  - Hasil 22 November 2026 (PC, Windows 11, Node.js 24.11.1, Python 3.12.10 di `ml/.venv`):
    - `web/scripts/key-file-guard.ts`; `web/scripts/create-admin.ts` dan `web/scripts/seed-sample-room.ts` diubah; `README.md` bagian 6;
    - test: `web/tests/key-file-guard.test.ts` (2 test), dua test baru di `web/tests/emulator/create-admin.test.ts` (test 10.5 yang lama tidak lagi memasang variabel itu), dan dua test baru di `web/tests/emulator/seed-sample-room.test.ts`;
    - percobaan negatif (eh), (ei), (ej), dan (ek) gagal sesuai harapan;
    - gerbang pertama gagal di `tests/evidence-map.test.ts` karena 10.12 belum punya baris di berkas bukti; baris itu ditambahkan, lalu gerbang diulang;
    - `npm run test:all` lulus (unit 674, emulator 500); `npm run test:e2e` lulus (43 test); pytest: 130 test lulus;
    - berkas bukti: 10.12 `lulus`, 279 kriteria;
    - catatan task 62 di `docs/testing/project-foundation.md`.
  - _Requirements: 10.12_

## Cakupan requirement

| Requirement | Task |
| --- | --- |
| 1 Kerangka repo dan batas server | 2, 4, 9, 15, 50, 55 |
| 2 Konfigurasi tanpa kunci rahasia | 5, 6, 20, 50, 52, 57, 58 |
| 3 Pengaman emulator | 5, 6, 23, 58 |
| 4 `GET /health` | 1, 7, 51 |
| 5 Koleksi Firestore dan security rules | 8, 9, 11, 15, 55, 60 |
| 6 Repository kamar | 10, 11, 12, 21, 34 |
| 7 Pembacaan publik dan sumber data bersama | 13, 21, 35 |
| 8 Sesi pengelola | 1, 24, 25, 28, 29, 31, 32 |
| 9 `adminAction()` dan `requireAdminRequest()` | 1, 26, 27, 29, 30, 36 |
| 10 Skrip akun pengelola | 33, 55, 62 |
| 11 Unggah foto | 16, 37, 38, 39 |
| 12 Route `/foto/...` | 17, 40, 60 |
| 13 Batas `POST /api/chat` | 1, 41, 44, 45, 47 |
| 14 Pemanasan dan klien `kost-ml` | 46, 47, 48, 49, 50, 55 |
| 15 Pencatatan klik WhatsApp | 42, 55 |
| 16 "Paling banyak ditanyakan" | 41, 43 |
| 17 Pembaruan langsung setelah simpan | 2, 18, 20, 36, 55 |
| 18 Metadata halaman kamar dan tautan publik | 14, 18, 19, 20, 21 |
| 19 Dasar `kost-ml` | 52, 53, 55 |
| 20 Container dan dasar deploy | 22, 23, 54, 56 |
| 21 Lingkungan lokal dan perintah uji | 2, 3, 8, 9, 20, 24, 50, 58, 59, 61; tambahan 20 November 2026 (21.9) |
| 22 Uji nyata setelah kerangka | 21, 23 |

## Kriteria yang tidak dikerjakan spec ini

Kriteria **[layar]**, dikerjakan dan diuji spec pemiliknya:

| Spec | Kriteria |
| --- | --- |
| `admin-auth` | 8.12, 8.13, 10.11, 21.8; juga separuh 2.8 (lihat task 57) |
| `room-management` | 6.24, 11.18, 11.19, 11.20, 21.8 |
| `public-catalog` | 7.9, 15.12, 15.13, 15.14, 18.10, 21.8 |
| `room-dashboard` | 7.9, 7.11 |
| `popular-rooms` | 16.10, 16.11, 16.12 |
| `model-service-chatbot` | 13.16, 14.12 |

Kriteria **[nyata]** yang tidak dibuktikan task 23. Dicatat "belum diuji" di task 59 sampai dibuktikan:

| Kriteria | Dibuktikan di |
| --- | --- |
| 8.15 | Spec 12 |
| 14.15 | Spec 11 dan 12 |

10.9 dibuktikan di deploy pratinjau, 23 November 2026 (`docs/testing/deploy-pratinjau.md`).
5.8 dan 8.14 dibuktikan di Task A6 spec 12, 30 November 2026 (`docs/testing/gcp-deployment.md`).
11.21 dibuktikan di Task A7 spec 12, 30 November 2026 (`docs/testing/gcp-deployment.md`).
17.6 diuji di Task A8 spec 12, 30 November 2026 (`docs/testing/gcp-deployment.md`): kesegaran data langsung terbukti tanpa build ulang, tetapi Cloud Run hanya menyalakan 1 instans pada 30 permintaan serentak (`lulus sebagian`).
4.7, 14.13, 14.17, 19.8, dan 20.8 dibuktikan di Tahap B spec 12 (Task B2–B9), 1 Desember 2026 (`docs/testing/gcp-deployment.md`); 14.14 diuji di Task B8 dengan `204 no-store` dan `GET /health` ber-ID-token saat instans `kost-ml` hangat (`lulus sebagian`, skenario cold start 0 instans belum terukur).

## Yang saya putuskan saat menyusun task

Diterima pemilik repo secara tersurat pada 17 November 2026:

- **Kontrak v0.5 menjadi task 1.**
- **Halaman panel minimal** (task 32). Design menaruh `/pengelola` di spec `room-dashboard`, tetapi 8.5, 8.9, dan 8.10 butuh satu halaman panel untuk diuji. Yang dibuat hanya kerangka dengan `requireAdmin()`.
- **Region Cloud Run** `asia-southeast2`, sama dengan Firestore.
- **`sharp` untuk olah gambar**, dengan syarat dipasang di dalam build container dan tidak pernah disalin dari `node_modules` lokal.
- **Gerbang juga berlaku untuk langkah h task 23.**
- **Rules tolak-semua dipastikan berlaku sebelum kamar contoh ditulis** (langkah c task 23), dan **bucket foto tidak ditautkan ke Firebase Storage**. Keduanya disetujui lewat rencana kerja.

Ikut disetujui bersama berkas ini, tetapi tidak disebut satu per satu:

- **Nomor task datar**, 1 sampai 59, supaya tidak tertukar dengan nomor kriteria seperti 1.1.
- **Repository buat dan ubah kamar masuk kerangka** (task 11 dan 12), supaya kamar contoh ditulis lewat jalur yang memvalidasi, bukan langsung ke Firestore.
- **Halaman `/pengelola/masuk` tidak dibuat di spec ini.** Aksi tukar token diuji tanpa form.
- **Alat**: ESLint untuk aturan impor dan pustaka uji rules Firebase untuk task 8. Tidak ada framework, database, atau layanan baru.
- **Perintah baru** `npm run seed-sample-room` dan kode kamar contoh `CONTOH-01`.

Yang saya turunkan dari keputusan "Docker lokal tidak dipasang" dan masih asumsi:

- **Task 22 dan 54 dicentang tanpa image dibangun.** Buktinya di task itu hanya test statis dan build di laptop. Kriteria container baru dinyatakan terbukti setelah deploy: `kost-web` di task 23, `kost-ml` di spec 12.
- **Task 56 berubah** menjadi uji hasil build standalone terhadap emulator, karena Cloud Build tidak menjalankan container dan Cloud Run tidak boleh memakai emulator.
- **`sharp` dimuat satu kali saat image dibangun**, supaya biner yang tidak ikut ketahuan di Cloud Build.
