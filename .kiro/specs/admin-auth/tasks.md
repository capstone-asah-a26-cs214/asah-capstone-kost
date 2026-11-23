# Tasks — admin-auth

> **Status:** ditulis 22 November 2026 dari `requirements.md` dan `design.md` di folder ini, yang disetujui pemilik repo pada tanggal yang sama. Daftar task ini juga disetujui pemilik repo pada 22 November 2026, dan implementasi dimulai. Kotak centang tiap task menunjukkan keadaan terakhir.
>
> **Perubahan 23 November 2026, disetujui pemilik repo pada tanggal yang sama:** task 10 ditambahkan dari arahan tampilan pemilik repo (`docs/tampilan.md`).
>
> **Penanda:** sama dengan `requirements.md` dan `design.md`. "Rn.m" menunjuk kriteria `requirements.md` spec ini; "`project-foundation` n.m" menunjuk kriteria spec 1. **[mandiri]**: task yang tidak bergantung pada task spec lain (bagian "Urutan lintas spec").

## Urutan lintas spec

Spec `admin-auth`, `room-management`, dan `public-catalog` saling bergantung, jadi dikerjakan berurutan (pemilik repo, 22 November 2026):

1. `admin-auth` task 1 sampai 9. Halaman masuk diperlukan untuk e2e panel di kedua spec berikutnya.
2. `room-management` task 1 sampai 15.
3. `public-catalog` task 1 sampai 4, lalu 4a (token tampilan dan huruf).
4. `admin-auth` task 10 (rapikan tampilan).
5. `room-management` task 16 (rapikan tampilan).
6. `public-catalog` task 5 sampai 13. Task 13, test alur utama `project-foundation` 21.8, adalah task terakhir dari ketiga spec.

Langkah 3 sampai 6 ditambahkan 23 November 2026 dari arahan tampilan (`docs/tampilan.md`) dan disetujui pemilik repo pada tanggal yang sama.

Di dalam satu spec, task dikerjakan menurut nomornya. Task bertanda **[mandiri]** tidak memakai hasil task spec lain, jadi boleh dikerjakan lebih awal dari urutan di atas, hanya bila pemilik repo memintanya. Task tanpa tanda itu menyebut task spec lain yang ditunggunya. Baris "Menunggu" menyebut semua task yang harus selesai lebih dulu, di spec yang sama maupun di spec lain. Task 1 sampai 9 spec ini **[mandiri]**, karena spec ini dikerjakan pertama. Task 10 menunggu token dari `public-catalog` task 4a.

## Aturan kerja

- Satu task per giliran: ubah kode, jalankan test, laporkan berkas yang berubah dan hasil test, lalu centang. Task berikutnya menunggu diminta.
- Satu task satu commit. Pesan commit berbahasa Inggris.
- Task baru boleh dicentang setelah `npm run test:all` di `web` lulus. Task yang menambah atau mengubah test Playwright juga menjalankan `npm run test:e2e`.
- Setiap run test menyimpan output lengkapnya ke berkas log di scratchpad. Bila ada kegagalan, nama test yang gagal dilaporkan dari log itu (`CLAUDE.md` bagian 2).
- Nomor di baris `Requirements:` merujuk kriteria di `requirements.md` spec ini.
- Kriteria yang dirujuk sebuah task harus punya test otomatis yang lulus, atau catatan pemeriksaan di `docs/testing/`, sebelum task dicentang (`project-foundation` 21.7).
- Bila sebuah hal **[belum terverifikasi]** ternyata tidak berjalan seperti di design, task berhenti dan dilaporkan. Design diperbarui dulu, baru kode.
- Angka dan nama bertanda **[turunan]** dipakai apa adanya dari `design.md`. A10 diterima pemilik repo, 22 November 2026; bila pemilik repo mengubah sebuah rincian, `design.md` diperbarui dulu.
- Hasil uji dicatat di `docs/testing/admin-auth.md`, yang dibuat di task 1. Bila task mengubah rujukan di `docs/testing/project-foundation-bukti.md`, berkas itu diperbarui di commit yang sama.
- Tidak ada perintah ke proyek Google Cloud sungguhan di spec ini. Kriteria **[nyata]** R3.8 dan R5.4 dibuktikan di spec `gcp-deployment`.

## Tasks

- [x] **1. Pindahkan `firebase` ke `dependencies`** **[mandiri]**
  - Pindahkan `firebase` dari `devDependencies` ke `dependencies` di `web/package.json` dengan rentang versi yang sama (`^13.4.0`), lalu perbarui `web/package-lock.json` lewat `npm install`. Tidak ada paket baru, dan versi terpasang tetap 13.4.0 (A4).
  - Buat `docs/testing/admin-auth.md` untuk catatan uji spec ini.
  - Bukti: `npm ls firebase` sebelum dan sesudah sama; diff lockfile hanya mengubah penanda `dev`; `npm run test:all` lulus.
  - Hasil 22 November 2026: `firebase` 13.4.0 di `dependencies`; lockfile hanya berubah di entri akar dan penanda `dev`/`devOptional`; `test:all` (unit 674, emulator 500) dan `test:e2e` (43) lulus. Catatan di `docs/testing/admin-auth.md`, "Task 1".
  - _Requirements: A4 (design); syarat R1.9 dibuktikan di task 7_

- [x] **2. Skema form dan pesan masuk** **[mandiri]**
  - `web/lib/schemas/sign-in.ts`: `signInSchema` (email dirapikan dan berformat email; kata sandi wajib) dan `passwordResetSchema`.
  - `web/lib/sign-in-messages.ts`: `signInErrorMessage` dan `passwordResetResult` dengan tabel kode di design (A6), tanpa impor Firebase.
  - Bukti: `web/tests/sign-in-schema.test.ts` dan `web/tests/sign-in-messages.test.ts`, termasuk tiga kode email atau kata sandi salah yang memberi pesan identik, `user-not-found` pada lupa kata sandi yang memberi pesan berhasil, dan tidak ada pesan yang memuat isian.
  - Hasil 22 November 2026: 28 test baru lulus; `test:all` (unit 703, emulator 500) dan `test:e2e` (43) lulus. Catatan di `docs/testing/admin-auth.md`, "Task 2".
  - _Requirements: R2.3, R2.4, R2.6, R2.7, R2.8, R2.13, R3.2, R3.3, R3.4_

- [x] **3. Konfigurasi klien halaman masuk** **[mandiri]**
  - `web/lib/server/sign-in-config.ts` (`server-only`): `getSignInClientConfig()` dari `getConfig()` saat request; `authEmulatorUrl` hanya terisi bila `FIREBASE_AUTH_EMULATOR_HOST` terpasang (A1).
  - Bukti: `web/tests/sign-in-config.test.ts`.
  - Hasil 23 November 2026: 6 test baru lulus; `test:all` (unit 709, emulator 500) dan `test:e2e` (43) lulus, setelah satu komentar yang ditolak test 2.6 diperbaiki. Catatan di `docs/testing/admin-auth.md`, "Task 3".
  - _Requirements: R1.3_

- [x] **4. Test statis tanpa pendaftaran** **[mandiri]**
  - `web/tests/no-sign-up.test.ts`: memindai `web/app`, `web/components`, dan `web/lib` untuk daftar fungsi pembuat akun di design (A9), dan menyebut berkasnya bila ada.
  - Percobaan negatif: satu pemanggilan ditambahkan ke sebuah berkas setelah berkas itu disalin ke scratchpad; test harus gagal; berkas dikembalikan dari salinan, lalu SHA-256-nya dicocokkan dengan sebelum diubah.
  - Hasil 23 November 2026: 3 test lulus; percobaan negatif gagal sesuai harapan dan berkas pulih dengan SHA-256 sama; `test:all` (unit 712, emulator 500) dan `test:e2e` (43) lulus. Catatan di `docs/testing/admin-auth.md`, "Task 4".
  - _Requirements: R5.1, R5.2_

- [x] **5. Halaman masuk dan form masuk** **[mandiri]**
  - `web/app/pengelola/masuk/page.tsx`: kerangka dan `<noscript>`, lalu Suspense berisi `getSession`, pengalihan bila sesi sah tanpa `keluar`, `signOutNoticeFor`, `noindex`, dan konfigurasi dari task 3 sebagai props.
  - `web/lib/firebase-client.ts`: inisialisasi malas app `kost-admin-auth` dengan `inMemoryPersistence`, `connectAuthEmulator`, dan `signInAndExchange` dengan `signOut` di `finally` (A5).
  - `web/components/sign-in/`: `login-form.tsx` (satu-satunya pengimpor `firebase-client.ts`), `sign-in-fields.tsx`, dan `password-field.tsx`; kolom dan tombol `disabled` sampai hidrasi (A2); email dipertahankan dan kata sandi dikosongkan setelah gagal (A7).
  - Bukti: `web/e2e/sign-in.spec.ts` di 360 px, dengan akun emulator berdomain uji dan kata sandi acak per run, untuk:
    - masuk berhasil, kata sandi salah dan email tidak terdaftar dengan teks sama, akun tanpa claim;
    - validasi tanpa request ke emulator Auth, Auth tidak terjangkau, akun dinonaktifkan, kirim ganda;
    - penyimpanan browser kosong, kata sandi tidak ada di request dan log `kost-web`, tombol tampilkan kata sandi;
    - JavaScript mati, sudah bersesi, `?keluar=`, sesi tidak bisa diperiksa, `noindex` dan `no-store`, tanpa gulir mendatar.
  - Bukti tambahan: `npm run lint` gagal bila komponen lain mengimpor `firebase-client.ts` (percobaan negatif di salinan scratchpad dengan SHA-256), dan `lint-boundaries.test.ts` tetap lulus.
  - Diperiksa saat task: pengalihan `redirect()` dari `exchangeIdToken` yang dipanggil komponen klien **[belum terverifikasi]**, dan `inMemoryPersistence` terhadap IndexedDB di Chromium **[belum terverifikasi]**.
  - Hasil 23 November 2026: dua temuan dilaporkan dan diputuskan pemilik repo (IndexedDB heartbeat, A11; tampilan tanpa JavaScript, A2 diubah), lalu `sign-in.spec.ts` 16 test lulus; percobaan negatif lint gagal sesuai harapan; `test:all` (unit 712, emulator 500) dan `test:e2e` (59) lulus. Tombol "Lupa kata sandi" (bagian R1.1) di task 6. Catatan di `docs/testing/admin-auth.md`, "Task 5".
  - _Requirements: R1.1, R1.2, R1.4 sampai R1.8, R2.1 sampai R2.14, R6.1, R6.2, R6.4_

- [x] **6. Lupa kata sandi** **[mandiri]**
  - `requestPasswordReset` di `web/lib/firebase-client.ts` dan `web/components/sign-in/password-reset-fields.tsx`, dibuka dari tombol di halaman masuk tanpa route baru (A8).
  - Bukti: `web/e2e/sign-in.spec.ts` untuk pesan sama bagi email terdaftar dan tidak, satu kode `PASSWORD_RESET` di `GET /emulator/v1/projects/demo-kost-umik-susi/oobCodes` hanya untuk email terdaftar, validasi tanpa request, Auth tidak terjangkau, kirim ganda, dan tanpa gulir mendatar.
  - Menunggu: task 5.
  - Hasil 23 November 2026: 6 test e2e baru lulus, termasuk jejak email di log, URL, dan penyimpanan browser; `test:all` (unit 712, emulator 500) dan `test:e2e` (65) lulus. Catatan di `docs/testing/admin-auth.md`, "Task 6".
  - _Requirements: R3.1 sampai R3.7, R6.1, R6.2_

- [x] **7. SDK dan nilai Firebase web hanya di halaman masuk** **[mandiri]**
  - `web/e2e/firebase-bundle.spec.ts` (A10), berjalan di `npm run test:e2e` sesudah build:
    - memindai `.next/static/**/*.js` untuk penanda SDK Firebase Authentication. String penanda dipilih di task ini dan dibuktikan ada di chunk `login-form`; test gagal bila tidak ada satu pun chunk berpenanda;
    - membuka `/`, `/kamar/{code}`, halaman tidak ditemukan, serta `/pengelola` dengan sesi, lalu mencatat semua aset JS dari HTML dan `page.on("response")`; tidak satu pun boleh berpenanda;
    - membuka `/pengelola/masuk`, yang harus memuat minimal satu chunk berpenanda;
    - mencari nilai uji `FIREBASE_WEB_API_KEY` dan `FIREBASE_AUTH_DOMAIN` di HTML dan aset JS halaman yang sama: tidak ada di halaman lain, ada di halaman masuk.
  - Halaman `/pengelola/kamar` ditambahkan ke daftar halaman test ini di task `room-management` yang membuatnya (task 9 di sana).
  - Percobaan negatif: impor `firebase-client.ts` sementara ditambahkan ke sebuah halaman publik di salinan scratchpad; test harus gagal; berkas dikembalikan dan SHA-256-nya dicocokkan.
  - Menunggu: task 5.
  - Hasil 23 November 2026: penanda `securetoken.googleapis.com`; 6 test lulus; percobaan negatif (SDK diimpor komponen katalog) gagal sesuai harapan di `/` dan halaman tidak ditemukan, lalu berkas pulih dengan SHA-256 sama; `test:all` (unit 712, emulator 500) dan `test:e2e` (71) lulus. Catatan di `docs/testing/admin-auth.md`, "Task 7".
  - _Requirements: R1.3, R1.9; separuh `project-foundation` 2.8_

- [x] **8. Keluar dan kepala panel** **[mandiri]**
  - `web/components/panel/sign-out-button.tsx` dengan `useActionState` dan aksi `signOut` yang ada; `web/components/panel/panel-header.tsx` dengan tautan "Kamar" ke `/pengelola/kamar` dan tombol "Keluar"; `web/app/pengelola/(panel)/layout.tsx` merendernya di atas isi, termasuk di halaman gagal sesi (A3).
  - Tautan "Kamar" menuju halaman yang dibuat `room-management` task 9. Sampai saat itu tautannya menjawab halaman tidak ditemukan, dan test di task ini hanya memeriksa `href`-nya.
  - Bukti: `web/e2e/sign-out.spec.ts` di 360 px untuk keluar berhasil, status memuat tanpa panggilan kedua, Kembali dan buka ulang halaman panel yang tiba di halaman masuk tanpa data panel, `?keluar=perangkat-ini`, tombol "Keluar" di halaman gagal sesi (server dengan Auth tidak terjangkau), halaman panel tanpa sesi yang tiba di halaman masuk, dan tanpa gulir mendatar.
  - Keluar gagal (R4.5): diuji dengan test komponen dan aksi tiruan bila bisa tanpa mengubah kode aksi; bila tidak, dicatat "lulus sebagian" di `docs/testing/admin-auth.md`.
  - Menunggu: task 5.
  - Hasil 23 November 2026: `sign-out.spec.ts` 6 test lulus, termasuk keluar gagal (R4.5) lewat e2e tanpa test komponen; teks header diganti "Pengelola Kost Umik Susi" supaya test spec 1 tetap lulus tanpa diubah; `test:all` (unit 712, emulator 500) dan `test:e2e` (77) lulus. Catatan di `docs/testing/admin-auth.md`, "Task 8".
  - _Requirements: R4.1 sampai R4.5, R5.3, R6.1, R6.2_

- [x] **9. Berkas bukti spec 1 dan pemeriksaan akhir** **[mandiri]**
  - `docs/testing/project-foundation-bukti.md`: baris 2.8 (separuh halaman masuk), 8.12, 8.13, 8.18, dan 10.11 menunjuk test spec ini; baris 21.8 tetap menunggu `public-catalog` task 13. `web/tests/evidence-map.test.ts` harus lulus.
  - `docs/testing/admin-auth.md`: tabel setiap kriteria spec ini dengan test atau catatannya, dan status lulus, lulus sebagian, atau belum diuji. R3.8, R5.4, dan bagian R6.3 di `public-catalog` dicatat apa adanya.
  - Pastikan butir template email bahasa Indonesia tetap ada di daftar `gcp-deployment` berkas bukti spec 1.
  - Bukti: `npm run test:all` dan `npm run test:e2e` lulus, dengan log.
  - Menunggu: task 1 sampai 8.
  - Hasil 23 November 2026: berkas bukti spec 1 diperbarui (2.8, 8.12, 8.13, 8.18, 10.11) dan `evidence-map.test.ts` lulus; tabel bukti semua kriteria ditulis (R2.7, R2.9, R3.4, dan R6.3 lulus sebagian; R3.8 dan R5.4 belum diuji, [nyata]); halaman masuk dicoba sungguhan dengan `create-admin` dan `npm run dev` terhadap emulator; `test:all` (unit 712, emulator 500) dan `test:e2e` (77) lulus. Catatan di `docs/testing/admin-auth.md`, "Task 9".
  - _Requirements: R6.1 sampai R6.4; R3.8 dan R5.4 (hanya dicatat, **[nyata]**); semua kriteria spec ini untuk tabel bukti_

- [x] **10. Rapikan tampilan sesuai `docs/tampilan.md`**
  - Ditambahkan 23 November 2026 dari arahan tampilan; disetujui pemilik repo pada tanggal yang sama.
  - Halaman masuk dan form lupa kata sandi (A14):
    - ikon rumah di kotak aksen, judul "Masuk pengelola", dan satu kalimat;
    - kartu putih dengan kolom bergaris `control-line`;
    - tombol mata berupa ikon, dengan `aria-label` "Tampilkan kata sandi" atau "Sembunyikan kata sandi";
    - kotak error `error-bg` dan `error-ink` dengan `role="alert"`;
    - tombol "Masuk" selebar kartu, setinggi 48 sampai 52 px;
    - tombol teks "Lupa kata sandi?";
    - di bawah kartu, keterangan "Halaman ini hanya untuk pengelola Kost Umik Susi." dan tautan "Lihat katalog kamar" ke `/`, di luar Suspense (R1.10).
  - Kepala panel gelap (A13) di `web/components/panel/panel-header.tsx`: label "Pengelola" dan "Kost Umik Susi" dalam satu tautan ke `/pengelola`, tautan "Kamar", dan tombol "Keluar" bergaris.
  - Teks, perilaku form, dan pesan tidak berubah, kecuali label "Lupa kata sandi?".
  - Bukti:
    - `web/e2e/sign-in.spec.ts`, `web/e2e/sign-out.spec.ts`, dan `web/e2e/firebase-bundle.spec.ts` lulus. Bila sebuah nama yang dicari test berubah, test diperbarui di commit yang sama dan perubahannya dilaporkan;
    - tambahan di `web/e2e/sign-in.spec.ts`: `href` "Lihat katalog kamar" ke `/` dan keterangan pengelola, juga di HTML tanpa JavaScript; semua kontrol halaman masuk dan form lupa kata sandi setinggi minimal 44 px (`MIN_TOUCH_TARGET_PX`); tombol "Masuk" setinggi 48 sampai 52 px; tanpa gulir mendatar di 360 px;
    - tambahan di `web/e2e/sign-out.spec.ts`: kontrol kepala panel setinggi minimal 44 px;
    - kontras lewat `web/tests/design-tokens.test.ts` (`public-catalog` task 4a); pasangan baru ditambahkan ke `docs/tampilan.md` bila ada.
  - Menunggu: `public-catalog` task 4a.
  - _Requirements: R1.10, R2.14, R6.1, R6.5, R6.6_
