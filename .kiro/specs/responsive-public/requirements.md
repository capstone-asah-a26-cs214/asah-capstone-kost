# Requirements — responsive-public

> **Status:** disetujui pemilik repo sekaligus (`requirements.md`, `design.md`, dan `tasks.md`), 1 Desember 2026 (`docs/keputusan.md`); direvisi 1 Desember 2026 dan dirapikan 2 Desember 2026 (persetujuan sekaligus).
>
> **Pemilik spec:** Pemilik repo (`CLAUDE.md` bagian 1 & 3).
>
> **Sumber:**
>
> - Keputusan pemilik repo, 1 Desember 2026 (`docs/keputusan.md`): mengganti aturan `"satu kolom paling lebar 480 px"` (C15) khusus halaman publik dan menerapkan tata letak baru PC/tablet/HP serta chatbot mengambang;
> - `docs/tampilan.md`;
> - `public-catalog`, `room-filter`, `popular-rooms`, `business-indicators`, dan `model-service-chatbot` (R4 yang diperbarui).
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, `WHERE`, dan `SHALL` tetap berbahasa Inggris. Subjek "THE SYSTEM" diganti nama bagian aplikasi yang diuji.
>
> **Penanda:**
>
> - **[turunan]**: rincian turunan `RP1`–`RP13` di `design.md` (disetujui bersama rencana implementasi, 1 Desember 2026).

## Cakupan

Termasuk:

- Tata letak responsif **HANYA untuk halaman publik**: katalog `/`, halaman detail kamar `/kamar/{code}`, dan komponen bersama di `web/components/catalog/`.
- Perubahan widget chatbot di seluruh halaman publik dari kartu inline menjadi **launcher mengambang di pojok kanan bawah** dengan panel dialog (`model-service-chatbot` R4 yang diperbarui).
- Pembaruan `docs/tampilan.md` (aturan per ukuran layar, pasangan warna batas `surface` pada `accent`, bayangan halus launcher/panel, ikon SVG baru, dan susunan layar).
- Pengujian Playwright pada 5 ukuran layar (`360x800`, `768x1024`, `1024x768`, `1280x800`, `1920x1080`) serta 13 tangkapan layar (`10` halaman `/` & `/kamar/CONTOH-01` + `3` panel chat terbuka pada `360`, `768`, `1280` dengan `kost-ml` tiruan) di `docs/testing/responsive-public/`.

Tidak termasuk:

- Halaman pengelola (`/pengelola/**` dan `/pengelola/masuk`), yang tetap satu kolom maks `480 px`.
- Penambahan paket npm baru, token warna baru, endpoint baru, maupun fitur FAQ/data chatbot (tetap ditunda).
- Perubahan metadata pratinjau (`generateMetadata`, `og:*`, `twitter:*`), URL kanonis, `VisitTracker`, penanda `?dari=tautan`, pencatatan klik WhatsApp, maupun cara kerja `POST /api/chat`.

## Requirement 1 — Header, Pembuka Katalog, Wadah, dan Footer Umum

**User story:** Sebagai calon penghuni di HP, tablet, atau laptop, saya ingin tajuk yang jelas, informasi ringkas dari data nyata katalog, navigasi yang tepat per ukuran layar, dan footer yang tidak tertutup tombol mengambang.

Acceptance criteria:

- **1.1** THE header katalog (`CatalogHeader`) SHALL menampilkan logo (ikon rumah di kotak `accent`) + `"Kost Umik Susi"` / `"Surabaya"` di kiri tanpa tautan navigasi jangkar (`Kamar`, `Lokasi`, `Tanya`):
  - WHILE viewport `>= 768 px` (Tablet dan Desktop): SHALL menampilkan di kanan tombol garis `"Tanya chatbot"` (hanya bila `ML_BASE_URL` terisi dan JS aktif) dan tombol utama `"Chat pengelola"` (tautan `wa.me` pesan umum, atau `#tanya-pengelola` bila `WHATSAPP_NUMBER` kosong);
  - WHILE viewport `< 768 px` (HP): SHALL menempel di atas layar (`sticky top-0`) dengan satu tombol utama `"Chat"` (tautan `wa.me` pesan umum, atau `#tanya-pengelola` bila `WHATSAPP_NUMBER` kosong).
- **1.2** THE bagian pembuka katalog `/` SHALL menampilkan label kecil `"Kost dekat kampus UPN · Surabaya"`, H1 `"Lihat kamar, harga, dan statusnya sebelum datang."`, satu paragraf pendek (`max-w-[70ch]`), dan chip fakta dari **data nyata katalog**: `"N kamar tersedia"` (disembunyikan bila `0`), `"Ada kamar ber-AC"` (hanya bila ada kamar ber-AC), dan `"Rumah depan & belakang"` (hanya bila keduanya ada). WHILE viewport `>= 768 px`, THE pembuka SHALL menampilkan tombol `"Lihat kamar tersedia"` (ke `/?tersedia=1#kamar`) dan `"Tanya pengelola"`.
- **1.3** WHEN terdapat kamar simulasi di daftar yang tampil, THE katalog `/` SHALL menampilkan pemberitahuan simulasi dalam satu baris ringkas.
- **1.4** THE footer halaman katalog `/` SHALL menampilkan nama kost · alamat (dari `KOST_ADDRESS`) dan kalimat `"Harga dan ketersediaan bisa berubah. Pastikan ke pengelola sebelum datang."`, serta THE konten bawah halaman publik SHALL memiliki ruang bawah yang cukup agar launcher chatbot tidak menutupi teks footer.
- **1.5** THE wadah utama `/` dan `/kamar/{code}` SHALL terpusat dengan lebar maksimal `1200 px` di Desktop (`>= 1024 px`), `960 px` (`/`)/`768 px` (`/kamar/{code}`) di Tablet (`768–1023 px`), dan `480 px` di HP (`< 768 px`) tanpa gulir mendatar (`scrollWidth <= viewportWidth`) pada `360x800`, `768x1024`, `1024x768`, `1280x800`, dan `1920x1080`, serta paragraf panjang dibatasi `max-w-[70ch]`.

## Requirement 2 — Katalog `/` Responsif (Desktop, Tablet, HP)

**User story:** Sebagai calon penghuni, saya ingin menyaring kamar dengan cepat lewat panel samping di PC, kartu horizontal di tablet, atau tombol saringan ringkas di HP yang tetap bekerja tanpa JavaScript, serta melihat kisi kamar yang lapang.

Acceptance criteria:

- **2.1** WHILE viewport `>= 1024 px` (Desktop):
  - THE pembuka katalog SHALL tersusun 2 kolom (`7:5`) dengan kolom kiri dirata tengah vertikal terhadap kartu Lokasi di kolom kanan (peta muat-saat-diketuk, alamat, dan keterangan peta + `"Buka di Google Maps"` rapat tanpa celah besar);
  - THE isi utama SHALL tersusun 2 kolom: panel samping kiri selebar `272 px` berisi kartu `"Saring kamar"` vertikal (Pendingin `Semua`/`AC`/`Non-AC` dan Rumah `Semua`/`Depan`/`Belakang` berbasis `<input type="radio">`, dua kotak centang, tombol `"Terapkan"` + tautan `"Reset"` bila aktif) lalu kartu `"Paling banyak ditanyakan"` ringkas di bawahnya; kolom kanan memuat judul `"Semua kamar"` + jumlah dan kisi kartu **3 kolom di `>= 1280 px`** serta **2 kolom di `1024–1279 px`**;
  - THE bagian bawah SHALL menampilkan pita 2 kartu sama tinggi: `"Ada pertanyaan?"` (hijau, tombol WhatsApp) dan `"Bagikan katalog"` (QR sekitar `104 px` + `"Salin tautan"`).
- **2.2** WHILE viewport `768–1023 px` (Tablet):
  - THE saringan SHALL berupa kartu horizontal (Pendingin, Rumah, dua kotak centang, lalu baris jumlah kamar + `"Reset"` + `"Terapkan"`);
  - THE kisi kartu kamar SHALL berjumlah **2 kolom**, diikuti `"Paling banyak ditanyakan"` di bawah kisi, lalu pita 2 kolom: Lokasi di kiri dan (`"Ada pertanyaan?"` + `"Bagikan katalog"` ringkas QR `88 px`) di kanan, lalu footer.
- **2.3** WHILE viewport `< 768 px` (HP):
  - THE saringan SHALL diringkas menjadi tombol `"Saring"` / `"Saring · N"` berbasis `<details>`/`<summary>` agar tetap dapat dibuka dan dikirim tanpa JavaScript (**[turunan RP9]**), disertai chip saringan aktif yang dapat dihapus melalui tautan GET murni;
  - THE daftar kamar SHALL tampil **1 kolom**, diikuti `"Paling banyak ditanyakan"`, kartu hijau `"Ada pertanyaan?"` (tombol WhatsApp + tombol `"Tanya chatbot"` bila `ML_BASE_URL` terisi & JS aktif), kartu Lokasi, `"Bagikan katalog"` ringkas (QR `80 px`), lalu footer.
- **2.4** THE seluruh kontrol saringan (`Pendingin`, `Rumah`, `Kamar mandi dalam`, `Hanya yang tersedia`, `"Terapkan"`, `"Reset"`, dan chip hapus) SHALL tetap berupa form/tautan HTML GET murni tanpa JavaScript (`room-filter` R2) dan tidak mengubah metadata pratinjau, `"Paling banyak ditanyakan"`, maupun tautan/QR bagikan katalog.

## Requirement 3 — Halaman Kamar `/kamar/{code}` Responsif (Desktop, Tablet, HP)

**User story:** Sebagai calon penghuni yang membuka detail kamar, saya ingin galeri foto yang mudah dinavigasi, informasi harga/status/tiga petak utama yang langsung terlihat, dan tombol WhatsApp yang selalu mudah dijangkau tanpa menduplikasi tautan kamar di DOM.

Acceptance criteria:

- **3.1** WHILE viewport `>= 1024 px` (Desktop):
  - THE halaman `/kamar/{code}` SHALL menampilkan `CatalogHeader` dan breadcrumb `"Semua kamar / KODE"`, lalu grid `7:5`;
  - THE kolom kiri (`7`) SHALL menampilkan galeri `4:3` dengan tombol sebelumnya/berikutnya (`>= 44 px`, `aria-label`), penghitung `"1 / N"`, dan baris thumbnail 4 kolom; kartu `"Fasilitas kamar"` 3 kolom dengan ikon centang; serta kartu Lokasi 2 kolom (teks alamat dan `"Buka di Google Maps"` rapat di atas kiri, peta `16:10` di kanan);
  - THE kolom kanan (`5`) SHALL menempel saat digulir (`position: sticky`) memuat label simulasi, `"Kamar KODE · tipe"` (bila ada nama) / `"Kamar KODE"`, H1 nama/tipe, harga besar per bulan, status + tanggal diperbarui, **tiga petak** `Letak` / `Pendingin` / `Kamar mandi` (dari fasilitas, **[turunan RP11]**), tombol utama `52 px` `"Tanya kamar ini lewat WhatsApp"`, tombol garis `"Tanya chatbot soal kamar ini"` (bila `ML_BASE_URL` terisi & JS aktif), serta di bawahnya kartu `"Bagikan kamar ini"` dengan QR di atas/kiri (`88 px`) dan kolom tautan + `"Salin tautan"` selebar kartu di bawahnya tanpa terpotong.
- **3.2** WHILE viewport `768–1023 px` (Tablet):
  - THE halaman `/kamar/{code}` SHALL menampilkan header ringkas (kembali `"Semua kamar"`, nama kost), galeri `16:10` + baris thumbnail, kartu info (judul dan harga satu baris, status, tiga petak), `"Fasilitas kamar"` 3 kolom, baris 2 kolom Lokasi (`3fr`) | Bagikan (`2fr`, QR `88 px`), serta bilah bawah menempel (`sticky bottom-0`) berisi harga + `"per bulan · {status}"` + tombol WhatsApp.
- **3.3** WHILE viewport `< 768 px` (HP):
  - THE halaman `/kamar/{code}` SHALL menampilkan header ringkas (kembali `"Semua kamar"`), galeri selebar layar (`full-bleed`) setinggi `270 px` dengan titik indikator (`#foto-k`), blok info tanpa kartu + tiga petak, `"Fasilitas kamar"` 2 kolom, Lokasi, `"Bagikan kamar ini"` ringkas (QR `80 px`), serta bilah bawah menempel (`sticky bottom-0`) berisi harga + tombol `"Tanya lewat WhatsApp"`.
  - WHILE kamar punya lebih dari satu foto, THE titik indikator SHALL berada di atas foto, di tengah bawah, di dalam pil gelap semi-transparan, dengan area ketuk `24 × 44 px` per titik (tinggi `>= 44 px`) dan `aria-label` per titik, tanpa ruang kosong di bawah foto. IF kamar hanya punya satu foto, THEN THE galeri SHALL tidak menampilkan titik maupun penghitung `"k / N"`.
  - Diperbarui 3 Desember 2026 (keputusan pemilik repo): catatan "Pesan bisa diubah sebelum dikirim." dihapus dari bilah dan panel kanan (`public-catalog` R3.10 dicabut); titik indikator dipindah ke atas foto. Lebar area ketuk `24 px` dipilih pemilik repo agar 8 foto (`MAX_PHOTOS_PER_ROOM`) muat di `360 px`.
- **3.4** THE halaman `/kamar/{code}` SHALL merender **tepat satu** tautan `wa.me` kamar (`[data-testid="whatsapp-button"]`) di dalam `<main>` (baik dengan maupun tanpa JavaScript) ketika `WHATSAPP_NUMBER` terkonfigurasi, dan nol tautan `wa.me` beserta catatan `WHATSAPP_MISSING_NOTE` ketika `WHATSAPP_NUMBER` kosong (**[turunan RP12]**). Bilah WhatsApp menempel di bawah layar SHALL aktif hanya pada `< 1024 px`.

## Requirement 4 — Chatbot Mengambang (Seluruh Halaman Publik)

**User story:** Sebagai calon penghuni, saya ingin tombol chatbot yang selalu mudah diakses di pojok kanan bawah tanpa memenuhi alur baca katalog, membuka panel yang nyaman di semua perangkat, dan tidak pernah menutupi tombol WhatsApp atau teks footer.

Acceptance criteria:

- **4.1** WHERE `ML_BASE_URL` terisi pada server, THE halaman publik (`/` dan `/kamar/{code}`) SHALL merender launcher dan panel chatbot mengambang **hanya setelah JavaScript aktif** (tanpa tombol mati saat JS mati) dan menyembunyikannya saat dicetak (`print:hidden`). IF `ML_BASE_URL` kosong, THEN THE halaman publik SHALL tidak merender launcher, panel, maupun tombol pemicu chatbot mana pun (`model-service-chatbot` R4.1).
- **4.2** THE launcher chatbot SHALL berbentuk tombol `56 px` berwarna `accent` (`position: fixed`), `aria-expanded`, dan `aria-controls`:
  - WHILE panel tertutup: `aria-label="Tanya chatbot"` (sebelumnya `"Buka chatbot"`; diubah atas permintaan pemilik repo 11 Desember 2026, WCAG 2.5.3) dengan ikon gelembung chat; pada `>= 1024 px` kanan `24 px`, bawah `24 px`, berbentuk pil dengan teks `"Tanya chatbot"`; pada `< 1024 px` bulat ikon saja (`56 × 56 px`), kanan `16 px`, bawah `16 px`;
  - WHILE panel terbuka: berubah menjadi tombol tutup bulat `56 px` berikon `×` (`aria-label="Tutup chatbot"`), dan saat panel ditutup kembali seperti semula;
  - WHILE berada di `/kamar/{code}` pada `< 1024 px` (halaman dengan bilah WhatsApp menempel): THE launcher SHALL naik di atas bilah (`bottom = tinggi bilah + 12 px`) sehingga kotak batas launcher dan bilah/tombol WhatsApp tidak pernah bertumpuk.
- **4.3** WHEN panel chatbot dibuka:
  - WHILE viewport `>= 768 px`: THE panel SHALL tampil mengambang selebar `380 px` dan tinggi maksimal `min(560px, 100dvh - 120px)` di atas launcher dengan sudut membulat dan bayangan halus;
  - WHILE viewport `< 768 px`: THE panel SHALL tampil layar penuh (`100dvh`) dengan header dan tombol tutup serta mengunci gulir halaman di belakangnya;
  - THE isi panel SHALL memuat header tanpa subjudul (ikon + `"Tanya chatbot"` + tombol tutup `aria-label`), satu gelembung pembuka `"Halo kak, mau tanya apa soal kamar?"`, 4 pil pertanyaan cepat (`>= 44 px`: `"Harga kamar"`, `"Kamar tersedia"`, `"Fasilitas"`, `"Lokasi"`) yang langsung mengirim pertanyaan lengkap lalu hilang setelah pesan pertama terkirim, daftar pesan, kolom input satu baris memanjang otomatis hingga 4 baris (`placeholder="Tulis pertanyaan…"`, label `sr-only`, `Enter` mengirim / `Shift+Enter` baris baru), tombol kirim ikon panah `44 px` (`aria-label="Kirim"`), penghitung karakter Unicode T48 hanya saat `>= 400` karakter, serta pemberitahuan privasi R4.10 padat satu baris di bawah kolom ketik (`"Jangan tulis data pribadi. Diproses AI Google di luar Indonesia."` + `"Info"` `<details>`/`<summary>`);
  - WHILE panel terbuka, THE fokus keyboard SHALL terkunci di dalam panel (*focus trap*); WHEN tombol `Escape` atau tombol tutup ditekan, THE panel SHALL menutup dan mengembalikan fokus ke launcher.
- **4.4** WHEN pengunjung menekan tombol `"Tanya chatbot"` di header Desktop/Tablet, tombol chatbot di kartu `"Ada pertanyaan?"` HP, atau tombol `"Tanya chatbot soal kamar ini"` di halaman kamar, THE tombol tersebut SHALL membuka panel chatbot yang sama, tetap mengirim `POST /api/chat/warmup` paling banyak satu kali per halaman, mempertahankan riwayat percakapan di memori komponen, dan tidak mengubah perilaku kuota/fallback/`chatEvents`/log.

## Requirement 5 — Foto, Peta, Aksesibilitas, dan Non-Regresi

**User story:** Sebagai pengunjung yang memakai mouse, sentuhan, maupun keyboard di berbagai perangkat, saya ingin foto tajam dengan rasio tetap, peta proporsional, fokus keyboard dan hover jelas, serta seluruh perilaku inti katalog tidak berubah.

Acceptance criteria:

- **5.1** THE `PhotoWithFallback` pada kartu kamar dan galeri kamar SHALL memakai atribut `sizes` sesuai breakpoint, rasio tetap (`object-cover`), latar pola foto pengganti (`PLACEHOLDER_PATTERN_CLASS`) selama gambar memuat (bukan putih polos), dan tidak diregangkan melampaui resolusi unggah (`480 px` untuk kartu, `1280 px` untuk galeri).
- **5.2** THE `MapPreview` SHALL mengikuti lebar kolom dengan tinggi proporsional (`240 px` pada `< 768 px`; `aspect-[16/10]` minimal `240 px` pada `>= 768 px`) tanpa loncatan tata letak dan tanpa memuat host peta sebelum `"Tampilkan peta"` diketuk.
- **5.3** THE seluruh kontrol interaktif di halaman publik SHALL menampilkan `:hover` dan `:focus-visible` (garis 2 px `accent` berjarak 2 px), target sentuh minimal `44 px` (`48–52 px` untuk tombol utama), dan kontras sesuai `docs/tampilan.md` (lulus `design-tokens.test.ts` & `no-emoji.test.ts`), tanpa paket npm baru dan tanpa token warna baru.
- **5.4** THE perubahan SHALL tidak mengubah halaman pengelola (`/pengelola/**` dan `/pengelola/masuk`), metadata pratinjau, URL kanonis, `VisitTracker`, penanda `?dari=tautan`, pencatatan klik WhatsApp, maupun kontrak `POST /api/chat`.
- **5.5** IF `KOST_ADDRESS` pada konfigurasi server (`web/lib/server/config.ts`) mengandung urutan mojibake umum (`"â€"`, `"Ã"`, atau `"Â"`), THEN THE `getConfig()` SHALL menolak konfigurasi dengan `ConfigError` (`variables: ["KOST_ADDRESS"]`) yang menjelaskan penyebabnya tanpa pernah menampilkan nilai `KOST_ADDRESS` (keputusan pemilik repo, 2 Desember 2026).

## Kasus gagal

| Kategori | Kondisi dan penanganan | Kriteria |
| --- | --- | --- |
| Data kosong / saringan nihil | `rooms.length === 0` → chip data nyata di Hero tidak tampil, kotak kosong tampil rapi, Lokasi/Kontak/Bagikan/Footer tetap tampil. Hasil saringan `0` → kotak `"Tidak ada kamar yang cocok"` + tombol `"Reset"` tampil rapi tanpa gulir mendatar. | 1.2, 1.5, 2.4 |
| Layanan luar mati | Firestore mati (`SERVICE_UNAVAILABLE`) → H1, Lokasi, Kontak, Bagikan, Footer tetap utuh, kotak gagal dengan `"Muat ulang"` menjaga query saringan. `kost-ml` mati → katalog & halaman kamar utuh, panel chatbot memberi fallback + WhatsApp. `ML_BASE_URL` kosong → launcher, panel, dan seluruh tombol pemicu chatbot tidak dirender. | 1.5, 4.1, 4.4 |
| Tanpa JavaScript | Saringan HP (`<details>`/`<summary>`, radio segmen, checkbox, chip hapus `<a>`) tetap dapat dibuka dan dikirim via GET murni; tautan `wa.me` tunggal kamar & metadata pratinjau tetap ada di HTML awal; launcher dan tombol pemicu chatbot tidak dirender sehingga tidak ada tombol mati. | 2.3, 2.4, 3.4, 4.1 |
| Konfigurasi parsial / foto gagal | `WHATSAPP_NUMBER` kosong → nol tautan `wa.me` di header, hero, kartu kontak, maupun bilah kamar (`WHATSAPP_MISSING_NOTE` tampil). Foto gagal muat / kosong → kotak pengganti menjaga rasio & tinggi yang sama. Koordinat & embed kosong → hanya alamat tampil. | 1.1, 3.4, 5.1, 5.2 |
| Layar ekstrem & tumpang tindih | `360x800` sampai `1920x1080` → `scrollWidth <= viewportWidth`, wadah `<= 1200 px`, teks `<= 70ch`; di `/kamar/{code}` pada `360` & `768`, kotak batas launcher chatbot tidak bertumpuk dengan bilah WhatsApp; footer punya ruang bawah cukup. | 1.4, 1.5, 4.2, 4.3 |

## Keterlacakan

| Requirement | Rujukan |
| --- | --- |
| 1 | Keputusan pemilik repo 1 Des 2026 (revisi `responsive-public`); `docs/tampilan.md`; `public-catalog` R1, R7 |
| 2 | Keputusan pemilik repo 1 Des 2026 (revisi `responsive-public`); `room-filter` R1–R5; `popular-rooms` R1 |
| 3 | Keputusan pemilik repo 1 Des 2026 (revisi `responsive-public`); `public-catalog` R2, R3, R4, R5 |
| 4 | Keputusan pemilik repo 1 Des 2026 (chatbot mengambang); `model-service-chatbot` R4, R5 |
| 5 | Keputusan pemilik repo 1 Des 2026; `docs/tampilan.md`; `CLAUDE.md` bagian 4, 7, 8 |
