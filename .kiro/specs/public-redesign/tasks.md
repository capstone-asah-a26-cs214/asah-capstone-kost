# Tasks — public-redesign

> **Status:** disetujui pemilik repo, 9 Desember 2026, bersama `requirements.md` dan `design.md`, termasuk tambahan R4.8. Push sesudah beberapa task untuk diverifikasi pemilik repo.
>
> **Spec ditutup 10 Desember 2026:** semua task dicentang (Task 1–12 dan 12a, termasuk 11a). Belum di-deploy; deploy menunggu izin pemilik repo.
>
> **Aturan centang (`CLAUDE.md` bagian 2):** task yang menyentuh `web/` baru dicentang setelah `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` di `web` lulus, dengan log tersimpan di `F:\kost-scratch\`. Kegagalan dilaporkan dengan nama test dari log. Satu commit per task. Tidak ada deploy.
>
> **Urutan:** token diubah lewat `docs/tampilan.md`, lalu `globals.css`, `web/lib/public-theme.ts`, dan `web/app/(public)/layout.tsx`, lalu `design-tokens.test.ts`, dalam satu commit supaya gerbang tetap hijau. Setiap task yang mengubah susunan sebuah layar juga memperbarui e2e layar itu di commit yang sama, dengan padanan uji di `design.md` bagian 10.
>
> **Q1–Q3:** bila jawaban pemilik repo berbeda dari usulan, `requirements.md` dan `design.md` diperbarui dulu, lalu task terkait (Task 6 untuk Q2 dan Q3, Task 10 untuk Q1).

- [x] **Task 1 — Token publik Arah 2, aturan tautan dan fokus, teks tombol aksen** (bukti: `docs/testing/public-redesign.md`, Task 1)
  - Requirement: R2.1, R2.3, R2.4, R2.5, R2.6, R2.7, R2.8, R4.2, R4.4, R11.4.
  - `docs/tampilan.md`: empat token bersama baru di "Token warna" (`sign`, `sign-ink-2`, `route-front`, `route-back`); "Token timpaan halaman publik" diganti tujuh nilai Arah 2 (`design.md` 2.3); "Pasangan warna halaman publik" diganti tabel `design.md` 2.2 tanpa baris `unconfirmed-*`; aturan tautan halaman publik ditulis ulang menjadi `ink` bergaris bawah (putih di atas papan), bukan pengecualian; aturan penanda fokus publik; keterbatasan poster, kartu bagikan, ikon situs, dan halaman error.
  - `docs/keputusan.md`, `### Fitur, data, dan model`: baris baru untuk (a) Arah 2 menggantikan Nila di halaman publik, (b) kuning hanya latar tombol aksen dan tautan `ink` bergaris bawah, (c) token jalur rumah dan nama rumah wajib tertulis, (d) keterbatasan panel, poster, kartu bagikan.
  - `web/app/globals.css` (token baru, aturan `[data-theme="public"] :focus-visible`, `.on-sign`), `web/lib/public-theme.ts`.
  - Teks tombol aksen (`catalog-hero.tsx`, `ask-manager-link.tsx`, `whatsapp-button.tsx`) menjadi `ink` dengan tepi `ink` 2 px; semua `text-accent`/`hover:text-accent-hover` di komponen publik menjadi tautan `ink` bergaris bawah (`design.md` 2.5). Susunan belum berubah.
  - `web/tests/design-tokens.test.ts`: tanpa kunci jumlah 3; nilai Arah 2; pasangan wajib Arah 2 (`design.md` 2.3).
  - Baru `web/tests/public-link-style.test.ts` (R2.7), dengan percobaan negatif.
  - E2E `public-refresh.spec.ts` bagian token: latar #F3F5F4, `--color-accent` #F5B700, tautan `ink` bergaris bawah, fokus garis `ink`; tombol `"Tambah kamar"` panel tetap teal. Nilai `ink` lama (`rgb(30, 42, 43)`) di e2e publik diganti nilai Arah 2.

- [x] **Task 2 — Status "belum terkonfirmasi" publik** (bukti: `docs/testing/public-redesign.md`, Task 2)
  - Requirement: R3.1–R3.4.
  - `web/lib/public-theme.ts`: tiga timpaan `unconfirmed-*`; `docs/tampilan.md`: tiga baris timpaan dan tiga pasangan (`design.md` 4).
  - `design-tokens.test.ts`: tiga pasangan `unconfirmed-*` wajib.
  - E2E baru: pil belum terkonfirmasi di `/` dan `/kamar/{code}` berwarna terhitung #EEF0F2 / #3D4654 dengan garis putus-putus #6B7480; pil yang sama di panel tetap kuning.
  - `web/components/ui/status-pill.tsx` dan `status-pill.test.ts` tidak berubah.

- [x] **Task 3 — Huruf Atkinson Hyperlegible khusus publik** (bukti: `docs/testing/public-redesign.md`, Task 3; R5.3 dan R11.4 direvisi atas temuan task ini)
  - Requirement: R5.1–R5.5, R11.4.
  - Periksa lisensi dari `google/fonts` (`ofl/atkinsonhyperlegible/METADATA.pb`, `OFL.txt`); catat lisensi, sumber, tanggal di `docs/tampilan.md` "Huruf" dan di catatan uji. Bila bukan lisensi terbuka yang membolehkan penyajian web, berhenti dan tanyakan.
  - `web/lib/fonts.ts` (baru), `web/app/layout.tsx`, `web/app/(public)/layout.tsx`, layout panel, halaman error akar, `globals.css` (`--font-public`) (`design.md` 3).
  - Kelas `font-semibold` dan `font-extrabold` di komponen publik menjadi `font-bold`.
  - `e2e/fonts.spec.ts`: halaman publik memuat Atkinson dari `/_next/static/media` dan 0 berkas Plus Jakarta; `/pengelola/masuk` dan `/pengelola/kamar` memuat Plus Jakarta dan 0 berkas Atkinson; tanpa host Google di keduanya.
  - Bila pemisahan per layout tidak terbukti di Next.js 16.4.6, berhenti dan laporkan dengan bukti permintaan berkas huruf sebelum memilih jalan lain.

- [x] **Task 4 — Kepala dan papan pembuka** (bukti: `docs/testing/public-redesign.md`, Task 4; R2.2a ditambahkan atas keputusan pemilik repo 10 Desember 2026)
  - Requirement: R1.1–R1.9, R2.2, R2.2a, R10.4.
  - `catalog-header.tsx` (kepala putih, garis bawah 4 px `sign`, kotak logo `sign`), `catalog-hero.tsx` (papan `sign`, `.on-sign`, fakta berpiktogram, tombol menumpang, `"Tanya pengelola"` garis `>= 768`), ikon baru di `web/components/ui/icons.tsx` bila perlu.
  - Hapus `hero-houses.tsx`, `.hero-houses`, `@keyframes hero-houses-drift`, token `backdrop` (`globals.css`, `docs/tampilan.md`, pasangan terkait, `design-tokens.test.ts`).
  - `catalog-hero.test.ts`, `catalog-static.test.ts`: syarat HTML pertama tanpa ruang cadangan, satu tombol, tujuan tombol tetap; tanpa SVG rumah.
  - E2E: mirror test 360 untuk profil `putra` + `termasuk`, `putri`, `campur`, kosong; JavaScript mati; tombol menumpang di tepi papan tanpa menutupi teks; satu aksen per layar di 5 ukuran. Test geometri SVG rumah dihapus bersama elemennya (padanan di `design.md` 10).

- [x] **Task 5 — Jalur rumah dan baris kamar**
  - Requirement: R4.1, R4.3, R4.5, R4.6, R4.7, R4.8, R6.1, R6.2, R6.3, R6.8, R6.9.
  - `web/lib/catalog.ts`: `groupRoomsByHouse`, `houseLabel`, dan test unitnya, termasuk kamar `houseLocation` kosong atau tak dikenal di kelompok `"Letak belum dicatat"` terakhir dan jumlah keluaran sama dengan masukan (`design.md` 5.1, R4.8).
  - Test render `catalog-rooms`: kelompok `"Letak belum dicatat"` tampil hanya bila ada kamarnya; baris kamar itu menulis `"Letak belum dicatat"`.
  - `design-tokens.test.ts`: pasangan kelompok tak dikenal (`surface`/`ink-2` teks, `ink-3`/`page` dan `ink-3`/`surface` batas).
  - `catalog-rooms.tsx` (jalur `route-group`/`route-line`, kepala jalur `h3`, keterangan urutan per rumah), `room-card.tsx` menjadi baris (`room-card` dan testid kartu dipertahankan), `similar-rooms.tsx`, `room-filter-form.tsx` (bilah horizontal `>= 768`, `<details>` di HP).
  - Status memuat diukur ulang dan ruang cadangannya disesuaikan; `docs/tampilan.md` "Status memuat" diperbarui (R6.8).
  - `room-card.test.ts`, `catalog-loading.test.ts` disesuaikan; e2e `room-filter.spec.ts` ditambah: saringan `rumah` menyisakan satu `route-group` dengan `data-house` yang sesuai; e2e urutan: tiap kelompok tersedia, belum terkonfirmasi, terisi.

- [x] **Task 6 — Susunan katalog: kolom samping, pita, dan footer**
  - Requirement: R6.4–R6.7, R2.2, R12.1.
  - `web/app/(public)/page.tsx`, `catalog-contact.tsx`, `most-asked-rooms.tsx`, `ask-manager-link.tsx`, `site-location.tsx`, `share-link.tsx`, `share-room.tsx`, `qr-code.tsx` (panel berpiktogram, Lokasi ke pita bawah, footer `sign`).
  - `most-asked-view.test.ts` dan `catalog-loading.test.ts` disesuaikan bila tinggi berubah.
  - Footer `sign` (Q3): e2e warna terhitung latar `sign`, teks `surface`/`sign-ink-2`, dan setiap tautan footer (bila ada) putih bergaris bawah; pasangan `surface`/`sign` dan `sign-ink-2`/`sign` wajib di `design-tokens.test.ts`.
  - `responsive-public.spec.ts`: jalur satu kolom; bilah saringan horizontal `>= 768`; kolom samping menempel `>= 1024`; urutan bagian HP; pita Lokasi/Bagikan; padanan test Lokasi dan kartu Ask/Share.

- [x] **Task 7 — Gerak garis jalur**
  - Requirement: R10.1–R10.5.
  - `globals.css`: `.route-line` dan `@keyframes route-line-draw` di dalam `prefers-reduced-motion: no-preference` dan `@supports` (`design.md` 7).
  - E2E: nama animasi `route-line-draw`; hanya `.route-line` yang ber-`animation-timeline`; `reducedMotion: "reduce"` memberi `animation-name: none` dan garis penuh (`transform` `none`).
  - Tambahan pemilik repo (10 Desember 2026), di commit yang sama: baris keterangan kartu kamar dipisah koma seperti wireframe 6.1 (`"Letak belum dicatat, AC"`, `"Rumah depan, AC, 12 m², Diperbarui 23 Nov"`), beserta test-nya. Baris tipe (`"Standar · nama"`) tidak berubah.

- [x] **Task 8 — Halaman kamar** (bukti: `docs/testing/public-redesign.md`, Task 8; PD7 diukur: foto pertama tampil penuh di `360x800`, `priority` tetap; tampilan tidak ditemukan halaman kamar lewat `not-found.tsx` segmen, `design.md` 8)
  - Requirement: R7.1–R7.6, R2.2, R11.1.
  - `room-detail-view.tsx`, `room-gallery.tsx`, `room-status.tsx`, `whatsapp-bar.tsx`, `whatsapp-button.tsx`, `web/app/(public)/kamar/[code]/page.tsx` (tampilan gagal) (`design.md` 6.5).
  - Ukur apakah foto pertama tetap di layar pertama `360x800` sesudah papan dipindah ke atas (PD7); catat hasilnya dan atur `priority`.
  - E2E `room-detail.spec.ts`, `responsive-public.spec.ts`: urutan HP, papan menempel Desktop, bilah `sign` menempel, satu `wa.me`, launcher tidak menutupi tombol, galeri 4:3 / 16:10, satu aksen per layar.

- [x] **Task 9 — `/biaya-dan-aturan`** (bukti: `docs/testing/public-redesign.md`, Task 9; sebelumnya, commit sendiri: cincin `sign-ink-2` pada pil status di atas papan, permintaan pemilik repo 10 Desember 2026)
  - Requirement: R8.1–R8.5.
  - `public-faq-view.tsx`, `public-faq-link.tsx`, `web/app/(public)/biaya-dan-aturan/page.tsx` (`design.md` 6.6).
  - `kost-faq.spec.ts`: teks `"Informasi umum, "` (PD8); navigasi topik, entri, blok tanya, satu aksen per layar.

- [x] **Task 10 — Widget chat** (bukti: `docs/testing/public-redesign.md`, Task 10; e2e penuh 372/373 dengan 1 kegagalan goyah yang lulus 3/3 saat diulang, dicatat apa adanya)
  - Requirement: R9.1–R9.6, R2.2.
  - `chat-widget.tsx`, `open-chat-button.tsx` (`design.md` 6.7).
  - `chatbot-widget.spec.ts`, `public-refresh.spec.ts`: launcher `sign` bertepi putih, kepala `sign`, gelembung pengguna `sign`, tombol kirim `ink`, panel terbuka 0 latar aksen (atau tepat 1 bila Q1 dijawab kuning); 380 px Desktop, layar penuh HP; launcher di atas bilah WhatsApp.

- [x] **Task 11 — Dokumen susunan layar dan tangkapan layar** (bukti: `docs/testing/public-redesign.md`, Task 11; 13 berkas dibaca satu per satu, `log-1787`; e2e penuh 373/373 `log-1790`)
  - Requirement: R12.1, R12.4.
  - `docs/tampilan.md` "Susunan layar" ditulis ulang untuk Arah 2.
  - 13 tangkapan layar `docs/testing/responsive-public/` lewat `UPDATE_SCREENSHOTS=1`, dibaca satu per satu.

- [x] **Task 11a — Perbaikan sesudah verifikasi Task 11** (permintaan pemilik repo, 10 Desember 2026; bukti: `docs/testing/public-redesign.md`, Task 11a; negatif `log-1794`, `log-1796`; e2e penuh 377/377 `log-1799`)
  - Requirement: R6.7, R7.7, R7.8.
  - `room-gallery.tsx`: penghitung di kiri bawah foto di bawah 1024 px, baris thumbnail Tablet berhenti sebelum jalur launcher (`design.md` 6.5).
  - `catalog-contact.tsx`: footer `"Kost Umik Susi, <alamat>"`.
  - `share-room.tsx`, `room-detail-view.tsx`, `icons.tsx`: `PanelTitle` dengan piktogram bagikan dan tempat tidur (`bed`).
  - E2E: `responsive-public.spec.ts` (kontrol galeri tidak bertumpuk dengan launcher di 360, 768, 1024, layar pertama dan galeri di bawah layar), `room-detail.spec.ts` (tiga judul kartu berpiktogram). Unit: `catalog-layout.test.ts`.
  - Tangkapan layar yang terdampak dibuat ulang dan dibaca.

- [x] **Task 12 — Lighthouse, `/web-design-guidelines`, catatan uji, dan laporan** (pengukuran, tinjauan, dan penyelidikan selesai 10 Desember 2026, bukti: `docs/testing/public-redesign.md` Task 12 dan `docs/testing/lighthouse.md` bagian 9; dicentang sesudah pemilik repo menerima median 99 dan temuannya diperbaiki di Task 12a, Lighthouse ulang di `lighthouse.md` bagian 10)
  - Requirement: R12.5, R12.6, R12.7, R12.4, R12.9.
  - Penyelidikan test goyah `responsive-public.spec.ts:541` (tambahan pemilik repo, 10 Desember 2026; `design.md` 10): penyebab dibuktikan dengan jejak Playwright atau log, tanpa menaikkan timeout atau menambah retry. Bila klik sebelum hidrasi hilang begitu saja, usulkan perbaikan perilaku (misalnya tombol nonaktif dengan keterangan sampai widget siap, atau klik yang diantrekan) dan tunggu persetujuan sebelum mengubahnya.
  - Lighthouse lokal (`docs/testing/lighthouse.md` bagian 1): `/` profil kosong dan `putra` + `termasuk`, `/kamar/CONTOH-01`, `/biaya-dan-aturan`; HP dan desktop; 3 putaran, plus 10 putaran HP `/` untuk CLS. Bagian 9 baru di `docs/testing/lighthouse.md`, dibanding bagian 8.
  - `/web-design-guidelines` pada komponen publik yang berubah; temuan Title Case dilewati; temuan lain dicatat per `file:line`.
  - `docs/testing/public-redesign.md` (log per task, padanan e2e, percobaan negatif, lisensi huruf, hasil Lighthouse dan temuan), `docs/STATUS.md`.
  - Berhenti dan laporkan ke pemilik repo sebelum spec ditutup: penurunan skor apa pun, temuan `/web-design-guidelines`, dan temuan penyelidikan `:541`. Perbaikan atas temuan hanya sesudah persetujuan.

- [x] **Task 12a — Perbaikan atas temuan Task 12** (keputusan pemilik repo, 10 Desember 2026)
  - Requirement: R13.1–R13.8, R6.1, R7.4 (`design.md` 6.5 dan 13).
  - `web/lib/chat-open-request.ts` (baru), `open-chat-button.tsx`, `chat-widget.tsx`: klik sebelum widget siap diantrekan, satu pembukaan; wilayah `aria-live`; `overscroll-contain`; `textarea` `name` dan `autocomplete`.
  - `room-gallery.tsx`: gulir halus mengikuti `prefers-reduced-motion`.
  - `app/globals.css`: `scroll-padding` untuk kepala dan bilah menempel; `touch-action` dan warna sorot ketuk publik.
  - `app/(public)/layout.tsx` dan halaman publik: tautan `"Lewati ke isi utama"`, `<main id="isi-utama">`, `theme-color`.
  - `catalog-header.tsx`: hover tautan merek. `room-card.tsx`: `"Tipe, Nama"`.
  - `room-detail-view.tsx`: Desktop kolom kanan hanya papan; petak fakta dan `"Bagikan kamar ini"` di kolom kiri.
  - Unit dan e2e sesuai `design.md` 13, percobaan negatif, 20/20 untuk klik awal, tangkapan layar yang terdampak, Lighthouse satu putaran `/` dan `/kamar/CONTOH-01`.
