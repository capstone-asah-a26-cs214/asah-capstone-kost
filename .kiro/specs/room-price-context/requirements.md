# Requirements — room-price-context

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Rancangan](design.md) · [Tugas](tasks.md)

Q7A · Ide 6. Sebagai pengelola, saya ingin melihat apakah perbedaan luas membantu menjelaskan posisi harga kamar sebelum meninjau fasilitas atau harga resmi. Model v4 tetap aktif.

## R1 · Pembanding internal

1. WHEN pengelola membuka kartu perkiraan kamar tersimpan dengan harga, luas, segmen dan wilayah yang valid, THE SYSTEM SHALL menampilkan harga bulanan, luas dan harga per m² kamar di samping median dan rentang P25–P75 iklan segmen AC dan kamar mandi yang sama.
2. THE SYSTEM SHALL menampilkan tanggal potret pasar, jumlah iklan dan jumlah yang berukuran, menjelaskan perbedaan rentang iklan dengan kisaran galat model dan mengingatkan pengelola tentang fasilitas yang diabaikan.
3. WHEN pengelola mencoba simulasi fasilitas, THE SYSTEM SHALL mempertahankan pembanding kondisi tersimpan, harga resmi dan dokumen asal.

## R2 · Batas bukti

1. IF harga atau dimensi kosong atau tidak valid, kamar simulasi, lokasi tidak cocok atau segmen tak dikenal, THEN THE SYSTEM SHALL menjelaskan batasan tanpa mengarang pembanding.
2. IF agregat kosong, rusak, kurang dari 10 iklan atau kurang dari 10 iklan berukuran, THEN THE SYSTEM SHALL menahan perbandingan untuk segmen itu.
3. IF profil atau layanan prediksi tidak tersedia, THEN THE SYSTEM SHALL menahan perbandingan yang wilayahnya belum bisa dipastikan dan tetap memungkinkan penyuntingan kamar saat data kamar terbaca.

## R3 · Akses dan asal data

1. WHEN ekspor dijalankan, THE SYSTEM SHALL mencocokkan kedua agregat spec 7 dan hanya menyertakan statistik pasar yang diizinkan, tanpa membaca iklan mentah, lokasi persis atau catatan kamar individual.
2. IF sesi pengelola tidak sah, THEN THE SYSTEM SHALL menolak akses sesuai gerbang panel dan tidak mengirim pembanding. THE SYSTEM SHALL mengecualikan pembanding dari katalog publik.
