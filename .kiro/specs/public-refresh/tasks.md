# Tasks — public-refresh

> **Status:** disetujui pemilik repo, 9 Desember 2026, dengan catatan Q1–Q3 dan dua koreksi (`requirements.md`, "Pertanyaan untuk pemilik repo"). Daftar ini sudah direvisi: tanpa task huruf (Q2), H1 mengikuti jenis kost, dan token timpaan sebagai tabel tersendiri yang diuji.
>
> **Aturan centang (`CLAUDE.md` bagian 2):** task yang menyentuh `web/` baru dicentang setelah `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` di `web` lulus, dengan log tersimpan di `F:\kost-scratch\`. Kegagalan dilaporkan dengan nama test dari log. Satu commit per task. Tidak ada deploy.
>
> **Urutan:** token diubah lewat `docs/tampilan.md`, lalu `globals.css` dan `web/app/(public)/layout.tsx`, lalu `design-tokens.test.ts` (R7.4). Task 1 menyatukan ketiganya dalam satu commit supaya gerbang tetap hijau.

- [x] **Task 1 — Token publik: dokumen, timpaan di layout `(public)`, dan test token**
  - Requirement: R2.1, R2.4, R2.5, R2.6, R2.7, R6.5, R7.4.
  - `docs/tampilan.md`: baris token `backdrop` di "Token warna"; tabel baru "Token timpaan halaman publik" dan "Pasangan warna halaman publik" (`design.md` 2.2, 2.3); bagian Arah dan Bentuk (bayangan lapisan depan).
  - `docs/keputusan.md`: baris baru untuk (a) dua isian profil kost tampil di `/`, (b) aksen publik Nila terpisah dari panel, dengan keterbatasan poster dan kartu bagikan tetap teal, (c) tetap satu huruf, (d) satu tautan listrik.
  - `web/lib/public-theme.ts`, `web/app/(public)/layout.tsx`, token `backdrop` dan kelas bayangan di `web/app/globals.css`.
  - `web/tests/design-tokens.test.ts`: tabel timpaan sama dengan `PUBLIC_THEME_OVERRIDES` dan dipakai layout; pasangan publik memenuhi minimum dan kontras hitungan benar; pasangan wajib ada.
  - E2E: latar `/` Kapur, tautan dan penanda fokus Nila di halaman publik, tombol "Tambah kamar" panel tetap teal.

- [x] **Task 2 — Pembaca fakta profil kost dan judul pembuka**
  - Requirement: R1.1, R1.1a, R1.2, R1.3, R1.4, R1.6, R1.11.
  - `web/lib/server/public-kost-facts.ts` (`loadPublicKostFacts`), `web/lib/catalog-hero-text.ts` (`heroTitle`, teks pembuka).
  - `web/lib/server/revalidate.ts`: `revalidateAfterKostProfileChange` menyertakan `/`. Komentar `web/lib/server/kost-profile.ts` diperbarui.
  - Test unit (`heroTitle` untuk `putra`, `putri`, `campur`, `null`; pembaca fakta untuk semua kasus `design.md` 13) dan test emulator (`siteSettings/kostProfile`, revalidate).

- [x] **Task 3 — Pembuka katalog baru**
  - Requirement: R1.1–R1.10, R3.1–R3.4, R3.6–R3.8, R4.1–R4.5.
  - `web/components/catalog/hero-houses.tsx` (SVG, `aria-hidden`).
  - `web/components/catalog/catalog-hero.tsx`: H1 dari profil dengan fallback umum, paragraf, daftar fakta (`hero-chip-available`, `hero-chip-ac`, `hero-chip-houses` dipertahankan; tambah `hero-fact-electricity`), satu tautan listrik, tombol utama di semua ukuran dengan bayangan, `"Tanya pengelola"` bergaris dengan ikon `ink`, fallback yang memesan tinggi (ukur dan catat).
  - `web/app/(public)/page.tsx`: bidang Langit di baris pembuka; grid 7:5 dan posisi Lokasi tetap.
  - `globals.css`: `.hero-houses` dan keyframes scroll-driven di dalam `prefers-reduced-motion: no-preference` dan `@supports`.
  - Test unit pembuka; e2e mirror test (profil `putra` + `termasuk`, `putri`, `campur`, kosong), gerak (`reducedMotion`), satu `animation-timeline` per halaman; e2e lama yang merujuk H1 atau label pembuka diperbarui.

- [x] **Task 4 — Aksen di header, blok kontak, dan tombol WhatsApp umum**
  - Requirement: R2.2, R2.3, R6.1, R6.2.
  - `catalog-header.tsx` (logo `ink`, tombol kepala bergaris), `catalog-contact.tsx` (blok "Ada pertanyaan?" menjadi kartu `surface`), `ask-manager-link.tsx` (latar aksen).
  - E2E baru "satu aksen per layar" untuk `/` di 5 ukuran, dan percobaan negatif (`design.md` 13).

- [x] **Task 5 — Kartu kamar dan saringan**
  - Requirement: R2.3, R3.5, R6.3, R6.6.
  - `room-card.tsx`: harga `ink`, pelat kode menembus tepi foto, ruang atas badan kartu.
  - `room-filter-form.tsx`: segmen terpilih dan `"Terapkan"` `ink`, ikon `ink-2`, kotak centang `accent-ink`.
  - Ukur ulang tinggi kartu "Paling banyak ditanyakan" tanpa klik bila berubah, dan sesuaikan ruang memuat (`docs/tampilan.md`, "Status memuat").
  - E2E pelat kode; tinggi foto kartu tetap.

- [x] **Task 6 — Halaman kamar**
  - Requirement: R2.2, R2.3, R3.4, R5.1, R5.4, R6.2.
  - `room-detail-view.tsx` (harga `ink`, centang fasilitas `ink-3`), `whatsapp-bar.tsx` (harga `ink`), `whatsapp-button.tsx` (bayangan), `room-gallery.tsx` (thumbnail aktif `ink`), `site-location.tsx` (ikon `ink-3`), `public-faq-link.tsx` (panah `ink`).
  - E2E "satu aksen per layar" untuk `/kamar/CONTOH-01` di 5 ukuran.

- [x] **Task 7 — `/biaya-dan-aturan`**
  - Requirement: R2.2, R2.3, R5.2, R6.3.
  - `public-faq-view.tsx`: label `ink-3`, hover chip `ink`, blok bawah menjadi kartu `surface`, tombol "Lihat semua kamar" bergaris.
  - `kost-faq.spec.ts` diperbarui bila perlu; e2e "satu aksen per layar" untuk halaman ini.

- [x] **Task 8 — Widget chat**
  - Requirement: R2.2, R2.3, R5.3, R6.1.
  - `chat-widget.tsx`: launcher dan ikon kepala `ink` dengan bayangan, gelembung pengguna `ink`, WhatsApp `prominent` bergaris, `option` dan tautan jawaban `ink`, hover pil `ink`; tombol kirim tetap aksen; teks privasi tidak berubah.
  - `chatbot-widget.spec.ts` diperbarui bila perlu; e2e "satu aksen per layar" di panel terbuka (360, 768, 1280).

- [x] **Task 9 — Arahan tampilan, tangkapan layar, dan e2e lama**
  - Requirement: R6.3, R6.4, R7.5.
  - `docs/tampilan.md` "Susunan layar" untuk `/`, `/kamar/{code}`, `/biaya-dan-aturan`, dan chat sesuai hasil akhir.
  - Jalankan `responsive-public.spec.ts` dengan penulisan tangkapan layar untuk memperbarui 13 berkas di `docs/testing/responsive-public/`.
  - Baca setiap tangkapan layar; catat temuan visual dan yang tidak bisa diperiksa.

- [x] **Task 10 — Lighthouse, catatan uji, dan status**
  - Requirement: R7.1, R7.2.
  - Ukur dengan cara `docs/testing/lighthouse.md` bagian 1 untuk `/` dan `/kamar/CONTOH-01` (HP dan desktop, 3 putaran) ditambah 10 putaran HP `/` untuk CLS; laporan di `F:\kost-scratch\lighthouse\public-refresh\`.
  - Bila ada skor di bawah dasar: perbaiki, lalu ukur ulang (R7.2).
  - `docs/testing/public-refresh.md` (hasil per task, log, percobaan negatif, keterbatasan), tambahan di `docs/testing/lighthouse.md`, baris spec di `docs/STATUS.md`.
  - Pindai nilai privat (deret 10 digit, tautan Maps, URL) pada baris tambahan sebelum commit.

Revisi 1 (pemilik repo, 9 Desember 2026, sesudah Task 10; `requirements.md` R1.1a, R1.9, R1.12, R7.1a; `design.md` bagian 15):

- [x] **Task 11 — Pembuka di HTML pertama tanpa ruang cadangan**
  - Requirement: R1.1a, R1.3, R1.4, R1.7, R1.9, R1.12.
  - `web/app/(public)/page.tsx`: `instant = false`, `connection()`, `Promise.all` kamar dan profil, props ke `CatalogHero`.
  - `web/components/catalog/catalog-hero.tsx`: tanpa `Suspense`, fallback, `FACTS_BOX`, dan `min-h-[2lh]`; `<ul>` tidak dirender bila kosong.
  - Test unit pembuka dan halaman; e2e HTML pertama, JavaScript mati, tinggi tanpa ruang kosong, Firestore tidak terjangkau; e2e lama yang mengukur ruang 166 px diganti.
  - `docs/tampilan.md` (pembuka) dan `docs/keputusan.md` (route `/` blocking, akibat pada navigasi).

- [ ] **Task 12 — Lighthouse dua keadaan profil, tangkapan layar, catatan, dan status**
  - Requirement: R7.1, R7.1a, R7.2, R7.5, R6.4, ditambah pemeriksaan R4.6, R7.3, dan R7.6, yang belum dirujuk task mana pun.
  - Lighthouse `/` HP dan desktop, 3 putaran, profil kosong dan profil `putra` + `termasuk`, dengan skor, LCP dan elemennya, serta CLS; laporan di `F:\kost-scratch\lighthouse\public-refresh-r1\`.
  - 13 tangkapan layar diperbarui (`UPDATE_SCREENSHOTS=1`), lalu pembuka yang berubah dibaca.
  - R4.6: tidak ada `transition-all` atau `transition: all` baru di komponen publik. R7.3: hanya Plus Jakarta Sans. R7.6: `package.json` dan `package-lock.json` tidak berubah sejak spec dibuka; tanpa folder atau berkas skill.
  - `docs/testing/public-refresh.md`, `docs/testing/lighthouse.md` bagian 8, dan `docs/STATUS.md`.
