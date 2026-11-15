# Design — project-foundation

> **Status:** disetujui pemilik repo pada 15 November 2026, dengan keputusan di bagian 11.
>
> **Catatan urutan:** atas permintaan pemilik repo, spec ini dimulai dari `design.md`, karena berangkat dari arsitektur dan kontrak API. Ini menyimpang dari urutan di `CLAUDE.md` bagian 2. `requirements.md` diturunkan dari design ini, lalu `tasks.md` menyusul.
>
> **Penanda:** **[asumsi]** berarti pilihan yang dipakai tetapi masih menunggu konfirmasi anggota tim yang disebut di `docs/keputusan.md`. **[usulan]** berarti usulan design ini yang belum dipilih secara eksplisit; daftarnya ada di bagian 11.2.

## 1. Tujuan dan cakupan

Spec ini menyiapkan fondasi supaya spec 2 sampai 12 bisa dikerjakan paralel tanpa saling menunggu: kerangka repo, skema database, kontrak API, dan kesiapan container.

Termasuk:

- Kerangka monorepo `web`, `api`, `ml`.
- Skema PostgreSQL awal dalam satu migrasi pertama.
- `docs/api-contract.md`: endpoint publik, pengelola, dan layanan model.
- Untuk tiap layanan: Dockerfile, `GET /health`, `.env.example`, dan proses yang mendengarkan `PORT`.
- Penerusan path `/api` dari `kost-web` ke `kost-api`.

Di luar cakupan:

- Semua fitur bisnis: login, pengelolaan kamar dan foto, katalog, tautan dan QR Code, tombol WhatsApp, peta, dashboard, kamar paling diminati, chatbot, klasifikasi, clustering, analisis data.
- Deploy ke Cloud Run (spec 12). Spec ini hanya membuat layanan siap di-deploy.
- Spec tambahan: filter, analitik interaksi, prediksi harga.

Endpoint bisnis didefinisikan di kontrak supaya pemilik spec lain punya acuan, tetapi yang diimplementasikan spec ini hanya `/health` dan kerangka kosongnya.

## 2. Asumsi dan keputusan yang dipakai

| Hal | Pilihan | Status di `docs/keputusan.md` |
| --- | --- | --- |
| Frontend | React dengan Vite | asumsi |
| Backend | Node.js dengan Express, validasi Zod | asumsi |
| Bahasa `web` dan `api` | JavaScript | asumsi; Fawwaz dan Darren |
| Layanan model | Python, FastAPI, scikit-learn, pandas | asumsi |
| Database dan foto | PostgreSQL di Supabase, Supabase Storage | asumsi |
| Model generatif | Gemini, hanya dipanggil dari `ml` | asumsi |
| Sesi login | Tabel sesi di PostgreSQL, cookie httpOnly bertanda tangan | asumsi |
| Login pengelola | Username, hash argon2id, sesi 7 hari | asumsi; Fawwaz dan Darren |
| Hosting | Google Cloud Run, tiga layanan | asumsi |
| Status kamar | Tiga nilai | dikonfirmasi |
| Identitas kamar | Kode unik, nama opsional | asumsi |
| Porsi AI | Wajib, dengan syarat katalog tetap berjalan tanpa layanan model | dikonfirmasi |
| Cara klasifikasi pertanyaan | Model dilatih. Kontrak tetap dibuat berlaku juga bila nanti memakai Gemini. | asumsi; Andi |
| Endpoint klasifikasi dan chatbot | Terpisah | asumsi |
| Alat uji dan perintah | Vitest, Vitest dengan Supertest, pytest | asumsi; Fawwaz dan Darren |

## 3. Diagram komponen

```mermaid
flowchart LR
    B["Browser HP<br>calon penghuni dan pengelola"]

    subgraph CR["Google Cloud Run"]
        W["kost-web<br>nginx: berkas statis React<br>dan penerus /api"]
        A["kost-api<br>Express dan Zod"]
        M["kost-ml<br>FastAPI"]
    end

    subgraph SB["Supabase"]
        DB[("PostgreSQL")]
        ST[("Storage<br>foto kamar")]
    end

    G["Gemini API"]

    B -->|"HTTPS: halaman dan /api"| W
    W -->|"/api diteruskan utuh"| A
    A -->|"SQL lewat DATABASE_URL"| DB
    A -->|"adaptor Storage"| ST
    A -->|"HTTP dengan token layanan"| M
    M -->|"HTTPS, API key, batas waktu"| G
    B -.->|"memuat foto"| ST
```

Aturan batas (dari `CLAUDE.md` bagian 5):

- Browser hanya berbicara dengan `kost-web`. Pengecualian: berkas foto dimuat langsung dari bucket Storage yang bisa dibaca publik.
- Hanya `kost-api` yang berbicara dengan database dan Storage. Akses Storage lewat satu modul adaptor.
- Hanya `kost-ml` yang berbicara dengan Gemini. Akibatnya, `kost-ml` tidak membaca database: fakta kamar untuk chatbot dikirim oleh `kost-api` di dalam request.
- `web` tidak mengimpor kode dari `api` atau `ml`. Ketiganya hanya terhubung lewat HTTP sesuai kontrak.
- Jika `kost-ml` atau Gemini mati, hanya chatbot yang terdampak. Katalog, halaman pengelola, dan dashboard tidak memanggil `kost-ml`.

## 4. Kerangka monorepo

Tiap layanan berdiri sendiri: punya berkas dependensi, Dockerfile, dan `.env.example` sendiri. Tidak ada paket bersama antar layanan.

```
capstone-asah/
├── web/                          layanan kost-web
│   ├── src/
│   │   ├── pages/public/         halaman publik
│   │   ├── pages/admin/          halaman pengelola
│   │   ├── components/           komponen bersama, termasuk status memuat, berhasil, gagal
│   │   └── lib/api-client        satu pintu untuk semua panggilan ke /api
│   ├── index.html
│   ├── vite.config               proxy /api untuk pengembangan lokal
│   ├── nginx/                    templat konfigurasi nginx
│   ├── package.json
│   ├── Dockerfile
│   └── .env.example
├── api/                          layanan kost-api
│   ├── src/
│   │   ├── routes/               health, public, admin
│   │   ├── services/             aturan bisnis
│   │   ├── repositories/         satu-satunya tempat query SQL
│   │   ├── validators/           skema Zod
│   │   ├── middleware/           sesi, pemeriksaan origin, penanganan error
│   │   ├── adapters/             storage, klien kost-ml
│   │   └── config/               pembacaan dan validasi environment variable
│   ├── db/migrations/            berkas SQL bernomor
│   ├── db/seeds/                 skrip pembuatan akun pengelola awal
│   ├── tests/
│   ├── package.json
│   ├── Dockerfile
│   └── .env.example
├── ml/                           layanan kost-ml
│   ├── app/                      FastAPI: routers, schemas, services, config
│   ├── pipelines/                skrip cleaning, pelatihan, evaluasi
│   ├── notebooks/                eksplorasi dan laporan
│   ├── artifacts/                model tersimpan
│   ├── tests/
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
├── data/                         clean/, simulated/, data-dictionary.md
├── docs/                         use case, project plan, keputusan, kontrak API, testing/
└── .kiro/specs/                  satu folder per spec
```

Catatan:

- Folder halaman publik dan pengelola dipisah sesuai `CLAUDE.md` bagian 5.
- Skrip akun pengelola awal membaca kredensial dari environment saat dijalankan. Tidak ada kredensial di repo.
- Berkas `.gitkeep` yang sudah ada tetap, sampai foldernya berisi berkas lain.

## 5. Model data

Konvensi: nama tabel dan kolom berbahasa Inggris dengan `snake_case`. Kunci utama `uuid` dengan bawaan `gen_random_uuid()`. Semua waktu bertipe `timestamptz` dan disimpan dalam UTC. Nilai pilihan disimpan sebagai `text` dengan batasan `CHECK`.

```mermaid
erDiagram
    rooms ||--o{ room_photos : "punya"
    admin_users ||--o{ sessions : "punya"
    admin_users ||--o{ popular_room_references : "menyetujui"
    popular_room_references ||--o{ popular_room_reference_items : "memuat"
    rooms ||--o{ popular_room_reference_items : "dirujuk"
```

### 5.1 `rooms` — kamar

| Kolom | Tipe | Wajib | Bawaan | Keterangan |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | ya | `gen_random_uuid()` | Kunci utama. |
| `code` | `text` | ya | — | Kode kamar, unik. Disimpan setelah dirapikan (tanpa spasi tepi, huruf besar). |
| `name` | `text` | tidak | — | Nama kamar sebagai label opsional. |
| `room_type` | `text` | ya | — | Tipe kamar. Boleh sama untuk beberapa kamar. |
| `monthly_price` | `integer` | tidak | — | Harga sewa per bulan dalam rupiah. Tidak boleh negatif. Tanpa nilai bawaan. Boleh kosong hanya selama draf. |
| `facilities` | `text[]` | ya | `'{}'` | Daftar fasilitas. |
| `house_location` | `text` | ya | — | `front` (rumah depan) atau `back` (rumah belakang). |
| `has_ac` | `boolean` | ya | — | Kamar ber-AC atau tidak. Tanpa nilai bawaan, supaya tidak terisi tanpa disadari. |
| `status` | `text` | ya | `'unconfirmed'` | `available`, `occupied`, atau `unconfirmed`. |
| `status_source` | `text` | ya | — | Sumber status hunian: `manager`, `interview`, atau `simulated`. Tanpa nilai bawaan. |
| `status_updated_at` | `timestamptz` | ya | `now()` | Waktu perubahan status terakhir. |
| `data_source` | `text` | ya | — | Sumber data kamar: `manager`, `interview`, atau `simulated`. |
| `verification_status` | `text` | ya | `'draft'` | `draft` atau `verified`. |
| `is_active` | `boolean` **[usulan]** | ya | `true` | Kamar aktif. Kamar tidak dihapus, hanya dinonaktifkan. |
| `created_at` | `timestamptz` | ya | `now()` | Waktu dibuat. |
| `updated_at` | `timestamptz` | ya | `now()` | Waktu pembaruan terakhir baris ini. |

`data_source` dan `status_source` dipisah, karena data kamar bisa nyata sementara status huniannya simulasi.

Batasan:

- `code` unik.
- `monthly_price` tidak negatif.
- Kamar berstatus `verified` wajib punya `monthly_price`. Draf boleh belum punya harga.
- `house_location`, `status`, `status_source`, `data_source`, dan `verification_status` hanya menerima nilai yang terdaftar.

Aturan tampil:

- Katalog publik hanya memuat kamar dengan `is_active` benar dan `verification_status` bernilai `verified`.
- Kamar berstatus `unconfirmed` tetap tampil, tetapi tidak sebagai tersedia.
- Kamar dengan `data_source` bernilai `simulated` selalu membawa penanda data simulasi sampai ke tampilan.
- Kamar dengan `status_source` bernilai `simulated` selalu membawa penanda status simulasi sampai ke tampilan, dan tidak dihitung sebagai data usaha.
- Rp600 ribu dari wawancara tidak dipakai sebagai nilai bawaan atau data contoh.

Kolom `is_active` tidak ada di daftar kolom yang diminta. Kolom ini diusulkan karena indikator di `docs/project-plan.md` memakai istilah "kamar aktif" dan karena kamar tidak dihapus dari database.

### 5.2 `room_photos` — foto kamar

| Kolom | Tipe | Wajib | Bawaan | Keterangan |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | ya | `gen_random_uuid()` | Kunci utama. |
| `room_id` | `uuid` | ya | — | Merujuk `rooms.id`. |
| `storage_path` | `text` | ya | — | Path objek di bucket, unik. Bukan URL lengkap. |
| `mime_type` | `text` | ya | — | `image/jpeg`, `image/png`, atau `image/webp`. |
| `size_bytes` | `integer` | ya | — | Ukuran berkas, lebih dari nol. |
| `alt_text` | `text` | tidak | — | Teks alternatif foto. |
| `sort_order` | `integer` | ya | `0` | Urutan tampil. Nilai terkecil menjadi foto sampul. |
| `created_at` | `timestamptz` | ya | `now()` | Waktu diunggah. |

Foto hanya masuk lewat endpoint pengelola, sehingga setiap foto berasal dari pengelola yang sudah login. Batas di sisi aplikasi: 5 MB per berkas dan 8 foto per kamar.

### 5.3 `admin_users` — akun pengelola

| Kolom | Tipe | Wajib | Bawaan | Keterangan |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | ya | `gen_random_uuid()` | Kunci utama. |
| `username` | `text` | ya | — | Unik, huruf kecil **[asumsi]**. |
| `password_hash` | `text` | ya | — | Hash argon2id **[asumsi]**. Kata sandi asli tidak pernah disimpan. |
| `display_name` | `text` | tidak | — | Nama tampilan. |
| `is_active` | `boolean` | ya | `true` | Akun yang dinonaktifkan tidak bisa login. |
| `last_login_at` | `timestamptz` | tidak | — | Waktu login terakhir. |
| `created_at` | `timestamptz` | ya | `now()` | Waktu dibuat. |
| `updated_at` | `timestamptz` | ya | `now()` | Waktu pembaruan terakhir. |

Tidak ada endpoint pendaftaran. Akun dibuat lewat skrip di `api/db/seeds`. Tabel ini tidak menyimpan email atau nomor telepon.

### 5.4 `sessions` — sesi login

| Kolom | Tipe | Wajib | Bawaan | Keterangan |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | ya | `gen_random_uuid()` | Kunci utama. |
| `token_hash` | `text` | ya | — | Hash dari token sesi, unik. Token asli hanya ada di cookie. |
| `admin_user_id` | `uuid` | ya | — | Merujuk `admin_users.id`. |
| `created_at` | `timestamptz` | ya | `now()` | Waktu login. |
| `expires_at` | `timestamptz` | ya | — | Waktu kedaluwarsa: 7 hari setelah login **[asumsi]**. |
| `last_seen_at` | `timestamptz` | tidak | — | Waktu terakhir dipakai. |
| `revoked_at` | `timestamptz` | tidak | — | Diisi saat logout. |

Sesi sah bila belum dicabut dan belum kedaluwarsa. Karena sesi ada di database, layanan tetap stateless. Tabel ini tidak menyimpan alamat IP atau user agent.

### 5.5 `popular_room_references` — data acuan kamar paling diminati

Satu baris mewakili satu set data acuan untuk satu periode.

| Kolom | Tipe | Wajib | Bawaan | Keterangan |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | ya | `gen_random_uuid()` | Kunci utama. |
| `definition` | `text` | ya | — | Kalimat definisi "paling diminati" yang disetujui pengelola. |
| `metric_label` | `text` | ya | — | Nama ukuran yang dipakai untuk mengurutkan. |
| `period_start` | `date` | ya | — | Awal periode. |
| `period_end` | `date` | ya | — | Akhir periode, tidak lebih awal dari `period_start`. |
| `source` | `text` | ya | — | Asal data acuan. |
| `approval_status` | `text` | ya | `'draft'` | `draft` atau `approved`. |
| `approved_at` | `timestamptz` | tidak | — | Wajib terisi bila `approved`. |
| `approved_by` | `uuid` | tidak | — | Merujuk `admin_users.id`. |
| `created_at` | `timestamptz` | ya | `now()` | Waktu dibuat. |
| `updated_at` | `timestamptz` | ya | `now()` | Waktu pembaruan terakhir. |

### 5.6 `popular_room_reference_items` — isi data acuan

| Kolom | Tipe | Wajib | Bawaan | Keterangan |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | ya | `gen_random_uuid()` | Kunci utama. |
| `reference_id` | `uuid` | ya | — | Merujuk `popular_room_references.id`. |
| `room_id` | `uuid` | ya | — | Merujuk `rooms.id`. |
| `rank` | `integer` | ya | — | Peringkat, mulai dari 1. Nilai sama diperbolehkan untuk seri. |
| `metric_value` | `numeric` | tidak | — | Nilai ukuran yang menjadi dasar peringkat. |
| `note` | `text` | tidak | — | Catatan. |

Satu kamar hanya muncul sekali dalam satu set data acuan.

Bentuk dua tabel ini **[usulan]** sengaja umum, karena definisi dan periode "paling diminati" belum dikonfirmasi PIC. Tabel ini diisi pengelola. Tidak ada jalur yang mengisinya dari klik, clustering, data simulasi, atau jumlah kamar tersedia.

### 5.7 Yang sengaja tidak ada

- Tabel penghuni, kontak keluarga, pembayaran, atau booking.
- Riwayat percakapan chatbot. Pesan tidak disimpan.
- Event kunjungan atau klik WhatsApp (spec tambahan `interaction-analytics`).
- Data harga untuk prediksi (spec tambahan `price-prediction`).

### 5.8 Akses dan migrasi

- `kost-api` mengakses database dengan driver `pg` dan query SQL di lapisan repositories. Tanpa ORM.
- Skema dibuat lewat berkas SQL bernomor di `api/db/migrations`, dijalankan dengan satu perintah. Migrasi yang sudah diterapkan dicatat, sehingga menjalankan ulang tidak mengulang atau menggagalkannya.
- `DATABASE_URL` memakai connection string pooler Supabase. Mode pooler diputuskan di spec 12.
- Row Level Security diaktifkan di semua tabel tanpa policy **[usulan]**. Tujuannya supaya tabel tidak terbaca lewat API otomatis Supabase dengan kunci anon. `kost-api` tetap mengakses lewat `DATABASE_URL`.

## 6. Kontrak API

Rincian ada di `docs/api-contract.md`. Ringkasannya:

- Semua endpoint `kost-api` berada di bawah `/api`. Endpoint `kost-ml` berada di akar layanannya dan hanya dipanggil `kost-api`.
- Tiga kelompok: publik (tanpa sesi), pengelola (wajib sesi), layanan model (wajib header `X-Service-Token`).
- Field memakai `snake_case`. Kesalahan validasi dijawab 422.
- Satu bentuk error untuk ketiga layanan, dengan pesan berbahasa Indonesia yang menjelaskan apa yang harus diperbaiki.
- Kontrak klasifikasi tidak bergantung pada cara modelnya dibuat.
- Kontrak diubah lebih dulu, baru kode yang memakainya.

## 7. Kesiapan container per layanan

| Hal | `kost-web` | `kost-api` | `kost-ml` |
| --- | --- | --- | --- |
| Folder dan Dockerfile | `web/Dockerfile` | `api/Dockerfile` | `ml/Dockerfile` |
| Isi image | Hasil build Vite dan nginx | Node.js dan dependensi produksi | Python, dependensi, dan artefak model |
| Alamat dengar | `0.0.0.0` pada `PORT` | `0.0.0.0` pada `PORT` | `0.0.0.0` pada `PORT` |
| `GET /health` | Dijawab nginx | Tidak menyentuh database | Tidak memanggil Gemini |
| Stateless | Tidak menyimpan apa pun | Sesi di PostgreSQL; unggahan diteruskan ke Storage tanpa ditulis ke disk | Artefak hanya dibaca; tidak ada berkas yang ditulis saat berjalan |
| Log | stdout | stdout, tanpa secret, cookie, atau data pribadi | stdout, tanpa secret dan tanpa isi pesan pengguna |

Tidak ada layanan yang menyediakan `/healthz`. Alasannya ada di bagian 12.

Isi `.env.example` (hanya nama variabel, tanpa nilai rahasia), sesuai `CLAUDE.md` bagian 11:

| Layanan | Rahasia | Konfigurasi biasa |
| --- | --- | --- |
| `kost-web` | — | `PORT`, `API_BASE_URL` |
| `kost-api` | `DATABASE_URL`, `SUPABASE_SERVICE_KEY`, `SESSION_SECRET`, `ML_SERVICE_TOKEN` | `PORT`, `PUBLIC_BASE_URL`, `WEB_ORIGIN`, `ML_BASE_URL`, `WHATSAPP_NUMBER`, `KOST_ADDRESS`, `KOST_MAP_LAT`, `KOST_MAP_LNG`, `SUPABASE_URL`, `SUPABASE_STORAGE_BUCKET` |
| `kost-ml` | `GEMINI_API_KEY`, `ML_SERVICE_TOKEN` | `PORT`, `GEMINI_MODEL`, `GEMINI_TIMEOUT_SECONDS` |

Tiap layanan memeriksa konfigurasinya saat mulai. Bila variabel wajib kosong, layanan berhenti dengan pesan yang menyebut nama variabelnya, tanpa menampilkan nilai.

Tidak ada kunci Supabase, kunci Gemini, atau token layanan di `kost-web`.

## 8. Penerusan `/api` dari `kost-web`

Tujuan: browser hanya mengenal satu origin, yaitu `PUBLIC_BASE_URL`. Dengan begitu cookie sesi menjadi cookie pihak pertama dan tidak diblokir browser HP.

Aturan di nginx `kost-web`:

| Path | Perlakuan |
| --- | --- |
| `/health` | Dijawab `kost-web` sendiri. |
| `/api/*` | Diteruskan ke `API_BASE_URL` dengan path utuh, tanpa memotong `/api`. |
| Lainnya | Berkas statis. Path yang tidak cocok dengan berkas dikembalikan ke `index.html` supaya tautan detail kamar bisa dibuka langsung. |

Aturan penerusan:

- Header `Host` diisi host `kost-api`, karena Cloud Run merutekan berdasarkan host.
- Sambungan ke `kost-api` memakai HTTPS.
- `Set-Cookie` dari `kost-api` diteruskan apa adanya. Cookie tidak memakai atribut `Domain`, sehingga terikat ke origin `kost-web`.
- Batas ukuran unggahan di nginx disamakan dengan batas di `kost-api`.
- Batas waktu berjenjang: nginx lebih longgar dari `kost-api`, `kost-api` lebih longgar dari `kost-ml`, dan `kost-ml` lebih longgar dari panggilan Gemini. Dengan begitu gangguan Gemini berakhir sebagai jawaban cadangan, bukan error dari nginx.
- Bila `kost-api` tidak terjangkau, nginx menjawab permintaan `/api` dengan error dalam bentuk error tunggal, sementara halaman statis tetap tersaji.

Cookie sesi: nama `kost_session`, `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/api`, ditandatangani dengan `SESSION_SECRET`. `kost-api` mempercayai header penerus supaya atribut `Secure` berlaku di belakang nginx.

Perlindungan permintaan lintas situs: `kost-api` tidak membuka CORS untuk origin lain, dan setiap permintaan yang mengubah data diperiksa header `Origin`-nya terhadap `WEB_ORIGIN`.

Pengembangan lokal: server dev Vite meneruskan `/api` ke `kost-api` lokal dengan aturan path yang sama, sehingga perilaku cookie sama dengan produksi.

## 9. Penanganan error dan jalur cadangan

Bentuk error tunggal dijelaskan di `docs/api-contract.md` bagian 1.

| Gangguan | Dampak | Perilaku |
| --- | --- | --- |
| `kost-ml` mati atau lambat | Hanya chatbot | `kost-api` menjawab `POST /api/chat` dengan jawaban cadangan dan arahan ke pengelola. |
| Gemini timeout, kuota habis, atau error | Hanya chatbot | `kost-ml` menjawab dengan FAQ statis dan alasan cadangannya. |
| Database tidak terjangkau | Semua endpoint data | Error 503 dengan pesan jelas. `/health` tetap 200. |
| Storage tidak terjangkau | Unggah dan hapus foto | Error 502. Data kamar tetap bisa dibaca dan diubah. |
| `kost-api` tidak terjangkau dari `kost-web` | Semua permintaan `/api` | Error 502 atau 504 dari nginx. Halaman statis tetap tersaji. |
| Input tidak sah | Permintaan itu saja | Error 422 dengan daftar kolom yang harus diperbaiki. |
| Tanpa sesi sah di endpoint pengelola | Permintaan itu saja | Error 401. |

## 10. Strategi uji

Daftar ini adalah rencana. Belum ada yang dijalankan, sehingga belum ada hasil uji.

- Tiap layanan: dijalankan dengan `PORT` tertentu, lalu `GET /health` menjawab 200.
- Tiap layanan: variabel wajib dikosongkan, lalu layanan berhenti dengan pesan yang menyebut nama variabel.
- Tiap image: berhasil dibangun dari Dockerfile dan berjalan sebagai container.
- Migrasi: berhasil di database kosong dan aman dijalankan ulang. Batasan menolak kode kamar duplikat, harga negatif, nilai di luar daftar, kamar `verified` tanpa harga, dan `status_source` kosong.
- Penerusan: permintaan ke `/api/health` lewat `kost-web` sampai ke `kost-api`, dan `Set-Cookie` tidak hilang.
- `kost-ml`: endpoint model tanpa token ditolak 401; `/docs` dan `/health` tetap terbuka.
- Kontrak: dokumen `/docs` milik `kost-ml` dicocokkan dengan `docs/api-contract.md`.
- Alat: Vitest untuk `web`, Vitest dengan Supertest untuk `api`, pytest untuk `ml` **[asumsi]**.
- Bukti uji disimpan di `docs/testing/`.

## 11. Keputusan desain

### 11.1 Sudah dipilih

Dipilih pemilik repo pada 15 November 2026. Baris berstatus asumsi juga tercatat di `docs/keputusan.md`.

| No | Keputusan | Pilihan | Status |
| --- | --- | --- | --- |
| 1 | Endpoint kesehatan | `/health` saja, tanpa `/healthz` dan tanpa alias | diputuskan |
| 2 | Bahasa `web` dan `api` | JavaScript | asumsi; Fawwaz dan Darren |
| 3 | Akses database dan migrasi | Driver `pg` dengan SQL dan berkas migrasi SQL | diputuskan |
| 4 | Server `kost-web` | nginx. Cadangan: server Node kecil | diputuskan |
| 5 | Gaya kontrak | Awalan `/api`, field `snake_case`, validasi 422 | diputuskan |
| 6 | Harga saat draf | Boleh kosong saat draf, wajib saat `verified` | diputuskan |
| 7 | Penanda data simulasi | Nilai `simulated` di `data_source`, ditambah kolom `status_source` untuk status hunian | diputuskan |
| 8 | Fasilitas kamar | `text[]` | diputuskan |
| 9 | Foto | Bucket baca publik; 5 MB; 8 foto per kamar; JPEG, PNG, WebP | diputuskan |
| 10 | Login | Username, argon2id, sesi 7 hari | asumsi; Fawwaz dan Darren |
| 11 | Perlindungan lintas situs | `SameSite=Lax` dan pemeriksaan `Origin` | diputuskan |
| 12 | Kontak dan lokasi | Dari environment `kost-api`, disajikan `GET /api/site` | diputuskan |
| 13 | Alat uji dan perintah | Vitest; Vitest dengan Supertest; pytest | asumsi; Fawwaz dan Darren |
| 14 | Hal kecil | Header `X-Service-Token`; artefak model ikut di image; tanpa endpoint hapus kamar; QR Code dibuat di `web` | diputuskan |
| 15 | `DATABASE_URL` | Connection string pooler Supabase. Mode pooler diputuskan di spec 12 | diputuskan |

Perintah untuk keputusan 13:

| Layanan | dev | build | test | pipeline |
| --- | --- | --- | --- | --- |
| `web` | `npm run dev` | `npm run build` | `npm test` | — |
| `api` | `npm run dev` | — | `npm test` | — |
| `ml` | `uvicorn app.main:app --reload` | — | `pytest` | `python -m pipelines.<nama>` |

### 11.2 Masih usulan

Dipakai sebagai bawaan, tetapi belum dipilih secara eksplisit:

- Kolom `is_active` di `rooms`, dan kamar tidak dihapus dari database.
- Dua tabel umum untuk data acuan kamar paling diminati. Bentuk akhirnya menunggu definisi dari PIC.
- `GET /api/health`, yaitu `/health` milik `kost-api` di bawah awalan `/api`, untuk menguji penerusan. Ini bukan alias: `/health` di origin publik dijawab `kost-web` sendiri.
- Row Level Security tanpa policy di semua tabel.
- Batas kecil di kontrak: pola dan panjang kode kamar, panjang teks, jumlah riwayat chat, dan `simulated_status_count` di ringkasan dashboard.

## 12. Risiko dan hal yang perlu diverifikasi di spec 12

- **Penerusan `/api` oleh nginx ke layanan Cloud Run lain.** Penerusan ini butuh header `Host` milik `kost-api` dan sambungan HTTPS ke upstream. Bila salah satu tidak terpenuhi, permintaan tidak sampai ke `kost-api`. Cadangan: `kost-web` memakai server Node kecil yang menyajikan berkas statis dan meneruskan `/api`.
- **Mode pooler Supabase.** `DATABASE_URL` sudah ditetapkan memakai connection string pooler. Mode session atau transaction dipilih di spec 12.
- **Alasan `/health`.** Halaman known issues Cloud Run menyatakan sebagian path berakhiran "z" dicadangkan dan menyarankan menghindarinya. Karena itu `/healthz` tidak dipakai. Path `/health` tetap perlu dicoba dari URL publik saat deploy.
- **Kuota dan batas paket gratis** Supabase, Cloud Run, dan Gemini perlu diperiksa pemilik akun sebelum dipakai.
- **Versi runtime** (Node.js dan Python) mengikuti Checklist Tech Stack Asah.
