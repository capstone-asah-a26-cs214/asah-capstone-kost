# Setup Google Cloud untuk uji nyata (task 23)

> **Untuk siapa:** pemilik repo. Mulai 18 November 2026, Claude boleh menjalankan perintah di berkas ini dengan pengaman yang tercatat di `docs/keputusan.md`, baris "Perintah gcloud dan firebase di proyek sungguhan". Binding IAM tingkat proyek di langkah 10 dan login interaktif tetap dijalankan pemilik repo sendiri.
>
> **Kegunaan:** memenuhi prasyarat P1 sampai P5 dan Q1 sampai Q6 di `.kiro/specs/project-foundation/tasks.md`. Task 23 tidak dimulai sebelum semuanya dikonfirmasi siap (kriteria 22.8).
>
> **Status perintah:** ditulis 17 November 2026 dan **belum pernah dijalankan**. Perintah di langkah 0 dan langkah 4 sampai 11 dicocokkan dengan halaman referensi resmi gcloud dan firebase CLI pada tanggal itu; yang tidak berhasil dicocokkan diberi tanda **[belum terverifikasi]**. Perintah dasar di langkah 2 dan 3 (`gcloud auth login`, `gcloud auth list`, `gcloud projects create`, `gcloud projects describe`, `gcloud config`), `print-access-token` di langkah 4, dan `get-iam-policy` dengan `--flatten` di langkah 10 tidak dicocokkan pada tanggal itu. Bila sebuah perintah ditolak, jalankan perintah itu dengan `--help` dan ikuti keluarannya; jangan menebak.
>
> **Yang tidak ada di berkas ini:** perintah deploy, pemasangan security rules, berkas kunci service account, Secret Manager, dan variabel emulator. Deploy dan pemasangan rules ada di task 23 dan butuh persetujuan eksplisit.

## Urutan

Label P dan Q mengikuti `tasks.md`. Urutannya mengikuti ketergantungan, jadi tidak sama dengan urutan nomor.

| Langkah | Isi | Bergantung pada |
| --- | --- | --- |
| 0 | Pasang gcloud CLI dan firebase CLI | |
| 1 | Isi variabel | |
| 2 | P5 bagian a: login gcloud | 0 |
| 3 | P1: proyek Google Cloud | 2 |
| 4 | P5 bagian b: Application Default Credentials | 3 |
| 5 | P2: billing | 3 |
| 6 | Q1: API | 5 |
| 7 | P3: budget alert | 5, 6 |
| 8 | P4: Firestore di `asia-southeast2` | 6 |
| 9 | Q2: bucket foto | 6 |
| 10 | Q3: service account `kost-web` | 8, 9 |
| 11 | Q4: Firebase dan dua nilai konfigurasi | 6 |
| 12 | Q5: foto contoh | |
| 13 | Q6: HP dengan WhatsApp | |

Semua perintah ditulis untuk Windows PowerShell. Variabel di langkah 1 hilang bila jendela PowerShell ditutup; isi ulang sebelum melanjutkan di jendela baru.

## Pemeriksaan awal — tanpa berkas kunci

Jalankan di setiap jendela PowerShell, sebelum perintah apa pun ke proyek sungguhan (pemilik repo, 22 November 2026):

```powershell
if ($env:GOOGLE_APPLICATION_CREDENTIALS) { "BERHENTI: GOOGLE_APPLICATION_CREDENTIALS terisi." } else { "Kosong. Boleh lanjut." }
```

Berhasil bila tercetak "Kosong. Boleh lanjut.". Bila tercetak "BERHENTI", jangan menjalankan perintah apa pun ke proyek sungguhan. Variabel itu menunjuk ke sebuah berkas kredensial, biasanya berkas kunci service account, dan Application Default Credentials memakai berkas itu lebih dulu daripada login di langkah 4. Repo ini tidak memakai berkas kunci (`CLAUDE.md` bagian 11 dan 12). Perintah di atas tidak mencetak nilai variabel itu.

Lalu periksa akun dan proyek gcloud (pemilik repo, 22 November 2026):

```powershell
gcloud config list
```

Berhasil bila keluarannya memuat `project = kost-umik-susi` dan `account` berisi akun Google pemilik proyek. Bila proyek atau akunnya berbeda, berhenti dan jangan menjalankan perintah apa pun ke proyek sungguhan; perbaiki dulu dengan pemilik proyek. Perintah ini hanya membaca konfigurasi gcloud di komputer ini dan tidak menghubungi proyek. Email akun tidak ditulis di repo.

## Langkah 0 — Pasang gcloud CLI dan firebase CLI

gcloud CLI, dengan pemasang resmi:

```powershell
(New-Object Net.WebClient).DownloadFile("https://dl.google.com/dl/cloudsdk/channels/rapid/GoogleCloudSDKInstaller.exe", "$env:Temp\GoogleCloudSDKInstaller.exe")
& "$env:Temp\GoogleCloudSDKInstaller.exe"
```

firebase CLI. Butuh Node.js 18 atau lebih baru; di laptop ini sudah ada Node.js 24.

```powershell
npm install -g firebase-tools
```

Periksa, di jendela PowerShell baru:

```powershell
gcloud --version
firebase --version
```

Berhasil bila keduanya mencetak nomor versi, bukan "command not found".

## Langkah 1 — Isi variabel

Ganti setiap `<ISI>` dengan nilai Anda. Nilai ini tidak ditulis di repo.

```powershell
$PROJECT_ID      = "<ISI>"   # ID proyek, unik sedunia, huruf kecil, angka, dan tanda hubung
$BILLING_ACCOUNT = "<ISI>"   # diisi di langkah 5, bentuknya XXXXXX-XXXXXX-XXXXXX
$BUDGET_AMOUNT   = "<ISI>"   # angka diikuti kode mata uang akun billing, misalnya bentuk 100.75USD
$BUCKET          = "<ISI>"   # nama bucket foto, unik sedunia
$REGION          = "asia-southeast2"
$SA              = "kost-web@${PROJECT_ID}.iam.gserviceaccount.com"
```

Periksa:

```powershell
"$PROJECT_ID | $BUCKET | $REGION | $SA"
```

Berhasil bila tidak ada `<ISI>` yang tersisa selain `$BILLING_ACCOUNT` dan `$BUDGET_AMOUNT`, yang diisi nanti.

## Langkah 2 — P5 bagian a: login gcloud

```powershell
gcloud auth login
```

Browser terbuka; masuk dengan akun Google yang akan memiliki proyek.

Periksa:

```powershell
gcloud auth list
```

Berhasil bila akun Anda tercantum dan bertanda aktif.

## Langkah 3 — P1: proyek Google Cloud

Bila proyek belum ada:

```powershell
gcloud projects create $PROJECT_ID --name="Kost Umik Susi"
```

Lalu jadikan proyek bawaan:

```powershell
gcloud config set project $PROJECT_ID
```

Periksa:

```powershell
gcloud projects describe $PROJECT_ID
gcloud config get-value project
```

Berhasil bila perintah pertama menampilkan proyek dengan `lifecycleState: ACTIVE`, dan perintah kedua mencetak ID proyek Anda.

## Langkah 4 — P5 bagian b: Application Default Credentials

Dipakai skrip kamar contoh di task 23, yang berjalan di laptop dengan kredensial Google Anda sendiri.

```powershell
gcloud auth application-default login
gcloud auth application-default set-quota-project $PROJECT_ID
```

Periksa:

```powershell
gcloud auth application-default print-access-token
```

Berhasil bila sebuah token tercetak. Jangan salin token itu ke mana pun.

Catatan:

- Ini kredensial pengguna yang disimpan gcloud di folder konfigurasinya, bukan berkas kunci service account. Letak persisnya di Windows **[belum terverifikasi]**.
- Bila `GOOGLE_APPLICATION_CREDENTIALS` terisi, kredensial dari langkah ini tidak dipakai. Jalankan "Pemeriksaan awal" lebih dulu.
- Jangan menyalin berkas itu ke folder repo.

## Langkah 5 — P2: billing

Lihat akun billing Anda:

```powershell
gcloud billing accounts list
```

Salin `ACCOUNT_ID` akun yang berstatus terbuka, lalu:

```powershell
$BILLING_ACCOUNT = "<ISI>"
gcloud billing projects link $PROJECT_ID --billing-account=$BILLING_ACCOUNT
```

Periksa:

```powershell
gcloud billing projects describe $PROJECT_ID
```

Berhasil bila keluarannya menyebut akun billing itu dan menyatakan billing aktif. Nama field-nya, `billingEnabled: true`, **[belum terverifikasi]**.

Bila `gcloud billing accounts list` kosong, akun billing harus dibuat lebih dulu di konsol Google Cloud. Itu tidak bisa dilakukan dari gcloud.

## Langkah 6 — Q1: API

```powershell
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com firestore.googleapis.com storage.googleapis.com firebase.googleapis.com billingbudgets.googleapis.com
```

Periksa:

```powershell
gcloud services list --enabled
```

Berhasil bila ketujuh nama layanan di atas ada di daftar.

Catatan:

- Perintah `gcloud services enable` dengan beberapa layanan sekaligus sudah dicocokkan. Ketujuh nama layanan itu sendiri **[belum terverifikasi]** dari halaman referensi; bila salah satu ditolak, pesan error menyebut nama yang salah.
- `billingbudgets.googleapis.com` diaktifkan untuk langkah 7. Apakah itu wajib **[belum terverifikasi]**.
- Izin akun build untuk deploy dari sumber di proyek baru **[belum terverifikasi]**. Itu diperiksa di task 23, bukan di sini.

## Langkah 7 — P3: budget alert

Isi jumlah anggaran. Mata uangnya harus sama dengan mata uang akun billing.

```powershell
$BUDGET_AMOUNT = "<ISI>"
gcloud billing budgets create --billing-account=$BILLING_ACCOUNT --display-name="kost-umik-susi" --budget-amount=$BUDGET_AMOUNT --threshold-rule=percent=0.5 --threshold-rule=percent=0.9 --threshold-rule=percent=1.0 --filter-projects="projects/$PROJECT_ID"
```

Periksa:

```powershell
gcloud billing budgets list --billing-account=$BILLING_ACCOUNT
```

Berhasil bila anggaran bernama `kost-umik-susi` tercantum dengan jumlah dan tiga ambang itu.

Catatan: budget alert hanya mengirim pemberitahuan ke pengelola akun billing. Budget alert tidak menghentikan pemakaian saat anggaran terlewati.

## Langkah 8 — P4: Firestore di `asia-southeast2`

Lokasi tidak bisa diubah setelah database dibuat. Periksa nilai `$REGION` sebelum menjalankan.

```powershell
$REGION
gcloud firestore databases create --location=$REGION
```

Tanpa flag lain, perintah itu membuat database `(default)` bertipe Firestore Native.

Periksa:

```powershell
gcloud firestore databases list
gcloud firestore databases describe --database="(default)"
```

Berhasil bila ada satu database `(default)` dengan lokasi `asia-southeast2` dan tipe Firestore Native. Nama field di keluaran, `locationId` dan `type`, **[belum terverifikasi]**.

Security rules:

- Langkah ini tidak memasang rules. Aturan tolak-semua dipasang di task 23, langkah c, setelah Anda menyetujuinya.
- Perilaku bawaan rules untuk database yang dibuat lewat gcloud **[belum terverifikasi]**. Sampai task 23, jangan menulis data ke database ini.
- Rules yang sedang berlaku bisa dilihat di konsol Firebase: Firestore, tab Rules. Itu baru bisa dibuka setelah langkah 11.

## Langkah 9 — Q2: bucket foto

Bucket Cloud Storage biasa, privat, tidak ditautkan ke Firebase Storage.

```powershell
gcloud storage buckets create "gs://$BUCKET" --location=$REGION --uniform-bucket-level-access --public-access-prevention
```

Periksa:

```powershell
gcloud storage buckets describe "gs://$BUCKET"
```

Berhasil bila keluarannya menyebut lokasi `ASIA-SOUTHEAST2`, akses seragam tingkat bucket aktif, dan pencegahan akses publik `enforced`. Nama field di keluaran **[belum terverifikasi]**.

Nama bucket ini menjadi nilai `STORAGE_BUCKET`.

## Langkah 10 — Q3: service account `kost-web`

Buat service account:

```powershell
gcloud iam service-accounts create kost-web --display-name="kost-web"
```

Beri izin baca dan tulis Firestore:

```powershell
gcloud projects add-iam-policy-binding $PROJECT_ID --member="serviceAccount:$SA" --role=roles/datastore.user --condition=None
```

Beri izin simpan, baca, dan hapus objek pada bucket foto saja:

```powershell
gcloud storage buckets add-iam-policy-binding "gs://$BUCKET" --member="serviceAccount:$SA" --role=roles/storage.objectUser
```

Periksa:

```powershell
gcloud iam service-accounts describe $SA
gcloud projects get-iam-policy $PROJECT_ID --flatten="bindings[].members" --filter="bindings.members:serviceAccount:$SA" --format="table(bindings.role)"
gcloud storage buckets get-iam-policy "gs://$BUCKET"
gcloud iam service-accounts keys list --iam-account=$SA --managed-by=user
```

Berhasil bila:

- perintah pertama menampilkan service account itu;
- perintah kedua mencetak `roles/datastore.user`;
- perintah ketiga memuat `roles/storage.objectUser` dengan anggota service account itu;
- perintah keempat **tidak mencetak kunci apa pun**. Jangan pernah membuat kunci untuk service account ini.

Yang sengaja belum diberikan: `roles/run.invoker` pada `kost-ml` dan peran Firebase Authentication. Keduanya baru dibutuhkan di spec 12.

## Langkah 11 — Q4: Firebase dan dua nilai konfigurasi

`kost-web` menolak mulai bila `FIREBASE_WEB_API_KEY` atau `FIREBASE_AUTH_DOMAIN` kosong (kriteria 2.2), walaupun login belum dipakai di task 23.

Masuk ke firebase CLI, lalu tambahkan Firebase ke proyek:

```powershell
firebase login
firebase projects:addfirebase $PROJECT_ID
```

Buat aplikasi web:

```powershell
firebase apps:create WEB "kost-web" --project $PROJECT_ID
```

Lihat ID aplikasinya, lalu ambil konfigurasinya. Ganti `<APP_ID>` dengan ID dari perintah pertama.

```powershell
firebase apps:list WEB --project $PROJECT_ID
firebase apps:sdkconfig WEB <APP_ID> --project $PROJECT_ID
```

Periksa:

```powershell
firebase projects:list
```

Berhasil bila proyek Anda tercantum di `firebase projects:list`, dan `apps:sdkconfig` mencetak konfigurasi yang memuat `apiKey` dan `authDomain`.

- `apiKey` menjadi nilai `FIREBASE_WEB_API_KEY`.
- `authDomain` menjadi nilai `FIREBASE_AUTH_DOMAIN`.

Catatan:

- Nama keenam perintah firebase di atas sudah dicocokkan. Bentuk argumen `projects:addfirebase`, `apps:create`, dan `apps:list`, serta nama field keluaran `apps:sdkconfig`, **[belum terverifikasi]**. Bila ditolak, jalankan `firebase help apps:create` (atau nama perintah lainnya).
- Kedua nilai itu pengenal publik, bukan kunci rahasia. Simpan di catatan Anda dan berikan saat task 23; nilainya dipasang sebagai variabel layanan Cloud Run dan di `web/.env` lokal, yang tidak ikut ke repo.
- Metode masuk email dan kata sandi tidak diaktifkan di sini. Itu baru dibutuhkan di spec 12.
- Pembatasan kunci web dan kuotanya belum diatur di sini; itu tercatat sebagai risiko di `design.md` dan dikerjakan di spec 12.

## Langkah 12 — Q5: foto contoh

Tidak ada perintah gcloud. Siapkan satu foto untuk kamar contoh simulasi:

- foto yang boleh dipakai (`CLAUDE.md` bagian 8: hanya foto yang diizinkan);
- JPEG, PNG, atau WebP, paling besar 5 MB;
- disimpan di luar folder repo, supaya tidak ikut ter-commit.

Periksa ukurannya, dengan path foto Anda:

```powershell
(Get-Item "<ISI>").Length / 1MB
```

Berhasil bila angkanya 5 atau kurang.

Catatan 19 November 2026: Q5 dipenuhi gambar buatan `data/simulated/foto-contoh.jpg` di repo, bukan foto di luar repo (keputusan pemilik repo, `docs/keputusan.md` baris "Q5: foto contoh").

## Langkah 13 — Q6: HP dengan WhatsApp

Tidak ada perintah. Yang dibutuhkan:

- satu HP dengan WhatsApp dan sambungan internet;
- satu percakapan untuk menempel tautan, sebaiknya percakapan dengan nomor sendiri, supaya tangkapan layar tidak memuat nama kontak, nomor telepon, atau isi percakapan orang lain (kriteria 22.7).

## Setelah semua langkah

Konfirmasi ke Claude bahwa P1 sampai P5 dan Q1 sampai Q6 siap. Task 23 baru dimulai setelah itu, dan deploy tetap menunggu persetujuan eksplisit Anda.

- [ ] P1 proyek (langkah 3)
- [ ] P2 billing (langkah 5)
- [ ] P3 budget alert (langkah 7)
- [ ] P4 Firestore di `asia-southeast2` (langkah 8)
- [ ] P5 login gcloud dan Application Default Credentials (langkah 2 dan 4)
- [ ] Q1 API (langkah 6)
- [ ] Q2 bucket foto (langkah 9)
- [ ] Q3 service account `kost-web`, tanpa kunci (langkah 10)
- [ ] Q4 nilai `FIREBASE_WEB_API_KEY` dan `FIREBASE_AUTH_DOMAIN` (langkah 11)
- [ ] Q5 foto contoh (langkah 12)
- [ ] Q6 HP dengan WhatsApp (langkah 13)

Yang dibutuhkan task 23 dari Anda saat itu: ID proyek, nama bucket, dua nilai Firebase, dan path foto contoh. Semuanya diberikan lewat percakapan atau `web/.env`, tidak ditulis di repo.

## Di luar berkas ini

Bukan prasyarat task 23, tetapi dibutuhkan task lain dan belum terpasang di laptop pada 17 November 2026:

- Java JDK 11 atau lebih baru, untuk Firebase Emulator Suite (mulai task 8).
- Python 3.12, untuk `ml` (task 50).

Docker tidak dipasang. Image dibangun Cloud Build saat deploy.
