# Catatan uji — room-dashboard

Berkas ini memuat hasil pemeriksaan yang dijalankan sungguhan saat task spec
`room-dashboard` dikerjakan. Setiap catatan menyebut tanggal, perintah, hasil
yang diharapkan, dan hasil aktual dari log run. Kriteria "Rn.m" merujuk
`.kiro/specs/room-dashboard/requirements.md`; "Dn", "CPn", dan "N1" sampai
"N3" merujuk `design.md` spec yang sama.

Lingkungan untuk semua catatan di bawah, kecuali disebut lain: PC pengembang,
Windows 11, Node.js 24.16.0, npm 11.13.0. Hanya Firebase Emulator Suite
dengan proyek `demo-kost-umik-susi`; tidak ada proyek Google Cloud sungguhan
yang disentuh. Output lengkap setiap run disimpan ke berkas log bernomor di
scratchpad sesi (`CLAUDE.md` bagian 2); jumlah di bawah disalin dari log itu,
dan nomornya sama dengan kolom "Log" di tabel crash
`docs/testing/project-foundation.md`. Data test berupa kamar buatan atau
simulasi berlabel, tanpa Rp600 ribu.

## Task 1 — Catatan uji dan aturan kamar simulasi di `room-format` (24 November 2026)

`isSimulatedRoom` pindah dari `web/components/rooms/simulated-badge.tsx` ke
`web/lib/room-format.ts` tanpa perubahan isi; `room-list.tsx` mengimpornya
dari sana, dan `simulated-badge.tsx` tidak lagi mengekspornya (D2).

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 1-1 | `npx vitest run tests/room-format.test.ts`, `npx tsc --noEmit`, `npx eslint` berkas yang diubah (log 282) | Lulus | 23 test lulus, termasuk test baru `isSimulatedRoom` untuk 3 × 3 pasangan `ROOM_SOURCES`; `tsc` dan lint tanpa temuan. | Lulus |
| 1-2 | `npm run test:all` (log 283) | Lulus | Unit: 61 berkas, 1053 test. Emulator: 37 berkas, 636 test. | Lulus |
| 1-3 | `npm run test:e2e` (log 284) | Lulus | Build lulus; 186 test lulus. | Lulus |

Crash 0xC0000409 tidak muncul di ketiga log.

## Task 2 — `summarizeDashboard` (24 November 2026)

Berkas baru `web/lib/server/room-dashboard.ts` (`server-only`), dengan
`DashboardSummary` dan `summarizeDashboard(rooms, computedAt)` di atas
`summarizeRooms` dan `summarizeCatalogRooms` (D2). Test unit
`web/tests/room-dashboard.test.ts` menyusun 144 kamar, satu per kombinasi
status (tiga nilai dan "tersedia" di luar daftar) × verifikasi × aktif ×
`dataSource` × `statusSource`. Test emulator
`web/tests/emulator/room-dashboard.test.ts` menulis kamar lewat repositori.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 2-1 | `npx vitest run tests/room-dashboard.test.ts tests/structure.test.ts tests/lint-boundaries.test.ts`, `tsc`, lint (log 286) | Lulus | 65 test lulus (13 di antaranya test baru: CP1, CP3, CP4, CP6, kasus tertulis, CP5, `computedAt`); modul baru bertanda `server-only`; `tsc` dan lint tanpa temuan. | Lulus |
| 2-2 | `tests/emulator/room-dashboard.test.ts` lewat `firebase emulators:exec` (log 287) | Lulus | 2 test lulus: setiap kotak sama dengan jumlah kamar `listPublicRooms()` per status (CP2), total = kotak + draf (CP1), dan angka mengikuti perubahan status, verifikasi, dan penonaktifan. | Lulus |
| 2-3 | Percobaan negatif: `catalog` sementara diisi `summarizeRooms(rooms).byStatus`, yang ikut menghitung draf (log 288) | Test CP4 gagal | 4 test gagal: CP1, CP3, CP4, dan "keeps an available draft and an occupied draft out of the boxes". Berkas dikembalikan dari salinan scratchpad; SHA-256 `c7f95e26…` sama dengan salinan. | Lulus |
| 2-4 | `npm run test:all` (log 289) | Lulus | Unit: 62 berkas, 1066 test. Emulator: 38 berkas, 638 test. | Lulus |
| 2-5 | `npm run test:e2e` (log 290) | Lulus | Build lulus; 186 test lulus. | Lulus |

Crash 0xC0000409 tidak muncul di log 286 sampai 290.

## Task 3 — `DashboardView` (24 November 2026)

Berkas baru `web/components/dashboard/dashboard-view.tsx`, komponen server
murni yang hanya menerima `summary`, dengan susunan dan teks D3 dan keadaan
kosong D4. `RoomCounts` dari `room-list.tsx` dipakai apa adanya. Tidak ada
pasangan warna baru: teks `ink`, `ink-2`, `ink-3` di `surface` dan `page`,
tombol `surface` di `accent`, dan tautan bergaris `control-line`. Test
statis baru `web/tests/dashboard-view.test.ts`.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 3-1 | `npx vitest run tests/dashboard-view.test.ts tests/no-emoji.test.ts tests/design-tokens.test.ts tests/lint-boundaries.test.ts tests/structure.test.ts`, `tsc`, lint (log 292) | Lulus | 173 test lulus; `tsc` dan lint tanpa temuan. | Lulus |
| 3-2 | Percobaan negatif pertama: baris simulasi sementara tampil juga saat nol (log 293) | Test baris nol gagal | **Tidak gagal**: pembungkus kedua baris ikut tersembunyi bila keduanya nol, jadi test hanya memeriksa keadaan keduanya nol. Berkas dikembalikan; SHA-256 `97a9b9a1…` sama. | Celah ditemukan |
| 3-3 | Test ditambah: satu baris nol saat baris lain tampil (log 294) | Lulus | 10 test lulus. | Lulus |
| 3-4 | Percobaan negatif diulang dengan test baru (log 295) | Test baru gagal | 1 test gagal: "leaves out only the line that is zero when the other one is shown". Berkas dikembalikan; SHA-256 `97a9b9a1…` sama. | Lulus |
| 3-5 | `npm run test:all` (log 296) | Lulus | Unit: 63 berkas, 1077 test. Emulator: 38 berkas, 638 test. | Lulus |
| 3-6 | `npm run test:e2e` (log 297) | Lulus | Build lulus; 186 test lulus. | Lulus |

Yang diperiksa test statis: judul h1; total dengan "kamar aktif" dan
keterangannya; tepat tiga `room-count` dengan label dan angka dari
`catalog.byStatus`, dan baris draf; baris tidak aktif dan "Termasuk 2 kamar
simulasi."; kedua waktu di dalam `<time dateTime>` dengan
`formatWibDateTime`, dan "Belum ada pembaruan status." bila null; hanya dua
tautan, `/pengelola/kamar` dan `/`, tanpa gambar, QR Code, "Bagikan",
"Salin tautan", atau unduh (R4.5); keadaan kosong dengan angka 0, "Belum ada
kamar aktif.", dan tautan "Tambah kamar" ke `/pengelola/kamar/baru`, dengan
baris tidak aktif tetap tampil. Crash 0xC0000409 tidak muncul di log 292
sampai 297.

## Task 4 — Halaman `/pengelola` dan judul lama di test e2e (24 November 2026)

`web/app/pengelola/(panel)/page.tsx` menggantikan halaman minimal task 32:
`AdminGate` tetap di dalam Suspense; teks memuat "Memuat ringkasan kamar…"
dengan `role="status"`; `DashboardSection` memanggil `listAdminRooms()`
sekali, lalu `summarizeDashboard(rooms, new Date())` dan `DashboardView`;
`SERVICE_UNAVAILABLE` menampilkan `LoadFailed` "Ringkasan kamar belum bisa
dimuat" dengan tautan "Muat ulang" ke `/pengelola` (D1). Test statis di
`web/tests/dashboard-view.test.ts` memastikan halaman membaca
`listAdminRooms()` dan `summarizeDashboard` tepat sekali, tanpa
`getRoomSummary`, `listPublicRooms`, atau cache (R3.1, R3.2).

**[belum terverifikasi] `new Date()` di halaman: terbukti sesuai design.**
`npm run build` lulus dengan `/pengelola` sebagai Partial Prerender (◐),
tanpa galat waktu saat prerender, dan dashboard tampil di test e2e dengan
sesi (log 300). `AdminGate` sudah menjalankan `await connection()` sebelum
`DashboardSection` dirender.

D5, di commit yang sama:

- Penggantian mekanis satu baris per tempat, lewat `sed`, dengan `git diff`
  diperiksa sebelum commit (`CLAUDE.md` bagian 2):
  - `const PANEL_TITLE = "Panel pengelola";` menjadi `"Ringkasan kamar"` di
    `e2e/ml-down.spec.ts`, `panel-page.spec.ts`, `sign-in.spec.ts`,
    `sign-out.spec.ts`, dan `standalone-restart.spec.ts`;
  - setiap `getByRole("heading", { name: PANEL_TITLE })).toBeVisible()`
    diberi `exact: true` (10 tempat), karena judul gagal D1 memuat
    "Ringkasan kamar";
  - `toContain("Memuat panel…")` menjadi `toContain("Memuat ringkasan
    kamar…")` di `panel-page.spec.ts`.
- Pemeriksaan negatif (`toHaveCount(0)`, `not.toContain`) tetap tanpa
  `exact`. Komentar `panel-header.tsx`, `ml-down.spec.ts`, dan
  `panel-page.spec.ts` diperbarui dengan Edit. Nama test tidak berubah.
- `grep "Panel pengelola\|Memuat panel"` di `app`, `components`, `e2e`,
  `lib`, dan `tests` kosong.

Percobaan negatif. Setiap berkas disalin ke scratchpad, diubah satu baris,
dibangun ulang dan diuji dengan `run-e2e-file.ps1 -Build`, lalu dikembalikan
dari salinan dengan SHA-256 sama. Nomor baris di bawah nomor sesudah
komentar baru di `panel-page.spec.ts` (bergeser 5 dari nomor di design).

| No | Perubahan sementara | Berkas yang diuji | Yang gagal (baris di log) | SHA-256 sesudah kembali | Status |
| --- | --- | --- | --- | --- | --- |
| N1 (log 301) | `app/pengelola/masuk/page.tsx` merender `<h2>Ringkasan kamar</h2>` | `panel-page`, `sign-out` | 5 test, semuanya di baris judul: `panel-page` 29, 40, 59; `sign-out` 109 dan 162 | `a03ad3ba…` sama | Lulus |
| N2 (log 302) | `SessionUnavailable` di `admin-gate.tsx` merender `<h2>Ringkasan kamar</h2>` | `panel-page`, `sign-out` | `panel-page` 98 (halaman) | `58a98ec5…` sama | Lulus |
| N2b (log 303) | `SessionUnavailable` merender `<p>Ringkasan kamar</p>`, bukan heading | `panel-page` | `panel-page` 125 (HTML) | `58a98ec5…` sama | Lulus |
| N3 (log 304) | Teks memuat `/pengelola` menjadi "Memuat Ringkasan kamar…" | `panel-page`, `standalone-restart` | `panel-page` 47 (HTML cookie palsu); `standalone-restart` 239, dengan `panelHeading` di tiga berkas `route-cache` `/pengelola`. Ikut gagal, sesuai harapan: `panel-page` 77 (teks memuat) dan 125 (kerangka ikut di HTML halaman gagal) | `2228b411…` sama | Lulus |

N2b ditambahkan karena di N2 test berhenti di baris 98, sehingga pemeriksaan
HTML baris 125 belum terbukti. `sign-out.spec.ts` baris 113 memeriksa
halaman yang sama dengan baris 109 (halaman masuk sesudah `goto
/pengelola`), dan di N1 test berhenti di baris 109. Baris 113 tidak bisa
dibuat gagal sendiri tanpa mengubah test, karena kedua baris memeriksa
halaman yang sama; dicatat apa adanya.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 4-1 | `npx vitest run tests/dashboard-view.test.ts tests/panel-pages-guard.test.ts`, `tsc`, lint (log 299) | Lulus | 18 test lulus; `tsc` dan lint tanpa temuan. | Lulus |
| 4-2 | Build dan lima berkas e2e berjudul baru (log 300) | Lulus | Build lulus; 39 test lulus. | Lulus |
| 4-3 | `npm run test:all` (log 305) | Lulus | Unit: 63 berkas, 1079 test. Emulator: 38 berkas, 638 test. | Lulus |
| 4-4 | `npm run test:e2e` (log 306) | Lulus | Build lulus; 186 test lulus. | Lulus |

Crash 0xC0000409 tidak muncul di log 298 sampai 306.

## Task 5 — E2E rekonsiliasi dan kesegaran (24 November 2026)

Berkas baru `web/e2e/dashboard.spec.ts`, dengan delapan kamar buatan
`E2E-R-…`: tersedia, tersedia bertanda simulasi (data dan status),
belum terkonfirmasi, status "tersedia" di luar daftar (ditulis langsung
dengan `updateRoomDocument`, melewati skema), terisi, draf tersedia, draf
terisi, dan kamar tidak aktif tersedia dengan waktu status paling baru.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 5-1 | Build dan `e2e/dashboard.spec.ts` (log 308) | Lulus | 3 test lulus. | Lulus |
| 5-2 | Percobaan negatif: kotak "Tersedia" sementara diisi `summarizeRooms(rooms).byStatus.available`, yang ikut menghitung draf (log 309) | Test rekonsiliasi gagal | 2 test gagal: rekonsiliasi di baris 80 (angka "Tersedia" 3, harapan 2) dan kesegaran di baris 132. Berkas dikembalikan; SHA-256 `c7f95e26…` sama. | Lulus |
| 5-3 | `npm run test:all` (log 310) | Lulus | Unit: 63 berkas, 1079 test. Emulator: 38 berkas, 638 test. | Lulus |
| 5-4 | `npm run test:e2e` (log 311) | Lulus | Build lulus; 189 test lulus. | Lulus |

Yang dibuktikan, dengan data yang sama di tiga halaman:

- dashboard: total 7, draf 2, kotak Tersedia 2, Belum terkonfirmasi 2,
  Terisi 1; "1 kamar tidak aktif, tidak dihitung." dan "Termasuk 1 kamar
  simulasi."; hanya satu teks "Tersedia" di halaman, sehingga tidak ada
  angka kedua yang ikut menghitung draf (R1.6);
- `/pengelola/kamar`: kotak yang sama, dua baris "Belum tampil di katalog",
  dan satu baris di bagian "Tidak aktif" (R3.4);
- katalog: jumlah kartu = total − draf, jumlah kartu per status sama dengan
  kotaknya, dan kamar berstatus di luar daftar tampil sebagai belum
  terkonfirmasi (R1.8);
- waktu status = teks `formatWibDateTime` dari waktu draf yang ditanam,
  karena waktu kamar tidak aktif yang lebih baru diabaikan; waktu hitung di
  antara awal dan akhir permintaan (R2.1, R2.2);
- setelah status E2E-R-A1 disimpan "Terisi" lewat halaman ubah kamar,
  dashboard menampilkan Tersedia 1 dan Terisi 2, dengan waktu status baru,
  tanpa build ulang (R3.3).

Crash 0xC0000409 tidak muncul di log 307 sampai 311.

## Task 6 — E2E keadaan, akses, dan tampilan (24 November 2026)

`web/e2e/dashboard.spec.ts` mendapat tujuh test di blok "the dashboard's
states, access, and screen (room-dashboard task 6)". `web/e2e/ml-down.spec.ts`
kini juga memeriksa angka dashboard, bukan hanya judulnya, saat `kost-ml`
hidup dan mati.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 6-1 | Build, `e2e/dashboard.spec.ts` dan `e2e/ml-down.spec.ts` (log 313) | Lulus | 12 test lulus. | Lulus |
| 6-2 | Percobaan negatif: `SERVICE_UNAVAILABLE` sementara merender keadaan kosong, tanpa tampilan gagal (log 314) | Test Firestore mati gagal | Gagal di baris 220 (judul gagal tidak ada). | Lulus |
| 6-3 | Percobaan negatif b: tampilan gagal dan keadaan kosong sama-sama dirender (log 315) | Pemeriksaan "tanpa angka" gagal | Gagal di baris 222: judul "Ringkasan kamar" dengan angka 0 ikut tampil. Sesudah kedua percobaan, berkas dikembalikan; SHA-256 `2228b411…` sama. | Lulus |
| 6-4 | `npm run test:all` (log 316) | Lulus | Unit: 63 berkas, 1079 test. Emulator: 38 berkas, 638 test. | Lulus |
| 6-5 | `npm run test:e2e` (log 317) | Lulus | Build lulus; 196 test lulus. | Lulus |

Yang dibuktikan:

- HTML awal dengan cookie sesi: status 200, `Cache-Control` memuat
  `no-store`, "Memuat ringkasan kamar…" dengan `role="status"`, lalu angka
  total 7 sesudahnya, tanpa email atau uid akun uji (R4.3, R5.1, R4.4);
- tanpa kamar aktif (hanya satu kamar tidak aktif): total dan ketiga kotak
  0, "Belum ada kamar aktif.", baris tidak aktif tetap ada, "Belum ada
  pembaruan status.", dan "Tambah kamar" membuka `/pengelola/kamar/baru`
  (R5.2, R2.3);
- Firestore tidak terjangkau (server standalone `FIRESTORE_DOWN_SERVER`):
  `role="alert"` dengan "Ringkasan kamar belum bisa dimuat" dan "Muat
  ulang" ke `/pengelola`; tanpa judul dashboard, angka, kotak, atau "Belum
  ada kamar aktif."; tombol "Keluar" di kepala panel tetap tampil (R5.3);
- tanpa sesi: dialihkan ke `/pengelola/masuk` tanpa angka (R4.1);
- halaman yang sudah dirender tidak memuat email atau uid (R4.4);
- 360 px dan 1280 px tanpa gulir mendatar; semua tautan dan tombol di kepala
  dan isi minimal 44 px, termasuk "Kelola kamar" dan "Lihat katalog" (R6.1,
  R6.2);
- `kost-ml` hidup lalu mati: dashboard tampil dengan total "1kamar aktif"
  dan kotak "Belum terkonfirmasi" 1, tanpa panggilan ke `kost-ml` (R6.5).

Crash 0xC0000409 tidak muncul di log 312 sampai 317.

## Task 7 — Berkas bukti dan pemeriksaan akhir (24 November 2026)

`docs/testing/project-foundation-bukti.md`:

- 7.9 tetap `dikerjakan spec lain (…)`, karena kriteria [layar] memang
  berstatus begitu (`web/tests/evidence-map.test.ts`); bagian dashboard kini
  menunjuk test Firestore mati di `web/e2e/dashboard.spec.ts`.
- 7.11, juga [layar], menunjuk test statis kotak dan draf dan test
  rekonsiliasi.
- 14.10 naik dari `lulus sebagian` menjadi `lulus`: test `ml-down` kini juga
  memeriksa angka dashboard.
- Baris `room-dashboard` dihapus dari daftar "Dibawa ke spec lain".
- Tabel "Ringkasan" ternyata sudah tidak cocok sebelum task ini: tertulis
  235 lulus dan 13 lulus sebagian, padahal tabel berisi 236 dan 12, karena
  baris 18.8 berubah di `public-catalog` task 12 (commit `59bd4d8`) tanpa
  ringkasannya. Ringkasan kini dihitung ulang dari tabel: 237 lulus, 11
  lulus sebagian, 12 belum diuji, 19 dikerjakan spec lain, jumlah 279.

### Bukti per kriteria `room-dashboard`

| Kriteria | Status | Bukti |
| --- | --- | --- |
| R1.1 | lulus | `web/tests/dashboard-view.test.ts` (judul h1); `web/e2e/panel-page.spec.ts`, `sign-in.spec.ts`, `sign-out.spec.ts`, `standalone-restart.spec.ts`, `ml-down.spec.ts` (judul "Ringkasan kamar" dengan `exact`) |
| R1.2 | lulus | `web/tests/room-dashboard.test.ts` (CP1); `web/e2e/dashboard.spec.ts` rekonsiliasi (total 7) |
| R1.3 | lulus | `web/tests/dashboard-view.test.ts` (tiga kotak `RoomCounts`); `web/tests/emulator/room-dashboard.test.ts` (CP2); `web/e2e/dashboard.spec.ts` rekonsiliasi |
| R1.4 | lulus | `web/tests/dashboard-view.test.ts` (baris draf); `web/e2e/dashboard.spec.ts` rekonsiliasi ("2 draf belum tampil di katalog.") |
| R1.5 | lulus | `web/tests/room-dashboard.test.ts` (CP1, 144 kombinasi); `web/tests/emulator/room-dashboard.test.ts`; `web/e2e/dashboard.spec.ts` rekonsiliasi |
| R1.6 | lulus | `web/tests/room-dashboard.test.ts` (CP4, bentuk tanpa `byStatus` yang ikut menghitung draf); `web/e2e/dashboard.spec.ts` (satu teks "Tersedia"); percobaan negatif 2-3 dan 5-2 |
| R1.7 | lulus | `web/tests/room-dashboard.test.ts` (CP6); `web/tests/dashboard-view.test.ts` (baris tampil dan tidak tampil, percobaan 3-4); `web/e2e/dashboard.spec.ts` |
| R1.8 | lulus | `web/tests/room-dashboard.test.ts` (CP3, status "tersedia" di luar daftar); `web/e2e/dashboard.spec.ts` (kamar E2E-R-B2 di kotak dan kartu belum terkonfirmasi) |
| R1.9 | lulus | `web/tests/room-format.test.ts` (`isSimulatedRoom`); `web/tests/room-dashboard.test.ts` (CP6); `web/tests/dashboard-view.test.ts` ("Termasuk 2 kamar simulasi."); `web/e2e/dashboard.spec.ts` ("Termasuk 1 kamar simulasi.") |
| R1.10 | lulus | `web/tests/dashboard-view.test.ts` (label teks di setiap kotak); komponen K16 yang sama dengan `/pengelola/kamar` |
| R2.1 | lulus | `web/tests/room-dashboard.test.ts` (CP5); `web/e2e/dashboard.spec.ts` (waktu WIB dari waktu yang ditanam) |
| R2.2 | lulus | `web/tests/dashboard-view.test.ts` (`<time dateTime>`); `web/e2e/dashboard.spec.ts` (waktu hitung di antara awal dan akhir permintaan) |
| R2.3 | lulus | `web/tests/dashboard-view.test.ts` dan `web/e2e/dashboard.spec.ts` ("Belum ada pembaruan status.") |
| R3.1 | lulus | `web/tests/dashboard-view.test.ts` (halaman memanggil `listAdminRooms()` dan `summarizeDashboard` tepat sekali); `web/tests/emulator/room-dashboard.test.ts` |
| R3.2 | lulus | `web/tests/dashboard-view.test.ts` (tanpa cache, tanpa `getRoomSummary`); tidak ada koleksi, route, atau endpoint baru (`git diff` spec ini) |
| R3.3 | lulus | `web/e2e/dashboard.spec.ts` (simpan status lalu angka baru tanpa build ulang) |
| R3.4 | lulus | `web/e2e/dashboard.spec.ts` rekonsiliasi tiga halaman, dengan draf tersedia dan draf terisi |
| R3.5 | lulus | `web/tests/dashboard-view.test.ts` (dua tautan); `web/e2e/dashboard.spec.ts` (tinggi 44 px) |
| R4.1 | lulus | `web/e2e/dashboard.spec.ts` (tanpa sesi); `web/e2e/panel-page.spec.ts` (percobaan N1) |
| R4.2 | lulus | `web/e2e/panel-page.spec.ts` (Authentication tidak terjangkau, percobaan N2 dan N2b) |
| R4.3 | lulus | `web/e2e/dashboard.spec.ts` (`no-store` di halaman berisi dan halaman gagal); `web/e2e/panel-page.spec.ts` |
| R4.4 | lulus | `web/e2e/dashboard.spec.ts` (tanpa email dan uid di HTML awal dan halaman) |
| R4.5 | lulus | `web/tests/dashboard-view.test.ts` (tanpa tautan bagikan, QR Code, atau unduh); tidak ada route publik baru |
| R5.1 | lulus | `web/e2e/dashboard.spec.ts` (teks memuat dengan `role="status"` sebelum angka di HTML awal) |
| R5.2 | lulus | `web/tests/dashboard-view.test.ts`; `web/e2e/dashboard.spec.ts` (kosong) |
| R5.3 | lulus | `web/e2e/dashboard.spec.ts` (Firestore mati; percobaan 6-2 dan 6-3) |
| R6.1 | lulus | `web/e2e/dashboard.spec.ts` (360 px dan 1280 px) |
| R6.2 | lulus | `web/e2e/dashboard.spec.ts` (`expectTouchTargets` dan kedua tautan) |
| R6.3 | lulus | `web/tests/design-tokens.test.ts` lulus tanpa pasangan warna baru (task 3) |
| R6.4 | lulus | Kepala panel A13 dan kolom 480 px dari `layout.tsx`; susunan di `docs/tampilan.md`, bagian "Dashboard `/pengelola`"; tombol "Keluar" tampil di test Firestore mati |
| R6.5 | lulus | `web/e2e/ml-down.spec.ts` (angka dashboard saat `kost-ml` hidup dan mati, tanpa panggilan) |

Tidak ada kriteria [nyata] di spec ini.

### Pemeriksaan akhir

| No | Perintah | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 7-1 | `grep -rn "Panel pengelola\|Memuat panel"` di `web/app`, `components`, `e2e`, `lib`, `tests` | Kosong | Kosong. | Lulus |
| 7-2 | `git diff` sejak sebelum task 1 di `web`, grep `600.000`, `600000`, `600_000`, dan alamat email | Kosong | Kosong. | Lulus |
| 7-3 | `npm run test:all` (log 319), termasuk `evidence-map.test.ts` dengan berkas bukti baru | Lulus | Unit: 63 berkas, 1079 test. Emulator: 38 berkas, 638 test. | Lulus |
| 7-4 | `npm run test:e2e` (log 320) | Lulus | Build lulus; 196 test lulus. | Lulus |

Crash 0xC0000409 tidak muncul di log 318 sampai 322.

### Tangkapan layar (24 November 2026)

Skrip `dashboard.shots.ts` di scratchpad sesi (di luar repo) dijalankan
dengan config tangkapan layar yang memakai `web/playwright.config.ts`,
terhadap build log 320 dan emulator. Data: kamar uji `UJI-A1` dan `UJI-A2`
(tersedia), `UJI-B1` (belum terkonfirmasi), `UJI-C1` (terisi), `UJI-D1`
(draf), `UJI-S1` (berlabel simulasi), dan `UJI-X1` (tidak aktif); harga
700.000 sampai 950.000; akun pengelola buatan emulator. Run pertama (log
321) menangkap status memuat di 360 dan 1280 px, karena `toHaveText` tidak
menunggu isi yang di-stream tampil; skrip menunggu `toBeVisible` di run
kedua (log 322). Tidak ada berkas repo yang diubah.

Tiga berkas disalin ke `F:\tangkapan-tampilan\` (di luar repo, tidak
di-commit), dan SHA-256 setiap salinan sama dengan sumbernya:
`dashboard-360.png` (`5c257765…`), `dashboard-1280.png` (`c8906154…`), dan
`dashboard-kosong.png` (`628f766e…`; hanya satu kamar tidak aktif).
