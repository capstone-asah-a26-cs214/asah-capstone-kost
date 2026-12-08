# Tasks — room-management

> **Status:** ditulis 22 November 2026 dari `requirements.md` dan `design.md` di folder ini, yang disetujui pemilik repo pada tanggal yang sama. Daftar task ini juga disetujui pemilik repo pada 22 November 2026, dan implementasi dimulai. Kotak centang tiap task menunjukkan keadaan terakhir.
>
> **Perubahan 23 November 2026, disetujui pemilik repo pada tanggal yang sama:** task 16 ditambahkan dari arahan tampilan pemilik repo (`docs/tampilan.md`).
>
> **Perubahan 24 November 2026, ditetapkan pemilik repo:** task 17 ditambahkan dari tinjauan tangkapan layar, sebelum `public-catalog` task 5.
>
> **Perubahan 8 Desember 2026, keputusan pemilik repo:** task 18 sampai 20 ditambahkan (R12, R13; bagian E).
>
> **Penanda:** sama dengan `requirements.md` dan `design.md`. "Rn.m" menunjuk kriteria `requirements.md` spec ini; "`project-foundation` n.m" menunjuk kriteria spec 1. **[mandiri]**: task yang tidak bergantung pada task spec lain (bagian "Urutan lintas spec"). **PERUBAHAN BENTUK DOKUMEN**: task yang mengubah bentuk dokumen `rooms/{code}`, hanya di emulator dan test.

## Urutan lintas spec

Spec `admin-auth`, `room-management`, dan `public-catalog` saling bergantung, jadi dikerjakan berurutan (pemilik repo, 22 November 2026):

1. `admin-auth` task 1 sampai 9. Halaman masuk diperlukan untuk e2e panel di kedua spec berikutnya.
2. `room-management` task 1 sampai 15.
3. `public-catalog` task 1 sampai 4, lalu 4a (token tampilan dan huruf).
4. `admin-auth` task 10 (rapikan tampilan).
5. `room-management` task 16 (rapikan tampilan).
6. `public-catalog` task 5 sampai 13. Task 13, test alur utama `project-foundation` 21.8, adalah task terakhir dari ketiga spec.

Langkah 3 sampai 6 ditambahkan 23 November 2026 dari arahan tampilan (`docs/tampilan.md`) dan disetujui pemilik repo pada tanggal yang sama.

Di dalam satu spec, task dikerjakan menurut nomornya. Task bertanda **[mandiri]** tidak memakai hasil task spec lain, jadi boleh dikerjakan lebih awal dari urutan di atas, hanya bila pemilik repo memintanya. Task tanpa tanda itu menyebut task spec lain yang ditunggunya. Baris "Menunggu" menyebut semua task yang harus selesai lebih dulu, di spec yang sama maupun di spec lain. Di spec ini, task 1 sampai 8 **[mandiri]** (skema, repository, skrip, dan aksi tanpa layar); task 9 sampai 15 menunggu halaman masuk dan kepala panel `admin-auth`; task 16 menunggu `public-catalog` task 4a dan `admin-auth` task 10.

## Aturan kerja

- Satu task per giliran: ubah kode, jalankan test, laporkan berkas yang berubah dan hasil test, lalu centang. Task berikutnya menunggu diminta.
- Satu task satu commit. Pesan commit berbahasa Inggris.
- Task baru boleh dicentang setelah `npm run test:all` di `web` lulus. Task yang menambah atau mengubah test Playwright juga menjalankan `npm run test:e2e`.
- Setiap run test menyimpan output lengkapnya ke berkas log di scratchpad. Bila ada kegagalan, nama test yang gagal dilaporkan dari log itu (`CLAUDE.md` bagian 2).
- Nomor di baris `Requirements:` merujuk kriteria di `requirements.md` spec ini.
- Kriteria yang dirujuk sebuah task harus punya test otomatis yang lulus, atau catatan pemeriksaan di `docs/testing/`, sebelum task dicentang (`project-foundation` 21.7).
- Bila sebuah hal **[belum terverifikasi]** ternyata tidak berjalan seperti di design, task berhenti dan dilaporkan. Design diperbarui dulu, baru kode.
- Angka dan nama bertanda **[turunan]** dipakai apa adanya dari `design.md`. K11 diterima pemilik repo, 22 November 2026; bila pemilik repo mengubah sebuah rincian, `requirements.md` dan `design.md` diperbarui dulu.
- Perubahan pada spec `project-foundation` (bentuk dokumen, T33) ditulis di `design.md` spec itu lebih dulu, di commit task yang sama, baru kode (`CLAUDE.md` bagian 2).
- Hasil uji dicatat di `docs/testing/room-management.md`, yang dibuat di task 1. Bila task mengubah rujukan di `docs/testing/project-foundation-bukti.md`, berkas itu diperbarui di commit yang sama.
- Tidak ada perintah ke proyek Google Cloud sungguhan di spec ini, termasuk skrip migrasi. Menjalankan `npm run migrate-facilities` ke proyek sungguhan ada di daftar bawaan `gcp-deployment` berkas bukti spec 1 (R11.7).
- Data test berupa kamar buatan atau simulasi berlabel, tanpa Rp600 ribu (R10.5).

## A. Fasilitas baku dan migrasi

- [x] **1. Fasilitas baku: skema dan bentuk publik** **[mandiri]** **PERUBAHAN BENTUK DOKUMEN**
  - Selesai 23 November 2026. Supaya `test:all` lulus di commit ini, data contoh, `seedRoom`, fixture test, dan bentuk publik (`toPublicFacilities` di `rooms.ts`) sudah diubah di task ini; rinciannya di `docs/testing/room-management.md`.
  - Lebih dulu, `.kiro/specs/project-foundation/design.md`: baris `facilities` dan baris baru `otherFacilities` di "`rooms/{code}`", ditandai perubahan bentuk dokumen; baris `facilities` di "Bentuk publik kamar"; butir "Tidak ada migrasi skema" di "Penjaga data" menunjuk skrip task 3 (R11.5).
  - `web/lib/schemas/facilities.ts`: `FACILITY_OPTIONS` dengan isi daftar awal di design **[asumsi]**, tanpa kunci AC; `toPublicFacilities` dengan pembacaan dokumen lama (K9) dan pembuangan teks "AC" (K11).
  - `web/lib/schemas/room.ts`: `facilities` berupa kunci unik dari daftar baku, `otherFacilities` paling banyak 10 butir masing-masing 1 sampai 50 karakter yang menolak "AC" (K8, K11), di `roomCreateSchema`, `roomUpdateSchema`, dan `roomStateSchema`; `ROOM_CONTENT_FIELDS` memuat `otherFacilities`.
  - Buat `docs/testing/room-management.md`.
  - Bukti: `web/tests/facilities.test.ts` dan `web/tests/room-schema.test.ts` untuk kunci di luar daftar, kunci ganda, lainnya kosong, lebih dari 10, teks "AC" ditolak, urutan publik, dokumen lama, dan "AC" tidak pernah ada di hasil `toPublicFacilities` (termasuk "ac" dan " AC "); `web/tests/ml-client.test.ts`: `toMlRoom` mengirim AC hanya sebagai `has_ac`, tidak di `facilities` (R11.9).
  - _Requirements: R11.1, R11.3, R11.4, R11.5, R11.8, R11.9_

- [x] **2. Fasilitas di repository dan data contoh** **[mandiri]** **PERUBAHAN BENTUK DOKUMEN**
  - Selesai 23 November 2026. Data contoh dan `seedRoom` sudah diubah di task 1.
  - `web/lib/server/rooms.ts`: bentuk publik memakai `toPublicFacilities`; bentuk pengelola memuat `facilities` dan `otherFacilities`, dengan pembacaan dokumen lama.
  - `data/simulated/sample-room.json`, `web/scripts/seed-sample-room.ts`, dan `seedRoom` di `web/e2e/helpers.ts` ke bentuk baru, tetap berlabel data simulasi.
  - Bukti: test emulator untuk dokumen lama yang tetap terbaca di bentuk publik dan pengelola tanpa error, `updateRoom` ke dokumen lama yang ditolak `VALIDATION_ERROR` pada fasilitas, dan dokumen baru yang tersimpan sebagai kunci dan lainnya; `web/tests/sample-room.test.ts` dan `web/e2e/sample-room.spec.ts` lulus dengan bentuk baru.
  - Menunggu: task 1.
  - _Requirements: R11.3, R11.4, R11.8_

- [x] **3. Skrip `migrate-facilities`** **[mandiri]**
  - Selesai 23 November 2026, hanya diuji di emulator. Fungsi baca `listRoomFacilityRecords()` ditambahkan (K12).
  - `planFacilityMigration` (murni) dan `web/scripts/migrate-facilities.ts` dengan perintah `npm run migrate-facilities`, mengikuti langkah di design "Rencana migrasi" (K10) dan aturan AC (K11).
  - Bukti:
    - `web/tests/facility-migration.test.ts`: CONTOH-01 menjadi `bed`, `wardrobe`, `desk` dengan lainnya kosong; huruf besar dan kecil; duplikat; teks "AC" dengan `hasAc` benar (dibuang) dan salah (konflik, dilewati); hasil yang sama bila dijalankan dua kali (KP7);
    - test emulator lewat proses anak, seperti test `seed-sample-room`: tujuan dan rencana tercetak tanpa data lain; jawaban selain "ya" tidak menulis; "ya" menulis; dijalankan lagi melewati semua kamar; proyek sungguhan dengan `GOOGLE_APPLICATION_CREDENTIALS` terisi ditolak sebelum menghubungi Firestore.
  - Skrip tidak dijalankan ke proyek sungguhan. Butir `gcp-deployment` di berkas bukti spec 1 sudah ada.
  - Menunggu: task 2.
  - _Requirements: R11.6, R11.7 (hanya dicatat)_

## B. Repository dan aksi

- [x] **4. Teks alternatif bawaan `photoAltText`** **[mandiri]**
  - Selesai 23 November 2026.
  - `photoAltText(code, altText)` di `web/lib/room-format.ts`; dipakai halaman kamar minimal `web/app/(public)/kamar/[code]/page.tsx` dan alt gambar pratinjau di `web/lib/server/room-metadata.ts`.
  - Bukti: unit test fungsi itu; `web/tests/room-metadata.test.ts` dan `web/tests/room-page-static.test.ts` tetap lulus; test statis bahwa teks "Foto kamar" hanya ditulis di `room-format.ts`.
  - _Requirements: R7.10_

- [x] **5. `setRoomStatus` menjadi transaksi dan `reactivateRoom`** **[mandiri]**
  - Selesai 23 November 2026.
  - Lebih dulu, `.kiro/specs/project-foundation/design.md`: catatan "Akan diubah" di baris T33 dan di "Penjaga data" diganti isi yang berlaku (K2).
  - `web/lib/server/rooms.ts`: `setRoomStatus` dalam transaksi dengan aturan sumber status; `reactivateRoom` baru; `KNOWN_EXPORTS` di `web/tests/rooms-repository-guard.test.ts` diperbarui, dengan larangan `FieldValue`, `set`, `delete`, dan `batch` tetap.
  - Bukti: test emulator untuk kamar bersumber `manager`, `interview`, dan `simulated` (KP1, KP2), status sama yang memperbarui waktunya, kode tidak ada; aktifkan kembali kamar tidak aktif, sudah aktif tanpa perubahan apa pun, dua kali berturut-turut (KP3), verifikasi dipertahankan, kode tidak ada tanpa dokumen baru.
  - _Requirements: R4.2, R4.3, R4.7, R4.8, R6.4 sampai R6.7_

- [x] **6. Operasi foto di repository dan Storage** **[mandiri]**
  - Selesai 23 November 2026.
  - `removeRoomPhoto`, `reorderRoomPhotos`, dan `setRoomPhotoAltText` di `web/lib/server/rooms.ts` (K3); `deleteRoomPhotoFiles` di `web/lib/server/photo-store.ts`.
  - Bukti: test emulator untuk hapus entri, ID tidak tercantum tanpa perubahan, urutan baru, urutan basi `VALIDATION_ERROR`, urutan sama tanpa penulisan (KP4), alt dirapikan, kosong menjadi `null`, lebih dari 150 karakter ditolak, ID tidak tercantum `NOT_FOUND`; ketiga objek terhapus dari emulator Storage, dan objek yang sudah tidak ada dianggap berhasil.
  - _Requirements: R8.1, R8.3, R8.4, R8.7_

- [x] **7. Aksi kamar** **[mandiri]**
  - Selesai 23 November 2026.
  - Skema aksi di `web/lib/schemas/room.ts`; `createRoomAction` (kedua sumber hanya `manager`, K1), `updateRoomAction` (tanpa sumber), `setRoomStatusAction`, `deactivateRoomAction`, dan `reactivateRoomAction` di `web/app/pengelola/(panel)/actions.ts`, semuanya `adminAction(schema, handler, revalidateAfterRoomChange)`.
  - Bukti: unit test skema (sumber selain `manager` ditolak; `updateRoomAction` menolak field sumber); `web/tests/panel-actions-guard.test.ts` dan test penjaga emulator 9.10 dan 9.12 lulus tanpa diubah dan mencakup aksi baru; test emulator bahwa setiap aksi memanggil revalidasi dan tidak mengalihkan.
  - Menunggu: task 5.
  - _Requirements: R2.12, R3.7, R4.4, R4.8, R6.2, R6.3, R6.8, R9.2, R9.3, R9.4_

- [x] **8. Aksi foto** **[mandiri]**
  - Selesai 23 November 2026.
  - `deletePhotoAction` (entri lebih dulu, lalu objek, K4), `reorderPhotosAction`, dan `setPhotoAltTextAction` dengan skema di `web/lib/schemas/photo.ts`.
  - Bukti: test emulator untuk Storage yang dibuat gagal setelah entri terhapus (aksi tetap berhasil, log tanpa kode kamar dan ID foto, `/foto/...` menjawab 404, KP5), Firestore tidak terjangkau (`SERVICE_UNAVAILABLE`), revalidasi; test penjaga 9.10 dan 9.12 mencakup ketiga aksi.
  - Menunggu: task 6.
  - _Requirements: R8.1, R8.2, R8.3, R8.8, R8.9, R9.2_

## C. Layar panel

- [x] **9. Halaman daftar `/pengelola/kamar`**
  - Selesai 23 November 2026. Ditambah `status-badge.tsx` dan `load-failed.tsx`; tautan kepala panel diberi tinggi 44 px.
  - `web/app/pengelola/(panel)/kamar/page.tsx` dengan `AdminGate` di dalam Suspense; `web/components/rooms/room-list.tsx` dan `simulated-badge.tsx`.
  - Tambahkan `/pengelola/kamar` ke daftar halaman `web/e2e/firebase-bundle.spec.ts` (`admin-auth` task 7).
  - Bukti: `web/e2e/rooms-panel.spec.ts` di 360 px untuk daftar kosong dengan tautan tambah, berisi (urutan kode, semua kolom, label "Data simulasi", belum terkonfirmasi tanpa gaya tersedia), gagal lewat server standalone dengan Firestore tidak terjangkau (tanpa keterangan kosong), status memuat, tautan dari kepala panel, dan tanpa gulir mendatar; `web/tests/panel-pages-guard.test.ts` lulus tanpa diubah.
  - Menunggu: task 2; `admin-auth` task 5, 7, dan 8.
  - _Requirements: R1.1 sampai R1.10, R9.1, R10.1, R10.2_

- [x] **10. Halaman tambah kamar**
  - Selesai 23 November 2026. `requestId` dari `newRequestId()` (`crypto.getRandomValues`), dan `callAction` di `web/lib/action-client.ts` untuk jawaban yang tidak sampai (K13).
  - `web/app/pengelola/(panel)/kamar/baru/page.tsx`; `web/components/rooms/room-form.tsx` (mode tambah, `requestId` UUID versi 4 di state), `facility-fields.tsx` (kotak baku, pilihan AC terikat `hasAc` yang mulai belum dipilih, lainnya; K11), dan `source-note.tsx`.
  - Bukti: `web/e2e/rooms-panel.spec.ts` untuk kolom tanpa nilai bawaan dan tanpa kolom sumber, pesan per kolom sebelum kirim, pesan server per kolom dengan isian dipertahankan, kode duplikat, dua kamar bertipe sama, berhasil lalu berpindah ke halaman ubah, dimuat ulang tetap ada, 503 lewat `page.route` lalu simpan ulang dengan `requestId` sama, kirim ganda, teks "AC" di lainnya ditolak, dan tanpa gulir mendatar.
  - Menunggu: task 7 dan 9.
  - _Requirements: R2.1 sampai R2.12, R9.4, R11.1, R11.2, R11.3_

- [x] **11. Halaman ubah kamar**
  - Selesai 23 November 2026. `RoomEditForm` di `room-form.tsx`; `changedFields` mengirim kedua field fasilitas bersama (K14); dokumen fasilitas lama dijelaskan di form (K15).
  - `web/app/pengelola/(panel)/kamar/[code]/page.tsx` dan `not-found.tsx`; `changedFields` di `web/lib/room-form.ts`; `room-form.tsx` mode ubah dengan kode sebagai teks, sumber sebagai teks, dan label "Data simulasi" di atas form.
  - Bukti: unit test `changedFields`; `web/e2e/rooms-panel.spec.ts` untuk kode tidak ada, hanya kolom berubah yang terkirim, tanpa perubahan, gagal per kode error dengan isian dipertahankan, katalog dan halaman kamar menampilkan data baru setelah dimuat ulang, kamar simulasi, dokumen fasilitas lama yang ditolak dengan pesan jelas, dan tanpa gulir mendatar.
  - Menunggu: task 10.
  - _Requirements: R3.1 sampai R3.7, R5.7, R11.8_

- [x] **12. Status, verifikasi, dan keaktifan**
  - Selesai 23 November 2026. Pesan berhasil dan gagal lewat `components/rooms/notice.tsx`.
  - `web/components/rooms/status-control.tsx`, `verification-control.tsx`, dan `activity-control.tsx` dengan dialog konfirmasi.
  - Bukti: `web/e2e/rooms-panel.spec.ts` untuk tiga status dan waktunya, status sama, gagal dengan status tersimpan tetap tampil, sumber status menjadi pengelola, kamar simulasi yang sumbernya tetap, verifikasi tanpa harga, terverifikasi tampil dan draf hilang dari katalog, nonaktifkan dengan konfirmasi, aktifkan kembali dengan status belum terkonfirmasi dan verifikasi dipertahankan, dan tanpa gulir mendatar.
  - Menunggu: task 11.
  - _Requirements: R4.1 sampai R4.8, R5.1 sampai R5.6, R6.1 sampai R6.6_

- [x] **13. Unggah foto dari browser**
  - Selesai 23 November 2026. Foto uji dibuat saat test (`web/tests/fixtures/exif-photo.ts`, tidak di-commit) dan diperiksa dengan pembaca EXIF mentah tanpa `sharp` (`web/tests/fixtures/exif-reader.ts`), atas permintaan pemilik repo. Uji **[nyata]** foto kamera HP di Cloud Run dicatat di daftar `gcp-deployment` berkas bukti spec 1.
  - `web/lib/photo-resize.ts` (`createImageBitmap` dengan orientasi EXIF, sisi terpanjang paling besar 1600 px, JPEG 0,85; K5); unggah di `web/components/rooms/photo-manager.tsx` dengan `accept` tiga format tanpa `capture` (K6), semua jawaban route, 503 dengan tombol muat ulang, pesan putus (K7), batas 8, pengingat foto, dan placeholder dari `photoAltText`.
  - Bukti: `web/e2e/rooms-photos.spec.ts` untuk foto uji dari `web/tests/fixtures` yang terkirim sebagai JPEG paling besar 1600 px, berkas tidak terbaca tanpa kiriman, 413 dan 415 dari server, 503 tiruan dengan tombol muat ulang, jaringan putus, batas 8 dengan form nonaktif, foto baru tampil tanpa memuat ulang halaman, alt kosong tersimpan `null`, dan tanpa gulir mendatar.
  - Tidak diuji di sini: konversi HEIC di iPhone **[belum terverifikasi]**, dan `imageOrientation` di browser HP lama **[belum terverifikasi]**. Keduanya dicatat apa adanya di `docs/testing/room-management.md`.
  - Menunggu: task 11.
  - _Requirements: R7.1 sampai R7.9, R9.5_

- [x] **14. Hapus, urutkan, dan teks alternatif foto**
  - Selesai 23 November 2026. Daftar foto di `web/components/rooms/photo-list.tsx`, dipakai `photo-manager.tsx`. Sampul di daftar katalog `/` diuji di `public-catalog`, karena halaman itu masih tempat sementara; di sini diuji sampul halaman kamar, `og:image`, dan `/foto/...`.
  - Daftar foto di `photo-manager.tsx`: tombol naik dan turun, hapus dengan konfirmasi, ubah teks alternatif, dan keterangan bahwa foto pertama dipakai untuk pratinjau.
  - Bukti: `web/e2e/rooms-photos.spec.ts` untuk naik dan turun di 360 px, sampul katalog dan `og:image` berubah setelah urutan berubah dan setelah foto pertama dihapus, foto terhapus menjawab 404 di `/foto/...`, alt tersimpan, urutan basi dengan ajakan muat ulang, dan foto tetap tampil saat aksi gagal.
  - Menunggu: task 8 dan 13.
  - _Requirements: R8.1 sampai R8.9_

- [x] **15. Berkas bukti spec 1 dan pemeriksaan akhir**
  - Selesai 23 November 2026. Baris 6.24, 11.18, 11.19, dan 11.20 memakai status `dikerjakan spec lain (…; dibuktikan di spec itu, task …)` seperti baris `admin-auth`, karena penjaga bukti mewajibkan status itu untuk kriteria **[layar]**. Tabel bukti per kriteria ada di `docs/testing/room-management.md`, bagian "Task 15".
  - `docs/testing/project-foundation-bukti.md`: baris 6.24, 11.18, 11.19, dan 11.20 menunjuk test spec ini; baris 21.8 tetap menunggu `public-catalog` task 13. `web/tests/evidence-map.test.ts` harus lulus.
  - `docs/testing/room-management.md`: tabel setiap kriteria dengan test atau catatannya. R11.7 dicatat sebagai **[nyata]** di `gcp-deployment`.
  - Bukti tambahan: `web/e2e/rooms-panel.spec.ts` dengan `kost-ml` mati (pola `ml-down.spec.ts`) tetap bisa menambah dan mengubah kamar.
  - Bukti: `npm run test:all` dan `npm run test:e2e` lulus, dengan log.
  - Menunggu: task 1 sampai 14.
  - _Requirements: R10.1 sampai R10.5; semua kriteria spec ini untuk tabel bukti_

## D. Tampilan

- [x] **16. Rapikan tampilan sesuai `docs/tampilan.md`**
  - Ditambahkan 23 November 2026 dari arahan tampilan; disetujui pemilik repo pada tanggal yang sama.
  - `/pengelola/kamar` (`web/components/rooms/room-list.tsx` dan halamannya):
    - judul "Kamar" dengan tautan "Tambah kamar" di kanan;
    - tiga kotak jumlah "Tersedia", "Belum terkonfirmasi", dan "Terisi" dari `summarizeCatalogRooms` atas hasil `listAdminRooms` yang sama, hanya untuk kamar yang tampil di katalog, dengan keterangan "Kamar yang tampil di katalog." dan jumlah draf di bawahnya (K16, R1.11). Perubahan K16 ditetapkan pemilik repo, 23 November 2026;
    - kamar aktif sebagai baris kartu (K17): gambar kecil 56 px, kode, tipe dan harga, `StatusPill`, "Terverifikasi" atau "Draf", "Data simulasi", dan panah;
    - baris draf bergaris putus-putus dengan "Belum tampil di katalog" (R1.12);
    - bagian "Tidak aktif" berlatar `inactive-bg` sesudah kamar aktif, hanya bila ada (K18, R1.1).
  - `status-badge.tsx` diganti `StatusPill` dari `public-catalog` task 4a.
  - Form tambah dan ubah, kontrol status, verifikasi, keaktifan, dan pengelola foto memakai gaya form halaman masuk (K19). Label, teks, dan perilaku tidak berubah.
  - Bukti:
    - unit test `summarizeCatalogRooms`: hanya kamar aktif dan terverifikasi dihitung per status, draf aktif dihitung terpisah, kamar tidak aktif tidak dihitung, dan status di luar daftar dihitung belum terkonfirmasi;
    - test emulator: `summarizeCatalogRooms(await listAdminRooms())` sama dengan jumlah kamar per status dari `listPublicRooms()` pada data campuran (draf, tidak aktif, ketiga status);
    - `web/e2e/rooms-panel.spec.ts` dan `web/e2e/rooms-photos.spec.ts` lulus. Bila sebuah nama yang dicari test berubah, test diperbarui di commit yang sama dan perubahannya dilaporkan;
    - tambahan di `web/e2e/rooms-panel.spec.ts`: angka kotak sama dengan jumlah kamar aktif dan terverifikasi per status di dokumen emulator; teks jumlah draf, termasuk "Tidak ada draf." tanpa draf; draf dengan "Belum tampil di katalog"; kamar aktif urut kode lalu bagian "Tidak aktif" urut kode; tanpa bagian "Tidak aktif" bila tidak ada; "Terverifikasi" dan "Draf" tanpa ikon centang; kontrol setinggi minimal 44 px (`MIN_TOUCH_TARGET_PX`); tanpa gulir mendatar di 360 px;
    - kontras lewat `web/tests/design-tokens.test.ts`, dengan pasangan `inactive-bg` di `docs/tampilan.md`.
  - Menunggu: `public-catalog` task 4a dan `admin-auth` task 10.
  - _Requirements: R1.1, R1.2, R1.4, R1.11, R1.12, R10.1, R10.6, R10.7_

- [x] **17. Penyesuaian tampilan setelah tinjauan**
  - Selesai 24 November 2026. Tinggi baris di 360 px, percobaan negatif, dan hasil uji di `docs/testing/room-management.md`, bagian "Task 17". Baris dengan pil "Belum terkonfirmasi", baris simulasi, dan baris tidak aktif masih memakai dua baris label di 360 px.
  - Ditambahkan 24 November 2026 dari tinjauan tangkapan layar pemilik repo, sebelum `public-catalog` task 5. Kriteria R1.2, R1.3, dan R1.11 diubah, dan R3.8 serta R7.11 ditambahkan; K16 dan K17 diubah, dan K20 ditambahkan.
  - `/pengelola/kamar` (`web/components/rooms/room-list.tsx` dan halamannya):
    1. tanpa label "Aktif" atau "Tidak aktif" di baris; bagiannya sudah menjelaskan (R1.2);
    2. waktu di baris pendek, "Diperbarui 23 Nov, 21.30" (WIB), dari `formatWibShortDateTime` baru di `web/lib/room-format.ts`; waktu lengkap tetap di halaman ubah (R1.2);
    3. kamar simulasi di baris hanya diberi label kecil "Data simulasi" bergaya sama dengan "Terverifikasi", tanpa kotak penjelasan; kotak itu tetap di halaman ubah (R1.3, K17);
    4. di bawah judul hanya kalimat di atas kotak dan baris draf; kalimat "{n} kamar, termasuk draf…" dibuang (R1.11);
    5. kotak jumlah berlatar warna status, dengan token baru `occupied-soft-bg` dan `occupied-soft-ink` di `web/app/globals.css` dan pasangan warnanya di `docs/tampilan.md` (K16);
    6. baris lebih ringkas: kode dan tipe, harga, label, lalu waktu; tinggi baris di 360 px sebelum dan sesudah dicatat di `docs/testing/room-management.md` (K17).
  - Halaman ubah kamar:
    7. bagian Status paling atas, sebelum Data kamar (`web/app/pengelola/(panel)/kamar/[code]/page.tsx`, R3.8);
    8. tombol "Pilih foto" dengan nama berkas terpilih dalam bahasa Indonesia; input berkasnya tetap bisa dicapai keyboard dan pembaca layar (`web/components/rooms/photo-manager.tsx`, R7.11, K20).
  - Lanjutan, commit tersendiri (pemilik repo, 24 November 2026), sesudah kelima rincian [turunan] task 17 diterima:
    9. baris daftar tanpa label "Terverifikasi"; hanya kamar draf yang diberi label "Draf". Status verifikasi lengkap tetap di halaman ubah (R1.2, K17). Bukti: `web/e2e/rooms-panel.spec.ts` (baris terverifikasi tanpa label verifikasi, draf tetap "Draf" tanpa ikon centang), percobaan negatif, tinggi baris keenam kamar uji di 360 px sebelum dan sesudah, dan `npm run test:all` serta `npm run test:e2e` lulus.
    10. label simulasi di baris menjadi "Simulasi" (R1.3, R1.10, K17), dikerjakan dan dibuktikan di `public-catalog` task 9a (pemilik repo, 24 November 2026).
  - Bukti:
    - unit test `formatWibShortDateTime`, termasuk pergantian hari di WIB dan nilai kosong atau tidak sah;
    - `web/tests/design-tokens.test.ts`: token baru sama dengan tabel, dan pasangan `occupied-soft-ink` di atas `occupied-soft-bg` wajib ada dan memenuhi 4,5:1;
    - `web/e2e/rooms-panel.spec.ts`: tanpa label keaktifan di baris, waktu pendek, label "Data simulasi" tanpa kotak di baris, tanpa kalimat "termasuk draf", warna latar dan teks kotak jumlah, dan urutan bagian halaman ubah;
    - `web/e2e/rooms-photos.spec.ts`: teks nama berkas sebelum memilih, sesudah memilih, dan sesudah unggahan berhasil; input berkas tercapai dengan keyboard dan labelnya bergaris fokus; tombolnya setinggi minimal 44 px;
    - percobaan negatif untuk butir 1, 2 (waktu), 5, 7, dan 8;
    - `npm run test:all` dan `npm run test:e2e` lulus, dengan log.
  - Menunggu: task 16.
  - _Requirements: R1.2, R1.3, R1.4, R1.11, R3.8, R7.11, R10.1, R10.6, R10.7_

## E. Hanya 20 kamar katalog (8 Desember 2026)

- [x] **18. Panel dan dashboard bawaan hanya kamar katalog**
  - `room-list.tsx`: kamar katalog di daftar; draf aktif dan "Tidak aktif" di balik `<details>` "Tampilkan kamar nonaktif (N)" (K21); "Belum ada kamar di katalog." bila katalog kosong tetapi N > 0.
  - `room-dashboard.ts` dan `dashboard-view.tsx`: total = kamar katalog, `hiddenRooms` di balik tombol yang sama, pengingat tanggal hanya kamar katalog.
  - `room-completeness.ts`: `isDraft` dan label "draf" di kartu.
  - `indicators-csv.ts`: lewati event kamar tanpa dokumen dan tambah baris keterangan (K22); `docs/api-contract.md` 0.23 dan `data/data-dictionary.md` lebih dulu.
  - Dokumen: `docs/tampilan.md`, `docs/panduan-pengelola.md`, `docs/keputusan.md` (keputusan 6).
  - Bukti: unit (dashboard, view, kelengkapan, CSV, indikator dan ringkasan dengan kode tanpa dokumen, markup daftar), e2e `hidden-rooms.spec.ts` di 360 px dan 1280 px, `rooms-panel.spec.ts` dan `dashboard.spec.ts` diperbarui; `npm run test:all` dan `npm run test:e2e` lulus dengan log.
  - _Requirements: R1.1, R12.1 sampai R12.12_

- [x] **19. Skrip `delete-non-catalog-rooms` dan uji emulator**
  - `rooms.ts`: `listRoomDocumentsForBackup` dan `deleteNonCatalogRoom` (K23); penjaga repository diperbarui.
  - `storage.ts`: `listObjects` dan `downloadObject` (K24).
  - `scripts/non-catalog-room-cleanup.ts` (murni) dan `scripts/delete-non-catalog-rooms.ts` (CLI), cadangan K25, urutan K26, data terkait K27; skrip npm baru.
  - Bukti: unit modul murni dan pindai sumber; emulator `delete-non-catalog-rooms.test.ts` (R13.12); percobaan negatif cek sasaran publik; `npm run test:all` dan `npm run test:e2e` lulus dengan log.
  - _Requirements: R13.1 sampai R13.13_

- [ ] **20. Jalankan ke produksi dan catat**
  - Sesudah task 18 dan 19 di-deploy (`kost-web`), `--dry-run` ke produksi dengan cadangan ke `F:\kost-scratch\backup-rooms-2026-12-08\`; cadangan diperiksa terpisah; berhenti menunggu "lanjut".
  - Setelah "lanjut": `--write`, `--dry-run` ulang (0 sasaran), katalog publik tetap 20 kamar.
  - Catat di `docs/keputusan.md` (kode, tanggal, lokasi cadangan), `docs/testing/room-management.md`, `docs/testing/gcp-deployment.md`.
  - _Requirements: R13.14_
