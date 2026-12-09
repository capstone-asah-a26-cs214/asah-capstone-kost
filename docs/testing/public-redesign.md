# Catatan uji — public-redesign

Spec `.kiro/specs/public-redesign/` (disetujui pemilik repo, 9 Desember 2026, dengan jawaban Q1–Q3 dan tambahan R4.8). Semua hasil di bawah berasal dari eksekusi nyata di PC pemilik repo; log di `F:\kost-scratch\` (di luar repo). Tidak ada deploy.

Data uji: emulator `demo-kost-umik-susi` dengan kamar buatan (kode `E2E-...` dan `CONTOH-0x`); tidak ada nilai produksi.

## Task 1 — Token publik Arah 2, aturan tautan dan fokus, teks tombol aksen

Perubahan:

- `docs/tampilan.md`: empat token bersama baru (`sign`, `sign-ink-2`, `route-front`, `route-back`) di "Token warna"; "Token timpaan halaman publik" berisi tujuh nilai Arah 2 (`page`, `ink`, `ink-2`, `ink-3`, `control-line`, `accent`, `accent-hover`); "Pasangan warna halaman publik" diganti 34 pasangan Arah 2; aturan warna, tautan (`ink` bergaris bawah, putih di atas papan), penanda fokus (3 px `ink`, putih di `.on-sign`), dan jalur rumah di bagian "Arah"; keterbatasan panel, poster, kartu bagikan, ikon situs, dan halaman error.
- `docs/keputusan.md`: empat baris baru (spec dan jawaban Q1–Q3; kuning hanya latar tombol aksen dan tautan `ink`; jalur rumah dan kelompok "Letak belum dicatat"; keterbatasan K6).
- `web/lib/public-theme.ts` (tujuh timpaan), `web/app/(public)/layout.tsx` (komentar), `web/app/globals.css` (empat token baru, aturan `[data-theme="public"] :focus-visible` dan `.on-sign`).
- Komponen publik: tombol aksen (`catalog-hero.tsx`, `ask-manager-link.tsx`, `whatsapp-button.tsx`) kini teks `ink` dengan tepi `ink` 2 px; semua tautan `text-accent` menjadi `text-ink underline` (`catalog-hero.tsx`, `public-faq-link.tsx`, `public-faq-view.tsx`, `room-detail-view.tsx`, `site-location.tsx`, `chat-widget.tsx`); tombol kirim chat `bg-ink` (Q1); garis fokus segmen saringan `outline-ink` 3 px (`room-filter-form.tsx`, ditemukan oleh test baru).
- `web/tests/design-tokens.test.ts`: jumlah timpaan tidak lagi dikunci 3; nilai Arah 2; token papan dan jalur; dua warna jalur hampir sama terangnya; pasangan wajib Arah 2 (teks `ink` di atas kuning, tepi `ink`, teks terang di atas `sign` termasuk footer, jalur, garis isian); kuning tidak pernah dicatat sebagai teks atau batas di atas latar terang.
- Baru `web/tests/public-link-style.test.ts`: tidak ada `text-accent`/`text-accent-hover` di komponen publik; setiap `bg-accent` bertepi `border-ink` dengan teks `text-ink`, tanpa `text-surface`/`text-white`; tidak ada `border|outline|ring|fill|stroke|decoration-accent`.
- `web/e2e/public-refresh.spec.ts`: latar dan `--color-accent` Arah 2 di tiga halaman; tautan "Buka di Google Maps" `ink` bergaris bawah; fokus keyboard garis `ink` 3 px; tombol "Tanya pengelola" teks dan tepi `ink` 2 px; panel chat terbuka tanpa latar aksen dan tombol kirim `ink`; nilai `ink` dan `ink-3` lama diganti nilai timpaan. `web/e2e/responsive-public.spec.ts`: lebar garis fokus publik 3 px.

Skrip penggantian satu baris (diizinkan `CLAUDE.md` bagian 2, `git diff` diperiksa sebelum commit): `perl -pi -e 's/<kelas lama>/<kelas baru>/'` pada string kelas yang sama persis di komponen di atas (tombol aksen, tautan, tombol kirim, tautan "Info", garis fokus segmen), dan pada `"rgb(30, 42, 43)"` → `PUBLIC_INK` serta `rgb("#5B6566")` → `PUBLIC_INK_3` di `public-refresh.spec.ts`.

Percobaan negatif (`CLAUDE.md` bagian 2): `public-faq-link.tsx` disalin ke scratchpad, satu tautan dikembalikan ke `text-accent … hover:text-accent-hover`, `public-link-style.test.ts` gagal di "never colour text or links with the accent (K3)" (1 gagal, 3 lulus, exit 1); berkas dipulihkan dari salinan, SHA-256 sebelum dan sesudah sama (`log-1691`).

| Langkah | Log | Hasil |
| --- | --- | --- |
| `public-link-style`, `design-tokens`, `room-card`, `catalog-hero`, `site-icon` | — | Run pertama: 1 gagal (`outline-accent` pada segmen saringan, diperbaiki), lalu lulus |
| Percobaan negatif | `log-1691` | Test gagal seperti diharapkan; berkas pulih sama persis |
| `npx tsc --noEmit` | `log-1692` | 0 error |
| `npm run lint` | `log-1693` | 0 masalah |
| `npm run test:all` | `log-1694` | Unit 97 berkas / 1.638 test, emulator 49 berkas / 848 test, semua lulus |
| `npm run test:e2e` run 1 | `log-1695` | 352 lulus, 1 gagal: `responsive-public.spec.ts:456` "floating chatbot works across 360/768/1280 …" mengharapkan garis fokus `2px`, kini `3px` (perubahan yang disengaja, R2.4); test diperbarui |
| `npm run test:e2e` run 2 | `log-1696` | 352 lulus, 1 gagal: `business-indicators.spec.ts:39` R4.1 `apiRequestContext.get: read ECONNRESET` pada `GET /pengelola/indikator/unduh` dengan cookie palsu (panel, tidak disentuh task ini; kegagalan yang sama tercatat di `public-refresh` task 12, penyebab belum terbukti). Test garis fokus 3 px lulus |
| `npm run test:e2e` run 3 | `log-1697` | 352 lulus, 1 gagal: `public-refresh.spec.ts:502` "on /biaya-dan-aturan the label is ink-3 …" membaca `rgb(91, 101, 102)` (nilai `ink-3` panel) bukan `rgb(85, 98, 122)`; lulus di run 1 dan 2. Dugaan: label terbaca saat HTML yang dialirkan masih di simpul tersembunyi di luar pembungkus publik, sebelum React memindahkannya; sebelum task ini `ink-3` tidak ditimpa sehingga balapan itu tidak terlihat. Perbaikan test: setiap elemen yang warnanya dibaca kini dicari di dalam `[data-theme="public"]` dan ditunggu terlihat |
| `npm run test:e2e` run 4 | `log-1698` | **353/353 lulus** |
| `tsc --noEmit`, `npm run lint` sesudah e2e diubah | `log-1699` | 0 error, 0 masalah |

## Task 2 — Status "belum terkonfirmasi" publik

Perubahan:

- `web/lib/public-theme.ts`: tiga timpaan `unconfirmed-bg` #EEF0F2, `unconfirmed-line` #6B7480, `unconfirmed-ink` #3D4654.
- `docs/tampilan.md`: tiga baris di "Token timpaan halaman publik"; empat pasangan publik (`unconfirmed-ink`/`unconfirmed-bg` 8,35; `unconfirmed-line` terhadap `unconfirmed-bg` 4,14, `surface` 4,74, `page` 4,32) menggantikan baris `unconfirmed-line`/`page` 3,97 yang memakai nilai kuning; catatan di "Status".
- `web/tests/design-tokens.test.ts`: nilai abu-abu timpaan, panel tetap `#FFF6D6`, pasangan wajib `unconfirmed-*`.
- `web/e2e/public-refresh.spec.ts`: test baru — pil "Belum terkonfirmasi" di kartu `/` dan di halaman kamar berlatar #EEF0F2, teks #3D4654, garis putus-putus #6B7480, satu ikon, teks "Belum terkonfirmasi"; pil yang sama di baris panel tetap kuning (#FFF6D6 / #5F4700 / garis putus #9A7300).
- `web/components/ui/status-pill.tsx` dan `status-pill.test.ts` tidak berubah.

| Langkah | Log | Hasil |
| --- | --- | --- |
| `npx tsc --noEmit`, `npm run lint` | `log-1700` | 0 error, 0 masalah |
| `npm run test:all` | `log-1701` | Unit 97 berkas / 1.642 test, emulator 49 berkas / 848 test, semua lulus |
| `npm run test:e2e` run 1 | `log-1702` | 353 lulus, 1 gagal: test baru `public-refresh.spec.ts:162` — bagian publik lulus, tetapi locator panel `[data-status="unconfirmed"]` pertama mengambil kotak jumlah di atas daftar (garis solid, teks "Belum terkonfirmasi 1", tanpa ikon), bukan pil baris. Locator dipersempit ke `[data-code="E2E-R-09"]` |
| Test itu saja | `log-1703` | 1/1 lulus |
| `npm run test:e2e` run 2 | `log-1704` | **354/354 lulus** |

## Task 3 — Huruf Atkinson Hyperlegible khusus publik

Lisensi diperiksa lebih dulu (R5.4): `google/fonts` `ofl/atkinsonhyperlegible/METADATA.pb` memuat `name: "Atkinson Hyperlegible"`, `license: "OFL"`, `copyright: "Copyright 2020 Braille Institute of America, Inc."` (keempat berkas: Regular, Italic, Bold, BoldItalic), `date_added: "2021-04-30"`, sumber `github.com/googlefonts/atkinson-hyperlegible`; `OFL.txt` berbaris "SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007". Dibaca 10 Desember 2026. Data `next/font` (`font-data.json` di `next` terpasang) mencatat berat 400 dan 700 saja, subset `latin` dan `latin-ext`.

Perubahan:

- `web/lib/fonts/public-font.ts` (Atkinson Hyperlegible 400/700, `--font-atkinson`) dan `web/lib/fonts/panel-font.ts` (Plus Jakarta Sans, dipindah dari `web/app/layout.tsx`).
- `web/app/(public)/layout.tsx`: `publicFont.variable` dan `font-public`. Baru `web/app/pengelola/layout.tsx` (`display: contents`): `panelFont.variable` dan `font-sans` untuk `/pengelola/masuk` dan panel. `web/app/layout.tsx`: tanpa huruf.
- `web/app/globals.css`: `--font-public`; `--font-sans` dengan cadangan di dalam `var()` supaya `<body>` tanpa variabel tetap sans-serif sistem.
- 23 berkas publik (`components/catalog/*`, `app/(public)/**`): `font-semibold` dan `font-extrabold` menjadi `font-bold` (skrip satu baris `perl -pi -e 's/\bfont-(semibold|extrabold)\b/font-bold/g'`; `git diff` diperiksa, tidak ada kelas ganda). `components/ui/status-pill.tsx` (dipakai panel) tidak diubah.
- `web/e2e/fonts.spec.ts` ditulis ulang: setiap berkas `.woff2` yang diminta dipetakan ke keluarganya lewat aturan `@font-face` halaman (URL relatif terhadap berkas CSS). Halaman publik (`/`, `/kamar/E2E-HURUF`, `/biaya-dan-aturan`): setiap unduhan huruf adalah Atkinson Hyperlegible, tanpa aturan `@font-face` Plus Jakarta, pramuat di header `Link` hanya Atkinson, H1 memakai Atkinson, tanpa host Google. Halaman pengelola (`/pengelola/masuk`, `/pengelola/kamar`): pramuat, `@font-face`, dan H1 hanya Plus Jakarta Sans, Atkinson tidak termuat sebagai `FontFace`.
- `docs/tampilan.md` "Huruf", `docs/keputusan.md` (baris K6), `requirements.md` R5.3 dan R11.4, `design.md` bagian 3, 8, 12.

Temuan selama task (spec diperbarui sebelum kode dianggap selesai):

1. Run pertama `fonts.spec.ts` (`log-1706`, 5 gagal) memakai URL `@font-face` relatif terhadap dokumen; diperbaiki menjadi relatif terhadap `sheet.href` (`log-1707`).
2. `log-1707`: halaman publik masih meminta berkas Plus Jakarta (`d8aeca813a9ab546-…woff2`), dan `/pengelola/masuk` meminta Atkinson 700. `.next/server/next-font-manifest.json` menunjukkan `/`, `/kamar/[code]`, dan `/biaya-dan-aturan` membawa berkas Plus Jakarta. Penyebab: huruf panel yang dipasang di `app/error.tsx`, `app/not-found.tsx`, dan `app/global-error.tsx` masuk manifest setiap route. Setelah ketiganya tidak memuat `next/font` (build `log-1708`, `log-1709`), manifest halaman publik hanya berisi dua berkas Atkinson (400, 700) dan halaman panel hanya Plus Jakarta. Halaman error akar kini memakai sans-serif sistem (R5.3 dan R11.4 direvisi; asumsi sampai dikonfirmasi pemilik repo).
3. Berkas Atkinson di `/pengelola/masuk` datang dari prefetch tautan "Kembali ke katalog" ke `/`, bukan dari halaman itu (manifestnya hanya Plus Jakarta). R5.3 direvisi: unduhan spekulatif itu tidak dihitung; test panel memeriksa pramuat header `Link`, `@font-face`, dan huruf terpakai halaman itu sendiri.
4. `log-1710`: pramuat huruf tidak ada di tag `<link>` HTML, melainkan di header respons `Link`; test membaca keduanya (`log-1711`, 5/5 lulus).

Percobaan negatif: `app/error.tsx` disalin ke scratchpad, huruf panel dipasang kembali, build ulang; `fonts.spec.ts` gagal di ketiga halaman publik (3 gagal, 2 lulus untuk panel, exit 1); berkas dipulihkan dari salinan, SHA-256 sebelum dan sesudah sama (`log-1712`).

| Langkah | Log | Hasil |
| --- | --- | --- |
| `fonts.spec.ts` saja, iterasi | `log-1706`, `log-1707`, `log-1710` | Gagal (rincian di atas), diperbaiki |
| Build dan manifest huruf | `log-1708`, `log-1709` | Build berhasil; manifest publik hanya Atkinson sesudah perbaikan |
| `fonts.spec.ts` saja | `log-1711` | 5/5 lulus |
| Percobaan negatif | `log-1712` | Test publik gagal seperti diharapkan; berkas pulih sama persis |
| `npx tsc --noEmit`, `npm run lint` | `log-1705`, `log-1713` | 0 error, 0 masalah |
| `npm run test:all` | `log-1714` | Unit 97 berkas / 1.643 test, emulator 49 berkas / 848 test, semua lulus |
| `npm run test:e2e` run 1 | `log-1715` | 354 lulus, 1 gagal: `most-asked.spec.ts:251` "at 1280 px the list keeps a screen and this section less than its card without clicks" — ruang memuat `lg:min-h-44` 176 px > kartu tanpa klik 173 px (dulu 193 px; kartu memendek karena metrik Atkinson). Penurunan nyata akibat huruf baru, bukan kegagalan acak |
| Perbaikan ruang memuat Desktop `lg:min-h-40` (160 px); `most-asked-view.test.ts`, komentar, dan `docs/tampilan.md` "Status memuat" diperbarui; `tsc`, `lint`, dua test unit | `log-1716` | 0 error, 0 masalah, 20/20 lulus |
| `npm run test:all` | `log-1717` | Unit 97 / 1.643, emulator 49 / 848, semua lulus |
| `npm run test:e2e` run 2 | `log-1718` | **355/355 lulus** |

## Task 4 — Kepala dan papan pembuka

Perubahan:

- `web/components/catalog/catalog-hero.tsx` ditulis ulang: papan `sign` (`data-testid="hero-sign"`, kelas `on-sign`) berisi H1 putih 34/44/54 px, paragraf `sign-ink-2`, dan fakta putih berpiktogram (kotak 36 px `surface`, ikon `sign`; centang di kotak `available-bg`). Tombol aksen kuning bertepi `ink` dan, mulai `768 px`, tombol garis `"Tanya pengelola"` berlatar `surface` berada dalam alur biasa dengan `-mt-7` (28 px, separuh tinggi tombol 56 px), sehingga menumpang separuh di tepi bawah papan tanpa `position: absolute`. Fokus kedua tombol: garis `ink` 3 px (di atas latar) dan cincin putih 2 px di dalamnya (`focus-visible:shadow-[0_0_0_2px_var(--color-surface)]`, di atas papan). `testid` lama dipertahankan.
- `web/components/catalog/public-faq-link.tsx`: tautan katalog ke `/biaya-dan-aturan` (dipakai hanya di papan) menjadi putih bergaris bawah.
- `web/components/catalog/catalog-header.tsx`: garis bawah 4 px `sign`, kotak logo `sign`, nama 18 px, tombol radius 6 px bertepi 2 px (perubahan satu baris per kelas lewat `perl -pi -e`, `git diff` diperiksa).
- `web/components/ui/icons.tsx`: ikon `bolt`, `snowflake`, `houses`, `bath`, `star` (PD1).
- Dihapus: `web/components/catalog/hero-houses.tsx`, `.hero-houses` dan `@keyframes hero-houses-drift` di `globals.css`, token `backdrop` (`globals.css`, baris token dan lima pasangan di `docs/tampilan.md`, set latar terang `design-tokens.test.ts`).
- Keputusan pemilik repo 10 Desember 2026 (R2.2a, atas temuan di bawah): `AskManagerLink` punya varian `catalog`; di katalog mulai `1024 px` tombol `"Tanya pengelola"` menjadi tombol garis berlatar `surface`; `/biaya-dan-aturan` tetap aksen. `requirements.md` R2.2a, `design.md` 2.5 dan 6.4, dan `tasks.md` diperbarui sebelum kode.
- Test: `catalog-hero.test.ts` (+2: papan `sign` dengan piktogram `aria-hidden`, tepat satu latar aksen bertepi `ink`, tanpa gambar rumah; tautan FAQ putih), `catalog-static.test.ts` (+1: varian `catalog` vs `faq`). `public-refresh.spec.ts`: blok "back layer and motion" (gambar rumah, R3/R4 `public-refresh`) diganti blok "the sign board of the opening": warna papan dan garis kepala, tanpa gambar, tanpa gerak (`animation-timeline` 0 elemen sampai Task 7), tombol menumpang separuh di tepi papan dan tidak menutupi teks di 5 ukuran, fokus garis `ink` + cincin putih; blok baru "the catalogue ask button from 1024 px" (3 ukuran) dan `/biaya-dan-aturan` 1280 px tetap aksen. Mirror test 360 (4 profil), HTML pertama, JavaScript mati, dan tinggi tanpa ruang kosong tidak diubah dan tetap lulus.

Temuan:

1. `log-1720` (e2e terfokus, 2 gagal): (a) `public-refresh.spec.ts` "at 1024 px the accent button sits half on the board edge and covers no text" — di sel pembuka yang masih sempit (sampai Task 6), `"Tanya pengelola"` turun ke baris kedua (selisih 66 px). Diperbaiki dengan padding papan `lg:px-8 xl:px-12`. (b) "one accent button per screen › catalogue / at 1920x1080" — `Lihat kamar tersedia | Tanya pengelola`: tombol papan yang menumpang di tepi bawah papan cukup rendah sehingga, dengan 3 kamar, layar terakhir juga memuat tombol aksen blok tanya. Dilaporkan ke pemilik repo; keputusan R2.2a di atas.
2. Jumlah test unit 1.643 menjadi 1.640: +3 test baru, −5 kasus `it.each` pasangan `backdrop` di `design-tokens.test.ts`, −1 kasus `no-emoji.test.ts` untuk berkas `hero-houses.tsx` yang dihapus.

| Langkah | Log | Hasil |
| --- | --- | --- |
| `npx tsc --noEmit`, `npm run lint` | `log-1719` | 0 error, 0 masalah |
| Build + e2e terfokus (`public-refresh`, `responsive-public`, `kost-faq`) | `log-1720` | 58 lulus, 2 gagal (temuan 1) |
| `tsc`, `lint`, 4 berkas unit | `log-1721` | 0 error, 0 masalah, 114/114 lulus |
| Build + e2e terfokus (+ `catalog.spec.ts`) | `log-1722` | 91/91 lulus |
| `npm run test:all` | `log-1723` | Unit 97 / 1.640, emulator 49 / 848, semua lulus |
| `npm run test:e2e` run 1 | `log-1724` | 358 lulus, 1 gagal: `responsive-public.spec.ts:456` "floating chatbot works across 360/768/1280 …" — `chat-widget-panel` tidak muncul 5 detik setelah klik `header-chatbot-button` di 1280 px; tangkapan layar menunjukkan halaman sudah tampil tetapi panel belum terbuka (klik diduga mendahului hidrasi tombol klien) |
| Test itu saja, `--repeat-each 5`, build yang sama | `log-1725` | 5/5 lulus; dicatat sebagai kegagalan acak |
| `npm run test:e2e` run 2 | `log-1726` | **359/359 lulus** |
