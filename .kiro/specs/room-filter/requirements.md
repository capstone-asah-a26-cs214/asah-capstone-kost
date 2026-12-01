# Requirements — room-filter

> **Status:** disetujui pemilik repo, 1 Desember 2026 (persetujuan sekaligus untuk requirements, design, dan tasks berdasarkan rincian pemilik repo, dan melonggarkan urutan `CLAUDE.md` bagian 3 khusus untuk `room-filter`; tercatat di `docs/keputusan.md`).
>
> **Pemilik spec:** Azim (`CLAUDE.md` bagian 3, daftar spec tambahan).
>
> **Sumber:**
>
> - Keputusan dan rincian pemilik repo, 1 Desember 2026 (`docs/keputusan.md`);
> - `CLAUDE.md` bagian 2, 3, 4, 6, 7, dan 8;
> - `docs/tampilan.md`;
> - requirements dan design spec `project-foundation`, `room-management`, `public-catalog`, dan `popular-rooms`.
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, dan `SHALL` tetap berbahasa Inggris. Subjek "THE SYSTEM" diganti nama bagian aplikasi yang diuji.
>
> **Penanda:**
>
> - **[turunan]**: rincian yang ditetapkan agar kriteria dapat diuji, tercatat sebagai `F1`–`F8` di `design.md` (diterima pemilik repo bersama rencana implementasi, 1 Desember 2026).
> - **[asumsi]**: dugaan pemakaian atau konteks UMKM, bukan fakta usaha.
> - "`public-catalog` Rn.m", "`popular-rooms` Rn.m", dan "`project-foundation` n.m" menunjuk kriteria spec lain yang tetap dipertahankan.

## Cakupan

Termasuk:

- Saringan kamar di katalog publik `/` berdasarkan empat kriteria: AC (`semua | AC | non-AC`), kamar mandi dalam (`private_bathroom`), letak rumah (`semua | depan | belakang`), dan "hanya yang tersedia" (`available`).
- Penyimpanan nilai saringan di parameter URL berbahasa Indonesia lewat form `GET` tanpa JavaScript klien, disaring di server memakai sumber data kamar yang sama dengan katalog (`listPublicRooms`).
- Tampilan jumlah hasil, tampilan hasil kosong dengan tautan hapus saringan, serta penanganan aman terhadap parameter tidak dikenal atau nilai salah.

Tidak termasuk:

- Saringan berdasarkan rentang harga, pencarian teks bebas, atau pengurutan ulang selain urutan baku katalog (`public-catalog` R1.4).
- Perubahan pada halaman detail `/kamar/[code]`, panel `/pengelola/kamar`, dashboard `/pengelola`, "Paling banyak ditanyakan", tautan "Tanya pengelola", QR Code / tautan bagikan katalog, maupun metadata pratinjau katalog.
- Perubahan bentuk dokumen Firestore atau daftar izin `PublicRoom` (`project-foundation` 7.2).
- Fitur di luar cakupan `CLAUDE.md` bagian 6 (rekomendasi personal, akun calon penghuni, booking, pembayaran).

## Dibangun di atas spec lain

| Mekanisme | Kriteria | Dipakai spec ini untuk |
| --- | --- | --- |
| `listPublicRooms` | `project-foundation` 7.1, 7.2, 7.4, 7.6, 7.8 | Sumber data kamar publik tunggal di server (hanya kamar aktif dan terverifikasi). |
| `facilityLabel("private_bathroom")` | `room-management` R11.1, R11.4 | Label baku fasilitas `private_bathroom` di `PublicRoom.facilities` (`F1`). |
| `sortCatalogRooms` | `public-catalog` R1.4, CP2 | Urutan hasil saringan: tersedia, lalu belum terkonfirmasi, lalu terisi, masing-masing menurut kode. |
| `shownStatus` | `public-catalog` R1.5, CP1 | Memastikan kamar `unconfirmed` dan nilai status di luar daftar tidak pernah dianggap tersedia. |
| Render saat request tanpa cache | `project-foundation` 17.4, 17.5 | Setiap perubahan data kamar langsung tercermin pada hasil saringan tanpa build ulang. |
| Ketahanan saat `kost-ml` mati | `project-foundation` 14.9, 14.10 | Saringan tidak pernah memanggil `kost-ml`. |

## Istilah

| Istilah | Arti |
| --- | --- |
| Saringan | Kombinasi kriteria aktif dari parameter URL `ac`, `kmd`, `rumah`, dan `tersedia` di katalog `/`. |
| Saringan aktif | Keadaan ketika minimal satu dari empat parameter saringan bernilai sah dan mempersempit daftar kamar. |
| Kamar publik | Kamar dengan `isActive === true` dan `verificationStatus === "verified"`, dibaca lewat `listPublicRooms()`. |

## Requirement 1 — Kriteria saringan kamar di katalog

**User story:** Sebagai calon penghuni, saya ingin menyaring daftar kamar di katalog menurut AC, kamar mandi dalam, letak rumah, dan ketersediaan, supaya saya cepat menemukan kamar yang sesuai kebutuhan.

Acceptance criteria:

- **1.1** WHEN saringan AC bernilai `ya`, THE katalog SHALL hanya menampilkan kamar publik dengan `hasAc === true`, dan WHEN bernilai `tidak`, THE katalog SHALL hanya menampilkan kamar publik dengan `hasAc === false`, dan WHEN bernilai semua (tidak dipilih), THE katalog SHALL menampilkan keduanya.
- **1.2** WHEN saringan kamar mandi dalam aktif (`kmd=1`), THE katalog SHALL hanya menampilkan kamar publik yang memiliki fasilitas `private_bathroom` (terbaca melalui `facilityLabel("private_bathroom")` pada bentuk publik kamar; **[turunan F1]**).
- **1.3** WHEN saringan rumah bernilai `depan`, THE katalog SHALL hanya menampilkan kamar publik dengan `houseLocation === "front"`, dan WHEN bernilai `belakang`, THE katalog SHALL hanya menampilkan kamar publik dengan `houseLocation === "back"`, dan WHEN bernilai semua (tidak dipilih), THE katalog SHALL menampilkan keduanya.
- **1.4** WHEN saringan "hanya yang tersedia" aktif (`tersedia=1`), THE katalog SHALL hanya menampilkan kamar publik dengan `shownStatus(status) === "available"`. Kamar berstatus `unconfirmed`, `occupied`, atau nilai status di luar daftar SHALL tidak pernah ditampilkan sebagai cocok (`CLAUDE.md` bagian 7; `public-catalog` R1.5).
- **1.5** WHEN lebih dari satu saringan aktif secara bersamaan, THE katalog SHALL hanya menampilkan kamar publik yang memenuhi seluruh kriteria aktif tersebut (irisan / AND).
- **1.6** THE penyaringan SHALL dijalankan di server memakai sumber data kamar publik yang sama dengan katalog (`listPublicRooms`), sehingga kamar draf dan kamar tidak aktif tidak pernah muncul pada hasil saringan apa pun (`project-foundation` 7.1).
- **1.7** THE hasil saringan SHALL tetap diurutkan menurut urutan baku katalog (`sortCatalogRooms`: tersedia, lalu belum terkonfirmasi, lalu terisi; di dalam tiap kelompok menurut kode kamar; `public-catalog` R1.4).

## Requirement 2 — Parameter URL berbahasa Indonesia dan form GET tanpa JavaScript

**User story:** Sebagai calon penghuni, saya ingin pilihan saringan tersimpan di alamat halaman dan tetap bekerja tanpa JavaScript, supaya saya bisa membagikan atau memuat ulang hasil saringan.

Acceptance criteria:

- **2.1** THE katalog SHALL menyimpan nilai saringan pada parameter URL berbahasa Indonesia: `ac` (`ya` | `tidak`), `kmd` (`1`), `rumah` (`depan` | `belakang`), dan `tersedia` (`1`) (**[turunan F2]**).
- **2.2** THE form saringan SHALL memakai elemen `<form method="get" action="/">` tanpa `"use client"` dan tanpa handler JavaScript untuk menyusun query atau menyaring kamar, sehingga pengiriman form tetap berjalan melalui navigasi GET standar browser.
- **2.3** WHEN pengunjung membuka atau membagikan URL katalog yang memuat parameter saringan sah (misalnya `/?ac=ya&kmd=1&rumah=depan&tersedia=1`), THE katalog SHALL menampilkan hasil saringan yang sama dan menandai kontrol form sesuai parameter aktif di HTML awal dari server.
- **2.4** IF URL memuat parameter yang tidak dikenal (misalnya `asing=1`) atau nilai yang tidak sah atau kosong (misalnya `ac=xyz`, `ac=`, `kmd=99`, `rumah=samping`, `tersedia=ya`), THEN THE katalog SHALL mengabaikannya dengan aman sebagai `"semua"` / tidak aktif, mengembalikan status HTTP 200 tanpa error 500, dan SHALL tidak pernah menampilkan teks mentah parameter tersebut di halaman.
- **2.5** IF suatu parameter muncul berulang di URL (array), THEN THE pembaca parameter SHALL mengambil elemen pertama secara deterministik dan tetap memvalidasinya dengan aturan 2.4 tanpa melempar error (**[turunan F2]**).

## Requirement 3 — Jumlah hasil, hasil kosong, memuat, dan gagal

**User story:** Sebagai calon penghuni, saya ingin melihat berapa kamar yang cocok dan mudah menghapus saringan bila tidak ada yang cocok, tanpa mengira katalog sedang rusak.

Acceptance criteria:

- **3.1** WHILE katalog memiliki minimal satu kamar publik, THE katalog SHALL selalu menampilkan jumlah hasil: `"Menampilkan {n} kamar."` saat tidak ada saringan aktif, dan `"Menampilkan {m} dari {n} kamar."` saat ada saringan aktif (**[turunan F3]**).
- **3.2** IF katalog memiliki minimal satu kamar publik tetapi tidak ada kamar yang cocok dengan saringan aktif, THEN THE katalog SHALL menampilkan teks `"Tidak ada kamar yang cocok"`, jumlah hasil `"Menampilkan 0 dari {n} kamar."`, dan tautan `"Hapus saringan"` menuju `/`, serta SHALL tidak menampilkan pesan kosong katalog (`"Belum ada kamar yang bisa ditampilkan."`).
- **3.3** WHILE saringan aktif, THE form saringan SHALL menampilkan tautan `"Hapus saringan"` menuju `/` untuk menghapus seluruh saringan.
- **3.4** IF katalog memang belum memiliki kamar publik sama sekali (`rooms.length === 0`), THEN THE katalog SHALL tetap menampilkan pesan kosong katalog (`"Belum ada kamar yang bisa ditampilkan."`, `public-catalog` R1.7), dan bila saringan aktif turut menyediakan tautan `"Hapus saringan"` menuju `/` di luar elemen pesan kosong tersebut (**[turunan F3]**).
- **3.5** WHILE daftar kamar sedang dibaca, THE katalog SHALL tetap menampilkan status memuat `Memuat daftar kamar…` dengan `role="status"` (`public-catalog` R1.9).
- **3.6** IF Firestore tidak terjangkau (`SERVICE_UNAVAILABLE`), THEN THE katalog SHALL tetap menampilkan kotak gagal ber-`role="alert"` (`public-catalog` R1.8) dengan tautan `"Muat ulang"` yang mempertahankan parameter saringan aktif (atau `/` bila tanpa saringan; **[turunan F5]**), dan SHALL tidak menampilkan `"Tidak ada kamar yang cocok"` maupun pesan kosong katalog.
- **3.7** WHILE saringan aktif, THE kotak pemberitahuan data simulasi (`public-catalog` R1.12) SHALL tampil hanya apabila ada kamar simulasi di antara hasil yang ditampilkan (**[turunan F4]**).

## Requirement 4 — Bagian yang tidak berubah (invarian)

**User story:** Sebagai pengelola dan pemilik, saya ingin saringan hanya menyaring daftar kamar utama tanpa mengubah tautan bagikan, QR Code, daftar paling banyak ditanyakan, atau halaman lain.

Acceptance criteria:

- **4.1** WHILE parameter saringan aktif di `/`, THE QR Code dan kolom "Tautan katalog" di kartu "Bagikan katalog" SHALL tetap mengarah ke `<PUBLIC_BASE_URL>/` tanpa parameter query (`public-catalog` R4.5, R4.9).
- **4.2** WHILE parameter saringan aktif di `/`, THE bagian "Paling banyak ditanyakan" SHALL tidak ikut tersaring dan tetap menampilkan hasil `getMostAskedRooms()` untuk seluruh kamar publik (`popular-rooms` R1.4).
- **4.3** WHILE parameter saringan aktif di `/`, THE metadata pratinjau katalog (`title`, `description`, `og:image`, `canonical`) SHALL tetap sama dengan katalog tanpa parameter (`project-foundation` 18.12).
- **4.4** WHILE parameter saringan aktif di `/`, THE tautan "Tanya pengelola" SHALL tetap memakai pesan template umum yang sama tanpa parameter saringan (`public-catalog` R3.9).
- **4.5** THE halaman detail `/kamar/[code]`, panel `/pengelola/kamar`, dan dashboard `/pengelola` SHALL tidak diubah oleh spec ini.
- **4.6** WHILE `kost-ml` atau Gemini mati, THE saringan katalog SHALL tetap berfungsi penuh dan tidak pernah memanggil `kost-ml` (`project-foundation` 14.9, 14.10).

## Requirement 5 — Tampilan mobile-first 360 px, aksesibilitas, dan batas teknis

**User story:** Sebagai calon penghuni yang membuka katalog dari HP, saya ingin form saringan nyaman disentuh di layar kecil, berbahasa Indonesia, dan tidak memperlambat halaman.

Acceptance criteria:

- **5.1** THE katalog dengan form saringan (baik tanpa saringan, dengan saringan aktif, maupun hasil kosong) SHALL tampil tanpa gulir mendatar pada lebar 360 px dan 1280 px (`public-catalog` R7.1, R7.2).
- **5.2** THE setiap kontrol form (dropdown, label kotak centang, tombol "Terapkan", dan tautan "Hapus saringan") SHALL memiliki tinggi target sentuh minimal 44 px (`public-catalog` R7.9).
- **5.3** THE seluruh teks antarmuka saringan SHALL berbahasa Indonesia, tanpa emoji (`web/tests/no-emoji.test.ts`), dan hanya memakai token serta pasangan warna yang sudah terdaftar dan terverifikasi di `docs/tampilan.md` (`web/tests/design-tokens.test.ts`).
- **5.4** THE form dan logika saringan SHALL tidak menambah paket atau framework baru ke `web/package.json` maupun `web/package-lock.json`, serta tidak memuat skrip atau isi pihak ketiga (`public-catalog` R6.4).

## Kasus gagal

| Kategori | Kondisi dan penanganan | Kriteria |
| --- | --- | --- |
| Input salah | Parameter query tidak dikenal (`?asing=1`), nilai salah (`?ac=xyz`, `?kmd=99`, `?rumah=samping`, `?tersedia=ya`), nilai kosong (`?ac=&rumah=`), parameter duplikat, atau teks mirip skrip (`<script>`) diabaikan aman menjadi `"semua"` / `false`, status HTTP 200, tanpa memantulkan teks mentah ke HTML. | 2.4, 2.5 |
| Akses tanpa izin | Kamar berstatus `draft` atau `isActive: false` tidak pernah terbaca karena saringan hanya memproses hasil `listPublicRooms()`. Tidak ada endpoint baru dan tidak ada data pengelola yang terbuka. | 1.6, 4.5 |
| Data kosong | (1) Katalog punya kamar publik tetapi 0 cocok saringan: tampil `"Tidak ada kamar yang cocok"` + `"Menampilkan 0 dari {n} kamar."` + `"Hapus saringan"`. (2) Katalog punya 0 kamar publik: tetap tampil `"Belum ada kamar yang bisa ditampilkan."`. | 3.2, 3.4 |
| Layanan luar mati | Firestore mati (`SERVICE_UNAVAILABLE`): tampil `catalog-failed` (`role="alert"`) dengan tautan `"Muat ulang"`, bukan pesan kosong. `kost-ml` atau Gemini mati: saringan tetap berjalan penuh. | 3.6, 4.6 |

## Keterlacakan

| Requirement | Rujukan |
| --- | --- |
| 1 | Rincian pemilik repo 1 Des 2026; `CLAUDE.md` bagian 7; `project-foundation` 7.1, 7.4; `room-management` R11.4; `public-catalog` R1.4, R1.5 |
| 2 | Rincian pemilik repo 1 Des 2026; `CLAUDE.md` bagian 7; `public-catalog` R7.6 |
| 3 | Rincian pemilik repo 1 Des 2026; `CLAUDE.md` bagian 7; `public-catalog` R1.7, R1.8, R1.9, R1.12 |
| 4 | Rincian pemilik repo 1 Des 2026; `public-catalog` R3.9, R4.5, R4.9; `popular-rooms` R1.4; `project-foundation` 14.9, 14.10, 18.12 |
| 5 | Rincian pemilik repo 1 Des 2026; `CLAUDE.md` bagian 4 & 7; `docs/tampilan.md`; `public-catalog` R6.4, R7.1, R7.2, R7.7–R7.9 |

## Asumsi

- **[asumsi]** Empat saringan inti (AC, kamar mandi dalam, letak rumah, hanya yang tersedia) sudah mencukupi kebutuhan katalog Kost Umik Susi (~20 kamar di dua rumah, 4 kamar ber-AC) tanpa menambah kompleksitas pencarian teks atau rentang harga.
- **[asumsi]** Karena jumlah kamar publik sekitar 20 kamar, penyaringan di memori server setelah satu pembacaan `listPublicRooms()` sudah cukup cepat dan menghindari kebutuhan indeks komposit Firestore tambahan.
