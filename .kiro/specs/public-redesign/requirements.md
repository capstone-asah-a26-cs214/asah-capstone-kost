# Requirements — public-redesign

> **Status:** disetujui pemilik repo, 9 Desember 2026, bersama `design.md` dan `tasks.md`: Q1–Q3 sesuai usulan (Q3 dengan tautan footer putih bergaris bawah yang kontrasnya diuji), PD1–PD13 disetujui, dan satu tambahan (kelompok `"Letak belum dicatat"`, R4.8).
>
> **Pemilik spec:** Pemilik repo (`CLAUDE.md` bagian 1 dan 3).
>
> **Sumber:**
>
> - Prompt pemilik repo, 9 Desember 2026 (Fase A): rombakan total tampilan halaman publik (`/`, `/kamar/{code}`, `/biaya-dan-aturan`, widget chat). Tata letak, anatomi kartu, hierarki, tipografi, ritme spasi, dan penyajian tiap bagian boleh berubah seluruhnya; isi dan fitur tetap.
> - Prompt pemilik repo, 9 Desember 2026 (Fase B): memilih **Arah 2 "Papan petunjuk"** (mockup `F:\kost-scratch\redesign\arah-2.html`, di luar repo; laporan Fase A di `F:\kost-scratch\log-1690-redesign-fase-a.txt`) beserta sembilan keputusan yang dikutip di kriteria di bawah ("Keputusan Kn").
> - `CLAUDE.md` bagian 7, `docs/tampilan.md`, `docs/testing/lighthouse.md` bagian 8, spec `public-refresh`.
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, `WHERE`, dan `SHALL` tetap berbahasa Inggris.
>
> **Penanda:**
>
> - **Keputusan Kn**: keputusan pemilik repo nomor n di prompt Fase B.
> - **[turunan PDn]**: rincian yang tidak disebut pemilik repo, ditetapkan di `design.md` supaya bisa dikerjakan dan diuji. Berstatus asumsi sampai disetujui.
> - **Qn**: pertanyaan untuk pemilik repo (bagian akhir berkas).

## Cakupan

Termasuk:

- Tampilan katalog `/`, halaman kamar `/kamar/{code}`, halaman `/biaya-dan-aturan`, dan widget chat mengambang di ketiga halaman itu, mengikuti Arah 2 "Papan petunjuk": papan rambu biru tua, tiap rumah sebagai satu jalur berwarna, tiap kamar sebagai satu pemberhentian di jalur itu, tombol aksen kuning bertepi tinta.
- Token warna yang ditimpa khusus halaman publik, token bersama baru untuk papan dan jalur, aturan tautan dan penanda fokus baru, tampilan baru status "belum terkonfirmasi" di halaman publik, dan huruf Atkinson Hyperlegible khusus halaman publik.
- Satu fungsi murni baru untuk mengelompokkan daftar kamar per rumah. Tanpa data, field, atau endpoint baru.
- Pembaruan `docs/tampilan.md`, `docs/keputusan.md`, `web/tests/design-tokens.test.ts`, test unit dan e2e yang terdampak, 13 tangkapan layar di `docs/testing/responsive-public/`, catatan uji `docs/testing/public-redesign.md`, `docs/testing/lighthouse.md`, dan `docs/STATUS.md`.

Tidak termasuk:

- Halaman pengelola (`/pengelola/**`, `/pengelola/masuk`), poster A4, kartu bagikan, ikon situs (`web/app/icon.svg`), dan halaman error akar (`app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx`): tampilan, token, dan hurufnya tidak berubah.
- Fitur, endpoint, koleksi, field, atau alur baru. Tidak ada perubahan `docs/api-contract.md`.
- Pustaka, framework, atau paket npm baru. Huruf dimuat lewat `next/font/google`, bagian dari `next` yang sudah terpasang.
- Foto kamar atau gedung buatan atau olahan AI.
- Perubahan teks yang dikunci pemilik repo: keterangan footer "Harga dan ketersediaan bisa berubah. Pastikan ke pengelola sebelum datang.", teks privasi chatbot (`CHAT_PRIVACY_SHORT_NOTICE`, `CHAT_PRIVACY_NOTICE`), label data simulasi, serta isi dan perilaku tombol WhatsApp (`CLAUDE.md` bagian 7).
- Metadata pratinjau tautan, URL kanonis, JSON-LD, `VisitTracker`, pencatatan klik WhatsApp, dan cara kerja `POST /api/chat`.
- Deploy.

## Requirement 1 — Papan pembuka dan mirror test

**User story:** Sebagai calon penghuni yang membuka katalog di HP, saya ingin layar pertama langsung memberi tahu kost apa ini, untuk siapa, dan apa yang bisa saya lakukan, supaya saya tidak perlu menggulir untuk memutuskan.

Acceptance criteria:

- **1.1** WHEN `/` dibuka pada lebar `360x800`, THE layar pertama SHALL memuat papan pembuka berlatar `sign` berisi H1, satu paragraf, daftar fakta, dan satu tombol aksen, semuanya berakhir di atas `800 px` tanpa menggulir.
- **1.2** THE H1 SHALL tetap mengikuti profil kost seperti `public-refresh` R1.1 dan R1.3 (`"Kost putra dekat kampus UPN Surabaya"`, `"Kost putri …"`, atau `"Kost dekat kampus UPN Surabaya"` untuk campur, profil kosong, profil gagal dibaca, atau `gender` tidak sah).
- **1.3** THE H1, paragraf, dan daftar fakta SHALL ada di HTML pertama dengan nilai akhirnya, tanpa ruang cadangan, dan tetap tampil lengkap tanpa JavaScript (`public-refresh` R1.1a, R1.9, R1.12 tetap berlaku).
- **1.4** THE daftar fakta SHALL memuat butir yang sama dengan sekarang (jumlah kamar tersedia bila N > 0, listrik termasuk harga kamar dengan satu tautan ke `/biaya-dan-aturan` bila profil berkata termasuk, ada kamar ber-AC, rumah depan dan belakang), masing-masing dengan piktogram ikon garis di kotak `surface` **[turunan PD1]**. Butir yang datanya tidak ada tidak dirender.
- **1.5** THE tombol aksen pembuka SHALL berlabel `"Lihat kamar tersedia"` dan mengarah ke `/?tersedia=1#kamar` bila ada kamar tersedia, atau berlabel `"Lihat semua kamar"` dan mengarah ke `#kamar` bila tidak ada atau data kamar gagal dibaca (Keputusan K4).
- **1.6** WHERE lebar layar `>= 768 px`, THE papan pembuka SHALL juga memuat tombol garis `"Tanya pengelola"` berlatar `surface` (`wa.me` pesan umum).
- **1.7** THE tombol aksen pembuka SHALL menumpang separuh di tepi bawah papan (lapisan depan), dengan bayangan halus **[turunan PD2]**.
- **1.8** THE papan pembuka SHALL tidak memuat label kecil di atas judul, animasi masuk, atau gambar dekoratif rumah; SVG rumah dan token `backdrop` dari `public-refresh` dihapus.
- **1.9** IF data kamar gagal dibaca, THEN THE papan pembuka SHALL tetap tampil dengan H1, paragraf, butir dari profil, dan tombol `"Lihat semua kamar"`, tanpa butir jumlah kamar.

## Requirement 2 — Warna, aksen, tautan, dan fokus

**User story:** Sebagai calon penghuni, saya ingin satu warna yang jelas menandai tindakan utama dan tautan yang selalu terbaca, supaya saya tahu apa yang bisa ditekan.

Acceptance criteria:

- **2.1** THE kuning `#F5B700` (token `accent` di halaman publik) SHALL hanya dipakai sebagai latar tombol aksen, dengan teks `ink` dan tepi `ink` 2 px. Kuning tidak dipakai untuk teks, ikon, garis, status, harga, atau tautan (Keputusan K1).
- **2.2** WHILE halaman publik digulir per tinggi layar di 5 ukuran (`360x800`, `768x1024`, `1024x768`, `1280x800`, `1920x1080`), THE halaman SHALL tidak pernah menampilkan lebih dari satu tombol atau tautan berlatar aksen yang terlihat dalam satu layar. Panel chat yang terbuka dihitung sebagai satu layar.
- **2.3** THE tautan di halaman publik SHALL berwarna `ink` dengan garis bawah (di atas papan `sign`: putih dengan garis bawah), bukan warna aksen. Aturan ini ditulis di `docs/tampilan.md` sebagai aturan halaman publik, menggantikan "aksen untuk tautan", bukan sebagai pengecualian (Keputusan K3).
- **2.4** THE penanda fokus keyboard di halaman publik SHALL berupa garis 2–3 px `ink` dengan jarak 2 px; di atas papan `sign` dan bilah WhatsApp biru berupa garis putih. Penanda fokus tidak memakai kuning, karena kuning terhadap latar halaman hanya 1,65:1.
- **2.5** THE token yang ditimpa khusus halaman publik SHALL ditulis sekali di `PUBLIC_THEME_OVERRIDES` (`web/lib/public-theme.ts`), dipasang di `web/app/(public)/layout.tsx` seperti `public-refresh`, dan dicatat di tabel "Token timpaan halaman publik" `docs/tampilan.md`; Nila diganti palet Arah 2 (Keputusan K6).
- **2.6** THE `web/tests/design-tokens.test.ts` SHALL membuktikan isi tabel timpaan sama persis dengan `PUBLIC_THEME_OVERRIDES`, setiap pasangan di "Pasangan warna halaman publik" memenuhi minimumnya (teks 4,5:1, batas komponen 3:1) dengan kontras hitungan yang benar, dan pasangan wajib Arah 2 ada (Keputusan K3).
- **2.7** THE test SHALL gagal bila sebuah komponen halaman publik memakai `text-accent`, `hover:text-accent-hover`, atau teks `surface`/putih di atas latar aksen.
- **2.2a** WHERE lebar layar `>= 1024 px`, THE tombol `"Tanya pengelola"` di blok `"Ada pertanyaan?"` katalog SHALL berupa tombol garis berlatar `surface` (teks `ink`, tepi `control-line` 2 px, hover tepi `ink`), sehingga satu-satunya latar aksen katalog Desktop adalah tombol papan pembuka. WHERE lebar `< 1024 px`, tombol itu tetap berlatar aksen bertepi `ink`. Blok `"Masih ada pertanyaan lain?"` di `/biaya-dan-aturan` tetap berlatar aksen di semua ukuran (R8.4). (Keputusan pemilik repo, 10 Desember 2026, atas temuan Task 4: tombol papan yang menumpang di tepi bawah papan turun cukup jauh sehingga di `1920x1080` dengan 3 kamar layar terakhir memuat dua latar aksen.)
- **2.8** WHEN halaman pengelola dibuka, THE warna, tautan, dan penanda fokusnya SHALL tetap memakai nilai "Token warna" (teal), tanpa perubahan.

## Requirement 3 — Status "belum terkonfirmasi" di halaman publik

**User story:** Sebagai calon penghuni, saya ingin status kamar yang belum pasti tidak terlihat seperti tombol atau tindakan, supaya saya tidak salah mengira kamar itu tersedia.

Acceptance criteria:

- **3.1** THE status "belum terkonfirmasi" di halaman publik SHALL tidak berwarna kuning lagi (Keputusan K1). Tampilannya: pil berlatar abu-abu muda `#EEF0F2`, teks dan ikon `#3D4654`, garis putus-putus 1,5 px `#6B7480`, ikon lingkaran info, dan teks `"Belum terkonfirmasi"` **[turunan PD3]**.
- **3.2** THE pasangan warna status itu SHALL memenuhi teks `#3D4654` di atas `#EEF0F2` 8,35:1, garis `#6B7480` terhadap latarnya 4,14:1, terhadap `surface` 4,74:1, dan terhadap latar halaman 4,32:1 (hitungan; dibuktikan test token).
- **3.3** THE status itu SHALL tetap berbeda dari "tersedia" dan "terisi" lewat teks, ikon, dan bentuk garis, bukan hanya warna, dan tidak pernah memakai ikon centang, warna tersedia, atau label "Tersedia" (`public-catalog` R1.5, R7.11).
- **3.4** THE warna baru SHALL berlaku hanya di halaman publik, lewat timpaan token `unconfirmed-bg`, `unconfirmed-line`, dan `unconfirmed-ink`; komponen `StatusPill` tidak berubah dan panel tetap kuning.

## Requirement 4 — Jalur rumah

**User story:** Sebagai calon penghuni, saya ingin melihat kamar dikelompokkan per rumah seperti jalur di papan petunjuk, supaya saya cepat tahu kamar mana di rumah depan dan mana di rumah belakang.

Acceptance criteria:

- **4.1** THE daftar `"Semua kamar"` SHALL dikelompokkan per rumah: kelompok `"Rumah depan"` lalu `"Rumah belakang"`. Di dalam tiap kelompok urutannya tetap tersedia, belum terkonfirmasi, lalu terisi, kemudian kode kamar (Keputusan K4; `sortCatalogRooms`).
- **4.2** THE warna jalur SHALL menjadi token bersama baru `route-front` `#0F6E8C` (rumah depan) dan `route-back` `#B4441A` (rumah belakang) (Keputusan K2).
- **4.3** THE nama rumah SHALL selalu tertulis: di kepala setiap jalur (sebagai judul `h3` kelompok) dan di baris setiap kamar. Warna jalur tidak pernah menjadi satu-satunya pembeda; kedua warna hampir sama terangnya (1,04:1 satu sama lain), jadi pembacanya adalah teks (Keputusan K2).
- **4.4** THE kontras jalur SHALL memenuhi: teks putih di atas `route-front` 5,79:1 dan di atas `route-back` 5,55:1; garis jalur terhadap latar halaman 5,28:1 dan 5,07:1; terhadap `surface` 5,79:1 dan 5,55:1 (hitungan; dibuktikan test token).
- **4.5** WHEN saringan `"Rumah"` diisi `Depan` atau `Belakang`, THE daftar SHALL hanya menampilkan jalur rumah itu, dengan kepala jalurnya tetap tertulis; saringan lain (`Pendingin`, `Kamar mandi dalam`, `Hanya yang tersedia`) tetap bekerja seperti sekarang lewat form GET tanpa JavaScript (Keputusan K4).
- **4.6** IF sebuah jalur tidak berisi kamar setelah disaring, THEN THE jalur itu SHALL tidak dirender. IF semua jalur kosong, THEN THE keadaan kosong saringan yang ada SHALL tampil.
- **4.7** THE jumlah hasil (`"Menampilkan N kamar"`) dan keterangan urutan SHALL tetap ada, dengan keterangan urutan menyebut bahwa urutan berlaku di tiap rumah.
- **4.8** THE pengelompokan SHALL tidak menghilangkan kamar. IF sebuah kamar publik punya `houseLocation` kosong atau bukan `front`/`back` (data lama), THEN THE kamar itu SHALL tampil di kelompok `"Letak belum dicatat"` di urutan terakhir, dengan urutan status yang sama, dan barisnya menulis `"Letak belum dicatat"` sebagai letak. IF tidak ada kamar seperti itu, THEN THE kelompok itu SHALL tidak dirender. Jumlah kamar di semua kelompok SHALL sama dengan jumlah kamar sesudah disaring (tambahan pemilik repo, 9 Desember 2026).

## Requirement 5 — Huruf

**User story:** Sebagai calon penghuni yang membaca di HP di luar ruangan, saya ingin huruf yang mudah dibaca, supaya kode kamar dan harga tidak salah terbaca.

Acceptance criteria:

- **5.1** THE halaman publik SHALL memakai Atkinson Hyperlegible (berat 400 dan 700) lewat `next/font/google`, menggantikan Plus Jakarta Sans hanya di halaman publik; halaman pengelola tetap Plus Jakarta Sans (Keputusan K5).
- **5.2** THE berkas huruf SHALL disajikan dari `kost-web` (`/_next/static/media/`), sehingga browser tidak meminta apa pun ke Google (`public-catalog` R7.10).
- **5.3** WHEN halaman publik dibuka, THE browser SHALL tidak mengunduh berkas huruf Plus Jakarta Sans; WHEN halaman pengelola dibuka, THE HTML, CSS, dan teks halaman itu SHALL hanya memakai dan memuat lebih dulu Plus Jakarta Sans **[turunan PD4, direvisi saat Task 3]**. Catatan revisi (10 Desember 2026, temuan Task 3): halaman pengelola yang bertaut ke katalog (misalnya "Kembali ke katalog" di `/pengelola/masuk`) melakukan prefetch halaman katalog, dan prefetch itu membawa pramuat huruf Atkinson; unduhan spekulatif itu tidak dihitung. Halaman error akar (`app/error.tsx`, `app/not-found.tsx`, `app/global-error.tsx`) tidak memuat `next/font` lagi dan memakai sans-serif sistem, karena Next.js 16.4.6 menyertakan batas error akar di setiap route sehingga huruf yang dimuat di sana ikut diunduh di semua halaman publik.
- **5.4** THE lisensi Atkinson Hyperlegible SHALL diperiksa dari sumbernya dan dicatat (nama lisensi, sumber, tanggal) di `docs/tampilan.md` bagian "Huruf" dan di catatan uji, seperti Plus Jakarta Sans di `public-catalog` task 4a (Keputusan K5).
- **5.5** IF berkas huruf belum termuat, THEN THE teks SHALL tampil dengan huruf sans-serif sistem (`display: "swap"`) tanpa teks tersembunyi.

## Requirement 6 — Susunan katalog dan baris kamar

**User story:** Sebagai calon penghuni, saya ingin daftar kamar yang mudah dipindai baris demi baris, dengan harga di tempat yang sama di setiap baris.

Acceptance criteria:

- **6.1** THE setiap kamar di daftar SHALL tampil sebagai satu baris yang seluruhnya satu tautan ke halaman kamar, digantung pada garis jalur dengan penanda pemberhentian, berisi: foto (atau foto pengganti), pelat kode kamar (`sign` dengan teks putih), pil status, tipe kamar dengan label `"Simulasi"` bila perlu, harga `"per bulan"`, baris letak rumah, AC, luas bila ada, dan tanggal pendek, tanggal tersedia bila ada (aturan `catalog-reach`), serta paling banyak empat fasilitas lalu `"dan {n} lainnya"`. Tipe dan nama kamar di baris dipisah koma (`"Tipe, Nama"`), sama dengan PD8 (pemilik repo, 10 Desember 2026); H1 halaman kamar tetap membaca `" · "` untuk pembaca layar saja (C20).
- **6.2** THE harga di baris SHALL berwarna `ink`; WHERE lebar `>= 768 px`, harga rata kanan di kolom terakhir baris.
- **6.3** THE saringan SHALL tetap form GET tanpa JavaScript: di HP diringkas dalam `<details>` `"Saring"` / `"Saring · N"` dengan chip saringan aktif yang dapat dihapus; WHERE lebar `>= 768 px`, satu bilah horizontal di atas daftar (bukan panel samping). Pilihan terpilih berlatar `ink`; tombol `"Terapkan"` berlatar `ink`.
- **6.4** WHERE lebar `>= 1024 px`, THE katalog SHALL memakai dua kolom: daftar (sekitar 8/12) dan kolom samping menempel (sekitar 4/12) berisi `"Paling banyak ditanyakan"` dan `"Ada pertanyaan?"`; di bawahnya pita `"Lokasi"` dan `"Bagikan katalog"` **[turunan PD5]** (Q2).
- **6.5** WHERE lebar `< 1024 px`, THE urutan SHALL: papan pembuka, pemberitahuan simulasi (bila ada), daftar, `"Paling banyak ditanyakan"`, `"Ada pertanyaan?"`, `"Lokasi"`, `"Bagikan katalog"`, footer.
- **6.6** THE setiap panel informasi (`"Paling banyak ditanyakan"`, `"Ada pertanyaan?"`, `"Lokasi"`, `"Bagikan katalog"`) SHALL berkepala satu piktogram dan judul; isi, sumber, periode, keadaan kosong, dan keadaan gagalnya tetap sama.
- **6.7** THE footer SHALL berlatar papan `sign` dengan teks terang, memuat teks yang sama dengan sekarang **[turunan PD6]** (Q3); nama kost dan alamat dipisah koma, sama dengan PD8 (pemilik repo, 10 Desember 2026). Tautan di footer, bila ada, SHALL putih bergaris bawah; kontras teks dan tautan footer terhadap `sign` diuji (`design-tokens.test.ts` untuk pasangan, e2e untuk warna terhitung) (jawaban Q3).
- **6.8** WHILE daftar kamar dimuat, THE status memuat SHALL tetap memesan tinggi seperti sekarang (`docs/tampilan.md`, "Status memuat"), di tempat daftar pada susunan baru; IF daftar gagal dibaca, THEN THE pesan gagal yang ada SHALL tampil di tempat daftar.
- **6.9** THE bagian `"Kamar lain yang mirip"` dan `"Kamar yang masih tersedia"` (`catalog-reach`) SHALL memakai anatomi baris yang sama.

## Requirement 7 — Halaman kamar

**User story:** Sebagai calon penghuni yang membuka tautan satu kamar, saya ingin langsung melihat kode, harga, dan status kamar itu, lalu fotonya, supaya saya bisa memutuskan untuk bertanya.

Acceptance criteria:

- **7.1** WHERE lebar `< 1024 px`, THE halaman kamar SHALL dibuka dengan tautan `"Semua kamar"`, lalu papan `sign` berisi label simulasi (bila ada), pelat kode kamar besar bergaris putih, tipe, H1, harga besar per bulan, pil status, dan tanggal diperbarui, lalu galeri, petak fakta, `"Fasilitas kamar"`, `"Lokasi"`, `"Bagikan kamar ini"`, bagian kamar mirip, dan bilah WhatsApp menempel di bawah layar **[turunan PD7]**.
- **7.2** THE petak fakta (`Letak`, `Pendingin`, `Kamar mandi`, dan `Ukuran` bila terisi) SHALL berupa baris berpiktogram di kartu `surface`.
- **7.3** THE bilah WhatsApp menempel (`< 1024 px`) SHALL berlatar `sign` dengan harga dan status berteks terang dan satu tombol aksen kuning `"Tanya lewat WhatsApp"`.
- **7.4** WHERE lebar `>= 1024 px`, THE halaman kamar SHALL memakai dua kolom: kiri galeri dengan thumbnail, petak fakta, `"Fasilitas kamar"`, `"Lokasi"`, dan `"Bagikan kamar ini"`; kanan hanya papan `sign` menempel saat digulir berisi data kamar, tombol aksen `"Tanya kamar ini lewat WhatsApp"`, dan tombol garis terang `"Tanya chatbot soal kamar ini"` (bila chatbot aktif). Petak fakta dan `"Bagikan kamar ini"` pindah dari kolom kanan ke kolom kiri atas keputusan pemilik repo, 10 Desember 2026, supaya launcher tidak menutupi keduanya (R13.8). Di bawah 1024 px susunan tidak berubah.
- **7.5** THE halaman kamar SHALL tetap memuat tepat satu tautan `wa.me` kamar di `<main>`, dan launcher chat tidak pernah menutupi tombol WhatsApp.
- **7.6** IF kamar tidak ditemukan atau gagal dibaca, THEN THE tampilan gagal yang ada SHALL tampil dengan gaya Arah 2, dengan tautan kembali ke katalog.
- **7.7** WHILE launcher chat tampil di halaman kamar, THE kontrol galeri (tombol foto sebelumnya dan berikutnya, titik indikator, penghitung `"k / N"`, baris thumbnail) SHALL tidak bertumpuk dengan launcher pada lebar 360, 768, dan 1024 px, baik di layar pertama maupun saat galeri berada di bagian bawah layar (pemilik repo, 10 Desember 2026, sesudah verifikasi Task 11).
- **7.8** THE judul kartu `"Fasilitas kamar"`, `"Lokasi"`, dan `"Bagikan kamar ini"` di halaman kamar SHALL berkepala satu piktogram dan judul seperti panel katalog (R6.6), supaya seragam (pemilik repo, 10 Desember 2026).

## Requirement 8 — `/biaya-dan-aturan`

**User story:** Sebagai calon penghuni, saya ingin membaca biaya dan aturan kost dengan gaya yang sama dengan katalog, supaya halaman itu terasa bagian dari satu situs.

Halaman ini belum ada di mockup; wireframenya dirancang di `design.md` 6.6 (Keputusan K8).

Acceptance criteria:

- **8.1** THE halaman SHALL dibuka dengan tautan `"Kembali ke katalog kamar"` (`ink`, bergaris bawah), lalu papan `sign` ringkas berisi keterangan `"Informasi umum, Kost Umik Susi"` dan H1 yang sama dengan sekarang **[turunan PD8]**.
- **8.2** THE navigasi topik SHALL berupa deretan tautan bergaris `control-line` setinggi minimal 44 px, menempel di Desktop seperti sekarang.
- **8.3** THE setiap topik SHALL tampil sebagai panel `surface` berkepala piktogram dan judul topik, berisi pasangan pertanyaan dan jawaban yang sama dengan sekarang.
- **8.4** THE blok `"Masih ada pertanyaan lain?"` SHALL memuat satu tombol aksen `"Tanya pengelola"` dan satu tombol garis `"Lihat semua kamar"`; itu satu-satunya latar aksen di layar tersebut.
- **8.5** IF FAQ gagal dibaca atau kosong, THEN THE keadaan gagal dan kosong yang ada SHALL tampil dengan gaya Arah 2.

## Requirement 9 — Widget chat

**User story:** Sebagai calon penghuni, saya ingin widget chat terlihat bagian dari papan petunjuk dan tidak bersaing dengan tombol utama.

Panel chat belum lengkap di mockup; wireframenya dirancang di `design.md` 6.7 (Keputusan K8).

Acceptance criteria:

- **9.1** THE launcher SHALL berlatar `sign` dengan tepi putih 2 px dan ikon atau teks putih, dengan ukuran, letak, dan perilaku yang sama dengan sekarang (pil `"Tanya chatbot"` di Desktop, bulat di HP dan Tablet, naik di atas bilah WhatsApp di halaman kamar `< 1024 px`).
- **9.2** THE kepala panel SHALL berlatar `sign` dengan judul putih, tautan `"Chat pengelola"` putih bergaris bawah, dan tombol tutup bergaris terang setinggi 44 px.
- **9.3** THE gelembung pengguna SHALL berlatar `sign` dengan teks putih; gelembung chatbot berlatar `surface` bergaris `card-line`; pil pertanyaan berupa tombol bergaris `control-line` bersudut 6 px setinggi minimal 44 px.
- **9.4** THE tombol kirim SHALL berlatar `ink` dengan ikon putih, sehingga panel terbuka tidak menambah latar aksen **[turunan PD9]** (Q1). Ini menggantikan aturan `public-refresh` "satu-satunya latar aksen di panel terbuka adalah tombol kirim".
- **9.5** THE teks privasi, label, perilaku, batas pesan, dan keadaan error widget SHALL tidak berubah; tautan `"Info"` berwarna `ink` bergaris bawah.
- **9.6** IF `ML_BASE_URL` kosong atau JavaScript mati, THEN THE launcher dan panel SHALL tidak dirender, seperti sekarang.

## Requirement 10 — Satu gerak

**User story:** Sebagai calon penghuni, saya ingin halaman tenang, dengan satu gerak yang membantu saya tahu sedang membaca rumah yang mana.

Acceptance criteria:

- **10.1** THE satu-satunya gerak yang tidak dipicu pengguna di halaman publik SHALL berupa garis jalur yang tergambar mengikuti gulir daftar kamarnya (CSS `animation-timeline: view()`, hanya `transform`) (Keputusan K7).
- **10.2** WHILE `prefers-reduced-motion: reduce` aktif, THE garis jalur SHALL diam dan tergambar penuh.
- **10.3** WHERE browser tidak mendukung `animation-timeline`, THE garis jalur SHALL diam dan tergambar penuh.
- **10.4** THE elemen lain SHALL tidak diberi animasi gulir atau animasi masuk; perubahan warna hover dan fokus tetap boleh.
- **10.5** THE gerak SHALL tidak menggeser tata letak (CLS tidak naik).

## Requirement 11 — Yang tetap sama

**User story:** Sebagai pemilik repo, saya ingin rombakan ini hanya mengubah tampilan, supaya aturan bisnis dan data tidak ikut berubah.

Acceptance criteria:

- **11.1** THE isi tombol WhatsApp, pesan templatenya, tautan kamar di baris terakhir, dan pencatatan klik SHALL tidak berubah (`CLAUDE.md` bagian 7).
- **11.2** THE teks yang dikunci (footer, privasi chatbot, label simulasi) SHALL tidak berubah.
- **11.3** THE metadata pratinjau, URL kanonis, JSON-LD, sitemap, dan `VisitTracker` SHALL tidak berubah.
- **11.4** THE halaman pengelola, poster A4, kartu bagikan dari panel, ikon situs, dan halaman error akar SHALL tidak berubah (kecuali huruf halaman error akar, yang kini sans-serif sistem, R5.3); keterbatasan ini dicatat di `docs/tampilan.md` dan `design.md` (Keputusan K6).
- **11.5** THE pemberitahuan dan label data simulasi SHALL tetap tampil dengan token simulasi yang ada.

## Requirement 12 — Batas mutu

**User story:** Sebagai pemilik repo, saya ingin rombakan ini terbukti lewat uji, dengan penurunan apa pun dilaporkan.

Acceptance criteria:

- **12.1** THE halaman publik SHALL lulus uji di `360 px` tanpa gulir mendatar, dan di 5 ukuran halaman publik (`docs/tampilan.md` "Arah").
- **12.2** THE setiap tautan dan tombol mandiri SHALL punya target sentuh minimal 44 px; titik galeri HP tetap `24 × 44 px` seperti yang sudah diterima.
- **12.3** THE setiap layar publik SHALL tetap menampilkan status memuat, berhasil, dan gagal (`CLAUDE.md` bagian 7).
- **12.4** THE test e2e dan `data-testid` SHALL boleh disesuaikan dengan susunan baru, dengan syarat setiap hal yang diuji sebelumnya tetap diuji secara setara; daftar padanannya dicatat di `design.md` dan catatan uji (Keputusan K9).
- **12.5** WHEN implementasi selesai, THE Lighthouse lokal SHALL diukur dengan cara `docs/testing/lighthouse.md` bagian 1 untuk `/` (profil kosong dan `putra` + `termasuk`), `/kamar/CONTOH-01`, dan `/biaya-dan-aturan`, HP dan desktop, lalu dibandingkan dengan dasar `docs/testing/lighthouse.md` bagian 8.
- **12.6** IF sebuah skor turun dari dasar, THEN THE penyebabnya SHALL diperbaiki dan diukur ulang; bila tidak bisa diperbaiki dalam cakupan spec ini, penurunan itu dilaporkan apa adanya ke pemilik repo sebelum spec ditutup. Median Performance HP `/` profil kosong 99 (`docs/testing/lighthouse.md` bagian 9) diterima pemilik repo seperti dicatat (10 Desember 2026).
- **12.7** WHEN implementasi selesai, THE skill `/web-design-guidelines` SHALL dijalankan pada komponen publik yang berubah, temuan Title Case dilewati (huruf kapital gaya kalimat bahasa Indonesia), dan temuan lain dilaporkan ke pemilik repo sebelum spec ditutup (Keputusan K9).
- **12.8** THE setiap task yang menyentuh `web` SHALL baru dicentang setelah `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` lulus dengan log di `F:\kost-scratch\` (`CLAUDE.md` bagian 2).
- **12.9** WHEN test e2e `responsive-public.spec.ts:541` gagal goyah (panel chat tidak muncul dalam 5 detik sesudah klik `header-chatbot-button` di `/`), THE penyebabnya SHALL dibuktikan dengan jejak Playwright atau log, bukan dengan menaikkan timeout atau menambah retry. IF penyebabnya klik sebelum hidrasi yang hilang, THEN THE usulan perbaikan perilaku SHALL dilaporkan ke pemilik repo dan perilakunya SHALL tidak diubah sebelum disetujui; temuannya dilaporkan bersama Lighthouse dan `/web-design-guidelines` (pemilik repo, 10 Desember 2026).

## Requirement 13 — Perbaikan sesudah laporan Task 12

**User story:** Sebagai calon penghuni, saya ingin setiap tombol chatbot bekerja walaupun halaman belum selesai dimuat, dan halaman bisa dipakai dengan keyboard, pembaca layar, dan setelan kurangi gerak.

Sumber: keputusan pemilik repo atas laporan Task 12, 10 Desember 2026 (temuan `:541`, `/web-design-guidelines`, dan pengamatan).

Acceptance criteria:

- **13.1** IF tombol `"Tanya chatbot"` sekunder (kepala `>= 768 px`, kartu `"Ada pertanyaan?"` di HP, atau halaman kamar) ditekan sebelum widget chat siap, THEN THE permintaan itu SHALL disimpan dan panel SHALL terbuka satu kali begitu widget siap. Beberapa tekanan sebelum siap menjadi satu pembukaan; panel tidak terbuka dua kali dan pemanasan tidak dikirim dua kali. Test yang mengeklik segera sesudah halaman dimuat SHALL lulus 20/20 tanpa menaikkan timeout atau menambah retry.
- **13.2** WHILE `prefers-reduced-motion: reduce` aktif, THE perpindahan foto galeri lewat tombol sebelumnya, berikutnya, atau titik SHALL melompat tanpa gulir halus.
- **13.3** WHEN jawaban chatbot datang, THE teks jawaban itu SHALL diumumkan lewat wilayah `aria-live="polite"`.
- **13.4** WHEN fokus keyboard berpindah ke elemen di halaman publik, THE elemen itu SHALL tidak tertutup kepala menempel (`< 768 px`) atau bilah WhatsApp menempel (`< 1024 px`), dan tidak tersembunyi seluruhnya oleh launcher. Diuji dengan tombol Tab di 360x800 dan 768x1024 pada `/`, `/kamar/CONTOH-01`, dan `/biaya-dan-aturan`.
- **13.5** THE daftar pesan chat yang bergulir SHALL memakai `overscroll-behavior: contain`, supaya guliran di panel tidak menular ke halaman.
- **13.6** THE setiap halaman publik SHALL dibuka dengan tautan `"Lewati ke isi utama"` sebagai elemen fokus pertama, tersembunyi sampai difokus, yang memindahkan fokus ke `<main>`.
- **13.7** Temuan kecil, masing-masing dikerjakan bila kecil; yang tidak kecil dicatat sebagai keterbatasan di `design.md` 12:
  - `textarea` chat SHALL punya `name` dan `autocomplete="off"`;
  - tautan merek di kepala SHALL punya keadaan hover;
  - halaman publik SHALL memuat `<meta name="theme-color">`; halaman pengelola tidak berubah (R11.4);
  - halaman publik SHALL mengatur `touch-action: manipulation` pada kontrol dan warna sorot ketuk (`-webkit-tap-highlight-color`) dengan sengaja.
- **13.8** WHILE launcher chat tampil di halaman kamar pada 1024x768 dan 1280x800, THE petak fakta dan kontrol di area dua kolom SHALL tidak bertumpuk dengan launcher pada posisi gulir mana pun (pengaman seperti R7.7). Keterbatasan: baris selebar halaman di bawah area dua kolom (`"Kamar lain yang mirip"`) melintas di bawah launcher saat digulir, seperti di katalog.

## Pertanyaan untuk pemilik repo

Dijawab pemilik repo, 9 Desember 2026: Q1 `ink`, Q2 pita bawah, Q3 papan biru dengan tautan footer putih bergaris bawah yang kontrasnya diuji. Teks pertanyaan asli:

- **Q1 — Tombol kirim chat:** usulan `ink` (panel terbuka tanpa latar aksen, karena tombol pembuka kuning bisa terlihat di sampingnya di Desktop). Alternatif: kuning bertepi `ink`, dengan risiko dua aksen dalam satu layar di Desktop saat panel terbuka di atas pembuka (R9.4, PD9).
- **Q2 — Letak kartu Lokasi:** usulan pindah dari samping pembuka (Desktop, sekarang) ke pita bawah bersama `"Bagikan katalog"`, mengikuti mockup (R6.4, PD5).
- **Q3 — Footer:** usulan berlatar papan biru `sign`, mengikuti mockup (R6.7, PD6).
