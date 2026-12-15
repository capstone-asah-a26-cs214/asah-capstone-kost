# Requirements — panel-figma-v4

> **Status:** disetujui pemilik repo, 11 Desember 2026, bersama `design.md` dan `tasks.md` (commit `c861999`). Q1–Q6 memakai usulan bawaan; rincian [turunan PF1–PF13] diterima (`docs/keputusan.md`). Penyesuaian saat Task 1: R1.2 (lihat catatannya) dan ikon situs R14.3 dikerjakan di Task 1.
>
> **Pemilik spec:** Pemilik repo (`CLAUDE.md` bagian 1 dan 3).
>
> **Sumber:**
>
> - Prompt pemilik repo, 11 Desember 2026: panel pengelola dirombak ke desain Figma "v4 Biru" (file `v7vCY4ltGngOpNmjpXhWK8`, halaman "◆ v4 Biru · Panel pengelola" `27:114`). Keputusan di prompt itu dikutip sebagai "Keputusan K1–K14".
> - Frame Figma: `28:3` Masuk HP; `28:48` Beranda HP; `28:212` Daftar kamar HP; `28:438` Ubah kamar HP; `82:496` Tambah kamar HP; `83:518` Menu Lainnya HP; `29:278` Beranda desktop; `85:1358` Daftar kamar desktop; `86:744` Ubah kamar desktop; `86:1160` Tambah kamar desktop. Komponen panel `27:32` di halaman fondasi `22:39`. Rinciannya di `design.md` bagian 1.
> - Laporan analisis pra-spec `F:\kost-scratch\log-2053-panel-v4-analysis.md` dan audit Figma `F:\kost-scratch\log-2046-figma-panel-audit.txt` (di luar repo).
> - `CLAUDE.md` bagian 5, 7, dan 8; `docs/tampilan.md`; spec `public-figma-v4`, `room-management`, `room-dashboard`, `owner-insights`, `admin-auth`, `maintenance-log`, `popular-rooms`, `catalog-reach`.
>
> **Data contoh:** spec ini, test, dan tangkapan memakai `CONTOH-0x`, `Rp[HARGA]`, `[ALAMAT KOST]`, dan `[TANGGAL]`. Frame Figma panel sudah memakai data contoh (audit `log-2046`: 0 data situs). Tarif yang disebut di wawancara tidak dipakai sebagai nilai bawaan atau contoh (`CLAUDE.md` bagian 8).
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, `WHERE`, dan `SHALL` tetap berbahasa Inggris.
>
> **Penanda:**
>
> - **Kn**: keputusan pemilik repo nomor n di prompt 11 Desember 2026.
> - **[turunan PFn]**: rincian yang tidak disebut pemilik repo, ditetapkan di `design.md` supaya bisa dikerjakan dan diuji. Berstatus asumsi sampai disetujui.
> - **[asumsi]**: nilai yang ditetapkan pemilik dengan tanda asumsi (K11).
> - **Qn**: pertanyaan untuk pemilik repo (bagian akhir berkas), dengan usulan bawaan.

## Keputusan pemilik repo (11 Desember 2026)

| No | Keputusan |
| --- | --- |
| K1 | Cakupan semua halaman `/pengelola`. Halaman tanpa frame (Indikator, Ringkasan, Chatbot, FAQ, Perawatan, Bagikan, Poster, Profil kost) hanya ikut layout, token, huruf, dan komponen v4, tanpa perubahan susunan. |
| K2 | Token akar di `globals.css` menjadi v4, satu sumber untuk publik, panel, dan halaman galat. Halaman publik tetap sama: test publik lulus tanpa diubah. Timpaan publik yang nilainya jadi sama boleh dihapus. Huruf panel ikut Poppins. |
| K3 | Fitur baru disetujui: chip saringan status; ubah status dari daftar; notifikasi setelah ubah status dengan tombol "Urungkan"; navigasi bawah HP 4 tab; route `/pengelola/lainnya`; menu samping desktop; "Perlu perhatian"; Klik WA 30 hari dan "Paling banyak ditanyakan" di beranda; Aksi cepat; kartu Promosikan. Tidak dibuat: kotak cari kamar. |
| K4 | "Urungkan" adalah perubahan status baru lewat aksi yang sama, mengembalikan status dan `availableFrom` sebelumnya bila tanggalnya belum lewat. Bila sudah lewat, tanggal dibiarkan kosong dan notifikasi menyebutnya. Riwayat tidak dihapus; indikator mencatat dua perubahan dan ini dicatat sebagai keterbatasan. Notifikasi tanpa hitung mundur: tampil sampai ditutup, status lain diubah, atau pindah halaman; diumumkan lewat `aria-live`. |
| K5 | Ubah ke "Terisi" dari daftar langsung tersimpan tanpa tanggal tersedia; tanggal diisi lewat halaman Ubah kamar. Ke "Tersedia" mengikuti aturan `availableFrom` yang ada. |
| K6 | Saringan hanya untuk bagian kamar katalog, lewat `searchParams` dan chip berupa tautan (jalan tanpa JS). Jumlah di chip = kamar katalog per status. Bagian draf dan nonaktif serta kotak jumlah beranda tidak ikut saringan. Ubah status di baris dan "Urungkan" boleh butuh JS; tanpa JS, baris tetap tautan ke Ubah kamar. |
| K7 | "Perlu perhatian" menggantikan kartu pengingat terpisah di beranda. Urutan: tanggal tersedia lewat (per kamar), perawatan belum selesai, draf atau data belum lengkap, FAQ draf, tanggal data resmi kosong, kamar tersedia untuk dibagikan (satu butir berisi jumlah), kamar simulasi (info). Tiap butir menautkan ke halaman yang memperbaikinya. Lencana jumlah hanya di beranda, tidak di navigasi. |
| K8 | Beranda boleh membaca data tambahan secara paralel. Kotak jumlah status tetap dari satu baca kamar; tiap kartu tambahan punya tampilan gagal sendiri. Catatan `room-dashboard` R3.1 diperbarui. |
| K9 | Ubah kamar: bilah "Simpan perubahan" hanya untuk data kamar dan fasilitas. Status tersimpan saat segmen diketuk (sama dengan daftar). Verifikasi, keaktifan, foto, dan perkiraan harga tetap dengan aksi sendiri. Tidak ada bagian yang hilang. |
| K10 | Kepala lama dengan 9 tautan dan 10 tautan di beranda dihapus, diganti navigasi bawah HP dan menu samping desktop. "Biaya & aturan" di menu = `/pengelola/faq`. Menu samping disamakan dengan HP: Ringkasan ditambahkan, Bagikan dan Poster menjadi dua butir. Navigasi dirender di luar `AdminGate`, jadi tidak memuat data; tautan ke halaman berat memakai `prefetch={false}` seperti sekarang. |
| K11 | Lebar: di bawah 1024 px navigasi bawah dan isi maksimal 640 px di tengah; mulai 1024 px menu samping 256 px dan isi maksimal 960 px **[asumsi]**. |
| K12 | Ikon situs, tombol cetak poster, dan tombol "Salin teks" ikut biru. Gambar OG cadangan tetap krem; catatan "kartu bagikan teal" di `docs/STATUS.md` dikoreksi. |
| K13 | `docs/panduan-pengelola.md` dan tangkapan `docs/panduan/` diperbarui di spec ini (`manager-guide.test.ts`), sebelum uji bersama pengelola. |
| K14 | Ikon kolom harga memakai ikon uang, bukan petir. |
| K15 | (12 Desember 2026) Ubah kamar: tombol Garis 44 px "Status masih benar" di bawah segmen status menyimpan ulang status tersimpan lewat aksi yang sama, sehingga waktu status diperbarui (`room-management` R4.3); notifikasinya sama dengan simpan status, tanpa "Urungkan". Segmen sama di daftar dan Ubah kamar: mengetuk status yang sudah terpilih tidak mengirim apa pun. Perilaku catatan indikator tidak diubah. |
| K16 | (12 Desember 2026) Ubah kamar: urutan HTML dan HP Status, Foto, Data kamar, Fasilitas, Perkiraan harga, Verifikasi, Keaktifan, Sumber data; mulai 1024 px kiri Status, Foto, Data, Fasilitas dan kanan Perkiraan harga, Verifikasi, Keaktifan, Sumber data, tanpa CSS `order`, sehingga urutan fokus sama dengan urutan tampil. Koreksi frame `86:744`. |
| K17 | (12 Desember 2026) Keterangan QR Code di beranda dan halaman kamar publik ("Pindai untuk membuka halaman ini") tetap memakai tinta v4 `#0F172A`. Teks itu mewarisi warna `<body>`, yang berubah dari `#1E2A2B` di Task 1; sebelumnya tidak terdeteksi karena toleransi warna bawaan perbandingan tangkapan. Ini satu-satunya perubahan tampilan publik akibat spec ini. Sejak sekarang tangkapan publik dibandingkan dengan toleransi 0 dan dilaporkan bersama `git diff abd8800 HEAD --stat` jalur publik. |
| K18 | (12 Desember 2026) Tombol sekunder di semua halaman panel memakai varian Garis v4: putih, tepi 1,5 px `primary`, teks `primary`. Ini menggantikan garis `control-line` dengan teks tinta di Tambah dan Ubah kamar (Task 10 dan 11). Tombol yang merusak (Nonaktifkan, Hapus) tetap bergaris merah; chip, segmen, kolom, dan pilihan tetap memakai `control-line`. |
| K19 | (12 Desember 2026) `/pengelola/faq`: selama sebuah entri sedang diubah, "Simpan perubahan FAQ" Biru dan "Tambah FAQ" menjadi Garis; selain itu "Tambah FAQ" Biru. Dengan begitu paling banyak satu tombol isi terlihat (R3.4). |
| K20 | (12 Desember 2026) Temuan Task 13 dan 14 diputuskan. **Diperbaiki, satu commit per kelompok:** T13-2 daftar kamar 1024–1199 px (R10.7); T13-1 kartu Promosikan hanya tampil bila ada minimal satu kamar tersedia (R9.4); T13-3 panah `<details>` tanpa animasi saat gerak dikurangi (R16.3); T13-4 teks tombol Garis saat disorot memakai `primary-strong`, juga di halaman publik (satu-satunya perubahan publik yang diizinkan; tangkapan publik statis tetap sama); T13-8 angka tabel Indikator rata kanan dengan `tabular-nums`; T13-9 `touch-action` dan warna sorot ketuk dipasang di akar; T13-10 label "Belum terkonfirmasi" tidak mepet tepi kartu di 360 px, dan kode kamar tidak pernah terpecah di tengah. **Tidak diperbaiki:** T13-5, T13-6, dan T13-7, dicatat sebagai perilaku lama di `docs/tampilan.md`. |

## Cakupan

Termasuk:

- Tampilan semua route di bawah `/pengelola` (beranda, `kamar`, `kamar/baru`, `kamar/[code]`, `profil-kost`, `faq`, `indikator`, `ringkasan`, `chatbot`, `perawatan`, `bagikan`, `poster`) dan `/pengelola/masuk`, mengikuti Figma untuk layar yang punya frame (K1).
- Token warna akar v4 sebagai satu sumber untuk publik, panel, dan halaman galat akar (`app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx`), serta huruf Poppins untuk semua halaman (K2).
- Fitur baru K3, dengan aturan K4–K8.
- Ikon situs `web/app/icon.svg`, tombol cetak poster, dan tombol "Salin teks" menjadi biru (K12).
- Fungsi murni baru untuk butir "Perlu perhatian", jumlah klik WA, saringan status panel, dan masukan "Urungkan". Tanpa field, koleksi, endpoint, atau Server Action baru.
- Pembaruan `docs/tampilan.md`, `docs/keputusan.md`, `docs/panduan-pengelola.md`, tangkapan `docs/panduan/`, catatan `room-dashboard` R3.1, `web/tests/design-tokens.test.ts`, test unit dan e2e panel yang terdampak, catatan uji `docs/testing/panel-figma-v4.md`, dan `docs/STATUS.md`.

Tidak termasuk:

- Kotak cari kamar di panel (K3).
- Perubahan susunan halaman panel tanpa frame (K1). Isinya, teksnya, dan urutannya tetap.
- Gambar pratinjau bawaan `web/app/opengraph-image.tsx` (tetap krem, K12).
- Perubahan model data, bentuk dokumen Firestore, security rules, `docs/api-contract.md`, `kost-ml`, dan isi poster atau ringkasan A4 cetak.
- Server Action baru. Ubah status dari daftar dan "Urungkan" memakai `setRoomStatusAction` yang ada.
- Perubahan tampilan halaman publik (R17).
- Pustaka, framework, atau paket npm baru. Huruf tetap lewat `next/font/google`.
- Deploy.

## Requirement 1 — Token warna satu sumber

**User story:** Sebagai pemilik repo, saya ingin satu set warna untuk seluruh situs, supaya panel, halaman publik, dan halaman galat tidak berbeda gaya dan tidak ada dua tabel warna yang harus dijaga.

Acceptance criteria:

- **1.1** THE token `@theme` di `web/app/globals.css` SHALL memakai nilai v4 yang sekarang menjadi timpaan publik (`page`, `card-line`, `control-line`, `ink`, `ink-2`, `ink-3`, `accent`, `accent-hover`, dan token status), sesuai tabel `design.md` bagian 2 (K2).
- **1.2** WHEN nilai akar sama dengan nilai timpaan publik, THE timpaan itu SHALL dihapus. Bila semua timpaan sama, `publicThemeStyle` dan pemakaiannya di `web/app/(public)/layout.tsx` SHALL dihapus, sedangkan atribut `data-theme="public"` tetap ada untuk aturan CSS khusus publik. *(Penyesuaian 11 Desember 2026, Task 1: `PUBLIC_THEME_OVERRIDES` di `web/lib/public-theme.ts` tetap diekspor sebagai daftar nilai v4 yang dibaca lima berkas test e2e publik, supaya test publik lulus tanpa diubah (R17.2); `web/tests/design-tokens.test.ts` membuktikan setiap nilainya sama dengan token akar, jadi tidak ada lagi yang ditimpa.)*
- **1.3** THE token yang dipakai halaman publik tanpa timpaan (`surface`, `error-bg`, `error-ink`, `simulated-bg`, `simulated-ink`, `placeholder-a`, `placeholder-b`, `placeholder-ink`) SHALL tidak berubah nilainya.
- **1.4** THE token `panel-bg`, `panel-ink`, dan `panel-label` SHALL dihapus bersama kepala panel lama (R5.1). Token `inactive-bg` SHALL menjadi nilai v4 di `design.md` bagian 2 **[turunan PF1]**.
- **1.5** THE setiap kelas di panel dan halaman galat akar yang memakai `accent` sebagai warna tombol, tautan, harga, garis, atau penanda SHALL dipetakan ke `primary` atau `primary-strong` di commit yang sama dengan perubahan token, sehingga tidak pernah ada teks putih di atas kuning atau tautan kuning.
- **1.6** THE `docs/tampilan.md` SHALL memuat satu tabel token dan satu tabel pasangan warna untuk seluruh situs; bagian "Token timpaan halaman publik" dan "Pasangan warna halaman publik" digabung atau dihapus.
- **1.7** THE `web/tests/design-tokens.test.ts` SHALL membuktikan tabel token sama persis dengan `globals.css` dan setiap pasangan memenuhi minimumnya. IF sebuah pasangan di tabel gagal minimum THEN THE test SHALL gagal.
- **1.8** THE pil status (`web/components/ui/status-pill.tsx`) SHALL memakai gaya pil v4 (12/16 px, berat 500, padding Figma) di panel dan publik, dari satu aturan CSS **[turunan PF8]**.

## Requirement 2 — Huruf Poppins di semua halaman

**User story:** Sebagai pengelola, saya ingin panel memakai huruf yang sama dengan katalog, supaya tampilannya satu keluarga.

Acceptance criteria:

- **2.1** THE panel, halaman masuk, dan halaman galat akar SHALL memakai Poppins 400, 500, 600, dan 700 lewat `next/font/google` (subset `latin`, `display: "swap"`), dipasang sekali **[turunan PF2]** (K2).
- **2.2** THE Plus Jakarta Sans SHALL dihapus dari kode (`web/lib/fonts/panel-font.ts`, `--font-plus-jakarta-sans`), dan tidak ada halaman yang memuat berkasnya.
- **2.3** THE berkas huruf SHALL dilayani dari `/_next/static/media`; tidak ada permintaan ke host Google saat halaman dibuka.
- **2.4** THE halaman publik SHALL tetap memuat Poppins dengan empat berat yang sama dan tidak memuat berkas huruf lain.

## Requirement 3 — Tombol, chip, segmen, dan satu tombol isi per layar

**User story:** Sebagai pengelola yang memakai HP, saya ingin satu tindakan utama yang jelas di setiap layar, supaya saya tidak salah tekan.

Acceptance criteria:

- **3.1** THE tombol panel SHALL memakai empat varian `v4/Tombol` yang sama dengan halaman publik (Biru, Garis, Kuning, Lembut) dan dua ukuran (Besar 48 px, Sedang 44 px), dari satu fungsi kelas bersama **[turunan PF9]**. Kelas tombol publik tidak berubah, kecuali teks tombol Garis saat disorot, yang memakai `primary-strong` di panel dan di halaman publik (5,81:1 di atas `primary-soft`; K20, T13-4).
- **3.2** THE chip panel SHALL mengikuti `v4/Chip` dengan tinggi minimal 44 px. Chip aktif dan chip pilihan yang terpilih SHALL bergaya Lembut, bukan biru berisi (**Q1**).
- **3.3** THE segmen status SHALL mengikuti `v4/Segmen status` (`27:82`): tiga pilihan dengan ikon dan teks (Tersedia centang, Terisi gembok, Belum info), pilihan terpilih memakai warna statusnya, dan "Belum" bergaris putus `unconfirmed-line`. Setiap pilihan minimal 44 px tinggi, dan nama aksesibel "Belum" adalah "Belum terkonfirmasi".
- **3.4** WHILE sebuah layar panel ditampilkan di 360x800, 768x1024, 1024x768, 1280x800, atau 1920x1080 dan digulir per tinggi layar, THE layar SHALL tidak menampilkan lebih dari satu tombol isi (varian Biru atau Kuning) yang terlihat. Penanda halaman aktif di navigasi tidak dihitung (**Q1**). Pemetaan per layar di `design.md` bagian 5.
- **3.5** THE kuning SHALL hanya dipakai untuk: tombol Kuning di atas latar biru (kartu Promosikan), latar lencana jumlah "Perlu perhatian" dan kotak ikon "Paling banyak ditanyakan" dengan teks atau ikon tinta, serta teks dan garis tombol "Urungkan" di atas navy. Kuning tidak dipakai untuk tautan, status, harga, atau penanda fokus.
- **3.6** THE tombol isi yang sekarang memakai `bg-accent` di halaman panel tanpa frame SHALL menjadi varian Biru; tombol lain yang terlihat di layar yang sama SHALL menjadi Garis atau Lembut.

## Requirement 4 — Kontras, fokus, dan target sentuh

**User story:** Sebagai pengelola yang memperbarui kamar di luar ruangan dengan layar HP redup, saya ingin semua teks dan tombol tetap terbaca dan mudah ditekan.

Acceptance criteria:

- **4.1** THE setiap pasangan teks di panel SHALL memiliki kontras minimal 4,5:1 dan setiap batas komponen (kolom isian, chip, segmen, tombol bergaris, centang, penanda fokus) minimal 3:1, sesuai tabel `design.md` bagian 3.
- **4.2** THE teks di atas `primary-soft` SHALL memakai `primary-strong` (5,81:1), bukan `primary` (4,48:1).
- **4.3** THE lingkaran hiasan `#3B82F6` di kepala beranda HP dan kartu Promosikan SHALL tidak berada di belakang teks, karena putih di atas warna itu hanya 3,68:1. Ikon putih di atasnya diperbolehkan (3:1).
- **4.4** THE teks panel SHALL berukuran minimal 12 px.
- **4.5** THE penanda fokus keyboard di semua halaman SHALL berupa garis 3 px tinta dengan jarak 2 px, dan garis putih di atas latar biru dan navy, dari satu aturan `:focus-visible` akar. Penanda fokus tidak memakai kuning.
- **4.6** THE setiap tautan dan tombol mandiri di panel SHALL memiliki target sentuh minimal 44 × 44 px, termasuk tab navigasi bawah, butir menu samping, baris menu "Lainnya", chip, pilihan segmen, tombol ikon (Kembali, panah baris, ubah, tutup notifikasi, Keluar, tampilkan kata sandi), dan "Urungkan". Tautan di dalam kalimat dikecualikan. Kontrol panel memakai `touch-action: manipulation` dan warna sorot ketuk `primary` 15%, dari aturan akar yang sama dengan halaman publik (K20, T13-9).

## Requirement 5 — Layout dan navigasi

**User story:** Sebagai pengelola, saya ingin tiga halaman yang paling sering saya pakai selalu satu ketukan dari mana pun, dan halaman lain tetap mudah ditemukan.

Acceptance criteria:

- **5.1** THE kepala panel lama (`web/components/panel/panel-header.tsx`, 9 tautan) dan baris 10 tautan di beranda SHALL dihapus (K10).
- **5.2** WHERE lebar layar `< 1024 px`, THE panel SHALL menampilkan navigasi bawah menempel dengan empat tab berikon dan berlabel: Beranda (`/pengelola`), Kamar (`/pengelola/kamar`), Indikator (`/pengelola/indikator`), dan Lainnya (`/pengelola/lainnya`), dengan isi halaman selebar maksimal 640 px di tengah (K11).
- **5.3** WHERE lebar layar `>= 1024 px`, THE panel SHALL menampilkan menu samping 256 px berisi logo dan nama, butir Beranda, Kamar, Indikator, Ringkasan, Chatbot, Biaya & aturan (`/pengelola/faq`), Perawatan, Bagikan, Poster, dan Profil kost **[turunan PF3: urutan]**, kartu "Lihat katalog publik", dan tombol Keluar, dengan isi selebar maksimal 960 px (K10, K11).
- **5.4** THE tab atau butir halaman aktif SHALL memakai `aria-current="page"` dan gaya penanda Figma. Untuk `/pengelola/kamar/**`, tab Kamar yang aktif; untuk halaman yang ada di "Lainnya", tab Lainnya yang aktif di HP.
- **5.5** THE navigasi SHALL dirender di layout tanpa membaca data apa pun, tanpa jumlah, dan tanpa lencana (K7, K10).
- **5.6** THE tautan navigasi ke Ringkasan, Chatbot, dan Perawatan SHALL memakai `prefetch={false}` seperti sekarang, dan tidak ada tautan navigasi yang menyebabkan data kamar atau sesi ditulis ke `.next/server/route-cache` (`catalog-reach` R10.5, `e2e/standalone-prefetch.spec.ts`).
- **5.7** THE route `/pengelola/lainnya` SHALL berada di grup `(panel)` dengan `AdminGate`, dan memuat judul "Lainnya", keterangan, serta baris Ringkasan, Chatbot, Biaya & aturan, Perawatan, Bagikan, Poster, Profil kost, "Lihat katalog" (membuka katalog publik di tab baru), dan Keluar, sesuai frame `83:518`. Halaman ini tetap bisa dibuka pada `>= 1024 px` **[turunan PF5]**.
- **5.8** WHERE lebar layar `< 1024 px` dan halaman Tambah kamar atau Ubah kamar dibuka, THE navigasi bawah SHALL tidak dirender, dan halaman memakai tombol Kembali di kepalanya serta bilah simpan menempel (frame `28:438`, `82:496`) **[turunan PF4]**.
- **5.9** THE navigasi, menu samping, dan notifikasi SHALL disembunyikan saat dicetak (`print:hidden`), sehingga poster dan ringkasan A4 tetap seperti sekarang.
- **5.10** IF route panel mana pun, termasuk `/pengelola/lainnya`, dibuka tanpa cookie sesi atau tanpa claim admin, THEN THE server SHALL mengalihkan ke `/pengelola/masuk` seperti sekarang, tanpa merender isi halaman.
- **5.11** THE tombol Keluar SHALL tetap memakai `sign-out-button.tsx` dan alur keluar yang ada (`admin-auth`), baik di menu samping, di baris "Lainnya", maupun di kepala beranda HP (**Q6**).

## Requirement 6 — Masuk

**User story:** Sebagai pengelola, saya ingin halaman masuk yang jelas dan bisa memulihkan kata sandi sendiri.

Acceptance criteria:

- **6.1** THE `/pengelola/masuk` SHALL bergaya frame `28:3`: logo dan nama, judul "Masuk pengelola", kolom Email dan Kata sandi bergaris `control-line`, tombol mata 44 px, tautan "Lupa kata sandi?", dan tombol Biru "Masuk".
- **6.2** THE teks, pesan, dan perilaku yang ada SHALL tetap: pesan salah kredensial, email tidak sah, terlalu banyak percobaan, akun dinonaktifkan, tidak terhubung, dan gagal (`lib/sign-in-messages.ts`); mode "Lupa kata sandi" dengan "Kirim tautan atur ulang" dan "Kembali ke masuk"; jawaban reset yang sama untuk email terdaftar atau tidak.
- **6.3** WHEN JavaScript mati, THE halaman SHALL tetap menampilkan pemberitahuan `<noscript>` yang ada.
- **6.4** WHEN sesi sah dibuka tanpa parameter `keluar`, THE halaman SHALL mengalihkan ke panel seperti sekarang.
- **6.5** THE halaman masuk SHALL tidak menampilkan navigasi panel.

## Requirement 7 — Beranda: angka dan klik WhatsApp

**User story:** Sebagai pengelola, saya ingin melihat berapa kamar tersedia, terisi, dan belum dipastikan, serta berapa kali tombol WhatsApp ditekan, di layar pertama.

Acceptance criteria:

- **7.1** THE beranda SHALL dimulai dengan kepala "Halo, Pengelola", tanggal hari ini (WIB), dan waktu angka dihitung, lalu kotak Tersedia, Belum terkonfirmasi, dan Terisi, sesuai frame `28:48` dan `29:278`.
- **7.2** THE kotak jumlah status SHALL dihitung dari satu pembacaan `listAdminRooms` per permintaan dengan `summarizeDashboard`, hanya kamar katalog, sama dengan `/pengelola/kamar` dan katalog publik (`room-dashboard` R3.1, `CLAUDE.md` bagian 7) (K8).
- **7.3** THE kartu Klik WhatsApp SHALL menampilkan jumlah klik tombol WhatsApp di katalog dalam 30 hari terakhir (jumlah semua sumber dari `listWhatsappClickDaysWindow`), beserta keterangan periode dan "klik dari sesi pengelola tidak dihitung". Jumlah itu SHALL tidak disebut sebagai jumlah penyewaan atau peminatan. *(Revisi 15 Desember 2026: pada lebar `>= 1024 px`, keempat kartu ringkasan atas — Tersedia, Belum terkonfirmasi, Terisi, dan Klik WhatsApp — SHALL sejajar tepi atas dan sama tinggi; kartu Klik WhatsApp menampilkan angka, judul `"Klik WhatsApp"`, dan periode singkat `"30 hari terakhir"` yang selalu terlihat, sedangkan rentang tanggal lengkap serta `"Klik dari sesi pengelola tidak dihitung. Ini bukan jumlah penyewa."` masuk ke `<details>` bawaan berlabel `"Keterangan"` tanpa JavaScript tambahan; pada lebar `< 1024 px` keterangan tetap terbuka langsung seperti semula; teks jumlah draf dan kartu `"N kamar di katalog"` tetap rapi di bawah keempat kartu.)*
- **7.4** THE pembacaan tambahan beranda (perawatan, FAQ, profil kost, klik WhatsApp, "Paling banyak ditanyakan") SHALL berjalan paralel dengan pembacaan kamar (K8).
- **7.5** IF pembacaan klik WhatsApp gagal, THEN THE kartu itu SHALL menampilkan pesan gagal miliknya sendiri, bukan angka 0, dan bagian beranda lain tetap tampil.
- **7.6** IF pembacaan kamar gagal, THEN THE beranda SHALL menampilkan tampilan gagal yang ada (`room-dashboard` R5.3), tidak pernah angka 0.
- **7.7** THE waktu "Status terakhir diperbarui" dan "Angka dihitung" (WIB) SHALL tetap tampil.
- **7.8** WHEN belum ada kamar di katalog, THE beranda SHALL tetap menampilkan ajakan "Tambah kamar" seperti sekarang.
- **7.9** THE catatan `room-dashboard` R3.1 SHALL diperbarui: kotak jumlah tetap dari satu baca kamar, sedangkan kartu tambahan beranda punya pembacaan dan tampilan gagal sendiri (K8).

## Requirement 8 — "Perlu perhatian"

**User story:** Sebagai pengelola, saya ingin satu daftar hal yang perlu saya bereskan, berurutan dari yang paling mendesak, dengan tautan langsung ke tempat memperbaikinya.

Acceptance criteria:

- **8.1** THE kartu "Perlu perhatian" SHALL menggantikan pengingat tanggal tersedia lewat, kartu data yang perlu dilengkapi, kartu perawatan belum selesai, dan keterangan kamar simulasi di beranda (K7).
- **8.2** THE butir SHALL berurutan: (1) satu butir per kamar katalog dengan tanggal tersedia yang sudah lewat; (2) perawatan belum selesai; (3) kamar draf atau data belum lengkap; (4) entri FAQ draf; (5) tanggal mulai data resmi (`officialDataFrom`) kosong; (6) kamar tersedia untuk dibagikan, satu butir berisi jumlahnya; (7) kamar simulasi, sebagai info berlabel "Simulasi" (K7).
- **8.3** THE setiap butir SHALL berupa tautan dengan target minimal 44 px ke halaman yang memperbaikinya: (1) Ubah kamar itu (`prefetch={false}`); (2) `/pengelola/perawatan` (`prefetch={false}`); (3) `/pengelola/kamar`; (4) `/pengelola/faq`; (5) `/pengelola/profil-kost`; (6) `/pengelola/bagikan`; (7) `/pengelola/kamar`.
- **8.4** THE butir SHALL hanya tampil bila keadaannya ada (misalnya butir 6 hanya bila ada kamar tersedia). Butir FAQ draf menghitung entri aktif yang belum terverifikasi **[turunan PF6]**.
- **8.5** THE butir (3) SHALL memuat rincian per kamar (kode dan isian yang kurang) sesuai **Q3**, supaya informasi kartu kelengkapan lama tidak hilang.
- **8.6** THE lencana jumlah di judul kartu SHALL berisi jumlah butir yang tampil dan hanya ada di beranda (K7).
- **8.7** IF sumber sebuah butir gagal dibaca (perawatan, FAQ, atau profil kost), THEN THE kartu SHALL menampilkan butir "… belum bisa dimuat" untuk sumber itu, tidak menyembunyikannya diam-diam dan tidak menghitungnya sebagai 0, dan butir lain tetap tampil.
- **8.8** IF tidak ada butir sama sekali, THEN THE kartu SHALL menampilkan "Tidak ada yang perlu diperhatikan."
- **8.9** THE status kamar SHALL tidak pernah diubah otomatis oleh butir tanggal lewat (`CLAUDE.md` bagian 7).

## Requirement 9 — Beranda: "Paling banyak ditanyakan", Aksi cepat, Promosikan, dan kartu Kamar

**User story:** Sebagai pengelola, saya ingin tahu kamar mana yang paling sering ditanyakan dan bisa langsung membagikan kamar yang tersedia.

Acceptance criteria:

- **9.1** THE beranda SHALL memuat kartu "Paling banyak ditanyakan" dari `getMostAskedRooms` (sumber yang sama dengan katalog), dengan keterangan sumber dan periode di layar, jumlah klik per kamar, dan keterangan bahwa itu bukan jumlah penyewa (`CLAUDE.md` bagian 7).
- **9.2** IF belum ada klik pada periode itu, THEN THE kartu SHALL menampilkan pesan yang jelas (`MOST_ASKED_EMPTY_MESSAGE`). IF pembacaannya gagal, THEN THE kartu SHALL menampilkan pesan gagal sendiri. Hasil clustering, data simulasi, dan jumlah kamar tersedia tidak pernah dipakai sebagai gantinya.
- **9.3** WHERE lebar layar `< 1024 px`, THE beranda SHALL memuat "Aksi cepat" berisi Tambah kamar, Bagikan, Poster, dan Lihat katalog (tab baru), masing-masing minimal 44 px.
- **9.4** WHERE minimal satu kamar katalog berstatus "Tersedia", THE beranda SHALL memuat kartu "Promosikan kamar tersedia" berlatar biru dengan tombol "Bagikan" (`/pengelola/bagikan`; Kuning di bawah 1024 px, Garis putih mulai 1024 px) dan Lembut "Poster" (`/pengelola/poster`). IF tidak ada kamar katalog berstatus "Tersedia", THEN THE kartu itu SHALL tidak tampil; "Bagikan" dan "Poster" tetap ada di "Aksi cepat" dan di navigasi (K20, T13-1).
- **9.5** WHERE lebar layar `>= 1024 px` dan **Q2** disetujui, THE beranda SHALL memuat kartu "Kamar" dari bacaan kamar yang sama, sesuai `design.md` bagian 6.
- **9.6** THE beranda SHALL tidak lagi memuat `<details>` "Tampilkan kamar nonaktif (N)"; bagian itu tetap ada di daftar kamar (R10.5).

## Requirement 10 — Daftar kamar dan saringan status

**User story:** Sebagai pengelola, saya ingin melihat kamar per status dan membuka kamar mana pun dengan satu ketukan, juga tanpa JavaScript.

Acceptance criteria:

- **10.1** THE `/pengelola/kamar` SHALL bergaya frame `28:212` (HP) dan `85:1358` (desktop): judul "Kamar", keterangan jumlah kamar di katalog, tombol Biru "Tambah"/"Tambah kamar", chip saringan, keterangan cara pakai, baris kamar, bagian "Kamar draf", dan "Tampilkan kamar nonaktif (N)".
- **10.2** THE chip saringan SHALL berupa tautan GET: "Semua" (`/pengelola/kamar`), "Tersedia" (`?status=tersedia`), "Terisi" (`?status=terisi`), dan "Belum" (`?status=belum`, nama aksesibel "Belum terkonfirmasi"), masing-masing dengan jumlah kamar katalog per status (K6).
- **10.3** WHEN `status` berisi nilai yang dikenal, THE bagian kamar katalog SHALL hanya memuat kamar katalog berstatus itu, dan chip itu bergaya aktif dengan `aria-current="page"`. IF `status` kosong atau tidak dikenal, THEN THE saringan SHALL diabaikan dan "Semua" aktif.
- **10.4** THE saringan SHALL bekerja tanpa JavaScript (navigasi tautan biasa).
- **10.5** THE bagian "Kamar draf" dan `<details>` "Tampilkan kamar nonaktif (N)" SHALL tidak ikut saringan (K6), tetap tampil seperti sekarang (`room-management` R12–R13), dan tidak tampil bila jumlahnya 0.
- **10.6** THE kotak jumlah lama (`RoomCounts`) di halaman ini SHALL diganti jumlah di chip. Jumlahnya tetap dari bacaan yang sama dengan baris (`room-management` R1.11).
- **10.7** THE setiap baris SHALL memuat gambar mini, kode, tipe dan letak, harga atau "Harga belum diisi", segmen status (R11), waktu "Diperbarui", label Draf atau Simulasi bila ada, dan tautan ke Ubah kamar dengan `prefetch={false}`. Tautan dan segmen SHALL terpisah: tidak ada kontrol di dalam elemen tautan. Di setiap lebar, kode kamar SHALL tampil dalam satu baris dan harga SHALL tidak menimpa segmen; susunan berkolom hanya dipakai mulai 1200 px, dan di bawahnya baris berupa kartu (K20, T13-2).
- **10.8** IF saringan aktif tidak menghasilkan kamar, THEN THE bagian katalog SHALL menampilkan keadaan kosong dengan tautan ke "Semua".
- **10.9** IF belum ada kamar sama sekali, THEN THE halaman SHALL menampilkan "Belum ada kamar." dan ajakan menambah kamar seperti sekarang.
- **10.10** IF Firestore gagal dibaca, THEN THE halaman SHALL menampilkan `LoadFailed` dengan tautan coba lagi, tidak pernah teks "Belum ada kamar.".
- **10.11** WHILE halaman memuat, THE halaman SHALL menampilkan status memuat dengan ruang yang sama dengan isi akhirnya.

## Requirement 11 — Ubah status dari daftar dan "Urungkan"

**User story:** Sebagai pengelola, saya ingin mengubah status kamar langsung dari daftar, dan membatalkannya bila saya salah ketuk.

Acceptance criteria:

- **11.1** WHEN pengelola mengetuk pilihan segmen yang berbeda dari status tersimpan, THE baris SHALL memanggil `setRoomStatusAction` yang ada (dibungkus `adminAction()`), dan halaman katalog serta halaman kamar diperbarui lewat revalidasi yang ada. Tidak ada Server Action baru.
- **11.2** WHEN pengelola mengetuk pilihan yang sama dengan status tersimpan, THE baris SHALL tidak mengirim apa pun **[turunan PF10]**.
- **11.3** WHEN status diubah ke "Terisi" dari daftar, THE perubahan SHALL langsung tersimpan tanpa tanggal tersedia; tanggal diisi lewat halaman Ubah kamar (K5). WHEN status diubah ke "Tersedia" atau "Belum terkonfirmasi", THE `availableFrom` SHALL mengikuti aturan yang ada (dikosongkan untuk selain terisi).
- **11.4** WHILE perubahan sebuah baris sedang disimpan, THE segmen baris itu SHALL nonaktif dengan `aria-busy`, dan pilihan baru tampil terpilih.
- **11.5** WHEN perubahan berhasil, THE panel SHALL menampilkan notifikasi berisi "Status [kode] disimpan. Katalog sudah diperbarui." dan tombol "Urungkan" minimal 44 px, di wilayah `aria-live="polite"`. Notifikasi tanpa hitung mundur dan tetap tampil sampai ditutup (tombol tutup 44 px), status lain diubah, atau pindah halaman (K4).
- **11.6** WHEN "Urungkan" diketuk, THE panel SHALL memanggil `setRoomStatusAction` dengan status sebelumnya dan `availableFrom` sebelumnya bila tanggal itu belum lewat menurut tanggal WIB (K4).
- **11.7** IF tanggal tersedia sebelumnya sudah lewat, THEN THE "Urungkan" SHALL mengembalikan status tanpa tanggal, dan notifikasi hasilnya SHALL menyebut bahwa tanggal tersedia lama sudah lewat sehingga dikosongkan (K4).
- **11.8** WHEN "Urungkan" berhasil, THE notifikasi SHALL berganti menjadi "Status [kode] dikembalikan ke [status]." tanpa tombol "Urungkan".
- **11.9** THE "Urungkan" SHALL tidak menghapus riwayat. `statusUpdatedAt` menjadi waktu urungkan, dan `roomStatusEvents` mencatat dua perubahan. Hal ini dicatat sebagai keterbatasan di `docs/tampilan.md` dan catatan uji (K4).
- **11.10** IF penyimpanan status dari daftar gagal (Firestore mati, validasi ditolak, jaringan putus), THEN THE segmen SHALL kembali ke status tersimpan, dan notifikasi error `role="alert"` SHALL menampilkan pesan dari server tanpa tombol "Urungkan".
- **11.11** IF "Urungkan" gagal, THEN THE status SHALL tetap status baru yang tersimpan, notifikasi SHALL menampilkan pesan gagal `role="alert"`, dan tombol "Urungkan" SHALL tetap ada untuk dicoba lagi.
- **11.12** IF sesi habis atau claim admin hilang saat menyimpan atau mengurungkan, THEN THE aksi SHALL ditolak oleh `adminAction()`, dan panel SHALL menampilkan pesan sesi berakhir dengan tautan ke `/pengelola/masuk` (perilaku `callAction` sekarang). Tidak ada perubahan data.
- **11.13** WHEN JavaScript mati, THE segmen SHALL dirender nonaktif dengan status tersimpan terpilih, dan baris tetap tautan ke Ubah kamar (K6) **[turunan PF7]**.
- **11.14** THE segmen yang sama SHALL dipakai di halaman Ubah kamar (R13.3).

## Requirement 12 — Tambah kamar

**User story:** Sebagai pengelola, saya ingin menambah kamar dari HP dengan form yang ringkas.

Acceptance criteria:

- **12.1** THE `/pengelola/kamar/baru` SHALL bergaya frame `82:496` (HP) dan `86:1160` (desktop dua kolom): kepala dengan tombol Kembali dan judul "Tambah kamar"; kartu Data kamar (kode, nama opsional, tipe, harga per bulan berikon uang (K14), panjang dan lebar, letak kamar dan pendingin sebagai chip pilihan); kartu Fasilitas kamar (kotak centang dan fasilitas lainnya); kartu Sumber data; dan bilah menempel Biru "Simpan kamar" dengan keterangan bahwa kamar baru tersimpan sebagai draf.
- **12.2** THE chip pilihan SHALL berupa radio asli yang bergaya chip, dengan label terlihat dan target 44 px.
- **12.3** THE isian, validasi, dan pesan yang ada SHALL tetap (`room-form.tsx`, skema Zod). Kamar baru tetap draf dengan status belum terkonfirmasi.
- **12.4** IF data kosong, harga negatif, kode tidak sah, atau kode sudah dipakai, THEN THE form SHALL menampilkan pesan per isian yang menjelaskan perbaikannya seperti sekarang.
- **12.5** IF simpan gagal karena Firestore atau jaringan, THEN THE form SHALL mempertahankan isian dan menampilkan pesan gagal.

## Requirement 13 — Ubah kamar

**User story:** Sebagai pengelola, saya ingin semua pengaturan satu kamar ada di satu halaman yang tertata, dan perubahan data tidak hilang saat saya mengubah status.

Acceptance criteria:

- **13.1** THE `/pengelola/kamar/[code]` SHALL bergaya frame `28:438` (HP) dan `86:744` (desktop): kepala dengan Kembali, "Ubah kamar", kode, dan tombol Lembut "Lihat publik"; lalu kartu Status kamar, Foto kamar, Data kamar, Fasilitas kamar, Perkiraan harga pasar (berlabel "Internal"), Verifikasi, Keaktifan, dan Sumber data, dalam urutan HTML itu. Pada `>= 1024 px` kolom kiri memuat Status, Foto, Data, dan Fasilitas; kolom kanan memuat Perkiraan harga, Verifikasi, Keaktifan, dan Sumber data (K16, koreksi `86:744`). Urutan fokus Tab SHALL sama dengan urutan tampil di semua lebar, tanpa CSS `order`.
- **13.2** THE bilah menempel Biru "Simpan perubahan" SHALL hanya menyimpan data kamar dan fasilitas lewat aksi yang ada, dengan keterangan "Terakhir disimpan [waktu]" (K9).
- **13.3** WHEN segmen status diketuk, THE status SHALL langsung tersimpan dengan perilaku R11 (notifikasi dan "Urungkan") (K9).
- **13.4** WHILE status tersimpan adalah "Terisi", THE isian tanggal tersedia SHALL tampil dengan aturan yang ada (hari ini sampai 6 bulan ke depan) dan disimpan sesuai **Q4**. IF tanggal di luar rentang, THEN THE penyimpanan SHALL ditolak dengan pesan yang ada.
- **13.5** WHEN segmen status diketuk sementara isian data kamar belum disimpan, THE isian yang belum disimpan SHALL tetap ada di form setelah status tersimpan.
- **13.6** THE Verifikasi SHALL mengikuti **Q5**. IF kamar ditandai terverifikasi tanpa harga, THEN THE perubahan SHALL ditolak dengan pesan untuk mengisi harga, dan pilihan kembali ke status semula.
- **13.7** THE Keaktifan (Nonaktifkan dengan konfirmasi "Ya, nonaktifkan", Aktifkan kembali), Foto (pilih, unggah, urutan, hapus, teks alternatif, muat ulang daftar), dan Perkiraan harga (termasuk simulasi harga) SHALL tetap dengan aksinya sendiri dan semua fungsinya (K9).
- **13.8** THE isian Nama kamar, `SimulatedBadge` beserta catatannya, catatan "Menyimpan status yang sama tetap memperbarui waktunya…", dan `SourceNote` SHALL tetap ada, walaupun sebagian tidak ada di frame (K9).
- **13.9** THE kode kamar SHALL tampil sebagai isian terkunci dengan keterangan bahwa kode tidak bisa diubah.
- **13.10** IF `kost-ml` mati atau timeout, THEN THE kartu Perkiraan harga SHALL menampilkan keadaan gagal yang ada, dan bagian lain halaman tetap berfungsi.
- **13.11** IF kode kamar tidak ditemukan, THEN THE halaman SHALL menampilkan tampilan tidak ditemukan panel yang ada, bergaya v4.
- **13.12** IF penyimpanan salah satu bagian gagal, THEN THE bagian itu saja SHALL menampilkan pesan gagal, dan isian yang diketik tetap ada.
- **13.13** WHEN tombol Garis "Status masih benar" di bawah segmen status diketuk, THE status tersimpan SHALL disimpan ulang lewat aksi yang sama dengan waktu status baru (`room-management` R4.3), dengan notifikasi yang sama tanpa "Urungkan"; tanggal tersedia yang belum lewat tetap, yang sudah lewat dikosongkan dan disebut di notifikasi. WHEN segmen status yang sudah terpilih diketuk, THE sistem SHALL tidak mengirim apa pun, sama dengan daftar kamar (K15).

## Requirement 14 — Halaman panel lain, poster, bagikan, dan ikon situs

**User story:** Sebagai pengelola, saya ingin halaman panel lain tetap seperti yang saya kenal, hanya dengan warna dan huruf baru.

Acceptance criteria:

- **14.1** THE Indikator, Ringkasan, Chatbot, FAQ (Biaya & aturan), Perawatan, Bagikan, Poster, dan Profil kost SHALL hanya berubah pada layout (R5), token, huruf, dan varian tombol v4. Susunan, teks, perilaku, dan test perilakunya tetap (K1). Kolom angka di tabel Indikator rata kanan dengan `tabular-nums`; tabel yang lebih lebar dari kartunya di 360 px tetap digulir di dalam kartu (K20, T13-8).
- **14.2** THE tombol cetak poster (`print-button.tsx`) dan tombol "Salin teks" (`share-available-rooms.tsx`) SHALL bergaya Biru (K12).
- **14.3** THE ikon situs `web/app/icon.svg` SHALL memakai biru `primary` (K12). *(Dikerjakan di Task 1, karena `web/tests/site-icon.test.ts` mengikat warna ikon ke token, dan `accent` menjadi kuning di Task 1.)*
- **14.4** WHEN poster atau ringkasan bulanan dicetak, THE hasil cetak SHALL tetap hitam putih tanpa navigasi, seperti sekarang.
- **14.5** THE gambar pratinjau bawaan `web/app/opengraph-image.tsx` SHALL tidak berubah (krem). Catatan "kartu bagikan teal" di `docs/STATUS.md` SHALL dikoreksi (K12).

## Requirement 15 — Sesi dan keamanan

**User story:** Sebagai pemilik repo, saya ingin rombakan tampilan tidak membuka celah akses ke data pengelola.

Acceptance criteria:

- **15.1** THE setiap `page.tsx` di `web/app/pengelola/(panel)/`, termasuk `lainnya`, SHALL memakai `AdminGate`; `web/tests/panel-pages-guard.test.ts` tetap lulus.
- **15.2** THE spec ini SHALL tidak menambah Server Action. IF sebuah task ternyata butuh aksi baru, THEN THE aksi itu SHALL dibungkus `adminAction()`, ditulis di `actions.ts`, masuk `panel-actions-guard.test.ts`, dan perubahan requirement ditulis lebih dulu.
- **15.3** THE navigasi dan notifikasi di layout SHALL tidak membaca Firestore, cookie sesi, atau data kamar.
- **15.4** THE klik WhatsApp dari sesi pengelola SHALL tetap tidak dihitung; tautan "Lihat katalog" dari panel tidak mengubah aturan itu.
- **15.5** THE halaman panel SHALL tidak ditautkan dari katalog publik, dan tidak ada kunci, token, atau data sesi baru yang sampai ke browser.

## Requirement 16 — Keadaan layar, lebar, dan gerak

**User story:** Sebagai pengelola, saya ingin setiap layar memberi tahu bila data sedang dimuat atau gagal, di HP maupun laptop.

Acceptance criteria:

- **16.1** THE setiap layar panel SHALL menampilkan status memuat, berhasil, dan gagal (`CLAUDE.md` bagian 7).
- **16.2** THE setiap layar panel SHALL diuji pada lebar 360, 768, 1024, 1280, dan 1920 px tanpa gulir mendatar.
- **16.3** WHERE `prefers-reduced-motion: reduce`, THE panel SHALL tidak menjalankan gerak apa pun. Panah "Tampilkan kamar nonaktif" dan "Lihat rincian" tetap berganti arah saat dibuka, tetapi langsung tanpa animasi putar (K20, T13-3).
- **16.4** THE bilah simpan menempel dan navigasi bawah SHALL tidak menutupi elemen yang sedang difokus keyboard (`scroll-padding`).
- **16.5** THE setiap halaman panel SHALL memiliki satu H1.
- **16.6** THE kode kamar SHALL tampil dalam satu baris di setiap layar panel dan di setiap lebar, termasuk kode 20 karakter, tanpa keluar dari kartunya (K20, T13-2, T13-10). Teks bebas (isi jawaban chatbot, catatan perawatan) dikecualikan.
- **16.7** THE label di ketiga kotak status beranda SHALL berakhir minimal 8 px dari tepi kotaknya di 360 px (K20, T13-10).

## Requirement 17 — Halaman publik tidak berubah

**User story:** Sebagai calon penghuni, saya ingin katalog tetap sama seperti yang baru saja dirilis.

Acceptance criteria:

- **17.1** THE warna terhitung, huruf, dan susunan `/`, `/kamar/{code}`, `/biaya-dan-aturan`, dan widget chat SHALL tidak berubah (K2). Satu-satunya pengecualian (K20, T13-4): teks dan ikon tombol Garis saat disorot menjadi `primary-strong`; tampilan tanpa sorotan tetap sama persis.
- **17.2** THE test yang memeriksa halaman publik SHALL lulus tanpa diubah. Pengecualiannya hanya pernyataan tentang panel di dalam berkas test publik, dan pernyataan tentang sorotan tombol Garis (K20, T13-4); daftarnya ditulis di `design.md` bagian 9.2, dan setiap penggantian dicatat bersama padanannya di catatan uji.
- **17.3** THE `web/components/catalog/*` SHALL tidak diimpor oleh panel. Bagian yang dipakai bersama dipindah ke `web/components/ui/` atau `web/lib/` tanpa mengubah kelas atau perilaku publik.

## Requirement 18 — Dokumen dan bukti

**User story:** Sebagai pemilik repo, saya ingin panduan pengelola dan arahan tampilan selalu sama dengan panel yang dipakai.

Acceptance criteria:

- **18.1** THE `docs/tampilan.md` SHALL diperbarui: satu tabel token dan pasangan warna, huruf, aturan tombol panel, navigasi, susunan panel per halaman, dan keterbatasan "Urungkan".
- **18.2** THE `docs/keputusan.md` SHALL mencatat K1–K14 dan jawaban Q1–Q6.
- **18.3** THE `docs/panduan-pengelola.md` SHALL diperbarui di commit task yang mengubah teks antarmuka, sehingga `web/tests/manager-guide.test.ts` tetap lulus di setiap commit (K13).
- **18.4** THE tangkapan `docs/panduan/` SHALL dibuat ulang dengan emulator dan data CONTOH saja, tanpa alamat, nomor, koordinat, tautan Maps, atau harga asli (K13).
- **18.5** THE catatan uji `docs/testing/panel-figma-v4.md` SHALL memuat per task: berkas yang berubah, test yang diganti dan padanannya, hasil `tsc`, `lint`, `test:all`, `test:e2e` dengan nama log.
- **18.6** THE `docs/STATUS.md` SHALL diperbarui di akhir setiap sesi kerja spec ini, termasuk koreksi catatan gambar OG (R14.5).

## Pertanyaan untuk pemilik repo

Setiap pertanyaan diberi usulan bawaan. Bila jawaban berbeda, `requirements.md` dan `design.md` diperbarui dulu, baru `tasks.md` dan kode.

| No | Pertanyaan | Usulan bawaan | Kriteria |
| --- | --- | --- | --- |
| Q1 | Aturan satu tombol isi di panel. Figma memakai chip aktif biru berisi, chip pilihan (Letak, Pendingin) biru berisi, tab aktif biru, butir menu aktif biru, dan kartu "Lihat katalog publik" biru di menu samping. | Chip aktif dan chip pilihan Lembut seperti halaman publik. Tab bawah dan butir menu samping yang aktif boleh biru berisi, karena itu penanda halaman, dan tidak dihitung. Kartu "Lihat katalog publik" menjadi Lembut, karena di desktop kartu itu terlihat di setiap layar bersama tombol isi halaman. | R3.2, R3.4 |
| Q2 | Kartu "Kamar" di Beranda desktop (`29:278`: tabel 6 kamar, chip, tombol ubah) tidak ada di daftar fitur K3. Dibuat? | Dibuat dari bacaan kamar yang sama: 6 kamar katalog yang terakhir diperbarui, chip berupa tautan ke daftar kamar tersaring (bukan saringan di beranda), tombol ubah 44 px per baris, tautan "Lihat semua". Tanpa ubah status di kartu ini. | R9.5 |
| Q3 | Rincian "data belum lengkap". Kartu kelengkapan lama menyebut per kamar isian yang kurang; Figma hanya satu butir berisi jumlah. | Satu butir berisi jumlah, dengan `<details>` "Lihat rincian" berisi kode dan isian yang kurang per kamar, masing-masing tertaut ke Ubah kamar. | R8.5 |
| Q4 | Cara menyimpan tanggal tersedia di Ubah kamar, karena status kini tersimpan saat segmen diketuk. | Tombol Garis "Simpan tanggal" di bawah isian, memanggil aksi yang sama dengan status Terisi dan tanggal itu. | R13.4 |
| Q5 | Verifikasi berupa segmen Draf/Terverifikasi (Figma) yang tersimpan saat diketuk, menggantikan tombol "Tandai terverifikasi"/"Kembalikan ke draf"? | Ya, lewat aksi yang ada (`updateRoomAction`). Kamar tanpa harga tetap ditolak dengan pesan, dan segmen kembali ke pilihan semula. | R13.6 |
| Q6 | Beranda HP punya tombol ikon Keluar di kepala (Figma), selain baris Keluar di "Lainnya". Keduanya? | Keduanya, sesuai Figma. Tombol ikon bernama aksesibel "Keluar", 44 px. | R5.11 |
