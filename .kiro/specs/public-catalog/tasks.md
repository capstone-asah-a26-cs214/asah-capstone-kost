# Tasks — public-catalog

> **Status:** ditulis 22 November 2026 dari `requirements.md` dan `design.md` di folder ini, yang disetujui pemilik repo pada tanggal yang sama. Daftar task ini juga disetujui pemilik repo pada 22 November 2026, dan implementasi dimulai. Kotak centang tiap task menunjukkan keadaan terakhir.
>
> **Perubahan 23 November 2026, disetujui pemilik repo pada tanggal yang sama:** task 4a ditambahkan, dan task 5 sampai 12 diberi butir tampilan, dari arahan tampilan pemilik repo (`docs/tampilan.md`). Nomor task lain tetap (pemilik repo, 23 November 2026).
>
> **Perubahan 24 November 2026, ditetapkan pemilik repo:** task 9a ditambahkan dari keputusan pemilik repo atas task 5 sampai 9.
>
> **Perubahan 30 November 2026, disetujui pemilik repo pada tanggal yang sama:** task 14 ditambahkan untuk sematan resmi Google Maps (`KOST_MAPS_EMBED_URL`) dan tautan tempat resmi (`KOST_MAPS_URL`) dengan validasi Zod dan cadangan OpenStreetMap/koordinat (menggantikan sebagian Jawaban 3).
>
> **Perubahan 30 November 2026 (pesan tombol WhatsApp halaman kamar), disetujui pemilik repo pada tanggal yang sama:** task 15 ditambahkan agar pesan template tombol WhatsApp halaman kamar menyertakan tautan absolut halaman kamar publik (`<PUBLIC_BASE_URL>/kamar/<kode kamar ter-encode>`) di baris terakhir (menggantikan sebagian Jawaban 1), sementara "Tanya pengelola" di katalog tetap tidak berubah.
>
> **Penanda:** sama dengan `requirements.md` dan `design.md`. "Rn.m" menunjuk kriteria `requirements.md` spec ini; "`project-foundation` n.m", "`admin-auth` Rn.m", dan "`room-management` Rn.m" menunjuk kriteria spec lain. **[mandiri]**: task yang tidak bergantung pada task spec lain (bagian "Urutan lintas spec").

## Urutan lintas spec

Spec `admin-auth`, `room-management`, dan `public-catalog` saling bergantung, jadi dikerjakan berurutan (pemilik repo, 22 November 2026):

1. `admin-auth` task 1 sampai 9. Halaman masuk diperlukan untuk e2e panel di kedua spec berikutnya.
2. `room-management` task 1 sampai 15.
3. `public-catalog` task 1 sampai 4, lalu 4a (token tampilan dan huruf).
4. `admin-auth` task 10 (rapikan tampilan).
5. `room-management` task 16 (rapikan tampilan).
6. `public-catalog` task 5 sampai 13. Task 13, test alur utama `project-foundation` 21.8, adalah task terakhir dari ketiga spec.

Langkah 3 sampai 6 ditambahkan 23 November 2026 dari arahan tampilan (`docs/tampilan.md`) dan disetujui pemilik repo pada tanggal yang sama.

Di dalam satu spec, task dikerjakan menurut nomornya; 4a sesudah 4 dan sebelum 5. Task bertanda **[mandiri]** tidak memakai hasil task spec lain, jadi boleh dikerjakan lebih awal dari urutan di atas, hanya bila pemilik repo memintanya. Task tanpa tanda itu menyebut task spec lain yang ditunggunya. Baris "Menunggu" menyebut semua task yang harus selesai lebih dulu, di spec yang sama maupun di spec lain. Di spec ini, task 1 sampai 4, 4a, dan 7 **[mandiri]**; task lain memakai bentuk fasilitas baru dan `photoAltText` dari `room-management`, dan task 13 memakai ketiga spec.

## Aturan kerja

- Satu task per giliran: ubah kode, jalankan test, laporkan berkas yang berubah dan hasil test, lalu centang. Task berikutnya menunggu diminta.
- Satu task satu commit. Pesan commit berbahasa Inggris.
- Task baru boleh dicentang setelah `npm run test:all` di `web` lulus. Task yang menambah atau mengubah test Playwright juga menjalankan `npm run test:e2e`.
- Setiap run test menyimpan output lengkapnya ke berkas log di scratchpad. Bila ada kegagalan, nama test yang gagal dilaporkan dari log itu (`CLAUDE.md` bagian 2).
- Nomor di baris `Requirements:` merujuk kriteria di `requirements.md` spec ini, kecuali yang diberi nama spec.
- Kriteria yang dirujuk sebuah task harus punya test otomatis yang lulus, atau catatan pemeriksaan di `docs/testing/`, sebelum task dicentang (`project-foundation` 21.7).
- Bila sebuah hal **[belum terverifikasi]** ternyata tidak berjalan seperti di design, task berhenti dan dilaporkan. Design diperbarui dulu, baru kode.
- Angka dan nama bertanda **[turunan]** dipakai apa adanya dari `design.md`. Template pesan WhatsApp **[asumsi]** dipakai apa adanya sampai UMKM mengonfirmasi.
- Hasil uji dicatat di `docs/testing/public-catalog.md`, yang dibuat di task 1. Bila task mengubah rujukan di `docs/testing/project-foundation-bukti.md`, berkas itu diperbarui di commit yang sama.
- Nomor WhatsApp, alamat, dan koordinat di test berupa nilai uji berlabel dari `web/e2e/env.ts`, tidak pernah nilai sungguhan; data kamar buatan atau simulasi berlabel, tanpa Rp600 ribu (R5.6, R6.3).
- Tidak ada perintah ke proyek Google Cloud sungguhan di spec ini. Kriteria **[nyata]** R3.8, R4.8, dan R5.7 diperiksa manusia di spec `gcp-deployment` atau saat demo.
- Tampilan setiap layar mengikuti `docs/tampilan.md` dan bagian "Arahan tampilan" di `design.md`. Pasangan warna baru ditambahkan ke tabel "Pasangan warna" di commit yang memakainya, dan `web/tests/design-tokens.test.ts` harus lulus. Tidak ada paket baru.

## Tasks

- [x] **1. Pasang `qrcode-generator` 2.0.4** **[mandiri]**
  - `npm install --save-exact qrcode-generator@2.0.4` di `web`, sehingga paket tercatat di `dependencies` dengan versi persis. Paket ini disetujui pemilik repo, 22 November 2026; tidak ada paket lain yang dipasang.
  - Sebelum memasang, periksa ulang di indeks npm bahwa 2.0.4 masih versi yang dimaksud, berlisensi MIT, dan tanpa dependensi. Bila berbeda, berhenti dan laporkan.
  - Buat `docs/testing/public-catalog.md`.
  - Bukti: `npm ls qrcode-generator` menunjukkan 2.0.4 tanpa dependensi turunan; lisensi di `package-lock.json`; `npm run test:all` lulus; `npm run build` lulus.
  - _Requirements: R4.3, R4.5 (persiapan)_

- [x] **2. Tautan WhatsApp** **[mandiri]**
  - `web/lib/whatsapp.ts` (murni): template pesan kamar dan pesan umum **[asumsi]** dengan nama kost sebagai argumen, `whatsappDigits` (C6), `whatsappRoomUrl`, dan `whatsappGeneralUrl`, dengan `null` bila nomor tanpa angka (C7).
  - Bukti: `web/tests/whatsapp.test.ts` untuk kedua pesan dengan nama kost dari `KOST_NAME`, `encodeURIComponent`, nomor dengan spasi, tanda hubung, atau `+`, nomor tanpa angka, `null`, dan pesan kamar yang hanya memuat nama kost, kode, dan tipe (CP5).
  - _Requirements: R3.1, R3.2, R3.3, R3.6, R3.9_

- [x] **3. Urutan katalog, tanggal WIB, dan teks status** **[mandiri]**
  - `sortCatalogRooms` di `web/lib/catalog.ts` (murni); `formatWibDate` dan teks label serta keterangan ketiga status di `web/lib/room-format.ts`, yang selalu berupa teks (C4).
  - Bukti: `web/tests/catalog.test.ts` untuk tiga kelompok, kode di dalam kelompok, dan status di luar daftar (CP2); `web/tests/room-format.test.ts` untuk batas hari WIB (16.59 dan 17.00 UTC), `statusUpdatedAt` kosong, dan setiap status punya label dan keterangan teks yang tidak kosong dan saling berbeda.
  - _Requirements: R1.4, R1.5, R1.11, R2.3, R2.4_

- [x] **4. QR Code di server** **[mandiri]**
  - `web/lib/server/qr-code.ts` (`server-only`): `qrCodeSvg(url)` dengan koreksi kesalahan M dan zona tepi 4 modul (C8), dibuat setiap request (C9); `web/components/catalog/qr-code.tsx` merender data URI SVG 192 × 192 px dengan alt dan keterangannya, atau tidak merender apa pun bila hasilnya `null`.
  - Bukti: `web/tests/qr-code.test.ts`: SVG dari sebuah URL sama dengan keluaran pustaka untuk string itu, URL berbeda menghasilkan SVG berbeda, dan kegagalan pustaka memberi `null`. Pemindaian sungguhan tetap **[nyata]** R4.8.
  - Menunggu: task 1.
  - _Requirements: R4.3, R4.5_

- [x] **4a. Token tampilan, huruf, dan ikon** **[mandiri]**
  - Ditambahkan 23 November 2026 dari arahan tampilan; disetujui pemilik repo pada tanggal yang sama.
  - Lebih dulu, periksa lisensi Plus Jakarta Sans dan nama keluarga huruf hasil `next/font` **[belum terverifikasi]**, lalu catat sumber dan tanggalnya di `docs/testing/public-catalog.md`. Bila `npm run build` gagal mengunduh huruf, berhenti dan laporkan.
  - `web/app/globals.css`: blok `@theme` dengan semua token di tabel "Token warna" `docs/tampilan.md`, dan `--font-sans` dari variabel huruf.
  - `web/app/layout.tsx`: `Plus_Jakarta_Sans` dari `next/font/google` (`subsets: ["latin"]`, `display: "swap"`, `variable`); `body` berlatar `page` dengan teks `ink`. Tidak ada paket baru.
  - `web/components/ui/icons.tsx`: ikon SVG garis di daftar `docs/tampilan.md`, dengan `aria-hidden="true"` dan `stroke="currentColor"`.
  - `web/components/ui/status-pill.tsx`: `StatusPill` dengan teks, ikon, dan warna (R7.11), tanpa centang untuk belum terkonfirmasi.
  - `web/app/error.tsx`, `web/app/global-error.tsx`, dan `web/app/not-found.tsx` memakai token; teksnya tetap, termasuk "Kembali ke katalog".
  - Bukti:
    - `web/tests/design-tokens.test.ts`: token di `globals.css` sama dengan tabel "Token warna", dan setiap baris "Pasangan warna" memenuhi minimumnya, termasuk #5B5446 terhadap #DED7CA dan #E6E0D5, serta #9A7300 terhadap ketiga latarnya. Percobaan negatif: salah satu nilai di salinan scratchpad diubah sampai kurang dari minimum, test harus gagal, lalu berkas dikembalikan dan SHA-256-nya dicocokkan;
    - test statis tanpa emoji di `web/app` dan `web/components`;
    - unit test `StatusPill`: ikon berbeda per status, dan `unconfirmed` tanpa centang;
    - `web/e2e/fonts.spec.ts` di 360 px untuk `/`, `/kamar/{code}`, `/pengelola/masuk`, dan `/pengelola/kamar` dengan sesi: tidak ada request ke `fonts.googleapis.com` atau `fonts.gstatic.com`, berkas huruf dimuat dari `/_next/static/media/`, dan `font-family` `body` memuat nama keluarga Plus Jakarta Sans;
    - semua test yang ada tetap lulus; `npm run build` lulus.
  - _Requirements: R7.7, R7.8, R7.10, R7.11 (komponen); `admin-auth` R6.5 dan `room-management` R10.6 (token dan test kontras)_

- [x] **5. Kartu kamar, status, dan foto pengganti**
  - Selesai 24 November 2026. Bukti di `docs/testing/public-catalog.md`, bagian "Task 5". Rincian baru C17 (baris fakta dan fasilitas kartu) di design. Kotak pengganti menjadi `photo-placeholder.tsx` tersendiri; test statis dan test render kartu ada di `web/tests/room-card.test.ts`.
  - `web/components/catalog/room-status.tsx` (label dan keterangan teks selalu tampil; warna hanya tambahan; C4), `photo-with-fallback.tsx`, dan `room-card.tsx` (foto `thumb.webp` dengan ukuran tersimpan, `loading="lazy"` kecuali tiga kartu pertama, C2; fasilitas paling banyak empat lalu "dan {n} lainnya", C3; AC hanya dari `hasAc`; label simulasi; tanpa tombol WhatsApp).
  - Alt foto dari `photoAltText`.
  - Tampilan sesuai `docs/tampilan.md`: `room-status.tsx` memakai `StatusPill` (R7.11); kartu dengan foto 190 px dan pil di pojok kiri atas, harga 20 px berat 800, baris letak, AC, dan tanggal; foto pengganti bergaris diagonal (C16).
  - Bukti: test statis bahwa `room-card.tsx` tidak memuat tautan `wa.me`; e2e kartu di task 6.
  - Menunggu: task 4a; `room-management` task 2 dan 4; `admin-auth` task 10 dan `room-management` task 16 (urutan lintas spec).
  - _Requirements: R1.2, R1.3, R1.5, R2.5, R2.6, R2.7, R3.7, R7.4, R7.11_

- [x] **6. Halaman katalog `/`**
  - Selesai 24 November 2026. Bukti di `docs/testing/public-catalog.md`, bagian "Task 6". Rincian baru C18 (tampilan memuat, kosong, dan gagal). Tautan "Tanya" di kepala sudah menuju `#tanya-pengelola`; bagian itu dibuat di task 8.
  - `web/app/(public)/page.tsx` menggantikan placeholder: judul, Suspense dengan `CatalogRooms` (berisi, kosong, gagal `SERVICE_UNAVAILABLE` dengan tautan muat ulang), dan tempat bagian spec lain sebagai komentar (C1).
  - Bukti: `web/e2e/catalog.spec.ts` di 360 px untuk:
    - urutan kelompok dan kode; semua fakta di kartu; label simulasi; draf dan tidak aktif tidak tampil;
    - belum terkonfirmasi tanpa label, gaya, atau tanggal tersedia (CP1); status tetap terbaca sebagai teks dengan `forcedColors: "active"` (C4);
    - teks AC tepat sekali per kartu, termasuk dokumen lama yang menulis "AC" di fasilitas (`room-management` R11.9);
    - kosong dengan keterangan; gagal lewat server standalone dengan Firestore tidak terjangkau, tanpa keterangan kosong;
    - status memuat; isi kamar ada di HTML awal lewat `request.get`;
    - tidak ada field di luar bentuk publik;
    - kotak simulasi tampil bila ada kamar simulasi dan tidak tampil bila tidak ada (R1.12);
    - angka ketiga kotak jumlah di `/pengelola/kamar` sama dengan jumlah kartu per status di `/` untuk data yang sama (`room-management` R1.11, K16; pemilik repo, 23 November 2026).
  - Tampilan sesuai `docs/tampilan.md`: kepala putih dengan "Surabaya" dan tautan "Tanya" ke `#tanya-pengelola` (C14), judul "Kamar kost dekat kampus UPN" dan pengantar, kotak simulasi, dan "Semua kamar" dengan keterangan urutan (C13).
  - Menunggu: task 3, 4a, dan 5; `room-management` task 2.
  - _Requirements: R1.1 sampai R1.12, R6.1, R6.2, R7.3, R7.6_

- [x] **7. Alamat dan peta** **[mandiri]**
  - Selesai 24 November 2026. Bukti di `docs/testing/public-catalog.md`, bagian "Task 7". Pemeriksaan kebijakan OSMF menemukan bahwa `referrerPolicy="no-referrer"` di C10 dilarang; pemilik repo mengubah C10 menjadi `strict-origin-when-cross-origin` (`docs/keputusan.md`). Kartu Lokasi dipasang di katalog lewat `catalog-contact.tsx`; halaman detail menyusul di task 9. Server e2e tambahan `BARE_SITE_SERVER` (port 3108, tanpa koordinat dan tanpa nomor WhatsApp) dibuat di sini dan dipakai juga oleh task 8.
  - `web/components/catalog/site-location.tsx` (alamat selalu tampil; tautan Google Maps URLs bila kedua koordinat ada) dan `map-preview.tsx` (tombol "Tampilkan peta", iframe OpenStreetMap setelah diketuk, atribusi ODbL, dan keterangan sumber; C10).
  - Lebih dulu, periksa kebijakan pemakaian `export/embed.html` dan tile OpenStreetMap Foundation **[belum terverifikasi]**, lalu catat sumber dan tanggalnya di `docs/testing/public-catalog.md`. Bila tidak sesuai untuk pemakaian ini, berhenti dan laporkan ke pemilik repo.
  - Bukti: `web/e2e/site-location.spec.ts` di 360 px pada halaman uji yang sudah ada (`/kamar/{code}` minimal) atau halaman yang dibuat task 6: tidak ada request ke host selain `kost-web` sebelum diketuk (CP6); iframe dengan `src` dan koordinat uji setelah diketuk, dengan request ke `openstreetmap.org` dibatalkan `page.route` supaya tidak bergantung pada internet; alamat dan tautan tetap tampil saat OSM diblokir; server dengan koordinat kosong hanya menampilkan alamat.
  - Tampilan sesuai `docs/tampilan.md`: kartu Lokasi; kotak peta awal setinggi 240 px dengan ikon penanda peta, tombol "Tampilkan peta" bergaris, dan keterangan sumber (C10).
  - Menunggu: task 4a.
  - _Requirements: R5.1 sampai R5.6, R5.8, R6.4_

- [x] **8. "Tanya pengelola" dan nomor WhatsApp kosong di katalog**
  - Selesai 24 November 2026. Bukti di `docs/testing/public-catalog.md`, bagian "Task 8". Rincian baru C19 (teks blok dan kartu bagikan). Server tanpa nomor adalah `BARE_SITE_SERVER` dari task 7. Test statis dan test render tautan umum ada di `web/tests/catalog-static.test.ts`.
  - `web/components/catalog/ask-manager-link.tsx` (tautan umum tanpa beacon), ditambah bagian lokasi dan kontak serta QR Code katalog di luar batas Suspense kamar.
  - `web/components/catalog/share-link.tsx` (dibuat di sini, dipakai ulang task 11) untuk `PUBLIC_BASE_URL` + `/` di kartu "Bagikan katalog" (R4.9).
  - Tampilan sesuai `docs/tampilan.md`: blok "Tanya pengelola" (`id="tanya-pengelola"`) berlatar `accent` dengan tombol putih; kartu "Bagikan katalog" dengan QR Code di kiri, teks dan "Salin tautan" di kanan; catatan kaki (C13).
  - Server e2e tambahan di `web/playwright.config.ts` dengan `WHATSAPP_NUMBER` kosong.
  - Bukti: test statis bahwa `ask-manager-link.tsx` tidak memanggil `sendBeacon` atau `fetch`; `web/e2e/catalog.spec.ts` untuk:
    - `href` tautan umum, dan tanpa request ke `/api/whatsapp-clicks` saat diklik;
    - keterangan "Kontak WhatsApp pengelola belum tersedia." di server bernomor kosong;
    - alamat dan tautan tetap tampil saat katalog kosong dan gagal;
    - QR Code katalog berisi `PUBLIC_BASE_URL` + `/`;
    - "Salin tautan" katalog berhasil dengan izin clipboard dan gagal tanpa izin (R4.9);
    - tautan "Tanya" di kepala menuju `#tanya-pengelola`.
  - Menunggu: task 2, 4, 4a, 6, dan 7.
  - _Requirements: R1.7, R3.6, R3.9, R4.5, R4.9, R5.1_

- [x] **9. Halaman detail `/kamar/{code}`**
  - Selesai 24 November 2026. Bukti di `docs/testing/public-catalog.md`, bagian "Task 9". Rincian baru C20 (isi `<h1>`) dan C21 (teks detail). Isi halaman ada di `web/components/catalog/room-detail-view.tsx`; label simulasi dipindah ke `simulated-labels.tsx` dan dipakai kartu dan detail. Kartu bagikan dan bilah WhatsApp tetap untuk task 10 dan 11.
  - `web/app/(public)/kamar/[code]/page.tsx` diperluas: galeri semua foto `large.webp` dalam urutan, fakta lengkap dengan semua fasilitas, status dan keterangannya, ajakan bertanya untuk belum terkonfirmasi, alamat, dan tautan kembali; tampilan gagal saat `SERVICE_UNAVAILABLE`; metadata situs dengan `noindex` saat Firestore tidak terjangkau (C5).
  - Bukti: `web/tests/room-metadata.test.ts` tetap lulus; `web/e2e/room-detail.spec.ts` di 360 px untuk:
    - nilai sama dengan dokumen emulator (CP7); teks AC tepat sekali (`room-management` R11.9);
    - semua foto dalam urutan; foto gagal lewat `page.route`; tanpa foto; harga kosong pada dokumen yang ditulis langsung lewat Admin SDK;
    - ketiga status dengan tanggal atau keterangannya;
    - halaman tidak ditemukan yang sama untuk kode salah, draf, dan tidak aktif;
    - gagal saat Firestore tidak terjangkau, bukan tidak ditemukan, dengan `noindex`;
    - status memuat;
    - galeri: penanda "k / n" di setiap foto dan gambar kecil yang menunjuk `#foto-k` (C11).
  - Tampilan sesuai `docs/tampilan.md`: tautan "Semua kamar" di atas (halaman tidak ditemukan tetap "Kembali ke katalog"); galeri 290 px dengan baris gambar kecil (C11, `room-gallery.tsx`); harga 26 px; `StatusPill` dengan tanggal; kotak Letak dan Pendingin; kartu fasilitas dua kolom; kartu lokasi.
  - Menunggu: task 3, 4a, 5, dan 7; `room-management` task 2 dan 4.
  - _Requirements: R2.1 sampai R2.11, R4.4, R4.7, R5.1, R6.1, R6.2, R7.11_

- [x] **9a. Lanjutan kartu katalog dan kartu "Bagikan katalog"**
  - Selesai 24 November 2026. Bukti di `docs/testing/public-catalog.md`, bagian "Task 9a". Baris panel UJI-S1 di 360 px turun dari 149 ke 121 px.
  - Ditambahkan 24 November 2026 dari keputusan pemilik repo atas task 5 sampai 9, sebagai satu commit sebelum task 10. Kriteria R1.11 dan R6.1 diubah; C17 dan C19 diterima dengan perubahan.
  - `web/components/catalog/room-card.tsx`:
    1. kartu simulasi hanya diberi satu label kecil "Simulasi" di samping kode; penjelasan tetap di kotak pemberitahuan katalog dan di halaman detail (R6.1, R1.12);
    2. tanggal pendek "Diperbarui 23 Nov" dari `formatWibShortDate` baru di `web/lib/room-format.ts`; tanggal lengkap tetap di halaman detail (R1.11, R2.3);
    3. kartu belum terkonfirmasi tidak menulis keterangan status di baris info; label pil sudah menyebutnya (R1.11, C4).
  - `web/components/catalog/catalog-contact.tsx`: kalimat kartu "Bagikan katalog" dibuang; keterangan QR Code tetap (C19).
  - Baris daftar panel: label simulasi menjadi "Simulasi", karena pengukuran di 360 px menunjukkan label "Data simulasi" turun ke baris kedua di baris UJI-S1 (`room-management` R1.3, R1.10, K17).
  - Bukti: unit test `formatWibShortDate` dan kartu; `web/e2e/catalog.spec.ts` dan `web/e2e/rooms-panel.spec.ts`; percobaan negatif; tinggi baris panel keenam kamar uji di 360 px sesudah perubahan; `npm run test:all` dan `npm run test:e2e` lulus.
  - _Requirements: R1.11, R4.9, R6.1; `room-management` R1.3, R1.10_

- [x] **10. Tombol WhatsApp di halaman detail**
  - Selesai 24 November 2026. Bukti di `docs/testing/public-catalog.md`, bagian "Task 10". Bilah ada di `whatsapp-bar.tsx`, dipasang `RoomDetailPage` di `room-detail-view.tsx`. Temuan: di browser biasa tanpa JavaScript, isi halaman yang di-stream, termasuk tombol, tidak tampil walaupun tautannya ada di HTML awal. Pemilik repo menerimanya sebagai batas, dicatat di design "Risks", dengan test bahwa metadata pratinjau tetap ada di HTML awal tanpa JavaScript.
  - `web/components/catalog/whatsapp-button.tsx`: tautan biasa ke `whatsappRoomUrl`, dengan `sendBeacon` berisi `{ room_code }` di `try` tanpa `preventDefault`; keterangan nomor kosong bila URL `null`.
  - Bukti: test statis bahwa `whatsapp-button.tsx` tidak memanggil `preventDefault`; `web/e2e/room-detail.spec.ts` untuk `href` dengan nomor uji dan pesan berisi kode dan tipe (CP5), satu beacon per klik, percakapan (halaman baru) tetap terbuka saat `/api/whatsapp-clicks` dibatalkan (CP4), JavaScript mati dengan tautan tetap ada, keterangan di server bernomor kosong, dan klik dari sesi pengelola yang tidak dihitung (`project-foundation` 15.x tetap lulus).
  - Tampilan sesuai `docs/tampilan.md`: bilah yang menempel di bawah layar (C12) dengan tombol utama 48 sampai 52 px, ikon gelembung pesan (bukan logo WhatsApp resmi), dan keterangan "Pesan bisa diubah sebelum dikirim." (R3.10).
  - Bukti tambahan: keterangan R3.10 tampil di dekat tombol, dan tidak tampil di server bernomor kosong; bilah tidak menutup elemen terakhir halaman di 360 px setelah digulir ke bawah.
  - Menunggu: task 2, 4a, dan 9.
  - Catatan 3 Desember 2026: R3.10 dicabut (keputusan pemilik repo); keterangan dihapus di task 16.
  - _Requirements: R3.1 sampai R3.7, R3.10 (dicabut 3 Desember 2026)_

- [x] **11. Tautan berbagi dan QR Code di halaman detail**
  - Selesai 24 November 2026. Bukti di `docs/testing/public-catalog.md`, bagian "Task 11". Kartu ada di `web/components/catalog/share-room.tsx`; rincian baru C22 (judul, label, dan letak kartu).
  - `web/components/catalog/share-link.tsx` dari task 8 dipakai untuk URL dari `roomPageUrl` (salin dengan `navigator.clipboard`, cadangan teks terpilih), ditambah QR Code URL kamar, di kartu bagikan sesuai `docs/tampilan.md`.
  - Bukti: `web/e2e/room-detail.spec.ts` untuk URL berawalan `PUBLIC_BASE_URL` uji dan tidak menunjuk `/pengelola` (CP3), salin berhasil dengan izin clipboard dan gagal tanpa izin, QR Code tampil, halaman terbuka tanpa sesi, dan satu build dengan `PUBLIC_BASE_URL` lain yang memakai nilai baru (pola test 2.7 yang ada).
  - Menunggu: task 4, 4a, 8, dan 9.
  - _Requirements: R4.1 sampai R4.4, R4.6, R4.7_

- [x] **12. Ketahanan, lebar layar, dan berkas bukti spec 1**
  - Selesai 24 November 2026. Bukti di `docs/testing/public-catalog.md`, bagian "Task 12", termasuk tabel setiap kriteria. Test tiga halaman ada di satu blok `catalog.spec.ts`; test `kost-ml` mati untuk katalog dan detail ada di `ml-down.spec.ts`. Tautan atribusi OpenStreetMap dinaikkan ke 44 px.
  - `web/e2e/catalog.spec.ts` dan `web/e2e/room-detail.spec.ts`:
    - tanpa gulir mendatar di 360 px dan 1280 px untuk katalog, detail, dan halaman tidak ditemukan;
    - `kost-ml` mati (pola `ml-down.spec.ts`) tidak berpengaruh;
    - tidak ada skrip atau isi pihak ketiga selain embed peta setelah diketuk;
    - setiap tautan dan tombol mandiri di katalog, detail, dan halaman tidak ditemukan setinggi minimal 44 px, dan tombol utama 48 sampai 52 px (R7.9; pola `MIN_TOUCH_TARGET_PX`).
  - `docs/testing/project-foundation-bukti.md`: baris 7.9 (katalog dan detail), 14.10 (katalog dan tombol WhatsApp), 15.12 sampai 15.14, 18.8 (bagian layar), dan 18.10 menunjuk test spec ini. `web/tests/evidence-map.test.ts` harus lulus.
  - `docs/testing/public-catalog.md`: tabel setiap kriteria dengan test atau catatannya; R3.8, R4.8, dan R5.7 dicatat sebagai **[nyata]**.
  - Menunggu: task 1 sampai 11, termasuk 4a.
  - _Requirements: R6.3, R6.4, R7.1 sampai R7.5, R7.9; R3.8, R4.8, dan R5.7 (hanya dicatat, **[nyata]**)_

- [x] **13. Test alur utama `project-foundation` 21.8**
  - Selesai 24 November 2026. Bukti di `docs/testing/public-catalog.md`, bagian "Task 13". Test berjalan hanya lewat layar, dengan foto uji yang dibuat saat test berjalan; tidak ada kode aplikasi yang berubah.
  - `web/e2e/main-flow.spec.ts` di 360 px terhadap hasil build dan emulator, dengan sembilan langkah di design: masuk, tambah kamar berlabel uji, unggah foto uji, tandai terverifikasi dan tersedia, kartu di kelompok tersedia, detail dengan nilai sama dan `href` WhatsApp berisi kode dan tipe serta QR Code, ubah ke terisi lalu katalog menampilkan "Terisi", kembalikan ke draf lalu kamar hilang dan detail tidak ditemukan, lalu keluar.
  - `docs/testing/project-foundation-bukti.md`: baris 21.8 menunjuk test ini; catatan uji ketiga spec diperbarui.
  - Bukti: `npm run test:all` dan `npm run test:e2e` lulus, dengan log.
  - Task terakhir dari ketiga spec. Menunggu: task 1 sampai 12, termasuk 4a; semua task `admin-auth` dan `room-management`, termasuk `admin-auth` task 10 dan `room-management` task 16.
  - _Requirements: R8.1, R8.2; `admin-auth` R6.3; `room-management` R10.4_

- [x] **14. Sematan resmi Google Maps dan tautan tempat lewat konfigurasi**
  - Selesai 30 November 2026. Bukti di `docs/testing/public-catalog.md`, bagian "Task 14".
  - Ditambahkan 30 November 2026 atas persetujuan pemilik repo (menggantikan sebagian Jawaban 3).
  - `web/lib/server/config.ts`: tambahkan `KOST_MAPS_URL` dan `KOST_MAPS_EMBED_URL` ke `OPTIONAL_VARIABLES` (dibaca di server saat request, bukan `NEXT_PUBLIC_*`), divalidasi dengan Zod (`https`, host dan path sesuai aturan, tanpa API key), menolak nilai tidak valid saat mulai dengan `ConfigError` tanpa mencetak nilainya.
  - `web/lib/server/site.ts`: tambahkan `mapsUrl` dan `mapsEmbedUrl` ke `SiteInfo` dari `getConfig()`.
  - `web/components/catalog/site-location.tsx` dan `map-preview.tsx`: tombol "Buka di Google Maps" memakai `KOST_MAPS_URL` bila terisi (cadangan pencarian koordinat bila kosong); pratinjau peta baru dimuat setelah pengunjung mengetuk "Tampilkan peta", memakai sematan resmi Google Maps `KOST_MAPS_EMBED_URL` bila terisi (cadangan embed OpenStreetMap bila kosong), dengan `title` jelas, `loading="lazy"`, tinggi 240 px pas di layar 360 px, alamat teks tetap tampil saat peta gagal, tanpa API key.
  - Dokumen konfigurasi: perbarui `CLAUDE.md` bagian 11, `web/.env.example` (nilai kosong), `README.md`, `docs/keputusan.md` (catat Jawaban 3 digantikan sebagian), dan `.kiro/specs/gcp-deployment/design.md`.
  - Bukti: unit test validasi Zod di `web/tests/config.test.ts` (termasuk pesan tanpa nilai dan `.env.example`), `web/tests/site.test.ts`, `web/tests/site-location.test.ts` (semua cabang), dan `web/e2e/site-location.spec.ts` di 360 px untuk cabang terisi (`MAPS_EMBED_SERVER`) dan cabang kosong (`SERVERS[0]` & `BARE_SITE_SERVER`), termasuk 0 request ke Google/OSM sebelum "Tampilkan peta" diketuk; `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` lulus dengan log di `F:\kost-scratch\`.
  - _Requirements: R5.2 sampai R5.8, R6.4, R7.1, R7.9_

- [x] **15. Tautan publik halaman kamar pada pesan template tombol WhatsApp**
  - Selesai 30 November 2026. Bukti di `docs/testing/public-catalog.md`, bagian "Task 15".
  - Ditambahkan 30 November 2026 atas persetujuan pemilik repo (menggantikan sebagian Jawaban 1).
  - `web/lib/whatsapp.ts`: tambahkan `publicRoomUrl(publicBaseUrl, code)`, perbarui `roomMessage` dan `whatsappRoomUrl` agar menambahkan baris baru (`\n` → `%0A`) berisi `<PUBLIC_BASE_URL>/kamar/<encodeURIComponent(kode)>` di baris terakhir; `generalMessage` dan `whatsappGeneralUrl` ("Tanya pengelola") tetap tidak berubah.
  - `web/app/(public)/kamar/[code]/page.tsx`, `web/components/catalog/room-detail-view.tsx`, dan `web/components/catalog/whatsapp-bar.tsx`: teruskan `getConfig().publicBaseUrl` yang dibaca di server saat request (bukan dari header `Host` atau URL permintaan) ke `WhatsappBar` untuk membentuk tautan `wa.me` halaman kamar. `WhatsappButton` (`sendBeacon` dan pengecualian sesi pengelola) tidak berubah.
  - Dokumen aturan & keputusan: perbarui `CLAUDE.md` bagian 7 (atas izin pemilik repo) dan `docs/keputusan.md`.
  - Bukti: unit test di `web/tests/whatsapp.test.ts` dan `web/tests/catalog-static.test.ts` (tautan di baris terakhir dengan `%0A`, berasal dari `PUBLIC_BASE_URL`, kode kamar ter-encode, tidak pernah `/pengelola`, "Tanya pengelola" tetap tanpa tautan); e2e 360 px di `web/e2e/room-detail.spec.ts` (termasuk lintas dua server satu build dengan `PUBLIC_BASE_URL` berbeda), `web/e2e/main-flow.spec.ts`, dan `web/e2e/catalog.spec.ts`; `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` lulus dengan log di `F:\kost-scratch\`; dicatat di `docs/testing/public-catalog.md`.
  - _Requirements: R3.1, R3.2, R3.3, R3.4, R3.5, R3.9_

- [x] **16. Pencabutan keterangan R3.10 dan titik galeri di atas foto**
  - Selesai 3 Desember 2026. Bukti di `docs/testing/public-catalog.md`, bagian "Task 16".
  - Ditambahkan 3 Desember 2026 atas keputusan pemilik repo. Perubahan kecil, tetapi menyentuh requirement.
  - `web/components/catalog/whatsapp-bar.tsx`: hapus `MESSAGE_EDITABLE_NOTE` dan paragraf keterangannya. Tombol, `href`, dan beacon tidak berubah (R3.3). `/pengelola/bagikan` tidak diubah.
  - `web/components/catalog/room-gallery.tsx` (C11, `responsive-public` R3.3):
    - titik penanda di HP pindah ke atas foto, di tengah bawah, dalam pil gelap semi-transparan;
    - area ketuk tiap titik 24×44 px dengan `aria-label`;
    - penanda "k / n" dan titik hanya tampil bila foto lebih dari satu;
    - tanpa baris kosong di bawah foto.
  - Bukti:
    - `web/tests/catalog-static.test.ts`: keterangan tidak ada; render galeri 8 foto dan 1 foto;
    - `web/e2e/room-detail.spec.ts`: keterangan tidak tampil; titik di dalam kotak foto; satu foto tanpa penanda dan titik;
    - `web/e2e/responsive-public.spec.ts`: 360 px dan 1280 px;
    - `docs/testing/project-foundation-bukti.md` diperbarui untuk nama test yang berubah;
    - `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` lulus dengan log di `F:\kost-scratch\`.
  - _Requirements: R2.1, R3.3, R3.10 (dicabut), R7.1, R7.9; C11, C12_

- [x] **17. Ukuran kamar di halaman detail, kartu katalog, dan fakta kamar `kost-ml`**
  - Ditambahkan 4 Desember 2026 atas keputusan pemilik repo (C25).
  - `web/lib/room-size.ts` (baru), `web/lib/server/rooms.ts` (`PublicRoom`, `toPublicRoom`), `web/components/catalog/room-detail-view.tsx`, `web/components/catalog/room-card.tsx`, `web/lib/server/ml-client.ts` (`MlRoom`, `toMlRoom`).
  - Bukti:
    - `web/tests/room-size.test.ts`: koma desimal, satu field kosong, pembulatan;
    - `web/tests/room-card.test.ts`: luas tampil bila terisi, tidak tampil bila kosong;
    - emulator `rooms-public.test.ts` dan `kost-profile.test.ts`: field ada di `PublicRoom`, dokumen lama dibaca `null`;
    - `ml-client.test.ts` dan emulator `chat-route.test.ts`: `length_m` dan `width_m` dikirim;
    - `web/e2e/room-size.spec.ts`: 360 px dan 1280 px, tile ukuran, kamar tanpa ukuran tanpa teks "belum", luas di kartu, tanpa gulir ke samping;
    - `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` lulus dengan log di `F:\kost-scratch\`.
  - _Requirements: R2.12, R2.13, R2.14; C25_
