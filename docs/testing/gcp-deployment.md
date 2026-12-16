# Catatan Uji — `gcp-deployment` (Spec 12)

Catatan bukti eksekusi nyata dan verifikasi lokal spec 12 (`gcp-deployment`), disusun terpisah menjadi tiga bagian sesuai `design.md` (`G7`): **Bagian A (Tahap A — `kost-web` tanpa chatbot)**, **Bagian B (Tahap B — `kost-ml` & chatbot)**, dan **Bagian C (Demo bersama PIC/pengelola UMKM)**.

Aturan keamanan dokumen (`CLAUDE.md` bagian 12, `design.md` CP2): berkas ini tidak memuat email, kata sandi, nomor proyek, nama bucket, string API key, nomor WhatsApp, alamat resmi, maupun koordinat peta.

---

## Bagian A — Tahap A (`kost-web` Tanpa Chatbot)

Eksekusi Tahap A dimulai pada **30 November 2026** atas keputusan pemilik repo. Task A1–A8 memakai `CONTOH-01` dan tidak menunggu data kamar UMKM; pemasukan data kamar asli dilakukan pengelola sendiri lewat panel pada Task A9.

### Task A1 — Pemeriksaan awal wajib, gerbang lokal `web`, dan verifikasi daftar unggahan Cloud Build (30 November 2026)

- **Commit acuan saat pengujian:** `f87b39544a1bd8d034d93d8bc47292ed2dfb8137` (`HEAD == origin/main`, working tree bersih sebelum pencatatan dokumen).
- **Lingkungan kerja:** Windows 11, Node.js `v24.16.0`, Google Cloud SDK `594.0.1` (`core 2026.11.21`, `bq 2.1.42`, `gcloud-crc32c 1.0.0`, `gsutil 5.38`), Firebase Emulator Suite lokal.
- **Penyimpangan berizin dari `tasks.md` (pemilik repo, 30 November 2026):**
  - Pada `tasks.md` baris 7 dan Task A1, pemindahan `web\.env.local` ditetapkan untuk dijalankan pemilik repo sendiri. Atas izin tertulis pemilik repo pada 30 November 2026, **asisten** memindahkan `web\.env.local` ke `F:\kost-scratch\env-umkm\.env.local` (folder dibuat bila belum ada) tanpa menghapus, membuka, atau mencetak isinya.
  - Verifikasi langsung sesudah pemindahan: `Test-Path web\.env.local` = `False` dan `Test-Path F:\kost-scratch\env-umkm\.env.local` = `True`.
- **Cakupan perintah Google Cloud:** hanya perintah baca-saja/lokal yang disetujui tertulis oleh pemilik repo (`gcloud config list`, `gcloud --version`, dan `gcloud meta list-files-for-upload .` dari folder `web`). Tidak ada perintah mutasi ke proyek `kost-umik-susi` yang dijalankan pada Task A1.

#### Hasil Pemeriksaan Task A1

| No | Pemeriksaan (`tasks.md` Task A1) | Hasil Aktual | Bukti / Log (`F:\kost-scratch\`) | Status |
| --- | --- | --- | --- | --- |
| 1 | Pemindahan `web\.env.local` (penyimpangan berizin) | Dipindahkan ke `F:\kost-scratch\env-umkm\.env.local`; `Test-Path web\.env.local` = `False`, tujuan = `True` | Verifikasi langsung PowerShell | Lulus |
| 2 | `GOOGLE_APPLICATION_CREDENTIALS` | Tercetak `"Kosong. Boleh lanjut."` | Verifikasi langsung PowerShell | Lulus |
| 3 | `gcloud config list` | Konfigurasi aktif `[default]`, `project = kost-umik-susi`, `account` = akun pemilik proyek (email tidak dicatat di repo), `run.region = asia-southeast2` | Verifikasi langsung `gcloud config list` | Lulus |
| 4 | Field `type` ADC (tanpa mencetak isi berkas) | `authorized_user` | Verifikasi langsung field `.type` | Lulus |
| 5 | Folder scratchpad, versi alat, dan status git | `F:\kost-scratch\gcp-deploy` tersedia; `node` `v24.16.0`; `gcloud` `594.0.1`; `HEAD == origin/main` (`f87b395`); `git status --short` kosong; `Test-Path web\.env.local` = `False` | Verifikasi langsung PowerShell | Lulus |
| 6 | Gerbang `web`: `npx tsc --noEmit` | `EXIT=0` (0 error) | `log-464-a1-tsc.txt` | Lulus |
| 7 | Gerbang `web`: `npm run lint` | `EXIT=0` (0 error) | `log-465-a1-lint.txt` | Lulus |
| 8 | Gerbang `web`: `npm run test:all` | `EXIT=0` — unit **65 berkas / 1104 lulus** (7,35 dtk) + emulator **38 berkas / 640 lulus** (213,18 dtk); tanpa crash `0xC0000409` | `log-466-a1-test-all.txt` | Lulus |
| 9 | Gerbang `web`: `npm run test:e2e` | `EXIT=0` — build standalone + Playwright 360 px **213 lulus** (4,9 menit); tanpa crash `0xC0000409` | `log-467-a1-test-e2e.txt` | Lulus |
| 10 | `gcloud meta list-files-for-upload .` (dari folder `web`) | `EXIT=0`, **291 berkas**; berkas `.env*` yang ikut hanya `.env.example` (0 `.env`/`.env.local`); **0 berkas terlarang** (`node_modules`, `.next`, `test-results`, `playwright-report`, `blob-report`, `*.pem`, `*.key`, `*key.json`, `service-account*.json`, `credentials*.json`) | `gcp-deploy\a1-upload-list.txt` | Lulus |

- **Pemantauan crash `0xC0000409`:** tidak muncul pada seluruh gerbang lokal (`tsc`, `lint`, `test:all`, `test:e2e`) di Node.js `v24.16.0`.
- **Titik berhenti:** Task A1 selesai; eksekusi berhenti sebelum Task A2 menunggu persetujuan tertulis pemilik repo untuk perintah baca-saja Task A2.

### Task A2 — Verifikasi baca-saja prasyarat proyek, keamanan IAM, revisi berjalan, dan cadangan pembatasan API key (30 November 2026)

- **Cakupan perintah:** hanya perintah baca-saja pada Task A2 langkah 1–7 ditambah `gcloud billing accounts list` (disetujui tertulis oleh pemilik repo, 30 November 2026). Tidak ada perubahan pada proyek `kost-umik-susi`.
- **Penyimpangan berizin dari `tasks.md` (pemilik repo, 30 November 2026):**
  - Dua pemeriksaan Console Firebase Authentication (*Enable create (sign-up)* mati dan template reset kata sandi berbahasa Indonesia) dicoba asisten melalui satu kali permintaan `GET` baca-saja ke `https://identitytoolkit.googleapis.com/admin/v2/projects/kost-umik-susi/config` memakai token akses dari `gcloud` di variabel memori tanpa pernah mencetak, menyimpan, atau mencatat token tersebut. Kedua field terbaca jelas dan terkonfirmasi pada percobaan tunggal tersebut.
- **Target rollback yang dicatat:** revisi `kost-web-00002-wql` (melayani 100% trafik).
- **Berkas cadangan (hanya di `F:\kost-scratch\gcp-deploy\`, tidak pernah di-commit):** `running-env-before-a.yaml` dan `api-key-restrictions-backup.yaml` (beserta keluaran mentah baca-saja lainnya di folder yang sama; token tidak pernah ditulis ke disk).

#### Hasil Pemeriksaan Task A2

| No | Pemeriksaan (`tasks.md` Task A2) | Hasil Aktual | Kriteria Lulus & Status |
| --- | --- | --- | --- |
| 1 | Firestore `(default)` (`gcloud firestore databases describe`) | `locationId = asia-southeast2`, `type = FIRESTORE_NATIVE`, `deleteProtectionState = DELETE_PROTECTION_ENABLED`. Rules tolak-semua terkonfirmasi sebelumnya pada task 23 (`docs/testing/project-foundation-bukti.md`) dan tidak diubah. | `asia-southeast2`, `FIRESTORE_NATIVE` — **Lulus** |
| 2 | Revisi berjalan `kost-web` & cadangan env (`gcloud run services describe`) | `latestReadyRevisionName = kost-web-00002-wql` (100% trafik). `running-env-before-a.yaml` tersimpan di scratchpad dengan tepat 6 nama variabel (`PUBLIC_BASE_URL`, `GOOGLE_CLOUD_PROJECT`, `FIREBASE_WEB_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `STORAGE_BUCKET`, `KOST_ADDRESS`), 0 variabel emulator. | Target rollback dicatat, cadangan tersimpan tanpa nilai dicetak — **Lulus** |
| 3 | Bucket foto privat (`gcloud storage buckets describe` & `get-iam-policy`) | `location = ASIA-SOUTHEAST2`, `uniform_bucket_level_access = True`, `public_access_prevention = enforced`. IAM: `roles/storage.objectUser` untuk `serviceAccount:kost-web@kost-umik-susi.iam.gserviceaccount.com` + peran bawaan legacy `projectOwner`/`projectEditor`/`projectViewer`; **tidak ada `allUsers`** maupun `allAuthenticatedUsers`. | `ASIA-SOUTHEAST2`, UBLA aktif, PAP `enforced`, `objectUser` untuk `kost-web`, 0 akses publik — **Lulus** |
| 4 | Service account `kost-web`, kunci buatan pengguna, & IAM proyek | SA `kost-web@kost-umik-susi.iam.gserviceaccount.com` (`displayName = kost-web`) aktif; `--managed-by=user` = **0 kunci**; peran IAM proyek tepat **`roles/datastore.user`** dan **`roles/firebaseauth.admin`** (risiko peran luas `firebaseauth.admin` tetap dicatat sesuai Jawaban 6). | Aktif, 0 kunci buatan pengguna, peran tepat 2 — **Lulus** |
| 5 | Kebijakan IAM layanan `kost-web` (`gcloud run services get-iam-policy`) | Tepat satu binding: **`roles/run.invoker: allUsers`**. | Publik `allUsers` tanpa peran tak terduga — **Lulus** |
| 6 | Cadangan pembatasan API key web (`gcloud services api-keys list`) | `EXIT=0` (`apikeys.googleapis.com` aktif). `api-key-restrictions-backup.yaml` tersimpan (1.348 byte), terverifikasi **tanpa string API key**. 1 kunci (`Browser key (auto created by Firebase)`), objek `browserKeyRestrictions` tanpa `allowedReferrers` (0 referrer), **27 `apiTargets`** termasuk `identitytoolkit.googleapis.com` dan `securetoken.googleapis.com`. | API aktif, cadangan ada & bebas string kunci — **Lulus** |
| 7 | Budget alert (`gcloud billing accounts list` & `gcloud billing budgets list`) | Pada 1 billing account aktif (`OPEN=True`): budget **`budget-umik-susi`** aktif, plafon `IDR 100.000`, ambang **`50%`, `90%`, `100%`**, dan perbandingan lokal di scratchpad memastikan filter proyeknya menargetkan `kost-umik-susi` (`True`). | Budget aktif dengan ambang 50%, 90%, 100% — **Lulus** |
| 8 | Konfigurasi Firebase Auth *(penyimpangan berizin, 1× `GET` Identity Toolkit)* | `signIn.email.enabled = True`, `signIn.email.passwordRequired = True`, **`client.permissions.disabledUserSignup = True`** (*Enable create (sign-up)* mati), **`notification.defaultLocale = id`**, `resetPasswordTemplate.subject = "Reset sandi Anda untuk %APP_NAME%"` (`HTML`). | Sign-up mati & template reset bahasa Indonesia — **Lulus** |

- **Titik berhenti:** seluruh pemeriksaan Task A2 lulus tanpa temuan penyimpangan keamanan; eksekusi berhenti sebelum Task A3 (pembatasan API key web dan uji HP oleh pemilik repo sendiri).

### Task A3 — Persempit daftar API `FIREBASE_WEB_API_KEY` (tanpa pembatasan referrer) dan uji masuk serta lupa kata sandi dari HP (30 November 2026)

- **Penyimpangan berizin dari `tasks.md` (pemilik repo, 30 November 2026):**
  - Pada `tasks.md` baris 7 dan Task A3, perubahan pembatasan API key web ditetapkan dijalankan pemilik repo sendiri. Atas izin tertulis pemilik repo pada 30 November 2026, **asisten** menjalankan `gcloud services api-keys update --help`, `gcloud services api-keys update`, dan baca ulang `gcloud services api-keys list` (tanpa pembatasan HTTP referrer dan tanpa pernah mencetak string kunci, `<KEY_UID>`, nomor proyek, maupun email). Seluruh pengujian fisik di HP tetap dilakukan **pemilik repo sendiri**.
- **Cadangan dan berkas keluaran (hanya di `F:\kost-scratch\gcp-deploy\`, tidak pernah di-commit):** `api-key-restrictions-backup.yaml` (cadangan 27 API dari Task A2), `a3-update-help.txt`, `a3-update-output.txt`, dan `a3-api-key-after-update.yaml`.

#### Hasil Pemeriksaan Task A3

| No | Pemeriksaan (`tasks.md` Task A3) | Hasil Aktual | Kriteria Lulus & Status |
| --- | --- | --- | --- |
| 1 | Titik berhenti 1: keberadaan cadangan sebelum ubah kunci | `F:\kost-scratch\gcp-deploy\api-key-restrictions-backup.yaml` ada (`1.348` byte, 27 API, bebas string kunci, `uid` terbaca). | Cadangan terbukti ada sebelum perubahan — **Lulus** |
| 2 | Pemeriksaan flag `--help` & pembaruan `gcloud services api-keys update` | `--help` lulus (`EXIT=0`, sintaks `--api-target=service=...` terkonfirmasi); `update` ke `identitytoolkit.googleapis.com` dan `securetoken.googleapis.com` tanpa pembatasan HTTP referrer lulus (`EXIT=0`). | Pembaruan selesai tanpa error dan tanpa referrer — **Lulus** |
| 3 | Baca ulang pembatasan (`gcloud services api-keys list`) | `EXIT=0` (`a3-api-key-after-update.yaml`, bebas string kunci): 1 kunci (`Browser key (auto created by Firebase)`), `apiTargets` tepat **2 layanan** (`identitytoolkit.googleapis.com`, `securetoken.googleapis.com`), `allowedReferrers` tidak ada (`False`). | Tepat 2 API login & 0 referrer — **Lulus** |
| 4 | Uji HP 1 — Masuk *(laporan pemilik repo, 30 Nov 2026)* | Masuk di `/pengelola/masuk` dengan akun pemilik repo berhasil, masuk ke panel `/pengelola`. | Masuk berhasil — **Lulus** |
| 5 | Uji HP 2 — Keluar & pengalihan (`8a.2`) *(laporan pemilik repo, 30 Nov 2026)* | Mengetuk **Keluar** mengembalikan ke `/pengelola/masuk`; membuka `/pengelola` lagi dialihkan ke `/pengelola/masuk`. | Sesi terhapus & pengalihan aktif — **Lulus** |
| 6 | Uji HP 3 — Lupa kata sandi (`8a.3`, `admin-auth` R3.8) *(laporan pemilik repo, 30 Nov 2026)* | Email atur ulang kata sandi berbahasa Indonesia masuk ke kotak masuk, kata sandi baru berhasil diatur lewat tautan email, dan masuk dengan kata sandi baru berhasil. Tidak ada error API diblokir. | Reset bahasa Indonesia & masuk ulang berhasil — **Lulus** |

- **Catatan hasil:** pembatasan daftar API ke 2 layanan (`identitytoolkit.googleapis.com`, `securetoken.googleapis.com`) tanpa pembatasan HTTP referrer terbukti bekerja dengan Firebase JS SDK 13.4.0 tanpa memblokir login, logout, maupun reset kata sandi (sinkronisasi status `admin-auth` R3.8 & R5.4 ke `docs/testing/admin-auth.md` dilakukan pada Task A11).
- **Titik berhenti:** Task A3 selesai; eksekusi berhenti sebelum Task A4 (penyusunan `web-env-stage-a.yaml` dan deploy `kost-web` terbaru).

### Task A4 — Susun berkas env Tahap A dan deploy `kost-web` terbaru lewat Cloud Build ke Cloud Run (30 November 2026)

- **Kode yang di-deploy:** isi folder `web/` pada commit `34018d8` (identik dengan commit gerbang penuh Task A1 `f87b395`, dibuktikan `git diff f87b395..HEAD -- web` kosong; working tree bersih; `Test-Path web\.env.local = False`).
- **Berkas env Tahap A (hanya di `F:\kost-scratch\gcp-deploy\web-env-stage-a.yaml`, tidak pernah di-commit):** disusun dari 5 nilai proyek revisi berjalan (`running-env-before-a.yaml`) ditambah 4 nilai UMKM terkonfirmasi dari `F:\kost-scratch\env-umkm\.env.local` (tanpa pernah mencetak nilai nomor, alamat, koordinat, nomor proyek, nama bucket, maupun string kunci).
- **Revisi baru:** **`kost-web-00003-lnn`** (100% trafik; revisi rollback `kost-web-00002-wql` tetap tersimpan tanpa dihapus).
- **Keluaran mentah (hanya di `F:\kost-scratch\gcp-deploy\`):** `web-env-stage-a.yaml`, `a4-deploy-output.txt`, `build-web-stage-a.log`, `a4-service-describe.yaml`, `a4-curl-health.txt`, `a4-curl-root.txt`, `a4-curl-contoh01.txt`, `a4-curl-pengelola.txt`, dan `a4-cloud-run-logs.txt`.

#### Hasil Pemeriksaan Task A4

| No | Pemeriksaan (`tasks.md` Task A4) | Hasil Aktual | Kriteria Lulus & Status |
| --- | --- | --- | --- |
| 1 | Titik berhenti 1: validasi `web-env-stage-a.yaml` sebelum deploy | Tepat 9 nama variabel (`PUBLIC_BASE_URL`, `GOOGLE_CLOUD_PROJECT`, `FIREBASE_WEB_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `STORAGE_BUCKET`, `KOST_ADDRESS`, `WHATSAPP_NUMBER`, `KOST_MAP_LAT`, `KOST_MAP_LNG`). Seluruh 16 pemeriksaan lulus (`True`): 0 `*_EMULATOR_HOST`, 0 `PORT`, 0 `ML_BASE_URL`/`ML_TIMEOUT_SECONDS`, bebas nilai `demo-`/`localhost`/`buatan`/`web/.env.example`, `WHATSAPP_NUMBER` cocok `^62[0-9]+$`, koordinat angka valid non-nol, `web\.env.local` tidak ada. | Seluruh validasi env lulus tanpa mencetak nilai — **Lulus** |
| 2 | `gcloud run deploy kost-web --source .` (`1Gi`, `--max-instances 2`, SA `kost-web`) | `DEPLOY_EXIT=0`; revisi **`kost-web-00003-lnn`** aktif melayani 100% trafik. | Deploy berhasil — **Lulus** |
| 3 | Cloud Build (`gcloud builds list --region=asia-southeast2` & `builds log`) | Build `76eec782-9e78-44c7-ac84-145377027af1` (`2026-11-30T07:44:18+00:00`), status **`SUCCESS`**: `added 582 packages in 25s`, `✓ Compiled successfully in 21.4s`, langkah 16/21 **`sharp ok 267`**, 0 error/peringatan `next/font/google` (preload `.woff2` hadir di HTML `/`), 0 `.env.local`/`.pem`/`-key.json` pada log build. | `SUCCESS`, `next/font/google` & `sharp ok` lulus — **Lulus** |
| 4 | `gcloud run services describe` & `get-iam-policy` | `latestReadyRevisionName = kost-web-00003-lnn` (100% trafik), `serviceAccountName = kost-web@kost-umik-susi.iam.gserviceaccount.com`, `memory: 1Gi`, `cpu: 1000m`, `maxScale: '2'`, tepat 9 nama env (0 emulator, 0 `ML_BASE_URL`); IAM layanan tetap tepat 1 binding `roles/run.invoker: allUsers`. | Konfigurasi & IAM sesuai — **Lulus** |
| 5 | HTTP `curl /health` | `HTTP/1.1 200 OK`, `{"status":"ok","service":"kost-web","version":"0.1.0",...}`. | 200 JSON valid — **Lulus** |
| 6 | HTTP `curl /` (katalog publik + verifikasi env UMKM) | `HTTP/1.1 200 OK`. Pemeriksaan programatik terhadap `web-env-stage-a.yaml` mengonfirmasi halaman memuat `KOST_ADDRESS` terkonfigurasi (`True`), tautan `wa.me` dengan `WHATSAPP_NUMBER` terkonfigurasi (`True`, tanpa catatan kontak belum tersedia), tautan Google Maps dengan koordinat terkonfigurasi (`True`), tombol `Tampilkan peta` (`True`, tanpa `iframe` OSM prematur), preload `.woff2` (`True`), dan `CONTOH-01` (`True`). | 200 + alamat, `wa.me`, dan peta dari konfigurasi — **Lulus** |
| 7 | HTTP `curl -A "WhatsApp/2" /kamar/CONTOH-01` | `HTTP/1.1 200 OK`, memuat `Rp750.000`, label simulasi, `og:description`, `og:image`, serta alamat dan tautan `wa.me` terkonfigurasi. | 200 + metadata pratinjau & label simulasi — **Lulus** |
| 8 | HTTP `curl /pengelola` | `HTTP/1.1 307 Temporary Redirect` dengan `location: /pengelola/masuk`. | 307 ke `/pengelola/masuk` — **Lulus** |
| 9 | Log Cloud Run `kost-web-00003-lnn` (`gcloud logging read`) | `EXIT=0`, **0 `ConfigError`**, **0 entri `WARNING` ke atas**, startup Next.js 16.4.6 `✓ Ready in 0ms`, probe TCP port 8080 berhasil pada percobaan pertama; bebas cookie/token/email/secret. | Startup bersih, 0 `ConfigError`, 0 `WARNING+` — **Lulus** |

- **Titik berhenti:** seluruh pemeriksaan pasca-deploy lulus (rollback tidak diperlukan); eksekusi berhenti sebelum Task A5 (`npm run migrate-facilities` untuk `CONTOH-01` dengan dua titik persetujuan tertulis).

### A4 ulang — Deploy ulang `kost-web` dengan sematan resmi Google Maps dan tautan tempat (`KOST_MAPS_URL`, `KOST_MAPS_EMBED_URL`) (30 November 2026)

- **Kode yang di-deploy:** isi folder `web/` pada commit `0efa195` (`public-catalog` Task 14: validasi Zod `KOST_MAPS_URL` & `KOST_MAPS_EMBED_URL`, `SiteLocation`/`MapPreview` mode Google Maps opt-in dengan cadangan OpenStreetMap; gerbang penuh lulus di `log-472` sampai `log-475`: `tsc` 0 error, `lint` 0 error, unit **66/1138**, emulator **38/640**, e2e 360 px **215 lulus**, tanpa crash `0xC0000409`; `Test-Path web\.env.local = False`).
- **Sumber `KOST_MAPS_EMBED_URL`:** diambil dari HTML sematan resmi Google Maps (*Bagikan > Sematkan peta*) yang diserahkan pemilik repo untuk tempat "Kos Umi" (atribut `src` saja, tanpa `width`/`height` dan tanpa API key), setelah percobaan Chromium Playwright headless mencapai halaman tempat dan tombol `Bagikan` namun tab *Sematkan peta* tidak tampil di mode headless (berhenti sesuai titik berhenti tanpa menebak URL).
- **Berkas env (hanya di scratchpad, tidak pernah di-commit):** `KOST_MAPS_URL` dan `KOST_MAPS_EMBED_URL` ditambahkan ke `F:\kost-scratch\env-umkm\.env.local` dan `F:\kost-scratch\gcp-deploy\web-env-stage-a.yaml` (total 11 variabel, tanpa pernah mencetak nilainya ke repo maupun laporan).
- **Revisi baru:** **`kost-web-00004-d9h`** (100% trafik; target rollback `kost-web-00003-lnn` tetap tersimpan tanpa dihapus).
- **Keluaran mentah (hanya di `F:\kost-scratch\gcp-deploy\`):** `a4-ulang-deploy-output.txt`, `build-web-stage-a-ulang.log`, `a4-ulang-service-describe.yaml`, `a4-ulang-curl-health.txt`, `a4-ulang-curl-root.txt`, `a4-ulang-curl-contoh01.txt`, `a4-ulang-curl-pengelola.txt`, dan `a4-ulang-cloud-run-logs.txt`.

#### Hasil Pemeriksaan A4 ulang

| No | Pemeriksaan (`tasks.md` Task A4 + peta Google Maps) | Hasil Aktual | Kriteria Lulus & Status |
| --- | --- | --- | --- |
| 1 | Titik berhenti 1: validasi `web-env-stage-a.yaml` (termasuk `getConfig()` Zod pada mode `K_SERVICE=kost-web`) | Tepat 11 nama variabel (`PUBLIC_BASE_URL`, `GOOGLE_CLOUD_PROJECT`, `FIREBASE_WEB_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `STORAGE_BUCKET`, `KOST_ADDRESS`, `WHATSAPP_NUMBER`, `KOST_MAP_LAT`, `KOST_MAP_LNG`, `KOST_MAPS_URL`, `KOST_MAPS_EMBED_URL`). Seluruh 18 pemeriksaan lulus (`True`): 0 `*_EMULATOR_HOST`, 0 `PORT`, 0 `ML_BASE_URL`/`ML_TIMEOUT_SECONDS`, bebas nilai `demo-`/`localhost`/`buatan`/`.env.example`, `WHATSAPP_NUMBER` `^62[0-9]+$`, koordinat angka non-nol, `KOST_MAPS_URL` & `KOST_MAPS_EMBED_URL` lulus validasi Zod tanpa kunci API, `web\.env.local` tidak ada. | Seluruh validasi env & Zod lulus tanpa mencetak nilai — **Lulus** |
| 2 | `gcloud run deploy kost-web --source .` (`1Gi`, `--max-instances 2`, SA `kost-web`) | `DEPLOY_EXIT=0`; revisi **`kost-web-00004-d9h`** aktif melayani 100% trafik. | Deploy berhasil — **Lulus** |
| 3 | Cloud Build (`gcloud builds list --region=asia-southeast2` & `builds log`) | Build `6f1a45cd-fe07-47c2-89a2-3101498b50b2` (`2026-11-30T08:36:37+00:00`), status **`SUCCESS`**: `added 582 packages in 25s`, `✓ Compiled successfully in 19.7s`, langkah 16/21 **`sharp ok 267`**, 0 error `next/font/google`, 0 `.env.local`/`.pem`/`-key.json` pada log build. | `SUCCESS`, `next/font/google` & `sharp ok` lulus — **Lulus** |
| 4 | `gcloud run services describe` & `get-iam-policy` | `latestReadyRevisionName = kost-web-00004-d9h` (100% trafik), `serviceAccountName = kost-web@kost-umik-susi.iam.gserviceaccount.com`, `memory: 1Gi`, `cpu: 1000m`, `maxScale: '2'`, tepat 11 nama env (0 emulator, 0 `ML_BASE_URL`); IAM layanan tetap tepat 1 binding `roles/run.invoker: allUsers`. | Konfigurasi & IAM sesuai — **Lulus** |
| 5 | HTTP `curl /health`, `/`, `/kamar/CONTOH-01` (`WhatsApp/2`), `/pengelola` | `/health` 200 JSON (`status: ok`); `/` 200 memuat alamat terkonfigurasi, tautan `wa.me`, tautan `"Buka di Google Maps"` dengan `href = KOST_MAPS_URL`, tombol `"Tampilkan peta"` + `"Peta dimuat dari Google Maps."`, 0 `<iframe>` awal, `.woff2`, dan `CONTOH-01`; `/kamar/CONTOH-01` 200 memuat `Rp750.000`, label simulasi, `og:description`, `og:image`, alamat, `wa.me`, dan `KOST_MAPS_URL`; `/pengelola` 307 ke `/pengelola/masuk`. | Seluruh respons HTTP & HTML sesuai — **Lulus** |
| 6 | Verifikasi live Playwright 360 px pada `/` & `/kamar/CONTOH-01` (`KOST_MAPS_URL` & `KOST_MAPS_EMBED_URL`) | Sebelum mengetuk `"Tampilkan peta"`: **0 request pihak ketiga**, **0 `<iframe>`**, placeholder `"Peta dimuat dari Google Maps."`, 0 atribusi OSM, tombol `"Buka di Google Maps"` tepat mengarah ke `KOST_MAPS_URL` (`target="_blank"`, `rel="noopener noreferrer"`). Sesudah mengetuk `"Tampilkan peta"`: `<iframe>` memakai `src` tepat `KOST_MAPS_EMBED_URL` (terverifikasi pada atribut & request keluar), `title="Peta lokasi Kost Umik Susi"`, `loading="lazy"`, tinggi `240px`, alamat teks tetap tampil, dan tanpa gulir mendatar di 360 px. | Tautan resmi, sematan opt-in, & tampilan 360 px sesuai — **Lulus** |
| 7 | Log Cloud Run `kost-web-00004-d9h` (`gcloud logging read`) | `EXIT=0`, **0 `ConfigError`**, **0 entri `WARNING` ke atas**, `Ready in` dan startup TCP probe berhasil; bebas cookie/token/email/secret. | Startup bersih, 0 `ConfigError`, 0 `WARNING+` — **Lulus** |

- **Titik berhenti:** seluruh pemeriksaan **A4 ulang** lulus (rollback ke `kost-web-00003-lnn` tidak diperlukan); eksekusi berhenti sebelum Task A5 (`npm run migrate-facilities` untuk `CONTOH-01` dengan dua titik persetujuan tertulis).

### Task A5 — Jalankan `npm run migrate-facilities` ke proyek sungguhan untuk `rooms/CONTOH-01` (30 November 2026)

- **Lingkungan & pengaman awal:** Windows 11, Node.js `v24.16.0`; `GOOGLE_APPLICATION_CREDENTIALS` kosong (`true`), `Test-Path web\.env.local` = `False`; 11 variabel dari `F:\kost-scratch\gcp-deploy\web-env-stage-a.yaml` dimuat hanya ke lingkungan proses eksekusi tanpa variabel emulator (`CHILD_HAS_EMULATOR=false`) dan tanpa mencetak nilainya.
- **Catatan perbedaan hitungan `Dilewati` dibanding `tasks.md`:** pada Run 1 muncul satu kamar lain selain `CONTOH-01`, yaitu **`A-1`** dengan status `sudah berbentuk baru, dilewati.`. Asisten berhenti di Titik Berhenti 2 sesuai aturan, lalu pemilik repo mengonfirmasi bahwa kamar **`A-1`** ditambahkan pemilik repo sendiri lewat panel pada 30 November 2026 sehingga wajar sudah berbentuk baru dan dilewati. Akibatnya ringkasan Run 2 mencatat **`Dilewati: 1`** (bukan `0` seperti di `tasks.md`) dan Run 3 mencatat **`Dilewati: 2`**. Kamar **`A-1`** tidak diubah, tidak dinonaktifkan, dan tidak dihapus oleh migrasi.
- **Keluaran mentah (hanya di `F:\kost-scratch\gcp-deploy\`):** `a5-migrate-run1.txt`, `a5-migrate-run2.txt`, `a5-migrate-run3.txt`, dan `a5-curl-contoh01.txt`.

#### Hasil Pemeriksaan Task A5

| No | Pemeriksaan (`tasks.md` Task A5) | Hasil Aktual | Kode Keluar & `0xC0000409` | Status |
| --- | --- | --- | --- | --- |
| 1 | Pengaman awal | `GOOGLE_APPLICATION_CREDENTIALS` kosong (`true`), `Test-Path web\.env.local = False`, 11 variabel dari `web-env-stage-a.yaml` tanpa emulator. | — | **Lulus** |
| 2 | Run 1 — Dry-run pertama (jawab `"tidak"`) | Target: `Menulis ke proyek Google Cloud sungguhan: kost-umik-susi.` Rencana: `A-1: sudah berbentuk baru, dilewati.` dan `CONTOH-01: fasilitas baku "Kasur", "Lemari", "Meja belajar"; fasilitas lainnya (kosong).` → `1 kamar akan diubah.` → `Dibatalkan. Tidak ada yang ditulis.` (Berhenti melaporkan `A-1` sebelum meminta persetujuan Run 2.) | `EXIT=1` (`0x00000001`, batal normal via `StopError`); crash `0xC0000409`: **tidak muncul** | **Lulus** |
| 3 | Run 2 — Run tulis (jawab `"ya"`, setelah persetujuan tertulis pemilik repo atas `A-1`) | `A-1: sudah berbentuk baru, dilewati.`; `CONTOH-01: fasilitas baku "Kasur", "Lemari", "Meja belajar"; fasilitas lainnya (kosong).` → `Selesai. Diubah: 1. Dilewati: 1. Konflik: 0. Gagal: 0.` (Hanya `CONTOH-01` yang diubah; `A-1` dilewati tanpa disentuh.) | `EXIT=0` (`0x00000000`); crash `0xC0000409`: **tidak muncul** | **Lulus** |
| 4 | Run 3 — Dry-run ketiga (idempoten) | `A-1: sudah berbentuk baru, dilewati.`; `CONTOH-01: sudah berbentuk baru, dilewati.`; `Tidak ada kamar yang perlu diubah. Dilewati: 2. Konflik: 0.` (selesai langsung tanpa prompt). | `EXIT=0` (`0x00000000`); crash `0xC0000409`: **tidak muncul** | **Lulus** |
| 5 | HTTP `curl /kamar/CONTOH-01` (`-A "WhatsApp/2"`) | `HTTP 200`, memuat `"Kasur"`, `"Lemari"`, `"Meja belajar"`, `"Rp750.000"`, dan 0 kunci mentah (`meja_belajar`, dll.). | `CURL_EXIT=0` | **Lulus** |

- **Pemantauan crash `0xC0000409`:** tidak muncul pada ketiga run `migrate-facilities` di Node.js `v24.16.0` (bukti `room-management` R11.7 siap disinkronkan pada Task A11).
- **Titik berhenti:** seluruh kriteria Task A5 lulus; eksekusi berhenti sebelum Task A6 (`curl` cookie `__session` palsu 307 & akses langsung bucket 401/403).

### Task A6 — Pemeriksaan keamanan HTTP & akses langsung bucket (30 November 2026)

- **Cakupan perintah:** seluruh perintah bersifat baca-saja atau ditolak sebelum menyentuh data apa pun; nomor proyek, nama bucket, dan `<photoId>` disamarkan dan tidak pernah dicetak ke repo.
- **Keputusan pemilik repo atas langkah 1 (30 November 2026):** permintaan `curl /pengelola` dengan `Cookie: __session=palsu.tanda.tangan` menghasilkan `HTTP/1.1 200 OK` (`x-nextjs-postponed: 1`, `cache-control: private, no-cache, no-store, max-age=0, must-revalidate`) dengan payload `NEXT_REDIRECT;replace;/pengelola/masuk;307;` dan **0 data panel**. Asisten berhenti di titik berhenti dan melaporkan penyebabnya (`proxy.ts` hanya mengecek keberadaan cookie, sedangkan `AdminGate` di dalam `<Suspense>` Cache Components mengirim status `200` bersama kerangka statis sesuai keputusan 20 November 2026 di `docs/keputusan.md` baris 174). Pemilik repo menerima perilaku tersebut, merevisi teks "Pemeriksaan sesudahnya" Task A6 di `tasks.md`, serta menyetujui verifikasi tambahan lewat Chromium Playwright dan route handler panel sebelum melanjutkan pemeriksaan bucket `5.8`.
- **Keluaran mentah (hanya di `F:\kost-scratch\gcp-deploy\`):** `a6-curl-forged-cookie.txt`, `a6-curl-admin-route.txt`, `a6-storage-ls-contoh01.txt`, dan `a6-curl-direct-bucket.txt`.

#### Hasil Pemeriksaan Task A6

| No | Pemeriksaan (`tasks.md` Task A6 + verifikasi tambahan) | Hasil Aktual | Kriteria Lulus & Status |
| --- | --- | --- | --- |
| 1 | `curl /pengelola` dengan `Cookie: __session=palsu.tanda.tangan` (`8.14`) | `HTTP/1.1 200 OK`, `x-nextjs-postponed: 1`, `cache-control: private, no-cache, no-store, max-age=0, must-revalidate`; body memuat `NEXT_REDIRECT;replace;/pengelola/masuk;307;` dengan **0 data panel** (`Ringkasan kamar = False`, `CONTOH-01 = False`, `\bA-1\b = False`, `<h1>` kosong). | Redirect ke `/pengelola/masuk` tanpa data panel + `no-store` (diterima pemilik repo, 30 Nov 2026) — **Lulus** |
| 2 | Verifikasi Chromium Playwright 360 px pada `/pengelola` dengan cookie `__session=palsu.tanda.tangan` (`8.14`) | Navigasi otomatis berakhir di `/pengelola/masuk` (`PW_ENDED_AT_SIGN_IN=true`), form masuk tampil (`PW_HAS_SIGN_IN_FORM=true`), dan **0 data panel** tampil sepanjang navigasi (`PW_LEAKED_PANEL=false`). | Browser berakhir di `/pengelola/masuk` tanpa data panel — **Lulus** |
| 3 | Route handler panel non-streaming: `POST /api/admin/rooms/CONTOH-01/photos` (`web/app/api/admin/rooms/[code]/photos/route.ts` baris 51–52 memeriksa `requireAdminRequest(request)` sebelum membaca `params`, Firestore, atau body) dengan `Origin` sah, `Content-Length: 0`, & `Cookie: __session=palsu.tanda.tangan` (`8.14`) | `HTTP/1.1 401 Unauthorized`, body JSON `code: "UNAUTHENTICATED"`, `Cache-Control: no-store`, `Set-Cookie` menghapus cookie palsu, tanpa efek samping apa pun. *(Catatan: percobaan pertama tanpa header `Content-Length: 0` ditolak lapisan Google Frontend dengan `411 Length Required` sebelum menyentuh kontainer.)* | `401 UNAUTHENTICATED` tanpa efek samping — **Lulus** |
| 4 | `gcloud storage ls "gs://<bucket>/rooms/CONTOH-01/**"` (baca-saja) | `EXIT=0`, ditemukan tepat 3 objek turunan (`large.webp`, `og.jpg`, `thumb.webp`) di bawah `rooms/CONTOH-01/<photoId>/`. | Objek `og.jpg` ditemukan tanpa mencetak bucket/`photoId` — **Lulus** |
| 5 | `curl` langsung ke `https://storage.googleapis.com/<bucket>/rooms/CONTOH-01/<photoId>/og.jpg` tanpa kredensial (`5.8`) | **`HTTP/1.1 403 Forbidden`** (`<Code>AccessDenied</Code>`). | Ditolak `403` (bukan `200`) — **Lulus** |

- **Pembaruan berkas bukti spec 1:** baris `5.8` dan `8.14` di `docs/testing/project-foundation-bukti.md` diperbarui menjadi `lulus` (beserta pemindahan keduanya dari tabel pending di `.kiro/specs/project-foundation/tasks.md` dan penyesuaian penjaga `web/tests/evidence-map.test.ts`).
- **Titik berhenti:** seluruh kriteria Task A6 (`8.14` dan `5.8`) lulus; eksekusi berhenti sebelum Task A7 (uji HP `UJI-01` draf, foto kamera asli dengan GPS, multipart Node `24.16.0`, batas 5 MB / 1 GiB).

### Task A7 — Uji HP `UJI-01` (draf), unggah foto, pembuangan GPS buatan, multipart Node `24.16.0`, dan batas 5 MB / 1 GiB (30 November 2026)

- **Lingkungan:** Cloud Run revisi `kost-web-00004-d9h` (`1 GiB`, Node.js `v24.16.0`), PC Windows 11.
- **Penyimpangan berizin dari `tasks.md` (pemilik repo, 30 November 2026):**
  1. Pemeriksaan awal `rawExif` pada `kamera-asli.jpg` (JPEG `2296×1722`, `999.880` B, `hasExif: true`, `orientation: 1`) menemukan **`hasGps: false`**; asisten berhenti di titik berhenti. Pemilik repo memutuskan tidak memakai foto kamera ber-GPS asli: pemilik repo mengunggah foto aman dari galeri HP ke `UJI-01` (berhasil), lalu membuktikan pembuangan GPS di server Cloud Run memakai foto uji ber-GPS buatan dari `web/tests/fixtures/exif-photo.ts` (koordinat buatan di laut, `Orientation 6`, ukuran `1,00 MB`) yang dikirim langsung ke route unggah `UJI-01`. **Status jujur untuk bagian ini:** pembuangan EXIF/GPS dan rotasi orientasi terbukti nyata di server Cloud Run memakai GPS buatan, sedangkan **foto kamera asli ber-GPS lewat browser HP tidak diuji (`lulus sebagian` untuk bagian itu)**; HEIC iPhone / HP lama tetap **[belum terverifikasi]**.
  2. Atas izin pemilik repo, asisten menghapus `F:\kost-scratch\gcp-deploy\kamera-asli.jpg` sesudah diperiksa (`Test-Path = False`), melakukan login sesi Playwright di memori atas instruksi pemilik repo untuk menjalankan unggahan uji batas ukuran & GPS buatan (email dan kata sandi tidak pernah ditulis ke disk/repo/log; pemilik repo disarankan mengatur ulang kata sandi sesudah uji), serta menonaktifkan `UJI-01` lewat panel di akhir sesi lalu menutup browser dan membuang konteks sesi di memori.
- **Keluaran mentah (hanya di `F:\kost-scratch\gcp-deploy\`):** `a7-curl-uji01-draft.txt`, `a7-storage-ls-uji01-hp.txt`, `uji-01\hp\*`, `a7-curl-foto-uji01-hp.txt`, `uji-01\foto-uji-gps.jpg`, `uji-01\foto-uji-4.5mb.jpg`, `uji-01\foto-uji-gt5mb.jpg`, `a7-session-results.json`, `uji-01\gps\*`, `a7-curl-foto-uji01-gps.txt`, `a7-curl-uji01-after.txt`, dan `a7-curl-uji01-after-wa.txt`.

#### Hasil Pemeriksaan Task A7

| No | Pemeriksaan (`tasks.md` Task A7 + revisi 30 Nov 2026) | Hasil Aktual | Kriteria Lulus & Status |
| --- | --- | --- | --- |
| 1 | `curl -A "WhatsApp/2" /kamar/UJI-01` (draf sebelum unggah) | `HTTP 404` (draf tidak tampil di publik). | `404` — **Lulus** |
| 2 | Penghapusan `kamera-asli.jpg` (sesudah `hasGps: false`) | `Remove-Item` berhasil; `Test-Path kamera-asli.jpg = False`. | Berkas asli terhapus — **Lulus** |
| 3 | Foto aman dari galeri HP ke `UJI-01` (`uji-01\hp\`) & `/foto/...` tanpa cookie | Pemilik repo mengunggah dari HP (berhasil). 3 objek bucket (`gcloud storage ls/cp`): `thumb.webp` `480×360` (`10.474` B), `large.webp` `1280×960` (`47.362` B), `og.jpg` `1200×630` (`56.723` B) — seluruhnya `HAS_EXIF=false`, `HAS_GPS=false`, `ORIENT=null`, `RIFF_EXIF=false`. `curl /foto/UJI-01/<photoId>/large.webp` tanpa cookie → **`HTTP 404`**. | Ukuran sesuai, 0 EXIF/GPS, route foto draf `404` — **Lulus** |
| 4 | Foto uji ber-GPS buatan (`exif-photo.ts`, `1.045.296` B / `1,00 MB`, `hasExif: true`, `orientation: 6`, `hasGps: true`) → `POST /api/admin/rooms/UJI-01/photos` (`uji-01\gps\`) | Unggah ke Cloud Run berhasil **`HTTP 201`** (`1.890 ms`, multipart Node `24.16.0` bekerja). 3 objek turunan di bucket: `thumb.webp` `480×640` (`27.184` B, lebar `480 ≤ 480`), `large.webp` `1280×1707` (`670.472` B, lebar `1280 ≤ 1280`), `og.jpg` `1200×630` (`191.689` B) — seluruhnya **`HAS_EXIF=false`, `HAS_GPS=false`, `ORIENT=null`, `RIFF_EXIF=false`**, dan **`COLOR_UPRIGHT_OK=true`** (Orientation 6 diputar tegak: atas merah, bawah biru). `curl /foto/UJI-01/<gpsPhotoId>/large.webp` tanpa cookie → **`HTTP 404`**. | Pembuangan GPS & rotasi di server Cloud Run terbukti (`lulus sebagian` untuk foto kamera asli ber-GPS via browser HP yang tidak diuji) — **Lulus (sebagian untuk kamera asli)** |
| 5 | Uji `11.21` & `G3`: berkas ~4,5 MB tanpa GPS (`4.869.451` B / `4,64 MB`) | **`HTTP 201`** dalam `1.776 ms`, `hasPhotoId=true`, **tanpa OOM** pada kontainer Cloud Run memori `1 GiB`. | Berhasil olah ~4,5 MB pada `1 GiB` tanpa OOM — **Lulus** |
| 6 | Uji `G3`: berkas > 5 MB tanpa GPS (`6.095.858` B / `5,81 MB`) | **`HTTP 413`** dalam `439 ms`, JSON `code: "PAYLOAD_TOO_LARGE"`, pesan `"Foto paling besar 5 MB. Perkecil foto, lalu unggah lagi."`. **Temuan lapisan depan Cloud Run (`G3`):** header hop-by-hop `Connection: close` yang dikirim kontainer ditanggalkan oleh Google Frontend / HTTP/2 (`connection` tidak muncul di respons klien), namun penolakan `413` + JSON error tetap diterima cepat & utuh. | Ditolak `413 PAYLOAD_TOO_LARGE`, perilaku Google Frontend tercatat jujur — **Lulus** |
| 7 | Penonaktifan `UJI-01` lewat panel (**Nonaktifkan** → **Ya, nonaktifkan**) | `UJI01_STILL_DRAFT_BEFORE_DEACTIVATE=true`, `UJI01_NOW_INACTIVE=true`, `UJI01_NEVER_VERIFIED=true`; foto `UJI-01` tidak dihapus; browser ditutup & konteks sesi dibuang. `curl -A "WhatsApp/2" /kamar/UJI-01` → **`HTTP 404`** (dan `curl` biasa memuat `NEXT_HTTP_ERROR_FALLBACK;404` dengan 0 data `UJI-01`). | Nonaktif, tidak pernah terverifikasi, foto tidak dihapus, publik `404` — **Lulus** |

- **Pembaruan berkas bukti spec 1:** baris `11.21` (dari `belum diuji`) dan `20.7` (dari `lulus sebagian`) di `docs/testing/project-foundation-bukti.md` diperbarui menjadi `lulus` (serta `11.21` dipindahkan dari tabel pending di `.kiro/specs/project-foundation/tasks.md`); `20.6` tetap `lulus sebagian` sampai pemeriksaan lintas instans pada Task A8.
- **Titik berhenti:** kriteria utama Task A7 lulus (dengan catatan jujur `lulus sebagian` untuk foto kamera asli ber-GPS lewat browser HP); eksekusi berhenti sebelum Task A8 (uji HP kesegaran lintas instans `17.6`, katalog publik, WhatsApp + `sendBeacon`, QR 192 px, peta Google Maps, pratinjau WhatsApp, dan pantau memori 1 GiB).

### Task A8 — Uji HP kesegaran data lintas instans (17.6), katalog publik, WhatsApp & sendBeacon, QR 192 px, Google Maps, kebersihan log, dan memori 1 GiB (30 November 2026)

- **Lingkungan:** Cloud Run revisi `kost-web-00004-d9h` (`1 GiB`, `--max-instances 2`, Node.js `v24.16.0`), HP pemilik repo, dan PC Windows 11.
- **Catatan penyesuaian & ruang lingkup (30 November 2026):**
  - Sejak revisi 30 November 2026 (`public-catalog` Task 14 & deploy **A4 ulang**), peta memakai **sematan resmi Google Maps** (`KOST_MAPS_EMBED_URL`) dan tautan tempat (`KOST_MAPS_URL`), bukan OpenStreetMap; pemeriksaan peta di Task A8 mengikuti perubahan tersebut.
  - Seluruh pengujian di HP (termasuk masuk panel, mengubah/mengembalikan `CONTOH-01`, pindai QR, pratinjau WhatsApp, tombol WhatsApp, dan peta) dilakukan **pemilik repo sendiri**; asisten tidak pernah meminta kata sandi dan tidak menyentuh kamar `A-1`.
- **Keluaran mentah (hanya di `F:\kost-scratch\gcp-deploy\`):** `a8-curl-catalog-775k.txt`, `a8-curl-room-775k.txt`, `a8-concurrent-30.json`, `a8-instance-ids.txt`, `a8-curl-catalog-restored.txt`, `a8-curl-room-restored.txt`, dan `web-logs-stage-a.txt`.

#### Hasil Pemeriksaan Task A8

| No | Pemeriksaan (`tasks.md` Task A8 + revisi Google Maps 30 Nov 2026) | Hasil Aktual | Kriteria Lulus & Status |
| --- | --- | --- | --- |
| 1 | Perubahan `CONTOH-01` oleh pemilik repo di HP (`Rp750.000` / `Belum terkonfirmasi` → `775000` / `Terisi`) | Pemilik repo mengubah `CONTOH-01` di HP tanpa menyentuh `A-1`; katalog `/`, halaman `/kamar/CONTOH-01`, dan dashboard `/pengelola` di HP langsung menampilkan perubahan tersebut tanpa build ulang. | Langsung tampil di HP — **Lulus** |
| 2 | `curl -A "WhatsApp/2"` ke `/` dan `/kamar/CONTOH-01` sesudah perubahan | Keduanya `HTTP/1.1 200 OK`: `/` memuat `CONTOH-01`, `Rp775.000`, `Terisi` (`Rp750.000` tidak muncul); `/kamar/CONTOH-01` memuat `Rp775.000`, `Terisi` (`Belum terkonfirmasi` tidak muncul), serta `og:description` langsung berawalan `Rp775.000 per bulan...` tanpa status hunian (`18.2`). | Harga, status, & `og:description` baru tanpa build ulang — **Lulus** |
| 3 | 30 permintaan serentak ke `/kamar/CONTOH-01` (`User-Agent: WhatsApp/2`) & `gcloud logging read --limit 30` (`17.6`) | 30 permintaan serentak selesai `1.826 ms` (min `1.541 ms`, median `1.662 ms`, maks `1.761 ms`): **`30/30` HTTP `200`**, seluruhnya memuat `Rp775.000`, `Terisi`, dan `og:description` berawalan `Rp775.000` (`0` memuat `Rp750.000`). `gcloud logging read` (`EXIT=0`, 30 baris status `200`) mencatat **1 `instanceId` unik** (`00e8a408bdde...`). | Kesegaran nyata terbukti; karena Cloud Run hanya menyalakan 1 instans, `17.6` dicatat jujur — **Lulus sebagian** |
| 4 | Pengembalian `CONTOH-01` ke `750000` & `Belum terkonfirmasi` + `curl -A "WhatsApp/2"` ulang | Pemilik repo mengembalikan `CONTOH-01` di HP. Verifikasi `curl` pada `/` dan `/kamar/CONTOH-01`: keduanya `HTTP/1.1 200 OK`, kembali menampilkan `Rp750.000` dan `Belum terkonfirmasi` (`Rp775.000` & `Terisi` tidak muncul), dan `og:description` kembali berawalan `Rp750.000 per bulan...`. | Data kembali ke `Rp750.000` & status awal — **Lulus** |
| 5 | Uji HP katalog publik oleh pemilik repo: QR 192 px (`R4.8`), pratinjau WhatsApp, tombol WhatsApp & `sendBeacon` (`R3.8`, `popular-rooms`), serta alamat & Google Maps (`R5.7`) | (a) QR pada `/` dan `/kamar/CONTOH-01` membuka halaman publik tanpa login; (b) menempel tautan `/` dan `/kamar/CONTOH-01` ke chat WhatsApp memunculkan kotak pratinjau (judul, keterangan harga, foto); (c) **Tanya pengelola** di `/` membuka WhatsApp dengan pesan umum bisa diedit, tombol WhatsApp di `/kamar/CONTOH-01` membuka pesan berisi kode & tipe kamar bisa diedit (tanpa pesan dikirim); (d) **Paling banyak ditanyakan**: awal `"Belum ada klik"` → sesudah klik `CONTOH-01` dari tab penyamaran menjadi **`1`** → sesudah klik saat login sebagai pengelola **tetap `1`**; (e) alamat tampil, sematan Google Maps muncul setelah **Tampilkan peta** diketuk, dan **Buka di Google Maps** membuka `Kos Umi`. | Seluruh uji HP lulus; klik sesi pengelola tidak terhitung — **Lulus** |
| 6 | Kebersihan 100 entri log terakhir `kost-web` (`gcloud logging read --limit 100` → `web-logs-stage-a.txt`, `2.11`, `R5.5`) | `EXIT=0` (100 baris). Jumlah temuan PII/secret per jenis: **`cookie: 0`, `token: 0`, `email: 0`, `nomor_hp: 0`, `secret: 0`**. Diagnostik: `severityError: 0`, `configError: 0`, `severityWarning: 1` (entri HTTP tanpa `textPayload`). **Observasi penting:** terdapat **`11` entri `MaxListenersExceededWarning`** pada `[PassThrough]` (`11 close listeners` / `11 error listeners`, batas 10, pukul `13:23:17Z–13:34:18Z` tanpa error HTTP atau crash). | 0 PII/secret & 0 error; peringatan `MaxListenersExceededWarning` dicatat untuk dipantau — **Lulus (dengan catatan observasi)** |
| 7 | Memori `1 GiB` (*Container Memory Utilization* `kost-web`) | 1x percobaan baca-saja lewat Cloud Monitoring API gagal secara lokal (`EINVAL` saat memanggil `gcloud.cmd` dari Node.js Windows; token tidak pernah dicetak/disimpan). **Laporan pemilik repo dari Cloud Run Console (30 November 2026):** pemakaian normal sekitar **15–20%** dari `1 GiB`, puncak tertinggi sekitar **35%** (diduga saat uji unggah foto Task A7), lonjakan lain sekitar **24%** (diduga saat 30 permintaan serentak Task A8), dan setiap lonjakan kembali turun ke sekitar **20%**; tidak ada tren naik terus sehingga tidak ada tanda kebocoran memori. Peringatan `MaxListenersExceededWarning` tetap dicatat untuk dipantau. | Stabil dalam batas `1 GiB`, tanpa tanda kebocoran memori — **Lulus** |

- **Pembaruan berkas bukti spec 1:** baris `17.6` di `docs/testing/project-foundation-bukti.md` diperbarui dari `belum diuji` menjadi **`lulus sebagian`** (dan dipindahkan dari tabel pending `.kiro/specs/project-foundation/tasks.md` agar sinkron dengan `web/tests/evidence-map.test.ts`). Penyelarasan `docs/testing/public-catalog.md` (`R3.8`, `R4.8`, `R5.7`) dilakukan sesuai jadwal pada Task A11.
- **Titik berhenti:** tidak ada titik berhenti keamanan/kesegaran yang terpicu; Task A8 selesai (dengan `17.6` `lulus sebagian` 1 instans, grafik memori `1 GiB` terkonfirmasi stabil oleh pemilik repo di Console pada normal 15–20% / puncak ~35% tanpa tanda kebocoran, dan catatan observasi `11` entri `MaxListenersExceededWarning` di `[PassThrough]` tetap dipantau). Eksekusi berhenti sebelum Task A9 (akun pengelola UMKM, pemasukan kamar asli, dan penonaktifan `CONTOH-01`).

### Deploy ulang tautan WhatsApp — Pesan template tombol WhatsApp halaman kamar menyertakan tautan kamar (30 November 2026)

- **Kode yang di-deploy:** isi folder `web/` pada commit `85106db` (`public-catalog` Task 15: `publicRoomUrl`, `roomMessage`, dan `whatsappRoomUrl` di `web/lib/whatsapp.ts` menambahkan baris baru `\n` → `%0A` berisi `<PUBLIC_BASE_URL>/kamar/<kode ter-encode>` yang dibaca di server saat request dari `getConfig().publicBaseUrl`, sementara "Tanya pengelola" di katalog tidak berubah; gerbang penuh lulus di `log-485` sampai `log-489`: `tsc` 0 error, `lint` 0 error, unit **66/1141**, emulator **38/640** pada run ulang `log-488` sesudah 1x crash worker `0xC0000409` di `photo-upload-checks.test.ts` pada `log-487`, e2e 360 px **216 lulus**; `Test-Path web\.env.local = False`, `GOOGLE_APPLICATION_CREDENTIALS` kosong).
- **Berkas env (tanpa perubahan):** memakai `F:\kost-scratch\gcp-deploy\web-env-stage-a.yaml` yang sama (11 variabel, tanpa pernah mencetak nilainya ke repo maupun laporan).
- **Revisi baru:** **`kost-web-00005-9bk`** (100% trafik; target rollback `kost-web-00004-d9h` tetap tersimpan pada 0% trafik tanpa dihapus).
- **Keluaran mentah (hanya di `F:\kost-scratch\gcp-deploy\`):** `wa-link-deploy-output.txt`, `build-web-wa-link.log`, `wa-link-service-describe.yaml`, `wa-link-iam-policy.yaml`, `wa-link-curl-health.txt`, `wa-link-curl-root.txt`, `wa-link-curl-contoh01.txt`, `wa-link-curl-pengelola.txt`, dan `wa-link-cloud-run-logs.txt`.

#### Hasil Pemeriksaan Deploy Ulang Tautan WhatsApp

| No | Pemeriksaan (`tasks.md` Task A4 + tautan WhatsApp) | Hasil Aktual | Kriteria Lulus & Status |
| --- | --- | --- | --- |
| 1 | Titik berhenti 1: validasi `web-env-stage-a.yaml` (Zod `getConfig()` pada `K_SERVICE=kost-web`) & `gcloud meta list-files-for-upload .` | Tepat 11 nama variabel sama (`PUBLIC_BASE_URL`, `GOOGLE_CLOUD_PROJECT`, `FIREBASE_WEB_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `STORAGE_BUCKET`, `KOST_ADDRESS`, `WHATSAPP_NUMBER`, `KOST_MAP_LAT`, `KOST_MAP_LNG`, `KOST_MAPS_URL`, `KOST_MAPS_EMBED_URL`), seluruh pemeriksaan `true` (0 `*_EMULATOR_HOST`, 0 `PORT`, 0 `ML_BASE_URL`/`ML_TIMEOUT_SECONDS`, bebas nilai `demo-`/`localhost`/`.env.example`, `WHATSAPP_NUMBER` `^62[0-9]+$`, `zodCloudRunOk=true`, `web\.env.local` tidak ada, `GOOGLE_APPLICATION_CREDENTIALS` kosong); unggah 292 berkas dengan 0 berkas terlarang. | Validasi env & berkas unggah lulus tanpa mencetak nilai — **Lulus** |
| 2 | `gcloud run deploy kost-web --source .` (`1Gi`, `--max-instances 2`, SA `kost-web`) | `DEPLOY_EXIT=0`; revisi **`kost-web-00005-9bk`** aktif melayani 100% trafik. | Deploy berhasil — **Lulus** |
| 3 | Cloud Build (`gcloud builds list --region=asia-southeast2` & `builds log`) | Build `52c258a7-8da0-484b-b2b2-773a0d30c331` (`2026-11-30T14:18:11+00:00`), status **`SUCCESS`**: `Compiled successfully in 20.7s`, **`sharp ok 267`**, 0 error `next/font/google`, 0 `.env.local`/`.pem`/`-key.json`. | `SUCCESS`, `next/font/google` & `sharp ok` lulus — **Lulus** |
| 4 | `gcloud run services describe` & `get-iam-policy` | `latestReadyRevisionName = kost-web-00005-9bk` (100% trafik), `serviceAccountName = kost-web@kost-umik-susi.iam.gserviceaccount.com`, `memory: 1Gi`, `maxScale: '2'`, tepat 11 nama env (0 emulator, 0 `ML_BASE_URL`); IAM layanan tetap `roles/run.invoker: allUsers`. | Konfigurasi & IAM sesuai — **Lulus** |
| 5 | HTTP `curl /health`, `/`, dan `/pengelola` | `/health` `HTTP/1.1 200 OK` JSON (`status: ok`); `/` `HTTP/1.1 200 OK` memuat `CONTOH-01`, `.woff2`, alamat terkonfigurasi, `KOST_MAPS_URL`, `"Tampilkan peta"`, `"Peta dimuat dari Google Maps."`, `0` `<iframe>` awal, dan tepat 1 tautan `wa.me` **"Tanya pengelola"** yang persis pesan umum (0 `%0A`, 0 `/kamar/`, 0 `PUBLIC_BASE_URL` — **tidak berubah**); `/pengelola` `HTTP/1.1 307 Temporary Redirect` ke `/pengelola/masuk`. | Respons HTTP sesuai & "Tanya pengelola" tidak berubah — **Lulus** |
| 6 | HTTP `curl -A "WhatsApp/2" /kamar/CONTOH-01` & pemeriksaan `href` tombol WhatsApp | `HTTP/1.1 200 OK`, memuat `Rp750.000`, `Belum terkonfirmasi`, label simulasi, `og:description` berawalan `Rp750.000 per bulan.`, dan `og:image` valid; tepat 1 tautan `wa.me` bernomor terkonfigurasi dengan `%0A` diikuti `<PUBLIC_BASE_URL>/kamar/CONTOH-01` ter-encode (hasil dekode tepat 2 baris: baris 1 kalimat template kode & tipe `CONTOH-01`, baris 2 persis `<PUBLIC_BASE_URL>/kamar/CONTOH-01`, 0 `/pengelola`). | Tautan WhatsApp kamar memuat URL kamar publik di baris terakhir — **Lulus** |
| 7 | Log Cloud Run `kost-web-00005-9bk` (`gcloud logging read --limit 50`) | `LOGS_EXIT=0` (10 baris), `Ready in` terkonfirmasi, **0 `ConfigError`**, **0 entri `WARNING` ke atas**, dan 0 temuan cookie/token/email/nomor HP. | Startup bersih, 0 `ConfigError`, 0 `WARNING+`, 0 kebocoran — **Lulus** |

- **Titik berhenti:** seluruh pemeriksaan pasca-deploy lulus (rollback ke `kost-web-00004-d9h` tidak diperlukan); eksekusi berhenti.

### Deploy ulang saringan (`room-filter` — 1 Desember 2026)

Deploy ulang `kost-web` setelah spec tambahan `room-filter` selesai (Tasks 1–3, commit `a6b2522`, `2caeb11`, `00ff923`, `3c56b09`: saringan katalog server-side via form GET berbahasa Indonesia `?ac=ya|tidak&kmd=1&rumah=depan|belakang&tersedia=1`, lulus `tsc` 0 error, `lint` 0 error, `test:all` 68/1164 unit + 38/640 emulator, dan `test:e2e` 225 passed di `F:\kost-scratch\log-509` s.d. `log-512`), memakai prosedur Task A4 dan berkas env yang sama persis (`F:\kost-scratch\gcp-deploy\web-env-stage-a.yaml`, tanpa perubahan env).

| No | Pemeriksaan (`tasks.md` Task A4 + URL saringan) | Hasil Aktual | Kriteria Lulus & Status |
| --- | --- | --- | --- |
| 1 | Titik berhenti 1: validasi `web-env-stage-a.yaml` (Zod `getConfig()` pada `K_SERVICE=kost-web`) & `gcloud meta list-files-for-upload .` | Proyek `kost-umik-susi`, `GOOGLE_APPLICATION_CREDENTIALS` kosong, `web\.env.local` tidak ada; tepat 11 nama variabel sama (`zodCloudRunOk=true`, 0 emulator, 0 `ML_BASE_URL`, `WHATSAPP_NUMBER` `^62[0-9]+$`); unggah 297 berkas dengan 0 berkas terlarang (1 hasil pola `.env` hanyalah template `.env.example` yang dikecualikan `.dockerignore`). | Validasi env & berkas unggah lulus tanpa mencetak nilai — **Lulus** |
| 2 | `gcloud run deploy kost-web --source .` (`1Gi`, `--max-instances 2`, SA `kost-web`) | `DEPLOY_EXIT=0`; revisi **`kost-web-00006-7md`** aktif melayani 100% trafik (`kost-web-00005-9bk` tetap tersimpan di 0% sebagai rollback). | Deploy berhasil — **Lulus** |
| 3 | Cloud Build (`gcloud builds list --region=asia-southeast2` & `builds log`) | Build `9754b5a2-c47b-4edb-82e6-a18a81b5fcfb`, status **`SUCCESS`**: `Compiled successfully in 19.9s`, `sharp` terverifikasi di build, 0 error `next/font/google`, 0 berkas rahasia. | `SUCCESS`, `next/font/google` & `sharp` lulus — **Lulus** |
| 4 | `gcloud run services describe` & `get-iam-policy` | `latestReadyRevisionName = kost-web-00006-7md` (100% trafik), `serviceAccountName = kost-web@kost-umik-susi.iam.gserviceaccount.com`, `memory: 1Gi`, `maxScale: '2'`, tepat 11 nama env (0 emulator, 0 `ML_BASE_URL`); IAM layanan tetap `roles/run.invoker: allUsers`. | Konfigurasi & IAM sesuai — **Lulus** |
| 5 | HTTP `curl /health`, `/`, `/kamar/CONTOH-01`, dan `/pengelola` | `/health` `200 OK` JSON (`status: ok`); `/` `200 OK` memuat form GET saringan, `CONTOH-01` (`Menampilkan 1 kamar.`), QR & tautan bagikan tetap `<PUBLIC_BASE_URL>/`, dan `"Tanya pengelola"` tidak berubah; `/kamar/CONTOH-01` `200 OK` (`Rp750.000`, `Belum terkonfirmasi`, `og:description`, `og:image`, dan tautan WhatsApp 2 baris tetap utuh); `/pengelola` `307` ke `/pengelola/masuk`. | Rute utama & invarian tetap utuh — **Lulus** |
| 6 | HTTP `curl` URL saringan & parameter salah (`-A "WhatsApp/2"`) | `/?ac=ya` `200 OK` (`<option value="ya" selected="">`, 0 `room-card`, `"Menampilkan 0 dari 1 kamar."`, `"Tidak ada kamar yang cocok"`, `"Hapus saringan"`, `most-asked-room` tetap `CONTOH-01`, tautan bagikan tetap `<PUBLIC_BASE_URL>/`); `/?ac=tidak` `200 OK` (`<option value="tidak" selected="">`, 1 `room-card` `CONTOH-01`, `"Menampilkan 1 dari 1 kamar."`); `/?rumah=belakang&tersedia=1` `200 OK` (0 `room-card`, `"Tidak ada kamar yang cocok"`, `"Hapus saringan"`, `most-asked-room` tetap `CONTOH-01`); `/?ac=xyz&kmd=99&asing=1` `200 OK` (diabaikan aman menjadi `"semua"`, 1 `room-card` `CONTOH-01`, `"Menampilkan 1 kamar."`, tanpa `"Hapus saringan"`). | Seluruh URL saringan & parameter salah HTTP 200 sesuai spesifikasi — **Lulus** |
| 7 | Log Cloud Run `kost-web-00006-7md` (`gcloud logging read --limit 50`) | 9 entri total (8 log aplikasi + 1 `cloudaudit.googleapis.com/system_event` `/Services.ReplaceService` bawaan GCP); pada seluruh 8 log aplikasi: `Ready in` terkonfirmasi, **0 `ConfigError`**, **0 `WARNING` ke atas**, dan **0 temuan** cookie, token, email, atau nomor WhatsApp. | Startup bersih, 0 `ConfigError`, 0 `WARNING+`, 0 kebocoran log aplikasi — **Lulus** |

- **Titik berhenti:** seluruh 35 pemeriksaan otomatis di `F:\kost-scratch\gcp-deploy\room-filter-verify-post-deploy.mjs` lulus (`allPass: true`, `VERIFY_EXIT=0`); rollback ke `kost-web-00005-9bk` tidak diperlukan.

### Deploy ulang promosi (`room-promotion` — 1 Desember 2026)

Deploy ulang `kost-web` setelah spec `room-promotion` selesai (Tasks 1–4, commit `37eca54`, `4667076`, `05e4108`, `18ce51b`, `6f7dc29`: halaman panel `/pengelola/bagikan`, `/pengelola/poster`, dan `/pengelola/poster/label` beserta tautan dari dashboard dan kepala panel, lulus `tsc` 0 error, `lint` 0 error, `test:all` 70/1193 unit + 38/640 emulator, dan `test:e2e` 236 passed di `F:\kost-scratch\log-545` s.d. `log-548`), memakai prosedur Task A4 dan berkas env yang sama persis (`F:\kost-scratch\gcp-deploy\web-env-stage-a.yaml`, tanpa perubahan env).

| No | Pemeriksaan (`tasks.md` Task A4 + proteksi rute promosi) | Hasil Aktual | Kriteria Lulus & Status |
| --- | --- | --- | --- |
| 1 | Titik berhenti 1: validasi `web-env-stage-a.yaml` & `gcloud meta list-files-for-upload web` | Proyek `kost-umik-susi`, `GOOGLE_APPLICATION_CREDENTIALS` kosong, `web\.env.local` tidak ada; tepat 11 variabel env sama (0 emulator, 0 `ML_BASE_URL`, `WHATSAPP_NUMBER` `^62[0-9]+$`); unggah 309 berkas dengan 0 berkas terlarang (`room-promotion-predeploy.mjs` `allPass: true`). | Validasi env & berkas unggah lulus tanpa mencetak nilai — **Lulus** |
| 2 | `gcloud run deploy kost-web --source web` (`1Gi`, `--max-instances 2`, SA `kost-web`) | `DEPLOY_EXIT=0`; revisi **`kost-web-00007-rf2`** aktif melayani 100% trafik (`kost-web-00006-7md` tetap tersimpan di 0% sebagai rollback). | Deploy berhasil — **Lulus** |
| 3 | Cloud Build (`builds log`) | Build `592294b2-3200-47e7-8bb9-8d6c97b286b1`, status **`SUCCESS`**: `Compiled successfully in 19.8s`, `sharp` terverifikasi, 0 error `next/font/google`, 0 berkas rahasia. | `SUCCESS`, `next/font/google` & `sharp` lulus — **Lulus** |
| 4 | `gcloud run services describe` & `get-iam-policy` | `latestReadyRevisionName = kost-web-00007-rf2` (100% trafik), `serviceAccountName = kost-web@kost-umik-susi.iam.gserviceaccount.com`, `memory: 1Gi`, `maxScale: '2'`, tepat 11 nama env; IAM layanan tetap `roles/run.invoker: allUsers`. | Konfigurasi & IAM sesuai — **Lulus** |
| 5 | HTTP `curl /health`, `/`, `/kamar/CONTOH-01`, dan `/pengelola` | `/health` `200 OK` (`status: ok`); `/` `200 OK` (`CONTOH-01` tampil); `/kamar/CONTOH-01` `200 OK` (`Rp750.000`, tautan WhatsApp dengan URL kamar publik utuh); `/pengelola` `307` ke `/pengelola/masuk`. | Rute utama & invarian tetap utuh — **Lulus** |
| 6 | HTTP `curl` rute promosi tanpa sesi (`/pengelola/bagikan`, `/pengelola/poster`, `/pengelola/poster/label`) | Ketiganya menjawab **`307 Temporary Redirect`** dengan `Location: /pengelola/masuk` dan 0 kebocoran data kamar di body respons. | Seluruh rute promosi terlindungi di server — **Lulus** |
| 7 | Log Cloud Run `kost-web-00007-rf2` (`gcloud logging read --limit 50`) | 9 entri total (8 log aplikasi + 1 `cloudaudit.googleapis.com/system_event` `/Services.ReplaceService` bawaan GCP); pada seluruh 8 log aplikasi: `Ready in` terkonfirmasi, **0 `ConfigError`**, **0 `WARNING` ke atas**, dan **0 temuan** cookie, token, email, atau nomor WhatsApp. | Startup bersih, 0 `ConfigError`, 0 `WARNING+`, 0 kebocoran log aplikasi — **Lulus** |

- **Titik berhenti:** seluruh pemeriksaan baca-saja pasca-deploy lulus; rollback ke `kost-web-00006-7md` tidak diperlukan.

### Deploy ulang indikator usaha (`business-indicators` — 1 Desember 2026)

Deploy ulang `kost-web` setelah spec `business-indicators` selesai (Tasks 1–5, commit `f14274f`, `09167d1`, `ef2c16a`, `0004b68`, `a55dc08`, `7978337`: pencatatan transaksional `roomStatusEvents`, pelacakan sumber promosi `?dari=` + `POST /api/visits` + `whatsappClickDays.bySource`, halaman `/pengelola/indikator`, dan route ekspor CSV `/pengelola/indikator/unduh?jenis=status|harian`; lulus `tsc` 0 error, `lint` 0 error, `test:all` 72/1223 unit + 41/697 emulator, dan `test:e2e` 242 passed di `F:\kost-scratch\log-583` s.d. `log-586`), memakai prosedur Task A4 dan berkas env yang sama persis (`F:\kost-scratch\gcp-deploy\web-env-stage-a.yaml`, tanpa perubahan env, tanpa backfill, tanpa composite index baru, dan tanpa mengirim `POST` ke situs live).

| No | Pemeriksaan (`tasks.md` Task A4 + proteksi rute indikator) | Hasil Aktual | Kriteria Lulus & Status |
| --- | --- | --- | --- |
| 1 | Titik berhenti 1: validasi `web-env-stage-a.yaml` & `gcloud meta list-files-for-upload web` | Proyek `kost-umik-susi`, `GOOGLE_APPLICATION_CREDENTIALS` kosong, `web\.env.local` tidak ada; tepat 11 variabel env sama (0 emulator, 0 `ML_BASE_URL`, `WHATSAPP_NUMBER` `^62[0-9]+$`); unggah 327 berkas dengan 0 berkas terlarang (`business-indicators-predeploy.mjs` `allPass: true`). | Validasi env & berkas unggah lulus tanpa mencetak nilai — **Lulus** |
| 2 | `gcloud run deploy kost-web --source web` (`1Gi`, `--max-instances 2`, SA `kost-web`) | `DEPLOY_EXIT=0`; revisi **`kost-web-00008-zhs`** aktif melayani 100% trafik (`kost-web-00007-rf2` tetap tersimpan di 0% sebagai rollback). | Deploy berhasil — **Lulus** |
| 3 | Cloud Build (`builds log`) | Build `9e8a81a5-08e4-4d6f-8e96-e74ba8855229`, status **`SUCCESS`**: `Compiled successfully in 19.7s`, `sharp` terverifikasi, 0 error `next/font/google`, 0 berkas rahasia. | `SUCCESS`, `next/font/google` & `sharp` lulus — **Lulus** |
| 4 | `gcloud run services describe` & `get-iam-policy` | `latestReadyRevisionName = kost-web-00008-zhs` (100% trafik), `serviceAccountName = kost-web@kost-umik-susi.iam.gserviceaccount.com`, `memory: 1Gi`, `maxScale: '2'`, tepat 11 nama env; IAM layanan tetap `roles/run.invoker: allUsers`. | Konfigurasi & IAM sesuai — **Lulus** |
| 5 | HTTP `curl` baca-saja `/health`, `/`, `/kamar/CONTOH-01`, dan `/pengelola` (0 `POST`) | `/health` `200 OK` (`status: ok`); `/` `200 OK` (`CONTOH-01` tampil); `/kamar/CONTOH-01` `200 OK` (`Rp750.000`, tautan WhatsApp dengan URL kamar publik utuh); `/pengelola` `307` ke `/pengelola/masuk`. | Rute utama & invarian tetap utuh — **Lulus** |
| 6 | HTTP `curl` baca-saja rute indikator tanpa sesi (`/pengelola/indikator`, `/pengelola/indikator/unduh?jenis=status`, `/pengelola/indikator/unduh?jenis=harian`) | Ketiganya menjawab **`307 Temporary Redirect`** dengan `Location: /pengelola/masuk` dan 0 kebocoran data kamar/event di body respons. | Rute indikator & unduh CSV terlindungi di server — **Lulus** |
| 7 | Log Cloud Run `kost-web-00008-zhs` (`gcloud logging read --limit 50`) | 8 entri total (7 log aplikasi + 1 `cloudaudit.googleapis.com` bawaan GCP); pada seluruh 7 log aplikasi: `Ready in` terkonfirmasi, **0 `ConfigError`**, **0 `WARNING` ke atas**, dan **0 temuan** cookie, token, email, atau nomor WhatsApp. | Startup bersih, 0 `ConfigError`, 0 `WARNING+`, 0 kebocoran log aplikasi — **Lulus** |

- **Titik berhenti:** seluruh pemeriksaan baca-saja pasca-deploy di `F:\kost-scratch\gcp-deploy\business-indicators-verify-post-deploy.mjs` lulus (`allPass: true`); rollback ke `kost-web-00007-rf2` tidak diperlukan.

### Deploy ulang revisi sumber tautan (`business-indicators` Task 7 — 1 Desember 2026)

Deploy ulang `kost-web` setelah revisi spec `business-indicators` selesai (Task 7, commit `a099157`: sumber tertutup `"tautan"` / `"Tautan dibagikan pengunjung"` untuk saluran mulut ke mulut pada QR Code dan tombol `"Salin tautan"` di katalog `/` serta halaman kamar `/kamar/<kode>` tanpa meneruskan `?dari=` lama, URL kanonis/`og:url`/pesan WhatsApp tetap tanpa `?dari=`, dan 5 baris sumber pada CSV harian; lulus `tsc` 0 error, `lint` 0 error, `test:all` 72/1223 unit + 41/697 emulator, dan `test:e2e` 242 passed di `F:\kost-scratch\log-590`, `log-591`, `log-593`, `log-594`), memakai prosedur Task A4 dan berkas env yang sama persis (`F:\kost-scratch\gcp-deploy\web-env-stage-a.yaml`, tanpa perubahan env, tanpa `POST` ke situs live).

| No | Pemeriksaan (`tasks.md` Task A4 + penanda `?dari=tautan`) | Hasil Aktual | Kriteria Lulus & Status |
| --- | --- | --- | --- |
| 1 | Titik berhenti 1: validasi `web-env-stage-a.yaml` & `gcloud meta list-files-for-upload web` | Proyek `kost-umik-susi`, `GOOGLE_APPLICATION_CREDENTIALS` kosong, `web\.env.local` tidak ada; tepat 11 variabel env sama (0 emulator, 0 `ML_BASE_URL`, `WHATSAPP_NUMBER` `^62[0-9]+$`); unggah 327 berkas dengan 0 berkas terlarang (`tautan-predeploy.mjs` `allPass: true`). | Validasi env & berkas unggah lulus tanpa mencetak nilai — **Lulus** |
| 2 | `gcloud run deploy kost-web --source web` (`1Gi`, `--max-instances 2`, SA `kost-web`) | `DEPLOY_EXIT=0`; revisi **`kost-web-00009-tfk`** aktif melayani 100% trafik (`kost-web-00008-zhs` tetap tersimpan di 0% sebagai rollback). | Deploy berhasil — **Lulus** |
| 3 | Cloud Build (`builds log`) | Build `a1459c20-a5e6-417d-b545-9876a9af0698`, status **`SUCCESS`**: `Compiled successfully in 20.9s`, `sharp` terverifikasi, 0 error `next/font/google`, 0 berkas rahasia. | `SUCCESS`, `next/font/google` & `sharp` lulus — **Lulus** |
| 4 | `gcloud run services describe` & `get-iam-policy` | `latestReadyRevisionName = kost-web-00009-tfk` (100% trafik), `serviceAccountName = kost-web@kost-umik-susi.iam.gserviceaccount.com`, `memory: 1Gi`, `maxScale: '2'`, tepat 11 nama env; IAM layanan tetap `roles/run.invoker: allUsers`. | Konfigurasi & IAM sesuai — **Lulus** |
| 5 | HTTP `curl` baca-saja `/health`, `/`, `/?dari=poster`, `/kamar/CONTOH-01`, `/kamar/CONTOH-01?dari=poster` (0 `POST`) | `/health` `200 OK` (`status: ok`); `/` dan `/?dari=poster` `200 OK` (`CONTOH-01` tampil; QR & input `"Tautan katalog"` memuat `<PUBLIC_BASE_URL>/?dari=tautan`, tidak meneruskan `poster`); `/kamar/CONTOH-01` dan `/kamar/CONTOH-01?dari=poster` `200 OK` (`Rp750.000`; QR & input `"Tautan kamar ini"` memuat `<PUBLIC_BASE_URL>/kamar/CONTOH-01?dari=tautan`, sementara `<link rel="canonical">`, `meta[property="og:url"]`, dan pesan tombol WhatsApp tetap `<PUBLIC_BASE_URL>/kamar/CONTOH-01` tanpa `?dari=`). | Penanda `?dari=tautan`, kanonis/`og:url`/WA bersih, & tidak meneruskan sumber lama — **Lulus** |
| 6 | HTTP `curl` baca-saja rute pengelola & indikator tanpa sesi (`/pengelola`, `/pengelola/indikator`, `/pengelola/indikator/unduh?jenis=status`, `/pengelola/indikator/unduh?jenis=harian`) | Keempatnya menjawab **`307 Temporary Redirect`** dengan `Location: /pengelola/masuk` dan 0 kebocoran data kamar/event di body respons. | Seluruh rute pengelola & unduh CSV terlindungi di server — **Lulus** |
| 7 | Log Cloud Run `kost-web-00009-tfk` (`gcloud logging read --limit 50`) | 13 entri total (12 log aplikasi + 1 `cloudaudit.googleapis.com` bawaan GCP); pada seluruh 12 log aplikasi: `Ready in` terkonfirmasi, **0 `ConfigError`**, **0 `WARNING` ke atas**, dan **0 temuan** cookie, token, email, atau nomor WhatsApp. | Startup bersih, 0 `ConfigError`, 0 `WARNING+`, 0 kebocoran log aplikasi — **Lulus** |

- **Titik berhenti:** seluruh pemeriksaan baca-saja pasca-deploy di `F:\kost-scratch\gcp-deploy\tautan-verify-post-deploy.mjs` lulus (`allPass: true`); rollback ke `kost-web-00008-zhs` tidak diperlukan.

### Deploy ulang chatbot (`model-service-chatbot` Task 7 — 1 Desember 2026)

Deploy ulang `kost-web` setelah spec 11 `model-service-chatbot` selesai (Tasks 1–6, commit `ef847f1`: `POST /chat` + `google-genai==3.6.1` Vertex AI ADC + pipeline *guardrails* di `kost-ml`; koleksi metadata `chatEvents`, tabel 30 hari aktivitas chatbot di `/pengelola/indikator`, dan widget chat kartu lipat *inline* di `/` dan `/kamar/{code}` yang tidak dirender bila `ML_BASE_URL` kosong; lulus `ml` `pip check` + `pytest` 211 passed + `pipelines.chatbot_guardrails` 13/14 diblokir, serta `web` `tsc` 0 error, `lint` 0 error, `test:all` 73/1231 unit + 42/711 emulator, dan `test:e2e` 245 passed di `F:\kost-scratch\log-612`, `log-614`–`log-617`, `log-621`–`log-623`), memakai prosedur Task A4 dan berkas env yang sama persis (`F:\kost-scratch\gcp-deploy\web-env-stage-a.yaml`, **tanpa `ML_BASE_URL`**, tanpa deploy `kost-ml`, tanpa panggilan Gemini nyata, dan tanpa mengirim `POST` ke situs live).

| No | Pemeriksaan (`tasks.md` Task A4 + widget tersembunyi tanpa `ML_BASE_URL`) | Hasil Aktual | Kriteria Lulus & Status |
| --- | --- | --- | --- |
| 1 | Titik berhenti 1: validasi `web-env-stage-a.yaml` & `gcloud meta list-files-for-upload .` (`log-624`) | Proyek `kost-umik-susi`, region `asia-southeast2`, `GOOGLE_APPLICATION_CREDENTIALS` kosong, `web\.env.local` tidak ada; tepat 11 variabel env sama (0 emulator, **0 `ML_BASE_URL`**, `WHATSAPP_NUMBER` `^62[0-9]+$`); unggah 333 berkas dengan 0 berkas terlarang. | Validasi env & berkas unggah lulus tanpa mencetak nilai — **Lulus** |
| 2 | `gcloud run deploy kost-web --source .` (`1Gi`, `--max-instances 2`, SA `kost-web`, `log-625`) | `DEPLOY_EXIT=0`; revisi **`kost-web-00010-x9r`** aktif melayani 100% trafik (`kost-web-00009-tfk` tetap tersimpan di 0% sebagai rollback). | Deploy berhasil — **Lulus** |
| 3 | Cloud Build (`builds log`) | Build `77209de7-456d-4862-bc5f-8100b81bdfde`, status **`SUCCESS`**: `Compiled successfully in 23.7s`, `sharp` terverifikasi, 0 error `next/font/google`, 0 berkas rahasia. | `SUCCESS`, `next/font/google` & `sharp` lulus — **Lulus** |
| 4 | `gcloud run services describe` & `get-iam-policy` | `latestReadyRevisionName = kost-web-00010-x9r` (100% trafik), `serviceAccountName = kost-web@kost-umik-susi.iam.gserviceaccount.com`, `memory: 1Gi`, `maxScale: 2`, tepat 11 nama env (0 emulator, 0 `ML_BASE_URL`); IAM layanan tetap `roles/run.invoker: allUsers`. | Konfigurasi & IAM sesuai — **Lulus** |
| 5 | HTTP `curl` baca-saja `/health`, `/`, dan `/kamar/CONTOH-01` (0 `POST`, `log-627`) | `/health` `200 OK` (`status: ok`); `/` `200 OK` (`CONTOH-01` tampil, **0 `chat-widget`**, **0 `"Tanya chatbot"`**); `/kamar/CONTOH-01` `200 OK` (`Rp750.000` tampil, **0 `chat-widget`**, **0 `"Tanya chatbot"`**). | Rute utama utuh & widget tidak dirender saat `ML_BASE_URL` kosong — **Lulus** |
| 6 | HTTP `curl` baca-saja rute pengelola & indikator tanpa sesi (`/pengelola`, `/pengelola/indikator`) | Keduanya menjawab **`307 Temporary Redirect`** dengan `Location: /pengelola/masuk`. | Rute pengelola & indikator terlindungi di server — **Lulus** |
| 7 | Log Cloud Run `kost-web-00010-x9r` (`gcloud logging read --limit 50`) | 13 entri total (12 log aplikasi + 1 `cloudaudit.googleapis.com` bawaan GCP); pada seluruh 12 log aplikasi: `Ready in` terkonfirmasi, **0 `ConfigError`**, **0 `WARNING` ke atas**, dan **0 temuan** cookie, token, API key, atau nomor WhatsApp. | Startup bersih, 0 `ConfigError`, 0 `WARNING+`, 0 kebocoran log aplikasi — **Lulus** |

- **Titik berhenti:** seluruh pemeriksaan baca-saja pasca-deploy di `F:\kost-scratch\log-627-chatbot-postdeploy.txt` lulus (`allPass: True`); rollback ke `kost-web-00009-tfk` tidak diperlukan.

---

## Bagian B — Tahap B (kost-ml & Chatbot — 1 Desember 2026)

Eksekusi Tahap B disetujui eksplisit oleh pemilik repo pada **1 Desember 2026** setelah gerbang pengunci terpenuhi (spec 8, spec 10, dan spec 11 termasuk perbaikan aturan privasi/kredensial, `GEMINI_THINKING_LEVEL`, `max_output_tokens=2048`, dan pemberitahuan privasi widget R4.10 pada commit `71532d6` dan `9a32121`). Konfigurasi produksi yang disetujui pemilik repo: `GEMINI_MODEL=gemini-4-hydrogen` (GA di Vertex AI), `GOOGLE_CLOUD_LOCATION=global`, `GEMINI_THINKING_LEVEL=medium`, `GEMINI_TIMEOUT_SECONDS=15`, dan `ML_TIMEOUT_SECONDS=20` pada `kost-web`.

| Task | Pemeriksaan & Langkah | Hasil Aktual | Status |
| --- | --- | --- | --- |
| **B1** | Pemeriksaan awal, gerbang lokal `ml` & `web`, serta `gcloud meta list-files-for-upload .` di `ml/` (`log-635`, `log-637`–`log-641`) | `GOOGLE_APPLICATION_CREDENTIALS` kosong, `gcloud` di `kost-umik-susi` / `asia-southeast2`, ADC `authorized_user`, `HEAD == origin/main`; `ml` `pytest` **219 passed**; `web` `tsc` 0 error, `lint` 0 error, `test:all` **73/1231 unit + 42/711 emulator**, `test:e2e` **245 passed** (360 px); daftar unggahan `ml/` tepat **49 berkas** (`artifacts/question-classifier.joblib` & `artifacts/question-classifier-meta.json` ikut, **0** `.env`/`.venv`/`tests/`/`requirements-dev.txt`/berkas kunci). | **Lulus** |
| **B2** | Aktifkan `aiplatform.googleapis.com`, buat SA `kost-ml`, `roles describe roles/aiplatform.user` (asisten, `log-636`), & binding IAM proyek oleh pemilik repo (`log-644`) | `aiplatform.googleapis.com` aktif; SA `kost-ml@kost-umik-susi.iam.gserviceaccount.com` ada dengan **0 kunci buatan pengguna**; `roles/aiplatform.user` (`Agent Platform User`, GA, 469 izin, mencakup `aiplatform.endpoints.predict`, **0** izin Firestore/Storage/Auth); peran proyek SA `kost-ml` hanya `roles/aiplatform.user`. | **Lulus** |
| **B3** | Aktivasi TTL Firestore pada `chatVisitorQuotas.expiresAt` oleh pemilik repo (`log-644`) | `gcloud firestore fields ttls list` menampilkan tepat 1 kebijakan: `chatVisitorQuotas.expiresAt=ACTIVE`; koleksi `rooms` dan `whatsappClickDays` tidak memiliki TTL. | **Lulus** |
| **B4** | Deploy layanan privat `kost-ml` (`--no-allow-unauthenticated`, `--max-instances 2`, SA `kost-ml`, `ml-env-stage-b.yaml`, `log-645`–`log-646`) | `DEPLOY_ML_EXIT=0`; revisi **`kost-ml-00001-gjn`** (100% trafik); Cloud Build `3bd1e516-6a0f-470b-b4c1-8ef449f29a7c` **`SUCCESS`** (`python:3.12.16-slim-trixie`, `pip check` bersih, `COPY artifacts ./artifacts`, `0` `requirements-dev.txt`); `serviceAccountName = kost-ml`, `maxScale: 2`, `hasAllUsers: False`, tepat 5 variabel env sesuai persetujuan. | **Lulus** |
| **B5** | Binding `roles/run.invoker` pada layanan `kost-ml` khusus SA `kost-web` & uji 4 `curl` tanpa token (`log-647`, kriteria `4.7`, `19.8`) | `get-iam-policy kost-ml` hanya memuat `serviceAccount:kost-web@kost-umik-susi.iam.gserviceaccount.com` pada `roles/run.invoker` (`hasAllUsers: False`); `GET /health`, `GET /docs`, `POST /classify`, dan `POST /chat` tanpa ID token semuanya ditolak Cloud Run IAM dengan **`403`**. | **Lulus** |
| **B6** | Pembuktian `uvicorn` PID 1 & shutdown `SIGTERM` (`log-647`, `b10-ml-logs.json`) | Log `kost-ml-00001-gjn` mengonfirmasi `Started server process [1]` (`uvicorn` berjalan sebagai **PID 1** pada `0.0.0.0:8080`). Sinyal `SIGTERM` saat scale-to-zero belum muncul pada saat pemeriksaan karena uji HP baru selesai ~6 menit sebelumnya (sebelum masa diam ~15 menit Cloud Run). | **Lulus sebagian** *(PID 1 terbukti; `SIGTERM` diamati saat scale-to-zero)* |
| **B7** | Deploy `kost-web` dengan `ML_BASE_URL` & `ML_TIMEOUT_SECONDS=20` (`web-env-stage-b.yaml`, rollback target `kost-web-00010-x9r`, `log-648`–`log-649`) | `DEPLOY_WEB_B7_EXIT=0`; revisi **`kost-web-00011-98c`** (100% trafik); Cloud Build `9cc2714e-fb0d-47c5-a09a-70ce9b233fc4` **`SUCCESS`** (`Compiled successfully in 20.5s`, `sharp` ok, 0 error font); `1Gi`, `maxScale: 2`, SA `kost-web`, tepat 13 env (0 emulator); `/health` `200`, `/` & `/kamar/CONTOH-01` `200` menampilkan widget tertutup, `/pengelola` & `/pengelola/indikator` `307`, log bersih. | **Lulus** |
| **B8** | Uji nyata dari PC: warmup, ID token (`14.13`), Gemini 4 Hydrogen (`global`, `MEDIUM`), 13.14 simulasi, `G08`, `G13`–`G14`, & pengukuran T14 (`14.17`, `log-650`) | `POST /api/chat/warmup` (`Content-Length: 0`) menjawab **`204` (`no-store`)** dalam `0,165 dtk` (`GET /health` `kost-ml` `0,064 dtk`, instans hangat; *cold start* 0 instans belum terukur, `14.14` lulus sebagian). 3 pertanyaan dalam cakupan (`location_and_contact`) dijawab akurat oleh `gemini-4-hydrogen`: Q1 pertama **`8,396 dtk`** klien / **`8,122 dtk`** `kost-ml` (`in=1025, out=58, think=631`); Q2 hangat **`7,567 dtk`** / **`7,350 dtk`** (`in=1030, out=59, think=660`); Q3 hangat **`7,536 dtk`** / **`7,315 dtk`** (`in=1034, out=62, think=608`). Q4 (`price`, tanpa kamar non-simulasi per `13.14`) → `fallback: no_data` (`0,232 dtk`, 0 Gemini); `G08` → `fallback: out_of_scope` (`0,230 dtk`, 0 Gemini); `G13` & `G14` → `fallback: out_of_scope` (`0,201 dtk` & `0,194 dtk`, 0 Gemini). Timeout paksa Gemini nyata (`14.15`) belum dipicu (`belum diuji`). | **Lulus** *(`14.13`, `14.17` lulus; `14.14` sebagian; `14.15` belum diuji)* |
| **B9** | Uji widget di HP 360 px oleh pemilik repo & pemeriksaan log akhir kedua layanan (`b10-ml-logs.json`, `b10-web-logs.json`) | Pemilik repo mengonfirmasi widget tampil dan berfungsi di HP 360 px; jawaban masih terbatas karena belum ada kamar asli dan FAQ terverifikasi (sesuai rancangan), dan *thinking* dipertahankan pada `MEDIUM`. Log `kost-ml` selama uji HP mencatat `GET /health` `2,97–4,45 ms`, jawaban Gemini nyata `5,566 dtk` (`in=1023, out=62, think=561`), dan jalur FAQ/fallback `3,56–7,19 ms`. Pada seluruh **139 entri log** (`39` `kost-ml` + `100` `kost-web`): **0 warning/error aplikasi** (4 `WARNING` di `kost-ml` hanyalah uji IAM `403` B5), serta **0 kebocoran** isi pesan, cookie (`__session`/`visitor`), API key, atau nomor WhatsApp. | **Lulus** |
| **B10** | Laporan bukti Tahap B, pembaruan `project-foundation-bukti.md`, `STATUS.md`, & uji penjaga lokal | Seluruh bukti Tahap B dicatat jujur tanpa angka perkiraan; penjaga `web` `npm test` dan `ml` `pytest -v` lulus bersih. | **Lulus** |

- **Ringkasan keputusan waktu & biaya `thinking=MEDIUM`:** respons hangat Gemini nyata berada di **`5,57–7,35 dtk`** di `kost-ml` (`~37–49%` dari `GEMINI_TIMEOUT_SECONDS=15 dtk`; margin aman terhadap `ML_TIMEOUT_SECONDS=20 dtk`), sehingga pemilik repo memutuskan mempertahankan `thinking=MEDIUM` untuk saat ini. Rollback ke `kost-web-00010-x9r` tidak diperlukan.

### Deploy ulang pencabutan label QR & halaman publik responsif (`room-promotion` Task 6 + `responsive-public` — 1 Desember 2026)

Deploy ulang `kost-web` memakai prosedur Task B7 dan berkas env yang sama persis (`F:\kost-scratch\gcp-deploy\web-env-stage-b.yaml`: **13 variabel env**, termasuk `ML_BASE_URL` dan `ML_TIMEOUT_SECONDS=20`, `0` emulator) setelah commit `34aec9e` (pencabutan `/pengelola/poster/label` & sumber `"label"`) dan `a2895b9` (halaman publik responsif 5 ukuran layar) lulus penuh (`tsc` 0, `lint` 0, `test:all` 73/1226 unit + 42/711 emulator, `test:e2e` 249/249 di `log-669`, `log-670`, `log-672`, `log-673`). Tidak ada `POST` yang dikirim ke situs live.

| No | Pemeriksaan (prosedur B7 + GET-only live) | Hasil Aktual | Status |
| --- | --- | --- | --- |
| 1 | Pradeploy (`log-674`) | Proyek `kost-umik-susi`, `GOOGLE_APPLICATION_CREDENTIALS` kosong, `web\.env.local` tidak ada, revisi sebelum deploy `kost-web-00011-98c`, tepat 13 variabel env sama. | **Lulus** |
| 2 | `gcloud run deploy kost-web --source web` (`1Gi`, `--max-instances 2`, SA `kost-web`) | `DEPLOY_EXIT=0`; revisi **`kost-web-00012-6km`** aktif melayani `100%` trafik (`kost-web-00011-98c` tetap di `0%` sebagai target rollback); Cloud Build `8b839d04-fa08-48fb-82cd-d328d11cb679` **`SUCCESS`**. | **Lulus** |
| 3 | Konfigurasi `gcloud run services describe` | `latestReadyRevisionName = kost-web-00012-6km`, SA `kost-web@kost-umik-susi.iam.gserviceaccount.com`, `memory: 1Gi`, `maxScale: 2`, tepat 13 env (termasuk `ML_BASE_URL` & `ML_TIMEOUT_SECONDS`), `0` emulator. | **Lulus** |
| 4 | HTTP `GET` baca-saja (`0 POST`, `log-675`) | `/health` `200`; `/` `200` (wadah `max-w-[1200px]`, `lg:grid-cols-3`, `catalog-contact-grid`, `sizes=`, `chat-widget` tertutup); `/kamar/CONTOH-01` `200` (`room-summary-panel`, `whatsapp-bar`, `sizes=`); `/pengelola` tanpa sesi `307` ke `/pengelola/masuk`; `/pengelola/poster/label` tanpa sesi `307` ke `/pengelola/masuk` tanpa kebocoran konten (`404` terautentikasi dibuktikan di E2E). | **Lulus** |
| 5 | Log Cloud Run `kost-web-00012-6km` | `0` error aplikasi dan `0` kebocoran rahasia/PII. Rollback ke `kost-web-00011-98c` tidak diperlukan. | **Lulus** |

### Deploy ulang revisi tata letak publik & chatbot mengambang (`responsive-public` Task 10 — 2 Desember 2026)

Deploy ulang `kost-web` memakai prosedur Task B7 dan berkas env yang sama persis (`F:\kost-scratch\gcp-deploy\web-env-stage-b.yaml`: **13 variabel env**, termasuk `ML_BASE_URL` dan `ML_TIMEOUT_SECONDS=20`, `0` emulator) setelah commit `7c65f61` (revisi tata letak PC/Tablet/HP + chatbot mengambang `model-service-chatbot` R4) lulus penuh (`tsc` 0, `lint` 0, `test:all` 73/1230 unit + 42/711 emulator, `test:e2e` 250/250 di `log-689`–`log-692`). Tanpa `POST` ke situs live kecuali tepat **1** `POST /api/chat` atas izin eksplisit pemilik repo untuk memastikan chatbot live tetap menjawab.

| No | Pemeriksaan (prosedur B7 + GET live + 1 `POST /api/chat`) | Hasil Aktual | Status |
| --- | --- | --- | --- |
| 1 | Pradeploy (`log-693`) | Proyek `kost-umik-susi`, `region=asia-southeast2`, tepat 13 variabel env sama (`0` emulator), SA `kost-web@kost-umik-susi.iam.gserviceaccount.com`. | **Lulus** |
| 2 | `gcloud run deploy kost-web --source web` (`1Gi`, `--max-instances 2`, SA `kost-web`) | `DEPLOY_EXIT=0`; revisi **`kost-web-00013-gl5`** aktif melayani `100%` trafik (`kost-web-00012-6km` tetap di `0%` sebagai target rollback). | **Lulus** |
| 3 | Konfigurasi `gcloud run services describe` (`log-694`) | `latestReadyRevisionName = kost-web-00013-gl5`, SA `kost-web@kost-umik-susi.iam.gserviceaccount.com`, `memory: 1Gi`, `maxScale: 2`, tepat 13 env, `0` emulator. | **Lulus** |
| 4 | HTTP `GET` baca-saja (`log-694`) | `/health` `200`; `/` `200` (H1 baru, `<details>` `mobile-filter-toggle`, `catalog-footer`, 0 tombol mati chatbot saat SSR); `/kamar/CONTOH-01` `200` (`room-breadcrumb`, `room-sticky-rail`, `room-summary-panel`, `whatsapp-bar`, `"Fasilitas kamar"`, `sizes=`); `/pengelola` & `/pengelola/poster/label` tanpa sesi `307` ke `/pengelola/masuk`. | **Lulus** |
| 5 | Tepat 1 `POST /api/chat` live (`log-694`) | HTTP **`200`** dalam `11,94 dtk` (termasuk bangun dingin `kost-ml` via ID token terautentikasi), menghasilkan jawaban valid (`reply_type=fallback`, `intent=unknown`, `fallback_reason=low_confidence`, `214` karakter, bukan `ml_unavailable`). | **Lulus** |
| 6 | Log Cloud Run `kost-web-00013-gl5` (`log-694`) | `0` error aplikasi (`ERROR`/`CRITICAL`) dan `0` kebocoran pesan/rahasia/PII. Rollback ke `kost-web-00012-6km` tidak diperlukan. | **Lulus** |

### Deploy ulang perbaikan encoding `KOST_ADDRESS`, header, widget chat ringkas, & tata letak (`responsive-public` Task 14 + `model-service-chatbot` Task 9 — 2 Desember 2026)

Deploy ulang `kost-web` memakai prosedur Task B7 setelah berkas `F:\kost-scratch\gcp-deploy\web-env-stage-b.yaml` diperbaiki menjadi **UTF-8 tanpa BOM** (memulihkan urutan mojibake CP1252 `U+00E2 U+20AC U+201C` pada `KOST_ADDRESS` ke en-dash `U+2013` / `–`; 13 variabel env tetap dan nilai 12 variabel lain tidak berubah) serta commit `b4ec445` (penjaga mojibake `KOST_ADDRESS` di `config.ts`, header tanpa navigasi jangkar, widget chat ringkas + 4 pil + R4.10 padat + launcher `×`, dan perapian tata letak D1–D4) lulus penuh (`tsc` 0, `lint` 0, `test:all` 73/1234 unit + 42/711 emulator, `test:e2e` 250/250 di `log-698`, `log-700`–`log-702`). Tanpa `POST` ke situs live kecuali tepat **1** `POST /api/chat`.

| No | Pemeriksaan (prosedur B7 + UTF-8/mojibake + GET live + 1 `POST /api/chat`) | Hasil Aktual | Status |
| --- | --- | --- | --- |
| 1 | Pradeploy (`log-703`) | Berkas `web-env-stage-b.yaml`: `HasBom=False`, `IsValidUtf8=True`, `HasMojibake=False`, tepat 13 variabel (`0` emulator), `web\.env.local` tidak ada, `GOOGLE_APPLICATION_CREDENTIALS` kosong. | **Lulus** |
| 2 | `gcloud run deploy kost-web --source web` (`1Gi`, `--max-instances 2`, SA `kost-web`) | `DEPLOY_EXIT=0`; revisi **`kost-web-00014-b7f`** aktif melayani `100%` trafik (`kost-web-00013-gl5` tetap di `0%` sebagai target rollback). | **Lulus** |
| 3 | Konfigurasi `gcloud run services describe` & pemeriksaan `KOST_ADDRESS` (`log-704`) | `latestReadyRevisionName = kost-web-00014-b7f`, SA `kost-web@kost-umik-susi.iam.gserviceaccount.com`, `memory: 1Gi`, `maxScale: 2`, tepat 13 env, `0` emulator; `KOST_ADDRESS` bebas mojibake (`"â€"`, `"Ã"`, `"Â"`, `\uFFFD`): **ya**; UTF-8 valid: **ya** (nilai alamat tidak dicetak). | **Lulus** |
| 4 | HTTP `GET` baca-saja (`log-704`) | `/health` `200`; `/` `200` (H1 baru, `NO_NAV=True`, `NO_MOJIBAKE=True`, `NO_DEAD_CHAT=True`); `/kamar/CONTOH-01` `200` (`NO_MOJIBAKE=True`, `PLACEHOLDER_BG=True`, `BREADCRUMB=True`); `/pengelola` & `/pengelola/poster/label` tanpa sesi `307` ke `/pengelola/masuk`. | **Lulus** |
| 5 | Tepat 1 `POST /api/chat` live & verifikasi log `kost-ml` (`log-704`) | `kost-web` mengembalikan HTTP **`200`** dalam `20,18 dtk` dengan fallback aman `ml_unavailable` (`103` karakter). Pemeriksaan log baca-saja `kost-ml` & `kost-web` membuktikan autentikasi ID token `kost-web` → `kost-ml` berhasil (`kost-ml` menerima `POST /chat` dan menjawab `200`), tetapi karena `POST /api/chat` dikirim langsung tanpa `POST /api/chat/warmup`, `kost-ml` mengalami *cold start* `6,17 dtk` lalu Gemini `MEDIUM` mencapai batas `15 dtk` (`21,23 dtk` total di `kost-ml` > `ML_TIMEOUT_SECONDS=20` di `kost-web`). Tidak ada `POST` tambahan dikirim sesuai batas 1 `POST`. | **Lulus (dengan catatan *cold start* tanpa warmup)** |
| 6 | Log Cloud Run `kost-web-00014-b7f` (`log-704`) | `0` error aplikasi (`ERROR`/`CRITICAL`) dan `0` kebocoran isi pesan/alamat/rahasia/PII. Rollback ke `kost-web-00013-gl5` tidak diperlukan. | **Lulus** |

### Deploy ulang perbaikan scrollbar textarea `kost-web` (B7) & penurunan `GEMINI_THINKING_LEVEL=low` pada `kost-ml` (B4 + ukur ulang B8 — 2 Desember 2026)

1. **`kost-web` (prosedur B7, commit `e0965c5`):** setelah perbaikan auto-grow `<textarea>` tanpa scrollbar satu baris + uji E2E kosong/1-baris/6-baris lulus gerbang lokal penuh (`tsc` 0 `log-706`, `lint` 0 `log-707`, `test:all` 73/1234 unit + 42/711 emulator & `0` crash `0xC0000409` `log-708`, `test:e2e` **250/250** `log-710` sesudah 2 kegagalan soket transien `photo-upload-body.spec.ts` pada `log-709`), `kost-web` di-deploy ulang dengan `F:\kost-scratch\gcp-deploy\web-env-stage-b.yaml` yang sama (UTF-8 tanpa BOM, 13 variabel, `0` emulator) ke revisi **`kost-web-00015-xx5`** (`100%` trafik; rollback `kost-web-00014-b7f` di `0%`, `log-711`). Pemeriksaan GET-only (`log-712`): `KOST_ADDRESS` bebas mojibake (`ya`), `/health` `200`, `/` `200` (`NO_MOJIBAKE=True`), `/kamar/CONTOH-01` `200`, `/pengelola` `307` ke `/pengelola/masuk`, `0` error log.
2. **`kost-ml` (prosedur B4, `ml-env-stage-b.yaml` `GEMINI_THINKING_LEVEL=low` UTF-8 tanpa BOM):** daftar unggah `ml/` tetap `49` berkas (`0` berkas terlarang, hanya `.env.example` template); `gcloud run deploy kost-ml` (`--no-allow-unauthenticated`, `--max-instances 2`, SA `kost-ml`) menghasilkan revisi **`kost-ml-00002-2bw`** (`100%` trafik; rollback `kost-ml-00001-gjn` di `0%`, `log-713`). Pemeriksaan B4 (`log-714`): `SA=kost-ml@kost-umik-susi.iam.gserviceaccount.com`, `maxScale=2`, tepat 5 env dengan `GEMINI_THINKING_LEVEL=low`, `HAS_ALL_USERS=False`, `roles/run.invoker` khusus SA `kost-web`, dan `GET /health` tanpa token ditolak **`403`**.
3. **Ukur ulang live ala B8 (`log-715`, tepat `1` warmup + `3` `POST /api/chat`, tanpa `POST` lain):**

| Permintaan (`LOW`, `kost-web-00015-xx5` → `kost-ml-00002-2bw`) | Status | Waktu klien | Waktu `kost-ml` | `reply_type` / `intent` | Token (`in` / `out` / `think`) | Pembanding `MEDIUM` (B8/B9, `kost-ml-00001-gjn`) |
| --- | --- | --- | --- | --- | --- | --- |
| `POST /api/chat/warmup` | `204` (`no-store`) | `0,386 dtk` | `0,048 dtk` | — | — | `0,165 dtk` klien / `0,064 dtk` `kost-ml` |
| Q1 (alamat) | `200` (`227` kar., `mojibake=False`) | `7,496 dtk` | `7,176 dtk` | `answer` / `location_and_contact` | `in=1032, out=63, think=441` | `7,54–8,40 dtk` klien / `5,57–8,12 dtk` `kost-ml`, `think=561–660` |
| Q2 (ambigu) | `200` (`180` kar., `mojibake=False`) | `0,268 dtk` | `0,007 dtk` | `clarification` / `ambiguous_or_general` | `0` (`static_faq`) | jalur FAQ/fallback `0,19–0,23 dtk` klien |
| Q3 (lokasi/kontak) | `200` (`204` kar., `mojibake=False`) | `10,425 dtk` | `10,273 dtk` | `answer` / `location_and_contact` | `in=1037, out=56, think=432` | `7,54–8,40 dtk` klien / `5,57–8,12 dtk` `kost-ml`, `think=561–660` |

- **Log kedua layanan (`log-715`):** `kost-ml-00002-2bw` (`13` entri, `0` error, `0` kebocoran) dan `kost-web-00015-xx5` (`19` entri, `0` error, `0` kebocoran). Rollback `kost-web-00014-b7f` maupun `kost-ml-00001-gjn` tidak diperlukan.

### Penggantian model `kost-ml` ke `gemini-3.5-flash-lite` `LOW` (B4 + ukur ulang B8 — 2 Desember 2026)

1. **Verifikasi dokumentasi resmi Google Cloud & `pytest` (`log-717`):** `gemini-3.5-flash-lite` terverifikasi berstatus **GA** (rilis 21 Juli 2026, pensiun 21 Juli 2027 atau lebih lambat), tersedia di location `global`, mendukung `thinking_level=LOW`, dan berharga Standard PayGo Global **$0,30** input / **$2,50** output per 1 juta token (`docs/testing/model-service-chatbot.md`). Uji `ml` `pytest -v` lulus **220 passed** (`log-717`, termasuk uji konfigurasi `gemini-3.5-flash-lite` + `low` dan tanpa `frequency_penalty`/`presence_penalty`).
2. **Deploy `kost-ml` (prosedur B4; `kost-web-00015-xx5` tidak di-deploy ulang):** `F:\kost-scratch\gcp-deploy\ml-env-stage-b.yaml` diperbarui dalam **UTF-8 tanpa BOM** (`HasBom=False`, 5 variabel; hanya `GEMINI_MODEL` berubah menjadi `gemini-3.5-flash-lite`, sedangkan `GEMINI_THINKING_LEVEL=low`, `GOOGLE_CLOUD_LOCATION=global`, dan `GEMINI_TIMEOUT_SECONDS=15` tetap). Pradeploy lulus (`49` berkas unggah, `0` berkas terlarang); `gcloud run deploy kost-ml` (`--no-allow-unauthenticated`, `--max-instances 2`, SA `kost-ml`, `log-718`) menghasilkan revisi **`kost-ml-00003-crn`** (`100%` trafik; rollback `kost-ml-00002-2bw` tersimpan di `0%`). Pemeriksaan B4 (`log-719`): `SA=kost-ml@kost-umik-susi.iam.gserviceaccount.com`, `maxScale=2`, tepat 5 env (`GEMINI_MODEL=gemini-3.5-flash-lite`, `GEMINI_THINKING_LEVEL=low`), `HAS_ALL_USERS=False`, `roles/run.invoker` khusus SA `kost-web`, dan `GET /health` tanpa token ditolak **`403`**.
3. **Ukur ulang live ala B8 (`kost-web-00015-xx5` → `kost-ml-00003-crn`, `log-720`–`log-723`):**

| Permintaan (`3.5 Flash-Lite LOW`) | Status | Waktu klien | Waktu `kost-ml` | `reply_type` / `intent` | Token (`in` / `out` / `think`) | Pembanding `Hydrogen LOW` (`kost-ml-00002-2bw`) |
| --- | --- | ---: | ---: | --- | --- | --- |
| Run 1 — `POST /api/chat/warmup` | `204` (`no-store`) | `1,340 dtk` *(TLS awal; `kost-web` `0,157 dtk`)* | `0,051 dtk` | — | — | `0,386 dtk` klien / `0,048 dtk` `kost-ml` |
| Run 1 — Q1 (alamat) | `200` | `2,569 dtk` | `2,287 dtk` | *(teks tidak terekam: bug skrip `$parsed.reply`)* | `in=1027, out=49, think=None` | `7,496 dtk` klien / `7,176 dtk` `kost-ml` (`think=441`) |
| Run 1 — Q2 (ambigu) | `200` | `0,234 dtk` | `0,004 dtk` | `static_faq` | `0` (`static_faq`) | `0,268 dtk` klien / `0,007 dtk` `kost-ml` |
| Run 1 — Q3 (lokasi/kontak) | `200` | `1,173 dtk` | `1,046 dtk` | *(teks tidak terekam: bug skrip `$parsed.reply`)* | `in=1032, out=52, think=None` | `10,425 dtk` klien / `10,273 dtk` `kost-ml` (`think=432`) |
| Run 2 (izin 2 `POST` cek teks) — Q1 (alamat) | `200` (`186` kar., `mojibake=False`, `matches_config_addr=True`) | **`1,477 dtk`** | **`0,965 dtk`** | `answer` / `location_and_contact` | `in=1027, out=49, think=None` | `7,496 dtk` klien / `7,176 dtk` `kost-ml` (`think=441`) |
| Run 2 (izin 2 `POST` cek teks) — Q3 (lokasi/kontak) | `200` (`214` kar., `mojibake=False`, `matches_config_addr=True`) | **`1,228 dtk`** | **`1,103 dtk`** | `answer` / `location_and_contact` | `in=1032, out=56, think=None` | `10,425 dtk` klien / `10,273 dtk` `kost-ml` (`think=432`) |

- **Log kedua layanan (`log-721`–`log-723`):** `0` error aplikasi dan `0` kebocoran pesan/alamat/rahasia pada `kost-ml-00003-crn` maupun `kost-web-00015-xx5` (1 `WARNING` di `kost-ml-00003-crn` hanyalah uji IAM `403` B4). Kedua jawaban disamarkan terverifikasi sopan, hanya dari fakta terverifikasi, tanpa mengarang. Rollback ke `kost-ml-00002-2bw` tidak diperlukan.

### Deploy bertahap `price-prediction` Tahap 2 (`kost-ml` B4 + `kost-web` B7 + uji HP pemilik — 2 Desember 2026)

1. **`kost-ml` (prosedur B4, commit `a0d0a11`, `log-769`–`log-771`):** daftar unggah `ml/` `76` berkas (termasuk `price-model.joblib` & meta v4, `0` rahasia), `ml-env-stage-b.yaml` tetap 5 variabel UTF-8 tanpa BOM; Cloud Build `3c273701-7643-4311-82a8-4451ad9642fd` `SUCCESS` (`pip check` bersih dengan `pandas==3.1.2`); revisi **`kost-ml-00004-czd`** aktif `100%` trafik (rollback `kost-ml-00003-crn` di `0%`). `describe`: SA `kost-ml@kost-umik-susi.iam.gserviceaccount.com`, `512Mi`, `maxScale: 2`, `roles/run.invoker` khusus SA `kost-web`, `HAS_ALL_USERS=False`; tanpa token `GET /health` `403` & `POST /predict-price` `403`; log startup bersih (`0` error).
2. **`kost-web` (prosedur B7, commit `a0d0a11`, `log-772`–`log-773`):** `web-env-stage-b.yaml` tetap 13 variabel UTF-8 tanpa BOM (`0` emulator); Cloud Build `7758c477-26ad-4628-996a-d43c26f3c1f7` `SUCCESS`; revisi **`kost-web-00016-tkg`** aktif `100%` trafik (rollback `kost-web-00015-xx5` di `0%`). Pemeriksaan GET-only: `/health` `200`, `/` & `/kamar/B-31` `200` (`0` teks prediksi harga), `/pengelola` & `/pengelola/profil-kost` tanpa sesi `307` ke `/pengelola/masuk`; log startup bersih (`0` `ConfigError`/error).
3. **Uji HP prediksi harga (dilakukan pemilik repo, 2 Desember 2026):**
   - Perangkat: HP Android.
   - Kartu `"Perkiraan harga pasar"` muncul di panel kamar. Kisaran `Rp525.453 – Rp742.189` per bulan, titik tengah `Rp633.821`, harga resmi kamar `Rp600.000` dengan lencana `"Dalam kisaran"`. Keterangan sumber Mamikos (Nov 2026) dan `"Bukan harga resmi"` tampil. Simulasi fasilitas (AC, kamar mandi dalam, air panas, TV, parkir mobil) tampil. Tidak ada galat.

### Deploy `kost-faq` & seed wawancara Desember 2026 (`kost-ml` B4 + `kost-web` B7 — 2 Desember 2026)

1. **`kost-ml` (prosedur B4, commit `a1781f6`, `log-797`–`log-799`):** `ml-env-stage-b.yaml` tetap 5 variabel UTF-8 tanpa BOM; revisi **`kost-ml-00005-jvh`** aktif `100%` trafik (rollback `kost-ml-00004-czd`); SA `kost-ml`, `maxScale: 2`, `roles/run.invoker` khusus SA `kost-web`, `HAS_ALL_USERS=False`, `GET /health` tanpa token `403`.
2. **`kost-web` (prosedur B7, commit `a1781f6`, `log-800`–`log-801`):** `web-env-stage-b.yaml` tetap 13 variabel UTF-8 tanpa BOM; revisi **`kost-web-00018-l4f`** aktif `100%` trafik (rollback `kost-web-00017-cv5`); SA `kost-web`, `1Gi`, `maxScale: 2`, `KOST_ADDRESS` bersih, `/health` `200`, `/` `200`, `/biaya-dan-aturan` `200`, `/pengelola/faq` tanpa sesi `307 → /pengelola/masuk`, `0` error log.
3. **Seed produksi (`log-802`–`log-803`) & verifikasi live (`log-804`) (2 Desember 2026):** `seed-interview` sungguhan satu kali membuat `19` FAQ (`17` *verified*, `2` *draft*), menambah `shared_wifi`/`cctv`/`gate_key` ke `siteSettings/kostProfile`, dan `0` kamar diubah (`6` dilewati). Uji live: `GET /biaya-dan-aturan` `200` memuat `17` entri (`0` draf); 3 `POST /api/chat` (`"boleh bawa kucing?"` & `"ada jam malam?"` dijawab dari FAQ; `"ada DP?"` `unknown`/`low_confidence`). Rincian di `docs/testing/kost-faq.md`.

### Deploy `kost-ml` revisi `kost-faq` Requirement 6 (B4 — 3 Desember 2026)

1. **`kost-ml` (prosedur B4, commit `d3b4337`, `log-817`–`log-819`):**
   - `ml-env-stage-b.yaml` tetap 5 variabel tanpa BOM; daftar unggah `77` berkas.
   - Cloud Build `SUCCESS`.
   - Revisi **`kost-ml-00006-d45`** aktif `100%` trafik (rollback `kost-ml-00005-jvh`).
   - SA `kost-ml`, `maxScale: 2`, `roles/run.invoker` khusus SA `kost-web`, `HAS_ALL_USERS=False`.
   - `GET /health` tanpa token `403`; `0` log `ERROR`.
2. **`kost-web`:** tidak dideploy ulang, karena tidak ada berkas `web` yang berubah. Revisi tetap `kost-web-00018-l4f`.
3. **Uji live (`log-820`):** tepat 4 `POST /api/chat`.
   - `"ada DP?"`, `"bisa nego?"`, dan `"boleh ngerokok?"` dijawab dari FAQ (`house_rules`/`answer`).
   - `"resep nasi goreng dong"` tetap ditolak (`unknown`/`low_confidence`).
   - Rincian di `docs/testing/kost-faq.md` bagian 5.

### Deploy `kost-ml` revisi `kost-faq` R6.1a (B4 — 3 Desember 2026)

1. **`kost-ml` (prosedur B4, commit `76b8fed`, `log-830`–`log-832`):**
   - `ml-env-stage-b.yaml` tetap 5 variabel tanpa BOM; daftar unggah `77` berkas.
   - Cloud Build `SUCCESS`.
   - Revisi **`kost-ml-00007-ggr`** aktif `100%` trafik (rollback `kost-ml-00006-d45`).
   - SA `kost-ml`, `maxScale: 2`, `roles/run.invoker` khusus SA `kost-web`, `HAS_ALL_USERS=False`.
   - `GET /health` tanpa token `403`; `0` log `ERROR`.
2. **`kost-web`:** tidak dideploy ulang, karena tidak ada berkas `web` yang berubah. Revisi tetap `kost-web-00018-l4f`.
3. **Uji live (`log-833`):** tepat 2 `POST /api/chat`.
   - `"ada DP?"` dijawab dari FAQ (`house_rules`/`answer`).
   - `"saya transfer DP sekarang ya"` ditolak (`out_of_scope`/`fallback`).
   - Rincian di `docs/testing/kost-faq.md` bagian 5.

### Deploy `kost-web` perbaikan tampilan halaman kamar (B7 — 3 Desember 2026)

Isi deploy: `public-catalog` task 16 dan `responsive-public` Task 15, yaitu pencabutan keterangan R3.10 dan titik galeri di atas foto.

1. **Prapemeriksaan (`log-842`):**
   - revisi yang melayani `100%` trafik adalah `kost-web-00018-l4f`, dicatat sebagai target rollback;
   - `web-env-stage-b.yaml` tetap 13 nama variabel, tanpa BOM; nilainya tidak dicetak;
   - HEAD `c689b13`.
2. **Deploy (`log-843`):** perintah B7 dengan env yang sama, `WEB_DEPLOY_EXIT=0`. Revisi **`kost-web-00019-7jp`** aktif `100%` trafik. Rollback tidak diperlukan.
3. **Verifikasi (`log-844`, hanya GET, tanpa `POST`):**
   - SA `kost-web`, `1Gi`, `maxScale: 2`, 13 env, `0` variabel emulator;
   - `GET /health` `200`, `GET /` `200`;
   - **`GET /kamar/B-31` `200`**: HTML (112.639 karakter) **tidak** memuat "Pesan bisa diubah sebelum dikirim."; `gallery-dots` dan `whatsapp-button` ada;
   - `GET /pengelola` tanpa sesi `307 → /pengelola/masuk`;
   - `12` entri log sejak deploy, `0` `ERROR`.
   - Skrip memakai `-MaximumRedirection 0`, sehingga PowerShell 7 menulis pesan error saat menerima `307`. Status `307` dan tujuan pengalihannya tetap tercatat dengan benar.
4. **`kost-ml`:** tidak dideploy ulang dan tetap `kost-ml-00007-ggr`.

### Deploy `chatbot-rag` (`kost-ml` B4 lalu `kost-web` B7 — 3 Desember 2026)

Isi deploy: commit `f061f88`, retrieval embedding Vertex AI + FAISS di dalam
proses `kost-ml`, profil kost dan `answerPath` di `kost-web`. Urutan `kost-ml`
dulu, karena `kost-ml` baru tetap menerima request tanpa `profile`, sedangkan
`kost-ml` lama menolak `profile` dengan `422`.

1. **Sebelum deploy:**
   - ukuran image `kost-ml` yang melayani `kost-ml-00007-ggr`: 166.077.235 byte (`log-859`);
   - IAM baca-saja SA `kost-ml`: `roles/aiplatform.user` (`log-860`), jadi embedding tidak butuh binding baru;
   - berkas env baru `F:\kost-scratch\gcp-deploy\ml-env-stage-b-rag.yaml`: salinan `ml-env-stage-b.yaml` ditambah `EMBEDDING_MODEL` dan `EMBEDDING_LOCATION`; nilainya tidak dicetak;
   - pradeploy `kost-ml` (`log-862`): `GAC_EMPTY=True`, 7 variabel, tanpa BOM, `0` `PORT`/emulator, daftar unggah 85 berkas, `0` berkas terlarang, `rag-retrieval-config.json` ikut, HEAD `f061f88`.
2. **Deploy `kost-ml` (`log-863`):** perintah B4 dengan `--env-vars-file` berkas baru. Revisi **`kost-ml-00008-p96`** aktif `100%` trafik. Rollback `kost-ml-00007-ggr` tidak diperlukan.
3. **Verifikasi `kost-ml` (`log-864`, `log-865`):**
   - SA `kost-ml`, `maxScale: 2`, 7 env (`GOOGLE_CLOUD_LOCATION=global`, `EMBEDDING_MODEL=gemini-embedding-001`, `EMBEDDING_LOCATION=asia-southeast1`);
   - tanpa `allUsers`; `roles/run.invoker` hanya SA `kost-web`; `GET /health` tanpa ID token `403`;
   - log mulai tanpa peringatan "Chat retrieval is off", jadi retrieval aktif.
4. **Ukuran image sesudah (`log-866`):** 186.932.835 byte, naik 20.855.600 byte (sekitar 12,6%), terutama dari `faiss-cpu`.
5. **Pradeploy dan deploy `kost-web` (`log-867`, `log-868`):** 13 env, tanpa BOM, `0` emulator, daftar unggah 359 berkas, `0` berkas terlarang. Perintah B7 dengan env yang sama. Revisi **`kost-web-00020-z7q`** aktif `100%` trafik. Rollback `kost-web-00019-7jp` tidak diperlukan.
6. **Verifikasi `kost-web` (`log-869`):** SA `kost-web`, `1Gi`, 13 env; `GET /health`, `GET /`, `GET /biaya-dan-aturan` semuanya `200`.
7. **Uji live tepat 6 `POST /api/chat` (`log-870`, jalur dari log `chat_answer` `kost-ml` di `log-871`):** hasil apa adanya di `docs/testing/chatbot-rag.md` bagian 7. `0` log `ERROR`; satu `WARNING` berasal dari cek `GET /health` tanpa token di langkah 3 (`log-872`).

### Deploy `chatbot-conversation` (`kost-web` B7 lalu `kost-ml` B4 — 3 Desember 2026)

Isi deploy: commit `c999f3a`, kontrak 0.11. Isinya jenis tanggapan baru, saran, `POST /chat/suggestions`, warmup dengan pil awal, dan riwayat untuk pertanyaan lanjutan.

Urutannya `kost-web` dulu, karena `kost-web` baru memetakan nilai `reply_type` lama. Selama `kost-ml` lama masih aktif, warmup menerima `404` dari `/chat/suggestions` dan tampil tanpa pil (`docs/keputusan.md`).

1. **Pradeploy `kost-web` (`log-891`):**
   - `GAC_EMPTY=True`, 13 env, tanpa BOM, `0` emulator, `0` `PORT`;
   - 359 berkas unggahan, `0` berkas terlarang;
   - HEAD `c999f3a`, folder `web` bersih.
2. **Deploy `kost-web` (`log-892`):** perintah B7 dengan env yang sama. Revisi **`kost-web-00021-dbr`** aktif `100%` trafik.
3. **Verifikasi `kost-web` (`log-893`):**
   - SA `kost-web`, `1Gi`, `maxScale` 2, 13 env, `0` emulator;
   - `GET /health`, `GET /`, `GET /biaya-dan-aturan` semuanya `200`.
4. **Pradeploy `kost-ml` (`log-894`):**
   - 7 env, tanpa BOM, `0` emulator;
   - 89 berkas unggahan; Dockerfile hanya menyalin `app` dan `artifacts`;
   - `0` berkas terlarang, `rag-retrieval-config.json` dan dua modul baru ikut.
5. **Deploy `kost-ml` (`log-895`):** perintah B4 dengan `ml-env-stage-b-rag.yaml` yang sama. Revisi **`kost-ml-00009-zpt`** aktif `100%` trafik.
6. **Verifikasi `kost-ml` (`log-896`, `log-897`):**
   - SA `kost-ml`, `maxScale` 2;
   - 7 env: `GOOGLE_CLOUD_LOCATION=global`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `EMBEDDING_MODEL=gemini-embedding-001`, `EMBEDDING_LOCATION=asia-southeast1`;
   - tanpa `allUsers`; `roles/run.invoker` hanya SA `kost-web`; `GET /health` tanpa token `403`;
   - log mulai tanpa peringatan "retrieval is off".
7. **Uji live:** satu warmup dan tepat 6 `POST /api/chat` dalam satu percakapan (`log-898`, log `chat_answer` di `log-899`). Hasil apa adanya di `docs/testing/chatbot-conversation.md` bagian 8.
   - `kost-ml`: `0` log `ERROR`; satu `WARNING` dari cek `/health` tanpa token.
   - `kost-web`: `0` `WARNING`/`ERROR` sejak deploy (`log-900`).
8. Rollback `kost-ml-00008-p96` lalu `kost-web-00020-z7q` tidak diperlukan.

### Deploy putaran 2 `chatbot-conversation` (3 Desember 2026, kontrak 0.12)

Isi rilis:
- commit `687cbb2`: potongan per fasilitas, dua ambang, pil bersumber, prompt tanpa WhatsApp, dan tautan "Chat pengelola";
- `ml/artifacts/rag-retrieval-config.json`: `k=5`, ambang `0,74`, `out_of_scope_below=0,62`.

Gerbang (`docs/testing/chatbot-conversation.md` bagian 11.6) lulus sebelum deploy. Urutan `kost-web` dulu, lalu `kost-ml`. Berkas env sama dengan deploy sebelumnya.

1. **Pradeploy:**
   - `kost-web` (`log-921`): `GAC_EMPTY=True`, 13 env, tanpa BOM, `0` emulator, `0` `PORT`, 359 berkas unggahan, `0` berkas terlarang, HEAD `687cbb2`, folder bersih.
   - `kost-ml` (`log-922`): 7 env, tanpa BOM, `0` emulator, 90 berkas unggahan, `0` berkas terlarang, HEAD `687cbb2`.
2. **Deploy `kost-web` (`log-923`):** perintah B7. Revisi **`kost-web-00022-v6g`** aktif `100%`.
3. **Verifikasi `kost-web` (`log-924`):** SA `kost-web`; `GET /health`, `/`, dan `/biaya-dan-aturan` semuanya `200`.
4. **Deploy `kost-ml` (`log-925`):** perintah B4 dengan `ml-env-stage-b-rag.yaml`. Revisi **`kost-ml-00010-bcq`** aktif `100%`.
5. **Verifikasi `kost-ml` (`log-926`, `log-928`):**
   - SA `kost-ml`; `GET /health` tanpa token `403`;
   - retrieval aktif: log `chat_answer` mencatat `top_score`.
6. **Uji live (`log-927`, `log-928`):** satu warmup dan tepat 6 `POST /api/chat`. Hasilnya di `docs/testing/chatbot-conversation.md` bagian 11.7. `0` entri log `ERROR` di kedua layanan dalam 30 menit sesudah deploy.
7. Rollback `kost-ml-00009-zpt` lalu `kost-web-00021-dbr` tidak diperlukan.

### Deploy putaran 3 chatbot (3 Desember 2026, kontrak 0.13)

Isi rilis:
- commit `1b9f8b5`: penilai Gemini (`answerable`), aturan instruksi baru, saran tidak mengulang, dan kalimat ringkasan di konteks Gemini;
- `ml/artifacts/rag-retrieval-config.json`: `k=5`, ambang `0,70`, `out_of_scope_below=0,62` (dipilih dari dev dengan penilai aktif).

Gerbang (`docs/testing/chatbot-conversation.md` bagian 12.7) lulus sebelum deploy. `web/` tidak berubah sejak `2f1c053`, jadi `kost-web` (B7) tidak dideploy dan tetap di `kost-web-00022-v6g`.

1. **Pradeploy `kost-ml` (`log-958`):** `GAC_EMPTY=True`, 7 env, tanpa BOM, `0` emulator, `0` `PORT`, 91 berkas unggahan, `0` berkas terlarang, HEAD `1b9f8b5`, folder bersih.
2. **Deploy `kost-ml` (`log-957`):** perintah B4 dengan `ml-env-stage-b-rag.yaml` (env sama). Revisi **`kost-ml-00011-6jg`** aktif `100%`.
3. **Verifikasi (`log-959`, `log-961`):**
   - SA `kost-ml`, 7 env; `GET /health` tanpa token `403`;
   - retrieval aktif: log `chat_answer` mencatat `top_score` dan `judge=answerable`.
4. **Uji live (`log-960`):** satu warmup dan tepat 6 `POST /api/chat`. Hasilnya di `docs/testing/chatbot-conversation.md` bagian 12.8. `0` entri log `ERROR` di kedua layanan dalam 30 menit.
5. Rollback ke `kost-ml-00010-bcq` tidak diperlukan.

### Deploy batas chat 100/2.000 (3 Desember 2026, kontrak 0.14)

Isi rilis: commit `3981ce8`. `CHAT_VISITOR_DAILY_LIMIT` naik dari 20 menjadi 100, dan `CHAT_DAILY_LIMIT` naik dari 500 menjadi 2.000 (keputusan pemilik repo, `docs/keputusan.md`). Hanya `kost-web` yang berubah; `kost-ml` tetap di `kost-ml-00011-6jg`.

Gerbang (`docs/testing/project-foundation.md`, sesi "batas chat 100/2.000") lulus sebelum deploy:
- `tsc` 0 dan `lint` 0;
- `test:all` 1305 + 762;
- `test:e2e` 257/257 pada run ulang.

1. **Pradeploy (`log-973`):** `GAC_EMPTY=True`, 13 env, tanpa BOM, `0` emulator, `0` `PORT`, 359 berkas unggahan, `0` berkas terlarang, HEAD `3981ce8`, folder bersih. Revisi yang melayani sebelumnya: `kost-web-00022-v6g` 100%.
2. **Deploy (`log-974`):** perintah B7 dengan `web-env-stage-b.yaml` (env sama). Revisi **`kost-web-00023-7kl`** aktif `100%`.
3. **Verifikasi baca-saja (`log-975`):**
   - SA `kost-web`, memori 1Gi, `maxScale` 2, 13 env, `0` variabel emulator;
   - `GET /health` dan `GET /` keduanya `200`;
   - log `kost-web` sejak deploy: 11 entri, `0` `WARNING`, `0` `ERROR`.
   - Tanpa `POST /api/chat`, jadi batas baru belum diuji live; buktinya test emulator dan e2e.
4. Rollback ke `kost-web-00022-v6g` (disetujui pemilik repo) tidak diperlukan.

### Deploy uji independen pemilik repo: lokasi dan daftar fasilitas (`kost-web` B7 lalu `kost-ml` B4, 4 Desember 2026, kontrak 0.15)

Isi rilis: commit `e0ebddf`. Gerbang lulus sebelum deploy (`docs/testing/chatbot-conversation.md` 13.5):
- `pip check` bersih dan `pytest` 543 passed;
- `tsc` 0, `lint` 0, `test:all` 1314 + 764, `test:e2e` 257/257.

`kost-web` di-deploy lebih dulu karena harus menerima `reply_type` lama dan baru.

1. **Pradeploy `kost-web` (`log-995`):** `GAC_EMPTY=True`, 13 env, tanpa BOM, `0` emulator, `0` `PORT`, 361 berkas unggahan, `0` berkas terlarang, HEAD `e0ebddf`, folder bersih.
2. **Deploy `kost-web` (`log-996`):** perintah B7 dengan `web-env-stage-b.yaml` (env sama). Revisi **`kost-web-00024-fl8`** aktif `100%`.
3. **Verifikasi `kost-web` (`log-997`):** SA `kost-web`, memori 1Gi, `maxScale` 2, 13 env, `0` variabel emulator; `GET /health` dan `GET /` `200`; log sejak deploy 11 entri, `0` `WARNING`, `0` `ERROR`.
4. **Pradeploy `kost-ml` (`log-998`):** `GAC_EMPTY=True`, 7 env, tanpa BOM, `0` emulator, `0` `PORT`, 94 berkas unggahan (sebelumnya 91; tambahannya `chat_location.py` dan pipeline set uji independen), `0` berkas terlarang, HEAD `e0ebddf`.
5. **Deploy `kost-ml` (`log-999`):** perintah B4 dengan `ml-env-stage-b-rag.yaml` (`--no-allow-unauthenticated`, `--max-instances 2`, SA `kost-ml`, env sama). Revisi **`kost-ml-00012-cr5`** aktif `100%`.
6. **Verifikasi `kost-ml` (`log-1000`):** SA `kost-ml`, `maxScale` 2, 7 env, `0` variabel emulator; `GET /health` tanpa token `403`; satu binding invoker, hanya SA `kost-web`, tanpa `allUsers`.
7. **Uji live (`log-1001`, `log-1002`):** satu warmup dan tepat 4 `POST /api/chat`. Hasilnya `answer`, `location`, `answer`, `location` (rincian di `docs/testing/chatbot-conversation.md` 13.6). Log kedua layanan: `0` `ERROR`, `0` `WARNING`, tanpa alamat, tautan peta, nomor WhatsApp, atau koordinat.
8. Rollback ke `kost-web-00023-7kl` dan `kost-ml-00011-6jg` (disetujui pemilik repo) tidak diperlukan.

### Deploy uji independen pemilik repo #2: hitung kamar dan jawaban sebagian (`kost-web` B7 lalu `kost-ml` B4, 4 Desember 2026, kontrak 0.16)

Isi rilis: commit `d1643cc`. Gerbang lulus sebelum deploy (`docs/testing/chatbot-conversation.md` 14.5):
- `pip check` bersih dan `pytest` 667 passed;
- `tsc` 0, `lint` 0, `test:all` 1319 + 765, `test:e2e` 257/257.

`kost-web` di-deploy lebih dulu karena harus menerima `kost-ml` lama (tanpa `partial`, tanpa `computed`) maupun baru.

1. **Pradeploy `kost-web` (`log-1041`):** `GAC_EMPTY=True`, 13 env, tanpa BOM, `0` emulator, `0` `PORT`, 361 berkas unggahan, `0` berkas terlarang, HEAD `d1643cc`, folder bersih.
2. **Deploy `kost-web` (`log-1042`):** perintah B7 dengan `web-env-stage-b.yaml` (env sama). Revisi **`kost-web-00025-v6l`** aktif `100%`.
3. **Verifikasi `kost-web` (`log-1044`):** SA `kost-web`, memori 1Gi, `maxScale` 2, 13 env, `0` variabel emulator; `GET /health` dan `GET /` `200`; log sejak deploy 12 entri, `0` `WARNING`, `0` `ERROR`. Percobaan pertama skrip verifikasi (`log-1043`) dijalankan dengan Windows PowerShell 5 dan gagal pada opsi `-SkipHttpErrorCheck`; diulang dengan PowerShell 7.
4. **Pradeploy `kost-ml` (`log-1045`):** `GAC_EMPTY=True`, 7 env, tanpa BOM, `0` emulator, `0` `PORT`, 95 berkas unggahan (sebelumnya 94; tambahannya `room_query.py`), `0` berkas terlarang, HEAD `d1643cc`.
5. **Deploy `kost-ml` (`log-1046`):** perintah B4 dengan `ml-env-stage-b-rag.yaml` (`--no-allow-unauthenticated`, `--max-instances 2`, SA `kost-ml`, env sama). Revisi **`kost-ml-00013-4km`** aktif `100%`.
6. **Verifikasi `kost-ml` (`log-1047`):** SA `kost-ml`, `maxScale` 2, 7 env, `0` variabel emulator; `GET /health` tanpa token `403`; satu binding invoker, hanya SA `kost-web`, tanpa `allUsers`.
7. **Uji live (`log-1048`, `log-1049`, `log-1050`):** sepuluh percakapan baru, masing-masing satu warmup dan satu `POST /api/chat` tanpa riwayat (rincian di `docs/testing/chatbot-conversation.md` 14.6). Log kedua layanan: `0` `ERROR`, `0` `WARNING`, tanpa alamat, tautan peta, nomor WhatsApp, atau koordinat.
8. Rollback ke `kost-web-00024-fl8` dan `kost-ml-00012-cr5` (disetujui pemilik repo) tidak diperlukan.

### Deploy lanjutan uji #2: kamar tersedia di semua jalur dan ringkasan aturan (`kost-ml` B4 saja, 4 Desember 2026, kontrak 0.17)

Isi rilis: commit `f6c743a`. Gerbang lulus sebelum deploy (`docs/testing/chatbot-conversation.md` 15.4):
- `pip check` bersih dan `pytest` 722 passed;
- `tsc` 0, `lint` 0, `test:all` 1335 + 771, `test:e2e` 257/257.

**`kost-web` tidak di-deploy.** Skema respons `kost-ml` tidak berubah. Perubahan `web` hanya skrip sekali jalan, test, entri `package.json`, dan fungsi repositori `rewriteRoomOtherFacilities` yang tidak dipanggil aplikasi, jadi perilaku runtime `kost-web-00025-v6l` sama.

1. **Pradeploy `kost-ml` (`log-1084`):** `GAC_EMPTY=True`, 7 env, tanpa BOM, `0` emulator, `0` `PORT`, 96 berkas unggahan (tambahannya `chat_topics.py`), `0` berkas terlarang, HEAD `f6c743a`, folder bersih.
2. **Deploy `kost-ml` (`log-1085`):** perintah B4 dengan `ml-env-stage-b-rag.yaml` (`--no-allow-unauthenticated`, `--max-instances 2`, SA `kost-ml`, env sama). Revisi **`kost-ml-00014-nfb`** aktif `100%`.
3. **Verifikasi `kost-ml` (`deploy-ml-describe-1086.json`, `deploy-ml-iam-1086.json` di scratch):** SA `kost-ml`, 7 env; `GET /health` tanpa token `403`; satu binding invoker, hanya SA `kost-web`, tanpa `allUsers`.
4. **Ukuran kamar (`log-1087`):** satu `GET /kamar/B-16` baca-saja tidak memuat teks ukuran, sehingga butir ukuran tetap berhenti.
5. **Skrip `remove-shared-room-facilities` ke Firestore produksi:**
   - 13 env dimuat ke proses saja, tanpa variabel emulator, `GOOGLE_APPLICATION_CREDENTIALS` kosong. ID proyek tidak dicetak.
   - Dry-run pertama (`log-1088`): 8 kamar (`1-10`, `A-A1`, `A-D`, `B-4`, `B-5`, `B-6`, `B-7`, `B-8`), masing-masing "Parkir".
   - Dry-run kedua beberapa menit kemudian (`log-1090`): tinggal `1-10`, `A-A1`, dan `A-D`. "Parkir" di B-4–B-8 hilang di antara dua run. Halaman publik B-7 sempat memuatnya lalu tidak (`log-1089`). Dugaan: data sedang dirapikan lewat panel; panelnya tidak dilihat. Ketiga kamar sisa tidak ada di katalog publik (20 dari 26 kamar).
   - Setelah "lanjut" dari pemilik repo: `--write` (`log-1091`) "Diubah: 3. Tanpa entri itu: 23. Konflik: 0. Gagal: 0."; dry-run ulang (`log-1092`) "Tidak ada kamar yang perlu diubah. Kamar dibaca: 26."
6. **Uji live (`log-1093`–`log-1096`):** enam percakapan baru, masing-masing satu warmup dan satu `POST /api/chat` tanpa riwayat (rincian di `docs/testing/chatbot-conversation.md` 15.5). Log sejak uji: `kost-ml` 23 entri, `kost-web` 14 entri, `0` `WARNING`, `0` `ERROR`, tanpa alamat, tautan peta, nomor WhatsApp, atau koordinat.
7. Rollback ke `kost-ml-00013-4km` (disetujui pemilik repo) tidak diperlukan.

### Deploy lanjutan uji #3: ukuran kamar publik dan susunan jawaban sebagian (`kost-ml` B4 lalu `kost-web` B7, 4 Desember 2026, kontrak 0.18)

Isi rilis: commit `e809f47`. Gerbang lulus sebelum deploy (`docs/testing/chatbot-conversation.md` 16.4):
- `pip check` bersih, `pytest` 768 passed;
- `tsc` 0, `lint` 0, `test:all` 1350 + 771, `test:e2e` 265/265.

**Urutan `kost-ml` lebih dulu** (keputusan pemilik repo): `kost-ml` baru menerima `length_m` dan `width_m` sebagai field opsional, sedangkan `kost-ml` lama menolak field tak dikenal dengan 422 (kontrak §1.2). Dengan urutan ini, `kost-web-00025-v6l` tetap berjalan selama jeda. Rollback disetujui dalam urutan terbalik: `kost-web-00025-v6l` dulu, lalu `kost-ml-00014-nfb`.

1. **Pradeploy `kost-ml` (`log-1125`):** `GAC_EMPTY=True`, 7 env, tanpa BOM, `0` emulator, `0` `PORT`, 96 berkas unggahan, `0` berkas terlarang, HEAD `e809f47`, folder bersih.
2. **Deploy `kost-ml` (`log-1126`):** perintah B4 dengan `ml-env-stage-b-rag.yaml` (`--no-allow-unauthenticated`, `--max-instances 2`, SA `kost-ml`, env sama). Revisi **`kost-ml-00015-s78`** aktif `100%`.
3. **Verifikasi `kost-ml`:** SA `kost-ml`, 7 env (nama sama), `maxScale=2`; satu binding `roles/run.invoker`, hanya SA `kost-web`, tanpa `allUsers`; `GET /health` tanpa token `403`.
4. **Pradeploy `kost-web` (`log-1127`):** `GAC_EMPTY=True`, 13 env, tanpa BOM, `0` emulator, `0` `PORT`, 368 berkas unggahan, `0` berkas terlarang, HEAD `e809f47`, folder bersih.
5. **Deploy `kost-web` (`log-1128`):** perintah B7 dengan `web-env-stage-b.yaml` (`--memory 1Gi`, `--max-instances 2`, SA `kost-web`, env sama). Revisi **`kost-web-00026-pth`** aktif `100%`.
6. **Verifikasi `kost-web` (`log-1129`, GET saja):** SA `kost-web`, `1Gi`, `maxScale=2`, 13 env, `0` variabel emulator; `GET /health` `200`, `GET /` `200`. Katalog berisi 20 kartu: 1 tersedia (B-16) dan 19 terisi. Semua 20 kartu menampilkan luas. `/kamar/B-16` menampilkan tile ukuran "3 x 2 m" dan "6 m²".
7. **Uji live (`log-1130`, `log-1131`):** tepat empat percakapan baru, masing-masing satu warmup dan satu `POST /api/chat` tanpa riwayat (rincian di `docs/testing/chatbot-conversation.md` 16.5). Log sejak uji: `kost-ml` 16 entri, `kost-web` 8 entri, `0` `WARNING`, `0` `ERROR`, tanpa alamat, tautan peta, nomor WhatsApp, atau koordinat.
8. Rollback tidak diperlukan. Satu temuan perilaku (R22.7, status kamar tersedia yang ditanya kodenya tidak disebut) dicatat di `chatbot-conversation` Task 45; bukan kegagalan deploy.

### Deploy status kamar yang ditanya kodenya (`kost-ml` B4 saja, 5 Desember 2026, kontrak 0.19)

Isi rilis: commit `8298e58` (keputusan pemilik repo 4 Desember 2026). Bentuk request dan response tidak berubah dan `web` tidak berubah, jadi hanya `kost-ml` yang di-deploy. Gerbang lulus sebelum deploy (`docs/testing/chatbot-conversation.md` 17.3): `pip check` bersih, `pytest` 797 passed, ekspor OpenAPI tanpa diff.

1. **Pradeploy `kost-ml` (`log-1150`):** `GAC_EMPTY=True`, 7 env, tanpa BOM, `0` emulator, `0` `PORT`, 96 berkas unggahan, `0` berkas terlarang, HEAD `8298e58`, folder bersih.
2. **Deploy `kost-ml` (`log-1151`):** perintah B4 dengan `ml-env-stage-b-rag.yaml` (`--no-allow-unauthenticated`, `--max-instances 2`, SA `kost-ml`, env sama). Revisi **`kost-ml-00016-gzk`** aktif `100%`.
3. **Verifikasi `kost-ml` (`log-1152`):** SA `kost-ml`, 7 env (nama sama); satu binding `roles/run.invoker`, hanya SA `kost-web`; `GET /health` tanpa token `403`.
4. `kost-web` tetap `kost-web-00026-pth`. Cek baca-saja halaman publik (`log-1153`): B-16 "Tersedia", A-2 "Terisi".
5. **Uji live (`log-1154`, `log-1155`):** tepat dua percakapan baru, masing-masing satu warmup dan satu `POST /api/chat` tanpa riwayat (rincian di `docs/testing/chatbot-conversation.md` 17.4). Kedua jawaban menyebut status yang sama dengan halaman publik. Log sejak uji: `kost-ml` 10 entri, `kost-web` 4 entri, `0` `WARNING`, `0` `ERROR`, tanpa nilai privat.
6. Rollback ke `kost-ml-00015-s78` (disetujui pemilik repo) tidak diperlukan.

### Deploy `catalog-reach` (`kost-ml` B4 lalu `kost-web` B7, 5 Desember 2026, kontrak 0.20)

Isi rilis: commit `c046d2b` (keputusan pemilik repo 5 Desember 2026). `kost-ml` di-deploy lebih dulu karena `kost-web` baru mengirim `available_from`, sedangkan `kost-ml` lama menolak field tak dikenal dengan 422. Gerbang lulus sebelum deploy (rincian di `docs/testing/catalog-reach.md` bagian 1). Berkas keluaran ada di `F:\kost-scratch\gcp-deploy\catalog-reach-*`.

1. **Sebelum deploy:** `kost-ml-00016-gzk` dan `kost-web-00026-pth` melayani 100% trafik (target rollback yang disetujui). `ml-env-stage-b-rag.yaml` berisi 7 nama env; `web-env-stage-b.yaml` berisi 13 nama env, tanpa `PORT`, variabel emulator, `GOOGLE_APPLICATION_CREDENTIALS`, atau `NEXT_PUBLIC_*`. `GOOGLE_SITE_VERIFICATION` tidak dipasang (opsional). Kedua berkas env tidak diubah. Daftar berkas unggahan tidak diperiksa terpisah seperti pada deploy sebelumnya; log build `kost-ml` tidak menunjukkan `.env` atau `.venv`.
2. **Deploy `kost-ml`:** perintah B4 (`--no-allow-unauthenticated`, `--max-instances 2`, SA `kost-ml`). Build `SUCCESS` dari `python:3.12.16-slim-trixie`. Revisi **`kost-ml-00017-gd8`** aktif 100%.
3. **Verifikasi `kost-ml`:** SA `kost-ml`, `maxScale=2`, 7 env (nama sama); `get-iam-policy` tanpa `allUsers`; `GET /health` tanpa token `403`; 0 entri `ERROR` di log revisi baru.
4. **Deploy `kost-web`:** perintah B7 (`--memory 1Gi`, `--max-instances 2`, SA `kost-web`). Build `SUCCESS`. Revisi **`kost-web-00027-nhg`** aktif 100%.
5. **Verifikasi `kost-web` (GET saja):** SA `kost-web`, `1Gi`, `maxScale=2`, 13 env, 0 variabel emulator. `GET /health` 200, `GET /` 200, `GET /pengelola` 307, 0 entri `ERROR` dan 0 `ConfigError` di log revisi baru.
6. **Cek live `catalog-reach` (baca-saja):**
   - `GET /sitemap.xml` 200: 22 URL, semuanya berawalan `PUBLIC_BASE_URL`: `/`, `/biaya-dan-aturan`, dan 20 halaman kamar (A-1 sampai A-4, B-1 sampai B-16), masing-masing dengan `lastmod`; 0 URL `/pengelola`.
   - `GET /robots.txt` 200: `Disallow: /pengelola` dan baris `Sitemap:` ke `/sitemap.xml`.
   - `/`: satu JSON-LD `LodgingBusiness` dengan kunci `name`, `url`, dan `address` (`streetAddress`, `addressLocality`, `addressCountry`); tanpa telepon, koordinat, atau tautan peta. Tag `google-site-verification` tidak ada (env tidak dipasang).
   - `/kamar/A-1`: satu JSON-LD `["Product","Room"]` dengan `image`, `floorSize`, dan `offers` (IDR, `UnitPriceSpecification` `MON`, `OutOfStock`, tanpa `availabilityStarts`). Hanya tipe dan nama kunci yang dicetak, bukan nilainya.
   - Bagian "Kamar lain yang mirip" tidak tampil di `/kamar/A-1`. Tidak diperiksa lebih jauh apakah ada kamar tersedia dengan AC dan kamar mandi dalam yang sama; R4.5 meminta bagian ini tidak tampil bila tidak ada yang cocok.
7. **Laporan kartu kelengkapan (`npm run report-room-completeness` lewat `node` langsung tanpa `.env.local`, ADC pemilik repo, baca-saja, `log-1242`):** `rooms_read=26`, `incomplete_count=0`, `expired_available_from_count=0`. Kartu "Data kamar yang perlu dilengkapi" di produksi menampilkan "Semua data kamar aktif sudah lengkap." Tidak ada penulisan ke Firestore.
8. Rollback tidak diperlukan.
9. **Insiden kecil:** satu perintah cek live mencetak URL `kost-web` (memuat nomor proyek) ke keluaran alat di sesi, karena penyamaran gagal oleh karakter `\r` di akhir variabel. Nilai itu tidak ditulis ke repo. Perintah berikutnya membuang `\r` lebih dulu.

### Deploy tindak lanjut `catalog-reach` (`kost-ml` B4 lalu `kost-web` B7, 7 Desember 2026, kontrak 0.21)

Isi rilis: commit `5240605` (keputusan pemilik repo 7 Desember 2026). Gerbang lulus sebelum deploy; rinciannya di `docs/testing/catalog-reach.md` bagian 7.1. Log ada di `F:\kost-scratch\log-1339` sampai `log-1353`, dan keluaran deploy di `F:\kost-scratch\gcp-deploy\cr2-*`.

**Alat baru (R12), di `F:\kost-scratch\deploy-tools\`, di luar repo karena membaca berkas env deploy.** Keduanya hanya mencetak nama dan hitungan, tidak pernah nilai.

- **`predeploy-check.ps1 -Service web|ml`** wajib dijalankan sebelum setiap deploy; keluar dengan kode 1 bila ada yang gagal. Isinya:
  - `GOOGLE_APPLICATION_CREDENTIALS` kosong;
  - berkas env tanpa BOM, dengan jumlah dan nama env yang benar (13 untuk web, 7 untuk ml), tanpa variabel emulator, `PORT`, `GOOGLE_APPLICATION_CREDENTIALS`, atau `NEXT_PUBLIC_*`;
  - `web/.env.local` tidak ada;
  - daftar unggahan `gcloud meta list-files-for-upload` tanpa:
    - `.env*` selain `.env.example`;
    - `.venv`, `node_modules`, `.next`;
    - kunci atau kredensial;
    - nama `mamikos` atau `kos_surabaya`;
  - setiap `.csv` yang diunggah dicocokkan dengan hash dataset Mamikos;
  - HEAD tercatat, dan folder layanan bersih.
- **`live-check.ps1`:**
  - semua nilai dari gcloud dan berkas env di-`Trim()`;
  - nomor proyek, nomor WhatsApp, alamat, koordinat, dan dua tautan Maps dibaca ke variabel;
  - setiap baris keluaran disamarkan, lalu diperiksa; bila masih memuat salah satu nilai itu, baris diganti `OUTPUT_BLOCKED (<jenis>)`;
  - uji diri lulus (`log-1311`, `log-1351`).

**Langkah:**

1. **Sebelum deploy:** `kost-ml-00017-gd8` dan `kost-web-00027-nhg` melayani 100% trafik (`log-1341`, `log-1346`). Keduanya target rollback yang disetujui.
2. **Pemeriksaan pradeploy `kost-ml` (`log-1339`):** `ALL_PASS=True`.
   - 7 env, `FORBIDDEN=0`, `CSV_COUNT=0`, `DIRTY_SERVICE=0`.
   - Daftar unggahan 97 berkas, hanya `app` (41), `artifacts` (14), `pipelines` (38), dan 4 berkas root (`log-1340`).
3. **Deploy `kost-ml`:** perintah B4 dengan `ml-env-stage-b-rag.yaml` (tidak diubah). Revisi **`kost-ml-00018-hvg`** aktif 100%.
4. **Verifikasi `kost-ml` (`log-1342`, `log-1343`):**
   - SA `kost-ml`, `maxScale=2`, 7 env dengan nama sama;
   - IAM tanpa `allUsers`;
   - `GET /health` tanpa token: `403`;
   - 0 entri `ERROR`.
5. **Pemeriksaan pradeploy `kost-web` (`log-1344`):** `ALL_PASS=True`.
   - 13 env, `WEB_ENV_LOCAL_ABSENT=True`, `FORBIDDEN=0`, `CSV_COUNT=0`.
   - Daftar unggahan 388 berkas (`log-1345`).
6. **Deploy `kost-web`:** perintah B7 dengan `web-env-stage-b.yaml` (tidak diubah). Revisi **`kost-web-00028-ktd`** aktif 100%.
7. **Verifikasi `kost-web` (`log-1347`, `log-1348`):**
   - SA `kost-web`, `1Gi`, `maxScale=2`, 13 env, 0 variabel emulator;
   - `GET /health` 200, `GET /` 200, `GET /pengelola` 307;
   - 0 entri `ERROR` dan 0 `ConfigError`.
8. **Cek live:** `/kamar/A-1` menampilkan "Kamar yang masih tersedia" (`data-kind="available"`, 1 kartu). Tepat 2 `POST /api/chat`. Hasil dan dua kesalahan pemakaian skrip dicatat di `docs/testing/catalog-reach.md` bagian 7.6.
9. Rollback tidak diperlukan.

### Deploy panel kamar katalog dan penghapusan kamar non-katalog (`kost-web` B7 lalu skrip produksi, 8 Desember 2026, kontrak 0.23)

Keputusan pemilik repo, 8 Desember 2026 (`room-management` R12, R13; `docs/keputusan.md`). Isi rilis: commit `ef95943`. Gerbang lulus sebelum deploy (`docs/testing/room-management.md`, task 18 dan 19): `tsc` 0 (`log-1576`), `lint` 0 (`log-1574`), unit 94/1567 dan emulator 48/843 (`log-1577`), e2e 305 lulus (`log-1578`). Pindai nilai pribadi (`log-1580`): 0 nilai env di baris baru; temuan pola tautan peta dan angka panjang hanya di baris lama yang tidak berubah.

1. **Pemeriksaan pradeploy `kost-web` (`log-1581`):** `ALL_PASS=True`; 13 env, `WEB_ENV_LOCAL_ABSENT=True`, `FORBIDDEN=0`, unggahan 423 berkas, `HEAD=ef95943`.
2. **Deploy `kost-web` (`log-1582`):** perintah B7 dengan `web-env-stage-b.yaml` (tidak diubah). Revisi **`kost-web-00032-xn2`** aktif 100%. Rollback yang disetujui: `kost-web-00031-754`.
3. **Cek live sesudah deploy (`log-1585`):** `GET /health` 200, `GET /` 200 dengan 20 kartu kamar, `GET /pengelola` tanpa sesi 307. (Dua run pertama skrip cek, `log-1583` dan `log-1584`, gagal karena kesalahan skrip cek sendiri: nama variabel `$home` yang dilindungi PowerShell dan redirect yang dilempar sebagai error; keduanya diperbaiki di skrip.)
4. **Skrip `delete-non-catalog-rooms` ke produksi.** Dijalankan lewat `F:\kost-scratch\deploy-tools\run-cleanup-prod.ps1` (di luar repo): 13 env dari `web-env-stage-b.yaml` dimuat ke proses saja, 0 variabel emulator, `GOOGLE_APPLICATION_CREDENTIALS` kosong, `web\.env.local` tidak ada, ADC pemilik repo. ID proyek dan nama bucket tidak dicetak.
   - `--dry-run` (`log-1586`): 26 kamar dibaca, 20 publik, 6 sasaran (`1-10`, `A-A1`, `A-D`, `B-31`, `CONTOH-01`, `UJI-01`; semuanya nonaktif), 27 objek foto. `BACKUP_OK sasaran=6 objek=27` ke `F:\kost-scratch\backup-rooms-2026-12-08\`. Node mencetak peringatan `MaxListenersExceededWarning` berulang dari pustaka Storage saat mengunduh; tidak memengaruhi hasil.
   - Pemeriksaan cadangan terpisah (`log-1587`, skrip `verify-backup.mjs` di scratchpad sesi): 6 JSON dengan kode cocok, 27 salinan, ukuran dan md5 cocok dengan manifest, jumlah salinan = entri foto × 3, `PROBLEMS=0`.
   - Berhenti dan menunggu; pemilik repo menjawab "lanjut".
   - `--write` (`log-1588`): "Selesai. Dihapus: 6. Sudah tidak ada: 0. Ditolak (publik): 0. Objek foto dihapus: 27. Kamar tersisa: 20."
   - `--dry-run` ulang ke folder baru `F:\kost-scratch\backup-rooms-2026-12-08-after\` (`log-1589`): "Kamar dibaca: 20. Kamar publik: 20. Sasaran: 0."
   - Objek tersisa per kode yang dihapus, baca-saja (`log-1591`): 0 untuk keenamnya; kontrol `B-7` (kamar publik) 3 objek.
5. **Cek live sesudah penghapusan (`log-1590`):** `GET /health` 200, `GET /` 200 dengan **20** kartu kamar, `GET /pengelola` tanpa sesi 307, revisi `kost-web-00032-xn2`.
6. Rollback tidak diperlukan. Riwayat (`roomStatusEvents`, `whatsappClickDays`, `visitDays`, `maintenanceLogs`, `chatEvents`) tidak disentuh.

### Deploy `public-refresh` (`kost-web` B7, 9 Desember 2026)

Izin pemilik repo, 9 Desember 2026: deploy hanya `kost-web`; `kost-ml` tidak berubah. Env harus sama dengan revisi aktif `kost-web-00032-xn2`, diambil dari revisi itu (tidak diketik ulang), dan berkasnya hanya di `F:\kost-scratch\`.

- Isi rilis: commit `4c4884f`, yaitu `public-refresh` Task 1–12.
- Gerbang sebelum deploy (`docs/testing/public-refresh.md`, Task 12):
  - `tsc` dan `lint` 0 (`log-1665`);
  - unit 96/1.618 dan emulator 49/848 (`log-1666`);
  - e2e 353/353 pada run ke-3 (`log-1671`).
- Skrip bantu ada di `F:\kost-scratch\deploy-tools\`, di luar repo:
  - `export-revision-env.ps1` (baru);
  - `check-env-file-vs-revision.ps1` (baru);
  - `predeploy-check.ps1`, ditambah parameter `-EnvFileOverride`;
  - `live-check.ps1`, ditambah sakelar `-PublicRefresh`;
  - `live-chat-widget.mjs` (baru, Playwright headless).

  Semuanya hanya mencetak nama, jumlah, boolean, dan kode karakter. URL layanan disamarkan, dan baris yang memuat nilai privat diblokir; uji diri lulus (`log-1680`).

1. **Ekspor env dari `kost-web-00032-xn2` (`log-1674`).**
   - Isi berkas `web-env-from-00032-xn2.yaml`:
     - 13 variabel;
     - 0 `valueFrom`;
     - 0 variabel emulator.
   - Berkas dibaca ulang dan isinya sama dengan revisi.
   - Kondisi revisi saat itu:
     - SA `kost-web`, `1Gi`, `maxScale` 2;
     - trafik 100%;
     - `kost-ml` aktif di `kost-ml-00019-xzt` (100%).
2. **Temuan: alamat rusak di revisi lama.** Dibandingkan dengan `web-env-stage-b.yaml`, 12 nilai sama. `KOST_ADDRESS` berbeda di posisi 38:
   - berkas: en dash (U+2013);
   - revisi `00032-xn2`: `?` (U+003F).

   Artinya karakter non-ASCII itu rusak saat deploy lama dari Windows, dan situs live menampilkan `?` di alamat.
3. **Perbaikan atas izin pemilik.** Posisi 38 diganti `-` (U+002D) dengan alat Edit (`log-1676`). Hasilnya:
   - berkas tetap UTF-8 tanpa BOM, 13 variabel;
   - 12 nilai lain sama persis dengan revisi `00032-xn2`;
   - karakter alamat lainnya sama;
   - 0 `?`, 0 karakter non-ASCII.
4. **Pemeriksaan pradeploy.**
   - Run 1 (`log-1675`, sebelum perbaikan): `ALL_PASS=True`, 432 berkas diunggah, `HEAD=4c4884f`.
   - Run 2 (`log-1677`, sesudah perbaikan): `ALL_PASS=True`, `FORBIDDEN=0`.
5. **Deploy (`log-1678`).** Perintah B7 dari folder `web`:
   - `--source .`, `--service-account` `kost-web`;
   - `--memory 1Gi`, `--max-instances 2`;
   - `--env-vars-file` berkas di atas.

   Hasil: revisi **`kost-web-00033-vqz`**, 100% trafik. Target rollback yang disiapkan: `kost-web-00032-xn2` (tidak dipakai).
6. **Verifikasi revisi (`log-1679`, `log-1683`).**
   - SA `kost-web`, `1Gi`, `maxScale` 2, 13 env, 0 variabel emulator.
   - Env sama dengan berkas deploy untuk ke-13 nama. Dibandingkan `00032-xn2`, hanya `KOST_ADDRESS` yang berbeda: posisi 38 kini U+002D.
   - 0 entri `ERROR` dan 0 `ConfigError` untuk revisi baru.
   - `kost-ml` tetap `kost-ml-00019-xzt`, 100%.
7. **Uji asap live (`log-1681`, `log-1682`).**
   - Halaman: `/`, `/kamar/B-16`, dan `/biaya-dan-aturan` 200. `/health` 200. `/pengelola` tanpa sesi 307.
   - HTML pertama `/` memuat H1 "Kost putra dekat kampus UPN Surabaya", sesuai profil produksi (`gender` `putra`, `electricityIncluded` `termasuk`; dibaca lewat Firestore REST baca-saja dengan *field mask*).
   - Judul, butir fakta, dan butir listrik datang sebelum segmen alir pertama: H1 di byte 6.799, fakta di 8.281, `S:0` di 11.299. Tidak ada kelas ruang cadangan.
   - Alamat yang benar muncul 6 kali di `/` dan 2 kali di halaman kamar. Varian dengan `?` muncul 0 kali.
   - Widget chat dibuka di browser 360×800, lalu satu pertanyaan dikirim. Tepat 1 `POST /api/chat` (status 200; `reply_type` `answer`, `intent` `price`), ditambah 1 pemanasan.
   - Run 1 berhenti di cek `/pengelola`, karena `Invoke-WebRequest` melempar error pada redirect; ini kesalahan skrip, sudah diganti `curl`. Chat belum terkirim di run 1.
8. **TTFB live**, dengan `curl` tanpa cookie. "Pertama" adalah permintaan pertama ke `/`, bukan pengukuran dingin yang dipaksa; lihat catatan di bawah.

   | Run | Permintaan pertama `/` | `/`, 5× hangat (median; min–maks) | `/biaya-dan-aturan`, 5× hangat (median; min–maks) |
   | --- | --- | --- | --- |
   | `log-1681` | 364 ms | 163 ms; 143–181 | 99 ms; 96–107 |
   | `log-1682` | 148 ms | 146 ms; 132–161 | 98 ms; 93–104 |

   Catatan:
   - Cloud Run sudah menyalakan satu instance saat deploy. Jadi 364 ms adalah permintaan pertama ke revisi baru, bukan pengukuran dingin yang dipaksa.
   - Selisih `/` dengan `/biaya-dan-aturan` (sekitar 50–65 ms) adalah waktu membaca kamar, profil, dan FAQ sebelum HTML dikirim.
9. Rollback tidak diperlukan.
10. **Catatan ini.** Sesudah dokumen diperbarui: `npm test` 96/1.618 lulus (`log-1684`). Pindai nilai privat pada baris tambahan (`log-1685`): 0 nilai env, 0 deret 10 digit, 0 URL, 0 tautan Maps. Baris ini menyusul di commit kedua.

### Deploy `public-redesign` (`kost-web` B7, 10 Desember 2026)

Izin pemilik repo, 10 Desember 2026: deploy hanya `kost-web`, dari `origin/main` `4d39c3a`; `kost-ml` tidak berubah. Prosedurnya sama dengan deploy `kost-web-00033-vqz`. Env disalin dari revisi aktif `kost-web-00033-vqz` (13 variabel; `KOST_ADDRESS` posisi 38 harus tetap U+002D), dan berkasnya hanya di `F:\kost-scratch\`.

- Isi rilis: commit `4d39c3a`, yaitu spec `public-redesign` Task 1–12, 11a, dan 12a (spec ditutup 10 Desember 2026).
- Gerbang sebelum deploy (`docs/testing/public-redesign.md`, Task 12a):
  - `tsc` dan `lint` 0 (`log-1832`);
  - unit 102/1.696 dan emulator 49/848 (`log-1833`);
  - e2e 388/388 (`log-1835`);
  - unit sesudah dokumen 102/1.696 (`log-1840`).
- Skrip bantu di `F:\kost-scratch\deploy-tools\` dan `F:\kost-scratch\lighthouse\`, di luar repo:
  - `live-check.ps1` dapat sakelar `-PublicRedesign`, dan berkas env-nya kini berkas ekspor `00033-vqz`. Nilai `PUBLIC_BASE_URL` ditambahkan ke daftar nilai yang diblokir. Uji diri lulus (`log-1845`).
  - `live-chat-widget.mjs` dapat argumen `--header`: layar 1280×800, chat dibuka dari tombol "Tanya chatbot" di kepala halaman, bukan launcher.
  - `run-lighthouse-prod.ps1` (baru): URL layanan dibaca dari `gcloud` dan tidak dicetak. Laporan Lighthouse memuat URL, jadi tetap di folder scratch.

1. **Keadaan awal (`log-1841`).**
   - `HEAD` = `origin/main` = `4d39c3a`, tree bersih.
   - `kost-web` 100% di `kost-web-00033-vqz`; `kost-ml` 100% di `kost-ml-00019-xzt`.
2. **Ekspor env dari `kost-web-00033-vqz` (`log-1842`).**
   - Isi berkas `web-env-from-00033-vqz.yaml`:
     - 13 variabel;
     - 0 `valueFrom`;
     - 0 variabel emulator.
   - `ROUND_TRIP_SAME=True`.
   - Kondisi revisi: SA `kost-web`, `1Gi`, `maxScale` 2.
   - Dibandingkan `web-env-stage-b.yaml`, hanya `KOST_ADDRESS` yang berbeda. Ini sesuai harapan, karena berkas itu masih memakai en dash.
3. **Berkas lawan revisi (`log-1843`).**
   - Ke-13 nama dan nilai sama dengan revisi `00033-vqz`.
   - `KOST_ADDRESS` posisi 38 U+002D, 0 `?`, 0 karakter non-ASCII.
4. **Pemeriksaan pradeploy (`log-1844`).** `ALL_PASS=True`:
   - `FORBIDDEN=0`, `CSV_COUNT=0`;
   - `WEB_ENV_LOCAL_ABSENT=True`;
   - 445 berkas diunggah;
   - `HEAD=4d39c3a`, `DIRTY_SERVICE=0`.

   Perintah deploy lengkap ditampilkan, lalu berhenti sampai pemilik repo menjawab "lanjut".
5. **Deploy (`log-1846`).** Perintah B7 dari folder `web`:
   - `--source .`, `--service-account` `kost-web`;
   - `--memory 1Gi`, `--max-instances 2`;
   - `--env-vars-file` berkas di atas.

   Hasil: revisi **`kost-web-00034-fc9`**, 100% trafik. Target rollback yang disiapkan: `kost-web-00033-vqz` (tidak dipakai).
6. **Verifikasi revisi (`log-1847`, `log-1851`).**
   - SA `kost-web`, `1Gi`, `maxScale` 2, 13 env, 0 variabel emulator.
   - Env identik dengan `00033-vqz`: `ENV_IDENTICAL=True`, posisi 38 U+002D.
   - Entri log revisi baru, dihitung dua kali, sesudah deploy dan sesudah uji asap serta Lighthouse:
     - `ERROR`: 0 dan 0;
     - `ConfigError`: 0.
   - `WARNING`: 12 entri, semuanya log permintaan `GET` 404 dari luar, masing-masing 4 kali: `/.well-known/ai-catalog.json`, `/.well-known/ard.json`, dan `/llms.txt` (`log-1852`). Path ini tidak dipanggil uji asap maupun Lighthouse dan tidak disediakan aplikasi.
   - `kost-ml` tetap `kost-ml-00019-xzt`, 100%.
7. **Uji asap live (`log-1848`).** Kamar uji: kamar pertama di `/`, yaitu `A-1`.
   - **Halaman** `/`, `/kamar/A-1`, dan `/biaya-dan-aturan`:
     - status 200;
     - tepat satu `<h1>`;
     - tautan "Lewati ke isi utama" (`href="#isi-utama"`) adalah tautan pertama di halaman, dan ada tepat satu elemen `id="isi-utama"`.
   - `/health` 200; `/pengelola` tanpa sesi 307.
   - **Judul:** H1 `/` "Kost putra dekat kampus UPN Surabaya". Sesuai profil produksi (`gender` `putra`, dibaca lewat Firestore REST baca-saja dengan *field mask*).
   - **Alamat:** yang benar muncul 6 kali di `/` dan 2 kali di halaman kamar. Varian dengan `?` muncul 0 kali di ketiga halaman.
   - **Tombol WhatsApp halaman kamar** (1 tombol). Dibaca dari HTML, tidak diklik. Hasilnya hanya ya/tidak, semuanya `True`:
     - `https` ke `wa.me`;
     - nomor sama dengan konfigurasi;
     - pesan diawali "Halo, saya ingin bertanya tentang kamar A-1 (" dan memuat "Apakah kamar ini masih tersedia?";
     - pesan terdiri dari 2 baris, dan baris terakhir adalah tautan publik kamar itu.
   - **Chat:**
     - Dibuka dari tombol "Tanya chatbot" di kepala halaman pada 1280×800. Panel terbuka satu kali (1 panel, 1 kolom masukan).
     - Satu pertanyaan, tepat 1 `POST /api/chat` dengan status 200 (`reply_type` `answer`, `intent` `price`), ditambah 1 pemanasan.
     - Jawaban tampil 15,6 detik sesudah tombol Kirim.
8. **TTFB live (`log-1848`)**, diukur dengan `curl` tanpa cookie. "Pertama" adalah permintaan pertama skrip ke `/` sesudah deploy, bukan pengukuran dingin yang dipaksa: Cloud Run sudah menyalakan instance saat deploy.

   | Permintaan | `/` (ms) | `/kamar/A-1` (ms) |
   | --- | --- | --- |
   | Pertama | 1.271 | – |
   | 5× hangat, median (min–maks) | 135 (127–192) | 100 (95–120) |

9. **Lighthouse 13.7.0 di URL produksi (`log-1849`, `log-1850`).** Satu putaran, untuk bahan presentasi. Dijalankan lewat `npx -y` dari PC pemilik repo (jaringan rumah) ke `kost-web-00034-fc9`, satu per satu.

   | Halaman | Bentuk | Performance | Accessibility | Best Practices | SEO | LCP (ms) | CLS | TBT (ms) |
   | --- | --- | --- | --- | --- | --- | --- | --- | --- |
   | `/` | HP | 100 | 100 | 100 | 100 | 1.171 | 0,000 | 56 |
   | `/` | Desktop | 100 | 100 | 100 | 100 | 406 | 0,001 | 0 |
   | `/kamar/A-1` | HP | 99 | 100 | 100 | 92 | 2.145 | 0,000 | 62 |
   | `/kamar/A-1` | Desktop | 100 | 100 | 100 | 92 | 463 | 0,006 | 0 |

   - Dibanding putaran lokal Task 12a (`docs/testing/lighthouse.md` bagian 10): skor sama. LCP lebih lambat. Dugaan penyebabnya, belum diukur terpisah: jaringan sungguhan, data produksi (20 kamar), dan kamar `A-1` sebagai ganti `CONTOH-01` emulator.
   - SEO halaman kamar 92: audit `meta-description` gagal di kedua bentuk. Ini keputusan "Meta description dialirkan" yang sudah tercatat (`docs/keputusan.md`; `lighthouse.md` bagian 8–10).
   - Audit Performance lain yang belum lulus bersifat saran saja dan tidak menurunkan skor di bawah 99: JavaScript tak terpakai, pengiriman gambar, JavaScript lama, dan permintaan pemblokir render. Daftarnya hanya nama audit, tanpa butir berisi URL (`log-1850`).
   - Efek samping, sama seperti deploy sebelumnya: muatan halaman uji asap dan Lighthouse bisa ikut terhitung di indikator kunjungan produksi, dan satu pertanyaan chat masuk ke metadata chat.
10. Tidak ada kesalahan skrip. Rollback tidak diperlukan.

### Deploy `public-figma-v4` (`kost-web` B7, 11 Desember 2026)

Izin pemilik repo, 11 Desember 2026, sesudah Task 21 dan spec `public-figma-v4` diterima: deploy hanya `kost-web`, dari `origin/main` `ba014b7`, mengikuti `docs/deploy-pratinjau.md` bagian 5; `kost-ml` tidak di-deploy. Temuan peluncur chat yang menutupi "Lihat semua N kamar" di 1280×800 tidak menahan deploy dan tetap tercatat sebagai keterbatasan (`docs/testing/public-figma-v4.md`, Task 21). Prosedurnya sama dengan deploy `public-redesign`. Berkas env hanya di `F:\kost-scratch\gcp-deploy\`.

- Isi rilis: commit `ba014b7`, yaitu spec `public-figma-v4` Task 1–21 (tampilan publik v4 Biru).
- Gerbang sebelum deploy (`docs/testing/public-figma-v4.md`, Task 21):
  - unit 108/1.795 dan emulator 49/848 (`log-2022`);
  - e2e 465/465 (`log-2023`);
  - unit sesudah dokumen 108/1.795 (`log-2031`).
- Skrip bantu di `F:\kost-scratch\`, di luar repo:
  - `live-check.ps1` kini membaca berkas ekspor `00034-fc9`; uji diri lulus (`log-2036b`). Pemeriksaan `-PublicRedesign` dipakai ulang tanpa perubahan, karena penanda yang diperiksanya masih ada di v4.
  - `run-lighthouse-prod-v4.ps1` (baru): 3 halaman × HP dan Desktop × 3 putaran, bergiliran per putaran. URL layanan dibaca dari `gcloud` dan tidak dicetak.
  - `failing-ids.mjs` (baru): hanya nama audit yang belum lulus dan nilai metrik, tanpa butir berisi URL.

1. **Keadaan awal (`log-2033`).**
   - `HEAD` = `origin/main` = `ba014b7`, tree bersih.
   - `GOOGLE_APPLICATION_CREDENTIALS` kosong, `web\.env.local` tidak ada.
   - `kost-web` 100% di `kost-web-00034-fc9`; `kost-ml` 100% di `kost-ml-00019-xzt`.
2. **Ekspor env dari `kost-web-00034-fc9` (`log-2034`, `log-2035`).**
   - 13 variabel, semuanya terisi: `PUBLIC_BASE_URL`, `GOOGLE_CLOUD_PROJECT`, `FIREBASE_WEB_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `STORAGE_BUCKET`, `KOST_ADDRESS`, `WHATSAPP_NUMBER`, `KOST_MAP_LAT`, `KOST_MAP_LNG`, `KOST_MAPS_URL`, `KOST_MAPS_EMBED_URL`, `ML_BASE_URL`, `ML_TIMEOUT_SECONDS`. `GOOGLE_SITE_VERIFICATION` tidak dipasang.
   - 0 `valueFrom`, 0 variabel emulator, `ROUND_TRIP_SAME=True`.
   - Kondisi revisi: SA `kost-web`, `1Gi`, `maxScale` 2.
   - Berkas lawan revisi: ke-13 nama dan nilai sama; `KOST_ADDRESS` posisi 38 U+002D, 0 `?`.
3. **Pemeriksaan pradeploy (`log-2036`).** `ALL_PASS=True`:
   - `FORBIDDEN=0`, `CSV_COUNT=0`;
   - `WEB_ENV_LOCAL_ABSENT=True`;
   - 462 berkas diunggah;
   - `HEAD=ba014b7`, `DIRTY_SERVICE=0`.

   Perintah deploy lengkap ditampilkan, lalu berhenti sampai pemilik repo menjawab "lanjut".
4. **Deploy (`log-2037`).** Perintah B7 dari folder `web`:
   - `--source .`, `--service-account` `kost-web`;
   - `--memory 1Gi`, `--max-instances 2`;
   - `--env-vars-file` berkas di atas; tanpa `--allow-unauthenticated`.

   Hasil: kode keluar 0, revisi **`kost-web-00035-qb4`**, 100% trafik. Target rollback: `kost-web-00034-fc9` (tidak dipakai).
5. **Verifikasi revisi (`log-2038`, `log-2039`).**
   - SA `kost-web`, `1Gi`, `maxScale` 2, 13 env, 0 variabel emulator.
   - Env identik dengan `00034-fc9`: `ENV_IDENTICAL=True`.
   - Kebijakan IAM layanan tetap: `roles/run.invoker` untuk `allUsers`.
   - Build terakhir `SUCCESS`, dengan 2 baris `sharp ok` di log build.
   - `kost-ml` tetap `kost-ml-00019-xzt`, 100%.
6. **Uji asap live (`log-2039`).** Kamar uji: kamar pertama di `/`, yaitu `B-16`.
   - **Halaman** `/`, `/kamar/B-16`, dan `/biaya-dan-aturan`:
     - status 200;
     - tepat satu `<h1>`;
     - tautan "Lewati ke isi utama" adalah tautan pertama, dan ada tepat satu `id="isi-utama"`.
   - `/health` 200; `/pengelola` tanpa sesi 307.
   - **Judul:** H1 `/` "Kost putra dekat kampus UPN Surabaya", sesuai profil produksi (`gender` `putra`, dibaca lewat Firestore REST baca-saja dengan *field mask*).
   - **Alamat:** varian dengan `?` muncul 0 kali di ketiga halaman.
   - **Tombol WhatsApp halaman kamar** (1 tombol), dibaca dari HTML dan tidak diklik. Semua `True`:
     - `https` ke `wa.me`;
     - nomor sama dengan konfigurasi;
     - pesan diawali templat kamar dan memuat "Apakah kamar ini masih tersedia?";
     - pesan 2 baris, dan baris terakhir adalah tautan publik kamar itu.
   - **Chat:**
     - Dibuka dari tombol "Tanya chatbot" di kepala halaman pada 1280×800. Panel terbuka satu kali (1 panel, 1 kolom masukan).
     - Satu pertanyaan, tepat 1 `POST /api/chat` dengan status 200 (`reply_type` `answer`, `intent` `price`), ditambah 1 pemanasan.
     - Jawaban tampil 13,5 detik sesudah tombol Kirim.
7. **TTFB live (`log-2039`)**, diukur dengan `curl` tanpa cookie.

   | Permintaan | `/` (ms) | `/kamar/B-16` (ms) |
   | --- | --- | --- |
   | Pertama sesudah deploy | 367 | – |
   | 5× hangat, median (min–maks) | 177 (144–196) | 101 (95–121) |

8. **Lighthouse 13.7.0 di URL produksi (`log-2040`, `log-2041`, `log-2041b`).** Median 3 putaran, dijalankan dari PC pemilik repo (jaringan rumah) ke `kost-web-00035-qb4`. Ke-18 putaran exit 0. Rincian per putaran: `docs/testing/lighthouse.md` bagian 13.

   | Halaman | Bentuk | Performance | Accessibility | Best Practices | SEO | LCP median (ms) |
   | --- | --- | --- | --- | --- | --- | --- |
   | `/` | HP | 99 | 100 | 100 | 100 | 1.043 |
   | `/` | Desktop | 100 | 100 | 100 | 100 | 430 |
   | `/kamar/B-16` | HP | 97 | 100 | 100 | 92 | 2.228 |
   | `/kamar/B-16` | Desktop | 99 | 100 | 100 | 92 | 512 |
   | `/biaya-dan-aturan` | HP | 98 | 100 | 100 | 91 | 2.135 |
   | `/biaya-dan-aturan` | Desktop | 100 | 100 | 100 | 91 | 421 |

9. **Log Cloud Run revisi baru (`log-2042`)**, dihitung sesudah uji asap dan Lighthouse:
   - `ERROR`: 0; `ConfigError`: 0.
   - `WARNING`: 54 entri, semuanya log permintaan `GET` 404, masing-masing 18 kali: `/.well-known/ai-catalog.json`, `/.well-known/ard.json`, dan `/llms.txt`. Jumlahnya sama dengan jumlah putaran Lighthouse (18). Di deploy `public-redesign` jumlahnya 4, juga sama dengan jumlah putaran Lighthouse saat itu. Jadi permintaan itu kemungkinan besar berasal dari Lighthouse, bukan "dari luar" seperti tertulis di bagian deploy `public-redesign` **[dugaan, belum dibuktikan dari laporan Lighthouse]**.
10. Tidak ada kesalahan skrip. Rollback tidak diperlukan.
11. Efek samping, sama seperti deploy sebelumnya: muatan halaman uji asap dan Lighthouse bisa ikut terhitung di indikator kunjungan produksi, dan satu pertanyaan chat masuk ke metadata chat.

### Deploy `panel-figma-v4` (`kost-web` B7, 13 Desember 2026)

Izin pemilik repo, 13 Desember 2026, sesudah commit perbaikan pradeploy `11dd405` (Temuan 3 / PF35) dan `088f49f` (Temuan 2) diterima: deploy hanya `kost-web`, dari `origin/main` `088f49f`, mengikuti `docs/deploy-pratinjau.md` bagian 5; `kost-ml` tidak di-deploy. Env diekspor dari revisi aktif `kost-web-00035-qb4` memakai `| Out-File -Encoding utf8` (Windows PowerShell `5.1.26100.10248`), lalu `deploy-env-panel-v4.yaml` ditulis ke `F:\kost-scratch\gcp-deploy\` (tidak pernah di-commit).

- Isi rilis: commit `088f49f`, mencakup perubahan kecil pasca-deploy `public-figma-v4` (peluncur chat "Tanya chatbot" & tautan "Lihat semua N kamar"), seluruh spec `panel-figma-v4` Task 1–21, perbaikan "Urungkan" cepat (`a870336`, PF34), penguncian ketukan cepat status (`11dd405`, PF35), serta `motion-reduce:transition-none` panah saringan HP (`088f49f`).
- Gerbang sebelum deploy (`docs/testing/panel-figma-v4.md`):
  - `tsc` dan `lint` 0 (`log-2241`);
  - unit 125/2.035 dan emulator 49/848 tanpa crash `0xC0000409` (`log-2242`);
  - e2e 579/579 (`log-2243`);
  - test dokumen 172/172 (`log-2247`);
  - 6 tangkapan publik identik (0 piksel berbeda) dibanding Task 21 (`log-2246`).

1. **Keadaan awal (`log-2248`).**
   - `HEAD` = `origin/main` = `088f49f`, working tree bersih (`GIT_STATUS_COUNT=0`).
   - `GOOGLE_APPLICATION_CREDENTIALS` kosong, `web\.env.local` tidak ada, ADC `authorized_user`, `gcloud` `594.0.1`, `node` `v24.16.0`.
   - `kost-web` 100% di `kost-web-00035-qb4`; `kost-ml` 100% di `kost-ml-00019-xzt`.
2. **Ekspor dan verifikasi env (`log-2250`).**
   - `running-env-00035-qb4.yaml` valid UTF-8, 13 variabel, 0 `valueFrom`, 0 variabel emulator; `KOST_ADDRESS` panjang 51, posisi 38 `U+002D`, 0 `?`, 0 karakter pengganti `U+FFFD`, 0 non-ASCII.
   - `deploy-env-panel-v4.yaml` valid UTF-8 tanpa BOM (`DEPLOY_NO_BOM=True`), 13 nama variabel sama (`FIREBASE_AUTH_DOMAIN`, `FIREBASE_WEB_API_KEY`, `GOOGLE_CLOUD_PROJECT`, `KOST_ADDRESS`, `KOST_MAP_LAT`, `KOST_MAP_LNG`, `KOST_MAPS_EMBED_URL`, `KOST_MAPS_URL`, `ML_BASE_URL`, `ML_TIMEOUT_SECONDS`, `PUBLIC_BASE_URL`, `STORAGE_BUCKET`, `WHATSAPP_NUMBER`; `GOOGLE_SITE_VERIFICATION` tidak dipasang), seluruh 13 hash SHA-256 identik dengan revisi berjalan (`ALL_VALUES_IDENTICAL=True`), 0 nilai sama dengan `web/.env.example`, 0 variabel emulator.
3. **Pemeriksaan pradeploy wajib `catalog-reach` R12.1 (`log-2249`).** `predeploy-check.ps1` → **`ALL_PASS=True`** (`PREDEPLOY_EXIT=0`):
   - `GAC_EMPTY=True`, `NO_BOM=True`, `ENV_COUNT=13`, `ENV_NAMES_MATCH=True`, `EMULATOR_VARS=0`, `PORT_SET=0`, `GAC_IN_ENV=0`, `NEXT_PUBLIC_VARS=0`, `WEB_ENV_LOCAL_ABSENT=True`;
   - `UPLOAD_COUNT=514`, `FORBIDDEN=0`, `ENV_EXAMPLE_ONLY=True`, `CSV_COUNT=0`, `CSV_MAMIKOS_HASH=0`;
   - `HEAD=088f49f`, `DIRTY_SERVICE=0`.

   Perintah deploy lengkap ditampilkan, lalu berhenti menunggu `"lanjut"` dari pemilik repo.
4. **Deploy (`log-2251`).** Perintah 5c dari folder `web` (`--source .`, `--region asia-southeast2`, `--service-account kost-web@...`, `--memory 1Gi`, `--max-instances 2`, `--env-vars-file`, tanpa `--allow-unauthenticated`).
   - Hasil: `DEPLOY_EXIT=0` (3 menit 15 detik), revisi **`kost-web-00036-nkt`**, 100% trafik. Target rollback: `kost-web-00035-qb4` (tidak dipakai).
5. **Verifikasi revisi, IAM, dan build (`log-2252`).**
   - `gcloud run services describe kost-web`: `latestReadyRevisionName = kost-web-00036-nkt` (100% trafik), SA `kost-web@kost-umik-susi.iam.gserviceaccount.com`, `memory: 1Gi`, `cpu: 1000m`, `maxScale: '2'`, 13 env, 0 `valueFrom`, 0 variabel emulator, seluruh 13 hash SHA-256 identik dengan `deploy-env-panel-v4.yaml` (`ENV_IDENTICAL=True`), `KOST_ADDRESS` posisi 38 `U+002D` / 0 `?`.
   - `gcloud run services get-iam-policy kost-web`: tetap tepat 1 binding `roles/run.invoker` untuk `allUsers`.
   - `kost-ml` tetap `kost-ml-00019-xzt` (100% trafik).
   - Catatan `gcloud builds list --limit 1 --project kost-umik-susi` (tanpa `--region`): `EXIT=0` namun keluaran kosong karena build Cloud Run `--source .` berada di wilayah `asia-southeast2`; pemeriksaan ID build dan baris `sharp ok` dengan `--region=asia-southeast2` belum dijalankan karena flag wilayah belum termasuk izin perintah sesi ini.
6. **Uji asap publik (`log-2253`, `live-smoke-panel-v4.ps1`, uji diri penyamaran lulus 3/3).** Kamar uji: kamar pertama di `/`, yaitu `B-16`.
   - **Halaman** `/`, `/kamar/B-16`, dan `/biaya-dan-aturan`:
     - status `200`;
     - tepat satu `<h1>`; H1 `/` `"Kost putra dekat kampus UPN Surabaya"`;
     - tautan `"Lewati ke isi utama"` (`href="#isi-utama"`) adalah tautan pertama di halaman, dan tepat satu elemen `id="isi-utama"`;
     - alamat terkonfigurasi muncul (6 kali di `/`, 4 kali di `/kamar/B-16`, 2 kali di `/biaya-dan-aturan`), varian dengan `?` muncul `0` kali di ketiga halaman.
   - `/health` `200` (`status: ok`, `service: kost-web`); `/pengelola` tanpa sesi `307` ke `/pengelola/masuk`.
   - **Tombol WhatsApp halaman kamar** (1 tombol, dibaca dari HTML dan tidak diklik): semua `True` (`https`, `wa.me`, nomor cocok konfigurasi, awalan templat kamar, 2 baris, baris terakhir tautan publik kamar, memuat `"Apakah kamar ini masih tersedia?"`).
   - **Chat (`live-chat-widget.mjs --header`, 1280×800):** terbuka dari tombol kepala `"Tanya chatbot"` (1 panel, 1 kolom masukan), tepat 1 `POST /api/chat` (`200`, `reply_type=answer`, `intent=price`, `fallback_reason=null`) + 1 pemanasan, jawaban tampil dalam `13,1` detik.
7. **TTFB live (`log-2253`)**, diukur dengan `curl` tanpa cookie.

   | Permintaan | `/` (ms) | `/kamar/B-16` (ms) |
   | --- | --- | --- |
   | Pertama sesudah deploy | 1.950 | – |
   | 5× hangat, median (min–maks) | 194 (180–259) | 165 (127–212) |

8. **Lighthouse 13.7.0 di URL produksi (`log-2254`, `log-2255`, `log-2256`).** Median 3 putaran (18/18 putaran exit 0) terhadap `kost-web-00036-nkt`. Rincian per putaran: `docs/testing/lighthouse.md` bagian 14.

   | Halaman | Bentuk | Performance | Accessibility | Best Practices | SEO | LCP median (ms) |
   | --- | --- | --- | --- | --- | --- | --- |
   | `/` | HP | 100 | 100 | 100 | 100 | 1.057 |
   | `/` | Desktop | 100 | 100 | 100 | 100 | 342 |
   | `/kamar/B-16` | HP | 98 | 100 | 100 | 92 | 2.167 |
   | `/kamar/B-16` | Desktop | 99 | 100 | 100 | 92 | 529 |
   | `/biaya-dan-aturan` | HP | 98 | 100 | 100 | 91 | 2.168 |
   | `/biaya-dan-aturan` | Desktop | 100 | 100 | 100 | 91 | 348 |

   - `label-content-name-mismatch` kini **lulus di seluruh 18 putaran** (0 audit Accessibility gagal).
9. **Log Cloud Run revisi baru (`log-2252` awal & `log-2257` pasca-uji, 200 entri terakhir):**
   - Awal deploy: startup Next.js `16.4.6` (`✓ Ready in 0ms`), probe TCP port 8080 berhasil pada percobaan pertama, `0 ERROR`, `0 WARNING`, `0 ConfigError`.
   - Sesudah uji asap dan Lighthouse (200 entri terakhir): `0 ERROR` ke atas, `0 ConfigError`, pindai kebocoran `wa=false`, `api_key=false`, `cookie=false`, `email=false`.
   - `WARNING`: 21 entri, seluruhnya HTTP 404 dari permintaan Lighthouse (`/.well-known/ai-catalog.json` × 7, `/.well-known/ard.json` × 7, `/llms.txt` × 7).
   - Observasi berulang (sama seperti Task A8): 10 entri `MaxListenersExceededWarning` (tingkat `DEFAULT`), tanpa error HTTP maupun crash.
10. **Uji asap panel di produksi:** dilakukan pemilik repo sendiri (masuk di `/pengelola/masuk`, periksa beranda, ubah status satu kamar lalu "Urungkan", dan pastikan katalog publik ikut berubah).
11. Rollback tidak diperlukan. Efek samping sama seperti deploy sebelumnya: uji asap dan Lighthouse bisa ikut terhitung di kunjungan produksi, dan 1 pertanyaan chat masuk ke metadata chat.

### Rilis Q1A ke produksi (14 Desember 2026)

Pemilik repo mengizinkan rilis `feat/q1a-owner-actions` ke `asia-southeast2`. `main` maju dari `89b82a1` ke `bdfdeab` dengan fast-forward dan sudah dikirim ke `origin/main`. Rilis ini mencakup Bagikan, Ringkasan, Indikator, audit jawaban saat diminta dan pencarian kamar dengan kalimat (kontrak 0.25). Simulasi luring dan data demo Q1A tidak ikut online.

| Layanan | Revisi aktif, 100% trafik | Target rollback | Pemakaian rollback |
| --- | --- | --- | --- |
| `kost-ml` | `kost-ml-00020-xmn` | `kost-ml-00019-xzt` | Tidak dipakai |
| `kost-web` | `kost-web-00037-kfh` | `kost-web-00036-nkt` | Sementara sesudah uji asap pertama |

#### Gerbang dan deploy

- Branch bersih. Pemeriksaan 551 berkas web dan 63 berkas ML, termasuk dependensi `/audit-answer` dan `/parse-room-query`, tidak menemukan berkas yang hilang dari Git atau dikecualikan dari build.
- `npm run lint` lulus. Seluruh 2.165 uji unit dan 853 uji emulator lulus di `npm run test:all`, diikuti 593 uji `npm run test:e2e` dan 986 uji `pytest` yang juga lulus.
- Build mandiri dari `web/` saja tidak memuat berkas demo. Uji lokal terautentikasi melalui emulator lulus di Ringkasan dan Indikator. Kedua halaman biasa menjawab 200 tanpa tautan demo. Akses langsung dengan `?demo=1` menjawab 200 dengan pemberitahuan bahwa contoh belum tersedia, tanpa data contoh, tombol cetak demo, atau galat halaman.
- Env disalin dari masing-masing revisi lama ke scratchpad dalam UTF-8 tanpa BOM. Seluruh 7 nilai ML dan 13 nilai web memiliki hash yang sama setelah deploy. Tidak ada variabel baru atau variabel emulator. Kedua pemeriksaan `predeploy-check.ps1` menghasilkan `ALL_PASS=True`. Berkas env tetap di luar Git.
- `kost-ml` lebih dahulu (B4, 137 detik), lalu `kost-web` (5c, 159 detik). Keduanya memakai akun layanan masing-masing dan maksimum 2 instance. Memori ML 512 MiB dan web 1 GiB. Pemeriksaan awal kedua revisi menunjukkan probe berhasil dan 0 `ERROR`.
- CLI B4 dengan `--no-allow-unauthenticated` menampilkan `Setting IAM Policy...done`. Pemeriksaan baca-saja memastikan ML privat dengan tepat satu binding `roles/run.invoker` yang hanya berisi akun layanan `kost-web`. Kebijakan web sebelum dan sesudah deploy identik, dengan satu binding publik `roles/run.invoker` untuk `allUsers`.

#### Uji pertama dan rollback sementara

Pada 21.30 WIB, `smoke-q1a.mjs` berhenti di `stage=search` sebelum mencetak `parse_http`. Cloud Run mencatat HTTP 200 untuk `POST /api/parse-room-query` dan `GET /?ac=ya&kmd=1`. Dari 30 entri log sesudah uji pertama, tidak ada `ERROR` atau HTTP 5xx. Trafik web segera dikembalikan 100% ke `kost-web-00036-nkt`. `/health` menjawab 200 dengan `status=ok`. ML tetap di revisi baru.

Penyebab yang dapat direproduksi ada di skrip uji. Playwright mencoba membaca `response.json()` ketika halaman sudah berpindah ke hasil pencarian. Pada simulasi lokal tanpa jaringan, pola lama menghasilkan `Protocol error (Network.getResponseBody): No resource with given identifier found` meskipun klik, navigasi, dan tampilan kriteria berhasil. Pola yang hanya membaca status berhasil. Skrip pertama hanya mencatat `Error` sehingga pesan persis dari percobaan produksi tidak dapat dipastikan. Skrip lama juga menjawab 204 untuk sebagian GET Next.js. Tidak ada bukti bahwa pemblokiran itu sendiri memicu kegagalan.

#### Uji chatbot dan pemulihan trafik

1. Saat `kost-web-00036-nkt` melayani trafik bersama `kost-ml-00020-xmn`, `live-chat-widget.mjs --header` membuka satu panel pada 1280×800. Pertanyaan “Berapa harga kamar AC?” menghasilkan tepat satu `POST /api/chat` (HTTP 200, `reply_type=answer`, `intent=price`, `fallback_reason=null`) dan satu `POST /api/chat/warmup`. Jawaban tampil dalam 3,416 detik. Uji chat tidak diulang.
2. Pemilik mengizinkan efek otomatis satu pertanyaan di Firestore produksi, yaitu pembaruan penghitung kuota harian dan kuota pengunjung, pencatatan metadata chat, serta penyimpanan jawaban tersamarkan. Seperti pada uji `panel-figma-v4` 13 Desember, aplikasi menjalankan alur chat biasa. Tidak ada pemeriksaan langsung atas dokumen Firestore. Beacon kunjungan dan POST lain diblokir selama uji chat.
3. Perbaikan `smoke-q1a.mjs` hanya di scratchpad. Skrip meneruskan GET dari origin yang sama, termasuk RSC, `_rsc` dan `/_next/`, serta memeriksa status parser, URL akhir dan kriteria yang terlihat. Jika gagal, skrip mencetak `err.message` yang disamarkan dan langkah terakhir yang berhasil.
4. Pada 21.45 WIB, `update-traffic` mengarahkan kembali 100% trafik web ke `kost-web-00037-kfh` tanpa deploy ulang. **Uji asap langsung lulus** pada 360×780. Hanya satu POST pencarian diteruskan dalam uji ini dan beacon dinonaktifkan.

| Pemeriksaan pada `kost-web-00037-kfh` | Hasil |
| --- | --- |
| `/health` dan `/pengelola` tanpa sesi | 200 dengan `status=ok` dan 307 ke `/pengelola/masuk` |
| `/`, `/kamar/B-16`, `/biaya-dan-aturan` | Ketiganya 200 dengan satu H1, tautan lewati isi, dan alamat sesuai konfigurasi |
| “kamar AC kamar mandi dalam” | Parser 200, `/?ac=ya&kmd=1`, “AC · Kamar mandi dalam · Semua status”. Katalog menampilkan hasil kosong (0 kamar), sehingga kecocokan kartu individual belum teruji di produksi. |
| WhatsApp B-16 | Satu tautan `wa.me` dengan nomor, templat dua baris dan tautan kamar sesuai. Tombol tidak diklik. |
| Log pascauji revisi web | 126 entri, 0 `ERROR` ke atas, 0 `WARNING`, 0 HTTP 5xx dan 0 `ConfigError`. Empat pesan memuat `MaxListenersExceededWarning`. Kedua percobaan pencarian tercatat 200 untuk parser dan halaman hasil. |

**Menunggu pemilik repo.** Uji panel setelah masuk, termasuk Bagikan, Ringkasan, Indikator dan alur perubahan status kamar lalu “Urungkan” dengan pengecekan katalog publik. Untuk panel produksi, pengujian otomatis hanya memeriksa pengalihan tanpa sesi.

Bukti lokal di `F:\kost-scratch\rilis-q1a\` meliputi log gerbang dan deploy `01–06`, kegagalan dan rollback `07–08`, IAM dan chat `09–10`, pemeriksaan skrip dan trafik `11–12`, `14-web-logs.txt` serta reproduksi lokal `14-mock-navigation-utf8.txt`.

### Rilis Figma v5 untuk kost-web (15 Desember 2026)

Pemilik repo menyetujui [rancangan v5](../../.kiro/specs/figma-pencarian-dan-panel/design.md), implementasi, pengujian, dan rilis `kost-web` di `kost-umik-susi`, region `asia-southeast2`. Katalog menyatukan pencarian dengan kalimat dan saringan manual. Panel memperbarui Bagikan, Ringkasan, dan Indikator. `kost-ml` tetap pada rilis Q1A. Tidak ada perubahan kontrak API, IAM, Firestore atau Storage.

| Layanan | Sumber | Revisi setelah rilis | Target rollback |
| --- | --- | --- | --- |
| `kost-web` | `main` pada `7317f75` | **`kost-web-00038-s22`**, 100% trafik | `kost-web-00037-kfh`, tidak dipakai |

#### Persiapan dan perpindahan trafik

1. [Pengujian lokal](figma-pencarian-dan-panel.md) lulus. Lint bersih, 2.165 uji unit, 853 emulator dan 593 E2E lulus. Tiga uji tambahan pada build dari `web/` saja lulus. Data contoh dan tautan demo Ringkasan serta Indikator tidak ikut online. Akses langsung ke `?demo=1` diuji di build lokal tanpa data demo.
2. Setelah pemeriksaan 32 berkas yang berubah dan sinkronisasi fast-forward, `origin/main` maju dari `d7a2a64` ke `7317f75`. Pohon kerja bersih. Daftar unggah berisi 557 berkas terlacak dan satu deklarasi tipe buatan Next.js. Lima SVG disertakan. Tidak ditemukan sumber yang hilang, berkas terlarang atau CSV.
3. Sebelum deploy, 100% trafik terikat ke `kost-web-00037-kfh`. Seluruh 13 variabel disalin dari revisi tersebut ke scratchpad dalam UTF-8 tanpa BOM. Tidak ada variabel emulator. Hasil `predeploy-check.ps1 -Service web` adalah `ALL_PASS=True`. Deploy 5c dari `web/` berlangsung 136 detik dengan akun layanan `kost-web`, memori 1 GiB dan maksimum 2 instans.
4. Pemeriksaan awal di `t7-ready.log` menghasilkan `OK=False` karena mengharuskan nama revisi terakhir yang siap dan yang dibuat langsung sama. Cloud Run sudah membuat `00038-s22`, sedangkan alokasi trafik tetap di `00037-kfh`. [Alokasi ke revisi tertentu bertahan pada deploy berikutnya](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration). Trafik ditahan selama pemeriksaan langsung. Revisi baru menunjukkan `Ready=True`, `ContainerReady=True` dan `Active=False` dengan alasan `Retired`. Konfigurasi sesuai, 13 nilai env identik berdasarkan SHA-256, kebijakan invoker tetap sama, dan belum ada entri log pada revisi tanpa trafik.
5. Pada 02.36 WIB, `update-traffic` mengarahkan 100% trafik ke `kost-web-00038-s22` dan uji asap langsung dijalankan. Pemeriksaan sesudahnya memperlihatkan revisi dibuat, siap dan aktif yang sama, 13 nilai env tetap identik, nol variabel emulator dan kebijakan IAM tetap satu binding `roles/run.invoker` untuk `allUsers`. Tidak diperlukan deploy ulang atau rollback.

#### Uji asap publik

| Pemeriksaan | Hasil |
| --- | --- |
| Kesehatan dan akses | `/health` 200 dengan `status=ok`. `/pengelola` tanpa sesi 307 ke `/pengelola/masuk`. |
| Katalog dan kamar | `/` dan `/kamar/B-16` 200. Satu H1, tautan lewati isi dan alamat sesuai konfigurasi di kedua halaman. Katalog muat di 360 dan 1280 piksel. Ikon pencarian tampil di desktop. |
| Pencarian | Contoh hanya mengisi isian. Saringan manual tersedia. “kamar AC kamar mandi dalam” menghasilkan satu `POST /api/parse-room-query` 200, URL `/?ac=ya&kmd=1` dan teks “AC · Kamar mandi dalam · Semua status”. Hasil kosong (0 kamar). Kartu dengan kecocokan positif diuji di emulator. |
| WhatsApp B-16 | Nomor, templat dua baris dan tautan kamar sesuai. Tidak ada klik atau pengiriman pesan. |
| Batas uji | Beacon dinonaktifkan. Skrip hanya meneruskan satu POST pencarian. Tidak ada chat atau penulisan data produksi dari uji. |
| Log revisi pada 02.37 WIB | 83 entri, satu respons parser 200, nol `ERROR` ke atas, nol HTTP 5xx dan nol `ConfigError`. Empat pesan `MaxListenersExceededWarning` juga pernah muncul pada rilis Q1A. |

**Menunggu pengelola.** Setelah masuk di perangkat sendiri, periksa urutan prioritas dan pratinjau Bagikan, ganti bulan dan pratinjau cetak Ringkasan, serta buka perbandingan promosi dari bagian atas Indikator. Tampilan bergantung pada tanggal resmi dan jumlah hari yang sudah selesai.

Bukti tersimpan di `F:\kost-scratch\figma-fitur-baru\`. Log `t7-git*`, `t7-before`, `t7-predeploy`, `t7-manifest`, `t7-deploy`, `t7-ready*`, `t7-revision`, `t7-pinned`, `t7-startup`, `t7-traffic`, `t7-smoke`, `t7-active` dan `t7-logs` memakai ekstensi `.log`. Berkas env tetap di luar repo.

### Rilis perbaikan celah kolom katalog untuk kost-web (15 Desember 2026)

Izin tertulis pemilik repo, 15 Desember 2026: push fast-forward commit `54e3abc` (`fix(web): let the catalogue columns flow without row gaps`) dan deploy hanya `kost-web` ke `kost-umik-susi`, region `asia-southeast2`, lalu mengalihkan trafik dengan `--to-latest`. `kost-ml` tetap pada `kost-ml-00020-xmn`. Tidak ada perubahan kontrak API, IAM, Firestore, atau Storage.

| Layanan | Sumber | Revisi setelah rilis | Target rollback |
| --- | --- | --- | --- |
| `kost-web` | `main` pada `54e3abc` | **`kost-web-00039-zwb`**, 100% trafik (`latestRevision=true`) | `kost-web-00038-s22`, tidak dipakai |

#### Persiapan, deploy, dan pengalihan trafik

1. Gerbang lokal sebelum push (`F:\kost-scratch\gap-katalog\`): `tsc` dan `lint` 0 (`log-tsc.txt`, `log-lint.txt`); `npm run test:all` lulus pada putaran ke-2 (`log-test-all-2.txt`: unit `137/137` / `2.165` test, emulator `52/52` / `853` test, 0 crash `0xC0000409`; putaran ke-1 `log-test-all.txt` mengalami 1 fluktuasi stempel waktu pada `tests/emulator/owner-insights.test.ts`); `npm run test:e2e` lulus penuh pada putaran ke-2 (`log-test-e2e-2.txt`: `594/594` test; putaran ke-1 `log-test-e2e.txt` mengalami 1 fluktuasi dikenal pada `e2e/photo-upload-body.spec.ts:175` status `null`).
2. `git push origin main` maju fast-forward `0cc72c1..54e3abc`.
3. Sebelum deploy, revisi aktif `kost-web-00038-s22` melayani `100%` trafik dengan alokasi terikat (*pinned*) ke nama revisi. Ke-13 variabel env disalin apa adanya ke `F:\kost-scratch\gap-katalog\deploy-env.yaml` (UTF-8 tanpa BOM, `ROUND_TRIP_IDENTICAL=True`, `EMULATOR_VARS=0`, `KOST_ADDRESS` posisi 38 `U+002D` / `0` `?`). Pemeriksaan `predeploy-check.ps1 -Service web` menghasilkan **`ALL_PASS=True`** (`HEAD=54e3abc`, `UPLOAD_COUNT=558`, `FORBIDDEN=0`, `DIRTY_SERVICE=0`, `WEB_ENV_LOCAL_ABSENT=True`).
4. Deploy 5c dari folder `web/` (`--source .`, SA `kost-web@kost-umik-susi.iam.gserviceaccount.com`, `--memory 1Gi`, `--max-instances 2`, `--env-vars-file`, `--quiet`, tanpa `--allow-unauthenticated`) selesai `DEPLOY_EXIT=0` (`3 menit 19 detik`) dan membuat revisi **`kost-web-00039-zwb`** (`Ready=True`, 13 hash env identik, `EMULATOR_VARS=0`, IAM identik). Karena trafik masih terikat ke `kost-web-00038-s22`, revisi baru tertahan di `0%` trafik.
5. Atas izin tertulis tambahan pemilik repo, `gcloud run services update-traffic kost-web --region asia-southeast2 --to-latest --project kost-umik-susi` dijalankan (`UPDATE_TRAFFIC_EXIT=0`). Pemeriksaan `describe` dan `get-iam-policy` sesudahnya memastikan `kost-web-00039-zwb` menerima `100%` trafik dengan `latestRevision=True`, 13 hash env identik (`NAMES_SAME=True`, `VALUES_SAME=True`), dan kebijakan IAM tetap satu binding `roles/run.invoker` untuk `allUsers`.

#### Uji asap produksi (`kost-web-00039-zwb`)

| Pemeriksaan | Hasil |
| --- | --- |
| Kesehatan dan akses | `/health` `200` (`status=ok`, `service=kost-web`); `/pengelola` tanpa sesi `307` ke `/pengelola/masuk`. |
| Tata letak `/` di `1280×800` | `200`, 1 `<h1>`, 0 gulir mendatar (`scrollWidth=1280`), 1 kartu kamar tersedia + 20 petak status + 4 kartu "Kenapa di sini". Jarak vertikal "Info kosong" → "Kenapa di sini" = **`24 px`**, jarak daftar kamar → "Status 20 kamar" = **`24 px`**, selisih dasar kedua kolom = **`33 px`**, jarak ke "Paling banyak ditanyakan" = **`64 px`**. |
| Batas uji tanpa tulis data | `navigator.sendBeacon` dinonaktifkan dan seluruh permintaan non-GET/beacon diblokir (`1` `POST /api/visits` diblokir); 0 penulisan ke database produksi. |
| Log revisi baru (`logging read`) | `10` entri, **`0 ERROR`**, **`0 WARNING`**, **`0 HTTP 5xx`**, **`0 ConfigError`**, `0 MaxListenersExceededWarning`. |

#### Pelajaran operasional (penguncian trafik `--to-revisions`)

Rollback atau pengalihan trafik dengan `--to-revisions <nama-revisi>=100` mengunci (*pin*) alokasi trafik Cloud Run ke nama revisi tertentu, sehingga deploy berikutnya (`gcloud run deploy`) tetap membuat revisi baru pada `0%` trafik dan tidak otomatis mengambil alih trafik. Setelah rollback selesai dan masalah diperbaiki, kembalikan alokasi trafik dengan `--to-latest` agar deploy berikutnya otomatis melayani `100%` trafik.

Bukti lokal tersimpan di `F:\kost-scratch\gap-katalog\` (`log-before-env.txt`, `log-predeploy.txt`, `log-deploy.txt`, `log-after-deploy-check.txt`, `log-update-traffic.txt`, `log-after-traffic-check.txt`, `log-prod-smoke.txt`, `prod-00039-metrics.json`, `prod-00039-1280.png`, dan `log-00039-post-smoke.json`). Berkas env tetap di luar repo.

### Rilis ikon chatbot dan akordeon Biaya & aturan untuk kost-web (15 Desember 2026)

Izin tertulis pemilik repo, 15 Desember 2026: push fast-forward commit `be823be` (`feat(web): bot icon for the chatbot and one open fee question at a time`) dan deploy hanya `kost-web` ke `kost-umik-susi`, region `asia-southeast2`. `kost-ml` tetap pada `kost-ml-00020-xmn`. Tidak ada perubahan kontrak API, IAM, Firestore, atau Storage.

| Layanan | Sumber | Revisi setelah rilis | Target rollback |
| --- | --- | --- | --- |
| `kost-web` | `main` pada `be823be` | **`kost-web-00040-956`**, 100% trafik (`latestRevision=true`) | `kost-web-00039-zwb`, tidak dipakai |

#### Persiapan dan deploy

1. Gerbang lokal sebelum push (`F:\kost-scratch\bot-faq\`): `tsc` dan `lint` 0 (`log-tsc.txt`, `log-lint.txt`); `npm run test:all` lulus di putaran pertama (`log-test-all.txt`: unit `137/137` / `2.166` test, emulator `52/52` / `853` test, 0 crash `0xC0000409`); `npm run test:e2e` lulus di putaran pertama (`log-test-e2e.txt`: `596/596` test, 15,3 menit). Perbandingan lokal sebelum/sesudah (`metrics-before.json` vs `metrics-after.json`) memastikan tata letak `360 px` tidak berubah selain ikon.
2. `git push origin main` maju fast-forward `ff5085f..be823be`.
3. Sebelum deploy, revisi aktif `kost-web-00039-zwb` melayani `100%` trafik dengan `latestRevision=True`. Ke-13 variabel env disalin apa adanya ke `F:\kost-scratch\bot-faq\deploy-env.yaml` (UTF-8 tanpa BOM, `ROUND_TRIP_IDENTICAL=True`, `EMULATOR_VARS=0`, `KOST_ADDRESS` posisi 38 `U+002D` / `0` `?`). Pemeriksaan `predeploy-check.ps1 -Service web` menghasilkan **`ALL_PASS=True`** (`HEAD=be823be`, `UPLOAD_COUNT=558`, `FORBIDDEN=0`, `DIRTY_SERVICE=0`, `WEB_ENV_LOCAL_ABSENT=True`).
4. Deploy 5c dari folder `web/` (`--source .`, SA `kost-web@kost-umik-susi.iam.gserviceaccount.com`, `--memory 1Gi`, `--max-instances 2`, `--env-vars-file`, `--quiet`, tanpa `--allow-unauthenticated`) selesai `DEPLOY_EXIT=0` (`3 menit 26 detik`), membuat revisi **`kost-web-00040-956`** yang langsung melayani `100%` trafik (`latestRevision=True`).
5. Pemeriksaan `describe` dan `get-iam-policy` pascadeploy memastikan `kost-web-00040-956` aktif pada `100%` trafik, 13 hash env identik (`NAMES_SAME=True`, `VALUES_SAME=True`, `EMULATOR_VARS=0`), dan kebijakan IAM tetap satu binding `roles/run.invoker` untuk `allUsers`.

#### Uji asap produksi (`kost-web-00040-956`)

| Pemeriksaan | Hasil |
| --- | --- |
| Kesehatan dan akses | `/health` `200` (`status=ok`, `service=kost-web`); `/pengelola` tanpa sesi `307` ke `/pengelola/masuk`. |
| Tampilan `/` di `360×800` | `200`, 1 `<h1>`, `scrollWidth=360`; `header-chatbot-icon` dan peluncur memakai `BotIcon` (`data-icon="bot"`), tombol bilah bawah `"Tanya pengelola"` tetap `MessageIcon` (`data-icon="message"`). |
| Tampilan `/` di `1280×800` | `200`, 1 `<h1>`, `scrollWidth=1280`; tombol kepala `"Tanya chatbot"`, peluncur, kepala panel chat, dan avatar bot memakai `BotIcon`; `"Tanya pengelola"` di kepala dan ajakan survei tetap `MessageIcon`. |
| Akordeon `"Biaya & aturan"` | Kelima `<details>` membawa `name="home-faq"`: membuka pertanyaan ke-1 lalu ke-2 otomatis menutup ke-1 (`[false, true, false, false, false]`), dan mengeklik ulang ke-2 menutup semuanya (`[false, false, false, false, false]`). |
| Batas uji tanpa tulis data | `navigator.sendBeacon` dinonaktifkan dan seluruh permintaan non-GET diblokir (`POST /api/chat/warmup` diblokir); 0 penulisan ke database produksi. |
| Log revisi baru (`logging read`) | `60` entri, **`0 ERROR`**, **`0 WARNING`**, **`0 HTTP 5xx`**, **`0 ConfigError`**, `4 MaxListenersExceededWarning` (sama seperti rilis sebelumnya). |

Bukti lokal tersimpan di `F:\kost-scratch\bot-faq\` (`before-*.png`, `after-*.png`, `metrics-before.json`, `metrics-after.json`, `log-tsc.txt`, `log-lint.txt`, `log-test-all.txt`, `log-test-e2e.txt`, `log-before-env.txt`, `log-predeploy.txt`, `log-deploy.txt`, `log-after-deploy-check.txt`, `log-prod-smoke.txt`, `prod-00040-metrics.json`, `prod-00040-*.png`, dan `log-00040-post-smoke.json`). Berkas env tetap di luar repo.

### Rilis penghapusan sticky kartu kamar desktop untuk kost-web (15 Desember 2026)

Izin tertulis pemilik repo, 15 Desember 2026: push fast-forward commit `4396510` (`fix(web): stop the room card from sticking on desktop`) dan deploy hanya `kost-web` ke `kost-umik-susi`, region `asia-southeast2`. `kost-ml` tetap pada `kost-ml-00020-xmn`. Tidak ada perubahan kontrak API, IAM, Firestore, atau Storage.

| Layanan | Sumber | Revisi setelah rilis | Target rollback |
| --- | --- | --- | --- |
| `kost-web` | `main` pada `4396510` | **`kost-web-00041-l5n`**, 100% trafik (`latestRevision=true`) | `kost-web-00040-956`, tidak dipakai |

#### Persiapan dan deploy

1. Gerbang lokal sebelum push (`F:\kost-scratch\sticky-kamar\`): `tsc` dan `lint` 0 (`log-tsc.txt`, `log-lint.txt`); `npm run test:all` lulus di putaran pertama (`log-test-all.txt`: unit `137/137` / `2.167` test, emulator `52/52` / `853` test, 0 crash `0xC0000409`); `npm run test:e2e` lulus di putaran pertama (`log-test-e2e.txt`: `597/597` test, 15,0 menit). Perbandingan lokal sebelum/sesudah (`metrics-before.json` vs `metrics-after.json`) memastikan `room-card-rail` di `1280 px` ikut tergulir (`y=161` → `y=-950`, `0` tumpang tindih), `faq-topic-nav` di `/biaya-dan-aturan` tidak lagi tertutup kepala halaman (`overlapsHeader: false`), dan geometri `360 px` tetap identik.
2. `git push origin main` maju fast-forward `5b09370..4396510`.
3. Sebelum deploy, revisi aktif `kost-web-00040-956` melayani `100%` trafik dengan `latestRevision=True`. Ke-13 variabel env disalin apa adanya ke `F:\kost-scratch\sticky-kamar\deploy-env.yaml` (UTF-8 tanpa BOM, `ROUND_TRIP_IDENTICAL=True`, `EMULATOR_VARS=0`, `KOST_ADDRESS` posisi 38 `U+002D` / `0` `?`). Pemeriksaan `predeploy-check.ps1 -Service web` menghasilkan **`ALL_PASS=True`** (`HEAD=4396510`, `UPLOAD_COUNT=558`, `FORBIDDEN=0`, `DIRTY_SERVICE=0`, `WEB_ENV_LOCAL_ABSENT=True`).
4. Deploy 5c dari folder `web/` (`--source .`, SA `kost-web@kost-umik-susi.iam.gserviceaccount.com`, `--memory 1Gi`, `--max-instances 2`, `--env-vars-file`, `--quiet`, tanpa `--allow-unauthenticated`) selesai `DEPLOY_EXIT=0` (`3 menit 35 detik`), membuat revisi **`kost-web-00041-l5n`** yang langsung melayani `100%` trafik (`latestRevision=True`).
5. Pemeriksaan `describe` dan `get-iam-policy` pascadeploy memastikan `kost-web-00041-l5n` aktif pada `100%` trafik, 13 hash env identik (`NAMES_SAME=True`, `VALUES_SAME=True`, `EMULATOR_VARS=0`), dan kebijakan IAM tetap satu binding `roles/run.invoker` untuk `allUsers`.

#### Uji asap produksi (`kost-web-00041-l5n`)

| Pemeriksaan | Hasil |
| --- | --- |
| Kesehatan dan akses | `/health` `200` (`status=ok`, `service=kost-web`); `/pengelola` tanpa sesi `307` ke `/pengelola/masuk`. |
| Halaman kamar `/kamar/B-16` di `1280×800` | `200`, `scrollWidth=1280`, `room-card-rail` berposisi `static`. Posisi awal: `panelY=161`, `0` tumpang tindih. Digulir ke `"Lokasi"` (`scrollY=1131`): `panelY=-970` (ikut tergulir keluar layar), **`0` tumpang tindih** dengan `"Lokasi"` maupun `"Bagikan kamar ini"`. |
| `/biaya-dan-aturan` di `1280×800` | `200`, `faq-topic-nav` berposisi `static`; saat digulir ke bawah (`scrollY=3017`), `navY=-2704` dan `overlapsHeader=false`. |
| Halaman kamar `/kamar/B-16` di `360×800` | `scrollWidth=360`, `room-card-rail` tetap `display: contents`, `whatsapp-bar` tetap `position: sticky`. |
| Batas uji tanpa tulis data | `navigator.sendBeacon` dinonaktifkan dan seluruh permintaan non-GET diblokir (`3` `POST /api/visits` diblokir); 0 penulisan ke database produksi. |
| Log revisi baru (`logging read`) | `83` entri, **`0 ERROR`**, **`0 WARNING`**, **`0 HTTP 5xx`**, **`0 ConfigError`**, `4 MaxListenersExceededWarning` (sama seperti rilis sebelumnya). |

Bukti lokal tersimpan di `F:\kost-scratch\sticky-kamar\` (`before-*.png`, `after-*.png`, `metrics-before.json`, `metrics-after.json`, `log-tsc.txt`, `log-lint.txt`, `log-test-all.txt`, `log-test-e2e.txt`, `log-predeploy.txt`, `log-deploy.txt`, `prod-00041-metrics.json`, `prod-00041-*.png`, dan `log-00041-post-smoke.json`). Berkas env tetap di luar repo.

### Rilis lapisan header publik dan perataan kartu beranda panel untuk kost-web (15 Desember 2026)

Izin tertulis pemilik repo, 15 Desember 2026: push fast-forward commit `2d8f0e9` (`fix(web): keep the header above page content and align the dashboard cards`) dan deploy hanya `kost-web` ke `kost-umik-susi`, region `asia-southeast2`. `kost-ml` tetap pada `kost-ml-00020-xmn`. Tidak ada perubahan kontrak API, IAM, Firestore, atau Storage.

| Layanan | Sumber | Revisi setelah rilis | Target rollback |
| --- | --- | --- | --- |
| `kost-web` | `main` pada `2d8f0e9` | **`kost-web-00042-9db`**, 100% trafik (`latestRevision=true`) | `kost-web-00041-l5n`, tidak dipakai |

#### Persiapan dan deploy

1. Gerbang lokal sebelum push (`F:\kost-scratch\header-panel\`): `tsc` dan `lint` 0 (`log-tsc.txt`, `log-lint.txt`); `npm run test:all` lulus (`log-test-all.txt`: unit `137/137` / `2.168` test, emulator `52/52` / `853` test, 0 crash `0xC0000409`); `npm run test:e2e` lulus penuh pada putaran pascaperbaikan (`log-test-e2e.txt`: `598/598` test, 15,4 menit; putaran pertama menemukan selisih 8 px pada tinggi 4 kartu beranda karena `space-y-2` pada `StatusBoxes` masih berlaku saat `lg:contents`, lalu diperbaiki menjadi `max-lg:space-y-2 lg:contents`). Perbandingan lokal sebelum/sesudah (`metrics-before.json` vs `metrics-after.json`) memastikan di `1280×800` tombol kepala `"Tanya chatbot"` dan `"Tanya pengelola"` selalu menjadi elemen teratas (`elementFromPoint`) saat halaman kamar digulir, keempat kartu beranda panel memiliki selisih tepi atas `0 px` dan selisih tinggi `0 px` (`y=123,5`, `h=200`), `"30 hari terakhir"` selalu terlihat, `<details>` `"Keterangan"` dapat dibuka/ditutup tanpa JS, dan tampilan `360 px` tetap identik (`cardHeight=186 px`, keterangan terbuka otomatis).
2. `git push origin main` maju fast-forward `723288d..2d8f0e9`.
3. Sebelum deploy, revisi aktif `kost-web-00041-l5n` melayani `100%` trafik dengan `latestRevision=True`. Ke-13 variabel env disalin apa adanya ke `F:\kost-scratch\header-panel\deploy-env.yaml` (UTF-8 tanpa BOM, `ROUND_TRIP_IDENTICAL=True`, `EMULATOR_VARS=0`, `KOST_ADDRESS` posisi 38 `U+002D` / `0` `?`). Pemeriksaan `predeploy-check.ps1 -Service web` menghasilkan **`ALL_PASS=True`** (`HEAD=2d8f0e9`, `UPLOAD_COUNT=558`, `FORBIDDEN=0`, `DIRTY_SERVICE=0`, `WEB_ENV_LOCAL_ABSENT=True`).
4. Deploy 5c dari folder `web/` (`--source .`, SA `kost-web@kost-umik-susi.iam.gserviceaccount.com`, `--memory 1Gi`, `--max-instances 2`, `--env-vars-file`, `--quiet`, tanpa `--allow-unauthenticated`) selesai `DEPLOY_EXIT=0` (`3 menit 3 detik`), membuat revisi **`kost-web-00042-9db`** yang langsung melayani `100%` trafik (`latestRevision=True`).
5. Pemeriksaan `describe` dan `get-iam-policy` pascadeploy memastikan `kost-web-00042-9db` aktif pada `100%` trafik, 13 hash env identik (`NAMES_SAME=True`, `VALUES_SAME=True`, `EMULATOR_VARS=0`), dan kebijakan IAM tetap satu binding `roles/run.invoker` untuk `allUsers`.

#### Uji asap produksi (`kost-web-00042-9db`)

| Pemeriksaan | Hasil |
| --- | --- |
| Kesehatan dan akses | `/health` `200` (`status=ok`, `service=kost-web`); `/pengelola` tanpa sesi `307` ke `/pengelola/masuk`. |
| Halaman kamar `/kamar/B-16` di `1280×800` | `200`; saat digulir (`scrollY=466`) sehingga tombol kartu kamar tepat di belakang kepala halaman, `header` `sticky` `zIndex=30` berlatar `rgb(255, 255, 255)`, `whatsapp-bar` `zIndex=auto`, dan `elementFromPoint` pada titik tengah `header-chatbot-button` maupun `header-whatsapp-link` mengembalikan tombol header itu sendiri. |
| `/` dan `/biaya-dan-aturan` di `1280×800` | Keduanya `200`; saat digulir (`scrollY=423` dan `scrollY=320`), kedua tombol kepala halaman tetap berada di atas seluruh konten (`isHeaderBtn=true`). |
| Batas uji tanpa tulis data | `navigator.sendBeacon` dinonaktifkan dan seluruh permintaan non-GET diblokir (`3` `POST /api/visits` diblokir); 0 penulisan ke database produksi. |
| Log revisi baru (`logging read`) | `87` entri, **`0 ERROR`**, **`0 WARNING`**, **`0 HTTP 5xx`**, **`0 ConfigError`**, `4 MaxListenersExceededWarning` (sama seperti rilis sebelumnya). |

Bukti lokal tersimpan di `F:\kost-scratch\header-panel\` (`before-*.png`, `after-*.png`, `metrics-before.json`, `metrics-after.json`, `log-tsc.txt`, `log-lint.txt`, `log-test-all.txt`, `log-test-e2e.txt`, `log-predeploy.txt`, `log-deploy.txt`, `prod-00042-metrics.json`, `prod-00042-room-1280-scroll.png`, dan `log-00042-post-smoke.json`). Berkas env tetap di luar repo.

---

## Rilis motion-interactions untuk kost-web (16 Desember 2026)

[Keputusan M-A–M-E](../keputusan.md#gerak-dan-interaksi-15-desember-2026) mengizinkan satu rilis web. `feat/motion-interactions` dari `060b4ec` masuk ke `main` melalui fast-forward. Commit rilis `3729103`. Pemilik membatasi verifikasi Lighthouse produksi ke HP dan meminta tangkapan layar di kedua lebar.

- Pada commit bersih, lint dan tipe lulus, `npm run test:all` meluluskan 2.182 unit dan 853 emulator, `npm run test:e2e` meluluskan 640 uji termasuk 42 uji gerak. Uji meliputi lebar 360, 768, 1024 dan 1280 px, gerak dikurangi, tanpa JavaScript, cetak, fokus, pengumuman dan pergeseran tata letak. Sebelumnya worker Windows berhenti di `photos.test.ts` (0xC0000409). Ulang berkas 13/13 lalu run penuh lulus pada kode yang sama.
- Enam kombinasi Lighthouse lokal dan 22 pemeriksaan JS awal lulus. Efek masuk otomatis di detail kamar dilepas setelah TBT HP sempat melampaui batas. [Pengukuran lengkap](lighthouse.md#15-gerak-dan-interaksi-16-desember-2026).
- Pradeploy lulus dua kali (`ALL_PASS=True`). Revisi awal dan target pemulihan `kost-web-00042-9db`, 100% dengan `latestRevision=true`. Ketiga belas variabel aktif diekspor identik ke YAML UTF-8 tanpa BOM di luar repo, tanpa variabel emulator. Pemeriksaan unggahan mencakup 573 berkas dan menemukan 0 berkas terlarang.
- Deploy dari `web` sesuai langkah 5c dengan sumber `.`, akun layanan khusus `kost-web`, region `asia-southeast2`, memori 1 GiB, maksimum dua instans, berkas env hasil ekspor dan `--quiet`. Akses publik dan `kost-ml` tidak diubah.

| Verifikasi | Hasil |
| --- | --- |
| Revisi setelah deploy | `kost-web-00043-5tj` menerima 100% trafik pada 01.42 WIB, `latestRevision=true`. Akun layanan, batas instans, memori dan 13 variabel sesuai. Kebijakan IAM sebelum dan sesudah identik. |
| GET tanpa sesi | `/health` 200 dan `/pengelola` 307 ke `/pengelola/masuk`. |
| Log revisi | Tidak ada entri yang cocok dengan ERROR atau lebih tinggi, HTTP 5xx atau ConfigError, baik sebelum maupun sesudah Lighthouse. |
| Lighthouse HP | Lulus di `/` dan `/kamar/B-16`. Tiga putaran per rute. Hanya GET dan HEAD diteruskan, enam panggilan beacon diblokir. |
| Keputusan | Rilis diterima pada 01.44 WIB. `kost-web-00043-5tj` tetap aktif 100% dan tidak ada rollback. |

Bukti di `F:\kost-scratch\goal-motion\logs\` mencakup `full3-summary.log`, `full2-photos.log`, `screenshots/index.html` (64 PNG dari 13 alur), `predeploy.log`, `snapshot.log`, `env-equality.log`, `predeploy-active.log`, `release-summary.log` dan `prod-live-metrics.log`. Uji panel bersesi memakai emulator. Pemilik memeriksa panel produksi di HP setelah masuk.

## Rilis motion-interactions revisi 2 untuk kost-web (16 Desember 2026)

Sesuai [keputusan M-F](../keputusan.md#gerak-dan-interaksi-15-desember-2026), `feat/motion-interactions-v2` masuk ke `main` melalui fast-forward dari `0e622de` ke `1ecacb1`. Perubahan meliputi gelombang titik selama chatbot menunggu jawaban, gerak halaman publik dan umpan balik panel.

- Lint, pemeriksaan tipe, 2.183 uji unit, 853 uji emulator dan 640 uji Playwright lulus pada commit bersih. Sebanyak 42 uji Playwright memeriksa gerak. Pada run sebelumnya, pengukuran tombol 44 px saat animasi masuk masih berjalan menghasilkan 43,99997 px. Dua uji kini menunggu gerak masuk selesai sebelum mengukur. Batas 44 px tetap berlaku tanpa pembulatan.
- Enam kombinasi [Lighthouse lokal](lighthouse.md#16-gerak-dan-interaksi-revisi-2-16-desember-2026) dan 22 pemeriksaan JS awal lulus. Rekaman 13 alur di 360 dan 1280 px menghasilkan 26 video dan 64 tangkapan layar. Dalam rekaman HP, ketiga titik bergerak selama tiga siklus berturut-turut pada simulasi tunggu 3,2 detik.
- Dua pemeriksaan pradeploy lulus. Dari 574 berkas unggahan, tidak ada berkas terlarang. Sebelum deploy, `kost-web-00043-5tj` melayani 100% trafik dan menjadi target pemulihan. Ekspor 13 variabel aktif ke YAML di luar repo cocok seluruhnya.
- Deploy dari `web` ke `asia-southeast2` memakai sumber `.`, akun layanan khusus web, memori 1 GiB dan maksimum dua instans. Layanan `kost-ml` tidak berubah.

| Verifikasi | Hasil |
| --- | --- |
| Revisi | Pada 15.05 WIB, `kost-web-00044-m4v` menerima 100% trafik. Konfigurasi, 13 variabel dan kebijakan IAM sama dengan versi sebelumnya. |
| GET tanpa sesi dan log awal | `/health` 200, `/pengelola` 307 ke `/pengelola/masuk`. Log awal bebas ERROR, HTTP 5xx dan ConfigError. |
| Lighthouse HP | Hanya GET dan HEAD diteruskan. Keenam putaran valid, masing-masing memblokir satu beacon. Detail B-16 lulus. Kenaikan LCP Beranda 133,43 ms melampaui batas 100 ms. |
| Pemulihan | Pada 15.06 WIB Cloud Run mengembalikan 100% trafik ke **`kost-web-00043-5tj`**. `/health` 200. Pemeriksaan ulang konfigurasi dan status trafik pada 15.07 WIB mengonfirmasi revisi lama aktif 100%. |

**Aktif kembali pada 15.18 WIB.** Sesuai [keputusan M-G](../keputusan.md#gerak-dan-interaksi-15-desember-2026), kedua rute lulus berdasarkan median tiga putaran HP yang sudah direkam. Setelah memastikan revisi terbaru yang dibuat dan siap masih `kost-web-00044-m4v`, `gcloud run services update-traffic kost-web --region asia-southeast2 --project kost-umik-susi --to-latest` mengalihkan 100% trafik ke revisi tersebut tanpa deploy ulang atau optimasi tambahan. Cloud Run mengonfirmasi `latestRevision=true` pada 15.18.32 WIB. `GET /health` mengembalikan HTTP 200 dengan `service=kost-web` dan `status=ok` pada 15.18.35 WIB. Bukti ada di `reactivation.log` dan `reactivation-traffic.log` pada direktori log di bawah.

Bukti di `F:\kost-scratch\motion-v2\logs\` mencakup `index.html`, `dots-check.log`, `decode.log`, `full2-summary.log`, `predeploy.log`, `predeploy-active.log`, `release-summary.log`, `prod-live-metrics.log`, `rollback.log` dan `rollback-traffic.json`. Uji chat dan panel bersesi memakai data simulasi di emulator. Panel produksi setelah masuk belum diperiksa di HP.

## Rilis tombol chatbot publik (16 Desember 2026)

Pada 16.34 WIB, Cloud Run mengalihkan 100% trafik `kost-web` ke `kost-web-00045-lmk` dari commit `a70af9d` di `main`. Target pemulihan adalah `kost-web-00044-m4v`. Akun layanan, memori 1 GiB, batas dua instans, 13 variabel lingkungan dan kebijakan IAM tetap sama. Layanan `kost-ml` tidak berubah.

- `GET /health` mengembalikan 200. Tanpa sesi, `GET /pengelola` mengembalikan 307 ke `/pengelola/masuk`.
- Pada lebar 360 dan 1280 px, header di `/`, `/biaya-dan-aturan` dan `/kamar/B-16` sudah bebas tombol chatbot. Tombol mengambang di dua halaman pertama dan tombol khusus kamar di halaman detail membuka panel. Escape menutup panel dan mengembalikan fokus. Halaman detail tidak menampilkan tombol mengambang.
- Di beranda pada lebar 360 px, sebelumnya tombol di posisi teratas berukuran 44 × 44 px dengan jarak kanan 4 px. Setelah rilis, ukurannya 56 × 56 px dengan jarak kanan 16 px dan jarak 12 px dari bilah bawah, baik di atas, setelah digulir, maupun saat kembali ke atas.

[Lihat pengujian lokal dan cakupan layar](public-figma-v4.md#tombol-chatbot-publik-16-desember-2026).

## Rilis perbaikan hover saran chatbot dan kartu spesifikasi kamar (16 Desember 2026)

Atas persetujuan tertulis pemilik repo pada 16 Desember 2026, Cloud Run mengalihkan 100% trafik `kost-web` ke **`kost-web-00046-ddk`** (`latestRevision=true`) dari commit `42eefdc` di `main`. Target pemulihan adalah `kost-web-00045-lmk`. Akun layanan `kost-web`, memori 1 GiB, batas 2 instans, 13 variabel lingkungan (hash identik, 0 variabel emulator), dan kebijakan IAM tidak berubah. Layanan `kost-ml` tetap pada `kost-ml-00020-xmn`.

- Pengujian lokal terarah (aturan 16 Desember 2026): `tsc --noEmit` 0 error, `npm run lint` 0 error, 3 berkas uji unit terkait (49 test) lulus, dan 5 berkas uji Playwright terkait (`chatbot-widget`, `motion-chat`, `room-detail`, `room-size`, `public-figma-v4`; 123 test) lulus. Pradeploy `predeploy-check.ps1 -Service web` lulus (`ALL_PASS=True`, 574 berkas unggahan, 0 berkas terlarang).
- Uji asap produksi baca-saja (hanya GET, `navigator.sendBeacon` dinonaktifkan dan `POST /api/chat/warmup` dipenuhi tiruan lokal): `GET /health` `200` (`status=ok`, `service=kost-web`), `GET /pengelola` tanpa sesi `307` ke `/pengelola/masuk`.
- Halaman `/` pada `1280×800`: saat tombol saran pertama chatbot disorot, tombol terangkat (`translateY(-2px)`) dengan sisa ruang atas `6 px` dan bawah `10 px` di dalam wadah gulir sehingga garis tepi atas tampil utuh (`scrollWidth=1280`).
- Halaman `/kamar/B-16` pada `360×800`: kartu spesifikasi empat kolom (`Rumah depan`, `Tanpa AC`, `Belum dicatat`, `3 x 2 m / 6 m²`) memiliki selisih posisi atas `0 px` untuk keempat ikon, keempat nilai `<dd>`, dan keempat label `<dt>`, tanpa gulir mendatar (`scrollWidth=360`).
- Log Cloud Run revisi `kost-web-00046-ddk`: 33 entri, `0 ERROR`, `0 HTTP 5xx`, `0 ConfigError`. Bukti lokal dan produksi tersimpan di `F:\kost-scratch\ui-fix-release\`.

## Rilis pratinjau peta statis OSM, saran chatbot vertikal, dan saringan HP tertutup (16 Desember 2026)

Atas persetujuan tertulis pemilik repo pada 16 Desember 2026, Cloud Run mengalihkan 100% trafik `kost-web` ke **`kost-web-00047-l6f`** (`latestRevision=true`) dari commit `3a39a4e` di `main`. Target pemulihan adalah `kost-web-00046-ddk`. Akun layanan `kost-web`, memori 1 GiB, batas 2 instans, 13 variabel lingkungan (hash identik, 0 variabel emulator), dan kebijakan IAM tidak berubah (`IAM_IDENTICAL=True`). Layanan `kost-ml` tetap pada `kost-ml-00020-xmn`.

- Pengujian lokal terarah (aturan 16 Desember 2026): `tsc --noEmit` 0 error, `npm run lint` 0 error, 7 berkas uji unit terkait (234 test, termasuk `site-location`, `chat-widget`, `room-filter-view`, `dockerfile`, `design-tokens`, `public-link-style`, `repo-secrets`) lulus, dan 11 berkas uji Playwright terkait (178 test) lulus setelah penyesuaian urutan baris bawah peta dan selektor gambar detail kamar (log kegagalan putaran pertama tersimpan di `F:\kost-scratch\map-chat-filter-release\e2e-fail-1.log`). Pradeploy `predeploy-check.ps1 -Service web` lulus (`ALL_PASS=True`, 575 berkas unggahan, 0 berkas terlarang).
- Uji asap produksi baca-saja (hanya GET; `/api/visits` dan `/api/whatsapp-clicks` dicegah, `POST /api/chat/warmup` dipenuhi tiruan lokal tanpa menyentuh Gemini): `GET /health` `200` (`status=ok`, `service=kost-web`), `GET /pengelola` tanpa sesi `307` ke `/pengelola/masuk`.
- Halaman `/` dan `/kamar/B-16` (`360×800`): gambar pratinjau peta statis OpenStreetMap (`800×450`, 65,5 KiB) termuat lokal (`complete=true`, 0 request keluar sebelum diketuk), atribusi `© kontributor OpenStreetMap` dan tombol `"Buka di Google Maps"` tampil, alamat tanpa `?`, dan `scrollWidth=360`.
- Beranda `/` (`360×800`): `"Pilih saringan"` tertutup bawaan (`room-filter-form` tersembunyi), dan pada `/?ac=ya&kmd=1` tetap tertutup (`Pilih saringan · 2`) dengan chip saringan aktif (`AC`, `Kamar mandi dalam`) langsung terlihat tanpa membukanya. Pada `1280×800` formulir saringan tetap terbuka (`scrollWidth=1280`).
- Widget chatbot (`360×800` dan `1280×800`): 3 pertanyaan saran tersusun vertikal utuh tanpa gulir mendatar (`noHorizontalScroll=true`, `stackedVertically=true`).
- Log Cloud Run revisi `kost-web-00047-l6f`: 50 entri, `0 ERROR`, `0 HTTP 5xx`, `0 ConfigError`. Bukti lokal dan produksi tersimpan di `F:\kost-scratch\map-chat-filter-release\`.

---

## Bagian C — Demo Bersama PIC/Pengelola UMKM

**Status:** belum terlaksana (dijadwalkan setelah Task A9 pada Task A10; dicatat terpisah dari pengujian internal tim sesuai `design.md` `G7`).
