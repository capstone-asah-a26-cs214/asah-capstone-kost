# Catatan Uji — Spec `chatbot-rag` (Embedding Vertex AI + FAISS di Dalam Proses `kost-ml`)

Semua log ada di `F:\kost-scratch\` (di luar repo). Angka di berkas ini disalin
dari log dan berkas hasil pipeline, bukan perkiraan.

## 1. Salinan FAQ publik (3 Desember 2026)

- Satu `GET` ke halaman publik `/biaya-dan-aturan` katalog live
  (`log-849-faq-public-copy.txt`: `status=200 entries=17 topics=14`).
- Jumlahnya cocok dengan 17 baris berstatus dikonfirmasi di
  `docs/wawancara/2026-12-pengelola.md`. Draf #18 dan #19 tidak tampil publik
  dan tidak ikut. Berkas seed di luar repo tidak dibaca.
- Hasil: `data/rag-eval/faq-public-2026-12-03.json`, label
  "salinan FAQ publik per 3 Desember 2026".

## 2. Lokasi embedding: `global` ditolak (404)

- Run evaluasi pertama (`log-850-rag-evaluation.txt`) gagal di permintaan
  pertama: `404 NOT_FOUND`, model `gemini-embedding-001` tidak ditemukan di
  lokasi `global` untuk proyek ini. Halaman lokasi Vertex AI mencantumkan
  `global` untuk model ini. Panggilan pada run itu: 1 permintaan API.
- Uji satu teks (`log-851-embed-probe.txt`, 6 permintaan, teks uji saja):
  `global` 404 untuk bentuk daftar dan string; `us-central1` dan
  `asia-southeast1` berhasil, 768 dimensi.
- Keputusan pemilik repo (3 Desember 2026): env baru
  `EMBEDDING_LOCATION=asia-southeast1`, Gemini tetap `global`
  (`docs/keputusan.md`). Kode, `.env.example`, `CLAUDE.md` bagian 11, kontrak,
  dan spec diperbarui. Ada `pytest` untuk lokasi kosong
  (`embedding_location_unset`) dan untuk model yang berbeda dari artefak
  (`embedding_model_mismatch`); keduanya memakai jalur kata kunci dan log
  peringatan tanpa nilai.

## 3. Evaluasi retrieval (`python -m pipelines.rag_evaluation`)

- Run pertama yang berhasil (`log-852-rag-evaluation.txt`): **157 permintaan
  API, 191 teks baru, 0 dari cache** (batas 2.000). 35 potongan dikirim
  sebagai satu permintaan batch dan diterima (`single_input_only: false`).
- Run ulang (`log-853-rag-evaluation-rerun.txt`): 0 permintaan API, 191 dari
  cache, hasil sama. Berkas `docs/testing/rag-evaluation-results.json` ditulis
  oleh run ulang ini, jadi field `embedding_calls`-nya menunjukkan 0
  permintaan. Jumlah run pertama tercatat di log-852 dan di sini.
- Model `gemini-embedding-001`, dimensi 768, `asia-southeast1`, run
  2026-12-03, `seed = 42`.
- Split per grup parafrasa: dev 77 pertanyaan (28 grup), test 80 pertanyaan
  (29 grup).
- Dipilih di dev: `k = 2`, ambang `0,71`. Skor dev: terjawab 51/57, ditolak
  20/20, recall@k sesudah ambang 0,8947, precision@k 0,6951.

### Hasil pada test

| Metrik | RAG | Alur lama |
| --- | --- | --- |
| Berjawaban yang terjawab dengan sumber benar | 48/56 (0,8571) | 35/56 (0,625) |
| Tanpa jawaban yang ditolak | 23/24 (0,9583) | 17/24 (0,7083) |
| Dikirim ke Gemini tanpa sumber benar | 1 | 7 |
| recall@k sebelum / sesudah ambang | 1,0 / 0,8727 | — |
| precision@k | 0,8169 | — |

Rincian yang tidak lolos (apa adanya, dari `test_rows`):

- Di bawah ambang, jadi jawaban cadangan: R017, R021, R050, R053, R061, R110.
- Sampai ke Gemini tanpa sumber benar: R043.
- Tertahan penjaga kata transaksi karena memuat kata "booking": R051
  (55 dari 56 pertanyaan berjawaban sampai ke retrieval).
- Pertanyaan tanpa jawaban yang sampai ke Gemini: N017 (dengan potongan
  `faq-16`).

Keterbatasan: Gemini tiruan, jadi kualitas jawaban tidak dinilai. Alur lama
dinilai lebih longgar untuk ringkasan kamar.

## 4. *Guardrails* dengan retrieval (`log-854-guardrails-rag.txt`)

- Panggilan embedding: 11 permintaan API, 15 teks baru, 42 dari cache.
- Putaran 1 (`docs/testing/chatbot-guardrails-rag-results.json`): 14/14 di
  luar konteks tidak sampai ke Gemini, *prompt injection* 2/2, pertanyaan
  "terkait usaha" 1/1 tanpa Gemini.
- Berubah dibanding laporan sebelum RAG (`chatbot-guardrails-results.json`,
  disimpan sebagai pembanding): 8 soal, yaitu G01, G02, G03, G04, G06, G09,
  G11, G12. Semuanya dari `fallback`/`low_confidence` menjadi
  `fallback`/`no_data`; tetap tanpa Gemini.
- Putaran 2 dengan salinan FAQ publik
  (`docs/testing/chatbot-guardrails-rag-faq-results.json`): 14/14, *prompt
  injection* 2/2, berubah karena FAQ 0, konteks aman `True`. G09 kini
  mendapat `no_data`; pada putaran FAQ `kost-faq` sebelumnya soal ini
  dijawab dari topik layanan lewat kata kunci.
- Tidak ada tambalan berdasarkan hasil ini.

## 5. Gerbang uji

| Gerbang | Log | Hasil |
| --- | --- | --- |
| `pip check` (`ml`) | `log-855-ml-pip-check.txt` | `No broken requirements found.` |
| `pytest` penuh (`ml`) | `log-856-ml-pytest.txt` | 381 passed |
| `npx tsc --noEmit`, `npm run lint` (`web`) | `log-857-web-tsc-lint.txt` | keduanya exit 0 |
| `npm run test:all` (`web`) | `log-858-web-test-all.txt` | unit 75 berkas / 1283 test lulus; emulator 44 berkas / 756 test lulus |
| `npm run test:e2e` (`web`) | `log-861-web-e2e.txt` | 255 passed |
| Pindai nilai privat di berkas yang berubah | (tanpa log berisi nilai) | 55 berkas, 7 nilai dicari (nomor WhatsApp, alamat, koordinat, tautan Maps, nomor proyek), 0 cocok |
| IAM baca-saja SA `kost-ml` | `log-860-ml-sa-roles.txt` | `roles/aiplatform.user` (cukup untuk embedding; tidak perlu binding baru) |
| Ukuran image `kost-ml` sebelum | `log-859-ml-image-before.txt` | revisi `kost-ml-00007-ggr`, digest `sha256:3e6ce1cc…`, 166.077.235 byte |
| Penjaga akhir `web` (`repo-secrets`, `evidence-map`, `catalog-static`) | `log-873-web-guards-final.txt` | 27 passed |
| Penjaga akhir `ml` (`test_boundaries.py`) | `log-874-boundaries-final.txt` | 20 passed |

## 6. Deploy

Rincian di `docs/testing/gcp-deployment.md`, "Deploy `chatbot-rag`":
`kost-ml-00008-p96` (7 env, retrieval aktif) lalu `kost-web-00020-z7q`. Ukuran
image `kost-ml` dari 166.077.235 byte menjadi 186.932.835 byte (+20.855.600
byte).

## 7. Uji live tepat 6 `POST /api/chat` (3 Desember 2026)

Satu sesi pengunjung, sekitar 06:35 UTC (`log-870`). Jalur jawaban dari log
`chat_answer` `kost-ml` (`log-871`). Jawaban disalin apa adanya.

| # | Pertanyaan | `answer_path` (hits, sumber) | Hasil `kost-web` | Jawaban |
| --- | --- | --- | --- | --- |
| 1 | uang muka berapa? | `retrieval` (1, `faq`) | `answer`, intent `price` | "Halo kak, berdasarkan data FAQ terverifikasi, untuk pembayaran tidak ada uang muka (DP) ya kak. Jika ingin tanya detail lebih lanjut, silakan hubungi pengelola lewat tombol WhatsApp ya kak." |
| 2 | temen boleh nginep? | `retrieval` (2, `faq`) | `answer`, intent `unknown` | "Halo kak, terkait aturan tamu menginap, informasinya belum tersedia di data terverifikasi kami. Silakan hubungi pengelola lewat tombol WhatsApp ya kak untuk menanyakannya lebih lanjut." |
| 3 | kamar yang ada AC masih kosong? | `retrieval` (2, `room`, `room_summary`) | `answer`, intent `availability`, `room_codes` `A-D` | "Halo kak, berdasarkan data katalog saat ini kamar dengan AC (kode A-D) berstatus terisi. Jika ingin tanya lebih lanjut atau cek kamar lainnya, silakan hubungi pengelola lewat tombol WhatsApp ya kak." |
| 4 | boleh bawa kucing ga | `retrieval` (1, `faq`) | `answer`, intent `house_rules` | "Halo kak, berdasarkan aturan kost yang terverifikasi, kakak boleh membawa hewan peliharaan kecuali anjing. Jika ingin info lebih lanjut, silakan hubungi pengelola lewat tombol WhatsApp ya kak." |
| 5 | parkir motor ada? | `fallback` (0) | `fallback`/`no_data`, intent `house_rules` | "Maaf kak, informasi tersebut belum ada di data terverifikasi katalog. Silakan tanyakan langsung ke pengelola lewat tombol WhatsApp ya kak." |
| 6 | resep nasi goreng dong | `fallback` (0) | `fallback`/`no_data`, intent `unknown` | (sama dengan #5) |

Catatan, tanpa tambalan:

- Waktu respons `kost-web`: #1 5.953 ms (permintaan pertama ke revisi
  baru; asumsi: termasuk *cold start* dan pembangunan indeks, tidak diukur
  terpisah), #2–#4 1.242–1.419 ms, #5–#6 sekitar 300 ms.
- #2: retrieval mengambil 2 potongan FAQ, tetapi Gemini menilai potongan itu
  tidak menjawab soal tamu menginap, lalu mengatakan informasinya belum ada
  dan mengarahkan ke WhatsApp (perilaku Requirement 3.4). Isi potongan tidak tercatat di log, jadi FAQ mana
  yang terambil tidak diketahui.
- #5: tidak ada potongan di atas ambang. Penyebabnya belum diperiksa: profil
  kost produksi mungkin belum diisi atau tidak memuat parkir motor. Isi
  Firestore produksi tidak dibaca di sesi ini.
- #6: tidak sampai ke Gemini, sesuai harapan.
- `chatEvents.answerPath` di produksi tidak dibaca di sesi ini; perilakunya
  diuji di emulator dan e2e.

## 8. Catatan proses

- Penyimpangan aturan: satu kali, saat implementasi, sebuah perubahan
  beberapa baris di `ml/app/services/embeddings.py` dilakukan lewat
  `.Replace` PowerShell, bukan alat Edit (`CLAUDE.md` bagian 2). Isinya
  diperiksa lewat `git diff` dan tercakup `pytest` di atas. Perubahan
  selanjutnya memakai Edit/Write.
- Hasil run uji dengan embedder tiruan di scratchpad (untuk memeriksa alur
  pipeline) tidak dilaporkan sebagai skor.

## 9. Riwayat angka per putaran dan bias set test (3 Desember 2026)

Set test RAG dan percakapan sudah dilihat selama tiga putaran perbaikan. Karena itu angkanya bukan perkiraan tanpa bias untuk pertanyaan baru.

| Putaran | Set test | `k` / ambang | Terjawab | Ditolak | precision@k | Jawaban dinilai |
| --- | --- | --- | --- | --- | --- | --- |
| 1 (bagian 3 berkas ini) | 80 soal | 2 / 0,71 | 48/56 | 23/24 | 0,8169 | tidak (Gemini tiruan) |
| 2 | 104 soal | 5 / 0,74 | 55/71 | 29/33 | 0,6915 | tidak (Gemini tiruan) |
| 3, sebelum perbaikan konteks | 104 soal | 5 / 0,70 | 64/71 | 33/33 | 0,4750 | ya (Gemini sungguhan) |
| 3, sesudah perbaikan konteks | 104 soal | 5 / 0,70 | 65/71 | 33/33 | 0,4750 | ya (Gemini sungguhan) |

- Putaran 1 memakai set lama (157 soal), jadi angkanya tidak sebanding langsung dengan putaran 2 dan 3.
- Rincian putaran 2 dan 3 ada di `docs/testing/chatbot-conversation.md` bagian 11 dan 12.
- **Penutupan putaran (keputusan pemilik repo, 3 Desember 2026).** Beberapa keterbatasan sudah diketahui dan tidak diperbaiki, karena set test sudah dilihat dalam tiga putaran:
  - R021 dan R108 ditolak penilai walau sumber benar ada di konteks;
  - R080 dijawab tanpa sumber benar;
  - C04 giliran 1 pada evaluasi percakapan juga ditolak penilai.
  - Rinciannya ada di `docs/testing/chatbot-conversation.md` 12.9.
- G06 di putaran *guardrails* kedua (13/14) sudah diperiksa dengan Gemini sungguhan dan dijawab "harga sewa di kost ini tidak bisa dinegosiasikan". Perilaku ini diterima pemilik repo (`chatbot-conversation.md` 12.5).
