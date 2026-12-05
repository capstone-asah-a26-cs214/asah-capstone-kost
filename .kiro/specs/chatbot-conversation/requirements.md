# Requirements — Spec `chatbot-conversation` (Gaya Percakapan Chatbot)

> **Status:** disetujui pemilik repo sekaligus (`requirements.md`, `design.md`, `tasks.md`) pada 3 Desember 2026 (`docs/keputusan.md`, baris "Gaya percakapan chatbot dan jenis tanggapan", "Warmup chat membaca Firestore tanpa cache", dan "Urutan deploy kontrak 0.11").
> **Alasan:** chatbot harus terasa selalu menanggapi, seperti asisten layanan pelanggan. Sapaan seperti "halo" sekarang dijawab "hubungi pengelola".
> **Hubungan dengan spec lain:**
> - Memperluas alur `POST /chat` dari `chatbot-rag` Requirement 3. Penjaga yang ada (*prompt injection*, data sensitif, transaksi, rekening, janji tindakan) tetap paling depan dan tidak dilonggarkan.
> - Menggantikan 4 pil cepat statis widget (`model-service-chatbot`) dan perilaku warmup 204 tanpa Firestore (`project-foundation` R14.2–14.3).
> - Kontrak `docs/api-contract.md` 0.11: bagian 2.2, 2.3, 4.4, dan 4.4a.
> **Batas privasi:** riwayat percakapan hanya hidup di memori tab browser. Riwayat tidak disimpan di server, tidak ditulis ke log, dan tidak masuk `chatEvents`.
> **Putaran 2 (keputusan pemilik repo, 3 Desember 2026, `docs/keputusan.md` baris "Putaran 2 chatbot-conversation"):** R1.3, R1.6, R3.3, R3.5, R4.2, R4.6, dan R5.8 diubah; R1.9, R4.7–4.9, dan Requirement 10 ditambahkan. Kontrak naik ke 0.12. Pemotongan basis pengetahuan diubah di `chatbot-rag` R1.8–R1.10.
> **Putaran 3 (keputusan pemilik repo, 3 Desember 2026, `docs/keputusan.md` baris "Putaran 3 chatbot"):** R4.9 dilonggarkan (lihat R11.4); Requirement 11 (penilai relevansi Gemini), 12 (saran tidak mengulang), dan 13 (galat embedding) ditambahkan. Kontrak naik ke 0.13 tanpa perubahan bentuk. Kalibrasi ulang ambang ada di `chatbot-rag` R5.13–R5.15.
> **Uji independen pemilik repo (keputusan pemilik repo, 3 Desember 2026, `docs/keputusan.md` baris "Lokasi dan daftar fasilitas di chatbot"):** "fasilitas apa saja" dan "kostnya dimana" tidak terjawab di live. R1.1, R1.8, dan R11.7 diubah; Requirement 14 (lokasi) dan 15 (daftar fasilitas yang tercatat) ditambahkan. Kontrak naik ke 0.15. Potongan baru ada di `chatbot-rag` R1.11–R1.12.

## Ringkasan user story

1. **Calon penghuni** ingin sapaan dan ucapan terima kasih dijawab ramah, dan ingin ditawari pertanyaan yang bisa langsung diketuk.
2. **Calon penghuni** ingin bisa bertanya lanjutan ("yang AC?") tanpa mengulang pertanyaan sebelumnya.
3. **Pengelola** ingin chatbot tetap jujur saat datanya tidak ada, tidak menawarkan topik yang belum ada datanya, dan hanya mengarahkan ke WhatsApp saat memang perlu.

---

## Requirement 1 — Jenis tanggapan

1.1. THE SYSTEM SHALL mengisi `reply_type` setiap jawaban `POST /chat` dengan salah satu dari `greeting`, `thanks`, `smalltalk`, `answer`, `clarify`, `no_data`, `out_of_scope`, `handoff`, `fallback`, atau `location` (Requirement 14).

1.2. WHEN jawaban bertipe `greeting`, `thanks`, atau `smalltalk` THE SYSTEM SHALL memakai template ramah berbahasa Indonesia santai-sopan yang menawarkan bantuan, tanpa memanggil Gemini, tanpa menyebut WhatsApp, dan tanpa tombol WhatsApp di widget.

1.3. WHEN Gemini menjawab dari potongan retrieval atau jalur kata kunci FAQ THE SYSTEM SHALL mengisi `reply_type: "answer"` dan menyertakan saran pertanyaan lanjutan. Instruksi sistem dan contoh *few-shot* tidak menyuruh Gemini menyebut WhatsApp, tombol WhatsApp, atau arahan menghubungi pengelola; jawaban ditutup dengan tawaran bantuan lanjutan. Arahan ke pengelola hanya lewat `no_data`, `handoff`, dan `fallback`. (Putaran 2.)

1.4. WHEN pertanyaan yakin `ambiguous_or_general` tidak punya potongan di atas ambang THE SYSTEM SHALL menjawab `clarify`: pertanyaan balik yang menyebut pilihan dari saran.

1.5. WHEN data untuk menjawab tidak ada THE SYSTEM SHALL menjawab `no_data` dengan teks yang diawali "Info soal itu belum ada di sini, kak.", menawarkan topik yang memang ada datanya, dan menampilkan WhatsApp sebagai salah satu pilihan, bukan satu-satunya.

1.6. WHEN pertanyaan di luar cakupan (classifier yakin `out_of_scope`, atau skor kemiripan teratas di bawah ambang bawah; Requirement 10), berisi *prompt injection*, atau meminta kredensial atau data pribadi THE SYSTEM SHALL menjawab `out_of_scope`: penolakan sopan ("aku cuma bisa bantu soal ..."), lalu tawaran topik. Teksnya berbeda dari teks `no_data`, dan widget tidak menampilkan tombol WhatsApp.

1.7. WHEN Gemini timeout, kuota habis, error, atau jawabannya diganti penjaga keluaran THE SYSTEM SHALL menjawab `fallback` dengan arahan WhatsApp seperti sebelumnya.

1.8. THE SYSTEM SHALL mengisi `fallback_reason` untuk `no_data`, `out_of_scope`, dan `fallback`; boleh mengisinya untuk `handoff` dengan alasan dasarnya; dan mengosongkannya (`null`) untuk jenis lain, termasuk `location`.

1.9. THE SYSTEM SHALL menampilkan tautan kecil "Chat pengelola" di kepala panel chat setiap saat, berupa tautan WhatsApp dengan pesan template umum tanpa tautan kamar yang masih bisa diedit dan tidak terkirim otomatis. Klik tautan ini tidak dicatat, sama dengan tautan "Tanya pengelola" di katalog. IF nomor WhatsApp tidak dikonfigurasi THEN THE SYSTEM SHALL tidak menampilkan tautan itu. (Putaran 2.)

## Requirement 2 — Obrolan ringan

2.1. WHEN seluruh pesan, setelah huruf kecil, tanda baca, emoji, dan sapaan panggilan ("kak", "min", "bu", dan sejenisnya) dibuang, hanya terdiri dari token sapaan, terima kasih, atau basa-basi THE SYSTEM SHALL menjawab `greeting`, `thanks`, atau `smalltalk` sebelum classifier dijalankan.

2.2. THE SYSTEM SHALL menulis daftar token obrolan ringan dari prinsip (sapaan waktu, salam, ucapan terima kasih, persetujuan singkat, pertanyaan identitas bot), bukan dari set uji.

2.3. IF pesan memuat kata lain di luar daftar, misalnya "halo, harga kamar berapa?" THEN THE SYSTEM SHALL tidak memperlakukannya sebagai obrolan ringan dan meneruskannya ke alur biasa.

2.4. IF riwayat memuat *prompt injection* THEN THE SYSTEM SHALL tetap menolak (`out_of_scope`), walaupun pesan baru hanya sapaan.

## Requirement 3 — Handoff

3.1. WHEN pengunjung meminta bicara dengan pengelola THE SYSTEM SHALL menjawab `handoff`.

3.2. WHEN pesan memuat kata tindakan transaksi, booking, pembayaran, nomor rekening, bank, atau bukti bayar THE SYSTEM SHALL menjawab `handoff` tanpa Gemini. Pola penjaga yang ada tidak diubah.

3.3. WHEN tanggapan akan menjadi `no_data` THE SYSTEM SHALL membaca jawaban asisten di riwayat mundur dari yang terakhir: melewati `out_of_scope`, `greeting`, `thanks`, dan `smalltalk`; berhenti pada `answer`, `clarify`, `handoff`, atau `fallback`. IF `no_data` ditemukan sebelum berhenti THEN THE SYSTEM SHALL menjawab `handoff` (dua kali `no_data` berturut-turut) dengan `fallback_reason: "no_data"`. Jenis jawaban asisten dibaca dari kalimat pembuka tetap; teks lain dianggap `answer`. Berhenti pada `fallback` adalah [turunan]: jawaban `fallback` sudah menampilkan WhatsApp menonjol. (Putaran 2, menggantikan aturan "kegagalan kedua `no_data` atau `out_of_scope`".)

3.3a. THE SYSTEM SHALL tidak pernah mengubah `out_of_scope` menjadi `handoff`, dan tidak menghitung `out_of_scope` sebagai kegagalan. (Putaran 2.)

3.4. WHEN jawaban bertipe `handoff` THE SYSTEM SHALL menonjolkan tombol WhatsApp di widget.

3.5. IF di antara dua `no_data` ada jawaban `answer`, `clarify`, `handoff`, `fallback`, atau `location` THEN THE SYSTEM SHALL tidak menjawab `handoff`; hitungan mulai lagi. Contoh: no_data → out_of_scope → no_data menjadi `handoff`; no_data → thanks → no_data menjadi `handoff`; no_data → answer → no_data tetap `no_data`. (Putaran 2.)

## Requirement 4 — Saran pertanyaan

4.1. THE SYSTEM SHALL menyertakan `suggestions` (0 sampai 4 teks, masing-masing 1 sampai 40 karakter) di setiap jawaban `POST /chat`.

4.2. THE SYSTEM SHALL memilih saran hanya dari topik yang ada datanya di `rooms`, `faq`, dan `profile` permintaan itu. Teks pil adalah pertanyaan FAQ terverifikasi apa adanya (paling banyak 40 karakter) atau pertanyaan yang dibentuk dari data yang ada (misalnya "Ada parkir motor?"), bukan label generik seperti "Cara pembayaran sewa". (Putaran 2.)

4.3. IF kurang dari 2 topik punya data THEN THE SYSTEM SHALL mengirim 0 atau 1 saran saja, tanpa mengarang topik.

4.4. THE SYSTEM SHALL tidak menawarkan "Lokasi kost", karena alamat tidak masuk basis pengetahuan (`chatbot-rag` R1.5).

4.5. WHEN jawaban baru memakai potongan dari sebuah topik THE SYSTEM SHALL tidak menawarkan topik itu lagi di saran jawaban yang sama, dan tidak menawarkan teks yang sama dengan pertanyaan terbaru pengunjung.

4.6. WHEN widget menampilkan jawaban asisten terakhir THE SYSTEM SHALL menampilkan sarannya sebagai pil yang bisa diketuk. Mengetuk pil mengirim teks pil sebagai pesan. Pil statis lama tidak dipakai lagi.

4.7. THE SYSTEM SHALL mengikat setiap pil ke potongan sumbernya (FAQ `faq-NN`, ringkasan kamar, fasilitas, atau profil). WHEN pesan, setelah normalisasi, sama persis dengan pil yang dihasilkan dari data permintaan yang sama THE SYSTEM SHALL menjawab dari potongan sumber pil itu tanpa ambang kemiripan dan tanpa embedding, setelah penjaga deterministik berjalan. (Putaran 2.)

4.8. IF teks pil, bila dikirim sebagai pesan tanpa riwayat, akan ditahan penjaga deterministik (misalnya pertanyaan FAQ yang memuat kata booking atau DP) THEN THE SYSTEM SHALL tidak menawarkan pil itu. (Putaran 2.)

4.9. THE SYSTEM SHALL memenuhi invarian yang diuji: setiap pil yang bisa dihasilkan, bila dikirim sebagai pesan dengan basis pengetahuan yang sama, menghasilkan `reply_type: "answer"` (dengan Gemini yang berhasil). (Putaran 2.) Putaran 3: invarian ini diuji dengan Gemini tiruan yang menilai `answerable: true`. Dengan Gemini sungguhan, pil yang ditolak penilai dilaporkan di evaluasi beserta sumbernya, dan aturan pembuatan pil tidak ditambal berdasarkan set test (R11.4).

## Requirement 5 — Ingatan percakapan

5.1. WHEN pengunjung mengirim pesan THE SYSTEM SHALL mengirim paling banyak 6 entri riwayat terakhir, masing-masing dipangkas 500 karakter, dari memori tab.

5.2. IF `history` lebih dari 6 entri atau sebuah entri lebih dari 500 karakter THEN THE SYSTEM SHALL menolak dengan `422 VALIDATION_ERROR`, di `kost-web` maupun `kost-ml`.

5.3. THE SYSTEM SHALL tidak menyimpan riwayat di server, di log, maupun di `chatEvents`, dan tidak di `localStorage` atau `sessionStorage`. Riwayat hilang saat tab ditutup.

5.4. WHEN pesan baru adalah pertanyaan lanjutan (paling banyak 4 kata dan diawali penanda seperti "yang", "kalau", "terus") THE SYSTEM SHALL mencari potongan dengan pertanyaan pengunjung sebelumnya yang dipakai, digabung dengan pesan baru.

5.5. THE SYSTEM SHALL menyertakan pertanyaan pengunjung sebelumnya yang dipakai ke prompt Gemini sebagai konteks tidak tepercaya.

5.6. THE SYSTEM SHALL menjalankan penjaga *prompt injection* pada pesan baru dan setiap entri riwayat, baik `user` maupun `assistant`.

5.7. THE SYSTEM SHALL tidak memakai entri `user` riwayat yang memuat kata transaksi, permintaan data sensitif, atau hanya obrolan ringan.

5.8. THE SYSTEM SHALL tidak mengirim entri `assistant` riwayat ke Gemini atau ke embedding. Entri itu hanya dibaca kalimat pembukanya untuk Requirement 3.3 (jenis jawaban asisten).

## Requirement 6 — Warmup dan pil awal

6.1. WHEN widget dibuka THE SYSTEM SHALL langsung menampilkan sapaan, lalu menampilkan pil awal setelah warmup selesai, dengan status memuat yang tidak menggeser tata letak.

6.2. WHEN `POST /api/chat/warmup` dipanggil tanpa cookie `chat_warmup` THE SYSTEM SHALL membaca kamar publik (tanpa data simulasi), FAQ terverifikasi dan aktif, serta profil kost tanpa cache, memanggil `POST /chat/suggestions`, lalu menjawab 200 berisi `suggestions` dan memasang cookie `chat_warmup` 30 detik.

6.3. WHILE cookie `chat_warmup` masih berlaku THE SYSTEM SHALL menjawab `suggestions: []` tanpa membaca Firestore dan tanpa memanggil `kost-ml`.

6.4. THE SYSTEM SHALL memanggil warmup paling banyak sekali per 30 detik per tab, dan memakai ulang saran terakhir dari memori tab.

6.5. IF `kost-ml` tidak terjangkau, menjawab 404, melewati `ML_TIMEOUT_SECONDS`, `ML_BASE_URL` kosong, atau Firestore tidak terjangkau THEN THE SYSTEM SHALL menjawab 200 dengan `suggestions: []`, dan widget hanya menampilkan sapaan.

6.6. THE SYSTEM SHALL memakai satu fungsi pemilihan topik untuk `suggestions` di `POST /chat` dan `POST /chat/suggestions`.

6.7. Warmup tidak memotong kuota pesan dan tidak memanggil Gemini atau embedding.

## Requirement 7 — Log dan metadata

7.1. WHEN `kost-ml` menjawab `POST /chat` THE SYSTEM SHALL menulis satu baris log `chat_answer` yang memuat id potongan yang terambil (id FAQ `faq-NN`, kode kamar, `profile`, `summary-...`), jumlah saran, jumlah entri riwayat, apakah pesan dianggap lanjutan, skor kemiripan teratas (2 desimal), dan apakah pesan dijawab sebagai pil (Putaran 2), tanpa teks pesan, riwayat, potongan, atau jawaban.

7.2. WHEN `kost-web` mencatat `chatEvents` THE SYSTEM SHALL menambah `replyType` sebagai metadata, tanpa riwayat.

## Requirement 8 — Evaluasi

8.1. THE SYSTEM SHALL menyediakan set percakapan uji berlabel "dibuat tim untuk uji percakapan" (sapaan, terima kasih, lanjutan, di luar topik, tanpa data, handoff beruntun), terpisah dari set RAG dan *guardrails*. Label harapan ditulis sebelum dijalankan.

8.2. WHEN `python -m pipelines.chat_conversation_evaluation` dijalankan THE SYSTEM SHALL menjalankan percakapan berurutan dengan riwayat seperti widget dan menulis, per kategori dan per `reply_type`, berapa jawaban yang sesuai harapan. Pipeline juga memeriksa, untuk setiap pil yang bisa dihasilkan, `reply_type` saat pil diketuk dan apakah retrieval biasa (tanpa pengikatan pil) juga mengambil sumbernya.

8.3. THE SYSTEM SHALL menjalankan ulang evaluasi RAG dan kedua putaran *guardrails*, lalu melaporkan perubahannya apa adanya, tanpa mengubah set atau teks saran demi skor.

8.4. IF batas 2.000 panggilan embedding per run terlampaui THEN THE SYSTEM SHALL berhenti dan melaporkan jumlah panggilan sebenarnya.

## Requirement 9 — Dokumentasi dan deploy

9.1. THE SYSTEM SHALL memperbarui kontrak, `docs/openapi.json`, kamus data, README, dan catatan uji.

9.2. WHEN gerbang uji lulus THE SYSTEM SHALL men-deploy `kost-web` lebih dulu, lalu `kost-ml`, dengan env yang sama. Rollback dilakukan dalam urutan terbalik.

9.3. IF `kost-ml` yang menjawab memakai kontrak sebelum 0.11 THEN `kost-web` SHALL memetakan nilai lama dan tetap menjawab.

## Requirement 10 — Dua ambang kemiripan (Putaran 2)

10.1. WHEN retrieval berjalan tanpa potongan di atas ambang jawab (`min_similarity`) AND skor kemiripan teratas di bawah ambang bawah (`out_of_scope_below`) THE SYSTEM SHALL menjawab `out_of_scope` (tolak sopan, tawarkan topik).

10.2. WHEN retrieval berjalan tanpa potongan di atas ambang jawab AND skor teratas sama dengan atau di atas ambang bawah THE SYSTEM SHALL menjawab `no_data`, kecuali classifier yakin `ambiguous_or_general` (`clarify`) atau yakin `out_of_scope` (`out_of_scope`).

10.3. THE SYSTEM SHALL memilih ambang bawah HANYA dari set dev evaluasi RAG, dengan contoh di luar topik berlabel `off_topic`, dan melaporkan hasilnya pada set test.

10.4. IF retrieval mati, gagal, atau artifact konfigurasi tidak memuat `out_of_scope_below` THEN THE SYSTEM SHALL memakai aturan lama: `out_of_scope` hanya dari classifier yang yakin.

10.5. IF ambang bawah di konfigurasi lebih besar dari ambang jawab THEN THE SYSTEM SHALL menganggap konfigurasi tidak valid dan retrieval mati, seperti konfigurasi rusak lainnya.

## Requirement 11 — Penilai relevansi oleh Gemini (Putaran 3)

11.1. WHEN `POST /chat` memanggil Gemini lewat jalur retrieval (termasuk pil) THE SYSTEM SHALL meminta keluaran terstruktur dengan skema JSON `{answerable: boolean, reply: string}` lewat `google-genai`, dalam satu panggilan yang sama dengan panggilan jawaban. Jumlah panggilan Gemini per pesan tidak bertambah.

11.2. WHEN `answerable` bernilai `true` dan `reply` tidak kosong THE SYSTEM SHALL menjawab `answer` dengan `reply`, setelah penjaga keluaran yang ada (`chatbot-rag` R3.7) berjalan.

11.3. IF `answerable` bernilai `false`, keluaran bukan JSON yang sah, ada field yang hilang atau bertipe salah, atau `reply` kosong padahal `answerable` bernilai `true` THEN THE SYSTEM SHALL menjawab `no_data` dengan template `no_data` (Requirement 1.5), dan jawaban itu ikut hitungan handoff (Requirement 3.3).

11.4. IF pesan dijawab sebagai pil (R4.7) AND penilai menolak (11.3) THEN THE SYSTEM SHALL menjawab `no_data` dengan template pil tersendiri yang diawali kalimat pembuka tetap; jawaban itu tidak pernah menjadi `handoff` dan dilewati saat menghitung mundur (R3.3), karena kesalahannya ada di pil, bukan di pengunjung. THE SYSTEM SHALL menulis baris log `chat_pill_anomaly` berisi kunci pil dan id potongan, tanpa teks.

11.5. WHEN Gemini timeout, kuota habis, atau galat penyedia THE SYSTEM SHALL tetap menjawab `fallback` (Requirement 1.7), bukan `no_data`.

11.6. WHILE jawaban dibuat lewat jalur kata kunci FAQ (embedding mati atau gagal) THE SYSTEM SHALL tetap meminta keluaran teks biasa tanpa penilai.

11.7. THE SYSTEM SHALL menyusun instruksi sistem dengan aturan: jawab hanya hal yang ditanya; jangan menyiratkan bahwa potongan adalah daftar lengkap (misalnya "yang tercatat hanya", "satu-satunya"), kecuali dengan pembuka "yang tercatat di katalog" untuk pertanyaan "apa saja" (Requirement 15); jangan pernah menyatakan sebuah fasilitas tidak ada, karena bisa saja belum diisi; dan pada jalur retrieval, isi `answerable: false` bila potongan tidak menyebut hal yang ditanya. (Diubah 3 Desember 2026, uji independen pemilik repo.)

11.8. THE SYSTEM SHALL mencatat hasil penilai di log `chat_answer` sebagai `judge=answerable|not_answerable|invalid|-`, tanpa teks.

## Requirement 12 — Saran tidak mengulang (Putaran 3)

12.1. THE SYSTEM SHALL tidak menawarkan pil yang teksnya, setelah normalisasi, sama dengan pesan pengunjung mana pun di riwayat atau pesan terbaru.

12.2. THE SYSTEM SHALL tidak menawarkan pil yang sumbernya sudah dijawab di percakapan ini. Sumber yang sudah dijawab adalah:
- potongan sumber pil yang teksnya sama dengan pesan pengunjung di riwayat;
- potongan di atas ambang jawab untuk paling banyak 3 pertanyaan pengunjung sebelumnya (pertanyaan yang sama dengan R5.7), yang di-embed dalam request embedding yang sama dengan query pesan ini, sehingga jumlah request embedding per pesan tidak bertambah.

12.3. WHEN jawaban asisten sesudah sebuah pertanyaan sebelumnya berjenis `no_data`, `no_data` pil, atau `out_of_scope` THE SYSTEM SHALL tidak menghitung sumber pertanyaan itu sebagai sudah dijawab. [turunan]

12.4. WHEN pesan dijawab sebagai pil (tanpa embedding) THE SYSTEM SHALL hanya memakai 12.1 dan butir pertama 12.2; tidak ada request embedding tambahan.

12.5. WHEN penilai menolak (11.3, 11.4) THE SYSTEM SHALL tidak membuang topik potongan giliran ini dari saran, karena potongan itu tidak menjawab.

12.6. IF embedding gagal THEN THE SYSTEM SHALL tetap memilih saran dengan 12.1 dan butir pertama 12.2.

## Requirement 13 — Galat embedding (Putaran 3)

13.1. IF panggilan embedding gagal karena 429 (`RESOURCE_EXHAUSTED`) atau timeout THEN THE SYSTEM SHALL memakai jalur kata kunci FAQ dan tidak pernah membalas `500`. Perilaku ini diuji dengan `VertexAIEmbedder` asli yang klien `google-genai`-nya diganti tiruan.

13.2. THE SYSTEM SHALL melaporkan batas kuota per menit `gemini-embedding-001` di `asia-southeast1` untuk proyek ini dari pembacaan baca-saja, tanpa mencetak nomor proyek.

## Requirement 14 — Lokasi kost (uji independen pemilik repo)

Keputusan pemilik repo (3 Desember 2026): alamat kost adalah informasi publik yang sudah tampil di katalog dan halaman kamar, jadi pertanyaan lokasi dijawab dengan alamat itu, tanpa mengirim alamat ke Gemini.

14.1. WHEN pesan cocok dengan kata kunci lokasi (misalnya "alamat", "lokasi", "letak", "maps", "peta", "share loc", atau "kost/kos/tempat ... di mana") THE SYSTEM SHALL menjawab `reply_type: "location"` setelah penjaga *prompt injection*, privasi, transaksi, handoff, dan kode kamar tak dikenal, tanpa panggilan embedding dan tanpa Gemini.

14.2. WHEN hasil retrieval teratas adalah potongan `profile:location` (`chatbot-rag` R1.11) THE SYSTEM SHALL menjawab `location` tanpa Gemini. WHEN potongan itu terambil tetapi bukan yang teratas THE SYSTEM SHALL membuangnya dari konteks Gemini.

14.3. THE SYSTEM SHALL tidak menganggap frasa survei atau layanan ("cek lokasi", "lihat lokasi", "ke lokasi", "di lokasi", "survei") sebagai pertanyaan lokasi. Permintaan "alamat rumah pribadi" tetap dijawab penjaga privasi (`out_of_scope`), karena penjaga itu berjalan lebih dulu.

14.4. WHEN `kost-web` menerima `location` dari `kost-ml` THE SYSTEM SHALL menyusun teks jawaban saat request dari `KOST_ADDRESS`, kampus terdekat dan jaraknya dari profil kost bila ada, dan mengisi `maps_url` dari `KOST_MAPS_URL` (atau dari titik peta bila URL tidak ada), lalu widget menampilkan tombol "Buka di Google Maps" yang membuka tab baru.

14.5. IF URL peta maupun titik peta tidak dikonfigurasi THEN THE SYSTEM SHALL tetap menjawab dengan alamat, tanpa tombol peta.

14.6. THE SYSTEM SHALL tidak pernah mengirim alamat ke Gemini, menuliskannya ke log `kost-ml` atau `kost-web`, ke `chatEvents`, atau ke repo. `chatEvents` hanya mencatat `replyType: "location"`. `kost-ml` hanya mengirim teks templat tanpa alamat.

14.7. THE SYSTEM SHALL tidak menampilkan tombol WhatsApp di widget untuk `location`, dan `location` menghentikan hitungan `no_data` beruntun seperti `answer` (Requirement 3.3).

14.8. (Uji independen #2, 4 Desember 2026) THE SYSTEM SHALL mencocokkan kata kunci lokasi pada teks yang sudah dinormalisasi (`normalize_question_text`) dan sudah dibuang token isiannya (sapaan dan partikel seperti "ya", "kak", "sih", "dong", "deh", "nih", "min", "gan", "kah"), sehingga "dimana ya kak kostnya" sama dengan "dimana kostnya". Variasi ditulis dari prinsip: "di mana", "dimana", "dmn", "lokasi", "alamat", "letak"/"letaknya", "posisi", "arah ke", "rute ke".

14.9. THE SYSTEM SHALL tidak menganggap pertanyaan akses jalan ("jalan ke kost bisa dilewati mobil?") sebagai pertanyaan lokasi; pertanyaan itu tetap dijawab dari FAQ akses.

## Requirement 15 — Daftar fasilitas yang tercatat (uji independen pemilik repo)

15.1. THE SYSTEM SHALL membuat satu potongan ringkasan fasilitas (`chatbot-rag` R1.12) berisi fasilitas yang ada di semua kamar publik, fasilitas yang ada di sebagian kamar, dan fasilitas bersama dari profil kost.

15.2. WHEN pertanyaan berbentuk "apa saja" (misalnya "fasilitas apa saja") THE SYSTEM SHALL mengizinkan Gemini menjawab dengan daftar yang tercatat, diawali "yang tercatat di katalog", tanpa menyatakan fasilitas lain tidak ada.

15.3. WHEN daftar yang tercatat di potongan menjawab pertanyaan "apa saja" THE SYSTEM SHALL meminta penilai mengisi `answerable: true` (sejak R18: `"full"`).

15.4. THE SYSTEM SHALL mengukur perubahan ini dengan set uji terpisah berlabel "uji independen pemilik repo" (`data/eval/uji-independen-pemilik/questions.csv`) yang memuat pertanyaan asli pemilik, parafrasa, dan kontrol bukan lokasi, dijalankan sebelum dan sesudah perubahan dengan Gemini sungguhan. Set ini terpisah dari set RAG dan set percakapan.

## Requirement 16 — Rekomendasi hanya kamar tersedia (uji independen pemilik repo #2)

Keputusan pemilik repo (4 Desember 2026), aturan keras `CLAUDE.md` bagian 7. Pada uji live, pertanyaan "Budget 700k, non-AC buat 1 orang ada nggak?" dijawab dengan kamar yang sudah terisi.

16.1. THE SYSTEM SHALL tidak pernah menawarkan atau merekomendasikan kamar berstatus terisi atau belum terkonfirmasi (termasuk status simulasi) sebagai pilihan.

16.2. WHEN pengunjung bertanya langsung tentang kamar tertentu (kode kamarnya disebut) atau justru menanyakan kamar yang terisi THE SYSTEM SHALL boleh menyebut kamar itu, selalu bersama statusnya.

16.3. WHEN jawaban berasal dari jalur hitung kamar (Requirement 17) THE SYSTEM SHALL memeriksa setiap kode kamar yang disebut di jawaban Gemini. IF ada kode kamar yang tidak berstatus tersedia terkonfirmasi THEN THE SYSTEM SHALL mengganti jawaban itu dengan jawaban cadangan (`reply_type: "fallback"`, `fallback_reason: "provider_error"`) dan menulis log `output_guard_status` tanpa teks.

16.4. THE SYSTEM SHALL mengisi `room_codes` jawaban jalur hitung hanya dengan kode yang disebut di jawaban, atau bila tidak ada, dengan kamar hasil hitungan (semuanya tersedia).

16.5. (Keputusan pemilik repo, 4 Desember 2026, setelah uji live #2: "kamar mana yang ada parkir" dan set #1 K02 menyebut kamar terisi tanpa status.) THE SYSTEM SHALL menerapkan R16.1 di semua jalur yang menyebut kamar: hitung, pil, retrieval, dan kata kunci. Kamar terisi atau belum terkonfirmasi tidak disebut kodenya; yang disebut cukup jumlahnya, misalnya "18 kamar lain dengan fasilitas yang sama sedang terisi".

16.6. THE SYSTEM SHALL menulis potongan ringkasan kamar (ketersediaan, AC, harga, dan fasilitas per kamar) dengan kode kamar tersedia saja, ditambah jumlah kamar terisi dan belum terkonfirmasi, dan hanya mengirim fakta kamar tersedia ke Gemini, kecuali kamar yang ditanya langsung (R16.7).

16.7. WHEN pesan pengunjung menyebut kode kamar yang dikenal, atau pesan pengguna sebelumnya menyebutnya dan pertanyaan ini lanjutannya (R5.4), THE SYSTEM SHALL mengirim fakta kamar itu ke Gemini beserta statusnya, walaupun potongannya tidak terambil retrieval, dan jawaban yang menyebut kamar itu wajib menyebut statusnya. (Diubah 4 Desember 2026: bila Gemini tidak menyebut status, `kost-ml` menambahkan kalimat status, R24.)

16.8. WHEN tidak ada kamar tersedia yang cocok dengan yang ditanyakan THE SYSTEM SHALL menyatakan bahwa belum ada kamar tersedia yang cocok, tanpa menyebut kode kamar yang tidak tersedia.

16.9. IF jawaban Gemini di jalur mana pun menyebut kode kamar yang tidak tersedia terkonfirmasi dan tidak ditanya langsung (R16.7) THEN THE SYSTEM SHALL mengganti jawaban itu dengan jawaban cadangan (`fallback`, `provider_error`) dan menulis log `output_guard_status` tanpa teks. (Diubah 4 Desember 2026, keputusan pemilik repo: kamar yang ditanya langsung tanpa kata status tidak lagi diganti cadangan; `kost-ml` menambahkan kalimat status, R24.)

16.10. THE SYSTEM SHALL mengisi `room_codes` di semua jalur hanya dengan kamar tersedia terkonfirmasi atau kamar yang ditanya langsung.

## Requirement 19 — Fasilitas bersama bukan fasilitas kamar (keputusan pemilik repo, 4 Desember 2026)

Pengelola mencatat "Parkir" dan "Parki" sebagai fasilitas per kamar, padahal parkir motor sudah tercatat di profil kost sebagai fasilitas bersama. Akibatnya "kamar mana yang ada parkir" dijawab dengan daftar kode kamar.

19.1. THE SYSTEM SHALL menganggap sebuah fasilitas kamar sebagai fasilitas bersama bila, setelah normalisasi (huruf kecil, tanpa aksen, tanda baca menjadi spasi, spasi dirapatkan, lalu dibandingkan tanpa spasi), namanya sama dengan nama fasilitas bersama di profil kost, atau nama fasilitas bersama itu diawali namanya diikuti batas kata. Contoh: "Parkir" dan "Parkir motor"; "wifi" dan "Wi-Fi bersama". Pemetaan ini ditulis dari prinsip, tidak dari set test, dan tidak memakai pencocokan kabur lain ("Parki" tidak cocok).

19.2. THE SYSTEM SHALL tidak menjadikan fasilitas seperti itu potongan ringkasan per kamar, tidak menawarkannya sebagai pil, tidak memasukkannya ke daftar "fasilitas kamar" di potongan kamar, ringkasan fasilitas, maupun konteks Gemini.

19.3. WHEN pengunjung menanyakan fasilitas itu THE SYSTEM SHALL menjawab dari profil kost sebagai fasilitas bersama untuk semua penghuni, tanpa daftar kode kamar.

19.4. IF profil kost tidak dikirim THEN THE SYSTEM SHALL memperlakukan fasilitas kamar seperti sebelumnya.

## Requirement 20 — Ringkasan aturan kost (keputusan pemilik repo, 4 Desember 2026)

20.1. THE SYSTEM SHALL mengenali pertanyaan umum tentang aturan kost ("kost bebas ga?", "aturannya apa aja?", "ketat ga?", "ada larangan apa?") lewat daftar ungkapan yang ditulis dari prinsip: aturan, peraturan, tata tertib, larangan, dilarang, ketat, bebas (hanya di akhir kalimat atau diikuti partikel tanya), "boleh apa saja", dan "apa saja yang tidak boleh".

20.2. WHEN pertanyaan itu juga menyebut topik aturan tertentu (tamu, jam malam, rokok, hewan, sekamar berdua, menginap, dan sejenisnya) THE SYSTEM SHALL memperlakukannya sebagai pertanyaan topik itu, lewat retrieval. "Bebas asap rokok" bukan pertanyaan aturan umum.

20.3. WHEN pertanyaan aturan umum dikenali THE SYSTEM SHALL mengirim ke Gemini SEMUA FAQ terverifikasi bertopik `jam_malam`, `tamu`, `merokok`, `hewan`, `sekamar_berdua`, dan `jenis_kost` (ditambah jenis kost dari profil bila FAQ `jenis_kost` tidak ada), tanpa embedding, setelah penjaga dan pil dan sebelum jalur hitung.

20.4. THE SYSTEM SHALL meminta Gemini merangkum aturan itu apa adanya, termasuk batasannya (misalnya tamu perempuan tidak boleh masuk kamar), tanpa menyimpulkan sendiri "bebas", "tidak bebas", "ketat", atau "longgar", dan tanpa menambah aturan.

20.5. IF tidak ada satu pun FAQ aturan terverifikasi THEN THE SYSTEM SHALL melanjutkan ke retrieval seperti biasa.

20.6. THE SYSTEM SHALL mencatat `topic_set=rules` di log `chat_answer`, tanpa teks.

## Requirement 21 — Tamu menginap (keputusan pemilik repo, 4 Desember 2026)

21.1. WHEN pesan memuat ungkapan menginap ("menginap", "nginep", "nginap", "inap", "bermalam") THE SYSTEM SHALL menambahkan potongan FAQ terverifikasi bertopik `tamu` dan `sekamar_berdua` ke konteks retrieval, di depan hasil pencarian dan tanpa duplikat. Ambang kemiripan tidak diturunkan.

21.2. WHEN retrieval tidak menemukan potongan, gagal, atau nonaktif, dan potongan topik R21.1 ada THE SYSTEM SHALL tetap menjawab dari potongan topik itu.

21.3. THE SYSTEM SHALL menjawab "teman bisa menginap?" lewat penilai tiga nilai (R18): bila FAQ tidak menyebut aturan menginap, jawabannya `partial`, menyebut bahwa aturan menginap belum ada infonya, dan menawarkan bertanya ke pengelola.

21.4. THE SYSTEM SHALL mencatat `topic_set=stay_over` di log `chat_answer`.

## Requirement 22 — Ukuran kamar (keputusan pemilik repo, 4 Desember 2026)

Riwayat: versi pertama R22 (kontrak 0.17) berhenti karena ukuran kamar tidak publik. Pada hari yang sama pemilik repo memutuskan ukuran kamar menjadi informasi publik (`public-catalog` R2.12–R2.14, kontrak 0.18), jadi R22 ditulis ulang di bawah ini.

22.1. THE SYSTEM SHALL menerima `length_m` dan `width_m` (meter, opsional, lebih dari 0 dan paling besar 20, atau `null`) di setiap fakta kamar dari `kost-web`, dan menganggap ukuran kamar tercatat hanya bila keduanya ada. Luas adalah panjang kali lebar, dibulatkan dua desimal.

22.2. IF `kost-web` lama tidak mengirim kedua field THEN THE SYSTEM SHALL tetap menerima permintaan dan memperlakukan ukuran kamar sebagai belum tercatat. IF salah satu nilainya di luar batas THEN THE SYSTEM SHALL menolak permintaan dengan 422.

22.3. THE SYSTEM SHALL menulis ukuran di potongan setiap kamar ("ukuran 3 x 4 m (12 m²)", koma sebagai pemisah desimal) atau "ukuran belum tercatat", dan di fakta kamar yang dikirim ke Gemini.

22.4. THE SYSTEM SHALL membuat satu potongan ringkasan ukuran: rentang ukuran kamar tersedia (dari luas terkecil sampai terbesar), jumlah kamar tersedia yang ukurannya belum tercatat, dan kamar terisi atau belum terkonfirmasi hanya sebagai jumlah, tanpa kode (R16.6).

22.5. WHEN pesan tanpa kode kamar menanyakan kamar terbesar, terkecil, atau ukuran kamar ("paling besar", "terluas", "paling kecil", "terkecil", "ukuran", "luas", "berapa meter") THE SYSTEM SHALL memakai jalur hitung (R17): hanya kamar tersedia, diurutkan menurut luas, kamar tanpa ukuran tidak ikut peringkat, dan jumlah kamar tersedia yang ukurannya belum tercatat disertakan sebagai catatan.

22.6. IF tidak ada kamar tersedia yang ukurannya tercatat THEN THE SYSTEM SHALL meminta Gemini menyatakan bahwa ukuran kamar tersedia belum tercatat, tanpa menebak ukuran dan tanpa menyebut kode kamar yang tidak tersedia.

22.7. WHEN pesan menyebut kode kamar yang dikenal dan menanyakan ukurannya THE SYSTEM SHALL menjawab lewat retrieval dengan fakta kamar itu (R16.7): ukurannya atau "belum tercatat", selalu bersama statusnya. Status dijamin oleh R24 (uji live kontrak 0.18: B-16 dijawab tanpa status).

22.8. THE SYSTEM SHALL mengukur R16.5–R23 dengan set "uji independen pemilik repo #3" (`data/eval/uji-independen-pemilik-3/`): "kost bebas ga?", "teman bisa menginap?", dan "ukuran kamar". Set ini dipakai untuk memperbaiki sistem, jadi tidak independen. Label U03 diubah dari `no_data` menjadi `answer` karena requirement ini berubah; riwayatnya di README set itu.

## Requirement 23 — Susunan jawaban sebagian (keputusan pemilik repo, 4 Desember 2026)

Pada uji live kontrak 0.17, "teman bisa menginap?" dijawab `partial` tanpa menyebut aturan tamu dan sekamar berdua yang ada di konteks.

23.1. WHEN penilai mengembalikan `"partial"` THE SYSTEM SHALL meminta Gemini menyebut lebih dulu fakta di konteks yang berkaitan dengan pertanyaan (untuk menginap: aturan tamu dan sekamar berdua), baru menyebut bagian yang belum ada infonya, tanpa pertanyaan penutup dan tanpa arahan ke pengelola.

23.2. THE SYSTEM SHALL menyusun balasan akhir jawaban sebagian sebagai: isi dari Gemini, lalu satu kalimat arahan ke pengelola (`PARTIAL_OFFER`), lalu tepat satu pertanyaan penutup tetap di akhir.

23.3. IF balasan Gemini tetap diakhiri satu atau lebih kalimat tanya, atau sudah memuat kalimat arahan yang sama THEN THE SYSTEM SHALL membuang kalimat tanya di ujung itu dan kalimat arahan duplikat sebelum menyusun balasan akhir.

## Requirement 24 — Status kamar yang ditanya kodenya (keputusan pemilik repo, 4 Desember 2026)

Pada uji live kontrak 0.18, "kamar B-16 ukurannya berapa?" dijawab dengan ukuran tanpa status. Penjaga status saat itu hanya memeriksa kamar yang tidak tersedia, dan menggantinya dengan jawaban cadangan.

24.1. WHEN pesan pengunjung menyebut kode kamar yang dikenal, atau pesan pengguna sebelumnya menyebutnya dan pertanyaan ini lanjutannya (R5.4), AND balasan bertipe `answer` berasal dari Gemini di jalur mana pun (retrieval, pil, ringkasan aturan, menginap, kata kunci FAQ) THE SYSTEM SHALL memastikan balasan menyebut status kamar itu: "tersedia", "terisi", atau "belum terkonfirmasi". Jalur hitung tidak pernah membawa kode kamar yang ditanya (R17.4).

24.2. IF balasan Gemini tidak menyebut status kamar yang ditanya THEN THE SYSTEM SHALL menambahkan satu kalimat deterministik per kamar, "Status kamar {kode}: {status}.", sebelum kalimat tanya penutup di ujung balasan (atau di akhir bila tidak ada), dan tidak mengganti balasan dengan jawaban cadangan.

24.3. WHEN balasan itu jawaban sebagian (R23) THE SYSTEM SHALL menaruh kalimat status sesudah isi dari Gemini, sebelum `PARTIAL_OFFER` dan pertanyaan penutup.

24.4. THE SYSTEM SHALL menganggap status sudah disebut hanya bila kata status yang tepat muncul di kalimat yang menyebut kode kamar itu, atau di kalimat sesudahnya sampai kode kamar lain disebut, atau di mana pun dalam balasan bila hanya satu kamar yang ditanya dan balasan tidak menyebut kode kamar. "tersedia" yang didahului "tidak" atau "belum" tidak dihitung. "tidak tersedia" bukan status kamar terisi, jadi kalimat status tetap ditambahkan.

24.5. WHEN kalimat status ditambahkan THE SYSTEM SHALL menulis log `chat_status_added count=N` tanpa teks dan tanpa kode kamar.

24.6. THE SYSTEM SHALL tidak mengubah balasan yang bukan dari Gemini (cadangan, `no_data`, timeout, handoff, lokasi).

24.7. IF balasan Gemini menyebut kamar tidak tersedia yang tidak ditanya langsung THEN THE SYSTEM SHALL tetap memakai R16.9 (jawaban cadangan).

## Requirement 17 — Pertanyaan kamar dengan syarat dihitung (uji independen pemilik repo #2)

Pertanyaan seperti "paling murah apa", "kost tidak ada AC berapa", "kost yang masih ada apa", dan "budget 700k non-AC" adalah hitungan atas fakta kamar, bukan pencarian kemiripan. Parser ditulis dari prinsip, sebelum set uji #2 dijalankan, dan tidak dituning ke set itu.

17.1. THE SYSTEM SHALL mengenali syarat berikut secara deterministik di `kost-ml`, pada teks yang sudah dinormalisasi:
- AC atau tanpa AC, termasuk negasi ("tanpa AC", "tidak ada AC", "gak pake AC", "non AC", "non-AC", "bukan AC"); bila keduanya muncul, syarat AC diabaikan;
- kamar mandi dalam atau luar;
- batas budget ("700k", "700rb", "700 ribu", "Rp700.000", "0,7 jt", "di bawah ...", "maks ...", "budget ...");
- urutan: termurah, termahal, terbesar, terkecil (terkecil ditambahkan 4 Desember 2026, R22.5);
- ketersediaan ("masih ada", "kosong", "tersedia");
- kata rekomendasi ("rekomendasi", "saran", "cocok", "mending", "pilihan", "terbaik").

17.2. THE SYSTEM SHALL tidak membaca angka tanpa satuan uang dan tanpa kata pembatas (misalnya "1 orang", "2 kamar") sebagai harga. [asumsi] Angka 100 sampai 9.999 tepat setelah "budget", "maks", atau "di bawah" dibaca dalam ribuan rupiah, karena harga yang dibicarakan adalah sewa bulanan.

17.3. WHEN pesan memuat setidaknya satu syarat urutan atau budget, memuat ketersediaan atau rekomendasi bersama kata kamar ("kamar", "kost", "kos", "kosan", "unit") atau syarat AC atau kamar mandi, atau memuat syarat AC atau kamar mandi bersama isyarat memilih kamar ("kamar", "kost", "kos", "apa", "mana", "yang", "ada", "berapa", "harga") THE SYSTEM SHALL menyaring fakta kamar yang dikirim `kost-web`, hanya kamar tersedia secara bawaan, mengurutkannya, lalu mengirim hasil hitungan ke Gemini dengan instruksi menjawab hanya dari hasil itu. Jalur ini tidak memanggil embedding dan dicatat dengan `answer_path: "computed"`.

17.4. THE SYSTEM SHALL tidak memakai jalur hitung bila pesan menyebut kode kamar yang dikenal, menanyakan kamar terisi atau penuh, atau memuat topik aturan atau biaya di luar sewa (misalnya listrik, tamu, jam malam, rokok, hewan, survei, sekamar berdua, teman, deposit, DP, jaminan). Pertanyaan itu tetap lewat retrieval.

17.4a. (Ditambahkan 4 Desember 2026 setelah evaluasi ulang; temuan dari test RAG R098, R102, R105 dan *guardrails* G04, dicatat sebagai temuan, bukan penyesuaian data uji.) THE SYSTEM SHALL juga tidak memakai jalur hitung bila pesan:
- memuat syarat yang tidak bisa disaring hitungan: rumah atau bangunan (depan, belakang), lantai, atau perabot ("perabot", "kosongan");
- menyebut fasilitas kamar tercatat selain AC dan kamar mandi (kata pertama label fasilitas, misalnya "kipas", "lemari", "kasur");
- menanyakan tempat menginap lain ("penginapan", "hotel", "kost lain", "selain tempat ini");
- menanyakan penghuni atau penyewa.

Selain itu, "murah" tanpa "paling", "yang", atau awalan "ter-" tidak dibaca sebagai urutan.

17.5. WHEN tidak ada kamar tersedia yang cocok dengan semua syarat THE SYSTEM SHALL meminta Gemini menyatakan hal itu dan menawarkan alternatif terdekat yang tersedia: lebih dulu tanpa batas budget dengan syarat lain tetap, lalu tanpa syarat lain, selalu yang termurah. Kamar terisi atau belum terkonfirmasi tidak pernah menjadi alternatif.

17.6. (Diubah 4 Desember 2026, R22.5.) Urutan "terbesar" dan "terkecil" memakai luas kamar dari panjang dan lebar. Tebakan dari kata ukuran di tipe kamar dihapus. WHEN tidak ada kamar tersedia yang ukurannya tercatat THE SYSTEM SHALL menyertakan catatan bahwa ukuran kamar belum tercatat (R22.6).

17.7. THE SYSTEM SHALL tetap menjalankan penjaga *prompt injection*, privasi, transaksi, handoff, kode tak dikenal, dan lokasi lebih dulu, lalu pil (R4.7), baru jalur hitung.

17.8. THE SYSTEM SHALL mencatat jenis syarat di log `chat_answer` (`room_query=`) hanya sebagai token tetap, misalnya `ac_no,budget,sort_cheapest`, tanpa angka budget dan tanpa teks pertanyaan.

## Requirement 18 — Jawaban sebagian (uji independen pemilik repo #2)

18.1. THE SYSTEM SHALL meminta penilai (R11) mengisi `answerable` dengan `"full"` bila FAKTA TERVERIFIKASI menjawab seluruh pertanyaan, `"partial"` bila hanya menjawab sebagian, dan `"none"` bila tidak menjawab sama sekali.

18.2. WHEN penilai mengembalikan `"partial"` dengan balasan tidak kosong THE SYSTEM SHALL menjawab `reply_type: "answer"` dengan `partial: true`. Balasan Gemini menjawab bagian yang ada infonya dan menyebut dengan jelas bagian yang belum ada infonya; `kost-ml` lalu menambah satu kalimat tetap yang menawarkan bertanya ke pengelola, dan widget menampilkan tombol WhatsApp sebagai pilihan.

18.3. WHEN penilai mengembalikan `"none"` atau keluaran tidak sah THE SYSTEM SHALL tetap menjawab `no_data` (R11.3).

18.4. THE SYSTEM SHALL mencatat `partial` di `chatEvents` (boolean, tanpa teks) dan tidak menghitung jawaban `partial` sebagai `no_data` untuk handoff (R3.3).

18.5. WHEN bagian pertanyaan gugur karena jawaban bagian lain (misalnya "kapan deposit dikembalikan" padahal tidak ada deposit) THE SYSTEM SHALL meminta penilai menilai jawaban itu `"full"`, bukan `"partial"`.

18.6. IF `kost-ml` lama tidak mengirim `partial` THEN `kost-web` SHALL membacanya sebagai `false`.

18.7. THE SYSTEM SHALL mengukur R14.8, R16–R18 dengan set uji terpisah berlabel "uji independen pemilik repo #2" (`data/eval/uji-independen-pemilik-2/`) berisi 10 pertanyaan asli pemilik dari uji live 4 Desember 2026, dijalankan sebelum dan sesudah perubahan dengan Gemini sungguhan. Set #2 dipakai untuk memperbaiki sistem, jadi tidak lagi independen; hal ini dicatat di README set itu.
