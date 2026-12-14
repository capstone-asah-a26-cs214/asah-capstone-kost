# Requirements — clustering-comparison

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Rancangan](design.md) · [Tugas](tasks.md)

Sebagai pemilik, saya ingin memahami cara mengelompokkan pola keterlambatan untuk meninjau tagihan secara manual dalam latihan, tanpa menilai orang. Spec 9 mengikuti keputusan Q2A dan Q3A, ide 11.

## R1 — Data dan batas waktu

- **R1.1** WHEN pipeline dijalankan, THE SYSTEM SHALL membuat kontrak sintetis dan tagihan enam bulan dengan seed tetap, penanda simulasi dan kode kontrak buatan. Cakup pembayaran tepat waktu, sesekali terlambat, berulang dan belum lunas. Tanpa demografi, profil, identitas atau transaksi nyata.
- **R1.2** IF masukan kosong, ganda, tanggal atau nominal tidak sah, bulan hilang, tautan kontrak putus atau label hilang, THEN THE SYSTEM SHALL menjelaskan kesalahan dan tidak menerbitkan skor untuk data itu.
- **R1.3** WHEN membentuk fitur RFM, THE SYSTEM SHALL memakai hanya informasi yang tersedia pada akhir bulan kelima, menjelaskan perlakuan tagihan terbuka dan kontrak yang selalu tepat waktu, serta memisahkan bulan terakhir untuk pengamatan lanjutan.

## R2 — Dua konfigurasi

- **R2.1** WHEN observasi layak, THE SYSTEM SHALL membandingkan K-Means dan Agglomerative Clustering dengan urutan kontrak, fitur dan praproses identik. Simpan parameter, populasi, jejak matriks, dan ukuran setiap kelompok.
- **R2.2** WHEN syarat terpenuhi, THE SYSTEM SHALL melaporkan Silhouette, Davies-Bouldin, Calinski-Harabasz dan stabilitas melalui pengambilan subsampel yang sama untuk dua konfigurasi.
- **R2.3** IF observasi, variasi, nilai hingga atau pembentukan kelompok tidak memadai, THEN THE SYSTEM SHALL menerangkan alasan tanpa skor pengganti dan tanpa memilih konfigurasi atas bukti yang tidak lengkap.
- **R2.4** WHEN kelompok terbentuk, THE SYSTEM SHALL menampilkan profil historis, perbandingan keterlambatan periode berikutnya dan interpretasi yang memisahkan deskripsi dari prediksi. Jelaskan pertimbangan memilih konfigurasi untuk ilustrasi saja.

## R3 — Keluaran dan isolasi

- **R3.1** WHEN perintah dijalankan ulang, THE SYSTEM SHALL menulis data, hasil, laporan dan visualisasi yang dapat direproduksi, berlabel simulasi dan mencantumkan batas pemakaian.
- **R3.2** WHILE tidak ada sesi aplikasi, jaringan atau layanan luar, THE SYSTEM SHALL berjalan luring, tanpa login, endpoint, Firestore, transaksi uang, daftar penghuni, pengiriman pengingat atau perubahan peringkat klik.
- **R3.3** IF penulisan hasil gagal, THEN THE SYSTEM SHALL keluar dengan galat. Jangan menerbitkan laporan sukses baru untuk proses yang gagal.
