# Catatan uji dan laporan evaluasi — `question-classification`

Tanggal: 1 Desember 2026. Berkas ini memuat hasil evaluasi nyata dari
`ml/artifacts/classification-eval.json` serta catatan uji setiap task pada spec
`.kiro/specs/question-classification/`. Seluruh angka di bawah berasal langsung
dari eksekusi nyata pipeline `python -m pipelines.question_classification`
(`seed = 42`), tanpa angka perkiraan atau placeholder (`CLAUDE.md` bagian 9 dan
12).

- **Lingkungan:** PC pengembang, Windows 11, Python `3.12.10` di `ml/.venv`,
  `scikit-learn 1.9.1`, `numpy 2.5.5`, `scipy 1.18.1`, `joblib 1.6.0`,
  `cloudpickle 3.1.3`, `narwhals 2.30.0`, `threadpoolctl 3.8.0` (seluruh versi
  diperiksa langsung di indeks PyPI pada **1 Desember 2026** untuk Python 3.12,
  dipin persis `==` di `ml/requirements.txt`, dan lulus `pip check`).
- **Mode luring:** seluruh pipeline, endpoint `POST /classify`, dan seluruh
  `pytest` berjalan 100% luring tanpa Gemini, tanpa Firestore/Storage, tanpa
  kredensial Google, dan tanpa perintah ke proyek Google Cloud. Tahap B
  `gcp-deployment` tetap terkunci sampai spec 11 selesai.
- **Sumber dataset:** pembagian final terverifikasi spec 8
  (`data/simulated/chatbot-questions/`: `split_status = "final_reviewed"`,
  `ready_for_spec_10 = true`, `dataset_kind = "simulated_only"`, 100% `reviewed`
  oleh `Abhista`, `overlapping_groups = 0`, `overlapping_normalized_texts = 0`).
  Terdiri atas **248 baris / 76 grup parafrasa** (`222` `team_authored` + `26`
  `interview_informed`, `real_anonymized = 0`; **bukan** chat calon penghuni
  asli): `train.csv` **200 baris / 61 grup** dan `test.csv` **48 baris / 15 grup**.

---

## 1. Preprocessing dan pencegahan kebocoran data

- **Normalisasi bersama (`app.services.text_normalization.normalize_question_text`):**
  Unicode NFC -> `casefold()` -> penggantian tanda baca dan simbol
  non-alfanumerik menjadi spasi -> peruntuhan spasi beruntun menjadi satu spasi
  dan pembuangan spasi tepi. Fungsi ini *stateless* dan dipakai identik pada
  pelatihan, validasi silang, evaluasi `test.csv`, dan inferensi `POST /classify`.
- **Penyimpangan terkelola dari R2.3:** secara literal R2.3 menyebut fungsi
  preprocessing dibungkus di dalam berkas artefak tersimpan, sedangkan di repo
  ini `normalize_question_text` dijalankan sebagai fungsi bersama *stateless*
  di `ml/app/services/text_normalization.py` **di luar** `Pipeline` `joblib`
  (`question-classifier.joblib` hanya berisi `TfidfVectorizer(lowercase=False)`
  dan `LogisticRegression` standar `scikit-learn`). Alasannya: menjaga berkas
  `joblib` bebas dari *unpickle* fungsi kustom lintas lingkungan (serta
  kompatibel dengan `ml/Dockerfile` yang menyalin `app/` dan `artifacts/` tanpa
  `pipelines/`), sekaligus memungkinkan pemeriksaan teks kosong / 0 fitur
  dikenal (`nnz == 0`) secara eksplisit sebelum `predict_proba` (R4.3, `QC2`).
  Kesamaan antara pelatihan dan inferensi dijamin otomatis oleh test
  `ml/tests/test_question_classification.py` ›
  `test_training_and_inference_share_identical_text_normalization_function`
  (memeriksa identitas objek fungsi pada modul latih dan inferensi,
  `TfidfVectorizer.lowercase is False`, serta kesamaan label teratas dan
  probabilitas antara jalur latih dan `ArtifactQuestionClassifier.classify`).
- **Validasi versi paket saat memuat artefak:** sebelum memanggil `joblib.load`,
  `ArtifactQuestionClassifier.from_dir` membandingkan `package_versions` di
  `question-classifier-meta.json` dengan versi `scikit-learn`, `numpy`,
  `scipy`, dan `joblib` yang terpasang. Bila berbeda, model tidak dimuat
  (alasan internal `"version_mismatch"`), `GET /health` tetap `200`, dan
  `POST /classify` menjawab `503 SERVICE_UNAVAILABLE` dengan pesan umum bahasa
  Indonesia (diverifikasi oleh `test_classify_loads_when_metadata_package_versions_match`
  dan `test_classify_returns_503_on_package_version_mismatch_without_loading_joblib`).
- **Anti-kebocoran:** `TfidfVectorizer` (kosakata & bobot IDF), pemilihan
  konfigurasi, penyetelan hyperparameter (`C`, `class_weight`), verifikasi
  ambang keyakinan, dan *learning curve* seluruhnya dihitung **hanya dari
  `train.csv`** lewat `StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=42)`
  per `paraphrase_group`. `test.csv` baru dibuka sekali setelah model terpilih
  dan ambang keyakinan terkunci.

---

## 2. Pemeriksaan keseimbangan kelas dan pengaruh `class_weight`

| Kategori (`intent`) | Total baris | Total grup | Latih baris | Latih grup | Uji baris | Uji grup |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `price` | 33 | 11 | 27 | 9 | 6 | 2 |
| `facilities` | 37 | 11 | 29 | 9 | 8 | 2 |
| `availability` | 36 | 11 | 29 | 9 | 7 | 2 |
| `location_and_contact` | 35 | 10 | 29 | 8 | 6 | 2 |
| `ambiguous_or_general` | 33 | 10 | 27 | 8 | 6 | 2 |
| `house_rules` | 44 | 13 | 36 | 10 | 8 | 3 |
| `out_of_scope` | 30 | 10 | 23 | 8 | 7 | 2 |
| **Total** | **248** | **76** | **200** | **61** | **48** | **15** |

- **Rasio kelas:** kategori terbanyak (`house_rules`: 44 baris) terhadap
  tersedikit (`out_of_scope`: 30 baris) memiliki rasio **`1,47 : 1`** (`1.4667`)
  pada dataset keseluruhan (pada `train.csv`: 36 vs 23 baris = `1,57 : 1`).
- **Pengaruh `class_weight` menurut CV 5-fold `StratifiedGroupKFold` di `train.csv`:**
  - **Konfigurasi A (`word_tfidf_logreg`):** `class_weight=None` terbaik mencapai
    `0,5391 ± 0,0839` (`C = 2.0`), sedangkan `class_weight="balanced"` terbaik
    mencapai **`0,5611 ± 0,1079`** (`C = 0.5`, naik **`+0,0221`**).
  - **Konfigurasi B (`char_wb_tfidf_logreg`, terpilih):** `class_weight=None`
    terbaik mencapai `0,6462 ± 0,0917` (`C = 2.0`), sedangkan
    `class_weight="balanced"` terbaik mencapai **`0,6557 ± 0,0862`** (`C = 2.0`,
    naik **`+0,0095`** sekaligus menurunkan simpangan baku fold).
- **Kesimpulan:** meski ketimpangan kelas tergolong ringan (`1,47 : 1`),
  `class_weight="balanced"` **membantu** meningkatkan rata-rata `macro-F1` CV
  pada kedua konfigurasi, sehingga `class_weight="balanced"` terpilih oleh CV.

---

## 3. Penyetelan hyperparameter pada `train.csv` (`StratifiedGroupKFold`, 5 fold)

| Konfigurasi | `C` | `class_weight` | CV `macro-F1` rata-rata | CV `macro-F1` std | Catatan |
| --- | --- | --- | ---: | ---: | --- |
| `dummy_most_frequent` | — | — | `0.0435` | `0.0038` | Baseline kelas terbanyak |
| `word_tfidf_logreg` (A) | `0.5` | `None` | `0.4274` | `0.0325` | |
| `word_tfidf_logreg` (A) | `0.5` | `balanced` | **`0.5611`** | `0.1079` | Terbaik Konfigurasi A |
| `word_tfidf_logreg` (A) | `1.0` | `None` | `0.5357` | `0.0834` | |
| `word_tfidf_logreg` (A) | `1.0` | `balanced` | `0.5593` | `0.1113` | |
| `word_tfidf_logreg` (A) | `2.0` | `None` | `0.5391` | `0.0839` | |
| `word_tfidf_logreg` (A) | `2.0` | `balanced` | `0.5531` | `0.1035` | |
| `word_tfidf_logreg` (A) | `5.0` | `None` | `0.5356` | `0.0869` | |
| `word_tfidf_logreg` (A) | `5.0` | `balanced` | `0.5568` | `0.0982` | |
| `word_tfidf_logreg` (A) | `10.0` | `None` | `0.5317` | `0.0880` | |
| `word_tfidf_logreg` (A) | `10.0` | `balanced` | `0.5430` | `0.0960` | |
| `char_wb_tfidf_logreg` (B) | `0.5` | `None` | `0.5466` | `0.0603` | |
| `char_wb_tfidf_logreg` (B) | `0.5` | `balanced` | `0.6447` | `0.1153` | |
| `char_wb_tfidf_logreg` (B) | `1.0` | `None` | `0.6198` | `0.0694` | |
| `char_wb_tfidf_logreg` (B) | `1.0` | `balanced` | `0.6353` | `0.1113` | |
| `char_wb_tfidf_logreg` (B) | `2.0` | `None` | `0.6462` | `0.0917` | |
| `char_wb_tfidf_logreg` (B) | `2.0` | `balanced` | **`0.6557`** | `0.0862` | **Model terpilih (tertinggi CV)** |
| `char_wb_tfidf_logreg` (B) | `5.0` | `None` | `0.6275` | `0.0987` | |
| `char_wb_tfidf_logreg` (B) | `5.0` | `balanced` | `0.6399` | `0.0818` | |
| `char_wb_tfidf_logreg` (B) | `10.0` | `None` | `0.6321` | `0.1038` | |
| `char_wb_tfidf_logreg` (B) | `10.0` | `balanced` | `0.6381` | `0.0815` | |

- **Alasan pemilihan:** **Konfigurasi B (`char_wb_tfidf_logreg`, `ngram_range=(2, 5)`, `C=2.0`, `class_weight="balanced"`)** dipilih murni berdasarkan skor CV `train.csv` tertinggi (`0,6557 ± 0,0862`, unggul `+0,0945` atas Konfigurasi A terbaik `0,5611 ± 0,1079` dan jauh di atas baseline `0,0435 ± 0,0038`). N-gram karakter `char_wb` lebih tahan terhadap singkatan chat Indonesia (`hrg`, `kmr`, `brp`, `bln`), imbuhan, dan salah ketik dibanding n-gram kata. Keputusan dikunci sebelum `test.csv` dievaluasi.

---

## 4. Verifikasi dan penyetelan ambang keyakinan (OOF CV di `train.csv`, tanpa margin)

Prediksi *out-of-fold* (OOF) model terpilih pada 200 baris `train.csv` memberi akurasi mentah `0.6750` (`oof_raw_macro_f1 = 0.6685`):

| Ambang | Yakin (`n/200`) | Rendah (`unknown`) | Cakupan | Akurasi subset yakin | Akurasi efektif |
| ---: | ---: | ---: | ---: | ---: | ---: |
| **`0.30`** | **`111`** | `89` | **`0.5550`** | **`0.8108`** | **`0.4500`** |
| `0.35` | `84` | `116` | `0.4200` | `0.8690` | `0.3650` |
| `0.40` | `61` | `139` | `0.3050` | `0.9508` | `0.2900` |
| `0.45` *(awal)* | `48` | `152` | `0.2400` | `0.9583` | `0.2300` |
| `0.50` | `37` | `163` | `0.1850` | `0.9730` | `0.1800` |
| `0.55` | `23` | `177` | `0.1150` | `1.0000` | `0.1150` |
| `0.60` | `21` | `179` | `0.1050` | `1.0000` | `0.1050` |

- Karena probabilitas `LogisticRegression` multinomial 7 kelas dengan `C=2.0` tersebar di tujuh kategori, ambang awal `0.45` hanya mencakup `24,0%` data OOF `train.csv` (terlalu banyak pertanyaan sah jatuh ke `unknown`). Sesuai aturan `QC1` tanpa margin tambahan, ambang disetel dari OOF `train.csv` ke **`0.30`**, yang memberi cakupan tertinggi pada grid (`55,5%` di OOF `train.csv`, akurasi subset yakin `81,08%`).

---

## 5. Kurva belajar (*learning curve*) di `train.csv` (`seed = 42`)

Dihitung dengan 5 fold `StratifiedGroupKFold` yang sama pada `train.csv` (`QC3`), mengambil sub-sampel terstratifikasi per kategori sebesar 25%, 50%, 75%, dan 100% grup latih di tiap fold:

| Fraksi grup latih | Rata-rata grup latih / fold | Rata-rata baris latih / fold | CV `macro-F1` rata-rata | CV `macro-F1` std |
| ---: | ---: | ---: | ---: | ---: |
| `25%` | `14.0` | `46.2` | `0.4824` | `0.1136` |
| `50%` | `26.2` | `83.6` | `0.5718` | `0.0879` |
| `75%` | `34.8` | `115.2` | `0.5879` | `0.0836` |
| `100%` | `48.8` | `160.0` | **`0.6557`** | `0.0862` |

- **Kesimpulan kurva belajar (`trend = still_rising`):** kurva **masih naik** — rata-rata `macro-F1` CV naik **`+0.1733`** dari 25% ke 100% grup latih, dan masih naik tajam **`+0.0677`** dari 75% ke 100% grup latih. Ini menunjukkan penambahan data latih beragam (terutama pertanyaan nyata dari calon penghuni bila kelak diizinkan) berpotensi masih meningkatkan kinerja model.

---

## 6. Evaluasi pasca-kunci pada `test.csv` (`48` baris / `15` grup)

### Perbandingan seluruh konfigurasi

| Konfigurasi | Parameter terbaik (dari CV `train.csv`) | CV `macro-F1` (`train.csv`) | Test `accuracy` | Test `macro-precision` | Test `macro-recall` | Test `macro-F1` |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Baseline `dummy_most_frequent` | `strategy="most_frequent"` | `0.0435 ± 0.0038` | `0.1667` | `0.0238` | `0.1429` | `0.0408` |
| Konfigurasi A (`word_tfidf_logreg`) | `ngram=(1,2)`, `C=0.5`, `balanced` | `0.5611 ± 0.1079` | `0.7083` | `0.7235` | `0.7151` | `0.7119` |
| **Konfigurasi B (`char_wb_tfidf_logreg`, terpilih)** | `ngram=(2,5)`, `C=2.0`, `balanced` | **`0.6557 ± 0.0862`** | **`0.8125`** | **`0.8320`** | **`0.8197`** | **`0.8139`** |

Catatan baseline `dummy_most_frequent`: hanya memprediksi `house_rules` (48/48 baris, `precision = 0.1667`, `recall = 1.0000`, `F1 = 0.2857`), sedangkan 6 kelas lainnya memiliki 0 prediksi sehingga `precision` dan `F1` masing-masing tidak terdefinisi (pembagi 0, dicatat eksplisit pada `undefined_reason` di `ml/artifacts/classification-eval.json`).

### Metrik per kategori pada `test.csv` — Model terpilih (`char_wb_tfidf_logreg`)

| Kategori (`intent`) | Support uji | Prediksi | Benar (TP) | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `price` | 6 | 6 | 5 | `0.8333` | `0.8333` | `0.8333` |
| `facilities` | 8 | 5 | 4 | `0.8000` | `0.5000` | `0.6154` |
| `availability` | 7 | 6 | 6 | `1.0000` | `0.8571` | `0.9231` |
| `location_and_contact` | 6 | 7 | 6 | `0.8571` | `1.0000` | `0.9231` |
| `ambiguous_or_general` | 6 | 6 | 5 | `0.8333` | `0.8333` | `0.8333` |
| `house_rules` | 8 | 12 | 8 | `0.6667` | `1.0000` | `0.8000` |
| `out_of_scope` | 7 | 6 | 5 | `0.8333` | `0.7143` | `0.7692` |

### Confusion matrix 7 × 7 pada `test.csv` — Model terpilih (`char_wb_tfidf_logreg`)

Baris = label asli, kolom = label prediksi:

| Asli \ Prediksi | `price` | `facilities` | `availability` | `location_and_contact` | `ambiguous_or_general` | `house_rules` | `out_of_scope` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `price` | **5** | 1 | 0 | 0 | 0 | 0 | 0 |
| `facilities` | 0 | **4** | 0 | 0 | 1 | 3 | 0 |
| `availability` | 1 | 0 | **6** | 0 | 0 | 0 | 0 |
| `location_and_contact` | 0 | 0 | 0 | **6** | 0 | 0 | 0 |
| `ambiguous_or_general` | 0 | 0 | 0 | 0 | **5** | 0 | 1 |
| `house_rules` | 0 | 0 | 0 | 0 | 0 | **8** | 0 |
| `out_of_scope` | 0 | 0 | 0 | 1 | 0 | 1 | **5** |

### Perilaku ambang keyakinan (`0.30`) pada `test.csv` — Model terpilih

- Yakin (`is_confident = true`): **34 dari 48** contoh uji (cakupan **`70,83%`**).
- Keyakinan rendah (`is_confident = false`, dikembalikan `unknown`): **14 dari 48** contoh uji (`29,17%`); 0 contoh uji dengan fitur kosong (`zero_feature_count = 0`).
- Akurasi pada subset yakin: **`85,29%`** (`29/34`, meningkat dibanding akurasi mentah `81,25%`); akurasi efektif dengan ambang: `60,42%` (`29/48`).

### Membaca hasil

Skor model terpilih pada `test.csv` (`macro-F1 = 0.8139`, `accuracy = 0.8125`) lebih tinggi daripada skor validasi silang 5-fold di `train.csv` (`0.6557 ± 0.0862`) karena ukuran data uji sangat kecil (hanya `48` baris / `15` grup parafrasa sehingga varians antar-pembagian tinggi, sementara model final dilatih memakai seluruh `61` grup `train.csv` dibanding rata-rata `48,8` grup per fold CV); karena itu, **skor CV (`0.6557 ± 0.0862`) dipakai sebagai perkiraan kinerja utama**, bukan skor `test.csv`. Kesalahan terbesar pada `test.csv` terjadi pada kategori `facilities` (`recall = 0.5000`, `F1 = 0.6154`), di mana `3` dari `8` contoh uji (seluruhnya pada grup parafrasa `PG_FACILITIES_04`, pertanyaan apakah kasur/tempat tidur dan lemari sudah termasuk di dalam kamar) tertebak `house_rules` (dan `1` contoh tertebak `ambiguous_or_general`) karena frasa seperti *"sudah termasuk"* dan penyebutan *"kasur/tempat tidur"* pada data latih bertumpang tindih dengan pola kategori `house_rules`. Karena *learning curve* di `train.csv` masih naik tajam dari `25%` ke `100%` grup latih (`0.4824 -> 0.5718 -> 0.5879 -> 0.6557`, naik `+0.0677` pada langkah terakhir `75% -> 100%`) dan seluruh dataset masih berstatus `simulated_only`, langkah perbaikan yang paling berdampak sebelum menaikkan kompleksitas model adalah **meminta contoh pertanyaan asli calon penghuni** dari pengelola (teranonimkan di `data/clean/chatbot-questions/` bila kelak diizinkan UMKM), khususnya variasi pertanyaan perabot/fasilitas kamar dibanding aturan kost.

### Keterbatasan

1. **Ukuran data uji kecil:** hanya `48` baris / `15` grup parafrasa (6–8 contoh dan 2–3 grup per kategori); satu grup uji yang salah klasifikasi (seperti 3 baris `facilities` yang masuk `house_rules`) langsung menggeser `macro-F1` beberapa poin persentase.
2. **Data simulasi (`simulated_only`):** `222` baris `team_authored` + `26` baris `interview_informed` (`real_anonymized = 0`), bukan rekaman chat calon penghuni asli, sehingga kinerja pada percakapan nyata belum terbukti.
3. **Tanpa metrik clustering:** klasifikasi dievaluasi murni dengan metrik klasifikasi, bukan metrik clustering (`CLAUDE.md` bagian 9).
4. **Artefak tunggal:** `ml/artifacts/` hanya menyimpan artefak model terpilih (`question-classifier.joblib` 309.556 byte, `question-classifier-meta.json`, dan `classification-eval.json`).

---

## 7. Catatan eksekusi uji (log di `F:\kost-scratch\`)

| No | Task | Perintah | Log | Hasil aktual | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | Task 2 | `pip install -r requirements-dev.txt && pip check && pip freeze` di `ml/` | `log-598-qc-t2-pip.txt` | 7 paket terpin terpasang (`scikit-learn==1.9.1`, `numpy==2.5.5`, `scipy==1.18.1`, `joblib==1.6.0`, `cloudpickle==3.1.3`, `narwhals==2.30.0`, `threadpoolctl==3.8.0`); `No broken requirements found.` | Lulus |
| 2 | Task 2 | `pytest -v` di `ml/` | `log-599-qc-t2-pytest.txt` | `154 passed` (termasuk `test_requirements.py` yang diperbarui). | Lulus |
| 3 | Task 3 | `pytest -v tests/test_question_classification.py tests/test_boundaries.py tests/test_dockerfile.py` | `log-600-qc-t3-pytest.txt` | 1 gagal di helper test karena `Path.write_text` Windows menulis CRLF (`crlf_line_ending`); diperbaiki dengan `newline="\n"`. | Diperbaiki |
| 4 | Task 4 | `pytest -v tests/test_question_classification.py tests/test_boundaries.py tests/test_dockerfile.py` | `log-601-qc-t4-pytest.txt` | `35 passed` (gerbang, determinisme 2x run, anti-kebocoran `test.csv`, *learning curve*, artefak tunggal, batas layanan). | Lulus |
| 5 | Task 5 | `python -m app.export_openapi && pytest -v` di `ml/` | `log-602-qc-t5-openapi-pytest.txt` | 2 gagal: `anyio.to_thread.run_sync` butuh `abandon_on_cancel=True` agar `504` timeout langsung batal, dan `test_healthz_is_an_unknown_path` lama masih mengasumsikan `/health` satu-satunya path. Keduanya diperbaiki. | Diperbaiki |
| 6 | Task 5 | `pytest -v` di `ml/` | `log-603-qc-t5-pytest.txt` | `181 passed` (`POST /classify` 200/400/422/503/504/404, 500 emoji Unicode, log uvicorn aman, `test_openapi.py`, `test_boundaries.py`, luring 100%). | Lulus |
| 7 | Task 5 | `npm test` di `web/` | `log-604-qc-t5-web-unit.txt` | `72 passed` (`1223 tests`, termasuk `repo-secrets.test.ts`, `evidence-map.test.ts`, `cross-service.test.ts`). | Lulus |
| 8 | Task 6 | `python -m pipelines.question_classification` di `ml/` (eksekusi resmi sekali) | `log-605-qc-official-run.txt` | Keluar `0`; terpilih `char_wb_tfidf_logreg` (CV `0.6557 ± 0.0862`, ambang `0.30`, test acc `0.8125`, test macro-F1 `0.8139`); 1 berkas `.joblib` tersimpan di `ml/artifacts/`. | Lulus |
| 9 | Task 6 | `pytest -v` penuh di `ml/` (dengan artefak resmi) | `log-606-qc-t6-pytest.txt` | **`182 passed`** (termasuk verifikasi `POST /classify` memuat artefak resmi, `test_openapi.py`, `test_boundaries.py`, `test_image_secrets.py`). | Lulus |
| 10 | Task 6 | `npm test` di `web/` (dengan artefak resmi) | `log-607-qc-t6-web-unit.txt` | **`72 passed` (`1223 tests`)**, 0 temuan rahasia di seluruh repo termasuk `ml/artifacts/`. | Lulus |
| 11 | Perbaikan pasca-tinjauan | `pytest -v` penuh di `ml/` (validasi `package_versions`, penyimpangan R2.3 & jaminan fungsi normalisasi bersama; tanpa mengubah `ml/artifacts/`) | `log-610-qc-fix-pytest.txt` | **`189 passed`** (+7 test baru: 1 versi cocok `200`, 5 versi tidak cocok/hilang `503` tanpa memanggil `joblib.load`, 1 kesamaan fungsi normalisasi latih/inferensi). | Lulus |
| 12 | Perbaikan pasca-tinjauan | `npm test` di `web/` | `log-611-qc-fix-web-unit.txt` | **`72 passed` (`1223 tests`)**, termasuk `repo-secrets.test.ts` dan `evidence-map.test.ts`. | Lulus |
