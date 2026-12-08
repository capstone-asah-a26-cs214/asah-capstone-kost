# Catatan uji — maintenance-log

Spec `.kiro/specs/maintenance-log/` (disetujui pemilik repo 8 Desember 2026). Semua log ada di `F:\kost-scratch\` (di luar repo). Data uji hanya di emulator; nomor telepon dan email di test adalah buatan.

## 1. Berkas yang berubah

- Baru: `web/lib/private-contact.ts`, `web/lib/schemas/maintenance-log.ts`, `web/lib/maintenance-summary.ts`, `web/lib/server/maintenance-logs.ts`, `web/app/pengelola/(panel)/perawatan/page.tsx`, `web/components/panel/maintenance-manager.tsx`, `web/tests/maintenance-log.test.ts`, `web/tests/emulator/maintenance-logs.test.ts`, `web/e2e/maintenance-log.spec.ts`.
- Diubah: `web/lib/chat-answer-redact.ts` (pola dipindah ke `private-contact.ts`, perilaku sama), `web/app/pengelola/(panel)/actions.ts` (dua aksi `adminAction`), `web/lib/server/revalidate.ts`, `web/app/pengelola/(panel)/page.tsx` dan `web/components/dashboard/dashboard-view.tsx` (kartu dan tautan), `web/lib/owner-summary.ts`, `web/components/owner-summary/owner-summary-view.tsx`, `web/app/pengelola/(panel)/ringkasan/page.tsx` (bagian ringkasan), `web/components/panel/panel-header.tsx` (tautan).
- Uji lama yang disesuaikan: `web/tests/cross-service.test.ts` (konstanta `MAINTENANCE_LOGS_COLLECTION`), `web/tests/emulator/security-rules.test.ts` (`maintenanceLogs`), `web/tests/dashboard-view.test.ts` (urutan tautan), `web/tests/manager-guide.test.ts` (label baru), `web/e2e/sign-out.spec.ts` (kepala panel kini 11 kontrol).
- Dokumen: `docs/panduan-pengelola.md` (bagian 2 dan 17, bagian baru 19), `data/data-dictionary.md`, `docs/biaya-dan-kuota.md`, `README.md` bagian 2.

## 2. Perubahan rancangan saat implementasi

- Pemeriksaan kode kamar saat menambah catatan semula direncanakan di dalam transaksi. Tiga penjaga lama menolaknya: `rooms-repository-guard` (koleksi `rooms` hanya boleh disebut di `rooms.ts`), `structure` (Admin SDK hanya di `firebase.ts`), dan `firestore-call` (setiap operasi di `rooms.ts` lewat pembungkus tenggat). Kamar kini dibaca lewat `getAdminRoom` sebelum `create()`. Ini aman karena repositori kamar tidak bisa menghapus kamar (6.15). `design.md` bagian 4 diperbarui.
- Lint `react-hooks/immutability` menolak ref yang diubah lewat prop bernama `inFlight`; namanya diganti `inFlightRef`.

## 3. Gerbang `web` (8 Desember 2026)

| Langkah | Log | Hasil |
| --- | --- | --- |
| `tsc --noEmit` | `log-1504` | 0 error |
| `npm run lint` | `log-1505` | 0 masalah |
| `npm run test:all` (putaran 1) | `log-1506` | Unit 89 berkas lulus; worker crash `0xC0000409` saat `tests/photos.test.ts` (crash Node 24.16.0 yang sudah dipantau, bukan kegagalan uji) |
| `npm run test:all` (ulang) | `log-1507` | Unit **90 berkas / 1.528 test**, emulator **47 berkas / 830 test**, semua lulus |
| `npm run test:e2e` (putaran 1) | `log-1508` | 291 lulus, 1 gagal: `sign-out.spec.ts` "keeps every header control at least 44 px high" (hitungan kontrol 10, kini 11 karena tautan Perawatan) |
| `npm run test:e2e` (ulang setelah hitungan diperbarui) | `log-1509` | **292/292** lulus, termasuk 5 test `maintenance-log.spec.ts` dan PDF ringkasan satu halaman A4 |

Sebelumnya, saat menulis: unit terfokus `log-1493` (4 gagal: daftar koleksi, urutan tautan dashboard, pesan lokasi dari `z.union`), `log-1494` lulus 137/137; emulator terfokus `log-1495` lulus 245/245; `test:all` `log-1500` dan `log-1503` gagal karena penjaga di bagian 2.

`ml` tidak berubah, jadi `pytest` tidak dijalankan.

## 4. Percobaan negatif

`web/lib/schemas/maintenance-log.ts` disalin ke `F:\kost-scratch\neg-maintenance-log.ts.bak`, lalu pemeriksaan `containsPrivateContact` di skema keterangan dimatikan. `tests/maintenance-log.test.ts` gagal 1 test: "rejects phone numbers and emails with an explaining message" (`log-1510`). Berkas dikembalikan dari salinan; hash SHA-256 sama dengan sebelum diubah. Setelah dikembalikan, test lulus 28/28 (`log-1511`).

## 5. Yang dibuktikan uji

- Skema: lokasi kamar dirapikan (`a-01` menjadi `A-01`) atau `shared`; kategori asing, lokasi tidak sah, tanggal depan, tanggal tidak sah, 201 karakter, dan field tambahan (`tenantName`, `cost`) ditolak; nomor `08…`, `+62 …`, bertitik/strip, dan email ditolak dengan pesan; harga `Rp700.000` dan 8 digit lolos.
- `redactChatAnswer` tetap menyamarkan nomor dan email seperti sebelumnya.
- Emulator: dokumen hanya berisi 8 field yang dirancang; kode kamar yang tidak tercatat ditolak; kamar tidak aktif dan area bersama diterima; tanggal selesai sebelum tanggal lapor ditolak; keluar dari Selesai mengosongkan tanggal selesai; catatan tidak ditemukan ditolak; kueri bulan menggabung dua kueri tanpa duplikat; dokumen rusak dilewati; rules menolak semua akses klien; aksi baru ditolak tanpa sesi (penemuan otomatis `panel-actions.test.ts`).
- e2e: tanpa sesi 307 tanpa isi catatan, cookie palsu dan akun non-admin dialihkan, Auth mati "Sesi belum bisa diperiksa", Firestore mati pesan gagal dengan tautan muat ulang yang membawa saringan; tambah catatan, nomor telepon ditolak, ubah status ke Selesai, saringan status/lokasi/tidak sah, 360 px dan 1280 px tanpa geser samping, target sentuh 44 px; kartu dashboard; bagian ringkasan dengan rata-rata dan PDF tetap satu halaman.
- Sumber: tautan Perawatan tanpa prefetch; halaman publik, sitemap, klien `kost-ml`, dan route chat tidak menyebut fitur ini; repositori tidak menulis log.

## 6. Deploy dan uji live

| Langkah | Log | Hasil |
| --- | --- | --- |
| Pindai nilai privat (berkas berubah) | `log-1512`, `log-1530` | 0 nilai env; deret digit hanya nomor buatan di test |
| Commit dan push | — | `25ea77f` (fitur), `529e5bd` (audit Lighthouse), `main` sama dengan `origin/main` |
| Pemeriksaan pradeploy `kost-web` | `log-1531` | `ALL_PASS=True` (13 env, 0 variabel emulator, 0 `NEXT_PUBLIC_*`, 416 berkas unggahan, 0 terlarang, 0 CSV) |
| Deploy B7 `kost-web` (env yang sama, `--service-account` `kost-web`) | `log-1532` | Revisi **`kost-web-00030-x5v`**, 100% trafik; rollback `kost-web-00029-sdb` tidak dipakai. `kost-ml` tidak berubah. |
| Uji live baca-saja (tanpa POST) | `log-1533` | `/health` 200; `/pengelola/perawatan` tanpa cookie 307 ke `/pengelola/masuk`, isi halaman tidak memuat judul catatan perawatan |

Revisi ini juga memuat perbaikan audit Lighthouse (`docs/testing/lighthouse.md`).
