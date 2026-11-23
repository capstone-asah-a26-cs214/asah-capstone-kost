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

## Task 3 — Skrip `migrate-facilities` (23 November 2026)

Hanya diuji di emulator. Skrip tidak dijalankan ke proyek sungguhan (R11.7); langkah itu ada di daftar `gcp-deployment` berkas bukti spec 1.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 3-1 | `npx vitest run --config vitest.emulator.config.mts tests/emulator/migrate-facilities.test.ts` lewat `firebase emulators:exec` | Lulus | 9 test lulus. | Lulus |
| 3-2 | `npm run lint`, `npx tsc --noEmit` | Tanpa error | Kode keluar 0. | Lulus |
| 3-3 | `npm run test:all` | Lulus | Unit: 45 berkas, 781 test lulus. Emulator: 33 berkas, 530 test lulus. | Lulus |
| 3-4 | `npm run test:e2e` | Lulus | 81 test lulus. | Lulus |
| 3-5 | Percobaan negatif (rm-c): kamar berbentuk baru tidak lagi dilewati di `planFacilityMigration`, dan penolakan `GOOGLE_APPLICATION_CREDENTIALS` dimatikan di skrip | Gagal | Unit `tests/facility-migration.test.ts`: 6 dari 17 gagal ("skips a room already in the new shape" dan lima "skips the room on the second run ..."). Emulator `tests/emulator/migrate-facilities.test.ts`: 5 dari 9 gagal, termasuk "skips every room when it runs again, without asking (KP7)" dan "refuses a real project while GOOGLE_APPLICATION_CREDENTIALS is set, before Firestore is read (10.12)". Saat percobaan, lingkungan test tidak punya kredensial Google yang bisa ditemukan (`CLOUDSDK_CONFIG` dan `APPDATA` kosong, `METADATA_SERVER_DETECTION=none`), jadi tidak ada panggilan ke proyek sungguhan. Kedua berkas dikembalikan, SHA-256 sama. | Lulus |

Berkas:

- Lebih dulu, `design.md` spec ini: langkah 2 "Rencana migrasi" dan baris **[turunan] K12**; `docs/keputusan.md`.
- `web/lib/server/rooms.ts`: `listRoomFacilityRecords()` (K12), satu pembacaan koleksi yang sama dengan daftar lain, hanya `code`, `facilities`, `otherFacilities`, dan `hasAc` apa adanya. `web/tests/rooms-repository-guard.test.ts`: `KNOWN_EXPORTS` memuat fungsi dan tipenya; larangan `FieldValue`, `set`, `delete`, dan `batch` tetap.
- `web/scripts/facility-migration.ts` (baru), `planFacilityMigration` murni. Untuk tiap kamar:
  - **dilewati** bila sudah berbentuk baru;
  - **konflik** bila memuat "AC" tetapi `hasAc` tidak `true`, atau isinya bukan teks;
  - **diubah** dalam kasus lain:
    - label baku dicocokkan tanpa membedakan huruf besar dan kecil, setelah dirapikan;
    - kunci yang sudah ada tetap dipakai;
    - "AC" dibuang;
    - teks lain menjadi fasilitas lainnya dalam urutan asli;
    - duplikat dibuang.
- `web/scripts/migrate-facilities.ts` (baru) dan `npm run migrate-facilities`, dengan bentuk perintah T67:
  1. tanpa argumen;
  2. cetak tujuan, lalu `keyFileRefusal` untuk proyek sungguhan sebelum Firestore dibaca;
  3. rencana per kamar, hanya kode dan fasilitas;
  4. berhenti tanpa bertanya bila tidak ada yang diubah;
  5. konfirmasi "ya";
  6. `updateRoom(code, { facilities, otherFacilities })`;
  7. jumlah diubah, dilewati, konflik, dan gagal.
- Test:
  - `web/tests/facility-migration.test.ts` (baru): CONTOH-01 menjadi `bed`, `wardrobe`, `desk`; huruf besar dan kecil; duplikat; teks "AC" dengan `hasAc` benar (dibuang) dan salah (konflik); hasil yang diterima skema; dijalankan dua kali (KP7).
  - `web/tests/emulator/migrate-facilities.test.ts` (baru), lewat proses anak:
    - tujuan dan rencana tercetak tanpa tipe, nama, atau harga kamar;
    - jawaban selain "ya" tidak menulis;
    - "ya" hanya mengubah `facilities`, `otherFacilities`, dan `updatedAt`, dengan kamar konflik dan kamar baru tetap;
    - dijalankan lagi melewati semua kamar tanpa bertanya;
    - proyek non-`demo-` dengan emulator ditolak;
    - proyek sungguhan dengan `GOOGLE_APPLICATION_CREDENTIALS` ditolak sebelum Firestore dibaca;
    - argumen ditolak;
    - konfigurasi dari `web/.env.local`;
    - perintah npm.

## Task 4 — Teks alternatif bawaan `photoAltText` (23 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 4-1 | `npm run lint`, `npx tsc --noEmit` | Tanpa error | Kode keluar 0. | Lulus |
| 4-2 | `npm run test:all` | Lulus | Unit: 46 berkas, 785 test lulus. Emulator: 33 berkas, 530 test lulus. | Lulus |
| 4-3 | `npm run test:e2e` | Lulus | 83 test lulus, termasuk 2 test baru di `e2e/room-photo-alt.spec.ts`. | Lulus |
| 4-4 | Percobaan negatif (rm-d): halaman kamar kembali menulis teks bawaan sendiri | Gagal | `tests/room-format.test.ts` › "is written only in lib/room-format.ts" gagal. Berkas dikembalikan, SHA-256 sama. | Lulus |

Berkas:

- `web/lib/room-format.ts`: `photoAltText(code, altText)`, satu-satunya tempat teks "Foto kamar {kode}".
- `web/app/(public)/kamar/[code]/page.tsx`: alt foto sampul.
- `web/lib/server/room-metadata.ts`: alt gambar pratinjau tautan. Kini memakai teks foto sampul bila ada; sebelumnya selalu teks bawaan.
- Test:
  - `web/tests/room-format.test.ts` (baru): fungsi itu, dan test statis bahwa teks bawaan hanya ditulis di `room-format.ts` di antara `app`, `components`, dan `lib`;
  - `web/tests/room-metadata.test.ts`: alt dari teks foto sampul. Test lama "is 1200 x 630 in the metadata" tetap lulus dengan teks bawaan;
  - `web/tests/room-page-static.test.ts` lulus tanpa diubah;
  - `web/e2e/room-photo-alt.spec.ts` (baru), 360 px: alt di halaman kamar dan `og:image:alt` untuk foto dengan teks sendiri dan tanpa teks, dan tanpa gulir mendatar.

Catatan: halaman tanpa foto tidak menampilkan gambar, dan gambar pratinjaunya gambar cadangan dengan alt teks bawaan seperti sebelumnya.

## Task 5 — `setRoomStatus` menjadi transaksi dan `reactivateRoom` (23 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 5-1 | `tests/emulator/rooms-status-source.test.ts`, `rooms-status.test.ts`, dan `rooms-unreachable.test.ts` lewat `firebase emulators:exec` | Lulus | 3 berkas, 56 test lulus. Test status lama spec 1 lulus tanpa diubah. | Lulus |
| 5-2 | `npm run lint`, `npx tsc --noEmit` | Tanpa error | Kode keluar 0. | Lulus |
| 5-3 | `npm run test:all` | Lulus | Unit: 46 berkas, 785 test lulus. Emulator: 34 berkas, 553 test lulus. | Lulus |
| 5-4 | `npm run test:e2e` | Lulus | 83 test lulus. | Lulus |
| 5-5 | Percobaan negatif (rm-e): aturan kamar simulasi dimatikan, jadi `statusSource` selalu ditulis `manager` | Gagal | `tests/emulator/rooms-status-source.test.ts`: 6 dari 22 gagal, yaitu keempat pasangan sumber yang memuat `simulated` di `statusSource` atau di kedua sumber, "keeps the simulation labels of a simulated room after any number of status changes (KP1)", dan "leaves both sources of a simulated room alone (R4.8, KP1)". Berkas dikembalikan, SHA-256 sama. | Lulus |

Berkas:

- **Lebih dulu, `.kiro/specs/project-foundation/design.md`:** catatan "Akan diubah" di baris T33 dan di "Penjaga data" diganti isi yang berlaku (K2).
- **`web/lib/server/rooms.ts`:**
  - `setRoomStatus` kini satu transaksi:
    - kode tidak ada menjadi `NOT_FOUND` tanpa dokumen baru;
    - `status`, `statusUpdatedAt`, dan `updatedAt` ditulis dengan satu waktu server;
    - `statusSource` menjadi `manager` kecuali `dataSource` atau `statusSource` bernilai `simulated`; dalam hal itu kedua sumber tidak disentuh.
  - `reactivateRoom` (baru):
    - kamar tidak aktif menjadi aktif dengan status `unconfirmed` dan satu waktu server, memakai aturan sumber yang sama;
    - verifikasi, data lain, dan foto tidak diubah;
    - kamar yang sudah aktif tidak ditulis sama sekali;
    - kode tidak ada menjadi `NOT_FOUND`.
- **Test:**
  - `web/tests/rooms-repository-guard.test.ts`: `KNOWN_EXPORTS` memuat `reactivateRoom`; larangan `FieldValue`, `set`, `delete`, dan `batch` tetap, dan lulus.
  - `web/tests/emulator/rooms-status-source.test.ts` (baru):
    - sembilan pasangan sumber `manager`, `interview`, dan `simulated` (KP1, KP2);
    - label simulasi tetap setelah beberapa perubahan status;
    - status sama memperbarui waktunya (R4.3);
    - kode tidak ada;
    - aktifkan kembali: perubahan di satu penulisan dengan data lain tetap, verifikasi dipertahankan (terverifikasi tampil lagi sebagai belum terkonfirmasi, draf tetap tersembunyi), dan kamar simulasi dengan sumber tetap;
    - kamar sudah aktif tidak berubah sama sekali (R6.5);
    - dua kali berturut-turut sama dengan sekali (KP3);
    - kode tidak ada atau tidak mungkin ada tanpa dokumen baru.
  - `web/tests/emulator/rooms-unreachable.test.ts`: `reactivateRoom` gagal `SERVICE_UNAVAILABLE` di batas waktu tulis saat Firestore tidak terjangkau.

## Task 6 — Operasi foto di repository dan Storage (23 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 6-1 | `npm test`, run pertama | Lulus | Gagal 1 dari 785: `tests/firestore-call.test.ts` › "wraps each Firestore operation". Pemeriksa statis 6.21 menghitung setiap `.get(` di `rooms.ts` sebagai panggilan Firestore, dan `reorderRoomPhotos` memakai `Map.get`; lalu komentar penjelasnya sendiri memuat teks itu. Kode diubah ke pencarian `find`, dan komentar ditulis tanpa teks itu. Test tidak diubah. | Gagal, diperbaiki |
| 6-2 | `tests/emulator/rooms-photo-ops.test.ts` lewat `firebase emulators:exec` | Lulus | 24 test lulus. | Lulus |
| 6-3 | `npm run lint`, `npx tsc --noEmit` | Tanpa error | Kode keluar 0. | Lulus |
| 6-4 | `npm run test:all` | Lulus | Unit: 46 berkas, 785 test lulus. Emulator: 35 berkas, 577 test lulus. | Lulus |
| 6-5 | `npm run test:e2e` | Lulus | 83 test lulus. | Lulus |
| 6-6 | Percobaan negatif (rm-f): pemeriksaan permutasi di `reorderRoomPhotos` dimatikan | Gagal | 5 dari 24 gagal: kelima "answers VALIDATION_ERROR for a stale or broken order (...)" untuk ID hilang, ID berlebih, ID tak dikenal, ID ganda, dan daftar kosong. Berkas dikembalikan, SHA-256 sama. | Lulus |

Berkas:

- `web/lib/server/rooms.ts`, ketiganya dalam satu transaksi di dalam `firestoreWrite`:
  - `removeRoomPhoto` mengembalikan `{ removed }`, dan ID yang tidak tercantum tidak menulis apa pun;
  - `reorderRoomPhotos` hanya menerima permutasi ID yang ada (bila tidak, `VALIDATION_ERROR` dengan pesan muat ulang pada kolom `photoIds`), dan urutan sama tidak ditulis;
  - `setRoomPhotoAltText` memakai aturan teks alternatif entri foto, dan ID yang tidak tercantum dijawab `NOT_FOUND` dengan ajakan memuat ulang (K3);
  - pesan `PHOTO_LIST_CHANGED_MESSAGE` dan `PHOTO_NOT_FOUND_MESSAGE` **[turunan]**.
- `web/lib/schemas/photo.ts`: `photoAltTextSchema`.
- `web/lib/server/photo-store.ts`: `deleteRoomPhotoFiles` menghapus ketiga objek lewat `deleteObject`. Objek yang sudah tidak ada dianggap berhasil; kegagalan dilempar setelah ketiganya dicoba.
- Test:
  - `web/tests/rooms-repository-guard.test.ts`: `KNOWN_EXPORTS`; larangan tetap dan lulus.
  - `web/tests/emulator/rooms-photo-ops.test.ts` (baru):
    - hapus entri dengan `updatedAt`, termasuk sampul baru;
    - ID tidak tercantum tanpa perubahan;
    - urutan baru dengan entri utuh dan sampul berpindah;
    - urutan sama tanpa penulisan;
    - tujuh bentuk urutan basi atau rusak yang ditolak tanpa penulisan (KP4);
    - alt dirapikan dan hanya di entri itu;
    - kosong, spasi, dan `null` menjadi `null`;
    - 150 karakter diterima dan 151 ditolak tanpa penulisan;
    - ID tidak tercantum `NOT_FOUND`;
    - kamar tidak ada;
    - ketiga objek terhapus dari emulator Storage tanpa menyentuh foto lain;
    - objek yang sudah tidak ada dianggap berhasil, dua kali.

## Task 7 — Aksi kamar (23 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 7-1 | `npx vitest run tests/room-action-schemas.test.ts` | Lulus | 19 test lulus. | Lulus |
| 7-2 | `tests/emulator/room-actions.test.ts` dan `tests/emulator/panel-actions.test.ts` lewat `firebase emulators:exec` | Lulus | 2 berkas, 37 test lulus. `panel-actions.test.ts` tidak diubah dan kini memanggil enam ekspor (`signOut` dan lima aksi kamar) dalam keempat keadaannya. | Lulus |
| 7-3 | `npm run lint`, `npx tsc --noEmit` | Tanpa error | Kode keluar 0. | Lulus |
| 7-4 | `npm run test:all` | Lulus | Unit: 47 berkas, 809 test lulus. Emulator: 36 berkas, 609 test lulus. | Lulus |
| 7-5 | `npm run test:e2e` | Lulus | 83 test lulus. | Lulus |
| 7-6 | Percobaan negatif (rm-g): `createRoomAction` memakai `roomCreateSchema` biasa, yang menerima sumber apa pun | Gagal | `tests/emulator/room-actions.test.ts`: 2 dari 12 gagal, "refuses a interview source without writing or revalidating" dan "refuses a simulated source without writing or revalidating". Berkas dikembalikan, SHA-256 sama. | Lulus |

Berkas:

- `web/lib/schemas/room.ts`:
  - `createRoomActionSchema`: `roomCreateSchema` dengan kedua sumber hanya `manager` (K1);
  - `roomManagerUpdateSchema` dan `updateRoomActionSchema`: perubahan tanpa `dataSource` dan `statusSource`, sehingga keduanya menjadi field tak dikenal;
  - `setRoomStatusActionSchema` dan `roomCodeActionSchema`;
  - `NO_CHANGE_MESSAGE`; `roomUpdateSchema` kini dibangun dari fungsi yang sama, dengan perilaku tetap.
- `web/app/pengelola/(panel)/actions.ts`: `createRoomAction`, `updateRoomAction`, `setRoomStatusAction`, `deactivateRoomAction`, dan `reactivateRoomAction`, semuanya `adminAction(schema, handler, revalidateAfterRoomChange)`. Handler mengembalikan `{ code }` dan tidak mengalihkan.
- Test:
  - `web/tests/room-action-schemas.test.ts` (baru):
    - sumber selain `manager` ditolak, dan kedua sumber tetap wajib tanpa nilai bawaan;
    - aturan lain `roomCreateSchema` tetap;
    - `updateRoomActionSchema` menolak kedua sumber dan field tetap;
    - perubahan kosong dan kode hilang ditolak;
    - status di luar daftar ditolak;
    - field tambahan pada aksi status dan keaktifan ditolak.
  - `web/tests/emulator/room-actions.test.ts` (baru), dengan sesi admin sungguhan di emulator dan `revalidateAfterRoomChange` diganti pencatat:
    - setiap aksi berhasil merevalidasi kode kamarnya dan tidak mengalihkan;
    - sumber `interview` dan `simulated` di form tambah ditolak tanpa tulisan;
    - kode dipakai menjadi `DUPLICATE_ROOM_CODE`;
    - sumber di perubahan ditolak, dan kamar simulasi tetap bersumber `simulated` setelah ubah dan ubah status;
    - kode tidak ada menjadi `NOT_FOUND` tanpa revalidasi dan tanpa dokumen baru;
    - nonaktifkan lalu aktifkan kembali.
  - `web/tests/panel-actions-guard.test.ts` dan `web/tests/emulator/panel-actions.test.ts` (9.10 sampai 9.12) lulus tanpa diubah dan mencakup kelima aksi.

## Task 8 — Aksi foto (23 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 8-1 | `npx tsc --noEmit`, run pertama | Tanpa error | Gagal di test: baris baru `removeRoomPhoto` di `it.each` `rooms-unreachable.test.ts` mengembalikan `{ removed }`, bukan `void`. Baris itu dibungkus supaya mengembalikan `void`. | Gagal, diperbaiki |
| 8-2 | `tests/emulator/photo-actions.test.ts`, `panel-actions.test.ts`, dan `rooms-unreachable.test.ts` lewat `firebase emulators:exec` | Lulus | 3 berkas, 62 test lulus. `panel-actions.test.ts` tidak diubah dan kini memanggil sembilan ekspor. | Lulus |
| 8-3 | `npm run lint`, `npx tsc --noEmit` | Tanpa error | Kode keluar 0. | Lulus |
| 8-4 | `npm run test:all` | Lulus | Unit: 47 berkas, 812 test lulus. Emulator: 37 berkas, 633 test lulus. | Lulus |
| 8-5 | `npm run test:e2e` | Lulus | 83 test lulus. | Lulus |
| 8-6 | Percobaan negatif (rm-h): kegagalan hapus objek di `deletePhotoAction` tidak lagi ditangkap | Gagal | `tests/emulator/photo-actions.test.ts` › "still succeeds when Storage fails after the entry is gone, logs without the code or ID, and /foto answers 404 (KP5)" gagal. Berkas dikembalikan, SHA-256 sama. | Lulus |

Berkas:

- `web/lib/schemas/photo.ts`: `deletePhotoActionSchema`, `reorderPhotosActionSchema`, dan `setPhotoAltTextActionSchema` (aturan teks alternatif sama dengan entri foto).
- `web/app/pengelola/(panel)/actions.ts`, semuanya `adminAction(..., revalidateAfterRoomChange)`, tanpa pengalihan:
  - `deletePhotoAction`: entri dihapus lebih dulu, lalu ketiga objek. Kegagalan hapus objek hanya dicatat dengan jenis error, tanpa kode kamar dan ID foto, dan aksi tetap berhasil (K4);
  - `reorderPhotosAction`;
  - `setPhotoAltTextAction`.
- Test:
  - `web/tests/emulator/photo-actions.test.ts` (baru), dengan sesi admin sungguhan; revalidasi, Storage, dan langkah pertama `removeRoomPhoto` bisa dibuat gagal lewat tiruan:
    - hapus foto: entri dan ketiga objek hilang, foto lain tetap, revalidasi, `/foto` menjawab 404;
    - Storage gagal setelah entri terhapus: aksi berhasil, objek tersisa, log tanpa kode kamar dan ID foto, dan `/foto` menjawab 404 untuk ketiga berkas tanpa sesi (KP5);
    - Firestore tidak terjangkau: `SERVICE_UNAVAILABLE`, foto tetap tercantum dan tersaji, tanpa revalidasi (R8.9);
    - hapus ulang tidak menyentuh objek;
    - kamar tidak ada menjadi `NOT_FOUND`;
    - urutan baru dengan revalidasi, dan urutan basi dengan pesan muat ulang tanpa revalidasi;
    - teks alternatif tersimpan dan revalidasi, dan 151 karakter ditolak pada kolom `altText`.
  - `web/tests/emulator/rooms-unreachable.test.ts`: `removeRoomPhoto`, `reorderRoomPhotos`, dan `setRoomPhotoAltText` gagal `SERVICE_UNAVAILABLE` di batas waktu tulis saat Firestore benar-benar tidak terjangkau.
  - Test penjaga 9.10 dan 9.12 lulus tanpa diubah dan mencakup ketiga aksi.

## Task 9 — Halaman daftar `/pengelola/kamar` (23 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 9-1 | `e2e/rooms-panel.spec.ts`, `firebase-bundle.spec.ts`, `panel-page.spec.ts`, `sign-out.spec.ts` sesudah build | Lulus | Run pertama: 22 lulus, 1 gagal. Test gagal "with Firestore out of reach, …" memakai `getByRole("alert")`, yang juga menemukan pengumum route Next.js (`#__next-route-announcer__`). Locator dipersempit ke `main`. Setelah itu `rooms-panel.spec.ts` 5 lulus. | Gagal, diperbaiki |
| 9-2 | Percobaan negatif: keadaan gagal di `kamar/page.tsx` dibuat menampilkan "Belum ada kamar." | Gagal | "with Firestore out of reach, shows a failure with a retry link and never the empty text (R1.6)" gagal; 4 lainnya lulus. Berkas dikembalikan dari salinan, SHA-256 sama. | Lulus |
| 9-3 | Gerbang pertama: lint, tsc, `npm run test:all` | Lulus | lint dan tsc bersih. Unit 47 berkas, 817 test lulus. Emulator: 1 gagal, 633 lulus. Test yang gagal: `tests/emulator/chat-route.test.ts` › "requests at the same time (13.11) › calls kost-ml at most 20 times for 25 messages of one visitor", dengan `expected 0 to be greater than 0` (tidak ada dari 25 pesan yang dijawab, sesudah 20,3 detik). Test itu milik spec 1 dan tidak tersentuh task ini. Pola kontensi lock transaksi emulator yang sama dicatat di `project-foundation.md` untuk test 25 pesan di `chat-quota.test.ts`. Tidak diselidiki lebih jauh; bila muncul lagi, dilaporkan. | Gagal, tidak terkait |
| 9-4 | Gerbang ulang lengkap: lint, tsc, `npm run test:all`, `npm run test:e2e` | Lulus | lint dan tsc bersih. Unit 47 berkas, 817 test lulus. Emulator 37 berkas, 634 test lulus. e2e 89 test lulus. | Lulus |

Berkas:

- `web/app/pengelola/(panel)/kamar/page.tsx`:
  - `AdminGate` di dalam `Suspense`, dengan tampilan memuat "Memuat daftar kamar…";
  - `listAdminRooms()`;
  - `SERVICE_UNAVAILABLE` menampilkan `LoadFailed` dengan pesan dan tautan "Muat ulang", tanpa keterangan kosong;
  - keadaan kosong "Belum ada kamar.", dan tautan "Tambah kamar".
- `web/components/rooms/`:
  - `room-list.tsx`: satu kartu tautan per kamar, berisi thumb (atau "Belum ada foto"), kode, tipe, nama, harga atau "Harga belum diisi", status, verifikasi, keaktifan, waktu status WIB, dan label simulasi;
  - `status-badge.tsx`: hanya Tersedia yang hijau; Belum terkonfirmasi abu bergaris putus;
  - `simulated-badge.tsx`: teks label simulasi yang sama dengan halaman publik;
  - `load-failed.tsx`.
- `web/lib/room-format.ts`: `ROOM_STATUS_LABELS`, `SOURCE_LABELS`, `VERIFICATION_LABELS`, `PRICE_NOT_FILLED_LABEL`, `formatWibDateTime`.
- `web/components/panel/panel-header.tsx`: kedua tautan kepala panel kini setinggi 44 px (`min-h-11`); isi dan alamatnya tetap.
- Test:
  - `web/tests/room-format.test.ts`: `formatWibDateTime` (termasuk pergantian hari WIB) dan label status;
  - `web/e2e/rooms-panel.spec.ts` (baru), di 360 px: kosong dengan tautan tambah; berisi (urutan kode dari data yang di-seed tidak urut, semua kolom, label simulasi hanya pada kamar simulasi, belum terkonfirmasi tanpa teks dan warna tersedia, thumb termuat dengan sesi, dan tautan baris); tampilan memuat di HTML awal; tautan dari kepala panel; gagal lewat server standalone dengan `FIRESTORE_EMULATOR_HOST=127.0.0.1:1` (`FIRESTORE_DOWN_SERVER`, port 3107, dijalankan test itu sendiri);
  - `web/e2e/panel-helpers.ts` (baru): `expectPhoneReady` memeriksa lebar halaman ≤ 360 px dan bahwa setiap tombol, tautan, dan kolom di kepala panel dan `main` setinggi paling kecil 44 px (kotak centang dan radio lewat label pembungkusnya);
  - `web/e2e/firebase-bundle.spec.ts`: `/pengelola/kamar` tidak memuat SDK Firebase browser;
  - `web/tests/panel-pages-guard.test.ts` lulus tanpa diubah dan kini menemukan `kamar/page.tsx`.
- Sampul di daftar katalog publik belum bisa diperiksa: `/` masih tempat sementara milik `public-catalog`.

## Task 10 — Halaman tambah kamar (23 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 10-1 | `npx vitest run tests/room-form.test.ts` | Lulus | 9 test lulus. | Lulus |
| 10-2 | `e2e/rooms-panel.spec.ts` sesudah build | Lulus | 12 test lulus pada run pertama, termasuk 7 test baru task 10. | Lulus |
| 10-3 | Pembuktian **[belum terverifikasi]**: jawaban 503 untuk Server Action lewat `page.route` (permintaan diteruskan ke server dengan `route.fetch`, lalu browser dijawab 503 teks biasa) | Promise aksi ditolak; halaman tidak berpindah | Sesuai dugaan (Next.js 16.4.6): form menampilkan pesan K13, tetap di `/pengelola/kamar/baru`, isian tetap, dan kamar sudah tersimpan di emulator. Simpan ulang mengirim `requestId` yang sama dan berpindah ke halaman ubah dengan satu dokumen saja. | Lulus |
| 10-4 | Percobaan negatif: `requestId` dibuat ulang setiap simpan (`createInput(values, newRequestId())`) | Gagal | 2 gagal, 10 lulus: "after an answer that does not arrive (503), saving again sends the same request ID and makes one room (R2.9)" (kode sudah dipakai, jadi halaman tidak berpindah) dan "with Firestore out of reach, shows the service message and keeps the values and the request ID (R2.9)". Berkas dikembalikan, SHA-256 sama. | Lulus |
| 10-5 | Gerbang lengkap: lint, tsc, `npm run test:all`, `npm run test:e2e` | Lulus | lint dan tsc bersih. Unit 48 berkas, 827 test lulus. Emulator 37 berkas, 634 test lulus. e2e 97 test lulus. | Lulus |

Berkas:

- `web/app/pengelola/(panel)/kamar/baru/page.tsx`: `AdminGate` di dalam `Suspense`, dengan tampilan memuat dan keterangan bahwa kamar baru tersimpan sebagai draf.
- `web/components/rooms/`:
  - `room-form.tsx`: form tambah, dengan validasi `createRoomActionSchema` di browser, pesan per kolom, pesan kode duplikat di kolom kode, status menyimpan dengan tombol nonaktif, dan kiriman kedua yang diabaikan; berhasil memanggil `router.push` ke halaman ubah;
  - `facility-fields.tsx`: tujuh kotak fasilitas baku yang mulai tidak tercentang, pilihan "Ada AC" atau "Tanpa AC" yang mulai belum dipilih, dan baris fasilitas lainnya;
  - `source-note.tsx`: teks sumber; form tambah menulis "Sumber data dan sumber status: pengelola."
- `web/lib/room-form.ts`: nilai form, `priceInput` (kosong menjadi `null`; angka dengan titik ribuan dibaca; teks lain tetap teks supaya skema yang menolak), `createInput` (kedua sumber `manager`), `fieldMessages`, dan `newRequestId`.
- `web/lib/action-client.ts`: `callAction` dan pesan K13.
- Design: baris `/pengelola/kamar/baru` dan K13 baru; `docs/keputusan.md`: baris K13 sebagai asumsi yang menunggu konfirmasi.
- Test:
  - `web/tests/room-form.test.ts` (baru);
  - `web/e2e/rooms-panel.spec.ts`:
    - tanpa nilai bawaan, kolom sumber, atau "600";
    - pesan per kolom sebelum kirim, tanpa permintaan aksi; harga negatif dan teks "AC" di fasilitas lainnya ditolak;
    - kode duplikat dengan isian dan kamar lama tetap;
    - simpan berhasil, lalu dimuat ulang (dokumen draf `unconfirmed` bersumber `manager`), dan dua kamar bertipe sama;
    - 503 dan simpan ulang;
    - dua tekan cepat memberi satu permintaan;
    - `SERVICE_UNAVAILABLE` sungguhan dari server dengan Firestore tidak terjangkau, dengan isian dan `requestId` tetap;
  - `web/e2e/firebase-bundle.spec.ts`: `/pengelola/kamar/baru` tidak memuat SDK Firebase browser.
- Setelah simpan berhasil, halaman ubah belum ada di task ini (dibuat di task 11), jadi test hanya memeriksa alamatnya.

## Task 11 — Halaman ubah kamar (23 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 11-1 | `npx vitest run tests/room-form.test.ts` | Lulus | 15 test lulus, termasuk 6 test baru `changedFields`, `valuesFromRoom`, dan `isStoredFacilityProblem`. | Lulus |
| 11-2 | `e2e/rooms-panel.spec.ts` dan `firebase-bundle.spec.ts` sesudah build | Lulus | Run pertama: 26 lulus, 1 gagal. "labels a simulated room at the top …" membaca `boundingBox()` label simulasi saat elemen itu belum terpasang, sehingga hasilnya `null`. Urutan label dan form kini diperiksa lewat `compareDocumentPosition` setelah form tampil. Setelah itu test task 11: 6 lulus. | Gagal, diperbaiki |
| 11-3 | Percobaan negatif: `changedFields` mengirim setiap kolom | Gagal | Unit: 4 gagal, 11 lulus. e2e task 11: 3 gagal, 3 lulus ("shows the stored room … sends only the changed field", "sends nothing when nothing changed …", "explains a document with the old facilities …"). Berkas dikembalikan, SHA-256 sama. | Lulus |
| 11-4 | Gerbang lengkap: lint, tsc, `npm run test:all`, `npm run test:e2e` | Lulus | lint dan tsc bersih. Unit 48 berkas, 834 test lulus. Emulator 37 berkas, 634 test lulus. e2e 104 test lulus. | Lulus |

Berkas:

- `web/app/pengelola/(panel)/kamar/[code]/page.tsx`, berurutan:
  - tautan kembali;
  - label simulasi, dengan keterangan cara mengganti kamar simulasi (R5.7);
  - judul, kode sebagai teks, dan sumber data serta sumber status sebagai teks;
  - form "Data kamar".

  `getAdminRoom` yang `null` memanggil `notFound()`. `SERVICE_UNAVAILABLE` menampilkan `LoadFailed` dengan tautan muat ulang.
- `web/app/pengelola/(panel)/kamar/[code]/not-found.tsx`: "Kamar tidak ditemukan." dan tautan "Ke daftar kamar".
- `web/components/rooms/room-form.tsx`: kolom bersama `RoomFields`. `RoomEditForm`:
  - tanpa kolom kode dan sumber;
  - kosong menampilkan `NO_CHANGE_MESSAGE` tanpa aksi;
  - validasi `roomManagerUpdateSchema` di browser;
  - hasil gagal per kolom dengan isian tetap;
  - berhasil memanggil `router.refresh()` dan pesan "Perubahan tersimpan.".
- `web/lib/room-form.ts`: `valuesFromRoom`, `changedFields` (K14), `isStoredFacilityProblem`, dan `OLD_FACILITIES_MESSAGE` (K15).
- Design: K14 dan K15 baru; `docs/keputusan.md`: baris K14 dan K15 sebagai asumsi yang menunggu konfirmasi.
- Test:
  - `web/tests/room-form.test.ts`;
  - `web/e2e/rooms-panel.spec.ts`:
    - kode tidak ada;
    - data tersimpan tampil, kode dan sumber sebagai teks, dan hanya `monthlyPrice` yang terkirim (payload aksi diperiksa);
    - dimuat ulang tetap ada, dan halaman kamar publik menampilkan harga baru;
    - tanpa perubahan;
    - koneksi putus, lalu `NOT_FOUND` sungguhan (dokumen dihapus lewat Admin SDK sesudah halaman terbuka), dengan isian tetap;
    - kamar simulasi dengan label di atas form dan sumber tetap sesudah simpan;
    - dokumen fasilitas lama: pesan K15, harga belum berubah, lalu simpan dengan fasilitas memindahkan dokumen itu ke bentuk baru;
  - `web/e2e/firebase-bundle.spec.ts`: halaman ubah tidak memuat SDK Firebase browser.
- R3.5 untuk daftar katalog: `/` masih tempat sementara milik `public-catalog`; yang diuji di sini halaman kamar publik.

## Task 12 — Status, verifikasi, dan keaktifan (23 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 12-1 | `e2e/rooms-panel.spec.ts` sesudah build | Lulus | 24 test lulus pada run pertama, termasuk 6 test baru task 12. Dua test task 11 diubah lebih dulu supaya memakai label simulasi yang pertama, karena halaman ubah kini memuat label itu dua kali (di atas dan di dekat tombol verifikasi, R5.6). | Lulus |
| 12-2 | Percobaan negatif: status yang tampil mengikuti pilihan, bukan nilai tersimpan (`StatusBadge status={selected}`), dan pilihan tidak dikembalikan setelah gagal | Gagal | 3 gagal, 3 lulus. "shows the failure and the stored status when saving fails (R4.6)" gagal sesuai harapan. Perintah `sed` percobaan ini juga mengganti baris penyelaras pilihan, sehingga "makes an inactive room active …" ikut gagal. "keeps the sources of a simulated room …" gagal karena memakai teks status sebagai tanda simpan selesai. Test itu kini menunggu pesan "Status tersimpan: Terisi." lebih dulu. Berkas dikembalikan, SHA-256 sama. | Lulus |
| 12-3 | Gerbang lengkap: lint, tsc, `npm run test:all`, `npm run test:e2e` | Lulus | lint dan tsc bersih. Unit 48 berkas, 834 test lulus. Emulator 37 berkas, 634 test lulus. e2e 110 test lulus. | Lulus |

Berkas:

- `web/components/rooms/`:
  - `status-control.tsx`: status tersimpan dengan "Diperbarui {WIB}", tiga pilihan, dan "Simpan status". Gagal: pesan, dan pilihan kembali ke status tersimpan. Pilihan mengikuti status tersimpan bila status itu berubah dari bagian lain halaman.
  - `verification-control.tsx`: "Tandai terverifikasi" atau "Kembalikan ke draf" lewat `updateRoomAction`, keterangan bahwa draf tidak tampil di katalog, dan label simulasi di dekat tombol. Pesan kolom dari server, misalnya harga wajib, ditampilkan.
  - `activity-control.tsx`: "Nonaktifkan" dengan dialog `<dialog>` ("Batal" atau "Ya, nonaktifkan"), dan "Aktifkan kembali" dengan keterangan bahwa status menjadi Belum terkonfirmasi dengan waktu baru.
  - `notice.tsx`: pesan berhasil (`role="status"`) dan gagal (`role="alert"`), dipindah dari `room-form.tsx`.
- `web/app/pengelola/(panel)/kamar/[code]/page.tsx`: bagian "Status", "Verifikasi", dan "Keaktifan" sesudah form data.
- Test `web/e2e/rooms-panel.spec.ts`, di 360 px:
  - tiga status dan waktunya, dibandingkan dengan `statusUpdatedAt` di dokumen;
  - sumber status `interview` menjadi `manager`;
  - status sama memperbarui waktu;
  - kamar simulasi dengan sumber tetap;
  - gagal lewat koneksi putus, lalu `NOT_FOUND` sungguhan, dengan status tersimpan tetap tampil;
  - verifikasi tanpa harga ditolak dengan pesannya, lalu terverifikasi tampil di `/kamar/{code}`, dan kembali ke draf memberi halaman tidak ditemukan;
  - nonaktifkan dengan dialog, batal tidak mengubah apa pun, lalu ya;
  - **aktifkan kembali**: kamar tidak aktif `available` dengan waktu status 1 Januari 2026 pukul 07.00 WIB menjadi Belum terkonfirmasi. Di layar tampil waktu baru yang sama dengan dokumen, verifikasi tetap Terverifikasi, dan daftar kamar menampilkan status dan waktu yang sama.
- Halaman publik untuk kamar draf atau tidak aktif dijawab 200 dengan halaman tidak ditemukan (notFound di dalam Suspense, temuan task 18 spec 1), jadi test membaca judul halaman di tab kedua, bukan kode status.
- Daftar katalog (R5.3, R5.4 untuk `/`) menunggu `public-catalog`.

## Task 13 — Unggah foto dari browser (23 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 13-1 | Spike pembuat foto uji (skrip di scratchpad, `node --import tsx`) | JPEG di atas 5 MB dengan Orientation 6 dan GPS | 16.717.561 byte. `rawExif`: `hasExif` benar, `orientation` 6, `hasGps` benar; tanpa GPS: `hasGps` salah. `sharp` membaca 4000 × 3000 dengan orientasi 6. Setelah diputar tegak, 3000 × 4000 dengan atas merah (183, 12, 28) dan bawah biru (22, 5, 208). | Lulus |
| 13-2 | `tests/exif-reader.test.ts`, `photo-resize.test.ts`, `photo-upload-messages.test.ts` | Lulus | 6, 4, dan 1 test lulus. File di test pembaca berupa byte tetap, bukan hasil pembuat atau `sharp`. | Lulus |
| 13-3 | `e2e/rooms-photos.spec.ts` sesudah build | Lulus | Run pertama: 5 lulus, 1 gagal. `request.postDataBuffer()` bernilai `null` untuk body multipart berisi blob di Chromium. Berkas yang dikirim halaman kini ditangkap lewat pembungkus `fetch` (`addInitScript`). Setelah itu 6 lulus. | Gagal, diperbaiki |
| 13-4 | Percobaan negatif (b), atas permintaan pemilik repo: pembuat foto tanpa GPS | Gagal di pemeriksaan awal | Test unggah gagal di `expect(rawExif(photo.bytes)).toEqual({ hasExif: true, orientation: 6, hasGps: true })`, sebelum unggah. Berkas dikembalikan, SHA-256 sama. | Lulus |
| 13-5 | Percobaan negatif (a): berkas asli dikirim, pengecilan dilewati | Gagal | Test unggah gagal: "Foto tersimpan." tidak muncul dalam 30 detik, dan layar tetap "Mengunggah foto…". Temuan: kiriman 16,7 MB ke route yang menolak lewat Content-Length (413 dengan `Connection: close`, T42) tidak mendapat jawaban di browser dalam 30 detik. Tidak diselidiki, karena form selalu memperkecil foto lebih dulu. Berkas dikembalikan, SHA-256 sama. | Lulus |
| 13-6 | Gerbang lengkap: lint, tsc, `npm run test:all`, `npm run test:e2e` | Lulus | lint dan tsc bersih. Unit 51 berkas, 845 test lulus. Emulator 37 berkas, 634 test lulus. e2e 116 test lulus. | Lulus |

Berkas:

- `web/lib/photo-resize.ts` (K5): `createImageBitmap` dengan `imageOrientation: "from-image"`, kanvas dengan sisi terpanjang paling besar 1600 px, JPEG 0,85; `resizedSize`.
- `web/components/rooms/photo-manager.tsx`:
  - hitungan "{n} dari 8 foto" dan daftar foto (tampilan);
  - form unggah dengan `accept` tiga format tanpa `capture`, dan pengingat tetap;
  - alt dengan placeholder `photoAltText`;
  - status memperkecil, mengunggah, berhasil, dan gagal dengan `message` server;
  - 503 dan koneksi putus menampilkan tombol "Muat ulang daftar foto";
  - form nonaktif pada 8 foto.
- Halaman ubah: bagian "Foto".
- `web/tests/fixtures/exif-photo.ts` (pembuat foto uji, `sharp` tanpa metadata dan blok EXIF yang ditulis tangan) dan `web/tests/fixtures/exif-reader.ts` (pembaca EXIF JPEG dan WebP byte demi byte).
- `web/e2e/photo-upload-helpers.ts`: salinan pesan 503 T53 dan batas 5 MB, dicek sama dengan aslinya oleh `tests/photo-upload-messages.test.ts`; body multipart buatan; GIF 1 × 1.
- Test `web/e2e/rooms-photos.spec.ts`, di 360 px:
  - foto uji diperiksa lebih dulu (di atas 5 MB, Orientation 6, GPS ada);
  - berkas yang dikirim browser: JPEG 1200 × 1600, tanpa GPS, tanpa orientasi, lebih kecil dari asli;
  - ketiga objek di bucket emulator: thumb 480 × 640, large 1200 × 1600, og 1200 × 630, tanpa GPS, dan large tegak (atas merah, bawah biru);
  - alt kosong tersimpan `null`, dan foto tampil tanpa memuat ulang halaman;
  - berkas rusak tanpa kiriman;
  - 413 dan 415 dari server sungguhan (isi kiriman diganti di `page.route`, lalu diteruskan ke server);
  - 503: kiriman diteruskan dan tersimpan, browser dijawab 503 dengan pesan T53, tombol muat ulang memperlihatkan foto itu;
  - koneksi putus (K7);
  - batas 8 foto.
- `web/e2e/helpers.ts`: `photoBucket()`.
- Berkas bukti spec 1, daftar `gcp-deployment`: uji **[nyata]** unggah foto kamera HP di Cloud Run dan pemeriksaan tanpa GPS. Foto asli yang memuat lokasi tidak pernah di-commit.
- Tidak diuji di sini, tetap **[belum terverifikasi]**: konversi HEIC di iPhone, dan `imageOrientation` di browser HP lama.

## Task 14 — Hapus, urutkan, dan teks alternatif foto (23 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 14-1 | lint dan tsc | Bersih | Bersih. | Lulus |
| 14-2 | `e2e/rooms-photos.spec.ts` sesudah build | Lulus | 10 test lulus (6 dari task 13, 4 baru). | Lulus |
| 14-3 | Percobaan negatif: tombol naik dan turun mengirim urutan lama | Gagal | Test naik dan turun gagal di urutan daftar (Expected dan Received berbeda satu baris); 3 test lain lulus. Berkas dikembalikan, SHA-256 sama. | Lulus |
| 14-4 | Gerbang lengkap: lint, tsc, `npm run test:all`, `npm run test:e2e` | Lulus | lint dan tsc bersih. Unit 51 berkas, 845 test lulus. Emulator 37 berkas, 634 test lulus. e2e 120 test lulus. | Lulus |

Berkas:

- `web/components/rooms/photo-list.tsx` (baru), dipakai `photo-manager.tsx`:
  - per foto: tombol "Naik" dan "Turun" (R8.5), "Hapus" dengan dialog konfirmasi, dan form teks alternatif dengan "Simpan teks";
  - foto pertama ditandai "(sampul)", dan keterangan sampul tetap ada (R8.6);
  - berhasil: pesan, lalu halaman membaca kamar lagi;
  - gagal: pesan dari server, dan daftar tetap sesuai data tersimpan (R8.9); urutan basi, foto tidak ditemukan, dan koneksi putus menampilkan tombol "Muat ulang daftar foto" (R8.4).
- Test `web/e2e/rooms-photos.spec.ts`, di 360 px:
  - naik dan turun mengubah urutan dokumen; sampul halaman kamar publik dan `og:image` mengikuti foto pertama;
  - hapus hanya setelah konfirmasi (batal tidak mengubah apa pun); ketiga objek foto terhapus menjawab 404 di `/foto/...` dan hilang dari bucket; foto berikutnya menjadi sampul dan `og:image`;
  - teks alternatif tersimpan (dirapikan), tampil sebagai alt; teks kosong tersimpan `null` dan alt kembali "Foto kamar {kode}";
  - urutan basi (foto ketiga ditambah lewat Admin SDK setelah halaman terbuka) memberi `VALIDATION_ERROR` sungguhan dengan pesan K3 dan tombol muat ulang;
  - koneksi putus saat hapus: pesan K13, dan daftar serta dokumen tetap tiga foto.
- Tidak diuji di sini: sampul di daftar katalog `/`, karena halaman itu masih tempat sementara milik `public-catalog`. Diuji di `public-catalog`. `SERVICE_UNAVAILABLE` sungguhan dari Firestore tidak bisa dicapai lewat halaman ubah, karena halaman itu sendiri gagal dimuat saat Firestore mati; jalur gagal aksinya diuji lewat koneksi putus, dan jawaban `SERVICE_UNAVAILABLE` aksi foto sudah diuji di task 8.
