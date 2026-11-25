# Requirements — popular-rooms

> **Status:** disetujui pemilik repo, 24 November 2026, dengan jawaban di bagian "Jawaban pemilik repo". Jawaban itu menetapkan format periode di 1.3 dan menambah satu baris cakupan. Design dan tasks disetujui pada 24 November 2026, dan semua 7 task selesai pada tanggal yang sama.
>
> **Pemilik spec:** Darren; tim data (`CLAUDE.md` bagian 3). Slug tetap `popular-rooms`; isinya "Paling banyak ditanyakan" (`project-foundation` design, T13).
>
> **Sumber:**
>
> - `docs/project-plan.md`: tabel indikator (bagian B), sumber daya (bagian D), risiko (bagian E), dan rencana pengujian (bagian F);
> - `CLAUDE.md` bagian 6, 7, 8, dan 9;
> - `docs/keputusan.md`: penyimpangan "Kamar paling diminati" dan "Pencatatan klik WhatsApp", "Akibat untuk pelaporan", keputusan 13 "Aturan seri", dan baris "Paling banyak ditanyakan";
> - `docs/tampilan.md`;
> - requirements, design, dan berkas bukti spec `project-foundation` dan `public-catalog`.
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, dan `SHALL` tetap berbahasa Inggris. Subjek "THE SYSTEM" diganti nama bagian halaman yang diuji.
>
> **Penanda:**
>
> - **[turunan]**: rincian yang saya tetapkan supaya kriteria bisa diuji, tidak berasal dari pemilik repo atau UMKM. Berstatus asumsi sampai dikonfirmasi.
> - **[asumsi]**: dugaan tentang keadaan UMKM atau pemakaian, bukan fakta.
> - **(Jawaban n)**: kriteria ini ditetapkan oleh jawaban pemilik repo nomor n di akhir berkas. Rincian **[turunan]** yang dijawab di sana sudah diterima.
> - "`project-foundation` n.m" dan "`public-catalog` Rn.m" menunjuk kriteria spec lain. Perilaku itu sudah ada dan diuji di sana; spec ini memakainya, tidak menulisnya ulang.
>
> **Hasil uji:** 7 dari 7 task selesai (24 November 2026); semua 32 kriteria lulus dengan data emulator saja (R3.3). Bukti per kriteria ada di `docs/testing/popular-rooms.md`.
>
> **Pelaporan:** indikator "Kamar paling diminati" di Project Plan **tidak diklaim terpenuhi** oleh spec ini. Yang dilaporkan adalah "Paling banyak ditanyakan" beserta sumber dan periodenya (`docs/keputusan.md`, "Akibat untuk pelaporan"; `project-foundation` Requirement 16).

## Cakupan

Termasuk:

- Bagian "Paling banyak ditanyakan" di katalog `/`, di tempat yang disiapkan `public-catalog` (C1).
- Keterangan sumber dan periode, daftar kamar, keadaan kosong, memuat, dan gagal.

Tidak termasuk:

- Aturan hitung klik, jendela 30 hari, aturan seri, dan pembacaan. Semuanya sudah ada di `project-foundation` Requirement 15 dan 16 dan tidak diubah spec ini.
- Tombol WhatsApp dan pengiriman klik (`public-catalog` Requirement 3).
- Jumlah kunjungan dan rasio klik (spec tambahan `interaction-analytics`).
- Tampilan bagian ini di dashboard pengelola. Bagian ini hanya ada di katalog (Jawaban 3).
- Data acuan penyewaan yang diisi pengelola, koleksi `popularRoomReferences`, dan halaman `/pengelola/kamar-diminati`. Ketiganya tidak dipakai lagi (`project-foundation` design).
- Peringkat dari hasil clustering, data simulasi, atau jumlah kamar tersedia (`CLAUDE.md` bagian 9).

## Dibangun di atas spec lain

| Mekanisme | Kriteria | Dipakai spec ini untuk |
| --- | --- | --- |
| `getMostAskedRooms` | `project-foundation` 16.1 sampai 16.9, 16.13; keputusan 13; T9, T47 | Daftar paling banyak tiga kamar, peringkat, jumlah klik, periode, dan ketiga label (`sourceLabel`, `countLabel`, `emptyMessage`). |
| `POST /api/whatsapp-clicks` | `project-foundation` 15.1 sampai 15.11, 15.15 | Asal angka: klik tombol WhatsApp di halaman kamar; klik sesi pengelola tidak dihitung. |
| Tombol WhatsApp | `public-catalog` R3.1 sampai R3.5 | Satu-satunya tempat klik tercatat. Tautan "Tanya pengelola" tidak dicatat (`public-catalog` R3.9). |
| Modul `day` | `project-foundation` T45; istilah "Hari WIB" dan "Jendela 30 hari" | Tanggal awal dan akhir periode. |
| Katalog dan tempat bagian | `public-catalog` R1.10, C1 | Letak bagian di `/`, sesudah daftar kamar dan sebelum "Tanya pengelola". |
| Render saat request tanpa cache | `project-foundation` 17.4, 17.5 | Klik baru terlihat pada permintaan berikutnya. |
| Ketahanan saat `kost-ml` mati | `project-foundation` 14.9, 14.10 | Bagian ini tidak memanggil `kost-ml`. |

## Istilah

| Istilah | Arti |
| --- | --- |
| Bagian ini | Bagian "Paling banyak ditanyakan" di katalog `/`. |
| Hasil | Nilai kembalian `getMostAskedRooms` untuk permintaan itu. |
| Periode | Jendela 30 hari WIB dari hasil (`period.start` sampai `period.end`). |
| Kamar publik, kamar simulasi | Seperti di `project-foundation` dan `public-catalog`. |

## Requirement 1 — Isi bagian

**User story:** Sebagai calon penghuni, saya ingin melihat kamar yang paling sering ditanyakan lewat WhatsApp beserta asal angkanya, supaya saya tahu kamar mana yang sering dicari tanpa mengira angka itu jumlah penyewaan.

Kondisi lulus dari Project Plan:

- bagian B, baris "Kamar paling diminati", diganti pemilik repo menjadi "Paling banyak ditanyakan" (`docs/keputusan.md`, baris "Kamar paling diminati");
- bagian F, baris "Kamar paling diminati": urutan, pembaruan, kondisi data kosong, dan penanganan nilai seri dicek; jumlah klik tidak disebut sebagai jumlah penyewaan.

Acceptance criteria:

- **1.1** THE katalog SHALL menampilkan bagian ini sesudah daftar kamar dan sebelum blok "Tanya pengelola", di tempat komentar C1 di `web/app/(public)/page.tsx`. Komentar itu diganti isi bagian ini. (Jawaban 2)
- **1.2** THE bagian ini SHALL berjudul "Paling banyak ditanyakan" (`project-foundation` 16.10).
- **1.3** THE bagian ini SHALL selalu menampilkan keterangan sumber dari `sourceLabel` ("Jumlah klik tombol WhatsApp di katalog ini") dan periodenya, yaitu tanggal awal dan akhir dalam WIB beserta jumlah harinya, baik daftar berisi maupun kosong (`project-foundation` 16.10). Formatnya "25 Okt–23 Nov 2026 (30 hari, WIB)": tanggal dan bulan singkat, tanda pisah tanpa spasi, tahun di belakang, lalu jumlah hari dan zona waktu dalam kurung. (Jawaban 4)
- **1.4** WHEN hasil berisi kamar, THE bagian ini SHALL menampilkan setiap kamar dari hasil dalam urutan yang sama, tanpa menambah, membuang, atau mengurutkan ulang (`project-foundation` 16.3, 16.13).
- **1.5** THE setiap baris SHALL menampilkan peringkat dari `rank`, kode kamar, tipe, nama bila ada, dan jumlah klik dengan `countLabel`, misalnya "5 klik tombol WhatsApp". Kamar dengan jumlah sama SHALL menampilkan peringkat yang sama (`project-foundation` 16.4).
- **1.6** THE setiap baris SHALL menjadi tautan ke halaman detail `/kamar/{code}` kamar itu. **[turunan]**
- **1.7** THE setiap baris SHALL tidak menampilkan harga, foto, atau status kamar, supaya bagian ini hanya berisi jumlah klik dan tidak menjadi daftar kamar kedua. **[turunan]**

## Requirement 2 — Kata yang dipakai

**User story:** Sebagai pemilik, saya ingin angka ini tidak disebut sebagai penyewaan atau peminatan, karena yang dihitung hanya klik tombol WhatsApp.

Kondisi lulus dari Project Plan: bagian F, baris "Kamar paling diminati" (jumlah klik atau kunjungan tidak disebut sebagai jumlah penyewaan) dan bagian E, baris "Dasar penentuan kamar paling diminati" (ukuran penyewaan tidak diganti jumlah klik).

Acceptance criteria:

- **2.1** THE bagian ini SHALL tidak menyebut jumlah klik sebagai jumlah penyewaan, peminat, kamar terlaris, atau kamar paling diminati (`project-foundation` 16.11; `CLAUDE.md` bagian 7).
- **2.2** THE test bagian ini SHALL memeriksa bahwa teks bagian, termasuk atribut `aria-label` dan `title`, tidak memuat kata "sewa", "penyewa", "peminat", "diminati", "terlaris", "best seller", "favorit", atau "populer", tanpa membedakan huruf besar dan kecil. Daftar katanya **[turunan]**.
- **2.3** THE bagian ini SHALL tidak menulis kalimat yang menyimpulkan ketersediaan atau kualitas kamar dari jumlah klik. **[turunan]**

## Requirement 3 — Belum ada klik

**User story:** Sebagai calon penghuni, saya ingin tahu bahwa daftar kosong berarti belum ada klik, bukan bahwa halaman rusak.

Kondisi lulus dari Project Plan: bagian F, baris "Kamar paling diminati" (kondisi data kosong). Bila data acuannya belum ada, fitur dicatat belum bisa divalidasi, bukan dianggap lulus.

Acceptance criteria:

- **3.1** IF `state` hasil bernilai `empty`, THEN THE bagian ini SHALL menampilkan `emptyMessage` ("Belum ada klik tombol WhatsApp pada periode ini."), tetap dengan judul, keterangan sumber, dan periode, dan tanpa baris kosong (`project-foundation` 16.6, 16.12; keputusan 13).
- **3.2** WHILE katalog tidak punya kamar publik, THE bagian ini SHALL tetap tampil seperti 3.1. **[turunan]**
- **3.3** WHILE belum ada klik nyata di `kost-web` yang di-deploy, THE catatan uji SHALL menyebut bagian ini terbukti hanya dengan data emulator, dan SHALL tidak menulis klik buatan ke proyek sungguhan untuk demo (`CLAUDE.md` bagian 12). **[turunan]**

## Requirement 4 — Memuat dan gagal

**User story:** Sebagai calon penghuni, saya ingin daftar kamar tetap terbaca walaupun bagian ini gagal dimuat.

Kondisi lulus dari Project Plan: bagian B, baris "Aplikasi web online" (status loading, berhasil, dan gagal jelas).

Acceptance criteria:

- **4.1** THE bagian ini SHALL berada di batas Suspense sendiri, terpisah dari daftar kamar, dengan status memuat ber-`role="status"` (`project-foundation` 17.5).
- **4.2** IF `getMostAskedRooms` gagal, misalnya dengan `SERVICE_UNAVAILABLE` karena Firestore tidak terjangkau, THEN THE bagian ini SHALL menampilkan pesan gagal di bagian itu saja, dan SHALL tidak menampilkan `emptyMessage` (`project-foundation` 7.8, 7.9). Teks pesannya **[turunan]**.
- **4.3** IF bagian ini gagal, THEN THE daftar kamar, blok "Tanya pengelola", kartu Lokasi, dan kartu "Bagikan katalog" SHALL tetap tampil bila pembacaannya sendiri berhasil (`public-catalog` R1.10).

## Requirement 5 — Kesegaran dan sumber angka

**User story:** Sebagai pemilik, saya ingin setiap angka bisa ditelusuri ke klik yang tercatat, supaya urutannya bisa dipertanggungjawabkan.

Kondisi lulus dari Project Plan:

- bagian F, baris "Kamar paling diminati": peringkat bisa ditelusuri ke sumber yang benar; urutan dan pembaruannya dicek;
- bagian D, baris "Data acuan kamar paling diminati": peringkat tidak boleh dibuat dari data simulasi, dan hasil clustering tidak boleh disamakan dengan tingkat peminatan.

Acceptance criteria:

- **5.1** WHEN klik baru tercatat lalu katalog dimuat ulang, THE bagian ini SHALL menampilkan jumlah yang sudah memperhitungkan klik itu, tanpa build ulang dan tanpa cache (`project-foundation` 16.7, 17.4).
- **5.2** WHEN sebuah hari keluar dari jendela 30 hari, THE bagian ini SHALL tidak lagi menghitung klik hari itu (`project-foundation` 16.8).
- **5.3** WHILE sebuah kamar draf atau tidak aktif, THE bagian ini SHALL tidak menampilkannya walaupun kamar itu punya klik (`project-foundation` 16.2).
- **5.4** THE klik dari sesi pengelola SHALL tidak menambah angka di bagian ini (`project-foundation` 15.5, 15.15).
- **5.5** THE urutan di bagian ini SHALL tidak berasal dari hasil clustering, data simulasi, atau jumlah kamar tersedia (`project-foundation` 16.9).
- **5.6** WHILE kamar simulasi yang punya klik ada di daftar, THE baris kamar itu SHALL menampilkan label kecil "Simulasi" yang sama dengan kartu katalog (`public-catalog` R6.1). Klik pada kamar simulasi tetap klik nyata, sehingga kamar itu tidak dibuang dari daftar. Aturan `project-foundation` 16.x tidak diubah. (Jawaban 1)
- **5.7** THE test bagian ini SHALL membuktikan, dengan data emulator, bahwa setiap angka di layar sama dengan jumlah `counts.{kode}` dokumen `whatsappClickDays` dalam periode, dan bahwa urutan dan peringkat seri di layar sama dengan hasil (`project-foundation` 16.4, 16.7, 16.13). **[turunan]**

## Requirement 6 — Aturan data

**User story:** Sebagai calon penghuni, saya ingin bagian ini tidak menampilkan apa pun tentang pengunjung lain.

Kondisi lulus dari Project Plan: bagian B, baris "Kamar paling diminati" yang diganti, dan `CLAUDE.md` bagian 7 dan 8.

Acceptance criteria:

- **6.1** THE bagian ini SHALL hanya menampilkan data kamar publik dan jumlah klik per kamar, tanpa data pengunjung, waktu klik, atau data pengelola (`project-foundation` 15.9; `public-catalog` R6.2).
- **6.2** THE bagian ini SHALL tidak memakai Rp600 ribu, dan test spec ini SHALL tidak memakainya sebagai harga kamar uji (`CLAUDE.md` bagian 8).

## Requirement 7 — Tampilan dan ketahanan

**User story:** Sebagai calon penghuni yang membuka katalog dari HP, saya ingin bagian ini terbaca di layar kecil dan tidak memperlambat katalog.

Kondisi lulus dari Project Plan: bagian B, baris "Katalog dan detail kamar" (tampilan responsive) dan baris "Aplikasi web online".

Acceptance criteria:

- **7.1** THE bagian ini SHALL bisa dipakai pada lebar 360 px dan 1280 px tanpa gulir mendatar (`public-catalog` R7.1, R7.2).
- **7.2** THE setiap baris tautan SHALL setinggi minimal 44 px (`public-catalog` R7.9).
- **7.3** THE setiap teks di bagian ini SHALL memenuhi kontras di `docs/tampilan.md` (`public-catalog` R7.7). Pasangan warna baru, bila ada, ditambahkan ke tabel itu.
- **7.4** THE bagian ini SHALL dirender di server (`public-catalog` R7.6), dengan batas tanpa JavaScript yang sama dengan halaman publik lain (`public-catalog` design, "Risks"; `docs/keputusan.md`, baris "Halaman publik di browser tanpa JavaScript").
- **7.5** THE bagian ini SHALL tidak memuat skrip atau isi pihak ketiga (`public-catalog` R6.4).
- **7.6** WHILE `kost-ml` atau Gemini mati, THE bagian ini SHALL tetap berfungsi dan tidak memanggil `kost-ml` (`project-foundation` 14.9, 14.10).
- **7.7** THE susunan bagian ini SHALL ditambahkan ke `docs/tampilan.md`, bagian "Katalog `/`", di fase design, menggantikan baris "Tempat bagian 'Paling banyak ditanyakan' … cukup komentar (C1)".

## Kriteria [layar] `project-foundation` yang dipenuhi spec ini

Daftar dari `docs/testing/project-foundation-bukti.md`, bagian "Dibawa ke spec lain".

| Kriteria `project-foundation` | Kriteria di sini |
| --- | --- |
| 16.10 | 1.2, 1.3, 3.1 |
| 16.11 | 2.1, 2.2 |
| 16.12 | 3.1 |

## Kasus gagal

| Kategori | Kriteria |
| --- | --- |
| Input salah | Tidak ada isian. Body klik yang tidak sah sudah ditolak `project-foundation` 15.3; nilai `counts` yang bukan bilangan bulat positif tidak dijumlahkan (T47). |
| Akses tanpa izin | 5.3 (kamar draf atau tidak aktif tidak tampil), 5.4 (klik pengelola tidak dihitung), 6.1 |
| Data kosong | 3.1 (belum ada klik), 3.2 (tanpa kamar publik) |
| Layanan luar mati | 4.2, 4.3 (Firestore), 7.6 (`kost-ml`) |

## Keterlacakan

| Requirement | Baris Project Plan | Spec lain |
| --- | --- | --- |
| 1 | B "Kamar paling diminati" (diganti); F "Kamar paling diminati" | `project-foundation` 16.1 sampai 16.6, 16.10, 16.13; `public-catalog` R1.10, C1 |
| 2 | F "Kamar paling diminati"; E "Dasar penentuan kamar paling diminati" | `project-foundation` 16.11 |
| 3 | F "Kamar paling diminati" | `project-foundation` 16.6, 16.12 |
| 4 | B "Aplikasi web online" | `project-foundation` 7.8, 7.9, 17.5; `public-catalog` R1.10 |
| 5 | F "Kamar paling diminati"; D "Data acuan kamar paling diminati" | `project-foundation` 15.5, 15.15, 16.2, 16.4, 16.7 sampai 16.9, 16.13 |
| 6 | B "Kamar paling diminati" (diganti) | `project-foundation` 15.9; `public-catalog` R6.2 |
| 7 | B "Katalog dan detail kamar"; B "Aplikasi web online" | `project-foundation` 14.9, 14.10; `public-catalog` R6.4, R7.1, R7.2, R7.6, R7.7, R7.9 |

## Asumsi

- **[asumsi]** UMKM menerima "Paling banyak ditanyakan" sebagai pengganti "kamar paling diminati", dengan angka dari klik tombol WhatsApp (`docs/keputusan.md`, "Akibat untuk pelaporan").
- **[asumsi]** Hitungan klik bisa digelembungkan karena route klik publik dan tidak mengenali pengunjung. Keterangan di layar hanya menyebutnya jumlah klik (`project-foundation` design, "Risks").
- **[asumsi]** Tiga kamar cukup untuk katalog sekitar 20 kamar (`project-foundation` 16.3, **[turunan]** yang sudah diterima).

## Pertanyaan untuk pemilik repo dan UMKM

1. **Kamar simulasi (5.6).** Kamar simulasi yang punya klik: tampil dengan label "Simulasi", atau dikeluarkan dari daftar? Usulan: tampil dengan label, karena kliknya nyata dan kamar itu juga tampil di katalog dengan label yang sama. Hasil `getMostAskedRooms` belum membawa penanda simulasi, jadi design akan menambah satu field pada hasil tanpa mengubah aturan hitung. Mengeluarkannya mengubah aturan `project-foundation` 16.x.
2. **Letak (1.1).** Sesudah daftar kamar dan sebelum blok "Tanya pengelola", sesuai komentar C1: setuju?
3. **Dashboard.** Perlukah bagian ini juga tampil di dashboard pengelola (spec `room-dashboard`), supaya pemilik bisa membacanya lewat pengelola? Usulan bawaan: tidak; bagian ini hanya di katalog, yang juga bisa dibuka pengelola.
4. **Format periode (1.3).** Misalnya "25 Okt sampai 23 Nov 2026 (30 hari, WIB)": setuju?

## Jawaban pemilik repo (24 November 2026)

Nomor 1 sampai 4 mengikuti pertanyaan di atas.

1. Kamar simulasi yang punya klik tetap tampil dengan label "Simulasi". Aturan `project-foundation` tidak diubah (5.6).
2. Setuju: sesudah daftar kamar, sebelum "Tanya pengelola" (1.1).
3. Hanya di katalog, tidak di dashboard (bagian "Cakupan").
4. Format periode: "25 Okt–23 Nov 2026 (30 hari, WIB)" (1.3).
