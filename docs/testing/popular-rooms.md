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
