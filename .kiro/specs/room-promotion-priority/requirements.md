# Requirements — room-promotion-priority

**Disetujui pemilik repo pada 13 Desember 2026.** Prioritas 1 Q1A, ide 1 dari masukan M1, I1 dan I3.

[Rancangan teknis](design.md) · [Urutan tugas](tasks.md)

Sebagai pengelola, saya ingin tahu kamar mana yang perlu saya periksa, lengkapi, atau bagikan lebih dulu saat membuka **Bagikan** di HP. Saya tetap menentukan isi pesan yang saya kirim.

Spec ini menambah panduan internal di `/pengelola/bagikan`. Aturan teks promosi dalam [room-promotion R1](../room-promotion/requirements.md) dan penanda sumber dalam [business-indicators R2](../business-indicators/requirements.md) tetap berlaku. Tidak ada perubahan pada katalog, poster, status kamar, atau proses pengiriman pesan.

## R1 — Kamar yang dinilai

- **R1.1** WHEN pengelola membuka Bagikan, THE SYSTEM SHALL menampilkan **Prioritas promosi** dari daftar kamar publik yang sama dengan teks bagikan. Hanya kamar aktif, terverifikasi dan tersedia saat ini yang dapat masuk.
- **R1.2** IF kamar masih draf, nonaktif, terisi termasuk yang segera tersedia, belum terkonfirmasi, atau statusnya tidak dikenal, THEN THE SYSTEM SHALL mengecualikannya dari prioritas.
- **R1.3** IF data kamar atau statusnya berlabel simulasi, THEN THE SYSTEM SHALL mengecualikan kamar itu dari kelompok dan jumlah prioritas, serta mempertahankan penanda dan peringatan simulasi pada daftar bagikan biasa. Riwayat simulasi juga dikecualikan dari perhitungan lama kosong.
- **R1.4** IF tidak ada kamar tersedia, THEN THE SYSTEM SHALL mempertahankan pesan kosong dan tautan Kelola kamar tanpa kotak salin. IF hanya ada kamar simulasi yang tersedia, THEN THE SYSTEM SHALL menjelaskan bahwa belum ada kamar asli untuk dinilai.

## R2 — Urutan tindakan dan alasannya

- **R2.1** WHEN data perawatan tersedia, THE SYSTEM SHALL menampilkan jumlah kamar per kelompok dan setiap kamar yang dinilai tepat satu kali, dengan kode serta alasan tertulis. Urutan kelompok adalah **Periksa kondisi**, **Lengkapi informasi**, lalu **Siap dibagikan**.
- **R2.2** IF ada laporan berstatus Dilaporkan atau Dikerjakan untuk kode kamar itu, THEN THE SYSTEM SHALL menempatkannya di Periksa kondisi, menyebut jumlah laporan terbuka dan menyediakan tautan ke perawatan kamar tersebut. Laporan selesai dan area bersama tidak memengaruhi urutan kamar. **[asumsi]** Pengelola perlu memastikan dampak laporan sebelum promosi.
- **R2.3** IF foto, panjang atau lebar, atau daftar fasilitas kamar belum lengkap, THEN THE SYSTEM SHALL menyebut semua kekurangan dan menyediakan tautan Ubah kamar. Kamar masuk Lengkapi informasi kecuali bila R2.2 berlaku. Umur pembaruan saja tidak membuat informasi kurang lengkap.
- **R2.4** WHEN kedua pemeriksaan lolos, THE SYSTEM SHALL menempatkan kamar di Siap dibagikan, menampilkan lama kosong yang tercatat dalam hari kalender WIB dan mengurutkan dari paling lama kosong, lalu kode menaik. Dua kelompok lain diurutkan menurut kode menaik.
- **R2.5** IF awal kekosongan tidak diketahui, THEN THE SYSTEM SHALL menulis bahwa lama kosong belum diketahui dan menaruhnya setelah durasi yang diketahui di kelompok siap. Kamar yang baru kosong hari ini memiliki durasi nol hari.
- **R2.6** WHILE prioritas tampil, THE SYSTEM SHALL menjelaskan bahwa teks bagikan masih mencakup semua kamar tersedia sesuai aturan lama. Urutan ini tidak menyatakan tingkat minat, kelayakan huni, atau jumlah pergantian penghuni.

## R3 — Keandalan dan batas informasi

- **R3.1** IF perawatan gagal dibaca, THEN THE SYSTEM SHALL menampilkan “Kondisi perawatan belum dapat diperiksa”, menyediakan cara memuat ulang dan tetap menyajikan teks biasa tanpa menandai kamar siap.
- **R3.2** IF riwayat status gagal dibaca, THEN THE SYSTEM SHALL menjelaskan keterbatasan itu, tetap mengelompokkan sesuai data perawatan dan kelengkapan jika tersedia, dan memakai urutan kode tanpa mengarang durasi.
- **R3.3** WHEN pengelola menyalin atau membagikan teks, THE SYSTEM SHALL mempertahankan urutan kode, harga, penanda simulasi, tautan publik bertanda `dari=bagikan` dan perilaku salin manual yang ada. Alasan prioritas, data perawatan, serta tautan panel tidak boleh masuk ke pesan. Pengiriman tetap manual.
- **R3.4** IF sesi hilang, tidak sah atau tanpa klaim admin, THEN THE SYSTEM SHALL mengalihkan ke halaman masuk tanpa data. IF pemeriksaan sesi gagal, THEN THE SYSTEM SHALL menampilkan “Sesi belum bisa diperiksa” tanpa data.
- **R3.5** WHILE halaman memuat, THE SYSTEM SHALL menampilkan status memuat. IF data kamar gagal dibaca, THEN THE SYSTEM SHALL menampilkan pesan gagal dan tautan Muat ulang tanpa daftar atau pesan kosong palsu.
- **R3.6** WHILE `kost-ml` atau Gemini tidak tersedia, THE SYSTEM SHALL tetap menjalankan seluruh alur tanpa memanggil keduanya. Hasil dihitung ulang di server per permintaan tanpa menulis ke Firestore.
- **R3.7** WHEN ditampilkan pada 360 dan 1280 px, THE SYSTEM SHALL menjaga kode dan alasan terbaca tanpa gulir mendatar halaman, dengan fokus terlihat dan sasaran sentuh mandiri minimal 44 px sesuai [panduan tampilan](../../../docs/tampilan.md).
