# Tasks — responsive-public

> **Status:** disetujui pemilik repo, 1 Desember 2026 (`docs/keputusan.md`).
>
> **Aturan centang (`CLAUDE.md` bagian 2):** setiap task yang menyentuh `web/` baru boleh dicentang setelah `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` lulus dengan log tersimpan di `F:\kost-scratch\`.

- [x] **Task 1 — Dokumen keputusan, arahan tampilan, dan spec `responsive-public`**
  - Requirement: R1.1–R1.5, R2.1–R2.4, R3.1–R3.4, R4.1–R4.4, R5.1–R5.4.
  - Tulis `.kiro/specs/responsive-public/requirements.md`, `design.md` (termasuk wireframe ASCII per ukuran layar), dan `tasks.md`.
  - Catat penggantian aturan `"satu kolom paling lebar 480 px"` khusus halaman publik di `docs/keputusan.md` dan perbarui `docs/tampilan.md` dengan aturan per ukuran layar.

- [x] **Task 2 — Katalog `/` responsif, foto `sizes`, peta proporsional, dan keterbacaan `~70ch`**
  - Requirement: R1.1–R1.5, R2.1–R2.4, R4.1–R4.4, R5.1–R5.4.
  - Perbarui `CatalogHeader`, `web/app/(public)/page.tsx`, `CatalogRooms`, `RoomFilterForm` (satu baris pada `>= 768 px`), `RoomCard`, `PhotoWithFallback` (prop `sizes`), `MostAskedRooms`, `CatalogContact` (Lokasi berdampingan dengan Kontak/Bagikan di `>= 768 px`), `MapPreview` (`aspect-[16/10]` di `>= 768 px`), `ChatWidget`, `ShareLink`, dan `NotFound`.
  - Pastikan halaman pengelola (`/pengelola/**`) tidak berubah dan `design-tokens.test.ts` + `no-emoji.test.ts` tetap lulus.

- [x] **Task 3 — Halaman kamar `/kamar/{code}` dua kolom dengan panel kanan sticky dan bilah WhatsApp `< 1024 px`**
  - Requirement: R1.1–R1.5, R3.1–R3.4, R4.1–R4.4, R5.1–R5.4.
  - Perbarui `web/app/(public)/kamar/[code]/page.tsx`, `RoomDetailView`/`RoomDetailPage`, `RoomGallery`, dan `WhatsappBar`.
  - Pastikan hanya ada 1 tautan `a[href*="wa.me"]` di DOM, panel kanan `room-summary-panel` menempel saat digulir di `>= 1024 px`, dan bilah WhatsApp menempel di bawah layar hanya untuk `< 1024 px`.
  - Selaraskan 2 selektor yang disetujui pada `web/e2e/catalog.spec.ts` (1280 px) dan `web/e2e/room-detail.spec.ts:598` tanpa mengubah ekspektasi 360 px.

- [x] **Task 4 — E2E Playwright 5 ukuran layar, 10 tangkapan layar, dan gerbang penuh**
  - Requirement: R1.1–R5.4.
  - Buat `web/e2e/responsive-public.spec.ts` untuk `360x800`, `768x1024`, `1024x768`, `1280x800`, dan `1920x1080` (tanpa gulir mendatar, jumlah kolom kartu, batas lebar wadah, bilah WhatsApp `< 1024 px`, panel kanan sticky `>= 1024 px`, saringan, peta, `sizes` & rasio foto, widget chat, hover/fokus, target sentuh `>= 44 px`).
  - Simpan 10 tangkapan layar (`/` dan `/kamar/CONTOH-01` di kelima ukuran) ke `docs/testing/responsive-public/` memakai data simulasi (`CONTOH-01`, `foto-contoh.jpg`, tanpa data asli UMKM).
  - Jalankan `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` dengan log di `F:\kost-scratch\`. Commit dan push.

- [x] **Task 5 — Deploy ulang `kost-web` (prosedur B7), catatan uji, dan `STATUS.md`**
  - Requirement: R1–R5 & prosedur B7 `gcp-deployment`.
  - Deploy ulang `kost-web` dengan 13 variabel env yang sama (`web-env-stage-b.yaml`); rollback ke `kost-web-00011-98c` bila pemeriksaan gagal; tanpa `POST` ke situs live.
  - Verifikasi GET-only: `/pengelola/poster/label` (`307` ke `/pengelola/masuk` sesuai pola panel), `/` (`200`), `/kamar/CONTOH-01` (`200`), `/pengelola` tanpa sesi (`307`), konfigurasi revisi & log Cloud Run (0 error, 0 kebocoran).
  - Tulis `docs/testing/responsive-public.md`, perbarui `docs/testing/room-promotion.md`, `docs/testing/business-indicators.md`, `docs/testing/gcp-deployment.md`, dan `docs/STATUS.md` (`<= 80` baris). Jalankan `npm test` dengan log, pindai diff untuk nol kebocoran, commit, push, dan laporkan letak tangkapan layar.
