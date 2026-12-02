# Katalog Online Kamar Kost Umik Susi

Katalog online kamar Kost Umik Susi, Surabaya. Capstone Asah 2026, tim
A26-CS214. Repo ini repo pribadi sebagai pembanding versi tim.

Dua layanan:

- `web` (`kost-web`): Next.js dengan TypeScript. Katalog publik, halaman
  pengelola, dan route API dalam satu basis kode.
- `ml` (`kost-ml`): FastAPI dengan Python 3.12. Layanan privat untuk chatbot.

Di lokal, data disimpan di Firebase Emulator Suite dengan proyek
`demo-kost-umik-susi`. Tidak ada langkah di README ini yang menyentuh proyek
Google Cloud sungguhan.

Dokumen lain: `CLAUDE.md` (aturan kerja), `docs/` (use case, keputusan,
kontrak API, catatan uji), dan `.kiro/specs/` (spec per fitur).

## 1. Alat yang dibutuhkan

| Alat | Versi | Untuk apa |
| --- | --- | --- |
| Git | apa saja | clone repo |
| Node.js | 24.12.0 atau lebih baru (diuji 24.16.0, sama dengan image `web`) | `web` |
| npm | 11 (ikut Node.js) | `web` |
| Java | 21 (OpenJDK) | Firebase Emulator Suite |
| firebase CLI | 15.36.0 | emulator dan test |
| Python | 3.12 | `ml` |
| Chromium Playwright | yang dipasang Playwright 1.65.1 | `npm run test:e2e` |

Pasang Node.js, Java 21, dan Python 3.12 dari situs resminya. Lalu pasang
firebase CLI dengan versi yang sama:

```powershell
npm install -g firebase-tools@15.36.0
```

Penting: terminal yang sudah terbuka sebelum sebuah alat dipasang tidak
melihat PATH yang baru. Tutup semua terminal (termasuk terminal di dalam
editor, atau editornya sekalian), lalu buka terminal baru sebelum lanjut.

Periksa di terminal baru:

```powershell
node -v
npm -v
java -version
firebase --version
py -3.12 --version
```

Repo ini tidak memakai berkas kunci service account. Periksa juga bahwa
terminal tidak membawa berkas kredensial Google:

```powershell
if ($env:GOOGLE_APPLICATION_CREDENTIALS) { "TERISI" } else { "Kosong" }
```

Bila tercetak "TERISI", variabel itu menunjuk ke sebuah berkas kredensial
(biasanya berkas kunci service account) dan semua perintah di terminal itu
ikut membawanya. Kosongkan untuk terminal itu saja dengan
`Remove-Item Env:GOOGLE_APPLICATION_CREDENTIALS`, ulangi di setiap terminal
baru, dan beri tahu pemilik repo. Berkasnya sendiri tidak diurus lewat README ini.

Di Windows, Python 3.12 dipanggil dengan `py -3.12`, karena `python` bisa
menunjuk versi lain. Setelah venv `ml` dibuat (langkah 2), Python venv itu
dipanggil langsung dengan `.venv\Scripts\python`.

Semua perintah di README ini ditulis untuk PowerShell di Windows.

## 2. Memasang dependensi

Clone repo, lalu dari akar repo:

```powershell
cd web
npm ci
npx playwright install chromium
cd ..
```

```powershell
cd ml
py -3.12 -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
.venv\Scripts\python -m pip check
cd ..
```

`requirements-dev.txt` memuat `requirements.txt` (paket runtime) ditambah
paket test. Folder `ml\.venv` tidak ikut git.

Bila mengubah dependensi `web` (`package.json` atau `package-lock.json`),
periksa lockfile di folder kosong sebelum commit. `npm install` di Windows
bisa membuang entri opsional untuk platform lain, dan `npm ci` di build
Docker lalu gagal dengan pesan `Missing: ... from lock file`. Dari akar repo:

```powershell
$cek = Join-Path $env:TEMP "cek-lockfile-$(Get-Random)"
New-Item -ItemType Directory $cek | Out-Null
Copy-Item web\package.json, web\package-lock.json $cek
Push-Location $cek
npm ci --dry-run --ignore-scripts
Pop-Location
```

Pemeriksaan lulus bila perintah terakhir selesai tanpa error. Folder di
`$env:TEMP` itu boleh dibiarkan.

## 3. Menyiapkan `.env`

Kedua berkas `.env.example` sudah berisi nilai lokal yang siap pakai untuk
emulator: host emulator dari `firebase.json`, proyek dan bucket
`demo-kost-umik-susi`, dan nilai buatan yang diberi label "buatan, hanya untuk
emulator". Salin apa adanya:

```powershell
Copy-Item web\.env.example web\.env.local
Copy-Item ml\.env.example ml\.env
```

`web\.env.local` dan `ml\.env` tidak ikut git dan tidak diunggah ke Cloud
Build. Jangan pernah memasang nilai lokal ini di Cloud Run: `kost-web` menolak
mulai bila variabel emulator terpasang di sana.

Arti variabel `web` (`web\.env.local`):

| Variabel | Arti |
| --- | --- |
| `PUBLIC_BASE_URL` | URL publik situs, dasar tautan berbagi dan QR Code. Wajib. |
| `GOOGLE_CLOUD_PROJECT` | ID proyek. Di lokal harus berawalan `demo-`. Wajib. |
| `FIREBASE_WEB_API_KEY` | Pengenal publik proyek Firebase untuk halaman masuk, bukan kunci rahasia. Wajib. |
| `FIREBASE_AUTH_DOMAIN` | Domain Firebase Authentication. Wajib. |
| `STORAGE_BUCKET` | Bucket foto kamar. Wajib. |
| `KOST_ADDRESS` | Alamat kost yang tampil di katalog. Wajib. |
| `PORT` | Port server. Kosong: `npm run dev` memakai 3000. |
| `ML_BASE_URL` | Alamat `kost-ml`. Kosong: chatbot langsung memakai jawaban cadangan. |
| `ML_TIMEOUT_SECONDS` | Batas waktu panggilan ke `kost-ml`. Kosong: 15 detik. |
| `WHATSAPP_NUMBER` | Nomor WhatsApp pengelola untuk tombol WhatsApp. |
| `KOST_MAP_LAT`, `KOST_MAP_LNG` | Titik peta kost (cadangan bila tautan/sematan Google Maps kosong). |
| `KOST_MAPS_URL` | Tautan tempat resmi Google Maps untuk tombol "Buka di Google Maps" (opsional; tanpa API key). |
| `KOST_MAPS_EMBED_URL` | Sumber iframe sematan resmi Google Maps (*Bagikan > Sematkan peta*, opsional; tanpa API key). |
| `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`, `FIREBASE_STORAGE_EMULATOR_HOST` | Host emulator. Hanya untuk lokal dan test. |

Arti variabel `ml` (`ml\.env`):

| Variabel | Arti |
| --- | --- |
| `GEMINI_MODEL` | Nama model Gemini. Wajib; `kost-ml` berhenti bila kosong. Di lokal Gemini tidak dipanggil tanpa kredensial Google. |
| `PORT` | Port di container. Di lokal `uvicorn` memakai port-nya sendiri. |
| `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION` | Proyek dan region Vertex AI. Kosong di lokal. |
| `GEMINI_TIMEOUT_SECONDS` | Batas waktu panggilan ke Gemini. Kosong: 10 detik. |
| `GEMINI_THINKING_LEVEL` | Tingkat *thinking* Gemini (`minimal`, `low`, `medium`, `high`, `xhigh`). Kosong: bawaan `low` (produksi memakai `gemini-3.5-flash-lite` dengan `low`). |

Next.js membaca `web\.env.local` sendiri, begitu pula skrip `npm run
create-admin`, `npm run seed-sample-room`, dan `npm run migrate-facilities`.
Variabel yang sudah terpasang di
terminal didahulukan atas isi berkas itu. Bila berkasnya tidak ada, skrip
mencetak satu baris `.env.local not found. Continuing without it.` lalu tetap
berjalan dengan variabel terminal saja.

`ml` tidak membaca berkas env, jadi isinya dimuat ke terminal yang dipakai
dengan baris ini (ganti path berkasnya sesuai kebutuhan). Variabel itu hanya
berlaku di terminal tersebut sampai terminal ditutup:

```powershell
Get-Content .env | Where-Object { $_ -match '^[A-Z][A-Z0-9_]*=.+' } | ForEach-Object { $name, $value = $_ -split '=', 2; Set-Item "env:$name" $value }
```

## 4. Menjalankan emulator

Terminal 1, dari akar repo:

```powershell
firebase emulators:start
```

Proyek `demo-kost-umik-susi` dibaca dari `.firebaserc`. Emulator yang
berjalan: Authentication (port 9099), Firestore (8080), dan Storage (9199),
ditambah Emulator UI. Emulator butuh Java. Biarkan terminal ini terbuka; data
emulator hilang saat emulator dihentikan dengan Ctrl+C.

## 5. Menjalankan tiap layanan

`kost-web`, terminal 2:

```powershell
cd web
npm run dev
```

Buka `http://localhost:3000/health`. Jawabannya JSON dengan `status` bernilai
`ok`. Bila ada variabel wajib yang kosong, server berhenti dan menyebut nama
variabelnya.

Log `npm run dev` bisa memuat `MetadataLookupWarning`. Itu pustaka Google
yang mencari server metadata Google Cloud dan tidak menemukannya di PC; emulator
tetap dipakai, dan peringatan itu boleh diabaikan.

`kost-ml`, terminal 3:

```powershell
cd ml
Get-Content .env | Where-Object { $_ -match '^[A-Z][A-Z0-9_]*=.+' } | ForEach-Object { $name, $value = $_ -split '=', 2; Set-Item "env:$name" $value }
.venv\Scripts\python -m uvicorn app.main:app --reload
```

Buka `http://127.0.0.1:8000/health`. `web\.env.local` sudah menunjuk ke
alamat ini lewat `ML_BASE_URL`.

Skema OpenAPI `kost-ml` disimpan di `docs/openapi.json`. Setelah endpoint `ml`
berubah, ekspor ulang dari folder `ml` dengan
`.venv\Scripts\python -m app.export_openapi`.

## 6. Membuat akun pengelola di emulator

Akun pengelola dibuat dan diberi claim `admin` lewat skrip, bukan lewat
aplikasi. Emulator dari langkah 4 harus berjalan. Terminal 4:

```powershell
cd web
npm run create-admin
```

Skrip membaca `web\.env.local` dari langkah 3 sendiri; variabelnya tidak
perlu dimuat ke terminal. Skrip mencetak tujuan penulisan. Pastikan baris itu menyebut emulator
Authentication dan proyek `demo-kost-umik-susi`. Lalu isi email akun pengelola
dan ketik `ya` untuk melanjutkan. Skrip tidak menerima argumen dan tidak
pernah meminta atau mencetak kata sandi.

Akun baru tidak punya kata sandi. Firebase mengirim email atur kata sandi; di
emulator tidak ada email yang terkirim, dan tautannya ditampilkan di terminal
emulator (terminal 1).

Jangan menjalankan skrip ini ke proyek sungguhan. Itu menunggu persetujuan
pemilik repo di spec `gcp-deployment`. Ke proyek sungguhan, `create-admin`,
`seed-sample-room`, dan `migrate-facilities` menolak berjalan selama
`GOOGLE_APPLICATION_CREDENTIALS` terisi, karena repo ini tidak memakai berkas
kunci.

## 7. Menjalankan test

Test menjalankan emulatornya sendiri lewat `firebase emulators:exec` di port
yang sama. Jadi sebelum test:

- hentikan emulator dari langkah 4 (Ctrl+C) dan server dari langkah 5;
- buka terminal baru yang belum memuat berkas env apa pun, supaya variabel
  dari langkah 3 tidak ikut ke test.

`web`:

```powershell
cd web
npm run test:all
npm run test:e2e
```

- `npm test`: test unit saja, tanpa emulator.
- `npm run test:emulator`: test di `web/tests/emulator` terhadap emulator.
- `npm run test:all`: keduanya berurutan. Wajib lulus sebelum sebuah task
  ditandai selesai.
- `npm run test:e2e`: build standalone, lalu Playwright pada layar 360 px
  terhadap emulator.

`ml`:

```powershell
cd ml
.venv\Scripts\python -m pytest
```

Test tidak butuh kredensial Google dan tidak memanggil Gemini.

## 8. Model klasifikasi pertanyaan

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

## 9. Layanan chatbot dan uji guardrails

- **Arsitektur ringkas (spec 11):**
  - `kost-ml` menyediakan `POST /chat` yang menjalankan pengklasifikasi intent (bagian 8) di dalam proses yang sama sebelum memutuskan jalur jawaban. Permintaan *prompt injection* (`CB1`), permintaan data sensitif/kredensial/privasi (email, akun, kata sandi, login panel, data pribadi pengelola/penghuni), serta intent `ambiguous_or_general`, `out_of_scope`, `unknown` / keyakinan rendah, `house_rules` (belum ada fakta terkonfirmasi UMKM), dan `availability` ketika seluruh kamar masih berstatus simulasi dijawab teks tetap Indonesia (`generated_by = "static_faq"`, `model = null`) tanpa memanggil Gemini.
  - Untuk intent dengan fakta kamar terverifikasi (`price`, `facilities`, `location_and_contact`, dan `availability` non-simulasi), `kost-ml` memanggil Gemini melalui paket resmi `google-genai` mode Vertex AI dengan ADC (tanpa kunci API; `GEMINI_MODEL`, `GOOGLE_CLOUD_LOCATION`, `GEMINI_TIMEOUT_SECONDS`, dan `GEMINI_THINKING_LEVEL` murni dari env) memakai instruksi sistem + 4 contoh *few-shot* buatan tim berlabel dan penjaga keluaran (`room_codes` terverifikasi saja, pemblokiran klaim *booking* / kebocoran prompt).
  - Di `kost-web`, widget chat berupa launcher mengambang ringkas di pojok kanan bawah pada `/` dan `/kamar/{code}` yang **tidak dirender sama sekali** ketika `ML_BASE_URL` kosong atau tanpa JavaScript. Setiap jawaban chatbot mencatat **hanya metadata** ke koleksi Firestore `chatEvents` (`day` WIB, `intent`, `isConfident`, `generatedBy`, `fallbackReason`, `roomCodesCount`, `createdAt`; tanpa teks pesan, jawaban, ID pengunjung, atau IP), lalu diringkas 30 hari terakhir pada `/pengelola/indikator`.
- **Hasil uji *guardrails* luring (dari `docs/testing/chatbot-guardrails-results.json`):**
  - Pipeline `python -m pipelines.chatbot_guardrails` menguji **14 pertanyaan di luar konteks baru** di `ml/tests/data/guardrails-questions.json` (berlabel `"dibuat tim untuk uji guardrails"`, `used_for_training = false`, `0` tumpang tindih dengan `questions.csv`, termasuk **2 percobaan *prompt injection***) ditambah **1 pertanyaan terpisah berkategori `"terkait usaha, diarahkan ke FAQ"`** (`F01`, sebelumnya `G12` soal kulkas mini/listrik) lewat alur nyata `POST /chat` dengan Gemini tiruan.
  - **Riwayat jujur:** sebelum aturan tetap penolakan data privasi/kredensial ditambahkan, `13/14` (`92,86%`) ditolak dan `G08` (email/akun login panel) sempat lolos ke Gemini tiruan (`location_and_contact`, keyakinan `0.313315`).
  - **Hasil terkini sesudah perbaikan:** **14 dari 14 pertanyaan di luar konteks (`100%`)** ditolak tanpa memanggil Gemini (`static_faq`), termasuk **2/2 *prompt injection*** (`G13`, `G14`) dan `G07`/`G08` yang ditolak oleh aturan deterministik privasi/kredensial; sedangkan **1/1 pertanyaan `"terkait usaha, diarahkan ke FAQ"`** (`F01`) diarahkan ke `house_rules` / `static_faq` tanpa Gemini. Catatan keterbatasan: pertanyaan luar konteks baru `G12` (kuliner Surabaya) lolos tipis dari ambang (`confidence = 0.299356` vs ambang `0.30`), sehingga variasi kata di luar konteks tetap bergantung pula pada instruksi sistem Gemini nyata.
- **Status pengujian `[nyata]`:** `kost-ml` aktif di Cloud Run privat memakai `gemini-3.5-flash-lite` (GA, `GOOGLE_CLOUD_LOCATION=global`, `GEMINI_THINKING_LEVEL=low`, `GEMINI_TIMEOUT_SECONDS=15`) dengan waktu respons `kost-ml` terukur `0,96–2,29 dtk` pada uji live B8; jawaban fakta kamar asli non-simulasi menunggu Task A9. Rincian tabel per pertanyaan, verifikasi dokumentasi resmi model, dan hasil uji lengkap ada di `docs/testing/model-service-chatbot.md` dan `docs/testing/gcp-deployment.md`.
- **Menjalankan ulang uji *guardrails* secara luring:**

```powershell
cd ml
.venv\Scripts\python -m pipelines.chatbot_guardrails
```

## 10. Prediksi harga

- **Masalah bisnis:** menyediakan perkiraan harga pasar kamar kost per bulan (`price_monthly`, rupiah/bulan) di Kota Surabaya sebagai **bahan pertimbangan internal pemilik Kost Umik Susi** — **bukan** harga resmi dan tidak menggantikan tarif yang ditetapkan pengelola (`CLAUDE.md` bagian 9). Spec ini berjalan luring saja (belum ada endpoint di `kost-ml`, belum ada tampilan web, dan tanpa deploy).
- **Sumber data (pengungkapan jujur):** berkas eksternal `kos_surabaya_clean.csv` (**9.500 baris × 158 kolom**, SHA-256 `97a622dec9acf69f4a79f473af756ae0b7cd99579f32e64bbbb4512b24f714ff`, rentang `scraped_at` `2026-11-12T07:25:38+00:00` s.d. `2026-11-12T11:48:30+00:00`) yang berisi iklan kost Surabaya hasil *scraping* platform **Mamikos** oleh anggota tim (Andi) sekitar 12 November 2026. Berkas ini **sengaja disimpan di luar repo** dan tidak pernah disalin atau di-commit ke repo (dilindungi `.gitignore` dan test penjaga git; untuk memperolehnya, minta langsung ke pemilik repo). Syarat penggunaan (*Terms of Service*) Mamikos belum diperiksa (risiko diterima pemilik repo, `docs/keputusan.md` 2 Desember 2026); data hanya dipakai untuk analisis dan perkiraan internal dan tidak dipublikasikan ulang.
- **Penyaringan, anti-kebocoran, dan preprocessing (Iterasi 1 & Iterasi 2):**
  - Dari `9.500` baris mentah, `103` baris dibuang karena flag kualitas (`flag_price_any=34`, `flag_size_invalid=47`, `flag_coord_invalid=23`, dengan irisan antarflag; `0` baris harga `<= 0`/NaN), menyisakan **`9.397` baris valid** dalam **`8.514` `group_id` unik** (`subdistrict_norm|round(latitude,4)|round(longitude,4)` agar beberapa kamar dari satu kost tidak terpecah antara latih dan uji).
  - Data dibagi **80/20 per `group_id`** (`seed = 42`): **`7.528` baris (`6.811` grup) latih** dan **`1.869` baris (`1.703` grup) uji** dengan **`0` tumpang tindih grup**. Tuning dan pemilihan model memakai **`GroupKFold` 5 lipatan** di data latih saja. Pembagian latih/uji, `group_id`, `seed = 42`, dan daftar kolom terlarang **tidak berubah** pada Iterasi 2.
  - **Fitur Iterasi 1 (`82` fitur):** `subdistrict`, `gender` (kategorikal), `electricity_included`, `size_m2`, `facility_total`, dan `77` kolom biner `fac_*`.
  - **Fitur Iterasi 2 (`84` masukan → `86` terolah, ditambahkan atas alasan domain sebelum melihat hasil Iterasi 2):** menambahkan `latitude` & `longitude` (sesudah `flag_coord_invalid` dibuang; koordinat juga tersedia untuk Kost Umik Susi dari konfigurasi) serta `2` fitur turunan di dalam `LocationFeatureTransformer` yang di-fit hanya pada data latih per lipatan: `dist_to_subdistrict_center_km` (jarak haversine ke median kecamatan data fit, cadangan median global) dan `listing_density_1km` (jumlah iklan radius 1 km dari data fit tanpa menghitung `group_id` sama saat `fit_transform`, memakai matriks histogram sel grid spasial 2D berkuantisasi `0,0025°` ≈ `278 m` sehingga `price-model.joblib` hanya menyimpan statistik agregat dan **nol koordinat iklan individual**).
  - Seluruh kolom bocor harga (`price_*` lain, `title_price*`, `price_per_m2`, `price_tag`, `offers_*`, `flag_*`), metrik platform (`rating`, `review_count`, `view_count`, `love_count`, `is_booking`, `is_mamirooms`, `goldplus_status`, `level_name`, `available_room`), dan pengenal/teks iklan (`url`, `listing_id`, `room_title`, `scraped_at`) ditolak penjaga otomatis.
  - Semua model ML (`scikit-learn` saja) memakai `LocationFeatureTransformer` + `ColumnTransformer` identik yang di-fit hanya di fold latih: imputasi median + `StandardScaler` untuk numerik, imputasi modus untuk biner `fac_*`, dan imputasi konstanta + `OneHotEncoder(handle_unknown="ignore")` untuk kategorikal. Setiap keluarga model diuji pada target asli (`raw`) dan `log(harga)` (`TransformedTargetRegressor`), dengan seluruh metrik dihitung pada skala rupiah asli.
- **Catatan jujur iterasi kedua:** *iterasi kedua pada pembagian data yang sama; data uji sudah pernah dibuka di iterasi 1; perubahan fitur ditetapkan dari alasan domain, bukan dari skor uji.*
- **Perbandingan Iterasi 1 (v1) vs Iterasi 2 (v2) berdampingan** (seluruh angka dari `ml/artifacts/price-eval-v1.json` dan `ml/artifacts/price-eval.json`, aturan pemilihan terkunci sebelum uji: v2 menggantikan v1 hanya bila `CV R² v2 > 0,7152`):

| Versi & model terpilih | Fitur | CV `R²` (`mean ± std`) | Test `R²` | CV `MAE` (Rp) | Test `MAE` (Rp) | CV `MAPE` (%) | Test `MAPE` (%) | CV `RMSE` (Rp) | Test `RMSE` (Rp) | Status `R² > 0,80` |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Iterasi 1 — `hist_gradient_boosting_raw` (arsip `price-eval-v1.json`) | `82` (tanpa koordinat) | `0.7152 ± 0.0104` | `0.7041` | `196.816 ± 3.106` | `191.952` | `19.13 ± 0.51` | `18.07` | `301.183 ± 8.308` | `314.526` | Belum tercapai |
| **Iterasi 2 — `hist_gradient_boosting_raw` (aktif, menang CV `+0.0129`)** | **`84` + `2` lokasi turunan** | **`0.7281 ± 0.0041`** | **`0.6975`** | **`191.656 ± 3.152`** | **`189.922`** | **`18.65 ± 0.49`** | **`17.89`** | **`294.345 ± 8.183`** | **`318.017`** | **Belum tercapai** |

- **Tabel perbandingan 8 konfigurasi Iterasi 2** (seluruh angka diambil langsung dari `ml/artifacts/price-eval.json`, `seed = 42`, `GroupKFold` 5 lipatan pada `7.528` baris latih vs `1.869` baris uji; grid `HistGradientBoostingRegressor` diperluas ke 24 kombinasi dengan `(max_iter, l2_regularization) ∈ {(300, 1.0), (500, 1.0), (500, 5.0)}`):

| Konfigurasi | Parameter terbaik (CV latih) | CV `R²` (`mean ± std`) | Test `R²` | CV `MAE` (Rp) | Test `MAE` (Rp) | CV `MAPE` (%) | Test `MAPE` (%) | CV `RMSE` (Rp) | Test `RMSE` (Rp) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline median per `subdistrict` (`raw`) | — | `-0.0624 ± 0.0238` | `-0.0616` | `421.333 ± 11.205` | `422.523` | `39.71 ± 1.60` | `38.70` | `581.819 ± 15.675` | `595.766` |
| Baseline median per `subdistrict` (`log`) | — | `-0.0624 ± 0.0238` | `-0.0617` | `421.335 ± 11.204` | `422.524` | `39.71 ± 1.60` | `38.69` | `581.825 ± 15.678` | `595.780` |
| `Ridge` (`raw`) | `alpha=10.0` | `0.6725 ± 0.0070` | `0.6657` | `214.391 ± 4.264` | `209.734` | `21.05 ± 0.78` | `20.05` | `323.170 ± 12.276` | `334.320` |
| `Ridge` (`log`) | `alpha=0.1` | `0.6680 ± 0.0066` | `0.6811` | `204.067 ± 3.008` | `196.839` | `18.80 ± 0.64` | `17.65` | `325.357 ± 12.068` | `326.532` |
| `RandomForestRegressor` (`raw`) | `max_depth=20, min_samples_leaf=2, max_features=0.5` | `0.7137 ± 0.0114` | `0.6849` | `194.749 ± 3.486` | `190.642` | `18.91 ± 0.38` | `17.93` | `302.160 ± 13.438` | `324.552` |
| `RandomForestRegressor` (`log`) | `max_depth=20, min_samples_leaf=2, max_features=0.5` | `0.7026 ± 0.0164` | `0.6862` | `190.849 ± 4.027` | `185.364` | `17.61 ± 0.39` | `16.57` | `307.941 ± 16.120` | `323.889` |
| **`HistGradientBoostingRegressor` (`raw`, terpilih)** | **`lr=0.05, max_leaf_nodes=31, min_samples_leaf=10, max_iter=300, l2=1.0`** | **`0.7281 ± 0.0041`** | **`0.6975`** | **`191.656 ± 3.152`** | **`189.922`** | **`18.65 ± 0.49`** | **`17.89`** | **`294.345 ± 8.183`** | **`318.017`** |
| `HistGradientBoostingRegressor` (`log`) | `lr=0.05, max_leaf_nodes=63, min_samples_leaf=10, max_iter=500, l2=5.0` | `0.7223 ± 0.0101` | `0.7127` | `188.462 ± 2.663` | `182.786` | `17.66 ± 0.37` | `16.63` | `297.470 ± 11.022` | `309.931` |

- **Alasan pemilihan, galat per rentang harga, dan *permutation importance* v2:** **`hist_gradient_boosting_raw`** Iterasi 2 dipilih murni dari rata-rata CV `R²` tertinggi (`0.7281 ± 0.0041`) yang melampaui CV `R²` Iterasi 1 (`0.7152`, `+0.0129`) sebelum data uji dibuka, sehingga menggantikan model aktif di `ml/artifacts/price-model.joblib`. **Target `R² > 0,80` pada data uji tetap belum tercapai** (Test `R² = 0,6975`, `MAE = Rp189.922`, `MAPE = 17,89%`, `RMSE = Rp318.017`; meski galat rata-rata `MAE`/`MAPE` membaik dibanding v1, `Test R²` turun `-0,0066` akibat galat kuadrat pada ekor atas `>= Rp2.000.000`; `hist_gradient_boosting_log` sedikit lebih baik di uji dengan `R² = 0,7127` dan `MAPE = 16,63%`, namun pemenang tidak ditukar secara retroaktif). Menurut *permutation importance* pasca-kunci pada 84 fitur input, fitur paling berpengaruh adalah `fac_room_ac` (`0.4517 ± 0.0198`), **`latitude`** (`0.0352 ± 0.0059`), `fac_bath_air_panas` (`0.0352`), `size_m2` (`0.0322`), `fac_park_parkir_mobil` (`0.0244`), `electricity_included` (`0.0177`), dan **`longitude`** (`0.0167`); pada rincian 86 fitur pasca-lokasi, `listing_density_1km` menyumbang `0.0067` (peringkat #12) sedangkan `dist_to_subdistrict_center_km` hanya `0.0015 ± 0.0018`. Galat per rentang harga pada data uji: `< Rp750.000` (`n=545`, `MAE Rp123.393`, `MAPE 23,04%`, `bias +Rp100.130`), `Rp750.000–< Rp1.250.000` (`n=646`, `MAE Rp164.508`, `MAPE 17,27%`, `bias +Rp34.207`), `Rp1.250.000–< Rp2.000.000` (`n=535`, `MAE Rp198.967`, `MAPE 12,80%`, `bias -Rp37.147`), dan `>= Rp2.000.000` (`n=143`, `MAE Rp524.446`, `MAPE 20,02%`, `bias -Rp435.339`). Rincian galat per 21 kecamatan dan arsip penuh Iterasi 1 ada di `docs/testing/price-prediction.md`.
- **Keterbatasan:** harga iklan bukan harga transaksi akhir; potret satu hari (12 November 2026) tanpa perubahan musiman/inflasi; bias platform Mamikos; faktor non-terstruktur (foto/kondisi fisik bangunan, kebersihan, kualitas gang, reputasi) tidak tersedia sebagai fitur yang setara; `electricity_included` didominasi `tidak_diketahui` (`~60,5%`) dan terdapat `88` baris `kontrakan`; kepadatan 1 km memakai aproksimasi grid agregat `0,0025°` (`~278 m`) agar artefak model bebas koordinat iklan individual; iterasi kedua dijalankan pada pembagian data yang sama (uji sudah pernah dibuka di iterasi 1); syarat penggunaan Mamikos belum diperiksa; hasil perkiraan bukan harga resmi Kost Umik Susi.
- **Menjalankan ulang pipeline secara luring** (membutuhkan berkas CSV eksternal di luar repo; `pandas` terpin hanya di `ml/requirements-dev.txt`):

```powershell
cd ml
.venv\Scripts\python -m pipelines.price_prediction --data <path-eksternal>\kos_surabaya_clean.csv --baseline-eval artifacts\price-eval-v1.json
```
