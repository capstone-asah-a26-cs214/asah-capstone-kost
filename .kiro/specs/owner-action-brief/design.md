# Design — owner-action-brief

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

**Disetujui pemilik repo pada 13 Desember 2026** bersama [requirements](requirements.md) dan [tasks](tasks.md).

## Sumber dan alur (R1, R3)

Pertahankan `AdminGate`, `Suspense`, `parseSummaryMonth`, pembacaan paralel dan `LoadFailed` di `web/app/pengelola/(panel)/ringkasan/page.tsx`. Halaman sudah membaca kamar, riwayat status, kunjungan, klik, metadata chatbot, profil kost serta laporan yang masuk atau selesai dalam bulan terpilih. Gunakan satu acuan WIB dari `SummaryMonth`.

Tambahkan fungsi murni `buildOwnerActionBrief` di `web/lib/owner-action-brief.ts`. Panggil dari `computeOwnerSummary` di `web/lib/owner-summary.ts` setelah jumlah kamar pada tanggal acuan tersedia. Teruskan hasil ringkas melalui `OwnerSummary` ke `OwnerSummaryView`. Jangan ubah arti angka atau sumber data bagian lama.

| Masukan yang sudah ada | Kegunaan |
| --- | --- |
| `month.start`, `month.referenceDay`, `month.isCurrent`, `officialDataFrom` | Rentang bukti dan pilihan kata untuk bulan lampau atau bulan berjalan. |
| `rooms.available`, `rooms.unconfirmed` | Keadaan pada tanggal acuan dari `roomStateOn`. Pertahankan penyaringan kamar asli dan `eventsByRoomSorted`. |
| `maintenanceLogs`, kode kamar asli dan kode area bersama | Jumlah laporan unik yang masuk dalam rentang dan belum tercatat selesai pada tanggal acuan. |
| `chatEvents` | Jumlah jawaban yang perlu ditinjau dari jenis dan penanda jawaban sebagian. |
| `visitDays`, `clickDays` | Jumlah kunjungan dan klik menurut sumber dalam rentang resmi bila diperlukan. |

Keluaran internal membedakan data belum resmi, masa uji coba, periode resmi tanpa tindakan, dan periode resmi dengan tindakan. Untuk periode resmi sertakan `start`, `end` dan daftar berurutan berisi jenis tindakan dan angka buktinya. Bentuk kalimat dari templat Indonesia yang tetap. Dokumen mentah, catatan perawatan dan teks jawaban tidak diteruskan ke tampilan.

## Batas tanggal (R1)

1. Gunakan `trialStatusForMonth` dan catatan `trialNote` yang ada untuk rekap sebulan. Periksa pula validitas tanggal dan bandingkan dengan `referenceDay` sebelum membentuk tindakan.
2. Tanpa tanggal resmi yang sah, pertahankan arahan Profil kost dan jelaskan bahwa saran menunggu data resmi. Bila seluruh rentang sampai tanggal acuan mendahului awal resmi, jelaskan bahwa masa uji coba belum dijadikan dasar saran. Jangan tampilkan daftar kosong atau ajakan yang berulang.
3. **[asumsi]** Untuk periode yang memenuhi syarat, ambil tanggal yang lebih akhir antara hari pertama bulan dan tanggal resmi. Akhiri pada `referenceDay`, termasuk kedua batas. Tampilkan rentang ini langsung bersama daftar. Jika sebagian bulan masih uji coba, jelaskan mengapa jumlah pada saran bisa lebih kecil daripada rekap sebulan.
4. Saring kejadian berdasarkan hari WIB masing-masing. Keadaan kamar menggunakan potret pada tanggal acuan. Riwayat sebelum awal resmi tetap diperlukan untuk merekonstruksi status saat itu. Jangan menghitung lama kosong selama uji coba atau memakai hitungan perubahan masuk dan keluar sebagai bukti tindakan.

## Pemilihan tindakan (R2)

**[asumsi]** Baca tabel dari atas ke bawah. Ambil aturan pertama yang terpenuhi pada tiap nomor. Lewati nomor tanpa bukti, tanpa mengisi daftar dengan saran umum.

| Urutan | Bukti yang diuji | Contoh kalimat dengan jumlah dari perhitungan |
| --- | --- | --- |
| 1 | Ada laporan masuk yang belum tercatat selesai pada tanggal acuan | “Periksa tindak lanjut {n} laporan yang belum tercatat selesai.” |
| 1 | Jika tidak, ada kamar belum terkonfirmasi | “Pastikan kembali status {n} kamar yang belum terkonfirmasi.” |
| 2 | Ada kamar tersedia pada tanggal acuan | “Cek kesiapan {n} kamar tersedia di Bagikan sebelum promosi.” Untuk bulan lampau gunakan “Cek ulang ketersediaan {n} kamar yang saat itu kosong sebelum promosi.” |
| 3 | Ada jawaban yang perlu ditinjau | “Tinjau informasi kamar dan FAQ. Ada {n} pertanyaan yang belum terjawab tuntas atau dialihkan.” |
| 3 | Jika tidak, ada kunjungan tanpa klik yang tercatat per sumber | “Periksa foto dan ajakan menghubungi. Empat sumber mencatat {n} kunjungan dan 0 klik WhatsApp.” |

**Perawatan.** Gunakan hasil `listMaintenanceLogsForMonth` satu kali. Hitung per ID dengan `reportedDay` dalam rentang dan lokasi kamar asli atau `shared`. Hitung laporan terbuka atau yang baru selesai setelah tanggal acuan. Lewati laporan selesai tanpa tanggal sah bila waktu penyelesaian tidak dapat ditentukan. Laporan bulan sebelumnya yang selesai bulan ini tidak mengurangi jumlah tersebut. Selisih total masuk dan selesai dapat mencampur laporan berbeda.

**Batas riwayat.** Saat catatan dibuka kembali, tanggal selesai lama dapat hilang sesuai [maintenance-log R3.4](../maintenance-log/requirements.md). Gunakan frasa “belum tercatat selesai” dan batasi klaim pada laporan yang masuk dalam rentang, berdasarkan catatan yang masih ada. Jangan menyebutnya seluruh pekerjaan tertunda atau menyatakan kondisi sekarang dari laporan lampau.

**Informasi.** Gunakan `summarizeUnansweredTopics` setelah penyaringan hari, lalu jumlahkan `total` tanpa mencetak nama topik. Hitung `no_data`, `handoff`, atau `answer` dengan `partial=true` sekali per kejadian. Gangguan teknis saja tidak memicu saran FAQ. Gunakan `summarizeTrafficWindow` pada rentang yang sama untuk aturan terakhir. Nol klik dari empat sumber tidak membuktikan bahwa tidak ada yang menghubungi pengelola.

## Penyajian dan kegagalan (R1–R3)

- Di `web/components/owner-summary/owner-summary-view.tsx`, letakkan bagian **Bahan pertimbangan pemilik** dekat judul dan pilihan bulan. Sertakan pengantar singkat tentang rencana bulan depan dan periode bukti yang berlaku untuk semua butir. Tampilkan daftar bernomor atau satu kalimat tentang kesiapan data.
- Pertahankan angka besar serta semua bagian lama. Gunakan lebar penuh saat cetak, daftar ringkas dan jarak khusus cetak. Navigasi dan tombol tetap tersembunyi. Hindari pemotongan teks, pembatas tinggi dan penyembunyian bagian untuk mengejar satu halaman.
- Gunakan kegagalan sesi dan data bawaan halaman. Kesalahan pembacaan tidak menghasilkan saran dari data sebagian. Akses tetap `no-store` dan `noindex`. Tidak ada endpoint, perubahan [kontrak API](../../../docs/api-contract.md), koleksi, penulisan data, atau panggilan ke `ml`.

## Pembuktian

- **Vitest** menguji tanggal kosong, tidak sah dan di masa depan, bulan uji coba, campuran, resmi, akhir bulan, pergantian hari WIB, aturan cadangan, maksimal tiga butir, simulasi, serta kesamaan hasil untuk masukan identik. Bedakan laporan masuk bulan ini dari laporan lama yang selesai bulan ini.
- **Emulator** menguji hasil gabungan pembaca dengan laporan duplikat hasil dua kueri, penyelesaian setelah tanggal acuan, area bersama, kamar simulasi dan metadata chatbot sebelum serta sesudah awal resmi.
- **Playwright** memperluas `web/e2e/owner-insights.spec.ts` dan memeriksa regresi `maintenance-log.spec.ts`. Uji sesi ditolak, bulan tidak sah, navigasi, data kosong, tanpa ML, 360 dan 1280 px. Periksa PDF A4 dengan tiga tindakan, tiga kamar terlama, empat sumber, semua jenis jawaban, semua kategori perawatan dan penanda bulan campuran. Periksa jumlah halaman, keterbacaan dan bagian akhir yang utuh.
- **Uji penggunaan bila tersedia** mencatat apakah pemilik dapat menyebut tindakan beserta alasannya setelah membaca ringkasan. Laporkan terpisah dari hasil teknis.

## Revisi demo R4

**[asumsi]** Tampilkan hanya contoh bagian tindakan di halaman Ringkasan yang sama dengan `?demo=1`. Bulan sah hanya dipakai untuk tautan kembali. Pemilihan contoh bersifat eksplisit, tidak disimpan dalam cookie atau profil. Tolak nilai lain dan parameter ganda. Sesi tetap diperiksa oleh `AdminGate` di dalam `Suspense`. Cabangkan sebelum memulai pembacaan Firestore, tanpa klien ML atau perubahan API (kontrak bagian 1.1).

- **[asumsi]** Jalankan `python -m pipelines.owner_action_demo` dari `ml`. Seed 42 menghasilkan satu potret agregat sebulan dengan jumlah laporan terbuka, kamar tersedia, dan pertanyaan untuk ditinjau. Hanya simpan JSON berlabel di `data/simulated/owner-action-demo.json`. Catat di kamus data.
- `next.config.ts` membaca contoh saat build lokal. `compiler.defineServer` menyertakan isinya untuk server saja. Build konteks `web/` tanpa folder data tetap dapat berjalan tanpa tautan demo. Uji Zod atas bentuk tertutup, penanda, tanggal dan hitungan mencegah pemakaian data keliru. Kegagalan hanya memengaruhi contoh.
- Pisahkan pemilihan butir dari pengumpulan bukti resmi di `owner-action-brief.ts`. Gunakan aturan dan teks yang sama untuk kedua jalur. Lembar demo memakai judul dan periode tersendiri tanpa status resmi buatan. Tombol cetak serta tautan kembali disembunyikan ketika mencetak. Pertahankan hitam putih dan label “Data simulasi”.
- Pytest memeriksa reproduksi. Vitest menguji parameter, batas data, tiga butir dan kegagalan. Playwright dalam `owner-insights.spec.ts` menguji sesi, mode biasa, kegagalan layanan, pemisahan data, layar dan hasil PDF. Pastikan dokumen profil tidak berubah.
