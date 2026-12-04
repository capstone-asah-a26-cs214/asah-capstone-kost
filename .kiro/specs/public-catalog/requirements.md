# Requirements — public-catalog

> **Status:** disetujui pemilik repo, 22 November 2026, dengan jawaban di bagian "Jawaban pemilik repo". Jawaban itu mengubah kriteria 1.4, 1.6, 1.7, 2.3, 2.4, 2.6, 3.2, 3.6, 3.7, 4.5, 5.2 sampai 5.5, 6.4, dan 8.1, dan menambah kriteria 1.11, 3.9, dan 5.8. Design dan tasks disetujui pada 22 November 2026 (tambahan 23–24 November 2026), dan semua 15 task selesai pada 24 November 2026.
>
> **Perubahan 23 November 2026, disetujui pemilik repo pada tanggal yang sama:** kriteria 1.12, 3.10, 4.9, dan 7.7 sampai 7.11 ditambahkan dari arahan tampilan pemilik repo (`docs/tampilan.md`).
>
> **Perubahan 24 November 2026, ditetapkan pemilik repo setelah meninjau tangkapan layar task 5 sampai 9:** kriteria 1.11 dan 6.1 diubah. Kartu memakai tanggal pendek, kartu belum terkonfirmasi tidak mengulang teks statusnya, dan kartu simulasi hanya diberi satu label "Simulasi".
>
> **Perubahan 30 November 2026, disetujui pemilik repo pada tanggal yang sama:** menggantikan sebagian Jawaban 3. Kriteria 5.2, 5.3, 5.5, 5.6, 5.8, dan 6.4 diperbarui: peta memakai sematan resmi Google Maps (*Bagikan > Sematkan peta*, tanpa API key) lewat variabel opsional `KOST_MAPS_EMBED_URL` (dengan cadangan embed OpenStreetMap bila kosong), dan tombol "Buka di Google Maps" memakai tautan tempat resmi lewat variabel opsional `KOST_MAPS_URL` (dengan cadangan pencarian koordinat bila kosong). Kedua variabel dibaca di server saat request (bukan `NEXT_PUBLIC_*`) dan divalidasi Zod. Peta tetap baru dimuat setelah pengunjung mengetuk "Tampilkan peta".
>
> **Perubahan 30 November 2026 (pesan tombol WhatsApp halaman kamar), disetujui pemilik repo pada tanggal yang sama:** menggantikan sebagian Jawaban 1. Kriteria 3.1, 3.2, dan 3.8 diperbarui: pesan template tombol WhatsApp di halaman kamar menyertakan tautan absolut halaman kamar publik (`<PUBLIC_BASE_URL>/kamar/<kode kamar ter-encode>`) pada baris terakhir (dipisah baris baru `\n`, di-encode menjadi `%0A` di parameter `text` `wa.me`), dibuat di server dari `PUBLIC_BASE_URL` (bukan dari header `Host` atau URL permintaan) dan selalu ke jalur publik (tidak pernah ke `/pengelola`). Tautan "Tanya pengelola" di katalog (3.9), sifat bisa diedit/tidak terkirim otomatis (3.3), dan pencatatan klik `sendBeacon` / pengecualian sesi pengelola (3.4–3.5) tidak berubah.
>
> **Pemilik spec:** Darren; peta Azim (`CLAUDE.md` bagian 3).
>
> **Sumber:** tabel indikator (bagian B), risiko (bagian E), dan rencana pengujian (bagian F) di `docs/project-plan.md`; `docs/use-case.md`; `CLAUDE.md` bagian 6, 7, 8, dan 11; `docs/keputusan.md`; `docs/api-contract.md` bagian 2.4 dan 2.5; requirements, design, dan berkas bukti spec `project-foundation`.
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, `WHERE`, dan `SHALL` tetap berbahasa Inggris. Subjek "THE SYSTEM" diganti nama halaman atau bagian halaman yang diuji.
>
> **Penanda:**
>
> - **[turunan]**: rincian yang saya tetapkan supaya kriteria bisa diuji, tidak berasal dari pemilik repo atau UMKM. Berstatus asumsi sampai dikonfirmasi.
> - **[asumsi]**: dugaan tentang keadaan UMKM atau pemakaian, bukan fakta.
> - **[belum terverifikasi]**: bergantung pada perilaku pustaka, browser, atau layanan yang belum dibuktikan.
> - **[nyata]**: tidak bisa dibuktikan di Firebase Emulator Suite atau di mesin lokal; spec atau kegiatan yang membuktikannya disebut.
> - **(Jawaban n)**: kriteria ini mengikuti jawaban pemilik repo nomor n di akhir berkas; **(Jawaban lanjutan n)** menunjuk jawaban atas pertanyaan sesudahnya, di bagian yang sama.
> - "`project-foundation` n.m" menunjuk kriteria spec 1. Perilaku itu sudah ada dan diuji di sana; spec ini memakainya, tidak menulisnya ulang.
>
> **Hasil uji:** 15 dari 15 task selesai (23–24 November 2026); bukti per kriteria ada di `docs/testing/public-catalog.md` (R3.5 lulus sebagian untuk batas tanpa JavaScript yang diterima; R3.8, R4.8, dan R5.7 **[nyata]** menunggu `gcp-deployment` atau demo).

## Cakupan

Termasuk:

- Katalog di `/`: daftar semua kamar publik.
- Halaman detail `/kamar/{code}`, yang kini masih halaman minimal dari uji nyata.
- Tombol WhatsApp di halaman detail dengan pesan template, memakai pencatatan klik yang sudah ada.
- Tautan umum "Tanya pengelola" di katalog dengan pesan template umum, tanpa pencatatan klik.
- Tautan berbagi dan QR Code dari `PUBLIC_BASE_URL`.
- Alamat teks dan peta, dengan cadangan bila pratinjau peta gagal dimuat.
- Label data simulasi di layar.
- Status memuat, berhasil, dan gagal, serta halaman tidak ditemukan.

Tidak termasuk:

- "Paling banyak ditanyakan" (spec `popular-rooms`) dan widget chat (spec `model-service-chatbot`). Halaman spec ini menyediakan tempat bagi keduanya, tetapi tidak menampilkan isinya.
- Filter pencarian (spec tambahan `room-filter`) dan analitik kunjungan (spec tambahan `interaction-analytics`).
- Akun calon penghuni, booking, pembayaran, rekomendasi personal, pesan WhatsApp otomatis, WhatsApp Cloud API, dan pengelolaan profil Google Maps milik UMKM (`CLAUDE.md` bagian 6).
- Metadata pratinjau halaman kamar, yang sudah selesai di `project-foundation` Requirement 18.

## Dibangun di atas `project-foundation`

| Mekanisme | Kriteria `project-foundation` | Dipakai spec ini untuk |
| --- | --- | --- |
| `listPublicRooms` dan `getPublicRoom` | 7.1 sampai 7.6, 7.8, 7.12 | Satu-satunya sumber data katalog dan detail, dengan daftar izin field dan penanda simulasi. |
| `loadPublicRoom` dan metadata halaman kamar | 18.1 sampai 18.7, 18.12 | Halaman detail memakai pembacaan yang sama dengan metadata, satu kali per request. |
| Route `/foto/...` | 12.1, 12.3 sampai 12.8 | Foto kecil dan foto besar diambil dari route ini. |
| `POST /api/whatsapp-clicks` | 15.1 sampai 15.11, 15.15 | Tombol WhatsApp mengirim klik ke route ini; aturan hitung tidak diubah. |
| `getSiteInfo` | `design.md` modul `site`; 18.11 | Alamat, titik peta, nomor WhatsApp, dan nama kost dibaca dari konfigurasi saat request. |
| `revalidate` dan render saat request | 17.1 sampai 17.5 | Katalog dan detail menampilkan data baru setelah pengelola menyimpan. |
| Halaman tidak ditemukan | 18.5 | Kode tidak dikenal, draf, dan tidak aktif dijawab sama. |
| Ketahanan saat `kost-ml` mati | 14.9, 14.10 | Katalog, detail, dan tombol WhatsApp tidak memanggil `kost-ml`. |

## Istilah

| Istilah | Arti |
| --- | --- |
| Katalog | Halaman `/`. |
| Kartu kamar | Satu kamar di katalog. |
| Halaman detail | Halaman `/kamar/{code}` untuk kamar publik. |
| URL kamar | `PUBLIC_BASE_URL` diikuti `/kamar/{code}`. |
| Kamar publik | Seperti di `project-foundation`, bagian "Istilah": aktif dan terverifikasi. |
| Tanggal WIB | Tanggal kalender dalam UTC+7, seperti "Hari WIB" di `project-foundation`. |

## Requirement 1 — Katalog

**User story:** Sebagai calon penghuni, saya ingin melihat semua kamar yang ditawarkan beserta foto, harga, fasilitas, dan statusnya di satu halaman di HP, supaya saya bisa memilih kamar tanpa bertanya satu per satu.

Kondisi lulus dari Project Plan: baris "Katalog dan detail kamar" (bagian B: seluruh kamar aktif dapat ditampilkan dengan informasi foto, harga, fasilitas, lokasi rumah, dan status; tampilan responsive) dan baris "Katalog dan detail kamar" (bagian F: semua kamar aktif yang sudah disetujui muncul; saat data kosong atau ada yang gagal, muncul penjelasan yang jelas).

Acceptance criteria:

- **1.1** WHEN `/` diminta, THE katalog SHALL menampilkan satu kartu untuk setiap kamar dari `listPublicRooms`, dan tidak satu pun kamar draf atau tidak aktif (`project-foundation` 7.1).
- **1.2** THE kartu kamar SHALL menampilkan foto sampul kecil (`thumb.webp`) bila ada, kode, tipe, nama bila ada, harga per bulan dalam rupiah, letak rumah, ada atau tidaknya AC, fasilitas, dan status hunian.
- **1.3** THE kartu kamar SHALL menautkan ke URL kamar itu.
- **1.4** THE katalog SHALL mengurutkan kamar menurut status: tersedia lebih dulu, lalu belum terkonfirmasi, lalu terisi; di dalam tiap kelompok menurut kode (Jawaban 6).
- **1.5** WHILE status kamar belum terkonfirmasi, THE kartu kamar SHALL menampilkan "Belum terkonfirmasi", tidak pernah "Tersedia", dan tidak memakai warna atau ikon status tersedia (`project-foundation` 7.4; `CLAUDE.md` bagian 7).
- **1.6** THE katalog SHALL menampilkan kamar terisi dengan status "Terisi", sesuai indikator "seluruh kamar aktif". Bahwa UMKM ingin kamar terisi tetap tampil **[asumsi]** (Jawaban 7).
- **1.7** WHEN tidak ada kamar publik, THE katalog SHALL menampilkan keterangan bahwa belum ada kamar yang bisa ditampilkan, dan alamat serta tautan "Tanya pengelola" (3.9) SHALL tetap tampil (`project-foundation` 7.6).
- **1.8** IF `listPublicRooms` gagal karena Firestore tidak terjangkau, THEN THE katalog SHALL menampilkan pesan gagal yang jelas dengan tautan untuk memuat ulang, dan SHALL tidak menampilkan keterangan "belum ada kamar" (`project-foundation` 7.8, 7.9).
- **1.9** WHILE data kamar dibaca, THE katalog SHALL menampilkan status memuat di dalam batas Suspense (`project-foundation` 17.5).
- **1.10** THE katalog SHALL menyediakan tempat untuk bagian "Paling banyak ditanyakan" dan widget chat, dan WHILE keduanya belum ada atau gagal, THE katalog SHALL tetap tampil lengkap. **[turunan]**
- **1.11** WHILE status kamar tersedia atau terisi, THE kartu kamar SHALL menampilkan tanggal pembaruan status dalam bentuk pendek WIB tanpa tahun, misalnya "Diperbarui 23 Nov", dan tanpa tanggal bila waktu status kosong seperti 2.3. WHILE status kamar belum terkonfirmasi, THE kartu SHALL tidak menampilkan tanggal dan SHALL tidak mengulang teks status di baris info, karena label status "Belum terkonfirmasi" sudah tertulis di kartu, sehingga status tetap terbaca sebagai teks (C4 di design tetap berlaku). Tanggal lengkap dan keterangan "Ketersediaan belum dikonfirmasi" tetap di halaman detail (2.3, 2.4). Penerapannya di kartu **[turunan]** dari Jawaban 8. Diubah pemilik repo, 24 November 2026.
- **1.12** WHILE katalog menampilkan minimal satu kamar dengan `isDataSimulated` atau `isStatusSimulated` benar, THE katalog SHALL menampilkan satu kotak pemberitahuan bahwa sebagian data di halaman itu adalah data simulasi, dan WHILE tidak ada kamar seperti itu, THE kotak itu SHALL tidak tampil. Label simulasi per kartu (6.1) tetap tampil. Dari arahan tampilan (`docs/tampilan.md`); teksnya **[turunan]**.

## Requirement 2 — Halaman detail kamar

**User story:** Sebagai calon penghuni, saya ingin membuka satu kamar dan melihat semua fotonya serta keterangan lengkapnya, supaya saya yakin sebelum menghubungi pengelola.

Kondisi lulus dari Project Plan: baris "Katalog dan detail kamar" (bagian B: detail kamar sesuai dengan data database) dan baris "Katalog dan detail kamar" (bagian F: detailnya sama dengan isi database; kondisi foto gagal dimuat dan tautan kamar salah).

Acceptance criteria:

- **2.1** WHEN `/kamar/{code}` diminta untuk kamar publik, THE halaman detail SHALL menampilkan semua foto kamar dalam urutan yang tersimpan, kode, tipe, nama bila ada, harga per bulan, letak rumah, AC, fasilitas, dan status hunian.
- **2.2** WHEN halaman detail dibandingkan dengan dokumen kamar di Firestore, THE setiap nilai yang tampil SHALL sama dengan isi dokumen itu. Diuji e2e terhadap emulator.
- **2.3** WHILE status kamar tersedia atau terisi, THE halaman detail SHALL menampilkan waktu pembaruan status sebagai tanggal WIB, misalnya "Diperbarui 22 November 2026" (Jawaban 8). Susunan katanya **[turunan]**.
- **2.4** WHILE status kamar belum terkonfirmasi, THE halaman detail SHALL menampilkan "Belum terkonfirmasi" dan keterangan "Ketersediaan belum dikonfirmasi", tanpa tanggal, dengan ajakan menanyakan ke pengelola, dan tidak pernah menampilkannya sebagai tersedia (`project-foundation` 7.4; Jawaban 8).
- **2.5** IF harga kamar publik kosong, THEN THE halaman detail dan kartu kamar SHALL menampilkan "Harga belum tersedia" dan tidak menampilkan angka. Keadaan ini tidak seharusnya terjadi (`project-foundation` 6.10); kriteria ini pengaman. **[turunan]**
- **2.6** IF sebuah foto gagal dimuat di browser, THEN THE halaman SHALL menampilkan tempat foto pengganti dengan teks alternatifnya, dan keterangan kamar SHALL tetap tampil. Foto tanpa teks alternatif memakai teks bawaan "Foto kamar {kode}" dari fungsi bersama (Jawaban lanjutan 2).
- **2.7** WHILE kamar belum punya foto, THE halaman detail dan kartu kamar SHALL menampilkan tempat foto pengganti dengan keterangan bahwa foto belum tersedia.
- **2.8** IF `/kamar/{code}` diminta untuk kode yang tidak dikenal, kamar draf, atau kamar tidak aktif, THEN THE `kost-web` SHALL menampilkan halaman tidak ditemukan yang sama, dengan pesan yang jelas dan tautan kembali ke katalog (`project-foundation` 18.5, 18.10).
- **2.9** IF Firestore tidak terjangkau saat halaman detail diminta, THEN THE halaman SHALL menampilkan pesan gagal dengan tautan untuk memuat ulang, dan SHALL tidak menampilkan halaman tidak ditemukan (`project-foundation` 7.8, 7.9).
- **2.10** WHILE data kamar dibaca, THE halaman detail SHALL menampilkan status memuat (`project-foundation` 17.5).
- **2.11** THE halaman detail SHALL tetap memakai metadata `project-foundation` 18.1 sampai 18.7 tanpa perubahan, dan THE test metadata yang ada SHALL tetap lulus.
- **2.12** (Keputusan pemilik repo, 4 Desember 2026; mencabut `price-prediction` R11.2 bagian "`PublicRoom` tidak mengekspor ukuran".) WHILE panjang dan lebar kamar (`roomLengthM`, `roomWidthM`) keduanya terisi, THE halaman detail SHALL menampilkan ukuran kamar "P x L m" dan luasnya "N m²" (panjang kali lebar, paling banyak dua desimal, koma sebagai pemisah desimal), sebagai bagian `PublicRoom`.
- **2.13** IF panjang atau lebar kosong, atau dokumen lama tidak punya field itu, THEN THE halaman detail SHALL tidak menampilkan ukuran sama sekali, tanpa teks "belum diisi" atau sejenisnya.
- **2.14** WHILE ukuran kamar terisi, THE kartu kamar di katalog SHALL menampilkan luasnya ("N m²") di baris keterangan, selama kartu tetap muat di lebar 360 px tanpa gulir ke samping. Metadata halaman (`project-foundation` 18) tidak berubah; tidak ada JSON-LD di katalog dan tidak ditambahkan.

## Requirement 3 — Tombol WhatsApp

**User story:** Sebagai calon penghuni, saya ingin menekan satu tombol untuk menanyakan kamar ke pengelola lewat WhatsApp, dengan pesan yang sudah berisi kamar yang saya maksud dan masih bisa saya ubah.

Kondisi lulus dari Project Plan: baris "Tombol WhatsApp" (bagian B: tombol membuka nomor WhatsApp pengelola dengan pesan template berisi kode dan tipe kamar; pengguna dapat mengedit pesan sebelum mengirim) dan baris "WhatsApp dan lokasi" (bagian F: nomor sesuai kontak pengelola; pesan berisi informasi kamar yang benar dan tidak terkirim otomatis).

Acceptance criteria:

- **3.1** THE halaman detail SHALL menampilkan tombol WhatsApp berupa tautan biasa ke `https://wa.me/{nomor}?text={pesan}`, dengan nomor dari `WHATSAPP_NUMBER` dan pesan template berisi kode, tipe kamar, serta tautan publik halaman kamar itu di baris terakhir (`project-foundation` 15.12; diperbarui pemilik repo, 30 November 2026).
- **3.2** THE pesan template SHALL berbunyi "Halo, saya ingin bertanya tentang kamar {kode} ({tipe}) di Kost Umik Susi. Apakah kamar ini masih tersedia?" diikuti baris baru (`\n`) berisi tautan absolut halaman kamar `<PUBLIC_BASE_URL>/kamar/<kode kamar ter-encode>`, dikodekan untuk parameter `text` URL `wa.me` (baris baru menjadi `%0A`), dan SHALL tidak memuat data selain nama kost, kode, tipe kamar, dan tautan publik halaman kamar itu. Tautan dibuat di server dari `PUBLIC_BASE_URL` (bukan dari header `Host` atau URL permintaan), selalu ke halaman publik, tidak pernah ke `/pengelola`, dan kode kamar di-encode dengan benar. Nama kost diambil dari konstanta yang sama dengan judul halaman. Teks kalimatnya **[asumsi]** sampai dikonfirmasi UMKM (Jawaban 1; diperbarui pemilik repo, 30 November 2026).
- **3.3** THE tombol WhatsApp SHALL hanya membuka percakapan; pesan SHALL tetap bisa diedit dan tidak terkirim otomatis, dan THE `kost-web` SHALL tidak mengirim pesan WhatsApp apa pun (`project-foundation` 15.11).
- **3.4** WHEN tombol WhatsApp ditekan, THE halaman SHALL mengirim `POST /api/whatsapp-clicks` berisi kode kamar dengan `navigator.sendBeacon`, tanpa menunggu jawabannya (`project-foundation` 15.13).
- **3.5** IF pencatatan klik gagal, `sendBeacon` tidak tersedia, atau JavaScript mati, THEN THE tombol WhatsApp SHALL tetap membuka percakapan (`project-foundation` 15.14).
- **3.6** IF `WHATSAPP_NUMBER` kosong, THEN THE halaman detail SHALL menyembunyikan tombol WhatsApp dan menampilkan keterangan bahwa kontak pengelola belum tersedia (Jawaban 2). Spec `project-foundation` tidak diubah; pemeriksaan bahwa variabel itu terisi masuk daftar yang dibawa ke spec `gcp-deployment`. Susunan kata keterangannya **[turunan]**.
- **3.7** THE tombol WhatsApp per kamar SHALL hanya ada di halaman detail; THE kartu kamar di katalog SHALL tidak punya tombol WhatsApp (Jawaban 5).
- **3.8** **[nyata]** WHEN tombol WhatsApp ditekan di HP yang memasang WhatsApp, THE aplikasi WhatsApp SHALL terbuka dengan nomor pengelola dan pesan template yang bisa diedit. Diperiksa manusia saat demo atau di spec `gcp-deployment`, dengan nomor dari konfigurasi lingkungan itu.
- **3.9** THE katalog SHALL menampilkan satu tautan WhatsApp umum "Tanya pengelola" ke nomor yang sama dari `WHATSAPP_NUMBER`, dengan pesan template umum tanpa kode kamar, "Halo, saya ingin bertanya tentang kamar di Kost Umik Susi." **[asumsi]**. Pesan itu bisa diedit dan tidak terkirim otomatis. THE tautan umum SHALL tidak dicatat sebagai klik, karena "Paling banyak ditanyakan" dihitung per kamar. IF `WHATSAPP_NUMBER` kosong, THEN THE tautan umum SHALL disembunyikan dengan keterangan yang sama seperti 3.6. (Jawaban lanjutan 1)
- **3.10** **Dicabut 3 Desember 2026** (keputusan pemilik repo; teks keterangannya **[turunan]**, bukan dari UMKM). Bunyi lama, disimpan sebagai riwayat: "WHILE tombol WhatsApp tampil di halaman detail, THE halaman SHALL menampilkan di dekat tombol itu keterangan "Pesan bisa diubah sebelum dikirim."" Sejak pencabutan, halaman detail tidak menampilkan keterangan itu. Perilaku tombol tidak berubah: pesan template tetap bisa diedit dan tidak terkirim otomatis (3.3). Teks serupa di `/pengelola/bagikan` tidak tercakup pencabutan ini.

## Requirement 4 — Tautan berbagi dan QR Code

**User story:** Sebagai pengelola dan calon penghuni, saya ingin membagikan tautan kamar atau QR Code-nya, supaya orang lain bisa langsung membuka kamar itu di HP tanpa login.

Kondisi lulus dari Project Plan: baris "Share Katalog Kost" (bagian B: setiap kamar memiliki tautan detail yang dapat dibuka langsung; QR Code mengarah ke katalog atau detail kamar tanpa login; tautan berfungsi di HP) dan baris "Share katalog, tautan dan QR Code" (bagian F: tautan dan QR Code membuka halaman yang benar lewat URL publik; tidak diarahkan ke halaman admin; tautan salah menampilkan pesan yang jelas).

Acceptance criteria:

- **4.1** THE halaman detail SHALL menampilkan tautan berbagi berupa URL kamar, yang berawalan `PUBLIC_BASE_URL` dan tidak pernah menunjuk `/pengelola` (`project-foundation` 18.8).
- **4.2** THE halaman detail SHALL menyediakan tombol untuk menyalin tautan berbagi. IF penyalinan tidak didukung atau gagal, THEN THE halaman SHALL menampilkan tautan itu sebagai teks yang bisa dipilih, dengan pesan bahwa tautan belum tersalin. **[turunan]**
- **4.3** THE halaman detail SHALL menampilkan QR Code yang berisi tepat URL kamar itu. QR Code dibuat di server **[turunan]**; pustakanya dipilih di design.
- **4.4** WHEN QR Code atau tautan berbagi dibuka di HP tanpa sesi, THE halaman detail kamar itu SHALL terbuka tanpa meminta login.
- **4.5** THE katalog SHALL menampilkan QR Code yang berisi `PUBLIC_BASE_URL` diikuti `/`, untuk dicetak atau dibagikan pengelola (Jawaban 4).
- **4.6** WHEN satu hasil build dijalankan dengan `PUBLIC_BASE_URL` yang berbeda, THE tautan berbagi dan QR Code SHALL memakai nilai yang diberikan saat berjalan (`project-foundation` 2.7).
- **4.7** WHEN tautan kamar yang salah atau kamar yang sudah tidak publik dibuka, THE halaman tidak ditemukan pada 2.8 SHALL tampil.
- **4.8** **[nyata]** WHEN QR Code dipindai dengan kamera HP dari layar atau cetakan, THE HP SHALL membuka URL kamar lewat URL publik. Diperiksa manusia di spec `gcp-deployment` atau saat demo.
- **4.9** THE katalog SHALL menyediakan tombol "Salin tautan" untuk `PUBLIC_BASE_URL` diikuti `/`, di samping QR Code katalog (4.5). IF penyalinan tidak didukung atau gagal, THEN THE katalog SHALL berperilaku seperti 4.2. Dari kartu "Bagikan katalog" di arahan tampilan (`docs/tampilan.md`).

## Requirement 5 — Alamat dan peta

**User story:** Sebagai calon penghuni, saya ingin tahu letak kost dan membuka petanya di HP, dan tetap bisa membaca alamatnya walaupun peta tidak termuat.

Kondisi lulus dari Project Plan: baris "Alamat dan peta lokasi" (bagian B: alamat dan titik koordinat sesuai lokasi yang diverifikasi pengelola; tautan peta dapat dibuka dari HP dan tetap menyediakan informasi alamat apabila preview peta gagal) dan baris "WhatsApp dan lokasi" (bagian F: membuka peta dan kondisi saat preview peta gagal dimuat; alamat dan tautan peta tetap bisa diakses).

Acceptance criteria:

- **5.1** THE katalog dan halaman detail SHALL menampilkan alamat teks dari `KOST_ADDRESS` (`getSiteInfo`). Menampilkannya di kedua halaman **[turunan]**.
- **5.2** WHILE `KOST_MAPS_URL` terisi, THE halaman SHALL menampilkan tautan "Buka di Google Maps" menuju nilai `KOST_MAPS_URL` tersebut (`target="_blank"`, `rel="noopener noreferrer"`), tanpa kunci API. WHILE `KOST_MAPS_URL` kosong dan kedua koordinat terisi, THE halaman SHALL tetap memakai format Maps URLs resmi pencarian koordinat, `https://www.google.com/maps/search/?api=1&query={lat},{lng}`, tanpa kunci API (diperbarui pemilik repo, 30 November 2026, menggantikan sebagian Jawaban 3).
- **5.3** WHILE `KOST_MAPS_EMBED_URL` terisi atau kedua koordinat terisi, THE halaman SHALL menampilkan tombol "Tampilkan peta". WHEN tombol itu diketuk, THE halaman SHALL memuat iframe pratinjau peta dengan `title` yang jelas, `loading="lazy"`, dan tinggi yang pas di layar 360 px: memakai sematan resmi Google Maps dari `KOST_MAPS_EMBED_URL` tanpa kunci API bila terisi, atau cadangan embed OpenStreetMap dengan penanda di koordinat itu tanpa kunci API bila `KOST_MAPS_EMBED_URL` kosong (diperbarui pemilik repo, 30 November 2026, menggantikan sebagian Jawaban 3).
- **5.4** IF pratinjau peta gagal dimuat, diblokir, atau lambat, THEN THE alamat teks dan tautan peta SHALL tetap tampil dan bisa dipakai, dan bagian lain halaman SHALL tidak menunggu pratinjau itu (`CLAUDE.md` bagian 7).
- **5.5** WHILE `KOST_MAPS_URL` kosong, `KOST_MAPS_EMBED_URL` kosong, dan salah satu koordinat kosong, THE halaman SHALL hanya menampilkan alamat teks, tanpa tombol pratinjau peta dan tanpa tautan peta yang rusak (`design.md` modul `site`; diperbarui 30 November 2026).
- **5.8** WHILE pengunjung belum mengetuk "Tampilkan peta", THE halaman SHALL tidak memuat apa pun dari Google, OpenStreetMap, atau layanan peta lain (Jawaban 3; diperbarui 30 November 2026).
- **5.6** THE alamat, koordinat, `KOST_MAPS_URL`, `KOST_MAPS_EMBED_URL`, dan nomor WhatsApp SHALL hanya dibaca dari konfigurasi di server saat request (bukan `NEXT_PUBLIC_*`), tidak ditulis di kode, test, atau data contoh (`CLAUDE.md` bagian 8 dan 11). `KOST_MAPS_URL` dan `KOST_MAPS_EMBED_URL` divalidasi Zod dan nilai tidak valid ditolak saat mulai dengan `ConfigError` yang jelas tanpa mencetak nilainya. Test memakai nilai buatan berlabel. (Diperbarui 30 November 2026.)
- **5.7** **[nyata]** THE alamat dan titik koordinat di lingkungan sungguhan SHALL sesuai lokasi kost yang diverifikasi pengelola. Diperiksa bersama pengelola saat demo atau di spec `gcp-deployment`; spec ini tidak menulis nilai sungguhan.

## Requirement 6 — Data simulasi dan aturan data

**User story:** Sebagai pemilik proyek, saya ingin data simulasi selalu terlihat sebagai simulasi dan tidak ada data penghuni di halaman publik, supaya katalog tidak menyesatkan.

Kondisi lulus dari Project Plan: baris risiko "Detail kamar, foto, atau izin belum lengkap" (bagian E: data demo diberi label jelas) dan `CLAUDE.md` bagian 8.

Acceptance criteria:

- **6.1** WHILE `isDataSimulated` atau `isStatusSimulated` sebuah kamar benar, THE kartu kamar SHALL menampilkan satu label kecil "Simulasi" di samping kode kamar, dan THE halaman detail SHALL menampilkan label simulasi yang sesuai beserta penjelasannya (`project-foundation` 7.5). Penjelasan data simulasi di katalog ada di kotak pemberitahuan 1.12. Diubah pemilik repo, 24 November 2026.
- **6.2** THE katalog dan halaman detail SHALL tidak menampilkan data penghuni, data pengelola, `createRequestId`, atau field di luar bentuk publik kamar (`project-foundation` 7.2, 7.12).
- **6.3** THE katalog dan halaman detail SHALL tidak memakai Rp600 ribu sebagai nilai bawaan atau contoh, dan test spec ini SHALL tidak memakainya sebagai harga (`CLAUDE.md` bagian 8).
- **6.4** THE halaman publik SHALL tidak memuat skrip atau isi pihak ketiga, kecuali sematan resmi Google Maps (`KOST_MAPS_EMBED_URL`, host `https://www.google.com`) atau cadangan embed OpenStreetMap setelah pengunjung mengetuk "Tampilkan peta" (5.3, 5.8; diperbarui pemilik repo, 30 November 2026).

## Requirement 7 — Tampilan dan ketahanan

**User story:** Sebagai calon penghuni yang membuka katalog dari HP, saya ingin halaman terbaca di layar kecil, cepat termuat, dan tetap berfungsi walaupun chatbot sedang mati.

Kondisi lulus dari Project Plan: baris "Katalog dan detail kamar" (bagian B: tampilan responsive di seluruh ukuran device), baris "Aplikasi web online" (bagian B: alur utama melalui browser HP; status loading, berhasil, dan gagal jelas), dan baris "Serving model dan aplikasi online" (bagian F).

Acceptance criteria:

- **7.1** THE katalog, halaman detail, dan halaman tidak ditemukan SHALL bisa dipakai pada lebar 360 px tanpa gulir mendatar, dan diuji dengan Playwright pada lebar itu (`CLAUDE.md` bagian 7).
- **7.2** THE katalog dan halaman detail SHALL juga diuji pada satu lebar layar desktop, misalnya 1280 px, tanpa gulir mendatar. **[turunan]**
- **7.3** THE setiap halaman spec ini SHALL menampilkan status memuat, berhasil, dan gagal.
- **7.4** THE foto di katalog dan halaman detail SHALL punya lebar dan tinggi yang dinyatakan, sehingga halaman tidak bergeser saat foto termuat. **[turunan]**
- **7.5** WHILE `kost-ml` atau Gemini mati, THE katalog, halaman detail, dan tombol WhatsApp SHALL tetap berfungsi dan tidak memanggil `kost-ml` (`project-foundation` 14.9, 14.10).
- **7.6** THE halaman publik SHALL dirender di server, dan isi kamar SHALL ada di HTML awal tanpa menunggu JavaScript (`CLAUDE.md` bagian 7). **[turunan]** untuk katalog; halaman detail sudah diatur `project-foundation` 18.6.
- **7.7** THE setiap teks di halaman publik SHALL punya kontras minimal 4,5:1 terhadap latarnya. Pasangan warnanya adalah tabel "Pasangan warna" berjenis teks di `docs/tampilan.md`, dan IF sebuah pasangan di tabel itu kurang dari minimumnya atau token di `web/app/globals.css` berbeda dari tabel "Token warna", THEN THE test kontras SHALL gagal. Contoh "minimal 4,5:1" dari arahan tampilan pemilik repo, 23 November 2026.
- **7.8** THE batas komponen interaktif di halaman publik, yaitu kolom isian, tombol sekunder bergaris, pilihan, penanda fokus, dan garis putus status belum terkonfirmasi, SHALL punya kontras minimal 3:1 terhadap latar di sekitarnya, untuk pasangan berjenis batas di `docs/tampilan.md`. Garis kartu dan pemisah hanya hiasan dan dikecualikan. Ditetapkan pemilik repo, 23 November 2026; warna garis komponen #8C8475 **[turunan]**.
- **7.9** THE setiap tautan dan tombol mandiri di halaman publik SHALL setinggi minimal 44 px, dan tombol utama 48 sampai 52 px. Tautan di dalam kalimat dikecualikan. Dari arahan tampilan (`docs/tampilan.md`).
- **7.10** THE halaman publik SHALL memakai huruf Plus Jakarta Sans yang disajikan dari `kost-web` sendiri, dan THE browser SHALL tidak membuat request ke `fonts.googleapis.com` atau `fonts.gstatic.com` (sejalan dengan 6.4). Dari arahan tampilan; cara pengunduhan saat build **[belum terverifikasi]**.
- **7.11** THE setiap status di kartu kamar dan halaman detail SHALL ditampilkan sebagai teks, ikon, dan warna: centang untuk tersedia, gembok untuk terisi, dan lingkaran info untuk belum terkonfirmasi. Ikon disembunyikan dari pembaca layar, sehingga status tetap terbaca dari teksnya. Memperluas C4 di design; dari arahan tampilan (`docs/tampilan.md`).

## Requirement 8 — Alur utama

**User story:** Sebagai anggota tim, saya ingin satu test yang membuktikan seluruh alur dari pengelola masuk sampai katalog berubah, supaya ketiga spec layar terbukti bekerja bersama.

Kondisi lulus dari Project Plan: baris "Aplikasi web online" (bagian B: seluruh alur utama dapat digunakan melalui browser HP) dan `docs/keputusan.md` keputusan 15 ("Alur utama Playwright").

Acceptance criteria:

- **8.1** THE test Playwright alur utama SHALL berjalan pada lebar 360 px terhadap hasil build dan emulator: pengelola masuk, menambah kamar, mengunggah foto, menandainya terverifikasi dan tersedia, lalu katalog dan halaman detail menampilkan kamar itu, dan tombol WhatsApp memuat kode dan tipenya (`project-foundation` 21.8). Test lengkapnya ditulis di spec ini, mencakup bagian `admin-auth` (masuk dan keluar) dan `room-management` (tambah, unggah foto, status, verifikasi) (Jawaban 9). Urutan langkahnya **[turunan]**.
- **8.2** WHEN pengelola mengubah status kamar itu menjadi terisi atau mengembalikannya menjadi draf, THE katalog SHALL menampilkan perubahan itu setelah dimuat ulang (`project-foundation` 17.2, 17.3).

## Kriteria [layar] `project-foundation` yang dipenuhi spec ini

| Kriteria `project-foundation` | Kriteria di sini |
| --- | --- |
| 7.9 (katalog dan detail) | 1.8, 2.9 |
| 14.10 (bagian katalog dan tombol WhatsApp) | 7.5 |
| 15.12 | 3.1, 3.2, 3.3 (tautan umum katalog: 3.9) |
| 15.13 | 3.4 |
| 15.14 | 3.5 |
| 18.8 (tautan berbagi dan QR Code di layar) | 4.1, 4.3, 4.5 |
| 18.10 | 2.8 |
| 21.8 | 8.1, 8.2 |

## Kasus gagal

| Kategori | Kriteria |
| --- | --- |
| Input salah | 2.8, 4.7 (kode atau tautan salah) |
| Akses tanpa izin | 2.8 (kamar draf atau tidak aktif tampak seperti kode tidak dikenal), 4.1 (tidak menunjuk `/pengelola`), 6.2 |
| Data kosong | 1.7 (tanpa kamar), 2.5 (harga kosong), 2.7 (tanpa foto), 3.6 dan 3.9 (nomor WhatsApp kosong), 5.5 (koordinat kosong) |
| Layanan luar mati | 1.8, 2.9 (Firestore), 2.6 (foto gagal dimuat), 3.5 (pencatatan klik gagal), 4.2 dan 4.9 (salin gagal), 5.4 (pratinjau peta gagal), 7.5 (`kost-ml` mati) |

## Keterlacakan

| Requirement | Baris Project Plan | `project-foundation` |
| --- | --- | --- |
| 1 | B dan F "Katalog dan detail kamar"; B "Pembaruan ketersediaan kamar" | 7.1, 7.4, 7.6, 7.8, 7.9, 17.5 |
| 2 | B dan F "Katalog dan detail kamar" | 7.3, 7.4, 6.10, 17.5, 18.1 sampai 18.7, 18.10 |
| 3 | B "Tombol WhatsApp"; F "WhatsApp dan lokasi" | 15.1 sampai 15.15 |
| 4 | B "Share Katalog Kost"; F "Share katalog, tautan dan QR Code" | 2.7, 18.8 |
| 5 | B "Alamat dan peta lokasi"; F "WhatsApp dan lokasi" | `design.md` modul `site` |
| 6 | E risiko data belum lengkap | 7.2, 7.5, 7.12 |
| 7 | B "Katalog dan detail kamar"; B "Aplikasi web online"; F "Serving model dan aplikasi online" | 14.9, 14.10, 18.6 |
| 8 | B "Aplikasi web online" | 17.2, 17.3, 21.8 |

## Asumsi

- **[asumsi]** Calon penghuni membuka katalog dari browser HP dengan sambungan seluler, dan sebagian memakai WhatsApp di HP yang sama.
- **[asumsi]** Nomor WhatsApp pengelola, alamat, dan koordinat diberikan pengelola dan dipasang sebagai konfigurasi saat deploy; nilainya tidak pernah ditulis di repo.
- **[asumsi]** Jumlah kamar publik paling banyak sekitar 20 (`CLAUDE.md` bagian 1), sehingga katalog tidak butuh halaman bertingkat.

- **[asumsi]** Teks kedua template WhatsApp (3.2, 3.9) sesuai keinginan UMKM sampai dikonfirmasi.
- **[asumsi]** UMKM ingin kamar terisi tetap tampil di katalog (1.6).

## Jawaban pemilik repo (22 November 2026)

Nomor 1 sampai 9 mengikuti pertanyaan yang diajukan bersama draf requirements ini.

1. Template pesan kamar: "Halo, saya ingin bertanya tentang kamar {kode} ({tipe}) di Kost Umik Susi. Apakah kamar ini masih tersedia?" **[asumsi]** (3.2). *(Diperbarui pemilik repo, 30 November 2026: ditambah baris baru berisi tautan absolut halaman kamar `<PUBLIC_BASE_URL>/kamar/<kode kamar ter-encode>` di baris terakhir, dibuat di server dari `PUBLIC_BASE_URL` dan selalu ke jalur publik; "Tanya pengelola" di katalog tetap tidak berubah.)*
2. `WHATSAPP_NUMBER` kosong: tombol disembunyikan dengan keterangan; spec 1 tidak diubah. Pemeriksaan variabel itu masuk daftar bawaan `gcp-deployment` (3.6).
3. Peta: embed OpenStreetMap yang baru dimuat setelah pengunjung mengetuk "Tampilkan peta", ditambah tautan "Buka di Google Maps" memakai Maps URLs resmi (`https://www.google.com/maps/search/?api=1&query=lat,lng`). Tanpa kunci API. Alamat teks selalu tampil (5.1 sampai 5.5, 5.8, 6.4). *(Digantikan sebagian oleh pemilik repo pada 30 November 2026: bila `KOST_MAPS_EMBED_URL` terisi, pratinjau peta memakai sematan resmi Google Maps tanpa API key dan bila `KOST_MAPS_URL` terisi, tombol "Buka di Google Maps" membuka tautan tempat resmi tersebut; bila kosong, cadangan OpenStreetMap dan pencarian koordinat tetap berlaku. Peta tetap baru dimuat setelah pengunjung mengetuk "Tampilkan peta".)*
4. QR Code: ada di katalog dan di halaman detail (4.3, 4.5).
5. Tombol WhatsApp: hanya di halaman detail (3.7).
6. Urutan: tersedia, lalu belum terkonfirmasi, lalu terisi; di dalam kelompok menurut kode (1.4).
7. Kamar terisi tetap tampil dengan status "Terisi" **[asumsi]** (1.6).
8. Waktu status: tersedia dan terisi menampilkan tanggal pembaruan; belum terkonfirmasi ditulis "Ketersediaan belum dikonfirmasi" (1.11, 2.3, 2.4).
9. Letak test alur utama 21.8: ya, di spec ini (8.1).

Jawaban lanjutan, atas pertanyaan sesudah requirements disetujui:

1. Katalog dan WhatsApp (3.9, 1.7):
   - katalog `/` punya satu tautan WhatsApp umum "Tanya pengelola": nomor yang sama dari `WHATSAPP_NUMBER`, pesan template umum tanpa kode kamar, "Halo, saya ingin bertanya tentang kamar di Kost Umik Susi." **[asumsi]**, bisa diedit, tidak terkirim otomatis;
   - tautan umum tidak dicatat sebagai klik, karena "Paling banyak ditanyakan" dihitung per kamar;
   - tidak ada tombol WhatsApp per kartu;
   - bila `WHATSAPP_NUMBER` kosong, tautan umum juga disembunyikan dengan keterangan yang sama seperti tombol di halaman detail;
   - kalimat di `CLAUDE.md` bagian 7 diubah atas izin pemilik repo: tombol WhatsApp di halaman kamar membuka percakapan dengan pesan template berisi kode dan tipe kamar; tautan "Tanya pengelola" di katalog memakai pesan template umum; keduanya bisa diedit dan tidak terkirim otomatis.
2. Teks alternatif bawaan "Foto kamar {kode}" dipakai halaman spec ini lewat satu fungsi bersama yang ditetapkan di spec `room-management` (7.10 di sana), termasuk untuk foto katalog dan detail.
