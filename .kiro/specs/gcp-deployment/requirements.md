# Requirements — `gcp-deployment` (Spec 12)

> **Status:** Disetujui pemilik repo (25 November 2026) dengan Jawaban 1–10; lanjut ke fase design dan tasks (Tahap A dan Tahap B); eksekusi keduanya menunggu keputusan pemilik repo.
> **Tahap ini tidak menjalankan perintah Google Cloud apa pun.** Tidak ada perintah `gcloud`, `gsutil`, atau `firebase` apa pun ke proyek Google Cloud sungguhan yang dijalankan di sini (`GEMINI.md`, `CLAUDE.md` bagian 12).
>
> **Penanda:**
> - **[asumsi]**: pilihan bawaan yang belum dikonfirmasi pemilik repo, anggota tim terkait, atau UMKM.
> - **[turunan]**: rincian teknis yang diturunkan dari aturan proyek dan butuh konfirmasi pemilik repo.
> - **[belum terverifikasi]**: perilaku layanan/perangkat nyata yang baru dapat dibuktikan pada lingkungan Google Cloud atau HP sungguhan.
> - **[nyata]**: kriteria yang tidak dapat dibuktikan di Firebase Emulator Suite atau di PC lokal, sehingga wajib dibuktikan di proyek Google Cloud sungguhan (`kost-umik-susi`) dan/atau di HP sungguhan.
>
> **Ketergantungan dan Pembagian Tahap (Jawaban 9):**
> - **Tahap A (`kost-web` tanpa chatbot, `migrate-facilities`, uji HP):** bergantung pada spec 1–6 (semuanya selesai) dan `docs/panduan-pengelola.md` (selesai). Nilai UMKM (Jawaban 1–2) masih **[asumsi]** menunggu UMKM.
> - **Tahap B (`kost-ml`, Vertex AI Gemini, TTL `chatVisitorQuotas`, dan chatbot):** **bergantung penuh pada spec 11 (`model-service-chatbot`)** serta artefak model klasifikasi final dari spec 10 (`question-classification`) sesudah task 8 spec 8 (`chatbot-question-dataset`). Tahap B tidak dijalankan sebelum spec 11 disetujui dan selesai.
> - Eksekusi Tahap A maupun Tahap B menunggu keputusan pemilik repo.
>
> **Catatan penyimpangan dari Project Plan (`docs/keputusan.md`):**
> - Project Plan baris 52 dan 89 menyebut layanan AI di URL publik dengan dokumentasi API publik; di repo ini `kost-ml` adalah layanan **privat** di Cloud Run yang hanya boleh dipanggil service account `kost-web` lewat ID token, tanpa token bersama, dan skema OpenAPI-nya diekspor ke `docs/openapi.json`.
> - Project Plan baris 57 menyebut "kamar paling diminati"; repo ini tidak mengklaim indikator tersebut terpenuhi dan melaporkan "Paling banyak ditanyakan" dari jumlah klik tombol WhatsApp 30 hari WIB (`popular-rooms`).
> - Hasil repo pribadi ini tidak dilaporkan sebagai pemenuhan Project Plan versi tim.

---

## Ringkasan Keadaan Proyek Google Cloud Saat Ini (`docs/testing/deploy-pratinjau.md`, 23 November 2026)

Deploy pratinjau `kost-web` di luar spec 12 telah dijalankan pada 23 November 2026 dan dihentikan pemilik repo sesudah langkah 6 dan 8a.1:

- **Sudah ada dan berjalan:** proyek `kost-umik-susi` (`asia-southeast2`), billing & budget alert (`kost-umik-susi`), Firestore `(default)` Native dengan `firestore.rules` tolak-semua, bucket Cloud Storage privat (`uniform-bucket-level-access`, `public-access-prevention: enforced`), service account `kost-web` (`roles/datastore.user`, `roles/firebaseauth.admin`, `roles/storage.objectUser` pada bucket, 0 kunci buatan pengguna), Firebase Auth (Email/Password aktif, "Enable create (sign-up)" mati, template reset password bahasa Indonesia, authorized domains tanpa `run.app`), satu akun pengelola pemilik (`create-admin`, masuk HP berhasil → `project-foundation` 10.9 lulus), dan layanan Cloud Run `kost-web` revisi `kost-web-00002-wql` (dari commit `7299397`, sebelum `public-catalog`, `room-dashboard`, dan `popular-rooms`; revisi lama `kost-web-00001-kl2` tetap ada tanpa trafik).
- **Variabel `kost-web` yang terpasang saat ini:** hanya 6 variabel (`PUBLIC_BASE_URL`, `GOOGLE_CLOUD_PROJECT`, `FIREBASE_WEB_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `STORAGE_BUCKET`, `KOST_ADDRESS` = `"Surabaya (alamat contoh)"`). Belum ada `WHATSAPP_NUMBER`, `KOST_MAP_LAT`, `KOST_MAP_LNG`, `ML_BASE_URL`, atau `ML_TIMEOUT_SECONDS`.
- **Belum dijalankan (dibawa ke spec ini):** `migrate-facilities` untuk `rooms/CONTOH-01` (langkah 7), keluar & lupa kata sandi di proyek sungguhan (8a.2–8a.3), uji `UJI-01` & unggah foto kamera HP tanpa GPS (8b–8e), uji `curl` 8.14 & 5.8 (8f), build `kost-web` terbaru dengan `next/font/google` (`public-catalog`), seluruh setup & deploy `kost-ml` + Vertex AI Gemini (menunggu spec 11), serta uji HP & demo UMKM.

---

## Requirement 1 — Pemeriksaan Awal Wajib dan Aturan Keselamatan Perintah Google Cloud

**User story:** Sebagai pemilik repo, saya ingin setiap pekerjaan yang menyentuh proyek Google Cloud sungguhan (`kost-umik-susi`) diawali pemeriksaan kredensial dan konfigurasi lokal, serta setiap perintah dijalankan satu per satu dengan izin eksplisit, agar tidak pernah terjadi kesalahan proyek, pemakaian berkas kunci, atau perubahan tanpa persetujuan.

**Sumber:** `GEMINI.md`; `CLAUDE.md` bagian 11–12; `docs/setup-gcp.md` ("Pemeriksaan awal"); `docs/keputusan.md` ("Akun dan proyek gcloud sebelum perintah ke proyek sungguhan", "Perintah gcloud dan firebase di proyek sungguhan", T66, T67); `docs/testing/deploy-pratinjau.md` (Langkah 1a–1i); `docs/testing/project-foundation-bukti.md` (baris 438–440); `docs/STATUS.md` ("Keputusan terbuka").

Acceptance criteria:

- **1.1** BEFORE perintah apa pun ke proyek Google Cloud sungguhan dijalankan pada setiap jendela terminal, THE prosedur pemeriksaan awal SHALL memastikan tiga syarat lokal terpenuhi dan langsung berhenti bila salah satu gagal:
  1. `GOOGLE_APPLICATION_CREDENTIALS` kosong (tanpa mencetak nilainya bila terisi; `docs/setup-gcp.md` "Pemeriksaan awal");
  2. `gcloud config list` menunjuk `project = kost-umik-susi` dan `account` milik pemilik proyek (tanpa menulis email akun ke repo; `docs/setup-gcp.md`, `docs/keputusan.md`);
  3. berkas Application Default Credentials memiliki field `type` bernilai `authorized_user` (hanya mencetak field `type`, tidak pernah mencetak isi berkas; `docs/deploy-pratinjau.md` 1c, `docs/STATUS.md`).
- **1.2** BEFORE deploy atau skrip admin dijalankan ke proyek sungguhan, THE prosedur persiapan SHALL memastikan:
  1. working tree Git bersih dan `HEAD` sama dengan `origin/main` pada commit yang lulus gerbang lokal (`npx tsc --noEmit`, `npm run lint`, `npm run test:all`, `npm run test:e2e` untuk `web`, dan `pytest` untuk `ml` bila `kost-ml` ikut di-deploy, seluruh log tersimpan di `F:\kost-scratch\`);
  2. berkas `web/.env.local` tidak aktif / dipindahkan pemilik repo sebelum skrip admin (`create-admin`, `migrate-facilities`, `seed-sample-room`) dijalankan ke proyek sungguhan agar nilai emulator tidak terbaca (`docs/deploy-pratinjau.md` 1g, T67);
  3. `gcloud meta list-files-for-upload .` pada folder layanan yang akan di-deploy (`web` atau `ml`) tidak memuat `.env*` selain `.env.example`, `node_modules`, `.next`, `.venv`, `*.pem`, atau `*key.json` (`docs/deploy-pratinjau.md` 1h, `project-foundation` 2.9).
- **1.3** BECAUSE asisten Antigravity tidak dilindungi aturan deny `.claude/settings.json` (`GEMINI.md`), WHEN spec ini memasuki fase eksekusi terhadap proyek sungguhan `kost-umik-susi`, THE setiap perintah `gcloud`, `gsutil`, `firebase` (selain `firebase emulators:...`), dan skrip admin ke proyek sungguhan SHALL ditampilkan lengkap terlebih dahulu dan hanya dijalankan satu per satu sesudah persetujuan tertulis pemilik repo untuk perintah spesifik tersebut, ATAU dijalankan langsung oleh pemilik repo sendiri.
- **1.4** THE seluruh langkah binding IAM tingkat proyek (`gcloud projects add-iam-policy-binding`), binding IAM layanan Cloud Run (`gcloud run services add-iam-policy-binding`), perubahan pengaturan di Firebase Console / Google Cloud Console (termasuk pembatasan API key dan aktivasi TTL Firestore), pembuatan akun pengelola, dan penghapusan sumber daya apa pun SHALL dijalankan langsung oleh pemilik repo sendiri (bukan asisten).
- **1.5** THE perintah yang menghapus sumber daya/data, mengubah billing, membuat berkas kunci service account (`iam service-accounts keys create`), memberi izin IAM di luar service account `kost-web` dan `kost-ml`, atau memakai service account compute bawaan (`PROJECT_NUMBER-compute@developer.gserviceaccount.com`) SHALL tetap dilarang mutlak (`CLAUDE.md` bagian 11–12).
- **1.6** IF sebuah perintah ke proyek sungguhan gagal, mengembalikan kode keluar bukan 0, atau hasil pemeriksaannya tidak sesuai harapan (termasuk bila muncul error izin yang belum diketahui seperti `serviceusage`), THEN THE eksekusi SHALL segera berhenti dan melaporkan keluaran aktual tanpa menebak peran tambahan atau mengulang otomatis (`docs/deploy-pratinjau.md` "Aturan tahap 2" dan "Risiko").
- **1.7** THE berkas sementara yang memuat nilai lingkungan (`deploy-env.yaml`, salinan objek foto uji, log keluaran penuh) SHALL disimpan hanya di `F:\kost-scratch\` dan tidak pernah ditulis ke repo; email akun, kata sandi, nomor proyek, nama bucket, string API key, dan isi percakapan pribadi SHALL disamarkan atau tidak ditulis di catatan uji repo (`docs/testing/deploy-pratinjau.md`, `CLAUDE.md` bagian 12).

---

## Requirement 2 — Verifikasi Prasyarat Proyek, Keamanan IAM, Rules, dan Pembatasan Kunci

**User story:** Sebagai pemilik repo, saya ingin seluruh prasyarat keamanan di proyek `kost-umik-susi` (Firestore rules, bucket privat, service account tanpa kunci, Firebase Auth tanpa sign-up, pembatasan API key web, budget alert, dan kebijakan data kuota chat) diverifikasi nyata sebelum aplikasi dipakai untuk demo UMKM.

**Sumber:** `docs/setup-gcp.md` (langkah 6–11); `docs/testing/project-foundation-bukti.md` (5.8, 8.15, 20.8, 22.11, baris 425, 436–442, 452); `project-foundation/design.md` ("Risks and Open Verification": Keamanan, Chat dan klik, Biaya dan kuota); `admin-auth/requirements.md` (R3.8, R5.4); `docs/testing/admin-auth.md` (R3.8, R5.4); `docs/testing/deploy-pratinjau.md` (Langkah 2a–2h, 3, 4); `docs/deploy-pratinjau.md` ("Risiko").

Acceptance criteria:

- **2.1** **[nyata]** THE pemeriksaan baca-saja proyek `kost-umik-susi` SHALL memverifikasi:
  1. Firestore `(default)` berada di `asia-southeast2` bertipe Native dan `firestore.rules` tolak-semua masih berlaku (`project-foundation` 22.11, `docs/setup-gcp.md` langkah 8);
  2. bucket Cloud Storage foto berada di `asia-southeast2` dengan `uniform-bucket-level-access` aktif dan `public-access-prevention: enforced`, serta tidak ada anggota `allUsers` (`docs/setup-gcp.md` langkah 9, `docs/testing/deploy-pratinjau.md` 2c);
  3. budget alert `kost-umik-susi` (ambang 50%, 90%, 100%) tetap aktif pada akun billing (`docs/setup-gcp.md` langkah 7, `project-foundation/design.md` Risks "Biaya dan kuota").
- **2.2** **[nyata]** (`project-foundation` 5.8; `docs/deploy-pratinjau.md` 8f) WHEN URL langsung objek Cloud Storage (`https://storage.googleapis.com/<bucket>/rooms/<kode>/<photoId>/og.jpg`) diminta tanpa kredensial, THEN THE Cloud Storage SHALL menolak permintaan dengan status HTTP 401 atau 403.
- **2.3** **[nyata]** (`project-foundation` 20.8 bagian `kost-web`; `docs/setup-gcp.md` langkah 10; `docs/deploy-pratinjau.md` "Risiko"; Jawaban 6) THE service account `kost-web` SHALL memiliki 0 kunci buatan pengguna (`keys list --managed-by=user` kosong) dan hanya memiliki peran yang disetujui: `roles/datastore.user` (proyek), `roles/storage.objectUser` (hanya pada bucket foto), serta `roles/firebaseauth.admin` yang ditetapkan tetap dipakai untuk MVP dengan risiko cakupan 16 izin tercatat (`web/tests/cross-service.test.ts` dan `web/tests/no-sign-up.test.ts` sebagai penangkal di kode).
- **2.4** **[nyata]** (`project-foundation` 8.15; `admin-auth` R5.4, R3.8; `docs/testing/deploy-pratinjau.md` Langkah 4; Jawaban 3) THE pengaturan Firebase Authentication di proyek sungguhan SHALL dipastikan oleh pemilik repo:
  1. penyedia Email/Password aktif dan "Enable create (sign-up)" tetap mati;
  2. template email atur ulang kata sandi berbahasa Indonesia;
  3. pengelola Kost Umik Susi dibuatkan akun sendiri memakai email pengelola lewat `npm run create-admin` tanpa berkas kunci (email tidak ditulis di repo); akun pemilik repo yang sudah dibuat pada 23 November 2026 (`project-foundation` 10.9 lulus) tetap dipakai untuk pengujian dan nasibnya diputuskan saat serah terima.
- **2.5** **[nyata]** (`project-foundation/design.md` Risks "Keamanan"; `docs/setup-gcp.md` langkah 11; `docs/testing/deploy-pratinjau.md` 2h; Jawaban 7) THE pembatasan API key web (`FIREBASE_WEB_API_KEY`, yang pada 23 November 2026 memiliki `browserKeyRestrictions` kosong dan 27 API diizinkan) SHALL diperbarui oleh pemilik repo dengan aturan:
  1. mempersempit daftar API ke layanan yang benar-benar dipakai untuk masuk dan lupa kata sandi saja (`identitytoolkit.googleapis.com` dan `securetoken.googleapis.com` **[belum terverifikasi]** apakah SDK klien memerlukan API lain, dibuktikan lewat uji nyata);
  2. membiarkan pembatasan HTTP referrer tetap kosong (tanpa pembatasan referrer), agar `npm run create-admin` dan halaman masuk tidak terblokir referrer;
  3. sesudah perubahan, wajib menguji masuk (`/pengelola/masuk`) dan lupa kata sandi (`Lupa kata sandi?`) dari HP sungguhan sebelum langkah ini dianggap selesai; bila gagal, daftar API dikembalikan dari cadangan tanpa menghapus kunci.
- **2.6** **[nyata]** (`project-foundation/requirements.md` "Belum bisa diuji di emulator"; `project-foundation/design.md` Risks "Dokumen penghitung terus bertambah"; `docs/testing/project-foundation-bukti.md` baris 436; Jawaban 5) WHEN chatbot di-deploy pada **Tahap B**, THE kebijakan TTL otomatis Firestore pada field `chatVisitorQuotas.expiresAt` SHALL diaktifkan oleh pemilik repo sendiri bersamaan dengan deploy chatbot (tidak diaktifkan di Tahap A).

---

## Requirement 3 — Build Cloud Build dan Deploy Layanan Publik `kost-web`

**User story:** Sebagai pemilik repo, saya ingin `kost-web` terbaru (mencakup katalog publik, halaman detail, dashboard ringkasan, "Paling banyak ditanyakan", dan panel pengelola) dibangun di Cloud Build dan di-deploy ke Cloud Run dengan konfigurasi yang benar, tanpa berkas kunci dan tanpa variabel emulator, serta memiliki langkah rollback aman.

**Sumber:** `docs/project-plan.md` baris 53, 112, 132; `CLAUDE.md` bagian 11; `docs/STATUS.md` ("Stack", "Langkah berikutnya", "Belum siap"); `docs/testing/project-foundation-bukti.md` (2.8, 2.9, 3.7, 20.1, 20.3, 20.6, 20.7, 22.6, baris 427–428, 441, 443); `public-catalog/design.md` (C6, Risks `next/font/google`); `room-management/requirements.md` (R11.7); `docs/deploy-pratinjau.md` (Langkah 5, 7, 9); `docs/testing/deploy-pratinjau.md` (5d, 6, Status akhir).

Acceptance criteria:

- **3.1** **[nyata]** (`docs/STATUS.md` baris 50–51; `public-catalog/design.md` Risks; `project-foundation` 20.1, 20.3, 20.7) WHEN `kost-web` dibangun lewat Cloud Build dari `web/Dockerfile` (karena Docker lokal tidak dipasang), THE build SHALL berhasil dengan bukti pada log Cloud Build:
  1. `next/font/google` mengunduh huruf Plus Jakarta Sans saat `npm run build` di Cloud Build tanpa error dan tanpa jatuh diam-diam ke huruf sistem (`public-catalog` R7.10, Risks **[belum terverifikasi]** di Cloud Build);
  2. `sharp` dan pustaka `libvips` terpasang di dalam build container dan lolos pemeriksaan `sharp ok` di tahap akhir image (`CLAUDE.md` bagian 4, `docs/testing/deploy-pratinjau.md` 5d-2);
  3. berkas statis (termasuk folder `public/` bila ada, `project-foundation` 20.3) ikut tersalin ke output standalone;
  4. daftar unggahan sumber dan image hasil build tidak mengandung berkas `.env*` selain `.env.example`, kunci, token, kredensial, atau rujukan Secret Manager (`project-foundation` 2.8, 2.9).
- **3.2** **[nyata]** (`CLAUDE.md` bagian 11; `project-foundation` 3.7, 22.6; `docs/deploy-pratinjau.md` 5c–5d; Jawaban 8) WHEN `kost-web` di-deploy ke Cloud Run (`asia-southeast2`), THE konfigurasi layanan SHALL memenuhi:
  1. memakai `--service-account kost-web@kost-umik-susi.iam.gserviceaccount.com` (tidak pernah service account compute bawaan);
  2. memori `1Gi` dan batas `--max-instances 2` (ditetapkan pemilik repo, Jawaban 8);
  3. kebijakan IAM layanan tetap publik (`roles/run.invoker: allUsers`, diverifikasi ulang lewat `get-iam-policy`);
  4. tidak ada satu pun variabel emulator (`FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`, `FIREBASE_STORAGE_EMULATOR_HOST`) dan tidak ada `PORT` yang ditulis manual;
  5. `K_SERVICE` dipastikan terisi pada revisi Cloud Run berjalan (`project-foundation` 3.7, 22.6) dan log startup bebas `ConfigError` maupun error tingkat `WARNING` ke atas.
- **3.3** **[nyata]** (`public-catalog` R3.6, R3.9, R5.7, C6; `docs/testing/project-foundation-bukti.md` baris 441; Jawaban 1–2) THE variabel lingkungan `kost-web` untuk lingkungan demo/UMKM SHALL dipasang lewat berkas variabel di `F:\kost-scratch\` (`--env-vars-file`), dengan aturan:
  1. `PUBLIC_BASE_URL` sama persis dengan URL Cloud Run `https://kost-web-<nomor proyek>.asia-southeast2.run.app`;
  2. `WHATSAPP_NUMBER` diisi nomor WhatsApp usaha terverifikasi pengelola dalam format angka saja berawalan `62` (tanpa `+`, spasi, atau `0` di depan; `public-catalog` C6) **[asumsi — menunggu UMKM]** — bila nomor resmi belum tersedia, variabel dikosongkan dan tombol WhatsApp tetap tersembunyi sesuai `public-catalog` R3.6/R3.9 (tidak boleh memakai nomor fiktif untuk demo UMKM);
  3. `KOST_ADDRESS`, `KOST_MAP_LAT`, dan `KOST_MAP_LNG` diisi nilai yang telah diverifikasi pengelola (`public-catalog` R5.7) **[asumsi — menunggu UMKM]**; bila belum dikonfirmasi, label contoh dicatat jujur dan R5.7 tidak diklaim lulus;
  4. `ML_BASE_URL` dan `ML_TIMEOUT_SECONDS` dikosongkan pada Tahap A dan hanya dipasang sesudah layanan `kost-ml` di-deploy pada Requirement 4 (Tahap B); selama kosong, katalog, panel, dashboard, dan tombol WhatsApp tetap berjalan normal (`project-foundation` 14.5, 14.10).
- **3.4** **[nyata]** (`room-management` R11.7; `docs/deploy-pratinjau.md` langkah 7; `docs/testing/project-foundation-bukti.md` baris 443, 446) AFTER image `kost-web` terbaru dengan fasilitas baku aktif melayani trafik dan BEFORE panel ubah dipakai pada kamar lama (`rooms/CONTOH-01`), THE `npm run migrate-facilities` SHALL dijalankan ke proyek sungguhan dengan dua titik persetujuan pemilik repo (dry-run `"tidak"` → tampilkan rencana → run `"ya"` → verifikasi dry-run ketiga melewati semua dokumen → verifikasi `/kamar/CONTOH-01` menampilkan label fasilitas). Kemunculan crash libuv `0xC0000409` saat proses Node 24.16.0 keluar SHALL dicatat apa adanya (`docs/STATUS.md`, `docs/testing/deploy-pratinjau.md` langkah 6).
- **3.5** (`docs/deploy-pratinjau.md` langkah 9; `docs/project-plan.md` baris 112) IF revisi baru `kost-web` gagal pada pemeriksaan pasca-deploy (`/health`, `/kamar/...`, `/pengelola` → 307 `/pengelola/masuk`, atau log error), THEN THE prosedur rollback SHALL mampu memindahkan 100% trafik kembali ke revisi sebelumnya lewat `gcloud run services update-traffic` (setelah persetujuan pemilik repo) tanpa menghapus revisi mana pun, dengan mencatat catatan kompatibilitas bentuk fasilitas bila rollback dilakukan sesudah Requirement 3.4.

---

## Requirement 4 — Deploy Layanan Privat `kost-ml` dan Integrasi Vertex AI Gemini *(Tahap B — Bergantung pada Spec 11)*

> **Catatan ketergantungan (Jawaban 9):** Seluruh Requirement 4 masuk ke **Tahap B**, **ditahan dan bergantung penuh pada penyelesaian dan persetujuan spec 11 (`model-service-chatbot`)** serta artefak model klasifikasi final dari spec 10 (`question-classification`) sesudah task 8 spec 8 (`chatbot-question-dataset`). `design.md` dan `tasks.md` untuk Tahap A dan Tahap B ditulis lengkap sekarang; eksekusi keduanya menunggu keputusan pemilik repo.

**User story:** Sebagai pemilik repo dan tim AI, saya ingin `kost-ml` di-deploy sebagai layanan privat di Cloud Run yang hanya menerima panggilan ber-ID token dari `kost-web` dan memanggil Gemini di Vertex AI lewat service account sendiri tanpa berkas kunci, serta diukur performa cold start dan batas waktunya secara nyata.

**Sumber:** `docs/project-plan.md` baris 51, 52, 64, 88–89, 111–112, 131–132; `CLAUDE.md` bagian 4, 11; `docs/keputusan.md` (T7, T14, T52, T58–T59, T63); `docs/setup-gcp.md` (langkah 10 baris 303); `docs/testing/project-foundation-bukti.md` (2.9, 4.7, 14.13, 14.14, 14.15, 14.17, 19.8, 20.1–20.2, 20.4–20.5, 20.8, baris 425–431, 456–459); `project-foundation/design.md` Risks (`uvicorn` PID 1, IAM `kost-ml`, `max-instances`, `cold start`, Vertex AI berbayar); `model-service-chatbot/requirements.md` (R3.7).

Acceptance criteria:

- **4.1** **[nyata]** (`docs/setup-gcp.md` langkah 10; `CLAUDE.md` bagian 11; `project-foundation` 20.8) BEFORE `kost-ml` di-deploy, THE prasyarat GCP berikut SHALL disiapkan (binding IAM oleh pemilik repo sendiri):
  1. Vertex AI API (`aiplatform.googleapis.com`) aktif pada proyek `kost-umik-susi`;
  2. service account `kost-ml@kost-umik-susi.iam.gserviceaccount.com` dibuat dengan 0 kunci buatan pengguna dan diberi peran minimum pemanggilan model Vertex AI (`roles/aiplatform.user` **[belum terverifikasi]** — izin persis diperiksa dengan `gcloud iam roles describe` sebelum binding);
  3. tidak ada akses Firestore atau Cloud Storage yang diberikan kepada service account `kost-ml` (`CLAUDE.md` bagian 5, `project-foundation` 1.11).
- **4.2** **[nyata]** (`project-foundation` 2.9, 20.1, 20.2, 20.4, 20.5) WHEN `kost-ml` dibangun lewat Cloud Build dari `ml/Dockerfile`, THE image SHALL memenuhi:
  1. berbasis `python:3.12.16-slim-trixie`, memasang hanya `ml/requirements.txt` (dipin `==`), berjalan sebagai pengguna non-root (`10001`), mendengarkan `0.0.0.0:$PORT` tanpa `--reload`;
  2. artefak model klasifikasi final (`ml/artifacts/`) ikut di dalam image dan layanan tidak mengunduh model atau data dari internet saat mulai (`project-foundation` 20.5);
  3. image dan daftar unggahan `ml/` (dibatasi `ml/.gcloudignore`) bebas `.env`, `.venv`, kunci, token, atau rujukan Secret Manager (`2.9`).
- **4.3** **[nyata]** (`CLAUDE.md` bagian 11; `docs/keputusan.md` T7; `project-foundation` 4.7, 14.13, 19.8; Jawaban 8) WHEN `kost-ml` di-deploy ke Cloud Run (`asia-southeast2`), THE layanan SHALL:
  1. memakai `--service-account kost-ml@kost-umik-susi.iam.gserviceaccount.com` dan `--no-allow-unauthenticated` (tidak pernah `allUsers` — karena IAM adalah satu-satunya pengaman tanpa token bersama; `project-foundation/design.md` Risks);
  2. membatasi `--max-instances 2` (T7, ditetapkan pemilik repo pada Jawaban 8) untuk menahan lonjakan biaya dari `POST /api/chat/warmup` publik;
  3. hanya memberi `roles/run.invoker` pada layanan `kost-ml` kepada `serviceAccount:kost-web@kost-umik-susi.iam.gserviceaccount.com`;
  4. memasang konfigurasi `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION`, `GEMINI_MODEL`, dan `GEMINI_TIMEOUT_SECONDS` (nilai `GEMINI_MODEL` dan region mengikuti keputusan Andi di spec 11);
  5. menolak permintaan langsung tanpa ID token ke `GET /health`, `/docs`, `POST /classify`, dan `POST /chat` dengan kode penolakan IAM Cloud Run (401/403, `project-foundation` 4.7, 19.8, dan perilaku kode status dicatat **[belum terverifikasi]**).
- **4.4** **[nyata]** (`project-foundation/design.md` Risks "uvicorn sebagai PID 1"; `docs/testing/project-foundation-bukti.md` baris 431) WHEN instans `kost-ml` berjalan dan menerima penghentian revisi/skala turun di Cloud Run, THE bukti log Cloud Run SHALL menunjukkan proses `uvicorn` berjalan sebagai PID 1 dan berhenti rapi saat menerima `SIGTERM`.
- **4.5** **[nyata]** (`project-foundation` 14.13, 14.14; `docs/keputusan.md` T52) WHEN `ML_BASE_URL` (URL `run.app` `kost-ml`) dan `ML_TIMEOUT_SECONDS` dipasang pada `kost-web`:
  1. `kost-web` berhasil memanggil `kost-ml` memakai ID token dari metadata server dengan `audience` URL `run.app` (`14.13`), tanpa token bersama;
  2. `POST /api/chat/warmup` diuji saat `kost-ml` dalam keadaan dingin (0 instans) dan diukur apakah Cloud Run tetap menyelesaikan pemanasan `kost-ml` setelah request pemanasan 3 detik selesai (`14.14`, T52).
- **4.6** **[nyata]** (`project-foundation` 14.15, 14.17, T14, T63; `model-service-chatbot` R3.7; `docs/project-plan.md` baris 64, 131, 138) WHEN panggilan Gemini sungguhan di Vertex AI diuji dari `kost-ml` (hanya setelah persetujuan tertulis pemilik repo):
  1. ketersediaan `GEMINI_MODEL` pada `GOOGLE_CLOUD_LOCATION` yang dipilih terverifikasi (T63);
  2. panggilan pertanyaan berbasis fakta menghasilkan jawaban dari Gemini berdasarkan fakta kamar terverifikasi, tanpa menampilkan kredensial atau teks pesan pengguna di log maupun bukti (`docs/project-plan.md` baris 131, 138);
  3. batas waktu berjenjang (`ML_TIMEOUT_SECONDS` > `GEMINI_TIMEOUT_SECONDS`) menghasilkan respons fallback yang sesuai saat timeout terjadi (`14.15`);
  4. durasi cold start `kost-ml` dan waktu jawab Gemini sungguhan diukur dan dicatat sebelum nilai bawaan 15 detik (`ML_TIMEOUT_SECONDS`) dan 10 detik (`GEMINI_TIMEOUT_SECONDS`) dianggap final (`14.17`, T14).

---

## Requirement 5 — Pengujian Nyata Menyeluruh di Cloud Run dan di HP

**User story:** Sebagai pemilik repo, saya ingin seluruh kriteria `[nyata]` dan sisa rencana uji pratinjau diuji sungguhan pada Cloud Run dan browser HP (termasuk foto asli dari kamera HP, penguraian multipart, memori 1 GiB, lintas instans, WhatsApp, QR Code, dan peta), agar tidak ada perilaku produksi yang hanya diasumsikan dari emulator.

**Sumber:** `docs/project-plan.md` baris 53, 122–127, 132; `docs/testing/project-foundation-bukti.md` (8.14, 11.21, 17.6, 20.6, 20.7, baris 432–435, 444–452); `project-foundation/design.md` Risks (`route-cache`, memori 1 GiB, `MaxListenersExceededWarning`, multipart Node 24.16.0, lapisan depan Cloud Run & `413 Connection: close`, `ABORTED` Firestore sungguhan); `admin-auth` R3.8 & `docs/testing/admin-auth.md`; `room-management` Risks (HEIC iPhone, `imageOrientation` HP lama) & `docs/testing/room-management.md`; `public-catalog` R3.8, R4.8, R5.7 & Risks (QR 192 px, `sendBeacon` di HP, OSM, pratinjau WhatsApp); `docs/deploy-pratinjau.md` (Langkah 8a–8f); `room-dashboard` & `popular-rooms` (rekonsiliasi di proyek sungguhan).

Acceptance criteria:

- **5.1** **[nyata]** (`project-foundation` 8.14; `admin-auth` R3.8; `docs/deploy-pratinjau.md` 8a.2, 8a.3, 8f) THE autentikasi pengelola di `kost-web` Cloud Run SHALL lulus uji nyata:
  1. permintaan ke `/pengelola` dengan cookie `__session` bertanda tangan palsu ditolak dan dialihkan ke `/pengelola/masuk` (`8.14`);
  2. tombol `Keluar` di HP mengakhiri sesi sehingga membuka `/pengelola` lagi dialihkan ke `/pengelola/masuk` (`8a.2`);
  3. alur `Lupa kata sandi?` mengirim email berbahasa Indonesia, tautan atur ulang kata sandi berfungsi, dan masuk dengan kata sandi baru berhasil (`admin-auth` R3.8, `8a.3`).
- **5.2** **[nyata]** (`project-foundation` 11.21, 20.6, 20.7; `project-foundation/design.md` Risks; `room-management` task 13 & Risks; `docs/deploy-pratinjau.md` 8b, 8c, 8e) THE pengelolaan kamar dan unggah foto di Cloud Run SHALL lulus uji nyata:
  1. pembuatan kamar draf (`UJI-01`, harga bukan Rp600 ribu, tidak diverifikasi) dan pemeriksaan `curl /kamar/UJI-01` → 404 (`8b`), lalu penonaktifan di akhir uji (`8e`);
  2. unggah 1 foto asli dari kamera HP (lokasi GPS menyala pada berkas asli yang diverifikasi `hasGps: true` di luar repo lewat `rawExif`, tanpa wajah/orang/dokumen) lewat panel di HP → pesan `"Foto tersimpan."`, lalu ketiga objek di bucket (`thumb.webp`, `large.webp`, `og.jpg`) diperiksa: diperkecil sesuai batas ukuran, tampil tegak, dan **tanpa EXIF maupun GPS**, serta `/foto/UJI-01/<photoId>/large.webp` tanpa cookie menjawab 404 (`8c`, `docs/testing/project-foundation-bukti.md` baris 444);
  3. penguraian multipart di Node.js 24.16.0 dalam container Cloud Run bekerja untuk unggahan nyata (`docs/keputusan.md` "Versi Node.js penguraian multipart");
  4. olah foto mendekati 5 MB di memori 1 GiB Cloud Run berhasil tanpa OOM (`11.21`), serta perilaku lapisan depan Cloud Run untuk body di atas batas dan respons `413` dengan `Connection: close` di browser HP dicatat aktual (`docs/testing/project-foundation-bukti.md` baris 435);
  5. bila perangkat iPhone (HEIC) atau HP lama tersedia saat uji/demo, perilaku `accept` HEIC dan `imageOrientation` dicatat hasilnya; bila tidak tersedia, keduanya tetap dicatat **[belum terverifikasi]** (`room-management/design.md` Risks).
- **5.3** **[nyata]** (`project-foundation` 17.6; `docs/deploy-pratinjau.md` 8d; `room-dashboard`) WHEN pengelola mengubah harga atau status kamar di panel Cloud Run, THEN perubahan SHALL langsung tampil pada halaman publik `/`, `/kamar/{code}`, metadata `og:description`, dan `/pengelola` (dashboard ringkasan) tanpa build atau deploy ulang, termasuk saat lebih dari satu instans Cloud Run melayani trafik (`17.6`).
- **5.4** **[nyata]** (`public-catalog` R3.8, R4.8, R5.7, Risks; `popular-rooms`; `docs/project-plan.md` baris 53, 126–127, 132) THE katalog publik di HP sungguhan lewat `PUBLIC_BASE_URL` SHALL lulus uji nyata:
  1. tombol WhatsApp pada halaman kamar dan tautan `Tanya pengelola` di katalog membuka aplikasi WhatsApp dengan nomor `WHATSAPP_NUMBER` (`62...`) dan pesan template yang masih bisa diedit (`public-catalog` R3.8);
  2. perilaku `sendBeacon` saat berpindah ke aplikasi WhatsApp di HP diamati: klik dari pengunjung tanpa sesi menambah hitungan di `Paling banyak ditanyakan`, sedangkan klik saat sesi pengelola aktif tidak dihitung (`public-catalog` Risks, `popular-rooms`);
  3. QR Code 192 px (di katalog dan halaman kamar, berisi URL Cloud Run penuh) dipindai dengan kamera HP dari layar dan/atau cetakan dan membuka URL publik yang benar tanpa login (`public-catalog` R4.8, Risks);
  4. alamat teks, tombol `Tampilkan peta` (embed OpenStreetMap dengan atribusi terlihat, tanpa request sebelum diketuk), dan tautan Google Maps sesuai lokasi kost yang diverifikasi pengelola (`public-catalog` R5.7);
  5. pratinjau tautan WhatsApp untuk halaman katalog dan kamar sungguhan menampilkan judul, harga, dan foto sampul (dengan catatan menunggu kotak pratinjau selesai dimuat sebelum mengirim; `project-foundation/design.md` Risks).
- **5.5** **[nyata]** (`project-foundation/design.md` Risks: `route-cache`, `MaxListenersExceededWarning`, memori 1 GiB; `docs/testing/project-foundation-bukti.md` baris 432–433) AFTER pengujian HP dan demo, THE pemantauan operasi `kost-web` di Cloud Run SHALL memeriksa dan mencatat:
  1. pemakaian memori instans 1 GiB pada grafik Cloud Run (memantau apakah `MaxListenersExceededWarning` di route foto menimbulkan tren kenaikan memori; `docs/testing/project-foundation-bukti.md` baris 433);
  2. perkiraan/observasi dampak `.next/server/route-cache/` pada memori container (`docs/testing/project-foundation-bukti.md` baris 432);
  3. log Cloud Run `kost-web` (dan `kost-ml` bila sudah di-deploy) bebas cookie, token, email, isi pesan chat, nomor HP pribadi, atau secret (`project-foundation` 2.11).

---

## Requirement 6 — Laporan Pengujian Nyata, Demo UMKM, dan Pembaruan Bukti

**User story:** Sebagai pemilik repo, saya ingin seluruh hasil uji nyata, catatan demo bersama pengelola/PIC UMKM, pembaruan berkas bukti spec, dan status akhir sumber daya tercatat jujur tanpa data pribadi atau kredensial, sehingga paket hasil kerja siap diserahkan.

**Sumber:** `docs/project-plan.md` baris 55, 64, 136, 138, 140; `CLAUDE.md` bagian 2, 12; `docs/testing/project-foundation-bukti.md`; `docs/testing/admin-auth.md`; `docs/testing/room-management.md`; `docs/testing/public-catalog.md`.

Acceptance criteria:

- **6.1** THE hasil setiap perintah dan uji nyata pada spec ini SHALL dicatat di `docs/testing/gcp-deployment.md` meliputi: tanggal, commit, perangkat HP/browser yang dipakai, langkah & perintah (dengan nilai sensitif disamarkan), hasil yang diharapkan, hasil aktual, status (`lulus`, `lulus sebagian`, `gagal`, atau `belum diuji`), bukti tangkapan layar yang bersih dari data pribadi, kendala, perbaikan, dan pekerjaan tersisa (`docs/project-plan.md` baris 138).
- **6.2** WHEN demo bersama PIC/pengelola UMKM dilaksanakan (termasuk mencoba `docs/panduan-pengelola.md` untuk memperbarui data/status kamar dari HP), THE catatan waktu, bantuan yang dibutuhkan, dan masukan PIC SHALL dicatat **terpisah** dari hasil pengujian internal tim (`docs/project-plan.md` baris 55, 136).
- **6.3** THE status kriteria di `docs/testing/project-foundation-bukti.md`, `docs/testing/admin-auth.md`, `docs/testing/room-management.md`, dan `docs/testing/public-catalog.md` SHALL diperbarui hanya untuk kriteria yang benar-benar terbukti dari eksekusi nyata; kriteria yang belum diuji (misalnya karena spec 11 masih ditahan atau perangkat iPhone tidak tersedia) SHALL tetap ditulis jujur sebagai `belum diuji` atau `lulus sebagian` (`CLAUDE.md` bagian 12).
- **6.4** AFTER pembaruan berkas bukti, THE seluruh pemeriksaan penjaga repo (`web/tests/evidence-map.test.ts`, `web/tests/repo-secrets.test.ts`, `web/tests/manager-guide.test.ts`, dan `pytest` di `ml/.venv`) SHALL tetap lulus tanpa temuan kredensial, berkas kunci, atau data pribadi penghuni (`docs/project-plan.md` baris 64).
- **6.5** BEFORE demo UMKM selesai dan serah terima dilakukan (Jawaban 4 & Jawaban 10):
  1. kamar contoh `rooms/CONTOH-01` dinonaktifkan sesudah data kamar asli Kost Umik Susi dimasukkan (sementara `rooms/UJI-01` dinonaktifkan segera di akhir uji foto tanpa menghapus foto);
  2. `[alamat situs]` di `docs/panduan-pengelola.md` boleh diisi dengan URL situs resmi di repo saat deploy (bersama penyesuaian penjaga `web/tests/manager-guide.test.ts` pada commit yang sama agar tetap menolak email, nomor HP, `Rp600`, dan URL asing).

---

## Ringkasan Sumber Keterlacakan (Memastikan Tidak Ada Butir Tercecer)

| Sumber | Butir yang diambil | Requirement di sini |
| --- | --- | --- |
| `docs/testing/project-foundation-bukti.md` | 12 kriteria `[nyata]` (`4.7`, `5.8`, `8.14`, `8.15`, `11.21`, `14.13`, `14.14`, `14.15`, `14.17`, `17.6`, `19.8`, `20.8`); `lulus sebagian` (`2.8`, `2.9`, `3.7`, `20.1–20.7`, `22.6`); daftar bawaan baris 423–452 (`max-instances` T7, ukur T14, `uvicorn` PID 1, `route-cache`, grafik memori, multipart 24.16.0, lapisan depan 413, TTL `chatVisitorQuotas`, pemeriksaan awal, `WHATSAPP_NUMBER` 62, template reset ID, `migrate-facilities`, foto kamera HP tanpa GPS, sisa deploy pratinjau) | R1.1–R1.2, R2.1–R2.6, R3.1–R3.4, R4.1–R4.6, R5.1–R5.5, R6.3 |
| `project-foundation/design.md` Risks | `roles/firebaseauth.admin` vs peran lebih sempit; pembatasan `FIREBASE_WEB_API_KEY`; IAM satu-satunya pengaman `kost-ml`; kode status penolakan IAM Cloud Run; batas waktu Firestore/Storage & `ABORTED` sungguhan; budget & biaya Vertex AI; `route-cache`; `MaxListenersExceededWarning`; `uvicorn` PID 1; multipart Node 24.16.0; lapisan depan & `413 Connection: close`; TTL `chatVisitorQuotas`; pratinjau WhatsApp | R1.1, R2.1, R2.3, R2.5, R2.6, R3.1–R3.2, R4.3–R4.6, R5.2, R5.4–R5.5 |
| `admin-auth` (Risks & `docs/testing/admin-auth.md`) | `R3.8` `[nyata]` (lupa kata sandi template ID), `R5.4` `[nyata]` (sign-up mati), `R2.7`/`R3.4` (`too-many-requests` hanya unit test, dicatat batasnya), heartbeat Firebase diterima | R2.4, R5.1, R6.3 |
| `room-management` (Risks & `docs/testing/room-management.md`) | `R11.7` `[nyata]` (`migrate-facilities`), foto kamera HP asli tanpa GPS, HEIC di iPhone `[belum terverifikasi]`, `imageOrientation` HP lama `[belum terverifikasi]`, risiko objek foto yatim | R3.4, R5.2, R6.3 |
| `public-catalog` (Risks & `docs/testing/public-catalog.md`) | `R3.8` `[nyata]` (WhatsApp di HP), `R4.8` `[nyata]` (QR 192 px dipindai HP), `R5.7` `[nyata]` (alamat & titik koordinat diverifikasi pengelola), `WHATSAPP_NUMBER` berawalan `62` (C6), build Cloud Build `next/font/google`, `sendBeacon` di HP, embed OSM & atribusi | R3.1, R3.3, R5.4, R6.3 |
| `room-dashboard` & `popular-rooms` (Risks & catatan uji) | Rekonsiliasi angka dashboard & katalog di proyek sungguhan; klik WhatsApp HP vs sesi pengelola; "Kamar paling diminati" tidak diklaim | R5.3, R5.4, Catatan penyimpangan |
| `chatbot-question-dataset`, `question-classification`, `model-service-chatbot` | Ketergantungan deploy `kost-ml` pada artefak final spec 10 & fitur chatbot spec 11; ketersediaan `GEMINI_MODEL` di region Vertex AI (T63); bukti uji Gemini sungguhan tanpa secret | R4.1–R4.6, Catatan ketergantungan |
| `docs/testing/deploy-pratinjau.md` & `docs/deploy-pratinjau.md` | Status revisi `kost-web-00002-wql` & `00001-kl2`, 6 env saat ini, `roles/firebaseauth.admin`, `browserKeyRestrictions` kosong, `create-admin` sudah 1x + crash libuv `0xC0000409`, sisa langkah 7 & 8a.2–8f, langkah rollback (langkah 9) | Ringkasan awal, R1.2, R1.6–R1.7, R2.3–R2.5, R3.4–R3.5, R5.1–R5.3 |
| `docs/STATUS.md` | Build Cloud Build dengan `next/font` belum diuji; crash `0xC0000409` dipantau di Node 24.16.0; Docker lokal tidak dipasang; status gcloud/ADC PC; keputusan terbuka yang menahan spec 7, 9, 10, 11 | R1.1–R1.2, R3.1, R3.4, R4 |
| `docs/setup-gcp.md` | Pemeriksaan awal wajib; langkah 10 (`roles/run.invoker` `kost-ml`, peran Auth); langkah 11 (pembatasan API key & kuota); status budget alert, Firestore, bucket, API `[belum terverifikasi]` | R1.1, R2.1, R2.3, R2.5, R4.1 |
| `docs/project-plan.md` | Baris 51–53, 55, 64, 88–89, 111–112, 131–132, 136, 138, 140 | R3, R4, R5, R6 |

---

## Kasus Gagal

| Kategori | Kriteria & penanganan yang diwajibkan |
| --- | --- |
| Pemeriksaan awal / kredensial salah | 1.1 (`GOOGLE_APPLICATION_CREDENTIALS` terisi, proyek bukan `kost-umik-susi`, akun bukan pemilik, atau ADC bukan `authorized_user` → berhenti sebelum perintah apa pun), 1.2 (`web/.env.local` ada, working tree kotor, atau berkas rahasia ikut daftar unggahan Cloud Build → berhenti). |
| Akses tanpa izin / pelanggaran keamanan | 1.3–1.5 (perintah tanpa izin pemilik, binding IAM, hapus data, ubah billing, kunci SA, atau SA compute bawaan → dilarang), 2.2 (akses bucket publik → 401/403), 2.5 (daftar API kunci web terlalu sempit hingga memutus login/lupa kata sandi → kembalikan dari cadangan), 4.3 (akses `kost-ml` tanpa ID token → 401/403), 5.1 (cookie `__session` palsu → dialihkan ke `/pengelola/masuk`), 5.5 (cek log tanpa secret/data pribadi). |
| Data / konfigurasi kosong atau belum siap | 3.3 (`WHATSAPP_NUMBER` kosong atau belum berawalan `62` → tidak dipasang nomor fiktif; koordinat/alamat belum dikonfirmasi → dicatat jujur), 3.4 (dokumen fasilitas lama `CONTOH-01` → wajib migrasi), 4 (spec 11 belum selesai → Tahap B ditahan dan `ML_BASE_URL` dibiarkan kosong di Tahap A agar `kost-web` tetap jalan). |
| Layanan luar / build / Cloud Run gagal | 1.6 (error perintah/izin → berhenti dan lapor), 3.1 (build `next/font` gagal tanpa internet → berhenti, tidak diganti huruf sistem), 3.5 (revisi baru gagal pasca-deploy → rollback trafik ke revisi sebelumnya tanpa menghapus revisi), 4.6 (Gemini timeout/error → fallback sesuai 14.15), 5.2 (foto >5 MB / 413 `Connection: close` / memori 1 GiB → diukur dan dicatat aktual). |

---

## Asumsi dan Rincian `[turunan]`

- **[asumsi]** `WHATSAPP_NUMBER`, `KOST_ADDRESS`, `KOST_MAP_LAT`, dan `KOST_MAP_LNG` resmi menunggu konfirmasi UMKM (Jawaban 1–2); selama belum tersedia, `WHATSAPP_NUMBER` dikosongkan dan alamat contoh dicatat jujur.
- **[asumsi]** `roles/aiplatform.user` adalah peran minimum untuk service account `kost-ml` memanggil Gemini di Vertex AI (`[belum terverifikasi]`, diperiksa sebelum binding pada Requirement 4.1).
- **[belum terverifikasi]** Daftar API minimum pada `FIREBASE_WEB_API_KEY` (`identitytoolkit.googleapis.com` dan `securetoken.googleapis.com`) cukup untuk masuk dan lupa kata sandi di HP lewat Firebase JS SDK 13.4.0 — wajib dibuktikan di HP sesudah perubahan (Jawaban 7).
- **[turunan]** Setiap perintah ke proyek sungguhan pada fase implementasi spec 12 ditampilkan satu per satu oleh Antigravity untuk mendapat persetujuan tertulis spesifik pemilik repo, atau dijalankan langsung oleh pemilik repo sendiri (Requirement 1.3–1.4).
- **Sudah ditetapkan pemilik repo (25 November 2026):** `--max-instances 2` untuk `kost-web` dan `kost-ml` (Jawaban 8), `roles/firebaseauth.admin` dipertahankan untuk MVP dengan risikonya tercatat (Jawaban 6), pembagian Tahap A dan Tahap B dengan eksekusi menunggu keputusan pemilik repo (Jawaban 9), TTL `chatVisitorQuotas` diaktifkan di Tahap B (Jawaban 5), akun pengelola sendiri dengan email UMKM sementara akun pemilik tetap untuk pengujian sampai serah terima (Jawaban 3), `CONTOH-01` dinonaktifkan setelah kamar asli masuk (Jawaban 4), dan `[alamat situs]` boleh ditulis di repo saat deploy (Jawaban 10).

---

## Pertanyaan untuk Pemilik Repo dan UMKM

### Untuk UMKM / Pengelola (lewat pemilik repo)

1. **Nomor WhatsApp usaha resmi (`WHATSAPP_NUMBER`, Requirement 3.3 & `public-catalog` R3.8):** Nomor WhatsApp resmi mana yang diizinkan tampil di katalog dan tombol WhatsApp? (Perlu format angka saja berawalan `62`, tanpa `+` atau `0` di depan.)
2. **Alamat resmi dan titik peta (`KOST_ADDRESS`, `KOST_MAP_LAT`, `KOST_MAP_LNG`, Requirement 3.3 & `public-catalog` R5.7):** Alamat lengkap apa dan titik koordinat (lintang/bujur) mana yang sudah diverifikasi pengelola untuk ditampilkan di katalog publik?
3. **Email akun pengelola (`create-admin`, Requirement 2.4):** Apakah saat demo dan pemakaian UMKM akan memakai akun email pemilik repo yang sudah dibuat pada 23 November 2026, atau perlu dibuatkan akun pengelola baru memakai alamat email pengelola Kost Umik Susi? (Email tidak ditulis di repo, hanya diberikan saat eksekusi `create-admin`.)
4. **Kamar contoh `CONTOH-01` dan data kamar asli saat demo (Requirement 6.5):** Sebelum demo UMKM, apakah kamar contoh `CONTOH-01` akan tetap dibiarkan sebagai contoh berlabel simulasi, atau dinonaktifkan setelah data kamar asli Kost Umik Susi dimasukkan?

#### Pertanyaan tambahan untuk UMKM (27 November 2026, dari `docs/wawancara/2026-11-24-pengelola.md`) — masih terbuka `[perlu konfirmasi UMKM]`

- **Kamar mandi dalam dan AC per kamar (untuk pengisian data kamar asli Tahap A):** kamar mana saja yang memiliki kamar mandi dalam, dan kamar mana saja yang ber-AC?
- **Listrik dan air (untuk FAQ/chatbot Tahap B):** apakah listrik dan air sudah termasuk harga sewa bulanan?
- **Biaya alat listrik (untuk FAQ/chatbot Tahap B):** berapa besaran pasti biaya alat listrik — batas watt, alat apa saja yang dikenai biaya, berapa nominalnya, apakah per bulan atau sekali bayar, dan apakah laptop ikut kena?
- **Aturan sekamar berdua (untuk FAQ/chatbot Tahap B):** bagaimana ketentuan resmi biaya orang kedua dan soal penyediaan satu atau dua kasur?
- **Izin data hunian untuk spec 7 (`room-data-analysis`):** apakah ringkasan hunian per kamar per bulan sejak Agustus–Oktober 2026, tanpa nama penghuni dan tanpa nominal pembayaran, boleh dipakai untuk analisis?

### Untuk Pemilik Repo

5. **Kebijakan TTL Firestore `chatVisitorQuotas.expiresAt` (Requirement 2.6):** Apakah kebijakan TTL otomatis Firestore pada field `expiresAt` di koleksi `chatVisitorQuotas` akan diaktifkan di spec 12, atau dibiarkan tidak aktif selama MVP empat minggu?
6. **Peran Firebase Authentication `kost-web` (Requirement 2.3):** Apakah `roles/firebaseauth.admin` tetap dipertahankan untuk MVP (seperti keputusan deploy pratinjau 23 November 2026), atau ingin diganti custom role dengan tiga izin saja (`firebaseauth.users.createSession`, `firebaseauth.users.get`, `firebaseauth.users.update`)?
7. **Pembatasan `FIREBASE_WEB_API_KEY` (Requirement 2.5):** Apakah pemilik repo ingin mempersempit daftar API (saat ini 27 API) dan/atau memasang pembatasan HTTP referrer (URL `run.app`) pada kunci web Firebase, dengan catatan pembatasan referrer bisa memengaruhi pengiriman email dari `create-admin` di PC?
8. **Batas instans Cloud Run `--max-instances` (Requirement 3.2 & 4.3):** Apakah `--max-instances 2` tetap dipakai untuk `kost-web` dan juga ditetapkan untuk `kost-ml` (T7)?
9. **Urutan eksekusi spec 12 — bertahap atau menunggu spec 11 (Requirement 3 & 4):** Karena spec 10 dan 11 sedang ditahan menunggu keputusan Andi, apakah pemilik repo ingin melanjutkan spec 12 untuk **Tahap A (`kost-web` terbaru, `migrate-facilities`, dan uji HP tanpa chatbot)** lebih dulu, atau menahan seluruh fase design/implementasi spec 12 sampai spec 10 dan 11 juga siap?
10. **Catatan alamat situs di `docs/panduan-pengelola.md` (Requirement 6.5):** Saat situs resmi aktif, apakah `[alamat situs]` diisi hanya pada salinan panduan yang diserahkan ke UMKM (menjaga repo tetap tanpa URL `run.app`), atau boleh ditulis di `docs/panduan-pengelola.md` di repo?

---

## Jawaban Pemilik Repo (25 November 2026)

1. **Nomor WhatsApp usaha resmi (`WHATSAPP_NUMBER`):** Menunggu UMKM; tetap bertanda **[asumsi]**.
2. **Alamat resmi dan titik peta (`KOST_ADDRESS`, `KOST_MAP_LAT`, `KOST_MAP_LNG`):** Menunggu UMKM; tetap bertanda **[asumsi]**.
3. **Email akun pengelola:** Pengelola dibuatkan akun sendiri dengan emailnya (`npm run create-admin`, email tidak ditulis di repo); akun pemilik repo tetap untuk pengujian, dan nasibnya diputuskan saat serah terima.
4. **Kamar contoh `CONTOH-01`:** `CONTOH-01` dinonaktifkan setelah kamar asli Kost Umik Susi dimasukkan.
5. **Kebijakan TTL Firestore `chatVisitorQuotas.expiresAt`:** Diaktifkan bersamaan dengan deploy chatbot (**Tahap B**).
6. **Peran Firebase Authentication `kost-web`:** Tetap memakai `roles/firebaseauth.admin` untuk MVP; risikonya tetap tercatat.
7. **Pembatasan `FIREBASE_WEB_API_KEY`:** Persempit daftar API kunci web ke yang dipakai login saja, **tanpa pembatasan HTTP referrer**; sesudahnya wajib uji masuk dan lupa kata sandi dari HP sebelum dianggap selesai.
8. **Batas instans Cloud Run `--max-instances`:** `--max-instances 2` untuk kedua layanan (`kost-web` dan `kost-ml`).
9. **Pembagian tahap dan waktu eksekusi:** `design.md` dan `tasks.md` ditulis lengkap, dibagi menjadi **Tahap A** (`kost-web` tanpa chatbot, `migrate-facilities`, uji HP) dan **Tahap B** (`kost-ml` dan chatbot, bergantung spec 11). Eksekusi keduanya menunggu keputusan pemilik repo; belum ada perintah yang dijalankan sekarang.
10. **`[alamat situs]` di `docs/panduan-pengelola.md`:** Boleh ditulis di repo saat deploy.
