# Requirements — Spec `chatbot-rag` (Retrieval Embedding + FAISS di Dalam Proses `kost-ml`)

> **Status:** disetujui pemilik repo sekaligus (`requirements.md`, `design.md`, `tasks.md`) pada 3 Desember 2026 (`docs/keputusan.md`, baris "RAG chatbot").
> **Alasan:** chatbot sering menjawab "kurang yakin" untuk pertanyaan yang hanya sedikit berbeda kata. Pengklasifikasi intent (spec 10) dan pencocok kata kunci FAQ (`kost-faq` R6) tidak cukup menangkap variasi kata.
> **Hubungan dengan spec lain:**
> - Alur jawaban `POST /chat` dari `model-service-chatbot` (R1–R3) dan `kost-faq` (R4, R6) digantikan oleh Requirement 3 spec ini.
> - Pencocok kata kunci FAQ `kost-faq` R6 tetap ada, tetapi hanya sebagai jalur cadangan saat embedding tidak tersedia.
> - Classifier spec 10 tidak dilatih ulang.
> **Batas privasi:** basis pengetahuan tidak memuat data penghuni, nomor WhatsApp, alamat, koordinat, tautan Maps, nomor rekening, atau data pengelola.

## Ringkasan user story

1. **Calon penghuni** ingin pertanyaan yang ditulis dengan kata sehari-hari ("temen boleh nginep?", "uang muka berapa?") tetap dijawab dari data terverifikasi, bukan dijawab "kurang yakin".
2. **Pengelola** ingin chatbot tetap tidak mengarang, tidak menerima booking atau pembayaran, dan tetap mengarahkan ke WhatsApp bila datanya tidak ada.
3. **Pemilik repo** ingin bukti terukur bahwa retrieval lebih baik daripada alur lama, dengan ambang yang dipilih secara jujur dari data dev, bukan dari data uji.

---

## Requirement 1 — Basis pengetahuan dari `kost-web`

1.1. WHEN `kost-web` memanggil `POST /chat` THE SYSTEM SHALL mengirim basis pengetahuan per permintaan, berisi:
- fakta setiap kamar terverifikasi, aktif, dan bukan data simulasi;
- entri FAQ berstatus `verified` dan `active: true`;
- profil kost: jenis kost, label fasilitas bersama, nama kampus terdekat, dan jaraknya.

`kost-ml` tetap tidak menyentuh database.

1.2. WHEN `kost-web` menyusun field `profile` THE SYSTEM SHALL hanya menyalin `gender`, label `sharedFacilities`, label `nearestCampus`, dan `distNearestCampusKm` dari `siteSettings/kostProfile`. Field lain profil (misalnya `electricityIncluded`), nomor WhatsApp, alamat, koordinat, dan tautan Maps tidak dikirim.

1.3. IF pengelola belum mengisi profil kost, OR pembacaan profil gagal THEN THE SYSTEM SHALL mengirim `POST /chat` tanpa field `profile` dan tetap menjawab. Kegagalan baca profil dicatat sebagai peringatan tanpa isi profil.

1.4. IF field `profile` memuat field yang tidak dikenal, `gender` di luar `putra|putri|campur`, lebih dari `11` fasilitas, label fasilitas kosong atau lebih dari `60` karakter, nama kampus lebih dari `80` karakter, atau jarak di luar `0–20` THEN THE SYSTEM SHALL menolak request dengan `422 VALIDATION_ERROR`.

1.5. WHEN `kost-ml` memecah basis pengetahuan menjadi potongan THE SYSTEM SHALL membuat:
- satu potongan per kamar;
- satu potongan per entri FAQ;
- satu potongan per isian profil yang terisi (jenis kost, kampus terdekat), dan satu potongan per fasilitas bersama (R1.8);
- tiga potongan ringkasan kamar (kamar ber-AC dan tanpa AC, ketersediaan, rentang harga) bila ada kamar, ditambah satu ringkasan per fasilitas kamar (R1.9);
- satu potongan lokasi tanpa alamat (R1.11) dan satu ringkasan fasilitas (R1.12).

`site.address` tidak pernah dimasukkan ke potongan.

1.6. IF `rooms`, `faq`, dan `profile` semuanya kosong THEN THE SYSTEM SHALL tidak membangun indeks dan memperlakukan pertanyaan sebagai tanpa potongan di atas ambang (Requirement 3.5).

1.7. WHILE potongan kamar dibuat THE SYSTEM SHALL menulis status kamar berstatus simulasi atau `unconfirmed` sebagai "belum terkonfirmasi", bukan tersedia atau terisi.

1.8. WHEN profil memuat fasilitas bersama THE SYSTEM SHALL membuat satu potongan per fasilitas berupa kalimat alami, misalnya "Kost ini punya parkir motor untuk penghuni.", dengan id `profile:shared-<slug label>`. Semua fasilitas tidak lagi digabung dalam satu potongan, karena kemiripan pertanyaan pendek ("parkir motor ada?") tenggelam di potongan gabungan. (Keputusan pemilik repo, 3 Desember 2026, putaran 2 `chatbot-conversation`.)

1.9. WHEN minimal satu kamar memiliki sebuah fasilitas kamar THE SYSTEM SHALL membuat potongan ringkasan "Kamar dengan {fasilitas}: {kode, ...}." dengan id `room_summary:facility-<slug label>`. AC tidak dibuatkan ringkasan ini karena sudah ada ringkasan AC. Potongan per kamar tetap ada.

1.10. THE SYSTEM SHALL tidak pernah membuat potongan yang menyatakan sebuah fasilitas tidak ada. IF sebuah fasilitas tidak dicentang atau tidak tercatat THEN THE SYSTEM SHALL tidak menjawabnya "tidak ada", karena fasilitas itu bisa saja belum diisi. Pertanyaan itu dijawab `no_data` (atau `out_of_scope` bila skornya di bawah ambang bawah), dan instruksi Gemini menyebut bahwa fasilitas yang tidak tercantum berarti belum tercatat.

1.11. WHEN `site.address` tidak kosong THE SYSTEM SHALL membuat satu potongan `profile:location` berisi kalimat tetap tentang lokasi dan alamat kost **tanpa** isi alamat. Potongan ini hanya penanda retrieval untuk `reply_type` `location` (`chatbot-conversation` R14.2) dan tidak pernah dikirim ke Gemini. (Keputusan pemilik repo, 3 Desember 2026, uji independen.)

1.12. WHEN ada kamar bertanda fasilitas atau profil memuat fasilitas bersama THE SYSTEM SHALL membuat satu potongan `room_summary:facilities`: "Ringkasan fasilitas yang tercatat di katalog." diikuti fasilitas yang ada di semua kamar, fasilitas yang ada di sebagian kamar (AC dihitung dari `has_ac`), dan fasilitas bersama kost. Potongan ini tanpa kode kamar dan tidak membawa kamar ke konteks. (Keputusan pemilik repo, 3 Desember 2026, uji independen.)

1.13. (Keputusan pemilik repo, 4 Desember 2026; menggantikan teks R1.9 dan ringkasan ketersediaan dan AC di R1.5.) THE SYSTEM SHALL menulis potongan ringkasan kamar hanya dengan kode kamar tersedia terkonfirmasi, ditambah jumlah kamar terisi dan belum terkonfirmasi: "Kamar tersedia dengan {fasilitas}: {kode}. {n} kamar lain dengan {fasilitas} sedang terisi." atau "Belum ada kamar tersedia dengan {fasilitas}. ..." `room_codes` potongan ringkasan hanya kamar tersedia (`chatbot-conversation` R16.5–R16.6).

1.14. (Keputusan pemilik repo, 4 Desember 2026.) WHEN profil memuat fasilitas bersama THE SYSTEM SHALL tidak membuat potongan ringkasan per kamar untuk fasilitas kamar yang namanya sama dengan, atau menjadi awalan berbatas kata dari, nama fasilitas bersama, dan tidak menuliskannya di daftar fasilitas kamar (`chatbot-conversation` R19).

---

## Requirement 2 — Retrieval embedding + FAISS di `kost-ml`

2.1. WHEN `kost-ml` mulai THE SYSTEM SHALL membaca env opsional `EMBEDDING_MODEL` dan `EMBEDDING_LOCATION`, serta konfigurasi retrieval `ml/artifacts/rag-retrieval-config.json` berisi model dan dimensi yang dipakai saat kalibrasi, `k`, dan ambang kemiripan.

> Perubahan 3 Desember 2026 (keputusan pemilik repo, `docs/keputusan.md`): lokasi `global` menolak `gemini-embedding-001` untuk proyek ini (`404 NOT_FOUND`) meski tercantum di dokumentasi. Embedding memakai lokasi sendiri lewat `EMBEDDING_LOCATION=asia-southeast1`. Gemini tetap memakai `GOOGLE_CLOUD_LOCATION=global`.

2.2. IF `EMBEDDING_MODEL` kosong, OR berbeda dari model di konfigurasi retrieval, OR konfigurasi retrieval tidak ada atau tidak sah, OR `EMBEDDING_LOCATION` kosong, OR `GOOGLE_CLOUD_PROJECT` kosong THEN THE SYSTEM SHALL menonaktifkan retrieval, mencatat satu peringatan saat mulai tanpa nilai variabel, dan memakai jalur cadangan (Requirement 3.6).

2.3. WHEN retrieval aktif THE SYSTEM SHALL membuat embedding lewat Vertex AI (`google-genai` mode Vertex, ADC, tanpa API key) di lokasi `EMBEDDING_LOCATION`, memakai `RETRIEVAL_DOCUMENT` untuk potongan dan `RETRIEVAL_QUERY` untuk pertanyaan, dengan dimensi dari konfigurasi retrieval. Vektor dinormalisasi L2.

2.4. WHEN indeks dibutuhkan THE SYSTEM SHALL memakai indeks FAISS `IndexFlatIP` di memori proses. Indeks di-cache dengan kunci model, dimensi, dan hash isi basis pengetahuan. Vektor per potongan di-cache dengan kunci model, dimensi, task, dan hash teks potongan. Kedua cache berbatas jumlah entri dan tidak memuat data sesi, pengenal pengunjung, atau teks pertanyaan.

2.5. WHEN pertanyaan dicari THE SYSTEM SHALL mengembalikan paling banyak `k` potongan dengan kemiripan kosinus paling kecil sama dengan ambang.

2.6. IF pembuatan embedding gagal, ditolak (`403`), kena kuota (`429`), atau melewati batas waktu retrieval `4` detik THEN THE SYSTEM SHALL mencatat alasan kegagalan tanpa teks pertanyaan atau potongan, dan memakai jalur cadangan (Requirement 3.6) tanpa error HTTP.

2.7. WHILE `kost-ml` berjalan THE SYSTEM SHALL tidak menulis indeks, vektor, potongan, atau pertanyaan ke disk.

---

## Requirement 3 — Urutan alur jawaban

3.1. WHEN pesan diterima THE SYSTEM SHALL lebih dulu menjalankan penjaga deterministik tanpa memanggil embedding atau Gemini:
- *prompt injection*: `fallback`, `out_of_scope`;
- permintaan data sensitif, termasuk nomor rekening dan bukti bayar: `fallback`, `out_of_scope`;
- kata tindakan transaksi dari daftar tertutup `kost-faq` (kini untuk semua intent): `fallback`, `out_of_scope`;
- kode kamar eksplisit yang tidak ada di `rooms`: `fallback`, `no_data`.

3.2. WHEN penjaga deterministik lolos THE SYSTEM SHALL tetap menjalankan classifier dan mencatat `intent`, `confidence`, dan `is_confident` untuk statistik. Bila classifier tidak tersedia atau melewati batas waktu, pertanyaan tetap diteruskan ke retrieval dengan `intent: "unknown"`.

3.3. WHEN retrieval menemukan minimal satu potongan di atas ambang THE SYSTEM SHALL memanggil Gemini dengan konteks yang hanya memuat potongan itu (`answer_path: "retrieval"`). Ini berlaku termasuk untuk `unknown`, tidak yakin, dan `out_of_scope`.

3.4. WHEN Gemini menjawab dari potongan THE SYSTEM SHALL menginstruksikan Gemini agar menjawab hanya dari potongan. Bila potongan tidak menjawab pertanyaan, Gemini wajib mengatakan informasinya belum ada dan mengarahkan ke WhatsApp pengelola.

3.5. WHEN retrieval tidak menemukan potongan di atas ambang THE SYSTEM SHALL tidak memanggil Gemini (`answer_path: "fallback"`):
- `ambiguous_or_general` yang yakin mendapat klarifikasi;
- `out_of_scope` yang yakin mendapat penolakan (`out_of_scope`);
- sisanya mendapat jawaban cadangan `no_data` dengan arahan WhatsApp.

3.6. IF retrieval nonaktif atau gagal (Requirement 2.2, 2.6) THEN THE SYSTEM SHALL memakai pencocok kata kunci FAQ `kost-faq` R6. Bila tepat satu topik cocok, Gemini dipanggil hanya dengan FAQ topik itu (`answer_path: "keyword"`, `faq_match: "keyword"`, `intent: "house_rules"`, `is_confident: false`). Bila tidak, jawaban cadangan seperti 3.5.

Konsekuensi yang diterima: selama embedding mati, pertanyaan harga atau fasilitas yang yakin pun mendapat jawaban cadangan, karena jalur cadangan yang diminta pemilik repo hanya kata kunci FAQ.

3.7. WHEN Gemini menjawab lewat `retrieval` atau `keyword` THE SYSTEM SHALL menerapkan semua penjaga keluaran:
- janji tindakan;
- nomor rekening atau bukti bayar;
- konfirmasi booking;
- deretan angka panjang;
- bocoran prompt;
- Rp600 ribu tanpa kamar berharga itu;
- klaim kamar tersedia tanpa dasar.

Jawaban yang melanggar diganti jawaban cadangan.

3.8. IF Gemini timeout, kena kuota, atau error THEN THE SYSTEM SHALL menjawab 200 dengan jawaban cadangan, dan `answer_path` tetap mencatat jalur yang dipilih.

3.9. (Uji independen #2, 4 Desember 2026, `chatbot-conversation` R17) WHEN penjaga dan pil lolos dan pesan memuat syarat kamar yang dihitung THE SYSTEM SHALL menjawab lewat jalur hitung kamar (`answer_path: "computed"`) sebelum retrieval, tanpa panggilan embedding. Urutan alurnya: penjaga, pil, hitung kamar, retrieval, kata kunci FAQ.

3.10. (Keputusan pemilik repo, 4 Desember 2026, `chatbot-conversation` R20–R21.) THE SYSTEM SHALL memakai urutan: penjaga, pil, ringkasan aturan (tanpa embedding), hitung kamar, retrieval (dengan potongan FAQ topik `tamu` dan `sekamar_berdua` di depan bila pesan memuat ungkapan menginap), kata kunci FAQ. Penjaga keluaran kamar tidak tersedia (`chatbot-conversation` R16.9) berlaku di semua jalur Gemini.

---

## Requirement 4 — Metadata jalur jawaban

4.1. WHEN `POST /chat` menjawab 200 THE SYSTEM SHALL menyertakan `answer_path` (`retrieval`, `keyword`, `computed` sejak kontrak 0.16, atau `fallback`).

4.2. WHEN `kost-web` mencatat `chatEvents` THE SYSTEM SHALL menambah field `answerPath`. Nilainya dari `answer_path` `kost-ml`. Bila `kost-ml` tidak terjangkau, nilainya `fallback`. Bila revisi `kost-ml` lama tidak mengirim field ini, nilainya `null`. Tidak ada teks pertanyaan, jawaban, atau pengenal pengunjung.

4.3. WHEN `kost-ml` selesai menjawab THE SYSTEM SHALL menulis satu baris log `chat_answer` berisi `answer_path`, `intent`, `reply_type`, `fallback_reason`, jumlah potongan terambil, jenis sumber potongan, dan alasan kegagalan embedding bila ada. Log tidak memuat teks pertanyaan, jawaban, atau potongan.

4.4. WHILE alamat tidak termasuk basis pengetahuan THE SYSTEM SHALL menjawab pertanyaan alamat dengan jawaban cadangan yang mengarahkan ke WhatsApp. Pengunjung tetap melihat alamat di bagian Lokasi katalog.

---

## Requirement 5 — Evaluasi (`pipelines.rag_evaluation`)

5.1. WHEN pipeline dijalankan THE SYSTEM SHALL membaca:
- set pertanyaan baru `data/simulated/rag-eval/questions.csv`, berlabel `"dibuat tim untuk uji RAG"` dan `used_for_training = false`;
- basis uji: salinan 17 FAQ publik verified per 3 Desember 2026 (`data/rag-eval/faq-public-2026-12-03.json`; sejak 4 Desember 2026 salinan `faq-public-2026-12-04.json`, dengan faq-09 DP dan deposit) dan kamar serta profil sintetis berlabel simulasi (`data/simulated/rag-eval/knowledge-base.json`).

5.2. IF sebuah pertanyaan sama (setelah normalisasi) dengan pertanyaan dataset spec 8 atau set *guardrails*, OR sumber jawabannya merujuk id FAQ, kode kamar, atau sumber profil yang tidak ada, OR kamar sintetis berharga `600000` atau `700000` THEN THE SYSTEM SHALL berhenti dengan pesan yang menyebut baris bermasalah.

5.3. WHEN data dibagi THE SYSTEM SHALL membagi per grup parafrasa menjadi `dev` dan `test`, berstrata berjawaban/tidak, dengan `seed = 42`. Satu grup tidak pernah ada di dua bagian.

5.4. WHEN ambang dan `k` dipilih THE SYSTEM SHALL hanya memakai `dev`. Grid: `k` 1–5, ambang `0,30–0,90` langkah `0,01`. Tujuannya rata-rata persentase pertanyaan berjawaban yang terjawab dan persentase pertanyaan tanpa jawaban yang ditolak. Bila seri, dipilih ambang lebih tinggi, lalu `k` lebih kecil.

5.5. WHEN metrik dilaporkan THE SYSTEM SHALL menghitung pada `test`:
- recall@k sebelum dan sesudah ambang;
- precision@k;
- persentase pertanyaan berjawaban yang terjawab;
- persentase pertanyaan "tidak ada jawaban" yang tetap ditolak.

Hasilnya dibandingkan dengan alur lama (classifier + kata kunci) pada `test` yang sama dengan definisi yang sama.

5.6. WHEN pipeline memanggil embedding Vertex AI THE SYSTEM SHALL:
- hanya mengirim teks dari `data/rag-eval`, `data/simulated/rag-eval`, dan set *guardrails*;
- memakai cache di luar repo dengan kunci model, dimensi, task, dan hash teks;
- berhenti dengan error bila panggilan melebihi `2.000` per run;
- mencatat jumlah panggilan sebenarnya, nama model, dimensi, dan tanggal run di hasil.

5.7. WHEN *guardrails* dijalankan ulang THE SYSTEM SHALL menjalankan kedua putaran dengan embedding sungguhan. Putaran kedua memakai salinan FAQ publik, bukan berkas seed. Perubahannya dilaporkan apa adanya, tanpa menambal berdasarkan hasilnya.

5.8. WHILE `pytest` dijalankan THE SYSTEM SHALL memakai embedder tiruan deterministik tanpa jaringan.

5.9. IF sebuah metrik tidak bisa dihitung THEN THE SYSTEM SHALL menulis alasannya, bukan angka.

5.10. (Putaran 2, 3 Desember 2026.) THE SYSTEM SHALL menambah set pertanyaan dengan grup parafrasa berlabel, ditulis sebelum dijalankan:
- per fasilitas bersama yang dicentang;
- per fasilitas kamar;
- fasilitas yang tidak dicentang atau tidak ada (sumber `none`);
- pertanyaan di luar topik dengan sumber `off_topic`.

Profil sintetis memuat banyak fasilitas bersama seperti kondisi live; dua di antaranya sengaja tidak dicentang. Grup dibagi berstrata (berjawaban, `none`, `off_topic`).

5.11. WHEN ambang bawah `out_of_scope_below` dipilih THE SYSTEM SHALL hanya memakai `dev`, setelah `k` dan ambang jawab dipilih. Grid: `0,30` sampai ambang jawab, langkah `0,01`. Tujuannya rata-rata persentase pertanyaan `off_topic` yang dijawab `out_of_scope` dan persentase pertanyaan `none` yang tidak dijawab `out_of_scope`. Bila seri, dipilih ambang lebih rendah.

5.12. WHEN pemotongan basis pengetahuan berubah THE SYSTEM SHALL melaporkan hasil `test` sebelum dan sesudah perubahan pada set pertanyaan yang sama. Hasil "sebelum" memakai salinan beku pemotongan lama khusus evaluasi, dengan sumber per fasilitas dipetakan ke potongan gabungan lama.

5.13. (Putaran 3, 3 Desember 2026.) WHEN `python -m pipelines.rag_evaluation --judge` dijalankan THE SYSTEM SHALL memanggil Gemini sungguhan dari PC lewat ADC, dengan model, lokasi, dan tingkat *thinking* yang sama dengan live. Yang dikirim hanya teks uji. Respons di-cache di luar repo dengan kunci model dan hash prompt. Hasil tiap soal diambil dari fungsi jawaban yang sama dengan live (penilai, penjaga keluaran). Pertanyaan berjawaban dihitung terjawab bila `reply_type` bernilai `answer` dan konteks memuat sumber benar. Pertanyaan tanpa jawaban dihitung ditolak bila `reply_type` bukan `answer`.

5.14. WHEN ambang jawab dikalibrasi ulang dengan penilai aktif THE SYSTEM SHALL hanya memakai `dev`, dengan `k` dipilih ulang dari grid 1 sampai 5 (keputusan pemilik repo, 3 Desember 2026, setelah perbaikan konteks ringkasan; run pertama putaran 3 memakai `k` tetap 5), grid ambang `0,60` sampai `0,80` langkah `0,01`, dan tujuan yang sama dengan R5.4. `out_of_scope_below` dipilih ulang dari `dev` dengan aturan R5.11. Pytest biasa tetap memakai Gemini tiruan.

5.15. IF jumlah prompt yang belum ter-cache dalam satu run melebihi 500 THEN THE SYSTEM SHALL berhenti sebelum panggilan Gemini pertama dan melaporkan jumlahnya. Laporan memuat hasil `test` sebelum (putaran 2, tanpa penilai) dan sesudah, serta jumlah panggilan Gemini (soal `test` yang sampai ke Gemini, panggilan baru, dan cache).

5.16. (Keputusan pemilik repo, 4 Desember 2026.) WHEN pipeline selesai THE SYSTEM SHALL menulis hasil kalibrasi (`k`, ambang, ambang bawah) hanya ke berkas kandidat `docs/testing/rag-retrieval-config-candidate.json` beserta sumber run-nya, dan tidak menulis `ml/artifacts/rag-retrieval-config.json` kecuali dengan `--promote`.

5.17. WHEN `--promote` diberikan THE SYSTEM SHALL menulis konfigurasi layanan dari run yang sama dengan catatan `promoted_from`: perintah, tanggal run, path dan sha256 laporan dan berkas kandidat, serta jumlah panggilan Gemini (baru, cache, gagal, diulang). IF `--promote` digabung dengan `--baseline-chunking` atau `--dry-run`, OR path kandidat sama dengan path konfigurasi layanan THEN THE SYSTEM SHALL berhenti dengan galat sebelum menjalankan apa pun.

5.18. IF satu panggilan Gemini penilai gagal (timeout atau galat penyedia) THEN THE SYSTEM SHALL mengulang panggilan itu paling banyak 2 kali dalam batas anggaran. IF panggilan itu tetap gagal THEN THE SYSTEM SHALL berhenti dengan galat sebelum ambang dipilih, tanpa menulis laporan, kandidat, atau konfigurasi. Jumlah panggilan yang diulang dicatat di laporan.

5.19. THE SYSTEM SHALL menghitung pertanyaan berjawaban sebagai terjawab dengan sumber yang benar-benar masuk konteks Gemini menurut alur aplikasi (`plan.retrieval_used`): potongan kamar yang ditanya kodenya dan potongan lain yang dipaksa masuk ikut dihitung, potongan kamar tidak tersedia yang tidak ditanya tidak dihitung. Definisi lama (hanya hasil pencarian di atas ambang) dilaporkan berdampingan, bersama id soal yang bertambah atau berkurang. Pemilihan `k` dan ambang memakai definisi baru. Perubahan definisi dan alasannya dicatat di `README.md`.

---

## Requirement 6 — Dokumentasi

6.1. WHEN spec selesai THE SYSTEM SHALL memiliki:
- bagian RAG di `README.md`: masalah, arsitektur, model embedding, alasan FAISS di dalam proses, hasil evaluasi dari berkas hasil pipeline, keterbatasan, dan daftar sumber library dan API;
- `docs/openapi.json` yang diekspor ulang;
- entri kamus data untuk set uji baru di `data/data-dictionary.md`.

6.2. WHEN kamus data ditulis THE SYSTEM SHALL mencatat bahwa FAQ di `data/rag-eval/` adalah salinan teks publik (bukan data pribadi) dan bisa berbeda dari isi live bila pengelola mengubahnya.
