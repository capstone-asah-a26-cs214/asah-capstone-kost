# Requirements — public-figma-v4

> **Status:** disetujui pemilik repo 10 Desember 2026 bersama `design.md` dan `tasks.md` (commit spec `705ac27`). Jawaban Q1–Q13: semua usulan bawaan di tabel akhir berkas ini diterima seperti tertulis; kriteria bertanda **Qn** berlaku dengan usulan bawaan itu (`docs/keputusan.md`).
>
> **Pemilik spec:** Pemilik repo (`CLAUDE.md` bagian 1 dan 3).
>
> **Sumber:**
>
> - Prompt pemilik repo, 10 Desember 2026: halaman publik dirombak mengikuti desain Figma "v4 Biru" (file `v7vCY4ltGngOpNmjpXhWK8`, "Kost Umik Susi - Redesign UI/UX"). Keputusan di prompt itu dikutip sebagai "Keputusan K1–K5".
> - Node Figma yang dibaca: fondasi `22:42` (`v4/Tombol` `22:155`, `v4/Status` `22:171`, `v4/Chip` `22:176`); HP 360 Beranda `24:3` dan Halaman kamar `25:125`; desktop 1280 Beranda `25:284`; chatbot `45:2` (komponen `45:6`, HP `45:57`, `45:102`, `46:57`, `46:144`, desktop `46:211`, `46:554`). Rinciannya di `design.md` bagian 1.
> - Laporan analisis pra-spec `F:\kost-scratch\log-1856-analisis-pra-spec-v4-biru-chat.md` (di luar repo).
> - `CLAUDE.md` bagian 7 dan 8, `docs/tampilan.md`, spec `public-redesign` dan `public-refresh`, `docs/testing/lighthouse.md` bagian 9–10.
>
> **Data asli di Figma:** teks di Figma diambil dari situs live (alamat, harga, kode kamar, contoh jawaban chatbot). Spec ini, mockup, dan test tidak menyalinnya. Contoh ditulis sebagai `CONTOH-0x`, `Rp[HARGA]`, dan `[ALAMAT KOST]`. Tangkapan Figma yang memuat data asli tidak di-commit. Isi jawaban chatbot tetap berasal dari `kost-ml`; spec ini hanya mengatur tampilannya.
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, `WHERE`, dan `SHALL` tetap berbahasa Inggris.
>
> **Penanda:**
>
> - **Kn**: keputusan pemilik repo nomor n di prompt 10 Desember 2026 (K1 cakupan, K2 huruf, K3 "Mulai dari", K4 fitur Figma yang tidak disetujui, K5 satu tombol isi dan satu gerak).
> - **[turunan FVn]**: rincian yang tidak disebut pemilik repo, ditetapkan di `design.md` supaya bisa dikerjakan dan diuji. Berstatus asumsi sampai disetujui.
> - **[asumsi, menunggu frame Figma]**: layar yang belum punya frame di Figma. Turunannya ada di `design.md` bagian 9; implementasinya baru dimulai setelah frame disetujui pemilik repo.
> - **Qn**: pertanyaan untuk pemilik repo (bagian akhir berkas).

## Cakupan

Termasuk:

- Tampilan `/`, `/kamar/{code}`, `/biaya-dan-aturan`, dan widget chat di ketiga halaman itu, mengikuti Figma "v4 Biru" (K1).
- Token warna publik v4, aturan tombol, tautan, fokus, dan kontras baru untuk halaman publik.
- Huruf Poppins khusus halaman publik, menggantikan Atkinson Hyperlegible (K2).
- Satu fitur baru: "Mulai dari Rp…/bln" (K3), dihitung dari data kamar yang sudah dibaca, tanpa field baru.
- Fungsi murni baru untuk harga terendah dan untuk memilih entri FAQ terverifikasi per topik. Tanpa field, koleksi, atau endpoint baru.
- Pembaruan `docs/tampilan.md`, `docs/keputusan.md`, `web/tests/design-tokens.test.ts`, test unit dan e2e yang terdampak, tangkapan layar responsif dengan data CONTOH, catatan uji `docs/testing/public-figma-v4.md`, `docs/testing/lighthouse.md`, dan `docs/STATUS.md`.

Tidak termasuk:

- Halaman pengelola (`/pengelola/**`), poster A4, kartu bagikan, ikon situs (`web/app/icon.svg`), gambar pratinjau bawaan (`web/app/opengraph-image.tsx`), dan halaman error akar (`app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx`). Tampilan, token, dan hurufnya tidak berubah (K1).
- Fitur Figma yang tidak disetujui (K4): saringan "Tipe kamar", baris chip Semua/Tersedia/AC/Non-AC, bagian kartu "Tipe kamar" (HP) dan "Pilih tipe kamar" dengan panah (desktop), serta ajakan survei dengan templat WhatsApp baru.
- Perubahan `POST /api/chat`, `POST /api/chat/warmup`, `kost-ml`, batas chat, dan `docs/api-contract.md`. Kartu "Kamar terkait" versi penuh hanya ditulis dampaknya (Q2).
- Pustaka, framework, atau paket npm baru. Huruf dimuat lewat `next/font/google`, bagian dari `next` yang sudah terpasang.
- Perubahan teks yang dikunci: keterangan footer "Harga dan ketersediaan bisa berubah. Pastikan ke pengelola sebelum datang.", teks privasi chatbot (`CHAT_PRIVACY_SHORT_NOTICE`, `CHAT_PRIVACY_NOTICE`), label data simulasi, templat dan perilaku tombol WhatsApp (`CLAUDE.md` bagian 7).
- Metadata pratinjau tautan, URL kanonis, JSON-LD, `VisitTracker`, pencatatan klik WhatsApp.
- Deploy.

## Requirement 1 — Token warna dan huruf publik

**User story:** Sebagai calon penghuni, saya ingin halaman publik terlihat rapi dan konsisten dengan desain baru, tanpa mengubah halaman pengelola yang dipakai sehari-hari.

Acceptance criteria:

- **1.1** THE token warna halaman publik SHALL memakai nilai v4 di `design.md` bagian 2, ditulis sekali di `PUBLIC_THEME_OVERRIDES` (`web/lib/public-theme.ts`) dan token publik di `web/app/globals.css`, lalu dicatat di `docs/tampilan.md` ("Token timpaan halaman publik", "Pasangan warna halaman publik").
- **1.2** THE halaman publik SHALL memakai huruf Poppins lewat `next/font/google` dengan berat 400, 500, 600, dan 700 saja, subset `latin`, `display: "swap"`, khusus di layout publik (K2).
- **1.3** WHEN lisensi Poppins diperiksa dari `google/fonts` (`ofl/poppins/METADATA.pb`, `OFL.txt`), THE lisensi SHALL berupa SIL Open Font License yang membolehkan penyajian web, dan sumber, lisensi, serta tanggal periksanya dicatat di `docs/tampilan.md` "Huruf". IF lisensinya berbeda, THEN THE pekerjaan SHALL berhenti dan pemilik repo ditanya.
- **1.4** THE Atkinson Hyperlegible SHALL dihapus dari kode (`web/lib/fonts/public-font.ts` diganti Poppins), dan keputusan K5 `public-redesign` di `docs/keputusan.md` diganti dengan catatan Poppins.
- **1.5** WHEN halaman pengelola dibuka, THE huruf (Plus Jakarta Sans), warna (teal), tautan, dan penanda fokusnya SHALL tetap seperti sekarang, dan halaman publik SHALL tidak memuat berkas Plus Jakarta (dibuktikan `web/e2e/fonts.spec.ts`).
- **1.6** THE halaman publik dan pengelola SHALL tidak meminta berkas huruf dari host Google saat dijalankan; berkas huruf dilayani dari `/_next/static/media`.
- **1.7** THE komponen `web/components/ui/status-pill.tsx`, ikon lama di `web/components/ui/icons.tsx`, dan nilai token `@theme` yang dipakai panel SHALL tidak berubah. Warna publik yang berbeda hanya lewat timpaan di pembungkus `data-theme="public"`.

## Requirement 2 — Tombol, aksen, dan satu tombol isi per layar

**User story:** Sebagai calon penghuni, saya ingin satu tindakan utama yang jelas di setiap layar, supaya saya tidak bingung harus menekan yang mana.

Acceptance criteria:

- **2.1** THE tombol publik SHALL memakai empat varian Figma `v4/Tombol` (Biru, Garis, Kuning, Lembut) dan dua ukuran (Besar, Sedang), dengan nilai di `design.md` bagian 4.
- **2.2** WHILE halaman publik digulir per tinggi layar di 5 ukuran (`360x800`, `768x1024`, `1024x768`, `1280x800`, `1920x1080`), THE halaman SHALL tidak pernah menampilkan lebih dari satu tombol isi (varian Biru atau Kuning) yang terlihat dalam satu layar. Panel chat yang terbuka dihitung sebagai satu layar (K5).
- **2.3** THE tombol lain di layar yang sama SHALL memakai varian Garis atau Lembut, sesuai pemetaan per layar di `design.md` bagian 5 **[turunan FV1]**.
- **2.4** THE kuning SHALL hanya menjadi latar tombol Kuning atau pil fakta di atas latar biru (kontras kuning/biru 3,34:1). WHERE tombol Kuning diletakkan di atas putih atau latar halaman, THE tombol SHALL bertepi tinta 2 px, karena kuning terhadap putih hanya 1,55:1. Kuning tidak dipakai untuk teks, ikon, garis, status, harga, atau tautan.
- **2.5** THE setiap tautan dan tombol mandiri di halaman publik SHALL memiliki target sentuh minimal 44 × 44 px, termasuk tombol ukuran Sedang (40 px di Figma), petak kode kamar, pil saran chat, saringan aktif, dan tombol tutup chat (36 px di Figma). Tautan di dalam kalimat dikecualikan.
- **2.6** THE halaman publik SHALL memiliki paling banyak satu gerak: titik memuat di widget chat (Q11). Gerak garis jalur `public-redesign` R10 dihapus, dan tidak ada carousel (K5).

## Requirement 3 — Kontras, tautan, dan fokus

**User story:** Sebagai calon penghuni dengan layar HP yang redup atau penglihatan terbatas, saya ingin semua teks dan kontrol tetap terbaca.

Acceptance criteria:

- **3.1** THE setiap pasangan teks di halaman publik SHALL memiliki kontras minimal 4,5:1, dan setiap batas komponen (kolom isian, pilihan, tombol bergaris, pil saran, penanda fokus, garis putus status belum terkonfirmasi) minimal 3:1, sesuai tabel di `design.md` bagian 3.
- **3.2** THE teks di atas latar biru-muda `#E8EFFE` SHALL memakai biru-tekan `#1D4ED8` (5,81:1), bukan biru `#2563EB` (4,48:1).
- **3.3** THE subjudul kepala chat SHALL berwarna putih penuh di atas biru (5,17:1), bukan putih 85% (4,20:1) seperti di Figma.
- **3.4** THE garis kolom isian, pemilih "Cari kamar", dan pil saran chat SHALL memakai token kontrol `#7B8AA3` (3,50:1 terhadap putih, 3,26:1 terhadap latar), bukan garis `#E2E8F0` (1,23:1) atau tanpa garis seperti di Figma.
- **3.5** THE tautan dalam teks di halaman publik SHALL bergaris bawah. Tautan mandiri (misalnya "Lihat semua") boleh tanpa garis bawah bila berwarna biru di atas putih atau latar dan target sentuhnya minimal 44 px **[turunan FV2]**. Di atas biru dan navy, tautan berwarna putih atau biru-muda dengan garis bawah.
- **3.6** THE penanda fokus keyboard di halaman publik SHALL berupa garis 3 px tinta dengan jarak 2 px; di atas latar biru dan navy berupa garis putih. Penanda fokus tidak memakai kuning.
- **3.7** THE `web/tests/design-tokens.test.ts` SHALL membuktikan tabel token publik sama persis dengan kode, setiap pasangan di "Pasangan warna halaman publik" memenuhi minimumnya dengan kontras hitungan yang benar, dan pasangan wajib v4 ada.
- **3.8** THE `web/tests/public-link-style.test.ts` SHALL diperbarui untuk aturan tautan v4 dan tetap gagal bila komponen publik memakai pasangan yang gagal kontras (`text-primary` di atas `bg-primary-soft`, teks putih di atas kuning).

## Requirement 4 — Kepala dan navigasi

**User story:** Sebagai calon penghuni, saya ingin tahu sedang di situs kost mana dan bisa langsung bertanya, dari layar mana pun.

Acceptance criteria:

- **4.1** WHERE lebar layar `< 768 px`, THE kepala SHALL memuat kotak ikon rumah biru, nama kost, baris lokasi berikon pin dengan teks lokasi yang sudah tampil sekarang (`KOST_CITY`, `web/lib/server/site.ts`; tanpa alamat atau nama perumahan baru di kode) **[turunan FV3]**, dan tombol ikon chatbot bulat 44 px (`BotIcon`, revisi 15 Desember 2026).
- **4.2** WHERE lebar layar `>= 1024 px`, THE kepala SHALL menjadi navigasi Figma: logo dan nama, tautan jangkar "Beranda", "Kamar" (`#kamar`), "Lokasi" (`#lokasi`), dan "Biaya & aturan" (`/biaya-dan-aturan`), tombol Garis "Tanya chatbot" (`BotIcon`, revisi 15 Desember 2026), dan tombol Garis "Tanya pengelola" (`MessageIcon`, `wa.me` dengan templat umum) **[turunan FV1]**.
- **4.3** THE tombol chatbot di kepala SHALL hanya dirender bila `ML_BASE_URL` terisi dan JavaScript aktif (perilaku `open-chat-button.tsx` sekarang), dan kliknya memakai antrean `public-redesign` R13.1.
- **4.4** IF nomor WhatsApp tidak dikonfigurasi, THEN THE tombol "Tanya pengelola" SHALL tidak dirender dan keterangan `WHATSAPP_MISSING_NOTE` dipakai seperti sekarang.
- **4.5** THE tautan "Lewati ke isi utama" SHALL tetap menjadi elemen fokus pertama di setiap halaman publik.

## Requirement 5 — Banner Beranda

**User story:** Sebagai calon penghuni yang membuka katalog di HP, saya ingin layar pertama langsung memberi tahu kost apa ini dan berapa kamar yang bisa saya sewa.

Acceptance criteria:

- **5.1** WHEN `/` dibuka, THE banner biru SHALL memuat pil kuning "N kamar tersedia" (desktop: "N kamar tersedia sekarang"), H1, dan satu paragraf, dengan nilai akhirnya di HTML pertama tanpa ruang cadangan dan tanpa JavaScript (`export const instant = false` tetap; `public-refresh` R1.1a, R1.9, R1.12).
- **5.2** THE pil "N kamar tersedia" SHALL hanya tampil bila N > 0, dan N SHALL hanya menghitung kamar berstatus tersedia (`shownStatus`). Kamar belum terkonfirmasi tidak pernah dihitung sebagai tersedia.
- **5.3** THE H1 SHALL tetap mengikuti profil kost (`public-refresh` R1.2, R1.3): "Kost putra …", "Kost putri …", atau "Kost dekat kampus UPN Surabaya" untuk campur, profil kosong, gagal dibaca, atau `gender` tidak sah.
- **5.4** WHERE lebar layar `>= 1024 px`, THE banner SHALL juga memuat bidang ilustrasi dekoratif (`aria-hidden`), kartu "Mulai dari" (R6), dan kartu "Listrik termasuk" yang hanya tampil bila `electricityIncluded = termasuk`.
- **5.5** IF data kamar gagal dibaca, THEN THE banner SHALL tetap tampil dengan H1, paragraf, dan butir dari profil, tanpa pil jumlah kamar dan tanpa "Mulai dari".
- **5.6** IF profil kost gagal dibaca, THEN THE banner SHALL memakai H1 umum dan tanpa kartu "Listrik termasuk".

## Requirement 6 — "Mulai dari Rp…/bln" (fitur baru)

**User story:** Sebagai calon penghuni, saya ingin langsung tahu kisaran harga terendah, supaya saya tahu kost ini masuk anggaran atau tidak sebelum melihat kamar satu per satu.

Acceptance criteria:

- **6.1** THE harga "Mulai dari" SHALL dihitung di server oleh fungsi murni dari `monthlyPrice` daftar kamar publik yang sudah dibaca `/` (`readCatalogRooms`), tanpa field baru, tanpa bacaan Firestore tambahan, dan tanpa angka cadangan atau contoh di kode (K3; `CLAUDE.md` bagian 8).
- **6.2** THE basis hitung SHALL mengikuti jawaban Q1. Usulan bawaan: hanya kamar berstatus tersedia yang punya `monthlyPrice` lebih dari 0 dan bukan data simulasi.
- **6.3** WHERE lebar layar `< 768 px`, THE harga SHALL tampil di bilah bawah menempel Beranda dengan label "Mulai dari", harga, dan "/bln" tanpa terpotong pada lebar 360 px (Figma `24:359` memotong "/bln").
- **6.4** WHERE lebar layar `>= 1024 px`, THE harga SHALL tampil di kartu "Mulai" di banner.
- **6.5** IF daftar kamar gagal dibaca (`rooms === null`), tidak ada kamar yang memenuhi basis hitung, atau tidak ada harga yang sah, THEN THE blok harga SHALL tidak dirender, sedangkan tombol "Tanya pengelola" di bilah bawah tetap tampil (Q1).
- **6.6** THE format harga SHALL sama dengan format harga kartu sekarang (`room-format.ts`).

## Requirement 7 — Kartu "Cari kamar"

**User story:** Sebagai calon penghuni, saya ingin menyaring kamar berdasarkan AC, rumah, kamar mandi, dan ketersediaan, tanpa harus memuat ulang aplikasi atau punya JavaScript.

Acceptance criteria:

- **7.1** THE kartu "Cari kamar" SHALL bergaya Figma (`24:33`, `25:346`) tetapi hanya memakai parameter GET yang ada: `ac`, `rumah`, `kmd`, `tersedia` (`web/lib/room-filter.ts`). Pemilih "Tipe kamar" tidak dibuat (K4).
- **7.2** THE pilihan kamar mandi dalam (`kmd`) SHALL tetap ada walaupun tidak ada di Figma (K4).
- **7.3** WHEN JavaScript mati, THE form SHALL tetap bekerja lewat navigasi GET (`room-filter.spec.ts` tanpa JS tetap lulus).
- **7.4** THE pemilih SHALL berupa `<select>` atau radio dan kotak centang bergaya baris Figma dengan label yang terlihat, garis `kontrol`, dan target minimal 44 px **[turunan FV4]**. Nilai kosong atau tidak dikenal tetap diabaikan (`parseRoomFilter`).
- **7.5** THE saringan aktif SHALL tetap tampil sebagai tautan GET untuk menghapus satu saringan (`activeRoomFilterChips`, testid `filter-chip-*`), bergaya `v4/Chip` Aktif dengan tinggi minimal 44 px.
- **7.6** THE baris chip Semua/Tersedia/AC/Non-AC Figma SHALL tidak dibuat (K4).
- **7.7** THE flag saringan SHALL tetap dikirim `VisitTracker` ke `POST /api/visits`, sehingga indikator "pemakaian saringan" di panel tetap terisi.
- **7.8** WHERE lebar layar `< 768 px`, THE kartu SHALL tetap bisa dilipat seperti sekarang (`<details>` dengan `summary` `mobile-filter-toggle`) atau terbuka penuh seperti Figma, sesuai `design.md` bagian 6 **[turunan FV4]**; perilaku tanpa JS sama.

## Requirement 8 — Daftar kartu kamar

**User story:** Sebagai calon penghuni, saya ingin melihat kamar yang bisa disewa dengan foto besar, harga, dan fasilitas utamanya.

Acceptance criteria:

- **8.1** THE daftar kamar SHALL memakai kartu Figma (`24:94` HP, `25:403` desktop): foto pertama, pil status di atas foto, pelat kode, judul, baris tipe/AC/rumah, chip ukuran/AC/fasilitas, harga per bulan, dan tombol Lembut "Lihat kamar" ke `/kamar/{code}` (Q5).
- **8.2** THE isi daftar SHALL mengikuti jawaban Q4. Usulan bawaan: tanpa saringan, daftar hanya memuat kamar berstatus tersedia, dengan judul "Kamar tersedia" dan tautan "Lihat semua N kamar" ke grid status; dengan saringan aktif, daftar memuat semua kamar yang cocok (`filterPublicRooms`) dengan urutan `sortCatalogRooms`.
- **8.3** THE jalur rumah dan baris kamar `public-redesign` (K2, K4, R4–R5 lama) SHALL diganti daftar kartu ini bila Q4 disetujui.
- **8.4** IF fasilitas kamar kosong, THEN THE baris chip fasilitas SHALL tidak dirender (perilaku `cardFacilityText` sekarang). Chip ukuran hanya tampil bila panjang dan lebar tercatat. Perbedaan dengan Figma dicatat di `design.md` bagian 6.
- **8.5** THE kamar belum terkonfirmasi SHALL tidak pernah tampil dengan pil, warna, ikon, atau label "Tersedia", dan tidak diberi tanggal tersedia (`cardStatusDate`).
- **8.6** THE foto kartu pertama SHALL tetap dimuat dengan prioritas (`fetchPriority`), dan foto lain malas (`loading="lazy"`), dengan ruang foto tetap (tanpa CLS).
- **8.7** IF foto kamar tidak ada atau gagal dimuat, THEN THE kartu SHALL menampilkan bidang foto pengganti berwarna `photo` dengan teks `photo-ink` (6,85:1).
- **8.8** IF tidak ada kamar yang cocok dengan saringan, THEN THE daftar SHALL menampilkan keadaan kosong yang ada sekarang dengan tautan reset `/`.
- **8.9** WHERE lebar layar `>= 1024 px` dan daftar tanpa saringan memuat kurang dari dua kamar tersedia, THE kartu "Info kosong" Figma (`25:462`) SHALL tampil di samping kartu dengan hitungan kamar lain yang terisi dari data dan tombol Garis "Tanya pengelola" (templat umum) (Q13). *(Perbaikan 15 Desember 2026: mulai `1024 px`, saat kartu "Info kosong" tampil — baik `1` maupun `0` kamar tersedia — kolom kiri yang berisi daftar kamar atau kartu 0-tersedia diikuti grid "Status N kamar" dan kolom kanan yang berisi "Info kosong" bila ada diikuti "Kenapa di sini" SHALL mengalir masing-masing dengan jarak vertikal antarkartu `24 px` tanpa terikat tinggi baris kolom sebelahnya; bagian lebar penuh di bawahnya tetap mulai `64 px` setelah kedua kolom selesai, sementara urutan DOM dan tampilan `< 1024 px` tidak berubah.)*
- **8.10** THE bagian "Tipe kamar" (HP) dan "Pilih tipe kamar" (desktop) SHALL tidak dibuat (K4).

## Requirement 9 — Grid "Status N kamar"

**User story:** Sebagai calon penghuni, saya ingin melihat semua kamar sekaligus dan status masing-masing per rumah.

Acceptance criteria:

- **9.1** THE grid SHALL memuat semua kamar publik, dikelompokkan "Rumah depan", "Rumah belakang", lalu "Letak belum dicatat" bila ada (`public-redesign` R4.8, `groupRoomsByHouse`), dengan judul "Status N kamar" dan id jangkar `status-kamar` **[turunan FV5]**.
- **9.2** THE setiap petak SHALL berupa tautan ke `/kamar/{code}` dengan target minimal 44 × 44 px (Figma HP 50 × 40).
- **9.3** THE status setiap petak SHALL dibedakan lewat ikon (centang, gembok, info) dan teks untuk pembaca layar, bukan hanya warna. Petak belum terkonfirmasi bergaris putus `belum-garis` dan tidak pernah memakai warna tersedia.
- **9.4** THE legenda SHALL memakai tiga pil status dengan label penuh "Tersedia", "Terisi", dan "Belum terkonfirmasi" (Figma menyingkat "Belum"), dan boleh membungkus ke baris kedua di 360 px.
- **9.5** THE grid SHALL tidak tersaring oleh parameter saringan, supaya selalu menunjukkan semua kamar **[turunan FV5]**.
- **9.6** IF daftar kamar gagal dibaca, THEN THE grid SHALL tidak dirender, dan keadaan gagal katalog yang ada sekarang tampil.

## Requirement 10 — Fakta dari data: "Kenapa di sini", keunggulan, "Yang perlu diketahui"

**User story:** Sebagai calon penghuni, saya ingin tahu aturan dan biaya penting sebelum datang, dan saya ingin informasi itu benar.

Acceptance criteria:

- **10.1** THE kartu "Kenapa di sini" (HP, `24:250`), kolom keunggulan (desktop, `25:610`), dan "Yang perlu diketahui" (halaman kamar, `25:209`) SHALL hanya diisi dari isian profil kost yang sudah publik (`electricityIncluded`) dan entri FAQ berstatus terverifikasi dan aktif (`listPublicFaqEntries`). Tidak ada fakta yang ditulis tetap di kode.
- **10.2** THE setiap butir SHALL dipetakan ke satu topik FAQ dengan ikon tetap (pemetaan di `design.md` bagian 7). Judul dan isi butir berasal dari entri FAQ (Q3).
- **10.3** IF entri terverifikasi untuk sebuah topik tidak ada, THEN THE butir itu SHALL tidak dirender. IF semua butir tidak ada, THEN THE bagian itu SHALL tidak dirender sama sekali.
- **10.4** THE butir masuk tengah bulan (topik `pembayaran`) dan sekamar berdua (topik `sekamar_berdua`) SHALL hanya tampil bila entri terverifikasinya ada, karena aturan itu belum dikonfirmasi pengelola.
- **10.5** THE butir listrik SHALL memakai `electricityIncluded = termasuk` untuk judul yang sudah ada sekarang ("Listrik termasuk harga kamar") dan isi entri FAQ topik `listrik` bila ada. Keterangan biaya alat listrik berdaya tinggi tidak ditulis di kode (`docs/keputusan.md`, `public-refresh` R1).
- **10.6** THE "Yang perlu diketahui" SHALL diakhiri tautan "Lihat semua biaya & aturan" ke `/biaya-dan-aturan` bila ada entri FAQ publik.
- **10.7** IF FAQ gagal dibaca, THEN THE bagian itu SHALL tidak dirender, dan halaman lainnya tetap tampil (tanpa error halaman).
- **10.8** IF sebuah fakta memerlukan field profil atau pemetaan baru (misalnya fasilitas bersama, CCTV, atau pagar), THEN THE butir itu SHALL tidak dibuat sampai pemilik repo memutuskan (Q3).

## Requirement 11 — Tanya-jawab di Beranda

**User story:** Sebagai calon penghuni, saya ingin melihat beberapa pertanyaan umum langsung di Beranda.

Acceptance criteria:

- **11.1** WHERE Q6 disetujui, THE Beranda SHALL memuat bagian "Biaya & aturan" berisi akordeon `<details>`/`<summary>` dari entri FAQ terverifikasi (HP 3 entri, desktop 5 entri, urutan sama dengan `/biaya-dan-aturan`) **[turunan FV6]**, dan tautan "Lihat semua" ke `/biaya-dan-aturan`. *(Revisi 15 Desember 2026: seluruh `<details>` di bagian ini SHALL memakai atribut HTML `name` yang sama (`name="home-faq"`) tanpa JavaScript tambahan maupun state React, sehingga paling banyak satu pertanyaan terbuka pada satu waktu, membuka pertanyaan lain menutup yang sebelumnya, dan pertanyaan terbuka tetap dapat ditutup.)*
- **11.2** THE seluruh baris `<summary>` SHALL bisa diklik dengan tinggi minimal 44 px; ikon plus/chevron 28 px di Figma hanya hiasan.
- **11.3** WHEN JavaScript mati, THE akordeon SHALL tetap bisa dibuka dan perilaku satu terbuka sekaligus (`name="home-faq"`) tetap bekerja (elemen HTML bawaan).
- **11.4** IF FAQ gagal dibaca atau tidak ada entri terverifikasi, THEN THE bagian itu SHALL tidak dirender.

## Requirement 12 — Ajakan survei

**User story:** Sebagai calon penghuni, saya ingin tahu cara melihat kamar langsung, tetapi hanya dengan informasi yang sudah dipastikan pengelola.

Acceptance criteria:

- **12.1** THE bagian ajakan survei SHALL hanya dirender bila ada entri FAQ terverifikasi bertopik `survei` (K4).
- **12.2** THE teks jadwal survei SHALL berasal dari `answer` entri itu, tidak ditulis di kode.
- **12.3** THE tombol bagian itu SHALL berupa tautan "Tanya pengelola" dengan templat umum yang sudah ada (`whatsappGeneralUrl`). Tidak ada templat WhatsApp baru (K4).
- **12.4** IF nomor WhatsApp tidak dikonfigurasi, THEN THE tombol SHALL tidak dirender dan bagian itu hanya memuat teks.

## Requirement 13 — Lokasi, "Paling banyak ditanyakan", dan kaki

**User story:** Sebagai calon penghuni, saya ingin tahu letak kost dan kamar yang paling sering ditanyakan orang lain.

Acceptance criteria:

- **13.1** THE bagian lokasi SHALL memakai pratinjau peta yang ada (`site-location.tsx`, `map-preview`), alamat dari `KOST_ADDRESS`, dan tombol Garis "Buka di Google Maps" (`KOST_MAPS_URL`).
- **13.2** IF pratinjau peta gagal dimuat atau tidak dikonfigurasi, THEN THE alamat teks SHALL tetap tampil (`CLAUDE.md` bagian 7).
- **13.3** THE bagian "Paling banyak ditanyakan" (fitur wajib) SHALL tetap ada di Beranda dengan gaya v4, beserta keterangan sumber dan periode, keadaan belum ada klik, dan status memuat 128 px (`min-h-32`) yang sedikit di bawah tinggi kartu tanpa klik, sehingga tidak ada geseran saat isi tiba (aturan `popular-rooms`, keputusan pemilik 8 Desember 2026). Keputusan pemilik 11 Desember 2026 menggantikan 176 px. Tinggi kartu tanpa klik hasil ukur build produksi lokal (`log-1925`): 360 px 196 px, 768 px 143,5 px, 1024 px 151,5 px, 1280 px 151,5 px; dijaga `most-asked.spec.ts` "the loading views keep room".
- **13.4** THE pemisah `" · "` di `web/components/catalog/most-asked-rooms.tsx:122` SHALL diganti pemisah koma seperti kartu lain.
- **13.5** THE kaki SHALL berlatar navy dengan logo, nama, alamat dari konfigurasi, dan keterangan footer yang dikunci. WHERE lebar layar `>= 1024 px`, THE kaki SHALL juga memuat kolom tautan "Jelajahi" (Semua kamar, Status kamar, Lokasi) dan "Bantuan" (Biaya & aturan, Tanya chatbot bila ML dan JS aktif, Tanya pengelola) berwarna biru-muda bergaris bawah.

## Requirement 14 — Halaman kamar (HP)

**User story:** Sebagai calon penghuni yang membuka tautan kamar dari WhatsApp, saya ingin langsung melihat foto, harga, fasilitas, dan tombol untuk bertanya tentang kamar itu.

Acceptance criteria:

- **14.1** WHERE lebar layar `< 1024 px`, THE halaman kamar SHALL dimulai dengan galeri foto selebar layar (Figma `25:126`), dengan tombol bulat "Kembali" (tautan ke `/`, label teks untuk pembaca layar), tombol bulat "Bagikan" (tautan jangkar ke bagian bagikan dan QR yang sudah ada), dan penghitung foto "n / N" (Q7).
- **14.2** THE lembar isi SHALL memuat pil status, pil tipe dan AC, H1, baris letak, tanggal diperbarui (`statusUpdatedAt`), empat petak spesifikasi (ukuran, pendingin, kamar mandi, letak), fasilitas kamar, "Yang perlu diketahui" (R10), lokasi, kamar mirip yang ada (`SimilarRoomsSection`), dan bagian bagikan/QR.
- **14.3** IF ukuran kamar tidak tercatat, THEN THE petak ukuran SHALL tidak dirender (`CLAUDE.md` bagian 7). IF kamar mandi tidak tercatat, THEN THE petak kamar mandi SHALL menampilkan "Belum dicatat" (`bathroomTileLabel`, sama dengan Figma). IF fasilitas kosong, THEN THE bagian fasilitas SHALL menampilkan "Fasilitas belum dicatat." seperti sekarang.
- **14.4** THE bilah bawah menempel SHALL memuat harga dan "per bulan", tombol Lembut chatbot 48 px "Tanya chatbot soal kamar ini" (hanya bila `ML_BASE_URL` terisi dan JavaScript aktif; klik memakai antrean R13.1), dan tombol Biru WhatsApp kamar.
- **14.5** THE tombol WhatsApp kamar SHALL tetap membuka pesan templat berisi kode, tipe, dan tautan publik kamar di baris terakhir (`roomMessage`), tetap mencatat klik lewat `sendBeacon` tanpa menghalangi tautan, dan tetap tepat satu tautan `wa.me` kamar di `<main>`.
- **14.6** THE peluncur chat mengambang SHALL tidak dirender di halaman kamar pada semua lebar; widget dibuka dari tombol "Tanya chatbot" di kepala (`>= 1024 px`), tombol Garis "Tanya chatbot soal kamar ini" di kartu kamar (`>= 1024 px`), dan tombol Lembut di bilah (`< 1024 px`) (Q12, diperluas keputusan pemilik 11 Desember 2026; semula hanya `< 1024 px`). *(Revisi 15 Desember 2026: pada lebar desktop `>= 1024 px`, kartu kamar SHALL tidak menempel/sticky, melainkan ikut tergulir biasa bersama galeri sehingga tidak pernah menutupi kartu lain di bawahnya.)*
- **14.7** THE metadata halaman (`generateMetadata`, judul, deskripsi, gambar pratinjau) dan JSON-LD kamar SHALL tidak berubah.
- **14.8** IF kode kamar tidak ditemukan atau kamar tidak publik, THEN THE halaman SHALL menampilkan tampilan tidak ditemukan bergaya v4 (`room-not-found`). IF Firestore gagal dibaca, THEN THE halaman SHALL menampilkan tampilan gagal bergaya v4 (`room-failed`) dengan `noindex` seperti sekarang.
- **14.9** THE galeri SHALL memuat foto pertama dengan prioritas, dan geser foto SHALL patuh `prefers-reduced-motion` seperti sekarang. Tidak ada geser otomatis.
- **14.10** THE catatan Figma "hanya kamar X yang tersedia untuk tipe ini" SHALL tidak dibuat (logika baru); kamar mirip yang ada tetap dipakai (Q13).

## Requirement 15 — Widget chat

**User story:** Sebagai calon penghuni, saya ingin bertanya ke chatbot dengan tampilan yang jelas, tahu kapan jawabannya perlu dipastikan ke pengelola, dan bisa langsung beralih ke WhatsApp.

Acceptance criteria:

- **15.1** THE widget SHALL mengikuti frame `45:57`, `45:102`, `46:57`, `46:144`, `46:211`, dan `46:554` untuk kepala biru, gelembung pengunjung biru, gelembung bot putih, pil saran, lencana jawaban, tombol WhatsApp di jawaban, status memuat, kaki privasi, panel desktop 380 × 600, layar penuh HP, dan peluncur.
- **15.2** THE perilaku yang ada SHALL tetap: pil saran (paling banyak 4, hanya di bawah jawaban terakhir), lencana per `replyType` (`chatReplyBadge`), tautan "chat pengelola" di kepala, catatan privasi dan "Info", tombol WhatsApp `option`/`prominent` (`chatWhatsappStyle`), status memuat (`role="status"`), pesan error dan batas (`role="alert"`), antrean klik R13.1, pemanasan sekali per 30 detik, `aria-live` jawaban, `overscroll-contain`, jebakan fokus, dan Escape.
- **15.3** THE `POST /api/chat`, `kost-ml`, batas chat, isi jawaban, dan `docs/api-contract.md` SHALL tidak berubah.
- **15.4** THE gelembung sapaan dan semua gelembung SHALL membungkus teks pada lebar 360 px (Figma `45:57` memotong sapaan).
- **15.5** THE tombol tutup di kepala SHALL minimal 44 × 44 px (Figma 36 px).
- **15.6** THE kartu "Kamar terkait" SHALL mengikuti jawaban Q2. Usulan bawaan: tautan per kode kamar ke `/kamar/{code}` bergaya kartu Figma (`45:133`) dengan ikon foto, kode, dan panah, tanpa foto, tipe, ukuran, atau harga, karena klien hanya menerima `room_codes`.
- **15.7** THE avatar bot 28 px SHALL tampil di setiap pesan bot (hiasan, `aria-hidden`, memakai `BotIcon` sejak revisi 15 Desember 2026) (Q8).
- **15.8** THE pemisah tanggal "Hari ini" SHALL tidak dibuat, karena pesan tidak menyimpan waktu (Q8).
- **15.9** THE tombol kirim SHALL tetap bisa ditekan saat kolom kosong, supaya pesan `CHAT_EMPTY_MESSAGE_ERROR` tetap muncul, dan hanya nonaktif selama mengirim. Gayanya Lembut saat kolom kosong dan Biru saat berisi (Q9).
- **15.10** WHEN respons `/api/chat` berstatus 429 dengan `error.code` `RATE_LIMITED` atau `CHAT_DAILY_LIMIT_REACHED`, THE widget SHALL menampilkan pemberitahuan batas bergaya Figma `46:187` (ikon jam, judul, isi `error.message` dari server, tombol Garis WhatsApp umum). Error lain tetap tampil dengan kotak error yang ada, tanpa judul batas (Q10).
- **15.11** THE kolom tulis SHALL tidak dinonaktifkan setelah batas tercapai, karena perilaku itu baru (Q10).
- **15.12** WHILE jawaban dimuat, THE status memuat SHALL menampilkan tiga titik beranimasi dan teks `CHAT_LOADING_MESSAGE`. WHERE `prefers-reduced-motion: reduce`, THE titik SHALL diam (Q11).
- **15.13** THE peluncur SHALL berupa tombol Garis (HP bulat 56 px, desktop pil dengan teks "Tanya chatbot"), naik di atas bilah bawah menempel pada `< 1024 px` sehingga tidak menutupi tombolnya, dan menjadi tombol tutup navy saat panel terbuka (Q12). Peluncur hanya dirender di `/` dan `/biaya-dan-aturan`; di halaman kamar tidak sama sekali (R14.6). *(Revisi 15 Desember 2026: peluncur tertutup, kepala panel chat, avatar bot, dan tombol `"Tanya chatbot"` berikon SHALL memakai `BotIcon` (`data-icon="bot"`), sedangkan seluruh `"Tanya pengelola"` dan tautan WhatsApp tetap `MessageIcon`.)*
- **15.14** IF `ML_BASE_URL` kosong, THEN THE widget, peluncur, dan semua tombol "Tanya chatbot" SHALL tidak dirender.
- **15.15** IF `kost-ml` mati, timeout, atau jaringan putus, THEN THE widget SHALL menampilkan jawaban cadangan atau error yang ada sekarang dengan tombol WhatsApp umum, dan katalog tetap berfungsi.

## Requirement 16 — Aksesibilitas dan kinerja yang dipertahankan

**User story:** Sebagai calon penghuni di HP murah dengan sinyal lemah, saya ingin halaman tetap cepat dan bisa dipakai dengan keyboard atau pembaca layar.

Acceptance criteria:

- **16.1** THE setiap halaman publik SHALL dirender di server, dengan satu H1, `<main id>` sebagai tujuan "Lewati ke isi utama", dan status memuat, berhasil, dan gagal di setiap layar.
- **16.2** THE `scroll-padding` SHALL disesuaikan dengan tinggi kepala dan bilah bawah baru (Beranda HP dan halaman kamar), sehingga fokus keyboard tidak pernah tertutup kepala atau bilah.
- **16.3** THE status memuat SHALL menyediakan ruang cadangan setinggi isi akhirnya (CLS), seperti `CatalogLoading` dan `MostAskedLoading` sekarang.
- **16.4** WHERE `prefers-reduced-motion: reduce`, THE halaman publik SHALL tidak menjalankan gerak apa pun.
- **16.5** THE setiap layar SHALL diuji pada lebar 360, 768, 1024, 1280, dan 1920 px tanpa gulir mendatar.
- **16.6** WHEN `kost-ml` atau Gemini mati, THE katalog, halaman kamar, dan `/biaya-dan-aturan` SHALL tetap berfungsi.
- **16.7** THE Lighthouse lokal SHALL diukur ulang untuk `/`, `/kamar/CONTOH-01`, dan `/biaya-dan-aturan` di HP dan desktop, dan hasilnya dicatat apa adanya di `docs/testing/lighthouse.md`. IF skor turun di bawah angka terakhir (bagian 10: `/` 100/100/100/100, `/kamar/CONTOH-01` HP 99/100/100/92), THEN THE penyebabnya SHALL dilaporkan ke pemilik repo sebelum spec ditutup.

## Requirement 17 — Layar yang belum punya frame Figma

**User story:** Sebagai pemilik repo, saya ingin layar yang belum didesain tidak dikerjakan dengan tebakan sebelum saya menyetujui frame-nya.

Acceptance criteria:

- **17.1** THE layar tanpa frame SHALL ditandai **[asumsi, menunggu frame Figma]** dengan turunan dari pola Figma di `design.md` bagian 9. Lebar 768, 1024, dan 1920 Beranda dan halaman kamar (`72:73`, `72:533`, `72:929`, `73:620`, `72:1489`, `72:1331`, `74:730`) disetujui pemilik repo pada 11 Desember 2026; `/biaya-dan-aturan` dan panel chat di lebar itu tetap **[asumsi]** turunan frame HP dan desktop. Halaman kamar desktop (`65:74`), `/biaya-dan-aturan` HP dan desktop (`66:167`, `66:301`), status memuat, gagal, dan tidak ditemukan (`67:238`, `67:306`, `67:339`), serta 0 kamar tersedia di HP (`67:366`) sudah punya frame yang disetujui pemilik repo (11 Desember 2026) dan mengikuti frame itu dengan penyesuaian di `design.md` bagian 9.
- **17.2** THE task implementasi layar itu SHALL berada sesudah task layar yang sudah punya desain dan baru dimulai setelah frame Figma-nya disetujui pemilik repo.
- **17.3** WHILE frame itu belum disetujui, THE layar itu SHALL tetap memakai susunan sekarang dengan token, huruf, dan varian tombol v4, sehingga tidak ada layar publik bergaya campuran Arah 2 dan v4.

## Requirement 18 — Dokumen dan bukti

**User story:** Sebagai pemilik repo, saya ingin arahan tampilan dan bukti uji selalu sama dengan kode.

Acceptance criteria:

- **18.1** THE `docs/tampilan.md` SHALL diperbarui: token, huruf beserta lisensi, aturan tombol dan satu tombol isi per layar, tautan, fokus, kontras, status, dan susunan per halaman v4.
- **18.2** THE `docs/keputusan.md` SHALL mencatat: v4 menggantikan Arah 2 di halaman publik, Poppins menggantikan Atkinson (K5 lama), "Mulai dari" beserta basis hitungnya, dan jawaban Q1–Q13.
- **18.3** THE tangkapan layar responsif SHALL dibuat ulang dengan data CONTOH saja (tanpa alamat, harga, kode, atau nomor asli) di `docs/testing/responsive-public/`.
- **18.4** THE catatan uji `docs/testing/public-figma-v4.md` SHALL memuat per task: berkas yang berubah, test yang diganti dan padanannya, hasil `tsc`, `lint`, `test:all`, `test:e2e` dengan nama log.
- **18.5** THE `docs/STATUS.md` SHALL diperbarui di akhir setiap sesi kerja spec ini.

## Pertanyaan untuk pemilik repo

Setiap pertanyaan diberi usulan bawaan. Bila jawaban berbeda, `requirements.md` dan `design.md` diperbarui dulu, baru `tasks.md` dan kode.

| No | Pertanyaan | Usulan bawaan | Kriteria |
| --- | --- | --- | --- |
| Q1 | "Mulai dari" dihitung dari semua kamar publik atau hanya kamar tersedia? Kamar data simulasi ikut atau tidak? Apa yang tampil bila tidak ada kamar yang memenuhi? | Hanya kamar tersedia dengan harga sah, tanpa kamar simulasi. Bila tidak ada, blok harga tidak tampil; tombol di bilah tetap ada. | R6.2, R6.5 |
| Q2 | Kartu "Kamar terkait" di chat (foto, tipe, ukuran, harga) dibuat penuh atau tidak? | **A (bawaan):** kartu tautan per kode tanpa data tambahan. **B:** server meneruskan ringkasan kamar publik ke widget sebagai props; tanpa perubahan kontrak, tetapi menambah muatan JavaScript di setiap halaman publik dan butuh daftar kamar di `/kamar/{code}` dan `/biaya-dan-aturan` (bacaan tambahan). **C:** `kost-web` memperkaya respons `/api/chat` dengan ringkasan kamar dari `room_codes`; butuh perubahan `docs/api-contract.md` 2.2 lebih dulu, `kost-ml` tetap, dan butuh aturan baru untuk foto (`photo_id`). Dampak B dan C dirinci di `design.md` bagian 8. | R15.6 |
| Q3 | Judul kartu fakta diambil dari mana? Figma memakai judul pendek ("Tanpa jam malam"), sedangkan entri FAQ hanya punya `question` dan `answer`. | Judul dari `question`, isi dari `answer`. Judul pendek butuh field baru di FAQ, dan fasilitas bersama (CCTV, pagar) butuh keputusan memperluas "Dua isian profil kost tampil di katalog". | R10.2, R10.8 |
| Q4 | Isi daftar kartu di Beranda. | Tanpa saringan: hanya kamar tersedia, tautan "Lihat semua N kamar" ke grid status. Dengan saringan: semua kamar yang cocok. Jalur rumah (K2, K4 `public-redesign`) diganti. | R8.2, R8.3 |
| Q5 | Tombol "Tanya" di kartu kamar (Figma) membuka apa? | Tombol Lembut "Lihat kamar" ke halaman kamar. Tombol WhatsApp kamar tidak ditambah ke kartu, karena itu titik masuk WA kamar baru yang mengubah arti pencatatan klik. | R8.1 |
| Q6 | Akordeon tanya-jawab di Beranda dibuat? | Ya, dari entri terverifikasi yang ada. `/` membaca daftar entri dalam `Promise.all` yang sama (bukan hanya jumlahnya). | R11 |
| Q7 | Halaman kamar: galeri lebih dulu (Figma) menggantikan papan lebih dulu (`public-redesign` R7.1, PD7)? | Ya, ikut Figma. | R14.1 |
| Q8 | Pemisah "Hari ini" dan avatar bot per pesan. | Avatar dibuat (hiasan). "Hari ini" tidak dibuat karena pesan tidak menyimpan waktu. | R15.7, R15.8 |
| Q9 | Tombol kirim nonaktif saat kolom kosong (Figma)? | Tidak dinonaktifkan; gaya Lembut saat kosong dan Biru saat berisi, supaya pesan validasi tetap muncul dan satu tombol isi per layar terjaga. | R15.9 |
| Q10 | Pemberitahuan batas dengan judul dan ikon, dan kolom tulis nonaktif setelah batas (Figma)? | Judul dan ikon dibuat dengan membaca `error.code` yang sudah ada di kontrak. Kolom tulis tidak dinonaktifkan. | R15.10, R15.11 |
| Q11 | Gerak satu-satunya: garis jalur atau titik memuat chat? | Garis jalur dihapus bersama jalur rumah; titik memuat chat menjadi satu-satunya gerak dan diam saat reduced-motion. | R2.6, R15.12 |
| Q12 | Peluncur chat: tetap mengambang atau dipindah ke kepala dan bilah? | Tetap mengambang di `/` dan `/biaya-dan-aturan` sebagai tombol Garis. Di halaman kamar `< 1024 px` diganti tombol di bilah, sesuai Figma. Keputusan pemilik 11 Desember 2026: di halaman kamar peluncur tidak dirender pada semua lebar; di desktop chatbot dibuka dari kepala dan kartu kamar. | R14.6, R15.13 |
| Q13 | Kartu "Info kosong" desktop dan catatan "hanya X yang tersedia untuk tipe ini". | "Info kosong" dibuat dari hitungan yang ada. Catatan per tipe tidak dibuat (logika baru); kamar mirip yang ada tetap. | R8.9, R14.10 |
