# Design — public-figma-v4

> **Status:** disetujui pemilik repo 10 Desember 2026 bersama `requirements.md` dan `tasks.md`; Q1–Q13 memakai usulan bawaan. Rincian bertanda **[turunan FVn]** ikut disetujui; layar bertanda **[asumsi, menunggu frame Figma]** tetap menunggu frame Figma yang disetujui pemilik repo.
>
> **Data asli:** contoh di berkas ini memakai `CONTOH-0x`, `Rp[HARGA]`, dan `[ALAMAT KOST]`. Teks desain Figma tidak disalin; yang dikutip hanya nama lapisan, ukuran, warna, dan label antarmuka umum.

## 1. Sumber Figma

File `v7vCY4ltGngOpNmjpXhWK8`, dibaca 10 Desember 2026 lewat Figma MCP (`get_variable_defs`, `get_metadata`, `get_design_context`, `get_screenshot`). Tidak ada yang ditulis ke Figma. Node `27:114` (panel), `0:1`, `11:13`, `1:2`, dan `1:5` diabaikan.

| Kanvas | Frame | Node yang dibaca |
| --- | --- | --- |
| `22:39` Fondasi | `22:42` "v4 · Fondasi & komponen" | variabel, metadata, `22:106`, `22:155` `v4/Tombol` (8 varian), `22:171` `v4/Status` (3), `22:176` `v4/Chip` (2) |
| `22:40` HP 360 | `24:3` Beranda (360 × 3.437) | metadata; `24:4` Kepala, `24:20` Banner & cari, `24:94` Kartu kamar, `24:182` Status kamar, `24:250` Kenapa di sini, `24:284` Lokasi, `24:310` Tanya-jawab, `24:332` Ajakan survei, `24:349` Kaki, `24:359` Bilah bawah |
| `22:40` HP 360 | `25:125` Halaman kamar (360 × 1.398) | metadata; `25:126` Galeri, `25:141` Lembar isi, `25:267` Bilah bawah |
| `22:41` Desktop 1280 | `25:284` Beranda (1280 × 2.934) | metadata; `25:285` Navigasi, `25:315` Banner biru, `25:346` Kartu cari, `25:402` Kartu kamar + Info kosong, `25:716` Kaki |
| `45:2` Chatbot | `45:6` Komponen chat | `45:8` Pil saran, `45:40` Lencana jawaban (5 varian), `45:56` Peluncur (HP, Desktop, Tutup) |
| `45:2` Chatbot | HP 360 × 800 | `45:57` Pembuka, `45:102` Percakapan, `46:57` Perlu pengelola & memuat, `46:144` Cadangan & batas |
| `45:2` Chatbot | Desktop 1280 × 800 | `46:211` Chat terbuka (tangkapan), `46:554` Peluncur tertutup (tangkapan) |

Deskripsi komponen di Figma yang menjadi aturan:

- `Chat/Pil saran`: paling banyak 4 pil, hanya di bawah jawaban terakhir (sama dengan perilaku sekarang).
- `Chat/Lencana jawaban`: lencana di atas jawaban bot sesuai `replyType` (sama dengan `chatReplyBadge`).
- `Chat/Peluncur`: tombol mengambang kanan bawah; di HP berada di atas bilah yang menempel.

Ketidaksesuaian Figma yang dikoreksi di spec ini:

| Figma | Koreksi | Kriteria |
| --- | --- | --- |
| Petak kode "Status 20 kamar" HP 50 × 40, tombol Sedang 40 px, ikon FAQ 28 px, pil saran 38 px, tutup chat 36 px | Target minimal 44 px; untuk FAQ seluruh baris `<summary>` | R2.5, R11.2, R15.5 |
| Teks `#2563EB` di atas `#E8EFFE` (4,48:1) | Teks di atas biru-muda memakai `#1D4ED8` | R3.2 |
| Subjudul kepala chat putih 85% (4,20:1) | Putih penuh | R3.3 |
| Garis kolom tulis dan pil `#E2E8F0` (1,23:1); pemilih "Cari kamar" tanpa garis (1,07:1) | Garis `kontrol` `#7B8AA3` | R3.4 |
| "/bln" terpotong di bilah bawah Beranda 360 | Harga dan satuan tidak terpotong; tombol menyusut ke ukuran Sedang 44 px bila perlu | R6.3 |
| Gelembung sapaan terpotong di `45:57` | Gelembung membungkus | R15.4 |
| Legenda "Belum" | "Belum terkonfirmasi" | R9.4 |
| Layar pertama desktop: tiga tombol biru terisi; Beranda HP: tombol "Cari kamar", "Tanya" per kartu, dan bilah bawah terisi bersamaan | Pemetaan tombol bagian 5 | R2.2 |
| Tombol kirim nonaktif abu 50% saat kosong; kolom tulis nonaktif setelah batas | Tidak dinonaktifkan (Q9, Q10) | R15.9, R15.11 |
| Petak status hanya dibedakan warna | Ditambah ikon dan teks pembaca layar | R9.3 |

## 2. Token

### 2.1 Token v4 dan pemetaannya ke kode

Nama token kode tetap bahasa Inggris. Token yang sudah ada ditimpa lewat `PUBLIC_THEME_OVERRIDES`; token baru ditambahkan ke `@theme` di `globals.css` sebagai token bersama khusus publik (seperti `sign` sekarang), tidak dipakai panel.

| Variabel Figma | Nilai | Token kode | Jenis |
| --- | --- | --- | --- |
| `v4/latar` | #F4F7FE | `page` | timpaan |
| `v4/putih` | #FFFFFF | `surface` | sama dengan nilai bersama |
| `v4/garis` | #E2E8F0 | `card-line` | timpaan (hiasan saja) |
| `v4/kontrol` | #7B8AA3 | `control-line` | timpaan |
| `v4/tinta` | #0F172A | `ink` | timpaan |
| `v4/tinta-2` | #475569 | `ink-2` | timpaan |
| `v4/tinta-3` | #5A6A80 | `ink-3` | timpaan |
| `v4/kuning` | #FFC83D | `accent` | timpaan |
| — | #FFD466 **[turunan FV7]** | `accent-hover` | timpaan |
| `v4/biru` | #2563EB | `primary` | baru |
| `v4/biru-tekan` | #1D4ED8 | `primary-strong` | baru (hover, tekan, teks di atas biru-muda) |
| `v4/biru-muda` | #E8EFFE | `primary-soft` | baru |
| `v4/navy` | #0F1E4A | `navy` | baru (kaki, tombol tutup peluncur) |
| `v4/foto` | #D6E2F5 | `photo` | baru (foto pengganti, pratinjau peta) |
| `v4/foto-tinta` | #3B4A63 | `photo-ink` | baru |
| `v4/tersedia-bg` / `v4/tersedia` | #DCFCE7 / #166534 | `available-bg` / `available-ink` | timpaan |
| `v4/terisi-bg` / `v4/terisi` | #E2E8F0 / #334155 | `occupied-soft-bg` / `occupied-soft-ink` | timpaan |
| `v4/belum-bg` / `v4/belum` / `v4/belum-garis` | #FFF7E6 / #92400E / #B45309 | `unconfirmed-bg` / `unconfirmed-ink` / `unconfirmed-line` | timpaan |
| — | #FAD699 | — | tidak dipakai; tepi kartu batas memakai `unconfirmed-line` 1 px **[turunan FV8]** |

Sesudah semua layar pindah, token `sign`, `sign-ink-2`, `route-front`, dan `route-back` serta kelas `.on-sign` dan `.route-line` dihapus dari `globals.css`, `docs/tampilan.md`, dan `design-tokens.test.ts`. Panel tidak memakai keempat token itu.

Warna status publik kini berbeda dari `public-redesign` R3 (abu-abu). Belum terkonfirmasi menjadi krem-oranye bergaris putus, berbeda dari kuning aksen #FFC83D (latar #FFF7E6 jauh lebih pucat, teks #92400E, ikon info). Kelas `StatusPill` tetap; panel tetap memakai nilai bersamanya.

### 2.2 Bayangan, sudut, dan jarak

| Figma | Nilai | Pemakaian |
| --- | --- | --- |
| bayangan kartu HP | `0 8px 24px rgba(38,69,153,0.08)` | kartu, tombol ikon putih di kepala dan galeri |
| bayangan kartu desktop | `0 10px 30px rgba(38,69,153,0.08)` | kartu desktop, kartu banner |
| bayangan bilah bawah | `0 -6px 20px rgba(38,69,153,0.12)` | bilah bawah menempel |
| bayangan peluncur | `0 8px 10px rgba(15,31,74,0.28)` | peluncur |
| sudut | 12 tombol dan bidang isian; 16 kartu kecil dan foto; 20 kartu HP; 24 banner HP dan kartu desktop; 28 lembar isi halaman kamar; 32 banner desktop; 999 pil | semua |

Nilai ini dicatat sebagai token Tailwind publik di `globals.css` (`--shadow-card`, `--shadow-card-lg`, `--shadow-bar`, `--shadow-launcher`) **[turunan FV7]**.

## 3. Tabel kontras

Hitungan WCAG 2.x (luminans relatif sRGB), dijalankan 10 Desember 2026. Minimum: teks 4,5:1, batas komponen 3:1. Tabel ini menjadi "Pasangan warna halaman publik" di `docs/tampilan.md` dan dibaca `design-tokens.test.ts`.

### 3.1 Teks

| Teks | Latar | Kontras | Hasil | Pemakaian |
| --- | --- | --- | --- | --- |
| putih | biru #2563EB | 5,17 | lulus | tombol Biru, banner, kepala chat, gelembung pengunjung |
| putih | biru-tekan #1D4ED8 | 6,70 | lulus | tombol Biru saat hover/tekan |
| biru #2563EB | putih | 5,17 | lulus | harga, tombol Garis, tautan mandiri |
| biru #2563EB | latar #F4F7FE | 4,82 | lulus | harga di kartu terkait chat |
| biru #2563EB | biru-muda #E8EFFE | 4,48 | **gagal** | tidak dipakai |
| biru-tekan #1D4ED8 | biru-muda #E8EFFE | 5,81 | lulus | tombol Lembut, chip kartu, lencana cadangan/klarifikasi, catatan info |
| biru-tekan #1D4ED8 | putih | 6,70 | lulus | pil saran |
| biru-tekan #1D4ED8 | latar #F4F7FE | 6,25 | lulus | — |
| tinta #0F172A | putih | 17,85 | lulus | judul, isi |
| tinta #0F172A | latar #F4F7FE | 16,65 | lulus | isi di bidang latar |
| tinta #0F172A | kuning #FFC83D | 11,55 | lulus | tombol Kuning, pil banner |
| tinta-2 #475569 | putih | 7,58 | lulus | teks kedua |
| tinta-2 #475569 | latar #F4F7FE | 7,07 | lulus | chip fasilitas halaman kamar |
| tinta-2 #475569 | belum-bg #FFF7E6 | 7,11 | lulus | isi kartu batas chat |
| tinta-3 #5A6A80 | putih | 5,51 | lulus | keterangan, placeholder |
| tinta-3 #5A6A80 | latar #F4F7FE | 5,14 | lulus | placeholder kolom tulis |
| tinta-3 #5A6A80 | biru-muda #E8EFFE | 4,78 | lulus | — |
| tinta-3 #5A6A80 | garis #E2E8F0 | 4,47 | **gagal** | tidak dipakai |
| tersedia #166534 | tersedia-bg #DCFCE7 | 6,49 | lulus | pil dan petak tersedia |
| terisi #334155 | terisi-bg #E2E8F0 | 8,40 | lulus | pil dan petak terisi, lencana info belum tersedia/di luar topik |
| belum #92400E | belum-bg #FFF7E6 | 6,65 | lulus | pil dan petak belum terkonfirmasi, lencana perlu pengelola, judul kartu batas |
| foto-tinta #3B4A63 | foto #D6E2F5 | 6,85 | lulus | teks foto pengganti |
| putih | navy #0F1E4A | 16,09 | lulus | kaki |
| biru-muda #E8EFFE | navy #0F1E4A | 13,95 | lulus | tautan dan keterangan kaki |
| putih 85% | biru #2563EB | 4,20 | **gagal** | diganti putih penuh (R3.3) |

### 3.2 Batas komponen

| Batas | Terhadap | Kontras | Hasil | Pemakaian |
| --- | --- | --- | --- | --- |
| biru #2563EB | putih | 5,17 | lulus | tombol Garis, kolom tulis saat fokus |
| kontrol #7B8AA3 | putih | 3,50 | lulus | kolom tulis, pemilih, pil saran |
| kontrol #7B8AA3 | latar #F4F7FE | 3,26 | lulus | pemilih "Cari kamar", pil di panel chat |
| belum-garis #B45309 | belum-bg #FFF7E6 | 4,71 | lulus | garis putus status |
| belum-garis #B45309 | putih | 5,02 | lulus | garis putus di atas kartu |
| belum-garis #B45309 | latar #F4F7FE | 4,68 | lulus | — |
| tersedia #166534 | putih | 7,13 | lulus | garis petak tersedia |
| kuning #FFC83D | biru #2563EB | 3,34 | lulus | tombol Kuning dan pil di atas banner |
| ikon putih | lapis putih 18% di atas biru | 3,76 | lulus | ikon tutup kepala chat |
| biru #2563EB (kotak logo) | navy #0F1E4A | 3,11 | lulus | logo di kaki |
| tinta #0F172A (fokus) | putih / latar | 17,85 / 16,65 | lulus | penanda fokus |
| putih (fokus) | biru / navy | 5,17 / 16,09 | lulus | penanda fokus di atas biru dan navy |
| garis #E2E8F0 | putih / latar | 1,23 / 1,15 | **gagal** | hanya garis kartu (hiasan), tidak untuk kontrol |
| latar #F4F7FE | putih | 1,07 | **gagal** | bidang pemilih diberi garis `kontrol` |
| kuning #FFC83D | putih / latar | 1,55 / 1,44 | **gagal** | tombol Kuning di atas putih wajib bertepi tinta 2 px |
| kontrol 50% | putih | 1,74 | **gagal** | tombol kirim nonaktif Figma tidak dipakai (Q9) |

Hiasan yang tidak wajib 3:1 (`docs/tampilan.md` "Pengecualian"): garis kartu, latar petak terisi/tersedia terhadap putih (1,23 / 1,10; petak dikenali dari teks dan ikon), tepi kartu batas chat, lingkaran dekoratif banner.

## 4. Huruf dan tombol

### 4.1 Huruf

- `web/lib/fonts/public-font.ts`: `Poppins` dari `next/font/google`, `weight: ["400", "500", "600", "700"]`, `subsets: ["latin"]`, `display: "swap"`, `variable: "--font-poppins"`. `globals.css`: `--font-public: var(--font-poppins, ui-sans-serif), ui-sans-serif, system-ui, sans-serif`. Layout publik tetap memasang `publicFont.variable` dan `font-public`.
- Skala dari variabel Figma (ukuran/tinggi baris px, jarak huruf):

| Gaya | Berat | Ukuran | Pemakaian |
| --- | --- | --- | --- |
| Display desktop | 700 | 48/58, -1 | H1 banner `>= 1024` |
| Display | 700 | 30/38, -0,6 | H1 banner HP, H1 halaman kamar |
| Judul 1 | 600 | 22/30, -0,3 | judul bagian desktop, judul kartu desktop |
| Judul 2 | 600 | 18/26, -0,2 | judul bagian HP, judul kartu |
| Judul 3 | 600 | 15/22 | nama kost, judul kartu fakta, judul chat |
| Isi | 400 | 15/24 | paragraf, gelembung chat |
| Isi kecil | 400 | 13/20 | keterangan |
| Label | 500 | 13/18 | label pemilih, pil saran, chip |
| Tombol | 600 | 14/20 | tombol |
| Harga | 700 | 20/28, -0,2 | harga |
| Pil status | 500 | 12/16, 0,2 | pil status publik (keputusan pemilik repo 10 Desember 2026: menyimpang dari "Mikro" Figma `v4/Status` supaya sesuai aturan "keterangan 12–13 px" di `docs/tampilan.md`; padding Figma tetap) |
| Mikro | 500 | 11/16, 0,2 | lencana, keterangan kecil |

- Teks 11 px hanya untuk label pendek (lencana, keterangan). Pil status publik 12 px (baris "Pil status"). Paragraf minimal 13 px.
- Risiko: empat berkas huruf (sekitar 4 × 8–10 KB latin woff2) dibanding dua berkas Atkinson. Keempat berat di-*preload* oleh `next/font` **[turunan FV9, direvisi 10 Desember 2026 di Task 2]**: rencana awal (hanya 400 dan 600 di-*preload*) tidak bisa dengan satu pemanggilan `next/font`, karena `preload` berlaku untuk seluruh pemanggilan, sedangkan dua pemanggilan menghasilkan dua keluarga huruf berbeda sehingga berat dari pemanggilan kedua tidak dipakai oleh `font-family` yang sama. Dampaknya diukur di Task 20 (Lighthouse); bila skor turun, penyebabnya dilaporkan ke pemilik repo.

### 4.2 Varian tombol (`v4/Tombol`)

Komponen bersama baru `web/components/catalog/public-button.ts` (fungsi kelas, bukan pustaka) **[turunan FV10]**:

| Varian | Latar | Teks/ikon | Garis | Hover |
| --- | --- | --- | --- | --- |
| Biru | `primary` | putih | — | `primary-strong` |
| Garis | `surface` | `primary` | 1,5 px `primary` | latar `primary-soft` |
| Kuning | `accent` | `ink` | 2 px `ink` bila di atas putih/latar; tanpa garis di atas biru | `accent-hover` |
| Lembut | `primary-soft` | `primary-strong` | — | garis 1,5 px `primary-strong` |

| Ukuran | Figma | Kode |
| --- | --- | --- |
| Besar | 48 px, `px-22 py-14`, sudut 12 | `min-h-12 px-[22px]` |
| Sedang | 40 px, `px-16 py-10` | `min-h-11 px-4` (44 px) |

Ikon tombol 18 px, jarak 8 px, teks gaya Tombol. Penanda fokus mengikuti R3.6.

## 5. Pemetaan tombol per layar

Satu tombol isi (Biru atau Kuning) paling banyak terlihat per layar (K5, R2.2). Kolom "isi" berisi satu-satunya tombol isi yang boleh terlihat; tombol lain di layar yang sama memakai varian yang ditulis. Koreksi terhadap Figma ditandai *koreksi*.

| Layar | Tombol isi | Garis | Lembut / tautan / lain |
| --- | --- | --- | --- |
| Beranda HP, setiap layar | "Tanya pengelola" di bilah bawah menempel (Biru Besar; templat umum) | peluncur chat bulat (*koreksi*: Figma biru); "Cari kamar" (Garis Besar, *koreksi*); "Buka di Google Maps"; ajakan survei "Tanya pengelola" (Garis putih di atas biru, *koreksi*) | tombol ikon chatbot di kepala (putih berbayang); "Lihat kamar" di kartu (Lembut Sedang, *koreksi*: Figma "Tanya" biru); chip saringan aktif (Lembut, *koreksi*: Figma biru; pemilik 11 Des 2026); petak grid; baris akordeon; "Lihat semua" |
| Beranda 768–1023 (frame `73:620`, Task 16) | — (tidak ada tombol isi; bilah bawah hanya di bawah 768) | "Tanya chatbot" dan "Tanya pengelola" di kepala; "Cari kamar" (Garis Besar); peluncur chat bulat; "Buka di Google Maps"; ajakan survei "Tanya pengelola" (Garis putih di atas biru) | sama dengan HP |
| Halaman kamar 768–1023 (frame `74:730`, Task 16) | sama dengan HP | sama dengan HP | sama dengan HP |
| Beranda desktop, layar 1 | "Cari kamar" (Biru Besar) | "Tanya chatbot" di navigasi; "Tanya pengelola" di navigasi (*koreksi*: Figma biru); peluncur pil (*koreksi*: Figma biru) | — |
| Beranda desktop, layar berikutnya | ajakan survei "Tanya pengelola" (Kuning di atas biru, hanya bila R12 tampil) | "Info kosong" "Tanya pengelola"; "Buka di Google Maps"; peluncur pil | "Lihat kamar" di kartu (Lembut Besar, *koreksi*: Figma "Tanya kamar ini" biru); tautan kaki |
| Halaman kamar HP | WhatsApp kamar di bilah (Biru Besar) | — | chatbot di bilah (Lembut 48 px); Kembali dan Bagikan (bulat putih berbayang); "Buka di Google Maps" (tautan biru); "Lihat semua biaya & aturan" (tautan) |
| Halaman kamar desktop (frame `65:74`) | WhatsApp kamar di kartu kamar (Biru Besar) | "Tanya chatbot" di navigasi; "Tanya chatbot soal kamar ini" di kartu kamar; tanpa peluncur (R14.6) | "Tanya pengelola" di navigasi (Garis) |
| `/biaya-dan-aturan` (frame `66:167`, `66:301`) | "Tanya pengelola" di blok "Masih ada pertanyaan lain?" (Biru) | "Lihat semua kamar"; peluncur | tautan topik |
| Keadaan gagal / tidak ditemukan [asumsi] | — | "Muat ulang" | "Kembali ke katalog" (tautan) |
| Panel chat terbuka (HP layar penuh; desktop 380 × 600, dihitung satu layar) | tombol kirim saat kolom berisi (Biru 48 px) | WhatsApp `prominent` di jawaban; tombol WhatsApp di kartu batas (*koreksi*: Figma biru); tutup kepala (lapis putih 18%) | tombol kirim saat kolom kosong (Lembut, *koreksi*: Figma abu 50%); WhatsApp `option` (tautan biru bergaris bawah); pil saran (putih bergaris `kontrol`); kartu kamar terkait (latar); peluncur Tutup (navy, bukan biru/kuning) |

Test e2e "satu tombol isi per layar" menggantikan test "satu latar aksen per layar" `public-refresh.spec.ts`: di 5 ukuran, setiap layar digulir, dan dihitung elemen terlihat yang latar terhitungnya `primary` atau `accent` dan berperan tombol atau tautan.

## 6. Komponen per halaman

Peta komponen sekarang ada di `log-1856` bagian 2. Tidak ada berkas `web/components/catalog/*` yang diimpor panel. Yang tidak boleh berubah: `web/components/ui/status-pill.tsx`, bentuk ikon lama di `web/components/ui/icons.tsx`, nilai `@theme` panel, dan modul `lib` bersama kecuali penambahan fungsi.

### 6.1 Ikon baru

Ditambahkan ke `web/components/ui/icons.tsx` (garis 1,75 px, `currentColor`, `aria-hidden`), dengan nama sesuai Figma: `SendIcon`, `ImageIcon`, `GridIcon`, `UserIcon`, `PlusIcon`, `ArrowLeftIcon`, `ShareIcon` (bila belum ada), `BathIcon`, `RulerIcon`, `SnowIcon`, `BoltIcon`, `ClockIcon`, `BedIcon`, `LockIcon`, `PinIcon`, `HousesIcon`, `MoneyIcon` (padanan `BanknoteIcon` dipakai bila bentuknya sama). Yang sudah ada dipakai ulang; bentuk ikon lama tidak diubah. *(Revisi 15 Desember 2026: ditambahkan `BotIcon` (`data-icon="bot"`, kepala robot sederhana dengan kotak membulat, dua mata, dan antena, jelas di 16–24 px) khusus untuk elemen chatbot — peluncur mengambang, tombol `"Tanya chatbot"`, kepala panel chat, dan avatar bot 28 px; seluruh `"Tanya pengelola"` dan WhatsApp tetap `MessageIcon`.)*

### 6.2 Beranda `/`

Urutan dari atas: kepala, banner + kartu "Cari kamar", saringan aktif, daftar kartu, grid status, "Kenapa di sini", "Paling banyak ditanyakan", lokasi, tanya-jawab, ajakan survei, kaki, bilah bawah (HP). Desktop: navigasi, banner, kartu cari, daftar kartu + Info kosong, grid status + keunggulan (dua kolom 716/380), "Paling banyak ditanyakan", lokasi + tanya-jawab (dua kolom), ajakan survei, kaki. Letak "Paling banyak ditanyakan" tidak ada di Figma **[turunan FV11]**.

| Bagian | Berkas | Perubahan |
| --- | --- | --- |
| Kepala | `catalog-header.tsx` | HP `24:4`: kotak rumah biru 40 px sudut 12, nama Judul 3, baris pin + `KOST_CITY` Mikro `ink-3`, tombol ikon chatbot 44 px putih berbayang (`OpenChatButton` varian ikon, memakai `BotIcon` sejak revisi 15 Desember 2026). Desktop `25:285`: navigasi jangkar, dua tombol Garis (`"Tanya chatbot"` memakai `BotIcon` 18 px dan `"Tanya pengelola"` tetap `MessageIcon` 18 px sejak 15 Desember 2026). Kepala tetap menempel (`sticky top-0 z-30`, latar putih penuh `bg-surface`; revisi 15 Desember 2026: dinaikkan dari `z-20` ke `z-30` dan kelas mati `md:static` dihapus agar kepala selalu di atas seluruh konten `<main>` di semua lebar sambil tetap di bawah peluncur/panel chat dan tautan lewati); tinggi baru dipakai `scroll-padding`. Dikerjakan Task 4 (10 Desember 2026): **[asumsi]** baris kota 12/16, bukan Mikro 11, mengikuti aturan keterangan 12–13 px; 768–1023 memuat kedua tombol Garis tanpa jangkar (layar tanpa frame, Task 16); tanpa nomor WA kepala tidak memuat tombol pengelola di lebar mana pun; bayangan tombol ikon memakai token `--shadow-card`. |
| Banner | `catalog-hero.tsx` | HP `24:21`: biru sudut 24, lingkaran dekoratif `aria-hidden`, ikon rumah 56 px `aria-hidden`, pil kuning jumlah tersedia, H1 Display putih, paragraf Isi kecil putih. Desktop `25:315`: sudut 32, H1 Display desktop, ilustrasi lingkaran putih 240 px, kartu "Mulai" dan "Listrik termasuk". Tombol aksen papan `public-redesign` R1.5 dihapus; kartu "Cari kamar" menumpang di tepi bawah banner (`-mb-10`). Pelaksanaan Task 5 (10 Desember 2026), **[asumsi]** sampai frame dan task terkait: (a) kartu "Mulai dari" dan "Listrik termasuk" tampil mulai 768 px (bagian 9; di bawah 768 harga menunggu bilah bawah Task 10); (b) di bawah 768 px fakta listrik tetap tampil sebagai satu baris putih di banner, supaya tidak hilang sebelum "Kenapa di sini" (Task 8); (c) tautan FAQ katalog (`catalog-faq-link`, kost-faq R3.4) tetap di banner sampai Task 8; (d) kartu "Cari kamar" yang menumpang di tepi banner dikerjakan di Task 7, karena form ada di dalam `CatalogRooms`; (e) pil kuning di atas biru tanpa tepi memakai kelas `ACCENT_ON_PRIMARY_PILL` di `public-button.ts`. |
| Cari kamar | `room-filter-form.tsx` | HP `24:33`: kartu putih sudut 20; tiga baris pemilih (pendingin `ac`, rumah `rumah`, kamar mandi `kmd`) dan satu kotak centang `tersedia`, masing-masing `<select>`/`<input>` asli bergaya baris Figma (ikon 32 px, label Mikro, nilai Label, chevron) dengan garis `kontrol`; tombol Garis "Cari kamar" (*koreksi*). Desktop `25:346`: lima kolom sejajar (empat pemilih + tombol Biru). `<details>` HP dipertahankan dengan `summary` "Cari kamar · N" yang terbuka bawaan bila tidak ada saringan aktif **[turunan FV4]**. Pelaksanaan Task 6 (10 Desember 2026), **[asumsi]**: (a) label pemilih 12/16, bukan Mikro 11, mengikuti aturan keterangan 12–13 px; (b) 768–1023 px dua baris (tiga pemilih, lalu kotak centang dan tombol), lima kolom sejajar mulai 1024 px; (c) tombol "Reset" saat saringan aktif berupa Lembut Sedang; (d) kartu tetap di bagian "Semua kamar" sampai Task 7 memindahkannya ke tepi banner. |
| Saringan aktif | `room-filter-form.tsx` | tautan `filter-chip-*` bergaya Lembut: latar `primary-soft`, teks dan ikon tutup `primary-strong`, 13 px 500, tinggi 44 px. Keputusan pemilik 11 Desember 2026, menyimpang dari `v4/Chip` Aktif Figma (biru, teks putih), supaya aturan paling banyak satu tombol isi per layar tetap utuh (bilah bawah HP memuat tombol Biru). |
| Daftar kartu | `catalog-rooms.tsx`, `room-card.tsx` | lihat 6.3. Pelaksanaan Task 7 (11 Desember 2026), **[asumsi]**: (a) kartu "Cari kamar" tetap dirender di dalam `CatalogRooms`, karena hanya bagian itu yang menerima `searchParams` (room-filter R4); kartu menjadi elemen pertamanya dan menumpang ke tepi bawah banner dengan margin atas negatif, dan banner diberi ruang bawah tambahan; bila katalog gagal dibaca, kartu cari tidak tampil, sama dengan sebelumnya; (b) kolom samping desktop yang menempel (`catalog-aside`) dihapus; `main` mulai 1024 px tetap grid dua kolom 8/4 dengan urutan banner, kartu cari, catatan simulasi, daftar (+ "Info kosong" di kolom kanan), grid status (kolom kiri; kolom kanan untuk fakta Task 8), lalu "Paling banyak ditanyakan" dan "Ada pertanyaan?" berdampingan dan pita lokasi/bagikan; letak akhir bagian 9–10 diselesaikan di task masing-masing; *(Perbaikan 15 Desember 2026: `CatalogRooms` menerima `facts={homeFacts}` dari `page.tsx` di dalam batas `Suspense` yang sama; saat `info !== null`, kolom kiri 8/12 berisi daftar atau kartu 0-tersedia lalu grid status dan kolom kanan 4/12 berisi "Info kosong" `"few"` lalu "Kenapa di sini", masing-masing dalam wadah `contents lg:flex lg:flex-col lg:gap-6` agar mengalir sendiri dengan jarak vertikal `24 px` di desktop tanpa mengubah urutan DOM/tampilan `< 1024 px`; saat `info === null`, daftar tetap 12 kolom diikuti baris grid status 8 + "Kenapa di sini" 4.)* (c) "Info kosong" (`25:462`) dan keadaan 0 tersedia HP (bagian 9) satu komponen `rooms-info-card`: tampil tanpa saringan saat 0 kamar tersedia di semua lebar, dan saat 1 kamar tersedia mulai 1024 px; isinya ikon jam, judul "Belum ada kamar yang kosong" (0 tersedia) atau "Kamar lain sedang terisi" (1 tersedia), hitungan kamar terisi dari data, tombol Garis "Tanya pengelola" (`whatsappGeneralUrl`, hanya bila nomor ada), dan tautan ke `#status-kamar`; teks judul itu turunan, bukan teks Figma; (d) daftar satu kolom kartu tegak di HP, dua kolom di 768–1023, dan kartu mendatar (foto 340 × 260 di kiri) mulai 1024 px; tanpa "Info kosong" daftar selebar dua kolom; (e) bila tidak ada kamar sama sekali, `catalog-empty` tetap seperti sekarang dan grid tidak dirender. |
| Grid status | baru `status-grid.tsx` | lihat 6.4. Pelaksanaan Task 7, **[asumsi]**: grid dirender di dalam `CatalogRooms` dari daftar kamar yang sama (satu bacaan, tidak tersaring), sehingga tidak tampil saat katalog gagal (R9.6); petak 5 kolom di HP, 8 kolom di 768–1023, 10 kolom mulai 1024 px; kode petak 12/16 500 (bukan Mikro 11). |
| Kenapa di sini / keunggulan | baru `kost-facts.tsx` | HP `24:250`: grid 2 kolom kartu putih sudut 16, kotak ikon biru-muda 36 px, judul Judul 3, isi Mikro `ink-3`. Desktop `25:610`: daftar baris kartu dengan kotak ikon 42 px. Data dari bagian 7.2. Pelaksanaan Task 8 (11 Desember 2026), **[asumsi]**: (a) judul bagian "Kenapa di sini" di semua lebar; (b) letak: di HP sesudah grid status dan sebelum "Paling banyak ditanyakan"; 768–1023 px selebar dua kolom dengan empat kartu sejajar; mulai 1024 px kolom kanan (4/12), berupa daftar baris *(perbaikan 15 Desember 2026: mengalir langsung `24 px` di bawah "Info kosong" saat `info === "few"`, sejajar puncak kolom kiri saat `info === "none"`, dan di sebelah grid status saat `info === null`)*; (c) bila FAQ gagal dibaca, bagian ini tidak dirender sama sekali, termasuk butir listrik dari profil (R10.7); karena itu di HP fakta listrik tidak tampil saat FAQ gagal, sedangkan kartu listrik banner mulai 768 px tetap; (d) baris listrik putih di banner HP dan tautan `catalog-faq-link` di banner dihapus (keduanya **[asumsi]** Task 5 sampai Task 8); kartu listrik banner mulai 768 px dan tautannya `hero-electricity-faq-link` tetap; karena sisi kanan banner kini hanya berisi kartu putih, wadahnya tidak lagi memakai `.on-primary`, sehingga fokus tautan itu garis `ink` 3 px aturan publik (sebelumnya warna tautan). |
| Paling banyak ditanyakan | `most-asked-rooms.tsx` | gaya kartu v4, pemisah koma (R13.4). Isi, sumber, periode, dan status memuat tidak berubah. Pelaksanaan Task 9 (11 Desember 2026), **[asumsi]**: kartu putih sudut 20 berbayang `--shadow-card`; judul panel dengan piktogram (`PanelTitle`) tetap sampai token papan dihapus (Task 21). *Koreksi*, diterima pemilik 11 Desember 2026: R13.3 semula menyebut status memuat 176 px, tetapi sejak Task 7 kartu tanpa klik lebih pendek, sehingga ruang muat diturunkan ke 128 px (`min-h-32`) supaya tetap sedikit di bawah kartu (aturan `popular-rooms`, keputusan pemilik 8 Desember 2026; `log-1896`). Hasil ukur kartu tanpa klik (`log-1925`): 360 px 196, 768 px 143,5, 1024 px 151,5, 1280 px 151,5 px. |
| Lokasi | `site-location.tsx` | HP `24:284`: kartu putih, pratinjau 150 px sudut 16 berlatar `photo`, baris pin + alamat Label, tombol Garis Sedang "Buka di Google Maps" selebar kartu. Pelaksanaan Task 9 (11 Desember 2026), **[asumsi]**: (a) pratinjau peta tetap minimal 240 px (Figma 150), karena peta interaktif dan dipakai juga halaman kamar; (b) kartu putih sudut 20 berbayang dengan `PanelTitle` tetap, juga di halaman kamar karena komponennya sama; (c) "Buka di Google Maps" menjadi tombol Garis Sedang (`publicButtonClass` outline md) selebar kartu di HP dan selebar isi mulai 768 px, juga di halaman kamar karena komponennya sama; (d) letak di Beranda: pita lokasi/bagikan dipecah; lokasi dan tanya-jawab Beranda berdampingan mulai 1024 px (lokasi selebar halaman bila tanya-jawab tidak dirender), "Bagikan katalog" pindah ke bawah sesudah ajakan survei, sebelum kaki. |
| Tanya-jawab | baru `home-faq.tsx` | HP `24:310`: kartu putih sudut 16 per entri, `<summary>` Label `ink` dengan ikon plus/chevron 28 px di kotak biru-muda (hiasan), isi Isi kecil `ink-2`. Pelaksanaan Task 8 (11 Desember 2026), **[asumsi]**: (a) judul bagian "Biaya & aturan" (R11.1); lima entri pertama dirender dalam urutan `/biaya-dan-aturan` (`sortFaqEntries`), entri ke-4 dan ke-5 `hidden lg:block`, jadi HP dan 768–1023 px tiga entri, mulai 1024 px lima; (b) tautan "Lihat semua" ke `/biaya-dan-aturan` memakai testid `catalog-faq-link` (kost-faq R3.4 pindah dari banner ke sini) dan tampil bila ada minimal satu entri publik, yaitu selalu saat bagian ini dirender; (c) letak sementara di Task 8: sesudah pita lokasi/bagikan, selebar halaman; Task 9 menaruhnya di sebelah lokasi; (d) semua entri ditutup bawaan; isi jawaban teks biasa, sama dengan halaman `/biaya-dan-aturan`. *(Revisi 15 Desember 2026: semua `<details>` memakai `name="home-faq"` agar hanya satu yang terbuka pada satu waktu tanpa JavaScript atau state React; membuka yang lain menutup yang sebelumnya, dan semua tetap bisa ditutup.)* |
| Ajakan survei | baru `survey-invite.tsx` | HP `24:332`: kartu biru sudut 24, judul Judul 1 putih, isi dari FAQ `survei` Isi kecil putih, tombol "Tanya pengelola" (pemetaan bagian 5). Pelaksanaan Task 9 (11 Desember 2026), **[asumsi]**: (a) judul diambil dari `question` entri `survei` pertama dan isi dari `answer`-nya (Q3), sehingga tidak ada teks survei di kode; (b) tombol di bawah 1024 px berupa Garis putih (latar dan tepi putih, teks `primary-strong`) di atas kartu biru, mulai 1024 px Kuning tanpa tepi (`onPrimary`); tautannya `whatsappGeneralUrl`, tanpa templat baru; (c) tanpa nomor WA bagian ini hanya memuat teks; (d) letak sesudah lokasi dan tanya-jawab, selebar halaman; (e) wadah `.on-primary`, jadi fokus putih. |
| Blok "Ada pertanyaan?" | `catalog-contact.tsx`, `catalog-ask` | Isi digabung ke bilah bawah HP dan navigasi desktop; QR dan tautan bagikan katalog tetap di bagian bawah halaman **[turunan FV12]**. Pelaksanaan Task 10 (11 Desember 2026; keputusan pemilik 11 Desember 2026 atas pertanyaan blok ini): `CatalogAsk` dihapus dari `/` dan dari kode. `ASK_MANAGER_ANCHOR` (`tanya-pengelola`) pindah dari `catalog-header.tsx` ke `public-faq-view.tsx`, satu-satunya pemilik jangkar itu (`/biaya-dan-aturan`). Di `/` tidak ada lagi elemen `#tanya-pengelola` dan tidak ada tautan ke sana; sejak Task 4 kode aplikasi juga tidak punya tautan ke jangkar itu, jadi tidak ada tautan yang perlu dialihkan. Tujuan "Tanya pengelola" di `/` kini: bilah bawah HP (`< 768 px`), tombol Garis kepala (`>= 768 px`, Task 4), kolom Bantuan kaki (`>= 1024 px`, Task 9), "Info kosong" (Task 7), dan ajakan survei (Task 9); semuanya `whatsappGeneralUrl`. "Tanya chatbot" HP tetap lewat tombol ikon kepala (Task 4). Tanpa nomor WA, `WHATSAPP_MISSING_NOTE` tampil di bilah bawah HP dan di kolom Bantuan kaki mulai 1024 px. *Diganti* keputusan pemilik 11 Desember 2026 (sebelumnya **[asumsi]** tidak tampil di 768–1023): di 768–1023 px catatan itu juga tampil di `/`, di kaki. **[asumsi]** Bentuknya blok kecil `footer-help-tablet` (`hidden md:block lg:hidden`) dengan judul "Bantuan" dan catatan, hanya dirender tanpa nomor; tautan Bantuan lain tetap mulai 1024 px (lebar 768 belum punya frame, Task 16). Jadi di setiap lebar tepat satu catatan terlihat. **[asumsi]** Tanpa blok ini, "Paling banyak ditanyakan" selebar halaman mulai 768 px (sebelumnya berdampingan dengan blok itu). |
| Kaki | `CatalogFooter` | `24:349`/`25:716`: latar navy, logo biru 32 px, nama putih, alamat Isi kecil putih, keterangan terkunci Mikro biru-muda; kolom tautan desktop. Pelaksanaan Task 9 (11 Desember 2026), **[asumsi]**: (a) wadah `.on-navy` berlatar `navy`; kotak rumah biru 32 px (hiasan), nama putih 15 px 600, alamat putih 13 px, keterangan terkunci `primary-soft` 12/16 (bukan Mikro 11, aturan keterangan 12–13 px); teks keterangan tidak berubah; (b) mulai 1024 px dua kolom tautan `primary-soft` bergaris bawah, minimal 44 px: "Jelajahi" (Semua kamar `#kamar`, Status kamar `#status-kamar`, Lokasi `#lokasi`) dan "Bantuan" (Biaya & aturan `/biaya-dan-aturan`; Tanya chatbot lewat `OpenChatButton` hanya bila `ML_BASE_URL` terisi dan JavaScript aktif; Tanya pengelola `whatsappGeneralUrl`, atau `WHATSAPP_MISSING_NOTE` sebagai teks bila nomor tidak ada); di bawah 1024 px kolom itu tidak tampil; (c) ruang bawah kaki untuk peluncur chat tetap (`pb-28` HP dan Tablet). |
| Bilah bawah HP | baru `home-bottom-bar.tsx` | `24:359`: putih, sudut atas 20, bayangan atas, "Mulai dari" Mikro + harga Harga biru + "/bln" Mikro, tombol Biru "Tanya pengelola" (`whatsappGeneralUrl`). Hanya `< 768 px`. Tanpa nomor WA: bilah hanya memuat harga; tanpa harga dan tanpa nomor: bilah tidak dirender. *Diganti* keputusan pemilik 11 Desember 2026: tanpa nomor WA bilah memuat harga (bila ada) dan `WHATSAPP_MISSING_NOTE`; tanpa harga dan tanpa nomor bilah hanya memuat catatan itu. Pelaksanaan Task 10, **[asumsi]**: (a) `fixed bottom-0` selebar layar, `md:hidden`, `print:hidden`, ruang bawah `env(safe-area-inset-bottom)`, bayangan atas `0 -6px 20px rgba(38,69,153,0.12)` sebagai nilai langsung (satu pemakai); (b) harga dari `startingMonthlyPrice` yang sama dengan banner (R6.5: tidak dirender saat kamar gagal dibaca atau tanpa harga sah), "Mulai dari" 12/16 `ink-3` (bukan Mikro 11), harga 18/24 700 `primary` `tabular-nums` tanpa putus baris, "/bln" 12/16 `ink-3`; tombol Biru Besar 48 px, menyusut ke Sedang 44 px tidak diperlukan karena muat di 360 px; (c) atribut `data-sticky-bar` dipasang di bilah ini dan di bilah WhatsApp halaman kamar; peluncur chat mengukur bilah itu (`hasStickyBar`, nama baru `hasStickyWhatsappBar`) dan berada 12 px di atasnya, atau 16 px dari bawah bila bilah tersembunyi (tinggi 0, misalnya 768–1023 px di Beranda); (d) `scroll-padding-bottom` 96 px di bawah 768 px saat bilah ini ada, sama dengan bilah halaman kamar; (e) ruang bawah kaki menjadi 160 px di bawah 768 px (bilah sekitar 72 px + peluncur 56 px + jarak), 112 px di 768–1023, 48 px desktop, supaya teks kaki tidak tertutup bilah dan peluncur saat digulir habis; (f) di DOM bilah berada sesudah `</main>` dan sebelum kaki, supaya batas Suspense widget chat tetap tepat sesudah kaki (dipakai uji antrean klik chatbot `responsive-public` R13.1). |

### 6.3 Kartu kamar

`room-card.tsx`, HP `24:94` (kartu putih sudut 20, padding 12, foto 180 px sudut 16) dan desktop `25:403` (foto 340 × 260 di kiri, isi di kanan):

- Foto pertama (`photos[0]`) dengan `sizes` sesuai lebar; foto pengganti `photo`/`photo-ink`.
- Di atas foto: pil status (`RoomStatus`, gaya v4) kiri atas; pelat kode putih teks `primary` kanan atas (HP).
- Judul "Kamar CONTOH-01" Judul 2; baris tipe, AC, dan rumah Isi kecil `ink-3`, dipisah koma (bukan `" · "`) **[turunan FV13]**.
- Chip biru-muda teks `primary-strong` Mikro: ukuran "N m²" bila tercatat, AC/"Tanpa AC" (`acLabel`), dan fasilitas `cardFacilityText` (paling banyak 4 lalu ", dan N lainnya"). Figma HP hanya menampilkan satu fasilitas sebagai chip; kode memakai satu chip berisi teks fasilitas seperti desktop `25:434` **[turunan FV13]**. Fasilitas kosong: chip fasilitas tidak dirender (sama dengan sekarang).
- Harga Harga `primary` + "/bulan" Isi kecil `ink-3`; tombol Lembut "Lihat kamar" (Q5).
- Seluruh kartu tetap satu tautan ke `/kamar/{code}` (judul sebagai tautan utama, area kartu dapat diklik), sehingga tombol "Lihat kamar" bukan tautan kedua: ia adalah bagian visual dari tautan kartu **[turunan FV13]**.
- Kamar belum terkonfirmasi: pil belum terkonfirmasi, tanpa tanggal, tanpa warna tersedia. Kamar terisi dengan `availableFrom`: tanggal seperti sekarang.
- Testid `room-card`, `card-*` dipertahankan.
- Pelaksanaan Task 7 (11 Desember 2026), **[asumsi]**: (a) AC tetap ditulis sekali per kartu (aturan `public-catalog` "AC sekali"): baris di bawah judul memuat tipe (dan nama bila ada), lalu baris fakta memuat rumah dan tanggal status; AC menjadi chip, bukan bagian baris; (b) harga ditulis "Rp… per bulan" seperti halaman kamar dan pembaca layar, bukan "/bulan"; (c) foto pengganti kartu memakai latar `photo` dan teks `photo-ink` (prop `tone="photo"` di `PhotoPlaceholder`); halaman kamar tetap bergaris sampai Task 11; (d) `sizes` foto kartu `(min-width: 1024px) 340px, (min-width: 768px) 45vw, 100vw`, dengan foto pertama tetap prioritas.

### 6.4 Grid status

`status-grid.tsx` (Server Component), HP `24:182`, desktop `25:547`:

- Judul "Status N kamar" (N = jumlah kamar publik), legenda tiga pil `v4/Status` dengan label penuh.
- Kelompok per rumah dari `groupRoomsByHouse` (termasuk "Letak belum dicatat").
- Petak: tautan `/kamar/{code}` min 44 × 44 (HP grid 5 kolom, jarak 6; desktop 54 × 44), sudut 10, kode Mikro; tersedia: latar `available-bg`, garis 1,5 px `available-ink`, ikon centang 12 px; terisi: `occupied-soft-bg`, ikon gembok; belum terkonfirmasi: `unconfirmed-bg`, garis putus 1,5 px `unconfirmed-line`, ikon info. `aria-label` "Kamar CONTOH-01, tersedia".
- Keterangan "Ketuk kode untuk membuka halaman kamar." Mikro `ink-3`.
- Tidak tersaring; id `status-kamar`.

### 6.5 Halaman kamar `/kamar/{code}` (HP)

`room-detail-view.tsx`, `room-gallery.tsx`, `whatsapp-bar.tsx`:

- Galeri `25:126` setinggi 320 px selebar layar di atas; tombol bulat putih 44 px "Kembali" (tautan `/`, `aria-label` "Kembali ke katalog") dan "Bagikan" (tautan `#bagikan`, `aria-label` "Bagikan kamar ini"); penghitung "n / N" pil putih kanan bawah. Geser foto dan titik galeri yang ada tetap; reduced-motion tetap.
- Lembar isi `25:141` putih sudut atas 28, menumpang 28 px di atas galeri: pil status + pil tipe/AC biru-muda; H1 Display (teks H1 dan `" · "` untuk pembaca layar mengikuti aturan `docs/tampilan.md` sekarang); baris pin "Rumah depan, Surabaya" Isi kecil `ink-3`; "Diperbarui {tanggal}" Mikro.
- Spesifikasi: empat kolom, lingkaran biru-muda 48 px ikon 24 px, nilai Label `ink`, label Mikro `ink-3`: ukuran (luas + "P x L m", hanya bila tercatat), pendingin, kamar mandi (`bathroomTileLabel`), letak. Bila ukuran tidak tercatat, tiga kolom.
- Fasilitas kamar: judul Judul 2, chip latar `page` ikon centang `primary`, teks Label `ink-2`; kosong: "Fasilitas belum dicatat." (sama dengan sekarang; Figma tidak punya keadaan kosong).
- "Yang perlu diketahui": baris ikon 40 px + judul Judul 3 + isi Isi kecil `ink-3` (bagian 7.2), tautan "Lihat semua biaya & aturan".
- Lokasi `25:249`: baris latar `page` sudut 16 dengan pratinjau 80 px, alamat Label, tautan "Buka di Google Maps" biru.
- Kamar mirip (`SimilarRoomsSection`) dengan gaya catatan biru-muda `25:260` untuk judul dan kartu v4.
- Bagikan dan QR (`share-room.tsx`) dengan id `bagikan`.
- Bilah bawah `25:267`: harga Harga biru + "per bulan" Mikro (status tetap disebut untuk pembaca layar), tombol Lembut 48 px chatbot (`OpenChatButton` varian ikon, `aria-label` "Tanya chatbot soal kamar ini"), tombol Biru Besar "WhatsApp" (`WhatsappButton`, beacon tetap). Testid `whatsapp-bar`, `whatsapp-button` tetap.
- `ChatWidget` di halaman kamar menerima `hideLauncherBelow="lg"` **[turunan FV14]**: peluncur tidak dirender di `< 1024 px`; widget tetap terpasang untuk antrean klik dan pemanasan. Sejak Task 14 (keputusan pemilik 11 Desember 2026) prop itu diganti `hideLauncher`: peluncur tidak dirender di halaman kamar pada semua lebar (bagian 9.1 (j)).
- Pelaksanaan Task 11 (11 Desember 2026), **[asumsi]**:
  - (a) Galeri lebih dulu dan lembar isi berlaku di bawah 1024 px. Mulai 1024 px susunan sekarang tetap (breadcrumb, galeri kiri 7/12, rel kanan 5/12 — semula menempel, **revisi 15 Desember 2026: tidak menempel**; susunan akhirnya Task 14 setelah frame disetujui), tetapi warnanya ikut v4 supaya halaman tidak campuran Arah 2 dan v4 (R17.3): papan navy `room-summary-panel` menjadi kartu putih sudut 20 berbayang `--shadow-card`, tombol WhatsApp Biru Besar, dan tombol chatbot Garis; tidak ada lagi `.on-sign` di halaman kamar, dan pil status tidak memakai cincin papan (`onSign`). Panel pengelola tidak berubah.
  - (b) "Yang perlu diketahui" (`room-know`) dirender lewat slot `Suspense` sendiri (pola slot FAQ sebelumnya), membaca `loadPublicKostFacts()` dan `readCatalogFaqEntries()` paralel, sehingga isi kamar, `generateMetadata`, dan JSON-LD tidak menunggu bacaan ini dan tidak berubah. Butir dari `pickKostFacts(ROOM_FACT_TOPICS, …)`. FAQ gagal dibaca (`null`): bagian tidak dirender. Ada entri publik tetapi tidak ada butir untuk topik kamar: hanya tautan "Lihat semua biaya & aturan" tanpa judul bagian (kost-faq R3.4 tetap; testid `room-faq-link`). Listrik termasuk tetapi tanpa entri publik: butir listrik tanpa tautan. Komponen `PublicFaqLink` dihapus karena tidak ada pemakai lain.
  - (c) Lokasi memakai `SiteLocation` apa adanya (kartu Task 9, peta 240 px); baris ringkas Figma `25:249` dengan pratinjau 80 px tidak dibuat, karena komponennya dipakai bersama Beranda.
  - (d) Kamar mirip (`SimilarRoomsSection`) sudah memakai `RoomCard` v4; judulnya tetap, catatannya menjadi kotak biru-muda (`primary-soft`, teks `primary-strong`).
  - (e) Di bawah 1024 px harga tidak tampil di lembar isi; harga ada di bilah bawah (yang juga menyebut status untuk pembaca layar). Mulai 1024 px harga tetap di kartu kanan.
  - (f) Tinggi galeri 320 px di bawah 768 px (sebelumnya 270 px); mulai 768 px rasio sekarang. Galeri menempel ke atas layar di bawah 768 px (tanpa jarak `main`).
  - (g) Tombol bulat Kembali dan Bagikan dirender di atas galeri oleh halaman kamar (bukan di dalam komponen galeri), hanya di bawah 1024 px; tetap ada saat kamar tanpa foto (di atas foto pengganti). Penghitung foto pindah ke kanan bawah, karena peluncur tidak dirender di bawah 1024 px.
  - (h) Pil tipe: satu pil `primary-soft`/`primary-strong` berisi tipe kamar saja; AC tidak diulang di pil karena sudah tertulis di petak Pendingin (AC ditulis sekali). Urutan petak tetap Letak, Pendingin, Kamar mandi, Ukuran (Ukuran hanya bila tercatat; tiga kolom tanpa ukuran, empat dengan ukuran), supaya `dt`/`dd` yang dibaca test lama tetap. Baris letak "{rumah}" dengan ikon pin tanpa kota (kota bukan isian kamar); "Diperbarui …" tetap dari `RoomStatusNote`.
  - (i) Bilah bawah di bawah 1024 px: putih, sudut atas 20, bayangan atas sama dengan bilah Beranda, tetap `sticky bottom-0` (bukan `fixed`). Isi: harga `primary` 18/24 700 dan `whatsapp-bar-note` "per bulan, {status}" 12/16 `ink-3`; tombol Lembut 48 × 48 ikon chatbot (`room-chatbot-button-compact`, `aria-label` "Tanya chatbot soal kamar ini", hanya dengan ML dan JS); tombol Biru WhatsApp setinggi 48. Supaya harga, tombol chatbot, dan tombol WhatsApp muat di 360 px, label yang terlihat di bawah 768 px hanya "WhatsApp"; awalan "Tanya lewat " tetap ada sebagai teks khusus pembaca layar, sehingga nama aksesibel tombol tetap "Tanya lewat WhatsApp". Mulai 768 px label "Tanya kamar ini lewat WhatsApp" tetap. *(Revisi 15 Desember 2026: mulai `1024 px` `WhatsappBar` memakai `lg:z-auto` selain `lg:static` agar tidak membentuk stacking context `z-20` sebagai flex item di dalam `room-summary-panel` yang sebelumnya menimpa tombol kepala saat digulir.)*
  - (j) Saat peluncur tidak dirender dan panel ditutup (Escape atau tombol tutup), fokus kembali ke elemen yang membuka panel (tombol bilah), atau ke `main` bila elemen itu tidak ada.

### 6.6 Widget chat

`chat-widget.tsx`, `chat-text.ts`, `open-chat-button.tsx`. Pemetaan elemen Figma ke kode sekarang ada di `log-1856` bagian 8.1; perubahannya:

| Elemen | Figma | Kode baru |
| --- | --- | --- |
| Panel | HP layar penuh latar `page`; desktop 380 × 600 sudut 20 bayangan | sama; `chat-widget-panel` |
| Kepala | biru, avatar lapis putih 18% 40 px, "Tanya chatbot" Judul 3 putih, "Atau langsung chat pengelola" Mikro, tutup 36 px | sama, subjudul putih penuh (R3.3), tutup 44 px (R15.5); `chat-manager-link` putih bergaris bawah |
| Sapaan | gelembung bot | `chat-greeting` gelembung bot dengan avatar, membungkus |
| Gelembung pengunjung | biru, teks putih Isi, sudut 16/4 | `chat-message-user` |
| Gelembung bot | putih garis `card-line`, Isi `ink`, sudut 4/16, avatar biru-muda 28 px | `chat-message-assistant`, avatar `aria-hidden` (Q8) |
| Lencana | 5 varian `45:40` | `chat-reply-badge` dengan warna tabel 3.1: perlu pengelola `unconfirmed-*`; info belum tersedia dan di luar topik `occupied-soft-*`; jawaban cadangan dan klarifikasi `primary-soft`/`primary-strong` |
| Pil saran | putih, garis, teks `primary-strong` Label, label "Pertanyaan yang bisa dipilih" | garis `kontrol` (R3.4), min 44 px; label hanya pada pil pembuka |
| WA `prominent` | Garis Sedang selebar gelembung | `chat-whatsapp-link` Garis |
| WA `option` | ikon pesan + tautan biru bergaris bawah | `chat-whatsapp-link` tautan 44 px |
| Kamar terkait | `45:133` kartu latar `page` dengan foto, kode, tipe, ukuran, harga, panah | Q2 bawaan A: kartu latar `page` sudut 12 dengan kotak ikon foto 52 px (`photo`, ikon `ImageIcon`), "Kamar CONTOH-01" Judul 3, "Lihat kamar" Mikro, panah; `chat-room-links` tetap |
| Memuat | gelembung bot dengan tiga titik biru + teks | `chat-loading` `role="status"`, titik CSS `@keyframes` di dalam `@media (prefers-reduced-motion: no-preference)` |
| Pemberitahuan batas | `46:187` kartu `unconfirmed-bg` sudut 14, ikon jam, judul `unconfirmed-ink` Judul 3, isi Isi kecil `ink-2`, tombol | `chat-limit-notice` baru (`role="alert"`) dipilih bila `error.code` ∈ {`RATE_LIMITED`, `CHAT_DAILY_LIMIT_REACHED`}; judul baru di `chat-text.ts` (`CHAT_LIMIT_TITLE` "Batas chat hari ini tercapai"); isi `error.message`; tombol WhatsApp Garis. Error lain: `chat-error` seperti sekarang. |
| Kolom tulis | latar `page`, garis, tinggi 48, sudut 24; fokus garis 2 px biru | `chat-input` garis `kontrol`, fokus 2 px `primary` + penanda fokus R3.6 |
| Kirim | lingkaran 48 biru; nonaktif abu 50% | `chat-submit` 48 px, `SendIcon`; Biru bila kolom berisi, Lembut bila kosong; `disabled` hanya selama mengirim (Q9) |
| Privasi | Mikro `ink-3` + "Info" tinta bergaris bawah | `chat-privacy-notice`, teks terkunci |
| Peluncur | HP 56 bulat biru; desktop pil biru "Tanya chatbot"; tutup navy | `chat-widget-toggle` Garis (HP bulat 56, desktop pil 56 px), saat terbuka navy dengan `CloseIcon` putih (Q12); naik di atas bilah bawah Beranda HP dengan aturan yang sama dengan bilah WhatsApp sekarang (bagian peluncur yang naik di atas bilah dikerjakan Task 10 lewat `data-sticky-bar`; bentuk dan warna peluncur tetap Task 15). Peluncur hanya di `/` dan `/biaya-dan-aturan`; di halaman kamar tidak dirender pada semua lebar (R14.6, keputusan pemilik 11 Desember 2026) |
| "Hari ini" | pil putih | tidak dibuat (Q8) |

`ApiChatError.code` mulai dibaca. Tidak ada perubahan pada tipe respons atau body permintaan.

Pelaksanaan Task 12 (11 Desember 2026), **[asumsi]**:

- (a) Pil saran tetap sudut 6 px (`rounded-md`) dengan garis `control-line`, latar putih, dan teks `primary-strong` 14 px 600; bentuk bulat Figma tidak diikuti supaya target 44 px dan aturan tepi kontrol (R3.4) tetap. Kerangka pil saat pemanasan tetap sama bentuknya.
- (b) Avatar bot 28 px berupa `<span aria-hidden="true">` (lingkaran `primary-soft` dengan `BotIcon` 16 px `primary-strong` sejak revisi 15 Desember 2026; sebelumnya ikon pesan) di kolom kiri setiap `chat-message-assistant`. Gelembung tetap `div` pertama di dalam `li`, sehingga test yang membaca warna gelembung tetap berlaku; pil saran ada di kolom kanan di bawah gelembung.
- (c) `chat-greeting` menjadi pembungkus baris (avatar + gelembung) dan tetap anak langsung area gulir.
- (d) Kepala memakai judul "Tanya chatbot" dan tautan "Chat pengelola" yang ada (putih bergaris bawah, `.on-primary`); subjudul Figma "Atau langsung chat pengelola" tidak ditambah, karena tautan itu sudah menjadi ajakannya.
- (e) Peluncur tertutup: tombol Garis seperti varian `outline` (latar putih, tepi 1,5 px `primary`, `BotIcon` 24 px sejak revisi 15 Desember 2026 dan teks `primary`, bayangan `--shadow-card`), HP dan Tablet bulat 56 px, Desktop pil 56 px dengan "Tanya chatbot". Kepala panel chat juga memakai `BotIcon` 20 px; tautan WhatsApp di dalam chat tetap `MessageIcon`. Saat panel terbuka: latar `navy` dengan `CloseIcon` putih. Posisi dan aturan naik di atas bilah (Task 10) tidak berubah.
- (f) Warna lencana memakai pasangan publik yang sudah ada (tabel 3.1): perlu pengelola `unconfirmed-bg`/`unconfirmed-ink`; info belum tersedia dan di luar topik `occupied-soft-bg`/`occupied-soft-ink`; klarifikasi dan jawaban cadangan `primary-soft`/`primary-strong`. Pemetaan teks lencana (`chatReplyBadge`) tidak berubah; kelasnya dari fungsi tampilan baru `chatReplyBadgeTone` di `chat-text.ts`.
- (g) Kotak error (`chat-error`) tetap `error-bg`/`error-ink`. Bentuk pemberitahuan batas adalah Task 13.
- (h) Tombol WhatsApp `prominent` di jawaban dan di kotak error memakai Garis Sedang (`publicButtonClass({ variant: "outline", size: "md" })`) selebar gelembung; `option` tautan `primary-strong` bergaris bawah minimal 44 px.
- (i) Titik memuat: tiga `span.chat-dot` 6 px `primary` di dalam gelembung bot `chat-loading` (`role="status"`, teks `CHAT_LOADING_MESSAGE` tetap). `@keyframes chat-dot` hanya dipasang di dalam `@media (prefers-reduced-motion: no-preference)`, sehingga titik diam saat reduced-motion.
- (j) Kolom tulis latar `page`, tepi `control-line`, sudut 24, tinggi minimal 48 (satu baris), fokus garis 2 px `primary`; tombol kirim 48 px bulat `SendIcon`. Kolom berisi: Biru (`primary`, ikon putih); kosong: Lembut (`primary-soft`, ikon `primary-strong`). `disabled` hanya selama mengirim.

Pelaksanaan Task 13 (11 Desember 2026), **[asumsi]**; Q2 jawaban A dan Q10 usulan bawaan (keputusan pemilik 11 Desember 2026):

- (a) Judul `CHAT_LIMIT_TITLE` "Batas chat hari ini tercapai" dipakai untuk kedua kode, karena keduanya batas harian (kontrak 2.2). Isi kartu tetap `error.message` dari server, sehingga kartu tetap menyebut batas mana yang tercapai.
- (b) Pemilihan kartu lewat fungsi murni `chatErrorKind(status, code)` di `chat-text.ts`: `"limit"` hanya untuk status 429 dengan `code` di `CHAT_LIMIT_CODES` (`RATE_LIMITED`, `CHAT_DAILY_LIMIT_REACHED`); selain itu, termasuk 429 tanpa kode yang dikenal, `"error"` dengan kotak `chat-error` seperti sekarang. Galat jaringan juga `"error"`.
- (c) Kartu batas (`chat-limit-notice`, `role="alert"`): latar `unconfirmed-bg`, sudut 14, ikon jam `unconfirmed-ink` di kotak bulat putih, judul `unconfirmed-ink` 16/24 600, isi 13/20 `ink-2`, lalu tombol WhatsApp umum Garis Sedang yang sama dengan `prominent`; tanpa nomor WA, `chat-whatsapp-missing` seperti sekarang. Pasangan `unconfirmed-ink`/`unconfirmed-bg` sudah dipakai pil status (7,4:1 pada nilai publik, `docs/tampilan.md` "Status").
- (d) Kolom tulis dan tombol kirim tidak pernah dinonaktifkan karena batas (R15.11); pesan berikutnya tetap dikirim dan server tetap menjawab 429 selama batas berlaku.
- (e) Kartu "Kamar terkait": tiap kode di `room_codes` menjadi satu tautan `/kamar/{code}` selebar gelembung, latar `page`, sudut 12, minimal 64 px: kotak ikon foto 52 px (`photo`, ikon gambar `photo-ink`, `aria-hidden`), "Kamar {code}" 15/22 600 `ink`, "Lihat kamar" 12/16 `primary-strong`, dan panah kanan `ink-3`. Tanpa foto, tipe, ukuran, atau harga, karena klien hanya menerima kode (Q2 A). Label "Kamar terkait:" dan `chat-room-links` tetap; tiap kartu diberi `data-testid="chat-room-card"`.

## 7. Data

### 7.1 "Mulai dari"

Fungsi murni baru di `web/lib/catalog.ts`:

```ts
// The lowest monthly price among the rooms the visitor can rent now (Q1 default):
// available, not simulated, with a positive price. null when none qualifies.
export function startingMonthlyPrice(rooms: readonly PublicRoom[] | null): number | null;
```

- Dipanggil di `web/app/(public)/page.tsx` dari hasil `readCatalogRooms()` yang sudah ada. Tidak ada bacaan baru, tidak ada nilai cadangan.
- Bila Q1 dijawab "semua kamar publik", syarat status dilepas; kamar belum terkonfirmasi dan terisi tetap tidak pernah disebut tersedia.
- Unit test: daftar kosong, `null`, semua terisi, harga `null`/0, kamar simulasi, campuran (nilai contoh di test memakai angka sintetis, bukan harga asli atau tarif wawancara).

### 7.2 Fakta dari FAQ dan profil

Fungsi murni baru di `web/lib/kost-facts.ts`:

```ts
export type KostFact = { topic: FaqTopic; title: string; body: string };
// One fact per topic, in the given order, from verified active FAQ entries;
// a topic without an entry is skipped. Electricity uses the profile first.
export function pickKostFacts(topics: readonly FaqTopic[], entries: readonly PublicFaqEntry[], electricityIncluded: boolean): KostFact[];
```

| Tempat | Topik (urutan) | Ikon |
| --- | --- | --- |
| Beranda "Kenapa di sini" / keunggulan | `jaminan`, `jam_malam`, `listrik`, `keamanan` | uang, jam, petir, gembok |
| Halaman kamar "Yang perlu diketahui" | `listrik`, `jaminan`, `pembayaran`, `sekamar_berdua` | petir, uang, jam, orang |

- Judul = `question` entri; isi = `answer` (Q3). Butir listrik: bila `electricityIncluded` termasuk, judul "Listrik termasuk harga kamar" (teks yang sudah dipakai pembuka sekarang), isi = `answer` entri `listrik` bila ada, selain itu tanpa isi.
- Satu topik dengan beberapa entri: entri pertama menurut urutan `listPublicFaqEntries`.
- Bacaan: `/` mengganti `readCatalogFaqLinkShown()` dengan `loadPublicFaqEntries()` di `Promise.all` yang sama (jumlah tautan FAQ dihitung dari panjang daftar). `/kamar/{code}` menambah `loadPublicFaqEntries()` paralel dengan bacaan kamar; ini bacaan Firestore baru di halaman kamar dengan risiko TTFB dan LCP, diukur di Task Lighthouse. Kegagalan dibaca sebagai daftar kosong untuk bagian ini saja.
- Tanya-jawab Beranda (R11) dan ajakan survei (R12) memakai daftar yang sama.
- Pelaksanaan Task 8 (11 Desember 2026), **[asumsi]**: `/` memanggil `readCatalogFaqEntries()` di `web/lib/server/catalog-page.ts`, yang membungkus `loadPublicFaqEntries()` dan mengembalikan `null` bila bacaan gagal (alasan apa pun, sama dengan `readCatalogFaqLinkShown` yang digantikannya); `null` membuat "Kenapa di sini" dan tanya-jawab tidak dirender. Daftar kosong yang terbaca dengan baik tetap boleh memunculkan butir listrik dari profil. `ROOM_FACT_TOPICS` dibuat sekarang tetapi baru dipakai Task 11. `pembayaran` dan `sekamar_berdua` tidak termasuk topik Beranda, jadi di Beranda kedua butir itu tidak pernah tampil; di halaman kamar keduanya hanya tampil dengan entri terverifikasi (R10.4).

### 7.3 Isi daftar kartu (Q4 bawaan)

- `hasActiveFilter = countActiveRoomFilters(filter) > 0`.
- Tanpa saringan: `rooms.filter(r => shownStatus(r) === "available")`, urutan `sortCatalogRooms`; judul "Kamar tersedia"; tautan "Lihat semua N kamar" ke `#status-kamar`.
- Dengan saringan: `filterPublicRooms(rooms, filter)` seperti sekarang; judul "Hasil saringan" dengan `filterResultCountText`.
- `groupRoomsByHouse` tetap dipakai grid status.

## 8. Kartu "Kamar terkait" versi penuh (Q2, hanya dampak)

| Pilihan | Yang berubah | Dampak |
| --- | --- | --- |
| A (bawaan) | Hanya tampilan tautan per kode | Tanpa perubahan data, kontrak, atau muatan. Kartu tidak memuat foto, tipe, ukuran, atau harga. |
| B: ringkasan kamar sebagai props | `CatalogChat` dan `RoomDetailPage` meneruskan `{code, roomType, hasAc, size, monthlyPrice, photoUrl}` semua kamar publik tersedia ke `ChatWidget` | Tanpa perubahan `docs/api-contract.md`. Menambah data serialisasi di setiap halaman publik (perlu diukur); `/kamar/{code}` dan `/biaya-dan-aturan` butuh bacaan daftar kamar yang sekarang tidak ada; data di widget bisa lebih lama dari jawaban bila status berubah di antara muat halaman dan pertanyaan. |
| C: respons `/api/chat` diperkaya `kost-web` | `kost-web` menambah field baru (misalnya `rooms: [...]`) dari Firestore untuk `room_codes`; `kost-ml` tetap | Wajib mengubah `docs/api-contract.md` 2.2 lebih dulu (`CLAUDE.md` bagian 5), menambah tipe, test kontrak, dan aturan URL foto (`photo_id`, kontrak 2.5). Data selalu segar. Tetap harus patuh aturan chatbot: kamar terisi/belum terkonfirmasi tidak ditawarkan (`room_codes` sudah menyaringnya). |

Spec ini tidak memilih B atau C.

## 9. Layar tambahan (frame bagian 9) dan lebar tanpa frame

Pemilik repo menyetujui frame di halaman Figma "◆ v4 Biru · Layar tambahan (bagian 9)" pada 11 Desember 2026. Layar yang punya frame mengikuti frame itu, dengan penyesuaian pemilik di bawah. Frame lebar 768, 1024, dan 1920 (Task 16) disetujui pemilik pada hari yang sama, di halaman Figma "◆ v4 Biru · Lebar 768 / 1024 / 1920 (Task 16)"; frame `72:73` Desktop 1280 · Beranda menjadi dasar terkoreksi dan menggantikan `25:284` bila berbeda.

| Layar | Rujukan |
| --- | --- |
| Halaman kamar desktop (`>= 1024 px`), Task 14 | Frame `65:74` Desktop · Halaman kamar |
| `/biaya-dan-aturan` HP, Task 15 | Frame `66:167` HP · Biaya & aturan |
| `/biaya-dan-aturan` desktop, Task 15 | Frame `66:301` Desktop · Biaya & aturan |
| Status memuat Beranda, Task 17 | Frame `67:238` HP · memuat (Beranda) |
| Gagal halaman, Task 17 | Frame `67:306` HP · gagal (halaman kamar); `room-failed`, `catalog-failed`, `public-faq-failed` memakai kartu yang sama |
| Tidak ditemukan, Task 17 | Frame `67:339` HP · tidak ditemukan (`room-not-found`) |
| 0 kamar tersedia (HP), Task 18 | Frame `67:366` HP · 0 kamar tersedia (Beranda) |
| Beranda 1280, Task 16 | Frame `72:73` Desktop 1280 · Beranda (dasar terkoreksi, menggantikan `25:284`) |
| Beranda 1024 / 1920 / 768, Task 16 | Frame `72:533` Desktop 1024 · Beranda; `72:929` Desktop 1920 · Beranda; `73:620` Tablet 768 · Beranda |
| Halaman kamar 1024 / 1920 / 768, Task 16 | Frame `72:1489` Desktop 1024 · Halaman kamar; `72:1331` Desktop 1920 · Halaman kamar; `74:730` Tablet 768 · Halaman kamar. Frame `65:74` sudah disamakan pemilik dengan kode Task 14. |
| `/biaya-dan-aturan` dan panel chat di 768 / 1024 / 1920 **[asumsi]** | Tanpa frame: 768 diturunkan dari frame HP (`66:167`), 1024 dan 1920 dari frame desktop (`66:301`, `46:211`). |

Asumsi frame dari pemilik repo (11 Desember 2026), dicatat sebelum kode Task 16:

- **1024:** isi 960 px; banner tanpa ilustrasi, kartu "Listrik termasuk" dan "Mulai dari" bertumpuk di kanan; info kosong 4/12 kolom; foto kartu kamar 260 px dengan baris harga boleh turun; petak status 51 × 44 px (10 per baris); halaman kamar grid 12 kolom (galeri 547, kartu 381).
- **1920:** sama dengan 1280 dengan isi 1120 px di tengah, termasuk navigasi dan kaki.
- **Beranda 768:** kepala tanpa tautan jangkar; "Cari kamar" dua baris dengan tombol Garis; satu kartu kamar tegak setengah lebar; info kosong disembunyikan bila ada kamar tersedia; grid status 8 kolom; "Kenapa di sini" 4 kartu sejajar berjudul; Lokasi selebar halaman lalu tanya-jawab 3 entri; tombol survei Garis putih; kaki tanpa kolom tautan; peluncur bulat 56 px; tidak ada tombol isi di layar pertama.
- **Halaman kamar 768:** tanpa kepala; galeri selebar layar dengan Kembali dan Bagikan; lembar putih menumpang 28 px; 4 petak spesifikasi; kartu "Yang perlu diketahui", Lokasi, dan Bagikan bertumpuk; bilah bawah berlabel penuh "Tanya kamar ini lewat WhatsApp".

Penyesuaian terhadap frame Task 16 (keputusan pemilik repo, 11 Desember 2026):

- Rasio galeri 768 tetap 16:10 seperti kode (Figma 16:9 hanya tebakan).
- Posisi peluncur di frame diabaikan; peluncur tetap melayang di pojok, dan tidak dirender di halaman kamar.
- `/biaya-dan-aturan` dan panel chat di 768/1024/1920 belum punya frame (baris **[asumsi]** di tabel).
- Teks frame tidak disalin: data "Paling banyak ditanyakan", alamat, dan harga di frame adalah data asli. Data contoh hanya CONTOH-0x, Rp[HARGA], [ALAMAT KOST].

Penyesuaian terhadap frame Task 14, 15, 17, dan 18 (keputusan pemilik repo, 11 Desember 2026):

- Teks tidak disalin dari frame. Kartu "Bagikan kamar ini" `65:74` memuat URL produksi; URL di situs tetap dibuat dari `PUBLIC_BASE_URL`. Harga, alamat, tipe, dan isi FAQ berasal dari data dan konfigurasi; data contoh hanya CONTOH-0x, Rp[HARGA], [ALAMAT KOST].
- "Topik berikutnya memakai panel yang sama." adalah catatan desainer dan tidak dirender.
- `/biaya-dan-aturan` tetap memakai kaki navy seperti halaman publik lain.
- Daftar topik desktop berupa tautan jangkar biasa, tanpa status aktif dan tanpa JavaScript pelacak gulir.
- Ikon di status memuat diam. Satu-satunya gerak tetap titik memuat chat (R15.12).
- 0 kamar tersedia: kalimat jumlah dihitung dari data; kamar terisi dan belum terkonfirmasi disebut terpisah, belum terkonfirmasi tidak pernah disebut terisi. "Mulai dari" dan pil jumlah tidak tampil.
- Gagal: "Muat ulang" berupa tautan ke URL yang sama, jalan tanpa JavaScript.
- Halaman kamar desktop: satu tombol isi (WhatsApp kamar dengan templat dan pencatatan klik); "Tanya chatbot soal kamar ini" Garis membuka widget yang ada tanpa konteks kamar baru, hanya dirender dengan ML dan JavaScript.
- Peluncur chat mengambang tidak dirender di halaman kamar pada semua lebar (perluasan Q12, R14.6). Chatbot di halaman kamar dibuka dari tombol kepala dan tombol di kartu atau bilah.

### 9.1 Pelaksanaan Task 14 (halaman kamar desktop) **[asumsi]**

- (a) Grid 12 kolom yang ada (`lg:grid-cols-12`, jarak kolom 32 px; frame memakai jarak 24 di baris setengah, tidak diikuti supaya lebar kolom tetap dari satu grid). Baris 1: tautan "Kembali ke katalog" (`room-back-link`, panah kiri, 13 semibold `primary-strong` bergaris bawah, tinggi 44) menggantikan breadcrumb "Semua kamar / KODE". Baris 2: galeri kolom 1–7, kartu kamar kolom 8–12 (kartu kamar tidak menempel, `self-start` — **revisi 15 Desember 2026**, keputusan pemilik repo: `lg:sticky` dan `lg:top-6` dihapus sehingga kartu ikut tergulir biasa bersama galeri dan tidak menutupi kartu di baris bawah; pembungkus memakai `data-testid="room-card-rail"`). Baris 3: spesifikasi selebar grid. Baris 4: fasilitas kolom 1–6, "Yang perlu diketahui" kolom 7–12. Baris 5: Lokasi kolom 1–8, Bagikan kolom 9–12. Baris 6: kamar mirip selebar grid (tidak ada di frame, tetap R14.2 dan Q13).
- (b) Kolom fasilitas tetap setengah lebar juga bila "Yang perlu diketahui" tidak dirender, supaya fasilitas tidak menyusut saat bagian itu tiba belakangan lewat Suspense (CLS).
- (c) Galeri: foto utama sudut 24, rasio 4:3 (640 × 480 di 1280 px); tombol bulat Bagikan 44 px di kanan atas foto (Kembali hanya `< 1024 px`); penghitung tetap; gambar kecil tinggi 96 px dengan tepi terpilih 2 px `primary`. Tombol geser kiri dan kanan tetap untuk mouse dan keyboard walau tidak ada di frame.
- (d) Kartu kamar: urutan pil, H1 30/38, letak, tanggal diperbarui, garis, harga 28 `primary` dengan "per bulan", tanggal tersedia, catatan belum terkonfirmasi, tombol Biru WhatsApp, tombol Garis chatbot. Catatan "Tanyakan dulu…" tetap hanya untuk kamar belum terkonfirmasi (C21), walau frame menampilkannya pada kamar tersedia.
- (e) Spesifikasi: kartu putih selebar grid, empat petak mendatar dengan lingkaran 48 di kiri, nilai 15 semibold di atas label 12. Bentuk `dl` tetap.
- (f) Judul bagian tetap memakai piktogram `PanelTitle` (komponen bersama dengan Beranda dan HP), walau frame desktop tanpa piktogram. Lokasi memakai kartu satu kolom yang sama dengan Beranda (judul, alamat, peta, tombol Maps) dengan peta 16:7 (`wideMap`), bukan peta di atas alamat seperti frame; varian dua kolom lama (`desktopTwoColumn`) dihapus. Peta 16:7 selebar 8 kolom sekitar 357 px di 1280, lebih tinggi dari 240 px frame, tetapi tetap rasio yang sama dengan pita Lokasi Beranda.
- (g) Bagikan: QR 160 px di kotak bertepi `card-line`; tombol salin `ShareLink` yang ada tetap ("Salin tautan"), tanpa Web Share API. Kartu fasilitas, "Yang perlu diketahui", Lokasi, Bagikan, dan spesifikasi memakai bantalan 24 px mulai 1024 px seperti frame.
- (h) Kaki navy (`CatalogFooter`) ditambahkan di halaman kamar pada semua lebar, seperti halaman publik lain; tautan "Jelajahi" memakai `/#…` di luar Beranda.
- (i) Tautan "Kamar" di navigasi kepala tidak ditandai aktif, karena tujuannya `/#kamar`, bukan halaman kamar ini.
- (j) `ChatWidget` memakai prop `hideLauncher` (semua lebar) menggantikan `hideLauncherBelow="lg"`; fokus kembali ke tombol pembuka saat panel ditutup tetap.

### 9.2 Pelaksanaan Task 15 (`/biaya-dan-aturan`) **[asumsi]**

- (a) Tautan kembali memakai `BackLink` yang sama dengan halaman kamar (panah kiri, 13 px 600 `primary-strong`, bergaris bawah, tinggi 44), teks tetap "Kembali ke katalog kamar".
- (b) Papan navy `faq-sign-board` diganti blok judul tanpa latar (`faq-heading`): keterangan "Informasi umum, {nama kost}" 12 px 500 `ink-3` (`faq-board-label` tetap), H1 30/38 (36/44 mulai 1024 px) 700 `ink`, subjudul 13/20 (15/24 mulai 1024 px) `ink-2`. Teks tidak berubah.
- (c) Daftar topik: di bawah 1024 px tautan Lembut (`primary-soft`, teks `primary-strong` 13 px 600, tinggi 44, sudut 10, bantalan 14) yang membungkus. Mulai 1024 px kartu putih 260 px (bantalan 16, sudut 20, bayangan kartu) tidak menempel (**revisi 15 Desember 2026**: `lg:sticky lg:top-6` dihapus agar kartu tidak tertutup kepala halaman saat digulir) dengan tautan selebar kolom, latar bening, hover `primary-soft`. Tanpa status aktif dan tanpa JavaScript (keputusan pemilik). Label "Topik (N)" tetap dari kode, sebagai keterangan 12 px `ink-3`.
- (d) Panel topik: kartu putih sudut 16 (20 mulai 1024 px) berbayang kartu, bantalan 20 (28 × 24 mulai 1024 px), tanpa garis. Kepala: kotak ikon 36 `primary-soft` sudut 10 dengan ikon `primary-strong` (`faq-pictogram` tetap), nama topik 18/26 600. Entri: tanya 16/22 600 `ink`, jawab 15/24 `ink-2`, jarak 14 px, tanpa garis pemisah.
- (e) Catatan verifikasi 13/20 `ink-3`. "Topik berikutnya memakai panel yang sama." tidak dirender.
- (f) "Masih ada pertanyaan lain?": kartu putih sudut 20 berbayang kartu dengan kotak ikon yang sama; tombol Biru Besar "Tanya pengelola" (`AskManagerLink`, pesan umum, tanpa kuning) dan Garis Besar "Lihat semua kamar" berikon petak. Di HP keduanya bertumpuk selebar kartu; mulai 768 px sebaris. Mulai 1024 px kartu ini berada di kolom kanan di bawah panel (frame `66:301`).
- (g) Halaman kosong (`public-faq-empty`) memakai kartu putih yang sama dengan tombol Garis "Lihat katalog kamar".
- (h) Kepala memakai `context="faq"`: jangkar `/#…` seperti halaman kamar, tautan "Biaya & aturan" bertanda `aria-current="page"` dengan teks `primary` 600 (frame `66:301`). Tautan lain tidak berubah.
- (i) Kaki navy (`CatalogFooter`, `anchorBase="/"`) ditambahkan; peluncur chat tetap ada di halaman ini, jadi ruang bawah kaki tetap (`floatingSpace` bawaan) dan `pb-24` di `main` dihapus karena kaki sudah memberi ruang.
- (j) Keadaan gagal `public-faq-failed` belum diubah di task ini (Task 17).

### 9.3 Pelaksanaan Task 17 (memuat, gagal, tidak ditemukan) **[asumsi]**

- (a) Satu komponen kartu keadaan `PageStateCard` (`components/catalog/page-state-card.tsx`, frame `67:306` dan `67:339`): kartu putih sudut 20 berbayang kartu, bantalan 20 × 24; kotak ikon bulat 48 px `primary-soft` dengan `InfoIcon` `primary-strong`; judul 18/26 600 (`h1` atau `h2` sesuai halaman); isi 15/24 `ink-2`; tombol Garis Besar selebar kartu "Muat ulang" berupa `<a href>` biasa ke URL yang sama (jalan tanpa JavaScript) bila ada; `BackLink` bila ada.
- (b) Teks gagal yang ada dipecah menjadi judul dan isi, dengan spasi di antaranya, tanpa mengubah kata: "Data kamar belum bisa dimuat." / "Muat ulang halaman ini sebentar lagi."; "Informasi biaya dan aturan belum bisa dimuat." / "Muat ulang halaman ini sebentar lagi.".
- (c) Pemakai: `room-failed` (`h1`, ulang `/kamar/{kode}`, kembali "Kembali ke katalog"), `public-faq-failed` (`h1`, ulang `/biaya-dan-aturan`, kembali), `catalog-failed` (`h2` karena H1 Beranda ada di banner, ulang ke URL saringan yang sama, tanpa tautan kembali karena sudah di katalog), `room-not-found` (`h1` `NOT_FOUND_TITLE`, isi `NOT_FOUND_BODY`, tanpa ulang, kembali). Semua `role="alert"` kecuali tidak ditemukan.
- (d) Kepala HP saat gagal dan tidak ditemukan (frame menampilkan kepala): halaman kamar biasa tetap tanpa kepala di bawah 1024 px (galeri lebih dulu, Task 11), tetapi kepala tampil di semua lebar bila `room-failed` ada (`has()` CSS pada `body`, tanpa JavaScript). `not-found.tsx` kamar merender `CatalogHeader context="room"` sendiri.
- (e) Status memuat Beranda (`67:238`): di dalam ruang `min-h-[100svh]` yang sama, baris `role="status"` berisi ikon memuat diam 16 px `primary` (`LoadingIcon`, lingkaran setengah tanpa kelas `animate-*`) dan `CATALOG_LOADING_TEXT` 13/20 `ink-2`, lalu kerangka kartu cari (tiga bilah 44 px `card-line` sudut 12 dalam kartu putih) dan dua kerangka kartu kamar (foto 180 `photo` sudut 16 + tiga bilah). Kerangka `aria-hidden`, tanpa gerak (keputusan pemilik: ikon diam, satu-satunya gerak tetap titik memuat chat).
- (f) `MostAskedLoading`: kartu putih sudut 20 dengan baris status yang sama, `min-h-32` tetap (R13.3). `RoomLoading` dan `FaqPageLoading`: baris status ikon + teks saja, karena frame kerangka hanya untuk Beranda.

### 9.4 Pelaksanaan Task 18 (0 kamar tersedia) **[asumsi]**

- (a) Kalimat jumlah dari fungsi murni `roomsInfoCountText(occupied, unconfirmed)` di `web/lib/catalog.ts`: "{o} kamar terisi dan {u} kamar belum terkonfirmasi saat ini." bila keduanya > 0; hanya bagian yang > 0 bila salah satunya 0; "Belum ada kamar terisi saat ini." tidak dipakai karena kartu hanya tampil bila ada kamar (tanpa kamar sama sekali, katalog kosong yang tampil). Kamar belum terkonfirmasi tidak pernah dihitung sebagai terisi (keputusan pemilik). Kalimat yang sama dipakai jenis `"few"` (desktop, Task 8), menggantikan "{n} kamar terisi saat ini." yang hanya menghitung terisi.
- (b) Gaya `kind="none"` (frame `67:366`): kartu `primary-soft` sudut 20 p-5 berjarak 12; lingkaran putih 44 px dengan jam 22 px `primary-strong`; judul 18/26 600; kalimat jumlah 15/24 `ink-2`; tombol Garis Besar selebar kartu "Tanya pengelola" berikon pesan (templat umum, hanya bila nomor WA diisi); tautan "Lihat status semua kamar" 13/18 600 `primary-strong` bergaris bawah, tinggi 44, berikon chevron kanan 18 px. Jenis `"few"` (frame `25:462`) tetap bentuknya, hanya kalimatnya yang berubah.
- (c) Tanpa saringan dan 0 tersedia, bagian daftar ("Kamar tersedia", hitungan, "Lihat semua N kamar") tidak dirender di semua lebar; kartu info memegang `id="kamar"` (`ROOMS_ANCHOR`) dengan `scroll-mt-20`, sehingga tautan kepala dan kaki "Kamar" tetap punya tujuan. Mulai 1024 px kartu mengambil sel kiri 8/12 tempat daftar (frame hanya HP; tidak ada frame desktop untuk keadaan ini).
- (d) Pil jumlah banner dan "Mulai dari" sudah tidak tampil bila 0 tersedia (`availableCount > 0`, `startingMonthlyPrice` hanya kamar tersedia); bilah bawah tanpa harga sudah satu tombol penuh (Task 10). Task ini hanya mengujinya ulang.
- (e) Peluncur chat tetap seperti sekarang di Beranda (pil peluncur frame bukan bagian task ini).

### 9.5 Pelaksanaan Task 16 (lebar 768, 1024, 1920) **[asumsi]**

- (a) Lebar isi semua halaman publik (kepala, `main` Beranda, halaman kamar, `/biaya-dan-aturan`, kaki): `lg:max-w-[1184px]` dengan bantalan 32 px, jadi 960 px di 1024 dan 1120 px di tengah mulai 1184 (sebelumnya 1200, isi 1136). Di bawah 1024 tidak berubah.
- (b) Beranda mulai 1024 px memakai grid 12 kolom berjarak kolom 24 dan jarak antarbagian 64 (frame `72:533`, `72:73`, `72:929`), dengan bantalan atas 64 dari kepala. Rentang: banner, kartu cari, catatan simulasi, "Paling banyak ditanyakan", ajakan survei, dan "Bagikan katalog" 12; saat "Info kosong" tampil (`0` atau `1` kamar tersedia tanpa saringan; perbaikan 15 Desember 2026), dua kolom mengalir mandiri berjarak vertikal `24 px` di dalam masing-masing kolom — kolom kiri 8 (daftar kamar atau kartu 0-tersedia lalu grid status) dan kolom kanan 4 ("Info kosong" bila `1` tersedia lalu "Kenapa di sini") — sehingga tidak ada celah baris kosong akibat tinggi kolom sebelah; saat `info === null` (≥ 2 tersedia atau saringan aktif), daftar 12 lalu baris grid status 8 dan "Kenapa di sini" 4; Lokasi 6 dan tanya-jawab 6 (Lokasi 12 tanpa tanya-jawab); katalog gagal dan kosong 12. Frame memakai lebar per baris yang sedikit berbeda (776/320, 716/380, 564/532 di 1120); kode memakai satu grid, jadi tiap kolom berselisih paling banyak sekitar 40 px dari frame.
- (c) Banner: ilustrasi lingkaran mulai 1280 px saja (`xl`); di 1024 sisi kanan hanya kartu fakta. Kartu "Listrik termasuk" di atas kartu "Mulai dari" di semua lebar mulai 768 (urutan semua frame), keduanya bertumpuk.
- (d) Kartu kamar mendatar: foto 260 × 260 di 1024–1279 dan 340 × 260 mulai 1280; `sizes` mengikuti; baris harga dan "Lihat kamar" boleh turun baris.
- (e) Petak status mulai 1024: 10 kolom tetap 51 × 44 berjarak 6; mulai 1280 54 × 44 berjarak 8. Di HP (5 kolom) dan 768 (8 kolom) petak tetap mengisi lebar.
- (f) Kaki mulai 1024: kolom nama dan alamat mengisi sisa, dua kolom tautan selebar isinya berjarak 48 di kanan.
- (g) Beranda 768: tombol "Cari kamar" Garis (Biru mulai 1024), jadi tidak ada tombol isi di layar pertama. Bagian lain 768 sudah sesuai frame `73:620` dari Task 4–10.
- (h) Halaman kamar 768 memakai susunan HP (Task 11) sampai 1023 px: galeri selebar layar tanpa sudut dengan tombol Kembali dan Bagikan di atas foto, tanpa gambar kecil (penghitung tetap), lembar putih menumpang, empat petak spesifikasi di dalam lembar, lalu fasilitas, "Yang perlu diketahui", Lokasi, Bagikan, dan kamar mirip bertumpuk selebar isi; bilah bawah menempel dengan label penuh. Tombol geser galeri tetap untuk mouse dan keyboard (9.1 (c)).
- (i) 1920, `/biaya-dan-aturan`, dan panel chat: hanya lebar isi (a). Panel chat tetap 380 px melayang mulai 768.

### 9.6 Pelaksanaan Task 21 (penutup; keputusan pemilik 11 Desember 2026)

- (a) `PanelTitle`: kotak piktogram `primary-soft` 36 px sudut 10 dengan ikon `primary-strong`, sesuai frame `72:73`. Pasangan ikon `primary-strong` di atas `primary-soft` dicatat sebagai batas komponen 3:1 (5,81) di `docs/tampilan.md`.
- (b) Token `sign` dan `sign-ink-2`, kelas `.on-sign`, `ON_SIGN_RING`, dan pilihan `onSign` (`StatusPill`, `RoomStatus`) dihapus. Kelas pil `StatusPill` tidak berubah, jadi pil panel sama persis. Ini menyimpang dari daftar "tidak berubah" bagian 6 khusus untuk menghapus pilihan yang tidak dipakai, atas permintaan pemilik. Test id `hero-sign` menjadi `hero-banner`.
- (c) Judul tersembunyi kartu "Cari kamar" menjadi `h2` (sebelumnya `h3`), karena kartu itu langsung mengikuti H1 banner (audit Lighthouse `heading-order`, Task 20).
- (d) Warna sorot ketuk publik menjadi `primary` 15%.
- (e) `translate="no"` pada kode kamar (kartu, petak status, H1 halaman kamar, "Paling banyak ditanyakan", kartu kamar terkait chat) dan nama kost (kepala, kaki, label `/biaya-dan-aturan`).
- (f) Tidak diperbaiki, dicatat sebagai keterbatasan:
  - kode panjang terpotong di petak 51/54 px mulai 1024 px;
  - tanpa JavaScript, tampilan gagal halaman kamar (streaming) hanya terlihat sebagai "Memuat data kamar…";
  - Title Case tidak dipakai untuk teks berbahasa Indonesia.
- (g) Performance HP `/` median 99 (Task 20) diterima seperti `lighthouse.md` bagian 9; diukur ulang di produksi setelah deploy.

## 10. Penanganan error dan jalur cadangan

| Keadaan | Perilaku |
| --- | --- |
| Firestore gagal membaca kamar (`rooms === null`) | Banner tanpa pil jumlah dan tanpa "Mulai dari"; daftar dan grid diganti keadaan gagal katalog yang ada; bilah bawah HP hanya tombol. |
| Profil kost gagal dibaca | H1 umum; tanpa kartu "Listrik termasuk"; fakta listrik hanya dari FAQ. |
| FAQ gagal dibaca | "Kenapa di sini", "Yang perlu diketahui", tanya-jawab, dan ajakan survei tidak dirender; halaman tetap 200. |
| Tidak ada kamar tersedia | Pil jumlah tidak tampil; daftar tanpa saringan menampilkan keadaan 0 tersedia (bagian 9); "Mulai dari" tidak tampil (Q1). |
| Saringan tanpa hasil | Keadaan kosong + reset `/` seperti sekarang. |
| Foto gagal / tidak ada | Foto pengganti `photo`. |
| Peta gagal / tidak dikonfigurasi | Alamat teks tetap. |
| `WHATSAPP_NUMBER` kosong | Tombol WA tidak dirender, `WHATSAPP_MISSING_NOTE` seperti sekarang. |
| `ML_BASE_URL` kosong | Widget, peluncur, tombol chatbot di kepala, bilah, navigasi, dan kaki tidak dirender. |
| JavaScript mati | Tombol chatbot tidak dirender; form saringan, akordeon, tautan, dan galeri dasar tetap bekerja. |
| `kost-ml` mati / timeout | Jawaban cadangan `kost-web` seperti sekarang, lencana "Jawaban cadangan", WA Garis. |
| 429 `RATE_LIMITED` / `CHAT_DAILY_LIMIT_REACHED` | Pemberitahuan batas (R15.10). |
| Jaringan putus / error lain | `chat-error` seperti sekarang. |
| Kamar tidak ditemukan / tidak publik | `room-not-found` bergaya v4. |

## 11. Strategi uji

Gerbang tiap task `web`: `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, `npm run test:e2e` dengan log di `F:\kost-scratch\`. Hitungan test terdampak dari `log-1856` bagian 9; berkas yang baru dibaca judulnya diperiksa baris per baris saat task-nya.

### 11.1 Test perilaku yang harus tetap lulus (boleh disesuaikan selektor, bukan maknanya)

- `/`: `room-filter.spec.ts` (9, termasuk tanpa JS), `most-asked.spec.ts`, `catalog-reach.spec.ts`, `site-location.spec.ts`, `whatsapp-click.spec.ts`, `ml-down.spec.ts`, `main-flow.spec.ts`, `sample-room.spec.ts`, `catalog.spec.ts` (21), perilaku di `public-refresh.spec.ts` (`:220` panel tetap, `:288`, `:315`, `:343` tanpa JS, `:393` Firestore mati) dan `responsive-public.spec.ts` (`:517`, `:588`, `:788`, `:816`, `:850`, `:1003`); unit `room-filter`, `room-filter-view`, `catalog`, `public-kost-facts`, `json-ld`, sebagian besar `catalog-hero`, `room-card`, `most-asked-view`, `catalog-static`, `catalog-loading`.
- `/kamar/{code}`: `room-detail.spec.ts` 22 test perilaku, `room-page.spec.ts`, `room-size.spec.ts`, `room-facilities.spec.ts`, `room-photo-alt.spec.ts`; unit `room-metadata`, `room-page-static`, `similar-rooms`, `whatsapp`, `room-format`, `room-size`, `available-from`.
- `/biaya-dan-aturan`: `kost-faq.spec.ts` (`:132`, `:185`, `:343`, `:388`), unit `faq`.
- Widget: `chatbot-widget.spec.ts` (4), `responsive-public.spec.ts` `:688`, `:751`, `:947`, `:1034`; unit `chat-widget.test.ts` 12 test perilaku (termasuk `:197` pemetaan lencana), `chat-open-request`, `chat-validation`.
- Lintas: `fonts.spec.ts` (panel tetap Plus Jakarta, tanpa host Google), `skip-link.test.ts`, `status-pill.test.ts` (panel, kelas tidak berubah), `no-emoji.test.ts`, `screenshot-gate.test.ts`.

### 11.2 Test tampilan lama yang diganti

| Berkas | Diganti dengan |
| --- | --- |
| `design-tokens.test.ts` (20) | tabel token dan pasangan v4 (bagian 2–3) |
| `public-link-style.test.ts` | aturan tautan v4 (R3.5, R3.8) |
| `fonts.spec.ts:15`, `:113-115` | nama keluarga Poppins, 4 berat |
| `public-refresh.spec.ts` 22 test Arah 2 | test v4: warna terhitung, satu tombol isi per layar (bagian 5), tanpa gerak selain titik memuat, kartu dan grid |
| `public-refresh.spec.ts:795` (widget `sign`) | kepala biru, peluncur Garis, kirim Biru/Lembut |
| `responsive-public.spec.ts:230` + tangkapan | aturan tata letak v4 di 5 ukuran + tangkapan CONTOH |
| `room-detail.spec.ts` `:679`, `:740`, `:756`, `:775`, `:806`, `:855`, `:875` | galeri lebih dulu, lembar isi, bilah dengan tombol chatbot, peluncur tidak ada `< 1024` |
| `kost-faq.spec.ts` `:239`, `:332`, `:446` | gaya v4 (setelah frame disetujui; sampai itu token v4 saja) |
| unit `catalog-layout` (7), `route-line-motion` (3), `catalog-hero:105`, `catalog-loading` (2), `room-card` (`:69`, `:92`), `most-asked-view:159`, `catalog-static:48`, `chat-widget` (`:129`, `:136`, `:147`, `:158`, `:166`) | padanan v4; `route-line-motion` dihapus bersama gerak jalur dengan padanan "satu gerak" |

Test baru: `startingMonthlyPrice`, `pickKostFacts`, `status-grid` (ikon dan `aria-label` per status, tanpa warna tersedia untuk belum terkonfirmasi), pemberitahuan batas dari `error.code` (kedua kode + error lain), kirim Lembut/Biru tanpa `disabled` saat kosong, gelembung membungkus di 360, target 44 px (petak, pil, tutup, chip, tombol Sedang), "Mulai dari" tidak terpotong di 360, bagian fakta/tanya-jawab/survei hilang bila FAQ kosong atau gagal.

Testid yang dipertahankan: `room-card`, `card-*`, `room-filter-form`, `mobile-filter-toggle`, `filter-chip-*`, `hero-*`, `most-asked-*`, `whatsapp-button`, `whatsapp-bar`, `room-summary-panel`, `room-failed`, `room-not-found`, `public-faq-failed`, `skip-link`, dan semua testid widget di `log-1856` bagian 9.

### 11.3 Bukti visual

Tangkapan layar responsif dibuat ulang dengan emulator dan data CONTOH (`CONTOH-01`…), tanpa alamat, harga, kode, atau nomor asli. Tangkapan Figma tidak disimpan di repo.

## 12. Risiko

- **Lighthouse HP `/kamar`** (sekarang 99): empat berkas huruf dan bacaan FAQ baru. Mitigasi: preload dua berat, ukur di Task 20, laporkan bila turun.
- **Perubahan besar test e2e** (sekitar 46 deklarasi tampilan): diganti per task di commit yang sama dengan padanan, supaya gerbang tetap hijau.
- **Jalur rumah dan gerak garis jalur hilang** (Q4, Q11): mengubah keputusan `public-redesign` K2, K4, R10; dicatat di `docs/keputusan.md`.
- **Dua test panel tidak stabil** (`business-indicators` R4.1 `ECONNRESET`, `rooms-photos` R8.7, `photo-upload-body`): bila muncul di gerbang, dilaporkan apa adanya dengan nama test.
- **Peluncur menutupi baris di desktop** (keterbatasan `public-redesign`): Figma `46:554` tetap memakai pil mengambang, jadi keterbatasan ini tetap; dicek ulang di Task 14.
