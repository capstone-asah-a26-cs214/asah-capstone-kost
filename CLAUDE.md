# CLAUDE.md — Katalog Online Kamar Kost Umik Susi (A26-CS214)

Panduan kerja untuk Claude di repo ini. Baca seluruhnya sebelum mengubah apa pun.
Hal yang belum diputuskan ditandai `<ISI>`: tanyakan, jangan menebak.

## 1. Proyek

- Proyek pribadi pemilik repo sebagai referensi untuk memecahkan masalah bisnis
  Kost Umik Susi (terkait studi kasus Capstone Asah 2026, tim A26-CS214), bukan
  dokumen tim. Tujuannya hasil yang sangat baik, tidak terikat Project Plan tim
  (keputusan pemilik repo, 1 Desember 2026).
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

- `docs/project-plan.md` — rujukan indikator keberhasilan dan rencana pengujian per fitur (rujukan saja, bukan batasan wajib).
- `docs/use-case.md` — latar belakang masalah, konteks awal, dan aturan data.
- `docs/keputusan.md` — keputusan tim. Jika berkas ini bertentangan dengan
  CLAUDE.md, ikuti `docs/keputusan.md` dan beri tahu saya.
- `docs/api-contract.md` — kontrak API antar layanan.

## 2. Cara bekerja: spec dulu, baru kode

Setiap fitur baru dikerjakan lewat tiga berkas di `.kiro/specs/<nama-spec>/`.
Pemilik repo boleh menyetujui `requirements.md`, `design.md`, dan `tasks.md`
sekaligus dalam satu prompt (keputusan pemilik repo, 1 Desember 2026); bila
tidak disetujui sekaligus, berhenti dan minta persetujuan di akhir fase.

1. `requirements.md` — user story dan acceptance criteria berformat EARS
   (`WHEN ... THE SYSTEM SHALL ...`, `IF ... THEN THE SYSTEM SHALL ...`,
   `WHILE ... THE SYSTEM SHALL ...`). Tabel indikator dan rencana pengujian di
   `docs/project-plan.md` dapat dijadikan rujukan bila relevan, bukan batasan.
   Tulis juga kasus gagal: input salah, akses tanpa izin, data kosong, layanan
   luar mati.
2. `design.md` — komponen yang disentuh, model data, endpoint (sesuai kontrak),
   penanganan error, jalur cadangan, strategi uji.
3. `tasks.md` — daftar task bernomor dengan kotak centang. Setiap task cukup
   kecil untuk satu commit dan merujuk nomor requirement.
4. Implementasi — ubah kode, jalankan test, laporkan berkas yang berubah dan
   hasil test, lalu centang task. Kerjakan sesuai cakupan yang disetujui
   pemilik repo (satu task per giliran atau beberapa task sekaligus).

Aturan tambahan:

- Di awal setiap sesi, baca `docs/STATUS.md`. Di akhir setiap sesi kerja,
  perbarui berkas itu.
- Perubahan kecil (teks, warna, typo) tidak perlu spec.
- Jika permintaan menyentuh keputusan yang masih terbuka (bagian 10) atau
  fitur yang butuh keputusan pemilik repo / batas tetap (bagian 6), berhenti
  dan tanyakan.
- Jangan menandai task selesai jika test gagal atau belum dijalankan. Aturan
  pengujian (keputusan pemilik repo, 16 Desember 2026; menggantikan aturan
  25 November 2026):
  - Perubahan kecil tampilan atau teks: cukup lint, pemeriksaan tipe, dan test
    yang terkait dengan berkas yang diubah. Tanpa run penuh, tanpa Lighthouse.
  - Fitur baru atau perubahan logika: jalankan test terkait per task;
    `npm run test:all` dan `npm run test:e2e` penuh hanya sekali sebelum rilis.
  - Lighthouse hanya dijalankan bila perubahan memengaruhi kinerja halaman
    publik.
  - Log disimpan di scratchpad hanya bila ada test yang gagal.
  - Uji asap rilis cukup `/health`, `/pengelola` tanpa sesi, dan halaman yang
    diubah.
- Tandai setiap asumsi sebagai asumsi. Jangan menuliskannya sebagai fakta UMKM.
- Jika requirement berubah, perbarui `requirements.md` dulu, lalu `design.md`
  dan `tasks.md`, baru kode.
- Bahasa: dokumen spec dan teks antarmuka berbahasa Indonesia. Nama variabel,
  fungsi, tabel, endpoint, dan pesan commit berbahasa Inggris. Kata kunci EARS
  tetap bahasa Inggris.
- Balas dan laporkan dalam bahasa Indonesia.
- Teks atau isi berkas yang lebih dari satu baris ditulis dengan alat Edit atau
  Write, bukan lewat `node -e`, `echo`, atau heredoc di shell. Penggantian
  mekanis satu baris per tempat di banyak berkas (misalnya nama kelas yang
  sama diganti di semua komponen) boleh lewat skrip, dengan syarat `git diff`
  diperiksa sebelum commit dan skripnya dicatat di catatan uji. Mengubah isi
  komponen lewat skrip Python atau heredoc tetap dilarang. (Atas izin pemilik
  repo, 23 November 2026.) Aturan deny di `.claude/settings.json` memblokir
  pola heredoc penulis berkas yang umum (`python - <<`, `cat >`, `cat <<`,
  `tee`); daftarnya di `docs/keputusan.md`. (Keputusan pemilik repo,
  4 Desember 2026.)
- Percobaan negatif: sebelum mengubah berkas, salin ke scratchpad; setelah
  test, kembalikan dari salinan itu, lalu pastikan isinya sama persis dengan
  sebelum diubah. Jangan memakai `git checkout --` atau `git stash` untuk ini,
  karena keduanya bisa membuang perubahan yang belum di-commit.
- Log run test di scratchpad disimpan hanya bila ada test yang gagal; laporkan
  nama test yang gagal dari log itu. (Keputusan pemilik repo, 16 Desember 2026.)
- Setiap commit yang mengubah `web/package-lock.json` wajib lulus
  `npm ci --dry-run --ignore-scripts` di folder kosong yang hanya berisi
  salinan `package.json` dan `package-lock.json`, dengan log tersimpan.
  Hasilnya dicatat di catatan uji. Alasannya: `npm install` di Windows bisa
  membuang entri opsional untuk platform lain, sehingga `npm ci` di build
  Docker dan di clone baru gagal. `web/tests/lockfile.test.ts` memeriksa
  hal yang sama tanpa jaringan (hanya nama paket), tetapi tidak menggantikan
  pemeriksaan ini. **[turunan]** (Atas izin pemilik repo, 23 November 2026.)
- `docs/STATUS.md` paling banyak sekitar 80 baris, dengan bagian ringkasan,
  stack, status spec, langkah berikutnya, keputusan terbuka, dan "Belum siap".
  Setiap sesi hanya memperbarui bagian yang berubah, bukan menambah bagian
  sesi baru. Riwayat per sesi ada di `docs/testing/project-foundation.md`.
- Bila sebuah test yang dirujuk berkas bukti
  `docs/testing/project-foundation-bukti.md` diubah namanya atau dipindah,
  berkas bukti diperbarui di commit yang sama. `web/tests/evidence-map.test.ts`
  gagal bila sebuah rujukan tidak ditemukan. (Atas izin pemilik repo, 22
  November 2026.)

## 3. Daftar spec dan pemilik

| No | Spec | Isi | Pemilik |
| --- | --- | --- | --- |
| 1 | project-foundation | Kerangka repo, model koleksi Firestore, security rules, kontrak API, mekanisme server bersama, Dockerfile, /health | Azim; Fawwaz, Darren, Andi |
| 2 | admin-auth | Login dan logout pengelola dengan Firebase Authentication dan cookie sesi | Fawwaz |
| 3 | room-management | Kelola data dan foto kamar, pembaruan ketersediaan | Fawwaz; data Bondan |
| 4 | public-catalog | Katalog, detail, tautan dan QR Code, tombol WhatsApp, alamat dan peta | Darren; peta Azim |
| 5 | room-dashboard | Dashboard ringkasan kamar | Bondan; tampilan Azim; modul server Fawwaz |
| 6 | popular-rooms | "Paling banyak ditanyakan": pencatatan klik WhatsApp dan tampilannya | Darren; tim data |
| 7 | room-data-analysis | Data bersih, kamus data, laporan analisis | Abhista (pemilik repo) |
| 8 | chatbot-question-dataset | Dataset pertanyaan dan kategori intent | Abhista; ditinjau Andi |
| 9 | clustering-comparison | Perbandingan dua konfigurasi clustering | Andi, Abhista, Bondan |
| 10 | question-classification | Klasifikasi pertanyaan dan evaluasinya | Andi |
| 11 | model-service-chatbot | FastAPI, chatbot generatif, fallback, widget chat | Andi, Azim; Fawwaz, Darren |
| 12 | gcp-deployment | Dua layanan di Cloud Run: `kost-web` publik dan `kost-ml` privat | Azim, Fawwaz, Darren |

Spec tambahan maupun spec baru (misalnya `room-filter`, `interaction-analytics`,
`price-prediction`, atau fitur lain untuk memecahkan masalah bisnis Kost Umik
Susi) boleh dibuka kapan saja atas permintaan pemilik repo, tanpa kewajiban
urutan tertentu (keputusan pemilik repo, 1–2 Desember 2026). `price-prediction`
dibuka pada 2 Desember 2026 memakai dataset eksternal di luar repo (bagian 10).

Catatan urutan: spec 1 (`project-foundation`, termasuk uji nyata pratinjau
tautan di Cloud Run) telah diselesaikan lebih dulu; spec berikutnya dikerjakan
sesuai prioritas pemilik repo.

## 4. Stack

Ditetapkan pemilik repo pada 15 November 2026. Repo ini proyek pribadi sebagai
referensi dan tidak terikat Project Plan tim; catatan perbedaannya ada di
`docs/keputusan.md`.

- `web`: Next.js (App Router) dengan TypeScript, dirender di server. Frontend
  dan backend satu basis kode. Tidak ada folder `api/` dan tidak ada Express.
- Tampilan: Tailwind CSS, mobile-first.
- Validasi: Zod, satu skema untuk form dan server.
- `ml`: Python 3.12, FastAPI, scikit-learn, pandas, `faiss-cpu` (indeks
  retrieval chatbot di memori proses). Berjalan di Cloud Run sebagai
  layanan privat. Hanya service account `kost-web` yang boleh memanggilnya,
  dengan ID token. Tidak ada token bersama.
- Database: Firestore (database default). Kode kamar menjadi ID dokumen.
- Foto: Cloud Storage lewat modul adaptor. Foto diperkecil dan dikonversi saat
  diunggah, dengan `sharp`. `sharp` dipasang di dalam build container dan
  tidak pernah disalin dari `node_modules` lokal.
- Login pengelola: Firebase Authentication di browser, lalu server menukarnya
  menjadi cookie sesi httpOnly.
- Model generatif: Gemini di Vertex AI lewat service account, dipanggil hanya
  dari layanan `ml`.
- Hosting: Google Cloud Run, dua layanan. Tidak ada Secret Manager, Supabase,
  nginx, atau kunci rahasia. `FIREBASE_WEB_API_KEY` adalah pengenal publik.
- Uji: Vitest, Playwright dengan layar HP untuk alur utama, pytest untuk `ml`.
- Lokal: Firebase Emulator Suite.

Jangan menambah framework, database, atau layanan baru tanpa diminta.

Perintah (berlaku setelah spec `project-foundation` diimplementasikan):

- web: `npm run dev`, `npm run build`, `npm test` (Vitest, test unit tanpa
  emulator), `npm run test:emulator` (Vitest untuk `web/tests/emulator` lewat
  `firebase emulators:exec`), `npm run test:all` (keduanya berurutan),
  `npm run test:e2e` (Playwright), `npm run create-admin` (akun pengelola
  dan claim admin), `npm run migrate-facilities` (migrasi bentuk fasilitas
  dokumen kamar)
- ml: `uvicorn app.main:app --reload`, `pytest`, `python -m pipelines.<nama>`,
  `python -m app.export_openapi` (menulis `docs/openapi.json`)
- lokal: `firebase emulators:start`

## 5. Struktur repo

```
web/                 layanan kost-web (Next.js)
web/app/             route saja: halaman publik, halaman pengelola, route API
web/components/      komponen tampilan
web/lib/server/      kode khusus server: Firestore, Storage, sesi, klien ml
web/lib/schemas/     skema Zod, dipakai form dan server
web/scripts/         skrip Admin SDK: akun pengelola dan claim admin
web/tests/           uji Vitest
web/e2e/             uji Playwright
ml/app/              layanan FastAPI
ml/pipelines/        skrip cleaning, pelatihan, evaluasi yang bisa dijalankan ulang
ml/notebooks/        eksplorasi dan laporan
ml/artifacts/        model tersimpan
data/clean/          data kamar bersih (CSV atau JSON)
data/simulated/      data simulasi berlabel
data/data-dictionary.md
docs/                use case, project plan, keputusan, kontrak API, bukti uji
docs/openapi.json    skema OpenAPI kost-ml hasil ekspor
.kiro/specs/         satu folder per spec
firebase.json, firestore.rules, storage.rules   emulator dan security rules
```

- Hanya kode server di `web/lib/server` yang menyentuh Firestore dan Storage
  di kode aplikasi; `web/scripts`, `web/tests`, dan `web/e2e` dikecualikan
  untuk Admin SDK dengan syarat kode aplikasi tidak boleh mengimpor dari
  ketiga folder itu (`docs/keputusan.md`, Keputusan 1; atas izin pemilik
  repo, 25 November 2026). Security rules menolak semua akses klien.
- Halaman publik dan halaman pengelola berada di folder route terpisah.
- Server Action pengelola ditulis di berkas `actions.ts` di bawah
  `web/app/pengelola/(panel)/` dan semuanya dibungkus `adminAction()`.
- Unggah foto lewat route handler, bukan Server Action.
- `web` mengambil fakta kamar lalu mengirimnya ke `ml`. `ml` tidak menyentuh
  database.
- `web` dan `ml` tidak saling mengimpor kode. Komunikasi hanya lewat HTTP
  sesuai kontrak.
- Hanya `ml` yang berbicara dengan Gemini.
- Akses Storage lewat satu modul adaptor di `web/lib/server`.
- Ubah `docs/api-contract.md` lebih dulu, baru kode yang memakainya.
- `/docs` milik `kost-ml` tidak terbuka untuk umum, jadi skema OpenAPI-nya
  diekspor ke `docs/openapi.json`. Ekspor ulang setiap endpoint `ml` berubah.
- Logika yang dinilai (cleaning, pelatihan, evaluasi) ditulis sebagai skrip di
  `ml/pipelines`. Notebook hanya memanggil skrip dan menampilkan hasil.

## 6. Fitur yang butuh keputusan pemilik repo dan batas tetap

Keputusan pemilik repo, 1 Desember 2026: daftar berikut bukan lagi larangan
mutlak, melainkan **fitur yang membutuhkan keputusan pemilik repo per fitur
sebelum dikerjakan** (jangan dikerjakan atau disisipkan tanpa keputusan
eksplisit pemilik repo):

- booking, pembayaran, payment gateway, pembukuan
- data penghuni, kontak keluarga, pelacakan keluhan
- notifikasi otomatis, pesan WhatsApp otomatis, WhatsApp Cloud API
- rekomendasi personal
- model sentimen, hosting LLM lokal
- RAG dengan vector database: **diputuskan** pemilik repo pada 3 Desember 2026
  (spec `chatbot-rag`). Cakupannya terbatas pada FAISS (`faiss-cpu`) di dalam
  proses `kost-ml`, dengan embedding Vertex AI. Tanpa layanan vector database
  terpisah. Perluasan di luar itu tetap butuh keputusan baru.
- pengelolaan akun media sosial atau Google Maps milik UMKM
- akun untuk calon penghuni

Batas tetap yang tetap berlaku:

- **Tanpa scraping (dengan pengecualian terbatas):** tidak melakukan scraping
  atau pengambilan data dari platform properti. Pengecualian terbatas atas
  keputusan pemilik repo (2 Desember 2026): batas ini dicabut **khusus untuk
  dataset Mamikos pada spec `price-prediction` dan spec 7 `room-data-analysis`**
  (hasil scraping anggota tim Andi sekitar 12 November 2026, disimpan sengaja di
  luar repo dan tidak pernah disalin atau di-commit ke repo; hanya untuk
  analisis dan perkiraan internal, tidak dipublikasikan ulang;
  `docs/keputusan.md`).
- **Tanpa WhatsApp otomatis tanpa persetujuan:** tidak mengirim pesan WhatsApp
  otomatis tanpa persetujuan eksplisit pemilik repo dan pengelola.
- **Data pribadi penghuni:** fitur yang menyimpan data pribadi penghuni wajib
  memakai data dummy berlabel jelas sampai ada persetujuan pengelola dan dasar
  hukum sesuai UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.

## 7. Aturan tetap fitur

- Mobile-first. Setiap layar diuji pada lebar 360 px dan menampilkan status
  memuat, berhasil, dan gagal.
- Halaman publik dirender di server. Setiap halaman kamar punya judul,
  deskripsi, dan gambar pratinjau sendiri untuk tautan yang dibagikan.
- Setelah pengelola menyimpan, halaman terkait langsung diperbarui.
- Katalog, halaman pengelola, dan dashboard tetap berfungsi saat layanan `ml`
  atau Gemini mati.
- Status kamar: tersedia, terisi, belum terkonfirmasi. Kamar belum
  terkonfirmasi tidak ditampilkan sebagai tersedia. Setiap perubahan status
  mencatat waktu pembaruan.
- Kode kamar unik. Tipe kamar boleh sama untuk beberapa kamar. Kamar dibuat
  dengan `create()` Firestore, yang gagal bila kode sudah ada. Kode tidak bisa
  diubah setelah kamar dibuat.
- Sistem menolak data kosong, harga negatif, kode kamar duplikat, serta format
  atau ukuran foto yang tidak sesuai, dengan pesan yang menjelaskan apa yang
  harus diperbaiki.
- Setiap halaman, aksi, dan route handler pengelola memeriksa cookie sesi dan
  claim admin di server. Tanpa keduanya, permintaan ditolak.
- Semua Server Action pengelola dibungkus satu fungsi `adminAction()` yang
  memeriksa cookie sesi dan claim admin. Ada test yang memanggil setiap aksi
  tanpa sesi dan memastikan semuanya ditolak.
- Unggah foto lewat route handler, bukan Server Action. Foto diperkecil di
  browser sebelum dikirim; server tetap memvalidasi format dan ukuran.
- Route `/foto/...` hanya melayani foto kamar terverifikasi, kecuali ada sesi
  pengelola.
- Tombol WhatsApp di halaman kamar hanya membuka percakapan dengan pesan
  template berisi kode, tipe kamar, dan tautan publik halaman kamar itu di
  baris terakhir (dibuat di server dari `PUBLIC_BASE_URL`). Tautan "Tanya
  pengelola" di katalog memakai pesan template umum tanpa tautan kamar.
  Keduanya masih bisa diedit dan tidak terkirim otomatis. (Atas izin pemilik
  repo, 22 November 2026; diperbarui 30 November 2026.)
- Tautan berbagi dan QR Code selalu mengarah ke URL publik, tidak pernah ke
  halaman pengelola.
- Alamat teks tetap tampil saat preview peta gagal dimuat.
- Dashboard dan katalog memakai sumber data kamar yang sama.
- "Paling banyak ditanyakan" menggantikan "kamar paling diminati". Isinya
  jumlah klik tombol WhatsApp per kamar dalam 30 hari terakhir, dengan
  keterangan sumber dan periode di layar. Jumlah klik tidak disebut sebagai
  jumlah penyewaan atau peminatan, dan tidak diganti hasil clustering, data
  simulasi, atau jumlah kamar tersedia. Jika belum ada klik, tampilkan
  keterangan yang jelas.
- Pencatatan klik WhatsApp adalah fitur wajib. Klik dari sesi pengelola tidak
  dihitung. Yang disimpan hanya kode kamar dan tanggal, tanpa data pengunjung.
  Tombol WhatsApp tetap membuka percakapan walaupun pencatatan gagal.
- `POST /api/chat` membatasi panjang pesan, jumlah pesan per pengunjung, dan
  jumlah pesan per hari untuk semua pengunjung. Saat batas tercapai,
  jawabannya pesan error yang jelas.
- Widget chat mengirim permintaan pemanasan ke `kost-ml` saat dibuka.
- Chatbot hanya menjawab dari fakta kamar terverifikasi. Pertanyaan ambigu
  dijawab dengan klarifikasi. Data tidak tersedia, keyakinan rendah, timeout,
  atau kuota habis dijawab dengan FAQ statis dan arahan ke pengelola. Chatbot
  tidak mengarang harga, fasilitas, status, atau booking, dan tidak membuka
  data pengelola.
- Chatbot tidak pernah menawarkan atau merekomendasikan kamar terisi atau
  belum terkonfirmasi sebagai pilihan. Kamar seperti itu hanya disebut bila
  ditanya langsung, dengan statusnya. Aturan ini berlaku di semua jalur
  chatbot (hitung, daftar fasilitas, retrieval, pil): kode kamar terisi atau
  belum terkonfirmasi tidak disebut, cukup jumlahnya. (Keputusan pemilik
  repo, 4 Desember 2026.) Pengecualian: kamar terisi dengan tanggal tersedia
  (`availableFrom`) yang belum lewat boleh disebut kodenya hanya bersama
  tanggal itu, sebagai "segera tersedia", tidak pernah sebagai kamar
  tersedia sekarang. (Keputusan pemilik repo, 5 Desember 2026; spec
  `catalog-reach`.)
- Tanggal tersedia (`availableFrom`) hanya boleh diisi untuk kamar terisi,
  hari ini sampai 6 bulan ke depan. Tanggal yang sudah lewat tidak tampil di
  publik dan menjadi pengingat di dashboard; status tidak pernah diubah
  otomatis. (Keputusan pemilik repo, 5 Desember 2026.)
- Fasilitas bersama di profil kost (misalnya parkir motor, Wi-Fi bersama)
  bukan fasilitas kamar. Chatbot menjawabnya sebagai fasilitas untuk semua
  penghuni, tanpa daftar kode kamar. (Keputusan pemilik repo, 4 Desember
  2026.)
- Ukuran kamar (panjang dan lebar) adalah informasi publik: tampil di halaman
  detail kamar bila terisi, tidak tampil sama sekali bila kosong, dan dikirim
  ke `kost-ml` sebagai fakta kamar. (Keputusan pemilik repo, 4 Desember 2026.)
- Kamar yang ditanya kodenya selalu dijawab dengan statusnya. Bila jawaban
  Gemini tidak menyebutnya, `kost-ml` menambahkan satu kalimat status
  sebelum pertanyaan penutup, bukan mengganti jawaban dengan cadangan.
  (Keputusan pemilik repo, 4 Desember 2026.)

## 8. Aturan data

- Katalog publik tidak menampilkan data penghuni. Tidak ada data pribadi
  penghuni di database, dataset, log, atau repo.
- Setiap baris kamar mencatat sumber data, waktu pembaruan, dan status
  verifikasi. Data yang belum disetujui pengelola disimpan sebagai draf dan
  tidak tampil di katalog.
- Data simulasi disimpan terpisah di `data/simulated`, diberi label jelas di
  data dan di tampilan, dan tidak dilaporkan sebagai data usaha.
- Rp600 ribu disebut di wawancara Desember 2026 sebagai tarif penghuni lama
  kamar non-AC (`docs/wawancara/2026-12-pengelola.md`). Harga katalog tetap
  mengikuti isian panel per kamar. Angka ini tetap tidak boleh dipakai
  sebagai nilai bawaan atau data contoh. (Persetujuan pemilik repo,
  3 Desember 2026.)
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
- Hasil clustering tidak dipakai sebagai peringkat "Paling banyak ditanyakan".

## 10. Keputusan tim

Daftar lengkap ada di `docs/keputusan.md`. Ringkasannya:

Ditetapkan pemilik repo:

- Stack di bagian 4. Repo ini proyek pribadi sebagai referensi dan tidak terikat
  Project Plan tim (`docs/keputusan.md`, diperbarui 1 Desember 2026).
- Design spec `project-foundation` (16 November 2026), termasuk bucket foto
  privat, login email dan kata sandi, kode kamar yang tidak bisa diubah, dan
  path halaman berbahasa Indonesia.
- "Paling banyak ditanyakan" dari klik WhatsApp menggantikan "kamar paling
  diminati". Pencatatan klik WhatsApp wajib.
- Spec `price-prediction` dan spec 7 `room-data-analysis` (pemilik: Abhista)
  dibuka pada 2 Desember 2026 (menggantikan keputusan 16 November 2026) memakai
  dataset eksternal iklan kost Surabaya hasil scraping Mamikos oleh anggota tim
  (Andi) sekitar 12 November 2026 yang disimpan sengaja di luar repo dan tidak
  boleh disalin atau di-commit ke repo. Syarat penggunaan Mamikos belum
  diperiksa (risiko diterima pemilik repo); data hanya dipakai untuk analisis
  serta perkiraan harga internal (bukan harga resmi) dan tidak dipublikasikan
  ulang (`docs/keputusan.md`).

Sudah dikonfirmasi:

- Status kamar: tiga nilai (tersedia, terisi, belum terkonfirmasi).
- Klasifikasi pertanyaan: model ringan yang dilatih untuk intent dengan data
  latih dan uji terpisah. Gemini hanya menyusun jawaban (`docs/keputusan.md`,
  1 Desember 2026).
- Endpoint klasifikasi (`POST /classify`) dan chatbot (`POST /chat`) terpisah
  (`docs/keputusan.md`, 1 Desember 2026).

Sudah dipakai sebagai bawaan (tandai asumsi sampai dikonfirmasi):

- Rincian bertanda [turunan] di `design.md` spec `project-foundation` perlu
  konfirmasi pemilik repo, kecuali yang sudah tercatat sebagai diterima di
  `docs/keputusan.md`.

Masih terbuka (tanyakan sebelum mengerjakan spec terkait):

- Objek clustering: data primer kamar atau dataset pembanding. Satu dataset
  untuk kedua konfigurasi.

## 11. Siap deploy ke Google Cloud Run

- Dua layanan: `kost-web` (publik, Next.js dengan output standalone) dan
  `kost-ml` (privat). Satu Dockerfile di tiap folder layanan.
- Memori `kost-web` 1 GiB, karena foto diolah di memori.
- Setiap layanan mendengarkan `0.0.0.0` pada port dari env `PORT` dan punya
  endpoint `GET /health`.
- Stateless: tidak ada sesi di memori proses dan tidak ada berkas data
  aplikasi yang disimpan di disk container. Pengecualian: cache kerangka
  statis milik Next.js di `.next/server/route-cache/` tanpa data kamar maupun
  sesi (`project-foundation/design.md`, "Cache halaman di disk"; atas izin
  pemilik repo, 25 November 2026).
- Tiap layanan memakai service account sendiri. Akses ke Firestore, Cloud
  Storage, Firebase Authentication, dan Vertex AI memakai service account
  itu, tanpa berkas kunci.
- Setiap deploy Cloud Run wajib memakai `--service-account` `kost-web` untuk
  layanan `kost-web` atau `kost-ml` untuk layanan `kost-ml`. Jangan pernah
  memakai service account compute bawaan
  (`PROJECT_NUMBER-compute@developer.gserviceaccount.com`), yang punya
  `roles/editor`.
- `kost-ml` hanya menerima panggilan dari service account `kost-web`, dengan
  ID token. Tidak ada token bersama. Akibatnya `/docs` dan `/health` milik
  `kost-ml` juga tidak terbuka untuk umum.
- Tidak ada kunci rahasia di environment variable dan tidak ada Secret
  Manager.
- Akun pengelola dibuat dan diberi claim admin lewat skrip Admin SDK
  (`npm run create-admin`), bukan lewat aplikasi. Email dan kata sandi tidak
  pernah ditulis di repo.
- Konfigurasi `kost-web`: `PUBLIC_BASE_URL`, `GOOGLE_CLOUD_PROJECT`,
  `FIREBASE_WEB_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `STORAGE_BUCKET`,
  `ML_BASE_URL`, `ML_TIMEOUT_SECONDS`, `WHATSAPP_NUMBER`, `KOST_ADDRESS`,
  `KOST_MAP_LAT`, `KOST_MAP_LNG`, `KOST_MAPS_URL`, `KOST_MAPS_EMBED_URL`,
  dan opsional `GOOGLE_SITE_VERIFICATION` (token verifikasi Google Search
  Console, pengenal publik, bukan kunci rahasia; bila diisi, halaman utama
  memuat tag meta verifikasi). (Keputusan pemilik repo, 5 Desember 2026.)
- Konfigurasi `kost-ml`: `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION`,
  `GEMINI_MODEL`, `GEMINI_TIMEOUT_SECONDS`, `GEMINI_THINKING_LEVEL`,
  `EMBEDDING_MODEL` (model embedding Vertex AI untuk retrieval chatbot; bila
  kosong, retrieval nonaktif dan chatbot memakai pencocok kata kunci FAQ),
  `EMBEDDING_LOCATION` (lokasi Vertex AI untuk embedding, `asia-southeast1`,
  terpisah dari `GOOGLE_CLOUD_LOCATION` Gemini karena `global` menolak model
  embedding di proyek ini; bila kosong, retrieval nonaktif). (Keputusan pemilik
  repo, 3 Desember 2026.)
- `FIREBASE_WEB_API_KEY` adalah pengenal publik proyek yang memang terlihat
  di browser, bukan kunci rahasia. Kunci rahasia tidak boleh ada.
- Konfigurasi dibaca di server saat request, supaya satu image bisa dipakai
  di semua lingkungan. Jangan memakai `NEXT_PUBLIC_*` untuk nilai lingkungan.
- Variabel emulator (`FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`,
  `FIREBASE_STORAGE_EMULATOR_HOST`) hanya untuk lokal dan test. Jangan pernah
  dipasang di Cloud Run. `kost-web` menolak mulai bila salah satunya
  terpasang di Cloud Run.
- QR Code dan tautan pratinjau dibuat dari `PUBLIC_BASE_URL`.
- Panggilan ke `kost-ml` dan ke Gemini diberi batas waktu.
- Sediakan `.env.example` tanpa nilai rahasia. `.env` masuk `.gitignore`.
- Log ditulis ke stdout, tanpa secret dan tanpa data pribadi.

## 12. Larangan mutlak

- Jangan menulis hasil uji, skor model, catatan demo, atau masukan PIC yang
  tidak berasal dari eksekusi atau kejadian nyata.
- Jangan commit secret, kredensial, atau data pribadi.
- Jangan menaruh kunci, token, atau kredensial apa pun di kode yang sampai ke
  browser. Pengecualian hanya `FIREBASE_WEB_API_KEY` dan
  `FIREBASE_AUTH_DOMAIN`, yang memang pengenal publik.
- Jangan membuat atau menyimpan berkas kunci service account.
- Jangan pernah meminta, menerima, atau mengetikkan kata sandi. Bila login
  dibutuhkan, buka jendela browser dan tunggu pemilik repo login sendiri.
  (Ditetapkan pemilik repo, 30 November 2026; diselaraskan 9 Desember 2026.)
- Jangan memasang variabel emulator di Cloud Run.
- Jangan menjalankan perintah deploy, menghapus data, atau mengubah bentuk
  dokumen Firestore atau security rules pada proyek yang sudah berisi data
  tanpa persetujuan eksplisit.
- Perintah gcloud dan firebase yang menyentuh proyek Google Cloud sungguhan
  boleh dijalankan satu per satu, hanya untuk langkah di `docs/setup-gcp.md`
  atau task yang sedang dikerjakan. Di luar rencana yang sudah disetujui
  pemilik repo, setiap perintah menunggu persetujuan pemilik repo. Rencana
  yang sudah disetujui boleh dijalankan dalam auto mode tanpa persetujuan per
  perintah, dengan syarat:
  - `.claude/settings.json` di repo memuat aturan deny untuk perintah yang
    menghapus, perintah billing yang mengubah, dan IAM tingkat proyek
    (`add-iam-policy-binding` dan `set-iam-policy`);
  - Claude berhenti, menampilkan perintah lengkapnya, dan menunggu "lanjut"
    tepat sebelum perintah yang disebut pemilik repo (untuk
    `docs/setup-gcp.md`: `gcloud firestore databases create` dan
    `gcloud storage buckets create`);
  - Claude berhenti dan melaporkan bila sebuah perintah gagal atau hasil
    pemeriksaannya tidak sesuai.

  Tetap dilarang: perintah yang menghapus apa pun, mengubah billing, atau
  memberi izin IAM di luar service account `kost-web` dan `kost-ml`. Binding
  IAM tingkat proyek untuk `kost-web` dijalankan pemilik repo sendiri, karena
  aturan deny tidak punya pengecualian. Rinciannya ada di `docs/keputusan.md`.
- *(Sudah tidak berlaku sejak spec `gcp-deployment` berjalan; seluruh aturan
  perintah `gcloud`/`firebase` di atas tetap berlaku penuh — ditandai
  9 Desember 2026.)* Sampai semua alur wajib selesai dan spec `gcp-deployment`
  dimulai, tidak ada perintah ke proyek Google Cloud sungguhan, kecuali pemilik
  repo memintanya secara khusus. (Atas izin pemilik repo, 23 November 2026.)
- Jangan mengklaim sebuah fitur selesai jika kriteria penerimaan atau
  pengujiannya belum terpenuhi. Laporkan status sebenarnya.
