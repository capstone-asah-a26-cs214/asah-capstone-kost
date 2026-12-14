# Kontrak API — Katalog Online Kamar Kost Umik Susi (A26-CS214)

> **Status:** v0.25, 14 Desember 2026 (perubahan sejak v0.5 tercatat di bagian 6). Versi 0.5 (17 November 2026, disetujui pemilik repo pada tanggal yang sama) menuliskan lima keputusan pemilik repo dari 16 November 2026 (riwayatnya di bagian 6). Bagian dari spec `project-foundation`. Frontend dan backend satu basis kode Next.js, sehingga kontrak hanya memuat route API `kost-web` dan kontrak `kost-web` ke `kost-ml`.
>
> Kolom pemilik menyebut spec yang mengimplementasikan endpoint. Ubah kontrak sebelum kode pemakainya.
>
> **[turunan]** berarti rincian yang diturunkan dari aturan pemilik repo dan belum dikonfirmasi satu per satu; daftarnya ada di `.kiro/specs/project-foundation/design.md` bagian "Design Decisions". **[belum terverifikasi]** berarti belum ditemukan di dokumentasi resmi.

## 1. Konvensi umum

### 1.1 Cakupan

| Kelompok | Pemanggil | Isi |
| --- | --- | --- |
| Route API publik `kost-web` | Browser, pemeriksa kesehatan | `GET /health`, `POST /api/chat`, `POST /api/chat/warmup`, `POST /api/whatsapp-clicks`, `POST /api/visits`, `POST /api/parse-room-query`, `GET /foto/...` |
| Route API pengelola `kost-web` | Browser dengan sesi pengelola | `POST /api/admin/rooms/{code}/photos`, `GET /pengelola/indikator/unduh` |
| Kontrak `kost-web` ke `kost-ml` | Hanya `kost-web` | `GET /health`, `POST /classify`, `POST /chat`, `POST /chat/suggestions`, `POST /predict-price`, `POST /audit-answer`, `POST /parse-room-query` |

Halaman dan Server Action bukan bagian kontrak ini. Keduanya dijelaskan di `design.md`.

### 1.2 Format

- Body request dan response memakai `application/json; charset=utf-8`. Pengecualian: `GET /foto/...` mengembalikan berkas gambar, `GET /pengelola/indikator/unduh` mengembalikan `text/csv; charset=utf-8`, unggah foto memakai `multipart/form-data`, dan body `POST /api/whatsapp-clicks` serta `POST /api/visits` dibaca sebagai JSON apa pun `Content-Type`-nya, karena `navigator.sendBeacon` mengirimnya sebagai `text/plain;charset=UTF-8` (bagian 2.4 dan 2.6; diterima pemilik repo, 21 November & 1 Desember 2026).
- Nama field memakai `snake_case`. Nama field di Firestore memakai `camelCase`; pemetaannya dilakukan `kost-web`.
- Waktu memakai ISO 8601 dalam UTC, misalnya `2026-11-15T03:00:00Z`.
- Harga adalah bilangan bulat rupiah per bulan.
- Field yang tidak dikenal di body request ditolak dengan 422.
- Response berhasil dari `kost-web` berbentuk `{ "data": ... }`, atau 204 tanpa body. Pengecualian: body `GET /health` datar, tanpa pembungkus `data` (bagian 2.1). Response berhasil dari `kost-ml` berupa objek langsung, karena hanya dipakai `kost-web`.

### 1.3 Bentuk dan kode error

Sama untuk kedua layanan:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Pesan belum diisi.",
    "details": [
      { "field": "message", "message": "Tulis pertanyaan lebih dulu." }
    ]
  }
}
```

- `code`: kode tetap dari tabel di bawah, dipakai program.
- `message`: kalimat berbahasa Indonesia untuk ditampilkan, menjelaskan apa yang harus diperbaiki.
- `details`: hanya ada pada `VALIDATION_ERROR`. Satu entri per kolom yang salah.
- Error tidak pernah memuat stack trace, token, isi cookie, atau data pribadi.

| HTTP | `code` | Kapan | Dipakai di |
| --- | --- | --- | --- |
| 400 | `BAD_REQUEST` | Body bukan JSON atau multipart yang sah. | Route API, `kost-ml` |
| 401 | `UNAUTHENTICATED` | Tanpa sesi sah atau tanpa claim admin. | Server Action, route pengelola |
| 403 | `FORBIDDEN` | Header `Origin` tidak ada, atau tidak cocok dengan host. | Route pengelola dan 2.7 |
| 404 | `NOT_FOUND` | Data atau berkas tidak ada. | Route API, Server Action |
| 409 | `DUPLICATE_ROOM_CODE` | Kode kamar sudah dipakai. | Server Action |
| 409 | `PHOTO_LIMIT_REACHED` | Jumlah foto kamar sudah mencapai batas. | Route pengelola |
| 413 | `PAYLOAD_TOO_LARGE` | Ukuran berkas atau body melebihi batas. | Route API, route pengelola |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Format berkas tidak diterima. | Route pengelola dan 2.7 |
| 422 | `VALIDATION_ERROR` | Isi request tidak memenuhi aturan. | Semua |
| 429 | `RATE_LIMITED` | Pengunjung ini sudah mencapai batas pesan chat hari ini. | `POST /api/chat` |
| 429 | `CHAT_DAILY_LIMIT_REACHED` | Batas pesan chat hari ini untuk semua pengunjung sudah tercapai. | `POST /api/chat` |
| 500 | `INTERNAL_ERROR` | Kesalahan tak terduga di layanan. | Semua |
| 502 | `UPSTREAM_ERROR` | Cloud Storage atau layanan lain menjawab dengan error. | Route API, Server Action |
| 503 | `SERVICE_UNAVAILABLE` | Firestore tidak terjangkau, sesi pengelola tidak bisa diperiksa karena Firebase Authentication tidak terjangkau, atau model belum siap. | Semua |
| 504 | `UPSTREAM_TIMEOUT` | Layanan lain tidak menjawab dalam batas waktu. | `kost-ml` |

Server Action tidak mengembalikan status HTTP. Kolom HTTP untuk baris Server Action hanya menunjukkan padanannya; yang dipakai adalah `code`, `message`, dan `details`.

Catatan untuk route dan aksi pengelola:

- Sesi yang tidak sah dan sesi yang tidak bisa diperiksa adalah dua hal berbeda. Sesi tidak sah, kedaluwarsa, atau tanpa claim admin dijawab `UNAUTHENTICATED`. Bila Firebase Authentication tidak terjangkau saat sesi diperiksa, jawabannya `SERVICE_UNAVAILABLE` dengan `message` untuk mencoba lagi; tidak ada data yang dibaca atau diubah, dan cookie sesi tidak dihapus.
- Pada route pengelola, permintaan tanpa header `Origin` ditolak sama seperti `Origin` yang tidak cocok: 403 `FORBIDDEN`, sebelum sesi diperiksa. Aturan ini tidak berlaku untuk `POST /api/whatsapp-clicks`, yang punya aturannya sendiri (bagian 2.4).

### 1.4 Nilai pilihan

Dipakai pada fakta kamar yang dikirim ke `kost-ml`.

| Field | Nilai | Arti |
| --- | --- | --- |
| `status` | `available`, `occupied`, `unconfirmed` | tersedia, terisi, belum terkonfirmasi |
| `house_location` | `front`, `back` | rumah depan, rumah belakang |

### 1.5 Hari dan periode

Batas harian chat dan hitungan klik WhatsApp memakai tanggal kalender dalam Waktu Indonesia Barat (UTC+7) **[turunan]**. "30 hari terakhir" berarti hari ini dan 29 hari sebelumnya.

## 2. Route API publik (`kost-web`)

Tanpa sesi. Tidak ada route di bagian ini yang mengembalikan data pengelola, kamar draf, atau kamar tidak aktif.

"Kamar publik" di bagian ini berarti kamar yang tampil di katalog: aktif dan berstatus verifikasi `verified`.

### 2.1 `GET /health`

Pemilik: `project-foundation`.

Request: tanpa body, tanpa sesi.

Response 200. Body datar, tanpa pembungkus `data`. Ini satu-satunya response berhasil `kost-web` yang tidak memakai bentuk `{ "data": ... }`. Field-nya sama dengan `GET /health` milik `kost-ml` (bagian 4.2).

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `status` | string | Selalu `ok`. |
| `service` | string | `kost-web`. |
| `version` | string | Versi atau penanda build. |
| `time` | string | Waktu server. |

Contoh bentuk (nilai `version` dan `time` hanya ilustrasi):

```json
{
  "status": "ok",
  "service": "kost-web",
  "version": "0.1.0",
  "time": "2026-11-15T03:00:00Z"
}
```

Route ini tidak menyentuh Firestore, Cloud Storage, atau `kost-ml`. Tidak ada `/healthz`.

### 2.2 `POST /api/chat`

Pertanyaan calon penghuni ke chatbot. Batas dan pengenal pengunjung milik `project-foundation`; isi jawaban milik `model-service-chatbot`.

Request:

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `message` | string | ya | 1 sampai 500 karakter setelah spasi tepi dibuang. |
| `history` | array | tidak | Paling banyak 6 entri. Tiap entri: `role` (`user` atau `assistant`) dan `content` (string, paling banyak 500 karakter). |

Server tidak menyimpan percakapan. Riwayat hanya hidup di memori tab browser: widget mengirim ulang paling banyak 6 entri terakhir (masing-masing dipangkas 500 karakter) bersama pesan baru, supaya `kost-ml` memahami pertanyaan lanjutan (spec `chatbot-conversation`, kontrak 0.11). Riwayat tidak disimpan di server, tidak ditulis ke log, dan tidak masuk `chatEvents`.

Body (T48, diterima pemilik repo, 22 November 2026):

- Panjang dalam "karakter" dihitung dalam code point Unicode, cara hitung Zod 4.6.7. Satu emoji umumnya satu karakter. `maxlength` di browser menghitung satuan UTF-16 dan menghitung emoji itu dua, jadi kotak teks dengan `maxlength="500"` tidak pernah melewati batas server.
- Body paling besar 64 KiB. Isian terbesar yang sah adalah 3.500 karakter, dan satu karakter yang ditulis sebagai escape JSON bisa sampai 12 byte. Body yang lebih besar dijawab 413 `PAYLOAD_TOO_LARGE` tanpa dibaca habis.

Pengenal pengunjung **[turunan]**:

- Pengunjung dikenali dari cookie `visitor` berisi ID acak. Cookie ini `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/api/chat`, berumur 24 jam, dan tidak ditandatangani.
- Pola ID: UUID versi 4 berhuruf kecil, misalnya `3f2b8c1e-9a4d-4e7b-8f21-6c0d5a9e1b34` (nilai ilustrasi).
- Bila request tidak membawa cookie itu, atau isinya bukan UUID versi 4 berhuruf kecil, server membuat UUID versi 4 baru dan memasangnya di response.
- ID ini tidak dikaitkan dengan data lain. Yang disimpan hanya ID, tanggal, dan jumlah pesan.

Batas (panjang pesan **[turunan]**; jumlah pesan keputusan pemilik repo, 3 Desember 2026, kontrak 0.14):

| Batas | Nilai | Jawaban saat tercapai |
| --- | --- | --- |
| Panjang pesan | 500 karakter | 422 `VALIDATION_ERROR` |
| Pesan per pengunjung per hari | 100 (sebelum 0.14: 20) | 429 `RATE_LIMITED` |
| Pesan per hari untuk semua pengunjung | 2.000 (sebelum 0.14: 500) | 429 `CHAT_DAILY_LIMIT_REACHED` |

- Yang dihitung adalah request yang lolos validasi, termasuk yang akhirnya dijawab dengan jawaban cadangan.
- Request yang ditolak karena batas tidak memanggil `kost-ml`.
- Batas harian semua pengunjung diperiksa lebih dulu. Bila kedua batas sama-sama tercapai, jawabannya 429 `CHAT_DAILY_LIMIT_REACHED`, bukan `RATE_LIMITED`.
- `message` pada kedua error 429 menyebut batas mana yang tercapai, kapan bisa mencoba lagi, dan mengarahkan ke tombol WhatsApp pengelola.

Response 200, `data`:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `reply` | string | Teks jawaban. Untuk `location`, teks disusun `kost-web` saat request (lihat di bawah tabel). |
| `reply_type` | string | Jenis tanggapan (kontrak 0.11): `greeting`, `thanks`, `smalltalk`, `answer`, `clarify`, `no_data`, `out_of_scope`, `handoff`, `fallback` (gangguan teknis), atau `location` (kontrak 0.15). Artinya sama dengan 4.4. |
| `fallback_reason` | string atau null | Wajib terisi bila `reply_type` bernilai `no_data`, `out_of_scope`, atau `fallback`; boleh terisi bila `handoff`; `null` untuk jenis lain. Nilai: `no_data`, `low_confidence`, `out_of_scope`, `timeout`, `quota_exhausted`, `provider_error`, atau `ml_unavailable`. |
| `intent` | string atau null | Kategori pertanyaan. `null` bila layanan model tidak terjangkau. |
| `room_codes` | array string | Kode kamar yang menjadi dasar jawaban. Boleh kosong. |
| `suggest_contact` | boolean | `true` bila `reply_type` bernilai `no_data`, `handoff`, atau `fallback`, dan (kontrak 0.16) bila `answer` dengan `partial: true`. Widget menampilkan tombol WhatsApp sebagai salah satu pilihan untuk `no_data`, dan menonjolkannya untuk `handoff` dan `fallback`. |
| `suggestions` | array string | 0 sampai 4 pertanyaan pendek (masing-masing 1 sampai 40 karakter) dari `kost-ml`, dipilih hanya dari topik yang ada datanya. Widget menampilkannya sebagai pil yang bisa diketuk. Kosong bila `kost-ml` tidak terjangkau. |
| `maps_url` | string atau null | Kontrak 0.15. Hanya untuk `location`: `KOST_MAPS_URL`, atau tautan Google Maps dari `KOST_MAP_LAT`/`KOST_MAP_LNG` bila URL tidak ada; `null` bila keduanya tidak ada. `null` untuk semua jenis lain. Widget menampilkannya sebagai tombol "Buka di Google Maps" yang membuka tab baru. |
| `partial` | boolean | Kontrak 0.16. `true` hanya untuk `answer` yang menjawab sebagian pertanyaan (4.4 langkah 8); widget lalu menampilkan tombol WhatsApp sebagai salah satu pilihan. `false` untuk semua jenis lain, dan bila `kost-ml` tidak mengirimnya. |

Jawaban `location` (kontrak 0.15, spec `chatbot-conversation` R14): teks `reply` dari `kost-ml` (templat tanpa alamat) diganti `kost-web` dengan teks yang disusun saat request:
- "{nama kost} beralamat di {KOST_ADDRESS}.";
- bila profil kost memuat kampus terdekat: "Kampus terdekat yang tercatat: {kampus}, sekitar {jarak} km.";
- bila `maps_url` terisi: "Tekan \"Buka di Google Maps\" untuk melihat peta.";
- penutup "Ada lagi yang ingin kakak tanyakan?".

`suggest_contact` bernilai `false`. Alamat tidak ditulis ke log maupun `chatEvents`.

Bila `kost-ml` yang menjawab masih memakai kontrak sebelum 0.11 (misalnya setelah rollback), `kost-web` memetakan nilainya: `clarification` menjadi `clarify`; `fallback` dengan `no_data` atau `low_confidence` menjadi `no_data`; `fallback` dengan `out_of_scope` menjadi `out_of_scope`; `fallback` lain tetap `fallback`; `suggestions` kosong.

Error:

| HTTP | `code` | Kapan |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | Body bukan JSON yang sah. |
| 413 | `PAYLOAD_TOO_LARGE` | Body lebih dari 64 KiB **[turunan]**. |
| 422 | `VALIDATION_ERROR` | Pesan kosong atau terlalu panjang, `history` tidak sesuai aturan, atau ada field yang tidak dikenal. |
| 429 | `RATE_LIMITED` | Batas per pengunjung tercapai, dan batas harian semua pengunjung belum. |
| 429 | `CHAT_DAILY_LIMIT_REACHED` | Batas harian semua pengunjung tercapai, termasuk bila batas per pengunjung juga tercapai. |

Catatan:

- Gangguan `kost-ml` atau Gemini bukan error HTTP. `kost-web` tetap menjawab 200 dengan `reply_type` bernilai `fallback` dan `suggestions` kosong. Ini termasuk saat `kost-ml` tidak terjangkau, menolak panggilan, atau melewati batas waktu (`ml_unavailable`).
- Bila Firestore tidak terjangkau, penghitung dan fakta kamar tidak bisa dibaca. `kost-web` tidak memanggil `kost-ml` dan menjawab 200 dengan `fallback_reason` bernilai `no_data`.
- `kost-web` yang membaca fakta kamar dari Firestore dan mengirimnya ke `kost-ml` (bagian 4.4).
- Setelah menghasilkan jawaban 200 (ketika Firestore terjangkau), `kost-web` mencatat metadata jawaban saja ke koleksi `chatEvents` (tanggal WIB, `intent`, `is_confident`, `generated_by`, `fallback_reason`, jumlah `room_codes`, jalur jawaban `answerPath` sejak kontrak 0.10, jenis tanggapan `replyType` sejak kontrak 0.11, penanda jawaban sebagian `partial` sejak kontrak 0.16 (boolean; `null` untuk event lama), dan waktu server; `answerPath` boleh bernilai `computed` sejak 0.16), tanpa teks pesan, riwayat, isi jawaban, ID pengunjung, atau IP; kegagalan pencatatan tidak mengganggu respons 200 (spec `model-service-chatbot`, 1 Desember 2026). Sejak 0.22 (spec `owner-insights`) `chatEvents` juga mencatat `nearestTopic`: `nearest_topic` dari `kost-ml` (4.4) bila nilainya ada di daftar tertutup, selain itu `null` (termasuk `kost-ml` sebelum 0.22 dan jawaban cadangan `kost-web`).
- Sejak 0.22 (spec `owner-insights`, keputusan pemilik repo 8 Desember 2026), setelah jawaban 200 yang sama `kost-web` juga menyimpan **teks jawaban** (bukan pertanyaan) ke koleksi `chatAnswers`: `text`, `replyType`, `answerPath`, `sourceIds`, `day` (WIB), `createdAt` (waktu server), dan `expiresAt` (`createdAt` + 90 hari, untuk kebijakan TTL Firestore). Sebelum disimpan, `KOST_ADDRESS` di teks diganti `[alamat]`; deret nomor telepon atau rekening, alamat email, dan tautan peta atau `wa.me` diganti `[disamarkan]`; teks dipotong paling banyak 2.000 karakter. `sourceIds` berisi `source_ids` dari `kost-ml` (paling banyak 10); id `faq-NN` diganti `faq:{id dokumen faqEntries}` dari entri yang dikirim pada urutan itu. Tidak disimpan: teks pesan, riwayat, saran, `maps_url`, ID pengunjung, cookie, IP, atau user agent. Request yang ditolak 400, 413, 422, atau 429 tidak menulis apa pun. Kegagalan penyimpanan tidak mengganggu respons 200.

### 2.3 `POST /api/chat/warmup`

Permintaan pemanasan yang dikirim widget chat saat dibuka, supaya `kost-ml` sudah hidup ketika pesan pertama dikirim. Pemilik: `project-foundation`; pemanggilnya dibuat spec `model-service-chatbot`.

Request: tanpa body. Body yang dikirim tidak dibaca.

Response (kontrak 0.11, spec `chatbot-conversation`): selalu 200, tidak di-cache (`Cache-Control: no-store`), juga saat `kost-ml` tidak terjangkau, Firestore tidak terjangkau, atau `ML_BASE_URL` kosong:

| Field `data` | Tipe | Keterangan |
| --- | --- | --- |
| `suggestions` | array string | 0 sampai 4 pertanyaan pendek untuk pil awal widget, dari `POST /chat/suggestions` milik `kost-ml` (bagian 4.4a). Kosong bila gagal, melewati `ML_TIMEOUT_SECONDS`, atau dibatasi cookie. |

Pembatas **[turunan]** (keputusan pemilik repo, 3 Desember 2026):

- Response memasang cookie `chat_warmup` (`HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/api/chat/warmup`, `Max-Age=30`). Selama cookie itu ada, route menjawab `suggestions: []` tanpa membaca Firestore dan tanpa memanggil `kost-ml`.
- Widget memanggil route ini paling banyak sekali per 30 detik per tab, dan memakai ulang saran terakhir dari memori tab.
- Pembatas ini bisa dilewati dengan membuang cookie. Risikonya diterima pemilik repo (`docs/keputusan.md`).

Catatan:

- Tanpa cookie `chat_warmup`, `kost-web` membaca kamar publik (tanpa kamar dengan sumber data simulasi), FAQ terverifikasi dan aktif, serta profil kost, tanpa cache. Kegagalan salah satu bacaan tidak fatal. Lalu `kost-web` memanggil `POST /chat/suggestions` dengan isi yang sama seperti `rooms`, `faq`, dan `profile` di 4.4. Panggilan ini sekaligus menyalakan instance `kost-ml`, menggantikan `GET /health`.
- Route ini tidak memanggil Gemini atau embedding, dan tidak mengurangi batas pesan.
- Tanpa `ML_BASE_URL`: `suggestions: []` tanpa membaca Firestore.

### 2.4 `POST /api/whatsapp-clicks`

Mencatat satu klik tombol WhatsApp pada sebuah kamar. Dasar bagian "Paling banyak ditanyakan". Pemilik: `project-foundation`; tombol dan tampilannya milik `public-catalog` dan `popular-rooms`.

Request:

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `room_code` | string | ya | Kode kamar publik. |
| `source` | string | tidak | Sumber promosi dari daftar tertutup: `poster`, `bagikan`, `tautan`, atau `langsung` (spec `business-indicators` & revisi pencabutan `label`, 1 Desember 2026; `?dari=label` diperlakukan sebagai `langsung`). Jika disertakan, ikut menambah counter `bySource.{source}` di dokumen `whatsappClickDays/{YYYY-MM-DD}` yang sama. Hitungan per kamar (`counts.{code}`) dan "Paling banyak ditanyakan" tidak berubah. |

Body dan `Content-Type` (T46, diterima pemilik repo, 21 November 2026):

- Tombol WhatsApp (spec `public-catalog`) mengirim `navigator.sendBeacon("/api/whatsapp-clicks", JSON.stringify({ room_code }))`. Dengan body string, browser mengirim `Content-Type: text/plain;charset=UTF-8`. Jenis ini tidak memicu preflight dan tidak ditolak `sendBeacon`.
- Route membaca body sebagai JSON apa pun `Content-Type`-nya, jadi `application/json` juga diterima.
- Body paling besar 1 KiB. Body yang lebih besar dianggap tidak sah.

Response: selalu 204 tanpa body. Response tidak menunjukkan apakah klik dihitung.

Klik tidak dihitung bila:

- body tidak sah atau `room_code` bukan kamar publik;
- request membawa cookie sesi pengelola yang sah;
- header `Origin` ada dan tidak cocok dengan host;
- Firestore tidak terjangkau.

Catatan:

- Browser mengirim request ini tanpa menunggu jawabannya. Tombol WhatsApp adalah tautan biasa, sehingga percakapan tetap terbuka walaupun pencatatan gagal.
- Yang disimpan hanya kode kamar dan tanggal. Tidak ada alamat IP, user agent, cookie, atau pengenal pengunjung.
- Klik berulang dari pengunjung yang sama dihitung semua **[turunan]**.
- Tidak ada endpoint yang mengirim pesan WhatsApp.

### 2.5 `GET /foto/{code}/{photo_id}/{file}`

Menyajikan satu turunan foto kamar dari bucket privat. Pemilik: `project-foundation`.

Request:

| Bagian path | Aturan |
| --- | --- |
| `code` | Kode kamar. |
| `photo_id` | ID foto dari dokumen kamar. |
| `file` | `thumb.webp`, `large.webp`, atau `og.jpg`. |

Aturan akses:

| Keadaan | Jawaban |
| --- | --- |
| Kamar publik dan `photo_id` terdaftar di kamar itu | 200, `Cache-Control: public` berumur panjang |
| Kamar draf atau tidak aktif, request membawa sesi pengelola yang sah | 200, `Cache-Control: private, no-store` |
| Selain itu | 404 |

Response 200: isi berkas, dengan `Content-Type` sesuai berkas (`image/webp` atau `image/jpeg`). Berkas tidak pernah berubah; foto baru selalu mendapat `photo_id` baru.

Error:

| HTTP | `code` | Kapan |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Path tidak sesuai pola, kamar atau foto tidak ada, atau kamar bukan kamar publik dan tidak ada sesi pengelola. Semuanya dijawab sama. |
| 502 | `UPSTREAM_ERROR` | Cloud Storage gagal. |
| 503 | `SERVICE_UNAVAILABLE` | Firestore tidak terjangkau. |

Catatan: salinan foto yang sudah tersimpan di browser tetap bisa tampil setelah kamar ditarik dari katalog, sampai umur cache-nya habis.

### 2.6 `POST /api/visits`

Mencatat satu kunjungan halaman publik (`/`, `/kamar/{code}`, atau `/biaya-dan-aturan`) beserta sumber promosi dan saringan aktif di katalog. Pemilik: `business-indicators` (disetujui pemilik repo, 1 Desember 2026; diperluas oleh `kost-faq`, 2 Desember 2026).

Request:

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `page` | string | ya | `katalog`, `kamar`, atau `biaya_dan_aturan`. |
| `room_code` | string | wajib jika `page = kamar`; dilarang jika `page = katalog` atau `biaya_dan_aturan` | Kode kamar publik. |
| `source` | string | ya | Daftar tertutup: `poster`, `bagikan`, `tautan`, atau `langsung` (`?dari=label` diperlakukan sebagai `langsung`). |
| `filters` | objek | opsional jika `page = katalog`; dilarang jika `page = kamar` atau `biaya_dan_aturan` | Flag boolean ketat: `ac`, `kmd`, `rumah`, `tersedia`. |

Body dan perlindungan (mengikuti bagian 2.4 / T46):

- Body dibaca sebagai JSON apa pun `Content-Type`-nya (mendukung `navigator.sendBeacon` dengan `text/plain;charset=UTF-8` dan `application/json`).
- Body paling besar 1 KiB. Field tidak dikenal ditolak oleh skema ketat.
- Header `Origin` boleh tidak ada; bila ada, wajib cocok dengan host (`"null"` dan host asing ditolak).

Response: selalu `204` tanpa body dengan `Cache-Control: no-store`. Response tidak menunjukkan apakah kunjungan dihitung.

Kunjungan tidak dihitung bila:

- body tidak sah, nilai di luar daftar tertutup, atau `room_code` (pada `page = kamar`) bukan kamar publik;
- request membawa cookie sesi pengelola yang sah atau sesi tidak bisa diperiksa (cookie tidak pernah dihapus);
- header `Origin` ada dan tidak cocok dengan host;
- Firestore tidak terjangkau.

Catatan:

- Counter harian WIB (`UTC+7`) di-increment atomik pada dokumen `visitDays/{YYYY-MM-DD}` (`sources`, `pages`, `rooms`, `filters`, `updatedAt`).
- Tidak menyimpan alamat IP, user agent, referrer, atau ID pengunjung, dan tidak mencetaknya ke log.
- Browser tanpa JavaScript tidak mengirim permintaan ini (batas diterima). Kegagalan pencatatan tidak mengganggu tampilan halaman.

### 2.7 `POST /api/parse-room-query`

Pemilik `natural-language-room-search`. Terbuka tanpa sesi untuk formulir pencarian opsional. Wajib `Origin` dengan host yang cocok. Body JSON tepat satu kolom `query` sesuai 4.8, maksimal 2.048 byte. Pola email atau deret sembilan digit menyerupai telepon ditolak sebelum menghubungi layanan privat. Tidak mencatat teks, menulis cookie, menambah riwayat atau mengirim data kamar.

Respons 200 berisi `data` dengan hasil 4.8, tanpa teks masukan, daftar kamar atau tautan buatan layanan. Semua respons memakai `Cache-Control: no-store`. Browser hanya membuat URL saringan dari kriteria yang divalidasi. GET biasa tetap tersedia.

| HTTP | Kode | Kondisi |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | JSON kosong atau rusak |
| 403 | `FORBIDDEN` | Asal hilang atau tidak cocok |
| 413 | `PAYLOAD_TOO_LARGE` | Melebihi batas byte |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Format selain `application/json` |
| 422 | `VALIDATION_ERROR` | Teks atau skema tidak sah, termasuk pola kontak |
| 503 | `SERVICE_UNAVAILABLE` | Parser belum aktif, gagal, melewati batas waktu atau memberi bentuk tak sah |

## 3. Route API pengelola (`kost-web`)

### 3.1 `POST /api/admin/rooms/{code}/photos`

Mengunggah satu foto kamar. Pemilik: `project-foundation` (route dan olah foto); form unggah milik `room-management`.

Unggah foto memakai route handler, bukan Server Action. Hapus foto, urutan foto, dan teks alternatif tetap lewat Server Action.

Request: `multipart/form-data`.

| Bagian | Wajib | Aturan |
| --- | --- | --- |
| `file` | ya | Satu berkas JPEG, PNG, atau WebP, paling besar 5 MB. Jenis berkas diperiksa dari isinya. |
| `alt_text` | tidak | Paling banyak 150 karakter. |

Browser memperkecil foto sebelum mengirim: sisi terpanjang paling besar 1600 px, dikodekan ulang sebagai JPEG **[turunan]**. Server tidak mengandalkan itu dan tetap memeriksa format dan ukuran.

Urutan pemeriksaan: `Origin`, sesi dan claim admin, kamar, ukuran, format, jumlah foto. Permintaan tanpa header `Origin` ditolak di langkah pertama, sebelum sesi diperiksa.

Response 201, `data`:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `id` | string | ID foto. |
| `alt_text` | string atau null | |
| `width`, `height` | bilangan bulat | Ukuran turunan besar. |
| `created_at` | string | |
| `urls.thumb`, `urls.large`, `urls.og` | string | Path `/foto/...` untuk tiap turunan. |

Error:

| HTTP | `code` | Kapan |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | Body bukan multipart yang sah. |
| 401 | `UNAUTHENTICATED` | Tanpa sesi sah atau tanpa claim admin. |
| 403 | `FORBIDDEN` | Header `Origin` tidak ada, atau tidak cocok dengan host. |
| 404 | `NOT_FOUND` | Kode kamar tidak dikenal. |
| 409 | `PHOTO_LIMIT_REACHED` | Kamar sudah punya 8 foto. |
| 413 | `PAYLOAD_TOO_LARGE` | Berkas lebih dari 5 MB. |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Bukan JPEG, PNG, atau WebP. |
| 422 | `VALIDATION_ERROR` | Bagian `file` tidak ada, atau `alt_text` terlalu panjang. |
| 502 | `UPSTREAM_ERROR` | Cloud Storage gagal. |
| 503 | `SERVICE_UNAVAILABLE` | Firestore tidak terjangkau, atau sesi tidak bisa diperiksa karena Firebase Authentication tidak terjangkau. Sebelum foto disimpan, tidak ada data yang berubah. Bila hasil penulisan entri foto tidak pasti (batas waktu, Firestore tidak terjangkau, atau transaksi ABORTED), foto mungkin sudah tersimpan: `message` meminta pengelola memuat ulang daftar foto sebelum mengunggah ulang (T53). |

Catatan: setelah foto tersimpan, halaman terkait diperbarui dengan cara yang sama seperti setelah Server Action.

### 3.2 `GET /pengelola/indikator/unduh`

Mengunduh data usaha dalam format CSV UTF-8 untuk analisis (termasuk bahan data primer spec 7). Pemilik: `business-indicators` (disetujui pemilik repo, 1 Desember 2026).

Query parameter:

| Parameter | Wajib | Nilai |
| --- | --- | --- |
| `jenis` | ya | `status` (riwayat perubahan status kamar) atau `harian` (rekap kunjungan, klik WhatsApp per sumber, dan saringan harian WIB). |

Pemeriksaan akses (`requireAdminRequest` dengan izin GET same-origin, **[turunan BI6]**):

- Tanpa cookie `__session`, `proxy.ts` mengalihkan `GET` dengan `307` ke `/pengelola/masuk`.
- Di route handler: `Origin` (bila ada) wajib cocok dengan host, `Sec-Fetch-Site` (bila ada) tidak boleh `cross-site` (ditolak `403 FORBIDDEN`), lalu cookie sesi dan claim admin diperiksa (`401 UNAUTHENTICATED` atau `503 SERVICE_UNAVAILABLE` bila Firebase Authentication tidak terjangkau, cookie tetap dibiarkan pada `503`).

Response `200`:

- `Content-Type: text/csv; charset=utf-8`
- `Content-Disposition: attachment; filename="kost-umik-susi-riwayat-status-YYYY-MM-DD.csv"` atau `rekap-harian-YYYY-MM-DD.csv`
- `Cache-Control: no-store`
- `X-Content-Type-Options: nosniff`
- Tanpa UID, email, nomor HP, atau data pribadi penghuni. Rincian kolom dan batas ada di `data/data-dictionary.md`.
- Sejak 0.22 (spec `owner-insights`): kedua berkas mendapat kolom terakhir `masa_uji_coba`: `ya` bila tanggal baris (WIB) lebih awal dari "tanggal mulai data resmi" di profil kost, `tidak` bila sama atau sesudahnya, dan kosong bila tanggal itu belum diisi. Kolom lain dan urutannya tidak berubah.
- Sejak 0.23 (`room-management` R12.10, keputusan pemilik repo 8 Desember 2026): berkas `status` melewati event yang kode kamarnya tidak punya dokumen kamar lagi. Bila ada yang dilewati, baris terakhir adalah baris keterangan dengan 9 kolom yang sama: `jenis` = `keterangan`, `ke` = "{n} baris riwayat dilewati karena kamarnya sudah dihapus", kolom lain kosong. Data `roomStatusEvents` tidak diubah.

Error (JSON bentuk 1.3, `Cache-Control: no-store`): `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `422 VALIDATION_ERROR` (bila `jenis` kosong atau bukan `status`/`harian`), `503 SERVICE_UNAVAILABLE` (Auth atau Firestore tidak terjangkau).

## 4. Kontrak `kost-web` ke `kost-ml`

### 4.1 Autentikasi

- `kost-ml` adalah layanan Cloud Run privat. Hanya service account `kost-web` yang diberi izin memanggilnya.
- `kost-web` menyertakan header `Authorization: Bearer <ID token>`. Audience token adalah URL `kost-ml`.
- Tidak ada token bersama. Header `X-Service-Token` dari v0.2 dihapus.
- Panggilan tanpa izin ditolak Cloud Run sebelum sampai ke `kost-ml`. Kode status dan body penolakan itu **[belum terverifikasi]** dan tidak mengikuti bentuk error di 1.3. `kost-web` memperlakukan setiap jawaban selain 2xx dengan bentuk yang dikenal sebagai layanan model tidak tersedia.
- Akibatnya `/docs` dan `/health` milik `kost-ml` juga tidak terbuka untuk umum. Skema OpenAPI-nya diekspor ke `docs/openapi.json` (bagian 4.5). Untuk mencoba endpoint, pengembang yang diberi izin membukanya lewat `gcloud run services proxy`.
- Di lokal, `kost-web` memanggil `kost-ml` lewat `http://127.0.0.1` tanpa token.

### 4.2 `GET /health`

Pemilik: `project-foundation`.

Response 200: sama dengan 2.1, dengan `service` bernilai `kost-ml`. Tidak memanggil Gemini. Sejak kontrak 0.11, pemanasan (bagian 2.3) memakai `POST /chat/suggestions`, bukan endpoint ini.

### 4.3 `POST /classify`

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
| 400 | `BAD_REQUEST` | Body bukan JSON yang sah, kosong, atau bukan `application/json` (sesuai 1.3). |
| 422 | `VALIDATION_ERROR` | Teks kosong atau terlalu panjang, bukan string, atau ada field yang tidak dikenal. |
| 503 | `SERVICE_UNAVAILABLE` | Pengklasifikasi belum siap dipakai. |
| 504 | `UPSTREAM_TIMEOUT` | Pengklasifikasi tidak menjawab dalam batas waktu. |

Kontrak ini berlaku untuk model yang dilatih sendiri maupun Gemini:

- Pemanggil hanya memakai `intent` dan `is_confident`. Ambang keyakinan adalah urusan dalam layanan.
- `confidence` dan `alternatives` boleh kosong, sehingga pengklasifikasi yang tidak menghasilkan probabilitas tetap memenuhi kontrak.
- `classifier.kind` hanya untuk pencatatan dan laporan evaluasi. Pemanggil tidak boleh bercabang berdasarkan nilainya.
- Daftar tujuh kategori intent yang disetujui pemilik repo (spec `chatbot-question-dataset`, 25 November 2026):

| `intent` | Cakupan topik |
| --- | --- |
| `price` | Harga sewa kamar bulanan, kisaran harga, perbandingan harga antar-kamar atau tipe. |
| `facilities` | Fasilitas kamar yang tercatat di katalog (AC, kasur, lemari, meja, kamar mandi, Wi-Fi, dll.). |
| `availability` | Ketersediaan kamar saat ini (tersedia, terisi, jumlah kamar kosong, waktu pembaruan status). |
| `location_and_contact` | Alamat kost, pembagian rumah depan/belakang, peta/tautan lokasi, dan cara menghubungi pengelola via WhatsApp. |
| `ambiguous_or_general` | Pertanyaan terlalu umum atau samar yang perlu klarifikasi sebelum dijawab. |
| `house_rules` | Aturan dan info umum kost (jam malam, tamu, parkir, listrik/air, deposit, khusus putra/putri, keamanan, dll.). |
| `out_of_scope` | Permintaan di luar cakupan aplikasi (booking, pembayaran/DP/transfer, negosiasi, keluhan, data pribadi, atau topik luar kost). |

- Nilai `unknown` **bukan** label kelas di dalam dataset; `unknown` hanya dikembalikan saat runtime ketika keyakinan pengklasifikasi di bawah ambang batas (`is_confident: false`). Bisa atau tidaknya pertanyaan dijawab ditentukan `POST /chat` saat berjalan dari fakta yang tersedia.

### 4.4 `POST /chat`

Menyusun jawaban chatbot dari fakta kamar, FAQ terverifikasi, dan profil kost. Pemilik: `model-service-chatbot` (diperluas oleh `kost-faq`, 2 Desember 2026, `chatbot-rag`, 3 Desember 2026, dan `chatbot-conversation`, 3 Desember 2026).

Request:

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `message` | string | ya | 1 sampai 500 karakter. |
| `history` | array | tidak | Sama dengan 2.2: paling banyak 6 entri, `content` paling banyak 500 karakter; lebih dari itu ditolak 422. |
| `rooms` | array | ya | Fakta kamar publik. Boleh kosong. Tiap entri: `code`, `name`, `room_type`, `monthly_price`, `facilities`, `house_location`, `has_ac`, `status`, `status_updated_at`, `is_status_simulated`, serta (sejak 0.18, opsional) `length_m` dan `width_m`: panjang dan lebar kamar dalam meter, angka lebih dari `0` dan paling besar `20`, atau `null`. `kost-ml` menganggap ukuran tercatat hanya bila keduanya ada. Sejak 0.20 (opsional): `available_from`, tanggal `YYYY-MM-DD` saat kamar terisi diperkirakan tersedia lagi, atau `null`; format lain ditolak 422. `kost-web` mengisinya hanya untuk kamar `occupied` dengan status bukan simulasi dan tanggal tidak lebih awal dari hari ini (WIB), selain itu `null` (spec `catalog-reach` R3.3, R5.2). `kost-ml` memakainya hanya dengan syarat yang sama, dihitung ulang dengan hari ini WIB (UTC+7 tetap), dan mengabaikannya dalam keadaan lain. |
| `site` | objek | ya | `name` dan `address`. |
| `faq` | array | tidak | Opsional (bawaan `[]`), paling banyak `30` entri. Tiap entri objek ketat: `topic` (daftar tertutup 15 nilai: `jenis_kost`, `sekamar_berdua`, `jam_malam`, `tamu`, `merokok`, `hewan`, `survei`, `akses`, `pembayaran`, `jaminan`, `fasilitas`, `keamanan`, `layanan`, `listrik`, `lainnya`), `question` (1 sampai 200 karakter), dan `answer` (1 sampai 600 karakter). |
| `profile` | objek atau tidak ada | tidak | Profil kost (spec `chatbot-rag`, kontrak 0.10). Objek ketat: `gender` (`putra`, `putri`, atau `campur`; wajib), `shared_facilities` (array label fasilitas bersama, paling banyak `11`, tiap label 1 sampai 60 karakter; bawaan `[]`), `nearest_campus` (nama kampus terdekat 1 sampai 80 karakter, atau `null`), `distance_km` (angka `0` sampai `20`, atau `null`). Tidak dikirim bila pengelola belum mengisi profil. |

`kost-web` yang mengisi `rooms`, `site`, `faq`, dan `profile`, karena `kost-ml` tidak menyentuh database. `kost-web` hanya mengirim entri `faq` yang berstatus `verified` dan `active: true`. Dari profil kost, `kost-web` hanya mengirim jenis kost, label fasilitas bersama, nama kampus terdekat, dan jaraknya. Request tidak boleh memuat data pengelola, kamar draf, kamar dengan sumber data simulasi, entri FAQ draf atau tidak aktif, pengenal pengunjung, nomor rekening, foto bukti bayar, nomor WhatsApp, koordinat, atau data pribadi siapa pun.

Kamar dengan `is_status_simulated` bernilai `true` tetap dikirim, tetapi statusnya bukan fakta terverifikasi: `price`, `facilities`, dan `location_and_contact` boleh dijawab dari fakta terverifikasi kamar tersebut, sedangkan `availability` selalu diperlakukan belum terkonfirmasi dan diarahkan ke pengelola lewat WhatsApp (spec `model-service-chatbot`, 1 Desember 2026).

Response 200:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `reply` | string | Teks jawaban. |
| `reply_type` | string | Jenis tanggapan (kontrak 0.11): `greeting`, `thanks`, `smalltalk`, `answer`, `clarify`, `no_data`, `out_of_scope`, `handoff`, `fallback`, atau `location` (kontrak 0.15). Lihat tabel jenis tanggapan di bawah. |
| `fallback_reason` | string atau null | `no_data`, `low_confidence`, `out_of_scope`, `timeout`, `quota_exhausted`, atau `provider_error`. Wajib terisi untuk `no_data`, `out_of_scope`, dan `fallback`; boleh terisi untuk `handoff` (alasan dasarnya); `null` untuk jenis lain. |
| `suggestions` | array string | 0 sampai 4 pertanyaan pendek, masing-masing 1 sampai 40 karakter, dipilih dari topik yang ada datanya di `rooms`, `faq`, dan `profile` request ini (fungsi yang sama dengan 4.4a). Tidak pernah menawarkan topik tanpa data; bila kurang dari 2 topik berdata, isinya 0 atau 1. Sejak kontrak 0.12, teksnya adalah pertanyaan FAQ terverifikasi apa adanya atau pertanyaan yang dibentuk dari data yang ada, dan setiap pil terikat ke potongan sumbernya (lihat "Pil" di bawah). Selalu ada. |
| `intent` | string | Sama dengan 4.3. |
| `confidence` | number atau null | Sama dengan 4.3. |
| `is_confident` | boolean | Sama dengan 4.3. |
| `room_codes` | array string | Kode kamar yang dipakai untuk menjawab. Sejak 0.17, di semua jalur, hanya kamar tersedia terkonfirmasi atau kamar yang kodenya ditanya langsung (`chatbot-conversation` R16.10). Sejak 0.20, juga kamar terisi dengan `available_from` yang berlaku, bila jawaban menyebutnya bersama tanggal itu (`catalog-reach` R5.6). |
| `generated_by` | string | `generative` atau `static_faq`. |
| `model` | string atau null | Nama model generatif yang dipakai. `null` untuk FAQ statis. |
| `faq_match` | string atau null | `"keyword"` bila jawaban berasal dari jalur pencocokan kata kunci FAQ untuk pertanyaan yang tidak yakin diklasifikasi atau `out_of_scope` (lihat catatan di bawah), termasuk bila jawaban Gemini kemudian diganti jawaban cadangan. `null` untuk semua jalur lain. Selalu ada di respons 200. |
| `answer_path` | string | Jalur jawaban (spec `chatbot-rag`, kontrak 0.10): `retrieval` bila Gemini dipanggil dengan potongan hasil retrieval, `keyword` bila Gemini dipanggil lewat jalur kata kunci FAQ, `computed` (kontrak 0.16) bila Gemini dipanggil dengan hasil hitung kamar (langkah 4c), dan `fallback` bila Gemini tidak dipanggil (penjaga deterministik, klarifikasi, penolakan `out_of_scope`, atau tidak ada potongan di atas ambang). Untuk `retrieval`, `keyword`, dan `computed`, nilainya tetap sama walaupun jawaban Gemini kemudian diganti jawaban cadangan karena timeout, kuota, error, atau penjaga keluaran. Selalu ada di respons 200. |
| `partial` | boolean | Kontrak 0.16. `true` hanya bila `reply_type` `answer` dan penilai menilai potongan menjawab sebagian pertanyaan (langkah 8); `false` untuk lainnya. `kost-web` membaca field yang tidak ada sebagai `false`. |
| `nearest_topic` | string atau null | Kontrak 0.22 (spec `owner-insights`). Topik terdekat pertanyaan dalam daftar tertutup: `faq:{topik}` (15 topik FAQ seperti pada `faq`), `shared_facility`, `room`, `location`, atau `other`. Diisi juga bila skor kemiripan di bawah ambang (potongan teratas hasil pencarian, apa pun skornya). Pemetaan: potongan FAQ menjadi `faq:{topik}` entri itu; potongan `profile` fasilitas bersama dan langkah 4e (termasuk fasilitas bersama yang tidak tercatat) menjadi `shared_facility`; potongan `profile:location`, `profile:nearest_campus`, dan jawaban `location` menjadi `location`; potongan `room` dan `room_summary`, langkah 4c, dan kode kamar yang tidak dikenal (langkah 4) menjadi `room`; pil dari sumber pil itu; jalur kata kunci FAQ dari topiknya; potongan `profile:gender` dan ringkasan aturan (langkah 4d) menjadi `other`. `null` bila tidak ada pencarian atau sumber sama sekali (langkah 1–2, penjaga lain di langkah 4, retrieval nonaktif tanpa kecocokan kata kunci). Tidak pernah memuat teks pertanyaan. Bawaan `null`. |
| `source_ids` | array string | Kontrak 0.22. Id potongan sumber yang menjadi dasar jawaban, sama dengan `chunk_ids` di log (`faq-NN`, kode kamar, `profile-{id}`, `summary-{id}`), paling banyak 10, tanpa teks. Kosong bila tidak ada potongan. Bawaan `[]`. |

Error:

| HTTP | `code` | Kapan |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | Body bukan JSON yang sah, kosong, atau bukan `application/json` (sesuai 1.3). |
| 422 | `VALIDATION_ERROR` | Field wajib hilang, panjang/nilai tidak sah, atau ada field yang tidak dikenal. |

Catatan:

- **Jenis tanggapan** (spec `chatbot-conversation`, kontrak 0.11):

  | `reply_type` | Kapan | Gemini | Tombol WhatsApp di widget |
  | --- | --- | --- | --- |
  | `greeting`, `thanks`, `smalltalk` | Seluruh pesan hanya sapaan, terima kasih, atau basa-basi (misalnya "halo", "makasih", "oke", "siapa kamu"). Dikenali deterministik sebelum classifier; `intent: "ambiguous_or_general"`, `confidence: null`. | tidak | tidak |
  | `answer` | Gemini menjawab dari potongan retrieval, potongan sumber pil, hasil hitung kamar (0.16), atau jalur kata kunci FAQ. Sejak kontrak 0.12, instruksi Gemini tidak menyebut WhatsApp atau arahan ke pengelola; jawaban ditutup tawaran bantuan lanjutan. Sejak 0.16, `answer` dengan `partial: true` menjawab bagian yang ada infonya, menyebut bagian yang belum ada, lalu `kost-ml` menambah satu kalimat tetap yang menawarkan tanya pengelola. Sejak 0.21 (langkah 4e), `answer` juga dipakai untuk templat fasilitas bersama tanpa Gemini (`generated_by: "static_faq"`, `answer_path: "fallback"`). | ya | tidak; sebagai salah satu pilihan bila `partial` |
  | `clarify` | Pertanyaan umum yang yakin `ambiguous_or_general` tanpa potongan di atas ambang: pertanyaan balik dengan pilihan dari `suggestions`. | tidak | tidak |
  | `no_data` | Tidak ada data untuk menjawab: teks diawali "Info soal itu belum ada di sini, kak." lalu menawarkan topik yang ada datanya. | tidak | sebagai salah satu pilihan |
  | `out_of_scope` | Di luar cakupan (classifier yakin `out_of_scope`, atau sejak 0.12 skor kemiripan teratas di bawah ambang bawah), *prompt injection*, atau permintaan kredensial/data pribadi: penolakan sopan lalu tawaran topik. Teksnya berbeda dari `no_data`. Tidak pernah menjadi `handoff`. | tidak | tidak |
  | `handoff` | Pengunjung meminta bicara dengan pengelola; pesan menyangkut transaksi, booking, pembayaran, rekening, atau bukti bayar; atau, sejak 0.12, `no_data` kedua berturut-turut menurut aturan hitung di "Urutan alur" langkah 7. | tidak | ditonjolkan |
  | `fallback` | Gangguan teknis: timeout, kuota habis, error Gemini, atau jawaban Gemini yang diganti penjaga keluaran. | sudah dipanggil | ditonjolkan |
  | `location` | Kontrak 0.15. Pertanyaan lokasi atau alamat kost: kata kunci lokasi (langkah 4b), atau potongan `profile:location` menjadi hit teratas (langkah 5). `reply` berisi templat tetap tanpa alamat; `kost-web` menggantinya dengan alamat dari konfigurasi (2.2). `fallback_reason: null`, `intent: "location_and_contact"`, `room_codes: []`, `answer_path: "fallback"`. | tidak | tidak |

- **Riwayat** (kontrak 0.11):
  - Penjaga *prompt injection* dijalankan pada pesan baru dan pada setiap entri `history`, baik `user` maupun `assistant`. Bila cocok: `out_of_scope`.
  - Entri `user` yang memuat kata transaksi atau permintaan data sensitif, dan entri obrolan ringan, tidak dipakai. Entri `assistant` tidak pernah dikirim ke Gemini atau ke embedding; `kost-ml` hanya membaca kalimat pembukanya untuk menghitung kegagalan berturut-turut.
  - Pertanyaan lanjutan (paling banyak 4 kata dan diawali penanda seperti "yang", "kalau", "terus") dicari dengan pertanyaan `user` sebelumnya yang dipakai, digabung dengan pesan baru. Pertanyaan `user` sebelumnya juga masuk prompt Gemini sebagai konteks tidak tepercaya.
- **Urutan alur** (spec `chatbot-rag`, diperbarui `chatbot-conversation`, 3 Desember 2026):
  1. *Prompt injection* pada pesan atau riwayat: `out_of_scope`, tanpa Gemini.
  2. Obrolan ringan: `greeting`, `thanks`, atau `smalltalk`, tanpa classifier dan tanpa Gemini.
  3. Classifier dijalankan. Hasilnya dicatat di `intent`, `confidence`, dan `is_confident`.
  4. Penjaga deterministik lain, tanpa Gemini:
     - permintaan kredensial atau data pribadi pengelola/penghuni: `out_of_scope` (`fallback_reason: "out_of_scope"`);
     - nomor rekening, bank, atau bukti bayar: `handoff` (`fallback_reason: "out_of_scope"`);
     - kata tindakan transaksi (booking, transfer, bayar sekarang, kunci/tahan kamar, dan sejenisnya), untuk semua intent: `handoff` (`fallback_reason: "out_of_scope"`);
     - permintaan bicara dengan pengelola: `handoff` (`fallback_reason: null`);
     - kode kamar eksplisit yang tidak ada di `rooms`: `no_data`.
  4b. Lokasi (kontrak 0.15): pesan yang cocok kata kunci lokasi ("alamat", "lokasi", "letak", "maps", "peta", "share loc", atau "kost/kos/tempat ... di mana"), kecuali frasa survei atau layanan ("cek lokasi", "ke lokasi", "di lokasi", "survei"), dijawab `location` tanpa embedding dan tanpa Gemini.
  4a. Pil (kontrak 0.12): bila pesan, setelah normalisasi, sama persis dengan teks pil yang bisa dihasilkan dari `rooms`, `faq`, dan `profile` request ini, Gemini dipanggil dengan konteks potongan sumber pil itu (`answer_path: "retrieval"`), tanpa embedding dan tanpa ambang. Pil yang akan tertahan penjaga langkah 1–4 tidak pernah ditawarkan.
  4e. Fasilitas bersama (kontrak 0.21, spec `catalog-reach` R11), setelah pil dan sebelum langkah 4d, tanpa embedding dan tanpa Gemini.
     - Pesan yang hanya berisi nama fasilitas bersama dan kata pengisi tetap dicocokkan ke `profile.shared_facilities` dengan aturan `chatbot-conversation` R19.1: nama tanpa spasi sama dengan kata-kata awal label, misalnya "parkir" untuk "Parkir motor".
     - Bila cocok, jawabannya templat "{label} tersedia sebagai fasilitas bersama untuk semua penghuni." (`reply_type: "answer"`, `generated_by: "static_faq"`, `answer_path: "fallback"`, `room_codes: []`).
     - Bila pesan menyebut seluruh kata fasilitas bersama baku yang tidak tercatat (misalnya "parkir mobil" padahal hanya "Parkir motor" yang tercatat), jawabannya `no_data` seperti langkah 5.
     - Pesan yang menyebut kode kamar, AC, kamar mandi, harga, atau kata lain tidak memakai langkah ini.
  4c. Hitung kamar (kontrak 0.16, spec `chatbot-conversation` R16–R17), setelah pil dan sebelum retrieval, tanpa embedding. Parser deterministik mengenali syarat AC/non-AC (termasuk negasi), kamar mandi dalam/luar, batas budget, urutan (termurah, termahal, terbesar), ketersediaan, dan kata rekomendasi. Bila ada syarat, `kost-ml` menyaring `rooms` (bawaan hanya kamar tersedia terkonfirmasi), mengurutkannya, dan memanggil Gemini dengan hasil hitungan saja (`answer_path: "computed"`, dinilai seperti langkah 8). Bila tidak ada kamar tersedia yang cocok, konteks memuat alternatif terdekat yang tersedia. Jalur ini tidak dipakai bila pesan menyebut kode kamar yang dikenal, menanyakan kamar terisi, atau memuat topik aturan/biaya di luar sewa. Jawaban jalur ini yang menyebut kamar terisi atau belum terkonfirmasi diganti jawaban cadangan (`fallback`, `provider_error`). Sejak 0.18 (`chatbot-conversation` R22.5–R22.6): urutan terkecil, dan pertanyaan ukuran tanpa kode kamar ("ukuran", "luas", "berapa meter") juga memakai jalur ini; urutan terbesar dan terkecil memakai luas dari `length_m` × `width_m`, kamar tanpa ukuran tidak ikut urutan, dan jumlah kamar tersedia yang ukurannya belum tercatat disertakan sebagai catatan. Sejak 0.25, “toilet dalam” juga dikenali. Batas “di bawah”, “kurang dari” dan “under” mengecualikan harga tepat di batas, sedangkan “maksimal” menyertakannya. Perbedaan disampaikan dalam konteks hitung kamar.
  4d. Ringkasan aturan (kontrak 0.17, spec `chatbot-conversation` R20), setelah pil dan sebelum langkah 4c, tanpa embedding. Pertanyaan umum tentang aturan kost ("kost bebas ga?", "aturannya apa aja?", "ketat ga?", "ada larangan apa?") yang tidak menyebut topik aturan tertentu dijawab Gemini dari SEMUA FAQ terverifikasi bertopik `jam_malam`, `tamu`, `merokok`, `hewan`, `sekamar_berdua`, dan `jenis_kost` (ditambah jenis kost dari `profile` bila FAQ `jenis_kost` tidak ada), dengan `answer_path: "retrieval"` dan penilai langkah 8. Gemini merangkum apa adanya, termasuk batasannya, tanpa menyimpulkan "bebas" atau "tidak bebas" sendiri. Bila tidak ada FAQ aturan, alur berlanjut.
  5. Retrieval: `kost-ml` memecah `rooms`, `faq`, dan `profile` menjadi potongan teks. Potongan itu, dan pertanyaan, diubah menjadi embedding lewat Vertex AI (model dari env `EMBEDDING_MODEL`, lokasi dari env `EMBEDDING_LOCATION`, terpisah dari lokasi Gemini). Lalu `kost-ml` mengambil paling banyak `k` potongan dengan kemiripan di atas ambang. Nilai `k` dan ambang berasal dari `ml/artifacts/rag-retrieval-config.json`, yang ditentukan dari set dev `pipelines.rag_evaluation`. `site.address` tidak masuk potongan.
     - Bila ada potongan di atas ambang, Gemini dipanggil dengan konteks yang hanya memuat potongan itu (`answer_path: "retrieval"`). Gemini wajib mengatakan informasinya belum ada bila potongan tidak menjawab pertanyaan. Ini berlaku juga untuk pertanyaan `unknown`, tidak yakin, atau `out_of_scope`.
     - Bila tidak ada potongan di atas ambang: `ambiguous_or_general` yang yakin mendapat `clarify`; `out_of_scope` yang yakin, atau (sejak 0.12) skor kemiripan teratas di bawah ambang bawah `out_of_scope_below` dari konfigurasi retrieval yang dipilih di set dev, mendapat `out_of_scope`; sisanya mendapat `no_data`. Semua dengan `answer_path: "fallback"`. Konfigurasi tanpa `out_of_scope_below` berarti aturan sebelum 0.12.
     - Potongan fasilitas (sejak 0.12): satu potongan per fasilitas bersama dan satu ringkasan per fasilitas kamar. Tidak ada potongan yang menyatakan sebuah fasilitas tidak ada.
     - Sejak 0.15: satu ringkasan fasilitas (`room_summary:facilities`: fasilitas di semua kamar, di sebagian kamar, dan fasilitas bersama) dan, bila `site.address` tidak kosong, satu potongan `profile:location` berisi kalimat tetap **tanpa** alamat. Bila `profile:location` menjadi hit teratas, tanggapannya `location` tanpa Gemini; bila terambil di posisi lain, potongan itu dibuang dari konteks Gemini. Pertanyaan "apa saja" boleh dijawab Gemini dengan daftar yang tercatat, diawali "yang tercatat di katalog".
     - Sejak 0.17 (`chatbot-conversation` R16.5–R16.8, R19, R21): potongan ringkasan kamar (ketersediaan, AC, fasilitas per kamar) hanya menyebut kode kamar tersedia terkonfirmasi, ditambah jumlah kamar terisi dan belum terkonfirmasi, dan hanya membawa kamar tersedia ke konteks. Potongan kamar yang tidak tersedia dibuang dari konteks, kecuali kode kamar itu disebut di pesan (atau di pesan pengguna sebelumnya untuk pertanyaan lanjutan); kamar yang ditanya langsung selalu masuk konteks beserta statusnya, walau tidak terambil. Fasilitas kamar yang namanya sama dengan, atau menjadi awalan berbatas kata dari, fasilitas bersama di `profile` tidak dijadikan potongan, pil, atau daftar fasilitas kamar. Pesan yang memuat ungkapan menginap ("menginap", "nginep", "nginap", "inap", "bermalam") mendapat potongan FAQ `tamu` dan `sekamar_berdua` di depan hasil retrieval; bila retrieval kosong atau gagal, potongan itu sendiri yang menjadi konteks. Ambang tidak berubah.
     - Sejak 0.18 (`chatbot-conversation` R22.3–R22.4, R22.7): potongan setiap kamar memuat ukurannya ("ukuran 3 x 4 m (12 m²)") atau "ukuran belum tercatat", dan ada satu potongan ringkasan ukuran (`room_summary:size`: rentang ukuran kamar tersedia dan jumlah kamar tersedia yang ukurannya belum tercatat; kamar lain hanya sebagai jumlah).
     - Sejak 0.20 (`catalog-reach` R5.5–R5.6): kamar terisi dengan `available_from` yang berlaku mendapat kalimat "Kamar {kode} tersedia mulai {tanggal}." di potongannya (tanggal berbahasa Indonesia, misalnya "12 Januari 2027"), dan ringkasan ketersediaan mendapat bagian "Segera tersedia" dengan kalimat yang sama; jumlah kamar terisi tidak berubah. Potongan kamar seperti itu tidak dibuang dari konteks. Jalur hitung (langkah 4c) tetap hanya memakai kamar tersedia sekarang.
  6. Jalur cadangan: bila retrieval nonaktif (`EMBEDDING_MODEL` kosong atau berbeda dari model di konfigurasi retrieval, atau `EMBEDDING_LOCATION` kosong) atau embedding gagal atau melewati batas waktu, `kost-ml` memakai pencocok kata kunci FAQ (`kost-faq` Requirement 6). Bila semua entri yang cocok berasal dari tepat satu topik, Gemini dipanggil dengan konteks FAQ topik itu saja (`intent: "house_rules"`, `is_confident: false`, `faq_match: "keyword"`, `answer_path: "keyword"`). Bila tidak, tanggapan seperti langkah 5 tanpa potongan.
  7. Hitungan handoff (kontrak 0.12, menggantikan aturan 0.11). Bila hasil langkah 4 sampai 6 adalah `no_data`, jawaban `assistant` di `history` dibaca mundur dari yang terakhir, dikenali dari kalimat pembuka tetapnya:
     - `out_of_scope`, `greeting`, `thanks`, dan `smalltalk` dilewati;
     - `answer`, `clarify`, `handoff`, `fallback`, dan (sejak 0.15) `location` menghentikan hitungan;
     - bila `no_data` ditemukan sebelum berhenti, tanggapan menjadi `handoff` dengan `fallback_reason: "no_data"`.

     `out_of_scope` tidak pernah menjadi `handoff`.
  8. Penilai relevansi (kontrak 0.13). Pada `answer_path: "retrieval"` (termasuk pil), Gemini dipanggil sekali dengan keluaran JSON berskema `{answerable: boolean, reply: string}`; jumlah panggilan per pesan tidak bertambah.
     - `answerable: true` dengan `reply` tidak kosong: `answer`, setelah penjaga keluaran.
     - `answerable: false`, JSON tidak sah, field hilang, atau `reply` kosong: `no_data` (`generated_by: "static_faq"`, `answer_path` tetap `retrieval`). Jawaban ini ikut hitungan langkah 7.
     - Bila pesan dijawab sebagai pil, `no_data` itu memakai teks pil tersendiri, tidak pernah menjadi `handoff`, dan dilewati pada hitungan langkah 7 berikutnya. `kost-ml` menulis log `chat_pill_anomaly` (kunci pil dan id potongan, tanpa teks).
     - Timeout, kuota, dan error Gemini tetap `fallback`. Jalur `keyword` tetap teks biasa tanpa penilai.
     - Sejak 0.16 (berlaku juga untuk `computed`), skemanya `{answerable: "full"|"partial"|"none", reply: string}`. `full` menjadi `answer`; `partial` dengan `reply` tidak kosong menjadi `answer` dengan `partial: true` (tidak dihitung pada langkah 7); `none`, nilai lain, atau JSON tidak sah menjadi `no_data` seperti di atas. Bagian pertanyaan yang gugur karena jawaban bagian lain tidak menjadikan jawaban `partial`.
     - Sejak 0.18 (`chatbot-conversation` R23), susunan `reply` untuk `partial`: fakta terkait dari konteks lebih dulu, lalu bagian yang belum ada infonya (keduanya dari Gemini), lalu satu kalimat tetap arahan ke pengelola, lalu tepat satu pertanyaan penutup tetap di akhir. Kalimat tanya di ujung balasan Gemini dan kalimat arahan duplikat dibuang sebelum kalimat tetap ditambahkan.
- Penjaga keluaran berlaku untuk semua jawaban Gemini, baik `retrieval` maupun `keyword`:
  - jawaban yang menjanjikan tindakan (memanggil tukang, memperbaiki, mencatat atau meneruskan permintaan) diganti jawaban cadangan statis (`fallback`, `out_of_scope`);
  - jawaban yang memuat nomor rekening, bukti bayar, konfirmasi booking, deretan angka panjang, atau klaim kamar tersedia tanpa dasar diganti jawaban cadangan (`fallback`, `provider_error`);
  - sejak 0.17, di semua jalur Gemini: jawaban yang menyebut kode kamar terisi atau belum terkonfirmasi yang tidak ditanya langsung diganti jawaban cadangan (`fallback`, `provider_error`, log `output_guard_status`);
  - sejak 0.19 (`chatbot-conversation` R24), di semua jalur Gemini: bila pesan (atau pesan sebelumnya untuk pertanyaan lanjutan) menyebut kode kamar yang dikenal dan jawaban `answer` tidak menyebut status kamar itu ("tersedia", "terisi", "belum terkonfirmasi"), `kost-ml` menambahkan kalimat tetap "Status kamar {kode}: {status}." sebelum kalimat tanya penutup (untuk `partial`: sebelum kalimat arahan ke pengelola) dan menulis log `chat_status_added count=N` tanpa teks. Jawaban tidak diganti cadangan. Sebelum 0.19, kamar tidak tersedia yang ditanya tanpa kata status diganti cadangan.
  - sejak 0.20 (`catalog-reach` R5.6–R5.8): kamar terisi dengan `available_from` yang berlaku boleh disebut kodenya tanpa ditanya langsung, hanya bila setiap kalimat yang menyebut kodenya juga memuat tanggalnya (angka hari dan nama bulan) dan tidak memuat "masih tersedia", "sedang tersedia", "masih kosong", atau "tersedia sekarang"; selain itu `output_guard_status`. Kalimat status R24 untuk kamar seperti itu berbunyi "Status kamar {kode}: terisi, tersedia mulai {tanggal}."

- Timeout, kuota habis, dan error Gemini dijawab 200 dengan `reply_type` bernilai `fallback`, bukan error HTTP.
- Semua jenis selain `answer` dijawab teks tetap dari `kost-ml` (`generated_by: "static_faq"`, `model: null`). Gemini tidak dipanggil, kecuali `no_data` dari penilai (langkah 8), yang memakai teks tetap sesudah Gemini dipanggil.
- Aturan tetap: chatbot tidak pernah memberi nomor rekening, foto bukti bayar, atau data pribadi penghuni maupun pengelola; permintaan seperti itu ditolak deterministik (`out_of_scope` atau `handoff`) tanpa memanggil Gemini.
- `kost-ml` hanya mengirim ke Gemini potongan yang terambil untuk pertanyaan itu. Teks potongan, pertanyaan, dan pertanyaan lanjutan yang digabung dengan riwayat dikirim ke layanan embedding Vertex AI; `kost-ml` tidak menyimpan semuanya di disk dan tidak menulisnya ke log. Log `chat_answer` hanya memuat id potongan (id FAQ `faq-NN`, kode kamar, `profile`, `summary-...`), dan sejak 0.12 juga skor kemiripan teratas (`top_score`) dan penanda pil (`pill=yes|no`), tanpa teks. Sejak 0.13 log itu juga memuat hasil penilai (`judge=answerable|not_answerable|invalid|-`; sejak 0.16 juga `partial`, dengan `answerable` untuk `full` dan `not_answerable` untuk `none`). Sejak 0.16 log itu memuat `partial=yes|no` dan `room_query=` berisi token syarat hitung kamar saja (misalnya `ac_no,budget,sort_cheapest`, atau `-`), tanpa angka budget dan tanpa teks. Sejak 0.17 log itu juga memuat `topic_set=rules|stay_over|-` (langkah 4d dan potongan topik menginap), tanpa teks. Sejak 0.22 baris itu diakhiri `nearest_topic=` (nilai `nearest_topic` atau `-`).
- Sejak 0.13, bila `history` memuat pertanyaan pengunjung sebelumnya, paling banyak 3 di antaranya ikut di-embed dalam request embedding yang sama dengan pertanyaan baru, hanya untuk memilih saran (4.4a).
- `kost-web` meneruskan `reply`, `reply_type`, `fallback_reason`, `intent`, `room_codes`, `suggestions`, dan (sejak 0.16) `partial` ke browser. Field lain hanya untuk pencatatan di sisi server (termasuk metadata `chatEvents`, dan sejak 0.22 `nearest_topic` serta `source_ids` untuk `chatEvents` dan `chatAnswers`); keduanya tidak pernah dikirim ke browser. Untuk `location`, `reply` diganti teks yang disusun `kost-web` dan `maps_url` ditambahkan (2.2).
- `site.address` tidak pernah masuk potongan, prompt Gemini, atau log `kost-ml`. Entri `assistant` di `history` bisa memuat alamat dari jawaban `location` sebelumnya; entri itu tetap tidak dikirim ke Gemini atau ke embedding.

### 4.4a `POST /chat/suggestions`

Memilih pil saran untuk widget yang baru dibuka (bagian 2.3). Pemilik: `chatbot-conversation` (kontrak 0.11).

Request: objek ketat dengan `rooms` (wajib), `faq` (opsional), dan `profile` (opsional). Aturan dan isinya sama dengan field bernama sama di 4.4.

Response 200:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `suggestions` | array string | 0 sampai 4 pertanyaan pendek, dipilih oleh fungsi yang sama dengan `suggestions` di 4.4. Sejak kontrak 0.12, teksnya pertanyaan FAQ terverifikasi apa adanya atau pertanyaan dari data yang ada; mengirim teks itu ke 4.4 dengan data yang sama dijawab dari potongan sumbernya (`answer`, kecuali penilai 0.13 menolak). Sejak 0.13, saran di 4.4 tidak memuat pil yang teksnya sudah ada di pesan pengunjung di `history`, atau yang sumbernya sudah dijawab di percakapan itu. |

Error: 400 `BAD_REQUEST` dan 422 `VALIDATION_ERROR`, sama dengan 4.4.

Catatan: tidak memanggil Gemini atau embedding, dan tidak menulis log berisi teks.

### 4.5 `POST /predict-price`

Menghitung perkiraan harga pasar kamar kost bulanan dari fitur model aktif (`price-prediction` v4) sebagai bahan pertimbangan internal pengelola. Pemilik: `price-prediction` (Tahap 2, keputusan pemilik repo 2 Desember 2026). Hanya dipanggil di server oleh `kost-web` untuk panel pengelola; tidak ada route publik pada `kost-web`.

Request (semua field tidak dikenal atau kolom terlarang ditolak `422 VALIDATION_ERROR`):

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `size_m2` | number | ya | Luas kamar dalam m², finite, `> 0` dan `<= 200`. |
| `gender` | string | ya | Salah satu dari `campur`, `putra`, `putri`. |
| `electricity_included` | string | ya | Salah satu dari `termasuk`, `tidak`, `tidak_diketahui`. |
| `latitude` | number | ya | Lintang kost dari konfigurasi server (`KOST_MAP_LAT`), finite, `-90` s.d. `90`. Tidak dicatat di log. |
| `longitude` | number | ya | Bujur kost dari konfigurasi server (`KOST_MAP_LNG`), finite, `-180` s.d. `180`. Tidak dicatat di log. |
| `nearest_campus` | string | ya | Salah satu dari 8 kampus dataset aktif v4: `ITS`, `UBAYA`, `UINSA`, `UK_Petra`, `UNAIR_B`, `UNAIR_C`, `UNESA_Ketintang`, `UPN_Veteran`. |
| `dist_nearest_campus_km` | number | ya | Jarak garis lurus ke kampus terdekat dalam km, finite, `0` s.d. `20`. |
| `facilities` | objek (`string -> 0\|1`) | tidak (bawaan `{}`) | Peta fitur biner `fac_*` yang diizinkan model aktif. Kunci terlarang (`price_*`, `offers_*`, `flag_*`, `rating`, `url`, dll.) atau di luar daftar `binary_fac` model ditolak `422`. Kolom `binary_fac` model yang tidak dikirim dianggap `0`. |
| `subdistrict` | string atau null | tidak | Opsional; bila kosong/`null`, `kost-ml` menentukan kecamatan dari titik tengah terdekat pada artefak `LocationFeatureTransformer` dan memetakannya ke kategori kecamatan model. |
| `facility_total` | integer atau null | tidak | Opsional (`0` s.d. `200`); bila kosong/`null`, `kost-ml` menghitung jumlah nilai `1` pada `facilities`. |

Response 200 (`Cache-Control: no-store`):

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `predicted_price` | integer | Perkiraan harga pasar (rupiah per bulan, bilangan bulat). Bukan harga resmi. |
| `lower_bound` | integer | Batas bawah kisaran: `max(0, round(predicted_price * (1 - cv_mape_pct / 100)))`. |
| `upper_bound` | integer | Batas atas kisaran: `round(predicted_price * (1 + cv_mape_pct / 100))`. |
| `cv_mape_pct` | number | Rata-rata MAPE CV (%) model aktif yang dipakai menghitung batas kisaran. |
| `model_version` | string | Versi artefak model aktif (misalnya `4.0.0`). |
| `resolved_subdistrict` | string | Nama kecamatan yang dipakai model (dari `subdistrict` atau titik tengah terdekat). |
| `assumed_absent_features` | array string | Daftar terurut kolom biner `fac_*` model yang tidak dikirim pada `facilities` sehingga dianggap tidak ada (`0`). |

Error:

| HTTP | `code` | Kapan |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | Body bukan JSON yang sah, kosong, atau bukan `application/json` (sesuai 1.3). |
| 422 | `VALIDATION_ERROR` | Field wajib hilang, nilai di luar rentang, field tidak dikenal, atau kunci `facilities` terlarang / di luar daftar izin model. |
| 503 | `SERVICE_UNAVAILABLE` | Model prediksi harga belum siap, artefak hilang/rusak, atau versi paket runtime tidak cocok dengan metadata artefak. |
| 504 | `UPSTREAM_TIMEOUT` | Inferensi melewati batas waktu. |

Catatan:
- Log `kost-ml` tidak pernah mencetak nilai fitur (koordinat, ukuran, fasilitas, kecamatan, atau hasil rupiah).
- `kost-web` tidak mencatat hasil perkiraan atau simulasi ke Firestore.

### 4.6 Skema OpenAPI

- Skema OpenAPI `kost-ml` diekspor ke `docs/openapi.json` dengan `python -m app.export_openapi`.
- Berkas itu pengganti `/docs` yang tidak terbuka untuk umum. Isinya dihasilkan dari kode, tidak ditulis tangan.
- Bila `docs/openapi.json` dan berkas ini berbeda, berkas ini yang benar dan kodenya diperbaiki.

### 4.7 `POST /audit-answer`

Pemilik `chat-answer-grounding-audit` (Q8A). Hanya dipanggil `kost-web` untuk pengelola sesuai 4.1, setelah permintaan pemeriksaan. Tanpa Gemini, embedding, penyimpanan maupun pencatatan teks. Tidak ada perubahan jalur chat atau kontrak publik.

Body JSON tertutup. Semua kolom wajib. `items` berisi 1–50 objek berurutan. Tiap objek membawa `answer` (jawaban tersamar, 1–2.000 karakter setelah pemangkasan spasi tepi) dan `sources` (1–10 fakta). Setiap fakta memakai salah satu bentuk berikut.

| `kind` | Kolom lain |
| --- | --- |
| `faq` | `topic` bernilai `hewan` atau `jam_malam`, `text` isi jawaban FAQ tersamar 1–600 karakter setelah pemangkasan spasi tepi. |
| `room` | `code` 1–20 huruf kapital ASCII, angka atau tanda hubung. `status` sesuai 1.4. `monthly_price` bilangan bulat nonnegatif atau null. `has_ac` boolean. `facilities` array hingga 11 kunci unik dari `bed`, `wardrobe`, `desk`, `chair`, `private_bathroom`, `fan`, `wifi`, `hot_water`, `tv`, `shower`, `sitting_toilet`. |

`kost-web` menyaring sumber aktif dan terverifikasi berdasarkan ID yang tercatat dan waktu pembaruan. Jika bukti historis tidak dapat dipastikan, penilaian ditahan di web. Tidak mengirim pertanyaan pengunjung, dokumen mentah, identitas, ID rekaman atau waktu. Kode kamar dipakai hanya untuk mencocokkan klaim.

Respons 200 JSON dengan `Cache-Control: no-store`. `results` berisi tepat satu hasil per item dalam urutan semula. Hasil memuat ketiga kolom berikut.

| Kolom | Nilai |
| --- | --- |
| `label` | `consistent` untuk klaim yang didukung, `review` untuk potensi pertentangan, atau `insufficient` jika tidak dapat dinilai. Pertentangan diutamakan. |
| `topic` | `pets`, `curfew`, `status`, `price`, `facility`. Null untuk `insufficient`. |
| `source_index` | Indeks sumber dalam item mulai dari 0. Null untuk `insufficient`. |

Galat mengikuti 1.3. JSON kosong atau rusak memberi 400 `BAD_REQUEST`, pelanggaran skema memberi 422 `VALIDATION_ERROR`. Respons tidak sah, layanan lama tanpa endpoint ini atau batas waktu tercapai membuat audit tidak tersedia. Riwayat tetap dapat dibaca.

### 4.8 `POST /parse-room-query`

Pemilik `natural-language-room-search`. Permintaan privat dari `kost-web` sesuai 4.1 dengan JSON `query` berupa teks 1–200 karakter Unicode setelah spasi tepi dibuang. Kolom lain ditolak. Tanpa panggilan Gemini, membaca data kamar, menyimpan atau mencatat teks. Respons 200 berupa objek berikut dengan semua kolom wajib dan `Cache-Control: no-store`.

| Kolom | Nilai |
| --- | --- |
| `status` | `parsed`, `ambiguous` atau `out_of_scope` |
| `ac` | true (AC), false (tanpa AC) atau null |
| `bathroom` | `inside`, `outside` atau null |
| `price_limit` | Rupiah per bulan, bilangan bulat 1–99.999.999 atau null |
| `operator` | `lt` (kurang dari), `lte` (maksimal) atau null bila dan hanya bila `price_limit` null |
| `available_only` | true bila diminta tersedia, false bila tidak |

`parsed` memerlukan sedikitnya satu kriteria. Hasil lain mengosongkan seluruh kriteria menjadi null dan `available_only` false. Tidak ada penyaringan sebagian atas permintaan yang membingungkan. Galat sesuai 1.3, JSON kosong atau rusak memberi 400 `BAD_REQUEST`, skema tidak sah memberi 422 `VALIDATION_ERROR`.

## 5. Yang tidak ada di kontrak ini

Dihapus dari v0.2 karena digantikan halaman yang dirender di server dan Server Action:

- `GET /api/site`, `GET /api/rooms`, `GET /api/rooms/{code}`, `GET /api/popular-rooms`.
- Semua endpoint `/api/admin/...` selain unggah foto: login, kamar, status, dashboard, dan data acuan kamar paling diminati.
- `GET /api/health`, yang dulu dipakai untuk menguji penerusan dari `kost-web` ke `kost-api`.

Tetap tidak ada:

- Endpoint publik prediksi harga di `kost-web`. Prediksi harga hanya berjalan secara internal `kost-web` → `kost-ml` (`POST /predict-price`, bagian 4.5) khusus untuk panel pengelola.
- Endpoint pengembali kamar tersaring. Penerjemah 2.7 hanya menghasilkan kriteria. Penyaringan tetap memakai formulir GET di halaman `/`.
- Endpoint yang membaca hitungan klik WhatsApp untuk publik. Hitungan dibaca halaman yang dirender di server.
- Endpoint pendaftaran akun, booking, pembayaran, atau data penghuni.
- Endpoint yang mengirim pesan WhatsApp. Tautan WhatsApp dibuat di `web`.
- Endpoint QR Code. QR Code dibuat di `web`.

## 6. Riwayat perubahan

| Versi | Tanggal | Perubahan |
| --- | --- | --- |
| 0.1 | 15 November 2026 | Draf pertama, menunggu persetujuan. |
| 0.2 | 15 November 2026 | `/healthz` diganti `/health` tanpa alias. Tambah `status_source`, `is_status_simulated`, dan `simulated_status_count`. Keputusan desain yang sudah dipilih tidak lagi bertanda usulan. |
| 0.3 | 15 November 2026 | Stack diganti pemilik repo. Kontrak dipersempit menjadi route API publik `kost-web` dan kontrak `kost-web` ke `kost-ml`. Endpoint katalog dan pengelola dihapus. `X-Service-Token` diganti ID token Cloud Run. Tambah `GET /foto/...`. |
| 0.4 | 16 November 2026 | Disetujui pemilik repo. Tambah `POST /api/chat/warmup`, `POST /api/whatsapp-clicks`, dan `POST /api/admin/rooms/{code}/photos`. `POST /api/chat` mendapat batas per pengunjung dan batas harian, cookie `visitor`, dan kode `CHAT_DAILY_LIMIT_REACHED`. `GET /foto/...` hanya melayani kamar publik, kecuali ada sesi pengelola. Tambah kode `FORBIDDEN` dan rujukan `docs/openapi.json`. |
| 0.5 | 17 November 2026 | Menuliskan lima keputusan pemilik repo dari 16 November 2026 (nomor 4, 7, 8, 9, dan 10 di `docs/keputusan.md`). Body `GET /health` milik `kost-web` datar (1.2 dan 2.1). `SERVICE_UNAVAILABLE` juga dipakai saat Firebase Authentication tidak terjangkau ketika sesi diperiksa (1.3 dan 3.1). `FORBIDDEN` juga untuk permintaan tanpa header `Origin` pada route pengelola (1.3 dan 3.1). Pola cookie `visitor` adalah UUID versi 4 berhuruf kecil (2.2). Bila kedua batas chat tercapai, kodenya `CHAT_DAILY_LIMIT_REACHED` (2.2). Tidak ada endpoint yang ditambah atau dihapus. Disetujui pemilik repo pada 17 November 2026. |
| 0.5, catatan | 21 November 2026 | Task 42: `Content-Type` body `POST /api/whatsapp-clicks` dari `navigator.sendBeacon` (`text/plain;charset=UTF-8`) dicatat dan diterima route, sebagai pengecualian di 1.2; batas body 1 KiB (2.4). Keduanya **[turunan]** (T46), diterima pemilik repo pada 21 November 2026. Tidak ada endpoint, field, atau kode error yang berubah. |
| 0.5, catatan | 21 November 2026 | Task 44: `POST /api/chat` menghitung karakter dalam code point Unicode dan membatasi body 64 KiB dengan 413 `PAYLOAD_TOO_LARGE`, kode yang sudah ada di 1.3 (2.2). Baris 422 di 2.2 diperjelas sesuai requirement 13.3. Keduanya rincian T48, diterima pemilik repo, 22 November 2026. Tidak ada endpoint atau field yang berubah. |
| 0.5, catatan | 22 November 2026 | T53 (pemilik repo): baris 503 di 3.1 diperjelas. 503 setelah foto disimpan, saat hasil penulisan entri tidak pasti, berarti foto mungkin sudah tersimpan, dan `message` meminta pengelola memuat ulang daftar foto sebelum mengunggah ulang. Kode error tetap `SERVICE_UNAVAILABLE`; tidak ada endpoint, field, atau kode yang berubah. Diterima pemilik repo, 22 November 2026. |
| 0.5, catatan | 25 November 2026 | Spec `chatbot-question-dataset` task 1 (Jawaban 1 dan 6 pemilik repo): daftar tujuh kategori intent (`price`, `facilities`, `availability`, `location_and_contact`, `ambiguous_or_general`, `house_rules`, `out_of_scope`) dan catatan bahwa `unknown` hanya keluaran runtime ditambahkan di bagian 4.3 sebelum kode yang memakainya ditulis. Tidak ada endpoint, field, atau kode error yang berubah. |
| 0.6 | 1 Desember 2026 | Spec `business-indicators` (keputusan pemilik repo, 1 Desember 2026): menambah field opsional `source` pada `POST /api/whatsapp-clicks` (2.4), menambah route publik `POST /api/visits` (2.6), dan menambah route pengelola `GET /pengelola/indikator/unduh?jenis=status\|harian` (3.2). |
| 0.6, revisi | 1 Desember 2026 | Revisi spec `business-indicators` (keputusan pemilik repo, 1 Desember 2026): menambah nilai `tautan` ke daftar tertutup `source` pada `POST /api/whatsapp-clicks` (2.4) dan `POST /api/visits` (2.6) untuk saluran mulut ke mulut. Tidak ada endpoint atau kode error baru. |
| 0.6, catatan | 1 Desember 2026 | Spec `question-classification` (keputusan pemilik repo, 1 Desember 2026): melengkapi baris `400 BAD_REQUEST` pada tabel error `POST /classify` (4.3, konsisten dengan 1.3). Tidak ada endpoint, field, atau kode error baru. |
| 0.6, catatan | 1 Desember 2026 | Spec `model-service-chatbot` (keputusan pemilik repo, 1 Desember 2026): mencatat pencatatan metadata-only `chatEvents` pada `POST /api/chat` (2.2), melengkapi baris `400 BAD_REQUEST` pada `POST /chat` (4.4), serta menuliskan aturan `is_status_simulated: true` dan `ambiguous_or_general`/`out_of_scope` memakai `static_faq`. Tidak ada endpoint, field, atau kode error baru. |
| 0.7 | 2 Desember 2026 | Spec `price-prediction` Tahap 2 (keputusan pemilik repo, 2 Desember 2026): menambah endpoint internal `kost-web` → `kost-ml` `POST /predict-price` (bagian 1.1, 4.5, dan 5) khusus untuk panel pengelola memakai model aktif v4 (`price-model.joblib`), tanpa endpoint publik di `kost-web`. |
| 0.8 | 2 Desember 2026 | Spec `kost-faq` (keputusan pemilik repo, 2 Desember 2026): menambah nilai `biaya_dan_aturan` pada `page` di `POST /api/visits` (bagian 2.6) dan menambah field opsional `faq` (maks 30 entri `topic`, `question`, `answer`) serta aturan penyertaan FAQ dan larangan nomor rekening / foto bukti bayar / data penghuni pada `POST /chat` (bagian 4.4). |
| 0.9 | 3 Desember 2026 | Revisi spec `kost-faq` Requirement 6 (keputusan pemilik repo, 3 Desember 2026): menambah field respons `faq_match` (`"keyword"` atau `null`) pada `POST /chat` (bagian 4.4), menuliskan jalur pencocokan kata kunci FAQ untuk pertanyaan tidak yakin dan `out_of_scope` tanpa kata tindakan transaksi, serta penjaga janji tindakan. `kost-web` mengabaikan field tambahan, jadi tidak ada perubahan di `kost-web`. Tidak ada endpoint atau kode error baru. |
| 0.10 | 3 Desember 2026 | Spec `chatbot-rag` (keputusan pemilik repo, 3 Desember 2026): `POST /chat` (bagian 4.4) menerima field opsional `profile` (jenis kost, fasilitas bersama, kampus terdekat, jarak) dan mengembalikan `answer_path` (`retrieval`, `keyword`, atau `fallback`). Urutan alur diganti menjadi penjaga deterministik, retrieval embedding + FAISS, lalu jalur cadangan kata kunci FAQ. `chatEvents` mencatat `answerPath` (bagian 2.2). Tidak ada endpoint atau kode error baru. `kost-ml` baru tetap menerima request tanpa `profile`, jadi `kost-ml` di-deploy lebih dulu. |
| 0.11 | 3 Desember 2026 | Spec `chatbot-conversation` (keputusan pemilik repo, 3 Desember 2026): `reply_type` pada `POST /chat` (4.4) dan `POST /api/chat` (2.2) menjadi `greeting`, `thanks`, `smalltalk`, `answer`, `clarify`, `no_data`, `out_of_scope`, `handoff`, atau `fallback`; field baru `suggestions`; penjaga dan pemakaian riwayat untuk pertanyaan lanjutan; endpoint baru `POST /chat/suggestions` (4.4a); `POST /api/chat/warmup` (2.3) kini 200 dengan `suggestions`, membaca Firestore, dan dibatasi cookie `chat_warmup`; `chatEvents` mencatat `replyType`. `kost-web` baru memetakan nilai lama, jadi `kost-web` di-deploy lebih dulu, lalu `kost-ml`; rollback dalam urutan terbalik. |
| 0.12 | 3 Desember 2026 | Putaran 2 `chatbot-conversation` dan `chatbot-rag` (keputusan pemilik repo, 3 Desember 2026). Bentuk request dan response tidak berubah. Perilaku `POST /chat` (4.4):<br>• dua ambang kemiripan: di bawah ambang bawah menjadi `out_of_scope`, di antara kedua ambang menjadi `no_data`;<br>• handoff hanya setelah dua `no_data` berturut-turut, dengan `out_of_scope` dan obrolan ringan dilewati;<br>• pil diambil dari pertanyaan FAQ atau data dan terikat ke potongan sumbernya;<br>• satu potongan per fasilitas bersama dan satu ringkasan per fasilitas kamar;<br>• instruksi Gemini tanpa arahan WhatsApp.<br>4.4a: teks saran. Log `chat_answer` ditambah `top_score` dan `pill`. Widget `kost-web` mendapat tautan "Chat pengelola" yang tidak dicatat. Urutan deploy tetap `kost-web`, lalu `kost-ml`. |
| 0.13 | 3 Desember 2026 | Putaran 3 chatbot (keputusan pemilik repo, 3 Desember 2026). Bentuk request dan response tidak berubah. Perilaku `POST /chat` (4.4):<br>• langkah 8, penilai relevansi: Gemini di jalur `retrieval` mengembalikan JSON `answerable`/`reply`; `answerable: false` atau keluaran tidak sah menjadi `no_data`; `no_data` dari pil tidak dihitung untuk handoff;<br>• instruksi Gemini: jawab hanya hal yang ditanya, potongan bukan daftar lengkap, fasilitas tidak pernah dinyatakan tidak ada;<br>• saran tidak mengulang teks riwayat atau sumber yang sudah dijawab; paling banyak 3 pertanyaan sebelumnya ikut di-embed dalam request yang sama.<br>Log `chat_answer` ditambah `judge`, ditambah baris `chat_pill_anomaly`. Hanya `kost-ml` yang berubah. |
| 0.14 | 3 Desember 2026 | Batas pesan `POST /api/chat` (2.2), keputusan pemilik repo, 3 Desember 2026: per pengunjung per hari 20 menjadi 100, untuk semua pengunjung per hari 500 menjadi 2.000 (hari WIB). Bentuk request, response, kode error, dan urutan pemeriksaan tidak berubah. Hanya `kost-web` yang berubah. |
| 0.15 | 3 Desember 2026 | Uji independen pemilik repo (keputusan pemilik repo, 3 Desember 2026; spec `chatbot-conversation` R14–R15, `chatbot-rag` R1.11–R1.12):<br>• `reply_type` baru `location` di 2.2 dan 4.4: pertanyaan lokasi dijawab tanpa Gemini; `kost-ml` mengirim templat tanpa alamat, `kost-web` menyusun teks dari `KOST_ADDRESS` dan kampus terdekat saat request;<br>• field baru `maps_url` di 2.2 (string atau null);<br>• potongan `room_summary:facilities` dan `profile:location` (tanpa alamat) di langkah 5; langkah 4b kata kunci lokasi; `location` menghentikan hitungan handoff;<br>• pertanyaan "apa saja" boleh dijawab dengan daftar yang tercatat.<br>Request tidak berubah. Urutan deploy: `kost-web` dulu (menerima `reply_type` lama dan baru), lalu `kost-ml`. |
| 0.16 | 4 Desember 2026 | Uji independen pemilik repo #2 (keputusan pemilik repo, 4 Desember 2026; spec `chatbot-conversation` R14.8–R14.9, R16–R18, `chatbot-rag` R3.9):<br>• langkah 4c baru di 4.4, hitung kamar dengan `answer_path` baru `computed`; jawaban jalur ini yang menyebut kamar terisi atau belum terkonfirmasi diganti jawaban cadangan;<br>• penilai langkah 8 mengembalikan `full`, `partial`, atau `none`; field baru `partial` di 4.4 dan 2.2; `suggest_contact` true untuk `answer` yang `partial`;<br>• `chatEvents` mendapat field `partial` dan `answerPath` `computed`;<br>• kata kunci lokasi dicocokkan setelah kata isian dibuang;<br>• log `chat_answer` ditambah `partial` dan `room_query`.<br>Request tidak berubah. Urutan deploy: `kost-web` dulu (membaca `partial` yang tidak ada sebagai `false` dan menerima `computed`), lalu `kost-ml`. |
| 0.17 | 4 Desember 2026 | Keputusan pemilik repo lanjutan uji #2 (spec `chatbot-conversation` R16.5–R16.10, R19–R21, `chatbot-rag` R1.13–R1.14, R3.10):<br>• kamar terisi atau belum terkonfirmasi tidak disebut kodenya di jalur mana pun, kecuali ditanya langsung (dengan statusnya); potongan ringkasan kamar memakai jumlah; penjaga `output_guard_status` berlaku di semua jalur; `room_codes` hanya kamar tersedia atau yang ditanya langsung;<br>• fasilitas kamar yang termasuk fasilitas bersama profil tidak dipotong per kamar dan tidak menjadi pil;<br>• langkah 4d ringkasan aturan; potongan FAQ topik menginap;<br>• log `chat_answer` ditambah `topic_set`.<br>Skema request dan respons tidak berubah, jadi `kost-web` tidak perlu dideploy ulang. Permintaan pemilik repo untuk mengirim ukuran kamar (panjang dan lebar) di fakta kamar **tidak dikerjakan**: ukuran kamar hanya ada di bentuk pengelola dan tidak tampil di halaman publik kamar. |
| 0.18 | 4 Desember 2026 | Keputusan pemilik repo: ukuran kamar menjadi informasi publik (spec `public-catalog` R2.12–R2.14, `chatbot-conversation` R17.6, R22, R23):<br>• entri `rooms` pada `POST /chat` dan `POST /chat/suggestions` mendapat field opsional `length_m` dan `width_m` (4.4);<br>• potongan kamar dan ringkasan ukuran; urutan terbesar dan terkecil serta pertanyaan ukuran di langkah 4c memakai luas;<br>• susunan `reply` jawaban `partial` (langkah 8).<br>Respons tidak berubah. `kost-ml` lama menolak field baru (1.2, 422), sedangkan `kost-ml` baru tetap menerima request tanpa field itu, jadi `kost-ml` di-deploy lebih dulu, lalu `kost-web`; rollback dalam urutan terbalik. |
| 0.19 | 4 Desember 2026 | Keputusan pemilik repo (spec `chatbot-conversation` R24, R16.7, R16.9): kamar yang ditanya kodenya selalu dijawab dengan statusnya. Bila jawaban Gemini tidak menyebutnya, `kost-ml` menambahkan satu kalimat status tetap per kamar sebelum pertanyaan penutup, bukan mengganti jawaban dengan cadangan. Log baru `chat_status_added count=N`. Bentuk request dan response tidak berubah; `kost-web` tidak perlu di-deploy ulang. |
| 0.20 | 5 Desember 2026 | Keputusan pemilik repo, spec `catalog-reach` R5:<br>• entri `rooms` pada `POST /chat` dan `POST /chat/suggestions` mendapat field opsional `available_from` (4.4);<br>• kalimat "Kamar {kode} tersedia mulai {tanggal}." di potongan kamar dan ringkasan ketersediaan;<br>• pengecualian "segera tersedia" pada penjaga `output_guard_status` dan `room_codes`;<br>• kalimat status R24 dengan tanggal.<br>Respons tidak berubah. `kost-ml` lama menolak field baru (1.2, 422), sedangkan `kost-ml` baru tetap menerima request tanpa field itu, jadi `kost-ml` di-deploy lebih dulu, lalu `kost-web`; rollback dalam urutan terbalik. |
| 0.21 | 7 Desember 2026 | Keputusan pemilik repo, spec `catalog-reach` R11: langkah 4e di `POST /chat` (4.4). Pertanyaan yang dipetakan ke fasilitas bersama tercatat dijawab dengan templat tanpa Gemini (`reply_type: "answer"`, `generated_by: "static_faq"`, `answer_path: "fallback"`). Fasilitas bersama baku yang tidak tercatat tetap `no_data`. Bentuk request dan response tidak berubah, jadi urutan deploy bebas. |
| 0.22 | 8 Desember 2026 | Spec `owner-insights` (keputusan pemilik repo, 8 Desember 2026):<br>• respons `POST /chat` (4.4) mendapat field `nearest_topic` (daftar tertutup, diisi juga di bawah ambang) dan `source_ids`; log `chat_answer` diakhiri `nearest_topic=`;<br>• `POST /api/chat` (2.2): `chatEvents` mencatat `nearestTopic`; teks jawaban yang sudah disamarkan disimpan di koleksi baru `chatAnswers` dengan `expiresAt` 90 hari; keduanya tidak dikirim ke browser;<br>• `GET /pengelola/indikator/unduh` (3.2): kolom terakhir baru `masa_uji_coba`.<br>Request tidak berubah. `kost-web` baru menerima respons lama (field tidak ada dibaca `null` dan `[]`) dan baru, jadi `kost-web` di-deploy lebih dulu, lalu `kost-ml`; rollback dalam urutan terbalik. |
| 0.23 | 8 Desember 2026 | Spec `room-management` R12.10 (keputusan pemilik repo, 8 Desember 2026): `GET /pengelola/indikator/unduh?jenis=status` (3.2) melewati event kamar yang dokumennya sudah dihapus dan, bila ada, diakhiri satu baris keterangan 9 kolom (`jenis` = `keterangan`). Kolom tidak berubah. Hanya `kost-web`. |
| 0.24 | 14 Desember 2026 | Q8A menambah audit deterministik privat pada 4.7. Layanan lama tetap dapat menyajikan riwayat biasa. |
| 0.25 | 14 Desember 2026 | Ide 9 menambah 2.7 dan 4.8, menyelaraskan istilah kamar mandi dan plafon eksklusif pada hitung kamar 4.4. Tanpa perubahan bentuk respons chat. |
