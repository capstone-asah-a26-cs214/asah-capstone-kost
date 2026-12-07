# Model klasifikasi pertanyaan

Rincian ini dipindah dari `README.md` bagian 8 (keputusan pemilik repo,
7 Desember 2026). Ringkasannya ada di [README](../../README.md). Catatan uji
lengkap dan *confusion matrix* ada di
[`docs/testing/question-classification.md`](../testing/question-classification.md).

- **Masalah yang diselesaikan:** layanan `kost-ml` menyediakan endpoint terpisah
  `POST /classify` (kontrak di `docs/api-contract.md` bagian 4.3, skema di
  `docs/openapi.json`) untuk mengenali kategori intent pertanyaan calon penghuni
  ke salah satu dari tujuh kategori resmi (`price`, `facilities`, `availability`,
  `location_and_contact`, `ambiguous_or_general`, `house_rules`, `out_of_scope`),
  atau mengembalikan `intent = "unknown"` dengan `is_confident = false` bila
  keyakinan model di bawah ambang atau teks tidak memuat fitur yang dikenal agar
  chatbot (spec 11) dapat beralih ke jawaban cadangan.
- **Sumber data dan cara pembuatannya:** dataset dari spec 8 di
  `data/simulated/chatbot-questions/` berstatus **`simulated_only`** dan
  `final_reviewed` (`ready_for_spec_10: true`): **248 baris / 76 grup parafrasa**
  (`222` `team_authored` buatan tim berbantuan AI + `26` `interview_informed`
  dari topik wawancara pengelola tanpa kutipan langsung maupun angka wawancara,
  `real_anonymized = 0`; 100% ditinjau pemilik repo). Data dibagi per grup
  parafrasa (`seed = 42`) menjadi `train.csv` (**200 baris / 61 grup**) dan
  `test.csv` (**48 baris / 15 grup**) dengan **0 kebocoran grup maupun teks**.
- **Preprocessing:** normalisasi teks *stateless* yang sama diterapkan saat
  pelatihan, evaluasi, dan `POST /classify`
  (`ml/app/services/text_normalization.py`: Unicode NFC, `casefold()`,
  penggantian tanda baca/simbol non-alfanumerik menjadi spasi, peruntuhan spasi
  beruntun, dan pembuangan spasi tepi). Kosakata dan bobot TF-IDF hanya di-fit
  dari `train.csv` (dan fold latih saat CV).
- **Perbandingan konfigurasi** (seluruh angka diambil langsung dari
  `ml/artifacts/classification-eval.json`, `seed = 42`, 5-fold
  `StratifiedGroupKFold` per `paraphrase_group` di `train.csv`):

| Konfigurasi | Parameter terbaik (CV `train.csv`) | CV `macro-F1` (`train.csv`) | Test `accuracy` | Test `macro-precision` | Test `macro-recall` | Test `macro-F1` |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Baseline (`DummyClassifier`) | `strategy="most_frequent"` | `0.0435 ± 0.0038` | `0.1667` | `0.0238` | `0.1429` | `0.0408` |
| Konfigurasi A (TF-IDF kata 1–2 + `LogisticRegression`) | `C=0.5`, `class_weight="balanced"` | `0.5611 ± 0.1079` | `0.7083` | `0.7235` | `0.7151` | `0.7119` |
| **Konfigurasi B (TF-IDF `char_wb` 2–5 + `LogisticRegression`, terpilih)** | `C=2.0`, `class_weight="balanced"` | **`0.6557 ± 0.0862`** | **`0.8125`** | **`0.8320`** | **`0.8197`** | **`0.8139`** |

- **Alasan pemilihan dan ambang keyakinan:** Konfigurasi B
  (`char_wb_tfidf_logreg`, `C=2.0`, `class_weight="balanced"`) dipilih murni
  dari skor CV tertinggi di `train.csv` (`0.6557 ± 0.0862`, unggul `+0.0945`
  atas Konfigurasi A terbaik) sebelum `test.csv` dibuka; n-gram karakter
  `char_wb` 2–5 lebih tangguh terhadap singkatan chat, imbuhan, dan salah ketik.
  Hanya artefak model terpilih (`ml/artifacts/question-classifier.joblib`) yang
  disimpan dan dipakai `POST /classify`. Ambang keyakinan awal `0.45` diperiksa
  pada prediksi *out-of-fold* CV `train.csv` tanpa margin tambahan (pada `0.45`
  cakupan OOF hanya `24,0%`), sehingga disetel dari OOF `train.csv` menjadi
  **`0.30`** (pada `test.csv` menghasilkan cakupan `70,83%` atau `34/48` dengan
  akurasi subset yakin `85,29%`).
- **Keseimbangan kelas dan `class_weight`:** rasio kategori terbanyak
  (`house_rules`: 44) terhadap tersedikit (`out_of_scope`: 30) adalah
  **`1,47 : 1`** (`1,57 : 1` di `train.csv`). Menurut CV di `train.csv`,
  `class_weight="balanced"` membantu pada kedua konfigurasi: Konfigurasi A naik
  `+0.0221` (`0.5391` -> `0.5611`) dan Konfigurasi B naik `+0.0095`
  (`0.6462` -> `0.6557`) dengan simpangan baku lebih kecil.
- **Kurva belajar (*learning curve*, `StratifiedGroupKFold` di `train.csv`, `seed = 42`):**
  rata-rata `macro-F1` CV saat dilatih pada `25%`, `50%`, `75%`, dan `100%`
  grup latih adalah **`0.4824 ± 0.1136`**, **`0.5718 ± 0.0879`**,
  **`0.5879 ± 0.0836`**, dan **`0.6557 ± 0.0862`**. Kurva **masih naik**
  (`+0.1733` dari 25% ke 100%, dan masih naik `+0.0677` dari 75% ke 100%),
  sehingga penambahan data latih beragam berpotensi masih membantu.
- **Membaca hasil:** skor model terpilih pada `test.csv` (`macro-F1 = 0.8139`,
  `accuracy = 0.8125`) lebih tinggi daripada skor CV di `train.csv`
  (`0.6557 ± 0.0862`) karena data uji sangat kecil (hanya `48` baris / `15` grup
  parafrasa sehingga varians antar-pembagian tinggi, sementara model final
  dilatih dengan seluruh `61` grup `train.csv` dibanding rata-rata `48,8` grup
  per fold CV), sehingga **skor CV dipakai sebagai perkiraan kinerja utama**,
  bukan skor `test.csv`. Kesalahan terbesar pada `test.csv` terjadi pada
  kategori `facilities` (`recall = 0.5000`, `F1 = 0.6154`): `3` dari `8` baris
  uji (pada grup `PG_FACILITIES_04`, pertanyaan apakah kasur/tempat tidur dan
  lemari sudah termasuk) tertebak `house_rules` (dan `1` baris tertebak
  `ambiguous_or_general`) karena frasa seperti *"sudah termasuk"* dan
  *"kasur/tempat tidur"* di data latih bertumpang tindih dengan pola
  `house_rules`. Mengingat *learning curve* masih naik (`+0.0677` dari `75%` ke
  `100%`) dan data masih seluruhnya `simulated_only`, rekomendasi utama adalah
  meminta contoh pertanyaan asli calon penghuni dari pengelola (teranonimkan
  bila kelak diizinkan UMKM) sebelum mengubah arsitektur model.
- **Keterbatasan:** data uji hanya **48 baris / 15 grup** (6–8 contoh dan 2–3
  grup per kategori), seluruh data berstatus **`simulated_only`** buatan tim
  (bukan rekaman chat calon penghuni asli), dan kelemahan utama pada `test.csv`
  terlihat pada kategori `facilities` (`F1 = 0.6154`, 3 dari 8 contoh keliru ke
  `house_rules`). Rincian lengkap dan *confusion matrix* ada di
  `docs/testing/question-classification.md`.
- **Menjalankan ulang pipeline secara luring:**

```powershell
cd ml
.venv\Scripts\python -m pipelines.question_classification
```
