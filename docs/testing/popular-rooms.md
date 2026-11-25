# Catatan uji — popular-rooms

Berkas ini memuat hasil pemeriksaan yang dijalankan sungguhan saat task spec
`popular-rooms` dikerjakan. Setiap catatan menyebut tanggal, perintah, hasil
yang diharapkan, dan hasil aktual dari log run. Kriteria "Rn.m" merujuk
`.kiro/specs/popular-rooms/requirements.md`; "Pn" dan "CPn" merujuk
`design.md` spec yang sama.

Lingkungan untuk semua catatan di bawah, kecuali disebut lain: PC pengembang,
Windows 11, Node.js 24.16.0, npm 11.13.0. Hanya Firebase Emulator Suite
dengan proyek `demo-kost-umik-susi`; tidak ada proyek Google Cloud sungguhan
yang disentuh, dan tidak ada klik yang ditulis ke proyek sungguhan (R3.3).
Output lengkap setiap run disimpan ke berkas log bernomor di scratchpad sesi
(`CLAUDE.md` bagian 2); jumlah di bawah disalin dari log itu, dan nomornya
sama dengan kolom "Log" di tabel crash `docs/testing/project-foundation.md`.
Data test berupa kamar buatan atau simulasi berlabel, tanpa Rp600 ribu, dan
nama serta tipenya tanpa kata terlarang R2.2.

Indikator "Kamar paling diminati" di Project Plan **tidak diklaim
terpenuhi** oleh spec ini.

## Task 1 — Catatan uji dan format periode (24 November 2026)

`formatClickPeriod({ start, end, days })` di `web/lib/room-format.ts`
dibangun dari bagian `Intl.DateTimeFormat("id-ID", { day, month: "short",
year, timeZone: "UTC" })` atas `${tanggal}T00:00:00.000Z`. Tanggal
masukan sudah berupa tanggal WIB dari modul `day`, jadi zona UTC dipakai
supaya tidak bergeser. Tanda pisah adalah en dash (U+2013) tanpa spasi; bila
tahunnya berbeda, kedua tanggal memuat tahun (P2).

**[belum terverifikasi] Singkatan bulan ICU: terbukti sesuai design.** Di
Node.js 24.16.0, `id-ID` `month: "short"` memberi "Okt" dan "Des", sehingga
teks persis contoh pemilik repo keluar tanpa penyesuaian (log 324).

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 1-1 | `npx vitest run tests/room-format.test.ts`, `tsc`, lint (log 324) | Lulus | 27 test lulus, termasuk 4 test baru: `{ start: "2026-10-25", end: "2026-11-23", days: 30 }` menjadi persis "25 Okt–23 Nov 2026 (30 hari, WIB)"; beda tahun "28 Des 2026–26 Jan 2027 (30 hari, WIB)"; en dash tanpa spasi; hasil sama dengan `TZ` proses America/Los_Angeles, Pacific/Kiritimati, Asia/Jakarta, dan UTC. | Lulus |
| 1-2 | Percobaan negatif: en dash sementara diganti "-" (log 326; percobaan pertama, log 325, tidak mengubah berkas karena pola `sed` mencari `–` sebagai teks, padahal berkas berisi karakternya langsung) | Test teks persis gagal | 4 test gagal: teks persis, beda tahun, en dash, dan zona waktu. Berkas dikembalikan; SHA-256 `0a11ebad…` sama. | Lulus |
| 1-3 | `npm run test:all` (log 327) | Lulus | Unit: 63 berkas, 1083 test. Emulator: 38 berkas, 638 test. | Lulus |
| 1-4 | `npm run test:e2e` (log 328) | Lulus | Build lulus; 196 test lulus. | Lulus |

Crash 0xC0000409 tidak muncul di log 324 sampai 328.

## Task 2 — Penanda simulasi pada hasil `getMostAskedRooms` (24 November 2026)

Lebih dulu, `.kiro/specs/project-foundation/design.md`: butir "Pelaksanaan"
`getMostAskedRooms` dan baris T47 menyebut `isSimulated` (P1), dengan
catatan bahwa field itu tidak mengubah urutan, peringkat, atau aturan
hitung. Lalu `web/lib/server/whatsapp-clicks.ts`: `MostAskedRoom` mendapat
`isSimulated = room.isDataSimulated || room.isStatusSimulated` dari kamar
publik yang sudah dibaca, tanpa pembacaan tambahan. Penjumlahan,
penyaringan, urutan, `slice`, dan peringkat tidak berubah.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 2-1 | `tsc`, lint, `tests/emulator/most-asked-rooms.test.ts` lewat `firebase emulators:exec` (log 330) | Lulus | 19 test lulus: harapan `toEqual` dengan `isSimulated: false`; penanda benar untuk data simulasi dan status simulasi saja; CP5 untuk 16 cara menandai empat kamar (dua seri 4 klik, 2, dan 1) yang semuanya memberi urutan dan peringkat yang sama. | Lulus |
| 2-2 | Percobaan negatif: kamar dengan data simulasi sementara diurutkan ke bawah sebelum jumlah klik (log 331) | Test CP5 gagal | 3 test gagal: CP5, penanda simulasi, dan test lama "orders simulated rooms by their clicks like any other, and ignores the room status". Berkas dikembalikan; SHA-256 `d1afcacf…` sama. | Lulus |
| 2-3 | `npm run test:all` (log 332) | Lulus | Unit: 63 berkas, 1083 test. Emulator: 38 berkas, 640 test. | Lulus |
| 2-4 | `npm run test:e2e` (log 333) | Lulus | Build lulus; 196 test lulus. | Lulus |

Crash 0xC0000409 tidak muncul di log 329 sampai 333.

## Task 3 — Tampilan bagian: `MostAskedView` dan `MostAskedLoading` (24 November 2026)

Berkas baru `web/components/catalog/most-asked-rooms.tsx`: `MostAskedView`
murni dengan masukan `{ result }` atau `{ failed: true }` (P4 sampai P6),
`MostAskedLoading` (P3), dan konstanta teksnya. Jumlah klik ditulis sebagai
satu string, supaya HTML dari server tidak memecahnya dengan komentar
React. Tidak ada pasangan warna baru: `ink`, `ink-2`, `ink-3` di `surface`,
lingkaran peringkat `ink` di `page`, label `simulated-ink` di
`simulated-bg`, dan `error-ink` di `surface`. Test statis baru
`web/tests/most-asked-view.test.ts`.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 3-1 | `npx vitest run tests/most-asked-view.test.ts tests/no-emoji.test.ts tests/design-tokens.test.ts tests/lint-boundaries.test.ts tests/structure.test.ts`, `tsc`, lint (log 335) | Lulus | 2 test gagal. Penyebabnya test, bukan komponen: pembantu `text()` mengganti setiap tag dengan spasi, sehingga "25 Okt</time>–<time>23 Nov" terbaca "25 Okt – 23 Nov". Test diubah: kalimat sumber dibaca dari paragrafnya, dengan tag dibuang tanpa spasi. Ditambah test periode lintas tahun di elemen `<time>`. | Diperbaiki |
| 3-2 | Perintah yang sama sesudah perbaikan (log 336) | Lulus | 180 test lulus, 16 di antaranya di berkas baru; `tsc` dan lint tanpa temuan. | Lulus |
| 3-3 | Percobaan negatif a: `<ol aria-label="Daftar populer">` sementara (log 337) | Test CP3 gagal | 1 test gagal: "uses none of the banned words with rooms, in text or in aria-label and title". | Lulus |
| 3-4 | Percobaan negatif b: teks gagal sementara ditambah `emptyMessage` (log 338) | Test CP4 gagal | 1 test gagal: "says so in the section, with a reload link, and never the empty message or the period". Sesudah kedua percobaan, berkas dikembalikan; SHA-256 `79c6ab86…` sama. | Lulus |
| 3-5 | `npm run test:all` (log 339) | Lulus | Unit: 64 berkas, 1099 test. Emulator: 38 berkas, 640 test. | Lulus |
| 3-6 | `npm run test:e2e` (log 340) | Lulus | Build lulus; 196 test lulus. | Lulus |

Yang diperiksa test statis:

- berisi: judul h2; kalimat "Jumlah klik tombol WhatsApp di katalog ini,
  25 Okt–23 Nov 2026 (30 hari, WIB)." dengan kedua tanggal di
  `<time dateTime>`; periode lintas tahun "28 Des 2026–26 Jan 2027";
  `<ol>` dengan tiga baris dalam urutan hasil dan peringkat 1, 1, 3;
  "Peringkat" khusus pembaca layar; jumlah klik "5 klik tombol WhatsApp";
  tautan `/kamar/{kode}`; "Standar · Kamar depan" atau tipe saja; label
  "Simulasi" hanya di kamar simulasi; tanpa "Rp", `<img>`, atau status
  (CP1; R1.2 sampai R1.7, R5.6);
- kosong: `emptyMessage`, sumber, periode, tanpa `<ol>` dan tanpa teks gagal
  (CP4; R3.1);
- gagal: `role="alert"`, teks P6, tautan "Muat ulang" ke `/`, tanpa
  `emptyMessage`, sumber, `<time>`, atau `<ol>` (CP4; R4.2);
- memuat: `role="status"` dengan teks P3 (R4.1);
- kata terlarang R2.2 di teks dan atribut `aria-label` serta `title` untuk
  keempat keadaan, dan pemeriksa kata itu sendiri menangkap kata di
  atribut (CP3; R2.1, R2.2).

Crash 0xC0000409 tidak muncul di log 334 sampai 340.

## Task 4 — Bagian di katalog dan e2e isi (24 November 2026)

`MostAskedRooms` (async) di `web/components/catalog/most-asked-rooms.tsx`:
`await connection()`, `getMostAskedRooms()`, lalu `MostAskedView`;
`SERVICE_UNAVAILABLE` menjadi keadaan gagal bagian itu saja; error lain
diteruskan ke `app/error.tsx`. `web/app/(public)/page.tsx`: komentar C1
diganti Suspense sendiri dengan `MostAskedLoading`, sesudah Suspense daftar
kamar dan sebelum `CatalogContact`; komentar kepala berkas diperbarui, dan
komentar tempat widget chat tetap. Test e2e baru `web/e2e/most-asked.spec.ts`,
dengan dokumen `whatsappClickDays` ditanam di emulator dari tanggal WIB yang
dihitung sekali di awal setiap test.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 4-1 | `tsc`, lint, `vitest run` berkas terkait (log 342) | Lulus | 67 test lulus; `tsc` dan lint tanpa temuan. | Lulus |
| 4-2 | Build, `e2e/most-asked.spec.ts`, `catalog.spec.ts`, `main-flow.spec.ts`, `ml-down.spec.ts` (log 343) | Lulus | 33 test lulus. Test katalog, alur utama, dan `ml-down` yang sudah ada tidak perlu diubah: locator mereka memakai `data-testid` kartu dan blok, sehingga tautan `/kamar/…` dan "Muat ulang" kedua dari bagian ini tidak membuatnya ambigu. | Lulus |
| 4-3 | Percobaan negatif: `WINDOW_DAYS` sementara 31 di `lib/server/day.ts` (log 344) | Test hari ke-30 gagal | 2 test gagal: urutan dan jumlah di baris 91 (E2E-P-C1, dengan 10 klik hari ke-30, naik ke posisi pertama) dan HTML awal di baris 133. Berkas dikembalikan; SHA-256 `be04a6f8…` sama. | Lulus |
| 4-4 | `npm run test:all` (log 345) | Lulus | Unit: 64 berkas, 1099 test. Emulator: 38 berkas, 640 test. | Lulus |
| 4-5 | `npm run test:e2e` (log 346) | Lulus | Build lulus; 200 test lulus. | Lulus |

Yang dibuktikan e2e:

- di DOM, bagian ini berada sesudah daftar kamar dan sebelum
  `#tanya-pengelola` (R1.1);
- E2E-P-A1 (3 klik hari ini, 2 di hari ke-29) dan E2E-P-S1 (5 klik hari
  ini) sama-sama peringkat 1; E2E-P-C1 peringkat 3 dengan 1 klik, karena 10
  klik di hari ke-30 di luar periode; setiap angka sama dengan jumlah
  dokumen yang ditanam (CP2; R1.4, R1.5, R5.2, R5.7);
- kamar draf (9 klik), kamar tidak aktif (8 klik), dan kamar tanpa klik
  tidak tampil (CP6; R5.3);
- kalimat sumber dan periode sama dengan `formatClickPeriod` dari tanggal
  hari ini dan hari ke-29; tautan ke `/kamar/E2E-P-A1`; "Standar · Kamar
  depan";
- kamar simulasi dengan klik tampil di tempatnya dengan label "Simulasi"
  (R5.5, R5.6);
- HTML awal memuat teks memuat bagian ini, lalu judul dan baris dengan
  peringkat dan jumlah klik (R4.1, R7.4).

Crash 0xC0000409 tidak muncul di log 341 sampai 346.

## Task 5 — E2E kesegaran, kosong, dan gagal (24 November 2026)

`web/e2e/most-asked.spec.ts` mendapat lima test di blok "fresh numbers, no
clicks, and failure (popular-rooms task 5)". Klik dikirim lewat
`POST /api/whatsapp-clicks` dengan `origin` dan `text/plain`, seperti tombol
WhatsApp.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 5-1 | Build dan `e2e/most-asked.spec.ts` (log 348) | Lulus | 9 test lulus. | Lulus |
| 5-2 | Percobaan negatif: `SERVICE_UNAVAILABLE` sementara merender keadaan kosong (log 349) | Test Firestore mati gagal | Gagal di baris 224: tampilan gagal tidak ada. | Lulus |
| 5-3 | Percobaan negatif b: teks gagal sementara ditambah `emptyMessage` (log 350) | Pemeriksaan "tanpa pesan kosong" gagal | Gagal di baris 228, `not.toContainText(EMPTY_MESSAGE)`. Sesudah kedua percobaan, berkas dikembalikan; SHA-256 `ee5eeea4…` sama. | Lulus |
| 5-4 | `npm run test:all` (log 351) | Lulus | Unit: 64 berkas, 1099 test. Emulator: 38 berkas, 640 test. | Lulus |
| 5-5 | `npm run test:e2e` (log 352) | Lulus | Build lulus; 205 test lulus. | Lulus |

Yang dibuktikan:

- satu klik tanpa sesi (204), lalu muat ulang: E2E-P-C1 naik dari 1 ke 2
  klik tanpa build ulang (R5.1);
- klik yang sama dengan cookie sesi pengelola (204) tidak menambah angka
  (R5.4; `project-foundation` 15.5);
- hanya klik di hari ke-30: judul, "Belum ada klik tombol WhatsApp pada
  periode ini.", sumber, dan periode, tanpa `<ol>` dan tanpa baris (R3.1);
- tanpa kamar publik (hanya kamar draf dengan klik): katalog kosong, dan
  bagian ini tetap tampil dengan pesan kosong dan sumber (R3.2);
- Firestore tidak terjangkau: bagian ini menampilkan teks gagal P6 dan
  "Muat ulang" ke `/`, tanpa pesan kosong dan tanpa kalimat periode;
  "Tanya pengelola", kartu Lokasi, dan "Bagikan katalog" tetap tampil
  (R4.2, R4.3).

Crash 0xC0000409 tidak muncul di log 347 sampai 352.

## Task 6 — E2E tampilan dan ketahanan (24 November 2026)

`web/e2e/most-asked.spec.ts` mendapat enam test di blok "the section's
screen, words, and outside content (popular-rooms task 6)".
`web/e2e/ml-down.spec.ts` kini memeriksa bahwa judul bagian ini tampil di `/`
dan pesan gagalnya tidak tampil, saat `kost-ml` hidup dan mati.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 6-1 | Build, `e2e/most-asked.spec.ts` dan `e2e/ml-down.spec.ts` (log 354) | Lulus | 17 test lulus. | Lulus |
| 6-2 | Percobaan negatif: `title="Kamar favorit"` sementara di elemen `<section>` bagian ini (log 355) | Test kata terlarang gagal | **Tidak gagal**: pemeriksa kata di browser membaca `aria-label` elemen bagian itu sendiri dan `aria-label` serta `title` turunannya, tetapi tidak `title` elemen itu sendiri. Test diperbaiki dengan membaca juga `title` elemen bagian. | Celah ditemukan |
| 6-3 | Percobaan negatif diulang dengan test yang diperbaiki, terhadap build log 355 yang masih berisi mutasi (log 356) | Test kata terlarang gagal | Gagal di baris 295: "favorit" ditemukan. Berkas dikembalikan; SHA-256 `ee5eeea4…` sama. | Lulus |
| 6-4 | `npm run test:all` (log 357) | Lulus | Unit: 64 berkas, 1099 test. Emulator: 38 berkas, 640 test. | Lulus |
| 6-5 | `npm run test:e2e` (log 358) | Lulus | Build lulus; 211 test lulus. | Lulus |

Yang dibuktikan:

- 360 px dan 1280 px tanpa gulir mendatar, bagian ini di dalam lebar
  layar, dan setiap baris tautan setinggi minimal 44 px; tautan "Muat
  ulang" di keadaan gagal juga minimal 44 px (R7.1, R7.2);
- teks bagian, `aria-label`, dan `title` tanpa kata terlarang R2.2, untuk
  keadaan berisi dan kosong (R2.1, R2.2);
- teks bagian tanpa `@`, jam, "pukul", atau "pengelola": hanya fakta kamar
  dan jumlah klik (R6.1);
- tidak ada request ke host lain dan tidak ada `src` atau `href` bagian ini
  ke host lain (R7.5);
- `kost-ml` hidup lalu mati: judul bagian tampil di `/`, tanpa pesan gagal
  dan tanpa panggilan ke `kost-ml` (R7.6).

Crash 0xC0000409 tidak muncul di log 353 sampai 358.

## Task 7 — Berkas bukti dan pemeriksaan akhir (24 November 2026)

`docs/testing/project-foundation-bukti.md`: baris 16.10, 16.11, dan 16.12
tetap berstatus `dikerjakan spec lain (…)`, karena ketiganya kriteria
[layar] (`web/tests/evidence-map.test.ts`), dan kini menunjuk test spec
ini. Baris `popular-rooms` dihapus dari daftar "Dibawa ke spec lain".
Ringkasan berkas bukti tidak berubah, karena tidak ada status yang berubah.

### Bukti per kriteria `popular-rooms`

| Kriteria | Status | Bukti |
| --- | --- | --- |
| R1.1 | lulus | `web/e2e/most-asked.spec.ts` (urutan DOM: daftar kamar, bagian ini, `#tanya-pengelola`) |
| R1.2 | lulus | `web/tests/most-asked-view.test.ts` (judul h2, tiga keadaan); `web/e2e/most-asked.spec.ts` |
| R1.3 | lulus | `web/tests/room-format.test.ts` (`formatClickPeriod`, teks persis contoh pemilik); `web/tests/most-asked-view.test.ts` (sumber, periode, `<time>`, kosong); `web/e2e/most-asked.spec.ts` (periode dari tanggal hari ini) |
| R1.4 | lulus | `web/tests/most-asked-view.test.ts` (CP1); `web/e2e/most-asked.spec.ts` (urutan hasil) |
| R1.5 | lulus | `web/tests/most-asked-view.test.ts` (peringkat 1, 1, 3, "Peringkat", jumlah klik); `web/e2e/most-asked.spec.ts` (seri) |
| R1.6 | lulus | `web/tests/most-asked-view.test.ts` (tautan `/kamar/{kode}`); `web/e2e/most-asked.spec.ts` (`href`) |
| R1.7 | lulus | `web/tests/most-asked-view.test.ts` (tanpa "Rp", `<img>`, atau status) |
| R2.1 | lulus | `web/tests/most-asked-view.test.ts` dan `web/e2e/most-asked.spec.ts` (kata terlarang; percobaan negatif 3-3 dan 6-3) |
| R2.2 | lulus | Sama dengan R2.1, termasuk atribut `aria-label` dan `title` dan pemeriksa kata yang terbukti menangkap kata di atribut |
| R2.3 | lulus | Teks tetap bagian ini hanya judul, sumber, periode, jumlah klik, pesan kosong, dan pesan gagal (`web/tests/most-asked-view.test.ts`); tidak ada kalimat yang menyimpulkan ketersediaan atau kualitas |
| R3.1 | lulus | `web/tests/most-asked-view.test.ts` (CP4); `web/e2e/most-asked.spec.ts` (hanya klik di luar periode) |
| R3.2 | lulus | `web/e2e/most-asked.spec.ts` (tanpa kamar publik) |
| R3.3 | lulus | Catatan ini: bagian ini terbukti hanya dengan data emulator; tidak ada klik buatan yang ditulis ke proyek sungguhan, dan belum ada klik nyata di `kost-web` yang di-deploy |
| R4.1 | lulus | `web/tests/most-asked-view.test.ts` (`MostAskedLoading`); `web/e2e/most-asked.spec.ts` (teks memuat sebelum isi di HTML awal); Suspense sendiri di `web/app/(public)/page.tsx` |
| R4.2 | lulus | `web/tests/most-asked-view.test.ts` (CP4, percobaan 3-4); `web/e2e/most-asked.spec.ts` (Firestore mati, percobaan 5-2 dan 5-3) |
| R4.3 | lulus | `web/e2e/most-asked.spec.ts` ("Tanya pengelola", Lokasi, dan "Bagikan katalog" tetap tampil saat Firestore mati) |
| R5.1 | lulus | `web/tests/emulator/most-asked-rooms.test.ts` (klik lewat route dihitung di panggilan berikutnya, task 43 spec 1); `web/e2e/most-asked.spec.ts` (POST lalu muat ulang) |
| R5.2 | lulus | `web/e2e/most-asked.spec.ts` (hari ke-29 dihitung, hari ke-30 tidak; percobaan 4-3) |
| R5.3 | lulus | `web/e2e/most-asked.spec.ts` (draf dan tidak aktif dengan klik tidak tampil) |
| R5.4 | lulus | `web/e2e/most-asked.spec.ts` (klik dengan sesi pengelola tidak menambah) |
| R5.5 | lulus | `web/tests/emulator/most-asked-rooms.test.ts` (CP5, 16 cara menandai; percobaan 2-2) |
| R5.6 | lulus | `web/tests/emulator/most-asked-rooms.test.ts` (`isSimulated`); `web/tests/most-asked-view.test.ts` dan `web/e2e/most-asked.spec.ts` (label "Simulasi") |
| R5.7 | lulus | `web/e2e/most-asked.spec.ts` (setiap angka sama dengan jumlah dokumen yang ditanam; peringkat seri sama dengan hasil) |
| R6.1 | lulus | `web/e2e/most-asked.spec.ts` (tanpa `@`, jam, "pukul", atau "pengelola") |
| R6.2 | lulus | Data test spec ini tanpa Rp600 ribu (pemeriksaan akhir 7-2) |
| R7.1 | lulus | `web/e2e/most-asked.spec.ts` (360 px dan 1280 px) |
| R7.2 | lulus | `web/e2e/most-asked.spec.ts` (baris dan "Muat ulang" minimal 44 px) |
| R7.3 | lulus | `web/tests/design-tokens.test.ts` lulus tanpa pasangan warna baru (task 3) |
| R7.4 | lulus | `web/e2e/most-asked.spec.ts` (isi di HTML awal); batas tanpa JavaScript sama dengan halaman publik lain |
| R7.5 | lulus | `web/e2e/most-asked.spec.ts` (tanpa request dan tautan ke host lain) |
| R7.6 | lulus | `web/e2e/ml-down.spec.ts` (judul bagian tampil, tanpa pesan gagal, saat `kost-ml` hidup dan mati) |
| R7.7 | lulus | `docs/tampilan.md`, bagian "Katalog `/`", sejak fase design (commit `f1296cc`) |

Indikator "Kamar paling diminati" di Project Plan tetap **tidak diklaim
terpenuhi**: yang dilaporkan adalah "Paling banyak ditanyakan" beserta
sumber dan periodenya, dengan data emulator saja.

### Pemeriksaan akhir

| No | Perintah | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 7-1 | `grep -rniE` kata terlarang R2.2 di `web/components/catalog/most-asked-rooms.tsx` dan `web/app/(public)/page.tsx` | Kosong | Kosong. | Lulus |
| 7-2 | `git diff` sejak sebelum task 1 di `web`, grep `600.000`, `600000`, `600_000`, dan alamat email | Kosong | Kosong. | Lulus |
| 7-3 | `npm run test:all` (log 360), termasuk `evidence-map.test.ts` dengan berkas bukti baru | Lulus | Unit: 64 berkas, 1099 test. Emulator: 38 berkas, 640 test. | Lulus |
| 7-4 | `npm run test:e2e` (log 361) | Lulus | Build lulus; 211 test lulus. | Lulus |

Crash 0xC0000409 tidak muncul di log 359 sampai 362.

### Tangkapan layar (24 November 2026)

Skrip `most-asked.shots.ts` di scratchpad sesi (di luar repo) dijalankan
dengan config tangkapan layar yang memakai `web/playwright.config.ts`,
terhadap build log 361 dan emulator (log 362). Data: kamar uji `UJI-A1`
("Kamar depan", 3 klik hari ini dan 2 klik enam hari lalu), `UJI-S1`
(berlabel simulasi, 5 klik hari ini), `UJI-C1` (2 klik), dan `UJI-B1`
(tanpa klik); harga 800.000 sampai 950.000; dokumen klik hanya di emulator.
Setiap gambar dipotong dari kartu kamar terakhir di atas bagian ini sampai
akhir bagian, di lebar 360 px. Tidak ada berkas repo yang diubah.

Dua berkas disalin ke `F:\tangkapan-tampilan\` (di luar repo, tidak
di-commit), dan SHA-256 setiap salinan sama dengan sumbernya:
`katalog-ditanyakan.png` (`ec683d30…`; UJI-A1 dan UJI-S1 seri di peringkat
1, UJI-S1 dengan label "Simulasi", UJI-C1 peringkat 3) dan
`katalog-ditanyakan-kosong.png` (`ec7a89fc…`; tanpa dokumen klik).

Pengamatan dari tangkapan, belum diubah: di 360 px kalimat sumber memecah
"26 Okt" ke dua baris ("26" di akhir baris pertama). Belum ada kriteria
yang melarangnya; diserahkan ke pemilik repo.

## Perbaikan pemecahan tanggal di 360 px (25 November 2026)

Atas arahan pemilik repo, spasi antara angka tanggal dan nama bulan di
`formatClickPeriod` (`web/lib/room-format.ts`) diganti spasi tak terputus
`U+00A0` (`\u00A0`) untuk kedua tanggal (satu tahun maupun lintas tahun).

Pemeriksaan fungsi format tanggal lain di `web/lib/room-format.ts` pada
lebar 360 px:

- `formatWibShortDate` (dipakai `cardStatusDate`, misalnya `"Rumah
  belakang · Tanpa AC · Diperbarui 28 Agu"` di kartu katalog dengan lebar
  isi 286 px): baris fakta nyaris menyentuh tepi kanan kartu (sisa ~1–2 px
  di 360 px, sehingga tanggal dan bulan berisiko pecah ke dua baris pada
  font/skala sedikit lebih lebar). Ikut diperbaiki dengan `U+00A0` antara
  tanggal dan bulan.
- `formatWibShortDateTime` (`"Diperbarui 24 Nov, 01.02"` di daftar panel),
  `formatWibDate` (`"Diperbarui 23 November 2026"` di halaman detail), dan
  `formatWibDateTime` (`"24 November 2026 pukul 22.36 WIB"` di dashboard
  dan halaman ubah): tanggal dan bulan selalu di awal baris/elemen sendiri
  dengan ruang kanan memadai, sehingga tidak terpecah di 360 px dan tidak
  diubah.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| P-1 | `npx tsc --noEmit`, `npm run lint`, `npx vitest run tests/room-format.test.ts tests/most-asked-view.test.ts tests/room-card.test.ts` (log 363) | Lulus | 3 berkas, 59 test lulus; `tsc` dan lint tanpa temuan. | Lulus |
| P-2 | Build, `e2e/most-asked.spec.ts`, `e2e/catalog.spec.ts` (log 364) | Lulus | 43 test lulus, termasuk test baru di 360 px bahwa tanggal dan bulan berada pada satu baris (`Range.getClientRects().length === 1`). | Lulus |
| P-3 | Percobaan negatif unit: `NBSP` sementara diganti `" "` di `web/lib/room-format.ts` (log 365) | Test unit gagal | 3 berkas gagal, 11 dari 59 test gagal (7 di `room-format.test.ts`, 2 di `room-card.test.ts`, 2 di `most-asked-view.test.ts`). | Lulus |
| P-4 | Percobaan negatif e2e 360 px dengan mutasi yang sama, `-g same.line.at.360.px` (log 367; percobaan log 366 memakai tanda petik tunggal yang dianggap harfiah oleh `cmd.exe`) | Kedua test e2e gagal | 2 dari 2 test gagal: `e2e/most-asked.spec.ts:304` gagal langsung pada baris visual (`day and month split across lines in "27 Okt"`, `Expected: 1, Received: 2`); `e2e/catalog.spec.ts:324` gagal pada pemisah (`Expected: "\u00A0", Received: " "`). Berkas dipulihkan dari `F:\kost-scratch\room-format.ts.bak`; SHA-256 `39B4F264…` sama persis dengan sebelum diubah. | Lulus |
| P-5 | `npm run test:all` (log 368) | Lulus | Unit: 64 berkas, 1100 test. Emulator: 38 berkas, 640 test. | Lulus |
| P-6 | `npm run test:e2e` (log 369) | Lulus | Build lulus; 213 test lulus. | Lulus |
| P-7 | Tangkapan layar ulang `F:\kost-scratch\most-asked.shots.spec.ts` ke `F:\tangkapan-tampilan\katalog-ditanyakan.png` (log 370) | `"27 Okt"` pada satu baris | Lulus; kalimat sumber tampil dua baris rapi (`"Jumlah klik tombol WhatsApp di katalog ini,"` lalu `"27 Okt–25 Nov 2026 (30 hari, WIB)."`). SHA-256 salinan sama dengan sumber: `B8BE5CBB…`. | Lulus |

Crash 0xC0000409 tidak muncul di log 363 sampai 370.
