# Requirements — room-dashboard

> **Status:** disetujui pemilik repo, 24 November 2026, dengan jawaban di bagian "Jawaban pemilik repo". Jawaban itu mengubah contoh teks 1.9 dan menambah satu asumsi. Design dan tasks disetujui pada 24 November 2026, dan semua 7 task selesai pada tanggal yang sama.
>
> **Perubahan 8 Desember 2026, keputusan pemilik repo:** kriteria 1.2, 1.4, 1.5, dan 1.7 diubah oleh `room-management` Requirement 12 dan tidak ditulis ulang di sini. Jumlah total dashboard kini jumlah kamar katalog (aktif dan terverifikasi, sama dengan ketiga kotak; 12.5); draf dan kamar tidak aktif tampil sebagai daftar kode di balik tombol "Tampilkan kamar nonaktif (N)", yang tidak tampil bila N = 0 (12.6); kartu kelengkapan tetap memuat draf dengan label "draf" (12.7); pengingat tanggal tersedia hanya kamar katalog (12.8). Jumlah draf tetap tertulis di bawah kotak jumlah (K16).
>
> **Pemilik spec:** Bondan; tampilan Azim; modul server Fawwaz (`CLAUDE.md` bagian 3).
>
> **Sumber:**
>
> - `docs/project-plan.md`: tabel indikator (bagian B), rencana pengujian (bagian F), dan uraian alur di bawah tabel sumber daya (bagian D);
> - `CLAUDE.md` bagian 1, 7, 8, dan 11;
> - `docs/keputusan.md`: keputusan 6 "Kamar draf di ringkasan dashboard" dan baris "Halaman panel minimal";
> - `docs/tampilan.md`;
> - requirements, design, dan berkas bukti spec `project-foundation`, `admin-auth`, dan `room-management`.
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, dan `SHALL` tetap berbahasa Inggris. Subjek "THE SYSTEM" diganti nama halaman atau bagian halaman yang diuji.
>
> **Penanda:**
>
> - **[turunan]**: rincian yang saya tetapkan supaya kriteria bisa diuji, tidak berasal dari pemilik repo atau UMKM. Berstatus asumsi sampai dikonfirmasi.
> - **[asumsi]**: dugaan tentang keadaan UMKM atau pemakaian, bukan fakta.
> - **(Jawaban n)**: kriteria ini ditetapkan oleh jawaban pemilik repo nomor n di akhir berkas. Rincian **[turunan]** yang dijawab di sana sudah diterima.
> - "`project-foundation` n.m", "`room-management` Rn.m", dan sejenisnya menunjuk kriteria spec lain. Perilaku itu sudah ada dan diuji di sana; spec ini memakainya, tidak menulisnya ulang.
>
> **Hasil uji:** 7 dari 7 task selesai (24 November 2026); semua 31 kriteria lulus (tanpa **[nyata]**). Bukti per kriteria ada di `docs/testing/room-dashboard.md`.

## Cakupan

Termasuk:

- Isi halaman `/pengelola`, yang kini masih halaman minimal dari `project-foundation` task 32 ("Ringkasan kamar akan tampil di sini.").
- Jumlah total kamar aktif, jumlah per status, jumlah draf, dan waktu pembaruan.
- Hubungan angka dashboard dengan kotak jumlah di `/pengelola/kamar` (`room-management` R1.11, K16) dan dengan katalog `/`.
- Status memuat, kosong, dan gagal.

Tidak termasuk:

- "Paling banyak ditanyakan" (spec `popular-rooms`).
- Analitik kunjungan dan rasio klik (spec tambahan `interaction-analytics`).
- Grafik riwayat, ekspor data, laporan berkala, dan notifikasi (`CLAUDE.md` bagian 6: tidak ada notifikasi otomatis).
- Akun untuk pemilik. Hanya pengelola yang login (`CLAUDE.md` bagian 1).
- Mengubah data kamar dari dashboard. Semua perubahan tetap lewat halaman `room-management`.

## Dibangun di atas spec lain

| Mekanisme | Kriteria | Dipakai spec ini untuk |
| --- | --- | --- |
| `listAdminRooms`, `getRoomSummary`, `summarizeRooms` | `project-foundation` 7.7, 7.8, 7.10; keputusan 6 | Satu pembacaan koleksi `rooms`; jumlah total kamar aktif dan jumlah draf. |
| `summarizeCatalogRooms` dan kotak jumlah `RoomCounts` | `room-management` R1.11, K16 | Jumlah per status, hanya untuk kamar yang tampil di katalog; komponen dan warna kotak. |
| `AdminGate` dan `getSession` | `project-foundation` 8.5, 8.8, 8.9, 8.10, 8.19 | Penjagaan halaman panel. |
| Render saat request tanpa cache | `project-foundation` 17.1, 17.2, 17.4, 17.5 | Angka selalu dari data terbaru, dengan batas Suspense. |
| Ketahanan saat `kost-ml` mati | `project-foundation` 14.9, 14.10 | Dashboard tidak memanggil `kost-ml`. |
| Kepala panel dan pengalihan setelah masuk | `admin-auth` R1.6, R2.1, A13 | Pengelola tiba di `/pengelola` setelah masuk; tautan "Kamar" dan "Keluar" di kepala. |
| Format waktu WIB | `web/lib/room-format.ts` (`room-management` R1.2, R4.2) | Waktu pembaruan ditulis dengan format yang sama dengan panel. |

## Istilah

| Istilah | Arti |
| --- | --- |
| Dashboard | Halaman `/pengelola`. |
| Kamar aktif | Kamar dengan `isActive` benar, termasuk draf. |
| Kamar draf | Kamar aktif yang `verificationStatus`-nya bukan `verified`. Tidak tampil di katalog. |
| Kamar katalog | Kamar publik seperti di `project-foundation`, bagian "Istilah": aktif dan terverifikasi. |
| Kamar simulasi | Kamar dengan `dataSource` atau `statusSource` bernilai `simulated` (`project-foundation` 7.5). |
| Kotak jumlah | Tiga kotak "Tersedia", "Belum terkonfirmasi", dan "Terisi" (`room-management` R1.11). |

## Requirement 1 — Isi ringkasan

**User story:** Sebagai pengelola, saya ingin melihat jumlah kamar dan statusnya di satu layar HP, supaya saya bisa menjawab pertanyaan pemilik tanpa menghitung satu per satu.

Kondisi lulus dari Project Plan:

- bagian B, baris "Dashboard ringkasan kamar": jumlah total kamar sama dengan jumlah kamar aktif pada database; jumlah tersedia, terisi, dan belum terkonfirmasi dapat direkonsiliasi dengan daftar kamar;
- bagian B, baris "Pembaruan ketersediaan kamar": status pada katalog dan dashboard sama; data yang belum dikonfirmasi tidak ditampilkan sebagai kamar tersedia.

Acceptance criteria:

- **1.1** WHEN `/pengelola` diminta dengan sesi pengelola yang sah, THE dashboard SHALL menampilkan judul "Ringkasan kamar" **[turunan]** dan isi ringkasan di bawah kepala panel.
- **1.2** THE dashboard SHALL menampilkan jumlah total kamar aktif, termasuk draf, dari `getRoomSummary().total` (`project-foundation` 7.7; keputusan 6). Kamar tidak aktif tidak dihitung.
- **1.3** THE dashboard SHALL menampilkan kotak jumlah yang sama dengan `/pengelola/kamar`: komponen, label, warna, dan kalimat "Kamar yang tampil di katalog." yang sama, dengan angka dari `summarizeCatalogRooms` atas pembacaan `listAdminRooms` yang sama dengan angka lain di halaman itu (`room-management` R1.11, K16). Akibatnya, untuk data yang sama, angka setiap status di katalog, di `/pengelola/kamar`, dan di dashboard sama. (Jawaban 1)
- **1.4** THE dashboard SHALL menampilkan jumlah kamar draf sebagai angka terpisah dari jumlah total dan dari kotak jumlah, dengan keterangan bahwa kamar itu belum tampil di katalog (`project-foundation` 7.10, 7.11; keputusan 6).
- **1.5** THE angka di dashboard SHALL memenuhi: jumlah total sama dengan jumlah ketiga kotak ditambah jumlah draf. (Jawaban 1)
- **1.6** THE dashboard SHALL tidak menampilkan jumlah per status yang ikut menghitung draf (`byStatus` dari `summarizeRooms`), supaya tidak ada dua angka berbeda dengan label status yang sama. Kriteria `project-foundation` 7.7 tetap berlaku sebagai sifat modul `rooms` dan tidak diubah. Draf tidak dirinci per status. (Jawaban 1)
- **1.7** THE dashboard SHALL menampilkan jumlah kamar tidak aktif dalam satu baris terpisah, misalnya "1 kamar tidak aktif, tidak dihitung.", supaya angka bisa dicocokkan dengan bagian "Tidak aktif" di `/pengelola/kamar` (`room-management` R1.1). Bila tidak ada kamar tidak aktif, baris itu tidak tampil. **[turunan]**
- **1.8** WHILE sebuah kamar berstatus `unconfirmed` atau berstatus di luar daftar, THE dashboard SHALL menghitungnya sebagai belum terkonfirmasi, dan SHALL tidak pernah menghitung atau mewarnainya sebagai tersedia (`project-foundation` 7.4; `room-management` R1.4, R1.11).
- **1.9** WHILE ada kamar simulasi di antara kamar yang dihitung, THE dashboard SHALL menulis berapa kamar simulasi yang ikut dihitung, misalnya "Termasuk 2 kamar simulasi.", sebagai teks, supaya data simulasi tidak dibaca sebagai data usaha (`CLAUDE.md` bagian 8). Kamar simulasi tetap ikut dihitung di semua angka. Bila tidak ada, keterangan itu tidak tampil. (Jawaban 3)
- **1.10** THE setiap angka SHALL ditulis sebagai angka dan teks label, tidak hanya warna, dan setiap status SHALL memakai teks, ikon, dan warna statusnya (`docs/tampilan.md`, bagian "Status"; `public-catalog` C4).

## Requirement 2 — Waktu pembaruan

**User story:** Sebagai pengelola, saya ingin tahu seberapa baru angka di dashboard, supaya saya tidak melaporkan keadaan lama ke pemilik.

Kondisi lulus dari Project Plan: bagian B, baris "Dashboard ringkasan kamar" (dashboard menampilkan waktu pembaruan) dan baris "Pembaruan ketersediaan kamar" (setiap perubahan memiliki timestamp pembaruan).

Acceptance criteria:

- **2.1** THE dashboard SHALL menampilkan waktu pembaruan status terakhir, yaitu `statusUpdatedAt` yang paling baru di antara kamar aktif, dalam WIB dengan format waktu lengkap yang sama dengan halaman ubah kamar (`room-management` R4.2). (Jawaban 2)
- **2.2** THE dashboard SHALL menampilkan waktu angka itu dihitung, yaitu saat permintaan dilayani, dalam WIB. Kedua waktu tampil bersama. (Jawaban 2)
- **2.3** IF tidak ada kamar aktif yang punya `statusUpdatedAt`, THEN THE dashboard SHALL menulis bahwa belum ada pembaruan status, bukan tanggal kosong atau tanggal palsu. **[turunan]**

## Requirement 3 — Satu sumber data dan rekonsiliasi

**User story:** Sebagai pengelola, saya ingin angka dashboard selalu cocok dengan daftar kamar dan katalog, supaya pemilik tidak menerima dua angka berbeda untuk hal yang sama.

Kondisi lulus dari Project Plan:

- bagian F, baris "Ketersediaan dan dashboard": angka di katalog, daftar kamar, dan dashboard dibandingkan, termasuk waktu pembaruannya; jumlah total dan rincian status sama dengan data kamar aktif;
- uraian di bawah tabel bagian D: "Dashboard memakai sumber inventaris yang sama".

Acceptance criteria:

- **3.1** THE dashboard SHALL menghitung semua angkanya dari satu pembacaan `listAdminRooms` per permintaan, dengan fungsi yang sama dengan `/pengelola/kamar` (`project-foundation` 7.7; `CLAUDE.md` bagian 7: dashboard dan katalog memakai sumber data kamar yang sama).
  - Catatan `panel-figma-v4` R7.9 (K8, 11 Desember 2026): yang dimaksud "semua angkanya" adalah angka kamar (kotak jumlah status, total, dan butir kamar di "Perlu perhatian"), tetap dari satu pembacaan `listAdminRooms`. Beranda v4 juga membaca data lain secara paralel dengan pembacaan kamar: catatan perawatan, entri FAQ, profil kost, klik WhatsApp, dan "Paling banyak ditanyakan". Setiap bacaan tambahan punya tampilan gagal sendiri dan tidak pernah mengubah atau menjatuhkan angka kamar.
- **3.2** THE dashboard SHALL tidak memakai koleksi ringkasan, cache, atau endpoint JSON tersendiri (`project-foundation` 17.4). **[turunan]**
- **3.3** WHEN pengelola menyimpan perubahan kamar lalu membuka atau memuat ulang dashboard, THE dashboard SHALL menampilkan angka baru tanpa build ulang (`project-foundation` 17.1, 17.2).
- **3.4** WHEN data emulator yang sama dibuka di dashboard, `/pengelola/kamar`, dan `/`, THE test Playwright SHALL membuktikan:
  - setiap kotak dashboard sama dengan kotak yang sama di `/pengelola/kamar`, dan sama dengan jumlah kartu status itu di katalog;
  - jumlah total dikurangi jumlah draf sama dengan jumlah kartu di katalog (`project-foundation` 7.10);
  - jumlah draf sama dengan jumlah baris "Belum tampil di katalog" di `/pengelola/kamar` (`room-management` R1.12);
  - jumlah tidak aktif sama dengan jumlah baris di bagian "Tidak aktif".

  Data uji memuat setidaknya satu kamar draf berstatus tersedia dan satu kamar draf berstatus terisi, supaya perbedaan 1.6 terbukti tidak muncul di layar. **[turunan]**
- **3.5** THE dashboard SHALL menautkan ke `/pengelola/kamar` dan ke katalog `/`, masing-masing sebagai tautan mandiri. **[turunan]**

## Requirement 4 — Akses

**User story:** Sebagai pengelola, saya ingin ringkasan kamar hanya terbuka untuk saya, karena di dalamnya ada kamar draf yang belum boleh dilihat umum.

Kondisi lulus dari Project Plan: bagian B, baris "Login dan logout pengelola" (pengunjung tidak dapat mengakses halaman pengelolaan tanpa autentikasi).

Acceptance criteria:

- **4.1** IF `/pengelola` diminta tanpa sesi pengelola yang sah, THEN THE `kost-web` SHALL mengalihkan ke `/pengelola/masuk` sebelum membaca data kamar apa pun (`project-foundation` 8.5, 8.10).
- **4.2** IF sesi tidak bisa diperiksa, THEN THE dashboard SHALL menampilkan halaman gagal tanpa angka apa pun (`project-foundation` 8.9).
- **4.3** THE dashboard, termasuk halaman gagalnya, SHALL dikirim dengan `Cache-Control` yang memuat `no-store` (`project-foundation` 8.19).
- **4.4** THE dashboard SHALL tidak menampilkan data penghuni, email pengelola, atau data pengunjung (`CLAUDE.md` bagian 8).
- **4.5** THE dashboard SHALL tidak punya versi publik, tautan berbagi, atau ekspor. Pemilik membaca ringkasan lewat pengelola **[asumsi]**.

## Requirement 5 — Status memuat, kosong, dan gagal

**User story:** Sebagai pengelola, saya ingin tahu kapan angka masih dimuat, belum ada, atau gagal dibaca, supaya saya tidak salah membaca angka 0.

Kondisi lulus dari Project Plan: bagian B, baris "Aplikasi web online" (status loading, berhasil, dan gagal jelas) dan bagian B, baris "Dashboard ringkasan kamar".

Acceptance criteria:

- **5.1** WHILE data kamar dibaca, THE dashboard SHALL menampilkan status memuat dengan `role="status"` (`project-foundation` 17.5).
- **5.2** WHEN belum ada kamar aktif, THE dashboard SHALL menampilkan angka 0, keterangan bahwa belum ada kamar, dan tautan ke `/pengelola/kamar/baru` (`room-management` R1.5). **[turunan]**
- **5.3** IF Firestore tidak terjangkau, THEN THE dashboard SHALL menampilkan pesan gagal dengan ajakan mencoba lagi dan tautan muat ulang, dan SHALL tidak menampilkan angka 0 atau keterangan "belum ada kamar" (`project-foundation` 7.8, 7.9).

## Requirement 6 — Tampilan dan ketahanan

**User story:** Sebagai pengelola yang membuka panel dari HP, saya ingin dashboard terbaca di layar kecil dan tetap berjalan saat chatbot mati.

Kondisi lulus dari Project Plan: bagian B, baris "Dashboard ringkasan kamar" (dashboard responsive) dan baris "Aplikasi web online".

Acceptance criteria:

- **6.1** THE dashboard SHALL bisa dipakai pada lebar 360 px tanpa gulir mendatar (`CLAUDE.md` bagian 7), dan juga pada 1280 px, karena indikator menyebut tampilan responsive. **[turunan]** untuk lebar 1280 px.
- **6.2** THE setiap tautan dan tombol mandiri di dashboard SHALL setinggi minimal 44 px (`docs/tampilan.md`, bagian "Bentuk").
- **6.3** THE setiap teks di dashboard SHALL punya kontras minimal 4,5:1 terhadap latarnya, dengan pasangan warna dari tabel "Pasangan warna" di `docs/tampilan.md`. Pasangan baru, bila ada, ditambahkan ke tabel itu dan diuji `web/tests/design-tokens.test.ts`.
- **6.4** THE dashboard SHALL memakai kepala panel yang sudah ada (`admin-auth` A13) dan kolom isi paling lebar 480 px (`public-catalog` C15). Susunannya ditambahkan ke `docs/tampilan.md` di fase design.
- **6.5** WHILE `kost-ml` atau Gemini mati, THE dashboard SHALL tetap berfungsi dan tidak memanggil `kost-ml` (`project-foundation` 14.9, 14.10).

## Kriteria [layar] `project-foundation` yang dipenuhi spec ini

Daftar dari `docs/testing/project-foundation-bukti.md`, bagian "Dibawa ke spec lain".

| Kriteria `project-foundation` | Kriteria di sini |
| --- | --- |
| 7.9 (bagian dashboard) | 5.3 |
| 7.11 | 1.4 |
| 14.10 (bagian dashboard) | 6.5 |

## Kasus gagal

| Kategori | Kriteria |
| --- | --- |
| Input salah | Tidak ada isian; halaman hanya membaca. Status di luar daftar: 1.8. |
| Akses tanpa izin | 4.1, 4.2, 4.3 |
| Data kosong | 5.2 (tanpa kamar), 2.3 (tanpa waktu status), 1.7 dan 1.9 (baris yang tidak tampil bila nol) |
| Layanan luar mati | 5.3 (Firestore), 4.2 (Firebase Authentication), 6.5 (`kost-ml`) |

## Keterlacakan

| Requirement | Baris Project Plan | Spec lain |
| --- | --- | --- |
| 1 | B "Dashboard ringkasan kamar"; B "Pembaruan ketersediaan kamar" | `project-foundation` 7.4, 7.7, 7.10, 7.11; `room-management` R1.4, R1.11 |
| 2 | B "Dashboard ringkasan kamar"; B "Pembaruan ketersediaan kamar" | `project-foundation` 6.13; `room-management` R4.2 |
| 3 | F "Ketersediaan dan dashboard"; uraian bagian D | `project-foundation` 7.7, 7.10, 17.1, 17.2, 17.4 |
| 4 | B "Login dan logout pengelola" | `project-foundation` 8.5, 8.9, 8.10, 8.19 |
| 5 | B "Aplikasi web online" | `project-foundation` 7.8, 7.9, 17.5 |
| 6 | B "Dashboard ringkasan kamar"; B "Aplikasi web online" | `project-foundation` 14.9, 14.10 |

## Asumsi

- **[asumsi]** Pemilik membaca ringkasan dari HP pengelola atau dari penjelasan pengelola, tanpa akun sendiri.
- **[asumsi]** Jumlah kamar sekitar 20 (`CLAUDE.md` bagian 1), sehingga satu pembacaan seluruh koleksi per permintaan cukup (`project-foundation` design, "sumber data bersama").
- **[asumsi]** Pemilik membutuhkan jumlah per status dan jumlah draf, bukan riwayat atau grafik.
- **[asumsi]** Rincian per rumah (depan dan belakang) atau per AC tidak diperlukan. Belum ditanyakan ke UMKM; ditanyakan nanti lewat pemilik repo (Jawaban 4).

## Pertanyaan untuk pemilik repo dan UMKM

1. **Hubungan dengan kotak jumlah K16 (1.3, 1.5, 1.6).** Usulan: dashboard memakai kotak jumlah yang sama dengan `/pengelola/kamar`, yaitu hanya kamar yang tampil di katalog. Di bawahnya ada jumlah draf dan jumlah total kamar aktif, dengan total = ketiga kotak + draf. Jumlah per status yang ikut menghitung draf tidak ditampilkan di layar mana pun, dan `project-foundation` 7.7 tidak diubah. Setuju? Alternatifnya, jumlah draf dirinci per status ("2 draf: 1 tersedia, 1 terisi") di bawah kotak.
2. **Waktu pembaruan (2.1, 2.2).** Yang ditampilkan: waktu pembaruan status terakhir, waktu angka dihitung, atau keduanya? Usulan: keduanya.
3. **Kamar simulasi (1.9).** Kamar simulasi ikut dihitung dengan keterangan jumlahnya, atau dikeluarkan dari semua angka dashboard? Usulan: ikut dihitung dengan keterangan, karena kamar itu juga tampil di katalog dan di kotak jumlah panel.
4. **Untuk UMKM, lewat pemilik repo.** Perlukah rincian per rumah (depan dan belakang) atau per AC? Usulan bawaan: tidak ada, karena tidak diminta Project Plan.

## Jawaban pemilik repo (24 November 2026)

Nomor 1 sampai 4 mengikuti pertanyaan di atas.

1. Setuju: kotak jumlah K16, dengan fungsi dan komponen yang sama dengan `/pengelola/kamar`, ditambah jumlah total kamar aktif dan jumlah draf. `project-foundation` 7.7 tidak diubah. Draf tidak dirinci per status (1.3, 1.5, 1.6).
2. Keduanya tampil: waktu pembaruan status terakhir dan waktu angka dihitung (2.1, 2.2).
3. Kamar simulasi ikut dihitung, dengan keterangan jumlahnya, misalnya "termasuk 2 kamar simulasi" (1.9).
4. Tanpa rincian per rumah atau per AC. **[asumsi]**; ditanyakan ke UMKM nanti (bagian "Asumsi").
