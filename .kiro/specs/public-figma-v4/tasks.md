# Tasks — public-figma-v4

- [x] **Perbaikan 16 Desember 2026 (R4.1–4.3, R14.6, R15.13)** Hapus pemicu chatbot di kepala. Uji akses dari setiap halaman publik, ruang pencarian dan ukuran peluncur HP sebelum dan sesudah menggulir. Rilis `kost-web` dan verifikasi produksi.

> **Status:** disetujui pemilik repo 10 Desember 2026 bersama `requirements.md` dan `design.md`; Q1–Q13 memakai usulan bawaan. Cakupan giliran pertama: Task 1–3, satu commit per task.
>
> **Aturan centang:** setiap task cukup kecil untuk satu commit. Task yang menyentuh `web` baru dicentang setelah `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` di `web` lulus, dengan log tersimpan di `F:\kost-scratch\` (nomor log berlanjut). Bila ada kegagalan, nama test yang gagal dilaporkan dari log itu, dan task tidak dicentang. Test tampilan lama yang diganti dicatat bersama padanannya di `docs/testing/public-figma-v4.md` pada commit yang sama.
>
> **Urutan:** Task 1–13 untuk layar yang sudah punya frame Figma. Task 14–18 untuk layar tanpa frame Figma dan **mulai hanya setelah frame Figma disetujui pemilik**. Task 19–21 penutup.
>
> **Data:** semua contoh di kode, test, dan tangkapan memakai `CONTOH-0x`, `Rp[HARGA]` (atau angka sintetis yang jelas bukan harga asli), dan `[ALAMAT KOST]`. Tarif yang disebut di wawancara tidak dipakai sebagai nilai bawaan atau contoh. Tangkapan Figma tidak di-commit.
>
> **Pertanyaan:** task yang bergantung pada jawaban Q1–Q13 (`requirements.md`) dikerjakan dengan jawaban pemilik repo. Bila jawaban berbeda dari usulan bawaan, `requirements.md` dan `design.md` diperbarui lebih dulu.
>
> Tidak ada deploy di spec ini.

## Layar dengan frame Figma

- [x] **Task 1 — Token v4, aturan tautan, dan fokus** (10 Des 2026; `log-1858`–`log-1860`; `docs/testing/public-figma-v4.md`)
  - Requirement: R1.1, R1.7, R3.1–R3.8.
  - Berkas: `docs/tampilan.md` (token dan pasangan warna v4 dulu), `web/app/globals.css` (token `primary`, `primary-strong`, `primary-soft`, `navy`, `photo`, `photo-ink`, bayangan), `web/lib/public-theme.ts`, `web/tests/design-tokens.test.ts`, `web/tests/public-link-style.test.ts`.
  - Test: tabel token sama dengan kode; setiap pasangan memenuhi minimumnya; `text-primary` di atas `bg-primary-soft` ditolak; panel tetap teal (`public-refresh.spec.ts:220` tetap lulus).
  - Catatan: `sign`, `sign-ink-2`, `route-*` belum dihapus (Task 7 dan 21).

- [x] **Task 2 — Huruf Poppins di halaman publik** (10 Des 2026; lisensi OFL `log-1861`; `log-1862`–`log-1864`; `docs/testing/public-figma-v4.md`)
  - Requirement: R1.2–R1.6.
  - Langkah: periksa `ofl/poppins/METADATA.pb` dan `OFL.txt` di `google/fonts`, catat sumber, lisensi, dan tanggal di `docs/tampilan.md`; bila bukan OFL, berhenti dan tanya pemilik repo.
  - Berkas: `web/lib/fonts/public-font.ts`, `web/app/globals.css` (`--font-public`), `web/app/(public)/layout.tsx`, `web/e2e/fonts.spec.ts`, `web/tests/skip-link.test.ts`, `docs/keputusan.md` (K5 `public-redesign` diganti).
  - Test: halaman publik memakai Poppins 400/500/600/700 dan tidak memuat Plus Jakarta; panel tetap Plus Jakarta dan tidak memuat Poppins; tidak ada permintaan ke host Google.

- [x] **Task 3 — Varian tombol, pil status v4, dan ikon baru** (10 Des 2026; `log-1865`–`log-1870`; `docs/testing/public-figma-v4.md`)
  - Requirement: R2.1, R2.4, R2.5, R9.3.
  - Berkas: baru `web/components/catalog/public-button.ts`, `web/components/ui/icons.tsx` (ikon baru saja; ikon lama tidak berubah), timpaan pil status publik di `globals.css`.
  - Test: unit kelas varian (Biru, Garis, Kuning bertepi tinta di atas putih, Lembut), tinggi minimal 44 px untuk Sedang; `status-pill.test.ts` panel tetap lulus tanpa perubahan.

- [x] **Task 4 — Kepala HP dan navigasi desktop** (10 Des 2026; `log-1875`–`log-1877`; `docs/testing/public-figma-v4.md`)
  - Requirement: R4.1–R4.5.
  - Berkas: `web/components/catalog/catalog-header.tsx`, `web/components/catalog/open-chat-button.tsx` (varian ikon).
  - Test: tombol chatbot hanya dengan ML dan JS; antrean klik R13 tetap lulus (`responsive-public.spec.ts:1034`); navigasi desktop memuat jangkar dan dua tombol Garis; tanpa nomor WA, "Tanya pengelola" tidak dirender; "Lewati ke isi utama" tetap fokus pertama.

- [x] **Task 5 — Banner Beranda dan "Mulai dari"** (10 Des 2026; Q1 bawaan; `log-1878`–`log-1885`, run e2e 1 gagal 3 test lama yang belum diganti, run 2 lulus; `docs/testing/public-figma-v4.md`)
  - Requirement: R5.1–R5.6, R6.1–R6.6. Butuh jawaban Q1.
  - Berkas: `web/lib/catalog.ts` (`startingMonthlyPrice`), `web/app/(public)/page.tsx`, `web/components/catalog/catalog-hero.tsx`.
  - Test unit: `startingMonthlyPrice` untuk `null`, daftar kosong, semua terisi, harga `null` atau 0, kamar simulasi, campuran (angka sintetis). Test e2e: pil jumlah hanya menghitung tersedia, tidak tampil bila 0; kartu "Mulai" desktop dan "Listrik termasuk" sesuai profil; Firestore mati tanpa pil dan tanpa harga (`public-refresh.spec.ts:393` tetap lulus); HTML pertama tanpa JS memuat nilai akhir.

- [x] **Task 6 — Kartu "Cari kamar" dan saringan aktif** (10–11 Des 2026; `log-1886`–`log-1889`, run e2e 1 gagal 1 test panel lama `photo-upload-body`, run 2 lulus; `docs/testing/public-figma-v4.md`)
  - Requirement: R7.1–R7.8.
  - Berkas: `web/components/catalog/room-filter-form.tsx`.
  - Test: `room-filter.spec.ts` (9, termasuk tanpa JS) tetap lulus; pemilih bergaris `kontrol` dengan label terlihat dan tinggi minimal 44 px; tidak ada pemilih tipe kamar dan tidak ada baris chip Semua/Tersedia/AC/Non-AC; chip saringan aktif 44 px; flag saringan tetap terkirim ke `/api/visits`.

- [x] **Task 7 — Daftar kartu kamar dan grid status** (11 Des 2026; `log-1896`–`log-1902`, run terarah gagal 3 test yang padanannya terlewat lalu diperbaiki, gerbang lulus; `docs/testing/public-figma-v4.md`)
  - Requirement: R8.1–R8.10, R9.1–R9.6, R2.6. Butuh jawaban Q4, Q5, Q11, Q13.
  - Berkas: `web/components/catalog/catalog-rooms.tsx`, `web/components/catalog/room-card.tsx`, baru `web/components/catalog/status-grid.tsx`; hapus jalur rumah dan gerak garis jalur beserta kelas `.route-line` dan token `route-*`.
  - Test: kartu v4 (foto prioritas pertama, pil status, kode, chip, harga, "Lihat kamar"); fasilitas kosong tanpa chip; belum terkonfirmasi tidak pernah bergaya tersedia di kartu, petak, dan hitungan; grid memuat semua kamar per rumah termasuk "Letak belum dicatat", petak 44 × 44 dengan ikon dan `aria-label`; grid tidak tersaring; "Info kosong" desktop. Ganti `catalog-layout` (7), `route-line-motion` (3), dan test Arah 2 terkait dengan padanannya.

- [x] **Task 8 — Fakta dari data dan tanya-jawab Beranda** (11 Des 2026; `log-1903`–`log-1909`, run terarah gagal 2 lalu diperbaiki, gerbang lulus; `docs/testing/public-figma-v4.md`)
  - Requirement: R10.1–R10.8, R11.1–R11.4. Butuh jawaban Q3 dan Q6.
  - Berkas: baru `web/lib/kost-facts.ts` (`pickKostFacts`), baru `web/components/catalog/kost-facts.tsx`, baru `web/components/catalog/home-faq.tsx`, `web/app/(public)/page.tsx` (`loadPublicFaqEntries` di `Promise.all` yang sama, menggantikan `readCatalogFaqLinkShown`).
  - Test unit: `pickKostFacts` melewati topik tanpa entri, tidak memakai entri yang belum terverifikasi atau nonaktif, butir listrik dari profil. Test e2e: bagian tidak dirender bila FAQ kosong atau gagal; masuk tengah bulan dan sekamar berdua hanya dengan entri terverifikasi; akordeon terbuka tanpa JS; baris `<summary>` minimal 44 px.

- [x] **Task 9 — Ajakan survei, lokasi, "Paling banyak ditanyakan", dan kaki** (11 Des 2026; `log-1910`–`log-1915`, run terarah gagal 1 lalu diperbaiki, gerbang lulus; `docs/testing/public-figma-v4.md`)
  - Requirement: R12.1–R12.4, R13.1–R13.5.
  - Berkas: baru `web/components/catalog/survey-invite.tsx`, `web/components/catalog/site-location.tsx`, `web/components/catalog/most-asked-rooms.tsx` (pemisah `" · "` di baris 122 diganti koma), `CatalogFooter`, `catalog-contact.tsx`.
  - Test: ajakan survei hanya dengan entri `survei` terverifikasi dan memakai `whatsappGeneralUrl` (tanpa templat baru); alamat tetap tampil saat peta gagal (`site-location.spec.ts`); `most-asked.spec.ts` tetap lulus; teks footer terkunci tidak berubah; tautan kaki desktop.

- [x] **Task 10 — Bilah bawah Beranda HP dan `scroll-padding`** (11 Des 2026; blok "Ada pertanyaan?" dihapus dari `/` atas keputusan pemilik; `log-1916`–`log-1923`, run terarah gagal 3 dan `test:all` pertama gagal 2 lalu diperbaiki, gerbang lulus; `docs/testing/public-figma-v4.md`)
  - Requirement: R6.3, R6.5, R15.13, R16.2.
  - Berkas: baru `web/components/catalog/home-bottom-bar.tsx`, `web/app/(public)/page.tsx`, `web/app/globals.css`, `web/components/catalog/chat-widget.tsx` (posisi peluncur di atas bilah).
  - Test: di 360 px "Mulai dari", harga, dan "/bln" tidak terpotong; tombol "Tanya pengelola" tetap ada tanpa harga; peluncur tidak menutupi tombol bilah; fokus keyboard tidak tertutup kepala atau bilah; bilah tidak tampil `>= 768 px`.

- [x] **Task 11 — Halaman kamar HP** (11 Des 2026; Q7 dan Q12 usulan bawaan; `log-1929`–`log-1944`, unit pertama gagal 4, run terarah gagal 3, gerbang e2e pertama gagal 7, test diganti dengan padanan dan satu perbaikan kode, gerbang lulus; `docs/testing/public-figma-v4.md`)
  - Requirement: R14.1–R14.10, R10. Butuh jawaban Q7 dan Q12.
  - Berkas: `web/components/catalog/room-detail-view.tsx`, `room-gallery.tsx`, `whatsapp-bar.tsx`, `web/app/(public)/kamar/[code]/page.tsx` (bacaan FAQ paralel), `chat-widget.tsx` (`hideLauncherBelow`).
  - Test: galeri di atas dengan Kembali dan Bagikan 44 px; empat petak spesifikasi, ukuran tersembunyi bila kosong, kamar mandi "Belum dicatat"; "Fasilitas belum dicatat."; "Yang perlu diketahui" dari FAQ saja; bilah dengan tombol chatbot (hanya ML dan JS) dan WhatsApp kamar; tepat satu `wa.me` kamar dengan templat dan beacon (`whatsapp-click.spec.ts`); peluncur tidak dirender `< 1024 px`; metadata dan JSON-LD tetap (`room-metadata`, `json-ld`); `room-not-found` dan `room-failed`. Ganti `room-detail.spec.ts` `:679`, `:740`, `:756`, `:775`, `:806`, `:855`, `:875` dengan padanannya.

- [x] **Task 12 — Widget chat: tampilan v4** (11 Des 2026; Q8, Q9, Q11, Q12 usulan bawaan; `log-1945`–`log-1952`, run terarah gagal 5 lalu test diganti dengan padanan, gerbang e2e run 1 gagal 1 karena kunci acak RSC cocok dengan `/Rp\d/`, run 2 tanpa perubahan lulus; `docs/testing/public-figma-v4.md`)
  - Requirement: R15.1–R15.9, R15.12–R15.15, R3.3, R3.4. Butuh jawaban Q8, Q9, Q11, Q12.
  - Berkas: `web/components/catalog/chat-widget.tsx`, `web/lib/chat-text.ts` (hanya teks tampilan baru), `web/app/globals.css` (titik memuat dengan `prefers-reduced-motion`).
  - Test: 12 test perilaku `chat-widget.test.ts` dan `chatbot-widget.spec.ts` tetap lulus; gelembung membungkus di 360; tutup 44 px; pil 44 px bergaris `kontrol`; lencana per `replyType`; kirim tidak `disabled` saat kosong dan memunculkan `CHAT_EMPTY_MESSAGE_ERROR`; titik diam saat reduced-motion; peluncur Garis dan tutup navy; widget tidak dirender tanpa `ML_BASE_URL`. Ganti `chat-widget.test.ts` `:129`, `:136`, `:147`, `:158`, `:166` dan `public-refresh.spec.ts:795`.

- [x] **Task 13 — Widget chat: pemberitahuan batas dan kartu "Kamar terkait"** (11 Des 2026; Q2 jawaban A, Q10 usulan bawaan; tanpa perubahan kontrak; `log-1953`–`log-1957`, tanpa kegagalan, gerbang lulus; `docs/testing/public-figma-v4.md`)
  - Requirement: R15.6, R15.10, R15.11. Butuh jawaban Q2 dan Q10.
  - Berkas: `web/components/catalog/chat-widget.tsx`, `web/lib/chat-text.ts` (`CHAT_LIMIT_TITLE`).
  - Test: 429 `RATE_LIMITED` dan `CHAT_DAILY_LIMIT_REACHED` menampilkan pemberitahuan batas berisi `error.message` dan tombol WhatsApp Garis; error lain tetap `chat-error`; kolom tulis tetap aktif; kartu kamar terkait menaut ke `/kamar/{code}` untuk setiap `room_codes`.
  - Catatan: bila Q2 dijawab B atau C, task ini dipecah dan `docs/api-contract.md` (pilihan C) diubah lebih dulu sesuai `CLAUDE.md` bagian 5.

## Layar tanpa frame Figma

Setiap task di bagian ini: **mulai hanya setelah frame Figma disetujui pemilik**. Sampai itu, layar memakai susunan sekarang dengan token, huruf, dan varian tombol v4 dari Task 1–3 (R17.3). Frame Task 14, 15, 17, dan 18 disetujui pemilik pada 11 Desember 2026 (`design.md` bagian 9); frame Task 16 disetujui pada hari yang sama (`design.md` bagian 9 dan 9.5).

- [x] **Task 14 — Halaman kamar desktop** (11 Des 2026; frame `65:74`; peluncur tidak dirender di halaman kamar pada semua lebar atas keputusan pemilik; `log-1959`–`log-1969`, run terarah gagal 9 lalu 3 lalu 3, test diganti dengan padanan, gerbang lulus; `docs/testing/public-figma-v4.md`)
  - Requirement: R17.1, R14 (desktop), R14.6, R15.13.
  - Berkas: `room-detail-view.tsx`, `room-gallery.tsx`, `share-room.tsx`, `site-location.tsx`, `chat-widget.tsx` (`hideLauncher`), `catalog-contact.tsx` (`anchorBase`, `floatingSpace`), baru `back-link.tsx`, `web/app/(public)/kamar/[code]/page.tsx` (kaki).
  - Test: satu tombol isi (WhatsApp kamar) di 1024/1280/1920; peluncur tidak dirender; tombol kepala dan kartu membuka panel; susunan baris frame; kaki dengan `/#…`; metadata dan JSON-LD tetap (test Task 11).

- [x] **Task 15 — `/biaya-dan-aturan` HP dan desktop** (11 Des 2026; frame `66:167`, `66:301`; `log-1971`–`log-1978`, unit pertama gagal 2, run terarah gagal 1, test diganti dengan padanan, gerbang lulus; `docs/testing/public-figma-v4.md`)
  - Requirement: R17.1.
  - Berkas: `web/app/(public)/biaya-dan-aturan/page.tsx` (kaki, kepala `context="faq"`), `public-faq-view.tsx`, `ask-manager-link.tsx` (Biru), `catalog-header.tsx` (`aria-current` Biaya & aturan).
  - Test: `kost-faq.spec.ts` perilaku (`:132`, `:185`, `:343`, `:388`) tetap lulus; `:239` dan `:332` diganti padanan v4; `:446` (keadaan gagal) dipindah ke Task 17; `public-faq-failed` tetap.

- [x] **Task 16 — Lebar 768, 1024, dan 1920** (11 Des 2026; frame disetujui pemilik, `design.md` 9 dan 9.5; e2e 456/456 `log-2002`)
  - Mulai hanya setelah frame Figma disetujui pemilik.
  - Requirement: R16.5, R17.1.
  - Berkas: komponen Beranda dan halaman kamar (kelas responsif saja).
  - Test: tanpa gulir mendatar dan satu tombol isi per layar di ketiga lebar; ganti `responsive-public.spec.ts:230`.

- [x] **Task 17 — Status memuat dan gagal halaman** (11 Des 2026; frame `67:238`, `67:306`, `67:339`; `log-1980`–`log-1989`, run terarah gagal 4 test lama dan 1 test baru lalu diperbaiki, gerbang lulus; `docs/testing/public-figma-v4.md`)
  - Mulai hanya setelah frame Figma disetujui pemilik.
  - Requirement: R16.3, R17.1, R14.8.
  - Berkas: `CatalogLoading`, `MostAskedLoading`, `room-failed`, `room-not-found`, keadaan gagal katalog.
  - Test: tinggi cadangan sama dengan isi akhir (CLS); ganti `catalog-loading` (2); `ml-down.spec.ts` tetap lulus.
  - Pelaksanaan: kartu bersama `PageStateCard` (`page-state-card.tsx`) untuk `room-failed`, `public-faq-failed`, `catalog-failed`, dan `room-not-found`; "Muat ulang" tautan biasa ke URL yang sama; kepala HP tampil saat gagal dan tidak ditemukan; `LoadingIcon` diam; kerangka diam hanya di Beranda (`design.md` 9.3).

- [x] **Task 18 — 0 kamar tersedia di HP** (11 Des 2026; frame `67:366`; `log-1990`–`log-1994`, run terarah lulus pertama kali, gerbang lulus; `docs/testing/public-figma-v4.md`)
  - Mulai hanya setelah frame Figma disetujui pemilik.
  - Requirement: R8.2, R17.1.
  - Berkas: `catalog-rooms.tsx`.
  - Test: tanpa kamar tersedia, kartu keadaan kosong dengan hitungan dari data dan tautan ke grid status; pil jumlah dan "Mulai dari" tidak tampil.
  - Pelaksanaan: `roomsInfoCountText` di `lib/catalog.ts` (terisi dan belum terkonfirmasi disebut terpisah); kartu `none` gaya `67:366` memegang `#kamar` dan menggantikan bagian daftar di semua lebar (`design.md` 9.4).

## Penutup

- [x] **Task 19 — Satu tombol isi per layar dan tinjauan Web Interface Guidelines** (11 Des 2026; `web/e2e/one-filled-button.spec.ts`; 4 temuan menunggu keputusan pemilik di `docs/testing/public-figma-v4.md`; e2e 462/462 `log-2007`)
  - Requirement: R2.2, R2.3, R16.1, R16.4, R16.5.
  - Berkas: test e2e baru menggantikan test "satu latar aksen per layar" `public-refresh.spec.ts`; perbaikan temuan.
  - Test: di 5 ukuran setiap layar `/`, `/kamar/CONTOH-01`, `/biaya-dan-aturan`, dan panel chat terbuka memuat paling banyak satu tombol isi; tanpa gerak saat reduced-motion. Temuan tinjauan yang butuh keputusan dilaporkan, tidak diperbaiki sendiri.

- [x] **Task 20 — Lighthouse** (11 Des 2026; `docs/testing/lighthouse.md` bagian 11; Accessibility `/` turun ke 99 karena `heading-order` dan Performance HP `/` median 99, dilaporkan ke pemilik sebelum Task 21; pemilik 11 Des 2026: `heading-order` diperbaiki di Task 21 dan diukur ulang di bagian 12, Performance 99 diterima)
  - Requirement: R16.7.
  - Langkah: ukur `/`, `/kamar/CONTOH-01`, `/biaya-dan-aturan` di HP dan desktop dengan build produksi lokal dan emulator, simpan JSON di `F:\kost-scratch\`, catat angka apa adanya di `docs/testing/lighthouse.md`. Bila turun dari angka terakhir, laporkan penyebabnya ke pemilik repo sebelum Task 21.

- [x] **Task 21 — Dokumen akhir, tangkapan layar, catatan uji, dan STATUS** (11 Des 2026; keputusan pemilik di `design.md` 9.6: `PanelTitle` `primary-soft`, token `sign` dan `onSign` dihapus, `h2` "Cari kamar", sorot ketuk `primary` 15%, `translate="no"`; Lighthouse ulang `lighthouse.md` bagian 12 tanpa penurunan median; unit 1795 + emulator 848 `log-2022`, e2e 465/465 `log-2023`)
  - Requirement: R18.1–R18.5.
  - Berkas: `docs/tampilan.md` (susunan per halaman v4, penghapusan `sign` dan `route-*`), `docs/keputusan.md` (v4 menggantikan Arah 2, jawaban Q1–Q13), `docs/testing/responsive-public/` (tangkapan dengan data CONTOH saja), `docs/testing/public-figma-v4.md`, `docs/STATUS.md`.
  - Test: `screenshot-gate.test.ts` dan `evidence-map.test.ts` tetap lulus; pemeriksaan kebocoran (tanpa alamat, nomor WA, koordinat, tautan Maps, atau harga asli) di semua berkas yang berubah.
