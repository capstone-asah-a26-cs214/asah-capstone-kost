# Tasks — panel-figma-v4

> **Status:** disetujui pemilik repo, 11 Desember 2026, bersama `requirements.md` dan `design.md` (Q1–Q6 usulan bawaan, PF1–PF13 diterima). Task 1–3 dikerjakan 11 Desember 2026 atas perintah pemilik; setelah Task 3 berhenti untuk tinjauan.
>
> **Penulisan berkas:** atas perintah pemilik (11 Desember 2026), berkas diubah hanya dengan alat Edit atau Write, termasuk penggantian kelas `accent` di Task 1; berkas dihapus dengan `git rm`.
>
> **Aturan centang:** setiap task cukup kecil untuk satu commit. Task yang menyentuh `web` baru dicentang setelah `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` di `web` lulus, dengan log tersimpan di `F:\kost-scratch\` (nomor log berlanjut). Bila ada kegagalan, nama test yang gagal dilaporkan dari log itu, dan task tidak dicentang. Test tampilan lama yang diganti dicatat bersama padanannya di `docs/testing/panel-figma-v4.md` pada commit yang sama.
>
> **Panduan:** setiap task yang mengubah teks antarmuka panel memperbarui `docs/panduan-pengelola.md` di commit yang sama, supaya `web/tests/manager-guide.test.ts` tetap lulus (K13). Tangkapan `docs/panduan/` dibuat ulang di Task 14.
>
> **Halaman publik:** setiap task menjalankan test publik tanpa mengubahnya; pengecualian hanya pernyataan tentang panel yang didaftar di `design.md` bagian 9.2 (R17).
>
> **Data:** semua contoh di kode, test, dan tangkapan memakai `CONTOH-0x`, `Rp[HARGA]` (atau angka sintetis yang jelas bukan harga asli), `[ALAMAT KOST]`, dan `[TANGGAL]`. Tarif yang disebut di wawancara tidak dipakai sebagai nilai bawaan atau contoh.
>
> **Pertanyaan:** task yang bergantung pada Q1–Q6 (`requirements.md`) dikerjakan dengan jawaban pemilik repo. Bila jawaban berbeda dari usulan bawaan, `requirements.md` dan `design.md` diperbarui lebih dulu.
>
> Tidak ada Server Action baru, perubahan Firestore, rules, kontrak API, atau deploy di spec ini.

## Fondasi

- [x] **Task 1 — Token akar v4, pemetaan `accent`, dan fokus satu aturan** (11 Des 2026; `tsc`/`lint` 0 `log-2057`, unit 108/1820 + emulator 49/848 `log-2058`, e2e 468/468 `log-2059`, tangkapan publik 0 piksel berbeda `log-2060`; `docs/testing/panel-figma-v4.md`)
  - Requirement: R1.1–R1.8, R4.1, R4.2, R4.5, R17.1, R17.2.
  - Berkas: `docs/tampilan.md` (satu tabel token dan pasangan dulu), `web/app/globals.css`, `publicThemeStyle` di `web/lib/public-theme.ts` dan pemakaiannya di `web/app/(public)/layout.tsx` (`PUBLIC_THEME_OVERRIDES` tetap, penyesuaian R1.2), kelas `accent` di panel dan `app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx` (dengan Edit per berkas; `git diff` diperiksa), `web/app/icon.svg` dan `web/tests/site-icon.test.ts` (dipindah dari Task 12), `web/tests/design-tokens.test.ts`.
  - Test: tabel token sama dengan kode; setiap pasangan memenuhi minimumnya; tidak ada `accent` sebagai warna tombol/tautan di berkas panel dan galat (grep di test); fokus 3 px tinta di panel; semua test publik lulus tanpa diubah. Ganti `public-refresh.spec.ts:147` (bagian panel), `:202`, `public-figma-v4.spec.ts:1538`, `rooms-panel.spec.ts:199`, `:242`, `:249`, `:254` dengan padanannya.
  - Catatan: kepala gelap lama masih ada sampai Task 4, dengan token `panel-*` yang belum dihapus. Karena `accent` menjadi kuning, tombol cetak poster dan "Salin teks" (dulu `bg-accent`) ikut menjadi Biru di task ini (K12).

- [x] **Task 2 — Poppins untuk semua halaman**
  - Requirement: R2.1–R2.4.
  - Berkas: `web/app/layout.tsx`, `web/app/global-error.tsx`, `web/app/pengelola/layout.tsx`, `web/app/(public)/layout.tsx`, `web/app/globals.css` (`--font-sans`), hapus `web/lib/fonts/panel-font.ts`, `web/e2e/fonts.spec.ts`.
  - Test: panel, masuk, dan halaman galat memakai Poppins 400/500/600/700 dari `/_next/static/media`; tidak ada Plus Jakarta; tidak ada host Google; halaman publik tetap empat berat Poppins. Ganti `fonts.spec.ts:149`, `:154`.
  - Selesai 11 Des 2026: `tsc`/`lint` `log-2061`, `test:all` `log-2062`, e2e 470/470 `log-2063c` (run pertama `log-2063` gagal 1 test baru, lihat catatan uji), tangkapan publik 6/6 `log-2064`.

- [x] **Task 3 — Komponen dasar panel**
  - Requirement: R3.1–R3.3, R3.5, R4.4, R4.6, R12.2, R17.3.
  - Berkas: baru `web/components/ui/button-class.ts` (`buttonClass`), `web/components/catalog/public-button.ts` (ekspor ulang, kelas sama), baru `chipClass`, baru `web/components/rooms/room-status-segment.tsx` (tampilan dan papan ketik; belum dipasang), baru `web/components/panel/status-toast.tsx` (tampilan; belum dipasang), `web/components/ui/icons.tsx` (ikon Indikator `BarChartIcon` dan Keluar `LogOutIcon`; uang `BanknoteIcon`, Lainnya `GridIcon`, dan mata `EyeIcon` sudah ada; tambah saja), `web/components/ui/form-styles.ts` v4.
  - Test unit: `buttonClass` sama dengan `publicButtonClass` untuk semua varian dan ukuran; chip 44 px, Lembut saat aktif; segmen `radiogroup` dengan tiga `radio`, nama "Belum terkonfirmasi", panah tanpa menyimpan; notifikasi `aria-live` dan `role="alert"` untuk error.
  - Selesai 11 Des 2026: `tsc`/`lint` `log-2065`, `test:all` `log-2066` (unit 112/1870), e2e 470/470 `log-2067`, tangkapan publik 6/6 `log-2067b`. Penjaga `accent` di `design-tokens.test.ts` mendapat daftar izin R3.5 (`button-class.ts`, `status-toast.tsx`).

## Layar dengan frame Figma

- [x] **Task 4 — Layout, navigasi bawah, menu samping, dan `/pengelola/lainnya`**
  - Requirement: R5.1–R5.11, R15.1, R15.3, R16.4. Butuh jawaban Q1 dan Q6.
  - Berkas: `web/app/pengelola/(panel)/layout.tsx`, baru `web/components/panel/panel-nav.tsx`, baru `web/app/pengelola/(panel)/lainnya/page.tsx`, hapus `web/components/panel/panel-header.tsx`, `sign-out-button.tsx` (kelas), hapus baris 10 tautan di `dashboard-view.tsx`, token `panel-*` dihapus dari `globals.css` dan `docs/tampilan.md`, `docs/panduan-pengelola.md` (navigasi).
  - Test: 4 tab < 1024 dan menu samping >= 1024 dengan `aria-current`; prefetch Ringkasan, Chatbot, Perawatan `false` (`standalone-prefetch.spec.ts` lulus); tanpa navigasi bawah di Tambah/Ubah < 1024; `/pengelola/lainnya` 307 tanpa sesi dan memuat semua baris; "Lihat katalog" `target="_blank"`; Keluar dari menu samping, Lainnya, dan kepala beranda HP; navigasi disembunyikan saat dicetak; `panel-pages-guard` lulus. Ganti `sign-out.spec.ts:57` dan selektor "Menu panel" (`maintenance-log`, `rooms-panel`, `dashboard`, `main-flow`, `sign-out`, `room-promotion`); `manager-guide.test.ts` menunjuk `panel-nav.tsx`.
  - Selesai 11 Des 2026: `tsc`/`lint` `log-2073`, `test:all` `log-2074` (unit 113/1905), e2e 479/479 `log-2075`. PF14–PF16 di `design.md` bagian 11. Navigasi dibungkus `Suspense` (build `log-2070`); dua test e2e diubah setelah gagal (`log-2072`, diff `log-2072b`).

- [x] **Task 5 — Masuk**
  - Requirement: R6.1–R6.5, R4.6.
  - Berkas: `web/app/pengelola/masuk/page.tsx`, `web/components/sign-in/*`.
  - Test: `sign-in.spec.ts` (perilaku) tetap lulus; tombol mata 44 px; "Lupa kata sandi?" membuka mode reset dan "Kembali ke masuk" kembali; pesan yang ada; tanpa navigasi panel; `<noscript>` tetap.
  - Selesai 11 Des 2026: `tsc`/`lint` `log-2077`, `test:all` `log-2078` (unit 114/1907), e2e 480/481 `log-2079`; satu test baru diubah setelah gagal (transisi warna, diff `log-2079b`), `sign-in.spec.ts` 26/26 pada build yang sama `log-2079c`.

- [x] **Task 6 — Beranda: angka, Klik WA, dan "Perlu perhatian"**
  - Selesai 11 Des 2026: asumsi PF17–PF19; `tsc`/`lint` `log-2084`, `test:all` `log-2085` (unit 116/1932, emulator 49/848), e2e 485/485 `log-2086`. Gerbang pertama `log-2083` 4 gagal: satu bug kelas tombol (diperbaiki di kode) dan dua test baru diubah setelah gagal (diff `log-2083b`). Gagal per kartu diuji di unit (PF18).
  - Requirement: R7.1–R7.9, R8.1–R8.9, R15.4. Butuh jawaban Q3 dan Q6.
  - Berkas: `.kiro/specs/room-dashboard/requirements.md` (catatan R3.1, dulu), `web/app/pengelola/(panel)/page.tsx` (`Promise.all` dan `settle`), baru `web/lib/panel-attention.ts`, baru `web/lib/whatsapp-click-total.ts`, `web/components/dashboard/dashboard-view.tsx`, `docs/panduan-pengelola.md`.
  - Test unit: `buildAttentionItems` (urutan K7, hanya bila ada, gagal per sumber, simulasi berlabel, lencana), `countDraftFaq`, `sumWhatsappClicks`. Test e2e: angka sama dengan daftar kamar dan katalog; klik WA dengan periode dan "klik dari sesi pengelola tidak dihitung"; gagal per kartu tidak menjadi 0 (FAQ, profil, perawatan, klik WA); butir tautan dengan prefetch yang benar; "Tidak ada yang perlu diperhatikan."; status kamar tidak berubah otomatis. Ganti `dashboard-view.test.ts` (14), kamar tersembunyi di beranda (`dashboard`, `hidden-rooms`, `tests/emulator/room-dashboard.test.ts`), tautan beranda di `dashboard.spec.ts`.

- [x] **Task 7 — Beranda: "Paling banyak ditanyakan", Aksi cepat, Promosikan, kartu Kamar desktop**
  - Selesai 11 Des 2026: asumsi PF20–PF21; `tsc`/`lint` `log-2089`, `test:all` `log-2090` (unit 117/1958, emulator 49/848), e2e 489/490 `log-2091` (satu test lama diubah setelah gagal, diff `log-2091b`; `dashboard.spec.ts` 19/19 `log-2091c`); tangkapan publik 6/6 `log-2092`.
  - Requirement: R9.1–R9.6, R3.4, R3.5, R4.3. Butuh jawaban Q1 dan Q2.
  - Berkas: baru `web/components/dashboard/panel-most-asked.tsx`, `dashboard-view.tsx`, `docs/panduan-pengelola.md`.
  - Test: sumber dan periode tampil; tanpa klik ada pesan; gagal ada pesan; Kuning "Bagikan" di atas biru dan Lembut "Poster"; Aksi cepat hanya < 1024 dengan 4 butir 44 px; kartu Kamar desktop 6 kamar terbaru dengan chip tautan ke daftar tersaring; teks putih tidak di atas lingkaran hiasan.

- [x] **Task 8 — Daftar kamar dan chip saringan**
  - Selesai 11 Des 2026: asumsi PF22 (saringan di `lib/room-list-filter.ts`; "tanpa JS" dibuktikan pada HTML server); `tsc`/`lint` `log-2101`, `test:all` `log-2102` (unit 118/1977, emulator 49/848), e2e 499/500 `log-2103` (satu test lama diubah setelah gagal, diff `log-2103b`; `standalone-prefetch.spec.ts` 1/1 `log-2103c`). Bagian panel `catalog.spec.ts`, `public-figma-v4.spec.ts`, dan `public-refresh.spec.ts` diganti (pengecualian 9.2).
  - Requirement: R10.1–R10.11, R4.6.
  - Berkas: baru `web/lib/panel-status-filter.ts`, `web/app/pengelola/(panel)/kamar/page.tsx`, `web/components/rooms/room-list.tsx`, `docs/panduan-pengelola.md`.
  - Test unit: `parsePanelStatusFilter`. Test e2e: chip tautan dengan jumlah per status; saringan tanpa JS; nilai tak dikenal diabaikan; draf dan nonaktif tidak tersaring; saringan tanpa hasil; baris dengan tautan `prefetch={false}` terpisah dari segmen; gagal baca `LoadFailed`; belum ada kamar. Ganti `room-list-hidden.test.ts` (5), kotak jumlah di `catalog.spec.ts:280` dan `rooms-panel.spec.ts`.

- [x] **Task 9 — Ubah status dari daftar, notifikasi, dan "Urungkan"**
  - Selesai 12 Des 2026: asumsi PF23; tanpa aksi baru (`setRoomStatusAction`); `tsc`/`lint` `log-2107`, `test:all` `log-2108` (unit 119/1992, emulator 49/848), e2e `log-2109` 509/510 (kegagalan lama `photo-upload-body`, tanpa perubahan) lalu `log-2110` 510/510; tangkapan publik `log-2111` (4/4 sama persis, `beranda` hanya beda periode 30 hari karena tanggal).
  - Requirement: R11.1–R11.14, R15.2.
  - Berkas: `room-status-segment.tsx` (simpan), `status-toast.tsx` dan konteksnya di layout, baru `web/lib/undo-status.ts`, `room-list.tsx`, `docs/tampilan.md` (keterbatasan dua event), `docs/panduan-pengelola.md`.
  - Test unit: `undoStatusInput` (tanggal belum lewat, hari ini, sudah lewat, status bukan terisi). Test e2e: ubah status tersimpan dan katalog berubah; ketuk status yang sama tanpa permintaan; ke Terisi tanpa tanggal; notifikasi `aria-live` bertahan sampai ditutup, status lain diubah, atau pindah halaman; "Urungkan" mengembalikan status dan tanggal yang belum lewat; tanggal lewat dikosongkan dan disebut; simpan gagal mengembalikan segmen dengan `role="alert"` tanpa "Urungkan"; "Urungkan" gagal tetap bisa dicoba lagi; sesi habis menampilkan pesan masuk tanpa perubahan data; tanpa JS segmen nonaktif dan baris tautan; `panel-actions-guard` lulus tanpa aksi baru.

- [x] **Task 10 — Tambah kamar**
  - Selesai 12 Des 2026: asumsi PF24; `tsc`/`lint` `log-2117`, `test:all` `log-2118` (unit 120/1998, emulator 49/848), e2e `log-2119` 515/515.
  - Requirement: R12.1–R12.5, R5.8. Butuh jawaban Q1.
  - Berkas: `web/app/pengelola/(panel)/kamar/baru/page.tsx`, `web/components/rooms/room-form.tsx`, `facility-fields.tsx`, `docs/panduan-pengelola.md`.
  - Test: isian dan validasi lama (`rooms-panel`, `main-flow`, unit `room-form`) tetap lulus; chip radio 44 px Lembut terpilih; ikon uang di harga; bilah "Simpan kamar" menempel dan tidak menutupi fokus; dua kolom >= 1024; isian tetap saat simpan gagal.

- [x] **Task 11 — Ubah kamar**
  - Selesai 12 Des 2026: asumsi PF25, K15, K16; `tsc`/`lint` `log-2130`, `test:all` `log-2131` (unit 122/2017, emulator 49/848; `log-2129` gagal lalu kode diperbaiki), e2e `log-2132` 528/528.
  - Requirement: R13.1–R13.13, R5.8. Butuh jawaban Q4 dan Q5; keputusan pemilik K15 ("Status masih benar") dan K16 (urutan kartu), 12 Des 2026.
  - Test tambahan (K15, K16): "Status masih benar" memperbarui waktu status tanpa "Urungkan" (pengganti test R4.3 "Simpan status" yang sama); urutan fokus Tab di 360 dan 1280 px sama dengan urutan kartu; setiap aksi di halaman ini tanpa sesi ditolak.
  - Berkas: `web/app/pengelola/(panel)/kamar/[code]/page.tsx` dan `not-found.tsx`, `room-form.tsx` (`RoomEditForm`), `room-status-segment.tsx` (dipasang), `status-control.tsx` (diganti atau dihapus), `verification-control.tsx`, `activity-control.tsx`, `photo-manager.tsx`, `price-estimate-card.tsx`, `simulated-badge.tsx`, `source-note.tsx`, `docs/panduan-pengelola.md`.
  - Test: susunan HP dan dua kolom desktop; segmen status tersimpan saat diketuk dengan notifikasi; tanggal tersedia hanya saat Terisi dan "Simpan tanggal" dengan penolakan di luar rentang (`catalog-reach` tetap lulus); isian data yang belum disimpan tetap ada setelah status diketuk; bilah "Simpan perubahan" hanya data dan fasilitas; verifikasi tanpa harga ditolak dan segmen kembali; keaktifan dan foto lengkap (`rooms-photos`, `photo-upload-body`); `kost-ml` mati (`price-prediction`, `ml-down`); kode tidak ditemukan. Ganti selektor "Simpan status", "Tandai terverifikasi", "Kembalikan ke draf" (`catalog-reach`, `dashboard`, `main-flow`, `maintenance-log`, `rooms-panel`, `kost-faq`).

- [x] **Task 12 — Halaman panel lain, poster, bagikan, dan ikon situs**
  - Requirement: R14.1–R14.5, R3.6.
  - Berkas: kelas di `indikator`, `ringkasan`, `chatbot`, `faq`, `perawatan`, `bagikan`, `poster`, `profil-kost` dan komponennya (`indicators-view.tsx`, `faq-manager.tsx`, `kost-profile-form.tsx`, `maintenance-manager.tsx`, `print-button.tsx`, `share-available-rooms.tsx`, `poster-view.tsx` bila perlu). Ikon situs `web/app/icon.svg` sudah biru sejak Task 1.
  - Tambahan 12 Des 2026 (K18, K19, PF26): tombol sekunder Garis biru v4 di semua panel (`form-styles.ts`, `room-edit-status.tsx`, `photo-manager.tsx`, `photo-list.tsx`, `activity-control.tsx`, `price-estimate-card.tsx`, `facility-fields.tsx`, `load-failed.tsx`, `room-list.tsx`); "Tambah FAQ" Garis selama sebuah entri diubah.
  - Test: test perilaku halaman itu tetap lulus (`owner-insights`, `business-indicators`, `maintenance-log`, `room-promotion`, `kost-faq` panel); tombol cetak dan "Salin teks" Biru; cetak poster dan ringkasan tanpa navigasi dan hitam putih; ikon situs biru; tombol sekunder sama dengan varian Garis; tombol FAQ sebelum, selama, dan sesudah mengubah entri.

## Penutup

- [x] **Task 13 — Satu tombol isi, target 44 px, dan lebar panel di 5 ukuran**
  - Requirement: R3.4, R4.6, R16.1–R16.5.
  - Berkas: baru `web/e2e/panel-one-filled-button.spec.ts` (pola `one-filled-button.spec.ts`). Temuan T13-1 sampai T13-9 dicatat di `docs/testing/panel-figma-v4.md`; T13-1 sampai T13-3 ditandai `KNOWN_FINDINGS` di test sampai diputuskan.
  - Test: di 360x800, 768x1024, 1024x768, 1280x800, 1920x1080 setiap layar panel (semua halaman, termasuk yang tanpa frame, dan kartu Promosikan di 1024, 1280, dan 1920 px; permintaan pemilik repo, 12 Des 2026) memuat paling banyak satu tombol isi (penanda halaman aktif tidak dihitung); target 44 px tinggi dan lebar; tanpa gulir mendatar; satu H1; tanpa gerak saat reduced-motion. Tinjauan Web Interface Guidelines; temuan yang butuh keputusan dilaporkan, tidak diperbaiki sendiri.

- [x] **Task 14 — Dokumen akhir, tangkapan panduan, catatan uji, dan STATUS**
  - Requirement: R18.1–R18.6, R14.5.
  - Berkas: `docs/tampilan.md` (susunan panel v4, keterbatasan), `docs/keputusan.md` (K1–K14, jawaban Q1–Q6), `docs/panduan-pengelola.md`, `docs/panduan/` (tangkapan ulang dengan emulator dan data CONTOH), `docs/testing/panel-figma-v4.md`, `docs/STATUS.md` (termasuk koreksi catatan gambar OG krem).
  - Test: `manager-guide.test.ts`, `screenshot-gate.test.ts`, `evidence-map.test.ts` tetap lulus; pemeriksaan kebocoran (tanpa alamat, nomor WA, koordinat, tautan Maps, atau harga asli) di semua berkas yang berubah.

## Perbaikan temuan Task 13 (K20, 12 Desember 2026)

Satu commit per task. Aturan centang sama dengan di atas. Tanpa deploy.

- [x] **Task 15 — T13-2: daftar kamar di 1024–1199 px**
  - Requirement: R10.7. Asumsi: PF27.
  - Berkas: `web/components/rooms/room-list.tsx`, `web/app/pengelola/(panel)/kamar/page.tsx`.
  - Test: di 1024, 1100, 1152, dan 1200 px setiap kode satu baris, harga tidak menimpa segmen, dan tidak ada isi yang keluar dari barisnya (`e2e/room-list-filter.spec.ts`); pengecualian T13-2 dihapus dari `panel-one-filled-button.spec.ts`.
- [x] **Task 16 — T13-1: kartu Promosikan hanya bila ada kamar tersedia**
  - Requirement: R9.4, R3.4. Asumsi: PF28.
  - Berkas: `web/components/dashboard/dashboard-view.tsx`, `docs/panduan-pengelola.md`.
  - Test: 0 kamar, kamar tanpa yang tersedia, dan satu kamar tersedia (`tests/dashboard-view.test.ts`, `e2e/dashboard.spec.ts`); pengecualian T13-1 dihapus dari `panel-one-filled-button.spec.ts`.
- [x] **Task 17 — T13-3: panah `<details>` tanpa animasi saat gerak dikurangi**
  - Requirement: R16.3. Asumsi: PF29.
  - Berkas: `web/components/rooms/room-list.tsx`, `web/components/dashboard/attention-card.tsx`.
  - Test: pengecualian T13-3 dan mekanisme `KNOWN_FINDINGS` dihapus dari `panel-one-filled-button.spec.ts`; arah panah tetap berganti tanpa transisi.
- [x] **Task 18 — T13-4: teks tombol Garis saat disorot `primary-strong`, panel dan publik**
  - Requirement: R3.1, R4.2, R17.1, R17.2. Asumsi: PF30.
  - Berkas panel dan bersama: `web/components/ui/button-class.ts`, `rooms/room-list.tsx`, `rooms/photo-manager.tsx`. Berkas publik: `catalog/chat-widget.tsx`, `catalog/room-filter-form.tsx`.
  - Test: `e2e/outline-hover.spec.ts` (panel dan publik, dengan tetikus); test publik `chat-widget.test.ts` dan `public-button.test.ts`.
- [x] **Task 19 — T13-8: angka tabel Indikator rata kanan dengan `tabular-nums`**
  - Requirement: R14.1. Asumsi: PF31.
  - Berkas: `web/components/indicators/indicators-view.tsx`.
  - Test: di 360 dan 1280 px setiap kolom angka rata kanan dan memakai `tabular-nums`, dan tabel lebar digulir di dalam kartunya (`e2e/owner-insights.spec.ts`).
- [x] **Task 20 — T13-9: `touch-action` dan warna sorot ketuk di akar**
  - Requirement: R4.6, R17.1. Asumsi: PF32.
  - Berkas: `web/app/globals.css`, komentar di `web/app/(public)/layout.tsx`.
  - Test: `tests/design-tokens.test.ts` dan `e2e/touch-controls.spec.ts` (setiap kontrol di halaman panel, halaman masuk, dan halaman publik).
- [x] **Task 21 — T13-10 dan kode kamar tidak terpecah, tangkapan panduan, penutup**
  - Requirement: R4.6, R9.5, R16.2, R16.6, R16.7, R18.4. Asumsi: PF33.
  - Berkas: `web/components/ui/room-code.tsx` (baru) dan setiap tempat panel menampilkan kode kamar; `dashboard-view.tsx` (kotak status), `panel-most-asked.tsx`, `recent-rooms-card.tsx`, `room-list.tsx`; `docs/panduan/02-ringkasan.png`.
  - Test: `e2e/room-code-one-line.spec.ts` (kode 9, 10, dan 20 karakter di semua halaman panel pada 360, 768, 1024, 1200, dan 1280 px; jarak label kotak status di 360 px) dan `tests/room-code.test.ts`.
  - Verifikasi: enam tangkapan publik sama dengan keadaan sebelum Task 15 (toleransi 0), dan daftar berkas publik yang berubah sejak `abd8800`.
