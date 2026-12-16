# Kebutuhan gerak dan interaksi

Revisi 2, 16 Desember 2026. Pemilik memilih gerak ceria dan gesit untuk publik dan panel serta meminta indikator chat terus bergerak selama menunggu.

[Keputusan M-A–M-F](../../../docs/keputusan.md#gerak-dan-interaksi-15-desember-2026) · [Rancangan](design.md) · [Tugas](tasks.md)

## R1 · Kontrol yang dapat dikenali

Sebagai pengguna HP, tetikus atau keyboard, saya ingin tahu kontrol mana yang saya tekan dan pilihan mana yang berlaku.

1. WHEN pengguna menekan tombol, tautan, kartu interaktif, pilihan atau ringkasan, THE SYSTEM SHALL memberi tanggapan langsung dan melepaskannya saat tekanan berakhir. WHILE penunjuk mendukung hover, THE SYSTEM SHALL menandai sasaran sorot dengan gaya v4/v5.
2. WHEN pengguna berpindah halaman atau mengikuti jangkar, THE SYSTEM SHALL memperjelas tujuan lewat penanda aktif, status memuat atau kemunculan bagian tujuan. WHILE kontrol nonaktif, THE SYSTEM SHALL mempertahankan keadaan nonaktif dan mencegah kirim ganda sesuai perilaku yang ada.
3. WHEN pengguna membuka dan menutup rincian, THE SYSTEM SHALL mempertahankan semantik, keadaan terbuka, kontrol keyboard, kelompok pertanyaan eksklusif dan aturan lebar bawaan.

## R2 · Katalog, kamar dan biaya

Sebagai calon penghuni, saya ingin membedakan proses pencarian, hasil dan informasi yang baru dibuka.

1. WHEN pengguna mencoba contoh, mencari atau menerapkan saringan, THE SYSTEM SHALL mempertahankan fokus yang sesuai, status proses, kriteria, jumlah dan tautan pemulihan tanpa mengirim kalimat ke URL.
2. IF masukan salah, layanan gagal, jawaban ambigu atau hasil kosong, THEN THE SYSTEM SHALL memperlihatkan penjelasan dan langkah lanjutan yang tersedia. Saringan GET, isi publik dan tautan langsung tetap dapat digunakan sesuai ketersediaan data.
3. WHEN pengguna memilih kartu, foto, petak status, topik biaya atau tautan salin, THE SYSTEM SHALL memberi umpan balik pada kontrol atau tujuan tanpa menggerakkan pembuka, foto pertama atau judul utama. WHILE pengguna menggeser galeri, THE SYSTEM SHALL menjaga kendali manual dan penanda foto aktif.
4. WHEN bagian terpilih di bawah layar pertama terlihat, THE SYSTEM SHALL memberi isyarat masuk paling banyak sekali per elemen, tanpa menggeser isi sekitar dan tanpa menyembunyikan konten sebelum JavaScript siap.

## R3 · Percakapan

Sebagai pengunjung, saya ingin tahu kapan chat terbuka, pesan dikirim dan jawaban tersedia.

1. WHEN panel dibuka atau ditutup, THE SYSTEM SHALL mempertahankan fokus isian, batas Tab, Escape, kunci gulir dan pengembalian fokus ke pemicu.
2. WHEN pesan baru muncul atau permintaan berjalan, THE SYSTEM SHALL memberi isyarat pada giliran terbaru dan mempertahankan teks tunggu serta pengumuman jawaban. IF masukan kosong, batas tercapai atau layanan gagal, THEN THE SYSTEM SHALL menjaga pesan koreksi, jawaban cadangan dan jalan ke pengelola sesuai keadaan semula.
3. WHILE chat terbuka dan pengiriman berlangsung dengan gerak normal, THE SYSTEM SHALL menggerakkan tiga titik bergantian sampai balasan, batas atau kesalahan diterima. Titik dekoratif tidak diumumkan ulang dan hilang saat status tunggu berakhir.

## R4 · Panel pengelola

Sebagai pengelola, saya ingin membedakan pilihan saya, data yang sedang disimpan dan hasil akhirnya.

1. WHEN pengelola memilih menu, chip atau segmen, THE SYSTEM SHALL mempertahankan halaman dan pilihan aktif, fokus tombol panah dan penanda sibuk. WHEN pengelola menyimpan atau mengurungkan, THE SYSTEM SHALL menegaskan hasil di bilah, pemberitahuan atau pesan formulir tanpa mengubah waktu simpan maupun lama pemberitahuan.
2. WHEN dialog dibuka dan ditutup, THE SYSTEM SHALL menjaga fokus dan izin tindakan bawaan. IF penyimpanan gagal, masukan keliru atau sesi berakhir, THEN THE SYSTEM SHALL mempertahankan peringatan dan pemulihan. IF sesi tidak sah, THEN THE SYSTEM SHALL menahan isi privat.
3. WHEN pengelola melihat prioritas, menyalin teks, berganti bulan atau membuka perbandingan, THE SYSTEM SHALL memperjelas bagian hasil dan status salin. IF data kosong, salin gagal atau layanan tidak tersedia, THEN THE SYSTEM SHALL menjaga pesan, isi lainnya dan langkah pemulihan yang sudah tersedia.

## R5 · Aksesibilitas dan batas tampilan

Sebagai pengguna yang mengurangi gerak, mematikan JavaScript atau mencetak laporan, saya ingin tetap mendapat informasi yang sama.

1. WHILE preferensi gerak dikurangi atau media cetak aktif, THE SYSTEM SHALL meniadakan animasi dan durasi transisi termasuk warna dan elemen semu. Cetak Ringkasan serta poster harus tetap sesuai A4. WHILE gerak dikurangi, THE SYSTEM SHALL melewati gulir halus.
2. WHILE JavaScript mati, THE SYSTEM SHALL tetap menampilkan isi server yang boleh dibaca, saringan, tautan dan rincian bawaan. Fitur yang memerlukan JavaScript seperti masuk, chat dan simpan tetap mengikuti batasnya.
3. WHEN halaman tampil di 360, 768, 1024 atau 1280 px, THE SYSTEM SHALL menjaga ukuran, susunan, area sentuh, kontras, fokus, urutan Tab dan pengumuman status tanpa luapan baru. Informasi tidak boleh bergantung pada gerak.
4. WHEN efek ditampilkan, THE SYSTEM SHALL mengikuti token 100–480 ms, jarak masuk maksimal 24 px dan rangkaian maksimal enam elemen dengan jeda 55 ms. Kartu boleh terangkat 5 px dan foto di dalam bingkai boleh membesar saat disorot. Hanya indikator proses aktif boleh berulang, dengan siklus 900 ms. Tanpa parallax, kedipan cepat atau carousel otomatis.

## R6 · Bukti dan rilis

Sebagai pemilik, saya ingin bukti keterbacaan, kinerja dan kesiapan pemulihan.

1. WHEN implementasi diuji, THE SYSTEM SHALL tetap memakai komponen server, dependensi dan kontrak yang ada. Uji unit, emulator dan E2E penuh wajib lulus pada commit rilis, beserta lint dan tipe. Sediakan video dan tangkapan layar alur utama di 360 dan 1280 px.
2. WHEN membandingkan median tiga putaran Lighthouse lokal HP dan desktop per rute serta produksi HP untuk Beranda dan satu detail kamar, THE SYSTEM SHALL mempertahankan Accessibility, Best Practices dan SEO, dengan batas penurunan Performance 2 poin, CLS ≤ 0,01, kenaikan TBT ≤ 50 ms, LCP ≤ 100 ms dan JS awal ≤ 5 KB gzip. IF efek menyebabkan kegagalan, THEN THE SYSTEM SHALL mengurangi atau menghilangkannya dengan metode ukur tetap.
3. WHEN seluruh gerbang lulus, THE SYSTEM SHALL merilis hanya `kost-web` sesuai M-F dan memeriksa revisi, trafik, kebijakan akses, log, kesehatan, akses anonim dan Lighthouse tanpa POST. IF deploy atau verifikasi gagal, THEN THE SYSTEM SHALL mengembalikan trafik ke revisi semula, memeriksa kesehatan dan menghentikan proses rilis. Hasil dicatat apa adanya.
