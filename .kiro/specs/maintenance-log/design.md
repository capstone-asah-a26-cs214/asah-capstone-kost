# Design — maintenance-log

> **Status:** disetujui pemilik repo sekaligus dengan requirements dan tasks, 8 Desember 2026. Kontrak `docs/api-contract.md` tidak berubah: fitur ini tidak menambah endpoint HTTP (hanya Server Action panel) dan tidak menyentuh `kost-ml`.

## 1. Komponen yang disentuh

| Bagian | Berkas | Isi |
| --- | --- | --- |
| Pola data pribadi | `web/lib/private-contact.ts` (baru, murni) | `EMAIL_PATTERN`, `LONG_DIGITS_PATTERN` (dipindah dari `chat-answer-redact.ts`), `containsPrivateContact(text)`. `redactChatAnswer` mengimpor pola dari sini; perilakunya tidak berubah. |
| Skema | `web/lib/schemas/maintenance-log.ts` (baru, murni) | Route, teks, daftar tertutup lokasi/kategori/status beserta label, `createMaintenanceLogSchema`, `updateMaintenanceStatusSchema`, `parseMaintenanceFilter`, `maintenanceFilterHref`. |
| Logika murni | `web/lib/maintenance-summary.ts` (baru) | `summarizeOpenMaintenance(logs, today)`, `summarizeMaintenanceMonth(logs, month)`, `formatAverageDays`. |
| Repositori | `web/lib/server/maintenance-logs.ts` (baru) | `MAINTENANCE_LOGS_COLLECTION`, `createMaintenanceLog`, `updateMaintenanceStatus`, `listMaintenanceLogs`, `listOpenMaintenanceLogs`, `listMaintenanceLogsForMonth`. |
| Revalidasi | `web/lib/server/revalidate.ts` | `revalidateAfterMaintenanceChange()`: layout `/pengelola` saja. |
| Aksi | `web/app/pengelola/(panel)/actions.ts` | `createMaintenanceLogAction`, `updateMaintenanceStatusAction`, keduanya `adminAction(...)`. |
| Halaman | `web/app/pengelola/(panel)/perawatan/page.tsx` | `<Suspense><AdminGate>`, tanpa `use cache`. |
| Tampilan | `web/components/panel/maintenance-manager.tsx` (baru, klien) | Formulir tambah, saringan (GET), daftar, ubah status. |
| Dashboard | `web/app/pengelola/(panel)/page.tsx`, `web/components/dashboard/dashboard-view.tsx` | Kartu "Perawatan belum selesai" dengan pembacaan terpisah yang boleh gagal sendiri; tautan "Perawatan". |
| Ringkasan | `web/lib/owner-summary.ts`, `web/components/owner-summary/owner-summary-view.tsx`, `web/app/pengelola/(panel)/ringkasan/page.tsx` | Input opsional `maintenanceLogs`, keluaran `maintenance`, bagian "Perawatan kamar". |
| Kepala panel | `web/components/panel/panel-header.tsx` | Tautan "Perawatan" (`prefetch={false}`). |

## 2. Model data

`maintenanceLogs/{auto}` (baru, rules tolak-semua):

| Field | Tipe | Arti |
| --- | --- | --- |
| `location` | string | Kode kamar (huruf besar, pola kode kamar) atau `"shared"` untuk area bersama. Kode kamar selalu huruf besar, jadi tidak bisa bertabrakan dengan `"shared"`. |
| `category` | string | `electricity`, `water`, `bathroom`, `furniture`, `door_lock`, `internet`, `other`. |
| `note` | string | 1–200 karakter, tanpa pola telepon atau email. |
| `status` | string | `reported`, `in_progress`, `done`. |
| `reportedDay` | string | Tanggal lapor WIB `YYYY-MM-DD`. |
| `doneDay` | string atau `null` | Tanggal selesai WIB; hanya terisi bila `status == "done"`. |
| `createdAt`, `updatedAt` | Timestamp | Waktu server. |

Nilai di Firestore berbahasa Inggris; label Indonesia hanya di antarmuka. Tidak ada field nama, kontak, atau biaya. Dokumen tidak pernah dihapus oleh aplikasi.

Label kategori: Listrik, Air, Kamar mandi, Perabot, Pintu/kunci, Internet, Lainnya. Label status: Dilaporkan, Dikerjakan, Selesai. Label lokasi: "Kamar {kode}" atau "Area bersama".

## 3. Pembacaan (tanpa composite index)

- `listMaintenanceLogs(limit = 500)`: `orderBy("reportedDay", "desc").limit(500)`, lalu urut ulang di memori (tanggal lapor menurun, lalu `createdAt` menurun, lalu id). Saringan status dan lokasi dilakukan di memori.
- `listOpenMaintenanceLogs()`: `where("status", "in", ["reported", "in_progress"])` (indeks satu field otomatis), untuk kartu dashboard.
- `listMaintenanceLogsForMonth(start, end)`: dua kueri range satu field (`reportedDay` dan `doneDay` di antara `start` dan `end`), digabung per id.
- Dokumen yang bentuknya tidak dikenal (field hilang atau nilai di luar daftar) dilewati, tidak membuat halaman gagal.

## 4. Penulisan

- `createMaintenanceLog(input)`: skema Zod; untuk lokasi kode kamar, kamar dibaca lewat repositori kamar (`getAdminRoom`) dan ditolak `VALIDATION_ERROR` (field `location`) bila tidak ada; lalu `create()` dokumen baru dengan `status: "reported"`, `doneDay: null`. Pembacaan ini tidak perlu satu transaksi dengan penulisan karena repositori kamar tidak bisa menghapus kamar (`project-foundation` 6.15), dan hanya `rooms.ts` yang boleh menyentuh koleksi `rooms`.
- `updateMaintenanceStatus(input)`: skema Zod; transaksi membaca dokumen (`NOT_FOUND` bila tidak ada), memeriksa `doneDay >= reportedDay` untuk `done` (`VALIDATION_ERROR` field `doneDay`), lalu `update` `status`, `doneDay` (`null` untuk status selain `done`), `updatedAt`.
- Tanggal "hari ini" untuk validasi di skema dihitung dari jam proses dalam WIB (+07:00), sama dengan `officialDataFrom`.
- Revalidasi: layout `/pengelola` (dashboard, ringkasan, halaman ini). Katalog publik tidak disentuh.

## 5. Saringan halaman

`parseMaintenanceFilter(raw)`:

- `status`: `semua` (bawaan), `belum-selesai` (`reported` + `in_progress`), `dilaporkan`, `dikerjakan`, `selesai`.
- `lokasi`: `semua` (bawaan), `area-bersama`, atau kode kamar (dirapikan dengan `roomCodeSchema`).
- Nilai lain → `semua` untuk saringan itu dan `invalid: true` (keterangan di layar). Kode kamar yang sah tetapi tidak punya catatan memberi daftar kosong, bukan keterangan tidak sah.

## 6. Kartu dashboard dan ringkasan

- `summarizeOpenMaintenance(logs, today)`: jumlah catatan `reported`/`in_progress`; tiga terlama urut `reportedDay` menaik lalu id; lama hari = selisih hari WIB `today − reportedDay` (paling kecil 0).
- Halaman dashboard membaca `listAdminRooms()` dan `listOpenMaintenanceLogs()` terpisah. Gagalnya pembacaan perawatan (`SERVICE_UNAVAILABLE`) menjadi kartu gagal; gagalnya pembacaan kamar tetap `LoadFailed` seperti sebelumnya.
- `summarizeMaintenanceMonth(logs, month)`: `received` = catatan dengan `reportedDay` di bulan itu; `done` = catatan `status == "done"` dengan `doneDay` di bulan itu; baris per kategori (urutan daftar kategori) dengan jumlah masuk, selesai, dan rata-rata hari selesai (`null` bila tidak ada yang selesai). Rata-rata ditulis satu desimal dengan koma (`1,5 hari`).
- Bagian ringkasan memakai daftar kalimat ("Listrik: 2 masuk, 1 selesai, rata-rata 3,0 hari sampai selesai"), dua angka besar (masuk, selesai), dan satu sel kisi cetak. Uji e2e memastikan PDF tetap satu halaman.

## 7. Penanganan error dan jalur cadangan

| Keadaan | Perilaku |
| --- | --- |
| Tanpa sesi / claim | `AdminGate` mengalihkan ke `/pengelola/masuk`; aksi mengembalikan `UNAUTHENTICATED`/`FORBIDDEN`. |
| Firebase Auth mati | "Sesi belum bisa diperiksa". |
| Firestore mati saat baca halaman | `LoadFailed` dengan tautan muat ulang. |
| Firestore mati saat baca kartu dashboard | Pesan gagal di kartu saja. |
| Firestore mati saat simpan | Pesan gagal; isian formulir tetap. |
| Keterangan berisi nomor/email | `VALIDATION_ERROR` dengan pesan per isian; tidak ada yang disimpan. |
| Saringan tidak dikenal | `semua` + keterangan. |
| `kost-ml` mati | Tidak berpengaruh; fitur ini tidak memanggil `kost-ml`. |

## 8. Strategi uji

- Unit: `private-contact` (nomor `08…`, `+62 …`, bertitik/strip, email, harga `Rp700.000` lolos), `redactChatAnswer` tetap lulus, skema (sah/tidak sah, 200/201 karakter, tanggal depan, kategori asing, lokasi asing), `parseMaintenanceFilter`, kedua ringkasan (rata-rata, kosong), `OwnerSummaryView` bagian baru, `DashboardView` kartu (isi, kosong, gagal), penjaga sumber (tanpa `Rp`, tidak diimpor halaman publik, tidak ada di klien `ml`), `cross-service` (konstanta koleksi), `manager-guide` (label dikutip panduan).
- Emulator: `maintenance-logs` (buat, kode kamar tidak tercatat, ubah status dalam transaksi, `doneDay` sebelum `reportedDay`, tidak ditemukan, keluar dari selesai mengosongkan `doneDay`, kueri bulan dan terbuka), `security-rules` (`maintenanceLogs`), `panel-actions` (aksi baru tanpa sesi dan tanpa input, otomatis).
- e2e `maintenance-log.spec.ts`: 360 px dan 1280 px (muat lebar, target sentuh), tambah catatan, nomor telepon ditolak dengan pesan, ubah status sampai selesai, saringan status dan lokasi, saringan tidak sah, kosong, kartu dashboard, bagian ringkasan dan PDF satu halaman, tanpa sesi 307, Firestore mati.
- Percobaan negatif: pemeriksaan `containsPrivateContact` di skema dimatikan sementara (salinan di scratch) harus membuat uji skema gagal; dikembalikan dan dicek sama persis.

## 9. Deploy

Hanya `kost-web` (B7, env sama) setelah pemeriksaan pradeploy lulus. Rollback disetujui ke `kost-web-00029-sdb`. Tidak ada perubahan `kost-ml`, kontrak, index, atau rules. Uji live baca-saja: `/pengelola/perawatan` tanpa sesi 307.

## 10. Asumsi

- **Asumsi:** catatan perawatan dibuat pengelola untuk kejadian nyata; tidak ada label simulasi. Data uji hanya di emulator.
- **Asumsi:** 500 catatan terbaru cukup untuk halaman daftar; kartu dashboard dan ringkasan tidak memakai batas itu.
- **[turunan]** Kembali dari "Selesai" mengosongkan tanggal selesai supaya rata-rata tidak memakai tanggal lama.
