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
