# Design — Spec `chatbot-rag`

> **Status:** disetujui pemilik repo sekaligus bersama `requirements.md` dan `tasks.md`, 3 Desember 2026.

## 1. Gambaran

```
browser -> kost-web /api/chat
             | baca rooms (verified, aktif, bukan simulasi), faqEntries (verified, aktif),
             | siteSettings/kostProfile (3 isian)
             v
           kost-ml POST /chat  (ID token SA kost-web)
             1. penjaga deterministik (injeksi, data sensitif, kata transaksi, kode tak dikenal)
             2. classifier spec 10 (statistik + blok out_of_scope tanpa potongan)
             3. retrieval: potongan -> embedding Vertex AI -> FAISS IndexFlatIP (memori) -> top-k >= ambang
                  ada potongan   -> Gemini hanya dari potongan             (answer_path=retrieval)
                  tidak ada      -> klarifikasi / tolak / cadangan no_data (answer_path=fallback)
             4. retrieval mati/gagal -> kata kunci FAQ (kost-faq R6)        (answer_path=keyword)
                                       -> tidak cocok: cadangan            (answer_path=fallback)
             5. penjaga keluaran untuk semua jawaban Gemini
```

Kenapa FAISS di dalam proses:
- Basis pengetahuan kecil: sekitar 20 kamar, paling banyak 30 FAQ, 3 profil, dan 3 ringkasan, jadi kurang dari 60 potongan.
- Layanan vector database terpisah menambah biaya, kredensial, dan titik gagal, tanpa manfaat pada ukuran ini.
- `kost-ml` tetap stateless: cache hanya mempercepat permintaan berikutnya pada instance yang sama, dan aman hilang saat instance mati.

## 2. Komponen

| Berkas | Isi |
| --- | --- |
| `ml/app/services/embeddings.py` | Protocol `Embedder.embed(texts, task) -> list[list[float]]`. `VertexAIEmbedder` (`google-genai` mode Vertex, impor lambat, `EmbedContentConfig(task_type, output_dimensionality)`). Batch dicoba lebih dulu; bila ditolak karena jumlah input, turun ke satu teks per panggilan secara paralel (8 thread). Error dipetakan ke `EmbeddingTimeoutError`, `EmbeddingQuotaError`, `EmbeddingPermissionError`, dan `EmbeddingProviderError`. `EmbedderNotConnected` selalu gagal. |
| `ml/app/services/knowledge_base.py` | `Chunk(source_type, source_id, text, room_codes)`, `build_chunks(rooms, faq, profile)`, dan `knowledge_base_hash(chunks)` (sha256 dari JSON terurut). |
| `ml/app/services/retrieval.py` | `RetrievalConfig` dibaca dari `rag-retrieval-config.json`. `Retriever` dengan `search(message, chunks) -> RetrievalResult(hits, failure)` untuk route dan `rank(message, chunks)` (error tidak ditangkap) untuk pipeline, cache vektor LRU 512 entri, cache indeks LRU 8 entri, dan `threading.Lock`. `disabled_reason(...)` memutuskan aktif/nonaktif. |
| `ml/app/services/chat.py` | Penjaga deterministik (tetap), `prepare_chat_plan` baru, `build_retrieval_context`, dan `generate_chat_reply` dengan penjaga keluaran untuk semua jalur Gemini. |
| `ml/app/services/chat_legacy.py` | Alur lama `prepare_legacy_chat_plan`, salinan perilaku sebelum spec ini. Dipakai pembanding `pipelines.rag_evaluation` dan test, tidak dipakai route. |
| `ml/app/services/chat_prompts.py` | Aturan sistem tambahan: jawab hanya dari potongan; bila potongan tidak menjawab, katakan belum ada informasinya. Konteks retrieval tetap di bawah header `FAKTA TERVERIFIKASI` sebagai JSON `{intent: "retrieval", site_name, rooms, faq, profile}`, supaya `_sent_context` *guardrails* tetap terbaca. |
| `ml/app/schemas/chat.py` | `ChatKostProfile` (ketat), `ChatRequest.profile`, `ChatResponse.answer_path`. |
| `ml/app/routers/chat.py` | Classifier, lalu penjaga, lalu retrieval di worker thread (`anyio.fail_after(4)`), lalu Gemini, lalu log `chat_answer`. |
| `ml/app/config.py` | `EMBEDDING_MODEL` dan `EMBEDDING_LOCATION` opsional (`Settings.embedding_model`, `Settings.embedding_location`). Embedding memakai `EMBEDDING_LOCATION`; Gemini tetap `GOOGLE_CLOUD_LOCATION`. |
| `ml/pipelines/rag_evaluation/` | Validasi data, split, `CachingCountingEmbedder`, grid dev, metrik test, pembanding lama, penulisan hasil dan konfigurasi. |
| `ml/pipelines/chatbot_guardrails/` | Opsi `--embedder vertex` dan `--faq-public`. |
| `web/lib/server/ml-client.ts` | `toMlProfile` (allow-list), `answer_path` opsional di skema respons, dan `answerPath` di meta. |
| `web/app/api/chat/route.ts` | Membaca profil (gagal tidak fatal) dan mencatat `answerPath`. |
| `web/lib/server/chat-events.ts` | Field `answerPath`. |

## 3. Potongan (Requirement 1.5)

| `source_type` | `source_id` | Teks (bahasa Indonesia) |
| --- | --- | --- |
| `room` | kode kamar | "Kamar {kode}{ (nama)}: tipe {tipe}, {ber-AC / tanpa AC}, {rumah depan / belakang}. Harga sewa Rp{harga} per bulan / belum tercatat. Fasilitas kamar: {daftar}. Status: tersedia / terisi / belum terkonfirmasi." |
| `faq` | `faq-{nomor urut}` sesuai urutan request | "Aturan dan info kost, topik {label topik}. Pertanyaan: {question} Jawaban: {answer}" |
| `profile` | `gender` | "Jenis kost: kost putra, khusus penghuni laki-laki." (atau putri / campur) |
| `profile` | `shared-<slug label>` (putaran 2; menggantikan `shared_facilities` gabungan) | Satu per fasilitas, kalimat alami. Contoh: "Kost ini punya parkir motor untuk penghuni.", "Kost ini dipasang CCTV.", "Kost ini dekat minimarket atau warung." Label yang tidak dikenal: "Kost ini punya {label} untuk penghuni." |
| `profile` | `nearest_campus` | "Kampus terdekat dari kost: {kampus}, jarak sekitar {x} km." |
| `room_summary` | `ac` | "Ringkasan kamar ber-AC dan tanpa AC. Kamar ber-AC: {kode (status)}. Kamar tanpa AC: {kode (status)}." |
| `room_summary` | `availability` | "Ringkasan ketersediaan kamar. Tersedia: {kode}. Terisi: {kode}. Belum terkonfirmasi: {kode}." |
| `room_summary` | `price` | "Ringkasan harga sewa kamar per bulan. Termurah Rp..; termahal Rp..; kamar ber-AC Rp..–Rp..; kamar tanpa AC Rp..–Rp.." |
| `room_summary` | `facility-<slug label>` (putaran 2) | "Kamar dengan {label}: {kode}, {kode}." Satu per label fasilitas kamar yang dimiliki minimal satu kamar, kecuali AC. `room_codes` berisi kamar itu. |
| `room_summary` | `facilities` (uji independen, R1.12) | "Ringkasan fasilitas yang tercatat di katalog. Fasilitas di semua kamar: {label}. Fasilitas di sebagian kamar: {label}. Fasilitas bersama kost: {label}." Bagian yang kosong tidak ditulis. AC dihitung dari `has_ac`. `room_codes` kosong. |
| `profile` | `location` (uji independen, R1.11) | "Alamat, lokasi, dan letak di peta Google Maps." Tanpa kata "kost", yang ada di hampir semua pertanyaan, supaya pertanyaan umum ("info kost dong") tidak jatuh ke potongan ini. Hanya bila `site.address` tidak kosong dan ada potongan lain, sehingga basis pengetahuan kosong tetap tanpa indeks (kata kunci lokasi tetap menjawab). Tanpa isi alamat; tidak pernah dikirim ke Gemini (`chatbot-conversation` R14.2). |

- Status simulasi atau `unconfirmed` selalu ditulis "belum terkonfirmasi".
- Slug: label di-casefold, huruf non-ASCII diturunkan ke ASCII, lalu setiap deret karakter selain huruf dan angka diganti satu tanda hubung. Contoh: "Wi-Fi bersama" menjadi `wi-fi-bersama`.
- Tidak ada potongan yang menyatakan fasilitas tidak ada. Konteks Gemini dari `profile:shared-*` hanya memuat fasilitas yang terambil, di `fasilitas_bersama`.
- Saat konteks dikirim ke Gemini, kamar dari potongan `room` dan `room_summary` diserialisasi dengan aturan ketersediaan yang sama dengan `build_limited_context` "availability", termasuk `status_note`.
- **Putaran 3, perbaikan konteks (keputusan pemilik repo, 3 Desember 2026):**
  - Untuk setiap potongan `room_summary` yang terambil (`ac`, `availability`, `price`, `facility-*`), kalimat potongannya (`Chunk.text`) ikut dikirim ke Gemini.
  - Kalimat itu masuk kunci konteks `ringkasan`, sebuah daftar string berurutan sesuai skor, tanpa duplikat. Kunci ini diletakkan sebelum `rooms`.
  - Kamar yang disebut potongan itu tetap dikirim di `rooms` seperti sebelumnya.
  - Alasan: pada evaluasi percakapan dengan Gemini sungguhan (`log-942`), pil `price_ac` dan `price_non_ac` (sumber `room_summary:price`) dinilai `answerable=false`. Konteksnya waktu itu hanya berisi 12 objek kamar, tanpa kalimat ringkasan harga.
  - Ini perbaikan penyusunan konteks. Teks dan aturan pembuatan pil tidak berubah.

- **4 Desember 2026, keputusan pemilik repo (R1.13–R1.14, `chatbot-conversation` design §12):**
  - `ac`: "Ringkasan kamar ber-AC dan tanpa AC. Kamar ber-AC tersedia: {kode}. {n} kamar ber-AC lain terisi. ..." dan sama untuk tanpa AC.
  - `availability`: "Ringkasan ketersediaan kamar kosong. Tersedia: {kode}. Terisi: {n} kamar. Belum terkonfirmasi: {m} kamar."
  - `facility-<slug>`: "Kamar tersedia dengan {label}: {kode}. {n} kamar lain dengan {label} sedang terisi." atau "Belum ada kamar tersedia dengan {label}. ...".
  - `room_codes` semua ringkasan hanya kamar tersedia. Ringkasan harga tetap rentang semua kamar.
  - Fasilitas kamar yang termasuk fasilitas bersama profil tidak masuk potongan `room`, `facility-*`, `facilities`, maupun konteks.

## 4. Alur `prepare_chat_plan` (Requirement 3)

1. Penjaga deterministik, dengan urutan:
   1. injeksi;
   2. data sensitif;
   3. kata tindakan transaksi (balasan baru `TRANSACTION_ACTION_REPLY`);
   4. kode kamar eksplisit yang tidak dikenal;
   5. kata kunci lokasi (`chatbot-conversation` R14.1), dijawab `location` tanpa embedding.
1a. Pil (`chatbot-conversation` R4.7), lalu ringkasan aturan (`chatbot-conversation` R20, tanpa embedding), lalu hitung kamar (`chatbot-conversation` R17, design §11.3): bila `parse_room_query` menemukan syarat, `ChatPlan(prompt, answer_path="computed")` dari hasil hitungan, tanpa embedding (R3.9).
2. `retrieval.hits` tidak kosong: bila hit teratas `profile:location`, jawab `location` tanpa Gemini; bila tidak, `profile:location` dibuang, lalu konteks dari potongan, lalu `ChatPlan(prompt, answer_path="retrieval")`. Potongan FAQ topik menginap (`chatbot-conversation` R21) digabung di depan; bila hasil kosong atau retrieval gagal, potongan topik itu sendiri menjadi konteks. Potongan kamar tidak tersedia dibuang kecuali kodenya ditanya langsung (`chatbot-conversation` R16.7).
3. `retrieval.failure` atau retrieval nonaktif: `match_faq_by_keyword`. Bila cocok, `answer_path="keyword"`; bila tidak, cadangan.
4. Tanpa potongan, dengan urutan:
   1. `ambiguous_or_general` yang yakin: `CLARIFICATION_REPLY`;
   2. `out_of_scope` yang yakin: `OUT_OF_SCOPE_REPLY`;
   3. lainnya: `NO_MATCH_REPLY` (`no_data`).

   Ketiganya `answer_path="fallback"`.

Classifier dijalankan sebelum penjaga, seperti sekarang. Hasilnya hanya dipakai untuk statistik dan langkah 4. Retrieval hanya dijalankan bila penjaga lolos, supaya pesan injeksi atau sensitif tidak dikirim ke layanan embedding.

## 5. Anggaran waktu

| Tahap | Batas | Catatan |
| --- | --- | --- |
| Classifier | 5 dtk (tetap) | Biasanya di bawah 50 ms. |
| Retrieval (embedding pertanyaan + pembangunan indeks bila cache kosong) | 4 dtk | Bila lewat, jalur kata kunci. Thread yang terpotong tetap mengisi cache vektor, jadi permintaan berikutnya lebih cepat. |
| Gemini | `GEMINI_TIMEOUT_SECONDS` (15, live) | Tetap. |
| `kost-web` ke `kost-ml` | `ML_TIMEOUT_SECONDS=20` (live) | 4 + 15 < 20. |

Risiko:
- Kuota embedding Vertex AI per menit belum diukur.
- Build pertama tiap instance membuat sekitar 60 embedding.
- Dokumentasi `gemini-embedding-001` menyebut satu teks per request REST, sedangkan contoh Python mengirim daftar. Hasil run evaluasi pertama (3 Desember 2026, `asia-southeast1`): satu request batch berisi 35 potongan diterima, jadi pemecahan ke satu teks per request tidak terpakai (`single_input_only: false`).
- Lokasi: `global` menjawab `404 NOT_FOUND` untuk model ini di proyek ini (3 Desember 2026), meski tercantum di halaman lokasi Vertex AI. `asia-southeast1` dan `us-central1` berhasil. Pemilik repo memilih `EMBEDDING_LOCATION=asia-southeast1`. Teks pertanyaan pengunjung dan basis pengetahuan diproses di region itu untuk embedding.

Semua kegagalan ini jatuh ke jalur kata kunci, bukan error.

## 6. Konfigurasi retrieval (`ml/artifacts/rag-retrieval-config.json`)

```json
{"embedding_model": "gemini-embedding-001", "output_dimensionality": 768,
 "top_k": <dari dev>, "min_similarity": <dari dev>, "selected_on": "dev",
 "generated_by": "python -m pipelines.rag_evaluation", "run_date": "<tanggal>"}
```

- Retrieval nonaktif bila berkas ini tidak ada, tidak sah, modelnya berbeda dari `EMBEDDING_MODEL`, atau `EMBEDDING_LOCATION` kosong. Log peringatan hanya menyebut alasan (`embedding_model_mismatch` dan seterusnya), tanpa nilai.
- Berkas ditulis oleh `pipelines.rag_evaluation`, bukan diisi tangan.
- Sejak 4 Desember 2026 (R5.16–R5.17), pipeline menulis hasil kalibrasi ke `docs/testing/rag-retrieval-config-candidate.json` dengan `source_run`. Berkas layanan hanya ditulis dengan `--promote`, yang menambah `promoted_from` (perintah, tanggal run, path dan sha256 laporan dan kandidat, jumlah panggilan Gemini). `load_retrieval_config` mengabaikan kunci tambahan. `--promote` ditolak bersama `--baseline-chunking` atau `--dry-run`, dan bila path kandidat sama dengan path layanan.
- Putaran 2 menambah `"out_of_scope_below": <dari dev>` (`chatbot-conversation` R10). Kunci ini opsional: tanpa kunci, perilaku lama. Nilai di atas `min_similarity` membuat berkas tidak sah.

## 7. Evaluasi

- **Data:**
  - `data/rag-eval/faq-public-2026-12-03.json`: 17 entri dengan id `faq-01` sampai `faq-17` dan label "salinan FAQ publik per 3 Desember 2026". Teksnya dari halaman publik `/biaya-dan-aturan`.
  - `data/rag-eval/faq-public-2026-12-04.json` (dipakai sejak 4 Desember 2026): salinan baru dari halaman yang sama, dibaca 4 Desember 2026 pukul 03.04 UTC, setelah pemilik repo mengubah faq-09 menjadi DP dan deposit. Salinan 3 Desember tetap disimpan untuk mengulang hasil lama.
  - `data/simulated/rag-eval/knowledge-base.json`: kamar `SIM-*` dan profil sintetis, dengan `label` berawalan "DATA SIMULASI".
  - `data/simulated/rag-eval/questions.csv`.
- **Definisi:**
  - *Sumber benar*: salah satu dari `expected_sources`.
  - *Terjawab*, untuk pertanyaan berjawaban: Gemini dipanggil dan konteksnya memuat minimal satu sumber benar.
  - *Ditolak*, untuk pertanyaan `none`: Gemini tidak dipanggil.
  - Alur lama dinilai dengan definisi yang sama. Konteksnya diurai dari prompt: kode kamar dari `rooms`, FAQ dari pasangan pertanyaan dan jawaban, profil tidak pernah ada.
  - Gemini tidak dinilai, karena keduanya memakai Gemini tiruan. Ini keterbatasan yang ditulis.
- **Pembanding lama:** `prepare_legacy_chat_plan` dengan classifier artefak sungguhan dan basis uji yang sama, tanpa `profile` karena alur lama tidak mengenalnya.
- **Keluaran:** `docs/testing/rag-evaluation-results.json` dan `ml/artifacts/rag-retrieval-config.json` (sejak 4 Desember 2026: `docs/testing/rag-retrieval-config-candidate.json`; berkas layanan hanya dengan `--promote`, lihat §6).
- **Putaran 2 (R5.10–R5.12):**
  - Nilai sumber `off_topic` menandai pertanyaan di luar topik. Grup dibagi berstrata (berjawaban, `none`, `off_topic`).
  - *Ditolak* tetap berarti Gemini tidak dipanggil, baik untuk `none` maupun `off_topic`.
  - Ambang bawah dipilih di dev setelah `k` dan ambang jawab. Di test dilaporkan:
    - persentase `off_topic` yang dijawab `out_of_scope`;
    - persentase `none` yang dijawab `no_data` atau `clarify`;
    - jumlah pertanyaan berjawaban dengan skor teratas di bawah ambang bawah.
  - `--baseline-chunking` memakai `pipelines/rag_evaluation/baseline_chunks.py`, salinan beku pemotongan sebelum putaran 2, khusus evaluasi.
    - Pemetaan harapan: `profile:shared-*` menjadi `profile:shared_facilities`; `room_summary:facility-*` dibuang. Pertanyaan yang harapannya kosong setelah dibuang ditandai dan dilaporkan.
    - Keluaran: `docs/testing/rag-evaluation-results-before-chunking.json`. Config tidak ditulis.
- **Putaran 3 (R5.13–R5.15):**
  - `--judge` mengganti definisi:
    - *terjawab* berarti `reply_type=answer` dari `generate_chat_reply` dengan Gemini sungguhan (lewat `pipelines/gemini_cache.CachedGemini`), dan konteks memuat sumber benar;
    - *ditolak* berarti `reply_type` bukan `answer`.
  - Potongan yang terkirim selalu awalan dari top-5 yang terurut. Karena itu setiap soal paling banyak punya 5 prompt berbeda di seluruh grid, dan semuanya dihitung lebih dulu terhadap anggaran 500.
  - Hasil "sebelum" adalah salinan `rag-evaluation-results.json` putaran 2, disimpan sebagai `rag-evaluation-results-before-judge.json` sebelum run.
  - Rincian ada di `chatbot-conversation` design 9.5.
  - **Run ulang setelah perbaikan konteks ringkasan:**
    - `k` dan ambang jawab dipilih ulang hanya dari dev, dengan grid `k` 1–5 (sama dengan putaran 2) dan ambang 0,60–0,80.
    - Prompt tetap paling banyak 5 per soal, karena yang terkirim selalu awalan dari top-5.
    - Hasil run pertama putaran 3 disimpan di luar repo sebagai pembanding kedua. Laporan menulis tiga kolom: putaran 2, putaran 3 sebelum perbaikan konteks, dan putaran 3 sesudahnya.
  - **Keterbatasan:** set test RAG dan percakapan sudah dilihat selama tiga putaran perbaikan. Karena itu angkanya bukan perkiraan tanpa bias untuk pertanyaan baru.
- **4 Desember 2026 (R5.18–R5.19):**
  - `Judge.outcome` mencatat `CachedGemini.failures` sebelum memanggil `generate_chat_reply`. Bila bertambah, panggilan diulang paling banyak 2 kali (`JUDGE_RETRIES`). Bila tetap gagal, `GeminiCallFailed` dilempar dan tidak ada berkas yang ditulis. Batas anggaran yang tercapai langsung melempar `GeminiBudgetExceeded`. Laporan mencatat `retried_calls`.
  - `_decide` mengembalikan juga kunci sumber di konteks: `plan.retrieval_used.hits` bila ada (jalur retrieval, pil, aturan, menginap), selain itu hasil pencarian di atas ambang (jalur hitung, tidak berubah).
  - `answered` memakai definisi baru; `answered_search_hits_only` memakai definisi lama; `answered_definition_changed` memuat id yang bertambah dan berkurang. `sent_to_gemini_without_correct_source`, `answer_without_correct_source`, dan `facility_answered` memakai definisi baru. recall@k dan precision@k tetap dari hasil pencarian.
  - Alasan: pada run 4 Desember 2026, R081 dan R082 ("SIM-D3 kosong gak?") dijawab dengan potongan kamar yang dipaksa masuk, tetapi metrik lama menghitungnya tidak terjawab.

## 8. Strategi uji

- `pytest`:
  - `FakeEmbedder`: vektor deterministik dari kata ter-hash, tanpa jaringan;
  - potongan, termasuk bahwa alamat tidak masuk;
  - cache;
  - ambang dan k;
  - status nonaktif;
  - urutan alur a–d;
  - jalur cadangan untuk timeout, 403, dan 429;
  - `answer_path`;
  - penjaga keluaran di jalur retrieval;
  - validasi `profile` 422;
  - `test_boundaries` (tidak ada string "token", tidak ada database);
  - `test_requirements`;
  - `test_openapi`.
- `web`:
  - `ml-client.test.ts`: allow-list profil dan `answer_path`;
  - emulator `chat-route.test.ts`: profil dan `answerPath`;
  - `chat-events.test.ts`;
  - e2e `chatbot-widget.spec.ts`: kunci `chatEvents`.
- Live: 6 `POST /api/chat` yang diminta pemilik repo, jalurnya dibaca dari log `chat_answer`.
