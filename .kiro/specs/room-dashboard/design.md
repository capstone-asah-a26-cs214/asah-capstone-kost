# Design — room-dashboard

> **Status:** disetujui pemilik repo, 24 November 2026. Rincian D1 sampai D5 diterima; D5 dengan syarat percobaan negatif (bagian "Ubahan pada test lama"). Requirements disetujui pada tanggal yang sama, dengan jawaban di bagian akhir `requirements.md`. Tasks ditulis sesudahnya.
>
> **Judul bagian:** judul tingkat dua memakai nama baku Kiro dalam bahasa Inggris, seperti design spec lain. Isinya berbahasa Indonesia. Peringatan format Kiro di editor, misalnya bagian Correctness Properties yang dianggap kosong, diabaikan; susunan spec repo ini tetap (pemilik repo, 24 November 2026).
>
> **Penanda:**
>
> - **[turunan]**: rincian yang saya tetapkan supaya requirement bisa dikerjakan dan diuji. Nomornya **D1**, **D2**, dan seterusnya, di tabel "Rincian turunan". Awalan D membedakannya dari T (`project-foundation`), A (`admin-auth`), K (`room-management`), C (`public-catalog`), dan P (`popular-rooms`). Berstatus asumsi sampai dikonfirmasi.
> - **[asumsi]** dan **[belum terverifikasi]**: seperti di spec lain.
> - "Rn.m" menunjuk kriteria `requirements.md` spec ini; "`project-foundation` n.m", "`room-management` Rn.m", dan sejenisnya menunjuk kriteria spec lain.
>
> **Yang diperiksa (24 November 2026):** kode di `web` pada commit `c48e258`, terutama `app/pengelola/(panel)/page.tsx` dan `layout.tsx`, `app/pengelola/(panel)/kamar/page.tsx`, `components/panel/admin-gate.tsx`, `components/panel/panel-header.tsx`, `components/rooms/room-list.tsx`, `components/rooms/load-failed.tsx`, `components/rooms/simulated-badge.tsx`, `lib/server/rooms.ts`, `lib/room-format.ts`; test e2e yang memakai judul halaman `/pengelola`.
>
> **Hasil uji:** 7 dari 7 task selesai (24 November 2026); bukti per kriteria ada di `docs/testing/room-dashboard.md`. Bagian "Testing Strategy" tetap rencananya.

## Overview

Spec ini mengisi halaman `/pengelola`, yang kini masih halaman minimal `project-foundation` task 32, dengan ringkasan kamar:

- jumlah total kamar aktif, termasuk draf;
- tiga kotak jumlah per status yang sama dengan `/pengelola/kamar` (K16), hanya untuk kamar yang tampil di katalog;
- jumlah draf, jumlah kamar tidak aktif, dan jumlah kamar simulasi;
- waktu pembaruan status terakhir dan waktu angka dihitung;
- tautan ke daftar kamar dan ke katalog.

Tidak ada koleksi, field dokumen, route API, Server Action, atau dependensi baru. Kontrak API tidak berubah. Semua angka dihitung dari satu pembacaan `listAdminRooms` per permintaan, dengan fungsi murni yang sudah ada (`summarizeRooms`, `summarizeCatalogRooms`) dan satu fungsi murni baru yang menggabungkannya.

## Architecture

```mermaid
flowchart TB
    subgraph Server["kost-web, dirender saat request"]
        G["AdminGate<br>(sesi dan claim admin)"]
        P["/pengelola<br>DashboardSection"]
        L["listAdminRooms()<br>satu pembacaan koleksi rooms"]
        S["summarizeDashboard(rooms, now)"]
        R1["summarizeRooms<br>(total)"]
        R2["summarizeCatalogRooms<br>(kotak dan draf)"]
        V["DashboardView<br>+ RoomCounts (K16)"]
    end
    K["/pengelola/kamar<br>RoomCounts + RoomList"]
    C["/ katalog<br>listPublicRooms"]
    FS[("Firestore<br>rooms")]

    G --> P --> L --> FS
    L --> S
    S --> R1
    S --> R2
    S --> V
    K --> FS
    C --> FS
```

Aturan yang dipakai:

- Halaman dirender di server saat request, tanpa `'use cache'` (`project-foundation` 17.4). `AdminGate` sudah menjalankan `await connection()` dan berada di dalam `<Suspense>` dengan tampilan memuat (`project-foundation` 17.5).
- Dashboard, `/pengelola/kamar`, dan katalog membaca koleksi `rooms` lewat `readRoomDocs` yang sama (`CLAUDE.md` bagian 7; `project-foundation` 7.7). Dashboard tidak punya pembacaan sendiri.
- Tidak ada panggilan ke `kost-ml` (R6.5).

## Components and Interfaces

### Halaman `/pengelola`

`web/app/pengelola/(panel)/page.tsx` menggantikan `PanelHome`.

- `<Suspense fallback={<DashboardLoading/>}>` berisi `<AdminGate>{() => <DashboardSection/>}</AdminGate>`, seperti sekarang. Pemeriksaan sesi tidak berubah (R4.1 sampai R4.3).
- `DashboardLoading` menulis "Memuat ringkasan kamar…" dengan `role="status"` (R5.1) **[turunan D1]**, menggantikan "Memuat panel…".
- `DashboardSection` (server, async):
  1. `listAdminRooms()`;
  2. `summarizeDashboard(rooms, new Date())`;
  3. `<DashboardView summary={…} />`.
- `AppError` `SERVICE_UNAVAILABLE` dari langkah 1 menampilkan `LoadFailed` (`web/components/rooms/load-failed.tsx`) dengan judul "Ringkasan kamar belum bisa dimuat" **[turunan D1]**, pesan dari error, dan tautan "Muat ulang" ke `/pengelola` (R5.3). Error lain diteruskan ke `app/error.tsx`, seperti `/pengelola/kamar`.

### `summarizeDashboard`

Berkas baru `web/lib/server/room-dashboard.ts` (`import "server-only"`), fungsi murni:

```ts
export type DashboardSummary = {
  // Active rooms, drafts included (summarizeRooms(rooms).total; 7.7, R1.2).
  total: number;
  // The count boxes and the drafts, as /pengelola/kamar shows them
  // (summarizeCatalogRooms(rooms); R1.3, R1.4, K16).
  catalog: CatalogRoomCounts;
  // Rooms with isActive false (R1.7).
  inactive: number;
  // Active rooms with simulated data or a simulated status (R1.9).
  simulated: number;
  // The latest statusUpdatedAt among active rooms, ISO, or null (R2.1, R2.3).
  lastStatusUpdatedAt: string | null;
  // When the numbers were computed, ISO (R2.2).
  computedAt: string;
};

export function summarizeDashboard(rooms: readonly AdminRoom[], computedAt: Date): DashboardSummary;
```

- Bentuk ini tidak punya jumlah per status yang ikut menghitung draf. `summarizeRooms(rooms).byStatus` dipakai untuk `total` saja, sehingga R1.6 terjaga oleh struktur data, bukan oleh disiplin tampilan **[turunan D2]**.
- `lastStatusUpdatedAt` dibandingkan sebagai string ISO UTC dari `toIsoString`, yang urut secara leksikal.
- Aturan kamar simulasi, yaitu `dataSource` atau `statusSource` bernilai `simulated` (`project-foundation` 7.5), sudah ada sebagai `isSimulatedRoom` di `web/components/rooms/simulated-badge.tsx`. Fungsi itu dipindah ke `web/lib/room-format.ts`, lalu `simulated-badge.tsx` dan `room-list.tsx` mengimpornya dari sana, supaya modul server tidak mengimpor komponen dan aturannya tetap satu **[turunan D2]**.
- `getRoomSummary` tidak dipakai, karena fungsi itu membaca koleksi sendiri. `project-foundation` 7.7 tetap berlaku untuk modul `rooms` dan tidak diubah (Jawaban 1).

### `DashboardView`

Berkas baru `web/components/dashboard/dashboard-view.tsx` (server, murni: hanya menerima `summary`). Susunannya **[turunan D3]**:

1. Judul h1 "Ringkasan kamar" (R1.1).
2. Kartu total, berlatar `surface` dengan garis `card-line`: angka total 28 px berat 800 dengan "kamar aktif" (`data-testid="room-total"`), dan keterangan 13 px "Termasuk draf. Kamar tidak aktif tidak dihitung." (R1.2).
3. `RoomCounts` dari `web/components/rooms/room-list.tsx`, apa adanya: kalimat "Kamar yang tampil di katalog.", tiga kotak berwarna status, dan baris draf "{n} draf belum tampil di katalog." atau "Tidak ada draf." (R1.3, R1.4, R1.10).
4. Baris keterangan, masing-masing hanya tampil bila nilainya lebih dari 0:
   - "{n} kamar tidak aktif, tidak dihitung." (`data-testid="inactive-count"`, R1.7);
   - "Termasuk {n} kamar simulasi." (`data-testid="simulated-count"`, R1.9; teks pemilik repo, Jawaban 3).
5. Daftar waktu `<dl>` (R2):
   - "Status terakhir diperbarui": `formatWibDateTime(lastStatusUpdatedAt)` di dalam `<time dateTime>`, atau "Belum ada pembaruan status." bila null (R2.3);
   - "Angka dihitung": `formatWibDateTime(computedAt)` di dalam `<time dateTime>`.
6. Dua tautan mandiri, bergaris `control-line`, setinggi minimal 44 px: "Kelola kamar" ke `/pengelola/kamar` dan "Lihat katalog" ke `/` (R3.5, R6.2). Keduanya tautan biasa.

Keadaan kosong, yaitu `total` 0 (R5.2) **[turunan D4]**:

- susunan yang sama tetap tampil dengan angka 0, sehingga tidak ada cabang tampilan kedua;
- di bawah kartu total ada "Belum ada kamar aktif." dan tombol `accent` "Tambah kamar" ke `/pengelola/kamar/baru` (konstanta `NEW_ROOM_PATH`), setinggi 48 px;
- baris kamar tidak aktif tetap tampil bila ada, sehingga "belum ada kamar aktif" tidak dibaca sebagai "belum ada kamar".

Konstanta teks ditulis di berkas komponen dan diekspor untuk test, seperti `COUNTS_CAPTION` di `room-list.tsx`.

### Arahan tampilan

- Kepala panel A13 dari layout dan kolom isi paling lebar 480 px (`public-catalog` C15) sudah disediakan `app/pengelola/(panel)/layout.tsx` (R6.4).
- Tidak ada pasangan warna baru. Teks memakai `ink`, `ink-2`, dan `ink-3` di `surface` dan `page`; kotak jumlah memakai pasangan K16; tombol memakai `surface` di `accent`; tautan bergaris memakai `control-line` di `page`. Semuanya sudah ada di tabel "Pasangan warna" (R6.3).
- `docs/tampilan.md` mendapat bagian "Dashboard `/pengelola` (`room-dashboard`)" di commit design ini (R6.4).

### Ubahan pada test lama

Judul halaman `/pengelola` berubah dari "Panel pengelola" menjadi "Ringkasan kamar". Judul lama dipakai sebagai konstanta `PANEL_TITLE` di `e2e/ml-down.spec.ts`, `e2e/panel-page.spec.ts`, `e2e/sign-in.spec.ts`, `e2e/sign-out.spec.ts`, dan `e2e/standalone-restart.spec.ts`. Sebagian di antaranya pernyataan negatif (`toHaveCount(0)`, `not.toContain`), yang akan lulus tanpa arti bila judulnya tidak lagi ada di halaman.

- Konstanta itu diganti menjadi "Ringkasan kamar" di kelima berkas, dalam commit yang sama dengan perubahan halaman.
- `getByRole("heading", { name })` mencocokkan sebagian nama, dan judul gagal D1 "Ringkasan kamar belum bisa dimuat" memuat "Ringkasan kamar". Pemeriksaan positif (`toBeVisible`) diberi `exact: true`, supaya tidak lulus di halaman gagal. Pemeriksaan negatif tetap tanpa `exact`, karena dengan begitu lebih ketat.
- Setiap pemeriksaan "halaman tidak tampil" diberi percobaan negatif (pemilik repo, 24 November 2026): halaman sementara dibuat tampil untuk sesi yang seharusnya ditolak, dan test itu harus gagal, dengan baris gagal di log berupa baris judul, bukan baris lain. Banyak test memeriksa URL halaman masuk lebih dulu, jadi judul dibuat tampil di halaman yang dituju sesi itu:
  - N1: halaman `/pengelola/masuk` sementara merender heading "Ringkasan kamar". Yang harus gagal: `panel-page.spec.ts` baris 24, 35, dan 54, dan `sign-out.spec.ts` baris 109 atau 113, dan 162.
  - N2: halaman "Sesi belum bisa diperiksa" dari `AdminGate` sementara merender heading itu. Yang harus gagal: `panel-page.spec.ts` baris 93 dan 120.
  - N3: kerangka memuat `/pengelola` sementara memuat teks "Ringkasan kamar". Yang harus gagal: `panel-page.spec.ts` baris 42 dan `standalone-restart.spec.ts` baris 226 (judul tidak boleh ada di `route-cache`).

  Teks memuat yang sebenarnya, "Memuat ringkasan kamar…", tidak memuat "Ringkasan kamar" karena pemeriksaan `includes` peka huruf besar, sehingga baris 42 dan 226 tetap lulus tanpa mutasi. Nomor baris di atas dari commit `d188bd7`.
- `e2e/panel-page.spec.ts` baris 72 memeriksa "Memuat panel…" dan diganti "Memuat ringkasan kamar…".
- Komentar di `components/panel/panel-header.tsx` yang menyebut judul "Panel pengelola" ikut diperbarui.
- Nama test tidak berubah, sehingga rujukan di `docs/testing/project-foundation-bukti.md` tetap cocok. Bila sebuah nama berubah, berkas bukti diperbarui di commit yang sama (`CLAUDE.md` bagian 2).

## Data Models

Tidak ada perubahan. Dashboard membaca field yang sudah ada di bentuk `AdminRoom`: `isActive`, `verificationStatus`, `status`, `statusUpdatedAt`, `dataSource`, dan `statusSource`. Tidak ada koleksi ringkasan, cache, atau endpoint JSON (R3.2).

## Correctness Properties

- **CP1.** Untuk setiap himpunan kamar: `total = catalog.byStatus.available + catalog.byStatus.unconfirmed + catalog.byStatus.occupied + catalog.drafts` (R1.5).
- **CP2.** Untuk setiap status, `catalog.byStatus[status]` sama dengan jumlah kamar dari `listPublicRooms()` yang `shownStatus`-nya status itu. Inilah angka kartu katalog (R1.3, R3.4).
- **CP3.** Kamar berstatus `unconfirmed` atau di luar daftar tidak pernah menambah `catalog.byStatus.available` (R1.8).
- **CP4.** Kamar draf, termasuk draf berstatus tersedia atau terisi, hanya menambah `total` dan `catalog.drafts`, tidak pernah salah satu kotak (R1.6).
- **CP5.** `lastStatusUpdatedAt` adalah nilai terbesar `statusUpdatedAt` di antara kamar aktif, atau null bila tidak ada; kamar tidak aktif tidak memengaruhinya (R2.1, R2.3).
- **CP6.** `inactive` sama dengan jumlah kamar dengan `isActive` false, dan `simulated` hanya menghitung kamar aktif (R1.7, R1.9).

## Error Handling

| Keadaan | Perilaku | Kriteria |
| --- | --- | --- |
| Tanpa sesi yang sah atau tanpa claim admin | `AdminGate` mengalihkan ke `/pengelola/masuk` sebelum data kamar dibaca | R4.1; `project-foundation` 8.5, 8.10 |
| Sesi tidak bisa diperiksa | Halaman "Sesi belum bisa diperiksa" dari `AdminGate`, tanpa angka | R4.2; `project-foundation` 8.9 |
| Firestore tidak terjangkau | `LoadFailed` "Ringkasan kamar belum bisa dimuat" dengan tautan "Muat ulang", tanpa angka 0 dan tanpa "Belum ada kamar aktif." | R5.3; `project-foundation` 7.8, 7.9 |
| Error lain | `app/error.tsx` | Pola yang sudah ada |
| Belum ada kamar aktif | Angka 0, keterangan, dan tombol "Tambah kamar" | R5.2 |
| Tidak ada `statusUpdatedAt` | "Belum ada pembaruan status." | R2.3 |

Semua tanggapan halaman panel, termasuk halaman gagal, sudah dikirim dengan `Cache-Control: no-store` (`project-foundation` 8.19, R4.3).

### Jalur cadangan

- `kost-ml` atau Gemini mati: tidak berpengaruh, karena dashboard tidak memanggil `kost-ml` (R6.5).
- Firestore mati: tampilan gagal di atas; kepala panel dengan tautan "Kamar" dan "Keluar" tetap tampil, karena dirender layout tanpa data kamar.
- Browser tanpa JavaScript: isi dashboard ada di HTML yang dialirkan server, dan kedua tautannya tautan biasa. Batasnya sama dengan halaman panel lain.

## Testing Strategy

Rencana; belum ada yang dijalankan.

**Vitest unit (`npm test`):**

- `tests/room-dashboard.test.ts`, untuk `summarizeDashboard`:
  - enumerasi lengkap kombinasi `status` (tiga nilai dan satu nilai di luar daftar) × `verificationStatus` (`verified` dan draf) × `isActive` × `dataSource` × `statusSource` (masing-masing tiga nilai `ROOM_SOURCES`), satu kamar per kombinasi, lalu periksa CP1, CP3, CP4, dan CP6;
  - kasus tertulis: satu draf tersedia dan satu draf terisi tidak menambah kotak "Tersedia" atau "Terisi" (R1.6);
  - CP5: nilai terbesar, null tanpa waktu, dan kamar tidak aktif yang lebih baru diabaikan;
  - `computedAt` sama dengan masukan.
- Render statis `DashboardView` dengan `renderToStaticMarkup`, seperti `tests/catalog-static.test.ts`:
  - tepat tiga `room-count`, dengan angka dari `catalog.byStatus`;
  - baris tidak aktif dan baris simulasi tidak ada bila nol;
  - kedua waktu dalam `<time dateTime>`, dan "Belum ada pembaruan status." bila null;
  - keadaan kosong memuat tautan ke `/pengelola/kamar/baru`;
  - tanpa emoji (`no-emoji.test.ts` yang sudah ada).
- `tests/panel-pages-guard.test.ts` yang sudah ada tetap lulus: halaman ini tetap memakai `AdminGate`.

**Vitest emulator (`npm run test:emulator`):**

- `tests/emulator/room-dashboard.test.ts`: kamar dibuat lewat repositori (`createRoom`, `updateRoom`, `setRoomStatus`, `deactivateRoom`), lalu `summarizeDashboard(await listAdminRooms(), now)` dibandingkan dengan `listPublicRooms()` per status (CP2) dan dengan CP1.

**Playwright (`npm run test:e2e`, build standalone dengan emulator):**

Berkas baru `web/e2e/dashboard.spec.ts`. Data kamar buatan, tanpa Rp600 ribu.

- Rekonsiliasi (R3.4), dengan data yang memuat kamar terverifikasi di ketiga status, satu draf tersedia, satu draf terisi, satu kamar tidak aktif, satu kamar simulasi, dan satu kamar dengan status di luar daftar:
  - setiap kotak dashboard sama dengan kotak yang sama di `/pengelola/kamar` dan dengan jumlah kartu katalog berstatus itu;
  - total dikurangi draf sama dengan jumlah kartu katalog;
  - draf sama dengan jumlah baris "Belum tampil di katalog";
  - jumlah tidak aktif sama dengan jumlah baris di bagian "Tidak aktif";
  - "Termasuk 1 kamar simulasi." tampil.
- Angka baru setelah simpan (R3.3): status sebuah kamar diubah lewat halaman ubah kamar, lalu dashboard dimuat ulang dan kotaknya berubah tanpa build ulang.
- Waktu (R2): waktu status sama dengan teks WIB dari waktu tetap yang ditanam; waktu hitung ada.
- HTML awal (R5.1): `request.get("/pengelola")` dengan cookie sesi memuat "Memuat ringkasan kamar…" dan angka total.
- Kosong (R5.2): angka 0, keterangan, dan tautan "Tambah kamar".
- Firestore mati (R5.3): server standalone dengan `FIRESTORE_EMULATOR_HOST` ke port tertutup (pola `rooms-panel.spec.ts`), dengan pesan gagal dan tanpa "Belum ada kamar aktif."
- Akses (R4): tanpa sesi dialihkan ke `/pengelola/masuk`; tanggapan memuat `no-store`; teks halaman tidak memuat email akun uji (R4.4).
- Tampilan (R6.1, R6.2): 360 px dan 1280 px tanpa gulir mendatar, dan semua tautan mandiri minimal 44 px, dengan `expectFitsPhoneWidth` dan `expectTouchTargets` dari `e2e/panel-helpers.ts`.
- `kost-ml` mati (R6.5): `e2e/ml-down.spec.ts` yang sudah ada membuka `/pengelola` dan memeriksa judul baru.

Uji dijalankan di task dengan `npm run test:all` dan `npm run test:e2e`, dengan log tersimpan, sebelum task dicentang.

## Design Decisions

### Ditetapkan pemilik repo, 24 November 2026

Jawaban atas pertanyaan requirements: kotak K16 ditambah total dan draf, tanpa rincian draf per status (Jawaban 1); kedua waktu tampil (Jawaban 2); kamar simulasi ikut dihitung dengan keterangan jumlahnya (Jawaban 3); tanpa rincian per rumah atau AC, sebagai **[asumsi]** yang nanti ditanyakan ke UMKM (Jawaban 4).

Persetujuan design: rincian D1 sampai D5 diterima. Untuk D5, kelima berkas e2e yang memakai judul lama diganti di commit yang sama dengan halaman, dan setiap pemeriksaan "halaman tidak tampil" diberi percobaan negatif N1 sampai N3 (bagian "Ubahan pada test lama"). Peringatan format Kiro di editor diabaikan.

### Rincian turunan

| No | Rincian | Untuk |
| --- | --- | --- |
| D1 | Teks memuat "Memuat ringkasan kamar…" dan judul gagal "Ringkasan kamar belum bisa dimuat". | R5.1, R5.3 |
| D2 | `summarizeDashboard` di `web/lib/server/room-dashboard.ts` dengan bentuk `DashboardSummary` tanpa jumlah per status yang ikut menghitung draf; `isSimulatedRoom` dipindah ke `web/lib/room-format.ts`. | R1.2 sampai R1.9, R2, R3.1 |
| D3 | Susunan dan teks `DashboardView`: kartu total "kamar aktif" dengan keterangan "Termasuk draf. Kamar tidak aktif tidak dihitung.", `RoomCounts` apa adanya, baris tidak aktif dan simulasi, daftar waktu dengan label "Status terakhir diperbarui" dan "Angka dihitung", dan tautan "Kelola kamar" dan "Lihat katalog". | R1, R2, R3.5 |
| D4 | Keadaan kosong memakai susunan yang sama dengan angka 0, ditambah "Belum ada kamar aktif." dan tombol "Tambah kamar". | R5.2 |
| D5 | Judul "Panel pengelola" di lima berkas e2e diganti "Ringkasan kamar" dalam commit yang sama dengan halaman; pemeriksaan positif dengan `exact: true`; percobaan negatif N1 sampai N3 untuk setiap pemeriksaan "halaman tidak tampil". | R1.1, R4.1, R4.2 |

### Perubahan pada spec lain

- `room-management`: `isSimulatedRoom` pindah berkas tanpa perubahan perilaku (D2). Komponen `RoomCounts` dipakai ulang tanpa perubahan.
- `project-foundation`: tidak ada. Kriteria 7.7 dan `getRoomSummary` tetap.

### Dependensi baru

Tidak ada.

## Risks and Open Verification

- **[belum terverifikasi]** `new Date()` di komponen server dengan Cache Components menuntut data request diakses lebih dulu. `AdminGate` sudah menjalankan `await connection()` sebelum anaknya dirender, jadi `DashboardSection` seharusnya boleh memanggil `new Date()`. Dibuktikan build dan test e2e di task.
- Pernyataan negatif berjudul lama di test spec lain bisa lulus tanpa arti bila salah satu berkas terlewat (D5). Di task, `grep "Panel pengelola"` di `web` harus kosong sebelum commit, dan percobaan negatif N1 sampai N3 membuktikan setiap pernyataan negatif masih bisa gagal.
- Waktu "Angka dihitung" adalah waktu server, bukan waktu data dibaca dari Firestore. Selisihnya sebatas satu permintaan.
- Satu pembacaan seluruh koleksi per permintaan cukup untuk sekitar 20 kamar (**[asumsi]**, `requirements.md` bagian "Asumsi").
