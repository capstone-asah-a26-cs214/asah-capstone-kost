# Tasks — popular-rooms

> **Status:** ditulis 24 November 2026 dari `requirements.md` dan `design.md` di folder ini, yang disetujui pemilik repo pada tanggal yang sama (rincian P1 sampai P6 diterima). Daftar task disetujui pemilik repo pada 24 November 2026, dan semua 7 task selesai pada tanggal yang sama. Kotak centang tiap task menunjukkan keadaan terakhir.
>
> **Penanda:** sama dengan `requirements.md` dan `design.md`. "Rn.m" menunjuk kriteria `requirements.md` spec ini; "`project-foundation` n.m" dan "`public-catalog` Rn.m" menunjuk kriteria spec lain. **[mandiri]**: task yang tidak bergantung pada task spec lain (bagian "Urutan lintas spec"). "CPn" menunjuk "Correctness Properties" di `design.md`.
>
> **Pelaporan:** indikator "Kamar paling diminati" di Project Plan tetap **tidak diklaim terpenuhi**, juga setelah task terakhir selesai (`requirements.md`, kepala berkas).

## Urutan lintas spec

Spec `room-dashboard` dan `popular-rooms` tidak saling memakai hasil. Keduanya hanya memakai mekanisme spec 1 sampai 4 yang sudah selesai. Urutan yang diusulkan:

1. `room-dashboard` task 1 sampai 7.
2. `popular-rooms` task 1 sampai 7.

Alasannya `CLAUDE.md` bagian 3: spec 6 menyusul spec 2 sampai 5. Semua task di spec ini **[mandiri]** terhadap `room-dashboard`, jadi urutan di atas boleh diubah hanya bila pemilik repo memintanya. Di dalam satu spec, task dikerjakan menurut nomornya; baris "Menunggu" menyebut task yang harus selesai lebih dulu.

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
- Perubahan pada spec `project-foundation` (bentuk hasil `getMostAskedRooms`, T47) ditulis di `design.md` spec itu lebih dulu, di commit task yang sama, baru kode (`CLAUDE.md` bagian 2). Aturan hitung, jendela, seri, label, dan kriteria 16.x tidak berubah.
- Hasil uji dicatat di `docs/testing/popular-rooms.md`, yang dibuat di task 1. Bila task mengubah nama test yang dirujuk `docs/testing/project-foundation-bukti.md`, berkas itu diperbarui di commit yang sama.
- Klik hanya ditanam di emulator. Tidak ada klik buatan yang ditulis ke proyek sungguhan, dan tidak ada perintah ke proyek Google Cloud sungguhan di spec ini (R3.3).
- Data test berupa kamar buatan atau simulasi berlabel, tanpa Rp600 ribu, dengan nama dan tipe tanpa kata terlarang R2.2 (R6.2).
- Tampilan mengikuti `docs/tampilan.md`, bagian "Katalog `/`". Tidak ada pasangan warna baru dan tidak ada paket baru; `web/tests/design-tokens.test.ts` tetap lulus.

## Tasks

- [x] **1. Catatan uji dan format periode** **[mandiri]**
  - Selesai 24 November 2026. Bukti di `docs/testing/popular-rooms.md`, bagian "Task 1". Singkatan "Okt" dan "Des" terbukti sesuai design.
  - Buat `docs/testing/popular-rooms.md`.
  - `formatClickPeriod({ start, end, days })` di `web/lib/room-format.ts`: tanggal dan bulan singkat `id-ID` dengan zona UTC atas tanggal WIB, tanda pisah en tanpa spasi, tahun di belakang, lalu "({days} hari, WIB)"; tahun di kedua tanggal bila tahunnya berbeda (P2).
  - **[belum terverifikasi]** Singkatan bulan ICU di Node.js 24.16.0 ("Okt", "Des"). Bila keluarannya berbeda dari contoh pemilik repo, berhenti dan laporkan sebelum mengubah format.
  - Bukti: `web/tests/room-format.test.ts`:
    - `{ start: "2026-10-25", end: "2026-11-23", days: 30 }` menjadi persis "25 Okt–23 Nov 2026 (30 hari, WIB)";
    - beda tahun menjadi "28 Des 2026–26 Jan 2027 (30 hari, WIB)";
    - hasil sama dengan `TZ` proses yang berbeda (UTC dan Asia/Jakarta, lewat proses anak);
    - percobaan negatif: tanda pisah sementara diganti "-", dan test teks persis harus gagal.
  - _Requirements: R1.3; P2_

- [x] **2. Penanda simulasi pada hasil `getMostAskedRooms`** **[mandiri]**
  - Selesai 24 November 2026. Bukti di `docs/testing/popular-rooms.md`, bagian "Task 2".
  - Lebih dulu, `.kiro/specs/project-foundation/design.md`: baris T47 dan bentuk `MostAskedRoom` mendapat `isSimulated`, dengan catatan bahwa aturan hitung tidak berubah.
  - `web/lib/server/whatsapp-clicks.ts`: `isSimulated = room.isDataSimulated || room.isStatusSimulated` dari kamar publik yang sudah dibaca, tanpa pembacaan tambahan (P1).
  - Bukti: `web/tests/emulator/most-asked-rooms.test.ts`:
    - harapan `toEqual` pada `rooms` ditambah `isSimulated`;
    - kamar dengan `dataSource` atau `statusSource` `simulated` mendapat `isSimulated` benar, kamar lain salah;
    - CP5: untuk klik yang sama, urutan dan peringkat sama apa pun penanda simulasinya;
    - percobaan negatif: kamar simulasi sementara diurutkan ke bawah, dan test CP5 harus gagal.
  - _Requirements: R5.5, R5.6; P1; `project-foundation` 16.9, 16.13 (tetap)_

- [x] **3. Tampilan bagian: `MostAskedView` dan `MostAskedLoading`** **[mandiri]**
  - Selesai 24 November 2026. Bukti di `docs/testing/popular-rooms.md`, bagian "Task 3".
  - `web/components/catalog/most-asked-rooms.tsx`: `MostAskedView` murni dengan masukan `{ result }` atau `{ failed: true }` sesuai P4 sampai P6, dan `MostAskedLoading` "Memuat daftar paling banyak ditanyakan…" dengan `role="status"` (P3). Konstanta teks diekspor untuk test.
  - Bukti: berkas baru `web/tests/most-asked-view.test.ts` dengan `renderToStaticMarkup`:
    - berisi: urutan dan peringkat seri (5, 5, 3 menjadi 1, 1, 3), teks "Peringkat" khusus pembaca layar, tautan `/kamar/{code}`, label "Simulasi" hanya untuk `isSimulated`, nama kosong, "{n} klik tombol WhatsApp", dan tanpa "Rp", `<img>`, atau pil status (CP1);
    - kalimat sumber dan periode dengan kedua tanggal di `<time dateTime>`;
    - kosong: `emptyMessage`, sumber, periode, dan tanpa `<ol>` (CP4);
    - gagal: teks P6, tautan "Muat ulang" ke `/`, tanpa `emptyMessage` dan tanpa kalimat periode (CP4);
    - CP3 untuk ketiga keadaan: teks dan atribut `aria-label` serta `title` tanpa kata terlarang R2.2, tanpa membedakan huruf besar dan kecil;
    - tanpa emoji; `design-tokens.test.ts` lulus tanpa pasangan warna baru;
    - percobaan negatif: kata "populer" sementara di sebuah `aria-label`, dan test CP3 harus gagal; keadaan gagal sementara memuat `emptyMessage`, dan test CP4 harus gagal.
  - Menunggu: task 1.
  - _Requirements: R1.2, R1.3, R1.4, R1.5, R1.6, R1.7, R2.1, R2.2, R2.3, R3.1, R4.1, R4.2, R6.1, R7.3; P3 sampai P6_

- [x] **4. Bagian di katalog dan e2e isi** **[mandiri]**
  - Selesai 24 November 2026. Bukti di `docs/testing/popular-rooms.md`, bagian "Task 4". Test katalog, alur utama, dan `ml-down` yang ada tetap lulus tanpa perubahan.
  - `MostAskedRooms` (async) di berkas yang sama: `await connection()`, `getMostAskedRooms()`, lalu `MostAskedView`; `SERVICE_UNAVAILABLE` menjadi keadaan gagal; error lain diteruskan ke `app/error.tsx`.
  - `web/app/(public)/page.tsx`: komentar C1 `popular-rooms` diganti Suspense sendiri dengan `MostAskedLoading`, sesudah Suspense `CatalogRooms` dan sebelum `CatalogContact`; komentar kepala berkas diperbarui; komentar tempat widget chat tetap.
  - Bukti: berkas baru `web/e2e/most-asked.spec.ts`, dengan dokumen `whatsappClickDays` ditanam di emulator dari `dayWindow(new Date())` yang dihitung sekali di awal test:
    - letak: bagian ini sesudah daftar kamar dan sebelum `#tanya-pengelola` di DOM;
    - klik hari ini dan hari ke-29 dihitung, hari ke-30 tidak; setiap angka sama dengan jumlah `counts.{kode}` yang ditanam (CP2);
    - peringkat seri tampil sama, dalam urutan hasil;
    - kamar draf dan tidak aktif dengan klik tidak tampil (CP6);
    - kamar simulasi dengan klik tampil dengan label "Simulasi";
    - HTML awal `request.get("/")` memuat judul dan baris bagian;
    - percobaan negatif: jendela sementara 31 hari, dan test hari ke-30 harus gagal.
  - Menunggu: task 2 dan 3.
  - _Requirements: R1.1, R1.4, R1.5, R5.2, R5.3, R5.5, R5.6, R5.7, R7.4_

- [x] **5. E2E kesegaran, kosong, dan gagal** **[mandiri]**
  - Selesai 24 November 2026. Bukti di `docs/testing/popular-rooms.md`, bagian "Task 5".
  - `web/e2e/most-asked.spec.ts`.
  - Bukti:
    - satu `POST /api/whatsapp-clicks` tanpa sesi, lalu muat ulang, dan angka kamar itu bertambah satu, tanpa build ulang;
    - `POST` yang sama dengan cookie sesi pengelola tidak menambah angka;
    - kosong tanpa klik, dan kosong tanpa kamar publik: judul, `emptyMessage`, sumber, dan periode;
    - Firestore mati (server standalone `FIRESTORE_DOWN_SERVER`, pola `catalog.spec.ts`): teks gagal P6 di bagian ini, tanpa `emptyMessage`; "Tanya pengelola", Lokasi, dan "Bagikan katalog" tetap tampil;
    - percobaan negatif: `SERVICE_UNAVAILABLE` sementara merender keadaan kosong, dan test Firestore mati harus gagal.
  - Menunggu: task 4.
  - _Requirements: R3.1, R3.2, R4.2, R4.3, R5.1, R5.4_

- [x] **6. E2E tampilan dan ketahanan** **[mandiri]**
  - Selesai 24 November 2026. Bukti di `docs/testing/popular-rooms.md`, bagian "Task 6". Percobaan negatif menemukan celah: `title` elemen bagian itu sendiri belum diperiksa; test diperbaiki di task ini.
  - `web/e2e/most-asked.spec.ts` dan `web/e2e/ml-down.spec.ts`.
  - Bukti:
    - 360 px dan 1280 px tanpa gulir mendatar; setiap baris tautan minimal 44 px;
    - tidak ada request ke host selain `kost-web` sebelum "Tampilkan peta" diketuk (pola `catalog.spec.ts`);
    - teks bagian dan atribut `aria-label` serta `title` di browser tanpa kata terlarang R2.2;
    - tanpa data pengunjung atau waktu klik di bagian ini;
    - `kost-ml` mati: `ml-down.spec.ts` menemukan judul bagian ini di `/`.
  - Menunggu: task 4.
  - _Requirements: R2.2, R6.1, R7.1, R7.2, R7.5, R7.6_

- [x] **7. Berkas bukti dan pemeriksaan akhir**
  - Selesai 24 November 2026. Bukti di `docs/testing/popular-rooms.md`, bagian "Task 7", termasuk tabel setiap kriteria dan tangkapan layar. Indikator "Kamar paling diminati" tetap tidak diklaim.
  - `docs/testing/project-foundation-bukti.md`: baris 16.10, 16.11, dan 16.12 menunjuk test spec ini, dan `popular-rooms` dihapus dari daftar "Dibawa ke spec lain". `web/tests/evidence-map.test.ts` harus lulus.
  - `docs/testing/popular-rooms.md`:
    - tabel setiap kriteria R1.1 sampai R7.7 dengan test atau catatannya, dan semua percobaan negatif dengan hasilnya;
    - R3.3: bagian ini terbukti hanya dengan data emulator; belum ada klik nyata di `kost-web` yang di-deploy;
    - R7.7: susunan sudah di `docs/tampilan.md` sejak fase design;
    - indikator "Kamar paling diminati" tidak diklaim terpenuhi.
  - Pemeriksaan: tanpa Rp600 ribu, email, atau kunci di berkas yang diubah spec ini; `npm run test:all` dan `npm run test:e2e` lulus dengan log.
  - Menunggu: task 1 sampai 6.
  - _Requirements: semua kriteria spec ini (rekap), termasuk R3.3, R6.2, R7.7; `project-foundation` 16.10, 16.11, 16.12_
