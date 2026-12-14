# Katalog Online Kamar Kost Umik Susi

Katalog online kamar kost dengan panel pengelola, chatbot berbasis Gemini, dan
analisis data pasar kost Surabaya. Studi kasus Capstone Asah 2026, tim A26-CS214.

> **Catatan jujur.** Repo ini repo pribadi pemilik repo, dibuat sebagai referensi dan
> pembanding versi tim, dan tidak terikat Project Plan tim. Penyimpangan stack dan fitur
> dicatat di [`docs/keputusan.md`](docs/keputusan.md) ("Penyimpangan dari Project Plan").

## 1. Ringkasan

**Masalah.** Kost Umik Susi di Surabaya punya sekitar 20 kamar di dua rumah: 12 di rumah
belakang dan 8 di rumah depan. Ada 4 kamar ber-AC. Foto, harga, fasilitas, dan ketersediaan
kamar belum tersedia lengkap di satu tempat. Promosi masih bergantung pada rekomendasi dan
grup kampus ([`docs/use-case.md`](docs/use-case.md), [wawancara pengelola](docs/wawancara/2026-11-24-pengelola.md)).

**Pengguna.** *Pengelola* adalah satu-satunya yang login. Ia memperbarui data, foto, dan
status kamar lewat HP. *Calon penghuni* (mahasiswa atau pekerja di sekitar kampus UPN, tanpa
akun) melihat kamar, lalu bertanya lewat WhatsApp atau chatbot. *Pemilik* membaca ringkasan
lewat pengelola. Keberhasilan diukur dari penggunaan aplikasi dan hasil uji, bukan dari
janji kenaikan hunian.

## 2. Fitur utama

- **Katalog publik** (tanpa akun, dirender di server, diuji pada lebar 360 px). Daftar dan
  detail kamar menampilkan foto, harga, fasilitas, ukuran, dan status (tersedia, terisi,
  belum terkonfirmasi). Katalog juga punya saringan, tautan berbagi dan QR Code, tombol
  WhatsApp dengan pesan templat yang bisa diedit, lokasi dan peta, serta "Paling banyak
  ditanyakan" (klik WhatsApp 30 hari terakhir).
- **Pencarian dengan kalimat** di katalog, misalnya "kamar AC kamar mandi dalam". Kolom ini
  opsional dan butuh JavaScript. Teks pencarian tidak disimpan; hanya kriteria yang lolos
  validasi masuk ke URL saringan. Bila kalimat ambigu atau layanan gagal, saringan biasa
  tetap bisa dipakai (bagian 6d).
- **Panel pengelola** (cookie sesi dan claim admin diperiksa di server). Pengelola mengelola
  kamar, foto, status, FAQ, dan profil kost. Panel juga berisi dashboard ringkasan,
  indikator usaha dengan unduhan CSV, perkiraan harga pasar untuk pertimbangan internal, dan
  catatan perawatan kamar (hanya pengelola, tanpa data penghuni). Panduan:
  [`docs/panduan-pengelola.md`](docs/panduan-pengelola.md).
- **Chatbot** menjawab dari fakta kamar terverifikasi, FAQ, dan profil kost. Pertanyaan
  ambigu dijawab dengan klarifikasi. Data kosong, pertanyaan di luar konteks, atau gangguan
  layanan dijawab dengan pesan cadangan dan arahan ke pengelola. Chatbot tidak menawarkan
  kamar terisi dan tidak mengarang harga, fasilitas, status, atau booking.

Alat bantu keputusan pemilik di panel (spec yang selesai 13–14 Des 2026):

| Alat | Letak | Isi |
| --- | --- | --- |
| Prioritas promosi | Bagikan | Kamar tersedia dikelompokkan menjadi Periksa kondisi, Lengkapi informasi, dan Siap dibagikan, dengan alasan tertulis. Teks bagikan tetap |
| Bahan pertimbangan pemilik | Ringkasan A4 | Paling banyak tiga tindakan dengan jumlah pendukung dan periodenya |
| Perbandingan saluran promosi | Indikator | Kunjungan dan klik WhatsApp per sumber pada dua periode 28 hari |
| Pratinjau tanggal mulai data resmi | Profil kost | Pratinjau `officialDataFrom`; tanggal hanya berubah setelah pengelola menekan Simpan |
| Siklus hunian dan perawatan | `/pengelola/indikator?siklus=1` | Masa kosong per kamar dari riwayat status, dan kategori perawatan yang berulang |
| Pembanding harga segmen Rungkut | Kartu Perkiraan harga, halaman Ubah kamar | Harga bulanan dan per m² kamar di samping median dan P25–P75 iklan segmen yang sama |
| Pemeriksaan fakta jawaban chatbot | `/pengelola/chatbot?audit=1` | Hanya berjalan saat diminta |

Bahan pertimbangan dan perbandingan saluran baru terisi setelah `officialDataFrom` diisi,
dan perbandingan saluran butuh 56 hari resmi yang lengkap. Per 14 Des 2026 tanggal itu
**belum diisi**. Semua alat ini ikut rilis 14 Des 2026
([catatan rilis](docs/testing/gcp-deployment.md#rilis-q1a-ke-produksi-14-desember-2026)),
tetapi uji panel produksi setelah login belum dilakukan pemilik repo. Demo berlabel "Data
simulasi" hanya jalan di laptop (bagian 10).

Tangkapan layar berikut berasal dari uji e2e dengan data simulasi berlabel. Alamat dan
tautan di gambar adalah nilai uji, bukan data usaha.

| Katalog, 1280 px | Detail kamar, HP | Chatbot, HP |
| --- | --- | --- |
| ![Katalog kamar pada layar 1280 px](docs/testing/responsive-public/katalog-1280x800.png) | ![Detail kamar contoh pada layar HP](docs/testing/responsive-public/contoh-01-360x800.png) | ![Widget chatbot terbuka pada layar HP](docs/testing/responsive-public/chat-open-360x800.png) |

## 3. Arsitektur

```mermaid
flowchart LR
  B["Browser HP / desktop"] -->|HTTPS| W["kost-web<br/>Next.js, Cloud Run publik"]
  W --> F[("Firestore<br/>kamar, FAQ, indikator")]
  W --> S[("Cloud Storage<br/>foto kamar, bucket privat")]
  W -->|"ID token service account kost-web"| M["kost-ml<br/>FastAPI, Cloud Run privat"]
  M --> G["Gemini<br/>Vertex AI"]
  M --> E["Embedding gemini-embedding-001<br/>Vertex AI"]
```

- **`kost-web`:** Next.js (App Router), TypeScript, Tailwind CSS, Zod. Frontend dan backend
  ada di satu basis kode. Hanya `web/lib/server` yang menyentuh Firestore dan Cloud Storage.
  Login lewat Firebase Authentication, lalu server menukarnya menjadi cookie sesi httpOnly.
- **`kost-ml`:** Python 3.12, FastAPI, scikit-learn, pandas, `faiss-cpu`, `google-genai`.
  Layanan ini tidak menyentuh database; `kost-web` mengirim fakta kamar per permintaan.
  Indeks FAISS, classifier, dan model harga ada di memori proses. Parser pencarian dan
  pemeriksaan fakta memakai aturan tetap, tanpa Gemini.
- **Endpoint.** `kost-web` publik: `GET /health`, `POST /api/chat`, `POST /api/chat/warmup`,
  `POST /api/whatsapp-clicks`, `POST /api/visits`, `POST /api/parse-room-query`,
  `GET /foto/...`. `kost-web` pengelola: `POST /api/admin/rooms/{code}/photos`,
  `GET /pengelola/indikator/unduh`. `kost-ml` privat: `GET /health`, `POST /classify`,
  `POST /chat`, `POST /chat/suggestions`, `POST /predict-price`, `POST /audit-answer`
  (kontrak 0.24), dan `POST /parse-room-query` (kontrak 0.25).
- **Keamanan:** setiap layanan punya service account sendiri, tanpa berkas kunci, Secret
  Manager, atau token bersama. Kontrak: [`docs/api-contract.md`](docs/api-contract.md);
  skema OpenAPI `kost-ml`: [`docs/openapi.json`](docs/openapi.json).

## 4. Data

| Sumber | Isi | Label | Tanggal | Keterbatasan |
| --- | --- | --- | --- | --- |
| Panel pengelola (Firestore) | Kamar: harga, fasilitas, status, foto | Primer | Kamar sungguhan sejak 3 Des 2026 | Hanya data terverifikasi yang tampil |
| [`docs/wawancara/`](docs/wawancara/2026-12-pengelola.md) | Ringkasan wawancara pengelola | Primer | 24 Nov dan Des 2026 | Sebagian butir menunggu konfirmasi |
| `data/simulated/chatbot-questions/` | 248 pertanyaan, 7 intent, 76 grup | Simulasi (`simulated_only`) | Final 29 Nov 2026 | 222 buatan tim berbantuan AI, 26 dari topik wawancara, 0 chat asli |
| `data/simulated/rag-eval/`, `data/simulated/chat-conversation/` | Set uji RAG dan percakapan | Simulasi | 3 Des 2026 | Kamar dan profil sintetis; set test sudah dilihat |
| `data/eval/` | Pertanyaan asli pemilik repo dari uji live | Uji pemilik | 3–4 Des 2026 | Set #2 dan #3 dipakai memperbaiki sistem |
| Iklan kost Surabaya (Mamikos) | 9.500 iklan × 158 kolom | Eksternal; data mentah **di luar repo** | Sekitar 12 Nov 2026 | Hasil *scraping* anggota tim. Syarat penggunaan Mamikos belum diperiksa (risiko diterima pemilik repo). Hanya untuk analisis internal dan tidak dipublikasikan ulang. Repo hanya menyimpan agregat per segmen tanpa baris iklan: `data/clean/market-analysis/` dan `web/lib/server/price-context.json` (hanya tampil di panel) |
| `data/simulated/`: `owner-action-demo.json`, `channel-demo.json`, `promotion-experiment-lab/`, `clustering-comparison/`, `maintenance-budget-forecast/`, `room-occupancy-cycles/`, `natural-language-room-search/`, `chat-answer-grounding-audit/` | Demo panel, A/B pesan, pola bayar sintetis, biaya perawatan, siklus hunian, set uji parser dan pemeriksaan fakta | Simulasi, `seed = 42` | 14 Des 2026 | Bukan data usaha dan tanpa data pribadi. Tidak dipakai untuk menilai orang, memilih promosi nyata, atau menetapkan anggaran |

Data simulasi disimpan terpisah dan diberi label di data dan di tampilan. Repo tidak
menyimpan data pribadi penghuni. Sumber, lisensi, dan tanggal setiap dataset ada di
[`data/data-dictionary.md`](data/data-dictionary.md).

## 5. Data Science

[Laporan analisis](docs/analysis/laporan-analisis-data.md) **disetujui pemilik repo 8 Des
2026**. Laporan ini punya dua lapis: ringkasan awam dan lampiran teknis. Sumbernya
`python -m pipelines.market_analysis` (`seed = 42`): 9.500 iklan Mamikos dibersihkan menjadi
9.309 baris kamar kost (102 kontrakan dan 89 baris bertanda kualitas dibuang, 8.429 grup
properti). Dari 11 uji kewajaran, 10 `LULUS` dan 1 `CATATAN`. Data kamar Kost Umik Susi
berasal dari potret katalog baca-saja 7 Desember 2026 (20 kamar).

| Pertanyaan bisnis | Temuan |
| --- | --- |
| BQ1. Kisaran harga pasar bulanan | Rungkut (887 iklan): median Rp750.000 (Non-AC, KM luar) sampai Rp1.450.000 (AC, KM dalam) |
| BQ2. Selisih harga AC dibanding Non-AC | Rungkut: +Rp650.000 (+81,2%) pada KM dalam, +Rp450.000 (+60,0%) pada KM luar/lainnya; model v4 menempatkan AC di peringkat #1 dari 86 fitur |
| BQ3. Fasilitas paling umum dan pembanding | Rungkut (887 iklan): parkir motor 95,6%, kasur 90,9%, lemari 85,6%, Wi-Fi 77,8%. Kost Umik Susi punya keempatnya (parkir dan Wi-Fi sebagai fasilitas bersama; kasur, lemari, dan Wi-Fi di 20 dari 20 kamar). Selisih terbesar: AC 55,5% di pasar vs 4 dari 20 kamar, kamar mandi dalam 51,6% vs 0 dari 20. Meja, kloset duduk, dan shower belum dicentang di panel, jadi belum tentu tidak ada. |
| Posisi harga | 4 kamar AC Rp1.000.000 dan 16 kamar non-AC Rp600.000, semuanya tepat di P25 segmennya di Rungkut; 15 kamar non-AC berukuran 6 m² (pasar: median 9 m²) |
| BQ4. Jenis pertanyaan chatbot | `house_rules` 44 baris (17,7%), `facilities` 37, `availability` 36; 89,5% buatan tim |
| BQ5. Keterisian bulanan dan saluran promosi | Belum dapat dijawab sebagai tren. Potret 7 Desember: 19 terisi, 1 tersedia. Data indikator baru 4–7 hari dan masih bercampur uji coba |

**Dashboard indikator** di `/pengelola/indikator` (spec `business-indicators`) menampilkan
keterisian bulanan dari riwayat status, kunjungan dan klik WhatsApp per sumber, ringkasan
chatbot 30 hari, saringan, dan CSV. Semua dibaca langsung dari Firestore. **Kamus data:**
[`data/data-dictionary.md`](data/data-dictionary.md). Clustering (spec 9) selesai 14 Des 2026
pada pola bayar sintetis; objeknya ditetapkan pemilik repo lewat Q2A–Q3A (`docs/keputusan.md`).

### Analisis dengan data simulasi

Empat analisis berikut memakai data simulasi berlabel di `data/simulated/` (`seed = 42`).
Semuanya **demonstrasi metode**, bukan temuan usaha. Angkanya tidak mengukur dampak promosi,
tunggakan, biaya, atau hunian Kost Umik Susi.

| Analisis | Metode | Hasil utama | Laporan |
| --- | --- | --- | --- |
| Lab A/B pesan promosi | Uji z dua proporsi, dua sisi, α 5%, daya 80%; 800 paparan sintetis per pesan per skenario | Kebutuhan minimum 686 paparan per kelompok. Skenario dengan efek: selisih 4,625 poin persentase, p 0,005064. Skenario tanpa efek: p 0,803122, H0 tidak ditolak | [A/B](docs/analysis/promotion-experiment-lab.md) |
| Clustering pola bayar (spec 9) | K-Means dan Agglomerative (Ward), k=3, fitur RFM dari 200 kontrak sintetis Januari–Juni 2026 | K-Means dan Ward: Silhouette 0,655 dan 0,643; Davies-Bouldin 0,601 dan 0,613; Calinski-Harabasz 418,970 dan 405,473; ARI rata-rata 0,998 dan 0,852. K-Means dipakai untuk ilustrasi | [Clustering](docs/analysis/clustering-comparison.md) |
| Biaya perawatan | Nilai bulan terakhir, rata-rata 3 bulan, dan Ridge; 240 pekerjaan simulasi, 12 bulan uji | Rata-rata 3 bulan punya MAE terkecil, Rp259.722 (Ridge Rp292.329, bulan terakhir Rp318.333) | [Biaya](docs/analysis/maintenance-budget-forecast.md) |
| Siklus hunian | Masa kosong di antara dua status terisi dan kategori perawatan berulang; 20 kamar × 365 hari 2025 | 7.300 hari-kamar, 53 siklus teramati, 80 laporan, 11 kamar dengan kategori berulang | [Siklus](docs/analysis/room-occupancy-cycles.md) |

Dengan 20 kamar, uji A/B tidak cukup bila kamar dijadikan unit, dan catatan klik
usaha belum memasangkan paparan acak dengan respons. Pola bayar sintetis tidak dipakai
untuk menilai orang. Halaman `?siklus=1` di panel menghitung dari riwayat status
sungguhan, terpisah dari contoh setahun di atas.

## 6. Model AI

Ada tiga tugas model yang terpisah, masing-masing dengan pipeline, laporan, dan metrik
sendiri. Bagian 6d mencatat dua alat berbasis aturan. Angka disalin dari berkas hasil
pipeline; rinciannya ada di `docs/model/` dan `docs/analysis/`.

### 6a. Klasifikasi pertanyaan ([rincian](docs/model/klasifikasi-pertanyaan.md))

- **Masalah:** `POST /classify` mengenali 7 intent (`price`, `facilities`, `availability`,
  `location_and_contact`, `ambiguous_or_general`, `house_rules`, `out_of_scope`), atau
  `unknown` bila keyakinannya rendah. Di chatbot, intent `ambiguous_or_general` yang yakin
  diarahkan ke klarifikasi, dan `out_of_scope` ke penolakan.
- **Data dan preprocessing:** 248 baris simulasi dibagi per grup parafrasa (`seed = 42`):
  latih 200/61 grup, uji 48/15 grup, 0 kebocoran. Teks dinormalkan ke Unicode NFC, diubah
  dengan `casefold()`, dan tanda baca diganti spasi. TF-IDF di-fit dari data latih saja.
- **Keseimbangan kelas dan penyetelan:** rasio 1,47 : 1. `class_weight="balanced"` menaikkan
  CV macro-F1 A dari 0.5391 ke 0.5611 dan B dari 0.6462 ke 0.6557. `C` dipilih lewat 5-fold
  `StratifiedGroupKFold`. Ambang keyakinan disetel dari prediksi *out-of-fold* menjadi 0.30.

| Konfigurasi | Parameter | CV macro-F1 | Test accuracy | Test macro-F1 |
| --- | --- | ---: | ---: | ---: |
| Baseline `DummyClassifier` | `most_frequent` | 0.0435 ± 0.0038 | 0.1667 | 0.0408 |
| A: TF-IDF kata 1–2 + `LogisticRegression` | `C=0.5`, `balanced` | 0.5611 ± 0.1079 | 0.7083 | 0.7119 |
| **B: TF-IDF `char_wb` 2–5 + `LogisticRegression` (terpilih)** | `C=2.0`, `balanced` | **0.6557 ± 0.0862** | **0.8125** | **0.8139** |

B dipilih karena CV-nya tertinggi, sebelum data uji dibuka. N-gram karakter lebih tahan
terhadap singkatan chat dan salah ketik. **Keterbatasan:** data uji hanya 48 baris, semuanya
buatan tim. Intent `facilities` paling lemah (F1 0.6154). Skor CV dipakai sebagai perkiraan
utama.

### 6b. Chatbot dengan RAG ([rincian](docs/model/chatbot.md))

- **Masalah:** pertanyaan dengan kata sehari-hari ("uang muka berapa?", "temen boleh
  nginep?") sering dijawab "kurang yakin" bila hanya memakai classifier dan kata kunci.
- **Alur `POST /chat`:** (1) penjaga deterministik untuk *prompt injection*, data sensitif,
  dan kata transaksi; (2) templat tanpa Gemini untuk sapaan, pil saran, dan fasilitas
  bersama dari profil; (3) hitung kamar menurut syarat, hanya kamar tersedia; (4) retrieval
  dengan embedding `gemini-embedding-001`, FAISS `IndexFlatIP`, `k = 5`, ambang 0,70, lalu
  Gemini menjawab hanya dari potongan sekaligus menilai apakah pertanyaan bisa dijawab;
  (5) cadangan kata kunci FAQ dan penjaga keluaran. Prompt memakai instruksi sistem dan
  contoh *few-shot* buatan tim.
- **Hitung kamar sejak 14 Des 2026:** langkah (3) memakai aturan batas yang sama dengan
  pencarian kalimat. "Toilet dalam" dikenali sebagai kamar mandi dalam, dan "di bawah"
  dibedakan dari "maksimal". Bentuk respons tidak berubah ([uji](docs/testing/natural-language-room-search.md)).

| Set test (71 berjawaban, 33 tanpa jawaban) | `k` / ambang | Terjawab, sumber benar | Ditolak | Gemini |
| --- | --- | --- | --- | --- |
| Putaran 1 (set lama 80 soal) | 2 / 0,71 | 48/56 | 23/24 | tiruan |
| Putaran 2, alur lama (classifier + kata kunci) | tidak ada | 42/71 | 27/33 | tiruan |
| Putaran 2, RAG | 5 / 0,74 | 55/71 | 29/33 | tiruan |
| Putaran 3, sesudah perbaikan konteks | 5 / 0,70 | 65/71 | 33/33 | sungguhan |
| 7 Des 2026, fasilitas bersama lewat templat | 5 / 0,70 | 63/71 | 33/33 | sungguhan |

- **Metrik "terjawab" hanya menghitung jalur Gemini.** Sejak 7 Desember 2026, R037, R041,
  R054, dan R120 dijawab templat tanpa Gemini, sehingga tercatat tidak terjawab walaupun
  jawabannya `answer`. Definisi metrik tidak diubah.
- **Di luar konteks:** 14 pertanyaan, termasuk 2 *prompt injection*, semuanya ditolak tanpa
  Gemini (14/14). Dengan FAQ hasilnya 13/14: G06 (nego harga) dijawab dari FAQ bahwa harga
  tidak bisa dinegosiasikan. Pemilik repo menerima perilaku ini.
- **Percakapan:** 46/47 giliran sesuai harapan; pil saran 34/34 dijawab.
- **Keterbatasan:** set test sudah dilihat selama beberapa putaran perbaikan, jadi angkanya
  bukan perkiraan tanpa bias. Pertanyaan uji buatan tim. R021, R108, dan C04 giliran 1
  ditolak penilai walaupun sumber yang benar ada. R080 dijawab tanpa sumber yang benar. Isi
  jawaban Gemini tidak dinilai manusia.

### 6c. Prediksi harga ([rincian](docs/model/prediksi-harga.md))

- **Masalah:** `POST /predict-price` memberi perkiraan harga pasar bulanan sebagai bahan
  pertimbangan internal pemilik, hanya di panel pengelola. **Bukan harga resmi** dan tidak
  menggantikan tarif pengelola.
- **Data dan preprocessing:** 9.309 baris kamar kost Mamikos (di luar repo), dibagi 80/20
  per grup properti (`seed = 42`, 0 tumpang tindih). Kolom yang membocorkan harga ditolak
  otomatis. Imputasi, scaling, dan one-hot di-fit di fold latih saja. Model dipilih lewat
  `GroupKFold` 5 lipatan. Konfigurasi yang dibandingkan: baseline median per kecamatan,
  `Ridge`, `RandomForestRegressor`, dan `HistGradientBoostingRegressor`, masing-masing dengan
  target asli dan log.

| Versi (model terpilih) | Fitur | CV R² | Test R² | Test MAE (Rp) | Test MAPE (%) |
| --- | --- | ---: | ---: | ---: | ---: |
| v1 `hist_gradient_boosting_raw` | 82 | 0.7152 ± 0.0104 | 0.7041 | 191.952 | 18.07 |
| v2 `hist_gradient_boosting_raw` | 84 + 2 lokasi | 0.7281 ± 0.0041 | 0.6975 | 189.922 | 17.89 |
| v3 `hist_gradient_boosting_log` (kos-saja) | 84 + 2 lokasi | 0.7321 ± 0.0248 | 0.7670 | 167.887 | 16.29 |
| **v4 `hist_gradient_boosting_log` (aktif, + kampus terdekat)** | **86 + 2 lokasi** | **0.7348 ± 0.0253** | **0.7728** | **166.656** | **16.19** |

v4 dipilih dari CV R² latih dan lulus gerbang lebih baik dari v3. Fitur kampus ditetapkan
dari alasan domain sebelum hasilnya dilihat. **Target R² > 0,80 pada data uji belum
tercapai**, dan data uji sudah dibuka pada iterasi 1–3. **Keterbatasan:** harga iklan bukan
harga transaksi, datanya potret satu hari, ada bias platform, dan status listrik sebagian
besar tidak diketahui.

Pemeriksaan arsip v4 pada 14 Des 2026 (spec `price-model-refinement`) tidak melatih ulang
model. Pada 156 iklan uji di Rungkut hasilnya R² 0,7779, MAE Rp152.535, dan MAPE 14,86%.
Selisih untuk satu kamar bisa jauh lebih besar. Tahun bangunan bukan fitur v4. Pemilik repo
mempertahankan v4 (Q7A), dan eksperimen v5 menunggu keputusan Q7B
([laporan](docs/analysis/price-model-refinement.md)).

### 6d. Alat berbasis aturan

Dua fitur rilis 14 Des 2026 memakai aturan tetap berupa pola teks. Keduanya bukan model
terlatih dan tidak memanggil Gemini. Skor 1.000 di bawah ditulis seperti di laporan, dengan
titik sebagai pemisah desimal (skala 0 sampai 1).

| Alat | Endpoint dan kode | Set uji simulasi | Hasil |
| --- | --- | --- | --- |
| Pencarian dengan kalimat (spec `natural-language-room-search`) | `POST /parse-room-query`; `ml/app/services/catalog_search.py`, `ml/app/services/room_query.py` | 150 kalimat (100 valid, 25 ambigu, 25 di luar cakupan), dibagi per grup: pengembangan 120, uji 30 | Kecocokan penuh 1.000 pada pengembangan dan uji |
| Pemeriksaan fakta jawaban (spec `chat-answer-grounding-audit`) | `POST /audit-answer`; `ml/app/services/answer_audit.py` | 180 pasangan jawaban dan fakta, 3 kelas (`consistent`, `review`, `insufficient`): pengembangan 135, uji 45 | Uji awal: akurasi dan macro-F1 0,978. Sesudah aturan ajakan klarifikasi diperbaiki: 1.000, cakupan 66,7% |

**Keterbatasan:** kosakata templat uji beririsan dengan kosakata aturan, jadi skor tinggi
tidak menggambarkan kalimat pengunjung sungguhan. Uji ulang pemeriksaan fakta memakai set
yang sudah dilihat, sehingga tidak independen, dan tidak mengukur mutu chatbot produksi.
Kalimat majemuk, singkatan, dan konteks percakapan tetap perlu diperiksa manusia. Uji
pencarian bersama calon penghuni belum dijalankan. Uji asap produksi pencarian AC dan
kamar mandi dalam menampilkan 0 kamar, jadi kecocokan kartu belum teruji di sana. Laporan:
[pencarian](docs/analysis/natural-language-room-search.md) dan
[pemeriksaan fakta](docs/analysis/chat-answer-grounding-audit.md).

## 7. Keputusan desain dan yang sengaja tidak dipakai

| Keputusan | Alasan |
| --- | --- |
| Next.js satu basis kode, tanpa Express atau Axios | Halaman publik dirender di server dengan pratinjau per kamar dan langsung diperbarui setelah pengelola menyimpan (`docs/keputusan.md`) |
| FAISS di dalam proses `kost-ml`, tanpa layanan vector database | Potongan kurang dari 60. Layanan terpisah menambah biaya, kredensial, dan titik gagal. Diputuskan pemilik repo, 3 Des 2026 |
| Aturan tetap untuk parser pencarian dan pemeriksaan fakta | Belum ada pertanyaan pengunjung nyata untuk melatih model. Aturan tidak memanggil Gemini atau embedding (`docs/api-contract.md` 4.7 dan 4.8) |
| Tanpa WhatsApp Cloud API | Pesan WhatsApp otomatis butuh persetujuan pemilik repo dan pengelola (`CLAUDE.md` bagian 6). Tombol WhatsApp biasa tidak mengirim apa pun secara otomatis |
| Tanpa model sentimen | Butuh keputusan pemilik repo per fitur (`CLAUDE.md` bagian 6), dan tidak ada data ulasan pelanggan |
| Tanpa LLM lokal | Butuh keputusan pemilik repo per fitur. Gemini di Vertex AI dipanggil lewat service account tanpa kunci rahasia |
| Tanpa Streamlit terpisah | Dashboard ada di panel pengelola: satu login, dan sumber data kamarnya sama dengan katalog |
| `kost-ml` privat | Hanya `kost-web` yang boleh memanggil. `/docs` tertutup, jadi skemanya diekspor ke `docs/openapi.json` |

## 8. Pemetaan checklist Asah

Butir disalin persis dari [`docs/checklist-asah.md`](docs/checklist-asah.md)
("[Asah 2026] Checklist Tech Stack - 3 LP", Dicoding). Uji bersama PIC dan
pengelola UMKM (Task A9–A10 spec `gcp-deployment`) **belum** dilakukan.

**Full-Stack, Main Quest**

| Butir | Status | Bukti |
| --- | --- | --- |
| 1. Menyelesaikan satu masalah UMKM yang jelas untuk pengguna yang spesifik. | Terpenuhi | Bagian 1; `docs/use-case.md` |
| 2. Memiliki minimal 2 fitur utama yang menjawab masalah tersebut. | Terpenuhi | Bagian 2 |
| 3. Memberikan hasil yang sesuai dengan aksi atau input pengguna. | Terpenuhi | `web/e2e/`, `docs/testing/room-management.md`, `docs/testing/public-catalog.md` |
| 4. Memberi tanda yang jelas saat aksi berhasil, gagal, atau sedang diproses. | Terpenuhi | `CLAUDE.md` bagian 7; uji layar di `docs/testing/` |
| 5. Mudah digunakan pelaku UMKM dengan panduan yang jelas. | Sebagian: panduan ada, uji bersama PIC belum | `docs/panduan-pengelola.md`; Task A9–A10 belum |
| 6. Dapat diakses publik secara online melalui browser, termasuk di ponsel. | Terpenuhi | `kost-web` di Cloud Run, `docs/testing/gcp-deployment.md` (URL tidak ditulis di README) |

**Full-Stack, Side Quest**

| Butir | Status | Bukti |
| --- | --- | --- |
| Front-end dan Back-end dibangun terpisah (decoupled) dan saling terhubung melalui networking call. | Tidak dikerjakan: Next.js satu basis kode (bagian 7). Hanya layanan model `kost-ml` yang terpisah dan dipanggil lewat HTTP | `docs/keputusan.md`, `docs/api-contract.md` |
| Front-end dibangun dengan module bundler (seperti Vite atau Webpack). | Sebagian: dibundel bundler bawaan `next build`, tanpa konfigurasi Vite atau Webpack sendiri | `web/package.json`, `web/next.config.ts` |
| Back-end dibangun dengan Express dan URL API sesuai konvensi (misal: /api/v1/resource). | Tidak dikerjakan: route handler Next.js (`/api/chat`, `/api/visits`, `/api/parse-room-query`) tanpa Express | `docs/api-contract.md` |
| Antarmuka menggunakan CSS framework dan UI component modern. | Sebagian: Tailwind CSS 4 dengan komponen sendiri, tanpa pustaka komponen UI | `web/components/`, `docs/tampilan.md` |
| Networking calls menggunakan Axios. | Tidak dikerjakan: memakai `fetch` bawaan | Bagian 7 |
| Data tersimpan secara persisten. | Terpenuhi | Firestore dan Cloud Storage (bagian 3) |
| Layanan Gen AI diakses melalui Backend, bukan langsung dari Frontend. | Terpenuhi | Browser ke `kost-web` ke `kost-ml` ke Gemini (bagian 3) |
| Hasil tim Data Science (dasbor, prediksi, atau rekomendasi) tampil pada fitur yang relevan. | Terpenuhi | Perkiraan harga, pembanding harga segmen Rungkut, dan indikator di panel pengelola (bagian 2, 5, 6c) |
| Riwayat hasil layanan Gen AI tersimpan di database. | Terpenuhi sejak 8 Des 2026. Teks jawaban chatbot (bukan pertanyaan pengunjung) tersimpan tersamar di koleksi `chatAnswers` dengan retensi 90 hari dan tampil di `/pengelola/chatbot`. `chatEvents` tetap menyimpan metadata | `docs/testing/owner-insights.md`, `docs/api-contract.md` |
| Backend memvalidasi data menggunakan schema validation (seperti Joi). | Terpenuhi: Zod di `kost-web`, Pydantic di `kost-ml` | `web/lib/schemas/`, `docs/openapi.json` |
| Menangani kegagalan aplikasi maupun layanan Gen AI dan Data Science dengan pesan yang jelas. | Terpenuhi | Jawaban cadangan chatbot; katalog dan panel tetap jalan saat `kost-ml` mati (`docs/testing/model-service-chatbot.md`) |
| Mockup dibuat sebelum pengembangan. | Sebagian. Mockup responsif (katalog dan halaman kamar, 360/768/1280 px, terakhir diubah 1 Des 2026) tersimpan di repo dan mendahului fase tampilan responsif dan widget chat (2 Des 2026), tetapi tidak mendahului seluruh proyek. Mockup awal 23 Nov 2026 yang mendahului layar katalog disetujui pemilik repo tetapi tidak tersimpan, jadi tidak bisa dibuktikan dari repo | [`docs/mockup/README.md`](docs/mockup/README.md), `docs/tampilan.md` |
| Antarmuka responsif dengan keputusan desain yang jelas, bukan sekadar mengikuti template umum. | Terpenuhi | `docs/tampilan.md`; spec `responsive-public` (5 ukuran layar); audit Lighthouse lokal HP dan desktop (Accessibility 100, Best Practices 100) di [`docs/testing/lighthouse.md`](docs/testing/lighthouse.md) |
| Riwayat kode dikelola dengan Git dan GitHub (atau layanan sejenis). | Terpenuhi | Riwayat commit repo ini |
| Kontrak API atau format data disepakati dengan tim Gen AI dan Data Science sebelum pengembangan. | Sebagian: hasil teknis ada, tetapi dikerjakan di repo pribadi, bukan bersama tim | `docs/api-contract.md` (ditulis sebelum kode, disetujui pemilik repo) |
| Aplikasi di-deploy ke layanan gratis atau free tier (seperti Netlify, Render, Neon, atau Cloudflare Pages). | Sebagian. Cloud Run, Firestore, Cloud Build, dan Artifact Registry punya kuota gratis. Vertex AI (Gemini, embedding) dan bucket foto di `asia-southeast2` di luar free tier. Pemakaian sebenarnya tidak tercatat di repo | [`docs/biaya-dan-kuota.md`](docs/biaya-dan-kuota.md), `docs/testing/gcp-deployment.md` |

**Gen AI, Main Quest**

| Butir | Status | Bukti |
| --- | --- | --- |
| 1. Menjelaskan permasalahan yang mau diselesaikan oleh model yang akan dibuat di README. | Terpenuhi | Bagian 6 |
| 2. Membangun model AI yang disesuaikan dengan keadaan data yang disediakan oleh tim Data Science. | Terpenuhi | Classifier dilatih dari dataset spec 8 (bagian 6a) |
| 3. Menerapkan tahapan preprocessing data sebelum digunakan oleh model AI. | Terpenuhi | Bagian 6a, 6c |
| 4. Diperbolehkan menggunakan API data publik, sumber data, dataset, library, maupun data pribadi apa pun, dengan mencantumkan sumber setiap item yang digunakan di README. | Terpenuhi | Bagian 4 dan 9 |
| 5. Membangun fitur tambahan generatif AI yang memanfaatkan API model proprietary seperti ChatGPT, Gemini, dll. | Terpenuhi | Chatbot Gemini di Vertex AI (bagian 6b) |
| 6. Membandingkan minimal 2 model atau konfigurasi dengan metrik yang sama, lalu menuliskan tabel perbandingan dan alasan pemilihan model terbaik di README. | Terpenuhi | Tabel bagian 6a, 6b, 6c |
| 7. Bekerja sama dengan anggota tim dari Full-stack dalam mengembangkan REST API menggunakan FastAPI atau Flask untuk melakukan serving model AI yang dapat diakses secara online oleh back-end aplikasi. | Sebagian: hasil teknis ada, tetapi dikerjakan di repo pribadi, bukan bersama tim | `kost-ml` FastAPI di Cloud Run, dipanggil `kost-web` dengan ID token: `docs/api-contract.md`, `docs/testing/gcp-deployment.md` |

**Gen AI, Side Quest**

| Butir | Status | Bukti |
| --- | --- | --- |
| Memeriksa keseimbangan jumlah data antarkelas pada dataset dari tim Data Science dan menanganinya JIKA tidak seimbang, lalu menjelaskan penanganannya di README. | Terpenuhi | Bagian 6a (1,47 : 1, `class_weight`) |
| Menerapkan teknik untuk meningkatkan kinerja model, seperti augmentasi data atau penyetelan hyperparameter, lalu menuliskan pengaruhnya terhadap hasil model di README. | Terpenuhi | Penyetelan `C`, ambang keyakinan, `k` dan ambang RAG (bagian 6a, 6b) |
| Menguji model menggunakan data uji yang disisihkan dengan metrik yang sesuai dengan jenis tugasnya, seperti F1-score untuk klasifikasi atau precision@k untuk rekomendasi, lalu menuliskan hasilnya di README. | Terpenuhi | Macro-F1 (6a); terjawab dan precision@k set test RAG (`docs/model/chatbot.md`) |
| Melatih model tambahan yang melengkapi solusi, misalnya model klasifikasi sentimen ulasan pelanggan dengan minimal 2 kelas, yaitu positif dan negatif. Hasilnya dapat ditampilkan di aplikasi web tim atau di dasbor tim Data Science. | Sebagian: model sentimen tidak dikerjakan (bagian 7). Model tambahan yang dilatih adalah prediksi harga, yang tampil di panel pengelola | Bagian 6c |
| Membangun sistem RAG yang terdiri dari model generation (API proprietary atau SLM/LLM open-source yang di-host lokal), model embedding, dan vector database (ChromaDB, FAISS, Pinecone, Weaviate). | Terpenuhi: Gemini, `gemini-embedding-001`, FAISS | Bagian 6b |
| Menjadikan model AI yang dilatih di Main Quest sebagai model klasifikasi intent dengan minimal 4 intent, seperti tanya produk, pemesanan, keluhan, dan lainnya. Hasil klasifikasi dipakai untuk mengarahkan pertanyaan ke alur yang sesuai, misalnya pertanyaan produk dijawab oleh sistem RAG dan keluhan diteruskan ke pemilik usaha. | Terpenuhi: 7 intent. `ambiguous_or_general` diarahkan ke klarifikasi, `out_of_scope` ke penolakan, sisanya ke retrieval | `ml/app/services/chat.py`, bagian 6a |
| Menyusun prompt terstruktur (template, few-shot) agar hasil konsisten dengan gaya bahasa usaha. | Terpenuhi | `ml/app/services/chat_prompts.py` |
| Membatasi chatbot agar menolak pertanyaan di luar konteks usaha dengan sopan, lalu mengujinya menggunakan minimal 10 pertanyaan di luar konteks dan menuliskan hasilnya di README. | Terpenuhi: 14 pertanyaan | Bagian 6b |
| Note: Menggunakan SLM/LLM open-source yang di-host secara lokal sebagai komponen generation mendapat nilai tambah, selama model dapat diakses oleh tim Web (Fullstack). | Tidak dikerjakan | Bagian 7 |
| Menyepakati kontrak API bersama tim Full-stack, meliputi endpoint, format request/response, dan kode error, sebelum pengembangan dimulai. | Sebagian: hasil teknis ada, tetapi dikerjakan di repo pribadi, bukan bersama tim | `docs/api-contract.md` (endpoint, format, dan kode error ditulis sebelum kode) |
| Menangani input yang tidak valid dan kegagalan layanan AI, termasuk saat API model generatif lambat atau mencapai batas kuota gratis, dengan pesan yang jelas bagi pengguna. | Terpenuhi | Batas waktu, kuota, dan jawaban cadangan (`docs/api-contract.md`, `docs/model/chatbot.md`) |
| Mengintegrasikan solusi ke kanal yang dipakai UMKM, seperti Telegram atau WhatsApp. Untuk WhatsApp, tim dapat menggunakan nomor uji gratis dari WhatsApp Cloud API. | Tidak dikerjakan: hanya tombol WhatsApp dengan pesan templat, tanpa bot di WhatsApp | Bagian 7 |
| Menyediakan dokumentasi API yang dapat dicoba langsung, seperti Swagger atau OpenAPI. | Sebagian. Swagger `/docs` bisa dicoba saat `kost-ml` dijalankan lokal (`/classify`, `/predict-price`, `/audit-answer`, dan `/parse-room-query` tanpa Vertex AI). Di produksi `/docs` tertutup karena `kost-ml` privat | [`docs/menjalankan-lokal.md`](docs/menjalankan-lokal.md) bagian 5, `docs/openapi.json` |

**Data Science, Main Quest**

| Butir | Status | Bukti |
| --- | --- | --- |
| 1. Mengidentifikasi dan menganalisis bersama tim masalah UMKM yang akan diselesaikan dan menjelaskan peran data dalam solusi tersebut. | Terpenuhi: wawancara pengelola dilakukan tim | [`docs/wawancara/`](docs/wawancara/2026-11-24-pengelola.md), `docs/use-case.md`, laporan analisis |
| 2. Merumuskan pertanyaan bisnis yang dapat dijawab melalui analisis data. | Terpenuhi | BQ1–BQ5 (bagian 5) |
| 3. Melakukan seluruh tahapan pengolahan data (data wrangling). | Terpenuhi | `ml/pipelines/market_analysis`; laporan, "Data Wrangling" |
| 4. Mengolah dan menganalisis data untuk menjawab pertanyaan bisnis, disertai penjelasan proses dan hasilnya. | Sebagian: BQ1–BQ4 terjawab, BQ5 belum ada datanya | Bagian 5 |
| 5. Menyajikan temuan dan rekomendasi yang mudah dipahami serta relevan dengan solusi tim. | Terpenuhi. Laporan dua lapis (ringkasan awam untuk pemilik dan pengelola, lampiran teknis untuk penilai) disetujui pemilik repo 8 Des 2026. Rekomendasinya terkait katalog, harga, dan promosi. BQ5 tetap belum terjawab (butir 4) | [`docs/analysis/laporan-analisis-data.md`](docs/analysis/laporan-analisis-data.md) |
| 6. Menyediakan data atau hasil analisis dalam bentuk yang dapat digunakan oleh anggota tim lain, disertai penjelasan cara penggunaannya. | Terpenuhi | `data/clean/market-analysis/`, `data/data-dictionary.md` |
| 7. Memeriksa ketepatan data dan hasil analisis sebelum digunakan dalam solusi akhir. | Terpenuhi | 11 uji kewajaran (bagian 5) |

**Data Science, Side Quest**

| Butir | Status | Bukti |
| --- | --- | --- |
| Mengembangkan dasbor interaktif menggunakan Streamlit atau teknologi visualisasi lain yang sesuai. | Terpenuhi: dashboard dan indikator di panel Next.js | `docs/testing/room-dashboard.md`, `docs/testing/business-indicators.md` |
| Menampilkan indikator bisnis dan menyediakan filter yang relevan untuk membantu pengguna memahami kondisi bisnis. | Terpenuhi. Perbandingan saluran dua periode 28 hari baru terisi setelah `officialDataFrom` diisi (bagian 2) | `/pengelola/indikator` (bagian 5) |
| Menyediakan pembaruan data melalui unggahan file atau koneksi ke sumber data. | Terpenuhi: dibaca langsung dari Firestore | `docs/testing/business-indicators.md` |
| Memprioritaskan penggunaan data primer yang diperoleh langsung dari UMKM. Jika data primer tidak tersedia atau belum mencukupi, boleh menggunakan data dummy atau data publik yang sesuai dengan karakteristik data asli. | Terpenuhi: dashboard memakai data kamar dari panel, dan data simulasi diberi label | Bagian 4 |
| Mengintegrasikan dasbor ke aplikasi web bersama tim Full-stack. | Sebagian: hasil teknis ada, tetapi dikerjakan di repo pribadi, bukan bersama tim | Dashboard dan indikator di panel pengelola |
| Menyepakati kebutuhan dan format data bersama tim Gen AI. Jika data primer tidak mencukupi, boleh menggunakan data dummy atau data publik. Penggunaan data dummy atau data publik harus diberi label yang jelas, disertai penjelasan sumber atau cara pembuatannya serta keterbatasan penggunaannya. | Sebagian: hasil teknis ada, tetapi dikerjakan di repo pribadi, bukan bersama tim | Dataset spec 8 berlabel `simulated_only`; `data/data-dictionary.md` |
| Melakukan pelabelan, transformasi, atau feature engineering sesuai kebutuhan model. | Terpenuhi | Label intent; fitur lokasi dan kampus (bagian 6c) |
| Menyusun kamus data (data dictionary) atau penjelasan isi dataset agar mudah digunakan. | Terpenuhi | `data/data-dictionary.md` |
| Menyiapkan pembagian data yang sesuai untuk training dan testing model serta mencegah kebocoran data. | Terpenuhi | Pembagian per grup (bagian 6a, 6c) |
| Mengembangkan model classification, regression, forecasting, dan model lain yang sesuai kebutuhan fitur. | Terpenuhi untuk klasifikasi (6a) dan regresi harga (6c). Proyeksi biaya perawatan dan clustering hanya memakai data simulasi sebagai demonstrasi metode | Bagian 5, 6a, 6c |
| Melakukan feature engineering dan mengevaluasi pengaruhnya terhadap kinerja model. | Terpenuhi | v1–v4 (bagian 6c) |
| Menguji model pada data yang tidak digunakan untuk training dengan pembagian data dan metrik evaluasi yang sesuai. | Terpenuhi, dengan catatan data uji harga sudah dibuka pada iterasi 1–3 | Bagian 6c |
| Membandingkan hasil model dan menjelaskan keterbatasannya jika menguji lebih dari satu model. | Terpenuhi | Bagian 6c, `docs/model/prediksi-harga.md` |
| Mengintegrasikan hasil prediksi ke aplikasi web bersama tim Full-stack. | Sebagian: hasil teknis ada, tetapi dikerjakan di repo pribadi, bukan bersama tim | Kartu perkiraan harga di panel pengelola |

## 9. Sumber dan lisensi

Versi diambil dari `web/package-lock.json` dan `ml/requirements*.txt`, lisensi dari metadata
paket yang terpasang.

| Library | Versi | Lisensi |
| --- | --- | --- |
| Next.js; React dan React DOM | 16.4.6; 19.3.1 | MIT |
| TypeScript; Firebase JS SDK; Firebase Admin SDK | 6.0.3; 13.4.0; 14.5.1 | Apache-2.0 |
| Tailwind CSS; Zod; qrcode-generator | 4.3.5; 4.6.7; 2.0.4 | MIT |
| sharp (biner platform `@img/sharp-*` memuat libvips) | 0.35.5 | Apache-2.0; biner: Apache-2.0 AND LGPL-3.0-or-later |
| Vitest; Playwright | 5.1.0; 1.65.1 | MIT; Apache-2.0 |
| FastAPI; Pydantic; faiss-cpu; pytest | 0.165.0; 2.14.4; 1.16.0; 9.2.0 | MIT |
| Uvicorn; scikit-learn; pandas | 0.54.0; 1.9.1; 3.1.2 | BSD-3-Clause |
| NumPy | 2.5.5 | BSD-3-Clause AND 0BSD AND MIT AND Zlib AND CC0-1.0 |
| google-genai | 3.6.1 | Apache-2.0 |
| matplotlib (grafik laporan, luring) | 3.11.2 | Lisensi matplotlib (berbasis PSF) |

- **API dan layanan:** Gemini (`gemini-3.5-flash-lite`) dan embedding `gemini-embedding-001`
  di Vertex AI; Firebase Authentication; Firestore; Cloud Storage; Cloud Run dan Cloud Build.
  Peta memakai sematan resmi Google Maps atau OpenStreetMap (© kontributor OpenStreetMap).
  Dokumentasi resmi yang dirujuk ada di [`docs/model/chatbot.md`](docs/model/chatbot.md).
- **Huruf:** Poppins 400–700 lewat `next/font`, dipakai semua halaman sejak spec
  `panel-figma-v4` (sebelumnya panel memakai Plus Jakarta Sans). Lisensinya SIL Open Font
  License 1.1 (`docs/tampilan.md`).
- **Dataset:** bagian 4. Dataset Mamikos tidak berlisensi terbuka dan syarat penggunaannya
  belum diperiksa. Dataset lain buatan tim atau data primer.

## 10. Menjalankan, struktur repo, dan dokumen lain

Versi ringkas (PowerShell, Node.js 24, Java 21, Python 3.12, firebase CLI). Langkah lengkap
ada di [`docs/menjalankan-lokal.md`](docs/menjalankan-lokal.md):

```powershell
cd web; npm ci; Copy-Item .env.example .env.local; cd ..
cd ml; py -3.12 -m venv .venv; .venv\Scripts\python -m pip install -r requirements-dev.txt; Copy-Item .env.example .env; cd ..
firebase emulators:start                                       # terminal 1
cd web; npm run dev                                            # terminal 2, http://localhost:3000
cd ml; .venv\Scripts\python -m uvicorn app.main:app --reload   # terminal 3, setelah memuat ml\.env
cd web; npm run create-admin                                   # akun pengelola di emulator
cd web; npm run test:all; npm run test:e2e                     # test ml: .venv\Scripts\python -m pytest
```

**Mencoba demo di laptop.** Demo "Data simulasi" butuh checkout repo lengkap. Saat build,
`web/next.config.ts` membaca `data/simulated/owner-action-demo.json` dan
`data/simulated/channel-demo.json`; build dari folder `web/` saja tidak memuatnya, jadi
demo **tidak tersedia di produksi**. Setelah emulator, `npm run dev`, dan
`npm run create-admin` berjalan, masuk ke panel lalu buka `/pengelola/ringkasan?demo=1`
dan `/pengelola/indikator?demo=1`. Contoh di layar dan cetakan A4 berlabel "Data simulasi",
terpisah dari data usaha, dan tidak mengubah `officialDataFrom`.

```
web/            kost-web: route (app/), komponen, lib/server, skema Zod, test
ml/             kost-ml: FastAPI (app/), pipeline, artefak model, test
data/           data bersih, data simulasi berlabel, set uji, kamus data
docs/           use case, keputusan, kontrak API, model, analisis, catatan uji
.kiro/specs/    satu folder spec per fitur (requirements, design, tasks)
```

Dokumen lain: [panduan pengelola](docs/panduan-pengelola.md), [kontrak API](docs/api-contract.md),
[`openapi.json`](docs/openapi.json), [keputusan](docs/keputusan.md), rincian model
([klasifikasi](docs/model/klasifikasi-pertanyaan.md), [chatbot](docs/model/chatbot.md),
[prediksi harga](docs/model/prediksi-harga.md)), laporan analisis di `docs/analysis/`
([A/B](docs/analysis/promotion-experiment-lab.md), [clustering](docs/analysis/clustering-comparison.md),
[biaya perawatan](docs/analysis/maintenance-budget-forecast.md), [siklus hunian](docs/analysis/room-occupancy-cycles.md),
[pencarian](docs/analysis/natural-language-room-search.md), [pemeriksaan fakta](docs/analysis/chat-answer-grounding-audit.md),
[galat v4](docs/analysis/price-model-refinement.md)),
[catatan uji](docs/testing/project-foundation.md) per spec di `docs/testing/`,
[status proyek](docs/STATUS.md), [checklist Asah](docs/checklist-asah.md), dan
[`CLAUDE.md`](CLAUDE.md) (aturan kerja).
