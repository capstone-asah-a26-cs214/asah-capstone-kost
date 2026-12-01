# Catatan Uji — Spec `room-promotion`

> **Status:** seluruh 5 task selesai pada **1 Desember 2026** (keputusan pemilik repo tanggal 1 Desember 2026; tercatat di `docs/keputusan.md`).
>
> **Lingkungan uji:** Node.js 24.16.0 (Windows), Vitest (`npm run test:all`: unit + Firebase Emulator Suite), Playwright Chromium 360 px, 1280 px, & emulasi `@media print` A4 (`npm run test:e2e`), serta verifikasi baca-saja pasca-deploy pada revisi Cloud Run **`kost-web-00007-rf2`**. Tidak ada paket atau framework baru yang ditambahkan.

## Ringkasan eksekusi per task

| Task | Commit | Gerbang uji | Hasil | Log scratchpad (`F:\kost-scratch\`) |
| --- | --- | --- | --- | --- |
| Commit 0 (Keputusan, spec, `tampilan.md`) | `37eca54` | `npm test` | 68 file / 1164 unit lulus | `log-515-room-promotion-spec-unit.txt` |
| Task 1 (`web/lib/room-promotion.ts`, `qrCodeDataUri`, uji unit) | `4667076` | `tsc`, `lint`, `test:all`, `test:e2e` | `tsc` 0, `lint` 0, unit 69/1174, emulator 38/640, E2E 225 lulus | `log-516` s.d. `log-519` |
| Task 2 (`/pengelola/bagikan`, dashboard & `PanelHeader`, uji statis) | `05e4108` | `tsc`, `lint`, `test:all`, `test:e2e` | Run awal gagal 1 HTML-escape `&amp;` di `dashboard-view.test.ts` (`log-522`), 1 lint `react-hooks/set-state-in-effect` (`log-524`, diganti `useSyncExternalStore`), 1x crash worker `0xC0000409` (`3221226505`) pada `tests/emulator/photo-upload-checks.test.ts` (`log-529`, 37/38 lulus), dan 1 jumlah kontrol header di `sign-out.spec.ts` (`log-532`, 3 → 5 kontrol); sesudah diperbaiki: `tsc` 0, `lint` 0, unit 70/1181, emulator 38/640, E2E 225 lulus | `log-520` s.d. `log-536` |
| Task 3 (`/pengelola/poster`, `/pengelola/poster/label`, `@media print`, uji statis) | `18ce51b` | `tsc`, `lint`, `test:all`, `test:e2e` | `tsc` 0, `lint` 0, unit 70/1193, emulator 38/640, E2E 225 lulus | `log-537` s.d. `log-540` |
| Task 4 (`web/e2e/room-promotion.spec.ts` & `firebase-bundle.spec.ts`) | `6f7dc29` | `tsc`, `lint`, `test:all`, `test:e2e` | Run awal gagal 2 test di `room-promotion.spec.ts` (`log-544`: strict locator `getByRole('alert')` ikut mengenai `#__next-route-announcer__`, dan emulasi cetak memakai viewport 360 px sebelum disetel ke A4 `794×1123`); sesudah diperbaiki (`print:max-w-none` + A4 viewport): `tsc` 0, `lint` 0, unit 70/1193, emulator 38/640, E2E **236 lulus** | `log-541` s.d. `log-548` |
| Task 5 (Bukti uji, catatan deploy, panduan pengelola, `STATUS.md`) | — | `npm test` | Lulus (`log-549-room-promotion-final-unit.txt`) | `log-549-room-promotion-final-unit.txt` |

- **Catatan crash `0xC0000409` (Node.js 24.16.0):** muncul **1 kali** pada worker `tests/emulator/photo-upload-checks.test.ts` di `log-529` (Task 2), dan **0 kali** pada `log-518`, `log-531`, `log-535`, `log-539`, `log-543`, `log-547` serta seluruh run `test:e2e`.

## Bukti per kriteria (`requirements.md`)

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 1.1 (Tautan dari dashboard `/pengelola` ke `/pengelola/bagikan` & `/pengelola/poster`) | lulus | `web/tests/dashboard-view.test.ts`; `web/e2e/room-promotion.spec.ts` › `"opens from dashboard, composes available verified rooms..."`. |
| 1.2–1.4 (Hanya kamar aktif terverifikasi berstatus `available`, WIB, format harga, AC/Non-AC, kamar mandi dalam, URL dari `PUBLIC_BASE_URL`, tanpa `/pengelola`) | lulus | `web/tests/room-promotion.test.ts` (`filterAvailablePromotionRooms`, `buildAvailableRoomsShareText`, `publicAvailableCatalogUrl`); `web/e2e/room-promotion.spec.ts` diuji pada kedua server (`SERVERS[0]` & `SERVERS[1]`). |
| 1.5–1.7 (Bidang baca-saja, `"Salin teks"` + fallback gagal, `"Bagikan"` kondisional Web Share API & abaikan `AbortError`) | lulus | `web/tests/room-promotion-view.test.ts` (SSR menyembunyikan `"Bagikan"`); `web/e2e/room-promotion.spec.ts` (uji clipboard sukses/gagal, Web Share tampil saat tersedia & tersembunyi saat tiada, `AbortError`). |
| 1.8–1.10 (Kasus kosong `"Belum ada kamar tersedia untuk dibagikan"`, peringatan simulasi, tanpa kirim otomatis & tanpa data penghuni) | lulus | `web/tests/room-promotion.test.ts`; `web/tests/room-promotion-view.test.ts`; `web/e2e/room-promotion.spec.ts` › `"shows empty message without textarea or copy/share buttons..."`. |
| 2.1–2.3 (Poster A4: nama kost, `"Cek kamar kosong dan harga terbaru"`, keunggulan hanya dari kamar asli terverifikasi, alamat `KOST_ADDRESS`, QR ke `<PUBLIC_BASE_URL>/?tersedia=1` + URL tertulis, tanpa jumlah kamar / harga) | lulus | `web/tests/room-promotion.test.ts` (`derivePosterHighlights`); `web/tests/room-promotion-view.test.ts` (`PosterView`); `web/e2e/room-promotion.spec.ts` (verifikasi SVG QR persis pada kedua `PUBLIC_BASE_URL`, pengecualian kamar AC simulasi, nol `Rp`/jumlah kamar). |
| 2.4–2.6 (`@media print` A4 hitam-putih, tanpa navigasi panel saat dicetak, QR `>= 8 cm` (`9 cm`), fallback tanpa kamar asli & fallback QR gagal) | lulus | `web/app/globals.css`; `web/components/panel/panel-header.tsx` (`print:hidden`); `web/tests/room-promotion-view.test.ts`; `web/e2e/room-promotion.spec.ts` (`emulateMedia({ media: "print" })` di A4 `794×1123`: header & tombol cetak tersembunyi, lebar & tinggi QR `>= 302 px`). |
| 3.1–3.6 (Label QR per kamar terverifikasi, pemilih kamar, garis potong, kisi 2 kolom A4, `break-inside-avoid`, 0 dipilih nonaktifkan cetak, 0 kamar terverifikasi tampil pesan kosong) | lulus | `web/tests/room-promotion-view.test.ts` (`RoomQrLabels`); `web/e2e/room-promotion.spec.ts` › `"renders selectable verified room QR labels..."` & `"shows empty state on /pengelola/poster/label..."`. |
| 4.1–4.7 (Sesi & claim admin di server, `no-store`, `noindex`, `AdminGate`, `Sesi belum bisa diperiksa`, `LoadFailed`, tanpa email/UID/SDK Firebase browser, tahan saat `kost-ml` mati) | lulus | `web/tests/panel-pages-guard.test.ts`; `web/e2e/room-promotion.spec.ts` (akses tanpa sesi/cookie palsu/non-admin, `AUTH_DOWN_SERVER`, `FIRESTORE_DOWN_SERVER`); `web/e2e/firebase-bundle.spec.ts` (3 route baru); live `curl` `307` ke `/pengelola/masuk` pada `kost-web-00007-rf2`. |
| 5.1–5.4 (Mobile-first 360 px & 1280 px, target sentuh `>= 44 px`, bahasa Indonesia, kontras token `docs/tampilan.md`, tanpa emoji, tanpa paket baru) | lulus | `web/e2e/room-promotion.spec.ts`; `web/e2e/sign-out.spec.ts`; `web/tests/design-tokens.test.ts`; `web/tests/no-emoji.test.ts`; `web/package.json` dan `web/package-lock.json` tidak berubah. |

## Verifikasi live pasca-deploy (`kost-web-00007-rf2`, 1 Desember 2026)

Rincian penuh deploy ulang ada di `docs/testing/gcp-deployment.md`, bagian **"Deploy ulang promosi (`room-promotion`)"**. Ringkasan hasil `curl` baca-saja terhadap `kost-web-00007-rf2`:

- `/health`: HTTP 200 JSON (`status: ok`).
- `/`: HTTP 200 (`CONTOH-01` tampil utuh).
- `/kamar/CONTOH-01`: HTTP 200 (`Rp750.000`, tautan WhatsApp dengan URL kamar publik utuh).
- `/pengelola`, `/pengelola/bagikan`, `/pengelola/poster`, dan `/pengelola/poster/label` tanpa sesi: keempatnya **HTTP 307** ke `/pengelola/masuk` tanpa membocorkan konten panel maupun data kamar.

## Revisi pencabutan label QR per kamar (Task 6 — 1 Desember 2026)

Sesuai keputusan pemilik repo tanggal 1 Desember 2026 (`docs/keputusan.md`), fitur label QR per kamar dicabut (commit `34aec9e`, diverifikasi pada gerbang penuh `log-669`, `log-670`, `log-672`, `log-673` serta deploy `kost-web-00012-6km`):

- Rute `/pengelola/poster/label`, komponen `RoomQrLabels`, tautan dari `/pengelola/poster`, serta aturan cetak label dihapus; tautan dashboard `/pengelola` diperbarui dari `"Poster & label cetak"` menjadi `"Poster cetak"`.
- Sumber `"label"` dihapus dari daftar tertutup `PROMOTION_SOURCES` / `TRAFFIC_SOURCES` (kunjungan `?dari=label` masuk diperlakukan sebagai `"langsung"`).
- **Bukti uji:** `web/tests/room-promotion.test.ts`, `web/tests/room-promotion-view.test.ts`, `web/tests/manager-guide.test.ts`, dan `web/e2e/room-promotion.spec.ts` membuktikan `/pengelola/poster/label` menjawab **`307`** tanpa sesi dan **`404`** saat sudah masuk sebagai pengelola.
- **Verifikasi live (`kost-web-00012-6km`, `log-675`):** `GET /pengelola/poster/label` tanpa sesi menjawab **`307`** ke `/pengelola/masuk` tanpa kebocoran konten (`0 POST`).
