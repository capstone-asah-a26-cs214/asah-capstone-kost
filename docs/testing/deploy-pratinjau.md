# Hasil deploy pratinjau `kost-web`

Rencana: `docs/deploy-pratinjau.md`, disetujui pemilik repo, 23 November 2026. Berkas ini hanya memuat hasil dari perintah yang benar-benar dijalankan dan laporan pemilik repo.

Nilai berikut disamarkan atau tidak ditulis:

- email akun;
- nomor proyek;
- nama bucket;
- string API key.

Keluaran lengkap disimpan di scratchpad sesi dan tidak di-commit.

## Lingkungan

| Hal | Nilai |
| --- | --- |
| Tanggal | 23 November 2026 |
| PC | Windows 11 Pro, PowerShell 7 untuk gcloud |
| Google Cloud SDK | 594.0.1 (core 2026.11.21) |
| Node.js | 24.11.1 (image memakai 24.16.0) |
| Commit | `6514af8`, sama dengan `origin/main`, working tree bersih |

## Langkah 1 — Pemeriksaan awal (23 November 2026)

| No | Yang diperiksa | Hasil aktual | Status |
| --- | --- | --- | --- |
| 1a | `GOOGLE_APPLICATION_CREDENTIALS` | "Kosong. Boleh lanjut." | Lulus |
| 1b | `gcloud config list` | `project = kost-umik-susi`, `region = asia-southeast2`, dan `account` berisi akun Gmail. Akun itu satu-satunya anggota `roles/owner` proyek, dibandingkan tanpa mencetak email lewat `get-iam-policy` (hanya baca): "akun aktif termasuk roles/owner: True", "jumlah anggota roles/owner: 1". | Lulus |
| 1c | Jenis ADC | `authorized_user` (hanya field `type` yang dicetak) | Lulus |
| 1d | `.claude/settings.json` | 32 pola deny, 16 `Bash(...)` dan 16 `PowerShell(...)`, mencakup semua yang tercantum di `docs/keputusan.md`. `unlink` tercakup pola `*billing *link*`. | Lulus |
| 1e | `gcloud projects add-iam-policy-binding --help` | Ditolak harness: "Permission to use PowerShell with command gcloud projects add-iam-policy-binding --help has been denied." | Lulus |
| 1f | Versi dan working tree | Lihat "Lingkungan". `HEAD` = `origin/main` = `6514af8`; `git status --short` kosong. | Lulus |
| 1g | `web\.env.local` | Tidak ada | Lulus |
| 1h | `gcloud meta list-files-for-upload .` dari `web` | 242 berkas. Satu-satunya yang cocok dengan pola `.env`, `node_modules`, `.next`, `.pem`, atau `key.json` adalah `.env.example`. | Lulus |
| 1i | Gerbang pada `6514af8` | Lint 0, tsc 0. `npm run test:all` kode keluar 0: unit 51 berkas, 845 test; emulator 37 berkas, 634 test; tanpa crash 0xC0000409. `npm run test:e2e` 121 lulus (2,9 menit). | Lulus |

## Revisi yang berjalan (5a, hanya baca)

Dari `gcloud run services describe kost-web`:

- **Revisi:** `kost-web-00001-kl2` melayani 100 persen trafik dan juga revisi siap terakhir.
- **Variabel:** hanya enam nama: `PUBLIC_BASE_URL`, `GOOGLE_CLOUD_PROJECT`, `FIREBASE_WEB_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `STORAGE_BUCKET`, dan `KOST_ADDRESS`. Tidak ada variabel emulator.
- **`KOST_ADDRESS`:** "Surabaya (alamat contoh)".
- **`KOST_MAP_LAT` dan `KOST_MAP_LNG`:** tidak dipasang.

Semuanya sesuai catatan task 23.

## Langkah 2 — Pemeriksaan izin, hanya baca (23 November 2026)

| No | Perintah | Hasil aktual | Status |
| --- | --- | --- | --- |
| 2a | `gcloud iam service-accounts describe` | `kost-web` ada, `displayName: kost-web`, tanpa tanda `disabled` | Lulus |
| 2b | `gcloud projects get-iam-policy` disaring untuk `kost-web` | Satu peran: `roles/datastore.user` | Lulus (Firestore cukup) |
| 2c | `gcloud storage buckets get-iam-policy` | `roles/storage.objectUser` untuk `kost-web`. Selain itu hanya peran bawaan bucket untuk `projectOwner`, `projectEditor`, dan `projectViewer`; tidak ada `allUsers`. | Lulus (bucket cukup) |
| 2d | `gcloud iam roles describe roles/firebaseauth.admin` | "Firebase Authentication Admin", GA, 16 izin, termasuk `firebaseauth.users.createSession`, `firebaseauth.users.get`, dan `firebaseauth.users.update` (ketiganya True). | Lulus |
| 2e | `gcloud services list --enabled` disaring | `identitytoolkit.googleapis.com` aktif | Lulus |
| 2f | `gcloud iam service-accounts keys list --managed-by=user` | 0 kunci buatan pengguna | Lulus |
| 2g | `gcloud run services get-iam-policy kost-web` | `roles/run.invoker`: `allUsers`, satu-satunya binding | Lulus |
| 2h | `gcloud services api-keys list` dengan `displayName` dan `restrictions` | Satu kunci, "Browser key (auto created by Firebase)", tanpa string kunci di keluaran. Pembatasan aplikasi: objek `browserKeyRestrictions` ada tetapi kosong (0 referrer), jadi tidak ada daftar referrer. Pembatasan API: 27 layanan, termasuk `identitytoolkit.googleapis.com` dan `securetoken.googleapis.com`. | Lulus, lihat catatan |

Isi `roles/firebaseauth.admin` dari 2d:

| Kelompok | Izin |
| --- | --- |
| `firebaseauth.configs.*` | `create`, `get`, `getHashConfig`, `getSecret`, `update` |
| `firebaseauth.users.*` | `create`, `createSession`, `delete`, `get`, `sendEmail`, `update` |
| Lainnya | `firebase.clients.get`, `firebase.clients.list`, `firebase.projects.get`, `resourcemanager.projects.get`, `resourcemanager.projects.list` |

Catatan:

- **Peran itu lebih luas dari yang dipakai kode.** Selain ketiga izin di atas, peran itu juga bisa membuat dan menghapus akun, serta membaca dan mengubah konfigurasi Authentication, termasuk `getSecret` dan `getHashConfig`. Ini sudah diterima untuk MVP ("Risiko" di rencana), dan isinya kini tercatat.
- **Hanya ada satu API key** di proyek, jadi kunci itu yang dipakai sebagai `FIREBASE_WEB_API_KEY`. Kunci itu dikenali dari jumlahnya, tanpa membandingkan string.
- **Akibat `browserKeyRestrictions` yang kosong** belum terverifikasi: apakah sama dengan tanpa pembatasan referrer. Buktinya di langkah 6, yaitu email dari `create-admin` yang dikirim tanpa referrer, dan di 8a, yaitu masuk dari HP lewat `run.app`.

**Izin yang kurang:** satu, peran Firebase Authentication untuk `kost-web`. Firestore (2b), bucket (2c), API (2e), tanpa kunci (2f), dan akses publik layanan (2g) sudah sesuai.

## Langkah 3 — Binding (menunggu pemilik repo)

Perintah yang dijalankan pemilik repo sendiri:

```powershell
gcloud projects add-iam-policy-binding kost-umik-susi --member="serviceAccount:kost-web@kost-umik-susi.iam.gserviceaccount.com" --role=roles/firebaseauth.admin --condition=None
```

**Dijalankan pemilik repo, 23 November 2026,** di PowerShell sendiri. Menurut laporan pemilik repo, gcloud mencetak "Updated IAM policy for project [kost-umik-susi].", dan di kebijakan yang dicetak `kost-web` tercantum di `roles/firebaseauth.admin`.

**2b diulang oleh Claude** (hanya baca), dengan perintah yang sama dengan 2b. Hasilnya dua peran: `roles/datastore.user` dan `roles/firebaseauth.admin`. Binding langsung terlihat, tanpa perlu menunggu. Status: lulus.

## Langkah 5a ulang dan 5b (23 November 2026)

- **5a ulang** (hanya baca): sama dengan sebelumnya.
  - `kost-web-00001-kl2` melayani 100 persen trafik.
  - Ada enam variabel yang sama.
  - `KOST_ADDRESS` "Surabaya (alamat contoh)".
  - Tanpa titik peta.
- **5b:** `deploy-env.yaml` di scratchpad sesi, tidak di repo, ditulis dengan alat Write. Isinya enam variabel dengan nilai yang sama persis dengan revisi yang berjalan: `PUBLIC_BASE_URL`, `GOOGLE_CLOUD_PROJECT`, `FIREBASE_WEB_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `STORAGE_BUCKET`, dan `KOST_ADDRESS`.
  - Tidak ada `WHATSAPP_NUMBER`, `ML_BASE_URL`, `ML_TIMEOUT_SECONDS`, `KOST_MAP_LAT`, `KOST_MAP_LNG`, `PORT`, atau variabel emulator.
  - Pemeriksaan lewat skrip yang hanya mencetak hasil cocok:

    | Pemeriksaan | Hasil |
    | --- | --- |
    | Nama tepat enam | True |
    | Tanpa `*_EMULATOR_HOST` | True |
    | Tanpa nilai `web/.env.example` (`demo-`, `localhost`, `buatan`, `127.0.0.1`) | True |
    | Nilai sama dengan revisi berjalan | True |

- **Kode yang akan di-deploy:**
  - `git diff 6514af8..HEAD -- web` kosong, jadi gerbang 1i berlaku untuk isi `web` yang diunggah;
  - working tree bersih sebelum catatan ini;
  - `HEAD` = `origin/main` = `9b6df08`.

## Langkah 5c dan 5d — Deploy (23 November 2026)

Pemilik repo menjawab "lanjut" atas perintah yang ditampilkan. Perintahnya dijalankan dari folder `web`, dengan path berkas variabel disingkat:

```
gcloud run deploy kost-web --source . --region asia-southeast2 --service-account kost-web@kost-umik-susi.iam.gserviceaccount.com --memory 1Gi --max-instances 2 --env-vars-file <scratchpad>\pratinjau\deploy-env.yaml --project kost-umik-susi --quiet
```

Kode yang dibangun adalah isi `web` pada `7299397`, yang sama dengan commit gerbang `6514af8`.

| No | Pemeriksaan | Hasil aktual | Status |
| --- | --- | --- | --- |
| 5d-1 | Keluaran deploy | Kode keluar 0. "Service [kost-web] revision [kost-web-00002-wql] has been deployed and is serving 100 percent of traffic." Service URL berbentuk `https://kost-web-<nomor proyek>.asia-southeast2.run.app`, sama dengan `PUBLIC_BASE_URL`. | Lulus |
| 5d-2 | `gcloud builds list` dan `gcloud builds log` | Build `5582ab58-55c9-4130-9d35-7f945b6b9a4d`, SUCCESS, 23 November 2026 09:02 UTC. Isi build: <ul><li>"added 581 packages in 26s";</li><li>"Compiled successfully in 19.3s";</li><li>langkah 16/21 "sharp ok 267".</li></ul> Unggahan sumber: 242 berkas, satu-satunya `.env*` adalah `.env.example`, dan tidak ada `node_modules`, `.next`, `.pem`, atau `key.json`. | Lulus |
| 5d-3 | `gcloud run services describe` | <ul><li>Service account `kost-web`, memori 1Gi, CPU 1, `maxScale` 2.</li><li>Variabel tepat enam: `PUBLIC_BASE_URL`, `GOOGLE_CLOUD_PROJECT`, `FIREBASE_WEB_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `STORAGE_BUCKET`, dan `KOST_ADDRESS`.</li><li>`kost-web-00002-wql` adalah revisi siap terakhir dan melayani 100 persen trafik.</li></ul> | Lulus |
| 5d-4 | `gcloud run services get-iam-policy kost-web` | Satu binding, `roles/run.invoker`: `allUsers`. Sama dengan 2g, jadi deploy tanpa `--allow-unauthenticated` tidak mengubah kebijakan layanan. Hal yang tadinya **[belum terverifikasi]** ini kini terbukti. | Lulus |
| 5d-5 | `curl /health` | 200 `application/json; charset=utf-8`, `{"status":"ok","service":"kost-web","version":"0.1.0",...}` | Lulus |
| 5d-6 | `curl /kamar/CONTOH-01`, UA WhatsApp | 200. "Rp750.000 per bulan" 8 kali, "Data simulasi, bukan data Kost Umik Susi.", dan deskripsi "Fasilitas: Kasur, Lemari, Meja belajar." Dokumen fasilitas lama terbaca tanpa error (K9). Dokumen itu belum dimigrasi. | Lulus |
| 5d-7 | `curl /pengelola` dan `/pengelola/kamar` tanpa cookie | Keduanya 307 ke `https://kost-web-<nomor proyek>.asia-southeast2.run.app/pengelola/masuk`. `/pengelola/masuk` 200. | Lulus |
| 5d-8 | `gcloud logging read` untuk revisi `kost-web-00002-wql`, satu jam terakhir | 0 entri WARNING ke atas, 0 `ConfigError`, dan log "Ready in 0ms" pukul 09:05:23 UTC | Lulus |

Revisi lama `kost-web-00001-kl2` tetap ada, tanpa trafik.

## Langkah 6 — `create-admin` ke proyek sungguhan (23 November 2026)

**Persetujuan.** Pemilik repo menjawab "lanjut" dan memberi alamat email. Email tidak ditulis di sini.

**Cara menjalankan.** Skrip pembungkus di scratchpad:
- berhenti bila `GOOGLE_APPLICATION_CREDENTIALS` terisi atau `web\.env.local` ada;
- membuang variabel emulator;
- memasang keenam nilai `deploy-env.yaml` hanya untuk proses itu;
- menjalankan `npm --prefix web run create-admin` dengan email dan "ya" lewat stdin.

Kredensialnya ADC pemilik proyek.

**Keluaran.** Baris prompt dihilangkan:

```
.env.local not found. Continuing without it.
Menulis ke proyek Firebase sungguhan: kost-umik-susi.
Akun baru dibuat tanpa kata sandi.
Claim admin dipasang.
Email atur kata sandi dikirim ke alamat itu. Tautannya hanya ada di email itu.
Selesai.
Assertion failed: !(handle->flags & UV_HANDLE_CLOSING), file src\win\async.c, line 76
```

**Hasil:**

| Hal | Hasil |
| --- | --- |
| Akun dibuat dan diberi claim admin di proyek sungguhan, tanpa berkas kunci | Lulus |
| `accounts:sendOobCode` dari PC dengan API key web, tanpa referrer | Diterima. Jadi `browserKeyRestrictions` yang kosong (2h) tidak menolak permintaan tanpa referrer. |
| Kode keluar | 0xC0000409 (-1073740791 di PowerShell), bukan 0 |

**Temuan: proses Node gagal saat keluar.** Crash terjadi sesudah "Selesai.", ketika `process.exit(0)` berjalan. Pesannya assertion libuv di `src\win\async.c`. Semua langkah skrip sudah selesai sebelum itu.

Kode 0xC0000409 sama dengan crash worker task 42, yang tidak diselidiki. Kali ini crash tidak diselidiki dan kode tidak diubah. Ini dilaporkan ke pemilik repo.

**Laporan pemilik repo (langkah 6 dan 8a.1, 23 November 2026):**

- email atur kata sandi tiba di HP;
- kata sandi diatur lewat tautan di email itu;
- masuk di `/pengelola/masuk` dari HP berhasil, dan halaman panel tampil.

Kata sandi tidak pernah diketik di percakapan. Tidak ada berkas kunci di seluruh langkah ini. Hasilnya, `project-foundation` 10.9 lulus.

Panel hanya tampil sesudah server membuat cookie sesi dan memeriksanya dengan pemeriksaan pencabutan (`createSessionCookie` dan `verifySessionCookie(..., true)`, `web/lib/server/auth.ts`). Jadi kedua panggilan itu berjalan dengan service account `kost-web` dan `roles/firebaseauth.admin`, tanpa error izin lain. Kesimpulan ini diturunkan dari kode dan laporan pemilik repo, bukan dari log.

## Status akhir (23 November 2026)

Pemilik repo menghentikan deploy pratinjau sesudah langkah 6 dan 8a.1. Sesudah itu tidak ada perintah lagi ke proyek sungguhan.

- **Selesai:** langkah 1 sampai 6, dan 8a.1.
- **Belum dijalankan:** langkah 7 (`migrate-facilities`), 8a.2 (keluar), 8a.3 (lupa kata sandi), dan 8b sampai 8f. Semuanya dipindah ke daftar bawaan `gcp-deployment` di `docs/testing/project-foundation-bukti.md`. Bila dijalankan nanti, langkahnya mengikuti `docs/deploy-pratinjau.md`.
- **Layanan:**
  - revisi `kost-web-00002-wql` tetap melayani 100 persen trafik;
  - `kost-web-00001-kl2` tetap ada, tanpa trafik.
- **CONTOH-01** masih memakai bentuk fasilitas lama. Halamannya terbaca benar (K9, 5d-6), tetapi kamar itu belum bisa diubah lewat form sampai migrasi dijalankan (K15).
- **UJI-01** tidak dibuat. Tidak ada foto yang diunggah.
- **Crash libuv** saat proses Node keluar (langkah 6) hanya dicatat. Tindak lanjutnya, memperbarui Node.js di PC ke 24.16.0 agar sama dengan image, ada di "Ditinjau nanti" (`docs/testing/project-foundation.md`, "Lingkungan kerja").

## Langkah 4 — Console (laporan pemilik repo, 23 November 2026)

- Email/Password aktif.
- "Enable create (sign-up)" dimatikan.
- Template email reset sudah berbahasa Indonesia.
- Authorized domains berisi `localhost`, `kost-umik-susi.firebaseapp.com`, dan `kost-umik-susi.web.app`, tanpa `run.app`.

Domain `run.app` tidak diperlukan, karena tidak ada `continueUrl` di kode (`docs/deploy-pratinjau.md`, langkah 4). Pembatasan API key diperiksa di 2h.
