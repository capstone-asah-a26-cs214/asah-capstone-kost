# Arahan tampilan

> **Status:** arah tampilan dan semua nilai dari prompt pemilik repo, 23 November 2026, berdasarkan mockup yang disetujui pemilik repo (dibuat di luar repo). Berkas ini menjadi rujukan tampilan semua spec layar: `public-catalog`, `admin-auth`, `room-management`, dan spec layar berikutnya.
>
> **Penanda:**
>
> - **[turunan]**: rincian yang tidak disebut pemilik repo, ditetapkan supaya arahan bisa dikerjakan dan diuji. Nomornya ada di design spec terkait: C (`public-catalog`), A (`admin-auth`), dan K (`room-management`). Berstatus asumsi sampai dikonfirmasi.
> - **[belum terverifikasi]**: bergantung pada perilaku pustaka atau layanan yang belum dibuktikan.
>
> **Hasil uji:** `web/tests/design-tokens.test.ts` (`public-catalog` task 4a) membuktikan bahwa token di `web/app/globals.css` sama dengan tabel "Token warna", dan bahwa setiap pasangan di "Pasangan warna" memenuhi minimumnya dengan rumus WCAG 2.x, dengan kolom "Kontras hitungan" sama dengan hasil hitungan sampai dua desimal. Hasilnya di `docs/testing/public-catalog.md`.

## Arah

- "Hangat dan tepercaya", mobile-first.
- Lebar acuan HP `390 px`. Setiap layar pengelola diuji di `360 px` (`CLAUDE.md` bagian 7) dan `1280 px`; halaman publik (`/` dan `/kamar/{code}`) diuji di 5 ukuran (`360x800`, `768x1024`, `1024x768`, `1280x800`, `1920x1080`).
- **Halaman pengelola (`/pengelola/**` dan `/pengelola/masuk`):** tetap satu kolom paling lebar `480 px` di tengah layar **[turunan C15]** (tidak diubah oleh spec `responsive-public`).
- **Halaman publik (`/`, `/kamar/{code}`, dan `/biaya-dan-aturan`; spec `responsive-public` 1 Desember 2026, menggantikan batas `480 px` C15 khusus halaman publik; susunan v4 "Biru" dari `public-figma-v4`, 10–11 Desember 2026, menggantikan Arah 2 `public-redesign`):** rincian per layar ada di "Susunan layar".
  - **Lebar v4 (`public-figma-v4` Task 16, 11 Desember 2026; frame `72:73`, `72:533`, `72:929`, `73:620`, `72:1489`, `72:1331`, `74:730`):**
    - Lebar isi: HP paling lebar `480 px` (`px-5`); `768–1023 px` `960 px` di `/` dan `/biaya-dan-aturan`, `768 px` di halaman kamar (`px-6`); mulai `1024 px` wadah `1184 px` (`px-8`), jadi isi `960 px` di `1024` dan `1120 px` di tengah mulai `1184` (kepala, isi, dan kaki sama).
    - Beranda mulai `1024 px`: grid 12 kolom berjarak 24, jarak antarbagian 64, 64 dari kepala ke banner; saat "Info kosong" tampil (`0` atau `1` kamar tersedia tanpa saringan, perbaikan 15 Desember 2026), kolom kiri 8 (daftar kamar atau kartu 0-tersedia lalu grid status) dan kolom kanan 4 ("Info kosong" bila `1` tersedia lalu "Kenapa di sini") mengalir masing-masing berjarak 24 px tanpa celah baris kosong; saat tanpa "Info kosong", daftar 12 lalu baris grid status 8 + "Kenapa di sini" 4; "Lokasi" 6 + tanya-jawab 6; bagian lain 12. Kartu "Cari kamar" menumpang 56 px ke banner. Kaki: kolom nama mengisi sisa, dua kolom tautan rapat di kanan berjarak 48.
    - Beranda `768–1023 px`: tanpa tombol isi (bilah bawah hanya di bawah `768`, "Cari kamar" Garis).
    - Halaman kamar `768–1023 px`: susunan HP (galeri selebar layar `16:10` dengan titik dan penghitung, tanpa gambar kecil; lembar putih menumpang 28 px; kartu bertumpuk; bilah bawah berlabel penuh). Mulai `1024 px` grid 12 kolom Task 14 (galeri 7, kartu 5).
    - `/biaya-dan-aturan` dan panel chat di `768/1024/1920` tanpa frame **[asumsi]**: hanya lebar isi di atas.
  - **Susunan v4 per lebar (`public-figma-v4` Task 4–18, ringkasan Task 21; rinciannya di "Susunan layar"; menggantikan butir HP/Tablet/Desktop Arah 2 `public-redesign`, yang tersimpan di riwayat git):**
    - **HP (`< 768 px`, acuan `360x800`):** satu kolom paling lebar `480 px` (`px-5`). Beranda: kepala putih menempel dengan tombol ikon chatbot, banner biru, kartu "Cari kamar" dalam `<details>` dengan tombol Garis, kartu kamar satu kolom, info kosong, grid status 5 kolom, "Kenapa di sini" 2 kolom, tanya-jawab 3 entri, Lokasi, ajakan survei, Bagikan, kaki navy, dan bilah bawah putih menempel (`"Mulai dari"` + tombol Biru `"Tanya pengelola"`). Halaman kamar: galeri selebar layar dengan tombol Kembali dan Bagikan, lembar putih menumpang 28 px, petak spesifikasi, kartu bertumpuk, dan bilah bawah putih menempel (harga + tombol Biru WhatsApp). `/biaya-dan-aturan`: chip topik, panel topik, kartu `"Masih ada pertanyaan lain?"`.
    - **`768–1023 px`:** wadah `960 px` di `/` dan `/biaya-dan-aturan`, `768 px` di halaman kamar (`px-6`). Beranda: kepala dengan tombol Garis `"Tanya chatbot"` dan `"Tanya pengelola"`, kolom kanan banner (listrik, `"Mulai dari"`), kartu cari dua baris dengan tombol Garis, kartu kamar dua kolom, grid status 8 kolom, "Kenapa di sini" empat sejajar; tanpa bilah bawah dan tanpa tombol isi. Halaman kamar: susunan HP dengan galeri `16:10`.
    - **`1024–1279 px`:** wadah `1184 px` (`px-8`, isi `960 px`). Beranda grid 12 kolom dengan navigasi jangkar di kepala, banner tanpa ilustrasi, tombol "Cari kamar" Biru, kartu kamar mendatar dengan foto `260 × 260`, dan petak status `51 × 44`. Halaman kamar grid 12 kolom: galeri 7 dan kartu kamar 5 yang menempel. `/biaya-dan-aturan`: daftar topik 260 px menempel di kiri.
    - **Mulai `1280 px` (acuan `1280x800` dan `1920x1080`):** isi `1120 px` di tengah, ilustrasi lingkaran 240 px di banner, foto kartu `340 × 260`, petak status `54 × 44`. Di `1920 px` hanya margin yang melebar.
  - **Tautan lewati (`public-redesign` R13.6, Task 12a):** elemen fokus pertama setiap halaman publik adalah `"Lewati ke isi utama"`, tersembunyi sampai difokus lalu tampil di kiri atas (latar `surface`, teks `ink` bergaris bawah, bertepi `ink`, tinggi 44 px), dan memindahkan fokus ke `<main id="isi-utama">`. Elemen yang difokus dengan keyboard tidak tertutup kepala menempel HP atau bilah WhatsApp (`scroll-padding` pada `html`, R13.4). Halaman publik memuat `theme-color` `#FFFFFF` (warna kepala), `touch-action: manipulation` pada kontrol, dan warna sorot ketuk `primary` 15% (R13.7; `public-figma-v4` Task 21, keputusan pemilik 11 Desember 2026, menggantikan navy papan lama 15%). Dua aturan terakhir ada di akar sejak `panel-figma-v4` Task 20 (K20), jadi berlaku juga di panel.
  - **Tidak diterjemahkan mesin (`public-figma-v4` Task 21, keputusan pemilik 11 Desember 2026):** kode kamar (pelat dan judul kartu, petak status, H1 halaman kamar, `"Paling banyak ditanyakan"`, kartu kamar terkait di chat) dan nama kost (kepala, kaki, label `/biaya-dan-aturan`) memakai `translate="no"`; kata di sekitarnya (misalnya `"Kamar"`) tetap boleh diterjemahkan.
  - **Huruf kapital:** teks antarmuka berbahasa Indonesia memakai huruf kapital kalimat; aturan Title Case pedoman Web Interface Guidelines tidak diterapkan (temuan Task 19, dicatat atas keputusan pemilik 11 Desember 2026).
  - **Chatbot mengambang (semua halaman publik, `model-service-chatbot` R4):** dirender hanya saat `ML_BASE_URL` terisi dan JS aktif, disembunyikan saat dicetak (`print:hidden`). Tombol `"Tanya chatbot"` sekunder (kepala, `"Ada pertanyaan?"`, halaman kamar) yang ditekan sebelum widget siap tidak hilang: permintaannya disimpan dan panel terbuka satu kali begitu widget siap (`lib/chat-open-request.ts`, `public-redesign` R13.1). Jawaban chatbot diumumkan lewat wilayah `aria-live="polite"`, dan daftar pesan memakai `overscroll-behavior: contain` (R13.3, R13.5). Launcher `56 px` berupa tombol Garis v4 (putih, tepi 1,5 px `primary`, bayangan kartu; `public-figma-v4` Task 12; riwayat: navy papan lama di `public-redesign` Task 10, `bg-ink` di `public-refresh`, `bg-accent` sebelumnya; `position: fixed`): saat tertutup berupa pil `"Tanya chatbot"` (`right-6 bottom-6`) di Desktop dan bulat ikon (`right-4 bottom-4`) di Tablet/HP (naik `tinggi bilah + 12 px` di atas bilah WhatsApp pada `/kamar/{code}` `< 1024 px`); saat panel terbuka berubah menjadi tombol tutup bulat berikon `×` (`aria-label="Tutup chatbot"`). Panel (`380 px × maks min(560px, 100dvh - 120px)` di `>= 768 px`; layar penuh `100dvh` + kunci gulir belakang di `< 768 px`) tampil ringkas: header tanpa subjudul, gelembung pembuka `"Halo kak, mau tanya apa soal kamar?"` + 4 pil pertanyaan cepat (`>= 44 px`), kolom ketik 1–4 baris auto-grow + tombol kirim panah `44 px`, penghitung tampil mulai `>= 400` karakter, dan privasi R4.10 padat satu baris + `"Info"` di bawah input. Konten bawah halaman diberi ruang `pb-24` agar footer tidak tertutup launcher.
  - **Keterbacaan & interaksi layar lebar:** paragraf teks dibatasi sekitar `70` karakter (`max-w-[70ch]`); foto memakai atribut `sizes` sesuai breakpoint dengan latar pola foto pengganti selama gambar memuat dan tanpa diregangkan melampaui resolusi unggah; status `:hover` dan fokus keyboard `:focus-visible` terlihat jelas dengan target sentuh tetap minimal `44 px`.
- **Warna semua halaman (`public-figma-v4`, desain Figma "v4 Biru", 10 Desember 2026, untuk halaman publik; sejak `panel-figma-v4` Task 1, 11 Desember 2026, juga panel pengelola dan halaman error akar):** latar biru sangat muda (`page`), permukaan putih, tinta biru-abu (`ink`, `ink-2`, `ink-3`), biru `primary` untuk tombol isi, banner, harga, tautan, dan kepala chat, biru muda `primary-soft` untuk tombol Lembut dan chip, navy untuk kaki, dan kuning `accent` hanya sebagai latar tombol Kuning atau pil di atas biru. Nilainya satu set di "Token warna"; halaman publik tidak lagi menimpa token (`panel-figma-v4` R1.2). Sejak `public-figma-v4` Task 21 semua komponen publik memakai v4; token papan navy lama sudah dihapus.
  - **Aksen dan tombol isi:** paling banyak satu tombol isi (Biru atau Kuning) terlihat per layar; tombol lain memakai varian Garis atau Lembut (`public-figma-v4` R2, design.md bagian 5). Kuning tidak dipakai untuk teks, ikon, garis, status, harga, atau tautan; di atas latar terang tombol Kuning bertepi `ink` 2 px.
  - **Tautan:** tautan di dalam kalimat bergaris bawah. Tautan mandiri berwarna biru di atas putih atau latar boleh tanpa garis bawah bila targetnya minimal 44 px **[turunan FV2]**; di atas biru dan navy tautan putih atau biru muda dengan garis bawah. Teks di atas `primary-soft` selalu `primary-strong`. `text-accent` tidak dipakai di komponen publik, dan `web/tests/public-link-style.test.ts` gagal bila dipakai. Sejak `panel-figma-v4` Task 1 halaman pengelola dan halaman error akar juga memakai biru `primary` untuk tautan dan tombol utama (sebelumnya aksen teal); `web/tests/design-tokens.test.ts` gagal bila kelas `accent` dipakai di berkas panel atau error.
  - **Penanda fokus:** garis 3 px `ink` dengan jarak 2 px; di dalam wadah `.on-primary` (latar `primary`) dan `.on-navy` (latar `navy`) garis putih. Kelas wadah papan lama dihapus di Task 21. Sejak `panel-figma-v4` Task 1 aturan ini satu aturan akar untuk semua halaman (R4.5).
  - **Status tanpa warna saja:** status kamar di kartu dan petak grid selalu tertulis atau punya ikon dan nama aksesibel; warna tidak pernah menjadi satu-satunya pembeda. Jalur rumah dan token `route-*` dihapus (`public-figma-v4` Task 7).
- Satu tema terang; tidak mengikuti mode gelap sistem **[turunan C15]**.

## Token warna

Nama token **[turunan]**; nilainya tetap. Tabel ini dibaca `web/tests/design-tokens.test.ts` (dibuat di `public-catalog` task 4a), yang mencocokkannya dengan `@theme` di `web/app/globals.css`. Ubah format tabel hanya bersama test itu.

| Token | Nilai | Pemakaian |
| --- | --- | --- |
| `page` | #F4F7FE | Latar halaman (`v4/latar`) |
| `surface` | #FFFFFF | Permukaan kartu |
| `card-line` | #E2E8F0 | Garis kartu dan pemisah (hiasan; `v4/garis`) |
| `control-line` | #7B8AA3 | Garis kolom isian, chip, segmen, dan pilihan (`v4/kontrol`); tombol sekunder memakai `primary` sejak `panel-figma-v4` Task 12 (K18) |
| `ink` | #0F172A | Teks utama dan penanda fokus (`v4/tinta`) |
| `ink-2` | #475569 | Teks kedua (`v4/tinta-2`) |
| `ink-3` | #5A6A80 | Teks keterangan (`v4/tinta-3`) |
| `accent` | #FFC83D | Kuning v4: hanya latar tombol Kuning dan pil di atas biru; tidak pernah teks, tautan, atau fokus (`v4/kuning`) |
| `accent-hover` | #FFD466 | Tombol Kuning saat hover **[turunan FV7]** |
| `available-bg` | #DCFCE7 | Status tersedia: latar (`v4/tersedia-bg`) |
| `available-ink` | #166534 | Status tersedia: teks dan ikon (`v4/tersedia`) |
| `occupied-bg` | #E2E8F0 | Status terisi: latar (`v4/terisi-bg`) |
| `occupied-ink` | #334155 | Status terisi: teks dan ikon (`v4/terisi`) |
| `occupied-soft-bg` | #E2E8F0 | Kotak jumlah "Terisi" di panel: latar (pemilik repo, 24 November 2026; nama token **[turunan]**; nilai v4 sejak `panel-figma-v4`) |
| `occupied-soft-ink` | #334155 | Kotak jumlah "Terisi" di panel: teks (pemilik repo, 24 November 2026; nama token **[turunan]**; nilai v4 sejak `panel-figma-v4`) |
| `unconfirmed-bg` | #FFF7E6 | Status belum terkonfirmasi: latar (`v4/belum-bg`) |
| `unconfirmed-line` | #B45309 | Status belum terkonfirmasi: garis 1,5 px putus-putus (`v4/belum-garis`) |
| `unconfirmed-ink` | #92400E | Status belum terkonfirmasi: teks dan ikon (`v4/belum`) |
| `simulated-bg` | #F5EEFA | Label data simulasi: latar |
| `simulated-ink` | #5E2A7E | Label data simulasi: teks |
| `error-bg` | #FCEDEA | Pesan error: latar |
| `error-ink` | #8A2414 | Pesan error: teks |
| `placeholder-a` | #DED7CA | Foto pengganti: garis diagonal pertama |
| `placeholder-b` | #E6E0D5 | Foto pengganti: garis diagonal kedua |
| `placeholder-ink` | #5B5446 | Foto pengganti: label dan ikon **[turunan C16]** |
| `inactive-bg` | #F1F5F9 | Bagian "Tidak aktif" di panel: latar abu kebiruan muda (`panel-figma-v4` **[turunan PF1]**; sebelumnya #EEEBE5, C16) |
| `primary` | #2563EB | Biru v4: tombol Biru, banner, kepala chat, harga, tautan, tombol Garis (`public-figma-v4`, 10 Desember 2026; panel sejak `panel-figma-v4` Task 1) |
| `primary-strong` | #1D4ED8 | Biru v4 saat hover/tekan dan teks di atas `primary-soft` |
| `primary-soft` | #E8EFFE | Latar biru muda v4: tombol Lembut, chip, kotak ikon |
| `navy` | #0F1E4A | Kaki halaman publik, tombol tutup peluncur chat, dan notifikasi status panel |
| `photo` | #D6E2F5 | Foto pengganti dan pratinjau peta; gambar mini kamar tanpa foto di panel |
| `photo-ink` | #3B4A63 | Teks dan ikon di atas `photo` |

*(Riwayat)* Dua token papan navy `public-redesign` (9 Desember 2026), yaitu `sign` #123057 dan `sign-ink-2` #C9D6E8, dihapus di `public-figma-v4` Task 21 (keputusan pemilik 11 Desember 2026), bersama kelas wadah `.on-sign`, cincin pil `ON_SIGN_RING`, dan pilihan `onSign`. Token `route-*` sudah dihapus di Task 7.

*(Riwayat)* Sampai `panel-figma-v4` Task 1 (11 Desember 2026), token akar adalah palet krem-teal mockup 23 November 2026 (`page` #F6F4EF, `card-line` #E3DED4, `control-line` #8C8475, `ink` #1E2A2B, `ink-2` #4A5455, `ink-3` #5B6566, `accent` teal #0E6B5E dengan hover #0A4F45, status `available-*` #E3F1EE/#0B5A4F, `occupied-*` #3E4747/#FFFFFF, `occupied-soft-*` #E4E6E5/#2B3434, `unconfirmed-*` #FFF6D6/#9A7300/#5F4700, `inactive-bg` #EEEBE5), dipakai panel, ikon situs, dan halaman error akar; halaman publik menimpanya dengan nilai v4 lewat `publicThemeStyle` di `web/app/(public)/layout.tsx`. Keputusan pemilik 11 Desember 2026 (`panel-figma-v4` K2, R1) menjadikan nilai v4 token akar untuk semua halaman, sehingga timpaan itu dihapus. `PUBLIC_THEME_OVERRIDES` di `web/lib/public-theme.ts` tetap ada sebagai daftar nilai v4 yang dibaca test e2e publik; `web/tests/design-tokens.test.ts` memastikan setiap nilainya sama dengan token akar.

Perubahan dari nilai mockup, ditetapkan pemilik repo, 23 November 2026 (masih berlaku untuk foto pengganti):

- Garis input dan tombol sekunder #CFC8BB hanya 1,66:1 terhadap #FFFFFF, di bawah 3:1 untuk batas komponen. Garis itu diganti `control-line` (dulu #8C8475, sekarang #7B8AA3 v4). #CFC8BB tidak dipakai untuk batas komponen.
- Label foto pengganti #6E6658 hanya 3,96:1 terhadap #DED7CA dan 4,32:1 terhadap #E6E0D5. Label dan ikonnya diganti `placeholder-ink` #5B5446. Warna garis diagonal tidak berubah.

## Pasangan warna

Setiap pasangan di tabel ini wajib memenuhi minimumnya:

- teks: 4,5:1 (`public-catalog` R7.7, `admin-auth` R6.5, `room-management` R10.6);
- batas komponen: 3:1 (`public-catalog` R7.8 dan kriteria yang sama di kedua spec lain).

Tabel ini dibaca `web/tests/design-tokens.test.ts`. Pasangan baru ditambahkan di sini setiap kali sebuah layar memakai kombinasi baru. Kontras di kolom terakhir adalah hitungan, bukan hasil test.

| Depan | Latar | Jenis | Minimum | Kontras hitungan |
| --- | --- | --- | --- | --- |
| `ink` | `page` | teks | 4.5 | 16,65 |
| `ink` | `surface` | teks | 4.5 | 17,85 |
| `ink` | `inactive-bg` | teks | 4.5 | 16,30 |
| `ink-2` | `page` | teks | 4.5 | 7,07 |
| `ink-2` | `surface` | teks | 4.5 | 7,58 |
| `ink-2` | `inactive-bg` | teks | 4.5 | 6,92 |
| `ink-3` | `page` | teks | 4.5 | 5,14 |
| `ink-3` | `surface` | teks | 4.5 | 5,51 |
| `ink-3` | `inactive-bg` | teks | 4.5 | 5,03 |
| `ink` | `accent` | teks | 4.5 | 11,55 |
| `ink` | `accent-hover` | teks | 4.5 | 12,63 |
| `surface` | `ink` | teks | 4.5 | 17,85 |
| `surface` | `ink-2` | teks | 4.5 | 7,58 |
| `surface` | `ink-3` | teks | 4.5 | 5,51 |
| `error-ink` | `page` | teks | 4.5 | 8,36 |
| `error-ink` | `surface` | teks | 4.5 | 8,96 |
| `error-ink` | `error-bg` | teks | 4.5 | 7,87 |
| `surface` | `error-ink` | teks | 4.5 | 8,96 |
| `available-ink` | `available-bg` | teks | 4.5 | 6,49 |
| `occupied-ink` | `occupied-bg` | teks | 4.5 | 8,40 |
| `occupied-soft-ink` | `occupied-soft-bg` | teks | 4.5 | 8,40 |
| `unconfirmed-ink` | `unconfirmed-bg` | teks | 4.5 | 6,65 |
| `simulated-ink` | `simulated-bg` | teks | 4.5 | 8,77 |
| `placeholder-ink` | `placeholder-a` | teks | 4.5 | 5,24 |
| `placeholder-ink` | `placeholder-b` | teks | 4.5 | 5,71 |
| `surface` | `primary` | teks | 4.5 | 5,17 |
| `surface` | `primary-strong` | teks | 4.5 | 6,70 |
| `primary` | `surface` | teks | 4.5 | 5,17 |
| `primary` | `page` | teks | 4.5 | 4,82 |
| `primary` | `inactive-bg` | teks | 4.5 | 4,72 |
| `primary-strong` | `primary-soft` | teks | 4.5 | 5,81 |
| `primary-strong` | `surface` | teks | 4.5 | 6,70 |
| `primary-strong` | `page` | teks | 4.5 | 6,25 |
| `ink-3` | `primary-soft` | teks | 4.5 | 4,78 |
| `ink-2` | `unconfirmed-bg` | teks | 4.5 | 7,11 |
| `surface` | `navy` | teks | 4.5 | 16,09 |
| `primary-soft` | `navy` | teks | 4.5 | 13,95 |
| `accent` | `navy` | teks | 4.5 | 10,41 |
| `photo-ink` | `photo` | teks | 4.5 | 6,85 |
| `ink` | `page` | batas | 3 | 16,65 |
| `ink` | `surface` | batas | 3 | 17,85 |
| `control-line` | `page` | batas | 3 | 3,26 |
| `control-line` | `surface` | batas | 3 | 3,50 |
| `control-line` | `inactive-bg` | batas | 3 | 3,19 |
| `ink-3` | `page` | batas | 3 | 5,14 |
| `ink-3` | `surface` | batas | 3 | 5,51 |
| `unconfirmed-line` | `unconfirmed-bg` | batas | 3 | 4,71 |
| `unconfirmed-line` | `surface` | batas | 3 | 5,02 |
| `unconfirmed-line` | `page` | batas | 3 | 4,68 |
| `primary` | `surface` | batas | 3 | 5,17 |
| `accent` | `primary` | batas | 3 | 3,34 |
| `primary` | `navy` | batas | 3 | 3,11 |
| `surface` | `primary` | batas | 3 | 5,17 |
| `surface` | `navy` | batas | 3 | 16,09 |
| `available-ink` | `surface` | batas | 3 | 7,13 |
| `occupied-ink` | `surface` | batas | 3 | 10,35 |
| `occupied-ink` | `occupied-bg` | batas | 3 | 8,40 |
| `primary-strong` | `primary-soft` | batas | 3 | 5,81 |
| `primary-soft` | `primary` | batas | 3 | 4,48 |
| `accent` | `navy` | batas | 3 | 10,41 |

Sejak `panel-figma-v4` Task 1 (11 Desember 2026) tabel ini satu-satunya tabel pasangan, untuk halaman publik, panel, dan halaman error akar, dan dihitung dengan nilai v4 (`F:\kost-scratch\log-2057a-contrast-table.txt`). Terendah: teks 4,72 (`primary` di atas `inactive-bg`, harga di baris tidak aktif), batas 3,19 (`control-line` di atas `inactive-bg`). Pasangan baru `panel-figma-v4`: tinta dan biru di atas `inactive-bg`, `control-line` di atas `inactive-bg`, kuning `accent` di atas `navy` (teks dan garis "Urungkan"), garis segmen Terisi (`occupied-ink` di atas `surface` dan `occupied-bg`), dan tombol Lembut di atas biru (`primary-soft` di atas `primary`). Pasangan teal lama (`accent` sebagai teks, batas, atau latar teks putih) dibuang, karena `accent` sekarang kuning.

Batas komponen yang wajib 3:1 adalah kolom isian, tombol sekunder bergaris, chip, segmen status, pilihan (radio, kotak centang, pilihan AC), penanda fokus, dan garis putus status belum terkonfirmasi.

- Ikon `primary-strong` di atas kotak `primary-soft` (kepala panel `PanelTitle`, frame `72:73`; `public-figma-v4` Task 21) diukur sebagai batas komponen 3:1, yaitu 5,81, sama dengan teks `primary-strong` di atas `primary-soft`.
- Kuning `accent` terhadap `page` hanya 1,44 dan terhadap `surface` 1,55, jadi tombol Kuning di atas latar terang selalu bertepi `ink` 2 px (batas `ink` di atas `page` dan `surface` di tabel) dan penanda fokus tidak pernah kuning. Di atas biru `primary` kuning 3,34, di atas `navy` 10,41. Token `backdrop` (bidang "Langit" `public-refresh`) dihapus bersama gambar rumah di `public-redesign` Task 4.
- Biru `primary` terhadap `primary-soft` hanya 4,48, jadi teks di atas biru muda selalu `primary-strong` (5,81). Pasangan teks `primary`/`primary-soft` sengaja tidak ada di tabel, dan `web/tests/public-link-style.test.ts` menolak `text-primary` bersama `bg-primary-soft` (`public-figma-v4` R3.2, R3.8). Sebagai batas komponen (tombol Lembut di atas biru) 4,48 lulus 3:1.
- Garis kartu `card-line` #E2E8F0 hanya hiasan (1,23 terhadap `surface`, 1,15 terhadap `page`); kolom isian, pemilih, chip, dan pil saran memakai `control-line` (`public-figma-v4` R3.4).
- Putih di atas lingkaran hiasan `#3B82F6` hanya 3,68, jadi lingkaran itu tidak boleh berada di belakang teks (`panel-figma-v4` R4.3).
- *(Riwayat)* Token `route-*` dihapus bersama jalur rumah (`public-figma-v4` Task 7). Token papan navy `sign` dan `sign-ink-2` dihapus di Task 21, bersama lima pasangannya (`surface`/`sign` teks dan batas 13,24; `sign-ink-2`/`sign` teks dan batas 9,00; `accent`/`sign` batas 8,56) dan cincin pil di atas papan itu (keputusan pemilik repo 10 Desember 2026, dihapus 11 Desember 2026).
- Status tersedia tetap `available-ink` di atas `available-bg`; ronanya hijau, berbeda dari kuning aksen.

Pengecualian: garis kartu (`card-line`) dan pemisah hanya hiasan dan tidak menandai komponen. Kartu tetap terbaca dari isinya, jadi keduanya tidak wajib 3:1. Pil status di atas foto kartu punya latar sendiri, sehingga teksnya diukur terhadap latar pil, bukan terhadap foto.

*(Riwayat)* Bagian "Token timpaan halaman publik" dan "Pasangan warna halaman publik" (`public-refresh`, `public-redesign`, `public-figma-v4`, 9–11 Desember 2026) dihapus di `panel-figma-v4` Task 1: nilai timpaan menjadi token akar, dan pasangan publik digabung ke tabel di atas. Keterbatasan lama "panel, poster, kartu bagikan, ikon situs, dan halaman error tetap teal" tidak berlaku lagi untuk panel, poster, ikon situs, dan halaman error; gambar pratinjau bawaan (`web/app/opengraph-image.tsx`) tetap krem (`panel-figma-v4` K12).

## Huruf

- **Semua halaman (`panel-figma-v4` R2.1–R2.4, keputusan pemilik 11 Desember 2026, [turunan PF2]):** satu keluarga, **Poppins** 400, 500, 600, dan 700, lewat `next/font/google` di `web/lib/fonts/public-font.ts`, dipasang sekali di `web/app/layout.tsx` (variabel `--font-poppins` pada `<html>`) dan di `web/app/global-error.tsx`. Halaman publik, panel pengelola, halaman masuk, serta halaman error dan tidak ditemukan akar memakai berkas yang sama; `font-sans` dan `font-public` sama-sama membaca `--font-poppins`. Karena dimuat di layout akar, keempat berat di-*preload* di setiap route, dan itu memang dimaksud. Tidak ada halaman yang memuat Plus Jakarta Sans (`web/e2e/fonts.spec.ts`).
- Berkas diunduh saat `npm run build` dan disajikan dari `kost-web`, sehingga browser tidak meminta apa pun ke Google (`public-catalog` R7.10). `next/font/google` butuh internet saat build.
- Ukuran (aturan lama, dirombak per layar mulai `panel-figma-v4` Task 4 mengikuti skala `public-figma-v4` design 4.1):
  - judul halaman 26–28 px;
  - harga 20 px di kartu dan 26 px di detail;
  - teks isi 14–15 px;
  - keterangan 12–13 px.
  Berat 800 lama di panel tampil sebagai 700, karena Poppins hanya dimuat sampai 700.
- Huruf cadangan saat berkas belum termuat: huruf sans-serif sistem (`display: "swap"`) **[turunan]**.
- *(Riwayat)* Sampai `panel-figma-v4` Task 2 (11 Desember 2026), halaman pengelola memakai Plus Jakarta Sans 400–800 (berkas variabel, SIL Open Font License 1.1, diperiksa di `public-catalog` task 4a) lewat `web/lib/fonts/panel-font.ts` di `web/app/pengelola/layout.tsx`, dan layout akar tidak memuat huruf, sehingga halaman error akar memakai sans-serif sistem. Berkas `panel-font.ts` dihapus.
- **Halaman publik (`public-figma-v4` R1.2–R1.6, keputusan pemilik repo K2, 10 Desember 2026; menggantikan Atkinson Hyperlegible `public-redesign` K5):** `/`, `/kamar/{code}`, `/biaya-dan-aturan`, dan widget chat memakai **Poppins**, berat 400, 500, 600, dan 700 saja (berat yang dipakai gaya teks Figma "v4 Biru"), lewat `next/font/google` di `web/lib/fonts/public-font.ts` (kelas `font-public`, variabel `--font-poppins`; sejak `panel-figma-v4` Task 2 dipasang di layout akar, sebelumnya di `web/app/(public)/layout.tsx`). Poppins bukan huruf variabel, jadi setiap berat adalah berkas sendiri; keempatnya di-*preload* `next/font` (`public-figma-v4` design.md 4.1, FV9 direvisi). *(Riwayat, sampai `panel-figma-v4` Task 2: halaman pengelola Plus Jakarta Sans dan halaman error akar sans-serif sistem, karena huruf yang dimuat di layout akar ikut di-preload di setiap route, temuan `public-redesign` Task 3.)* Aturan lama "`font-semibold` diganti `font-bold`" dicabut: berat 500 dan 600 kembali dipakai saat komponen dirombak (`public-figma-v4` Task 4 dan seterusnya).
  - Lisensi Poppins: **SIL Open Font License 1.1** ("SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007"), "Copyright 2020 The Poppins Project Authors (https://github.com/itfoundry/Poppins)"; sumber `google/fonts`, `ofl/poppins/METADATA.pb` (`license: "OFL"`) dan `OFL.txt`, dibaca 10 Desember 2026. Nama keluarga di CSS: "Poppins".
  - Sebelumnya (`public-redesign` K5, 9–10 Desember 2026): Atkinson Hyperlegible 400 dan 700, OFL 1.1, "Copyright 2020 Braille Institute of America, Inc."; tidak dipakai lagi sejak `public-figma-v4` Task 2.

## Bentuk

- Kartu: radius 16 px, garis 1 px `card-line`, tanpa bayangan.
- Input dan tombol: radius 12–14 px.
- Status: berbentuk pil.
- Margin samping halaman: 20 px.
- Target sentuh: minimal 44 px untuk setiap tautan dan tombol mandiri. Tombol utama 48–52 px. Tautan di dalam kalimat dikecualikan.
- Penanda fokus: garis 3 px `ink` dengan jarak 2 px di semua halaman (putih di dalam `.on-primary` dan `.on-navy`), lihat "Arah" (`public-redesign` R2.4, `public-figma-v4` R3.6; satu aturan akar sejak `panel-figma-v4` R4.5). Sebelumnya halaman pengelola memakai garis 2 px `accent` teal **[turunan]**.
- Bayangan halus hanya dipakai pada bilah WhatsApp yang menempel di halaman detail (`< 1024 px`) serta launcher dan panel mengambang chatbot (`>= 768 px`, `model-service-chatbot` R4).
- **Tombol publik v4 (`public-figma-v4` R2.1, design.md 4.2, Figma `v4/Tombol`):** kelasnya dari satu fungsi `publicButtonClass` di `web/components/catalog/public-button.ts`, dipakai komponen mulai Task 4. Empat varian: **Biru** (latar `primary`, teks putih, hover `primary-strong`), **Garis** (latar `surface`, garis 1,5 px `primary`, teks `primary`, hover latar `primary-soft` dengan teks `primary-strong` 5,81:1 sejak `panel-figma-v4` K20, **[turunan PF30]**), **Kuning** (latar `accent`, teks `ink`, garis 2 px `ink` di atas latar terang; tanpa garis hanya di atas biru, `onPrimary`), dan **Lembut** (latar `primary-soft`, teks `primary-strong`, hover garis 1,5 px `primary-strong`). Dua ukuran: Besar `min-h-12` (48 px, padding samping 22 px) dan Sedang `min-h-11` (44 px, padding samping 16 px; Figma 40 px dinaikkan ke 44 px, R2.5). Semua bersudut 12 px, jarak ikon 8 px, teks 14/20 berat 600. Biru dan Kuning adalah tombol isi: paling banyak satu terlihat per layar (R2.2).
- Sejak `public-refresh` (pemilik repo, 9 Desember 2026), halaman publik punya lapisan depan: tombol utama pembuka, tombol "Tanya pengelola" di blok tanya, tombol WhatsApp kamar, pelat kode kamar di kartu, dan launcher chat memakai bayangan halus `shadow-front` (`0 6px 16px` warna `ink` 18%), bukan halo berwarna. Bilah WhatsApp tetap memakai bayangan atasnya sendiri. Kartu tetap tanpa bayangan. Sejak `public-redesign`, tombol aksen kuning juga bertepi `ink` 2 px dengan teks `ink`.

## Gerak

Keputusan M-A dan M-B, 15 Desember 2026. Semua durasi berasal dari `:root` di `web/app/globals.css`. Kurva `--motion-ease` adalah `cubic-bezier(0.2, 0, 0, 1)` agar tanggapan terasa segera dan melambat mendekati akhir.

| Token | Durasi | Penggunaan |
| --- | --- | --- |
| `--motion-fast` | 120 ms | Tekan dan lepas, warna sorot kontrol |
| `--motion-base` | 180 ms | Panah rincian dan pergantian status |
| `--motion-enter` | 240 ms | Masuk bagian, panel dan titik chat |

- Sorot berlaku hanya di `(hover: hover)`, termasuk varian `hover:` Tailwind. Tekan berlaku juga pada layar sentuh. Fokus langsung memakai garis v4. Warna, batas dan bayangan mengikuti token yang ada. Pilihan dan hasil tetap dinyatakan lewat nama, teks, ikon atau keadaan bawaan.
- Hanya `transform` dan `opacity` untuk gerak. Jangan mengubah geometri alur, menggerakkan H1, banner atau foto pertama. Bagian terpilih di bawah layar boleh muncul sekali, maksimal 8 px. Tanpa JavaScript, isi tidak menunggu kelas animasi. Tidak ada parallax atau putaran otomatis.
- Saat gerak dikurangi atau dicetak, semua durasi menjadi nol. Panah tetap menunjukkan keadaan buka-tutup. Teks tunggu tetap muncul selama permintaan berjalan. Cetak Ringkasan dan poster tetap A4.
- Pada kartu, hanya label "Lihat kamar" yang bergeser. Di galeri, titik aktif mengikuti pilihan foto dan gulir manual. Pada pencarian, teks tunggu, pesan gagal dan kepala hasil diberi isyarat singkat. Jangkar memandu ke judul bagian. Jawaban FAQ tetap memakai `details` bawaan.
- Satu `IntersectionObserver` mengamati petak status, lokasi dan FAQ Beranda, serta kelompok biaya dan aturan. Setelah pertama terlihat, pengamatan tiap bagian berhenti. Lewati bagian yang sejak awal sudah tampak, dituju langsung, atau memiliki fokus keyboard. Detail kamar tidak memasang pengamat untuk gerak masuk. Fasilitas dan lokasi langsung tampil diam.
- Chat terbuka dengan perubahan opasitas tanpa menggeser isian. Saat ditutup, panel hilang langsung dan fokus kembali. Hanya giliran terbaru sejak panel dibuka dan peringatan yang mendapat isyarat masuk. Tiga titik bergerak satu kali lalu diam, sementara teks tunggu tetap ada.
- Di panel, ikon menu aktif dan ikon segmen yang sedang disimpan memberi isyarat pilihan. Tombol simpan dan Urungkan merespons keadaan sibuk. Isi pemberitahuan, pesan formulir, status salin dan dialog muncul singkat. Fokus, durasi pesan serta hasil penyimpanan mengikuti kontrol asal.
- Pada Bagikan, judul kelompok prioritas dan tujuan "Ke teks bagikan" menandai hasil. Pada Ringkasan dan Indikator, penanda berlaku untuk bahan pertimbangan, keadaan kamar, hasil keterisian dan tujuan perbandingan. Judul bulan dan nilai angka langsung tampil dalam bentuk akhir.

## Ikon

- SVG garis (stroke) di dalam kode, `aria-hidden="true"`, di satu berkas `web/components/ui/icons.tsx` **[turunan]**.
- Tanpa emoji dan tanpa logo WhatsApp resmi. Tombol WhatsApp memakai ikon gelembung pesan biasa.
- Tanda © di atribusi peta ("© kontributor OpenStreetMap") adalah teks, bukan emoji; `web/tests/no-emoji.test.ts` hanya mengecualikan tanda itu tanpa penanda variasi emoji (`public-catalog` task 7) **[turunan]**.
- Daftar awal **[turunan]**: rumah, centang, gembok, lingkaran info, mata, mata dicoret, panah, salin, penanda peta, gelembung pesan, printer (`room-promotion` PR8), bagikan (`room-promotion` PR8), panah lipat `chevron-down` (`model-service-chatbot`), serta `close`, `chevron-left`, `chevron-right`, dan `sliders` (`responsive-public` revisi 1 Des 2026). Piktogram `public-redesign` (Task 4): `bolt` (petir), `snowflake` (kepingan salju), `houses` (dua rumah), `bath` (bak mandi), `star` (bintang); Task 8: `ruler` (penggaris, fakta ukuran kamar); Task 9: `banknote` (uang kertas, topik pembayaran dan jaminan) dan `clock` (jam, topik jam malam); Task 11a: `bed` (tempat tidur, judul `"Fasilitas kamar"`). Ikon `public-figma-v4` Task 3 (Figma v4): `send` (pesawat kertas, tombol kirim chat), `image` (gambar, kartu kamar terkait chat), `grid` (petak, grid status), `user` (orang, sekamar berdua), `plus` (tambah, akordeon tanya-jawab), dan `arrow-left` (panah kiri, tombol Kembali halaman kamar). Revisi 15 Desember 2026: `BotIcon` (`bot`: kepala robot sederhana dengan kotak membulat, dua mata, dan antena, jelas di 16–24 px), dipakai khusus di elemen chatbot (peluncur mengambang, tombol `"Tanya chatbot"`, kepala panel chat, dan avatar bot); semua `"Tanya pengelola"` dan tautan WhatsApp tetap `MessageIcon`.

## Status

Status selalu berupa teks, ikon, dan warna, tidak pernah hanya warna (C4 `public-catalog`; `public-catalog` R7.11).

| Status | Label | Latar | Teks dan ikon | Ikon | Garis |
| --- | --- | --- | --- | --- | --- |
| `available` | Tersedia | `available-bg` | `available-ink` | centang | tanpa |
| `occupied` | Terisi | `occupied-bg` | `occupied-ink` | gembok | tanpa |
| `unconfirmed` | Belum terkonfirmasi | `unconfirmed-bg` | `unconfirmed-ink` | lingkaran info | 1,5 px putus-putus `unconfirmed-line` |

- Belum terkonfirmasi tidak pernah memakai ikon centang, warna tersedia, atau label "Tersedia" (`public-catalog` R1.5).
- Di halaman publik (`public-figma-v4`, Figma `v4/Status`, 10 Desember 2026; menggantikan abu-abu `public-redesign` R3) belum terkonfirmasi berupa pil krem `#FFF7E6` dengan teks dan ikon cokelat `#92400E`, garis putus-putus 1,5 px oranye tua `#B45309`, ikon lingkaran info, dan teks; latarnya jauh lebih pucat dari kuning aksen `#FFC83D` dan tidak pernah berwarna tersedia. Tersedia berupa pil hijau muda `#DCFCE7` dengan teks `#166534`; terisi berupa pil abu kebiruan muda `#E2E8F0` dengan teks dan ikon gembok `#334155` (`public-figma-v4` Task 3). Nilainya adalah token akar `available-*`, `occupied-*`, dan `unconfirmed-*` di "Token warna" (sebelum `panel-figma-v4` Task 1 lewat timpaan publik); kelas `StatusPill` tidak berubah, dan sejak `panel-figma-v4` Task 1 pil di panel sama dengan pil publik.
- Ukuran pil publik (`public-figma-v4` Task 3, diperbaiki 10 Desember 2026): teks 12/16 px berat 500 dengan jarak huruf 0,2 px, sesuai aturan keterangan 12–13 px. Ini keputusan pemilik repo 10 Desember 2026 yang menyimpang dari gaya "Mikro" 11 px di Figma `v4/Status`; padding tetap dari Figma, yaitu 4 px atas-bawah, 8 px kiri, 10 px kanan, ikon 14 px. Ukuran ini diberikan aturan CSS `span[data-status]` di `web/app/globals.css` (di luar layer, sehingga menang atas utilitas pil), bukan dengan mengubah `StatusPill`. Sampai `panel-figma-v4` Task 1 aturannya `[data-theme="public"] span[data-status]` dan pil di panel 13 px; sejak itu berlaku di semua halaman **[turunan PF8]**.
- Pil publik tidak punya cincin dan tampil sama di semua tempat. *(Riwayat)* Sejak `public-figma-v4` Task 11 papan `sign` halaman kamar tidak ada lagi, dan di Task 21 (11 Desember 2026) pilihan `onSign` di `StatusPill` dan `RoomStatus` dihapus. Sebelumnya, di atas papan `sign` (halaman kamar, lewat `RoomStatus onSign`), `StatusPill onSign` menambah cincin luar 1 px `sign-ink-2` (`ring-1 ring-sign-ink-2`) pada ketiga status, sehingga batas pil terhadap papan 9,00:1 (pemilik repo, 10 Desember 2026). Latar, teks, ikon, dan garis putus pil tidak berubah. Pil di kartu katalog, di panel, dan di tempat lain tanpa cincin. Hitungan dengan nilai publik v4: `occupied-bg`/`sign` 10,74; `unconfirmed-line`/`sign` 2,64; `available-bg`/`sign` 12,06; `unconfirmed-bg`/`sign` 12,42; `sign-ink-2`/`sign` 9,00.
- Mockup menulis "Belum dikonfirmasi". Teks mockup mengikuti label yang berlaku di repo, yaitu "Belum terkonfirmasi", termasuk di kotak jumlah panel. Kalimat di halaman publik tetap seperti `public-catalog` requirements, jawaban 8: "Ketersediaan belum dikonfirmasi" (pemilik repo, 23 November 2026).
- Label data simulasi: latar `simulated-bg`, teks `simulated-ink`. Di halaman detail dengan teks label yang sudah ada (`SIMULATED_DATA_LABEL`, `SIMULATED_STATUS_LABEL`); di kartu katalog cukup satu label kecil "Simulasi" (pemilik repo, 24 November 2026).

## Susunan layar

Halaman publik di bawah ini mengikuti v4 "Biru" (`public-figma-v4`, Task 3–21; menggantikan Arah 2 "Papan petunjuk" `public-redesign`). Butir bertanda *(Riwayat)* menjelaskan susunan lama dan tidak berlaku lagi. Aturan yang berlaku di semua layar publik:
- paling banyak satu tombol isi (Biru atau Kuning) terlihat per layar (R2.2; `web/e2e/one-filled-button.spec.ts` memeriksa 5 ukuran per tinggi layar);
- tautan dalam kalimat bergaris bawah; di atas biru dan navy tautan putih atau biru muda bergaris bawah;
- wadah berlatar `primary` memakai `.on-primary` dan wadah `navy` memakai `.on-navy`, sehingga penanda fokusnya putih.

Bukti tampilannya 13 tangkapan layar di `docs/testing/responsive-public/` (dibuat ulang di `public-figma-v4` Task 21).

### Katalog `/` (`public-catalog` & `responsive-public`)

- Tombol isi di Beranda: bilah bawah `"Tanya pengelola"` Biru di HP, tombol `"Cari kamar"` Biru mulai `1024 px`, dan tombol Kuning ajakan survei mulai `1024 px` (jauh di bawah), sehingga paling banyak satu terlihat per layar (`one-filled-button.spec.ts`, Task 19). Kuning di banner hanya pil jumlah kamar (bukan tombol). *(Riwayat: kepala dan saringan `ink`, launcher papan navy `public-redesign` Task 10, dan tombol aksen panel `"Ada pertanyaan?"`; dihapus `public-figma-v4` Task 5–12.)*
- Kepala v4 (`public-figma-v4` Task 4, 10 Desember 2026; menggantikan kepala `sign` `public-redesign` Task 4): putih penuh (`bg-surface`) menempel (`sticky top-0 z-30`, revisi 15 Desember 2026: selalu di atas seluruh isi `<main>` dan di bawah widget chat serta tautan lewati) dengan garis bawah 1 px `card-line`; ikon rumah di kotak `primary` 40 px sudut 12, nama kost 15/22 berat 600, dan baris penanda peta + kota 12/16 `ink-3` (12 px, bukan Mikro 11 px Figma, mengikuti aturan keterangan 12–13 px). HP (`< 768 px`): tombol ikon chatbot bulat 44 px putih berbayang `--shadow-card` (jika `ML_BASE_URL` terisi & JS aktif), tanpa tautan WhatsApp. Mulai `768 px`: tombol Garis Sedang `"Tanya chatbot"` (syarat sama) dan `"Tanya pengelola"` (`wa.me` pesan umum; tidak dirender tanpa nomor). Mulai `1024 px`: navigasi `"Navigasi utama"` dengan tautan `"Beranda"`, `"Kamar"` (`#kamar`), `"Lokasi"` (`#lokasi`), dan `"Biaya & aturan"`, masing-masing 44 px; di halaman lain jangkarnya `/#kamar` dan `/#lokasi`. Kepala tidak memuat tombol isi.
- Banner Beranda v4 (`public-figma-v4` Task 5, 10 Desember 2026; menggantikan papan pembuka `public-redesign` di bawah ini): banner `primary` sudut 24 px (32 px mulai `1024 px`) dengan dua lingkaran dekoratif dan ikon rumah 56 px (HP) yang `aria-hidden`. Isinya:
  - pil kuning `"N kamar tersedia"` (`" sekarang"` mulai `1024 px`), teks `ink` tanpa tepi, hanya bila N > 0 dan hanya menghitung kamar tersedia;
  - H1 dari profil kost, putih 30/38 px (48/58 px mulai `1024 px`), berat 700;
  - satu paragraf putih 13/20 px (15/24 px mulai `768 px`);
  - (sejak `public-figma-v4` Task 8 tidak ada tautan FAQ di banner; tautan `catalog-faq-link` menjadi "Lihat semua" di tanya-jawab Beranda).

  Mulai `768 px`, kolom kanan `7:5` memuat, bertumpuk (Task 16: kartu listrik di atas, urutan semua frame):
  - kartu putih "Listrik termasuk harga kamar" dengan tautan `primary-strong`;
  - kartu putih "Mulai dari" dengan harga `primary` 20/28 px dan `"/bln"`, dari `startingMonthlyPrice`: kamar tersedia, bukan simulasi, harga lebih dari 0; tidak tampil bila tidak ada;
  - mulai `1280 px`, lingkaran putih 240 px berikon rumah sebagai hiasan. Di `1024–1279 px` tanpa ilustrasi; kedua kartu rata kanan (frame `72:533`, Task 16).

  Di bawah `768 px` sisi kanan banner tidak tampil: fakta listrik menjadi butir "Kenapa di sini" (Task 8), dan harga menunggu bilah bawah (Task 10). Wadah sisi kanan tidak memakai `.on-primary`, sehingga fokus tautan kartu listrik garis `ink` 3 px. Banner tidak memuat tombol. Semua nilai ada di HTML pertama tanpa ruang cadangan.
- *(Riwayat, digantikan banner v4 di atas)* Papan pembuka (`public-redesign` R1, Task 4; menggantikan tiga lapis `public-refresh`): papan berlatar `sign` (selebar layar di HP, radius 12 px mulai `768 px`) berisi H1 dari profil kost (`"Kost putra dekat kampus UPN Surabaya"`, `"Kost putri …"`, atau `"Kost dekat kampus UPN Surabaya"` untuk campur atau profil kosong) putih 34/44/54 px berat 700, satu paragraf `sign-ink-2`, dan daftar fakta putih berpiktogram (kotak 36 px `surface` dengan ikon garis `sign`; centang di kotak `available-bg` untuk `"N kamar tersedia"` bila N > 0; petir untuk `"Listrik termasuk harga kamar"` dengan satu tautan putih bergaris bawah `"Lihat biaya & aturan kost"` bila profil berkata termasuk; kepingan salju untuk `"Ada kamar ber-AC"`; dua rumah untuk `"Rumah depan & belakang"`). Judul dan fakta ada di HTML pertama dengan nilai akhirnya, tanpa ruang cadangan; daftar fakta tidak dirender bila kosong. Tombol aksen kuning bertepi `ink` (`"Lihat kamar tersedia"` ke `/?tersedia=1#kamar`, atau `"Lihat semua kamar"` ke `#kamar`) menumpang separuh di tepi bawah papan, ditambah tombol garis `"Tanya pengelola"` berlatar `surface` mulai `768 px`; keduanya dalam alur biasa (margin negatif), sehingga tidak menutupi teks dan tidak menggeser tata letak. Fokus kedua tombol: cincin putih 2 px di dalam garis `ink` 3 px, terlihat di atas papan dan di atas latar. Tanpa label kecil di atas judul, tanpa gambar rumah, tanpa animasi masuk. Di Desktop isi papan `7:5`: judul dan paragraf di kiri, fakta di kanan; kartu Lokasi tidak lagi di samping papan (Q2).
- Pemberitahuan data simulasi dalam satu baris ringkas, bila ada kamar simulasi (`public-catalog` R1.12).
- Kartu "Cari kamar" v4 (`public-figma-v4` Task 6, 10 Desember 2026; menggantikan segmen radio di butir berikut): form GET murni tanpa JS dalam kartu putih sudut 20 px berbayang `--shadow-card`. Isinya tiga baris pemilih asli `<select>`: `Pendingin` (`ac`: Semua/AC/Non-AC), `Rumah` (`rumah`: Semua/Rumah depan/Rumah belakang), dan `Kamar mandi` (`kmd`: Semua/Kamar mandi dalam). Tiap baris punya kotak ikon `primary-soft` 32 px, label terlihat 12/16 `ink-3`, nilai 13/18 berat 500, chevron, garis `control-line`, dan tinggi pemilih minimal 44 px. Ditambah kotak centang `Hanya yang tersedia`. Tanpa pemilih tipe kamar dan tanpa baris chip Semua/Tersedia/AC/Non-AC.
  - Tombol `"Cari kamar"`: Garis Besar di HP dan `768–1023 px` (frame `73:620`: tidak ada tombol isi di layar pertama Tablet; Task 16), Biru Besar mulai `1024 px`. `"Reset"` berupa Lembut Sedang saat ada saringan.
  - Susunan: HP `<details>`/`<summary>` `"Cari kamar"` / `"Cari kamar · N"`, terbuka bawaan tanpa saringan dan terlipat bila ada saringan. `768–1023 px` dua baris; mulai `1024 px` lima kolom sejajar.
  - Form berjudul tersembunyi `<h2 class="sr-only">Cari kamar</h2>` (sebelumnya `h3`; `public-figma-v4` Task 21, keputusan pemilik 11 Desember 2026). Kartu ini langsung mengikuti H1 banner, jadi `h3` melompati satu tingkat dan menurunkan audit Lighthouse `heading-order` (`docs/testing/lighthouse.md` bagian 11 dan 12).
  - Chip saringan aktif HP: gaya Lembut, latar `primary-soft`, teks dan ikon tutup `primary-strong` 13 px 500, tinggi 44 px, garis bawah saat hover, tautan GET untuk menghapus. Bukan biru penuh seperti Figma, supaya paling banyak satu tombol isi per layar (keputusan pemilik 11 Desember 2026).
- *(Riwayat, digantikan kartu "Cari kamar" v4 di atas)* Saringan kamar (`room-filter` & `responsive-public` **[turunan RP9]**): form GET murni tanpa JS dengan tombol segmen radio (`Pendingin`: `Semua`/`AC`/`Non-AC`; `Rumah`: `Semua`/`Depan`/`Belakang`), dua kotak centang (`Kamar mandi dalam`, `Hanya yang tersedia`), tombol `"Terapkan"` berlatar `ink`, dan tautan `"Reset"` saat aktif. Segmen terpilih berlatar `ink` (`public-refresh`). Sejak `public-redesign` Task 5 (R6.3) saringan berada di dalam bagian `"Semua kamar"`, di bawah judul: mulai `768 px` satu bilah horizontal selebar daftar (segmen, kotak centang, lalu `"Reset"` dan `"Terapkan"` di kanan; judul `"Saring kamar"` hanya untuk pembaca layar); di HP diringkas dalam `<details>`/`<summary>` `"Saring"` / `"Saring · N"` plus chip saringan aktif yang dapat dihapus via tautan GET. Jumlah hasil hanya di kepala bagian.
- Daftar kartu v4 (`public-figma-v4` Task 7, 11 Desember 2026; menggantikan jalur rumah dan baris kamar di dua butir berikut; Q4, Q5, Q13):
  - Kartu "Cari kamar" menumpang di tepi bawah banner (margin atas negatif; banner diberi ruang bawah 64 px).
  - Tanpa saringan: judul `"Kamar tersedia"` 22/30 (26/36 mulai `1024 px`), jumlah hasil, tautan `"Lihat semua N kamar"` ke `#status-kamar`, lalu hanya kamar tersedia dalam urutan katalog. Tautan berada di bawah judul dan jumlah hasil, rata kiri, di semua lebar, supaya peluncur chat (`fixed`, kanan bawah) tidak menutupinya (permintaan pemilik 11 Desember 2026; sebelumnya di ujung kanan baris judul). Dengan saringan: judul `"Hasil saringan"`, semua kamar yang cocok, dan keadaan kosong + Reset seperti sebelumnya.
  - Kartu: putih sudut 20 berbayang `--shadow-card`, foto 180 px sudut 16 (latar `photo`; pengganti `photo`/`photo-ink`) dengan pil status kiri atas dan pelat kode putih teks `primary` kanan atas; judul `"Kamar {kode}"` 18/26, tipe dan nama dipisah koma, baris rumah + tanggal pendek, tanggal tersedia bila ada, chip `primary-soft`/`primary-strong` 12 px untuk luas (bila tercatat), AC, dan fasilitas; harga 20/28 `primary` + "per bulan"; tombol Lembut Sedang `"Lihat kamar"` sebagai bagian dari satu tautan kartu. AC ditulis sekali. HP satu kolom, `768–1023 px` dua kolom, mulai `1024 px` kartu mendatar dengan foto di kiri: `260 × 260` di `1024–1279 px` dan `340 × 260` mulai `1280 px` (Task 16); baris harga boleh turun.
  - "Info kosong": kartu `primary-soft` sudut 20 dengan ikon jam, `"Belum ada kamar yang kosong"` (0 tersedia, semua lebar) atau `"Kamar lain sedang terisi"` (1 tersedia, mulai `1024 px` di kolom kanan), kalimat jumlah dari data, tombol Garis `"Tanya pengelola"` (templat umum, hanya bila nomor ada), dan tautan ke grid status. Kalimat jumlah (`public-figma-v4` Task 18, `roomsInfoCountText`) menyebut kamar terisi dan belum terkonfirmasi terpisah ("{o} kamar terisi dan {u} kamar belum terkonfirmasi saat ini.", atau hanya bagian yang ada); kamar belum terkonfirmasi tidak pernah disebut terisi.
  - 0 kamar tersedia tanpa saringan (`public-figma-v4` Task 18, frame `67:366`): bagian daftar (`"Kamar tersedia"`, hitungan, `"Lihat semua N kamar"`) tidak dirender; kartu `"Belum ada kamar yang kosong"` menggantikannya dan memegang `#kamar` (mulai `1024 px` di sel kiri 8/12). Bentuk kartu: lingkaran putih `44 px` dengan jam, judul 18/26, kalimat 15/24 `ink-2`, tombol Garis Besar selebar kartu berikon pesan, tautan `"Lihat status semua kamar"` 13/18 `primary-strong` bergaris bawah dengan chevron. Pil jumlah banner, `"Mulai dari"`, dan harga bilah bawah tidak tampil; bilah bawah tinggal satu tombol penuh.
  - Grid `"Status N kamar"` (`#status-kamar`): semua kamar publik tanpa saringan, per rumah (`"Rumah depan"`, `"Rumah belakang"`, `"Letak belum dicatat"`), legenda tiga pil berlabel penuh, petak tautan minimal 44 × 44 (5 kolom HP dan 8 kolom `768–1023` selebar baris; mulai `1024 px` 10 petak tetap `51 × 44` berjarak 6, mulai `1280 px` `54 × 44` berjarak 8, Task 16) sudut 10 dengan ikon centang/gembok/info dan kode 12 px; tersedia `available-bg` bergaris `available-ink`, terisi `occupied-soft-bg`, belum terkonfirmasi `unconfirmed-bg` bergaris putus `unconfirmed-line`; nama aksesibel "Kamar {kode}, tersedia|terisi|belum terkonfirmasi".
    - **Keterbatasan (keputusan pemilik 11 Desember 2026, temuan Task 19, tidak diperbaiki):** mulai `1024 px` petak `51`/`54 px` terlalu sempit untuk kode panjang, jadi kode seperti `CONTOH-01` terpotong dengan elipsis (`CON…`). Kode kamar produksi saat ini cukup pendek sehingga muat, dan nama aksesibel petak tetap memuat kode lengkap. Kode ditandai `translate="no"`.
  - Garis jalur dan token `route-*` tetap dihapus. Sejak keputusan M-B, bagian di bawah layar pertama boleh muncul sekali sesuai bagian Gerak.
- "Kenapa di sini" (`public-figma-v4` Task 8, 11 Desember 2026; R10): butir hanya dari profil kost publik dan entri FAQ terverifikasi dan aktif, satu per topik dalam urutan jaminan, jam malam, listrik, keamanan. Judul dari pertanyaan, isi dari jawaban; butir listrik berjudul `"Listrik termasuk harga kamar"` bila profil berkata termasuk, berisi jawaban entri listrik bila ada. Topik tanpa entri tidak dirender; tanpa butir atau saat FAQ gagal dibaca, bagian tidak dirender. Kartu putih sudut 16 dengan kotak ikon `primary-soft` 36 px (42 px desktop), judul 15/22 600, isi 12/16 `ink-3`. HP grid 2 kolom sesudah grid status; `768–1023` empat sejajar; mulai `1024 px` daftar baris di kolom kanan sebelah grid status.
- Tanya-jawab Beranda `"Biaya & aturan"` (Task 8; R11): lima entri pertama dalam urutan `/biaya-dan-aturan` sebagai `<details name="home-faq">` tertutup (tiga di HP dan `768–1023`, lima mulai `1024 px`; revisi 15 Desember 2026: atribut `name` yang sama membuat hanya satu pertanyaan terbuka sekaligus tanpa JavaScript atau state React, dan semua tetap bisa ditutup), baris `<summary>` minimal 44 px dengan kotak plus 28 px `primary-soft` sebagai hiasan, jawaban 13/20 `ink-2`, tautan `"Lihat semua"` `primary-strong` bergaris bawah ke `/biaya-dan-aturan` (`catalog-faq-link`). Tidak dirender tanpa entri atau saat FAQ gagal dibaca. Sejak Task 9 di kanan "Lokasi" mulai `1024 px` (sejak Task 16 kolom 6/12), selebar halaman di bawahnya.
- *(Riwayat, digantikan daftar kartu v4 di atas)* Bagian `"Semua kamar"` (judul 26/28 px) dengan jumlah hasil dan keterangan urutan `"Di tiap rumah, kamar tersedia tampil lebih dulu, lalu yang belum terkonfirmasi, lalu yang terisi."`, lalu jalur rumah satu kolom di semua ukuran (`public-redesign` R4): `"Rumah depan"` lalu `"Rumah belakang"`, dan `"Letak belum dicatat"` terakhir hanya bila ada kamar tanpa letak yang dikenal. Tiap jalur: tag nama rumah (`h3`, teks putih di atas `route-front`, `route-back`, atau `ink-2` untuk letak belum dicatat) dengan jumlah kamar, lalu baris kamar yang digantung pada garis 6 px berwarna rumah (`ink-3` untuk letak belum dicatat) dengan penanda bulat putih bergaris warna yang sama. Garis dan penanda dekoratif; nama rumah juga tertulis di setiap baris. Saringan `Rumah` menyisakan satu jalur. Gerak satu-satunya di halaman publik (R10, Task 7): garis jalur tergambar dari atas ke bawah (`scaleY` 0,08 ke 1, hanya `transform`) selama jalurnya masuk layar saat digulir (`animation-timeline: view()`, `entry 0%` sampai `entry 100%`); dengan `prefers-reduced-motion: reduce` atau di browser tanpa dukungan, garis diam dan tergambar penuh.
- *(Riwayat)* Baris kamar (`public-redesign` R6.1, R6.2), seluruh baris satu tautan, garis `card-line`, radius 8 px, hover garis `ink`:
  - HP: foto `96 × 96` di kiri selama dua baris; di kanan pelat kode `sign` teks putih 15 px dengan pil status di sebelahnya, tipe dan nama kamar dipisah koma ("Standar, Kamar sudut"; `public-redesign` R6.1, Task 12a) dengan label kecil "Simulasi" bila perlu, baris letak, AC, luas, dan tanggal pendek yang dipisah koma (misalnya "Rumah depan, AC, 12 m², Diperbarui 23 Nov"; kamar belum terkonfirmasi tanpa keterangan status di baris ini), tanggal tersedia bila ada, lalu harga 20 px `ink` + "per bulan"; di bawahnya selebar baris fasilitas paling banyak empat, lalu "dan {n} lainnya" (C3), dipisah garis `card-line`;
  - mulai `768 px`: foto `176 × 132`, isi yang sama di tengah dengan fasilitas di bawahnya, dan kolom kanan berisi harga 24 px rata kanan serta teks `"Lihat kamar"` bergaris bawah (bukan tautan kedua);
  - kamar terisi tidak dipudarkan; letak kosong atau tak dikenal ditulis `"Letak belum dicatat"`.
- *(Riwayat; blok "Ada pertanyaan?" dihapus `public-figma-v4` Task 10, lihat butir bilah bawah)* Kolom samping (`public-redesign` R6.4, R6.5, Task 6): panel `"Paling banyak ditanyakan"` (`popular-rooms`; daftar 1 kolom; sumber, periode, keadaan kosong, dan keadaan gagal tetap sama) lalu panel `"Ada pertanyaan?"` (tombol WhatsApp `"Tanya pengelola"`: aksen di bawah `1024 px`, tombol garis berlatar `surface` mulai `1024 px` (R2.2a); ditambah tombol garis `"Tanya chatbot"` pada HP bila `ML_BASE_URL` terisi & JS aktif). HP: keduanya di bawah daftar, satu di bawah yang lain; Tablet: berdampingan 2 kolom di bawah daftar; Desktop: kolom kanan 4/12 di samping daftar (8/12), menempel `24 px` dari atas saat digulir.
- *(Riwayat, dipecah `public-figma-v4` Task 9; lihat butir v4 di bawah)* Pita bawah: `"Lokasi"` (3fr; peta `16:7` di Desktop, tidak kurang dari `240 px`) dan `"Bagikan katalog"` (2fr; QR `80 px` HP, `88 px` Tablet, `104 px` Desktop + `"Salin tautan"`), sama tinggi, di bawah daftar dan kolom samping; di HP satu di bawah yang lain. Kartu Lokasi tidak lagi di samping pembuka (Q2).
- Setiap panel (`"Paling banyak ditanyakan"`, `"Lokasi"`, `"Bagikan katalog"`, dan di halaman kamar `"Fasilitas kamar"`, `"Lokasi"`, `"Bagikan kamar ini"`) berkepala piktogram dan judul 18 px (R6.6). Sejak `public-figma-v4` Task 21 (keputusan pemilik 11 Desember 2026, frame `72:73`) piktogramnya kotak `primary-soft` 36 px sudut 10 dengan ikon garis `primary-strong` (batas 5,81), `aria-hidden` (`PanelTitle`); *(riwayat: kotak navy `sign` dengan ikon putih, `public-redesign`)*. Sejak `public-figma-v4` Task 9, `"Paling banyak ditanyakan"`, `"Lokasi"` (juga di halaman kamar), dan `"Bagikan katalog"` berupa kartu putih v4 sudut 20 berbayang `--shadow-card` tanpa garis, padding 20 px (24 px mulai `1024 px` untuk dua yang di Beranda); `"Ada pertanyaan?"` tetap kartu radius 12 px bergaris `card-line` sampai dihapus di Task 10.
- Lokasi, tanya-jawab, ajakan survei, dan bagikan (`public-figma-v4` Task 9, 11 Desember 2026; R12, R13.1–R13.4; menggantikan pita bawah):
  - `"Lokasi"` memakai peta yang ada (minimal `240 px`, `16:7` mulai `1024 px`; Figma 150 px) dan alamat teks yang selalu tampil. `"Buka di Google Maps"` menjadi tombol Garis Sedang (putih, tepi biru 1,5 px, teks `primary`, 44 px), selebar kartu di HP.
  - Mulai `1024 px` `"Lokasi"` (6/12) di kiri tanya-jawab Beranda (6/12; Task 16, sebelumnya 8/12 dan 4/12). Tanpa tanya-jawab, `"Lokasi"` selebar halaman. Di bawah `1024 px` keduanya selebar halaman, satu di bawah yang lain.
  - Ajakan survei hanya dari entri FAQ `survei` terverifikasi pertama: judul dari pertanyaan, teks dari jawaban. Kartu `primary` sudut 24, teks putih, wadah `.on-primary`. Tombol `"Tanya pengelola"` memakai tautan umum (`whatsappGeneralUrl`, tanpa templat baru):
    - di bawah `1024 px`: putih, teks `primary-strong`;
    - mulai `1024 px`: Kuning tanpa tepi di atas biru;
    - tanpa nomor WA: hanya teks.

    Letaknya sesudah lokasi dan tanya-jawab, selebar halaman.
  - `"Bagikan katalog"` (QR dan `"Salin tautan"`) sesudah ajakan survei, selebar halaman, sebelum kaki.
  - `"Paling banyak ditanyakan"`: tipe dan nama kamar dipisah koma (`"Standar, Kamar depan"`; sebelumnya `" · "`). Sumber, periode, keadaan kosong, keadaan gagal, dan status memuat tidak berubah.
- Kaki navy v4 (`public-figma-v4` Task 9; R13.5): pita `navy` selebar layar di luar `main`, wadah `.on-navy` (fokus putih).
  - Isi: kotak rumah biru 32 px sebagai hiasan, nama putih 15 px 600, alamat putih 13 px dengan ikon penanda, dan keterangan terkunci `"Harga dan ketersediaan bisa berubah. Pastikan ke pengelola sebelum datang."` `primary-soft` 12/16. Teksnya tidak berubah.
  - Mulai `1024 px` ada dua kolom tautan `primary-soft` bergaris bawah, minimal 44 px:
    - `"Jelajahi"`: Semua kamar `#kamar`, Status kamar `#status-kamar`, Lokasi `#lokasi` (di luar Beranda `/#…`, prop `anchorBase`; Task 14);
    - `"Bantuan"`: Biaya & aturan; Tanya chatbot (tombol, hanya bila `ML_BASE_URL` terisi dan JS aktif); Tanya pengelola (tautan umum). Tanpa nomor WA, tautan Tanya pengelola diganti `"Kontak WhatsApp pengelola belum tersedia."`.
  - Di bawah `1024 px` kolom tautan tidak tampil. Tanpa nomor WA, di `768–1023 px` kaki memuat blok kecil `"Bantuan"` berisi `"Kontak WhatsApp pengelola belum tersedia."` (keputusan pemilik 11 Desember 2026), sehingga catatan itu tampil tepat sekali di setiap lebar: bilah bawah di HP, blok ini di Tablet, kolom `"Bantuan"` di Desktop.
  - Ruang bawah `160 px` di HP (bilah bawah dan peluncur di atasnya; Task 10), `112 px` di Tablet untuk peluncur chatbot, `48 px` di Desktop.
  - Pasangan kontras `surface`/`navy` 16,09 dan `primary-soft`/`navy` 13,95.
- Bilah bawah Beranda HP (`public-figma-v4` Task 10, 11 Desember 2026; R6.3, R6.5, R15.13, R16.2; FV12):
  - Bilah putih menempel di bawah layar (`fixed`), sudut atas 20, bayangan atas `0 -6px 20px rgba(38,69,153,0.12)`, ruang bawah `env(safe-area-inset-bottom)`. Hanya tampil di bawah `768 px`; tidak dicetak.
  - Isi kiri: `"Mulai dari"` 12/16 `ink-3`, lalu harga `startingMonthlyPrice` 18/24 700 `primary` dengan `"/bln"` 12/16, satu baris tanpa terpotong di 360 px. Tidak dirender saat kamar gagal dibaca atau tidak ada harga sah.
  - Isi kanan: tombol Biru Besar `"Tanya pengelola"` (`whatsappGeneralUrl`), satu-satunya tombol isi di layar HP. Tanpa nomor WA tombol diganti `"Kontak WhatsApp pengelola belum tersedia."` (keputusan pemilik 11 Desember 2026).
  - Di DOM bilah berada sesudah `main` dan sebelum kaki.
  - Peluncur chat berada 12 px di atas bilah (`data-sticky-bar`, aturan yang sama dengan bilah WhatsApp halaman kamar), atau 16 px dari bawah di `768–1023 px` saat bilah tersembunyi.
  - `scroll-padding-bottom` `96 px` di bawah `768 px`, supaya fokus keyboard tidak tertutup bilah.
- Blok `"Ada pertanyaan?"` (`#tanya-pengelola`) dihapus dari `/` (Task 10, FV12; keputusan pemilik 11 Desember 2026). `"Paling banyak ditanyakan"` kini selebar halaman mulai `768 px`. Jangkar `#tanya-pengelola` hanya ada di `/biaya-dan-aturan`.
- *(Riwayat, digantikan kaki navy v4 di bawah)* Footer (Q3): pita `sign` selebar layar di luar `main`, wadah `.on-sign`, berisi `"Kost Umik Susi, <alamat>"` (berpemisah koma seperti PD8, pemilik repo 10 Desember 2026) putih tebal dengan ikon penanda dan `"Harga dan ketersediaan bisa berubah. Pastikan ke pengelola sebelum datang."` `sign-ink-2`; ruang bawah `112 px` di HP dan Tablet agar bebas dari launcher chatbot, `48 px` di Desktop. Tautan di footer, bila kelak ada, putih bergaris bawah (`public-refresh.spec.ts` memeriksa warna terhitung).
- Launcher & panel chatbot mengambang (`model-service-chatbot` R4): tampil hanya bila `ML_BASE_URL` terisi & JS aktif, `print:hidden`.
- Widget chat v4 (`public-figma-v4` Task 12, 11 Desember 2026; R15; asumsi di `design.md` 6.6), menggantikan warna navy `public-redesign` R9:
  - Peluncur tertutup: tombol Garis (putih, tepi 1,5 px `primary`, `BotIcon` 24 px dan teks `primary`, bayangan kartu), bulat 56 px di HP dan Tablet, pil 56 px `"Tanya chatbot"` di Desktop. Terbuka: latar `navy` dengan ikon tutup putih. Posisi dan aturan naik di atas bilah tidak berubah; di halaman kamar `< 1024 px` peluncur tidak dirender (Task 11).
  - Nama aksesibel peluncur tertutup `"Tanya chatbot"` di semua lebar, sama dengan teks pil Desktop (WCAG 2.5.3; sebelumnya `"Buka chatbot"`, diubah atas permintaan pemilik 11 Desember 2026).
  - Kepala biru (`.on-primary`): avatar 40 px putih 18% berikon `BotIcon` 20 px, judul putih 16/24 600, tautan `"Chat pengelola"` putih bergaris bawah, tombol tutup bulat 44 × 44 putih 18%.
  - Sapaan dan jawaban: gelembung putih bergaris `card-line` sudut 16 (kiri atas 4) dengan avatar bot 28 px `primary-soft` berikon `BotIcon` 16 px di kirinya (hiasan, `aria-hidden`). Pesan pengunjung: gelembung `primary` teks putih sudut 16 (kanan bawah 4). Semua gelembung membungkus kata panjang (`overflow-wrap: anywhere`), sehingga tidak melebar di 360 px.
  - Lencana jawaban berupa pil kecil: `"Perlu pengelola"` krem `unconfirmed`; `"Info belum tersedia"` dan `"Di luar topik"` abu muda; `"Klarifikasi"` dan `"Jawaban cadangan"` biru muda.
  - Pil saran tetap sudut 6 px bergaris `control-line`, teks `primary-strong`, minimal 44 px. WhatsApp di jawaban: `prominent` tombol Garis Sedang selebar gelembung; `option` tautan `primary-strong` bergaris bawah minimal 44 px.
  - Memuat memakai gelembung bot dengan tiga titik `primary` dan “Sedang menyiapkan jawaban…”. Ketiga titik bergerak bergiliran sekali lalu diam. Kerangka saran tetap diam.
  - Pemberitahuan batas (`public-figma-v4` Task 13; R15.10, R15.11): bila `/api/chat` menjawab 429 `RATE_LIMITED` atau `CHAT_DAILY_LIMIT_REACHED`, panel menampilkan kartu krem `unconfirmed-bg` sudut 14 (`role="alert"`) dengan ikon jam, judul `"Batas chat hari ini tercapai"` `unconfirmed-ink`, isi pesan dari server, dan tombol WhatsApp umum Garis Sedang. Error lain tetap kotak error merah muda. Kolom tulis dan tombol kirim tidak dinonaktifkan karena batas.
  - Kamar terkait (Task 13; R15.6, Q2 A): di bawah `"Kamar terkait:"` setiap kode menjadi satu kartu tautan ke `/kamar/{code}` selebar gelembung, latar `page`, sudut 12, minimal 64 px: kotak ikon foto 52 px `photo`, `"Kamar {kode}"`, `"Lihat kamar"` `primary-strong`, dan panah. Tanpa foto, tipe, ukuran, atau harga, karena widget hanya menerima kode kamar.
  - Kolom tulis latar `page`, sudut 24, minimal 48 px, fokus garis `primary`. Tombol kirim bulat 48 px berikon pesawat kertas: Lembut saat kolom kosong, Biru saat berisi; tetap bisa ditekan saat kosong (memunculkan `"Tulis pertanyaan lebih dulu."`) dan hanya nonaktif selama mengirim.
- Bentuk status memuat v4 (`public-figma-v4` Task 17, frame `67:238`): baris `role="status"` berisi ikon memuat diam (`LoadingIcon`, lingkaran setengah `primary`, tanpa animasi) dan teksnya 13/20 `ink-2`. Di Beranda, di dalam ruang daftar yang sama, kerangka diam `aria-hidden`: kartu cari putih dengan tiga bilah `44 px` `card-line`, lalu dua kartu kamar (foto `180 px` `photo` sudut 16 dan tiga bilah). `"Paling banyak ditanyakan"` memuat di kartu putih `min-h-32`. Halaman kamar dan `/biaya-dan-aturan` hanya memakai baris status. Satu-satunya gerak di halaman publik tetap titik memuat chat (keputusan pemilik, 11 Desember 2026).
- Status memuat (keputusan pemilik repo, 8 Desember 2026, atas audit Lighthouse): selama daftar kamar dimuat, teks `"Memuat daftar kamar…"` memesan tinggi minimal satu layar (`min-h-[100svh]`) di tempat daftar (selebar halaman sejak `public-figma-v4` Task 7; sebelumnya sel daftar 8/12 di kiri kolom samping), sehingga bagian di bawahnya tetap di luar layar dan tidak bergeser saat daftar tiba. `"Memuat daftar paling banyak ditanyakan…"` memesan tinggi sedikit di bawah kartu akhir tanpa klik di tempat kartu itu: `128 px` (`min-h-32`) di semua ukuran sejak `public-figma-v4` Task 7, diterima pemilik 11 Desember 2026 (R13.3, menggantikan 176 px). Tinggi kartu tanpa klik hasil ukur (`log-1925`): 360 px 196 px, 768 px 143,5 px, 1024 px 151,5 px, 1280 px 151,5 px; `most-asked.spec.ts` menjaga ruang muat tetap di bawah angka itu (sebelumnya sekitar 146 px di 1280 px, `log-1896`; sebelumnya `176 px` di kolom samping, kartu 189 px, `log-1739`; lebih awal lagi HP `160 px`, Tablet `128 px`, Desktop `160 px`). Tampilan akhir tidak berubah. Batas: bila hasil akhir lebih pendek dari satu layar (katalog kosong, gagal, atau saringan dengan sedikit kamar), bagian di bawahnya naik setelah daftar tiba. Diukur ulang untuk jalur rumah (`public-redesign` Task 5, `log-1732`): dua kamar di dua rumah mengisi 741 px (360 × 800), 689 px (768 × 1024), dan 635 px (1280 × 800), dan satu kamar di satu rumah 402–517 px. Hasil sependek itu termasuk batas di atas; daftar kost sungguhan (sekitar 20 kamar) jauh lebih panjang dari dua kamar, jadi ruang cadangan satu layar tetap dipakai **[turunan]**.

### Detail `/kamar/{code}` (`public-catalog` & `responsive-public`)

- Halaman kamar v4 (`public-figma-v4` Task 11, 11 Desember 2026; R14, R10; asumsi di `design.md` 6.5). Di bawah `1024 px`:
  - Galeri lebih dulu, selebar layar dan menempel ke atas, `320 px` di bawah `768 px`. Di atasnya dua tombol bulat putih 44 px berbayang: Kembali (`room-back-button`, `aria-label` `"Kembali ke katalog"`, ke `/`) dan Bagikan (`room-share-button`, `aria-label` `"Bagikan kamar ini"`, ke `#bagikan`). Penghitung `"k / N"` berupa pil putih di kanan bawah foto, titik indikator di tengah bawah, keduanya 40 px dari bawah foto.
  - Lembar isi putih (`room-sheet`) menumpang 28 px di atas foto, sudut atas 28: label simulasi bila perlu, pil status v4 tanpa cincin dan pil tipe `primary-soft`/`primary-strong` (tipe saja; AC ditulis sekali di petak Pendingin), H1 `"Kamar KODE · Tipe Nama"` dengan pelat kode 26 px, baris letak berikon pin, dan catatan status 12 px `ink-3`. Harga tidak tampil di lembar; harga ada di bilah.
  - Petak spesifikasi (`room-facts`): kartu putih sudut 20, tiga kolom (Letak, Pendingin, Kamar mandi) atau empat bila ukuran tercatat; tiap petak lingkaran `primary-soft` 48 px berikon, lalu nilai, lalu label. Kamar mandi kosong `"Belum dicatat"`.
  - `"Fasilitas kamar"`: kartu putih sudut 20, chip bulat latar `page` dengan centang `primary`; tanpa fasilitas `"Fasilitas belum dicatat."`.
  - `"Yang perlu diketahui"` (`room-know`) sesudah fasilitas: butir listrik, jaminan, masuk tengah bulan, dan sekamar berdua, hanya dari profil kost dan entri FAQ terverifikasi dan aktif, dengan tautan `"Lihat semua biaya & aturan"` (`room-faq-link`) bila ada entri publik. Tanpa entri dan tanpa profil listrik bagian ini tidak dirender. Dimuat dalam batas `Suspense` sendiri, sehingga metadata dan JSON-LD tidak berubah.
  - Lalu Lokasi, `"Bagikan kamar ini"` (`id="bagikan"`), dan `"Kamar lain yang mirip"` (catatan dalam kotak `primary-soft`).
  - Bilah bawah (`whatsapp-bar.tsx`): putih, sudut atas 20, bayangan atas sama dengan bilah Beranda, `sticky bottom-0`. Isi: harga `primary` 18/24 700 dan `"per bulan, {status}"` 12/16 `ink-3`, tombol chatbot Lembut 48 × 48 (`room-chatbot-button-compact`, hanya dengan `ML_BASE_URL` dan JS), dan tombol Biru WhatsApp 48 px. Label terlihat di bawah `768 px` hanya `"WhatsApp"`; nama aksesibelnya tetap `"Tanya lewat WhatsApp"`.
  - Peluncur chatbot tidak dirender di halaman kamar pada semua lebar (R14.6; diperluas ke desktop atas keputusan pemilik 11 Desember 2026, Task 14); panel dibuka dari tombol bilah di bawah `1024 px`, dari tombol kepala dan tombol kartu mulai `1024 px`, dan saat ditutup fokus kembali ke tombol pembuka.
  - Mulai `1024 px` (`public-figma-v4` Task 14, frame `65:74`; asumsi di `design.md` 9.1): grid 12 kolom berjarak 32 px.
    - Baris 1: tautan `"Kembali ke katalog"` (`room-back-link`, `BackLink`: panah kiri 18, 13 px 600 `primary-strong` bergaris bawah, tinggi 44) menggantikan remah roti.
    - Baris 2: galeri kolom 1–7 (sudut 24, rasio 4:3, tombol bulat Bagikan 44 px di kanan atas foto, penghitung, tombol geser, gambar kecil 96 px dengan tepi terpilih 2 px `primary`) dan kartu kamar kolom 8–12 (putih, sudut 20, bantalan 28, tidak menempel sejak revisi 15 Desember 2026 sehingga ikut tergulir biasa bersama galeri): pil, H1 30 px, letak, tanggal diperbarui, garis `card-line`, harga `primary` 28 px + `"per bulan"`, tanggal tersedia, catatan belum terkonfirmasi, tombol Biru WhatsApp, tombol Garis chatbot.
    - Baris 3: kartu spesifikasi selebar grid, petak mendatar dengan lingkaran 48 px di kiri, nilai 15 px 600, label 12 px.
    - Baris 4: `"Fasilitas kamar"` kolom 1–6 (chip sudut 10) dan `"Yang perlu diketahui"` kolom 7–12 sebagai kartu putih; kolom fasilitas tetap setengah walau bagian kanan tidak ada.
    - Baris 5: Lokasi kolom 1–8 (kartu satu kolom seperti Beranda, peta 16:7) dan `"Bagikan kamar ini"` kolom 9–12 (QR 160 px dalam kotak bertepi `card-line`, tautan, tombol salin).
    - Baris 6: `"Kamar lain yang mirip"` selebar grid. Lalu kaki navy dengan jangkar `/#…`.
    - Kartu bagian mulai `1024 px` berbantalan 24 px. Satu-satunya tombol isi adalah tombol WhatsApp kamar.
  - Kaki navy tampil di halaman kamar pada semua lebar, dengan jangkar `"Jelajahi"` ke `/#kamar`, `/#status-kamar`, `/#lokasi` dan tanpa ruang bawah untuk peluncur (`floatingSpace={false}`).
  - Tetap tepat satu tautan `wa.me` kamar di halaman, dengan templat dan pencatatan klik yang sama. Tidak ada latar aksen kuning di halaman kamar.
- *(Riwayat sampai Task 11; butir di bawah ini sampai "Tampilan gagal" menjelaskan susunan `public-redesign` yang digantikan butir di atas.)*
- Papan kamar (`public-redesign` R7, Task 8; `room-sign-board`, `.on-sign`): label simulasi bila perlu, pelat kode bergaris putih 30 px (`room-code-plate`), tipe `sign-ink-2`, H1 putih 28/32 px (teks lengkapnya tetap `"Kamar KODE · Tipe Nama"`; `"Kamar "` dan `" · "` hanya untuk pembaca layar), harga putih 30 px per bulan, pil status bercincin `sign-ink-2` (`onSign`, lihat "Status"), dan tanggal pembaruan `sign-ink-2`.
- Petak fakta (`room-facts`): `<dl>` di kartu `surface`, `Letak`, `Pendingin`, `Kamar mandi`, dan `Ukuran` bila terisi; tiap fakta berpiktogram `sign` 36 px (dua rumah, kepingan salju, bak mandi, penggaris). Piktogram di samping teks di bawah `1024 px`, di atas teks di Desktop. Sejak Task 12a (`public-redesign` R7.4, R13.8, pemilik repo 10 Desember 2026) petak fakta dan `"Bagikan kamar ini"` di Desktop berada di kolom kiri, di bawah galeri dan di bawah Lokasi, karena pil launcher menutupi petak `"Kamar mandi"` ketika keduanya ada di kolom kanan; kolom kanan tinggal panel `sign`. `responsive-public.spec.ts` memeriksa 1024x768 dan 1280x800 tiap 40 px gulir: tidak ada petak fakta atau kontrol area dua kolom yang bertumpuk dengan launcher.
- `"Fasilitas kamar"`: ikon centang `ink-3`. Garis thumbnail aktif `ink`.
- Judul kartu `"Fasilitas kamar"` (piktogram tempat tidur), `"Lokasi"` (penanda peta), dan `"Bagikan kamar ini"` (bagikan) memakai kepala panel katalog: kotak `sign` 36 px dan judul 18 px (`public-redesign` R7.8, Task 11a).
- Jalur launcher (`public-redesign` R7.7, Task 11a): di bawah `1024 px` launcher memakai 72 px paling kanan layar, jadi tidak ada kontrol galeri di sana. Penghitung `"k / N"` di kiri bawah foto (Desktop tetap kanan bawah), titik indikator di tengah, dan baris thumbnail Tablet selebar wadah dikurangi 64 px. `responsive-public.spec.ts` memeriksa 360, 768, dan 1024 px dari layar pertama sampai galeri keluar layar.
- HP (`< 768 px`): kepala ringkas (`<- Semua kamar`), papan kamar, galeri selebar layar `270 px` (4:3 pada 360 px) dengan titik indikator (`#foto-k`) di atas foto (tengah bawah, pil gelap semi-transparan, area ketuk `24 × 44 px`, tanpa ruang kosong di bawah foto; titik dan penghitung hanya bila foto lebih dari satu), petak fakta, tombol chatbot ringkas, `"Fasilitas kamar"` 2 kolom, Lokasi, Bagikan ringkas (QR `80 px`), tautan biaya dan aturan, `"Kamar lain yang mirip"`, lalu bilah WhatsApp menempel. Papan di atas galeri supaya kode, harga, dan status terbaca tanpa menggulir; foto pertama tetap tampil penuh di layar pertama `360x800` dan tetap dimuat lebih dulu (PD7, `log-1756`).
- Tablet (`768–1023 px`): urutan HP dalam wadah maks `768 px`, galeri `16:10` + thumbnail, petak fakta 3 kolom, `"Fasilitas kamar"` 3 kolom, `Lokasi (3fr) | Bagikan (2fr, QR 88 px)`, dan bilah menempel.
- Bilah WhatsApp (`< 1024 px`, `whatsapp-bar.tsx`): bilah `sign` (`.on-sign`) menempel di bawah layar dengan bayangan atasnya sendiri; harga putih, keterangan `"per bulan, {status}"` berpemisah koma, dan tombol aksen kuning bertepi `ink`.
- Desktop (`>= 1024 px`): kepala katalog + remah roti `"Semua kamar / KODE"`, lalu grid `7:5`. Kiri: galeri `4:3` dengan tombol prev/next `44 px`, penghitung `"1 / N"`, dan baris thumbnail 4 kolom (tombol prev/next melompat tanpa gulir halus bila `prefers-reduced-motion: reduce`, R13.2); petak fakta; kartu `"Fasilitas kamar"` 3 kolom; kartu Lokasi 2 kolom (teks alamat dan `"Buka di Google Maps"` rapat di atas kiri, peta `16:10` kanan); kartu `"Bagikan kamar ini"`. Kanan (menempel saat digulir): panel `sign` (`room-summary-panel`) berisi papan kamar, tombol aksen `52 px` `"Tanya kamar ini lewat WhatsApp"`, dan tombol garis `sign-ink-2` berteks putih `"Tanya chatbot soal kamar ini"` (jika `ML_BASE_URL` terisi & JS aktif), dan hanya itu. Petak fakta ada di kolom kiri di bawah galeri, dan kartu `"Bagikan kamar ini"` di kolom kiri di bawah Lokasi, dengan QR `88 px` dan kolom tautan selebar kartu tanpa terpotong (Task 12a). Tanpa bilah menempel.
- Satu-satunya latar aksen di halaman kamar adalah tombol WhatsApp kamar (di bilah atau di panel). Tetap tepat satu tautan `wa.me` kamar di `<main>`. Launcher chatbot naik di atas bilah WhatsApp (`bottom = tinggi bilah + 12 px`) pada `< 1024 px` sehingga tidak pernah menutupi tombol WhatsApp.
- Tampilan gagal dan kamar tidak ditemukan v4 (`public-figma-v4` Task 17, frame `67:306` dan `67:339`): satu kartu putih bersama (`PageStateCard`, sudut 20) dengan lingkaran info `48 px` `primary-soft`, judul 18/26, isi 15/24, tombol Garis selebar kartu `"Muat ulang"` (tautan biasa ke URL yang sama, permintaan baru tanpa JavaScript), dan tautan kembali `primary-strong` bergaris bawah. Dipakai `room-failed`, `public-faq-failed`, `catalog-failed` (judul `h2`, tanpa tautan kembali), dan `room-not-found` (tanpa "Muat ulang"). Kepala tampil di HP saat halaman kamar gagal (CSS `has()`) dan di halaman kamar tidak ditemukan. *(Riwayat, `public-redesign` R7.6: tautan kembali `ink` bergaris bawah dan tombol garis `rounded-md`.)* kamar tidak ditemukan dirender lewat `web/app/(public)/kamar/[code]/not-found.tsx` di dalam pembungkus publik, sedangkan halaman tidak ditemukan akar untuk URL lain memakai token akar (teal sampai `panel-figma-v4` Task 1, biru `primary` sejak itu).
- **Tanpa JavaScript (`motion-interactions` tugas 2)** dokumen HTML memuat isi yang dibaca di server, termasuk kartu gagal dan "Muat ulang". Keterbatasan `public-figma-v4` Task 21 teratasi. Browser bisa mengikuti tautan dan mengirim saringan GET tanpa menunggu penggantian status memuat oleh skrip. Penyegaran data browser mempertahankan struktur formulir. Permintaan aliran umum masih memakai `Suspense` terpisah.
- Pembaruan 3 Desember 2026 (keputusan pemilik repo): catatan "Pesan bisa diubah sebelum dikirim." tidak lagi tampil di halaman kamar (`public-catalog` R3.10 dicabut), dan titik galeri HP dipindah ke atas foto.

### Biaya dan aturan `/biaya-dan-aturan` (`kost-faq`, `public-redesign` R8, Task 9)

- Sejak `public-figma-v4` Task 15 (11 Desember 2026; frame `66:167` HP dan `66:301` desktop; asumsi di `design.md` 9.2), menggantikan butir riwayat di bawah:
  - Kepala dengan `"Biaya & aturan"` bertanda `aria-current="page"` (biru 600) mulai `1024 px`; jangkar `/#…`.
  - Tautan `"Kembali ke katalog kamar"` (`BackLink` yang sama dengan halaman kamar), lalu blok judul tanpa latar (`faq-heading`): label `"Informasi umum, {nama}"` 12 px `ink-3`, H1 30/38 (36/44 mulai `1024 px`), subjudul 13/20 (15/24) `ink-2`.
  - Daftar topik berupa tautan jangkar biasa, tanpa status aktif dan tanpa skrip: chip Lembut 44 px sudut 10 yang membungkus di bawah `1024 px`; mulai `1024 px` kartu putih 260 px (tidak menempel sejak revisi 15 Desember 2026 agar tidak tertutup kepala halaman saat digulir) dengan tautan selebar kolom yang berlatar `primary-soft` saat hover.
  - Panel topik: kartu putih sudut 16 (20 mulai `1024 px`) berbayang kartu, kotak ikon 36 px `primary-soft` sudut 10, nama topik 18/26 600, tanya 16/22 600, jawab 15/24 `ink-2`, tanpa garis pemisah. Catatan verifikasi 13/20 `ink-3`.
  - `"Masih ada pertanyaan lain?"`: kartu putih sudut 20 dengan tombol Biru `"Tanya pengelola"` (satu-satunya tombol isi di halaman) dan tombol Garis `"Lihat semua kamar"` berikon petak; bertumpuk selebar kartu di HP, sebaris mulai `768 px`, di kolom kanan di bawah panel mulai `1024 px`.
  - Kaki navy dengan jangkar `/#…`; peluncur chat tetap ada di halaman ini.
  - Keadaan gagal memakai kartu keadaan v4 (Task 17, butir terakhir di bawah).
  - Nama kost di label ditandai `translate="no"` (Task 21).
- *(Riwayat, `public-redesign` R8; semua sub-butir digantikan butir di atas)* Kepala katalog, lalu tautan `"Kembali ke katalog kamar"` `ink` bergaris bawah.
  - Papan `sign` ringkas (`faq-sign-board`, `.on-sign`): label `"Informasi umum, Kost Umik Susi"` `sign-ink-2` (koma, bukan titik tengah; PD8), H1 putih, dan subjudul `sign-ink-2`.
  - Navigasi topik tanpa kartu: label `"Topik (n)"` lalu tautan bergaris `control-line` 1 px setinggi 44 px (`faq-topic-link`) yang membungkus di HP; mulai `1024 px` kolom kiri 260 px yang menempel, dengan panel topik di kanan.
  - Tiap topik berupa panel `surface` berkepala piktogram `sign` 36 px (`faq-pictogram`, `aria-hidden`) dan nama topik di `<h2>`, lalu entri tanya-jawab. Isi, urutan topik, dan teks tidak berubah.
  - Blok bawah `"Masih ada pertanyaan lain?"`: kartu putih bergaris `card-line` berpiktogram pesan, dengan tombol aksen `"Tanya pengelola"` dan tombol garis `"Lihat semua kamar"` (`rounded-md`, garis 2 px `control-line`); satu-satunya latar aksen di layar itu. Tanpa footer.
- Keadaan kosong memakai tombol garis yang sama; keadaan gagal memakai kartu keadaan v4 (`public-figma-v4` Task 17): tombol Garis `"Muat ulang"` selebar kartu dan tautan `"Kembali ke katalog"` `primary-strong` bergaris bawah. *(Riwayat: tombol garis dan tautan `ink`.)*

### Widget chat lama (riwayat; `model-service-chatbot`, `public-redesign` Task 10)

Semua butir di bagian ini riwayat. Widget chat yang berlaku adalah widget v4 (`public-figma-v4` Task 12–13) di bagian Katalog di atas.

- Launcher `sign` bertepi putih 2 px dengan ikon (dan di Desktop teks `"Tanya chatbot"`) putih serta bayangan halus `shadow-front`. Ukuran, letak, dan perilakunya tidak berubah: bulat 56 px di HP dan Tablet, pil di Desktop, naik di atas bilah WhatsApp halaman kamar `< 1024 px`.
- Panel layar penuh di HP (`< 768 px`), 380 px mengambang mulai 768 px.
- Kepala panel berupa papan `sign` kecil (`.on-sign`): kotak ikon bergaris `sign-ink-2`, judul putih, tautan `"Chat pengelola"` putih bergaris bawah, dan tombol tutup bergaris `sign-ink-2` setinggi 44 px.
- Gelembung pengguna `sign` dengan teks putih; gelembung chatbot `surface` bergaris `card-line`.
- Pil pertanyaan berupa tombol bergaris `control-line` bersudut 6 px, setinggi minimal 44 px. Tautan kamar dan peta di jawaban juga tombol bergaris bersudut 6 px.
- Tautan WhatsApp varian `option` berupa teks `ink` bergaris bawah setinggi 44 px; varian `prominent` tetap tombol bergaris `ink` berlatar `surface`.
- Tombol kirim `ink` dengan ikon putih (Q1), jadi panel terbuka tidak punya latar aksen sama sekali. `"Info"` privasi `ink` bergaris bawah. Teks privasi, label, batas pesan, dan keadaan error tidak berubah.

### Masuk `/pengelola/masuk` (`admin-auth`)

- Sejak `panel-figma-v4` Task 5 (R6, frame `28:3`, 11 Desember 2026): satu kartu putih paling lebar 420 px di tengah halaman (di tengah tegak mulai 640 px), tanpa navigasi panel. Isinya:
  - logo rumah putih di kotak `primary` 48 px, nama kost, dan "Panel pengelola";
  - judul "Masuk pengelola" 26/34 dan satu kalimat;
  - email dan kata sandi dengan kolom v4 (garis `control-line`, 48 px), tombol ikon mata 44 × 44 px di dalam kolom;
  - kotak error;
  - tombol "Masuk" Biru Besar (48 px) selebar kartu, satu-satunya tombol isi; abu-abu `ink-3` saat nonaktif;
  - tautan biru "Lupa kata sandi?" 44 px.
- Mode atur ulang di kartu yang sama: "Kirim tautan atur ulang" Biru Besar, "Kembali ke masuk" tautan biru 44 px (sebelumnya tombol bergaris).
- Di bawah kartu: keterangan bahwa halaman ini hanya untuk pengelola, dan tautan "Lihat katalog kamar" (`admin-auth` R1.10).
- Teks, pesan, `<noscript>`, dan perilaku tetap seperti **[turunan A14]**; sebelumnya ikon rumah di kotak di atas judul, di luar kartu.

### Navigasi panel (`panel-figma-v4` R5, Task 4)

Kepala gelap lama (A13, 9 tautan dan "Keluar") dan token `panel-bg`, `panel-ink`, `panel-label` dihapus pada 11 Desember 2026. Gantinya satu daftar navigasi (`web/lib/panel-nav.ts`, **[turunan PF16]**) yang dirender `web/components/panel/panel-nav.tsx` tanpa membaca data, tanpa jumlah, dan tanpa lencana:

- Di bawah 1024 px: navigasi bawah menempel, empat tab 64 px (Beranda, Kamar, Indikator, Lainnya) dengan ikon di atas label 12 px; tab aktif berpil biru 56 × 32 di belakang ikon dan `aria-current="page"`. Isi halaman selebar maksimal 640 px di tengah, dengan ruang bawah setinggi navigasi dan `scroll-padding-bottom` 96 px (R16.4). Navigasi bawah tidak dirender di Tambah kamar dan Ubah kamar (**[turunan PF4]**).
- Mulai 1024 px: menu samping 256 px menempel, berisi logo dan nama, butir 44 px (Beranda, Kamar, Indikator, Ringkasan, Chatbot, Biaya & aturan, Perawatan, Bagikan, Poster, Profil kost; **[turunan PF3]**), kartu Lembut "Lihat katalog publik" (tab baru), dan tombol Garis "Keluar". Butir aktif biru berisi, dihitung sebagai penanda halaman, bukan tombol isi (Q1). Isi selebar maksimal 960 px **[asumsi K11]**.
- `/pengelola/lainnya`: judul "Lainnya", keterangan, baris tautan 56 px dengan ikon dalam kotak `primary-soft` 40 px, "Lihat katalog" (tab baru), dan baris "Keluar" berwarna `error-ink`.
- "Keluar" memakai `sign-out-button.tsx` yang sama di menu samping, di Lainnya, di kepala biru beranda HP (tombol ikon 44 px, Q6), dan di tampilan "Sesi belum bisa diperiksa" (**[turunan PF14]**).
- Ringkasan, Chatbot, dan Perawatan ditautkan tanpa prefetch. Navigasi disembunyikan saat dicetak.

### Panel `/pengelola/kamar` (`room-management`)

- Kepala gelap dengan "Keluar" **[turunan A13]** diganti navigasi panel di atas sejak `panel-figma-v4` Task 4; tautan ke daftar kamar (`room-management` R1.9) kini tab dan butir "Kamar".
- Judul "Kamar" dengan tombol "Tambah kamar" di kanan.
- Tiga kotak jumlah: Tersedia, Belum terkonfirmasi, Terisi. Yang dihitung hanya kamar yang tampil di katalog, jadi angkanya sama dengan katalog. Jumlah draf ditulis terpisah di bawah kotak (`room-management` R1.11; **[turunan K16]**). Sejak task 17, setiap kotak berlatar warna statusnya: tersedia #E3F1EE dengan teks #0B5A4F, belum terkonfirmasi #FFF6D6 dengan teks #5F4700, terisi #E4E6E5 dengan teks #2B3434. Di antara judul dan daftar hanya ada kalimat di atas kotak dan baris draf.
- Daftar kamar sebagai baris kartu **[turunan K17]**, sejak task 17 seringkas mungkin:
  - gambar kecil 56 px;
  - kode dan tipe di satu baris;
  - harga;
  - satu baris label: pil status, Draf (hanya untuk kamar draf; terverifikasi adalah keadaan biasa dan tidak diberi label, pemilik repo 24 November 2026), dan Simulasi (label kecil bergaya sama, tanpa kotak penjelasan; teks "Simulasi" sejak 24 November 2026, supaya muat satu baris di 360 px);
  - waktu pendek, misalnya "Diperbarui 23 Nov, 21.30" (WIB);
  - panah.
  - Tanpa label "Aktif" atau "Tidak aktif"; bagiannya sudah menjelaskan.
- Halaman ubah kamar: bagian Status paling atas, sebelum Data kamar, dan pemilih foto berupa tombol "Pilih foto" dengan nama berkas terpilih (`room-management` R3.8, R7.11; **[turunan K20]**).
- Kamar draf bergaris putus-putus dengan keterangan "Belum tampil di katalog" (`room-management` R1.12).
- Kamar tidak aktif di bagian terpisah "Tidak aktif", berlatar `inactive-bg` (`room-management` R1.1; **[turunan K18]**).
- Sejak 8 Desember 2026 (keputusan pemilik repo, `room-management` R12.1–R12.4, **[turunan K21]**): secara bawaan hanya kamar katalog (aktif dan terverifikasi) yang terlihat. Draf aktif, lalu bagian "Tidak aktif", berada di balik tombol tertutup "Tampilkan kamar nonaktif (N)" (elemen `<details>`, Garis biru sejak `panel-figma-v4` Task 12, setinggi minimal 44 px, dengan panah ke bawah). Tombol tidak tampil bila N = 0. Bila tidak ada kamar katalog tetapi ada yang tersembunyi, daftar diganti kotak "Belum ada kamar di katalog."
- Form tambah dan ubah kamar memakai gaya form halaman masuk **[turunan K19]**.
- **Sejak `panel-figma-v4` Task 8 (R10, [turunan PF22]; Figma `28:212`, `85:1358`), menggantikan butir kotak jumlah dan baris kartu di atas untuk halaman ini:**
  - Kepala: H1 "Kamar", keterangan "[n] kamar di katalog.", dan tombol Biru Sedang "Tambah" (`< 1024 px`) atau "Tambah kamar" (`>= 1024 px`), dengan nama aksesibel "Tambah kamar" — satu-satunya tombol isi halaman.
  - Chip saringan (tautan GET, `chipClass`, 44 px): "Semua N", "Tersedia N", "Terisi N", "Belum N" (dibaca "Belum terkonfirmasi N"); yang aktif Lembut dengan `aria-current="page"`. Jumlahnya kamar katalog per status dari bacaan yang sama dengan baris (menggantikan tiga kotak jumlah dan baris draf). Di HP baris chip bergulir mendatar; bagian `sr-only` chip "Belum" dibatasi `li` ber-`relative` supaya tidak melebarkan halaman.
  - Keterangan "Ketuk baris untuk ubah data dan foto." (sejak Task 9: "Ketuk status untuk mengubah langsung. Ketuk baris untuk ubah data dan foto.")
  - Baris satu markup untuk semua lebar: wadah `room-row`; tautan Ubah `prefetch={false}` berisi gambar mini 56 px, kode (dan nama), "tipe · AC/Tanpa AC · depan/belakang", harga, dan panah (`< 1200 px`); segmen status di luar tautan (dinonaktifkan sampai Task 9); kaki "Diperbarui …", Draf, Simulasi, dan "Belum tampil di katalog". Mulai `1200 px` (`1024 px` sebelum K20, **[turunan PF27]**) baris menjadi grid Kamar (dengan Harga) | Status 304 px | Diperbarui | ikon ubah Lembut 44 px (`aria-hidden`, tidak bisa difokus; satu tautan per baris untuk pembaca layar), dengan baris judul kolom `aria-hidden`. Kamar tidak aktif memakai pil status, bukan segmen.
  - Segmen status: pilihan berbagi lebar menurut isinya (`flex-auto`), karena tiga bagian sama tidak memuat "Tersedia" dengan ikon di 360 px.
  - Saringan tanpa hasil: "Tidak ada kamar katalog berstatus [status]." dengan tautan "Lihat semua kamar". Draf dan nonaktif tetap di balik "Tampilkan kamar nonaktif (N)" (judul "Kamar draf", lalu "Tidak aktif") dan tidak ikut saringan.
  - Memuat: kerangka judul, chip, dan tiga baris (172 px, 80 px mulai `1200 px`) dengan teks "Memuat daftar kamar…" untuk pembaca layar.
  - `motion-interactions` tugas 2 membuat isi daftar dan saringan dapat dibaca langsung di dokumen HTML setelah pemeriksaan sesi. Segmen tetap nonaktif sebelum JavaScript siap.
- **Sejak `panel-figma-v4` Task 9 (R11, [turunan PF23]): ubah status dari daftar.**
  - Segmen baris kamar aktif menyimpan saat diketuk, lewat aksi yang sama dengan halaman Ubah kamar (`setRoomStatusAction`), tanpa tanggal tersedia. Pilihan baru langsung tampil; hanya baris itu yang `aria-busy`. Mengetuk status yang sudah terpilih tidak mengirim apa pun.
  - Notifikasi satu-satunya di panel (`StatusToast`, navy, Figma `85:1358`): di HP di atas navigasi bawah selebar konten, mulai `1024 px` di pojok kanan bawah selebar 420 px. Berhasil: "Status [kode] disimpan. Katalog sudah diperbarui." dengan "Urungkan" (satu-satunya kuning). Tanpa hitung mundur; hilang saat ditutup (ikon 44 px), diganti simpan berikutnya, atau pindah halaman; chip saringan tidak menghapusnya. Selalu di wilayah `aria-live="polite"`; galat di `role="alert"`.
  - Gagal simpan: segmen kembali ke status tersimpan, galat diumumkan, tanpa "Urungkan". Sesi berakhir: pesan sesi dengan tautan "Masuk lagi" 44 px.
  - "Urungkan" mengembalikan status sebelumnya dan tanggal tersedia sebelumnya bila belum lewat; tanggal yang sudah lewat dikosongkan dan disebut di notifikasi ("Tanggal tersedia lama ([tanggal]) sudah lewat, jadi dikosongkan."). "Urungkan" yang gagal menampilkan galat dan tetap bisa dicoba lagi.
  - **Keterbatasan:** "Urungkan" adalah penyimpanan status kedua, bukan pembatalan. Akibatnya indikator hunian (`business-indicators`) mendapat **dua catatan** `roomStatusEvents` (perubahan dan urungkan), dan `statusUpdatedAt` menjadi waktu urungkan, bukan waktu sebelum perubahan.
- **Sejak `panel-figma-v4` Task 10 (R12, [turunan PF24]; Figma `82:496`, `86:1160`): Tambah kamar `/pengelola/kamar/baru`.**
  - Tanpa navigasi bawah di bawah 1024 px (R5.8). Jalan kembali satu tautan "Kembali ke daftar kamar": tombol ikon panah 44 px `primary-soft` di HP, tautan biru berpanah mulai 1024 px. H1 "Tambah kamar" dan keterangan draf.
  - Satu form dengan kartu putih sudut 16 bergaris `card-line`: "Data kamar" (kode, nama, tipe, harga berikon uang `banknote` hiasan (K14), panjang dan lebar, chip "Letak kamar", chip "Pendingin"), "Fasilitas kamar" (kotak centang dua kolom, fasilitas lainnya), dan "Sumber data". Mulai 1024 px dua kolom: Data kamar di kiri, Fasilitas dan Sumber data di kanan (340 px).
  - Chip pilihan: radio asli selebar chip (`appearance: none`) di dalam label `chipClass`; terpilih Lembut (`primary-soft`, garis 1,5 px `primary-strong`), tidak terpilih putih bergaris `control-line`; 44 px; cincin fokus akar pada radio. Label pilihan tetap "Ada AC"/"Tanpa AC".
  - Bilah simpan menempel di dasar layar (`data-panel-save-bar`, putih, garis atas, bayangan): pesan form, tombol Biru Besar "Simpan kamar" (260 px mulai 1024 px), dan "Kamar baru tersimpan sebagai draf. Foto ditambahkan sesudah kamar tersimpan." `scroll-padding-bottom: 160px` di halaman yang memuat bilah ini, supaya isian yang difokus tidak tertutup.
  - Kolom v4 (`textFieldClass`: 48 px, latar `page`, garis `control-line`, fokus garis `primary`), label 13/18, petunjuk 12/16 `ink-3` di bawah kolom. Isian, validasi, dan pesan tidak berubah.
- **Sejak `panel-figma-v4` Task 11 (R13, K15, K16, Q4, Q5, [turunan PF25]; Figma `28:438`, `86:744`): Ubah kamar `/pengelola/kamar/[kode]`.**
  - Tanpa navigasi bawah di bawah 1024 px. Kepala: tautan Kembali yang sama dengan Tambah kamar, label kecil "Ubah kamar" (HP), H1 "Kamar [kode]", tautan Lembut "Lihat publik" berikon mata (tab baru) hanya untuk kamar di katalog, selain itu "Belum tampil di katalog".
  - Delapan kartu putih (`EditCard`, `data-edit-section`) dalam satu urutan HTML: Status kamar, Foto kamar, Data kamar, Fasilitas kamar, Perkiraan harga pasar (label "Internal" Lembut), Verifikasi, Keaktifan, Sumber data. Mulai 1024 px dua kolom `minmax(0,1fr) 340px`: empat pertama di kiri, empat lainnya di kanan, tanpa CSS `order` (koreksi `86:744`: Foto di kiri).
  - Status: segmen tiga status yang sama dengan daftar kamar (simpan saat diketuk, notifikasi dengan "Urungkan"), "Diperbarui ...", dan tombol Garis 44 px "Status masih benar". Untuk kamar Terisi saja: kolom tanggal v4 dan tombol Garis "Simpan tanggal".
  - Verifikasi: segmen dua pilihan Draf/Terverifikasi 44 px; terpilih Lembut berikon centang, tidak pernah biru berisi.
  - Semua tombol sekunder di halaman ini dan Tambah kamar memakai Garis biru v4 sejak Task 12 (K18).
  - Data kamar: kode dalam kotak terkunci `primary-soft` berikon gembok (bukan kolom). Bilah simpan di dalam form, menempel selama kartu Data atau Fasilitas terlihat: "Simpan perubahan" Biru Besar dan "Terakhir disimpan ...". Satu-satunya tombol isi di halaman: "Unggah foto" dan "Aktifkan kembali" menjadi Garis, "Ya, nonaktifkan" bergaris merah, "Pilih foto" bergaris putus.
  - Di bawah 1024 px, notifikasi status di halaman yang memuat bilah simpan naik ke 112 px dari dasar (`[data-status-toast]`), di atas bilah.

### Halaman panel tanpa frame Figma (`panel-figma-v4` R14, Task 12)

Berlaku untuk Indikator, Ringkasan, Chatbot, Biaya & aturan (`/pengelola/faq`), Perawatan, Bagikan, Poster, dan Profil kost. Susunan dan teksnya sama seperti sebelum v4; hanya kelasnya yang berubah (**[turunan PF26]**).

- Judul halaman 26/34 berat 700, 30/38 mulai 1024 px; judul bagian 18/26 berat 600.
- Tombol utama Biru, tombol sekunder Garis biru (K18), tombol merusak bergaris merah. Keadaan nonaktif tombol Garis: tepi dan teks `ink-3`.
- Kolom, pemilih, dan area teks memakai kolom v4 (latar `page`, garis `control-line`, fokus garis `primary`).
- `/pengelola/faq`: selama sebuah entri diubah, "Simpan perubahan FAQ" Biru dan "Tambah FAQ" Garis (K19).
- Profil kost: tiga pilihan "Jenis kost" sebaris memakai teks 14 px di bawah 640 px, supaya teksnya tidak melewati kotak di 360 px.

### Dashboard `/pengelola` (`room-dashboard`)

Rincian di design `room-dashboard` **[turunan D3, D4]**, diterima pemilik repo, 24 November 2026. Tanpa pasangan warna baru.

- Sejak `panel-figma-v4` Task 4: di bawah 1024 px kepala biru (`on-primary`, sudut 20 px) berisi nama kost, sapaan "Halo, Pengelola", tanggal hari ini (WIB), dan tombol ikon "Keluar" 44 px; lingkaran hiasan putih 10% hanya di sudut belakang tombol ikon, tidak di belakang teks (R4.3). Kepala ini juga tampil saat bacaan kamar gagal (**[turunan PF15]**). Kepala gelap lama dihapus.
- Judul "Ringkasan kamar" (H1). Mulai 1024 px di kanannya tombol "Tambah kamar" Biru Sedang berikon plus; di bawah 1024 px tombol itu tidak ada (**[turunan PF19]**).
- Sejak `panel-figma-v4` Task 6 (R7.1–R7.9, R7.11, K7, K8; revisi 15 Desember 2026): kotak status milik beranda, tiga kartu putih sudut 16 px (Tersedia, Belum terkonfirmasi, Terisi, urutan katalog) dengan lingkaran ikon 36 px berwarna status (hiasan), angka 28/36 700, dan label (13/18; di bawah 640 px 12/16 dengan jarak samping kotak 8 px, sehingga "Belum terkonfirmasi" berakhir minimal 8 px dari tepi kotak di 360 px; K20, **[turunan PF33]**); di atasnya "Kamar yang tampil di katalog." dan di bawahnya baris draf dari `room-list` (teks sama dengan `/pengelola/kamar`). Angkanya dari satu baca `listAdminRooms()`. Mulai 1024 px ketiganya bersama kartu Klik WhatsApp menjadi empat kolom sejajar tepi atas dan sama tinggi (caption di baris 1, keempat kartu `lg:items-stretch` di baris 2, baris draf di baris 3, diikuti kartu total di bawahnya).
- Kartu "Klik WhatsApp": ikon pesan dalam lingkaran `primary-soft` (40 px di bawah 1024 px, 36 px mulai 1024 px agar garis dasar angka sejajar ketiga kartu status), angka 28/36 700, judul "Klik WhatsApp", dan keterangan periode + catatan ("klik tombol WhatsApp di katalog, 30 hari terakhir (tanggal–tanggal)" dan "Klik dari sesi pengelola tidak dihitung. Ini bukan jumlah penyewa."). Revisi 15 Desember 2026: mulai 1024 px periode singkat `"30 hari terakhir"` selalu terlihat sementara rentang tanggal lengkap dan catatan berada di dalam `<details>` bawaan berlabel `"Keterangan"` (44 px, tanpa JavaScript); di bawah 1024 px keterangan tetap terbuka otomatis lewat CSS `::details-content`. Gagal: "Jumlah klik WhatsApp belum bisa dimuat." tanpa angka (`role="alert"`).
- Kartu total putih: angka 28 px berat 700 dengan "kamar di katalog", dan keterangan kecil "Kamar aktif yang sudah terverifikasi. Draf dan kamar tidak aktif tidak dihitung." Jumlah total sama dengan ketiga kotak (`room-management` R12.5). Dua waktu WIB: "Status terakhir diperbarui" dan "Angka dihitung".
- Kartu "Perlu perhatian" (`attention-card.tsx`): judul 18 px dengan lencana jumlah `accent`/`ink` (**[turunan PF19]**; daftar izin R3.5); butir tautan minimal 56 px dengan ikon dalam lingkaran `primary-soft` 40 px (`error-bg` bila gagal), teks 15/22 500, keterangan 13/18 `ink-2`, dan panah. Urutan K7: tanggal tersedia lewat, perawatan belum selesai, kamar draf atau datanya belum lengkap (dengan `<details>` "Lihat rincian": kode, label "draf", dan kekurangannya, **[turunan PF17]**), FAQ draf, tanggal mulai data resmi, kamar siap dibagikan, kamar simulasi (label bergaris "Simulasi"). Butir dari bacaan yang gagal tetap di tempatnya dengan teks "… belum bisa dimuat." berwarna `error-ink` (**[turunan PF18]**). Tanpa butir: "Tidak ada yang perlu diperhatikan."
- Sejak `panel-figma-v4` Task 7 (R9.1–R9.5; **[turunan PF20, PF21]**), di bawah kartu total: mulai 1280 px dua kolom (kiri 3, kanan 2); di bawah 1024 px satu kolom urutan Figma `28:48`.
  - Kartu "Kamar" (`recent-rooms-card.tsx`, `hidden lg:block`, selebar isi pada 1024–1279 px): judul 18 px, tautan "Lihat semua", chip `chipClass` tidak aktif "Semua N", "Tersedia N", "Terisi N", "Belum N" (nama aksesibel "Belum terkonfirmasi N") ke `/pengelola/kamar?status=…`; tabel enam kamar katalog terbaru: kotak gambar mini `photo`/`photo-ink` berikon (hiasan), kode 14 px 600, "tipe · AC/Tanpa AC · depan/belakang" 13 px `ink-2`, harga `primary` 600, pil status, waktu pendek WIB (kolom sendiri di 1024–1279 px, di bawah pil status mulai 1280 px; **[turunan PF33]**), tombol ikon pensil Lembut 44 × 44 "Ubah [kode]" tanpa prefetch. Tanpa kontrol status.
  - "Perlu perhatian" (di atas), lalu "Aksi cepat" (`lg:hidden`): judul 18 px dan empat kartu putih sudut 16 px minimal 44 px (ikon dalam lingkaran `primary-soft` 40 px dan label 12 px): Tambah kamar, Bagikan, Poster, Lihat katalog (tab baru, "(membuka tab baru)" untuk pembaca layar).
  - "Paling banyak ditanyakan" (`panel-most-asked.tsx`): ikon bintang `ink` di lingkaran `accent` 32 px (daftar izin R3.5), sumber dan periode 13 px `ink-2` dengan "Klik dari sesi pengelola tidak dihitung. Jumlah klik, bukan jumlah penyewa.", baris kode (satu kolom selebar kode terpanjang, tidak pernah terpecah; "Simulasi" di bawah kode; **[turunan PF33]**), batang 8 px `primary` di atas `primary-soft` (hiasan), dan "N klik"; kosong dan gagal dengan teksnya sendiri.
  - "Promosikan kamar tersedia" (hanya bila ada minimal satu kamar katalog berstatus Tersedia; K20, **[turunan PF28]**): kartu `primary` `on-primary` sudut 16 px, judul 17 px, kalimat 13 px, "Bagikan" Kuning `onPrimary` di bawah `1024 px` dan Garis putih di atas biru mulai `1024 px` (garis 1,5 px dan teks `surface`, tanpa latar, 5,17:1; keputusan pemilik 11 Desember 2026, sehingga "Tambah kamar" di kepala menjadi satu-satunya tombol isi beranda desktop), dan "Poster" Lembut, keduanya 44 px; lingkaran putih 10% 96 px di sudut kanan bawah, isi kartu memberi jarak kanan 64 px sehingga lingkaran tidak di belakang teks atau tombol (R4.3).
- Dihapus di Task 6: baris "Termasuk {n} kamar simulasi.", tombol "Tampilkan kamar nonaktif (N)" di beranda (tetap di `/pengelola/kamar`), kartu "Data kamar yang perlu dilengkapi", kotak pengingat tanggal tersedia, dan kartu "Perawatan belum selesai"; isinya pindah ke "Perlu perhatian".
- Baris tautan "Kelola kamar", "Indikator usaha", "Bagikan kamar kosong", "Poster cetak", "Lihat katalog", dan lainnya (`room-promotion` **[turunan PR1]**; `business-indicators` **[turunan BI8]**) dihapus di `panel-figma-v4` Task 4 (K10); halaman-halaman itu dicapai lewat navigasi panel.
- Tanpa kamar katalog: angka 0 tetap tampil, dengan "Belum ada kamar di katalog." (sebelum 8 Desember 2026: "Belum ada kamar aktif.") dan tombol utama "Tambah kamar" (di bawah 1024 px saja sejak `panel-figma-v4` Task 6, karena mulai 1024 px tombol itu sudah di samping judul).

### Bagikan kamar kosong `/pengelola/bagikan` (`room-promotion`)

Rincian di design `room-promotion` **[turunan PR1–PR3, PR7, PR8]**, diterima pemilik repo, 1 Desember 2026. Tanpa token dan tanpa pasangan warna baru.

- Navigasi panel bersama (`panel-figma-v4` Task 4), tersembunyi saat dicetak.
- Judul "Bagikan kamar kosong" dan ringkasan jumlah kamar tersedia yang dimasukkan ke teks.
- Pemberitahuan berlatar `simulated-bg` / `simulated-ink` bila ada kamar simulasi yang ikut tercantum.
- Kartu putih (`surface` bergaris `card-line`) berisi bidang teks baca-saja (latar `page`, garis `control-line`), tombol utama "Salin teks" (Biru Besar, 48 px), tombol sekunder "Bagikan" (Garis Besar, hanya muncul bila Web Share API tersedia), status salin (`role="status"`), dan catatan bahwa pesan tidak dikirim otomatis.
- Bila tidak ada kamar tersedia: kotak berisi "Belum ada kamar tersedia untuk dibagikan" dan tautan "Kelola kamar", tanpa bidang teks kosong atau tombol salin/bagikan.

### Poster cetak A4 `/pengelola/poster` (`room-promotion`)

Rincian di design `room-promotion` **[turunan PR3–PR6, PR8]**, diterima pemilik repo, 1 Desember 2026; penanda sumber `?dari=poster` ditambahkan oleh `business-indicators` (1 Desember 2026); halaman label QR per kamar `/pengelola/poster/label` dicabut pada 1 Desember 2026. Tanpa token dan tanpa pasangan warna baru.

- Di layar 360 px: bilah aksi atas (`print:hidden`) berisi judul halaman dan tombol utama "Cetak / simpan PDF" (`window.print()`, Biru Besar, 48 px).
- Lembar poster `/pengelola/poster`: bingkai hitam kontras tinggi (`border-2`), nama kost, "Cek kamar kosong dan harga terbaru", keunggulan faktual dari kamar asli terverifikasi (tanpa jumlah kamar dan tanpa harga), QR Code besar (`224 px` di layar 360 px; `9 cm × 9 cm` saat cetak A4) ke `<PUBLIC_BASE_URL>/?tersedia=1&dari=poster` dengan URL tertulis di bawahnya, serta alamat kost.
- Saat dicetak (`@media print`): `@page { size: A4 portrait; margin: 12mm; }`, navigasi panel dan tombol layar disembunyikan, kolom isi melebar penuh A4, warna hitam murni `#000000` di atas putih `#FFFFFF` agar tajam saat difotokopi. Test e2e memeriksa bahwa tidak ada warna lain di lembar itu (`panel-figma-v4` Task 12).

### Indikator usaha `/pengelola/indikator` (`business-indicators`)

Rincian di design `business-indicators` **[turunan BI2, BI3, BI7, BI8]**, diterima pemilik repo, 1 Desember 2026. Tanpa token warna dan tanpa pasangan warna baru.

- Navigasi panel bersama (`panel-figma-v4` Task 4).
- Judul "Indikator usaha" dengan form saringan GET (`rumah`, `ac`, `periode`: Bulan ini / 3 bulan terakhir / 6 bulan terakhir), tombol utama "Terapkan" (Biru Sedang, 44 px), dan tautan "Reset filter" (Garis Sedang) bila saringan aktif. Pemilih memakai kolom v4 48 px.
- Bagian **Keterisian & kamar kosong**:
  - Bila belum ada kamar asli terverifikasi: kartu putih berisi pesan jelas (tanpa angka `0%`) dan tautan "Kelola kamar".
  - Bila ada: keterangan "Data tercatat sejak `<tanggal>`" beserta catatan bahwa angka tidak mencerminkan masa sebelum pencatatan; kartu ringkasan kamar kosong terlama (bila ada kamar tersedia); tabel keterisian bulanan WIB (`Bulan`, `Terisi`, `Tersedia`, `Keterisian`, dan `Belum terkonfirmasi` terpisah; `overflow-x-auto` agar halaman tidak menggulir mendatar di 360 px); daftar tiap kamar tersedia dengan lama "Kosong sejak N hari".
- Bagian **Sumber promosi & minat saringan (30 hari terakhir)**: periode WIB, tabel 4 sumber (`Poster QR`, `Teks bagikan`, `Tautan dibagikan pengunjung`, `Langsung`: kunjungan, klik WhatsApp, klik per kunjungan), daftar pemakaian 4 saringan (`AC / Non-AC`, `Kamar mandi dalam`, `Rumah depan / belakang`, `Hanya tersedia`), dan keterangan di layar bahwa angka bukan jumlah penyewa serta pencatatan hanya berjalan saat JavaScript aktif.
- Bagian **Aktivitas chatbot (30 hari terakhir)** (`model-service-chatbot` R7.5): periode WIB, ringkasan persentase & jumlah pertanyaan yang dijawab Gemini vs FAQ/fallback, tabel jumlah pertanyaan per kategori intent (`overflow-x-auto`), keadaan kosong tanpa angka `0%`, dan keterangan bahwa hanya metadata yang dicatat tanpa teks pertanyaan/jawaban/identitas pengunjung.
- Bagian **Unduh data (CSV)**: dua tautan Garis Sedang (44 px) untuk mengunduh riwayat status (`?jenis=status`) dan rekap harian (`?jenis=harian`), dengan catatan bahwa berkas tidak memuat data pribadi.

### Keterbatasan panel pengelola (`panel-figma-v4`, 12 Desember 2026)

Daftar ini memuat semua keterbatasan panel yang diketahui saat spec ditutup. Rincian dan pilihan untuk T13-1 sampai T13-10 ada di `docs/testing/panel-figma-v4.md`, "Temuan Task 13"; keputusan pemilik repo atas semuanya adalah K20 (12 Desember 2026, `docs/keputusan.md`).

Diterima:

- **"Urungkan" menambah dua catatan di indikator.** "Urungkan" adalah penyimpanan status kedua, bukan pembatalan, jadi perubahan dan pengembaliannya masing-masing satu catatan `roomStatusEvents`, dan waktu "Diperbarui" menjadi waktu urungkan.
- **Tanpa JavaScript** pengelola dengan sesi sah bisa membaca isi dari server. Masuk dan menyimpan tetap membutuhkan JavaScript. Pemeriksaan izin tetap berada di `AdminGate` setiap halaman.
- Status yang diubah dari daftar tidak membawa tanggal tersedia; tanggal diisi di halaman Ubah kamar (K5).
- Lebar isi 640 dan 960 px dan batas 1024 px adalah **[asumsi K11]**.
- Daftar kamar baru berkolom mulai 1200 px; di 1024–1199 px barisnya berupa kartu seperti di bawah 1024 px (K20, **[turunan PF27]**).
- Angka tabel Indikator rata kanan dengan `tabular-nums` (K20), tetapi berkas Poppins dari Google Fonts tidak memuat angka berlebar sama, jadi digit antarbaris belum sejajar persis ("1" sekitar setengah lebar "4"; **[turunan PF31]**). Harga di halaman publik memakai kelas yang sama dengan keterbatasan yang sama.
- Kode kamar di panel selalu satu baris (K20, **[turunan PF33]**). Mulai 15 karakter hurufnya lebih kecil di tempat sempit (minimal 12 px). Mulai 1280 px tabel kartu "Kamar" di beranda bisa digulir di dalam kartunya bila kodenya jauh lebih panjang dari 12 karakter. Teks bebas (isi jawaban chatbot, catatan perawatan) tidak ikut aturan ini.

Perilaku lama, tidak diperbaiki (K20):

- T13-5: tidak ada peringatan saat meninggalkan formulir yang belum disimpan (Tambah dan Ubah kamar, Profil kost, FAQ).
- T13-6: setelah isian ditolak, fokus tidak pindah ke kolom pertama yang salah; di FAQ dan Perawatan pesan kolom juga tidak terhubung ke kolomnya. Pesannya tetap terlihat.
- T13-7: "Nonaktifkan" pada entri FAQ langsung berlaku tanpa konfirmasi; bisa dikembalikan dengan "Aktifkan kembali".

## Keputusan pemilik repo (23 November 2026)

Jawaban atas pertanyaan rencana arahan ini:

1. Label status tetap "Belum terkonfirmasi" di semua tempat, termasuk kotak jumlah panel. Kalimat publik tetap seperti requirements `public-catalog`, jawaban 8.
2. Label foto pengganti dan ikonnya #5B5446, tanpa pita, dan dibuktikan test minimal 4,5:1 terhadap #DED7CA dan #E6E0D5.
3. Kriteria non-teks 3:1 untuk batas komponen interaktif, dengan garis komponen #8C8475. Garis kartu dan pemisah dikecualikan.
4. Task token di `public-catalog` bernomor 4a; nomor lain tetap.

Keputusan berikutnya, juga 23 November 2026:

5. Task `public-catalog` 4a, `admin-auth` 10, dan `room-management` 16 disetujui, beserta kriteria barunya. Rincian C11–C16, A13, A14, dan K17–K19 diterima.
6. K16 diubah: ketiga kotak jumlah panel hanya menghitung kamar yang tampil di katalog (aktif dan terverifikasi), supaya angkanya sama dengan katalog. Jumlah draf ditulis terpisah di bawah kotak.

Sesudah meninjau tangkapan layar, 24 November 2026:

7. Arah tampilan sesuai mockup. Penyesuaian daftar kamar dan halaman ubah dikerjakan di `room-management` task 17, termasuk warna kotak jumlah di atas.

Tidak ada paket baru.
