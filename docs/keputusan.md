# Keputusan Tim — Katalog Online Kamar Kost Umik Susi (A26-CS214)

Disusun dari `CLAUDE.md` bagian 4 (Stack) dan bagian 10 (Keputusan tim) pada 15 November 2026, lalu diperbarui 16 November 2026 dengan keputusan pemilik repo atas design spec `project-foundation` dan atas 15 selisih yang muncul saat requirements spec itu ditulis ulang. Diperbarui lagi 17 November 2026 dengan keputusan pemilik repo tentang uji nyata setelah kerangka, dan dengan keputusan yang menyertai persetujuan `requirements.md`, `design.md`, dan `tasks.md` spec itu. Status memakai tiga nilai: dikonfirmasi, asumsi, terbuka. Baris berstatus dikonfirmasi mencantumkan sumbernya di kolom terakhir. "Belum ditetapkan" berarti belum ada nama yang ditunjuk untuk mengonfirmasi; pemilik spec dari `CLAUDE.md` bagian 3 dicantumkan hanya sebagai petunjuk.

## Penyimpangan dari Project Plan

Repo ini menyimpang dari Project Plan dengan sengaja.

Alasan yang dinyatakan pemilik repo: repo ini repo pribadi sebagai pembanding versi tim, jadi tidak terikat Project Plan.

Penyimpangan menyangkut stack dan satu fitur: "kamar paling diminati" diganti "Paling banyak ditanyakan". Cakupan fitur lain, aturan data, dan aturan model di `CLAUDE.md` tidak diubah.

Kolom "Alasan" di tabel berikut hanya memuat aturan yang ditetapkan pemilik repo. Bila tidak ada aturan khusus, yang berlaku adalah alasan umum di atas.

| Hal | Project Plan | Repo ini | Alasan |
| --- | --- | --- | --- |
| Frontend dan backend | React untuk frontend dan Node.js untuk backend (tabel sumber daya, baris "Aplikasi web, database, dan foto"). | Next.js (App Router) dengan TypeScript, dirender di server. Frontend dan backend satu basis kode. Tanpa folder `api/` dan tanpa Express. | Halaman publik dirender di server, dan setiap halaman kamar punya judul, deskripsi, dan gambar pratinjau sendiri untuk tautan yang dibagikan. Setelah pengelola menyimpan, halaman terkait langsung diperbarui. |
| Database | PostgreSQL yang dikelola Supabase. | Firestore (database default). Kode kamar menjadi ID dokumen. | Tidak dinyatakan khusus. |
| Foto | Supabase Storage. | Cloud Storage lewat modul adaptor, bucket privat. Foto diperkecil dan dikonversi saat diunggah. | Tidak dinyatakan khusus. |
| Login pengelola | "Autentikasi di sisi server", tanpa menyebut penyedia. | Firebase Authentication di browser, lalu server menukarnya menjadi cookie sesi httpOnly. | Setiap halaman dan aksi pengelola memeriksa cookie dan claim admin di server. |
| Model generatif | Gemini API melalui API key; "kunci API disimpan di server". | Gemini di Vertex AI lewat service account, dipanggil hanya dari `ml`. | Tidak ada kunci rahasia. |
| Akses layanan model | Layanan AI dapat diakses melalui URL publik, dan dokumentasi API dapat dipakai untuk pengujian mandiri. Aksesnya dibatasi sesuai kebutuhan backend. | `kost-ml` privat. Hanya service account `kost-web` yang boleh memanggilnya, dengan ID token. `/docs` tidak terbuka untuk umum; skemanya diekspor ke `docs/openapi.json`. | Tidak ada token bersama. |
| Alur fakta kamar untuk chatbot | Layanan model mengambil fakta kamar yang sudah terverifikasi. | `web` mengambil fakta kamar lalu mengirimnya ke `ml`. `ml` tidak menyentuh database. | Hanya kode server di `web/lib/server` yang menyentuh Firestore dan Storage. Security rules menolak semua akses klien. |
| Jumlah layanan dan rahasia | Frontend, backend, dan layanan model terpisah; memakai "secret environment". | Dua layanan Cloud Run: `kost-web` (publik, output standalone) dan `kost-ml` (privat). | Tidak ada Secret Manager, Supabase, nginx, atau kunci rahasia. |
| Kamar paling diminati | Fitur wajib. Peringkat harus bisa ditelusuri ke data acuan yang disetujui pengelola. Ukuran penyewaan tidak boleh diganti jumlah klik, dan jumlah klik tidak disebut sebagai jumlah penyewaan. | "Paling banyak ditanyakan": jumlah klik tombol WhatsApp per kamar dalam 30 hari terakhir, dengan keterangan sumber dan periode di layar. Tidak disebut penyewaan atau peminatan. | Ditetapkan pemilik repo, 16 November 2026. Alasan khusus tidak dinyatakan. |
| Pencatatan klik WhatsApp | Bagian dari "Analitik interaksi katalog", fitur tambahan. | Fitur wajib. Klik dari sesi pengelola tidak dihitung. | Menjadi dasar "Paling banyak ditanyakan". |
| Dataset harga | Dataset harga "bersumber dari data Mamikost". | Dataset Mamikost tidak dipakai. Prediksi harga tetap spec tambahan yang tidak dibuka. | Ditetapkan pemilik repo, 16 November 2026. Alasan khusus tidak dinyatakan. |
| Alat uji dan lingkungan lokal | Tidak menyebut alat. | Vitest, Playwright dengan layar HP untuk alur utama, pytest untuk `ml`. Lokal memakai Firebase Emulator Suite. | Bukan penyimpangan; dicatat sebagai pilihan stack. |

Akibat untuk pelaporan:

- Indikator dan rencana pengujian di `docs/project-plan.md` yang menyebut "endpoint pengelolaan", "backend", "skema database", atau layanan AI di URL publik tidak bisa dipenuhi dalam bentuk yang sama. Bukti uji harus menyebut mekanisme yang benar-benar dipakai di repo ini.
- Indikator "Kamar paling diminati" di Project Plan tidak diklaim terpenuhi. Yang dilaporkan adalah "Paling banyak ditanyakan" dengan sumber dan periodenya.
- Hasil repo ini tidak dilaporkan sebagai pemenuhan Project Plan versi tim.

## Daftar keputusan

### Stack

| Keputusan | Pilihan saat ini | Status | Siapa yang harus mengonfirmasi |
| --- | --- | --- | --- |
| Frontend dan backend (`web`) | Next.js (App Router) dengan TypeScript, dirender di server. Satu basis kode; tanpa folder `api/` dan tanpa Express. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 15 November 2026 |
| Tampilan | Tailwind CSS, mobile-first | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 15 November 2026 |
| Validasi | Zod, satu skema untuk form dan server | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 15 November 2026 |
| Layanan model (`ml`) | Python, FastAPI, scikit-learn, pandas, di Cloud Run sebagai layanan privat. Hanya service account `kost-web` yang boleh memanggilnya, dengan ID token. Tanpa token bersama. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 15 November 2026 |
| Database | Firestore (database default). Kode kamar menjadi ID dokumen. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 15 November 2026 |
| Penyimpanan foto | Cloud Storage lewat modul adaptor. Foto diperkecil dan dikonversi saat diunggah. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 15 November 2026 |
| Model generatif | Gemini di Vertex AI lewat service account, dipanggil hanya dari layanan `ml` | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 15 November 2026 |
| Login pengelola | Firebase Authentication di browser, lalu server menukarnya menjadi cookie sesi httpOnly. Setiap halaman dan aksi pengelola memeriksa cookie dan claim admin di server. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 15 November 2026 |
| Hosting | Google Cloud Run, dua layanan: `kost-web` (publik, output standalone) dan `kost-ml` (privat). Tanpa Secret Manager, Supabase, atau nginx. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 15 November 2026 |
| Kunci | Tidak ada kunci rahasia. `FIREBASE_WEB_API_KEY` diterima sebagai pengenal publik. Menggantikan rumusan "tidak ada API key". | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Batas akses data | Hanya kode server di `web/lib/server` yang menyentuh Firestore dan Storage. Security rules menolak semua akses klien. `web` mengambil fakta kamar lalu mengirimnya ke `ml`; `ml` tidak menyentuh database. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 15 November 2026 |
| Alat uji | Vitest, Playwright dengan layar HP untuk alur utama, pytest untuk `ml` | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 15 November 2026 |
| Lingkungan lokal | Firebase Emulator Suite | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 15 November 2026 |

### Design `project-foundation`

| Keputusan | Pilihan saat ini | Status | Siapa yang harus mengonfirmasi |
| --- | --- | --- | --- |
| Usulan design | Delapan belas usulan di `design.md` diterima semua. Daftarnya ada di `design.md` bagian "Design Decisions". | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Penyajian foto | Bucket privat; foto disajikan route `/foto/...` di `kost-web`. Menggantikan keputusan lama "bucket baca publik". | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Metode masuk dan masa sesi | Email dan kata sandi lewat Firebase Authentication. Sesi berlaku 7 hari. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Identitas kamar | Kamar diidentifikasi dengan kode unik, yang menjadi ID dokumen. Kode tidak bisa diubah setelah kamar dibuat. Nama kamar opsional sebagai label. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Path halaman | Bahasa Indonesia (`/kamar/{code}`, `/pengelola`). Route API tetap bahasa Inggris. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Judul bagian `design.md` | Nama baku Kiro dalam bahasa Inggris; isi tetap bahasa Indonesia. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Pengaman emulator | `kost-web` menolak mulai bila variabel emulator terpasang di Cloud Run. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Pembungkus aksi pengelola | Semua Server Action pengelola dibungkus satu fungsi `adminAction()` yang memeriksa cookie sesi dan claim admin. Ada test yang memanggil setiap aksi tanpa sesi dan memastikan semuanya ditolak. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Unggah foto | Lewat route handler, bukan Server Action. Foto diperkecil di browser sebelum dikirim; server tetap memvalidasi format dan ukuran. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Memori `kost-web` | 1 GiB | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Akses route foto | Route `/foto/...` hanya melayani foto kamar terverifikasi, kecuali ada sesi pengelola. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Batas chat | `POST /api/chat` punya batas panjang pesan, batas jumlah pesan per pengunjung, dan pesan error yang jelas saat batas tercapai. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Pengenal pengunjung chat | Cookie berisi ID acak dengan penghitung harian di Firestore, tanpa data pribadi, ditambah batas harian untuk semua pengunjung sebagai pengaman biaya. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Pemanasan layanan model | Widget chat mengirim permintaan pemanasan ke `kost-ml` saat dibuka. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Pembuatan kamar | Kamar dibuat dengan `create()` Firestore, yang gagal bila kode sudah ada. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Akun pengelola | Dibuat dan diberi claim admin lewat skrip Admin SDK. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Dokumentasi API `ml` | `openapi.json` `kost-ml` diekspor ke `docs/`. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Uji nyata setelah kerangka | Task pertama setelah kerangka (irisan tipis) di `tasks.md` spec `project-foundation`: halaman `/kamar/{code}` dideploy dan dibuka di HP lewat URL Cloud Run, tautannya dibagikan di WhatsApp, dan pratinjau menampilkan judul, harga, serta foto. Task itu juga membuktikan `generateMetadata` dan Cache Components. Menggantikan rumusan 16 November 2026, "task pertama setelah fondasi". | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 17 November 2026 |
| Prasyarat manual uji nyata | P1 sampai P5 (proyek Google Cloud, billing, budget alert, Firestore di `asia-southeast2`, login gcloud) dan Q1 sampai Q6 (API, bucket foto, service account `kost-web`, nilai konfigurasi Firebase, foto contoh, HP dengan WhatsApp) dijalankan pemilik repo sendiri. Perintahnya ditulis di `docs/setup-gcp.md` dan tidak dijalankan Claude. Task uji nyata tidak dimulai sebelum pemilik repo mengonfirmasi prasyarat itu siap. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 17 November 2026 |
| Lokasi Firestore | `asia-southeast2`. Lokasi tidak bisa diubah setelah database dibuat. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 17 November 2026 |
| Kamar untuk uji nyata | Satu kamar contoh berlabel data simulasi. Harganya Rp750.000, sebagai data simulasi, bukan tarif Kost Umik Susi. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 17 November 2026 |
| Bukti uji nyata | Dicatat di `docs/testing/` dengan tangkapan layar, bukan disimpulkan. Tangkapan layar tidak memuat nomor telepon, nama kontak, atau isi percakapan pribadi. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 17 November 2026 |
| Bila pratinjau gagal | Berhenti dan laporkan sebelum mengerjakan task berikutnya. Berlaku juga bila data yang diubah tidak tampil tanpa build ulang. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 17 November 2026 |
| Harga di pratinjau | Harga per bulan ditulis di awal deskripsi pratinjau (kriteria 18.1). | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 17 November 2026 |
| Persetujuan spec `project-foundation` | `requirements.md`, `design.md`, dan `tasks.md` disetujui. Belum ada task yang dikerjakan. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 17 November 2026 |
| Kontrak v0.5 | Penyesuaian `docs/api-contract.md` menjadi task 1 di `tasks.md`. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 17 November 2026 |
| Halaman panel minimal | Spec `project-foundation` membuat `/pengelola` sebagai kerangka yang memanggil `requireAdmin()`, untuk menguji sesi. Isinya tetap milik spec `room-dashboard`. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 17 November 2026 |
| Region Cloud Run | `asia-southeast2`, sama dengan Firestore. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 17 November 2026 |
| Pustaka olah gambar | `sharp`. Syaratnya: dipasang di dalam build container dan tidak pernah disalin dari `node_modules` lokal. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 17 November 2026 |
| Versi Python `ml` | 3.12. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 17 November 2026 |
| Docker lokal | Tidak dipasang. Kriteria container di task 22, 54, dan 56 dicatat "diuji lewat Cloud Build saat deploy", bukan "belum diuji". | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 17 November 2026 |
| Rules di proyek sungguhan | Aturan tolak-semua di `firestore.rules` dipastikan berlaku sebelum kamar contoh ditulis (kriteria 22.11). Pemasangannya butuh persetujuan eksplisit. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 17 November 2026, lewat persetujuan rencana kerja |
| Bucket foto | Bucket Cloud Storage biasa dengan akses seragam dan pencegahan akses publik, tidak ditautkan ke Firebase Storage. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 17 November 2026, lewat persetujuan rencana kerja |
| Akibat "Docker lokal tidak dipasang" | Rincian yang diturunkan Claude: bukti pengaman emulator tinggal test dengan `K_SERVICE` tiruan pada hasil build standalone; task 22 dan 54 dicentang dari test statis, dan kriteria container baru dinyatakan terbukti setelah deploy (`kost-web` di task 23, `kost-ml` di spec 12); task 56 menjadi uji hasil build standalone terhadap emulator; `sharp` dimuat satu kali saat image dibangun. | asumsi | Pemilik repo |
| Versi ESLint dan TypeScript di `web` | ESLint 9.39.5 dan TypeScript 6.0.3, diterima sementara. npm menandai ESLint 9.39.5 "no longer supported", dan versi terbaru saat itu 10.15.0. Alasannya (diperiksa dari `web/package-lock.json`): `eslint-config-next` 16.4.6 membawa `eslint-plugin-import` 2.32.0, `eslint-plugin-jsx-a11y` 6.10.2, dan `eslint-plugin-react` 7.37.5, yang peer dependency-nya berhenti di ESLint 9. Untuk TypeScript: `typescript-eslint` 8.73.0 menuntut versi di bawah 6.1, sedangkan versi terbaru 7.0.2. Tidak memakai `--force` atau `--legacy-peer-deps`. **Ditinjau ulang** saat konfigurasi lint Next.js mendukung ESLint 10. | dikonfirmasi (sementara) | Sudah dikonfirmasi; sumber: pemilik repo, 17 November 2026. Yang disebut pemilik repo adalah ESLint; keterangan TypeScript ditambahkan Claude |
| Opsi `partialPrefetching` di `next.config.ts` | `true`. Next.js 16.4.6 menampilkan peringatan saat `cacheComponents` aktif tanpa opsi ini; dokumentasi Next.js menganjurkan `true` untuk proyek baru. Ditemukan saat task 2. Setelah dipasang, peringatan tidak muncul lagi di build dan dev (catatan P-1 dan P-2 di `docs/testing/project-foundation.md`). | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 17 November 2026 |
| Cakupan fondasi | Spec `project-foundation` mengerjakan mekanisme server. Kriteria layar ditulis di requirements fondasi, tetapi dikerjakan spec pemiliknya. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Rincian turunan design | Rincian bertanda [turunan] di `design.md` (T1 sampai T16 tanpa T12, ditambah T19 skema kamar dari task 10 dan T20 angka batas waktu Firestore; T12, T17, dan T18 sudah ditetapkan atau diterima pemilik repo pada 17 November 2026), antara lain: 20 pesan per pengunjung per hari; 500 pesan per hari untuk semua pengunjung; hari dihitung dalam WIB; tiga kamar teratas di "Paling banyak ditanyakan"; klik berulang dihitung semua; "terverifikasi" pada route foto berarti kamar aktif dan `verified`; path dan nama route baru; nilai bawaan batas waktu (T14); isi daftar izin bentuk publik kamar (T15); perilaku aksi tukar token, route foto, dan route klik saat sesi tidak bisa diperiksa (T16). | asumsi | Pemilik repo |
| Pemisahan test emulator | `npm test` hanya menjalankan test unit; test yang butuh emulator dipisahkan lewat folder `web/tests/emulator/` sehingga tidak ikut terkumpul, bukan di-skip. `npm run test:emulator` menjalankan `firebase emulators:exec --only auth,firestore,storage --project demo-kost-umik-susi` dengan konfigurasi Vitest khusus test emulator. `npm run test:all` menjalankan keduanya berurutan dan gagal bila salah satunya gagal. Sebuah task baru boleh dicentang setelah `npm run test:all` lulus, bukan hanya `npm test`. Nama project `demo-kost-umik-susi` [turunan]. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 17 November 2026 (nama project: asumsi Claude) |
| Batas waktu Firestore dan simpan kamar yang aman diulang | Setiap panggilan Firestore di repository dibungkus batas waktu sendiri: baca 10 detik, tulis 15 detik, termasuk transaksi. Pengaturan percobaan ulang pustaka yang tidak terdokumentasi tidak diubah. Saat batas waktu tercapai: `SERVICE_UNAVAILABLE` dengan pesan yang menyarankan mencoba lagi. Simpan kamar baru aman diulang: form tambah kamar membuat satu ID permintaan UUID versi 4 saat dibuka dan mengirimnya bersama data; ID disimpan di dokumen kamar sebagai `createRequestId`, field khusus pengelola yang tidak pernah tampil di katalog publik; bila `create()` gagal karena kode sudah ada, dokumennya dibaca: ID sama berarti berhasil, ID berbeda atau tidak ada berarti kode sudah dipakai. Panggilan yang dihentikan bisa tetap diproses pustaka di latar belakang; simpan yang aman diulang adalah penangkalnya. Ditetapkan setelah task 11 mengukur percobaan ulang `Commit` sampai 10 menit. Angka 10 dan 15 detik [turunan], disetel ulang setelah ada pengukuran di Cloud Run. Requirements 6.1, 6.4, 6.5, 6.18, 6.21 sampai 6.24, 7.12. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 18 November 2026 (angka batas waktu: [turunan]) |
| Perintah `web` (dev, build, test, skrip) | dev: `npm run dev`; build: `npm run build`; test: `npm test` (Vitest, test unit), `npm run test:emulator` dan `npm run test:all` (lihat baris "Pemisahan test emulator"), dan `npm run test:e2e` (Playwright); akun pengelola: `npm run create-admin`; kamar contoh simulasi untuk uji nyata: `npm run seed-sample-room` (ditambahkan 17 November 2026). Berlaku setelah spec `project-foundation` diimplementasikan. | asumsi | Pemilik repo |
| Perintah `ml` dan lokal (dev, test, pipeline, ekspor, emulator) | dev: `uvicorn app.main:app --reload`; test: `pytest`; pipeline: `python -m pipelines.<nama>`; ekspor: `python -m app.export_openapi`; emulator: `firebase emulators:start`. Berlaku setelah spec `project-foundation` diimplementasikan. | asumsi | Pemilik repo |

### Requirements `project-foundation`

Keputusan atas 15 selisih antara `requirements.md` dan `design.md`. Nomor di kolom pertama sama dengan nomor selisih di `requirements.md` bagian "Keputusan atas selisih dengan design".

| No | Keputusan | Pilihan saat ini | Status | Siapa yang harus mengonfirmasi |
| --- | --- | --- | --- | --- |
| 1 | Impor Admin SDK di luar `web/lib/server` | `web/scripts`, `web/tests`, dan `web/e2e` dikecualikan. Syaratnya: kode aplikasi tidak boleh mengimpor apa pun dari ketiga folder itu, dan itu ditegakkan aturan lint. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| 2 | `kost-ml` saat `GEMINI_MODEL` kosong | Berhenti saat mulai. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| 3 | Uji pengaman emulator | Tidak diuji di Cloud Run. Buktinya test dengan `K_SERVICE` tiruan. Bukti dari container lokal dibuang pada 17 November 2026, karena Docker lokal tidak dipasang. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026; diubah 17 November 2026 |
| 4 | Body `GET /health` milik `kost-web` | Datar, tanpa pembungkus `data`, sebagai pengecualian yang ditulis di kontrak. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| 5 | Field kamar yang dikirim ke publik | Daftar izin: hanya field yang ditampilkan katalog, ditambah penanda simulasi. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| 6 | Kamar draf di ringkasan dashboard | Semua kamar aktif dihitung, termasuk draf. Dashboard menampilkan jumlah kamar draf sebagai angka terpisah, supaya bisa dicocokkan dengan jumlah kamar di katalog. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| 7 | Firebase Authentication tidak terjangkau saat sesi diperiksa | Ditolak dengan 503 dan pesan coba lagi. Tidak diarahkan ke halaman masuk. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| 8 | Header `Origin` kosong pada route pengelola | Ditolak 403. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| 9 | Pola ID cookie `visitor` | UUID versi 4. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| 10 | Kedua batas chat tercapai bersamaan | Batas harian semua pengunjung didahulukan (`CHAT_DAILY_LIMIT_REACHED`). | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| 11 | `fallback_reason` saat `ML_BASE_URL` kosong | `ml_unavailable`. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| 12 | Nilai bawaan batas waktu | Gemini 10 detik dan `kost-ml` 15 detik, bertanda [turunan]. Diukur ulang setelah `kost-ml` di-deploy. | asumsi | Pemilik repo, setelah pengukuran |
| 13 | Aturan seri "Paling banyak ditanyakan" | Bila seri melewati tiga kamar, daftar dipotong tiga menurut kode kamar. Kamar dengan nol klik dalam periode tidak ditampilkan. Bila belum ada klik sama sekali, tampil keterangan bahwa data belum ada. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| 14 | Sumber nama kost | Konstanta di satu modul server, bukan environment variable. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| 15 | Alur utama Playwright | Spec `project-foundation` menguji halaman yang sudah ada. Alur penuh dari masuk sampai katalog menampilkan perubahan menjadi kriteria spec 2 sampai 4. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |

Catatan:

- `docs/api-contract.md` menjadi v0.5 pada 17 November 2026 (task 1 spec `project-foundation`) dan sudah memuat keputusan 4, 7, 8, 9, dan 10. Versi 0.5 disetujui pemilik repo pada 17 November 2026.
- `CLAUDE.md` bagian 3 diselaraskan pada 17 November 2026 atas permintaan pemilik repo: uji nyata adalah task pertama setelah kerangka di dalam spec 1. Pada hari yang sama, juga atas permintaan pemilik repo, bagian 4 ditambah versi Python (3.12) dan `sharp` beserta syarat pemasangannya. Bagian lain `CLAUDE.md` tidak diubah.
- Keputusan 1 mempersempit kalimat di `CLAUDE.md` bagian 5, "Hanya kode server di `web/lib/server` yang menyentuh Firestore dan Storage": skrip akun pengelola dan test juga memakai Admin SDK. Untuk kode aplikasi, kalimat itu tetap berlaku.

### Fitur, data, dan model

| Keputusan | Pilihan saat ini | Status | Siapa yang harus mengonfirmasi |
| --- | --- | --- | --- |
| Nilai status kamar | Tiga nilai: tersedia, terisi, belum terkonfirmasi | dikonfirmasi | Sudah dikonfirmasi; sumber: Project Plan, tabel fitur dan rencana pengujian |
| Porsi AI | Chatbot, klasifikasi pertanyaan, clustering, dan layanan FastAPI adalah pekerjaan wajib. Syarat: katalog tetap berjalan tanpa layanan model. | dikonfirmasi | Sudah dikonfirmasi; sumber: Project Plan |
| "Paling banyak ditanyakan" | Menggantikan "kamar paling diminati". Isinya jumlah klik tombol WhatsApp per kamar dalam 30 hari terakhir, dengan keterangan sumber dan periode di layar. Data acuan yang diisi pengelola tidak dipakai lagi. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Pencatatan klik WhatsApp | Fitur wajib. Klik dari sesi pengelola tidak dihitung. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Dataset Mamikost | Tidak dipakai. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Kedudukan prediksi harga | Tetap di luar cakupan: spec tambahan `price-prediction` tetap terdaftar tetapi tidak dibuka. Endpoint-nya tidak dibuat. | dikonfirmasi | Sudah dikonfirmasi; sumber: pemilik repo, 16 November 2026 |
| Sumber dataset harga | Belum dipilih, dan hanya diperlukan bila `price-prediction` dibuka. Batasnya: hanya dataset publik berlisensi jelas; tanpa scraping; bukan Mamikost. | terbuka | Belum ditetapkan; pemilik spec `price-prediction`: Andi |
| Cara klasifikasi pertanyaan | Model ringan yang dilatih untuk intent dengan data latih dan uji terpisah. Gemini hanya menyusun jawaban. | asumsi | Andi |
| Pemisahan endpoint klasifikasi dan chatbot | Endpoint klasifikasi dan chatbot terpisah | asumsi | Andi dan checklist Asah |
| Objek clustering | Belum dipilih: data primer kamar atau dataset pembanding. Satu dataset untuk kedua konfigurasi. | terbuka | Belum ditetapkan; pemilik spec `clustering-comparison`: Andi, Abhista, Bondan |
| Letak logika cleaning | Ditulis sebagai skrip di `ml/pipelines` dan dipanggil dari notebook, sehingga notebook tetap bisa dijalankan ulang. | asumsi | Bondan |
| Letak template prompt | Disimpan di layanan `ml`. Kata "backend" di Project Plan dibaca sebagai sisi server. | asumsi | Andi |
