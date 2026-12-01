# Tasks — `gcp-deployment` (Spec 12)

> **Status:** Disetujui pemilik repo (27 November 2026); rincian turunan G1–G8 diterima. **Eksekusi Tahap A dimulai 30 November 2026 (Task A1–A4 selesai; revisi `kost-web-00003-lnn` aktif 100%; Task A1–A8 memakai `CONTOH-01` tanpa menunggu data kamar UMKM; Task A9 menunggu jadwal pengelola memasukkan kamar asli). Tahap B tetap terkunci sampai spec 10 dan 11 selesai.**
>
> **Aturan keselamatan wajib (`GEMINI.md`, `CLAUDE.md` bagian 12, Requirement 1):**
> - Karena asisten Antigravity tidak dilindungi aturan deny `.claude/settings.json`, **setiap** perintah ke proyek sungguhan `kost-umik-susi` di berkas ini mencantumkan: **Pelaksana**, **Titik berhenti**, **Perintah lengkap (PowerShell)**, **Pemeriksaan sesudahnya**, dan **Cara kembali bila gagal (tanpa menghapus apa pun)**.
> - **Wajib pemilik repo sendiri (tidak pernah dijalankan asisten):** `gcloud projects add-iam-policy-binding`, `gcloud run services add-iam-policy-binding`, perubahan pembatasan `FIREBASE_WEB_API_KEY` (Console / `gcloud services api-keys update`), aktivasi/nonaktivasi TTL Firestore (`gcloud firestore fields ttls update`), `npm --prefix web run create-admin` (atau memasukkan email & kata sandi), pemindahan sementara `web/.env.local`, pengaturan di Console, dan seluruh pengujian fisik di HP.
> - **Asisten dengan persetujuan tertulis per perintah spesifik (atau pemilik repo sendiri):** perintah baca-saja `gcloud`, `gcloud run deploy`, `gcloud run services update-traffic`, `gcloud services enable aiplatform.googleapis.com`, `gcloud iam service-accounts create kost-ml`, `curl.exe`, serta `npm --prefix web run migrate-facilities` (dua titik persetujuan: dry-run dan tulis `"ya"`).
> - **Dilarang mutlak:** menghapus sumber daya/data/revisi (`delete`, `remove`, `destroy`, `storage rm`, `gsutil`), mengubah billing, membuat berkas kunci SA (`keys create`), memakai SA compute bawaan, memasang variabel emulator di Cloud Run, atau menulis email, kata sandi, nomor proyek, nama bucket, atau string API key ke repo.
> - **Bila sebuah perintah gagal atau hasil pemeriksaannya menyimpang:** segera **berhenti** dan laporkan keluaran aktual apa adanya tanpa menebak peran tambahan atau mengulang otomatis.
>
> **Variabel sesi PowerShell (diisi hanya di jendela terminal saat eksekusi, tidak ditulis ke repo):**
> ```powershell
> $PROJECT        = "kost-umik-susi"
> $REGION         = "asia-southeast2"
> $SA_WEB         = "kost-web@kost-umik-susi.iam.gserviceaccount.com"
> $SA_ML          = "kost-ml@kost-umik-susi.iam.gserviceaccount.com"
> $BUCKET         = "<bucket>"            # diambil dari STORAGE_BUCKET revisi berjalan (Task A2)
> $WEB_URL        = "https://kost-web-<nomor proyek>.asia-southeast2.run.app"
> $SCRATCH        = "F:\kost-scratch\gcp-deploy"
> ```

---

## Tahap A — Deploy Penuh `kost-web` Tanpa Chatbot, Migrasi Fasilitas, dan Uji HP

*(Bergantung pada spec 1–6 & `docs/panduan-pengelola.md`, semuanya sudah selesai. Eksekusi Tahap A dimulai 30 November 2026: Task A1–A8 memakai `CONTOH-01` dan tidak menunggu data kamar; Task A9 menunggu jadwal pengelola memasukkan kamar asli.)*

- [x] **Task A1 — Pemeriksaan awal wajib, gerbang lokal `web`, dan verifikasi daftar unggahan Cloud Build** *(R1.1, R1.2, R1.7)*
  - **Pelaksana:** Pemilik repo sendiri (memindahkan `web/.env.local` bila ada); asisten dengan persetujuan tertulis per perintah spesifik (atau pemilik repo sendiri) untuk perintah baca-saja `gcloud` dan gerbang lokal.
  - **Titik berhenti:** Berhenti sebelum perintah `gcloud` pertama bila salah satu syarat lokal gagal (`GOOGLE_APPLICATION_CREDENTIALS` terisi, proyek bukan `kost-umik-susi`, akun bukan pemilik proyek, ADC bukan `authorized_user`, working tree kotor, `HEAD != origin/main`, `web/.env.local` ada, atau berkas sensitif ikut daftar unggahan).
  - **Perintah lengkap (PowerShell):**
    ```powershell
    # 1. Pastikan GOOGLE_APPLICATION_CREDENTIALS kosong (tanpa mencetak nilainya)
    if ($env:GOOGLE_APPLICATION_CREDENTIALS) { "BERHENTI: GOOGLE_APPLICATION_CREDENTIALS terisi." } else { "Kosong. Boleh lanjut." }

    # 2. Periksa proyek dan akun gcloud aktif (baca konfigurasi lokal saja)
    gcloud config list

    # 3. Periksa hanya field type pada ADC (jangan pernah cetak isi berkas)
    (Get-Content "$env:APPDATA\gcloud\application_default_credentials.json" | ConvertFrom-Json).type

    # 4. Pastikan folder scratchpad deploy tersedia dan repo bersih di origin/main
    New-Item -ItemType Directory -Force -Path "F:\kost-scratch\gcp-deploy" | Out-Null
    node --version
    gcloud --version
    git rev-parse HEAD
    git rev-parse origin/main
    git status --short
    Test-Path "web\.env.local"

    # 5. Gerbang lokal web (dari F:\github repo\capstone-asah\web, log ke F:\kost-scratch\)
    # npx tsc --noEmit, npm run lint, npm run test:all, npm run test:e2e

    # 6. Periksa daftar unggahan Cloud Build dari folder web (hanya baca lokal)
    Push-Location "F:\github repo\capstone-asah\web"
    gcloud meta list-files-for-upload .
    Pop-Location
    ```
  - **Pemeriksaan sesudahnya:**
    - Tercetak `"Kosong. Boleh lanjut."`, `project = kost-umik-susi`, `account` milik pemilik proyek, ADC `type = authorized_user`.
    - `HEAD` sama dengan `origin/main`, `git status --short` kosong, `Test-Path web\.env.local` bernilai `False`.
    - `tsc`, `lint`, `npm run test:all`, dan `npm run test:e2e` semuanya lulus (kode keluar 0, log tersimpan di `F:\kost-scratch\`).
    - Keluaran `gcloud meta list-files-for-upload .` tidak memuat `.env*` selain `.env.example`, `node_modules`, `.next`, `*.pem`, atau `*key.json`.
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Tidak ada perubahan pada proyek Google Cloud. Perbaiki kondisi lokal (misalnya kosongkan `GOOGLE_APPLICATION_CREDENTIALS`, pindahkan sementara `web/.env.local` oleh pemilik repo, atau perbaiki test) lalu ulangi Task A1.

- [x] **Task A2 — Verifikasi baca-saja prasyarat proyek, keamanan IAM, revisi berjalan, dan cadangan pembatasan API key** *(R1.1, R1.7, R2.1, R2.3, R2.5, R3.2, G1)*
  - **Pelaksana:** Asisten dengan persetujuan tertulis per perintah spesifik (atau pemilik repo sendiri) untuk perintah baca-saja; pemilik repo sendiri untuk verifikasi Console Firebase Auth (`Enable create (sign-up)` mati, template reset bahasa Indonesia) dan budget alert bila dicek lewat Console.
  - **Titik berhenti:** Berhenti dan tampilkan setiap perintah baca-saja sebelum dijalankan. Berhenti bila ada peran IAM tak terduga, kunci SA buatan pengguna > 0, bucket punya `allUsers`, atau API `apikeys.googleapis.com` belum aktif.
  - **Perintah lengkap (PowerShell):**
    ```powershell
    # 1. Firestore (default) lokasi asia-southeast2 & tipe Native
    gcloud firestore databases describe --database="(default)" --project kost-umik-susi

    # 2. Revisi berjalan kost-web & simpan env ke scratchpad (baca saja; cetak nama variabel saja ke layar)
    gcloud run services describe kost-web --region asia-southeast2 --project kost-umik-susi --format="value(status.latestReadyRevisionName,status.traffic)"
    gcloud run services describe kost-web --region asia-southeast2 --project kost-umik-susi --format="yaml(spec.template.spec.containers[0].env)" > "F:\kost-scratch\gcp-deploy\running-env-before-a.yaml"

    # 3. Bucket foto privat (ganti <bucket> dari STORAGE_BUCKET di running-env-before-a.yaml)
    gcloud storage buckets describe "gs://<bucket>"
    gcloud storage buckets get-iam-policy "gs://<bucket>"

    # 4. Service account kost-web: 0 kunci buatan pengguna & peran proyek sesuai
    gcloud iam service-accounts describe kost-web@kost-umik-susi.iam.gserviceaccount.com --project kost-umik-susi
    gcloud iam service-accounts keys list --iam-account=kost-web@kost-umik-susi.iam.gserviceaccount.com --managed-by=user --project kost-umik-susi
    gcloud projects get-iam-policy kost-umik-susi --flatten="bindings[].members" --filter="bindings.members:serviceAccount:kost-web@kost-umik-susi.iam.gserviceaccount.com" --format="table(bindings.role)"

    # 5. Kebijakan IAM layanan kost-web (publik allUsers)
    gcloud run services get-iam-policy kost-web --region asia-southeast2 --project kost-umik-susi

    # 6. Cadangkan pembatasan API key web ke scratchpad (tanpa get-key-string & tanpa nomor proyek)
    gcloud services api-keys list --project kost-umik-susi --format="yaml(uid,displayName,restrictions)" > "F:\kost-scratch\gcp-deploy\api-key-restrictions-backup.yaml"

    # 7. Budget alert (bila diperiksa lewat CLI oleh pemilik repo; ganti <billing-account>)
    gcloud billing budgets list --billing-account="<billing-account>"
    ```
  - **Pemeriksaan sesudahnya:**
    - Firestore `(default)` di `asia-southeast2`, tipe `FIRESTORE_NATIVE`; rules tolak-semua terkonfirmasi.
    - Bucket di `ASIA-SOUTHEAST2`, `uniformBucketLevelAccess.enabled: true`, `publicAccessPrevention: enforced`, `roles/storage.objectUser` untuk `kost-web`, tidak ada `allUsers`.
    - `keys list --managed-by=user` kosong (0 kunci); peran proyek `kost-web` tepat `roles/datastore.user` dan `roles/firebaseauth.admin` (risiko dicatat, Jawaban 6).
    - `kost-web` memiliki `roles/run.invoker: allUsers`; nama revisi berjalan (mis. `kost-web-00002-wql`) dicatat sebagai target rollback.
    - `api-key-restrictions-backup.yaml` tersimpan di scratchpad dan tidak memuat string kunci.
    - Budget alert `kost-umik-susi` (50%, 90%, 100%) terkonfirmasi aktif.
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Seluruh perintah di A2 bersifat baca-saja; tidak ada perubahan pada proyek. Bila ada ketidaksesuaian, berhenti dan laporkan ke pemilik repo sebelum lanjut.

- [x] **Task A3 — Persempit daftar API `FIREBASE_WEB_API_KEY` (tanpa pembatasan referrer) dan uji masuk serta lupa kata sandi dari HP** *(R1.4, R2.4, R2.5, R5.1, `admin-auth` R3.8 & R5.4, Jawaban 7, G2)*
  - **Pelaksana:** **Pemilik repo sendiri** (perubahan kunci web & pengujian di HP); asisten hanya membaca ulang pembatasan (setelah persetujuan per perintah) bila diminta.
  - **Titik berhenti:**
    1. Berhenti sebelum mengubah kunci sampai cadangan `F:\kost-scratch\gcp-deploy\api-key-restrictions-backup.yaml` dari Task A2 terbukti ada.
    2. Task A3 **tidak boleh dicentang selesai** sebelum pemilik repo membuktikan **masuk**, **keluar**, dan **lupa kata sandi** dari HP sungguhan berhasil setelah pembatasan aktif (Jawaban 7).
  - **Perintah lengkap (PowerShell — dijalankan pemilik repo sendiri; ganti `<KEY_UID>` dari `api-key-restrictions-backup.yaml`):**
    ```powershell
    # Opsi CLI (atau dilakukan di Google Cloud Console > APIs & Services > Credentials > Browser key):
    # Periksa flag terlebih dahulu bila belum pernah dijalankan:
    gcloud services api-keys update --help

    # Persempit daftar API ke yang dipakai login & reset kata sandi saja, TANPA pembatasan HTTP referrer:
    gcloud services api-keys update "<KEY_UID>" --project kost-umik-susi --api-target=service=identitytoolkit.googleapis.com --api-target=service=securetoken.googleapis.com
    ```
  - **Pemeriksaan sesudahnya:**
    1. Baca ulang pembatasan (tanpa mencetak string kunci):
       ```powershell
       gcloud services api-keys list --project kost-umik-susi --format="yaml(uid,displayName,restrictions)"
       ```
       Pastikan `apiTargets` hanya memuat `identitytoolkit.googleapis.com` dan `securetoken.googleapis.com` (atau tambahan minimum yang terbukti dibutuhkan SDK), serta tidak ada pembatasan HTTP referrer.
    2. **Uji wajib di HP sungguhan oleh pemilik repo (Jawaban 7 & sisa pratinjau 8a.2–8a.3):**
       - Masuk di `https://kost-web-<nomor proyek>.asia-southeast2.run.app/pengelola/masuk` dengan akun pemilik repo → berhasil masuk ke panel.
       - Ketuk **Keluar** (`8a.2`) → kembali ke `/pengelola/masuk`; membuka `/pengelola` lagi dialihkan ke `/pengelola/masuk`.
       - Ketuk **Lupa kata sandi?** (`8a.3`, `admin-auth` R3.8) → email atur ulang kata sandi **berbahasa Indonesia** tiba, atur kata sandi baru lewat tautan, lalu masuk dengan kata sandi baru berhasil.
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Bila masuk atau lupa kata sandi di HP gagal dengan error API diblokir (`API_KEY_SERVICE_BLOCKED` atau sejenisnya), catat nama API yang diminta, lalu **pemilik repo sendiri** mengembalikan daftar 27 API dari cadangan `F:\kost-scratch\gcp-deploy\api-key-restrictions-backup.yaml` lewat Console (`APIs & Services > Credentials > Browser key > API restrictions`) atau `gcloud services api-keys update "<KEY_UID>" --project kost-umik-susi --api-target=...` (atau menambahkan hanya API minimum yang diminta), lalu ulangi uji masuk dan lupa kata sandi di HP. Kunci tidak pernah dihapus.

- [x] **Task A4 — Susun berkas env Tahap A dan deploy `kost-web` terbaru lewat Cloud Build ke Cloud Run** *(R1.2, R1.3, R3.1, R3.2, R3.3, R3.5, `project-foundation` 2.8, 2.9, 3.7, 20.1, 20.3, 20.7, 22.6, `public-catalog` `next/font/google`, Jawaban 8, G1)*
  - **Pelaksana:** Asisten menulis `F:\kost-scratch\gcp-deploy\web-env-stage-a.yaml` dari nilai revisi berjalan (plus `WHATSAPP_NUMBER` berawalan `62` / alamat / koordinat **hanya bila UMKM sudah mengonfirmasi**, Jawaban 1–2; `ML_BASE_URL` dan `ML_TIMEOUT_SECONDS` dikosongkan) dan memeriksa kebersihannya; perintah `gcloud run deploy` dijalankan asisten **hanya setelah persetujuan tertulis pemilik repo untuk perintah ini** (atau pemilik repo sendiri).
  - **Titik berhenti:**
    1. Berhenti sesudah `web-env-stage-a.yaml` dibuat untuk menampilkan daftar nama variabel (tanpa nilai sensitif) dan hasil pemeriksaan bebas emulator / bebas nilai `.env.example`.
    2. Berhenti tepat sebelum `gcloud run deploy` dan tunggu persetujuan tertulis pemilik repo.
  - **Perintah lengkap (PowerShell):**
    ```powershell
    # 1. Validasi berkas env Tahap A sebelum deploy (cetak nama kunci & hasil cek saja, bukan nilai)
    # Pastikan: tanpa *_EMULATOR_HOST, tanpa PORT, tanpa ML_BASE_URL, tanpa nilai demo-/localhost/buatan,
    # dan bila WHATSAPP_NUMBER ada wajib cocok pola ^62[0-9]+$.

    # 2. Deploy kost-web dari folder web (menunggu persetujuan tertulis pemilik repo)
    Push-Location "F:\github repo\capstone-asah\web"
    gcloud run deploy kost-web --source . --region asia-southeast2 --service-account kost-web@kost-umik-susi.iam.gserviceaccount.com --memory 1Gi --max-instances 2 --env-vars-file "F:\kost-scratch\gcp-deploy\web-env-stage-a.yaml" --project kost-umik-susi --quiet
    Pop-Location
    ```
  - **Pemeriksaan sesudahnya (setiap perintah baca-saja dengan persetujuan per perintah, atau oleh pemilik repo):**
    ```powershell
    # 1. Log Cloud Build: SUCCESS, next/font/google Plus Jakarta Sans tanpa error, "sharp ok", tanpa .env/.key
    gcloud builds list --limit 1 --project kost-umik-susi --format="table(id,status,createTime)"
    gcloud builds log "<BUILD_ID>" --project kost-umik-susi > "F:\kost-scratch\gcp-deploy\build-web-stage-a.log"

    # 2. Konfigurasi revisi baru & IAM layanan tetap allUsers
    gcloud run services describe kost-web --region asia-southeast2 --project kost-umik-susi --format="yaml(status.latestReadyRevisionName,status.traffic,spec.template.metadata.annotations,spec.template.spec.serviceAccountName,spec.template.spec.containers[0].resources)"
    gcloud run services get-iam-policy kost-web --region asia-southeast2 --project kost-umik-susi

    # 3. Pemeriksaan HTTP publik & redirect pengelola
    curl.exe -sS -i "https://kost-web-<nomor proyek>.asia-southeast2.run.app/health"
    curl.exe -sS -i "https://kost-web-<nomor proyek>.asia-southeast2.run.app/"
    curl.exe -sS -i -A "WhatsApp/2" "https://kost-web-<nomor proyek>.asia-southeast2.run.app/kamar/CONTOH-01"
    curl.exe -sS -i "https://kost-web-<nomor proyek>.asia-southeast2.run.app/pengelola"

    # 4. Log Cloud Run revisi baru (0 ConfigError, 0 WARNING+, cek startup bersih & K_SERVICE aktif)
    gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=kost-web AND resource.labels.revision_name=<revisi-baru>" --limit 50 --project kost-umik-susi --format="table(timestamp,severity,textPayload)"
    ```
    Lulus bila: build `SUCCESS` dengan `sharp ok` dan huruf Plus Jakarta Sans diunduh tanpa error; `serviceAccountName` = `kost-web`, `memory: 1Gi`, `maxScale: 2`, `roles/run.invoker: allUsers`; `/health` 200 JSON; `/` 200; `/kamar/CONTOH-01` 200 memuat Rp750.000 & label simulasi; `/pengelola` 307 ke `/pengelola/masuk`; log bebas `ConfigError` dan `WARNING+`.
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Bila Cloud Build gagal, revisi berjalan tidak berubah. Bila revisi baru gagal pada pemeriksaan pasca-deploy, setelah persetujuan tertulis pemilik repo alihkan 100% trafik kembali ke revisi sebelumnya (dicatat di Task A2, mis. `kost-web-00002-wql`):
    ```powershell
    gcloud run services update-traffic kost-web --region asia-southeast2 --to-revisions "<revisi-sebelumnya>=100" --project kost-umik-susi
    ```
    Revisi baru tetap disimpan dengan 0% trafik (tidak dihapus), lalu verifikasi ulang `describe`, `/health`, dan `/kamar/CONTOH-01`.

- [x] **Task A5 — Jalankan `npm run migrate-facilities` ke proyek sungguhan untuk `rooms/CONTOH-01`** *(R1.2, R1.3, R3.4, `room-management` R11.7)*
  - **Pelaksana:** Asisten dengan **dua titik persetujuan tertulis pemilik repo** (sebelum dry-run dan sebelum tulis `"ya"`), atau pemilik repo sendiri.
  - **Titik berhenti:**
    1. Pastikan `Test-Path web\.env.local` bernilai `False` dan `GOOGLE_APPLICATION_CREDENTIALS` kosong sebelum mulai.
    2. **Titik berhenti 1:** tunggu persetujuan sebelum run dry-run (`"tidak"`), lalu tampilkan rencana migrasi apa adanya ke pemilik repo.
    3. **Titik berhenti 2:** tunggu persetujuan kedua sebelum run tulis (`"ya"`).
  - **Perintah lengkap (PowerShell — variabel dari `web-env-stage-a.yaml` dimuat hanya ke proses ini tanpa variabel emulator):**
    ```powershell
    # Pastikan pengaman aktif
    if ($env:GOOGLE_APPLICATION_CREDENTIALS) { throw "GOOGLE_APPLICATION_CREDENTIALS terisi" }
    if (Test-Path "web\.env.local") { throw "web\.env.local masih ada; pemilik repo harus memindahkannya dulu" }

    # 1. Dry-run pertama (ketik "tidak" saat diminta konfirmasi; tidak menulis apa pun)
    npm --prefix web run migrate-facilities

    # 2. (Setelah rencana diperiksa dan pemilik repo memberi persetujuan kedua)
    # Run tulis: ketik "ya" saat diminta konfirmasi
    npm --prefix web run migrate-facilities

    # 3. Dry-run ketiga (ketik "tidak" bila ada prompt; diharapkan langsung 0 kamar perlu diubah)
    npm --prefix web run migrate-facilities
    ```
  - **Pemeriksaan sesudahnya:**
    - Run 1 mencetak rencana `CONTOH-01: fasilitas baku "Kasur", "Lemari", "Meja belajar"; fasilitas lainnya (kosong).` lalu batal tanpa menulis.
    - Run 2 mencetak `Selesai. Diubah: 1. Dilewati: 0. Konflik: 0. Gagal: 0.`
    - Run 3 mencetak `CONTOH-01: sudah berbentuk baru, dilewati.` dan `Tidak ada kamar yang perlu diubah.`
    - `curl.exe -sS "https://kost-web-<nomor proyek>.asia-southeast2.run.app/kamar/CONTOH-01"` tetap menampilkan `"Kasur"`, `"Lemari"`, dan `"Meja belajar"`.
    - Catat kode keluar proses Node 24.16.0 apa adanya (apakah crash libuv `0xC0000409` muncul atau tidak).
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Bila dry-run pertama tidak cocok rencana, berhenti sebelum mengetik `"ya"` (0 data berubah). Bila run kedua gagal sebagian, hentikan dan laporkan keluaran aktual; skrip ini idempoten (kamar yang sudah bermigrasi dilewati pada run berikutnya) dan tidak pernah menghapus dokumen kamar. Catat bahwa bila sesudah A5 dilakukan rollback trafik `kost-web` ke revisi lama `00001-kl2`, label fasilitas `CONTOH-01` tampil sebagai kunci mentah sampai revisi baru aktif kembali (`00002-wql` dan revisi Tahap A membaca bentuk baru dengan benar).

- [x] **Task A6 — Pemeriksaan keamanan HTTP & akses langsung bucket (`curl` 8.14 & 5.8)** *(R2.2, R5.1, `project-foundation` 5.8, 8.14)*
  - **Pelaksana:** Asisten dengan persetujuan tertulis per perintah spesifik (atau pemilik repo sendiri).
  - **Titik berhenti:** Berhenti dan laporkan segera bila `/pengelola` dengan cookie palsu tidak mengalihkan ke `/pengelola/masuk` atau memuat data panel (revisi 30 November 2026), atau URL langsung bucket menghasilkan `200`.
  - **Perintah lengkap (PowerShell):**
    ```powershell
    # 1. Kriteria 8.14: /pengelola dengan cookie __session bertanda tangan palsu harus menolak sesi tanpa data panel dan mengalihkan ke /pengelola/masuk
    curl.exe -sS -i -H "Cookie: __session=palsu.tanda.tangan" "https://kost-web-<nomor proyek>.asia-southeast2.run.app/pengelola"

    # 2. Baca nama objek foto CONTOH-01 di bucket (hanya baca untuk mendapat <photoId>)
    gcloud storage ls "gs://<bucket>/rooms/CONTOH-01/**"

    # 3. Kriteria 5.8: URL langsung objek Cloud Storage tanpa kredensial harus 401 atau 403
    curl.exe -sS -i "https://storage.googleapis.com/<bucket>/rooms/CONTOH-01/<photoId>/og.jpg"
    ```
  - **Pemeriksaan sesudahnya (revisi pemilik repo, 30 November 2026):**
    - Untuk halaman panel `/pengelola` dengan cookie `__session` bertanda tangan palsu, lulus bila respons berisi redirect ke `/pengelola/masuk` tanpa data panel (status `200` dengan `no-store` dan payload `NEXT_REDIRECT` di dalam stream sesuai keputusan 20 November 2026 di `docs/keputusan.md` baris 174) atau `307`, diperkuat browser berakhir di `/pengelola/masuk` dan route handler pengelola menjawab `401`/`403` tanpa efek samping. *(Menggantikan rumusan lama "HTTP/1.1 307 dengan header `location`", yang keliru untuk halaman panel Cache Components ketika cookie palsu ikut dikirim.)*
    - Permintaan ketiga menjawab `401` atau `403` (akses ditolak).
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Perintah bersifat baca-saja. Bila salah satu gagal, hentikan pengujian lanjutan dan laporkan temuan keamanan ke pemilik repo.

- [x] **Task A7 — Uji HP `UJI-01` (draf), unggah foto kamera HP asli tanpa GPS, multipart Node 24.16.0, dan batas 5 MB / 1 GiB** *(R5.2, `project-foundation` 11.21, 20.6, 20.7, `room-management` task 13, G3)*
  - **Pelaksana:** **Pemilik repo sendiri** (buat `UJI-01` di HP, memotret dengan GPS menyala tanpa wajah/orang/dokumen, menyalin berkas asli lewat kabel ke luar repo lalu menghapus salinan asli di PC, mengunggah dari HP, menonaktifkan `UJI-01` di akhir uji); asisten (hanya dengan persetujuan per perintah) untuk memeriksa `rawExif` pada salinan lokal sementara, menyalin 3 objek olahan dari bucket ke `F:\kost-scratch\gcp-deploy\uji-01\`, dan menjalankan `curl` 404.
  - **Titik berhenti:**
    1. Berhenti bila pemeriksaan `rawExif` pada berkas asli kamera HP menghasilkan `hasGps: false` (pakai foto lain agar uji "tanpa GPS" tidak lulus kosong).
    2. Pastikan `UJI-01` **tidak pernah** ditandai terverifikasi.
  - **Langkah dan perintah lengkap (PowerShell):**
    1. Di HP, pemilik repo membuat kamar draf `UJI-01` (nama `"Kamar uji, bukan kamar kost"`, tipe `"Uji"`, harga `800000` — bukan `600000`), simpan sebagai draf (jangan verifikasi).
    2. Cek dari PC bahwa draf tidak tampil di publik:
       ```powershell
       curl.exe -sS -i "https://kost-web-<nomor proyek>.asia-southeast2.run.app/kamar/UJI-01"
       ```
    3. Pemilik repo memotret objek aman (mis. dinding/meja, tanpa orang/dokumen) dengan GPS kamera menyala, salin lewat kabel ke `F:\kost-scratch\gcp-deploy\kamera-asli.jpg` (bukan lewat WhatsApp). Periksa `hasExif`, `orientation`, `hasGps`, dan ukuran memakai `rawExif` dari `web/tests/fixtures/exif-reader.ts` (tanpa mencetak koordinat), lalu pemilik repo menghapus `kamera-asli.jpg`.
    4. Pemilik repo mengunggah foto yang sama dari galeri HP ke `UJI-01` → pastikan muncul `"Foto tersimpan."` dan tampil tegak.
    5. Salin 3 objek olahan ke scratchpad dan cek akses publik foto draf:
       ```powershell
       gcloud storage ls "gs://<bucket>/rooms/UJI-01/**"
       New-Item -ItemType Directory -Force -Path "F:\kost-scratch\gcp-deploy\uji-01" | Out-Null
       gcloud storage cp "gs://<bucket>/rooms/UJI-01/<photoId>/*" "F:\kost-scratch\gcp-deploy\uji-01\"
       curl.exe -sS -i "https://kost-web-<nomor proyek>.asia-southeast2.run.app/foto/UJI-01/<photoId>/large.webp"
       ```
    6. Periksa ketiga objek di `F:\kost-scratch\gcp-deploy\uji-01\` (mengikuti pola test `room-management` task 13): `thumb.webp` ≤ 480 px, `large.webp` ≤ 1280 px, `og.jpg` ≤ 1200 × 630 px, tegak, dan **tanpa EXIF maupun GPS** (`rawExif` untuk `og.jpg`, cek chunk `EXIF` RIFF untuk WebP).
    7. **Uji `11.21` (memori 1 GiB mendekati 5 MB) & perilaku lapisan depan `413 Connection: close` (G3, diterima 27 November 2026):** uji langsung route unggah ke `UJI-01` dengan berkas buatan ~4,5 MB dan >5 MB (**tanpa GPS dan tanpa isi pribadi**), lalu catat hasil aktual (tanpa OOM pada ~4,5 MB; status & header `Connection: close` untuk >5 MB). Bila tersedia iPhone/HP lama, catat hasil HEIC & `imageOrientation`; bila tidak, pertahankan **[belum terverifikasi]**.
    8. Di HP, pemilik repo menonaktifkan `UJI-01` lewat tombol **Nonaktifkan** → **Ya, nonaktifkan**. Foto `UJI-01` **tidak dihapus** (tetap privat dan sudah tanpa GPS).
  - **Pemeriksaan sesudahnya:**
    - `curl /kamar/UJI-01` → 404; `curl /foto/UJI-01/<photoId>/large.webp` tanpa cookie → 404.
    - Foto asli terverifikasi `hasGps: true`; ketiga objek bucket terverifikasi tanpa EXIF/GPS, ukuran sesuai batas, tampil tegak; multipart di Node 24.16.0 bekerja.
    - `UJI-01` berstatus `Tidak aktif` di panel dan tidak tampil di katalog.
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** `UJI-01` tetap berstatus draf/tidak aktif sehingga tidak pernah tampil di katalog publik. Bila ditemukan EXIF/GPS tertinggal di objek bucket, segera berhenti, laporkan sebagai kegagalan kritis, dan jangan lanjut ke demo UMKM sebelum diperbaiki di kode. Tidak ada perintah hapus yang dijalankan asisten.

- [x] **Task A8 — Uji HP kesegaran data lintas instans (`17.6`), katalog publik, WhatsApp, `sendBeacon`, QR 192 px, peta OSM, pratinjau WhatsApp, dan pantau memori 1 GiB** *(R5.3, R5.4, R5.5, `project-foundation` 17.6, `public-catalog` R3.8, R4.8, R5.7, `room-dashboard`, `popular-rooms`, G4; catatan revisi 30 November 2026: sejak `public-catalog` Task 14 peta memakai sematan Google Maps resmi `KOST_MAPS_EMBED_URL` & tautan `KOST_MAPS_URL`, bukan OSM; hasil `17.6` dicatat jujur `lulus sebagian` dengan 1 instans; grafik memori `1 GiB` terkonfirmasi pemilik repo di Console stabil pada 15–20% normal / puncak ~35% tanpa tanda kebocoran, sedangkan 11 entri `MaxListenersExceededWarning` di `[PassThrough]` tetap dicatat untuk dipantau)*
  - **Pelaksana:** **Pemilik repo sendiri** (pengujian di HP & pemeriksaan grafik Cloud Run Metrics di Console); asisten (dengan persetujuan tertulis per perintah) untuk pemeriksaan `curl` & `gcloud logging read`.
  - **Titik berhenti:** Berhenti dan laporkan bila perubahan `CONTOH-01` tidak langsung tampil tanpa build ulang, bila klik sesi pengelola ikut terhitung di `Paling banyak ditanyakan`, atau bila log Cloud Run memuat cookie, token, email, nomor HP pribadi, atau secret.
  - **Langkah dan perintah lengkap (PowerShell):**
    1. **Kesegaran data & lintas instans (`17.6`, `8d`, `room-dashboard`):**
       - Pemilik repo mencatat nilai awal `CONTOH-01`, mengubah harga ke `775000` dan status ke nilai lain di HP, lalu memeriksa `/`, `/kamar/CONTOH-01`, `/pengelola` (dashboard), dan:
         ```powershell
         curl.exe -sS -A "WhatsApp/2" "https://kost-web-<nomor proyek>.asia-southeast2.run.app/kamar/CONTOH-01"
         ```
       - Lakukan beberapa permintaan serentak ke `/kamar/CONTOH-01` untuk memicu hingga 2 instans, lalu kembalikan harga `CONTOH-01` ke `750000` dan status ke nilai awal, dan periksa `instanceId` di log:
         ```powershell
         gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=kost-web AND httpRequest.requestUrl:/kamar/CONTOH-01" --limit 30 --project kost-umik-susi --format="table(timestamp,labels.instanceId,httpRequest.status)"
         ```
    2. **Katalog publik di HP (pemilik repo):**
       - Pindai QR Code 192 px di katalog `/` dan di `/kamar/CONTOH-01` dengan kamera HP (`public-catalog` R4.8) → membuka URL publik benar tanpa login.
       - Bagikan tautan `/` dan `/kamar/CONTOH-01` ke percakapan WhatsApp sendiri (tunggu kotak pratinjau muncul sebelum kirim) → judul, harga, dan foto sampul tampil; tangkapan layar bersih dari nomor/nama kontak.
       - Bila `WHATSAPP_NUMBER` UMKM sudah terpasang: uji tombol WhatsApp di `/kamar/...` & tautan **Tanya pengelola** di `/` (`public-catalog` R3.8); amati `sendBeacon` saat berpindah ke WhatsApp: klik dari browser HP tanpa sesi menambah angka di **Paling banyak ditanyakan**, klik saat sesi pengelola aktif tidak menambah angka. (Bila `WHATSAPP_NUMBER` masih kosong, pastikan tombol tersembunyi sesuai R3.6/R3.9 dan catat R3.8 menunggu data UMKM.)
       - Uji alamat teks, ketuk **Tampilkan peta** (embed OpenStreetMap & atribusi `© kontributor OpenStreetMap` terlihat, tidak ada request OSM sebelum diketuk), dan tautan Google Maps (`public-catalog` R5.7 bila data UMKM sudah terpasang; bila masih contoh, catat jujur).
    3. **Pemantauan memori 1 GiB, `.next/server/route-cache/`, dan kebersihan log (`2.11`, R5.5):**
       - Pemilik repo mengecek grafik *Container Memory Utilization* untuk `kost-web` di Cloud Run Console (catat tren memori dan ada/tidaknya lonjakan atau `MaxListenersExceededWarning`).
       - Periksa log `kost-web` untuk memastikan tidak ada cookie, token, email, nomor HP pribadi, atau secret:
         ```powershell
         gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=kost-web" --limit 100 --project kost-umik-susi --format="table(timestamp,severity,textPayload)" > "F:\kost-scratch\gcp-deploy\web-logs-stage-a.txt"
         ```
  - **Pemeriksaan sesudahnya:**
    - `CONTOH-01` langsung memperbarui di `/`, `/kamar/CONTOH-01`, `og:description`, dan `/pengelola`; jumlah `instanceId` yang terlibat dicatat jujur (`lulus` bila >1 instans terbukti, `lulus sebagian` bila Cloud Run hanya menyalakan 1 instans).
    - QR 192 px, pratinjau WhatsApp, peta OSM, dan (bila env UMKM siap) WhatsApp + `sendBeacon` bekerja di HP 360 px.
    - Grafik memori stabil dalam batas 1 GiB dan log bebas PII/secret.
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Tidak ada deploy di A8; bila `CONTOH-01` tertinggal di harga uji, kembalikan ke `750000` dari panel. Bila ditemukan kebocoran PII/secret di log atau masalah memori, hentikan sebelum demo UMKM dan perbaiki kode lebih dulu.

- [ ] **Task A9 — Pembuatan akun pengelola UMKM, pembaruan env UMKM, pemasukan kamar asli, dan penonaktifan `CONTOH-01`** *(R1.4, R2.4, R3.3, R6.5, Jawaban 1–4, G8)*
  - **Status:** Ditunda atas keputusan pemilik repo, 30 November 2026, sampai presentasi akhir atau serah terima.
  *(Dijalankan sesudah UMKM menyerahkan nomor WhatsApp `62...`, alamat resmi, titik peta, email pengelola, dan data/foto kamar asli.)*
  - **Pelaksana:** **Pemilik repo sendiri** (pembuatan akun pengelola UMKM, pemasukan kamar asli bersama pengelola, penonaktifan `CONTOH-01`); pembaruan env `kost-web` dengan persetujuan tertulis pemilik repo (atau oleh pemilik repo sendiri).
  - **Titik berhenti:**
    1. Berhenti sebelum `create-admin` untuk memastikan `GOOGLE_APPLICATION_CREDENTIALS` kosong dan `web\.env.local` tidak ada; email pengelola tidak pernah ditulis ke repo atau log.
    2. Berhenti sebelum `CONTOH-01` dinonaktifkan sampai minimal kamar asli UMKM sudah tersimpan dan terverifikasi (Jawaban 4).
  - **Perintah lengkap (PowerShell):**
    ```powershell
    # 1. Buat akun pengelola UMKM (dijalankan pemilik repo sendiri; muat env dari web-env-stage-a.yaml tanpa emulator)
    if ($env:GOOGLE_APPLICATION_CREDENTIALS) { throw "GOOGLE_APPLICATION_CREDENTIALS terisi" }
    if (Test-Path "web\.env.local") { throw "web\.env.local masih ada" }
    npm --prefix web run create-admin

    # 2. (Bila WHATSAPP_NUMBER, KOST_ADDRESS, KOST_MAP_LAT, KOST_MAP_LNG baru tersedia sekarang)
    # Perbarui F:\kost-scratch\gcp-deploy\web-env-stage-a.yaml lalu jalankan (dengan persetujuan pemilik repo):
    gcloud run services update kost-web --region asia-southeast2 --service-account kost-web@kost-umik-susi.iam.gserviceaccount.com --memory 1Gi --max-instances 2 --env-vars-file "F:\kost-scratch\gcp-deploy\web-env-stage-a.yaml" --project kost-umik-susi --quiet
    ```
    3. Pengelola membuka email atur kata sandi di HP, menetapkan kata sandi sendiri, masuk di `/pengelola/masuk`, memasukkan kamar asli Kost Umik Susi dan fotonya (tanpa penghuni/barang pribadi/dokumen), lalu menandai kamar asli terverifikasi.
    4. Setelah kamar asli tampil benar di katalog, pemilik repo/pengelola menonaktifkan `CONTOH-01` dari panel (Jawaban 4). Akun pemilik repo tetap dipertahankan untuk pengujian dan nasibnya diputuskan saat serah terima (Jawaban 3).
  - **Pemeriksaan sesudahnya:**
    - Pengelola bisa masuk di HP dengan akunnya sendiri; katalog publik menampilkan kamar asli, tombol WhatsApp (`62...`), alamat, dan peta resmi; `CONTOH-01` tidak lagi tampil di katalog.
    - `gcloud run services describe kost-web` memastikan tidak ada variabel emulator, SA tetap `kost-web`, `1Gi`, `maxScale: 2`; catat ada/tidaknya crash `0xC0000409` saat `create-admin`.
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Bila `gcloud run services update` gagal atau env salah, alihkan trafik kembali ke revisi sebelumnya lewat `gcloud run services update-traffic kost-web --region asia-southeast2 --to-revisions "<revisi-sebelumnya>=100" --project kost-umik-susi`. Bila `CONTOH-01` perlu ditampilkan sementara lagi, gunakan tombol **Aktifkan kembali** di panel (tidak dihapus).

- [ ] **Task A10 — Demo bersama PIC/pengelola UMKM dan pengisian `[alamat situs]` resmi di `docs/panduan-pengelola.md`** *(R6.2, R6.4, R6.5, Jawaban 10, G6)*
  - **Status:** Ditunda atas keputusan pemilik repo, 30 November 2026, sampai presentasi akhir atau serah terima.
  - **Pelaksana:** **Pemilik repo sendiri** (memandu demo bersama PIC UMKM memakai `docs/panduan-pengelola.md` dan mencatat waktu, bantuan yang dibutuhkan, serta masukan PIC); asisten (sesudah izin pemilik repo) mengganti `[alamat situs]` di `docs/panduan-pengelola.md` dan memperbarui `web/tests/manager-guide.test.ts` sesuai G6 dalam satu commit.
  - **Titik berhenti:** Tunggu konfirmasi pemilik repo bahwa URL resmi siap ditulis di repo sebelum mengubah `docs/panduan-pengelola.md` dan `web/tests/manager-guide.test.ts`.
  - **Perintah lengkap (lokal saja, tanpa perintah GCP):**
    - Perbarui seluruh `[alamat situs]` di `docs/panduan-pengelola.md` dengan URL resmi `https://kost-web-<nomor proyek>.asia-southeast2.run.app`, serta perbarui `web/tests/manager-guide.test.ts` (G6) agar mengizinkan hanya URL resmi tersebut sambil tetap menolak URL asing, email, nomor HP, dan `Rp600`.
    - Karena menyentuh `web/`, wajib lulus gerbang penuh: `npx tsc --noEmit`, `npm run lint`, `npm run test:all`, dan `npm run test:e2e` di `F:\github repo\capstone-asah\web` (log di `F:\kost-scratch\`).
  - **Pemeriksaan sesudahnya:** Semua test unit, emulator, dan e2e lulus; catatan demo PIC UMKM terpisah rapi dari hasil uji internal tim.
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Tidak ada perubahan GCP; bila test penjaga gagal, perbaiki pola URL di `web/tests/manager-guide.test.ts` sebelum commit.

- [ ] **Task A11 — Tulis laporan bukti Tahap A, perbarui berkas bukti spec 1–4, dan perbarui `docs/STATUS.md`** *(R6.1, R6.2, R6.3, R6.4, G7)*
  - **Pelaksana:** Asisten (penulisan dokumen hanya dari bukti eksekusi nyata yang sudah terjadi + verifikasi penjaga lokal).
  - **Titik berhenti:** Pastikan tidak ada kriteria Tahap B (atau kriteria UMKM yang belum diuji) yang ditandai `lulus`; pastikan tidak ada email, kata sandi, nomor proyek, nama bucket, string API key, atau data pribadi di dokumen maupun tangkapan layar.
  - **Perintah lengkap (lokal saja):**
    - Tulis `docs/testing/gcp-deployment.md` (Bagian A: Tahap A, dan Bagian C: Demo UMKM bila sudah terlaksana; Bagian B dicatat `belum diuji — menunggu spec 11`).
    - Perbarui status kriteria yang benar-benar terbukti pada `docs/testing/project-foundation-bukti.md`, `docs/testing/admin-auth.md`, `docs/testing/room-management.md`, dan `docs/testing/public-catalog.md`.
    - Perbarui `docs/STATUS.md` (≤ 80 baris).
    - Jalankan gerbang penjaga: `npm test` di `web` (mencakup `evidence-map.test.ts`, `repo-secrets.test.ts`, `manager-guide.test.ts`) dan `ml/.venv/Scripts/pytest.exe -v` (log di `F:\kost-scratch\`).
  - **Pemeriksaan sesudahnya:** Seluruh test penjaga lulus, `git status` bersih setelah commit.
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Bila `evidence-map.test.ts` atau `repo-secrets.test.ts` melaporkan temuan, perbaiki rujukan atau samarkan nilai sebelum commit.

---

## Tahap B — Deploy Layanan Privat `kost-ml`, Vertex AI Gemini, TTL Kuota Chat, dan Integrasi Chatbot

> **GERBANG PENGUNCI TAHAP B (Jawaban 9):** Seluruh Task B1–B10 **TERKUNCI** sampai:
> 1. Task 8–9 spec 8 (`chatbot-question-dataset`) selesai (pembagian final `split_status: final`, `ready_for_spec_10: true`);
> 2. Spec 10 (`question-classification`) disetujui dan artefak model klasifikasi final berada di `ml/artifacts/`;
> 3. Spec 11 (`model-service-chatbot`) disetujui dan seluruh implementasi + test (dengan Gemini tiruan) lulus;
> 4. Pemilik repo memberi persetujuan eksplisit untuk memulai eksekusi Tahap B.

- [x] **Task B1 — Pemeriksaan awal wajib Tahap B, gerbang lokal `ml` & `web`, dan daftar unggahan `ml/`** *(R1.1, R1.2, R4.2)*
  - **Pelaksana:** Asisten dengan persetujuan tertulis per perintah spesifik (atau pemilik repo sendiri).
  - **Titik berhenti:** Berhenti bila gerbang pengunci Tahap B belum lengkap, pemeriksaan awal (R1.1) gagal, `ml/artifacts/` kosong/belum final, `pytest` atau gerbang `web` gagal, atau `gcloud meta list-files-for-upload .` di `ml` memuat `.env`, `.venv`, atau berkas kunci.
  - **Perintah lengkap (PowerShell):**
    ```powershell
    if ($env:GOOGLE_APPLICATION_CREDENTIALS) { "BERHENTI: GOOGLE_APPLICATION_CREDENTIALS terisi." } else { "Kosong. Boleh lanjut." }
    gcloud config list
    (Get-Content "$env:APPDATA\gcloud\application_default_credentials.json" | ConvertFrom-Json).type
    git rev-parse HEAD
    git rev-parse origin/main
    git status --short

    # Gerbang lokal ml dan web (log ke F:\kost-scratch\)
    # ml/.venv/Scripts/pytest.exe -v
    # web: npx tsc --noEmit, npm run lint, npm run test:all, npm run test:e2e

    # Periksa daftar unggahan Cloud Build dari folder ml (hanya baca lokal)
    Push-Location "F:\github repo\capstone-asah\ml"
    gcloud meta list-files-for-upload .
    Pop-Location
    ```
  - **Pemeriksaan sesudahnya:** Pemeriksaan awal lulus, `ml/artifacts/` final tercantum pada daftar unggahan, tidak ada `.env`, `.venv`, `requirements-dev.txt`, `tests/`, `*.pem`, atau `*key.json` pada daftar unggahan `ml/`, dan seluruh test lulus.
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Tidak ada perubahan GCP; perbaiki `ml/.gcloudignore`, artefak, atau test lokal sebelum melanjutkan.

- [x] **Task B2 — Aktifkan Vertex AI API, buat service account `kost-ml`, dan binding peran minimum Vertex AI** *(R1.3, R1.4, R1.5, R4.1, `project-foundation` 20.8)*
  - **Pelaksana:**
    - `gcloud services enable aiplatform.googleapis.com`, `gcloud iam service-accounts create kost-ml`, dan `gcloud iam roles describe roles/aiplatform.user`: asisten dengan persetujuan tertulis per perintah spesifik (atau pemilik repo sendiri).
    - **Binding IAM tingkat proyek (`gcloud projects add-iam-policy-binding`): WAJIB dijalankan pemilik repo sendiri.**
  - **Titik berhenti:**
    1. Berhenti sebelum `enable` dan `service-accounts create`.
    2. Berhenti sesudah `roles describe roles/aiplatform.user` untuk memastikan izinnya minimum & sesuai sebelum pemilik repo menjalankan binding IAM.
  - **Perintah lengkap (PowerShell):**
    ```powershell
    # 1. Aktifkan Vertex AI API (asisten dengan persetujuan per perintah, atau pemilik repo)
    gcloud services enable aiplatform.googleapis.com --project kost-umik-susi

    # 2. Buat service account kost-ml (asisten dengan persetujuan per perintah, atau pemilik repo)
    gcloud iam service-accounts create kost-ml --display-name="kost-ml" --project kost-umik-susi

    # 3. Inspeksi isi peran roles/aiplatform.user sebelum binding (baca saja)
    gcloud iam roles describe roles/aiplatform.user

    # 4. WAJIB DIJALANKAN PEMILIK REPO SENDIRI (binding IAM tingkat proyek):
    gcloud projects add-iam-policy-binding kost-umik-susi --member="serviceAccount:kost-ml@kost-umik-susi.iam.gserviceaccount.com" --role=roles/aiplatform.user --condition=None
    ```
  - **Pemeriksaan sesudahnya:**
    ```powershell
    gcloud services list --enabled --project kost-umik-susi --filter="config.name=aiplatform.googleapis.com"
    gcloud iam service-accounts describe kost-ml@kost-umik-susi.iam.gserviceaccount.com --project kost-umik-susi
    gcloud iam service-accounts keys list --iam-account=kost-ml@kost-umik-susi.iam.gserviceaccount.com --managed-by=user --project kost-umik-susi
    gcloud projects get-iam-policy kost-umik-susi --flatten="bindings[].members" --filter="bindings.members:serviceAccount:kost-ml@kost-umik-susi.iam.gserviceaccount.com" --format="table(bindings.role)"
    ```
    Lulus bila: `aiplatform.googleapis.com` aktif, `kost-ml` ada, 0 kunci buatan pengguna, dan peran proyek `kost-ml` hanya `roles/aiplatform.user` (tanpa `roles/datastore.user`, tanpa `roles/storage.*`, tanpa `roles/firebaseauth.*`).
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Bila muncul error izin saat `describe`/`binding`, berhenti dan lapor tanpa menebak peran tambahan dan tanpa menghapus SA.

- [x] **Task B3 — Aktifkan kebijakan TTL Firestore pada `chatVisitorQuotas.expiresAt`** *(R1.4, R2.6, Jawaban 5)*
  - **Pelaksana:** **Pemilik repo sendiri** (karena TTL menghapus dokumen kadaluarsa secara otomatis).
  - **Titik berhenti:** Cek sintaks lewat `--help` lebih dulu karena flag CLI bertanda **[belum terverifikasi]**; pastikan nama collection group tepat `chatVisitorQuotas` dan field tepat `expiresAt`.
  - **Perintah lengkap (PowerShell — dijalankan pemilik repo sendiri):**
    ```powershell
    # 1. Pastikan flag exact dari versi gcloud terpasang
    gcloud firestore fields ttls update --help

    # 2. Aktifkan TTL pada chatVisitorQuotas.expiresAt [belum terverifikasi — sesuaikan jika --help berbeda]
    gcloud firestore fields ttls update expiresAt --collection-group=chatVisitorQuotas --enable-ttl --project kost-umik-susi
    ```
  - **Pemeriksaan sesudahnya:**
    ```powershell
    gcloud firestore fields ttls list --project kost-umik-susi
    ```
    Lulus bila field `expiresAt` pada `chatVisitorQuotas` tercantum berstatus `CREATING` atau `ACTIVE` dan koleksi `rooms` maupun `whatsappClickDays` tidak memiliki kebijakan TTL.
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Pemilik repo menonaktifkan TTL dengan:
    ```powershell
    gcloud firestore fields ttls update expiresAt --collection-group=chatVisitorQuotas --disable-ttl --project kost-umik-susi
    ```

- [x] **Task B4 — Susun berkas env `kost-ml` dan deploy layanan privat `kost-ml` lewat Cloud Build ke Cloud Run** *(R1.3, R4.2, R4.3, `project-foundation` 2.9, 20.1, 20.2, 20.4, 20.5, T7, Jawaban 8, G1)*
  - **Pelaksana:** Asisten menulis `F:\kost-scratch\gcp-deploy\ml-env-stage-b.yaml` (`GOOGLE_CLOUD_PROJECT=kost-umik-susi`, `GOOGLE_CLOUD_LOCATION=<VERTEX_REGION>`, `GEMINI_MODEL=<GEMINI_MODEL>`, `GEMINI_TIMEOUT_SECONDS=10` — nilai region & model sesuai keputusan Andi di spec 11); perintah `gcloud run deploy` dijalankan asisten **hanya setelah persetujuan tertulis pemilik repo** (atau pemilik repo sendiri).
  - **Titik berhenti:**
    1. Tampilkan daftar nama variabel di `ml-env-stage-b.yaml` dan pastikan tidak ada `PORT`, kunci rahasia, atau variabel emulator.
    2. Berhenti tepat sebelum `gcloud run deploy kost-ml` dan tunggu persetujuan tertulis pemilik repo.
  - **Perintah lengkap (PowerShell):**
    ```powershell
    Push-Location "F:\github repo\capstone-asah\ml"
    gcloud run deploy kost-ml --source . --region asia-southeast2 --service-account kost-ml@kost-umik-susi.iam.gserviceaccount.com --no-allow-unauthenticated --max-instances 2 --env-vars-file "F:\kost-scratch\gcp-deploy\ml-env-stage-b.yaml" --project kost-umik-susi --quiet
    Pop-Location
    ```
  - **Pemeriksaan sesudahnya:**
    ```powershell
    gcloud builds list --limit 1 --project kost-umik-susi --format="table(id,status,createTime)"
    gcloud builds log "<BUILD_ID>" --project kost-umik-susi > "F:\kost-scratch\gcp-deploy\build-ml-stage-b.log"
    gcloud run services describe kost-ml --region asia-southeast2 --project kost-umik-susi --format="yaml(status.url,status.latestReadyRevisionName,status.traffic,spec.template.metadata.annotations,spec.template.spec.serviceAccountName)"
    gcloud run services get-iam-policy kost-ml --region asia-southeast2 --project kost-umik-susi
    ```
    Lulus bila: build `SUCCESS` (`python:3.12.16-slim-trixie`, hanya `requirements.txt`, `artifacts/` ikut, tanpa `.env`/`.venv`); `serviceAccountName` = `kost-ml`, `maxScale: 2`; `get-iam-policy` **tidak** memuat `allUsers`; URL `kost-ml` dicatat di scratchpad untuk Task B7.
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Pada deploy perdana, `kost-web` belum memuat `ML_BASE_URL` sehingga katalog publik tidak terdampak. Pada deploy revisi lanjutan, kembalikan trafik ke revisi sebelumnya (dengan persetujuan pemilik repo):
    ```powershell
    gcloud run services update-traffic kost-ml --region asia-southeast2 --to-revisions "<revisi-ml-sebelumnya>=100" --project kost-umik-susi
    ```

- [x] **Task B5 — Beri `roles/run.invoker` pada `kost-ml` khusus untuk SA `kost-web` dan uji penolakan tanpa ID token** *(R1.4, R4.3, `project-foundation` 4.7, 19.8)*
  - **Pelaksana:** **Binding IAM layanan wajib dijalankan pemilik repo sendiri**; pemeriksaan `get-iam-policy` dan uji `curl` tanpa token dijalankan asisten dengan persetujuan tertulis per perintah spesifik (atau pemilik repo sendiri).
  - **Titik berhenti:** Berhenti dan laporkan segera bila ada satu pun endpoint `kost-ml` yang menjawab 200 tanpa header `Authorization` (atau bila `allUsers` muncul di `get-iam-policy`).
  - **Perintah lengkap (PowerShell):**
    ```powershell
    # 1. WAJIB DIJALANKAN PEMILIK REPO SENDIRI:
    gcloud run services add-iam-policy-binding kost-ml --region asia-southeast2 --member="serviceAccount:kost-web@kost-umik-susi.iam.gserviceaccount.com" --role=roles/run.invoker --project kost-umik-susi

    # 2. Verifikasi kebijakan IAM kost-ml (hanya baca)
    gcloud run services get-iam-policy kost-ml --region asia-southeast2 --project kost-umik-susi

    # 3. Uji penolakan tanpa ID token (4.7 dan 19.8)
    curl.exe -sS -i "https://kost-ml-<nomor proyek>.asia-southeast2.run.app/health"
    curl.exe -sS -i "https://kost-ml-<nomor proyek>.asia-southeast2.run.app/docs"
    curl.exe -sS -i -X POST -H "Content-Type: application/json" -d "{}" "https://kost-ml-<nomor proyek>.asia-southeast2.run.app/classify"
    curl.exe -sS -i -X POST -H "Content-Type: application/json" -d "{}" "https://kost-ml-<nomor proyek>.asia-southeast2.run.app/chat"
    ```
  - **Pemeriksaan sesudahnya:** `get-iam-policy` hanya memuat `serviceAccount:kost-web@kost-umik-susi.iam.gserviceaccount.com` pada `roles/run.invoker` (tanpa `allUsers`); keempat permintaan `curl` tanpa token ditolak Cloud Run IAM dengan status `401` atau `403` (catat kode status aktualnya).
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Bila `allUsers` ternyata terpasang atau endpoint terbuka, jangan pasang `ML_BASE_URL` di `kost-web` dan segera laporkan ke pemilik repo untuk koreksi kebijakan IAM.

- [x] **Task B6 — Buktikan `uvicorn` berjalan sebagai PID 1 dan berhenti rapi saat menerima `SIGTERM`** *(R4.4, `project-foundation/design.md` Risks, G5; catatan 1 Desember 2026: PID 1 terbukti dari `Started server process [1]`, sedangkan `SIGTERM` scale-to-zero belum muncul karena uji HP baru berakhir ~6 menit sebelumnya dan dicatat `lulus sebagian`)*
  - **Pelaksana:** Asisten dengan persetujuan tertulis per perintah spesifik (atau pemilik repo sendiri).
  - **Titik berhenti:** Amati log setelah satu instans `kost-ml` skala turun ke 0 (sesudah masa diam) atau sesudah pergantian revisi `kost-ml`.
  - **Perintah lengkap (PowerShell):**
    ```powershell
    gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=kost-ml" --limit 100 --project kost-umik-susi --format="table(timestamp,severity,textPayload)" > "F:\kost-scratch\gcp-deploy\ml-logs-sigterm.txt"
    ```
  - **Pemeriksaan sesudahnya:** Log menampilkan pesan penghentian rapi uvicorn (`Shutting down` / `Waiting for application shutdown` / `Application shutdown complete` / `Finished server process`) setelah sinyal `SIGTERM` dari Cloud Run tanpa timeout paksa (`SIGKILL`).
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Perintah baca-saja. Bila `uvicorn` dihentikan paksa, catat sebagai temuan pada `ml/Dockerfile` `CMD` dan laporkan sebelum lanjut.

- [x] **Task B7 — Pasang `ML_BASE_URL` & `ML_TIMEOUT_SECONDS` dan deploy `kost-web` Tahap B (dengan widget chat spec 11)** *(R1.3, R3.2, R3.3, R3.5, R4.5, G1)*
  - **Pelaksana:** Asisten menyusun `F:\kost-scratch\gcp-deploy\web-env-stage-b.yaml` (sama dengan Tahap A ditambah `ML_BASE_URL=https://kost-ml-<nomor proyek>.asia-southeast2.run.app` dan `ML_TIMEOUT_SECONDS=15`); `gcloud run deploy` dijalankan asisten **hanya setelah persetujuan tertulis pemilik repo** (atau pemilik repo sendiri).
  - **Titik berhenti:** Catat nama revisi Tahap A yang sedang melayani 100% trafik sebagai target rollback; tampilkan daftar nama variabel `web-env-stage-b.yaml`; tunggu persetujuan tertulis sebelum deploy.
  - **Perintah lengkap (PowerShell):**
    ```powershell
    Push-Location "F:\github repo\capstone-asah\web"
    gcloud run deploy kost-web --source . --region asia-southeast2 --service-account kost-web@kost-umik-susi.iam.gserviceaccount.com --memory 1Gi --max-instances 2 --env-vars-file "F:\kost-scratch\gcp-deploy\web-env-stage-b.yaml" --project kost-umik-susi --quiet
    Pop-Location
    ```
  - **Pemeriksaan sesudahnya:** Sama dengan pemeriksaan pasca-deploy Task A4 (`builds log`, `describe`, `get-iam-policy`, `/health`, `/`, `/pengelola` → 307, `logging read` 0 `ConfigError`) ditambah memastikan `ML_BASE_URL` dan `ML_TIMEOUT_SECONDS` terpasang di revisi baru.
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Setelah persetujuan pemilik repo, alihkan 100% trafik `kost-web` kembali ke revisi Tahap A:
    ```powershell
    gcloud run services update-traffic kost-web --region asia-southeast2 --to-revisions "<revisi-tahap-a>=100" --project kost-umik-susi
    ```

- [x] **Task B8 — Uji nyata ID token (`14.13`), pemanasan dingin `POST /api/chat/warmup` (`14.14`, T52), panggilan Gemini sungguhan di Vertex AI, pengukuran T14 (`14.17`), dan fallback timeout (`14.15`)** *(R4.5, R4.6, `project-foundation` 14.13–14.15, 14.17, T14, T52, T63, `model-service-chatbot` R3.7; catatan 1 Desember 2026: `14.13`, `14.17`, dan `T63` lulus nyata, `14.14` lulus sebagian pada instans hangat, `14.15` timeout paksa Vertex AI tetap `belum diuji`)*
  - **Pelaksana:** **Persetujuan tertulis eksplisit pemilik repo wajib sebelum panggilan Gemini sungguhan (berbiaya Vertex AI)**; perintah `curl` dan `gcloud logging read` dijalankan asisten dengan persetujuan per perintah (atau pemilik repo sendiri).
  - **Titik berhenti:**
    1. Berhenti sebelum memicu panggilan Gemini sungguhan pertama dan minta persetujuan eksplisit pemilik repo.
    2. Jika muncul error izin Vertex AI atau model tidak tersedia di `GOOGLE_CLOUD_LOCATION` (T63), segera berhenti dan laporkan tanpa menebak peran atau mengganti model diam-diam.
  - **Perintah lengkap (PowerShell):**
    ```powershell
    # 1. Uji warmup saat kost-ml dalam keadaan dingin (0 instans) — 14.14 & T52
    # Pastikan kost-ml idle 0 instans, lalu kirim warmup:
    curl.exe -sS -i -X POST -H "Origin: https://kost-web-<nomor proyek>.asia-southeast2.run.app" "https://kost-web-<nomor proyek>.asia-southeast2.run.app/api/chat/warmup"

    # 2. Cek log kost-ml untuk memastikan Cloud Run menyelesaikan startup meski warmup selesai dalam 3 detik
    gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=kost-ml" --limit 30 --project kost-umik-susi --format="table(timestamp,severity,httpRequest.latency,textPayload)"

    # 3. Uji panggilan chat berbasis fakta lewat kost-web -> ID token -> kost-ml -> Vertex AI Gemini (14.13, 14.17, T14, T63)
    # Catat total durasi dari klien dan durasi di log kost-ml & kost-web (tanpa mencatat isi pesan pengguna ke log server)
    curl.exe -sS -i -w "\ntotal_time=%{time_total}s\n" -X POST -H "Content-Type: application/json" -H "Origin: https://kost-web-<nomor proyek>.asia-southeast2.run.app" -d "{\"message\":\"Kamar apa saja yang tersedia saat ini?\"}" "https://kost-web-<nomor proyek>.asia-southeast2.run.app/api/chat"

    # 4. Bandingkan hasil pengukuran cold start kost-ml & waktu jawab Gemini terhadap batas bawaan (15 dtk / 10 dtk)
    # 5. Verifikasi fallback timeout berjenjang (14.15) sesuai hasil pengukuran & rancangan spec 11
    ```
  - **Pemeriksaan sesudahnya:**
    - `POST /api/chat/warmup` menjawab `204` dengan `Cache-Control: no-store`; perilaku startup dingin `kost-ml` sesudah 3 detik tercatat dari log.
    - `POST /api/chat` menghasilkan jawaban berbasis fakta kamar terverifikasi (membuktikan ID token `14.13` dan ketersediaan `GEMINI_MODEL` di `GOOGLE_CLOUD_LOCATION` `T63`).
    - Durasi cold start `kost-ml` dan waktu jawab Gemini dicatat angkanya untuk menentukan apakah `ML_TIMEOUT_SECONDS=15` dan `GEMINI_TIMEOUT_SECONDS=10` final atau perlu disesuaikan atas persetujuan pemilik repo (`14.17`, T14).
    - Fallback `14.15` terverifikasi dan log `kost-web` maupun `kost-ml` bebas isi pesan pengguna, cookie, token, atau kredensial.
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Bila integrasi gagal atau biaya/error Vertex AI tak terduga, alihkan trafik `kost-web` kembali ke revisi Tahap A (`gcloud run services update-traffic kost-web --region asia-southeast2 --to-revisions "<revisi-tahap-a>=100" --project kost-umik-susi`, dengan persetujuan pemilik repo) sehingga katalog publik kembali beroperasi penuh tanpa chatbot.

- [x] **Task B9 — Uji widget chat di HP 360 px dan ketahanan katalog** *(R4.6, R5.5, `CLAUDE.md` bagian 7)*
  - **Pelaksana:** **Pemilik repo sendiri** di HP 360 px; asisten (dengan persetujuan per perintah) untuk memeriksa kebersihan log Cloud Run sesudahnya.
  - **Titik berhenti:** Berhenti dan laporkan bila chatbot mengarang harga/fasilitas/status/booking, membuka data pengelola, gagal menjaga tampilan 360 px tanpa gulir mendatar, atau menulis isi pesan pengguna ke log.
  - **Langkah dan perintah lengkap:**
    1. Di HP 360 px, pemilik repo membuka widget chat pada halaman publik dan menguji: pertanyaan fakta kamar, pertanyaan ambigu (mendapat klarifikasi), kategori `house_rules` & `out_of_scope` (mendapat FAQ statis & arahan ke pengelola), penghitung karakter Unicode (T48), dan batas kuota pesan.
    2. Pastikan katalog, detail kamar, tombol WhatsApp, dan panel pengelola tetap berjalan normal.
    3. Periksa log kedua layanan bebas PII/isi pesan/cookie/secret:
       ```powershell
       gcloud logging read "resource.type=cloud_run_revision AND (resource.labels.service_name=kost-web OR resource.labels.service_name=kost-ml)" --limit 100 --project kost-umik-susi --format="table(timestamp,resource.labels.service_name,severity,textPayload)" > "F:\kost-scratch\gcp-deploy\all-logs-stage-b.txt"
       ```
  - **Pemeriksaan sesudahnya:** Semua alur widget chat berjalan benar di 360 px; log bersih dari isi pesan pengguna, cookie, token, email, dan secret.
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Bila ditemukan jawaban melenceng atau kebocoran log, rollback trafik `kost-web` ke revisi Tahap A (dengan persetujuan pemilik repo) tanpa menghapus revisi mana pun.

- [x] **Task B10 — Lengkapi laporan bukti Tahap B, perbarui berkas bukti, jalankan penjaga repo, dan perbarui `docs/STATUS.md`** *(R6.1, R6.3, R6.4, G7)*
  - **Pelaksana:** Asisten (penulisan dokumen hanya dari bukti aktual + gerbang uji lokal).
  - **Titik berhenti:** Pastikan setiap angka pengukuran (T14, T52) dan status kriteria di `docs/testing/project-foundation-bukti.md` sesuai 100% dengan bukti nyata, tanpa angka perkiraan.
  - **Perintah lengkap (lokal saja):**
    - Lengkapi `docs/testing/gcp-deployment.md` (Bagian B: Tahap B).
    - Perbarui kriteria `[nyata]` Tahap B (`4.7`, `14.13`, `14.14`, `14.15`, `14.17`, `19.8`, `20.1–20.5`, `20.8`) pada `docs/testing/project-foundation-bukti.md`.
    - Perbarui `docs/STATUS.md` (≤ 80 baris).
    - Jalankan `npm test` di `web` (termasuk `evidence-map.test.ts`, `repo-secrets.test.ts`, `manager-guide.test.ts`) dan `ml/.venv/Scripts/pytest.exe -v` (log di `F:\kost-scratch\`).
  - **Pemeriksaan sesudahnya:** Seluruh penjaga repo dan `pytest` lulus, `git status` bersih setelah commit.
  - **Cara kembali bila gagal (tanpa menghapus apa pun):** Perbaiki rujukan bukti atau temuan pemindai rahasia sebelum commit.
