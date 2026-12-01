# Catatan Uji — business-indicators

Tanggal: 1 Desember 2026. Lingkungan: Windows 11, Node.js `v24.16.0`, Firebase Emulator Suite (`firebase-tools` `15.36.0`), Playwright Chromium. Seluruh log tersimpan di `F:\kost-scratch\`.

## Ringkasan Eksekusi per Task

| Task / Tahap | Commit | Log (`F:\kost-scratch\`) | Hasil | Catatan Crash `0xC0000409` / Insiden |
| --- | --- | --- | --- | --- |
| Spec, keputusan, kontrak API, tampilan | `f14274f` | `log-550-business-indicators-spec-unit.txt` | Unit 70/1193 lulus | 0 crash |
| Task 1 (`roomStatusEvents` transaksional & security rules) | `09167d1` | `log-551`–`log-553` (gagal awal `cross-service.test.ts` sebelum daftar koleksi diperbarui); `log-554`–`log-557` | `tsc` 0, `lint` 0, unit 70/1193, emulator 39/668, E2E 236/236 lulus | 0 crash |
| Task 2 (fungsi murni indikator, sumber trafik, CSV & unit) | `ef2c16a` | `log-558`–`log-560`, `log-561` (235/236: 1 gagal sesaat TCP reset `e2e/photo-upload-body.spec.ts:177`), `log-562` | `tsc` 0, `lint` 0, unit 71/1211, emulator 39/668, E2E 236/236 lulus | 0 crash; 1 kegagalan sesaat `photo-upload-body.spec.ts` di `log-561`, lulus bersih di `log-562` tanpa mengubah test |
| Task 3 (`?dari=`, `POST /api/visits`, `visitDays`, `VisitTracker`, `bySource`) | `0004b68` | `log-563`–`log-565` (gagal awal regex `catalog-static.test.ts` karena payload WA kini membawa `source`); `log-567`–`log-570` | `tsc` 0, `lint` 0, unit 71/1214, emulator 40/690, E2E 236/236 lulus | 0 crash |
| Task 4 (`/pengelola/indikator`, tautan panel/dashboard, `/pengelola/indikator/unduh`) | `a55dc08` | `log-571` (gagal `tsc` tipe array di test baru), `log-575`–`log-576` (gagal `lint` `react-hooks/error-boundaries`); `log-579`–`log-582` | `tsc` 0, `lint` 0, unit 72/1223, emulator 41/697, E2E 236/236 lulus | 0 crash |
| Task 5 (E2E 360 px & 1280 px, bundle guard, `kost-ml` mati) | `7978337` | `log-583`–`log-586` | `tsc` 0, `lint` 0, unit 72/1223, emulator 41/697, E2E **242/242** (6.2m) lulus | 0 crash |
| Deploy ulang `kost-web` (Cloud Run) | — | `F:\kost-scratch\gcp-deploy\business-indicators-*` | Revisi aktif **`kost-web-00008-zhs`** (100% trafik), Cloud Build `9e8a81a5-08e4-4d6f-8e96-e74ba8855229` (`Compiled successfully in 19.7s`), seluruh cek baca-saja `allPass: true` (0 `POST` ke live) | Rollback ke `kost-web-00007-rf2` tidak diperlukan |
| Task 6 (kamus data, panduan pengelola, dokumentasi, status) | *(commit ini)* | `log-587`–`log-589` | `tsc` 0, `lint` 0, unit 72/1223 lulus, pemindaian kebocoran bersih (`0` temuan) | 0 crash |

## Bukti per Kriteria Penerimaan

| Kriteria | Bukti Uji | Status |
| --- | --- | --- |
| **R1.1–R1.2** (`roomStatusEvents` transaksional, idempotensi, tanpa UID/email/PII) | `web/tests/emulator/room-status-events.test.ts`, `web/tests/rooms-repository-guard.test.ts`, `web/tests/firestore-call.test.ts`, `web/tests/cross-service.test.ts` | Lulus |
| **R1.3–R1.8** (keterisian bulanan WIB, hari `unconfirmed` terpisah, tanpa backfill, `Data tercatat sejak`, kamar kosong terlama, filter GET + parameter salah, keadaan kosong tanpa `0%`) | `web/tests/business-indicators.test.ts`, `web/tests/indicators-view.test.ts`, `web/e2e/business-indicators.spec.ts` | Lulus |
| **R2.1–R2.2** (penanda `?dari=poster\|label\|bagikan` di `room-promotion`; kanonis, metadata pratinjau, bagikan publik, dan pesan WA tetap tanpa parameter) | `web/tests/room-promotion.test.ts`, `web/tests/room-promotion-view.test.ts`, `web/e2e/room-promotion.spec.ts`, `web/e2e/room-detail.spec.ts`, `web/tests/room-metadata.test.ts` | Lulus |
| **R2.3–R2.4** (`VisitTracker`, `sessionStorage`, dedup per tab/halaman, ketahanan saat gagal / tanpa JS) | `web/e2e/business-indicators.spec.ts`, `web/e2e/room-detail.spec.ts` | Lulus (tanpa JS tidak tercatat sebagai batas diterima) |
| **R2.5–R2.6** (`POST /api/visits`, `visitDays`, `bySource` pada `POST /api/whatsapp-clicks`, pengecualian sesi pengelola, nol PII, "Paling banyak ditanyakan" tidak berubah) | `web/tests/emulator/visits.test.ts`, `web/tests/emulator/whatsapp-clicks.test.ts`, `web/tests/emulator/most-asked-rooms.test.ts`, `web/e2e/most-asked.spec.ts`, `web/e2e/business-indicators.spec.ts` | Lulus |
| **R2.7** (tabel 30 hari per sumber, pemakaian saringan, keterangan jujur bukan penyewa & batas JS) | `web/tests/business-indicators.test.ts`, `web/tests/indicators-view.test.ts`, `web/e2e/business-indicators.spec.ts` | Lulus |
| **R3.1–R3.4** (`GET /pengelola/indikator/unduh?jenis=status\|harian`, CSV UTF-8 tanpa PII, `422` `jenis` salah, kamus data) | `web/tests/business-indicators.test.ts`, `web/tests/emulator/indicators-download.test.ts`, `web/e2e/business-indicators.spec.ts`, `data/data-dictionary.md` | Lulus |
| **R4.1–R4.5** (akses tanpa sesi/non-admin ditolak, `Origin`/`Sec-Fetch-Site`, `AUTH_DOWN`, `FIRESTORE_DOWN`, security rules `roomStatusEvents` & `visitDays`, 0 Firebase SDK browser, `kost-ml` mati) | `web/tests/emulator/security-rules.test.ts`, `web/tests/emulator/admin-request.test.ts`, `web/tests/emulator/indicators-download.test.ts`, `web/e2e/business-indicators.spec.ts`, `web/e2e/firebase-bundle.spec.ts`, `web/e2e/ml-down.spec.ts`, serta `curl` baca-saja live (`kost-web-00008-zhs`) | Lulus |
| **R5.1–R5.2** (360 px & 1280 px tanpa gulir mendatar, target sentuh `>= 44 px`, 0 emoji, 0 token warna baru, 0 paket baru, 0 host asing) | `web/e2e/business-indicators.spec.ts`, `web/e2e/sign-out.spec.ts`, `web/tests/design-tokens.test.ts`, `web/tests/no-emoji.test.ts`, `web/tests/manager-guide.test.ts` | Lulus |
