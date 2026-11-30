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

---

## Bagian B — Tahap B (`kost-ml` & Chatbot)

**Status:** belum diuji — **terkunci** sampai spec 10 (`question-classification`) dan spec 11 (`model-service-chatbot`) selesai serta disetujui pemilik repo (`design.md`, Jawaban 9).

---

## Bagian C — Demo Bersama PIC/Pengelola UMKM

**Status:** belum terlaksana (dijadwalkan setelah Task A9 pada Task A10; dicatat terpisah dari pengujian internal tim sesuai `design.md` `G7`).
