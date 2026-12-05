# Deploy pratinjau `kost-web` (23 November 2026)

> **Untuk siapa:** pemilik repo dan Claude.
>
> **Kegunaan:** mencoba panel pengelola dan halaman kamar di HP lewat Cloud Run sebelum `public-catalog`. Ini deploy pratinjau di luar spec `gcp-deployment`, atas permintaan pemilik repo, 23 November 2026.
>
> **Status:** disetujui pemilik repo, 23 November 2026 ("setuju rencana"), dengan tambahan yang sudah dimasukkan ke berkas ini: 2h, laporan Console di langkah 4, aturan berhenti di langkah 3, 8f dipertahankan, dan bagian "Risiko". Tahap 2 berjalan bertahap. Langkah 1 dan 2 dikerjakan lebih dulu. Langkah 5 baru dimulai setelah pemilik repo melaporkan binding di langkah 3 sudah dijalankan. Hasilnya dicatat di `docs/testing/deploy-pratinjau.md`, hanya dengan bukti dari eksekusi nyata.
>
> **Dihentikan** pemilik repo, 23 November 2026, sesudah langkah 6 dan 8a.1. Status akhirnya ada di `docs/testing/deploy-pratinjau.md`.

## Aturan tahap 2

- **Urutan.** Perintah dijalankan satu per satu, sesuai urutan berkas ini.
- **Tiga titik henti.** Claude berhenti, menampilkan perintah lengkapnya, lalu menunggu "lanjut" tepat sebelum:
  - deploy (langkah 5);
  - `create-admin` (langkah 6);
  - `migrate-facilities` (langkah 7).

  Pengalihan trafik ke revisi lama (langkah 9) juga menunggu "lanjut".
- **Bila ada yang tidak sesuai.** Claude berhenti dan melapor bila sebuah perintah gagal atau hasil pemeriksaannya tidak sesuai dengan yang tertulis di sini.
- **Tetap dilarang:**
  - perintah yang menghapus apa pun;
  - perintah yang mengubah billing;
  - perintah yang memberi izin IAM. Binding IAM dijalankan pemilik repo sendiri (langkah 3).
- **Menulis perintah.** Perintah gcloud ditulis langsung sebagai `gcloud ...`, tanpa path lengkap atau pembungkus, supaya aturan deny di `.claude/settings.json` cocok. gcloud dijalankan dari PowerShell.
- **Yang tidak ditulis di repo:** API key web, nama bucket, nomor proyek, email, dan kata sandi. Di berkas ini nilainya ditulis `<bucket>`, `<nomor proyek>`, dan `<email pemilik>`. ID proyek `kost-umik-susi` sudah tercatat di `docs/keputusan.md`.
- **Berkas sementara.** Berkas berisi nilai (`deploy-env.yaml`, `running-env.yaml`, salinan objek foto) disimpan di scratchpad sesi, tidak pernah di repo.

Variabel PowerShell untuk tahap 2:

```powershell
$PROJECT = "kost-umik-susi"
$REGION  = "asia-southeast2"
$SA      = "kost-web@kost-umik-susi.iam.gserviceaccount.com"
$BUCKET  = "<bucket>"   # diisi dari STORAGE_BUCKET revisi yang berjalan (langkah 5a)
```

## 1. Pemeriksaan awal

Semua perintah di bagian ini hanya membaca berkas atau konfigurasi di PC, tanpa menghubungi proyek.

| No | Perintah | Lulus bila |
| --- | --- | --- |
| 1a | `if ($env:GOOGLE_APPLICATION_CREDENTIALS) { "BERHENTI: GOOGLE_APPLICATION_CREDENTIALS terisi." } else { "Kosong. Boleh lanjut." }` | "Kosong. Boleh lanjut." |
| 1b | `gcloud config list` | `project = kost-umik-susi`, dan `account` berisi akun pemilik proyek. Email tidak dicatat. |
| 1c | `(Get-Content "$env:APPDATA\gcloud\application_default_credentials.json" \| ConvertFrom-Json).type` | `authorized_user`. Hanya field `type` yang dicetak; isi berkas tidak pernah dicetak. |
| 1d | Isi `.claude/settings.json` dibaca dan dicocokkan dengan daftar pola di `docs/keputusan.md`, baris "Perintah gcloud dan firebase di proyek sungguhan" | Semua pola ada, dalam bentuk `Bash(...)` dan `PowerShell(...)`. |
| 1e | `gcloud projects add-iam-policy-binding --help` | Ditolak harness karena aturan deny. Ini bukti aturan itu aktif; `--help` tidak mengubah apa pun walaupun lolos. |
| 1f | `gcloud --version`, `node --version`, `git rev-parse HEAD`, `git status --short` | Versi dicatat. Working tree bersih, dan `HEAD` sama dengan `origin/main`. |
| 1g | `Test-Path web\.env.local` | `False`. Bila berkas itu ada, skrip admin memuat variabel emulator darinya lalu berhenti, atau memakai nilai yang tidak dimaksud. Berkas itu tidak diubah Claude; pemilik repo yang memindahkannya. |
| 1h | `gcloud meta list-files-for-upload .` (dari folder `web`) | Tidak ada `.env*` selain `.env.example`, `node_modules`, `.next`, `*.pem`, atau `*key.json`. |
| 1i | lint, tsc, `npm run test:all`, dan `npm run test:e2e` di `web`, dengan log di scratchpad | Semua lulus pada commit yang akan di-deploy. |

## 2. Pemeriksaan izin, hanya membaca

| No | Perintah | Yang diharapkan |
| --- | --- | --- |
| 2a | `gcloud iam service-accounts describe $SA --project $PROJECT` | Service account ada dan aktif. |
| 2b | `gcloud projects get-iam-policy $PROJECT --flatten="bindings[].members" --filter="bindings.members:serviceAccount:$SA" --format="table(bindings.role)"` | Ada `roles/datastore.user` (baca dan tulis Firestore, Q3 task 23). |
| 2c | `gcloud storage buckets get-iam-policy "gs://$BUCKET"` | `roles/storage.objectUser` dengan anggota `serviceAccount:$SA` (baca dan tulis bucket foto). |
| 2d | `gcloud iam roles describe roles/firebaseauth.admin` | Daftar `includedPermissions` memuat ketiga izin di tabel di bawah. |
| 2e | `gcloud services list --enabled --project $PROJECT --filter="config.name=identitytoolkit.googleapis.com"` | `identitytoolkit.googleapis.com` tercantum. |
| 2f | `gcloud iam service-accounts keys list --iam-account=$SA --managed-by=user --project $PROJECT` | Kosong: tidak ada kunci buatan pengguna. |
| 2g | `gcloud run services get-iam-policy kost-web --region $REGION --project $PROJECT` | `allUsers` dengan `roles/run.invoker`, dipasang saat deploy task 23. |
| 2h | `gcloud services api-keys list --project $PROJECT --format="yaml(displayName,restrictions)"` | Pembatasan setiap kunci terbaca. Untuk kunci web: daftar referrer memuat URL `run.app` layanan, atau kunci itu tanpa pembatasan referrer; daftar API, bila ada, memuat Identity Toolkit. |

Aturan 2h:

- `list` tidak mengembalikan string kunci; string kunci hanya keluar lewat `get-key-string`, yang tidak dipakai. `name` tidak dicetak, karena memuat nomor proyek. Bila sebuah keluaran ternyata memuat string kunci, keluaran itu tidak disalin ke catatan.
- Yang dicatat: nama tampilan kunci, jenis pembatasan, dan daftar referrer serta API, dengan nomor proyek disamarkan. Kunci web dikenali dari nama tampilan atau dari pembatasannya, tanpa membandingkan string kunci.
- Bila perintah ditolak karena API `apikeys.googleapis.com` belum aktif, berhenti dan laporkan. API itu tidak diaktifkan tanpa persetujuan pemilik repo.

Izin Firebase Authentication yang dibutuhkan `kost-web`, dari kode:

| Panggilan Admin SDK | Letak | Untuk | Izin **[belum terverifikasi]** |
| --- | --- | --- | --- |
| `createSessionCookie` | `web/lib/server/auth.ts:69` | Masuk: membuat cookie sesi | `firebaseauth.users.createSession` |
| `verifySessionCookie(…, true)` | `web/lib/server/auth.ts:97` | Setiap halaman dan aksi panel: memeriksa sesi dan pencabutan | `firebaseauth.users.get` |
| `revokeRefreshTokens` | `web/lib/server/auth.ts:137` | Keluar: mencabut sesi | `firebaseauth.users.update` |

Perkiraan sebelum diperiksa: Firestore dan bucket sudah cukup sejak task 23, sedangkan peran Firebase Authentication belum ada. `docs/setup-gcp.md` langkah 10 sengaja menundanya, dan `project-foundation` design menandainya **[belum terverifikasi]**. Pemeriksaan 2b sampai 2g menentukan daftar izin yang benar-benar kurang. Daftar itu dicatat di hasil sebelum langkah 3.

Pengirim email atur kata sandi tidak butuh izin service account. Masuk dan lupa kata sandi di browser memakai SDK Firebase dengan `FIREBASE_WEB_API_KEY` (`web/lib/firebase-client.ts`), dan `create-admin` memakai Identity Toolkit dari PC dengan API key yang sama.

## 3. Binding IAM yang kurang (dijalankan pemilik repo sendiri)

Bila 2b sampai 2d membuktikan peran Firebase Authentication belum ada, pemilik repo menjalankan perintah ini sendiri, dengan awalan `!` di Claude Code atau di jendela PowerShell sendiri:

```powershell
gcloud projects add-iam-policy-binding kost-umik-susi --member="serviceAccount:kost-web@kost-umik-susi.iam.gserviceaccount.com" --role=roles/firebaseauth.admin --condition=None
```

- Claude tidak menjalankannya. Perintah ini kena aturan deny, dan memberi izin IAM tetap dilarang bagi Claude.
- `roles/firebaseauth.admin` dipilih karena perannya memuat ketiga izin di atas (diperiksa di 2d). Diterima pemilik repo untuk MVP, 23 November 2026. Peran itu lebih luas dari yang dipakai kode (lihat "Risiko").
- **Bila sesudah binding muncul error izin lain,** misalnya dari `serviceusage`, berhenti dan laporkan error itu apa adanya. Peran tambahan tidak ditebak.
- Bila 2b atau 2c ternyata kurang, binding untuk kekurangan itu ditulis lengkap di catatan hasil, untuk dijalankan pemilik repo juga. Bentuk binding bucket ada di `docs/setup-gcp.md` langkah 10.
- Sesudah binding, 2b diulang dan hasilnya dicatat.

## 4. Di Console (pemilik repo)

**Firebase Console, Authentication:**

- Penyedia **Email/Password** aktif. "Email link (passwordless sign-in)" tidak perlu.
- **Pendaftaran pengguna mati.** Di tab Settings, bagian "User actions", centang "Enable create (sign-up)" dilepas. Nama dan letak persisnya **[belum terverifikasi]**.
- **Opsional:** template email "Password reset" diubah ke bahasa Indonesia. Ini prasyarat `admin-auth` 3.8 (Jawaban 2). Tanpa itu, 3.8 dicatat lulus sebagian.

**Google Cloud Console, APIs & Services:**

- **Identity Toolkit API** aktif (juga diperiksa di 2e).
- **Credentials, API key web** (kunci yang nilainya sama dengan `FIREBASE_WEB_API_KEY`):
  - **Bila ada pembatasan "Website" (HTTP referrer),** kedua URL layanan harus masuk:
    - `https://kost-web-<nomor proyek>.asia-southeast2.run.app/*` (URL `PUBLIC_BASE_URL`);
    - URL bentuk lama `https://kost-web-<hash>-et.a.run.app/*`, bila halaman masuk juga dibuka lewat URL itu.
  - **Bila ada pembatasan API,** Identity Toolkit API harus termasuk.
  - **Catatan untuk `create-admin`.** Skrip itu mengirim email atur kata sandi dari PC lewat `accounts:sendOobCode` dengan API key yang sama, tanpa header referrer (`web/scripts/create-admin.ts:97`).
    - Dengan pembatasan referrer, kiriman itu mungkin ditolak **[belum terverifikasi]**.
    - Bila ditolak, akun dan claim admin tetap terpasang, dan skrip mencetak "Akun dan claim admin sudah ada, tetapi email atur kata sandi gagal dikirim."
    - Jalan keluarnya: "Lupa kata sandi" di `/pengelola/masuk` dari HP, yang berjalan di browser dengan referrer layanan. Apakah Firebase mengirim email itu untuk akun yang belum punya kata sandi **[belum terverifikasi]**.
    - Pembatasan tidak dilonggarkan demi skrip ini tanpa keputusan pemilik repo.

Pemilik repo melaporkan keadaan setiap butir. Laporan itu dicatat apa adanya.

**Laporan pemilik repo, 23 November 2026:**

- Email/Password aktif.
- "Enable create (sign-up)" sudah dimatikan.
- Template email reset sudah diubah ke bahasa Indonesia.
- Authorized domains berisi `localhost`, `kost-umik-susi.firebaseapp.com`, dan `kost-umik-susi.web.app`. Domain `run.app` tidak ada, dan tidak ditambahkan.
- Pembatasan API key web belum dilaporkan. Claude memeriksanya sendiri lewat 2h, hanya membaca.

**Temuan: authorized domains tanpa `run.app` sudah cukup.** Pemilik repo memeriksa kode, dan Claude mencocokkannya:

- **Lupa kata sandi:** `sendPasswordResetEmail(clientAuth(config), email)` di `web/lib/firebase-client.ts:90` dipanggil tanpa `actionCodeSettings` atau `continueUrl`. Komentar di baris 84 menyebut tautannya memakai halaman Firebase sendiri.
- **`create-admin`:** body ke `accounts:sendOobCode` hanya `{ requestType: "PASSWORD_RESET", email }`, tanpa `continueUrl` (`web/scripts/create-admin.ts:105`).
- **Pencarian:** `continueUrl` dan `actionCodeSettings` dicari di `web/app`, `web/lib`, `web/components`, dan `web/scripts`. Satu-satunya hasil adalah komentar itu.

Jadi tautan di email menuju halaman tindakan Firebase di domain `FIREBASE_AUTH_DOMAIN`, bukan ke `run.app`. Masuk dengan email dan kata sandi juga tidak memakai pengalihan. Buktinya di langkah 6 dan 8a.3.

## 5. Deploy `kost-web`

### 5a. Nilai dari revisi yang berjalan (hanya membaca)

```powershell
gcloud run services describe kost-web --region $REGION --project $PROJECT --format="yaml(spec.template.spec.containers[0].env)" > <scratchpad>\running-env.yaml
gcloud run services describe kost-web --region $REGION --project $PROJECT --format="value(status.latestReadyRevisionName,status.traffic)"
```

- Keluaran pertama langsung masuk ke berkas di scratchpad. Ke layar hanya dicetak nama variabelnya.
- Yang diharapkan, dari catatan task 23 (`docs/testing/project-foundation.md`, "Langkah d" dan "Langkah e"):
  - revisi `kost-web-00001-kl2` melayani 100 persen trafik;
  - variabel layanan hanya enam variabel wajib, tanpa variabel emulator;
  - `KOST_ADDRESS` berisi "Surabaya (alamat contoh)";
  - `KOST_MAP_LAT` dan `KOST_MAP_LNG` tidak ada.

  Nilai alamat dan titik peta yang sebenarnya dari `describe` dilaporkan ke pemilik repo sebelum 5c.

### 5b. Berkas variabel

Claude menulis `<scratchpad>\deploy-env.yaml` dengan alat Write. Nilainya berasal dari tabel ini:

| Variabel | Nilai | Asal |
| --- | --- | --- |
| `PUBLIC_BASE_URL` | URL `https://kost-web-<nomor proyek>.asia-southeast2.run.app` | Revisi yang berjalan |
| `GOOGLE_CLOUD_PROJECT` | `kost-umik-susi` | Revisi yang berjalan |
| `FIREBASE_WEB_API_KEY` | Pengenal publik aplikasi web Firebase | Revisi yang berjalan (asalnya `firebase apps:sdkconfig`, `docs/setup-gcp.md` langkah 11) |
| `FIREBASE_AUTH_DOMAIN` | Domain auth aplikasi web Firebase | Revisi yang berjalan |
| `STORAGE_BUCKET` | `<bucket>` | Revisi yang berjalan |
| `KOST_ADDRESS` | Sama dengan revisi yang berjalan | Revisi yang berjalan; menurut catatan "Surabaya (alamat contoh)" |
| `KOST_MAP_LAT`, `KOST_MAP_LNG` | Tidak dipasang, bila revisi yang berjalan juga tidak memasangnya | Revisi yang berjalan |
| `WHATSAPP_NUMBER` | Tidak dipasang (kosong). Nomor asli belum ada. `read()` di `web/lib/server/config.ts` memperlakukan nilai kosong sama dengan tidak ada. | Keputusan pemilik repo, 23 November 2026 |
| `ML_BASE_URL`, `ML_TIMEOUT_SECONDS` | Tidak dipasang. `kost-ml` belum di-deploy, jadi chatbot memakai jawaban cadangan tanpa mencoba sambungan. | `kost-ml` belum ada |
| `PORT` | Tidak ditulis; diisi Cloud Run | Cloud Run |
| `GOOGLE_SITE_VERIFICATION` | Opsional. Token verifikasi tag HTML Google Search Console (pengenal publik, pola `^[A-Za-z0-9_-]{10,100}$`). Tidak dipasang sampai pemilik repo mendaftarkan situs di Search Console; bila diisi, halaman `/` memuat tag meta verifikasi. | Keputusan pemilik repo, 5 Desember 2026 (spec `catalog-reach` R8) |
| `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`, `FIREBASE_STORAGE_EMULATOR_HOST` | Tidak pernah dipasang | `CLAUDE.md` bagian 11 |

Sebelum 5c, berkas itu diperiksa:

- nama variabelnya sama dengan tabel (variabel opsional seperti `GOOGLE_SITE_VERIFICATION` boleh tidak ada);
- tidak ada variabel emulator;
- tidak ada nilai dari `web/.env.example`.

### 5c. Perintah deploy (menunggu "lanjut")

Dari folder `web`:

```powershell
gcloud run deploy kost-web --source . --region asia-southeast2 --service-account kost-web@kost-umik-susi.iam.gserviceaccount.com --memory 1Gi --max-instances 2 --env-vars-file <scratchpad>\deploy-env.yaml --project kost-umik-susi --quiet
```

- **`--source .`:** Cloud Build membangun image dari `web/Dockerfile`. Unggahan dibatasi `web/.gcloudignore`. Build berjalan dengan service account build yang sama seperti task 23.
- **`--service-account`:** `kost-web`, tidak pernah service account compute bawaan.
- **`--max-instances 2` dan `--memory 1Gi`:** sama dengan task 23.
- **`--env-vars-file`:** mengganti seluruh variabel layanan dengan isi berkas itu, jadi tidak ada variabel lama yang tertinggal.
- **Tanpa `--allow-unauthenticated`.** Layanan sudah boleh dibuka umum sejak task 23 (2g). Flag itu menulis kebijakan IAM layanan, dan memberi izin IAM dilarang bagi Claude. Untuk layanan yang sudah ada, deploy tanpa flag itu tidak mengubah kebijakannya **[belum terverifikasi]**. Ini dibuktikan di 5d.

### 5d. Sesudah deploy

| No | Pemeriksaan | Lulus bila |
| --- | --- | --- |
| 5d-1 | Keluaran deploy | Kode keluar 0. Nama revisi baru dicatat. Revisi itu melayani 100 persen trafik. |
| 5d-2 | `gcloud builds list --limit 1 --project $PROJECT` dan `gcloud builds log <ID>` | Build SUCCESS, dengan baris `sharp ok`. |
| 5d-3 | `gcloud run services describe kost-web --region $REGION --project $PROJECT` | Service account `kost-web`, memori 1Gi, `maxScale` 2, dan nama variabel sama dengan 5b. |
| 5d-4 | `gcloud run services get-iam-policy kost-web --region $REGION --project $PROJECT` | Sama dengan 2g. |
| 5d-5 | `curl` ke `/health` | 200 `application/json`, `service` `kost-web`. |
| 5d-6 | `curl` ke `/kamar/CONTOH-01` | 200, dengan "Rp750.000 per bulan" dan label simulasi. |
| 5d-7 | `curl` ke `/pengelola` tanpa cookie | Dialihkan ke `/pengelola/masuk`. |
| 5d-8 | `gcloud logging read` untuk revisi baru, hanya baca | Tidak ada `ConfigError` atau error saat mulai. |

## 6. `npm run create-admin` ke proyek sungguhan (menunggu "lanjut")

- **Variabel.** Sebuah skrip PowerShell di scratchpad memasang nilai dari `deploy-env.yaml` untuk proses itu saja. Skrip itu memastikan tidak ada variabel emulator dan `GOOGLE_APPLICATION_CREDENTIALS` kosong. Kredensialnya ADC pemilik proyek (`authorized_user`, 1c).
- **Email.** `<email pemilik>` diberikan pemilik repo di percakapan saat langkah ini. Email itu dikirim ke skrip lewat stdin bersama jawaban "ya", karena skrip tidak menerima argumen. Email tidak ditulis di repo, di catatan uji, atau di berkas log.
- **Perintah, dari akar repo:**

  ```powershell
  npm --prefix web run create-admin
  ```

- **Keluaran yang diharapkan:**
  - "Menulis ke proyek Firebase sungguhan: kost-umik-susi.";
  - akun baru dibuat tanpa kata sandi, atau "Akun sudah ada";
  - "Claim admin dipasang.";
  - "Email atur kata sandi dikirim ke alamat itu."
- **Bila email gagal dikirim,** lihat catatan pembatasan API key di langkah 4.
- **Lalu pemilik repo** membuka email itu dari HP, mengatur kata sandi, lalu masuk di `/pengelola/masuk` (`project-foundation` 10.9). Kata sandi tidak pernah diketik di percakapan.

## 7. `npm run migrate-facilities` sesudah deploy (menunggu "lanjut", dua kali)

Dokumen kamar yang ada ditulis sebelum fasilitas baku. CONTOH-01 dibuat di task 23 dengan teks "Kasur", "Lemari", dan "Meja belajar". Revisi baru membaca dokumen lama tanpa error (K9), tetapi form ubah meminta fasilitasnya disimpan ulang (K15). Karena itu migrasi dijalankan sesudah deploy dan sebelum uji di HP. Variabelnya sama dengan langkah 6.

1. **Run pertama, setelah "lanjut" pertama.** `npm --prefix web run migrate-facilities`, dijawab "tidak". Skrip mencetak rencana per kamar lalu batal tanpa menulis apa pun. Yang diharapkan untuk CONTOH-01: `bed`, `wardrobe`, `desk`, dan fasilitas lainnya kosong.
2. **Rencana itu ditampilkan** ke pemilik repo apa adanya.
3. **Run kedua, setelah "lanjut" kedua.** Perintah yang sama, dijawab "ya". Hanya `facilities`, `otherFacilities`, dan `updatedAt` yang berubah.
4. **Run ketiga,** dijawab "tidak". Semua kamar dilewati, karena sudah berbentuk baru.
5. **Pemeriksaan:** `curl` ke `/kamar/CONTOH-01` tetap menampilkan fasilitas "Kasur, Lemari, Meja belajar".

Dengan langkah ini, `room-management` R11.7 dijalankan di deploy pratinjau, bukan di `gcp-deployment`, atas keputusan pemilik repo, 23 November 2026.

## 8. Daftar uji di HP

Dijalankan pemilik repo di HP lewat `PUBLIC_BASE_URL`. Claude memeriksa dari PC dengan `curl` dan perintah gcloud yang hanya membaca. Tangkapan layar boleh disimpan di `docs/testing/deploy-pratinjau/`, setelah diperiksa tidak memuat email, nomor telepon, nama kontak, atau lokasi.

### 8a. Masuk, lupa kata sandi, keluar

1. **Masuk** di `/pengelola/masuk` dengan kata sandi dari langkah 6. Hasil: halaman panel.
2. **Keluar.** Hasil: kembali ke halaman masuk. Membuka `/pengelola` lagi dialihkan ke halaman masuk.
3. **Lupa kata sandi** di halaman masuk. Hasil: email tiba, kata sandi baru diatur dari tautan, lalu masuk dengan kata sandi baru berhasil.

### 8b. Kamar UJI-01 sebagai draf

1. **Buat kamar.** Kamar, lalu Tambah kamar:
   - kode `UJI-01`;
   - nama "Kamar uji, bukan kamar kost";
   - tipe "Uji";
   - harga 800000, tidak pernah 600000;
   - letak dan AC bebas.
2. **Simpan.** Hasil: halaman ubah UJI-01, berstatus draf.
3. **Jangan verifikasi.** UJI-01 tidak pernah ditandai terverifikasi.
4. **Periksa dari PC.** `curl` ke `/kamar/UJI-01` tanpa cookie harus 404, karena draf tidak tampil.

UJI-01 adalah data uji, bukan data usaha. Kamar ini tidak pernah tampil di katalog dan dinonaktifkan di 8e.

### 8c. Foto asli dari kamera HP, tanpa GPS

1. **Pemotretan.** Pemilik repo memotret dengan kamera HP dan lokasi kamera menyala. Objeknya tanpa orang, tanpa dokumen, dan tanpa data pribadi, misalnya dinding atau meja.
2. **Pemeriksaan awal** (supaya uji "tanpa GPS" tidak lulus kosong):
   1. Pemilik repo menyalin berkas asli ke PC lewat kabel, ke folder di luar repo. Jangan lewat WhatsApp, yang membuang EXIF.
   2. Claude memeriksanya dengan `rawExif` dari `web/tests/fixtures/exif-reader.ts`, lewat skrip di scratchpad. Yang dicetak hanya `hasExif`, `orientation`, `hasGps`, dan ukuran berkas, tanpa koordinat.
   3. Lulus bila `hasGps` bernilai `true`. Bila `false`, uji berhenti dan foto lain dipakai.
   4. Pemilik repo menghapus salinan di PC sendiri. Berkas itu tidak pernah masuk repo.
3. **Unggah.** Di halaman ubah UJI-01, unggah foto yang sama dari galeri HP. Hasil: "Foto tersimpan.", dan foto tampil tegak.
4. **Periksa objek di bucket** (hanya membaca):

   ```powershell
   gcloud storage ls "gs://$BUCKET/rooms/UJI-01/**"
   gcloud storage cp "gs://$BUCKET/rooms/UJI-01/<photoId>/*" <scratchpad>\uji-01\
   ```

   Ketiga objek, `thumb.webp`, `large.webp`, dan `og.jpg`, harus:
   - tanpa EXIF dan tanpa GPS: `rawExif` untuk `og.jpg`, dan pencarian chunk `EXIF` di RIFF untuk kedua WebP, seperti test `room-management` task 13;
   - dalam batas ukuran: `thumb` paling besar 480, `large` 1280, dan `og` 1200 × 630;
   - tegak: `large.webp` dilihat langsung dan dibandingkan dengan tampilan di HP.

   Salinan objek di scratchpad tidak di-commit.
5. **Foto draf tidak terbuka.** `curl` ke `/foto/UJI-01/<photoId>/large.webp` tanpa cookie harus 404.

Browser memperkecil foto sebelum dikirim (K5), jadi uji ini membuktikan seluruh jalur dari kamera ke bucket, bukan pembuangan EXIF oleh `sharp` saja. Pembuangan EXIF di server sudah diuji di emulator.

### 8d. CONTOH-01 berubah langsung

1. **Catat nilai awal** CONTOH-01 dari panel: harga, status, dan waktu status. Label "Data simulasi" harus tampil.
2. **Ubah harga** ke 775000 lalu simpan. Lalu `/kamar/CONTOH-01` di HP dan lewat `curl`, tanpa build atau deploy ulang, harus menampilkan "Rp775.000 per bulan" di halaman dan di `og:description`.
3. **Ubah status** ke nilai lain lalu simpan. Panel harus menampilkan status baru dengan waktu WIB baru, dan sumber status tetap Simulasi.

   **Batas:** halaman publik `/kamar/CONTOH-01` belum menampilkan status kamar. Bagian itu milik `public-catalog`. Jadi perubahan status diperiksa di panel, bukan di halaman publik.
4. **Kembalikan** harga ke 750000 dan status ke nilai awal. Halaman publik harus menampilkan Rp750.000 lagi. Waktu status ikut berubah ke waktu pengembalian.

### 8e. Penutup

1. **Nonaktifkan UJI-01** lewat tombol "Nonaktifkan", konfirmasi di dialog. Panel harus menampilkan "Tidak aktif".
2. **Foto UJI-01 tidak dihapus,** karena menghapus apa pun dilarang dalam rencana ini. Foto itu tetap privat dan sudah tanpa GPS. Pemilik repo boleh menghapusnya lewat panel nanti.
3. **Keluar** dari panel.

### 8f. Pemeriksaan tambahan (disetujui pemilik repo, 23 November 2026)

Keduanya hanya GET dengan `curl` dari PC:

- **8.14:** `/pengelola` dengan cookie `__session` palsu harus dialihkan ke halaman masuk.
- **5.8:** `https://storage.googleapis.com/<bucket>/rooms/CONTOH-01/<photoId>/og.jpg` tanpa kredensial harus 401 atau 403.

### Kriteria [nyata] yang ikut terbukti bila semua lulus

| Kriteria | Bukti di rencana ini | Status yang diharapkan |
| --- | --- | --- |
| `project-foundation` 10.9 | Langkah 6 dan 8a.1 | lulus |
| `project-foundation` 20.8 | Langkah 5d, 8a, 8b, 8c, 8d: Firestore dan bucket dibaca dan ditulis, token diverifikasi, cookie sesi dibuat, tanpa berkas kunci | lulus sebagian (`kost-ml` dan Gemini belum ada); peran Firebase Authentication terjawab |
| `admin-auth` 3.8 | Langkah 8a.3 | lulus bila template email sudah bahasa Indonesia, lulus sebagian bila belum |
| `room-management` R11.7 | Langkah 7 | lulus, dijalankan di deploy pratinjau atas keputusan pemilik repo |
| Butir foto kamera HP di daftar `gcp-deployment` (`docs/testing/project-foundation-bukti.md`) | Langkah 8c | lulus |
| Penguraian multipart di Node.js 24.16.0 (`docs/keputusan.md`, "Versi Node.js penguraian multipart") | Langkah 8c.3 | lulus untuk satu foto dari HP |
| `project-foundation` 8.14 dan 5.8 | Langkah 8f | 8.14 lulus sebagian (cookie palsu saja), 5.8 lulus |

Yang tidak terbukti dengan rencana ini:

- **8.15 dan `admin-auth` 5.4:** pengaturan pendaftaran hanya dilihat di Console. Tidak ada percobaan mendaftar, karena percobaan yang lolos membuat akun yang tidak boleh dihapus Claude.
- **11.21:** foto sudah diperkecil browser sebelum dikirim, jadi olah foto 5 MB di memori 1 GiB tidak teruji.
- **4.7, 14.13, 19.8, dan 17.6:** butuh `kost-ml` atau lebih dari satu instans.
- **HEIC di iPhone dan `imageOrientation` di HP lama:** tetap **[belum terverifikasi]**, kecuali HP uji kebetulan termasuk.

## 9. Kembali ke revisi lama bila ada masalah (menunggu "lanjut")

Tidak ada yang dihapus. Trafik dipindah ke revisi task 23:

```powershell
gcloud run services update-traffic kost-web --region asia-southeast2 --to-revisions kost-web-00001-kl2=100 --project kost-umik-susi
```

- **Revisi baru tetap ada** tanpa trafik, dan bisa dipakai lagi dengan perintah yang sama dan nama revisinya.
- **Pemeriksaan sesudahnya:**
  - `describe` menunjukkan 100 persen trafik ke `kost-web-00001-kl2`;
  - `/health` 200;
  - `/kamar/CONTOH-01` 200.
- **Data tidak dikembalikan.** Revisi lama tidak punya panel.
- **Bila kembali sesudah langkah 7,** revisi lama menyalin `facilities` apa adanya (`toPublicRoom` di commit `ec337fb`). Akibatnya CONTOH-01 menampilkan `bed, wardrobe, desk`, bukan label, di halaman dan di `og:description`. Halaman tidak rusak, tetapi teksnya salah sampai revisi baru dipakai lagi. Bila kembali sebelum langkah 7, akibat itu tidak ada.
- **Masalah lain di tengah tahap 2:** berhenti dan laporkan dulu. Pengalihan trafik bukan langkah otomatis.

## Risiko

- **`roles/firebaseauth.admin` lebih luas dari yang dipakai kode.** Kode `kost-web` hanya membuat cookie sesi, membaca akun saat memeriksa pencabutan, dan mencabut token (tabel di langkah 2). Peran itu juga mengizinkan pengelolaan akun lain di proyek, misalnya membuat atau menghapus akun. Isi persisnya dibaca di 2d. Diterima pemilik repo untuk MVP, 23 November 2026. Penangkalnya ada dua test. `web/tests/cross-service.test.ts` › "finds none in the application" memastikan aplikasi tidak memanggil fungsi pembuat akun atau pemasang claim (10.8). `web/tests/no-sign-up.test.ts` menjaga kode klien. Peran yang lebih sempit, atau peran khusus, ditinjau di spec `gcp-deployment`.
- **Izin lain yang belum diketahui.** Bila deploy atau uji memunculkan error izin selain ketiga izin itu, pekerjaan berhenti dan error itu dilaporkan, tanpa menebak peran tambahan (langkah 3).

## Sesudah tahap 2

- Hasil setiap langkah dicatat di `docs/testing/deploy-pratinjau.md`: perintah (dengan nilai disamarkan), keluaran yang relevan, dan status lulus atau gagal.
- Status kriteria di `docs/testing/project-foundation-bukti.md`, `docs/testing/admin-auth.md`, dan `docs/testing/room-management.md` diperbarui hanya untuk yang benar-benar terbukti.
- `docs/STATUS.md` diperbarui, dengan revisi yang berjalan dan keadaan UJI-01.
