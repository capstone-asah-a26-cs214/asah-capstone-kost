# Requirements — room-promotion

> **Status:** disetujui pemilik repo, 1 Desember 2026 (persetujuan sekaligus untuk `requirements.md`, `design.md`, dan `tasks.md` beserta rincian turunan `PR1`–`PR8`; tercatat di `docs/keputusan.md`). **Revisi 1 Desember 2026:** fitur Label QR per kamar (`/pengelola/poster/label`) dan sumber `"label"` dicabut atas keputusan pemilik repo; `?dari=label` yang masuk diperlakukan sebagai `"langsung"`.
>
> **Pemilik spec:** Pemilik repo (`CLAUDE.md` bagian 1 & 3).
>
> **Sumber:**
>
> - Keputusan dan rincian pemilik repo, 1 Desember 2026 (`docs/keputusan.md`);
> - `CLAUDE.md` bagian 1, 2, 4, 6, 7, 8, dan 11;
> - `docs/tampilan.md`;
> - requirements dan design spec `project-foundation`, `admin-auth`, `room-management`, `public-catalog`, `room-dashboard`, dan `room-filter`.
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, dan `SHALL` tetap berbahasa Inggris. Subjek "THE SYSTEM" diganti nama bagian aplikasi yang diuji.
>
> **Penanda:**
>
> - **[turunan]**: rincian yang ditetapkan agar kriteria dapat diuji, tercatat sebagai `PR1`–`PR8` di `design.md` (diterima pemilik repo bersama rencana implementasi, 1 Desember 2026).
> - **[asumsi]**: dugaan pemakaian atau konteks UMKM, bukan fakta usaha.
> - "`project-foundation` n.m", "`room-dashboard` Rn.m", dan sejenisnya menunjuk kriteria spec lain yang tetap dipertahankan.

## Cakupan

Termasuk:

- **Fitur 1 — Bagikan kamar kosong (`/pengelola/bagikan`)**: halaman panel pengelola (hanya admin) dengan tautan dari dashboard `/pengelola` dan kepala panel, yang menyusun teks promosi dari kamar aktif, terverifikasi, dan berstatus `available` memakai sumber data katalog (`listPublicRooms()`), dilengkapi tombol `"Salin teks"` (clipboard) dan `"Bagikan"` (Web Share API kondisional).
- **Fitur 2 — Poster cetak A4 (`/pengelola/poster`)**: halaman panel pengelola (hanya admin) dengan tata letak cetak A4 hitam-putih kontras tinggi (`@media print`, tanpa navigasi panel saat dicetak), tombol `"Cetak / simpan PDF"` (`window.print()`), dan QR Code dari pembuat QR server yang sudah ada (`qrcode-generator`, tanpa paket baru). *(Bagian Label QR per kamar `/pengelola/poster/label` dicabut pada revisi 1 Desember 2026.)*
- Tautan navigasi internal dari dashboard `/pengelola` dan kepala panel ke alat promosi, tanpa mengubah halaman katalog `/`, halaman kamar `/kamar/[code]`, maupun aturan bahwa ringkasan dashboard sendiri tidak dibagikan atau diekspor (`room-dashboard` R4.5).

Tidak termasuk:

- Pengiriman pesan WhatsApp otomatis, integrasi media sosial, atau penjadwalan unggahan (`CLAUDE.md` bagian 6).
- Data penghuni atau pengumpulan data pengunjung (`CLAUDE.md` bagian 8).
- Penambahan paket npm baru, layanan baru, atau endpoint API baru.
- Pengubahan bentuk dokumen Firestore atau daftar izin `PublicRoom` (`project-foundation` 7.2).

## Dibangun di atas spec lain

| Mekanisme | Kriteria | Dipakai spec ini untuk |
| --- | --- | --- |
| `listPublicRooms` | `project-foundation` 7.1, 7.2, 7.4, 7.6, 7.8 | Sumber data kamar publik tunggal di server (hanya kamar aktif dan terverifikasi). |
| `AdminGate` & `requireAdmin` | `project-foundation` 8.5, 8.8, 8.9, 8.10, 8.19 | Pemeriksaan cookie sesi dan claim `admin` di server, `no-store`, dan `Sesi belum bisa diperiksa`. |
| `qrCodeSvg` (`qrcode-generator`) | `public-catalog` R4.3, R4.5, C8, C9 | Pembuatan QR Code SVG di server tanpa paket baru dan tanpa kode QR di browser. |
| `publicRoomUrl` & `getConfig` | `public-catalog` R3.2, C24; `project-foundation` 2.7 | Tautan publik dari `PUBLIC_BASE_URL` saat request, selalu `/kamar/...` atau `/?tersedia=1`, tidak pernah `/pengelola`. |
| `getSiteInfo` | `project-foundation` 18.11; `public-catalog` R5.1 | Nama kost (`KOST_NAME`) dan alamat resmi dari konfigurasi `KOST_ADDRESS` saat request. |
| `shownStatus`, `formatMonthlyPrice`, `formatWibDate` | `public-catalog` R1.5, R2.3; `room-management` R4.2 | Status aman (`unconfirmed` tidak pernah dianggap `available`), format harga rupiah, dan tanggal zona `Asia/Jakarta`. |
| `PRIVATE_BATHROOM_LABEL` & `facilityLabel` | `room-management` R11.4; `room-filter` F1 | Pengecekan fasilitas standar pada `PublicRoom.facilities` tanpa mengubah allow-list. |
| Ketahanan saat `kost-ml` mati | `project-foundation` 14.9, 14.10 | Seluruh halaman promosi tidak pernah memanggil `kost-ml`. |

## Istilah

| Istilah | Arti |
| --- | --- |
| Kamar publik | Kamar dengan `isActive === true` dan `verificationStatus === "verified"`, dibaca melalui `listPublicRooms()`. |
| Kamar tersedia | Kamar publik dengan `shownStatus(status) === "available"`. Kamar `unconfirmed`, `occupied`, atau berstatus di luar daftar bukan kamar tersedia. |
| Kamar asli terverifikasi | Kamar publik dengan `isDataSimulated === false`. Dipakai sebagai dasar keunggulan poster agar data simulasi tidak dicetak sebagai klaim usaha (`PR3`). |
| Tautan katalog tersedia | `<PUBLIC_BASE_URL>/?tersedia=1`, disusun di server dari `PUBLIC_BASE_URL` tanpa garis miring ganda. |

## Requirement 1 — Bagikan kamar kosong (`/pengelola/bagikan`)

**User story:** Sebagai pengelola, saya ingin menyalin atau membagikan daftar kamar kosong yang sudah rapi lengkap dengan harga dan tautan tiap kamar ke grup kampus atau WhatsApp tanpa mengetik ulang satu per satu.

Acceptance criteria:

- **1.1** WHEN pengelola bersesi sah membuka `/pengelola`, THE dashboard SHALL menyediakan tautan mandiri `"Bagikan kamar kosong"` menuju `/pengelola/bagikan` dan `"Poster cetak"` menuju `/pengelola/poster` (**[turunan PR1]**).
- **1.2** WHEN pengelola bersesi sah membuka `/pengelola/bagikan` dan terdapat minimal satu kamar tersedia, THE halaman SHALL menyusun teks dari kamar publik berstatus `available` saja (sumber `listPublicRooms()`, urutan kode kamar menaik). Kamar draf, tidak aktif, `unconfirmed`, `occupied`, dan status di luar daftar SHALL tidak pernah masuk ke teks.
- **1.3** THE teks yang disusun SHALL memuat:
  - judul `"Kamar tersedia di Kost Umik Susi"` beserta tanggal saat permintaan dilayani dalam zona waktu `Asia/Jakarta` (**[turunan PR2]**);
  - untuk setiap kamar tersedia: kode kamar, tipe kamar, harga per bulan (`formatMonthlyPrice`), keterangan `"AC"` atau `"Non-AC"` dari `hasAc`, keterangan `"kamar mandi dalam"` bila kamar memiliki fasilitas `private_bathroom`, penanda `[Simulasi]` bila `isDataSimulated` atau `isStatusSimulated` (**[turunan PR3]**), dan tautan publik `<PUBLIC_BASE_URL>/kamar/<kode ter-encode>`;
  - bagian penutup berisi tautan `<PUBLIC_BASE_URL>/?tersedia=1` dan ajakan menghubungi pengelola.
- **1.4** THE seluruh tautan di dalam teks SHALL dibentuk di server dari `PUBLIC_BASE_URL` (bukan dari header `Host` atau URL permintaan), selalu mengarah ke jalur publik, dan SHALL tidak pernah memuat `/pengelola`.
- **1.5** WHILE teks tersedia, THE halaman SHALL menampilkan teks tersebut dalam bidang baca-saja yang dapat disalin manual, tombol `"Salin teks"` (memakai `navigator.clipboard.writeText`), serta keterangan bahwa pesan tidak dikirim otomatis dan bisa diubah sebelum dikirim.
- **1.6** WHEN tombol `"Salin teks"` ditekan dan clipboard berhasil, THE halaman SHALL menampilkan status berhasil (`role="status"`). IF clipboard tidak tersedia atau menolak, THEN THE halaman SHALL memilih isi kotak teks dan menampilkan pesan gagal yang mengarahkan penyalinan manual.
- **1.7** WHEN browser menyediakan Web Share API (`navigator.share`), THE halaman SHALL menampilkan tombol `"Bagikan"` untuk memanggil `navigator.share({ title, text })`. IF Web Share API tidak tersedia (termasuk saat render server), THEN THE halaman SHALL menyembunyikan tombol `"Bagikan"` (**[turunan PR7]**). Pembatalan oleh pengguna (`AbortError`) SHALL tidak ditampilkan sebagai pesan error.
- **1.8** IF tidak ada kamar publik yang berstatus `available`, THEN THE halaman SHALL menampilkan pesan `"Belum ada kamar tersedia untuk dibagikan"` dan tautan ke `/pengelola/kamar`, serta SHALL tidak menampilkan kotak teks kosong, tombol `"Salin teks"`, maupun tombol `"Bagikan"`.
- **1.9** WHILE ada kamar simulasi di antara kamar tersedia yang disusun, THE halaman SHALL menampilkan pemberitahuan di layar bahwa data simulasi ikut tercantum dan tidak boleh dibagikan sebagai kamar sungguhan (`CLAUDE.md` bagian 8; **[turunan PR3]**).
- **1.10** THE teks dan halaman `/pengelola/bagikan` SHALL tidak pernah mengirim pesan secara otomatis dan SHALL tidak pernah memuat data penghuni.

## Requirement 2 — Poster cetak A4 (`/pengelola/poster`)

**User story:** Sebagai pengelola, saya ingin mencetak poster A4 dengan QR besar untuk ditempel di depan kost atau mading kampus agar orang yang lewat bisa langsung mengecek kamar kosong dan harga terbaru tanpa poster cepat basi.

Acceptance criteria:

- **2.1** WHEN pengelola bersesi sah membuka `/pengelola/poster`, THE halaman SHALL menampilkan pratinjau poster dengan tata letak cetak A4 (`@media print`) dan tombol `"Cetak / simpan PDF"` yang memanggil `window.print()`, tanpa tautan ke `/pengelola/poster/label`.
- **2.2** THE poster SHALL memuat:
  - nama kost (`KOST_NAME`, `"Kost Umik Susi"`);
  - tulisan `"Cek kamar kosong dan harga terbaru"`;
  - daftar keunggulan yang diturunkan hanya dari data nyata kamar asli terverifikasi (`!isDataSimulated`; misalnya `"Tersedia kamar ber-AC"` hanya bila ada minimal satu kamar asli terverifikasi dengan `hasAc === true`, dan butir fasilitas lain hanya bila ada di data nyata; **[turunan PR3, PR4]**);
  - alamat kost dari konfigurasi `KOST_ADDRESS` (bila terkonfigurasi);
  - QR Code yang mengarah ke `<PUBLIC_BASE_URL>/?tersedia=1` (dibuat di server dari `PUBLIC_BASE_URL` dengan pembuat QR yang sudah ada, tanpa paket baru) dan URL tertulis tersebut tepat di bawah QR.
- **2.3** THE poster SHALL tidak menampilkan jumlah kamar (seperti jumlah kamar kosong/total) maupun nominal harga (`Rp...`) yang dapat menjadi usang setelah dicetak.
- **2.4** WHILE halaman `/pengelola/poster` dicetak (`@media print`), THE tata letak SHALL menyembunyikan navigasi panel (`PanelHeader`) dan tombol/kontrol layar (`print:hidden`), memakai kontras tinggi hitam-putih (`#000000` di atas `#FFFFFF`), dan menampilkan QR Code berukuran minimal `8 cm × 8 cm` (ditetapkan `9 cm × 9 cm`; **[turunan PR5]**).
- **2.5** IF belum ada kamar asli terverifikasi (misalnya hanya ada kamar simulasi atau belum ada kamar sama sekali), THEN THE poster SHALL tetap dapat ditampilkan dan dicetak tanpa daftar keunggulan yang dikarang, dan SHALL menampilkan keterangan khusus layar (`print:hidden`) bahwa keunggulan muncul setelah ada kamar asli terverifikasi.
- **2.6** IF pembuat QR gagal (`qrCodeDataUri === null`), THEN THE poster SHALL tetap menampilkan URL tertulis `<PUBLIC_BASE_URL>/?tersedia=1` dan keterangan bahwa QR belum bisa dibuat, tanpa error 500.

## Requirement 3 — Pencabutan Label QR per kamar (`/pengelola/poster/label`) *(Revisi 1 Desember 2026)*

> **Catatan revisi:** Fitur label QR per kamar dicabut atas keputusan pemilik repo (1 Desember 2026) untuk menyederhanakan panel promosi dan saluran atribusi.

Acceptance criteria:

- **3.1** IF `/pengelola/poster/label` diminta oleh pengelola bersesi sah, THEN THE `kost-web` SHALL menjawab `404` (halaman tidak ditemukan). IF `/pengelola/poster/label` diminta tanpa cookie sesi, THEN THE `kost-web` SHALL mengalihkan ke `/pengelola/masuk` (`307`) mengikuti pola `proxy.ts` panel tanpa membocorkan data apa pun.
- **3.2** THE halaman `/pengelola/poster`, dashboard `/pengelola`, kepala panel, dan modul `room-promotion` SHALL tidak lagi memuat tautan, komponen, maupun konstanta rute `/pengelola/poster/label`.
- **3.3** WHEN pengunjung membuka halaman publik dengan parameter `?dari=label`, THE sistem atribusi SHALL mengabaikan nilai `label` dan memperlakukannya sebagai `"langsung"`; `"label"` SHALL tidak lagi tercantum pada daftar tertutup sumber, tabel `/pengelola/indikator`, maupun ekspor CSV harian.

## Requirement 4 — Akses panel, status memuat/gagal, privasi, dan ketahanan

**User story:** Sebagai pemilik dan pengelola, saya ingin seluruh halaman alat promosi hanya dapat diakses pengelola yang sah, menampilkan status memuat/gagal yang jelas, dan tetap bekerja saat layanan chatbot mati.

Acceptance criteria:

- **4.1** IF `/pengelola/bagikan` atau `/pengelola/poster` diminta tanpa cookie sesi, dengan cookie tidak sah, atau dengan sesi tanpa claim `admin`, THEN THE `kost-web` SHALL mengalihkan permintaan ke `/pengelola/masuk` tanpa merender konten promosi apa pun (`project-foundation` 8.5, 8.10).
- **4.2** IF Firebase Authentication tidak dapat dihubungi saat memeriksa sesi, THEN THE kedua halaman SHALL menampilkan halaman gagal `Sesi belum bisa diperiksa` tanpa data kamar (`project-foundation` 8.9).
- **4.3** THE kedua halaman (baik berhasil maupun gagal) SHALL dikirim dengan `Cache-Control` memuat `no-store` (`project-foundation` 8.19) dan meta `robots` memuat `noindex` (dari layout panel).
- **4.4** WHILE data kamar sedang dibaca, THE kedua halaman SHALL menampilkan status memuat dengan `role="status"` (`project-foundation` 17.5).
- **4.5** IF Firestore tidak terjangkau (`SERVICE_UNAVAILABLE`), THEN THE kedua halaman SHALL menampilkan kotak gagal (`LoadFailed`, `role="alert"`) dengan tautan `"Muat ulang"` ke halaman masing-masing, dan SHALL tidak menampilkan pesan kosong palsu (`project-foundation` 7.8, 7.9).
- **4.6** THE kedua halaman SHALL tidak pernah menampilkan email atau UID pengelola, data penghuni, maupun nomor telepon pribadi di HTML, dan SHALL tidak pernah memuat SDK Firebase browser (`admin-auth` R1.9).
- **4.7** WHILE `kost-ml` atau Gemini mati, THE kedua halaman SHALL tetap berfungsi penuh dan tidak pernah memanggil `kost-ml` (`project-foundation` 14.9, 14.10).

## Requirement 5 — Tampilan mobile-first 360 px dan batas teknis

**User story:** Sebagai pengelola yang sering bekerja dari HP, saya ingin layar bagikan dan poster mudah dibaca dan disentuh di layar 360 px, berbahasa Indonesia, dan tidak menambah paket baru.

Acceptance criteria:

- **5.1** THE kedua halaman SHALL tampil di layar tanpa gulir mendatar pada lebar 360 px dan 1280 px (`CLAUDE.md` bagian 7).
- **5.2** THE setiap tombol dan tautan mandiri di kedua halaman serta tautan baru di dashboard dan kepala panel SHALL memiliki tinggi target sentuh minimal 44 px (`docs/tampilan.md`, bagian "Bentuk").
- **5.3** THE seluruh teks antarmuka SHALL berbahasa Indonesia, tanpa emoji (`web/tests/no-emoji.test.ts`), dan untuk tampilan layar hanya memakai token serta pasangan warna yang sudah terverifikasi di `docs/tampilan.md` (`web/tests/design-tokens.test.ts`; **[turunan PR8]**).
- **5.4** THE implementasi SHALL tidak menambah paket atau framework baru ke `web/package.json` maupun `web/package-lock.json`, serta tidak memuat skrip atau aset pihak ketiga.

## Kasus gagal

| Kategori | Kondisi dan penanganan | Kriteria |
| --- | --- | --- |
| Input salah / rute dicabut | Akses `/pengelola/poster/label` bersesi sah → `404`; tanpa sesi → `307` ke `/pengelola/masuk`. Kunjungan publik `?dari=label` → diperlakukan sebagai `"langsung"`. Clipboard gagal → teks dipilih otomatis + pesan salin manual. Web Share dibatalkan (`AbortError`) → bukan error; gagal lain → arahkan ke `"Salin teks"`. | 1.6, 1.7, 3.1, 3.3 |
| Akses tanpa izin | Akses `/pengelola/bagikan` atau `/pengelola/poster` tanpa sesi, dengan cookie palsu, atau akun non-admin → dialihkan ke `/pengelola/masuk` tanpa merender data kamar; respons `no-store` dan `noindex`. | 4.1, 4.3, 4.6 |
| Data kosong | (1) 0 kamar tersedia di `/pengelola/bagikan` → pesan `"Belum ada kamar tersedia untuk dibagikan"`, tanpa textarea atau tombol salin/bagikan. (2) 0 kamar asli terverifikasi di `/pengelola/poster` → poster tetap tampil tanpa daftar keunggulan palsu. | 1.8, 2.5 |
| Layanan luar mati | Firestore mati (`SERVICE_UNAVAILABLE`) → `LoadFailed` (`role="alert"`) + tautan `"Muat ulang"`, bukan pesan kosong. Firebase Authentication mati → `Sesi belum bisa diperiksa`. `kost-ml` / Gemini mati → semua halaman tetap berjalan penuh. Pembuat QR gagal → URL tertulis tetap tampil. | 2.6, 4.2, 4.5, 4.7 |

## Keterlacakan

| Requirement | Rujukan |
| --- | --- |
| 1 | Rincian pemilik repo 1 Des 2026 (Fitur 1); `CLAUDE.md` bagian 6, 7, 8; `public-catalog` R1.5, R3.2; `room-filter` F1 |
| 2 | Rincian pemilik repo 1 Des 2026 (Fitur 2 — Poster); `CLAUDE.md` bagian 7, 8, 11; `public-catalog` R4.3, R4.5, R5.1 |
| 3 | Revisi pemilik repo 1 Des 2026 (penghapusan label QR per kamar dan sumber `"label"`) |
| 4 | Rincian pemilik repo 1 Des 2026 (Umum); `project-foundation` 7.1, 7.8, 8.5, 8.9, 8.10, 8.19, 14.9, 14.10, 17.5; `admin-auth` R1.9 |
| 5 | Rincian pemilik repo 1 Des 2026 (Umum); `CLAUDE.md` bagian 4 & 7; `docs/tampilan.md` |

## Asumsi

- **[asumsi]** Promosi di grup kampus dan WhatsApp oleh pengelola paling efektif dalam bentuk satu pesan teks siap tempel berisi ringkasan kamar tersedia dan tautan langsung tiap kamar, sehingga calon penghuni melihat foto dan harga terbaru saat mengetuk tautan.
- **[asumsi]** Poster cetak A4 umumnya ditempel di depan kost atau mading kampus untuk jangka mingguan/bulanan dan kadang difotokopi hitam-putih, sehingga tidak mencantumkan jumlah kamar maupun harga dan didesain hitam-putih kontras tinggi dengan QR besar (`>= 8 cm`).
