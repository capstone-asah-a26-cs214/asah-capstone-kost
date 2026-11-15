# Kontrak API — Katalog Online Kamar Kost Umik Susi (A26-CS214)

> **Status:** v0.2, 15 November 2026. Bagian dari spec `project-foundation`. Disetujui pemilik repo sebagai acuan awal; pilihan stack di baliknya masih asumsi menurut `docs/keputusan.md`.
>
> Belum ada endpoint yang diimplementasikan. Kolom "Pemilik" menyebut spec yang mengimplementasikannya. Ubah berkas ini lebih dulu, baru kode yang memakainya.
>
> Hal bertanda **[usulan]** belum dipilih secara eksplisit. Daftarnya ada di `.kiro/specs/project-foundation/design.md` bagian 11.2.

## 1. Konvensi umum

### 1.1 Alamat

- Browser hanya memanggil `PUBLIC_BASE_URL`. Semua endpoint `kost-api` berada di bawah `/api` dan diteruskan oleh `kost-web` tanpa mengubah path.
- Endpoint `kost-ml` berada di akar `ML_BASE_URL` dan hanya dipanggil oleh `kost-api`.

### 1.2 Format

- Body request dan response memakai `application/json; charset=utf-8`, kecuali unggah foto yang memakai `multipart/form-data`.
- Nama field memakai `snake_case`.
- Waktu memakai ISO 8601 dalam UTC, misalnya `2026-11-15T03:00:00Z`. Tanggal memakai `YYYY-MM-DD`.
- Harga adalah bilangan bulat rupiah per bulan. `null` berarti belum diisi.
- Field yang tidak dikenal di body request ditolak dengan 422.

### 1.3 Nilai pilihan

| Field | Nilai | Arti |
| --- | --- | --- |
| `status` | `available`, `occupied`, `unconfirmed` | tersedia, terisi, belum terkonfirmasi |
| `house_location` | `front`, `back` | rumah depan, rumah belakang |
| `verification_status` | `draft`, `verified` | draf, sudah disetujui pengelola |
| `data_source` | `manager`, `interview`, `simulated` | sumber data kamar: diisi pengelola, dari wawancara, data simulasi |
| `status_source` | `manager`, `interview`, `simulated` | sumber status hunian: dari pengelola, dari wawancara, simulasi |
| `approval_status` | `draft`, `approved` | draf, sudah disetujui pengelola |

Label berbahasa Indonesia dibuat di `web`.

### 1.4 Bentuk response berhasil

- `kost-api`: `{ "data": ... }`. Untuk daftar: `{ "data": [...], "meta": { ... } }`.
- `kost-ml`: objek langsung tanpa pembungkus, karena hanya dipakai `kost-api`.
- Response 204 tidak punya body.

### 1.5 Bentuk error

Sama untuk ketiga layanan:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Data belum lengkap atau tidak sesuai.",
    "details": [
      { "field": "monthly_price", "message": "Harga tidak boleh negatif." }
    ]
  }
}
```

- `code`: kode tetap dari tabel di bawah, dipakai program.
- `message`: kalimat berbahasa Indonesia untuk ditampilkan, menjelaskan apa yang harus diperbaiki.
- `details`: hanya ada pada `VALIDATION_ERROR`. Satu entri per kolom yang salah.
- Error tidak pernah memuat stack trace, query, secret, atau isi cookie.

### 1.6 Kode error

| HTTP | `code` | Kapan |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | Body bukan JSON yang sah. |
| 401 | `UNAUTHENTICATED` | Endpoint pengelola tanpa sesi sah, atau endpoint model tanpa token layanan yang benar. |
| 401 | `INVALID_CREDENTIALS` | Login gagal. Pesan tidak menyebut bagian mana yang salah. |
| 403 | `FORBIDDEN_ORIGIN` | Permintaan pengubah data datang dari origin selain `WEB_ORIGIN`. |
| 404 | `NOT_FOUND` | Data tidak ada, atau tidak boleh tampil di publik. |
| 409 | `DUPLICATE_ROOM_CODE` | Kode kamar sudah dipakai. |
| 409 | `PHOTO_LIMIT_REACHED` | Jumlah foto kamar sudah mencapai batas. |
| 413 | `PAYLOAD_TOO_LARGE` | Ukuran berkas atau body melebihi batas. |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Format berkas tidak diterima. |
| 422 | `VALIDATION_ERROR` | Isi request tidak memenuhi aturan. |
| 429 | `RATE_LIMITED` | Terlalu banyak permintaan. |
| 500 | `INTERNAL_ERROR` | Kesalahan tak terduga di layanan. |
| 502 | `UPSTREAM_ERROR` | Storage atau layanan lain menjawab dengan error. |
| 503 | `SERVICE_UNAVAILABLE` | Database tidak terjangkau, atau model belum siap. |
| 504 | `UPSTREAM_TIMEOUT` | Layanan lain tidak menjawab dalam batas waktu. |

Semua endpoint bisa menjawab 500. Kode ini tidak diulang di tiap tabel endpoint.

### 1.7 Endpoint kesehatan

Berlaku untuk ketiga layanan. Pemilik: `project-foundation`.

| Endpoint | Layanan | Keterangan |
| --- | --- | --- |
| `GET /health` | `kost-web`, `kost-api`, `kost-ml` | Wajib menurut `CLAUDE.md` bagian 11. Tidak ada `/healthz`. |
| `GET /api/health` | `kost-api` lewat `kost-web` | `/health` milik `kost-api` di bawah awalan `/api`, untuk memeriksa penerusan **[usulan]**. |

Request: tanpa body, tanpa sesi, tanpa token.

Response 200:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `status` | string | Selalu `ok`. |
| `service` | string | `kost-web`, `kost-api`, atau `kost-ml`. |
| `version` | string | Versi atau penanda build. |
| `time` | string | Waktu server. |

Endpoint ini tidak menyentuh database, Storage, atau Gemini. Pada `kost-web`, nginx menjawab dengan field `status` dan `service` saja.

## 2. Objek bersama

### 2.1 `Photo`

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `id` | string (uuid) | |
| `url` | string | URL foto yang bisa dimuat browser. |
| `alt_text` | string atau null | |
| `sort_order` | integer | Nilai terkecil adalah foto sampul. |

### 2.2 `RoomSummary` (publik)

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `code` | string | Kode kamar unik. |
| `name` | string atau null | Label opsional. |
| `room_type` | string | |
| `monthly_price` | integer | Rupiah per bulan. |
| `facilities` | array string | Boleh kosong. |
| `house_location` | string | Lihat 1.3. |
| `has_ac` | boolean | |
| `status` | string | Lihat 1.3. |
| `status_updated_at` | string | Waktu perubahan status terakhir. |
| `updated_at` | string | Waktu pembaruan data terakhir. |
| `is_simulated` | boolean | `true` bila `data_source` bernilai `simulated`. Tampilan wajib memberi label. |
| `is_status_simulated` | boolean | `true` bila `status_source` bernilai `simulated`. Tampilan wajib memberi label pada status. |
| `cover_photo` | `Photo` atau null | |

### 2.3 `RoomDetail` (publik)

Semua field `RoomSummary`, ditambah:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `photos` | array `Photo` | Terurut menurut `sort_order`. Boleh kosong. |

### 2.4 `RoomAdmin` (pengelola)

Semua field `RoomDetail`, ditambah:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `id` | string (uuid) | Dipakai di path endpoint pengelola. |
| `data_source` | string | Lihat 1.3. |
| `status_source` | string | Lihat 1.3. |
| `verification_status` | string | Lihat 1.3. |
| `is_active` | boolean | |
| `created_at` | string | |

Pada `RoomAdmin`, `monthly_price` boleh `null` selama kamar masih draf.

### 2.5 `PopularReference`

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `definition` | string | Definisi "paling diminati" yang disetujui pengelola. |
| `metric_label` | string | Nama ukuran yang dipakai. |
| `period_start` | string (tanggal) | |
| `period_end` | string (tanggal) | |
| `source` | string | Asal data acuan. |
| `approved_at` | string | |

Versi pengelola menambah `id`, `approval_status`, `created_at`, `updated_at`, dan `items`.

### 2.6 `PopularItem`

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `rank` | integer | Mulai dari 1. Nilai sama berarti seri. |
| `metric_value` | number atau null | Nilai yang menjadi dasar peringkat. |
| `room` | `RoomSummary` | Versi pengelola memakai `room_id` dan `note`. |

Bentuk `PopularReference` dan `PopularItem` masih sementara sampai PIC mengonfirmasi definisi dan periodenya.

## 3. Endpoint publik (`kost-api`)

Tanpa sesi. Tidak ada endpoint publik yang mengembalikan data pengelola, kamar draf, atau kamar tidak aktif.

### 3.1 `GET /api/site`

Informasi usaha dari konfigurasi. Pemilik: `public-catalog`.

Request: tanpa parameter.

Response 200, `data`:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `name` | string | Nama kost. |
| `address` | string | Alamat teks. Selalu ada, supaya tetap tampil saat peta gagal dimuat. |
| `map` | objek atau null | `latitude` (number), `longitude` (number). `null` bila titik peta belum diisi. |
| `whatsapp_number` | string atau null | Nomor usaha dalam format internasional tanpa tanda plus. `null` bila belum diisi. |
| `public_base_url` | string | Dasar tautan berbagi dan QR Code. |

Error: tidak ada yang khusus.

Catatan: QR Code dibuat di `web` dari `public_base_url`. Tidak ada endpoint QR Code.

### 3.2 `GET /api/rooms`

Daftar kamar katalog. Pemilik: `public-catalog`.

Request: tanpa parameter. Parameter filter dicadangkan untuk spec tambahan `room-filter` dan belum berlaku.

Response 200:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `data` | array `RoomSummary` | Hanya kamar aktif dan `verified`. Terurut menurut `code`. Boleh kosong. |
| `meta.total` | integer | Jumlah kamar di `data`. |
| `meta.generated_at` | string | Waktu response dibuat. |

Error: 503 `SERVICE_UNAVAILABLE`.

Catatan: katalog kosong dijawab 200 dengan `data` kosong, bukan 404.

### 3.3 `GET /api/rooms/{code}`

Detail satu kamar. Pemilik: `public-catalog`.

Request: `code` di path, tidak membedakan huruf besar dan kecil.

Response 200, `data`: `RoomDetail`.

Error:

| HTTP | `code` | Kapan |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Kode tidak dikenal, kamar tidak aktif, atau kamar masih draf. Ketiganya dijawab sama. |
| 503 | `SERVICE_UNAVAILABLE` | Database tidak terjangkau. |

### 3.4 `GET /api/popular-rooms`

Kamar paling diminati dari data acuan yang disetujui. Pemilik: `popular-rooms`.

Request: tanpa parameter.

Response 200, `data`:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `reference` | `PopularReference` atau null | `null` bila belum ada data acuan yang disetujui. |
| `items` | array `PopularItem` | Terurut menurut `rank`. Kosong bila `reference` bernilai `null`. Hanya kamar aktif dan `verified`. |

Error: 503 `SERVICE_UNAVAILABLE`.

Catatan: data acuan yang belum ada dijawab 200 dengan `reference` bernilai `null`, supaya tampilan bisa memberi keterangan yang jelas.

### 3.5 `POST /api/chat`

Pertanyaan calon penghuni ke chatbot. Pemilik: `model-service-chatbot`.

Request:

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `message` | string | ya | 1 sampai 500 karakter setelah spasi tepi dibuang. |
| `history` | array | tidak | Paling banyak 6 entri **[usulan]**. Tiap entri: `role` (`user` atau `assistant`) dan `content` (string, paling banyak 500 karakter). |

Server tidak menyimpan percakapan. Riwayat dikirim ulang oleh `web` bila diperlukan untuk klarifikasi.

Response 200, `data`:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `reply` | string | Teks jawaban. |
| `reply_type` | string | `answer`, `clarification`, atau `fallback`. |
| `fallback_reason` | string atau null | Terisi hanya bila `reply_type` bernilai `fallback`: `no_data`, `low_confidence`, `out_of_scope`, `timeout`, `quota_exhausted`, `provider_error`, atau `ml_unavailable`. |
| `intent` | string atau null | Kategori pertanyaan. `null` bila layanan model tidak terjangkau. |
| `room_codes` | array string | Kode kamar yang menjadi dasar jawaban. Boleh kosong. |
| `suggest_contact` | boolean | `true` bila pengguna sebaiknya diarahkan ke pengelola. |

Error:

| HTTP | `code` | Kapan |
| --- | --- | --- |
| 422 | `VALIDATION_ERROR` | Pesan kosong atau terlalu panjang. |
| 429 | `RATE_LIMITED` | Terlalu banyak pesan. |

Catatan: gangguan `kost-ml` atau Gemini bukan error HTTP. `kost-api` tetap menjawab 200 dengan `reply_type` bernilai `fallback`.

## 4. Endpoint pengelola (`kost-api`)

Aturan untuk semua endpoint di bagian ini, kecuali login:

- Wajib cookie sesi yang sah. Tanpa itu: 401 `UNAUTHENTICATED`.
- Permintaan pengubah data dari origin lain: 403 `FORBIDDEN_ORIGIN`.
- Database tidak terjangkau: 503 `SERVICE_UNAVAILABLE`.
- Response tidak boleh disimpan cache.

Ketiga kode di atas tidak diulang di tiap tabel.

### 4.1 `POST /api/admin/auth/login`

Pemilik: `admin-auth`.

Request:

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `username` | string | ya | Tidak kosong. |
| `password` | string | ya | Tidak kosong. |

Response 200, `data`:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `user.id` | string (uuid) | |
| `user.username` | string | |
| `user.display_name` | string atau null | |
| `expires_at` | string | Waktu sesi berakhir. |

Response juga memasang cookie sesi `HttpOnly`. Token sesi tidak pernah ada di body.

Error:

| HTTP | `code` | Kapan |
| --- | --- | --- |
| 401 | `INVALID_CREDENTIALS` | Username atau kata sandi salah, atau akun tidak aktif. |
| 422 | `VALIDATION_ERROR` | Kolom kosong. |
| 429 | `RATE_LIMITED` | Terlalu banyak percobaan login. |

### 4.2 `POST /api/admin/auth/logout`

Pemilik: `admin-auth`.

Request: tanpa body.

Response 204. Sesi dicabut dan cookie dihapus. Tanpa sesi pun tetap 204.

### 4.3 `GET /api/admin/auth/session`

Memeriksa sesi yang sedang berjalan. Pemilik: `admin-auth`.

Response 200, `data`: sama dengan response login.

Error: 401 `UNAUTHENTICATED`.

### 4.4 `GET /api/admin/rooms`

Semua kamar, termasuk draf dan tidak aktif. Pemilik: `room-management`.

Request, query opsional:

| Parameter | Nilai |
| --- | --- |
| `verification_status` | `draft` atau `verified` |
| `is_active` | `true` atau `false` |

Response 200: `data` berupa array `RoomAdmin`, `meta.total` berupa integer.

Error: 422 `VALIDATION_ERROR` bila nilai query tidak dikenal.

### 4.5 `POST /api/admin/rooms`

Menambah kamar. Pemilik: `room-management`.

Request:

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `code` | string | ya | 1 sampai 20 karakter: huruf, angka, tanda hubung **[usulan]**. Unik. |
| `name` | string atau null | tidak | Paling banyak 60 karakter. |
| `room_type` | string | ya | 1 sampai 60 karakter. |
| `monthly_price` | integer atau null | bersyarat | Tidak negatif. Wajib bila `verification_status` bernilai `verified`. |
| `facilities` | array string | ya | Boleh kosong. Tiap entri tidak kosong. |
| `house_location` | string | ya | Lihat 1.3. |
| `has_ac` | boolean | ya | |
| `status` | string | tidak | Lihat 1.3. Bawaan `unconfirmed`. |
| `status_source` | string | ya | Lihat 1.3. |
| `data_source` | string | ya | Lihat 1.3. |
| `verification_status` | string | tidak | Lihat 1.3. Bawaan `draft`. |

Response 201, `data`: `RoomAdmin`.

Error:

| HTTP | `code` | Kapan |
| --- | --- | --- |
| 409 | `DUPLICATE_ROOM_CODE` | Kode sudah dipakai kamar lain. |
| 422 | `VALIDATION_ERROR` | Kolom wajib kosong, harga negatif, atau nilai di luar daftar. |

### 4.6 `GET /api/admin/rooms/{id}`

Pemilik: `room-management`.

Response 200, `data`: `RoomAdmin`.

Error: 404 `NOT_FOUND`.

### 4.7 `PATCH /api/admin/rooms/{id}`

Mengubah sebagian data kamar, termasuk menonaktifkan kamar lewat `is_active`. Pemilik: `room-management`.

Request: satu atau lebih field dari 4.5, ditambah `is_active` (boolean). Aturan tiap field sama dengan 4.5.

Response 200, `data`: `RoomAdmin` setelah perubahan.

Error:

| HTTP | `code` | Kapan |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Kamar tidak ada. |
| 409 | `DUPLICATE_ROOM_CODE` | Kode baru sudah dipakai. |
| 422 | `VALIDATION_ERROR` | Body kosong atau isinya tidak memenuhi aturan. |

Catatan: tidak ada endpoint hapus kamar. Bila `status` berubah, `status_updated_at` ikut diperbarui.

### 4.8 `PATCH /api/admin/rooms/{id}/status`

Pembaruan ketersediaan dengan satu langkah. Pemilik: `room-management`.

Request:

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `status` | string | ya | Lihat 1.3. |
| `status_source` | string | tidak | Lihat 1.3. Bawaan `manager`, karena perubahan ini dilakukan pengelola. |

Response 200, `data`: `RoomAdmin` dengan `status_updated_at` yang baru.

Error: 404 `NOT_FOUND`, 422 `VALIDATION_ERROR`.

### 4.9 `POST /api/admin/rooms/{id}/photos`

Mengunggah satu foto. Pemilik: `room-management`.

Request `multipart/form-data`:

| Bagian | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `file` | berkas | ya | JPEG, PNG, atau WebP. Paling besar 5 MB. |
| `alt_text` | string | tidak | Paling banyak 120 karakter. |

Response 201, `data`: `Photo`.

Error:

| HTTP | `code` | Kapan |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Kamar tidak ada. |
| 409 | `PHOTO_LIMIT_REACHED` | Kamar sudah punya 8 foto. |
| 413 | `PAYLOAD_TOO_LARGE` | Berkas melebihi batas. |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Format tidak diterima. |
| 422 | `VALIDATION_ERROR` | Bagian `file` tidak ada. |
| 502 | `UPSTREAM_ERROR` | Storage menolak atau gagal. |

### 4.10 `PATCH /api/admin/rooms/{id}/photos/{photo_id}`

Pemilik: `room-management`.

Request: `alt_text` (string atau null) dan/atau `sort_order` (integer, tidak negatif).

Response 200, `data`: `Photo`.

Error: 404 `NOT_FOUND`, 422 `VALIDATION_ERROR`.

### 4.11 `DELETE /api/admin/rooms/{id}/photos/{photo_id}`

Pemilik: `room-management`.

Response 204.

Error: 404 `NOT_FOUND`, 502 `UPSTREAM_ERROR`.

### 4.12 `GET /api/admin/dashboard/summary`

Ringkasan kamar. Pemilik: `room-dashboard`.

Response 200, `data`:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `total_active` | integer | Jumlah kamar aktif dan `verified`, sama dengan isi katalog. |
| `available` | integer | |
| `occupied` | integer | |
| `unconfirmed` | integer | |
| `draft_count` | integer | Kamar aktif yang masih draf. Tidak termasuk `total_active`. |
| `simulated_status_count` | integer | Kamar di `total_active` yang `status_source`-nya `simulated` **[usulan]**. Bila lebih dari nol, tampilan wajib memberi label bahwa angka status memuat simulasi. |
| `last_status_update_at` | string atau null | Waktu perubahan status paling baru. `null` bila belum ada kamar. |
| `generated_at` | string | Waktu response dibuat. |

Jumlah `available`, `occupied`, dan `unconfirmed` selalu sama dengan `total_active`.

Error: tidak ada yang khusus.

### 4.13 Data acuan kamar paling diminati

Pemilik: `popular-rooms`.

| Endpoint | Kegunaan | Berhasil |
| --- | --- | --- |
| `GET /api/admin/popular-rooms/references` | Daftar semua data acuan. | 200, array `PopularReference` versi pengelola |
| `POST /api/admin/popular-rooms/references` | Membuat data acuan baru sebagai draf. | 201 |
| `PUT /api/admin/popular-rooms/references/{id}` | Mengganti isi data acuan. Statusnya kembali ke draf. | 200 |
| `POST /api/admin/popular-rooms/references/{id}/approve` | Menyetujui data acuan. | 200 |
| `POST /api/admin/popular-rooms/references/{id}/unapprove` | Menarik persetujuan. | 200 |

Request `POST` dan `PUT`:

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `definition` | string | ya | Tidak kosong. |
| `metric_label` | string | ya | Tidak kosong. |
| `period_start` | string (tanggal) | ya | |
| `period_end` | string (tanggal) | ya | Tidak lebih awal dari `period_start`. |
| `source` | string | ya | Tidak kosong. |
| `items` | array | ya | Tiap entri: `room_id` (uuid), `rank` (integer, mulai 1), `metric_value` (number atau null), `note` (string atau null). Satu kamar hanya sekali. |

`approve` dan `unapprove` tidak punya body.

Error:

| HTTP | `code` | Kapan |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Data acuan tidak ada. |
| 422 | `VALIDATION_ERROR` | Kolom kosong, periode terbalik, kamar ganda, `room_id` tidak dikenal, atau menyetujui data acuan tanpa isi. |

## 5. Endpoint layanan model (`kost-ml`)

- Hanya dipanggil `kost-api`.
- Setiap endpoint di bagian ini wajib header `X-Service-Token` berisi `ML_SERVICE_TOKEN`. Tanpa itu, atau bila isinya salah: 401 `UNAUTHENTICATED`.
- `/health` dan `/docs` terbuka tanpa token.
- Response berhasil berupa objek langsung, tanpa pembungkus `data`.

### 5.1 `POST /classify`

Mengenali kategori satu pertanyaan. Pemilik: `question-classification`.

Request:

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `text` | string | ya | 1 sampai 500 karakter setelah spasi tepi dibuang. |

Response 200:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `intent` | string | Salah satu kategori dari dataset yang disepakati, atau `unknown` bila tidak bisa ditentukan. |
| `confidence` | number atau null | Antara 0 dan 1. `null` bila pengklasifikasi tidak menghasilkan nilai keyakinan. |
| `is_confident` | boolean | Keputusan layanan apakah hasil ini cukup yakin untuk dipakai. |
| `alternatives` | array | Kategori lain yang mungkin, tiap entri `intent` dan `confidence`. Boleh kosong. |
| `classifier.kind` | string | `trained` atau `generative`. |
| `classifier.version` | string | Penanda versi model atau prompt. |

Error:

| HTTP | `code` | Kapan |
| --- | --- | --- |
| 422 | `VALIDATION_ERROR` | Teks kosong atau terlalu panjang. |
| 503 | `SERVICE_UNAVAILABLE` | Pengklasifikasi belum siap dipakai. |
| 504 | `UPSTREAM_TIMEOUT` | Pengklasifikasi tidak menjawab dalam batas waktu. |

Kontrak ini berlaku untuk model yang dilatih sendiri maupun Gemini:

- Pemanggil hanya memakai `intent` dan `is_confident`. Ambang keyakinan adalah urusan dalam layanan.
- `confidence` dan `alternatives` boleh kosong, sehingga pengklasifikasi yang tidak menghasilkan probabilitas tetap memenuhi kontrak.
- `classifier.kind` hanya untuk pencatatan dan laporan evaluasi. Pemanggil tidak boleh bercabang berdasarkan nilainya.
- Daftar kategori berasal dari spec `chatbot-question-dataset` dan ditambahkan ke berkas ini setelah disepakati.

### 5.2 `POST /chat`

Menyusun jawaban chatbot dari fakta kamar. Pemilik: `model-service-chatbot`.

Request:

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `message` | string | ya | 1 sampai 500 karakter. |
| `history` | array | tidak | Sama dengan 3.5. |
| `rooms` | array | ya | Fakta kamar aktif dan `verified`. Boleh kosong. Tiap entri: `code`, `name`, `room_type`, `monthly_price`, `facilities`, `house_location`, `has_ac`, `status`, `status_updated_at`, `is_status_simulated`. |
| `site` | objek | ya | `name` dan `address`. |

`kost-api` yang mengisi `rooms` dan `site`, karena `kost-ml` tidak membaca database. Request tidak boleh memuat data pengelola, kamar draf, kamar dengan `data_source` bernilai `simulated`, atau data pribadi siapa pun.

Kamar dengan `is_status_simulated` bernilai `true` tetap dikirim, tetapi statusnya bukan fakta terverifikasi. Cara chatbot memperlakukannya ditetapkan di spec `model-service-chatbot`.

Response 200:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `reply` | string | Teks jawaban. |
| `reply_type` | string | `answer`, `clarification`, atau `fallback`. |
| `fallback_reason` | string atau null | `no_data`, `low_confidence`, `out_of_scope`, `timeout`, `quota_exhausted`, atau `provider_error`. |
| `intent` | string | Sama dengan 5.1. |
| `confidence` | number atau null | Sama dengan 5.1. |
| `is_confident` | boolean | Sama dengan 5.1. |
| `room_codes` | array string | Kode kamar yang dipakai untuk menjawab. |
| `generated_by` | string | `generative` atau `static_faq`. |
| `model` | string atau null | Nama model generatif yang dipakai. `null` untuk FAQ statis. |

Error: 422 `VALIDATION_ERROR`.

Catatan:

- Timeout, kuota habis, dan error Gemini dijawab 200 dengan `reply_type` bernilai `fallback`, bukan error HTTP.
- `kost-ml` hanya mengirim ke Gemini fakta kamar yang diperlukan untuk pertanyaan itu.
- `kost-api` meneruskan `reply`, `reply_type`, `fallback_reason`, `intent`, dan `room_codes` ke `web`. Field lain hanya untuk pencatatan di sisi server.

## 6. Yang sengaja tidak ada

- Endpoint prediksi harga. Ditambahkan hanya bila spec tambahan `price-prediction` dibuka.
- Parameter filter katalog dan endpoint analitik interaksi (spec tambahan).
- Endpoint pendaftaran akun, booking, pembayaran, atau data penghuni.
- Endpoint yang mengirim pesan WhatsApp. Tautan WhatsApp dibuat di `web`.
- Endpoint hapus kamar.

## 7. Riwayat perubahan

| Versi | Tanggal | Perubahan |
| --- | --- | --- |
| 0.1 | 15 November 2026 | Draf pertama, menunggu persetujuan. |
| 0.2 | 15 November 2026 | `/healthz` diganti `/health` tanpa alias. Tambah `status_source`, `is_status_simulated`, dan `simulated_status_count`. Keputusan desain yang sudah dipilih tidak lagi bertanda usulan. |
