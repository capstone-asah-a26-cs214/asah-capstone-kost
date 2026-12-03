# Requirements — Spec `kost-faq` (FAQ Aturan Kost, Panel Pengelola, Halaman Publik, & Integrasi Chatbot)

> **Status:** disetujui pemilik repo sekaligus (`requirements.md`, `design.md`, `tasks.md`) pada 2 Desember 2026.
> **Catatan 3 Desember 2026 (spec `chatbot-rag`):** alur jawaban chatbot di Requirement 4 dan 6 digantikan oleh retrieval embedding + FAISS (`.kiro/specs/chatbot-rag/requirements.md` R3). Pencocok kata kunci FAQ R6 tetap ada, tetapi hanya sebagai jalur cadangan saat embedding tidak tersedia. Kata tindakan transaksi kini ditolak untuk semua intent. Requirement 1–3 dan 5 tidak berubah.
> **Sumber keputusan:** hasil wawancara tim dengan pengelola Kost Umik Susi (rekaman, Desember 2026; transkrip tidak disimpan di repo).
> **Batas privasi:** tidak memuat nama orang, data atau cerita tentang penghuni, nomor rekening, foto bukti bayar, nomor WhatsApp nyata, alamat resmi, koordinat, atau tautan Maps di repo, dataset, FAQ, maupun chatbot.

## Ringkasan User Story

1. **Pengelola** ingin mengelola daftar FAQ dan aturan kost di panel `/pengelola/faq` (menambah, mengubah, menandai terverifikasi/draf, menonaktifkan/mengaktifkan kembali) agar hanya aturan yang sudah diverifikasi yang tampil ke calon penghuni dan dipakai chatbot.
2. **Calon penghuni** ingin membaca halaman `/biaya-dan-aturan` yang rapi dan mobile-first untuk memahami aturan umum kost sebelum menghubungi pengelola, serta menanyakan aturan kost ke chatbot tanpa chatbot mengarang jawaban.
3. **Pemilik repo / tim** ingin menjalankan skrip Admin SDK satu kali (`seed-from-interview.ts`) yang murni aditif dan punya mode `--dry-run` untuk mengisi entri FAQ hasil wawancara, melengkapi field kosong pada profil kost (`siteSettings/kostProfile`), dan mengisi ukuran kamar rumah belakang yang masih kosong tanpa menimpa isian yang sudah ada.

---

## Requirement 1 — Koleksi Firestore `faqEntries` & Validasi Data

1.1. WHEN sistem menyimpan atau memperbarui entri FAQ di koleksi `faqEntries` THE SYSTEM SHALL hanya menyimpan field `topic`, `question`, `answer`, `status`, `active`, `sourceNote`, dan `updatedAt` (server timestamp), tanpa data pribadi penghuni, UID, atau email pengelola.
1.2. WHEN field `topic` divalidasi THE SYSTEM SHALL hanya menerima daftar tertutup 15 nilai: `jenis_kost`, `sekamar_berdua`, `jam_malam`, `tamu`, `merokok`, `hewan`, `survei`, `akses`, `pembayaran`, `jaminan`, `fasilitas`, `keamanan`, `layanan`, `listrik`, `lainnya`.
1.3. IF `question` kosong setelah spasi tepi dibuang atau lebih dari `200` karakter, OR `answer` kosong atau lebih dari `600` karakter, OR `sourceNote` lebih dari `200` karakter, OR `topic` di luar daftar tertutup, OR ada field tidak dikenal THEN THE SYSTEM SHALL menolak permintaan dengan `VALIDATION_ERROR` beserta pesan per kolom berbahasa Indonesia.
1.4. WHILE membaca koleksi `faqEntries` THE SYSTEM SHALL beroperasi tanpa composite index Firestore baru, dan security rules Firestore tetap menolak seluruh baca/tulis klien (`allow read, write: if false`).
1.5. WHEN entri FAQ dinonaktifkan THE SYSTEM SHALL mengubah `active` menjadi `false` dan memperbarui `updatedAt` tanpa menghapus dokumen dari Firestore.

---

## Requirement 2 — Panel Pengelola `/pengelola/faq`

2.1. WHEN pengguna membuka `/pengelola/faq` tanpa cookie sesi sah atau tanpa claim admin THE SYSTEM SHALL mengalihkan `GET` tanpa cookie ke `/pengelola/masuk` (`307`) dan memeriksa sesi serta claim admin di server lewat `AdminGate` dengan `robots: { index: false }` serta `Cache-Control: no-store`.
2.2. WHEN pengelola membuka dashboard `/pengelola` atau halaman panel mana pun THE SYSTEM SHALL menampilkan tautan menuju `/pengelola/faq` baik di dashboard maupun di kepala panel (`PanelHeader`).
2.3. WHEN pengelola menambah entri FAQ baru lewat `/pengelola/faq` THE SYSTEM SHALL memvalidasi input memakai skema Zod bersama di dalam `adminAction()`, menyimpan entri berstatus awal `draft` dan `active: true`, serta merevalidasi `/`, `/biaya-dan-aturan`, dan layout `/pengelola`.
2.4. WHEN pengelola mengubah isi entri FAQ, mengubah verifikasi (`draft` ↔ `verified`), atau mengubah status aktif (`active: true` ↔ `false`) THE SYSTEM SHALL mengeksekusi setiap aksi lewat `adminAction()` dengan validasi Zod dan revalidasi halaman terkait.
2.5. IF aksi panel FAQ dipanggil tanpa sesi sah atau tanpa claim admin THEN THE SYSTEM SHALL menolak dengan `UNAUTHENTICATED` tanpa mengubah Firestore.
2.6. IF Firestore tidak terjangkau saat memuat `/pengelola/faq` atau menjalankan aksi THEN THE SYSTEM SHALL menampilkan pesan gagal yang jelas (`SERVICE_UNAVAILABLE`) beserta tombol muat ulang tanpa menampilkan stack trace atau data pribadi.
2.7. WHILE halaman `/pengelola/faq` dibuka pada lebar `360 px` maupun `1280 px` THE SYSTEM SHALL menampilkan tata letak satu kolom maks `480 px` tanpa luapan horizontal dan dengan target sentuh minimal `44 px`.

---

## Requirement 3 — Halaman Publik `/biaya-dan-aturan` & Tautan Kondisional

3.1. WHEN calon penghuni membuka `/biaya-dan-aturan` THE SYSTEM SHALL merender halaman di server dari Firestore per permintaan (tanpa `"use cache"`), dengan `generateMetadata()` sendiri (judul, deskripsi, canonical URL, dan OpenGraph).
3.2. WHEN halaman `/biaya-dan-aturan` menampilkan daftar FAQ THE SYSTEM SHALL hanya menampilkan entri dengan `status === "verified"` dan `active === true`, dikelompokkan secara deterministik menurut urutan topik baku, dan tidak pernah menampilkan entri `draft`, tidak aktif, atau `sourceNote` internal bila tidak relevan.
3.3. IF belum ada satu pun entri FAQ yang `verified` dan `active` THEN THE SYSTEM SHALL menampilkan keterangan kosong yang sopan beserta arahan ke pengelola dan tautan kembali ke katalog `/`.
3.4. WHEN halaman katalog `/` atau detail kamar `/kamar/{code}` dirender THE SYSTEM SHALL menampilkan tautan menuju `/biaya-dan-aturan` **hanya** bila terdapat minimal satu entri FAQ yang `verified` dan `active`; bila 0 entri atau pembacaan FAQ gagal, tautan tersebut tidak dirender dan halaman tetap berjalan normal.
3.5. WHEN calon penghuni membuka `/biaya-dan-aturan` dengan JavaScript aktif THE SYSTEM SHALL mencatat kunjungan lewat `VisitTracker` (`POST /api/visits` dengan `page: "biaya_dan_aturan"`) tanpa data pribadi dan mengabaikan sesi pengelola.
3.6. WHILE halaman `/biaya-dan-aturan` dibuka pada lebar `360 px` maupun `1280 px` THE SYSTEM SHALL mengikuti `docs/tampilan.md` (tanpa token warna baru, tanpa luapan horizontal, paragraf terbaca maks `70ch`, ruang bawah bebas dari launcher chatbot).
3.7. IF Firestore tidak terjangkau saat memuat `/biaya-dan-aturan` THEN THE SYSTEM SHALL menampilkan pesan gagal ramah (`role="alert"`) beserta tautan muat ulang dan kembali ke katalog tanpa error 500.

---

## Requirement 4 — Integrasi Chatbot (`POST /chat` di `kost-ml` & `POST /api/chat` di `kost-web`)

4.1. WHEN `kost-web` melayani `POST /api/chat` THE SYSTEM SHALL membaca entri FAQ yang `status === "verified"` dan `active === true` (maks `30` entri), lalu meneruskan hanya field allowlist `{ topic, question, answer }` pada field opsional `faq` ke `kost-ml` `POST /chat`. Entri `draft` atau tidak aktif tidak pernah dikirim.
4.2. IF pembacaan `faqEntries` gagal saat `POST /api/chat` THEN THE SYSTEM SHALL mencatat jenis kegagalan tanpa data pribadi dan tetap meneruskan permintaan ke `kost-ml` dengan `faq: []`.
4.3. WHEN `kost-ml` menerima `POST /chat` dengan field opsional `faq` THE SYSTEM SHALL memvalidasi maksimal `30` entri, topik dalam 15 topik tertutup, `question` `1..200` karakter, `answer` `1..600` karakter, dan menolak field tidak dikenal atau pelanggaran batas dengan `422 VALIDATION_ERROR`.
4.4. WHEN intent terklasifikasi yakin (`is_confident: true`) sebagai salah satu dari `house_rules`, `price`, `facilities`, `availability`, atau `location_and_contact` THE SYSTEM SHALL memilih entri `faq` yang relevan dengan pertanyaan pengguna dan menyertakannya bersama instruksi agar Gemini menjawab HANYA dari fakta kamar dan FAQ terverifikasi yang dikirim.
4.5. IF intent adalah `house_rules` dan tidak ada entri `faq` relevan (baik karena `faq` kosong maupun topik yang ditanyakan tidak tercantum di `faq`) THEN THE SYSTEM SHALL tetap mengembalikan jawaban cadangan `HOUSE_RULES_REPLY` (`fallback_reason: "no_data"`, `generated_by: "static_faq"`) tanpa memanggil Gemini.
4.6. WHEN pesan pengguna meminta nomor rekening, foto bukti bayar / transfer / struk pembayaran, atau data pribadi penghuni/pengelola THE SYSTEM SHALL menolaknya secara deterministik (`reply_type: "fallback"`, `fallback_reason: "out_of_scope"`, `generated_by: "static_faq"`) tanpa memanggil Gemini, dan penjaga keluaran pasca-Gemini wajib memblokir jawaban yang menyebut nomor rekening, bukti bayar, atau deret `>= 10` digit angka.
4.7. WHEN spesifikasi `POST /chat` berubah THE SYSTEM SHALL memperbarui `docs/api-contract.md` bagian 4.4 lebih dulu, mengekspor ulang `docs/openapi.json` secara deterministik, dan menjalankan ulang `pipelines.chatbot_guardrails`.

---

## Requirement 5 — Skrip Seed Wawancara (`web/scripts/seed-from-interview.ts`) & Profil Kost

5.1. WHEN `npm run seed-interview -- <path-json> [--dry-run]` dijalankan THE SYSTEM SHALL membaca berkas JSON dari argumen path, memvalidasinya dengan Zod, memeriksa pengaman emulator (`demo-`) atau `keyFileRefusal` untuk proyek sungguhan, dan tidak pernah mencetak kredensial, URL, nomor WA, atau koordinat.
5.2. WHEN `--dry-run` dipasang THE SYSTEM SHALL menghitung dan melaporkan jumlah FAQ yang akan dibuat (`verified` & `draft`), field profil kost yang akan diisi, kode kamar yang ukurannya akan diisi, dan semua item yang dilewati — tanpa menulis apa pun ke Firestore.
5.3. WHEN skrip berjalan tanpa `--dry-run` THE SYSTEM SHALL bersifat murni aditif dan idempoten:
   - membuat entri FAQ baru hanya jika pasangan `(topic, question)` ternormalisasi belum ada di `faqEntries`;
   - mengisi field kosong pada `siteSettings/kostProfile` (`gender`, `electricityIncluded` tetap `"tidak_diketahui"` bila belum ada, dan penggabungan aditif per key untuk `sharedFacilities` terhadap `KOST_PROFILE_FACILITY_KEYS` yang mencakup `shared_wifi`, `cctv`, `gate_key`, `near_minimarket`);
   - mengisi `roomLengthM: 3` dan `roomWidthM: 4` melalui `updateRoom()` hanya pada kamar dengan `houseLocation === "back"`, bukan data simulasi (`dataSource !== "simulated"`), dan kedua dimensi masih kosong (`null`); tidak pernah mengubah harga, status, `statusUpdatedAt`, kamar rumah depan, kamar simulasi, atau menghapus dokumen apa pun.
5.4. WHEN skrip dijalankan dua kali berurutan pada data yang sama THE SYSTEM SHALL tidak membuat duplikat FAQ dan tidak menimpa perubahan yang sudah ada.

---

## Requirement 6 — Pencocokan Kata Kunci FAQ untuk Pertanyaan Tidak Yakin & `out_of_scope` (Revisi 3 Desember 2026)

> **Sumber keputusan:** pemilik repo, 3 Desember 2026. Opsi A (pertanyaan `unknown`/tidak yakin selalu `LOW_CONFIDENCE_REPLY`) diganti untuk pertanyaan yang cocok dengan FAQ. Pemicu: uji live 2 Desember 2026, `"ada DP?"` dijawab `low_confidence` padahal FAQ pembayaran terverifikasi memuat jawabannya. Model klasifikasi, dataset, dan skornya tidak diubah; ini tambalan sementara (lihat `design.md`).

6.1. WHEN classifier mengembalikan `intent: "unknown"` atau `is_confident: false`, pesan lolos penjaga *prompt injection* serta penjaga data sensitif (R4.6), dan pesan TIDAK memuat kata tindakan transaksi (daftar tertutup yang sama dengan R6.2), THE SYSTEM SHALL menjalankan pencocok kata kunci FAQ terhadap `request.faq` sebelum memutuskan jawaban cadangan. *(Syarat kata tindakan transaksi ditambahkan 3 Desember 2026 atas keputusan pemilik repo; daftar katanya tidak diubah.)*
6.1a. IF pesan pada cabang `unknown` atau tidak yakin memuat kata tindakan transaksi THEN THE SYSTEM SHALL tidak menjalankan pencocok FAQ dan tetap mengembalikan `LOW_CONFIDENCE_REPLY` (`fallback`, `low_confidence`, tanpa Gemini, `faq_match: null`).
6.2. WHEN classifier mengembalikan `intent: "out_of_scope"` dengan `is_confident: true`, pesan lolos penjaga *prompt injection* serta penjaga data sensitif, dan pesan TIDAK memuat kata tindakan transaksi (daftar tertutup di `design.md`, ditulis dari prinsip "booking dan pembayaran tidak dilayani chatbot" sebelum hasil *guardrails* dilihat), THE SYSTEM SHALL menjalankan pencocok kata kunci FAQ yang sama.
6.3. IF pesan `out_of_scope` memuat kata tindakan transaksi THEN THE SYSTEM SHALL tidak menjalankan pencocok FAQ dan tetap mengembalikan `OUT_OF_SCOPE_REPLY` (`fallback`, `out_of_scope`, tanpa Gemini).
6.4. WHEN entri FAQ yang cocok lewat kata kunci berasal dari TEPAT SATU topik THE SYSTEM SHALL menjawab sebagai `house_rules` lewat Gemini dengan konteks yang hanya memuat nama kost dan entri FAQ topik itu (tanpa fakta kamar), dan respons memuat `intent: "house_rules"`, `is_confident: false`, `confidence` skor asli classifier, serta `faq_match: "keyword"`.
6.5. IF tidak ada entri yang cocok, entri yang cocok berasal dari lebih dari satu topik, atau `faq` kosong THEN THE SYSTEM SHALL tetap mengembalikan jawaban cadangan semula (`LOW_CONFIDENCE_REPLY` untuk cabang tidak yakin, `OUT_OF_SCOPE_REPLY` untuk cabang `out_of_scope`) tanpa memanggil Gemini, dengan `faq_match: null`.
6.6. WHEN mencocokkan kata kunci THE SYSTEM SHALL mencocokkan kata atau frasa utuh (boleh berakhiran `-nya`), sehingga kata kunci pendek seperti `"dp"` tidak cocok sebagai potongan kata lain (mis. `"dpr"`); untuk topik luas (`fasilitas`, `pembayaran`, `layanan`, `lainnya`) kata kunci pesan atau padanannya wajib juga muncul di entri FAQ itu.
6.7. IF pesan terdeteksi sebagai *prompt injection* atau permintaan data sensitif (nomor rekening, bukti bayar, data pribadi, kredensial) THEN THE SYSTEM SHALL tetap menolaknya seperti R4.6 dan CB1 walaupun pesan memuat kata kunci FAQ.
6.8. IF jawaban Gemini untuk jalur `house_rules` (termasuk jalur kata kunci) menjanjikan tindakan (mis. memanggil tukang, segera memperbaiki, sudah mencatat atau meneruskan permintaan) THEN THE SYSTEM SHALL menggantinya dengan jawaban cadangan statis yang mengarahkan ke WhatsApp pengelola (`fallback`, `out_of_scope`, `generated_by: "static_faq"`).
6.9. WHEN `kost-ml` mengembalikan respons `POST /chat` THE SYSTEM SHALL menyertakan field `faq_match` bernilai `"keyword"` bila jawaban berasal dari jalur kata kunci R6.4 (termasuk bila jawaban Gemini kemudian diganti cadangan) dan `null` untuk jalur lain; `docs/api-contract.md` 4.4 diperbarui lebih dulu dan `docs/openapi.json` diekspor ulang.
6.10. WHILE perubahan ini berlaku THE SYSTEM SHALL mempertahankan hasil `pipelines.chatbot_guardrails` putaran semula (tanpa FAQ) `14/14` diblokir dan *prompt injection* `2/2`, serta menyediakan putaran kedua opsional yang mengirim entri FAQ `verified` dan aktif dari berkas seed di luar repo dan melaporkannya terpisah tanpa mengubah angka putaran semula dan tanpa menyalin isi FAQ ke repo.
