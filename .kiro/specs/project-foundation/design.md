# Design — project-foundation

> **Status:** disetujui pemilik repo, 16 November 2026. Perubahan 17 November 2026 disetujui pemilik repo pada tanggal itu. Perubahan 18 November 2026 (batas waktu Firestore dan simpan kamar baru yang aman diulang) ditetapkan pemilik repo pada tanggal itu. Design sebelumnya (React, Express, PostgreSQL di Supabase, tiga layanan) tidak berlaku lagi; isinya ada di commit `41fd504`. Diperbarui 16 November 2026 dengan keputusan pemilik repo atas 15 selisih dari `requirements.md`; daftarnya ada di bagian "Design Decisions". Diperbarui 17 November 2026: uji nyata menjadi task pertama setelah kerangka, dan deskripsi pratinjau memuat harga.
>
> **Catatan urutan:** atas permintaan pemilik repo, design ditulis lebih dulu. Ini menyimpang dari urutan di `CLAUDE.md` bagian 2. `requirements.md` di folder ini ditulis ulang dari design ini.
>
> **Judul bagian:** judul tingkat dua memakai nama baku Kiro dalam bahasa Inggris. Isinya berbahasa Indonesia.
>
> **Penanda:** **[turunan]** berarti rincian yang saya turunkan dari aturan pemilik repo supaya bisa diuji; daftarnya ada di bagian "Design Decisions", tabel "Rincian turunan". T1 sampai T67 di tabel itu sudah diterima pemilik repo, bertahap hingga 23 November 2026, dan tandanya dipertahankan sebagai penunjuk asal. Rincian yang ditambahkan sesudahnya belum dikonfirmasi sampai barisnya menyebut "diterima". **[belum terverifikasi]** berarti belum saya temukan di dokumentasi resmi dan harus dibuktikan saat task dikerjakan.
>
> **Dokumentasi yang diperiksa (15 November 2026):** Next.js 16.4 di nextjs.org, Firebase di firebase.google.com, Cloud Run, Cloud Storage, Firestore, dan Vertex AI di docs.cloud.google.com.

## Overview

### Tujuan

Spec ini menyiapkan fondasi supaya spec lain bisa dikerjakan tanpa saling menunggu.

### Cakupan

Termasuk:

- Kerangka repo: `web` (Next.js) dan `ml` (FastAPI).
- Model koleksi Firestore, susunan objek Cloud Storage, dan security rules.
- Peta halaman dan route.
- Modul server di `web/lib/server` beserta batasnya.
- Mekanisme server bersama: sesi pengelola, `adminAction()`, unggah dan penyajian foto, batas chat, pemanasan `kost-ml`, pencatatan klik WhatsApp, dan pembacaan "Paling banyak ditanyakan".
- Skrip akun pengelola dan ekspor `docs/openapi.json`.
- Kontrak di `docs/api-contract.md`.
- Dasar deploy: Dockerfile tiap layanan, `GET /health`, konfigurasi, dan `.env.example`.
- Lingkungan lokal dengan Firebase Emulator Suite dan alat uji.

Di luar cakupan:

- Tampilan layar fitur bisnis: isi katalog, form kamar dan form unggah, dashboard, bagian "Paling banyak ditanyakan", widget chat. Spec pemiliknya memakai mekanisme dari spec ini.
- Isi jawaban chatbot, klasifikasi, clustering, dan analisis data.
- Deploy ke Cloud Run (spec 12), kecuali satu uji nyata setelah kerangka (bagian "Testing Strategy").
- Spec tambahan: filter, analitik kunjungan, prediksi harga. Prediksi harga tidak dibuka di repo ini.

### Keputusan yang dipakai

| Hal | Pilihan | Status |
| --- | --- | --- |
| Stack `web` | Next.js (App Router), TypeScript, dirender di server, Tailwind CSS, Zod | ditetapkan pemilik repo |
| Layanan model | Python, FastAPI, scikit-learn, pandas; Cloud Run privat; dipanggil dengan ID token | ditetapkan pemilik repo |
| Database | Firestore (database default); kode kamar menjadi ID dokumen | ditetapkan pemilik repo |
| Foto | Cloud Storage lewat modul adaptor; bucket privat; diperkecil dan dikonversi saat diunggah | ditetapkan pemilik repo |
| Login | Firebase Authentication dengan email dan kata sandi, lalu cookie sesi httpOnly 7 hari; cookie dan claim admin diperiksa di server | ditetapkan pemilik repo |
| Model generatif | Gemini di Vertex AI lewat service account, hanya dari `ml` | ditetapkan pemilik repo |
| Hosting | Dua layanan Cloud Run; tanpa Secret Manager, Supabase, nginx, atau kunci rahasia | ditetapkan pemilik repo |
| Uji dan lokal | Vitest, Playwright layar HP, pytest; Firebase Emulator Suite | ditetapkan pemilik repo |
| "Paling banyak ditanyakan" | Jumlah klik tombol WhatsApp per kamar dalam 30 hari terakhir; menggantikan "kamar paling diminati" | ditetapkan pemilik repo |
| Status kamar | Tiga nilai | dikonfirmasi |
| Porsi AI | Wajib, dengan syarat katalog tetap berjalan tanpa layanan model | dikonfirmasi |
| Cara klasifikasi pertanyaan | Model dilatih; kontrak tetap berlaku bila nanti memakai Gemini | asumsi; Andi |
| Endpoint klasifikasi dan chatbot | Terpisah | asumsi |

## Architecture

### Diagram komponen

```mermaid
flowchart LR
    B["Browser HP<br>calon penghuni dan pengelola"]

    subgraph CR["Google Cloud Run"]
        W["kost-web (publik)<br>Next.js: halaman, Server Action,<br>route API"]
        M["kost-ml (privat)<br>FastAPI"]
    end

    subgraph GC["Firebase dan Google Cloud"]
        AU["Firebase Authentication"]
        FS[("Firestore")]
        ST[("Cloud Storage<br>foto kamar")]
        V["Gemini di Vertex AI"]
    end

    B -->|"HTTPS: halaman, aksi, route API, /foto"| W
    B -->|"masuk dengan email dan kata sandi"| AU
    W -->|"verifikasi token dan cookie sesi"| AU
    W -->|"Admin SDK"| FS
    W -->|"adaptor Storage"| ST
    W -->|"HTTPS dengan ID token"| M
    M -->|"service account, batas waktu"| V
```

### Aturan batas

- Browser hanya berbicara dengan `kost-web`, kecuali saat masuk: browser mengirim email dan kata sandi langsung ke Firebase Authentication.
- Browser tidak pernah membaca Firestore atau Cloud Storage. Foto pun disajikan `kost-web`.
- Hanya kode di `web/lib/server` yang menyentuh Firestore dan Storage. Security rules menolak semua akses klien.
- `kost-web` mengambil fakta kamar lalu mengirimnya ke `kost-ml`. `kost-ml` tidak menyentuh database.
- Hanya `kost-ml` yang berbicara dengan Gemini.
- Bila `kost-ml` atau Gemini mati, hanya chatbot yang terdampak.

### Kerangka repo

`web/app` hanya berisi route. Kode lain berada di `web/lib` dan `web/components`. Tidak ada folder `src/`.

```
capstone-asah/
├── web/                               layanan kost-web
│   ├── app/
│   │   ├── layout.tsx                 kerangka HTML
│   │   ├── globals.css                Tailwind CSS
│   │   ├── not-found.tsx, error.tsx, global-error.tsx
│   │   ├── opengraph-image            gambar pratinjau cadangan
│   │   ├── robots.ts                  melarang perayapan /pengelola
│   │   ├── (public)/                  halaman publik
│   │   │   ├── page.tsx               /               katalog
│   │   │   └── kamar/[code]/page.tsx  /kamar/{code}   detail kamar
│   │   ├── pengelola/                 halaman pengelola
│   │   │   ├── masuk/                 /pengelola/masuk, aksi tukar token
│   │   │   └── (panel)/               halaman yang butuh sesi, berkas actions.ts
│   │   ├── api/chat/route.ts                       POST /api/chat
│   │   ├── api/chat/warmup/route.ts                POST /api/chat/warmup
│   │   ├── api/whatsapp-clicks/route.ts            POST /api/whatsapp-clicks
│   │   ├── api/admin/rooms/[code]/photos/route.ts  POST unggah foto
│   │   ├── foto/[...path]/route.ts                 GET /foto/...
│   │   └── health/route.ts                         GET /health
│   ├── components/                    komponen tampilan, termasuk status memuat, berhasil, gagal
│   ├── lib/
│   │   ├── server/                    kode khusus server
│   │   ├── schemas/                   skema Zod bersama
│   │   └── firebase-client.ts         Firebase Authentication di browser; hanya untuk halaman masuk
│   ├── scripts/                       skrip akun pengelola (create-admin)
│   ├── tests/                         Vitest
│   ├── e2e/                           Playwright
│   ├── instrumentation.ts             pemeriksaan konfigurasi saat server mulai
│   ├── proxy.ts                       pengalihan optimistis ke halaman masuk
│   ├── next.config.ts
│   ├── package.json, tsconfig.json
│   ├── Dockerfile
│   └── .env.example
├── ml/                                layanan kost-ml
│   ├── app/                           FastAPI: routers, schemas, services, config, export_openapi
│   ├── pipelines/                     skrip cleaning, pelatihan, evaluasi
│   ├── notebooks/
│   ├── artifacts/                     model tersimpan
│   ├── tests/
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
├── firebase.json                      konfigurasi emulator
├── firestore.rules                    tolak semua akses klien
├── storage.rules                      tolak semua akses klien
├── data/                              clean/, simulated/, data-dictionary.md
├── docs/                              termasuk openapi.json hasil ekspor
└── .kiro/specs/
```

Catatan:

- Route group `(public)` dan `(panel)` tidak muncul di URL. Halaman publik dan pengelola tetap berada di folder terpisah.
- Semua Server Action pengelola ditulis di berkas `actions.ts` di bawah `web/app/pengelola/(panel)/`.
- Path halaman berbahasa Indonesia, karena tautan itulah yang dibagikan ke calon penghuni. Route API, nama berkas, fungsi, dan field tetap berbahasa Inggris.
- Folder `api/` di akar repo dihapus.

### Render dan revalidasi

- `cacheComponents: true`, mengikuti model cache utama di dokumentasi Next.js 16.
- `partialPrefetching: true` (ditetapkan pemilik repo, 17 November 2026). Tautan mengambil lebih dulu satu kerangka halaman per route; isi yang bergantung pada URL menyusul setelah berpindah halaman, dari dalam batas Suspense. Next.js 16.4.6 menampilkan peringatan bila `cacheComponents` aktif tanpa opsi ini.
- Data kamar tidak disimpan di cache lintas request. Tidak ada `'use cache'` pada pembacaan Firestore.
- Pembacaan kamar untuk halaman memanggil `connection()` dari `next/server` sebelum membaca Firestore, supaya pembacaan menunggu request sungguhan. Tanpa itu Next.js 16.4.6 menjalankan pembacaan saat prerender URL dan menolak ID acak klien Firestore (`blocking-prerender-random`; ditemukan di task 18).
- Kerangka halaman dirender lebih dulu; bagian yang membaca data berada di dalam batas Suspense, dengan tampilan memuat.
- Layout akar mengisi `metadataBase` dari `PUBLIC_BASE_URL` (18.12; pemilik repo, 18 November 2026). `generateMetadata` di `app/layout.tsx` memanggil `connection()` lalu `siteMetadata(getConfig().publicBaseUrl)` dari modul `site`, supaya nilai dibaca saat request dan satu build bisa dipakai di semua lingkungan (2.7). Akibatnya metadata akar ditunda ke saat request. Dokumentasi Next.js 16.4.6 (`generate-metadata.md`, "With Cache Components") meminta penanda dinamis bila sisa halaman bisa dirender statis, jadi layout memuat `<Suspense>` berisi komponen yang hanya memanggil `connection()`. Bahwa satu penanda di layout cukup untuk semua halaman **[belum terverifikasi]**; dibuktikan saat build.
- Setiap aksi simpan yang berhasil, termasuk unggah foto, memanggil satu fungsi di modul `revalidate`. Fungsi itu menjalankan `revalidatePath` untuk katalog, halaman kamar yang berubah, dan halaman pengelola.

Alasan:

- Cache `'use cache'` bawaan berada di memori tiap instans. Dokumentasi Next.js menyatakan revalidasi di satu instans tidak sampai ke instans lain tanpa cache handler bersama. Cloud Run bisa menjalankan lebih dari satu instans.
- Karena itu aturan "setelah pengelola menyimpan, halaman terkait langsung diperbarui" hanya terjamin di semua instans bila data dibaca dari Firestore di setiap request.
- `revalidatePath` tetap dipanggil supaya tampilan pengelola dan cache router di browser ikut segar.

Akibat:

- Pengunjung lain melihat data baru pada permintaan berikutnya, dari instans mana pun.
- Halaman yang sudah terbuka di HP pengunjung tidak berubah sendiri; baru berubah saat dimuat ulang atau dibuka lagi.
- Bila kelak perlu cache: tambahkan `'use cache'` dengan `cacheTag` pada fungsi baca, dan `updateTag` di fungsi `revalidate`. Syaratnya satu instans atau cache handler bersama.

### Dasar deploy

| Hal | `kost-web` | `kost-ml` |
| --- | --- | --- |
| Akses | Publik | Privat; hanya service account `kost-web` |
| Dockerfile | `web/Dockerfile` | `ml/Dockerfile` |
| Isi image | Hasil `next build` dengan output standalone, ditambah `public` dan `.next/static` yang disalin manual | Python, dependensi, dan isi `ml/artifacts` |
| Alamat dengar | `0.0.0.0` pada `PORT`. `HOSTNAME` dipasang `0.0.0.0` di image, karena server standalone membaca variabel itu. | `0.0.0.0` pada `PORT` |
| Memori | 1 GiB, karena foto diolah di memori | Ditetapkan di spec 12 |
| `GET /health` | Publik; tidak menyentuh layanan lain | Hanya untuk pemanggil berizin; tidak memanggil Gemini |
| Stateless | Sesi di cookie; olah foto di memori; penghitung di Firestore; tanpa cache data | Artefak hanya dibaca |
| Log | stdout, tanpa cookie, token, email, atau data pribadi | stdout, tanpa isi pesan pengguna |

Build `kost-web` tidak boleh butuh kredensial atau sambungan ke Firestore. Semua pembacaan data dan konfigurasi terjadi saat server berjalan.

Pustaka olah gambar dan cara membangun image (ditetapkan pemilik repo, 17 November 2026):

- Pustaka olah gambar adalah `sharp`.
- `sharp` dipasang di dalam build container lewat `npm ci`, supaya binernya cocok dengan sistem di image. `node_modules` dari mesin pengembang tidak pernah disalin ke image; `.dockerignore` mengecualikannya.
- `web/.gcloudignore` memuat pola yang sama dengan `.dockerignore` **[turunan]**. `gcloud run deploy --source web` mengunggah folder sumber lebih dulu; tanpa `.gcloudignore`, `gcloud` memakai `.gitignore` di folder itu, dan `web/` tidak punya `.gitignore`, sehingga `node_modules` dan `.next` ikut terunggah. `.dockerignore` hanya membatasi konteks build, bukan unggahan.
- Tahap akhir image memuat `sharp` satu kali saat dibangun dan membuat satu gambar kecil. Bila binernya atau libvips tidak ikut di output standalone, build gagal di situ, bukan saat foto pertama diunggah (diterima pemilik repo, 19 November 2026).
- `next.config.ts` memasukkan `node_modules/sharp` dan `node_modules/@img` ke output standalone lewat `outputFileTracingIncludes` dengan kunci `"/*"`, mengikuti contoh di dokumentasi Next.js (`output.md`) (diterima pemilik repo, 19 November 2026). Alasannya temuan task 18: penelusuran berkas hanya menyalin berkas `.node` `sharp`, tanpa libvips. Di container hanya paket `@img` untuk Linux yang terpasang (`npm ci`), jadi hanya itu yang ikut. Bahwa cara ini cukup untuk image Linux **[belum terverifikasi]**; buktinya langkah pemeriksaan `sharp` di Cloud Build (task 23).
- Image berbasis `node:24.16.0-bookworm-slim`, sama dengan versi Node.js di laptop, dan berjalan sebagai pengguna `node` (diterima pemilik repo, 19 November 2026). `web/public` belum ada, jadi belum disalin; test gagal bila folder itu muncul tanpa `COPY` di Dockerfile **[turunan]**.
- Docker lokal tidak dipasang. Image dibangun Cloud Build saat deploy, dan kriteria container dicatat "diuji lewat Cloud Build saat deploy".

Service account dan peran:

| Service account | Peran | Untuk |
| --- | --- | --- |
| `kost-web` | `roles/datastore.user` | Baca dan tulis Firestore |
| `kost-web` | `roles/storage.objectUser` pada bucket foto | Simpan, baca, dan hapus foto |
| `kost-web` | `roles/run.invoker` pada layanan `kost-ml` | Memanggil `kost-ml` |
| `kost-web` | `roles/firebaseauth.admin` (diterima sementara untuk MVP, 23 November 2026; peran lebih sempit ditinjau di spec `gcp-deployment`, lihat Risks) | Verifikasi token, membuat cookie sesi, mencabut token |
| `kost-ml` | `roles/aiplatform.user` | Memanggil Gemini di Vertex AI |

Tidak ada berkas kunci service account, tidak ada Secret Manager, dan tidak ada kunci rahasia di environment variable. Kredensial datang dari identitas layanan Cloud Run.

Konfigurasi:

| Layanan | Wajib | Opsional |
| --- | --- | --- |
| `kost-web` | `PUBLIC_BASE_URL`, `GOOGLE_CLOUD_PROJECT`, `FIREBASE_WEB_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `STORAGE_BUCKET`, `KOST_ADDRESS` | `PORT`, `ML_BASE_URL`, `ML_TIMEOUT_SECONDS`, `WHATSAPP_NUMBER`, `KOST_MAP_LAT`, `KOST_MAP_LNG` |
| `kost-ml` | `GEMINI_MODEL` | `PORT`, `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION`, `GEMINI_TIMEOUT_SECONDS` |

- `FIREBASE_WEB_API_KEY` adalah pengenal publik proyek, bukan kunci rahasia. Nilai ini dan `FIREBASE_AUTH_DOMAIN` dibaca server lalu diteruskan ke halaman masuk. Tidak ada variabel `NEXT_PUBLIC_*`, supaya satu image bisa dipakai di semua lingkungan.
- Bila `ML_BASE_URL` kosong, chatbot langsung memakai jawaban cadangan dengan `fallback_reason` bernilai `ml_unavailable`, tanpa mencoba sambungan. Bila `kost-ml` tidak punya kredensial Vertex AI, layanan tetap mulai dan menjawab dengan jawaban cadangan.
- Nilai bawaan batas waktu **[turunan]**: `ML_TIMEOUT_SECONDS` 15 detik dan `GEMINI_TIMEOUT_SECONDS` 10 detik. Angka ini belum diukur, dan diukur ulang setelah `kost-ml` di-deploy.
- Batas chat, batas foto, dan jumlah kamar di "Paling banyak ditanyakan" adalah konstanta di kode, bukan environment variable.
- Tiap layanan punya `.env.example` yang memuat semua nama variabel. Nilainya hanya nilai lokal untuk emulator atau nilai buatan berlabel, siap disalin untuk menjalankan layanan di lokal; tanpa kunci rahasia dan tanpa nilai proyek sungguhan (pemilik repo, 22 November 2026; rinciannya T63).

Pemeriksaan saat mulai **[turunan]**:

- `web/instrumentation.ts` memanggil modul `config` satu kali saat server mulai.
- Bila variabel wajib kosong, proses berhenti dengan kode keluar bukan nol dan pesan yang menyebut nama variabelnya, tanpa menampilkan nilai apa pun.
- Bila `K_SERVICE` terisi (penanda Cloud Run) dan salah satu dari `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`, atau `FIREBASE_STORAGE_EMULATOR_HOST` terpasang, proses berhenti dengan kode keluar bukan nol dan pesan yang menyebut nama variabelnya. Alasannya: dengan variabel emulator Auth, Admin SDK menerima token tanpa tanda tangan.
- Proses dihentikan dengan `process.exit(1)` secara eksplisit. Pemeriksaannya ada di `web/lib/server/startup-check.ts` dan dimuat dari `instrumentation.ts` hanya pada runtime Node.js, supaya Turbopack tidak memperingatkan pemakaian API Node.js di runtime Edge.
- Dibuktikan 17 November 2026 pada server standalone di laptop (`docs/testing/project-foundation.md`, task 6): proses berhenti dengan kode keluar 1 dan tidak ada permintaan yang mendapat jawaban. Server sempat mencetak "Ready" dan menerima sambungan sebelum berhenti; sambungan itu diputus tanpa jawaban. `register()` tidak dijalankan saat `next build`.
- Modul `config` mengulang pemeriksaan emulator setiap kali dipakai, sebagai lapis kedua.
- `kost-ml` juga berhenti saat mulai bila `GEMINI_MODEL` kosong, dengan kode keluar bukan nol dan pesan yang menyebut nama variabelnya.
- Pengaman emulator tidak diuji di Cloud Run, karena mengujinya berarti memasang variabel emulator di sana. Buktinya test dengan `K_SERVICE` tiruan, termasuk pada hasil build standalone yang dijalankan di laptop. Bukti dari container lokal tidak ada, karena Docker lokal tidak dipasang.

### Pengembangan lokal

- Firebase Emulator Suite menjalankan Authentication, Firestore, dan Storage. Project ID memakai awalan `demo-`, sehingga tidak ada sumber daya sungguhan yang tersentuh.
- Emulator Firestore memakai port 8080 secara bawaan. Port lokal `kost-web` dan `kost-ml` tidak boleh memakai 8080.
- Emulator butuh Java JDK 11 atau lebih baru.
- Vertex AI tidak punya emulator. Di test, pemanggilan Gemini diganti tiruan. Untuk mencoba Gemini sungguhan dari lokal, pengembang memakai kredensial Google miliknya sendiri.
- Akun pengelola untuk test dibuat di emulator saat test disiapkan. Tidak ada kata sandi sungguhan di repo.
- Emulator Auth menerima token tanpa tanda tangan, tidak memeriksa indeks Firestore, dan tidak meniru IAM. Hal-hal itu baru terbukti di proyek sungguhan.

## Components and Interfaces

### Peta halaman dan route

Semua halaman dirender di server. Data dibaca saat request.

"Kamar publik" berarti kamar yang tampil di katalog: `isActive` benar dan `verificationStatus` bernilai `verified`.

Halaman publik, tanpa sesi:

| Path | Isi | Fungsi baca | Spec pemilik tampilan |
| --- | --- | --- | --- |
| `/` | Katalog kamar, "Paling banyak ditanyakan", alamat dan peta, widget chat | `listPublicRooms`, `getMostAskedRooms`, `getSiteInfo` | `public-catalog`, `popular-rooms`, `model-service-chatbot` |
| `/kamar/{code}` | Detail kamar, foto, tombol WhatsApp, tautan berbagi dan QR Code | `getPublicRoom` | `public-catalog` |

Halaman pengelola:

| Path | Isi | Spec pemilik |
| --- | --- | --- |
| `/pengelola/masuk` | Form masuk | `admin-auth` |
| `/pengelola` | Dashboard ringkasan kamar | `room-dashboard` |
| `/pengelola/kamar` | Daftar semua kamar, termasuk draf dan tidak aktif | `room-management` |
| `/pengelola/kamar/baru` | Tambah kamar | `room-management` |
| `/pengelola/kamar/{code}` | Ubah data, status, dan foto | `room-management` |

Semua halaman pengelola selain `/pengelola/masuk` memanggil `requireAdmin()` sebelum membaca data.

Route handler (rinciannya di `docs/api-contract.md`):

| Route | Akses | Kegunaan |
| --- | --- | --- |
| `GET /health` | Publik | Pemeriksaan hidup. Tidak menyentuh Firestore, Storage, atau `kost-ml`. Body datar, tanpa pembungkus `data`. |
| `POST /api/chat` | Publik, dibatasi | Pertanyaan chatbot. |
| `POST /api/chat/warmup` | Publik | Pemanasan `kost-ml`. |
| `POST /api/whatsapp-clicks` | Publik | Mencatat klik tombol WhatsApp. |
| `GET /foto/{code}/{photoId}/{berkas}` | Publik untuk kamar publik; selain itu butuh sesi pengelola | Menyajikan foto dari bucket privat. |
| `POST /api/admin/rooms/{code}/photos` | Sesi pengelola | Unggah foto. |

Berkas metadata: `robots.ts` (melarang perayapan `/pengelola`) dan `opengraph-image` di akar sebagai gambar pratinjau cadangan.

Metadata halaman kamar (`generateMetadata` di `/kamar/{code}`):

- Judul: kode dan tipe kamar, diikuti nama kost dari konstanta di modul `site`.
- Deskripsi: disusun dari fakta kamar dan memuat harga per bulan, ditulis di awal deskripsi supaya tidak terpotong di pratinjau. Status hunian tidak dimasukkan, karena aplikasi pesan menyimpan pratinjau dan status cepat berubah.
- Gambar pratinjau: turunan `og.jpg` foto sampul sebagai URL absolut dari `PUBLIC_BASE_URL`. Bila kamar belum punya foto, dipakai gambar cadangan.
- Kamar simulasi diberi keterangan simulasi di deskripsi.
- Kode tidak dikenal, kamar draf, dan kamar tidak aktif dijawab sama: halaman tidak ditemukan.
- Metadata dan isi halaman memakai satu pembacaan Firestore per request.

Tautan berbagi dan QR Code dibuat dari `PUBLIC_BASE_URL` dan hanya menunjuk path publik.

### Modul server

Semua modul di `web/lib/server` ditandai `server-only`, sehingga build gagal bila modul itu terimpor ke kode browser.

| Modul | Tanggung jawab |
| --- | --- |
| `config` | Membaca dan memvalidasi environment variable. Menolak berjalan bila variabel emulator terpasang di Cloud Run. |
| `firebase` | Inisialisasi Admin SDK dengan Application Default Credentials. Satu-satunya berkas kode aplikasi yang mengimpor Admin SDK. |
| `firestore-call` | Batas waktu panggilan Firestore sebagai konstanta (baca 10 detik, tulis 15 detik, **[turunan]** T20) dan pembungkus `firestoreRead` dan `firestoreWrite`. Batas waktu tercapai atau Firestore tidak terjangkau menjadi `SERVICE_UNAVAILABLE` dengan pesan untuk mencoba lagi. Pengaturan percobaan ulang pustaka Firestore tidak diubah. |
| `auth` | `createSession`, `getSession`, `requireAdmin`, `destroySession`. `getSession` membedakan tiga hasil: sesi sah, tanpa sesi yang sah, dan sesi tidak bisa diperiksa. Setiap panggilan Firebase Authentication dibungkus batas waktu 10 detik (T22). `destroySession` menghapus cookie walaupun pencabutan gagal (T24). |
| `admin-action` | `adminAction()` untuk Server Action dan `requireAdminRequest()` untuk route handler pengelola. Keduanya memakai `getSession` yang sama. |
| `rooms` | Repository kamar: baca, buat, ubah, ubah status, ringkasan dashboard. Memisahkan bentuk publik dan bentuk pengelola. |
| `photos` | Validasi dan olah foto, lalu memanggil `storage`. |
| `photo-files` | Nama, tipe, dan path objek turunan foto, tanpa `sharp`, supaya route `/foto/...` tidak memuat pustaka olah gambar (task 18). |
| `upload-body` | `readLimitedBody`: membaca body route unggah dengan batas yang dihitung sendiri (task 38, T40). |
| `photo-upload` | `parsePhotoForm` dan batas body route unggah (task 38, T41). |
| `photo-store` | `storeRoomPhoto`: mengolah foto lewat `photos`, menyimpan tiga turunan lewat `storage`, menambah entri lewat `addRoomPhoto`, dan menghapus ketiga objek lagi bila langkah sesudahnya gagal secara pasti; bila hasil penulisan entri tidak pasti, objek dibiarkan (task 39, T43, T53). |
| `room-page` | `loadPublicRoom`: pembacaan kamar untuk `/kamar/{code}`, dibungkus `cache()` dari React dan didahului `connection()`, sehingga metadata dan halaman berbagi satu pembacaan per request. |
| `storage` | Adaptor Cloud Storage. Satu-satunya modul yang menyentuh bucket: simpan, hapus, buka aliran baca. Setiap panggilan dibungkus batas waktu sendiri: baca 10 detik (membuka objek), tulis 30 detik (simpan dan hapus), **[turunan]** T21. Batas waktu tercapai atau Storage gagal menjadi `UPSTREAM_ERROR` dengan pesan untuk mencoba lagi; pengaturan percobaan ulang pustaka tidak diubah. Membuka objek yang tidak ada menghasilkan "tidak ada", bukan error. Menghapus objek yang sudah tidak ada dianggap berhasil (diterima pemilik repo, 18 November 2026). Aliran isi setelah objek dibuka tidak dibatasi waktu, karena status jawaban sudah terkirim. |
| `whatsapp-clicks` | `recordWhatsappClick` (task 42, T46) dan `getMostAskedRooms` (task 43, T47). |
| `chat-request` | `readChatRequest`: membaca dan memeriksa body `POST /api/chat` dengan skema `chatRequestSchema` di `lib/schemas/chat.ts`, batas body `MAX_CHAT_BODY_BYTES` (task 44, T48). |
| `chat-quota` | Pengenal pengunjung dan penghitung batas chat: `visitorOf`, `visitorCookieHeader`, `consumeChatQuota` (task 45, T49). |
| `day` | Tanggal kalender WIB untuk batas harian dan jendela 30 hari: `wibDate(now)` dan `dayWindow(now)` (task 41, T45). |
| `site` | Alamat, titik peta, dan nomor WhatsApp dari konfigurasi. Nama kost berupa konstanta di modul ini, bukan environment variable. Titik peta hanya terisi bila kedua koordinat ada (diterima pemilik repo, 18 November 2026). `siteMetadata(baseUrl)`: metadata layout akar, termasuk `metadataBase` (18.12). |
| `ml-client` | Memanggil `kost-ml`: ID token, batas waktu, pemetaan ke `snake_case`, jawaban cadangan, pemanasan. `askKostMl`, `warmKostMl`, `fallbackReply`, `toMlRoom` (task 46, T50). |
| `revalidate` | Satu fungsi yang dipanggil setiap aksi simpan untuk memperbarui halaman terkait: `revalidateRoomPages(code)` dan bentuk `revalidateAfterRoomChange` untuk `adminAction()` (task 36, T38, T39). |

Di luar `web/lib/server`:

- `web/lib/schemas`: skema Zod untuk kamar, foto, chat, dan klik. Tidak mengimpor apa pun dari `server`.
- `web/lib/firebase-client.ts`: Firebase Authentication di browser. Hanya diimpor komponen form masuk.

Cara menjaga batas:

- `server-only` di tiap modul server.
- Aturan lint yang melarang impor Admin SDK dan pustaka Google Cloud di luar `web/lib/server`, `web/scripts`, `web/tests`, dan `web/e2e`. Tiga folder terakhir tidak pernah ikut ke bundel browser; skrip akun pengelola dan test butuh Admin SDK untuk menulis ke Firebase Authentication dan mengisi emulator.
- Aturan lint yang melarang kode aplikasi mengimpor apa pun dari `web/scripts`, `web/tests`, dan `web/e2e`. Kode aplikasi berarti `web/app`, `web/components`, `web/lib`, `instrumentation.ts`, `proxy.ts`, dan `next.config.ts`.
- Security rules tolak-semua sebagai lapis terakhir bila ada kode klien yang mencoba membaca langsung.

### `adminAction()`

Semua Server Action pengelola dibungkus satu fungsi.

- Bentuk: `adminAction(schema, handler, revalidate, options?)` mengembalikan fungsi async yang diekspor dari `actions.ts`. `revalidate` adalah parameter, karena modul `revalidate` baru dibuat di task 36; aksi panel memberikan fungsi dari modul itu, dan test memakai tiruan **[turunan]**. Sejak task 36 test penjaga memastikan setiap aksi selain `signOut` memberikan fungsi dari modul itu (T39). `options` hanya berisi `signOutWhenAuthUnavailable`, khusus aksi keluar (T25).
- Urutan kerja: memeriksa cookie sesi, pencabutan, dan claim `admin`; memvalidasi masukan dengan skema Zod; menjalankan `handler`; memanggil `revalidate` bila berhasil.
- `redirect()` dari `handler` diteruskan ke Next.js, dan `revalidate` tidak dipanggil (T28). Karena itu hanya aksi keluar yang boleh mengalihkan dari `handler`; aksi yang mengubah data mengembalikan hasil, lalu halaman yang berpindah (pemilik repo, 20 November 2026).
- Tipe fungsi hasilnya: bila skema menerima `undefined`, argumen boleh dihilangkan (`signOut()`); bila tidak, argumen wajib. Masukan tetap bertipe `unknown`, karena skema yang memeriksanya saat berjalan (9.19).
- Setiap fungsi hasil `adminAction()` dicatat bersama opsinya di `WeakMap` dalam modul itu. Test penjaga membacanya lewat `adminActionOptions(fn)`: fungsi yang tidak tercatat bukan hasil `adminAction()`.
- Bila pemeriksaan sesi gagal, `handler` tidak dijalankan, tidak ada data yang dibaca atau ditulis, dan hasilnya gagal dengan `code` bernilai `UNAUTHENTICATED`. Cookie dihapus hanya bila server yakin sesinya tidak sah (T23).
- Bila sesi tidak bisa diperiksa karena Firebase Authentication tidak terjangkau, `handler` tidak dijalankan, tidak ada data yang dibaca atau ditulis, cookie tidak dihapus, dan hasilnya gagal dengan `code` bernilai `SERVICE_UNAVAILABLE` dan pesan untuk mencoba lagi. Pengecualiannya hanya aksi keluar dengan opsi `signOutWhenAuthUnavailable`: cookie dihapus dan pengelola dialihkan ke `/pengelola/masuk?keluar=perangkat-ini` (T25).
- Hasil selalu satu bentuk: berhasil dengan data, atau gagal dengan `code`, `message` berbahasa Indonesia, dan kesalahan per kolom. Kode gagal memakai daftar di `docs/api-contract.md` bagian 1.3.

Aturan letak **[turunan]**:

- Direktif `'use server'` hanya boleh ada di berkas `actions.ts` di bawah `web/app/pengelola/(panel)/` dan di `web/app/pengelola/masuk/actions.ts`.
- Setiap ekspor di `actions.ts` panel adalah hasil `adminAction()`, termasuk aksi keluar.
- Satu-satunya aksi di luar pembungkus adalah penukaran ID token menjadi cookie sesi, karena aksi itu dijalankan sebelum ada sesi.
- Pola mengekspor hasil pembungkus dari berkas `'use server'` untuk Next.js 16.4: dibuktikan 20 November 2026 di task 29, lewat `next build` lokal dan pemanggilan dari browser, baik lewat tombol maupun form. Di Cloud Run belum dicoba.

Test yang menjaganya:

- Test memuat setiap berkas `actions.ts` panel dan memanggil setiap ekspornya dalam tiga keadaan: tanpa cookie, dengan cookie tidak sah, dan dengan akun tanpa claim `admin`.
- Test lulus hanya bila setiap panggilan mengembalikan `UNAUTHENTICATED` dan isi Firestore serta Storage di emulator tidak berubah.
- Test gagal bila ada ekspor yang bukan hasil `adminAction()`, ada direktif `'use server'` di luar dua tempat yang diizinkan, atau opsi `signOutWhenAuthUnavailable` dipakai ekspor selain `signOut` di `(panel)/actions.ts`.
- Test juga gagal bila ekspor selain `signOut` mengalihkan dari `handler`. Pemeriksaannya dua lapis:
  - statis: sumber setiap `actions.ts` dibaca dengan TypeScript compiler API; setiap ekspor harus berbentuk `export const NAMA = adminAction(...)`, lalu `handler` dan fungsi di berkas yang sama yang dirujuknya dipindai untuk `redirect` atau `permanentRedirect` dari `next/navigation`;
  - saat berjalan: setiap ekspor dipanggil dengan sesi admin sah tanpa masukan; bila mengalihkan, ekspor itu harus `signOut` dan isi Firestore serta Storage harus tidak berubah.
- Batasnya: pengalihan lewat modul lain, dari aksi yang skemanya menolak `undefined`, tidak tertangkap keduanya.
- Pemeriksaan tipe 9.19: `web/tests/types/admin-action-calls.ts` dikompilasi oleh test unit lewat TypeScript compiler API dan harus tanpa error. Panggilan yang tidak boleh lolos ditandai `@ts-expect-error`.
- Aksi baru dari spec lain ikut teruji tanpa mengubah test, karena test membaca berkasnya sendiri.
- Pemeriksaan letak, pencatatan, pemindaian pengalihan, dan tipe berjalan di `npm test`. Pemanggilan dalam tiga keadaan dan dengan sesi sah berjalan di `npm run test:emulator`, karena butuh emulator (9.10).

Route handler pengelola memakai `requireAdminRequest()`, yang juga memeriksa header `Origin`. Server Action sudah diperiksa `Origin`-nya oleh Next.js; route handler tidak. Permintaan tanpa header `Origin`, atau dengan `Origin` yang tidak cocok dengan host, dijawab 403 `FORBIDDEN` sebelum sesi diperiksa. Bila sesi tidak bisa diperiksa, jawabannya 503 `SERVICE_UNAVAILABLE`.

### Alur login pengelola

```mermaid
sequenceDiagram
    participant P as Pengelola (browser)
    participant A as Firebase Authentication
    participant W as kost-web

    P->>W: buka /pengelola/masuk
    W-->>P: halaman masuk dan konfigurasi klien Firebase
    P->>A: email dan kata sandi
    A-->>P: ID token (hanya di memori)
    P->>W: Server Action: tukar ID token
    W->>A: verifikasi ID token
    Note over W: tolak bila login lebih dari 5 menit lalu<br>atau claim admin tidak ada
    W->>A: buat cookie sesi 7 hari
    W-->>P: pasang cookie sesi, alihkan ke /pengelola
    P->>W: halaman, aksi, atau route pengelola
    W->>A: verifikasi cookie dan pencabutan
    W-->>P: isi halaman, atau alihkan ke /pengelola/masuk
    P->>W: Server Action: keluar
    W->>A: cabut token pengguna
    W-->>P: hapus cookie, alihkan ke /pengelola/masuk
```

Rincian:

- **Masuk di browser.** Metode: email dan kata sandi. Status login di browser disimpan di memori, tidak di penyimpanan browser, lalu dibuang setelah cookie terpasang.
- **Penukaran.** Server memverifikasi ID token, menolak token yang login-nya lebih dari 5 menit lalu, dan menolak akun tanpa claim `admin`. Akun tanpa claim tidak pernah mendapat cookie.
- **Cookie.** Nama `__session`, `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, masa berlaku 7 hari. Cookie dibuat dan ditandatangani Firebase, jadi tidak ada rahasia sesi yang harus disimpan.
- **Pemeriksaan.** `getSession` memverifikasi cookie, memeriksa pencabutan, dan memeriksa claim `admin`. Halaman memakainya lewat `requireAdmin()`, Server Action lewat `adminAction()`, dan route handler lewat `requireAdminRequest()`. Pemeriksaan di layout atau di `proxy.ts` tidak dianggap cukup.
- **Sesi tidak bisa diperiksa.** Bila Firebase Authentication tidak terjangkau atau tidak menjawab dalam 10 detik (T22), `getSession` tidak menganggap permintaan itu tanpa sesi. Halaman panel menampilkan halaman gagal dengan pesan untuk mencoba lagi, tanpa data panel apa pun, tanpa mengalihkan ke `/pengelola/masuk`, dan tanpa menghapus cookie. Aksi tukar token gagal dengan `SERVICE_UNAVAILABLE` tanpa memasang cookie **[turunan]**.
- **Status halaman gagal: 200, bukan 503.** Dengan Cache Components, Next.js mengirim shell yang sudah di-prerender beserta header dan status 200 sebelum pemeriksaan saat request berjalan. Status itu tidak bisa diubah lagi. Hanya `proxy.ts` yang bisa mengatur status sebelum render. Rujukannya dokumentasi Next.js 16.4.6 di `web/node_modules/next/dist/docs/01-app/02-guides/streaming.md`, bagian "The HTTP contract", termasuk catatan "Good to know" tentang Cache Components. Task 18 melihat hal yang sama: `notFound()` sampai di browser sebagai 200 dengan `noindex`. Karena itu halaman gagal dikirim dengan 200 dan `noindex` (pemilik repo, 20 November 2026). Hal yang sama berlaku untuk `redirect()` dari halaman: karena terjadi sesudah streaming dimulai, pengalihannya terjadi di browser, bukan lewat header HTTP.
- **Cache halaman panel.** Halaman panel, termasuk halaman gagal, dikirim dengan `Cache-Control` yang memuat `no-store` (8.19). Halaman dinamis mendapat `private, no-cache, no-store, max-age=0, must-revalidate` dari Next.js (`cdn-caching.md`, "Cache-Control headers"); Playwright memeriksanya di task 32. Terukur di task 32: semua keadaan halaman panel memuat `no-store`, dan header `Cache-Control` dari `next.config.ts` tidak ditimpa Next.js, jadi test itulah yang menjaganya.
- **`proxy.ts`.** Hanya mengalihkan permintaan GET dan HEAD ke `/pengelola/...` yang tidak membawa cookie `__session`, selain `/pengelola/masuk` dan turunannya (T29). Matcher-nya `/pengelola/:path*`, jadi `/api/...` dan halaman publik tidak tersentuh. Isi cookie tidak diperiksa dan tidak ada panggilan ke Firebase. Ini kenyamanan, bukan pengaman: cookie palsu lolos `proxy.ts` lalu ditolak `requireAdmin()`.
- **Halaman panel.** Setiap `page.tsx` di bawah `web/app/pengelola/(panel)/` memakai komponen server `AdminGate` (`web/components/panel/admin-gate.tsx`) di dalam `<Suspense>`. `AdminGate` memanggil `requireAdmin()` sebelum isi halaman dirender:
  - tanpa sesi sah, `requireAdmin()` mengalihkan;
  - bila sesi tidak bisa diperiksa, `AdminGate` hanya merender pesan tetap untuk mencoba lagi;
  - error lain diteruskan ke `error.tsx`.

  Isi halaman diberikan sebagai fungsi yang menerima sesi, jadi isi tidak dirender tanpa sesi sah. Layout `(panel)` hanya memasang `noindex` dan tidak memeriksa sesi. Ada test yang gagal bila sebuah `page.tsx` panel tidak memakai `AdminGate`.
- **Keluar.** Server mencabut token pengguna dan menghapus cookie. Pencabutan mengakhiri semua sesi akun itu, bukan hanya sesi di perangkat ini. Bila pencabutan gagal atau melewati batas waktu, cookie tetap dihapus, kegagalannya dicatat di log tanpa data pribadi, dan pengelola diberi tahu bahwa keluar berhasil di perangkat ini (T24). Bila Authentication bahkan tidak bisa memeriksa sesi, cookie juga dihapus tanpa pencabutan (T25). Pesannya dibawa parameter `keluar=perangkat-ini` (T26). Sesi di perangkat lain baru berakhir bila keluar diulang saat Authentication terjangkau, atau saat cookie-nya kedaluwarsa.
- **Pendaftaran.** Pendaftaran akun dari klien dimatikan di pengaturan proyek **[belum terverifikasi]** caranya. Walaupun begitu, pengaman yang sebenarnya adalah claim `admin`.

### Skrip akun pengelola

Semua skrip di `web/scripts` dijalankan dengan `tsx` (devDependency versi persis): `tsx --conditions=react-server scripts/<nama>.ts`. Condition `react-server` membuat paket `server-only` menjadi modul kosong, sehingga skrip bisa memakai modul `web/lib/server` **[belum terverifikasi]**; dibuktikan di task 21. (Pemilik repo, 18 November 2026.)

Sejak 23 November 2026 perintah npm skrip admin adalah `node --env-file-if-exists=.env.local --conditions=react-server --import tsx scripts/<nama>.ts`, sehingga skrip membaca `web/.env.local` sendiri bila berkas itu ada, dan variabel yang sudah terpasang di terminal didahulukan **[turunan]** T67.

Akun pengelola dibuat dan diberi claim `admin` lewat skrip Admin SDK, bukan lewat aplikasi dan bukan lewat konsol.

- Perintah: `npm run create-admin` di folder `web`, dijalankan pemilik proyek dengan kredensial Google miliknya sendiri. Pola dan pesannya mengikuti skrip kamar contoh (`seed-sample-room.ts`).
- Skrip tidak menerima argumen apa pun. Argumen membuat skrip berhenti tanpa mengubah apa pun dan tanpa mencetak isinya, supaya email atau kata sandi tidak tersimpan di riwayat shell **[turunan]**.
- Tujuan dicetak lebih dulu. Bila `FIREBASE_AUTH_EMULATOR_HOST` terpasang, proyek harus berawalan `demo-` dan skrip menyatakan bahwa ia menulis ke emulator. Bila tidak, skrip menyatakan bahwa ia menulis ke proyek Firebase sungguhan dan menyebut ID proyeknya.
- Email diketik saat skrip berjalan **[turunan]**, dibersihkan dari spasi, dijadikan huruf kecil, lalu divalidasi **[turunan]**. Email tidak sah membuat skrip berhenti tanpa mengulang isinya.
- Skrip meminta konfirmasi dengan mengetik "ya". Sebelum jawaban itu, tidak ada panggilan ke Firebase Authentication.
- Skrip membuat akun tanpa kata sandi bila belum ada, lalu memasang claim `admin` dengan claim lain dipertahankan (T30).
- Bila akun belum punya kata sandi, skrip meminta Firebase Authentication mengirim email atur kata sandi ke alamat itu, lewat `accounts:sendOobCode` (`PASSWORD_RESET`) dengan `FIREBASE_WEB_API_KEY` (T31). Pengelola mengatur kata sandinya sendiri lewat email itu. Akun yang sudah punya kata sandi hanya mendapat claim (T30). (Pemilik repo, 20 November 2026)
- Karena itu pengelola yang lupa kata sandinya tidak tertolong skrip ini. Halaman masuk wajib menyediakan "lupa kata sandi", dikerjakan spec `admin-auth` (10.11; pemilik repo, 20 November 2026).
- Skrip tidak pernah mencetak kata sandi, token, kode, tautan, email, atau uid, dan tidak menulis apa pun ke berkas.
- Menjalankan skrip dua kali untuk email yang sama tidak membuat akun kedua. Bila pengiriman email gagal, skrip menyebut bahwa akun dan claim sudah ada, dan menjalankannya lagi akan mengirim email lagi.
- Diuji di emulator saja. Menjalankannya ke proyek sungguhan menunggu persetujuan pemilik repo di spec `gcp-deployment` (10.9).
- Batas waktu memakai `authCall` dari `web/lib/server/auth-call.ts`, bukan dari `auth.ts`. `auth.ts` memuat `next/headers` dan `next/navigation`, yang tidak bisa dimuat skrip di luar Next.js (temuan task 33).

### Unggah foto

Unggah foto memakai route handler `POST /api/admin/rooms/{code}/photos`, bukan Server Action.

Di browser (form milik spec `room-management`):

- Foto diperkecil sebelum dikirim: sisi terpanjang paling besar 1600 px, dikodekan ulang sebagai JPEG **[turunan]**.
- Bila browser tidak bisa membaca berkas (misalnya format yang tidak didukung), form menampilkan pesan dan tidak mengirim apa pun.
- Form menampilkan status memuat, berhasil, dan gagal.

Di server:

- Urutan pemeriksaan: `Origin`, sesi dan claim admin, kamar ada, ukuran paling besar 5 MB, jenis berkas dari isinya (JPEG, PNG, WebP), jumlah foto kurang dari 8.
- Ukuran diperiksa dari header dan dari jumlah byte yang benar-benar diterima. Unggahan dihentikan begitu melewati batas.
- Server memperbaiki orientasi, membuang metadata EXIF, termasuk lokasi GPS, lalu membuat tiga turunan. EXIF dibuang sebelum apa pun disimpan ke bucket. Berkas asli tidak disimpan.
- Skrip kamar contoh (task 21) mengolah fotonya lewat modul `photos` yang sama, jadi EXIF dan lokasi GPS juga dibuang sebelum foto itu sampai ke bucket. Berkas asli tidak diunggah. (Pemilik repo, 18 November 2026.) Olah foto dilakukan di memori, tanpa menulis ke disk. Pustakanya `sharp`, dengan syarat pemasangan di bagian "Dasar deploy".
- Berkas yang hanya berawalan tanda JPEG, PNG, atau WebP tetapi tidak bisa dibaca ditolak sebagai format salah (`UNSUPPORTED_MEDIA_TYPE`; diterima pemilik repo, 18 November 2026).
- Turunan disimpan lewat adaptor `storage`, lalu entri foto ditambahkan ke dokumen kamar dalam transaksi yang memeriksa batas 8.
- Fungsi repository `addRoomPhoto` (task 37, dikerjakan sebelum task 21) menerima entri dengan `id` dari `newPhotoId()` (UUID versi 4), karena path objek sudah memuat ID itu sebelum entri ditulis. Kode tidak dikenal menjadi `NOT_FOUND` tanpa menulis; entri dengan `id` yang sudah ada dianggap berhasil tanpa perubahan, supaya aman diulang; kamar dengan 8 foto menjadi `PHOTO_LIMIT_REACHED` dengan pesan "Satu kamar paling banyak punya 8 foto." Ketiganya diterima pemilik repo, 19 November 2026. `createdAt` entri diisi waktu server saat transaksi, bukan `serverTimestamp()`, karena Firestore tidak menerima `serverTimestamp()` di dalam array.
- Bila penulisan ke Firestore gagal setelah objek tersimpan, server mencoba menghapus objek itu.
- Setelah berhasil, fungsi `revalidate` dipanggil.
- Penyimpanan (task 39, `lib/server/photo-store.ts`, T43, diterima pemilik repo 21 November 2026): ketiga turunan disimpan satu per satu dengan `Content-Type` dari `PHOTO_FILES`, lalu `addRoomPhoto` menambah entri dan mengembalikan `createdAt` yang ditulisnya, sehingga `created_at` di jawaban 201 sama dengan isi dokumen. Bila menyimpan objek gagal (502) atau entri tidak bisa ditulis (503; 409 karena unggahan lain mengambil tempat terakhir; 404 karena kamar hilang), ketiga path objek foto itu dihapus, bukan hanya yang diketahui tersimpan, supaya simpan yang tetap berhasil setelah batas waktu ikut terhapus. Penghapusan yang gagal hanya dicatat di log tanpa data. Kamar yang hilang selama penyimpanan dijawab 404 dengan pesan yang sama seperti kode tidak dikenal.

Batas body di Next.js 16.4.6 (task 38): route handler tidak punya batas bawaan dan menerima body sebagai stream, jadi batasnya dihitung route sendiri (T40). `proxy.ts`, yang menampung body sampai 10 MB, tidak dipasang pada path `/api/...`. Keduanya terbukti pada build standalone lokal dengan Node.js 24.11.1: `Content-Length` jujur 6 MB dan chunked sampai 64 MB dijawab 413, `Content-Length` yang berbohong hanya memberi route byte sebanyak yang diumumkan, dan peringatan "Request body exceeded" tidak muncul di log server. Penolakan sebelum body selesai dibaca memuat `Connection: close` (T42), karena tanpa itu Node.js terus membaca sisa body setelah menjawab. Perilaku lapisan depan Cloud Run terhadap body besar **[belum terverifikasi]**.

### Route `/foto/...`

- Route membaca dokumen kamar lebih dulu.
- Bila kamar publik dan `photoId` terdaftar di kamar itu, foto disajikan dengan `Cache-Control: public, max-age=31536000, immutable`. Aman karena setiap unggahan mendapat `photoId` acak baru, jadi isi satu URL tidak pernah berubah (diterima pemilik repo, 18 November 2026).
- Kode kamar di path hanya dilayani dalam bentuk yang disimpan (huruf besar); foto yang terdaftar tetapi objeknya hilang dijawab 404 yang sama (keduanya diterima pemilik repo, 18 November 2026).
- Bila kamar draf atau tidak aktif, foto hanya disajikan kepada request dengan sesi pengelola yang sah, dengan `Cache-Control: private, no-store`.
- Selain itu jawabannya 404. "Tidak ada" dan "tidak boleh" dijawab sama.
- "Terverifikasi" pada aturan pemilik repo saya baca sebagai kamar publik: aktif dan `verified` **[turunan]**.
- Pemeriksaan sesi hanya dilakukan bila kamar bukan kamar publik, supaya foto katalog tidak memanggil Firebase Authentication.
- Bila kamar bukan kamar publik dan sesi tidak bisa diperiksa, jawabannya tetap 404 **[turunan]**, supaya "tidak ada" dan "tidak boleh" tetap tidak bisa dibedakan.
- Cabang sesi pengelola (task 40, T44, diterima pemilik repo 21 November 2026): kamar dibaca sekali dengan `getAdminRoom`, yang juga memuat draf dan kamar tidak aktif, menggantikan `getPublicRoom`. Foto yang tidak terdaftar ditolak sebelum sesi dilihat. Untuk kamar yang bukan kamar publik, cookie `__session` dibaca dari header request (`sessionCookieOf`) dan diperiksa `checkSessionCookie`; cookie kosong atau tidak ada tidak memanggil Firebase Authentication. Route foto tidak pernah menghapus cookie, supaya setiap 404 tetap sama, termasuk tanpa header `Set-Cookie`.

### Chat: batas dan pemanasan

`POST /api/chat`:

1. Memvalidasi body. Pesan lebih dari 500 karakter ditolak dengan 422.
2. Mengenali pengunjung dari cookie `visitor` berisi UUID versi 4. Bila cookie tidak ada atau isinya bukan UUID versi 4, dibuat UUID baru.
3. Dalam satu transaksi Firestore: membaca penghitung harian lebih dulu dan menolak dengan `CHAT_DAILY_LIMIT_REACHED` bila batasnya tercapai, tanpa membaca penghitung pengunjung; lalu membaca penghitung pengunjung dan menolak dengan `RATE_LIMITED` bila batasnya tercapai; selain itu menambah keduanya. Jadi bila kedua batas tercapai, yang dilaporkan batas harian.
4. Membaca fakta kamar publik, membuang kamar dengan `dataSource` bernilai `simulated`, lalu memanggil `kost-ml`.
5. Menjawab 200, termasuk saat memakai jawaban cadangan.

Batas (keputusan pemilik repo, 3 Desember 2026, menggantikan 20 dan 500 **[turunan]** dari T5): 100 pesan per pengunjung per hari dan 2.000 pesan per hari untuk semua pengunjung. Hari dihitung dalam WIB.

- Pelaksanaan validasi (task 44, T48, diterima): `readChatRequest` di `lib/server/chat-request.ts` membaca body paling besar 64 KiB lewat `readLimitedBody`, lalu JSON UTF-8, lalu `chatRequestSchema`; panjang dihitung dalam code point Unicode.
- Pelaksanaan batas (task 45, T49, diterima): `lib/server/chat-quota.ts`. `visitorOf(request)` memakai cookie `visitor` pertama bila polanya UUID versi 4 berhuruf kecil, dan membuat `randomUUID()` bila tidak. `visitorCookieHeader(id)` hanya dipasang untuk ID baru. `consumeChatQuota(visitorId, now)` menjalankan satu `runTransaction` di dalam `firestoreWrite`: dokumen hari dibaca lebih dulu, lalu dokumen pengunjung, lalu keduanya ditulis dengan `count` + 1. Penolakan adalah `AppError` `CHAT_DAILY_LIMIT_REACHED` atau `RATE_LIMITED` dan tidak menulis apa pun. ID pengunjung tidak pernah masuk log atau pesan error.

- Error 429 membawa `message` yang menyebut batas mana yang tercapai, kapan bisa mencoba lagi, dan arahan ke tombol WhatsApp pengelola.
- Request yang ditolak tidak memanggil `kost-ml`.
- Bila Firestore tidak terjangkau, `kost-web` tidak memanggil `kost-ml` dan menjawab dengan jawaban cadangan. Dengan begitu gangguan Firestore tidak membuka pemakaian Gemini tanpa batas.
- Cookie `visitor` tidak ditandatangani, karena repo ini tidak memakai kunci rahasia. Pengunjung yang membuang cookie mendapat hitungan baru; batas harian semua pengunjung menjadi pengaman biayanya.

`POST /api/chat/warmup`:

- Widget chat (spec `model-service-chatbot`) mengirim request ini satu kali saat dibuka, tanpa menunggu jawabannya.
- `kost-web` memanggil `GET /health` milik `kost-ml` dengan batas waktu pendek dan selalu menjawab 204.
- Tidak membaca Firestore, tidak memanggil Gemini, dan tidak mengurangi batas pesan.

### Klik WhatsApp dan "Paling banyak ditanyakan"

Pencatatan klik:

- Tombol WhatsApp adalah tautan biasa ke percakapan dengan pesan template. Saat ditekan, browser juga mengirim `POST /api/whatsapp-clicks` dengan `navigator.sendBeacon` **[turunan]**.
- Percakapan tetap terbuka walaupun pencatatan gagal atau JavaScript mati.
- Server menghitung klik hanya bila kamar itu kamar publik, request tidak membawa sesi pengelola yang sah, dan header `Origin` tidak ada atau cocok dengan host. Bila request membawa cookie sesi dan sesi tidak bisa diperiksa, klik tidak dihitung **[turunan]**.
- Hitungan disimpan dengan penambahan atomik pada dokumen hari itu. Yang disimpan hanya kode kamar dan angka. Tidak ada alamat IP, user agent, cookie, atau pengenal pengunjung.
- Route selalu menjawab 204 dan tidak menunjukkan apakah klik dihitung.
- Klik berulang dari pengunjung yang sama dihitung semua **[turunan]**.
- Pelaksanaan (task 42, T46, diterima pemilik repo 21 November 2026):
  - `app/api/whatsapp-clicks/route.ts` memeriksa dari yang paling murah: `Origin` (tidak ada atau sama dengan host; `"null"` dianggap asing; `originMatchesHost` di `lib/server/admin-action.ts`), body paling besar 1 KiB lewat `readLimitedBody`, JSON dan skema `whatsappClickSchema`, kamar publik (`getPublicRoom`), lalu sesi bila cookie `__session` tidak kosong;
  - body dibaca sebagai JSON apa pun `Content-Type`-nya, karena `navigator.sendBeacon` dengan body string mengirim `text/plain;charset=UTF-8` (dibuktikan e2e di Chromium; kontrak 1.2 dan 2.4);
  - cookie yang terbukti bukan sesi pengelola (rusak, atau akun tanpa claim) dihitung sebagai pengunjung biasa; route tidak pernah menghapus cookie;
  - `recordWhatsappClick(code)` di `lib/server/whatsapp-clicks.ts`: satu `set` dengan `merge` berisi `counts.{kode}` = `increment(1)` dan `updatedAt`, tanpa transaksi;
  - jawaban selalu 204 tanpa body dengan `Cache-Control: no-store`; log kegagalan hanya memuat jenis error.

Pembacaan "Paling banyak ditanyakan" (`getMostAskedRooms`):

- Membaca dokumen klik untuk hari ini dan 29 hari sebelumnya (WIB), lalu menjumlahkan per kamar.
- Hanya kamar publik yang masuk daftar.
- Mengembalikan paling banyak tiga kamar dengan minimal satu klik, diurutkan dari jumlah terbesar **[turunan]**. Kamar dengan jumlah sama mendapat peringkat yang sama dan diurutkan menurut kode kamar. Bila nilai seri membuat lebih dari tiga kamar memenuhi syarat, daftar tetap dipotong tiga menurut urutan itu. Kamar dengan nol klik dalam periode tidak pernah masuk daftar. Ini aturan seri yang disepakati pemilik repo.
- Mengembalikan juga jumlah klik tiap kamar, tanggal awal dan akhir periode, dan keterangan sumber.
- Bila tidak ada klik dalam periode itu, hasilnya daftar kosong dengan periode yang sama.
- Pelaksanaan (task 43, T47, diterima pemilik repo 21 November 2026): `getMostAskedRooms(now)` di `lib/server/whatsapp-clicks.ts` membaca 30 dokumen hari dengan satu `getAll` dan kamar publik dengan `listPublicRooms`, lalu mengembalikan `{ state, rooms, period, sourceLabel, countLabel, emptyMessage }`. `state` bernilai `ranked` atau `empty`. Tiap kamar membawa `rank`, `code`, `name`, `roomType`, dan `whatsappClicks`, dan sejak `popular-rooms` task 2 juga `isSimulated` (data atau status simulasi, untuk label "Simulasi"; `popular-rooms` P1, 24 November 2026). Field itu tidak mengubah urutan atau peringkat. Peringkat memakai cara kompetisi (5, 5, 3 menjadi 1, 1, 3). Hanya bilangan bulat positif di `counts` yang dijumlahkan. Label: "Jumlah klik tombol WhatsApp di katalog ini", "klik tombol WhatsApp", dan "Belum ada klik tombol WhatsApp pada periode ini." Firestore tidak terjangkau menjadi `SERVICE_UNAVAILABLE`, bukan daftar kosong. Tidak ada cache di modul ini.

Tampilan (spec `popular-rooms`):

- Judul bagian: "Paling banyak ditanyakan".
- Keterangan sumber dan periode selalu tampil, misalnya bahwa urutan berasal dari jumlah klik tombol WhatsApp di katalog ini pada rentang tanggal tertentu.
- Jumlah klik tidak disebut sebagai jumlah penyewaan, peminat, atau kamar terlaris.
- Bila daftar kosong, tampil keterangan bahwa belum ada data klik untuk periode itu.

Yang tidak dipakai lagi: data acuan yang diisi dan disetujui pengelola, koleksi `popularRoomReferences`, dan halaman `/pengelola/kamar-diminati`.

### Hubungan `kost-web` ke `kost-ml`

- `kost-ml` di-deploy dengan autentikasi wajib. Service account `kost-web` diberi peran pemanggil pada layanan itu.
- `ml-client` meminta ID token dengan audience URL `kost-ml`, lalu mengirimnya di header `Authorization`. Tidak ada token bersama dan tidak ada pemeriksaan token di kode `kost-ml`.
- Di lokal, `ML_BASE_URL` menunjuk `http://127.0.0.1`. `ml-client` hanya menyertakan ID token bila `ML_BASE_URL` memakai HTTPS. Bila konfigurasi produksi salah, panggilan ditolak Cloud Run dan chatbot memakai jawaban cadangan.
- Batas waktu berjenjang: `kost-web` menunggu `kost-ml` lebih lama daripada `kost-ml` menunggu Gemini. Dengan begitu gangguan Gemini berakhir sebagai jawaban cadangan dari `kost-ml`, bukan batas waktu di `kost-web`. Nilai bawaannya 15 dan 10 detik **[turunan]**.
- Bila `kost-ml` tidak terjangkau, menolak, atau melewati batas waktu, `POST /api/chat` tetap menjawab 200 dengan jawaban cadangan dan arahan ke pengelola.
- Katalog, halaman pengelola, dan dashboard tidak memanggil `kost-ml`.
- Pelaksanaan (task 46, T50, diterima): `lib/server/ml-client.ts` mengambil ID token dari metadata server Cloud Run dengan `fetch`, tanpa paket baru dan tanpa berkas kunci (keputusan pemilik repo, 21 November 2026, dengan enam syarat di baris T50). Satu batas waktu `ML_TIMEOUT_SECONDS` mencakup token, panggilan, dan pembacaan jawaban.

### Ekspor OpenAPI

- `/docs` milik `kost-ml` tidak terbuka untuk umum, jadi skema OpenAPI-nya diekspor ke `docs/openapi.json`.
- Perintah: `python -m app.export_openapi` di folder `ml` **[turunan]**. Perintah itu tidak memanggil Gemini dan tidak butuh kredensial.
- Test `pytest` membandingkan `docs/openapi.json` dengan skema yang dihasilkan aplikasi dan gagal bila berbeda. Dengan begitu berkas itu tidak bisa basi tanpa ketahuan.
- Bila `docs/openapi.json` berbeda dari `docs/api-contract.md`, kontrak yang benar dan kodenya diperbaiki.

## Data Models

### Ringkasan koleksi

| Koleksi | ID dokumen | Isi |
| --- | --- | --- |
| `rooms` | Kode kamar | Data kamar, status, sumber data, dan daftar fotonya. |
| `whatsappClickDays` | Tanggal WIB, `YYYY-MM-DD` | Jumlah klik tombol WhatsApp per kamar pada hari itu. |
| `chatQuotaDays` | Tanggal WIB, `YYYY-MM-DD` | Jumlah pesan chat semua pengunjung pada hari itu. |
| `chatVisitorQuotas` | `{visitorId}_{tanggal}` | Jumlah pesan chat satu pengunjung pada hari itu. |

Nama field memakai `camelCase`. Waktu disimpan sebagai tipe timestamp Firestore dan diisi server. Nilai pilihan disimpan sebagai string berbahasa Inggris.

### `rooms/{code}`

ID dokumen adalah kode kamar setelah dirapikan: spasi tepi dibuang dan huruf dijadikan besar. Pola kode: 1 sampai 20 karakter berupa huruf, angka, dan tanda hubung.

| Field | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `name` | string atau null | tidak | Nama kamar sebagai label opsional. |
| `roomType` | string | ya | Tipe kamar. Boleh sama untuk beberapa kamar. |
| `monthlyPrice` | bilangan bulat atau null | bersyarat | Rupiah per bulan, tidak negatif. Boleh kosong hanya selama draf. Tanpa nilai bawaan. |
| `facilities` | array string | ya | Boleh kosong. **PERUBAHAN BENTUK DOKUMEN** (spec `room-management`, 23 November 2026): kunci dari daftar fasilitas baku `FACILITY_OPTIONS` di `web/lib/schemas/facilities.ts`, tanpa duplikat, disimpan dalam urutan daftar baku; AC tidak termasuk, karena disimpan di `hasAc`. Sebelumnya teks bebas, paling banyak 20 butir; dokumen lama tetap terbaca (`room-management` K9) sampai dimigrasi skrip `migrate-facilities`. |
| `otherFacilities` | array string | ya, untuk dokumen bentuk baru | Boleh kosong. **PERUBAHAN BENTUK DOKUMEN** (spec `room-management`): isian "Fasilitas lainnya", paling banyak 10 butir, masing-masing 1 sampai 50 karakter setelah dirapikan, tanpa teks "AC" (`room-management` K8, K11). Tidak ada di dokumen lama, dan dibaca sebagai daftar kosong. |
| `houseLocation` | string | ya | `front` atau `back`. |
| `hasAc` | boolean | ya | Tanpa nilai bawaan, supaya tidak terisi tanpa disadari. |
| `status` | string | ya | `available`, `occupied`, atau `unconfirmed`. Saat dibuat: `unconfirmed`. |
| `statusSource` | string | ya | Sumber status hunian: `manager`, `interview`, atau `simulated`. Tanpa nilai bawaan. |
| `statusUpdatedAt` | timestamp | ya | Waktu perubahan status terakhir. |
| `availableFrom` | string atau null | tidak | **PERUBAHAN BENTUK DOKUMEN** (spec `catalog-reach` R2, persetujuan pemilik repo 5 Desember 2026: hanya menambah field opsional, tanpa migrasi). Tanggal `YYYY-MM-DD` saat kamar terisi diperkirakan tersedia lagi, hanya untuk status `occupied`, hari ini (WIB) sampai 6 bulan ke depan. Ditulis `null` oleh perubahan ke status lain dan oleh pengaktifan kembali. Tidak ada di dokumen lama, dibaca sebagai `null`. Bentuk publik hanya memuat tanggal yang belum lewat. |
| `dataSource` | string | ya | Sumber data kamar: `manager`, `interview`, atau `simulated`. Tanpa nilai bawaan. |
| `verificationStatus` | string | ya | `draft` atau `verified`. Saat dibuat: `draft`. |
| `isActive` | boolean | ya | Kamar tidak dihapus, hanya dinonaktifkan. Saat dibuat: `true`. |
| `photos` | array objek | ya | Paling banyak 8. Urutan array adalah urutan tampil; entri pertama menjadi foto sampul. |
| `createRequestId` | string | ya, untuk kamar yang dibuat repository | ID permintaan UUID versi 4 dari form tambah kamar. Khusus pengelola; tidak pernah masuk bentuk publik. Dipakai supaya simpan kamar baru aman diulang. |
| `createdAt` | timestamp | ya | |
| `updatedAt` | timestamp | ya | Waktu pembaruan terakhir dokumen. |

Aturan isi:

- Kamar `verified` wajib punya `monthlyPrice`. Draf boleh belum punya harga.
- `dataSource` dan `statusSource` dipisah, karena data kamar bisa nyata sementara status huniannya simulasi.
- Katalog publik hanya memuat kamar publik.
- Kamar `unconfirmed` tetap tampil, tetapi tidak sebagai tersedia.
- Kamar dengan `dataSource` atau `statusSource` bernilai `simulated` membawa penanda simulasi sampai ke tampilan.
- Rp600 ribu dari wawancara tidak dipakai sebagai nilai bawaan atau data contoh.

Kode kamar sebagai ID dokumen:

- Kamar dibuat dengan `create()` Firestore, yang gagal bila dokumen dengan ID itu sudah ada. Kamar tidak pernah dibuat dengan `set()`.
- Simpan kamar baru aman diulang (keputusan pemilik repo, 18 November 2026). Form tambah kamar membuat satu ID permintaan UUID versi 4 saat dibuka dan mengirimnya sebagai `requestId` setiap kali form itu disimpan. Repository menyimpannya sebagai `createRequestId`. Bila `create()` gagal karena dokumen sudah ada, repository membaca dokumen itu:
  - `createRequestId` sama dengan `requestId`: dijawab berhasil, dan kamar tidak diubah. Ini juga berlaku bila isi yang dikirim kedua kali berbeda, karena satu ID mewakili satu kali form dibuka.
  - `createRequestId` berbeda atau tidak ada: `DUPLICATE_ROOM_CODE`.
  - Pembacaan itu gagal atau melewati batas waktu: `SERVICE_UNAVAILABLE`.
- Dua permintaan buat dengan kode yang sama pada saat bersamaan menghasilkan tepat satu kamar.
- Kode tidak bisa diubah setelah kamar dibuat. Bila kode salah, kamar dinonaktifkan dan dibuat ulang.
- Tidak ada `id` terpisah. Halaman pengelola juga memakai kode di URL.

### Foto

Entri `photos` di dokumen kamar:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `id` | string | ID acak yang tidak bisa ditebak. |
| `altText` | string atau null | Teks alternatif. |
| `width`, `height` | bilangan bulat | Ukuran turunan besar, untuk mencegah tata letak bergeser. |
| `createdAt` | timestamp | Waktu diunggah. |

Objek di Cloud Storage:

| Objek | Isi | Dipakai untuk |
| --- | --- | --- |
| `rooms/{code}/{photoId}/thumb.webp` | Lebar paling besar 480 px | Kartu katalog |
| `rooms/{code}/{photoId}/large.webp` | Lebar paling besar 1280 px | Halaman detail |
| `rooms/{code}/{photoId}/og.jpg` | 1200 × 630 px, JPEG | Gambar pratinjau tautan |

Batas: JPEG, PNG, WebP; paling besar 5 MB; paling banyak 8 foto per kamar. Bucket privat.

### `whatsappClickDays/{tanggal}`

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `counts` | peta kode kamar ke bilangan bulat | Jumlah klik tiap kamar pada hari itu. Kamar tanpa klik tidak punya entri. |
| `updatedAt` | timestamp | Waktu penambahan terakhir. |

- Tidak ada field lain. Dokumen ini tidak memuat data pengunjung.
- Dokumen hari yang sudah lewat tidak diubah lagi dan tidak dihapus.
- Bentuk ini **[turunan]**: satu dokumen per hari membuat jendela 30 hari cukup dibaca dengan 30 dokumen, berapa pun jumlah kamarnya.

### `chatQuotaDays/{tanggal}` dan `chatVisitorQuotas/{visitorId}_{tanggal}`

| Koleksi | Field | Keterangan |
| --- | --- | --- |
| `chatQuotaDays` | `count`, `updatedAt` | Jumlah pesan semua pengunjung pada hari itu. |
| `chatVisitorQuotas` | `count`, `day`, `expiresAt`, `updatedAt` | Jumlah pesan satu pengunjung pada hari itu. `expiresAt` disiapkan untuk kebijakan kedaluwarsa otomatis; nilainya awal hari WIB berikutnya (T49 **[turunan]**). `chatQuotaDays` tidak punya `expiresAt` (pemilik repo, 21 November 2026). |

- `visitorId` adalah ID acak dari cookie `visitor`. Tidak ada alamat IP, user agent, atau isi pesan.
- Dokumen `chatVisitorQuotas` bertambah satu per pengunjung per hari. Apakah dokumen lama dihapus otomatis diputuskan di spec 12; design ini tidak menghapus data.

### Penjaga data

Firestore tidak punya batasan seperti SQL, dan Admin SDK melewati security rules. Karena itu:

- Semua aturan isi (kolom wajib, nilai pilihan, harga tidak negatif, harga wajib saat `verified`, batas foto) dijaga skema Zod di `web/lib/schemas`.
- Skema yang sama dipakai form di browser dan kode server. Pemeriksaan di server tetap yang menentukan.
- Hanya modul repository di `web/lib/server` yang menulis ke Firestore, dan modul itu selalu memvalidasi sebelum menulis. Tidak ada penulisan dari tempat lain.
- Setiap panggilan Firestore di repository dibungkus `firestoreRead` (10 detik) atau `firestoreWrite` (15 detik, termasuk transaksi) dari modul `firestore-call`, sehingga Firestore yang tidak terjangkau berakhir sebagai `SERVICE_UNAVAILABLE` dalam waktu yang diketahui, bukan menunggu percobaan ulang pustaka.
- Perubahan yang harus konsisten memakai transaksi: menambah foto (memeriksa batas 8), menambah penghitung chat, dan mengubah status. `setRoomStatus` membaca dokumen lebih dulu dalam transaksi, supaya aturan sumber status bisa diterapkan: `statusSource` menjadi `manager` kecuali kamar dengan `dataSource` atau `statusSource` `simulated`, yang kedua sumbernya tidak disentuh (`room-management` K2, disetujui pemilik repo 22 November 2026, berlaku sejak `room-management` task 5). Sebelumnya cukup satu `update()` (T33, task 34). `reactivateRoom` (`room-management` task 5) memakai transaksi dan aturan sumber yang sama.
- Ubah status dan nonaktifkan (task 34):
  - `setRoomStatus(code, status)` menulis ketiga field itu dengan satu waktu server, ditambah `statusSource` sesuai aturan di atas;
  - `deactivateRoom(code)` mengisi `isActive: false` dan `updatedAt`, dan dokumennya tetap ada;
  - kode tidak dikenal dijawab `NOT_FOUND` tanpa dokumen baru;
  - repository tidak punya operasi yang menghapus dokumen kamar atau mengubah kodenya. Test statis memeriksa `rooms.ts`: daftar ekspornya tetap, tanpa `delete`, `set`, `batch`, atau `bulkWriter`, dan setiap dokumen dirujuk lewat `roomRef()`.
- Tidak ada migrasi skema. Bila bentuk dokumen berubah, perubahan itu dicatat di design dan dokumen lama diperbarui lewat skrip, dengan persetujuan. Contohnya fasilitas baku (spec `room-management`): skrip `npm run migrate-facilities` mengubah `facilities` lama menjadi kunci dan `otherFacilities`, diuji di emulator, dan dijalankan ke proyek sungguhan hanya di spec `gcp-deployment` dengan persetujuan pemilik repo (`room-management` R11.5 sampai R11.7, K10).

### Cara baca

- Jumlah kamar sekitar 20. Katalog dan dashboard membaca seluruh koleksi `rooms` sekali, lalu menyaring dan menghitung di server.
- Dengan begitu katalog dan dashboard memakai sumber data yang sama, angka dashboard selalu cocok dengan daftar kamar, dan tidak perlu indeks komposit.
- Halaman detail dan route foto membaca satu dokumen.
- Fungsi baca untuk publik mengembalikan objek yang sudah disaring: hanya field pada daftar izin di bagian "Bentuk publik kamar", dan tanpa kamar draf atau tidak aktif.
- Ringkasan dashboard menghitung semua kamar aktif, termasuk yang masih draf: jumlah total, jumlah per status, dan jumlah kamar draf sebagai angka terpisah. Jumlah total dikurangi jumlah draf sama dengan jumlah kamar di katalog. Kamar tidak aktif tidak dihitung.
- Di `rooms.ts` (task 35) satu fungsi dalam membaca seluruh koleksi, dan dipakai `listPublicRooms`, `listAdminRooms`, dan `getRoomSummary`. `getRoomSummary` menghitung dari hasil `listAdminRooms` dengan fungsi murni `summarizeRooms`, jadi pembacaan dan penyaringnya sama dengan daftar (7.7). Bentuk pengelola dan bentuk ringkasan: T36 dan T37.

### Bentuk publik kamar

Fungsi baca publik menyusun objek dari daftar izin, bukan dengan membuang field tertentu. Field baru di dokumen kamar tidak ikut terbuka sampai ditambahkan ke daftar ini.

Daftar izin **[turunan]**:

| Field | Asal |
| --- | --- |
| `code` | ID dokumen. |
| `name`, `roomType`, `monthlyPrice`, `houseLocation`, `hasAc` | Field dokumen dengan nama yang sama. |
| `facilities` | Daftar teks, disusun `toPublicFacilities(facilities, otherFacilities)` di `web/lib/schemas/facilities.ts` dari kedua field dokumen: label kunci baku dalam urutan daftar baku, lalu fasilitas lainnya dalam urutan tersimpan, tanpa teks "AC" (AC hanya dari `hasAc`). Dokumen lama dibaca juga: teks yang bukan kunci menjadi fasilitas lainnya (spec `room-management` R11.4, R11.8, R11.9, K9, K11; diubah 23 November 2026, sebelumnya field dokumen dengan nama yang sama). |
| `status`, `statusUpdatedAt` | Field dokumen dengan nama yang sama. |
| `photos` | Tiap entri hanya `id`, `altText`, `width`, dan `height`. |
| `isDataSimulated` | Benar bila `dataSource` bernilai `simulated`. |
| `isStatusSimulated` | Benar bila `statusSource` bernilai `simulated`. |

Yang tidak ikut: `dataSource`, `statusSource`, `verificationStatus`, `isActive`, `createRequestId`, `createdAt`, `updatedAt`, dan `createdAt` tiap foto.

`statusUpdatedAt` dikembalikan sebagai string ISO 8601 dalam UTC, mengikuti aturan waktu di `docs/api-contract.md` bagian 1, supaya objek ini aman dikirim ke komponen klien. Daftar publik diurutkan menurut kode kamar, supaya urutannya tetap. Keduanya diterima pemilik repo pada 18 November 2026.

Daftar ini saya susun dari field yang dikirim ke `kost-ml` di kontrak 4.4, ditambah foto dan penanda simulasi data. Layar katalog belum dirancang. Bila spec `public-catalog` butuh field lain, daftar ini diubah lebih dulu.

### Security rules

- `firestore.rules`: menolak semua baca dan tulis dari klien, untuk semua koleksi.
- `storage.rules`: menolak semua baca dan tulis dari klien.
- Server memakai Admin SDK dengan service account, sehingga tidak terpengaruh rules.

### Yang sengaja tidak ada

- Koleksi akun dan sesi. Akun ada di Firebase Authentication; sesi berupa cookie bertanda tangan.
- Data penghuni, kontak keluarga, pembayaran, atau booking.
- Riwayat percakapan chatbot.
- Event kunjungan halaman (spec tambahan `interaction-analytics`).
- Catatan klik per pengunjung. Yang ada hanya jumlah per kamar per hari.
- Data harga untuk prediksi.

## Correctness Properties

Sifat berikut harus benar untuk semua masukan dan keadaan data, bukan hanya untuk contoh di test. Nomor requirement tiap sifat ada di tabel keterlacakan `requirements.md`.

| No | Sifat |
| --- | --- |
| P1 | **Batas server.** Tidak ada berkas di luar `web/lib/server`, `web/scripts`, `web/tests`, dan `web/e2e` yang mengimpor Admin SDK atau pustaka Google Cloud. Kode aplikasi tidak mengimpor apa pun dari tiga folder terakhir. Tidak ada modul `web/lib/server` yang masuk ke bundel browser. |
| P2 | **Akses pengelola.** Untuk setiap Server Action panel dan setiap route handler pengelola, permintaan tanpa cookie sesi yang sah dan claim `admin` tidak mengubah data dan tidak mengembalikan data pengelola. Hal yang sama berlaku saat sesi tidak bisa diperiksa. |
| P3 | **Pembacaan publik.** Untuk isi koleksi `rooms` apa pun, fungsi baca publik hanya mengembalikan kamar publik dan tidak pernah mengembalikan field di luar daftar izin bentuk publik. |
| P4 | **Keunikan kode.** Untuk dua permintaan buat kamar yang kodenya sama setelah dirapikan dan ID permintaannya berbeda, termasuk yang bersamaan, tepat satu berhasil. Yang lain gagal dengan `DUPLICATE_ROOM_CODE` dan kamar pertama tidak berubah. Permintaan dengan ID permintaan yang sama tidak pernah menghasilkan kamar kedua dan dijawab berhasil. |
| P5 | **Validasi sebelum tulis.** Setiap dokumen kamar yang ditulis repository memenuhi skema: harga tidak negatif, kamar `verified` punya harga, nilai pilihan sah, dan foto paling banyak 8. |
| P6 | **Status dan waktu.** Setiap perubahan `status` mengisi `statusUpdatedAt` dalam penulisan yang sama. |
| P7 | **Foto.** Route `/foto/...` tidak pernah mengirim isi berkas untuk kamar yang bukan kamar publik kepada request tanpa sesi pengelola. Jawaban untuk "tidak ada" dan "tidak boleh" tidak bisa dibedakan. |
| P8 | **Unggahan.** Berkas yang gagal validasi tidak meninggalkan objek di Storage. Berkas asli tidak pernah disimpan, dan turunan tidak memuat metadata EXIF, termasuk lokasi GPS. |
| P9 | **Batas chat.** Dalam satu hari WIB, jumlah panggilan ke `kost-ml` untuk satu ID pengunjung tidak lebih dari 100 dan untuk semua pengunjung tidak lebih dari 2.000 (sebelum 3 Desember 2026: 20 dan 500). Request yang ditolak tidak memanggil `kost-ml`. |
| P10 | **Hitungan klik.** Hitungan satu kamar pada satu hari sama dengan jumlah request klik yang sah untuk kamar itu pada hari itu. Request dengan sesi pengelola tidak mengubah hitungan. Dokumen klik hanya memuat kode kamar dan angka. |
| P11 | **"Paling banyak ditanyakan".** Daftar memuat paling banyak tiga kamar, semuanya kamar publik dengan minimal satu klik dalam jendela 30 hari, terurut dari jumlah terbesar lalu kode kamar, dan setiap angka bisa dihitung ulang dari dokumen harian. |
| P12 | **Ketahanan.** Katalog, halaman pengelola, dan dashboard tidak memanggil `kost-ml`. Untuk setiap jenis gangguan `kost-ml`, `POST /api/chat` menjawab 200 dengan jawaban cadangan. |
| P13 | **Pengaman emulator.** Konfigurasi yang memuat `K_SERVICE` dan salah satu variabel emulator tidak pernah menghasilkan server yang melayani permintaan. |
| P14 | **Rahasia dan data pribadi.** Tidak ada log atau body error yang memuat cookie, token, email, atau isi pesan pengguna, dan tidak ada kunci rahasia di konfigurasi. |
| P15 | **Pembaruan langsung.** Setelah aksi simpan berhasil, permintaan berikutnya ke halaman terkait menampilkan data baru. |
| P16 | **Tautan publik.** Tautan berbagi, QR Code, dan URL gambar pratinjau selalu berawalan `PUBLIC_BASE_URL` dan menunjuk path publik. |

## Error Handling

| Gangguan | Dampak | Perilaku |
| --- | --- | --- |
| `kost-ml` mati, menolak, atau lambat | Hanya chatbot | `POST /api/chat` menjawab 200 dengan jawaban cadangan dan arahan ke pengelola. Pemanasan tetap menjawab 204. |
| Gemini timeout, kuota habis, atau error | Hanya chatbot | `kost-ml` menjawab dengan FAQ statis dan alasan cadangannya. |
| Batas chat per pengunjung tercapai | Pengunjung itu saja | 429 `RATE_LIMITED` dengan pesan yang menyebut batasnya dan arahan ke WhatsApp. |
| Batas chat harian tercapai | Chatbot, sampai hari berganti | 429 `CHAT_DAILY_LIMIT_REACHED` dengan pesan yang jelas dan arahan ke WhatsApp. Katalog tidak terdampak. Kode ini juga dipakai bila kedua batas tercapai. |
| Firestore tidak terjangkau atau tidak menjawab dalam batas waktu (baca 10 detik, tulis 15 detik) | Halaman yang membaca data, chat, klik | Halaman menampilkan status gagal dengan pesan jelas. Chat memakai jawaban cadangan. Klik tidak tercatat. `GET /health` tetap 200. |
| Pencatatan klik gagal | Hitungan saja | Route tetap 204. Percakapan WhatsApp tetap terbuka. |
| Cloud Storage tidak terjangkau atau tidak menjawab dalam batas waktu (baca 10 detik, tulis 30 detik) | Unggah, hapus, dan tampil foto | Adaptor `storage` gagal dengan `UPSTREAM_ERROR` dalam batas waktu. Unggah gagal dengan pesan jelas; data kamar tetap bisa dibaca dan diubah. Foto yang gagal dimuat diganti gambar pengganti. |
| Foto ditolak (format, ukuran, jumlah) | Unggahan itu saja | Error dengan pesan yang menyebut format yang diterima, batas ukuran, atau batas jumlah. Tidak ada objek tersimpan. |
| Input tidak sah | Aksi itu saja | Hasil gagal dengan daftar kolom yang harus diperbaiki. |
| Kode kamar sudah dipakai | Aksi buat kamar | `DUPLICATE_ROOM_CODE` dengan pesan yang menyebut kodenya. Kamar yang sudah ada tidak berubah. |
| Tanpa sesi sah atau tanpa claim admin | Halaman, aksi, atau route itu saja | Halaman dialihkan ke `/pengelola/masuk`; aksi mengembalikan `UNAUTHENTICATED`; route menjawab 401. Tidak ada data yang berubah. |
| Firebase Authentication tidak terjangkau saat sesi diperiksa | Halaman, aksi, dan route pengelola | Halaman menampilkan halaman gagal berisi pesan coba lagi, tanpa data panel dan tanpa pengalihan ke `/pengelola/masuk`, dengan status 200, karena 503 tidak bisa dikirim dari halaman dengan Cache Components (bagian "Alur login pengelola"); aksi mengembalikan `SERVICE_UNAVAILABLE`; route menjawab 503. Cookie tidak dihapus dan tidak ada data yang berubah. Katalog tidak terdampak. |
| Kode kamar tidak dikenal, draf, atau tidak aktif | Halaman itu saja | Halaman tidak ditemukan, dengan tautan kembali ke katalog. |
| Variabel wajib kosong, atau variabel emulator terpasang di Cloud Run | Seluruh `kost-web` | Proses menolak mulai dengan pesan yang menyebut nama variabelnya. |
| `GEMINI_MODEL` kosong | Seluruh `kost-ml`, sehingga hanya chatbot | `kost-ml` menolak mulai dengan pesan yang menyebut nama variabelnya. Chatbot memakai jawaban cadangan. |

## Testing Strategy

Daftar ini adalah rencana. Belum ada yang dijalankan, sehingga belum ada hasil uji.

- **Vitest** (`web/tests`): skema Zod, pemetaan data, modul `config` termasuk pengaman emulator dengan `K_SERVICE` tiruan, dan repository terhadap emulator. Dokumentasi Next.js menyatakan Vitest belum mendukung Server Component async; bagian itu diuji lewat Playwright.
- **Pemisahan test emulator** (keputusan pemilik repo, 17 November 2026): test yang butuh emulator berada di `web/tests/emulator/` dan hanya dikumpulkan `web/vitest.emulator.config.mts`. `npm test` memakai `web/vitest.config.mts`, yang mengecualikan folder itu, sehingga berjalan tanpa Java dan emulator. `npm run test:emulator` menjalankan konfigurasi emulator lewat `firebase emulators:exec --only auth,firestore,storage --project demo-kost-umik-susi`. `npm run test:all` menjalankan `npm test` lalu `npm run test:emulator` dan gagal bila salah satunya gagal. Task dicentang hanya setelah `npm run test:all` lulus.
- **Uji semua aksi tanpa sesi:** test yang dijelaskan di bagian `adminAction()`, ditambah route unggah foto tanpa sesi dan dengan `Origin` asing atau tanpa header `Origin`.
- **Uji repository:** `create()` dengan kode yang sudah ada, termasuk dua permintaan bersamaan; simpan ulang dengan ID permintaan yang sama dan dengan ID yang berbeda; Firestore yang tidak terjangkau berakhir `SERVICE_UNAVAILABLE` dalam batas waktu; perubahan status; batas 8 foto.
- **Batas waktu pendek di test** (21.9, T32; pemilik repo, 20 November 2026). Test layanan tidak terjangkau memasang `KOST_TEST_DEADLINE_SCALE` hanya selama panggilan yang diukur. `withDeadline` mengalikan batas produksi dengan skala itu bila `NODE_ENV` bernilai `test` dan salah satu variabel emulator terpasang. Dengan skala test 0,02, batasnya menjadi:
  - Firestore: baca 200 ms, tulis 300 ms;
  - Cloud Storage: 200 dan 600 ms;
  - Authentication: 200 ms.

  Batas bawah tiap pengukuran tetap batas berskala jenis panggilan itu, jadi baca dan tulis masih dibedakan. Batas atas lebih kecil dari nilai produksi, jadi test gagal bila skala tidak terpakai. Nilai produksi tetap dijaga test unit dengan fake timer. `next start` dan image berjalan dengan `NODE_ENV=production`, sehingga skala tidak pernah berlaku di sana.
- **Uji sesi tidak bisa diperiksa:** dengan Firebase Authentication yang dibuat tidak terjangkau, halaman panel, setiap aksi panel, dan route unggah menolak tanpa mengubah data, tanpa pengalihan ke halaman masuk, dan tanpa menghapus cookie.
- **Uji batas chat dan klik:** pesan ke-21 dari satu pengunjung, pesan setelah batas harian, kedua batas tercapai bersamaan, klik dengan dan tanpa sesi pengelola, klik untuk kamar draf, pergantian hari WIB, dan jendela 30 hari.
- **Uji foto:** berkas bukan gambar, berkas terlalu besar, foto ke-9, turunan tanpa EXIF, dan route `/foto/...` untuk kamar publik, draf tanpa sesi, dan draf dengan sesi.
- **Playwright** (`web/e2e`), layar HP 360 px, terhadap hasil build yang dijalankan bersama emulator. Di spec ini Playwright menguji halaman yang sudah ada: halaman kamar dan halaman tidak ditemukan. Alur utama dari masuk, menyimpan kamar, sampai katalog publik menampilkan perubahannya menjadi kriteria spec 2 sampai 4, karena layarnya dibuat di sana.
- **Uji rules:** klien tanpa login dan klien dengan login sama-sama ditolak membaca dan menulis Firestore dan Storage. Dijalankan lewat `npm run test:emulator` dengan `@firebase/rules-unit-testing`.
- **Uji batas server:** build gagal bila modul `web/lib/server` diimpor dari komponen klien; lint gagal bila Admin SDK diimpor di luar folder yang diizinkan, atau bila kode aplikasi mengimpor dari `web/scripts`, `web/tests`, atau `web/e2e`.
- **Uji metadata:** HTML awal halaman kamar memuat judul, deskripsi, dan gambar pratinjau, termasuk saat diminta dengan user agent perayap pratinjau.
- **pytest** (`ml/tests`): `GET /health`, validasi request, bentuk error, jawaban cadangan dengan Gemini tiruan, dan kesamaan `docs/openapi.json` dengan skema aplikasi.
- **Container:** Docker lokal tidak dipasang. Tiap image dibangun Cloud Build dan dijalankan Cloud Run saat deploy, dan kriterianya dicatat "diuji lewat Cloud Build saat deploy": `kost-web` di uji nyata setelah kerangka, `kost-ml` di spec 12. Hal yang tidak bergantung pada container (pengaman emulator, sesi yang bertahan setelah proses dimulai ulang, olah foto) diuji pada hasil build standalone di laptop, terhadap emulator bila perlu.
- Bukti uji disimpan di `docs/testing/`.

### Uji nyata setelah kerangka

Task pertama setelah kerangka adalah uji di lingkungan sungguhan, sebelum mekanisme fondasi lain dan spec 2 sampai 11 dikerjakan. Letak ini ditetapkan pemilik repo pada 17 November 2026.

Kerangka berarti irisan tipis fondasi yang cukup untuk menyajikan satu halaman kamar publik dari Cloud Run. Isinya disetujui pemilik repo bersama `tasks.md`:

- scaffold `web`, modul `config` dengan pengaman emulator, `instrumentation.ts`, dan `GET /health`;
- emulator dan security rules, modul `firebase`, skema kamar, repository buat dan ubah kamar, dan fungsi baca publik;
- modul `site`, adaptor `storage`, modul `photos`, dan route `/foto/...` untuk kamar publik;
- halaman `/kamar/{code}` minimal dengan `generateMetadata`, gambar pratinjau cadangan, dan halaman tidak ditemukan;
- skrip kamar contoh dan `web/Dockerfile`.

Sesi pengelola, `adminAction()`, route unggah foto, chat, klik WhatsApp, dan `kost-ml` dikerjakan setelah uji ini.

Kamar contoh:

- Satu kamar dengan `dataSource` dan `statusSource` bernilai `simulated`. Datanya disimpan di `data/simulated`, dan kamar itu berlabel simulasi di halaman dan di deskripsi pratinjau. Harganya Rp750.000, ditetapkan pemilik repo sebagai data simulasi, bukan tarif Kost Umik Susi.
- Kamar dan fotonya ditulis lewat skrip di `web/scripts` yang memakai repository, modul `photos`, dan adaptor `storage`, karena route unggah belum ada pada tahap ini. Skrip menampilkan proyek yang dituju dan meminta konfirmasi sebelum menulis.
- Menjalankan modul bertanda `server-only` dari skrip **[belum terverifikasi]**.
- Foto contoh hanya foto yang boleh dipakai.

Prasyarat manual, dijalankan pemilik repo sendiri menurut `docs/setup-gcp.md`:

- P1 sampai P5: proyek Google Cloud, billing, budget alert, database Firestore di `asia-southeast2`, dan login gcloud.
- Q1 sampai Q6: API yang dibutuhkan, bucket foto privat, service account `kost-web` dengan perannya, nilai konfigurasi Firebase untuk browser, satu foto contoh yang boleh dipakai, dan HP dengan WhatsApp.

Task tidak dimulai sebelum pemilik repo mengonfirmasi semuanya siap. Bucket foto adalah bucket Cloud Storage biasa dengan akses seragam dan pencegahan akses publik; bucket itu tidak ditautkan ke Firebase Storage, sehingga tidak ada jalur klien ke sana.

Isi uji:

- Aturan tolak-semua di `firestore.rules` dipastikan berlaku di proyek itu sebelum kamar contoh ditulis, karena nilai konfigurasi Firebase untuk browser bersifat publik. Perilaku bawaan rules untuk database yang dibuat lewat gcloud **[belum terverifikasi]**.
- Halaman kamar contoh di-deploy ke Cloud Run di `asia-southeast2` dan dibuka di HP lewat URL Cloud Run. Image dibangun Cloud Build; hasil build dan jalannya container menjadi bukti kriteria container `kost-web`.
- Tautannya dibagikan di WhatsApp, lalu pratinjaunya diperiksa: judul, harga, dan foto kamar itu.
- Data kamar itu diubah, lalu halaman diminta lagi. Ini membuktikan `generateMetadata` dengan data yang dibaca saat request dan perilaku Cache Components: halaman dan metadatanya berubah tanpa build ulang.
- Hasilnya dicatat di `docs/testing/` apa adanya, termasuk bila gagal, dengan tangkapan layar halaman di HP dan pratinjau di WhatsApp. Tangkapan layar tidak memuat nomor telepon, nama kontak, atau isi percakapan pribadi.
- Bila pratinjau tidak menampilkan judul, harga, atau foto, atau data yang diubah tidak tampil tanpa build ulang, pekerjaan berhenti dan hasilnya dilaporkan. Task berikutnya menunggu keputusan pemilik repo.

Catatan:

- Task ini butuh deploy, jadi butuh persetujuan eksplisit sesuai `CLAUDE.md` bagian 12.
- Pemeriksaan di HP dan di WhatsApp dilakukan manusia. Saya tidak menulis hasilnya tanpa pemeriksaan dan tangkapan layar itu.
- Aplikasi pesan menyimpan pratinjau. Perubahan metadata setelah data diubah diperiksa dari HTML halaman, bukan dari pratinjau yang sudah pernah tampil.
- Uji ini tidak membuktikan kriteria **[nyata]** lain, misalnya IAM `kost-ml` dan tanda tangan token. Itu tetap di spec 12.

Hal lain yang tidak bisa diuji di emulator didaftar di `requirements.md`.

## Design Decisions

### Ditetapkan pemilik repo, 15 November 2026

Stack di bagian "Overview", ditambah empat aturan:

- Halaman publik dirender di server; setiap halaman kamar punya judul, deskripsi, dan gambar pratinjau sendiri.
- Setelah pengelola menyimpan, halaman terkait langsung diperbarui.
- Hanya kode server di `web/lib/server` yang menyentuh Firestore dan Storage; security rules menolak semua akses klien.
- `web` mengambil fakta kamar lalu mengirimnya ke `ml`; `ml` tidak menyentuh database.

### Ditetapkan pemilik repo, 16 November 2026

- `FIREBASE_WEB_API_KEY` diterima sebagai pengenal publik. Aturannya menjadi "tidak ada kunci rahasia".
- Delapan belas usulan design sebelumnya diterima (tabel di bawah).
- `kost-web` menolak mulai bila variabel emulator terpasang di Cloud Run.
- Semua Server Action pengelola dibungkus `adminAction()`; ada test yang memanggil setiap aksi tanpa sesi.
- Unggah foto lewat route handler; foto diperkecil di browser; server tetap memvalidasi; memori `kost-web` 1 GiB.
- Route `/foto/...` hanya melayani foto kamar terverifikasi, kecuali ada sesi pengelola.
- `POST /api/chat` punya batas panjang pesan, batas pesan per pengunjung, dan pesan error yang jelas. Pengunjung dikenali dengan cookie acak; ada batas harian untuk semua pengunjung.
- Widget chat mengirim permintaan pemanasan ke `kost-ml` saat dibuka.
- Kamar dibuat dengan `create()` Firestore yang gagal bila kode sudah ada.
- Akun pengelola dibuat dan diberi claim admin lewat skrip Admin SDK.
- `openapi.json` `kost-ml` diekspor ke `docs/`.
- "Kamar paling diminati" diganti "Paling banyak ditanyakan" dari klik WhatsApp 30 hari terakhir; pencatatan klik wajib; klik sesi pengelola tidak dihitung.
- Dataset Mamikost tidak dipakai; prediksi harga tetap spec tambahan yang tidak dibuka.
- Task pertama setelah fondasi adalah uji nyata pratinjau WhatsApp. Letaknya diubah pada 17 November 2026; lihat subbagian berikut.
- Fondasi mengerjakan mekanisme server; tampilan layar dikerjakan spec pemiliknya.

### Ditetapkan pemilik repo, 17 November 2026

- Uji nyata pratinjau WhatsApp menjadi task pertama setelah kerangka (irisan tipis), bukan penutup `tasks.md`.
- Prasyarat manual dikerjakan pemilik repo sendiri: proyek Google Cloud, billing, budget alert, Firestore di `asia-southeast2`, dan login gcloud. Task uji nyata tidak dimulai sebelum pemilik repo mengonfirmasi prasyarat itu siap.
- Irisan tipis memakai satu kamar contoh berlabel data simulasi.
- Uji nyata mencakup: halaman `/kamar/{code}` terbuka di HP lewat URL Cloud Run, tautannya dibagikan di WhatsApp, dan pratinjau menampilkan judul, harga, serta foto.
- Hasil uji dicatat di `docs/testing/` dengan tangkapan layar, bukan disimpulkan.
- Bila pratinjau gagal, pekerjaan berhenti dan dilaporkan sebelum task berikutnya dikerjakan.

Saat `requirements.md`, design ini, dan `tasks.md` disetujui pada hari yang sama, pemilik repo juga menetapkan:

- Tiga tambahan saya diterima: harga di awal deskripsi pratinjau; larangan data pribadi di tangkapan layar; gerbang juga berlaku bila data yang diubah tidak tampil tanpa build ulang.
- Prasyarat Q1 sampai Q6 dijalankan pemilik repo sendiri. Perintahnya ditulis di `docs/setup-gcp.md` dan tidak saya jalankan.
- Kontrak v0.5 menjadi task 1, halaman panel minimal `/pengelola` dibuat di spec ini sebagai kerangka, dan `kost-web` di-deploy ke Cloud Run di `asia-southeast2`.
- `sharp` diterima, dengan syarat dipasang di dalam build container dan tidak pernah disalin dari `node_modules` lokal.
- Harga kamar contoh Rp750.000, berlabel data simulasi.
- Versi Python untuk `ml`: 3.12.
- Docker lokal tidak dipasang. Kriteria container dicatat "diuji lewat Cloud Build saat deploy", bukan "belum diuji".
- Aturan tolak-semua dipastikan berlaku di proyek sungguhan sebelum kamar contoh ditulis, dan bucket foto tidak ditautkan ke Firebase Storage. Keduanya usulan saya yang disetujui lewat rencana kerja.

### Ditetapkan pemilik repo, 18 November 2026

- Setiap panggilan Firestore di repository dibungkus batas waktu sendiri: baca 10 detik, tulis 15 detik (T20). Pengaturan percobaan ulang pustaka yang tidak terdokumentasi tidak diubah. Batas waktu tercapai menjadi `SERVICE_UNAVAILABLE` dengan pesan untuk mencoba lagi.
- Simpan kamar baru aman diulang lewat ID permintaan UUID versi 4 yang disimpan sebagai `createRequestId` (bagian "`rooms/{code}`").
- Setelah task 19: `metadataBase` dari `PUBLIC_BASE_URL` di layout akar (18.12); rincian turunan task 16 sampai 19 diterima (cache foto satu tahun, route foto peka huruf besar, foto hilang 404, berkas berawalan tanda JPEG ditolak, susunan kata judul, deskripsi, dan label simulasi, yang ditinjau lagi dari tangkapan layar task 23); Storage gagal tetap 502; `connection()` dan route foto tanpa `sharp` diterima; skrip dijalankan dengan `tsx`; task 37 dikerjakan sebelum task 21.

### Ditetapkan pemilik repo, 19 November 2026

- Sebelum task 24: batas waktu Firebase Authentication 10 detik (T22), aturan penghapusan cookie (T23), dan keluar yang tetap menghapus cookie saat pencabutan gagal (T24). Kriteria 8.17 ditambahkan; 8.8, 8.16, 9.5, 9.14, dan 9.16 diperjelas (`requirements.md`, "Perubahan 19 November 2026").
- Sebelum task 28:
  - aksi keluar tetap menghapus cookie saat Authentication tidak bisa memeriksa sesi, lewat opsi `adminAction()` yang hanya dipakai aksi keluar dan dijaga test (T25);
  - pesan "keluar berhasil di perangkat ini" lewat parameter `keluar=perangkat-ini`, yang hanya dikenali untuk nilai itu dan tidak pernah ditampilkan (T26);
  - 8.17 diperluas, dan 8.18 serta 9.17 ditambahkan (`requirements.md`, "Perubahan 20 November 2026"). Rincian T27 dan T28 adalah turunan saya.

### Ditetapkan pemilik repo, 20 November 2026

- Atas laporan task 28 sampai 30:
  - rincian turunan T27, T28, dan perintah test penjaga di 9.10 diterima;
  - hanya aksi keluar yang boleh mengalihkan dari `handler`, dijaga test penjaga (9.11, bagian `adminAction()`);
  - aksi tanpa masukan bisa dipanggil tanpa argumen, dijaga pemeriksaan tipe (9.19);
  - ID proyek adalah pengenal, bukan rahasia, dan boleh muncul di dokumen repo ini (`docs/keputusan.md`).
- Sebelum task 31 sampai 33:
  - halaman panel yang sesinya tidak bisa diperiksa dikirim dengan status 200, karena 503 tidak tercapai dengan Cache Components, dengan syarat tanpa data panel apa pun (8.9);
  - halaman panel, termasuk halaman gagal, dikirim dengan `Cache-Control` `no-store` (8.19);
  - `create-admin` meminta Firebase mengirim email atur kata sandi dan tidak pernah mencetak tautan, kata sandi, atau token (10.1, 10.4, T10).
  - Rincian T29 sampai T31 adalah turunan saya.
- Atas laporan task 31 sampai 33:
  - aturan "hanya aksi keluar yang boleh mengalihkan" diterima, dan celah pengalihan lewat modul lain dicatat di Risks;
  - T29 sampai T31 diterima;
  - "lupa kata sandi" di halaman masuk wajib di spec `admin-auth` (10.11).
- Atas rincian [turunan]:
  - T1 sampai T16 (tanpa T12) dan T32 sampai T39 diterima;
  - T7: jumlah instans maksimum `kost-ml` dibatasi, karena route pemanasan bisa dipanggil siapa saja; dibawa ke tasks spec `gcp-deployment`;
  - T14: cold start `kost-ml` dan durasi Gemini diukur di Cloud Run sebelum 15 dan 10 detik dianggap final; dibawa ke tasks spec `gcp-deployment`;
  - T35: operasi mengaktifkan kembali kamar masuk spec `room-management`;
  - T37: katalog dan `/kamar/{code}` diperiksa; hasilnya di baris T37 dan di Risks.

### Ditetapkan pemilik repo, 21 November 2026

- T40 (batas body route unggah) dan T41 (pemeriksaan isi unggahan) diterima.
- Temuan batas body ditulis untuk versi yang terpasang, Next.js 16.4.6 (`requirements.md` 11, `tasks.md` task 38).
- Jawaban 501 sementara di route unggah, bila semua pemeriksaan lulus, diterima hanya sampai task 39. Task 39 wajib menghapusnya dan menambah test yang memastikan route itu tidak pernah menjawab 501.
- `CLAUDE.md` bagian 10: rincian [turunan] di design ini perlu konfirmasi pemilik repo, kecuali yang sudah tercatat diterima di `docs/keputusan.md`.
- Atas laporan task 38 sampai 40: T42 (`Connection: close` pada penolakan unggahan sebelum body selesai dibaca), T43 (penyimpanan unggahan dan penghapusan balik), dan T44 (cabang sesi route `/foto/...`) diterima. Untuk T43, Risks mencatat objek yatim yang bisa tertinggal bila penghapusan balik gagal.
- Atas laporan task 41 sampai 43: T45 (modul `day`), T46 (pencatatan klik WhatsApp, termasuk catatan kontrak 1.2 dan 2.4), dan T47 (bentuk hasil dan peringkat `getMostAskedRooms`) diterima.
- Crash worker 0xC0000409 di `tests/photos.test.ts` (task 42) tidak diselidiki sekarang. Setiap `npm run test:all` dicatat: muncul atau tidak, dan di berkas mana. Bila muncul lagi, dilaporkan beserta frekuensinya, dan tidak ada yang diubah sebelum pemilik repo ditanya.

### Ditetapkan pemilik repo, 22 November 2026

- Atas laporan task 44 sampai 46: T48 (validasi `POST /api/chat`), T49 (modul `chat-quota`), dan T50 (modul `ml-client`) diterima.
- Catatan T48 untuk spec `model-service-chatbot`: penghitung karakter di widget chat menghitung dengan cara yang sama dengan server, per karakter Unicode (code point, setelah spasi tepi dibuang), bukan hanya dengan `maxlength`, yang menghitung satuan UTF-16.
- Atas penyelidikan kegagalan chat-quota (task 46): ABORTED dari tulis atau transaksi dan RESOURCE_EXHAUSTED dari baca atau tulis menjadi 503 `SERVICE_UNAVAILABLE` dengan pesan Firestore tidak terjangkau (T54). Kode gRPC lain tidak dipetakan tanpa bertanya.
- T53 disetujui: requirement 11.14 diubah lebih dulu; objek foto hanya dihapus bila penulisan entri gagal secara pasti, dan 503 untuk hasil tidak pasti (termasuk ABORTED) memberi tahu pengelola bahwa foto mungkin sudah tersimpan serta memintanya memuat ulang daftar foto sebelum mengunggah ulang.
- Atas laporan T53 dan T54: T53, pesan 503 unggah foto, perubahan kontrak 3.1, dan T54 diterima. Kode 409 untuk ABORTED dari jalur REST tidak dipetakan, karena `web` memakai gRPC, bukan `preferRest`; bila `preferRest` diaktifkan, pemetaan ABORTED ditinjau ulang (Risks).
- Atas laporan task 46 dan 47: T51 (rangkaian `POST /api/chat`) diterima, dengan tambahan: kegagalan tak terduga di route chat tetap menjadi 200 cadangan, tetapi dicatat dengan jenis `unexpected`, terpisah dari `SERVICE_UNAVAILABLE`, tetap tanpa ID pengunjung, isi pesan, atau cookie.
- Atas laporan task 48 dan 49: T52 (`POST /api/chat/warmup`) diterima.
- Atas laporan task 50 sampai 52: T55 (scaffold dan konfigurasi `kost-ml`), T56 (`GET /health` dan sumber `version`), dan T57 (bentuk error `kost-ml`) diterima. Peringatan starlette 1.10.0 bahwa `httpx` untuk `TestClient` sudah usang tidak ditindaklanjuti sekarang; paket penggantinya dicek dulu di PyPI sebelum dipakai.
- Atas laporan task 53 dan 54: T58 (ekspor OpenAPI) dan T59 (`ml/Dockerfile`) diterima.
- Akhir baris berkas build: `.gitattributes` menetapkan `text eol=lf` untuk `Dockerfile`, `.dockerignore`, dan `.gcloudignore` di `web` dan `ml` (belum ada `*.sh` di kedua folder). Hanya berkas-berkas itu yang dinormalkan ulang, dengan `git add --renormalize` ber-path; berkas lain tidak.
- `ml/.gcloudignore` dibuat sekarang, setara `web/.gcloudignore`: `.venv`, `.env` dan variannya, `__pycache__`, `.pytest_cache`, `tests`, `notebooks`, dan pola berkas kunci tidak diunggah gcloud. `Dockerfile` dan `.dockerignore` tetap diunggah, karena dibaca Cloud Build.
- Dibawa ke tasks spec `gcp-deployment`: buktikan di Cloud Run bahwa uvicorn menjadi PID 1 dan berhenti rapi saat menerima SIGTERM (Risks, "uvicorn sebagai PID 1").
- Atas laporan task 55 sampai 57: T60 (pemeriksaan statis lintas layanan), T61 (uji build standalone dengan proses dimulai ulang), dan T62 (pemeriksaan rahasia, log, dan konstanta) diterima. Baris T60 di tabel rincian, yang ditulis lewat skrip heredoc, diterima apa adanya; ke depan teks multi-baris tetap ditulis dengan Edit atau Write.
- Atas laporan task 58 dan 59: T63 (`README.md` dan nilai lokal di `.env.example`) dan T64 (berkas bukti per kriteria) diterima.
- Pemeriksaan akun gcloud: sebelum perintah apa pun ke proyek sungguhan, `gcloud config list` harus menunjukkan proyek `kost-umik-susi` dan akun pemilik proyek; bila salah satunya berbeda, pekerjaan berhenti. Pemeriksaannya ada di `docs/setup-gcp.md`, "Pemeriksaan awal", dan dibawa ke tasks spec `gcp-deployment` saat dibuat.
- Atas laporan task 61 dan 62: T65 (test tanpa kredensial Google) dan T66 (penolakan berkas kunci di skrip `create-admin` dan `seed-sample-room`) diterima.

### Keputusan atas selisih dari requirements, 16 November 2026

Lima belas rincian yang belum ada di design ini diajukan saat `requirements.md` ditulis ulang, lalu diputuskan pemilik repo.

| No | Hal | Keputusan |
| --- | --- | --- |
| 1 | Impor Admin SDK di luar `web/lib/server` | `web/scripts`, `web/tests`, dan `web/e2e` dikecualikan. Kode aplikasi tidak boleh mengimpor apa pun dari ketiga folder itu; ditegakkan aturan lint. |
| 2 | `kost-ml` saat `GEMINI_MODEL` kosong | Berhenti saat mulai. |
| 3 | Pengaman emulator di Cloud Run | Tidak diuji di Cloud Run; buktinya test dengan `K_SERVICE` tiruan. Bukti dari container lokal dibuang pada 17 November 2026, karena Docker lokal tidak dipasang. |
| 4 | Body `GET /health` milik `kost-web` | Datar, sebagai pengecualian dari bentuk `{ "data": ... }`. |
| 5 | Field khusus pengelola | Daftar izin: hanya field yang ditampilkan katalog, ditambah penanda simulasi. |
| 6 | Kamar draf di ringkasan dashboard | Semua kamar aktif dihitung, termasuk draf; jumlah draf menjadi angka terpisah. |
| 7 | Firebase Authentication tidak terjangkau saat sesi diperiksa | Ditolak dengan 503 dan pesan coba lagi; tidak diarahkan ke halaman masuk. Untuk halaman, statusnya 200 (pemilik repo, 20 November 2026). |
| 8 | Header `Origin` kosong pada route pengelola | Ditolak 403. |
| 9 | Pola ID cookie `visitor` | UUID versi 4. |
| 10 | Kedua batas chat tercapai bersamaan | Batas harian semua pengunjung didahulukan. |
| 11 | `fallback_reason` saat `ML_BASE_URL` kosong | `ml_unavailable`. |
| 12 | Nilai bawaan batas waktu | Gemini 10 detik, `kost-ml` 15 detik, bertanda **[turunan]**; diukur ulang setelah `kost-ml` di-deploy. |
| 13 | Nilai seri di batas tiga kamar | Dipotong tiga menurut kode; kamar dengan nol klik tidak ditampilkan; bila belum ada klik sama sekali, tampil keterangan bahwa data belum ada. |
| 14 | Sumber nama kost | Konstanta di satu modul server (`site`). |
| 15 | Alur utama Playwright | Spec ini menguji halaman yang sudah ada; alur penuh menjadi kriteria spec 2 sampai 4. |

### Usulan yang diterima

| No | Hal | Pilihan | Catatan 16 November |
| --- | --- | --- | --- |
| 1 | Mode cache | `cacheComponents: true`; data kamar tidak disimpan di cache lintas request | |
| 2 | Cara revalidasi | Satu fungsi berisi `revalidatePath`, dipanggil tiap aksi simpan | Juga dipanggil route unggah foto |
| 3 | Penataan folder | Tanpa `src/`; `web/app` hanya route | |
| 4 | Perubahan data pengelola | Server Action, termasuk masuk dan keluar | Unggah foto pindah ke route handler |
| 5 | Route API publik | `GET /health`, `POST /api/chat`, `GET /foto/...` | Ditambah pemanasan dan klik WhatsApp |
| 6 | Penyajian foto | Bucket privat; foto lewat `GET /foto/...` | Hanya kamar publik, kecuali sesi pengelola |
| 7 | Turunan foto | `thumb.webp`, `large.webp`, `og.jpg`; berkas asli tidak disimpan; EXIF dibuang | |
| 8 | Foto di Firestore | Di dalam dokumen kamar | |
| 9 | Data acuan kamar diminati | Satu koleksi dengan `items` | Tidak dipakai lagi; diganti hitungan klik |
| 10 | Nama field | Firestore `camelCase`; JSON ke `kost-ml` `snake_case` | |
| 11 | Kode kamar | Huruf besar; pola 1 sampai 20 karakter; tidak bisa diubah | |
| 12 | Metode masuk | Email dan kata sandi; sesi 7 hari; pemeriksaan pencabutan; cookie `__session` | Akun dibuat lewat skrip, bukan konsol |
| 13 | Konfigurasi klien Firebase | Dibaca server; tanpa `NEXT_PUBLIC_*` | |
| 14 | Pengaman emulator | Menolak mulai bila variabel emulator terpasang di Cloud Run | Kini aturan pemilik repo |
| 15 | `proxy.ts` | Hanya pengalihan optimistis | |
| 16 | Path halaman | Bahasa Indonesia; route API bahasa Inggris | |
| 17 | Pemeriksaan di `kost-ml` | Hanya IAM Cloud Run; ID token hanya dikirim bila `ML_BASE_URL` memakai HTTPS | |
| 18 | Hal kecil | `isActive`; baca seluruh koleksi `rooms`; status hunian tidak masuk deskripsi pratinjau; `kost-ml` tetap mulai tanpa kredensial Vertex AI; project lokal berawalan `demo-`; aturan lint impor | |

### Rincian turunan

Rincian berikut saya pilih supaya aturan 16 dan 17 November bisa diuji. Angka dan nama bisa diubah tanpa mengubah bentuk design. T12, T17, dan T18 bukan lagi turunan sejak 17 November 2026; barisnya dipertahankan supaya nomor lain tidak bergeser.

| No | Aturan asal | Rincian |
| --- | --- | --- |
| T1 | Pengaman emulator | Cloud Run dikenali dari `K_SERVICE`; pemeriksaan di `instrumentation.ts`; proses keluar dengan kode bukan nol. Diterima pemilik repo, 20 November 2026 |
| T2 | `adminAction()` | Letak `'use server'` dibatasi dua tempat; aksi keluar ikut dibungkus; test membaca berkas `actions.ts` sendiri. Diterima pemilik repo, 20 November 2026 |
| T3 | Unggah foto | Path `POST /api/admin/rooms/{code}/photos`; satu berkas per request; browser memperkecil ke 1600 px dan JPEG; hapus dan urut foto tetap Server Action. Diterima pemilik repo, 20 November 2026 |
| T4 | Route `/foto/...` | "Terverifikasi" berarti kamar publik (aktif dan `verified`); jawaban untuk sesi pengelola tidak disimpan cache. Diterima pemilik repo, 20 November 2026 |
| T5 | Batas chat | 20 pesan per pengunjung per hari; 500 pesan per hari untuk semua; cookie `visitor` berumur 24 jam; kode `CHAT_DAILY_LIMIT_REACHED`. Diterima pemilik repo, 20 November 2026. Angka batas diganti 100 pesan per pengunjung dan 2.000 pesan per hari (keputusan pemilik repo, 3 Desember 2026, `docs/keputusan.md`) |
| T6 | Hari | Tanggal kalender WIB untuk batas chat dan klik; 30 hari berarti hari ini dan 29 hari sebelumnya. Diterima pemilik repo, 20 November 2026 |
| T7 | Pemanasan | `POST /api/chat/warmup` memanggil `GET /health` milik `kost-ml`; selalu 204. Diterima pemilik repo, 20 November 2026, dengan catatan: route pemanasan bisa dipanggil siapa saja, jadi jumlah instans maksimum `kost-ml` dibatasi di tasks spec `gcp-deployment` |
| T8 | Klik WhatsApp | `POST /api/whatsapp-clicks` lewat `navigator.sendBeacon`; selalu 204; klik berulang dihitung semua; satu dokumen per hari. Diterima pemilik repo, 20 November 2026 |
| T9 | "Paling banyak ditanyakan" | Tiga kamar teratas dengan minimal satu klik; jumlah klik ditampilkan; nilai sama berbagi peringkat; bila seri melewati tiga kamar, daftar dipotong menurut kode (aturan seri sudah diputuskan pemilik repo). Diterima pemilik repo, 20 November 2026 |
| T10 | Skrip akun pengelola | `npm run create-admin`; email diketik saat berjalan; akun tanpa kata sandi; email atur kata sandi dikirim Firebase, tanpa tautan di terminal (diubah pemilik repo, 20 November 2026). Diterima pemilik repo, 20 November 2026 |
| T11 | Ekspor OpenAPI | `python -m app.export_openapi`; test membandingkan berkas dengan skema aplikasi. Diterima pemilik repo, 20 November 2026 |
| T12 | Uji nyata | Task pertama setelah kerangka. Ditetapkan pemilik repo pada 17 November 2026; menggantikan letak "penutup `tasks.md`" yang dulu saya turunkan |
| T13 | Spec 6 | Slug tetap `popular-rooms`; isinya "Paling banyak ditanyakan". Diterima pemilik repo, 20 November 2026 |
| T14 | Batas waktu | Nilai bawaan `ML_TIMEOUT_SECONDS` 15 detik dan `GEMINI_TIMEOUT_SECONDS` 10 detik; belum diukur. Diterima pemilik repo, 20 November 2026, dengan catatan: cold start `kost-ml` dan durasi Gemini diukur di Cloud Run (tasks spec `gcp-deployment`) sebelum 15 dan 10 detik dianggap final |
| T15 | Daftar izin bentuk publik | Isi daftar field di bagian "Bentuk publik kamar"; dua penanda simulasi `isDataSimulated` dan `isStatusSimulated`. Diterima pemilik repo, 20 November 2026 |
| T16 | Sesi tidak bisa diperiksa | Di luar halaman, aksi, dan route pengelola: aksi tukar token gagal dengan `SERVICE_UNAVAILABLE`; route foto menjawab 404 untuk kamar yang bukan kamar publik; route klik tidak menghitung klik. Diterima pemilik repo, 20 November 2026 |
| T17 | Uji nyata setelah kerangka | Isi irisan tipis di bagian "Uji nyata setelah kerangka"; kamar contoh dan fotonya ditulis lewat skrip di `web/scripts` yang memakai repository, `photos`, dan `storage`. Disetujui pemilik repo bersama `tasks.md`, 17 November 2026 |
| T18 | Pratinjau menampilkan harga | Harga per bulan ditulis di awal deskripsi pratinjau, bukan di judul. Diterima pemilik repo, 17 November 2026 |
| T19 | Skema kamar (task 10) | Huruf kode hanya A sampai Z; `roomType` dan `name` paling panjang 50 karakter; `facilities` paling banyak 20 butir, masing-masing 1 sampai 50 karakter (diganti kunci baku dan `otherFacilities` paling banyak 10 butir di spec `room-management`, 23 November 2026); field tak dikenal ditolak; `name` kosong disimpan null; `monthlyPrice` yang tidak dikirim saat membuat kamar berarti belum diisi (null), bukan nilai bawaan; masalah pada masukan secara keseluruhan dilaporkan pada kolom `input` |
| T20 | Batas waktu Firestore | Baca 10 detik dan tulis 15 detik, termasuk transaksi. Angka ditetapkan pemilik repo pada 18 November 2026 dengan tanda [turunan]: belum diukur, disetel ulang setelah ada pengukuran di Cloud Run |
| T21 | Batas waktu Cloud Storage | Baca 10 detik (membuka objek) dan tulis 30 detik (simpan dan hapus). Angka ditetapkan pemilik repo pada 18 November 2026 dengan tanda [turunan]: belum diukur, disetel ulang setelah ada pengukuran di Cloud Run |
| T22 | Batas waktu Firebase Authentication | 10 detik untuk setiap panggilan di `createSession`, `getSession`, dan `destroySession`, lewat `withDeadline`. Bila tercapai, hasilnya `SERVICE_UNAVAILABLE`. Ditetapkan pemilik repo pada 19 November 2026 dengan tanda [turunan]: belum diukur |
| T23 | Penghapusan cookie dan penggolongan error | Cookie dihapus hanya bila server yakin sesinya tidak sah: kode error Authentication untuk token rusak atau proyek lain, kedaluwarsa, dicabut, akun dinonaktifkan atau tidak ada, atau akun tanpa claim `admin`. Error lain, termasuk tidak terjangkau dan batas waktu, berarti sesi tidak bisa diperiksa, dan cookie tidak disentuh. Berlaku untuk `adminAction()` dan `requireAdminRequest()`; route menghapus cookie lewat `Set-Cookie` dengan `Max-Age=0`. Ditetapkan pemilik repo pada 19 November 2026 |
| T24 | Keluar saat pencabutan gagal | `destroySession` selalu menghapus cookie dan mengembalikan apakah pencabutan berhasil, supaya halaman bisa menyebut keluar berhasil di perangkat ini. Log hanya memuat kode error, tanpa uid atau email. Ditetapkan pemilik repo pada 19 November 2026 |
| T25 | Keluar saat sesi tidak bisa diperiksa | Opsi `adminAction()` bernama `signOutWhenAuthUnavailable` **[turunan]**. Hanya berlaku saat `getSession` tidak bisa memeriksa sesi: `handler` tidak dijalankan, cookie dihapus, log tanpa data pribadi, lalu dialihkan ke `/pengelola/masuk?keluar=perangkat-ini`. Saat sesi sah atau terbukti tidak sah, opsi itu tidak berpengaruh. Test penjaga gagal bila aksi selain `signOut` memakainya. Ditetapkan pemilik repo pada 19 November 2026 |
| T26 | Pesan keluar di halaman masuk | Parameter `keluar`, satu-satunya nilai yang dikenali `perangkat-ini`. `signOutNoticeFor()` di `web/lib/sign-out-notice.ts` mengembalikan teks tetap milik aplikasi untuk nilai itu dan `null` untuk nilai lain, termasuk beda huruf, spasi, dan parameter ganda. Halaman masuk (spec `admin-auth`) hanya menampilkan hasil fungsi itu. Ditetapkan pemilik repo pada 19 November 2026; nama fungsi turunan |
| T27 | Aksi tukar token | `exchangeIdToken(idToken)` di `web/app/pengelola/masuk/actions.ts`. Masukan divalidasi Zod: string 1 sampai 8.192 karakter. Bila gagal, hasilnya `UNAUTHENTICATED` seperti token tidak sah, tanpa menghubungi Authentication. Penolakan dikembalikan dalam bentuk hasil `adminAction()` (`ok: false`). Bila berhasil, cookie dipasang lewat `cookies().set`, lalu `redirect("/pengelola")` di luar `try`. Diterima pemilik repo, 20 November 2026 |
| T28 | Pengalihan dari `handler` | `adminAction()` memanggil `unstable_rethrow` dari `next/navigation` di awal `catch`, sehingga `redirect()` dari `handler` diteruskan ke Next.js. `revalidate` tidak dipanggil bila `handler` mengalihkan, jadi aksi yang mengubah data tidak boleh mengalihkan dari `handler`; test penjaga menegakkannya. Diterima pemilik repo, 20 November 2026 |
| T29 | Metode yang dialihkan `proxy.ts` | Hanya GET dan HEAD. POST tanpa cookie, yaitu Server Action, diteruskan ke `adminAction()`, yang menjawab `UNAUTHENTICATED` dalam bentuk hasil aksi. Pengalihan 307 akan mengirim ulang POST itu ke halaman masuk. Cookie yang ada tetapi kosong dianggap tidak ada. Diterima pemilik repo, 20 November 2026 |
| T30 | Akun yang sudah ada di `create-admin` | Claim lain dipertahankan dan `admin: true` ditambahkan. Email atur kata sandi hanya dikirim bila akun belum punya penyedia `password`, supaya kata sandi yang sudah ada tidak diganggu dan jalan ulang setelah pengiriman gagal tetap mengirim email. Email dijadikan huruf kecil sebelum dicari. Diterima pemilik repo, 20 November 2026 |
| T31 | Pengiriman email atur kata sandi | `POST accounts:sendOobCode` Identity Toolkit dengan `requestType: PASSWORD_RESET` dan `FIREBASE_WEB_API_KEY`, ke emulator bila `FIREBASE_AUTH_EMULATOR_HOST` terpasang. Batas waktu 10 detik, sama dengan T22. Template dan pengirim email adalah bawaan Firebase; di proyek sungguhan belum dicoba (10.9). Diterima pemilik repo, 20 November 2026 |
| T32 | Batas waktu pendek di test (21.9) | Satu variabel `KOST_TEST_DEADLINE_SCALE` berisi angka positif. Nilai lain membuat panggilan gagal dengan `Error`, supaya salah ketik di test ketahuan. Hasilnya dibulatkan ke atas ke milidetik. Skala test 0,02. Variabel dipasang hanya selama satu panggilan yang diukur, sehingga panggilan lain ke emulator yang terjangkau tetap memakai batas produksi. Diterima pemilik repo, 20 November 2026 |
| T33 | Penulisan ubah status (6.13) | Satu `update()` berisi `status`, `statusUpdatedAt`, dan `updatedAt` dengan satu `serverTimestamp()`, sehingga ketiganya bernilai sama. Kode yang tidak sesuai pola dijawab `NOT_FOUND` tanpa panggilan Firestore, seperti `updateRoom`. Status di luar daftar dijawab `VALIDATION_ERROR` pada kolom `status`. Diterima pemilik repo, 20 November 2026. **Diubah** oleh `room-management` K2 (disetujui pemilik repo, 22 November 2026; berlaku sejak `room-management` task 5, 23 November 2026): `setRoomStatus` kini satu transaksi yang membaca dokumen (kode tidak ada menjadi `NOT_FOUND` tanpa dokumen baru), lalu menulis `status`, `statusUpdatedAt`, dan `updatedAt` dengan satu `serverTimestamp()`, ditambah `statusSource: "manager"` bila `dataSource` dan `statusSource` sama-sama bukan `simulated`; bila salah satunya `simulated`, kedua sumber tidak disentuh. Pemeriksaan kode dan status sebelum Firestore tidak berubah |
| T34 | Status yang sama dengan sebelumnya | Tetap diterima dan memperbarui `statusUpdatedAt`, karena pengelola menegaskan bahwa status itu masih benar. Waktu itu ikut tampil di katalog sebagai waktu pembaruan status. Diterima pemilik repo, 20 November 2026 |
| T35 | Menonaktifkan kamar | Kamar yang sudah tidak aktif boleh dinonaktifkan lagi, dan hasilnya berhasil, supaya aman diulang setelah batas waktu. Spec ini tidak menyediakan operasi mengaktifkan kembali; bila dibutuhkan, diputuskan di spec `room-management`. Diterima pemilik repo, 20 November 2026; operasi mengaktifkan kembali masuk spec `room-management` |
| T36 | Bentuk pengelola kamar (`listAdminRooms`) | Disusun dari daftar izin, seperti bentuk publik: `code`, `name`, `roomType`, `monthlyPrice`, `facilities`, `houseLocation`, `hasAc`, `status`, `statusUpdatedAt`, `verificationStatus`, `isActive`, `dataSource`, `statusSource`, `photos` (`id`, `altText`, `width`, `height`), `createdAt`, dan `updatedAt`. Waktu dalam ISO 8601 UTC. Tanpa `createRequestId`, karena tidak dipakai tampilan mana pun. Semua kamar, termasuk draf dan tidak aktif, diurutkan menurut kode. Diterima pemilik repo, 20 November 2026 |
| T37 | Bentuk ringkasan dashboard | `{ total, byStatus: { available, occupied, unconfirmed }, drafts }`. `total` adalah kamar dengan `isActive` benar. `drafts` adalah kamar aktif dengan `verificationStatus` selain `verified`, yaitu syarat yang sama dengan kamar publik, sehingga `total - drafts` selalu sama dengan jumlah kamar publik. Status di luar daftar, yang tidak bisa ditulis repository, dihitung sebagai `unconfirmed`, supaya jumlah per status tetap sama dengan `total` dan kamar itu tidak terhitung tersedia. Diterima pemilik repo, 20 November 2026. Pemeriksaan katalog dan `/kamar/{code}` atas permintaan pemilik repo: keduanya saat ini tidak menampilkan status sama sekali, jadi tidak bisa menampilkan status di luar daftar sebagai tersedia; celah untuk spec `public-catalog` dicatat di Risks ("Status di luar daftar di bentuk publik") |
| T38 | Path yang direvalidasi (17.1) | `revalidateRoomPages(code)` di `lib/server/revalidate.ts` menjalankan tiga panggilan. `revalidatePath("/")` untuk katalog. `revalidatePath("/kamar/{code}")` dengan kode yang dirapikan `roomCodeSchema`, sehingga path-nya sama dengan path publik. `revalidatePath("/pengelola", "layout")` untuk semua halaman panel. Kode yang tidak mungkin ada hanya merevalidasi katalog dan panel. Rujukan: `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/revalidatePath.md` (path literal tanpa `type`; `layout` mencakup halaman di bawahnya). `revalidateAfterRoomChange(input, data)` adalah bentuk untuk argumen ketiga `adminAction()`, dan memakai `data.code` dari `handler`. Diterima pemilik repo, 20 November 2026 |
| T39 | Penjaga revalidasi | Test penjaga aksi panel memeriksa bahwa setiap ekspor selain `signOut` memberi argumen ketiga `adminAction()` berupa nama yang diimpor dari `@/lib/server/revalidate`. Aksi keluar tidak mengubah data katalog, jadi tetap memakai fungsi kosong. Menambah pengecualian lain adalah keputusan pemilik repo. Diterima pemilik repo, 20 November 2026 |
| T40 | Batas body route unggah (11.3) | Batas body 5 MB ditambah 16 KiB untuk kepala multipart dan `alt_text` (`MAX_UPLOAD_BODY_BYTES`). `Content-Length` di atas batas dijawab 413 tanpa membaca body. Byte yang tiba dihitung sambil dibaca, dan pembacaan dihentikan begitu hitungannya melewati batas, apa pun isi header (`lib/server/upload-body.ts`). Berkas di atas 5 MB di dalam body yang masih di bawah batas tetap 413 lewat `checkPhoto`. Body tidak pernah dibaca dengan `request.formData()` atau `arrayBuffer()`. Diterima pemilik repo, 21 November 2026 |
| T41 | Pemeriksaan isi unggahan (11.2, 11.7, 11.8) | Body yang bukan multipart dengan `boundary`, atau multipart yang rusak, menjadi 400. Bagian selain `file` dan `alt_text`, `file` lebih dari satu, `file` berupa teks, dan `alt_text` ganda menjadi 422 (kontrak 1.2: field tidak dikenal ditolak). Keduanya diperiksa setelah ukuran dan sebelum format. `alt_text` kosong disimpan null. Kamar draf dan tidak aktif boleh menerima unggahan, karena keduanya tetap kamar yang ada (11.9 hanya menolak kode tidak dikenal). Jumlah foto diperiksa dari pembacaan kamar yang sama, lalu diperiksa ulang di transaksi `addRoomPhoto`. Pesan 404 tidak memuat kode dari path. Diterima pemilik repo, 21 November 2026 |
| T42 | Penolakan sebelum body selesai dibaca (11.3) | Jawaban route unggah yang dikirim sebelum body selesai dibaca (403, 401, 503 dari pemeriksaan sesi, 404 dan 503 dari pembacaan kamar, serta 413 dan 400 dari pembacaan body) memuat `Connection: close`. Jawaban setelah body terbaca penuh (400 dan 422 dari penguraian, 413 dan 415 dari `checkPhoto`, 409) tidak. Alasan dari task 38 pada build standalone: tanpa header itu Node.js menjaga sambungan dan terus membaca sisa body setelah 413 terkirim (5,9 MB dari 6 MB diterima sesudah jawaban); dengan header itu Node.js berhenti membaca dan menutup sambungan setelah jawaban terkirim. Diterima pemilik repo, 21 November 2026 |
| T43 | Penyimpanan unggahan (11.1, 11.14, 11.15) | Modul `photo-store`: tiga turunan disimpan berurutan, lalu entri. `addRoomPhoto` mengembalikan `createdAt` (ISO 8601 UTC) yang ditulisnya, atau milik entri yang sudah ada dengan `id` yang sama, dan route memakainya sebagai `created_at`. Kegagalan setelah olah foto menghapus ketiga path objek foto itu, termasuk saat Storage gagal; kegagalan hapus hanya dicatat di log. `NOT_FOUND` dari `addRoomPhoto` dijawab dengan pesan 404 yang sama seperti kode tidak dikenal (T41). Jawaban 201 memakai `Cache-Control: no-store`. Diterima pemilik repo, 21 November 2026. Penghapusan pada kegagalan `addRoomPhoto` dipersempit oleh T53 (22 November 2026): hanya untuk kegagalan pasti |
| T44 | Cabang sesi route `/foto/...` (12.2, 12.9) | Satu pembacaan `getAdminRoom` untuk semua keadaan kamar; foto tidak terdaftar ditolak sebelum sesi diperiksa; sesi hanya diperiksa untuk kamar yang bukan kamar publik dan hanya bila cookie `__session` tidak kosong; `sessionCookieOf(request)` di `lib/server/admin-action.ts` dipakai bersama `requireAdminRequest`; cookie tidak pernah dihapus dari route foto, termasuk untuk sesi yang terbukti tidak sah. Diterima pemilik repo, 21 November 2026 |
| T45 | Modul `day` (13.12, 16.8) | `lib/server/day.ts`: `wibDate(now)` memberi tanggal `YYYY-MM-DD` dari offset tetap +07:00 (`WIB_OFFSET_MS`), tanpa `Intl` dan tanpa zona waktu proses, karena WIB tidak memakai daylight saving; hari WIB berganti pukul 17.00.00 UTC. `dayWindow(now)` memberi `{ start, end, days }`: 30 tanggal (`WINDOW_DAYS`), dari yang terlama sampai hari ini. Tanggal yang tidak sah ditolak dengan `RangeError`, supaya tidak menjadi ID dokumen yang rusak. Diterima pemilik repo, 21 November 2026 |
| T46 | Pencatatan klik WhatsApp (15.1 sampai 15.10, 15.15) | Urutan pemeriksaan: `Origin` (tidak ada atau sama dengan host; `"null"` asing), body paling besar 1 KiB (`MAX_CLICK_BODY_BYTES`), JSON dan skema dengan `roomCodeSchema`, kamar publik, lalu sesi hanya bila cookie `__session` tidak kosong. Body dibaca sebagai JSON apa pun `Content-Type`-nya; `navigator.sendBeacon` dengan body string mengirim `text/plain;charset=UTF-8` (kontrak 1.2 dan 2.4). Body yang bukan UTF-8 tidak sah. Cookie yang terbukti bukan sesi pengelola tetap dihitung; route tidak pernah menghapus cookie. Penambahan lewat `set` dengan `merge` dan `increment(1)`, tanpa transaksi. Jawaban 204 dengan `Cache-Control: no-store`. Log kegagalan hanya memuat jenis error, tanpa kode kamar. Diterima pemilik repo, 21 November 2026 |
| T47 | Bentuk hasil `getMostAskedRooms` (16.1 sampai 16.9, 16.13) | `{ state: "ranked" \| "empty", rooms, period: { start, end, days }, sourceLabel, countLabel, emptyMessage }`; tiap kamar `{ rank, code, name, roomType, whatsappClicks, isSimulated }`; `isSimulated` ditambahkan `popular-rooms` P1 (24 November 2026) dan tidak mengubah urutan, peringkat, atau aturan hitung. Peringkat kompetisi: nilai sama berbagi peringkat, berikutnya melompat (5, 5, 3 menjadi 1, 1, 3). Label menyebut klik tombol WhatsApp saja: "Jumlah klik tombol WhatsApp di katalog ini", "klik tombol WhatsApp", dan "Belum ada klik tombol WhatsApp pada periode ini." Nilai `counts` yang bukan bilangan bulat positif diabaikan. Firestore tidak terjangkau menjadi `SERVICE_UNAVAILABLE`, bukan daftar kosong. Satu `getAll` untuk 30 dokumen hari dan `listPublicRooms` untuk kamar publik. Diterima pemilik repo, 21 November 2026 |
| T48 | Validasi `POST /api/chat` (13.1 sampai 13.3) | Skema `chatRequestSchema` di `lib/schemas/chat.ts` dan `readChatRequest` di `lib/server/chat-request.ts`. "Karakter" dihitung dalam code point Unicode, karena begitulah Zod 4.6.7 mengukur string (`node_modules/zod/v4/core/checks.js`, `$ZodCheckMaxLength`); `maxlength` di browser menghitung satuan UTF-16, jadi kotak teks dengan `maxlength="500"` tidak pernah melewati batas server. `message` dirapikan spasi tepinya sebelum dihitung dan diteruskan dalam bentuk yang dirapikan; `content` di `history` tidak dirapikan dan boleh kosong, sesuai kontrak 2.2. Body paling besar 64 KiB (`MAX_CHAT_BODY_BYTES`), dihitung sambil dibaca lewat `readLimitedBody`: 3.500 karakter sah yang semuanya ditulis sebagai escape JSON pasangan surrogate (12 byte) tetap muat; di atasnya 413 `PAYLOAD_TOO_LARGE`. Body kosong, bukan JSON, atau bukan UTF-8 menjadi 400; `Content-Type` tidak diperiksa. Body sah dijawab 501 sementara sampai task 47, yang menghapusnya. Diterima pemilik repo, 22 November 2026, dengan catatan untuk spec `model-service-chatbot`: penghitung karakter di widget chat memakai cara hitung yang sama dengan server (per code point Unicode, setelah spasi tepi dibuang), bukan hanya `maxlength` |
| T49 | Modul `chat-quota` (13.4 sampai 13.12, 13.15, 13.17) | Cookie `visitor` pertama di header dipakai bila polanya UUID versi 4 berhuruf kecil; selain itu ID baru dari `crypto.randomUUID()`. `Set-Cookie` hanya untuk ID baru, sehingga cookie berumur 24 jam sejak pesan pertama. Satu transaksi: `chatQuotaDays/{hari}` dibaca lebih dulu (penuh: `CHAT_DAILY_LIMIT_REACHED`, dokumen pengunjung tidak dibaca), lalu `chatVisitorQuotas/{id}_{hari}` (penuh: `RATE_LIMITED`), lalu keduanya ditulis dengan `count` + 1 lewat `set`. Bentuk dokumen: hari `{ count, updatedAt }`, pengunjung `{ count, day, expiresAt, updatedAt }`; `expiresAt` adalah awal hari WIB berikutnya (`nextWibDayStart` di `lib/server/day.ts`), dan kebijakan TTL tidak dipasang (spec `gcp-deployment`). Nilai `count` yang bukan bilangan bulat positif dianggap 0. Pesan 429 menyebut batas mana, "mulai lagi pukul 00.00 WIB", dan tombol WhatsApp pengelola. ID yang bukan pola pengunjung ditolak dengan `RangeError` sebelum Firestore. Diterima pemilik repo, 22 November 2026 |
| T50 | Modul `ml-client` (14.4 sampai 14.8, 14.16) | ID token dari metadata server (`METADATA_IDENTITY_URL`, header `Metadata-Flavor: Google`, parameter `audience` saja, format bawaan) dengan syarat pemilik repo 21 November 2026: audience = origin `ML_BASE_URL`; token disimpan di memori dan dipakai ulang sampai 5 menit sebelum `exp` (token tanpa `exp` yang terbaca tidak disimpan; panggilan bersamaan berbagi satu permintaan); batas waktu metadata 2 detik (`METADATA_TIMEOUT_MS`) di dalam `ML_TIMEOUT_SECONDS`; gagal ambil token memberi jawaban cadangan tanpa memanggil `kost-ml`; token dan header `Authorization` tidak pernah masuk log atau error; alamat metadata hanya bisa diganti lewat `KOST_TEST_METADATA_URL` dengan penjaga `testOverridesAllowed` (T32); `http` tidak meminta token. Jawaban `POST /chat` diperiksa skema Zod 4.4 (field tambahan dibuang; `reply_type` `fallback` wajib punya `fallback_reason` dan sebaliknya); `room_codes` disaring ke kode yang dikirim; `suggest_contact` benar hanya untuk `fallback`. Cadangan: teks tetap dengan arahan ke tombol WhatsApp, `intent: null`. Log hanya `kost-ml call failed (<jenis>).`. `warmKostMl`: `GET /health`, 3 detik (`WARMUP_TIMEOUT_MS`), tidak pernah melempar. Diterima pemilik repo, 22 November 2026 |
| T51 | Rangkaian `POST /api/chat` (13.5, 13.9, 13.10, 13.13, 13.14, 14.4, 14.5, task 47) | Urutan di `app/api/chat/route.ts`: (1) validasi body (`lib/server/chat-request.ts`), yang menjawab 400, 413, atau 422 tanpa menghitung dan tanpa cookie; (2) pengunjung dari cookie `visitor`, atau ID baru; (3) `consumeChatQuota` sebelum `kost-ml`: `RATE_LIMITED` dan `CHAT_DAILY_LIMIT_REACHED` menjadi 429 tanpa `kost-ml`; kegagalan lain, termasuk `SERVICE_UNAVAILABLE` (Firestore tidak terjangkau, batas waktu, ABORTED), menjadi 200 cadangan `no_data` tanpa `kost-ml` (13.13 tidak diubah, keputusan pemilik repo 22 November 2026: karena `kost-ml` tidak dipanggil, jawaban cadangan tidak membuka celah melewati batas); (4) kamar publik dari `listPublicRooms()` tanpa kamar ber-`dataSource` `simulated`; gagal membaca menjadi 200 cadangan `no_data`, dan pesannya tetap terhitung; (5) `askKostMl` dengan `site` dari `getSiteInfo()`; gangguan apa pun menjadi `ml_unavailable`. Semua jawaban 200 `no-store`. Cookie `visitor` untuk ID baru dipasang pada setiap jawaban setelah langkah 2, termasuk 429 dan cadangan `no_data` setelah kuota gagal: transaksi kuota bisa tetap ter-commit setelah batas waktu (Risks), dan hitungan itu lalu milik pengunjung yang memegang cookie. Jawaban 501 sementara dari task 44 dihapus. Log hanya memuat jenis kegagalan, tanpa ID pengunjung, isi pesan, atau cookie. Jenis kegagalan (tambahan pemilik repo saat menerima T51): `SERVICE_UNAVAILABLE` dari kuota atau pembacaan kamar dicatat dengan kode itu; kegagalan tak terduga, yaitu error yang bukan `AppError` atau `AppError` berkode lain, dicatat sebagai `unexpected`, terpisah dari `SERVICE_UNAVAILABLE`, dan tetap dijawab 200 cadangan: `no_data` pada langkah kuota dan kamar, `ml_unavailable` pada langkah `site` dan `kost-ml` (susunan **[turunan]**); route tidak pernah melempar sehingga Next tidak menjawab 500. **[turunan]**; diterima pemilik repo, 22 November 2026 |
| T52 | `POST /api/chat/warmup` (14.1 sampai 14.3, 14.6, task 48) | `app/api/chat/warmup/route.ts` menunggu `warmKostMl()` dari `ml-client`: `GET /health` milik `kost-ml` dengan batas `WARMUP_TIMEOUT_MS` 3 detik (atau `ML_TIMEOUT_SECONDS` bila lebih pendek); jawabannya diabaikan. ID token hanya diminta dan dikirim bila `ML_BASE_URL` memakai https; dengan http tidak ada permintaan ke metadata server; dengan `ML_BASE_URL` kosong tidak ada sambungan sama sekali. Panggilan ditunggu sebelum jawaban dikirim, supaya instans `kost-web` masih memegang request selama menunggu. Jawabannya selalu 204 tanpa body dengan `Cache-Control: no-store`, sama persis untuk `kost-ml` hidup, mati, lambat, atau menolak, `ML_BASE_URL` kosong, dan konfigurasi yang tidak bisa dibaca (dicatat `Chat warm-up failed (unexpected).` tanpa nilainya). Route tidak membaca body, tidak memakai Firestore, Gemini, atau penghitung chat. Apakah Cloud Run tetap memproses `kost-ml` yang baru bangun setelah request pemanasan selesai **[belum terverifikasi]**, diukur di spec `gcp-deployment` (T14). **[turunan]**; diterima pemilik repo, 22 November 2026 |
| T53 | Objek foto setelah penulisan entri yang tidak pasti (11.14, task 39) | Temuan task 46: `storeRoomPhoto` (`lib/server/photo-store.ts`) menghapus ketiga objek pada kegagalan apa pun dari `addRoomPhoto`, termasuk 503 karena batas waktu, padahal transaksinya bisa tetap ter-commit (Risks, "Batas waktu tidak membatalkan transaksi Firestore"); entri foto lalu menunjuk objek yang sudah tidak ada. Sekarang: (1) kegagalan saat menyimpan objek, sebelum entri ditulis, tetap menghapus ketiga path objek foto itu; (2) kegagalan `addRoomPhoto` yang pasti tanpa tulisan, yaitu `AppError` `NOT_FOUND`, `PHOTO_LIMIT_REACHED`, atau `VALIDATION_ERROR` (dilempar sebelum Firestore atau di dalam badan transaksi), juga menghapus; (3) hasil tidak pasti, yaitu `SERVICE_UNAVAILABLE` (batas waktu, Firestore tidak terjangkau, atau ABORTED lewat T54) dan error lain yang bukan `AppError`, membiarkan objek, mencatat log tanpa data, dan menjawab 503 `SERVICE_UNAVAILABLE` dengan `PHOTO_UPLOAD_UNCERTAIN_MESSAGE`: foto mungkin sudah tersimpan, dan pengelola diminta memuat ulang daftar foto sebelum mengunggah ulang (susunan kata **[turunan]**). ABORTED setelah percobaan terakhir biasanya berarti tidak ada yang ter-commit, tetapi diperlakukan tidak pasti sebagai pilihan aman (pemilik repo). Objek yatim tidak pernah tersaji, karena `/foto/...` hanya melayani ID foto yang tercantum di dokumen kamar. Requirement 11.14 dan kontrak 3.1 diubah lebih dulu. Risiko: pengelola yang tetap mengunggah ulang tanpa memuat ulang bisa mendapat foto yang sama dua kali; batas 8 tetap dijaga transaksi. Disetujui pemilik repo, 22 November 2026; hasilnya, termasuk pesan 503 dan perubahan kontrak 3.1, diterima pemilik repo, 22 November 2026 |
| T54 | Kode gRPC yang menjadi 503 (6.18) | `lib/server/firestore-call.ts`: baca dan tulis memetakan `UNAVAILABLE` (14), `DEADLINE_EXCEEDED` (4), dan `RESOURCE_EXHAUSTED` (8, misalnya kuota habis) menjadi `SERVICE_UNAVAILABLE` dengan pesan Firestore tidak terjangkau (`FIRESTORE_UNAVAILABLE_MESSAGE`). Tulis dan transaksi juga memetakan `ABORTED` (10), yang diberikan client setelah percobaan terakhir transaksi yang kalah berebut (temuan task 46). Kode lain, misalnya `ALREADY_EXISTS`, `NOT_FOUND`, `FAILED_PRECONDITION`, `INTERNAL`, dan `UNKNOWN`, diteruskan apa adanya ke pemanggil; menambah kode lain adalah keputusan pemilik repo. Kode 409, angka ABORTED di jalur REST client, tidak dipetakan, karena `web` memakai gRPC (tanpa `preferRest`). Keputusan pemilik repo, 22 November 2026; susunannya **[turunan]**; diterima pemilik repo, 22 November 2026 |
| T55 | Scaffold dan konfigurasi `kost-ml` (2.1, 2.3 sampai 2.5, 14.16, 21.2 sampai 21.4, task 50) | Python 3.12 di venv `ml/.venv` (`py -3.12 -m venv`), yang tidak dilacak git. Dependensi dipin `==` dari indeks PyPI 22 November 2026, termasuk paket turunan dengan komentar asal (ditetapkan pemilik repo): `ml/requirements.txt` untuk runtime (fastapi 0.165.0, uvicorn 0.54.0, pydantic 2.14.4, ditambah 11 turunan, termasuk `opentelemetry-api` 1.45.2 yang diwajibkan fastapi; hanya antarmuka, tanpa SDK atau exporter); `ml/requirements-dev.txt` berisi `-r requirements.txt`, pytest 9.2.0, httpx 0.28.1, dan turunannya, dengan `colorama` hanya untuk `sys_platform == "win32"`. Venv memasang berkas dev; image (task 54) hanya berkas runtime. Susunan `ml/app`: `config.py` (`load_settings`), `services/gemini.py` (antarmuka `Gemini` dan `GeminiNotConnected`, yang selalu gagal dengan `GeminiUnavailable` sampai klien sungguhan datang di spec `model-service-chatbot`), `application.py` (`create_app(settings, gemini)`, dipakai test dan alat), dan `main.py` (titik masuk uvicorn). `app.main` membaca environment saat diimpor; bila tidak sah, pesan dicetak ke stderr dan proses keluar dengan `SystemExit(1)` sebelum menerima request. Pesannya hanya menyebut nama variabel. Nilai dirapikan spasi tepinya; kosong berarti tidak ada. `GEMINI_TIMEOUT_SECONDS` kosong berarti 10 detik; nilai yang bukan angka lebih dari 0 dan paling besar 3600 juga menghentikan proses, sama dengan `ML_TIMEOUT_SECONDS` di `web`. Dengan `--reload`, proses induk reloader tetap hidup walaupun proses server berhenti, jadi kode keluar bukan nol hanya berlaku tanpa `--reload`. **[turunan]**; diterima pemilik repo, 22 November 2026 |
| T56 | `GET /health` milik `kost-ml` (4.4 sampai 4.6, task 51) | `app/routers/health.py`. Sumber `version`: konstanta `VERSION` di `ml/app/version.py`, bernilai sama dengan `version` di `web/package.json` (`0.1.0`), dan test gagal bila keduanya berbeda. `K_REVISION` dari Cloud Run tidak dipakai, supaya nilai yang sama terlihat di lokal dan di test. `time` dalam UTC dengan milidetik dan akhiran `Z`, format yang sama dengan `toISOString` di `kost-web`. Jawaban 200 memakai `Content-Type: application/json; charset=utf-8` (kontrak 1.2) dan `Cache-Control: no-store`, tanpa cookie. Route tidak menerima `Request` dan hanya mengimpor `fastapi`, `datetime`, `app.responses`, dan `app.version`, jadi tidak bisa mencapai Gemini. Tidak ada `/healthz`. **[turunan]**; diterima pemilik repo, 22 November 2026 |
| T57 | Bentuk error `kost-ml` (2.11, 19.1 sampai 19.4, task 52) | `app/errors.py`, disusun dari perilaku FastAPI 0.165.0 yang diamati. 400 `BAD_REQUEST`: body bukan JSON (`json_invalid`), body kosong (`missing` pada body), body tanpa media type JSON (`application/json` atau `application/*+json`; FastAPI tidak mengurai body lain sebagai JSON), dan body bukan UTF-8 (FastAPI melempar `HTTPException` 400). 422 `VALIDATION_ERROR`: masalah validasi lain, termasuk field tak dikenal (`ContractModel` di `app/schemas` dengan `extra="forbid"`) dan JSON yang bukan objek (kolom `input`); `details` satu entri per kolom, kolom adalah `loc` tanpa `body` digabung titik seperti di `web`, pesan berbahasa Indonesia per jenis error dengan cadangan "Nilai kolom ini tidak sah.", dan dari `ctx` pydantic hanya batas angka (`min_length`, `max_length`, `ge`, `gt`, `le`, `lt`) yang dibaca. 404 `NOT_FOUND`: path tak dikenal dan juga metode yang tidak dilayani path yang ada, karena kontrak tidak punya kode 405; tanpa header `Allow`. 500 `INTERNAL_ERROR` dengan pesan tetap untuk error tak terduga, lewat middleware ASGI `ErrorBoundary` di dalam `ServerErrorMiddleware` Starlette, sehingga exception tidak dilempar ulang dan uvicorn tidak mencetak traceback; bila jawaban sudah mulai dikirim, sambungan diputus dan hanya log yang ditulis. Semua jawaban error memakai `Cache-Control: no-store`. Log: logger `kost_ml` ke stdout, satu baris berisi teks tetap dan kode atau jenis saja (`Request rejected (<kode>).`, `Request failed (unexpected).`), tanpa body, `input`, atau pesan exception. Baris uvicorn sendiri (mulai dan "ASGI callable returned without completing response.") ke stderr, baris akses ke stdout; pengaturan log uvicorn di image ditinjau di task 54. **[turunan]**; diterima pemilik repo, 22 November 2026 |
| T58 | Ekspor OpenAPI (19.5 sampai 19.7, task 53) | `ml/app/export_openapi.py`: `python -m app.export_openapi` membangun app dengan `create_app(EXPORT_SETTINGS)`, yaitu `Settings` tetap (`gemini_model` `openapi-export`), tanpa membaca environment dan tanpa mengimpor `app.main`, sehingga tidak butuh `GEMINI_MODEL`, kredensial, atau Gemini (Gemini tetap `GeminiNotConnected`). Isi berkas: `json.dumps(app.openapi(), indent=2, ensure_ascii=False, sort_keys=True)` ditambah satu `\n`, UTF-8, ditulis sebagai byte (LF, tanpa terjemahan akhir baris); `sort_keys` supaya urutan kunci tidak bergantung urutan internal FastAPI. Opsi `--output PATH` (bawaan `docs/openapi.json`) supaya test menulis ke folder sementara dan working tree tidak berubah selama test. `.gitattributes` baru berisi satu aturan, `docs/openapi.json text eol=lf` (permintaan pemilik repo), tanpa normalisasi ulang repo. Body `GET /health` didokumentasikan dengan `HealthBody` (`app/schemas/health.py`, `ContractModel`, keempat field wajib) lewat `include_router(health.router, responses={200: ...})` di `application.py`; `app/routers/health.py` tidak diubah, sehingga jawaban `/health` sama byte per byte (ditetapkan pemilik repo, 22 November 2026). Test menjaga bahwa skema galat bawaan FastAPI (`HTTPValidationError`) tidak muncul. **[turunan]**; diterima pemilik repo, 22 November 2026 |
| T59 | `ml/Dockerfile` (20.1, 20.2, 20.4, 20.5, task 54) | Satu stage dari `python:3.12.16-slim-trixie`, patch 3.12 tertinggi yang tercantum di `docker-library/official-images` (`library/python`, blok "Tags: 3.12.16-slim-trixie, 3.12-slim-trixie, 3.12.16-slim, 3.12-slim") dan di Docker Hub, diperiksa 22 November 2026; venv lokal 3.12.10, beda patch saja. `ENV PYTHONUNBUFFERED=1`, `PYTHONDONTWRITEBYTECODE=1`, `PIP_NO_CACHE_DIR=1`, `PIP_DISABLE_PIP_VERSION_CHECK=1`, dan `PORT=8080` sebagai bawaan untuk `docker run` tanpa `PORT` (Cloud Run menimpanya). Hanya `requirements.txt` yang dipasang, lalu `pip check`; yang disalin hanya `requirements.txt`, `app`, dan `artifacts`. Pengguna sistem `kostml` uid dan gid 10001 tanpa home dan shell, `USER 10001:10001`; berkas milik root dan hanya dibaca. `CMD ["sh", "-c", "exec python -m uvicorn app.main:app --host 0.0.0.0 --port \"$PORT\" --log-config app/uvicorn_log.json --no-access-log"]`: sh membaca `PORT` saat container mulai, lalu `exec` menyerahkan PID 1 ke uvicorn supaya SIGTERM sampai. Log (ditetapkan pemilik repo, menyelesaikan catatan log uvicorn di T57): `app/uvicorn_log.json` mengarahkan logger `uvicorn` ke stdout dengan format yang sama dengan logger `kost_ml` (`LOG_FORMAT` di `app/log.py`); `--no-access-log` membuang baris akses, yang memuat alamat dan port klien. `ml/.dockerignore`: `.venv`, `tests`, `notebooks`, `pytest.ini`, `requirements-dev.txt`, `.env` dan variannya, pola berkas kunci (juga dalam bentuk `**/`), `**/__pycache__`, `**/*.pyc`, `.pytest_cache`, `Dockerfile`, `.dockerignore`; `app`, `app/uvicorn_log.json`, `artifacts`, dan `requirements.txt` tetap ikut. Build (termasuk `useradd` dan `pip install` di trixie) dan pengguna bukan root di container **[belum terverifikasi]**, dibuktikan Cloud Build dan Cloud Run di spec 12. **[turunan]**; diterima pemilik repo, 22 November 2026 |
| T60 | Pemeriksaan statis lintas layanan (1.9, 1.10, 1.11, 5.5, 5.6, 10.8, 14.11, 15.11, 17.4, 19.7, task 55) | `web/tests/cross-service.test.ts` dan `ml/tests/test_boundaries.py`. Setiap pemeriksaan membaca kode sungguhan, menegaskan daftar berkasnya tidak kosong dan memuat berkas yang diketahui, diuji dengan contoh benar dan salah, dan punya percobaan negatif yang menanam pelanggaran di salinan berkas sungguhan (permintaan pemilik repo, pelajaran dari (ck)). Nama yang dicari disusun dari potongan, supaya berkas test tidak cocok dengan pemindaiannya sendiri. `web`: impor dibaca dengan pemindai TypeScript (`ts.preProcessFile`), sehingga teks di string dan komentar tidak terhitung; komentar dibuang sebelum pola lain dicari. 1.9: tidak ada impor di `web` (aplikasi, `scripts`, `tests`, `e2e`) yang path-nya keluar dari `web`, dan alias `@/` hanya `./*`. 1.10: tidak ada impor `@google/genai`, `@google/generative-ai`, `@google-cloud/vertexai`, `@google-cloud/aiplatform`, host `generativelanguage` atau `aiplatform`, atau impor Python Vertex AI di berkas kode repo di luar `ml` (`git ls-files -co --exclude-standard`), dan paket itu tidak ada di dependensi langsung maupun `package-lock.json`. 5.5 dan 5.6: argumen `.collection(` dan `.collectionGroup(` di aplikasi dan `scripts` hanya keempat konstanta, masing-masing didefinisikan sekali dengan nama design, dan keempatnya dipakai; tidak ada `.doc("a/b")`. 10.8: `createUser`, `setCustomUserClaims`, `importUsers`, `customClaims`, dan `accounts:signUp` tidak ada di aplikasi (pola terbukti cocok pada `scripts/create-admin.ts`). 15.11: tidak ada host `graph.facebook.com`, `graph.whatsapp.com`, `api.whatsapp.com`, atau `whatsapp.net` dan paket pengirim pesan; tautan `wa.me` boleh. 17.4: tidak ada direktif `'use cache'` (termasuk varian `: remote`), `unstable_cache`, `cacheLife`, atau `cacheTag`; `cache()` React per request boleh. `ml` (AST atas `app` dan `pipelines`, docstring tidak dihitung): 1.9 tanpa impor `web` dan string path ke `web`; 1.11 tanpa impor `google.cloud.firestore`, `google.cloud.storage`, `firebase_admin`, `gcsfs`, host Firestore atau Storage, dan paketnya di `requirements.txt`; 14.11 tanpa `Header()`, `fastapi.security`, atau pembacaan header selain `content-type` (dipakai `app/errors.py` untuk 400 atau 422), tanpa string `authorization`, `bearer`, `x-api-key`, atau `token`, dan tanpa nama env `TOKEN`, `SECRET`, `API_KEY`, atau `PASSWORD`; 15.11 tanpa host pengirim pesan dan tanpa route berisi `whatsapp` atau segmen `wa`; 19.7 nama dan byte berkas di `data` dan `ml` (tanpa `.venv` dan cache) tidak memuat nama sumber data yang tidak dipakai. Route `ml` dibaca dari skema OpenAPI dan dari pohon route (`tests/support/routes.py`), karena FastAPI 0.165.0 menyimpan router yang di-include sebagai satu entri `_IncludedRouter` di `app.routes`; temuan ini juga memperbaiki test prediksi harga task 53, yang sebelumnya tidak melihat route `include_in_schema=False` di router itu. **[turunan]**; diterima pemilik repo, 22 November 2026 |
| T61 | Uji build standalone dengan proses dimulai ulang (20.6, 20.7, task 56) | `web/e2e/standalone-restart.spec.ts` dan `web/e2e/standalone-process.ts`. Test menjalankan `node .next/standalone/server.js` sendiri di port 3103 (`RESTART_SERVER`), terpisah dari server Playwright, dengan konfigurasi `SERVER_ENV`. Proses dihentikan sungguhan dengan `child.kill()` (di Windows TerminateProcess, di Linux SIGTERM); test menunggu proses keluar, lalu memastikan PID sudah tidak hidup dan port menolak sambungan, sebelum proses kedua dimulai dari build yang sama. Permintaan memakai `node:http`, supaya header `Origin` dan `Cookie` bisa dipasang. Dua kamar buatan dengan penanda unik per run (tipe, nama, fasilitas, harga): draf `E2E-ULANG` untuk unggah dan foto bersesi, dan publik `E2E-ULANG-PUB`, yang halamannya terbukti menampilkan penanda itu. Disk (keputusan pemilik repo, 22 November 2026, setelah penyelidikan): berkas yang ditulis di `.next/standalone` selama test hanya boleh ada di `.next/server/route-cache/`, dan tidak boleh memuat penanda kamar, kode kamar, ID dan path foto, judul "Panel pengelola" (digantikan oleh "Ringkasan kamar" di spec `room-dashboard` task 4, D5, 24 November 2026), email, uid, atau cookie sesi (Risks, "Cache halaman di disk"). **[turunan]**; diterima pemilik repo, 22 November 2026 |
| T62 | Pemeriksaan rahasia, log, dan konstanta (2.8, 2.9, 2.11, 2.12, task 57) | Pemindai `web/tests/helpers/secret-scan.ts` (ditulis ulang di `ml/tests/test_image_secrets.py`) hanya mengembalikan berkas dan jenis temuan, tidak pernah teks yang cocok (permintaan pemilik repo). Jenisnya: kunci privat PEM yang punya badan (string format tanpa badan tidak dihitung), JSON service account, kunci API Google (`AIza` dan 35 karakter), token OAuth (`ya29.`), rahasia klien OAuth (`GOCSPX-`), rujukan Secret Manager (host API, paket Node dan Python, flag `gcloud` `--set-` dan `--update-` untuk secret, dan path secret di bawah `projects/`), dan nama berkas kunci (pola `.gcloudignore`). Pola disusun dari potongan, supaya berkas test tidak cocok dengan dirinya sendiri. Cakupan: repo (`git ls-files -co --exclude-standard`); daftar variabel (`.env.example` kedua layanan, nama `process.env` di `web`, nama di `config.ts` dan `config.py`, `ARG` dan `ENV` kedua Dockerfile) tanpa `TOKEN`, `SECRET`, `PASSWORD`, atau `API_KEY` kecuali `FIREBASE_WEB_API_KEY`; isi image `kost-ml` didekati dengan berkas `ml` yang lolos `.dockerignore`; isi image `kost-web` didekati dengan `.next/standalone` (termasuk `node_modules` yang ditelusuri), `.next/static`, dan `public` hasil `npm run test:e2e`. Halaman: `e2e/secrets-and-logs.spec.ts` menjalankan build sendiri di port 3104 dengan `FIREBASE_WEB_API_KEY` dan `FIREBASE_AUTH_DOMAIN` bernilai penanda unik per run, lalu memeriksa HTML `/`, halaman kamar, kode tak dikenal, `/pengelola` dengan dan tanpa sesi, `/pengelola/masuk`, `/health`, `/robots.txt`, `/opengraph-image`, dan setiap aset `/_next/static` yang dirujuk; tidak ada temuan dan tidak ada kedua nilai itu (halaman masuk belum ada, jadi separuh 2.8 dibuktikan di `admin-auth`). Log: stdout dan stderr build itu dan build kedua dengan Authentication tidak terjangkau (port 3105) tidak memuat penanda isi pesan dan riwayat chat, cookie `visitor`, cookie sesi tidak sah, token `Authorization`, body klik, serta email, uid, dan cookie sah dari akun yang lalu dinonaktifkan dan dari akun sah; test menegaskan jalur error itu berjalan (status jawaban) dan log terbaca (`kost-ml call failed (unreachable).` di kedua server). Konstanta (`tests/limits-constants.test.ts`): sembilan batas (chat, foto, "Paling banyak ditanyakan") ditulis `export const NAMA = <angka>` dan bernilai sama saat modulnya dimuat; modulnya tidak membaca `process.env`; tidak ada nama konfigurasi atau `process.env` berisi `LIMIT`, `MAX_`, `QUOTA`, `MOST_ASKED`, atau `PHOTO`. Pemindaian pertama, sebelum apa pun diubah, tidak menemukan apa pun. Image sungguhan diperiksa di spec 12 **[belum terverifikasi]**. **[turunan]**; diterima pemilik repo, 22 November 2026 |
| T63 | `README.md` dan nilai lokal di `.env.example` (2.1, 3.1, 21.6, task 58) | `README.md` di akar, berbahasa Indonesia, untuk PowerShell di Windows: alat dan versinya (Node.js 24, npm 11, Java 21, firebase CLI 15.36.0, Python 3.12 lewat `py -3.12`, Chromium Playwright), terminal yang dibuka sebelum alat dipasang ditutup dulu, `npm ci` dan venv `ml` dengan `requirements-dev.txt`, salin `.env.example` ke `web/.env.local` dan `ml/.env`, arti tiap variabel, satu baris PowerShell yang memuat berkas env ke terminal itu saja (untuk `ml`, yang tidak membaca berkas env; `create-admin` membaca `web/.env.local` sendiri sejak T67, 23 November 2026), emulator, tiap layanan, `create-admin` ke emulator, dan test di terminal baru tanpa variabel yang dimuat dan tanpa emulator `start`. README tidak memuat nilai lingkungan, email, atau kata sandi. `web/.env.example`: `http://localhost:3000`, proyek `demo-kost-umik-susi`, bucket `demo-kost-umik-susi-photos`, host emulator dari `firebase.json`, `ML_BASE_URL` `http://127.0.0.1:8000`, dan nilai buatan berkomentar "buatan, hanya untuk emulator" (kunci web `demo-web-api-key-buatan`, domain Authentication demo, alamat buatan, nomor `620000000000`, titik peta 0 dan 0); `PORT` dan `ML_TIMEOUT_SECONDS` kosong. `ml/.env.example`: `GEMINI_MODEL` berisi contoh nama model `gemini-2.5-flash` (ketersediaannya di region dipilih di spec `model-service-chatbot`, **[belum terverifikasi]**), lainnya kosong. `web/tests/config.test.ts` menegaskan nilai persis, label, port dari `firebase.json`, tanpa temuan pemindai rahasia, konfigurasi sah tanpa `K_SERVICE`, dan penolakan dengan `K_SERVICE` tanpa menampilkan nilai; `web/tests/startup-check.test.ts` menegaskan proses keluar dengan kode 1. **[turunan]**; diterima pemilik repo, 22 November 2026 |
| T64 | Berkas bukti per kriteria (21.7, task 59) | `docs/testing/project-foundation-bukti.md`: satu tabel per requirement (`Kriteria`, `Status`, `Bukti`), 278 baris. Status hanya `lulus`, `lulus sebagian (…)`, `belum diuji`, atau `dikerjakan spec lain (…)` (pemilik repo, 22 November 2026). Rujukan berbentuk `` `berkas` › "judul test" ``, `` `berkas.py` › `nama_test` ``, atau `` `berkas.md` › bagian "judul bagian" ``. Di akhir berkas: daftar semua yang dibawa ke spec lain. `web/tests/evidence-map.test.ts` (pemilik repo, 22 November 2026) memeriksa bentuk dan rujukan saja: tiap kriteria tepat sekali; empat bentuk status; kriteria [nyata] di tabel tertunda `tasks.md` berstatus `belum diuji`; kriteria [layar] berstatus `dikerjakan spec lain (…)`; baris lulus punya rujukan; kriteria [nyata] yang lulus punya rujukan catatan di `docs/testing/`; setiap berkas, judul test (literal string), fungsi pytest, dan judul bagian ada. Penanda [nyata] dan [layar] dibaca tepat sesudah nomor kriteria, atau dari kalimat "Semua kriteria di bagian ini **[nyata]**" (Requirement 22). Test tidak menilai benar atau tidaknya `lulus`. Aturan di `CLAUDE.md` bagian 2: rujukan yang berganti nama atau pindah diperbarui di commit yang sama. **[turunan]**; diterima pemilik repo, 22 November 2026 |
| T65 | Test tanpa kredensial Google (21.4, task 61) | `isolateFromGoogleCredentials(env, configDir?)` di `web/tests/helpers/no-google-credentials.ts` menghapus `GOOGLE_APPLICATION_CREDENTIALS`, mengisi `CLOUDSDK_CONFIG` dengan folder kosong, dan memasang `METADATA_SERVER_DETECTION=none`, mengikuti urutan baca ADC `google-auth-library` 11.3.4 (`CLOUDSDK_CONFIG` menggantikan folder bawaan; nilai kosong `GOOGLE_APPLICATION_CREDENTIALS` dianggap tidak terpasang). Dipakai di tiga tempat: `web/tests/setup-unit.ts` sebagai `setupFiles` test unit, `web/playwright.config.ts` pada proses Playwright (diwarisi worker), dan `SERVER_ENV` di `web/e2e/env.ts` (`GOOGLE_APPLICATION_CREDENTIALS: ""` dan folder tetap `kost-web-e2e-no-gcloud` di folder sementara, supaya config dan test di proses lain memakai folder yang sama). `web/tests/emulator/setup.ts` memakai fungsi yang sama. ID token `ml-client` tidak lewat `gcp-metadata`, jadi tidak terpengaruh. Test penegas di unit dan e2e. **[turunan]**; diterima pemilik repo, 22 November 2026 |
| T66 | Skrip menolak proyek sungguhan bila ada berkas kunci (10.12, task 62) | `web/scripts/key-file-guard.ts`: `keyFileRefusal(env)` mengembalikan pesan tetap bila `GOOGLE_APPLICATION_CREDENTIALS` berisi nilai, dan `null` bila kosong atau tidak ada (nilai kosong dianggap tidak terpasang, seperti di ADC). Pesan: "GOOGLE_APPLICATION_CREDENTIALS terisi. Skrip ini tidak memakai berkas kunci untuk proyek sungguhan. Kosongkan variabel itu di terminal dan di web/.env.local, lalu jalankan lagi. Tidak ada yang diubah." (Sebelum 23 November 2026: "Kosongkan variabel itu di terminal ini"; diubah atas permintaan pemilik repo, karena sejak T67 nilainya bisa datang dari terminal atau dari `web/.env.local`.) `migrate-facilities` (spec `room-management`) memakai pemeriksaan yang sama. `create-admin` memeriksanya sesudah baris tujuan dicetak dan sebelum meminta email, hanya bila `FIREBASE_AUTH_EMULATOR_HOST` kosong. `seed-sample-room` menentukan tujuan tepat sesudah `getConfig()`, sebelum foto diolah, lalu memeriksanya hanya bila variabel emulator Firestore dan Storage kosong; urutan keluaran lain tidak berubah. Keduanya berhenti dengan kode 1. **[turunan]**; diterima pemilik repo, 22 November 2026 |
| T67 | Skrip admin membaca `web/.env.local` (permintaan pemilik repo, 23 November 2026) | Perintah npm `create-admin` dan `seed-sample-room` (kelak juga `migrate-facilities`): `node --env-file-if-exists=.env.local --conditions=react-server --import tsx scripts/<nama>.ts`. Path relatif terhadap folder `web`, tempat npm menjalankan skrip, juga dengan `npm --prefix web` dari akar repo. Node tidak menimpa variabel yang sudah ada di environment, jadi variabel terminal didahulukan, termasuk yang berisi teks kosong. Bila berkas tidak ada, Node mencetak satu baris "<path> not found. Continuing without it." ke stderr dan skrip berjalan seperti sebelumnya; lewat `tsx ...` baris itu tercetak tiga kali, karena itu dipakai `node --import tsx` (Node.js 24.11.1, tsx 4.23.15, dibuktikan 23 November 2026). Skrip sendiri tidak diubah, jadi konfirmasi "ya", `keyFileRefusal`, dan pemeriksaan tujuan tetap membaca `process.env`, berapa pun asal nilainya; pesan T66 menyebut terminal dan `web/.env.local`, karena nilainya bisa datang dari keduanya (diubah 23 November 2026). Test emulator menjalankan skrip dengan argumen dari `package.json` dan berkas env pilihan test (bawaannya berkas kosong, supaya `web/.env.local` mesin itu tidak pernah terbaca): semua nilai dari berkas, terminal didahulukan, tujuan non-`demo-` tetap ditolak, `GOOGLE_APPLICATION_CREDENTIALS` dari berkas tetap ditolak tanpa nilainya, jawaban selain "ya" tidak mengubah apa pun, dan berkas tidak ada memberi paling banyak satu pemberitahuan tanpa nilai variabel. `web/tests/config.test.ts` menegaskan `util.parseEnv` membaca `web/.env.example` sama dengan README. **[turunan]**; bentuk perintah dan test pemberitahuan ditetapkan pemilik repo, 23 November 2026 |

### Dipertahankan dari design lama

- `GET /health` saja, tanpa `/healthz`.
- Harga boleh kosong saat draf, wajib saat `verified`.
- `statusSource` terpisah dari `dataSource`.
- Fasilitas sebagai daftar string.
- Batas foto: 5 MB, 8 foto per kamar, JPEG, PNG, WebP.
- Kontak dan lokasi dari konfigurasi.
- Artefak model ikut di image `kost-ml`.
- Tidak ada penghapusan kamar.
- QR Code dibuat di `web`.

## Removed From Previous Design

- **Batasan di tingkat database.** PostgreSQL menolak sendiri harga negatif, nilai di luar daftar, kolom kosong, dan rujukan yatim. Di Firestore semua itu bergantung pada kode. Yang tersisa di tingkat database hanya keunikan kode kamar.
- **Migrasi skema berversi.** Tidak ada lagi berkas migrasi yang mencatat bentuk data dari waktu ke waktu.
- **API JSON.** Tidak ada lagi `GET /api/rooms`, endpoint pengelola selain unggah foto, atau `GET /api/site`. Klien lain dan alat seperti Postman tidak punya pintu masuk ke data katalog.
- **`/docs` dan `/health` `kost-ml` yang terbuka.** Keduanya kini di belakang IAM. Penggantinya `docs/openapi.json` untuk dibaca dan `gcloud run services proxy` untuk mencoba.
- **Login tanpa email.** Design lama memakai username dan sengaja tidak menyimpan email. Firebase Authentication butuh email, yang tersimpan di Firebase (tidak di repo dan tidak di Firestore).
- **Kendali atas kata sandi dan sesi.** Hash argon2id dan tabel sesi milik sendiri diganti mekanisme Firebase. Pencabutan per sesi hilang: keluar mencabut semua sesi akun itu.
- **Pemisahan `web` dan `api`.** Batas "web tidak mengimpor kode api" diganti batas `server-only` di satu basis kode.
- **Server statis.** nginx menyajikan berkas statis tanpa proses Node. Sekarang setiap halaman butuh server Node yang hidup, sehingga cold start ikut terasa di halaman publik.
- **Jalur tanpa akun penagihan.** Cloud Storage for Firebase mensyaratkan paket Blaze, dan Vertex AI butuh penagihan aktif.
- **Data acuan kamar paling diminati.** Data yang diisi dan disetujui pengelola, dengan definisi dan periodenya, diganti hitungan klik WhatsApp. Pengelola tidak lagi menyetujui isi bagian itu.
- **Foto yang bisa dibuka siapa pun yang tahu URL-nya.** Route foto kini memeriksa kamar, dengan harga satu pembacaan Firestore per permintaan foto.

## Risks and Open Verification

Firestore:

- **Panggilan yang dihentikan batas waktu bisa tetap diproses.** `firestoreRead` dan `firestoreWrite` hanya berhenti menunggu. Pustaka Firestore tetap menjalankan permintaan dan percobaan ulangnya di latar belakang, sampai batas pustaka sendiri (untuk `Commit`, 10 menit; catatan 11-m2). Akibatnya `create()` bisa tertulis setelah pengelola menerima `SERVICE_UNAVAILABLE`. Penangkalnya simpan kamar baru yang aman diulang: pengelola menyimpan lagi dari form yang sama, dengan ID permintaan yang sama, dan mendapat jawaban berhasil, bukan `DUPLICATE_ROOM_CODE`. Perubahan data kamar (task 12) mengirim patch yang sama bila diulang, sehingga hasil akhirnya sama.
- **Batas waktu belum diukur.** Angka 10 dan 15 detik untuk Firestore (T20) serta 10 dan 30 detik untuk Cloud Storage (T21) dipilih tanpa pengukuran di Cloud Run.

Render dan cache:

- **Status di luar daftar di bentuk publik.** `toPublicRoom` di `lib/server/rooms.ts` meneruskan `status` apa adanya dengan tipe `RoomStatus`, tanpa normalisasi seperti ringkasan (T37). Repository tidak bisa menulis nilai lain, tetapi dokumen yang diubah di luar repository bisa. Saat ini tidak berakibat: katalog (`/`) masih placeholder, `/kamar/{code}` tidak merender status, dan metadata sengaja tanpa status (diperiksa 20 November 2026). Spec `public-catalog` harus menampilkan "Tersedia" hanya untuk nilai `available`, atau bentuk publik dinormalisasi lebih dulu; pilihannya menunggu pemilik repo. *(Pembaruan 24 November 2026: spec `public-catalog` selesai dan memakai `shownStatus()` di `web/lib/room-format.ts`, sehingga status di luar daftar tampil sebagai `unconfirmed` dan tidak pernah sebagai tersedia.)*
- **Cache per instans.** Bila kelak data kamar di-cache tanpa cache handler bersama, instans lain menyajikan data lama. Design ini menghindarinya dengan tidak memakai cache.
- **Cache halaman di disk** (temuan task 56, 22 November 2026). Next.js 16.4.6 menulis kerangka statis halaman ke `.next/server/route-cache/APP_PAGE/...` (lima berkas per halaman, sekitar 12 KB) saat halaman pertama kali disajikan sebuah proses, dan menulisnya lagi pada kunjungan sesudah `revalidatePath`. Diselidiki di build standalone lokal dengan penanda unik di data kamar: `/`, `/kamar/[code]`, dan `/pengelola` menulis saat kunjungan pertama; unggah foto sendiri tidak menulis; sesudah revalidasi, `/` dan `/pengelola` ditulis ulang pada kunjungan berikutnya, `/kamar/[code]` tidak; kunjungan tanpa sesi (307) dan route `/foto/...` tidak menulis. Tidak satu pun berkas memuat data kamar (kode, nama, tipe, harga, fasilitas, path foto) atau data sesi (cookie, email, uid, isi panel); isinya kerangka statis, misalnya tampilan memuat panel. Diterima pemilik repo, 22 November 2026, dengan alasan: cache itu per instans, tetapi tidak membuat data basi antarinstans, karena data kamar selalu dibaca dinamis saat request dan tidak ada di kerangka. Test task 56 menjaganya. Ini satu-satunya berkas yang ditulis container ke disknya sendiri, sehingga aturan "tidak ada berkas yang disimpan di disk container" berlaku untuk data, bukan untuk cache kerangka milik Next.js.
  - **Dibawa ke tasks spec `gcp-deployment` saat dibuat:** periksa ukuran `route-cache` di Cloud Run, karena disk di sana memakai memori instans 1 GiB (pemilik repo, 22 November 2026).
- **Aturan Cache Components.** Dokumentasi menyebut `generateMetadata` yang membaca data tanpa cache bisa menjadi error bila sisa halaman bisa dirender statis, dan pengalihan dari dalam Suspense terjadi setelah sebagian halaman terkirim **[belum terverifikasi]**. Dibuktikan di uji nyata setelah kerangka. Hasil task 18 pada build standalone di laptop:
  - `notFound()` dari dalam Suspense menjawab status 200 dengan `<meta name="robots" content="noindex">`;
  - HTML awal berisi tampilan memuat, dan halaman tidak ditemukan baru tampil setelah JavaScript berjalan;
  - kode tidak dikenal, draf, dan tidak aktif menghasilkan HTML yang sama, selain offset dan ID acak.
- **Build tanpa data.** Bila ada halaman yang tanpa sengaja membaca Firestore saat build, build image gagal atau membekukan data. Harus diuji dengan build tanpa kredensial.
- **Pratinjau tautan di WhatsApp.** Perayap pratinjau tidak menjalankan JavaScript, jadi metadata harus ada di HTML awal. Halaman dokumentasi Next.js tidak menyebut WhatsApp di daftar bot bawaannya **[belum terverifikasi]**. Cadangan: opsi `htmlLimitedBots`. Ukuran dan format gambar yang diterima WhatsApp juga belum saya verifikasi. Dibuktikan di uji nyata setelah kerangka.
  - Hasil task 19 pada build standalone di laptop: daftar bot bawaan di kode Next.js 16.4.6 (`html-bots.js`) memuat `WhatsApp`.
    - Dengan user agent `WhatsApp/2.23.20.0 A`, judul, deskripsi, `og:title`, `og:description`, `og:url`, dan `og:image` ada di `<head>` HTML awal.
    - Kode tidak dikenal, draf, dan tidak aktif dijawab 404 sungguhan dengan `noindex`.
    - Dengan user agent browser, metadata di-stream ke `<body>` dan halaman tidak ditemukan berstatus 200.
    - Perilaku perayap WhatsApp sungguhan tetap dibuktikan di task 23.
  - Hasil task 23 di Cloud Run (19 November 2026): perayap WhatsApp sungguhan (`WhatsApp/2.2644.101 W` dan `WhatsApp/2.23.20.0`) mendapat metadata di `<head>`, dan pratinjau dengan judul, harga, dan foto tampil di HP.
  - Pengetahuan, bukan cacat: WhatsApp hanya melampirkan pratinjau yang sudah selesai dimuat saat pesan dikirim. Pada percobaan pertama pesan terkirim pada detik yang sama dengan permintaan halaman, dan terkirim tanpa pratinjau, walaupun log menunjukkan server menjawab halaman (200, 44 ms) dan gambar (200) dengan benar, tanpa instans baru. Penyebabnya **[belum terverifikasi]**. Pesan yang sudah terkirim tidak memperbarui pratinjaunya. Untuk pengguna: tunggu kotak pratinjau muncul sebelum mengirim. Konfigurasi layanan tidak diubah; rinciannya di `docs/testing/project-foundation.md`, task 23.
- **`metadataBase` belum di-set.** Gambar cadangan akar (`app/opengraph-image`) ikut di metadata halaman yang tidak menetapkan gambarnya sendiri, yaitu `/` dan halaman tidak ditemukan, dengan URL `http://localhost:<port>/opengraph-image?<hash>` (temuan task 19; Next.js memberi peringatan saat build).
  - Halaman kamar publik tidak terkena, karena URL-nya absolut dari `PUBLIC_BASE_URL`.
  - Diputuskan pemilik repo, 18 November 2026: `metadataBase` diisi sekarang dari `PUBLIC_BASE_URL` di layout akar (18.12; bagian "Render dan revalidasi").

Keamanan:

- **Variabel emulator di produksi** mematikan pemeriksaan tanda tangan token. Dijaga pengaman saat mulai. Pengaman itu bergantung pada `K_SERVICE`; di lingkungan sungguhan selain Cloud Run pengaman tidak aktif. Pengaman tidak diuji di Cloud Run sungguhan.
- **Aksi di luar pembungkus.** `adminAction()` hanya melindungi aksi yang memakainya. Test menjaga letak `'use server'`; bila aturan letak itu dilonggarkan, test harus ikut diubah.
- **Pengalihan lewat modul lain.** Test penjaga pengalihan (9.11) punya dua lapis: pemindaian `handler` dan fungsi di berkas yang sama, serta pemanggilan setiap aksi dengan sesi sah tanpa masukan di emulator. Ada satu celah: aksi yang skemanya menolak `undefined`, lalu mengalihkan lewat fungsi di modul lain, tidak tertangkap. Pemindaian tidak menelusuri modul lain, dan di emulator aksi itu berhenti di validasi sebelum `handler` berjalan. Penjaganya tinjauan kode untuk setiap aksi baru. Diterima pemilik repo, 20 November 2026.
- **Pendaftaran akun terbuka secara bawaan** di Firebase Authentication. Harus dimatikan; claim `admin` tetap pengaman utama.
- **Peran Firebase Authentication `kost-web` lebih luas dari yang dipakai.** `roles/firebaseauth.admin` diterima pemilik repo untuk MVP, 23 November 2026, saat deploy pratinjau (`docs/deploy-pratinjau.md`, langkah 3 dan "Risiko"). Kode hanya memakai `createSessionCookie`, `verifySessionCookie` dengan pemeriksaan pencabutan, dan `revokeRefreshTokens`, sedangkan peran itu juga mengizinkan pengelolaan akun lain. Penjaganya test 10.8 (tidak ada pembuat akun atau pemasang claim di aplikasi). Peran yang lebih sempit ditinjau di spec `gcp-deployment`.
- **Claim melekat di cookie** sampai cookie kedaluwarsa atau token dicabut. Mencabut hak pengelola harus disertai pencabutan token. Skrip untuk itu belum ada.
- **Pencabutan beresolusi detik.** Admin SDK menganggap cookie dicabut bila `auth_time * 1000 < tokensValidAfterTime`, dan keduanya dalam satuan detik. Cookie dari login pada detik yang sama dengan pencabutan tidak dianggap dicabut. Cookie di perangkat itu tetap dihapus saat keluar; risikonya hanya untuk salinan cookie yang dibuat pada detik yang sama.
- **Emulator selalu memeriksa pencabutan.** Di emulator, `verifySessionCookie` dan `verifyIdToken` memeriksa pencabutan walaupun `checkRevoked` bernilai false (`firebase-admin` 14.5.1). Argumen `checkRevoked: true` karena itu dijaga test unit dengan tiruan, bukan test emulator.
- **Tanda tangan palsu** (8.14) tidak bisa diuji di emulator, yang menerima token tanpa tanda tangan. Test emulator hanya membuktikan token rusak, token proyek lain, ID token sebagai cookie, dan cookie kedaluwarsa ditolak.
- **`FIREBASE_WEB_API_KEY`** terlihat di browser. Perlu pembatasan kunci dan kuota di proyek.
- **IAM adalah satu-satunya pengaman `kost-ml`.** Bila layanan itu tanpa sengaja di-deploy publik, tidak ada lapis kedua.
- **Route publik tanpa pemeriksaan `Origin` bawaan.** Route handler tidak mendapat pemeriksaan yang dimiliki Server Action. Route unggah dan klik memeriksanya sendiri; header itu bisa dipalsukan oleh klien selain browser.
- **Folder yang dikecualikan dari aturan impor.** `web/scripts`, `web/tests`, dan `web/e2e` boleh mengimpor Admin SDK. Pengamannya aturan lint kedua: kode aplikasi tidak boleh mengimpor dari sana. Bila aturan itu dimatikan, Admin SDK bisa terseret ke kode aplikasi di luar `web/lib/server`.

Chat dan klik:

- **Cookie pengunjung bisa dibuang.** Batas 100 pesan per pengunjung (sebelum 3 Desember 2026: 20) hanya menahan pengunjung biasa. Skrip yang tidak mengirim cookie selalu dianggap pengunjung baru, jadi pengaman biaya utamanya batas total 2.000 pesan per hari.
- **Batas harian bisa dihabiskan satu pihak.** Akibatnya chatbot berhenti untuk semua pengunjung sampai hari berganti. Katalog dan tombol WhatsApp tidak terdampak.
- **Hitungan klik bisa digelembungkan.** Route klik publik dan tidak mengenali pengunjung, jadi urutan "Paling banyak ditanyakan" bisa dimanipulasi. Keterangan di layar hanya menyebutnya jumlah klik.
- **Hitungan klik bisa kurang.** Pemblokir konten bisa menahan `sendBeacon`, dan klik saat Firestore terganggu tidak tercatat.
- **Klik pengelola tanpa sesi tetap dihitung**, misalnya saat pengelola membuka katalog dari HP lain.
- **Tiga puluh hari pertama.** Sebelum data genap 30 hari, periode di layar lebih panjang daripada umur datanya. Perlu keputusan di spec `popular-rooms` apakah tanggal mulai pencatatan ikut ditampilkan. *(Pembaruan 24 November 2026: spec `popular-rooms` selesai dengan menampilkan jendela 30 hari WIB saja tanpa tanggal mulai pencatatan, sesuai `popular-rooms/requirements.md` R1.3.)*
- **Dokumen penghitung terus bertambah.** `chatVisitorQuotas` bertambah tiap pengunjung tiap hari. Kebijakan kedaluwarsa otomatis berarti penghapusan data, jadi butuh keputusan di spec 12. Sejak task 45 setiap dokumen sudah membawa `expiresAt` (awal hari WIB berikutnya), sehingga kebijakan TTL Firestore pada field itu bisa dipasang tanpa mengubah dokumen lama; kebijakan itu sendiri belum dipasang. Penghapusan TTL Firestore tidak seketika, jadi dokumen bisa tetap ada beberapa saat setelah `expiresAt` **[belum terverifikasi]** untuk lama tundanya; batas chat tidak bergantung pada penghapusan itu, karena ID dokumen memuat tanggal.
- **Batas waktu tidak membatalkan transaksi Firestore.** `withDeadline` (`firestoreWrite`) hanya berhenti menunggu; client Firestore tetap menjalankan transaksinya, termasuk percobaan ulang, dan transaksi itu bisa ter-commit belakangan. Akibatnya 503 dari kuota chat bisa tetap menghitung pesan itu, sehingga pengunjung kehilangan satu jatah tanpa mendapat jawaban. Batas 20 dan 500 tetap tidak terlampaui, karena commit yang terlambat tetap melewati pemeriksaan di dalam transaksi. Terukur di emulator pada task 46 (`docs/testing/project-foundation.md`, "Penyelidikan kegagalan chat-quota"): pada 25 pesan bersamaan dari satu pengunjung, 9 dari 10 run berakhir di batas 15 detik dengan 8 sampai 20 panggilan menjadi 503, dan 1 sampai 10 transaksi ter-commit 0,2 sampai 5,4 detik kemudian. Pola yang sama berlaku untuk `addRoomPhoto`; penanganannya T53.
- **Transaksi yang berebut bisa gagal dengan ABORTED.** Emulator menjawab rebutan lock dengan `10 ABORTED: Transaction lock timeout`, dan client Firestore menyerah setelah lima percobaan. Di emulator hal itu hanya terlihat setelah batas 15 detik lewat, pada 25 transaksi bersamaan atas dokumen yang sama. Sejak T54, `firestoreWrite` memetakannya menjadi 503 `SERVICE_UNAVAILABLE`, bukan error mentah (500). Perilaku Firestore sungguhan di bawah rebutan **[belum terverifikasi]**. `web` memakai gRPC, jadi kode 409 dari jalur REST tidak dipetakan; bila `preferRest` diaktifkan, pemetaan ABORTED (T54) perlu ditinjau ulang.

Biaya dan kuota:

- **Kuota baca Firestore** 50.000 per hari pada paket gratis. Satu tampilan katalog membaca sekitar 20 dokumen kamar dan 30 dokumen klik. Setiap foto yang belum tersimpan di browser menambah satu pembacaan. Satu pesan chat menambah sekitar 22 pembacaan dan 2 penulisan. Perayap bisa menghabiskan kuota. Dengan batas 2.000 pesan per hari (3 Desember 2026), batas yang habis berarti sekitar 44.000 pembacaan dari chat saja, mendekati kuota gratis; kelebihannya ditagih.
- **Vertex AI berbayar.** Batas harian 2.000 pesan (sebelum 3 Desember 2026: 500) membatasi pemakaian, tetapi harga persisnya **[belum terverifikasi]**. Perlu batas instans dan peringatan anggaran.
- **Pemanasan menghidupkan `kost-ml`** setiap kali widget dibuka, sehingga waktu hidup instansnya bertambah.
  - **Dibawa ke tasks spec `gcp-deployment` saat dibuat:** batasi jumlah instans maksimum `kost-ml`, karena route pemanasan bisa dipanggil siapa saja (T7; pemilik repo, 20 November 2026).

Operasi:

- **Batas body route handler dan `proxy.ts`** di Next.js 16.4.6: terbukti pada build standalone lokal di task 38 (bagian "Unggah foto"). Di Cloud Run, lapisan depan bisa menolak atau menampung body besar sebelum sampai ke `kost-web`; perilakunya **[belum terverifikasi]** dan diperiksa di spec `gcp-deployment`.
- **Penghentian proses dari `instrumentation.ts`** sudah dibuktikan 17 November 2026 pada server standalone di laptop (task 6; lihat bagian "Pemeriksaan saat mulai"). Ekspor hasil pembungkus dari berkas `'use server'` sudah dibuktikan di build lokal (task 29).
- **Olah foto di Cloud Run.** `sharp` butuh biner asli yang harus cocok dengan sistem di image dan ikut di output standalone. Karena itu `sharp` dipasang di dalam build container dan dimuat satu kali saat image dibangun. Temuan task 18: di laptop Windows, penelusuran berkas Next.js hanya menyalin `sharp-win32-x64-0.35.5.node` ke `.next/standalone`, tanpa `libvips-42.dll` dan `libvips-cpp-8.18.7.dll`, sehingga `sharp` gagal dimuat dari build standalone (`ERR_DLOPEN_FAILED`). Apakah hal yang sama terjadi untuk biner Linux di image **[belum terverifikasi]**. Task 22 memasukkan `sharp` dan `@img` lewat `outputFileTracingIncludes` dan menambah langkah pemeriksaan `sharp` di tahap akhir image; hasilnya baru terlihat di Cloud Build (task 23). Unggah foto di Cloud Run sendiri baru terbukti di spec 12. Memori 1 GiB belum dibuktikan cukup untuk beberapa unggahan bersamaan.
- **`Connection: close` pada penolakan unggahan (T42).** Ditutupnya sambungan selagi klien masih mengirim bisa membuat sebagian klien menerima reset sambungan, bukan jawaban 413, sehingga pesan batas ukuran tidak tampil. Di build standalone lokal (klien soket mentah, Node.js 24.11.1) jawaban 413 selalu sampai sebelum sambungan ditutup. Perilaku browser HP dan lapisan depan Cloud Run **[belum terverifikasi]**; diperiksa di spec `gcp-deployment`. Form unggah (spec `room-management`) memperkecil foto lebih dulu, jadi 413 jarang terjadi.
- **Penguraian multipart bergantung pada versi Node.js.** `parsePhotoForm` memakai `Response.formData()` milik undici yang dibawa Node.js. Hasilnya awalnya diuji di Node.js 24.11.1 (PC pengembang saat task 38–40, 21 November 2026) dan dicatat untuk diperiksa ulang di Node.js 24.16.0 (image) pada spec `gcp-deployment` (pemilik repo, 21 November 2026). *(Pembaruan 25 November 2026: PC pengembang kini sudah memakai Node.js 24.16.0, sama dengan image; pemeriksaan di container Cloud Run tetap dijaga di spec `gcp-deployment`.)*
- **uvicorn sebagai PID 1.** `CMD` di `ml/Dockerfile` memakai `sh -c "exec python -m uvicorn ..."`, supaya sh membaca `PORT` lalu digantikan uvicorn, yang menerima SIGTERM dari Cloud Run langsung. Di PC (Git Bash, Windows) `exec` tidak benar-benar menggantikan proses sh (task 54), jadi penggantian proses dan penghentian rapi belum terbukti **[belum terverifikasi]**.
  - **Dibawa ke tasks spec `gcp-deployment` saat dibuat:** buktikan di Cloud Run bahwa uvicorn menjadi PID 1 dan berhenti rapi saat menerima SIGTERM (pemilik repo, 22 November 2026).
- **Berkas kunci lewat `GOOGLE_APPLICATION_CREDENTIALS`.** Saat uji clone task 58 (22 November 2026), variabel `GOOGLE_APPLICATION_CREDENTIALS` ditemukan di lingkungan User PC, menunjuk ke berkas kunci service account di luar repo. Semua proses di PC mewarisinya. Test emulator menghapusnya di `web/tests/emulator/setup.ts`, tetapi test unit, e2e, dan pytest sebelum task 58 berjalan dengan variabel itu, walaupun test dirancang tidak menghubungi Google. Application Default Credentials memakai berkas yang ditunjuk variabel itu lebih dulu daripada login `gcloud auth application-default login`, jadi skrip yang dijalankan ke proyek sungguhan bisa memakai kunci itu tanpa terlihat. Variabel dan berkasnya dibereskan pemilik repo sendiri. Uji clone dan gerbang sejak task 58 dijalankan dengan variabel itu dihapus untuk proses itu saja.
  - **Dibawa ke tasks spec `gcp-deployment` saat dibuat:** sebelum perintah apa pun ke proyek sungguhan, pastikan `GOOGLE_APPLICATION_CREDENTIALS` kosong, dan berhenti bila terisi. Pemeriksaannya juga ada di `docs/setup-gcp.md`, "Pemeriksaan awal" (pemilik repo, 22 November 2026).
  - **Dibawa ke tasks spec `gcp-deployment` saat dibuat:** sebelum perintah apa pun ke proyek sungguhan, pastikan `gcloud config list` menunjukkan proyek `kost-umik-susi` dan akun pemilik proyek, dan berhenti bila salah satunya berbeda (`docs/setup-gcp.md`, "Pemeriksaan awal"; pemilik repo, 22 November 2026).
  - **Usulan diterima pemilik repo, 22 November 2026, dikerjakan task 62 (10.12, T66):** skrip `create-admin` dan `seed-sample-room` menolak berjalan ke proyek sungguhan bila `GOOGLE_APPLICATION_CREDENTIALS` terisi, dengan pesan yang menyebut nama variabel tanpa nilainya, karena `CLAUDE.md` bagian 11 dan 12 melarang berkas kunci. Ke emulator `demo-` skrip tetap berjalan.
- **Perkecil di browser.** Browser lama atau format seperti HEIC bisa gagal dibaca; pengelola harus memilih foto lain.
- **Tulis ke Storage dan Firestore tidak atomik (T43).** Kegagalan menghapus objek saat penghapusan balik hanya dicatat di log, tanpa data, sehingga objek yatim mungkin tertinggal di bucket. Objek itu tidak pernah tersaji, karena route `/foto/...` menolak foto yang tidak terdaftar di dokumen kamar sebelum melihat bucket atau sesi (task 40). Pembersihan bucket belum ada di spec ini.
- **Entri tertulis setelah 503 (task 39, T53).** `firestoreWrite` hanya berhenti menunggu, jadi transaksi `addRoomPhoto` bisa tetap tertulis setelah route menjawab 503. Sejak T53, objek tidak dihapus bila hasilnya tidak pasti, sehingga entri yang tertulis belakangan menunjuk objek yang lengkap. Sisanya dua hal. (1) Objek yatim tertinggal di bucket bila entri ternyata tidak tertulis; objek itu tidak pernah tersaji, dan pembersihan bucket belum ada di spec ini (risiko "Tulis ke Storage dan Firestore tidak atomik"). (2) Foto ganda bila pengelola tetap mengunggah ulang tanpa memuat ulang daftar foto, walaupun pesan 503 memintanya; foto itu bisa dihapus lewat spec `room-management`.
- **Cold start `kost-ml`.** Pemanasan mengurangi risikonya, tetapi pesan yang dikirim segera setelah widget dibuka masih bisa mendapat jawaban cadangan.
- **Audience ID token** harus URL `run.app`; domain kustom tidak didukung. Ingress `internal` butuh jalur VPC, jadi `kost-ml` memakai ingress terbuka dengan IAM.
- **Peran IAM untuk Firebase Authentication dan kode status penolakan Cloud Run:** `roles/firebaseauth.admin` diterima sementara untuk MVP pada 23 November 2026 (lihat bagian Keamanan di atas); peran yang lebih sempit dan kode status penolakan Cloud Run tetap **[belum terverifikasi]** sampai spec `gcp-deployment`.
- **Firebase Authentication tidak terjangkau.** Halaman, aksi, dan route pengelola berhenti melayani sampai layanan itu pulih. Aksi keluar tetap menghapus cookie di perangkat itu, tetapi tidak bisa mencabut token, jadi sesi di perangkat lain tetap berlaku sampai keluar diulang atau cookie-nya kedaluwarsa (T25). Katalog tidak terdampak. Halaman gagal dikirim dengan status 200, bukan 503, karena dengan Cache Components status sudah terkirim sebelum pemeriksaan sesi (`streaming.md`, "The HTTP contract"); pemantau yang hanya melihat status HTTP tidak akan melihat kegagalan ini di halaman, hanya di aksi dan route.
- **Batas waktu belum diukur.** Nilai bawaan 15 dan 10 detik dipilih tanpa pengukuran. Bila cold start `kost-ml` lebih lama dari itu, pesan pertama mendapat jawaban cadangan.
  - **Dibawa ke tasks spec `gcp-deployment` saat dibuat:** ukur cold start `kost-ml` dan durasi Gemini di Cloud Run sebelum 15 dan 10 detik dianggap final (T14; pemilik repo, 20 November 2026).
- **Lokasi Firestore** tidak bisa diubah setelah database dibuat. Ditetapkan pemilik repo pada 17 November 2026: `asia-southeast2`. Database dibuat pemilik repo sebelum uji nyata setelah kerangka.
- **Build standalone di Windows** bisa butuh Developer Mode karena symlink. Build untuk deploy dilakukan Cloud Build, bukan di laptop.
- **Emulator** tidak memeriksa tanda tangan token, tidak memeriksa indeks, dan tidak meniru IAM, serta butuh Java di mesin pengembang.
- **Versi berbeda saat rilis.** Browser yang masih memuat versi lama bisa gagal memanggil Server Action versi baru sampai halaman dimuat ulang.
- **`MaxListenersExceededWarning` di route foto** (temuan task 23, diperiksa di task 60, 19 November 2026). Setiap foto berukuran puluhan KB ke atas memunculkan dua peringatan "11 error listeners" dan "11 close listeners added to [PassThrough]". Jawabannya tetap benar.
  - **Penyebab.** Pemancarnya adalah body respons yang dibuat `node-fetch` untuk satu unduhan (`PassThrough`, `node-fetch/src/index.js:253`). Tiga pustaka memasang pendengar `error` dan `close` pada stream yang sama. Pendengar itu hilang bersama stream-nya. Pada objek kecil, stream selesai sebelum semua lapis terpasang, jadi peringatan tidak muncul. Kode kita hanya memanggil `createReadStream()` sekali per permintaan, dan `withDeadline` tidak memasang pendengar.

    | Urutan | Asal | Jumlah |
    | --- | --- | --- |
    | 1–4 | `pipeline` milik `node-fetch` sendiri (body sebagai tujuan) | 4 |
    | 5 | konstruktor `Body` milik `node-fetch` (`body.js:83`) | 1 |
    | 6 | `teeny-request` 11.1.1, `responseStream.on('error')` (`build/src/index.js:470`) | 1 |
    | 7–9 | `@google-cloud/storage` 8.4.0, `pipeline(rawResponseStream, ...transformStreams, throughStream)` (`file.js:1134`) | 3 |
    | 10–11 | `teeny-request`, `pipeline(responseStream, requestStream)` (`index.js:461`) | 2 |

  - **Pengukuran di emulator.** Pengukuran memakai foto 512 KB lewat `GET /foto/...`, dengan `gc()` sebelum tiap titik ukur:
    - 520 permintaan: heapUsed 43,98 MB sesudah pemanasan dan 41,16 MB sesudah 500 permintaan;
    - 3.000 permintaan: 41,22 MB di +500 dan 41,42 MB di +3.000, kira-kira +0,08 KB per permintaan. Tiga titik terakhir naik 0,06 MB;
    - pembanding objek 64 byte (tanpa peringatan): 45,09 MB di +500 dan 41,33 MB di +3.000;
    - `external`, `arrayBuffers`, pendengar di `process`, dan soket agent tetap.

    Bila isi foto tertahan, kenaikannya akan sekitar 250 MB per 500 permintaan. Rinciannya ada di `docs/testing/project-foundation.md`, task 60.
  - **Kesimpulan: perilaku pustaka, bukan kebocoran [belum terverifikasi].** Heap foto besar mendatar menurut aturan pemilik repo. Namun, kelima titik ukur foto besar masih naik sedikit demi sedikit, sedangkan heap objek kecil turun. Hasil ini tidak masuk satu aturan dengan jelas, jadi berlaku aturan C pemilik repo.
  - **Yang dijaga.** Test emulator `photo-route-listeners.test.ts` memastikan jumlah pendengar di `process`, agent global, dan agent `teeny-request` beserta soket bebasnya tidak bertambah selama 20 permintaan. Peringatannya tidak disaring dan tidak disembunyikan. Dependensi dan konfigurasi layanan tidak diubah.
  - **Dibawa ke tasks spec `gcp-deployment` saat dibuat:** pantau grafik memori `kost-web` di Cloud Run setelah demo.
  - **Ditinjau ulang** saat `firebase-admin` memakai `@google-cloud/storage` versi baru. Saat ini `firebase-admin` 14.5.1 memakai 8.4.0, dan versi 9.0.0 sudah ada di npm. Draf laporan untuk pemelihara ada di `docs/testing/draf-laporan-google-cloud-storage.md` dan belum dikirim.

Dokumen:

- **Indikator Project Plan** yang menyebut endpoint pengelolaan, backend, layanan AI di URL publik, atau "kamar paling diminati" dari data acuan tidak bisa diklaim terpenuhi dalam bentuk yang sama.
- **`docs/use-case.md`** masih menyebut "kamar yang paling diminati". Berkas itu tidak saya ubah.