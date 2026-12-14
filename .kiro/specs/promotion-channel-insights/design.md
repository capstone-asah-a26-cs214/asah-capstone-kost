# Design — promotion-channel-insights

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

**Disetujui pemilik repo pada 13 Desember 2026** bersama [requirements](requirements.md) dan [tasks](tasks.md).

## Kalender dan kesiapan data (R1)

Gunakan satu `now` per permintaan di `web/app/pengelola/(panel)/indikator/page.tsx`. Ambil `D` sebagai tanggal hari ini dalam WIB dengan `toWibDateString`. Semua batas inklusif dan dihitung dengan `addWibDaysTo`, termasuk saat berganti bulan, tahun atau melewati 29 Februari.

| Bagian | Hari pertama | Hari terakhir | Jumlah hari |
| --- | --- | --- | --- |
| Rekap yang sudah ada | D − 29 | D | 30 |
| Periode sebelumnya | D − 56 | D − 29 | 28 |
| Periode terbaru | D − 28 | D − 1 | 28 |

**[asumsi]** Dua periode bergerak maju setiap hari. Tanggal resmi paling lambat D − 56. Jika tanggal resmi valid tetapi lebih baru, tanggal paling awal perbandingan tersedia adalah tanggal resmi ditambah 56 hari. Ini mengukur waktu yang sudah berlalu. Banyaknya hari yang mencatat aktivitas dilaporkan terpisah.

Contoh uji kalender untuk D = 1 Maret 2027 memakai 4–31 Januari dan 1–28 Februari. Tanggal resmi 4 Januari memenuhi syarat tepat pada 1 Maret. Bila baru dimulai 5 Januari, perbandingan menunggu 2 Maret. Contoh ini tidak menetapkan tanggal untuk usaha.

## Pembacaan di server (R1, R3)

1. Setelah `AdminGate`, pertahankan pembacaan utama Indikator dan jalankan `getKostProfile()` dari `web/lib/server/kost-profile.ts` secara paralel dengan penanganan gangguan profil tersendiri. Hanya `officialDataFrom` yang diperlukan untuk perbandingan.
2. Gunakan hasil `listVisitDaysWindow(now)` dan `listWhatsappClickDaysWindow(now)` bagi rekap 30 hari seperti sekarang. Pertahankan `dayWindow`, `WINDOW_DAYS`, `getMostAskedRooms` dan rekap chatbot tanpa perubahan cakupan.
3. Jika dan hanya jika tanggal resmi memenuhi syarat, baca tambahan tanggal **D − 56 sampai D − 30**. Ada 27 tanggal per koleksi. Pisahkan fungsi pembaca daftar tanggal di `web/lib/server/visits.ts` dan `web/lib/server/whatsapp-clicks.ts` agar pembaca lama dan pembacaan tambahan sama-sama menggunakan `getAll` serta normalisasi yang ada. Jalankan kedua bacaan tambahan secara paralel. Tidak perlu memuat seluruh riwayat atau mengulang tanggal dari rekap 30 hari.
4. Gabungkan hasil per koleksi dengan kunci tanggal untuk perbandingan saja. Singkirkan hari ini. Pisahkan dua periode sebelum menghitung jumlah. Masukan tetap berasal dari server, tanpa parameter GET tambahan. Saringan keterisian tetap memakai `parseIndicatorFilter`.

Gunakan `firestoreRead` untuk akses Firestore di `web/lib/server/`. Tidak ada perubahan bentuk dokumen, indeks, security rules, endpoint, [kontrak API](../../../docs/api-contract.md), atau cara pencatatan. Pertahankan `no-store` dan `noindex` serta jalur unduh CSV yang ada. Tidak ada pembacaan atau penulisan ke proyek produksi dalam pengerjaan ini.

## Perhitungan per sumber (R2)

Usulan modul murni `web/lib/promotion-channel-insights.ts` memisahkan penentuan periode dan perhitungan angka dari komponen. Hasil membedakan tanggal belum dapat dipakai, waktu pengamatan belum cukup, gagal baca dan siap. Hasil siap memuat dua rentang WIB dan empat baris menurut urutan `TRAFFIC_SOURCES` di `web/lib/traffic-source.ts`.

| Nilai per sumber dan periode | Aturan |
| --- | --- |
| Kunjungan | Jumlah `visitDays.sources[source]`. Jangan tambahkan hitungan halaman, kamar atau saringan. |
| Klik WhatsApp | Jumlah `whatsappClickDays.bySource[source]`. Abaikan dokumen lama tanpa `bySource` dalam hitungan per sumber. Jangan mengalihkan `counts` ke Langsung. |
| Hari dengan catatan | **[asumsi]** Banyaknya tanggal berbeda dengan kunjungan atau klik positif untuk sumber tersebut. Keduanya pada hari yang sama dihitung satu hari. Batas 0–28. |
| Klik per kunjungan | Jumlah klik dibagi jumlah kunjungan pada periode yang sama. Bila penyebut nol, hasil `null`. Rasio tidak dibatasi sampai 100%. |
| Perubahan | Dua selisih bertanda, terbaru dikurangi sebelumnya, masing-masing dalam kunjungan dan klik. Nol berarti jumlah tercatat sama. |

Gunakan `summarizeTrafficWindow` untuk masing-masing rentang dan `formatPercentId` untuk rasio. Ikuti normalisasi yang sama untuk menghitung hari, hanya bilangan bulat positif yang aman dari daftar sumber tertutup. Hari tanpa dokumen tidak menambah jumlah atau hari dengan catatan. Aplikasi tidak dapat membedakan hari sepi dari kegagalan pencatatan di perangkat pengunjung. Jangan menganggap semua hari terukur atau menghubungkan klik tertentu dengan orang atau kunjungan tertentu.

## Saran yang boleh tampil (R2)

**[asumsi]** Gunakan aturan pertama yang sesuai per sumber. Tampilkan angka mentah dan selisih jumlah tercatat untuk dua periode yang memenuhi R1. Kesimpulan perbandingan memerlukan bukti penggunaan berupa kunjungan pada kedua periode. Tidak ada ambang statistik atau penilaian “terbaik”.

| Kondisi | Perlakuan |
| --- | --- |
| Tidak ada kunjungan pada salah satu periode | Tahan interpretasi dan jelaskan rasio yang tidak dapat dihitung. Jika periode terbaru tanpa kunjungan poster, tampilkan “Jika poster sudah dipasang, periksa letak poster dan coba pindai QR.” |
| Kedua periode mencatat kunjungan, periode terbaru tanpa klik | Ajak pengelola memeriksa foto, kelengkapan informasi dan kejelasan cara menghubungi pengelola. |
| Tautan dibagikan pengunjung mencatat kunjungan dan klik pada kedua periode | Sarankan mempertimbangkan penyebaran tautan melalui saluran serupa. |
| Kondisi lain | Sajikan perubahan jumlah tanpa menerka alasan atau menyarankan pemindahan anggaran. |

Jika seluruh sumber kosong, beri keterangan umum bahwa belum ada aktivitas tercatat dan pertahankan empat sumber dengan status kosong. Hindari mengulang saran yang sama. Jelaskan bahwa kunjungan membutuhkan JavaScript, klik dapat berulang, dan Teks bagikan tidak membedakan grup WhatsApp dari Telegram. Rasio tidak menyatakan keberhasilan sewa.

## Tampilan dan jalur gagal (R1–R3)

Sisipkan komponen `PromotionChannelInsights` di `web/components/indicators/indicators-view.tsx` setelah rekap sumber 30 hari. Tampilkan rentang “Sebelumnya” dan “Terbaru” dengan `formatClickPeriod`. Pada HP, pakai satu blok per sumber dengan label periode yang bisa dibaca bersama angka dan selisih. Nyatakan arah perubahan dengan kata “bertambah”, “berkurang” atau “tetap”. Gunakan gaya panel yang sudah ada dan tautan tanpa prefetch.

| Kejadian | Tampilan |
| --- | --- |
| Profil belum ada, tanggal kosong atau tidak sah | Jelaskan perlunya tanggal resmi dan tautkan ke `KOST_PROFILE_ROUTE`. Jangan tentukan tanggal otomatis. |
| Kurang dari 56 hari | Beri tanggal paling awal dua periode selesai. Lewati permintaan hari tambahan. |
| Profil atau salah satu bacaan tambahan terganggu | Tampilkan pesan gagal setempat dan Muat ulang dengan `retryHref` yang sama. Jangan hitung perbandingan dari hasil sebagian. |
| Sesi atau bacaan utama gagal | Ikuti `AdminGate` atau `LoadFailed` yang sudah ada. Gangguan server tidak ditampilkan sebagai nol aktivitas. |

## Pembuktian

- **Vitest** menguji tepat 55 dan 56 hari, pukul 17.00 UTC, akhir tahun, tahun kabisat, tanggal uji coba, pengecualian hari ini, sumber tidak dikenal, hari tumpang tindih, nol penyebut, rasio lebih dari 100%, arah selisih, dan seluruh cabang saran.
- **Emulator** menguji pembaca tanggal dengan dokumen di batas periode, tanggal kosong, klik tanpa `bySource`, profil tidak lengkap, serta pemisahan rekap 30 hari dari perbandingan. Uji kegagalan profil dan bacaan tambahan dengan pengganti pembaca di Vitest.
- **Playwright** memperluas `web/e2e/business-indicators.spec.ts` untuk kondisi belum siap dan siap pada 360 dan 1280 px, akses ditolak, tanpa ML, saringan sah dan tidak sah, serta regresi CSV dan rekap lama.

## Revisi R4

**[asumsi]** Gunakan pola demo Ringkasan. Halaman `/pengelola/indikator?demo=1` mempertahankan `AdminGate` dan `Suspense`. Setelah memvalidasi saringan untuk jalan kembali, pilih contoh sebelum panggilan pembaca. Halaman biasa hanya menawarkan tautan saat `unset` atau `waiting`. Tautan langsung tetap menampilkan contoh terpisah untuk latihan. Tidak ada perubahan kontrak API atau ekspor.

- **[asumsi]** Jalankan `python -m pipelines.channel_demo` di `ml/`. Simpan agregat kunjungan dan klik setiap hari beserta penanda simulasi untuk 56 hari sampai akhir November 2026. Seed 42. Skenario memperlihatkan nol kunjungan, kunjungan tanpa klik dan pengunjung yang membagikan tautan.
- `next.config.ts` memasukkan JSON hanya ke server pada build lokal. Periksa metadata, sumber tertutup, tanggal berurutan dan bilangan bulat tak negatif dengan Zod. Abaikan contoh yang tidak lolos secara utuh. Kegagalannya tidak mengganggu panel biasa.
- Pakai `compareChannels` untuk kedua periode contoh tanpa memasok tanggal mulai resmi. Gunakan kembali kartu, uraian, dan `DemoSheet`, hilangkan keterangan khusus usaha dan rapatkan cetakan A4. Pertahankan keterangan rekaman, pembagi nol dan makna perubahan.
- Uji reproduksi dan rentang dengan pytest. Vitest memeriksa skema, jumlah, selisih, hari ganda, masukan yang hilang atau rusak. Playwright `business-indicators.spec.ts` memeriksa sesi, gangguan layanan, pilihan eksplisit, isolasi, saringan, unduhan normal, label, tata letak dan PDF.
