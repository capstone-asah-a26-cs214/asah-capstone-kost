# Catatan Uji — Spec Tambahan `room-filter`

> **Status:** seluruh 4 task selesai pada **1 Desember 2026** (atas keputusan pemilik repo tanggal 1 Desember 2026 yang melonggarkan urutan `CLAUDE.md` bagian 3 khusus untuk `room-filter`; tercatat di `docs/keputusan.md`).
>
> **Lingkungan uji:** Node.js 24.16.0 (Windows), Vitest (`npm run test:all`: unit + Firebase Emulator Suite), Playwright Chromium 360 px & 1280 px (`npm run test:e2e`), serta verifikasi baca-saja pasca-deploy pada revisi Cloud Run **`kost-web-00006-7md`**. Tidak ada paket atau framework baru yang ditambahkan.

## Ringkasan eksekusi per task

| Task | Commit | Gerbang uji | Hasil | Log scratchpad (`F:\kost-scratch\`) |
| --- | --- | --- | --- | --- |
| Commit 0 (Keputusan & spec) | `a6b2522` | `npm test` | 66 file / 1141 unit lulus | `log-492-room-filter-spec-unit.txt` |
| Task 1 (`web/lib/room-filter.ts` + uji unit) | `2caeb11` | `tsc`, `lint`, `test:all`, `test:e2e` | `tsc` 0, `lint` 0, unit 67/1159, emulator 38/640, E2E 216 lulus | `log-493` s.d. `log-496` |
| Task 2 (Form GET + integrasi katalog + uji statis) | `00ff923` | `tsc`, `lint`, `test:all`, `test:e2e` | Run awal gagal 1 assertion urutan atribut HTML di `room-filter-view.test.ts` (`log-499`); sesudah diperbaiki: `tsc` 0, `lint` 0, unit 68/1164, emulator 38/640, E2E 216 lulus | `log-497` s.d. `log-504` |
| Task 3 (`web/e2e/room-filter.spec.ts` 360 px & 1280 px) | `3c56b09` | `tsc`, `lint`, `test:all`, `test:e2e` | Run awal gagal 2 test (`log-508`: `body.textContent()` membaca `<script>` payload router; batas streaming `cacheComponents` pada UA `WhatsApp/2`); sesudah diperbaiki & `design.md` `F7` diselaraskan: `tsc` 0, `lint` 0, unit 68/1164, emulator 38/640, E2E **225 lulus** | `log-505` s.d. `log-512` |
| Task 4 (Bukti uji, catatan deploy, `STATUS.md`) | — | `npm test` | Lulus (log `log-513-room-filter-final-unit.txt`) | `log-513-room-filter-final-unit.txt` |

- **Catatan crash `0xC0000409` (Node.js 24.16.0):** **0 kali muncul** di seluruh 3 run `npm run test:all` dan 3 run `npm run test:e2e` pada spec ini (`log-495`, `log-496`, `log-503`, `log-504`, `log-511`, `log-512`).

## Bukti per kriteria (`requirements.md`)

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 1.1 (Saringan AC dari `hasAc`) | lulus | `web/tests/room-filter.test.ts` › `"filters by AC (hasAc) for both ya and tidak (R1.1)"`; `web/e2e/room-filter.spec.ts` › `"filters by each criterion individually..."`; live `curl /?ac=ya` vs `/?ac=tidak` pada `kost-web-00006-7md`. |
| 1.2 (Saringan kamar mandi dalam dari `private_bathroom`) | lulus | `web/tests/room-filter.test.ts` › `"uses the exact label of facility key private_bathroom (F1)"`, `"filters by private bathroom via private_bathroom facility label (R1.2)"`; `web/e2e/room-filter.spec.ts` (`/?kmd=1`). |
| 1.3 (Saringan rumah depan/belakang dari `houseLocation`) | lulus | `web/tests/room-filter.test.ts` › `"filters by houseLocation for depan and belakang (R1.3)"`; `web/e2e/room-filter.spec.ts` (`/?rumah=depan`, `/?rumah=belakang`). |
| 1.4 ("Hanya yang tersedia"; `unconfirmed` tidak pernah dianggap tersedia) | lulus | `web/tests/room-filter.test.ts` › `"filters by availableOnly and never treats unconfirmed or unknown statuses as available (R1.4)"`; `web/e2e/room-filter.spec.ts` (`/?tersedia=1`); live `curl /?rumah=belakang&tersedia=1` menyingkirkan `CONTOH-01` (`unconfirmed`). |
| 1.5 (Kombinasi saringan AND) | lulus | `web/tests/room-filter.test.ts` › `"combines multiple active filters with logical AND (R1.5)"`; `web/e2e/room-filter.spec.ts` › `"combines filters through the GET form and resets cleanly (R1.5, R2.1–R2.3, R3.3)"`. |
| 1.6 (Disaring di server memakai `listPublicRooms`, tanpa draf/nonaktif) | lulus | `web/components/catalog/catalog-rooms.tsx` memakai `listPublicRooms()`; `web/e2e/room-filter.spec.ts` memastikan `E2E-F-D1` (draf) dan `E2E-F-X1` (nonaktif) tidak pernah tampil. |
| 1.7 (Urutan baku `sortCatalogRooms` terjaga) | lulus | `web/tests/room-filter.test.ts` › `"keeps standard catalogue order when paired with sortCatalogRooms (R1.7)"`; `web/e2e/room-filter.spec.ts`. |
| 2.1 (Parameter URL berbahasa Indonesia) | lulus | `web/tests/room-filter.test.ts` (`ac`, `kmd`, `rumah`, `tersedia`); `web/tests/room-filter-view.test.ts`; `web/e2e/room-filter.spec.ts`. |
| 2.2 (Form `<form method="get" action="/">` tanpa JS klien) | lulus sebagian (batas streaming `cacheComponents` saat JS mati, `F7`) | `web/tests/room-filter-view.test.ts` membuktikan `<form method="get" action="/">` tanpa `"use client"` dan tanpa handler JS; `web/e2e/room-filter.spec.ts` membuktikan form dan hasil tersaring ada lengkap di HTML awal saat `javaScriptEnabled: false` (UA `WhatsApp/2` dan browser biasa). Batas: seperti seluruh halaman publik ber-`cacheComponents: true` (`docs/keputusan.md`, 24 November 2026), isi di dalam `<Suspense>` di-stream dalam `<div hidden>` sehingga di browser tanpa JS hanya status memuat yang tampak visual. |
| 2.3 (URL tersaring bisa dibagikan & memuat ulang hasil sama) | lulus | `web/e2e/room-filter.spec.ts` › `"preserves shareable URL state and keeps QR, share link, and Tanya pengelola unchanged on both servers (R2.3, R4.1, R4.4)"`. |
| 2.4–2.5 (Parameter asing/nilai salah/array diabaikan aman, HTTP 200, tanpa pantulan) | lulus | `web/tests/room-filter.test.ts`; `web/e2e/room-filter.spec.ts` › `"safely ignores unknown and invalid parameters with HTTP 200 and no reflection (R2.4, R2.5)"`; live `curl /?ac=xyz&kmd=99&asing=1` HTTP 200. |
| 3.1 (Jumlah hasil ditampilkan) | lulus | `web/tests/room-filter.test.ts` › `"filterResultCountText (R3.1, F3)"`; `web/e2e/room-filter.spec.ts`; live `curl` (`Menampilkan 1 kamar.`, `Menampilkan 0 dari 1 kamar.`, `Menampilkan 1 dari 1 kamar.`). |
| 3.2–3.3 (Hasil kosong `"Tidak ada kamar yang cocok"` + tautan `"Hapus saringan"`) | lulus | `web/tests/room-filter-view.test.ts`; `web/e2e/room-filter.spec.ts` › `"shows Tidak ada kamar yang cocok and a clear link when no room matches (R3.2)"`; live `curl /?rumah=belakang&tersedia=1`. |
| 3.4 (Katalog tanpa kamar publik tetap `catalog-empty`) | lulus | `web/e2e/catalog.spec.ts` › `"says that no room can be shown yet when none is public (R1.7)"` (tetap lulus dalam 225 E2E). |
| 3.5–3.6 (Status memuat & gagal Firestore dengan tautan `"Muat ulang"`) | lulus | `web/e2e/catalog.spec.ts` (status memuat & Firestore mati di `/`); `web/e2e/room-filter.spec.ts` › `"shows catalog-failed with retry link preserving filter when Firestore is unreachable (R3.6, F5)"`. |
| 3.7 (Pemberitahuan data simulasi mengikuti hasil yang tampil) | lulus | `web/e2e/room-filter.spec.ts` (`/?ac=ya` menyembunyikan pemberitahuan simulasi saat `E2E-F-A2` tersaring keluar; `/?ac=tidak` menampilkannya). |
| 4.1–4.4 (Invarian QR, tautan bagikan, `"Paling banyak ditanyakan"`, metadata, `"Tanya pengelola"`) | lulus | `web/tests/room-filter-view.test.ts` (isolasi `searchParams` di `page.tsx`); `web/e2e/room-filter.spec.ts` (semua 4 invarian diuji E2E); live `curl` pada `kost-web-00006-7md` membuktikan `most-asked-room` tetap menampilkan `CONTOH-01` bahkan saat daftar utama kosong. |
| 4.5–4.6 (Halaman lain tidak berubah; tahan saat `kost-ml` mati) | lulus | Tidak ada perubahan di `/kamar/[code]`, `/pengelola/kamar`, `/pengelola`; seluruh E2E berjalan dengan `kost-ml` mati (`ML_STANDIN_PORT` tertutup) dan `web/e2e/ml-down.spec.ts` tetap lulus. |
| 5.1–5.4 (360 px & 1280 px, target sentuh >= 44 px, bahasa Indonesia, kontras, tanpa emoji, tanpa paket baru) | lulus | `web/e2e/room-filter.spec.ts` › `"fits 360 px and 1280 px, meets 44 px touch targets, and makes zero foreign requests (R5.1, R5.2, R5.4)"`; `web/tests/design-tokens.test.ts`; `web/tests/no-emoji.test.ts`; `web/package.json` dan `web/package-lock.json` tidak berubah. |

## Verifikasi live pasca-deploy (`kost-web-00006-7md`, 1 Desember 2026)

Rincian penuh deploy ulang ada di `docs/testing/gcp-deployment.md`, bagian **"Deploy ulang saringan"**. Ringkasan hasil `curl` baca-saja terhadap `kost-web-00006-7md`:

- `/`: HTTP 200, form GET tampil, `room-card` = `CONTOH-01` (`Menampilkan 1 kamar.`), QR & tautan bagikan tetap `<PUBLIC_BASE_URL>/`, `"Tanya pengelola"` tidak berubah.
- `/?ac=ya`: HTTP 200, `<option value="ya" selected="">`, `room-card` = 0 (`Menampilkan 0 dari 1 kamar.`, `"Tidak ada kamar yang cocok"`, `"Hapus saringan"`), `most-asked-room` tetap menampilkan `CONTOH-01` (tidak ikut tersaring).
- `/?ac=tidak`: HTTP 200, `<option value="tidak" selected="">`, `room-card` = `CONTOH-01` (`Menampilkan 1 dari 1 kamar.`), `most-asked-room` tetap tampil.
- `/?rumah=belakang&tersedia=1`: HTTP 200, `room-card` = 0 (`Menampilkan 0 dari 1 kamar.`, `"Tidak ada kamar yang cocok"`, `"Hapus saringan"` — `CONTOH-01` berstatus `unconfirmed` tidak dianggap tersedia), `most-asked-room` tetap menampilkan `CONTOH-01`.
- `/?ac=xyz&kmd=99&asing=1`: HTTP 200, diabaikan aman menjadi `"semua"`, `room-card` = `CONTOH-01` (`Menampilkan 1 kamar.`), tanpa `"Hapus saringan"`.
- `/kamar/CONTOH-01`: HTTP 200, harga `Rp750.000`, `Belum terkonfirmasi`, `og:description`, `og:image`, dan tautan WhatsApp 2 baris tetap utuh.
- `/pengelola`: HTTP 307 ke `/pengelola/masuk`.
