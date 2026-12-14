# Design — room-promotion-priority

**Disetujui pemilik repo pada 13 Desember 2026** bersama [requirements](requirements.md) dan [tasks](tasks.md).

## Alur Bagikan (R1, R3)

1. Pertahankan `Suspense` dan `AdminGate` di `web/app/pengelola/(panel)/bagikan/page.tsx`. Setelah sesi dan klaim admin sah, ambil satu waktu acuan dan panggil `listPublicRooms()` sekali. Hasil publik sudah membatasi kamar aktif dan terverifikasi.
2. Pertahankan `buildAvailableRoomsShareText`, `filterAvailablePromotionRooms` dan `isSimulatedPromotionRoom` di `web/lib/room-promotion.ts`. Bentuk teks biasa dari daftar publik yang sama dengan sekarang. Ambil salinan daftar tersedia tanpa kedua jenis simulasi untuk prioritas saja.
3. Jika ada kamar yang bisa dinilai, baca `listOpenMaintenanceLogs()` dan `listRoomStatusEvents()` secara paralel dari `web/lib/server/`. Tiap sumber dibaca sekali untuk seluruh kamar. Bedakan kegagalan tiap pembacaan dari hasil kosong. Tanpa kandidat, lewati dua bacaan ini.
4. Komponen server baru di `web/components/promotion/` menyusun bagian Prioritas promosi. Tempatkan sebelum kotak salin melalui slot `ReactNode` pada `ShareAvailableRooms`. Batasi status memuat tambahan pada bagian ini agar teks biasa bisa dipakai selama pemeriksaan. Komponen klien tetap mengoper hanya judul dan teks biasa ke Web Share API.

## Data untuk perhitungan (R1, R2)

Fungsi murni di `web/lib/room-promotion-priority.ts` menerima hari WIB, daftar kandidat serta ringkasan bacaan perawatan dan riwayat. Nama berikut merupakan usulan internal TypeScript.

| Masukan | Nilai yang dipakai | Batas |
| --- | --- | --- |
| Kamar publik | `code`, `photos`, `roomLengthM`, `roomWidthM`, `facilities`, `statusUpdatedAt` | Status dan kedua penanda simulasi disaring sebelum pengelompokan. |
| Perawatan | `location` dan `status` | Hitung laporan terbuka per kode. Abaikan `shared`, laporan selesai dan lokasi lain. Jangan teruskan keterangan bebas, ID atau dokumen ke klien. |
| Riwayat status | `roomCode`, `kind`, `from`, `to`, `at`, `isSimulated`, `id` untuk urutan stabil | Pakai `eventsByRoomSorted` untuk riwayat asli, abaikan waktu tidak sah dan kejadian setelah waktu acuan. |
| Hasil per kamar | `code`, `group`, `openCount`, `missing`, `vacantDays` | Hitung jumlah kamar dari panjang setiap daftar. Banyak laporan untuk satu kamar tidak menggandakan kamar. |

Ambil aturan foto, ukuran dan fasilitas dari `web/lib/room-completeness.ts` sebagai fungsi bersama dengan masukan minimal. Daftar fasilitas publik sudah menggabungkan fasilitas baku dan isian lain melalui `toPublicFacilities`. AC saja tidak mengisi daftar fasilitas. Pertahankan pemeriksaan tambahan `stale` di beranda sesuai [catalog-reach R1](../catalog-reach/requirements.md). Tidak perlu menambah `updatedAt` pada bentuk publik atau membaca `listAdminRooms()`.

Gunakan kembali `computeVacantSinceWib` di `web/lib/business-indicators.ts` dengan membatasi masukan kamar ke `statusUpdatedAt` dan mengekspor fungsi itu. Telusuri rangkaian status tersedia saat ini, termasuk konfirmasi ulang “Status masih benar”. Hentikan pada perubahan ke status lain atau batas pengaktifan kembali. Tanpa riwayat gunakan waktu status yang sah bila tersedia. Hitung selisih tanggal WIB dengan `diffWibDays`. Waktu awal hilang, tidak sah atau di masa depan menghasilkan `null`. Durasi menunjukkan lama status tercatat. “Urungkan” tetap mengikuti riwayat yang tersimpan.

## Aturan dan tampilan (R2)

**[asumsi]** Gunakan aturan pertama yang cocok. Jumlah tiap kelompok tetap terlihat bila nol. Tampilkan rincian hanya untuk kelompok berisi kamar.

| Syarat | Kelompok dan alasan | Langkah pengelola |
| --- | --- | --- |
| Ada laporan terbuka | Periksa kondisi, jumlah laporan dan kekurangan informasi bila ada | Buka `maintenanceFilterHref` dengan `status=belum-selesai` dan `lokasi` kode itu. Tawarkan Ubah kamar juga bila datanya kurang. |
| Ada kekurangan | Lengkapi informasi, semua alasan menurut urutan foto, ukuran, fasilitas | Buka `roomEditPath(code)`. |
| Lainnya | Siap dibagikan, informasi lengkap dan tidak ada laporan terbuka untuk kamar itu | Utamakan durasi terbesar, kode menaik jika sama. Letakkan durasi tak diketahui terakhir menurut kode. |

Pakai urutan kode seperti teks promosi untuk dua kelompok pertama. Gunakan `RoomCode`, judul kelompok yang mudah dipindai dan tautan panel tanpa prefetch. Pertahankan “Salin teks” sebagai satu-satunya tombol isi. Tampilkan catatan “Teks di bawah tetap memuat semua kamar tersedia. Periksa kembali sebelum mengirim.” Kesiapan operasional dapat diperiksa meski tanggal data resmi belum diisi.

## Jalur gagal dan kontrak (R3)

| Kejadian | Hasil |
| --- | --- |
| Sesi gagal atau data kamar gagal | Pertahankan penanganan `AdminGate` atau `LoadFailed` sesuai sumber kegagalan. |
| Perawatan gagal, termasuk saat kedua sumber tambahan gagal | Tampilkan pemberitahuan R3.1 dan Muat ulang. Tahan seluruh pengelompokan. Bila riwayat juga gagal, sebutkan kedua kegagalan. |
| Hanya riwayat gagal | Tampilkan pemberitahuan dan Muat ulang. Gunakan durasi tak diketahui pada seluruh kamar dan urutan kode dalam kelompok. |
| Bacaan tambahan berhasil tapi kosong | Tidak ada laporan terbuka. Gunakan aturan waktu status di atas bila riwayat kosong. |

Tangani gangguan layanan yang dikenal pada sumbernya. Kesalahan lain tetap mengikuti penanganan kesalahan panel. Jaga `no-store` dan `noindex`. Tidak ada endpoint, Server Action, kontrak HTTP, perubahan Firestore, dependensi atau pemanggilan `ml` baru. [Kontrak API](../../../docs/api-contract.md) tetap berlaku.

## Pembuktian

- **Vitest** menguji pemilihan kamar, ketiga kelompok, kondisi bertumpuk, alasan lengkap, waktu WIB, nilai nol dan tidak diketahui, urutan tetap, data simulasi serta masukan yang tidak berubah. Uji komponen mencakup kegagalan terpisah tiap sumber.
- **Emulator** memeriksa gabungan hasil pembaca kamar, riwayat dan laporan terbuka, termasuk perawatan bersama, perubahan status dan penyelesaian laporan.
- **Playwright** memperluas `web/e2e/room-promotion.spec.ts` pada 360 dan 1280 px. Periksa akses ditolak, tanpa ML, data kosong, tautan perbaikan, kode sepanjang 20 karakter, serta hasil salin dan bagikan persis seperti teks biasa tanpa data internal.
- **Uji penggunaan bila tersedia** meminta pengelola menunjukkan satu kamar yang harus diperiksa dan kamar siap yang didahulukan beserta alasannya. Catat hasil terpisah dari pengujian otomatis dan tandai belum diuji bila belum dilakukan.
