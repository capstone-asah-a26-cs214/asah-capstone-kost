# Requirements — owner-action-brief

**Disetujui pemilik repo pada 13 Desember 2026.** Prioritas 2 Q1A, ide 3 dari masukan M1 dan I4.

[Rancangan teknis](design.md) · [Urutan tugas](tasks.md)

Sebagai pemilik, saya ingin membaca beberapa tindakan untuk bulan depan beserta alasan dan periodenya di lembar ringkasan, agar saya bisa membahasnya dengan pengelola.

Perubahan terbatas pada `/pengelola/ringkasan`. Seluruh bagian [owner-insights R1–R2](../owner-insights/requirements.md) dan [maintenance-log R7](../maintenance-log/requirements.md) tetap ada. Fitur ini tidak menetapkan tanggal resmi, mengirim laporan, membuat jadwal, atau membuka pencatatan keuangan.

## R1 — Kesiapan data dan periode

- **R1.1** WHEN pengelola membuka ringkasan, THE SYSTEM SHALL menampilkan **Bahan pertimbangan pemilik** untuk bulan terpilih dengan tanggal acuan WIB yang sama dengan keadaan kamar. Acuannya hari ini untuk bulan berjalan dan hari terakhir untuk bulan lampau.
- **R1.2** IF parameter `bulan` tidak sah atau di masa depan, THEN THE SYSTEM SHALL mengikuti bulan pengganti dan pemberitahuan yang sudah dipakai ringkasan. Tanpa pilihan bulan, gunakan bulan berjalan.
- **R1.3** IF tanggal mulai data resmi (`officialDataFrom`) kosong, tidak sah, atau sesudah tanggal acuan, THEN THE SYSTEM SHALL menampilkan keterangan kesiapan data tanpa tindakan atau kesimpulan usaha. Tanggal kosong tidak menetapkan suatu bulan sebagai masa uji coba.
- **R1.4** IF tanggal resmi jatuh di tengah bulan terpilih, THEN THE SYSTEM SHALL mendasarkan tindakan hanya pada rentang resmi sampai tanggal acuan, menyebut kedua batasnya dan mempertahankan penanda masa uji coba serta rekap bulanan lama. **[asumsi]** Keadaan kamar dinilai pada tanggal acuan, sedangkan jumlah kejadian dibatasi ke rentang resmi.

## R2 — Tindakan yang bisa ditelusuri

- **R2.1** WHEN ada dasar tindakan pada periode resmi, THE SYSTEM SHALL menampilkan maksimal tiga butir dalam urutan kondisi kamar dan perawatan, promosi, kemudian informasi katalog atau FAQ. Setiap butir memuat satu arahan ringkas dan bukti berupa jumlah beserta satuan. Periode yang berlaku bagi semua butir harus terbaca bersamanya. **[asumsi]** Maksimal satu butir per kelompok.
- **R2.2** IF ada laporan yang masuk dalam periode resmi dan belum tercatat selesai sampai tanggal acuan, THEN THE SYSTEM SHALL mengusulkan pemeriksaan tindak lanjut dengan jumlah laporan tersebut. IF tidak ada laporan seperti itu dan ada kamar belum terkonfirmasi, THEN THE SYSTEM SHALL mengusulkan pengecekan status dengan jumlah kamar terkait.
- **R2.3** IF ada kamar asli aktif terverifikasi yang tersedia pada tanggal acuan, THEN THE SYSTEM SHALL menyebut jumlahnya dan mengusulkan pemeriksaan kesiapan di Bagikan sebelum promosi. Untuk bulan lampau, saran mengingatkan pengelola untuk memeriksa ulang ketersediaan.
- **R2.4** IF dalam periode resmi ada pertanyaan yang tidak terjawab, terjawab sebagian, atau dialihkan ke pengelola, THEN THE SYSTEM SHALL mengusulkan peninjauan informasi atau FAQ dengan jumlah kejadian terkait. IF tidak ada kejadian tersebut tetapi ada kunjungan dan nol klik WhatsApp yang tercatat per sumber, THEN THE SYSTEM SHALL menyarankan pemeriksaan informasi dan ajakan menghubungi dengan menyebut kedua angka. **[asumsi]** Ini petunjuk untuk ditinjau, tanpa menyimpulkan penyebab.
- **R2.5** IF tidak ada dasar untuk salah satu kelompok, THEN THE SYSTEM SHALL melewati kelompok itu. IF seluruh kelompok kosong, THEN THE SYSTEM SHALL menjelaskan bahwa belum ada tindakan yang dapat disarankan dari catatan periode tersebut tanpa mengklaim semua masalah selesai.
- **R2.6** WHILE menyusun saran, THE SYSTEM SHALL mengecualikan kamar dan riwayat simulasi, menjaga batas informasi ringkasan, dan menghindari klaim jumlah penyewa, keberhasilan promosi, atau perubahan pendapatan. Tidak ada nominal, informasi pembayaran, data pribadi, teks percakapan, maupun keterangan bebas perawatan di dalam butir.

## R3 — Layar, cetak dan akses

- **R3.1** WHEN dilihat pada 360 dan 1280 px, THE SYSTEM SHALL menampilkan kalimat sederhana berbahasa Indonesia tanpa gulir mendatar halaman dan mempertahankan navigasi bulan serta tombol cetak.
- **R3.2** WHEN dicetak atau disimpan ke PDF, THE SYSTEM SHALL memuat seluruh ringkasan termasuk tindakan atau keterangan kesiapan data dalam satu halaman A4 tegak, hitam putih, tanpa navigasi, tombol, atau isi terpotong.
- **R3.3** IF sesi hilang, tidak sah atau tanpa klaim admin, THEN THE SYSTEM SHALL mengalihkan ke halaman masuk tanpa data. IF pemeriksaan sesi gagal, THEN THE SYSTEM SHALL menampilkan “Sesi belum bisa diperiksa” tanpa data.
- **R3.4** WHILE data dibaca, THE SYSTEM SHALL mempertahankan status memuat. IF Firestore gagal dibaca, THEN THE SYSTEM SHALL menampilkan pesan gagal dan Muat ulang untuk bulan terpilih tanpa angka atau saran.
- **R3.5** WHILE `kost-ml` atau Gemini tidak tersedia, THE SYSTEM SHALL menghasilkan keluaran yang sama untuk masukan yang sama dengan perhitungan lokal di server. Tidak ada pembacaan tambahan, penyimpanan hasil, atau pengiriman otomatis.
