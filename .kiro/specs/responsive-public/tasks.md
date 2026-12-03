# Tasks — responsive-public

> **Status:** disetujui pemilik repo, 1 Desember 2026 (`docs/keputusan.md`); revisi Task 6–10 disetujui bersama rencana implementasi, 1 Desember 2026.
>
> **Aturan centang (`CLAUDE.md` bagian 2):** setiap task yang menyentuh `web/` baru boleh dicentang setelah `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` lulus dengan log tersimpan di `F:\kost-scratch\`.

## Fase 1 — Tata letak responsif awal (selesai 1 Desember 2026)

- [x] **Task 1 — Dokumen keputusan, arahan tampilan, dan spec `responsive-public`**
  - Requirement: R1.1–R1.5, R2.1–R2.4, R3.1–R3.4, R4.1–R4.4, R5.1–R5.4 (versi awal).
  - Menulis `.kiro/specs/responsive-public/{requirements,design,tasks}.md`, mencatat keputusan di `docs/keputusan.md`, dan memperbarui `docs/tampilan.md`.

- [x] **Task 2 — Katalog `/` responsif, foto `sizes`, peta proporsional, dan keterbacaan `~70ch`**
  - Requirement: R1–R2, R4–R5 (versi awal).

- [x] **Task 3 — Halaman kamar `/kamar/{code}` dua kolom dengan panel kanan sticky dan bilah WhatsApp `< 1024 px`**
  - Requirement: R1, R3–R5 (versi awal).

- [x] **Task 4 — E2E Playwright 5 ukuran layar, 10 tangkapan layar, dan gerbang penuh**
  - Requirement: R1–R5 (versi awal).

- [x] **Task 5 — Deploy ulang `kost-web` (prosedur B7), catatan uji, dan `STATUS.md`**
  - Requirement: R1–R5 & prosedur B7 `gcp-deployment` (`kost-web-00012-6km`).

## Fase 2 — Revisi tata letak PC/Tablet/HP & chatbot mengambang (1 Desember 2026)

- [x] **Task 6 — Revisi spec `responsive-public`, `model-service-chatbot` R4, dan `docs/tampilan.md`**
  - Requirement: `responsive-public` R1–R5 (revisi); `model-service-chatbot` R4.1–R4.10, R5.1–R5.4.
  - Perbarui `.kiro/specs/responsive-public/{requirements,design,tasks}.md`, `.kiro/specs/model-service-chatbot/requirements.md` (R4/R5), dan `docs/tampilan.md` (pasangan warna batas `surface` di atas `accent`, bayangan launcher/panel, ikon baru, susunan layar baru `/` dan `/kamar/{code}`).

- [x] **Task 7 — Chatbot mengambang (`ChatWidget` + `OpenChatButton`) dan utilitas bersama**
  - Requirement: `responsive-public` R4.1–R4.4, R5.3; `model-service-chatbot` R4.1–R4.10, R5.1–R5.4.
  - Tambah ikon SVG (`close`, `chevron-left`, `chevron-right`, `sliders`), aturan `.filter-details::details-content` di `globals.css`, helper chip/hitung filter di `room-filter.ts`, `loadPublicRooms` di `catalog-page.ts`, dan `OpenChatButton`.
  - Ubah `ChatWidget` menjadi launcher mengambang (`56 px`, pil Desktop, bulat ikon Tablet/HP, naik di atas `whatsapp-bar` `< 1024 px` via `ResizeObserver`, `print:hidden`, hanya tampil setelah JS aktif) + dialog panel (`380 × <= 560` di `>= 768`, layar penuh `100dvh` + scroll lock di `< 768`, `Escape` → fokus launcher, focus trap, pemberitahuan privasi R4.10, semua pemicu membuka panel yang sama).

- [x] **Task 8 — Tata letak baru Katalog `/` (Header, Hero 7:5, Sidebar 272 px, Saringan `<details>`/Radio Segmen, Pita Bawah, Footer)**
  - Requirement: `responsive-public` R1.1–R1.5, R2.1–R2.4, R5.1–R5.4.
  - Perbarui `CatalogHeader`, `CatalogHero`, `page.tsx`, `RoomFilterForm`, `CatalogRooms`, `RoomCard`, `MostAskedRooms`, `QrCode`, `SiteLocation`, dan `CatalogContact` tanpa duplikasi komponen di DOM dan tanpa mengubah halaman pengelola.

- [x] **Task 9 — Tata letak baru Halaman Kamar `/kamar/{code}` (Grid 7:5, Galeri 4:3/16:10/270px, 3 Petak, Fasilitas, Lokasi 2 Kolom, Panel Kanan Sticky, Bilah Bawah `< 1024 px`)**
  - Requirement: `responsive-public` R3.1–R3.4, R4.2, R4.4, R5.1–R5.4.
  - Perbarui `kamar/[code]/page.tsx`, `RoomGallery` + `RoomGalleryControls`, `RoomDetailView`/`RoomDetailPage`, `WhatsappBar`/`WhatsappButton`, dan `ShareRoom` dengan tepat 1 tautan `wa.me` kamar di `<main>`.

- [x] **Task 10 — Pembaruan Unit & E2E 5 Ukuran Layar, 13 Tangkapan Layar, Deploy Ulang `kost-web` B7, dan Penutupan Dokumen**
  - Requirement: `responsive-public` R1–R5; `model-service-chatbot` R4–R5; `gcp-deployment` B7.
  - Perbarui unit test & E2E test (`responsive-public.spec.ts`, `chatbot-widget.spec.ts`, `room-filter.spec.ts`, `catalog.spec.ts`, `room-detail.spec.ts`, `main-flow.spec.ts`, `ml-down.spec.ts`, dan `project-foundation-bukti.md` bila rujukan judul berubah).
  - Ambil ulang 10 tangkapan layar (`/` & `/kamar/CONTOH-01` di 5 ukuran) + 3 tangkapan panel chat terbuka (`360`, `768`, `1280`) ke `docs/testing/responsive-public/` dan tinjau visual.
  - Jalankan `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, `npm run test:e2e` dengan log di `F:\kost-scratch\`. Commit & push.
  - Deploy ulang `kost-web` prosedur B7 dengan 13 env yang sama (rollback ke `kost-web-00012-6km` bila gagal); cek GET (`/health`, `/`, `/kamar/CONTOH-01`, `/pengelola` `307`) + log Cloud Run + tepat **1** `POST /api/chat` live.
  - Perbarui `docs/testing/responsive-public.md`, `docs/testing/model-service-chatbot.md`, `docs/testing/gcp-deployment.md`, dan `docs/STATUS.md` (`<= 80` baris), jalankan `npm test` penutup + pindai nol kebocoran, commit & push, lalu laporkan letak tangkapan layar.

## Fase 3 — Perapian tata letak, widget chat ringkas, dan perbaikan bug alamat (2 Desember 2026)

- [x] **Task 11 — Pembaruan spec (`model-service-chatbot`, `responsive-public`) dan `docs/tampilan.md`**
  - Requirement: `responsive-public` R1.1, R2.1, R3.1, R4.2–R4.3, R5.1, R5.5; `model-service-chatbot` R4.1, R4.3, R4.5, R4.10.
  - Perbarui `requirements.md`, `design.md`, dan `tasks.md` kedua spec serta `docs/tampilan.md` sebelum mengubah kode.

- [x] **Task 12 — Perbaikan encoding berkas env scratchpad dan penjaga mojibake `KOST_ADDRESS` di `config.ts`**
  - Requirement: `responsive-public` R5.5 (`RP14`).
  - Perbaiki `F:\kost-scratch\gcp-deploy\web-env-stage-b.yaml` menjadi UTF-8 tanpa BOM dengan `U+00E2 U+20AC U+201C` dipulihkan ke `U+2013` (`–`), tanpa mencetak nilai alamat.
  - Tambah penjaga mojibake (`"â€"`, `"Ã"`, `"Â"`) di `web/lib/server/config.ts` dan test unit di `web/tests/config.test.ts`.

- [x] **Task 13 — Perapian header, widget chat ringkas, dan tata letak D1–D4**
  - Requirement: `responsive-public` R1.1, R2.1, R3.1, R4.2–R4.3, R5.1 (`RP15`–`RP17`); `model-service-chatbot` R4.1, R4.3, R4.5, R4.10.
  - Hapus navigasi jangkar header di `catalog-header.tsx`; ringkas `chat-text.ts` & `chat-widget.tsx` (tanpa subjudul, gelembung pembuka + 4 pil cepat, auto-grow 1–4 baris + `Enter`/`Shift+Enter` + tombol panah `44 px`, penghitung `>= 400`, R4.10 padat + `"Info"` di bawah input, launcher `×` saat terbuka); rapikan `page.tsx`, `map-preview.tsx`, `site-location.tsx`, `qr-code.tsx`, `share-room.tsx`, dan `photo-with-fallback.tsx`. Halaman pengelola tidak diubah.

- [x] **Task 14 — Pembaruan unit & E2E, tangkapan layar, deploy ulang `kost-web` B7, dan penutupan dokumen**
  - Requirement: `responsive-public` R1–R5; `model-service-chatbot` R4–R5; `gcp-deployment` B7.
  - Perbarui `chat-widget.test.ts`, `room-card.test.ts`, `chatbot-widget.spec.ts`, dan `responsive-public.spec.ts`; jalankan `tsc`, `lint`, `test:all`, `test:e2e` dengan log di `F:\kost-scratch\`; tinjau tangkapan layar terbaru di `docs/testing/responsive-public/`; commit & push.
  - Deploy ulang `kost-web` prosedur B7 dengan berkas env yang sudah diperbaiki encodingnya (13 env, rollback `kost-web-00013-gl5` bila gagal), cek `KOST_ADDRESS` bebas mojibake & UTF-8 valid (ya/tidak saja), cek GET + tepat 1 `POST /api/chat` + log Cloud Run.
  - Perbarui `docs/testing/{responsive-public,model-service-chatbot,gcp-deployment}.md` dan `docs/STATUS.md` (`<= 80` baris), jalankan `npm test` penutup + pindai kebocoran, commit & push.

- [x] **Task 15 — Titik galeri HP di atas foto dan bilah WhatsApp tanpa catatan pesan (3 Desember 2026)**
  - Selesai 3 Desember 2026: commit `c689b13`, gerbang `log-836`–`log-841`, deploy `kost-web-00019-7jp` (`log-842`–`log-844`). Bukti di `docs/testing/public-catalog.md` "Task 16" dan `docs/testing/gcp-deployment.md`.
  - Requirement: `responsive-public` R3.1–R3.3; `public-catalog` R3.10 (dicabut), C11, task 16.
  - Ditambahkan atas keputusan pemilik repo, 3 Desember 2026. `requirements.md`, `design.md`, dan `docs/tampilan.md` diperbarui sebelum kode.
  - `room-gallery.tsx`:
    - titik HP berada di atas foto, di tengah bawah, dalam pil gelap semi-transparan;
    - area ketuk tiap titik `24 × 44 px` dengan `aria-label`;
    - titik dan penghitung hanya tampil bila foto lebih dari satu;
    - tanpa ruang kosong di bawah foto.
  - `whatsapp-bar.tsx`: catatan pesan dihapus.
  - Bukti:
    - `responsive-public.spec.ts`: di 360 px titik berada di dalam kotak foto; di 1280 px titik tidak tampil, penghitung dan tombol sebelumnya/berikutnya tampil;
    - tangkapan layar `docs/testing/responsive-public/` ditinjau;
    - `tsc`, `lint`, `test:all`, dan `test:e2e` lulus dengan log di `F:\kost-scratch\`;
    - deploy `kost-web` B7 dengan rollback `kost-web-00018-l4f`.
