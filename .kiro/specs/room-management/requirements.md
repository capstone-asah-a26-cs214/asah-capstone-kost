# Requirements — room-management

> **Status:** draf, ditulis 22 November 2026, menunggu persetujuan pemilik repo. Design dan tasks belum dibuat.
>
> **Pemilik spec:** Fawwaz; data kamar Bondan (`CLAUDE.md` bagian 3).
>
> **Sumber:** tabel indikator (bagian B), risiko (bagian E), dan rencana pengujian (bagian F) di `docs/project-plan.md`; `docs/use-case.md`; `CLAUDE.md` bagian 6, 7, 8, dan 11; `docs/keputusan.md`; `docs/api-contract.md` bagian 1.3 dan 3.1; requirements, design, dan berkas bukti spec `project-foundation`.
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, `WHERE`, dan `SHALL` tetap berbahasa Inggris. Subjek "THE SYSTEM" diganti nama halaman, form, atau aksi yang diuji.
>
> **Penanda:**
>
> - **[turunan]**: rincian yang saya tetapkan supaya kriteria bisa diuji, tidak berasal dari pemilik repo atau UMKM. Berstatus asumsi sampai dikonfirmasi.
> - **[asumsi]**: dugaan tentang keadaan UMKM atau pemakaian, bukan fakta.
> - **[belum terverifikasi]**: bergantung pada perilaku pustaka, browser, atau layanan yang belum dibuktikan.
> - **[nyata]**: tidak bisa dibuktikan di Firebase Emulator Suite; spec yang membuktikannya disebut.
> - **(Pertanyaan n)**: kriteria ini bergantung pada pertanyaan nomor n di akhir berkas.
> - "`project-foundation` n.m" menunjuk kriteria spec 1. Perilaku itu sudah ada dan diuji di sana; spec ini memakainya, tidak menulisnya ulang.
>
> **Hasil uji:** belum ada.

## Cakupan

Termasuk:

- Halaman `/pengelola/kamar` (daftar semua kamar), `/pengelola/kamar/baru` (tambah kamar), dan `/pengelola/kamar/{code}` (ubah data, status, verifikasi, keaktifan, dan foto), sesuai peta halaman di `design.md` spec `project-foundation`.
- Aksi panel baru untuk menyimpan kamar, mengubah status, memverifikasi, menonaktifkan, mengaktifkan kembali, menghapus foto, mengurutkan foto, dan mengubah teks alternatif foto.
- Form unggah foto yang memakai route unggah yang sudah ada.
- Operasi repository baru yang dibutuhkan aksi itu: mengaktifkan kembali kamar (T35), menghapus entri foto, mengurutkan foto, dan mengubah teks alternatif.

Tidak termasuk:

- Menghapus kamar dan mengubah kode kamar (`project-foundation` 6.15).
- Dashboard ringkasan (spec `room-dashboard`) dan katalog publik (spec `public-catalog`).
- Data penghuni, kontak keluarga, keluhan, booking, pembayaran, dan pembukuan (`CLAUDE.md` bagian 6 dan 8).
- Impor massal, pengambilan data dari platform properti, dan pengelolaan Google Maps milik UMKM (`CLAUDE.md` bagian 6).

## Dibangun di atas `project-foundation`

| Mekanisme | Kriteria `project-foundation` | Dipakai spec ini untuk |
| --- | --- | --- |
| Repository kamar dan skema Zod | 6.1 sampai 6.23, 7.7, 7.10 | Semua penulisan kamar lewat `createRoom`, `updateRoom`, `setRoomStatus`, dan `deactivateRoom`, dengan pesan per kolom yang sudah ada. Form memakai skema yang sama. |
| Bentuk pengelola `listAdminRooms` dan `getAdminRoom` | 7.7 (sumber yang sama) | Daftar dan halaman ubah membaca dari pembacaan yang sama dengan katalog dan dashboard. |
| `adminAction()` dan test penjaganya | 9.1 sampai 9.19 | Setiap aksi baru dibuat dengan `adminAction()` dan otomatis ikut test 9.10 dan 9.12. |
| Pemeriksaan sesi halaman panel | 8.5, 8.8, 8.9, 8.19 | Setiap halaman spec ini memakai `AdminGate` yang sudah ada. |
| Route unggah foto | 11.1 sampai 11.17, T53 | Form unggah mengirim ke route ini; aturan format, ukuran, batas 8, dan jawaban 503 "mungkin tersimpan" tidak diubah. |
| Route `/foto/...` dengan sesi pengelola | 12.2, 12.4 | Foto kamar draf dan tidak aktif tampil di panel; ID foto yang tidak tercantum tidak pernah tersaji. |
| `revalidate` | 17.1 sampai 17.3, 9.7 | Setiap aksi yang mengubah kamar atau foto memanggil fungsi yang sama. |
| ID permintaan form tambah kamar | 6.22 sampai 6.24 | Simpan ulang setelah batas waktu aman. |
| Gambar pratinjau dari foto pertama | 18.3 | Urutan foto menentukan sampul dan gambar pratinjau. |

## Istilah

| Istilah | Arti |
| --- | --- |
| Daftar kamar pengelola | Halaman `/pengelola/kamar`. |
| Form kamar | Form tambah kamar atau bagian data kamar di halaman ubah. |
| Halaman ubah | Halaman `/pengelola/kamar/{code}`. |
| Kamar publik, sesi pengelola yang sah | Seperti di `project-foundation`, bagian "Istilah". |
| Sampul | Foto pertama dalam urutan foto kamar. |

## Requirement 1 — Daftar kamar pengelola

**User story:** Sebagai pengelola, saya ingin melihat semua kamar, termasuk draf dan yang tidak aktif, di satu daftar, supaya saya tahu kamar mana yang perlu diperbarui.

Kondisi lulus dari Project Plan: baris "Pengelolaan data dan foto kamar" (bagian B) dan baris "Ketersediaan dan dashboard" (bagian F: membandingkan angka di katalog, daftar kamar, dan dashboard).

Acceptance criteria:

- **1.1** WHEN `/pengelola/kamar` diminta dengan sesi pengelola yang sah, THE halaman SHALL menampilkan semua kamar dari `listAdminRooms`, termasuk draf dan tidak aktif, terurut menurut kode.
- **1.2** THE setiap baris daftar SHALL menampilkan kode, tipe, nama bila ada, harga per bulan atau keterangan "Harga belum diisi", status beserta waktu pembaruan status, status verifikasi (draf atau terverifikasi), keaktifan, dan foto sampul bila ada.
- **1.3** WHILE `dataSource` atau `statusSource` sebuah kamar bernilai `simulated`, THE baris kamar itu SHALL menampilkan label simulasi yang sama dengan halaman publik.
- **1.4** THE baris kamar berstatus belum terkonfirmasi SHALL tidak berlabel atau berwarna seperti kamar tersedia.
- **1.5** WHEN belum ada kamar, THE halaman SHALL menampilkan keterangan bahwa belum ada kamar dan tautan ke `/pengelola/kamar/baru`.
- **1.6** IF Firestore tidak terjangkau, THEN THE halaman SHALL menampilkan pesan gagal dengan ajakan mencoba lagi, dan SHALL tidak menampilkan keterangan "belum ada kamar" (`project-foundation` 7.8).
- **1.7** WHILE data dibaca, THE halaman SHALL menampilkan status memuat.
- **1.8** THE setiap baris SHALL menautkan ke halaman ubah kamar itu, dan halaman SHALL menautkan ke `/pengelola/kamar/baru`.
- **1.9** THE halaman panel SHALL menyediakan tautan ke daftar kamar pengelola. **[turunan]**

## Requirement 2 — Tambah kamar

**User story:** Sebagai pengelola, saya ingin menambah kamar dari HP dan langsung diberi tahu bila isian saya salah, supaya data kamar baru lengkap sebelum tampil di katalog.

Kondisi lulus dari Project Plan: baris "Pengelolaan data dan foto kamar" (bagian B: menolak data kosong, harga negatif, dan identitas kamar duplikat; tipe kamar boleh sama) dan baris "Pengelolaan data dan foto" (bagian F: data yang valid tersimpan dan tetap ada setelah halaman dimuat ulang; kesalahan input dijelaskan).

Acceptance criteria:

- **2.1** WHEN `/pengelola/kamar/baru` dibuka, THE form SHALL membuat satu ID permintaan berupa UUID versi 4 dan mengirimnya setiap kali form itu disimpan (`project-foundation` 6.24).
- **2.2** THE form SHALL berisi kolom kode, nama (opsional), tipe, harga per bulan (boleh kosong selama draf), fasilitas, letak rumah (depan atau belakang), AC, sumber data, dan sumber status, dan SHALL tidak berisi kolom data penghuni.
- **2.3** THE kolom harga, AC, sumber data, dan sumber status SHALL mulai kosong atau belum dipilih, tanpa nilai bawaan (`project-foundation` 6.12). THE form SHALL tidak memakai Rp600 ribu sebagai nilai awal, contoh, atau placeholder (`project-foundation` 6.20; `CLAUDE.md` bagian 8).
- **2.4** THE form SHALL memeriksa isian di browser dengan skema Zod yang sama dengan repository (`project-foundation` 6.19), dan SHALL menampilkan pesan per kolom dari skema itu sebelum mengirim.
- **2.5** IF server mengembalikan `VALIDATION_ERROR`, THEN THE form SHALL menampilkan setiap pesan di kolomnya dan SHALL mempertahankan semua isian (`project-foundation` 6.8, 9.6).
- **2.6** IF kode kamar sudah dipakai, THEN THE form SHALL menampilkan pesan yang menyebut kode itu, mempertahankan isian, dan SHALL tidak mengubah kamar yang sudah ada (`project-foundation` 6.4).
- **2.7** WHEN dua kamar disimpan dengan tipe yang sama dan kode yang berbeda, THE form SHALL menyimpan keduanya (`project-foundation` 6.6).
- **2.8** WHEN simpan berhasil, THE kamar SHALL tersimpan sebagai draf berstatus belum terkonfirmasi (`project-foundation` 6.1), THE form SHALL menampilkan pesan berhasil, dan THE browser SHALL pindah ke halaman ubah kamar itu. Perpindahan dilakukan di browser, karena aksi yang mengubah data tidak boleh mengalihkan (`project-foundation` 9.11). **[turunan]**
- **2.9** IF server mengembalikan `SERVICE_UNAVAILABLE`, THEN THE form SHALL menampilkan pesan untuk mencoba lagi dan mempertahankan isian serta ID permintaannya, sehingga simpan ulang aman (`project-foundation` 6.22).
- **2.10** WHILE simpan sedang diproses, THE tombol simpan SHALL menampilkan status memuat dan SHALL tidak mengirim permintaan kedua.
- **2.11** WHEN halaman daftar atau halaman ubah dimuat ulang setelah simpan berhasil, THE kamar baru SHALL tetap ada dengan isian yang sama.

## Requirement 3 — Ubah data kamar

**User story:** Sebagai pengelola, saya ingin memperbaiki harga, fasilitas, atau tipe kamar, dan melihat perubahan itu di katalog, tanpa bisa mengubah kode kamar secara tidak sengaja.

Kondisi lulus dari Project Plan: baris "Pengelolaan data dan foto kamar" (bagian B: perubahan langsung tercermin pada katalog setelah dimuat ulang) dan baris "Pengelolaan data dan foto" (bagian F).

Acceptance criteria:

- **3.1** WHEN halaman ubah dibuka untuk kode yang ada, THE halaman SHALL menampilkan semua data kamar dari `getAdminRoom`, dengan kode sebagai teks, bukan kolom isian (`project-foundation` 6.15).
- **3.2** IF halaman ubah dibuka untuk kode yang tidak ada, THEN THE `kost-web` SHALL menampilkan halaman tidak ditemukan dengan tautan ke daftar kamar pengelola.
- **3.3** WHEN form kamar di halaman ubah disimpan, THE aksi SHALL hanya mengirim kolom yang berubah, dan IF tidak ada kolom yang berubah, THEN THE form SHALL menampilkan pesan dari skema dan tidak mengirim apa pun. **[turunan]**
- **3.4** IF simpan gagal dengan `VALIDATION_ERROR`, `NOT_FOUND`, atau `SERVICE_UNAVAILABLE`, THEN THE form SHALL menampilkan pesannya dan mempertahankan isian.
- **3.5** WHEN simpan berhasil, THE katalog dan halaman kamar publik SHALL menampilkan data baru setelah dimuat ulang (`project-foundation` 17.1, 17.2).
- **3.6** **[asumsi]** Bila dua perangkat mengubah kamar yang sama hampir bersamaan, simpan yang terakhir yang berlaku. Spec ini tidak memeriksa perubahan bersamaan. (Pertanyaan 8)

## Requirement 4 — Status kamar

**User story:** Sebagai pengelola, saya ingin menandai kamar tersedia, terisi, atau belum terkonfirmasi dengan cepat, supaya calon penghuni tidak menanyakan kamar yang sudah terisi.

Kondisi lulus dari Project Plan: baris "Pembaruan ketersediaan kamar" (bagian B: perubahan status tersimpan konsisten; setiap perubahan punya timestamp; data yang belum dikonfirmasi tidak ditampilkan sebagai tersedia) dan baris "Ketersediaan dan dashboard" (bagian F).

Acceptance criteria:

- **4.1** THE halaman ubah SHALL menampilkan tiga pilihan status dengan label Tersedia, Terisi, dan Belum terkonfirmasi, dan status yang berlaku saat ini.
- **4.2** WHEN pengelola memilih status dan menyimpan, THE aksi SHALL memanggil `setRoomStatus`, dan THE halaman SHALL menampilkan status baru beserta waktu pembaruannya (`project-foundation` 6.13).
- **4.3** WHEN pengelola menyimpan status yang sama dengan status yang berlaku, THE aksi SHALL berhasil dan waktu pembaruan status SHALL diperbarui, sebagai tanda status sudah dipastikan ulang (T34).
- **4.4** THE halaman ubah SHALL menampilkan sumber status (pengelola, wawancara, atau simulasi), dan THE sumber status SHALL bisa diubah lewat form kamar.
- **4.5** THE status belum terkonfirmasi SHALL tidak pernah diberi label, warna, atau ikon yang sama dengan tersedia, di halaman mana pun di spec ini.
- **4.6** IF simpan status gagal, THEN THE halaman SHALL menampilkan pesannya dan status yang ditampilkan SHALL tetap status yang tersimpan.

## Requirement 5 — Draf dan verifikasi

**User story:** Sebagai pengelola, saya ingin kamar baru tetap tersembunyi sampai saya menyetujuinya, supaya data yang belum benar tidak tampil di katalog.

Kondisi lulus dari Project Plan: baris risiko "Detail kamar, foto, atau izin belum lengkap" (bagian E: data yang belum disetujui tidak ditampilkan ke publik) dan baris "Katalog dan detail kamar" (bagian F: semua kamar aktif yang sudah disetujui muncul).

Acceptance criteria:

- **5.1** THE halaman ubah SHALL menampilkan status verifikasi dan SHALL menyediakan aksi untuk menandai kamar terverifikasi dan aksi untuk mengembalikannya menjadi draf.
- **5.2** IF kamar ditandai terverifikasi tanpa harga per bulan, THEN THE aksi SHALL menolak dengan pesan untuk mengisi harga, dan kamar SHALL tetap draf (`project-foundation` 6.10).
- **5.3** WHEN kamar aktif ditandai terverifikasi, THE kamar SHALL tampil di katalog publik setelah dimuat ulang.
- **5.4** WHEN kamar terverifikasi dikembalikan menjadi draf, THE kamar SHALL hilang dari katalog, dan `/kamar/{code}` SHALL menjawab halaman tidak ditemukan (`project-foundation` 17.3).
- **5.5** THE halaman ubah SHALL menjelaskan bahwa kamar draf tidak tampil di katalog. **[turunan]**
- **5.6** WHILE kamar berlabel simulasi, THE halaman ubah SHALL menampilkan label simulasi di dekat tombol verifikasi, supaya pengelola tahu kamar itu akan tampil sebagai data simulasi (`CLAUDE.md` bagian 8). **[turunan]**

## Requirement 6 — Nonaktifkan dan aktifkan kembali

**User story:** Sebagai pengelola, saya ingin menyembunyikan kamar yang tidak disewakan lagi tanpa kehilangan datanya, dan menampilkannya lagi bila kamar itu dibuka kembali.

Kondisi lulus dari Project Plan: baris "Katalog dan detail kamar" (bagian B: seluruh kamar aktif dapat ditampilkan) dan baris "Dashboard ringkasan kamar" (bagian B: jumlah total sama dengan jumlah kamar aktif).

Acceptance criteria:

- **6.1** THE halaman ubah kamar aktif SHALL menyediakan aksi "Nonaktifkan", yang meminta konfirmasi lebih dulu. **[turunan]**
- **6.2** WHEN kamar dinonaktifkan, THE aksi SHALL memanggil `deactivateRoom`, dokumen kamar SHALL tetap ada, dan kamar SHALL hilang dari katalog (`project-foundation` 6.16, 17.3).
- **6.3** WHEN kamar yang sudah tidak aktif dinonaktifkan lagi, THE aksi SHALL berhasil tanpa mengubah apa pun selain waktu pembaruan (T35).
- **6.4** THE halaman ubah kamar tidak aktif SHALL menyediakan aksi "Aktifkan kembali". WHEN aksi itu dijalankan, THE repository SHALL mengisi `isActive` dengan `true` dan memperbarui `updatedAt`, dan SHALL tidak mengubah status hunian, waktu pembaruan status, data kamar, atau foto. Operasi ini baru; T35 menyerahkannya ke spec ini.
- **6.5** WHEN kamar yang sudah aktif diaktifkan kembali, THE aksi SHALL berhasil, sehingga aksi itu aman diulang setelah batas waktu. **[turunan]**
- **6.6** **[asumsi]** WHEN kamar diaktifkan kembali, THE status verifikasinya SHALL dipertahankan: kamar yang terverifikasi langsung tampil lagi di katalog, dan kamar draf tetap tersembunyi. (Pertanyaan 1)
- **6.7** IF permintaan merujuk kode yang tidak ada, THEN THE aksi SHALL menjawab `NOT_FOUND` dan tidak membuat dokumen (`project-foundation` 6.17).
- **6.8** THE spec ini SHALL tidak menyediakan aksi yang menghapus kamar atau mengubah kodenya (`project-foundation` 6.15).

## Requirement 7 — Unggah foto

**User story:** Sebagai pengelola, saya ingin mengunggah foto kamar langsung dari kamera HP, dan langsung tahu bila fotonya ditolak atau mungkin sudah tersimpan, supaya saya tidak mengunggah dua kali.

Kondisi lulus dari Project Plan: baris "Pengelolaan data dan foto kamar" (bagian B: format foto tidak valid ditolak), baris "Pengelolaan data dan foto" (bagian F: foto dengan format atau ukuran yang tidak sesuai ditolak; sistem menjelaskan apa yang harus diperbaiki), dan baris risiko hosting (bagian E: batas ukuran unggahan).

Acceptance criteria:

- **7.1** THE halaman ubah SHALL menyediakan form unggah satu foto per kiriman, dengan kolom teks alternatif opsional paling panjang 150 karakter, yang mengirim ke `POST /api/admin/rooms/{code}/photos` (`project-foundation` 11.1, 11.7).
- **7.2** WHEN pengelola memilih foto, THE form unggah SHALL memperkecilnya di browser sampai sisi terpanjang paling besar 1600 px dan mengodekannya ulang sebagai JPEG sebelum mengirim (`project-foundation` 11.18, T3).
- **7.3** IF browser tidak bisa membaca berkas yang dipilih, misalnya format yang tidak didukung browser itu, THEN THE form unggah SHALL menampilkan pesan yang menyebut format yang diterima dan SHALL tidak mengirim apa pun (`project-foundation` 11.19). Perilaku browser HP terhadap foto HEIC **[belum terverifikasi]**. (Pertanyaan 3)
- **7.4** THE form unggah SHALL menampilkan status memuat, berhasil, dan gagal, dan pada status gagal SHALL menampilkan `message` dari server untuk setiap jawaban error route unggah, termasuk 413, 415, 409, 422, 404, 403, 401, dan 502 (`project-foundation` 11.20).
- **7.5** IF route unggah menjawab 503 `SERVICE_UNAVAILABLE`, THEN THE form unggah SHALL menampilkan `message` dari server, yang menyatakan foto mungkin sudah tersimpan, dan SHALL menyediakan tombol untuk memuat ulang daftar foto sebelum mengunggah lagi (`project-foundation` 11.14, T53).
- **7.6** WHEN unggahan berhasil, THE daftar foto di halaman ubah SHALL menampilkan foto baru tanpa memuat ulang seluruh halaman. **[turunan]**
- **7.7** THE halaman ubah SHALL menampilkan jumlah foto dari batas 8, dan WHILE kamar sudah punya 8 foto, THE form unggah SHALL nonaktif dengan keterangan batasnya (`project-foundation` 11.5).
- **7.8** THE form unggah SHALL tidak menyimpan foto di disk browser selain berkas yang dipilih pengelola, dan SHALL tidak mengirim berkas asli bila pengecilan berhasil. **[turunan]**

## Requirement 8 — Hapus, urutkan, dan beri teks alternatif foto

**User story:** Sebagai pengelola, saya ingin memilih foto mana yang tampil pertama, memperbaiki keterangannya, dan menghapus foto yang salah, supaya katalog dan pratinjau tautan memakai foto terbaik.

Kondisi lulus dari Project Plan: baris "Pengelolaan data dan foto kamar" (bagian B: pengelola berhasil mengubah dan menyimpan data kamar; perubahan langsung tercermin di katalog). Menurut `docs/api-contract.md` bagian 3.1 dan T3, hapus foto, urutan foto, dan teks alternatif lewat Server Action.

Acceptance criteria:

- **8.1** WHEN pengelola menghapus sebuah foto dan mengonfirmasinya, THE aksi hapus foto SHALL menghapus entri foto itu dari dokumen kamar dalam satu transaksi, lalu menghapus ketiga objek turunannya dari bucket. **[turunan]**
- **8.2** IF penghapusan objek gagal setelah entri terhapus, THEN THE aksi SHALL tetap menjawab berhasil dan mencatat kegagalan itu di log tanpa data pribadi. Objek yang tersisa tidak pernah tersaji, karena `/foto/...` hanya melayani ID yang tercantum di dokumen kamar (`project-foundation` 12.4). **[turunan]**
- **8.3** IF ID foto tidak tercantum di kamar itu, THEN THE aksi hapus foto SHALL menjawab berhasil tanpa mengubah apa pun, sehingga aksi itu aman diulang. **[turunan]**
- **8.4** WHEN pengelola mengubah urutan foto, THE aksi urut foto SHALL menerima daftar ID foto dalam urutan baru, dan SHALL menyimpannya hanya bila daftar itu berisi tepat ID foto yang ada di kamar itu. IF daftar itu berbeda, THEN THE aksi SHALL menolak dengan `VALIDATION_ERROR` dan pesan untuk memuat ulang daftar foto. **[turunan]**
- **8.5** THE halaman ubah SHALL mengurutkan foto dengan tombol naik dan turun yang bisa ditekan di layar 360 px, bukan hanya dengan seret. **[turunan]**
- **8.6** WHEN urutan berubah atau foto pertama dihapus, THE foto pertama yang baru SHALL menjadi sampul di katalog dan gambar pratinjau halaman kamar (`project-foundation` 18.3). THE halaman ubah SHALL menyebut bahwa foto pertama dipakai untuk pratinjau tautan. **[turunan]**
- **8.7** WHEN pengelola mengubah teks alternatif sebuah foto, THE aksi SHALL menyimpannya dengan batas 150 karakter yang sama dengan route unggah, dan teks kosong SHALL disimpan sebagai tanpa teks alternatif (`project-foundation` 11.7).
- **8.8** WHEN aksi hapus, urut, atau teks alternatif berhasil, THE aksi SHALL memanggil fungsi `revalidate` yang sama dengan aksi panel lain (`project-foundation` 9.7, 17.1).
- **8.9** IF Firestore atau Cloud Storage tidak terjangkau, THEN THE aksi SHALL menjawab `SERVICE_UNAVAILABLE` atau `UPSTREAM_ERROR` dengan pesan untuk mencoba lagi, dan THE halaman SHALL tetap menampilkan foto sesuai data yang tersimpan.

## Requirement 9 — Akses dan aturan data

**User story:** Sebagai pemilik proyek, saya ingin setiap halaman dan aksi pengelolaan kamar dijaga pemeriksaan yang sama, dan tidak ada data penghuni yang tersimpan.

Kondisi lulus dari Project Plan: baris "Login dan logout pengelola" (bagian B: pengunjung tidak dapat mengakses endpoint pengelolaan tanpa autentikasi) dan baris risiko hosting (bagian E: data yang diakses tanpa izin).

Acceptance criteria:

- **9.1** THE setiap halaman spec ini SHALL memeriksa sesi lewat `AdminGate`, dikirim dengan `Cache-Control: no-store`, dan berperilaku seperti `project-foundation` 8.5, 8.9, dan 8.19.
- **9.2** THE setiap aksi baru spec ini SHALL dibuat dengan `adminAction()` di berkas `actions.ts` di bawah `web/app/pengelola/(panel)/`, sehingga test penjaga `project-foundation` 9.10 dan 9.12 memanggilnya tanpa sesi dan menegaskan penolakannya tanpa perubahan pada test itu.
- **9.3** THE aksi yang mengubah data SHALL tidak mengalihkan halaman dari `handler` (`project-foundation` 9.11).
- **9.4** THE form dan aksi spec ini SHALL tidak menerima, menyimpan, atau menampilkan nama penghuni, kontak, data pembayaran, atau catatan keluhan (`CLAUDE.md` bagian 6 dan 8).
- **9.5** THE foto yang diunggah SHALL hanya foto yang diizinkan pengelola (`CLAUDE.md` bagian 8). **[asumsi]** Pengelola yang mengunggah sendiri dianggap memberi izin. (Pertanyaan 5)

## Requirement 10 — Tampilan dan alur utama

**User story:** Sebagai pengelola yang memperbarui kamar lewat HP, saya ingin semua layar terbaca di layar kecil dan selalu memberi tahu apa yang sedang terjadi.

Kondisi lulus dari Project Plan: baris "Aplikasi web online" (bagian B: seluruh alur utama melalui browser HP; status loading, berhasil, dan gagal jelas) dan baris "Serving model dan aplikasi online" (bagian F).

Acceptance criteria:

- **10.1** THE setiap halaman dan form spec ini SHALL bisa dipakai pada lebar 360 px tanpa gulir mendatar dan diuji dengan Playwright pada lebar itu (`CLAUDE.md` bagian 7).
- **10.2** THE setiap halaman dan form spec ini SHALL menampilkan status memuat, berhasil, dan gagal.
- **10.3** WHILE `kost-ml` atau Gemini mati, THE halaman spec ini SHALL tetap berfungsi dan tidak memanggil `kost-ml` (`project-foundation` 14.9, 14.10).
- **10.4** THE test Playwright alur utama SHALL berjalan pada lebar 360 px dari masuk, menyimpan kamar, sampai katalog publik menampilkan perubahannya (`project-foundation` 21.8). Bagian spec ini adalah tambah kamar, ubah status, verifikasi, dan unggah foto. **[turunan]** (Pertanyaan 9)
- **10.5** THE test e2e spec ini SHALL memakai data kamar buatan atau simulasi berlabel, bukan data Kost Umik Susi yang belum disetujui, dan SHALL tidak memakai Rp600 ribu sebagai harga.

## Kriteria [layar] `project-foundation` yang dipenuhi spec ini

| Kriteria `project-foundation` | Kriteria di sini |
| --- | --- |
| 6.24 | 2.1 |
| 11.18 | 7.2 |
| 11.19 | 7.3 |
| 11.20 | 7.4, 7.5 |
| 21.8 (bagian tambah, ubah, verifikasi, dan foto) | 10.4 |

## Kasus gagal

| Kategori | Kriteria |
| --- | --- |
| Input salah | 2.4, 2.5, 2.6, 3.3, 3.4, 5.2, 7.3, 7.4, 8.4 |
| Akses tanpa izin | 9.1, 9.2 |
| Data kosong | 1.5 (belum ada kamar), 2.3 (tanpa nilai bawaan), 5.2 (harga kosong), 3.2 dan 6.7 (kode tidak ada) |
| Layanan luar mati | 1.6, 2.9, 3.4, 4.6, 7.5, 8.2, 8.9, 10.3 |
| Batas | 7.7 (8 foto), 7.4 (ukuran dan format) |

## Keterlacakan

| Requirement | Baris Project Plan | `project-foundation` |
| --- | --- | --- |
| 1 | B "Pengelolaan data dan foto kamar"; F "Ketersediaan dan dashboard" | 7.7, 7.8 |
| 2 | B "Pengelolaan data dan foto kamar"; F "Pengelolaan data dan foto" | 6.1 sampai 6.12, 6.19 sampai 6.24, 9.6, 9.11 |
| 3 | B "Pengelolaan data dan foto kamar"; F "Pengelolaan data dan foto" | 6.14, 6.15, 6.17, 17.1, 17.2 |
| 4 | B "Pembaruan ketersediaan kamar"; F "Ketersediaan dan dashboard" | 6.13, 7.4 |
| 5 | E risiko data belum lengkap; F "Katalog dan detail kamar" | 6.10, 17.3 |
| 6 | B "Katalog dan detail kamar"; B "Dashboard ringkasan kamar" | 6.15, 6.16, 6.17, 17.3 |
| 7 | B "Pengelolaan data dan foto kamar"; F "Pengelolaan data dan foto"; E risiko hosting | 11.1 sampai 11.20 |
| 8 | B "Pengelolaan data dan foto kamar" | 11.7, 12.4, 17.1, 18.3 |
| 9 | B "Login dan logout pengelola"; E risiko hosting | 8.5, 8.9, 8.19, 9.10 sampai 9.12 |
| 10 | B "Aplikasi web online"; F "Serving model dan aplikasi online" | 14.9, 14.10, 21.8 |

## Asumsi

- **[asumsi]** Hanya satu pengelola yang mengubah data pada satu waktu (3.6).
- **[asumsi]** Pengelola mengunggah foto dari galeri atau kamera HP lewat pemilih berkas browser.
- **[asumsi]** Fasilitas diisi sebagai daftar teks bebas sesuai skema yang ada (paling banyak 20 butir, masing-masing paling panjang 50 karakter); daftar baku belum ada. (Pertanyaan 2)

## Pertanyaan untuk pemilik repo atau UMKM

1. Pemilik repo: saat kamar diaktifkan kembali, apakah status verifikasinya dipertahankan (usul 6.6: kamar terverifikasi langsung tampil lagi), atau selalu kembali menjadi draf supaya dicek ulang?
2. UMKM, lewat Bondan: apakah ada daftar fasilitas baku (misalnya kasur, lemari, kamar mandi dalam) yang sebaiknya menjadi pilihan, atau fasilitas tetap ditulis bebas?
3. UMKM: HP apa yang dipakai pengelola untuk memotret kamar? Bila iPhone, foto HEIC mungkin tidak terbaca di sebagian browser (7.3).
4. Pemilik repo: apakah teks alternatif foto wajib diisi, atau tetap opsional seperti di route unggah?
5. Pemilik repo atau UMKM: perlukah form unggah meminta pengelola menyatakan foto itu boleh dipakai, misalnya kotak centang, atau cukup bahwa pengelola sendiri yang mengunggah (9.5)?
6. Pemilik repo: apakah batas 8 foto per kamar cukup untuk UMKM?
7. Pemilik repo: sumber data "wawancara" dipakai untuk data dari wawancara tim dengan UMKM. Apakah pengelola boleh memilihnya di form, atau pilihan itu hanya untuk tim?
8. Pemilik repo: perlukah pemeriksaan perubahan bersamaan dari dua perangkat (3.6), atau cukup simpan terakhir yang berlaku?
9. Pemilik repo: test Playwright alur utama (`project-foundation` 21.8) ditulis di spec mana? Usul: `public-catalog`.
