# Tasks — business-indicators

> **Status:** disetujui pemilik repo, 1 Desember 2026 (`docs/keputusan.md`). Setiap task yang menyentuh `web` wajib lulus `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` dengan log tersimpan di `F:\kost-scratch\` sebelum dicentang.

- [x] **Task 1 — Pencatatan transaksional `roomStatusEvents` di `rooms.ts` & uji security rules** *(R1.1, R1.2, R4.5; BI1)*
  - Ekspor `type Transaction` dari `web/lib/server/firebase.ts`.
  - Buat `web/lib/server/room-status-events.ts` (`ROOM_STATUS_EVENTS_COLLECTION`, `writeRoomStatusEvent`, `listRoomStatusEvents`).
  - Perbarui `createRoom`, `updateRoom`, `setRoomStatus`, `deactivateRoom`, dan `reactivateRoom` di `web/lib/server/rooms.ts` agar menulis `roomStatusEvents` di transaksi Firestore yang sama tanpa UID/email/PII dan tetap menjaga seluruh guard test.
  - Tambahkan `roomStatusEvents` dan `visitDays` ke `web/tests/emulator/security-rules.test.ts` serta buat `web/tests/emulator/room-status-events.test.ts`.
  - Jalankan `tsc`, `lint`, `test:all`, `test:e2e` (log tersimpan), lalu commit.

- [x] **Task 2 — Modul murni indikator keterisian, sumber trafik, & pembentuk CSV + uji unit** *(R1.3–R1.8, R2.7, R3.1, R3.2; BI2, BI3, BI7)*
  - Buat `web/lib/traffic-source.ts`, `web/lib/business-indicators.ts`, dan `web/lib/indicators-csv.ts`.
  - Buat `web/tests/business-indicators.test.ts` (pergantian bulan, dinonaktifkan/diaktifkan di tengah bulan, `unconfirmed`, tanpa event, `vacantDays`, filter GET + parameter salah, agregasi 30 hari, format CSV `status` & `harian`).
  - Jalankan `tsc`, `lint`, `test:all`, `test:e2e` (log tersimpan), lalu commit.

- [x] **Task 3 — Fitur 2: Penanda `?dari=`, `POST /api/visits`, `visitDays`, `VisitTracker`, & sumber klik WhatsApp** *(R2.1–R2.6, R4.4, R4.5; BI4, BI5)*
  - Perbarui `web/lib/room-promotion.ts`, `web/app/pengelola/(panel)/poster/page.tsx`, dan `web/app/pengelola/(panel)/poster/label/page.tsx` dengan penanda `?dari=poster`, `?dari=label`, `?dari=bagikan` (kanonis & metadata tetap tanpa parameter).
  - Buat `web/lib/schemas/visit.ts`, `web/lib/server/visits.ts`, `web/app/api/visits/route.ts`, `web/lib/visit-attribution.ts`, dan `web/components/catalog/visit-tracker.tsx`.
  - Perbarui `web/lib/schemas/whatsapp-click.ts`, `web/lib/server/whatsapp-clicks.ts`, `web/app/api/whatsapp-clicks/route.ts`, `web/components/catalog/catalog-rooms.tsx`, `web/components/catalog/room-detail-view.tsx`, dan `web/components/catalog/whatsapp-button.tsx`.
  - Perbarui uji `room-promotion` (`room-promotion.test.ts`, `room-promotion-view.test.ts`, `room-promotion.spec.ts`), `room-detail.spec.ts`, dan `whatsapp-clicks.test.ts`, serta buat `web/tests/emulator/visits.test.ts`.
  - Jalankan `tsc`, `lint`, `test:all`, `test:e2e` (log tersimpan), lalu commit.

- [x] **Task 4 — Fitur 1 & 3: Halaman `/pengelola/indikator`, navigasi panel, & route CSV `/pengelola/indikator/unduh`** *(R1.3–R1.8, R2.7, R3.1–R3.3, R4.1–R4.4, R5.1; BI6, BI8)*
  - Tambah opsi `allowMissingOriginOnGet` di `requireAdminRequest` (`web/lib/server/admin-action.ts`).
  - Tambah tautan `"Indikator"` di `PanelHeader` (`web/components/panel/panel-header.tsx`) dan `"Indikator usaha"` di `DashboardView` (`web/components/dashboard/dashboard-view.tsx`); perbarui `web/tests/dashboard-view.test.ts` dan `web/e2e/sign-out.spec.ts`.
  - Buat `web/components/indicators/indicators-view.tsx`, `web/app/pengelola/(panel)/indikator/page.tsx`, dan `web/app/pengelola/(panel)/indikator/unduh/route.ts`.
  - Buat `web/tests/indicators-view.test.ts`, `web/tests/emulator/indicators-download.test.ts`, dan perbarui `web/tests/emulator/admin-request.test.ts`.
  - Jalankan `tsc`, `lint`, `test:all`, `test:e2e` (log tersimpan), lalu commit.

- [x] **Task 5 — Uji E2E Playwright 360 px & 1280 px serta penjaga bundle & `kost-ml` mati** *(R1–R5)*
  - Buat `web/e2e/business-indicators.spec.ts` (akses tanpa sesi/cookie palsu/non-admin ditolak, `AUTH_DOWN`/`FIRESTORE_DOWN`, keadaan kosong tanpa `0%`, filter GET, unduh CSV, atribusi `?dari=poster` sampai klik WhatsApp, klik/kunjungan pengelola tidak dihitung, 360 px & 1280 px, target sentuh `>= 44 px`, nol request asing).
  - Tambahkan `/pengelola/indikator` ke `web/e2e/firebase-bundle.spec.ts` dan `web/e2e/ml-down.spec.ts`.
  - Jalankan `tsc`, `lint`, `test:all`, `test:e2e` (log tersimpan), commit, lalu push.

- [x] **Task 6 — Deploy ulang `kost-web`, kamus data, catatan uji, panduan pengelola, dan pembaruan status** *(R3.4, deploy Task A4)*
  - Deploy ulang `kost-web` dengan env yang sama (`web-env-stage-a.yaml`, tanpa `POST` ke situs live; verifikasi baca-saja `/health`, `/`, `/kamar/CONTOH-01`, penolakan `/pengelola/indikator` dan `/pengelola/indikator/unduh` tanpa sesi; rollback ke `kost-web-00007-rf2` bila gagal).
  - Tambahkan dokumentasi kedua format CSV ke `data/data-dictionary.md`.
  - Buat `docs/testing/business-indicators.md`, perbarui `docs/testing/gcp-deployment.md`, `docs/panduan-pengelola.md` (+ `web/tests/manager-guide.test.ts`), dan `docs/STATUS.md` (`<= 80` baris).
  - Jalankan `tsc`, `lint`, `npm test` (log tersimpan) + pemindaian kebocoran, commit, dan push.

- [x] **Task 7 — Revisi sumber `"tautan"` untuk saluran mulut ke mulut, CSV harian, kamus data, & uji lengkap** *(revisi 1 Des 2026; R2.1–R2.3, R2.6, R2.7, R3.2, R3.4; BI7, BI9)*
  - Perbarui `requirements.md`, `design.md`, `tasks.md`, `docs/keputusan.md`, dan `docs/api-contract.md` (bagian 2.4, 2.6, 6).
  - Tambah `"tautan"` (`"Tautan dibagikan pengunjung"`) ke daftar tertutup di `web/lib/traffic-source.ts`, `web/lib/business-indicators.ts`, `web/lib/indicators-csv.ts`, dan `web/lib/visit-attribution.ts`.
  - Perbarui QR Code dan tombol `"Salin tautan"` di katalog (`web/components/catalog/catalog-contact.tsx`) ke `<PUBLIC_BASE_URL>/?dari=tautan` dan di halaman kamar publik (`web/app/(public)/kamar/[code]/page.tsx`) ke `<PUBLIC_BASE_URL>/kamar/<kode>?dari=tautan` tanpa meneruskan `?dari=` lama; jaga URL kanonis, `og:url`, dan pesan tombol WhatsApp tetap tanpa `?dari=`.
  - Perbarui `data/data-dictionary.md` (5 baris sumber + `saringan_harian`), uji unit (`business-indicators.test.ts`, `indicators-view.test.ts`), uji emulator (`visits.test.ts`, `whatsapp-clicks.test.ts`, `indicators-download.test.ts`), dan uji E2E (`catalog.spec.ts`, `room-detail.spec.ts`, `main-flow.spec.ts`, `room-filter.spec.ts`, `business-indicators.spec.ts`).
  - Jalankan `tsc`, `lint`, `test:all`, `test:e2e` (log tersimpan), commit, lalu push.

- [ ] **Task 8 — Deploy ulang `kost-web` revisi `"tautan"`, catatan uji, panduan pengelola, dan pembaruan status** *(deploy Task A4; rollback ke `kost-web-00008-zhs`)*
  - Deploy ulang `kost-web` dengan prosedur Task A4 dan env yang sama (`web-env-stage-a.yaml`, 0 `POST` ke live; verifikasi baca-saja `/health`, `/`, `/?dari=poster`, `/kamar/CONTOH-01`, `/kamar/CONTOH-01?dari=poster`, penolakan `/pengelola/indikator` dan `/pengelola/indikator/unduh` tanpa sesi; rollback ke `kost-web-00008-zhs` bila gagal).
  - Catat hasil uji dan deploy di `docs/testing/business-indicators.md` dan `docs/testing/gcp-deployment.md`; perbarui `docs/panduan-pengelola.md` (+ `web/tests/manager-guide.test.ts`) dan `docs/STATUS.md` (`<= 80` baris).
  - Jalankan `tsc`, `lint`, `npm test` (log tersimpan) + pemindaian kebocoran, commit, dan push.
