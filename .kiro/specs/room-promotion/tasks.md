# Tasks — room-promotion

> **Status:** disetujui pemilik repo, 1 Desember 2026.
>
> **Aturan centang (`CLAUDE.md` bagian 2):** setiap task cukup kecil untuk satu commit dan merujuk nomor requirement. Setiap task yang menyentuh `web/` (Task 1–4) baru boleh dicentang setelah `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` di `web` lulus dengan log tersimpan di `F:\kost-scratch\`.

- [x] **Task 1 — Modul logika murni promosi, helper QR data URI, dan uji unit**
  - Requirement: R1.2–R1.4, R1.8, R1.10, R2.2, R2.3, R2.5, R2.6, R3.1, R5.4.
  - Buat `web/lib/room-promotion.ts` (`PROMOTION_ROUTES`, `publicAvailableCatalogUrl`, `filterAvailablePromotionRooms`, `buildAvailableRoomsShareText`, `derivePosterHighlights`, dan konstanta teks bersama).
  - Tambahkan `qrCodeDataUri` di `web/lib/server/qr-code.ts`.
  - Buat `web/tests/room-promotion.test.ts` (kamar `available` saja, format harga, AC/Non-AC, kamar mandi dalam, tanggal WIB, tautan dari `PUBLIC_BASE_URL` dan encoding kode, penanda simulasi, kasus kosong, keunggulan poster hanya dari kamar asli terverifikasi tanpa jumlah/harga, serta `qrCodeDataUri`).
  - Jalankan `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` dengan log di `F:\kost-scratch\`. Commit tersendiri.

- [x] **Task 2 — Fitur 1: Halaman `/pengelola/bagikan`, tautan dashboard & kepala panel, dan uji statis**
  - Requirement: R1.1–R1.10, R4.1–R4.7, R5.1–R5.4.
  - Tambah `PrinterIcon` dan `ShareIcon` di `web/components/ui/icons.tsx`.
  - Perbarui `web/components/panel/panel-header.tsx` (`print:hidden`, tautan `Bagikan` dan `Poster`) dan `web/components/dashboard/dashboard-view.tsx` (tautan `"Bagikan kamar kosong"` dan `"Poster & label cetak"`), serta selaraskan `web/tests/dashboard-view.test.ts`.
  - Buat `web/components/promotion/share-available-rooms.tsx` dan `web/app/pengelola/(panel)/bagikan/page.tsx`.
  - Buat `web/tests/room-promotion-view.test.ts` untuk `ShareAvailableRooms` dan penjaga halaman `/pengelola/bagikan`.
  - Jalankan `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` dengan log di `F:\kost-scratch\`. Commit tersendiri.

- [x] **Task 3 — Fitur 2: Poster A4 `/pengelola/poster`, Label QR `/pengelola/poster/label`, CSS `@media print`, dan uji statis**
  - Requirement: R2.1–R2.6, R3.1–R3.6, R4.1–R4.7, R5.1–R5.4.
  - Perbarui `web/app/globals.css` (`@media print` A4 hitam-putih tanpa token baru) dan `web/app/pengelola/(panel)/layout.tsx` (`print:max-w-none print:p-0`).
  - Buat `web/components/promotion/print-button.tsx`, `web/components/promotion/poster-view.tsx`, `web/app/pengelola/(panel)/poster/page.tsx`, `web/components/promotion/room-qr-labels.tsx`, dan `web/app/pengelola/(panel)/poster/label/page.tsx`.
  - Perluas `web/tests/room-promotion-view.test.ts` untuk `PosterView`, `RoomQrLabels`, dan penjaga kedua halaman poster/label.
  - Jalankan `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` dengan log di `F:\kost-scratch\`. Commit tersendiri.

- [x] **Task 4 — Uji E2E Playwright 360 px (dan cetak A4) serta penjaga bundle Firebase**
  - Requirement: R1.1–R1.10, R2.1–R2.6, R3.1–R3.6, R4.1–R4.7, R5.1–R5.4.
  - Buat `web/e2e/room-promotion.spec.ts` (akses tanpa sesi/non-admin ditolak, `no-store`, Auth/Firestore mati, bagikan kamar kosong & salin teks & Web Share & kasus kosong, poster & label QR dengan verifikasi SVG QR di dua `PUBLIC_BASE_URL`, emulasi `@media print` untuk navigasi tersembunyi dan QR `>= 8 cm`, pemilih kamar label, 360 px & 1280 px, target sentuh `>= 44 px`, dan `kost-ml` mati).
  - Perbarui `web/e2e/firebase-bundle.spec.ts` untuk ketiga route panel baru.
  - Jalankan `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` dengan log di `F:\kost-scratch\`. Commit tersendiri, lalu push sebelum deploy ulang `kost-web`.

- [x] **Task 5 — Bukti uji, catatan deploy ulang, panduan pengelola, dan pembaruan status**
  - Requirement: seluruh R1–R5 & pelaporan jujur `CLAUDE.md` bagian 2 & 12.
  - Tulis `docs/testing/room-promotion.md` (peta bukti per kriteria, daftar log scratchpad, hasil E2E & print media, dan hasil pemeriksaan pasca-deploy).
  - Tambahkan bagian `"Deploy ulang promosi (room-promotion)"` di `docs/testing/gcp-deployment.md`.
  - Perbarui `docs/panduan-pengelola.md` (cara membagikan kamar kosong dan mencetak poster A4 serta label QR) dan `web/tests/manager-guide.test.ts`.
  - Perbarui `docs/STATUS.md` (maks ~80 baris), centang Task 5, jalankan `npm test` dengan log di `F:\kost-scratch\`, pindai diff untuk nol kebocoran, commit, push, lalu berhenti.

- [x] **Task 6 — Revisi (1 Des 2026): Hapus label QR per kamar dan sumber `"label"`**
  - Requirement: R1.1, R2.1, R3.1–R3.3, R4.1–R4.7, R5.1–R5.4; penyelarasan `business-indicators` R2.1, R2.3, R2.6, R2.7, R3.2.
  - Hapus `web/app/pengelola/(panel)/poster/label/page.tsx` dan `web/components/promotion/room-qr-labels.tsx`.
  - Hapus tautan/konstanta label di `web/components/promotion/poster-view.tsx`, `web/lib/room-promotion.ts`, dan ubah tautan dashboard `POSTER_PRINT_TEXT` menjadi `"Poster cetak"`.
  - Hapus `"label"` dari `PROMOTION_SOURCES`, `TRAFFIC_SOURCES`, `TRAFFIC_SOURCE_LABELS`, `summarizeTrafficWindow`, dan ekspor CSV harian; pastikan `?dari=label` diperlakukan sebagai `"langsung"`.
  - Perbarui `docs/api-contract.md`, `data/data-dictionary.md`, `docs/tampilan.md`, `docs/panduan-pengelola.md`, `docs/keputusan.md`, serta seluruh unit/emulator/E2E test (`room-promotion*.test.ts`, `business-indicators.test.ts`, `manager-guide.test.ts`, `emulator/visits.test.ts`, `emulator/whatsapp-clicks.test.ts`, `e2e/room-promotion.spec.ts`, `e2e/business-indicators.spec.ts`, `e2e/firebase-bundle.spec.ts`).
  - Jalankan `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` dengan log di `F:\kost-scratch\`. Commit tersendiri.
