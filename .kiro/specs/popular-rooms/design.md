# Design — popular-rooms

> **Status:** disetujui pemilik repo, 24 November 2026. Rincian P1 sampai P6 diterima. Requirements disetujui pada tanggal yang sama, dengan jawaban di bagian akhir `requirements.md`. Tasks ditulis sesudahnya.
>
> **Judul bagian:** judul tingkat dua memakai nama baku Kiro dalam bahasa Inggris, seperti design spec lain. Isinya berbahasa Indonesia. Peringatan format Kiro di editor diabaikan; susunan spec repo ini tetap (pemilik repo, 24 November 2026).
>
> **Penanda:**
>
> - **[turunan]**: rincian yang saya tetapkan supaya requirement bisa dikerjakan dan diuji. Nomornya **P1**, **P2**, dan seterusnya, di tabel "Rincian turunan". Awalan P membedakannya dari T, A, K, C, dan D (`room-dashboard`). Berstatus asumsi sampai dikonfirmasi.
> - **[asumsi]** dan **[belum terverifikasi]**: seperti di spec lain.
> - "Rn.m" menunjuk kriteria `requirements.md` spec ini; "`project-foundation` n.m" dan "`public-catalog` Rn.m" menunjuk kriteria spec lain.
>
> **Yang diperiksa (24 November 2026):** kode di `web` pada commit `867f7e4`, terutama `app/(public)/page.tsx`, `components/catalog/catalog-rooms.tsx`, `components/catalog/catalog-contact.tsx`, `components/catalog/room-card.tsx`, `lib/server/whatsapp-clicks.ts`, `lib/server/day.ts`, `lib/server/rooms.ts`, `lib/room-format.ts`; `tests/emulator/most-asked-rooms.test.ts`; `e2e/catalog.spec.ts` dan `e2e/whatsapp-click.spec.ts`.
>
> **Hasil uji:** 7 dari 7 task selesai (24 November 2026); bukti per kriteria ada di `docs/testing/popular-rooms.md`. Bagian "Testing Strategy" tetap rencananya.
>
> **Pelaporan:** indikator "Kamar paling diminati" di Project Plan tetap **tidak diklaim terpenuhi** (`requirements.md`, kepala berkas).

## Overview

Spec ini mengisi tempat C1 di katalog `/` dengan bagian "Paling banyak ditanyakan": paling banyak tiga kamar publik dengan klik tombol WhatsApp terbanyak dalam 30 hari terakhir (WIB), dengan keterangan sumber dan periode, keadaan kosong, memuat, dan gagal.

Pembacaan, aturan hitung, jendela 30 hari, aturan seri, dan labelnya sudah ada di `getMostAskedRooms` (`project-foundation` 16.1 sampai 16.9, 16.13; T47) dan tidak diubah. Spec ini menambah:

- satu field `isSimulated` pada setiap kamar di hasil fungsi itu, untuk label "Simulasi" (Jawaban 1);
- satu fungsi format periode;
- satu komponen server dan tempatnya di `page.tsx`.

Tidak ada koleksi, field dokumen, route API, Server Action, atau dependensi baru. Kontrak API tidak berubah: `POST /api/whatsapp-clicks` (`docs/api-contract.md` 2.4) dipakai apa adanya. Bagian ini hanya ada di katalog, tidak di dashboard (Jawaban 3).

## Architecture

```mermaid
flowchart TB
    subgraph Server["kost-web, / dirender saat request"]
        R["CatalogRooms<br>(Suspense sendiri)"]
        M["MostAskedRooms<br>(Suspense sendiri)"]
        G["getMostAskedRooms(now)<br>getAll 30 dokumen hari + listPublicRooms"]
        F["formatClickPeriod(period)"]
        V["MostAskedView"]
        K["CatalogContact<br>(konfigurasi saja)"]
    end
    FS[("Firestore<br>whatsappClickDays, rooms")]
    B["Tombol WhatsApp di /kamar/{code}<br>POST /api/whatsapp-clicks"]

    R --> FS
    M --> G --> FS
    M --> F
    M --> V
    B -->|"increment hari ini"| FS
```

Aturan yang dipakai:

- Bagian ini dirender di server saat request, tanpa `'use cache'`, sehingga klik baru terlihat pada permintaan berikutnya (`project-foundation` 16.7, 17.4; R5.1). Isinya ada di HTML awal (R7.4).
- Bagian ini berada di batas `<Suspense>` sendiri, terpisah dari daftar kamar dan dari `CatalogContact`, sehingga lambat atau gagalnya tidak menahan bagian lain (R4.1, R4.3).
- Tidak ada panggilan ke `kost-ml` dan tidak ada isi pihak ketiga (R7.5, R7.6).

## Components and Interfaces

### Hasil `getMostAskedRooms`

`web/lib/server/whatsapp-clicks.ts`. Satu field baru pada `MostAskedRoom` **[turunan P1]**:

```ts
export type MostAskedRoom = {
  rank: number;
  code: string;
  name: string | null;
  roomType: string;
  whatsappClicks: number;
  // The room has simulated data or a simulated status (project-foundation
  // 7.5), for the "Simulasi" label (popular-rooms R5.6). It does not change
  // the order or the rank.
  isSimulated: boolean;
};
```

- Nilainya `room.isDataSimulated || room.isStatusSimulated` dari `PublicRoom` yang sudah dibaca fungsi itu. Tidak ada pembacaan tambahan.
- Penjumlahan, penyaringan kamar publik, urutan, `slice`, dan peringkat tidak diubah (Jawaban 1: aturan spec 1 tidak diubah).
- Kamar simulasi tidak dibuang: kliknya klik nyata dari tombol WhatsApp, dan kamar itu tampil di katalog dengan label yang sama (R5.6). Ini tidak bertentangan dengan `project-foundation` 16.9, karena urutannya tetap dari jumlah klik, bukan dari data simulasi.

### `formatClickPeriod`

Fungsi murni baru di `web/lib/room-format.ts`:

```ts
export function formatClickPeriod(period: { start: string; end: string; days: number }): string;
```

- Masukan: `period` dari hasil, berisi tanggal WIB `YYYY-MM-DD` (modul `day`, T45).
- Keluaran (Jawaban 4): "25 Okt–23 Nov 2026 (30 hari, WIB)". Tanggal dan bulan singkat `id-ID`, tanda pisah en (U+2013) tanpa spasi, tahun hanya di belakang, lalu "({days} hari, WIB)".
- Bila tahun awal dan akhir berbeda, tahun ditulis di kedua tanggal: "28 Des 2026–26 Jan 2027 (30 hari, WIB)" **[turunan P2]**.
- Tanggal dibentuk dari bagian `Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" })` atas `${date}T00:00:00Z`, seperti `formatWibShortDate` dibangun dari bagiannya. Masukan sudah berupa tanggal WIB, jadi zona UTC dipakai supaya tanggalnya tidak bergeser.

### Komponen bagian

Berkas baru `web/components/catalog/most-asked-rooms.tsx` (server):

- `MostAskedRooms` (async): `await connection()`, lalu `getMostAskedRooms()`, lalu `<MostAskedView result={…} />`.
  - `AppError` `SERVICE_UNAVAILABLE` menghasilkan `<MostAskedView failed />` (R4.2).
  - Error lain diteruskan ke `app/error.tsx`, sama seperti `CatalogRooms`, karena error itu kesalahan program, bukan keadaan data.
- `MostAskedLoading`: "Memuat daftar paling banyak ditanyakan…" dengan `role="status"` (R4.1) **[turunan P3]**.
- `MostAskedView`: komponen murni dengan masukan `{ result: MostAskedRooms }` atau `{ failed: true }`, supaya ketiga keadaan bisa diuji dengan render statis.

Susunan `MostAskedView` **[turunan P4]**. Seluruh bagian adalah kartu `surface` dengan radius 16 px dan garis 1 px `card-line`, `aria-labelledby` ke judulnya, dan `data-testid="most-asked"`:

1. Judul h2 "Paling banyak ditanyakan" (R1.2; `project-foundation` 16.10).
2. Pada keadaan berisi dan kosong, satu kalimat 13 px `ink-3`: "{sourceLabel}, {periode}.", misalnya "Jumlah klik tombol WhatsApp di katalog ini, 25 Okt–23 Nov 2026 (30 hari, WIB)." Kedua tanggal berada di dalam `<time dateTime>` (R1.3).
3. Keadaan berisi: `<ol>` dengan satu `<li>` per kamar, dalam urutan `result.rooms` (R1.4). Setiap baris adalah satu tautan `next/link` ke `/kamar/{code}`, setinggi minimal 44 px (R1.6, R7.2), berisi:
   - lingkaran peringkat 28 px berlatar `page` dengan angka `rank` berwarna `ink`, didahului teks "Peringkat" yang hanya terbaca pembaca layar (`sr-only`), karena nomor `<ol>` tidak sama dengan peringkat seri (R1.5) **[turunan P5]**;
   - kode kamar tebal, dan label kecil "Simulasi" (`SIMULATED_SHORT_LABEL`, gaya label kartu katalog) bila `isSimulated` benar (R5.6);
   - baris kedua "{tipe} · {nama}", atau tipe saja bila nama kosong;
   - "{whatsappClicks} {countLabel}", misalnya "5 klik tombol WhatsApp" (R1.5);
   - ikon panah.

   Tanpa harga, foto, atau pil status (R1.7). Di 360 px jumlah klik berada di baris sendiri di bawah tipe, supaya tidak ada gulir mendatar (R7.1).
4. Keadaan kosong: `emptyMessage` ("Belum ada klik tombol WhatsApp pada periode ini.") di bawah kalimat sumber dan periode, tanpa `<ol>` (R3.1, R3.2).
5. Keadaan gagal (R4.2) **[turunan P6]**: judul tetap, lalu kotak `role="alert"` berteks `error-ink` di `surface`: "Daftar ini belum bisa dimuat. Muat ulang halaman ini sebentar lagi.", dengan tautan biasa "Muat ulang" ke `/`, setinggi minimal 44 px. Tanpa `emptyMessage` dan tanpa kalimat periode.

Semua teks tetap bagian ini diekspor sebagai konstanta untuk test. Tidak ada kata "sewa", "penyewa", "peminat", "diminati", "terlaris", "best seller", "favorit", atau "populer" di teks maupun di atribut `aria-label` dan `title` (R2).

### Tempat di katalog

`web/app/(public)/page.tsx`: komentar C1 untuk `popular-rooms` diganti dengan:

```tsx
<Suspense fallback={<MostAskedLoading />}>
  <MostAskedRooms />
</Suspense>
```

Letaknya sesudah Suspense `CatalogRooms` dan sebelum Suspense `CatalogContact`, yang dimulai dengan blok "Tanya pengelola" (`#tanya-pengelola`) (R1.1; Jawaban 2). Komentar kepala berkas diperbarui; komentar tempat widget chat tetap.

### Arahan tampilan

- Tidak ada pasangan warna baru (R7.3): `ink` di `page` untuk lingkaran peringkat, `ink`, `ink-2`, dan `ink-3` di `surface`, `simulated-ink` di `simulated-bg`, dan `error-ink` di `surface` sudah ada di tabel "Pasangan warna".
- `docs/tampilan.md`, bagian "Katalog `/`": baris "Tempat bagian 'Paling banyak ditanyakan' … cukup komentar (C1)" diganti susunan bagian ini, di commit design ini (R7.7).

## Data Models

- Dokumen `whatsappClickDays/{YYYY-MM-DD}` dan `rooms` tidak berubah.
- Bentuk hasil `getMostAskedRooms` mendapat `isSimulated` (P1). Ini perubahan bentuk nilai kembalian di `web`, bukan bentuk dokumen dan bukan kontrak antarlayanan.

## Correctness Properties

| No | Sifat |
| --- | --- |
| CP1 | **Apa adanya.** Untuk setiap hasil berisi, baris di layar sama dengan `result.rooms`: jumlah, urutan, kode, peringkat, dan jumlah klik sama; tidak ada yang ditambah, dibuang, atau diurutkan ulang (R1.4, R1.5). |
| CP2 | **Bisa dihitung ulang.** Setiap angka klik sama dengan jumlah `counts.{kode}` dokumen `whatsappClickDays` di dalam jendela 30 hari, hanya untuk nilai bilangan bulat positif (R5.7; `project-foundation` 16.7). |
| CP3 | **Kata.** Untuk setiap keadaan, teks bagian dan atribut `aria-label` serta `title`-nya tidak memuat kata terlarang R2.2, tanpa membedakan huruf besar dan kecil. |
| CP4 | **Kosong bukan gagal.** Keadaan kosong selalu memuat `emptyMessage`, sumber, dan periode; keadaan gagal tidak pernah memuat `emptyMessage` (R3.1, R4.2). |
| CP5 | **Label tidak mengubah urutan.** Untuk himpunan klik yang sama, urutan dan peringkat hasil sama apa pun nilai `isSimulated` setiap kamar (R5.5, R5.6). |
| CP6 | **Hanya kamar publik.** Kamar draf atau tidak aktif tidak pernah tampil, walaupun punya klik (R5.3; `project-foundation` 16.2). |

## Error Handling

| Keadaan | Perilaku | Kriteria |
| --- | --- | --- |
| Firestore tidak terjangkau saat membaca klik atau kamar | `getMostAskedRooms` gagal dengan `SERVICE_UNAVAILABLE`; bagian ini menampilkan pesan gagal P6 di dalam kartunya sendiri | R4.2 |
| Bagian ini gagal | Daftar kamar tetap tampil bila pembacaannya berhasil; "Tanya pengelola", Lokasi, dan "Bagikan katalog" selalu tampil, karena dibaca dari konfigurasi | R4.3 |
| Belum ada klik dalam periode, atau belum ada kamar publik | Keadaan kosong dengan sumber dan periode | R3.1, R3.2 |
| Nilai `counts` bukan bilangan bulat positif | Diabaikan oleh `getMostAskedRooms` (T47) | Kasus gagal "Input salah" |
| Error lain | `app/error.tsx`, seperti daftar kamar | Pola yang sudah ada |

### Jalur cadangan

- `kost-ml` atau Gemini mati: tidak berpengaruh (R7.6).
- Pencatatan klik gagal: tombol WhatsApp tetap membuka percakapan (`project-foundation` 15.x, `public-catalog` R3); bagian ini hanya menghitung klik yang tercatat.
- Browser tanpa JavaScript: isi bagian ada di HTML awal; batasnya sama dengan halaman publik lain (`docs/keputusan.md`, baris "Halaman publik di browser tanpa JavaScript") (R7.4).

## Testing Strategy

Rencana; belum ada yang dijalankan.

**Vitest unit (`npm test`):**

- `formatClickPeriod` (di `tests/room-format.test.ts`):
  - teks persis contoh pemilik, dari `{ start: "2026-10-25", end: "2026-11-23", days: 30 }`, menjadi "25 Okt–23 Nov 2026 (30 hari, WIB)";
  - beda tahun: "28 Des 2026–26 Jan 2027 (30 hari, WIB)";
  - tanggal tidak bergeser di zona mana pun (`TZ` proses tidak dipakai).
- Render statis `MostAskedView` dengan `renderToStaticMarkup` (berkas baru `tests/most-asked-view.test.ts`):
  - berisi: urutan dan peringkat seri (5, 5, 3 menjadi 1, 1, 3), tautan `/kamar/{code}`, label "Simulasi" hanya untuk `isSimulated`, nama kosong, dan tanpa "Rp", `<img>`, atau pil status (CP1, R1.7);
  - kosong: `emptyMessage`, sumber, periode, dan tanpa `<ol>` (CP4);
  - gagal: pesan gagal, tautan "Muat ulang" ke `/`, dan tanpa `emptyMessage` (CP4);
  - CP3 untuk ketiga keadaan: teks dan nilai atribut `aria-label` serta `title` diperiksa terhadap daftar kata R2.2.

**Vitest emulator (`npm run test:emulator`):**

- `tests/emulator/most-asked-rooms.test.ts` yang sudah ada: harapan `toEqual` pada `rooms` ditambah `isSimulated`; test baru menunjukkan kamar dengan `dataSource` atau `statusSource` `simulated` mendapat `isSimulated` benar, dan urutan serta peringkatnya sama dengan sebelum field itu ada (CP5).

**Playwright (`npm run test:e2e`, build standalone dengan emulator):**

Berkas baru `web/e2e/most-asked.spec.ts`. Dokumen `whatsappClickDays` ditanam langsung di emulator dengan tanggal dari `dayWindow(new Date())` saat test dimulai. Kamar buatan, nama dan tipe tanpa kata terlarang, tanpa Rp600 ribu. Tidak ada klik yang ditulis ke proyek sungguhan (R3.3).

- Letak (R1.1): di DOM, bagian ini sesudah daftar kamar dan sebelum `#tanya-pengelola`.
- Angka dan urutan (R1.4, R1.5, R5.2, R5.7): klik di hari ini dan di hari ke-29 dihitung, klik di hari ke-30 tidak; setiap angka di layar sama dengan jumlah dokumen yang ditanam; peringkat seri tampil sama.
- Kamar draf dan tidak aktif dengan klik tidak tampil (R5.3).
- Kamar simulasi dengan klik tampil dengan label "Simulasi" (R5.6).
- Kesegaran (R5.1): satu `POST /api/whatsapp-clicks` tanpa sesi, lalu muat ulang, dan angka bertambah satu.
- Klik pengelola (R5.4): `POST` yang sama dengan cookie sesi pengelola tidak menambah angka.
- Kosong (R3.1, R3.2): tanpa klik, dan tanpa kamar publik.
- Gagal (R4.2, R4.3): server standalone dengan Firestore ke port tertutup (pola `catalog.spec.ts`); bagian ini menampilkan pesan gagal tanpa `emptyMessage`, dan "Tanya pengelola" serta Lokasi tetap tampil.
- HTML awal (R7.4): `request.get("/")` memuat judul dan baris bagian.
- Tampilan (R7.1, R7.2): 360 px dan 1280 px tanpa gulir mendatar; setiap baris tautan minimal 44 px.
- Tanpa pihak ketiga (R7.5): halaman tidak membuat request ke host selain `kost-web` sebelum "Tampilkan peta" diketuk, seperti pemeriksaan `catalog.spec.ts`.
- Kata (R2.2): teks bagian dan atribut `aria-label` serta `title` di browser tidak memuat kata terlarang.
- `kost-ml` mati (R7.6): `e2e/ml-down.spec.ts` yang sudah ada ditambah pemeriksaan bahwa judul bagian ini tampil di `/`.

Uji dijalankan di task dengan `npm run test:all` dan `npm run test:e2e`, dengan log tersimpan, sebelum task dicentang.

## Design Decisions

### Ditetapkan pemilik repo, 24 November 2026

Jawaban atas pertanyaan requirements: kamar simulasi yang punya klik tetap tampil dengan label "Simulasi", tanpa mengubah aturan spec 1 (Jawaban 1); letak sesudah daftar kamar dan sebelum "Tanya pengelola" (Jawaban 2); hanya di katalog (Jawaban 3); format periode "25 Okt–23 Nov 2026 (30 hari, WIB)" (Jawaban 4).

Persetujuan design: rincian P1 sampai P6 diterima. Peringatan format Kiro di editor diabaikan.

### Rincian turunan

| No | Rincian | Untuk |
| --- | --- | --- |
| P1 | Field `isSimulated` pada `MostAskedRoom`, dari `isDataSimulated` atau `isStatusSimulated` kamar publik yang sudah dibaca. | R5.6 |
| P2 | Bila tahun awal dan akhir periode berbeda, tahun ditulis di kedua tanggal. | R1.3 |
| P3 | Teks memuat "Memuat daftar paling banyak ditanyakan…". | R4.1 |
| P4 | Susunan bagian: kartu putih, kalimat "{sumber}, {periode}.", baris tautan dengan peringkat, kode, label "Simulasi", tipe dan nama, jumlah klik, dan panah. | R1, R3, R7 |
| P5 | Peringkat ditulis di lingkaran dengan teks "Peringkat" khusus pembaca layar, karena nomor `<ol>` tidak mengikuti peringkat seri. | R1.5 |
| P6 | Teks gagal "Daftar ini belum bisa dimuat. Muat ulang halaman ini sebentar lagi." dengan tautan "Muat ulang" ke `/`, tanpa kalimat periode. | R4.2 |

### Perubahan pada spec lain

- `project-foundation`: bentuk hasil `getMostAskedRooms` (T47) mendapat `isSimulated`. Aturan hitung, jendela, seri, label, dan kriteria 16.x tidak berubah. Baris T47 di `project-foundation/design.md` dan test emulator task 43 diperbarui di task spec ini.
- `public-catalog`: komentar C1 di `page.tsx` diganti isi bagian ini (R1.10 tetap terpenuhi: tidak ada elemen kosong). Baris C1 di `docs/tampilan.md` diganti.

### Dependensi baru

Tidak ada.

## Risks and Open Verification

- **[belum terverifikasi]** Singkatan bulan `id-ID` dari ICU di Node.js 24 ("Okt", "Des"). `formatWibShortDate` sudah memakai format yang sama dan menghasilkan "23 Nov"; teks persis contoh pemilik dibuktikan test unit di task.
- Test e2e yang berjalan tepat melewati tengah malam WIB bisa menghitung jendela yang berbeda dari jendela saat data ditanam. Jendela dihitung sekali di awal test, dan test yang gagal karena itu dicatat apa adanya, bukan dilewati.
- Hitungan klik bisa digelembungkan, karena route klik publik dan tidak mengenali pengunjung (`project-foundation` design, "Risks"). Keterangan di layar hanya menyebutnya jumlah klik.
- Nama atau tipe kamar yang diisi pengelola bisa memuat kata yang dilarang R2.2. Itu isi data, bukan teks bagian ini; test memakai data tanpa kata itu, dan R2.1 berlaku untuk teks bagian.
- Indikator "Kamar paling diminati" tetap tidak diklaim terpenuhi.
