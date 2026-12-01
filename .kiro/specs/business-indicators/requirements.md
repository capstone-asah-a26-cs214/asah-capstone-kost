# Requirements — business-indicators

> **Status:** disetujui pemilik repo sekaligus (`requirements.md`, `design.md`, dan `tasks.md`), 1 Desember 2026 (`docs/keputusan.md`). **Revisi 1 Desember 2026:** (1) menambah sumber `"tautan"` (`"Tautan dibagikan pengunjung"`) untuk saluran mulut ke mulut pada QR Code dan tombol `"Salin tautan"` di katalog serta halaman kamar publik; (2) menghapus sumber `"label"` seiring pencabutan `/pengelola/poster/label` — `?dari=label` yang masuk diperlakukan sebagai `"langsung"` (`docs/keputusan.md`).
>
> **Konteks bisnis:** wawancara 21 Oktober 2026 mencatat tiga kesenjangan pengukuran usaha Kost Umik Susi: (1) baseline kamar kosong per bulan belum pernah dicatat, (2) efektivitas saluran promosi (poster, teks bagikan pengelola, tautan yang dibagikan pengunjung dari mulut ke mulut, dan kunjungan langsung) belum diketahui, dan (3) minat fasilitas (AC, kamar mandi dalam, letak rumah) belum terukur. Hasil pencatatan ini juga menjadi sumber data primer terstruktur untuk spec 7 (`room-data-analysis`).
>
> **Persetujuan perubahan bentuk data Firestore (1 Desember 2026):** HANYA menambah koleksi baru (`roomStatusEvents`, `visitDays`) dan field baru (`whatsappClickDays.bySource`). Field lama tidak diubah atau dihapus, tidak ada backfill atau skrip yang menulis ke proyek sungguhan, tidak ada composite index baru (data kecil, saring di memori), dan security rules tetap menolak seluruh akses klien.

## Requirement 1 — Riwayat Status Kamar dan Indikator Keterisian (Fitur 1)

**User story:** Sebagai pengelola Kost Umik Susi, saya ingin setiap perubahan status, verifikasi, dan keaktifan kamar tercatat otomatis sehingga saya dapat melihat tingkat keterisian bulanan dan kamar yang paling lama kosong di halaman `/pengelola/indikator`.

### Acceptance Criteria

- **R1.1** WHEN `createRoom`, `updateRoom` (yang mengubah `verificationStatus`), `setRoomStatus`, `deactivateRoom`, atau `reactivateRoom` di `web/lib/server/rooms.ts` berhasil menyimpan perubahan kamar, THE SYSTEM SHALL menulis satu dokumen ke koleksi `roomStatusEvents` di dalam transaksi Firestore yang sama berisi `roomCode`, `kind` (`created` | `status` | `verified` | `active`), `from`, `to`, `at` (waktu server), dan salinan flag simulasi kamar (`isSimulated`), tanpa UID, email, atau data penghuni.
- **R1.2** IF operasi tulis di `rooms.ts` gagal validasi, ditolak karena kode duplikat atau `NOT_FOUND`, atau berupa pengulangan idempoten tanpa perubahan (`createRequestId` sama, `deactivateRoom` pada kamar sudah nonaktif, `reactivateRoom` pada kamar sudah aktif, atau `updateRoom` tanpa perubahan `verificationStatus`), THEN THE SYSTEM SHALL tidak menulis dokumen `roomStatusEvents` baru.
- **R1.3** WHEN pengelola membuka `/pengelola/indikator` (tersedia melalui tautan dari dashboard `/pengelola` dan kepala panel `PanelHeader`), THE SYSTEM SHALL menghitung indikator keterisian hanya dari kamar yang aktif, terverifikasi, dan bukan simulasi (`dataSource !== "simulated"` dan `statusSource !== "simulated"`).
- **R1.4** WHEN menghitung tingkat keterisian per bulan (WIB, `UTC+7`), THE SYSTEM SHALL memakai rumus `hari terisi / (hari terisi + hari tersedia)`, menampilkan jumlah hari `belum terkonfirmasi` secara terpisah tanpa menghitungnya sebagai kosong maupun terisi, dan tidak pernah menampilkan `0%` bila sebuah bulan tidak memiliki hari terisi maupun hari tersedia (`occupiedDays + availableDays === 0`).
- **R1.5** WHEN menghitung hari sebelum catatan pertama sebuah kamar, THE SYSTEM SHALL tidak menghitung hari-hari tersebut; IF sebuah kamar belum memiliki event di `roomStatusEvents`, THEN THE SYSTEM SHALL memakai `statusUpdatedAt` sebagai awal pencatatan kamar tersebut.
- **R1.6** WHEN menampilkan indikator keterisian yang memiliki data kamar asli terverifikasi, THE SYSTEM SHALL menampilkan `"Data tercatat sejak <tanggal>"` (WIB) beserta keterangan jelas bahwa angka tidak mencerminkan masa sebelum pencatatan, serta menampilkan lama `"Kosong sejak N hari"` untuk setiap kamar tersedia saat ini dan menandai kamar kosong terlama.
- **R1.7** WHEN pengelola menggunakan saringan GET di `/pengelola/indikator` (`rumah=depan|belakang`, `ac=ya|tidak`, `periode=1-bulan|3-bulan|6-bulan`), THE SYSTEM SHALL menyaring kamar dan rentang bulan di server melalui form GET tanpa JavaScript; IF parameter tidak dikenal atau nilainya salah, THEN THE SYSTEM SHALL mengabaikannya dengan aman ke nilai bawaan tanpa error 500.
- **R1.8** IF belum ada kamar asli terverifikasi untuk dihitung (termasuk bila hanya ada kamar simulasi atau draf), THEN THE SYSTEM SHALL menampilkan pesan kosong yang jelas tanpa menampilkan angka `0%`.

## Requirement 2 — Sumber Promosi dan Minat Saringan (Fitur 2)

**User story:** Sebagai pengelola Kost Umik Susi, saya ingin mengetahui saluran promosi mana yang paling banyak membawa pengunjung dan klik WhatsApp serta fasilitas apa yang paling sering disaring di katalog.

### Acceptance Criteria

- **R2.1** WHEN tautan promosi dihasilkan oleh fitur `room-promotion` atau kartu bagikan di halaman publik, THE SYSTEM SHALL menyertakan penanda sumber dari daftar tertutup (`poster`, `bagikan`, `tautan`): QR poster mengarah ke `<PUBLIC_BASE_URL>/?tersedia=1&dari=poster`, tautan di teks bagikan mengarah ke `?dari=bagikan` (`/?tersedia=1&dari=bagikan` dan `/kamar/<kode>?dari=bagikan`), serta QR Code dan tombol `"Salin tautan"` (termasuk kolom teks tautan) di katalog `/` mengarah ke `<PUBLIC_BASE_URL>/?dari=tautan` dan di halaman kamar `/kamar/<kode>` mengarah ke `<PUBLIC_BASE_URL>/kamar/<kode>?dari=tautan`.
- **R2.2** WHILE penanda `?dari=` dipakai pada tautan promosi dan bagikan publik, THE SYSTEM SHALL mempertahankan URL kanonis (`link[rel="canonical"]`), metadata pratinjau (`og:url`), dan tautan halaman kamar pada pesan tombol WhatsApp tetap tanpa parameter `?dari=`; AND WHEN URL halaman publik yang sedang dibuka sudah membawa `?dari=...`, THE SYSTEM SHALL tetap menghasilkan `<PUBLIC_BASE_URL>/?dari=tautan` atau `<PUBLIC_BASE_URL>/kamar/<kode>?dari=tautan` pada QR Code dan tombol `"Salin tautan"` tanpa meneruskan sumber lama.
- **R2.3** WHEN pengunjung membuka halaman publik (`/` atau `/kamar/<kode>`) di browser dengan JavaScript aktif, THE SYSTEM SHALL membaca parameter `dari` (mengabaikan nilai di luar daftar tertutup `poster`, `bagikan`, `tautan`, termasuk `?dari=label` lama yang diperlakukan sebagai `"langsung"`), menyimpannya di `sessionStorage`, dan mengirim `POST /api/visits` sekali per halaman/kombinasi saringan per sesi tab berisi jenis halaman (`katalog` | `kamar`), kode kamar bila ada, sumber (`poster` | `bagikan` | `tautan` | `langsung`), serta flag saringan aktif di katalog (`ac`, `kmd`, `rumah`, `tersedia`).
- **R2.4** IF permintaan `POST /api/visits` gagal, jaringan terputus, `sessionStorage` ditolak, atau JavaScript dimatikan, THEN THE SYSTEM SHALL tetap menampilkan halaman publik tanpa error (kunjungan tanpa JavaScript tidak tercatat sebagai batas diterima).
- **R2.5** WHEN `POST /api/visits` menerima permintaan, THE SYSTEM SHALL memeriksa `Origin`, batas ukuran body `1 KiB`, JSON valid dengan skema Zod ketat, keberadaan kamar publik (jika `page = kamar`), dan mengecualikan sesi pengelola sah maupun sesi yang tidak bisa diperiksa, lalu meng-increment counter atomik di dokumen harian WIB `visitDays/{YYYY-MM-DD}` (per sumber, per halaman, per kamar, dan pemakaian tiap saringan) tanpa menyimpan atau mencatat ke log IP, user agent, referrer, atau ID pengunjung, dan selalu menjawab `204` dengan `Cache-Control: no-store`.
- **R2.6** WHEN tombol WhatsApp di halaman kamar diklik, THE SYSTEM SHALL mengirim `source` opsional dari daftar tertutup yang sama (`poster`, `bagikan`, `tautan`, `langsung`) ke `POST /api/whatsapp-clicks`; WHEN `POST /api/whatsapp-clicks` menerima `source` sah, THE SYSTEM SHALL meng-increment counter per sumber (`bySource.{source}`) di dokumen `whatsappClickDays/{YYYY-MM-DD}` yang sama tanpa mengubah hitungan per kamar (`counts.{code}`) maupun tampilan/aturan "Paling banyak ditanyakan".
- **R2.7** WHEN pengelola membuka `/pengelola/indikator`, THE SYSTEM SHALL menampilkan tabel 30 hari terakhir (WIB) per sumber (`Poster QR`, `Teks bagikan`, `Tautan dibagikan pengunjung`, `Langsung`: kunjungan, klik WhatsApp, klik per kunjungan) dan pemakaian tiap saringan (`AC / Non-AC`, `Kamar mandi dalam`, `Rumah depan / belakang`, `Hanya tersedia`), beserta keterangan di layar bahwa angka kunjungan dan klik bukan jumlah penyewa serta pencatatan hanya berjalan saat JavaScript aktif dan bisa tidak lengkap.

## Requirement 3 — Unduh Data CSV untuk Analisis (Fitur 3)

**User story:** Sebagai pemilik repo dan pengelola, saya ingin mengunduh data riwayat status kamar dan rekap harian kunjungan/klik dalam format CSV UTF-8 agar dapat dianalisis langsung di spec 7 (`room-data-analysis`).

### Acceptance Criteria

- **R3.1** WHEN pengelola terautentikasi meminta `GET /pengelola/indikator/unduh?jenis=status`, THE SYSTEM SHALL memeriksa akses melalui `requireAdminRequest` (dengan izin GET same-origin) dan mengembalikan `200` `text/csv; charset=utf-8` dengan `Cache-Control: no-store` berisi 8 kolom: `kode,rumah,ac,jenis,dari,ke,tanggal_wib,simulasi`, tanpa data pribadi penghuni maupun pengelola.
- **R3.2** WHEN pengelola terautentikasi meminta `GET /pengelola/indikator/unduh?jenis=harian`, THE SYSTEM SHALL mengembalikan `200` `text/csv; charset=utf-8` dengan `Cache-Control: no-store` berisi 5 kolom: `tanggal,sumber,kunjungan,klik,saringan`, tanpa data pribadi penghuni maupun pengelola.
- **R3.3** IF parameter `jenis` kosong atau bukan `status`/`harian`, THEN THE SYSTEM SHALL menolak permintaan dengan `422 VALIDATION_ERROR` ber-header `Cache-Control: no-store`.
- **R3.4** THE SYSTEM SHALL mendokumentasikan kedua format CSV (kolom, tipe, arti, sumber, dan keterbatasan) di `data/data-dictionary.md`.

## Requirement 4 — Keamanan, Privasi, dan Ketahanan Layanan

### Acceptance Criteria

- **R4.1** IF `/pengelola/indikator` atau `/pengelola/indikator/unduh` diakses tanpa cookie sesi, dengan cookie palsu, atau oleh akun tanpa claim admin, THEN THE SYSTEM SHALL menolak permintaan (`307` ke `/pengelola/masuk` lewat `proxy.ts` atau `401 UNAUTHENTICATED` di route handler) dengan `Cache-Control: no-store` tanpa membocorkan data kamar, event, maupun statistik.
- **R4.2** IF permintaan `GET /pengelola/indikator/unduh` membawa header `Origin` asing/`"null"` atau `Sec-Fetch-Site: cross-site`, THEN THE SYSTEM SHALL menolak dengan `403 FORBIDDEN` sebelum memeriksa sesi.
- **R4.3** IF Firebase Authentication tidak terjangkau, THEN `/pengelola/indikator` SHALL menampilkan layar `Sesi belum bisa diperiksa` tanpa menghapus cookie dan tanpa data usaha, dan `/pengelola/indikator/unduh` SHALL mengembalikan `503 SERVICE_UNAVAILABLE` tanpa menghapus cookie.
- **R4.4** IF Firestore tidak terjangkau, THEN `/pengelola/indikator` SHALL menampilkan pesan gagal dengan tautan muat ulang (bukan pesan kosong palsu), `/pengelola/indikator/unduh` SHALL mengembalikan `503 SERVICE_UNAVAILABLE`, dan `POST /api/visits` SHALL tetap menjawab `204` tanpa mengganggu halaman publik.
- **R4.5** THE SYSTEM SHALL menjaga `firestore.rules` menolak seluruh baca dan tulis klien pada `roomStatusEvents` dan `visitDays` (dibuktikan uji emulator security rules), menjaga halaman `/pengelola/indikator` tidak memuat SDK Firebase browser, dan tetap berfungsi penuh saat `kost-ml` mati.

## Requirement 5 — Antarmuka Mobile-First 360 px dan Standar Repo

### Acceptance Criteria

- **R5.1** THE SYSTEM SHALL merender `/pengelola/indikator` dengan rapi pada lebar `360 px` dan `1280 px` tanpa gulir mendatar tingkat halaman, dengan target sentuh minimal `44 px`, status memuat/berhasil/gagal, teks antarmuka berbahasa Indonesia, tanpa emoji, tanpa paket baru, dan tanpa token/pasangan warna baru.
- **R5.2** THE SYSTEM SHALL tidak mengirim permintaan ke host eksternal asing pada halaman `/pengelola/indikator`.
