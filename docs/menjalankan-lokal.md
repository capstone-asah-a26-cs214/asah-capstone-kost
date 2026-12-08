# Menjalankan repo di lokal

Panduan ini dipindah dari `README.md` bagian 1–7 (keputusan pemilik repo,
7 Desember 2026). Ringkasan proyek ada di [README](../README.md).

Dua layanan:

- `web` (`kost-web`): Next.js dengan TypeScript. Katalog publik, halaman
  pengelola, dan route API dalam satu basis kode.
- `ml` (`kost-ml`): FastAPI dengan Python 3.12. Layanan privat untuk chatbot.

Di lokal, data disimpan di Firebase Emulator Suite dengan proyek
`demo-kost-umik-susi`. Tidak ada langkah di panduan ini yang menyentuh proyek
Google Cloud sungguhan.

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
baru, dan beri tahu pemilik repo. Berkasnya sendiri tidak diurus lewat panduan ini.

Di Windows, Python 3.12 dipanggil dengan `py -3.12`, karena `python` bisa
menunjuk versi lain. Setelah venv `ml` dibuat (langkah 2), Python venv itu
dipanggil langsung dengan `.venv\Scripts\python`.

Semua perintah di panduan ini ditulis untuk PowerShell di Windows.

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
| `EMBEDDING_MODEL` | Model embedding Vertex AI untuk retrieval chatbot (produksi `gemini-embedding-001`). Harus sama dengan `ml/artifacts/rag-retrieval-config.json`. Kosong atau berbeda: retrieval nonaktif, chatbot memakai pencocok kata kunci FAQ. |
| `EMBEDDING_LOCATION` | Lokasi Vertex AI untuk embedding (produksi `asia-southeast1`), terpisah dari `GOOGLE_CLOUD_LOCATION` Gemini. Kosong: retrieval nonaktif. |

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

Skema OpenAPI `kost-ml` disimpan di [`docs/openapi.json`](openapi.json). Setelah endpoint `ml`
berubah, ekspor ulang dari folder `ml` dengan
`.venv\Scripts\python -m app.export_openapi`.

### Mencoba endpoint `kost-ml` lewat Swagger (`/docs`)

Di Cloud Run, `kost-ml` privat: `/docs` dan `/health` hanya bisa dipanggil
service account `kost-web` dengan ID token, jadi Swagger tidak bisa dibuka
dari browser. Di lokal, Swagger bisa dibuka langsung. Dari langkah 5 di
atas (terminal 3, `kost-ml` berjalan), buka:

- `http://127.0.0.1:8000/docs`: Swagger UI. Pilih endpoint, ketuk
  **Try it out**, isi body, lalu **Execute**.
- `http://127.0.0.1:8000/openapi.json`: skema yang sama dengan
  `docs/openapi.json`.

Yang berjalan tanpa Vertex AI dan tanpa kredensial Google (memakai artefak
model di `ml/artifacts`):

- `POST /classify`, contoh body `{"text": "berapa harga kamar AC per bulan?"}`.
  Jawabannya `intent`, `confidence`, `is_confident`, dan `alternatives`.
- `POST /predict-price`, contoh body (nilai buatan, bukan data kost):

  ```json
  {
    "size_m2": 12,
    "gender": "putra",
    "electricity_included": "tidak",
    "latitude": -7.25,
    "longitude": 112.75,
    "nearest_campus": "UPN_Veteran",
    "dist_nearest_campus_km": 1.5,
    "facilities": {}
  }
  ```

  Jawabannya `predicted_price`, `lower_bound`, `upper_bound`, dan
  `model_version`. Angka ini perkiraan internal, bukan harga resmi.
- `POST /chat/suggestions` (pil saran dari data yang dikirim, tanpa Gemini
  dan tanpa embedding; tidak dicoba pada pemeriksaan di bawah).
- `GET /health`.

`POST /chat` butuh Gemini di Vertex AI, jadi
butuh Application Default Credentials (`gcloud auth application-default
login`) serta `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION`, dan
`GEMINI_MODEL` yang sungguhan. Retrieval juga butuh `EMBEDDING_MODEL` dan
`EMBEDDING_LOCATION`. Tanpa itu, `/chat` tetap menjawab HTTP 200, tetapi
dengan jawaban cadangan (`reply_type: "fallback"`,
`fallback_reason: "provider_error"`). Jangan memanggil `/chat` ke proyek
sungguhan tanpa persetujuan pemilik repo, karena Gemini berbayar
(`docs/biaya-dan-kuota.md`).

Diperiksa 8 Desember 2026 dengan `uvicorn` di `127.0.0.1` tanpa kredensial
Google: `GET /health`, `GET /docs`, `GET /openapi.json`, `POST /classify`,
dan `POST /predict-price` menjawab 200; `POST /chat` menjawab 200 dengan
jawaban cadangan `provider_error` (log `F:\kost-scratch\log-1452-ml-local.txt`,
di luar repo).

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

Pipeline model dijalankan ulang dengan perintah di
[`docs/model/`](model/klasifikasi-pertanyaan.md):
klasifikasi pertanyaan, chatbot, dan prediksi harga.
