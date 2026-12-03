# Requirements — project-foundation

> **Status:** ditulis ulang 16 November 2026 dari `design.md` yang disetujui pada tanggal yang sama. Kelima belas selisih dengan design sudah diputuskan pemilik repo pada 16 November 2026 dan diterapkan di berkas ini dan di `design.md`. Pada 17 November 2026 pemilik repo mengubah letak dan isi uji nyata serta cara membuktikan kriteria container (Requirement 3, 18, 20, dan 22); rinciannya ada di bagian "Perubahan 17 November 2026". Berkas ini disetujui pemilik repo pada 17 November 2026, termasuk perubahan itu. Pada 18 November 2026 pemilik repo menambah batas waktu Firestore dan simpan kamar baru yang aman diulang (Requirement 6 dan 7.12); rinciannya ada di bagian "Perubahan 18 November 2026". Versi lama untuk stack React, Express, dan PostgreSQL di Supabase ada di commit `9d41b0b`.
>
> **Catatan urutan:** atas permintaan pemilik repo, design ditulis dan disetujui lebih dulu. Berkas ini menurunkan kriteria dari design itu. Rincian yang saya butuhkan supaya kriteria bisa diuji tetapi tidak ada di design diajukan sebagai selisih, lalu diputuskan pemilik repo. Hasilnya ada di bagian "Keputusan atas selisih dengan design".
>
> **Sumber:** `design.md` di folder ini, `docs/api-contract.md` (v0.5 sejak 17 November 2026; kelima keputusan atas selisih yang menyangkut kontrak, yaitu nomor 4, 7, 8, 9, dan 10, sudah tertulis di sana), `docs/keputusan.md`, `CLAUDE.md` bagian 5, 7, 8, 11, dan 12, serta tabel indikator (bagian B) dan rencana pengujian (bagian F) di `docs/project-plan.md`.
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, dan `SHALL` tetap berbahasa Inggris. Subjek "THE SYSTEM" diganti nama layanan, route, atau modul yang diuji, supaya jelas siapa yang harus memenuhi.
>
> **Penanda:**
>
> - **[turunan]**: angka atau nama dari rincian T1 sampai T16 di `design.md` (tanpa T12) dan rincian sesudahnya. T1 sampai T67 sudah diterima pemilik repo, bertahap hingga 23 November 2026 (T12, T17, dan T18 sejak 17 November 2026; T1 sampai T39 hingga 20 November 2026); tandanya dipertahankan sebagai penunjuk asal. Rincian baru berstatus asumsi sampai dikonfirmasi.
> - **[belum terverifikasi]**: bergantung pada perilaku yang belum ditemukan di dokumentasi resmi dan dibuktikan saat task dikerjakan.
> - **[layar: `nama-spec`]**: kriteria tampilan. Ditulis di sini karena memakai mekanisme fondasi, tetapi dikerjakan dan diuji spec yang disebut.
> - **[nyata]**: tidak bisa dibuktikan di Firebase Emulator Suite atau di mesin lokal. Daftarnya ada di bagian "Belum bisa diuji di emulator".
> - **(Keputusan n)**: mengikuti keputusan pemilik repo atas selisih nomor n; lihat bagian "Keputusan atas selisih dengan design".
> - **(Keputusan 17 November 2026)**: mengikuti keputusan pemilik repo tentang uji nyata; lihat bagian "Perubahan 17 November 2026".
>
> **Hasil uji:** semua 62 task selesai; peta bukti per kriteria ada di `docs/testing/project-foundation-bukti.md` (237 lulus, 11 lulus sebagian, 12 belum diuji **[nyata]**, 19 dikerjakan spec lain **[layar]**). Catatan run ada di `docs/testing/project-foundation.md`.

## Cakupan

Termasuk: kerangka repo dan batas server, konfigurasi, pengaman emulator, `GET /health`, koleksi Firestore dan security rules, repository kamar, sesi pengelola, `adminAction()`, skrip akun pengelola, unggah dan penyajian foto, batas chat, pemanasan dan klien `kost-ml`, pencatatan klik WhatsApp, pembacaan "Paling banyak ditanyakan", pembaruan halaman setelah simpan, metadata halaman kamar, dasar `kost-ml`, container, lingkungan lokal, dan uji nyata setelah kerangka.

Tidak termasuk:

- Tampilan layar fitur bisnis. Yang ditulis di sini hanya kriteria layar yang melekat pada mekanisme fondasi, bertanda **[layar]**. Kriteria layar lain ditulis spec pemiliknya.
- Isi jawaban chatbot, `POST /classify`, dan `POST /chat` milik `kost-ml` (spec 10 dan 11).
- Deploy ke Cloud Run (spec 12), kecuali uji nyata di Requirement 22.
- Prediksi harga, filter katalog, dan analitik kunjungan.

## Istilah

| Istilah | Arti |
| --- | --- |
| Kamar publik | Kamar dengan `isActive` benar dan `verificationStatus` bernilai `verified`. |
| Sesi pengelola yang sah | Cookie `__session` yang lolos verifikasi, tidak dicabut, dan memuat claim `admin`. |
| Sesi tidak bisa diperiksa | Firebase Authentication tidak terjangkau saat cookie `__session` diperiksa, sehingga sah atau tidaknya tidak diketahui. Ini bukan "tanpa sesi". |
| Kode aplikasi | Berkas di `web/app`, `web/components`, dan `web/lib`, serta `web/instrumentation.ts`, `web/proxy.ts`, dan `web/next.config.ts`. |
| Aksi panel | Server Action yang diekspor dari berkas `actions.ts` di bawah `web/app/pengelola/(panel)/`. |
| Hari WIB | Tanggal kalender dalam UTC+7. Hari berganti pada pukul 17.00 UTC. |
| Jendela 30 hari | Hari WIB ini dan 29 hari sebelumnya. |
| Bentuk error kontrak | Body berisi `error.code`, `error.message`, dan `error.details` bila ada, sesuai `docs/api-contract.md` bagian 1.3. |
| Variabel emulator | `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`, dan `FIREBASE_STORAGE_EMULATOR_HOST`. |

## Requirement 1 — Kerangka repo dan batas server

**User story:** Sebagai anggota tim, saya ingin batas antara kode server, kode browser, dan layanan model dijaga oleh alat, supaya spec lain bisa dikerjakan paralel tanpa membuka akses data ke browser.

Acceptance criteria:

- **1.1** THE repo SHALL memuat folder `web` dan `ml` dengan susunan di `design.md` bagian "Kerangka repo", masing-masing dengan berkas dependensi sendiri (`web/package.json` dan `ml/requirements.txt`), dan tidak memuat folder `api/` di akar repo.
- **1.2** THE folder `web/app` SHALL menaruh halaman publik di bawah `(public)/` dan halaman pengelola di bawah `pengelola/`, dan tidak memuat modul selain berkas route, berkas metadata, dan `actions.ts`.
- **1.3** THE setiap modul di `web/lib/server` SHALL ditandai `server-only`.
- **1.4** IF sebuah modul `web/lib/server` diimpor dari komponen klien, THEN THE `npm run build` SHALL gagal.
- **1.5** IF sebuah berkas di luar `web/lib/server`, `web/scripts`, `web/tests`, dan `web/e2e` mengimpor Admin SDK atau pustaka Google Cloud, THEN THE pemeriksaan lint SHALL gagal dan menyebut berkas itu. (Keputusan 1)
- **1.6** THE modul `firebase` SHALL menjadi satu-satunya modul `web/lib/server` yang menginisialisasi Admin SDK, dan THE modul `storage` SHALL menjadi satu-satunya modul yang menyentuh bucket.
- **1.7** THE `web/lib/schemas` SHALL tidak mengimpor apa pun dari `web/lib/server`.
- **1.8** THE `web/lib/firebase-client.ts` SHALL hanya diimpor komponen form masuk.
- **1.9** THE kode di `web` dan `ml` SHALL tidak saling mengimpor.
- **1.10** THE repo SHALL tidak memuat pemanggilan Gemini atau Vertex AI di luar folder `ml`.
- **1.11** THE folder `ml` SHALL tidak memuat kode yang membaca atau menulis Firestore atau Cloud Storage.
- **1.12** IF kode aplikasi mengimpor apa pun dari `web/scripts`, `web/tests`, atau `web/e2e`, THEN THE pemeriksaan lint SHALL gagal dan menyebut berkas itu. (Keputusan 1)

## Requirement 2 — Konfigurasi tanpa kunci rahasia

**User story:** Sebagai anggota tim, saya ingin konfigurasi tiap layanan jelas dan bebas kunci rahasia, supaya satu image bisa dipakai di semua lingkungan dan tidak ada rahasia yang bisa bocor dari repo atau browser.

Variabel saat mulai:

| Layanan | Wajib | Opsional |
| --- | --- | --- |
| `kost-web` | `PUBLIC_BASE_URL`, `GOOGLE_CLOUD_PROJECT`, `FIREBASE_WEB_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `STORAGE_BUCKET`, `KOST_ADDRESS` | `PORT`, `ML_BASE_URL`, `ML_TIMEOUT_SECONDS`, `WHATSAPP_NUMBER`, `KOST_MAP_LAT`, `KOST_MAP_LNG` |
| `kost-ml` | `GEMINI_MODEL` | `PORT`, `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION`, `GEMINI_TIMEOUT_SECONDS` |

Acceptance criteria:

- **2.1** THE tiap layanan SHALL menyediakan `.env.example` yang memuat semua nama variabel pada tabel di atas, dan untuk `kost-web` juga ketiga variabel emulator. Nilai yang terisi SHALL hanya nilai lokal untuk emulator (host emulator dari `firebase.json`, proyek dan bucket `demo-kost-umik-susi`, `http://localhost:3000`, alamat `kost-ml` di `127.0.0.1`) atau nilai buatan yang diberi komentar "buatan, hanya untuk emulator", termasuk nomor WhatsApp berpola jelas palsu dan alamat serta titik peta buatan, dan contoh nama model Gemini. THE `.env.example` SHALL tidak memuat kunci rahasia, nilai proyek sungguhan, atau nomor, alamat, dan koordinat kost yang sebenarnya. (Pemilik repo, 22 November 2026; lihat "Perubahan 22 November 2026".)
- **2.2** IF satu variabel wajib `kost-web` kosong atau tidak ada saat server mulai, THEN THE `kost-web` SHALL berhenti dengan kode keluar bukan nol dan pesan yang menyebut nama variabel itu, tanpa menampilkan nilai variabel mana pun. Penghentian proses dari `instrumentation.ts` pada server standalone dibuktikan 17 November 2026 (`docs/testing/project-foundation.md`, task 6).
- **2.3** IF `GEMINI_MODEL` kosong saat `kost-ml` mulai, THEN THE `kost-ml` SHALL berhenti dengan kode keluar bukan nol dan pesan yang menyebut nama variabel itu. (Keputusan 2)
- **2.4** WHEN semua variabel wajib terisi dan semua variabel opsional kosong, THE layanan SHALL mulai dan menjawab `GET /health`.
- **2.5** WHILE `kost-ml` berjalan tanpa kredensial Vertex AI, THE `kost-ml` SHALL tetap mulai dan menjawab `GET /health`.
- **2.6** THE kode `web` SHALL tidak membaca variabel berawalan `NEXT_PUBLIC_`.
- **2.7** WHEN satu hasil build `kost-web` dijalankan dua kali dengan nilai `PUBLIC_BASE_URL` yang berbeda, THE `kost-web` SHALL memakai nilai yang diberikan saat berjalan, tanpa build ulang.
- **2.8** THE hasil build dan HTML yang dikirim `kost-web` SHALL tidak memuat kunci, token, atau kredensial selain `FIREBASE_WEB_API_KEY` dan `FIREBASE_AUTH_DOMAIN`, dan kedua nilai itu SHALL hanya dikirim ke halaman `/pengelola/masuk`.
- **2.9** THE repo, image, dan daftar variabel SHALL tidak memuat berkas kunci service account, kunci rahasia, token bersama, atau rujukan ke Secret Manager.
- **2.10** THE repo SHALL mengabaikan berkas `.env` lewat `.gitignore` dan tetap melacak `.env.example`.
- **2.11** WHILE berjalan, THE tiap layanan SHALL menulis log ke stdout dan tidak menulis cookie, token, email, atau isi pesan pengguna ke log.
- **2.12** THE batas chat, batas foto, dan jumlah kamar di "Paling banyak ditanyakan" SHALL berupa konstanta di kode, bukan environment variable.

## Requirement 3 — Pengaman emulator

**User story:** Sebagai pemilik repo, saya ingin `kost-web` menolak mulai bila variabel emulator terpasang di Cloud Run, supaya Admin SDK tidak pernah menerima token tanpa tanda tangan di lingkungan sungguhan.

Acceptance criteria:

- **3.1** IF `K_SERVICE` terisi dan salah satu variabel emulator terpasang saat `kost-web` mulai, THEN THE `kost-web` SHALL berhenti dengan kode keluar bukan nol dan pesan yang menyebut nama variabel emulator itu, sebelum melayani permintaan apa pun. **[turunan]**
- **3.2** THE pemeriksaan 3.1 SHALL berlaku untuk masing-masing dari ketiga variabel emulator secara terpisah.
- **3.3** IF modul `config` dipakai saat `K_SERVICE` terisi dan salah satu variabel emulator terpasang, THEN THE modul `config` SHALL melempar error dan tidak mengembalikan konfigurasi.
- **3.4** WHILE `K_SERVICE` kosong dan variabel emulator terpasang, THE `kost-web` SHALL mulai dan memakai emulator.
- **3.5** WHEN `K_SERVICE` terisi dan tidak ada variabel emulator yang terpasang, THE `kost-web` SHALL mulai seperti biasa.
- **3.6** THE pesan penolakan SHALL tidak menampilkan nilai variabel mana pun.
- **3.7** **[nyata]** WHILE berjalan di Cloud Run, THE `kost-web` SHALL melihat `K_SERVICE` terisi dan tidak ada variabel emulator yang terpasang. Diperiksa di Requirement 22. Pengaman ini tidak diuji dengan memasang variabel emulator di Cloud Run, karena `CLAUDE.md` bagian 12 melarangnya; buktinya terbatas pada test dengan `K_SERVICE` tiruan, termasuk pada hasil build standalone yang dijalankan di laptop. Docker lokal tidak dipasang, jadi tidak ada bukti dari container lokal. (Keputusan 3; Keputusan 17 November 2026)

## Requirement 4 — `GET /health`

**User story:** Sebagai anggota tim yang men-deploy, saya ingin tiap layanan punya endpoint kesehatan yang ringan, supaya saya tahu layanan hidup tanpa bergantung pada layanan lain.

Kondisi lulus dari Project Plan: baris "Serving model dan aplikasi online" (request, respons, dan kode error sesuai kontrak).

Acceptance criteria:

- **4.1** WHEN `kost-web` menerima `GET /health`, THE `kost-web` SHALL menjawab 200 dengan body JSON datar, tanpa pembungkus `data`, berisi `status` bernilai `ok`, `service` bernilai `kost-web`, `version`, dan `time`. Field-nya mengikuti `docs/api-contract.md` bagian 2.1. (Keputusan 4)
- **4.2** THE `GET /health` milik `kost-web` SHALL dijawab tanpa cookie sesi dan tanpa membaca Firestore, Cloud Storage, Firebase Authentication, atau `kost-ml`.
- **4.3** WHILE Firestore, Cloud Storage, atau `kost-ml` tidak terjangkau, THE `kost-web` SHALL tetap menjawab `GET /health` dengan 200.
- **4.4** WHEN `kost-ml` menerima `GET /health`, THE `kost-ml` SHALL menjawab 200 dengan `status` bernilai `ok`, `service` bernilai `kost-ml`, `version`, dan `time`, tanpa memanggil Gemini.
- **4.5** WHILE Gemini tidak terjangkau, THE `kost-ml` SHALL tetap menjawab `GET /health` dengan 200.
- **4.6** IF `kost-web` atau `kost-ml` menerima `GET /healthz`, THEN THE layanan SHALL memperlakukannya sebagai path tak dikenal.
- **4.7** **[nyata]** IF pemanggil tanpa izin memanggil `GET /health` milik `kost-ml` di Cloud Run, THEN THE Cloud Run SHALL menolaknya sebelum sampai ke `kost-ml`.

## Requirement 5 — Koleksi Firestore dan security rules

**User story:** Sebagai pemilik repo, saya ingin browser tidak pernah bisa membaca atau menulis database dan bucket secara langsung, supaya satu-satunya pintu ke data adalah kode server yang sudah memeriksa hak akses.

Kondisi lulus dari Project Plan: baris "Aplikasi web online" (data tersimpan permanen) dan baris risiko "data yang diakses tanpa izin".

Acceptance criteria:

- **5.1** IF klien tanpa login membaca atau menulis dokumen di koleksi mana pun, THEN THE `firestore.rules` SHALL menolaknya.
- **5.2** IF klien yang sudah login, termasuk akun dengan claim `admin`, membaca atau menulis dokumen di koleksi mana pun, THEN THE `firestore.rules` SHALL menolaknya.
- **5.3** IF klien dengan atau tanpa login membaca atau menulis objek di bucket foto, THEN THE `storage.rules` SHALL menolaknya.
- **5.4** WHEN kode di `web/lib/server` membaca atau menulis lewat Admin SDK, THE Firestore dan Cloud Storage SHALL melayaninya.
- **5.5** THE spec ini SHALL hanya menulis ke koleksi `rooms`, `whatsappClickDays`, `chatQuotaDays`, dan `chatVisitorQuotas`, dengan field di `design.md` bagian "Data Models".
- **5.6** THE Firestore SHALL tidak memuat koleksi atau field untuk akun, sesi, penghuni, kontak keluarga, pembayaran, booking, riwayat percakapan chatbot, catatan klik per pengunjung, atau event kunjungan halaman.
- **5.7** WHEN sebuah dokumen ditulis, THE kode server SHALL mengisi field waktu dengan waktu server, bukan waktu dari browser.
- **5.8** **[nyata]** IF objek foto diminta langsung dari Cloud Storage tanpa kredensial, THEN THE bucket SHALL menolaknya.
- **5.9** THE adaptor `storage` SHALL membungkus setiap panggilan Cloud Storage dengan batas waktu sendiri: 10 detik untuk baca, termasuk membuka objek, dan 30 detik untuk tulis, yaitu simpan dan hapus. IF batas waktu tercapai atau Cloud Storage gagal, THEN THE adaptor SHALL gagal dengan `UPSTREAM_ERROR` dan pesan yang menyarankan mencoba lagi. Pengaturan percobaan ulang pustaka Cloud Storage SHALL tidak diubah. Kedua angka **[turunan]** dan disetel ulang setelah ada pengukuran di Cloud Run. (Keputusan pemilik repo, 18 November 2026)

## Requirement 6 — Repository kamar

**User story:** Sebagai pengembang fitur kamar, saya ingin satu modul yang selalu memvalidasi sebelum menulis, supaya data rusak tidak pernah masuk walaupun Firestore tidak punya batasan sendiri.

Kondisi lulus dari Project Plan: baris "Pengelolaan data dan foto kamar" (menolak data kosong, harga negatif, dan kode duplikat; tipe kamar boleh sama; pesan menjelaskan apa yang harus diperbaiki) dan baris "Pembaruan ketersediaan kamar" (setiap perubahan status punya waktu pembaruan).

Acceptance criteria:

- **6.1** WHEN repository menerima data kamar baru yang sah, THE repository SHALL menulis dokumen `rooms/{code}` dengan `create()`, dengan `status` bernilai `unconfirmed`, `verificationStatus` bernilai `draft`, `isActive` bernilai `true`, `photos` kosong, `createRequestId` berisi ID permintaan dari form tambah kamar, serta `createdAt`, `updatedAt`, dan `statusUpdatedAt` berisi waktu server.
- **6.2** WHEN sebuah kode kamar diterima, THE repository SHALL membuang spasi tepi dan menjadikan hurufnya besar sebelum memakainya sebagai ID dokumen.
- **6.3** IF kode kamar setelah dirapikan tidak berupa 1 sampai 20 karakter huruf, angka, dan tanda hubung, THEN THE repository SHALL menolaknya dengan `VALIDATION_ERROR` pada kolom kode.
- **6.4** IF kode kamar setelah dirapikan sudah dipakai kamar yang dibuat dengan ID permintaan lain atau tanpa ID permintaan, THEN THE repository SHALL menolak dengan `DUPLICATE_ROOM_CODE` dan pesan yang menyebut kode itu, dan kamar yang sudah ada SHALL tidak berubah.
- **6.5** WHEN dua permintaan buat dengan kode yang sama setelah dirapikan dan ID permintaan yang berbeda tiba bersamaan, THE repository SHALL menghasilkan tepat satu kamar, dan permintaan yang lain SHALL gagal dengan `DUPLICATE_ROOM_CODE`.
- **6.6** WHEN dua kamar disimpan dengan `roomType` yang sama dan kode yang berbeda, THE repository SHALL menerima keduanya.
- **6.7** IF `monthlyPrice` negatif atau bukan bilangan bulat, THEN THE repository SHALL menolak dengan `VALIDATION_ERROR` pada kolom harga.
- **6.8** IF `roomType`, `houseLocation`, `hasAc`, `statusSource`, atau `dataSource` tidak diisi, atau `roomType` berisi teks kosong, THEN THE repository SHALL menolak dengan `VALIDATION_ERROR` dan satu entri `details` untuk tiap kolom, masing-masing dengan pesan yang menjelaskan apa yang harus diperbaiki.
- **6.9** IF `houseLocation`, `status`, `statusSource`, `dataSource`, atau `verificationStatus` berisi nilai di luar daftar di `design.md` bagian "`rooms/{code}`", THEN THE repository SHALL menolak dengan `VALIDATION_ERROR`.
- **6.10** IF sebuah kamar hendak disimpan dengan `verificationStatus` bernilai `verified` dan `monthlyPrice` kosong, THEN THE repository SHALL menolak dengan `VALIDATION_ERROR` pada kolom harga.
- **6.11** WHEN sebuah kamar disimpan dengan `verificationStatus` bernilai `draft` dan `monthlyPrice` kosong, THE repository SHALL menerimanya.
- **6.12** THE repository dan skema SHALL tidak mengisi nilai bawaan untuk `monthlyPrice`, `hasAc`, `statusSource`, dan `dataSource`.
- **6.13** WHEN `status` sebuah kamar diubah, THE repository SHALL menulis `status` dan `statusUpdatedAt` dalam satu penulisan.
- **6.14** WHEN field selain `status` diubah, THE repository SHALL memperbarui `updatedAt` dan tidak mengubah `statusUpdatedAt`.
- **6.15** THE repository SHALL tidak menyediakan operasi yang mengubah kode kamar atau menghapus dokumen kamar.
- **6.16** WHEN sebuah kamar dinonaktifkan, THE repository SHALL mengisi `isActive` dengan `false` dan mempertahankan dokumennya.
- **6.17** IF permintaan ubah merujuk kode yang tidak ada, THEN THE repository SHALL menjawab `NOT_FOUND` dan tidak membuat dokumen baru.
- **6.18** IF Firestore tidak terjangkau atau tidak menjawab dalam batas waktu 6.21, THEN THE repository SHALL gagal dengan `SERVICE_UNAVAILABLE` dan pesan yang menyarankan mencoba lagi, dan tidak melaporkan berhasil. (Keputusan pemilik repo, 18 November 2026)
- **6.19** THE repository SHALL memvalidasi setiap penulisan dengan skema Zod dari `web/lib/schemas`, yaitu skema yang sama dengan yang dipakai form.
- **6.20** THE skema, kode, test, dan data contoh SHALL tidak memakai Rp600 ribu sebagai nilai bawaan atau harga contoh.
- **6.21** THE repository SHALL membungkus setiap panggilan Firestore dengan batas waktu sendiri: 10 detik untuk baca dan 15 detik untuk tulis, termasuk transaksi. Pengaturan percobaan ulang pustaka Firestore SHALL tidak diubah. Kedua angka **[turunan]** dan disetel ulang setelah ada pengukuran di Cloud Run. (Keputusan pemilik repo, 18 November 2026)
- **6.22** WHEN permintaan buat kamar membawa kode yang sudah dipakai dan ID permintaan yang sama dengan `createRequestId` kamar itu, THE repository SHALL menjawab berhasil tanpa mengubah kamar itu, sehingga simpan kamar baru aman diulang. (Keputusan pemilik repo, 18 November 2026)
- **6.23** IF permintaan buat kamar tidak membawa ID permintaan berupa UUID versi 4, THEN THE repository SHALL menolak dengan `VALIDATION_ERROR` pada kolom `requestId`.
- **6.24** **[layar: `room-management`]** WHEN form tambah kamar dibuka, THE form SHALL membuat satu ID permintaan acak berupa UUID versi 4 dan mengirimnya bersama data setiap kali form itu disimpan. (Keputusan pemilik repo, 18 November 2026)

## Requirement 7 — Pembacaan publik dan sumber data bersama

**User story:** Sebagai calon penghuni, saya ingin katalog hanya menampilkan kamar yang sudah disetujui pengelola, supaya saya tidak melihat data draf atau data pengelola.

Kondisi lulus dari Project Plan: baris "Katalog dan detail kamar" (semua kamar aktif yang sudah disetujui muncul dan detailnya sama dengan isi database; data kosong dijelaskan), baris "Dashboard ringkasan kamar" (jumlah total sama dengan jumlah kamar aktif; rincian status bisa direkonsiliasi dengan daftar kamar), dan baris "Ketersediaan dan dashboard" (kamar belum terkonfirmasi tidak ditampilkan sebagai tersedia).

Acceptance criteria:

- **7.1** WHEN `listPublicRooms` dipanggil, THE modul `rooms` SHALL mengembalikan semua kamar publik dan tidak satu pun kamar draf atau tidak aktif.
- **7.2** THE fungsi baca publik SHALL mengembalikan objek yang hanya memuat field pada daftar izin di `design.md` bagian "Bentuk publik kamar"; field lain di dokumen kamar, termasuk field yang ditambahkan kelak, SHALL tidak ikut. (Keputusan 5) Isi daftarnya **[turunan]**.
- **7.3** IF `getPublicRoom` dipanggil dengan kode yang tidak dikenal, kode kamar draf, atau kode kamar tidak aktif, THEN THE modul `rooms` SHALL mengembalikan hasil "tidak ada" yang sama untuk ketiganya.
- **7.4** WHILE sebuah kamar publik berstatus `unconfirmed`, THE fungsi baca publik SHALL mengembalikannya dengan status `unconfirmed` dan tidak menghitungnya sebagai kamar tersedia.
- **7.5** WHILE `dataSource` atau `statusSource` sebuah kamar bernilai `simulated`, THE fungsi baca publik SHALL menyertakan penanda simulasi pada kamar itu.
- **7.6** WHEN tidak ada kamar publik, THE `listPublicRooms` SHALL mengembalikan daftar kosong, bukan error.
- **7.7** WHEN ringkasan dashboard dihitung, THE modul `rooms` SHALL menghitungnya dari pembacaan koleksi `rooms` yang sama dengan daftar kamar, sehingga jumlah total sama dengan jumlah kamar aktif, termasuk yang masih draf, dan jumlah tersedia, terisi, dan belum terkonfirmasi bila dijumlahkan sama dengan jumlah total. (Keputusan 6)
- **7.8** IF Firestore tidak terjangkau, THEN THE fungsi baca SHALL gagal dengan `SERVICE_UNAVAILABLE`, dan tidak mengembalikan daftar kosong seolah-olah tidak ada kamar.
- **7.9** **[layar: `public-catalog`, `room-dashboard`]** IF fungsi baca gagal, THEN THE halaman SHALL menampilkan status gagal dengan pesan yang jelas.
- **7.10** THE ringkasan dashboard SHALL memuat jumlah kamar aktif yang masih draf sebagai angka terpisah, sehingga jumlah total dikurangi jumlah draf sama dengan jumlah kamar yang dikembalikan `listPublicRooms` dari isi koleksi yang sama. (Keputusan 6)
- **7.11** **[layar: `room-dashboard`]** THE dashboard SHALL menampilkan jumlah kamar draf sebagai angka terpisah dari jumlah total. (Keputusan 6)
- **7.12** THE fungsi baca publik SHALL tidak pernah mengembalikan `createRequestId`; field itu khusus pengelola. (Keputusan pemilik repo, 18 November 2026)

## Requirement 8 — Sesi pengelola

**User story:** Sebagai pengelola, saya ingin masuk dengan email dan kata sandi lalu tetap masuk selama seminggu di HP saya, supaya saya bisa memperbarui kamar tanpa masuk berulang kali, dan orang lain tidak bisa membuka halaman pengelola.

Kondisi lulus dari Project Plan: baris "Login dan logout pengelola" (kredensial valid berhasil masuk; kredensial salah ditolak; logout mengakhiri sesi sehingga halaman terlindungi tidak bisa dipakai lagi tanpa login).

Acceptance criteria:

- **8.1** WHEN aksi tukar token menerima ID token yang sah, dengan waktu login paling lama 5 menit lalu dan claim `admin`, THE `kost-web` SHALL memasang cookie `__session` (`HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, berlaku 7 hari) dan mengalihkan ke `/pengelola`.
- **8.2** IF ID token tidak sah atau kedaluwarsa, THEN THE `kost-web` SHALL menolak dan tidak memasang cookie. Masukan yang bukan string, kosong, atau lebih dari 8.192 karakter diperlakukan sebagai ID token tidak sah tanpa menghubungi Firebase Authentication (Perubahan 20 November 2026; diterima pemilik repo, 20 November 2026).
- **8.3** IF waktu login pada ID token lebih dari 5 menit lalu, THEN THE `kost-web` SHALL menolak dan tidak memasang cookie.
- **8.4** IF akun pada ID token tidak punya claim `admin`, THEN THE `kost-web` SHALL menolak dan tidak memasang cookie.
- **8.5** IF halaman panel diminta tanpa sesi pengelola yang sah, THEN THE `kost-web` SHALL mengalihkan ke `/pengelola/masuk` sebelum membaca data pengelola apa pun.
- **8.6** WHEN aksi keluar dijalankan, THE `kost-web` SHALL mencabut token pengguna, menghapus cookie `__session`, dan mengalihkan ke `/pengelola/masuk`.
- **8.7** IF cookie yang dibuat sebelum aksi keluar dipakai lagi, THEN THE `kost-web` SHALL menolaknya.
- **8.8** THE halaman, aksi panel, dan route handler pengelola SHALL memeriksa sesi lewat satu fungsi `getSession`, yang memverifikasi cookie, memeriksa pencabutan, dan memeriksa claim `admin`, dan yang membedakan tiga hasil: sesi sah, tanpa sesi yang sah, dan sesi tidak bisa diperiksa. Sesi tidak bisa diperiksa juga berarti Firebase Authentication tidak menjawab dalam 10 detik **[turunan]** (Perubahan 19 November 2026).
- **8.9** IF sesi tidak bisa diperiksa saat halaman panel diminta, THEN THE `kost-web` SHALL menampilkan halaman gagal berisi pesan untuk mencoba lagi, tanpa membaca atau merender data panel apa pun (termasuk nama atau email pengelola), tanpa mengalihkan ke `/pengelola/masuk`, dan tanpa menghapus cookie. Halaman itu dikirim dengan status 200 dan `noindex`, bukan 503: dengan Cache Components, shell dan header sudah terkirim dengan 200 sebelum pemeriksaan sesi berjalan (dokumentasi Next.js 16.4.6, `streaming.md`, "The HTTP contract"). Aksi panel dan route handler tetap menjawab `SERVICE_UNAVAILABLE` (9.15, 9.16). (Keputusan 7; status 200: pemilik repo, 20 November 2026)
- **8.10** WHEN permintaan GET atau HEAD ke `/pengelola/...` selain `/pengelola/masuk` tiba tanpa cookie `__session`, THE `proxy.ts` SHALL mengalihkannya ke `/pengelola/masuk`. Permintaan dengan metode lain, yaitu Server Action, diteruskan ke `adminAction()`, yang menolaknya dengan `UNAUTHENTICATED` dalam bentuk hasil aksi; pengalihan 307 akan mengirim ulang POST itu ke halaman masuk **[turunan]**.
- **8.11** THE `proxy.ts` SHALL tidak dipasang pada path `/api/...`, dan pemeriksaan di `proxy.ts` SHALL tidak menggantikan pemeriksaan 8.5.
- **8.12** **[layar: `admin-auth`]** IF email atau kata sandi salah, THEN THE form masuk SHALL menampilkan pesan gagal yang jelas, dan tidak ada cookie yang terpasang.
- **8.13** **[layar: `admin-auth`]** THE form masuk SHALL menyimpan status login Firebase hanya di memori dan membuangnya setelah cookie terpasang.
- **8.14** **[nyata]** IF ID token atau cookie sesi bertanda tangan palsu atau tanpa tanda tangan, THEN THE `kost-web` SHALL menolaknya.
- **8.15** **[nyata]** IF klien mencoba mendaftarkan akun baru lewat Firebase Authentication, THEN THE proyek SHALL menolaknya. Cara mematikan pendaftaran **[belum terverifikasi]**.
- **8.16** IF Firebase Authentication tidak terjangkau, atau tidak menjawab dalam 10 detik, saat aksi tukar token dijalankan, THEN THE `kost-web` SHALL mengembalikan hasil gagal dengan `code` bernilai `SERVICE_UNAVAILABLE` dan pesan untuk mencoba lagi, dan tidak memasang cookie. **[turunan]**
- **8.17** IF pencabutan token saat aksi keluar gagal atau tidak menjawab dalam 10 detik, atau Firebase Authentication tidak bisa memeriksa sesi saat aksi keluar dijalankan, THEN THE `kost-web` SHALL tetap menghapus cookie `__session`, mencatat kegagalan itu di log tanpa data pribadi, dan mengalihkan ke `/pengelola/masuk?keluar=perangkat-ini` supaya pengelola diberi tahu bahwa keluar berhasil di perangkat ini. Bila sesi tidak bisa diperiksa, tidak ada token yang dicabut. Bila sesi terbukti tidak sah, aksi keluar berperilaku seperti 9.3 sampai 9.5. (Pemilik repo, 19 November 2026)
- **8.18** WHEN halaman `/pengelola/masuk` diminta dengan parameter `keluar`, THE `kost-web` SHALL menampilkan teks tetap milik aplikasi hanya bila nilainya persis `perangkat-ini`, SHALL mengabaikan nilai lain, dan SHALL tidak pernah menampilkan isi parameter itu. Halamannya milik spec `admin-auth`; fungsi yang membaca parameter dan test-nya ada di spec ini. (Pemilik repo, 19 November 2026)
- **8.19** THE halaman panel, termasuk halaman gagal pada 8.9, SHALL dikirim dengan header `Cache-Control` yang memuat `no-store`, supaya halaman berisi data maupun halaman gagal tidak disimpan browser atau perantara. (Pemilik repo, 20 November 2026)

## Requirement 9 — `adminAction()` dan `requireAdminRequest()`

**User story:** Sebagai pemilik repo, saya ingin setiap aksi dan route pengelola melewati satu pemeriksaan yang sama dan dijaga test, supaya tidak ada aksi baru yang lupa diperiksa.

Kondisi lulus dari Project Plan: baris "Login dan logout pengelola" (pengunjung tidak dapat mengakses endpoint pengelolaan tanpa autentikasi) dan baris "Login, logout dan hak akses" (akses admin tanpa sesi ditolak). Di repo ini "endpoint pengelolaan" berarti aksi panel dan route handler pengelola.

Acceptance criteria:

- **9.1** THE setiap ekspor dari berkas `actions.ts` di bawah `web/app/pengelola/(panel)/` SHALL merupakan hasil `adminAction()`, termasuk aksi keluar. Pola mengekspor hasil pembungkus dari berkas `'use server'` dibuktikan 20 November 2026 lewat `next build` lokal dan pemanggilan dari browser (task 29).
- **9.2** THE direktif `'use server'` SHALL hanya ada di berkas `actions.ts` di bawah `web/app/pengelola/(panel)/` dan di `web/app/pengelola/masuk/actions.ts`. **[turunan]**
- **9.3** IF sebuah aksi panel dipanggil tanpa cookie sesi, THEN THE `adminAction()` SHALL mengembalikan hasil gagal dengan `code` bernilai `UNAUTHENTICATED`, tidak menjalankan `handler`, dan tidak membaca atau menulis Firestore maupun Storage.
- **9.4** IF sebuah aksi panel dipanggil dengan cookie yang tidak sah atau sudah dicabut, THEN THE `adminAction()` SHALL berperilaku seperti 9.3 dan menghapus cookie itu.
- **9.5** IF sebuah aksi panel dipanggil dengan sesi akun tanpa claim `admin`, THEN THE `adminAction()` SHALL berperilaku seperti 9.3 dan menghapus cookie itu. Cookie kedaluwarsa juga dihapus seperti 9.4. (Pemilik repo, 19 November 2026)
- **9.6** IF masukan aksi gagal divalidasi skema Zod, THEN THE `adminAction()` SHALL mengembalikan `VALIDATION_ERROR` dengan kesalahan per kolom dan tidak menjalankan `handler`.
- **9.7** WHEN `handler` selesai dengan berhasil, THE `adminAction()` SHALL memanggil fungsi `revalidate` dan mengembalikan hasil berhasil beserta datanya.
- **9.8** IF `handler` melempar kesalahan tak terduga, THEN THE `adminAction()` SHALL mengembalikan `INTERNAL_ERROR` dengan `message` berbahasa Indonesia, tanpa stack trace, token, atau isi cookie.
- **9.9** THE hasil setiap aksi panel SHALL berbentuk sama: berhasil dengan data, atau gagal dengan `code` dari `docs/api-contract.md` bagian 1.3, `message` berbahasa Indonesia, dan kesalahan per kolom bila ada.
- **9.10** WHEN `npm run test:all` dijalankan, THE test SHALL memuat setiap berkas `actions.ts` panel dan memanggil setiap ekspornya dalam tiga keadaan (tanpa cookie, dengan cookie tidak sah, dan dengan akun tanpa claim `admin`), dan SHALL lulus hanya bila setiap panggilan mengembalikan `UNAUTHENTICATED` dan isi Firestore serta Storage di emulator tidak berubah.
- **9.11** IF ada ekspor `actions.ts` panel yang bukan hasil `adminAction()`, ada direktif `'use server'` di luar dua tempat pada 9.2, opsi keluar pada 9.17 dipakai aksi selain aksi keluar, atau ekspor selain aksi keluar mengalihkan halaman dari `handler`, THEN THE test SHALL gagal. Aturan pengalihan ada karena `revalidate` tidak dipanggil saat `handler` mengalihkan (9.18), sehingga aksi yang mengubah data tidak boleh mengalihkan. (Pengalihan: pemilik repo, 20 November 2026)
- **9.12** WHEN sebuah aksi baru ditambahkan ke berkas `actions.ts` panel, THE test pada 9.10 SHALL ikut mengujinya tanpa perubahan pada test.
- **9.13** IF route handler pengelola menerima permintaan tanpa header `Origin`, atau dengan header `Origin` yang tidak cocok dengan host, THEN THE `requireAdminRequest()` SHALL menjawab 403 `FORBIDDEN` sebelum memeriksa sesi. (Keputusan 8)
- **9.14** IF route handler pengelola menerima permintaan tanpa sesi pengelola yang sah, THEN THE `requireAdminRequest()` SHALL menjawab 401 `UNAUTHENTICATED`, dan tidak ada data yang berubah. Bila permintaan membawa cookie yang tidak sah, dicabut, kedaluwarsa, atau milik akun tanpa claim `admin`, jawaban itu juga menghapus cookie. **[turunan]**
- **9.15** IF sesi tidak bisa diperiksa saat sebuah aksi panel dipanggil, THEN THE `adminAction()` SHALL mengembalikan hasil gagal dengan `code` bernilai `SERVICE_UNAVAILABLE` dan `message` untuk mencoba lagi, tidak menjalankan `handler`, tidak membaca atau menulis Firestore maupun Storage, dan tidak menghapus cookie. Pengecualiannya hanya aksi keluar (9.17). (Keputusan 7)
- **9.16** IF sesi tidak bisa diperiksa saat route handler pengelola dipanggil, THEN THE `requireAdminRequest()` SHALL menjawab 503 `SERVICE_UNAVAILABLE` dengan `message` untuk mencoba lagi, tidak menghapus cookie, dan tidak ada data yang berubah. (Keputusan 7; cookie: pemilik repo, 19 November 2026)
- **9.17** WHERE aksi panel dibuat dengan opsi keluar `adminAction()`, IF sesi tidak bisa diperiksa, THEN THE `adminAction()` SHALL tidak menjalankan `handler`, SHALL menghapus cookie `__session`, mencatatnya di log tanpa data pribadi, dan mengalihkan ke `/pengelola/masuk?keluar=perangkat-ini`. Opsi itu tidak mengubah perilaku saat sesi sah atau terbukti tidak sah, dan hanya aksi keluar yang memakainya. Nama opsinya **[turunan]**. (Pemilik repo, 19 November 2026)
- **9.18** WHEN `handler` mengalihkan halaman dengan `redirect()` dari Next.js, THE `adminAction()` SHALL meneruskan pengalihan itu, bukan mengubahnya menjadi `INTERNAL_ERROR`, dan SHALL tidak memanggil `revalidate`. (Diterima pemilik repo, 20 November 2026)
- **9.19** WHERE skema sebuah aksi panel menerima `undefined`, THE tipe hasil `adminAction()` SHALL membolehkan aksi itu dipanggil tanpa argumen, misalnya `signOut()`. Aksi yang skemanya butuh masukan SHALL tetap mewajibkan argumen. IF aturan tipe ini rusak, THEN THE pemeriksaan tipe di `npm test` SHALL gagal. (Pemilik repo, 20 November 2026)

## Requirement 10 — Skrip akun pengelola

**User story:** Sebagai pemilik proyek, saya ingin membuat akun pengelola dan memberi claim admin lewat satu skrip, supaya tidak ada pintu pendaftaran di aplikasi dan tidak ada kredensial yang tertulis di repo.

Acceptance criteria:

- **10.1** WHEN `npm run create-admin` dijalankan dan email yang diketik belum punya akun, THE skrip SHALL membuat akun tanpa kata sandi, memasang claim `admin`, dan meminta Firebase Authentication mengirim email atur kata sandi ke alamat itu. (Email, bukan tautan di terminal: pemilik repo, 20 November 2026)
- **10.2** WHEN email yang diketik sudah punya akun, THE skrip SHALL memasang claim `admin` pada akun itu tanpa membuat akun kedua, dengan claim lain dipertahankan. Email atur kata sandi dikirim hanya bila akun itu belum punya kata sandi **[turunan]**.
- **10.3** THE skrip SHALL menerima email hanya lewat ketikan saat berjalan, dan SHALL tidak menerima argumen perintah apa pun, termasuk email atau kata sandi. IF ada argumen, THEN THE skrip SHALL berhenti tanpa mengubah apa pun dan tanpa mencetak isi argumen itu. **[turunan]**
- **10.4** THE skrip SHALL tidak pernah mencetak kata sandi, token, kode, atau tautan atur kata sandi, dan SHALL tidak menulis email ke berkas atau log. (Pemilik repo, 20 November 2026)
- **10.5** WHEN skrip dijalankan, THE skrip SHALL menampilkan proyek yang dituju sebelum menulis, lalu meminta konfirmasi dengan mengetik "ya", seperti skrip kamar contoh.
- **10.6** IF konfirmasi ditolak atau email tidak berformat sah, THEN THE skrip SHALL berhenti tanpa mengubah apa pun.
- **10.7** WHILE variabel emulator Authentication terpasang, THE skrip SHALL menulis ke emulator dan menyatakannya di layar. IF variabel itu terpasang dengan proyek yang tidak berawalan `demo-`, THEN THE skrip SHALL berhenti tanpa mengubah apa pun. **[turunan]**
- **10.8** THE `kost-web` SHALL tidak menyediakan halaman, aksi, atau route yang membuat akun atau memasang claim `admin`.
- **10.9** **[nyata]** WHEN skrip dijalankan terhadap proyek sungguhan dengan kredensial Google milik pemilik proyek, THE akun yang dibuat SHALL menerima email atur kata sandi, bisa mengatur kata sandi lewat email itu, lalu masuk di `/pengelola/masuk`, tanpa berkas kunci service account. Dijalankan setelah disetujui pemilik repo di spec `gcp-deployment`.
- **10.10** IF Firebase Authentication tidak terjangkau, tidak menjawab dalam 10 detik, atau menolak pengiriman email, THEN THE skrip SHALL berhenti dengan pesan yang menyebut langkah mana yang sudah selesai, tanpa mencetak token atau tautan. Skrip boleh dijalankan ulang: akun tidak digandakan dan email dikirim lagi selama akun belum punya kata sandi. **[turunan]**
- **10.11** **[layar: `admin-auth`]** WHEN pengelola memilih "lupa kata sandi" di `/pengelola/masuk` dan mengetik emailnya, THE halaman masuk SHALL meminta Firebase Authentication mengirim email atur ulang kata sandi. Fitur ini wajib, karena `create-admin` tidak mengirim ulang email ke akun yang sudah punya kata sandi (10.2). (Pemilik repo, 20 November 2026)
- **10.12** WHEN `npm run create-admin` dijalankan tanpa variabel emulator Authentication, atau `npm run seed-sample-room` tanpa variabel emulator Firestore dan Storage, sehingga skrip menulis ke proyek sungguhan, IF `GOOGLE_APPLICATION_CREDENTIALS` terisi, THEN THE skrip SHALL berhenti dengan kode keluar bukan nol sebelum meminta masukan dan sebelum menghubungi Google, dengan pesan yang menyebut nama variabel itu tanpa nilainya, dan tanpa mengubah apa pun. WHILE skrip menulis ke emulator, THE variabel itu SHALL tidak menghentikannya. (Pemilik repo, 22 November 2026; lihat "Perubahan 22 November 2026".)

## Requirement 11 — Unggah foto

**User story:** Sebagai pengelola, saya ingin mengunggah foto kamar dari HP dan langsung tahu bila fotonya ditolak, supaya katalog hanya berisi foto yang layak tampil.

Kondisi lulus dari Project Plan: baris "Pengelolaan data dan foto kamar" (format foto tidak valid ditolak), baris "Pengelolaan data dan foto" di rencana pengujian (foto dengan format atau ukuran yang tidak sesuai ditolak; sistem menjelaskan apa yang harus diperbaiki), dan baris risiko hosting (batas ukuran unggahan).

Acceptance criteria:

- **11.1** WHEN `POST /api/admin/rooms/{code}/photos` menerima satu berkas JPEG, PNG, atau WebP paling besar 5 MB untuk kamar yang ada dan punya kurang dari 8 foto, dengan sesi pengelola yang sah, THE route SHALL menjawab 201 dengan `id`, `alt_text`, `width`, `height`, `created_at`, dan `urls` sesuai `docs/api-contract.md` bagian 3.1.
- **11.2** THE route SHALL memeriksa dalam urutan: `Origin`, sesi dan claim admin, kamar, ukuran, format, jumlah foto; permintaan yang gagal di lebih dari satu pemeriksaan SHALL mendapat error dari pemeriksaan yang paling awal.
- **11.3** IF berkas lebih dari 5 MB, THEN THE route SHALL menjawab 413 `PAYLOAD_TOO_LARGE` dengan pesan yang menyebut batas ukuran, dan menghentikan penerimaan begitu batas terlewati, walaupun header ukuran menyatakan lebih kecil.
- **11.4** IF isi berkas bukan JPEG, PNG, atau WebP, apa pun ekstensi dan `Content-Type` yang dikirim, THEN THE route SHALL menjawab 415 `UNSUPPORTED_MEDIA_TYPE` dengan pesan yang menyebut format yang diterima.
- **11.5** IF kamar sudah punya 8 foto, THEN THE route SHALL menjawab 409 `PHOTO_LIMIT_REACHED` dengan pesan yang menyebut batas jumlah.
- **11.6** WHEN dua unggahan untuk kamar yang punya 7 foto tiba bersamaan, THE route SHALL menyimpan paling banyak satu, sehingga jumlah foto kamar itu tidak lebih dari 8.
- **11.7** IF bagian `file` tidak ada atau `alt_text` lebih dari 150 karakter, THEN THE route SHALL menjawab 422 `VALIDATION_ERROR`.
- **11.8** IF body bukan multipart yang sah, THEN THE route SHALL menjawab 400 `BAD_REQUEST`.
- **11.9** IF kode kamar tidak dikenal, THEN THE route SHALL menjawab 404 `NOT_FOUND`.
- **11.10** WHEN sebuah foto diterima, THE modul `photos` SHALL memperbaiki orientasi, membuang metadata EXIF, termasuk lokasi GPS, sebelum foto disimpan ke bucket, dan menyimpan tiga turunan: `thumb.webp` dengan lebar paling besar 480 px, `large.webp` dengan lebar paling besar 1280 px, dan `og.jpg` berukuran 1200 × 630 px.
- **11.11** THE modul `photos` SHALL tidak menyimpan berkas asli, dan SHALL mengolah foto di memori tanpa menulis ke disk.
- **11.12** WHEN turunan tersimpan, THE route SHALL menambahkan entri foto dengan ID acak ke dokumen kamar dalam transaksi yang memeriksa batas 8.
- **11.13** IF unggahan ditolak pada pemeriksaan mana pun, THEN THE Storage SHALL tidak memuat objek baru dan dokumen kamar SHALL tidak berubah.
- **11.14** IF penulisan entri foto ke Firestore gagal secara pasti setelah objek tersimpan, yaitu kamar tidak ada, batas 8 foto tercapai, atau entri ditolak sebelum ditulis, THEN THE route SHALL mencoba menghapus objek itu dan menjawab dengan error. IF hasil penulisan itu tidak pasti, yaitu batas waktu tercapai, Firestore tidak terjangkau, transaksi ABORTED, atau error lain yang tidak dikenal, THEN THE route SHALL membiarkan objek, menjawab 503 `SERVICE_UNAVAILABLE`, dan memberi tahu pengelola bahwa foto mungkin sudah tersimpan serta memintanya memuat ulang daftar foto sebelum mengunggah ulang. (Diubah pemilik repo, 22 November 2026, T53: batas waktu tidak membatalkan transaksi Firestore, jadi entri bisa tetap tertulis setelah 503.)
- **11.15** IF Cloud Storage gagal, THEN THE route SHALL menjawab 502 `UPSTREAM_ERROR`, dan data kamar SHALL tetap bisa dibaca dan diubah.
- **11.16** WHEN unggahan berhasil, THE route SHALL memanggil fungsi `revalidate` yang sama dengan aksi panel.
- **11.17** THE `kost-web` SHALL tidak menyediakan Server Action yang menerima berkas foto.
- **11.18** **[layar: `room-management`]** WHEN pengelola memilih foto, THE form unggah SHALL memperkecilnya di browser sampai sisi terpanjang paling besar 1600 px dan mengodekannya ulang sebagai JPEG sebelum mengirim. **[turunan]**
- **11.19** **[layar: `room-management`]** IF browser tidak bisa membaca berkas yang dipilih, THEN THE form unggah SHALL menampilkan pesan dan tidak mengirim apa pun.
- **11.20** **[layar: `room-management`]** THE form unggah SHALL menampilkan status memuat, berhasil, dan gagal, dan pada status gagal SHALL menampilkan `message` dari server.
- **11.21** **[nyata]** WHEN foto 5 MB diunggah ke `kost-web` di Cloud Run dengan memori 1 GiB, THE `kost-web` SHALL menyelesaikan olah foto tanpa kehabisan memori. Batas body route handler di Next.js 16.4.6: tidak ada batas bawaan, dan batas 11.3 dihitung route sendiri (T40); terbukti pada build standalone lokal di task 38. Perilaku lapisan depan Cloud Run terhadap body besar **[belum terverifikasi]**.

## Requirement 12 — Route `/foto/...`

**User story:** Sebagai pengelola, saya ingin foto kamar yang belum saya setujui tidak bisa dibuka orang lain, supaya foto draf tidak tersebar sebelum kamarnya tampil di katalog.

Acceptance criteria:

- **12.1** WHEN `GET /foto/{code}/{photo_id}/{file}` diminta untuk kamar publik, dengan `photo_id` yang terdaftar di kamar itu dan `file` bernilai `thumb.webp`, `large.webp`, atau `og.jpg`, THE route SHALL menjawab 200 dengan isi berkas, `Content-Type` yang sesuai, dan `Cache-Control: public` berumur panjang.
- **12.2** WHEN foto kamar draf atau tidak aktif diminta dengan sesi pengelola yang sah, THE route SHALL menjawab 200 dengan `Cache-Control: private, no-store`.
- **12.3** IF foto kamar draf atau tidak aktif diminta tanpa sesi pengelola yang sah, THEN THE route SHALL menjawab 404 `NOT_FOUND` tanpa mengirim isi berkas.
- **12.4** IF path tidak sesuai pola, kode kamar tidak dikenal, `photo_id` tidak terdaftar di kamar itu, atau `file` di luar tiga nama pada 12.1, THEN THE route SHALL menjawab 404 `NOT_FOUND` dengan status dan body yang sama dengan 12.3.
- **12.5** WHEN kamar yang diminta adalah kamar publik, THE route SHALL menjawab tanpa memanggil Firebase Authentication.
- **12.6** WHEN sebuah kamar publik diubah menjadi draf atau dinonaktifkan, THE route SHALL menjawab permintaan berikutnya tanpa sesi untuk foto kamar itu dengan 404.
- **12.7** IF Cloud Storage gagal, THEN THE route SHALL menjawab 502 `UPSTREAM_ERROR`; IF Firestore tidak terjangkau, THEN THE route SHALL menjawab 503 `SERVICE_UNAVAILABLE`.
- **12.8** THE route SHALL membaca "kamar terverifikasi" sebagai kamar publik: aktif dan `verified`. **[turunan]**
- **12.9** IF foto kamar draf atau tidak aktif diminta dengan cookie `__session` dan sesi tidak bisa diperiksa, THEN THE route SHALL menjawab 404 `NOT_FOUND` dengan status dan body yang sama dengan 12.3. **[turunan]**

## Requirement 13 — Batas `POST /api/chat`

**User story:** Sebagai pemilik repo, saya ingin chatbot dibatasi per pengunjung dan per hari, supaya biaya Gemini terkendali, dan pengunjung yang terkena batas tahu apa yang terjadi dan ke mana harus bertanya.

Kondisi lulus dari Project Plan: baris risiko hosting (batas jumlah permintaan diuji) dan baris "Chatbot FAQ generatif" (gangguan menghasilkan respons fallback dan arahan kepada pengelola).

Acceptance criteria:

- **13.1** IF body bukan JSON yang sah, THEN THE `POST /api/chat` SHALL menjawab 400 `BAD_REQUEST`.
- **13.2** IF `message` kosong setelah spasi tepi dibuang, atau lebih dari 500 karakter, THEN THE `POST /api/chat` SHALL menjawab 422 `VALIDATION_ERROR` dengan entri `details` untuk `message`; pesan tepat 500 karakter SHALL diterima.
- **13.3** IF `history` memuat lebih dari 6 entri, entri dengan `role` di luar `user` dan `assistant`, atau `content` lebih dari 500 karakter, atau body memuat field yang tidak dikenal, THEN THE `POST /api/chat` SHALL menjawab 422 `VALIDATION_ERROR`.
- **13.4** WHEN request tidak membawa cookie `visitor`, atau isinya bukan UUID versi 4 berhuruf kecil, THE `POST /api/chat` SHALL membuat UUID versi 4 baru dan memasangnya sebagai cookie `visitor` dengan `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/api/chat`, berumur 24 jam. **[turunan]** (Keputusan 9)
- **13.5** WHEN request lolos validasi dan kedua batas belum tercapai, THE `POST /api/chat` SHALL menambah penghitung `chatQuotaDays/{tanggal}` dan `chatVisitorQuotas/{visitorId}_{tanggal}` dalam satu transaksi sebelum memanggil `kost-ml`.
- **13.6** IF seorang pengunjung sudah mengirim 100 pesan pada hari WIB itu, THEN THE `POST /api/chat` SHALL menjawab pesan berikutnya dengan 429 `RATE_LIMITED`. (Keputusan pemilik repo, 3 Desember 2026; sebelumnya 20 pesan **[turunan]**.)
- **13.7** IF semua pengunjung bersama-sama sudah mengirim 2.000 pesan pada hari WIB itu, THEN THE `POST /api/chat` SHALL menjawab pesan berikutnya dengan 429 `CHAT_DAILY_LIMIT_REACHED`. (Keputusan pemilik repo, 3 Desember 2026; sebelumnya 500 pesan **[turunan]**.)
- **13.8** WHEN menjawab 429, THE `POST /api/chat` SHALL mengirim `message` yang menyebut batas mana yang tercapai, kapan bisa mencoba lagi, dan arahan ke tombol WhatsApp pengelola.
- **13.9** IF request ditolak karena batas, THEN THE `POST /api/chat` SHALL tidak memanggil `kost-ml` dan tidak menambah penghitung.
- **13.10** THE `POST /api/chat` SHALL menghitung setiap request yang lolos validasi, termasuk yang dijawab dengan jawaban cadangan, dan tidak menghitung request yang gagal validasi.
- **13.11** WHEN beberapa request dari satu pengunjung tiba bersamaan, THE `POST /api/chat` SHALL memanggil `kost-ml` paling banyak 100 kali untuk pengunjung itu dan paling banyak 2.000 kali untuk semua pengunjung dalam satu hari WIB.
- **13.12** WHEN hari WIB berganti, THE `POST /api/chat` SHALL menghitung dari nol untuk hari yang baru.
- **13.13** IF Firestore tidak terjangkau, THEN THE `POST /api/chat` SHALL tidak memanggil `kost-ml` dan menjawab 200 dengan `reply_type` bernilai `fallback` dan `fallback_reason` bernilai `no_data`.
- **13.14** WHEN memanggil `kost-ml`, THE `kost-web` SHALL mengirim hanya fakta kamar publik yang `dataSource`-nya bukan `simulated`, tanpa data pengelola, kamar draf, pengenal pengunjung, atau data pribadi.
- **13.15** THE `kost-web` SHALL menyimpan untuk batas chat hanya ID acak, tanggal, jumlah pesan, dan waktu, tanpa alamat IP, user agent, atau isi pesan, dan SHALL tidak menyimpan percakapan.
- **13.16** **[layar: `model-service-chatbot`]** WHEN widget chat menerima 429, THE widget SHALL menampilkan `message` dari server dan tetap menyediakan jalan ke tombol WhatsApp.
- **13.17** IF batas per pengunjung dan batas harian semua pengunjung sama-sama tercapai, THEN THE `POST /api/chat` SHALL menjawab 429 `CHAT_DAILY_LIMIT_REACHED`, bukan `RATE_LIMITED`. (Keputusan 10)

## Requirement 14 — Pemanasan dan klien `kost-ml`

**User story:** Sebagai calon penghuni, saya ingin katalog tetap berjalan dan chatbot tetap menjawab sesuatu saat layanan model bermasalah, supaya saya selalu punya jalan untuk bertanya ke pengelola.

Kondisi lulus dari Project Plan: baris "Chatbot FAQ generatif" (gangguan API menghasilkan respons fallback dan arahan kepada pengelola) dan baris "Porsi AI" di `docs/keputusan.md` (katalog tetap berjalan tanpa layanan model).

Acceptance criteria:

- **14.1** WHEN `POST /api/chat/warmup` diterima, THE `kost-web` SHALL memanggil `GET /health` milik `kost-ml` dengan batas waktu pendek dan menjawab 204 tanpa body.
- **14.2** IF `kost-ml` tidak terjangkau, menolak, atau lambat, atau `ML_BASE_URL` kosong, THEN THE `POST /api/chat/warmup` SHALL tetap menjawab 204.
- **14.3** THE `POST /api/chat/warmup` SHALL tidak membaca Firestore, tidak memanggil Gemini, dan tidak mengubah penghitung batas chat.

> **Catatan 3 Desember 2026 (spec `chatbot-conversation`, kontrak 0.11):** 14.1–14.3 diperbarui. Warmup kini menjawab 200 berisi `suggestions`, membaca kamar, FAQ, dan profil tanpa cache, lalu memanggil `POST /chat/suggestions` milik `kost-ml`, bukan `GET /health`. Warmup dibatasi cookie `chat_warmup` 30 detik. Warmup tetap tidak memanggil Gemini dan tidak mengubah penghitung batas chat (`.kiro/specs/chatbot-conversation/requirements.md` R6).
- **14.4** IF `kost-ml` tidak terjangkau, menolak panggilan, melewati `ML_TIMEOUT_SECONDS`, atau memberi jawaban apa pun selain 2xx yang bentuknya dikenal, THEN THE `POST /api/chat` SHALL menjawab 200 dengan `reply_type` bernilai `fallback`, `fallback_reason` bernilai `ml_unavailable`, `intent` bernilai `null`, dan `suggest_contact` bernilai `true`.
- **14.5** WHILE `ML_BASE_URL` kosong, THE `POST /api/chat` SHALL menjawab seperti 14.4 tanpa mencoba sambungan jaringan. (Keputusan 11)
- **14.6** WHEN `ML_BASE_URL` memakai HTTPS, THE `ml-client` SHALL menyertakan header `Authorization: Bearer <ID token>` dengan audience URL `kost-ml`; WHEN `ML_BASE_URL` tidak memakai HTTPS, THE `ml-client` SHALL tidak menyertakan token.
- **14.7** WHEN mengirim fakta kamar ke `kost-ml`, THE `ml-client` SHALL memetakan field `camelCase` ke `snake_case` sesuai `docs/api-contract.md` bagian 4.4.
- **14.8** THE batas waktu `kost-web` menunggu `kost-ml` SHALL lebih panjang daripada batas waktu `kost-ml` menunggu Gemini. (Keputusan 12)
- **14.9** THE katalog, halaman pengelola, dan dashboard SHALL tidak memanggil `kost-ml`.
- **14.10** WHILE `kost-ml` atau Gemini mati, THE katalog, halaman pengelola, dashboard, tombol WhatsApp, dan route foto SHALL tetap berfungsi.
- **14.11** THE kode `kost-ml` SHALL tidak memeriksa token bersama atau header token layanan.
- **14.12** **[layar: `model-service-chatbot`]** WHEN widget chat dibuka, THE widget SHALL mengirim `POST /api/chat/warmup` satu kali tanpa menunggu jawabannya.
- **14.13** **[nyata]** IF pemanggil selain service account `kost-web` memanggil `kost-ml` di Cloud Run, THEN THE Cloud Run SHALL menolaknya, dan WHEN `kost-web` memanggil dengan ID token-nya, THE `kost-ml` SHALL melayaninya. Kode status penolakan **[belum terverifikasi]**.
- **14.14** **[nyata]** WHEN pemanasan dikirim saat `kost-ml` tidak punya instans hidup, THE `kost-ml` SHALL menghidupkan instans.
- **14.15** **[nyata]** IF Gemini di Vertex AI melewati batas waktu, kehabisan kuota, atau error, THEN THE batas waktu berjenjang SHALL membuat gangguan itu berakhir sebagai jawaban cadangan dari `kost-ml`, bukan batas waktu di `kost-web`. Tidak ada emulator Vertex AI; di test Gemini diganti tiruan.
- **14.16** WHILE `ML_TIMEOUT_SECONDS` kosong, THE `kost-web` SHALL memakai batas waktu 15 detik, dan WHILE `GEMINI_TIMEOUT_SECONDS` kosong, THE `kost-ml` SHALL memakai batas waktu 10 detik. **[turunan]** (Keputusan 12)
- **14.17** **[nyata]** WHEN `kost-ml` sudah di-deploy, THE nilai bawaan pada 14.16 SHALL diukur ulang terhadap waktu jawab `kost-ml` dan Gemini sungguhan, dan hasil pengukuran beserta nilai yang dipakai SHALL dicatat di `docs/testing/`. (Keputusan 12)

## Requirement 15 — Pencatatan klik WhatsApp

**User story:** Sebagai pemilik, saya ingin tahu kamar mana yang paling sering ditanyakan lewat WhatsApp, tanpa menyimpan data pengunjung dan tanpa mengganggu tombol WhatsApp.

Kondisi lulus dari Project Plan: baris "Tombol WhatsApp" (tombol membuka nomor pengelola dengan pesan template berisi kode dan tipe kamar; pesan bisa diedit) dan baris "WhatsApp dan lokasi" (pesan tidak terkirim otomatis). Pencatatan klik di Project Plan berstatus tambahan; di repo ini wajib (lihat `docs/keputusan.md`).

Acceptance criteria:

- **15.1** WHEN `POST /api/whatsapp-clicks` menerima `room_code` kamar publik, tanpa sesi pengelola yang sah, dan header `Origin` tidak ada atau cocok dengan host, THE route SHALL menambah `counts.{kode}` pada dokumen `whatsappClickDays/{tanggal WIB}` dengan penambahan atomik dan mengisi `updatedAt`.
- **15.2** THE route SHALL selalu menjawab 204 tanpa body, dengan jawaban yang sama baik klik dihitung maupun tidak.
- **15.3** IF body tidak sah, THEN THE route SHALL tidak menghitung klik.
- **15.4** IF `room_code` tidak dikenal, atau merujuk kamar draf atau tidak aktif, THEN THE route SHALL tidak menghitung klik.
- **15.5** IF request membawa sesi pengelola yang sah, THEN THE route SHALL tidak menghitung klik.
- **15.6** IF header `Origin` ada dan tidak cocok dengan host, THEN THE route SHALL tidak menghitung klik.
- **15.7** IF Firestore tidak terjangkau, THEN THE route SHALL tetap menjawab 204.
- **15.8** WHEN N klik yang sah untuk satu kamar tiba pada satu hari WIB, termasuk yang bersamaan dan yang berulang dari pengunjung yang sama, THE hitungan kamar itu pada hari itu SHALL bertambah tepat N. **[turunan]**
- **15.9** THE dokumen `whatsappClickDays` SHALL hanya memuat `counts` dan `updatedAt`, tanpa alamat IP, user agent, cookie, atau pengenal pengunjung.
- **15.10** THE `kost-web` SHALL tidak mengubah atau menghapus dokumen klik untuk hari yang sudah lewat.
- **15.11** THE `kost-web` dan `kost-ml` SHALL tidak menyediakan endpoint yang mengirim pesan WhatsApp.
- **15.12** **[layar: `public-catalog`]** THE tombol WhatsApp SHALL berupa tautan biasa ke percakapan dengan nomor dari `WHATSAPP_NUMBER` dan pesan template berisi kode dan tipe kamar, yang masih bisa diedit dan tidak terkirim otomatis.
- **15.13** **[layar: `public-catalog`]** WHEN tombol WhatsApp ditekan, THE halaman SHALL mengirim `POST /api/whatsapp-clicks` dengan `navigator.sendBeacon` tanpa menunggu jawabannya. **[turunan]**
- **15.14** **[layar: `public-catalog`]** IF pencatatan gagal atau JavaScript mati, THEN THE tombol WhatsApp SHALL tetap membuka percakapan.
- **15.15** IF request membawa cookie `__session` dan sesi tidak bisa diperiksa, THEN THE route SHALL tidak menghitung klik dan tetap menjawab 204. **[turunan]**

## Requirement 16 — "Paling banyak ditanyakan"

**User story:** Sebagai calon penghuni, saya ingin melihat kamar yang paling sering ditanyakan beserta asal angkanya, supaya saya tidak mengira angka itu jumlah penyewaan.

Kondisi lulus dari Project Plan: baris "Kamar paling diminati" di rencana pengujian (urutan, pembaruan, kondisi data kosong, penanganan nilai seri; jumlah klik tidak disebut sebagai jumlah penyewaan). Indikator "Kamar paling diminati" di Project Plan menuntut data acuan yang disetujui pengelola dan **tidak diklaim terpenuhi** oleh requirement ini (lihat `docs/keputusan.md`, "Akibat untuk pelaporan").

Acceptance criteria:

- **16.1** WHEN `getMostAskedRooms` dipanggil, THE modul `whatsapp-clicks` SHALL membaca dokumen klik dalam jendela 30 hari dan menjumlahkannya per kamar.
- **16.2** THE `getMostAskedRooms` SHALL hanya memasukkan kamar publik; klik milik kamar yang kini draf atau tidak aktif SHALL tidak tampil.
- **16.3** THE `getMostAskedRooms` SHALL mengembalikan paling banyak tiga kamar **[turunan]**, terurut dari jumlah terbesar, dan SHALL tidak mengembalikan kamar dengan nol klik dalam jendela 30 hari. (Keputusan 13)
- **16.4** WHEN dua kamar punya jumlah klik yang sama, THE `getMostAskedRooms` SHALL memberi keduanya peringkat yang sama dan mengurutkannya menurut kode kamar dari yang paling awal. (Keputusan 13)
- **16.5** THE `getMostAskedRooms` SHALL mengembalikan jumlah klik tiap kamar, tanggal awal dan akhir periode, dan keterangan sumber.
- **16.6** IF tidak ada klik dalam jendela 30 hari, THEN THE `getMostAskedRooms` SHALL mengembalikan daftar kosong dengan periode yang sama. (Keputusan 13)
- **16.7** WHEN klik baru tercatat, THE `getMostAskedRooms` SHALL memperhitungkannya pada pemanggilan berikutnya, dan setiap angka yang dikembalikan SHALL bisa dihitung ulang dari dokumen harian.
- **16.8** WHEN sebuah hari keluar dari jendela 30 hari, THE `getMostAskedRooms` SHALL tidak lagi menghitung klik hari itu.
- **16.9** THE `getMostAskedRooms` SHALL tidak memakai hasil clustering, data simulasi, atau jumlah kamar tersedia sebagai dasar urutan.
- **16.10** **[layar: `popular-rooms`]** THE bagian itu SHALL berjudul "Paling banyak ditanyakan" dan selalu menampilkan keterangan sumber (jumlah klik tombol WhatsApp di katalog ini) dan periodenya.
- **16.11** **[layar: `popular-rooms`]** THE bagian itu SHALL tidak menyebut jumlah klik sebagai jumlah penyewaan, peminat, kamar terlaris, atau kamar paling diminati.
- **16.12** **[layar: `popular-rooms`]** IF daftar kosong, THEN THE bagian itu SHALL menampilkan keterangan bahwa belum ada data klik untuk periode itu. (Keputusan 13)
- **16.13** IF lebih dari tiga kamar memenuhi syarat karena jumlah klik yang seri, THEN THE `getMostAskedRooms` SHALL tetap mengembalikan tiga kamar: yang jumlah kliknya lebih besar lebih dulu, lalu di antara yang seri yang kode kamarnya lebih awal. (Keputusan 13)

## Requirement 17 — Pembaruan langsung setelah simpan

**User story:** Sebagai pengelola, saya ingin perubahan yang saya simpan langsung terlihat di katalog, supaya calon penghuni tidak melihat data lama.

Kondisi lulus dari Project Plan: baris "Pengelolaan data dan foto kamar" (perubahan langsung tercermin pada katalog setelah dimuat ulang) dan baris "Pengelolaan data dan foto" di rencana pengujian (data tetap ada setelah halaman dimuat ulang).

Acceptance criteria:

- **17.1** WHEN aksi simpan atau unggah foto berhasil, THE fungsi `revalidate` SHALL menjalankan `revalidatePath` untuk katalog, halaman kamar yang berubah, dan halaman pengelola.
- **17.2** WHEN katalog atau halaman kamar diminta setelah aksi simpan berhasil, THE `kost-web` SHALL menampilkan data baru tanpa build ulang.
- **17.3** WHEN sebuah kamar publik diubah menjadi draf atau dinonaktifkan, THE permintaan berikutnya ke `/kamar/{code}` SHALL dijawab halaman tidak ditemukan, dan katalog SHALL tidak lagi memuat kamar itu.
- **17.4** THE fungsi baca Firestore SHALL tidak memakai `'use cache'`, dan data kamar SHALL tidak disimpan di cache lintas request.
- **17.5** THE `next.config.ts` SHALL mengaktifkan `cacheComponents`, dan bagian halaman yang membaca data SHALL berada di dalam batas Suspense dengan tampilan memuat.
- **17.6** **[nyata]** WHILE `kost-web` berjalan dengan lebih dari satu instans di Cloud Run, THE permintaan setelah aksi simpan SHALL menampilkan data baru dari instans mana pun.

## Requirement 18 — Metadata halaman kamar dan tautan publik

**User story:** Sebagai pengelola, saya ingin tautan kamar yang saya bagikan di WhatsApp menampilkan judul, deskripsi, dan foto kamar itu, supaya calon penghuni tahu isinya sebelum membuka.

Kondisi lulus dari Project Plan: baris "Share Katalog Kost" (setiap kamar punya tautan detail yang bisa dibuka langsung; QR Code mengarah ke halaman tanpa login) dan baris "Share katalog, tautan dan QR Code" (tautan lewat URL publik; pengguna tidak diarahkan ke halaman admin; tautan salah menampilkan pesan yang jelas).

Acceptance criteria:

- **18.1** WHEN `/kamar/{code}` diminta untuk kamar publik, THE HTML awal SHALL memuat judul berisi kode dan tipe kamar diikuti nama kost, deskripsi yang disusun dari fakta kamar dan memuat harga per bulan, dan gambar pratinjau. Harga ditulis di awal deskripsi. (Keputusan 14; harga dan letaknya: Keputusan 17 November 2026)
- **18.2** THE deskripsi pratinjau SHALL tidak memuat status hunian.
- **18.3** WHEN kamar punya foto, THE gambar pratinjau SHALL berupa URL absolut dari `PUBLIC_BASE_URL` ke turunan `og.jpg` foto pertama; IF kamar belum punya foto, THEN THE gambar pratinjau SHALL memakai gambar cadangan.
- **18.4** WHILE kamar membawa penanda simulasi, THE deskripsi pratinjau SHALL menyebutnya sebagai simulasi.
- **18.5** IF `/kamar/{code}` diminta untuk kode yang tidak dikenal, kamar draf, atau kamar tidak aktif, THEN THE `kost-web` SHALL menjawab halaman tidak ditemukan yang sama untuk ketiganya, tanpa metadata kamar.
- **18.6** WHEN `/kamar/{code}` diminta dengan user agent perayap pratinjau tautan, THE HTML awal SHALL memuat metadata pada 18.1 tanpa menjalankan JavaScript. Perlakuan Next.js terhadap perayap WhatsApp **[belum terverifikasi]**.
- **18.7** THE metadata dan isi halaman kamar SHALL memakai satu pembacaan Firestore per request.
- **18.8** THE tautan berbagi, QR Code, dan URL gambar pratinjau SHALL berawalan `PUBLIC_BASE_URL` dan hanya menunjuk path publik, tidak pernah `/pengelola`.
- **18.9** THE `robots.ts` SHALL melarang perayapan `/pengelola`.
- **18.10** **[layar: `public-catalog`]** THE halaman tidak ditemukan SHALL menampilkan pesan yang jelas dan tautan kembali ke katalog.
- **18.11** THE nama kost SHALL berasal dari satu konstanta di modul `site`, bukan dari environment variable, dan dipakai untuk judul halaman dan untuk `site.name` yang dikirim ke `kost-ml`. (Keputusan 14)
- **18.12** THE layout akar SHALL mengisi `metadataBase` dari `PUBLIC_BASE_URL` yang dibaca saat request, sehingga URL gambar pratinjau di `/` dan di halaman tidak ditemukan berupa URL lengkap yang berawalan `PUBLIC_BASE_URL`. (Pemilik repo, 18 November 2026)

## Requirement 19 — Dasar `kost-ml`

**User story:** Sebagai pemilik spec model, saya ingin kerangka `kost-ml` dengan bentuk error dan dokumentasi yang sudah baku, supaya endpoint klasifikasi dan chatbot tinggal ditambahkan.

Kondisi lulus dari Project Plan: baris "REST API model melalui FastAPI" (input tidak valid menghasilkan kode error yang tepat; dokumentasi API bisa dipakai untuk pengujian mandiri). Bagian "endpoint dapat diakses secara online" tidak dipenuhi dalam bentuk yang sama, karena `kost-ml` privat; dokumentasinya `docs/openapi.json`.

Acceptance criteria:

- **19.1** IF isi permintaan ke `kost-ml` gagal divalidasi, atau memuat field yang tidak dikenal, THEN THE `kost-ml` SHALL menjawab 422 `VALIDATION_ERROR` dalam bentuk error kontrak, bukan bentuk bawaan FastAPI.
- **19.2** IF body permintaan bukan JSON yang sah, THEN THE `kost-ml` SHALL menjawab 400 `BAD_REQUEST` dalam bentuk error kontrak.
- **19.3** IF terjadi kesalahan tak terduga, THEN THE `kost-ml` SHALL menjawab 500 `INTERNAL_ERROR` tanpa stack trace atau isi pesan pengguna di body.
- **19.4** IF `kost-ml` menerima permintaan ke path yang belum diimplementasikan, THEN THE `kost-ml` SHALL menjawab 404 `NOT_FOUND` dalam bentuk error kontrak.
- **19.5** WHEN `python -m app.export_openapi` dijalankan di folder `ml`, THE perintah SHALL menulis `docs/openapi.json` tanpa memanggil Gemini dan tanpa kredensial. **[turunan]**
- **19.6** IF `docs/openapi.json` berbeda dari skema yang dihasilkan aplikasi, THEN THE `pytest` SHALL gagal.
- **19.7** THE `kost-ml` SHALL tidak mendaftarkan endpoint prediksi harga, dan THE folder `data` dan `ml` SHALL tidak memuat data dari Mamikost.
- **19.8** **[nyata]** WHILE `kost-ml` berjalan di Cloud Run, THE `/docs` SHALL tidak terbuka untuk umum, dan pengembang yang diberi izin SHALL bisa membukanya lewat `gcloud run services proxy`.

## Requirement 20 — Container dan dasar deploy

**User story:** Sebagai anggota tim yang men-deploy, saya ingin tiap layanan bisa dibangun menjadi image yang mengikuti aturan Cloud Run, supaya spec `gcp-deployment` tinggal men-deploy.

Kondisi lulus dari Project Plan: baris "Aplikasi web online". Akses lewat URL publik baru bisa dibuktikan di Requirement 22 dan spec 12.

Cara membuktikan (Keputusan 17 November 2026): Docker lokal tidak dipasang. Kriteria container dicatat "diuji lewat Cloud Build saat deploy": image dibangun Cloud Build dan dijalankan Cloud Run. Untuk `kost-web` itu terjadi di uji nyata (Requirement 22); untuk `kost-ml` di spec 12. Hasilnya ditulis hanya setelah deploy itu benar-benar dijalankan.

Acceptance criteria:

- **20.1** WHEN image dibangun dari `web/Dockerfile` atau `ml/Dockerfile` tanpa kredensial dan tanpa sambungan ke Firestore, THE proses build SHALL selesai tanpa error.
- **20.2** WHEN container dijalankan dengan `PORT` berisi sebuah nomor port, THE layanan SHALL mendengarkan `0.0.0.0` pada port itu dan menjawab `GET /health` dari luar container.
- **20.3** WHEN sebuah halaman dibuka dari container `kost-web`, THE `kost-web` SHALL menyajikan berkas `public` dan `.next/static`.
- **20.4** THE tiap image SHALL tidak memuat berkas `.env` atau berkas kunci.
- **20.5** THE image `kost-ml` SHALL memuat isi `ml/artifacts`, dan THE `kost-ml` SHALL tidak mengunduh artefak saat mulai.
- **20.6** WHEN proses `kost-web` dimulai ulang, THE cookie sesi yang masih berlaku SHALL tetap diterima, dan tidak ada data yang hilang karena tersimpan di memori proses atau disk. Diuji pada hasil build standalone terhadap emulator; pada container dicatat "diuji lewat Cloud Build saat deploy" di spec 12. (Keputusan 17 November 2026)
- **20.7** WHEN foto diunggah ke `kost-web` yang berjalan dari hasil build standalone terhadap emulator, THE olah foto SHALL berhasil membuat ketiga turunan. Pada container, pustaka olah gambar harus bisa dimuat saat image dibangun Cloud Build, dan unggah foto sungguhan dibuktikan di spec 12 bersama 11.21. (Keputusan 17 November 2026)
- **20.8** **[nyata]** WHILE berjalan di Cloud Run tanpa berkas kunci, THE `kost-web` SHALL bisa membaca dan menulis Firestore dan bucket foto, memverifikasi token dan membuat cookie sesi, serta memanggil `kost-ml`, dan THE `kost-ml` SHALL bisa memanggil Gemini, masing-masing dengan service account sendiri. Peran untuk Firebase Authentication **[belum terverifikasi]**.

## Requirement 21 — Lingkungan lokal dan perintah uji

**User story:** Sebagai anggota tim, saya ingin tiap layanan dijalankan dan diuji dengan satu perintah tanpa menyentuh sumber daya sungguhan, supaya hasil uji bisa diulang siapa pun.

Kondisi lulus dari Project Plan: bagian F, catatan pengujian (fitur, versi, perangkat, langkah, hasil yang diharapkan, hasil aktual, status, bukti).

Acceptance criteria:

- **21.1** WHEN `firebase emulators:start` dijalankan, THE emulator Authentication, Firestore, dan Storage SHALL berjalan dengan project ID berawalan `demo-`.
- **21.2** WHEN `npm run dev` dijalankan di `web`, atau `uvicorn app.main:app --reload` di `ml`, THE layanan SHALL mulai di lokal pada port selain 8080 dan menjawab `GET /health`.
- **21.3** WHEN `npm test`, `npm run test:emulator`, `npm run test:all`, atau `npm run test:e2e` dijalankan di `web`, atau `pytest` di `ml`, THE perintah SHALL selesai dengan kode keluar nol hanya jika semua test lulus. `npm test` hanya mengumpulkan test unit yang tidak butuh emulator; `npm run test:emulator` menjalankan test di `web/tests/emulator` lewat `firebase emulators:exec` dengan project ID berawalan `demo-`; `npm run test:all` menjalankan keduanya berurutan. (Keputusan pemilik repo, 17 November 2026)
- **21.4** THE test SHALL membuat akun pengelola di emulator saat disiapkan, mengganti pemanggilan Gemini dengan tiruan, dan berjalan tanpa kredensial Google.
- **21.5** THE test Playwright spec ini SHALL berjalan pada lebar layar 360 px terhadap hasil build yang dijalankan bersama emulator, dan menguji halaman yang dibuat spec ini: paling sedikit halaman kamar untuk kamar publik dan halaman tidak ditemukan. (Keputusan 15)
- **21.6** THE `README.md` di akar repo SHALL menjelaskan cara memasang dependensi, menyiapkan `.env`, menjalankan emulator (termasuk kebutuhan Java), menjalankan tiap layanan, menjalankan test, dan menjalankan `npm run create-admin`.
- **21.7** WHEN sebuah task spec ini ditandai selesai, THE acceptance criteria yang dirujuk task itu SHALL punya test otomatis yang lulus atau catatan pemeriksaan di `docs/testing/`; kriteria **[nyata]** yang belum dibuktikan SHALL dicatat "belum diuji", bukan lulus.
- **21.8** **[layar: `admin-auth`, `room-management`, `public-catalog`]** THE test Playwright alur utama SHALL berjalan pada lebar layar 360 px dari masuk, menyimpan kamar, sampai katalog publik menampilkan perubahannya. (Keputusan 15)
- **21.9** WHERE sebuah test memeriksa layanan yang tidak terjangkau, THE test SHALL boleh memendekkan semua batas waktu panggilan Firestore, Cloud Storage, dan Firebase Authentication dengan satu skala lewat variabel khusus test. Skala itu SHALL hanya berlaku bila `NODE_ENV` bernilai `test` dan salah satu variabel emulator terpasang. Nilai produksi pada 5.9, 6.21, dan T22 SHALL tidak berubah dan tetap dijaga test yang memeriksa nilainya. IF batas pendek itu tidak dipakai atau tidak pernah tercapai, THEN THE test layanan tidak terjangkau SHALL gagal. (Pemilik repo, 20 November 2026)

## Requirement 22 — Uji nyata setelah kerangka

**User story:** Sebagai pemilik repo, saya ingin satu halaman kamar diuji di lingkungan sungguhan segera setelah kerangka berdiri, sebelum mekanisme fondasi lain dan spec lain dikerjakan, supaya asumsi tentang pratinjau tautan dan Cache Components terbukti atau gugur lebih awal.

Kondisi lulus dari Project Plan: baris "Share katalog, tautan dan QR Code" (tautan dibagikan lewat WhatsApp dan membuka halaman yang benar lewat URL publik).

Semua kriteria di bagian ini **[nyata]**. Task-nya adalah task pertama setelah kerangka di `tasks.md` spec ini. (Keputusan 17 November 2026; menggantikan letak "penutup `tasks.md`" yang sebelumnya bertanda [turunan].) "Kerangka" berarti irisan tipis fondasi yang cukup untuk menyajikan satu halaman kamar publik dari Cloud Run. Isi irisan itu ada di `design.md` bagian "Uji nyata setelah kerangka" dan disetujui bersama `tasks.md`.

Acceptance criteria:

- **22.1** IF pemilik repo belum memberi persetujuan eksplisit untuk deploy, THEN THE task ini SHALL tidak dijalankan dan dicatat "belum diuji".
- **22.2** WHEN persetujuan diberikan, THE satu halaman `/kamar/{code}` SHALL di-deploy ke Cloud Run dan bisa dibuka dari HP lewat URL Cloud Run tanpa login.
- **22.3** WHEN tautan halaman itu dibagikan di WhatsApp, THE pratinjau SHALL menampilkan judul, harga, dan foto kamar itu. Pemeriksaan ini dilakukan manusia. (Keputusan 17 November 2026)
- **22.4** WHEN data kamar itu diubah di Firestore, THE permintaan berikutnya ke halaman itu SHALL menampilkan data baru, termasuk metadata dari `generateMetadata`, tanpa build ulang dan tanpa deploy ulang.
- **22.5** WHEN build dan halaman berjalan dengan `cacheComponents` aktif, THE `generateMetadata` yang membaca data saat request SHALL tidak menimbulkan error build atau error saat berjalan. **[belum terverifikasi]**
- **22.6** WHILE halaman berjalan di Cloud Run, THE `K_SERVICE` SHALL terisi dan tidak ada variabel emulator yang terpasang (3.7).
- **22.7** WHEN uji selesai, THE hasilnya SHALL dicatat apa adanya di `docs/testing/`, termasuk bila gagal: versi, perangkat, langkah, hasil yang diharapkan, hasil aktual, status, dan bukti berupa tangkapan layar halaman di HP dan tangkapan layar pratinjau di WhatsApp. THE hasil SHALL tidak ditulis dari kesimpulan tanpa tangkapan layar, dan THE tangkapan layar SHALL tidak memuat nomor telepon, nama kontak, atau isi percakapan pribadi. (Keputusan 17 November 2026)
- **22.8** IF pemilik repo belum mengonfirmasi bahwa prasyarat manual siap, THEN THE task ini SHALL tidak dimulai dan dicatat "belum diuji". Prasyarat itu adalah P1 sampai P5 (proyek Google Cloud, billing, budget alert, database Firestore di `asia-southeast2`, dan login gcloud) dan Q1 sampai Q6 (API yang dibutuhkan, bucket foto, service account `kost-web`, nilai konfigurasi Firebase, foto contoh, dan HP dengan WhatsApp). Semuanya dijalankan pemilik repo sendiri menurut `docs/setup-gcp.md`. (Keputusan 17 November 2026)
- **22.9** THE kamar yang dipakai uji ini SHALL berupa satu kamar contoh dengan `dataSource` dan `statusSource` bernilai `simulated`, yang datanya disimpan di `data/simulated`, yang berlabel simulasi di halaman dan di deskripsi pratinjau, dan yang harganya Rp750.000 sebagai data simulasi, bukan tarif Kost Umik Susi. (Keputusan 17 November 2026)
- **22.10** IF pratinjau tidak menampilkan judul, harga, atau foto kamar itu, atau data yang diubah pada 22.4 tidak tampil tanpa build ulang, THEN THE pekerjaan SHALL berhenti dan hasilnya dilaporkan, dan THE task berikutnya SHALL tidak dikerjakan sampai pemilik repo memutuskan kelanjutannya. (Keputusan 17 November 2026)
- **22.11** WHEN kamar contoh akan ditulis ke proyek sungguhan, THE aturan tolak-semua di `firestore.rules` SHALL sudah berlaku di proyek itu, karena nilai konfigurasi Firebase untuk browser bersifat publik. Pemasangan rules butuh persetujuan eksplisit. (Keputusan 17 November 2026)

## Keterlacakan

Requirement ke design dan sumber lain:

| Requirement | Bagian `design.md` | Sumber lain |
| --- | --- | --- |
| 1 | Architecture: Kerangka repo; Components: Modul server | `CLAUDE.md` bagian 5 |
| 2 | Architecture: Dasar deploy (konfigurasi, pemeriksaan saat mulai) | `CLAUDE.md` bagian 11 dan 12 |
| 3 | Architecture: Dasar deploy (pemeriksaan saat mulai); T1 | `CLAUDE.md` bagian 11 dan 12 |
| 4 | Components: Peta halaman dan route | Kontrak 2.1 dan 4.2 |
| 5 | Data Models: Ringkasan koleksi, Security rules, Yang sengaja tidak ada | `CLAUDE.md` bagian 8 |
| 6 | Data Models: `rooms/{code}`, Penjaga data | `CLAUDE.md` bagian 7 dan 8; Project Plan B dan F |
| 7 | Data Models: Cara baca, Bentuk publik kamar; Components: Peta halaman; T15 | `CLAUDE.md` bagian 7; Project Plan B dan F |
| 8 | Components: Alur login pengelola, `proxy.ts`, Halaman panel; T16, T22, T24, T25, T26, T27, T29 | Project Plan B dan F |
| 9 | Components: `adminAction()`; T2, T22, T23, T25, T28 | `CLAUDE.md` bagian 7; kontrak 1.3 |
| 10 | Components: Skrip akun pengelola; T10, T30, T31 | `CLAUDE.md` bagian 11; 10.11 dikerjakan `admin-auth` |
| 11 | Components: Unggah foto; Data Models: Foto; T3 | Kontrak 3.1; `CLAUDE.md` bagian 7 |
| 12 | Components: Route `/foto/...`; T4 | Kontrak 2.5 |
| 13 | Components: Chat: batas dan pemanasan; T5, T6 | Kontrak 2.2 dan 1.5 |
| 14 | Components: Chat, Hubungan `kost-web` ke `kost-ml`; T7, T14 | Kontrak 2.3 dan 4.1 |
| 15 | Components: Klik WhatsApp; Data Models: `whatsappClickDays`; T8 | Kontrak 2.4 |
| 16 | Components: Klik WhatsApp dan "Paling banyak ditanyakan"; T9, T13 | `CLAUDE.md` bagian 7 dan 9 |
| 17 | Architecture: Render dan revalidasi | `CLAUDE.md` bagian 7 |
| 18 | Components: Peta halaman (metadata), Modul server (`site`); T18 | `CLAUDE.md` bagian 7 dan 11 |
| 19 | Components: Ekspor OpenAPI; T11 | Kontrak 1.3 dan 4.5 |
| 20 | Architecture: Dasar deploy | `CLAUDE.md` bagian 11 |
| 21 | Architecture: Pengembangan lokal; Testing Strategy | `docs/keputusan.md` (perintah, asumsi) |
| 22 | Testing Strategy: Uji nyata setelah kerangka; T12, T17 | `CLAUDE.md` bagian 3 dan 12; `docs/keputusan.md` |

Sifat di `design.md` bagian "Correctness Properties" ke kriteria:

| Sifat | Kriteria |
| --- | --- |
| P1 Batas server | 1.3, 1.4, 1.5, 1.6, 1.7, 1.12 |
| P2 Akses pengelola | 8.5, 8.9, 8.10, 8.19, 9.3, 9.4, 9.5, 9.10, 9.11, 9.13, 9.14, 9.15, 9.16, 9.17 |
| P3 Pembacaan publik | 7.1, 7.2, 7.3, 7.12 |
| P4 Keunikan kode | 6.2, 6.4, 6.5, 6.22 |
| P5 Validasi sebelum tulis | 6.7, 6.9, 6.10, 6.19, 11.5, 11.6 |
| P6 Status dan waktu | 6.13, 6.14 |
| P7 Foto | 12.3, 12.4, 12.9 |
| P8 Unggahan | 11.10, 11.11, 11.13 |
| P9 Batas chat | 13.6, 13.7, 13.9, 13.11, 13.17 |
| P10 Hitungan klik | 15.1, 15.5, 15.8, 15.9, 15.15 |
| P11 "Paling banyak ditanyakan" | 16.1, 16.2, 16.3, 16.7, 16.13 |
| P12 Ketahanan | 14.4, 14.9, 14.10 |
| P13 Pengaman emulator | 3.1, 3.2, 3.3 |
| P14 Rahasia dan data pribadi | 2.8, 2.9, 2.11, 9.8, 19.3 |
| P15 Pembaruan langsung | 17.1, 17.2, 17.3 |
| P16 Tautan publik | 18.3, 18.8 |

## Kriteria layar yang dikerjakan spec lain

Kriteria berikut tidak menjadi syarat selesai spec ini.

| Spec | Kriteria |
| --- | --- |
| `admin-auth` | 8.12, 8.13, 10.11, 21.8 |
| `room-management` | 6.24, 11.18, 11.19, 11.20, 21.8 |
| `public-catalog` | 7.9, 15.12, 15.13, 15.14, 18.10, 21.8 |
| `room-dashboard` | 7.9, 7.11 |
| `popular-rooms` | 16.10, 16.11, 16.12 |
| `model-service-chatbot` | 13.16, 14.12 |

## Keputusan atas selisih dengan design

Lima belas butir berikut muncul saat kriteria dibuat bisa diuji dan belum tertulis di `design.md`. Semuanya diputuskan pemilik repo pada 16 November 2026, lalu diterapkan di berkas ini dan di `design.md`. Catatannya ada di `docs/keputusan.md`.

| No | Selisih | Keputusan pemilik repo | Kriteria |
| --- | --- | --- | --- |
| 1 | Impor Admin SDK di luar `web/lib/server` | `web/scripts`, `web/tests`, dan `web/e2e` dikecualikan. Syaratnya: kode aplikasi tidak boleh mengimpor apa pun dari ketiga folder itu, dan itu ditegakkan aturan lint. | 1.5, 1.12 |
| 2 | `kost-ml` saat `GEMINI_MODEL` kosong | Berhenti saat mulai. | 2.3 |
| 3 | Pengaman emulator di Cloud Run | Tidak diuji di Cloud Run. Buktinya test dengan `K_SERVICE` tiruan. Bukti dari container lokal dibuang pada 17 November 2026, karena Docker lokal tidak dipasang. | 3.7 |
| 4 | Bentuk body `GET /health` milik `kost-web` | Datar, tanpa pembungkus `data`, sebagai pengecualian dari kontrak 1.2. | 4.1 |
| 5 | Field khusus pengelola | Daftar izin: hanya field yang ditampilkan katalog, ditambah penanda simulasi. | 7.2 |
| 6 | Kamar draf di ringkasan dashboard | Semua kamar aktif dihitung, termasuk draf. Jumlah kamar draf ditampilkan sebagai angka terpisah, supaya bisa dicocokkan dengan jumlah kamar di katalog. | 7.7, 7.10, 7.11 |
| 7 | Firebase Authentication tidak terjangkau saat sesi diperiksa | Ditolak dengan 503 dan pesan coba lagi. Tidak diarahkan ke halaman masuk. *(Digantikan untuk halaman panel oleh Perubahan 20 November 2026, kriteria 8.9: status 200 dengan `noindex`, `no-store`, dan tanpa data panel; aksi dan route tetap 503.)* | 8.8, 8.9, 9.15, 9.16 |
| 8 | Header `Origin` kosong pada route pengelola | Ditolak 403. | 9.13 |
| 9 | Pola ID cookie `visitor` | UUID versi 4. | 13.4 |
| 10 | Kedua batas chat tercapai bersamaan | Batas harian semua pengunjung didahulukan. | 13.17 |
| 11 | `fallback_reason` saat `ML_BASE_URL` kosong | `ml_unavailable`. | 14.5 |
| 12 | Nilai bawaan batas waktu | Gemini 10 detik dan `kost-ml` 15 detik, bertanda **[turunan]**. Diukur ulang setelah `kost-ml` di-deploy. | 14.8, 14.16, 14.17 |
| 13 | Nilai seri di batas tiga kamar | Dipotong tiga kamar menurut kode. Kamar dengan nol klik dalam periode tidak ditampilkan. Bila belum ada klik sama sekali, tampil keterangan bahwa data belum ada. | 16.3, 16.4, 16.6, 16.12, 16.13 |
| 14 | Sumber nama kost | Konstanta di satu modul server. | 18.1, 18.11 |
| 15 | Alur utama Playwright | Spec ini menguji halaman yang sudah ada. Alur penuh menjadi kriteria spec 2 sampai 4. | 21.5, 21.8 |

Rincian yang saya turunkan dari keputusan itu. Semuanya asumsi sampai dikonfirmasi pemilik repo:

- **Isi daftar izin bentuk publik** (7.2, keputusan 5). Daftar field-nya saya susun di `design.md` bagian "Bentuk publik kamar" (T15). Layar katalog belum dirancang, jadi daftar itu bisa bertambah lewat perubahan design.
- **Angka batas waktu** (14.16, keputusan 12). Angka 10 dan 15 detik belum diukur (T14).
- **Sesi tidak bisa diperiksa di tempat lain.** Keputusan 7 hanya menyebut pemeriksaan sesi pengelola. Saya menambahkan tiga perilaku (T16): aksi tukar token gagal dengan `SERVICE_UNAVAILABLE` (8.16); route foto menjawab 404 untuk kamar yang bukan kamar publik, supaya "tidak ada" dan "tidak boleh" tetap tidak bisa dibedakan (12.9); route klik tidak menghitung klik (15.15).
- **Status 503 untuk halaman** (8.9). Cara mengirim status 503 dari halaman App Router **[belum terverifikasi]**. Untuk aksi panel dan route handler, kode `SERVICE_UNAVAILABLE` tidak bergantung pada hal itu. Diganti 20 November 2026: halaman tidak bisa mengirim 503 dengan Cache Components, jadi halaman gagal dikirim dengan status 200 ("Perubahan 20 November 2026").
- **Akibat keputusan 7 untuk aksi keluar.** Aksi keluar dibungkus `adminAction()`, jadi selama Firebase Authentication tidak terjangkau pengelola tidak bisa keluar (9.15). *(Digantikan oleh Perubahan 19–20 November 2026, kriteria 8.17 dan 9.17: pengelola tetap bisa keluar di perangkat itu dengan menghapus cookie dan pengalihan ke `/pengelola/masuk?keluar=perangkat-ini`.)*

## Perubahan 17 November 2026

Diputuskan pemilik repo pada 17 November 2026 saat `tasks.md` diminta, lalu diterapkan di berkas ini, di `design.md`, dan di `docs/keputusan.md`.

| Hal | Keputusan pemilik repo | Kriteria |
| --- | --- | --- |
| Letak uji nyata | Task pertama setelah kerangka (irisan tipis), bukan penutup `tasks.md`. | Requirement 22 |
| Prasyarat manual | Proyek Google Cloud, billing, budget alert, Firestore di `asia-southeast2`, dan login gcloud dikerjakan pemilik repo. Task uji nyata tidak dimulai sebelum pemilik repo mengonfirmasi semuanya siap. | 22.8 |
| Kamar yang dipakai | Satu kamar contoh berlabel data simulasi. | 22.9 |
| Isi uji | Halaman `/kamar/{code}` terbuka di HP lewat URL Cloud Run, tautannya dibagikan di WhatsApp, dan pratinjau menampilkan judul, harga, serta foto. | 22.2, 22.3, 18.1 |
| Bukti | Dicatat di `docs/testing/` dengan tangkapan layar, bukan disimpulkan. | 22.7 |
| Bila pratinjau gagal | Berhenti dan laporkan sebelum mengerjakan task berikutnya. | 22.10 |

Keputusan kedua pada hari yang sama, saat ketiga berkas spec disetujui:

| Hal | Keputusan pemilik repo | Kriteria |
| --- | --- | --- |
| Tiga tambahan saya | Diterima: harga di awal deskripsi pratinjau; larangan data pribadi di tangkapan layar; gerbang juga berlaku bila data yang diubah tidak tampil tanpa build ulang. | 18.1, 22.7, 22.10 |
| Prasyarat Q1 sampai Q6 | Dijalankan pemilik repo sendiri, menurut `docs/setup-gcp.md`. | 22.8 |
| Harga kamar contoh | Rp750.000, berlabel data simulasi. | 22.9 |
| Docker lokal | Tidak dipasang. Kriteria container dicatat "diuji lewat Cloud Build saat deploy", bukan "belum diuji". | 3.7, 20.1 sampai 20.7 |
| Pustaka olah gambar | `sharp`, dipasang di dalam build container dan tidak pernah disalin dari `node_modules` lokal. | 20.7 |
| Rules di proyek sungguhan | Aturan tolak-semua dipastikan berlaku sebelum kamar contoh ditulis (usulan saya, disetujui lewat rencana kerja). | 22.11 |

Yang saya turunkan dari keputusan "Docker lokal tidak dipasang". Cloud Build hanya membangun image, dan variabel emulator dilarang di Cloud Run, jadi tiga hal tidak bisa dibuktikan di sana:

- **Pengaman emulator di container** (3.1, 3.7). Buktinya tinggal test dengan `K_SERVICE` tiruan pada hasil build standalone di laptop.
- **Cookie sesi setelah mulai ulang** (20.6) dan **olah foto** (20.7). Logikanya diuji pada hasil build standalone terhadap emulator. Bagian container-nya baru terbukti saat sesi dan unggah foto diuji di Cloud Run pada spec 12.
- **Image `kost-ml`** (20.1, 20.2, 20.4, 20.5). Spec ini tidak men-deploy `kost-ml`, jadi buktinya baru ada di spec 12.

## Perubahan 18 November 2026

Diputuskan pemilik repo pada 18 November 2026, setelah task 11 menemukan bahwa klien Firestore mencoba ulang penulisan sampai 10 menit saat Firestore tidak terjangkau (catatan 11-m1 sampai 11-m3 di `docs/testing/project-foundation.md`). Diterapkan di berkas ini, di `design.md`, dan di `docs/keputusan.md`.

| Hal | Keputusan pemilik repo | Kriteria |
| --- | --- | --- |
| Batas waktu Firestore | Setiap panggilan Firestore di repository dibungkus batas waktu sendiri: baca 10 detik, tulis 15 detik, bertanda **[turunan]** dan disetel ulang setelah pengukuran di Cloud Run. Pengaturan percobaan ulang pustaka yang tidak terdokumentasi tidak diubah. | 6.18, 6.21 |
| Batas waktu tercapai | `SERVICE_UNAVAILABLE` dengan pesan yang menyarankan mencoba lagi. | 6.18 |
| Simpan kamar baru aman diulang | Form tambah kamar membuat satu ID permintaan UUID versi 4 saat dibuka. ID itu disimpan di dokumen kamar sebagai `createRequestId`, field khusus pengelola. Bila `create()` gagal karena kode sudah ada, dokumennya dibaca: ID sama berarti berhasil; ID berbeda atau tanpa ID berarti kode sudah dipakai. | 6.1, 6.4, 6.5, 6.22, 6.23, 6.24, 7.12 |
| EXIF dan lokasi GPS foto | Metadata EXIF, termasuk lokasi GPS, dibuang sebelum foto disimpan ke bucket, baik untuk unggahan pengelola maupun foto skrip kamar contoh (task 21). Ini memperjelas 11.10, yang sebelumnya hanya menyebut EXIF. | 11.10 |
| Batas waktu Cloud Storage | Setiap panggilan Cloud Storage di adaptor `storage` dibungkus batas waktu sendiri dengan pola yang sama seperti Firestore: baca 10 detik, tulis 30 detik, bertanda **[turunan]**. Batas waktu tercapai atau Storage gagal menjadi `UPSTREAM_ERROR`, karena 11.15 dan 12.7 sudah menetapkan Storage gagal sebagai 502 `UPSTREAM_ERROR`. Diputuskan setelah task 15. | 5.9 |
| `metadataBase` | Layout akar mengisi `metadataBase` dari `PUBLIC_BASE_URL` yang dibaca saat request, sekarang, bukan ditunda ke spec `public-catalog`. Diputuskan setelah task 19, yang menemukan gambar pratinjau di `/` dan di halaman tidak ditemukan menunjuk `localhost`. | 18.12 |

## Perubahan 19 November 2026

Diputuskan pemilik repo pada 19 November 2026, sebelum task 24. Diterapkan di berkas ini, di `design.md` (T22, T23, T24), dan di `docs/keputusan.md`.

| Hal | Keputusan pemilik repo | Kriteria |
| --- | --- | --- |
| Batas waktu Firebase Authentication | `createSession`, `getSession`, dan `destroySession` diberi batas waktu sendiri, 10 detik, bertanda **[turunan]**. Bila tercapai, hasilnya `SERVICE_UNAVAILABLE`, sama seperti Authentication tidak terjangkau. Admin SDK sendiri memakai 25 detik per panggilan dan bisa mencoba ulang. | 8.8, 8.16, 9.15, 9.16 |
| Keluar saat pencabutan gagal | Cookie `__session` tetap dihapus walaupun pencabutan gagal atau melewati batas waktu, supaya pengelola benar-benar keluar dari perangkat itu. Kegagalannya dicatat di log tanpa data pribadi, dan pengelola diberi tahu bahwa keluar berhasil di perangkat ini. | 8.17 |
| Kapan cookie dihapus | Hanya bila server yakin sesinya tidak sah: tanda tangan tidak sah, sesi dicabut, kedaluwarsa, atau akun tanpa claim `admin`. Saat Authentication tidak terjangkau atau melewati batas waktu, cookie tidak disentuh. Berlaku untuk `adminAction()` dan `requireAdminRequest()`. | 9.4, 9.5, 9.14, 9.15, 9.16 |

## Perubahan 20 November 2026

Diputuskan pemilik repo pada 19 November 2026, sebelum task 28, dan diterapkan 20 November 2026 di berkas ini, di `design.md` (T25 sampai T28), dan di `docs/keputusan.md`.

| Hal | Keputusan | Kriteria |
| --- | --- | --- |
| Keluar saat Authentication tidak bisa memeriksa sesi | Pemilik repo: cookie tetap dihapus. Aksi keluar memakai opsi `adminAction()` yang hanya berlaku saat sesi tidak bisa diperiksa. Dalam keadaan itu `handler` tidak dijalankan, tidak ada token yang dicabut, dan yang terjadi hanya penghapusan cookie dan pengalihan dengan pesan. Sesi yang terbukti tidak sah diperlakukan sama dengan aksi lain. Test penjaga memastikan opsi itu hanya dipakai aksi keluar. | 8.17, 9.11, 9.15, 9.17 |
| Pesan "keluar berhasil di perangkat ini" | Pemilik repo: lewat parameter URL `keluar=perangkat-ini`. Halaman masuk hanya mengenali nilai itu dan menampilkan teks tetap milik aplikasi. Isi parameter tidak pernah ditampilkan, dan nilai lain diabaikan. | 8.17, 8.18 |
| Pengalihan dari `handler` | **[turunan]** `adminAction()` meneruskan `redirect()` dari `handler`, karena aksi keluar mengalihkan setelah mencabut token. `revalidate` tidak dipanggil dalam keadaan itu; aksi keluar tidak mengubah data katalog. | 9.18 |
| Masukan aksi tukar token | **[turunan]** Bukan string, kosong, atau lebih dari 8.192 karakter dianggap ID token tidak sah tanpa menghubungi Authentication. | 8.2 |
| Perintah test penjaga | 9.10 menyebut `npm run test:all`, bukan `npm test`, karena test itu butuh emulator Firestore, Storage, dan Authentication. | 9.10 |

Keputusan kedua pada hari yang sama, atas laporan task 28 sampai 30. Diterapkan di berkas ini, di `design.md` (bagian `adminAction()`), dan di `docs/keputusan.md`.

| Hal | Keputusan pemilik repo | Kriteria |
| --- | --- | --- |
| Tiga rincian turunan | Diterima: pengalihan dari `handler`, batas masukan aksi tukar token, dan perintah test penjaga. | 8.2, 9.10, 9.18 |
| Pengalihan dari `handler` aksi yang mengubah data | Test penjaga diperluas: aksi yang mengubah data lalu mengalihkan dari `handler` membuat test gagal, dibuktikan dengan percobaan negatif. Saya menerapkannya sebagai "hanya aksi keluar yang boleh mengalihkan", karena perubahan data tidak bisa dikenali secara statis untuk semua aksi. Aksi baru yang perlu mengalihkan menunggu keputusan pemilik repo. | 9.11 |
| Aksi tanpa masukan | Bisa dipanggil tanpa argumen, misalnya `signOut()`; aksi yang butuh masukan tetap mewajibkan argumen; ada pemeriksaan tipe yang gagal bila aturan ini rusak. | 9.19 |

Keputusan ketiga pada hari yang sama, sebelum task 31 sampai 33. Diterapkan di berkas ini, di `design.md` (T10, T29 sampai T31), dan di `docs/keputusan.md`.

| Hal | Keputusan pemilik repo | Kriteria |
| --- | --- | --- |
| Status halaman panel saat sesi tidak bisa diperiksa | Halaman gagal dikirim dengan status 200, bukan 503. Dokumentasi Next.js 16.4.6 (`streaming.md`, "The HTTP contract") menyebut bahwa dengan Cache Components shell dan header terkirim dengan 200 sebelum pemeriksaan saat request berjalan, dan hanya `proxy.ts` yang bisa mengatur status sebelum render. Task 18 sudah melihat hal yang sama: `notFound()` sampai di browser sebagai 200. Syaratnya: halaman gagal tidak merender data panel apa pun, termasuk nama atau email pengelola. | 8.9 |
| Cache halaman panel | Halaman panel, termasuk halaman gagal, dikirim dengan `Cache-Control` `no-store`, dan Playwright memeriksanya. | 8.19 |
| Tautan atur kata sandi | Skrip `create-admin` meminta Firebase mengirim email atur kata sandi. Tautan berisi kode sekali pakai, jadi skrip tidak pernah mencetaknya, begitu pula kata sandi dan token. | 10.1, 10.4, 10.9 |
| Pola skrip `create-admin` | Mengikuti skrip kamar contoh: tujuan dicetak sebelum menulis, konfirmasi diketik, tidak menerima kata sandi lewat argumen. Diuji di emulator saja; menjalankannya ke proyek sungguhan menunggu persetujuan pemilik repo di spec `gcp-deployment`. | 10.3, 10.5, 10.7, 10.9 |

Keputusan keempat pada hari yang sama, atas laporan task 31 sampai 33. Diterapkan di berkas ini, di `design.md` (Risks, T29 sampai T31, "Skrip akun pengelola"), dan di `docs/keputusan.md`.

| Hal | Keputusan pemilik repo | Kriteria |
| --- | --- | --- |
| Hanya aksi keluar yang boleh mengalihkan | Diterima. Celah "pengalihan lewat modul lain" dicatat di `design.md` bagian Risks. | 9.11 |
| Rincian T29 sampai T31 | Diterima: `proxy.ts` hanya mengalihkan GET dan HEAD, claim lain dipertahankan, email atur kata sandi hanya untuk akun tanpa kata sandi, email dijadikan huruf kecil, batas waktu kirim email 10 detik. | 8.10, 10.2, 10.10 |
| Lupa kata sandi | Wajib di spec `admin-auth`, karena `create-admin` tidak mengirim ulang email ke akun yang sudah punya kata sandi. | 10.11 |
| Percepatan `npm run test:all` | Batas waktu bisa dipendekkan khusus di test, sehingga test layanan tidak terjangkau memakai batas pendek. Nilai produksi tidak berubah dan tetap dijaga test yang memeriksa nilainya. Batas pendek yang tidak pernah tercapai membuat test gagal. Rinciannya T32 di `design.md`. | 21.9 |

## Perubahan 22 November 2026

Diputuskan pemilik repo saat rencana task 58 disusun, dan sesudahnya untuk task 62. Diterapkan di berkas ini, di `design.md` (bagian konfigurasi, T63, dan T66), dan di `docs/keputusan.md`.

| Hal | Keputusan pemilik repo | Kriteria |
| --- | --- | --- |
| Nilai lokal di `.env.example` | Nilai siap pakai untuk emulator ditulis di `web/.env.example` dan `ml/.env.example`, bukan di `README.md`. README menyuruh menyalinnya dan menjelaskan arti tiap variabel. Yang boleh: host emulator dari `firebase.json`, proyek dan bucket `demo-kost-umik-susi`, `http://localhost:3000`, nilai buatan berkomentar "buatan, hanya untuk emulator", nomor WhatsApp berpola jelas palsu, alamat dan titik peta buatan berlabel, dan contoh nama model Gemini (nama model bukan rahasia; di lokal Gemini tidak dipanggil tanpa kredensial). Pengaman `K_SERVICE` (3.1) menolak nilai emulator ini bila terpasang di Cloud Run, dan ada test yang memuat nilai dari `web/.env.example` untuk membuktikannya. | 2.1, 3.1, 21.6 |
| Skrip dan berkas kunci (task 62) | Usulan dari temuan task 58 diterima: `create-admin` dan `seed-sample-room` menolak berjalan ke proyek sungguhan bila `GOOGLE_APPLICATION_CREDENTIALS` terisi, dengan pesan yang menyebut nama variabel saja, tanpa nilainya. Ke emulator tetap boleh. | 10.12 |

## Belum bisa diuji di emulator

Kriteria bertanda **[nyata]**. Semuanya dicatat "belum diuji" sampai dibuktikan di proyek sungguhan, dan butuh persetujuan eksplisit bila menyangkut deploy.

| Kriteria | Alasan | Dibuktikan di |
| --- | --- | --- |
| 3.7 | `K_SERVICE` hanya ada di Cloud Run. Pengaman tidak diuji dengan memasang variabel emulator di sana. | Requirement 22 |
| 4.7, 14.13, 19.8 | Emulator tidak meniru IAM: penolakan pemanggil tanpa izin, ID token dan audience, serta `/docs` yang tertutup. | Spec 12 |
| 5.8 | Emulator Storage tidak meniru IAM bucket. | Spec 12 |
| 8.14 | Emulator Authentication menerima token tanpa tanda tangan. | Spec 12 |
| 8.15 | Pendaftaran akun adalah pengaturan proyek sungguhan; caranya belum terverifikasi. | Spec 12 |
| 10.9 | Butuh proyek sungguhan dan kredensial Google pemilik proyek. | Spec 12 |
| 11.21 | Batas memori 1 GiB hanya berlaku di Cloud Run. | Spec 12 |
| 14.14 | Cold start dan pemanasan hanya terjadi di Cloud Run. | Spec 12 |
| 14.15 | Vertex AI tidak punya emulator. | Spec 11 dan 12 |
| 14.17 | Waktu jawab `kost-ml` dan Gemini sungguhan baru ada setelah deploy. | Spec 11 dan 12 |
| 17.6 | Lebih dari satu instans hanya ada di Cloud Run. | Spec 12 |
| 20.8 | Peran service account tidak ditiru emulator. | Spec 12 |
| 22.1 sampai 22.11 | Butuh deploy, WhatsApp sungguhan, dan pemeriksaan manusia. | Task uji nyata setelah kerangka di spec ini |

Catatan:

- Kriteria 8.1 sampai 8.7 bisa diuji di emulator, tetapi hanya membuktikan alurnya, bukan pemeriksaan tanda tangan (8.14).
- Kriteria 2.2 dan 3.1 tidak bergantung pada emulator dan diuji di laptop pada hasil build standalone.
- Kriteria 20.1 sampai 20.5 dicatat "diuji lewat Cloud Build saat deploy", karena Docker lokal tidak dipasang: `kost-web` di Requirement 22, `kost-ml` di spec 12. Kriteria 20.6 dan 20.7 diuji pada hasil build standalone terhadap emulator; bagian container-nya menyusul di spec 12.
- Emulator tidak memeriksa indeks Firestore. Tidak ada kriteria di berkas ini yang bergantung pada indeks komposit.
- Kebijakan kedaluwarsa otomatis untuk `chatVisitorQuotas` tidak punya kriteria di sini; keputusannya ada di spec 12.
