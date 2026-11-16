# Requirements — project-foundation

> **Status:** usang. Ditulis 15 November 2026 untuk stack lama (React, Express, PostgreSQL di Supabase, tiga layanan). Berkas ini ditulis ulang setelah `design.md` yang baru disetujui. Isi di bawah tidak berlaku untuk stack sekarang.
>
> **Sumber:** `design.md` di folder ini (sudah disetujui), `docs/api-contract.md` v0.2, `CLAUDE.md` bagian 5, 8, dan 11, serta indikator dan rencana pengujian di `docs/project-plan.md` (baris "REST API model melalui FastAPI", "Aplikasi web online", dan "Serving model dan aplikasi online").
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, dan `SHALL` tetap berbahasa Inggris. Subjek "THE SYSTEM" diganti nama layanan atau bagian yang diuji, supaya jelas siapa yang harus memenuhi.
>
> **Hasil uji:** belum ada. Tidak ada kriteria di berkas ini yang sudah diuji.

## Cakupan

Termasuk: kerangka monorepo, konfigurasi, endpoint `/health`, skema database, kontrak API sebagai acuan, bentuk error dasar, perlindungan layanan model, container, penerusan `/api`, serta perintah dev dan uji.

Tidak termasuk:

- Semua fitur bisnis. Endpoint bisnis di kontrak diimplementasikan spec pemiliknya.
- Skrip akun pengelola awal dan hash kata sandi. Spec ini hanya membuat tabelnya; skripnya milik spec `admin-auth`.
- Deploy ke Cloud Run. Hal yang baru bisa dibuktikan saat deploy dicatat di bagian akhir.

## Istilah

| Istilah | Arti |
| --- | --- |
| `kost-web`, `kost-api`, `kost-ml` | Tiga layanan di folder `web`, `api`, `ml`. |
| Bentuk error tunggal | Body error berisi `error.code`, `error.message`, dan `error.details` bila ada, sesuai `docs/api-contract.md` bagian 1.5. |
| Variabel wajib | Environment variable yang harus terisi supaya layanan mau mulai. Daftarnya ada di Requirement 2. |
| Perintah migrasi | Satu perintah di folder `api` yang menerapkan semua berkas di `api/db/migrations`. |
| Daftar terbuka `kost-ml` | Path yang tidak butuh token: `/health`, `/docs`, dan dokumen OpenAPI yang dipakai `/docs`. |

## Requirement 1 — Kerangka monorepo

**User story:** Sebagai anggota tim, saya ingin tiap layanan punya folder dan dependensi sendiri, supaya spec lain bisa dikerjakan paralel tanpa saling menunggu.

Acceptance criteria:

- **1.1** THE repo SHALL memuat folder `web`, `api`, dan `ml` dengan susunan di `design.md` bagian 4, dan masing-masing punya berkas dependensi sendiri: `web/package.json`, `api/package.json`, `ml/requirements.txt`.
- **1.2** WHEN dependensi satu layanan dipasang dan layanan itu dijalankan dari foldernya sendiri, THE layanan SHALL mulai tanpa membaca berkas dari folder layanan lain.
- **1.3** THE kode di `web` SHALL tidak mengimpor berkas dari `api` atau `ml`.
- **1.4** THE kode di `api` SHALL menaruh query SQL hanya di `api/src/repositories` dan akses Supabase Storage hanya di satu modul adaptor di `api/src/adapters`.
- **1.5** THE repo SHALL tidak memuat pemanggilan Gemini di luar folder `ml`.
- **1.6** THE `web` SHALL memisahkan halaman publik dan halaman pengelola ke dua folder berbeda.

## Requirement 2 — Konfigurasi dan rahasia

**User story:** Sebagai anggota tim, saya ingin konfigurasi tiap layanan jelas dan rahasia tidak pernah masuk repo atau frontend, supaya layanan aman dijalankan di lokal maupun di Cloud Run.

Variabel wajib saat mulai:

| Layanan | Wajib | Opsional |
| --- | --- | --- |
| `kost-web` | `API_BASE_URL` | `PORT` |
| `kost-api` | `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `SUPABASE_STORAGE_BUCKET`, `SESSION_SECRET`, `ML_BASE_URL`, `ML_SERVICE_TOKEN`, `PUBLIC_BASE_URL`, `WEB_ORIGIN`, `KOST_ADDRESS` | `PORT`, `WHATSAPP_NUMBER`, `KOST_MAP_LAT`, `KOST_MAP_LNG` |
| `kost-ml` | `ML_SERVICE_TOKEN`, `GEMINI_API_KEY`, `GEMINI_MODEL` | `PORT`, `GEMINI_TIMEOUT_SECONDS` |

Acceptance criteria:

- **2.1** THE tiap layanan SHALL menyediakan `.env.example` yang memuat semua nama variabel pada tabel di atas, tanpa nilai rahasia.
- **2.2** IF satu variabel wajib kosong atau tidak ada saat layanan dimulai, THEN THE layanan SHALL berhenti dengan kode keluar bukan nol dan pesan yang menyebut nama variabel itu, tanpa menampilkan nilai variabel mana pun.
- **2.3** WHEN semua variabel wajib terisi, THE layanan SHALL mulai dan menjawab `GET /health`.
- **2.4** WHEN variabel opsional `WHATSAPP_NUMBER`, `KOST_MAP_LAT`, atau `KOST_MAP_LNG` kosong, THE `kost-api` SHALL tetap mulai.
- **2.5** THE repo SHALL mengabaikan berkas `.env` lewat `.gitignore` dan tetap melacak `.env.example`.
- **2.6** WHEN `web` dibangun, THE hasil build SHALL tidak memuat nilai `DATABASE_URL`, `SUPABASE_SERVICE_KEY`, `SESSION_SECRET`, `GEMINI_API_KEY`, atau `ML_SERVICE_TOKEN`.
- **2.7** WHILE berjalan, THE tiap layanan SHALL menulis log ke stdout dan tidak menulis nilai rahasia, isi cookie, atau isi pesan pengguna ke log.

## Requirement 3 — Endpoint `/health`

**User story:** Sebagai anggota tim yang men-deploy, saya ingin tiap layanan punya endpoint kesehatan yang ringan, supaya saya tahu layanan hidup tanpa bergantung pada layanan lain.

Acceptance criteria:

- **3.1** WHEN `kost-api` atau `kost-ml` menerima `GET /health`, THE layanan SHALL menjawab 200 dengan `status` bernilai `ok`, `service` berisi nama layanannya, `version`, dan `time`.
- **3.2** WHEN `kost-web` menerima `GET /health`, THE `kost-web` SHALL menjawab 200 dengan `status` bernilai `ok` dan `service` bernilai `kost-web`, tanpa meneruskan permintaan ke `kost-api`.
- **3.3** THE `GET /health` SHALL dijawab tanpa cookie sesi dan tanpa header `X-Service-Token`.
- **3.4** WHILE database tidak terjangkau, THE `kost-api` SHALL tetap menjawab `GET /health` dengan 200.
- **3.5** WHILE `kost-ml` tidak terjangkau, THE `kost-api` SHALL tetap menjawab `GET /health` dengan 200.
- **3.6** WHILE Gemini tidak terjangkau, THE `kost-ml` SHALL tetap menjawab `GET /health` dengan 200, dan tidak memanggil Gemini untuk menjawabnya.
- **3.7** WHEN `kost-web` menerima `GET /api/health`, THE permintaan SHALL dijawab oleh `kost-api` dengan `service` bernilai `kost-api`.
- **3.8** IF `kost-api` atau `kost-ml` menerima `GET /healthz`, THEN THE layanan SHALL memperlakukannya sebagai path tak dikenal dan tidak menjawab sebagai endpoint kesehatan.

## Requirement 4 — Migrasi skema

**User story:** Sebagai pengembang backend, saya ingin skema database dibuat dari berkas migrasi dengan satu perintah, supaya semua anggota dan lingkungan memakai skema yang sama.

Acceptance criteria:

- **4.1** WHEN perintah migrasi dijalankan pada database kosong, THE perintah SHALL membuat tabel `rooms`, `room_photos`, `admin_users`, `sessions`, `popular_room_references`, dan `popular_room_reference_items` dengan kolom dan tipe di `design.md` bagian 5, lalu selesai dengan kode keluar nol.
- **4.2** WHEN perintah migrasi dijalankan lagi pada database yang sudah dimigrasi, THE perintah SHALL selesai dengan kode keluar nol tanpa mengubah skema dan tanpa mengubah data.
- **4.3** IF database tidak terjangkau saat perintah migrasi dijalankan, THEN THE perintah SHALL berhenti dengan kode keluar bukan nol dan pesan yang jelas, tanpa menampilkan isi `DATABASE_URL`.
- **4.4** THE skema SHALL tidak memuat tabel atau kolom untuk penghuni, kontak keluarga, pembayaran, booking, atau riwayat percakapan chatbot.
- **4.5** THE tabel `admin_users` SHALL tidak memuat kolom email atau nomor telepon, dan THE tabel `sessions` SHALL tidak memuat kolom alamat IP atau user agent.
- **4.6** WHEN migrasi selesai, THE keenam tabel SHALL memakai Row Level Security tanpa policy.
- **4.7** IF tabel dibaca lewat API otomatis Supabase dengan kunci anon, THEN THE database SHALL tidak mengembalikan satu baris pun.

## Requirement 5 — Batasan tabel kamar

**User story:** Sebagai pengembang fitur kamar, saya ingin database sendiri menolak data kamar yang tidak sah, supaya katalog tidak pernah menampilkan data rusak walaupun ada kesalahan di kode.

Acceptance criteria:

- **5.1** IF sebuah kamar disimpan dengan `code` yang sudah dipakai kamar lain, THEN THE database SHALL menolaknya.
- **5.2** WHEN dua kamar disimpan dengan `room_type` yang sama dan `code` yang berbeda, THE database SHALL menerima keduanya.
- **5.3** IF `monthly_price` bernilai negatif, THEN THE database SHALL menolak baris itu.
- **5.4** IF `house_location`, `status`, `status_source`, `data_source`, atau `verification_status` berisi nilai di luar daftar di `design.md` bagian 5.1, THEN THE database SHALL menolak baris itu.
- **5.5** IF `verification_status` bernilai `verified` dan `monthly_price` kosong, THEN THE database SHALL menolak baris itu.
- **5.6** WHEN `verification_status` bernilai `draft` dan `monthly_price` kosong, THE database SHALL menerima baris itu.
- **5.7** IF `code`, `room_type`, `house_location`, `has_ac`, `status_source`, atau `data_source` tidak diisi, THEN THE database SHALL menolak baris itu.
- **5.8** IF `code` atau `room_type` berisi teks kosong, THEN THE database SHALL menolak baris itu.
- **5.9** WHEN sebuah kamar disimpan tanpa `status`, `verification_status`, `is_active`, dan `facilities`, THE database SHALL mengisinya dengan `unconfirmed`, `draft`, `true`, dan daftar kosong.
- **5.10** WHEN sebuah kamar disimpan, THE database SHALL mengisi `created_at`, `updated_at`, dan `status_updated_at` dengan waktu saat itu.
- **5.11** THE kolom `monthly_price` dan `has_ac` SHALL tidak punya nilai bawaan.

## Requirement 6 — Batasan tabel lain

**User story:** Sebagai pengembang fitur foto, login, dan kamar paling diminati, saya ingin relasi dan keunikan dijaga database, supaya tidak ada data yatim atau ganda.

Acceptance criteria:

- **6.1** IF sebuah foto disimpan dengan `room_id` yang tidak ada, THEN THE database SHALL menolaknya.
- **6.2** IF sebuah foto disimpan dengan `storage_path` yang sudah dipakai, `mime_type` selain `image/jpeg`, `image/png`, atau `image/webp`, atau `size_bytes` tidak lebih dari nol, THEN THE database SHALL menolaknya.
- **6.3** IF sebuah kamar yang masih dirujuk foto atau isi data acuan dihapus, THEN THE database SHALL menolak penghapusan itu.
- **6.4** IF sebuah akun disimpan dengan `username` yang sudah dipakai, atau tanpa `password_hash`, THEN THE database SHALL menolaknya.
- **6.5** IF sebuah sesi disimpan dengan `token_hash` yang sudah dipakai, tanpa `expires_at`, atau dengan `admin_user_id` yang tidak ada, THEN THE database SHALL menolaknya.
- **6.6** IF sebuah data acuan disimpan dengan `period_end` lebih awal dari `period_start`, THEN THE database SHALL menolaknya.
- **6.7** IF sebuah data acuan disimpan dengan `approval_status` bernilai `approved` dan `approved_at` kosong, atau dengan `approval_status` di luar `draft` dan `approved`, THEN THE database SHALL menolaknya.
- **6.8** IF kamar yang sama dimasukkan dua kali ke satu data acuan, THEN THE database SHALL menolak entri kedua.
- **6.9** IF isi data acuan disimpan dengan `rank` kurang dari 1, atau dengan `room_id` atau `reference_id` yang tidak ada, THEN THE database SHALL menolaknya.
- **6.10** WHEN dua kamar dalam satu data acuan diberi `rank` yang sama, THE database SHALL menerima keduanya.

## Requirement 7 — Kontrak API sebagai acuan

**User story:** Sebagai pemilik spec lain, saya ingin satu dokumen kontrak yang lengkap dan selalu lebih dulu dari kode, supaya frontend, backend, dan layanan model bisa dikerjakan terpisah.

Acceptance criteria:

- **7.1** THE `docs/api-contract.md` SHALL memuat endpoint publik, endpoint pengelola, dan endpoint layanan model, dan untuk tiap endpoint menyebut skema request, skema response, kode error, dan spec pemiliknya.
- **7.2** WHEN sebuah perubahan kode mengubah path, field, atau kode error, THE `docs/api-contract.md` SHALL sudah diubah pada commit yang sama atau lebih awal, dengan baris baru di riwayat perubahan.
- **7.3** THE `kost-api` SHALL menaruh semua endpointnya di bawah `/api`, kecuali `GET /health`.
- **7.4** IF `kost-api` atau `kost-ml` menerima permintaan ke endpoint kontrak yang belum diimplementasikan, THEN THE layanan SHALL menjawab 404 `NOT_FOUND` dalam bentuk error tunggal.
- **7.5** WHEN `/docs` milik `kost-ml` dibuka, THE daftar endpoint di sana SHALL tidak memuat path atau field yang bertentangan dengan `docs/api-contract.md`.

## Requirement 8 — Bentuk error dasar

**User story:** Sebagai pengembang frontend, saya ingin semua error dari server punya bentuk yang sama dan pesan yang menjelaskan apa yang harus diperbaiki, supaya layar bisa menampilkan status gagal dengan jelas.

Kriteria di bagian ini diuji lewat route uji di dalam test, karena spec ini belum punya endpoint bisnis.

Acceptance criteria:

- **8.1** WHEN `kost-api` atau `kost-ml` menjawab dengan status 400 ke atas, THE layanan SHALL mengirim body JSON dalam bentuk error tunggal, dengan `error.code` dari tabel di `docs/api-contract.md` bagian 1.6 dan `error.message` berbahasa Indonesia.
- **8.2** IF body permintaan bukan JSON yang sah, THEN THE `kost-api` SHALL menjawab 400 `BAD_REQUEST`.
- **8.3** IF path permintaan tidak dikenal, THEN THE `kost-api` SHALL menjawab 404 `NOT_FOUND`.
- **8.4** IF isi permintaan gagal divalidasi skema Zod, THEN THE `kost-api` SHALL menjawab 422 `VALIDATION_ERROR` dengan satu entri `details` untuk tiap kolom yang salah.
- **8.5** IF isi permintaan ke `kost-ml` gagal divalidasi, THEN THE `kost-ml` SHALL menjawab 422 `VALIDATION_ERROR` dalam bentuk error tunggal, bukan bentuk bawaan FastAPI.
- **8.6** IF terjadi kesalahan tak terduga saat memproses permintaan, THEN THE layanan SHALL menjawab 500 `INTERNAL_ERROR` tanpa stack trace, query, nilai rahasia, atau isi cookie di body.
- **8.7** IF `kost-api` tidak terjangkau saat `kost-web` meneruskan permintaan `/api`, THEN THE `kost-web` SHALL menjawab 502 atau 504 dalam bentuk error tunggal.

## Requirement 9 — Perlindungan layanan model

**User story:** Sebagai pemilik layanan model, saya ingin endpoint model hanya bisa dipanggil `kost-api`, supaya kuota Gemini dan model tidak dipakai pihak lain.

Acceptance criteria:

- **9.1** IF `kost-ml` menerima permintaan ke path di luar daftar terbuka tanpa header `X-Service-Token`, THEN THE `kost-ml` SHALL menjawab 401 `UNAUTHENTICATED`.
- **9.2** IF header `X-Service-Token` berisi nilai yang tidak sama dengan `ML_SERVICE_TOKEN`, THEN THE `kost-ml` SHALL menjawab 401 `UNAUTHENTICATED` tanpa menyebut nilai yang benar.
- **9.3** WHEN header `X-Service-Token` berisi nilai yang benar, THE `kost-ml` SHALL meneruskan permintaan ke penanganan path itu.
- **9.4** WHEN `kost-ml` menerima permintaan ke path di daftar terbuka tanpa token, THE `kost-ml` SHALL melayaninya.
- **9.5** WHEN `/docs` dibuka di browser, THE `kost-ml` SHALL menampilkan dokumentasi yang bisa dipakai mencoba endpoint, termasuk tempat mengisi `X-Service-Token`.
- **9.6** WHEN `kost-api` memanggil `kost-ml`, THE `kost-api` SHALL menyertakan header `X-Service-Token` berisi `ML_SERVICE_TOKEN`.

## Requirement 10 — Container

**User story:** Sebagai anggota tim yang men-deploy, saya ingin tiap layanan bisa dibangun menjadi image dan berjalan sesuai aturan Cloud Run, supaya spec `gcp-deployment` tinggal men-deploy.

Acceptance criteria:

- **10.1** WHEN image dibangun dari `web/Dockerfile`, `api/Dockerfile`, atau `ml/Dockerfile`, THE proses build SHALL selesai tanpa error.
- **10.2** WHEN container dijalankan dengan `PORT` berisi sebuah nomor port, THE layanan SHALL mendengarkan `0.0.0.0` pada port itu dan menjawab `GET /health` dari luar container.
- **10.3** IF `PORT` tidak diisi, THEN THE layanan SHALL mendengarkan port 8080.
- **10.4** WHEN container dijalankan dengan sistem berkas hanya-baca, kecuali direktori sementara, THE layanan SHALL tetap mulai dan menjawab `GET /health`.
- **10.5** THE tiap image SHALL tidak memuat berkas `.env`.
- **10.6** THE image `kost-ml` SHALL memuat isi `ml/artifacts`, dan THE `kost-ml` SHALL tidak mengunduh artefak model saat mulai.
- **10.7** THE `kost-api` SHALL tidak menyimpan sesi di memori proses.

## Requirement 11 — Penerusan `/api`

**User story:** Sebagai pengelola yang login lewat HP, saya ingin halaman dan API berada di satu alamat, supaya sesi login saya tidak diblokir browser.

Acceptance criteria:

- **11.1** WHEN `kost-web` menerima permintaan dengan path berawalan `/api/`, THE `kost-web` SHALL meneruskannya ke `API_BASE_URL` dengan path, query, metode, dan body yang sama.
- **11.2** WHEN jawaban `kost-api` memuat header `Set-Cookie`, THE `kost-web` SHALL meneruskan header itu ke browser tanpa perubahan.
- **11.3** WHEN `kost-web` meneruskan permintaan, THE `kost-web` SHALL mengisi header `Host` dengan host `kost-api`.
- **11.4** WHEN `kost-web` menerima permintaan ke berkas statis yang ada, THE `kost-web` SHALL menyajikan berkas itu.
- **11.5** WHEN `kost-web` menerima permintaan ke path yang bukan `/health`, bukan berawalan `/api/`, dan bukan berkas statis, THE `kost-web` SHALL menjawab 200 dengan `index.html`.
- **11.6** WHILE `kost-api` tidak terjangkau, THE `kost-web` SHALL tetap menyajikan `index.html` dan berkas statis.
- **11.7** WHEN sebuah berkas 5 MB diunggah lewat path berawalan `/api/`, THE `kost-web` SHALL meneruskannya tanpa menolak karena ukuran.
- **11.8** WHEN server dev Vite menerima permintaan dengan path berawalan `/api/`, THE server dev SHALL meneruskannya ke `kost-api` lokal dengan path yang sama.

## Requirement 12 — Perintah dev dan uji

**User story:** Sebagai anggota tim, saya ingin tiap layanan dijalankan dan diuji dengan satu perintah, supaya hasil uji bisa diulang siapa pun.

Perintah mengikuti `docs/keputusan.md` dan masih berstatus asumsi.

Acceptance criteria:

- **12.1** WHEN `npm run dev` dijalankan di `web` atau `api`, atau `uvicorn app.main:app --reload` di `ml`, THE layanan SHALL mulai di lokal dan menjawab `GET /health`.
- **12.2** WHEN `npm run build` dijalankan di `web`, THE perintah SHALL menghasilkan berkas statis yang siap disajikan.
- **12.3** WHEN `npm test` dijalankan di `web` atau `api`, atau `pytest` di `ml`, THE perintah SHALL menjalankan semua test layanan itu dan selesai dengan kode keluar nol hanya jika semua test lulus.
- **12.4** IF satu test gagal, THEN THE perintah test SHALL selesai dengan kode keluar bukan nol.
- **12.5** THE `README.md` di akar repo SHALL menjelaskan cara memasang dependensi, mengisi `.env`, menjalankan migrasi, menjalankan tiap layanan, dan menjalankan test.
- **12.6** WHEN sebuah task spec ini ditandai selesai, THE acceptance criteria yang dirujuk task itu SHALL punya test otomatis yang lulus atau catatan pemeriksaan manual di `docs/testing/`.

## Keterlacakan

| Requirement | Bagian `design.md` | Sumber lain |
| --- | --- | --- |
| 1 | 3, 4 | `CLAUDE.md` bagian 5 |
| 2 | 7 | `CLAUDE.md` bagian 11 dan 12; Project Plan, risiko hosting publik |
| 3 | 7, 8, 9, 11.1 nomor 1 | `CLAUDE.md` bagian 7 dan 11 |
| 4 | 5.7, 5.8 | `CLAUDE.md` bagian 8; Project Plan, baris "Aplikasi web online" |
| 5 | 5.1 | Project Plan, baris "Pengelolaan data dan foto kamar" dan "Pembaruan ketersediaan kamar" |
| 6 | 5.2 sampai 5.6 | Project Plan, baris "Kamar paling diminati" di rencana pengujian |
| 7 | 6 | `docs/api-contract.md`; `CLAUDE.md` bagian 5 |
| 8 | 9 | `docs/api-contract.md` bagian 1.5 dan 1.6; Project Plan, baris "REST API model melalui FastAPI" |
| 9 | 3, 6 | `CLAUDE.md` bagian 11; Project Plan, baris "REST API model melalui FastAPI" |
| 10 | 7 | `CLAUDE.md` bagian 11 |
| 11 | 8 | `CLAUDE.md` bagian 11 |
| 12 | 10, 11.1 nomor 13 | `docs/keputusan.md`; Project Plan, bagian F |

## Selisih dengan design yang perlu disetujui

Butir berikut muncul saat kriteria dibuat bisa diuji, dan belum tertulis di `design.md`. Bila disetujui, `design.md` diperbarui sebelum `tasks.md` ditulis.

1. **Daftar variabel wajib dan opsional** (Requirement 2). Design hanya membagi rahasia dan konfigurasi biasa. Di sini `WHATSAPP_NUMBER`, `KOST_MAP_LAT`, dan `KOST_MAP_LNG` dibuat opsional, karena kontrak mengizinkan nilainya kosong sampai dikonfirmasi pengelola.
2. **`GEMINI_API_KEY` wajib saat `kost-ml` mulai** (Requirement 2). Akibatnya `kost-ml` tidak bisa dijalankan di lokal tanpa kunci. Pilihan lain: kunci opsional, dan chatbot langsung memakai jawaban cadangan bila kosong.
3. **`PORT` bawaan 8080** bila tidak diisi (10.3).
4. **Teks kosong ditolak database** untuk `code` dan `room_type` (5.8).
5. **Kamar yang masih dirujuk tidak bisa dihapus** dari database (6.3).
6. **Pemeriksaan token di `kost-ml` berlaku untuk semua path di luar daftar terbuka** (9.1), termasuk path tak dikenal. Jadi path tak dikenal tanpa token dijawab 401, bukan 404.
7. **Spec ini hanya mendaftarkan `/health`.** Endpoint kontrak lain dijawab 404 sampai spec pemiliknya mengimplementasikan (7.4).
8. **Uji sistem berkas hanya-baca** sebagai bukti stateless (10.4).
9. **Skrip akun pengelola awal** dipindahkan ke spec `admin-auth`. Folder `api/db/seeds` tetap dibuat.

## Baru bisa dibuktikan di spec 12

- `/health` dan `/api/health` terjangkau dari URL publik Cloud Run.
- Penerusan `/api` antar dua layanan Cloud Run: header `Host` milik `kost-api` dan HTTPS ke upstream (11.3). Di spec ini hanya diuji secara lokal.
- Rahasia dibaca dari Secret Manager.
- Mode pooler Supabase untuk `DATABASE_URL`.
