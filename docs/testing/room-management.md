# Catatan uji — room-management

Berkas ini memuat hasil pemeriksaan yang dijalankan sungguhan saat task spec
`room-management` dikerjakan. Setiap catatan menyebut tanggal, perintah, hasil
yang diharapkan, dan hasil aktual dari log run. Kriteria "Rn.m" merujuk
`.kiro/specs/room-management/requirements.md`; "Kn" dan "KPn" merujuk
`design.md` spec yang sama.

Lingkungan untuk semua catatan di bawah, kecuali disebut lain: PC pengembang,
Windows 11, Node.js v24.11.1, npm 11.6.2. Hanya Firebase Emulator Suite dengan
proyek `demo-kost-umik-susi`; tidak ada proyek Google Cloud sungguhan yang
disentuh, dan skrip `migrate-facilities` tidak dijalankan ke proyek
sungguhan. Output lengkap setiap run disimpan ke berkas log di scratchpad sesi
(`CLAUDE.md` bagian 2); jumlah di bawah disalin dari log itu. Data test berupa
kamar buatan atau simulasi berlabel, tanpa Rp600 ribu (R10.5).

## Task 1 — Fasilitas baku: skema dan bentuk publik (23 November 2026)

**PERUBAHAN BENTUK DOKUMEN**, hanya di emulator dan test.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 1-1 | `npx vitest run tests/facilities.test.ts tests/ml-client.test.ts tests/room-schema.test.ts` (bagian dari `npm test`) | Lulus | Lulus di dalam run `npm test` 1-3. | Lulus |
| 1-2 | `npm run lint`, `npx tsc --noEmit` | Tanpa error | Kode keluar 0. | Lulus |
| 1-3 | `npm run test:all` | Lulus | Unit: 44 berkas, 761 test lulus. Emulator: 31 berkas, 512 test lulus. | Lulus |
| 1-4 | `npm run test:e2e` | Lulus | 77 test lulus. | Lulus |
| 1-5 | Percobaan negatif (rm-a): pembuangan teks "AC" di `toPublicFacilities` dimatikan, dan penolakan "AC" di `otherFacilities` dimatikan | Gagal | 12 test gagal, antara lain `tests/facilities.test.ts` › "drops the text AC from [\"Kasur\",\"ac\",\" AC \"] and undefined (K11)", `tests/ml-client.test.ts` › "sends AC only as has_ac for an old document with AC as text", dan `tests/room-schema.test.ts` › "rejects \"AC\" as another facility (R11.9, K11)". Kedua berkas dikembalikan dari salinan di scratchpad, SHA-256 sama. | Lulus |

Berkas:

- **Lebih dulu, `.kiro/specs/project-foundation/design.md`:**
  - "`rooms/{code}`": baris `facilities` dan baris baru `otherFacilities`, ditandai perubahan bentuk dokumen;
  - "Penjaga data": butir "Tidak ada migrasi skema" menunjuk skrip `migrate-facilities`;
  - "Bentuk publik kamar": `facilities` disusun dari dua field;
  - T19: batas lama.
- **`web/lib/schemas/facilities.ts` (baru):**
  - `FACILITY_OPTIONS`, tujuh kunci **[asumsi]** tanpa AC;
  - `FACILITY_KEYS`, `isFacilityKey`, `facilityLabel`, `inStandardOrder`;
  - batas K8;
  - `isAirConditioningText` dan pesan K11;
  - `toPublicFacilities` dengan pembacaan dokumen lama (K9).
- **`web/lib/schemas/room.ts`:**
  - `facilities` berupa kunci baku, tanpa duplikat, disimpan dalam urutan daftar baku;
  - `otherFacilities` paling banyak 10 butir, masing-masing 1 sampai 50 karakter, menolak "AC";
  - keduanya ada di ketiga skema, dan `ROOM_CONTENT_FIELDS` memuat `otherFacilities`;
  - `FACILITIES_MAX_COUNT` (20) dihapus.
- **`web/lib/server/rooms.ts`:** bentuk publik memakai `toPublicFacilities`.
- **Test:**
  - `web/tests/facilities.test.ts` (baru);
  - `web/tests/room-schema.test.ts`: test fasilitas baru menggantikan test teks bebas dan batas 20;
  - `web/tests/ml-client.test.ts`: AC hanya sebagai `has_ac`.
- **Data contoh dan fixture ke bentuk baru:**
  - `data/simulated/sample-room.json` (tetap berlabel data simulasi) dan `data/data-dictionary.md`;
  - `seedRoom` di `web/e2e/helpers.ts`, dan `web/e2e/standalone-restart.spec.ts` (penanda fasilitas kini di `otherFacilities`);
  - data kamar buatan di 16 berkas `web/tests/emulator`.

Catatan:

- **Pembagian dengan task 2.** Skema baru membuat setiap penulisan lewat repository menolak fasilitas teks bebas. Supaya `test:all` lulus di commit ini, data contoh, `seedRoom`, dan fixture test sudah diubah di task 1, walaupun `tasks.md` menaruh sebagian di task 2. Bentuk publik juga sudah memakai `toPublicFacilities`, supaya katalog tidak pernah menampilkan kunci mentah. Yang tersisa untuk task 2: bentuk pengelola (`AdminRoom`), test emulator dokumen lama, `updateRoom` ke dokumen lama, dan e2e halaman kamar dengan dokumen lama berisi "AC".
- **Dokumen lama di emulator** tetap terbaca di bentuk publik, karena `toPublicFacilities` membaca teks bebas sebagai fasilitas lainnya. Test emulatornya ada di task 2.
- **`roomStateSchema`** kini menolak dokumen lama (teks bebas dan tanpa `otherFacilities`), sehingga `updateRoom` ke dokumen itu gagal `VALIDATION_ERROR` sampai dimigrasi, sesuai design "Dampak ke data yang sudah ada".
- **Daftar fasilitas baku** masih **[asumsi]**, menunggu konfirmasi UMKM lewat Bondan.

## Task 2 — Fasilitas di repository dan data contoh (23 November 2026)

**PERUBAHAN BENTUK DOKUMEN**, hanya di emulator dan test.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 2-1 | `npm run lint`, `npx tsc --noEmit` | Tanpa error | Kode keluar 0. | Lulus |
| 2-2 | `npm run test:all`, run pertama | Lulus | Gagal: unit 764 lulus; emulator 1 gagal dari 521, `tests/emulator/rooms-facilities.test.ts` › "reads a document without facilities, or with a broken list, as empty". Penyebabnya di test: dokumen lama ditulis dengan `facilities: undefined`, yang ditolak Firestore ("Cannot use \"undefined\" as a Firestore value"). Test diperbaiki supaya field itu tidak ditulis; kode aplikasi tidak berubah. | Gagal, diperbaiki |
| 2-3 | `npm run test:all`, diulang | Lulus | Unit: 44 berkas, 764 test lulus. Emulator: 32 berkas, 521 test lulus. | Lulus |
| 2-4 | `npm run test:e2e` | Lulus | 81 test lulus, termasuk 4 test baru di `e2e/room-facilities.spec.ts`. | Lulus |
| 2-5 | Percobaan negatif (rm-b): teks lama yang bukan kunci tidak lagi dibaca sebagai fasilitas lainnya di `toAdminFacilities` | Gagal | `tests/emulator/rooms-facilities.test.ts`: 4 dari 9 gagal: "reads in the public shape as text, without error", "reads in the manager's shape with its texts as other facilities", "reads a document that mixes keys and texts", "drops the text AC from both shapes, whatever hasAc says (K11)". Berkas dikembalikan, SHA-256 sama. | Lulus |

Berkas:

- `web/lib/schemas/facilities.ts`: `toAdminFacilities` (kunci baku dan fasilitas lainnya untuk form, dengan pembacaan dokumen lama dan tanpa "AC"); `toPublicFacilities` kini dibangun di atasnya.
- `web/lib/server/rooms.ts`: `AdminRoom` berisi `facilities: FacilityKey[]` dan `otherFacilities: string[]`.
- Test:
  - `web/tests/emulator/rooms-facilities.test.ts` (baru), dengan dokumen lama ditulis langsung ke emulator:
    - dokumen baru tersimpan sebagai kunci dalam urutan daftar dan teks lain yang dirapikan;
    - "AC" di fasilitas lainnya ditolak tanpa tulisan;
    - dokumen lama terbaca di bentuk publik dan pengelola, termasuk campuran kunci dan teks, tanpa fasilitas, dan daftar rusak;
    - "AC" dibuang dari kedua bentuk;
    - `updateRoom` ke dokumen lama ditolak `VALIDATION_ERROR` pada `facilities` dan `otherFacilities`, tanpa perubahan;
    - dokumen lama bisa dipindah ke bentuk baru lewat `updateRoom`, seperti skrip migrasi.
  - `web/tests/facilities.test.ts`: `toAdminFacilities`.
  - `web/tests/emulator/rooms-admin.test.ts`: daftar field bentuk pengelola memuat `otherFacilities`. `web/tests/room-summary.test.ts`: fixture.
  - `web/e2e/room-facilities.spec.ts` (baru), 360 px:
    - kamar baru menampilkan label lalu fasilitas lainnya, dan AC satu kali;
    - dokumen lama dengan "AC" dan " ac " menampilkan "Kasur, Rak sepatu" dengan AC "Ada", tepat satu kata AC di halaman;
    - dokumen lama dengan "AC" tetapi tanpa AC menampilkan "Tidak ada";
    - deskripsi pratinjau tautan menyebut AC satu kali;
    - tanpa gulir mendatar.

Catatan:

- `data/simulated/sample-room.json`, `seed-sample-room.ts`, dan `seedRoom` sudah ke bentuk baru di task 1. `tests/sample-room.test.ts`, `tests/emulator/seed-sample-room.test.ts`, dan `e2e/sample-room.spec.ts` lulus dengan bentuk itu. Skrip `seed-sample-room.ts` sendiri tidak perlu diubah, karena isi kamar diambil dari berkas contoh dan diperiksa `roomCreateSchema`.
- Tampilan publik di katalog (kartu) diuji di spec `public-catalog`; di spec ini halaman kamar minimal spec 1 yang diuji.
