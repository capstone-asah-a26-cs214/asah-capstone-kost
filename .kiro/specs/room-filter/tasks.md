# Tasks — room-filter

> **Status:** disetujui pemilik repo, 1 Desember 2026.
>
> **Aturan centang (`CLAUDE.md` bagian 2):** setiap task cukup kecil untuk satu commit dan merujuk nomor requirement. Setiap task yang menyentuh `web/` (Task 1–3) baru boleh dicentang setelah `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` di `web` lulus dengan log tersimpan di `F:\kost-scratch\`.

- [x] **Task 1 — Modul logika saringan dan pembacaan parameter URL + uji unit**
  - Requirement: R1.1–R1.5, R1.7, R2.1, R2.4, R2.5, R3.1, R5.4.
  - Buat `web/lib/room-filter.ts` (modul murni: `parseRoomFilter`, `hasActiveRoomFilter`, `roomFilterQuery`, `filterPublicRooms`, `filterResultCountText`, `PRIVATE_BATHROOM_LABEL` dari `facilityLabel("private_bathroom")`).
  - Buat `web/tests/room-filter.test.ts` mencakup semua saringan tunggal, kombinasi, `unconfirmed`/status asing pada `tersedia=1`, `private_bathroom`, nilai salah/kosong/array/parameter asing/teks mirip skrip, dan immutability.
  - Jalankan `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` dengan log di `F:\kost-scratch\`. Commit tersendiri.

- [ ] **Task 2 — Komponen form GET saringan dan integrasi di katalog `/` + uji statis**
  - Requirement: R1.1–R1.7, R2.1–R2.5, R3.1–R3.7, R4.1–R4.6, R5.1–R5.4.
  - Buat `web/components/catalog/room-filter-form.tsx` (Server Component murni, `<form method="get" action="/">`, kontrol minimal 44 px, token warna `docs/tampilan.md`, tanpa `"use client"`, tanpa emoji).
  - Perbarui `web/components/catalog/catalog-rooms.tsx` dan `web/app/(public)/page.tsx` agar meneruskan `searchParams` hanya ke `CatalogRooms`, menyaring hasil `listPublicRooms()` di server, menampilkan jumlah hasil, kotak kosong `"Tidak ada kamar yang cocok"` + tautan `"Hapus saringan"`, menjaga `catalog-empty` saat 0 kamar publik, dan mempertahankan `MostAskedRooms`, `CatalogContact`, serta metadata pratinjau.
  - Buat `web/tests/room-filter-view.test.ts` (render statis form default & aktif, tanpa `"use client"` / JS handler / `wa.me`, penjaga isolasi `searchParams` di `page.tsx`).
  - Jalankan `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` dengan log di `F:\kost-scratch\`. Commit tersendiri.

- [ ] **Task 3 — Uji E2E Playwright 360 px (dan 1280 px) untuk saringan katalog**
  - Requirement: R1.1–R1.7, R2.1–R2.5, R3.1–R3.7, R4.1–R4.6, R5.1–R5.4.
  - Buat `web/e2e/room-filter.spec.ts` menguji setiap saringan, kombinasi lewat form GET, hasil kosong & `"Hapus saringan"`, parameter salah/asing (HTTP 200), URL dapat dibagikan, tanpa JavaScript (form interaktif non-streaming & HTML awal + metadata browser biasa), invarian `"Paling banyak ditanyakan"` / QR / `"Tautan katalog"` / `"Tanya pengelola"`, lebar 360 px & 1280 px, target sentuh minimal 44 px, tanpa request host luar, dan Firestore mati di URL tersaring.
  - Jalankan `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` dengan log di `F:\kost-scratch\`. Commit tersendiri, lalu push sebelum deploy ulang `kost-web`.

- [ ] **Task 4 — Bukti uji, catatan deploy ulang saringan, dan pembaruan status**
  - Requirement: seluruh R1–R5 & pelaporan jujur `CLAUDE.md` bagian 2 & 12.
  - Tulis `docs/testing/room-filter.md` (peta bukti per kriteria, daftar log scratchpad, catatan batas tanpa JS `F7`, dan hasil `curl` pasca-deploy).
  - Tambahkan bagian `"Deploy ulang saringan"` di `docs/testing/gcp-deployment.md`.
  - Perbarui `docs/STATUS.md` (maks ~80 baris), centang Task 4, jalankan `npm test` dengan log di `F:\kost-scratch\`, pindai diff untuk nol kebocoran, commit, push, lalu berhenti.
