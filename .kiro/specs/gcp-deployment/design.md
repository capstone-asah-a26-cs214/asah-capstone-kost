# Design — `gcp-deployment` (Spec 12)

> **Status:** Disetujui pemilik repo (27 November 2026); rincian turunan G1–G8 diterima, termasuk G3 (uji langsung route unggah dengan berkas buatan ~4,5 MB dan >5 MB, tanpa GPS dan tanpa isi pribadi). Requirements disetujui pada 25 November 2026 dengan Jawaban 1–10. Eksekusi Tahap A belum dimulai (menunggu data UMKM dan keputusan pemilik repo); Tahap B tetap terkunci sampai spec 10 dan 11 selesai; **tidak ada perintah Google Cloud yang dijalankan**.
>
> **Judul bagian:** judul tingkat dua memakai nama baku Kiro dalam bahasa Inggris, isi berbahasa Indonesia (`docs/keputusan.md`).
>
> **Penanda:**
> - **[turunan]**: rincian operasional dan pengujian yang diturunkan dari aturan proyek dan butuh konfirmasi pemilik repo. Nomornya **G1** sampai **G8** (awalan `G` membedakannya dari `T`, `A`, `K`, `C`, `D`, `P`, dan `Q`).
> - **[asumsi]**: nilai atau pilihan yang masih menunggu konfirmasi UMKM atau tim terkait.
> - **[belum terverifikasi]**: perilaku layanan nyata GCP, SDK, atau perangkat HP yang baru terbukti saat eksekusi.
> - **[nyata]**: kriteria yang wajib dibuktikan pada proyek Google Cloud sungguhan (`kost-umik-susi`) dan/atau HP sungguhan.
>
> **Ketergantungan (Jawaban 9):**
> - **Tahap A** (`kost-web` tanpa chatbot, pembatasan API key web, `migrate-facilities`, uji HP menyeluruh, akun UMKM & demo) bergantung pada spec 1–6 dan `docs/panduan-pengelola.md` (semuanya selesai). Nilai UMKM (`WHATSAPP_NUMBER`, `KOST_ADDRESS`, `KOST_MAP_LAT`, `KOST_MAP_LNG`, email pengelola) masih menunggu UMKM dan dapat dilengkapi saat tersedia.
> - **Tahap B** (`kost-ml` privat, Vertex AI Gemini, TTL `chatVisitorQuotas`, integrasi chatbot ke `kost-web`, pengukuran T14/T52) **terkunci sampai spec 11 (`model-service-chatbot`) dan artefak model klasifikasi final spec 10 (`question-classification`) selesai dan disetujui pemilik repo**.
>
> **Catatan penyimpangan Project Plan (`docs/keputusan.md`):**
> - `kost-ml` berjalan sebagai layanan **privat** Cloud Run yang hanya menerima panggilan ber-ID token dari service account `kost-web`, bukan URL publik dengan dokumentasi API terbuka (`docs/openapi.json` menjadi dokumentasi yang diekspor).
> - Indikator "Kamar paling diminati" tidak diklaim terpenuhi; yang dilaporkan adalah "Paling banyak ditanyakan" dari klik WhatsApp 30 hari WIB.

---

## Overview

Spec ini merancang prosedur deploy, pengamanan, verifikasi nyata, dan rollback tanpa hapus untuk dua layanan Cloud Run di region `asia-southeast2` pada proyek Google Cloud `kost-umik-susi`:

1. **`kost-web`** (publik, Next.js 16.4.6 output standalone, Node.js 24.16.0, memori `1Gi`, `--max-instances 2`, service account `kost-web@kost-umik-susi.iam.gserviceaccount.com`).
2. **`kost-ml`** (privat, FastAPI di Python 3.12.16-slim-trixie, `--no-allow-unauthenticated`, `--max-instances 2`, service account `kost-ml@kost-umik-susi.iam.gserviceaccount.com`, artefak model ikut dalam image).

Karena Docker lokal tidak dipasang (`docs/keputusan.md`), kedua image dibangun langsung oleh Cloud Build dari `web/Dockerfile` dan `ml/Dockerfile` lewat `gcloud run deploy --source .`. Tidak ada Secret Manager, tidak ada berkas kunci service account, tidak ada token bersama antarlayanan, dan tidak ada variabel emulator di Cloud Run (`CLAUDE.md` bagian 11–12).

Desain dibagi menjadi dua tahap yang berdiri rapi (Jawaban 9):

- **Tahap A — `kost-web` Penuh Tanpa Chatbot:** melanjutkan dari keadaan proyek sesudah deploy pratinjau 23 November 2026 (`kost-web-00002-wql`, `docs/testing/deploy-pratinjau.md`). Mencakup pemeriksaan awal wajib, verifikasi baca-saja keamanan, penyempitan daftar API `FIREBASE_WEB_API_KEY` tanpa pembatasan referrer + uji masuk & lupa kata sandi HP (Jawaban 7), build Cloud Build terbaru (`next/font/google` + `sharp`) & deploy `kost-web` (`ML_BASE_URL` kosong), migrasi fasilitas `rooms/CONTOH-01` (`migrate-facilities`), uji keamanan `curl` (8.14, 5.8), uji HP menyeluruh (`UJI-01`, foto kamera HP asli dengan verifikasi `hasGps: true` awal & tanpa EXIF/GPS di bucket, multipart Node 24.16.0, memori 1 GiB / batas 5 MB, kesegaran lintas instans, katalog publik, WhatsApp, `sendBeacon`, QR 192 px, peta OSM, pratinjau WhatsApp), pembuatan akun pengelola UMKM & penonaktifan `CONTOH-01` setelah kamar asli masuk (Jawaban 3–4), demo UMKM & pengisian `[alamat situs]` di `docs/panduan-pengelola.md` (Jawaban 10), serta laporan bukti Tahap A.
- **Tahap B — `kost-ml`, Vertex AI Gemini, TTL Kuota Chat, dan Chatbot:** mengaktifkan `aiplatform.googleapis.com`, membuat service account `kost-ml` dengan peran minimum Vertex AI (0 izin Firestore/Storage), mengaktifkan kebijakan TTL Firestore pada `chatVisitorQuotas.expiresAt` (Jawaban 5), membangun & men-deploy `kost-ml` privat (`--max-instances 2`, Jawaban 8), memberi `roles/run.invoker` pada `kost-ml` hanya untuk SA `kost-web`, memverifikasi penolakan tanpa ID token (4.7, 19.8) dan `uvicorn` PID 1 saat `SIGTERM`, men-deploy `kost-web` Tahap B dengan `ML_BASE_URL`, `ML_TIMEOUT_SECONDS`, dan kode widget chat spec 11, menguji ID token (14.13), pemanasan dingin `POST /api/chat/warmup` (14.14, T52), panggilan Gemini sungguhan di Vertex AI + pengukuran durasi cold start & timeout (14.15, 14.17, T14, T63), menguji widget chat di HP 360 px, serta melengkapi laporan bukti Tahap B.

---

## Architecture

```mermaid
flowchart TB
    subgraph Clients["Pengguna di HP (360 px)"]
        PublicHP["Calon Penghuni<br>(tanpa akun)"]
        ManagerHP["Pengelola UMKM / Pemilik<br>(Firebase Auth email & sandi)"]
    end

    subgraph CloudRun["Google Cloud Run (asia-southeast2) — kost-umik-susi"]
        Web["kost-web (publik: allUsers)<br>Next.js standalone, Node 24.16.0<br>1 GiB, max-instances 2<br>SA: kost-web"]
        ML["kost-ml (privat: tanpa allUsers)<br>FastAPI, Python 3.12.16-slim-trixie<br>max-instances 2, ml/artifacts/ di image<br>SA: kost-ml (Tahap B)"]
    end

    subgraph DataAuth["Layanan Google Cloud & Firebase"]
        FS[("Firestore (default)<br>asia-southeast2, rules tolak-semua<br>TTL chatVisitorQuotas di Tahap B")]
        GCS[("Cloud Storage Bucket Privat<br>asia-southeast2, UBLA + PAP enforced")]
        Auth["Firebase Authentication<br>Email/Password, sign-up mati<br>API key web terbatas ke API login"]
        Vertex["Vertex AI Gemini<br>aiplatform.googleapis.com<br>(Tahap B)"]
    end

    PublicHP -->|"HTTPS: /, /kamar/*, /foto/*,<br>/api/whatsapp-clicks, /api/chat*"| Web
    ManagerHP -->|"Login & reset (API key terbatas)"| Auth
    ManagerHP -->|"HTTPS: /pengelola/*, /api/admin/*"| Web

    Web -->|"SA kost-web: roles/datastore.user"| FS
    Web -->|"SA kost-web: roles/storage.objectUser"| GCS
    Web -->|"SA kost-web: roles/firebaseauth.admin"| Auth
    Web -->|"Tahap B: ID token metadata server<br>(roles/run.invoker pada kost-ml)"| ML
    ML -->|"Tahap B: SA kost-ml<br>(roles/aiplatform.user)"| Vertex
```

### Matriks Kewenangan Pelaksana dan Pengaman Keselamatan (`GEMINI.md`, `CLAUDE.md` Bagian 12)

Karena asisten Antigravity tidak dilindungi aturan deny `.claude/settings.json` milik Claude Code (`GEMINI.md`), seluruh perintah ke proyek sungguhan dikelompokkan tegas menjadi tiga tingkat:

| Tingkat Kewenangan | Jenis Perintah / Tindakan | Aturan Eksekusi |
| --- | --- | --- |
| **Wajib pemilik repo sendiri** | Binding IAM tingkat proyek (`gcloud projects add-iam-policy-binding`), binding IAM layanan (`gcloud run services add-iam-policy-binding`), perubahan pembatasan API key web (Console / `gcloud services api-keys update`), aktivasi/nonaktivasi TTL Firestore (`gcloud firestore fields ttls update`), pengaturan Firebase Console / Cloud Console, eksekusi `npm run create-admin` (atau pemberian email/kata sandi & verifikasi email), memindahkan sementara `web/.env.local`, dan seluruh uji fisik di HP. | Tidak pernah dijalankan oleh asisten. Asisten hanya menyiapkan perintah lengkap, daftar pemeriksaan, dan mencatat hasil laporan pemilik repo. |
| **Asisten dengan persetujuan tertulis per perintah spesifik (atau pemilik repo sendiri)** | Perintah baca-saja `gcloud` (`config list`, `meta list-files-for-upload`, `describe`, `list`, `get-iam-policy`, `builds log`, `logging read`, `storage ls`, `storage cp` ke scratchpad), `gcloud run deploy`, `gcloud run services update`, `gcloud run services update-traffic`, `gcloud services enable aiplatform.googleapis.com`, `gcloud iam service-accounts create kost-ml`, `curl` uji HTTP, serta `npm --prefix web run migrate-facilities` (dengan dua titik persetujuan: dry-run & tulis `"ya"`). | Sebelum **setiap** perintah dijalankan, asisten menampilkan perintah lengkap beserta tujuan dan dampaknya, lalu berhenti menunggu persetujuan tertulis spesifik pemilik repo. Bila perintah gagal atau hasilnya menyimpang, segera berhenti dan lapor. |
| **Dilarang mutlak** | Perintah penghapusan apa pun (`delete`, `remove`, `destroy`, `storage rm`, semua `gsutil`), perubahan billing (`gcloud billing ...`), pembuatan berkas kunci SA (`iam service-accounts keys create`), pemberian izin IAM di luar SA `kost-web` dan `kost-ml`, pemakaian SA compute bawaan, pemasangan variabel emulator di Cloud Run, dan penulisan secret/email/nomor proyek/bucket/API key ke repo. | Tidak boleh dijalankan atau diusulkan sebagai jalan pintas pada kondisi apa pun. |

---

## Components and Interfaces

### 1. Tata Letak Berkas Sementara di Scratchpad **[turunan G1]**

Seluruh berkas sementara yang memuat nilai lingkungan proyek sungguhan, cadangan konfigurasi, salinan foto uji, dan log keluaran disimpan di luar repo pada `F:\kost-scratch\gcp-deploy\` (dengan log uji lokal di `F:\kost-scratch\log-NNN-*.txt`):

| Berkas di `F:\kost-scratch\gcp-deploy\` | Isi & Fungsi | Aturan Keamanan |
| --- | --- | --- |
| `running-env-before-a.yaml` | Hasil `gcloud run services describe kost-web` sebelum Tahap A | Tidak pernah masuk repo; hanya nama variabel yang dikutip di laporan. |
| `api-key-restrictions-backup.yaml` | Hasil `gcloud services api-keys list --format="yaml(uid,displayName,restrictions)"` sebelum Jawaban 7 | Cadangan rollback daftar 27 API; tidak memuat string API key (`get-key-string` tidak pernah dipanggil). |
| `web-env-stage-a.yaml` | Berkas `--env-vars-file` untuk deploy `kost-web` Tahap A | Diperiksa skrip otomatis bebas `*_EMULATOR_HOST`, `PORT`, dan nilai `web/.env.example`. |
| `uji-01\` | Salinan 3 objek hasil unggah kamera HP (`thumb.webp`, `large.webp`, `og.jpg`) untuk pemeriksaan `rawExif` & chunk RIFF WebP | Hanya berkas hasil olahan server yang sudah tanpa EXIF; berkas asli kamera HP yang membawa GPS disalin & dihapus sendiri oleh pemilik repo di luar repo. |
| `ml-env-stage-b.yaml` | Berkas `--env-vars-file` untuk deploy `kost-ml` Tahap B | Hanya `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION`, `GEMINI_MODEL`, `GEMINI_TIMEOUT_SECONDS`. |
| `web-env-stage-b.yaml` | Berkas `--env-vars-file` untuk deploy `kost-web` Tahap B | Sama dengan Tahap A ditambah `ML_BASE_URL` dan `ML_TIMEOUT_SECONDS`. |

### 2. Konfigurasi dan Deploy `kost-web` (`web/Dockerfile`)

- **Build container:** `web/Dockerfile` membangun `node:24.16.0-bookworm-slim` multi-tahap:
  1. `deps`: `npm ci --no-audit --no-fund` (memasang `sharp` 0.35.5 & biner Linux `libvips` di dalam build container);
  2. `builder`: `npm run build` (output standalone; mengunduh huruf Plus Jakarta Sans via `next/font/google` **[belum terverifikasi di Cloud Build]**);
  3. `runner`: menyalin `.next/standalone` dan `.next/static` (serta `public/` bila ada), menjalankan verifikasi biner `sharp ok`, lalu `USER node` dan `CMD ["node", "server.js"]`.
- **Variabel lingkungan `kost-web`:**

| Variabel | Tahap A | Tahap B | Sumber & Aturan |
| --- | --- | --- | --- |
| `PUBLIC_BASE_URL` | Wajib | Wajib | `https://kost-web-<nomor proyek>.asia-southeast2.run.app`, sama persis dengan URL Cloud Run. |
| `GOOGLE_CLOUD_PROJECT` | Wajib | Wajib | `kost-umik-susi`. |
| `FIREBASE_WEB_API_KEY` | Wajib | Wajib | Dari revisi berjalan (pengenal publik, bukan rahasia). |
| `FIREBASE_AUTH_DOMAIN` | Wajib | Wajib | Dari revisi berjalan (`kost-umik-susi.firebaseapp.com`). |
| `STORAGE_BUCKET` | Wajib | Wajib | Dari revisi berjalan (`<bucket>` privat). |
| `KOST_ADDRESS` | Wajib | Wajib | Nilai terverifikasi UMKM (Jawaban 2 **[asumsi]**); selama belum ada, pertahankan nilai contoh dan catat `public-catalog` R5.7 belum lulus. |
| `KOST_MAP_LAT`, `KOST_MAP_LNG` | Opsional | Opsional | Pasang keduanya sekaligus bila sudah diverifikasi UMKM (Jawaban 2 **[asumsi]**); kosongkan bila belum. |
| `KOST_MAPS_URL` | Opsional | Opsional | Tautan tempat resmi Google Maps (`https` ke `maps.app.goo.gl`, `maps.google.com`, atau `www.google.com/maps`, tanpa API key); bila kosong, tombol memakai pencarian koordinat. |
| `KOST_MAPS_EMBED_URL` | Opsional | Opsional | Sumber iframe sematan resmi Google Maps (*Bagikan > Sematkan peta*, `https://www.google.com/maps/embed...`, tanpa API key); bila kosong, peta memakai cadangan OpenStreetMap. |
| `WHATSAPP_NUMBER` | Opsional | Opsional | Format angka saja berawalan `62` (`^62[0-9]+$`, `public-catalog` C6) bila resmi dari UMKM (Jawaban 1 **[asumsi]**); kosongkan bila belum ada (tombol WhatsApp otomatis tersembunyi). |
| `ML_BASE_URL` | **Tidak dipasang** | Wajib | URL `run.app` `kost-ml` (`https://kost-ml-<nomor proyek>.asia-southeast2.run.app`). |
| `ML_TIMEOUT_SECONDS` | **Tidak dipasang** | Opsional (`15`) | Nilai awal `15`; disetel ulang setelah pengukuran T14 bila perlu (selalu lebih besar dari `GEMINI_TIMEOUT_SECONDS`). |
| `PORT` | **Tidak ditulis** | **Tidak ditulis** | Diisi otomatis oleh Cloud Run (`8080`). |
| `*_EMULATOR_HOST` | **Dilarang mutlak** | **Dilarang mutlak** | `kost-web` menolak mulai bila terpasang saat `K_SERVICE` terisi (`3.7`, `22.6`). |

- **Flag Cloud Run wajib `kost-web`:** `--region asia-southeast2`, `--service-account kost-web@kost-umik-susi.iam.gserviceaccount.com`, `--memory 1Gi`, `--max-instances 2` (Jawaban 8), `--env-vars-file <path>`, `--project kost-umik-susi`. Flag `--allow-unauthenticated` tidak perlu ditambahkan ulang karena `roles/run.invoker: allUsers` sudah terbukti bertahan pada deploy revisi baru (`docs/testing/deploy-pratinjau.md` 5d-4) dan diperiksa ulang lewat `get-iam-policy`.

### 3. Pembatasan `FIREBASE_WEB_API_KEY` **[turunan G2]** (Jawaban 7)

- **Keadaan awal (23 November 2026):** satu kunci `"Browser key (auto created by Firebase)"` dengan `browserKeyRestrictions` kosong (0 referrer) dan 27 API diizinkan (`docs/testing/deploy-pratinjau.md` 2h).
- **Perubahan yang dijalankan pemilik repo sendiri:**
  1. Cadangkan pembatasan saat ini ke `F:\kost-scratch\gcp-deploy\api-key-restrictions-backup.yaml` (hanya `uid`, `displayName`, `restrictions`, tanpa string kunci).
  2. Persempit daftar API yang diizinkan menjadi dua API yang dipakai Firebase Authentication di klien & `create-admin`:
     - `identitytoolkit.googleapis.com` (sign-in email/kata sandi, `sendPasswordResetEmail`, `accounts:sendOobCode`);
     - `securetoken.googleapis.com` (pertukaran/verifikasi token sesi Firebase SDK).
  3. **Pertahankan tanpa pembatasan HTTP referrer** (Jawaban 7), sehingga `npm run create-admin` di PC dan halaman `/pengelola/masuk` di HP tidak gagal karena header `Referer`.
  4. **Gerbang wajib sebelum selesai (Jawaban 7):** pemilik repo langsung menguji dari HP sungguhan: (a) masuk di `/pengelola/masuk`, (b) keluar, (c) `Lupa kata sandi?` hingga email bahasa Indonesia tiba, mengatur ulang kata sandi, dan masuk dengan kata sandi baru.
  5. Bila muncul error API diblokir dari Firebase JS SDK 13.4.0 (misalnya permintaan ke API lain seperti `firebaseinstallations.googleapis.com` **[belum terverifikasi]**), hentikan, catat nama API yang ditolak, dan kembalikan daftar API dari cadangan (atau tambahkan hanya API yang terbukti diminta) lalu uji ulang.

### 4. Konfigurasi dan Deploy `kost-ml` (`ml/Dockerfile` — Tahap B)

- **Prasyarat IAM & API (Tahap B):**
  - Aktifkan `aiplatform.googleapis.com`.
  - Buat service account `kost-ml@kost-umik-susi.iam.gserviceaccount.com` (0 kunci buatan pengguna).
  - Periksa izin `roles/aiplatform.user` lewat `gcloud iam roles describe roles/aiplatform.user` sebelum pemilik repo melakukan binding tingkat proyek; pastikan SA `kost-ml` **tidak** memiliki `roles/datastore.user`, `roles/storage.*`, atau `roles/firebaseauth.*`.
- **Build container:** `ml/Dockerfile` berbasis `python:3.12.16-slim-trixie`, memasang hanya `ml/requirements.txt` (`==`), menyalin `app/` dan `artifacts/` (termasuk artefak model klasifikasi final spec 10), berjalan sebagai user `10001:10001`, menjalankan `sh -c "exec python -m uvicorn app.main:app --host 0.0.0.0 --port \"$PORT\" --log-config app/uvicorn_log.json --no-access-log"`.
- **Flag Cloud Run wajib `kost-ml`:** `--region asia-southeast2`, `--service-account kost-ml@kost-umik-susi.iam.gserviceaccount.com`, `--no-allow-unauthenticated`, `--max-instances 2` (Jawaban 8, T7), `--env-vars-file F:\kost-scratch\gcp-deploy\ml-env-stage-b.yaml`, `--project kost-umik-susi`.
- **IAM layanan `kost-ml`:** pemilik repo memberi `roles/run.invoker` pada layanan `kost-ml` **hanya** kepada `serviceAccount:kost-web@kost-umik-susi.iam.gserviceaccount.com`.
- **Variabel lingkungan `kost-ml`:** `GOOGLE_CLOUD_PROJECT=kost-umik-susi`, `GOOGLE_CLOUD_LOCATION` (sesuai keputusan Andi di spec 11), `GEMINI_MODEL` (sesuai keputusan Andi di spec 11), `GEMINI_TIMEOUT_SECONDS=10` (nilai awal sebelum pengukuran T14).

### 5. Kebijakan TTL Firestore `chatVisitorQuotas.expiresAt` (Tahap B, Jawaban 5)

- Koleksi `chatVisitorQuotas` sudah menyimpan field Timestamp `expiresAt` (`web/lib/server/chat-quota.ts`, T49).
- Aktivasi dilakukan **di Tahap B bersamaan dengan deploy chatbot**, dijalankan **oleh pemilik repo sendiri** karena TTL menghapus dokumen kadaluarsa secara otomatis (`CLAUDE.md` bagian 12).
- Sebelum eksekusi, sintaks flag `gcloud firestore fields ttls update --help` diperiksa dulu **[belum terverifikasi]**.

### 6. Pembaruan `docs/panduan-pengelola.md` Saat Deploy **[turunan G6]** (Jawaban 10)

- Saat situs resmi `kost-web` aktif dan siap diserahkan, seluruh kemunculan `[alamat situs]` di `docs/panduan-pengelola.md` boleh diganti dengan URL resmi `https://kost-web-<nomor proyek>.asia-southeast2.run.app` di repo.
- Karena `web/tests/manager-guide.test.ts` saat ini menolak semua pola `https://` dan `run.app`, commit pengisian URL tersebut di Task A10 **wajib sekaligus memperbarui `web/tests/manager-guide.test.ts`** agar:
  - memastikan tidak ada lagi `[alamat situs]` tersisa;
  - hanya mengizinkan URL resmi `kost-web` (`https://kost-web-<nomor proyek>.asia-southeast2.run.app`) dan menolak URL asing lainnya;
  - tetap menolak email (`@`), nomor HP (`08...`/`628...`), dan contoh `Rp600`.
- Pada tahap design/tasks sekarang, `docs/panduan-pengelola.md` tetap memakai `[alamat situs]` dan `web/tests/manager-guide.test.ts` tidak diubah.

---

## Data Models

Tidak ada koleksi Firestore, field dokumen, atau endpoint kontrak API baru pada spec `gcp-deployment`. Yang dikelola pada proyek sungguhan:

| Objek Data di `kost-umik-susi` | Keadaan Saat Ini | Aksi di Spec 12 |
| --- | --- | --- |
| `rooms/CONTOH-01` | Bentuk fasilitas lama (`Kasur`, `Lemari`, `Meja belajar`), aktif, `verified`, `dataSource: simulated`, `statusSource: simulated`, harga Rp750.000 | **Tahap A (A5):** dimigrasi lewat `npm run migrate-facilities` menjadi `facilities: ["bed", "wardrobe", "desk"]`, `otherFacilities: []`, dan `updatedAt` baru. **Tahap A (A9):** dinonaktifkan sesudah data kamar asli UMKM dimasukkan (Jawaban 4). |
| `rooms/UJI-01` | Belum ada | **Tahap A (A7):** dibuat sebagai draf (harga Rp800.000, tidak pernah diverifikasi) untuk uji unggah foto kamera HP asli tanpa GPS, lalu dinonaktifkan di akhir A7 (foto tidak dihapus). |
| `rooms/<kode asli UMKM>` | Belum ada | **Tahap A (A9):** dimasukkan pengelola lewat panel HP sesudah data & foto resmi UMKM siap (harga bukan Rp600 ribu kecuali benar tarif resmi terkonfirmasi). |
| `whatsappClickDays/{YYYY-MM-DD}` | Kosong / belum terisi | **Tahap A (A8):** terisi otomatis saat uji klik tombol WhatsApp pengunjung tanpa sesi di HP; klik dari sesi pengelola tidak dihitung. |
| `chatVisitorQuotas/{visitorId}` | Kosong (chatbot belum aktif di Tahap A) | **Tahap B (B3 & B8–B9):** kebijakan TTL Firestore diaktifkan pada field `expiresAt` bersamaan dengan deploy chatbot (Jawaban 5). |

---

## Correctness Properties

| No | Sifat |
| --- | --- |
| **CP1** | **Keselamatan Kredensial & Konteks.** Tidak ada perintah ke proyek sungguhan yang dijalankan sebelum `GOOGLE_APPLICATION_CREDENTIALS` terbukti kosong, `gcloud config list` menunjuk `kost-umik-susi` & akun pemilik, ADC bertipe `authorized_user`, `web/.env.local` tidak aktif (untuk skrip admin), dan `gcloud meta list-files-for-upload .` bebas berkas sensitif (R1.1, R1.2). |
| **CP2** | **Zero-Secret & Zero-Key.** Service account `kost-web` dan `kost-ml` memiliki 0 kunci buatan pengguna; tidak ada variabel emulator di Cloud Run; tidak ada email, kata sandi, nomor proyek, nama bucket, string API key, cookie, atau isi pesan pengguna di repo maupun log Cloud Run (R1.5, R1.7, R2.3, R3.2, R4.1, R5.5). |
| **CP3** | **Batas Privasi & Otorisasi.** URL langsung bucket foto ditolak 401/403 (5.8); `/pengelola` dengan cookie palsu dialihkan 307 ke `/pengelola/masuk` (8.14); foto kamar draf tanpa cookie ditolak 404; foto kamera HP tersimpan tanpa EXIF/GPS di ketiga objek; dan (Tahap B) `kost-ml` menolak semua panggilan tanpa ID token dengan 401/403 (4.7, 19.8) (R2.2, R4.3, R5.1, R5.2). |
| **CP4** | **Kesegaran & Dekopling Layanan.** Perubahan harga/status di panel langsung tampil di `/`, `/kamar/{code}`, `og:description`, dan `/pengelola` tanpa build ulang termasuk lintas instans (17.6); katalog, panel, dashboard, dan tombol WhatsApp tetap bekerja saat `ML_BASE_URL` kosong (Tahap A) maupun saat `kost-ml`/Gemini tidak terjangkau (Tahap B) (R3.3, R4.6, R5.3). |
| **CP5** | **Reversibilitas Tanpa Hapus.** Setiap perubahan pada proyek sungguhan (pembatasan API key, deploy revisi `kost-web`, deploy revisi `kost-ml`, dan aktivasi TTL `chatVisitorQuotas`) memiliki langkah kembali yang tertulis lengkap dan tidak menghapus revisi, dokumen, objek Storage, maupun kunci (R1.5, R2.5, R3.5). |
| **CP6** | **Kejujuran Bukti.** Setiap kriteria `[nyata]` atau `[belum terverifikasi]` hanya ditandai `lulus` di berkas bukti sesudah benar-benar dijalankan dan diamati hasilnya; catatan demo PIC UMKM terpisah dari uji internal tim; seluruh test penjaga repo tetap lulus (R6.1–R6.4). |

---

## Error Handling

| Skenario Kegagalan | Reaksi Wajib | Cara Kembali (Tanpa Menghapus Apa Pun) |
| --- | --- | --- |
| Pemeriksaan awal (A1 / B1) gagal (`GOOGLE_APPLICATION_CREDENTIALS` terisi, proyek/akun salah, ADC bukan `authorized_user`, `web/.env.local` ada, atau berkas sensitif masuk daftar unggahan) | Berhenti total sebelum menjalankan perintah GCP apa pun dan laporkan penyebabnya. | Tidak ada perubahan di GCP; perbaiki kondisi lokal lebih dulu. |
| Pembatasan API key web (A3) memutus masuk atau lupa kata sandi di HP | Berhenti, catat pesan error / API yang ditolak. | Pemilik repo mengembalikan daftar API dari cadangan `F:\kost-scratch\gcp-deploy\api-key-restrictions-backup.yaml` lewat Console atau `gcloud services api-keys update`, lalu uji ulang login & reset HP. |
| Cloud Build `kost-web` gagal (misalnya `next/font/google` gagal mengunduh huruf atau uji `sharp ok` gagal) | Berhenti, simpan log build, laporkan error aktual. Tidak mengganti huruf ke fallback sistem diam-diam. | Revisi Cloud Run berjalan tidak berubah (100% trafik tetap di revisi lama). |
| Revisi baru `kost-web` gagal pada pemeriksaan pasca-deploy (`/health`, `/`, `/kamar/CONTOH-01`, `/pengelola` bukan 307, atau muncul `ConfigError` / WARNING+) | Berhenti dan laporkan keluaran pemeriksaan & log. | Setelah persetujuan pemilik repo, jalankan `gcloud run services update-traffic kost-web --region asia-southeast2 --to-revisions <revisi-sebelumnya>=100 --project kost-umik-susi`. Revisi baru dibiarkan dengan 0% trafik. **Catatan:** bila rollback dilakukan sesudah A5 (`migrate-facilities`) kembali ke revisi `00001-kl2`, label fasilitas `CONTOH-01` tampil sebagai kunci mentah sampai revisi baru dipakai lagi; kembali ke `00002-wql` aman karena sudah memuat K9. |
| `migrate-facilities` (A5) mencetak rencana tak terduga, konflik, gagal sebagian, atau keluar dengan crash libuv `0xC0000409` | Bila dry-run tak sesuai, berhenti sebelum `"ya"`. Bila terjadi saat tulis, laporkan kode keluar & hasil aktual apa adanya (jangan menebak). | Dry-run tidak menulis apa pun. Bila tulis gagal sebagian, jalankan dry-run ulang untuk melihat status dokumen; kamar yang sudah bermigrasi otomatis dilewati. |
| Error izin IAM baru (misalnya `serviceusage` atau Vertex AI) saat A4, B2, B4, atau B8 | Berhenti seketika dan laporkan pesan error persisnya; **dilarang menebak peran tambahan**. | Diskusikan dengan pemilik repo; bila terjadi di Tahap B, `kost-web` Tahap A tetap aman melayani trafik. |
| Cloud Build / deploy `kost-ml` (B4) gagal atau `kost-web` Tahap B gagal menghubungi `kost-ml` / Gemini | Berhenti, catat log dan perilaku fallback (200 cadangan). | Untuk `kost-ml` perdana gagal: `ML_BASE_URL` belum dipasang di `kost-web`, jadi layanan publik tidak terdampak. Untuk `kost-web` Tahap B bermasalah: alihkan trafik `kost-web` kembali ke revisi Tahap A (`update-traffic ... --to-revisions <revisi-tahap-a>=100`) tanpa menghapus revisi Tahap B. |
| Kebijakan TTL `chatVisitorQuotas` (B3) bermasalah atau salah field | Berhenti dan laporkan keluaran `ttls describe`. | Pemilik repo menjalankan `gcloud firestore fields ttls update expiresAt --collection-group=chatVisitorQuotas --disable-ttl --project kost-umik-susi`. |

---

## Testing Strategy

### 1. Gerbang Lokal Wajib Sebelum Setiap Deploy
- Sebelum Tahap A (Task A1): `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` di `F:\github repo\capstone-asah\web` pada commit `HEAD = origin/main` yang bersih, dengan log tersimpan di `F:\kost-scratch\`.
- Sebelum Tahap B (Task B1): gerbang `web` di atas + `ml/.venv/Scripts/pytest.exe -v` di `ml` (termasuk test model klasifikasi spec 10 dan chatbot tiruan spec 11).

### 2. Pengujian Nyata Tahap A (`kost-web` Tanpa Chatbot)
- **Keamanan & Autentikasi:**
  - Verifikasi baca-saja Firestore Native + `firestore.rules`, bucket UBLA + PAP + tanpa `allUsers`, budget alert, 0 kunci SA `kost-web`, IAM proyek & layanan (R2.1, R2.3).
  - Uji `curl` URL langsung objek bucket → 401/403 (`5.8`), `/pengelola` dengan cookie palsu → 307 `/pengelola/masuk` (`8.14`).
  - Uji HP sesudah pembatasan API key web (Jawaban 7): masuk, keluar (`8a.2`), lupa kata sandi email bahasa Indonesia (`admin-auth` R3.8, `8a.3`), masuk dengan kata sandi baru.
- **Build & Runtime `kost-web`:**
  - Log Cloud Build membuktikan `next/font/google` mengunduh Plus Jakarta Sans tanpa error, `sharp ok`, berkas statis tersalin, daftar unggahan bersih (`2.8`, `2.9`, `20.1`, `20.3`, `20.7`).
  - `gcloud run services describe` + `logging read` membuktikan SA `kost-web`, `1Gi`, `maxScale: 2`, tanpa variabel emulator, `K_SERVICE` terisi (`3.7`, `22.6`), 0 `ConfigError`.
- **Migrasi Fasilitas (`room-management` R11.7):**
  - Dry-run `"tidak"` → tulis `"ya"` → dry-run ketiga 0 perubahan → `curl /kamar/CONTOH-01` menampilkan label fasilitas (`Kasur, Lemari, Meja belajar`); catat kemunculan crash `0xC0000409` di Node 24.16.0.
- **Foto Kamera HP, Multipart Node 24.16.0, dan Memori 1 GiB **[turunan G3]**:**
  - Buat draf `UJI-01` (Rp800.000, bukan Rp600 ribu, tidak diverifikasi); cek `curl /kamar/UJI-01` → 404.
  - Foto asli kamera HP dengan lokasi menyala (tanpa orang/dokumen), salin via kabel ke luar repo, cek `rawExif` harus `hasGps: true`, lalu pemilik hapus salinan asli.
  - Unggah foto yang sama dari HP ke `UJI-01` → `"Foto tersimpan."` dan tampil tegak (membuktikan multipart Node 24.16.0 di Cloud Run).
  - Salin 3 objek (`thumb.webp`, `large.webp`, `og.jpg`) dari bucket ke `F:\kost-scratch\gcp-deploy\uji-01\`: cek ukuran maksimal (480, 1280, 1200×630), tegak, dan **tanpa EXIF/GPS** (`rawExif` + pencarian chunk `EXIF` RIFF); cek `curl /foto/UJI-01/<photoId>/large.webp` tanpa cookie → 404.
  - Untuk kriteria `11.21` (olah foto mendekati 5 MB di memori 1 GiB) dan catatan lapisan depan Cloud Run untuk `413 Connection: close` (G3, diterima pemilik repo 27 November 2026): uji langsung route unggah memakai berkas buatan ~4,5 MB (puncak memori 1 GiB tanpa resize klien) dan >5 MB (perilaku lapisan depan Cloud Run serta status `413 Connection: close`), keduanya **tanpa GPS dan tanpa isi pribadi**. Bila tersedia iPhone / HP lama, catat hasil HEIC & `imageOrientation`; bila tidak, pertahankan **[belum terverifikasi]**.
  - Nonaktifkan `UJI-01` di akhir uji (foto tidak dihapus).
- **Kesegaran Lintas Instans **[turunan G4]**, Katalog Publik HP, & Pemantauan Memori:**
  - Ubah harga & status `CONTOH-01` di panel HP; pastikan `/`, `/kamar/CONTOH-01`, `og:description`, dan `/pengelola` langsung memperbarui tanpa build ulang. Untuk `17.6` (lintas instans pada `--max-instances 2`), kirim dua permintaan serentak dan periksa `instanceId` di log Cloud Run untuk memastikan tidak ada cache lintas instans yang basi (bila Cloud Run hanya menyalakan 1 instans, catat apa adanya sebagai `lulus sebagian`).
  - Uji katalog publik di HP: tombol WhatsApp & `Tanya pengelola` (`public-catalog` R3.8 bila `WHATSAPP_NUMBER` UMKM sudah terisi), perilaku `sendBeacon` saat pindah ke WhatsApp & perbandingan klik pengunjung vs sesi pengelola di `Paling banyak ditanyakan`, pindai QR Code 192 px dengan kamera HP (`public-catalog` R4.8), alamat teks + `Tampilkan peta` OSM + tautan Google Maps (`public-catalog` R5.7 bila data UMKM sudah terisi), dan pratinjau tautan WhatsApp.
  - Cek grafik memori 1 GiB Cloud Run (`MaxListenersExceededWarning`, perkiraan `.next/server/route-cache/`) dan periksa `gcloud logging read` bebas cookie, token, email, nomor HP pribadi, atau secret (`2.11`).

### 3. Pengujian Nyata Tahap B (`kost-ml` & Chatbot — Setelah Spec 11)
- Verifikasi Cloud Build `ml/Dockerfile` (`2.9`, `20.1`, `20.2`, `20.4`, `20.5`), SA `kost-ml` 0 kunci & 0 akses Firestore/Storage (`20.8`), `get-iam-policy` tanpa `allUsers` & hanya `kost-web` sebagai `roles/run.invoker`.
- Uji `curl` tanpa ID token ke `/health`, `/docs`, `/classify`, `/chat` `kost-ml` → 401/403 (`4.7`, `19.8`).
- Bukti `uvicorn` sebagai PID 1 & berhenti rapi saat `SIGTERM` dari log Cloud Run `kost-ml` saat skala turun atau ganti revisi **[turunan G5]**.
- Verifikasi `gcloud firestore fields ttls list` menunjukkan `chatVisitorQuotas.expiresAt` aktif (Jawaban 5).
- Uji `kost-web` → `kost-ml` dengan ID token metadata server (`14.13`), `POST /api/chat/warmup` saat `kost-ml` dingin 0 instans (`14.14`, T52), panggilan Gemini sungguhan di Vertex AI sesudah persetujuan tertulis pemilik repo (`T63`, `model-service-chatbot` R3.7), pengukuran cold start `kost-ml` & durasi Gemini (`14.17`, T14), fallback timeout berjenjang (`14.15`), dan uji widget chat di HP 360 px + cek log bebas isi pesan pengguna.

### 4. Demo UMKM & Penutupan Bukti **[turunan G7]**
- Hasil ditulis ke `docs/testing/gcp-deployment.md` dalam tiga bagian terpisah: **Bagian A (Tahap A — `kost-web`)**, **Bagian B (Tahap B — `kost-ml` & Chatbot)**, dan **Bagian C (Demo Bersama PIC/Pengelola UMKM)** — catatan demo UMKM tidak dicampur dengan hasil uji internal tim (`docs/project-plan.md` baris 55 & 136).
- Berkas bukti `docs/testing/project-foundation-bukti.md`, `docs/testing/admin-auth.md`, `docs/testing/room-management.md`, dan `docs/testing/public-catalog.md` hanya diperbarui untuk kriteria yang benar-benar terbukti.
- Penjaga repo (`web/tests/evidence-map.test.ts`, `web/tests/repo-secrets.test.ts`, `web/tests/manager-guide.test.ts`, dan `pytest`) dijalankan dan wajib lulus.

---

## Design Decisions

### Ditetapkan Pemilik Repo (25–27 November 2026)

Seluruh Jawaban 1–10 pada `requirements.md` (25 November 2026):
- Jawaban 1–2: nomor WhatsApp, alamat, dan titik peta menunggu UMKM (tetap **[asumsi]**).
- Jawaban 3: pengelola UMKM dibuatkan akun sendiri dengan emailnya; akun pemilik repo tetap untuk pengujian, nasibnya diputuskan saat serah terima.
- Jawaban 4: `CONTOH-01` dinonaktifkan setelah kamar asli UMKM dimasukkan.
- Jawaban 5: TTL `chatVisitorQuotas.expiresAt` diaktifkan bersamaan dengan deploy chatbot (Tahap B).
- Jawaban 6: `roles/firebaseauth.admin` dipertahankan untuk MVP; risikonya tercatat.
- Jawaban 7: daftar API `FIREBASE_WEB_API_KEY` dipersempit ke yang dipakai login saja, tanpa pembatasan referrer; wajib diuji masuk & lupa kata sandi di HP sebelum selesai.
- Jawaban 8: `--max-instances 2` untuk `kost-web` dan `kost-ml`.
- Jawaban 9: `design.md` dan `tasks.md` ditulis lengkap dan dibagi Tahap A (`kost-web` tanpa chatbot, `migrate-facilities`, uji HP) dan Tahap B (`kost-ml` dan chatbot, bergantung spec 11); eksekusi keduanya menunggu keputusan pemilik repo.
- Jawaban 10: `[alamat situs]` di `docs/panduan-pengelola.md` boleh ditulis di repo saat deploy.

Persetujuan design dan tasks (27 November 2026):
- `design.md` dan `tasks.md` spec `gcp-deployment` disetujui.
- Seluruh rincian turunan **G1–G8 diterima**, termasuk **G3** (uji langsung route unggah dengan berkas buatan ~4,5 MB dan >5 MB, tanpa GPS dan tanpa isi pribadi).
- Eksekusi Tahap A belum dimulai: menunggu data UMKM (nomor WhatsApp, alamat, titik peta, email pengelola, data kamar) dan keputusan pemilik repo. Tahap B tetap terkunci sampai spec 10 dan 11 selesai.

### Rincian Turunan (Diterima Pemilik Repo, 27 November 2026)

| No | Rincian **[turunan]** | Untuk |
| --- | --- | --- |
| **G1** | Semua berkas sementara deploy (YAML env, cadangan pembatasan API key, salinan 3 objek foto `uji-01`) ditempatkan di `F:\kost-scratch\gcp-deploy\`, terpisah dari repo. | R1.7 |
| **G2** | Penyempitan daftar API `FIREBASE_WEB_API_KEY` dimulai dengan dua API minimum (`identitytoolkit.googleapis.com` dan `securetoken.googleapis.com`) tanpa pembatasan referrer, dengan cadangan daftar 27 API sebelumnya di scratchpad sebelum diubah. | R2.5, Jawaban 7 |
| **G3** | Pembuktian `11.21` (foto mendekati 5 MB di memori 1 GiB) dan lapisan depan `413 Connection: close` dipisahkan dari uji kamera HP (yang sudah di-resize browser): dilakukan lewat uji langsung route unggah memakai berkas buatan ~4,5 MB dan >5 MB, **tanpa GPS dan tanpa isi pribadi** (diterima pemilik repo, 27 November 2026). | R5.2, `11.21` |
| **G4** | Verifikasi lintas instans `17.6` pada `--max-instances 2` dicek dengan permintaan serentak dan inspeksi `instanceId` di log Cloud Run; bila skala tetap 1 instans, status dicatat jujur `lulus sebagian`. | R5.3, `17.6` |
| **G5** | Pembuktian `uvicorn` PID 1 dan berhenti rapi saat `SIGTERM` diambil dari log Cloud Run `kost-ml` saat instans skala turun ke 0 atau saat pergantian revisi (mencari `Shutting down` / `Finished server process` tanpa penghentian paksa). | R4.4 |
| **G6** | Saat `[alamat situs]` di `docs/panduan-pengelola.md` diganti URL resmi `kost-web` pada Task A10 (Jawaban 10), `web/tests/manager-guide.test.ts` diperbarui pada commit yang sama agar mengizinkan URL resmi `kost-web` saja sambil tetap menolak URL asing, email, nomor HP, dan `Rp600`. | R6.4, R6.5, Jawaban 10 |
| **G7** | Berkas bukti `docs/testing/gcp-deployment.md` dibagi tiga bagian (`Bagian A: Tahap A`, `Bagian B: Tahap B`, `Bagian C: Demo Bersama UMKM`) agar masukan PIC terpisah jelas dari uji internal tim. | R6.1, R6.2 |
| **G8** | Akun pemilik repo di Firebase Auth tetap aktif selama Tahap A & B untuk pengujian teknis; akun pengelola UMKM dibuat dengan `npm run create-admin` memakai email UMKM pada Task A9, dan keputusan terhadap akun pemilik diambil saat serah terima. | R2.4, Jawaban 3 |

### Dependensi Baru

Tidak ada dependensi npm maupun Python baru di spec `gcp-deployment`. (Kebutuhan paket `scikit-learn` dan `google-genai` adalah keputusan spec 10 & 11 yang masih ditahan menunggu Andi.)

---

## Risks and Open Verification

- **[belum terverifikasi] API tambahan Firebase JS SDK 13.4.0 saat daftar API kunci web dipersempit:** mempersempit ke `identitytoolkit.googleapis.com` dan `securetoken.googleapis.com` bisa ditolak bila SDK klien memanggil API lain (misalnya `firebaseinstallations.googleapis.com` untuk heartbeat). Cadangan daftar 27 API dan uji wajib masuk + lupa kata sandi HP (Jawaban 7) menjadi pengaman utamanya.
- **[belum terverifikasi] Build Cloud Build dengan `next/font/google`:** unduhan huruf Plus Jakarta Sans saat `npm run build` di lingkungan Cloud Build baru terbukti di Task A4.
- **Risiko `roles/firebaseauth.admin` (diterima untuk MVP, Jawaban 6):** peran 16 izin lebih luas dari 3 izin yang dipakai kode (`createSessionCookie`, `verifySessionCookie`, `revokeRefreshTokens`). Penangkalnya di kode: `web/tests/cross-service.test.ts` dan `web/tests/no-sign-up.test.ts`.
- **Crash libuv `0xC0000409` saat keluar proses Node:** muncul pada `create-admin` 23 November 2026 di Node 24.11.1; PC kini memakai Node 24.16.0 dan tetap dipantau serta dicatat apa adanya pada A5 dan A9.
- **[belum terverifikasi] Lapisan depan Cloud Run untuk body >5 MB & `413 Connection: close` di browser HP**, tren memori 1 GiB akibat `MaxListenersExceededWarning` dan `.next/server/route-cache/`, serta perilaku HEIC di iPhone dan `imageOrientation` di HP lama.
- **Data UMKM masih terbuka (Jawaban 1–3):** selama `WHATSAPP_NUMBER`, `KOST_ADDRESS`, `KOST_MAP_LAT`, `KOST_MAP_LNG`, dan email pengelola belum diberikan UMKM, Tahap A tetap dapat memverifikasi seluruh fungsi inti `kost-web`, sementara kriteria `public-catalog` R3.8 & R5.7 serta Task A9–A10 menunggu data resmi.
- **Ketergantungan penuh Tahap B pada spec 10 & 11:** `roles/aiplatform.user`, pilihan `GEMINI_MODEL` & `GOOGLE_CLOUD_LOCATION` (T63), pengukuran cold start & durasi Gemini (T14), perilaku warmup 3 detik (T52), dan sintaks `gcloud firestore fields ttls update` tetap **[belum terverifikasi]** sampai spec 10 & 11 selesai dan disetujui.
