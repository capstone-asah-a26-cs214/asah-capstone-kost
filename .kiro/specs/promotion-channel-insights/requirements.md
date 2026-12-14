# Requirements — promotion-channel-insights

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

**Disetujui pemilik repo pada 13 Desember 2026.** Prioritas 3 Q1A, ide 2 dari masukan M1 dan I3.

[Rancangan teknis](design.md) · [Urutan tugas](tasks.md)

Sebagai pengelola, saya ingin membandingkan kunjungan dan klik WhatsApp dari tiap saluran pada dua periode yang sama panjang, agar saya tahu materi atau cara penyebaran mana yang perlu saya periksa bersama pemilik.

Bagian **Perbandingan saluran promosi** melengkapi `/pengelola/indikator`. [Business-indicators R1–R5](../business-indicators/requirements.md) dan [owner-insights R2](../owner-insights/requirements.md) tetap berlaku. Tidak ada perubahan atribusi, pelacakan pengunjung, format CSV, eksperimen A/B, atau pengaturan tanggal resmi.

## R1 — Dua periode resmi

- **R1.1** WHEN pengelola membuka Indikator, THE SYSTEM SHALL memeriksa tanggal mulai data resmi dari Profil kost dan memakai dua periode berurutan yang masing-masing terdiri dari 28 hari kalender WIB yang sudah selesai. Hari ini dikecualikan. **[asumsi]** Empat minggu per periode mengikuti saran pengamatan pada [laporan analisis bagian BQ5](../../../docs/analysis/laporan-analisis-data.md).
- **R1.2** IF tanggal resmi belum diisi, tidak sah, atau di masa depan, THEN THE SYSTEM SHALL menjelaskan bahwa pembandingan belum tersedia dan merujuk ke Profil kost tanpa mengisi tanggal atau menarik kesimpulan.
- **R1.3** IF belum ada 56 hari resmi yang telah selesai, THEN THE SYSTEM SHALL menunjukkan waktu paling awal dua periode dapat dibandingkan, tanpa memendekkan periode, menyertakan hari uji coba, atau menampilkan kesimpulan.
- **R1.4** WHEN kedua periode memenuhi syarat, THE SYSTEM SHALL menampilkan batas tanggal inklusif kedua periode dalam WIB dan membedakannya dari rekap 30 hari terakhir yang tetap mencakup hari ini. Saringan rumah, AC dan periode keterisian tidak mengubah hasil promosi, termasuk bila parameternya keliru.

## R2 — Angka dan pilihan tindakan

- **R2.1** WHEN periode siap, THE SYSTEM SHALL menyajikan **Poster QR**, **Teks bagikan**, **Tautan dibagikan pengunjung** dan **Langsung** dengan jumlah kunjungan, klik WhatsApp yang tercatat untuk sumber itu, rasio klik per kunjungan dan jumlah hari dengan catatan per sumber pada setiap periode.
- **R2.2** WHEN menampilkan perubahan jumlah, THE SYSTEM SHALL menghitung selisih kunjungan dan selisih klik dari periode baru dikurangi periode sebelumnya, lengkap dengan arah dan satuan. Selisih jumlah tidak dinyatakan sebagai persentase pertumbuhan.
- **R2.3** IF kunjungan suatu sumber pada salah satu periode nol, THEN THE SYSTEM SHALL mempertahankan jumlah klik yang tercatat, menandai rasio periode itu “—” disertai arti penanda, dan menahan interpretasi perbandingan untuk sumber tersebut. Rasio sah di atas 100% tetap ditampilkan.
- **R2.4** IF suatu sumber tidak memiliki catatan, THEN THE SYSTEM SHALL menyatakan keterbatasan data. IF poster tidak mencatat kunjungan, THEN THE SYSTEM SHALL hanya memberi saran bersyarat untuk memeriksa penempatan dan keterbacaan QR bila poster memang dipasang. Data kosong tidak membuktikan saluran gagal.
- **R2.5** WHEN ada kunjungan dari sumber yang sama di kedua periode, THE SYSTEM SHALL memberi bahan pemeriksaan sesuai angka, misalnya meninjau foto dan ajakan menghubungi bila periode baru tidak mencatat klik, atau mempertimbangkan penyebaran tautan serupa bila kedua periode mencatat interaksi melalui tautan pengunjung. Tidak ada peringkat pemenang atau klaim sebab akibat.
- **R2.6** WHILE menampilkan angka, THE SYSTEM SHALL menjelaskan keterbatasan pencatatan tanpa JavaScript, kemungkinan klik berulang dan rasio di atas 100%, serta ketidakmampuan Teks bagikan membedakan aplikasi atau grup. Angka ini tidak mengukur jumlah orang, paparan, atau penyewaan.

## R3 — Keandalan dan akses

- **R3.1** IF sesi hilang, tidak sah atau tanpa klaim admin, THEN THE SYSTEM SHALL mengalihkan ke halaman masuk tanpa data. IF pemeriksaan sesi gagal, THEN THE SYSTEM SHALL menampilkan “Sesi belum bisa diperiksa” tanpa data.
- **R3.2** WHILE data dibaca, THE SYSTEM SHALL menampilkan status memuat. IF pembacaan utama Indikator gagal, THEN THE SYSTEM SHALL mempertahankan pesan gagal dan Muat ulang dengan saringan yang sah tanpa angka palsu.
- **R3.3** IF hanya pembacaan profil atau hari tambahan yang gagal, THEN THE SYSTEM SHALL menunjukkan kegagalan pada bagian perbandingan, menyediakan Muat ulang dan mempertahankan bagian lain yang berhasil dibaca, tanpa menganggap bacaan gagal sebagai nilai nol atau tanggal kosong.
- **R3.4** WHILE `kost-ml` atau Gemini tidak tersedia, THE SYSTEM SHALL tetap menghitung dari agregat harian di server, tanpa cache lintas permintaan, penulisan data, identitas pengunjung, atau permintaan ke layanan tersebut.
- **R3.5** WHEN dibuka pada 360 dan 1280 px, THE SYSTEM SHALL memperlihatkan periode, satuan, sumber dan arah perubahan secara tertulis tanpa bergantung pada warna atau gulir mendatar halaman. Tautan mandiri memiliki sasaran sentuh minimal 44 px dan fokus terlihat.

## R4 — Perbandingan untuk demonstrasi (K-D)

Sebagai pengelola, saya ingin memperlihatkan cara membaca empat saluran sebelum dua periode resmi tersedia, sekaligus menjaga angka usaha tetap terpisah.

- **R4.1** WHEN tanggal resmi kosong atau belum ada 56 hari resmi lengkap dan contoh tersedia, THE SYSTEM SHALL menawarkan tautan demo terpisah sambil mempertahankan keterangan R1. Data contoh tidak boleh terpilih otomatis.
- **R4.2** WHEN pengelola membuka demo, THE SYSTEM SHALL menyajikan dua periode contoh berurutan masing-masing 28 hari WIB dan empat saluran sesuai R2. Tampilkan “Data simulasi” dan batas maknanya pada layar 360 dan 1280 px serta cetakan. Sediakan tombol cetak dan jalan kembali dengan saringan sah.
- **R4.3** WHILE demo tampil, THE SYSTEM SHALL memisahkan seluruh contoh dari bacaan Firestore, profil, rekap 30 hari, CSV, data kamar dan catatan chat. Jangan mengubah `officialDataFrom`. Gangguan Firestore dan ML tidak memengaruhi demo dengan sesi sah.
- **R4.4** IF parameter demo salah atau ganda, contoh kosong, rusak, tidak berlabel atau tidak lengkap, THEN THE SYSTEM SHALL menampilkan penjelasan dan tautan kembali tanpa angka. IF sesi hilang, akses ditolak atau Auth gagal, THEN THE SYSTEM SHALL tetap menerapkan R3.1. Pertahankan indikator memuat.
