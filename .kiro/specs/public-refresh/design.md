# Design — public-refresh

> **Status:** disetujui pemilik repo, 9 Desember 2026, dengan catatan Q1–Q3 dan dua koreksi (`requirements.md`, "Pertanyaan untuk pemilik repo"). Revisi ini sudah memuatnya: Nila untuk halaman publik, satu huruf (Plus Jakarta Sans), satu tautan di butir listrik, H1 mengikuti jenis kost, dan token timpaan sebagai tabel tersendiri yang diuji.
>
> **Sumber:** `requirements.md` spec ini; prompt pemilik repo 9 Desember 2026; `docs/tampilan.md`; `docs/testing/lighthouse.md`; bacaan arahan skill ScrollCraft (`hero-depth.md`, `taste.md`) dan frontend-design.
>
> **Penanda:** **[turunan PUn]** = rincian turunan, berstatus asumsi sampai disetujui. **[belum terverifikasi]** = bergantung pada perilaku pustaka atau browser yang belum dibuktikan di repo ini.

## 1. Ringkasan

Perombakan ini hanya mengubah cara halaman publik terlihat. Empat prinsip pemilik repo diterjemahkan ke CSS, SVG, dan JSX di komponen yang sudah ada:

1. **Mirror test:** layar pertama `/` menjawab untuk siapa (H1 "Kost putra/putri dekat kampus UPN Surabaya" dari profil), apa yang didapat (fakta dari data katalog dan profil), dan satu tombol utama.
2. **60-30-10:** latar Kapur 60%, struktur putih dan Tinta 30%, aksen Nila 10% hanya untuk tombol utama, tautan, dan penanda fokus. Satu tombol beraksen per layar.
3. **Depan-tengah-belakang:** belakang = bidang Langit dengan SVG dua rumah; tengah = judul dan isi; depan = tombol utama berbayang halus. Pelat kode kamar menembus tepi foto kartu.
4. **Gerak bertugas:** hanya SVG lapisan belakang pembuka `/` yang bergeser saat digulir, lewat CSS `animation-timeline`; diam saat gerak dikurangi atau tidak didukung.

Halaman pengelola tidak berubah: tiga token (`page`, `accent`, `accent-hover`) ditimpa hanya di layout grup `web/app/(public)/layout.tsx`, bukan dengan mengubah nilai token bersama.

## 2. Palet

### 2.1 Lima warna bernama (halaman publik)

Kontras dihitung dengan rumus WCAG 2.x (luminans relatif sRGB), dibulatkan dua desimal. Ini hitungan, bukan hasil test; `design-tokens.test.ts` akan membuktikannya di task 1.

| Nama | Token | Hex | Peran (porsi) |
| --- | --- | --- | --- |
| Kapur | `page` (timpaan publik) | #F2F3EF | Latar halaman publik (60%). Menggantikan #F6F4EF yang termasuk "jebakan krem" kedua skill. |
| Putih | `surface` (tetap) | #FFFFFF | Kartu, panel, kolom isian (bagian dari 30%). |
| Tinta | `ink` (tetap) | #1E2A2B | Teks utama, logo, launcher chat, pilihan saringan, tombol "Terapkan", gelembung pengguna (bagian dari 30%). |
| Langit | `backdrop` (token baru) | #E3E8EF | Bidang lapisan belakang pembuka `/` (bagian dari 30%). |
| Nila | `accent` (timpaan publik) | #1F3A7A | Aksen (10%): latar tombol utama, teks tautan, penanda fokus. Hover: Nila tua, `accent-hover` (timpaan publik) #172C5E. |

Token lain (`ink-2`, `ink-3`, `card-line`, `control-line`, status, simulasi, error, foto pengganti) tetap, nilainya tidak berubah. `backdrop` tidak diberi nama `sky`, supaya tidak tertukar dengan palet bawaan Tailwind `sky-*`.

### 2.2 Pasangan warna halaman publik

Nama `page`, `accent`, dan `accent-hover` di tabel ini berarti nilai timpaan publik. Tabel ini menjadi tabel tersendiri "Pasangan warna halaman publik" di `docs/tampilan.md` (R2.7).

| Depan | Latar | Jenis | Minimum | Kontras hitungan |
| --- | --- | --- | --- | --- |
| `ink` | `page` | teks | 4.5 | 13,26 |
| `ink-2` | `page` | teks | 4.5 | 7,00 |
| `ink-3` | `page` | teks | 4.5 | 5,39 |
| `ink` | `backdrop` | teks | 4.5 | 12,00 |
| `ink-2` | `backdrop` | teks | 4.5 | 6,34 |
| `ink-3` | `backdrop` | teks | 4.5 | 4,88 |
| `accent` | `page` | teks | 4.5 | 9,69 |
| `accent` | `surface` | teks | 4.5 | 10,80 |
| `accent` | `backdrop` | teks | 4.5 | 8,77 |
| `accent-hover` | `page` | teks | 4.5 | 12,09 |
| `accent-hover` | `surface` | teks | 4.5 | 13,48 |
| `surface` | `accent` | teks | 4.5 | 10,80 |
| `surface` | `accent-hover` | teks | 4.5 | 13,48 |
| `surface` | `ink` | teks | 4.5 | 14,78 |
| `error-ink` | `page` | teks | 4.5 | 8,04 |
| `control-line` | `page` | batas | 3 | 3,32 |
| `unconfirmed-line` | `page` | batas | 3 | 3,90 |
| `accent` | `page` | batas | 3 | 9,69 |
| `accent` | `surface` | batas | 3 | 10,80 |
| `ink` | `surface` | batas | 3 | 14,78 |

Catatan:

- `control-line` di atas `backdrop` hanya 3,01. **Kolom isian, tombol bergaris, dan pilihan tidak diletakkan di atas Langit** **[turunan PU7]**; di pembuka, tombol sekunder bergaris punya latar `surface` sendiri.
- Status tersedia (`available-ink` #0B5A4F di atas `available-bg` #E3F1EE, 6,98) kini hijau, aksen nila. Kontras rona antara keduanya hanya 1,33, jadi keduanya tidak bersebelahan sebagai warna teks; perbedaannya dibawa rona, bentuk (pil muda terhadap tombol padat), ikon, dan label (R2.4).
- Bayangan lapisan depan: `0 6px 16px rgb(30 42 43 / 0.18)` (warna `ink`), bukan halo berwarna.

### 2.3 Cara token publik diterapkan [turunan PU8]

- `@theme` di `web/app/globals.css` mendapat satu token baru, `backdrop` #E3E8EF, dan tabel "Token warna" di `docs/tampilan.md` bertambah satu baris (test "nothing else is" tetap berlaku). Panel tidak memakainya.
- Nilai timpaan ditulis sekali di modul baru `web/lib/public-theme.ts`:

  ```ts
  export const PUBLIC_THEME_OVERRIDES = {
    page: "#F2F3EF",
    accent: "#1F3A7A",
    "accent-hover": "#172C5E",
  } as const;
  export const publicThemeStyle = /* { "--color-page": "#F2F3EF", ... } sebagai CSSProperties */;
  ```

- `web/app/(public)/layout.tsx` (baru) menimpa ketiga token itu: `<div data-theme="public" style={publicThemeStyle} className="min-h-svh bg-page">{children}</div>`. Utilitas Tailwind 4 (`bg-page`, `bg-accent`, `text-accent`, `hover:bg-accent-hover`) dan penanda fokus `:focus-visible` membaca `var(--color-…)` di elemen masing-masing, jadi semua komponen publik ikut berganti tanpa mengganti nama kelas. Panel berada di luar layout ini, jadi tetap teal.
- `docs/tampilan.md` mendapat dua tabel tersendiri (koreksi 2 pemilik repo):
  - **"Token timpaan halaman publik"** (Token, Nilai di halaman publik, Nilai di panel). `design-tokens.test.ts` membuktikan isi tabel sama persis dengan `PUBLIC_THEME_OVERRIDES` (kunci dan nilai, tidak lebih dan tidak kurang), setiap token yang ditimpa ada di "Token warna", dan `layout.tsx` memakai `publicThemeStyle` (R2.6).
  - **"Pasangan warna halaman publik"** (bagian 2.2). Test menyelesaikan nama token dengan nilai timpaan lebih dulu, lalu "Token warna", kemudian membuktikan minimum dan kolom kontras hitungan (R2.7).
- `body` milik layout akar tetap berlatar `page` lama (#F6F4EF). Pembungkus `min-h-svh` menutupi seluruh layar; hanya area tarik-lebih (overscroll) yang masih memperlihatkan latar lama. Diterima sebagai keterbatasan kecil, supaya nilai Kapur tidak ditulis dua kali.
- `web/app/icon.svg` (ikon situs) tetap teal: berkas bersama halaman publik dan panel, dan bukan tombol.

## 3. Huruf (jawaban Q2: satu keluarga)

| Peran | Huruf | Ukuran dan berat |
| --- | --- | --- |
| H1 pembuka `/` | Plus Jakarta Sans (tetap) | HP 30 px, tablet 40 px, desktop 46 px; berat 800; `letter-spacing: -0.02em`; `text-wrap: balance`; tinggi baris 1,1 |
| H1 halaman kamar dan `/biaya-dan-aturan`, H2 | Plus Jakarta Sans | H1 26–32 px berat 800 dengan tracking `-0.01em`; H2 18–20 px berat 800 (tetap) |
| Harga | Plus Jakarta Sans | kartu 20 px, detail 26 px, berat 800, warna `ink`, `tabular-nums` |
| Isi, label, tombol | Plus Jakarta Sans | isi 15 px, keterangan 12–13 px, tombol 15–16 px berat 700 (tetap) |

- Tidak ada berkas huruf baru dan tidak ada perubahan `web/app/layout.tsx` atau `fonts.spec.ts`.
- Kepribadian tipografi datang dari skala dan tracking judul pembuka, bukan dari keluarga kedua.

## 4. Wireframe

Data contoh memakai `CONTOH-0x`, `Rp[HARGA]`, dan `[ALAMAT KOST]`. `[A]` = tombol berlatar aksen (paling banyak satu per layar). `[G]` = tombol bergaris. `[T]` = tombol Tinta. `~~~` = bidang Langit. `/\` = garis rumah SVG.

### 4.1 Katalog `/` — HP 360 (layar pertama)

```
+----------------------------------+
| [rumah] Kost Umik Susi   [G Chat]|  header menempel, logo kotak Tinta
+----------------------------------+
|~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~|  bidang Langit selebar layar (belakang)
|~ Kost putri dekat kampus        ~|  H1 30 px, 2 baris (tengah); "putri"/"putra"
|~ UPN Surabaya                   ~|  dari profil, tanpa kata itu bila campur/kosong
|~ Cek foto, harga bulanan, dan   ~|  paragraf <= 20 kata
|~ status setiap kamar dulu.      ~|
|~                     /\    /\   ~|  SVG dua rumah di pojok kanan bawah,
|~~~~~~~~~~~~~~~~~~~~~/__\~~/__\~~~|  bergeser pelan saat digulir
|  [A  Lihat kamar tersedia      ] |  tombol utama, bayangan halus (depan)
|  [v 2 kamar tersedia]            |  daftar fakta (tengah); pil tersedia: teks+ikon+hijau
|  * Listrik termasuk harga kamar  |
|    Lihat biaya & aturan kost     |  tautan teks Nila
|  * Ada kamar ber-AC              |
|  * Rumah depan & belakang        |
+----------------------------------+
| Saring v                         |  (layar berikutnya: tanpa aksen)
```

### 4.2 Katalog `/` — kartu kamar (semua ukuran)

```
+------------------------+
| [v Tersedia]           |  foto 190 px HP / 4:3; pil status tetap
|        (foto)          |
| +-----------+          |
+-| CONTOH-01 |----------+  pelat kode: putih, garis card-line, bayangan halus,
  +-----------+          |  setengah di foto, setengah di badan kartu
| Kamar AC · Simulasi    |
| Rp[HARGA] per bulan    |  harga Tinta, 20 px berat 800
| Depan · AC · 12 m²     |
| Kasur, Lemari, ...     |
+------------------------+
```

### 4.3 Katalog `/` — Tablet 768

```
+--------------------------------------------------------------+
| [rumah] Kost Umik Susi        [G Tanya chatbot][G Chat pengelola]|
+--------------------------------------------------------------+
|~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~|
|~ Kost putri dekat kampus UPN Surabaya (40 px)               ~|
|~ Cek foto, harga bulanan, dan status setiap kamar dulu.     ~|
|~                                          /\      /\        ~|
|~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~/__\~~~~/__\~~~~~~~~|
| [A Lihat kamar tersedia]  [G Tanya pengelola]                |
| [v 2 kamar tersedia]                                         |
| * Listrik termasuk harga kamar / Lihat biaya & aturan kost   |
| * Ada kamar ber-AC                                           |
| * Rumah depan & belakang                                     |
+--------------------------------------------------------------+
| Saring: Pendingin [Semua|AC|Non-AC] ...   Reset [T Terapkan] |
| [kartu] [kartu]                                              |
```

### 4.4 Katalog `/` — Desktop 1280 (grid 7:5 tetap)

```
+------------------------------------------------------------------------------+
| [rumah] Kost Umik Susi                     [G Tanya chatbot][G Chat pengelola]|
+------------------------------------------------------------------------------+
|~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~|
|~ Kost putri dekat kampus         ~~~~~~~~~~  +--------------------------+  ~~|
|~ UPN Surabaya (46 px)            ~~~~~~~~~~  | Lokasi                   |  ~~|
|~ Cek foto, harga bulanan, ...    ~~~~~~~~~~  | [peta 16:10]             |  ~~|  kartu Lokasi menutupi
|~ [A Lihat kamar tersedia] [G Tanya pengelola]| [ALAMAT KOST]            |  ~~|  sebagian rumah (oklusi)
|~ [v 2 kamar tersedia]            ~~  /\  /\  | Buka di Google Maps      |  ~~|
|~ * Listrik ...  * AC  * Rumah    ~~ /__\/__\ +--------------------------+  ~~|
|~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~|
| +-Saring (272)-+  Semua kamar (N)                                             |
| | [T Terapkan] |  [kartu] [kartu] [kartu]                                     |
| +--------------+                                                              |
| | Paling banyak|                                                              |
```

Kolom kiri pembuka tetap rata tengah vertikal terhadap kartu Lokasi (test lama `responsive-public` tetap berlaku). Bidang Langit selebar wadah 1200 px dengan sudut 24 px; SVG rumah berada di antara kolom teks dan kartu Lokasi.

### 4.5 Halaman kamar `/kamar/CONTOH-01`

HP 360:

```
+----------------------------------+
| <- Semua kamar          [G Chat] |
+----------------------------------+
| (galeri selebar layar 270 px)    |  belakang
|            . o .                 |
+----------------------------------+
| [Simulasi]                       |
| Kamar CONTOH-01                  |
| Kamar AC (26 px berat 800)       |  tengah
| Rp[HARGA] per bulan (Tinta)      |
| [v Tersedia] Diperbarui 9 Des    |
| [Letak][Pendingin][Kamar mandi]  |
| [G Tanya chatbot soal kamar ini] |
+----------------------------------+
| Rp[HARGA]   [A Tanya lewat WA  ] |  bilah menempel, bayangan (depan)
+----------------------------------+
```

Tablet 768: sama dengan susunan `responsive-public` (galeri 16:10, kartu info, Fasilitas 3 kolom, Lokasi 3fr | Bagikan 2fr, bilah menempel) dengan harga Tinta dan tombol WhatsApp sebagai satu-satunya aksen.

Desktop 1280:

```
| Semua kamar / CONTOH-01                                                |
| +---------------------------------+  +------------------------------+  |
| | (galeri 4:3)            [<][>]  |  | Kamar CONTOH-01 · Kamar AC   |  |
| | [th][th][th][th]                |  | Kamar AC (26 px berat 800)   |  |
| +---------------------------------+  | Rp[HARGA] per bulan          |  |
| | Fasilitas kamar (3 kolom, centang|  | [v Tersedia]                 |  |
| | Tinta)                          |  | [Letak][Pendingin][KM][Ukuran]| |
| +---------------------------------+  | [A Tanya kamar ini lewat WA] |  |  bayangan halus
| | Lokasi | [peta 16:10]           |  | [G Tanya chatbot ...]        |  |
| +---------------------------------+  +------------------------------+  |
|                                      | Bagikan kamar ini [QR 88]    |  |
```

### 4.6 `/biaya-dan-aturan`

```
HP 360                               Desktop 1280
+------------------------------+     | <- Kembali ke katalog kamar                       |
| <- Kembali ke katalog kamar  |     | Informasi umum · Kost Umik Susi (ink-3)            |
| Informasi umum · ... (ink-3) |     | Biaya & aturan kost (32 px berat 800)              |
| Biaya & aturan kost          |     | +-Topik----+  +-Kartu topik--------------------+   |
| [Topik: chip chip chip]      |     | | Survei   |  | Tanya / jawab                  |   |
| +-Kartu topik--------------+ |     | | Biaya    |  +--------------------------------+   |
| | Tanya / jawab            | |     | +----------+  +-Masih ada pertanyaan lain?-----+   |
| +--------------------------+ |     |               | (kartu putih)  [A WhatsApp]    |   |
| +-Masih ada pertanyaan...--+ |     |               |                [G Lihat kamar] |   |
| | (kartu putih)            | |
| | [A Tanya lewat WhatsApp] | |
| | [G Lihat semua kamar]    | |
+------------------------------+
```

### 4.7 Panel chat terbuka

```
HP 360 (layar penuh)                 >= 768 (380 x <= 560, bayangan halus)
+------------------------------+     +----------------------------+
| [rumah Tinta] Tanya chatbot x|     | [rumah Tinta] Tanya ...  x |
| Halo kak, mau tanya apa ...  |     | Halo kak, ...              |
| (pil)(pil)(pil)(pil)  garis  |     | (pil)(pil)(pil)(pil)       |
|          [gelembung Tinta]   |     |        [gelembung Tinta]   |
| [ketik ...........][A kirim] |     | [ketik ......][A kirim]    |
| Privasi satu baris  Info     |     | Privasi satu baris  Info   |
+------------------------------+     +----------------------------+
                                     launcher tertutup: [Tinta (o)] bayangan
```

## 5. Pemakaian aksen sebelum dan sesudah

Daftar dari `grep accent` di komponen publik (9 Desember 2026). "Aksen" di kolom sesudah berarti Nila, nilai timpaan layout `(public)`.

| Berkas:baris (sekarang) | Elemen | Sebelum | Sesudah | Alasan |
| --- | --- | --- | --- | --- |
| `catalog-header.tsx:36` | kotak logo rumah | latar aksen | latar `ink` | logo bukan tombol |
| `catalog-header.tsx:77`, `:87` | "Chat" / "Chat pengelola" | latar aksen | tombol bergaris (`control-line`, teks `ink`, ikon `ink`) | tombol utama layar pertama adalah tombol pembuka |
| `catalog-hero.tsx:29` | label kecil "Kost dekat kampus UPN · Surabaya" | teks aksen | dihapus; isinya pindah ke H1 | mirror test; frontend-design: tanpa eyebrow |
| `catalog-hero.tsx:110` | "Lihat kamar tersedia" | latar aksen, hanya `>= 768` | latar aksen, semua ukuran, bayangan halus | satu tombol utama (R1.7) |
| `catalog-hero.tsx:122`, `:131` | ikon pesan di "Tanya pengelola" | ikon aksen | ikon `ink` | ikon bukan tautan |
| `catalog-contact.tsx:49` | blok "Ada pertanyaan?" | latar aksen penuh | kartu `surface` bergaris `card-line` | blok bagian bukan aksen |
| `catalog-contact.tsx:64` | "Tanya chatbot" di blok (HP) | garis putih di atas aksen | tombol bergaris `control-line` | mengikuti latar baru |
| `ask-manager-link.tsx:29` | tombol WhatsApp umum | latar putih, teks aksen | latar aksen, teks `surface` | satu-satunya aksen di layar blok itu dan di blok `/biaya-dan-aturan` |
| `room-card.tsx:103` | harga kartu | teks aksen | teks `ink` | harga bukan tautan |
| `room-detail-view.tsx:77`, `:93` | "Semua kamar", breadcrumb | teks aksen | tetap teks aksen | tautan |
| `room-detail-view.tsx:148` | harga detail | teks aksen | teks `ink` | harga bukan tautan |
| `room-detail-view.tsx:232` | centang fasilitas | ikon aksen | ikon `ink-3` | centang fasilitas tidak boleh terbaca sebagai status atau tombol |
| `whatsapp-bar.tsx:63` | harga di bilah bawah | teks aksen | teks `ink` | satu-satunya aksen bilah adalah tombol |
| `whatsapp-button.tsx:37` | "Tanya kamar ini lewat WhatsApp" | latar aksen | latar aksen + bayangan halus | tombol utama halaman kamar (lapisan depan) |
| `room-filter-form.tsx:24` | segmen radio terpilih | latar aksen | latar `ink`, teks `surface` | pilihan bukan tombol utama |
| `room-filter-form.tsx:59` | ikon saringan | ikon aksen | ikon `ink-2` | ikon |
| `room-filter-form.tsx:127`, `:138` | kotak centang (`accent-color`) | aksen | `accent-ink` (`accent-color: ink`) | kontrol isian |
| `room-filter-form.tsx:163` | "Terapkan" | latar aksen | latar `ink`, teks `surface` | di tablet berada di layar yang sama dengan tombol pembuka; dua aksen melanggar R2.2 |
| `room-gallery.tsx:183` | thumbnail aktif | garis aksen 2 px | garis `ink` 2 px | penanda pilihan |
| `site-location.tsx:34` | "Buka di Google Maps" | teks aksen | tetap | tautan |
| `site-location.tsx:59` | ikon penanda peta | ikon aksen | ikon `ink-3` | ikon |
| `public-faq-link.tsx:33` | "Lihat biaya & aturan kost" (pembuka) | teks aksen | tetap | tautan |
| `public-faq-link.tsx:50` | panah di tombol bergaris halaman kamar | ikon aksen | ikon `ink` | ikon di tombol bergaris |
| `public-faq-view.tsx:36` | "Kembali ke katalog kamar" | teks aksen | tetap | tautan |
| `public-faq-view.tsx:43` | label kecil "Informasi umum · ..." | teks aksen | teks `ink-3` | label bukan tautan |
| `public-faq-view.tsx:80` | hover chip topik | garis dan teks aksen | garis `ink`, teks `ink` | hover pilihan |
| `public-faq-view.tsx:126` | blok "Masih ada pertanyaan lain?" | latar aksen | kartu `surface` | blok bagian (R5.2) |
| `public-faq-view.tsx:140` | "Lihat semua kamar" | garis putih di atas aksen | tombol bergaris `control-line` | mengikuti latar baru |
| `chat-widget.tsx:194` | hover pil pertanyaan cepat | garis dan teks aksen | garis `ink` | hover pilihan |
| `chat-widget.tsx:497` | WhatsApp varian `option` | teks aksen | teks `ink` | pilihan di dalam gelembung |
| `chat-widget.tsx:511` | WhatsApp varian `prominent` | latar aksen | tombol bergaris `ink` | tombol kirim sudah jadi aksen panel |
| `chat-widget.tsx:547` | launcher | latar aksen | latar `ink`, bayangan halus | launcher tampil di setiap layar; aksen di sana selalu bentrok dengan tombol utama |
| `chat-widget.tsx:576` | kotak ikon kepala panel | latar aksen | latar `ink` | logo |
| `chat-widget.tsx:591` | tautan kepala panel | teks aksen | tetap | tautan |
| `chat-widget.tsx:650` | gelembung pesan pengguna | latar aksen | latar `ink` | bukan tombol |
| `chat-widget.tsx:686`, `:701` | tautan kamar / peta di jawaban | teks aksen bergaris | teks `ink` bergaris | tombol sekunder |
| `chat-widget.tsx:777` | tombol kirim | latar aksen | tetap | satu-satunya aksen panel |
| `chat-widget.tsx:813` | "Info" privasi | teks aksen bergaris bawah | tetap | tautan |
| `globals.css:56` | penanda fokus | garis aksen | tetap (menjadi Nila lewat timpaan layout `(public)`) | penanda fokus |

Di luar daftar: `app/error.tsx`, `app/global-error.tsx`, dan `app/not-found.tsx` berada di luar grup `(public)`, jadi tetap teal. Tautannya memang tautan; tidak diubah.

## 6. Ilustrasi lapisan belakang [turunan PU9]

- Komponen server baru `web/components/catalog/hero-houses.tsx`: satu `<svg>` sebaris, `viewBox` tetap, `aria-hidden="true"`, `focusable="false"`, tanpa `<text>`.
- Isi: dua bentuk rumah sederhana (atap pelana, satu pintu, dua atau tiga jendela) yang saling bertumpuk sebagian: rumah depan lebih kecil di kiri, rumah belakang lebih besar di kanan dan sedikit di belakangnya. Garis `ink-3` dengan `stroke-opacity` rendah, dinding `surface`, atap `card-line`. Tidak menggambarkan jumlah kamar, nomor, warna, atau bentuk bangunan asli.
- Ukuran: HP lebar sekitar 160 px di pojok kanan bawah bidang Langit; tablet sekitar 240 px; desktop sekitar 320 px di antara kolom teks dan kartu Lokasi. Posisi `absolute` di dalam bidang Langit, sehingga tidak memesan ruang (R3.8).
- Bidang Langit: elemen pembungkus `relative overflow-hidden rounded-b-3xl` (HP, selebar layar dengan margin negatif) atau `rounded-3xl` (tablet dan desktop). Teks berada di atas bidang polos, bukan di atas garis SVG (R3.3): di HP, SVG di bawah paragraf; di tablet dan desktop, di sisi kanan kolom teks.

## 7. Gerak scroll-driven [turunan PU10]

```css
@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) {
    .hero-houses {
      animation: hero-houses-drift linear both;
      animation-timeline: view();
      animation-range: exit 0% exit 100%;
    }
  }
}
@keyframes hero-houses-drift {
  from { transform: translateY(0); }
  to { transform: translateY(-24px); }
}
```

- Hanya `transform`; tidak menyentuh tata letak, jadi tidak menambah CLS.
- Tanpa JavaScript, tanpa pustaka. Chrome dan Edge mendukung `animation-timeline`; browser lain menampilkan ilustrasi diam (R4.4).
- Elemen lain tidak diberi animasi gulir. Animasi masuk tidak ada di halaman publik (R4.5).

## 8. Pelat kode kartu [turunan PU5]

- Di `room-card.tsx`, kode kamar dipindah dari baris teks ke elemen `absolute left-4 bottom-0 translate-y-1/2` di dalam kotak foto: latar `surface`, garis `card-line`, radius 10 px, teks `ink` 15 px berat 800, bayangan halus.
- Badan kartu diberi ruang atas tambahan setinggi setengah pelat, sehingga pelat tidak menutupi tipe kamar.
- Tipe kamar dan label "Simulasi" tetap di baris pertama badan kartu. Urutan baca tetap: pil status, kode, tipe, harga.
- Tinggi foto tetap 190 px di HP dan `4:3` di tablet dan desktop (test lama tetap berlaku).

## 9. Fakta pembuka dan profil kost [turunan PU1–PU4]

- Modul server baru `web/lib/server/public-kost-facts.ts`:

  ```ts
  export type PublicKostFacts = { gender: KostGender | null; electricityIncluded: boolean };
  export const loadPublicKostFacts = cache(async (): Promise<PublicKostFacts> => { ... });
  ```

  Memanggil `getKostProfile()` yang sudah ada dan hanya mengembalikan dua nilai itu. Bila profil `null`, `gender` tidak sah, atau Firestore gagal, hasilnya `{ gender: null, electricityIncluded: false }` dan error dicatat ke log tanpa data pribadi. Isian profil lain (fasilitas bersama, kampus, `officialDataFrom`) tidak pernah keluar dari modul ini.
- Fungsi murni `heroTitle(gender)` di `web/lib/catalog-hero-text.ts` (bisa diuji tanpa server): `putra` → "Kost putra dekat kampus UPN Surabaya", `putri` → "Kost putri dekat kampus UPN Surabaya", `campur` atau `null` → "Kost dekat kampus UPN Surabaya" (R1.1, R1.3).
- Komentar di `web/lib/server/kost-profile.ts` ("never shown on a public page") diperbarui, dan `docs/keputusan.md` mendapat baris baru: dua isian profil tampil di `/` atas keputusan pemilik repo, 9 Desember 2026.
- `revalidateAfterKostProfileChange()` di `web/lib/server/revalidate.ts` ditambah `revalidatePath(CATALOGUE_PATH)` (R1.11). Halaman publik sudah dirender per permintaan (`connection()`), jadi ini penjaga tambahan.
- Susunan Suspense pembuka (R1.1a, R1.9). **Diganti oleh Revisi 1 (bagian 15):** butir-butir di bawah ini mencatat susunan Task 3–10 dan tidak berlaku lagi.
  - Paragraf statis, di luar Suspense.
  - H1 berada di batas `<Suspense>` sendiri dengan fallback H1 umum `"Kost dekat kampus UPN Surabaya"` di tempat dan kelas yang sama. Saat profil tiba, teksnya diganti; panjangnya hanya bertambah satu kata, dan H1 diberi tinggi minimal dua baris (`min-h-[2lh]`) supaya penggantian tidak menggeser isi di bawahnya.
  - Daftar fakta dan tombol utama berada di satu batas `<Suspense>` dengan fallback yang memesan tinggi, bukan `fallback={null}` seperti chip sekarang. Fallback tombol utama sudah menampilkan "Lihat semua kamar" ke `#kamar`, sehingga tombol selalu ada sejak HTML pertama.
  - Revisi saat task 3 (dari pemeriksaan tangkapan layar): tombol utama ditaruh **sebelum** daftar fakta di semua ukuran, sehingga ruang cadangan untuk daftar yang lebih pendek berada di bawah pembuka, bukan di antara fakta dan tombol. Ruang cadangan fakta 166 px (empat fakta; tanpa butir listrik, tautan FAQ `kost-faq` R3.4 muat di ruang yang sama), diukur di `e2e/public-refresh.spec.ts`. H1 memesan dua baris (`min-h-[2lh]`); judul ber-jenis dan judul umum sama tinggi di 5 ukuran (diuji). Mulai 1024 px, judul dan paragraf memakai lebar penuh kolom pembuka, sedangkan tombol dan fakta dibatasi supaya tidak menimpa gambar rumah di pojok kanan bawah.
  - Tanpa JavaScript, fallback tetap yang tampil (batas yang sudah diterima di `docs/STATUS.md`, "Keputusan terbuka").
- Tombol utama memakai `loadPublicRooms()` (cache per permintaan) untuk memilih label "Lihat kamar tersedia" atau "Lihat semua kamar".
- Tautan listrik (jawaban Q3): butir listrik membawa satu tautan `FAQ_PUBLIC_LINK_LABEL` ke `/biaya-dan-aturan`; `PublicFaqLink variant="catalog"` tidak dirender di pembuka saat butir listrik tampil (R1.2a).

## 10. Komponen yang disentuh

| Berkas | Perubahan |
| --- | --- |
| `web/lib/public-theme.ts` (baru) | `PUBLIC_THEME_OVERRIDES`, `publicThemeStyle` |
| `web/app/(public)/layout.tsx` (baru) | pembungkus dengan timpaan token |
| `web/app/globals.css` | token `backdrop`, `.hero-houses` dan keyframes, bayangan lapisan depan (`shadow-front`) |
| `web/app/(public)/page.tsx` | kelas grid pembuka untuk bidang Langit; urutan grid lain tetap |
| `web/components/catalog/catalog-hero.tsx` | H1 dari profil, paragraf, daftar fakta, tombol utama, bidang Langit |
| `web/lib/catalog-hero-text.ts` (baru) | teks pembuka dan `heroTitle(gender)` |
| `web/components/catalog/hero-houses.tsx` (baru) | SVG lapisan belakang |
| `web/lib/server/public-kost-facts.ts` (baru) | pembaca sempit profil |
| `web/lib/server/revalidate.ts`, `web/lib/server/kost-profile.ts` | revalidate `/`, komentar |
| `catalog-header.tsx`, `catalog-contact.tsx`, `ask-manager-link.tsx`, `room-card.tsx`, `room-detail-view.tsx`, `whatsapp-bar.tsx`, `whatsapp-button.tsx`, `room-filter-form.tsx`, `room-gallery.tsx`, `site-location.tsx`, `public-faq-link.tsx`, `public-faq-view.tsx`, `chat-widget.tsx` | kelas warna sesuai bagian 5, pelat kode, bayangan |
| `docs/tampilan.md`, `docs/keputusan.md` | token `backdrop`, tabel "Token timpaan halaman publik", tabel "Pasangan warna halaman publik", bentuk (bayangan lapisan depan dan pelat), susunan layar |
| `web/tests/design-tokens.test.ts` | kedua tabel publik |

Tidak disentuh: `web/app/pengelola/**`, `web/components/{panel,rooms,dashboard,indicators,promotion,owner-summary,chat-answers,sign-in}/**`, `web/components/ui/status-pill.tsx`, `form-styles.ts`, semua route API, `ml/`.

## 11. Pertentangan skill dengan repo

Aturan repo dan prompt pemilik repo diikuti; instruksi skill di kolom kiri tidak dijalankan.

| Instruksi skill | Yang berlaku di repo | Keputusan |
| --- | --- | --- |
| ScrollCraft Bootstrap: jalankan `doctor.mjs`, `workspace.mjs --ensure` (membuat folder `scrollcraft/` di root repo) | Prompt: dilarang menjalankan skrip skill dan membuat folder skill di repo | Tidak dijalankan |
| ScrollCraft Step 3: aset dari kie.ai dengan `KIE_AI_API_KEY`, `encode.sh` (ffmpeg), video scrub | Prompt: tanpa kie.ai, tanpa AI, tanpa video atau urutan bingkai; `CLAUDE.md` bagian 12: tanpa kunci | Lapisan belakang SVG di kode; gerak CSS |
| ScrollCraft Step 4: salin `engine/scrollcraft.js` dan `.css` ke build | Prompt: dilarang menyalin engine; `CLAUDE.md` bagian 4: tanpa pustaka baru | Tidak disalin; Tailwind dan CSS biasa |
| ScrollCraft Step 5: `npm i playwright-core`, `serve.mjs`, `shoot.mjs` | Prompt: tanpa memasang alat; repo sudah punya Playwright | Verifikasi lewat `npm run test:e2e` dan tangkapan layar repo |
| ScrollCraft Step 0–2: wawancara 8 pertanyaan, `BRIEF.md`, gerbang `FINGERPRINTS.md`, grammar | Spec-driven repo (`CLAUDE.md` bagian 2); brief adalah prompt pemilik repo | Tidak dibuat; arah ada di spec ini |
| ScrollCraft: minimal empat keluarga device, 8–14 tinggi layar, puncak emosi | Prompt: paling banyak satu elemen bergerak per layar; katalog adalah alat kerja | Satu gerak saja; tanpa pinning atau scrub |
| `taste.md`: tanpa pil atau tag di atas foto | `docs/tampilan.md`: pil status di pojok kiri atas foto kartu | Pil status tetap |
| frontend-design: hindari teks meta bertitik tengah ("A · B") | Teks footer dikunci; baris fakta kartu dan "Kamar KODE · tipe" sudah diuji | Tetap |
| `taste.md`: jangan memakai kisi kartu identik sebagai struktur halaman | Katalog memang daftar kamar (`public-catalog`) | Kisi tetap; variasi datang dari pembuka dan pelat kode |
| `docs/tampilan.md` lama: kartu tanpa bayangan; bayangan hanya bilah WA dan chat | Prompt: lapisan depan dengan bayangan halus | `tampilan.md` diubah: bayangan untuk tombol utama, pelat kode, bilah WA, launcher dan panel chat; kartu tetap tanpa bayangan |
| `taste.md`: jebakan palet krem | Latar lama #F6F4EF hampir sama dengan contoh jebakan | Latar publik Kapur #F2F3EF; panel tetap |
| frontend-design: hindari label kecil di atas judul | Label pembuka katalog tidak dikunci; label `/biaya-dan-aturan` dirujuk test | Label pembuka dihapus (isinya masuk H1); label `/biaya-dan-aturan` tetap, warnanya `ink-3` |
| `hero-depth.md`: subjek foto dipotong dengan alpha, teks di belakang subjek | Prompt: ilustrasi vektor, teks di balik lapisan depan hanya boleh | Tanpa foto potongan; teks tidak di belakang (R3.7) |

## 12. Penanganan error dan jalur cadangan

- Profil kost gagal dibaca: H1 umum tanpa jenis kost, butir listrik hilang, sisanya tampil (R1.3, R1.4).
- Data kamar gagal dimuat: butir jumlah, AC, dan rumah hilang; tombol utama "Lihat semua kamar"; bagian daftar menampilkan pesan gagal yang sudah ada.
- `ML_BASE_URL` kosong: tombol dan launcher chatbot tidak dirender (perilaku lama).
- `WHATSAPP_NUMBER` kosong: tombol kepala dan blok tetap memakai jalur `#tanya-pengelola` dan catatan yang ada.
- CSS `animation-timeline` tidak didukung atau gerak dikurangi: ilustrasi diam.
- Huruf belum termuat: huruf sistem (`display: swap`, tetap seperti sekarang).

## 13. Strategi uji

- **Unit (Vitest):**
  - `public-kost-facts`: profil `null`, `gender` tidak sah, `tidak_diketahui`, `tidak`, `termasuk`, Firestore gagal; hanya dua kunci yang keluar.
  - `heroTitle`: `putra`, `putri`, `campur`, `null` (R1.1, R1.3).
  - `catalog-hero`: render server dengan kombinasi fakta (termasuk semua kosong), satu tombol utama, label tombol saat N = 0, tepat satu tautan ke `/biaya-dan-aturan` saat butir listrik tampil, tidak ada teks biaya alat listrik, tidak ada eyebrow.
  - `hero-houses`: `aria-hidden`, tanpa `<text>`.
  - `design-tokens.test.ts`: token `backdrop`; tabel "Token timpaan halaman publik" sama persis dengan `PUBLIC_THEME_OVERRIDES` dan dipakai `layout.tsx`; setiap baris "Pasangan warna halaman publik" memenuhi minimumnya dan kontras hitungannya benar; pasangan wajib (tautan Nila di atas latar publik, `surface`, dan `backdrop`; teks `surface` di atas Nila; garis isian dan fokus di atas latar publik) ada.
  - Test kelas lama (`room-card`, `catalog-loading`, `most-asked-view`, dll.) disesuaikan.
- **Emulator:** `loadPublicKostFacts` membaca `siteSettings/kostProfile` yang diisi test, dan `revalidateAfterKostProfileChange` menyertakan `/`.
- **E2E (Playwright), baru:**
  - Mirror test di 360 px: H1, fakta, dan tombol utama berada di layar pertama (di atas `800 px`); varian profil `putra` + `termasuk` (H1 "Kost putra dekat kampus UPN Surabaya", butir listrik dengan satu tautan), `putri`, `campur`, dan profil kosong (H1 umum, tanpa butir listrik).
  - "Satu aksen per layar": di 5 ukuran, untuk `/`, `/kamar/CONTOH-01`, dan `/biaya-dan-aturan`, gulir per tinggi layar dan hitung `a, button` terlihat yang `background-color`-nya sama dengan `--color-accent` terhitung; harus `<= 1`. Juga di panel chat terbuka.
  - Warna status tersedia berbeda dari aksen: warna terhitung pil tersedia dan tombol utama berbeda.
  - Gerak: dengan `reducedMotion: "reduce"`, `animation-name` `.hero-houses` adalah `none`; tanpa itu (Chromium), `animation-name` adalah `hero-houses-drift`. Hanya satu elemen dengan `animation-timeline` bukan `auto` di halaman.
  - Pelat kode: kotak pelat memotong tepi bawah foto kartu.
  - Panel tidak berubah: `rooms-panel.spec.ts` dan `sign-out.spec.ts` lulus tanpa diubah; satu test baru memeriksa warna tombol "Tambah kamar" panel tetap teal.
- **E2E yang diperbarui:** `responsive-public.spec.ts` (chip menjadi fakta, label pembuka hilang, 13 tangkapan layar), `catalog.spec.ts` (H1, tombol kepala), `chatbot-widget.spec.ts` (launcher), `kost-faq.spec.ts` (blok bawah), `most-asked.spec.ts` (tinggi ruang memuat bila kartu berubah).
- **Gerbang per task:** `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, `npm run test:e2e`; log di `F:\kost-scratch\`.
- **Lighthouse:** cara ukur `docs/testing/lighthouse.md` bagian 1 (Lighthouse 13.7.0 lewat `npx`, tidak ditambahkan ke `package.json`; build produksi lokal; emulator; 6 kamar `CONTOH-0x`), 3 putaran per halaman per mode, ditambah 10 putaran HP `/` untuk CLS. Laporan di `F:\kost-scratch\lighthouse\public-refresh\`.
- **Percobaan negatif:** satu, untuk test "satu aksen per layar": salin `catalog-header.tsx` ke scratchpad, kembalikan tombol kepala ke latar aksen, pastikan test gagal, lalu pulihkan dari salinan dan cocokkan hash.
- **Pemeriksaan visual:** tangkapan layar dibaca satu per satu (layar pertama HP, posisi tengah, akhir halaman). Yang tidak bisa diuji otomatis (kesan kedalaman, kehalusan gerak di HP sungguhan) dicatat sebagai belum diuji di `docs/testing/public-refresh.md`.

## 14. Risiko

- `animation-timeline` bergantung pada dukungan browser; hanya memperindah, dan keadaan cadangannya lengkap.
- Pengunjung yang sudah mengenal tombol hijau akan melihat tombol nila. Ini perubahan yang disengaja (R2.4); panel tetap hijau.
- **Keterbatasan diterima (jawaban Q1):** poster A4 (`/pengelola/poster`) dan kartu bagikan yang dibuat dari panel (`/pengelola/bagikan`) tetap teal, karena berada di halaman pengelola yang tidak diubah. Calon penghuni yang memindai QR poster akan melihat bingkai teal di kertas lalu tombol nila di katalog.
- `body` di luar pembungkus publik tetap berlatar `page` lama; hanya terlihat saat tarik-lebih (bagian 2.3).
- H1 yang diganti setelah profil tiba bisa sedikit menggeser bila jumlah baris berubah; dicegah dengan tinggi minimal dua baris dan diukur lewat CLS Lighthouse (R1.9). Risiko ini hilang di Revisi 1 (bagian 15), karena H1 tidak lagi diganti.

## 15. Revisi 1 — pembuka di HTML pertama (pemilik repo, 9 Desember 2026)

**Kenapa sebelumnya dimuat belakangan.**

- `next.config.ts` memakai `cacheComponents: true`. Dengan opsi ini, `next build` memeriksa bahwa setiap halaman punya kerangka statis yang bisa dirender sebelum permintaan datang.
- Data yang dibaca per permintaan (`connection()`, Firestore) di luar `<Suspense>` membuat build gagal ("blocking-route").
- Karena itu, sejak `public-catalog`, semua data `/` dibaca di balik batas Suspense. Kerangka statis (kepala, paragraf, fallback) dikirim lebih dulu, lalu isi tiap batas menyusul dalam respons yang sama dan menggantikan fallback-nya lewat skrip kecil React.
- Task 3 mengikuti pola itu untuk judul dan fakta. Akibatnya:
  - HTML pertama memuat judul umum dan ruang kosong;
  - judul berjenis dan daftar fakta menyusul;
  - tanpa JavaScript, fallback-nya yang tetap tampil;
  - ruang 166 px dan `min-h-[2lh]` diperlukan supaya penggantian tidak menggeser halaman.

**Susunan baru.**

- `web/app/(public)/page.tsx` mengekspor `instant = false`. Ini pilihan "[block] Allow blocking route" dari dokumentasi Next.js 16.4.6: `building.md`, `instant.md`, dan pesan `blocking-prerender-dynamic`. Halaman `/` boleh menunggu data per permintaan sebelum mengirim HTML.
- Komponen halaman menjadi `async`. Ia memanggil `connection()`, lalu `Promise.all([readCatalogRooms(), loadPublicKostFacts()])`, dan meneruskan hasilnya ke `CatalogHero` sebagai props. `CatalogHero` menjadi komponen biasa tanpa `Suspense`, tanpa fallback, tanpa `FACTS_BOX`, dan tanpa `min-h-[2lh]`.
- `readCatalogRooms()` memakai `loadPublicRooms()`, cache per permintaan yang sama dengan daftar kamar. Firestore tetap dibaca sekali per permintaan untuk kamar, dan sekali untuk profil.
- Bila data kamar gagal (`SERVICE_UNAVAILABLE`), nilainya `null`: tanpa butir dari kamar, dan tombol utama "Lihat semua kamar". Bila profil gagal, `readPublicKostFacts` mengembalikan `NO_PUBLIC_KOST_FACTS`: judul umum, tanpa butir listrik.
- Tafsiran prompt "sembunyikan butir fakta": yang disembunyikan adalah butir yang berasal dari profil. Butir dari data kamar tetap mengikuti data kamar, karena sumbernya terpisah. Ini **asumsi**.
- Daftar `<ul>` tidak dirender bila kosong. Tautan FAQ pembuka (`kost-faq` R3.4) tetap seperti sebelumnya bila butir listrik tidak tampil.
- Batas Suspense lain tidak berubah:
  - daftar kamar (fallback `min-h-[100svh]`, R6.6);
  - "Paling banyak ditanyakan";
  - kontak;
  - JSON-LD;
  - chat.

  Karena data kamar sudah dibaca sebelum render, batas daftar kamar biasanya selesai di render yang sama. Ruang memuatnya tetap ada untuk keadaan ketika batas itu belum selesai.

**Akibat yang diterima.**

- **Byte pertama menunggu.** Byte pertama HTML `/` kini menunggu pembacaan kamar dan profil, yang berjalan paralel. Dengan Firestore tidak terjangkau, tunggu terlamanya adalah batas baca yang sudah ada, 10 detik (`FIRESTORE_READ_TIMEOUT_MS`). Halaman tetap dijawab dengan jalur cadangan R1.12.
- **Navigasi ke `/` tidak instan lagi.** Navigasi di dalam aplikasi ke `/`, misalnya tautan "Semua kamar" dari halaman kamar, kini menunggu server. Sebelumnya navigasi itu langsung menampilkan kerangka `/` yang sudah diambil lebih dulu (`partialPrefetching`, keputusan 17 November 2026). Kerangka itu kini kosong. Keputusan `partialPrefetching: true` untuk route lain tidak berubah.
- **Tanpa JavaScript.** Pembuka kini tampil lengkap tanpa JavaScript. Batas "tanpa JavaScript halaman publik hanya menampilkan status memuat" (`docs/STATUS.md`) tetap berlaku untuk bagian yang masih di balik Suspense, seperti daftar kamar bila belum selesai, dan "Paling banyak ditanyakan".

**Uji.**

- **Unit `catalog-hero`:** render dengan props:
  - semua kombinasi butir;
  - profil gagal (judul umum, tanpa listrik);
  - kamar gagal (tanpa butir kamar, "Lihat semua kamar");
  - semuanya kosong (tanpa `<ul>`);
  - tanpa `min-h-[166px]`, tanpa `min-h-[2lh]`, dan tanpa `Suspense`.
- **Unit `page`:** `instant = false` diekspor; halaman membaca kamar dan profil bersamaan.
- **E2E `public-refresh.spec.ts`:**
  - respons `request.get("/")` memuat H1 berjenis tepat sekali dan memuat `hero-chips`, tanpa judul umum, untuk profil `putra` + `termasuk`;
  - dengan `javaScriptEnabled: false`, H1 berjenis dan butir fakta terlihat;
  - tinggi H1 sama dengan jumlah barisnya × tinggi baris;
  - tinggi kotak fakta sama dengan tinggi daftar ditambah tautan FAQ bila ada;
  - dengan Firestore tidak terjangkau (server `FIRESTORE_DOWN_SERVER`): judul umum, tanpa `hero-chips`, dan tombol "Lihat semua kamar".
- **Lighthouse (R7.1a):** `/` HP dan desktop, 3 putaran, profil kosong dan profil `putra` + `termasuk`. Laporan memuat skor, LCP dan elemennya, serta CLS. Laporan di `F:\kost-scratch\lighthouse\public-refresh-r1\`.

