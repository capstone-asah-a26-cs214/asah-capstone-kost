# Requirements — owner-insights

> **Status:** disetujui pemilik repo sekaligus (`requirements.md`, `design.md`, dan `tasks.md`), 8 Desember 2026 (`docs/keputusan.md`).
>
> **Konteks bisnis:** pemilik Kost Umik Susi membaca hasil usaha lewat pengelola dan tidak terbiasa membaca tabel (`CLAUDE.md` bagian 1). Pengelola belum tahu pertanyaan chatbot mana yang belum terjawab, sehingga tidak tahu FAQ apa yang perlu ditambah. Jawaban chatbot belum bisa diperiksa ulang karena teksnya tidak disimpan. Spec ini menambah ringkasan bulanan siap cetak, tabel topik yang belum terjawab, dan riwayat teks jawaban chatbot yang disamarkan, serta dokumen pendukung checklist Asah (mockup, biaya dan kuota, Swagger lokal).
>
> **Persetujuan perubahan bentuk data Firestore (8 Desember 2026):** HANYA menambah field opsional `officialDataFrom` di `siteSettings/kostProfile`, field `nearestTopic` di dokumen `chatEvents` baru, dan koleksi baru `chatAnswers`. Field lama tidak diubah atau dihapus, tanpa backfill, tanpa composite index, dan security rules tetap menolak semua akses klien. Kebijakan TTL `chatAnswers.expiresAt` dijalankan ke proyek sungguhan hanya setelah pemilik repo menjawab "lanjut".
>
> **Di luar cakupan:** angka uang, pembayaran, atau pembukuan; teks pertanyaan pengunjung; data penghuni.

## Requirement 1 — Ringkasan bulanan untuk pemilik

**User story:** Sebagai pengelola, saya ingin satu halaman ringkasan per bulan yang bisa dicetak atau disimpan sebagai PDF, supaya pemilik kost bisa membaca keadaan kamar dan promosi tanpa membaca tabel.

### Acceptance Criteria

- **R1.1** WHEN pengelola dengan sesi sah dan claim admin membuka `/pengelola/ringkasan?bulan=YYYY-MM`, THE SYSTEM SHALL merender halaman di server tanpa cache dan menampilkan ringkasan bulan itu (WIB).
- **R1.2** IF `bulan` kosong, tidak berformat `YYYY-MM`, bukan bulan yang sah, atau lebih lambat dari bulan berjalan (WIB), THEN THE SYSTEM SHALL menampilkan bulan berjalan beserta keterangan bahwa bulan yang diminta tidak bisa dipakai, tanpa error 500.
- **R1.3** THE SYSTEM SHALL menampilkan jumlah kamar terisi, tersedia, dan belum terkonfirmasi di akhir bulan (untuk bulan berjalan: saat ini), dihitung dari `roomStatusEvents` dan data kamar yang sama dengan `/pengelola/indikator`, hanya untuk kamar aktif dan terverifikasi pada saat itu.
- **R1.4** THE SYSTEM SHALL menampilkan jumlah kamar masuk (status berubah dari tersedia atau belum terkonfirmasi menjadi terisi) dan kamar keluar (status berubah dari terisi menjadi tersedia atau belum terkonfirmasi) yang terjadi di bulan itu menurut `roomStatusEvents`, dengan keterangan bahwa angka ini adalah perubahan status kamar, bukan jumlah penyewa.
- **R1.5** THE SYSTEM SHALL menampilkan paling banyak tiga kamar yang paling lama kosong di akhir bulan beserta lama kosongnya dalam hari, atau kalimat bahwa tidak ada kamar kosong.
- **R1.6** THE SYSTEM SHALL menampilkan jumlah kunjungan halaman publik dan klik WhatsApp di bulan itu per sumber (`Poster QR`, `Teks bagikan`, `Tautan dibagikan pengunjung`, `Langsung`) dari `visitDays` dan `whatsappClickDays.bySource`, dengan keterangan bahwa angka itu bukan jumlah penyewa dan hanya tercatat saat JavaScript aktif.
- **R1.7** THE SYSTEM SHALL menampilkan jumlah pertanyaan chatbot di bulan itu per jenis jawaban (`chatEvents.replyType`, dengan label Indonesia dan baris "Tidak tercatat" untuk event lama tanpa jenis).
- **R1.8** THE SYSTEM SHALL mengeluarkan kamar simulasi dan event simulasi dari semua angka ringkasan.
- **R1.9** THE SYSTEM SHALL tidak menampilkan angka uang, harga, pembayaran, atau pembukuan apa pun di halaman ringkasan.
- **R1.10** THE SYSTEM SHALL menulis setiap bagian dengan angka besar dan kalimat sederhana berbahasa Indonesia (misalnya "12 kamar terisi"), tanpa tabel lebih dari dua kolom.
- **R1.11** WHEN halaman dicetak atau disimpan sebagai PDF, THE SYSTEM SHALL menyembunyikan kepala panel, navigasi bulan, dan tombol cetak, serta memuat isi dalam satu halaman A4 tegak.
- **R1.12** THE SYSTEM SHALL menyediakan tautan "Ringkasan bulanan" di dashboard `/pengelola` dan kepala panel, serta tautan bulan sebelumnya dan berikutnya (tanpa tautan ke bulan sesudah bulan berjalan).
- **R1.13** IF bulan itu tidak punya data kamar asli terverifikasi, kunjungan, klik, maupun pertanyaan chatbot, THEN THE SYSTEM SHALL menampilkan kalimat kosong yang jelas untuk tiap bagian tanpa angka `0%` palsu.
- **R1.14** IF Firestore tidak terjangkau, THEN THE SYSTEM SHALL menampilkan pesan gagal dengan tautan muat ulang, tanpa angka.
- **R1.15** WHILE data sedang dimuat, THE SYSTEM SHALL menampilkan status memuat.
- **R1.16** IF halaman diminta tanpa cookie sesi, dengan cookie palsu, atau oleh akun tanpa claim admin, THEN THE SYSTEM SHALL mengalihkan ke `/pengelola/masuk` tanpa data usaha; IF Firebase Authentication tidak terjangkau, THEN THE SYSTEM SHALL menampilkan layar "Sesi belum bisa diperiksa" tanpa menghapus cookie.

## Requirement 2 — Tanggal mulai data resmi dan masa uji coba

**User story:** Sebagai pengelola, saya ingin menandai sejak kapan data aplikasi dipakai sungguhan, supaya data dari masa uji coba tidak dibaca sebagai data usaha.

### Acceptance Criteria

- **R2.1** THE SYSTEM SHALL menambah isian opsional "Tanggal mulai data resmi" (`officialDataFrom`, tanggal `YYYY-MM-DD` atau kosong) di formulir profil kost `/pengelola/profil-kost`, divalidasi skema Zod yang sama di form dan server.
- **R2.2** IF tanggal tidak sah atau lebih lambat dari hari ini (WIB), THEN THE SYSTEM SHALL menolak penyimpanan dengan pesan yang menjelaskan apa yang harus diperbaiki.
- **R2.3** WHEN profil lama tanpa field ini dibaca, THE SYSTEM SHALL menganggapnya kosong tanpa error.
- **R2.4** WHILE tanggal mulai data resmi terisi, THE SYSTEM SHALL menandai di ringkasan bulanan bulan yang seluruhnya sebelum tanggal itu sebagai "Masa uji coba" dan bulan yang memuat tanggal itu dengan keterangan bahwa data sebelum tanggal itu adalah masa uji coba.
- **R2.5** WHILE tanggal mulai data resmi kosong, THE SYSTEM SHALL menampilkan di ringkasan ajakan mengisinya di profil kost, tanpa menandai bulan apa pun.
- **R2.6** WHEN CSV indikator diunduh (`jenis=status` atau `jenis=harian`), THE SYSTEM SHALL menambah kolom terakhir `masa_uji_coba` berisi `ya` untuk baris bertanggal sebelum tanggal mulai data resmi, `tidak` untuk sesudahnya, dan kosong bila tanggal belum diisi, tanpa mengubah kolom lain.
- **R2.7** THE SYSTEM SHALL tidak mengirim tanggal mulai data resmi ke `kost-ml`.

## Requirement 3 — Topik chatbot yang belum terjawab

**User story:** Sebagai pengelola, saya ingin melihat topik pertanyaan yang tidak bisa atau hanya sebagian bisa dijawab chatbot, supaya saya tahu FAQ apa yang perlu ditambah.

### Acceptance Criteria

- **R3.1** WHEN `kost-ml` menjawab `POST /chat`, THE SYSTEM SHALL mengembalikan `nearest_topic` dari daftar tertutup (`faq:{topik}` untuk 15 topik FAQ, `shared_facility`, `room`, `location`, `other`) atau `null`, sesuai pemetaan di `docs/api-contract.md` 4.4, termasuk saat skor kemiripan teratas di bawah ambang.
- **R3.2** THE SYSTEM SHALL tidak memasukkan teks pertanyaan, teks potongan, atau teks bebas lain ke `nearest_topic`.
- **R3.3** WHEN `kost-web` menerima jawaban `kost-ml`, THE SYSTEM SHALL menyimpan `nearestTopic` di dokumen `chatEvents` bila nilainya ada di daftar tertutup, dan `null` bila tidak ada, tidak dikenal, atau `kost-ml` tidak terjangkau.
- **R3.4** IF `kost-ml` yang menjawab masih memakai kontrak sebelum 0.22, THEN THE SYSTEM SHALL tetap menjawab pengunjung seperti biasa dan menyimpan `nearestTopic: null`.
- **R3.5** WHEN pengelola membuka `/pengelola/indikator`, THE SYSTEM SHALL menampilkan tabel 30 hari terakhir (WIB) per topik dengan kolom "Belum ada info" (`no_data`), "Terjawab sebagian" (`answer` dengan `partial: true`), dan "Dialihkan ke pengelola" (`handoff`), diurutkan dari jumlah terbanyak, dengan label topik berbahasa Indonesia dan baris "Tidak tercatat" untuk event tanpa topik.
- **R3.6** IF tidak ada jawaban `no_data`, `partial`, atau `handoff` dalam 30 hari, THEN THE SYSTEM SHALL menampilkan kalimat kosong yang jelas.
- **R3.7** THE SYSTEM SHALL menampilkan keterangan bahwa tabel tidak memuat teks pertanyaan pengunjung dan bahwa topik adalah perkiraan terdekat, bukan isi pertanyaan.
- **R3.8** THE SYSTEM SHALL menulis `nearest_topic` di akhir baris log `chat_answer` `kost-ml`, tanpa mengubah urutan token yang sudah ada.

## Requirement 4 — Riwayat jawaban layanan Gen AI

**User story:** Sebagai pengelola, saya ingin memeriksa jawaban yang diberikan chatbot, supaya saya bisa menemukan jawaban yang keliru atau kurang lengkap.

### Acceptance Criteria

- **R4.1** WHEN `POST /api/chat` menghasilkan jawaban 200 setelah kuota tercatat, THE SYSTEM SHALL menyimpan satu dokumen di koleksi `chatAnswers` berisi `text`, `replyType`, `answerPath`, `sourceIds`, `day` (WIB), `createdAt` (waktu server), dan `expiresAt` (`createdAt` + 90 hari).
- **R4.2** THE SYSTEM SHALL tidak menyimpan teks pertanyaan, riwayat, saran, `maps_url`, ID pengunjung, cookie, alamat IP, atau user agent di `chatAnswers`.
- **R4.3** WHEN menyimpan teks jawaban ke `chatAnswers`, THE SYSTEM SHALL lebih dulu mengganti teks `KOST_ADDRESS` (toleran perbedaan spasi dan huruf besar) dengan `[alamat]`; deret nomor telepon atau rekening (9 digit atau lebih, boleh dipisah spasi, titik, atau strip, termasuk awalan `+62`), alamat email, dan tautan peta atau `wa.me` dengan `[disamarkan]`; lalu memotong teks paling banyak 2.000 karakter.
- **R4.4** THE SYSTEM SHALL menyimpan `sourceIds` dari `source_ids` `kost-ml` (paling banyak 10, hanya id berpola aman), dengan `faq-NN` diganti `faq:{id dokumen}` entri FAQ yang dikirim pada urutan itu.
- **R4.5** IF request ditolak 400, 413, 422, atau 429, THEN THE SYSTEM SHALL tidak menulis `chatAnswers`.
- **R4.6** IF penyimpanan `chatAnswers` gagal, THEN THE SYSTEM SHALL tetap menjawab pengunjung dengan jawaban yang sama dan menulis log tanpa teks.
- **R4.7** WHEN pengelola dengan sesi sah membuka `/pengelola/chatbot`, THE SYSTEM SHALL menampilkan 50 jawaban terakhir (terbaru di atas) dengan tanggal dan jam WIB, jenis jawaban, jalur jawaban, sumber, dan teks tersamar, tanpa cache.
- **R4.8** IF belum ada jawaban tersimpan, THEN THE SYSTEM SHALL menampilkan kalimat kosong yang jelas; IF Firestore tidak terjangkau, THEN THE SYSTEM SHALL menampilkan pesan gagal dengan tautan muat ulang; WHILE memuat, THE SYSTEM SHALL menampilkan status memuat.
- **R4.9** IF `/pengelola/chatbot` diminta tanpa sesi sah atau claim admin, THEN THE SYSTEM SHALL mengalihkan ke `/pengelola/masuk` tanpa teks jawaban.
- **R4.10** THE SYSTEM SHALL menjaga `firestore.rules` menolak semua baca dan tulis klien pada `chatAnswers` (dibuktikan uji emulator).
- **R4.11** THE SYSTEM SHALL mendokumentasikan perintah kebijakan TTL Firestore untuk `chatAnswers.expiresAt` dan menjalankannya ke proyek sungguhan hanya setelah pemilik repo menjawab "lanjut".
- **R4.12** THE SYSTEM SHALL menampilkan di halaman `/pengelola/chatbot` keterangan bahwa pertanyaan pengunjung tidak disimpan, teks disamarkan, dan jawaban dihapus otomatis setelah sekitar 90 hari.

## Requirement 5 — Dokumen pendukung

### Acceptance Criteria

- **R5.1** WHERE berkas mockup tersedia di `F:\kost-scratch\mockup\`, THE SYSTEM SHALL menyalinnya ke `docs/mockup/` dengan keterangan tanggal dan fase yang didahuluinya (dibuat sebelum fase tampilan responsif dan widget chat, 2 Desember 2026, bukan sebelum seluruh proyek), setelah setiap gambar diperiksa tidak memuat nomor WhatsApp, alamat, atau peta asli; IF folder itu tidak ada atau ada gambar yang meragukan, THEN berkas itu tidak di-commit dan hal itu dilaporkan.
- **R5.2** THE SYSTEM SHALL menyediakan `docs/biaya-dan-kuota.md` berisi konfigurasi Cloud Run (min instance, max instance, memori) yang dibaca dari proyek, layanan Google yang dipakai, dan kuota gratis yang relevan dengan rujukan halaman resmi Google beserta tanggal akses; status peringatan anggaran ditulis "[diisi pemilik repo]" tanpa menjalankan perintah billing.
- **R5.3** THE SYSTEM SHALL menambah di `docs/menjalankan-lokal.md` langkah menjalankan `kost-ml` lokal dan membuka Swagger `/docs`, termasuk endpoint yang bisa dicoba tanpa Vertex AI (`/classify`, `/predict-price`) dan yang butuh ADC (`/chat`), diverifikasi dengan menjalankannya.
- **R5.4** THE SYSTEM SHALL memperbarui tabel checklist README bagian 8 hanya untuk butir yang kini punya bukti, dengan status jujur.

## Requirement 6 — Standar repo dan deploy

### Acceptance Criteria

- **R6.1** THE SYSTEM SHALL lulus `pip check`, `pytest` penuh, dua putaran `pipelines.chatbot_guardrails` tanpa perubahan perilaku, `tsc`, `lint`, `npm run test:all`, dan `npm run test:e2e` (termasuk `/pengelola/ringkasan` dan `/pengelola/chatbot` pada 360 px dan 1280 px serta pratinjau cetak), semuanya dengan log.
- **R6.2** WHEN di-deploy, THE SYSTEM SHALL men-deploy `kost-web` lebih dulu (menerima respons `kost-ml` lama dan baru), lalu `kost-ml`, masing-masing setelah pemeriksaan pradeploy lulus, dengan env yang sama.
- **R6.3** THE SYSTEM SHALL tetap berfungsi penuh di katalog, panel, ringkasan, dan dashboard saat `kost-ml` mati.
