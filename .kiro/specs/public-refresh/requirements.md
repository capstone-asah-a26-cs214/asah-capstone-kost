# Requirements — public-refresh

> **Status:** disetujui pemilik repo sekaligus (`requirements.md`, `design.md`, `tasks.md`), 9 Desember 2026, dengan catatan: Q1 Nila untuk halaman publik, Q2 tetap satu huruf, Q3 satu tautan di butir listrik, judul mengikuti jenis kost (R1.1, R1.3), dan token timpaan halaman publik dicatat sebagai tabel tersendiri yang diuji (R2.6, R2.7). Revisi ini sudah memuat catatan itu.
>
> **Revisi 1 (pemilik repo, 9 Desember 2026, sesudah Task 10):** judul dan fakta pembuka tidak boleh dimuat belakangan; profil kost dibaca bersama data kamar di server sehingga keduanya ada di HTML pertama, dan ruang kosong yang dipesan dihapus (R1.1a, R1.9, R1.12 baru); Lighthouse `/` diukur juga dengan profil terisi (R7.1a baru). Task 11 dan 12 di `tasks.md`.
>
> **Pemilik spec:** Pemilik repo (`CLAUDE.md` bagian 1 dan 3).
>
> **Sumber:**
>
> - Prompt pemilik repo, 9 Desember 2026: merombak **tampilan** halaman publik (`/`, `/kamar/{code}`, `/biaya-dan-aturan`, widget chat) dengan empat prinsip dari dua video rujukan: mirror test, aturan stabilo 60-30-10, lapisan depan-tengah-belakang, dan gerak yang punya tugas.
> - `docs/tampilan.md`, `CLAUDE.md` bagian 7, `docs/testing/lighthouse.md`.
> - Bacaan arahan desain saja: skill ScrollCraft (`SKILL.md`, `references/hero-depth.md`, `references/taste.md`) dan skill frontend-design. Aturan repo selalu menang; pertentangannya dicatat di `design.md`, bagian "Pertentangan skill dengan repo".
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, `WHERE`, dan `SHALL` tetap berbahasa Inggris.
>
> **Penanda:**
>
> - **[turunan PUn]**: rincian yang tidak disebut pemilik repo, ditetapkan di `design.md` supaya bisa dikerjakan dan diuji. Berstatus asumsi sampai disetujui.
> - **Qn**: keputusan pemilik repo saat menyetujui spec ini (bagian akhir berkas).

## Cakupan

Termasuk:

- Tampilan katalog `/`, halaman kamar `/kamar/{code}`, halaman `/biaya-dan-aturan`, dan widget chat mengambang di ketiga halaman itu.
- Pembacaan dua isian profil kost yang sudah ada (`gender`, `electricityIncluded`) untuk ditampilkan di layar pertama `/`. Ini keputusan baru: sampai sekarang profil kost tidak pernah tampil di halaman publik (`web/lib/server/kost-profile.ts`).
- Token warna yang ditimpa khusus halaman publik, satu token baru untuk bidang lapisan belakang, ilustrasi SVG di kode, dan animasi CSS bergulir (scroll-driven). Huruf tetap satu keluarga, Plus Jakarta Sans (jawaban Q2).
- Pembaruan `docs/tampilan.md`, `docs/keputusan.md`, `web/tests/design-tokens.test.ts`, e2e yang terdampak, 13 tangkapan layar di `docs/testing/responsive-public/`, dan `docs/STATUS.md`.

Tidak termasuk:

- Halaman pengelola (`/pengelola/**`, `/pengelola/masuk`): tampilan, token, dan perilakunya tidak berubah.
- Fitur, endpoint, koleksi, field, atau alur baru. Tidak ada perubahan `docs/api-contract.md`.
- Pustaka, framework, atau paket npm baru. Alat dari skill ScrollCraft (skrip `scripts/`, `engine/`, `playwright-core` terpisah, ffmpeg) tidak dipakai, dan tidak ada folder `scrollcraft/` atau berkas skill di repo.
- Foto kamar atau gedung buatan atau olahan AI, gambar dari layanan generatif (kie.ai), API key, video, dan urutan bingkai sebagai latar.
- Perubahan teks yang dikunci pemilik repo: keterangan footer "Harga dan ketersediaan bisa berubah. Pastikan ke pengelola sebelum datang.", teks privasi chatbot (`CHAT_PRIVACY_SHORT_NOTICE`, `CHAT_PRIVACY_NOTICE`), label data simulasi, serta isi dan perilaku tombol WhatsApp (`CLAUDE.md` bagian 7).
- Metadata pratinjau tautan, URL kanonis, JSON-LD, `VisitTracker`, pencatatan klik WhatsApp, dan cara kerja `POST /api/chat`.
- Deploy.

## Requirement 1 — Mirror test di layar pertama `/`

**User story:** Sebagai calon penghuni yang baru membuka katalog di HP, saya ingin langsung tahu kost ini untuk siapa, apa yang saya dapat, dan satu langkah berikutnya, tanpa menggulir.

Acceptance criteria:

- **1.1** THE pembuka katalog `/` SHALL menampilkan H1 yang mengikuti isian profil `gender` (koreksi pemilik repo, 9 Desember 2026):
  - WHEN `gender` bernilai `putra`, THE H1 SHALL berbunyi `"Kost putra dekat kampus UPN Surabaya"`;
  - WHEN `gender` bernilai `putri`, THE H1 SHALL berbunyi `"Kost putri dekat kampus UPN Surabaya"`;
  - WHEN `gender` bernilai `campur`, THE H1 SHALL berbunyi `"Kost dekat kampus UPN Surabaya"`.
- **1.1a** THE H1, satu paragraf paling banyak 20 kata, tombol utama, dan daftar fakta SHALL dirender di server dan SHALL sudah ada dengan nilai akhirnya di HTML pertama yang dikirim untuk `/` (bukan fallback yang diganti lewat streaming), tanpa animasi masuk. Dengan JavaScript mati, judul dan fakta tetap terlihat. (Revisi 1, pemilik repo, 9 Desember 2026; menggantikan judul cadangan yang diganti saat profil tiba.)
- **1.2** THE pembuka SHALL menampilkan daftar fakta (`<ul>`) yang hanya berisi butir berikut, dalam urutan ini, masing-masing hanya bila syaratnya terpenuhi (jenis kost tidak diulang di daftar, karena sudah ada di H1):
  1. `"N kamar tersedia"` bila N > 0, dihitung dari data katalog yang sama dengan kisi kamar (`loadPublicRooms`), dengan teks, ikon centang, dan warna status tersedia;
  2. `"Listrik termasuk harga kamar"` bila `electricityIncluded` bernilai `termasuk`, disertai tepat satu tautan `"Lihat biaya & aturan kost"` ke `/biaya-dan-aturan` (jawaban Q3);
  3. `"Ada kamar ber-AC"` bila ada kamar katalog ber-AC;
  4. `"Rumah depan & belakang"` bila keduanya ada di katalog.
- **1.2a** WHILE butir listrik tampil, THE pembuka SHALL tidak menampilkan tautan lain ke `/biaya-dan-aturan`, sehingga pembuka memuat paling banyak satu tautan ke halaman itu. IF butir listrik tidak tampil, THEN THE tautan FAQ pembuka yang sudah ada (`kost-faq` R3.4, hanya bila ada FAQ terverifikasi) SHALL tetap seperti sekarang.
- **1.3** IF profil kost belum dibuat, gagal dibaca, atau `gender` tidak sah, THEN THE H1 SHALL berbunyi `"Kost dekat kampus UPN Surabaya"`, tanpa pesan error dan tanpa menebak jenis kost.
- **1.4** IF `electricityIncluded` bernilai `tidak` atau `tidak_diketahui`, atau profil tidak terbaca, THEN THE pembuka SHALL tidak menampilkan butir listrik dalam bentuk apa pun.
- **1.5** THE kode dan teks layar SHALL tidak memuat keterangan biaya alat listrik berdaya tinggi. Keterangan itu hanya dicapai lewat tautan ke `/biaya-dan-aturan` (isi FAQ diatur pengelola).
- **1.6** THE pembuka SHALL tidak menampilkan fakta apa pun di luar data kamar katalog dan dua isian profil (`gender` di H1, `electricityIncluded` di butir listrik). Tidak ada angka, jarak, atau klaim baru.
- **1.7** THE pembuka SHALL menampilkan tepat satu tombol utama di semua ukuran layar, termasuk HP:
  - `"Lihat kamar tersedia"` ke `/?tersedia=1#kamar` bila N > 0;
  - `"Lihat semua kamar"` ke `#kamar` bila N = 0, katalog kosong, atau data kamar gagal dimuat. **[turunan PU3]**
- **1.8** THE tautan `"Tanya pengelola"` di pembuka (Tablet dan Desktop) SHALL tetap ada sebagai tombol sekunder bergaris, tanpa warna aksen.
- **1.9** THE pembuka SHALL tidak memesan ruang kosong untuk judul atau daftar fakta: tinggi judul mengikuti jumlah barisnya, dan tinggi daftar mengikuti butir yang tampil. IF profil kost gagal dibaca, THEN THE pembuka SHALL memakai judul `"Kost dekat kampus UPN Surabaya"` dan tidak menampilkan butir dari profil (listrik), tanpa ruang tersisa; butir dari data kamar tetap mengikuti 1.2. IF tidak ada butir yang tampil, THEN THE daftar SHALL tidak dirender. CLS terburuk `/` SHALL tetap di bawah 0,1. (Revisi 1, pemilik repo, 9 Desember 2026; menggantikan ruang cadangan 166 px dan `min-h-[2lh]`.)
- **1.10** IF `WHATSAPP_NUMBER` kosong, `ML_BASE_URL` kosong, atau `kost-ml` mati, THEN THE pembuka SHALL tetap tampil lengkap seperti 1.1–1.7.
- **1.11** WHEN pengelola menyimpan profil kost, THE katalog `/` SHALL menampilkan nilai baru pada permintaan berikutnya (`CLAUDE.md` bagian 7, "Setelah pengelola menyimpan, halaman terkait langsung diperbarui").
- **1.12** WHEN `/` diminta, THE server SHALL membaca profil kost dan data kamar katalog bersamaan (satu `Promise.all`) sebelum mengirim HTML, dan daftar kamar serta pembuka SHALL memakai hasil baca data kamar yang sama dalam satu permintaan (`loadPublicRooms`, cache per permintaan). IF Firestore tidak terjangkau, THEN THE halaman SHALL tetap dijawab paling lambat setelah batas baca Firestore yang sudah ada (`FIRESTORE_READ_TIMEOUT_MS`, 10 detik), dengan judul cadangan, tanpa butir fakta, tombol `"Lihat semua kamar"`, dan pesan gagal daftar kamar yang sudah ada. (Revisi 1, pemilik repo, 9 Desember 2026.)

## Requirement 2 — Aksen 60-30-10 (aturan stabilo)

**User story:** Sebagai calon penghuni, saya ingin satu hal yang jelas harus saya tekan di setiap layar, dan saya ingin status "tersedia" tidak tertukar dengan tombol.

Acceptance criteria:

- **2.1** THE halaman publik SHALL memakai warna dengan porsi kira-kira 60% latar (`page`/Kapur), 30% struktur (`surface`, `ink`, garis), dan 10% aksen. Porsi ini adalah arahan desain, bukan angka yang diukur; yang diuji adalah 2.2–2.5.
- **2.2** WHILE halaman publik digulir per tinggi layar di 5 ukuran (`360x800`, `768x1024`, `1024x768`, `1280x800`, `1920x1080`), THE halaman SHALL tidak pernah menampilkan lebih dari satu tombol atau tautan berlatar aksen yang terlihat dalam satu layar. Panel chat yang terbuka dihitung sebagai satu layar.
- **2.3** THE warna aksen SHALL hanya dipakai untuk: latar tombol utama, teks tautan, dan penanda fokus. Harga, ikon dekoratif, centang fasilitas, pilihan saringan, thumbnail galeri aktif, gelembung pesan pengguna, launcher chat, logo kepala, dan blok bagian SHALL tidak memakai aksen. Daftar per berkas ada di `design.md`, "Pemakaian aksen sebelum dan sesudah".
- **2.4** THE status tersedia SHALL tetap berupa teks, ikon centang, dan warna (`available-bg` / `available-ink`), dan rona warnanya SHALL berbeda dari aksen halaman publik (hijau terhadap nila). Status terisi dan belum terkonfirmasi tidak berubah.
- **2.5** THE perubahan warna SHALL berlaku hanya di halaman publik. Token yang dipakai halaman pengelola SHALL tetap bernilai sama, dan e2e panel yang memeriksa warna (`rooms-panel.spec.ts`, `sign-out.spec.ts`) tetap lulus tanpa diubah.
- **2.6** THE token yang ditimpa di `web/app/(public)/layout.tsx` SHALL tercatat sebagai tabel tersendiri "Token timpaan halaman publik" di `docs/tampilan.md`, dan `web/tests/design-tokens.test.ts` SHALL membuktikan bahwa nilai timpaan yang dipakai layout sama persis dengan tabel itu, tidak lebih dan tidak kurang (koreksi pemilik repo, 9 Desember 2026).
- **2.7** THE setiap pasangan warna halaman publik SHALL tercatat di tabel tersendiri "Pasangan warna halaman publik" di `docs/tampilan.md`, dengan nilai token publik (timpaan bila ada, selain itu nilai "Token warna"), dan `web/tests/design-tokens.test.ts` SHALL membuktikan setiap pasangan memenuhi minimumnya (4,5:1 teks, 3:1 batas komponen) dan kolom kontras hitungannya benar sampai dua desimal. Pasangan itu SHALL mencakup paling sedikit: teks `ink`, `ink-2`, `ink-3`, dan error di atas latar publik; tautan Nila (`accent` timpaan) dan Nila hover di atas latar publik, `surface`, dan bidang lapisan belakang; teks `surface` di atas tombol Nila; serta garis isian dan penanda fokus di atas latar publik.

## Requirement 3 — Lapisan depan, tengah, belakang

**User story:** Sebagai calon penghuni, saya ingin halaman terasa punya kedalaman dan rapi, tanpa mengorbankan keterbacaan.

Acceptance criteria:

- **3.1** THE pembuka `/` SHALL punya lapisan belakang berupa ilustrasi vektor (SVG di kode) dua rumah kost di atas bidang warna `backdrop` (Langit), bertanda `aria-hidden="true"`, tanpa teks di dalam gambar.
- **3.2** THE ilustrasi SHALL berupa gambaran sederhana dua rumah (satu di depan, satu di belakang), bukan denah, bukan tampak asli, dan bukan foto. Jumlah kamar, nomor rumah, atau bentuk bangunan asli tidak digambarkan. Tidak ada teks di layar yang menyebutnya sebagai gambar gedung asli.
- **3.3** THE lapisan tengah SHALL berisi judul, paragraf, dan daftar fakta, dan teksnya SHALL tidak pernah berada di atas garis ilustrasi (kontras teks diukur terhadap bidang polos `page` atau `backdrop`).
- **3.4** THE lapisan depan SHALL berupa tombol utama, dengan bayangan halus (berjarak dan blur, warna bayangan dari `ink`, tanpa cahaya berwarna). Di halaman kamar, lapisan depan adalah tombol WhatsApp.
- **3.5** THE kartu kamar SHALL menampilkan pelat kode kamar yang menembus tepi bawah foto (setengah di foto, setengah di badan kartu). Ini satu-satunya elemen yang menembus tepi bagian. Kode tetap terbaca sebagai teks, dan `data-code` serta `data-testid="room-card"` tidak berubah. **[turunan PU5]**
- **3.6** WHILE viewport `>= 1024 px`, THE kartu Lokasi di kolom kanan pembuka SHALL menutupi sebagian ilustrasi rumah (oklusi), tanpa menutupi teks.
- **3.7** THE teks di balik lapisan depan (diizinkan pemilik repo untuk `>= 1024 px`) SHALL tidak dipakai, karena judul harus terbaca utuh (`hero-depth.md`: "Do not sacrifice comprehension"). **[turunan PU6]**
- **3.8** IF ilustrasi gagal dirender atau CSS belum termuat, THEN THE pembuka SHALL tetap terbaca lengkap; ilustrasi tidak memesan ruang yang menggeser isi.

## Requirement 4 — Gerak yang punya tugas

**User story:** Sebagai calon penghuni, saya ingin gerak yang menunjukkan kedalaman tanpa mengganggu, dan saya yang memilih gerak dikurangi tidak mau ada gerak sama sekali.

Acceptance criteria:

- **4.1** THE halaman publik SHALL punya paling banyak satu elemen yang bergerak karena digulir per layar. Satu-satunya yang bergerak adalah ilustrasi lapisan belakang di pembuka `/`, yang bergeser pelan saat halaman digulir (CSS `animation-timeline`, hanya `transform`).
- **4.2** THE gerak SHALL ditulis dengan CSS biasa di `web/app/globals.css`, tanpa pustaka baru, tanpa JavaScript gulir, tanpa video, dan tanpa urutan bingkai.
- **4.3** WHILE `prefers-reduced-motion: reduce` aktif, THE ilustrasi SHALL diam (tanpa animasi), dengan tampilan diam yang lengkap.
- **4.4** WHERE browser tidak mendukung `animation-timeline`, THE ilustrasi SHALL diam pada posisi awal.
- **4.5** THE teks dan tombol di layar pertama SHALL langsung terbaca tanpa animasi masuk (tanpa fade, slide, atau penundaan).
- **4.6** THE transisi yang dipicu pengunjung (hover, buka-tutup panel chat) SHALL tetap ada dan hanya memakai warna, `transform`, atau `opacity`. Tidak ada `transition: all` baru.

## Requirement 5 — Halaman kamar, `/biaya-dan-aturan`, dan widget chat

**User story:** Sebagai calon penghuni, saya ingin halaman kamar, halaman aturan, dan chat terasa satu keluarga dengan katalog.

Acceptance criteria:

- **5.1** THE halaman kamar SHALL memakai palet dan aturan aksen yang sama. Tombol WhatsApp kamar adalah satu-satunya tombol berlatar aksen di layar; harga ditulis dengan `ink`.
- **5.2** THE halaman `/biaya-dan-aturan` SHALL mengganti blok berlatar aksen "Masih ada pertanyaan lain?" menjadi kartu `surface`, dengan tombol WhatsApp sebagai satu-satunya tombol aksen. Label kecil di atas H1 SHALL tidak memakai aksen.
- **5.3** THE widget chat SHALL memakai launcher `ink` dengan bayangan halus. Di dalam panel, tombol kirim adalah satu-satunya tombol berlatar aksen. Teks privasi, pil pertanyaan cepat, penghitung karakter, dan perilaku fokus tidak berubah isinya.
- **5.4** THE halaman kamar dan `/biaya-dan-aturan` SHALL tidak menampilkan fakta profil kost (R1.2 hanya untuk `/`).

## Requirement 6 — Yang tetap sama

**User story:** Sebagai pemilik repo, saya ingin perombakan tampilan tidak merusak aturan yang sudah disetujui.

Acceptance criteria:

- **6.1** THE teks footer, teks privasi chatbot, label data simulasi, dan template pesan WhatsApp SHALL sama persis dengan sebelum spec ini.
- **6.2** THE halaman kamar SHALL tetap memuat tepat satu tautan `wa.me` kamar di `<main>`, dan launcher chat SHALL tetap tidak menutupi tombol WhatsApp (`< 1024 px`).
- **6.3** THE `data-testid` yang ada SHALL dipertahankan. Bila sebuah elemen hilang karena tata letak baru (misalnya label kecil pembuka), test yang merujuknya diperbarui di task yang sama dan alasannya dicatat di `docs/testing/public-refresh.md`.
- **6.4** THE halaman publik SHALL tetap dirender di server, mobile-first, diuji di 360 px dan 5 ukuran, tanpa gulir mendatar, dengan status memuat, berhasil, dan gagal yang tetap tampil.
- **6.5** THE setiap tautan dan tombol mandiri SHALL tetap punya target sentuh minimal 44 px, dan penanda fokus tetap garis 2 px aksen dengan jarak 2 px.
- **6.6** THE ruang memuat katalog (`min-h-[100svh]`) dan ruang memuat "Paling banyak ditanyakan" SHALL tetap berlaku (`docs/tampilan.md`, "Status memuat").

## Requirement 7 — Batas mutu

**User story:** Sebagai pemilik repo, saya ingin tampilan baru tidak menurunkan kinerja, aksesibilitas, atau kepatuhan aturan.

Acceptance criteria:

- **7.1** THE skor Lighthouse (Performance, Accessibility, Best Practices, SEO; median 3 putaran; cara ukur `docs/testing/lighthouse.md` bagian 1) untuk `/` dan `/kamar/CONTOH-01`, mode HP dan desktop, SHALL tidak lebih rendah dari dasar:
  - `/` HP 99/100/100/92, desktop 100/100/100/92;
  - `/kamar/CONTOH-01` HP 99/100/100/92, desktop 100/100/100/92.
- **7.1a** THE `/` SHALL diukur dua kali dengan cara 7.1 (HP dan desktop, median 3 putaran): dengan profil kost kosong dan dengan profil terisi (`gender` `putra`, `electricityIncluded` `termasuk`). Laporan memuat skor, LCP beserta elemennya, dan CLS untuk kedua keadaan. (Revisi 1, pemilik repo, 9 Desember 2026.)
- **7.2** IF sebuah skor turun dari dasar, THEN THE penyebabnya SHALL diperbaiki dan diukur ulang sebelum task ditutup; bila tidak bisa diperbaiki, hasilnya dilaporkan apa adanya ke pemilik repo.
- **7.3** THE halaman publik SHALL tetap memakai satu keluarga huruf, Plus Jakarta Sans lewat `next/font` (jawaban Q2). Tidak ada berkas huruf baru.
- **7.4** THE perubahan token SHALL dibuat berurutan: `docs/tampilan.md`, lalu `web/app/globals.css` atau `web/app/(public)/layout.tsx`, lalu `web/tests/design-tokens.test.ts`.
- **7.5** THE data contoh di dokumen dan tangkapan layar SHALL memakai `CONTOH-0x`, `Rp[HARGA]`, dan `[ALAMAT KOST]`, tanpa nomor WhatsApp, alamat, koordinat, tautan peta, URL live, atau nama bucket.
- **7.6** THE repo SHALL tidak memuat paket baru, API key, folder atau berkas skill, salinan `engine/scrollcraft.js`, video, atau gambar buatan AI.

## Pertanyaan untuk pemilik repo

Dijawab pemilik repo bersama persetujuan spec, 9 Desember 2026.

- **Q1 — Rona aksen publik:** Nila `#1F3A7A` (hover `#172C5E`) untuk halaman publik. Keterbatasan yang diterima: poster A4 dan kartu bagikan yang dibuat dari panel tetap teal (`design.md` bagian 14).
- **Q2 — Huruf judul:** tetap satu huruf, Plus Jakarta Sans. Tanpa Bricolage Grotesque.
- **Q3 — Tautan listrik:** ya, satu tautan ke `/biaya-dan-aturan` di butir listrik, tanpa tautan ganda (R1.2, R1.2a).
- **Koreksi 1:** judul mengikuti profil kost (R1.1, R1.1a, R1.3).
- **Koreksi 2:** token timpaan dan pasangan warna publik dicatat sebagai tabel tersendiri dan diuji (R2.6, R2.7).
