# Requirements — question-classification

> **Status:** draf fase requirements (25 November 2026), menunggu persetujuan pemilik repo.
>
> **Pemilik spec:** Andi (`CLAUDE.md` bagian 3).
>
> **Sumber:**
>
> - `docs/project-plan.md`:
>   - baris 60 (bagian B, tabel indikator: "Model klasifikasi pertanyaan calon penghuni");
>   - baris 86–87 (bagian D, tabel sumber daya: pernyataan kontradiktif yang menyebut klasifikasi langsung lewat Gemini API tanpa pemisahan data latih/uji dan tanpa model lokal);
>   - baris 89 (bagian D, tabel sumber daya: endpoint klasifikasi dan chatbot dipisah);
>   - baris 99 (bagian D: evaluasi klasifikasi secara terpisah dengan `accuracy`, `precision`, `recall`, `macro-F1`, dan `confusion matrix` pada data uji yang tidak dipakai melatih model);
>   - baris 110 (bagian E, tabel risiko: "Parafrasa atau duplikat bocor ke data uji klasifikasi" dan "Parameter pengolahan data ditentukan hanya dari data latih, lalu diterapkan pada data uji");
>   - baris 130 (bagian F, rencana pengujian: "Dataset dan klasifikasi pertanyaan" — melaporkan `accuracy`, `precision`, `recall`, `macro-F1`, `confusion matrix`, dan jumlah data per kategori; tidak dinilai dengan metrik clustering);
> - `CLAUDE.md` bagian 4, 5, 8, 9, 10, 11, dan 12;
> - `docs/keputusan.md`: baris "Dokumen tim (`docs/project-plan.md` dan `docs/use-case.md`)" dan bagian "Fitur, data, dan model" baris "Cara klasifikasi pertanyaan" serta "Pemisahan endpoint klasifikasi dan chatbot" (`asumsi`, menunggu konfirmasi Andi);
> - `docs/api-contract.md` bagian 1.3 (bentuk error), 4.3 (`POST /classify`, termasuk tujuh kategori intent yang disetujui di spec 8), dan 4.5 (`docs/openapi.json`);
> - `.kiro/specs/chatbot-question-dataset/requirements.md` dan `tasks.md` (spec 8, termasuk aturan finalitas pembagian `final_reviewed` / `ready_for_spec_10: true` dan keterbatasan ukuran sampel uji R3.5);
> - `.kiro/specs/project-foundation/requirements.md` (spec 1: Requirement 1.9, 1.11, 2.11, 4.4–4.5, 14.11, 19.1–19.7, 20.5, 21.4).
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, `WHERE`, dan `SHALL` tetap berbahasa Inggris. Subjek "THE SYSTEM" diganti nama komponen yang diuji (`pipeline`, `model`, `POST /classify`, `kost-ml`, `laporan evaluasi`, atau `test`).
>
> **Penanda:**
>
> - **[turunan]**: rincian yang diturunkan supaya kriteria dapat diuji, tidak berasal langsung dari pemilik repo, Andi, atau UMKM. Berstatus asumsi sampai dikonfirmasi.
> - **[asumsi]**: dugaan atas keputusan tim yang masih terbuka atau keadaan data/pemakaian, bukan fakta terkonfirmasi.
> - "`project-foundation` n.m" atau "`chatbot-question-dataset` R.m" menunjuk kriteria spec lain yang sudah ada; spec ini memakainya atau mematuhinya tanpa menulis ulang.
>
> **Catatan cara klasifikasi [asumsi]:** spec ini mengikuti bawaan `CLAUDE.md` bagian 10 dan `docs/keputusan.md` baris "Cara klasifikasi pertanyaan" serta "Pemisahan endpoint klasifikasi dan chatbot", yaitu model klasifikasi ringan yang dilatih pada data latih/uji terpisah untuk mengenali kategori intent, dengan endpoint `POST /classify` terpisah dari `POST /chat`. Pendekatan ini bertanda **[asumsi]** sampai Andi mengonfirmasi kontradiksi `docs/project-plan.md` baris 86–87 terhadap baris 49, 60, 89, 97, 99, 110, dan 130.

## Cakupan

Termasuk:

- Gerbang validasi dataset masukan dari spec 8 (`chatbot-question-dataset`): pelatihan dan evaluasi resmi hanya boleh memakai pembagian final sesudah tinjauan pemilik repo (`split_status = "final_reviewed"`, `ready_for_spec_10 = true`, 100% `reviewed`, 0 kebocoran), dan menolak `preliminary_unreviewed`.
- Mode uji pipeline pada data buatan kecil di dalam suite `pytest` (direktori sementara test) agar kode pipeline dapat diuji otomatis sebelum task 8 spec 8 selesai, tanpa pernah menulis hasil uji tersebut sebagai skor model atau artefak repo.
- Pipeline pelatihan dan evaluasi yang dapat dijalankan ulang lewat satu perintah `python -m pipelines.<nama>` dengan seed tetap, parameter preprocessing yang hanya ditentukan dari data latih (`train.csv`), penyimpanan artefak model ke `ml/artifacts/`, dan penulisan hasil evaluasi lengkap ke berkas.
- Perhitungan dan pelaporan metrik evaluasi klasifikasi pada `test.csv`: `accuracy`, `precision` (per kelas dan macro), `recall` (per kelas dan macro), `macro-F1` (serta F1 per kelas), `confusion matrix`, dan jumlah data (`support`) per kategori pada `train` dan `test`, beserta keterbatasan sampel kecil.
- Mekanisme skor keyakinan (`confidence`) dan ambang keyakinan rendah (`is_confident: false`, `intent: "unknown"`) untuk memicu jawaban cadangan pada spec 11 (`model-service-chatbot`). **[turunan]**
- Implementasi endpoint `POST /classify` di `kost-ml` sesuai `docs/api-contract.md` bagian 4.3, pemuatan artefak dari `ml/artifacts/`, serta pembaruan `docs/openapi.json` lewat `python -m app.export_openapi`.
- Pengusulan paket Python baru (`scikit-learn` dan dependensi transitifnya, versi PyPI saat ini) yang ditandai menunggu persetujuan pemilik repo sebelum dipasang.

Tidak termasuk:

- Penyusunan, revisi, peninjauan manual, dan pembagian dataset pertanyaan (milik spec 8 `chatbot-question-dataset`).
- Pemanggilan Gemini di Vertex AI, penyusunan jawaban chatbot, FAQ statis, endpoint `POST /chat`, dan widget chat di `web` (milik spec 11 `model-service-chatbot`).
- Clustering kamar atau metrik evaluasi clustering (milik spec 9 `clustering-comparison`; `docs/project-plan.md` baris 130 melarang penilaian klasifikasi dengan metrik clustering).
- Prediksi harga kamar kost (`price-prediction` tetap ditutup, `CLAUDE.md` bagian 10; `project-foundation` 19.7).
- Deploy `kost-ml` ke Cloud Run (milik spec 12 `gcp-deployment`).

## Dibangun di atas `project-foundation` dan `chatbot-question-dataset`

| Mekanisme / kontrak | Kriteria rujukan | Dipakai spec ini untuk |
| --- | --- | --- |
| Batas lintas layanan `kost-ml` | `project-foundation` 1.9, 1.11, 14.11, 19.7 | `ml` tidak mengimpor `web`, tidak menyentuh Firestore/Storage, tidak memeriksa header token bersama, tidak mendaftarkan prediksi harga, dan bebas data platform terlarang. |
| Bentuk error kontrak dan log aman | `project-foundation` 2.11, 19.1 sampai 19.4; `docs/api-contract.md` 1.3 | 400 `BAD_REQUEST`, 422 `VALIDATION_ERROR`, 404 `NOT_FOUND`, 500 `INTERNAL_ERROR`, dan log ke stdout tanpa isi pesan pengguna. |
| Kesehatan layanan dan ekspor OpenAPI | `project-foundation` 4.4, 4.5, 19.5, 19.6; `docs/api-contract.md` 4.5 | `GET /health` tetap 200 tanpa memanggil Gemini atau bergantung pada artefak model; `docs/openapi.json` diekspor ulang dari kode tanpa kredensial. |
| Bundel artefak di container dan uji luring | `project-foundation` 20.5, 21.4 | Artefak model dibundel di `ml/artifacts/` (tidak diunduh saat layanan mulai); seluruh test berjalan luring tanpa kredensial Google. |
| Dataset terbagi per grup parafrasa dan gerbang finalitas | `chatbot-question-dataset` R1.1–R1.5, R2.1–R2.7, R3.1–R3.5, R4.1–R4.6, R5.1–R5.5, dan aturan finalitas task 8 | Menyediakan `train.csv`, `test.csv`, dan `split-summary.json` dengan tujuh kategori resmi (`price`, `facilities`, `availability`, `location_and_contact`, `ambiguous_or_general`, `house_rules`, `out_of_scope`) serta status `final_reviewed` / `ready_for_spec_10`. |

## Istilah

| Istilah | Arti |
| --- | --- |
| Pembagian final terverifikasi | Pasangan `train.csv`, `test.csv`, dan `split-summary.json` hasil `split` ulang sesudah `review-apply` pada task 8 spec 8, dengan `split_status = "final_reviewed"`, `ready_for_spec_10 = true`, `fully_reviewed = true`, `pending_rows = 0`, `overlapping_groups = 0`, `overlapping_normalized_texts = 0`, dan 100% baris berstatus `reviewed`. |
| Pembagian sementara (`preliminary_unreviewed`) | Hasil pembagian task 6 spec 8 sebelum tinjauan pemilik repo selesai (`ready_for_spec_10 = false`), yang tidak boleh dipakai menghasilkan artefak model maupun laporan evaluasi resmi spec 10. |
| Kebocoran data (*data leakage*) | Pengaruh informasi dari `test.csv` ke tahap preprocessing, pemilihan hiperparameter, pelatihan model, atau penentuan ambang keyakinan, maupun adanya grup parafrasa atau teks ternormalisasi yang muncul di `train.csv` sekaligus `test.csv`. |
| Ambang keyakinan | Nilai batas minimum pada skor keyakinan (`confidence`) yang dipakai pengklasifikasi untuk memutuskan `is_confident = true` atau `is_confident = false` (`intent = "unknown"`). **[turunan]** |
| Mode uji pipeline | Pemanggilan fungsi atau CLI pipeline di dalam suite `pytest` memakai dataset sintetis kecil di direktori sementara (`tmp_path`) untuk memverifikasi alur kode pelatihan/evaluasi tanpa menulis ke `ml/artifacts/` repo atau berkas laporan evaluasi resmi. |

## Requirement 1 — Gerbang finalitas dataset dari spec 8 (`chatbot-question-dataset`)

**User story:** Sebagai peninjau model dan pemilik repo, saya ingin pipeline pelatihan dan evaluasi resmi hanya menerima pembagian dataset yang sudah 100% ditinjau pemilik repo dan bebas kebocoran, supaya tidak ada skor model yang berasal dari draf mentah `preliminary_unreviewed`.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 60 (bagian B, "Model klasifikasi pertanyaan calon penghuni"): data latih dan uji terpisah tanpa kebocoran data;
- `docs/project-plan.md` baris 110 (bagian E, risiko "Parafrasa atau duplikat bocor ke data uji klasifikasi"): ketepatan label dan pemisahan grup diperiksa;
- `docs/project-plan.md` baris 130 (bagian F, "Dataset dan klasifikasi pertanyaan"): kategori mengikuti dataset yang disepakati;
- `CLAUDE.md` bagian 9 dan 12 (larangan melaporkan skor yang tidak berasal dari eksekusi nyata yang sah).

Acceptance criteria:

- **1.1** WHEN perintah pipeline pelatihan dan evaluasi dijalankan terhadap direktori pembagian dataset, THE pipeline SHALL memeriksa berkas `split-summary.json`, `train.csv`, dan `test.csv` sebelum melatih model, dan SHALL hanya melanjutkan pelatihan resmi bila seluruh syarat berikut terpenuhi:
  - `split-summary.json` memiliki `split_status == "final_reviewed"`, `ready_for_spec_10 == true`, `review.fully_reviewed == true`, `review.pending_rows == 0`, `leakage.overlapping_groups == 0`, dan `leakage.overlapping_normalized_texts == 0`;
  - seluruh baris pada `train.csv` dan `test.csv` memiliki `review_status == "reviewed"` dengan `reviewed_by` tidak kosong;
  - himpunan `intent` pada `train.csv` dan `test.csv` tepat memuat tujuh kategori resmi dari `docs/api-contract.md` bagian 4.3 (`price`, `facilities`, `availability`, `location_and_contact`, `ambiguous_or_general`, `house_rules`, `out_of_scope`) dan tidak memuat `unknown`;
  - irisan `paraphrase_group` maupun teks ternormalisasi antara `train.csv` dan `test.csv` benar-benar kosong (diverifikasi ulang secara independen, tidak hanya mempercayai isi `split-summary.json`).
- **1.2** IF `split-summary.json` berstatus `preliminary_unreviewed`, `ready_for_spec_10` bukan `true`, masih ada baris `review_status == "pending"`, `split-summary.json` hilang/rusak, atau verifikasi ulang menemukan kebocoran `paraphrase_group` atau teks ternormalisasi, THEN THE pipeline SHALL berhenti dengan kode keluar bukan nol, menampilkan pesan berbahasa Indonesia yang menjelaskan syarat mana yang belum terpenuhi, dan SHALL tidak menulis atau menimpa artefak model di `ml/artifacts/` maupun berkas laporan evaluasi.
- **1.3** THE pipeline SHALL tidak menyediakan flag atau opsi baris perintah untuk memaksa penulisan laporan evaluasi resmi atau artefak model repo dari data `preliminary_unreviewed`. **[turunan]**
- **1.4** WHERE suite `pytest` menguji alur pelatihan dan evaluasi menggunakan data buatan kecil pada direktori sementara test (`tmp_path`) dengan metadata simulasi lengkap, THE mode uji pipeline SHALL diperbolehkan berjalan untuk membuktikan kebenaran mekanisme pipeline, dengan syarat berkas keluarannya hanya ditulis di direktori sementara test dan SHALL tidak pernah ditulis ke `ml/artifacts/` repo atau berkas laporan evaluasi resmi maupun dilaporkan sebagai skor model (`CLAUDE.md` bagian 9 dan 12).

## Requirement 2 — Preprocessing tanpa kebocoran, seed tetap, dan pelatihan deterministik

**User story:** Sebagai pengembang dan peninjau ML, saya ingin seluruh parameter preprocessing hanya dihitung dari data latih dan pipeline bisa dijalankan ulang dengan satu perintah dan seed tetap, supaya tidak ada kebocoran data uji dan hasil pelatihan selalu bisa direproduksi.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 60 (bagian B): preprocessing terdokumentasi, data latih dan uji terpisah tanpa kebocoran data;
- `docs/project-plan.md` baris 99 (bagian D): data uji tidak dipakai untuk melatih model;
- `docs/project-plan.md` baris 110 (bagian E): "Parameter pengolahan data ditentukan hanya dari data latih, lalu diterapkan pada data uji";
- `docs/project-plan.md` baris 130 (bagian F): memeriksa proses preprocessing serta pembagian data latih dan data uji;
- `CLAUDE.md` bagian 5, 9, dan 10 (model ringan terlatih **[asumsi]**; skrip di `ml/pipelines` dijalankan dengan satu perintah dan seed tetap).

Acceptance criteria:

- **2.1** THE pendekatan klasifikasi SHALL memakai model klasifikasi teks ringan yang dilatih dari `train.csv` dan diuji pada `test.csv` (misalnya representasi fitur teks + pengklasifikasi linear ringan, detail arsitektur ditetapkan di `design.md`), mengikuti bawaan `CLAUDE.md` bagian 10. **[asumsi]**
- **2.2** WHEN pipeline melatih model, THE seluruh parameter preprocessing (normalisasi teks, kosakata dan bobot fitur seperti IDF/n-gram, pemetaan label, bobot kelas, pemilihan hiperparameter, kalibrasi probabilitas, dan penentuan/verifikasi ambang keyakinan) SHALL di-fit hanya dari `train.csv`. IF pemilihan hiperparameter atau validasi internal diperlukan, THEN THE validasi internal SHALL dilakukan di dalam `train.csv` berdasarkan kelompok `paraphrase_group` (tanpa memecah grup parafrasa) dan SHALL tidak pernah membaca `test.csv` sebelum model akhir terkunci (`docs/project-plan.md` baris 99 dan 110).
- **2.3** THE fungsi preprocessing yang sama SHALL dibungkus bersama model di dalam artefak tersimpan sehingga inferensi pada `test.csv` maupun `POST /classify` menerapkan transformasi identik tanpa melakukan `fit` ulang.
- **2.4** WHEN pipeline dijalankan dengan satu perintah `python -m pipelines.<nama>` dari folder `ml/` (usulan nama modul `pipelines.question_classification` **[turunan]**) menggunakan seed tetap (`seed = 42` **[turunan]**), THE pipeline SHALL menjalankan validasi gerbang dataset, pelatihan, evaluasi pada `test.csv`, penyimpanan artefak model ke `ml/artifacts/`, dan penulisan laporan evaluasi ke berkas secara otomatis.
- **2.5** WHEN pipeline dijalankan dua kali pada `train.csv`, `test.csv`, `split-summary.json`, dan seed yang sama, THE prediksi pada `test.csv` dan seluruh metrik evaluasi yang ditulis ke berkas SHALL identik (deterministik) (`CLAUDE.md` bagian 9).
- **2.6** THE langkah preprocessing, parameter model, nilai seed, dan versi paket pelatihan SHALL terdokumentasi di dalam metadata artefak dan laporan evaluasi (`docs/project-plan.md` baris 60).
- **2.7** IF di kemudian hari Andi mengonfirmasi pendekatan `docs/project-plan.md` baris 86–87 (klasifikasi langsung lewat Gemini API tanpa model lokal terlatih), THEN `requirements.md` spec ini, `design.md`, dan `tasks.md` SHALL diperbarui lebih dulu sebelum implementasi diubah, dengan tetap mempertahankan kontrak `POST /classify` (`docs/api-contract.md` bagian 4.3) dan larangan menyesuaikan `test.csv` (`CLAUDE.md` bagian 2 dan 9). **[asumsi]**

## Requirement 3 — Evaluasi dan pelaporan metrik klasifikasi

**User story:** Sebagai penilai proyek dan pemilik repo, saya ingin hasil evaluasi model pada data uji tertulis lengkap dan jujur di berkas laporan, supaya kekuatan, kelemahan per kategori, dan keterbatasan ukuran sampel uji terlihat jelas.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 60 (bagian B): evaluasi menggunakan `accuracy`, `precision`, `recall`, `macro-F1`, dan `confusion matrix`; model dapat mengenali kategori pertanyaan yang telah ditentukan;
- `docs/project-plan.md` baris 99 (bagian D): klasifikasi pertanyaan dievaluasi secara terpisah dengan `accuracy`, `precision`, `recall`, `macro-F1`, dan `confusion matrix` pada data uji yang tidak dipakai melatih model;
- `docs/project-plan.md` baris 130 (bagian F): melaporkan `accuracy`, `precision`, `recall`, `macro-F1`, dan `confusion matrix`, lengkap dengan jumlah data di tiap kategori; hasil klasifikasi tidak dinilai pakai metrik clustering;
- `CLAUDE.md` bagian 9 dan 12; `chatbot-question-dataset` R3.5.

Acceptance criteria:

- **3.1** WHEN evaluasi pada `test.csv` selesai dijalankan oleh pipeline resmi, THE pipeline SHALL menulis berkas hasil evaluasi (format terstruktur JSON dan ringkasan mudah dibaca di berkas laporan) yang memuat seluruh angka berikut dari eksekusi nyata pada `test.csv`:
  - `accuracy` keseluruhan;
  - `precision`, `recall`, dan `F1` untuk masing-masing dari tujuh kategori intent;
  - `macro_precision`, `macro_recall`, dan `macro_f1`;
  - `confusion_matrix` 7 × 7 dengan urutan label tujuh kategori yang tetap dan eksplisit;
  - jumlah data (`support`) per kategori pada `train.csv` dan `test.csv`, serta jumlah grup parafrasa per kategori pada `train.csv` dan `test.csv`;
  - ringkasan perilaku ambang keyakinan pada `test.csv` (berapa contoh uji berstatus `is_confident = true` vs `false` / `unknown`, dan akurasi pada subset yang yakin) **[turunan]**.
- **3.2** THE laporan evaluasi SHALL tidak memuat metrik clustering (seperti Silhouette Score, Davies-Bouldin Index, atau Calinski-Harabasz Index) sebagai penilaian klasifikasi (`docs/project-plan.md` baris 130; `CLAUDE.md` bagian 9).
- **3.3** THE laporan evaluasi SHALL hanya memuat angka hasil eksekusi nyata pipeline pada pembagian final terverifikasi, tanpa angka perkiraan, skor contoh, atau nilai placeholder (`CLAUDE.md` bagian 9 dan 12). IF suatu metrik per kelas tidak terdefinisi secara matematis (misalnya pembagi 0 karena tidak ada prediksi untuk suatu kelas), THEN THE pipeline SHALL mencatat sebabnya secara eksplisit alih-alih menyembunyikannya.
- **3.4** THE laporan evaluasi SHALL mencantumkan asal data (`dataset_kind`, mis. `simulated_only` bila seluruhnya `team_authored` buatan tim berbantuan AI yang ditinjau pemilik repo, bukan rekaman chat calon penghuni), `split_status`, `seed`, `classifier.version`, dan catatan keterbatasan ukuran sampel uji kecil (`chatbot-question-dataset` R3.5).
- **3.5** THE data uji `test.csv` SHALL tidak pernah diubah, disaring ulang, atau disesuaikan demi menaikkan skor evaluasi (`CLAUDE.md` bagian 9).

## Requirement 4 — Ambang keyakinan rendah (`confidence` dan `is_confident`)

**User story:** Sebagai pembuat chatbot (spec 11), saya ingin pengklasifikasi mengembalikan `is_confident = false` dan `intent = "unknown"` saat pertanyaan terlalu samar atau berada di luar pola latih, supaya chatbot tidak salah memilih fakta kamar dan langsung beralih ke jawaban cadangan.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 51 (bagian B, "Chatbot FAQ generatif"): pertanyaan dengan keyakinan rendah menghasilkan respons fallback dan arahan kepada pengelola;
- `docs/api-contract.md` bagian 4.3 (`POST /classify`: `confidence`, `is_confident`, `alternatives`, dan `unknown` saat runtime).

Acceptance criteria:

- **4.1** WHEN pengklasifikasi memprediksi satu teks pertanyaan, THE pengklasifikasi SHALL menghitung skor keyakinan (`confidence`) berupa bilangan riil pada rentang `[0, 1]` untuk setiap kategori resmi dan memilih kandidat teratas beserta daftar kandidat alternatif (`alternatives`) terurut dari skor tertinggi ke terendah (`docs/api-contract.md` bagian 4.3).
- **4.2** THE pengklasifikasi SHALL menerapkan ambang keyakinan tetap yang tersimpan di metadata artefak model (usulan awal ambang probabilitas minimum `0,45` **[turunan]**, yang diperiksa/dikalibrasi hanya dari `train.csv` melalui validasi silang per grup).
- **4.3** IF skor keyakinan kandidat teratas berada di bawah ambang keyakinan (atau bila teks masukan setelah normalisasi tidak memuat satu pun fitur yang dikenal model), THEN THE pengklasifikasi SHALL mengembalikan `intent = "unknown"` dan `is_confident = false`, sambil tetap menyertakan nilai `confidence` kandidat teratas (atau `0.0` bila tidak ada fitur yang cocok) dan `alternatives` yang sesuai (`docs/api-contract.md` bagian 4.3). **[turunan]**
- **4.4** WHEN skor keyakinan kandidat teratas mencapai atau melampaui ambang keyakinan, THE pengklasifikasi SHALL mengembalikan `intent` berupa salah satu dari tujuh kategori resmi dan `is_confident = true`.
- **4.5** THE ambang keyakinan SHALL menjadi urusan dalam layanan `kost-ml`; pemanggil `POST /classify` (termasuk `POST /chat` di spec 11) hanya membaca `intent` dan `is_confident` dan tidak menggandakan nilai ambang di luar pengklasifikasi (`docs/api-contract.md` bagian 4.3).

## Requirement 5 — Endpoint `POST /classify` di `kost-ml`

**User story:** Sebagai pengembang `kost-ml` dan peninjau API, saya ingin endpoint `POST /classify` berjalan sesuai kontrak v0.5 dan terpisah dari `POST /chat`, supaya klasifikasi bisa diuji secara mandiri dan dipakai ulang oleh alur chatbot.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 52 (bagian B, "REST API model melalui FastAPI"): menerima request sesuai skema, memberikan response sesuai, input tidak valid menghasilkan kode error yang tepat;
- `docs/project-plan.md` baris 89 (bagian D): endpoint klasifikasi dan chatbot dipisah **[asumsi]**;
- `docs/api-contract.md` bagian 1.3, 4.3, dan 4.5.

Acceptance criteria:

- **5.1** WHEN `POST /classify` menerima body JSON `{ "text": "<pertanyaan>" }` dengan `text` sepanjang 1 sampai 500 karakter Unicode setelah spasi tepi dibuang dan artefak model siap digunakan, THE `kost-ml` SHALL menjawab HTTP 200 dengan body JSON langsung (tanpa pembungkus `data`) memuat tepat field pada `docs/api-contract.md` bagian 4.3: `intent`, `confidence`, `is_confident`, `alternatives`, dan `classifier` (`kind: "trained"`, `version`).
- **5.2** IF body permintaan bukan JSON yang sah atau kosong, THEN THE `kost-ml` SHALL menjawab 400 `BAD_REQUEST` dalam bentuk error kontrak (`project-foundation` 19.2).
- **5.3** IF `text` tidak ada, bukan string, kosong setelah spasi tepi dibuang, melebihi 500 karakter Unicode, atau body memuat field yang tidak dikenal, THEN THE `kost-ml` SHALL menjawab 422 `VALIDATION_ERROR` dalam bentuk error kontrak dengan `details` pada kolom terkait (`docs/api-contract.md` bagian 1.3 dan 4.3; `project-foundation` 19.1). Teks tepat 500 karakter Unicode (termasuk emoji) SHALL diterima. **[turunan]**
- **5.4** IF artefak model klasifikasi belum tersedia di `ml/artifacts/` (termasuk selama task 8 spec 8 belum selesai), tidak valid, atau gagal dimuat, THEN THE `kost-ml` SHALL tetap berhasil mulai, `GET /health` SHALL tetap menjawab 200 (`project-foundation` 4.4–4.5), dan `POST /classify` SHALL menjawab 503 `SERVICE_UNAVAILABLE` dalam bentuk error kontrak dengan pesan berbahasa Indonesia yang menjelaskan pengklasifikasi belum siap (`docs/api-contract.md` bagian 4.3). **[turunan]**
- **5.5** IF klasifikasi melewati batas waktu inferensi (bila batas waktu internal dikonfigurasi atau dipicu dalam uji kegagalan), THEN THE `kost-ml` SHALL menjawab 504 `UPSTREAM_TIMEOUT` dalam bentuk error kontrak (`docs/api-contract.md` bagian 4.3).
- **5.6** THE `kost-ml` SHALL memuat artefak model hanya dari folder lokal `ml/artifacts/` (yang ikut disalin ke image Docker di `ml/Dockerfile`) dan SHALL tidak mengunduh berkas dari jaringan saat mulai atau saat melayani request (`project-foundation` 20.5).
- **5.7** WHILE melayani atau menolak `POST /classify`, THE `kost-ml` SHALL tidak menulis isi teks pertanyaan pengguna (`text`) ke log stdout maupun ke body error (`project-foundation` 2.11, 19.3).
- **5.8** WHEN `POST /classify` ditambahkan ke `kost-ml`, THE skema OpenAPI SHALL diekspor ulang ke `docs/openapi.json` lewat `python -m app.export_openapi` tanpa memerlukan `GEMINI_MODEL`, artefak model yang terlatih, atau kredensial Google, dan `ml/tests/test_openapi.py` SHALL lulus (`project-foundation` 19.5–19.6; `docs/api-contract.md` bagian 4.5).

## Requirement 6 — Dependensi paket Python baru dan batas luring

**User story:** Sebagai pemilik repo, saya ingin setiap paket Python baru yang dibutuhkan pelatihan dan inferensi klasifikasi dicatat beserta versi PyPI terbaru dan alasan penggunaannya, dan tidak dipasang sebelum saya menyetujuinya.

Kondisi lulus dari `CLAUDE.md` bagian 4, 11, dan 12; `project-foundation` 1.9, 1.11, 14.11, 19.7, 21.4; `docs/keputusan.md` (T55).

Daftar paket Python baru yang diusulkan (**versi diperiksa langsung dari PyPI pada 25 November 2026; status: menunggu persetujuan pemilik repo, belum dipasang**):

| Paket | Versi PyPI saat ini | Syarat Python | Jenis | Alasan |
| --- | --- | --- | --- | --- |
| `scikit-learn` | `1.9.1` | `>=3.11` | Langsung | Vektorisasi teks (TF-IDF), model klasifikasi ringan terlatih, validasi silang per grup (`StratifiedGroupKFold`), dan perhitungan metrik evaluasi (`accuracy`, `precision`, `recall`, `macro-F1`, `confusion_matrix`). |
| `numpy` | `2.5.5` | `>=3.12` | Transitif `scikit-learn` | Array numerik dasar yang dibutuhkan `scikit-learn`. |
| `scipy` | `1.18.1` | `>=3.12` | Transitif `scikit-learn` | Matriks jarang (*sparse matrix*) TF-IDF dan rutinitas optimasi `scikit-learn`. |
| `joblib` | `1.6.0` | `>=3.10` | Transitif `scikit-learn` | Dependensi `scikit-learn` dan serialisasi/pemuatan artefak model tersimpan. |
| `narwhals` | `2.29.0` | `>=3.10` | Transitif `scikit-learn` | Dependensi runtime baru `scikit-learn==1.9.1`. |
| `threadpoolctl` | `3.8.0` | `>=3.10` | Transitif `scikit-learn` | Dependensi runtime `scikit-learn` untuk pengendalian jumlah thread BLAS/OpenMP. |

Acceptance criteria:

- **6.1** THE paket pada tabel di atas SHALL tidak dipasang ke `ml/.venv` maupun ditambahkan ke `ml/requirements.txt` sebelum pemilik repo memberikan persetujuan tertulis. WHEN disetujui di fase implementasi, THE seluruh paket (termasuk seluruh dependensi transitifnya) SHALL dipin persis dengan `==` di `ml/requirements.txt` dan lulus `pip check` (`project-foundation` T55).
- **6.2** THE pipeline, endpoint `POST /classify`, dan seluruh `pytest` spec ini SHALL berjalan sepenuhnya luring (*offline*): tidak memanggil Gemini, Firestore, Cloud Storage, atau jaringan luar, dan tidak memerlukan kredensial Google (`project-foundation` 1.9, 1.11, 21.4).
- **6.3** THE seluruh berkas baru di `ml/` dan laporan spec ini SHALL tetap lulus seluruh pemeriksaan penjaga yang ada: `ml/tests/test_boundaries.py`, `ml/tests/test_requirements.py`, `ml/tests/test_openapi.py`, dan `web/tests/repo-secrets.test.ts`.

## Kasus gagal

| Kategori | Kriteria |
| --- | --- |
| Input salah | 5.2 (body bukan JSON atau kosong -> 400 `BAD_REQUEST`), 5.3 (`text` kosong, bukan string, >500 karakter Unicode, atau field asing -> 422 `VALIDATION_ERROR`). |
| Akses tanpa izin / privasi | 5.7 (isi pertanyaan tidak masuk log atau body error), 6.2 dan 6.3 (tidak ada header token bersama, tidak ada akses Firestore/Storage, tidak ada rahasia atau data platform terlarang). |
| Data kosong / belum final / kebocoran | 1.1–1.3 (`split_status` masih `preliminary_unreviewed`, `ready_for_spec_10` bukan `true`, masih ada baris `pending`, `split-summary.json` hilang/rusak, atau kebocoran `paraphrase_group`/teks -> pipeline keluar non-nol tanpa menimpa artefak/laporan), 3.3 (metrik tidak terdefinisi dicatat alasannya), 4.3 (teks tanpa fitur dikenal atau skor di bawah ambang -> `intent: "unknown"`, `is_confident: false`). |
| Layanan / artefak gagal | 5.4 (artefak model belum ada atau rusak -> `GET /health` tetap 200, `POST /classify` menjawab 503 `SERVICE_UNAVAILABLE`), 5.5 (inferensi melewati batas waktu -> 504 `UPSTREAM_TIMEOUT`), 6.2 (berjalan tanpa Gemini atau layanan luar). |

## Keterlacakan

| Requirement | Baris `docs/project-plan.md` | Sumber / spec lain |
| --- | --- | --- |
| 1 | B baris 60; E baris 110; F baris 130 | `CLAUDE.md` bagian 9, 12; `chatbot-question-dataset` R4, R5, aturan finalitas task 8 |
| 2 | B baris 60; D baris 86–87 (kontradiksi), 99; E baris 110; F baris 130 | `CLAUDE.md` bagian 5, 9, 10; `docs/keputusan.md`; `project-foundation` 20.5 |
| 3 | B baris 60; D baris 99; F baris 130 | `CLAUDE.md` bagian 9, 12; `chatbot-question-dataset` R3.5 |
| 4 | B baris 51 | `docs/api-contract.md` 4.3; `model-service-chatbot` (spec 11) |
| 5 | B baris 52; D baris 89 | `docs/api-contract.md` 1.3, 4.3, 4.5; `project-foundation` 2.11, 4.4–4.5, 19.1–19.7, 20.5 |
| 6 | — (dependensi dan batas layanan) | `CLAUDE.md` bagian 4, 11; `docs/keputusan.md` T55; `project-foundation` 1.9, 1.11, 14.11, 19.7, 21.4 |

## Asumsi

- **[asumsi]** Pendekatan klasifikasi memakai model ringan yang dilatih pada data latih/uji terpisah dengan endpoint `POST /classify` terpisah dari `POST /chat`, mengikuti bawaan `CLAUDE.md` bagian 10 sampai Andi mengonfirmasi kontradiksi `docs/project-plan.md` baris 86–87 (Pertanyaan 5).
- **[asumsi]** Dataset pembagian final dari spec 8 (`chatbot-question-dataset`) pada awalnya hanya berisi pertanyaan buatan tim (`team_authored`, sekitar ≥210 contoh dengan 5–6 contoh uji per kategori); skor evaluasi pada sampel uji kecil dilaporkan apa adanya dengan keterbatasan sampel (R3.4).
- **[turunan]** Nama modul pipeline adalah `pipelines.question_classification`, dengan `seed = 42`.
- **[turunan]** Ambang keyakinan awal `0,45` pada probabilitas kandidat teratas (diverifikasi melalui validasi silang per grup di `train.csv`), dan teks tanpa fitur dikenal langsung dikembalikan sebagai `intent = "unknown"`, `is_confident = false`.
- **[turunan]** Tidak ada flag untuk memaksa penulisan laporan evaluasi resmi dari data `preliminary_unreviewed`; uji pipeline sebelum task 8 spec 8 hanya berjalan di `pytest` pada direktori sementara.
- **[turunan]** Sebelum artefak final ada di `ml/artifacts/`, `kost-ml` tetap mulai dengan `GET /health` 200 dan `POST /classify` menjawab 503 `SERVICE_UNAVAILABLE`.

## Pertanyaan untuk pemilik repo, Andi, dan UMKM

### Untuk pemilik repo

1. **Persetujuan paket Python baru (Requirement 6.1).** Apakah `scikit-learn==1.9.1` beserta dependensi transitifnya (`numpy==2.5.5`, `scipy==1.18.1`, `joblib==1.6.0`, `narwhals==2.29.0`, `threadpoolctl==3.8.0` — versi PyPI 25 November 2026) disetujui untuk dipasang dan dipin `==` di `ml/requirements.txt` pada fase implementasi?
2. **Ambang keyakinan dan cara menentukannya (Requirement 4.2–4.3).** Apakah ambang keyakinan awal `0,45` **[turunan]** pada probabilitas kandidat teratas (atau disetel otomatis hanya dari validasi silang per grup di `train.csv`, tanpa pernah menyentuh `test.csv`) disetujui, atau pemilik repo menginginkan aturan tambahan seperti margin minimum antara kandidat #1 dan #2?
3. **Lokasi berkas laporan evaluasi dan penamaan modul pipeline (Requirement 2.4, 3.1).** Apakah nama perintah `python -m pipelines.question_classification` **[turunan]** dan lokasi keluaran laporan evaluasi di `ml/artifacts/classification-eval.json` ditambah ringkasan di `docs/testing/question-classification.md` (atau folder laporan khusus di `docs/`) sesuai keinginan pemilik repo?
4. **Urutan implementasi saat task 8 spec 8 masih ditunda (Requirement 1.4, 5.4).** Selama task 8 spec 8 (tinjauan pemilik repo) masih ditunda, apakah spec 10 nantinya boleh diimplementasikan sampai tahap kode pipeline + endpoint `POST /classify` + `pytest` (dengan mode uji pipeline di direktori sementara dan `POST /classify` menjawab 503 tanpa artefak final), lalu pelatihan & laporan evaluasi resmi dijalankan setelah task 8 spec 8 selesai?

### Untuk Andi (pemilik spec 10 dan 11) — masih terbuka [asumsi]

5. **Konfirmasi kontradiksi cara klasifikasi (`docs/project-plan.md` baris 86–87 vs baris 60, 89, 99, 110, 130).** Melanjutkan Pertanyaan 7 di spec 8: apakah keputusan final tim tetap memakai model klasifikasi teks ringan terlatih dengan endpoint `POST /classify` terpisah (bawaan `CLAUDE.md` bagian 10), atau beralih ke klasifikasi lewat Gemini API dengan `test.csv` sebagai *benchmark*?
6. **Ambang keyakinan untuk alur `POST /chat` (Requirement 4).** Apakah ambang keyakinan untuk memicu `unknown` / `low_confidence` di spec 11 lebih cocok memakai batas probabilitas tetap dari validasi silang data latih, dan apakah ada target nilai minimum `macro-F1` internal tim (di luar pelaporan jujur hasil aktual)?

### Untuk UMKM / pengelola (lewat pemilik repo) — masih terbuka [asumsi]

7. **Pertanyaan nyata tambahan (melanjutkan spec 8 Pertanyaan 10–11).** Tidak ada pertanyaan baru khusus spec 10; bila UMKM kelak mengizinkan contoh pertanyaan WhatsApp nyata (teranonimkan di `data/clean/chatbot-questions/`), pipeline spec 8 dan spec 10 dapat dijalankan ulang untuk mengevaluasi pengaruhnya terhadap klasifikasi.
