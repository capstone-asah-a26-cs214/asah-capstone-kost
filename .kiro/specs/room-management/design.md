# Design — room-management

> **Status:** ditulis 22 November 2026 dan disetujui pemilik repo pada tanggal yang sama, dengan jawaban di bagian akhir. Requirements disetujui pemilik repo pada tanggal yang sama. Tasks ada di `tasks.md`.
>
> **Perubahan 23 November 2026, disetujui pemilik repo pada tanggal yang sama:** bagian "Arahan tampilan" serta K16 sampai K19, dari arahan tampilan pemilik repo (`docs/tampilan.md`).
>
> **Perubahan 24 November 2026, dari tinjauan tangkapan layar pemilik repo (task 17):** K16 dan K17 diubah, K20 ditambahkan, dan urutan bagian halaman ubah diubah (R3.8). Lanjutan pada hari yang sama: label verifikasi di baris hanya "Draf" (K17, R1.2). Kelima rincian [turunan] task 17 diterima pemilik repo, 24 November 2026. Lalu label simulasi di baris menjadi "Simulasi" (K17, R1.3, R1.10; `public-catalog` task 9a).
>
> **Perubahan 8 Desember 2026, keputusan pemilik repo:** bagian "Addendum 8 December 2026" di akhir berkas (R12, R13; K21 sampai K28), termasuk pengecualian sempit pada penjaga repository untuk satu fungsi hapus kamar.
>
> **Judul bagian:** judul tingkat dua memakai nama baku Kiro dalam bahasa Inggris, seperti `project-foundation/design.md`. Isinya berbahasa Indonesia.
>
> **Penanda:**
>
> - **[turunan]**: rincian yang saya tetapkan supaya requirement bisa dikerjakan dan diuji. Nomornya **K1**, **K2**, dan seterusnya, di tabel "Rincian turunan"; awalan K membedakannya dari T1 sampai T66 di spec `project-foundation` dan A1 sampai A10 di spec `admin-auth`. K1 sampai K11 diterima pemilik repo, 22 November 2026 (K11 menyusul pada hari yang sama).
> - **[asumsi]** dan **[belum terverifikasi]**: seperti di `requirements.md` spec ini.
> - **PERUBAHAN BENTUK DOKUMEN**: menandai perubahan pada dokumen `rooms/{code}` yang sudah berisi data di proyek sungguhan.
> - "`project-foundation` n.m" menunjuk kriteria spec 1; "Rn.m" menunjuk kriteria `requirements.md` spec ini.
>
> **Yang diperiksa (22 November 2026):** kode di `web` pada commit `1ceba7f`, terutama `lib/server/rooms.ts`, `lib/schemas/room.ts`, `lib/schemas/photo.ts`, `lib/server/photo-store.ts`, `lib/server/storage.ts`, `lib/server/revalidate.ts`, `lib/server/admin-action.ts`, `components/panel/admin-gate.tsx`, `scripts/seed-sample-room.ts`, `tests/rooms-repository-guard.test.ts`; `docs/api-contract.md` 3.1; `data/simulated/sample-room.json`.
>
> **Hasil uji:** semua 17 task selesai (24 November 2026). Hasil dan bukti per kriteria ada di `docs/testing/room-management.md` (bagian "Task 15" sampai "Task 17"). Bagian "Testing Strategy" tetap rencananya.

## Overview

Spec ini membuat layar pengelolaan kamar di atas repository dan route unggah spec 1:

- daftar kamar, tambah kamar, dan halaman ubah (data, status, verifikasi, keaktifan, foto);
- delapan Server Action baru, semuanya lewat `adminAction()`;
- empat operasi repository baru dan satu perubahan pada `setRoomStatus`;
- pengecilan foto di browser dan penanganan semua jawaban route unggah, termasuk 503 "mungkin tersimpan";
- fasilitas baku: **PERUBAHAN BENTUK DOKUMEN**, dengan skrip migrasi yang hanya direncanakan di fase ini.

Tidak ada route API baru dan kontrak `docs/api-contract.md` tidak berubah: Server Action bukan bagian kontrak (1.1), route unggah 3.1 dipakai apa adanya, dan fasilitas yang dikirim ke `kost-ml` (4.4) tetap daftar teks.

## Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser HP pengelola"]
        F["Form kamar, status,<br>verifikasi, keaktifan"]
        U["Form unggah<br>(perkecil ke JPEG 1600 px)"]
        G["Daftar foto:<br>naik, turun, hapus, alt"]
    end
    subgraph Web["kost-web"]
        P["Halaman panel<br>AdminGate + Suspense"]
        A["(panel)/actions.ts<br>adminAction()"]
        R["POST /api/admin/rooms/{code}/photos<br>(spec 1)"]
        RM["lib/server/rooms.ts"]
        PS["lib/server/photo-store.ts"]
        RV["revalidateRoomPages"]
    end
    FS[("Firestore rooms")]
    ST[("Cloud Storage")]

    F --> A
    G --> A
    U --> R
    P --> RM
    A --> RM
    A --> PS
    R --> PS
    PS --> RM
    RM --> FS
    PS --> ST
    A --> RV
    R --> RV
```

Aturan batas yang dipakai:

- Halaman membaca lewat `listAdminRooms` dan `getAdminRoom`, pembacaan yang sama dengan katalog dan dashboard (`project-foundation` 7.7).
- Semua penulisan Firestore lewat `rooms.ts`; semua penulisan Storage lewat `storage.ts`, dipanggil dari `photo-store.ts`.
- Aksi yang mengubah data tidak mengalihkan (`project-foundation` 9.11). Halaman yang berpindah, lewat `router.push` atau `router.refresh` di komponen klien.

## Components and Interfaces

### Arahan tampilan

Ditambahkan 23 November 2026 dari arahan tampilan pemilik repo, dan disetujui pemilik repo pada tanggal yang sama. Warna, huruf, bentuk, ikon, dan susunan layar mengikuti `docs/tampilan.md`. Token, huruf, ikon, dan `web/components/ui/status-pill.tsx` dibuat di `public-catalog` task 4a; kepala panel gelap di `admin-auth` task 10 (A13). Spec ini memakainya di task 16:

- `/pengelola/kamar`: judul "Kamar" dengan tautan "Tambah kamar" di kanan, kotak jumlah (K16), daftar kamar aktif sebagai baris kartu (K17), lalu bagian "Tidak aktif" (K18).
- Form tambah dan ubah, kontrol status, verifikasi, keaktifan, dan pengelola foto memakai gaya form halaman masuk (K19).
- Task 17 (tinjauan tangkapan layar, 24 November 2026): kotak jumlah berwarna status (K16), baris yang lebih ringkas (K17), bagian Status paling atas di halaman ubah (R3.8), dan tombol pilih foto (K20).
- Kontras (R10.6) dibuktikan `web/tests/design-tokens.test.ts` dari `public-catalog` task 4a. Target sentuh (R10.7) dibuktikan `MIN_TOUCH_TARGET_PX` di test panel yang sudah ada.

### Halaman

Semua di bawah `web/app/pengelola/(panel)/`, masing-masing dengan `AdminGate` di dalam `<Suspense>` dan tampilan memuat, sehingga test penjaga halaman panel spec 1 tetap lulus tanpa diubah (R9.1).

| Path | Berkas | Isi |
| --- | --- | --- |
| `/pengelola/kamar` | `kamar/page.tsx` | `listAdminRooms()`. Daftar terurut kode (R1.1). Kosong: keterangan dan tautan ke `/pengelola/kamar/baru` (R1.5). `AppError` `SERVICE_UNAVAILABLE`: pesan gagal dengan tautan muat ulang, bukan keterangan kosong (R1.6). |
| `/pengelola/kamar/baru` | `kamar/baru/page.tsx` | Form tambah. `requestId` dibuat di komponen klien saat form dipasang dan disimpan di state, sehingga simpan ulang dari form yang sama memakai ID yang sama (R2.1, R2.9). Pembuatnya `newRequestId()` di `web/lib/room-form.ts`, UUID versi 4 dari `crypto.getRandomValues`, bukan `crypto.randomUUID()`: yang kedua hanya ada di secure context, jadi tidak ada di HP yang membuka server pengembang lewat alamat LAN `http://` (diubah saat task 10, bagian K13). |
| `/pengelola/kamar/{code}` | `kamar/[code]/page.tsx` | `getAdminRoom(code)`. `null` memanggil `notFound()` (R3.2). Bagian: label simulasi, status, data kamar, verifikasi, keaktifan, foto. Status paling atas sejak task 17 (R3.8). |
| (tidak ditemukan) | `kamar/[code]/not-found.tsx` | "Kamar tidak ditemukan." dan tautan ke `/pengelola/kamar` (R3.2). |

Kepala panel dengan tautan "Kamar" datang dari spec `admin-auth` (A3 di sana), yang memenuhi R1.9.

### Komponen `web/components/rooms/`

| Komponen | Jenis | Isi |
| --- | --- | --- |
| `room-list.tsx` | server | Baris: foto sampul (`thumb.webp` lewat `/foto`, dengan sesi), kode, tipe, nama, harga (`formatMonthlyPrice`) atau "Harga belum diisi", status dan waktu pendek WIB, label "Draf" untuk kamar draf saja (label "Terverifikasi" dan label keaktifan "Aktif"/"Tidak aktif" dibuang di task 17 dan lanjutannya, 24 November 2026; keaktifan ditunjukkan bagiannya, R1.2, K17), dan label "Simulasi" (R1.3, R1.10; teks diubah 24 November 2026). Status belum terkonfirmasi memakai gaya netral, berbeda dari tersedia (R1.4, R4.5). |
| `room-form.tsx` | klien | Satu komponen untuk tambah dan ubah. Validasi di browser dengan `roomCreateSchema` atau `roomUpdateSchema` yang sama dengan repository (R2.4). Pesan per kolom dari `details` hasil aksi (R2.5). Status `idle`, `saving`, `saved`, `failed`; tombol nonaktif selama `saving` (R2.10). |
| `facility-fields.tsx` | klien | Kotak centang daftar baku, mulai tidak tercentang pada form tambah (R11.1, R11.2), dan daftar "Fasilitas lainnya" dengan tombol tambah dan hapus baris. Kotak "AC" tampil di kelompok yang sama, tetapi terikat ke field `hasAc`, bukan ke `facilities` (R11.9). Karena `hasAc` wajib tanpa nilai bawaan (`project-foundation` 6.12), AC berupa pilihan "Ada AC" atau "Tanpa AC" yang mulai belum dipilih, bukan satu kotak centang yang tidak tercentang berarti "tanpa AC" (R2.3). |
| `source-note.tsx` | server | Sumber data dan sumber status sebagai teks: "Pengelola", "Wawancara tim", atau "Simulasi" (R3.7, R4.4). Form tambah menuliskan "Sumber data dan sumber status: pengelola" (R2.12). |
| `simulated-badge.tsx` | server | Label "Data simulasi" dan "Status hunian simulasi" dengan teks, bukan hanya warna (R1.10, R5.6, R5.7). Teksnya dari `lib/room-format.ts`, sama dengan halaman publik (R1.3). |
| `status-control.tsx` | klien | Tiga pilihan Tersedia, Terisi, Belum terkonfirmasi, status berlaku, dan "Diperbarui {tanggal WIB}" (R4.1 sampai R4.3, R4.6). |
| `verification-control.tsx` | klien | "Tandai terverifikasi" atau "Kembalikan ke draf", keterangan bahwa draf tidak tampil di katalog, dan pesan harga wajib dari server (R5.1 sampai R5.6). |
| `activity-control.tsx` | klien | "Nonaktifkan" dengan dialog konfirmasi, atau "Aktifkan kembali" dengan keterangan bahwa status menjadi belum terkonfirmasi (R6.1, R6.4). |
| `photo-manager.tsx` | klien | Form unggah, daftar foto, naik, turun, hapus dengan konfirmasi, ubah teks alternatif, hitungan "{n} dari 8 foto", dan pengingat foto (R7, R8). |

Setelah aksi berhasil:

- form tambah: `router.push("/pengelola/kamar/{code}")` (R2.8);
- aksi lain dan unggah: `router.refresh()`, sehingga halaman membaca ulang dokumen tanpa memuat ulang seluruh halaman (R7.6).

`changedFields(initial, current)` di `web/lib/room-form.ts` (baru, murni) memilih kolom yang berubah untuk form ubah. Hasil kosong membuat form menampilkan pesan skema "Belum ada kolom yang diubah. Ubah minimal satu kolom." tanpa memanggil aksi (R3.3).

### Server Action baru

Semua di `web/app/pengelola/(panel)/actions.ts`, dengan bentuk `adminAction(schema, handler, revalidateAfterRoomChange)`. `handler` mengembalikan `{ code }`, sehingga revalidasi memakai fungsi yang sama dengan aksi lain (R8.8; `project-foundation` T39). Test penjaga 9.10 dan 9.12 memanggil semuanya tanpa diubah (R9.2).

| Aksi | Masukan (skema) | Memanggil | Kriteria |
| --- | --- | --- | --- |
| `createRoomAction` | `roomCreateSchema` | `createRoom` | R2 |
| `updateRoomAction` | `{ code, patch }`, `patch` dengan `roomUpdateSchema` tanpa `dataSource` dan `statusSource` | `updateRoom` | R3, R5 |
| `setRoomStatusAction` | `{ code, status }` | `setRoomStatus` | R4 |
| `deactivateRoomAction` | `{ code }` | `deactivateRoom` | R6.1 sampai R6.3 |
| `reactivateRoomAction` | `{ code }` | `reactivateRoom` | R6.4 sampai R6.7 |
| `deletePhotoAction` | `{ code, photoId }` | `removeRoomPhoto`, lalu `deleteRoomPhotoFiles` | R8.1 sampai R8.3 |
| `reorderPhotosAction` | `{ code, photoIds }` | `reorderRoomPhotos` | R8.4 sampai R8.6 |
| `setPhotoAltTextAction` | `{ code, photoId, altText }` | `setRoomPhotoAltText` | R8.7 |

Aturan sumber dari jawaban pemilik repo (R2.12, R3.7, R4.7, R4.8) **[turunan K1]**:

- `createRoomAction` menerima `dataSource` dan `statusSource` hanya bernilai `manager`. Skema aksinya mempersempit `roomCreateSchema` dengan `z.literal("manager")` untuk kedua field. Form mengirimnya secara tertulis, jadi `project-foundation` 6.12 tetap berlaku.
- `updateRoomAction` memakai skema yang tidak punya `dataSource` dan `statusSource`, jadi form ubah tidak bisa mengubah sumber. Skrip tim tetap memakai `updateRoom` langsung.
- Aturan sumber status saat status berubah ada di repository (di bawah), sehingga berlaku untuk setiap pemanggil.

Skema masukan baru berada di `web/lib/schemas/room.ts` (aksi kamar) dan `web/lib/schemas/photo.ts` (aksi foto), tanpa impor dari `lib/server`.

### Repository `web/lib/server/rooms.ts`

Operasi baru dan yang berubah. Setiap operasi menulis dalam satu transaksi di dalam `firestoreWrite` (`project-foundation` 6.21), tanpa `FieldValue`, `set`, `delete`, atau `batch`, dan merujuk dokumen lewat `roomRef()`, sehingga larangan di `tests/rooms-repository-guard.test.ts` tetap berlaku. Daftar `KNOWN_EXPORTS` di test itu diperbarui.

| Fungsi | Perilaku |
| --- | --- |
| `setRoomStatus(code, status)` (berubah) | Transaksi: baca dokumen; tidak ada menjadi `NOT_FOUND`. Tulis `status`, `statusUpdatedAt`, dan `updatedAt` dengan satu waktu server. Bila `statusSource` bukan `simulated` dan `dataSource` bukan `simulated`, tulis juga `statusSource: "manager"`; bila salah satunya `simulated`, kedua sumber tidak disentuh (R4.7, R4.8) **[turunan K2]**. Sebelumnya satu `update()` tanpa membaca (`project-foundation` T33). |
| `reactivateRoom(code)` (baru) | Transaksi. Tidak ada: `NOT_FOUND` tanpa dokumen baru (R6.7). Sudah aktif: tidak menulis apa pun dan berhasil (R6.5). Tidak aktif: `isActive: true`, `status: "unconfirmed"`, `statusUpdatedAt` dan `updatedAt` waktu server yang sama, aturan sumber status seperti `setRoomStatus`, dan `verificationStatus` tidak disentuh (R6.4, R6.6). |
| `removeRoomPhoto(code, photoId)` (baru) | Transaksi: tulis ulang `photos` tanpa entri itu, dan `updatedAt`. ID yang tidak tercantum: tidak menulis dan mengembalikan `{ removed: false }` (R8.3). Mengembalikan `{ removed: true }` bila entri dihapus. |
| `reorderRoomPhotos(code, photoIds)` (baru) | Transaksi: `photoIds` harus berisi tepat ID foto yang ada, masing-masing sekali. Bila tidak, `VALIDATION_ERROR` dengan pesan "Daftar foto sudah berubah. Muat ulang daftar foto, lalu atur urutannya lagi." (R8.4). Urutan sama dengan yang tersimpan: berhasil tanpa menulis. |
| `setRoomPhotoAltText(code, photoId, altText)` (baru) | Transaksi: teks dirapikan dan divalidasi dengan aturan `altText` di `photoEntrySchema` (paling panjang 150 karakter; kosong menjadi `null`), lalu entri itu ditulis ulang. ID tidak tercantum: `NOT_FOUND` dengan "Foto tidak ditemukan. Muat ulang daftar foto." (R8.7) **[turunan K3]**. |

`deactivateRoom` tidak berubah.

### Objek foto

`deleteRoomPhotoFiles(code, photoId)` (baru) di `web/lib/server/photo-store.ts` menghapus ketiga path (`photoObjectPath` untuk `thumb.webp`, `large.webp`, `og.jpg`) lewat `deleteObject` di `storage.ts`. Objek yang sudah tidak ada dianggap berhasil (`project-foundation`, modul `storage`).

Urutan di `deletePhotoAction` **[turunan K4]**:

1. `removeRoomPhoto`. Gagal di sini menjadi hasil gagal dengan pesan coba lagi (`SERVICE_UNAVAILABLE`), dan foto tetap tampil (R8.9).
2. Bila `removed` benar, `deleteRoomPhotoFiles`. Kegagalan di sini hanya dicatat ke log dengan jenis error, tanpa kode kamar atau ID foto, dan aksi tetap berhasil. Objek yang tersisa tidak pernah tersaji, karena `/foto/...` hanya melayani ID yang tercantum (R8.2; `project-foundation` 12.4).

Objek yatim tidak dibersihkan otomatis di spec ini. Jumlahnya kecil dan tercatat di log; pembersihan bisa menjadi skrip tim kelak.

### Unggah foto di browser

`web/lib/photo-resize.ts` (baru, hanya browser) **[turunan K5]**:

```ts
export async function resizeForUpload(file: File): Promise<{ ok: true; blob: Blob } | { ok: false; message: string }>;
```

- `createImageBitmap(file, { imageOrientation: "from-image" })`; bila gagal (berkas tidak terbaca), hasilnya pesan "Berkas ini tidak bisa dibaca. Pilih foto JPEG, PNG, atau WebP." dan tidak ada yang dikirim (R7.3).
- Sisi terpanjang diperkecil sampai paling besar 1600 px (tidak diperbesar), digambar ke kanvas, lalu `canvas.toBlob(..., "image/jpeg", 0.85)` (R7.2).
- Berkas asli tidak dikirim bila pengecilan berhasil, dan tidak ada yang ditulis ke penyimpanan browser (R7.8).
- Input: `<input type="file" accept="image/jpeg,image/png,image/webp">` (R7.3). Tanpa atribut `capture`, supaya pengelola bisa memilih galeri atau kamera **[turunan K6]**.

`photo-manager.tsx` mengirim `FormData` berisi `file` (blob JPEG) dan `alt_text` ke `POST /api/admin/rooms/{code}/photos` dengan `fetch` (kontrak 3.1):

- 201: `router.refresh()` dan pesan berhasil (R7.6).
- Error: `message` dari amplop error ditampilkan apa adanya untuk 400, 401, 403, 404, 409, 413, 415, 422, dan 502 (R7.4).
- 503: `message` dari server, yang menyatakan foto mungkin sudah tersimpan, dan tombol "Muat ulang daftar foto" yang menjalankan `router.refresh()` sebelum pengelola mengunggah lagi (R7.5).
- Jaringan putus atau jawaban bukan JSON: pesan "Unggahan tidak sampai ke server. Periksa sambungan, lalu muat ulang daftar foto sebelum mencoba lagi." **[turunan K7]**.
- 8 foto: form nonaktif dengan "Batas 8 foto sudah tercapai. Hapus satu foto untuk menambah yang baru." (R7.7).
- Pengingat tetap di atas form: "Foto tidak boleh menampilkan penghuni, barang pribadi, atau dokumen." (R7.9).
- Kolom teks alternatif: placeholder dari `photoAltText(code, null)`, dan kosong dikirim sebagai teks kosong, yang disimpan `null` (R7.1).

### Teks alternatif bawaan

`photoAltText(code: string, altText: string | null): string` di `web/lib/room-format.ts` mengembalikan `altText` bila ada, dan "Foto kamar {kode}" bila tidak (R7.10). Satu fungsi ini dipakai:

- halaman panel spec ini;
- katalog dan halaman detail (spec `public-catalog`);
- teks alternatif gambar pratinjau tautan di `web/lib/server/room-metadata.ts`;
- chatbot bila kelak membutuhkannya (spec `model-service-chatbot`; kontrak 4.4 sekarang tidak mengirim foto).

Halaman kamar minimal di spec 1 sudah memakai teks yang sama secara langsung (`` `Foto kamar ${room.code}` ``); task spec ini menggantinya dengan fungsi itu.

## Data Models

### PERUBAHAN BENTUK DOKUMEN: fasilitas di `rooms/{code}`

| Field | Sebelum | Sesudah |
| --- | --- | --- |
| `facilities` | `string[]` teks bebas, paling banyak 20 butir, masing-masing 1 sampai 50 karakter | `FacilityKey[]`: kunci dari daftar baku, tanpa duplikat, disimpan dalam urutan daftar baku |
| `otherFacilities` | tidak ada | `string[]`, isian "Fasilitas lainnya": masing-masing 1 sampai 50 karakter setelah dirapikan, paling banyak 10 butir **[turunan K8]** |

- Keduanya wajib dikirim saat membuat kamar; daftar kosong boleh. Tidak ada nilai bawaan (`project-foundation` 6.12).
- Daftar baku berupa konstanta `FACILITY_OPTIONS` di `web/lib/schemas/facilities.ts` (baru), tanpa impor dari `lib/server`. Usulan isinya **[asumsi]**, menunggu konfirmasi UMKM lewat Bondan (R11.1):

  | Kunci | Label |
  | --- | --- |
  | `bed` | Kasur |
  | `wardrobe` | Lemari |
  | `desk` | Meja belajar |
  | `chair` | Kursi |
  | `private_bathroom` | Kamar mandi dalam |
  | `fan` | Kipas angin |
  | `wifi` | Wi-Fi |

  Daftar ini dipakai sebagai daftar awal **[asumsi]**, ditambah AC (jawaban pemilik repo atas design). AC tampil di form bersama daftar ini, tetapi disimpan di field `hasAc` yang sudah ada, bukan sebagai kunci di `FACILITY_OPTIONS`, supaya satu fakta tidak punya dua tempat (R11.9). Menambah kunci kelak tidak butuh migrasi; mengganti label cukup mengubah konstanta; menghapus kunci butuh migrasi.
- **AC tidak pernah dua kali** (R11.9) **[turunan K11]**:
  - `otherFacilities` menolak teks "AC" (tanpa membedakan huruf besar dan kecil, setelah dirapikan) dengan pesan "Gunakan pilihan AC, bukan fasilitas lainnya.";
  - `toPublicFacilities` dan pembacaan dokumen lama membuang teks "AC" dari fasilitas, sehingga `facilities` publik tidak pernah memuat AC; halaman publik menampilkan AC hanya dari `hasAc`, dan `toMlRoom` mengirimnya hanya sebagai `has_ac`;
  - `planFacilityMigration` membuang teks "AC". Bila dokumen itu `hasAc: false`, kamar itu dilewati dan dilaporkan sebagai konflik untuk diperiksa pengelola, tanpa mengubah `hasAc`.
- `roomCreateSchema`, `roomUpdateSchema`, dan `roomStateSchema` di `lib/schemas/room.ts` memakai `facilities: z.array(z.enum(FACILITY_KEYS))` dengan pemeriksaan duplikat dan `otherFacilities`. `ROOM_CONTENT_FIELDS` ikut memuat `otherFacilities`, sehingga `updateRoom` memeriksa keduanya dalam transaksi (R11.3).

**Bentuk publik** (`PublicRoom`): `facilities` tetap `string[]`, kini disusun `toPublicFacilities(facilities, otherFacilities)` (baru, murni, di `lib/schemas/facilities.ts`): label kunci dalam urutan daftar baku, lalu `otherFacilities` dalam urutan tersimpan (R11.4). Akibatnya:

- `PublicRoom` tidak berubah tipe;
- `toMlRoom` di `ml-client.ts` dan kontrak 4.4 tidak berubah;
- deskripsi pratinjau di `room-metadata.ts` tidak berubah;
- baris `facilities` di `project-foundation/design.md` bagian "Bentuk publik kamar" diubah dari "field dokumen dengan nama yang sama" menjadi "disusun dari `facilities` dan `otherFacilities`".

**Bentuk pengelola** (`AdminRoom`): `facilities: FacilityKey[]` dan `otherFacilities: string[]`, supaya form bisa mencentang kotak yang benar.

**Pembacaan dokumen lama** (R11.8) **[turunan K9]**: selama masa peralihan, string di `facilities` yang bukan kunci daftar baku dibaca sebagai fasilitas lainnya: masuk bentuk publik apa adanya (setelah label baku) dan masuk `otherFacilities` di bentuk pengelola. `otherFacilities` yang tidak ada dibaca sebagai daftar kosong. Pembacaan tidak pernah gagal karena bentuk lama.

### Dampak ke data yang sudah ada

- **Proyek sungguhan:** satu dokumen, `rooms/CONTOH-01` dari task 23 spec 1, dengan `facilities: ["Kasur", "Lemari", "Meja belajar"]`, `dataSource` dan `statusSource` `simulated`, dan satu foto.
- **Emulator dan test:** `data/simulated/sample-room.json`, `scripts/seed-sample-room.ts`, `tests/sample-room.test.ts`, dan test yang mengisi `facilities` lewat `e2e/helpers.ts` (`seedRoom`) memakai bentuk lama.
- **Sebelum migrasi**, di proyek sungguhan setelah image baru di-deploy:
  - katalog dan halaman kamar CONTOH-01 tetap tampil benar, karena pembacaan dokumen lama (K9);
  - `kost-ml` tetap menerima teks fasilitas yang sama;
  - setiap `updateRoom` ke CONTOH-01 gagal `VALIDATION_ERROR` pada `facilities`, karena keadaan dokumen diperiksa dengan skema baru. Ubah status, nonaktifkan, dan foto tidak terdampak, karena tidak memeriksa fasilitas.
- **Image lama dengan dokumen yang sudah dimigrasi** (bila deploy dibatalkan): image lama menampilkan kunci `bed`, `wardrobe`, `desk` sebagai teks dan mengabaikan `otherFacilities`. Karena itu migrasi dijalankan sesudah image baru berjalan, bukan sebelumnya.

### Rencana migrasi (tidak dijalankan di fase ini)

Skrip `web/scripts/migrate-facilities.ts`, perintah `npm run migrate-facilities`, dibuat di task spec ini dan diuji di emulator saja (R11.6) **[turunan K10]**. Polanya mengikuti `seed-sample-room.ts`:

1. Mencetak tujuan (emulator `demo-` atau proyek sungguhan beserta ID-nya). Untuk proyek sungguhan, berhenti bila `GOOGLE_APPLICATION_CREDENTIALS` terisi (`keyFileRefusal`, `project-foundation` 10.12).
2. Membaca semua dokumen lewat fungsi repository dan menyusun rencana per kamar: kode, kunci baku baru, dan fasilitas lainnya baru. Tidak mencetak data lain. Fungsi bacanya `listRoomFacilityRecords()` di `rooms.ts`, yang mengembalikan `code`, `facilities`, `otherFacilities`, dan `hasAc` apa adanya, tanpa pembacaan dokumen lama, karena `listAdminRooms` sudah menormalkan dokumen lama dan membuang "AC" (K9, K11), sehingga dokumen lama dan konflik AC tidak terlihat lewat fungsi itu **[turunan K12]**.
3. Kamar yang sudah berbentuk baru (semua isi `facilities` berupa kunci dan `otherFacilities` ada) dilewati, jadi skrip aman diulang.
4. Meminta konfirmasi dengan mengetik "ya". Jawaban lain berhenti tanpa menulis.
5. Menulis lewat `updateRoom(code, { facilities, otherFacilities })`, yang memvalidasi keadaan akhir dalam transaksi. Field lain, status, dan waktunya tidak berubah, kecuali `updatedAt`.
6. Mencetak jumlah kamar yang diubah, dilewati, dan gagal.

Pemetaan (`planFacilityMigration`, murni, diuji unit): setiap teks dirapikan; teks yang sama dengan label baku tanpa membedakan huruf besar dan kecil menjadi kuncinya; teks "AC" dibuang dengan aturan K11; teks lain masuk `otherFacilities` dalam urutan asli; duplikat dibuang. Untuk CONTOH-01 hasilnya `facilities: ["bed", "wardrobe", "desk"]` dan `otherFacilities: []`. Bila isi daftar baku berubah setelah konfirmasi UMKM, pemetaan mengikuti daftar yang berlaku.

Di repo, `data/simulated/sample-room.json` dan `seed-sample-room.ts` diubah ke bentuk baru di task yang sama, tetap berlabel data simulasi.

Menjalankan skrip ke proyek sungguhan **[nyata]** adalah langkah spec `gcp-deployment`, sesudah image baru di-deploy dan sebelum panel kamar dipakai, dengan persetujuan pemilik repo untuk perintah itu (R11.7; `CLAUDE.md` bagian 12). Butir ini masuk daftar yang dibawa ke `gcp-deployment` di `docs/testing/project-foundation-bukti.md`.

### Field lain

Tidak ada field baru selain `otherFacilities`. Aturan sumber, aktifkan kembali, dan urutan foto memakai field yang sudah ada (`statusSource`, `isActive`, `status`, `statusUpdatedAt`, urutan array `photos`).

## Correctness Properties

| No | Sifat |
| --- | --- |
| KP1 | **Sumber simulasi.** Untuk setiap kamar dengan `dataSource` atau `statusSource` `simulated`, tidak ada aksi panel yang mengubah kedua field itu. |
| KP2 | **Sumber status pengelola.** Untuk setiap kamar lain, setiap perubahan status lewat panel, termasuk aktifkan kembali, meninggalkan `statusSource` bernilai `manager` dan `statusUpdatedAt` baru dalam penulisan yang sama. |
| KP3 | **Aktifkan kembali aman diulang.** Memanggil `reactivateRoom` dua kali sama dengan memanggilnya sekali, dan memanggilnya untuk kamar aktif tidak mengubah dokumen. |
| KP4 | **Urutan foto.** Setiap urutan yang tersimpan adalah permutasi dari ID foto yang ada; tidak ada entri yang hilang atau bertambah lewat aksi urut. |
| KP5 | **Foto terhapus tidak tersaji.** Setelah `deletePhotoAction` berhasil, `/foto/{code}/{photoId}/...` menjawab 404 untuk semua orang, walaupun objeknya masih tersisa. |
| KP6 | **Fasilitas publik.** Untuk setiap dokumen, baru atau lama, bentuk publik `facilities` berupa daftar teks tanpa kunci mentah dari daftar baku dan tanpa "AC", sehingga AC hanya datang dari `hasAc` di halaman publik dan di data ke `kost-ml`. |
| KP7 | **Migrasi.** Menjalankan pemetaan dua kali memberi hasil yang sama dengan sekali, dan setiap teks lama muncul tepat sekali di hasil, sebagai kunci atau sebagai fasilitas lainnya. |

## Error Handling

| Keadaan | Perilaku | Kriteria |
| --- | --- | --- |
| Isian tidak sah | Pesan per kolom; isian dipertahankan | R2.4, R2.5, R3.4, R11.3 |
| Kode sudah dipakai | `DUPLICATE_ROOM_CODE` dengan kodenya; isian dipertahankan | R2.6 |
| Firestore tidak terjangkau saat simpan | `SERVICE_UNAVAILABLE`; isian dan `requestId` dipertahankan; simpan ulang aman | R2.9, R3.4 |
| Firestore tidak terjangkau saat membaca daftar atau halaman ubah | Pesan gagal dengan tautan muat ulang | R1.6 |
| Verifikasi tanpa harga | Pesan harga wajib; kamar tetap draf | R5.2 |
| Kode tidak ada | `NOT_FOUND`; halaman tidak ditemukan dengan tautan ke daftar | R3.2, R6.7 |
| Urutan foto basi | `VALIDATION_ERROR` dengan ajakan memuat ulang | R8.4 |
| Hapus objek foto gagal | Aksi berhasil; dicatat di log tanpa data | R8.2 |
| Cloud Storage tidak terjangkau saat unggah | 502 `message` dari route | R7.4 |
| Hasil unggah tidak pasti | 503 "mungkin tersimpan" dan tombol muat ulang | R7.5 |
| Berkas tidak terbaca browser | Pesan format; tidak ada kiriman | R7.3 |
| Dokumen fasilitas lama | Tampil benar; `updateRoom` menolak sampai dimigrasi | R11.8 |
| Dua perangkat menyimpan bersamaan | Simpan terakhir berlaku (risiko, di bawah) | R3.6 |
| Sesi tidak sah atau tidak bisa diperiksa | Perilaku `AdminGate` dan `adminAction()` spec 1 | R9.1, R9.2 |

## Testing Strategy

Rencana; belum ada yang dijalankan.

**Vitest unit (`npm test`):**

- Skema: fasilitas (kunci di luar daftar, duplikat, lainnya kosong, lebih dari 10), aksi tambah yang hanya menerima `manager`, aksi ubah tanpa sumber, aksi foto.
- `changedFields`, `toPublicFacilities` (termasuk dokumen lama), `planFacilityMigration` (CONTOH-01, huruf besar dan kecil, duplikat, teks "AC" dengan `hasAc` benar dan salah, diulang dua kali), `photoAltText`.
- AC tidak dua kali (R11.9, KP6): `toPublicFacilities` tidak pernah mengembalikan "AC", termasuk untuk dokumen lama berisi "ac" atau " AC "; `otherFacilities` menolak "AC"; `toMlRoom` di `ml-client.test.ts` mengirim AC hanya sebagai `has_ac`. Tampilan publik diuji e2e di spec `public-catalog`: teks AC tepat sekali di kartu dan halaman detail.
- `rooms-repository-guard.test.ts` dengan `KNOWN_EXPORTS` baru; larangan `FieldValue`, `set`, `delete`, `batch` tetap.
- Test penjaga aksi panel (`panel-actions-guard.test.ts`): ekspor baru tercatat sebagai hasil `adminAction()` dan tidak mengalihkan.

**Vitest emulator (`npm run test:emulator`):**

- `setRoomStatus`: kamar `manager`, `interview`, dan `simulated`; sumber status menjadi `manager` kecuali kamar simulasi (KP1, KP2).
- `reactivateRoom`: tidak aktif, sudah aktif, kode tidak ada, verifikasi dipertahankan, status `unconfirmed` dengan waktu baru (KP3).
- `removeRoomPhoto`, `reorderRoomPhotos`, `setRoomPhotoAltText`, termasuk urutan basi dan ID tidak tercantum.
- `deletePhotoAction` dengan Storage emulator: objek terhapus; Storage dibuat gagal setelah entri terhapus, aksi tetap berhasil, dan `/foto` menjawab 404 (KP5).
- Test penjaga 9.10 dan 9.12 memanggil aksi baru tanpa sesi, dengan cookie tidak sah, dan tanpa claim; data tidak berubah.
- Skrip migrasi lewat proses anak, seperti test `seed-sample-room`: rencana dicetak tanpa data lain; jawaban selain "ya" tidak menulis; "ya" menulis; dijalankan lagi melewati semua kamar; proyek sungguhan dengan `GOOGLE_APPLICATION_CREDENTIALS` terisi ditolak.

**Playwright (360 px, build standalone dengan emulator):**

Berkas `web/e2e/rooms-panel.spec.ts`. Data kamar buatan atau simulasi berlabel, tanpa Rp600 ribu (R10.5).

- Daftar: kosong, berisi (urutan kode, label simulasi, belum terkonfirmasi tidak bergaya tersedia), dan gagal lewat server standalone dengan `FIRESTORE_EMULATOR_HOST` ke port tertutup (R1).
- Tambah: kolom tanpa nilai bawaan, tidak ada kolom sumber, pesan per kolom, kode duplikat, tipe sama, berhasil lalu berpindah ke halaman ubah, dimuat ulang tetap ada (R2). 503 lewat `page.route` ke request aksi, lalu simpan ulang dengan `requestId` yang sama (R2.9).
- Ubah: kode sebagai teks, hanya kolom berubah, tanpa perubahan (R3).
- Status, verifikasi, nonaktifkan dan aktifkan kembali, termasuk kamar simulasi yang sumbernya tetap (R4 sampai R6).
- Unggah: foto uji dari `web/tests/fixtures`, ukuran yang terkirim paling besar 1600 px dan berjenis JPEG; berkas tidak terbaca; 413 dan 415 dari server dengan berkas asli lewat `setInputFiles` tanpa pengecilan; 503 tiruan lewat `page.route` dengan tombol muat ulang; batas 8 (R7).
- Naik, turun, hapus, teks alternatif; sampul di katalog berubah (R8).
- Lebar 360 px tanpa gulir mendatar di setiap halaman (R10.1).
- Arahan tampilan (task 16): angka kotak jumlah sama dengan jumlah kamar aktif dan terverifikasi per status di dokumen emulator, tanpa draf dan tanpa kamar tidak aktif, dengan jumlah draf di bawahnya (R1.11); test emulator bahwa `summarizeCatalogRooms(await listAdminRooms())` sama dengan hitungan per status dari `listPublicRooms()` pada data campuran (R1.11); baris draf dengan "Belum tampil di katalog" (R1.12); kamar aktif lebih dulu, lalu bagian "Tidak aktif" (R1.1); kontrol setinggi minimal 44 px (R10.7).

Alur utama lengkap (R10.4) ditulis di spec `public-catalog`.

**Tidak diuji di sini:** konversi HEIC di iPhone (**[belum terverifikasi]**, diuji di iPhone nanti); migrasi ke proyek sungguhan (R11.7, **[nyata]**, `gcp-deployment`).

## Design Decisions

### Ditetapkan pemilik repo, 22 November 2026

Jawaban atas requirements dan jawaban lanjutan, lihat `requirements.md` bagian "Jawaban pemilik repo". Jawaban atas design ada di bagian akhir berkas ini; jawaban tentang AC ditulis sebagai R11.1 dan R11.9.

### Rincian turunan

K1 sampai K11 diterima pemilik repo, 22 November 2026; K11 diterima sesudah design disetujui. K12 ditambahkan di task 3 dan diterima lewat rencana kerja pemilik repo, 23 November 2026. K13 sampai K15 ditambahkan saat layar panel dibuat (task 10 dan 11) dan diterima pemilik repo, 23 November 2026. K16 dan K17 diubah, dan K20 ditambahkan, di task 17 dari tinjauan tangkapan layar pemilik repo, 24 November 2026; rincian [turunan] di dalamnya diterima pemilik repo pada tanggal yang sama, dan label "Terverifikasi" dibuang dari baris (K17, lanjutan task 17).

| No | Hal | Rincian |
| --- | --- | --- |
| K1 | Sumber di aksi | `createRoomAction` hanya menerima `manager` untuk kedua sumber; `updateRoomAction` tidak menerima sumber. |
| K2 | Sumber status di repository | `setRoomStatus` dan `reactivateRoom` menulis `statusSource: "manager"` kecuali bila `dataSource` atau `statusSource` `simulated`. `setRoomStatus` menjadi transaksi (mengubah `project-foundation` T33). |
| K3 | Teks alternatif untuk ID tidak tercantum | `NOT_FOUND` dengan ajakan memuat ulang, berbeda dari hapus foto yang aman diulang. |
| K4 | Urutan hapus foto | Entri lebih dulu dalam transaksi, lalu objek; kegagalan hapus objek hanya dicatat. |
| K5 | Pengecilan | `createImageBitmap` dengan orientasi EXIF, kanvas, JPEG kualitas 0,85, sisi terpanjang paling besar 1600 px. |
| K6 | Pemilih berkas | `accept` tiga format, tanpa `capture`. |
| K7 | Unggahan putus | Pesan untuk memeriksa sambungan dan memuat ulang daftar foto. |
| K8 | Batas fasilitas lainnya | Paling banyak 10 butir, masing-masing 1 sampai 50 karakter. |
| K9 | Pembacaan dokumen lama | Teks yang bukan kunci dibaca sebagai fasilitas lainnya; `otherFacilities` yang tidak ada dibaca kosong. |
| K10 | Skrip migrasi | `npm run migrate-facilities` dengan langkah di "Rencana migrasi". |
| K11 | AC di daftar fasilitas | Pilihan "Ada AC" atau "Tanpa AC" di kelompok fasilitas, mulai belum dipilih, terikat ke `hasAc`. Teks "AC" ditolak di `otherFacilities`, dibuang dari fasilitas publik dan dari dokumen lama, dan dibuang saat migrasi; dokumen dengan teks "AC" dan `hasAc: false` dilewati sebagai konflik. Diterima pemilik repo, 22 November 2026. |
| K12 | Fungsi baca untuk skrip migrasi | `listRoomFacilityRecords()` di `rooms.ts`: satu pembacaan koleksi yang sama dengan daftar lain, hanya `code`, `facilities`, `otherFacilities`, dan `hasAc` apa adanya. Hanya dipakai `migrate-facilities`. Ditambahkan saat task 3, karena bentuk pengelola sudah menormalkan dokumen lama. Diterima pemilik repo lewat rencana kerja, 23 November 2026. |
| K13 | Aksi yang jawabannya tidak sampai | `callAction()` di `web/lib/action-client.ts` membungkus pemanggilan Server Action dari komponen klien. Hasil gagal `adminAction()` diteruskan apa adanya. Bila pemanggilan melempar (jaringan putus, jawaban terputus, atau jawaban yang bukan jawaban aksi, misalnya 503 dari proxy), hasilnya gagal dengan kode klien `CONNECTION_LOST` dan pesan "Permintaan tidak sampai ke server atau jawabannya terputus. Periksa sambungan, lalu coba lagi." Form tambah memakai pesannya sendiri, yang menyebut bahwa simpan ulang aman karena ID permintaannya sama. Dibuktikan di task 10 (Next.js 16.4.6): jawaban 503 lewat `page.route` membuat promise aksi ditolak, dan halaman tidak berpindah. Juga: `requestId` dari `crypto.getRandomValues` (baris `/pengelola/kamar/baru` di atas). Ditambahkan saat task 10. Diterima pemilik repo, 23 November 2026. |
| K14 | Kolom yang dikirim form ubah | `changedFields` membandingkan nilai seperti skema membacanya: spasi di tepi teks, titik ribuan harga, dan urutan kotak fasilitas bukan perubahan. `facilities` dan `otherFacilities` dikirim berdua bila salah satunya berubah, supaya keadaan yang diperiksa repository selalu punya keduanya dalam bentuk baru. Ditambahkan saat task 11. Diterima pemilik repo, 23 November 2026. |
| K15 | Form ubah untuk dokumen fasilitas lama | Bila simpan tanpa fasilitas ditolak karena fasilitas tersimpan masih bentuk lama (R11.8), form menampilkan di kelompok fasilitas: "Fasilitas kamar ini masih tersimpan dengan bentuk lama, jadi perubahan lain belum bisa disimpan. Periksa pilihan fasilitas, ubah bila perlu, lalu simpan lagi: fasilitas ikut tersimpan bersama perubahan ini." Simpan berikutnya dari form itu selalu mengirim kedua field fasilitas, sehingga dokumen itu tersimpan dalam bentuk baru. Teks lama tampil sebagai fasilitas lainnya (K9) dan tidak dipetakan otomatis ke kunci; pemetaan tetap tugas `migrate-facilities`. Ditambahkan saat task 11. Diterima pemilik repo, 23 November 2026. |
| K16 | Kotak jumlah di daftar | Tiga kotak "Tersedia", "Belum terkonfirmasi", dan "Terisi" dari fungsi murni baru `summarizeCatalogRooms` di `rooms.ts`, dihitung dari hasil `listAdminRooms` yang sama dengan daftar, tanpa pembacaan kedua. Fungsi itu memakai `summarizeRooms` atas kamar terverifikasi untuk jumlah per status (aturan yang sama dengan `isPublicRoom`: aktif dan terverifikasi; status di luar daftar dihitung belum terkonfirmasi), dan `drafts` dari `summarizeRooms` atas semua kamar. `summarizeRooms` dan ringkasan dashboard, yang menghitung draf (`docs/keputusan.md`, nomor 6), tidak berubah. Keterangan di atas kotak: "Kamar yang tampil di katalog." Di bawah kotak: "{n} draf belum tampil di katalog.", atau "Tidak ada draf." bila n = 0 **[turunan]**. Kamar tidak aktif tidak dihitung. Ditambahkan 23 November 2026 dari arahan tampilan; diubah pemilik repo pada tanggal yang sama supaya angkanya sama dengan katalog. Diubah pemilik repo, 24 November 2026 (task 17): setiap kotak berlatar warna statusnya, dengan label dan angka berwarna teks status: tersedia `available-bg` #E3F1EE dengan `available-ink` #0B5A4F, belum terkonfirmasi `unconfirmed-bg` #FFF6D6 dengan `unconfirmed-ink` #5F4700, dan terisi #E4E6E5 dengan #2B3434. Nama token terisi `occupied-soft-bg` dan `occupied-soft-ink`, dan kotak tanpa garis (diterima pemilik repo, 24 November 2026). Pasangan warnanya ada di `docs/tampilan.md`. Di antara judul dan daftar hanya ada kalimat di atas kotak dan baris draf (R1.11). |
| K17 | Baris kartu | Satu tautan per kamar ke halaman ubah, setinggi minimal 44 px. Isinya: gambar kecil 56 × 56 px (`thumb.webp`, atau kotak foto pengganti), kode, tipe dan harga, `StatusPill`, label "Terverifikasi" berupa pil bergaris netral tanpa ikon centang, atau "Draf" berupa pil bergaris putus netral, supaya keduanya tidak menyerupai status tersedia (R1.4), label "Data simulasi", dan ikon panah. Baris draf bergaris putus-putus dengan teks "Belum tampil di katalog" (R1.12). Ditambahkan 23 November 2026 dari arahan tampilan; disetujui pemilik repo pada tanggal yang sama. Diubah pemilik repo, 24 November 2026 (task 17), supaya baris lebih ringkas: kode dan tipe (dengan nama bila ada) di satu baris, lalu harga, lalu satu baris label (`StatusPill`, "Terverifikasi" atau "Draf", dan "Data simulasi" dengan gaya pil bergaris netral yang sama), lalu waktu pendek "Diperbarui 23 Nov, 21.30" (WIB, `formatWibShortDateTime` di `web/lib/room-format.ts`, tanpa tahun seperti contoh pemilik repo). Tanpa label "Aktif" atau "Tidak aktif" (R1.2) dan tanpa kotak penjelasan simulasi, yang tetap di halaman ubah (R1.3). Kamar yang hanya `statusSource`-nya simulasi juga diberi label "Data simulasi", karena status termasuk data kamar; halaman ubah tetap menulis kedua kalimat simulasi (diterima pemilik repo, 24 November 2026). Waktu ditulis dalam `<time dateTime>` dengan `title` berisi waktu lengkap (diterima pemilik repo, 24 November 2026). Lanjutan task 17 (pemilik repo, 24 November 2026): label "Terverifikasi" dibuang dari baris, karena terverifikasi adalah keadaan biasa; hanya kamar draf yang diberi label "Draf" (pil bergaris putus netral). Status verifikasi lengkap tetap di halaman ubah (R1.2, R5.1). Lanjutan berikutnya (pemilik repo, 24 November 2026, bersama `public-catalog` task 9a): label simulasi di baris menjadi "Simulasi", sama dengan kartu katalog, karena di 360 px label "Data simulasi" (103,9 px) di samping pil "Tersedia" (90,7 px) melebihi lebar isi baris (194 px) dan turun ke baris kedua (R1.3, R1.10). |
| K18 | Bagian "Tidak aktif" | Judul "Tidak aktif" dan baris kamar tidak aktif urut kode, berlatar `inactive-bg` #EEEBE5, sesudah semua kamar aktif (R1.1). Bila tidak ada kamar tidak aktif, bagian ini tidak tampil. Ditambahkan 23 November 2026 dari arahan tampilan; disetujui pemilik repo pada tanggal yang sama. |
| K19 | Gaya form panel | Seperti A14 `admin-auth`: kartu putih, kolom dan pilihan bergaris `control-line`, kotak error `error-bg`, tombol utama `accent` 48 sampai 52 px, dan tombol sekunder bergaris. Label, teks, dan perilaku form tidak berubah. Ditambahkan 23 November 2026 dari arahan tampilan; disetujui pemilik repo pada tanggal yang sama. |
| K20 | Tombol pilih foto | Rincian R7.11, diterima pemilik repo, 24 November 2026, termasuk teks di bawah tombol. Input berkas tetap ada di form dengan nama `file`, tetapi disembunyikan secara visual dengan `sr-only`, tidak dengan `hidden` atau `display: none`, supaya tetap bisa difokus keyboard dan dibaca pembaca layar. Label yang terhubung (`htmlFor`) tampil sebagai tombol sekunder bergaris setinggi minimal 44 px, bertuliskan "Pilih foto", dengan garis fokus saat input difokus (`has-[:focus-visible]`). Di bawahnya `p` dengan `aria-live="polite"` yang dirujuk `aria-describedby` input: "Belum ada foto dipilih." atau "Foto dipilih: {nama berkas}". Sesudah unggahan berhasil form dikosongkan dan teksnya kembali ke "Belum ada foto dipilih.". Saat form nonaktif (8 foto atau sedang mengunggah), tombol tampak nonaktif. Ditambahkan 24 November 2026 (task 17). |

### Perubahan pada `project-foundation`

Dikerjakan di task spec ini; `requirements.md` dan `design.md` spec 1 diubah lebih dulu, lalu kode (`CLAUDE.md` bagian 2):

- `design.md` "`rooms/{code}`": baris `facilities` dan baris baru `otherFacilities`, ditandai sebagai perubahan bentuk dokumen.
- `design.md` "Bentuk publik kamar": `facilities` disusun dari dua field.
- `design.md` "Penjaga data" dan T33: `setRoomStatus` menjadi transaksi dengan aturan sumber status. Disetujui pemilik repo, 22 November 2026; catatannya sudah ada di kedua tempat itu, dan isinya diganti di task yang mengubah `setRoomStatus`.
- `design.md` "Penjaga data": baris "Tidak ada migrasi skema" menunjuk skrip migrasi ini sebagai contoh pembaruan dokumen lama lewat skrip dengan persetujuan.
- `tests/rooms-repository-guard.test.ts`: `KNOWN_EXPORTS`.
- `data/simulated/sample-room.json`, `scripts/seed-sample-room.ts`, dan test-nya ke bentuk fasilitas baru.
- Berkas bukti spec 1: 6.24, 11.18, 11.19, 11.20, dan bagian 21.8 menunjuk test spec ini; daftar `gcp-deployment` memuat langkah migrasi.

### Dependensi baru

Tidak ada.

## Risks and Open Verification

- **Simpan terakhir yang berlaku** (R3.6, jawaban pemilik repo): dua perangkat yang mengubah kamar yang sama bisa saling menimpa tanpa peringatan. Diterima karena ada satu akun pengelola **[asumsi]**. Bila kelak ada lebih dari satu pengelola, pemeriksaan `updatedAt` saat menyimpan bisa ditambahkan.
- **HEIC di iPhone** **[belum terverifikasi]**: bahwa `accept` tanpa HEIC membuat iPhone memberikan JPEG. Diuji di iPhone saat demo atau di spec `gcp-deployment`.
- **`createImageBitmap` dengan `imageOrientation`** di browser HP lama **[belum terverifikasi]**. Server tetap memperbaiki orientasi (`project-foundation` 11.10), jadi akibat terburuknya pratinjau unggahan miring, bukan foto tersimpan miring.
- **Jendela sebelum migrasi:** CONTOH-01 tidak bisa diubah lewat `updateRoom` sampai skrip dijalankan. Karena CONTOH-01 adalah kamar simulasi untuk uji, dampaknya kecil.
- **Objek foto yatim** setelah hapus objek gagal: tidak tersaji, tetapi memakai ruang bucket sampai dibersihkan.

## Jawaban pemilik repo atas design (22 November 2026)

Nomor mengikuti pertanyaan yang diajukan bersama draf design ini. Design disetujui.

1. Daftar fasilitas baku dipakai sebagai daftar awal **[asumsi]**, ditambah AC, karena 4 kamar ber-AC (`CLAUDE.md` bagian 1). Isi akhirnya dikonfirmasi UMKM lewat Bondan. Jawaban lanjutan: AC tampil di daftar tetapi disimpan di `hasAc`, dan di halaman publik serta data ke `kost-ml` AC tidak pernah muncul dua kali, dengan test untuk itu (R11.9, K11).
2. K8: 10 butir cukup.
3. K5: kualitas 0,85.
4. K2: `setRoomStatus` menjadi transaksi; perubahan T33 dicatat di spec 1.
5. Urutan migrasi disetujui: image baru di-deploy dulu, lalu skrip dijalankan di `gcp-deployment` dengan persetujuan pemilik repo. CONTOH-01 tidak bisa diubah lewat form di antaranya.

Rincian turunan K1 sampai K10 diterima.

## Addendum 8 December 2026 — catalog-only panel and non-catalog room cleanup

Keputusan pemilik repo, 8 Desember 2026: Kost Umik Susi hanya punya 20 kamar, yaitu yang tampil di katalog publik. Kode yang diperiksa: `web` pada commit `b3d4f07`.

### Panel `/pengelola/kamar` (R12.1 sampai R12.4)

- `RoomList` (`web/components/rooms/room-list.tsx`) membagi kamar menjadi tiga: kamar katalog (aktif dan terverifikasi), draf aktif, dan tidak aktif. Kamar katalog tetap di `<ul aria-label="Daftar kamar">`.
- **K21 [turunan]:** draf aktif dan bagian "Tidak aktif" dibungkus `<details data-testid="hidden-rooms">` dengan `<summary>` "Tampilkan kamar nonaktif (N)". Alasannya: berfungsi tanpa JavaScript, komponen tetap komponen server, dan polanya sudah dipakai `room-filter-form.tsx`. Summary setinggi minimal 44 px. Teksnya dari satu fungsi `showHiddenRoomsText(n)` yang dipakai panel dan dashboard.
- Keadaan kosong: `rooms.length === 0` tetap memakai 1.5. Bila kamar katalog 0 tetapi N > 0, tampil "Belum ada kamar di katalog." di atas tombol.
- Kotak jumlah K16 dan baris jumlah draf tidak berubah.

### Dashboard (R12.5 sampai R12.8)

- `summarizeDashboard` (`web/lib/server/room-dashboard.ts`):
  - `total` = jumlah kamar katalog (= jumlah ketiga kotak);
  - field baru `hiddenRooms: { code, kind: "draft" | "inactive" }[]`, urut kode (draf dulu, lalu tidak aktif);
  - `expiredAvailability` hanya kamar katalog;
  - `inactive` dihapus karena digantikan `hiddenRooms`.
- `DashboardView`:
  - label total "kamar di katalog", dengan keterangan "Kamar aktif yang sudah terverifikasi. Draf dan kamar tidak aktif tidak dihitung.";
  - baris "n kamar tidak aktif" diganti `<details data-testid="dashboard-hidden-rooms">` dengan summary yang sama (K21), berisi tautan "Kamar {kode} · draf" atau "Kamar {kode} · tidak aktif" ke halaman ubah (`prefetch={false}`, seperti tautan lain di dashboard).
- `room-completeness.ts`: aturan tetap aktif dan bukan simulasi (draf ikut, tidak aktif tidak). `RoomCompletenessIssue` mendapat `isDraft`; baris kartu menampilkan label "draf" (R12.7). `expiredAvailableFromRooms` mendapat syarat terverifikasi (R12.8).

### Riwayat yang merujuk kamar terhapus (R12.9, R12.10)

- Indikator (`computeOccupancyIndicators`), ringkasan bulanan (`computeOwnerSummary`), dan kartu kelengkapan sudah mengulang dokumen kamar yang ada, bukan kode di event. Tidak ada perubahan perilaku; test baru membuktikan event, klik, kunjungan, dan perawatan dengan kode tanpa dokumen tidak menambah kamar kosong, hari terisi, atau error.
- `/pengelola/perawatan` sudah menampilkan lokasi sebagai "Kamar {kode}" tanpa membaca kamar; catatan lama tetap tampil sebagai riwayat.
- **K22 [turunan]:** `buildStatusHistoryCsv` melewati event yang `roomCode`-nya tidak ada di daftar kamar. Bila ada yang dilewati, baris terakhir CSV adalah baris keterangan 9 kolom: `jenis` = `keterangan`, `ke` = "{n} baris riwayat dilewati karena kamarnya sudah dihapus", kolom lain kosong. Alasannya: baris komentar `#` membuat jumlah kolom tidak seragam, sedangkan baris 9 kolom tetap terbaca pandas dan mudah disaring lewat `jenis`. Kontrak naik ke 0.23 (`docs/api-contract.md` 3.2), dan `data/data-dictionary.md` mencatat nilai `keterangan`.

### Penghapusan: pengecualian penjaga repository (R13.5, R13.13)

- **K23 [turunan]:** dua fungsi baru di `web/lib/server/rooms.ts`, satu-satunya modul yang menyentuh koleksi `rooms`:
  - `listRoomDocumentsForBackup()`: data mentah setiap dokumen kamar. `Timestamp` diubah menjadi `{ "__timestamp": "<ISO>" }` supaya JSON bisa dibaca ulang tanpa kehilangan jenis.
  - `deleteNonCatalogRoom(code)`: transaksi yang membaca dokumen. Tanpa dokumen hasilnya `"missing"`; dokumen publik (`isPublicRoom`) hasilnya `"refused-public"` tanpa menulis; selain itu `tx.delete(ref)` dan hasilnya `"deleted"`. Tidak menulis `roomStatusEvents`, karena riwayat tidak diubah.
- `tests/rooms-repository-guard.test.ts`:
  - `KNOWN_EXPORTS` ditambah kedua nama itu;
  - panggilan `delete` hanya boleh di dalam `deleteNonCatalogRoom`;
  - `recursiveDelete`, `set`, `batch`, dan `bulkWriter` tetap dilarang di mana pun;
  - test baru: `deleteNonCatalogRoom` dan `listRoomDocumentsForBackup` hanya disebut oleh `scripts/delete-non-catalog-rooms.ts` dan `lib/server/rooms.ts`, tidak oleh `app/`, `components/`, `lib/`, atau skrip lain.
- Komentar kepala `rooms.ts` ("no way to delete a room") diperbarui dengan pengecualian ini.

### Storage (R13.6, R13.7, R13.9)

- **K24 [turunan]:** `web/lib/server/storage.ts` mendapat `listObjects(prefix)` (path, ukuran, md5 dari metadata) dan `downloadObject(path)` (isi sebagai `Buffer`), keduanya dengan batas waktu yang sama dengan fungsi lain. Penghapusan memakai `deleteObject` yang sudah ada. Modul adaptor tetap satu-satunya yang menyentuh bucket.

### Skrip (R13.1 sampai R13.11)

- Modul murni `web/scripts/non-catalog-room-cleanup.ts`:
  - `EXPECTED_PUBLIC_ROOMS = 20`;
  - `isCatalogRoomData(data)`: aturan yang sama dengan `isPublicRoom` (aktif dan terverifikasi);
  - `planCleanup(rooms)`: sasaran, kamar publik, dan alasan penolakan (`public-count`, `public-target`);
  - `relatedCounts(...)`: jumlah event, klik, kunjungan, dan catatan perawatan per kode;
  - `buildManifest(...)` dan `checkBackup(manifest, targets, objects, files)`: setiap sasaran punya JSON, setiap objek punya salinan dengan ukuran dan md5 sama, dan tidak ada sasaran atau objek yang tidak tercatat;
  - teks baris laporan.
- CLI `web/scripts/delete-non-catalog-rooms.ts`, dengan pola `remove-shared-room-facilities.ts`:
  - `describeTarget`;
  - `keyFileRefusal`;
  - argumen tepat (R13.2);
  - kesalahan dicetak tanpa isi field atau nama bucket.
- **K25 [turunan], format cadangan** di folder `--backup-dir`:
  - `rooms/<code>.json`: `{ code, data }` mentah;
  - `photos/<code>/<photoId>/<file>`: salinan byte per byte;
  - `manifest.json`: `{ createdAt, targets: [{ code, objects: [{ path, size, md5 }] }] }`.
  - Manifest yang sudah ada tidak pernah ditimpa: `--dry-run` menolak folder yang sudah berisi `manifest.json` (dry-run kedua memakai folder baru), dan `--write` hanya membaca.
  - `--write` memeriksa bahwa setiap sasaran saat ini ada di manifest dengan objek yang sama. Kode di manifest yang dokumennya sudah tidak ada tidak diperiksa lagi; objek sisanya dihapus (R13.11).
- **K26 [turunan], urutan `--write`:**
  1. baca ulang kamar;
  2. penolakan R13.4 dan R13.5;
  3. periksa cadangan (R13.8);
  4. per sasaran: `deleteNonCatalogRoom`, lalu hapus objek di bawah `rooms/<code>/`;
  5. objek sisa milik kode di manifest yang dokumennya sudah tidak ada ikut dihapus (R13.11);
  6. baca ulang dan periksa sisa tepat 20 kamar publik (R13.10).
  - Dokumen dihapus lebih dulu daripada fotonya: bila kamar menjadi publik di antara pembacaan dan penghapusan, transaksi menolaknya dan fotonya tetap utuh.
- **K27 [turunan], data terkait:**
  - `roomStatusEvents`: hitung dokumen per `roomCode`;
  - `whatsappClickDays`: jumlah `counts[code]`;
  - `visitDays`: jumlah `rooms[code]`;
  - `maintenanceLogs`: hitung `location == code`;
  - `chatEvents` hanya menyimpan `roomCodesCount`, sehingga dicetak "tidak menyimpan kode kamar".
  - Pembacaan ini memakai konstanta koleksi yang sudah diekspor modul masing-masing, tidak menulis.
- `web/package.json`: `"delete-non-catalog-rooms"` dengan pola perintah skrip lain.

### Strategi uji (R12.12, R13.12)

- **Unit:**
  - `room-dashboard.test.ts`, `dashboard-view.test.ts`, `room-completeness.test.ts`;
  - `business-indicators.test.ts` (CSV dan kode tanpa dokumen), `owner-insights.test.ts` (kode tanpa dokumen);
  - `room-list-hidden.test.ts` (markup tombol, N, tanpa tombol bila N = 0);
  - `non-catalog-room-cleanup.test.ts` (rencana, penolakan, cadangan, dan pindai sumber: jalur `--dry-run` tanpa panggilan hapus).
- **Emulator** (`tests/emulator/delete-non-catalog-rooms.test.ts`): 20 kamar publik dan beberapa sasaran dengan foto, ditambah riwayat yang merujuk sasaran. Diperiksa:
  - dry-run tidak mengubah emulator;
  - cadangan lengkap;
  - write menghapus sasaran dan fotonya saja;
  - riwayat utuh;
  - dua kali jalan tanpa error;
  - menolak bila publik 19 atau 21, tanpa cadangan, dengan cadangan yang tidak cocok, dan dengan `GOOGLE_APPLICATION_CREDENTIALS`;
  - `deleteNonCatalogRoom` menolak kamar publik;
  - fungsi indikator, ringkasan, dashboard, most-asked, dan perawatan berjalan sesudahnya.
- **e2e:**
  - `rooms-panel.spec.ts` dan `dashboard.spec.ts` membuka tombol sebelum memeriksa draf dan tidak aktif;
  - `hidden-rooms.spec.ts` baru di 360 px dan 1280 px untuk R12.1 sampai R12.9.
- **Percobaan negatif:** cek sasaran publik di `planCleanup` dibuang; test penolakan harus gagal.

### Risiko

- **K28:** cadangan berada di folder lokal pemilik repo di luar repo (`F:\kost-scratch\backup-rooms-2026-12-08\`), tidak di-commit, dan bukan cadangan Firestore terkelola. Bila PC itu hilang, cadangan ikut hilang. Diterima: data yang dihapus adalah kamar uji, draf, dan simulasi.
- Halaman publik tidak berubah, karena sasaran tidak pernah tampil di katalog. `/foto/...` untuk kode yang dihapus menjawab tidak ditemukan.
