# Requirements — maintenance-budget-forecast

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Rancangan](design.md) · [Tugas](tasks.md)

Sebagai pemilik, saya ingin mencoba cara membaca pengeluaran bulanan, kategori terbesar dan tanggal pemeriksaan dalam simulasi biaya luring (Q4A, ide 10).

## R1 — Pengeluaran simulasi

- **R1.1** WHEN pipeline dijalankan, THE SYSTEM SHALL membuat 20 aset sintetis termasuk empat dengan AC, 240 kejadian dan 36 bulan rekap yang seluruh jumlahnya berasal dari kejadian. Setiap baris berlabel simulasi.
- **R1.2** IF aset, kode kejadian, tanggal, label, biaya atau bulan tidak sah, ganda atau kosong, THEN THE SYSTEM SHALL menjelaskan kesalahan tanpa menerbitkan proyeksi untuk data rusak.
- **R1.3** WHEN kejadian sah tersedia, THE SYSTEM SHALL menampilkan total per kategori terurut, porsi dan persentase kumulatif bila penyebut sah. Setiap rekap bulanan memuat jumlah kejadian, biaya total dan biaya terjadwal.

## R2 — Jadwal dan estimasi

- **R2.1** WHEN aset memiliki riwayat servis, THE SYSTEM SHALL menghitung tanggal pemeriksaan berikutnya dan menampilkan perbandingan interval AC tiga dan enam bulan terpisah dari proyeksi uang.
- **R2.2** WHEN tersedia data memadai, THE SYSTEM SHALL membandingkan bulan terakhir, rata-rata bergerak dan regresi fitur lag dengan uji bergulir pada bulan target yang sama. Setiap prediksi hanya memakai data yang sudah diketahui saat itu.
- **R2.3** WHEN mengukur galat, THE SYSTEM SHALL menampilkan MAE, RMSE, WAPE serta estimasi satu bulan mendatang. IF total aktual nol, THEN THE SYSTEM SHALL menahan WAPE dengan alasan. IF riwayat belum cukup, THEN THE SYSTEM SHALL hanya menyajikan deskripsi dan alasan tanpa skor atau estimasi.
- **R2.4** WHILE menampilkan hasil, THE SYSTEM SHALL memberi label simulasi, batas ketepatan dan kebutuhan konfirmasi sebelum penggunaan nyata.

## R3 — Reproduksi

- **R3.1** WHEN parameter sama dipakai, THE SYSTEM SHALL menulis data, hasil dan laporan yang dapat diulang dari satu perintah dan seed tetap.
- **R3.2** WHILE tidak ada sesi web, Firestore, jaringan atau ML aktif, THE SYSTEM SHALL tetap berjalan luring tanpa menyentuh catatan usaha, memproses pembayaran atau mengirim pengingat. IF penulisan gagal, THEN THE SYSTEM SHALL keluar dengan galat.
