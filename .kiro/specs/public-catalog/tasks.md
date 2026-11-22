# Tasks — public-catalog

> **Status:** ditulis 22 November 2026 dari `requirements.md` dan `design.md` di folder ini, yang disetujui pemilik repo pada tanggal yang sama. Daftar task ini juga disetujui pemilik repo pada 22 November 2026, dan implementasi dimulai. Kotak centang tiap task menunjukkan keadaan terakhir.
>
> **Penanda:** sama dengan `requirements.md` dan `design.md`. "Rn.m" menunjuk kriteria `requirements.md` spec ini; "`project-foundation` n.m", "`admin-auth` Rn.m", dan "`room-management` Rn.m" menunjuk kriteria spec lain. **[mandiri]**: task yang tidak bergantung pada task spec lain (bagian "Urutan lintas spec").

## Urutan lintas spec

Spec `admin-auth`, `room-management`, dan `public-catalog` saling bergantung, jadi dikerjakan berurutan (pemilik repo, 22 November 2026):

1. `admin-auth` task 1 sampai 9. Halaman masuk diperlukan untuk e2e panel di kedua spec berikutnya.
2. `room-management` task 1 sampai 15.
3. `public-catalog` task 1 sampai 13. Task 13, test alur utama `project-foundation` 21.8, adalah task terakhir dari ketiga spec.

Di dalam satu spec, task dikerjakan menurut nomornya. Task bertanda **[mandiri]** tidak memakai hasil task spec lain, jadi boleh dikerjakan lebih awal dari urutan di atas, hanya bila pemilik repo memintanya. Task tanpa tanda itu menyebut task spec lain yang ditunggunya. Baris "Menunggu" menyebut semua task yang harus selesai lebih dulu, di spec yang sama maupun di spec lain. Di spec ini, task 1 sampai 4 dan 7 **[mandiri]**; task lain memakai bentuk fasilitas baru dan `photoAltText` dari `room-management`, dan task 13 memakai ketiga spec.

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

## Tasks

- [ ] **1. Pasang `qrcode-generator` 2.0.4** **[mandiri]**
  - `npm install --save-exact qrcode-generator@2.0.4` di `web`, sehingga paket tercatat di `dependencies` dengan versi persis. Paket ini disetujui pemilik repo, 22 November 2026; tidak ada paket lain yang dipasang.
  - Sebelum memasang, periksa ulang di indeks npm bahwa 2.0.4 masih versi yang dimaksud, berlisensi MIT, dan tanpa dependensi. Bila berbeda, berhenti dan laporkan.
  - Buat `docs/testing/public-catalog.md`.
  - Bukti: `npm ls qrcode-generator` menunjukkan 2.0.4 tanpa dependensi turunan; lisensi di `package-lock.json`; `npm run test:all` lulus; `npm run build` lulus.
  - _Requirements: R4.3, R4.5 (persiapan)_

- [ ] **2. Tautan WhatsApp** **[mandiri]**
  - `web/lib/whatsapp.ts` (murni): template pesan kamar dan pesan umum **[asumsi]** dengan nama kost sebagai argumen, `whatsappDigits` (C6), `whatsappRoomUrl`, dan `whatsappGeneralUrl`, dengan `null` bila nomor tanpa angka (C7).
  - Bukti: `web/tests/whatsapp.test.ts` untuk kedua pesan dengan nama kost dari `KOST_NAME`, `encodeURIComponent`, nomor dengan spasi, tanda hubung, atau `+`, nomor tanpa angka, `null`, dan pesan kamar yang hanya memuat nama kost, kode, dan tipe (CP5).
  - _Requirements: R3.1, R3.2, R3.3, R3.6, R3.9_

- [ ] **3. Urutan katalog, tanggal WIB, dan teks status** **[mandiri]**
  - `sortCatalogRooms` di `web/lib/catalog.ts` (murni); `formatWibDate` dan teks label serta keterangan ketiga status di `web/lib/room-format.ts`, yang selalu berupa teks (C4).
  - Bukti: `web/tests/catalog.test.ts` untuk tiga kelompok, kode di dalam kelompok, dan status di luar daftar (CP2); `web/tests/room-format.test.ts` untuk batas hari WIB (16.59 dan 17.00 UTC), `statusUpdatedAt` kosong, dan setiap status punya label dan keterangan teks yang tidak kosong dan saling berbeda.
  - _Requirements: R1.4, R1.5, R1.11, R2.3, R2.4_

- [ ] **4. QR Code di server** **[mandiri]**
  - `web/lib/server/qr-code.ts` (`server-only`): `qrCodeSvg(url)` dengan koreksi kesalahan M dan zona tepi 4 modul (C8), dibuat setiap request (C9); `web/components/catalog/qr-code.tsx` merender data URI SVG 192 × 192 px dengan alt dan keterangannya, atau tidak merender apa pun bila hasilnya `null`.
  - Bukti: `web/tests/qr-code.test.ts`: SVG dari sebuah URL sama dengan keluaran pustaka untuk string itu, URL berbeda menghasilkan SVG berbeda, dan kegagalan pustaka memberi `null`. Pemindaian sungguhan tetap **[nyata]** R4.8.
  - Menunggu: task 1.
  - _Requirements: R4.3, R4.5_

- [ ] **5. Kartu kamar, status, dan foto pengganti**
  - `web/components/catalog/room-status.tsx` (label dan keterangan teks selalu tampil; warna hanya tambahan; C4), `photo-with-fallback.tsx`, dan `room-card.tsx` (foto `thumb.webp` dengan ukuran tersimpan, `loading="lazy"` kecuali tiga kartu pertama, C2; fasilitas paling banyak empat lalu "dan {n} lainnya", C3; AC hanya dari `hasAc`; label simulasi; tanpa tombol WhatsApp).
  - Alt foto dari `photoAltText`.
  - Bukti: test statis bahwa `room-card.tsx` tidak memuat tautan `wa.me`; e2e kartu di task 6.
  - Menunggu: `room-management` task 2 dan 4.
  - _Requirements: R1.2, R1.3, R1.5, R2.5, R2.6, R2.7, R3.7, R7.4_

- [ ] **6. Halaman katalog `/`**
  - `web/app/(public)/page.tsx` menggantikan placeholder: judul, Suspense dengan `CatalogRooms` (berisi, kosong, gagal `SERVICE_UNAVAILABLE` dengan tautan muat ulang), dan tempat bagian spec lain sebagai komentar (C1).
  - Bukti: `web/e2e/catalog.spec.ts` di 360 px untuk:
    - urutan kelompok dan kode; semua fakta di kartu; label simulasi; draf dan tidak aktif tidak tampil;
    - belum terkonfirmasi tanpa label, gaya, atau tanggal tersedia (CP1); status tetap terbaca sebagai teks dengan `forcedColors: "active"` (C4);
    - teks AC tepat sekali per kartu, termasuk dokumen lama yang menulis "AC" di fasilitas (`room-management` R11.9);
    - kosong dengan keterangan; gagal lewat server standalone dengan Firestore tidak terjangkau, tanpa keterangan kosong;
    - status memuat; isi kamar ada di HTML awal lewat `request.get`;
    - tidak ada field di luar bentuk publik.
  - Menunggu: task 3 dan 5; `room-management` task 2.
  - _Requirements: R1.1 sampai R1.11, R6.1, R6.2, R7.3, R7.6_

- [ ] **7. Alamat dan peta** **[mandiri]**
  - `web/components/catalog/site-location.tsx` (alamat selalu tampil; tautan Google Maps URLs bila kedua koordinat ada) dan `map-preview.tsx` (tombol "Tampilkan peta", iframe OpenStreetMap setelah diketuk, atribusi ODbL, dan keterangan sumber; C10).
  - Lebih dulu, periksa kebijakan pemakaian `export/embed.html` dan tile OpenStreetMap Foundation **[belum terverifikasi]**, lalu catat sumber dan tanggalnya di `docs/testing/public-catalog.md`. Bila tidak sesuai untuk pemakaian ini, berhenti dan laporkan ke pemilik repo.
  - Bukti: `web/e2e/site-location.spec.ts` di 360 px pada halaman uji yang sudah ada (`/kamar/{code}` minimal) atau halaman yang dibuat task 6: tidak ada request ke host selain `kost-web` sebelum diketuk (CP6); iframe dengan `src` dan koordinat uji setelah diketuk, dengan request ke `openstreetmap.org` dibatalkan `page.route` supaya tidak bergantung pada internet; alamat dan tautan tetap tampil saat OSM diblokir; server dengan koordinat kosong hanya menampilkan alamat.
  - _Requirements: R5.1 sampai R5.6, R5.8, R6.4_

- [ ] **8. "Tanya pengelola" dan nomor WhatsApp kosong di katalog**
  - `web/components/catalog/ask-manager-link.tsx` (tautan umum tanpa beacon), ditambah bagian lokasi dan kontak serta QR Code katalog di luar batas Suspense kamar.
  - Server e2e tambahan di `web/playwright.config.ts` dengan `WHATSAPP_NUMBER` kosong.
  - Bukti: test statis bahwa `ask-manager-link.tsx` tidak memanggil `sendBeacon` atau `fetch`; `web/e2e/catalog.spec.ts` untuk `href` tautan umum, tanpa request ke `/api/whatsapp-clicks` saat diklik, keterangan "Kontak WhatsApp pengelola belum tersedia." di server bernomor kosong, alamat dan tautan tetap tampil saat katalog kosong dan gagal, dan QR Code katalog berisi `PUBLIC_BASE_URL` + `/`.
  - Menunggu: task 2, 4, 6, dan 7.
  - _Requirements: R1.7, R3.6, R3.9, R4.5, R5.1_

- [ ] **9. Halaman detail `/kamar/{code}`**
  - `web/app/(public)/kamar/[code]/page.tsx` diperluas: galeri semua foto `large.webp` dalam urutan, fakta lengkap dengan semua fasilitas, status dan keterangannya, ajakan bertanya untuk belum terkonfirmasi, alamat, dan tautan kembali; tampilan gagal saat `SERVICE_UNAVAILABLE`; metadata situs dengan `noindex` saat Firestore tidak terjangkau (C5).
  - Bukti: `web/tests/room-metadata.test.ts` tetap lulus; `web/e2e/room-detail.spec.ts` di 360 px untuk:
    - nilai sama dengan dokumen emulator (CP7); teks AC tepat sekali (`room-management` R11.9);
    - semua foto dalam urutan; foto gagal lewat `page.route`; tanpa foto; harga kosong pada dokumen yang ditulis langsung lewat Admin SDK;
    - ketiga status dengan tanggal atau keterangannya;
    - halaman tidak ditemukan yang sama untuk kode salah, draf, dan tidak aktif;
    - gagal saat Firestore tidak terjangkau, bukan tidak ditemukan, dengan `noindex`;
    - status memuat.
  - Menunggu: task 3, 5, dan 7; `room-management` task 2 dan 4.
  - _Requirements: R2.1 sampai R2.11, R4.4, R4.7, R5.1, R6.1, R6.2_

- [ ] **10. Tombol WhatsApp di halaman detail**
  - `web/components/catalog/whatsapp-button.tsx`: tautan biasa ke `whatsappRoomUrl`, dengan `sendBeacon` berisi `{ room_code }` di `try` tanpa `preventDefault`; keterangan nomor kosong bila URL `null`.
  - Bukti: test statis bahwa `whatsapp-button.tsx` tidak memanggil `preventDefault`; `web/e2e/room-detail.spec.ts` untuk `href` dengan nomor uji dan pesan berisi kode dan tipe (CP5), satu beacon per klik, percakapan (halaman baru) tetap terbuka saat `/api/whatsapp-clicks` dibatalkan (CP4), JavaScript mati dengan tautan tetap ada, keterangan di server bernomor kosong, dan klik dari sesi pengelola yang tidak dihitung (`project-foundation` 15.x tetap lulus).
  - Menunggu: task 2 dan 9.
  - _Requirements: R3.1 sampai R3.7_

- [ ] **11. Tautan berbagi dan QR Code di halaman detail**
  - `web/components/catalog/share-link.tsx` (URL dari `roomPageUrl`, salin dengan `navigator.clipboard`, cadangan teks terpilih) dan QR Code URL kamar.
  - Bukti: `web/e2e/room-detail.spec.ts` untuk URL berawalan `PUBLIC_BASE_URL` uji dan tidak menunjuk `/pengelola` (CP3), salin berhasil dengan izin clipboard dan gagal tanpa izin, QR Code tampil, halaman terbuka tanpa sesi, dan satu build dengan `PUBLIC_BASE_URL` lain yang memakai nilai baru (pola test 2.7 yang ada).
  - Menunggu: task 4 dan 9.
  - _Requirements: R4.1 sampai R4.4, R4.6, R4.7_

- [ ] **12. Ketahanan, lebar layar, dan berkas bukti spec 1**
  - `web/e2e/catalog.spec.ts` dan `web/e2e/room-detail.spec.ts`: tanpa gulir mendatar di 360 px dan 1280 px untuk katalog, detail, dan halaman tidak ditemukan; `kost-ml` mati (pola `ml-down.spec.ts`) tidak berpengaruh; tidak ada skrip atau isi pihak ketiga selain embed peta setelah diketuk.
  - `docs/testing/project-foundation-bukti.md`: baris 7.9 (katalog dan detail), 14.10 (katalog dan tombol WhatsApp), 15.12 sampai 15.14, 18.8 (bagian layar), dan 18.10 menunjuk test spec ini. `web/tests/evidence-map.test.ts` harus lulus.
  - `docs/testing/public-catalog.md`: tabel setiap kriteria dengan test atau catatannya; R3.8, R4.8, dan R5.7 dicatat sebagai **[nyata]**.
  - Menunggu: task 1 sampai 11.
  - _Requirements: R6.3, R6.4, R7.1 sampai R7.5; R3.8, R4.8, dan R5.7 (hanya dicatat, **[nyata]**)_

- [ ] **13. Test alur utama `project-foundation` 21.8**
  - `web/e2e/main-flow.spec.ts` di 360 px terhadap hasil build dan emulator, dengan sembilan langkah di design: masuk, tambah kamar berlabel uji, unggah foto uji, tandai terverifikasi dan tersedia, kartu di kelompok tersedia, detail dengan nilai sama dan `href` WhatsApp berisi kode dan tipe serta QR Code, ubah ke terisi lalu katalog menampilkan "Terisi", kembalikan ke draf lalu kamar hilang dan detail tidak ditemukan, lalu keluar.
  - `docs/testing/project-foundation-bukti.md`: baris 21.8 menunjuk test ini; catatan uji ketiga spec diperbarui.
  - Bukti: `npm run test:all` dan `npm run test:e2e` lulus, dengan log.
  - Task terakhir dari ketiga spec. Menunggu: task 1 sampai 12; semua task `admin-auth` dan `room-management`.
  - _Requirements: R8.1, R8.2; `admin-auth` R6.3; `room-management` R10.4_
