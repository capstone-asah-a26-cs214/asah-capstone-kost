# Design — public-redesign

> **Status:** disetujui pemilik repo, 9 Desember 2026 (Q1–Q3 sesuai usulan, PD1–PD13 disetujui, tambahan kelompok `"Letak belum dicatat"` di bagian 5.1).
>
> **Sumber:** `requirements.md` spec ini; prompt pemilik repo 9 Desember 2026 (Fase A dan Fase B, Keputusan K1–K9); mockup `F:\kost-scratch\redesign\arah-2.html` dan tangkapan layarnya (di luar repo); `docs/tampilan.md`; `docs/testing/lighthouse.md`; spec `public-refresh`.
>
> **Penanda:** **[turunan PDn]** = rincian turunan, berstatus asumsi sampai disetujui. **[belum terverifikasi]** = bergantung pada pustaka, sumber luar, atau browser yang belum dibuktikan di repo ini.
>
> **Kontras:** semua angka kontras di berkas ini dihitung dengan rumus WCAG 2.x (luminans relatif sRGB), dibulatkan dua desimal. Ini hitungan, bukan hasil test; `design-tokens.test.ts` membuktikannya di Task 1–2.

## 1. Ringkasan

Arah 2 "Papan petunjuk" memperlakukan katalog seperti rambu penunjuk arah:

- **Belakang:** papan rambu biru tua (`sign`) di pembuka, di halaman kamar, di bilah WhatsApp, di kepala chat, dan di footer.
- **Tengah:** isi di atas latar terang; daftar kamar sebagai baris yang digantung pada garis jalur berwarna per rumah, tiap kamar satu pemberhentian.
- **Depan:** satu tombol aksen kuning bertepi tinta per layar, berbayang halus.
- **Huruf:** Atkinson Hyperlegible, satu keluarga, khusus halaman publik.
- **Gerak:** hanya garis jalur yang tergambar mengikuti gulir.

Halaman pengelola tidak berubah. Semua warna baru halaman publik berasal dari timpaan token di `web/app/(public)/layout.tsx` dan dari token bersama baru yang hanya dipakai komponen publik.

## 2. Palet

### 2.1 Warna bernama

| Nama | Token | Hex | Peran |
| --- | --- | --- | --- |
| Latar | `page` (timpaan publik) | #F3F5F4 | Latar halaman publik (sekitar 60%). |
| Putih | `surface` (tetap) | #FFFFFF | Baris kamar, panel, kolom isian, teks di atas papan. |
| Tinta | `ink` (timpaan publik) | #13243B | Teks utama, tautan, penanda fokus, tepi tombol aksen, pilihan saringan, tombol `"Terapkan"`, tombol kirim chat. |
| Tinta 2 / 3 | `ink-2`, `ink-3` (timpaan publik) | #44536A, #55627A | Teks kedua dan keterangan. |
| Papan | `sign` (token bersama baru) | #123057 | Papan pembuka, papan kamar, bilah WhatsApp, kepala chat, launcher, pelat kode, footer (bagian dari 30%). |
| Papan terang | `sign-ink-2` (token bersama baru) | #C9D6E8 | Teks kedua dan garis tombol di atas papan. |
| Kuning rambu | `accent` (timpaan publik) | #F5B700 | Hanya latar tombol aksen (10%). Hover `accent-hover` (timpaan publik) #FFC933. |
| Jalur depan | `route-front` (token bersama baru) | #0F6E8C | Garis dan kepala jalur rumah depan. |
| Jalur belakang | `route-back` (token bersama baru) | #B4441A | Garis dan kepala jalur rumah belakang. |
| Garis isian | `control-line` (timpaan publik) | #6E7A8A | Kolom isian, tombol garis, pilihan, pil pertanyaan chat. |

Status "belum terkonfirmasi" publik: `unconfirmed-bg` #EEF0F2, `unconfirmed-line` #6B7480, `unconfirmed-ink` #3D4654 (timpaan publik, bagian 4). Token lain (`card-line`, status tersedia dan terisi, simulasi, error, foto pengganti) tetap.

`backdrop` (#E3E8EF, `public-refresh`) dihapus dari `@theme` dan "Token warna" bersama SVG rumah di Task 4, karena tidak dipakai lagi.

### 2.2 Pasangan warna halaman publik

Tabel ini menggantikan isi "Pasangan warna halaman publik" di `docs/tampilan.md`. Nama token berarti nilai timpaan publik bila ada, selain itu nilai "Token warna".

| Depan | Latar | Jenis | Minimum | Kontras hitungan |
| --- | --- | --- | --- | --- |
| `ink` | `page` | teks | 4.5 | 14,28 |
| `ink-2` | `page` | teks | 4.5 | 7,13 |
| `ink-3` | `page` | teks | 4.5 | 5,62 |
| `ink` | `surface` | teks | 4.5 | 15,63 |
| `ink-2` | `surface` | teks | 4.5 | 7,80 |
| `ink-3` | `surface` | teks | 4.5 | 6,15 |
| `ink` | `accent` | teks | 4.5 | 8,68 |
| `ink` | `accent-hover` | teks | 4.5 | 10,17 |
| `surface` | `ink` | teks | 4.5 | 15,63 |
| `surface` | `sign` | teks | 4.5 | 13,24 |
| `sign-ink-2` | `sign` | teks | 4.5 | 9,00 |
| `surface` | `route-front` | teks | 4.5 | 5,79 |
| `surface` | `route-back` | teks | 4.5 | 5,55 |
| `surface` | `ink-2` | teks | 4.5 | 7,80 |
| `unconfirmed-ink` | `unconfirmed-bg` | teks | 4.5 | 8,35 |
| `error-ink` | `page` | teks | 4.5 | 8,18 |
| `error-ink` | `surface` | teks | 4.5 | 8,96 |
| `available-ink` | `available-bg` | teks | 4.5 | 6,98 |
| `simulated-ink` | `simulated-bg` | teks | 4.5 | 8,77 |
| `ink` | `page` | batas | 3 | 14,28 |
| `ink` | `surface` | batas | 3 | 15,63 |
| `accent` | `sign` | batas | 3 | 7,35 |
| `surface` | `sign` | batas | 3 | 13,24 |
| `sign-ink-2` | `sign` | batas | 3 | 9,00 |
| `control-line` | `page` | batas | 3 | 3,98 |
| `control-line` | `surface` | batas | 3 | 4,36 |
| `route-front` | `page` | batas | 3 | 5,28 |
| `route-front` | `surface` | batas | 3 | 5,79 |
| `route-back` | `page` | batas | 3 | 5,07 |
| `route-back` | `surface` | batas | 3 | 5,55 |
| `ink-3` | `page` | batas | 3 | 5,62 |
| `ink-3` | `surface` | batas | 3 | 6,15 |
| `unconfirmed-line` | `unconfirmed-bg` | batas | 3 | 4,14 |
| `unconfirmed-line` | `surface` | batas | 3 | 4,74 |
| `unconfirmed-line` | `page` | batas | 3 | 4,32 |

Catatan yang tidak masuk tabel (dan alasannya):

- `accent` terhadap `page` hanya 1,65. Karena itu tombol aksen selalu bertepi `ink` 2 px (batas `ink`/`page` 14,28 dan `ink`/`surface` 15,63), dan penanda fokus tidak pernah kuning (R2.4).
- `route-front` terhadap `route-back` hanya 1,04: keduanya sama terangnya. Pembeda rumah adalah teks nama rumah (R4.3), bukan warna.
- Pil status di atas papan `sign` (halaman kamar) punya latar sendiri, jadi teksnya diukur terhadap latar pil (aturan yang sama dengan `docs/tampilan.md`, "Pasangan warna").
- `control-line` tidak diletakkan langsung di atas `sign`; tombol garis di atas papan memakai `sign-ink-2` (9,00) atau putih (13,24).

### 2.3 Cara token publik diterapkan [turunan PD10]

- `@theme` di `web/app/globals.css` mendapat empat token bersama baru: `sign`, `sign-ink-2`, `route-front`, `route-back`; "Token warna" di `docs/tampilan.md` bertambah empat baris. `backdrop` dihapus di Task 4.
- `PUBLIC_THEME_OVERRIDES` (`web/lib/public-theme.ts`) menjadi 10 token:

  ```ts
  export const PUBLIC_THEME_OVERRIDES = {
    page: "#F3F5F4",
    ink: "#13243B",
    "ink-2": "#44536A",
    "ink-3": "#55627A",
    "control-line": "#6E7A8A",
    accent: "#F5B700",
    "accent-hover": "#FFC933",
    "unconfirmed-bg": "#EEF0F2",
    "unconfirmed-line": "#6B7480",
    "unconfirmed-ink": "#3D4654",
  } as const;
  ```

  Task 1 menambahkan tujuh kunci pertama; Task 2 menambahkan tiga kunci `unconfirmed-*`. Test memeriksa kesamaan tabel "Token timpaan halaman publik" dan kode, bukan angka tetap.
- `web/app/(public)/layout.tsx` tetap memasang `style={publicThemeStyle}` di pembungkus `data-theme="public"`. Setiap nilai timpaan berbeda dari nilai panel (syarat test yang sudah ada).
- `design-tokens.test.ts`: `docOverrides.size` tidak lagi dikunci 3; nilai Nila yang ditulis keras diganti nilai Arah 2; pasangan wajib "aksen sebagai teks" (`accent`/`page`, `accent`/`surface`, `accent`/`backdrop`, `accent-hover`/`page|surface`, `surface`/`accent`, `surface`/`accent-hover`, batas `accent`/`page|surface`) diganti pasangan wajib Arah 2: `ink`/`accent` dan `ink`/`accent-hover` (teks), batas `ink`/`page` dan `ink`/`surface` (tepi tombol dan fokus), `surface`/`sign` dan `sign-ink-2`/`sign`, `surface`/`route-*` dan batas `route-*`/`page|surface`, dan tiga pasangan `unconfirmed-*`.

### 2.4 Tautan dan penanda fokus (R2.3, R2.4)

- Tautan publik: kelas `text-ink underline underline-offset-4 hover:decoration-2` (di atas papan: `text-surface underline`). `text-accent` dan `hover:text-accent-hover` tidak dipakai lagi di komponen publik.
- `globals.css` mendapat aturan khusus publik:

  ```css
  [data-theme="public"] :focus-visible {
    outline: 3px solid var(--color-ink);
    outline-offset: 2px;
  }
  [data-theme="public"] .on-sign :focus-visible {
    outline-color: var(--color-surface);
  }
  ```

  `.on-sign` dipasang di setiap wadah berlatar `sign` (papan pembuka, papan kamar, bilah WhatsApp, kepala chat, footer). Aturan `:focus-visible` dasar (aksen, 2 px) tetap untuk panel.
- Test baru di Task 1 (`web/tests/public-link-style.test.ts` **[turunan PD11]**): memindai berkas di `components/catalog/` dan `app/(public)/` dan gagal bila menemukan `text-accent`, `hover:text-accent-hover`, atau `bg-accent` yang berpasangan dengan `text-surface`/`text-white` di satu atribut kelas.

### 2.5 Pemakaian aksen sebelum dan sesudah

Daftar dari `grep accent` di `web/components/catalog/` (9 Desember 2026).

| Berkas:baris (sekarang) | Elemen | Sebelum | Sesudah |
| --- | --- | --- | --- |
| `catalog-hero.tsx:43` | tombol pembuka | latar aksen, teks `surface` | latar aksen, teks `ink`, tepi `ink` 2 px, bayangan |
| `catalog-hero.tsx:148` | tautan `"Lihat biaya & aturan kost"` | teks aksen | teks putih bergaris bawah (di atas papan) |
| `ask-manager-link.tsx:29` | tombol `"Tanya pengelola"` | latar aksen, teks `surface` | latar aksen, teks `ink`, tepi `ink`; di katalog mulai `1024 px` tombol garis berlatar `surface` (varian `catalog`, R2.2a, keputusan pemilik repo 10 Desember 2026); di `/biaya-dan-aturan` tetap aksen di semua ukuran |
| `whatsapp-button.tsx:37` | tombol WhatsApp kamar | latar aksen, teks `surface` | latar aksen, teks `ink`, tepi `ink` |
| `chat-widget.tsx:591` | tautan `"Chat pengelola"` di kepala panel | teks aksen | teks putih bergaris bawah (kepala `sign`) |
| `chat-widget.tsx:777` | tombol kirim | latar aksen | latar `ink`, ikon putih (Q1) |
| `chat-widget.tsx:813` | tautan `"Info"` privasi | teks aksen | teks `ink` bergaris bawah |
| `public-faq-link.tsx:24` | tautan ke `/biaya-dan-aturan` | teks aksen | teks `ink` bergaris bawah |
| `public-faq-view.tsx:36` | tautan kembali | teks aksen | teks `ink` bergaris bawah |
| `room-detail-view.tsx:77`, `:93` | tautan kembali dan remah roti | teks aksen | teks `ink` bergaris bawah |
| `site-location.tsx:34` | `"Buka di Google Maps"` | teks aksen | teks `ink` bergaris bawah |
| `globals.css:56` | penanda fokus | garis aksen | publik: garis `ink` 3 px (putih di atas papan); panel tetap |

`room-filter-form.tsx:24`, `:127`, `:138` sudah `ink` (`accent-ink` adalah warna kotak centang, bukan token aksen) dan tidak berubah warnanya.

## 3. Huruf [turunan PD4]

- Dua modul terpisah (direvisi saat Task 3; satu modul berisi kedua pemuat akan membuat setiap pengimpornya membawa kedua huruf):
  - `web/lib/fonts/public-font.ts`: `publicFont = Atkinson_Hyperlegible({ weight: ["400", "700"], subsets: ["latin"], display: "swap", variable: "--font-atkinson" })`;
  - `web/lib/fonts/panel-font.ts`: `panelFont = Plus_Jakarta_Sans(...)` (dipindah dari `web/app/layout.tsx`, opsi tetap).
- `web/app/(public)/layout.tsx` memasang `publicFont.variable` dan kelas `font-public` di pembungkus publik; `globals.css` mendapat `--font-public: var(--font-atkinson, ui-sans-serif), ui-sans-serif, system-ui, sans-serif`, dan `--font-sans` kini `var(--font-plus-jakarta-sans, ui-sans-serif), …` supaya `<body>` tanpa variabel tetap punya huruf sah.
- `web/app/layout.tsx` (akar) tidak memuat huruf apa pun. `web/app/pengelola/layout.tsx` (baru, `display: contents`) memasang `panelFont.variable` dan `font-sans` untuk `/pengelola/masuk` dan seluruh panel.
- Terbukti di Task 3 (Next.js 16.4.6, `.next/server/next-font-manifest.json` dan `fonts.spec.ts`): huruf terpisah per layout. Dua temuan: (1) huruf yang dimuat di `app/error.tsx`, `app/not-found.tsx`, atau `app/global-error.tsx` masuk manifest setiap route, sehingga halaman publik ikut mengunduh Plus Jakarta; karena itu halaman error akar tidak memuat `next/font` dan memakai sans-serif sistem; (2) tautan panel ke katalog melakukan prefetch yang membawa pramuat Atkinson; unduhan spekulatif itu dikecualikan dari R5.3, dan test panel memeriksa pramuat, `@font-face`, dan huruf terpakai halaman itu sendiri.
- Atkinson Hyperlegible hanya punya berat 400 dan 700. Kelas `font-semibold` (600) dan `font-extrabold` (800) di komponen publik diganti `font-bold` (700) supaya browser tidak memalsukan berat; harga dan judul memakai ukuran, bukan berat 800, untuk hierarki.
- Skala huruf publik (HP / Desktop): H1 pembuka 34 / 54 px, H1 kamar 28 / 32 px, judul bagian 26–28 px, harga baris 20 / 24 px, harga detail 30 px, teks isi 16–17 px, keterangan 13–14 px. Ukuran isi naik dari 14–15 px karena Atkinson lebih sempit **[turunan PD12]**.
- Lisensi: diperiksa di Task 3 dari `google/fonts` `ofl/atkinsonhyperlegible/METADATA.pb` dan `OFL.txt`, lalu dicatat di `docs/tampilan.md` "Huruf" dan `docs/testing/public-redesign.md`. Dugaan awal SIL Open Font License 1.1 **[belum terverifikasi]**.

## 4. Status "belum terkonfirmasi" publik [turunan PD3]

- Bentuk dan isi `StatusPill` tidak berubah: `border-[1.5px] border-dashed border-unconfirmed-line bg-unconfirmed-bg text-unconfirmed-ink` dengan ikon info dan teks `"Belum terkonfirmasi"` (`status-pill.test.ts` tetap).
- Halaman publik menimpa tiga token: `unconfirmed-bg` #EEF0F2, `unconfirmed-line` #6B7480, `unconfirmed-ink` #3D4654. Hasilnya pil abu-abu bergaris putus. Kotak "belum terkonfirmasi" lain di halaman kamar (catatan status, `unconfirmed-ask`) ikut berganti karena memakai token yang sama.
- Pembeda dari status lain: tersedia = pil hijau muda tanpa garis + centang; terisi = pil abu-abu gelap terisi + gembok; belum terkonfirmasi = pil abu-abu muda bergaris putus + lingkaran info.
- Panel tetap kuning karena berada di luar pembungkus publik.
- Perbaikan sesudah Task 8 (pemilik repo, 10 Desember 2026): di atas papan `sign`, `StatusPill` mendapat prop `onSign` yang menambah cincin luar 1 px `sign-ink-2` (`ring-1 ring-sign-ink-2`) untuk ketiga status, karena `occupied-bg`/`sign` hanya 1,39 dan `unconfirmed-line`/`sign` 2,80. Batas cincin terhadap papan 9,00. Latar, teks, ikon, dan garis pil tidak berubah; tanpa `onSign` keluarannya sama persis dengan sebelumnya.

## 5. Jalur rumah (R4)

### 5.1 Fungsi murni

`web/lib/catalog.ts` mendapat:

```ts
export type HouseGroupKey = HouseLocation | "unknown";
export type HouseGroup<T> = { house: HouseGroupKey; rooms: T[] };
// Rooms already sorted by sortCatalogRooms; keeps that order inside each house.
// Never drops a room: an empty or unknown houseLocation goes to "unknown", last.
export function groupRoomsByHouse<T extends { houseLocation: unknown }>(rooms: T[]): HouseGroup<T>[];
```

- Urutan kelompok tetap: `front`, `back`, lalu `unknown` (`"Letak belum dicatat"`). Kelompok kosong tidak dikembalikan.
- `houseLocation` wajib di skema form, tetapi pembaca Firestore (`web/lib/server/rooms.ts:546`, `:662`) hanya melakukan cast `as HouseLocation`, jadi dokumen lama bisa membawa nilai kosong atau tak dikenal. Kamar seperti itu masuk `unknown` (R4.8).
- Jumlah kamar keluaran selalu sama dengan masukan.
- Label: `HOUSE_GROUP_LABELS = { front: "Rumah depan", back: "Rumah belakang", unknown: "Letak belum dicatat" }`; baris kamar memakai label yang sama lewat satu fungsi `houseLabel(value)` yang mengembalikan `"Letak belum dicatat"` untuk nilai tak dikenal (bukan `undefined`).
- Kelompok `unknown` memakai tag berlatar `ink-2` dengan teks putih (7,80) dan garis `ink-3` (batas terhadap `page` 5,62, terhadap `surface` 6,15), bukan warna rumah.
- `catalog-rooms.tsx`: `groupRoomsByHouse(sortCatalogRooms(filterPublicRooms(rooms, filter)))`. Saringan `rumah` tetap diterapkan oleh `filterPublicRooms` sebelum pengelompokan, jadi hanya satu jalur yang tersisa saat disaring (kamar `unknown` tidak lolos saringan `rumah`, sama seperti sekarang).
- Test unit: urutan kelompok; urutan di dalam kelompok sama dengan masukan; kelompok kosong dibuang; masukan kosong menghasilkan daftar kosong; kamar dengan `houseLocation` `""`, `null`, `undefined`, dan `"samping"` masuk `unknown` di urutan terakhir; jumlah keluaran sama dengan masukan; tanpa kamar tak dikenal tidak ada kelompok `unknown`. Test render: kelompok `"Letak belum dicatat"` tampil hanya bila ada kamarnya.

### 5.2 Tampilan jalur

```
Rumah depan  3 kamar              <- h3 di dalam tag route-front, teks putih; jumlah ink-2
┃
●─[ baris kamar ]                 <- garis 6 px route-front, penanda bulat bergaris route-front
┃
●─[ baris kamar ]
```

- Setiap jalur adalah `<section aria-labelledby>` dengan `data-testid="route-group"` dan `data-house="front|back"`; garisnya `data-testid="route-line"` (`aria-hidden`).
- Setiap baris tetap menulis letak rumah di baris keterangannya (R4.3), sehingga nama rumah tetap terbaca bila kepala jalur sudah tergulir.

## 6. Wireframe

### 6.1 Katalog HP 360

```
┌──────────────────────────────┐
│[⌂] Kost Umik Susi   [Chat]  │ kepala putih, garis bawah 4 px sign, menempel
├──────────────────────────────┤
│▓ Kost putra dekat           ▓│ papan sign selebar layar (on-sign)
│▓ kampus UPN Surabaya        ▓│ H1 34 px putih
│▓ Cek foto, harga …          ▓│ paragraf sign-ink-2
│▓ [✓] N kamar tersedia       ▓│ piktogram 36 px
│▓ [petir] Listrik termasuk …     ▓│ + tautan putih bergaris bawah
│▓ [*] Ada kamar ber-AC       ▓│
│▓ [⌂⌂] Rumah depan dan …     ▓│
│▓ ┏━━━━━━━━━━━━━━━━━━━━┓     ▓│
└─┃ Lihat kamar tersedia ┃─────┘ tombol aksen kuning, tepi ink, menumpang di tepi papan
  ┗━━━━━━━━━━━━━━━━━━━━┛
 [pemberitahuan simulasi]
 Semua kamar
 Menampilkan N kamar
 Di tiap rumah, kamar tersedia tampil lebih dulu, …
 [≡ Saring kamar        ⌄]
 [Rumah depan] 3 kamar
 ┃ ●─┌────┬─────────────────┐
 ┃   │foto│[CONTOH-01][✓ Ters]│
 ┃   │ 96 │Contoh Standar Sim│
 ┃   │    │Rumah depan, AC, … │
 ┃   │    │Rp750.000 per bulan│
 ┃   ├────┴─────────────────┤
 ┃   │Kasur, Lemari, … dan 2 │
 ┃   └──────────────────────┘
 [Rumah belakang] 3 kamar
 ┃ ●─ …
 [bintang] Paling banyak ditanyakan (panel)
 [pesan] Ada pertanyaan?  [Tanya pengelola](aksen) [Tanya chatbot]   (aksen di HP dan Tablet; garis mulai 1024 px, R2.2a)
 [peta] Lokasi (panel, peta pengganti, Buka di Google Maps)
 [bagikan] Bagikan katalog (QR 80 px, tautan, Salin)
 ▓ footer sign ▓                                  (launcher bulat sign di kanan bawah)
```

(Ikon di wireframe hanya penanda letak; implementasi memakai ikon SVG garis `web/components/ui/icons.tsx`, tanpa emoji.)

- **[turunan PD1]** Piktogram fakta: kotak 36 px berlatar `surface`, ikon garis 20 px `sign`, `aria-hidden`; teks fakta di sebelahnya tetap yang dibaca pembaca layar.
- **[turunan PD2]** Tombol aksen pembuka: `position: absolute`, separuh tingginya di bawah tepi papan; papan memberi `padding-bottom` setinggi separuh tombol dan bagian sesudahnya `margin-top` yang sama, sehingga tidak ada tumpang tindih isi dan tidak ada pergeseran tata letak. Bayangan `0 6px 16px` `ink` 25%.
- **[turunan PD6]** Footer (Q3, disetujui): berlatar `sign`, teks `surface` (13,24) dan `sign-ink-2` (9,00), wadah `.on-sign`; teks tetap `"Harga dan ketersediaan bisa berubah. Pastikan ke pengelola sebelum datang."` dan nama kost. Footer sekarang tanpa tautan; bila ada tautan, kelasnya `text-surface underline` dengan fokus putih. Pasangan `surface`/`sign` dan `sign-ink-2`/`sign` wajib di `design-tokens.test.ts`, dan e2e memeriksa warna terhitung latar dan teks footer (serta setiap tautan di dalamnya bila ada: putih, bergaris bawah).

### 6.2 Baris kamar

- HP: grid `96px 1fr`; foto 96×96 mengisi dua baris; kanan: pelat kode `sign`/putih 15 px + pil status, tipe + `"Simulasi"`, baris keterangan (letak rumah, AC, luas, `"Diperbarui 1 Des"`), harga 20 px + `"per bulan"`; baris bawah selebar kartu: fasilitas (`card-line` di atasnya).
- Tablet dan Desktop: grid `176px 1fr auto`; foto 176×132; tengah: pelat, status, tipe, keterangan, fasilitas; kanan: harga 24 px rata kanan dan teks `"Lihat kamar"` bergaris bawah (tanpa panah).
- Tanggal tersedia (`card-available-from`) dan luas (`card-area`) tetap tampil di baris keterangan dengan aturan yang sama dengan kartu sekarang.
- Seluruh baris satu tautan; hover: garis baris `ink`. Kamar terisi tidak dipudarkan (kontras tetap); statusnya dibaca dari pil.

### 6.3 Katalog Tablet 768

Papan pembuka selebar wadah (maks 960 px), tombol aksen + `"Tanya pengelola"` garis berlatar `surface` menumpang di tepi bawah papan; bilah saringan horizontal; jalur satu kolom; panel `"Paling banyak ditanyakan"` dan `"Ada pertanyaan?"` berdampingan 2 kolom di bawah daftar; pita `"Lokasi"` (3fr) dan `"Bagikan katalog"` (2fr); footer.

### 6.4 Katalog Desktop 1280

```
┌ kepala: [⌂] Kost Umik Susi                    [Tanya chatbot] [Chat pengelola] ┐
┌▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓┐
│▓ Kost putra dekat kampus UPN Surabaya (54 px)  ┃ [✓] N kamar tersedia      ▓│ grid 7:5
│▓ paragraf                                      ┃ [petir] Listrik … + tautan     ▓│
│▓                                               ┃ [*] Ada kamar ber-AC       ▓│
│▓ ┏Lihat kamar tersedia┓ [Tanya pengelola]       ┃ [⌂⌂] Rumah depan dan …     ▓│
└─┗━━━━━━━━━━━━━━━━━━━━┛────────────────────────────────────────────────────────┘
 [pemberitahuan simulasi]
 Semua kamar / Menampilkan N kamar / urutan          │ (kolom samping menempel)
 [Pendingin: Semua|AC|Non-AC] [Rumah: …] [□ KMD] [□ Tersedia] [Terapkan]
 [Rumah depan] ┃ ●─[foto 176 | pelat, status, tipe … | Rp… ]   │ [bintang] Paling banyak …
               ┃ ●─[ … ]                                        │ [pesan] Ada pertanyaan?
 [Rumah belakang] ┃ ●─[ … ]                                     │     [Tanya pengelola]
 ─────────────────────────────────────────────────────────────────────────────
 [peta] Lokasi (3fr, peta 16:7)                     [bagikan] Bagikan katalog (2fr, QR 104 px)
 ▓ footer sign ▓
```

- Wadah maks 1200 px (`px-8`); daftar `minmax(0,8fr)`, kolom samping `minmax(0,4fr)` menempel di bawah kepala.
- Kartu Lokasi tidak lagi berdampingan dengan pembuka (Q2).
- `"Tanya pengelola"` di kolom samping adalah tombol garis berlatar `surface`, bukan aksen (R2.2a): tombol papan pembuka satu-satunya latar aksen katalog Desktop, sehingga kolom samping yang menempel tidak pernah menambah aksen kedua di layar.

### 6.5 Halaman kamar

HP 360:

```
 [‹ Semua kamar]
▓ [Data simulasi …] [Status hunian simulasi.]   ▓ papan sign (on-sign)
▓ ┌───────────┐                                ▓
▓ │ CONTOH-01 │  pelat bergaris putih 30 px    ▓
▓ └───────────┘                                ▓
▓ Contoh Standar                               ▓
▓ Kamar contoh depan (H1 28 px)                ▓
▓ Rp750.000 per bulan (30 px)                  ▓
▓ [✓ Tersedia] Diperbarui 1 Desember 2026      ▓
 [ galeri selebar layar 4:3, titik di atas foto, penghitung ]
 [⌂ Letak: Rumah depan] [* Pendingin: AC] [bak Kamar mandi: Dalam] [Ukuran …]
 [✓] Fasilitas kamar (2 kolom)
 [peta] Lokasi
 [bagikan] Bagikan kamar ini
 Kamar lain yang mirip (baris)
▓ Rp750.000 / per bulan, tersedia   ┏Tanya lewat WhatsApp┓ ▓  bilah sign menempel
```

**[turunan PD7]** Di HP dan Tablet papan kamar dipindah ke atas galeri (sekarang galeri lebih dulu), supaya kode, harga, dan status terbaca tanpa menggulir; galeri tetap dimuat lebih dulu (`priority`) karena foto pertama tetap di layar pertama pada `360x800` (diukur di Task 8; bila tidak, `priority` dipindah dan dicatat).

Desktop 1280: remah roti `"Semua kamar / KODE"`; grid 7:5; kiri: galeri 4:3 + tombol sebelumnya/berikutnya 44 px + thumbnail 4 kolom, `"Fasilitas kamar"` 3 kolom, `"Lokasi"`; kanan menempel: papan `sign` (label simulasi, pelat, tipe, H1, harga, status, tombol aksen `"Tanya kamar ini lewat WhatsApp"` 52 px, tombol garis `sign-ink-2` `"Tanya chatbot soal kamar ini"`), petak fakta 3–4 kolom bertumpuk (piktogram di atas teks), `"Bagikan kamar ini"`. Tablet: urutan HP dengan wadah maks 768 px, galeri 16:10 + thumbnail, petak fakta 3 kolom, Lokasi (3fr) | Bagikan (2fr), bilah menempel.

Perbaikan sesudah verifikasi Task 11 (pemilik repo, 10 Desember 2026; Task 11a, R7.7, R7.8, R6.7):

- Jalur launcher di bawah 1024 px adalah 72 px paling kanan layar (`right-4` + 56 px). Kontrol galeri tidak ditaruh di jalur itu: penghitung `"k / N"` di kiri bawah foto di bawah 1024 px (Desktop tetap kanan bawah), titik indikator tetap di tengah (paling banyak 8 foto, lebar 204 px, ujung kanan x 282 pada 360 px), dan baris thumbnail Tablet selebar wadah dikurangi 64 px sehingga berhenti sebelum launcher. Tombol sebelumnya dan berikutnya Tablet tetap di tengah tinggi foto. Launcher sendiri tidak dipindah. Di Desktop galeri ada di kolom kiri, jauh dari launcher. **[turunan]**
- Judul `"Fasilitas kamar"` (piktogram tempat tidur, `bed`) dan `"Bagikan kamar ini"` (piktogram bagikan) memakai `PanelTitle` seperti `"Lokasi"`, sehingga ketiga kartu halaman kamar sama dengan panel katalog (18 px, kotak `sign` 36 px).
- Footer katalog: `"Kost Umik Susi, <alamat>"`, berpemisah koma seperti PD8.

Perubahan Desktop sesudah laporan Task 12 (pemilik repo, 10 Desember 2026; R7.4, R13.8): di 1024x768 dan 1280x800 kolom kanan menempel (papan, petak fakta, `"Bagikan kamar ini"`) lebih tinggi dari layar, dan pil launcher (±170 × 56 px, kanan bawah) ada di ±162 px paling kanan kolom itu, sehingga petak `"Kamar mandi"` tertutup di layar pertama. Kolom kanan kini hanya papan `sign` (label simulasi, pelat, tipe, H1, harga, status, tombol WhatsApp, tombol chatbot). Kolom kiri: galeri, petak fakta, `"Fasilitas kamar"`, `"Lokasi"`, `"Bagikan kamar ini"`. Kolom kiri tidak pernah berada di jalur launcher (di 1024 px kolom kiri berakhir ±x 579, launcher mulai ±x 830; di 1280 px ±x 721 dan ±x 1086), dan papan berakhir di atas launcher (±525 px di 1024x768, ±632 px di 1280x800; launcher mulai 688 dan 720) **[turunan, diukur dari tangkapan Task 11a; diuji e2e R13.8]**. Kolom kanan yang lebih pendek juga membuat seluruh papan muat di layar saat menempel. Di bawah 1024 px susunan tidak berubah.

```
Desktop 1280 sesudah Task 12a:
 Semua kamar / KODE
 ┌ galeri 4:3 + thumbnail ┐   ▓ papan sign menempel ▓
 │ petak fakta            │   ▓ (data, WA, chatbot) ▓
 │ Fasilitas kamar        │
 │ Lokasi                 │
 └ Bagikan kamar ini      ┘
 Kamar lain yang mirip (selebar halaman)
```

### 6.6 `/biaya-dan-aturan` (baru, belum ada di mockup)

```
 [kepala katalog]
 [‹ Kembali ke katalog kamar]                    tautan ink bergaris bawah
▓ Informasi umum, Kost Umik Susi   (sign-ink-2) ▓ papan sign ringkas
▓ Biaya dan aturan kost (H1)                    ▓
 [Biaya] [Listrik] [Aturan] [Fasilitas] …       navigasi topik: tautan bergaris control-line
                                                44 px, membungkus; menempel di Desktop (kolom kiri)
 ┌─[$] Biaya ────────────────────────────┐      panel surface, kepala piktogram sign
 │ Pertanyaan (bold)                     │
 │ Jawaban                                │
 │ ─────────────                          │
 │ Pertanyaan …                           │
 └────────────────────────────────────────┘
 [catatan terverifikasi]
 ┌─[pesan] Masih ada pertanyaan lain? ───────┐
 │ ┏Tanya pengelola┓  [Lihat semua kamar] │      satu-satunya aksen di layar ini
 └────────────────────────────────────────┘
```

Halaman ini tidak punya footer sekarang dan tetap tanpa footer.

Desktop: navigasi topik di kolom kiri 260 px menempel; panel topik di kanan (maks 70ch). Isi, urutan topik, dan teks tidak berubah. Label `"Informasi umum · Kost Umik Susi"` ditulis ulang tanpa titik tengah menjadi `"Informasi umum, Kost Umik Susi"` **[turunan PD8]**.

### 6.7 Widget chat (baru, belum lengkap di mockup)

```
 HP: layar penuh                        Desktop: 380 × min(560, 100dvh − 120)
┌▓[◯] Tanya chatbot  Chat pengelola [×]▓┐  kepala sign, tautan putih bergaris bawah,
│                                      │  tombol tutup bergaris sign-ink-2 44 px
│ ┌─────────────────────────────┐      │
│ │Halo kak, mau tanya apa …    │      │  gelembung chatbot surface bergaris card-line
│ └─────────────────────────────┘      │
│ [Kamar yang masih tersedia] [Harga…] │  pil bergaris control-line, sudut 6 px, 44 px
│                 ┌──────────────────┐ │
│                 │Berapa harga …    │ │  gelembung pengguna sign, teks putih
│                 └──────────────────┘ │
│ [lencana] jawaban + tautan kamar ink │
├──────────────────────────────────────┤
│ [tulis pertanyaan…          ] [kirim]    │  tombol kirim ink (Q1), 44 px
│ Jangan tulis data pribadi. … Info    │  Info: ink bergaris bawah
└──────────────────────────────────────┘
 Launcher tertutup: sign, tepi putih 2 px; pil "Tanya chatbot" (Desktop) / bulat 56 px (HP, Tablet)
```

Varian tombol WhatsApp di jawaban: `option` = teks `ink` bergaris bawah; `prominent` tetap tombol bergaris `ink` berlatar `surface` seperti sekarang (bukan aksen).

Tombol kirim `ink` dengan ikon putih **[turunan PD9]** (Q1): panel terbuka tidak menambah latar aksen. Bila pemilik memilih kuning, tombol kirim menjadi latar `accent` bertepi `ink` dan e2e "panel chat" kembali menghitung tepat satu aksen.

## 7. Gerak garis jalur [turunan PD13]

```css
@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) {
    .route-line {
      animation: route-line-draw linear both;
      animation-timeline: view();
      animation-range: entry 0% entry 100%;
      transform-origin: top;
    }
  }
}
@keyframes route-line-draw {
  from { transform: scaleY(0.08); }
  to { transform: scaleY(1); }
}
```

- Garis sudah tergambar penuh tanpa animasi (keadaan dasar), jadi browser tanpa dukungan dan pengguna dengan gerak dikurangi melihat garis penuh (R10.2, R10.3).
- Hanya `transform` pada elemen `aria-hidden` yang posisinya `absolute`: tidak ada pergeseran tata letak.
- `.hero-houses`, `@keyframes hero-houses-drift`, dan `hero-houses.tsx` dihapus (Task 4). Elemen ber-`animation-timeline` di halaman hanya `.route-line` (satu per jalur).
- Penanda pemberhentian tidak bergerak.

## 8. Komponen yang disentuh

| Berkas | Perubahan |
| --- | --- |
| `web/lib/public-theme.ts`, `web/app/(public)/layout.tsx` | Timpaan Arah 2, `atkinson.variable`, `font-public` |
| `web/app/globals.css` | token `sign`, `sign-ink-2`, `route-front`, `route-back`; hapus `backdrop`, `.hero-houses`; aturan fokus publik; `.route-line`; `--font-public` |
| `web/app/layout.tsx`, `web/lib/fonts/public-font.ts`, `web/lib/fonts/panel-font.ts`, `web/app/pengelola/layout.tsx` | pemuat huruf dipindah (bagian 3) |
| `catalog-header.tsx` | kepala putih bergaris bawah `sign`, kotak logo `sign` |
| `catalog-hero.tsx`, `hero-houses.tsx` (dihapus) | papan pembuka, fakta berpiktogram, tombol menumpang |
| `web/app/(public)/page.tsx` | grid baru: pembuka, simulasi, daftar + kolom samping, pita, footer; Lokasi keluar dari baris pembuka |
| `catalog-rooms.tsx`, `room-card.tsx` (menjadi baris), `similar-rooms.tsx` | jalur, baris kamar, status memuat di tempat baru |
| `web/lib/catalog.ts` | `groupRoomsByHouse` |
| `room-filter-form.tsx` | bilah horizontal `>= 768 px`, tanpa panel samping |
| `most-asked-rooms.tsx`, `catalog-contact.tsx`, `ask-manager-link.tsx`, `site-location.tsx`, `share-link.tsx`, `share-room.tsx`, `qr-code.tsx` | panel berpiktogram, tautan `ink`, tombol aksen bertepi `ink` |
| `room-detail-view.tsx`, `room-gallery.tsx`, `whatsapp-bar.tsx`, `whatsapp-button.tsx`, `room-status.tsx` | papan kamar, urutan HP, bilah `sign` |
| `public-faq-view.tsx`, `public-faq-link.tsx`, `web/app/(public)/biaya-dan-aturan/page.tsx` | bagian 6.6 |
| `chat-widget.tsx`, `open-chat-button.tsx` | bagian 6.7 |
| `web/app/(public)/kamar/[code]/page.tsx` | tampilan gagal bergaya Arah 2 |
| `web/app/(public)/kamar/[code]/not-found.tsx` (baru, Task 8), `web/lib/not-found-text.ts` (baru) | tampilan "tidak ditemukan" halaman kamar di dalam pembungkus publik, bergaya Arah 2 (R7.6), dengan kata-kata yang sama dengan `app/not-found.tsx`; halaman tidak ditemukan akar untuk URL lain tetap teal (K6) |
| `web/components/ui/icons.tsx` | ikon garis baru bila perlu: petir (listrik), kepingan salju (AC), dua rumah, bak mandi, bintang, penggaris (ukuran kamar, Task 8); tanpa emoji |

Tidak disentuh: `web/components/ui/status-pill.tsx` (bentuk tetap; satu-satunya tambahan adalah prop `onSign` untuk pil di atas papan, atas permintaan pemilik repo 10 Desember 2026, bagian 4), `web/lib/room-filter.ts` (perilaku tetap), modul server, route API, `web/app/pengelola/**` kecuali pemasangan variabel huruf panel (bagian 3).

## 9. Penanganan error dan jalur cadangan

| Keadaan | Perilaku |
| --- | --- |
| Data kamar gagal dibaca | Papan pembuka tampil tanpa butir jumlah kamar, tombol `"Lihat semua kamar"` (R1.9); pesan gagal di tempat daftar. |
| Profil kost gagal dibaca | H1 umum, butir listrik tidak tampil (`public-refresh` R1.3). |
| Saringan tanpa hasil | Jalur kosong tidak dirender; keadaan kosong saringan yang ada (R4.6). |
| FAQ gagal atau kosong | Keadaan yang ada, gaya Arah 2 (R8.5). |
| `ML_BASE_URL` kosong atau `kost-ml` mati | Launcher dan tombol chatbot tidak dirender; katalog, halaman kamar, dan FAQ tetap lengkap. |
| JavaScript mati | Semua isi tetap tampil (render server); saringan tetap form GET; garis jalur tergambar penuh. |
| Berkas huruf gagal dimuat | Huruf sistem (`display: "swap"`). |
| Browser tanpa `animation-timeline` | Garis jalur diam, penuh. |

## 10. Strategi uji

- **Unit (Vitest):**
  - `design-tokens.test.ts`: tabel timpaan sama dengan `PUBLIC_THEME_OVERRIDES`; token bersama baru di "Token warna" sama dengan `@theme`; setiap pasangan publik memenuhi minimum dan kontras hitungannya benar; pasangan wajib Arah 2 ada (bagian 2.3); `backdrop` hilang dari keduanya di Task 4.
  - `public-link-style.test.ts` (baru): tidak ada `text-accent`, `hover:text-accent-hover`, atau teks putih di atas `bg-accent` di komponen publik (R2.7).
  - `catalog.test.ts` (atau berkas yang sudah menguji `sortCatalogRooms`): `groupRoomsByHouse`.
  - `catalog-hero.test.ts`: H1, fakta, satu tombol, tujuan tombol, tanpa SVG rumah; tetap tanpa `Suspense` dan tanpa ruang cadangan.
  - `room-card.test.ts`: pernyataan pelat menembus foto diganti anatomi baris (pelat, status, tipe, keterangan dengan letak rumah, harga `ink`, fasilitas, luas, tanggal tersedia).
  - `catalog-loading.test.ts`, `most-asked-view.test.ts`, `catalog-static.test.ts`: kelas tata letak disesuaikan; syarat yang diuji tetap (tinggi status memuat, bilah menempel tanpa `fixed`, titik galeri `24 × 44`).
  - `site-icon.test.ts` tetap (ikon situs tetap teal, membaca token bersama).
- **E2E (Playwright), padanan yang diuji (R12.4):**

  | Diuji sekarang | Sesudah rombakan |
  | --- | --- |
  | Latar publik Kapur, aksen Nila, tautan dan fokus Nila (`public-refresh.spec.ts`) | Latar #F3F5F4, `--color-accent` #F5B700, tautan berwarna `ink` bergaris bawah, fokus garis `ink` (putih di atas papan); panel `"Tambah kamar"` tetap teal |
  | Satu aksen per layar di 5 ukuran, 3 halaman; panel chat tepat satu aksen `Kirim` | Tetap ≤ 1 per layar; panel chat terbuka 0 latar aksen (Q1) |
  | Harga, `"Terapkan"`, segmen terpilih, harga kamar, bilah WA, launcher, ikon kepala chat berwarna `ink` lama | Warna `ink` Arah 2 (#13243B) atau `sign` sesuai bagian 2.1 |
  | Pembuka: mirror test 360, HTML pertama, JS mati, tinggi tanpa ruang kosong, geometri teks vs SVG rumah, Lokasi segaris pembuka | Mirror test 360, HTML pertama, JS mati, tinggi tanpa ruang kosong; tombol aksen menumpang di tepi papan; geometri SVG dan Lokasi dihapus bersama elemennya |
  | Gerak SVG rumah: nama animasi, tepat satu `animation-timeline`, reduced-motion | Gerak `.route-line`: nama `route-line-draw`, hanya `.route-line` yang ber-`animation-timeline`, `none` saat reduced-motion, garis penuh saat reduced-motion |
  | Kolom kartu 1/2/2/3/3, panel samping saringan 260–280 px, Lokasi segaris pembuka, kartu Ask dan Share sama tinggi | Jalur satu kolom di semua ukuran; bilah saringan horizontal `>= 768`; kolom samping menempel `>= 1024`; urutan bagian HP; pita Lokasi/Bagikan |
  | Kartu: foto 190 px HP / 4:3, pelat menembus tepi foto | Baris: foto 96 px HP / 176×132 `>= 768`; pelat di dalam baris; nama rumah di kepala jalur dan di baris |
  | Saringan `rumah` (`room-filter.spec.ts`) | Tetap, ditambah: hanya satu `route-group` dengan `data-house` yang sesuai |
  | Halaman kamar: rel menempel, bilah WA menempel, satu `wa.me`, galeri 270 / 16:10 / 4:3, launcher tidak menutupi tombol | Tetap; papan kamar sebelum galeri di HP; bilah `sign` |
  | `/biaya-dan-aturan`: navigasi topik, entri, blok tanya, teks `"Informasi umum · "` | Tetap; teks menjadi `"Informasi umum, "` |
  | Huruf Plus Jakarta dari `/_next/static/media`, tanpa host Google | Publik: Atkinson dari `/_next/static/media`, 0 berkas Plus Jakarta; panel: Plus Jakarta, 0 berkas Atkinson; tanpa host Google di keduanya |
  | Status belum terkonfirmasi (warna tidak diuji terhitung) | Baru: warna terhitung pil publik #EEF0F2 / #3D4654 dengan garis putus; panel tetap kuning |
  | Target sentuh 44 px, lebar 360, chat 380 px / layar penuh | Tetap |

  `data-testid` dipertahankan bila elemennya masih ada (`room-card` tetap dipasang pada baris, `card-code`, `card-price`, `card-facts`, `card-facilities`, `hero-*` kecuali `hero-houses`). Baru: `route-group`, `route-line`. Dihapus: `hero-houses`.
- **Gerbang per task:** `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, `npm run test:e2e`; log di `F:\kost-scratch\`.
- **Percobaan negatif:** (1) `public-link-style.test.ts`: salin satu komponen ke scratchpad, kembalikan satu tautan ke `text-accent`, test harus gagal, pulihkan dan cocokkan hash; (2) e2e satu aksen per layar: ubah tombol kirim chat ke `bg-accent`, test harus gagal, pulihkan.
- **Lighthouse:** bagian 1 `docs/testing/lighthouse.md`, 3 putaran per halaman per mode, `/` dengan profil kosong dan `putra` + `termasuk`, plus 10 putaran HP `/` untuk CLS; dibanding bagian 8; laporan di `F:\kost-scratch\lighthouse\public-redesign\`.
- **`/web-design-guidelines`:** dijalankan pada berkas komponen publik yang berubah sesudah Task 11; temuan Title Case dilewati; temuan lain dilaporkan per `file:line` di `docs/testing/public-redesign.md` dan ke pemilik repo sebelum spec ditutup. Perbaikan atas temuan dikerjakan hanya sesudah persetujuan pemilik.
- **Pemeriksaan visual:** 13 tangkapan layar dibaca satu per satu.
- **Penyelidikan test goyah `responsive-public.spec.ts:541` (R12.9, Task 12) [turunan]:** test dijalankan ulang dengan `--trace on --repeat-each` sampai gagal, lalu jejak Playwright dibaca untuk melihat urutan klik `header-chatbot-button` terhadap selesainya hidrasi (pemasangan pendengar klik dan `useEffect` mount widget); bila jejak belum cukup, pesan `console` dan sebuah penanda siap di halaman dicatat di run penyelidikan saja. Timeout dan retry tidak dinaikkan. Bila penyebabnya klik sebelum hidrasi yang hilang, perbaikan perilaku (misalnya tombol nonaktif dengan keterangan sampai widget siap, atau klik yang diantrekan) diusulkan ke pemilik repo dan baru dikerjakan sesudah disetujui.

## 11. Pertentangan mockup dengan repo

- Mockup memuat huruf dari Google Fonts; implementasi memakai `next/font/google` sehingga berkas disajikan dari `kost-web` (R5.2).
- Mockup tidak menghitung `"Paling banyak ditanyakan"` berisi data; implementasi memakai komponen yang ada beserta keadaan memuat, kosong, dan gagalnya.
- Mockup memakai berat 400/700 saja; implementasi menyesuaikan kelas `font-semibold`/`font-extrabold` (bagian 3).
- Mockup tidak punya halaman `/biaya-dan-aturan` dan widget chat lengkap; keduanya dirancang di bagian 6.6 dan 6.7.

## 12. Risiko dan keterbatasan

- **Keterbatasan diterima (Keputusan K6):** poster A4, kartu bagikan dari panel, ikon situs, dan halaman error akar tetap teal; panel, poster, dan kartu bagikan tetap Plus Jakarta Sans, halaman error akar kini sans-serif sistem (bagian 3). Calon penghuni yang memindai QR poster melihat bingkai teal di kertas lalu papan biru di katalog.
- `body` di luar pembungkus publik tetap berlatar `page` panel; hanya terlihat saat tarik-lebih.
- Perubahan pemuat huruf menyentuh layout panel. Risiko: panel kehilangan pramuat atau berganti huruf. Dicegah oleh e2e `fonts.spec.ts` untuk `/pengelola/masuk` dan `/pengelola/kamar` (Plus Jakarta tetap).
- Kolom samping menempel di Desktop bisa lebih tinggi dari layar bila `"Paling banyak ditanyakan"` berisi banyak kamar; batasnya tetap lima kamar seperti sekarang, dan bila lebih tinggi dari layar, kolom tidak menempel (`align-self:start`, menempel hanya bila muat) **[turunan PD5]**.
- Huruf baru dan susunan baru bisa menggeser skor Lighthouse; diukur ulang dan dilaporkan (R12.5, R12.6).
- Kuning bertepi tinta dengan bayangan bisa terlihat ramai di papan biru; diperiksa lewat tangkapan layar.
- Launcher chat tetap mengambang (`fixed`). Baris selebar halaman di bawah area dua kolom halaman kamar (`"Kamar lain yang mirip"`) dan baris katalog melintas di bawah launcher saat digulir; hanya layar pertama dan area dua kolom halaman kamar yang dijaga (R7.7, R13.8).

## 13. Perbaikan sesudah laporan Task 12 (R13, R6.1, R7.4)

- **Klik yang diantrekan (R13.1).** Modul klien `web/lib/chat-open-request.ts` (tanpa React) menyimpan dua nilai di memori tab: `ready` dan `pending`.
  - `requestChatOpen()` dipakai `OpenChatButton`: bila widget siap, ia mengirim `OPEN_CHATBOT_EVENT` seperti sebelumnya; bila belum, ia hanya menyetel `pending = true`. Nilai boolean, jadi beberapa tekanan sebelum siap menjadi satu pembukaan.
  - `ChatWidget` memasang listener lebih dulu, lalu memanggil `markChatReady()`, yang mengosongkan `pending` dan, bila ada permintaan, mengirim `OPEN_CHATBOT_EVENT` ke listener itu, sehingga panel dibuka lewat jalur yang sama dengan klik biasa (tanpa `setState` langsung di effect, aturan `react-hooks/set-state-in-effect`). Saat dilepas, listener dicabut dan `markChatNotReady()` dipanggil.
  - `openPanel` idempoten (`setIsOpen(true)`; pemanasan punya penjaga interval), jadi panel tidak terbuka dua kali.
  - Bila chatbot nonaktif, `OpenChatButton` tidak dirender (R9.6), jadi tidak ada permintaan yang tertinggal.
  - Di `/` widget berada di batas Suspense sendiri sesudah `</footer>`, jadi tombol kepala dan tombol `"Ada pertanyaan?"` bisa tampil lebih dulu dari widget. Di `/kamar/{code}` widget dirender di batas yang sama dengan tombol chatbot kamar, jadi keduanya terpasang dalam satu commit React; antrean tetap berlaku di sana, tetapi celahnya praktis nol.
- **Galeri dan kurangi gerak (R13.2).** `scrollToIndex` memakai `behavior: "auto"` bila `matchMedia("(prefers-reduced-motion: reduce)")` cocok, selain itu `"smooth"`. Gulir jari tetap gulir biasa.
- **Jawaban diumumkan (R13.3).** Panel memuat satu `<p aria-live="polite" aria-atomic="true">` `sr-only` (`chat-live-region`) yang selalu ada selama panel terbuka; isinya teks jawaban chatbot terakhir. Daftar pesan sendiri tidak diberi `aria-live`, supaya pesan pengguna dan pil tidak ikut dibacakan. Galat tetap `role="alert"`.
- **Fokus tidak tertutup (R13.4).** `globals.css` memberi `html` `scroll-padding-top` di bawah 768 px bila halaman publik (kepala menempel) dan `scroll-padding-bottom` di bawah 1024 px bila halaman memuat bilah WhatsApp, masing-masing setinggi elemen menempel ditambah ruang (`80 px` atas, `96 px` bawah). Chromium memakai `scroll-padding` untuk gulir fokus (test R13.4 lulus), jadi cadangan `focusin` tidak dipakai. Supaya jangkar katalog tidak bergeser dua kali di HP, `scroll-mt-20` di `catalog-contact.tsx`, `catalog-rooms.tsx`, `public-faq-view.tsx`, dan `site-location.tsx` menjadi `md:scroll-mt-20` (perilaku mulai 768 px tidak berubah).
- **Daftar pesan (R13.5).** Kelas `overscroll-contain` pada wadah pesan yang bergulir.
- **Tautan lewati (R13.6).** `app/(public)/layout.tsx` merender `<a href="#isi-utama">Lewati ke isi utama</a>` sebagai elemen pertama: `sr-only` sampai difokus, lalu tampil di kiri atas (`surface`, teks `ink` bergaris bawah, tinggi minimal 44 px, di atas kepala). Setiap `<main>` publik ber-`id="isi-utama"` dan `tabIndex={-1}`, sehingga fokus pindah ke sana.
- **Temuan kecil (R13.7).** `textarea` chat `name="message"` dan `autoComplete="off"`; nama kost di tautan merek bergaris bawah saat hover; `viewport.themeColor` `#FFFFFF` (latar kepala `surface`) diekspor dari layout publik saja; CSS publik `touch-action: manipulation` pada tautan dan kontrol, `-webkit-tap-highlight-color: rgb(18 48 87 / 0.15)` (`sign` 15%).
- **Baris kamar (R6.1).** `"Tipe, Nama"` dengan koma.
- **Uji:**
  - Unit: `chat-open-request.test.ts` (antrean, satu pembukaan, kirim event sesudah siap); `skip-link.test.ts`: tautan lewati elemen pertama layout publik, setiap `<main>` publik ber-`id="isi-utama"` dan `tabIndex={-1}`, `themeColor` hanya di layout publik; `room-card.test.ts` koma.
  - E2E: tombol chatbot ditekan tiga kali sebelum widget siap membuka panel sekali dengan satu pemanasan, untuk ketiga tombol. Chunk JS tidak bisa ditahan karena tombol dan widget berbagi chunk, jadi di `/` test menahan batas Suspense widget: dokumen dicegat lewat `page.route`, panggilan `$RC` untuk batas sesudah `</footer>` diganti fungsi yang dipanggil test, dan skrip `/__e2e-hold-parser.js` yang ditahan disisipkan sebelum `</body>` supaya React tidak menampilkan batas tertunda saat DOMContentLoaded. Di halaman kamar (widget satu batas dengan tombol) test menekan tombol tiga kali tepat saat tombol muncul (MutationObserver); `:615` dan test baru diulang 20 kali; galeri mencatat `behavior` `scrollTo` dengan dan tanpa reduced-motion; wilayah `aria-live` berisi jawaban; Tab di 360x800 dan 768x1024 pada tiga halaman tanpa elemen fokus tertutup; `overscroll-behavior` terhitung; tautan lewati; nilai kecil R13.7; pengaman launcher Desktop halaman kamar tiap 40 px gulir di 1024x768 dan 1280x800.
  - Percobaan negatif dengan salinan berkas lama untuk antrean klik, pengaman Desktop, dan `scroll-padding`.
