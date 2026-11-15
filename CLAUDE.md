# CLAUDE.md — Katalog Online Kamar Kost Umik Susi (A26-CS214)

Panduan kerja untuk Claude di repo ini. Baca seluruhnya sebelum mengubah apa pun.
Bagian bertanda `<ISI>` belum diputuskan tim: tanyakan, jangan menebak.

## 1. Proyek

- Capstone Asah 2026, tim A26-CS214. Hasilnya MVP empat minggu untuk demonstrasi
  dan validasi bersama UMKM, bukan sistem produksi.
- UMKM: Kost Umik Susi, Surabaya. Sekitar 20 kamar di dua rumah (12 di belakang,
  8 di depan), 4 kamar ber-AC.
- Masalah: foto, harga, fasilitas, dan ketersediaan kamar belum tersedia lengkap
  di satu tempat. Promosi bergantung pada rekomendasi dan grup kampus.
- Pengguna:
  - Pengelola: satu-satunya pengguna yang login. Memperbarui data kamar lewat HP.
  - Calon penghuni: mahasiswa atau pekerja di sekitar kampus UPN. Tanpa akun.
  - Pemilik: membaca ringkasan lewat pengelola. Tampilan harus sederhana.
- Alur utama:
  1. Pengelola masuk, lalu menambah atau memperbarui kamar.
  2. Katalog publik menampilkan perubahan itu.
  3. Calon penghuni membuka katalog di HP, melihat daftar dan detail kamar.
  4. Calon penghuni menekan tombol WhatsApp atau bertanya ke chatbot.
- Keberhasilan diukur dari penggunaan aplikasi dan hasil uji, bukan dari janji
  kenaikan hunian.

Dokumen rujukan (baca saat relevan, jangan diubah tanpa diminta):

- `docs/project-plan.md` — indikator keberhasilan dan rencana pengujian per fitur.
- `docs/use-case.md` — latar belakang, scope MVP, aturan data.
- `docs/keputusan.md` — keputusan tim. Jika berkas ini bertentangan dengan
  CLAUDE.md, ikuti `docs/keputusan.md` dan beri tahu saya.
- `docs/api-contract.md` — kontrak API antar layanan.

## 2. Cara bekerja: spec dulu, baru kode

Setiap fitur dikerjakan lewat tiga berkas di `.kiro/specs/<nama-spec>/`.
Berhenti dan minta persetujuan di akhir setiap fase.

1. `requirements.md` — user story dan acceptance criteria berformat EARS
   (`WHEN ... THE SYSTEM SHALL ...`, `IF ... THEN THE SYSTEM SHALL ...`,
   `WHILE ... THE SYSTEM SHALL ...`). Ambil kondisi lulus dari tabel indikator
   dan rencana pengujian di `docs/project-plan.md`. Tulis juga kasus gagal:
   input salah, akses tanpa izin, data kosong, layanan luar mati.
2. `design.md` — komponen yang disentuh, model data, endpoint (sesuai kontrak),
   penanganan error, jalur cadangan, strategi uji.
3. `tasks.md` — daftar task bernomor dengan kotak centang. Setiap task cukup
   kecil untuk satu commit dan merujuk nomor requirement.
4. Implementasi — kerjakan satu task per giliran: ubah kode, jalankan test,
   laporkan berkas yang berubah dan hasil test, lalu centang task. Jangan
   lanjut ke task berikutnya tanpa diminta.

Aturan tambahan:

- Perubahan kecil (teks, warna, typo) tidak perlu spec.
- Jika permintaan menyentuh keputusan yang masih terbuka (bagian 10) atau
  daftar larangan (bagian 6), berhenti dan tanyakan.
- Jangan menandai task selesai jika test gagal atau belum dijalankan.
- Tandai setiap asumsi sebagai asumsi. Jangan menuliskannya sebagai fakta UMKM.
- Jika requirement berubah, perbarui `requirements.md` dulu, lalu `design.md`
  dan `tasks.md`, baru kode.
- Bahasa: dokumen spec dan teks antarmuka berbahasa Indonesia. Nama variabel,
  fungsi, tabel, endpoint, dan pesan commit berbahasa Inggris. Kata kunci EARS
  tetap bahasa Inggris.

## 3. Daftar spec dan pemilik

| No | Spec | Isi | Pemilik |
| --- | --- | --- | --- |
| 1 | project-foundation | Kerangka repo, skema database, kontrak API, Dockerfile, /health | Azim; Fawwaz, Darren, Andi |
| 2 | admin-auth | Login dan logout pengelola | Fawwaz |
| 3 | room-management | Kelola data dan foto kamar, pembaruan ketersediaan | Fawwaz; data Bondan |
| 4 | public-catalog | Katalog, detail, tautan dan QR Code, tombol WhatsApp, alamat dan peta | Darren; peta Azim |
| 5 | room-dashboard | Dashboard ringkasan kamar | Bondan; tampilan Azim; API Fawwaz |
| 6 | popular-rooms | Kamar paling diminati | Darren; tim data |
| 7 | room-data-analysis | Data bersih, kamus data, laporan analisis | Bondan, Abhista |
| 8 | chatbot-question-dataset | Dataset pertanyaan dan kategori intent | Abhista; ditinjau Andi |
| 9 | clustering-comparison | Perbandingan dua konfigurasi clustering | Andi, Abhista, Bondan |
| 10 | question-classification | Klasifikasi pertanyaan dan evaluasinya | Andi |
| 11 | model-service-chatbot | FastAPI, chatbot generatif, fallback, widget chat | Andi, Azim; Fawwaz, Darren |
| 12 | gcp-deployment | Tiga layanan di Cloud Run dengan URL publik | Azim, Fawwaz, Darren |

Spec tambahan, hanya setelah seluruh alur wajib stabil: `room-filter` (Azim),
`interaction-analytics` (Fawwaz), `price-prediction` (Andi).

Urutan: spec 1 lebih dulu. Spec 2 sampai 5 dan 7 sampai 10 berjalan paralel.
Spec 6, 11, dan 12 menyusul. Seluruh alur wajib harus terhubung di akhir
minggu ketiga; minggu keempat hanya untuk pengujian, demo, perbaikan, dan
dokumentasi.

## 4. Stack

Pilihan bawaan, belum dikonfirmasi seluruh tim. Cocokkan dengan Checklist Tech
Stack Asah sebelum dipakai.

- `web`: React dengan Vite.
- `api`: Node.js dengan Express. Validasi skema di sisi server dengan Zod.
- `ml`: Python, FastAPI, scikit-learn, pandas.
- Database: PostgreSQL di Supabase. Foto: Supabase Storage.
- Model generatif: Gemini lewat API key, dipanggil hanya dari layanan `ml`.
- Sesi login: tabel sesi di PostgreSQL dengan cookie httpOnly bertanda tangan.
- Hosting: Google Cloud Run, tiga layanan.

Jangan menambah framework, database, atau layanan baru tanpa diminta.

Perintah:

- web: `<ISI perintah dev, build, test>`
- api: `<ISI perintah dev, test>`
- ml: `<ISI perintah dev, test, pipeline>`

## 5. Struktur repo

```
web/              frontend React; halaman publik dan pengelola di folder terpisah
api/              backend: routes, services, repositories, validators
ml/app/           layanan FastAPI
ml/pipelines/     skrip cleaning, pelatihan, evaluasi yang bisa dijalankan ulang
ml/notebooks/     eksplorasi dan laporan
ml/artifacts/     model tersimpan
data/clean/       data kamar bersih (CSV atau JSON)
data/simulated/   data simulasi berlabel
data/data-dictionary.md
docs/             use case, project plan, keputusan, kontrak API, bukti uji
.kiro/specs/      satu folder per spec
```

- `web` tidak mengimpor kode dari `api` atau `ml`. Komunikasi hanya lewat HTTP
  sesuai kontrak.
- Hanya `api` yang berbicara dengan database dan Storage.
- Hanya `ml` yang berbicara dengan Gemini.
- Akses Storage lewat satu modul adaptor di `api`.
- Ubah `docs/api-contract.md` lebih dulu, baru kode yang memakainya.
- Logika yang dinilai (cleaning, pelatihan, evaluasi) ditulis sebagai skrip di
  `ml/pipelines`. Notebook hanya memanggil skrip dan menampilkan hasil.

## 6. Batas cakupan

Jangan membuat, mengusulkan sebagai task, atau menyisipkan:

- booking, pembayaran, payment gateway, pembukuan
- data penghuni, kontak keluarga, pelacakan keluhan
- notifikasi otomatis, pesan WhatsApp otomatis, WhatsApp Cloud API
- rekomendasi personal
- RAG dengan vector database, model sentimen, hosting LLM lokal
- scraping atau pengambilan data dari platform properti
- pengelolaan akun media sosial atau Google Maps milik UMKM
- akun untuk calon penghuni

## 7. Aturan tetap fitur

- Mobile-first. Setiap layar diuji pada lebar 360 px dan menampilkan status
  memuat, berhasil, dan gagal.
- Katalog, halaman pengelola, dan dashboard tetap berfungsi saat layanan `ml`
  atau Gemini mati.
- Status kamar: tersedia, terisi, belum terkonfirmasi. Kamar belum
  terkonfirmasi tidak ditampilkan sebagai tersedia. Setiap perubahan status
  mencatat waktu pembaruan.
- Kode kamar unik. Tipe kamar boleh sama untuk beberapa kamar.
- Sistem menolak data kosong, harga negatif, kode kamar duplikat, serta format
  atau ukuran foto yang tidak sesuai, dengan pesan yang menjelaskan apa yang
  harus diperbaiki.
- Endpoint pengelolaan menolak permintaan tanpa sesi yang sah.
- Tombol WhatsApp hanya membuka percakapan dengan pesan template berisi kode
  dan tipe kamar. Pesan masih bisa diedit dan tidak terkirim otomatis.
- Tautan berbagi dan QR Code selalu mengarah ke URL publik, tidak pernah ke
  halaman pengelola.
- Alamat teks tetap tampil saat preview peta gagal dimuat.
- Dashboard dan katalog memakai sumber data kamar yang sama.
- Kamar paling diminati hanya berasal dari data acuan yang disetujui pengelola,
  lengkap dengan sumber dan periodenya. Bukan dari klik, clustering, data
  simulasi, atau jumlah kamar tersedia. Jika data acuan belum ada, tampilkan
  keterangan yang jelas.
- Chatbot hanya menjawab dari fakta kamar terverifikasi. Pertanyaan ambigu
  dijawab dengan klarifikasi. Data tidak tersedia, keyakinan rendah, timeout,
  atau kuota habis dijawab dengan FAQ statis dan arahan ke pengelola. Chatbot
  tidak mengarang harga, fasilitas, status, atau booking, dan tidak membuka
  data pengelola.

## 8. Aturan data

- Katalog publik tidak menampilkan data penghuni. Tidak ada data pribadi
  penghuni di database, dataset, log, atau repo.
- Setiap baris kamar mencatat sumber data, waktu pembaruan, dan status
  verifikasi. Data yang belum disetujui pengelola disimpan sebagai draf dan
  tidak tampil di katalog.
- Data simulasi disimpan terpisah di `data/simulated`, diberi label jelas di
  data dan di tampilan, dan tidak dilaporkan sebagai data usaha.
- Rp600 ribu adalah contoh dari wawancara, bukan tarif resmi. Jangan dipakai
  sebagai nilai bawaan atau data contoh di katalog.
- Foto hanya yang diizinkan pengelola.
- Nomor WhatsApp, alamat, dan titik peta dibaca dari konfigurasi.
- Data yang dikirim ke Gemini hanya data kamar yang diperlukan untuk menjawab.
- Catat sumber, lisensi, dan tanggal unduh setiap dataset di
  `data/data-dictionary.md`.

## 9. Aturan data science dan model

- Clustering, klasifikasi pertanyaan, dan prediksi harga adalah tiga tugas
  terpisah. Masing-masing punya pipeline, laporan, dan metrik sendiri.
- Clustering: minimal dua konfigurasi pada dataset dan preprocessing yang sama.
  Metrik: Silhouette Score, Davies-Bouldin Index, Calinski-Harabasz Index.
  Periksa syarat perhitungannya lebih dulu.
- Klasifikasi pertanyaan: accuracy, precision, recall, macro-F1, confusion
  matrix, dan jumlah data per kategori. Kelompokkan parafrasa sebelum data
  dibagi. Parameter preprocessing hanya ditentukan dari data latih.
- Prediksi harga (tambahan): R2 pada data uji, ditambah MAE atau MAPE, serta
  RMSE bila diperlukan. Target
  R2 di atas 0,80. Hasil prediksi tidak menggantikan harga resmi.
- Setiap pipeline bisa dijalankan ulang dengan satu perintah dan seed tetap,
  dan menulis hasilnya ke berkas.
- Jangan menulis skor perkiraan, skor contoh, atau angka placeholder. Skor
  hanya berasal dari pipeline yang benar-benar dijalankan. Jika sebuah metrik
  tidak bisa dihitung, tulis alasannya.
- Jangan menyesuaikan data uji demi mengejar skor.
- Hasil clustering tidak dipakai sebagai peringkat kamar paling diminati.

## 10. Keputusan tim

Daftar lengkap ada di `docs/keputusan.md`. Ringkasannya:

Sudah dikonfirmasi:

- Status kamar: tiga nilai (tersedia, terisi, belum terkonfirmasi).

Sudah dipakai sebagai bawaan (tandai asumsi sampai dikonfirmasi):

- Klasifikasi pertanyaan: model ringan yang dilatih untuk intent dengan data
  latih dan uji terpisah. Gemini hanya menyusun jawaban. Perlu konfirmasi Andi.
- Endpoint klasifikasi dan chatbot terpisah. Perlu konfirmasi Andi dan
  checklist Asah.
- Kamar paling diminati: tabel data acuan yang diisi pengelola. Definisi dan
  periodenya perlu konfirmasi PIC.
- Prediksi harga: tetap fitur tambahan. Pekerjaan dataset harga di jadwal dan
  endpoint-nya hanya berjalan bila spec `price-prediction` dibuka. Perlu
  konfirmasi Andi.

Masih terbuka (tanyakan sebelum mengerjakan spec terkait):

- Sumber dataset harga. Hanya dataset publik berlisensi jelas; tanpa scraping.
- Objek clustering: data primer kamar atau dataset pembanding. Satu dataset
  untuk kedua konfigurasi.

## 11. Siap deploy ke Google Cloud Run

- Tiga layanan: `kost-web`, `kost-api`, `kost-ml`. Satu Dockerfile di tiap
  folder layanan.
- Setiap layanan mendengarkan `0.0.0.0` pada port dari env `PORT` dan punya
  endpoint `GET /health`.
- Stateless: tidak ada sesi di memori proses dan tidak ada berkas yang
  disimpan di disk container.
- `kost-web` meneruskan path `/api` ke `kost-api`, supaya cookie sesi berada di
  origin yang sama dan tidak diblokir sebagai cookie pihak ketiga di HP.
- Rahasia berasal dari environment variable (di Cloud Run dari Secret Manager):
  `DATABASE_URL`, `SUPABASE_SERVICE_KEY`, `SESSION_SECRET`, `GEMINI_API_KEY`,
  `ML_SERVICE_TOKEN`.
- `DATABASE_URL` memakai connection string pooler Supabase. Mode pooler
  diputuskan di spec `gcp-deployment`.
- Konfigurasi biasa: `PUBLIC_BASE_URL`, `WEB_ORIGIN`, `API_BASE_URL`,
  `ML_BASE_URL`, `GEMINI_MODEL`, `GEMINI_TIMEOUT_SECONDS`, `WHATSAPP_NUMBER`,
  `KOST_ADDRESS`, `KOST_MAP_LAT`, `KOST_MAP_LNG`, `SUPABASE_URL`,
  `SUPABASE_STORAGE_BUCKET`.
- QR Code dibuat dari `PUBLIC_BASE_URL`.
- Endpoint model di `kost-ml` meminta header token layanan. `/docs` dan
  `/health` tetap terbuka.
- Panggilan ke Gemini diberi batas waktu.
- Sediakan `.env.example` tanpa nilai rahasia. `.env` masuk `.gitignore`.
- Log ditulis ke stdout, tanpa secret dan tanpa data pribadi.

## 12. Larangan mutlak

- Jangan menulis hasil uji, skor model, catatan demo, atau masukan PIC yang
  tidak berasal dari eksekusi atau kejadian nyata.
- Jangan commit secret, kredensial, atau data pribadi.
- Jangan menaruh kunci Supabase service, kunci Gemini, atau token layanan di
  kode frontend.
- Jangan menjalankan perintah deploy, menghapus data, atau mengubah skema
  database yang sudah berisi data tanpa persetujuan eksplisit.
- Jangan mengklaim sebuah fitur selesai jika indikatornya di
  `docs/project-plan.md` belum terpenuhi. Laporkan status sebenarnya.
