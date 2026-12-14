# Pencarian dan panel pengelola

Disetujui pemilik repo pada 15 Desember 2026 bersama spesifikasi, implementasi, pengujian dan rilis kost-web. Pemilik memilih pencarian dengan kalimat, Bagikan, Ringkasan dan Indikator. [Rancangan](design.md) · [Tugas](tasks.md)

## R1 · Menemukan kamar

Sebagai calon penghuni, saya ingin langsung menulis kebutuhan kamar atau memilih saringan sendiri.

1. WHEN katalog berisi kamar, THE SYSTEM SHALL menampilkan kolom “Cari dengan kalimat” di kartu yang menyatu dengan bagian bawah banner, sebelum saringan biasa. Contoh bisa dipilih untuk mengisi kolom dan memindahkan fokus, tanpa mengirim apa pun.
2. WHEN pengunjung menekan Cari atau Enter dengan kalimat yang sah, THE SYSTEM SHALL mengirim satu permintaan ke parser. WHILE menunggu, THE SYSTEM SHALL menampilkan status dan mencegah pengiriman ganda.
3. WHEN pencarian dipahami, THE SYSTEM SHALL mengganti saringan, membawa pengunjung ke hasil, memperlihatkan jumlah dan kriteria, serta mempertahankan arti “di bawah”, “maksimal” dan “semua status”. IF hasil kosong, THEN THE SYSTEM SHALL menawarkan pelonggaran saringan dan Reset.
4. IF input kosong, terlalu panjang, atau mengandung kontak, THEN THE SYSTEM SHALL mencegah pengiriman dan menjelaskan batasnya. IF kalimat ambigu, respons rusak, waktu habis atau layanan mati, THEN THE SYSTEM SHALL menjaga daftar dan saringan sebelumnya, memberi pesan yang dapat dibaca pembaca layar dan menyediakan saringan biasa.
5. WHILE JavaScript belum siap atau mati, THE SYSTEM SHALL menyediakan formulir GET dengan kontrol bawaan, termasuk cara mempertahankan dan melepas batas harga. THE SYSTEM SHALL menjaga kalimat di luar URL, penyimpanan, log, analitik dan chat.

## R2 · Bagikan

Sebagai pengelola, saya ingin tahu kamar mana yang perlu diperiksa sebelum menyalin daftar.

1. WHEN data tersedia, THE SYSTEM SHALL memisahkan Periksa kondisi, Lengkapi informasi, dan Siap dibagikan dengan judul, ikon dan jumlah. Pertahankan alasan, urutan, hari kosong yang diketahui, serta tautan perawatan dan ubah kamar yang relevan.
2. WHEN pengelola menuju teks bagikan, THE SYSTEM SHALL menunjukkan bahwa teks memuat semua kamar tersedia, jumlah, peringatan simulasi bila relevan dan pilihan salin serta bagikan manual. THE SYSTEM SHALL menjaga isi teks bebas dari prioritas dan catatan internal.
3. IF daftar kosong, data simulasi saja, riwayat belum ada, pemeriksaan gagal atau salin gagal, THEN THE SYSTEM SHALL membedakan keadaannya dan menyediakan pilihan pemulihan yang tersedia tanpa menyimpulkan kamar siap.

## R3 · Ringkasan

Sebagai pemilik, saya ingin melihat tindakan yang didukung catatan bulan pilihan dan dapat mencetak ringkasan.

1. WHEN data resmi tersedia, THE SYSTEM SHALL menonjolkan periode WIB, hingga tiga tindakan bernomor sesuai prioritas dan konteks bulan berjalan atau lampau, disertai penjelasan bila periode hanya sebagian.
2. IF tanggal resmi belum diatur, masih masa uji coba atau tidak ada tindakan, THEN THE SYSTEM SHALL menyatakan keadaan yang benar dan mempertahankan rekap bulanan tanpa mengarang saran.
3. WHEN pengelola berganti bulan atau mencetak, THE SYSTEM SHALL mempertahankan navigasi, penanganan bulan salah dan hasil satu halaman A4 potret tanpa tombol maupun data keuangan.

## R4 · Indikator

Sebagai pengelola, saya ingin cepat menemukan perbandingan promosi dan membedakan periode sebelum membaca angka.

1. WHEN halaman Indikator terbuka, THE SYSTEM SHALL menyediakan tautan langsung ke perbandingan di halaman yang sama. WHEN dua periode resmi lengkap tersedia, THE SYSTEM SHALL membedakan rentang 28 hari sebelumnya dan terbaru, serta menyajikan keempat sumber dengan tabel, selisih dan saran sesuai aturan yang ada.
2. IF tanggal resmi kosong, hari resmi belum cukup, catatan kosong atau pemuatan gagal, THEN THE SYSTEM SHALL membedakan keempat keadaan, menampilkan langkah yang relevan dan menjaga bagian lain tetap bisa dibaca.
3. WHEN kunjungan nol, THE SYSTEM SHALL menampilkan tanda pisah untuk rasio dan mempertahankan keterangan keterbatasan. THE SYSTEM SHALL memisahkan perbandingan dari saringan keterisian dan rekap 30 hari.

## R5 · Akses dan tampilan

1. IF sesi atau hak pengelola tidak sah, THEN THE SYSTEM SHALL menahan seluruh isi privat sesuai AdminGate. WHEN katalog dibuka, THE SYSTEM SHALL hanya memakai data publik.
2. WHEN keempat alur dibuka pada lebar 360, 768, 1024 dan 1280 piksel, THE SYSTEM SHALL menjaga urutan fokus, kontras, sasaran sentuh minimal 44 piksel dan teks panjang tanpa luapan atau kontrol tertutup. WHILE data dimuat, THE SYSTEM SHALL memberi status yang dapat diakses.
3. WHEN web dibangun dari folder web saja, THE SYSTEM SHALL menjaga demo lokal di luar rilis, tanpa tautan demo atau galat akibat data demo yang tidak ada.

## R6 · Rilis

Sebagai pemilik repo, saya ingin bisa memeriksa perubahan desain dan memulihkan layanan bila rilis bermasalah.

1. WHEN desain siap, THE SYSTEM SHALL menyediakan frame yang dapat diedit untuk HP dan desktop di file Figma semula, menjaga frame v4 dan memakai data ilustratif.
2. WHEN rilis disetujui dan seluruh gerbang lulus, THE SYSTEM SHALL merilis hanya kost-web, menjaga konfigurasi dan hak akses, serta mencatat revisi, hasil uji dan target pemulihan. IF verifikasi revisi yang menerima trafik gagal, THEN THE SYSTEM SHALL mengembalikan trafik web ke revisi sebelumnya sesuai izin dan menghentikan rilis.
