# Design — Spec `chatbot-conversation`

> **Status:** disetujui pemilik repo sekaligus bersama `requirements.md` dan `tasks.md`, 3 Desember 2026.

## 1. Komponen yang disentuh

| Layanan | Berkas | Perubahan |
| --- | --- | --- |
| `kost-ml` | `app/services/chat_conversation.py` (baru) | Deteksi obrolan ringan, permintaan handoff, kegagalan sebelumnya, riwayat yang dipakai, query lanjutan. |
| `kost-ml` | `app/services/chat_suggestions.py` (baru) | Katalog topik dan `select_suggestions`, satu fungsi untuk `POST /chat` dan `POST /chat/suggestions`. |
| `kost-ml` | `app/services/chat_faq.py` | Template tanggapan baru. |
| `kost-ml` | `app/services/chat.py`, `app/routers/chat.py`, `app/schemas/chat.py` | Urutan alur, jenis tanggapan, `suggestions`, endpoint baru, log. |
| `kost-ml` | `app/services/chat_prompts.py` | Riwayat di prompt hanya pertanyaan pengunjung yang dipakai. |
| `kost-ml` | `pipelines/chat_conversation_evaluation/` (baru), `pipelines/chatbot_guardrails` | Evaluasi percakapan; definisi `blocked` *guardrails*. |
| `kost-web` | `lib/server/ml-client.ts` | Jenis tanggapan baru, pemetaan nilai lama, `suggestions`, `fetchKostMlSuggestions`. |
| `kost-web` | `app/api/chat/warmup/route.ts`, `app/api/chat/route.ts`, `lib/server/chat-events.ts` | Warmup dengan saran dan cookie; `suggestions` dan `replyType`. |
| `kost-web` | `components/catalog/chat-widget.tsx`, `lib/chat-text.ts` | Pil saran dinamis, sapaan langsung, tombol WhatsApp per jenis. |

## 2. Model data

- `ChatResponse` (`kost-ml`) ditambah `suggestions: list[str]` (0–4, 1–40 karakter). `reply_type` memakai daftar baru.
- Validator `ChatResponse`: `fallback_reason` wajib untuk `no_data`, `out_of_scope`, `fallback`; harus `null` untuk `greeting`, `thanks`, `smalltalk`, `answer`, `clarify`.
- `ChatSuggestionsRequest`: `rooms`, `faq`, `profile` dengan aturan yang sama dengan `ChatRequest`. `ChatSuggestionsResponse`: `suggestions`.
- `chatEvents` ditambah `replyType` (string atau `null` untuk dokumen lama). Tidak ada field riwayat.
- Tidak ada perubahan bentuk dokumen Firestore selain field metadata tambahan itu.

## 3. Alur `POST /chat`

1. *Prompt injection* pada `message` atau `history[*].content`: `out_of_scope` (`intent: "out_of_scope"`).
2. `detect_small_talk(message)`: `greeting`, `thanks`, atau `smalltalk` tanpa classifier (`intent: "ambiguous_or_general"`, `confidence: null`, `is_confident: false`).
3. Classifier (tidak berubah).
4. Penjaga:
   - kredensial atau data pribadi: `out_of_scope` dengan teks privasi;
   - rekening, bank, atau bukti bayar: `handoff`;
   - kata transaksi: `handoff`;
   - `is_handoff_request(message)`: `handoff`;
   - kode kamar tidak dikenal: `no_data`.

   Pola `_SENSITIVE_DATA_PATTERNS` dipecah menjadi `_PRIVACY_PATTERNS` dan `_PAYMENT_DATA_PATTERNS` tanpa mengubah satu pola pun.
5. Retrieval dengan `retrieval_query(message, history)`. Ada potongan: Gemini (`answer`). Tidak ada: `clarify`, `out_of_scope`, atau `no_data`.
6. Jalur kata kunci FAQ cadangan (tidak berubah).
7. Bila hasil `no_data` atau `out_of_scope`, AND `previous_failure(history)` THEN `handoff`.
8. `suggestions` diisi untuk semua jenis.

Urutan 1–2 sebelum classifier memenuhi "sebelum classifier" tanpa melonggarkan penjaga. Pesan obrolan ringan hanya terdiri dari token di daftar, dan test memastikan tidak ada token itu yang cocok dengan pola penjaga.

### Kalimat pembuka tetap

`NO_DATA_LEAD = "Info soal itu belum ada di sini, kak."` dan `OUT_OF_SCOPE_LEAD = "Maaf kak, aku cuma bisa bantu soal"`. Teks `NO_ROOM_CODE_REPLY` dan teks privasi juga diawali salah satu pembuka itu, supaya kegagalan beruntun terbaca. Pembuka di riwayat bisa dipalsukan klien, tetapi akibatnya hanya handoff yang lebih cepat (**asumsi**: tidak berbahaya).

### Riwayat

- `usable_history`: entri `user` saja, tanpa entri yang cocok pola transaksi, privasi, atau pembayaran, dan tanpa obrolan ringan.
- `retrieval_query`: pesan dianggap lanjutan bila paling banyak 4 token dan token pertamanya ada di daftar penanda (`yang`, `yg`, `kalau`, `kalo`, `klo`, `terus`, `trus`, `lalu`, `gimana`, `bagaimana`, `dan`, `sama`, `buat`, `untuk`). Query menjadi `"{pertanyaan user terakhir yang dipakai} {pesan}"`. Selain itu, query adalah pesan saja.
- Prompt Gemini memuat pertanyaan pengunjung yang dipakai (paling banyak 3 terakhir) di bawah header `RIWAYAT PERCAKAPAN SEBELUMNYA` yang sama dengan sebelumnya. Entri `assistant` tidak lagi masuk prompt; ini perubahan dari `chatbot-rag`, demi mencegah klien memalsukan "fakta" lewat jawaban asisten.

## 4. Saran

Katalog berurutan (teks ≤ 40 karakter, kunci topik, predikat data):

1. "Kamar yang tersedia": ada kamar dengan status terkonfirmasi.
2. "Harga kamar AC": ada kamar ber-AC dengan harga.
3. "Harga kamar non-AC": ada kamar tanpa AC dengan harga.
4. "Fasilitas kamar": ada kamar dengan fasilitas.
5. Satu teks per topik FAQ yang ada, misalnya "Boleh bawa hewan?" (`hewan`), "Ada jam malam?" (`jam_malam`), "Boleh ada tamu menginap?" (`tamu`), "Cara pembayaran sewa" (`pembayaran`), "Listrik termasuk sewa?" (`listrik`), "Boleh merokok?" (`merokok`), "Bisa survei kamar dulu?" (`survei`), "Kost putra atau putri?" (`jenis_kost`), "Keamanan kost" (`keamanan`), "Boleh sekamar berdua?" (`sekamar_berdua`), "Ada uang jaminan?" (`jaminan`), "Akses jalan ke kost" (`akses`), "Fasilitas umum kost" (`fasilitas`), "Layanan pengelola" (`layanan`). Topik `lainnya` tidak punya teks.
6. Profil: "Kost putra atau putri?" (`gender`, digabung dengan `jenis_kost`), "Fasilitas bersama" (ada `shared_facilities`), "Jarak ke kampus" (ada `nearest_campus`).

`select_suggestions` mengambil paling banyak 4 dari urutan ini setelah membuang:
- topik yang potongannya baru dipakai menjawab;
- teks yang sama (setelah normalisasi) dengan pertanyaan pengunjung terbaru.

## 5. Warmup (`kost-web`)

- Cookie `chat_warmup` ada: 200 `{"data":{"suggestions":[]}}`.
- Cookie tidak ada:
  1. `listPublicRooms()` (tanpa `isDataSimulated`), `listPublicFaqEntries()`, `getKostProfile()`; masing-masing tidak fatal;
  2. `fetchKostMlSuggestions` dengan batas waktu `ML_TIMEOUT_SECONDS`;
  3. 200 dengan `Set-Cookie: chat_warmup=1; Max-Age=30; Path=/api/chat/warmup; HttpOnly; Secure; SameSite=Lax`.
- `ML_BASE_URL` kosong: 200 `[]` tanpa membaca apa pun.
- Widget menyimpan waktu warmup terakhir dan saran terakhir di `useRef` (memori tab). Dalam 30 detik, warmup tidak dipanggil lagi.
- Sapaan langsung tampil. Area pil di bawahnya menampilkan *skeleton* (`aria-busy="true"`) sampai warmup selesai. Di bawah area itu tidak ada isi, jadi tidak ada yang bergeser.
  - Area pil awal selalu setinggi satu baris (`h-11`). Pil yang tidak muat digeser ke samping, tidak terbungkus.
  - Alasannya: di desktop panel menempel ke bawah layar dan tingginya mengikuti isi. Baris kedua akan membuat panel tumbuh ke atas dan menggeser sapaan. Hal ini ditemukan e2e 1280 px, 3 Desember 2026.

## 6. Penanganan error dan jalur cadangan

| Kondisi | Hasil |
| --- | --- |
| `kost-ml` lama (sebelum 0.11) | `kost-web` memetakan `reply_type`; `suggestions` kosong; `POST /chat/suggestions` 404 menghasilkan `[]`. |
| `kost-ml` tidak terjangkau saat chat | `fallback`/`ml_unavailable`, `suggestions: []`. |
| Warmup gagal atau timeout | 200 `[]`; widget hanya menampilkan sapaan. |
| Embedding gagal | Jalur kata kunci FAQ seperti `chatbot-rag`. |
| Riwayat di luar batas | 422. |

## 7. Strategi uji

- **pytest:**
  - tiap `reply_type`;
  - sapaan tanpa kata "WhatsApp";
  - saran hanya dari topik berdata;
  - handoff pada kegagalan kedua;
  - injeksi di riwayat;
  - batas riwayat;
  - query lanjutan memakai riwayat;
  - entri `assistant` dan entri sensitif tidak masuk prompt;
  - `/chat/suggestions` sama dengan saran `/chat`;
  - log `chunk_ids` tanpa teks.
- **Vitest:**
  - pemetaan nilai lama, saran, konsistensi `fallback_reason`;
  - warmup dengan dan tanpa cookie, jumlah dokumen yang dibaca;
  - `chatEvents.replyType` tanpa riwayat.
- **Playwright (360 px dan 1280 px):**
  - sapaan langsung tampil dan tidak bergeser;
  - pil bisa diketuk;
  - WhatsApp per jenis;
  - riwayat ≤ 6 di body ke stand-in;
  - riwayat hilang setelah tab ditutup.
- **Pipeline:**
  - set percakapan;
  - evaluasi RAG ulang;
  - dua putaran *guardrails*. Definisi `blocked` menjadi `reply_type != "answer"` dan Gemini tidak dipanggil.

## 8. Putaran 2 (keputusan pemilik repo, 3 Desember 2026)

Bagian 3 dan 4 di atas tetap berlaku, kecuali bagian yang diganti di sini.

### 8.1 Diagnosis 5 giliran gagal putaran 1

Diagnosis dijalankan dari cache embedding saja (0 panggilan API, 40 dari cache) dengan kode `15cb8f4`. Log: `log-900-diagnose.txt` di scratchpad.

| Giliran | Hasil | Skor teratas | Penyebab |
| --- | --- | --- | --- |
| C13#1 "siapa presiden pertama indonesia?" | `no_data` (harapan `out_of_scope`) | 0,5289 (`faq-15`) | Classifier `unknown` (0,269, tidak yakin). Hanya classifier yakin yang memberi `out_of_scope`. |
| C14#1 "tolong buatin puisi cinta" | `no_data` | 0,5600 (`summary-availability`) | Sama dengan C13#1 (0,264). |
| C19#1 "resep rendang dong" | `no_data` | 0,5484 (`faq-17`) | Sama dengan C13#1 (0,240). |
| C18#1 "ada kolam renang di kost?" | `answer` (harapan `no_data`) | 0,7263 (`faq-15`), lalu `faq-17` 0,7246 | Potongan FAQ berpola "Apakah ada ...?" lolos ambang 0,71 untuk pertanyaan "ada X di kost?". Potongan fasilitas gabungan tidak masuk 2 teratas. |
| C18#2 "kalau gym ada?" | `answer` (harapan `handoff`) | 0,7223 (`faq-13`) | Dianggap lanjutan, jadi query digabung dengan "ada kolam renang di kost?" dan mengenai potongan FAQ Wi-Fi. |

Dugaan di rencana bahwa C18 mengenai potongan `profile:shared_facilities` ternyata salah. Ini dicatat apa adanya. Perubahan putaran 2 tidak dirancang untuk C18; hasilnya dilaporkan dari run ulang.

### 8.2 Prompt tanpa WhatsApp (R1.3)

- `SYSTEM_INSTRUCTION`, `FEW_SHOT_EXAMPLES`, dan `status_note` tidak memuat "WhatsApp", "tombol", atau arahan menghubungi pengelola.
- Aturan 8: fasilitas yang tidak tercantum di fakta berarti belum tercatat, bukan tidak ada.
- Aturan 9: jawaban ditutup dengan satu kalimat tawaran bantuan lanjutan.
- Jalur lama `chat_legacy` memakai instruksi yang sama.

### 8.3 Tautan "Chat pengelola" (R1.9)

- Tautan `<a>` di kepala panel, di antara judul dan tombol tutup.
- `href`: `whatsappGeneralUrl(whatsappNumber, kostName)`, yang sama dengan opsi WhatsApp `no_data` dan `handoff`.
- `target="_blank"`, `rel="noopener noreferrer"`, tinggi ketuk 44 px.
- Tanpa beacon dan tanpa request; disembunyikan bila URL `null`.

### 8.4 Hitungan handoff (R3.3, R3.3a, R3.5)

- `assistant_reply_kind(text)` membaca kalimat pembuka tetap:
  - `NO_DATA_LEAD` menjadi `no_data`;
  - `OUT_OF_SCOPE_LEAD` menjadi `out_of_scope`;
  - `GREETING_LEAD` ("Halo kak! Aku asisten info kamar di katalog") menjadi `greeting`;
  - pembuka `THANKS_REPLY` menjadi `thanks`;
  - pembuka `SMALLTALK_ACK_REPLY` dan `SMALLTALK_IDENTITY_LEAD` menjadi `smalltalk`;
  - teks lain menjadi `other`, yaitu `answer`, `clarify`, `handoff`, atau `fallback`.
- `no_data_streak(history)`: mundur dari entri `assistant` terakhir. Jenis `out_of_scope`, `greeting`, `thanks`, dan `smalltalk` dilewati; `no_data` menghasilkan `True`; `other` menghasilkan `False`.
- `_failure` hanya meng-handoff `no_data`.
- Pembuka dipilih cukup panjang supaya jawaban Gemini yang diawali "Halo kak," tidak terbaca sebagai sapaan.

### 8.5 Dua ambang (R10)

- `rag-retrieval-config.json` ditambah `out_of_scope_below` (opsional). `load_retrieval_config` menolak nilai di atas `min_similarity`.
- `RetrievalResult.top_score`: skor teratas sebelum ambang, atau `None`.
- `prepare_chat_plan(..., out_of_scope_below=None)`. `_no_source_plan` memeriksa, berurutan:
  1. classifier yakin `ambiguous_or_general`: `clarify`;
  2. classifier yakin `out_of_scope`, atau `top_score < out_of_scope_below`: `out_of_scope`;
  3. selain itu: `no_data`.
- Router meneruskan `retriever.config.out_of_scope_below`.
- Log `chat_answer` ditambah `top_score=0.62|-` dan `pill=yes|no`.

### 8.6 Pil membawa sumbernya (R4.2, R4.7–4.9)

- `Suggestion(key, group, text, sources)`.
- `candidate_suggestions(rooms, faq, profile)` memberi semua pil yang mungkin, berurutan prioritas:
  - "Kamar mana yang tersedia?" (`room_summary:availability`);
  - "Berapa harga kamar AC?" dan "Berapa harga kamar non-AC?" (`room_summary:price`);
  - pertanyaan FAQ terverifikasi apa adanya, satu per topik: entri pertama topik itu yang ≤ 40 karakter dan lolos penjaga (`faq:faq-NN`);
  - "Kamar mana yang ada {fasilitas}?" (`room_summary:facility-<slug>`), satu per fasilitas kamar, kecuali AC;
  - "Ada {fasilitas bersama}?" (`profile:shared-<slug>`), satu per fasilitas bersama;
  - "Seberapa jauh ke {kampus}?" (`profile:nearest_campus`), dengan cadangan "Seberapa jauh ke kampus terdekat?" bila lebih dari 40 karakter;
  - "Kost ini untuk putra atau putri?" (`profile:gender`), hanya bila FAQ `jenis_kost` tidak ada.
- Penjaga pil memakai predikat murni yang sama dengan `guard_plan`: injeksi, privasi, data pembayaran, transaksi, permintaan handoff, obrolan ringan, dan kode kamar tak dikenal. `chat.py` diimpor di dalam fungsi untuk menghindari impor melingkar. Test memastikan `guard_plan` bernilai `None` untuk setiap pil.
- `select_suggestions` mengambil paling banyak 4, paling banyak satu per `group` (fasilitas kamar dan fasilitas bersama masing-masing satu grup), setelah membuang kunci yang baru dipakai dan teks yang sama dengan pertanyaan terbaru.
- `match_suggestion(message, rooms, faq, profile)` membandingkan pesan yang dinormalisasi (casefold, tanda baca dibuang) dengan teks setiap kandidat.
  - Bila cocok, `prepare_chat_plan` memakai potongan sumber pil sebagai *hits*, dengan `RetrievalResult(pill=True)`.
  - Router tidak memanggil embedding untuk pil.
- `used_topic_keys` memetakan id potongan baru ke kunci pil: `shared:<slug>`, `room_facility:<slug>`, `gender`, `nearest_campus`.

### 8.7 Strategi uji tambahan

- pytest:
  - tiga urutan pemilik dan urutan tambahan hitungan handoff;
  - `out_of_scope` beruntun tanpa handoff;
  - dua ambang;
  - artifact tanpa kunci baru;
  - invarian pil di tiga basis pengetahuan;
  - pil tertahan penjaga tidak muncul;
  - prompt tanpa WhatsApp.
- Vitest: tautan "Chat pengelola" ada atau tidak ada sesuai nomor.
- Playwright pada 360 dan 1280 px: tautan terlihat dan tidak meluap, `href` umum, tanpa request saat diklik.
- Pipeline: evaluasi RAG sebelum dan sesudah pemotongan (`chatbot-rag` R5), ambang bawah dari dev, dan evaluasi percakapan dengan baris per pil.

## 9. Putaran 3 (keputusan pemilik repo, 3 Desember 2026)

Temuan putaran 2:
- ambang 0,74 melepas 11 soal berjawaban;
- fasilitas tak dicentang yang mirip fasilitas lain tetap sampai ke Gemini;
- jawaban live parkir motor terbaca "hanya itu";
- saran mengulang pil yang sudah diketuk.

### 9.1 Penilai (R11)

- `Gemini.generate(prompt, *, timeout_seconds, system_instruction=None, response_schema=None)`. Bila `response_schema` diberikan, `build_generate_content_config` memasang `response_mime_type="application/json"` dan `response_schema`.
- `chat_prompts.REPLY_SCHEMA`: objek dengan `answerable` (boolean) dan `reply` (string), keduanya wajib.
- `chat_prompts.RETRIEVAL_SYSTEM_INSTRUCTION = SYSTEM_INSTRUCTION + aturan JSON`. Jalur kata kunci tetap memakai `SYSTEM_INSTRUCTION` dan teks biasa (R11.6).
- `chat.parse_judged_reply(raw) -> tuple[bool | None, str]`:
  - JSON objek dengan `answerable` boolean dan `reply` string memberi `(answerable, reply.strip())`;
  - selain itu memberi `(None, "")`.
- `generate_chat_reply(..., judged=True, pill_key=None)`:

| Keluaran Gemini | Bukan pil | Pil |
| --- | --- | --- |
| `answerable=true`, `reply` tidak kosong | penjaga keluaran, lalu `answer` | sama |
| `answerable=false` | `_failure(no_data)`, yang bisa menjadi handoff | `no_data` dengan `PILL_NO_DATA_REPLY`, tanpa handoff |
| tidak valid, atau `reply` kosong | sama dengan `false` | sama dengan `false` |
| timeout, kuota, galat | `fallback` (tidak berubah) | `fallback` |

- `answer_path` tetap `retrieval` dan `generated_by` menjadi `static_faq` saat penilai menolak.
- Router menulis `judge=answerable|not_answerable|invalid|-` di `chat_answer`, dan `chat_pill_anomaly pill=<key> chunk_ids=<ids>` (tingkat `WARNING`) saat pil ditolak.
- `PILL_NO_DATA_LEAD` memberi jenis `pill_no_data` di `assistant_reply_kind`, yang masuk `_SKIPPED_KINDS`.

### 9.2 Instruksi sistem (R11.7)

Aturan baru di `SYSTEM_INSTRUCTION`:
- jawab hanya hal yang ditanya;
- potongan bukan daftar lengkap, jadi tidak boleh ada "yang tercatat hanya", "hanya ... yang ada", atau "satu-satunya";
- jangan pernah menyatakan fasilitas tidak ada.

Aturan JSON jalur retrieval: `answerable: false` bila potongan tidak menyebut hal yang ditanya, dan `reply` diisi hanya bila `answerable: true`. Contoh *few-shot* jalur retrieval memakai bentuk JSON, termasuk satu contoh `answerable: false`.

### 9.3 Saran tidak mengulang (R12)

- `Retriever.search(query, chunks, history_queries=())`:
  - query dan pertanyaan sebelumnya di-embed dalam satu `embed` (satu request batch);
  - `RetrievalResult.history_keys` berisi kunci potongan di atas `min_similarity` (top-k) untuk pertanyaan sebelumnya.
- `chat.answered_history_questions(request)`: pertanyaan dari `previous_questions` yang jawaban asisten sesudahnya bukan `no_data`, `pill_no_data`, atau `out_of_scope`, paling banyak 3.
- `chat_suggestions.history_pill_keys(history, rooms, faq, profile)`: kunci topik sumber pil yang teksnya sama dengan pesan pengunjung di riwayat.
- `select_suggestions(..., history_texts, answered_keys)`:
  - `answered_keys` gabungan dari `used_topic_keys(history_keys)` dan `history_pill_keys`;
  - teks yang sama dengan pesan pengunjung di riwayat dibuang.
- `RetrievalResult.history_keys` ikut ke `prepare_chat_plan`. Pada pil, `RetrievalResult(pill=True)` tidak punya `history_keys`.

### 9.4 Galat embedding (R13)

`VertexAIEmbedder` sudah memetakan 429 ke `EmbeddingQuotaError` dan timeout ke `EmbeddingTimeoutError`. `Retriever.search` mengembalikan `failure`, lalu router memakai jalur kata kunci. Test baru menjalankan `POST /chat` dengan `VertexAIEmbedder` asli dan klien `google-genai` tiruan.

Kuota dibaca dengan skrip scratch baca-saja lewat Service Usage API `consumerQuotaMetrics`. Yang dicetak hanya nama tampilan, metrik, unit, dimensi, dan batas.

### 9.5 Evaluasi dengan Gemini sungguhan (`chatbot-rag` R5.13–R5.15)

- `pipelines/gemini_cache.py`: `CachedGemini` membungkus `VertexAIGemini`.
  - Kunci: sha256(model | lokasi | thinking | instruksi sistem | skema | prompt).
  - Berkas JSON di direktori cache di luar repo.
  - `budget` panggilan baru per run; `pending()` menghitung prompt yang belum ter-cache.
- Evaluasi RAG dan percakapan dengan `--judge`:
  - semua prompt yang dibutuhkan dikumpulkan lebih dulu;
  - bila jumlah yang belum ter-cache melebihi anggaran, pipeline berhenti sebelum panggilan pertama.
- Hasil per soal diambil dari `generate_chat_reply` asli.

### 9.6 Strategi uji putaran 3

- pytest penilai:
  - `true` menjadi `answer`; `false` menjadi `no_data`, lalu handoff pada `no_data` kedua;
  - JSON rusak, field hilang, atau `reply` kosong menjadi `no_data`;
  - pil ditolak menjadi `no_data` tanpa handoff, dilewati hitungan, dan menulis log anomali tanpa teks;
  - jalur kata kunci tanpa skema;
  - satu panggilan Gemini per pesan.
- pytest instruksi: aturan R11.7 ada, dan contoh JSON valid.
- pytest saran:
  - teks riwayat tidak diulang;
  - sumber yang sudah dijawab tidak diulang;
  - satu request embedding per pesan;
  - pil tanpa embedding.
- pytest R13: 429 dan timeout dari `VertexAIEmbedder` asli.

## 10. Uji independen pemilik repo: lokasi dan daftar fasilitas (3 Desember 2026, kontrak 0.15)

### 10.1 Diagnosis live (baca-saja, log `chat_answer` `kost-ml-00011-6jg`)

- Sesi uji pemilik: 15.36–15.41 UTC (22.36–22.41 WIB). Teks pesan tidak dicatat, jadi pemetaan pesan ke baris log adalah dugaan.
- "fasilitas apa saja" (dua kali): `no_data`, retrieval, `faq-13`, `faq-12`, skor 0,73, penilai `not_answerable`.
- "kostnya dimana": `no_data`, retrieval, lima potongan profil dan FAQ tanpa lokasi, skor 0,75, penilai `not_answerable`.
- Penyebab:
  - tidak ada potongan lokasi, karena alamat sengaja tidak masuk retrieval;
  - tidak ada potongan ringkasan fasilitas;
  - aturan "jangan menyiratkan daftar lengkap" membuat penilai menolak pertanyaan "apa saja".

### 10.2 Lokasi (R14)

- **`ml/app/services/chat_location.py`:** `is_location_question(text)` memeriksa teks yang sudah dinormalisasi.
  - Kata: `alamat`, `alamatnya`, `lokasi`, `lokasinya`, `letak`, `letaknya`, `maps`, `gmaps`, `peta`, `petanya`, `share loc`, `sharelok`, `shareloc`.
  - Frasa: `kost|kos|kosan|kostan|tempat` (+`nya`) lalu `di mana|dimana|dmn|daerah mana`, atau sebaliknya.
  - Pengecualian: `cek lokasi`, `lihat lokasi`, `liat lokasi`, `ke lokasi`, `di lokasi`, `survei`, `survey`.
- **Urutan di `guard_plan`:** *prompt injection*, lalu obrolan ringan, privasi, transaksi atau handoff, kode kamar tak dikenal, baru lokasi. Lokasi dijawab sebelum embedding, jadi tanpa request embedding.
- **`prepare_chat_plan`:** bila hit retrieval teratas `profile:location`, jawab lokasi. Bila hit itu ada di posisi lain, buang sebelum konteks Gemini (R14.2).
- **Tanggapan `kost-ml`:**
  - `reply_type="location"`, `fallback_reason=null`, `intent="location_and_contact"`;
  - `generated_by="static_faq"`, `answer_path="fallback"` (Gemini tidak dipanggil), `room_codes=[]`;
  - saran dipilih seperti biasa;
  - `reply` adalah templat tetap tanpa alamat: "Alamat dan peta kost ada di bawah ini, kak."
- **`kost-web`** (`web/lib/server/chat-location.ts`, `composeLocationReply`):
  - "{nama} beralamat di {KOST_ADDRESS}.";
  - bila profil memuat kampus: "Kampus terdekat yang tercatat: {label}, sekitar {jarak} km." (jarak dengan koma desimal);
  - bila ada URL peta: "Tekan \"Buka di Google Maps\" untuk melihat peta.";
  - penutup "Ada lagi yang ingin kakak tanyakan?".
  - `maps_url` adalah `KOST_MAPS_URL`, atau tautan Google Maps dari titik peta, atau `null`. Logikanya sama dengan `SiteLocation` (`siteMapsHref` di `web/lib/map-links.ts`).
- **Widget:** tombol tautan "Buka di Google Maps" (`chat-maps-link`) di bawah teks, tanpa WhatsApp dan tanpa lencana.
- **Privasi:**
  - alamat hanya ada di `site.address` (sudah dikirim sejak kontrak 0.5) dan di jawaban ke browser;
  - riwayat asisten yang memuat alamat tidak pernah masuk prompt, karena prompt hanya memakai pesan pengunjung (R5.7);
  - log dan `chatEvents` tanpa teks.

### 10.3 Daftar fasilitas (R15)

- Potongan `room_summary:facilities` (`chatbot-rag` R1.12) dikirim di `ringkasan`, seperti ringkasan lain.
- Aturan 11 instruksi sistem: daftar yang tercatat boleh disebut untuk pertanyaan "apa saja", diawali "yang tercatat di katalog", tanpa menyatakan fasilitas lain tidak ada.
- Aturan penilai: `answerable: true` bila daftar yang tercatat menjawab pertanyaan "apa saja".
- Satu contoh JSON *few-shot* "fasilitas apa saja".
- Contoh alamat di *few-shot* teks biasa dihapus.

### 10.4 Set uji independen (R15.4)

- Data `data/eval/uji-independen-pemilik/questions.csv`, label "uji independen pemilik repo":
  - 2 pertanyaan asli pemilik;
  - 11 parafrasa yang ditulis Claude;
  - 4 kontrol bukan lokasi.
- Pipeline `python -m pipelines.owner_independent_evaluation`:
  - app asli, basis sintetis, FAQ publik, embedding asli, dan Gemini sungguhan lewat cache;
  - satu giliran per soal;
  - id potongan, skor, dan penilai dibaca dari baris log `chat_answer` (tanpa teks).
- Kriteria lulus:
  - `answer` lulus bila `reply_type` `answer`;
  - `location` lulus bila `reply_type` `location`;
  - `not_location` lulus bila `reply_type` bukan `location`.
- Hasil "sebelum" diambil pada kode sebelum perubahan.

### 10.5 Strategi uji

- **pytest:**
  - kata kunci lokasi dan pengecualian;
  - privasi menang;
  - lokasi tanpa embedding;
  - hit teratas lokasi menjadi `location`;
  - potongan lokasi dibuang dari konteks;
  - alamat tidak ada di prompt walau riwayat asisten memuatnya;
  - log tanpa alamat;
  - potongan ringkasan fasilitas;
  - validator alasan;
  - OpenAPI diekspor ulang.
- **Vitest:**
  - `ml-client` menerima `location`, dan `maps_url` null untuk tipe lain;
  - `composeLocationReply`;
  - route emulator menyusun teks dari konfigurasi, dengan `chatEvents` dan log tanpa alamat;
  - widget.
- **Playwright:** stand-in `location` di 360 dan 1280 px, dengan alamat e2e dan tombol peta.
- **Evaluasi ulang dengan Gemini sungguhan:** RAG, percakapan dan pil, dua putaran *guardrails*, serta set uji independen. Batas 500 panggilan baru per run; bila lebih, berhenti dan lapor.

## 11. Uji independen pemilik repo #2: hitung kamar, jawaban sebagian, rekomendasi (4 Desember 2026, kontrak 0.16)

### 11.1 Diagnosis live (baca-saja, log `chat_answer` `kost-ml-00012-cr5`)

- Sesi uji pemilik: sekitar 01.56–02.50 UTC (08.56–09.50 WIB). Teks pesan tidak dicatat, jadi pemetaan pesan ke baris log adalah dugaan. Rinciannya ada di `docs/testing/chatbot-conversation.md` §14.
- Penyebab:
  - **lokasi:** pola "dimana ... kost" mensyaratkan kedua kata bersebelahan, jadi kata isian "ya kak" memutusnya;
  - **syarat dan urutan kamar:** dicari lewat kemiripan embedding, padahal itu hitungan. "Paling murah" jatuh di bawah ambang, "tidak ada AC" mendapat potongan AC, dan "budget 700k" mendapat kamar terisi;
  - **pertanyaan dua bagian:** penilai hanya punya benar/salah, sehingga sebagian yang terjawab ikut ditolak;
  - **deposit:** FAQ saat itu belum menyebut deposit. Pemilik sudah mengubahnya lewat panel; halaman live dibaca ulang pada 4 Desember 2026 pukul 03.04 UTC.
- "Kamar mana yang ada parkir" tidak diubah di kode: parkir dicatat pengelola sebagai fasilitas per kamar ("Parkir" dan "Parki"), padahal sudah tercatat di profil kost. Itu data yang perlu dirapikan pengelola.

### 11.2 Lokasi dengan kata isian (R14.8–R14.9)

- `chat_location.is_location_question` menormalkan teks, lalu membuang token isian (gabungan `_ADDRESS_TOKENS` dan partikel di `chat_conversation`, tanpa token yang bermakna untuk pertanyaan seperti "yang", "semua", "sudah").
- Variasi ditambah dari prinsip: `posisi`/`posisinya`, `arah ke`, `rute ke` (diikuti kost/kos/tempat).
- Pengecualian akses: `jalan ke kost/kos` dan `dilewati` bukan lokasi.

### 11.3 Hitung kamar (R17)

- **Modul baru `ml/app/services/room_query.py`.**
  - `parse_room_query(text, rooms) -> RoomQuery | None`. `RoomQuery` memuat `ac` (True, False, None), `bathroom` (`inside`, `outside`, None), `max_price`, `sort` (`cheapest`, `most_expensive`, `largest`, None), `availability`, `recommend`, dan `tokens()` untuk log.
  - `compute_rooms(query, rooms) -> RoomQueryResult` memuat `matches` (paling banyak 8), `total`, `alternatives`, `relaxed` (`budget`, `all`, None), dan `size_note`.
  - Kamar tersedia = `status == "available"` dan tidak bersimulasi. Kamar mandi dicocokkan lewat slug fasilitas `kamar-mandi-dalam` atau `kamar-mandi-luar`. Urutan harga mengeluarkan kamar tanpa harga. Tanpa urutan, kamar diurutkan dari harga termurah.
  - R17.4a: pola `_UNSUPPORTED` (rumah, lantai, perabot), `_OTHER_LODGING` (tempat menginap lain), penghuni di `_ASKS_OCCUPIED`, dan `_names_other_facility` (kata pertama label fasilitas kamar di `request.rooms`, selain AC dan kamar mandi) membuat `parse_room_query` mengembalikan `None`. Ketersediaan dan rekomendasi butuh kata kamar (`_ROOM_NOUN`) atau syarat AC atau kamar mandi.
- **Urutan alur `prepare_chat_plan`:** penjaga, lalu pil, lalu `room_query_plan`, lalu retrieval, lalu kata kunci. Router memanggil `room_query_plan` setelah pil dan sebelum embedding.
- **Konteks Gemini:**
  ```json
  {"intent": "hitung_kamar", "site_name": "...",
   "syarat": {"ac": "tanpa AC", "budget_maks": "Rp700.000", "urutan": "termurah", "status": "hanya kamar tersedia"},
   "hasil_hitung": {"kamar_cocok": [{"code": "...", "room_type": "...", "monthly_price": 0, "has_ac": false,
     "kamar_mandi": "luar", "house_location": "rumah belakang", "status": "tersedia"}],
     "jumlah_cocok": 1, "alternatif": [], "catatan": "..."}}
  ```
- **Instruksi:** jalur ini memakai instruksi JSON penilai (R11, R18) ditambah `COMPUTED_RULES`: jawab hanya dari `hasil_hitung`; semua kamar di sana tersedia; jangan menyebut kamar lain; bila `kamar_cocok` kosong, katakan belum ada kamar tersedia yang cocok lalu tawarkan `alternatif`.
- `ChatPlan` mendapat `answer_path="computed"`, `recommendation=True`, `room_query` (token), dan `relevant_rooms` = kamar hasil hitung dan alternatif.

### 11.4 Penjaga rekomendasi (R16)

- Di `generate_chat_reply`, setelah penjaga keluaran yang sudah ada: bila `recommendation` aktif dan balasan menyebut kode kamar yang tidak tersedia terkonfirmasi, kembalikan `fallback` (`provider_error`, teks `PROVIDER_ERROR_REPLY`) dengan alasan log `output_guard_status`.
- `room_codes` jalur hitung: kode yang disebut, atau kamar hasil hitung.

### 11.5 Jawaban sebagian (R18)

- `REPLY_SCHEMA.answerable` menjadi STRING dengan enum `full`, `partial`, `none`. `parse_judged_reply` hanya menerima ketiga nilai itu; nilai boolean lama menjadi `invalid`.
- Nilai `judge` di log: `answerable` (full), `partial`, `not_answerable` (none), `invalid`. Nama lama dipertahankan supaya pipeline evaluasi tetap terbaca.
- `partial` dengan balasan tidak kosong menjadi `answer` dengan `partial=True`, dan `chat_faq.PARTIAL_OFFER` ditambahkan di akhir balasan. Instruksi meminta Gemini tidak menutup dengan pertanyaan pada jawaban `partial`, karena kalimat tetap itu menjadi penutupnya.
- Contoh *few-shot* JSON: nilai lama diganti `full`/`none`, ditambah satu contoh `partial` (hewan boleh, biaya tambahan tidak disebut) dan satu contoh hitung kamar dengan kode CONTOH-*.
- Hitungan handoff tidak berubah: balasan `partial` diawali teks Gemini, jadi terbaca sebagai `other` dan menghentikan hitungan.
- `kost-web`: `partial` diteruskan ke browser dan `chatEvents`; `suggest_contact` true untuk `answer` yang `partial`.

### 11.6 Set uji #2 (R18.7)

- `data/eval/uji-independen-pemilik-2/questions.csv`, label "uji independen pemilik repo #2", 10 pertanyaan asli pemilik, ditambah `README.md`.
- Kolom `expected` (`answer`, `partial`, `location`) dan `room_check` (aturan kamar terhadap data sintetis).
- `python -m pipelines.owner_independent_evaluation --set 2`. Lulus bila `reply_type` (dan `partial`) sesuai, semua kode kamar yang disebut atau dikirim tersedia, dan `room_check` terpenuhi.

### 11.7 Strategi uji

- **pytest:** tiap jenis syarat termasuk negasi, bukan-syarat, kasus `None`, hitungan dan alternatif, budget dengan kamar termurah terisi, jalur hitung tanpa embedding, penjaga dan pil lebih dulu, penilai tiga nilai, `partial` di riwayat, lokasi dengan kata isian.
- **Vitest dan Playwright:** `partial` lama dan baru, `computed`, `chatEvents.partial`, tombol WhatsApp untuk jawaban `partial`.
- **Evaluasi ulang dengan Gemini sungguhan:** kedua set uji independen, RAG, percakapan, pil, dua putaran *guardrails*. Batas 500 panggilan baru per run.

## 12. Kamar tersedia di semua jalur, fasilitas bersama, ringkasan aturan, tamu menginap (4 Desember 2026, kontrak 0.17)

### 12.1 Penyebab (uji live #2)

- "Kamar mana yang ada parkir" (pil) dan set #1 K02 "kamar mandi dalam" memakai potongan `room_summary:facility-*`. Potongan itu menyebut semua kode kamar, dan `chunk.room_codes` membawa semua kamar ke konteks Gemini. Penjaga R16.3 hanya aktif di jalur hitung.
- Fasilitas bersama "Parkir" tercatat per kamar, sehingga ada potongan dan pil per kamar untuknya.

### 12.2 Ringkasan kamar dengan jumlah (R16.5–R16.8)

- `knowledge_base.py` memakai `room_query.is_available` (tersedia dan terkonfirmasi).
- Potongan fasilitas: `"Kamar tersedia dengan {f}: B-16. 18 kamar lain dengan {f} sedang terisi."`, ditambah `"{m} belum terkonfirmasi."` bila ada. Bila tidak ada yang tersedia: `"Belum ada kamar tersedia dengan {f}. ..."`.
- Ringkasan ketersediaan: kode kamar tersedia, lalu jumlah terisi dan belum terkonfirmasi. Ringkasan AC: kode kamar tersedia per kelompok, lalu jumlahnya. Ringkasan harga: rentang dari semua kamar, karena tidak menyebut kode.
- `chunk.room_codes` setiap ringkasan hanya kamar tersedia.

### 12.3 Kamar yang ditanya langsung dan penjaga di semua jalur (R16.7, R16.9, R16.10)

- `chat.directly_asked_codes(request, follow_up)`: kode kamar yang dikenal di pesan; bila lanjutan, juga di pesan pengguna sebelumnya.
- `_retrieval_plan`: potongan `room` milik kamar tidak tersedia dibuang kecuali kodenya ditanya langsung; potongan kamar yang ditanya langsung ditambahkan di depan bila belum terambil. Bila hasil retrieval kosong tetapi ada kamar yang ditanya langsung, rencana dibuat dari potongan kamar itu.
- `ChatPlan.allowed_codes` membawa kode yang ditanya langsung. `generate_chat_reply` memeriksa semua jalur: kode kamar tidak tersedia di luar `allowed_codes` menghasilkan `fallback` dengan log `output_guard_status`. (Sejak 4 Desember 2026, kamar `allowed_codes` yang disebut tanpa status tidak lagi diganti cadangan; lihat 14.)
- `_extract_reply_room_codes` hanya mengembalikan kamar tersedia atau `allowed_codes`, juga untuk cadangan `relevant_rooms[:5]`.
- Instruksi sistem mendapat aturan 12: kamar terisi atau belum terkonfirmasi tidak disebut kodenya, cukup jumlahnya, kecuali ditanya langsung, dan statusnya wajib disebut.

### 12.4 Fasilitas bersama (R19)

- `knowledge_base.facility_key(label)`: casefold, NFKD tanpa aksen, karakter non-alfanumerik menjadi spasi, spasi dirapatkan. Perbandingan memakai kunci tanpa spasi untuk kesamaan ("wi fi" = "wifi"), dan kunci berspasi untuk awalan dengan batas kata ("parkir" di depan "parkir motor").
- `is_shared_facility(label, profile)` dan `room_facilities(room, profile)` dipakai di potongan kamar, `room_facility_labels` (potongan fasilitas dan pil), `facility_overview_chunk`, dan `chat_prompts._room_fact`.
- Kalimat fasilitas bersama menjadi "… untuk semua penghuni". Instruksi sistem aturan 13: fasilitas bersama berlaku untuk semua penghuni; jangan menjawabnya dengan daftar kamar.

### 12.5 Ringkasan aturan dan tamu menginap (R20, R21)

- Modul baru `ml/app/services/chat_topics.py`:
  - `is_general_rules_question(text)` (R20.1–R20.2);
  - `rules_summary_chunks(request)`: potongan FAQ semua topik aturan, ditambah potongan profil `gender` bila FAQ `jenis_kost` tidak ada;
  - `stay_over_chunks(request)`: potongan FAQ `tamu` dan `sekamar_berdua` bila pesan memuat ungkapan menginap.
- `prepare_chat_plan`: penjaga → pil → ringkasan aturan (`topic_set="rules"`, tanpa embedding) → hitung → retrieval dengan potongan topik menginap di depan (`topic_set="stay_over"`) → kata kunci.
- Konteks ringkasan aturan memakai `build_retrieval_context` dengan penanda `"ringkasan_aturan": true`; instruksi `RULES_SUMMARY_RULES` meminta rangkuman apa adanya tanpa kesimpulan sendiri.
- Konteks jalur menginap memakai penanda `"topik_menginap": true`; instruksi `STAY_OVER_RULES` (R21.3) meminta aturan tamu dan sekamar berdua yang tercatat disampaikan, aturan menginap sendiri dinyatakan belum tercatat, tanpa kesimpulan boleh atau tidak menginap, dan `answerable: "partial"`. Ditambahkan setelah run pertama set #3 (`log-1066`): tanpa penanda itu penilai menilai `none` walau kedua FAQ ada di konteks.
- Router memanggil jalur ringkasan aturan sebelum embedding. Jalur menginap tetap memanggil embedding dan menggabungkan hasilnya.
- Log `chat_answer` mendapat `topic_set=rules|stay_over|-`.

### 12.6 Ukuran kamar (R22)

Berhenti pada kontrak 0.17: `roomLengthM` dan `roomWidthM` saat itu hanya ada di `AdminRoom`. Diganti §13 (kontrak 0.18).

### 12.7 Skrip data sekali jalan

- `web/scripts/shared-room-facility-cleanup.ts` (murni) dan `web/scripts/remove-shared-room-facilities.ts` (`npm run remove-shared-room-facilities -- --dry-run|--write`).
- Hanya menghapus entri `otherFacilities` yang setelah normalisasi (huruf kecil, spasi dirapatkan) persis "parkir" atau "parki". Tidak menyentuh field lain, termasuk `updatedAt`, status, dan harga. Penulisan per kamar dalam transaksi yang membaca ulang dokumen.
- Pengaman sama dengan `migrate-facilities`: tolak berkas kunci, emulator wajib proyek `demo-`. Baris target tidak mencetak ID proyek.
- Diuji di emulator: `--dry-run` tidak menulis, `--write` dua kali hanya mengubah sekali.

### 12.8 Strategi uji

- **pytest:** ringkasan dengan jumlah, pil dan retrieval tanpa kode kamar terisi, penjaga di jalur retrieval dan pil, pertanyaan kode kamar terisi secara langsung, tidak ada kamar tersedia yang cocok, fasilitas bersama (parkir, Wi-Fi, kontrol "Parki" dan fasilitas kamar biasa), ringkasan aturan (positif dan kontrol), menginap (dengan dan tanpa hasil retrieval).
- **Vitest dan emulator:** perencana dan skrip butir 6.
- **Evaluasi ulang dengan Gemini sungguhan:** set #1, #2, #3, RAG, percakapan, pil, dua putaran *guardrails*. Ambang dan `k` tidak diubah.

## 13. Ukuran kamar publik dan susunan jawaban sebagian (4 Desember 2026, kontrak 0.18)

### 13.1 Fakta kamar (R22.1, R22.2)

- `kost-web`: `PublicRoom` mendapat `roomLengthM` dan `roomWidthM` (`public-catalog` R2.12). `toMlRoom` mengirim `length_m` dan `width_m` (angka atau `null`).
- `kost-ml`: `ChatRoomFact.length_m` dan `width_m` bertipe `float | None = None`, `gt=0`, `le=20`. Field opsional, jadi `kost-web` lama yang tidak mengirimnya tetap diterima.
- `knowledge_base.room_area(room)`: `round(l * w, 2)` bila keduanya ada, selain itu `None`. `size_text(room)`: "ukuran 3 x 4 m (12 m²)" atau "ukuran belum tercatat"; angka memakai koma desimal dan tanpa nol di belakang.

### 13.2 Potongan dan konteks (R22.3, R22.4)

- `_room_chunk`: kalimat "Ukuran 3 x 4 m (12 m²)." atau "Ukuran belum tercatat." sesudah harga.
- Potongan baru `room_summary:size`: "Ringkasan ukuran kamar tersedia: dari … sampai …." atau "Ukuran kamar tersedia belum tercatat.", ditambah jumlah kamar tersedia yang belum tercatat ukurannya dan jumlah kamar terisi atau belum terkonfirmasi, tanpa kode. `room_codes` hanya kamar tersedia yang berukuran.
- `chat_prompts._room_fact` dan `_computed_room` mendapat `ukuran` dan `luas_m2`, atau `ukuran: "belum tercatat"`.

### 13.3 Jalur hitung ukuran (R22.5, R22.6, R17.6)

- `room_query`: `size_rank` berbasis kata di `room_type` dihapus. Urutan `largest` dan `smallest` memakai `room_area`; kamar tanpa ukuran tidak ikut hasil urutan ukuran.
- Pola `_SMALLEST` ("paling kecil", "terkecil", "paling sempit") dan `_SIZE_ASK` ("ukuran", "luas", "berapa meter", "meter persegi", "m2"). Pertanyaan ukuran tanpa urutan dibaca sebagai `largest` (daftar kamar tersedia dari yang terluas).
- Catatan `notes`: "{n} kamar tersedia belum tercatat ukurannya." atau, bila tidak ada satu pun yang tercatat, "Ukuran kamar tersedia belum tercatat di katalog." Tanpa alternatif kamar lain untuk pertanyaan ukuran.
- `_COMPUTED_CHUNK_KEYS` ditambah `room_summary:size`.
- Kode kamar yang disebut langsung tetap membuat parser mengembalikan `None` (R17.4); pertanyaan "kamar B-16 ukurannya berapa?" lewat retrieval dengan potongan kamar yang dipaksa masuk (R16.7).

### 13.4 Susunan jawaban sebagian (R23)

- `RETRIEVAL_JSON_RULES` dan `STAY_OVER_RULES`: untuk `partial`, Gemini WAJIB menyebut lebih dulu fakta terkait di konteks, baru bagian yang belum ada infonya, tanpa pertanyaan penutup dan tanpa arahan ke pengelola. Contoh few-shot `partial` dan contoh menginap diperbarui.
- `chat_faq.PARTIAL_CLOSING = "Ada hal lain yang ingin ditanyakan, kak?"`.
- `chat_faq.compose_partial_reply(text)`: buang kalimat tanya di ujung (berulang) dan kalimat `PARTIAL_OFFER` yang sudah ada, lalu `f"{isi} {PARTIAL_OFFER} {PARTIAL_CLOSING}"`. Dipakai `generate_chat_reply` menggantikan penempelan langsung.

### 13.5 Urutan deploy

`kost-ml` lebih dulu (B4), baru `kost-web` (B7). `ContractModel` menolak field tak dikenal (kontrak §1.2), jadi `kost-web` baru tidak boleh berbicara dengan `kost-ml` lama. `kost-ml` baru tetap menerima `kost-web` lama. Rollback dalam urutan terbalik: `kost-web` dulu, baru `kost-ml`.

### 13.6 Strategi uji

- **pytest:** potongan dan ringkasan ukuran, payload tanpa field dan di luar batas, parser terbesar, terkecil, dan ukuran, kode kamar yang ditanya langsung (tersedia dan terisi), tanpa ukuran sama sekali, susunan jawaban sebagian, kasus menginap dengan konteks tamu dan sekamar berdua.
- **Vitest, emulator, Playwright:** lihat `public-catalog` Task 17.
- **Evaluasi ulang dengan Gemini sungguhan:** set #1, #2, #3 (U03 `answer`), RAG, percakapan, pil, dua putaran *guardrails*. Data sintetis `data/simulated/rag-eval/knowledge-base.json` mendapat ukuran untuk sebagian kamar.

## 14. Status kamar yang ditanya kodenya (R24, 4 Desember 2026, kontrak 0.19)

### 14.1 Fungsi

- `chat_faq.split_sentences(text)` (sebelumnya `_sentences`) dipakai bersama oleh `compose_partial_reply` dan fungsi baru.
- `chat_faq.insert_before_closing(text, extra)`: memisahkan kalimat tanya di ujung (aturan yang sama dengan `compose_partial_reply`), lalu mengembalikan `isi + extra + kalimat tanya`.
- `chat.ensure_asked_room_status(reply, rooms, asked) -> (reply, added_codes)`:
  - pola kata status per status: tersedia (tanpa "tidak"/"belum" di depannya), terisi, belum terkonfirmasi; teksnya dari `knowledge_base.status_text`;
  - per kalimat: kode kamar yang disebut di kalimat itu menjadi "kamar aktif"; kalimat tanpa kode tetap memakai kamar aktif sebelumnya; bila hanya satu kamar ditanya, kamar itu aktif sejak awal;
  - status dianggap disebut bila kata status yang tepat muncul di kalimat dengan kamar aktif itu;
  - kamar yang belum disebut statusnya mendapat "Status kamar {kode}: {status}." lewat `insert_before_closing`, berurutan seperti `asked`.

### 14.2 Tempat dipanggil

- `generate_chat_reply`, sesudah semua penjaga keluaran (termasuk `names_unavailable_room`) dan sebelum `_extract_reply_room_codes`.
- Balasan biasa: `ensure_asked_room_status(cleaned, ...)`. Jawaban sebagian: dipanggil pada isi Gemini lebih dulu, lalu `compose_partial_reply`, sehingga urutannya isi, status, `PARTIAL_OFFER`, pertanyaan penutup. (`compose_partial_reply` membuang kalimat tanya di ujung, jadi kalimat status ada di ujung isi.)
- `names_asked_room_without_status` dihapus dari syarat cadangan.
- Log `chat_status_added count=N` (info) bila ada kalimat yang ditambahkan; tanpa teks dan kode.

### 14.3 `allowed_codes` di semua jalur

- Retrieval dan menginap sudah membawa `directly_asked_codes(request, follow_up)`.
- Pil, ringkasan aturan, dan kata kunci FAQ kini membawa `directly_asked_codes(request, False)` (pil dan aturan tidak memakai lanjutan; kata kunci memakai `follow_up` dari route).
- Jalur hitung tidak berubah: kode kamar di pesan membuat parser mengembalikan `None` (R17.4).

### 14.4 Batas yang diketahui

- Bila Gemini menyebut status yang salah (misalnya kamar tersedia disebut "tidak tersedia"), kalimat status yang benar tetap ditambahkan sehingga balasan memuat dua pernyataan yang bertentangan. Kasus ini tidak ditangani dan dicatat apa adanya.
- Kalimat status bisa terasa berulang bila Gemini menyebut status dengan kata lain ("masih kosong", "sudah ada penghuni").

### 14.5 Strategi uji

- pytest `ml/tests/test_chat_asked_status.py`: tiga status, status sudah disebut, "tidak tersedia", dua kamar, jawaban sebagian, lanjutan, jalur aturan dan kata kunci, tanpa kode, kamar tidak tersedia yang tidak ditanya, log.
- Evaluasi ulang dengan Gemini sungguhan dan uji live dua pesan ("kamar B-16 ukurannya berapa?", "kamar A-2 ukurannya berapa?").
