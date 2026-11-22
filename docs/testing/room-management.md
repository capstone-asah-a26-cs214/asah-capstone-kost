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
