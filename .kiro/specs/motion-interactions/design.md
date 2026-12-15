# Rancangan gerak dan interaksi

Disetujui sekaligus oleh pemilik repo melalui /goal, 15 Desember 2026, tanpa tinjauan per fase; ditinjau ulang setelah rilis.

[Kebutuhan](requirements.md) · [Tugas](tasks.md) · [Tampilan](../../../docs/tampilan.md)

## Inventaris sebelum implementasi

| Halaman atau alur | Titik interaksi dan alasan | Pilihan |
| --- | --- | --- |
| Semua halaman | Tombol, tautan, chip, pilihan dan fokus. Bedakan tekan, lepas, sorot dan sibuk. | Transisi pendek pada kontrol aktif. Sorot hanya dengan penunjuk yang mendukung. Fokus langsung dengan garis lama. |
| `/` | Kartu, petak status dan saringan GET. Tunjukkan sasaran tanpa memindah foto. | Garis dan aksi “Lihat kamar” merespons. Ikon rincian mengikuti keadaan terbuka. |
| `/` dengan kalimat | Contoh, tunggu, kriteria, kosong dan gagal. Bedakan hasil baru dan daftar sebelumnya. | Isyarat pada teks proses, peringatan dan kepala hasil saringan. Pertahankan GET dan Enter. |
| `/` di bawah pembuka | Status semua kamar, lokasi dan FAQ. Bantu mengenali pergantian bagian. | Pilih beberapa bagian, sekali ketika masuk dari bawah. Akronim, harga dan angka langsung final. |
| Beranda ↔ detail | Tautan masuk dan kembali, foto, indikator, bagikan dan WhatsApp. Jaga konteks kamar dan posisi foto. | Tekan pada kontrol dan penanda tujuan. Pertahankan geser manual dan perpindahan instan bila gerak dikurangi. Tanpa transisi gambar. |
| `/biaya-dan-aturan` dan FAQ Beranda | Tautan topik, jawaban, “Lihat semua”, kembali. Bantu menemukan tujuan dan mengenali buka-tutup. | Sorot tujuan dan ubah arah ikon. Pertahankan `details name="home-faq"` dan tampilan jawaban per topik. |
| Chat | Pemicu, tutup, saran, kirim, tunggu, jawaban, batas dan gagal. Tandai giliran terbaru. | Masuk singkat, tutup langsung dengan fokus kembali, titik satu rangkaian lalu diam. Hindari memutar ulang seluruh riwayat. |
| Masuk, Lainnya, seluruh panel | Navigasi bawah dan samping, tautan kembali, menu aktif. Tunjukkan halaman terpilih. | Respons tekan, penanda halaman aktif dan fokus tetap. Tidak menggerakkan seluruh halaman. |
| Beranda panel | Kartu, aksi cepat, rincian perhatian dan periode klik. Bedakan tautan dan angka. | Tanggapan pada tautan dan panah rincian saja. Angka tidak menghitung naik. |
| Daftar, Tambah dan Ubah kamar | Saringan, segmen status, “Urungkan”, simpan, verifikasi, foto dan dialog konfirmasi. Bedakan proses, hasil dan kesalahan. | Tekan, tanda pilihan, bilah sibuk, isi notifikasi dan dialog muncul singkat. Tidak menunda penutupan atau menghilangkan tombol berdasarkan waktu. |
| Bagikan | Tiga kelompok prioritas, ke teks, salin dan bagikan manual. Pastikan hasil salin jelas. | Isyarat pada hasil prioritas, tujuan jangkar dan teks status. Isi salinan tetap. |
| Ringkasan dan Indikator | Bulan, saringan, tindakan, tabel dan perbandingan. Tunjukkan bagian yang berubah. | Isyarat pada blok hasil dan tujuan, tanpa animasi per sel atau perubahan angka. Cetak Ringkasan dan poster diam. |
| FAQ, profil, perawatan, chatbot panel | Isian, tindakan, saringan, pemberitahuan dan tautan. Jaga konsistensi. | Pakai tanggapan kontrol dan pesan bersama. Konten baca-saja tetap diam. |

## Teknik dan pilihan

- Satu sumber di `web/app/globals.css`. **[asumsi]** Tekan dan warna 120 ms, hasil 180 ms, masuk 240 ms, jarak maksimal 8 px. Pertahankan kelas warna v4/v5. Gunakan media layar, preferensi gerak, dan pemilih status HTML atau ARIA. Matikan juga transisi utilitas dan elemen semu saat gerak dikurangi atau dicetak. Warna statis, ikon, teks dan fokus tetap memberi arti.
- **[asumsi]** Gunakan umpan balik lokal di tautan, tujuan dan status navigasi. Panduan `next/dist/docs/01-app/02-guides/view-transitions.md` mendokumentasikan `ViewTransition`, tetapi peralihan seluruh layar atau gambar bersama akan menggerakkan H1 atau LCP, dan pasangan bisa hilang saat konten dialirkan. Hindari perubahan router dan prefetch.
- **[asumsi]** Gunakan satu pengamat per kelompok bagian terpilih. Pemasangan hanya sesudah komponen klien siap. Abaikan bagian yang sudah terlihat saat pengamatan dimulai. Lepas pengamatan saat masuk. Gerak dari opasitas sebagian ke penuh, tanpa jeda berantai. Tanpa dukungan atau dengan gerak dikurangi, tampilkan keadaan akhir. Tidak ada pendengar gulir, pengukur kontinu atau state React per elemen.
- **[asumsi]** `DocumentSuspense` memakai `headers()` dari Next.js. Saat browser meminta dokumen `text/html`, server menunggu isi yang bisa dibaca, termasuk error dan tautan kembali. Segmen React yang dialirkan belakangan memerlukan skrip untuk mengganti status memuat. Memaksa elemen `hidden` terbuka akan memisahkan baris dari tabel, kartu dari daftar, dan melanggar keadaan tersembunyi yang disengaja. Permintaan lanjutan browser (`Sec-Fetch-Dest` bernilai `empty` atau `Accept` memuat `text/x-component`) mempertahankan struktur dokumen. Saat `router.refresh()` usai menyimpan, React perlu mempertahankan formulir dan statusnya. Permintaan aliran umum tetap punya batas `Suspense` terpisah dan ruang status memuat. **[asumsi]** Pada permintaan dokumen lengkap, editor menunggu kartu perkiraan atau pesan penggantinya. Batas waktu dan mekanisme gagal layanan tetap. Mulai pembacaan bagian populer bersamaan dengan data pembuka pada dokumen. `cache()` React berbagi hasil hanya selama permintaan itu. Chat tetap dapat tiba setelah isi. `AdminGate` tetap berjalan sebelum isi privat dirender.
- **[asumsi]** Untuk dokumen Beranda dengan chat aktif, beri server kesempatan 32 ms mengirim isi terlebih dahulu. Komponen chat terpisah dan tetap memakai antrean klik bawaan ketika belum siap. Batas ini hanya untuk urutan pengiriman di server. Semua gerak dan transisi visual memakai token CSS. Jangan menunggu timer apa pun di browser sebelum merespons klik.
- Pertahankan komponen server. Tidak ada perubahan model, endpoint, kontrak, autentikasi, pelacakan, kuota, layanan, dependensi atau file Figma. `AdminGate` menentukan izin. `/api/parse-room-query`, `/api/chat`, aksi simpan dan pembaca data tetap menentukan hasil. Jangan membuat keberhasilan semu dari akhir animasi.
- Validasi, kegagalan, data kosong dan sesi berakhir memakai pesan yang ada. Pertahankan `role="status"`, `role="alert"`, `aria-live`, `aria-busy`, `aria-current`, urutan fokus, Escape dan label. Gerak tidak mengubah kapan kontrol dinonaktifkan atau diaktifkan.

## Pembuktian

**[asumsi]** Hasil lokal awal pada `eaaa432` menunjukkan median TBT detail kamar HP 157 ms, dari 41,5 ms. Dua tugas panjang tidak teratribusi ke skrip tertentu. Sesuai R6.2, lepaskan efek otomatis berprioritas terendah di rute itu. Fasilitas dan lokasi detail langsung diam tanpa memasang pengamat masuk bagian. Pertahankan kendali foto, fokus, respons tekan dan status. Beranda serta Biaya dan aturan tetap memakai pengamat untuk bagian terpilih.

Jalankan irama M-D, termasuk unit untuk utilitas baru. Playwright memakai build standalone dan emulator demo. Periksa pengaturan gerak dengan gaya terhitung pada kontrol, isi baru dan elemen semu. Periksa perubahan keadaan saat diam, navigasi tanpa skrip, fokus, pesan langsung, gagal, kecepatan ketukan, cetak, lebar, masuk sekali dan entri `layout-shift`. Simpan tangkapan layar tiap alur utama pada 360 dan 1280 px di luar repo.

Ikuti [cara ukur Lighthouse](../../../docs/testing/lighthouse.md) dengan profil kosong, enam kamar simulasi dan empat FAQ. Bandingkan median tiga putaran per rute dan mode, termasuk TBT dan LCP mentah. **[asumsi]** Next.js 16.4.6 tidak mencetak kolom JS di terminal. Jumlahkan ukuran gzip per chunk unik dari keluaran build `.next` berdasarkan skrip awal HTML, cocokkan juga manifes rute. Batas kenaikan 5.000 byte. Ukur lokal sebelum dan sesudah dengan skrip sama. Di produksi ukur versi HP saja sesuai arahan pemilik pada 16 Desember 2026. Gunakan pembanding bagian 14 untuk `/` dan `/kamar/B-16`, dengan seluruh POST dan beacon diblokir.

**[asumsi]** Acuan produksi bagian 14 belum mencatat gzip JS. Bangun ulang kode `088f49f` dengan lockfile identik dan gunakan pula batas 5.000 byte terhadap acuan itu untuk kedua rute produksi. Sebelum pekerjaan ini, Beranda sudah naik 11.342 byte dari acuan tersebut. Agar cukup ruang untuk umpan balik, pisahkan pembentuk URL saringan dari skema data kamar dan gunakan SVG dekoratif yang sama sebagai latar berukuran tetap. Pertahankan validasi lokal serta server, label dan formulir GET. Periksa aset di halaman tanpa skrip. Cara ukur tetap sama.

Setelah verifikasi pada commit bersih, jalankan M-E sesuai bagian 5 brief. Simpan semua log dan tangkapan layar di luar repo. Catat rilis atau pembatalan, target pemulihan, hasil, keterbatasan dan pemeriksaan HP pemilik.
