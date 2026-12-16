# Rancangan gerak dan interaksi

Revisi 2, 16 Desember 2026. Lihat keputusan M-F dan token di bagian Gerak pada panduan tampilan.

[Kebutuhan](requirements.md) · [Tugas](tasks.md) · [Tampilan](../../../docs/tampilan.md)

## Interaksi dan perilaku

| Halaman atau alur | Titik interaksi dan alasan | Pilihan |
| --- | --- | --- |
| Semua halaman | Tombol, tautan, chip, pilihan dan fokus. Bedakan tekan, lepas, sorot dan sibuk. | Transisi pendek pada kontrol aktif. Sorot hanya dengan penunjuk yang mendukung. Fokus langsung dengan garis lama. |
| `/` | Kartu, petak status dan saringan GET. Tunjukkan sasaran ketika disorot atau ditekan. | Kartu terangkat, bayangan menguat, foto membesar di dalam bingkai dan aksi “Lihat kamar” bergeser. Ikon rincian mengikuti keadaan terbuka. |
| `/` dengan kalimat | Contoh, tunggu, kriteria, kosong dan gagal. Bedakan hasil baru dan daftar sebelumnya. | Isyarat pada teks proses, peringatan dan kepala hasil saringan. Pertahankan GET dan Enter. |
| `/` di bawah pembuka | Status semua kamar, lokasi dan FAQ. Bantu mengenali pergantian bagian. | Munculkan tiap kartu dan bagian sekali dari bawah, dengan urutan pendek untuk petak dan FAQ. Akronim, harga dan angka langsung final. |
| Beranda ↔ detail | Tautan masuk dan kembali, foto, indikator, bagikan dan WhatsApp. Jaga konteks kamar dan posisi foto. | Tekan pada kontrol dan penanda tujuan. Pertahankan geser manual dan perpindahan instan bila gerak dikurangi. Gambar utama tetap diam saat pemuatan. Fasilitas dan lokasi di bawah layar mendapat isyarat masuk. |
| `/biaya-dan-aturan` dan FAQ Beranda | Tautan topik, jawaban, “Lihat semua”, kembali. Bantu menemukan tujuan dan mengenali buka-tutup. | Sorot tujuan dan ubah arah ikon. Pertahankan `details name="home-faq"` dan tampilan jawaban per topik. |
| Chat | Pemicu, tutup, saran, kirim, tunggu, jawaban, batas dan gagal. Tandai giliran terbaru. | Buka dari kanan bawah pada desktop, naik singkat di HP dan tutup langsung dengan fokus kembali. Pesan masuk dari sisi pengirim. Tiga titik naik 5 px bergantian dengan jeda 150 ms selama `isSending`. Hindari memutar ulang seluruh riwayat. |
| Masuk, Lainnya, seluruh panel | Navigasi bawah dan samping, tautan kembali, menu aktif. Tunjukkan halaman terpilih. | Respons tekan, penanda halaman aktif dan fokus tetap. Tidak menggerakkan seluruh halaman. |
| Beranda panel | Kartu, aksi cepat, rincian perhatian dan periode klik. Bedakan tautan dan angka. | Kartu angka dan aksi cepat masuk bertahap, tautan dan panah merespons. Angka tidak menghitung naik. |
| Daftar, Tambah dan Ubah kamar | Saringan, segmen status, “Urungkan”, simpan, verifikasi, foto dan dialog konfirmasi. Bedakan proses, hasil dan kesalahan. | Pilihan dan ikon memantul, bilah simpan menunjukkan proses dan dialog muncul dari skala 0,92. Foto yang berubah posisi mendapat isyarat baru. Tidak menunda penutupan atau menghilangkan tombol berdasarkan waktu. |
| Bagikan | Tiga kelompok prioritas, ke teks, salin dan bagikan manual. Pastikan hasil salin jelas. | Isyarat pada hasil prioritas, tujuan jangkar dan teks status. Isi salinan tetap. |
| Ringkasan dan Indikator | Bulan, saringan, tindakan, tabel dan perbandingan. Tunjukkan bagian yang berubah. | Isyarat pada blok hasil dan tujuan, tanpa animasi per sel atau perubahan angka. Cetak Ringkasan dan poster diam. |
| FAQ, profil, perawatan, chatbot panel | Isian, tindakan, saringan, pemberitahuan dan tautan. Jaga konsistensi. | Pakai tanggapan kontrol dan pesan bersama. Konten baca-saja tetap diam. |

## Teknik dan pilihan

- Token dan gerak bersama di `web/app/globals.css`. Muat efek khusus panel bersama layout pengelola. Gunakan token bersama 100–480 ms, kurva perlambatan dan pantulan, serta jeda 55 ms untuk paling banyak enam elemen. Naik maksimal 24 px. Hanya indikator chat, pencarian dan simpan boleh berulang selama proses aktif. Pertahankan kelas warna, ikon, fokus langsung dan teks. Matikan transisi termasuk elemen semu dengan gerak dikurangi atau cetak.
- **[asumsi]** Gunakan umpan balik lokal di tautan, tujuan dan status navigasi. Panduan `next/dist/docs/01-app/02-guides/view-transitions.md` mendokumentasikan `ViewTransition`, tetapi peralihan seluruh layar atau gambar bersama akan menggerakkan H1 atau LCP, dan pasangan bisa hilang saat konten dialirkan. Hindari perubahan router dan prefetch.
- **[asumsi]** Gunakan satu pengamat per kelompok bagian terpilih. Pemasangan hanya sesudah komponen klien siap. Abaikan bagian yang sudah terlihat saat pengamatan dimulai. Lepas pengamatan saat masuk. Gerak dari opasitas sebagian ke penuh, dengan urutan pendek pada daftar. Gunakan `::details-content` dan interpolasi tinggi bawaan bila tersedia untuk jawaban FAQ setelah interaksi. Tanpa dukungan atau dengan gerak dikurangi, tampilkan keadaan akhir. Tidak ada pendengar gulir, pengukur kontinu atau state React per elemen.
- **[asumsi]** `DocumentSuspense` memakai `headers()` dari Next.js. Saat browser meminta dokumen `text/html`, server menunggu isi yang bisa dibaca, termasuk error dan tautan kembali. Segmen React yang dialirkan belakangan memerlukan skrip untuk mengganti status memuat. Memaksa elemen `hidden` terbuka akan memisahkan baris dari tabel, kartu dari daftar, dan melanggar keadaan tersembunyi yang disengaja. Permintaan lanjutan browser (`Sec-Fetch-Dest` bernilai `empty` atau `Accept` memuat `text/x-component`) mempertahankan struktur dokumen. Saat `router.refresh()` usai menyimpan, React perlu mempertahankan formulir dan statusnya. Permintaan aliran umum tetap punya batas `Suspense` terpisah dan ruang status memuat. **[asumsi]** Pada permintaan dokumen lengkap, editor menunggu kartu perkiraan atau pesan penggantinya. Batas waktu dan mekanisme gagal layanan tetap. Mulai pembacaan bagian populer bersamaan dengan data pembuka pada dokumen. `cache()` React berbagi hasil hanya selama permintaan itu. Chat tetap dapat tiba setelah isi. `AdminGate` tetap berjalan sebelum isi privat dirender.
- **[asumsi]** Untuk dokumen Beranda dengan chat aktif, beri server kesempatan 32 ms mengirim isi terlebih dahulu. Komponen chat terpisah dan tetap memakai antrean klik bawaan ketika belum siap. Batas ini hanya untuk urutan pengiriman di server. Semua gerak dan transisi visual memakai token CSS. Jangan menunggu timer apa pun di browser sebelum merespons klik.
- Pertahankan komponen server. Tidak ada perubahan model, endpoint, kontrak, autentikasi, pelacakan, kuota, layanan, dependensi atau file Figma. `AdminGate` menentukan izin. `/api/parse-room-query`, `/api/chat`, aksi simpan dan pembaca data tetap menentukan hasil. Jangan membuat keberhasilan semu dari akhir animasi.
- Validasi, kegagalan, data kosong dan sesi berakhir memakai pesan yang ada. Pertahankan `role="status"`, `role="alert"`, `aria-live`, `aria-busy`, `aria-current`, urutan fokus, Escape dan label. Gerak tidak mengubah kapan kontrol dinonaktifkan atau diaktifkan.

## Pembuktian

Pada revisi pertama, pengamat di detail kamar dilepas setelah TBT HP meningkat. Uji kembali pada revisi kedua terhadap build sebelum perubahan. Bila melewati batas, kurangi efek otomatis lebih dahulu.

Jalankan irama M-D, termasuk unit untuk utilitas baru. Playwright memakai build standalone dan emulator demo. Periksa pengaturan gerak dengan gaya terhitung pada kontrol, isi baru dan elemen semu. Periksa perubahan keadaan saat diam, navigasi tanpa skrip, fokus, pesan langsung, gagal, kecepatan ketukan, cetak, lebar, masuk sekali dan entri `layout-shift`. Simpan video dan tangkapan layar tiap alur utama pada 360 dan 1280 px di luar repo.

Ikuti [cara ukur Lighthouse](../../../docs/testing/lighthouse.md) dengan profil kosong, enam kamar simulasi dan empat FAQ. Bandingkan median tiga putaran per rute dan mode, termasuk TBT dan LCP mentah. **[asumsi]** Next.js 16.4.6 tidak mencetak kolom JS di terminal. Jumlahkan ukuran gzip per chunk unik dari keluaran build `.next` berdasarkan skrip awal HTML, cocokkan juga manifes rute. Batas kenaikan 5.000 byte. Ukur lokal sebelum dan sesudah dengan skrip sama. Di produksi ukur versi HP saja sesuai arahan pemilik pada 16 Desember 2026. Gunakan pembanding bagian 15 untuk `/` dan `/kamar/B-16`, dengan seluruh POST dan beacon diblokir.

Gunakan build lokal `0e622de` sebagai acuan JS. Kode web sama dengan rilis `3729103`. Bandingkan setiap rute dan manifes dengan pengukuran yang sama.

Setelah verifikasi pada commit bersih, jalankan M-F sesuai bagian 5 brief. Simpan semua log dan tangkapan layar di luar repo. Catat rilis atau pembatalan, target pemulihan, hasil, keterbatasan dan pemeriksaan HP pemilik.
