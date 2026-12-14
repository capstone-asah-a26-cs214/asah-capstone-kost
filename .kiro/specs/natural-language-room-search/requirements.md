# Requirements — natural-language-room-search

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Rancangan](design.md) · [Tugas](tasks.md)

Ide 9. Sebagai pengunjung, saya ingin mengetik kebutuhan kamar dengan bahasa sehari-hari, memahami penafsirannya dan tetap bisa menggunakan saringan biasa.

## R1 · Arti permintaan

1. WHEN pengunjung mencari “kamar toilet dalam di bawah 1 juta”, THE SYSTEM SHALL menerapkan kamar mandi dalam dan harga bulanan kurang dari Rp1.000.000 serta menunjukkan penafsirannya.
2. WHEN batasnya “maksimal”, THE SYSTEM SHALL menyertakan harga yang sama dengan batas. WHEN syarat setara digunakan untuk hitung kamar di chatbot, THE SYSTEM SHALL membedakan kedua batas dengan cara yang sama.
3. IF syarat bertentangan, tidak didukung atau di luar cakupan, THEN THE SYSTEM SHALL meminta penjelasan tanpa mengubah saringan lama.

## R2 · Katalog dan privasi

1. WHEN masukan valid diterima tanpa sesi, THE SYSTEM SHALL memproses pencarian publik hanya dengan kriteria terstruktur dan menerapkan kriteria pada kamar aktif terverifikasi dari katalog. Harga kosong tidak cocok dengan syarat harga. Permintaan tersedia hanya cocok dengan status tersedia.
2. IF kamar tidak ditemukan, THEN THE SYSTEM SHALL menampilkan keadaan kosong dan pilihan mengubah atau menghapus syarat. IF layanan parser mati atau respons rusak, THEN THE SYSTEM SHALL menawarkan saringan GET biasa dan mempertahankan daftar. WHILE JavaScript belum siap, THE SYSTEM SHALL mempertahankan saringan biasa.
3. IF masukan kosong, berisi kontak, terlalu panjang, rusak atau dari asal tidak sah, THEN THE SYSTEM SHALL menolak sesuai kontrak. THE SYSTEM SHALL tidak menyimpan atau mencatat teks pencarian, mengirimnya ke Gemini, memasukkannya ke URL, atau memperluas pencatatan kunjungan dan profil pengguna.
4. WHEN saringan biasa diterapkan kembali, THE SYSTEM SHALL menyediakan cara mempertahankan atau menghapus batas harga dan mengembalikan daftar awal.

## R3 · Evaluasi

1. WHEN pipeline dijalankan, THE SYSTEM SHALL menghasilkan 150 kalimat berlabel, memisahkan grup parafrasa, menghitung kecocokan semua kriteria, precision dan recall per kriteria, akurasi batas serta metrik klasifikasi jenis hasil.
2. IF contoh kosong, kelas tidak lengkap atau grup bocor, THEN THE SYSTEM SHALL menolak evaluasi. Pengujian pengguna nyata tetap dibedakan dari simulasi.
