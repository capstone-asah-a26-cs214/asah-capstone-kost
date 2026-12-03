# Status proyek

Diperbarui 3 Desember 2026. Dibaca di awal sesi; tiap sesi hanya memperbarui
bagian yang berubah (`CLAUDE.md` bagian 2). Riwayat per sesi dan lingkungan
kerja ada di `docs/testing/project-foundation.md`.

## Ringkasan

Katalog online kamar Kost Umik Susi, Surabaya. Repo pribadi sebagai pembanding
versi tim capstone Asah 2026 (A26-CS214). Stack-nya sengaja menyimpang dari
Project Plan (`docs/keputusan.md`, "Penyimpangan dari Project Plan").

Selesai: spec 1 sampai 6 (`project-foundation` sampai `popular-rooms`), spec 8
(`chatbot-question-dataset`), spec 10 (`question-classification`, 1 Des 2026),
spec 11 (`model-service-chatbot`, aktif di live `gemini-3.5-flash-lite` `LOW`,
2 Des 2026), spec `room-filter`, spec `room-promotion` (pencabutan label QR),
spec `business-indicators` (4 sumber trafik), spec `responsive-public` (5 ukuran layar), spec `price-prediction` (**v4 kos-saja + kampus** & integrasi Tahap 2 panel), spec `kost-faq` (FAQ `faqEntries`, `/pengelola/faq`, `/biaya-dan-aturan`, `POST /chat` FAQ + penjaga rekening/bukti bayar, skrip `seed-interview`, 2 Des 2026; revisi R6 pencocokan kata kunci FAQ, 3 Des 2026),
spec 7 `room-data-analysis` (luring, revisi 1 kos-saja + listrik, draf menunggu tinjauan pemilik, 2 Des 2026), spec `chatbot-rag` (embedding Vertex AI + FAISS di dalam proses `kost-ml`, aktif di live, 3 Des 2026), spec `chatbot-conversation` (jenis tanggapan, saran, ingatan percakapan, aktif di live, 3 Des 2026),
dan `docs/panduan-pengelola.md` (`web/tests/manager-guide.test.ts`). Arahan
tampilan di `docs/tampilan.md`; cara menjalankan di `README.md`.

## Stack

- `web` (Node.js >= 24.12.0; image 24.16.0): Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3, Tailwind CSS 4.3.5,
  Zod 4.6.7, `firebase-admin` 14.5.1, `firebase` 13.4.0 (hanya halaman masuk),
  `sharp` 0.35.5, `qrcode-generator` 2.0.4; huruf lewat `next/font`. Uji: Vitest (`npm run test:all`) dan Playwright (`npm run test:e2e`), keduanya wajib lulus sebelum centang untuk task `web`.
- `ml`: Python 3.12.10 di venv `ml/.venv` (tidak dilacak); runtime `requirements.txt` (`fastapi 0.165.0`, `uvicorn 0.54.0`, `pydantic 2.14.4`, `scikit-learn 1.9.1`, `pandas 3.1.2`, `google-genai 3.6.1` Vertex AI ADC, `faiss-cpu 1.16.0`, `numpy 2.5.5` + transitif); dev/pipeline `requirements-dev.txt` (`pytest 9.2.0`, `httpx 0.28.1`, `matplotlib 3.11.2` + transitif); semua dipin `==`. Image `python:3.12.16-slim-trixie`. Perintah di `README.md`.
- Google Cloud: Firestore dan bucket foto privat di `asia-southeast2`; Cloud
  Run dan Cloud Build untuk deploy.

## Status spec

| Spec | Fase | Disetujui |
| --- | --- | --- |
| `project-foundation` | Semua 62 task selesai. Dari 279 kriteria: 250 lulus, 8 lulus sebagian (`14.14` & `17.6` di spec 12), 2 belum diuji (`8.15`, `14.15` [nyata]), 19 dikerjakan spec lain ([layar]). Bukti: `docs/testing/project-foundation-bukti.md`. | Requirements, design, tasks: ya, 17–22 Nov 2026 (`docs/keputusan.md`). T1–T67 dan Kontrak v0.5: ya. |
| `admin-auth` | 10 dari 10 task selesai (23 Nov 2026). Lulus kecuali R2.7, R2.9, R3.4, R6.3 (sebagian) dan R3.8, R5.4 ([nyata]). Bukti: `docs/testing/admin-auth.md`. | Semua fase: ya, 22 Nov 2026; A10, A11, K11, dan perubahan A2 diterima |
| `room-management` | 17 dari 17 task selesai (24 Nov 2026). Bukti: `docs/testing/room-management.md` ("Task 15"); R3.4, R3.5, R6.2, R8.6 sebagian; R11.7 [nyata]. | Semua fase: ya, 22 Nov 2026; K12–K15 dan task 17: ya |
| `public-catalog` | 18 dari 18 task selesai (23–24 Nov 2026; Task 14 Google Maps & Task 15 tautan kamar di pesan WA, 30 Nov 2026; Task 16, 3 Des 2026: R3.10 dicabut dan titik galeri di atas foto, aktif di `kost-web-00019-7jp`). Lulus kecuali R3.5 (sebagian) dan R3.8, R4.8, R5.7 ([nyata]). Bukti: `docs/testing/public-catalog.md`. | Semua fase: ya, 22–23 Nov 2026; C11–C24, revisi 30 Nov 2026: ya; pencabutan R3.10: ya, 3 Des 2026 |
| `room-dashboard` | 7 dari 7 task selesai (24 Nov 2026). Semua 31 kriteria lulus; tanpa [nyata]. Bukti: `docs/testing/room-dashboard.md`. | Semua fase: ya, 24 Nov 2026; D1–D5 diterima |
| `popular-rooms` | 7 dari 7 task selesai (24–25 Nov 2026). Semua 32 kriteria lulus (data emulator saja, R3.3). Indikator "Kamar paling diminati" tidak diklaim. Bukti: `docs/testing/popular-rooms.md`. | Semua fase: ya, 24 Nov 2026; P1–P6 diterima |
| `chatbot-question-dataset` | 9 dari 9 task selesai (29 Nov 2026). 248 baris / 76 grup (222 `team_authored` + 26 `interview_informed`; `real_anonymized = 0`; rasio `1,47:1`), 100% `reviewed` oleh `Abhista` (`final_reviewed`, `ready_for_spec_10: true`). `train` 200/61 grup, `test` 48/15 grup, 0 kebocoran (`seed = 42`). Bukti: `docs/testing/chatbot-question-dataset.md`. | Semua fase & revisi: ya, 25–29 Nov 2026 (Jawaban 1–6; Q1–Q12; sesi tinjauan) |
| `question-classification` | 7 dari 7 task selesai + perbaikan pasca-tinjauan (1 Des 2026, luring, tanpa deploy `kost-ml`). `pipelines.question_classification` (`seed = 42`): terpilih `char_wb_tfidf_logreg` (`C=2.0`, `balanced`, CV `0,6557 ± 0,0862` vs A `0,5611`, baseline `0,0435`; ambang OOF `0,30`; *learning curve* masih naik `0,4824 -> 0,6557`); `test.csv` (48/15 grup, `simulated_only`): acc `0,8125`, macro-F1 `0,8139`. `POST /classify` (termasuk cek `package_versions` sebelum `joblib.load`) + `docs/openapi.json` + artefak tunggal di `ml/artifacts/`. Bukti: `docs/testing/question-classification.md`. | Semua fase, Jawaban 1–6, R7, `QC1`–`QC5`, & perbaikan pasca-tinjauan: ya, 1 Des 2026 (penahanan menunggu Andi dicabut) |
| `model-service-chatbot` | 9 dari 9 task selesai (1–2 Des 2026), aktif di produksi (`kost-ml-00003-crn` + `kost-web-00015-xx5`). `POST /chat` + `google-genai==3.6.1` Vertex AI ADC (`gemini-3.5-flash-lite` GA, `global`, `thinking=LOW`, `max_output_tokens=2048`, `15s`/`20s`) + aturan privasi + launcher mengambang ringkas (JS-only, `print:hidden`, 4 pil cepat, auto-grow textarea tanpa scrollbar 1 baris, privasi R4.10 padat + `Info`, launcher `×`); `pipelines.chatbot_guardrails` 14/14 luar konteks diblokir + 1/1 FAQ (`F01`); `chatEvents` metadata + tabel 30 hari di `/pengelola/indikator`. Bukti: `docs/testing/model-service-chatbot.md`. | Semua fase, Jawaban 1–12, R7–R8, R4.10 padat, `3.5 Flash-Lite LOW`, & `CB1`–`CB8`: ya, 1–2 Des 2026 |
| `room-data-analysis` | 9 dari 9 task selesai (Revisi 1 kos-saja, 2 Des 2026, luring, pemilik: Abhista; tanpa deploy/`web`). `pipelines.market_analysis` (`seed=42`, `9.500→9.309` bersih tanpa `102` kontrakan / `8.429` grup, `Rungkut` + 5 tetangga, `n>=10`, rujukan v3, definisi `RA10` & pemecahan `electricity_included` `RA11`, 0 koordinat/baris iklan) menghasilkan 6 CSV agregat (`data/clean/market-analysis/`), 4 grafik PNG (`docs/analysis/figures/`), notebook tipis (`ml/notebooks/analisis-pasar.ipynb`), kamus data, dan **draf** `docs/analysis/laporan-analisis-data.md` menunggu tinjauan pemilik repo (BQ1–BQ4 terjawab dengan keterbatasan; BQ5 `BELUM DAPAT DIJAWAB`). | Semua fase, `RA1`–`RA8`, & Revisi 1 `RA9`–`RA11`: ya, 2 Des 2026 (draf laporan menunggu tinjauan) |
| `clustering-comparison` | Belum dibuat; tidak lagi harus menunggu data UMKM (keputusan 29 Nov 2026), tetapi objek clustering dan sumber datasetnya menunggu keputusan pemilik repo. | Belum |
| `gcp-deployment` | Tahap A: **A1–A8 selesai; A9–A10 ditunda sampai presentasi/serah terima** (A11 belum). `CONTOH-01` `isActive: false` (`log-805`), digantikan kamar sungguhan yang diisi lewat panel (pemilik repo, 3 Des 2026). Tahap B: **B1–B10 selesai (1–2 Des 2026)** + deploy `price-prediction` Tahap 2, `kost-faq`, `chatbot-rag`, dan `chatbot-conversation` (3 Des 2026): `kost-ml-00009-zpt` privat (`roles/run.invoker` khusus SA `kost-web`, tanpa token `403`, 7 env, `gemini-3.5-flash-lite` GA `global` `LOW`, embedding `gemini-embedding-001` `asia-southeast1`, `POST /predict-price` v4, `POST /chat` RAG + kontrak 0.11, rollback `kost-ml-00008-p96`) & `kost-web-00021-dbr` (13 env, UTF-8 tanpa BOM, 0 error, rollback `kost-web-00020-z7q`). Bukti: `docs/testing/gcp-deployment.md`. | Semua fase, Tahap B, deploy `price-prediction` & `kost-faq`, & penundaan A9–A10: ya, 25 Nov–2 Des 2026 |
| `room-filter` | 4 dari 4 task selesai (1 Des 2026), terdeploy di `kost-web-00015-xx5`. Saringan server-side `/` via form GET (radio segmen + `<details>` HP); R2.2 lulus sebagian (tanpa JS, `F7`). Bukti: `docs/testing/room-filter.md`. | Semua fase & `F1`–`F8`: ya, 1 Des 2026 |
| `room-promotion` | 6 dari 6 task selesai (1 Des 2026), terdeploy di `kost-web-00015-xx5`. `/pengelola/bagikan` & `/pengelola/poster`; `/pengelola/poster/label` dicabut (Task 6: `307` tanpa sesi, `404` terautentikasi). Bukti: `docs/testing/room-promotion.md`. | Semua fase, `PR1`–`PR8`, & pencabutan label QR: ya, 1 Des 2026 |
| `business-indicators` | 8 dari 8 task selesai + revisi pencabutan `"label"` (1 Des 2026), terdeploy di `kost-web-00015-xx5`. `roomStatusEvents`, `/pengelola/indikator` (+ chatbot), 4 sumber (`poster\|bagikan\|tautan\|langsung`; `?dari=label`→`langsung`), `POST /api/visits`, `whatsappClickDays.bySource`, CSV. Bukti: `docs/testing/business-indicators.md`. | Semua fase, `BI1`–`BI9`, revisi `"tautan"`, & pencabutan `"label"`: ya, 1 Des 2026 |
| `responsive-public` | 15 dari 15 task selesai (Fase 1–3 termasuk perapian header/widget/textarea/tata letak & penjaga mojibake `KOST_ADDRESS`, 2 Des 2026; Task 15 titik galeri HP di atas foto, 3 Des 2026), terdeploy di `kost-web-00019-7jp`. Khusus `/` & `/kamar/{code}`, 13 tangkapan layar terbaru di `docs/testing/responsive-public/`. Bukti: `docs/testing/responsive-public.md`. | Semua fase & revisi `RP1`–`RP17`: ya, 1–2 Des 2026 |
| `price-prediction` | Task 1–24 selesai (Iterasi 1–4 + Tahap 2 panel + deploy `kost-ml-00004-czd` & `kost-web-00017-cv5` + uji HP Android pemilik). **v4 aktif** (`CV R² 0,7348`, `CV MAPE 17,10%`, Test `R² 0,7728` [target `>0,80` belum tercapai], `MAE Rp166.656`, `MAPE 16,19%`). Perbaikan pembulatan Rp5.000 & teks perbandingan Rungkut aktif di `kost-web-00017-cv5`. Bukti: `docs/testing/price-prediction.md`. | Semua fase, `PP1`–`PP24`: ya, 2 Des 2026 |
| `kost-faq` | Semua 21 task selesai. Task 11–21 adalah revisi R6 dan R6.1a, 3 Des 2026: pertanyaan tidak yakin atau `out_of_scope` tanpa kata tindakan transaksi (kedua cabang) yang cocok dengan tepat satu topik FAQ dijawab dari FAQ itu (`faq_match`, kontrak v0.9). Ini tambalan sementara; classifier tidak diubah. Guardrails tetap `14/14` dan `2/2`; putaran kedua dengan FAQ hanya mengubah `G09` (`log-826`). Uji live `log-820` dan `log-833`: `"ada DP?"`, `"bisa nego?"`, dan `"boleh ngerokok?"` dijawab dari FAQ; `"resep nasi goreng dong"` dan `"saya transfer DP sekarang ya"` ditolak. Aktif di live (`kost-ml-00007-ggr` & `kost-web-00019-7jp`). Rincian awal 2 Des 2026: koleksi `faqEntries` (19 entri terisi: 17 *verified* & 2 *draft*; tanpa composite index), `/pengelola/faq`, `/biaya-dan-aturan` (`200`, 17 entri, 0 draf, `VisitTracker`), `POST /chat` FAQ + penjaga rekening/bukti bayar/penghuni (uji live: `"boleh bawa kucing?"` & `"ada jam malam?"` dijawab dari FAQ; `"ada DP?"` `unknown`/`low_confidence`), `kostProfile` (+`shared_wifi`, `cctv`, `gate_key`), `seed-from-interview.ts`, dan `docs/wawancara/2026-12-pengelola.md`. Bukti: `docs/testing/kost-faq.md`. | Semua fase: ya, 2 Des 2026; revisi R6 (timpa terbatas, perilaku `G09`): ya, 3 Des 2026 |
| `chatbot-rag` | 10 dari 10 task selesai (3 Des 2026). Alur kata kunci `kost-faq` R6 kini hanya cadangan. Evaluasi (`pipelines.rag_evaluation`, `k=2`, ambang `0,71` dari dev): test terjawab 48/56 (alur lama 35/56), tanpa jawaban ditolak 23/24 (alur lama 17/24); *guardrails* 14/14 & 2/2. Live `kost-ml-00008-p96` & `kost-web-00020-z7q`: 6 `POST /api/chat`, 4 `retrieval`, 2 `fallback` ("parkir motor ada?" tanpa potongan; penyebab belum diperiksa). Bukti: `docs/testing/chatbot-rag.md`. | Semua fase: ya, 3 Des 2026; `EMBEDDING_LOCATION=asia-southeast1`: ya, 3 Des 2026 |
| `chatbot-conversation` | 10 dari 10 task selesai (3 Des 2026), kontrak 0.11. 9 `reply_type` (sapaan, terima kasih, dan obrolan ringan sebelum classifier, tanpa Gemini dan WhatsApp; `no_data` ≠ `out_of_scope`; `handoff` pada kegagalan ke-2), saran 0–4 dari satu fungsi (`/chat` & `/chat/suggestions`), riwayat 6 entri hanya di memori tab, warmup dengan pil awal (baca Firestore tanpa cache, cookie 30 dtk). Evaluasi percakapan 33/38; RAG ulang identik; *guardrails* 14/14 & 2/2. Live `kost-web-00021-dbr` & `kost-ml-00009-zpt`: greeting, answer, answer (`follow_up`), no_data, handoff, thanks. Bukti: `docs/testing/chatbot-conversation.md`. | Semua fase: ya, 3 Des 2026 |

## Langkah berikutnya

1. `room-data-analysis` (spec 7): **draf laporan menunggu tinjauan pemilik repo** (`docs/analysis/laporan-analisis-data.md`); `gcp-deployment` A9–A10 ditunda sampai presentasi/serah terima; spec 9 (`clustering-comparison`) menunggu keputusan objek clustering & sumber dataset; 2 entri FAQ draf (`#18`, `#19`) menunggu pengecekan audio/konfirmasi pengelola; perbaikan sebenarnya untuk pertanyaan pembayaran/nego (tambah ke dataset spec 8 dan latih ulang classifier spec 10) menunggu persetujuan pemilik repo.
2. Deploy pratinjau berhenti sesudah langkah 6 dan 8a.1 (`docs/testing/deploy-pratinjau.md`). Tanpa perintah ke proyek sungguhan tanpa izin spesifik (`GEMINI.md`, `CLAUDE.md` bagian 12).
3. Uji terakhir (3 Des 2026, `chatbot-conversation`):
   - `ml`: `pip check` bersih (`log-880`), `pytest` **436 passed** (`log-881`), *guardrails* `14/14` + `2/2` kedua putaran (`log-879`).
   - `web` penuh: `tsc` 0 dan `lint` 0 (`log-882`), unit 75/1304 + emulator 44/760 (`log-889`), `test:e2e` **257/257** (`log-890`; run pertama 254/257, dicatat di catatan uji).
   - Penjaga akhir: `web` 27 lulus (`log-886`), `ml` `test_boundaries.py` 20 lulus (`log-887`), pindai nilai privat 0 temuan baru (`log-884`).
4. Chatbot, menunggu keputusan pemilik repo: instruksi sistem Gemini masih menyuruh "hubungi lewat tombol WhatsApp" pada `answer`; di luar topik yang `unknown` menjadi `no_data`, bukan `out_of_scope`; pil "Cara pembayaran sewa" dijawab `out_of_scope`; "parkir motor ada?" tanpa potongan di live; kuota embedding per menit belum diukur.

## Keputusan terbuka

Rincian di `docs/keputusan.md` dan `docs/wawancara/2026-11-24-pengelola.md`.

- **Penyetelan lanjutan chatbot:** model sudah diganti ke `gemini-3.5-flash-lite` `LOW` (`kost-ml-00003-crn`: `kost-ml` `0,96–2,29 dtk`, `think=None`); jawaban fakta kamar asli menunggu Task A9.
- **Spec 9 (`clustering-comparison`):** boleh memakai dataset publik berlisensi jelas atau data dummy berlabel jelas (29 Nov 2026), tetapi objek clustering dan sumber datasetnya menunggu keputusan pemilik repo (spec 7 `room-data-analysis` sudah dibuka 2 Des 2026; draf laporan menunggu tinjauan).
- **Menunggu UMKM:** daftar fasilitas baku (Bondan), teks WhatsApp, kamar terisi tetap tampil, rincian dashboard, aturan kost untuk FAQ statis, serta konfirmasi lanjutan wawancara 24 Nov 2026 (listrik/air, biaya alat listrik, sekamar berdua, daftar kamar KMD & AC). Nomor WA, email pengelola, alamat resmi, dan titik peta sudah diterima 30 Nov 2026.
- Batas diterima: tanpa JavaScript halaman publik hanya menampilkan status memuat; metadata pratinjau tetap di HTML awal.
- PC: gcloud masuk akun pemilik, ADC `authorized_user` ada, `GOOGLE_APPLICATION_CREDENTIALS` kosong; test tidak membacanya (task 61). Crash `0xC0000409` dipantau di tiap run Node.js 24.16.0. Belum terverifikasi: `design.md` "Risks and Open Verification", `docs/setup-gcp.md`, sesi pengelola di proyek sungguhan (8.15).

## Belum siap

- Docker tidak dipasang (keputusan pemilik repo); image dibangun Cloud Build.
- PC siap untuk test `web` dan `ml`. Laptop belum: 8 GB, Python 3.12 belum ada, masih di branch lama.
