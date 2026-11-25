# Tasks — room-dashboard

> **Status:** ditulis 24 November 2026 dari `requirements.md` dan `design.md` di folder ini, yang disetujui pemilik repo pada tanggal yang sama (rincian D1 sampai D5 diterima). Daftar task disetujui pemilik repo pada 24 November 2026, dan semua 7 task selesai pada tanggal yang sama. Kotak centang tiap task menunjukkan keadaan terakhir.
>
> **Penanda:** sama dengan `requirements.md` dan `design.md`. "Rn.m" menunjuk kriteria `requirements.md` spec ini; "`project-foundation` n.m", "`room-management` Rn.m", dan sejenisnya menunjuk kriteria spec lain. **[mandiri]**: task yang tidak bergantung pada task spec lain (bagian "Urutan lintas spec"). "CPn" menunjuk "Correctness Properties" di `design.md`; "N1" sampai "N3" menunjuk percobaan negatif D5 di bagian "Ubahan pada test lama".

## Urutan lintas spec

Spec `room-dashboard` dan `popular-rooms` tidak saling memakai hasil. Keduanya hanya memakai mekanisme spec 1 sampai 4 yang sudah selesai. Urutan yang diusulkan:

1. `room-dashboard` task 1 sampai 7.
2. `popular-rooms` task 1 sampai 7.

Alasannya `CLAUDE.md` bagian 3: spec 6 menyusul spec 2 sampai 5. Semua task di spec ini **[mandiri]** terhadap `popular-rooms`, jadi urutan di atas boleh diubah hanya bila pemilik repo memintanya. Di dalam satu spec, task dikerjakan menurut nomornya; baris "Menunggu" menyebut task yang harus selesai lebih dulu.

Berkas yang disentuh kedua spec, sehingga dikerjakan bergantian dan tidak pernah bersamaan: `web/lib/room-format.ts`, `web/tests/room-format.test.ts`, `web/e2e/ml-down.spec.ts`, dan `docs/testing/project-foundation-bukti.md`.

## Aturan kerja

- Satu task per giliran: ubah kode, jalankan test, laporkan berkas yang berubah dan hasil test, lalu centang. Task berikutnya menunggu diminta.
- Satu task satu commit. Pesan commit berbahasa Inggris.
- Task baru boleh dicentang setelah `npm run test:all` dan `npm run test:e2e` di `web` lulus, dengan log tersimpan (pemilik repo, 24 November 2026).
- Setiap run test menyimpan output lengkapnya ke berkas log di scratchpad. Bila ada kegagalan, nama test yang gagal dilaporkan dari log itu (`CLAUDE.md` bagian 2). Working tree tidak diubah selama sebuah run berjalan.
- Percobaan negatif: berkas disalin ke scratchpad sebelum diubah, test dijalankan dan harus gagal di baris yang dimaksud, lalu berkas dikembalikan dari salinan dan SHA-256-nya dicocokkan. Tanpa `git checkout --` dan tanpa `git stash`. Hasilnya dicatat di catatan uji.
- Percobaan negatif e2e: `npm run build` dan `node e2e/prepare-standalone.mjs` dengan berkas yang diubah, lalu hanya berkas spec terkait lewat `firebase emulators:exec --only auth,firestore,storage --project demo-kost-umik-susi`. Hanya emulator berproyek `demo-`.
- Crash 0xC0000409 dicatat di tabel catatan uji `project-foundation` setiap kali muncul, beserta run yang mengalaminya.
- Nomor di baris `Requirements:` merujuk kriteria di `requirements.md` spec ini, kecuali yang diberi nama spec.
- Kriteria yang dirujuk sebuah task harus punya test otomatis yang lulus, atau catatan pemeriksaan di `docs/testing/`, sebelum task dicentang (`project-foundation` 21.7).
- Bila sebuah hal **[belum terverifikasi]** ternyata tidak berjalan seperti di design, task berhenti dan dilaporkan. Design diperbarui dulu, baru kode.
- Teks dan nama bertanda **[turunan]** dipakai apa adanya dari `design.md`.
- Hasil uji dicatat di `docs/testing/room-dashboard.md`, yang dibuat di task 1. Bila task mengubah nama test yang dirujuk `docs/testing/project-foundation-bukti.md`, berkas itu diperbarui di commit yang sama.
- Data test berupa kamar buatan atau simulasi berlabel, tanpa Rp600 ribu.
- Tidak ada perintah ke proyek Google Cloud sungguhan di spec ini.
- Tampilan mengikuti `docs/tampilan.md`, bagian "Dashboard `/pengelola`". Tidak ada pasangan warna baru dan tidak ada paket baru; `web/tests/design-tokens.test.ts` tetap lulus.

## Tasks

- [x] **1. Catatan uji dan aturan kamar simulasi di `room-format`** **[mandiri]**
  - Selesai 24 November 2026. Bukti di `docs/testing/room-dashboard.md`, bagian "Task 1".
  - Buat `docs/testing/room-dashboard.md`.
  - `isSimulatedRoom` pindah dari `web/components/rooms/simulated-badge.tsx` ke `web/lib/room-format.ts` tanpa perubahan perilaku; `simulated-badge.tsx` dan `room-list.tsx` mengimpornya dari sana (D2).
  - Bukti: unit test `isSimulatedRoom` di `web/tests/room-format.test.ts` untuk ketiga nilai `ROOM_SOURCES` di `dataSource` dan `statusSource`; test panel yang sudah ada tetap lulus.
  - _Requirements: R1.9 (persiapan); D2_

- [x] **2. `summarizeDashboard`** **[mandiri]**
  - Selesai 24 November 2026. Bukti di `docs/testing/room-dashboard.md`, bagian "Task 2".
  - `web/lib/server/room-dashboard.ts` (`server-only`): bentuk `DashboardSummary` dan fungsi murni `summarizeDashboard(rooms, computedAt)` di atas `summarizeRooms` dan `summarizeCatalogRooms` (D2).
  - Bukti:
    - `web/tests/room-dashboard.test.ts`: enumerasi lengkap kombinasi status (tiga nilai dan satu di luar daftar) × verifikasi × `isActive` × `dataSource` × `statusSource`, satu kamar per kombinasi, untuk CP1, CP3, CP4, dan CP6; kasus tertulis satu draf tersedia dan satu draf terisi; CP5 (nilai terbesar, null, kamar tidak aktif yang lebih baru diabaikan); `computedAt` sama dengan masukan;
    - `web/tests/emulator/room-dashboard.test.ts`: kamar dibuat lewat repositori, lalu `summarizeDashboard(await listAdminRooms(), now)` dibandingkan dengan `listPublicRooms()` per status (CP2) dan dengan CP1;
    - percobaan negatif: `summarizeDashboard` sementara ikut menghitung draf di kotak jumlah, dan test CP4 harus gagal.
  - _Requirements: R1.2, R1.4, R1.5, R1.6, R1.7, R1.8, R1.9, R2.1, R2.3, R3.1, R3.2_

- [x] **3. `DashboardView`** **[mandiri]**
  - Selesai 24 November 2026. Bukti di `docs/testing/room-dashboard.md`, bagian "Task 3". Percobaan negatif tambahan menemukan celah test baris nol; test diperkuat di task ini.
  - `web/components/dashboard/dashboard-view.tsx` (server, murni, hanya menerima `summary`): susunan dan teks D3, keadaan kosong D4, `RoomCounts` dari `room-list.tsx` apa adanya; konstanta teks diekspor untuk test.
  - Bukti: render statis dengan `renderToStaticMarkup`:
    - tepat tiga `room-count` dengan angka dari `catalog.byStatus`, dan baris draf;
    - kartu total "kamar aktif" dengan keterangannya;
    - baris tidak aktif dan baris simulasi tidak ada bila nol, ada dengan teks persis bila lebih dari nol ("Termasuk 2 kamar simulasi.");
    - kedua waktu di dalam `<time dateTime>`, dan "Belum ada pembaruan status." bila null;
    - keadaan kosong: angka 0, "Belum ada kamar aktif.", dan tautan ke `/pengelola/kamar/baru`; baris tidak aktif tetap tampil bila ada;
    - tautan "Kelola kamar" dan "Lihat katalog"; tanpa tautan bagikan, QR Code, atau ekspor;
    - tanpa emoji (`no-emoji.test.ts`); `design-tokens.test.ts` lulus tanpa pasangan warna baru.
  - _Requirements: R1.1, R1.2, R1.3, R1.4, R1.7, R1.9, R1.10, R2.1, R2.2, R2.3, R3.5, R4.5, R5.2, R6.3_

- [x] **4. Halaman `/pengelola` dan judul lama di test e2e (D5)** **[mandiri]**
  - Selesai 24 November 2026. Bukti di `docs/testing/room-dashboard.md`, bagian "Task 4". `new Date()` terbukti sesuai design. Percobaan negatif N2b ditambahkan untuk pemeriksaan HTML halaman gagal; `sign-out.spec.ts` baris 113 memeriksa halaman yang sama dengan baris 109 dan tidak bisa dibuat gagal sendiri.
  - `web/app/pengelola/(panel)/page.tsx`: `AdminGate` di dalam Suspense tetap; `DashboardLoading` "Memuat ringkasan kamar…"; `DashboardSection` dengan `listAdminRooms`, `summarizeDashboard(rooms, new Date())`, dan `DashboardView`; `SERVICE_UNAVAILABLE` menampilkan `LoadFailed` "Ringkasan kamar belum bisa dimuat" dengan tautan "Muat ulang" ke `/pengelola` (D1).
  - **[belum terverifikasi]** `new Date()` sesudah `connection()` di `AdminGate` dengan Cache Components. Bila build atau render gagal karenanya, berhenti dan laporkan.
  - Di commit yang sama (D5):
    - `PANEL_TITLE` menjadi "Ringkasan kamar" di `e2e/ml-down.spec.ts`, `e2e/panel-page.spec.ts`, `e2e/sign-in.spec.ts`, `e2e/sign-out.spec.ts`, dan `e2e/standalone-restart.spec.ts`;
    - pemeriksaan positif (`toBeVisible`) dengan `exact: true`; pemeriksaan negatif tetap tanpa `exact`;
    - `panel-page.spec.ts` "Memuat panel…" menjadi "Memuat ringkasan kamar…";
    - komentar `components/panel/panel-header.tsx`;
    - nama test tidak berubah; `grep "Panel pengelola"` di `web` (tanpa `node_modules` dan `.next`) kosong.
  - Percobaan negatif N1 sampai N3, masing-masing terpisah, dengan baris gagal di log berupa baris judul:
    - N1: `/pengelola/masuk` sementara merender heading "Ringkasan kamar"; gagal di `panel-page.spec.ts` (tiga test "without a valid session") dan `sign-out.spec.ts` (test Back dan test R5.3);
    - N2: halaman "Sesi belum bisa diperiksa" sementara merender heading itu; gagal di `panel-page.spec.ts` test Firebase Authentication tidak terjangkau, di pemeriksaan halaman dan HTML;
    - N3: kerangka memuat `/pengelola` sementara memuat teks "Ringkasan kamar"; gagal di `panel-page.spec.ts` pemeriksaan HTML cookie palsu dan `standalone-restart.spec.ts` pemeriksaan `route-cache`.
  - Bukti tambahan: test statis bahwa `page.tsx` tetap memakai `AdminGate` (`panel-pages-guard.test.ts`) dan tidak memuat `'use cache'`; semua e2e di atas lulus dengan judul baru.
  - Menunggu: task 2 dan 3.
  - _Requirements: R1.1, R3.2, R4.1, R4.2, R4.3, R5.1, R5.3, R6.4; D1, D5_

- [x] **5. E2E rekonsiliasi dan kesegaran** **[mandiri]**
  - Selesai 24 November 2026. Bukti di `docs/testing/room-dashboard.md`, bagian "Task 5".
  - Berkas baru `web/e2e/dashboard.spec.ts`. Data: kamar terverifikasi di ketiga status, satu draf tersedia, satu draf terisi, satu kamar tidak aktif, satu kamar simulasi, dan satu kamar berstatus di luar daftar (lewat Admin SDK).
  - Bukti:
    - setiap kotak dashboard sama dengan kotak yang sama di `/pengelola/kamar` dan dengan jumlah kartu katalog berstatus itu;
    - total dikurangi draf sama dengan jumlah kartu katalog; draf sama dengan jumlah baris "Belum tampil di katalog"; tidak aktif sama dengan jumlah baris di bagian "Tidak aktif";
    - kamar berstatus di luar daftar dihitung di "Belum terkonfirmasi", tidak di "Tersedia";
    - "Termasuk 1 kamar simulasi." tampil;
    - waktu status sama dengan teks WIB dari waktu yang ditanam; waktu hitung ada;
    - status sebuah kamar diubah lewat halaman ubah kamar, lalu dashboard dimuat ulang dan kotaknya berubah tanpa build ulang;
    - percobaan negatif: satu kotak dashboard sementara diisi dari `summarizeRooms().byStatus`, dan test rekonsiliasi harus gagal.
  - Menunggu: task 4.
  - _Requirements: R1.3, R1.5, R1.6, R1.8, R1.9, R2.1, R2.2, R3.3, R3.4_

- [x] **6. E2E keadaan, akses, dan tampilan** **[mandiri]**
  - Selesai 24 November 2026. Bukti di `docs/testing/room-dashboard.md`, bagian "Task 6".
  - `web/e2e/dashboard.spec.ts` dan `web/e2e/ml-down.spec.ts`.
  - Bukti:
    - HTML awal `request.get("/pengelola")` dengan cookie sesi memuat "Memuat ringkasan kamar…" dan angka total;
    - kosong: angka 0, "Belum ada kamar aktif.", dan tautan "Tambah kamar";
    - Firestore mati (server standalone `FIRESTORE_DOWN_SERVER`, pola `rooms-panel.spec.ts`): pesan gagal dan tautan "Muat ulang", tanpa angka 0 dan tanpa "Belum ada kamar aktif."; kepala panel tetap tampil;
    - tanpa sesi dialihkan ke `/pengelola/masuk`; tanggapan memuat `no-store`; teks halaman tidak memuat email atau uid akun uji;
    - 360 px dan 1280 px tanpa gulir mendatar; setiap tautan dan tombol mandiri minimal 44 px (`expectFitsPhoneWidth`, `expectTouchTargets` dari `e2e/panel-helpers.ts`);
    - `kost-ml` mati: `ml-down.spec.ts` membuka `/pengelola` dan menemukan judul baru dan angka;
    - percobaan negatif: `SERVICE_UNAVAILABLE` sementara merender keadaan kosong, dan test Firestore mati harus gagal.
  - Menunggu: task 4.
  - _Requirements: R4.1, R4.3, R4.4, R5.1, R5.2, R5.3, R6.1, R6.2, R6.5_

- [x] **7. Berkas bukti dan pemeriksaan akhir**
  - Selesai 24 November 2026. Bukti di `docs/testing/room-dashboard.md`, bagian "Task 7", termasuk tabel setiap kriteria dan tangkapan layar. 14.10 spec 1 naik menjadi `lulus`; ringkasan berkas bukti dihitung ulang (sudah tidak cocok sejak `public-catalog` task 12).
  - `docs/testing/project-foundation-bukti.md`: baris 7.9 (bagian dashboard), 7.11, dan 14.10 (bagian dashboard) menunjuk test spec ini, dan `room-dashboard` dihapus dari daftar "Dibawa ke spec lain" bila ketiganya terpenuhi. `web/tests/evidence-map.test.ts` harus lulus.
  - `docs/testing/room-dashboard.md`: tabel setiap kriteria R1.1 sampai R6.5 dengan test atau catatannya, dan semua percobaan negatif dengan hasilnya.
  - Pemeriksaan: `grep "Panel pengelola"` di `web` kosong; tanpa Rp600 ribu, email, atau kunci di berkas yang diubah spec ini; `npm run test:all` dan `npm run test:e2e` lulus dengan log.
  - Menunggu: task 1 sampai 6.
  - _Requirements: semua kriteria spec ini (rekap); `project-foundation` 7.9 (bagian dashboard), 7.11, 14.10 (bagian dashboard)_
