# Catatan uji — public-refresh

Spec `.kiro/specs/public-refresh/` (disetujui pemilik repo dengan catatan, 9 Desember 2026). Semua hasil di bawah berasal dari eksekusi nyata di PC pemilik repo; log di `F:\kost-scratch\` (di luar repo). Tidak ada deploy.

Data uji: emulator `demo-kost-umik-susi` dengan kamar buatan (kode `E2E-...` dan `CONTOH-0x`); tidak ada nilai produksi.

## Task 1 — Token publik: dokumen, timpaan di layout `(public)`, dan test token

Perubahan:

- `docs/tampilan.md`: token baru `backdrop` (#E3E8EF) di "Token warna"; tabel baru "Token timpaan halaman publik" (`page` #F2F3EF, `accent` #1F3A7A, `accent-hover` #172C5E) dan "Pasangan warna halaman publik" (22 pasangan); arah 60-30-10 dan bayangan lapisan depan.
- `docs/keputusan.md`: tiga baris baru (spec, dua isian profil di `/`, aksen Nila terpisah dari panel dan keterbatasan poster/kartu bagikan teal, satu huruf).
- `web/lib/public-theme.ts` (`PUBLIC_THEME_OVERRIDES`, `publicThemeStyle`), `web/app/(public)/layout.tsx` (pembungkus `data-theme="public"`), `web/app/globals.css` (`--color-backdrop`, `--shadow-front`).
- `web/tests/design-tokens.test.ts`: tabel timpaan sama persis dengan `PUBLIC_THEME_OVERRIDES` dan dipakai layout; setiap pasangan publik memenuhi minimumnya dengan nilai timpaan dan kontras hitungannya benar; pasangan wajib (tautan Nila di atas `page`, `surface`, `backdrop`; teks `surface` di atas Nila; garis isian dan fokus di atas `page`) ada.
- `web/e2e/public-refresh.spec.ts`: latar Kapur dan `--color-accent` Nila di `/`, `/kamar/E2E-R-01`, `/biaya-dan-aturan`; tautan "Buka di Google Maps" dan garis fokusnya Nila; tombol "Tambah kamar" panel tetap teal dan panel tanpa pembungkus publik.

| Langkah | Log | Hasil |
| --- | --- | --- |
| `design-tokens.test.ts` | — | 75/75 lulus (dijalankan sebelum gerbang) |
| `npx tsc --noEmit`, `npm run lint` | `log-1600` | 0 error, 0 masalah |
| `npm run test:all` | `log-1601` | Unit 94 berkas / 1.598 test, emulator 48 berkas / 843 test, semua lulus |
| `npm run test:e2e` | `log-1602` | 307/307 lulus |

Catatan: e2e panel yang memeriksa warna (`rooms-panel.spec.ts`, `sign-out.spec.ts`) lulus tanpa diubah (R2.5).

Skrip penggantian satu baris (diizinkan `CLAUDE.md` bagian 2, `git diff` diperiksa sebelum commit): saat menulis spec, `sed -i` dipakai di `.kiro/specs/public-refresh/requirements.md` untuk mengganti nama token `sky` menjadi `backdrop` dan satu baris penanda pertanyaan.

## Task 2 — Pembaca fakta profil kost dan judul pembuka

Perubahan:

- `web/lib/server/public-kost-facts.ts`: `toPublicKostFacts`, `readPublicKostFacts`, dan `loadPublicKostFacts` (per permintaan, `connection()` dan `React.cache`). Hanya `gender` dan `electricityIncluded === "termasuk"` yang keluar. Profil tidak ada, nilai tidak sah, atau Firestore gagal memberi `{ gender: null, electricityIncluded: false }`; log hanya berisi nama jenis error.
- `web/lib/catalog-hero-text.ts`: `heroTitle(gender)` (koreksi 1 pemilik repo), paragraf pembuka (15 kata), teks butir listrik, dan label tombol utama.
- `web/lib/server/revalidate.ts`: `revalidateAfterKostProfileChange` kini juga me-revalidate `/` (R1.11). Komentar `web/lib/server/kost-profile.ts` diperbarui.
- Test unit `web/tests/public-kost-facts.test.ts` (judul untuk `putra`, `putri`, `campur`, `null`; paragraf paling banyak 20 kata; tanpa kata biaya atau watt; hanya dua kunci; `tidak` dan `tidak_diketahui` tanpa butir listrik; profil kosong; Firestore gagal) dan `web/tests/revalidate.test.ts` (diperbarui).
- Test emulator `web/tests/emulator/public-kost-facts.test.ts`: sebelum profil disimpan, `putra` + `termasuk`, `putri` + `tidak` / `tidak_diketahui`, `campur`, dan dokumen dengan `gender` tidak sah.

| Langkah | Log | Hasil |
| --- | --- | --- |
| `npx tsc --noEmit`, `npm run lint` | `log-1603` | 0 error, 0 masalah |
| `npm run test:all` | `log-1604` | Unit 95 berkas / 1.608 test, emulator 49 berkas / 848 test, semua lulus |
| `npm run test:e2e` | `log-1605` | 307/307 lulus |

Catatan: pembuka katalog belum memakai pembaca ini; itu Task 3.

## Task 3 — Pembuka katalog baru

Perubahan:

- `web/components/catalog/hero-houses.tsx` (baru): SVG dua rumah, `aria-hidden`, tanpa `<text>`, warna dari token (`ink-3`, `surface`, `card-line`, `backdrop`).
- `web/components/catalog/catalog-hero.tsx`:
  - H1 dari profil di batas Suspense sendiri, dengan fallback judul umum;
  - paragraf 15 kata, tanpa label kecil di atas judul;
  - tombol utama di semua ukuran, dengan bayangan `shadow-front`;
  - "Tanya pengelola" bergaris dengan ikon `ink`, tablet ke atas;
  - daftar fakta (tersedia dengan ikon centang, listrik dengan satu tautan, AC, rumah) di ruang cadangan 166 px;
  - tautan FAQ pembuka hanya bila butir listrik tidak tampil;
  - bidang Langit: di bawah 1024 px kotak judul, mulai 1024 px seluruh baris pembuka sampai di bawah kartu Lokasi.
- `web/app/(public)/page.tsx`: pembuka `lg:self-stretch`. `catalog-contact.tsx`: kartu Lokasi `lg:relative lg:self-center`, sehingga digambar di atas bidang Langit dan tetap segaris tengah dengan pembuka.
- `web/app/globals.css`: `@keyframes hero-houses-drift` dan `.hero-houses` dengan `animation-timeline: view()` di dalam `prefers-reduced-motion: no-preference` dan `@supports`.
- `web/e2e/public-refresh.spec.ts`:
  - mirror test di 360x800 untuk `putra` + `termasuk`, `putri` + `tidak`, `campur` + `tidak_diketahui`, dan tanpa profil;
  - label tombol saat tidak ada kamar tersedia;
  - warna pil tersedia berbeda dari tombol;
  - di 5 ukuran: tinggi H1 umum sama dengan H1 ber-jenis, dan kotak fakta tepat 166 px;
  - gambar dekoratif dan satu-satunya elemen dengan `animation-timeline`;
  - gerak dikurangi membuat `animation-name` menjadi `none`;
  - teks pembuka tidak menimpa gambar di 5 ukuran;
  - kartu Lokasi menutupi sebagian gambar di 1280 px.
- `web/e2e/catalog.spec.ts` dan `web/e2e/chatbot-widget.spec.ts`: H1 lama diganti judul umum.

Revisi selama task (dicatat di `design.md` 4.1, 4.3, 4.4, 9):

- Putaran subset pertama (`log-1606`) gagal 6 test:
  - tinggi H1 ber-jenis di 1024/1280/1920 lebih besar dari H1 umum (tiga baris lawan dua);
  - dua `hero-available-cta` terbaca sebelum streaming selesai;
  - kartu Lokasi belum termuat saat diukur;
  - pusat pembuka dan Lokasi berselisih 4,125 px di 1024x768 karena `lg:items-start` di grid.
- Perbaikan:
  - judul dan paragraf memakai lebar penuh mulai 1024 px;
  - test menunggu streaming;
  - Lokasi `lg:self-center`.
- Putaran kedua (`log-1607`) lulus 28/28. Tangkapan layar di folder hasil test diperiksa: ruang cadangan fakta membuat jarak kosong antara fakta dan tombol. Tombol utama dipindah ke atas daftar fakta, dan tautan FAQ dimasukkan ke ruang cadangan.
- Putaran ketiga (`log-1608`, `public-refresh`, `responsive-public`, `catalog`, `kost-faq`) lulus 59/59. Tangkapan layar 360, 768, 1024, dan 1280 diperiksa satu per satu.

Penggantian satu baris lewat `sed` (diperiksa dengan `git diff`):

- H1 lama di `e2e/catalog.spec.ts` (2 tempat) dan `e2e/chatbot-widget.spec.ts` (1 tempat);
- kelas `lg:self-center` di `catalog-contact.tsx`;
- `lg:min-h-[3lh]`, yang ditambahkan lalu dihapus lagi;
- delapan baris `page.goto("/")` yang diganti `openCatalog(page)` di `e2e/public-refresh.spec.ts`.

| Langkah | Log | Hasil |
| --- | --- | --- |
| `npx tsc --noEmit`, `npm run lint` | `log-1609` | 0 error, 0 masalah |
| `npm run test:all` | `log-1610` | Unit 95 berkas / 1.609 test, emulator 49 berkas / 848 test, semua lulus |
| `npm run test:e2e` | `log-1611` | 326/326 lulus |

Belum diuji: kehalusan gerak di HP sungguhan (Safari dan Firefox tidak mendukung `animation-timeline`; di sana gambar diam sesuai R4.4). Tangkapan layar bukti di `docs/testing/responsive-public/` baru diperbarui di Task 9.

## Task 4 — Aksen di header, blok kontak, dan tombol WhatsApp umum

Perubahan:

- `catalog-header.tsx`: kotak logo `ink`; tombol "Chat" / "Chat pengelola" (dan jalur `#tanya-pengelola`) bergaris `control-line`, teks `ink`. Header ini juga dipakai halaman kamar.
- `catalog-contact.tsx`: blok "Ada pertanyaan?" menjadi kartu `surface` bergaris `card-line`, judul `ink`, teks `ink-2`; "Tanya chatbot" di blok (HP) bergaris `control-line`.
- `ask-manager-link.tsx`: "Tanya pengelola" berlatar aksen, teks `surface`, bayangan `shadow-front`; catatan nomor kosong `ink-2`.
- `public-faq-view.tsx`: blok "Masih ada pertanyaan lain?" ikut menjadi kartu `surface` di task ini (bukan Task 7), karena memakai `AskManagerLink` yang sama; tanpa itu tombol aksen berada di atas latar aksen. "Lihat semua kamar" di blok itu bergaris.
- `e2e/public-refresh.spec.ts`:
  - `accentButtonsPerScreen` menggulir per tinggi layar dan menghitung `a, button` terlihat yang latarnya aksen;
  - `/` di 5 ukuran harus paling banyak 1;
  - header tanpa latar aksen, dan blok tanya berlatar putih dengan satu tombol aksen.
  - Daftar `PENDING` mengecualikan sementara "Terapkan" (Task 5) dan launcher chat (Task 8); tiap task menghapus barisnya.

Percobaan negatif (`design.md` 13):

- `catalog-header.tsx` disalin ke `F:\kost-scratch\neg-t4\`, lalu kelas tombol header dikembalikan ke latar aksen lewat `sed`.
- Hasil (`log-1613`): 6 test gagal, yaitu kelima ukuran dengan pesan "accent buttons on one screen: Chat pengelola | Lihat kamar tersedia" (360 px: "Chat | Lihat kamar tersedia") dan test header.
- Berkas dipulihkan dari salinan; `sha256sum -c` menyatakan `OK`.

Penggantian satu baris lewat `sed` (diperiksa dengan `git diff`): kelas di `catalog-header.tsx`, `ask-manager-link.tsx`, `catalog-contact.tsx`, dan `public-faq-view.tsx`.

| Langkah | Log | Hasil |
| --- | --- | --- |
| Subset e2e (`public-refresh`, `catalog`, `kost-faq`, `responsive-public`) | `log-1612` | 65/65 lulus |
| `npx tsc --noEmit`, `npm run lint` | `log-1614` | 0 error, 0 masalah |
| `npm run test:all` | `log-1615` | Unit 95 / 1.609, emulator 49 / 848, semua lulus |
| `npm run test:e2e` | `log-1616` | 332/332 lulus |

## Task 5 — Kartu kamar dan saringan

Perubahan:

- `room-card.tsx`:
  - kode kamar pindah ke pelat `card-code` di tepi bawah foto (`absolute bottom-0 translate-y-1/2`, latar `surface`, garis `card-line`, bayangan `shadow-front`);
  - badan kartu `pt-8`, sehingga pelat tidak menutupi baris tipe;
  - harga `ink` dengan `tabular-nums`.
- `room-filter-form.tsx`:
  - segmen terpilih dan "Terapkan" berlatar `ink` (hover `ink-2`);
  - ikon saringan `ink-2`;
  - kotak centang `accent-ink`.
- `tests/room-card.test.ts`: kelas pelat, posisi pelat di dalam kotak foto sebelum harga, harga `text-ink`, tanpa `text-accent`.
- `e2e/catalog.spec.ts`: kode diperiksa di `card-code`, baris pertama berisi tipe saja (2 tempat).
- `e2e/public-refresh.spec.ts`:
  - di 360 dan 1280 px, pelat memotong tepi bawah foto tepat di tengahnya (selisih paling banyak 1 px);
  - baris tipe di bawah pelat, dan warna harga `ink`;
  - segmen terpilih dan "Terapkan" berwarna `ink`;
  - baris `PENDING` Task 5 dihapus.
- Kartu "Paling banyak ditanyakan" tidak memakai `RoomCard`, jadi tinggi ruang memuatnya tidak berubah.

Kegagalan di subset pertama (`log-1617`, 92 lulus, 3 gagal) dan perbaikannya:

- `catalog.spec.ts`, test simulasi, masih mengharapkan kode di baris tipe. Diperbaiki.
- Test pelat di 360 dan 1280 px mengukur `<p>` pertama kartu. Pada kamar tanpa foto, `<p>` itu adalah teks pengganti foto. Diperbaiki dengan mencari baris yang memuat tipe "Standar".
- Putaran ulang kedua spec itu (`log-1618`) lulus 57/57.

Penggantian satu baris lewat `sed` (diperiksa dengan `git diff`): kelas di `room-filter-form.tsx`, dua baris `e2e/catalog.spec.ts`, dan satu baris `e2e/public-refresh.spec.ts`.

| Langkah | Log | Hasil |
| --- | --- | --- |
| `npx tsc --noEmit`, `npm run lint` | `log-1619` | 0 error, 0 masalah |
| `npm run test:all` | `log-1620` | Unit 95 / 1.610, emulator 49 / 848, semua lulus |
| `npm run test:e2e` | `log-1621` | 335/335 lulus |

## Task 6 — Halaman kamar

Perubahan (semuanya penggantian kelas satu baris lewat `sed`, diperiksa dengan `git diff`):

- `room-detail-view.tsx`: harga detail `ink` dengan `tabular-nums`, centang fasilitas `ink-3`.
- `whatsapp-bar.tsx`: harga di bilah bawah `ink`.
- `whatsapp-button.tsx`: tombol WhatsApp kamar tetap aksen, ditambah `shadow-front` (lapisan depan, R3.4).
- `room-gallery.tsx`: garis thumbnail aktif `ink`.
- `site-location.tsx`: ikon penanda peta `ink-3`.
- `public-faq-link.tsx`: panah tombol bergaris halaman kamar `ink`.
- Tautan "Semua kamar", breadcrumb, "Buka di Google Maps", dan tautan FAQ pembuka tetap aksen (tautan).
- `e2e/public-refresh.spec.ts`:
  - "satu aksen per layar" untuk `/kamar/E2E-R-01` di 5 ukuran;
  - tombol WhatsApp kamar berlatar aksen dengan bayangan;
  - harga detail dan harga bilah `ink`;
  - centang fasilitas `ink-3`.

Tangkapan layar halaman kamar di 1280 px dari folder hasil test diperiksa: satu-satunya latar aksen adalah tombol "Tanya kamar ini lewat WhatsApp", di luar launcher chat (Task 8).

| Langkah | Log | Hasil |
| --- | --- | --- |
| Subset e2e (`public-refresh`, `room-detail`, `responsive-public`, `kost-faq`) | `log-1622` | 69/69 lulus |
| `npx tsc --noEmit`, `npm run lint` | `log-1623` | 0 error, 0 masalah |
| `npm run test:all` | `log-1624` | Unit 95 / 1.610, emulator 49 / 848, semua lulus |
| `npm run test:e2e` | `log-1625` | 341/341 lulus |

## Task 7 — `/biaya-dan-aturan`

Perubahan:

- `public-faq-view.tsx`: label "Informasi umum · ..." menjadi `ink-3`, dan hover chip topik menjadi garis `ink` (dua baris `sed`, diperiksa dengan `git diff`).
- Blok bawah sudah menjadi kartu `surface` di Task 4. "Lihat semua kamar" bergaris, dan "Kembali ke katalog kamar" tetap tautan aksen.
- `e2e/public-refresh.spec.ts`:
  - `seedFaqEntries` membuat tiga entri FAQ buatan terverifikasi;
  - "satu aksen per layar" di 5 ukuran;
  - label `ink-3`, blok bawah putih, "Tanya pengelola" aksen, "Lihat semua kamar" berlatar putih.
- `kost-faq.spec.ts` lulus tanpa diubah.

| Langkah | Log | Hasil |
| --- | --- | --- |
| Subset e2e (`public-refresh`, `kost-faq`) | `log-1626` | 46/46 lulus |
| `npx tsc --noEmit`, `npm run lint` | `log-1627` | 0 error, 0 masalah |
| `npm run test:all` | `log-1628` | Unit 95 / 1.610, emulator 49 / 848, semua lulus |
| `npm run test:e2e` | `log-1629` | 347/347 lulus |

## Task 8 — Widget chat

Perubahan di `chat-widget.tsx` (delapan baris kelas lewat `sed`, diperiksa dengan `git diff`):

- latar `ink`: launcher (dengan `shadow-front`, hover `ink-2`), kotak ikon kepala panel, dan gelembung pesan pengguna;
- hover pil pertanyaan cepat bergaris `ink`;
- WhatsApp varian `option`, serta tautan kamar dan peta di jawaban, bertulisan `ink` dengan hover garis `ink`;
- varian `prominent` menjadi tombol bergaris `ink`;
- tetap aksen: tombol kirim, tautan "Chat pengelola" di kepala panel, dan "Info" privasi. Teks privasi tidak berubah.

`e2e/public-refresh.spec.ts`:

- `PENDING` dihapus, sehingga launcher kini ikut dihitung di test "satu aksen per layar" untuk `/`, `/kamar/{code}`, dan `/biaya-dan-aturan` di 5 ukuran;
- test baru di 360, 768, dan 1280 px: launcher `ink` dengan bayangan; panel terbuka hanya punya satu tombol berlatar aksen ("Kirim"); kotak ikon kepala `ink`.

Tangkapan layar panel terbuka 1280 px diperiksa dari folder hasil test.

Belum diuji otomatis: warna gelembung pengguna dan tombol WhatsApp `prominent` setelah jawaban `kost-ml`. Keduanya hanya penggantian kelas yang terlihat di `git diff`.

| Langkah | Log | Hasil |
| --- | --- | --- |
| Subset e2e (`public-refresh`, `chatbot-widget`, `responsive-public`) | `log-1630` | 57/57 lulus |
| `npx tsc --noEmit`, `npm run lint` | `log-1631` | 0 error, 0 masalah |
| `npm run test:all` | `log-1632` | Unit 95 / 1.610, emulator 49 / 848, semua lulus |
| `npm run test:e2e` | `log-1633` | 350/350 lulus |

## Task 9 — Arahan tampilan dan tangkapan layar

`docs/tampilan.md` diperbarui di bagian berikut:

- "Bentuk": daftar lapisan depan.
- "Susunan layar" Katalog: aturan satu aksen per layar, kepala `ink`, pembuka tiga lapis, saringan `ink`, pelat kode kartu, dan blok tanya berupa kartu putih.
- "Susunan layar" Detail: warna harga, ikon, dan thumbnail.
- Ringkasan chatbot di "Arah": launcher `ink`.
- Dua subbagian baru: `/biaya-dan-aturan` dan widget chat.

Tangkapan layar diperbarui dengan perintah berikut. Ketiga belas berkas di `docs/testing/responsive-public/` berubah.

```
UPDATE_SCREENSHOTS=1 firebase emulators:exec ... "npx playwright test e2e/responsive-public.spec.ts"
```

Hasilnya 7/7 lulus (`log-1634`). Run ini memakai build dari Task 8 tanpa build ulang, karena Task 9 tidak mengubah kode `web`.

Pemeriksaan visual. Dibaca: katalog 360, 768, 1024, dan 1920; detail `CONTOH-01` 360, 768, dan 1280; panel chat terbuka 360 dan 1280.

- Semua layar menampilkan paling banyak satu tombol Nila: tombol pembuka, tombol WhatsApp kamar, "Tanya pengelola" di blok tanya, atau tombol kirim chat. Kepala, saringan, dan launcher berwarna `ink` atau bergaris.
- Status "Tersedia" (hijau, dengan centang) tampak berbeda dari tombol Nila.
- Pelat kode kamar menembus tepi bawah foto di semua kartu, termasuk kartu tanpa foto ("Foto belum tersedia").
- Desktop (1024 dan 1920): rumah SVG tertutup sebagian oleh kartu Lokasi, sesuai rancangan oklusi. Pembuka dan Lokasi segaris tengah.
- Detail kamar: harga `ink`, centang fasilitas `ink-3`, garis thumbnail aktif `ink`. Bilah WhatsApp di HP dan Tablet tetap menempel.
- Panel chat: kotak ikon kepala `ink`. "Chat pengelola" dan "Info" tetap tautan Nila, dan teks privasi tidak berubah.

Temuan yang diterima:

1. **Ruang kosong di bawah judul (768 px).** Judul umum muat dalam satu baris, sehingga ruang dua baris (`min-h-[2lh]`) menyisakan satu baris kosong sebelum paragraf. Ruang itu disengaja: judul "Kost putra/putri …" menjadi dua baris di lebar ini, dan judul tiba lewat streaming, jadi tanpa ruang cadangan halaman akan bergeser (CLS).
2. **Ruang kosong di bawah fakta (HP dan Tablet).** Kotak fakta memesan 166 px. Bila butir listrik tidak tampil, sebagian ruang itu kosong sebelum pemberitahuan simulasi. Alasannya sama: fakta tiba lewat streaming.
3. **Launcher di tangkapan layar halaman penuh.** Launcher tampak menutupi teks di tengah halaman ("Menampilkan 4 kamar" di 360 px, "Terapkan" di 768 px). Ini akibat elemen `fixed` pada tangkapan halaman penuh dan sudah ada sebelum spec ini. Di layar nyata, launcher berada di pojok bawah viewport.

Tidak bisa diperiksa dari tangkapan layar:

- gerak rumah saat digulir (diuji e2e lewat `animation-name` dan `reducedMotion`);
- warna hover;
- gelembung pesan pengguna dan tombol WhatsApp `prominent` setelah jawaban `kost-ml` (`kost-ml` tidak berjalan di e2e).

| Langkah | Log | Hasil |
| --- | --- | --- |
| Tangkapan layar `UPDATE_SCREENSHOTS=1` | `log-1634` | 7/7 lulus, 13 berkas diperbarui |
| `npm run test:all` | `log-1635` | Unit 95 / 1.610, emulator 49 / 848, semua lulus |
| `npm run test:e2e` | `log-1636` | 350/350 lulus |

## Task 10 — Lighthouse, catatan uji, dan status

Pengukuran memakai cara `docs/testing/lighthouse.md` bagian 1 dengan skrip yang sama di `F:\kost-scratch\lighthouse\`:

- build produksi lokal `log-1637` dari commit `0898440`;
- emulator dengan 6 kamar simulasi dan 4 FAQ (seed `log-1638`), tanpa profil kost;
- server standalone di `localhost:3200`;
- Lighthouse 13.7.0 lewat `npx`.

Hasil lengkap: `docs/testing/lighthouse.md` bagian 7.

- R7.1: tidak ada skor `/` atau `/kamar/CONTOH-01` yang turun dari dasar, di HP maupun Desktop. `/` HP naik dari 99 ke 100 (median). `/biaya-dan-aturan` juga tidak turun.
- CLS HP `/` 0,000 di 10 dari 10 putaran; halaman kamar paling tinggi 0,005.
- R7.2 (perbaiki bila turun): tidak diperlukan.

Setelah pengukuran, server dan emulator dihentikan; port 3200, 4400, 4500, 8080, 9099, dan 9199 kosong lagi.

| Langkah | Log | Hasil |
| --- | --- | --- |
| `npm run build`, `prepare-standalone` | `log-1637` | berhasil |
| Seed emulator | `log-1638` | 6 kamar simulasi, 4 FAQ |
| Lighthouse 3 halaman × 2 mode × 3 putaran | `log-1639` | 18/18 putaran selesai (exit 0) |
| Lighthouse 10 putaran HP `/` dan halaman kamar | `log-1640` | 20/20 putaran selesai (exit 0) |
| Ringkasan skor | `log-1641` | tabel di `lighthouse.md` bagian 7 |
| Ringkasan CLS | `log-1642` | CLS terburuk `/` 0,000; halaman kamar 0,005 |
| Pindai nilai privat pada baris tambahan Task 10 | `log-1643` | 75 baris: 0 deret 10 digit, 0 tautan Maps, 0 URL |
| `npm test` setelah dokumen diperbarui (termasuk `doc-links`, `evidence-map`, `repo-secrets`) | `log-1644` | 95 berkas / 1.610 test lulus |

## Ringkasan dan keterbatasan spec

- Sepuluh task selesai. Gerbang terakhir yang menyentuh kode `web` (Task 8): unit 95 berkas / 1.610 test, emulator 49 / 848, e2e 350/350. Gerbang yang sama diulang di Task 9 dengan hasil yang sama.
- Percobaan negatif: Task 4 (bagian di atas), berhasil gagal sesuai harapan, lalu berkas dikembalikan dari salinan dan hash-nya sama.
- Keterbatasan:
  - **Teal di luar halaman publik.** Poster A4 dan kartu bagikan dibuat dari panel, sehingga tetap memakai aksen teal; begitu juga ikon situs (`web/app/icon.svg`). Ini dicatat sebagai keterbatasan atas keputusan pemilik repo (Q1).
  - **Ruang cadangan.** Pembuka menyisakan ruang kosong untuk judul dan fakta (Task 9, temuan 1 dan 2). Ruang itu sengaja ada demi CLS 0. *Dicabut di Revisi 1 (Task 11): ruang itu tidak ada lagi.*
  - **Lighthouse lokal.** Lighthouse diukur lokal dengan profil kost kosong. Judul berjenis kelamin dan butir listrik diuji e2e, tetapi tidak diukur Lighthouse. Skor live bisa berbeda. *Revisi 1 (Task 12) menambahkan pengukuran dengan profil terisi; skor live tetap belum diukur.*
  - **Belum di-deploy.** Spec ini belum di-deploy, sesuai instruksi.

## Revisi 1 — Task 11: pembuka di HTML pertama tanpa ruang cadangan

Permintaan pemilik repo, 9 Desember 2026, sesudah Task 10. Semua commit `public-refresh` sampai `2f25abd` di-push ke `origin/main` lebih dulu (`log-1645`, `78e8b5c..2f25abd`).

**Kenapa sebelumnya dimuat belakangan.**

- `next.config.ts` memakai `cacheComponents: true`. Dengan opsi itu, `next build` mewajibkan setiap halaman punya kerangka statis; membaca data per permintaan (`connection()`, Firestore) di luar `<Suspense>` membuat build gagal.
- Karena itu, Task 3 menaruh judul di batas Suspense sendiri (fallback: judul umum) dan fakta di batas lain (fallback: tombol "Lihat semua kamar" dan kotak kosong 166 px).
- HTML pertama berisi fallback; nilai akhirnya menyusul dalam respons yang sama dan menggantikan fallback lewat skrip React. Tanpa JavaScript, fallback-nya yang tampil.
- Ruang cadangan dibutuhkan supaya penggantian itu tidak menggeser halaman.

**Perubahan.**

- `web/app/(public)/page.tsx`:
  - mengekspor `instant = false`, yaitu pilihan "[block] Allow blocking route" di dokumentasi Next.js 16.4.6 bawaan (`building.md`, `instant.md`);
  - menjadi `async`: `connection()`, lalu `Promise.all([readCatalogRooms(), loadPublicKostFacts(), readCatalogFaqLinkShown()])`;
  - hasilnya dan tautan WhatsApp umum diteruskan ke `CatalogHero` sebagai props.
- `web/components/catalog/catalog-hero.tsx`:
  - komponen biasa: tanpa `Suspense`, fallback, `FACTS_BOX`, `min-h-[2lh]`, maupun `async`;
  - kotak fakta (`data-testid="hero-facts"`, baru) dan daftar `<ul>` tidak dirender bila kosong.
- `web/lib/server/catalog-page.ts`: `readCatalogRooms()` (pindahan dari pembuka) dan `readCatalogFaqLinkShown()`.
- `web/components/catalog/public-faq-link.tsx`: markup varian katalog dipisah menjadi `CatalogFaqLink`, tanpa perubahan tampilan.
- Jumlah FAQ ikut dibaca di `Promise.all`. Tautan FAQ pembuka (`kost-faq` R3.4) sebelumnya juga dialirkan; kini ia ada di HTML pertama, dan pembacaannya tidak menambah antrean setelah kamar dan profil.
- Hasil build:
  - route `/` berubah dari `◐` (`log-1637`) menjadi `ƒ` (`log-1646`); route lain tidak berubah;
  - HTML pertama `/` dengan profil `putra` + `termasuk` disimpan untuk diperiksa (`log-1649`, berkas `F:\kost-scratch\public-refresh-r1-home.html`, di luar repo): H1 di byte 6.692 dan `hero-chips` di byte 8.233, sedangkan bagian streaming pertama `<div hidden id="S:0">` di byte 39.031;
  - daftar kamar, "Paling banyak ditanyakan", kontak, dan chat tetap dialirkan; teks `"Memuat daftar kamar…"` tetap di kerangka.
- `docs/tampilan.md` (pembuka) dan `docs/keputusan.md` (baris baru: route `/` blocking dan akibatnya).
- Tafsiran **asumsi** atas "sembunyikan butir fakta" bila profil gagal dibaca: yang disembunyikan adalah butir dari profil (listrik). Butir dari data kamar tetap mengikuti data kamar. Bila data kamar juga gagal, tidak ada butir sama sekali dan kotaknya tidak dirender (diuji e2e dengan Firestore tidak terjangkau).

**Test.**

- **Unit baru `tests/catalog-hero.test.ts` (8 test):**
  - nilai akhir dalam satu render;
  - tanpa `min-h-[2lh]` dan `min-h-[166px]`;
  - profil gagal, kamar gagal, listrik tanpa kamar tersedia, dan tanpa nomor WhatsApp;
  - sumber halaman memakai `instant = false` dan `Promise.all`;
  - pembuka tanpa `Suspense`.
- **E2E `public-refresh.spec.ts`:** blok lama "ruang 166 px" diganti delapan test.
  - Respons `/` memuat H1 berjenis tepat sekali, dan H1, fakta, serta tombol berada sebelum bagian streaming pertama.
  - Dengan JavaScript mati, H1 berjenis, keempat fakta, dan tombol tampil.
  - Di 5 ukuran, tinggi H1 sama dengan jumlah barisnya dan tinggi kotak fakta sama dengan isinya.
  - Dengan Firestore tidak terjangkau: judul umum, tanpa fakta, dan "Lihat semua kamar".
- **E2E `responsive-public.spec.ts`:** satu baris tunggu kartu Lokasi ditambahkan sebelum mengukur peta. Setelah menerapkan saringan, daftar kamar kini bisa tiba sebelum kartu Lokasi, sehingga run subset pertama gagal di sini (`log-1648`: "Expected: >= 240, Received: 0").
- **Run subset pertama (`log-1648`): 2 gagal.**
  - Test HTML pertama keliru menganggap `<div hidden>` tanpa id (wadah metadata Next.js) sebagai bagian streaming. Pemeriksaan dipersempit ke `<div hidden id="S:`, sesuai isi HTML yang disimpan.
  - Test peta `responsive-public` di atas.
- **Percobaan negatif:**
  - `catalog-hero.tsx` disalin ke `F:\kost-scratch\neg-r1\`, lalu `min-h-[2lh]` dikembalikan lewat `sed` satu baris.
  - `catalog-hero.test.ts` gagal 1 test: "keeps no reserved space for the title or the facts (R1.9)" (`log-1651`).
  - Berkas dipulihkan dari salinan; `sha256sum -c` menyatakan `OK`, dan test lulus lagi (`log-1652`).

| Langkah | Log | Hasil |
| --- | --- | --- |
| Push ke `origin/main` | `log-1645` | `78e8b5c..2f25abd` |
| `npm run build` | `log-1646` | berhasil; `/` = `ƒ` |
| Unit `catalog-hero.test.ts` | `log-1647` | 8/8 lulus |
| Subset e2e pertama | `log-1648` | 103 lulus, 2 gagal (di atas) |
| Simpan HTML pertama `/` (spec sementara, dihapus setelah run) | `log-1649` | berhasil |
| Subset e2e ulang (`public-refresh`, `catalog`, `most-asked`, `responsive-public`, `kost-faq`, `chatbot-widget`) | `log-1650` | 110/110 lulus |
| Percobaan negatif, lalu pemulihan | `log-1651`, `log-1652` | 1 gagal sesuai harapan; lalu 8/8 lulus |
| `npx tsc --noEmit`, `npm run lint` | `log-1653` | 0 error, 0 masalah |
| `npm run test:all` | `log-1654` | Unit 96 berkas / 1.618 test, emulator 49 / 848, semua lulus |
| `npm run test:e2e` | `log-1655` | 353/353 lulus (350 − 5 test ruang 166 px + 8 test baru) |

## Revisi 1 — Task 12: Lighthouse dua keadaan profil, tangkapan layar, dan cakupan requirement

**Lighthouse.** Hasil lengkap ada di `docs/testing/lighthouse.md` bagian 8.

| `/`, median 3 putaran | HP | Desktop |
| --- | --- | --- |
| Profil kosong: skor | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |
| Profil kosong: LCP (elemen) | 813 ms (paragraf pembuka) | 356 ms (foto kartu `CONTOH-02`) |
| Profil kosong: CLS terburuk | 0,000 | 0,001 |
| `putra` + `termasuk`: skor | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |
| `putra` + `termasuk`: LCP (elemen) | 849 ms (paragraf pembuka) | 222 ms (H1) |
| `putra` + `termasuk`: CLS terburuk | 0,000 | 0,001 |

- Halaman kamar dan `/biaya-dan-aturan` tidak turun.
- SEO `/` naik dari 92 ke 100, karena metadata kini ada di `<head>`.
- Server dan emulator dihentikan sesudah pengukuran; port 3200, 4400, 4500, 8080, 9099, dan 9199 kosong lagi.

**Tangkapan layar.**

- Run pertama (`log-1663`, 7/7 lulus) memperbarui 7 berkas: katalog 5 ukuran, serta chat terbuka 768 dan 1280. Halaman kamar dan chat 360 (panel layar penuh) tidak berubah, karena pembukanya tidak tampak di sana.
- Temuan saat dibaca: di `katalog-360x800.png`, foto kartu ketiga (`CONTOH-03`) belum termuat. Test hanya menunggu foto kartu pertama.
- Perbaikan: `responsive-public.spec.ts` kini menunggu semua foto kartu `loading="eager"` (tiga kartu pertama) selesai sebelum mengambil tangkapan layar katalog. Run kedua: `log-1664`, 7/7 lulus.
- Hasil yang dibaca ulang (360, 768, dan 1280 px):
  - tidak ada lagi baris kosong di bawah judul pada 768 px, maupun ruang kosong di bawah fakta pada HP dan tablet;
  - semua foto kartu tampil;
  - aturan satu aksen per layar tetap terlihat.
- Tangkapan layar memakai profil kosong, sesuai data `responsive-public`. Pembuka dengan profil terisi diuji e2e (JavaScript mati dan tinggi tanpa ruang cadangan di 5 ukuran), tetapi tidak disimpan sebagai tangkapan layar bukti.

**R4.6, R7.3, R7.6** (`log-1661`, dibandingkan dengan `78e8b5c`, sebelum spec dibuka):

- R4.6: tidak ada `transition-all` atau `transition: all` baru; transisi yang ditambahkan hanya `transition-colors` (19 baris).
- R7.3: satu `next/font`, Plus Jakarta Sans di `web/app/layout.tsx`; tidak ada berkas huruf di repo.
- R7.6:
  - `web/package.json`, `web/package-lock.json`, dan berkas `requirements` `ml` tidak berubah;
  - tidak ada berkas video baru;
  - tidak ada nilai kunci API.
  - Dua temuan pencarian adalah positif palsu: `cookie-store.ts` (kata "kie" di dalam "cookie"), dan teks `design.md` bagian 11 yang menyebut `KIE_AI_API_KEY` sebagai yang **tidak** dipakai.

**Cakupan requirement.** Setiap kriteria punya task yang tercentang:

| Requirement | Task |
| --- | --- |
| R1.1, R1.2, R1.6, R1.11 | 2, 3 |
| R1.1a, R1.3, R1.4 | 2, 3, 11 |
| R1.2a, R1.5, R1.8, R1.10 | 3 |
| R1.7, R1.9 | 3, 11 |
| R1.12 | 11 |
| R2.1, R2.4–R2.7 | 1 (R2.4 juga dicek e2e di 3) |
| R2.2, R2.3 | 4, 5 (R2.3), 6, 7, 8 |
| R3.1–R3.4, R3.6–R3.8 | 3 (R3.4 juga 6) |
| R3.5 | 5 |
| R4.1–R4.5 | 3 |
| R4.6 | 12 |
| R5.1, R5.4 | 6 |
| R5.2 | 7 |
| R5.3 | 8 |
| R6.1 | 4, 8 |
| R6.2 | 4, 6 |
| R6.3 | 5, 7, 9 |
| R6.4 | 9, 12 |
| R6.5 | 1 |
| R6.6 | 5 |
| R7.1, R7.2 | 10, 12 |
| R7.1a | 12 |
| R7.3, R7.6 | 12 |
| R7.4 | 1 |
| R7.5 | 9, 12 |

**Celah dan penggabungan task.**

- R4.6, R7.3, dan R7.6 tidak dirujuk task mana pun di daftar Task 1–10. Ketiganya baru diperiksa dan dicentang di Task 12.
- Dibandingkan rencana awal (12 task), daftar yang disetujui punya 10 task:
  - task huruf dihapus (Q2);
  - dokumen token, CSS, dan test token digabung menjadi Task 1;
  - komponen pembuka, SVG, dan gerak menjadi satu Task 3;
  - e2e baru dikerjakan di task masing-masing, bukan di task sendiri;
  - tangkapan layar digabung dengan arahan tampilan di Task 9;
  - Lighthouse, catatan, dan status digabung di Task 10.
- Revisi 1 menambah Task 11 dan 12.

**Gerbang Task 12.**

| Langkah | Log | Hasil |
| --- | --- | --- |
| `npm run build`, `prepare-standalone` | `log-1656` | berhasil; `/` = `ƒ` |
| Seed emulator, profil kosong | `log-1657` | 6 kamar simulasi, 4 FAQ, profil tidak ada |
| Lighthouse profil kosong (3 halaman × 2 mode × 3) | `log-1658` | 18/18 putaran selesai (exit 0) |
| Isi profil `putra` + `termasuk`, lalu periksa HTML `/` | `log-1659` | profil ada; H1 "Kost putra dekat kampus UPN Surabaya" ada (`True`) |
| Lighthouse profil terisi (`/` × 2 mode × 3) | `log-1660` | 6/6 putaran selesai (exit 0) |
| Pemeriksaan R4.6, R7.3, R7.6 | `log-1661` | lulus (dua positif palsu dicatat) |
| Ringkasan Lighthouse | `log-1662` | tabel di atas dan `lighthouse.md` bagian 8 |
| Tangkapan layar, run 1 dan 2 | `log-1663`, `log-1664` | 7/7 lulus di keduanya; run 2 menunggu semua foto `eager` |
| `npx tsc --noEmit`, `npm run lint` | `log-1665` | 0 error, 0 masalah |
| `npm run test:all` | `log-1666` | Unit 96 / 1.618, emulator 49 / 848, semua lulus |
| `npm run test:e2e`, run 1 | `log-1667` | **351 lulus, 2 gagal** (rincian di bawah) |
| Ulang dua spec yang gagal | `log-1669` | 16/16 lulus |
| `npm run test:e2e`, run 2 | `log-1670` | **351 lulus, 2 gagal** (rincian di bawah) |
| `npm run test:e2e`, run 3 | `log-1671` | 353/353 lulus |
| `npm test` setelah dokumen diperbarui | `log-1672` | 96 berkas / 1.618 test lulus |
| Pindai nilai privat pada baris tambahan | `log-1668` | 138 baris: 0 deret 10 digit, 0 tautan Maps, 0 URL. Di commit Task 11 ada satu deret 12 digit: nomor dummy uji `620000000000`, yang sama dengan `web/e2e/env.ts` |

**Kegagalan e2e di run 1 dan 2** (tidak diubah, dilaporkan apa adanya):

- `business-indicators.spec.ts:39` "rejects unauthenticated, forged-cookie, and non-admin requests … (R4.1)": gagal di run 1 dan 2 dengan `apiRequestContext.get: read ECONNRESET` pada `GET /pengelola/indikator/unduh?jenis=status` dengan cookie palsu.
  - Lulus saat dijalankan sendiri (`log-1669`), di run 3 (`log-1671`), dan di run penuh Task 11 (`log-1655`). Kode aplikasi di run 1–3 sama dengan Task 11; sesudahnya hanya test `responsive-public` dan dokumen yang berubah.
  - Halaman pengelola tidak disentuh spec ini. Di log 1300–1660, test ini tidak pernah gagal sebelumnya.
  - Penyebabnya belum terbukti. Dugaan (**asumsi**): koneksi keep-alive yang dipakai ulang oleh `request` ditutup server tepat saat permintaan dikirim.
- `rooms-photos.spec.ts:393` "saves the alternative text of a photo …" (run 1): pelanggaran strict mode, karena dua elemen `role="status"` tampil sekaligus ("Menghitung perkiraan harga pasar…" dan "Teks alternatif tersimpan."). Ini soal urutan waktu di panel; lulus di `log-1669` dan run 3.
- `photo-upload-body.spec.ts:230` "never treats the bytes after a lying Content-Length …" (run 2): status `null`. Ini kegagalan lama yang sudah tercatat di `docs/STATUS.md` (`catalog-reach`: penyebab `photo-upload-body` status `null` belum terbukti; pernah gagal di `log-1467`).

## Deploy ke produksi (9 Desember 2026)

Izin pemilik repo hanya untuk `kost-web`; `kost-ml` tidak berubah. Rincian prosedur, pemeriksaan env, dan log ada di `docs/testing/gcp-deployment.md`, "Deploy `public-refresh`".

**Revisi.**

- **`kost-web-00033-vqz`** (commit `4c4884f`) melayani 100% trafik.
- Rollback `kost-web-00032-xn2` disiapkan, tetapi tidak dipakai.
- 0 entri `ERROR` di log revisi baru.

**Env.** Diambil dari revisi `00032-xn2`, bukan diketik ulang.

- Satu perbaikan atas izin pemilik: `KOST_ADDRESS` posisi 38 diubah dari U+003F (`?`, rusak di deploy lama dari Windows; seharusnya en dash U+2013) menjadi U+002D.
- 12 nilai lain sama persis.

**Uji asap live** (`log-1682`):

| Pemeriksaan | Hasil |
| --- | --- |
| `/`, `/kamar/B-16`, `/biaya-dan-aturan` | 200, masing-masing satu H1 |
| Profil produksi (baca-saja) | `gender` `putra`, `electricityIncluded` `termasuk` |
| H1 di HTML pertama `/` | "Kost putra dekat kampus UPN Surabaya", tepat satu, sesuai profil |
| Urutan di HTML pertama | H1 byte 6.799, fakta 8.281, `hero-chips` 8.341, segmen alir pertama 11.299; butir listrik ada, sebelum segmen alir |
| Ruang cadangan | 0 kelas `min-h-[2lh]` atau `min-h-[166px]` |
| Alamat | Bentuk yang benar: 6 kali di `/`, 2 kali di halaman kamar. Bentuk dengan `?`: 0 |
| Widget chat (browser 360×800, satu pertanyaan harga) | Jawaban tampil dalam 3,9 s; `POST /api/chat` tepat 1, status 200, `reply_type` `answer`, `intent` `price` |
| `/health`, `/pengelola` tanpa sesi | 200, 307 |

**TTFB live** (`curl`, tanpa cookie; median dari 5 permintaan hangat):

| Run | `/` permintaan pertama | `/` hangat | `/biaya-dan-aturan` hangat |
| --- | --- | --- | --- |
| `log-1681` | 364 ms | 163 ms (143–181) | 99 ms (96–107) |
| `log-1682` | 148 ms | 146 ms (132–161) | 98 ms (93–104) |

- Permintaan pertama `log-1681` adalah permintaan pertama ke revisi baru. Instance-nya sudah dinyalakan Cloud Run saat deploy, jadi angka ini bukan pengukuran dingin yang dipaksa.
- Selisih sekitar 50–65 ms antara `/` dan `/biaya-dan-aturan` adalah biaya route blocking: pembacaan kamar, profil, dan FAQ sebelum HTML dikirim.
- Lighthouse live tidak dijalankan.
