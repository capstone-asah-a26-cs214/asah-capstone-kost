# Design — panel-figma-v4

> **Status:** disetujui pemilik repo, 11 Desember 2026, bersama `requirements.md` dan `tasks.md`. Rincian bertanda **[turunan PFn]** (PF1–PF13) diterima; Q1–Q6 memakai usulan bawaan (`docs/keputusan.md`).
>
> **Data contoh:** contoh di berkas ini memakai `CONTOH-0x`, `Rp[HARGA]`, `[ALAMAT KOST]`, dan `[TANGGAL]`. Teks Figma yang dikutip hanya label antarmuka umum, nama lapisan, ukuran, dan warna.

## 1. Sumber Figma

File `v7vCY4ltGngOpNmjpXhWK8`, dibaca 11 Desember 2026 lewat Figma MCP (`get_metadata`, `get_screenshot`, dan `use_figma` baca saja). Tidak ada yang ditulis ke Figma untuk spec ini.

| Node | Frame | Ukuran | Yang dibaca |
| --- | --- | --- | --- |
| `28:3` | HP · Masuk pengelola | 360 × 780 | teks, tombol |
| `28:48` | HP · Beranda pengelola | 360 × 1.753 | tangkapan, tombol, warna |
| `28:212` | HP · Daftar kamar pengelola | 360 × 1.316 | tangkapan, tombol, notifikasi |
| `28:438` | HP · Ubah kamar CONTOH-03 | 360 × 2.423 | tangkapan, tombol |
| `82:496` | HP · Tambah kamar | 360 × 1.290 | teks, tombol |
| `83:518` | HP · Menu Lainnya | 360 × 807 | teks |
| `29:278` | Desktop · Beranda pengelola | 1280 × 1.224 | tangkapan, tombol |
| `85:1358` | Desktop · Daftar kamar | 1280 × 1.174 | tata letak, tombol |
| `86:744` | Desktop · Ubah kamar | 1280 × 1.455 | tata dua kolom, tombol |
| `86:1160` | Desktop · Tambah kamar | 1280 × 1.060 | tata dua kolom, tombol |
| `27:32` (di `22:39`) | Komponen panel v4 | 402 × 567 | `v4/Segmen status` `27:82` (Pilihan=Tersedia/Terisi/Belum, 304 × 57), `v4/Baris kamar panel` `27:83` |

Deskripsi komponen di Figma yang menjadi aturan: `v4/Baris kamar panel` "Ketuk segmen untuk mengubah status langsung; ketuk baris untuk membuka form kamar" (R10.7, R11).

Audit Figma `log-2046` (setelah perbaikan 11 Desember 2026): teks terkecil 12 px, kontras teks terendah 5,14:1, target sentuh 44 px, batas komponen terendah 3,50:1, 0 data situs. Huruf di semua frame: Poppins Regular, Medium, SemiBold, Bold.

Ketidaksesuaian Figma yang dikoreksi di spec ini:

| Figma | Koreksi | Kriteria |
| --- | --- | --- |
| Chip aktif "Semua 12" biru berisi; chip pilihan "Rumah depan" dan "Non-AC" biru berisi | Lembut (Q1) | R3.2 |
| Kartu "Lihat katalog publik" biru berisi di menu samping, bersama "Tambah kamar" Biru di layar yang sama | Lembut (Q1) | R3.4 |
| Lingkaran hiasan `#3B82F6` di kepala beranda HP dan kartu Promosikan menimpa teks putih (3,68:1) | Lingkaran digeser atau dipotong supaya tidak di belakang teks; ikon putih boleh | R4.3 |
| "Perlu perhatian" berisi butir per kamar tersedia ("CONTOH-01 tersedia") dan urutan lain | Satu butir berisi jumlah; urutan K7 | R8.2 |
| Ikon petir di isian harga | Ikon uang (K14) | R12.1 |
| Chip dan segmen "Belum" | Nama aksesibel "Belum terkonfirmasi" | R3.3, R10.2 |
| Frame ubah kamar tanpa isian Nama kamar | Isian Nama tetap (K9) | R13.8 |
| Menu samping 8 butir dengan "Bagikan & poster" | Disamakan dengan HP: Ringkasan ditambah, Bagikan dan Poster dua butir (K10) | R5.3 |
| Kepala Daftar kamar menyebut "12 kamar tampil di katalog" | Jumlah dari data | R10.1 |
| Desktop Ubah kamar `86:744`: kartu Foto di kolom kanan, sedangkan HP `28:438` menaruhnya tepat setelah Status | Foto di kolom kiri setelah Status (kiri: Status, Foto, Data, Fasilitas; kanan: Perkiraan harga, Verifikasi, Keaktifan, Sumber data), supaya satu urutan HTML berlaku di semua lebar dan urutan fokus Tab sama dengan urutan tampil (WCAG 2.4.3); pengelola bekerja lewat HP (keputusan pemilik 12 Des 2026, K16) | R13.1 |
| Ubah kamar tanpa cara menyimpan ulang status yang sama | Tombol Garis "Status masih benar" di bawah segmen (K15) | R13.13 |

## 2. Token

### 2.1 Token akar v4

Satu `@theme` di `web/app/globals.css` untuk seluruh situs (K2). Nilai baru sama dengan timpaan publik sekarang (`web/lib/public-theme.ts`), jadi halaman publik tidak berubah (R17).

| Token | Nilai sekarang (akar, panel) | Nilai baru | Asal |
| --- | --- | --- | --- |
| `page` | #F6F4EF | #F4F7FE | `v4/latar` |
| `card-line` | #E3DED4 | #E2E8F0 | `v4/garis` (hiasan saja) |
| `control-line` | #8C8475 | #7B8AA3 | `v4/kontrol` |
| `ink` | #1E2A2B | #0F172A | `v4/tinta` |
| `ink-2` | #4A5455 | #475569 | `v4/tinta-2` |
| `ink-3` | #5B6566 | #5A6A80 | `v4/tinta-3` |
| `accent` | #0E6B5E | #FFC83D | `v4/kuning` |
| `accent-hover` | #0A4F45 | #FFD466 | `public-figma-v4` FV7 |
| `available-bg` / `available-ink` | #E3F1EE / #0B5A4F | #DCFCE7 / #166534 | `v4/tersedia-bg` / `v4/tersedia` |
| `occupied-bg` / `occupied-ink` | #3E4747 / #FFFFFF | #E2E8F0 / #334155 | `v4/terisi-bg` / `v4/terisi` |
| `occupied-soft-bg` / `occupied-soft-ink` | #E4E6E5 / #2B3434 | #E2E8F0 / #334155 | sama |
| `unconfirmed-bg` / `unconfirmed-line` / `unconfirmed-ink` | #FFF6D6 / #9A7300 / #5F4700 | #FFF7E6 / #B45309 / #92400E | `v4/belum-*` |
| `inactive-bg` | #EEEBE5 | #F1F5F9 **[turunan PF1]** | latar bagian "Tidak aktif"; dibedakan juga oleh judulnya |
| `panel-bg`, `panel-ink`, `panel-label` | #1E2A2B, #FFFFFF, #B9C3C3 | dihapus | kepala lama hilang (R5.1) |

Token yang tetap: `surface`, `simulated-bg`, `simulated-ink`, `error-bg`, `error-ink`, `placeholder-a`, `placeholder-b`, `placeholder-ink` (dipakai `map-preview.tsx` dan `photo-placeholder.tsx` publik), `primary`, `primary-strong`, `primary-soft`, `navy`, `photo`, `photo-ink`, bayangan. Komentar "tidak dipakai panel" pada token biru dihapus. Gambar mini kamar panel memakai `photo`/`photo-ink` seperti Figma.

Sesudah perubahan ini, semua entri `PUBLIC_THEME_OVERRIDES` sama dengan nilai akar, jadi `publicThemeStyle` dan `style={publicThemeStyle}` dihapus (R1.2). `PUBLIC_THEME_OVERRIDES` tetap diekspor sebagai daftar nilai v4 untuk test e2e publik yang mengimpornya (penyesuaian Task 1, 11 Desember 2026), dan `design-tokens.test.ts` memastikan nilainya sama dengan token akar. `data-theme="public"` tetap, karena aturan CSS khusus publik (`scroll-padding`; sorot ketuk dan `touch-action` sampai Task 20) memakainya.

### 2.2 Pemetaan kelas `accent`

Di panel dan halaman galat akar, `accent` sekarang berarti teal untuk tombol utama, tautan, harga, dan garis aktif. Setelah token berubah, `accent` menjadi kuning, jadi kelasnya dipetakan di commit yang sama (R1.5):

| Kelas lama (panel, galat) | Kelas baru |
| --- | --- |
| `bg-accent text-surface` / `text-white` | kelas tombol Biru (`bg-primary text-surface hover:bg-primary-strong`) |
| `hover:bg-accent-hover` | `hover:bg-primary-strong` |
| `text-accent`, `hover:text-accent-hover` | `text-primary`, `hover:text-primary-strong` |
| `border-accent`, `ring-accent`, `outline-accent`, `accent-[color]` | `border-primary`, `ring-primary`, `outline-primary` |

Sekitar 25 berkas (`log-2053` bagian 9; grep 11 Desember 2026: 55 kemunculan di 30 berkas, 4 di antaranya publik dan tidak diubah). Penggantian mekanis satu baris per tempat boleh lewat skrip (`CLAUDE.md` bagian 2), dengan `git diff` diperiksa sebelum commit dan skripnya dicatat di catatan uji. Berkas publik (`components/catalog/*`) tidak ikut, karena di sana `accent` memang kuning.

### 2.3 Fokus dan pil status

- Satu aturan akar: `:focus-visible { outline: 3px solid var(--color-ink); outline-offset: 2px; }` dan `:is(.on-primary, .on-navy) :focus-visible { outline-color: var(--color-surface); }`. Aturan `[data-theme="public"]` yang sama dihapus (R4.5).
- Aturan pil `[data-theme="public"] span[data-status]` (12/16, 500, 0,2 px, padding `4px 10px 4px 8px`) berlaku untuk semua `span[data-status]` **[turunan PF8]**, sehingga pil panel sama dengan `v4/Status`. `StatusPill` tidak berubah kelasnya.

### 2.4 Huruf

`web/lib/fonts/public-font.ts` (Poppins 400/500/600/700, `latin`, `swap`, `--font-poppins`) dipasang sekali di `web/app/layout.tsx` **[turunan PF2]**, sehingga panel, masuk, halaman galat, dan publik memakai berkas yang sama. `--font-sans` menunjuk ke `--font-poppins`; `--font-public` tetap sebagai alias. `web/lib/fonts/panel-font.ts`, variabel Plus Jakarta, dan pemasangan di `app/pengelola/layout.tsx` dan `app/(public)/layout.tsx` dihapus. Skala huruf mengikuti tabel `public-figma-v4` design 4.1; label panel 13/18, isi 15/24, judul halaman HP 26/34 (Figma "Lainnya", "Kamar") dan desktop 30/38.

## 3. Tabel kontras

Hitungan WCAG 2.x (luminans relatif sRGB), 11 Desember 2026. Minimum: teks 4,5:1, batas komponen 3:1. Pasangan yang sama dengan halaman publik diambil dari `public-figma-v4` design 3 dan `docs/tampilan.md`; pasangan baru ditandai **baru**. Tabel ini menjadi satu tabel "Pasangan warna" di `docs/tampilan.md` dan dibaca `design-tokens.test.ts`.

### 3.1 Teks

| Teks | Latar | Kontras | Hasil | Pemakaian panel |
| --- | --- | --- | --- | --- |
| tinta #0F172A | putih | 17,85 | lulus | judul, isi, kode kamar |
| tinta #0F172A | latar #F4F7FE | 16,65 | lulus | isi di bidang latar |
| tinta-2 #475569 | putih | 7,58 | lulus | keterangan baris, label tab tidak aktif |
| tinta-3 #5A6A80 | putih | 5,51 | lulus | waktu "Diperbarui", petunjuk isian |
| tinta-3 #5A6A80 | latar #F4F7FE | 5,14 | lulus | keterangan di latar |
| putih | biru #2563EB | 5,17 | lulus | tombol Biru, tab aktif, kepala beranda HP, kartu Promosikan |
| biru #2563EB | putih | 5,17 | lulus | harga, tautan mandiri, "Lihat semua" |
| biru-tekan #1D4ED8 | biru-muda #E8EFFE | 5,81 | lulus | tombol Lembut, chip aktif, lencana "Internal", segmen verifikasi terpilih |
| biru #2563EB | biru-muda #E8EFFE | 4,48 | **gagal** | tidak dipakai untuk teks |
| tinta #0F172A | kuning #FFC83D | 11,55 | lulus | tombol Kuning, lencana jumlah "Perlu perhatian" |
| kuning #FFC83D | navy #0F1E4A | 10,42 | lulus | **baru**: teks "Urungkan" |
| putih | navy #0F1E4A | 16,09 | lulus | teks notifikasi |
| tersedia #166534 | tersedia-bg #DCFCE7 | 6,49 | lulus | segmen dan pil Tersedia |
| terisi #334155 | terisi-bg #E2E8F0 | 8,40 | lulus | segmen dan pil Terisi |
| belum #92400E | belum-bg #FFF7E6 | 6,65 | lulus | segmen dan pil Belum terkonfirmasi |
| simulasi #5E2A7E | simulasi-bg #F5EEFA | 8,77 | lulus | label "Simulasi" |
| error #8A2414 | putih / latar | 8,96 / 8,36 | lulus | pesan gagal |
| foto-tinta #3B4A63 | foto #D6E2F5 | 6,85 | lulus | gambar mini tanpa foto |
| tinta #0F172A | tidak aktif #F1F5F9 | 16,29 | lulus | **baru**: bagian "Tidak aktif" |
| tinta-2 #475569 | tidak aktif #F1F5F9 | 6,92 | lulus | **baru** |
| tinta-3 #5A6A80 | tidak aktif #F1F5F9 | 5,03 | lulus | **baru** |
| biru #2563EB | tidak aktif #F1F5F9 | 4,72 | lulus | **baru**: harga di baris tidak aktif |
| putih | `#3B82F6` (lingkaran hiasan) | 3,68 | **gagal** | **baru**: tidak boleh di belakang teks (R4.3) |

### 3.2 Batas komponen

| Batas | Terhadap | Kontras | Hasil | Pemakaian panel |
| --- | --- | --- | --- | --- |
| kontrol #7B8AA3 | putih | 3,50 | lulus | kolom isian, chip biasa, wadah segmen, kotak centang kosong |
| kontrol #7B8AA3 | latar #F4F7FE | 3,26 | lulus | wadah segmen di latar |
| kontrol #7B8AA3 | tidak aktif #F1F5F9 | 3,19 | lulus | **baru**: segmen di bagian "Tidak aktif" |
| biru #2563EB | putih | 5,17 | lulus | tombol Garis, kotak centang terisi, kolom saat fokus, garis putus "Tambah" foto |
| biru-muda #E8EFFE | biru #2563EB | 4,48 | lulus | **baru**: tombol Lembut "Poster" di kartu Promosikan |
| kuning #FFC83D | biru #2563EB | 3,34 | lulus | tombol Kuning "Bagikan" di kartu Promosikan |
| kuning #FFC83D | navy #0F1E4A | 10,42 | lulus | **baru**: garis "Urungkan" |
| tersedia #166534 | putih | 7,13 | lulus | garis segmen Tersedia terpilih |
| terisi #334155 | putih / terisi-bg | 10,36 / 8,40 | lulus | **baru**: garis segmen Terisi terpilih |
| belum-garis #B45309 | belum-bg #FFF7E6 | 4,71 | lulus | garis putus segmen Belum terpilih |
| tinta (fokus) | putih / latar | 17,85 / 16,65 | lulus | penanda fokus |
| putih (fokus) | biru / navy | 5,17 / 16,09 | lulus | penanda fokus di kepala biru, Promosikan, notifikasi |
| ikon putih | `#3B82F6` | 3,68 | lulus | ikon Keluar di atas lingkaran hiasan |
| kuning #FFC83D | putih | 1,55 | **gagal** | lencana jumlah bukan kontrol; informasinya dibawa teks tinta 11,55:1 (hiasan, `docs/tampilan.md` "Pengecualian") |
| garis #E2E8F0 | putih | 1,23 | **gagal** | hanya garis kartu (hiasan) |

Terendah: teks 4,72:1 (biru di atas `inactive-bg`), batas 3,19:1 (kontrol di atas `inactive-bg`).

## 4. Tombol, chip, dan segmen

- **Fungsi kelas bersama [turunan PF9]:** isi `web/components/catalog/public-button.ts` (`publicButtonClass`, varian Biru/Garis/Kuning/Lembut, ukuran Besar/Sedang) dipindah ke `web/components/ui/button-class.ts` dengan nama netral (`buttonClass`). `public-button.ts` mengekspor ulang nama lama dengan kelas yang persis sama, jadi halaman publik tidak berubah (R17.3).
- **Chip:** `chipClass({ active })`. Biasa: latar putih, garis 1 px `control-line`, teks tinta, 44 px. Aktif: Lembut (`primary-soft`, teks `primary-strong`, garis 1,5 px `primary-strong`) (Q1). Chip pilihan (radio Letak, Pendingin) memakai kelas yang sama pada label radio asli.
- **Segmen status `RoomStatusSegment`:** wadah `page` bergaris `control-line`, tiga tombol `role="radio"` dalam `role="radiogroup"` berlabel "Status kamar [kode]", masing-masing minimal 44 px. Terpilih: Tersedia `available-bg` dengan garis 1,5 px `available-ink`; Terisi `occupied-soft-bg` dengan garis 1,5 px `occupied-soft-ink`; Belum `unconfirmed-bg` dengan garis putus 1,2 px `unconfirmed-line`. Ikon centang, gembok, info dari `icons.tsx`. Tombol panah kiri/kanan berpindah pilihan tanpa menyimpan; Enter/Spasi menyimpan **[turunan PF11]**.
- **Segmen verifikasi** (Q5): komponen yang sama bentuknya dengan dua pilihan (Draf, Terverifikasi); terpilih bergaya Lembut.
- **Ikon baru:** uang (harga, K14), Lainnya (empat kotak), Indikator (batang), Keluar (panah keluar), mata (Lihat publik). Hanya ditambahkan ke `icons.tsx`; ikon lama tidak berubah.
- **`form-styles.ts`:** kolom 48 px, sudut 12, latar `page`, garis 1 px `control-line`, ikon di kiri, fokus garis `primary`; label 13/18 berat 500; petunjuk 12/16 `ink-3`; isian terkunci (kode) dengan ikon gembok dan latar `primary-soft`.

## 5. Pemetaan tombol per layar

Satu tombol isi (Biru atau Kuning) paling banyak terlihat per layar (R3.4). Penanda halaman aktif di navigasi tidak dihitung (Q1). Koreksi terhadap Figma ditandai *koreksi*.

| Layar | Tombol isi | Garis | Lembut / tautan / lain |
| --- | --- | --- | --- |
| Masuk (`28:3`) | "Masuk" (Biru Besar); mode reset: "Kirim tautan atur ulang" | — | "Lupa kata sandi?", "Kembali ke masuk" (tautan); tampilkan kata sandi (ikon 44) |
| Beranda HP (`28:48`) | "Bagikan" Kuning di kartu Promosikan (di atas biru; kartunya hanya bila ada kamar tersedia, PF28); tanpa kamar katalog: "Tambah kamar" | — | "Poster" (Lembut); Aksi cepat (kartu putih); Keluar (ikon putih di kepala biru); butir "Perlu perhatian" (baris tautan); tab aktif (penanda) |
| Beranda desktop, layar 1 (`29:278`) | "Tambah kamar" (Biru Sedang) | — | chip kartu Kamar (Lembut aktif, *koreksi*); ubah per baris (Lembut ikon 44); "Lihat semua" (tautan); "Lihat katalog publik" (Lembut, *koreksi*); butir menu aktif (penanda) |
| Beranda desktop, layar berikutnya | — *(keputusan pemilik 11 Des 2026: tidak ada tombol isi)* | "Bagikan" di kartu Promosikan (Garis putih di atas biru, mulai 1024 px) | "Poster" (Lembut); "Lihat katalog publik" (Lembut) |
| Daftar kamar HP (`28:212`) | "Tambah" (Biru Sedang) | "Tampilkan kamar nonaktif (N)"; "Urungkan" (garis kuning di atas navy) | chip (Lembut aktif, *koreksi*); panah baris (Lembut ikon 44); segmen (warna status); tutup notifikasi (ikon) |
| Daftar kamar desktop (`85:1358`) | "Tambah kamar" (Biru Sedang) | sama dengan HP | sama dengan HP; ubah per baris (Lembut ikon) |
| Tambah kamar HP/desktop (`82:496`, `86:1160`) | "Simpan kamar" (Biru Besar, bilah menempel) | — | chip Letak dan Pendingin (Lembut terpilih, *koreksi*); kotak centang (kontrol, bukan tombol); Kembali (ikon) |
| Ubah kamar HP/desktop (`28:438`, `86:744`) | "Simpan perubahan" (Biru Besar, bilah menempel) | "Status masih benar" (K15), "Simpan tanggal" (Q4), "Nonaktifkan", "Ya, nonaktifkan" (garis merah), "Aktifkan kembali", "Pilih foto" (garis putus), "Unggah foto", tombol foto (urutan, hapus, simpan teks alternatif, muat ulang), simulasi harga | "Lihat publik" (Lembut); segmen status dan verifikasi; chip (Lembut terpilih) |
| Lainnya HP (`83:518`) | — | — | baris menu (tautan 56 px), "Lihat katalog" (baris, tab baru), Keluar (baris) |
| Notifikasi | — | "Urungkan" | tutup (ikon 44) |
| Halaman panel tanpa frame (Indikator, Ringkasan, Chatbot, FAQ, Perawatan, Bagikan, Poster, Profil kost) | tombol utama yang sekarang `bg-accent` (Biru), satu per layar; "Cetak" poster dan "Salin teks" (K12) | tombol sekunder | tautan |

Test e2e "satu tombol isi per layar panel" (pola `web/e2e/one-filled-button.spec.ts`): di 5 ukuran, setiap layar panel digulir per tinggi layar; dihitung elemen terlihat berperan tombol atau tautan dengan latar terhitung `primary` atau `accent`, kecuali yang ber-`aria-current="page"` di navigasi.

## 6. Komponen per halaman

Tidak ada `web/components/catalog/*` yang diimpor panel (R17.3). Yang tidak boleh berubah perilakunya: `admin-gate.tsx`, `sign-out-button.tsx` (hanya kelas), `action-client.ts`, semua aksi di `actions.ts`, `lib/server/*`.

### 6.1 Layout dan navigasi

- `web/app/pengelola/(panel)/layout.tsx`: `PanelNav` dan `<main>`; `< 1024` isi `max-w-[640px] mx-auto` dengan ruang bawah setinggi navigasi; `>= 1024` grid `256px 1fr` dengan isi `max-w-[960px]`.
- `web/components/panel/panel-nav.tsx` (klien, `usePathname`, tanpa data): navigasi bawah (`lg:hidden`, `fixed bottom-0`, 4 tab 64 px, ikon di atas label 12 px, tab aktif berpil biru 56 × 32 di belakang ikon) dan menu samping (`hidden lg:flex`, butir 44 px, aktif biru berisi, kartu Lembut "Lihat katalog publik", Keluar di dasar). `aria-label="Navigasi panel"`. Navigasi bawah tidak dirender di `/pengelola/kamar/baru` dan `/pengelola/kamar/[code]` pada `< 1024` **[turunan PF4]**.
- Tab aktif: `/pengelola` (persis) Beranda; awalan `/pengelola/kamar` Kamar; awalan `/pengelola/indikator` Indikator; selain itu Lainnya.
- `prefetch={false}`: Ringkasan, Chatbot, Perawatan (sama dengan kepala lama), dan semua tautan `kamar/[code]`.
- `web/components/panel/panel-header.tsx` dihapus; `sign-out-button.tsx` dipakai `PanelNav`, halaman Lainnya, dan kepala beranda HP.
- `web/app/pengelola/(panel)/lainnya/page.tsx`: `AdminGate`, H1 "Lainnya", keterangan, daftar baris (ikon dalam kotak Lembut 40 px sebagai hiasan, label 15 px, panah), "Lihat katalog" `target="_blank" rel="noopener"` dengan keterangan "Membuka katalog publik di tab baru", Keluar.

### 6.2 Beranda

- `page.tsx`: `Promise.all` atas `listAdminRooms()` (wajib) dan pembacaan tambahan yang masing-masing dibungkus `settle()` (hasil `{ ok: true, value } | { ok: false }`): `listOpenMaintenanceLogs()`, `listAdminFaqEntries()`, `getKostProfile()`, `listWhatsappClickDaysWindow(now)`, `getMostAskedRooms(now)`. Satu `now` untuk semuanya.
- `web/lib/panel-attention.ts` (murni): `buildAttentionItems({ summary, maintenance, faq, profile, todayWib })` mengembalikan butir berurutan K7 dengan `kind`, teks, `href`, `prefetch`, dan `failed`. `countDraftFaq(entries)` = entri `active` dengan `status !== "verified"` **[turunan PF6]**.
- `web/lib/whatsapp-click-total.ts` (murni): `sumWhatsappClicks(days)` = jumlah `bySource` semua hari dalam jendela.
- `dashboard-view.tsx` disusun ulang:
  - HP: kepala biru (nama kost, "Halo, Pengelola", tanggal, waktu angka, ikon Keluar Q6), tiga kotak status, kartu Klik WA, "Perlu perhatian", Aksi cepat, "Paling banyak ditanyakan", Promosikan;
  - desktop: kepala putih dengan "Tambah kamar", empat kotak sejajar tepi atas dan sama tinggi dalam satu baris grid `lg:items-stretch` (`StatusBoxes` memakai `lg:contents` dengan caption `"Kamar yang tampil di katalog."` di baris 1, tiga kotak status + kartu Klik WhatsApp di baris 2, dan baris draf di baris 3; revisi 15 Desember 2026: kartu Klik WhatsApp menampilkan angka, judul, dan `"30 hari terakhir"` yang selalu terlihat, sementara rentang tanggal lengkap dan catatan masuk `<details>` `"Keterangan"` tanpa JS — tetap terbuka di `< 1024 px` lewat aturan CSS `.whatsapp-clicks-details::details-content`), lalu kartu total dan dua kolom: kartu Kamar (Q2) di kiri, dan "Perlu perhatian", "Paling banyak ditanyakan", Promosikan di kanan.
- `web/components/dashboard/panel-most-asked.tsx`: kode kamar, batang (`primary` di atas `primary-soft`, hiasan; angka "N klik" sebagai teks), sumber dan periode dari `MostAskedRooms`, pesan kosong `MOST_ASKED_EMPTY_MESSAGE`, label Simulasi bila `isSimulated`.
- Kartu Kamar desktop (Q2): 6 kamar katalog dengan `statusUpdatedAt` terbaru; kolom Kamar (gambar mini, kode, tipe · AC · letak), Harga, Status (pil), Diperbarui, ubah (ikon 44, `prefetch={false}`); chip "Semua N", "Tersedia N", "Terisi N", "Belum N" sebagai tautan ke `/pengelola/kamar?status=…`.
- Yang dihapus dari beranda: 10 tautan, `<details>` kamar tersembunyi, pengingat tanggal lewat, kartu kelengkapan, kartu perawatan, keterangan simulasi (semuanya pindah ke "Perlu perhatian" atau daftar kamar).

### 6.3 Daftar kamar

- `kamar/page.tsx` membaca `searchParams.status` lewat `parsePanelStatusFilter` (`web/lib/panel-status-filter.ts`, murni): `tersedia` → `available`, `terisi` → `occupied`, `belum` → `unconfirmed`, lainnya `null`; `panelStatusFilterHref(status)`.
- `room-list.tsx`: chip saringan (baris gulir mendatar di HP dengan `overflow-x-auto`, tanpa memotong target), keterangan "Ketuk status untuk mengubah langsung. Ketuk baris untuk ubah data dan foto.", bagian katalog tersaring, "Kamar draf" (tidak tersaring), `<details>` nonaktif (tidak tersaring, `inactive-bg`).
- Baris HP (`27:83`): kartu putih; atas: tautan (gambar mini 56 px, kode, tipe · AC · letak, harga) dan tombol panah 44 px yang keduanya menaut ke Ubah; bawah: `RoomStatusSegment`; kaki: "Diperbarui [waktu]" dan label. Baris desktop: tabel dengan kolom Kamar, Harga, Status (segmen 304 px), Diperbarui, ubah. Satu elemen tautan per baris untuk pembaca layar; panah adalah bagian tautan yang sama atau `aria-hidden` **[turunan PF12]**. Susunan berkolom mulai 1200 px (PF27); di bawahnya baris HP.
- `RoomCounts` tidak lagi dipakai di halaman ini (tetap dipakai beranda bila perlu).

### 6.4 Ubah status dan notifikasi

- `RoomStatusSegment` (klien): props `code`, `status`, `availableFrom`; `useOptimistic` atau state lokal untuk pilihan; `callAction(setRoomStatusAction, { code, status })`; lalu `router.refresh()`.
- `web/components/panel/status-toast.tsx` (klien): satu notifikasi untuk seluruh halaman lewat konteks di layout **[turunan PF13]**; wilayah `aria-live="polite"` selalu ada; pesan error di dalam `role="alert"`. HP: menempel di atas navigasi bawah, selebar isi; desktop: pojok kanan bawah 420 px (`85:1358`). Hilang saat ditutup, saat segmen lain disimpan (diganti), atau saat `usePathname` berubah.
- `web/lib/undo-status.ts` (murni): `undoStatusInput(prev, todayWib)` mengembalikan `{ status: prev.status, availableFrom }` dengan `availableFrom = prev.availableFrom` bila `prev.status === "occupied"` dan tanggal itu `>= todayWib`, selain itu tanpa tanggal; plus `dateDropped: boolean` untuk teks notifikasi.

### 6.5 Tambah dan ubah kamar

- `room-form.tsx`: susunan kartu Figma; chip radio untuk letak dan pendingin; `facility-fields.tsx` sebagai kotak centang dua kolom; bilah menempel (`sticky bottom-0`, putih berbayang `shadow-bar`) berisi tombol submit, di dalam elemen `<form>` yang sama.
- `kamar/[code]/page.tsx`: kepala; HP satu kolom urutan R13.1; desktop dua kolom dengan pembagian K16 (koreksi `86:744`, rincian PF25). Tombol Garis "Status masih benar" di bawah segmen (K15). `StatusControl` diganti `RoomStatusSegment` ditambah isian tanggal tersedia dan "Simpan tanggal" (Q4) yang memanggil `setRoomStatusAction({ code, status: "occupied", availableFrom })`. `RoomEditForm` membawa bilah "Simpan perubahan" dengan "Terakhir disimpan [updatedAt WIB]". Segmen status berada di luar elemen `<form>` data, sehingga `router.refresh()` setelah status tersimpan tidak mengosongkan isian yang belum disimpan (state klien tetap; diuji, R13.5).
- `VerificationControl` menjadi segmen dua pilihan (Q5), memakai `updateRoomAction` yang sama.
- `ActivityControl`, `PhotoManager`, `RoomPriceEstimateSection`, `SimulatedBadge`, `SourceNote`: perilaku tetap, kelas v4.

### 6.6 Masuk

`masuk/page.tsx`, `login-form.tsx`, `password-field.tsx`, `password-reset-fields.tsx`, `sign-in-fields.tsx`: kartu di tengah (logo biru 48 px, nama, "Panel pengelola"), judul, keterangan, kolom v4, "Lupa kata sandi?" tautan biru 44 px, tombol Biru Besar, catatan kaki. Teks dan pesan tidak berubah kecuali judul dan keterangan yang sudah ada.

### 6.7 Halaman panel tanpa frame

Hanya kelas: pemetaan bagian 2.2, `buttonClass`, `chipClass`, `form-styles` v4, kartu putih sudut 16–20 bergaris `card-line`. Tombol cetak (`print-button.tsx`) dan "Salin teks" (`share-available-rooms.tsx`) memakai Biru (K12). `app/icon.svg`: `#0E6B5E` menjadi `#2563EB`. Pemetaan kelasnya di PF26; tombol sekunder mengikuti K18 dan tombol FAQ mengikuti K19.

## 7. Data

### 7.1 Bacaan beranda

| Bacaan | Fungsi | Dipakai untuk | Bila gagal |
| --- | --- | --- | --- |
| Kamar | `listAdminRooms()` + `summarizeDashboard()` | kotak status, butir 1, 3, 6, 7, kartu Kamar desktop | tampilan gagal beranda yang ada (R7.6) |
| Perawatan | `listOpenMaintenanceLogs()` | butir 2 | butir "Perawatan belum bisa dimuat" |
| FAQ | `listAdminFaqEntries()` | butir 4 | butir "Entri FAQ belum bisa dimuat" |
| Profil kost | `getKostProfile()` | butir 5 (`officialDataFrom`) | butir "Profil kost belum bisa dimuat" |
| Klik WA | `listWhatsappClickDaysWindow(now)` | kartu Klik WA | pesan gagal di kartu, bukan 0 |
| Paling banyak ditanyakan | `getMostAskedRooms(now)` | kartu "Paling banyak ditanyakan" | pesan gagal di kartu |

Tidak ada koleksi, field, atau indeks baru. `getMostAskedRooms` memanggil `listPublicRooms()`; sumbernya sama dengan katalog publik.

### 7.2 Akibat "Urungkan" (K4)

| Hal | Setelah ubah status | Setelah "Urungkan" |
| --- | --- | --- |
| `status` | status baru | status sebelumnya |
| `availableFrom` | kosong (selain terisi), atau kosong untuk Terisi dari daftar (K5) | tanggal sebelumnya bila belum lewat (WIB); kosong bila sudah lewat, dan notifikasi menyebutnya |
| `statusUpdatedAt` / `updatedAt` | waktu server | waktu server urungkan (tidak kembali ke waktu lama) |
| `statusSource` | "manager" (kamar simulasi tetap simulasi) | sama |
| `roomStatusEvents` | satu event | event kedua; indikator hunian mencatat dua perubahan (keterbatasan) |
| Revalidasi | katalog dan halaman kamar | sama |

## 8. Penanganan error dan jalur cadangan

| Keadaan | Perilaku |
| --- | --- |
| Tanpa sesi atau tanpa claim admin, termasuk `/pengelola/lainnya` | 307 ke `/pengelola/masuk` (`AdminGate`); aksi ditolak `adminAction()`. |
| Sesi habis saat ubah status atau "Urungkan" | `callAction` menampilkan pesan sesi dan tautan masuk; data tidak berubah. |
| Firestore gagal membaca kamar (beranda) | Tampilan gagal beranda yang ada; tidak ada angka 0. |
| Firestore gagal membaca kamar (daftar) | `LoadFailed` dengan "Coba lagi". |
| Bacaan tambahan beranda gagal | Hanya kartu atau butir itu menampilkan pesan gagal (tabel 7.1). |
| Simpan status dari daftar gagal | Segmen kembali ke status tersimpan; notifikasi `role="alert"` dengan pesan server; tanpa "Urungkan". |
| "Urungkan" gagal | Status tetap yang baru; pesan gagal; "Urungkan" tetap ada. |
| Tanggal tersedia sebelumnya sudah lewat saat "Urungkan" | Status dikembalikan tanpa tanggal; notifikasi menyebutnya. |
| Tanggal tersedia di luar rentang (Ubah kamar) | Ditolak dengan pesan yang ada. |
| Verifikasi tanpa harga | Ditolak dengan pesan isi harga; segmen kembali. |
| `kost-ml` mati atau timeout | Kartu perkiraan harga gagal seperti sekarang; panel lain tetap berfungsi. |
| JavaScript mati | Navigasi, saringan, `<details>`, dan tautan tetap jalan; segmen nonaktif; halaman masuk menampilkan `<noscript>`. |
| Saringan tanpa hasil | Keadaan kosong dan tautan "Semua". |
| Kamar tidak ditemukan | Tampilan tidak ditemukan panel, gaya v4. |
| Belum ada kamar | "Belum ada kamar." dan ajakan menambah kamar. |

## 9. Strategi uji

Gerbang setiap task `web`: `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, `npm run test:e2e`, dengan log di `F:\kost-scratch\` (nomor log berlanjut). Test tampilan lama yang diganti dicatat bersama padanannya di `docs/testing/panel-figma-v4.md` pada commit yang sama.

### 9.1 Test perilaku yang tetap lulus (selektor boleh disesuaikan, maknanya tidak)

- Sesi: `sign-in.spec.ts`, `sign-out.spec.ts` (kecuali `:57`), `proxy.spec.ts`, `panel-page.spec.ts`; unit `panel-pages-guard`, `panel-actions-guard`, `sign-in-*`, `sign-out-notice`, `no-sign-up`; emulator `masuk-action`, `panel-sign-out`, `room-actions`, `photo-actions`.
- Kamar: `rooms-panel.spec.ts` (perilaku), `rooms-photos.spec.ts`, `photo-upload-body.spec.ts`, `hidden-rooms.spec.ts`, `main-flow.spec.ts`, `catalog-reach.spec.ts` (tanggal tersedia), `price-prediction.spec.ts`; unit `room-form`, `room-format`, `photos`, `photo-resize`, `photo-upload-messages`.
- Beranda dan wawasan: `dashboard.spec.ts`, `owner-insights.spec.ts`, `business-indicators.spec.ts`, `maintenance-log.spec.ts`, `most-asked.spec.ts`; unit `room-dashboard`, `owner-insights`, `maintenance-log`, `indicators-view`, `room-completeness`; emulator `room-dashboard`.
- Promosi dan FAQ: `room-promotion.spec.ts`, `kost-faq.spec.ts` (perilaku panel `:385`); unit `room-promotion-view`.
- Cache: `standalone-prefetch.spec.ts`, `standalone-restart.spec.ts`.

### 9.2 Test yang diganti

Tampilan panel:

| Berkas | Diganti dengan |
| --- | --- |
| `e2e/sign-out.spec.ts:57` (latar kepala `rgb(30, 42, 43)`) | Keluar dari menu samping dan dari Lainnya; tidak ada kepala gelap |
| `e2e/rooms-panel.spec.ts:199`, `:242`, `:249`, `:254` (latar tidak aktif, garis putus draf) | latar `inactive-bg` v4, garis putus `unconfirmed-line` pada segmen Belum |
| `tests/design-tokens.test.ts` | satu tabel token dan pasangan (bagian 2–3) |
| `tests/dashboard-view.test.ts` (14) | susunan beranda v4, `buildAttentionItems`, kartu Klik WA |
| `tests/room-list-hidden.test.ts` (5) | daftar v4 dengan bagian draf dan nonaktif tidak tersaring |
| `tests/manager-guide.test.ts` (rujukan `panel-header.tsx` dan `*_LINK_TEXT` beranda) | rujukan ke `panel-nav.tsx`, halaman Lainnya, dan teks beranda baru; panduan diperbarui di commit yang sama |

Pernyataan tentang panel di dalam berkas test publik (pengecualian R17.2; bagian publik berkas-berkas ini tidak diubah):

| Berkas | Diganti dengan |
| --- | --- |
| `e2e/public-refresh.spec.ts:147` (bagian panel: "Belum terkonfirmasi" tetap kuning di panel) | pil Belum panel sama dengan publik (v4) |
| `e2e/public-refresh.spec.ts:202` ("the manager panel keeps the shared teal accent") | panel memakai `primary` dan token akar v4 |
| `e2e/public-figma-v4.spec.ts:1538` (pil panel 13 px dan "Terisi" gelap) | pil panel 12/16 dan "Terisi" v4 |
| `e2e/fonts.spec.ts:149`, `:154` (panel hanya Plus Jakarta) | panel dan masuk hanya Poppins dari `/_next/static/media`, tanpa host Google |
| `e2e/responsive-public.spec.ts` sekitar `:1003` (halaman masuk tanpa `theme-color`) | diperiksa ulang; diganti hanya bila pernyataannya tentang warna panel |
| `e2e/catalog.spec.ts:280` (jumlah per status sama dengan kotak jumlah `/pengelola/kamar`) | sama, dibaca dari jumlah di chip saringan |

Sorotan tombol Garis di halaman publik (pengecualian R17.2, K20, T13-4):

| Berkas | Diganti dengan |
| --- | --- |
| `tests/chat-widget.test.ts` (string kelas peluncur tertutup) | string yang sama ditambah `hover:text-primary-strong` |
| `tests/public-button.test.ts` (warna varian Garis) | pernyataan lama tetap, ditambah sorotan `primary-strong` di atas `primary-soft` |

Selektor perilaku yang berubah (makna sama):

- "Simpan status" (kontrol status lama): `catalog-reach`, `dashboard`, `main-flow`, `maintenance-log`, `rooms-panel`.
- "Tandai terverifikasi" / "Kembalikan ke draf": `kost-faq`, `main-flow`, `rooms-panel`.
- `nav` "Menu panel" dan tautan kepala: `maintenance-log`, `rooms-panel`, `dashboard`, `main-flow`, `sign-out`, `room-promotion`.
- Kamar tersembunyi di beranda: `dashboard`, `hidden-rooms`, `tests/emulator/room-dashboard.test.ts`.
- Tautan beranda: `dashboard.spec.ts`.

### 9.3 Test baru

- Unit: `buildAttentionItems` (urutan K7, butir hanya bila ada, gagal per sumber, simulasi berlabel, lencana = jumlah butir); `countDraftFaq`; `sumWhatsappClicks`; `parsePanelStatusFilter` (nilai dikenal, kosong, tidak dikenal); `undoStatusInput` (tanggal belum lewat, hari ini, sudah lewat, status bukan terisi); `buttonClass` sama dengan `publicButtonClass`; `chipClass` 44 px dan Lembut aktif.
- e2e: navigasi bawah dan menu samping (4 tab, `aria-current`, prefetch, tanpa navigasi bawah di Tambah/Ubah HP, tanpa data); `/pengelola/lainnya` 307 tanpa sesi; saringan tanpa JS; ubah status dari daftar, notifikasi, "Urungkan" berhasil, "Urungkan" dengan tanggal lewat, simpan gagal (Firestore emulator dimatikan atau permintaan diputus), "Urungkan" gagal, sesi habis; segmen nonaktif tanpa JS; isian Ubah kamar tidak hilang setelah status diketuk; satu tombol isi per layar panel di 5 ukuran; target 44 px (tab, chip, segmen, ikon, "Urungkan"); tanpa gulir mendatar di 5 ukuran; halaman publik tetap Poppins dan tanpa perubahan warna terhitung.

### 9.4 Bukti visual

Tangkapan `docs/panduan/` dibuat ulang dengan emulator dan data CONTOH di 360 px (dan 1280 px bila panduan memintanya). Tangkapan Figma tidak di-commit.

## 10. Risiko

- **Transisi warna:** begitu `accent` akar menjadi kuning, setiap `bg-accent text-surface` panel menjadi teks putih di atas kuning (1,55:1). Task 1 memetakan semua kelas `accent` panel dan halaman galat di commit yang sama, dan `design-tokens.test.ts` serta grep `accent` di `components/{panel,rooms,dashboard,indicators,promotion,sign-in}` dan `app/pengelola` menjadi pemeriksaannya.
- **Isian hilang saat status diketuk di Ubah kamar:** `router.refresh()` merender ulang komponen server. Mitigasi: segmen di luar `<form>` data, form klien tetap terpasang (kunci sama), dan test e2e R13.5.
- **Perubahan besar test e2e panel** (sekitar 150 test di 29 berkas membuka `/pengelola`): diganti per task di commit yang sama dengan padanannya, supaya gerbang tetap hijau.
- **Test panel tidak stabil yang sudah dikenal:** `business-indicators` R4.1 (`ECONNRESET`), `rooms-photos` R8.7, `photo-upload-body` (status `null`). Bila muncul di gerbang, dilaporkan apa adanya dengan nama test.
- **Huruf di layout akar:** halaman publik sudah memuat Poppins; memindahkannya ke akar tidak menambah berkas, tetapi halaman galat dan panel ikut memuatnya. Diperiksa `fonts.spec.ts`.
- **Dua event indikator per "Urungkan":** indikator hunian menghitung perubahan yang dibatalkan. Diterima sebagai keterbatasan (K4) dan dicatat di `docs/tampilan.md` dan panduan.
- **Notifikasi di layout:** konteks klien tanpa data; bila konteks tidak tersedia (misalnya JS mati), segmen tidak aktif dan tidak ada notifikasi.

## 11. Asumsi implementasi

Rincian yang ditetapkan saat mengerjakan task, sebelum kodenya ditulis. Statusnya asumsi sampai pemilik repo meninjaunya bersama laporan task itu.

| No | Task | Asumsi | Kriteria |
| --- | --- | --- | --- |
| PF14 | 4 | Tampilan "Sesi belum bisa diperiksa" milik `AdminGate` ikut memuat tombol Keluar (`SignOutButton`). Kepala lama yang selalu memuat Keluar hilang, dan di bawah 1024 px halaman itu tidak punya Keluar lain, padahal `admin-auth` R4.3 dan A3 meminta Keluar tetap bisa dipakai di sana. Gate tetap tidak merender data apa pun. | R5.11, R15.1 |
| PF15 | 4 | H1 beranda tetap "Ringkasan kamar" (`room-dashboard` D5, dipakai test sesi dan judul halaman). "Halo, Pengelola" adalah sapaan di kepala biru HP, bukan heading. Kepala biru HP (dengan tombol ikon Keluar, Q6) juga dirender saat bacaan kamar gagal, supaya Keluar tetap ada di beranda yang gagal dimuat. | R5.11, R7.1, R7.6, R16.5 |
| PF16 | 4 | Daftar navigasi ditulis sekali di `web/lib/panel-nav.ts` (fungsi murni dan data: label, `href`, `prefetch`, ikon, tab aktif) dan dipakai navigasi bawah, menu samping, halaman Lainnya, dan test. Penjaga `prefetch={false}` lama yang membaca `panel-header.tsx` membaca daftar ini. | R5.2–R5.7 |
| PF17 | 6 | Butir (3) "Perlu perhatian" adalah gabungan kamar aktif berstatus draf (`hiddenRooms` jenis draf) dan `incompleteRooms`, satu per kode, berurutan menurut kode. Rinciannya (Q3) menyebut kode, label "draf" bila draf, dan isian yang kurang (`completenessReasonText`); draf yang isiannya lengkap ditulis "Belum tampil di katalog sampai diverifikasi." Kamar tidak aktif tidak masuk butir ini; mereka tetap di daftar kamar (R9.6, R10.5). | R8.2, R8.5 |
| PF18 | 6 | Bacaan tambahan beranda hanya dianggap gagal untuk `AppError` `SERVICE_UNAVAILABLE` (bentuk `settle()` di `web/lib/server/dashboard-reads.ts`); error lain tetap diteruskan ke `error.tsx`, seperti `readOpenMaintenance` sebelumnya. Kegagalan satu kartu diuji di unit dengan pembaca palsu dan render beranda penuh, karena emulator tidak bisa menggagalkan satu koleksi saja. "Paling banyak ditanyakan" baru dibaca di Task 7, bersama kartunya. | R7.4, R7.5, R8.7 |
| PF19 | 6 | Teks beranda: judul kartu "Perlu perhatian"; butir (1) "Kamar [kode]: tanggal [tanggal] sudah lewat" (teks pengingat lama); (2) "[n] catatan perawatan belum selesai" ke `/pengelola/perawatan?status=belum-selesai`; (3) "[n] kamar draf atau datanya belum lengkap" dengan `<details>` "Lihat rincian"; (4) "[n] entri FAQ masih draf"; (5) "Tanggal mulai data resmi belum diisi"; (6) "[n] kamar tersedia siap dibagikan"; (7) "[n] kamar memakai data simulasi" berlabel "Simulasi"; gagal: "Catatan perawatan belum bisa dimuat.", "Entri FAQ belum bisa dimuat.", "Profil kost belum bisa dimuat."; kosong: "Tidak ada yang perlu diperhatikan." Di bawah teks setiap butir ada satu baris keterangan kecil seperti Figma `28:48` (misalnya "Perbarui status atau tanggal tersedia.", "Bagikan ke grup kampus atau cetak poster.", "Data uji coba, bukan data usaha."; butir gagal: "Muat ulang halaman ini sebentar lagi."), ikon hiasan di kotak Lembut, dan panah. Urutan butir mengikuti K7, bukan urutan contoh di Figma. Kartu Klik WA: judul "Klik WhatsApp", angka, "klik tombol WhatsApp di katalog, 30 hari terakhir ([awal]–[akhir])", "Klik dari sesi pengelola tidak dihitung. Ini bukan jumlah penyewa."; gagal: "Jumlah klik WhatsApp belum bisa dimuat." *(Revisi 15 Desember 2026: mulai `1024 px`, keempat kartu ringkasan atas sejajar tepi atas dan sama tinggi lewat grid 4 kolom `lg:items-stretch` + `lg:contents` pada `StatusBoxes`; kartu Klik WA selalu menampilkan `"30 hari terakhir"`, sedangkan keterangan panjang dan catatan berada dalam `<details>` bawaan berlabel `"Keterangan"` tanpa JS dan tetap terbuka otomatis di `< 1024 px` lewat `.whatsapp-clicks-details::details-content` di `globals.css`.)* Jumlahnya adalah total `bySource` dari `listWhatsappClickDaysWindow`, sama dengan halaman Indikator (R7.3). Mulai 1024 px kepala putih memuat H1 dan "Tambah kamar" Biru Sedang; karena itu ajakan "Tambah kamar" saat katalog kosong (R7.8) `lg:hidden`, supaya tetap satu tombol isi (R3.4). | R7.1, R7.3, R7.8, R8.2–R8.8 |
| PF20 | 7 | Kartu "Kamar" desktop (Q2): `recentCatalogRooms(rooms, 6)` di `web/lib/dashboard-recent-rooms.ts` (murni) memilih kamar katalog (aktif dan terverifikasi) dari bacaan `listAdminRooms()` yang sama, `statusUpdatedAt` terbaru dulu, yang tanpa waktu di akhir, seri menurut kode. Baris: kotak gambar mini berikon (`photo`/`photo-ink`, hiasan; foto mini sungguhan menyusul bersama baris daftar di Task 8), kode, "tipe · AC/Tanpa AC · depan/belakang" (`acLabel`, label rumah dari `room-filter`), harga (`formatMonthlyPrice`, atau "Harga belum diisi"), pil status, "Diperbarui" waktu pendek WIB, dan tautan ikon "Ubah [kode]" 44 px Lembut `prefetch={false}`. Chip "Semua N", "Tersedia N", "Terisi N", "Belum N" (nama aksesibel "Belum terkonfirmasi N") adalah tautan `chipClass` tidak aktif ke `/pengelola/kamar`, `?status=tersedia`, `?status=terisi`, `?status=belum` dari satu daftar murni `web/lib/room-list-filter.ts` yang dipakai lagi oleh Task 8; sebelum Task 8 daftar kamar mengabaikan parameter itu. "Lihat semua" ke `/pengelola/kamar`. Tanpa kamar katalog: "Belum ada kamar di katalog." Tanpa kontrol status di kartu ini. | R9.5, Q2 |
| PF21 | 7 | Teks dan bentuk bagian bawah beranda: "Paling banyak ditanyakan" (`panel-most-asked.tsx`, tanpa impor `components/catalog`) memuat ikon bintang `ink` di lingkaran `accent` (hiasan, daftar izin R3.5), keterangan "[sumber], [periode `formatClickPeriod`]. Klik dari sesi pengelola tidak dihitung. Jumlah klik, bukan jumlah penyewa.", baris kode, batang hiasan `primary` di atas `primary-soft` selebar klik dibagi klik terbanyak, dan "N klik"; kosong `MOST_ASKED_EMPTY_MESSAGE`; gagal "Kamar paling banyak ditanyakan belum bisa dimuat." (`role="alert"`). "Aksi cepat" (`lg:hidden`): empat kartu putih tautan minimal 44 px berikon (Tambah kamar, Bagikan, Poster, "Lihat katalog" ke `/` di tab baru dengan nama aksesibel "Lihat katalog (membuka tab baru)"). "Promosikan kamar tersedia": kartu `primary` `on-primary`, kalimat "Kirim daftar kamar tersedia ke grup kampus atau cetak poster A4 ber-QR.", "Bagikan" Kuning `onPrimary` di bawah 1024 px dan Garis putih di atas biru (garis 1,5 px dan teks `surface`, latar transparan, 5,17:1) mulai 1024 px *(keputusan pemilik 11 Des 2026, supaya "Tambah kamar" menjadi satu-satunya tombol isi beranda desktop)*, dan "Poster" Lembut, lingkaran hiasan putih 10% 96 px di sudut kanan bawah yang tidak menimpa teks maupun tombol. `prefetch` tautan Bagikan dan Poster mengikuti `PANEL_NAV_ITEMS`. Kolom kanan desktop: "Perlu perhatian", "Paling banyak ditanyakan", Promosikan. | R9.1–R9.4, R3.4, R3.5 |
| PF22 | 8 | Daftar kamar: `parsePanelStatusFilter` ditaruh di `web/lib/room-list-filter.ts` (daftar chip PF20), bukan berkas baru `panel-status-filter.ts`; `tersedia`, `terisi`, `belum` dikenali, sedangkan kosong, nilai lain, huruf besar, atau parameter ganda dianggap "Semua". Draf dan kamar nonaktif tetap di balik satu `<details>` "Tampilkan kamar nonaktif (N)" seperti sebelumnya (R10.5 "seperti sekarang", `room-management` R12): di dalamnya judul "Kamar draf" lalu bagian "Tidak aktif"; keduanya tidak ikut saringan dan tidak tampil bila 0. Setiap baris satu markup (bukan tabel kedua untuk desktop), supaya tautan dan segmen tiap kamar hanya ada sekali: wadah baris membawa `data-testid="room-row"` dan `data-code`; di dalamnya satu tautan Ubah `prefetch={false}` (gambar mini 56 px, kode, nama bila ada, "tipe · AC/Tanpa AC · depan/belakang" dari `web/lib/room-facts.ts`, harga, panah hiasan), segmen status di luar tautan, dan kaki ("Diperbarui …", label Draf/Simulasi, "Belum tampil di katalog"). Mulai 1024 px baris menjadi grid kolom Kamar, Harga, Status (segmen 304 px), Diperbarui, dengan baris judul kolom `aria-hidden`. Di Task 8 segmen dirender tanpa `onSelect` (nonaktif, sama dengan tanpa JS; Task 9 mengaktifkannya). Baris kamar nonaktif memakai pil status, bukan segmen, karena statusnya tidak tampil di publik dan "Aktifkan kembali" mengatur ulang statusnya (`room-management` R6.4). Teks: "[n] kamar di katalog."; tombol Biru Sedang bertuliskan "Tambah" di bawah 1024 px dan "Tambah kamar" mulai 1024 px, dengan nama aksesibel "Tambah kamar"; keterangan "Ketuk baris untuk ubah data dan foto."; saringan kosong "Tidak ada kamar katalog berstatus [label]." dengan tautan "Lihat semua kamar". Chip (`web/components/rooms/room-status-chips.tsx`, dipakai juga kartu Kamar beranda yang selalu tidak aktif): tautan `chipClass`, yang aktif `aria-current="page"`, nama aksesibel "[label] [jumlah]" ("Belum terkonfirmasi [jumlah]"), jumlah dari `summarizeCatalogRooms` atas bacaan yang sama dengan baris (R10.6); baris chip bergulir mendatar di HP. Memuat: kerangka judul, chip, dan tiga baris dengan tinggi minimal sama, ditambah teks "Memuat daftar kamar…" `role="status"`. **Tanpa JavaScript (R10.4, R11.13):** saringan berupa tautan GET biasa dan disaring di server, dan segmen dikirim `disabled` di HTML server. Isi halaman panel dialirkan di balik `Suspense` (`room-management` R1.7), yang tidak pernah ditampilkan browser tanpa JavaScript, dan masuk pengelola pun butuh JavaScript; jadi "tanpa JavaScript" diuji pada HTML server, bukan di browser dengan JavaScript mati (keterbatasan, berlaku untuk seluruh panel sejak `room-management`). Ditemukan saat Task 8: segmen tiga pilihan berbagi lebar menurut isinya (`flex-auto`, bukan tiga bagian sama), karena "Tersedia" dengan ikon tidak muat di sepertiga baris 360 px. | R10.1–R10.11 |
| PF23 | 9 | Ubah status dari daftar: konteks klien `StatusNoticeProvider` (`web/components/panel/status-notice.tsx`, tanpa data, R15.3) dipasang di `(panel)/layout.tsx` dan merender satu `StatusToast`. Notifikasi hanya satu; hilang saat ditutup, diganti simpan berikutnya, atau saat `usePathname` berubah (mengganti chip saringan tidak menghapusnya); tanpa hitung mundur. Setiap baris aktif memakai `web/components/rooms/room-row-status.tsx` (klien): sebelum hidrasi segmen nonaktif (`useSyncExternalStore`, nilai server `false`); pilihan baru langsung tampil terpilih dan baris itu saja `aria-busy`; status yang tampil mengikuti props setelah `router.refresh()`. Simpan memanggil `callAction(setRoomStatusAction, { code, status, availableFrom: null })`, aksi yang sama dengan halaman Ubah kamar (`adminAction`, aturan `availableFrom` di repositori, `statusUpdatedAt` waktu server, `revalidateAfterRoomChange`); tidak ada aksi baru. `web/lib/undo-status.ts` (murni): `undoStatusInput(prev, todayWib)` memakai `availableFrom` sebelumnya hanya bila status sebelumnya Terisi dan tanggal itu belum lewat (`>=` hari ini WIB), selain itu tanpa tanggal, dan mengembalikan `dateDropped`; `wibDateOf(now)` memakai selisih tetap +7 jam seperti `wibDate` di `lib/server/day.ts` (yang `server-only`). Teks: berhasil "Status [kode] disimpan. Katalog sudah diperbarui." dengan "Urungkan"; urungkan berhasil "Status [kode] dikembalikan ke [status]." ditambah "Tanggal tersedia lama ([tanggal]) sudah lewat, jadi dikosongkan." bila tanggal dibuang; gagal simpan: pesan server (atau pesan sambungan putus `callAction`) dalam `role="alert"`, segmen kembali, tanpa "Urungkan"; urungkan gagal: pesan server `role="alert"`, "Urungkan" tetap; sesi habis (`UNAUTHENTICATED`): pesan `adminAction` ditambah tautan "Masuk lagi" 44 px ke `/pengelola/masuk`. Keterangan daftar menjadi "Ketuk status untuk mengubah langsung. Ketuk baris untuk ubah data dan foto." Jam browser dipakai untuk "hari ini" saat urungkan; bila berbeda dengan server di sekitar tengah malam WIB, server menolak tanggal itu dan hasilnya tampil sebagai "Urungkan" gagal. | R11.1–R11.14, R15.2, R15.3 |
| PF24 | 10 | Tambah kamar, dicocokkan dengan tangkapan Figma `82:496` dan `86:1160` (12 Des 2026). Kepala: satu tautan Kembali ke `/pengelola/kamar` bernama "Kembali ke daftar kamar"; di bawah 1024 px berupa tombol ikon panah 44 px berlatar `primary-soft` (teksnya hanya untuk pembaca layar), mulai 1024 px berupa tautan biru dengan panah dan teks terlihat, seperti Figma. H1 "Tambah kamar" dan keterangan lama ("Kamar baru tersimpan sebagai draf dengan status belum terkonfirmasi, dan belum tampil di katalog.") tetap di semua lebar. Satu `<form>` berisi kartu putih "Data kamar" (Kode, Nama kamar (opsional), Tipe, Harga per bulan, Panjang dan Lebar, chip "Letak kamar", chip "Pendingin"), "Fasilitas kamar" (kotak centang baku dua kolom lalu fasilitas lainnya), dan "Sumber data" (`NEW_ROOM_SOURCE_TEXT`); mulai 1024 px dua kolom, kiri Data kamar, kanan Fasilitas dan Sumber data (sama dengan `86:1160`). Ikon hiasan di kiri kolom: kode berikon dokumen tidak ada di `icons.tsx`, jadi hanya harga yang berikon (`BanknoteIcon`, K14); kolom lain tanpa ikon. Pilihan AC pindah dari kartu fasilitas ke kartu Data kamar dengan judul grup "Pendingin" seperti Figma; label pilihannya tetap "Ada AC" dan "Tanpa AC" (Figma "AC"/"Non-AC"), karena R12.3 menjaga isian dan teks lama. Chip pilihan: `label` `relative` dengan `chipClass({ active })`, berisi radio asli `appearance-none absolute inset-0 rounded-full` yang menerima klik dan cincin fokus akar, dengan teks label terlihat, 44 px. Bilah menempel `sticky bottom-0` di dalam `<form>` yang sama (`data-panel-save-bar`, putih, garis atas `card-line`, bayangan, ruang `safe-area`): pesan form, tombol Biru Besar "Simpan kamar", dan keterangan "Kamar baru tersimpan sebagai draf. Foto ditambahkan sesudah kamar tersimpan." (Figma); mulai 1024 px tombol di kanan selebar 260 px. `globals.css`: `html:has([data-panel-save-bar])` memberi `scroll-padding-bottom: 160px`, supaya isian yang difokus tidak tertutup bilah. Kolom memakai `textFieldClass` v4 dari `form-styles.ts` (Ubah kamar ikut, karena isiannya sama). Validasi, `createRoomAction`, `create()`, request ID, dan semua pesan tidak berubah. | R12.1–R12.5, R5.8 |
| PF25 | 11 | Ubah kamar, dicocokkan dengan tangkapan Figma `28:438` dan `86:744` (12 Des 2026), dengan K15 dan K16. **Kepala:** tautan Kembali bersama (PF24); di HP label kecil "Ubah kamar" di atas H1; H1 tetap "Kamar [kode]" (judul desktop Figma, dan dipakai test sesi); keterangan "Kode kamar tidak bisa diubah. Kamar tampil di katalog bila aktif dan terverifikasi."; tautan Lembut "Lihat publik" berikon mata ke `/kamar/[kode]` di tab baru (nama "Lihat publik (membuka tab baru)"), hanya bila kamar ada di katalog (aktif dan terverifikasi), karena halaman publik kamar lain menjawab tidak ditemukan; selain itu label "Belum tampil di katalog". `SimulatedBadge` beserta catatannya tetap di atas kartu. **Susunan:** delapan kartu putih (`section` berjudul H2, `data-edit-section`) dalam urutan K16; HP satu kolom; mulai 1024 px grid `minmax(0,1fr) 340px` dengan dua pembungkus kolom, kiri Status, Foto, dan satu `<form aria-label="Data kamar">` berisi kartu Data kamar dan Fasilitas kamar beserta bilahnya, kanan Perkiraan harga, Verifikasi, Keaktifan, Sumber data. **Status** (`room-edit-status.tsx`, klien): segmen yang sama dengan daftar lewat hook bersama `use-room-status-save.ts` (simpan saat diketuk, `setRoomStatusAction` tanpa tanggal, notifikasi tata letak dengan "Urungkan", status terpilih tidak mengirim apa pun, nonaktif sebelum hidrasi); "Diperbarui [waktu WIB lengkap]" (`status-time`); catatan "Menyimpan status yang sama tetap memperbarui waktunya, sebagai tanda status sudah dipastikan ulang."; tombol Garis 44 px "Status masih benar" (K15) yang mengirim status tersimpan dengan tanggal tersimpan bila belum lewat (aturan `undoStatusInput`), dengan notifikasi `statusSavedText` (ditambah kalimat tanggal lewat bila tanggal dikosongkan) tanpa "Urungkan". Hanya bila status tersimpan Terisi: teks tanggal tersimpan (`stored-available-from`), isian tanggal (`min`/`max` dari server, label dan petunjuk lama), dan tombol Garis "Simpan tanggal" (Q4) yang memanggil `setRoomStatusAction({ code, status: "occupied", availableFrom })` (kosong menghapus tanggal); hasilnya pesan di kartu ini (`savedAvailableFromText`, atau "Tanggal tersedia dikosongkan."; gagal: pesan isian `availableFrom` dan tanggal yang diketik tetap). **Data dan Fasilitas:** kode tampil terkunci (gembok, latar `primary-soft`, `room-code`) dengan "Kode tidak bisa diubah setelah kamar dibuat.", tanpa elemen `label` supaya tidak dianggap isian; isian dan aturan kirim lama tetap; bilah menempel `SaveBar` dengan pesan form, "Simpan perubahan" Biru Besar, dan "Terakhir disimpan [updatedAt WIB]" (`saved-time`; `updatedAt` diperbarui oleh setiap simpan kamar, termasuk status). Bilah berada di dalam form, jadi menempel di dasar layar selama kartu Data kamar atau Fasilitas terlihat, tidak di atas kartu lain; ini sejalan dengan K15 bahwa bilah hanya untuk data dan fasilitas, dan berbeda dari Figma yang menaruhnya di dasar halaman. Form tidak memakai `key`, jadi `router.refresh()` dari kartu lain tidak mengosongkan isian (R13.5). **Verifikasi** (`verification-control.tsx`): segmen `radiogroup` "Verifikasi kamar [kode]" dua radio Draf/Terverifikasi 44 px, terpilih Lembut berikon centang, tombol panah memakai `segmentKeyAction(…, 2)`, nonaktif sebelum hidrasi; ketuk memanggil `updateRoomAction` dengan `verificationStatus`, pilihan baru langsung tampil; gagal: segmen kembali dan pesan di kartu (`role="alert"`, pesan isian lalu pesan umum); berhasil: pesan lama di kartu dan `router.refresh()`; status terpilih tidak mengirim apa pun. **Lain:** Keaktifan, Foto, Perkiraan harga, dan Sumber data tetap dengan aksi dan teksnya; kelas v4 (kartu, "Aktifkan kembali" dan "Unggah foto" menjadi Garis, "Ya, nonaktifkan" garis merah, "Pilih foto" bergaris putus, label "Internal" di Perkiraan harga), sehingga "Simpan perubahan" satu-satunya tombol isi. Notifikasi status di halaman form HP dinaikkan di atas bilah simpan. `status-control.tsx` dihapus. | R13.1–R13.13, R5.8, R15.2 |
| PF26 | 12 | Halaman panel tanpa frame: hanya kelas; susunan, teks, dan perilaku tetap (K1). **Judul:** H1 `26/34` berat 700 dan `30/38` mulai 1024 px (`pageTitleClass`), sama dengan beranda dan Lainnya; H2 `18/26` berat 600 (`sectionTitleClass`). Angka besar dan judul yang memakai `font-extrabold` menjadi `font-bold`, karena Poppins hanya dimuat sampai 700. **Garis (K18):** satu sumber `outlineToneClass` di `form-styles.ts`, dari varian `outline` `buttonClass`, ditambah keadaan nonaktif (`ink-3`); `secondaryButtonClass` memakainya dan tombol sekunder yang ditulis tangan di panel diganti dengannya, dengan tinggi, lebar, dan ukuran huruf yang sama seperti sebelumnya. Termasuk "Pilih foto" (garis putus biru) dan "Tampilkan kamar nonaktif". K18 menggantikan garis `control-line` pada PF24 dan PF25. **Biru:** tombol tulis tangan "Terapkan", "Salin teks", "Cetak", dan "Simpan profil" memakai `buttonClass` atau `primaryButtonClass`; ukuran target tetap minimal 44 px. **Kolom:** select, input, dan textarea memakai `textFieldClass` atau `textAreaClass` (latar `page`, tepi `control-line`); baris pilihan Profil kost memakai `choiceRowClass`. **FAQ (K19):** kelas "Tambah FAQ" mengikuti `editingId`. **Cetak:** semua kelas `print:` poster dan ringkasan bulanan tetap, sehingga poster tetap hitam putih dan ringkasan tetap satu halaman A4. | R14.1, R14.2, R14.4, R3.1, R3.6 |
| PF27 | 15 | Daftar kamar di 1024–1199 px (K20, T13-2). Semua kelas kolom di `room-list.tsx` dan kerangka memuatnya pindah dari `lg:` ke `min-[1200px]:`, jadi PF22 "mulai 1024 px" untuk kolom berlaku mulai 1200 px. Di 1024 px isi halaman hanya 704 px, sedangkan kolom tetap beserta jaraknya sudah lebih dari 660 px, sehingga kolom kode menyusut sampai 0 px. Di 1024–1199 px baris berupa kartu yang sama dengan 768–1023 px; mulai 1200 px susunannya tidak berubah. Baris "Tidak aktif" masuk 12 px di tiap sisi dan memuat pil, bukan segmen, jadi kolom statusnya 280 px (bukan 304 px) supaya kode muat satu baris di 1200 px. | R10.1, R10.7 |
| PF28 | 16 | Kartu Promosikan (K20, T13-1) hanya dirender bila `summary.catalog.byStatus.available > 0`, angka yang sama dengan kotak "Tersedia" dan butir "[n] kamar tersedia siap dibagikan" (PF19). Kamar draf, tidak aktif, terisi, dan belum terkonfirmasi tidak menampilkannya. Dengan begitu ajakan "Tambah kamar" saat katalog kosong (R7.8) dan "Bagikan" Kuning tidak pernah ada bersamaan (R3.4). Tanpa pengganti di tempatnya. | R9.4, R3.4 |
| PF29 | 17 | Panah `<details>` (K20, T13-3): `motion-reduce:transition-none` di samping `transition-transform`, per panah, bukan aturan akar, supaya halaman publik tidak ikut berubah. Arahnya tetap berganti, karena itu penanda keadaan terbuka, bukan gerak. Transisi warna pada tautan dan tombol tetap. Dengan ini daftar pengecualian `KNOWN_FINDINGS` kosong, jadi mekanismenya dihapus dari test. | R16.3 |
| PF30 | 18 | Sorotan tombol Garis (K20, T13-4): varian `outline` di `ui/button-class.ts` ditambah `hover:text-primary-strong`; tepi tetap `primary`. Tiga Garis yang kelasnya ditulis tangan ikut: "Tampilkan kamar nonaktif", "Pilih foto" (`group-enabled:`, supaya keadaan nonaktif tetap `ink-3`), dan peluncur chat publik. Tombol publik "Cari kamar" berlatar biru mulai 1024 px, jadi mendapat `lg:hover:text-surface`; tanpa itu teksnya hilang di atas `primary-strong`. "Bagikan" Garis putih di kartu Promosikan (di atas biru) tidak berubah. | R3.1, R4.2, R17.1, R17.2 |
| PF31 | 19 | Angka Indikator (K20, T13-8): `tabular-nums` di keempat tabel dan di jumlah pemakaian saringan; kolom angka sudah rata kanan dan dijaga test. Berkas Poppins dari `next/font/google` ternyata tidak memuat angka berlebar sama (fitur `tnum`): lebar "1" sekitar setengah lebar "4", dengan atau tanpa `tabular-nums`. Jadi kelasnya benar tetapi belum terlihat bedanya sampai hurufnya mendukung. Huruf tidak diganti. | R14.1 |
| PF32 | 20 | Sentuh (K20, T13-9): `-webkit-tap-highlight-color` di `html` (diwariskan ke semua elemen) dan `touch-action: manipulation` di `:is(a, button, summary, label, input, select, textarea)`, tanpa `[data-theme="public"]`. Nilai terhitung di halaman publik sama. Kontrol pilihan tanpa elemen asli (`role="radio"`) di panel adalah `button`, jadi ikut tercakup. | R4.6, R17.1 |
| PF33 | 21 | Kode kamar satu baris dan label kotak status (K20, T13-10). (a) Satu komponen `web/components/ui/room-code.tsx`: `RoomCode` (`whitespace-nowrap`) dan `TextWithRoomCode`, yang membungkus kode di dalam kalimat tanpa mengubah teksnya. Dipakai di daftar kamar, kartu Kamar, "Perlu perhatian", "Paling banyak ditanyakan", Indikator, Ringkasan, judul, kotak kode, dan konfirmasi "Nonaktifkan" di Ubah kamar, pesan simpan Tambah kamar, notifikasi status, Perawatan, dan sumber di Chatbot. (b) Kode paling panjang 20 karakter; mulai 15 karakter hurufnya lebih kecil di tempat sempit (minimal 12 px). (c) Di daftar kamar mulai 1200 px kolom kode sekitar 106 px, jadi kode di atas 9 karakter melebar ke atas kolom harga dan harga turun ke baris keterangan. (d) "Paling banyak ditanyakan" memakai satu kolom kode selebar kode terpanjang (`subgrid`), batang mengisi sisanya, dan "Simulasi" berada di bawah kode. (e) Kotak status beranda di bawah 640 px: jarak samping 8 px dan label 12/16 px, sehingga "Belum terkonfirmasi" berakhir minimal 8 px dari tepi kotak di 360 px. (f) Tidak termasuk: teks bebas (isi jawaban chatbot, catatan perawatan) dan isi kotak teks atau pilihan. (g) Kartu "Kamar" di beranda: lebar isinya 484 px mulai 1280 px, sedangkan tabel lima kolomnya butuh minimal 550 px, jadi kolom tombol pensil sudah keluar dari kartu sebelum task ini. Mulai 1280 px waktunya ditulis di bawah pil status dan jarak sel 8 px, sehingga kode sampai 12 karakter muat. Dengan kode yang jauh lebih panjang tabel digulir di dalam kartunya. | R4.6, R7.2, R9.1, R9.5, R10.7, R16.2, R16.6, R16.7 |
| PF34 | 9 (perbaikan) | Setelah "Urungkan" berhasil, `useRoomStatusSave` langsung menampilkan status yang dikembalikan. Sebelumnya pilihan di layar hanya dibuang saat status dari server berubah. Bila "Urungkan" diketuk sebelum halaman selesai dimuat ulang, status dari server tetap sama (Terisi ke Terisi), sehingga segmen terus menampilkan status yang sudah diurungkan. Data yang tersimpan selalu benar. | R11.6 |
| PF35 | 9, 11 (perbaikan) | `useRoomStatusSave` menyimpan pasangan `{ status, availableFrom }` terakhir yang diketahui tersimpan di server (diperbarui seketika di state dan ref saat `select`, `confirm`, atau `undo` berhasil, tanpa menunggu `router.refresh()`) dan memakai kunci sinkron `useRef` bersama untuk `select`, `confirm`, dan `undo` (didukung `runningUndo` ref di `StatusNoticeProvider`, dengan `UndoRun` boleh mengembalikan `null` saat baris masih sibuk). Prop hasil `router.refresh()` yang tertinggal diabaikan selama belum cocok dengan hasil simpan lokal terakhir (`expected`), sementara pembaruan prop dari luar saat tidak ada simpan tertunda (seperti "Simpan tanggal" atau "Aktifkan kembali") tetap tersinkron. | R11.2, R11.6, R13.2, R13.13 |
