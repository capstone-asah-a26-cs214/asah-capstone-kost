# Template Use Case UMKM — Kost Umik Susi (A26-CS214)

> Sumber: PDF "Template Interview dan Use Case UMKM_Group ID_ A26-CS214", dikonversi ke markdown pada 15 November 2026. Nomor WhatsApp dan email pribadi narasumber dihapus. Halaman sampul dan halaman penutup "Thank You" tidak disalin. Teks lain ditulis apa adanya.

## Petunjuk Pengisian

- Dokumen dibuat untuk satu UMKM dan satu use case.
- **Isi bagian yang di bold dan di highlight kuning. Setelah kamu mengisi, tidak perlu di highlight kuning lagi.**
- Informasi harus berasal dari hasil wawancara dengan UMKM.
- Jika ditemukan beberapa masalah, pilih satu masalah yang paling prioritas bagi UMKM.
- Use case harus sesuai dengan skillset anggota tim dan feasible dikerjakan dalam timeline capstone selama empat minggu.
- Scope harus dipersempit menjadi MVP yang dapat dikembangkan, diuji, dan didemonstrasikan kepada UMKM.
- Gunakan bahasa bisnis yang mudah dipahami.
- Jangan menentukan teknologi, arsitektur, atau fitur teknis secara berlebihan.
- Bedakan informasi yang dikonfirmasi UMKM dengan asumsi atau usulan tim.
- Konfirmasikan use case kepada PIC UMKM sebelum digunakan sebagai acuan capstone.

## A. Informasi Umum

**Nama UMKM:**
Kost Umik Susi

**Bidang usaha:**
Jasa persewaan kos.

**Nama narasumber:**
Ahmad Mudandhany.

**Peran narasumber:**
Pengelola operasional harian kos dan anak pemilik. Ibunya merupakan pemilik utama.

**PIC UMKM:**
Ahmad Mudandhany

**Kontak PIC:**
*(Nomor WhatsApp dan email pribadi narasumber dihapus dari repo.)*

**Tanggal interview:**
21 Oktober 2026.

**Nama tim:**
A26-CS214.

**Anggota tim:**
Daftar anggota. Daftar ini berbeda dari daftar peserta yang hadir saat interview.

1. Azim Saqyal Huda (Leader)
2. Muhammad Darren Alfarezel
3. Muhammad Fawwaz Sulthon
4. Bondan Setya Adi Nugraha
5. Abhista Arief Bonianto
6. Kurniawan Andi Santoso

**Status validasi use case:**
Fokus kerja tim adalah pemasaran dan katalog kamar online. Fokus ini sesuai prioritas #1 yang disampaikan narasumber saat interview dan telah disetujui PIC pada 21 Oktober 2026.

## B. Penentuan Use Case

Dari seluruh masalah yang ditemukan selama interview, tim perlu memilih satu masalah sebagai fokus capstone.

Use case yang dipilih harus:

- Menjadi masalah yang diprioritaskan oleh UMKM.
- Memiliki dampak yang jelas terhadap bisnis atau customer.
- Sesuai dengan skillset anggota tim.
- Memiliki data, referensi, atau konteks yang cukup.
- Dapat dikembangkan, diuji, dan didemonstrasikan dalam waktu empat minggu.
- Tidak bergantung pada integrasi atau akses yang belum tersedia.
- Dapat dipersempit menjadi satu MVP dengan alur utama yang jelas.
- Dapat didemonstrasikan dan dinilai oleh UMKM.

**Masalah yang ditemukan dari hasil interview:**

1. Pemasaran kos masih mengandalkan rekomendasi dan grup kampus. Informasi kamar belum tersedia lengkap dalam satu tempat.
2. Pembayaran dicatat di aplikasi catatan HP. Pengelola kadang lupa mencatat dan harus memeriksa kembali bukti transfer di WhatsApp.
3. Data penghuni belum tertata. Pendaftaran hanya menggunakan nomor HP, sedangkan kontak keluarga masih terbatas.

**Masalah yang dipilih sebagai use case:**
Kamar kost jarang terisi penuh karena informasi kamar belum tersedia lengkap secara online bagi calon penghuni.

**Alasan menjadi prioritas bagi UMKM:**
Narasumber menyebut pemasaran sebagai prioritas utama. Selama sekitar empat tahun pengelolaan saat ini, kost hanya sekali penuh. Promosi mengandalkan rekomendasi dan grup kampus, pin Google Maps dibuat penghuni, dan pesaing berada tepat di seberang. Narasumber berharap calon penghuni dapat melihat kamar, harga, dan fasilitas dalam satu tempat.

**Skill yang dibutuhkan:**
Pengembangan aplikasi web yang nyaman dipakai di HP, pengelolaan data kamar, penyajian ringkasan data yang mudah dibaca, pengelolaan pertanyaan calon penghuni, pengujian, dan penyusunan panduan.

**Skill yang dimiliki anggota tim:**
Tim beranggotakan enam orang: tiga Full-Stack (tampilan, backend, integrasi, dan deployment), dua Data Science (data kamar dan hunian, analisis, ringkasan visual), dan satu Next-Gen AI Engineer (pengelolaan pertanyaan calon penghuni).

**Skill yang belum dimiliki tim:**
Hanya satu anggota di bidang AI, sehingga porsi AI dibuat ramping.

**Cara mengatasi kekurangan skill:**
Porsi AI dibatasi pada satu fungsi utama dan data latihnya dibantu tim Data Science. Hal yang belum dikuasai dipelajari sesuai kebutuhan MVP, sedangkan fitur di luar alur utama tidak dikerjakan.

**Pemeriksaan kelayakan timeline capstone (4 minggu):**

- [x] Alur utama dapat dikembangkan dalam empat minggu.
- [x] Data atau data dummy dapat disiapkan.
- [x] Solusi dapat diuji tanpa integrasi ke sistem produksi UMKM.
- [x] Tim memiliki skill utama yang diperlukan.
- [x] Ketergantungan kepada pihak lain dapat dihindari atau dikelola.
- [x] UMKM bersedia menerima demonstrasi dan memberikan feedback.
- [x] Tim memiliki waktu untuk pengujian dan perbaikan.

**Kesimpulan pemilihan use case:**

Use case ini dipilih karena merupakan prioritas narasumber, dapat dibagi ke tiga bidang keahlian tim, dan dapat didemonstrasikan tanpa integrasi ke sistem UMKM. Rencana kerja: minggu 1 mengkonfirmasi data kamar, mengumpulkan foto, dan membuat mockup, minggu 2 membangun katalog dan akses pengelola, minggu 3 menyelesaikan tombol WhatsApp, ringkasan data, dan fitur pertanyaan calon penghuni, minggu 4 pengujian, demonstrasi, feedback, perbaikan, dan dokumentasi.

## C. Judul Use Case

Katalog Online Kamar Kost untuk Memudahkan Calon Penghuni Menemukan Informasi Kamar.

## D. Ringkasan Use Case

Kost Umik Susi memiliki sekitar 20 kamar, tetapi jarang terisi penuh karena promosi bergantung pada rekomendasi dan grup kampus, dan informasi kamar belum tersedia lengkap dalam satu tempat. Tim mengusulkan katalog kamar online yang memuat foto, harga, fasilitas, dan status ketersediaan, dengan tombol untuk menghubungi pengelola lewat WhatsApp. Pengelola dapat memperbarui data kamar sendiri melalui HP dan melihat ringkasan jumlah kamar terisi dan tersedia. Keberhasilan awal dinilai dari kemampuan pengelola memperbarui katalog dan kemudahan calon penghuni menemukan informasi serta menghubungi pengelola. Dampak terhadap keterisian kamar baru dapat diukur setelah solusi digunakan.

## E. Latar Belakang

**Produk atau layanan utama:**
Penyewaan kamar kos bulanan. Menurut interview, terdapat sekitar 20 kamar di dua rumah, dengan 12 kamar di belakang dan 8 di depan 4 kamar di antaranya ber-AC.

**Target customer:**
Mahasiswa atau pekerja, terutama di sekitar kampus UPN.

**Kanal penjualan atau pelayanan:**
Promosi melalui rekomendasi dan grup WhatsApp/Telegram kampus. Penghuni berkomunikasi dengan pengelola melalui WhatsApp atau bertemu langsung, pembayaran dilakukan lewat transfer.

**Tools yang digunakan saat ini:**
WhatsApp untuk komunikasi dan bukti transfer, aplikasi catatan HP untuk pencatatan, transfer bank untuk pembayaran, serta Google Maps untuk lokasi usaha.

**Gambaran bisnis:**
Selama sekitar empat tahun pengelolaan saat ini, kost hanya sekali penuh. Promosi mengandalkan rekomendasi dan grup WhatsApp/Telegram kampus yang dibagikan penghuni senior. Pin Google Maps dibuat oleh penghuni, dan kost pesaing berada tepat di seberang. Kamar ber-AC paling dicari, padahal hanya empat kamar yang ber-AC. Use case ini berfokus pada informasi kamar untuk calon penghuni, cara pembayaran tetap melalui transfer seperti yang sudah berjalan.

## F. Masalah Prioritas

**Proses bisnis saat ini:**
Calon penghuni mengetahui kost dari rekomendasi atau grup kampus, lalu menghubungi pengelola atau datang langsung untuk menanyakan kamar. Harga, fasilitas, dan ketersediaan disampaikan secara lisan atau lewat WhatsApp.

**Masalah utama:**
Informasi kamar (foto, harga, fasilitas, ketersediaan) belum tersedia lengkap dalam satu tempat sehingga calon penghuni sulit menemukan dan menilai kamar.

**Contoh kejadian:**
Selama sekitar empat tahun pengelolaan, kost hanya sekali penuh. Pin Google Maps dibuat penghuni, tidak ada media sosial atau website, dan pesaing berada tepat di seberang.

**Frekuensi masalah:**
Terjadi terus-menerus selama kamar kosong. Jumlah kamar kosong per bulan dan jumlah calon penghuni yang bertanya belum dicatat.

**Pihak yang terdampak:**
Pengelola dan pemilik (potensi pendapatan), serta calon penghuni yang kesulitan mendapat informasi.

**Dampak terhadap bisnis atau customer:**
Kamar sering kosong sehingga pendapatan belum maksimal, kost kurang terlihat dibanding pesaing, dan calon penghuni harus bertanya langsung untuk mengetahui harga dan fasilitas. Nilai kerugian belum diukur, dan katalog tidak otomatis membuat kamar penuh.

**Penanganan saat ini:**
Mulut ke mulut, grup kampus, dan pin Google Maps buatan penghuni. Belum ada media sosial atau website.

## G. Target Pengguna

**Pengguna utama:**
Pengelola operasional harian sebagai pengelola informasi kamar.

**Pengguna lain yang terlibat:**
Calon penghuni melihat katalog dan menghubungi pengelola tanpa membuat akun. Pemilik membaca ringkasan melalui pengelola.

**Penerima manfaat:**
Calon penghuni mendapat informasi yang jelas, pengelola lebih mudah memasarkan kamar, dan pemilik mendapat ringkasan yang mudah dibaca.

## H. Tujuan dan Outcome Bisnis

**Tujuan utama:**

Membantu calon penghuni menemukan informasi kamar Kost Umik Susi dan menghubungi pengelola dengan mudah.

**Outcome yang diharapkan:**

- Calon penghuni dapat melihat daftar kamar beserta foto, harga, fasilitas, dan status ketersediaan dalam satu tautan.
- Pengelola dapat memperbarui data kamar sendiri melalui HP.
- Pengelola dan pemilik dapat melihat ringkasan jumlah kamar terisi dan tersedia dalam bentuk yang mudah dibaca.

## I. Arah Solusi dan Scope MVP

Scope MVP adalah bagian dari solusi yang benar-benar akan dibuat selama empat minggu. Peserta tidak perlu menyelesaikan seluruh kebutuhan UMKM.

Tentukan scope dengan langkah berikut:

1. **Tuliskan satu masalah yang akan diselesaikan.**
   Jangan menggabungkan beberapa masalah bisnis dalam satu capstone.
2. **Tentukan satu hasil utama yang ingin ditunjukkan.**
   Jelaskan perubahan yang harus dapat dirasakan atau dilihat oleh pengguna.
3. **Tentukan satu alur yang akan didemonstrasikan.**
   Tentukan titik awal dan akhir proses yang harus dapat dijalankan.
4. **Pilih hanya fitur yang diperlukan untuk menjalankan alur tersebut.**
   Fitur yang tidak mendukung alur utama dipindahkan ke luar scope.
5. **Pastikan alur utama dapat selesai paling lambat pada minggu ketiga.**
   Minggu keempat digunakan untuk pengujian, demonstrasi kepada UMKM, feedback, perbaikan, dan dokumentasi.

**Arah solusi:**
Usulan tim berupa katalog kamar online yang dapat dibuka di HP, dengan akses khusus pengelola untuk memperbarui data kamar. Tampilan dibuat sederhana karena pemilik kesulitan membaca Excel.

**Pengguna utama MVP:**
Pengelola operasional harian kost.

**Masalah utama yang diselesaikan:**
Informasi kamar belum tersedia lengkap secara online bagi calon penghuni.

**Alur utama MVP:**
Pengelola masuk, menambah atau memperbarui data kamar (foto, harga, fasilitas, status). Katalog publik menampilkan perubahan itu. Calon penghuni membuka katalog di HP, melihat daftar dan detail kamar, lalu menekan tombol WhatsApp untuk menghubungi pengelola.

**Cakupan MVP:**

- Data kamar: kode atau nama kamar, foto, harga, fasilitas, lokasi (rumah depan atau belakang), dan status tersedia atau terisi.
- Katalog publik yang nyaman di HP, halaman detail kamar, peta lokasi, dan tombol WhatsApp.
- Akses khusus pengelola dan ringkasan jumlah kamar terisi dan tersedia, serta kamar yang paling diminati.
- Bantuan menjawab pertanyaan umum calon penghuni (harga, fasilitas, ketersediaan, lokasi); pertanyaan di luar itu diarahkan ke pengelola. Ini usulan tim sebagai nilai tambah.

**Bentuk demonstrasi kepada UMKM:**
Pengelola mencoba memperbarui data satu kamar, lalu membuka katalog dari HP dan menghubungi pengelola lewat tombol WhatsApp. Data kamar memakai informasi nyata yang diizinkan, sedangkan data hunian memakai simulasi berlabel. Pengelola diminta menilai kemudahan memperbarui data dan kejelasan katalog.

**Di luar scope:**

- Pemesanan atau booking online, pembayaran online, dan payment gateway.
- Pencatatan pembayaran, rekap keuangan, pendataan penghuni dan kontak orang tua, serta pelacakan keluhan.
- Pengiriman pesan WhatsApp otomatis, pengelolaan akun media sosial, dan pengelolaan profil Google Maps.
- Penggunaan operasional penuh setelah capstone

## J. Hasil yang Diharapkan

Pada akhir capstone, tim diharapkan menghasilkan:

- MVP katalog kamar yang dapat dibuka di HP, dengan akses pengelola untuk memperbarui data.
- Alur memperbarui data kamar, melihat katalog, dan menghubungi pengelola lewat WhatsApp yang dapat dicoba saat demonstrasi.
- Panduan singkat untuk memperbarui data kamar.
- Catatan pengujian, hasil demonstrasi, dan feedback UMKM, termasuk perbaikan yang selesai maupun tertunda.

Hasil capstone merupakan prototype atau MVP untuk demonstrasi dan validasi. Penggunaan dalam operasional produksi memerlukan evaluasi dan pengembangan lebih lanjut.

## K. Indikator Keberhasilan

**Indikator validasi selama capstone:**

- Pengelola dapat menambah, mengubah, dan menandai status kamar sendiri, dan perubahannya muncul di katalog. Hasil tiap skenario dicatat lulus atau gagal.
- Calon penghuni (diperankan anggota tim) dapat membuka katalog di HP, menemukan informasi kamar, dan menghubungi pengelola lewat tombol WhatsApp. Tim mencatat keberhasilan tugas, waktu, dan bantuan yang diperlukan.
- PIC dapat menjalankan alur utama, bagian yang membingungkan dicatat.
- Pengelola menilai kemudahan memperbarui data, dan PIC menilai kejelasan informasi katalog.

**Potensi indikator bisnis jika solusi diimplementasikan:**

- jumlah calon penghuni yang menghubungi lewat katalog, jumlah kamar kosong per bulan (baseline belum ada), dan jumlah pertanyaan berulang tentang harga dan fasilitas.

Potensi indikator bisnis tidak boleh diklaim telah tercapai apabila solusi masih berupa prototype.

## L. Data dan Referensi

**Website UMKM:**
Belum ada.

**Media sosial UMKM:**
Belum ada. Kanal digital yang ada hanya Google Maps.

**Dokumen atau contoh proses:**
Hasil interview pada tab Panduan Wawancara dan tur kamar saat wawancara.

**Data yang dapat digunakan:**
Informasi kamar dari wawancara (±20 kamar: 12 di belakang, 8 di depan, 4 ber-AC), contoh harga sekitar Rp600 ribu (bukan tarif resmi), dan foto kamar yang boleh diambil tim. Data hunian memakai simulasi berlabel.

**Data yang tidak tersedia atau tidak dapat digunakan:**
Daftar harga resmi dan fasilitas tiap kamar, ukuran kamar, data hunian dan jumlah calon penghuni belum tersedia. Kontak orang tua dan data keuangan tidak digunakan.

**Sumber data alternatif:**
Dataset simulasi dengan label jelas.

**Ketentuan penggunaan data:**
Katalog publik tidak menampilkan data penghuni. Foto diambil dengan izin pengelola, dan data simulasi tidak dilaporkan sebagai data usaha.

## M. Asumsi dan Batasan

- Asumsi tim: pengelola bersedia memperbarui data kamar lewat HP dan calon penghuni mau memakai tombol WhatsApp. Diuji saat demonstrasi.
- Keterbatasan data: belum ada data hunian atau jumlah calon penghuni, dan harga serta fasilitas tiap kamar perlu dikonfirmasi.
- Keterbatasan akses: tim tidak mengubah profil Google Maps atau akun UMKM.
- Keterbatasan waktu: empat minggu, alur utama selesai pada minggu ketiga. Porsi AI dibuat ramping karena hanya satu anggota.
- Batasan penggunaan: katalog tidak menjanjikan kamar lebih penuh, dan prototype belum siap untuk operasional produksi.
- Kebutuhan lanjutan: pengelola akun, hosting, dan dukungan setelah capstone perlu disepakati.

Asumsi tim harus ditulis sebagai asumsi dan tidak boleh disampaikan sebagai fakta dari UMKM.

## N. Keterlibatan dan Tindak Lanjut UMKM

**PIC untuk tindak lanjut:**
Ahmad Mudandhany, pengelola operasional harian.

**Kontak PIC:**
*(Nomor WhatsApp dan email pribadi narasumber dihapus dari repo.)*

**UMKM bersedia memberikan klarifikasi tambahan:**
Ya

**UMKM bersedia menerima demonstrasi:**
Ya

**UMKM bersedia mencoba prototype jika memungkinkan:**
Ya

**UMKM bersedia memberikan feedback atau penilaian:**
Ya

**Catatan tindak lanjut:**
Konfirmasi harga dan fasilitas tiap kamar, izin pemakaian foto, dan rekap hunian bila boleh dipakai. Sepakati penanggung jawab tim, jadwal demonstrasi, dan baseline kamar kosong sebelum menilai manfaat.

Kesediaan menerima demonstrasi dan memberikan penilaian tidak mewajibkan UMKM untuk menggunakan atau mengadopsi solusi.

## O. Konfirmasi Akhir

Sebelum dokumen digunakan sebagai acuan capstone, pastikan:

- Dokumen hanya berisi satu use case utama.
- Masalah berasal dari hasil wawancara.
- Masalah menjadi prioritas bagi UMKM.
- Masalah memiliki dampak yang jelas.
- Pengguna yang terdampak sudah diketahui.
- Use case sesuai dengan skillset anggota tim.
- Use case feasible dikerjakan dalam empat minggu.
- Scope telah dipersempit menjadi satu MVP.
- Tim memiliki waktu untuk melakukan demonstrasi dan perbaikan.
- Bagian di luar scope sudah ditentukan.
- Data atau referensi yang diperlukan sudah diketahui.
- Indikator keberhasilan dapat dinilai.
- PIC UMKM sudah ditentukan.
- UMKM bersedia menerima demonstrasi dan memberikan penilaian.
- Dokumen tidak menjanjikan implementasi produksi atau adopsi wajib.
