# Requirements — room-management

> **Status:** disetujui pemilik repo, 22 November 2026, dengan jawaban di bagian "Jawaban pemilik repo". Jawaban itu mengubah kriteria 2.2, 2.3, 3.6, 4.2, 4.4, 6.4 sampai 6.6, 7.1, 7.3, 7.7, 8.7, 9.5, dan 10.4, dan menambah kriteria 1.10, 2.12, 3.7, 4.7, 4.8, 5.7, 7.9, 7.10, serta Requirement 11. Design disetujui pada tanggal yang sama; jawaban atas design mengubah 11.1 dan menambah 11.9 (AC). Tasks ada di `tasks.md`.
>
> **Perubahan 23 November 2026, disetujui pemilik repo pada tanggal yang sama:** kriteria 1.1 diubah, dan 1.11, 1.12, 10.6, serta 10.7 ditambahkan, dari arahan tampilan pemilik repo (`docs/tampilan.md`).
>
> **Perubahan 24 November 2026, ditetapkan pemilik repo setelah meninjau tangkapan layar:** kriteria 1.2, 1.3, dan 1.11 diubah, dan 3.8 serta 7.11 ditambahkan (task 17). Pada hari yang sama, sebagai lanjutan task 17, kriteria 1.2 diubah lagi: baris tanpa label "Terverifikasi", hanya draf yang diberi label "Draf". Lalu, bersama `public-catalog` task 9a, label simulasi di baris menjadi "Simulasi" (1.3, 1.10).
>
> **Perubahan 8 Desember 2026, keputusan pemilik repo:** Kost Umik Susi hanya punya 20 kamar, yaitu yang tampil di katalog publik. Kriteria 1.1 diubah, dan Requirement 12 (panel bawaan hanya kamar katalog) serta Requirement 13 (skrip sekali jalan yang menghapus kamar non-katalog di produksi, dengan cadangan) ditambahkan. Requirement 12 juga mengubah kriteria 1.2, 1.4, 1.5, dan 1.7 spec `room-dashboard`. Jawaban pemilik repo atas pertanyaan perencanaan pada hari yang sama: total dashboard menjadi jumlah kamar katalog; kartu "Data kamar yang perlu dilengkapi" tetap memuat kamar draf dengan label "draf"; pengingat tanggal tersedia hanya kamar katalog; CSV riwayat status melewati baris kamar yang sudah dihapus dan menyebut jumlahnya.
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
> - **(Jawaban n)**: kriteria ini mengikuti jawaban pemilik repo nomor n di akhir berkas; **(Jawaban lanjutan)** menunjuk jawaban atas pertanyaan sesudahnya, di bagian yang sama.
> - "`project-foundation` n.m" menunjuk kriteria spec 1. Perilaku itu sudah ada dan diuji di sana; spec ini memakainya, tidak menulisnya ulang.
>
> **Hasil uji:** semua 17 task selesai (24 November 2026); bukti per kriteria ada di `docs/testing/room-management.md` (bagian "Task 15" sampai "Task 17"). `public-catalog` sudah selesai (24 November 2026), sehingga bagian katalog `/` dan alur utama 10.4 (`project-foundation` 21.8) sudah lulus di `web/e2e/main-flow.spec.ts`; R3.4, R3.5, R6.2, R8.6 lulus sebagian; 11.7 **[nyata]** menunggu `gcp-deployment`.

## Cakupan

Termasuk:

- Halaman `/pengelola/kamar` (daftar semua kamar), `/pengelola/kamar/baru` (tambah kamar), dan `/pengelola/kamar/{code}` (ubah data, status, verifikasi, keaktifan, dan foto), sesuai peta halaman di `design.md` spec `project-foundation`.
- Aksi panel baru untuk menyimpan kamar, mengubah status, memverifikasi, menonaktifkan, mengaktifkan kembali, menghapus foto, mengurutkan foto, dan mengubah teks alternatif foto.
- Form unggah foto yang memakai route unggah yang sudah ada.
- Operasi repository baru yang dibutuhkan aksi itu: mengaktifkan kembali kamar (T35), menghapus entri foto, mengurutkan foto, dan mengubah teks alternatif.
- Fasilitas baku: perubahan bentuk dokumen kamar dan skrip migrasi data lama (Requirement 11).

Tidak termasuk:

- Menghapus kamar dan mengubah kode kamar (`project-foundation` 6.15). Pengecualian satu-satunya: skrip sekali jalan Requirement 13, atas persetujuan eksplisit pemilik repo (8 Desember 2026). Panel tetap tidak punya aksi hapus kamar (6.8).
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

- **1.1** WHEN `/pengelola/kamar` diminta dengan sesi pengelola yang sah, THE halaman SHALL menampilkan semua kamar dari `listAdminRooms`, termasuk draf dan tidak aktif: kamar aktif terurut menurut kode, lalu kamar tidak aktif di bagian terpisah "Tidak aktif", juga terurut menurut kode. Bagian terpisah itu dari arahan tampilan, 23 November 2026 (`docs/tampilan.md`). Diubah pemilik repo, 8 Desember 2026: secara bawaan hanya kamar katalog yang terlihat; draf aktif dan bagian "Tidak aktif" berada di balik tombol "Tampilkan kamar nonaktif (N)" (12.1 sampai 12.3).
- **1.2** THE setiap baris daftar SHALL menampilkan kode, tipe, nama bila ada, harga per bulan atau keterangan "Harga belum diisi", status beserta waktu pembaruan status, label "Draf" bila kamar itu draf, dan foto sampul bila ada. Kamar terverifikasi tidak diberi label verifikasi di baris, karena itu keadaan biasa; status verifikasi lengkap tetap di halaman ubah (5.1). Label "Terverifikasi" dibuang pemilik repo, 24 November 2026 (lanjutan task 17). Keaktifan ditunjukkan oleh bagian tempat baris itu berada, daftar aktif atau bagian "Tidak aktif" (1.1), tanpa label keaktifan di baris. Waktu pembaruan status di baris ditulis pendek dalam WIB, misalnya "Diperbarui 23 Nov, 21.30"; waktu lengkap tetap di halaman ubah (4.2). Diubah pemilik repo, 24 November 2026.
- **1.3** WHILE `dataSource` atau `statusSource` sebuah kamar bernilai `simulated`, THE baris kamar itu di daftar SHALL menampilkan label kecil "Simulasi", dan THE halaman ubah kamar itu SHALL menampilkan label simulasi yang sama dengan halaman publik. Diubah pemilik repo, 24 November 2026: kotak penjelasan hanya di halaman ubah. Pada hari yang sama label baris dipendekkan dari "Data simulasi" menjadi "Simulasi", sama dengan kartu katalog, supaya tidak turun ke baris kedua di 360 px (`public-catalog` task 9a).
- **1.4** THE baris kamar berstatus belum terkonfirmasi SHALL tidak berlabel atau berwarna seperti kamar tersedia.
- **1.5** WHEN belum ada kamar, THE halaman SHALL menampilkan keterangan bahwa belum ada kamar dan tautan ke `/pengelola/kamar/baru`.
- **1.6** IF Firestore tidak terjangkau, THEN THE halaman SHALL menampilkan pesan gagal dengan ajakan mencoba lagi, dan SHALL tidak menampilkan keterangan "belum ada kamar" (`project-foundation` 7.8).
- **1.7** WHILE data dibaca, THE halaman SHALL menampilkan status memuat.
- **1.8** THE setiap baris SHALL menautkan ke halaman ubah kamar itu, dan halaman SHALL menautkan ke `/pengelola/kamar/baru`.
- **1.9** THE halaman panel SHALL menyediakan tautan ke daftar kamar pengelola. **[turunan]**
- **1.10** WHILE `dataSource` sebuah kamar bernilai `simulated`, THE baris kamar itu SHALL menampilkan label simulasi yang jelas sebagai teks, tidak hanya warna. **[turunan]** (Jawaban lanjutan 2) Teks labelnya "Simulasi" (1.3; pemilik repo, 24 November 2026); form ubah tetap memakai "Data simulasi" (5.7).
- **1.11** THE halaman SHALL menampilkan tiga kotak jumlah, "Tersedia", "Belum terkonfirmasi", dan "Terisi", yang hanya menghitung kamar yang tampil di katalog (aktif dan terverifikasi), dari pembacaan `listAdminRooms` yang sama dengan daftar, sehingga jumlah di ketiga kotak sama dengan jumlah kamar per status di katalog. Status di luar daftar dihitung belum terkonfirmasi. Kamar tidak aktif tidak dihitung. Jumlah draf aktif SHALL ditulis terpisah di bawah kotak, misalnya "2 draf belum tampil di katalog."; bila tidak ada draf, "Tidak ada draf." **[turunan]**. Label mengikuti label status yang berlaku, dan yang dihitung ditetapkan pemilik repo (23 November 2026). Kotak ini bukan dashboard spec `room-dashboard`, yang tetap menghitung draf (`docs/keputusan.md`, ringkasan dashboard nomor 6). Di antara judul dan daftar SHALL hanya ada dua keterangan: kalimat di atas kotak dan baris jumlah draf. Setiap kotak berlatar warna statusnya (warna di design K16). Diubah pemilik repo, 24 November 2026.
- **1.12** WHILE sebuah kamar aktif masih draf (belum terverifikasi), THE baris kamar itu SHALL bergaris putus-putus dan menampilkan teks "Belum tampil di katalog", sehingga draf tidak hanya ditandai garis. Dari arahan tampilan (`docs/tampilan.md`).

## Requirement 2 — Tambah kamar

**User story:** Sebagai pengelola, saya ingin menambah kamar dari HP dan langsung diberi tahu bila isian saya salah, supaya data kamar baru lengkap sebelum tampil di katalog.

Kondisi lulus dari Project Plan: baris "Pengelolaan data dan foto kamar" (bagian B: menolak data kosong, harga negatif, dan identitas kamar duplikat; tipe kamar boleh sama) dan baris "Pengelolaan data dan foto" (bagian F: data yang valid tersimpan dan tetap ada setelah halaman dimuat ulang; kesalahan input dijelaskan).

Acceptance criteria:

- **2.1** WHEN `/pengelola/kamar/baru` dibuka, THE form SHALL membuat satu ID permintaan berupa UUID versi 4 dan mengirimnya setiap kali form itu disimpan (`project-foundation` 6.24).
- **2.2** THE form SHALL berisi kolom kode, nama (opsional), tipe, harga per bulan (boleh kosong selama draf), fasilitas baku dan fasilitas lainnya (Requirement 11), letak rumah (depan atau belakang), dan AC, dan SHALL tidak berisi kolom data penghuni. THE form SHALL tidak berisi kolom pilihan sumber data atau sumber status (Jawaban 7).
- **2.3** THE kolom harga dan AC SHALL mulai kosong atau belum dipilih, tanpa nilai bawaan (`project-foundation` 6.12). THE form SHALL tidak memakai Rp600 ribu sebagai nilai awal, contoh, atau placeholder (`project-foundation` 6.20; `CLAUDE.md` bagian 8).
- **2.4** THE form SHALL memeriksa isian di browser dengan skema Zod yang sama dengan repository (`project-foundation` 6.19), dan SHALL menampilkan pesan per kolom dari skema itu sebelum mengirim.
- **2.5** IF server mengembalikan `VALIDATION_ERROR`, THEN THE form SHALL menampilkan setiap pesan di kolomnya dan SHALL mempertahankan semua isian (`project-foundation` 6.8, 9.6).
- **2.6** IF kode kamar sudah dipakai, THEN THE form SHALL menampilkan pesan yang menyebut kode itu, mempertahankan isian, dan SHALL tidak mengubah kamar yang sudah ada (`project-foundation` 6.4).
- **2.7** WHEN dua kamar disimpan dengan tipe yang sama dan kode yang berbeda, THE form SHALL menyimpan keduanya (`project-foundation` 6.6).
- **2.8** WHEN simpan berhasil, THE kamar SHALL tersimpan sebagai draf berstatus belum terkonfirmasi (`project-foundation` 6.1), THE form SHALL menampilkan pesan berhasil, dan THE browser SHALL pindah ke halaman ubah kamar itu. Perpindahan dilakukan di browser, karena aksi yang mengubah data tidak boleh mengalihkan (`project-foundation` 9.11). **[turunan]**
- **2.9** IF server mengembalikan `SERVICE_UNAVAILABLE`, THEN THE form SHALL menampilkan pesan untuk mencoba lagi dan mempertahankan isian serta ID permintaannya, sehingga simpan ulang aman (`project-foundation` 6.22).
- **2.10** WHILE simpan sedang diproses, THE tombol simpan SHALL menampilkan status memuat dan SHALL tidak mengirim permintaan kedua.
- **2.11** WHEN halaman daftar atau halaman ubah dimuat ulang setelah simpan berhasil, THE kamar baru SHALL tetap ada dengan isian yang sama.
- **2.12** WHEN form tambah disimpan, THE form SHALL mengirim `manager` sebagai sumber data dan sumber status, dan SHALL menuliskan di layar bahwa sumber data dan sumber status kamar baru adalah pengelola. Sumber `interview` hanya diisi lewat skrip tim, tidak lewat form (Jawaban 7). Nilai itu dikirim form secara tertulis, bukan nilai bawaan skema, sehingga `project-foundation` 6.12 tetap berlaku.

## Requirement 3 — Ubah data kamar

**User story:** Sebagai pengelola, saya ingin memperbaiki harga, fasilitas, atau tipe kamar, dan melihat perubahan itu di katalog, tanpa bisa mengubah kode kamar secara tidak sengaja.

Kondisi lulus dari Project Plan: baris "Pengelolaan data dan foto kamar" (bagian B: perubahan langsung tercermin pada katalog setelah dimuat ulang) dan baris "Pengelolaan data dan foto" (bagian F).

Acceptance criteria:

- **3.1** WHEN halaman ubah dibuka untuk kode yang ada, THE halaman SHALL menampilkan semua data kamar dari `getAdminRoom`, dengan kode sebagai teks, bukan kolom isian (`project-foundation` 6.15).
- **3.2** IF halaman ubah dibuka untuk kode yang tidak ada, THEN THE `kost-web` SHALL menampilkan halaman tidak ditemukan dengan tautan ke daftar kamar pengelola.
- **3.3** WHEN form kamar di halaman ubah disimpan, THE aksi SHALL hanya mengirim kolom yang berubah, dan IF tidak ada kolom yang berubah, THEN THE form SHALL menampilkan pesan dari skema dan tidak mengirim apa pun. **[turunan]**
- **3.4** IF simpan gagal dengan `VALIDATION_ERROR`, `NOT_FOUND`, atau `SERVICE_UNAVAILABLE`, THEN THE form SHALL menampilkan pesannya dan mempertahankan isian.
- **3.5** WHEN simpan berhasil, THE katalog dan halaman kamar publik SHALL menampilkan data baru setelah dimuat ulang (`project-foundation` 17.1, 17.2).
- **3.6** Bila dua perangkat mengubah kamar yang sama hampir bersamaan, simpan yang terakhir yang berlaku. Spec ini tidak memeriksa perubahan bersamaan; hal ini dicatat sebagai risiko di design (Jawaban 8).
- **3.7** THE form ubah SHALL menampilkan sumber data dan sumber status sebagai teks, dan SHALL tidak pernah mengubah sumber data. **[turunan]** (Jawaban lanjutan 2)
- **3.8** THE halaman ubah SHALL menampilkan bagian Status paling atas, sesudah judul dan label simulasi dan sebelum bagian Data kamar, karena status yang paling sering diubah pengelola. Ditetapkan pemilik repo, 24 November 2026.

## Requirement 4 — Status kamar

**User story:** Sebagai pengelola, saya ingin menandai kamar tersedia, terisi, atau belum terkonfirmasi dengan cepat, supaya calon penghuni tidak menanyakan kamar yang sudah terisi.

Kondisi lulus dari Project Plan: baris "Pembaruan ketersediaan kamar" (bagian B: perubahan status tersimpan konsisten; setiap perubahan punya timestamp; data yang belum dikonfirmasi tidak ditampilkan sebagai tersedia) dan baris "Ketersediaan dan dashboard" (bagian F).

Acceptance criteria:

- **4.1** THE halaman ubah SHALL menampilkan tiga pilihan status dengan label Tersedia, Terisi, dan Belum terkonfirmasi, dan status yang berlaku saat ini.
- **4.2** WHEN pengelola memilih status dan menyimpan, THE aksi SHALL memanggil `setRoomStatus`, dan THE halaman SHALL menampilkan status baru beserta waktu pembaruannya (`project-foundation` 6.13). Aturan sumber status pada 4.7 dan 4.8 berlaku dalam penulisan yang sama.
- **4.3** WHEN pengelola menyimpan status yang sama dengan status yang berlaku, THE aksi SHALL berhasil dan waktu pembaruan status SHALL diperbarui, sebagai tanda status sudah dipastikan ulang (T34).
- **4.4** THE halaman ubah SHALL menampilkan sumber status (pengelola, wawancara, atau simulasi) sebagai teks. THE form kamar SHALL tidak menyediakan kolom untuk mengubahnya (Jawaban 7).
- **4.5** THE status belum terkonfirmasi SHALL tidak pernah diberi label, warna, atau ikon yang sama dengan tersedia, di halaman mana pun di spec ini.
- **4.6** IF simpan status gagal, THEN THE halaman SHALL menampilkan pesannya dan status yang ditampilkan SHALL tetap status yang tersimpan.
- **4.7** WHILE `statusSource` sebuah kamar bukan `simulated`, WHEN statusnya diubah lewat panel, termasuk saat kamar diaktifkan kembali (6.4), THE repository SHALL mengisi `statusSource` dengan `manager` dalam penulisan yang sama, karena pengelola yang mengonfirmasinya. **[turunan]** (Jawaban lanjutan 2)
- **4.8** WHILE `dataSource` atau `statusSource` sebuah kamar bernilai `simulated`, THE panel SHALL tidak pernah mengubah `dataSource` maupun `statusSource` kamar itu, termasuk saat statusnya diubah, sehingga label simulasinya selalu tetap. Untuk mengganti kamar simulasi dengan kamar sungguhan, pengelola membuat kamar baru dengan kode lain lalu menonaktifkan kamar simulasi. **[turunan]** (Jawaban lanjutan 2)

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
- **5.7** WHILE `dataSource` kamar bernilai `simulated`, THE form ubah SHALL menampilkan label "Data simulasi" yang jelas di bagian atasnya, beserta keterangan bahwa kamar simulasi diganti dengan membuat kamar baru berkode lain. **[turunan]** (Jawaban lanjutan 2)

## Requirement 6 — Nonaktifkan dan aktifkan kembali

**User story:** Sebagai pengelola, saya ingin menyembunyikan kamar yang tidak disewakan lagi tanpa kehilangan datanya, dan menampilkannya lagi bila kamar itu dibuka kembali.

Kondisi lulus dari Project Plan: baris "Katalog dan detail kamar" (bagian B: seluruh kamar aktif dapat ditampilkan) dan baris "Dashboard ringkasan kamar" (bagian B: jumlah total sama dengan jumlah kamar aktif).

Acceptance criteria:

- **6.1** THE halaman ubah kamar aktif SHALL menyediakan aksi "Nonaktifkan", yang meminta konfirmasi lebih dulu. **[turunan]**
- **6.2** WHEN kamar dinonaktifkan, THE aksi SHALL memanggil `deactivateRoom`, dokumen kamar SHALL tetap ada, dan kamar SHALL hilang dari katalog (`project-foundation` 6.16, 17.3).
- **6.3** WHEN kamar yang sudah tidak aktif dinonaktifkan lagi, THE aksi SHALL berhasil tanpa mengubah apa pun selain waktu pembaruan (T35).
- **6.4** THE halaman ubah kamar tidak aktif SHALL menyediakan aksi "Aktifkan kembali". WHEN aksi itu dijalankan untuk kamar tidak aktif, THE repository SHALL, dalam satu penulisan, mengisi `isActive` dengan `true`, mengatur ulang `status` menjadi `unconfirmed`, dan mengisi `statusUpdatedAt` dan `updatedAt` dengan waktu server yang sama, dengan aturan sumber status 4.7 dan 4.8. THE repository SHALL tidak mengubah data kamar lain atau foto. Operasi ini baru; T35 menyerahkannya ke spec ini (Jawaban 1).
- **6.5** WHEN kamar yang sudah aktif diaktifkan kembali, THE aksi SHALL berhasil tanpa mengubah apa pun, termasuk status dan waktunya, sehingga aksi itu aman diulang setelah batas waktu dan tidak menimpa status yang sudah diatur sesudahnya. **[turunan]**
- **6.6** WHEN kamar diaktifkan kembali, THE status verifikasinya SHALL dipertahankan: kamar yang terverifikasi langsung tampil lagi di katalog dengan status belum terkonfirmasi, dan kamar draf tetap tersembunyi (Jawaban 1).
- **6.7** IF permintaan merujuk kode yang tidak ada, THEN THE aksi SHALL menjawab `NOT_FOUND` dan tidak membuat dokumen (`project-foundation` 6.17).
- **6.8** THE spec ini SHALL tidak menyediakan aksi yang menghapus kamar atau mengubah kodenya (`project-foundation` 6.15).

## Requirement 7 — Unggah foto

**User story:** Sebagai pengelola, saya ingin mengunggah foto kamar langsung dari kamera HP, dan langsung tahu bila fotonya ditolak atau mungkin sudah tersimpan, supaya saya tidak mengunggah dua kali.

Kondisi lulus dari Project Plan: baris "Pengelolaan data dan foto kamar" (bagian B: format foto tidak valid ditolak), baris "Pengelolaan data dan foto" (bagian F: foto dengan format atau ukuran yang tidak sesuai ditolak; sistem menjelaskan apa yang harus diperbaiki), dan baris risiko hosting (bagian E: batas ukuran unggahan).

Acceptance criteria:

- **7.1** THE halaman ubah SHALL menyediakan form unggah satu foto per kiriman, dengan kolom teks alternatif opsional paling panjang 150 karakter, yang mengirim ke `POST /api/admin/rooms/{code}/photos` (`project-foundation` 11.1, 11.7). Teks alternatif yang dikosongkan disimpan sebagai tanpa teks (`null`), dan kolomnya menampilkan teks bawaan "Foto kamar {kode}" sebagai placeholder (Jawaban 4).
- **7.2** WHEN pengelola memilih foto, THE form unggah SHALL memperkecilnya di browser sampai sisi terpanjang paling besar 1600 px dan mengodekannya ulang sebagai JPEG sebelum mengirim (`project-foundation` 11.18, T3).
- **7.3** THE pemilih berkas form unggah SHALL hanya menerima JPEG, PNG, dan WebP, supaya iPhone mengonversi foto HEIC sebelum diberikan ke browser. Konversi itu **[belum terverifikasi]**; diuji di iPhone nanti (Jawaban 3). IF browser tidak bisa membaca berkas yang dipilih, THEN THE form unggah SHALL menampilkan pesan yang jelas yang menyebut format yang diterima, dan SHALL tidak mengirim apa pun (`project-foundation` 11.19).
- **7.4** THE form unggah SHALL menampilkan status memuat, berhasil, dan gagal, dan pada status gagal SHALL menampilkan `message` dari server untuk setiap jawaban error route unggah, termasuk 413, 415, 409, 422, 404, 403, 401, dan 502 (`project-foundation` 11.20).
- **7.5** IF route unggah menjawab 503 `SERVICE_UNAVAILABLE`, THEN THE form unggah SHALL menampilkan `message` dari server, yang menyatakan foto mungkin sudah tersimpan, dan SHALL menyediakan tombol untuk memuat ulang daftar foto sebelum mengunggah lagi (`project-foundation` 11.14, T53).
- **7.6** WHEN unggahan berhasil, THE daftar foto di halaman ubah SHALL menampilkan foto baru tanpa memuat ulang seluruh halaman. **[turunan]**
- **7.7** THE halaman ubah SHALL menampilkan jumlah foto dari batas 8, dan WHILE kamar sudah punya 8 foto, THE form unggah SHALL nonaktif dengan keterangan batasnya (`project-foundation` 11.5). Batas 8 cukup untuk UMKM **[asumsi]** (Jawaban 6).
- **7.8** THE form unggah SHALL tidak menyimpan foto di disk browser selain berkas yang dipilih pengelola, dan SHALL tidak mengirim berkas asli bila pengecilan berhasil. **[turunan]**
- **7.9** THE form unggah SHALL menampilkan pengingat tetap bahwa foto tidak boleh menampilkan penghuni, barang pribadi, atau dokumen, tanpa kotak centang izin (Jawaban 5).
- **7.10** WHERE sebuah foto tidak punya teks alternatif, THE halaman di spec ini SHALL memakai teks bawaan "Foto kamar {kode}" dari satu fungsi bersama. Fungsi yang sama dipakai halaman publik, teks alternatif gambar pratinjau tautan, dan chatbot bila memerlukannya, sehingga hanya ada satu versi teks bawaan (Jawaban lanjutan 3).
- **7.11** THE form unggah SHALL menampilkan pemilih berkas sebagai tombol bergaya "Pilih foto", bukan input berkas bawaan browser, dan SHALL menampilkan nama berkas yang dipilih, atau keterangan belum ada berkas, dalam bahasa Indonesia. THE input berkas di baliknya SHALL tetap bisa dicapai dan dipakai dengan keyboard dan pembaca layar. Ditetapkan pemilik repo, 24 November 2026; rinciannya K20 **[turunan]**.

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
- **8.7** WHEN pengelola mengubah teks alternatif sebuah foto, THE aksi SHALL menyimpannya dengan batas 150 karakter yang sama dengan route unggah, dan teks kosong SHALL disimpan sebagai tanpa teks alternatif (`project-foundation` 11.7). Teks alternatif tetap opsional (Jawaban 4); yang tampil untuk foto tanpa teks mengikuti 7.10.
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
- **9.5** THE foto yang diunggah SHALL hanya foto yang diizinkan pengelola (`CLAUDE.md` bagian 8). Pengelola yang mengunggah sendiri dianggap memberi izin, tanpa kotak centang; form menampilkan pengingat 7.9 (Jawaban 5).

## Requirement 10 — Tampilan dan alur utama

**User story:** Sebagai pengelola yang memperbarui kamar lewat HP, saya ingin semua layar terbaca di layar kecil dan selalu memberi tahu apa yang sedang terjadi.

Kondisi lulus dari Project Plan: baris "Aplikasi web online" (bagian B: seluruh alur utama melalui browser HP; status loading, berhasil, dan gagal jelas) dan baris "Serving model dan aplikasi online" (bagian F).

Acceptance criteria:

- **10.1** THE setiap halaman dan form spec ini SHALL bisa dipakai pada lebar 360 px tanpa gulir mendatar dan diuji dengan Playwright pada lebar itu (`CLAUDE.md` bagian 7).
- **10.2** THE setiap halaman dan form spec ini SHALL menampilkan status memuat, berhasil, dan gagal.
- **10.3** WHILE `kost-ml` atau Gemini mati, THE halaman spec ini SHALL tetap berfungsi dan tidak memanggil `kost-ml` (`project-foundation` 14.9, 14.10).
- **10.4** THE test Playwright alur utama SHALL berjalan pada lebar 360 px dari masuk, menyimpan kamar, sampai katalog publik menampilkan perubahannya (`project-foundation` 21.8). Bagian spec ini adalah tambah kamar, ubah status, verifikasi, dan unggah foto; test lengkapnya ditulis di spec `public-catalog` (Jawaban 9).
- **10.5** THE test e2e spec ini SHALL memakai data kamar buatan atau simulasi berlabel, bukan data Kost Umik Susi yang belum disetujui, dan SHALL tidak memakai Rp600 ribu sebagai harga.
- **10.6** THE setiap halaman dan form spec ini SHALL memenuhi kontras teks minimal 4,5:1 dan kontras batas komponen interaktif minimal 3:1, termasuk kolom isian, kotak centang fasilitas, dan pilihan AC, seperti `public-catalog` 7.7 dan 7.8, dengan pasangan warna di `docs/tampilan.md`. Ditetapkan pemilik repo, 23 November 2026.
- **10.7** THE setiap tautan dan tombol mandiri di halaman spec ini SHALL setinggi minimal 44 px. Batas ini sudah diperiksa test panel (`MIN_TOUCH_TARGET_PX` di `web/e2e/panel-helpers.ts`); kriteria ini meresmikannya. Dari arahan tampilan (`docs/tampilan.md`).

## Requirement 11 — Fasilitas baku

**User story:** Sebagai pengelola, saya ingin memilih fasilitas dari daftar yang sama untuk setiap kamar dan tetap bisa menulis fasilitas lain, supaya fasilitas kamar tertulis seragam di katalog.

Kondisi lulus dari Project Plan: baris "Katalog dan detail kamar" (bagian B: informasi fasilitas tampil untuk setiap kamar) dan baris "Pengelolaan data dan foto" (bagian F: data yang valid tersimpan dan tetap ada setelah halaman dimuat ulang). Daftar baku ditambah isian "lainnya" ditetapkan pemilik repo, 22 November 2026 (Jawaban 2).

Acceptance criteria:

- **11.1** THE form kamar SHALL menampilkan daftar fasilitas baku sebagai kotak centang dan isian "Fasilitas lainnya" untuk fasilitas di luar daftar. Isi daftar baku **[asumsi]**; dikonfirmasi UMKM lewat Bondan. Daftar itu memuat kotak "AC", karena 4 kamar ber-AC (`CLAUDE.md` bagian 1), yang nilainya disimpan di field `hasAc` (11.9). Ditetapkan pemilik repo, 22 November 2026, dalam jawaban atas design.
- **11.2** THE kotak centang fasilitas SHALL mulai tidak tercentang pada form tambah, tanpa nilai bawaan.
- **11.3** WHEN form kamar disimpan, THE repository SHALL menyimpan fasilitas baku sebagai kunci dari daftar baku dan fasilitas lainnya sebagai daftar teks terpisah. IF ada kunci di luar daftar baku, kunci ganda, teks lainnya yang kosong, atau teks lainnya yang melewati batas, THEN THE repository SHALL menolak dengan `VALIDATION_ERROR` dan pesan per kolom. Bentuk penyimpanan dan batasnya ditetapkan di design.
- **11.4** THE halaman publik, pratinjau tautan, dan data yang dikirim ke `kost-ml` SHALL tetap menerima fasilitas sebagai daftar teks: label fasilitas baku, lalu fasilitas lainnya. Bentuk publik `facilities` dan kontrak `docs/api-contract.md` 4.4 tidak berubah.
- **11.5** THE perubahan bentuk dokumen kamar ini SHALL dicatat di design spec ini dan di `design.md` spec `project-foundation` (bagian "`rooms/{code}`"), beserta dampaknya ke dokumen yang sudah ada, termasuk CONTOH-01 di proyek sungguhan.
- **11.6** THE dokumen kamar yang sudah ada SHALL diperbarui ke bentuk baru lewat skrip migrasi di `web/scripts`, yang mencetak tujuan dan rencana perubahan per kamar, meminta konfirmasi sebelum menulis, aman dijalankan ulang, dan menolak proyek sungguhan bila `GOOGLE_APPLICATION_CREDENTIALS` terisi (`project-foundation` 10.12). Skrip diuji di emulator.
- **11.7** **[nyata]** THE skrip migrasi SHALL dijalankan ke proyek sungguhan hanya di spec `gcp-deployment`, dengan persetujuan pemilik repo (`CLAUDE.md` bagian 12). Spec ini tidak menjalankannya.
- **11.8** WHILE sebuah dokumen kamar belum dimigrasi, THE halaman publik SHALL tetap menampilkan fasilitasnya sebagai teks, tanpa error. **[turunan]**
- **11.9** THE kotak "AC" di daftar fasilitas baku SHALL menyimpan nilainya di field `hasAc` yang sudah ada, dan SHALL tidak menambah kunci AC ke `facilities`. THE halaman publik dan data yang dikirim ke `kost-ml` SHALL tidak pernah memuat AC dua kali (sekali dari `hasAc` dan sekali dari daftar fasilitas), termasuk untuk dokumen lama yang menulis "AC" di fasilitas, dan THE test SHALL membuktikannya. Ditetapkan pemilik repo, 22 November 2026, dalam jawaban atas design; cara menangani teks "AC" di data lama **[turunan]** (design K11).

## Requirement 12 — Panel bawaan hanya kamar katalog

**User story:** Sebagai pemilik kost yang membaca panel lewat pengelola, saya ingin panel hanya menampilkan 20 kamar yang benar-benar disewakan, supaya kamar draf, uji, atau nonaktif tidak membingungkan saya.

Keputusan pemilik repo, 8 Desember 2026. Kamar katalog adalah kamar aktif dan terverifikasi, sama dengan kamar publik di `project-foundation`. Kriteria ini mengubah 1.1 di spec ini dan 1.2, 1.4, 1.5, serta 1.7 di spec `room-dashboard`.

Acceptance criteria:

- **12.1** WHEN `/pengelola/kamar` diminta dengan sesi pengelola yang sah, THE daftar "Daftar kamar" SHALL secara bawaan hanya menampilkan kamar aktif dan terverifikasi, terurut menurut kode.
- **12.2** WHILE ada kamar draf yang aktif atau kamar tidak aktif, THE halaman SHALL menampilkan tombol "Tampilkan kamar nonaktif (N)", dengan N = jumlah draf aktif ditambah jumlah kamar tidak aktif. WHEN tombol itu dibuka, THE halaman SHALL menampilkan draf aktif (dengan tanda 1.12), lalu bagian "Tidak aktif" (1.1), masing-masing terurut menurut kode. Tombol itu SHALL berfungsi tanpa JavaScript dan setinggi minimal 44 px (10.7). **[turunan]**: memakai elemen `<details>`.
- **12.3** IF N = 0, THEN THE halaman SHALL tidak menampilkan tombol itu.
- **12.4** IF tidak ada kamar katalog tetapi N > 0, THEN THE halaman SHALL menampilkan keterangan "Belum ada kamar di katalog." beserta tombol 12.2. Bila tidak ada kamar sama sekali, 1.5 tetap berlaku.
- **12.5** THE dashboard `/pengelola` SHALL menampilkan jumlah total sebagai jumlah kamar katalog, dengan label "kamar di katalog", sehingga jumlah total sama dengan jumlah ketiga kotak jumlah (K16). Mengubah `room-dashboard` 1.2 dan 1.5.
- **12.6** WHILE ada kamar draf yang aktif atau kamar tidak aktif, THE dashboard SHALL menampilkan tombol yang sama, "Tampilkan kamar nonaktif (N)", berisi daftar kode kamar itu dengan keterangan "draf" atau "tidak aktif", masing-masing menaut ke halaman ubah kamarnya. IF N = 0, THEN tombol itu SHALL tidak tampil. Menggantikan baris jumlah tidak aktif `room-dashboard` 1.7.
- **12.7** THE kartu "Data kamar yang perlu dilengkapi" di dashboard SHALL memuat kamar katalog dan kamar draf yang aktif, bukan simulasi, dan SHALL memberi label "draf" pada baris kamar draf, karena kamar baru perlu dilengkapi sebelum diverifikasi. Kamar tidak aktif SHALL tidak ikut. (Jawaban pemilik repo, 8 Desember 2026.)
- **12.8** THE pengingat tanggal tersedia yang sudah lewat di dashboard SHALL hanya memuat kamar katalog. (Jawaban pemilik repo, 8 Desember 2026.)
- **12.9** THE dashboard, ringkasan bulanan `/pengelola/ringkasan`, indikator `/pengelola/indikator`, dan kartu kelengkapan SHALL hanya menghitung kamar yang dokumennya ada. WHILE `roomStatusEvents`, `whatsappClickDays`, `visitDays`, atau `maintenanceLogs` merujuk kode kamar yang dokumennya tidak ada, THE halaman itu dan halaman `/pengelola/perawatan` SHALL tetap tampil tanpa error, dan SHALL tidak menyebut kode itu sebagai kamar kosong atau menambah hari terisi dan hari tersedia darinya.
- **12.10** WHEN CSV riwayat status (`GET /pengelola/indikator/unduh?jenis=status`) dibuat, THE route SHALL melewati baris event yang kode kamarnya tidak punya dokumen kamar. IF ada baris yang dilewati, THEN THE CSV SHALL diakhiri satu baris keterangan dengan 9 kolom yang sama: `jenis` berisi `keterangan`, `ke` berisi "{n} baris riwayat dilewati karena kamarnya sudah dihapus", dan kolom lain kosong. Data `roomStatusEvents` di Firestore tidak diubah. (Jawaban pemilik repo, 8 Desember 2026; kontrak 0.23.) **[turunan]**: bentuk baris keterangan.
- **12.11** IF Firestore tidak terjangkau, THEN 1.6 dan kriteria gagal dashboard `room-dashboard` tetap berlaku; tombol 12.2 dan 12.6 SHALL tidak tampil.
- **12.12** THE kriteria 12.1 sampai 12.9 SHALL diuji dengan Playwright pada lebar 360 px dan 1280 px, tanpa gulir mendatar.

## Requirement 13 — Skrip sekali jalan `delete-non-catalog-rooms`

**User story:** Sebagai pemilik repo, saya ingin kamar yang tidak tampil di katalog publik dihapus dari Firestore produksi beserta fotonya, sekali saja, dengan cadangan lengkap, supaya data yang tersisa hanya 20 kamar Kost Umik Susi.

Persetujuan eksplisit pemilik repo atas penghapusan data produksi, 8 Desember 2026 (`CLAUDE.md` bagian 12), hanya lewat skrip ini dan satu kali. Riwayat tidak dihapus.

Acceptance criteria:

- **13.1** THE skrip `web/scripts/delete-non-catalog-rooms.ts` (`npm run delete-non-catalog-rooms`) SHALL menyasar setiap dokumen kamar yang bukan kamar publik (tidak aktif, atau belum terverifikasi). Kamar publik tidak pernah menjadi sasaran.
- **13.2** THE skrip SHALL hanya menerima tepat `--dry-run --backup-dir <folder>` atau `--write --backup-dir <folder>`. IF argumen lain, THEN THE skrip SHALL mencetak cara pakai, keluar dengan kode 1, dan tidak membaca apa pun.
- **13.3** THE skrip SHALL mencetak tujuannya tanpa ID proyek dan tanpa nama bucket. WHILE variabel emulator terpasang, THE skrip SHALL menolak bila ID proyek tidak diawali `demo-` atau bila emulator Firestore dan Storage tidak terpasang bersama. WHILE tujuannya proyek sungguhan, THE skrip SHALL menolak sebelum membaca bila `GOOGLE_APPLICATION_CREDENTIALS` terisi (`project-foundation` 10.12).
- **13.4** IF jumlah kamar publik bukan tepat 20, THEN THE skrip SHALL menolak sebelum menulis cadangan maupun menghapus.
- **13.5** IF ada sasaran yang aktif dan terverifikasi, THEN THE skrip SHALL menolak dan tidak menghapus apa pun. Penghapusan setiap dokumen juga dilakukan di transaksi yang menolak kamar publik, sehingga kamar yang diverifikasi di antara pembacaan dan penghapusan tetap aman.
- **13.6** WHEN `--dry-run` dijalankan, THE skrip SHALL mencetak per sasaran: kode, aktif atau tidak, status verifikasi, sumber data, status kamar, jumlah foto (entri di dokumen dan objek di Storage), `updatedAt`, serta jumlah data terkait (event `roomStatusEvents`, klik WhatsApp, kunjungan halaman kamar, dan catatan perawatan; `chatEvents` tidak menyimpan kode kamar). THE skrip SHALL tidak menulis apa pun ke Firestore atau Storage.
- **13.7** WHEN `--dry-run` dijalankan, THE skrip SHALL menulis cadangan ke folder yang diberikan: satu berkas JSON per dokumen kamar sasaran (semua field, waktu sebagai teks ISO), salinan setiap objek Storage di bawah `rooms/{code}/`, dan `manifest.json` berisi kode, path, ukuran, dan md5. THE skrip SHALL membaca ulang cadangan itu, mencocokkannya dengan Storage, dan mencetak hasilnya; IF tidak cocok, THEN THE skrip SHALL keluar dengan kode 1.
- **13.8** WHEN `--write` dijalankan, THE skrip SHALL menghitung ulang sasaran, dan IF cadangan di folder itu tidak ada atau tidak cocok dengan sasaran saat ini (kode, objek, ukuran, md5), THEN THE skrip SHALL menolak tanpa menghapus.
- **13.9** WHEN `--write` dijalankan dengan cadangan yang cocok, THE skrip SHALL menghapus dokumen setiap sasaran lewat transaksi 13.5, lalu semua objek Storage di bawah `rooms/{code}/`. THE skrip SHALL tidak menghapus atau mengubah `roomStatusEvents`, `whatsappClickDays`, `visitDays`, `maintenanceLogs`, `chatEvents`, atau koleksi lain.
- **13.10** WHEN `--write` selesai, THE skrip SHALL membaca ulang kamar dan SHALL keluar dengan kode 1 bila yang tersisa bukan tepat 20 kamar yang semuanya publik.
- **13.11** WHEN skrip dijalankan lagi setelah penghapusan, THE skrip SHALL tidak error: sasaran 0, objek sisa milik kode yang sudah tidak punya dokumen ikut dihapus pada `--write`, dan kode keluar 0.
- **13.12** THE skrip SHALL diuji lebih dulu di Firebase Emulator Suite: kamar publik dan fotonya tidak tersentuh, dua kali jalan tidak error, cadangan lengkap, dan aplikasi tetap berjalan walau riwayat merujuk kamar yang sudah dihapus (12.9).
- **13.13** THE fungsi repository yang menghapus dokumen kamar SHALL hanya satu, hanya menghapus kamar yang bukan publik, dan hanya diimpor oleh skrip ini; test penjaga repository SHALL membuktikannya. Panel tetap tanpa aksi hapus (6.8).
- **13.14** **[nyata]** THE skrip SHALL dijalankan ke produksi dengan `--dry-run` lebih dulu; Claude berhenti dan menunggu "lanjut" dari pemilik repo sebelum `--write`. Kode yang dihapus, tanggal, dan lokasi cadangan (di luar repo) dicatat di `docs/keputusan.md`.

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
| Input salah | 2.4, 2.5, 2.6, 3.3, 3.4, 5.2, 7.3, 7.4, 8.4, 11.3 |
| Akses tanpa izin | 9.1, 9.2 |
| Data kosong | 1.5 (belum ada kamar), 2.3 dan 11.2 (tanpa nilai bawaan), 5.2 (harga kosong), 3.2 dan 6.7 (kode tidak ada), 7.10 (tanpa teks alternatif) |
| Layanan luar mati | 1.6, 2.9, 3.4, 4.6, 7.5, 8.2, 8.9, 10.3 |
| Batas | 7.7 (8 foto), 7.4 (ukuran dan format) |
| Data lama | 11.6, 11.8 (dokumen kamar sebelum migrasi fasilitas); 12.9, 12.10 (riwayat yang merujuk kamar terhapus) |
| Penghapusan | 13.2 sampai 13.5, 13.8, 13.10 (argumen salah, tujuan salah, jumlah publik bukan 20, sasaran publik, cadangan tidak cocok) |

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
| 11 | B "Katalog dan detail kamar"; F "Pengelolaan data dan foto" | 6.12, 6.19, 7.2, 10.12; kontrak 4.4 (`has_ac`, 11.9) |
| 12 | B "Dashboard ringkasan kamar"; F "Ketersediaan dan dashboard" | 7.7, 7.10; `room-dashboard` 1.2, 1.4, 1.5, 1.7; kontrak 3.2 (0.23) |
| 13 | E risiko data belum lengkap | 6.15 (pengecualian sempit), 10.12 |

## Asumsi

- **[asumsi]** Hanya satu pengelola yang mengubah data pada satu waktu (3.6).
- **[asumsi]** Pengelola mengunggah foto dari galeri atau kamera HP lewat pemilih berkas browser.
- **[asumsi]** Isi daftar fasilitas baku diusulkan di design, dipakai sebagai daftar awal ditambah AC (jawaban pemilik repo atas design, 22 November 2026), dan dikonfirmasi UMKM lewat Bondan (11.1).
- **[asumsi]** Batas 8 foto per kamar cukup untuk UMKM (7.7).

## Jawaban pemilik repo (22 November 2026)

Nomor 1 sampai 9 mengikuti pertanyaan yang diajukan bersama draf requirements ini.

1. Aktifkan kembali: status verifikasi dipertahankan, tetapi status kamar diatur ulang menjadi belum terkonfirmasi dengan waktu baru (6.4, 6.6).
2. Fasilitas: daftar baku ditambah isian "lainnya" **[asumsi]**; isi daftar dikonfirmasi UMKM lewat Bondan (Requirement 11).
3. Format foto: input foto menerima JPEG, PNG, dan WebP saja, supaya iPhone mengonversi HEIC **[belum terverifikasi; diuji di iPhone nanti]**. Berkas yang tidak terbaca browser diberi pesan jelas (7.3).
4. Teks alternatif: opsional, dengan teks bawaan "Foto kamar {kode}" (7.1, 7.10, 8.7).
5. Izin foto: tanpa kotak centang izin; form menampilkan pengingat bahwa foto tidak boleh menampilkan penghuni, barang pribadi, atau dokumen (7.9, 9.5).
6. Batas foto: 8 foto **[asumsi]** (7.7).
7. Sumber "wawancara": hanya lewat skrip tim; form selalu mengisi "pengelola" (2.2, 2.12, 4.4).
8. Perubahan bersamaan: simpan terakhir yang berlaku, dicatat sebagai risiko (3.6).
9. Letak test alur utama 21.8: spec `public-catalog` (10.4).

Jawaban lanjutan, atas pertanyaan sesudah requirements disetujui:

1. Tautan "Tanya pengelola" di katalog: milik spec `public-catalog`; tidak mengubah spec ini.
2. Sumber data dan sumber status di panel, dicatat sebagai **[turunan]** (2.12, 3.7, 4.7, 4.8, 1.10, 5.7):
   - form tambah mengisi "pengelola" untuk sumber data dan sumber status;
   - form ubah tidak pernah mengubah sumber data; sumber hanya ditampilkan;
   - kamar simulasi: sumber data dan sumber status tidak pernah berubah lewat panel, termasuk saat status diubah, sehingga labelnya selalu tetap. Untuk mengganti kamar simulasi dengan kamar sungguhan, pengelola membuat kamar baru dengan kode lain, lalu kamar simulasi dinonaktifkan;
   - kamar yang bukan simulasi: mengubah status lewat panel mengisi sumber status menjadi "pengelola", karena pengelola yang mengonfirmasinya;
   - di panel, kamar simulasi diberi label "Data simulasi" yang jelas di daftar dan di form ubah.
3. Teks alternatif bawaan: kolom kosong disimpan tanpa teks (`null`), dan teks bawaan dipakai saat tampil. Teks bawaan yang sama juga dipakai untuk alt gambar pratinjau tautan (`og:image`) dan oleh chatbot bila perlu, dari satu fungsi bersama, supaya tidak ada dua versi teks bawaan (7.10).
