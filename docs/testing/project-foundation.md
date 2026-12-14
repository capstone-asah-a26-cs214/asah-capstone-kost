# Catatan uji — project-foundation

Berkas ini memuat hasil pemeriksaan yang dijalankan sungguhan saat task
dikerjakan. Setiap catatan menyebut tanggal, perintah, hasil yang diharapkan,
dan hasil aktual. Kriteria merujuk
`.kiro/specs/project-foundation/requirements.md`.

Lingkungan untuk semua catatan di bawah, kecuali disebut lain: laptop
pengembang, Windows 11, Node.js v24.16.0, npm 11.13.0. Tidak ada emulator,
tidak ada kredensial Google, dan tidak ada proyek Google Cloud yang disentuh.

## Task 2 — Scaffold `web` (17 November 2026)

Versi terpasang menurut `web/package-lock.json`: `next` 16.4.6, `react` dan
`react-dom` 19.3.1, `typescript` 6.0.3, `eslint` 9.39.5, `eslint-config-next`
16.4.6, `tailwindcss` dan `@tailwindcss/postcss` 4.3.5.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 2-1 | `npm run build`, tanpa environment variable aplikasi, emulator, atau Google | Selesai tanpa kredensial dan tanpa sambungan ke Firestore | Kode keluar 0. "Compiled successfully". Route: `/` dan `/_not-found`, keduanya statis. Folder `.next/standalone` berisi `server.js`. | Lulus |
| 2-2 | `npm run lint` | Tanpa pelanggaran | Kode keluar 0, tanpa keluaran pelanggaran. | Lulus |
| 2-3 | `npm run dev`, lalu `GET http://localhost:3000/` | Server mulai di port selain 8080 dan menyajikan halaman | "Ready in 2.0s" di port 3000. Jawaban 200; HTML memuat `<html lang="id">` dan teks "Katalog kamar sedang disiapkan." Proses dihentikan setelahnya. | Lulus |
| 2-4 | `GET http://localhost:3000/health` pada server dev yang sama | Belum ada; route dibuat di task 7 | 404. | Belum dibuat |

Catatan:

- **Pemeriksaan environment sebelum build.** Daftar environment variable di
  shell diperiksa lebih dulu: tidak ada yang berawalan `GOOGLE_`, `FIREBASE`,
  `FIRESTORE`, `ML_`, dan tidak ada `K_SERVICE`, `PUBLIC_BASE_URL`, atau
  `STORAGE_BUCKET`.
- **Peringatan `partialPrefetching`.** Build dan dev menampilkan peringatan
  ini: "`cacheComponents` is enabled without a corresponding
  `partialPrefetching` option. Set `partialPrefetching` to either `true` or
  `false`." Opsi itu tidak ada di `design.md`, jadi belum dipasang. Menurut
  dokumentasi Next.js (halaman konfigurasi `partialPrefetching`, dibaca 17
  November 2026), opsi yang tidak diisi berperilaku seperti `false`. Nilainya
  menunggu keputusan pemilik repo.
- **Versi TypeScript dan ESLint.** `npm install` memilih TypeScript 6.0.3 dan
  ESLint 9.39.5, bukan yang terbaru (7.0.2 dan 10.15.0). Percobaan
  `npm install -D eslint@10 typescript@7 --dry-run` menampilkan peringatan
  "ERESOLVE overriding peer dependency" berulang, jadi versi terbaru tidak
  dipaksakan. npm menandai ESLint 9.39.5 "no longer supported".
- **Build standalone di Windows.** Tidak ada error symlink pada percobaan ini.
- **`web/AGENTS.md`.** Berkas ini ditulis `next dev` sendiri
  (`node_modules/next/dist/server/lib/generate-agent-files.js`), bukan ditulis
  tangan. Isinya menyuruh membaca dokumentasi di
  `node_modules/next/dist/docs/`.
- **Telemetri Next.js.** Build pertama menampilkan pemberitahuan bahwa Next.js
  mengumpulkan telemetri anonim. Perintah sesudahnya dijalankan dengan
  `NEXT_TELEMETRY_DISABLED=1`.

Kriteria yang disentuh task 2 dan keadaannya:

| Kriteria | Keadaan setelah task 2 |
| --- | --- |
| 1.1 | Sebagian. `web/package.json` ada dan tidak ada folder `api/` di akar repo. `ml/requirements.txt` dibuat di task 50. |
| 1.2 | Sebagian. Folder `(public)/` dan `pengelola/` ada. Test statis isi `web/app` dibuat di task 4. |
| 17.5 | Sebagian. `cacheComponents: true` terpasang (catatan 2-1 menampilkan "Cache Components enabled"). Batas Suspense baru ada saat halaman yang membaca data dibuat (task 18). |
| 21.2 | Sebagian. `npm run dev` mulai di port 3000 (catatan 2-3). `GET /health` dibuat di task 7; bagian `ml` di task 50. |

## Task 3 — Vitest (17 November 2026)

Versi terpasang menurut `web/package-lock.json`: `vitest` 5.1.0, `vite` 8.3.8,
`server-only` 0.0.1.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 3-A | `npm test`, konfigurasi tanpa penanganan `server-only` | Belum diketahui; ini percobaan untuk hal yang **[belum terverifikasi]** | Kode keluar 1. Kedua test gagal dengan "This module cannot be imported from a Client Component module. It should only be used from a Server Component." dari `node_modules/server-only/index.js`. | Gagal, seperti yang diperiksa |
| 3-B | `npm test`, `server-only` dialihkan ke modul kosong `web/tests/stubs/server-only.ts` lewat `resolve.alias` | Modul bertanda `server-only` bisa dimuat | Kode keluar 0. 1 berkas test, 2 test lulus. | Lulus |
| 3-C | `npm test` dengan satu test tambahan yang sengaja gagal (`expect(1).toBe(2)`) | Kode keluar bukan nol | Kode keluar 1. 1 gagal, 2 lulus. | Lulus |
| 3-D | `npm test` setelah test gagal itu dihapus | Kode keluar nol | Kode keluar 0. 2 test lulus. | Lulus |
| 3-E | `npm run lint` dan `npm run build` pada keadaan akhir | Tetap lulus setelah berkas test ditambahkan | Keduanya kode keluar 0. | Lulus |

Catatan:

- **Cara memuat modul `server-only` di test.** Paket `server-only` melempar
  error kecuali dimuat dengan kondisi `react-server` (terlihat di
  `package.json` paket itu), dan Vitest tidak memasang kondisi itu secara
  bawaan (catatan 3-A). Yang dipakai: alias di `web/vitest.config.mts`
  yang mengalihkan `server-only` ke modul kosong. Kondisi `react-server` tidak
  dicoba, karena alias sudah berhasil.
- **Akibat alias itu.** Di dalam Vitest, penanda `server-only` tidak menjaga
  apa pun. Menurut design, penjaganya build Next.js; itu belum dibuktikan dan
  dijadwalkan di task 4 (kriteria 1.4).
- **Test gagal pada catatan 3-C** dibuat sementara di
  `web/tests/temp-failing.test.ts`, lalu dihapus dan tidak ikut di-commit.
- **Nama berkas konfigurasi.** Dengan nama `vitest.config.ts`, Vite
  menampilkan peringatan tentang sintaks ESM pada berkas yang dimuat sebagai
  CommonJS. Berkas diganti nama menjadi `vitest.config.mts`, dan peringatan
  itu tidak muncul lagi.
- **Yang belum dibuktikan dari 21.3:** `npm run test:e2e` (task 20) dan
  `pytest` di `ml` (task 50).

## Keputusan `partialPrefetching: true` (17 November 2026)

Ditetapkan pemilik repo setelah peringatan pada catatan task 2. Dipasang di
`web/next.config.ts`.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| P-1 | `npm run build`, lalu mencari kata `partialPrefetching` di keluarannya | Peringatan tidak muncul | Kode keluar 0. Nol baris memuat `partialPrefetching`. Keluaran memuat "Cache Components enabled" dan "Partial Prefetching enabled". | Lulus |
| P-2 | `npm run dev`, `GET http://localhost:3000/`, lalu mencari kata yang sama di keluarannya | Peringatan tidak muncul | Jawaban 200. Nol baris memuat `partialPrefetching`. Keluaran memuat "Partial Prefetching enabled". Proses dihentikan setelahnya. | Lulus |

Telemetri Next.js dimatikan di laptop ini dengan `npx next telemetry disable`
(permintaan pemilik repo). `npx next telemetry status` menjawab "No data will
be collected from your machine." Pengaturan itu tersimpan di profil pengguna,
bukan di repo, jadi tidak ikut ke mesin lain.

## Task 4 — Penjaga batas impor (17 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 4-1 | `npm test` | Test batas impor dan susunan folder lulus | Kode keluar 0. 3 berkas test, 50 test lulus. | Lulus |
| 4-2 | `npm run lint` pada repo apa adanya | Tanpa pelanggaran | Kode keluar 0. | Lulus |
| 4-3 | `npm run lint` dengan berkas sementara `components/temp-violation.tsx` yang mengimpor `firebase-admin/firestore` | Lint gagal dan menyebut berkasnya (1.5) | Kode keluar 1. Keluaran menyebut `web\components\temp-violation.tsx`, baris 1, aturan `no-restricted-imports`, dengan pesan "The Admin SDK and Google Cloud libraries may only be imported under lib/server, scripts, tests, and e2e". | Lulus |
| 4-4 | `npm run build` dengan modul sementara `lib/server/temp-probe.ts` bertanda `server-only`, diimpor komponen klien sementara `components/temp-probe.tsx`, yang dipasang di halaman `/` | Build gagal (1.4) | Kode keluar 1. Pesan: "'server-only' cannot be imported from a Client Component module", menunjuk `./lib/server/temp-probe.ts:1:1`, dengan jejak impor lewat `./components/temp-probe.tsx` dan `./app/(public)/page.tsx`. | Lulus |

Catatan:

- **Berkas sementara** pada catatan 4-3 dan 4-4 sudah dihapus, dan halaman `/`
  dikembalikan dengan `git checkout`. `git status` sesudahnya hanya memuat
  berkas task 4.
- **Isi test batas impor** (`web/tests/lint-boundaries.test.ts`). Test
  menjalankan ESLint lewat API-nya pada potongan kode, seolah-olah disimpan di
  path tertentu. Yang diperiksa: Admin SDK dan pustaka Google Cloud ditolak di
  delapan letak di luar folder yang diizinkan dan diterima di `lib/server`,
  `scripts`, `tests`, dan `e2e` (1.5); impor dari `scripts`, `tests`, dan `e2e`
  ditolak di kode aplikasi (1.12); `lib/schemas` ditolak mengimpor
  `lib/server` (1.7); `lib/firebase-client` ditolak di luar komponen form
  masuk (1.8). Bentuk impor yang diuji: `import`, `import type`, `export from`,
  `import()` dan `require()` dengan nama modul yang ditulis langsung.
- **Yang tidak tertangkap lint:** nama modul yang dihitung saat berjalan.
- **1.3 belum punya bahan.** `web/lib/server` belum berisi modul, jadi test
  "setiap modul ditandai `server-only`" lulus tanpa memeriksa berkas apa pun.
  Test itu baru bermakna mulai task 5. Yang sudah diuji sekarang hanya
  pengenal penandanya.
- **1.8 memakai asumsi.** Komponen form masuk dianggap berkas bernama
  `login-form.tsx` di bawah `web/components`. Design tidak menyebut path-nya.
- **`.gitkeep` di `web/app`** diterima test 1.2, karena bukan modul.

## Task 5 — Modul `config` dan `.env.example` (17 November 2026)

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 5-1 | `npm test`, percobaan pertama | Semua lulus | Kode keluar 1. 2 dari 91 test gagal; keduanya kesalahan di test, bukan di modul `config` (lihat catatan). | Gagal |
| 5-2 | `npm test` setelah kedua test diperbaiki | Semua lulus | Kode keluar 0. 4 berkas test, 91 test lulus. | Lulus |
| 5-3 | `npm run lint` | Tanpa pelanggaran | Kode keluar 0. | Lulus |
| 5-4 | `npm run build` | Tetap selesai tanpa environment variable | Kode keluar 0. Modul `config` belum dipanggil saat build; itu baru terjadi di task 6. | Lulus |

Yang diuji di `web/tests/config.test.ts`:

- Tiap variabel wajib hilang, satu per satu, dan tiap variabel wajib berisi
  spasi saja: error yang menyebut nama itu (2.2).
- Semua variabel wajib terisi dan semua opsional kosong: konfigurasi sah,
  dengan `ML_TIMEOUT_SECONDS` bawaan 15 detik (2.4).
- Variabel opsional yang terisi tetapi salah bentuk ditolak dengan nama
  variabelnya **[turunan]**.
- `K_SERVICE` tiruan dengan tiap variabel emulator, satu per satu: error yang
  menyebut nama variabel emulator itu (3.2, 3.3). Pemeriksaan ini jalan lebih
  dulu daripada pemeriksaan variabel wajib, dan diulang setiap kali
  `getConfig()` dipanggil.
- Variabel emulator tanpa `K_SERVICE`: konfigurasi sah dan memakai emulator
  (3.4). `K_SERVICE` tanpa variabel emulator: konfigurasi sah (3.5).
- Setiap nilai diberi penanda, dan pesan error diperiksa tidak memuat penanda
  itu (2.2, 3.6).
- `web/.env.example` memuat dua belas nama dari tabel Requirement 2, tanpa
  nilai (2.1).
- `.gitignore` mengabaikan `web/.env`, `web/.env.local`, dan `.env`, dan tidak
  mengabaikan `web/.env.example` (2.10).
- Tidak ada `NEXT_PUBLIC_` di kode `web` di luar `web/tests` (2.6).

Catatan:

- **Dua test yang gagal pada catatan 5-1.**
  1. Test nilai `ML_TIMEOUT_SECONDS=0` memeriksa bahwa pesan tidak memuat
     "0". Pesannya memang memuat "0" karena menjelaskan aturan ("harus angka
     lebih dari 0"). Pemeriksaan itu dibuang; kebocoran nilai sudah diuji
     dengan penanda.
  2. Test `.gitignore` memakai kode keluar `git check-ignore -q`. Perintah itu
     juga keluar dengan 0 untuk path yang cocok dengan pola negasi
     `!.env.example`, padahal `git status` menampilkan `web/.env.example`
     sebagai berkas belum dilacak, bukan diabaikan. Test diganti membaca pola
     yang cocok dan memperlakukan pola berawalan `!` sebagai tidak diabaikan.
- **Test 1.3 dari task 4** sekarang memeriksa satu modul,
  `web/lib/server/config.ts`, dan lulus.
- **Modul `config` ditulis tanpa Zod.** Zod baru dipasang di task 10 untuk
  skema kamar.
- **`PORT` tidak dibaca modul `config`.** Server Next.js membacanya sendiri.

## Task 6 — Pemeriksaan saat mulai (17 November 2026)

`web/instrumentation.ts` memanggil `checkConfigAtStartup()` dari
`web/lib/server/startup-check.ts` hanya pada runtime Node.js. Fungsi itu
memanggil `getConfig()` dan, bila gagal, menulis pesan ke stderr lalu
`process.exit(1)`.

Semua nilai di bawah nilai palsu. Belum ada kode yang menghubungi Google.

### Build

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 6-1 | `npm run build` tanpa environment variable, dengan versi pertama `instrumentation.ts` (semua kode di satu berkas) | Selesai | Kode keluar 0, tetapi dengan peringatan Turbopack: "A Node.js API is used (process.exit at line: 16) which is not supported in the Edge Runtime." | Lulus dengan peringatan |
| 6-2 | `npm run build` tanpa environment variable, setelah pemeriksaan dipindah ke `lib/server/startup-check.ts` dan dimuat dengan `import()` di dalam cabang `NEXT_RUNTIME === "nodejs"`, sesuai pola di dokumentasi Next.js | Selesai tanpa peringatan | Kode keluar 0, tanpa peringatan, dan tanpa pesan "kost-web tidak bisa mulai". | Lulus |

Dari 6-2: `register()` tidak dijalankan saat `next build`. Seandainya
dijalankan, build tanpa variabel wajib akan mencetak pesan itu dan berhenti.
Jadi build tetap tidak butuh konfigurasi, dan pemeriksaan tidak perlu
dilewati saat build.

### Server standalone

Perintah: `node .next/standalone/server.js` dengan `PORT=3100` dan
`HOSTNAME=127.0.0.1`, ditambah variabel di kolom "Keadaan". "Wajib lengkap"
berarti keenam variabel wajib diisi nilai palsu (`demo-kost`,
`http://localhost:3100`, dan sejenisnya).

| No | Keadaan | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 6-a | Tanpa variabel apa pun | Berhenti, kode bukan nol, pesan menyebut nama variabel wajib | Kode keluar 1. "kost-web tidak bisa mulai. Variabel wajib belum diisi: PUBLIC_BASE_URL, GOOGLE_CLOUD_PROJECT, FIREBASE_WEB_API_KEY, FIREBASE_AUTH_DOMAIN, STORAGE_BUCKET, KOST_ADDRESS. Lihat web/.env.example untuk daftar variabel." | Lulus |
| 6-b | Wajib lengkap kecuali `KOST_ADDRESS` | Berhenti, pesan menyebut `KOST_ADDRESS` | Kode keluar 1. "Variabel wajib belum diisi: KOST_ADDRESS." | Lulus |
| 6-c | Wajib lengkap, `K_SERVICE=kost-web`, `FIRESTORE_EMULATOR_HOST` | Berhenti, pesan menyebut variabel itu | Kode keluar 1. "Variabel emulator tidak boleh terpasang di Cloud Run: FIRESTORE_EMULATOR_HOST." | Lulus |
| 6-d | Sama, dengan `FIREBASE_AUTH_EMULATOR_HOST` | Sama | Kode keluar 1. Pesan menyebut `FIREBASE_AUTH_EMULATOR_HOST`. | Lulus |
| 6-e | Sama, dengan `FIREBASE_STORAGE_EMULATOR_HOST` | Sama | Kode keluar 1. Pesan menyebut `FIREBASE_STORAGE_EMULATOR_HOST`. | Lulus |
| 6-f | Wajib lengkap, semua opsional kosong | Mulai dan melayani | `GET /` menjawab 200. | Lulus |
| 6-g | Wajib lengkap, ketiga variabel emulator, tanpa `K_SERVICE` | Mulai | `GET /` menjawab 200. | Lulus |
| 6-h | Wajib lengkap, `K_SERVICE=kost-web`, tanpa variabel emulator | Mulai | `GET /` menjawab 200. | Lulus |

Tidak ada pesan pada 6-a sampai 6-e yang memuat nilai variabel.

### Apakah ada permintaan yang dilayani sebelum proses berhenti

Pada 6-a sampai 6-e server lebih dulu mencetak "Ready in 0ms", baru kemudian
pesan gagal. Karena itu diperiksa apakah ada permintaan yang sempat dijawab.

Cara: sebuah skrip Node di luar repo mengirim `GET /` ke port 3100 setiap
5 milidetik selama 4 detik, mulai sebelum server dijalankan. Server dijalankan
dengan keadaan 6-d. Diulang tiga kali, ditambah satu kontrol dengan
konfigurasi sah.

| No | Keadaan | Jawaban HTTP | Sambungan ditolak | Sambungan diputus | Kode keluar server |
| --- | --- | --- | --- | --- | --- |
| 6-r1 | 6-d | 0 | 210 | 56 | 1 |
| 6-r2 | 6-d | 0 | 239 | 27 | 1 |
| 6-r3 | 6-d | 0 | 237 | 31 | 1 |
| 6-r0 | Konfigurasi sah (kontrol) | 254 kali 200 | 106 | 0 | Dihentikan setelah 6 detik |

Dari pengukuran ini: port sempat menerima sambungan, tetapi tidak ada satu
pun yang mendapat jawaban HTTP; sambungan itu diputus saat proses berhenti.
Kontrol menunjukkan pemeriksa memang bisa menerima jawaban.

Dua percobaan sebelumnya tidak dipakai:

- Yang pertama memakai `curl --retry-connrefused --retry-delay 0` dan
  dihentikan karena terlalu lama. `--retry-delay 0` ternyata berarti jeda
  bawaan curl yang makin panjang, bukan tanpa jeda.
- Yang kedua membaca hasil pemeriksa sebelum pemeriksa selesai, sehingga
  hasilnya kosong. Itu kesalahan skrip, bukan hasil server.

### `npm run dev` tanpa konfigurasi

| No | Perintah | Hasil aktual |
| --- | --- | --- |
| 6-dev | `npx next dev --port 3000` tanpa variabel dan tanpa `web/.env.local` | Kode keluar 1, dengan pesan yang sama dengan 6-a. |

Akibatnya pengembangan lokal butuh `web/.env.local` (diabaikan git). Contoh
isi dengan nilai palsu:

```
PUBLIC_BASE_URL=http://localhost:3000
GOOGLE_CLOUD_PROJECT=demo-kost
FIREBASE_WEB_API_KEY=fake-web-key
FIREBASE_AUTH_DOMAIN=demo-kost.firebaseapp.com
STORAGE_BUCKET=demo-kost.appspot.com
KOST_ADDRESS=Alamat contoh
```

Berkas itu tidak dibuat di repo.

### Test otomatis

| No | Perintah | Hasil aktual | Status |
| --- | --- | --- | --- |
| 6-t | `npm test` | Kode keluar 0. 5 berkas test, 96 test lulus. `web/tests/startup-check.test.ts` memeriksa: konfigurasi sah tidak menghentikan proses; variabel wajib kosong dan variabel emulator di Cloud Run memanggil `process.exit(1)` dengan pesan yang menyebut nama variabel tanpa nilai; `register()` menjalankan pemeriksaan pada runtime Node.js dan melewatinya pada runtime lain. | Lulus |
| 6-l | `npm run lint` | Kode keluar 0. | Lulus |

## Task 7 — `GET /health` milik `kost-web` (17 November 2026)

`web/app/health/route.ts` hanya mengimpor `web/package.json` (untuk
`version`). Ia tidak mengimpor apa pun dari `web/lib/server`.

### Build

| No | Perintah (di `web`) | Hasil aktual | Status |
| --- | --- | --- | --- |
| 7-1 | `npm run build` | Kode keluar 0, tanpa peringatan. Tabel route: `/` dan `/_not-found` statis, `/health` dinamis ("server-rendered on demand"). Karena dinamis, `connection()` tidak dipasang. | Lulus |

### Server standalone

Dijalankan dengan `node .next/standalone/server.js` di port 3100, keenam
variabel wajib berisi nilai palsu, tanpa emulator. Pemeriksaan
`netstat` menunjukkan tidak ada proses yang mendengarkan port 8080, 9099,
atau 9199.

| No | Permintaan | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 7-2 | `GET /health` | 200, body datar sesuai kontrak 2.1 | 200. `{"status":"ok","service":"kost-web","version":"0.1.0","time":"2026-11-17T14:02:00.285Z"}`. `Cache-Control: no-store`, tanpa `Set-Cookie`. | Lulus |
| 7-3 | `GET /health` kedua, kira-kira satu detik kemudian | `time` berbeda, jadi jawaban tidak dibekukan saat build | `time` bernilai `2026-11-17T14:02:01.676Z`. | Lulus |
| 7-4 | `GET /healthz` | Path tak dikenal | 404. | Lulus |
| 7-5 | `POST /health` | Bukan 200 | 405. | Lulus |
| 7-6 | `GET /health` dengan cookie `__session` palsu | Tetap 200; cookie tidak dibaca | 200. | Lulus |
| 7-7 | `GET /health` setelah `Content-Type` dipasang eksplisit | `application/json; charset=utf-8`, sesuai kontrak 1.2 | `content-type: application/json; charset=utf-8`. | Lulus |

Pada 7-2 sampai 7-6 `Content-Type` yang terkirim masih `application/json`
tanpa `charset`, karena `Response.json()` memasangnya begitu. Kontrak bagian
1.2 menuntut `application/json; charset=utf-8`, jadi header itu dipasang
eksplisit, lalu build, test, dan 7-7 dijalankan ulang.

### Test otomatis

| No | Perintah | Hasil aktual | Status |
| --- | --- | --- | --- |
| 7-t | `npm test` | Kode keluar 0. 6 berkas test, 102 test lulus. `web/tests/health.test.ts` memeriksa: 200; tepat empat field tanpa `data`; `status`, `service`, dan `version` sesuai; `time` ISO 8601 UTC di antara waktu sebelum dan sesudah panggilan; `Content-Type` dengan `charset=utf-8`; `Cache-Control: no-store`; tanpa `Set-Cookie`; berkas route hanya mengimpor `@/package.json`; fungsi `GET` tidak menerima argumen request; tidak ada folder `app/healthz`. | Lulus |
| 7-l | `npm run lint` | Kode keluar 0. | Lulus |

Dengan 6-f dan 7-2, bagian `GET /health` dari 2.4 juga terbukti untuk
`kost-web`: semua variabel wajib terisi, semua opsional kosong, layanan mulai
dan menjawab `GET /health`. Bagian `kost-ml` dari 2.4 dikerjakan di task 50.

Yang belum dibuktikan untuk 4.3: Firestore, Cloud Storage, dan `kost-ml` yang
"tidak terjangkau" di sini berarti memang tidak ada. Route tidak mengimpor
modul yang menyentuh layanan itu, sehingga keadaannya tidak berpengaruh.

## Task 8 — Emulator dan security rules (17 November 2026)

Lingkungan tambahan untuk catatan ini: OpenJDK 21.0.13 (Temurin), firebase CLI
15.36.0 (terpasang global), `@firebase/rules-unit-testing` 6.0.0 dan
`firebase` 13.4.0 (dependensi pengembangan `web`), Vitest 5.1.0. Unduhan
pertama oleh firebase CLI: `cloud-firestore-emulator-v1.22.0.jar`,
`cloud-storage-rules-runtime-v1.1.3.jar`, dan `ui-v1.15.0.zip`. Project ID
emulator `demo-kost-umik-susi` **[turunan]**. Tidak ada proyek Google Cloud
yang disentuh.

Sebelum dijalankan, environment shell diperiksa: tidak ada variabel berawalan
`GOOGLE_`, `FIREBASE`, `FIRESTORE`, atau `GCLOUD`, dan tidak ada `K_SERVICE`.

### Emulator (21.1)

| No | Perintah | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 8-1 | `firebase emulators:start` di akar repo, tanpa flag; dihentikan setelah siap | Authentication, Firestore, dan Storage berjalan dengan project ID berawalan `demo-` | "Detected demo project ID "demo-kost-umik-susi"". "All emulators ready" setelah 36 detik (termasuk unduhan UI). Tabel: Authentication 127.0.0.1:9099, Firestore 127.0.0.1:8080, Storage 127.0.0.1:9199, UI 127.0.0.1:4000. `GET` ke 9099, 8080, dan 4000 menjawab 200; ke 9199 menjawab 501. Setelah dihentikan, tidak ada proses `java` dan tidak ada port emulator yang masih terbuka. | Lulus |
| 8-2 | `git status --short --ignored` setelah 8-1 dan 8-3 | Berkas log emulator tidak terlacak | `firebase-debug.log`, `firestore-debug.log`, dan `web/firestore-debug.log` muncul sebagai diabaikan (`!!`). | Lulus |

### Test otomatis

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 8-3 | `npm test` | Hanya test unit; `tests/emulator` tidak dikumpulkan | Kode keluar 0. 7 berkas test, 114 test lulus. `security-rules.test.ts` tidak ada di daftar. | Lulus |
| 8-4 | `npm run test:emulator` | Emulator dinyalakan untuk `demo-kost-umik-susi`, test rules lulus | Kode keluar 0. 1 berkas test, 98 test lulus; "Script exited successfully (code 0)", lalu emulator dimatikan. firebase CLI menemukan `firebase.json` di akar repo walaupun dijalankan dari `web`. | Lulus |
| 8-5 | `npm run test:all` | Keduanya berurutan, kode keluar 0 | Kode keluar 0. Unit: 7 berkas, 114 test lulus. Emulator: 1 berkas, 98 test lulus. | Lulus |
| 8-6 | `npm run lint` | Tanpa pelanggaran | Kode keluar 0. | Lulus |
| 8-7 | `npm run build` | Selesai tanpa kredensial | Kode keluar 0. Route `/`, `/_not-found` statis, `/health` dinamis. | Lulus |

Isi `web/tests/emulator/security-rules.test.ts` (98 test):

- Rules dibaca dari `firestore.rules` dan `storage.rules` di repo, lalu dimuat
  ke emulator lewat `initializeTestEnvironment`.
- Tiga konteks: tanpa login, login tanpa claim, login dengan claim
  `admin: true`.
- Firestore (5.1, 5.2), 72 test: baca dokumen, daftar koleksi, buat dokumen
  baru, timpa, ubah, dan hapus dokumen yang sudah diisi. Koleksi yang diuji:
  `rooms`, `whatsappClickDays`, `chatQuotaDays`, `chatVisitorQuotas`, satu
  koleksi asing, satu subkoleksi, dan satu query collection group.
- Storage (5.3), 24 test: baca URL unduhan dan metadata, daftar isi bucket,
  unggah objek baru, timpa, ubah metadata, dan hapus objek bergaya foto. Diuji
  di bucket bawaan `gs://demo-kost-umik-susi` dan bucket lain
  `gs://demo-kost-umik-susi-photos`.
- `assertFails` hanya lulus untuk error izin, sehingga sambungan putus tidak
  dihitung sebagai penolakan. Satu test kontrol membaca data yang sama dengan
  rules dimatikan, dan berhasil. Satu test terakhir memastikan data yang
  diisi tidak berubah dan tidak ada dokumen atau objek baru.

`web/tests/firebase-config.test.ts` (ikut `npm test`) memeriksa:

- project bawaan `.firebaserc` berawalan `demo-` dan satu-satunya project;
- ketiga emulator ada di `firebase.json`, portnya berbeda dan bukan 3000;
- kedua berkas rules dirujuk dan ada;
- isi skrip `test`, `test:emulator`, dan `test:all`;
- konfigurasi unit mengecualikan `tests/emulator/**`, dan konfigurasi emulator
  hanya mengumpulkan folder itu, dengan pemeriksaan variabel lebih dulu.

### Percobaan negatif

Dijalankan pada kode akhir. Setiap perubahan sementara dikembalikan, dan hash
berkasnya dicocokkan dengan salinan sebelum diubah.

| No | Percobaan | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 8-a1 | `firestore.rules` sementara menjadi `allow read, write: if true`, lalu `npm run test:all` | Gagal di test Firestore | Kode keluar 1. Unit 114 lulus; emulator 73 gagal, 25 lulus. Yang gagal: 72 test Firestore dan test "data tidak berubah", dengan pesan "Expected request to fail, but it succeeded". Tidak ada "unexpected error". | Lulus |
| 8-a2 | `storage.rules` sementara menjadi `allow read, write: if true`, lalu `npm run test:all` | Gagal di test Storage, di kedua bucket | Kode keluar 1. Emulator 25 gagal, 73 lulus: 24 test Storage (3 konteks × 4 test × 2 bucket) dan test "data tidak berubah". Termasuk 6 test unggah objek baru. | Lulus |
| 8-b | `npx vitest run --config vitest.emulator.config.mts` tanpa emulator | Gagal dengan pesan jelas, tidak lulus diam-diam | Kode keluar 1. "Emulator tests need the Firebase emulators. Missing: FIRESTORE_EMULATOR_HOST, FIREBASE_AUTH_EMULATOR_HOST, …"; "no tests". | Lulus |
| 8-c | Berkas test unit sementara yang sengaja gagal, lalu `npm run test:all` | Berhenti di `npm test`; emulator tidak dinyalakan | Kode keluar 1. "1 failed, 114 passed"; tidak ada baris "Starting emulators". Berkas sementara dihapus. | Lulus |

Percobaan yang gagal dan sudah diperbaiki, dicatat apa adanya:

- **Percobaan 8-a pertama tidak sah.** `firestore.rules` diubah dengan
  `Set-Content -Encoding utf8` di Windows PowerShell 5.1. Perintah itu menulis
  BOM, sehingga emulator menolak rules ("Error compiling rules: L1:1 token
  recognition error"). Akibatnya `beforeAll` gagal dan 98 test dilewati, bukan
  diuji. Kode keluar memang 1, tetapi karena alasan yang salah. Percobaan
  diulang dengan penulisan tanpa BOM (8-a1 dan 8-a2).
- **Build pertama gagal di pemeriksaan TypeScript.** Next.js memeriksa jenis
  semua berkas `.ts`, termasuk test. Ada dua error:
  - `UploadTask` versi compat bukan `Promise`. Diperbaiki dengan `.then()`.
  - Impor berakhiran `.mts` ditolak (TS5097). Diperbaiki dengan memindahkan
    pengaturan bersama ke `web/vitest.shared.ts`, sehingga kedua berkas
    konfigurasi Vitest tinggal satu baris. `tsconfig.json` tidak diubah.

  Setelah perbaikan, 8-3 sampai 8-7 dan semua percobaan negatif dijalankan
  ulang. Hasil di atas berasal dari jalan ulang itu.

### Catatan

- **`npm audit`** setelah pemasangan melaporkan 5 temuan tingkat tinggi. Semuanya
  berasal dari `@grpc/grpc-js` yang dibawa `firebase` 13.4.0, lewat
  `@firebase/firestore`, dan hanya ada di dependensi pengembangan. Yang
  disebut: `getAuthContext` bisa mengembalikan sertifikat yang tidak sah
  sebagai sah, dan pesan error penangan dikirim ke klien. `npm audit fix
  --force` tidak dijalankan. Dibahas lagi saat `firebase` menjadi dependensi
  halaman masuk (spec `admin-auth`).
- **`testEnv.clearStorage()`** di pustaka uji hanya menghapus objek di tingkat
  atas bucket bawaan (dibaca dari `index.cjs.js`). Test memakai pembersih
  rekursif sendiri untuk kedua bucket.
- **Storage rules berlaku untuk bucket mana pun di emulator**, bukan hanya
  bucket bawaan (8-a2). Bucket foto sungguhan tidak ditautkan ke Firebase
  Storage, jadi `storage.rules` tidak dipasang di sana. Penolakan akses tanpa
  kredensial di bucket itu tetap kriteria 5.8 **[nyata]**.
- **PowerShell** menampilkan `NativeCommandError` saat stderr firebase CLI
  (progres unduhan) dialihkan. Kode keluarnya tetap 0.

Kriteria yang disentuh task 8:

| Kriteria | Keadaan setelah task 8 |
| --- | --- |
| 5.1 | Terbukti di emulator (8-4, 8-a1). |
| 5.2 | Terbukti di emulator, termasuk claim `admin` (8-4, 8-a1). |
| 5.3 | Terbukti di emulator, di dua bucket (8-4, 8-a2). |
| 21.1 | Terbukti (8-1). |
| 21.3 | Sebagian. `npm test`, `npm run test:emulator`, dan `npm run test:all` keluar 0 hanya bila semua test lulus (8-3 sampai 8-5, 8-a, 8-b, 8-c). `test:e2e` di task 20 dan `pytest` di task 50. |

## Task 9 — Modul `firebase` dan penyiapan test terhadap emulator (17 November 2026)

Paket baru: `firebase-admin` 14.5.1 (dependensi `web`). Lingkungan lain sama
dengan task 8. Semua test emulator memakai `demo-kost-umik-susi`; tidak ada
proyek Google Cloud yang disentuh dan tidak ada kredensial Google di laptop ini.

### Test otomatis

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 9-1 | `npm run test:all` (percobaan pertama) | Kode keluar 0 | Kode keluar 0. Unit: 7 berkas, 117 test lulus. Emulator: 2 berkas, 108 test lulus. Muncul `MetadataLookupWarning` (lihat "Catatan"). | Lulus, dengan peringatan |
| 9-2 | `npm run lint` (percobaan pertama) | Tanpa pelanggaran | Kode keluar 1: `react-hooks/rules-of-hooks` menganggap helper test `useCleanEmulator` sebagai React Hook. Helper diganti nama `clearEmulatorBeforeEach`. | Gagal, diperbaiki |
| 9-3 | `npm run lint` setelah perbaikan | Tanpa pelanggaran | Kode keluar 0. | Lulus |
| 9-4 | `npm run test:all` pada kode akhir | Kode keluar 0, tanpa peringatan metadata | Kode keluar 0. Unit: 7 berkas, 117 test lulus. Emulator: 2 berkas, 108 test lulus. Tidak ada `MetadataLookupWarning`. | Lulus |
| 9-5 | `npm run build` | Selesai tanpa kredensial | Kode keluar 0. | Lulus |

Isi `web/tests/emulator/firebase-admin.test.ts` (10 test):

- App memakai project dari `GOOGLE_CLOUD_PROJECT` (`demo-kost-umik-susi`),
  dibuat sekali lalu dipakai ulang.
- Tanpa kredensial Google (21.4): `GOOGLE_APPLICATION_CREDENTIALS` tidak ada,
  folder `CLOUDSDK_CONFIG` kosong, dan deteksi metadata server dimatikan.
- Firestore lewat Admin SDK (5.4): tulis, baca, ubah, dan hapus. Waktu dari
  `serverTimestamp()` terbaca sebagai `Timestamp`. Dokumen yang sama ditolak
  untuk klien tanpa login dan klien dengan claim `admin`.
- Authentication lewat Admin SDK (5.4): buat akun, pasang claim `admin`, baca
  kembali.
- Pengosongan: `clearFirestore()` menghapus dokumen termasuk subkoleksi;
  `clearAuth()` menghapus akun; test setelah test yang meninggalkan data
  mulai dalam keadaan kosong.

Test unit baru (ikut `npm test`):

- `structure.test.ts`: di kode aplikasi (`app`, `components`, `lib`,
  `instrumentation.ts`, `proxy.ts`, `next.config.ts`), hanya
  `lib/server/firebase.ts` yang mengimpor `firebase-admin` atau
  `@google-cloud/firestore` (1.6), ditambah test bentuk impor yang dikenali.
- `firebase-config.test.ts`: konfigurasi emulator memakai
  `fileParallelism: false`.

### Percobaan negatif

Dijalankan pada kode akhir; setiap perubahan sementara dikembalikan dari salinan.

| No | Percobaan | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 9-a | `npx vitest run --config vitest.emulator.config.mts` tanpa emulator | Gagal dengan pesan jelas | Kode keluar 1, "Emulator tests need the Firebase emulators. Missing: …". | Lulus |
| 9-b | Isi helper pengosongan dimatikan, lalu `firebase-admin.test.ts` lewat `emulators:exec` | Test "starts each test empty" gagal | Kode keluar 1; 1 gagal, 9 lulus; yang gagal tepat test itu. | Lulus |
| 9-c | `fileParallelism: false` dihapus dari `vitest.shared.ts` | Test konfigurasi gagal | Kode keluar 1; 1 gagal, 12 lulus. | Lulus |
| 9-d | Berkas sementara `lib/server/zz-probe.ts` yang mengimpor `firebase-admin/firestore` | Test 1.6 gagal dan menyebut berkasnya | Kode keluar 1; daftar yang didapat memuat `lib/server/zz-probe.ts`. Berkas dihapus. | Lulus |

### Catatan

- **`MetadataLookupWarning`** muncul di 9-1. Dilacak dengan
  `--trace-warnings`: klien gRPC Firestore (`google-gax` `createStub`, lalu
  `GoogleAuth.getUniverseDomain`) mencoba mendeteksi metadata server GCE
  karena tidak ada kredensial, dan gagal dengan `ETIMEDOUT, ENOTFOUND`.
  Peringatan tetap muncul saat `credential: applicationDefault()` dibuang
  sementara, jadi pilihan itu bukan penyebabnya. Test emulator kini memasang
  `METADATA_SERVER_DETECTION=none` (dikenali `gcp-metadata`) di
  `tests/emulator/setup.ts`. Peringatannya hilang dan durasi test emulator
  turun dari 17,1 menjadi 12,4 detik. Di Cloud Run deteksi itu tetap berjalan
  seperti biasa; variabel ini hanya dipasang di proses test.
- **`applicationDefault()` tanpa berkas kredensial** berjalan di emulator
  (butir **[belum terverifikasi]** di rencana task ini). Firestore dan
  Authentication emulator tidak meminta token.
- **`settings({ host })` tidak bisa mengalahkan `FIRESTORE_EMULATOR_HOST`.**
  Dibaca dari `@google-cloud/firestore` (`validateAndApplySettings`): variabel
  itu selalu didahulukan. Karena itu test "Firestore tidak terjangkau" di task
  11 dan 12 direncanakan mengubah variabel itu sementara saat instans dibuat.
- **`npm audit`** setelah `firebase-admin` dipasang: masih 5 temuan tingkat
  tinggi yang sama dengan task 8 (`@grpc/grpc-js` lewat `firebase`, dependensi
  pengembangan). `npm audit --omit=dev`: 0 temuan, jadi `firebase-admin` tidak
  membawa temuan ke dependensi produksi.
- **Peringatan Vite `configLoader: 'native'`** muncul di setiap jalan Vitest
  sejak susunan `vitest.shared.ts` di task 8 (impor tanpa ekstensi dan sintaks
  ESM di berkas yang dimuat sebagai CommonJS). Tidak tercatat di catatan task
  8. Tidak memengaruhi hasil; belum diubah.
- Data uji dikosongkan lewat endpoint REST emulator
  (`DELETE /emulator/v1/projects/{id}/databases/(default)/documents` dan
  `.../accounts`). Berkas test emulator berjalan satu per satu karena memakai
  emulator yang sama.

Kriteria yang disentuh task 9:

| Kriteria | Keadaan setelah task 9 |
| --- | --- |
| 1.6 | Bagian `firebase` terbukti (test statis 1.6, 9-d). Bagian `storage` di task 15. |
| 5.4 | Firestore dan Authentication terbukti di emulator. Cloud Storage lewat Admin SDK di task 15. |
| 21.4 | Sebagian. Tanpa kredensial Google: terbukti. Akun pengelola di emulator: task 24. Gemini tiruan: spec `model-service-chatbot`. |

## Task 10 — Skema Zod kamar (17 November 2026)

Paket baru: `zod` 4.6.7 (dependensi `web`). `npm audit --omit=dev`: 0 temuan.
Tidak ada emulator yang dibutuhkan test task ini; `npm run test:all` tetap
dijalankan karena aturan centang.

### Test otomatis

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 10-1 | `npx vitest run tests/room-schema.test.ts` (percobaan pertama) | Semua lulus | Kode keluar 0, 82 test lulus. | Lulus |
| 10-2 | `npm run lint` (percobaan pertama) | Tanpa pelanggaran | Kode keluar 0 dengan 6 peringatan `no-unused-vars` dari destructuring di test. Diganti helper `omit`. | Lulus, dengan peringatan |
| 10-3 | `npm run lint` setelah perbaikan | Tanpa pelanggaran dan peringatan | Kode keluar 0, tanpa peringatan. | Lulus |
| 10-4 | `npm run test:all` pada kode akhir | Kode keluar 0 | Kode keluar 0. Unit: 8 berkas, 199 test lulus. Emulator: 2 berkas, 108 test lulus. | Lulus |
| 10-5 | `npm run build` | Selesai | Kode keluar 0, tanpa peringatan. | Lulus |

Isi `web/tests/room-schema.test.ts` (82 test):

- Kode (6.2, 6.3): spasi tepi dibuang dan huruf dijadikan besar; 1 dan 20
  karakter diterima, 21 ditolak, panjang dihitung setelah dirapikan; ditolak:
  kosong, spasi saja, spasi di tengah, `_`, `/`, `rooms/B-01`, `.`, `#`,
  `É`, dan spasi tak terputus. Pesan menyebut karakter yang boleh.
- Kolom wajib (6.8): tanpa `roomType`, `houseLocation`, `hasAc`,
  `statusSource`, atau `dataSource` masing-masing ditolak dengan satu entri
  hanya untuk kolom itu; kamar hampir kosong menghasilkan lima entri dengan
  lima pesan berbeda; `roomType` berisi spasi saja ditolak; `facilities` wajib
  dikirim, boleh kosong, dan butir kosong ditolak pada `facilities.1`.
- Nilai pilihan (6.9): nilai asing dan huruf besar yang salah ditolak; semua
  nilai pada daftar diterima.
- Harga (6.7): negatif, pecahan, NaN, tak hingga, `2^53`, teks, boolean, dan
  array ditolak pada `monthlyPrice`; 0 dan bilangan bulat diterima.
- Harga dan verifikasi (6.10, 6.11): draf tanpa harga diterima; `verified`
  tanpa harga ditolak pada `monthlyPrice`; `verified` dengan harga 0 diterima.
- Tanpa nilai bawaan (6.12): `hasAc`, `statusSource`, dan `dataSource` yang
  tidak dikirim ditolak; harga yang tidak dikirim menjadi null, bukan angka;
  perubahan hanya memuat kolom yang dikirim; sumber skema tidak memakai
  `.default(`, `.prefault(`, atau `.catch(`.
- Field tetap dan tak dikenal: `status`, `verificationStatus`, `isActive`,
  `photos`, `createdAt`, dan field asing ditolak saat membuat kamar; `code`,
  `status`, `isActive`, `photos`, dan field waktu ditolak di perubahan;
  perubahan kosong ditolak.
- Batas panjang **[turunan]** T19.
- Pesan: setiap kolom kamar kosong mendapat pesan berbahasa Indonesia, tanpa
  kata bawaan Zod seperti "expected" atau "invalid".
- 6.20: harga contoh dari wawancara tidak muncul di skema, modul error, dan
  berkas test itu sendiri.

### Percobaan negatif

| No | Percobaan | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 10-a | Aturan harga `verified` di `checkVerifiedPrice` dimatikan | Test 6.10 gagal | Kode keluar 1; 1 gagal, 81 lulus: "rejects a verified room without a price, on the price field". | Lulus |
| 10-b | `hasAc` diberi `.default(false)` | Test nilai bawaan gagal | Kode keluar 1; 8 gagal, 74 lulus, termasuk "does not fill hasAc when it is missing" dan "uses no .default() in the schema source". | Lulus |

Berkas dikembalikan dari salinan dan dicocokkan dengan `cmp` setelah tiap
percobaan.

### Catatan

- Rincian **[turunan]** baru ditulis sebagai T19 di `design.md`, bagian
  "Rincian turunan".
- Skema hanya menerima harga sebagai angka. Form di spec `room-management`
  harus mengubah isian teks menjadi angka sebelum memanggil skema.
- Batas `lib/schemas` tidak mengimpor `lib/server` (1.7) sudah diuji di
  `lint-boundaries.test.ts` sejak task 4, dan tetap lulus.

Kriteria yang disentuh task 10, di tingkat skema. Bukti di tingkat repository
(penulisan ke Firestore) menyusul di task 11 dan 12:

| Kriteria | Keadaan setelah task 10 |
| --- | --- |
| 6.2, 6.3, 6.7, 6.8, 6.9 | Terbukti di skema. |
| 6.10, 6.11 | Terbukti di skema dan di `checkVerifiedPrice`. |
| 6.12 | Terbukti di skema. Repository di task 11. |
| 6.20 | Terbukti untuk berkas task ini. |

## Task 11 — Repository: buat kamar (17 dan 18 November 2026)

**Selesai 18 November 2026**, setelah keputusan pemilik repo tentang batas
waktu Firestore; lihat "Lanjutan 18 November 2026" di akhir bagian ini.
Catatan 17 November di bawah dibiarkan apa adanya.

Pada 17 November task ini **tidak dicentang**. Bagian `createRoom` terhadap emulator lulus,
tetapi kriteria 6.18 (Firestore tidak terjangkau) gagal: klien Firestore
mencoba ulang sampai sekitar 10 menit sebelum menyerah. Pekerjaan berhenti di
sini sesuai rencana yang disetujui ("berhenti dan melapor sebelum mengubah
design"). Berkas task ini (`web/lib/server/errors.ts`,
`web/lib/server/rooms.ts`, `web/tests/emulator/rooms-create.test.ts`,
`web/tests/emulator/rooms-unreachable.test.ts`) belum di-commit.

### Test otomatis

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 11-1 | `firebase emulators:exec --only auth,firestore,storage --project demo-kost-umik-susi "npx vitest run --config vitest.emulator.config.mts tests/emulator/rooms-create.test.ts tests/emulator/rooms-unreachable.test.ts"` | Semua lulus | Kode keluar 1. 13 lulus, 2 gagal. `rooms-create.test.ts`: 12 test lulus. `rooms-unreachable.test.ts`: 2 test gagal karena "Test timed out in 30000ms" (test kontrol pembacaan biasa ke port tertutup, dan `createRoom`); 1 lulus (masukan tidak sah tetap `VALIDATION_ERROR`). | Gagal |
| 11-2 | `npm test` dengan berkas task 11 di pohon kerja | Lulus | Kode keluar 0. 8 berkas, 199 test lulus. | Lulus |
| 11-3 | `npm run lint` dengan berkas task 11 | Tanpa pelanggaran | Kode keluar 0. | Lulus |

`npm run test:all` tidak dijalankan ulang setelah 11-1, karena test emulator
yang gagal itu ikut terkumpul dan hasilnya sudah diketahui dari 11-1.

Yang lulus di `rooms-create.test.ts` (12 test):

- 6.1 dan 5.7: dokumen `rooms/B-01` memuat isi kamar, `status`
  `unconfirmed`, `verificationStatus` `draft`, `isActive` benar, `photos`
  kosong, dan tiga field waktu bertipe `Timestamp` yang sama persis, dalam
  rentang jam laptop (emulator berjalan di laptop yang sama).
- 6.2: `"  b-02 "` disimpan sebagai `B-02`.
- 6.11, 6.12: draf tanpa harga tersimpan dengan `monthlyPrice` null.
- 5.7: `createdAt` dan `status` dari pemanggil ditolak `VALIDATION_ERROR`,
  tanpa dokumen tertulis.
- 6.4: kode `b-01` setelah `B-01` ada menghasilkan `DUPLICATE_ROOM_CODE`
  dengan pesan "Kode kamar B-01 sudah dipakai. Pakai kode lain.", dan dokumen
  pertama tidak berubah.
- 6.5: sepuluh permintaan bersamaan dengan lima variasi penulisan `C-07`:
  tepat satu berhasil, sembilan `DUPLICATE_ROOM_CODE`, satu dokumen.
- 6.6: dua kamar bertipe `Standar` dengan kode berbeda diterima.
- 6.19: empat masukan tidak sah ditolak `VALIDATION_ERROR` dengan kolom yang
  tepat, tanpa dokumen tertulis; kode `B-01/notes/x` tidak menulis path
  `rooms/B-01/notes/x`.

### Pengukuran Firestore tidak terjangkau

Skrip Node terpisah (`firebase-admin` 14.5.1 dari `web/node_modules`) ke port
127.0.0.1 yang tertutup, tanpa emulator dan tanpa jaringan luar, dengan
`METADATA_SERVER_DETECTION=none`, dibatasi `timeout 590`:

| No | Operasi | Hasil aktual |
| --- | --- | --- |
| 11-m1 | `doc().get()` | Ditolak gRPC 14 `UNAVAILABLE` ("connect ECONNREFUSED") setelah 45,1 detik. |
| 11-m2 | `doc().create()` | Belum selesai setelah lebih dari 545 detik; skrip dihentikan batas 590 detik. |
| 11-m3 | `runTransaction` | Tidak sempat diukur karena 11-m2 belum selesai. |

Penyebabnya dibaca dari
`@google-cloud/firestore-api/build/src/v1/firestore_client_config.json`:
`Commit` mencoba ulang `RESOURCE_EXHAUSTED` dan `UNAVAILABLE` dengan
`total_timeout_millis` 600000 (10 menit) dan batas per percobaan 60 detik.
`GetDocument` dan `BeginTransaction` memakai batas total yang sama. Di atas
itu, `Firestore._retry` mencoba sampai 5 kali (`MAX_REQUEST_RETRIES`).

### Yang perlu diputuskan

Tanpa batas waktu sendiri, aksi buat kamar bisa menggantung sampai sekitar 10
menit saat Firestore tidak terjangkau. Batas permintaan bawaan Cloud Run 300
detik **[belum terverifikasi]**, jadi permintaan bisa diputus Cloud Run lebih
dulu, bukan dijawab `SERVICE_UNAVAILABLE`. 6.18 menuntut kegagalan
`SERVICE_UNAVAILABLE`. Design belum menetapkan batas waktu untuk Firestore;
batas waktu di `CLAUDE.md` bagian 11 hanya untuk `kost-ml` dan Gemini.
Keputusan yang dibutuhkan, dicatat di `docs/STATUS.md`: berapa batas waktu
panggilan Firestore, dan dengan cara apa.

### Lanjutan 18 November 2026

Keputusan pemilik repo (18 November 2026) diterapkan lebih dulu di
`requirements.md` (6.1, 6.4, 6.5, 6.18, 6.21 sampai 6.24, 7.12; bagian
"Perubahan 18 November 2026"), `design.md` (modul `firestore-call`, field
`createRequestId`, T20, catatan risiko), dan `docs/keputusan.md`, commit
`233d416`:

- setiap panggilan Firestore di repository dibungkus batas waktu sendiri:
  baca 10 detik, tulis 15 detik **[turunan]**; pengaturan percobaan ulang
  pustaka tidak diubah;
- simpan kamar baru aman diulang lewat ID permintaan UUID versi 4 yang
  disimpan sebagai `createRequestId`.

Berkas baru dan berubah: `web/lib/server/firestore-call.ts`,
`web/lib/server/rooms.ts`, `web/lib/server/errors.ts` (pesan kini "Layanan
data sedang tidak bisa dihubungi. Coba lagi beberapa saat lagi."),
`web/lib/schemas/room.ts` (`requestId` wajib), dan test di bawah.

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 11-4 | `npx vitest run tests/room-schema.test.ts` | Lulus, termasuk test `requestId` | Kode keluar 0, 93 test lulus. | Lulus |
| 11-5 | `npx vitest run tests/firestore-call.test.ts` | Lulus | Kode keluar 0, 17 test lulus. | Lulus |
| 11-6 | `npm run test:all` (percobaan pertama setelah keputusan) | Kode keluar 0 | Kode keluar 0. Unit: 9 berkas, 227 test lulus. Emulator: 4 berkas, 129 test lulus. | Lulus |
| 11-7 | `rooms-unreachable.test.ts` dan `rooms-create.test.ts` lewat `emulators:exec` dengan `--reporter=verbose` | Durasi batas waktu terlihat | Kode keluar 0, 21 test lulus. "firestoreRead against a closed port failed after 10.0 s"; "createRoom against a closed port failed after 15.0 s". | Lulus |
| 11-8 | `npm run lint` | Tanpa pelanggaran | Kode keluar 0, tanpa peringatan. | Lulus |
| 11-9 | `npm run build` | Selesai | Kode keluar 0, tanpa peringatan. | Lulus |
| 11-10 | `npm run test:all` sesudah 11-8 dan 11-9 | Kode keluar 0 | **Tidak sah.** Kode keluar 1: unit 227 lulus; emulator 1 gagal, 128 lulus. Yang gagal: batas atas durasi di `rooms-unreachable.test.ts`, "expected 7178.595 to be less than 20". Laptop masuk standby di tengah jalan: event Kernel-Power 506 dan 507 di log System antara pukul 10.55 dan 14.20, sedangkan test emulator dimulai 10.55.08; durasi total tercatat 12347,69 detik. Dijalankan ulang di 11-11. | Tidak sah |
| 11-11 | `npm run test:all`, dijalankan ulang | Kode keluar 0 | Kode keluar 0. Unit: 9 berkas, 227 test lulus (15,7 detik). Emulator: 4 berkas, 129 test lulus (59,6 detik). | Lulus |
| 11-12 | `npm audit --omit=dev` | 0 temuan | 0 temuan. | Lulus |

Isi test baru dan yang diubah:

- `tests/firestore-call.test.ts` (unit, fake timer, 17 test): konstanta 10000
  dan 15000 ms. Untuk baca dan tulis: masih menunggu 1 ms sebelum batas;
  gagal `SERVICE_UNAVAILABLE` tepat di batas; hasil diteruskan tanpa timer
  tersisa; gRPC 14 dan 4 menjadi `SERVICE_UNAVAILABLE`; error lain, termasuk
  `ALREADY_EXISTS`, diteruskan sebagai objek yang sama; hasil yang datang
  setelah batas tidak dilaporkan berhasil. Ditambah pemeriksaan sumber bahwa
  setiap operasi Firestore di `rooms.ts` berada di dalam pembungkus dan
  `set()` tidak dipakai. Pemeriksaan sumber itu sederhana: ia hanya melihat
  80 karakter sebelum tiap operasi.
- `tests/emulator/rooms-create.test.ts` (18 test). Tiga keadaan yang diminta:
  simpan normal menyimpan `createRequestId`; simpan ulang dengan ID sama
  setelah simpan pertama berhasil menjawab berhasil, dengan satu dokumen dan
  isi yang tidak berubah, juga bila isi yang dikirim berbeda; kode sama dengan
  ID berbeda menghasilkan `DUPLICATE_ROOM_CODE` dan kamar lama tidak berubah.
  Tambahan: kamar lama tanpa `createRequestId` menghasilkan
  `DUPLICATE_ROOM_CODE`; dua simpan bersamaan dengan ID sama keduanya berhasil
  dengan satu dokumen; sepuluh permintaan bersamaan dengan ID berbeda
  menghasilkan tepat satu berhasil, dan dokumen yang tersimpan milik
  permintaan yang dijawab berhasil; `requestId` hilang atau bukan UUID ditolak.
- `tests/emulator/rooms-unreachable.test.ts` (3 test): `firestoreRead` ke port
  tertutup gagal `SERVICE_UNAVAILABLE` setelah 10 sampai 15 detik, sementara
  emulator tetap menjawab; `createRoom` gagal `SERVICE_UNAVAILABLE` setelah 15
  sampai 20 detik tanpa dokumen tertulis; masukan tidak sah tetap
  `VALIDATION_ERROR`.
- `tests/room-schema.test.ts` (task 10) disesuaikan: data contoh memuat UUID
  versi 4; test baru untuk `requestId` hilang, kosong, bukan UUID, UUID tanpa
  tanda hubung, UUID versi 1 dan 7, UUID nol, serta `requestId` dan
  `createRequestId` di perubahan.

Percobaan negatif, dijalankan pada kode akhir dan dikembalikan dari salinan
(dicocokkan dengan `cmp`):

| No | Percobaan | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 11-a1 | `firestoreWrite` di `createRoom` diganti, percobaan pertama | Test unreachable gagal | **Tidak sah.** Pengganti yang saya tulis salah sintaks ("Parenthesized expressions may not have a trailing comma"), sehingga berkas test gagal dimuat dan tidak ada test yang berjalan. | Tidak sah |
| 11-a2 | `firestoreWrite` diganti panggilan langsung tanpa batas waktu | Test unreachable gagal | Kode keluar 1; 1 gagal, 2 lulus: test `createRoom` "Test timed out in 30000ms". | Lulus |
| 11-b | Pemeriksaan ID sama dibuang (selalu `DUPLICATE_ROOM_CODE`) | Test simpan ulang gagal | Kode keluar 1; 3 gagal, 15 lulus: ketiga test 6.22. | Lulus |
| 11-c | Kode yang sudah ada selalu dijawab berhasil | Test ID berbeda gagal | Kode keluar 1; 3 gagal, 15 lulus: ID berbeda, kamar lama tanpa ID, dan sepuluh permintaan bersamaan. | Lulus |

Peringatan Vite `configLoader: native`. Keputusan pemilik repo: diperbaiki
hanya bila cukup satu pengaturan yang terdokumentasi. **Tidak diperbaiki.**
Vite 8.3.8 menyebut dua ketidakcocokan: impor `./vitest.shared` tanpa ekstensi,
dan sintaks ESM di berkas yang dimuat sebagai CommonJS. Yang pertama butuh
impor `./vitest.shared.ts` ditambah `allowImportingTsExtensions` di
`tsconfig.json`. Yang kedua butuh `"type": "module"` di `web/package.json`,
atau berganti ke `.mts`, yang kembali ditolak pemeriksaan jenis Next.js
(TS5097, task 8). Satu-satunya pengaturan tunggal yang disebut peringatan itu,
`VITE_CONFIG_NATIVE_IGNORE_WARNING=true`, hanya menyembunyikan peringatan,
jadi tidak dipakai.

Kriteria yang disentuh task 11:

| Kriteria | Keadaan setelah task 11 |
| --- | --- |
| 5.7 | Terbukti untuk pembuatan kamar: tiga field waktu dari satu waktu server, dan field waktu dari pemanggil ditolak. |
| 6.1, 6.4, 6.5, 6.6 | Terbukti di emulator. |
| 6.18, 6.21 | Terbukti untuk `createRoom` dan `firestoreRead` di emulator dengan port tertutup, dan untuk kedua pembungkus di test unit. Fungsi repository lain menyusul di task masing-masing. Angka batas waktu belum diukur di Cloud Run. |
| 6.19 | Terbukti untuk pembuatan kamar. |
| 6.22, 6.23 | Terbukti di emulator dan di skema. |
| 6.24 | Kriteria layar `room-management`; form belum ada. |
| 7.12 | Belum; test bentuk publik di task 13. |

## Task 12 — Repository: ubah data kamar dan verifikasi (18 November 2026)

Berkas: `web/lib/server/rooms.ts` (`updateRoom`, `roomNotFoundMessage`),
`web/tests/emulator/rooms-update.test.ts` (baru),
`web/tests/emulator/rooms-unreachable.test.ts` (satu kasus `updateRoom`),
`web/tests/firestore-call.test.ts` (pemeriksaan statis disesuaikan, lihat
"Catatan").

### Test otomatis

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 12-1 | `npm run test:all`, jalan pertama | Lulus | Kode keluar 1. `npm test`: 1 gagal, 226 lulus. Test statis 6.21 menolak `transaction.get` dan `transaction.update`, karena keduanya lebih dari 80 karakter dari `firestoreWrite(`. Lihat "Catatan". | Gagal |
| 12-2 | `npm run test:all`, setelah test statis disesuaikan | Lulus | Kode keluar 1. Unit 227 lulus; emulator 1 gagal, 142 lulus. Test saya terlalu sempit: patch yang hanya berisi field terlarang juga dilaporkan skema task 10 sebagai "belum ada kolom yang diubah" pada `input`. Harapan test diubah menjadi `toContainEqual`; skema tidak diubah. | Gagal |
| 12-3 | `npm run test:all` | Lulus | Kode keluar 0. Unit 9 berkas, 227 test; emulator 5 berkas, 143 test (sebelumnya 129). | Lulus |
| 12-4 | `firebase emulators:exec ... "vitest run ... rooms-unreachable.test.ts rooms-update.test.ts --reporter=verbose"` | Semua lulus; `updateRoom` ke port tertutup gagal di batas waktu tulis | 17 lulus. `updateRoom` ke port tertutup gagal `SERVICE_UNAVAILABLE` setelah 15 040 ms. | Lulus |
| 12-5 | `npx eslint .` dan `npx tsc --noEmit` | Tanpa pelanggaran | Kode keluar 0. Empat peringatan variabel tak terpakai di test baru diperbaiki sebelum 12-3. | Lulus |

Yang dibuktikan `rooms-update.test.ts` (13 test):

- 6.10: `verified` tanpa harga ditolak `VALIDATION_ERROR` pada
  `monthlyPrice`, dan dokumen tidak berubah. Menghapus harga kamar
  `verified` juga ditolak. Harga dan `verified` dalam satu patch diterima.
- 6.11: draf tanpa harga diterima; `verified` kembali ke `draft` diterima.
- 6.14: `updatedAt` maju, sedangkan `statusUpdatedAt` dan `createdAt` sama
  persis. Field yang tidak dikirim tidak berubah.
- 6.17: kode `C-99` dijawab `NOT_FOUND` dengan pesan "Kamar dengan kode C-99
  tidak ditemukan.", dan koleksi tetap kosong. Kode yang bentuknya tidak
  mungkin ada (kosong, berspasi, 21 karakter, angka, null) juga `NOT_FOUND`,
  tanpa panggilan Firestore. `" b-02 "` menemukan `B-02`.
- 6.19: `status`, `code`, `createRequestId`, `statusUpdatedAt`, `isActive`,
  `photos`, dan field tak dikenal ditolak skema yang sama dengan form.
  Patch kosong, harga negatif, tipe kosong, dan masukan bukan objek ditolak.

### Percobaan negatif

| No | Percobaan | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 12-a | `updateRoom` sengaja ikut menulis `statusUpdatedAt` | Test 6.14 gagal | 2 gagal, 11 lulus: "moves updatedAt forward and leaves statusUpdatedAt and createdAt alone" dan "changes only the fields sent". Kode dikembalikan, lalu 12-3 dijalankan. | Lulus |

### Catatan

- Test statis 6.21 dari task 11 hanya menerima panggilan Firestore yang
  berjarak paling jauh 80 karakter dari `firestoreRead(` atau
  `firestoreWrite(`. Panggilan pada objek `transaction` kini diterima hanya
  bila berada di dalam `runTransaction(`, yang sendiri harus lolos pemeriksaan
  yang sama, dan sebelum fungsi pemegangnya berakhir.
- `AppError` yang dilempar di dalam transaksi (`NOT_FOUND`,
  `VALIDATION_ERROR`) diteruskan apa adanya oleh `firestoreWrite`.
- Ubah dengan patch yang sama aman diulang, karena hasilnya sama.

| Kriteria | Keadaan setelah task 12 |
| --- | --- |
| 6.10, 6.11, 6.14, 6.17, 6.19 | Terbukti di emulator untuk ubah data kamar. |
| 6.21 | Terbukti juga untuk `updateRoom`. |

## Task 13 — Fungsi baca publik (18 November 2026)

Berkas:
- `web/lib/server/rooms.ts`: `getPublicRoom`, `listPublicRooms`, tipe `PublicRoom`.
- `web/tests/emulator/rooms-public.test.ts` (baru).
- `web/tests/emulator/rooms-unreachable.test.ts`: dua kasus baca publik.
- `design.md`, bagian "Bentuk publik kamar": `statusUpdatedAt` sebagai string ISO 8601 UTC, dan daftar diurutkan menurut kode. Keduanya **[turunan]**.

### Test otomatis

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 13-1 | `npm run test:all` | Lulus | Kode keluar 0. Unit 9 berkas, 227 test. Emulator 6 berkas, 155 test (sebelumnya 143). | Lulus |
| 13-2 | `firebase emulators:exec ... "vitest run ... rooms-unreachable.test.ts --reporter=verbose"` | Baca publik ke port tertutup gagal di batas waktu baca | 6 lulus. `getPublicRoom` gagal `SERVICE_UNAVAILABLE` setelah 10 016 ms, `listPublicRooms` setelah 10 020 ms. | Lulus |
| 13-3 | `npx eslint .` dan `npx tsc --noEmit` | Tanpa pelanggaran | Kode keluar 0. | Lulus |
| 13-4 | `npm run test:all`, setelah percobaan negatif dikembalikan | Lulus | Kode keluar 0. Unit 227, emulator 155. | Lulus |

Yang dibuktikan `rooms-public.test.ts` (10 test):

- **7.1:** dari empat kamar (publik, draf, `verified` tetapi tidak aktif, draf tanpa harga), hanya kamar publik yang terdaftar.
- **7.3:** kode tidak dikenal, draf, kamar tidak aktif, teks yang bukan kode, dan `undefined` semuanya menghasilkan `null` yang sama. `" a-01 "` menemukan `A-01`.
- **7.2:** kunci objek sama persis dengan daftar izin di design, walaupun dokumen memuat field tambahan `secretNote`, dan foto memuat `createdAt` serta field lain. Foto hanya membawa `id`, `altText`, `width`, dan `height`. `getPublicRoom` dan `listPublicRooms` memberi objek yang sama.
- **7.12:** `createRequestId` ada di dokumen, tetapi tidak ada di objek publik, termasuk di bentuk JSON-nya.
- **7.4:** kamar `unconfirmed` tetap `unconfirmed`.
- **7.5:** empat kombinasi `dataSource` dan `statusSource` menghasilkan `isDataSimulated` dan `isStatusSimulated` yang benar dan terpisah.
- **7.6:** koleksi kosong, dan koleksi yang hanya berisi draf atau kamar tidak aktif, keduanya menghasilkan `[]`.
- Daftar diurutkan menurut kode: A-09, A-10, B-01, C-02.

### Percobaan negatif

| No | Percobaan | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 13-a | Penyaringan `verificationStatus === "verified"` dihapus | Test 7.1 gagal | 3 gagal, 7 lulus: test 7.1, test "null yang sama" (7.3), dan test daftar kosong saat semua kamar draf atau tidak aktif. Kode dikembalikan, lalu 13-4 dijalankan. | Lulus |

### Catatan

- Fungsi baca publik tidak memvalidasi isi dokumen. Dokumen hanya ditulis repository, yang selalu memvalidasi. Field yang hilang tidak diisi nilai bawaan, kecuali `name`, `monthlyPrice`, dan `altText` (null), serta `facilities` dan `photos` (daftar kosong).
- Field `statusUpdatedAt` yang bukan `Timestamp` menjadi `null`.

| Kriteria | Keadaan setelah task 13 |
| --- | --- |
| 7.1 sampai 7.6, 7.12 | Terbukti di emulator. |
| 7.8, 6.21 | Terbukti untuk `getPublicRoom` dan `listPublicRooms` di emulator dengan port tertutup. |

## Task 14 — Modul `site` (18 November 2026)

Berkas: `web/lib/server/site.ts` (`KOST_NAME`, `getSiteInfo`) dan
`web/tests/site.test.ts` (baru). Nilai di test palsu; tidak ada alamat, titik
peta, atau nomor WhatsApp sungguhan.

### Test otomatis

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 14-1 | `npx vitest run tests/site.test.ts` | Lulus | 6 lulus. | Lulus |
| 14-2 | `npx eslint .` dan `npx tsc --noEmit` | Tanpa pelanggaran | Kode keluar 0. | Lulus |
| 14-3 | `npm run test:all` | Lulus | Kode keluar 0. Unit 10 berkas, 233 test (sebelumnya 227). Emulator 6 berkas, 155 test. | Lulus |

Yang dibuktikan:

- **18.11:**
  - nama kost tetap "Kost Umik Susi" walaupun `KOST_NAME`, `SITE_NAME`, `KOST_SITE_NAME`, dan `NEXT_PUBLIC_KOST_NAME` dipasang;
  - sumber `site.ts` tidak memuat `process.env` atau `import.meta.env`.
- Alamat, titik peta, dan nomor WhatsApp mengikuti `getConfig()`, yang dibaca ulang setiap kali dipanggil.
- Titik peta hanya terisi bila kedua koordinat ada **[turunan]**. Tanpa WhatsApp, nilainya `null`.

### Percobaan negatif

| No | Percobaan | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 14-a | Nama dibaca dari `process.env.KOST_NAME ?? KOST_NAME` | Test 18.11 gagal | 2 gagal, 4 lulus: test env dan test sumber. Berkas dikembalikan dari salinan, lalu 14-3 dijalankan. | Lulus |

| Kriteria | Keadaan setelah task 14 |
| --- | --- |
| 18.11 | Sumber nama terbukti. Pemakaian untuk judul halaman diuji di task 19; untuk `site.name` ke `kost-ml`, di spec `model-service-chatbot`. |

## Task 15 — Adaptor `storage` (18 November 2026)

Berkas:
- `web/lib/server/firebase.ts`: `getAdminStorage`.
- `web/lib/server/storage.ts` (baru): `saveObject`, `deleteObject`, `openObjectStream`.
- `web/tests/emulator/storage.test.ts` (baru).
- `web/tests/structure.test.ts`: dua test 1.6.

### Test otomatis

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 15-1 | `firebase emulators:exec ... "vitest run ... storage.test.ts --reporter=verbose"`, enam test pertama | Lulus | 6 lulus. Admin SDK mengikuti `FIREBASE_STORAGE_EMULATOR_HOST`, dan emulator menerima bucket `demo-kost-umik-susi-photos` tanpa dibuat lebih dulu. | Lulus |
| 15-2 | Sama, setelah test "writes to the Storage emulator" ditambah, percobaan pertama | Lulus | **Tidak sah.** Penambahan lewat `node -e` di shell gagal di tanda kutip dan meninggalkan salinan test yang rusak sintaksnya, sehingga berkas gagal dimuat ("no tests"). Salinan rusak dihapus. | Tidak sah |
| 15-3 | Sama, setelah perbaikan | Lulus | 7 lulus. Objek yang disimpan terbaca lewat JSON API emulator (`/storage/v1/b/<bucket>/o/<path>`, token admin emulator `owner`) dengan nama, bucket, dan `contentType` yang sama. | Lulus |
| 15-4 | `npx eslint .` dan `npx tsc --noEmit` | Tanpa pelanggaran | Kode keluar 0. | Lulus |
| 15-5 | `npm run test:all` | Lulus | Kode keluar 0. Unit 10 berkas, 235 test (sebelumnya 233). Emulator 7 berkas, 162 test (sebelumnya 155). | Lulus |

Yang dibuktikan:

- **5.4:**
  - simpan lalu baca mengembalikan byte, `contentType`, dan ukuran yang sama;
  - simpan ulang di path yang sama menggantikan isinya;
  - setelah dihapus, `openObjectStream` mengembalikan `null`;
  - objek yang tidak pernah ada juga `null`;
  - menghapus objek yang sudah tidak ada tidak gagal **[turunan]**.
- **1.6:**
  - `getAdminStorage` hanya dipakai `lib/server/storage.ts`, selain definisinya di `firebase.ts`;
  - tidak ada kode aplikasi yang mengimpor `@google-cloud/storage` langsung;
  - `firebase.ts` tetap satu-satunya pengimpor Admin SDK (test yang sudah ada).

### Percobaan negatif

| No | Percobaan | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 15-a | `openObjectStream` tidak lagi mengubah 404 menjadi `null` | Test "objek tidak ada" gagal | 2 gagal, 5 lulus: "gives null for an object that never existed" dan "deletes an object, after which it cannot be opened". Berkas dikembalikan dari salinan, lalu 15-5 dijalankan. | Lulus |

### Catatan

- Panggilan Storage tidak diberi batas waktu sendiri. Requirements tidak memintanya; 6.21 hanya untuk Firestore. Pengaturan percobaan ulang pustaka dipakai apa adanya. Bila unggah atau route foto (task 16 dan 17) butuh batas waktu, requirements diubah lebih dulu.
- Test memakai path objek acak per test, jadi emulator Storage tidak dikosongkan di antara test.

| Kriteria | Keadaan setelah task 15 |
| --- | --- |
| 1.6 | Terbukti untuk bucket. Bagian Admin SDK sudah terbukti di task 9. |
| 5.4 | Terbukti untuk Cloud Storage di emulator. Bagian Firestore sudah terbukti di task 9 dan 11. |

## Batas waktu Cloud Storage, kriteria 5.9 (18 November 2026)

Keputusan pemilik repo setelah task 15: baca 10 detik, tulis 30 detik, **[turunan]** T21. Batas waktu tercapai atau Storage gagal menjadi `UPSTREAM_ERROR`. Dicatat di `requirements.md` (5.9), `design.md`, dan `docs/keputusan.md` (commit `545077d`).

Berkas:
- `web/lib/server/deadline.ts` (baru): `withDeadline`, diambil dari `firestore-call.ts` tanpa mengubah perilakunya.
- `web/lib/server/firestore-call.ts`: memakai `withDeadline`.
- `web/lib/server/errors.ts`: `STORAGE_UNAVAILABLE_MESSAGE`.
- `web/lib/server/storage.ts`: konstanta batas waktu dan pembungkus baca serta tulis.
- `web/tests/storage-deadline.test.ts` (baru, unit).
- `web/tests/emulator/storage-unreachable.test.ts` (baru).

### Test otomatis

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| S-1 | `npx vitest run tests/firestore-call.test.ts` setelah refaktor | Lulus tanpa perubahan test | 17 lulus. | Lulus |
| S-2 | `npx vitest run tests/storage-deadline.test.ts` | Lulus | 11 lulus. | Lulus |
| S-3 | `firebase emulators:exec ... "vitest run ... storage-unreachable.test.ts --reporter=verbose"`, jalan pertama | Lulus | 1 lulus, 3 gagal ("expected 'fulfilled' to be 'rejected'"). **Test saya salah sasaran:** klien `@google-cloud/storage` mengambil alamat JSON API dari `STORAGE_EMULATOR_HOST` saat dibuat (`storage.js` baris 463, mendahului `apiEndpoint`), jadi permintaan baca dan hapus sampai ke emulator sungguhan. Hanya unggahan yang memakai `apiEndpoint`. Variabel itu kini dilepas hanya selama klien test dibuat. | Gagal |
| S-4 | Sama, setelah perbaikan | Lulus | 4 lulus. Ke server yang menerima koneksi tetapi tidak menjawab: `openObjectStream` gagal `UPSTREAM_ERROR` setelah 10 031 ms, `saveObject` setelah 30 013 ms, `deleteObject` setelah 30 007 ms. Ke port tertutup: `openObjectStream` gagal `UPSTREAM_ERROR` setelah 10 004 ms, bukan `null`; pustaka terus mencoba ulang sampai batas waktu. | Lulus |
| S-5 | `npx eslint .`, `npx tsc --noEmit` | Tanpa pelanggaran | Kode keluar 0. | Lulus |
| S-6 | `npm run test:all` | Lulus | Kode keluar 0. Unit 11 berkas, 246 test (sebelumnya 235). Emulator 8 berkas, 166 test (sebelumnya 162). | Lulus |

### Percobaan negatif

| No | Percobaan | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| S-a | `saveObject` tanpa `storageWrite` | Test batas waktu tulis gagal | 1 gagal ("Test timed out in 45000ms"), 3 dilewati karena `-t saveObject`. Kode dikembalikan, lalu S-6 dijalankan. | Lulus |

### Catatan

- Aliran isi setelah objek dibuka tidak dibatasi waktu, karena status jawaban sudah terkirim (`design.md`, baris modul `storage`).
- Server penerima tanpa jawaban di test hanya mendengarkan `127.0.0.1` di port acak, dan ditutup setelah test.

| Kriteria | Keadaan |
| --- | --- |
| 5.9 | Terbukti di test unit (fake timers) dan di emulator: tidak menjawab, dan port tertutup. Angka belum diukur di Cloud Run. |
| 6.21 | Tetap terbukti; pembungkus Firestore kini memakai `withDeadline` bersama. |

`sharp` sebagai dependensi langsung (commit `087b7f6`):
- `npm install --save-exact sharp@0.35.5` di `web`. `package.json` memuat `"sharp": "0.35.5"`. Di lockfile hanya penanda `optional` / `devOptional` pada `sharp`, `@img/colour`, dan `detect-libc` yang hilang; tidak ada versi yang berubah.
- `npm ls sharp`: `sharp@0.35.5` langsung, dan `sharp@0.35.5 deduped` di bawah `next@16.4.6`. `find node_modules -path "*/sharp/package.json"` hanya menemukan `node_modules/sharp/package.json`. Glob dari alat Claude tidak menemukan apa pun, kemungkinan karena alat itu melewati `node_modules`; yang dipakai sebagai bukti adalah `find`.
- `require('sharp').versions`: sharp 0.35.5, libvips 8.18.7.
- `npm audit`: 21 kerentanan tingkat tinggi, semuanya di rantai alat pengembangan (`vite`, `vitest`, `picomatch`, `tinyglobby`, `typescript-eslint`, `eslint-import-resolver-typescript`). `npm audit --omit=dev`: 0 kerentanan. Tidak diperbaiki di sini, karena `npm audit fix` mengubah dependensi lain.
- Saat membandingkan audit sebelum dan sesudah, saya menjalankan `git stash` lalu `git stash pop`. Setelahnya index git kosong: semua berkas tercatat terhapus di index dan tidak terlacak di disk, sedangkan isi berkas di disk utuh. Diperbaiki dengan `git reset` tanpa `--hard`, yang hanya membangun ulang index dari HEAD; sesudahnya `git status` hanya menunjukkan `package.json` dan `package-lock.json`. Penyebabnya **[belum terverifikasi]**.
- `npm run test:all`: kode keluar 0, unit 246, emulator 166.

## Task 16 — Modul `photos`: validasi dan olah foto (18 November 2026)

Berkas: `web/lib/server/photos.ts` dan `web/tests/photos.test.ts` (baru). Semua foto di test dibuat dengan `sharp` di test itu; tidak ada foto nyata, dan posisi GPS-nya buatan.

### Test otomatis

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 16-1 | `npx vitest run tests/photos.test.ts` | Lulus | 13 lulus. | Lulus |
| 16-2 | `npx eslint .` dan `npx tsc --noEmit` | Tanpa pelanggaran | Kode keluar 0. | Lulus |
| 16-3 | `npm run test:all` | Lulus | Kode keluar 0. Unit 12 berkas, 259 test (sebelumnya 246). Emulator 8 berkas, 166 test. | Lulus |

Yang dibuktikan:

- **11.10, ukuran turunan:**
  - JPEG 2000×1500 menghasilkan `thumb.webp` 480×360, `large.webp` 1280×960, dan `og.jpg` 1200×630 (JPEG). Ukuran yang dikembalikan sama dengan turunan besar.
  - PNG 300×200 tidak diperbesar untuk thumb dan large, tetapi `og.jpg` tetap 1200×630.
  - JPEG, PNG, dan WebP diterima.
- **11.10, EXIF dan GPS:**
  - Foto uji memuat EXIF kamera (`Make` "UjiKamera") dan posisi GPS buatan di IFD3; `metadata().exif` masukan terbukti ada.
  - Ketiga turunan tidak punya `exif` maupun `orientation`, dan byte-nya tidak memuat `Exif\0\0`, potongan `EXIF`, atau nama kamera.
- **11.10, orientasi:** JPEG 400×200 dengan orientasi 6 menjadi 200×400, tanpa tag orientasi.
- **11.3 dan 11.4** (pemeriksaan isi; route unggah menyusul):
  - Lebih dari 5 MB ditolak `PAYLOAD_TOO_LARGE` sebelum format diperiksa, dengan pesan yang menyebut 5 MB. Tepat 5 MB lolos pemeriksaan ukuran.
  - Teks, PDF, GIF, dan berkas kosong ditolak `UNSUPPORTED_MEDIA_TYPE` dengan pesan yang menyebut JPEG, PNG, dan WebP.
  - Berkas rusak yang hanya diawali tanda JPEG juga ditolak, dengan pesan yang sama **[turunan]**.
- **11.11:**
  - hasilnya tepat tiga `Buffer`;
  - `photos.ts` tidak mengimpor `fs`, dan tidak memuat `tmpdir`, `toFile(`, atau `writeFile`;
  - berkas asli tidak dikembalikan.

### Percobaan negatif

| No | Percobaan | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 16-a | `autoOrient` dilepas | Test orientasi gagal | 1 gagal, 12 lulus: test orientasi. | Lulus |
| 16-b | `.keepMetadata()` ditambahkan | Test EXIF gagal | 2 gagal, 11 lulus: test EXIF dan GPS, serta test orientasi (tag orientasi ikut tersimpan). Kode dikembalikan, lalu 16-3 dijalankan. | Lulus |

### Catatan

- Kualitas WebP dan JPEG memakai bawaan `sharp`; tidak ada angka baru.
- Batas piksel masukan memakai bawaan `sharp` (268 402 689 piksel). Apakah 1 GiB memori cukup tetap kriteria 11.21 **[nyata]**.
- Turunan belum disimpan ke bucket di task ini. Penyimpanan dan entri foto ada di route unggah (spec `room-management`) dan skrip kamar contoh (task 21).

| Kriteria | Keadaan setelah task 16 |
| --- | --- |
| 11.10 | Terbukti untuk olah foto: orientasi, EXIF dan GPS dibuang, dan tiga ukuran turunan. Bagian "disimpan ke bucket" menyusul di unggah dan task 21. |
| 11.11 | Terbukti untuk modul `photos`. |

## Task 17 — Route `/foto/...` untuk kamar publik (18 November 2026)

Berkas:
- `web/app/foto/[...path]/route.ts` (baru).
- `web/lib/server/http.ts` (baru): `errorResponse` dengan bentuk kontrak 1.3.
- `web/lib/server/photos.ts`: `PHOTO_NOT_FOUND_MESSAGE` dan `PUBLIC_PHOTO_CACHE_CONTROL`, dipindah dari `route.ts`, karena Next.js hanya menerima ekspor tertentu di berkas route.
- `web/tests/emulator/photo-route.test.ts` dan `web/tests/emulator/photo-route-unreachable.test.ts` (baru).

### Test otomatis

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 17-1 | `firebase emulators:exec ... "vitest run ... photo-route.test.ts photo-route-unreachable.test.ts --reporter=verbose"` | Lulus | 12 lulus. Dengan Firestore ke port tertutup, route menjawab 503 setelah 10 196 ms. | Lulus |
| 17-2 | `npx eslint .` dan `npx tsc --noEmit` | Tanpa pelanggaran | Kode keluar 0. | Lulus |
| 17-3 | `npm run test:all` | Lulus | Kode keluar 0. Unit 12 berkas, 259 test. Emulator 10 berkas, 179 test (sebelumnya 166). | Lulus |
| 17-4 | `npm run build` | Build sukses; route diterima Next.js | Kode keluar 0. `/foto/[...path]` tercatat sebagai `ƒ (Dynamic)`. | Lulus |

Yang dibuktikan:

- **12.1:** untuk kamar publik, ketiga berkas dijawab 200 dengan isi yang sama persis, `Content-Type` `image/webp` atau `image/jpeg`, `Content-Length`, dan `Cache-Control: public, max-age=31536000, immutable` **[turunan]**.
- **12.5:** pengambil Firebase Authentication diganti mata-mata yang melempar error bila dipanggil. Jumlah panggilannya 0 setelah semua permintaan.
- **12.3 dan 12.4:** semua kasus berikut dijawab 404 `NOT_FOUND` "Foto tidak ditemukan." dengan `Cache-Control: no-store`, dan status, header, serta body-nya sama persis:
  - path 0, 2, atau 4 bagian;
  - kode huruf kecil, berspasi, atau 21 karakter **[turunan]**: hanya bentuk kode yang disimpan yang dilayani;
  - kode tidak dikenal;
  - `photoId` asing, atau milik kamar lain;
  - foto yang sudah dikeluarkan dari dokumen kamar walaupun objeknya masih ada di bucket;
  - nama berkas lain;
  - kamar draf dan tidak aktif;
  - foto terdaftar yang objeknya hilang **[turunan]**.
- **12.6:** kamar publik yang dijadikan draf, lalu yang dinonaktifkan, dijawab 404 pada permintaan berikutnya.
- **12.7:** Firestore tidak terjangkau menghasilkan 503 `SERVICE_UNAVAILABLE`. Adaptor Storage yang menolak dengan `UPSTREAM_ERROR` menghasilkan 502. Jalur Storage tak terjangkau ke `UPSTREAM_ERROR` sudah terbukti di S-4.
- **12.8:** kamar publik berarti aktif dan `verified`, lewat `getPublicRoom`.

### Percobaan negatif

| No | Percobaan | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 17-a | Pemeriksaan `photoId` terdaftar dilepas, percobaan pertama | Test `photoId` asing gagal | **Tidak ada test yang gagal** (10 lulus). Semua `photoId` asing di test juga tidak punya objek, jadi 404 datang dari Storage, bukan dari pemeriksaan. Ini kekurangan test. Ditambah test "foto yang dikeluarkan dari dokumen, objeknya masih ada". | Gagal (test kurang) |
| 17-b | Sama, setelah test ditambah | Test baru gagal | 1 gagal, 10 lulus: test baru. Kode dikembalikan, lalu 17-3 dijalankan. | Lulus |

### Catatan

- Cabang sesi pengelola (12.2, 12.9) belum ada; kamar draf dan tidak aktif selalu 404. Cabang itu ditambahkan di task 40.
- Aliran isi foto dikirim lewat `Readable.toWeb`. Bila Storage terputus di tengah aliran, status 200 sudah terkirim (`design.md`, baris modul `storage`).

| Kriteria | Keadaan setelah task 17 |
| --- | --- |
| 12.1, 12.3 sampai 12.8 | Terbukti di emulator untuk kamar publik dan untuk permintaan tanpa sesi. |
| 12.2, 12.9 | Belum; task 40. |

## Task 18 — Halaman `/kamar/{code}` minimal dan halaman tidak ditemukan (18 November 2026)

Berkas:
- `web/app/(public)/kamar/[code]/page.tsx`, `web/app/not-found.tsx`, `web/app/error.tsx`, `web/app/global-error.tsx` (baru).
- `web/lib/server/room-page.ts` (baru): `loadPublicRoom` dengan `cache()` dan `connection()`.
- `web/lib/room-format.ts` (baru): format harga, label letak, dan label simulasi **[turunan]**.
- `web/lib/server/photo-files.ts` (baru): nama, tipe, dan path berkas foto, tanpa `sharp`. `photos.ts` meneruskannya; route `/foto/...` dan test-nya kini mengimpor dari sini.
- `web/tests/room-page-static.test.ts` (baru).
- `design.md`: modul `photo-files` dan `room-page`; `connection()` di "Render dan revalidasi"; hasil `notFound()` dan temuan `sharp` di "Risks".

### Test otomatis

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 18-1 | `npm run build` | Sukses | Kode keluar 0. `/kamar/[code]` tercatat `◐ (Partial Prerender)`. | Lulus |
| 18-2 | Pemeriksaan hasil build, jalan pertama (lihat di bawah) | Halaman dan foto benar, tanpa error server | **Gagal.** `/foto/...` menjawab 500, karena route memuat `photos.ts` yang mengimpor `sharp`, dan `sharp` gagal dimuat dari `.next/standalone` (`ERR_DLOPEN_FAILED`; DLL libvips tidak ikut disalin). Server juga mencatat `Next.js encountered the unstable value require('node:crypto').randomBytes(size) while prerendering` untuk `/kamar/[code]`. | Gagal |
| 18-3 | Sama, setelah route tidak lagi memuat `sharp` dan `loadPublicRoom` memanggil `connection()` | Lulus | Foto 200; log server tanpa error. Rinciannya di tabel berikut. | Lulus |
| 18-4 | `npx vitest run tests/room-page-static.test.ts`, jalan pertama | Lulus | 1 gagal: pola `'use cache'` saya ikut menangkap kata itu di komentar. Pola dibatasi ke bentuk directive. | Gagal |
| 18-5 | `npm run test:all`, jalan pertama | Lulus | Kode keluar 1: test 1.2 "web/app holds only routes, metadata, and actions" menolak `app/(public)/kamar/[code]/load-room.ts`. Modul itu dipindah ke `lib/server/room-page.ts`. | Gagal |
| 18-6 | `npx eslint .`, `npx tsc --noEmit`, `npm run build`, pemeriksaan hasil build, `npm run test:all` | Lulus | Semua kode keluar 0. Unit 13 berkas, 264 test (sebelumnya 259). Emulator 10 berkas, 179 test. | Lulus |

### Pemeriksaan hasil build

Cara:
- Skrip `check-pages.mjs` (scratchpad, tidak di repo) dijalankan lewat `npx firebase emulators:exec --only auth,firestore,storage --project demo-kost-umik-susi "node check-pages.mjs . <hasil>"` dari `web`.
- Skrip mengisi emulator dengan kamar buatan:
  - P-01: publik dengan satu foto buatan;
  - S-01: publik, data dan status simulasi;
  - D-01: draf;
  - X-01: tidak aktif.
- Lalu menjalankan `node .next/standalone/server.js` di port 3100, dengan `PUBLIC_BASE_URL` `https://kost.example.test` dan nilai demo lain.
- Setiap path diminta dengan dua user agent: browser Android, dan `WhatsApp/2.23.20.0 A`.

Hasil 18-6 (sama untuk kedua user agent):

| Path | Status | `robots` | Isi HTML awal |
| --- | --- | --- | --- |
| `/kamar/P-01` | 200 | tidak ada | "Kamar P-01", "Rp750.000 per bulan", foto `/foto/P-01/foto-uji-1/large.webp` |
| `/kamar/S-01` | 200 | tidak ada | "Kamar S-01", harga, "Data simulasi, bukan data Kost Umik Susi.", "Status hunian simulasi." |
| `/kamar/ZZ-99` (tidak dikenal) | 200 | `noindex` | Tampilan memuat; tanpa kode, harga, atau foto |
| `/kamar/D-01` (draf) | 200 | `noindex` | Sama |
| `/kamar/X-01` (tidak aktif) | 200 | `noindex` | Sama |
| `/kamar/P-01` setelah dijadikan draf | 200 | `noindex` | Sama (17.3) |
| `/foto/P-01/foto-uji-1/large.webp` dan `og.jpg` | 200 | | `image/webp` dan `image/jpeg`, `public, max-age=31536000, immutable` |

- **Status halaman tidak ditemukan** **[belum terverifikasi]** menjadi terbukti: `notFound()` dari dalam Suspense menjawab 200 dengan `noindex`, sesuai dok Next.js ("keeps its 200 status. Next.js adds a noindex tag"). HTML awal hanya memuat tampilan memuat; halaman "Kamar atau halaman tidak ditemukan." dikirim di payload RSC dan tampil setelah JavaScript berjalan. Tampilan di browser dibuktikan Playwright di task 20.
- **18.5:** HTML ketiga kasus tidak ditemukan sama, selain offset byte dan ID acak; dibandingkan dengan `diff`. Tidak ada metadata kamar; judul tetap judul akar "Kost Umik Susi".
- Teks "tidak ditemukan" selalu ada di payload RSC semua halaman, karena template not-found akar ikut dikirim. Jadi yang dipakai sebagai penanda adalah `noindex` dan tidak adanya isi kamar.

### Percobaan negatif

| No | Percobaan | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 18-a | `notFound()` diganti `return null` | Pemeriksaan hasil build menunjukkan kasus tidak ditemukan tanpa `noindex` | Build sukses; `/kamar/ZZ-99`, `D-01`, dan `X-01` menjawab 200 tanpa `noindex`. Kode dikembalikan, lalu 18-6 dijalankan. | Lulus |

### Catatan

- `connection()` di `loadPublicRoom` adalah perubahan dari rencana, karena temuan 18-2. Dok Next.js: "Queries from synchronous database drivers ... call `connection()` before your query to exclude them from prerendering".
- `photo-files.ts` dipisah dari `photos.ts` karena temuan 18-2. Pemisahan ini mengubah impor di route task 17 dan test-nya; perilaku route tidak berubah.
- Penelusuran berkas Next.js di Windows tidak menyalin DLL libvips ke `.next/standalone`. Dicatat di `design.md` "Risks" untuk task 22.
- Status 404 sungguhan untuk halaman tidak ditemukan butuh pemeriksaan sebelum streaming (dok menyarankan `proxy.ts`). Tidak dikerjakan, karena 18.5 tidak menuntut status 404.
- 18.7 dibuktikan dari sumber: halaman dan metadata hanya membaca lewat `loadPublicRoom` yang dibungkus `cache()`. Jumlah pembacaan Firestore per request tidak diukur langsung, karena emulator tidak punya penghitung baca untuk Admin SDK.

| Kriteria | Keadaan setelah task 18 |
| --- | --- |
| 17.3 | Terbukti pada build standalone: kamar publik yang dijadikan draf dijawab halaman tidak ditemukan pada permintaan berikutnya. Bagian katalog menyusul di `public-catalog`. |
| 17.4, 17.5 | Terbukti dari sumber (test statis) dan dari build (`◐ Partial Prerender`, tampilan memuat di HTML awal). |
| 18.5 | Terbukti pada build standalone (status 200 + `noindex`, HTML sama). Tampilan di browser: task 20. |
| 18.7 | Terbukti dari sumber; tidak diukur sebagai jumlah pembacaan. |

## Task 19 — `generateMetadata`, gambar cadangan, dan `robots.ts` (18 November 2026)

Berkas:
- `web/lib/server/room-metadata.ts` (baru): `roomTitle`, `roomDescription`, `roomPreviewImageUrl`, `roomPageUrl`, `buildRoomMetadata`.
- `web/app/(public)/kamar/[code]/page.tsx`: `generateMetadata`.
- `web/app/opengraph-image.tsx` dan `web/app/robots.ts` (baru).
- `web/tests/room-metadata.test.ts` (baru).
- `design.md`, bagian "Risks": hasil bot WhatsApp dan temuan `metadataBase`.

### Test otomatis

| No | Perintah (di `web`) | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 19-1 | `npx vitest run tests/room-metadata.test.ts` | Lulus | 9 lulus. | Lulus |
| 19-2 | `npx eslint .`, `npx tsc --noEmit` | Tanpa pelanggaran | Kode keluar 0. | Lulus |
| 19-3 | `npm run build` | Sukses, tanpa error `blocking-prerender-metadata-*` | Kode keluar 0. `/opengraph-image` dan `/robots.txt` statis, `/kamar/[code]` `◐`. Satu peringatan: "metadataBase property in metadata export is not set ... using "http://localhost:3000"". | Lulus, dengan temuan |
| 19-4 | Pemeriksaan hasil build (skrip task 18) | Lihat tabel | Lihat tabel. Log server: hanya peringatan `metadataBase` yang sama. | Lulus, dengan temuan |
| 19-5 | `npm run test:all` | Lulus | Kode keluar 0. Unit 14 berkas, 273 test (sebelumnya 264). Emulator 10 berkas, 179 test. | Lulus |

Yang dibuktikan `room-metadata.test.ts`:
- **18.1, 18.11:** judulnya "Kamar B-01 (Standar) | Kost Umik Susi" **[turunan]**: kode dan tipe, diikuti `KOST_NAME`.
- **18.1:** deskripsi diawali harga: "Rp750.000 per bulan. Tipe Standar, rumah depan, ber-AC. Fasilitas: Kasur, Lemari." **[turunan]**.
- **18.2:** untuk ketiga status, deskripsi tidak memuat "tersedia", "terisi", "belum terkonfirmasi", "available", "occupied", "unconfirmed", "kosong", atau "penuh".
- **18.4:**
  - data simulasi: "Data simulasi, bukan data Kost Umik Susi.";
  - hanya status yang simulasi: "Sebagian data kamar ini simulasi." **[turunan]**, tanpa menyebut statusnya;
  - tanpa penanda simulasi: kata "simulasi" tidak muncul.
- **18.3:** `og.jpg` foto pertama sebagai URL absolut, atau `/opengraph-image` bila belum ada foto; ukuran 1200×630 di metadata.
- **18.8:** untuk tiga base URL (termasuk base dengan path) dan tiga kamar (termasuk kode `PENGELOLA`), semua URL di metadata berawalan base dan tidak menunjuk `/pengelola`; `canonical` sama dengan URL halaman.
- **18.9:** `robots()` mengembalikan `Disallow: /pengelola`.

### Pemeriksaan hasil build

Kamar dan cara sama dengan task 18.

| Path | User agent | Status | Letak metadata | `og:image` |
| --- | --- | --- | --- | --- |
| `/kamar/P-01` | WhatsApp | 200 | `<head>`: judul, deskripsi, `og:title`, `og:description`, `og:url`, `og:image` | `https://kost.example.test/foto/P-01/foto-uji-1/og.jpg` |
| `/kamar/P-01` | browser | 200 | Di-stream ke `<body>`; tidak ada di `<head>` | Sama |
| `/kamar/S-01` (simulasi, tanpa foto) | WhatsApp | 200 | `<head>`; deskripsi diakhiri "Data simulasi, bukan data Kost Umik Susi." | `https://kost.example.test/opengraph-image` |
| `/kamar/ZZ-99`, `D-01`, `X-01` | WhatsApp | **404** | `<head>`: judul dan deskripsi akar, `noindex`; tanpa metadata kamar | `http://localhost:3100/opengraph-image?452b0a871becd7b8` |
| `/kamar/ZZ-99`, `D-01`, `X-01` | browser | 200 | Metadata akar di `<body>`, `noindex` | Sama, `localhost` |
| `/` | keduanya | 200 | `<head>`, metadata akar | `http://localhost:3000/...` (prerender saat build) untuk browser, `http://localhost:3100/...` untuk WhatsApp |

| Berkas | Status | Tipe | `Cache-Control` |
| --- | --- | --- | --- |
| `/foto/P-01/foto-uji-1/og.jpg` | 200 | `image/jpeg` | `public, max-age=31536000, immutable` |
| `/opengraph-image` | 200 | `image/png`; berkas build 1200×630 (dibaca dengan `sharp`) | `public, max-age=0, must-revalidate` |
| `/robots.txt` | 200 | `text/plain`; isi `User-Agent: *`, `Allow: /`, `Disallow: /pengelola` | `public, max-age=0, must-revalidate` |

- **`generateMetadata` dengan `cacheComponents`** **[belum terverifikasi]** terbukti: build dan halaman tanpa error.
- **18.6** (sebagian, di laptop): daftar bot bawaan Next.js 16.4.6 memuat `WhatsApp`, dan untuk user agent itu metadata ada di `<head>` HTML awal. Perayap WhatsApp sungguhan dibuktikan di task 23.
- **Temuan `metadataBase`:** halaman yang tidak menetapkan gambar sendiri (`/` dan halaman tidak ditemukan) membawa `og:image` ke `localhost`. Tidak diperbaiki di task ini; dicatat di `design.md` "Risks" untuk diputuskan bersama spec `public-catalog`.

### Percobaan negatif

| No | Percobaan | Diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| 19-a | Status kamar disisipkan ke deskripsi | Test 18.2 gagal | 2 gagal, 7 lulus: test status dan test isi deskripsi. Kode dikembalikan, lalu 19-3 dan 19-5 dijalankan. | Lulus |

| Kriteria | Keadaan setelah task 19 |
| --- | --- |
| 18.1 sampai 18.4, 18.8, 18.9 | Terbukti di test unit dan pada build standalone. |
| 18.5 | Untuk perayap WhatsApp kini dijawab 404 dengan `noindex`, tanpa metadata kamar. |
| 18.6 | Sebagian: user agent WhatsApp di laptop. Perayap sungguhan: task 23. |

## `metadataBase` dari `PUBLIC_BASE_URL`, kriteria 18.12 (18 November 2026)

Keputusan pemilik repo setelah task 19. Laptop Windows 11, Node.js 24.16.0, Next.js 16.4.6, emulator `demo-kost-umik-susi`.

Perubahan:

- `lib/server/site.ts`: `siteMetadata(baseUrl)` mengembalikan `metadataBase` (`new URL(baseUrl + "/")`), judul `KOST_NAME`, dan deskripsi situs.
- `app/layout.tsx`: `export const metadata` diganti `generateMetadata()`, yang memanggil `connection()` lalu `siteMetadata(getConfig().publicBaseUrl)`. Body memuat `<Suspense><RequestTime /></Suspense>`; `RequestTime` hanya memanggil `connection()`.

Test otomatis:

- `tests/site.test.ts`: 11 test baru.
  - `metadataBase` untuk empat base, termasuk base dengan path.
  - `opengraph-image` relatif menjadi URL lengkap di bawah base.
  - Judul dan deskripsi.
  - Test statis: layout tanpa `metadata` statis, `connection()` sebelum `getConfig()`, dan penanda di dalam Suspense.
- `npx tsc --noEmit` dan `npx eslint .`: bersih.
- `npm run test:all`: kode keluar 0. Unit 14 berkas, 285 test; emulator 10 berkas, 179 test.

Pemeriksaan hasil build:

- `npm run build`: kode keluar 0. Peringatan `metadataBase` dari task 19 tidak muncul lagi.
- Tidak ada error `blocking-prerender-metadata-*`; satu penanda di layout akar cukup **[belum terverifikasi] terbukti**.
- `/` dan `/_not-found` berubah dari statis menjadi Partial Prerender (`◐`), karena metadata akar kini menunggu request.
- Skrip scratchpad `check-pages.mjs` (task 18 dan 19, ditambah `/tidak-ada`) dijalankan lewat `firebase emulators:exec --project demo-kost-umik-susi` terhadap `.next/standalone/server.js` dengan `PUBLIC_BASE_URL=https://kost.example.test`.

| Path | UA browser: status, `og:image` | UA WhatsApp: status, `og:image` di `<head>` |
| --- | --- | --- |
| `/` | 200, `https://kost.example.test/opengraph-image?452b0a871becd7b8` | 200, sama |
| `/tidak-ada` | 404, sama, `noindex` | 404, sama, `noindex` |
| `/kamar/ZZ-99`, `D-01`, `X-01` | 200 dengan `noindex`, sama | 404, sama, `noindex` |
| `/kamar/P-01` | 200, `https://kost.example.test/foto/P-01/foto-uji-1/og.jpg` | 200, sama |
| `/kamar/S-01` (tanpa foto) | 200, `https://kost.example.test/opengraph-image` | 200, sama |

- Untuk UA browser, `og:image` ada di HTML respons tetapi tidak di `<head>`, termasuk di `/`, karena metadata akar kini di-stream. Untuk UA WhatsApp semuanya di `<head>`.
- Isi halaman, foto, `robots.txt`, `/opengraph-image` (200 `image/png`), dan kamar yang dijadikan draf sama dengan hasil task 19.
- Tidak ada lagi `localhost` di `og:image`.

Percobaan negatif:

- Baris `metadataBase` dibuang dari `siteMetadata`: 8 test gagal (`sets metadataBase ...` dan `makes the fallback preview image a full URL ...`).
- Berkas dikembalikan dengan `git checkout -- lib/server/site.ts`. Karena `site.ts` belum di-commit, perintah itu juga membuang `siteMetadata` yang baru ditulis. Perubahan itu saya tulis ulang dengan Edit, sama dengan versi yang dibangun dan diperiksa di atas, lalu `npm run test:all` dijalankan sesudahnya (hasil di atas).
- Pelajaran: `git checkout --` hanya aman untuk percobaan negatif pada berkas yang perubahannya sudah di-commit.

Catatan:

- Test end-to-end untuk 18.12 ada di task 20 (Playwright).
- Pesan commit C0a (`047082d`) saya tulis lewat heredoc di shell, padahal aturan teks multi-baris melarangnya. Isinya benar; pesan commit berikutnya ditulis dengan Write ke berkas, lalu `git commit -F`.

## Task 20 — Playwright pada layar 360 px (18 November 2026)

Laptop Windows 11, Node.js 24.16.0, Next.js 16.4.6, `@playwright/test` 1.65.1 (devDependency versi persis), Chromium build 1255. Browser diunduh dengan `npx playwright install chromium` ke `%LOCALAPPDATA%\ms-playwright`, bukan ke repo (keputusan pemilik repo: Chromium saja). Emulator `demo-kost-umik-susi`.

Susunan:

- `npm run test:e2e` menjalankan `npm run build`, lalu `node e2e/prepare-standalone.mjs`, lalu `firebase emulators:exec --only auth,firestore,storage --project demo-kost-umik-susi "playwright test"`.
  - `prepare-standalone.mjs` menyalin `.next/static` (dan `public` bila ada) ke `.next/standalone`, seperti yang akan dilakukan Dockerfile.
  - Tanpa itu, JavaScript halaman tidak tersaji dan halaman tidak ditemukan tidak pernah tampil di browser.
- `playwright.config.ts`:
  - satu project Chromium, viewport 360 × 780, `isMobile`, `hasTouch`, locale `id-ID`;
  - `workers: 1`;
  - menolak jalan tanpa variabel emulator atau dengan `K_SERVICE`.
- `webServer` menjalankan satu hasil build dua kali dari `.next/standalone/server.js`:
  - port 3100 dengan `PUBLIC_BASE_URL=https://kost-satu.example.test`;
  - port 3101 dengan `https://kost-dua.example.test`.
- `e2e/helpers.ts` mengisi emulator lewat Admin SDK. Isinya kamar buatan (`E2E-FOTO`, `E2E-SIM`, `E2E-DRAF`, `E2E-NONAKTIF`) yang diperiksa dengan `roomStateSchema`, dan satu foto buatan `sharp`. Tidak ada data Kost Umik Susi.

Test otomatis (`e2e/room-page.spec.ts`, 20 test, semuanya lulus):

| Kelompok | Yang dibuktikan | Kriteria |
| --- | --- | --- |
| Kamar publik | Judul, tipe, "Rp750.000 per bulan", dan foto termuat (`naturalWidth > 0`); `scrollWidth` ≤ 360; label "Data simulasi, bukan data Kost Umik Susi." dan "Status hunian simulasi." | 21.5, 18.4 |
| Tidak ditemukan | Untuk `ZZ-99`, draf, dan tidak aktif, browser mendapat status 200. Setelah JavaScript berjalan tampil "Kamar atau halaman tidak ditemukan." dan tautan "Kembali ke katalog" ke `/`. Semua tag robots `noindex`; tanpa harga. Perayap WhatsApp mendapat 404, `noindex`, dan judul situs saja. `/tidak-ada`: 404. | 17.3, 18.5 |
| Metadata awal | Dengan UA WhatsApp, `<head>` memuat judul "Kamar E2E-FOTO (Standar) \| Kost Umik Susi", deskripsi berawalan "Rp750.000 per bulan.", `og:title` dan `og:description` yang sama, dan `og:image` ke `og.jpg`, yang menjawab 200 `image/jpeg`. Kamar simulasi menyebut simulasi dan memakai `/opengraph-image`. Dengan UA browser, metadata ada di HTML respons. | 18.1, 18.6 |
| Tanpa build ulang | Harga diubah di emulator menjadi 800000; setelah muat ulang, halaman dan deskripsi menampilkan "Rp800.000 per bulan". Kamar dijadikan draf: halaman tidak ditemukan, 404 untuk perayap, dan foto 404. | 17.2, 17.3 |
| Dua `PUBLIC_BASE_URL` | Satu build: `og:image` dan `canonical` di port 3100 dan 3101 mengikuti base masing-masing. | 2.7 |
| Gambar cadangan | `og:image` di `/`, `/tidak-ada`, dan `/kamar/ZZ-99` berawalan `<base>/opengraph-image` di kedua server, tanpa `localhost` di `<head>`. Di browser, `/` juga begitu. `/opengraph-image` menjawab `image/png`. | 18.12 |

Hasil:

- Jalan pertama: 17 lulus, 3 gagal. Penyebabnya test saya: DOM browser memuat tiga `<meta name="robots" content="noindex">` (satu di `<head>`, dua dari metadata yang di-stream), dan locator Playwright yang ketat menolak lebih dari satu kecocokan. Test diubah agar memeriksa semua tag itu memuat `noindex`. Kode keluar jalan itu 1, jadi `npm run test:e2e` gagal bila test gagal (21.3).
- Jalan berikutnya: 20 lulus. Jalan resmi `npm run test:e2e`, termasuk build ulang: kode keluar 0, 20 lulus, 1,1 menit.
- `npm run test:all`: kode keluar 0, unit 285, emulator 179. `npx tsc --noEmit` dan `npx eslint .` bersih. Vitest tidak mengumpulkan `e2e/*.spec.ts`.
- Tangkapan layar halaman `E2E-FOTO` pada 360 px tersimpan di `web/test-results/` (diabaikan git). Isinya: foto, judul, tipe, harga, letak, AC, dan fasilitas dalam satu kolom tanpa gulir horizontal.
- **[belum terverifikasi]** dari task 18 dan 20 terbukti di browser Chromium: halaman tidak ditemukan dari dalam Suspense tampil setelah JavaScript berjalan, dengan status 200. Perlakuan perayap WhatsApp sungguhan tetap di task 23; opsi `htmlLimitedBots` tidak perlu dipakai.

Percobaan negatif:

- `isPublicRoom` di `lib/server/rooms.ts` dibuat tidak memeriksa `verificationStatus`. Build ulang lalu Playwright: 3 test gagal, tepat yang menyangkut draf (draf di browser, draf untuk perayap, dan kamar yang dijadikan draf); 17 lulus.
- Berkas dikembalikan dengan `git checkout -- lib/server/rooms.ts`; berkas itu tidak punya perubahan yang belum di-commit.

Catatan:

- Perubahan data lewat Admin SDK, karena aksi simpan baru ada di spec berikutnya. Kriteria 17.2 untuk aksi simpan sungguhan tetap diuji di sana.

## Task 37 — Repository: tambah foto dengan batas 8 (18–19 November 2026)

Dikerjakan sebelum task 21 atas keputusan pemilik repo. Emulator `demo-kost-umik-susi`.

Perubahan:

- `lib/schemas/photo.ts`: `MAX_PHOTOS_PER_ROOM` (8), `PHOTO_ALT_TEXT_MAX_LENGTH` (150, kontrak 3.1), dan `photoEntrySchema` (`id` UUID versi 4, `altText` kosong menjadi null, `width` dan `height` bilangan bulat positif, field tak dikenal ditolak).
- `lib/server/photo-files.ts`: `newPhotoId()` = `randomUUID()` **[turunan]**.
- `lib/server/rooms.ts`: `addRoomPhoto(code, photo)`.
  - Transaksi di dalam `firestoreWrite`.
  - Kode tidak dikenal → `NOT_FOUND` tanpa menulis.
  - `id` yang sudah ada → selesai tanpa perubahan **[turunan]**.
  - Sudah 8 foto → `PHOTO_LIMIT_REACHED` "Satu kamar paling banyak punya 8 foto." **[turunan]**.
  - Selain itu entri ditambahkan dengan `createdAt` = `Timestamp.now()` di server, dan `updatedAt` diisi `serverTimestamp()`.

Test otomatis:

- `tests/emulator/rooms-photos.test.ts`, 14 test:
  - entri ditambahkan, dan `updatedAt` berubah;
  - urutan tetap;
  - teks alternatif kosong menjadi null;
  - `id` sama dua kali menghasilkan satu entri;
  - 50 ID berbeda, semuanya UUID versi 4;
  - foto ke-9 ditolak dan dokumen tidak berubah;
  - dua tambahan bersamaan pada kamar dengan 7 foto: tepat satu berhasil, satu `PHOTO_LIMIT_REACHED`, dan jumlah akhir 8;
  - kode tidak dikenal dan kode tidak sah: `NOT_FOUND`, tanpa dokumen baru;
  - lima masukan tidak sah: `VALIDATION_ERROR`, dokumen tidak berubah.
- `tests/emulator/rooms-unreachable.test.ts`: `addRoomPhoto` ke port tertutup gagal `SERVICE_UNAVAILABLE` setelah 15,0 detik.

Hasil:

- Jalan pertama `npm run test:all`: unit 1 gagal. Test statis 6.21 menganggap `snapshot.get("photos")` sebagai panggilan Firestore di luar pembungkus. Kodenya diganti `snapshot.data()?.photos`, pola yang sama dengan `updateRoom`; test-nya tidak diubah.
- Jalan kedua `npm run test:all`: kode keluar 0. Unit 14 berkas, 285 test; emulator 11 berkas, 194 test.
- `npm run test:e2e` setelah perbaikan itu: kode keluar 0, 20 test.
- `npx tsc --noEmit` dan `npx eslint .`: bersih.

Percobaan negatif:

- Pemeriksaan batas dilepas (`if (false && photos.length >= ...)`). Dua test gagal: foto ke-9, dan dua tambahan bersamaan.
- `rooms.ts` waktu itu berisi perubahan task ini yang belum di-commit, jadi `git checkout --` akan membuangnya, seperti kejadian di C0b. Berkas disalin ke scratchpad sebelum diubah, lalu dikembalikan dari salinan itu; `diff` dengan salinan kosong. Ini menyimpang dari aturan `CLAUDE.md` (kembalikan dengan `git checkout --`) dan dilaporkan ke pemilik repo.

## Task 21 — Skrip kamar contoh simulasi (19 November 2026)

Laptop Windows 11, Node.js 24.16.0, `tsx` 4.23.15 (devDependency versi persis, keputusan pemilik repo). Hanya emulator `demo-kost-umik-susi`; skrip belum dijalankan ke proyek sungguhan (itu task 23 langkah d3, setelah disetujui).

Berkas:

- `data/simulated/sample-room.json`: label "DATA SIMULASI. Bukan data Kost Umik Susi. ...", kamar `CONTOH-01`, Rp750.000, `dataSource` dan `statusSource` `simulated`. Tipe, fasilitas, letak, dan AC dipilih tim **[asumsi, bukan fakta UMKM]**.
- `data/data-dictionary.md` (baru): entri berkas itu.
- `web/scripts/seed-sample-room.ts` dan `npm run seed-sample-room` (`tsx --conditions=react-server scripts/seed-sample-room.ts`). Urutannya:
  1. baca `--photo` dan berkas JSON, lalu periksa label dan sumber `simulated`;
  2. `getConfig()`;
  3. periksa isi dengan `roomCreateSchema`;
  4. `processPhoto`, sehingga foto ditolak sebelum apa pun ditulis;
  5. tampilkan label, tujuan, ringkasan kamar, dan pernyataan bahwa berkas asli tidak diunggah;
  6. minta ketik `ya`;
  7. `createRoom` dengan `requestId` acak, lalu tiga `saveObject` di bawah `newPhotoId()`, `addRoomPhoto`, dan `updateRoom` ke `verified`.
- Penjaga tujuan **[turunan]**: variabel emulator harus lengkap (Firestore dan Storage) dan proyeknya berawalan `demo-`; tanpa variabel emulator, skrip menyatakan "Menulis ke proyek Google Cloud sungguhan". Kode yang sudah ada tidak ditimpa **[turunan]**.

**[belum terverifikasi]** terbukti: modul `server-only` bisa dijalankan dari skrip.

- `npx tsx --conditions=react-server -e "import('./lib/server/rooms.ts')..."` memuat `rooms.ts`, termasuk alias `@/`; `addRoomPhoto` dan `createRoom` berupa fungsi.
- Pembanding tanpa `--conditions=react-server` gagal dengan "This module cannot be imported from a Client Component module."

Test otomatis:

- `tests/sample-room.test.ts` (unit, 4): label, `CONTOH-01`, 750000, sumber `simulated`, lolos `roomCreateSchema`, dan tanpa 600000 atau "600 ribu" di berkas data dan skrip (6.20).
- `tests/emulator/seed-sample-room.test.ts` (7). Skrip dijalankan sebagai proses anak lewat `tsx`, seperti `npm run seed-sample-room`, dengan JPEG buatan 2000 × 1500 yang membawa EXIF `Make` dan GPS:
  - "ya": kode keluar 0, tanpa stderr. Kamar `verified`, `isActive`, 750000, sumber `simulated`, satu entri foto 1280 × 960. Tepat tiga objek `thumb.webp`, `large.webp`, `og.jpg`, masing-masing tanpa EXIF dan tanpa teks "UjiKamera". `getPublicRoom` memberi `isDataSimulated` dan `isStatusSimulated`.
  - Jawaban "tidak", jawaban kosong, dan stdin tertutup: kode keluar 1, "Dibatalkan. Tidak ada yang ditulis.", tanpa kamar dan tanpa objek.
  - Tanpa `--photo`: kode 1. Berkas bukan foto: ditolak sebelum pertanyaan konfirmasi.
  - Variabel emulator dengan proyek bukan `demo-`: ditolak.
  - Jalan kedua: kode 1, "Kamar CONTOH-01 sudah ada."; dokumen dan objek tidak berubah.
- `e2e/sample-room.spec.ts` (Playwright, 360 px):
  - skrip dijalankan ke emulator;
  - `/kamar/CONTOH-01` menjawab 200 dan menampilkan judul, "Rp750.000 per bulan", "Data simulasi, bukan data Kost Umik Susi.", "Status hunian simulasi.", dan foto termuat, tanpa gulir horizontal;
  - untuk UA WhatsApp, deskripsi diawali harga dan diakhiri label simulasi, dan `og:image` menunjuk `og.jpg` foto itu di bawah `PUBLIC_BASE_URL`;
  - tangkapan layar di `web/test-results/` (diabaikan git): label simulasi di atas, foto, judul, tipe, harga, letak, AC "Tidak ada", fasilitas.

Hasil:

- Test skrip lulus pada jalan pertama.
- `npm run test:all`: kode keluar 0. Unit 15 berkas, 289 test; emulator 12 berkas, 201 test.
- `npm run test:e2e`: kode keluar 0, 21 test. Jalannya melewati batas 10 menit perintah saya karena digabung dengan `test:all`, sehingga dilanjutkan di latar belakang sampai selesai.
- `npx tsc --noEmit` dan `npx eslint .`: bersih.

Percobaan negatif:

- Skrip diubah agar menyimpan berkas asli, bukan turunan `processPhoto`. Test "without EXIF" gagal: `large.webp` memuat EXIF (`Exif\0\0...`).
- Skrip belum di-commit, jadi berkas dipulihkan dari salinan di scratchpad dan dicocokkan dengan `diff`, bukan dengan `git checkout --`.

Catatan:

- Bila skrip gagal setelah kamar dibuat, kamar tetap draf (tidak tampil di katalog). Skrip menyatakan ini dan meminta laporan sebelum dijalankan lagi, karena menghapus kamar tidak termasuk wewenang skrip.
- Di proyek sungguhan skrip butuh semua variabel wajib `kost-web` di environment dan ADC dengan izin tulis ke Firestore dan bucket foto.

## Task 22 — `web/Dockerfile` (19 November 2026)

Docker tidak terpasang di laptop (keputusan pemilik repo), jadi image tidak dibangun di task ini. Kriteria 20.1 sampai 20.4 dicatat **"diuji lewat Cloud Build saat deploy"**; hasilnya baru ditulis di task 23.

Berkas:

- `web/Dockerfile`, tiga tahap berbasis `node:24.16.0-bookworm-slim` **[turunan]**:
  - `deps`: `package.json` dan `package-lock.json`, lalu `npm ci`;
  - `builder`: `node_modules` dari `deps`, `COPY . .` (dibatasi `.dockerignore`), `NEXT_TELEMETRY_DISABLED=1`, `npm run build`;
  - `runner`:
    - `NODE_ENV=production`, `HOSTNAME=0.0.0.0`, `PORT=8080` sebagai nilai bawaan (Cloud Run memberi `PORT` sendiri);
    - `.next/standalone` dan `.next/static` disalin dari `builder`;
    - `RUN node -e` yang memuat `sharp` dan membuat JPEG 8 × 8;
    - `USER node`, `CMD ["node", "server.js"]`.
  - `web/public` belum ada, jadi tidak disalin.
- `web/.dockerignore`: `node_modules`, `.next`, `.env` dan `.env.*` (kecuali `.env.example`), pola berkas kunci (`*.pem`, `*.key`, `*-key.json`, `service-account*.json`, `credentials*.json`, `application_default_credentials.json`), hasil test, log, dan `.git`.
- `web/next.config.ts`: `outputFileTracingIncludes: { "/*": ["./node_modules/sharp/**/*", "./node_modules/@img/**/*"] }` **[turunan]**, sesuai keputusan "pastikan `sharp` berjalan di image Linux".

Test otomatis (`tests/dockerfile.test.ts`, 16 test, unit):

- `npm ci` di tahap pertama;
- tidak ada `COPY` dari konteks yang menyebut `node_modules`;
- `npm run build` di `builder`;
- dua `COPY --from=builder` dan `CMD` di tahap akhir, dan `USER node`;
- `HOSTNAME=0.0.0.0`;
- pemeriksaan `sharp` sesudah `COPY` terakhir;
- `public` disalin bila dan hanya bila folder itu ada;
- tanpa variabel emulator, `GOOGLE_APPLICATION_CREDENTIALS`, pola kunci, atau `COPY` `.env`;
- tujuh pola di `.dockerignore`;
- `outputFileTracingIncludes`;
- `sharp` 0.35.5 dependensi langsung.

Pemeriksaan di laptop:

- **Build tanpa kredensial.** Berkas ADC ada di `%APPDATA%\gcloud` laptop ini. Build dijalankan dengan `APPDATA` dan `CLOUDSDK_CONFIG` ke folder kosong di scratchpad, `GOOGLE_APPLICATION_CREDENTIALS` dikosongkan, dan `METADATA_SERVER_DETECTION=none`. Hasilnya: `next build` kode keluar 0, "Compiled successfully", tanpa peringatan.
- **`sharp` di standalone.** `.next/standalone/node_modules/@img/sharp-win32-x64/lib` kini memuat `libvips-42.dll`, `libvips-cpp-8.18.7.dll`, dan `sharp-win32-x64-0.35.5.node`. Sebelumnya hanya berkas `.node` (temuan task 18).
  - `node -e` dari folder `.next/standalone` memuat `./node_modules/sharp` dan membuat JPEG 267 byte (`sharp ok`).
  - Ukuran yang ikut: `@img` 20 MB, `sharp` 1,1 MB.
  - Untuk image Linux hal ini **[belum terverifikasi]**. Langkah `RUN node -e ...` di Dockerfile membuat Cloud Build gagal bila `sharp` atau libvips tidak ikut (task 23).
- `npm run test:all`: kode keluar 0. Unit 16 berkas, 305 test; emulator 12 berkas, 201 test.
- `npx tsc --noEmit` dan `npx eslint .`: bersih.
- **`npm run test:e2e`: belum selesai.** Perintah dijalankan di latar belakang. Build dengan `next.config.ts` baru ("Compiled successfully") dan penyalinan `.next/static` selesai. Claude Code lalu menghentikan proses tepat setelah "Running script: playwright test", karena memori sistem laptop hampir habis. Tidak ada hasil test e2e. Aturan Claude Code melarang saya menjalankannya ulang tanpa diminta. Sesudahnya tidak ada proses `java` atau `node` yang tersisa. **Task 22 belum dicentang** sampai `npm run test:e2e` lulus.
- **`npm run test:e2e`, jalan ulang (19 November 2026, atas permintaan pemilik repo).** Sebelum jalan: tidak ada proses `java` atau `node`; memori bebas sekitar 2,0 GB dari 7,9 GB. Build "Compiled successfully", penyalinan statis, emulator, lalu Playwright: **21 passed (43.7s)**, kode keluar 0. Task 22 dicentang. Tidak ada perubahan kode sejak `npm run test:all` lulus, jadi `test:all` tidak diulang.

Percobaan negatif:

- Baris `node_modules` dihapus dari `.dockerignore`: test "leaves out node_modules" gagal (1 dari 16).
- Berkas itu belum di-commit, jadi dipulihkan dari salinan di scratchpad dan dicocokkan dengan `diff`.

**Insiden: telemetri Next.js aktif sekali.**

- Pengaturan "telemetri mati" laptop ini tersimpan di bawah `%APPDATA%`. Karena build tanpa kredensial memindahkan `APPDATA` ke folder kosong, Next.js tidak melihat pengaturan itu.
- Next.js mencetak "Attention: Next.js now collects completely anonymous telemetry regarding usage." dan menulis `nextjs-nodejs/Config/config.json` (ID anonim) di folder kosong itu.
- Data anonim penggunaan build itu mungkin terkirim; ini tidak bisa dibatalkan. Pengaturan di `APPDATA` asli tidak berubah.
- Build berikutnya dengan `APPDATA` yang dipindah harus memakai `NEXT_TELEMETRY_DISABLED=1`. Dockerfile sudah memasangnya.

Catatan untuk task 23:

- `gcloud run deploy --source web` (atau `gcloud builds submit`) mengunggah folder sumber dengan aturan `.gcloudignore`, atau `.gitignore` bila berkas itu tidak ada. Perilaku pastinya untuk repo ini **[belum terverifikasi]**. `.dockerignore` tetap membatasi isi build.
- Bukti 20.1 sampai 20.4 dari Cloud Build:
  - build selesai, termasuk baris `sharp ok`;
  - `GET /health` menjawab dari luar pada `PORT` dari Cloud Run;
  - berkas statis tersaji;
  - image tanpa `.env`.

## Task 23 — Uji nyata pratinjau tautan kamar di WhatsApp (19 November 2026)

### Langkah a, b, c

- **a:** pemilik repo mengonfirmasi P1 sampai P5 dan Q1 sampai Q6 siap pada 19 November 2026.
- **b:** persetujuan eksplisit untuk:
  - Cloud Build dan deploy `kost-web`, termasuk satu pembaruan layanan untuk `PUBLIC_BASE_URL`;
  - pengisian kamar contoh (d3), yang dijalankan pemilik repo sendiri;
  - pengubahan data kamar contoh (h).
- **c:** rules Firestore dipasang 18 November 2026 (`docs/keputusan.md`, "Pemasangan rules Firestore lebih awal"). Pada 19 November 2026 pemilik repo memeriksa tab Rules di konsol, dan isinya menolak semua akses. Rules tidak dipasang ulang.

### Q5: gambar contoh buatan

`data/simulated/foto-contoh.jpg` dibuat dengan skrip `make-photo.mjs` di scratchpad (tidak di-commit). Skrip itu memuat `sharp` dari `web/node_modules` lewat `createRequire`, lalu menjalankan `sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toFile(...)` dengan SVG ini:

```svg
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200" viewBox="0 0 1600 1200">
  <rect width="1600" height="1200" fill="#e5e7eb"/>
  <text x="800" y="580" text-anchor="middle" font-family="Arial, sans-serif" font-size="180" font-weight="bold" fill="#1f2937">FOTO CONTOH</text>
  <text x="800" y="720" text-anchor="middle" font-family="Arial, sans-serif" font-size="64" fill="#374151">Bukan foto kamar asli - data simulasi</text>
</svg>
```

Hasil:
- JPEG 1600 × 1200, 48 920 byte; tulisan terbaca, saya periksa dengan melihat gambarnya.
- Potongan 1200 × 630 untuk pratinjau (`fit: cover`) memotong 135 px atas dan bawah setelah diperkecil, jadi kedua baris tulisan tetap di dalam gambar.
- Test unit baru di `web/tests/sample-room.test.ts`:
  - paling besar 5 MB, `checkPhoto` mengenalinya sebagai `jpeg`, ukuran 1600 × 1200;
  - `processPhoto` lulus (turunan besar 1280 × 960), dan ketiga turunan tanpa EXIF.

### `web/.gcloudignore` [turunan]

`gcloud run deploy --source .` mengunggah folder `web`. Tanpa `.gcloudignore`, `gcloud` memakai `.gitignore` di folder itu, dan `web/` tidak punya `.gitignore`. `web/.gcloudignore` memakai pola yang sama dengan `.dockerignore`.

- `gcloud meta list-files-for-upload .` (perintah lokal) mendaftar 85 berkas, tanpa `node_modules`, `.next`, atau `.env*` selain `.env.example`.
- Test di `tests/dockerfile.test.ts`: tujuh pola ada, dan `!.env.example`.
- Percobaan negatif dengan aturan baru:
  1. `.gcloudignore` disalin ke scratchpad, lalu baris `node_modules` dibuang;
  2. "leaves node_modules out of the source upload" gagal (1 dari 24);
  3. berkas dikembalikan dari salinan, dan `diff` tidak menemukan perbedaan.

Sebelum deploy: `npx tsc --noEmit` dan `npx eslint .` bersih. `npm run test:all` kode keluar 0: unit 16 berkas, 315 test; emulator 12 berkas, 201 test.

### Langkah d: deploy

Pemilik repo menjawab "lanjut" atas perintah yang ditampilkan, dengan tambahan `--max-instances 2`. Batas yang sama berlaku untuk setiap `gcloud run services update`. Perintahnya, dari folder `web`, dengan nilai proyek diganti `<...>`:

```
gcloud run deploy kost-web --source . --region asia-southeast2 --service-account kost-web@<proyek>.iam.gserviceaccount.com --memory 1Gi --max-instances 2 --allow-unauthenticated --env-vars-file <berkas di scratchpad> --project <proyek> --quiet
```

- Berkas variabel memuat enam variabel wajib: `PUBLIC_BASE_URL`, `GOOGLE_CLOUD_PROJECT`, `FIREBASE_WEB_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `STORAGE_BUCKET`, `KOST_ADDRESS` ("Surabaya (alamat contoh)"). Tanpa variabel emulator, `ML_BASE_URL`, `WHATSAPP_NUMBER`, atau titik peta.
- `PUBLIC_BASE_URL` sejak deploy pertama diisi URL berbentuk `https://kost-web-<nomor proyek>.asia-southeast2.run.app`. Keluaran deploy menyebut URL itu sebagai "Service URL", jadi pembaruan layanan untuk `PUBLIC_BASE_URL` tidak dipakai.
- Layanan juga punya URL bentuk lama (`https://kost-web-<hash>-et.a.run.app`, di `status.url`). Keduanya menjawab `/health` 200. Tautan berbagi memakai `PUBLIC_BASE_URL`.
- Keluaran deploy:
  - kode keluar 0;
  - "Creating Container Repository ... done": repository Artifact Registry `cloud-run-source-deploy` dibuat;
  - "Setting IAM Policy ... done": `allUsers` sebagai invoker pada layanan ini saja;
  - revisi `kost-web-00001-kl2` melayani 100 persen trafik.
- Tidak ada penolakan izin. Cloud Build berjalan dengan service account compute bawaan proyek; layanan berjalan sebagai `kost-web`.

### Langkah d2: bukti 20.1 sampai 20.4 dari Cloud Build

Build `6b5a760c-b74a-4975-83f0-1ac6638aa6bd`, status SUCCESS, 19 November 2026 02:53 UTC. Log dibaca dengan `gcloud builds log`.

| Kriteria | Yang diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- |
| 20.1 build standalone tanpa kredensial | `npm run build` di container selesai | "Compiled successfully", 7 halaman statis; tabel route sama dengan build lokal. Tidak ada kredensial di container build. | Lulus |
| 20.2 `sharp` dipasang di container, bukan disalin | `npm ci` di container; `sharp` jalan di image Linux | `RUN npm ci --no-audit --no-fund`: "added 581 packages in 28s". Langkah 16/21 mencetak `sharp ok 267`, jadi `sharp` dan libvips ikut di output standalone Linux. | Lulus |
| 20.3 mendengarkan `0.0.0.0` pada `PORT` dari Cloud Run | `GET /health` 200 dari luar | Log layanan "Network: http://0.0.0.0:8080", "Ready". `curl /health`: 200 `application/json`, `{"status":"ok","service":"kost-web","version":"0.1.0",...}`. | Lulus |
| 20.4 image tanpa `.env` dan kunci | arsip sumber tanpa `.env`, `node_modules`, `.next` | Langkah unzip di log: 85 berkas; satu-satunya berkas `.env*` adalah `.env.example`; tidak ada `node_modules`, `.next`, `.pem`, atau `*key.json`. | Lulus |

Berkas statis: `/_next/static/chunks/05j31ngw6tddf.css` dari HTML `/` dijawab 200 `text/css`.

### Langkah e: layanan

`gcloud run services describe` (hanya baca):
- service account `kost-web`;
- memori 1Gi, CPU 1;
- `autoscaling.knative.dev/maxScale: '2'`;
- variabel hanya enam nama wajib di atas, tanpa variabel emulator.

Dari luar dengan `curl`, sebelum kamar contoh diisi:
- `/` 200, dan `og:image` berupa `https://kost-web-<nomor proyek>.asia-southeast2.run.app/opengraph-image?...` (18.12, URL lengkap dari `PUBLIC_BASE_URL`);
- `/kamar/ZZ-99` dan `/kamar/CONTOH-01` dengan UA WhatsApp dijawab 404;
- `/robots.txt` menolak `/pengelola`.

Log layanan: tidak ada `ConfigError` atau error lain. Jawaban 404 (bukan 503) untuk kode yang belum ada menunjukkan `kost-web` membaca Firestore dengan service account-nya, tanpa berkas kunci.

### Langkah d3: pengisian kamar contoh

Pemilik repo menjalankan `npm run seed-sample-room -- --photo ..\data\simulated\foto-contoh.jpg` sendiri, di jendela PowerShell terpisah, dengan variabel wajib dipasang untuk sesi itu saja dan Application Default Credentials. Keluaran yang ditempelkan pemilik repo (nama proyek dan bucket diganti `<...>`):

```
DATA SIMULASI. Bukan data Kost Umik Susi. Satu kamar contoh untuk uji nyata pratinjau tautan (task 23, spec project-foundation). Harga Rp750.000 ditetapkan pemilik repo sebagai data simulasi, bukan tarif Kost Umik Susi. Tipe, fasilitas, letak, dan AC dipilih tim untuk uji, bukan fakta kamar.
Menulis ke proyek Google Cloud sungguhan: <proyek>, bucket <bucket>.
Kamar CONTOH-01: Standar, harga 750000 per bulan, sumber data dan status: simulated.
Foto: foto-contoh.jpg diolah menjadi tiga turunan tanpa EXIF; berkas asli tidak diunggah.
Ketik "ya" untuk menulis, atau apa saja untuk batal: ya
Kamar CONTOH-01 dibuat sebagai draf.
Selesai. Kamar CONTOH-01 terverifikasi dengan satu foto: /kamar/CONTOH-01
```

Pemeriksaan dari luar dengan `curl`, revisi `kost-web-00001-kl2`, tanpa build atau deploy ulang:

| Yang diperiksa | Yang diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- |
| `/kamar/CONTOH-01`, UA WhatsApp dan UA browser | 200 | 200 dan 200 | Lulus |
| `<head>` untuk UA WhatsApp (18.1, 18.6) | judul, deskripsi, dan `og:*` di `<head>` | `<title>` "Kamar CONTOH-01 (Standar) \| Kost Umik Susi"; `description`, `og:description`, dan `twitter:description` "Rp750.000 per bulan. Tipe Standar, rumah depan, tanpa AC. Fasilitas: Kasur, Lemari, Meja belajar. Data simulasi, bukan data Kost Umik Susi."; `canonical` dan `og:url` berupa URL publik; `og:image` `.../foto/CONTOH-01/<photoId>/og.jpg` dengan `og:image:width` 1200 dan `og:image:height` 630; `twitter:card` `summary_large_image` | Lulus |
| Isi halaman (7.5, 18.4) | harga dan label simulasi | "Rp750.000 per bulan", "Data simulasi, bukan data Kost Umik Susi.", "Status hunian simulasi.", foto `large.webp` 1280 × 960 dengan alt "Foto contoh untuk kamar simulasi CONTOH-01" | Lulus |
| Foto dari bucket privat lewat `/foto/...` | 200 dengan tipe gambar | `large.webp` 200 `image/webp` (14 214 B); `og.jpg` 200 `image/jpeg` (29 977 B) | Lulus |

Jadi `kost-web` membaca Firestore dan bucket privat dengan service account `kost-web`, tanpa berkas kunci. Ini hanya sebagian dari 20.8.

### Langkah f dan g: HP dan WhatsApp (manusia)

Dijalankan pemilik repo, 19 November 2026, sekitar 10.05 sampai 10.12 WIB.

- **Versi.** Layanan `kost-web` revisi `kost-web-00001-kl2`, dibangun dari isi commit `664f2f8` (sesudah rebase menjadi `ec337fb`, isinya sama).
- **Perangkat.** Poco X8 Max Pro, browser di HP.
- **WhatsApp.** Versi 2.26.44.101, dari user agent di log (`WhatsApp/2.2644.101 W`).
- **Tangkapan layar.** Disimpan pemilik repo di `docs/testing/task-23/`. Kedua gambar WhatsApp dipotong pemilik repo dari tulisan "Today" ke bawah, tanpa nama kontak dan email. Ketiganya diperiksa sebelum di-commit: tidak ada nomor telepon, nama kontak, email, foto profil, atau isi percakapan lain. Kedua gambar WhatsApp memperlihatkan URL layanan lengkap.
  - [`task-23/hp-halaman.jpg`](task-23/hp-halaman.jpg): halaman di HP.
  - [`task-23/whatsapp-pratinjau.jpg`](task-23/whatsapp-pratinjau.jpg): pesan 10.08 dan kotak pratinjau sebelum pesan kedua dikirim.
  - [`task-23/whatsapp-terkirim.jpg`](task-23/whatsapp-terkirim.jpg): pesan 10.08 dan pesan 10.11 sesudah terkirim.

| Langkah | Yang diharapkan | Hasil aktual (dari tangkapan layar dan laporan pemilik repo) | Status |
| --- | --- | --- | --- |
| f. Buka `/kamar/CONTOH-01` di HP lewat URL Cloud Run, tanpa login | Halaman tampil dengan label simulasi, foto, judul, tipe, harga, dan rincian | Tanpa login. Label "Data simulasi, bukan data Kost Umik Susi. Status hunian simulasi.", foto "FOTO CONTOH", "Kamar CONTOH-01", "Standar", "Rp750.000 per bulan", Letak "Rumah depan", AC "Tidak ada", Fasilitas "Kasur, Lemari, Meja belajar" (`hp-halaman.jpg`) | Lulus |
| g, percobaan 10.08. Tempel tautan di WhatsApp lalu kirim | Pratinjau dengan judul, harga, dan foto | Pesan terkirim dengan kartu berisi nama domain dan URL saja, tanpa judul halaman, harga, atau foto. Kartu itu tetap begitu sesudah percobaan 10.11 (`whatsapp-pratinjau.jpg`, `whatsapp-terkirim.jpg`) | Tanpa pratinjau, lihat log di bawah |
| g, percobaan 10.11, sebelum kirim | Kotak pratinjau dengan judul, harga, dan foto | Potongan foto "FOTO CONTOH", judul "Kamar CONTOH-01 (Standar) \| Kost Umik Susi", "Rp750.000 per bulan. Tipe Standar, ..." dan nama domain (`whatsapp-pratinjau.jpg`) | Lulus |
| g, percobaan 10.11, sesudah kirim | Kartu terkirim dengan judul, harga, dan foto | Foto "FOTO CONTOH" utuh, judul "Kamar CONTOH-01 (Standar) \| Kost Umik Susi", deskripsi lengkap "Rp750.000 per bulan. Tipe Standar, rumah depan, tanpa AC. Fasilitas: Kasur, Lemari, Meja belajar. Data simulasi, bukan data Kost Umik Susi.", dikirim 10.11 (`whatsapp-terkirim.jpg`) | Lulus |

Gerbang langkah g terpenuhi: pratinjau menampilkan judul, harga, dan foto.

**Log Cloud Run untuk percobaan 10.08**, dibaca dengan `gcloud logging read` (hanya baca). Waktu dalam WIB (UTC+7):

| Waktu | Permintaan | User agent | Jawaban |
| --- | --- | --- | --- |
| 09.56.33 | instans `…a919` dinyalakan, alasan `DEPLOYMENT_ROLLOUT` | | |
| 10.08.08 | `GET /kamar/CONTOH-01`, dari alamat IP yang sama dengan HP | `WhatsApp/2.2644.101 W` | 200, 44 ms, 19 836 byte |
| 10.08.09 | `GET /foto/CONTOH-01/<photoId>/og.jpg` | `WhatsApp/2.2644.101 W` | 200, 119 ms, 30 236 byte |
| 10.11.01 dan 10.11.02 | `GET /kamar/CONTOH-01`, dua kali | `WhatsApp/2.23.20.0` | 200, 54 ms dan 38 ms, 4 448 byte |
| 10.11 | `GET /foto/.../og.jpg`; `GET /favicon.ico` | `WhatsApp/2.23.20.0` | 200; 404 |

- Tidak ada "Starting new instance" lain sampai 10.20 WIB. Instans yang sama sudah melayani permintaan sejak 10.05 WIB. Log tidak mendukung dugaan cold start.
- Permintaan ulang dengan kedua user agent itu sesudahnya mendapat HTML yang sama: 19 438 byte tanpa kompresi, sekitar 4 030 byte dengan gzip, dengan `<title>`, `og:title`, dan `og:image` di `<head>`. Selisih ukuran di log diduga karena kompresi.
- Kesimpulan apa adanya: pada 10.08 server menjawab halaman dan gambar dengan benar. Log tidak cukup untuk memastikan kenapa pesan 10.08 terkirim tanpa pratinjau. Dugaan **[belum terverifikasi]**: WhatsApp hanya melampirkan pratinjau yang sudah selesai dimuat saat pesan dikirim, dan pesan 10.08 terkirim pada detik yang sama dengan permintaan halaman. Dicatat di Risks `design.md` sebagai pengetahuan, bukan cacat. Konfigurasi layanan tidak diubah.
- Temuan lain di log: setiap permintaan `/foto/...` diikuti `MaxListenersExceededWarning: Possible EventEmitter memory leak detected. 11 error/close listeners`. Tidak diselidiki di task ini (keputusan pemilik repo); dijadikan task tersendiri sebelum task 24.

### Langkah h: ubah data tanpa build ulang

Harga kamar contoh diubah lewat `updateRoom("CONTOH-01", { monthlyPrice })` dari `web/lib/server/rooms.ts`. Ini fungsi yang sama dengan yang dipakai skrip pengisian. Pemanggilnya skrip kecil di scratchpad, tidak di-commit, dijalankan dari `web` dengan `npx tsx --conditions=react-server --tsconfig tsconfig.json`. Variabel wajib dipasang hanya untuk proses itu, tanpa variabel emulator, dengan Application Default Credentials. Halaman diminta dengan `curl` memakai UA WhatsApp (`WhatsApp/2.2644.101 W`) dan UA browser HP. Revisi layanan dibaca dengan `gcloud run services describe` (hanya baca).

| Langkah | Yang diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- |
| Sebelum diubah | Rp750.000; revisi `kost-web-00001-kl2` | "Rp750.000 per bulan" 8 kali di HTML; revisi siap terakhir dan revisi trafik `kost-web-00001-kl2` | Lulus |
| Harga diubah ke 775000 (11.14 WIB) | Skrip selesai tanpa error | "Setting CONTOH-01 monthlyPrice to 775000. Done.", kode keluar 0 | Lulus |
| Halaman sesudah diubah | Harga di halaman dan metadata berubah tanpa build atau deploy ulang | UA WhatsApp: "Rp775.000 per bulan" 8 kali; `description` dan `og:description` di `<head>` diawali "Rp775.000 per bulan.". UA browser: "Rp775.000 per bulan" 8 kali, `description` (di-stream ke `<body>`, sesuai temuan task 19) diawali "Rp775.000 per bulan.", tanpa "Rp750.000". Revisi tetap `kost-web-00001-kl2` | Lulus |
| Harga dikembalikan ke 750000 (11.15 WIB) | Skrip selesai tanpa error | "Setting CONTOH-01 monthlyPrice to 750000. Done.", kode keluar 0 | Lulus |
| Halaman sesudah dikembalikan | Rp750.000 lagi, cocok dengan `data/simulated/sample-room.json` | UA WhatsApp: "Rp750.000 per bulan" 8 kali, `description` di `<head>` diawali "Rp750.000 per bulan."; UA browser: "Rp750.000 per bulan" 8 kali, `og:description` diawali "Rp750.000 per bulan.". Revisi tetap `kost-web-00001-kl2` | Lulus |

Gerbang langkah h terpenuhi: data yang diubah tampil di halaman dan metadata tanpa build ulang dan tanpa deploy ulang. Pratinjau di WhatsApp tidak diperiksa ulang, karena WhatsApp menyimpan pratinjau yang sudah pernah tampil (task 23 langkah h).

### Akhir task 23

- Layanan `kost-web` dibiarkan berjalan (keputusan pemilik repo), dengan revisi `kost-web-00001-kl2`, paling banyak 2 instans.
- Kamar `CONTOH-01` tetap ada di Firestore dengan harga 750000.
- `npm run test:all` sesudah langkah h:
  - Percobaan pertama, di latar belakang: uji unit lulus (16 berkas, 315 test), tetapi uji emulator dihentikan Claude Code karena memori laptop menipis. Itu bukan kegagalan test.
  - Percobaan kedua, sesudah pemilik repo menutup aplikasi berat: lulus, unit 16 berkas / 315 test, emulator 12 berkas / 201 test, kode keluar 0.
  - Memori laptop 8.101 MB. Sebelum uji tersisa 1.585 MB. Selama uji, sisa terendah 975 MB, `java` paling banyak 318 MB, dan `node` paling banyak 570 MB (dicatat tiap 5 detik).

## Task 60 — `MaxListenersExceededWarning` di route foto (19 November 2026)

Temuan task 23: di log Cloud Run, setiap permintaan `/foto/...` diikuti dua peringatan "11 error listeners" dan "11 close listeners added to [PassThrough]". Jawabannya tetap 200.

Pemilik repo memilih pilihan 2: terima sebagai perilaku pustaka, dengan empat syarat:

- terbukti tidak bocor;
- test lulus tanpa menyembunyikan peringatan;
- catatan di Risks;
- draf laporan untuk pemelihara.

Dependensi tidak diubah dan layanan tidak di-deploy ulang.

### Reproduksi

Test emulator pertama, `photo-route-listeners.test.ts` versi awal, menyajikan foto 512 KB (byte buatan yang deterministik) tiga kali lewat `GET` route. Test itu mengumpulkan peringatan lewat `process.on("warning")`. Test gagal empat kali berturut-turut dengan `expected [ …(6) ] to deeply equal []`: enam peringatan, dua per permintaan, sama dengan yang terlihat di Cloud Run.

### Diagnosis

Penyebabnya dicari dengan pelacak sementara di scratchpad, dimuat lewat `NODE_OPTIONS=--require`, tidak di-commit. Pelacak itu membungkus `on`, `addListener`, dan `prependListener` pada `EventEmitter`, lalu mencatat pemanggil setiap pendengar `error` per stream.

- Pemancarnya adalah body respons yang dibuat `node-fetch` (`PassThrough`, `node-fetch/src/index.js:253`).
- Kode kita memanggil `createReadStream()` sekali per permintaan. `withDeadline` tidak memasang pendengar.
- `Readable.toWeb` saja tidak menumpuk (dicoba terpisah).
- `validation: false` tidak mengubah jumlahnya.

| Urutan | Asal | Jumlah |
| --- | --- | --- |
| 1–4 | `pipeline` milik `node-fetch` sendiri (body sebagai tujuan) | 4 |
| 5 | konstruktor `Body` milik `node-fetch` (`body.js:83`) | 1 |
| 6 | `teeny-request` 11.1.1, `responseStream.on('error')` (`build/src/index.js:470`) | 1 |
| 7–9 | `@google-cloud/storage` 8.4.0, `pipeline(rawResponseStream, ...)` (`file.js:1134`) | 3 |
| 10–11 | `teeny-request`, `pipeline(responseStream, requestStream)` (`index.js:461`) | 2 |

### Pengukuran heap

Skrip `photo-heap.ts` di scratchpad (tidak di-commit) dijalankan dari `web` di dalam `firebase emulators:exec --only firestore,storage --project demo-kost-umik-susi`, lewat `npx tsx --conditions=react-server --tsconfig tsconfig.json`.

- Skrip membuat kamar publik dengan satu objek, lalu memanggil `GET` route dan membaca body sampai habis. Isi tiap jawaban dicocokkan dengan objek yang disimpan.
- Pemanasan 20 permintaan.
- Sebelum tiap titik ukur, skrip memanggil `setImmediate` dan menjalankan `gc()` tiga kali dengan jeda 50 ms. `global.gc` tidak tersedia lewat `tsx`, jadi `gc` diambil lewat `v8.setFlagsFromString("--expose-gc")` dan `vm.runInNewContext("gc")`.
- Node 24.16.0.

**Pengukuran 1: 520 permintaan, foto 512 KB.** Kriteria ditetapkan sebelum mengukur: heap paling banyak naik 10 MB, dan lima titik ukur tidak naik terus.

| Titik | heapUsed MB | rss MB | external MB | arrayBuffers MB | Pendengar baru di `process` | Soket agent | Peringatan (kumulatif) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sesudah pemanasan | 43,98 | 162,28 | 10,32 | 5,73 | 0 | 1 | 40 |
| +100 | 40,31 | 163,60 | 10,32 | 5,73 | 0 | 1 | 240 |
| +200 | 40,49 | 176,45 | 10,32 | 5,73 | 0 | 1 | 440 |
| +300 | 40,72 | 173,22 | 10,32 | 5,73 | 0 | 1 | 640 |
| +400 | 40,83 | 166,82 | 10,32 | 5,73 | 0 | 1 | 840 |
| +500 | 41,16 | 168,00 | 10,32 | 5,73 | 0 | 1 | 1040 |

Batas 10 MB terpenuhi. Namun, titik +100 sampai +500 naik terus sebesar 0,85 MB. Claude berhenti dan melapor, lalu pemilik repo menyetujui pengukuran 2 dan menetapkan aturan keputusan sebelum mengukur:

- **A:** heap foto besar mendatar, yaitu tiga titik terakhir naik kurang dari 1 MB, atau lajunya tidak lebih dari dua kali laju objek kecil. Task 60 ditutup.
- **B:** heap terus naik dan lajunya lebih dari dua kali laju objek kecil. Claude mengambil heap snapshot, lalu berhenti.
- **C:** tidak masuk A atau B dengan jelas. Task 60 ditutup sesuai A, kesimpulannya diberi tanda [belum terverifikasi], dan pemantauan memori di Cloud Run ditambahkan.

Laju dihitung sebagai (heapUsed +3.000 − heapUsed +500) / 2.500, dan "terus naik" berarti setiap titik lebih tinggi dari titik sebelumnya.

**Pengukuran 2: 3.000 permintaan, titik ukur tiap 500.** Dua proses terpisah dijalankan dengan skrip dan jumlah yang sama. Pada keduanya, 3.020 jawaban berstatus 200 dan isinya cocok, dengan kode keluar 0. Foto besar butuh 244 detik dan objek kecil 198 detik.

| Titik | Foto 512 KB: heapUsed MB | rss MB | Peringatan | Objek 64 byte: heapUsed MB | rss MB | Peringatan |
| --- | --- | --- | --- | --- | --- | --- |
| sesudah pemanasan | 44,00 | 161,66 | 40 | 43,59 | 144,25 | 0 |
| +500 | 41,22 | 166,68 | 1040 | 45,09 | 222,38 | 0 |
| +1.000 | 41,30 | 183,79 | 2040 | 45,16 | 231,36 | 0 |
| +1.500 | 41,34 | 169,17 | 3040 | 43,35 | 232,62 | 0 |
| +2.000 | 41,36 | 188,72 | 4040 | 41,25 | 233,15 | 0 |
| +2.500 | 41,39 | 154,63 | 5040 | 41,27 | 232,72 | 0 |
| +3.000 | 41,42 | 134,34 | 6040 | 41,33 | 248,55 | 0 |
| Laju +500 → +3.000 | +0,08 KB per permintaan | | | −1,54 KB per permintaan | | |
| Tiga titik terakhir naik | 0,06 MB (mendatar) | | | 0,08 MB | | |
| Terus naik | ya | | | tidak | | |

Pada kedua proses, `external` (10,32 dan 9,82 MB), `arrayBuffers` (5,73 dan 5,23 MB), pendengar baru di `process` (0), dan soket agent (1) tetap di semua titik ukur.

**Keputusan: C.** Syarat A terpenuhi karena heap foto besar mendatar. Namun, foto besar juga terus naik, dengan laju di atas 0 sementara laju objek kecil di bawah 0, sehingga secara formal masuk syarat B juga. Karena hasilnya masuk dua aturan sekaligus, hasil ini dianggap tidak masuk A atau B dengan jelas. Kesimpulan "perilaku pustaka, bukan kebocoran" karena itu diberi tanda **[belum terverifikasi]**, dan pemantauan grafik memori `kost-web` di Cloud Run setelah demo dicatat untuk tasks spec `gcp-deployment` saat spec itu dibuat. Heap snapshot (aturan B) tidak diambil.

### Test yang lulus

`web/tests/emulator/photo-route-listeners.test.ts` ditulis ulang tanpa `setMaxListeners`, tanpa penyaring peringatan, dan tanpa `skip`.

- Sebelum permintaan pertama, test menghitung pendengar pada objek yang hidup lama:
  - `process`;
  - `http.globalAgent` dan `https.globalAgent`;
  - agent di `pool` milik `teeny-request`, beserta jumlahnya;
  - jumlah terbanyak pada satu soket bebas.
- Lalu 20 permintaan foto 512 KB, masing-masing harus berstatus 200 dengan isi yang cocok.
- Sesudah `setImmediate`, tidak satu pun hitungan itu boleh bertambah.

Hasil:

- Test lulus (1 test). Dengan stderr Vitest diarahkan ke berkas di dalam `emulators:exec`, 40 baris `MaxListenersExceededWarning` tetap tercetak.
  - Tanpa pengarahan itu, stderr tidak sampai ke keluaran PowerShell. Itu soal penyaluran keluaran, bukan penyaringan.
  - `vitest/suppress-warnings.cjs` hanya membuang enam pesan experimental tertentu.
- **Percobaan negatif:** `process.on("exit", () => {})` disisipkan di dalam loop permintaan. Test gagal dengan `expected { process: { before: 14, after: 34 } } to deeply equal {}`. Berkas lalu dikembalikan dari salinan scratchpad, dan `diff` dengan salinan itu kosong.

### Reproduksi minimal untuk draf laporan

Skrip `gcs-repro.mjs` di scratchpad hanya memakai `@google-cloud/storage` 8.4.0. Skrip itu menyimpan satu objek, lalu membacanya tiga kali dengan `createReadStream()`, terhadap Firebase Storage emulator (`emulators:exec --only storage --project demo-repro`).

- Objek 524.288 byte: 6 peringatan, kode keluar 0.
- Objek 64 byte: 0 peringatan, kode keluar 0.

Draf laporan ada di `docs/testing/draf-laporan-google-cloud-storage.md` dan belum dikirim.

### Akhir task 60

- `npx tsc --noEmit` dan `npx eslint .` bersih.
- `npm run test:all` lulus: unit 16 berkas / 315 test, emulator 13 berkas / 202 test, kode keluar 0. Sebelum uji, memori tersisa 1.493 MB dari 8.101 MB.
- Dependensi, konfigurasi layanan, dan revisi `kost-web-00001-kl2` tidak berubah.

## Keputusan sebelum task 24 (19 November 2026)

Sebelum task 24, pemilik repo menetapkan tiga hal:

- batas waktu Firebase Authentication 10 detik (T22);
- aturan penghapusan cookie (T23);
- keluar yang tetap menghapus cookie bila pencabutan gagal (T24, kriteria 8.17).

Ketiganya dicatat di requirements, design, tasks, dan `docs/keputusan.md` (commit `a33bfbb`).

Temuan dari kode `firebase-admin` 14.5.1 yang memengaruhi cara test ditulis:

- **Pencabutan selalu diperiksa di emulator.** Di emulator, `verifyIdToken` dan `verifySessionCookie` memeriksa pencabutan walaupun `checkRevoked` bernilai false (`base-auth.js`, `checkRevoked || isEmulator`). Argumen `checkRevoked: true` karena itu dijaga test unit dengan tiruan.
- **Pencabutan beresolusi detik.** Pencabutan memakai `auth_time * 1000 < tokensValidAfterTime`. Login dan pencabutan pada detik yang sama tidak terhitung dicabut.
- **Host emulator Authentication dibaca sekali.** Host dibaca saat objek `Auth` dibuat (`auth-api-request.js`). Test "tidak terjangkau" memakai app terpisah yang menunjuk ke port tertutup atau server diam (`tests/emulator/unreachable-auth.ts`).
- **Batas bawaan SDK.** Admin SDK memakai batas 25 detik per panggilan Authentication (`FIREBASE_AUTH_TIMEOUT`).
- **Tanda tangan tidak diperiksa.** Emulator menerima token tanpa tanda tangan, jadi 8.14 tetap "belum diuji".

Untuk test emulator, stdout dan stderr Vitest diarahkan ke berkas di dalam `emulators:exec`. Tanpa itu, pesan kegagalan tidak sampai ke keluaran PowerShell (pelajaran task 60).

## Task 24 — Akun pengelola untuk test dan `createSession` (19 November 2026)

Berkas:

- `web/lib/server/auth.ts`: konstanta sesi, `authCall` (batas waktu 10 detik dan penggolongan error), `isInvalidAuthError`, `createSession`.
- `web/lib/server/errors.ts`: `AUTH_UNAVAILABLE_MESSAGE`.
- `web/lib/server/firebase.ts`: ekspor tipe `DecodedIdToken`.
- `web/tests/emulator/auth-accounts.ts`: membuat akun dengan atau tanpa claim `admin`, dengan email `@example.test` dan kata sandi acak yang dibuat saat test berjalan. ID token diambil lewat REST emulator.
- `web/tests/emulator/unreachable-auth.ts`: port tertutup, server diam, dan `authAt(port)`.
- `web/tests/emulator/auth-create-session.test.ts`: 12 test.
- `web/tests/auth.test.ts`: 19 test unit.

`createSession` mengembalikan nama, isi, dan atribut cookie. Pemasangannya dikerjakan aksi tukar token di task 28.

### Test

| Kasus | Yang diharapkan | Hasil |
| --- | --- | --- |
| Admin, login baru (8.1) | Cookie `__session`, `HttpOnly`, `Secure`, `SameSite=lax`, `Path=/`, `maxAge` 604800; isinya lolos `verifySessionCookie`, dengan `exp − iat` = 604800 | Lulus |
| Login 4 menit lalu | Diterima | Lulus |
| Token sampah, token kosong, token proyek lain, token kedaluwarsa, akun dihapus (8.2) | `UNAUTHENTICATED`, tanpa cookie | Lulus |
| Login lebih dari 5 menit lalu (8.3) | `UNAUTHENTICATED`, pesan "Waktu masuk sudah lebih dari 5 menit lalu..." | Lulus |
| Akun tanpa claim, dan claim `"true"` berupa teks (8.4) | `UNAUTHENTICATED`, pesan "Akun ini tidak punya akses pengelola." | Lulus |
| Authentication di port tertutup (8.16) | `SERVICE_UNAVAILABLE` | Lulus |
| Authentication diam (8.16, T22) | `SERVICE_UNAVAILABLE` setelah sekitar 10 detik | Lulus |
| Unit: `verifyIdToken(idToken, true)`; cookie tidak diminta bila claim tidak ada; penggolongan kode error; batas 10 detik dengan timer tiruan | Sesuai | Lulus |

Waktu login yang lama dan token yang kedaluwarsa diuji dengan memajukan `Date` saja (`vi.useFakeTimers({ toFake: ["Date"] })`). Emulator tetap memakai jam sungguhan.

### Percobaan negatif

`auth.ts` disalin ke scratchpad sebelum setiap percobaan. Sesudahnya berkas dikembalikan dari salinan itu, dan `diff` kosong setiap kali.

| Perubahan sementara | Hasil test emulator |
| --- | --- |
| (a) Pemeriksaan claim `admin` dihapus | 2 gagal: "rejects an account without the admin claim (8.4)" dan "rejects an admin claim that is not exactly true (8.4)", `expected undefined to be an instance of AppError` |
| (b) Pemeriksaan waktu login dihapus | 1 gagal: "rejects a sign-in made more than 5 minutes ago (8.3)" |
| (c) `secure: false` | 1 gagal: atribut cookie, `expected { httpOnly: true, secure: false, … } to deeply equal { httpOnly: true, secure: true, … }` |

### Akhir task 24

- `npx tsc --noEmit` dan `npx eslint .` bersih.
- `npm run test:all`, percobaan pertama (sisa memori 1.471 MB): uji unit lulus (17 berkas, 334 test). Uji emulator gagal 1 dari 214, di test lama `storage-unreachable.test.ts`, "fails openObjectStream with UPSTREAM_ERROR at the read deadline": terukur "9.9 s", sedangkan batas bawahnya 9,9 detik.
  - Test itu tidak tersentuh task 24, dan lulus saat dijalankan sendiri (4 test).
  - Dugaan **[belum terverifikasi]**: test mulai mengukur waktu sesudah `openObjectStream` dipanggil, karena argumen `timed(...)` dievaluasi lebih dulu. Akibatnya, waktu terukur bisa sedikit di bawah batas waktu saat laptop sibuk.
  - Perbaikan test itu diusulkan terpisah dan menunggu persetujuan.
- `npm run test:all`, percobaan kedua (sisa memori 1.375 MB): lulus, unit 17 berkas / 334 test, emulator 14 berkas / 214 test, kode keluar 0.
- **Izin proyek sungguhan yang ditemukan** (belum dijalankan, **[belum terverifikasi]**): service account `kost-web` butuh izin Firebase Authentication untuk `verifyIdToken` dengan pemeriksaan pencabutan (`getUser`) dan `createSessionCookie`, misalnya `roles/firebaseauth.admin`. Metode masuk email dan kata sandi juga harus aktif. Keduanya dijadwalkan di spec 12 (`docs/setup-gcp.md`).

## Task 25 — `getSession`, `requireAdmin`, dan `destroySession` (19 November 2026)

Berkas:

- `web/lib/server/auth.ts`: `checkSessionCookie`, `getSession`, `clearSessionCookie`, `requireAdmin`, `destroySession`, dan tipe `SessionCheck`.
- `web/tests/helpers/cookie-store.ts`: tiruan penyimpan cookie untuk `vi.mock("next/headers")`.
- `web/tests/emulator/auth-session.test.ts`: 18 test.
- `web/tests/auth.test.ts`: ditambah 4 test unit, jadi 23 test.

Hasil `checkSessionCookie`:

- `valid` dengan `uid`;
- `none` dengan `clearCookie`;
- `unavailable`.

`clearCookie` bernilai true hanya bila ada cookie dan Admin SDK menyatakannya tidak sah, atau claim `admin`-nya bukan `true` (T23). `requireAdmin` tidak menghapus cookie, karena halaman tidak boleh mengubah cookie.

### Test

| Kasus | Yang diharapkan | Hasil |
| --- | --- | --- |
| Cookie admin sah | `valid` dengan uid akun | Lulus |
| Tanpa cookie | `none`, tidak ada yang dihapus | Lulus |
| String sampah, cookie proyek lain, ID token sebagai cookie | `none`, dihapus | Lulus |
| Cookie kedaluwarsa (`Date` dimajukan melewati `exp`) | `none`, dihapus | Lulus |
| Akun dinonaktifkan, akun dihapus | `none`, dihapus | Lulus |
| Cookie akun tanpa claim `admin` (dibuat langsung dengan Admin SDK) | `none`, dihapus | Lulus |
| Claim dicabut sesudah login | Masih `valid`, karena claim tersimpan di cookie. Sesudah token dicabut: `none`, dihapus | Lulus; sesuai Risks "Claim melekat di cookie" |
| Authentication di port tertutup; Authentication diam (T22) | `unavailable`, bukan `none`; pada server diam setelah sekitar 10 detik | Lulus |
| `destroySession` (8.6, 8.7) | `revoked: true`, cookie dihapus. Cookie lama ditolak, cookie perangkat lain akun itu juga ditolak, dan masuk lagi tetap bisa | Lulus |
| `destroySession` saat Authentication di port tertutup (8.17) | `revoked: false`, cookie tetap dihapus. Log memuat "revoking the session tokens failed", tanpa uid, email, atau isi cookie | Lulus |
| `destroySession` saat Authentication diam (8.17, T22) | `revoked: false` setelah batas waktu, cookie tetap dihapus. Cookie itu masih sah di tempat lain, karena pencabutan tidak terjadi | Lulus |
| `requireAdmin` | Sah: sesi. Tanpa sesi: error dengan digest `NEXT_REDIRECT;replace;/pengelola/masuk;...`. Tidak bisa diperiksa: `AppError` `SERVICE_UNAVAILABLE`, cookie tidak disentuh | Lulus |
| Unit | `verifySessionCookie(value, true)`; dicabut menjadi `none` dan dihapus; kegagalan lain menjadi `unavailable`; tanpa cookie, Authentication tidak dipanggil | Lulus |

Test pencabutan menunggu sampai detik berganti setelah login, karena pencabutan beresolusi detik.

### Percobaan negatif

`auth.ts` disalin ke scratchpad. Sesudah setiap percobaan berkas dikembalikan, dan `diff` kosong setiap kali.

| Perubahan sementara | Hasil |
| --- | --- |
| (a) Pemeriksaan claim `admin` di `checkSessionCookie` dihapus | Emulator: 1 gagal, "refuses a cookie of an account without the admin claim and clears it" (`expected { status: 'valid', … } to deeply equal { status: 'none', clearCookie: true }`) |
| (b) Cookie dipalsukan: `verifySessionCookie` diganti dengan pembacaan isi cookie tanpa verifikasi | Emulator: 12 dari 18 gagal, antara lain string sampah, cookie proyek lain, ID token sebagai cookie, kedaluwarsa, akun dinonaktifkan, akun dihapus, pencabutan, dan Authentication tidak terjangkau |
| (c) `revokeRefreshTokens` dilewati di `destroySession` | Emulator: 3 gagal, yaitu test 8.7 (cookie lama masih `valid`) dan dua test 8.17 (`revoked: true`, padahal Authentication mati) |
| (d) `verifySessionCookie(value, false)` | Unit: 1 dari 23 gagal ("verifies the cookie with checkRevoked set to true"). Emulator: 18 dari 18 tetap lulus, karena emulator selalu memeriksa pencabutan. Argumen ini hanya dijaga test unit |

### Akhir task 25

- `npx tsc --noEmit` dan `npx eslint .` bersih.
- `npm run test:all` lulus pada percobaan pertama: unit 17 berkas / 338 test, emulator 15 berkas / 232 test, kode keluar 0. Sebelum uji, memori tersisa 1.535 MB.
- **Izin proyek sungguhan yang ditemukan** (belum dijalankan, **[belum terverifikasi]**): selain izin di task 24, `destroySession` butuh izin untuk `revokeRefreshTokens`, yang mengubah data pengguna Authentication. Ini termasuk dalam peran admin Firebase Authentication, bukan peran baca saja.

## Task 26 — `adminAction()` (19 November 2026)

Berkas:

- `web/lib/server/admin-action.ts`: `adminAction(schema, handler, revalidate)` dan tipe `ActionResult`.
- `web/tests/emulator/helpers.ts`: `emulatorContents()`, yang mengambil semua dokumen Firestore beserta isinya dan semua objek bucket foto dengan MD5-nya.
- `web/tests/emulator/admin-action.test.ts`: 12 test.

Urutan kerja `adminAction`:

1. `getSession()`;
2. bila `unavailable`: `SERVICE_UNAVAILABLE`, cookie tidak disentuh;
3. bila `none`: cookie dihapus bila `clearCookie`, lalu `UNAUTHENTICATED`;
4. `schema.safeParse`: bila gagal, `VALIDATION_ERROR` dengan `details`;
5. `handler`: `AppError` diteruskan, error lain menjadi `INTERNAL_ERROR` dengan pesan tetap, dan log hanya memuat nama error;
6. `revalidate` hanya sesudah berhasil.

`revalidate` adalah tiruan `vi.fn` sampai task 36.

### Test

Handler test menulis satu dokumen ke Firestore dan satu objek ke Storage, jadi setiap kali handler berjalan, isi emulator berubah. Pada setiap penolakan, test memastikan handler tidak dipanggil, `revalidate` tidak dipanggil, dan `emulatorContents()` sama persis sebelum dan sesudah.

| Kasus | Yang diharapkan | Hasil |
| --- | --- | --- |
| Sesi admin sah (9.7) | `{ ok: true, data }`; handler mendapat masukan dan sesi; `revalidate` dipanggil sekali dengan masukan dan data; dokumen tertulis; cookie tidak dihapus | Lulus |
| Tanpa cookie (9.3) | `UNAUTHENTICATED`, tidak ada yang dihapus | Lulus |
| String sampah, cookie proyek lain (9.4) | `UNAUTHENTICATED`, cookie dihapus | Lulus |
| Cookie dicabut (9.4) | `UNAUTHENTICATED`, cookie dihapus | Lulus |
| Cookie kedaluwarsa, akun tanpa claim (9.5, T23) | `UNAUTHENTICATED`, cookie dihapus | Lulus |
| Authentication di port tertutup (9.15) | `SERVICE_UNAVAILABLE` dengan pesan coba lagi; cookie tetap ada dengan isi yang sama | Lulus |
| Authentication diam (9.15, T22) | `SERVICE_UNAVAILABLE` setelah sekitar 10 detik; cookie tetap | Lulus |
| Masukan tidak sah (9.6) | `VALIDATION_ERROR` dengan `details` untuk `note` dan kolom tak dikenal `lain`; cookie tidak dihapus | Lulus |
| Handler melempar `Error` yang pesannya memuat isi cookie (9.8) | `INTERNAL_ERROR` dengan pesan tetap. Hasil tidak memuat isi cookie, pesan asli, atau baris stack. Log hanya "Panel action failed (Error).", juga tanpa cookie atau pesan asli. `revalidate` tidak dipanggil, isi emulator tetap | Lulus |
| Handler melempar `AppError` `DUPLICATE_ROOM_CODE` (9.9) | Kode dan pesannya diteruskan; `revalidate` tidak dipanggil | Lulus |

### Percobaan negatif

`admin-action.ts` disalin ke scratchpad. Sesudah setiap percobaan berkas dikembalikan, dan `diff` kosong setiap kali.

| Perubahan sementara | Hasil |
| --- | --- |
| (a) Pemeriksaan sesi dilewati (sesi palsu dianggap sah) | 9 dari 12 gagal. Pada semua penolakan muncul `expected "vi.fn()" to not be called at all, but actually been called 1 times`, artinya handler berjalan. Test berhasil juga gagal karena uid-nya bukan uid akun |
| (b) Cookie juga dihapus saat sesi tidak bisa diperiksa | 2 gagal, yaitu port tertutup dan server diam: `expected [ '__session' ] to deeply equal []` |
| (c) Pesan error asli ditambahkan ke `INTERNAL_ERROR` | 1 gagal, yaitu test kebocoran 9.8 |

### Akhir task 26

- `npx tsc --noEmit` dan `npx eslint .` bersih.
- `npm run test:all` lulus pada percobaan pertama: unit 17 berkas / 338 test, emulator 16 berkas / 244 test, kode keluar 0. Sebelum uji, memori tersisa 1.193 MB.
- Izin proyek sungguhan: tidak ada yang baru selain yang tercatat di task 24 dan 25.

## Task 27 — `requireAdminRequest()` (19 November 2026)

Berkas:

- `web/lib/server/admin-action.ts`: `requireAdminRequest(request)`, `FORBIDDEN_ORIGIN_MESSAGE`, `CLEAR_SESSION_COOKIE`.
- `web/tests/emulator/admin-request.test.ts`: 14 test.

Urutan kerja:

1. **`Origin`.** Ditolak 403 bila `Origin` tidak ada, bernilai `null`, tidak bisa diurai, atau host-nya tidak sama dengan header `Host`. Bila header `Host` tidak ada, cadangannya `new URL(request.url).host` **[turunan]**. Perbandingan host tidak membedakan huruf besar dan kecil.
2. **Sesi.** Cookie `__session` dibaca dari header `Cookie` permintaan, lalu diperiksa `checkSessionCookie`.
   - Sah: lolos.
   - `none`: 401. Bila `clearCookie`, jawaban membawa `Set-Cookie: __session=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax`.
   - `unavailable`: 503 tanpa `Set-Cookie`.

Semua penolakan memakai `errorResponse`: body kontrak 1.3, JSON, dan `Cache-Control: no-store`.

### Test

| Kasus | Yang diharapkan | Hasil |
| --- | --- | --- |
| Tanpa `Origin`, `Origin: null`, situs lain, nama sama tetapi port lain, bukan URL (9.13) | 403 `FORBIDDEN`, body kontrak, JSON, `no-store`, tanpa `Set-Cookie` | Lulus |
| `Origin` salah, cookie admin sah, Authentication di port tertutup | 403, bukan 503, dan `getAdminAuth` tidak dipanggil sama sekali (penghitung panggilan 0) | Lulus |
| `Origin` salah dengan sesi admin sah | 403 | Lulus |
| Tanpa cookie (9.14) | 401 `UNAUTHENTICATED`, tanpa `Set-Cookie` | Lulus |
| Cookie sampah di antara cookie lain; akun tanpa claim (9.14, T23) | 401, cookie dihapus lewat `Set-Cookie` | Lulus |
| Authentication di port tertutup; Authentication diam (9.16, T22) | 503 `SERVICE_UNAVAILABLE` dengan pesan coba lagi, tanpa `Set-Cookie`; pada server diam setelah sekitar 10 detik | Lulus |
| Admin sah dari `Origin` yang sama, termasuk huruf besar | Lolos dengan uid akun | Lulus |

### Percobaan negatif

`admin-action.ts` disalin ke scratchpad. Sesudah setiap percobaan berkas dikembalikan, dan `diff` kosong setiap kali.

| Perubahan sementara | Hasil |
| --- | --- |
| (a) Sesi diperiksa sebelum `Origin` | 1 gagal: "answers 403, not 503, and never asks Authentication, when the Origin is wrong and Authentication is down", `expected 503 to be 403` |
| (b) Permintaan tanpa `Origin` diterima | 1 gagal: "answers 403 FORBIDDEN without an Origin header", `expected 401 to be 403` |

### Akhir task 27

- `npx tsc --noEmit` dan `npx eslint .` bersih.
- `npm run test:all` lulus pada percobaan pertama: unit 17 berkas / 338 test, emulator 17 berkas / 258 test, kode keluar 0. Sebelum uji, memori tersisa 1.416 MB.
- Izin proyek sungguhan: tidak ada yang baru. Catatan untuk spec 12: perbandingan `Origin` memakai header `Host` yang diteruskan Cloud Run. Bila kelak memakai domain kustom atau load balancer, perlu dibuktikan bahwa header itu tetap sama dengan host di browser **[belum terverifikasi]**.

## Perbaikan cara ukur waktu di test batas waktu (20 November 2026)

Diminta pemilik repo setelah kegagalan tipis di `test:all` pertama task 24. Saat itu `storage-unreachable.test.ts` terukur 9,9 detik terhadap batas bawah 9,9 detik.

**Penyebab.** Pola lama `timed(openObjectStream(path))` memulai jam sesudah pemanggilan dimulai. Argumen dievaluasi lebih dulu, jadi bagian sinkron pemanggilan tidak ikut terhitung. Bagian itu mencakup `getConfig()`, `bucket()`, pemasangan timer `withDeadline`, dan bagian sinkron `file.getMetadata()`. Pola yang sama ada di `rooms-unreachable.test.ts`.

**Skrip pembanding di scratchpad** (Node 24.16.0, batas 1.000 ms, kerja sinkron 150 ms sesudah timer dipasang, 3 kali):

| Cara ukur | Hasil |
| --- | --- |
| Pola lama: jam dimulai sesudah pemanggilan | 852,1 sampai 859,8 ms, di bawah batas |
| Pola baru: jam dimulai sebelum pemanggilan | 1.002,7 sampai 1.014,3 ms |
| Kerja sinkron sebelum jam dan sebelum timer, dalam tick yang sama | 1.006,8 sampai 1.014,6 ms |

Baris ketiga menguji dugaan saya bahwa timer dihitung dari waktu loop yang di-cache. Dugaan itu **tidak terbukti**: timer tidak berbunyi lebih awal, jadi alasan itu tidak dipakai. Skrip kedua menjalankan 2.000 timer 20 ms, dan tidak satu pun berbunyi sebelum 20 ms; yang tercepat 26,7 ms.

**Perubahan:**

- `web/tests/helpers/deadline-timing.ts` (baru):
  - `timeCall(() => call())` dan `timeResolved(() => call())` mengambil `performance.now()` sebelum pemanggilan;
  - `expectNotBeforeDeadline(ms, deadlineMs)`;
  - `EARLY_TIMER_TOLERANCE_MS = 5`. Alasannya tertulis di berkas: timer Node berhitung dalam milidetik utuh, sedangkan `performance.now()` punya pecahan, jadi pembulatan saja bisa membuatnya tampak sampai 1 ms lebih awal. Mesin yang sibuk hanya membuat timer terlambat.
- Dipakai di:
  - `storage-unreachable.test.ts` (4 pengukuran);
  - `rooms-unreachable.test.ts` (6);
  - `auth-create-session`, `auth-session`, `admin-action`, `admin-request` (1 masing-masing). Di empat berkas ini jam sudah dimulai sebelum pemanggilan, tetapi toleransi 50 ms-nya belum punya alasan tertulis.
- Toleransi bawah turun dari 100 ms (`storage`, `rooms`) dan 50 ms (auth) menjadi 5 ms. **Batas atas tidak diubah**: +5 detik untuk `storage` dan `rooms`, +3 detik untuk `createSession`.

### Percobaan negatif

| Percobaan | Hasil |
| --- | --- |
| (a) `storage.ts`: batas baca dibuat 200 ms lebih awal (`STORAGE_READ_TIMEOUT_MS - 200`). Disalin ke scratchpad, dikembalikan, `diff` kosong | 1 gagal: "fails openObjectStream with UPSTREAM_ERROR at the read deadline", `expected 9808.7415 to be greater than or equal to 9995`. Toleransi tidak menyembunyikan batas yang terlalu cepat |
| (b) Skrip pembanding di atas | Pola lama terukur sekitar 150 ms di bawah batas, pola baru tidak |

### Hasil

- Enam berkas yang diubah, dijalankan sendiri di emulator: 6 berkas, 67 test lulus.
- `npx tsc --noEmit` dan `npx eslint .` bersih.
- `npm run test:all` dua kali berturut-turut, keduanya lulus dengan kode keluar 0:
  - percobaan 1: unit 17 berkas / 338 test, emulator 17 berkas / 258 test, memori tersisa 1.317 MB;
  - percobaan 2: hasil yang sama, memori tersisa 1.573 MB.
- Dua kali lulus bukan bukti bahwa kegagalan tipis tidak akan muncul lagi. Yang terbukti: pola lama bisa mengukur kurang dari batas sebenarnya, dan pola baru tidak.

## Keputusan sebelum task 28 (19 November 2026)

Dua pertanyaan diajukan kepada pemilik repo, dan jawabannya diterapkan di spec (commit `docs(spec)`, "Perubahan 20 November 2026"):

1. **Keluar saat Authentication tidak bisa memeriksa sesi.** Cookie tetap dihapus lewat opsi `adminAction()` yang hanya berlaku dalam keadaan itu. `handler` tidak dijalankan, dan opsi itu hanya boleh dipakai aksi keluar; test task 30 menjaganya (8.17, 9.17, T25).
2. **Pesan keluar.** Disampaikan lewat parameter `keluar=perangkat-ini`. Hanya nilai itu yang dikenali, teksnya tetap milik aplikasi, dan isi parameter tidak pernah ditampilkan (8.18, T26).

Turunan saya:

- `redirect()` dari `handler` diteruskan (9.18, T28).
- Batas masukan aksi tukar token (8.2, T27).
- 9.10 kini menyebut `npm run test:all`.

## Task 28 — Aksi tukar token (20 November 2026)

Berkas:

- `web/app/pengelola/masuk/actions.ts` (`'use server'`): `exchangeIdToken(idToken)`.
  - Masukan divalidasi Zod: string 1 sampai 8.192 karakter.
  - Lalu `createSession`. Penolakan dikembalikan sebagai `{ ok: false, error }`.
  - Bila berhasil: `cookies().set(...)`, lalu `redirect("/pengelola")`.
- `web/lib/server/auth.ts`: `PANEL_PATH`, `ID_TOKEN_MAX_LENGTH`, `SIGN_IN_ERROR_MESSAGE`. Berkas `'use server'` hanya boleh mengekspor fungsi async, jadi konstanta ditaruh di sini.
- `web/tests/emulator/masuk-action.test.ts`: 13 test.

### Test

| Kasus | Yang diharapkan | Hasil |
| --- | --- | --- |
| Admin dengan login baru (8.1) | Pengalihan ke `/pengelola` (digest `NEXT_REDIRECT`); satu cookie `__session` dengan `httpOnly`, `secure`, `sameSite: "lax"`, `path: "/"`, `maxAge` 604800; isinya lolos `verifySessionCookie` dengan uid dan claim `admin` | Lulus |
| Token sampah, token proyek lain (8.2) | `UNAUTHENTICATED` dengan pesan data masuk tidak sah, tanpa cookie | Lulus |
| Login lebih dari 5 menit lalu (8.3), dengan `Date` palsu | `UNAUTHENTICATED` dengan pesan waktu masuk, tanpa cookie | Lulus |
| Akun tanpa claim (8.4) | `UNAUTHENTICATED` dengan pesan tanpa akses, tanpa cookie | Lulus |
| Angka, objek, `undefined`, string kosong, string 8.193 karakter (T27) | `UNAUTHENTICATED`, tanpa cookie, `getAdminAuth` tidak dipanggil sama sekali | Lulus |
| String tepat 8.192 karakter | Diteruskan ke Authentication (penghitung panggilan > 0), lalu ditolak sebagai token tidak sah | Lulus |
| Authentication di port tertutup; Authentication diam (8.16, T22) | `SERVICE_UNAVAILABLE` dengan pesan coba lagi, tanpa cookie; pada server diam tidak sebelum 10 detik dan kurang dari 13 detik | Lulus |

### Percobaan negatif

`actions.ts` disalin ke scratchpad. Sesudah setiap percobaan berkas dikembalikan, dan `diff` kosong setiap kali.

| Perubahan sementara | Hasil |
| --- | --- |
| (a) Cookie dibuat langsung dengan `getAdminAuth().createSessionCookie`, tanpa `createSession` | 7 dari 13 gagal: token sampah, token proyek lain, login 6 menit, akun tanpa claim, string 8.192, port tertutup, dan server diam. Akun tanpa claim dan login lama mendapat cookie dan pengalihan. Catatan: emulator ternyata juga membuat cookie dari token proyek lain |
| (b) `SERVICE_UNAVAILABLE` dari `createSession` dilaporkan sebagai `UNAUTHENTICATED` | 2 gagal: port tertutup dan server diam |
| (c) `redirect` dihapus | 1 gagal: "sets the __session cookie ... and redirects to /pengelola", `expected 'returned' to be 'redirected'` |

### Bukti lewat build sungguhan

Berkas `'use server'` yang tidak diimpor halaman mana pun tidak ikut dibangun. Karena itu dibuat probe sementara:

- halaman `web/app/pengelola/masuk/probe/` (client component yang memanggil `exchangeIdToken`);
- spec `web/e2e/probe-actions.spec.ts`.

Keduanya tidak di-commit: salinannya ada di scratchpad, dan sesudah uji keduanya dihapus dari repo.

1. `npm run build` berhasil, dengan route `/pengelola/masuk/probe` di daftar build.
2. `node e2e/prepare-standalone.mjs`, lalu `firebase emulators:exec ... "npx playwright test > log 2>&1"` (`demo-kost-umik-susi`).
3. Hasil: 23 test lulus (21 test e2e lama ditambah 2 probe).
   - **Admin.** URL menjadi `/pengelola`. Cookie `__session` di browser: `httpOnly: true`, `secure: true`, `sameSite: "Lax"`, `path: "/"`, dengan masa berlaku 7 hari dari saat uji. Isinya lolos `verifySessionCookie`. Chromium menerima cookie `Secure` dari `http://127.0.0.1`.
   - **Akun tanpa claim.** Hasilnya `{"ok":false,"error":{"code":"UNAUTHENTICATED","message":"Akun ini tidak punya akses pengelola."}}`, tanpa cookie, dan URL tidak berubah.
4. Probe dihapus, lalu `npm run build` diulang tanpa probe supaya `.next/types` tidak lagi merujuk ke halaman itu. Sebelum build ulang, `tsc` gagal karena rujukan lama itu.

### Akhir task 28

- `npx tsc --noEmit` (setelah build ulang) dan `npx eslint .` bersih.
- `npm run test:all` lulus pada percobaan pertama, dengan kode keluar 0. Sebelum uji, memori tersisa 1.558 MB.
  - unit: 17 berkas, 338 test;
  - emulator: 18 berkas, 271 test.
- Izin proyek sungguhan: tidak ada yang baru selain daftar task 24.

## Task 29 — Aksi keluar di `actions.ts` panel (20 November 2026)

Berkas:

- `web/app/pengelola/(panel)/actions.ts` (`'use server'`): `export const signOut = adminAction(z.unknown(), handler, nothingToRevalidate, { signOutWhenAuthUnavailable: true })`. Handler: `destroySession(uid)`, lalu `redirect(revoked ? "/pengelola/masuk" : "/pengelola/masuk?keluar=perangkat-ini")`.
- `web/lib/server/admin-action.ts`:
  - parameter keempat `options` dan cabang T25: sesi tidak bisa diperiksa dan opsi aktif, maka cookie dihapus, log tanpa data pribadi, dan `redirect` dengan pesan; handler tidak dijalankan;
  - `unstable_rethrow(error)` di awal `catch` (T28);
  - `WeakMap` hasil `adminAction()` beserta pengaturannya, dibaca lewat `adminActionOptions(fn)`.
- `web/lib/server/auth.ts`: `SIGNED_OUT_THIS_DEVICE_PATH`.
- `web/lib/sign-out-notice.ts` (baru, bukan server-only): `signOutNoticeFor(value)` mengembalikan teks tetap hanya untuk `"perangkat-ini"`.
- Test:
  - `web/tests/emulator/panel-sign-out.test.ts`: 8 test;
  - `web/tests/emulator/admin-action.test.ts`: 6 test baru, jadi 18;
  - `web/tests/sign-out-notice.test.ts`: 14 test unit.

### Test

| Kasus | Yang diharapkan | Hasil |
| --- | --- | --- |
| Sesi sah (8.6, 8.7) | Dialihkan ke `/pengelola/masuk` tanpa parameter; cookie dihapus; cookie ini dan cookie "perangkat lain" (dibuat sebelum keluar, setelah detik berganti) menjadi `none` | Lulus |
| Masukan `FormData` | Diabaikan, keluar tetap berjalan | Lulus |
| Pencabutan gagal (verifikasi ke emulator, pencabutan ke port tertutup) (8.17, T24) | Dialihkan ke `?keluar=perangkat-ini`; cookie dihapus; log tanpa uid, email, atau cookie; cookie masih sah di tempat lain karena tidak dicabut | Lulus |
| Authentication port tertutup (9.17, T25) | Dialihkan ke `?keluar=perangkat-ini`; cookie dihapus; `revokeRefreshTokens` tidak dipanggil; `emulatorContents()` sama; log tanpa uid atau cookie | Lulus |
| Authentication diam (T25) | Sama, tidak sebelum 10 detik | Lulus |
| Tanpa cookie; cookie sampah; akun tanpa claim (9.3 sampai 9.5) | `UNAUTHENTICATED` seperti aksi lain, tanpa pengalihan; cookie dihapus kecuali tanpa cookie; tidak ada pencabutan | Lulus |
| `adminAction`: `redirect()` dan `notFound()` dari handler (9.18, T28) | Diteruskan (digest `NEXT_REDIRECT` dan `NEXT_HTTP_ERROR_FALLBACK;404`); `revalidate` tidak dipanggil; tidak ada log error | Lulus |
| `adminAction` dengan opsi: port tertutup | Pengalihan dengan pesan, cookie dihapus, handler dan `revalidate` tidak dipanggil, isi emulator sama | Lulus |
| `adminAction` dengan opsi: cookie sampah; sesi sah | Sama seperti tanpa opsi | Lulus |
| `adminActionOptions` | Pengaturan tercatat untuk fungsi hasil `adminAction()`; `undefined` untuk fungsi lain dan bukan fungsi | Lulus |
| `signOutNoticeFor` (8.18, T26) | Teks tetap untuk `perangkat-ini`. `null` untuk kosong, `undefined`, huruf besar, spasi di depan atau belakang, nilai lebih panjang, markup, pesan orang lain, parameter ganda, dan daftar satu nilai. Teks tidak pernah memuat masukan | Lulus |

### Percobaan negatif

`admin-action.ts`, `(panel)/actions.ts`, dan `sign-out-notice.ts` disalin ke scratchpad. Sesudah setiap percobaan berkas dikembalikan, dan `diff` kosong setiap kali.

| Perubahan sementara | Hasil |
| --- | --- |
| (a) `unstable_rethrow` dihapus | 5 dari 26 gagal: dua test pengalihan `adminAction`, dan tiga test keluar (sah, `FormData`, pencabutan gagal), yang mendapat hasil `INTERNAL_ERROR`, bukan pengalihan |
| (b) `signOut` melewati `destroySession` | 3 dari 8 gagal: cookie tidak dihapus |
| (b′) `signOut` hanya menghapus cookie tanpa mencabut | 2 dari 8 gagal. Test sah gagal pada cookie lama yang masih `valid` (8.7) |
| (c1) Cabang opsi tidak menghapus cookie | 3 dari 26 gagal: `expected [] to deeply equal [ '__session' ]` |
| (c2) Cabang opsi menjalankan handler dengan sesi buatan | 3 dari 26 gagal: handler terpanggil, dan cookie dihapus dua kali karena `destroySession` jalan |
| (d) `signOutNoticeFor` memantulkan nilai lain sebagai `Keluar: <nilai>` | 7 dari 14 gagal, termasuk "never returns text that holds the value it was given" |

### Bukti pola `'use server'` lewat build sungguhan (9.1)

Probe sementara, tidak di-commit; salinannya di scratchpad:

- `web/app/pengelola/masuk/probe/` (tukar token);
- `web/app/pengelola/(panel)/probe/` (client component dengan tombol `signOut(undefined)` dan form `signOut(formData)`);
- `web/e2e/probe-sign-out.spec.ts`.

1. Percobaan build pertama gagal di TypeScript: probe memanggil `signOut()` tanpa argumen, padahal tipenya `(input: unknown)`. Probe diubah menjadi `signOut(undefined)`. Kode aplikasi tidak diubah.
2. `npm run build` berhasil, dengan route `/pengelola/masuk/probe` dan `/pengelola/probe`.
3. Seluruh e2e plus probe: 24 test lulus (21 lama ditambah 3 probe).
   - **Lewat tombol dan lewat form.** Masuk lewat aksi tukar token, tunggu detik berganti, lalu keluar. URL menjadi `/pengelola/masuk` tanpa parameter, `__session` hilang dari browser, dan `verifySessionCookie(cookie lama, true)` ditolak dengan `auth/session-cookie-revoked`.
   - **Tanpa sesi.** Hasilnya `{"ok":false,"error":{"code":"UNAUTHENTICATED",...}}`, dan URL tidak berubah.
4. Pola `export const signOut = adminAction(...)` dari berkas `'use server'` berjalan di Next.js 16.4.6. Status 9.1 dan design diubah dari "belum terverifikasi" menjadi "dibuktikan di build lokal"; di Cloud Run belum dicoba.
5. Probe dihapus, lalu `npm run build` diulang tanpa probe.

### Akhir task 29

- `npm run build` tanpa probe, `npx tsc --noEmit`, dan `npx eslint .` bersih.
- `npm run test:all` lulus pada percobaan pertama, dengan kode keluar 0. Sebelum uji, memori tersisa 1.749 MB.
  - unit: 18 berkas, 352 test;
  - emulator: 19 berkas, 285 test.
- Izin proyek sungguhan: tidak ada yang baru.

## Task 30 — Test penjaga semua aksi panel (20 November 2026)

Berkas:

- `web/tests/helpers/panel-actions.ts`:
  - `panelActionFiles()`: semua `actions.ts` di bawah `app/pengelola/(panel)/`, di kedalaman berapa pun;
  - `webCodeFiles()`: kode `web` di luar `tests`, `e2e`, `node_modules`, `.next`, `test-results`, `coverage`, dan `public`;
  - `hasUseServer()`: direktif dengan tanda kutip tunggal atau ganda, di mana pun dalam berkas;
  - `isAllowedUseServerFile()`: dua tempat 9.2;
  - `panelExports()`: memuat setiap berkas lewat path-nya dan mengembalikan semua ekspornya.
- `web/tests/panel-actions-guard.test.ts` (unit, `npm test`):
  - letak `'use server'`;
  - setiap ekspor panel tercatat di `adminActionOptions`;
  - opsi keluar hanya ada pada `app/pengelola/(panel)/actions.ts#signOut`.
- `web/tests/emulator/panel-actions.test.ts` (`npm run test:emulator`):
  - setiap ekspor dipanggil dalam tiga keadaan: tanpa cookie, cookie tidak sah, dan sesi akun tanpa claim;
  - harus `UNAUTHENTICATED`, tanpa pengalihan, `emulatorContents()` sama, dan cookie yang tidak sah dihapus;
  - sebelum setiap test, emulator diisi satu dokumen kamar dan satu objek Storage, supaya penulisan atau penghapusan apa pun terlihat.

Saat ini ada satu ekspor (`signOut`): 6 test unit dan 4 test emulator (1 ditambah 3 keadaan × 1 ekspor).

### Percobaan negatif

`(panel)/actions.ts` disalin ke scratchpad lalu dikembalikan, dengan `diff` kosong. Berkas sementara yang baru dihapus lagi, dan `git status` bersih darinya.

| Perubahan sementara | Hasil |
| --- | --- |
| (a) `export async function markRoomUnwrapped` tanpa `adminAction()`, menulis ke Firestore | Unit: 1 gagal, "markRoomUnwrapped was made by adminAction()", `expected undefined to be defined`. Emulator: 3 dari 7 gagal, yaitu ketiga keadaan, `expected { ok: true, data: {} } to deeply equal { ok: false, ... }` |
| (a′) Aksi yang sama, tetapi mengembalikan bentuk `UNAUTHENTICATED` persis dan menghapus cookie sendiri | Emulator: 3 dari 7 gagal pada isi emulator (`"note": "diubah tanpa sesi"`) |
| (b) `export const archiveRoom = adminAction(..., { signOutWhenAuthUnavailable: true })` | Unit: 1 gagal, "is set on signOut in (panel)/actions.ts and on nothing else", daftar berisi 2 |
| (c) Berkas baru `app/(public)/kamar/[code]/actions.ts` berisi `'use server'` | Unit: 1 gagal, "is only in the panel's actions.ts files and in the sign-in action file" |
| (c′) Berkas baru `lib/negative-trial-inline.tsx` dengan `"use server"` di dalam badan fungsi | Unit: 1 gagal, `expected [ 'lib/negative-trial-inline.tsx' ] to deeply equal []` |
| (d) Berkas baru `app/pengelola/(panel)/coba/actions.ts` dengan aksi tanpa pembungkus yang menghapus kamar | Unit: 1 gagal. Emulator: 3 dari 7 gagal. Berkas baru itu ditemukan tanpa mengubah test (9.12) |

Catatan batas: `hasUseServer` juga menganggap direktif yang dikutip dalam komentar. Itu disengaja supaya ketat. Komentar di kode yang ada menulisnya dengan backtick, jadi tidak terhitung.

### Akhir task 30

- `npx tsc --noEmit` dan `npx eslint .` bersih.
- `npm run test:all` lulus pada percobaan pertama, dengan kode keluar 0. Sebelum uji, memori tersisa 1.875 MB.
  - unit: 19 berkas, 358 test;
  - emulator: 20 berkas, 289 test.
- Izin proyek sungguhan: tidak ada yang baru.

## Keputusan atas laporan task 28 sampai 30 (20 November 2026)

Keputusan pemilik repo:

- tiga rincian turunan diterima;
- test penjaga diperluas untuk pengalihan dari `handler`;
- tipe aksi tanpa masukan;
- ID proyek boleh muncul di dokumen.

Catatannya di `requirements.md` ("Perubahan 20 November 2026", keputusan kedua), `design.md` ("Ditetapkan pemilik repo, 20 November 2026"), dan `docs/keputusan.md`.

### Pengalihan dari `handler`

Saya menerapkannya sebagai "hanya `signOut` yang boleh mengalihkan" (`MAY_REDIRECT_FROM_HANDLER` di `web/tests/helpers/panel-actions.ts`). Perubahan data tidak bisa dikenali secara statis untuk semua aksi, jadi aturan ini lebih ketat daripada yang diminta.

- **Statis** (`panelActionDeclarations()`, TypeScript compiler API dari `typescript` 6.0.3 yang sudah menjadi devDependency):
  - setiap ekspor `actions.ts` panel harus berbentuk `export const NAMA = adminAction(schema, handler, ...)`, dan bentuk lain dilaporkan sebagai masalah;
  - daftar ekspornya harus sama dengan hasil memuat berkas;
  - `handler`, bersama fungsi dan konstanta di berkas yang sama yang dirujuknya, dipindai untuk `redirect` atau `permanentRedirect` dari `next/navigation`, termasuk nama alias, namespace, dan `import("next/navigation")`;
  - 3 test baru di `panel-actions-guard.test.ts`.
- **Saat berjalan** (`tests/emulator/panel-actions.test.ts`): keadaan keempat, yaitu sesi admin sah tanpa masukan. Bila ekspor mengalihkan, ekspor itu harus ada di daftar izin dan `emulatorContents()` harus sama. Ada 1 test per ekspor.

| Percobaan sementara | Hasil |
| --- | --- |
| (a) `markAndGo`: menulis `rooms/PENJAGA-01` lalu `redirect("/pengelola")` di `handler` | Unit: 1 gagal, "finds a redirect only in signOut", daftar berisi `markAndGo`. Emulator: 1 gagal, "markAndGo redirected to /pengelola" |
| (b) `markAndGo` mengalihkan lewat `goToPanel()` di berkas sementara `lib/server/negative-trial-redirect.ts` | Unit: lulus (10 dari 10), karena pemindaian tidak mengikuti modul lain. Emulator: 1 gagal, pesan yang sama |
| (b′) Seperti (b), dan `markAndGo` dimasukkan sementara ke `MAY_REDIRECT_FROM_HANDLER` | Emulator: 1 gagal, isi emulator berbeda (`expected { documents: … } to deeply equal …`) |

Semua berkas dikembalikan dari scratchpad dengan `diff` kosong, dan berkas sementara dihapus.

**Batas yang tersisa:** aksi yang skemanya menolak `undefined` berhenti di validasi pada keadaan keempat. Bila aksi seperti itu mengalihkan lewat modul lain, kedua lapis tidak menangkapnya.

### Tipe aksi tanpa masukan (9.19)

- `AdminActionFunction<S, T>` di `admin-action.ts`: `undefined extends z.input<S>` membuat argumen opsional; selain itu wajib. Masukan tetap `unknown`, dan perilaku saat berjalan tidak berubah.
- `web/tests/types/admin-action-calls.ts` berisi:
  - panggilan yang harus lolos: `signOut()`, aksi `z.unknown()` dan `z.string().optional()` tanpa argumen, `signOut(form)`, dan aksi `z.object` dengan argumen;
  - satu panggilan yang tidak boleh lolos, ditandai `@ts-expect-error`: aksi `z.object` tanpa argumen.
- `web/tests/admin-action-types.test.ts` mengompilasi berkas itu dengan opsi `tsconfig.json` lewat TypeScript compiler API dan mengharapkan nol diagnostik. Sekitar 15 sampai 20 detik.

| Percobaan sementara | Hasil |
| --- | --- |
| (c) Cabang wajib diubah menjadi `(input?: unknown)` | 1 gagal: `admin-action-calls.ts:30 Unused '@ts-expect-error' directive.` |
| (d) Cabang opsional diubah menjadi `(input: unknown)` | 1 gagal: tiga `Expected 1 arguments, but got 0.` di baris 19, 20, dan 21 |

`admin-action.ts` dikembalikan dengan `diff` kosong.

### Akhir perubahan ini

- `npx tsc --noEmit` dan `npx eslint .` bersih.
- `npm run test:all` lulus pada percobaan pertama, dengan kode keluar 0. Sebelum uji, memori tersisa 1.443 MB.
  - unit: 20 berkas, 362 test;
  - emulator: 20 berkas, 290 test.

## Task 31 — `proxy.ts` (20 November 2026)

Berkas:

- `web/proxy.ts`:
  - `proxy(request)` mengalihkan ke `/pengelola/masuk` bila metodenya GET atau HEAD, path-nya bukan `/pengelola/masuk` atau turunannya, dan cookie `__session` tidak ada atau kosong; selain itu `NextResponse.next()`;
  - `config.matcher` bernilai `"/pengelola/:path*"`.
- `web/lib/panel-routes.ts` (bukan server-only, tanpa impor): `SESSION_COOKIE_NAME`, `PANEL_PATH`, dan `SIGN_IN_PATH`. `lib/server/auth.ts` mengimpor dan mengekspor ulang ketiganya, supaya `proxy.ts` tidak memuat kode sesi (8.11).
- Hasil `next build` mencantumkan "ƒ Proxy (Middleware)".

### Test

- `web/tests/proxy.test.ts`, 33 test unit:
  - pengalihan 307 untuk 5 path, cookie kosong, HEAD, dan cookie lain yang namanya mirip;
  - diteruskan: halaman masuk tanpa cookie (3 path), cookie apa pun, dan POST, PUT, PATCH, serta DELETE tanpa cookie;
  - `/pengelola/masukan` tetap dialihkan;
  - matcher lewat `unstable_doesMiddlewareMatch` dari `next/experimental/testing/server`: cocok untuk 5 path panel, tidak cocok untuk `/api/...` (3), `/`, `/kamar/A-01`, `/foto/...`, `/health`, `/pengelolaan`, dan `/_next/static/...`;
  - `proxy.ts` hanya mengimpor `next/server` dan `@/lib/panel-routes`, dengan nama yang sama seperti di `auth.ts`.
- Temuan: `NextURL` mengubah host `127.0.0.1` menjadi `localhost`, jadi test unit memakai origin `https://kost.example.test`. Server hasil build mengirim `Location` relatif.
- `web/e2e/proxy.spec.ts`, 4 test pada server hasil build, tanpa mengikuti pengalihan:
  - tiga path panel tanpa cookie mendapat 307 dengan `location: /pengelola/masuk`;
  - `/pengelola/masuk?keluar=perangkat-ini`, `/api/...`, `/pengelolaan`, `/health`, dan permintaan dengan cookie tidak dialihkan.
- `npm run test:e2e`: 25 lulus (21 lama, 4 baru). Sebelum uji, memori tersisa 1.276 MB.

### Percobaan negatif

`proxy.ts` disalin ke scratchpad dan dikembalikan sesudah tiap percobaan, dengan `diff` kosong.

| Perubahan sementara | Hasil |
| --- | --- |
| (a) matcher `["/pengelola/:path*", "/api/:path*"]` | 3 gagal: ketiga path `/api/...` |
| (b) pengecualian halaman masuk dihapus | 3 gagal: ketiga path halaman masuk |
| (c) pemeriksaan cookie dihapus | 1 gagal: cookie apa pun diteruskan |
| (d) syarat GET dan HEAD dihapus | 4 gagal: POST, PUT, PATCH, DELETE |

### Akhir task 31

- `npx tsc --noEmit` dan `npx eslint .` bersih.
- `npm run test:all`, percobaan pertama: unit 21 berkas, 395 test lulus. Emulator gagal 3 dari 290, di dua berkas yang tidak tersentuh task ini:
  - `seed-sample-room`: test pertama butuh 221 detik terhadap batas 90 detik, dan test kedua juga gagal;
  - `rooms-unreachable`: `updateRoom` terukur 21,4 detik terhadap batas atasnya.

  Log sistem (Kernel-Power 506 dan 507) menunjukkan laptop masuk Modern Standby pukul 9.35.43 sampai 9.39.15 dan 9.42.18 sampai 9.42.39, saat uji itu berjalan dan layar terkunci. Run ini juga melewati batas 10 menit alat dan selesai di latar belakang.
- Percobaan kedua lewat `run-all-awake.ps1` di scratchpad. Skrip itu memanggil `SetThreadExecutionState` supaya Windows tidak masuk standby selama proses berjalan; pengaturan daya tidak diubah. Hasilnya lulus dengan kode keluar 0 dalam 9,2 menit, dan sebelum uji memori tersisa 1.382 MB:
  - unit: 21 berkas, 395 test;
  - emulator: 20 berkas, 290 test.
- Izin proyek sungguhan: tidak ada yang baru.

## Task 32 — Halaman panel minimal dan halaman gagal (20 November 2026)

Berkas:

- `web/components/panel/admin-gate.tsx`, server component `AdminGate`:
  - memanggil `connection()`, lalu `requireAdmin()`;
  - bila hasilnya `AppError` `SERVICE_UNAVAILABLE`, hanya teks tetap yang dirender: judul "Sesi belum bisa diperiksa", `AUTH_UNAVAILABLE_MESSAGE`, dan "Muat ulang halaman ini untuk mencoba lagi.";
  - pengalihan dan error lain diteruskan;
  - isi halaman diberikan sebagai fungsi yang menerima sesi.

  Letaknya di `components`, karena test struktur hanya mengizinkan berkas route dan `actions.ts` di `web/app`.
- `web/app/pengelola/(panel)/layout.tsx`: `robots: { index: false, follow: false }`, tanpa pemeriksaan sesi.
- `web/app/pengelola/(panel)/page.tsx`: `<Suspense>` dengan "Memuat panel…", lalu `AdminGate` dengan judul "Panel pengelola" dan satu kalimat. Hasil build: `◐ /pengelola`.
- `web/e2e/env.ts` dan `playwright.config.ts`: server ketiga `AUTH_DOWN_SERVER` (port 3102), build yang sama dengan `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:1`. Firestore dan Storage tetap memakai emulator.
- `web/e2e/auth-helpers.ts`: akun emulator dengan atau tanpa claim, cookie sesi dari Admin SDK, dan pemasangan cookie ke context browser.

Temuan saat build pertama: server mencatat `Route "/pengelola": Next.js encountered the unstable value Date.now() while prerendering` lima kali, walaupun semua test lulus. Penyebabnya sama dengan task 18: pemeriksaan sesi berjalan saat Next.js melakukan prerender. Setelah `AdminGate` memanggil `connection()` lebih dulu, seperti `loadPublicRoom`, log server tidak lagi memuat error.

### Test

- `web/tests/panel-pages-guard.test.ts`, 3 test unit: halaman panel ditemukan sendiri; setiap `page.tsx` mengimpor `AdminGate` dari `@/components/panel/admin-gate` dan merendernya di dalam `<Suspense>`; layout memasang `noindex`.
- `web/e2e/panel-page.spec.ts`, 5 test:

| Keadaan | Yang diperiksa |
| --- | --- |
| Tanpa cookie | Browser berakhir di `/pengelola/masuk` lewat `proxy.ts`, judul panel tidak ada |
| Cookie palsu | Browser berakhir di `/pengelola/masuk`. Respons pertama `/pengelola` memuat `no-store`, karena pengalihan terjadi di browser sesudah shell terkirim. HTML tanpa JavaScript tidak memuat judul panel |
| Akun tanpa claim | Berakhir di `/pengelola/masuk` |
| Sesi admin sah | Status 200, judul panel tampil, tanpa teks gagal, `no-store`, lebar paling besar 360 px, dan HTML awal memuat "Memuat panel…" |
| Authentication tidak terjangkau (port 3102), cookie sah | Status 200; teks gagal tampil; URL tetap `/pengelola`; judul panel tidak ada; `no-store`; semua `meta robots` memuat `noindex`; cookie di browser tetap sama; respons tanpa `Set-Cookie` untuk `__session`; DOM dan HTML tidak memuat email maupun uid akun; lebar paling besar 360 px |

- `npm run test:e2e`: 30 lulus (25 lama, 5 baru), tanpa baris `[WebServer] Error`. Diulang pada kode final sesudah percobaan negatif: 30 lulus.

Status yang terukur, apa adanya: halaman gagal 200, bukan 503 (8.9). `Cache-Control` di semua keadaan memuat `no-store`, dari nilai bawaan Next.js untuk halaman dinamis.

### Percobaan negatif

`page.tsx`, `admin-gate.tsx`, dan `next.config.ts` disalin ke scratchpad lalu dikembalikan, dengan `diff` kosong. Setiap percobaan e2e memakai build baru (`run-e2e-spec.ps1` di scratchpad: build, salin statis, emulator, satu spec).

| Perubahan sementara | Hasil |
| --- | --- |
| (a) `page.tsx` merender isi tanpa `AdminGate` | Unit: 1 gagal. E2E: 3 gagal (cookie palsu dan akun tanpa claim tetap di `/pengelola`; halaman gagal tidak muncul) |
| (b) `AdminGate` memanggil `redirect("/pengelola/masuk")` saat `SERVICE_UNAVAILABLE` | E2E: 1 gagal, judul halaman gagal tidak ditemukan |
| (c) Halaman gagal menampilkan email dari isi cookie yang dibaca tanpa verifikasi | E2E: 1 gagal, HTML memuat alamat uji `pengelola-…@example.test` |
| (d) `next.config.ts` memasang `Cache-Control: public, max-age=600` untuk `/pengelola/:path*` | E2E: 3 gagal, `expected "public, max-age=600"` to contain `"no-store"` |

Pada (a) test sesi sah tetap lulus, termasuk `no-store`. Jadi dugaan di rencana bahwa `no-store` hilang bila halaman tanpa `AdminGate` tidak terbukti. Build (a) tetap menghasilkan `◐ /pengelola`, karena layout akar dinamis, dan Next.js memberi semua halaman dinamis `private, no-cache, no-store, max-age=0, must-revalidate`. Karena itu percobaan (d) ditambahkan. Hasilnya juga menunjukkan Next.js tidak menimpa header `Cache-Control` dari `next.config.ts`, jadi test `no-store` yang menjaganya.

### Akhir task 32

- `npx tsc --noEmit` dan `npx eslint .` bersih.
- `npm run test:all` lewat `run-all-awake.ps1` lulus pada percobaan pertama, dengan kode keluar 0, dalam 8,7 menit. Sebelum uji, memori tersisa 1.192 MB.
  - unit: 22 berkas, 398 test;
  - emulator: 20 berkas, 290 test.
- Izin proyek sungguhan: tidak ada yang baru.

## Task 33 — Skrip `create-admin` (20 November 2026)

Berkas:

- `web/scripts/create-admin.ts` dan `"create-admin": "tsx --conditions=react-server scripts/create-admin.ts"` di `web/package.json`. Urutannya:
  1. argumen apa pun membuat skrip berhenti, tanpa mengulang isinya;
  2. `getConfig()`, lalu tujuan dicetak: "Menulis ke emulator Authentication <host>, proyek <proyek>." (wajib `demo-`) atau "Menulis ke proyek Firebase sungguhan: <proyek>.";
  3. email dibaca lewat satu pembaca baris untuk semua pertanyaan, dibersihkan dari spasi, dijadikan huruf kecil, dan divalidasi `z.email()`;
  4. ringkasan tanpa email, lalu konfirmasi "ya";
  5. sesudah "ya": `getUserByEmail`, `createUser({ email })` bila belum ada, dan `setCustomUserClaims` dengan claim lama ditambah `admin: true`, semuanya lewat `authCall`;
  6. bila akun belum punya penyedia `password`, `POST accounts:sendOobCode` (`PASSWORD_RESET`) dengan `FIREBASE_WEB_API_KEY` dan batas waktu 10 detik;
  7. yang dicetak hanya teks tetap. Error pustaka tidak dicetak, hanya nama kelasnya bila tak terduga.
- `web/lib/server/auth-call.ts` (baru): `AUTH_TIMEOUT_MS`, `isInvalidAuthError`, dan `authCall`, dipindah dari `auth.ts` tanpa perubahan isi. `auth.ts` mengekspor ulang ketiganya.

Temuan: percobaan pertama, saat skrip masih mengimpor `authCall` dari `auth.ts`, gagal di semua test dengan `TypeError: _react.default.createContext is not a function` dari `next/navigation`. `auth.ts` memuat `next/headers` dan `next/navigation`, yang tidak bisa dimuat lewat `tsx --conditions=react-server`. Skrip kamar contoh tidak menyentuh `auth.ts`, jadi masalah ini belum pernah muncul.

Run test pertama juga tertahan hampir satu jam. Log sistem menunjukkan laptop masuk Modern Standby pukul 10.37.29 dan baru keluar pukul 11.31.03. Sejak itu `run-emu.ps1` di scratchpad juga memanggil `SetThreadExecutionState`.

### Test

`web/tests/emulator/create-admin.test.ts`, 11 test. Skrip dijalankan sebagai proses `tsx` tersendiri, dengan jawaban lewat stdin.

| Test | Yang diperiksa |
| --- | --- |
| Akun baru | Kode keluar 0; tujuan emulator tercetak; claim `{ admin: true }`; tanpa penyedia `password`; tepat satu kode `PASSWORD_RESET` untuk email itu di `/emulator/v1/projects/demo-kost-umik-susi/oobCodes`; keluaran tidak memuat email, uid, kode, tautan, `oobCode`, atau `http` |
| Huruf besar dan spasi | Email ditemukan dalam huruf kecil |
| Akun sudah ada dengan kata sandi | Jumlah akun tetap; claim `{ peran: "uji", admin: true }`; tidak ada kode; uid tidak tercetak |
| Akun sudah ada tanpa kata sandi | Jalan kedua mengirim email lagi (dua kode), tetap satu akun |
| Jawaban `tidak`, kosong, atau EOF | Kode keluar 1, "Dibatalkan. Tidak ada yang diubah.", tidak ada akun atau kode |
| Email tidak sah (3 bentuk) | Berhenti sebelum konfirmasi; isi ketikan tidak tercetak |
| Argumen `--password rahasia-uji-123`, email sebagai argumen, `--email` | Kode keluar 1; isi argumen tidak tercetak; tidak ada akun |
| Emulator dengan proyek `kost-sungguhan` | Berhenti, "tidak berawalan demo-" |
| Authentication di port tertutup | "Firebase Authentication gagal saat mencari akun. Sudah selesai: belum ada." |
| Tujuan proyek sungguhan | Variabel Authentication emulator dihapus; `GOOGLE_APPLICATION_CREDENTIALS` ke berkas yang tidak ada; `CLOUDSDK_CONFIG` dan `APPDATA` ke folder kosong; `METADATA_SERVER_DETECTION=none`. Jawaban `tidak`: tujuan sungguhan tercetak dan skrip berhenti |
| Perintah npm | `create-admin` memakai `tsx --conditions=react-server` |

### Percobaan negatif

`create-admin.ts` disalin ke scratchpad dan dikembalikan sesudah tiap percobaan, dengan `diff` kosong.

| Perubahan sementara | Hasil |
| --- | --- |
| (a) Pemeriksaan "ya" dimatikan | 2 gagal: jawaban selain "ya" tetap membuat akun; pada test tujuan sungguhan skrip mencoba mencari akun dan berhenti dengan "gagal saat mencari akun", karena kredensial sengaja tidak tersedia |
| (b) Tautan dari `generatePasswordResetLink` dicetak | Percobaan pertama: 3 gagal, tetapi pada hitungan kode, karena fungsi itu juga membuat kode di emulator. Pemeriksaan cetak di test akun baru lalu dipindah sebelum hitungan kode, dan pemeriksaan uid ditambahkan. Diulang: 3 gagal, di test akun baru pada `not to match /oobCode\|https?:\/\//` |
| (b′) uid dicetak | 2 gagal: keluaran memuat uid |
| (c) Email diambil dari argumen dan argumen tidak ditolak | 1 gagal: argumen diterima dengan kode keluar 0 |
| (d) Akun tidak dicari lebih dulu | 3 gagal: akun yang sudah ada membuat `createUser` gagal |

### Akhir task 33

- `npx tsc --noEmit` dan `npx eslint .` bersih.
- `npm run test:all` lewat `run-all-awake.ps1` lulus pada percobaan pertama, dengan kode keluar 0, dalam 6,5 menit. Sebelum uji, memori tersisa 1.590 MB.
  - unit: 22 berkas, 398 test;
  - emulator: 21 berkas, 301 test.
- Tidak ada perintah ke proyek sungguhan, dan skrip tidak dijalankan ke sana. Itu menunggu persetujuan pemilik repo di spec `gcp-deployment`.
- Izin proyek sungguhan yang akan dibutuhkan saat itu, dari kode ini:
  - akun pemilik proyek yang menjalankan skrip perlu hak membuat pengguna dan memasang claim Firebase Authentication;
  - Identity Toolkit API harus aktif untuk `sendOobCode`.

  Keduanya sudah tercatat di STATUS sebagai urusan spec 12. Tidak ada izin baru untuk `kost-web`.

## Keputusan atas laporan task 31 sampai 33 (20 November 2026)

Pemilik repo menetapkan hal berikut, dan semuanya diterapkan di commit dokumen `5411295`:

- aturan "hanya aksi keluar yang boleh mengalihkan" diterima, dan celah pengalihan lewat modul lain dicatat di Risks `design.md`;
- T29 sampai T31 diterima;
- "lupa kata sandi" di halaman masuk wajib di spec `admin-auth` (10.11).

## Percepatan `npm run test:all` (20 November 2026)

Permintaan pemilik repo: ukur dulu, lalu buat batas waktu bisa dipendekkan khusus di test. Nilai produksi tidak berubah dan tetap dijaga test.

### Pengukuran sebelum

Pengukuran dijalankan di latar belakang lewat `run-emu.ps1`, dengan reporter JSON Vitest. Emulator: 21 berkas, 301 test, semuanya lulus, Vitest "Duration" 367,9 detik.

| No | Berkas | Detik | Test |
| --- | --- | --- | --- |
| 1 | `storage-unreachable.test.ts` | 80,1 | 4 |
| 2 | `rooms-unreachable.test.ts` | 76,7 | 7 |
| 3 | `create-admin.test.ts` | 40,1 | 11 |
| 4 | `seed-sample-room.test.ts` | 26,9 | 7 |
| 5 | `auth-session.test.ts` | 21,9 | 18 |
| 6 | `admin-action.test.ts` | 11,6 | 18 |
| 7 | `panel-sign-out.test.ts` | 11,5 | 8 |
| 8 | `auth-create-session.test.ts` | 10,2 | 12 |
| 9 | `photo-route-unreachable.test.ts` | 10,2 | 2 |
| 10 | `admin-request.test.ts` | 10,2 | 14 |

Di urutan 11 ada `masuk-action.test.ts` (10,2 detik). Berkas lain di bawah 5,1 detik.

`npm run test:all` sebelum perubahan, di latar belakang lewat `run-all-awake.ps1`: lulus dalam 6,7 menit (jam dinding), dengan memori tersisa 1.303 MB.

| Bagian | Berkas | Test | Durasi Vitest |
| --- | --- | --- | --- |
| Unit | 22 | 398 | 20,9 detik |
| Emulator | 21 | 301 | 364,4 detik |

Pembacaan:
- Delapan dari sepuluh berkas terlama menunggu batas waktu produksi: 10 detik untuk Authentication, 10 dan 15 detik untuk Firestore, 10 dan 30 detik untuk Storage.
- `create-admin` dan `seed-sample-room` lambat karena setiap test menyalakan proses `tsx` sendiri. Itu bukan batas waktu, jadi tidak berubah di langkah ini.

### Perubahan

- `web/lib/server/deadline.ts`:
  - `effectiveTimeoutMs(productionMs, env)` dan `TEST_DEADLINE_SCALE_ENV` (`KOST_TEST_DEADLINE_SCALE`);
  - batas produksi dikalikan skala hanya bila variabel itu terisi, `NODE_ENV` bernilai `test`, dan salah satu variabel host emulator terpasang;
  - skala yang bukan angka positif berhingga melempar `Error`;
  - `withDeadline` memanggilnya pada setiap panggilan.
- `web/scripts/create-admin.ts`: `AbortSignal.timeout(effectiveTimeoutMs(AUTH_TIMEOUT_MS))`, supaya pengiriman email memakai aturan yang sama.
- Konstanta produksi di `firestore-call.ts`, `storage.ts`, dan `auth-call.ts` tidak diubah. Test unit yang memeriksa nilainya dengan fake timer tetap ada dan lulus: `firestore-call.test.ts`, `storage-deadline.test.ts`, dan `auth.test.ts`.
- `web/tests/helpers/short-deadlines.ts`:
  - `SHORT_DEADLINE_SCALE = 0.02`;
  - `withShortDeadlines(call)` memasang variabel hanya selama satu panggilan;
  - `expectShortDeadline(ms, productionMs)`, dengan batas bawah batas berskala dan batas atas batas berskala ditambah 3 detik. Helper ini juga memeriksa bahwa batas atas lebih kecil dari nilai produksi.
- Diubah agar memakai helper itu:
  - semua panggilan terukur di `rooms-unreachable`, `storage-unreachable`, dan `photo-route-unreachable`;
  - kasus "Authentication tidak menjawab" di `admin-action`, `admin-request`, `auth-create-session`, `auth-session` (dua kasus; `destroySession` kini juga diukur), `masuk-action`, dan `panel-sign-out`.

  Batas waktu test khusus (`AUTH_TIMEOUT_MS + 15_000`, `45_000`) dihapus.
- `web/tests/deadline-scale.test.ts`, 16 test unit:
  - tanpa skala;
  - skala diabaikan bila `NODE_ENV` `production`, `development`, atau kosong;
  - skala diabaikan tanpa variabel emulator;
  - skala berlaku dengan masing-masing dari tiga variabel emulator;
  - pembulatan ke atas;
  - lima nilai salah melempar `Error`;
  - `withDeadline` dengan fake timer, 300 ms dengan skala dan 15 detik tanpa skala.

Yang tidak saya ubah, dan alasannya:
- **Test port tertutup di `create-admin`.** Percobaan (a) menunjukkan skrip berhenti setelah 2,2 detik walaupun batasnya dibuat 10.000 detik. Port `127.0.0.1:1` ditolak cepat oleh Windows, jadi test itu memang tidak menunggu batas waktu. Pengukuran waktu yang sempat saya tambahkan di test itu saya buang lagi, karena batas bawahnya tidak membuktikan apa pun.
- **Kasus "port tertutup" Authentication di berkas auth lain.** Kasus ini juga berakhir cepat tanpa menunggu batas waktu, jadi tidak diubah.

### Percobaan negatif

Setiap berkas disalin ke scratchpad sebelum diubah, lalu dikembalikan dengan `diff` kosong.

| Perubahan sementara | Hasil |
| --- | --- |
| (a) `SHORT_DEADLINE_SCALE = 1000` di helper, sehingga batas pendek tidak pernah tercapai. Dijalankan pada `rooms-unreachable`, `storage-unreachable`, `auth-session`, dan `create-admin` | 12 dari 40 gagal. 11 di antaranya "Test timed out in 30000ms". Yang ke-12 adalah pemeriksaan waktu `create-admin` yang kemudian dibuang (lihat di atas) |
| (b) `withShortDeadlines` tidak memasang variabel, sehingga kembali ke batas produksi. Dijalankan pada `rooms-unreachable`, `storage-unreachable`, `auth-session`, dan `photo-route-unreachable` | 13 dari 31 gagal di batas atas, misalnya "expected 10002.13 to be less than 3200" dan "expected 15007.23 to be less than 3300". Port Storage yang tertutup ternyata juga menunggu batas baca 10 detik |
| (c) Pemeriksaan `NODE_ENV` dihapus dari `effectiveTimeoutMs` | 3 test unit gagal: skala ikut berlaku untuk `production`, `development`, dan `NODE_ENV` kosong |

Berkas emulator yang diubah, dijalankan sendiri sebelum `test:all`: 10 berkas, 107 test, lulus dalam 66,6 detik. Di pengukuran sebelum, berkas yang sama memakan sekitar 282 detik.

### Sesudah

`npm run test:all` di latar belakang lewat `run-all-awake.ps1`: lulus pada percobaan pertama dalam 4,7 menit (sebelumnya 6,7 menit), dengan memori tersisa 1.303 MB.

| Bagian | Berkas | Test | Durasi Vitest | Sebelumnya |
| --- | --- | --- | --- | --- |
| Unit | 23 | 414 | 17,3 detik | 20,9 detik |
| Emulator | 21 | 301 | 236,6 detik | 364,4 detik |

Pengukuran per berkas sesudah perubahan, juga di latar belakang: 301 test lulus, Vitest "Duration" 247,2 detik (sebelumnya 367,9). Jumlah durasi berkas 177,1 detik (sebelumnya 330,1).

| Kelompok | Sebelum | Sesudah |
| --- | --- | --- |
| Sembilan berkas yang menunggu batas waktu: `storage-unreachable`, `rooms-unreachable`, `auth-session`, `admin-action`, `panel-sign-out`, `auth-create-session`, `photo-route-unreachable`, `admin-request`, `masuk-action` | 242,6 detik | 14,9 detik |
| Dua berkas yang menyalakan proses `tsx`: `create-admin`, `seed-sample-room` | 67,0 detik | 128,5 detik |
| Sepuluh berkas lain | 20,5 detik | 33,7 detik |

Sepuluh berkas terlama sesudah perubahan:

| No | Berkas | Detik |
| --- | --- | --- |
| 1 | `create-admin.test.ts` | 78,9 |
| 2 | `seed-sample-room.test.ts` | 49,6 |
| 3 | `security-rules.test.ts` | 8,9 |
| 4 | `rooms-create.test.ts` | 6,1 |
| 5 | `rooms-photos.test.ts` | 6,1 |
| 6 | `auth-session.test.ts` | 3,7 |
| 7 | `photo-route.test.ts` | 3,4 |
| 8 | `admin-action.test.ts` | 3,1 |
| 9 | `photo-route-listeners.test.ts` | 2,3 |
| 10 | `rooms-unreachable.test.ts` | 2,0 |

Temuan, dilaporkan apa adanya:
- `create-admin` dan `seed-sample-room` hampir dua kali lebih lambat pada run sesudah, walaupun test keduanya tidak berubah dan perubahan skrip `create-admin` hanya satu baris batas waktu.
- Berkas lain yang tidak berubah juga lebih lambat, dan porsi "import" Vitest naik dari 8 menjadi 24 persen.
- Dugaan saya: laptop sedang lebih berat saat run itu, sehingga menyalakan proses `tsx` paling terdampak **[belum terverifikasi]**. Kedua berkas itu kini penyumbang terbesar durasi emulator, dan menjadi kandidat percepatan berikutnya bila diminta.

`npm run test:e2e` lulus, 30 test dalam 1,4 menit (3 menit termasuk build), karena `withDeadline` adalah kode aplikasi. Server hasil build berjalan dengan `NODE_ENV=production`, jadi skala tidak berlaku di sana. `npx tsc --noEmit` dan `npx eslint` bersih.

## Task 34 — Repository: ubah status dan nonaktifkan (20 November 2026)

Berkas:

- `web/lib/server/rooms.ts`:
  - `setRoomStatus(code, status)`: satu `update()` berisi `status`, `statusUpdatedAt`, dan `updatedAt` dengan satu `serverTimestamp()` (T33). Status yang sama tetap memperbarui waktunya (T34);
  - `deactivateRoom(code)`: `update({ isActive: false, updatedAt })`. Nonaktifkan ulang berhasil (T35);
  - kode tidak sesuai pola dijawab `NOT_FOUND` tanpa panggilan Firestore. Galat Firestore `NOT_FOUND` dari `update()` pada dokumen yang tidak ada dipetakan ke `AppError` `NOT_FOUND`, dan tidak ada dokumen baru;
  - status di luar daftar dijawab `VALIDATION_ERROR` pada kolom `status`, dengan skema `roomStatusSchema` yang sama dengan form.
- `design.md`: "Penjaga data" disesuaikan, karena ubah status cukup satu `update()` dan tidak butuh transaksi. Baris T33 sampai T35 ditambahkan.

### Test

- `web/tests/emulator/rooms-status.test.ts`, 21 test:
  - ketiga field ditulis bersama dan bernilai sama, `statusUpdatedAt` lebih baru, dan field lain tidak berubah;
  - kode dirapikan;
  - status sama memperbarui waktu;
  - status baru dan waktunya terlihat di `getPublicRoom`;
  - enam status tidak sah ditolak tanpa perubahan;
  - kode tidak dikenal dan empat kode yang tidak mungkin ada dijawab `NOT_FOUND` tanpa dokumen baru;
  - nonaktifkan: dokumen dan field lain tetap, `statusUpdatedAt` tidak berubah, dan kamar hilang dari `getPublicRoom` dan `listPublicRooms`;
  - nonaktifkan dua kali berhasil;
  - `updateRoom` dengan `code` ditolak dan ID kamar tetap.
- `rooms-unreachable.test.ts`: dua test baru. Keduanya gagal `SERVICE_UNAVAILABLE` di batas tulis pendek.
- `web/tests/rooms-repository-guard.test.ts`, 6 test unit statis dengan TypeScript compiler API:
  - ekspor `rooms.ts` sama dengan daftar yang diketahui;
  - tidak ada panggilan `delete`, `recursiveDelete`, `set`, `batch`, atau `bulkWriter`;
  - tidak ada `FieldValue`;
  - `.doc(` hanya di `roomRef`;
  - `.create(` hanya di `createRoom`;
  - kode aplikasi lain tidak menyebut koleksi `rooms`.

Berkas emulator task ini dijalankan sendiri: 2 berkas, 30 test, lulus.

### Percobaan negatif

`rooms.ts` disalin ke scratchpad dan dikembalikan sesudah tiap percobaan, dengan `diff` kosong.

| Perubahan sementara | Hasil |
| --- | --- |
| (a) dan (b), dijalankan bersama: `deleteRoom` ditambahkan, dan `renameRoom` dengan `doc(to).set(...)` lalu `delete()` | Test statis 3 gagal: ekspor, panggilan terlarang, dan `.doc(` di luar `roomRef` |
| (c) `setRoomStatus` tanpa `statusUpdatedAt` | Emulator 2 gagal: `statusUpdatedAt` tidak lebih baru |
| (d) `deactivateRoom` memakai `delete()` | Emulator 3 gagal (dokumen hilang; kode tidak dikenal tidak lagi `NOT_FOUND`) dan statis 1 gagal |
| (e) `setRoomStatus` memakai `set(..., { merge: true })` | Emulator 1 gagal, yaitu kode tidak dikenal membuat dokumen baru, dan statis 1 gagal |

### Akhir task 34

- `npx tsc --noEmit` dan `npx eslint` bersih.
- `npm run test:all` di latar belakang lewat `run-all-awake.ps1` lulus pada percobaan pertama dalam 4,5 menit, dengan memori tersisa 1.439 MB:
  - unit: 24 berkas, 420 test;
  - emulator: 22 berkas, 324 test.

## Task 35 — Daftar kamar pengelola dan ringkasan dashboard (20 November 2026)

Berkas:

- `web/lib/server/rooms.ts`:
  - `readRoomDocs()`, fungsi dalam yang membaca seluruh koleksi sekali dan mengurutkannya menurut kode. Dipakai `listPublicRooms`, `listAdminRooms`, dan `getRoomSummary`;
  - `AdminRoom` dan `toAdminRoom`, dengan daftar izin T36 tanpa `createRequestId`;
  - `listAdminRooms()` untuk semua kamar, termasuk draf dan tidak aktif;
  - `summarizeRooms(rooms)`, fungsi murni sesuai T37. Status di luar daftar dihitung `unconfirmed`;
  - `getRoomSummary()` adalah `summarizeRooms(await listAdminRooms())`.
- `tests/rooms-repository-guard.test.ts`: lima ekspor baru masuk daftar yang diketahui. Test itu gagal sampai daftarnya diperbarui, sesuai tujuannya.
- `design.md`: "Cara baca" dan baris T36 serta T37.

### Test

- `web/tests/room-summary.test.ts`, 9 test unit:
  - semua kombinasi status × verifikasi × aktif, dengan 1, 2, 3, dan 5 salinan;
  - setiap awalan daftar campuran;
  - jumlah per status sama dengan `total`, dan `total - drafts` sama dengan jumlah kamar publik;
  - kamar tidak aktif tidak dihitung;
  - status di luar daftar dihitung `unconfirmed`.
- `web/tests/emulator/rooms-admin.test.ts`, 7 test. Koleksi diisi lewat repository: 12 kombinasi, kamar aktif terverifikasi masing-masing dua, dan satu kamar simulasi, jadi 16 kamar. Yang diperiksa:
  - daftar memuat semua ID koleksi dalam urutan kode;
  - field sesuai daftar izin tanpa `createRequestId`;
  - field tambahan di dokumen tidak ikut;
  - ringkasan `{ total: 10, byStatus: { available: 4, occupied: 3, unconfirmed: 3 }, drafts: 3 }`, dan `total - drafts` sama dengan panjang `listPublicRooms()`;
  - nonaktifkan mengeluarkan kamar dari semua hitungan;
  - koleksi kosong memberi nol.
- `rooms-unreachable.test.ts`: `listAdminRooms` dan `getRoomSummary` gagal `SERVICE_UNAVAILABLE` di batas baca pendek, bukan hasil kosong.

Berkas emulator `rooms-admin`, `rooms-unreachable`, dan `rooms-public` dijalankan sendiri: 28 test, lulus.

### Percobaan negatif

`rooms.ts` disalin ke scratchpad dan dikembalikan sesudah tiap percobaan, dengan `diff` kosong.

| Perubahan sementara | Hasil |
| --- | --- |
| (a) Ringkasan ikut menghitung kamar tidak aktif | Unit 7 gagal |
| (b) Draf tidak dihitung di `total` | Unit 6 gagal |
| (c) `listAdminRooms` membuang kamar tidak aktif | Emulator 2 gagal |
| (d) `byStatus` tidak menghitung `unconfirmed` | Unit 7 gagal |

### Akhir task 35

- `npx tsc --noEmit` dan `npx eslint` bersih.
- `npm run test:all` di latar belakang lulus pada percobaan pertama dalam 4,5 menit, dengan memori tersisa 1.644 MB:
  - unit: 25 berkas, 429 test;
  - emulator: 23 berkas, 333 test.

## Task 36 — Modul `revalidate` (20 November 2026)

Berkas:

- `web/lib/server/revalidate.ts` (`server-only`):
  - `revalidateRoomPages(code)` menjalankan `revalidatePath("/")`, `revalidatePath("/kamar/{code}")` dengan kode yang dirapikan `roomCodeSchema`, dan `revalidatePath("/pengelola", "layout")` (T38);
  - kode yang tidak mungkin ada hanya merevalidasi katalog dan panel;
  - `revalidateAfterRoomChange(input, data)` adalah bentuk untuk argumen ketiga `adminAction()`, dan memakai `data.code` dari `handler`.

  Rujukannya `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/revalidatePath.md`, yang saya baca sebelum menulis: path literal tanpa `type`, dan `layout` mencakup semua halaman di bawahnya.
- `tests/helpers/panel-actions.ts`: setiap deklarasi aksi kini mencatat asal argumen ketiga `adminAction()` (`revalidateFrom`), dari impor bernama di berkas itu. Ditambah `REVALIDATE_MODULE` dan `MAY_SKIP_REVALIDATE_MODULE`, yang hanya berisi `signOut`.
- `design.md`: tabel modul, bagian `adminAction()`, dan baris T38 serta T39.

Modul ini belum dipakai aksi mana pun, karena aksi simpan kamar baru dibuat di spec `room-management`, dan route unggah di task 38. Aksi yang dibuat kelak dipaksa memakainya oleh penjaga T39.

### Test

- `web/tests/revalidate.test.ts`, 9 test unit dengan `next/cache` tiruan:
  - tiga path untuk `A-01`, dalam urutan dan dengan `type` yang benar;
  - `" a-01 "` menjadi `/kamar/A-01`;
  - lima kode yang tidak mungkin ada hanya merevalidasi katalog dan panel;
  - path panel hanya sebagai layout;
  - adaptor memakai kode dari hasil `handler`, bukan dari masukan.
- `tests/panel-actions-guard.test.ts`, test baru T39: ekspor yang argumen ketiganya bukan impor dari `@/lib/server/revalidate` harus sama dengan daftar pengecualian, yaitu `signOut`.

### Percobaan negatif

Berkas disalin ke scratchpad dan dikembalikan sesudah tiap percobaan, dengan `diff` kosong.

| Perubahan sementara | Hasil |
| --- | --- |
| (a) Path kamar dibuang | Unit 3 gagal |
| (b) `/pengelola` tanpa `"layout"` | Unit 8 gagal |
| (c) Aksi panel baru `trialSave` dengan fungsi revalidasi lokal yang kosong | Penjaga 1 gagal: `trialSave` muncul di daftar yang tidak memakai modul revalidasi |
| Kontrol: aksi yang sama dengan `revalidateAfterRoomChange` | Penjaga lulus, 11 test. Aturannya menerima bentuk yang benar |

### Akhir task 36

- `npx tsc --noEmit` dan `npx eslint` bersih.
- `npm run test:all` di latar belakang lulus pada percobaan pertama dalam 4,3 menit, dengan memori tersisa 1.528 MB:
  - unit: 26 berkas, 439 test;
  - emulator: 23 berkas, 333 test.

## Task 38 — Route unggah: pemeriksaan dan kode error (20–21 November 2026)

**Status: selesai, 21 November 2026.** Dimulai di laptop dan disimpan di branch `wip/task-38` (4eb6b21) karena memori laptop sempit, lalu diselesaikan di PC dan disatukan ke `main` sebagai satu commit. Bagian "Berkas yang berubah" dan "Sudah lulus (20 November 2026)" adalah catatan laptop; hasil di PC ada di "Dilanjutkan di PC".

### Berkas yang berubah

- `web/lib/server/rooms.ts`: `getAdminRoom(code)`, satu pembacaan dalam bentuk pengelola. Kode yang tidak sesuai pola atau tidak ada menjadi `null`, dan draf serta kamar tidak aktif ikut terbaca.
- `web/lib/server/upload-body.ts` (baru): `readLimitedBody(request, limit, tooLarge)` (T40).
  - `Content-Length` di atas batas ditolak sebelum body dibaca.
  - Byte yang tiba dihitung sambil dibaca, lalu `reader.cancel()` dipanggil begitu batas terlewati, apa pun isi header.
  - Body yang putus menjadi `BAD_REQUEST`.
- `web/lib/server/photo-upload.ts` (baru): `MAX_UPLOAD_BODY_BYTES`, yaitu 5 MB ditambah 16 KiB; `parsePhotoForm(body, contentType)` (T41); dan pesan-pesannya. Penguraiannya:
  - multipart lewat `new Response(...).formData()` milik undici, tanpa dependensi baru;
  - bukan multipart atau multipart rusak menjadi 400;
  - tanpa `file`, `file` ganda, `file` berupa teks, `alt_text` ganda atau lebih dari 150 karakter, dan bagian asing menjadi 422 dengan `details`.
- `web/lib/server/http.ts`: `HTTP_STATUS_BY_CODE` sesuai tabel kontrak 1.3, dan `appErrorResponse(error)`, yang mengirim `details` hanya untuk `VALIDATION_ERROR`.
- `web/app/api/admin/rooms/[code]/photos/route.ts` (baru): `POST` dengan urutan 11.2:
  1. `requireAdminRequest` (403, 401, 503);
  2. `getAdminRoom` (404, 503);
  3. `readLimitedBody` (413);
  4. `parsePhotoForm` (400, 422);
  5. `checkPhoto` (413 untuk berkas di atas 5 MB, 415);
  6. jumlah foto (409).

  Permintaan yang lulus semua pemeriksaan dijawab **501 sementara**, tanpa menyimpan apa pun. Penyimpanan baru datang di task 39.
- `.kiro/specs/project-foundation/design.md`: baris T40 dan T41 **[turunan]**, belum dikonfirmasi pemilik repo.
- Test baru:
  - `web/tests/emulator/photo-upload-checks.test.ts`;
  - `web/tests/server-actions-no-files.test.ts` (11.17);
  - `web/tests/http-errors.test.ts`;
  - `web/e2e/photo-upload-body.spec.ts`.
- Test yang diubah:
  - `web/tests/rooms-repository-guard.test.ts`: `getAdminRoom` di `KNOWN_EXPORTS`;
  - `web/tests/emulator/rooms-unreachable.test.ts`: `getAdminRoom` di daftar pembacaan pengelola.

### Sudah lulus (20 November 2026)

- `tests/emulator/photo-upload-checks.test.ts`, dijalankan sendiri lewat `firebase emulators:exec` dengan project `demo-kost-umik-susi`: 21 lulus, Duration 20,39 s. Isinya:
  - satu kasus per kode error;
  - `emulatorContents()` sama sebelum dan sesudah setiap penolakan (11.13);
  - `Content-Length` jujur 6 MB: 413, dan 0 byte ditarik dari stream;
  - stream 6 MB dengan header `content-length: 1000` yang berbohong: 413, byte yang ditarik di atas batas tetapi paling banyak dua potongan 64 KiB di atasnya, dan `cancel` terpanggil;
  - stream 6 MB tanpa header: 413;
  - berkas 5 MB + 1 byte di dalam body di bawah batas: 413;
  - berkas tepat 5 MB lolos pemeriksaan ukuran;
  - pasangan pemeriksaan mendapat error paling awal: tanpa sesi dan terlalu besar → 401 tanpa body dibaca; kode tidak dikenal dan terlalu besar → 404 tanpa body dibaca; terlalu besar dan format salah → 413; format salah dan 8 foto → 415.
- Unit `server-actions-no-files`, `rooms-repository-guard`, dan `proxy`: 3 berkas, 46 lulus.
- Unit `http-errors`: 2 lulus.
- `npx tsc --noEmit` dan `npx eslint` pada berkas baru: bersih.
- Percobaan negatif (e): aksi panel sementara `trialUpload` dengan `z.instanceof(FormData)` membuat test statis 1 gagal dan 6 lulus. Berkas dikembalikan dari salinan scratchpad, dan `diff` kosong.

### Dilanjutkan di PC (21 November 2026)

Lingkungan: PC Windows 11, memori 32 GB (sekitar 16 GB bebas sebelum tiap uji), Node.js 24.11.1, npm 11.6.2, OpenJDK 21.0.13.1, firebase CLI 15.36.0, Playwright 1.65.1 dengan Chrome for Testing 159.0.8154.6. Image memakai Node.js 24.16.0; penguraian multipart (`parsePhotoForm`, undici bawaan Node.js) karena itu diperiksa ulang di spec `gcp-deployment` (`design.md`, Risks). Test panjang dijalankan di latar belakang lewat `run-awake.ps1` di scratchpad, yang memanggil `SetThreadExecutionState`; pengaturan daya tidak diubah.

Repo PC disamakan dengan `wip/task-38` tanpa membuang apa pun: 12 berkas di pohon kerja PC sama hash-nya dengan 4eb6b21, berkas ke-13 (catatan ini) masih versi 2df8591, dan setelah `git add` 12 path, `git switch wip/task-38` berhasil dengan `git status` bersih dan `git diff 4eb6b21` kosong. Percobaan switch pertama ditolak git karena `git add` saya memakai opsi yang tidak ada (`--literally`), sehingga hanya satu path yang masuk index; tidak ada berkas yang berubah.

#### E2E pertama: satu test gagal, lalu tiga temuan

`npm run test:e2e` pertama: 32 lulus, 1 gagal. Yang gagal adalah kasus `Content-Length: 1000` yang berbohong. Jawabannya `HTTP/1.1 400 Bad Request` dan `Connection: close` tanpa body, yaitu 400 bawaan Node.js, bukan 400 JSON `BAD_REQUEST` dari route. Dua kasus lain lulus: jujur 6 MB 413 setelah 458.752 byte body terkirim; chunked 413 setelah 6.030.257 dari 67.108.864 byte. "Request body exceeded" tidak muncul di log server (stderr server diteruskan ke keluaran Playwright).

Probe sementara (`e2e/zz-probe-task38.spec.ts`, dihapus sesudahnya, tidak di-commit), soket mentah ke build standalone:

| Probe | Hasil |
| --- | --- |
| A. Jujur 6 MB, klien terus menulis setelah jawaban | 413 JSON dengan `Connection: keep-alive`; jawaban terlihat setelah 524.288 byte, lalu server masih menerima 5.898.240 byte lagi. **Sisa body dikuras.** |
| B. `Content-Length: 1000`, tidak ada byte sesudahnya | 400 JSON `BAD_REQUEST` dari route dengan `keep-alive`. Route hanya menerima 1000 byte. |
| C. Sama seperti B, lalu 256 KiB sampah setelah 2 detik | Setelah 400 JSON, sampah dibaca Node.js sebagai permintaan berikutnya dan dijawab 400 polos dengan `Connection: close`. |

Jadi kegagalan e2e berasal dari harapan test yang keliru: bila sampah langsung menyusul, 400 bawaan Node.js bisa mendahului jawaban route. Test diubah menjadi dua kasus (tanpa byte sesudahnya: 400 JSON route; dengan 6 MB sesudahnya: 400, tidak pernah 201 atau 5xx).

#### `Connection: close` pada penolakan (T42 [turunan])

Sesuai rencana serah terima, `Connection: close` dicoba pada jawaban 413 (percobaan sementara, berkas dikembalikan dari salinan). Hasil probe:

- A: server berhenti membaca setelah 458.752 byte (tulisan klien macet), 0 byte diterima setelah jawaban, 413 sampai, dan sambungan ditutup (sekali 1.184 ms, sekali 3.043 ms setelah mulai).
- D (chunked 64 MB, jawaban ditunggu): 413 pada 39 ms, sambungan ditutup pada 40 ms, tulisan klien berikutnya `ECONNRESET`.

Karena header itu berpengaruh, syarat "dikuras dan `Connection: close` tidak berpengaruh" tidak terpenuhi, dan header dipasang di `route.ts`: semua jawaban yang dikirim sebelum body selesai dibaca (403, 401, 503 sesi; 404, 503 kamar; 413, 400 pembacaan body). Jawaban setelah body terbaca penuh tetap tanpa header. Rinciannya T42 di `design.md`, bertanda [turunan] dan menunggu konfirmasi pemilik repo. Risiko baru di `design.md`: klien bisa menerima reset sambungan sebelum membaca 413; di Cloud Run dan browser HP **[belum terverifikasi]**.

Waktu tutup sambungan berubah-ubah (40 ms sampai 3 detik), jadi e2e tidak memeriksa kapan sambungan ditutup. Yang diperiksa: header `Connection: close` ada, dan setelah jawaban tiba klien terus mengirim sampai tulisan macet 2 detik atau gagal, dengan byte yang masih diterima server di bawah 1 MB.

Test baru di `photo-upload-checks.test.ts` (2): 403, 401, 404, dan 413 dari pemeriksaan ukuran memuat `Connection: close`; 400, 422, 415, dan 409 setelah body terbaca tidak.

#### Hasil akhir

- `npm run test:e2e`: 34 lulus dalam 1 menit, kode keluar 0. Jujur 6 MB: 413, 458.752 byte terkirim, 0 byte diterima setelah jawaban. Chunked: 413, 5.964.712 dari 67.108.864 byte, 0 byte setelah jawaban, `ECONNRESET`. `Content-Length` berbohong tanpa sisa: 400 JSON route; dengan 6 MB sesudahnya: 400. "Request body exceeded" tidak muncul di log keempat run e2e.
- `photo-upload-checks.test.ts` sendiri: 23 lulus.
- `npx tsc --noEmit` dan `npm run lint`: bersih.
- `npm run test:all` lulus pada percobaan pertama dalam 2,2 menit (memori bebas 16.870 MB sebelum uji): unit 28 berkas, 448 test; emulator 24 berkas, 357 test (Duration 117,27 s). Tambahan `getAdminRoom` di `rooms-unreachable.test.ts` ikut lulus.

#### Percobaan negatif

Tiap berkas disalin ke scratchpad sebelum diubah dan dikembalikan sesudahnya; hash sama dengan salinan, dan `git diff` berkas itu terhadap keadaan sebelum percobaan kosong.

| Perubahan sementara | Hasil |
| --- | --- |
| (a) `upload-body.ts` tidak menghitung byte (hanya percaya `Content-Length`) | 2 gagal: `Content-Length` 1000 yang berbohong, dan tanpa `Content-Length` |
| (b) `request.arrayBuffer()` lalu memeriksa panjang | 3 gagal: `Content-Length` jujur dibaca (ditarik bukan 0), berbohong, dan tanpa header |
| (c) body dibaca sebelum kamar | 2 gagal: kode tidak dikenal dan terlalu besar (body dibaca), dan T42 (404 tanpa `Connection: close`) |
| (d) format dari `Content-Type` berkas | 3 gagal: teks bernama `.jpg` (11.4), format salah dan 8 foto, dan T42 (415 tidak lagi terjadi) |
| (e) `Connection: close` dibuang | E2E 2 gagal; jujur 6 MB: 5.832.815 byte diterima setelah jawaban, chunked: 131.090 byte |

Satu kesalahan saya saat mengembalikan berkas setelah percobaan `Connection: close` pertama: `Copy-Item` dengan parameter tertukar menyalin berkas yang sudah diubah ke atas salinan `trial-conn`. Versi asli diambil dari salinan `backup-task38` (hash F75E06E3…, sama dengan 4eb6b21), lalu `git diff` berkas itu kosong sebelum T42 ditulis.

### Sumber batas body Next.js 16.4.6

Dari dokumentasi dan kode di `web/node_modules/next`:

- **Route handler: tidak ada batas bawaan.** Handler menerima body sebagai stream dari `IncomingMessage`.
- **`proxy.ts`:** body ditampung sampai 10 MB, lalu dipotong dengan peringatan, tanpa error ke klien. Itu hanya terjadi bila proxy berjalan untuk request tersebut.
  - Dokumentasi: `dist/docs/01-app/03-api-reference/05-config/01-next-config-js/proxyClientMaxBodySize.md`.
  - Nilai bawaan 10485760: `dist/server/config-shared.js:289`.
  - Penampung dan pemotongnya: `dist/server/body-streams.js:30` dan `:80–118` (`cloneBodyStream`).
  - `cloneBodyStream()` hanya dipanggil saat proxy dijalankan: `dist/server/next-server.js:1227` dan `dist/server/web/sandbox/sandbox.js:94`.
  - Matcher kita `/pengelola/:path*` (`web/proxy.ts:31`). `web/tests/proxy.test.ts:88` memastikan `/api/admin/rooms/A-01/photos` tidak cocok.
- **Server Action:** 1 MB bawaan `serverActions.bodySizeLimit`, dijawab 413 (`dist/server/app-render/action-handler.js:514–540`). `next.config.ts` tidak mengubahnya, dan `server-actions-no-files.test.ts` menjaganya.

### Tanda [belum terverifikasi]

Tiga pertanyaan dari laptop terjawab pada build standalone lokal: sisa body dikuras Node.js tanpa `Connection: close` dan tidak dikuras dengan header itu; jawaban 413 sampai ke klien yang masih mengirim; dengan `Content-Length` yang berbohong, route hanya menerima byte sebanyak yang diumumkan. Tanda itu dihapus untuk build standalone di `design.md` bagian "Unggah foto" dan Risks/Operasi, `requirements.md` 11.21, dan `tasks.md` task 38. Yang tetap [belum terverifikasi]: perilaku lapisan depan Cloud Run terhadap body besar, dan apakah browser HP menerima 413 sebelum sambungan ditutup.

### Keputusan pemilik repo yang diterapkan (21 November 2026)

- T40 dan T41 diterima (`design.md`, `docs/keputusan.md`).
- "Next.js 16.4.6" ditulis lengkap di `requirements.md` 11 dan `tasks.md` task 38.
- Jawaban 501 sementara diterima hanya sampai task 39, yang wajib menghapusnya dan menambah test bahwa route unggah tidak pernah menjawab 501 (`tasks.md` task 39).
- `CLAUDE.md` bagian 10: rincian [turunan] di `design.md` perlu konfirmasi pemilik repo, kecuali yang sudah tercatat diterima di `docs/keputusan.md`.
- Versi Node.js dicatat di setiap catatan uji task 38 sampai 40, dan Risks memuat pemeriksaan ulang penguraian multipart di Node.js 24.16.0.

Menunggu konfirmasi: T42 (`Connection: close` pada penolakan sebelum body selesai dibaca).

## Task 39 — Route unggah: simpan, penghapusan balik, dan revalidasi (21 November 2026)

Lingkungan sama dengan task 38 di PC: Node.js 24.11.1, npm 11.6.2, memori 32 GB, test panjang lewat `run-awake.ps1`.

### Berkas

- `web/lib/server/photo-store.ts` (baru): `storeRoomPhoto(code, file, altText)`. `processPhoto`, `newPhotoId`, tiga `saveObject` berurutan dengan `Content-Type` dari `PHOTO_FILES`, lalu `addRoomPhoto`. Bila ada yang gagal setelah olah foto, ketiga path objek foto itu dihapus dengan `deleteObject` (yang menganggap objek tidak ada sebagai berhasil), lalu error diteruskan. Kegagalan hapus dicatat di log tanpa data.
- `web/lib/server/rooms.ts`: `addRoomPhoto` mengembalikan `{ createdAt }` dalam ISO 8601 UTC, yaitu nilai yang ditulis ke entri, atau milik entri yang sudah ada dengan `id` yang sama.
- `web/lib/server/photo-files.ts`: `photoUrlPath(code, photoId, file)` untuk `urls` di jawaban.
- `web/app/api/admin/rooms/[code]/photos/route.ts`: setelah semua pemeriksaan, `storeRoomPhoto`, `revalidateRoomPages(room.code)`, lalu 201 `{ data: { id, alt_text, width, height, created_at, urls } }` dengan `Cache-Control: no-store`. `NOT_FOUND` dari `addRoomPhoto` dijawab dengan pesan 404 yang sama seperti kode tidak dikenal. Jawaban 501 sementara dan `UPLOAD_NOT_READY_MESSAGE` dihapus.
- `design.md`: tabel modul, bagian "Unggah foto", T43 **[turunan]**, dan risiko entri yang tertulis setelah objeknya dihapus.

### Test

- `web/tests/emulator/photo-upload-store.test.ts` (baru, 9 test), dengan foto 1600 × 1200 buatan `sharp` saat test berjalan:
  - 201 dengan bentuk kontrak 3.1; `id` UUID versi 4; `alt_text` dirapikan; ukuran `large.webp` 1280 × 960; `created_at` sama dengan entri di dokumen; tiga objek di emulator Storage; revalidasi dipanggil sekali dengan kode kamar;
  - `alt_text` kosong dan tidak dikirim disimpan null;
  - ketiga berkas bisa dibuka lewat `GET /foto/...` untuk kamar publik, dengan tipe dan format yang benar;
  - kamar draf dengan 7 foto menerima foto ke-8;
  - dua unggahan bersamaan pada kamar dengan 7 foto: satu 201, satu 409 `PHOTO_LIMIT_REACHED`, tepat 8 entri, dan hanya tiga objek milik foto yang tersimpan (11.6);
  - Storage gagal pada objek kedua: 502 `UPSTREAM_ERROR`, isi emulator sama dengan sebelum unggah, kamar masih bisa diubah dan dibaca (11.13, 11.15);
  - Firestore gagal setelah ketiga objek tersimpan: 503, isi emulator sama dengan sebelum unggah (11.14);
  - kamar hilang selama penyimpanan: 404 tanpa kode di pesan, tanpa objek tersisa;
  - tidak pernah 501: setiap unggahan di berkas ini memeriksa status bukan 501, dan route, `photo-upload.ts`, serta `photo-store.ts` tidak memuat `501` atau `UPLOAD_NOT_READY` (keputusan pemilik repo, 21 November 2026).
- `photo-upload-checks.test.ts`: dua test yang dulu mengharapkan 501 kini mengharapkan 415, karena byte buatan yang lolos semua pemeriksaan tidak bisa dibaca sebagai foto; isi emulator tetap sama.
- Emulator Storage tidak dikosongkan di antara test. Jalan pertama berkas baru gagal di dua test karena objek dari test sebelumnya dengan kode kamar yang sama ikut terhitung; kode kamar dibuat unik per test, kode aplikasi tidak diubah.

### Percobaan negatif

Berkas disalin ke scratchpad, dikembalikan sesudahnya, dan hash-nya sama dengan salinan.

| Perubahan sementara | Hasil |
| --- | --- |
| (f) penghapusan balik di `photo-store.ts` dimatikan | 4 gagal: unggahan bersamaan, Storage gagal, Firestore gagal, kamar hilang |
| (g) `revalidateRoomPages` tidak dipanggil | 1 gagal: 201 dengan bentuk kontrak (revalidasi) |
| (h) jawaban sukses dikirim dengan status 501 (ditulis `500 + 1`) | 5 gagal lewat pemeriksaan status di setiap unggahan; pemeriksaan teks statis tidak menangkap bentuk ini |

### Hasil

- `npx tsc --noEmit` dan `npm run lint`: bersih.
- `npm run test:all` lulus pada percobaan pertama dalam 2,1 menit (memori bebas 17.493 MB): unit 28 berkas, 448 test; emulator 25 berkas, 366 test.
- `npm run test:e2e` lulus (34) dalam 1 menit. Jujur 6 MB: 413, 0 byte diterima setelah jawaban. Chunked: 413, 65.545 byte diterima setelah jawaban (di bawah batas test 1 MB), tulisan berikutnya `ECANCELED`. "Request body exceeded" tidak muncul.

## Task 40 — Route `/foto/...`: cabang sesi pengelola (21 November 2026)

Lingkungan sama dengan task 38 dan 39 di PC: Node.js 24.11.1, npm 11.6.2, memori 32 GB, test panjang lewat `run-awake.ps1`.

### Berkas

- `web/app/foto/[...path]/route.ts`: satu pembacaan `getAdminRoom` menggantikan `getPublicRoom`. Foto yang tidak terdaftar langsung 404. Kamar publik (aktif dan `verified`) dilayani dengan cache publik tanpa memeriksa sesi. Kamar draf atau tidak aktif hanya dilayani bila cookie `__session` tidak kosong dan `checkSessionCookie` menjawab sah, dengan `Cache-Control: private, no-store`; selain itu 404 yang sama. Cookie tidak pernah dihapus dari route ini.
- `web/lib/server/admin-action.ts`: `sessionCookieOf(request)`, dipakai route foto dan `requireAdminRequest`.
- `design.md`: bagian "Route `/foto/...`" dan T44 **[turunan]**.

### Test

`web/tests/emulator/photo-route-session.test.ts` (baru, 7 test). Setiap pemakaian Admin Auth dihitung, dan bisa diarahkan ke port tertutup (`unreachable-auth.ts`):

- draf dengan sesi pengelola sah: 200, `image/webp`, `private, no-store`, isi sama dengan objek;
- tidak aktif dengan sesi sah: 200, `private, no-store`;
- foto tidak terdaftar dengan sesi: 404, tanpa panggilan Authentication;
- draf tanpa cookie dan dengan cookie kosong: 404 yang sama, tanpa panggilan Authentication;
- tidak aktif dengan sesi akun tanpa claim `admin` dan dengan cookie rusak: 404 yang sama;
- draf dengan sesi yang tidak bisa diperiksa (Authentication di port tertutup): 404 yang sama (12.9);
- kamar publik dengan cookie saat Authentication tidak terjangkau: 200 dengan cache publik dan nol panggilan Authentication (12.5).

Setiap 404 diperiksa sama: status, `Content-Type`, `Cache-Control: no-store`, tanpa `Set-Cookie`, dan body yang sama. Test route foto yang sudah ada (`photo-route`, `photo-route-listeners`, `photo-route-unreachable`) tetap lulus; bersama berkas baru, 4 berkas dan 21 test.

### Percobaan negatif

| Perubahan sementara | Hasil |
| --- | --- |
| (i) sesi dianggap sah selama Authentication terjangkau, tanpa melihat claim | 1 gagal: akun tanpa claim dan cookie rusak |
| (j) sesi diperiksa juga untuk kamar publik | 1 gagal: 12.5 (kamar publik memanggil Authentication) |
| (k) jawaban untuk sesi pengelola memakai cache publik | 2 gagal: draf dan tidak aktif dengan `private, no-store` |

Berkas dikembalikan dari salinan scratchpad sesudah tiap percobaan; hash sama.

### Hasil

- `npx tsc --noEmit` dan `npm run lint`: bersih.
- `npm run test:all` lulus pada percobaan pertama dalam 2,2 menit (memori bebas 17.098 MB): unit 28 berkas, 448 test; emulator 26 berkas, 373 test.
- `npm run test:e2e` lulus (34) dalam 1 menit.

## Task 41 — Modul `day` (21 November 2026)

Lingkungan: PC 32 GB, Windows 11 Pro, Node.js 24.11.1, npm 11.6.2. Zona waktu
PC `Asia/Jakarta` (offset −420 menit menurut `getTimezoneOffset`).

- `lib/server/day.ts`: `wibDate(now)` menambah offset tetap +07:00
  (`WIB_OFFSET_MS`) lalu memakai tanggal UTC; `dayWindow(now)` memberi
  `{ start, end, days }` dengan 30 tanggal (`WINDOW_DAYS`). Tanpa `Intl` dan
  tanpa zona waktu proses. Tanggal tidak sah ditolak `RangeError` (T45
  **[turunan]**).
- `tests/day.test.ts`, 14 test:
  - 16.59.59.000 dan 16.59.59.999 UTC tetap tanggal itu; 17.00.00.000 UTC
    tanggal berikutnya; diperiksa di setiap hari 2026, 2027, dan 2028
    (termasuk 31 Desember ke 1 Januari dan 28 Februari ke 29 Februari 2028);
  - tanpa daylight saving: setiap jam 2026 sampai 2028 (26.304 jam) sama dengan
    `Intl.DateTimeFormat` zona `Asia/Jakarta`; hasil tidak berubah saat
    `process.env.TZ` diganti `Europe/Amsterdam`, `America/New_York`,
    `Australia/Lord_Howe`, dan `UTC`, dan test memastikan pergantian zona itu
    memang sampai ke proses (offset musim panas dan dingin Amsterdam berbeda);
  - jendela: 30 tanggal unik dan berurutan; pada 16.59.59.999 UTC tanggal
    21 November 2026 jendelanya 23 Oktober sampai 21 November, pada
    17.00.00 UTC 24 Oktober sampai 22 November, dan 23 Oktober keluar; melintasi
    pergantian tahun dan 29 Februari 2028;
  - 13.12: hari WIB baru memberi kunci dokumen baru.

### Percobaan negatif

Salinan di `scratchpad\trial-41\day.ts`; setelah tiap percobaan berkas
dikembalikan dan hash SHA-256 sama.

| Percobaan | Hasil |
| --- | --- |
| (l) offset 8 jam | 9 gagal (batas hari, setiap hari, `Asia/Jakarta`, jendela) |
| (m) `Intl` dengan zona `Europe/Amsterdam` | 9 gagal, termasuk perbandingan `Asia/Jakarta` |
| (n) `WINDOW_DAYS` 31 | 4 gagal (semua test jendela) |
| (o) tanggal lokal proses (`getFullYear`, `getMonth`, `getDate`) | 3 gagal: test zona proses. Test batas hari tetap lulus karena zona PC memang `Asia/Jakarta`; tanpa test zona proses, kesalahan ini tidak terlihat di PC ini |

### Hasil

- `npx tsc --noEmit` dan `npx eslint` pada berkas baru: bersih.
- `npm run test:all` lulus dalam 2,1 menit (memori bebas 16.601 MB): unit 29
  berkas, 462 test; emulator 26 berkas, 373 test.

## Task 42 — Pencatatan klik WhatsApp (21 November 2026)

Lingkungan: PC 32 GB, Windows 11 Pro, Node.js 24.11.1, npm 11.6.2, Chromium
Playwright 159.0.8154.6; emulator `demo-kost-umik-susi` saja.

- Kontrak lebih dulu: `docs/api-contract.md` 1.2 dan 2.4 mencatat
  `Content-Type` body dari `navigator.sendBeacon` dan batas body 1 KiB
  (**[turunan]**, T46); riwayat perubahan ditambah satu baris tanpa menaikkan
  versi.
- `lib/schemas/whatsapp-click.ts`: `z.strictObject({ room_code: roomCodeSchema })`.
- `lib/server/whatsapp-clicks.ts`: `recordWhatsappClick(code, now?)`, satu
  `set` dengan `merge`, `counts.{kode}` = `increment(1)` dan `updatedAt`.
- `app/api/whatsapp-clicks/route.ts`: `Origin`, body (1 KiB, JSON, skema),
  kamar publik, sesi bila cookie `__session` tidak kosong, lalu penambahan;
  selalu 204 dengan `Cache-Control: no-store`.
- `lib/server/admin-action.ts`: `originMatchesHost` diekspor; route pengelola
  tetap menolak permintaan tanpa `Origin`. `lib/server/firebase.ts`:
  `increment`.

### `Content-Type` dari `navigator.sendBeacon`

`e2e/whatsapp-click.spec.ts` memanggil
`navigator.sendBeacon("/api/whatsapp-clicks", JSON.stringify({ room_code }))`
dari halaman `/kamar/E2E-KLIK` pada build standalone. Yang teramati di
Chromium 159.0.8154.6:

- `sendBeacon` mengembalikan `true`;
- request `POST` dengan `content-type=text/plain;charset=UTF-8` dan
  `origin=http://127.0.0.1:3100`, body `{"room_code":"E2E-KLIK"}`;
- jawaban 204 tanpa body; dokumen hari ini di emulator bertambah 1, lalu 2
  pada beacon kedua;
- beacon untuk kamar draf mendapat 204 yang sama dan tidak dihitung.

Browser lain (Safari, Firefox, Chrome Android) tidak diperiksa; perilakunya
**[belum terverifikasi]**, tetapi route tidak bergantung pada `Content-Type`.

### Test otomatis

`tests/emulator/whatsapp-clicks.test.ts`, 37 test:

- klik sah: `counts` dan `updatedAt` saja; kode dirapikan; `application/json`
  dan `text/plain;charset=UTF-8` sama-sama diterima; tanpa `Origin` dan
  `Origin` yang sama dengan host dihitung; tanpa cookie atau cookie kosong
  tidak memanggil Authentication; cookie rusak dan akun tanpa claim dihitung;
- 17 keadaan yang tidak dihitung, masing-masing dengan isi emulator yang tidak
  berubah dan jawaban yang sama persis: body bukan JSON, kosong, tanpa
  `room_code`, field asing, angka, kode tidak sah, array, bukan UTF-8, lebih
  dari 1 KiB; kamar tidak dikenal, draf, tidak aktif; sesi pengelola sah;
  `Origin` asing, `null`, port lain, bukan URL;
- sesi yang tidak bisa diperiksa (Authentication di port tertutup) tidak
  dihitung dan cookie tidak dihapus; route tidak memeriksa sesi untuk klik
  yang toh tidak dihitung;
- jawaban klik yang dihitung sama persis dengan semua jawaban klik yang tidak
  dihitung;
- Firestore tak terjangkau: 204 pada batas waktu baca pendek; penulisan yang
  gagal juga 204; `recordWhatsappClick` gagal `SERVICE_UNAVAILABLE` pada batas
  waktu tulis pendek;
- 25 klik bersamaan tepat 25; 10 klik berurutan dari "pengunjung" yang sama
  tepat 10; dua kamar bersamaan (12 dan 7) tidak tercampur;
- privasi: request membawa `x-forwarded-for`, `x-real-ip`, `user-agent`,
  `cookie`, dan `referer` bertanda; tanda itu tidak ada di isi emulator dan di
  `console.log/info/warn/error/debug`, juga saat penulisan gagal, Authentication
  tidak terjangkau, dan Firestore tidak terjangkau; kode kamar juga tidak
  tertulis di log;
- dokumen kemarin tidak berubah setelah klik hari ini; klik pada
  16.59.59.999 UTC dan 17.00.00 UTC masuk ke dua dokumen.

### Percobaan negatif

Salinan di `scratchpad\trial-42\`; setelah tiap percobaan berkas dikembalikan
dan hash SHA-256 sama.

| Percobaan | Hasil |
| --- | --- |
| (p) baca lalu tulis tanpa `increment` | 2 gagal: 25 klik bersamaan, dua kamar bersamaan |
| (q) pemeriksaan sesi dibuang | 3 gagal |
| (r) log memuat `user-agent` | 3 gagal, termasuk test privasi |
| (s) pemeriksaan `Origin` dibuang | 6 gagal |
| (t) jawaban 202 bila klik tidak dihitung | 19 gagal |
| (u) sesi yang tidak bisa diperiksa dihitung | 1 gagal (15.15) |

### Hasil

- `npx tsc --noEmit` dan `npm run lint`: bersih.
- `npm run test:all` percobaan pertama **gagal** di test unit: worker Vitest
  untuk `tests/photos.test.ts` (berkas yang tidak diubah task ini, memakai
  `sharp`) berhenti dengan kode 3221226505 (0xC0000409) dan 10 test-nya tidak
  berjalan; 28 dari 29 berkas lulus. Test emulator tidak dijalankan karena
  `npm test` gagal. Penyebabnya **[belum terverifikasi]**; belum pernah
  tercatat sebelumnya. Dicatat apa adanya.
- `npm run test:all` dijalankan ulang tanpa perubahan apa pun dan lulus dalam
  2,2 menit (memori bebas 16.639 MB): unit 29 berkas, 463 test; emulator 27
  berkas, 410 test.
- `npm run test:e2e` lulus (36) dalam 1 menit, tanpa "Request body exceeded".

## Task 43 — `getMostAskedRooms` (21 November 2026)

Lingkungan: PC 32 GB, Windows 11 Pro, Node.js 24.11.1, npm 11.6.2; emulator
`demo-kost-umik-susi` saja.

- `getMostAskedRooms(now)` di `lib/server/whatsapp-clicks.ts`: satu `getAll`
  untuk 30 dokumen hari (`dayWindow`) dan `listPublicRooms`; jumlah per kamar;
  hanya kamar publik dengan minimal satu klik; urut jumlah terbesar lalu kode;
  paling banyak tiga (`MOST_ASKED_LIMIT`); peringkat kompetisi (T47
  **[turunan]**).
- Label di data yang dikembalikan: `sourceLabel` "Jumlah klik tombol WhatsApp di
  katalog ini", `countLabel` "klik tombol WhatsApp", `emptyMessage` "Belum ada
  klik tombol WhatsApp pada periode ini." Keadaan kosong: `state: "empty"`,
  `rooms: []`, periode dan label yang sama.

### Test otomatis

`tests/emulator/most-asked-rooms.test.ts`, 17 test:

- urutan jumlah terbesar; seri di dalam tiga (5, 5, 3 menjadi peringkat 1, 1,
  3, urut kode); seri di batas tiga (5, 4, 4, 4 dipotong menurut kode); empat
  kamar seri di puncak tetap tiga; nama dan tipe kamar ikut;
- kamar draf, tidak aktif, dan kode tidak dikenal tidak tampil; kamar yang
  berubah menjadi draf langsung hilang walaupun kliknya tetap di dokumen hari;
  nol, negatif, pecahan, teks, dan null diabaikan; kamar simulasi diurutkan
  menurut klik seperti kamar lain, tanpa melihat status;
- keadaan kosong tanpa klik, dan bila klik hanya milik kamar yang bukan
  publik atau di luar jendela, dengan periode dan label yang sama;
- label: ketiganya memuat "klik tombol WhatsApp"; JSON hasil, termasuk nama
  field, tidak cocok dengan pola peminatan, penyewaan, atau popularitas
  (`minat`, `sewa`, `terlaris`, `diminati`, `booking`, `popular`, `interest`,
  `rent`, dan lain-lain);
- jendela: hari ke-30 ke belakang dihitung, hari ke-31 tidak; pada
  17.00.00 UTC periode bergeser satu hari; klik lewat `POST` route task 42
  terhitung pada pemanggilan berikutnya; hasil sama dengan penjumlahan ulang
  dokumen mentah oleh test;
- Firestore tak terjangkau: `SERVICE_UNAVAILABLE` pada batas waktu baca
  pendek.

### Percobaan negatif

Salinan di `scratchpad\trial-43\whatsapp-clicks.ts`; setelah tiap percobaan
berkas dikembalikan dan hash SHA-256 sama.

| Percobaan | Hasil |
| --- | --- |
| (v) jendela 31 hari | 3 gagal |
| (w) urutan kode di antara yang seri dibalik | 4 gagal |
| (x) klik kamar yang bukan publik ikut dihitung | 3 gagal |
| (y) label "Jumlah peminat dari klik tombol WhatsApp" | 1 gagal (pola label) |
| (z) kamar dengan nol klik ikut | 5 gagal |

### Hasil

- `npx tsc --noEmit` dan `npm run lint`: bersih.
- `npm run test:all` lulus pada percobaan pertama dalam 2,2 menit (memori bebas
  16.845 MB): unit 29 berkas, 463 test; emulator 28 berkas, 427 test.
- `npm run test:e2e` tidak dijalankan ulang: task ini tidak mengubah route
  atau halaman. Hasil terakhir 36 lulus di task 42.

## Keputusan atas laporan task 38 sampai 40 (21 November 2026)

- T42, T43, dan T44 diterima pemilik repo (`design.md`, `docs/keputusan.md`).
  Untuk T43, Risks mencatat objek yatim yang bisa tertinggal bila penghapusan
  balik gagal; objek itu tidak tersaji karena `/foto/...` menolak foto yang
  tidak terdaftar sebelum melihat bucket (`app/foto/[...path]/route.ts`,
  pemeriksaan `room.photos.some(...)` sebelum `isManager` dan
  `openObjectStream`).
- Branch `wip/task-38` dihapus atas izin pemilik repo. Pemeriksaan sebelum
  menghapus (PC):
  - `git log main..wip/task-38` dan `git log main..origin/wip/task-38`
    sama-sama menampilkan `bded7ef` dan `4eb6b21`. Ujung di origin ternyata
    `bded7ef`, bukan `4eb6b21`; `4eb6b21` adalah induknya
    (`git merge-base --is-ancestor 4eb6b21 bded7ef` benar);
  - `git diff wip/task-38 94fc7da` dan `git diff origin/wip/task-38 94fc7da`
    kosong: tree commit squash di `main` sama persis dengan ujung branch;
    basis keduanya `2df8591`;
  - `git branch -d wip/task-38` diterima dengan peringatan "merged to
    refs/remotes/origin/wip/task-38, but not yet merged to HEAD" (wajar untuk
    squash); `git push origin --delete wip/task-38` berhasil;
    `git ls-remote origin "wip/*"` kosong.
- Folder scratchpad `backup-task38`, `trial-38`, `trial-39`, `trial-40`, dan
  `trial-conn` dihapus atas izin pemilik repo.

## Keputusan atas laporan task 41 sampai 43 (21 November 2026)

- T45, T46, dan T47 diterima pemilik repo (`design.md`, `docs/keputusan.md`),
  termasuk catatan kontrak 1.2 dan 2.4 untuk body `sendBeacon`.
- Crash worker 0xC0000409 di `tests/photos.test.ts` (task 42) tidak
  diselidiki sekarang. Setiap `npm run test:all` dicatat di tabel di bawah:
  muncul atau tidak, dan di berkas mana. Bila muncul lagi, test dijalankan
  ulang tanpa perubahan, frekuensinya dilaporkan, dan tidak ada yang diubah
  sebelum pemilik repo ditanya.

### Catatan crash worker per `npm run test:all`

Semua di PC, Node.js 24.11.1. Tiga baris pertama dari task 41 sampai 43,
sebelum aturan ini.

| Waktu (WIB) | Task | Hasil | Crash 0xC0000409 | Berkas |
| --- | --- | --- | --- | --- |
| 21 November 2026 | 41 | lulus | tidak | — |
| 21 November 2026 | 42, percobaan 1 | gagal | ya | `tests/photos.test.ts` |
| 21 November 2026 | 42, percobaan 2 | lulus | tidak | — |
| 21 November 2026 | 43 | lulus | tidak | — |
| 21 November 2026, 23.39 | 44 | lulus | tidak | — |
| 21 November 2026, 23.48 | 45 | lulus | tidak | — |
| 21 November 2026, 23.54 | 46, percobaan 1 | gagal: 2 test `tests/emulator/chat-quota.test.ts` (lihat "Penyelidikan kegagalan chat-quota") | tidak | — |
| 22 November 2026, 10.13 | perbaikan test chat-quota (dengan kode task 46 di working tree) | lulus | tidak | — |
| 22 November 2026, 10.22 | T54 (dengan kode task 46 di working tree) | lulus | tidak | — |
| 22 November 2026, 10.29 | T53 (dengan kode task 46 di working tree) | lulus | tidak | — |
| 22 November 2026, 11.04 | 46, percobaan 2 | lulus | tidak | — |
| 22 November 2026, 11.14 | 47 | lulus | tidak | — |
| 22 November 2026, 11.36 | T51, jenis `unexpected` | lulus | tidak | — |
| 22 November 2026, 11.44 | 48 | lulus | tidak | — |
| 22 November 2026, 11.54 | 49 | lulus | tidak | — |
| 22 November 2026, 14.27 | 55 | lulus | tidak | — |
| 22 November 2026, 14.47 | 56 | lulus | tidak | — |
| 22 November 2026, 15.02 | 57 | lulus | tidak | — |

#### Node.js 24.16.0 (sejak 23 November 2026)

Keputusan pemilik repo, 23 November 2026: crash 0xC0000409 diamati di setiap
run berikutnya, dan muncul atau tidaknya dicatat di sini. Run sesudah Node.js
di PC diperbarui ke 24.16.0 (npm 11.13.0). Setiap log di scratchpad di-grep
untuk `3221226505`, `0xC0000409`, `-1073740791`, dan `exited unexpectedly`.
`test:all` ikut menjalankan skrip `create-admin` lewat
`tests/emulator/create-admin.test.ts`, jadi crash saat skrip itu keluar
(deploy pratinjau) juga teramati di sini, walaupun hanya di emulator.

| Waktu (WIB) | Run | Hasil | Crash 0xC0000409 | Log |
| --- | --- | --- | --- | --- |
| 23 November 2026 | `npm ci` (perbaikan lockfile) | lulus | tidak | 146 |
| 23 November 2026, 21.52 | `test:all` (perbaikan lockfile) | lulus, 988 dan 636 | tidak | 147 |
| 23 November 2026, 21.56 | `test:e2e` (perbaikan lockfile) | lulus, 130 | tidak | 148 |
| 23 November 2026 | `npm test` sebelum commit `163ef5f` | lulus, 988 | tidak | 149 |
| 23 November 2026 | `npm ci` (engines) | lulus | tidak | 156 |
| 23 November 2026, 22.09 | `test:all` (engines dan test lockfile) | lulus, 993 dan 636 | tidak | 157 |
| 23 November 2026, 22.13 | `test:e2e` (engines dan test lockfile) | lulus, 130 | tidak | 158 |
| 24 November 2026 | `npm test`, `playwright test` per berkas, dan percobaan negatif (`room-management` task 17) | sesuai harapan | tidak | 160–171 |
| 24 November 2026, 01.03 | `test:all` (`room-management` task 17) | lulus, 996 dan 636 | tidak | 172 |
| 24 November 2026, 01.08 | `test:e2e` (`room-management` task 17) | lulus, 131 | tidak | 173 |
| 24 November 2026 | `npm test`, percobaan negatif, dan ukur tinggi baris (lanjutan `room-management` task 17) | sesuai harapan | tidak | 175–178 |
| 24 November 2026, 09.07 | `test:all` (lanjutan `room-management` task 17) | lulus, 996 dan 636 | tidak | 179 |
| 24 November 2026, 09.11 | `test:e2e` (lanjutan `room-management` task 17) | lulus, 131 | tidak | 180 |
| 24 November 2026 | `vitest run` per berkas dan percobaan negatif (`public-catalog` task 5) | sesuai harapan | tidak | 182–184, 187 |
| 24 November 2026, 09.18 | `test:all` (`public-catalog` task 5) | lulus, 1017 dan 636 | tidak | 185 |
| 24 November 2026, 09.22 | `test:e2e` (`public-catalog` task 5) | lulus, 131 | tidak | 186 |
| 24 November 2026 | `playwright test` per berkas dan percobaan negatif (`public-catalog` task 6) | sesuai harapan | tidak | 188–191 |
| 24 November 2026, 09.34 | `test:all` (`public-catalog` task 6) | lulus, 1019 dan 636 | tidak | 192 |
| 24 November 2026, 09.38 | `test:e2e` (`public-catalog` task 6) | lulus, 140 | tidak | 193 |
| 24 November 2026 | `vitest run` dan `playwright test` per berkas, percobaan negatif (`public-catalog` task 7) | sesuai harapan | tidak | 195–202, 205 |
| 24 November 2026, 10.13 | `test:all` (`public-catalog` task 7, run pertama) | gagal, 1 test unit `no-emoji` | tidak | 203 |
| 24 November 2026, 10.13 | `test:all` (`public-catalog` task 7, run kedua) | gagal, 1 test emulator `chat-quota` (bersamaan) | tidak | 206 |
| 24 November 2026, 10.18 | `test:all` (`public-catalog` task 7, run ketiga) | lulus, 1028 dan 636 | tidak | 207 |
| 24 November 2026, 10.21 | `test:e2e` (`public-catalog` task 7) | lulus, 146 | tidak | 208 |
| 24 November 2026 | `vitest run` dan `playwright test` per berkas, percobaan negatif (`public-catalog` task 8) | sesuai harapan | tidak | 210–214 |
| 24 November 2026, 10.31 | `test:all` (`public-catalog` task 8) | lulus, 1033 dan 636 | tidak | 215 |
| 24 November 2026, 10.35 | `test:e2e` (`public-catalog` task 8) | lulus, 153 | tidak | 216 |
| 24 November 2026 | `vitest run` dan `playwright test` per berkas, percobaan negatif (`public-catalog` task 9) | sesuai harapan | tidak | 218–221 |
| 24 November 2026, 10.47 | `test:all` (`public-catalog` task 9, run pertama) | gagal, 1 test unit teks bawaan foto | tidak | 222 |
| 24 November 2026, 10.47 | `test:all` (`public-catalog` task 9, run kedua) | lulus, 1036 dan 636 | tidak | 223 |
| 24 November 2026, 10.51 | `test:e2e` (`public-catalog` task 9) | lulus, 165 | tidak | 224 |
| 24 November 2026 | `npm test` sesudah dokumen, tangkapan layar katalog, dan `npm test` sesudah `docs/STATUS.md` (`public-catalog` task 9) | lulus | tidak | 225–227 |
| 24 November 2026 | skrip ukur baris panel, `npm test`, dan `vitest run` percobaan negatif (`public-catalog` task 9a) | sesuai harapan | tidak | 228–232 |
| 24 November 2026, 17.25 | `test:all` (`public-catalog` task 9a) | lulus, 1045 dan 636 | tidak | 233 |
| 24 November 2026, 17.29 | `test:e2e` (`public-catalog` task 9a, run pertama) | gagal, 1 test (selector test) | tidak | 234 |
| 24 November 2026, 17.35 | `playwright test` dua berkas, lalu `test:e2e` (`public-catalog` task 9a, run kedua) | lulus, 43, lalu 165 | tidak | 235–236 |
| 24 November 2026 | tinggi baris dan tangkapan layar (`public-catalog` task 9a) | lulus | tidak | 237 |
| 24 November 2026 | `tsc`, lint, `npm test`, `playwright test` per berkas, pemeriksaan tanpa JavaScript, dan percobaan negatif (`public-catalog` task 10) | sesuai harapan | tidak | 239–249 |
| 24 November 2026, 17.54 | `test:all` (`public-catalog` task 10) | lulus, 1051 dan 636 | tidak | 250 |
| 24 November 2026, 17.58 | `test:e2e` (`public-catalog` task 10) | lulus, 171 | tidak | 251 |
| 24 November 2026 | `npm test` sesudah dokumen (`public-catalog` task 10) | lulus | tidak | 252 |
| 24 November 2026 | `tsc`, lint, `npm test`, `playwright test` per berkas, dan percobaan negatif (`public-catalog` task 11) | sesuai harapan | tidak | 253–256 |
| 24 November 2026, 18.07 | `test:all` (`public-catalog` task 11) | lulus, 1052 dan 636 | tidak | 257 |
| 24 November 2026, 18.11 | `test:e2e` (`public-catalog` task 11) | lulus, 174 | tidak | 258 |
| 24 November 2026 | `vitest run --reporter=verbose` (`public-catalog` task 11) | lulus | tidak | 259 |
| 24 November 2026 | `npm test` sesudah dokumen (`public-catalog` task 11) | lulus | tidak | 260 |
| 24 November 2026 | `tsc`, `playwright test` per berkas, dan percobaan negatif (`public-catalog` task 12) | sesuai harapan | tidak | 261–267 |
| 24 November 2026, 18.21 | `test:all` (`public-catalog` task 12) | lulus, 1052 dan 636 | tidak | 268 |
| 24 November 2026, 18.25 | `test:e2e` (`public-catalog` task 12) | lulus, 185 | tidak | 269 |
| 24 November 2026 | `npm test` sesudah dokumen (`public-catalog` task 12) | lulus | tidak | 270 |
| 24 November 2026 | `tsc`, lint, `playwright test` alur utama, dan percobaan negatif (`public-catalog` task 13) | sesuai harapan | tidak | 271–273 |
| 24 November 2026, 18.33 | `test:all` (`public-catalog` task 13) | lulus, 1052 dan 636 | tidak | 274 |
| 24 November 2026, 18.37 | `test:e2e` (`public-catalog` task 13) | lulus, 186 | tidak | 275 |
| 24 November 2026 | `npm test` sesudah dokumen, tangkapan layar detail, dan `npm test` sesudah `docs/STATUS.md` (`public-catalog` task 13) | lulus | tidak | 276–281 |
| 24 November 2026 | `vitest run`, `tsc`, dan lint (`room-dashboard` task 1) | lulus | tidak | 282 |
| 24 November 2026, 21.18 | `test:all` (`room-dashboard` task 1) | lulus, 1053 dan 636 | tidak | 283 |
| 24 November 2026, 21.21 | `test:e2e` (`room-dashboard` task 1) | lulus, 186 | tidak | 284 |
| 24 November 2026 | `npm test` sesudah dokumen (`room-dashboard` task 1); `vitest run` unit dan emulator, percobaan negatif (`room-dashboard` task 2) | sesuai harapan | tidak | 285–288 |
| 24 November 2026, 21.27 | `test:all` (`room-dashboard` task 2) | lulus, 1066 dan 638 | tidak | 289 |
| 24 November 2026, 21.31 | `test:e2e` (`room-dashboard` task 2) | lulus, 186 | tidak | 290 |
| 24 November 2026 | `npm test` sesudah dokumen (`room-dashboard` task 2); `vitest run`, `tsc`, lint, percobaan negatif (`room-dashboard` task 3) | sesuai harapan | tidak | 291–295 |
| 24 November 2026, 21.37 | `test:all` (`room-dashboard` task 3) | lulus, 1077 dan 638 | tidak | 296 |
| 24 November 2026, 21.41 | `test:e2e` (`room-dashboard` task 3) | lulus, 186 | tidak | 297 |
| 24 November 2026 | `npm test` sesudah dokumen (`room-dashboard` task 3); `vitest run`, build, `playwright test` per berkas, percobaan negatif N1 sampai N3 (`room-dashboard` task 4) | sesuai harapan | tidak | 298–304 |
| 24 November 2026, 21.53 | `test:all` (`room-dashboard` task 4) | lulus, 1079 dan 638 | tidak | 305 |
| 24 November 2026, 21.56 | `test:e2e` (`room-dashboard` task 4) | lulus, 186 | tidak | 306 |
| 24 November 2026 | `npm test` sesudah dokumen (`room-dashboard` task 4); `playwright test` per berkas dan percobaan negatif (`room-dashboard` task 5) | sesuai harapan | tidak | 307–309 |
| 24 November 2026, 22.03 | `test:all` (`room-dashboard` task 5) | lulus, 1079 dan 638 | tidak | 310 |
| 24 November 2026, 22.07 | `test:e2e` (`room-dashboard` task 5) | lulus, 189 | tidak | 311 |
| 24 November 2026 | `npm test` sesudah dokumen (`room-dashboard` task 5); `playwright test` per berkas dan percobaan negatif (`room-dashboard` task 6) | sesuai harapan | tidak | 312–315 |
| 24 November 2026, 22.16 | `test:all` (`room-dashboard` task 6) | lulus, 1079 dan 638 | tidak | 316 |
| 24 November 2026, 22.20 | `test:e2e` (`room-dashboard` task 6) | lulus, 196 | tidak | 317 |
| 24 November 2026 | `npm test` sesudah dokumen (`room-dashboard` task 6) | lulus | tidak | 318 |
| 24 November 2026, 22.27 | `test:all` (`room-dashboard` task 7) | lulus, 1079 dan 638 | tidak | 319 |
| 24 November 2026, 22.31 | `test:e2e` (`room-dashboard` task 7) | lulus, 196 | tidak | 320 |
| 24 November 2026 | Tangkapan layar dashboard (`room-dashboard` task 7) | 3 lulus, dua kali | tidak | 321–322 |
| 24 November 2026 | `npm test` sesudah dokumen (`room-dashboard` task 7); `vitest run`, `tsc`, lint, percobaan negatif (`popular-rooms` task 1) | sesuai harapan | tidak | 323–326 |
| 24 November 2026, 22.38 | `test:all` (`popular-rooms` task 1) | lulus, 1083 dan 638 | tidak | 327 |
| 24 November 2026, 22.42 | `test:e2e` (`popular-rooms` task 1) | lulus, 196 | tidak | 328 |
| 24 November 2026 | `npm test` sesudah dokumen (`popular-rooms` task 1); `tsc`, lint, `vitest run` emulator, percobaan negatif (`popular-rooms` task 2) | sesuai harapan | tidak | 329–331 |
| 24 November 2026, 22.49 | `test:all` (`popular-rooms` task 2) | lulus, 1083 dan 640 | tidak | 332 |
| 24 November 2026, 22.53 | `test:e2e` (`popular-rooms` task 2) | lulus, 196 | tidak | 333 |
| 24 November 2026 | `npm test` sesudah dokumen (`popular-rooms` task 2); `vitest run`, `tsc`, lint, percobaan negatif (`popular-rooms` task 3) | sesuai harapan (run 335 gagal di test, diperbaiki) | tidak | 334–338 |
| 24 November 2026, 22.59 | `test:all` (`popular-rooms` task 3) | lulus, 1099 dan 640 | tidak | 339 |
| 24 November 2026, 23.03 | `test:e2e` (`popular-rooms` task 3) | lulus, 196 | tidak | 340 |
| 24 November 2026 | `npm test` sesudah dokumen (`popular-rooms` task 3); `tsc`, lint, `vitest run`, `playwright test` per berkas, percobaan negatif (`popular-rooms` task 4) | sesuai harapan | tidak | 341–344 |
| 24 November 2026, 23.11 | `test:all` (`popular-rooms` task 4) | lulus, 1099 dan 640 | tidak | 345 |
| 24 November 2026, 23.15 | `test:e2e` (`popular-rooms` task 4) | lulus, 200 | tidak | 346 |
| 24 November 2026 | `npm test` sesudah dokumen (`popular-rooms` task 4); `playwright test` per berkas dan percobaan negatif (`popular-rooms` task 5) | sesuai harapan | tidak | 347–350 |
| 24 November 2026, 23.24 | `test:all` (`popular-rooms` task 5) | lulus, 1099 dan 640 | tidak | 351 |
| 24 November 2026, 23.28 | `test:e2e` (`popular-rooms` task 5) | lulus, 205 | tidak | 352 |
| 24 November 2026 | `npm test` sesudah dokumen (`popular-rooms` task 5); `playwright test` per berkas dan percobaan negatif (`popular-rooms` task 6) | sesuai harapan (run 355 menemukan celah test, diperbaiki) | tidak | 353–356 |
| 24 November 2026, 23.38 | `test:all` (`popular-rooms` task 6) | lulus, 1099 dan 640 | tidak | 357 |
| 24 November 2026, 23.42 | `test:e2e` (`popular-rooms` task 6) | lulus, 211 | tidak | 358 |
| 24 November 2026 | `npm test` sesudah dokumen (`popular-rooms` task 6) | lulus | tidak | 359 |
| 24 November 2026, 23.48 | `test:all` (`popular-rooms` task 7) | lulus, 1099 dan 640 | tidak | 360 |
| 24 November 2026, 23.52 | `test:e2e` (`popular-rooms` task 7) | lulus, 211 | tidak | 361 |
| 24 November 2026 | Tangkapan layar "Paling banyak ditanyakan" (`popular-rooms` task 7) | 2 lulus | tidak | 362 |

## Task 44 — Skema chat dan validasi `POST /api/chat` (21 November 2026)

PC, Node.js 24.11.1, npm 11.6.2. Tanpa Firestore dan tanpa `kost-ml`.

### Berkas

- `docs/api-contract.md` 2.2 lebih dulu: blok "Body" (T48 **[turunan]**),
  baris 413 dan 422 di tabel error, baris riwayat "0.5, catatan".
- `web/lib/schemas/chat.ts`: `chatRequestSchema`, `MAX_CHAT_MESSAGE_LENGTH`,
  `MAX_CHAT_HISTORY`, `MAX_CHAT_CONTENT_LENGTH`.
- `web/lib/server/chat-request.ts`: `readChatRequest`, `MAX_CHAT_BODY_BYTES`
  (64 KiB). Konstanta tidak ditaruh di berkas route, karena Next.js menolak
  ekspor selain handler di `route.ts`.
- `web/app/api/chat/route.ts`: validasi saja; body sah dijawab 501
  sementara sampai task 47.

### Temuan: cara Zod menghitung panjang

Rencana awal menghitung "karakter" sebagai `String.length` (satuan UTF-16).
Test pertama gagal: `"😀".repeat(250) + "a"` (501 satuan UTF-16) diterima
`max(500)`. Penyebabnya di `node_modules/zod/v4/core/checks.js`,
`$ZodCheckMaxLength`: "Strings are measured in Unicode code points, not
UTF-16 units". Rincian T48 lalu diubah sebelum commit:

- karakter dihitung dalam code point (cara Zod 4.6.7). `maxlength` di
  browser menghitung satuan UTF-16, jadi kotak teks dengan
  `maxlength="500"` tidak pernah melewati batas server (diuji: 500 satuan
  campuran huruf dan emoji diterima);
- batas body dinaikkan dari 32 KiB ke 64 KiB, karena 3.500 code point sah
  yang semuanya ditulis sebagai escape pasangan surrogate (12 byte) menjadi
  42.000 byte lebih (diuji: body itu diterima).

### Test

- `tests/chat-schema.test.ts` (34 test): 500 diterima dan 501 ditolak,
  spasi tepi dibuang sebelum dihitung, kosong, emoji 500 dan 501, tipe
  salah, `history` 6 dan 7, `role` asing, `content` 500 dan 501, `content`
  tidak dirapikan, field asing di akar dan di entri, body bukan objek.
- `tests/chat-validation.test.ts` (26 test): 400 untuk bukan JSON, terpotong,
  kosong, tanpa body, bukan UTF-8, dan `Content-Type` teks; 413 untuk
  `Content-Length` di atas batas dan body tanpa `Content-Length` yang
  dihitung sambil dibaca; body tepat 64 KiB dan body escape terbesar
  diterima; 422 dengan `details.field` untuk tiap kasus 13.2 dan 13.3;
  semua jawaban error `Cache-Control: no-store` tanpa `Set-Cookie`.

### Percobaan negatif

Salinan `lib/schemas/chat.ts` di `scratchpad\trial-44\`; dikembalikan setelah
tiap percobaan; SHA-256 sebelum dan sesudah sama
(`80512208…bcd7`).

| | Perubahan | Test gagal |
| --- | --- | --- |
| (aa) | `MAX_CHAT_MESSAGE_LENGTH` 501 | 4 |
| (ab) | `.trim()` pada `message` dibuang | 6 |
| (ac) | `z.object` menggantikan `z.strictObject` | 4 |
| (ad) | `MAX_CHAT_HISTORY` 7 | 3 |

### Hasil

`npm run test:all` lulus dalam 2,5 menit: unit 31 berkas, 524 test;
emulator 28 berkas, 427 test. Crash worker 0xC0000409 tidak muncul.
`npx tsc --noEmit` dan `npx eslint` bersih.

## Task 45 — Modul `chat-quota` (21 November 2026)

PC, Node.js 24.11.1, npm 11.6.2, emulator `demo-kost-umik-susi`.

### Keputusan pemilik repo saat rencana disusun

Design 17 November sudah memuat `expiresAt` di `chatVisitorQuotas`, padahal
instruksi sesi ini meminta field kedaluwarsa tidak ditambah sebelum
disetujui. Pemilik repo menjawab: pakai `expiresAt` sesuai design, karena
instruksi itu keliru; nilainya awal hari WIB berikutnya **[turunan]**; kunci
dokumen tepat `count`, `day`, `expiresAt`, `updatedAt`; `chatQuotaDays` tanpa
`expiresAt`; kebijakan TTL tidak dipasang (spec `gcp-deployment`).

### Berkas

- `web/lib/server/chat-quota.ts`: `visitorOf`, `visitorCookieHeader`,
  `consumeChatQuota`, batas `CHAT_VISITOR_DAILY_LIMIT` (20) dan
  `CHAT_DAILY_LIMIT` (500), pesan 429.
- `web/lib/server/day.ts`: `nextWibDayStart(now)`.
- `web/lib/server/http.ts`: `requestCookie(request, name)`, dipindah dari
  `admin-action.ts` (`sessionCookieOf` kini memakainya), supaya cookie
  `visitor` dibaca dengan cara yang sama.

Modul ini belum dipakai route; route dirangkai di task 47.

### Test

- `tests/emulator/chat-quota.test.ts` (31 test):
  - cookie: ID baru bila tidak ada, huruf besar, versi 1, varian asing,
    tanpa tanda hubung, berspasi, kelebihan satu karakter, kosong, atau
    ter-encode; cookie sah dipakai ulang; cookie `visitor` pertama yang
    dipakai; nama lain diabaikan; atribut `Set-Cookie` tepat;
  - batas: pesan ke-21 `RATE_LIMITED` dengan hitungan tetap 20; pesan
    ke-500 hari itu diterima dan ke-501 `CHAT_DAILY_LIMIT_REACHED`; bila
    keduanya tercapai, `CHAT_DAILY_LIMIT_REACHED`; penolakan tidak mengubah
    isi emulator; isi pesan 429;
  - bersamaan: 25 pesan satu pengunjung, yang lolos paling banyak 20 dan
    sama dengan nilai penghitung; 10 pengunjung saat sisa satu pesan hari
    itu, yang lolos paling banyak satu;
  - hari: pukul 16.59.59.999 dan 17.00 UTC memakai dokumen berbeda;
  - bentuk: kunci dokumen pengunjung tepat `count`, `day`, `expiresAt`,
    `updatedAt`, dokumen hari tepat `count`, `updatedAt`; `expiresAt`
    17.00 UTC hari itu, termasuk pergantian tahun;
  - Firestore tak terjangkau: `SERVICE_UNAVAILABLE` dalam batas waktu tulis
    pendek;
  - ID pengunjung penanda tidak muncul di `console.*` maupun di error, pada
    jalur berhasil, kedua penolakan, dan Firestore tak terjangkau.
- `tests/day.test.ts` (+3 test, kini 17): `nextWibDayStart` di setiap hari
  2026 sampai 2028.

Berkas test ini makan sekitar 27 detik, hampir semuanya untuk transaksi
yang berebut dokumen yang sama di emulator. Pada percobaan (ag), yang
membaca di luar transaksi, berkas yang sama selesai dalam 5 detik.

### Percobaan negatif

Salinan `lib/server/chat-quota.ts` di `scratchpad\trial-45\`; dikembalikan
setelah tiap percobaan; SHA-256 sebelum dan sesudah sama (`4a8d1ff9…f106`).

| | Perubahan | Test gagal |
| --- | --- | --- |
| (ae) | batas pengunjung `>` 20, bukan `>=` | 5 |
| (af) | pemeriksaan pengunjung didahulukan | 2 |
| (ag) | kedua dokumen dibaca di luar transaksi | 2 |
| (ah) | `expiresAt` tidak ditulis | 3 |
| (ai) | ID pengunjung ditulis ke `console.info` | 1 |

### Hasil

`npm run test:all` lulus dalam 2,8 menit: unit 31 berkas, 527 test;
emulator 29 berkas, 458 test. Crash worker 0xC0000409 tidak muncul.
`npx tsc --noEmit` dan `npx eslint` bersih.

## Task 46 — Modul `ml-client` (21 dan 22 November 2026)

PC, Node.js 24.11.1, npm 11.6.2, emulator `demo-kost-umik-susi`. Kode ditulis
21 November 2026; run `test:all` pertama gagal di chat-quota (lihat
"Penyelidikan kegagalan chat-quota"), jadi kode menunggu di working tree
sampai perbaikan test itu, T54, dan T53 di-commit.

### Berkas

- `web/lib/server/ml-client.ts`: `askKostMl` (`POST /chat`, kontrak 4.4),
  `warmKostMl` (`GET /health`), `fallbackReply`, `toMlRoom`, dan ID token
  dari metadata server ([turunan] T50, diterima 22 November 2026).
- `web/lib/server/deadline.ts`: `testOverridesAllowed`, penjaga bersama
  untuk skala batas waktu (T32) dan alamat metadata pengganti di test.
- Modul ini belum dipakai route; route dirangkai di task 47 dan 48.

### Test

`tests/ml-client.test.ts` (61 test), dengan `kost-ml` dan metadata server
tiruan `node:http` di `127.0.0.1`:

- kost-ml yang bekerja: body sesuai kontrak; fakta kamar `snake_case` dari
  daftar izin, field baru di objek kamar tidak ikut; `history` hanya `role`
  dan `content`; kode kamar yang tidak dikirim dibuang dari `room_codes`;
  jawaban cadangan `kost-ml` diteruskan dengan `suggest_contact`; field
  tambahan dibuang;
- gangguan: tidak terjangkau, status 401, 403, 404, 422, 500, 502, 503, 504,
  dan 302, bentuk jawaban asing, terlalu lambat (cadangan tepat di batas
  waktu), body yang berhenti di tengah, dan `ML_BASE_URL` kosong tanpa
  sambungan sama sekali;
- ID token: http tanpa token; https dengan token dan audience origin tanpa
  path; token dipakai ulang sampai lima menit sebelum `exp`; token tanpa
  `exp` tidak disimpan; panggilan bersamaan berbagi satu permintaan token;
  metadata server tak terjangkau atau lambat memberi cadangan tanpa
  memanggil `kost-ml`; token yang gagal tidak disimpan;
- alamat metadata hanya bisa diganti dengan `NODE_ENV` `test` dan variabel
  emulator;
- token, pesan, dan isi jawaban tidak masuk log maupun hasil;
- batas waktu: bawaan `kost-web` lebih panjang daripada bawaan `kost-ml`
  untuk Gemini; batas metadata jauh di dalam batas bawaan;
- `warmKostMl`: memanggil `GET /health`, tidak pernah melempar, berhenti di
  `WARMUP_TIMEOUT_MS`, dan membawa token untuk https.

### Percobaan negatif

Dijalankan 21 November 2026. Salinan `lib/server/ml-client.ts` di
`scratchpad\trial-46\`; dikembalikan setelah tiap percobaan; SHA-256 sebelum
dan sesudah sama (`8a739902…737b`), dan sama dengan berkas yang di-commit.

| | Perubahan | Test gagal (dari 61) |
| --- | --- | --- |
| (aj) | token juga diminta untuk http | 2 |
| (ak) | audience URL lengkap, bukan origin | 1 |
| (al) | token tidak pernah dipakai ulang | 1 |
| (am) | token yang gagal diambil: `kost-ml` tetap dipanggil tanpa token | 7 |
| (an) | alamat metadata pengganti tanpa penjaga | 5 |
| (ao) | `room_codes` tidak disaring | 1 |

### Hasil

- 21 November 2026, 23.54: `test:all` gagal di dua test
  `tests/emulator/chat-quota.test.ts` (409 saat membersihkan emulator),
  bukan di kode task 46.
- 22 November 2026, 11.04: `npm run test:all` lulus dalam 3,8 menit: unit 32
  berkas, 602 test; emulator 29 berkas, 462 test. Crash worker 0xC0000409
  tidak muncul. Saat bagian emulator berjalan, `app/api/chat/route.ts` dan
  `tests/chat-validation.test.ts` task 47 mulai ditulis; bagian unit sudah
  selesai sebelumnya, dan tidak ada test emulator yang mengimpor route itu,
  jadi run ini menguji isi commit task 46. `npx tsc --noEmit` dan
  `npx eslint` bersih.

## Penyelidikan kegagalan chat-quota (22 November 2026)

PC, Node.js 24.11.1, npm 11.6.2, emulator `demo-kost-umik-susi`.

### Kegagalan

`npm run test:all` pertama untuk task 46 (21 November 2026, 23.54) gagal di
dua test `tests/emulator/chat-quota.test.ts` dari task 45: "lets at most one
of 10 visitors through when one message of the day is left" dan "starts again
from zero at 17.00 UTC". Pesannya untuk keduanya `Error: Clearing
FIRESTORE_EMULATOR_HOST failed with HTTP 409.` dari `beforeEach`
(`clearEmulatorBeforeEach`), jadi badan kedua test tidak berjalan. Unit 588
test lulus. Crash worker tidak muncul.

### Dugaan pemilik repo

- `consumeChatQuota` membungkus `runTransaction` dengan `firestoreWrite`, dan
  `withDeadline` hanya menolak promise, sementara transaksinya tetap berjalan
  dan bisa ter-commit setelah dinyatakan gagal: **benar**.
- Skala batas waktu pendek aktif di test "10 visitors": **salah**. Test
  bersamaan memakai batas tulis produksi 15 detik; `withShortDeadlines` hanya
  dipakai di test "Firestore out of reach" dan test log.
- Sebagian transaksi melewati batas waktu lalu ter-commit belakangan sehingga
  count tidak sama dengan 499 + allowed: **benar pada akibatnya, salah pada
  asalnya**. Transaksi yang ter-commit belakangan berasal dari test
  sebelumnya, "25 messages of one visitor". Test "10 visitors" sendiri selalu
  benar.
- Transaksi sisa bisa ter-commit setelah emulator dibersihkan dan merusak
  test berikutnya: **benar**. Commit terlambat dari test 25 pesan mendarat
  setelah pembersihan, di dokumen hari yang sama (`chatQuotaDays/2026-11-21`)
  yang dipakai test "10 visitors"; selama transaksi sisa masih memegang lock,
  pembersihan dijawab 409.

### Run berulang test asli (sebelum perbaikan)

`chat-quota.test.ts` sendirian lewat `firebase emulators:exec`, 20 kali
tanpa beban dan 20 kali sementara `npx vitest run` (unit, semua core) diulang
terus di proses lain.

| Keadaan | Lulus | Gagal: `expected 500 to be 499` | Gagal: pembersihan 409 | Crash |
| --- | --- | --- | --- | --- |
| Tanpa beban | 8 | 6 | 6 | 0 |
| Dengan beban | 12 | 7 | 1 | 0 |

Kegagalan `expected 500 to be 499` ada di test "10 visitors": tidak ada
pengunjung yang diterima, tetapi count hari sudah 500.

### Run berinstrumen

Berkas sementara `tests/emulator/zz-diag-chat-quota.test.ts`, disalin dari
scratchpad, dijalankan, lalu dihapus (`git status` setelahnya hanya memuat
berkas task 46). Berkas itu menjalankan "10 visitors" pada emulator kosong,
lalu test 25 pesan, lalu "10 visitors". Setiap transaksi client Firestore
dilacak beserta jumlah percobaannya, dan log retry client dibaca lewat
`setLogFunction`. Lima run tanpa beban dan lima dengan beban.

- "10 visitors", 20 kali (pada emulator kosong maupun sesudah test 25
  pesan): selalu 1 diterima dan 9 `CHAT_DAILY_LIMIT_REACHED`, count hari 500,
  tanpa transaksi yang masih berjalan setelah semua panggilan terjawab.
- Test 25 pesan, 10 kali:
  - 9 kali panggilan berakhir tepat di batas tulis 15 detik; 8 sampai 20
    panggilan menjadi `SERVICE_UNAVAILABLE`, dan transaksinya masih berjalan
    saat semua panggilan sudah terjawab;
  - transaksi itu terus dicoba ulang oleh client setelah
    `10 ABORTED: Transaction lock timeout` dari emulator; sebagian menyerah
    setelah lima percobaan dengan ABORTED mentah, sebagian ter-commit;
  - 1 sampai 10 transaksi ter-commit 0,2 sampai 5,4 detik setelah semua
    panggilan terjawab; pada 6 dari 10 run commit itu mendarat setelah
    emulator dibersihkan, sehingga count hari 5 detik setelah pembersihan
    bernilai 1 sampai 10, padahal seharusnya 0;
  - 3 kali pembersihan pertama dijawab 409, lalu berhasil pada percobaan
    ketiga, sekitar setengah detik kemudian;
  - 1 kali (dengan beban) semua panggilan selesai dalam 12,1 detik: 20
    diterima, 5 `RATE_LIMITED`, tanpa transaksi sisa.
- Count pengunjung tidak pernah melewati 20, dan count hari selalu sama dengan
  count pengunjung.

Kesimpulan: test 25 pesan meninggalkan transaksi yang masih berjalan. Commit
terlambatnya menghabiskan jatah terakhir test "10 visitors" (499 menjadi 500
sebelum 10 pengunjung mengirim), atau lock-nya membuat pembersihan dijawab
409. Batas chat sendiri tidak pernah terlampaui.

Temuan tambahan: ABORTED setelah lima percobaan tidak dipetakan
`firestoreWrite`. Di emulator itu hanya terlihat setelah batas 15 detik
lewat, tetapi bila terjadi lebih cepat, error mentah sampai ke route.
Dicatat di Risks `design.md`; pemetaannya menunggu keputusan pemilik repo.

### Perbaikan test

`tests/emulator/chat-quota.test.ts`, describe "requests at the same time":

- `trackingDb()` meneruskan `getDb()` asli, tetapi menyimpan promise setiap
  `runTransaction` (milik client, bukan yang dibalap batas waktu).
- Kedua test menunggu semua transaksi selesai (`settleTransactions`) sebelum
  memeriksa count. `afterEach` menunggu lagi, lalu membersihkan Firestore dan
  mengulang hanya bila jawabannya 409, paling lama 10 detik, sehingga test
  berikutnya mulai tanpa transaksi atau lock sisa.
- Syaratnya tetap: paling banyak 20 dari 25 dan paling banyak 1 dari 10 yang
  diterima, count pengunjung tidak lebih dari 20, count hari tidak lebih dari
  500. Ditambah: penolakan hanya `RATE_LIMITED` atau `CHAT_DAILY_LIMIT_REACHED`
  dan `SERVICE_UNAVAILABLE`; selisih count dengan yang diterima tidak lebih
  dari jumlah `SERVICE_UNAVAILABLE`; count hari sama dengan jumlah count
  pengunjung. Timeout kedua test 90 detik.

Test yang sudah diperbaiki, sendirian, dengan cara run yang sama:

| Keadaan | Lulus | Gagal | Crash |
| --- | --- | --- | --- |
| Tanpa beban | 20 | 0 | 0 |
| Dengan beban | 20 | 0 | 0 |

Percobaan negatif (salinan di `scratchpad\trial-ba`, dikembalikan, SHA-256
sama):

| Percobaan | Perubahan | Hasil |
| --- | --- | --- |
| (ba) | `chat-quota.ts` membaca dokumen hari di luar transaksi | test "10 visitors" gagal (1 run) |
| (bb) | `settleTransactions` tidak menunggu apa pun | test "10 visitors" gagal pada 1 dari 3 run |

(bb) menunjukkan kegagalan lama kembali tanpa penantian itu. Satu dari tiga
sesuai frekuensi sebelum perbaikan (8 sampai 12 dari 20), tidak lebih kuat dari
itu.

`npm run test:all` (22 November 2026, 10.13) lulus dalam 2,9 menit: unit 32
berkas, 588 test (termasuk test task 46 yang belum di-commit); emulator 29
berkas, 458 test. Crash worker 0xC0000409 tidak muncul. `npx tsc --noEmit` dan
`npx eslint` untuk berkas test itu bersih.

## T54 — ABORTED dan RESOURCE_EXHAUSTED menjadi 503 (22 November 2026)

PC, Node.js 24.11.1, npm 11.6.2. Keputusan pemilik repo atas temuan
penyelidikan chat-quota.

### Berkas

- `web/lib/server/errors.ts`: `isFirestoreUnavailable` kini juga mengenali
  `RESOURCE_EXHAUSTED` (8); `isFirestoreAborted` baru untuk `ABORTED` (10).
- `web/lib/server/firestore-call.ts`: pemetaan baca dan tulis dipisah.
- `web/tests/firestore-call.test.ts`: test per kode.

Kode gRPC yang kini dipetakan menjadi `SERVICE_UNAVAILABLE` dengan
`FIRESTORE_UNAVAILABLE_MESSAGE`:

| Kode | Nama | `firestoreRead` | `firestoreWrite` (juga transaksi) |
| --- | --- | --- | --- |
| 14 | `UNAVAILABLE` | ya | ya |
| 4 | `DEADLINE_EXCEEDED` | ya | ya |
| 8 | `RESOURCE_EXHAUSTED` | ya (baru) | ya (baru) |
| 10 | `ABORTED` | tidak | ya (baru) |

Kode lain diteruskan apa adanya; test memeriksa `ALREADY_EXISTS` (6),
`NOT_FOUND` (5), `FAILED_PRECONDITION` (9), `INTERNAL` (13), dan `UNKNOWN`
(2) untuk kedua pembungkus, serta `ABORTED` untuk baca. Batas waktu itu sendiri
tetap `SERVICE_UNAVAILABLE` seperti sebelumnya. Catatan: client Firestore juga
mengenal angka 409 untuk ABORTED dari jalur REST (`isRetryableTransactionError`
di `@google-cloud/firestore`); angka itu tidak dipetakan, karena pemilik repo
meminta tidak ada kode lain tanpa bertanya.

### Percobaan negatif

Salinan di `scratchpad\trial-bf`, dikembalikan, SHA-256 sama.

| Percobaan | Perubahan | Test gagal |
| --- | --- | --- |
| (bf) | pemetaan ABORTED untuk tulis dibuang | 1 ("is SERVICE_UNAVAILABLE for a write or transaction") |
| (bg) | `RESOURCE_EXHAUSTED` dibuang dari `isFirestoreUnavailable` | 2 (baca dan tulis) |

### Hasil

`npm run test:all` (22 November 2026, 10.22) lulus dalam 2,7 menit: unit 32
berkas, 602 test (termasuk test task 46 yang belum di-commit); emulator 29
berkas, 458 test. Crash worker 0xC0000409 tidak muncul. `npx tsc --noEmit` dan
`npx eslint` untuk ketiga berkas bersih.

## T53 — Objek foto setelah penulisan entri yang tidak pasti (22 November 2026)

PC, Node.js 24.11.1, npm 11.6.2. Disetujui pemilik repo atas temuan
penyelidikan chat-quota, dengan urutan requirement, kontrak, design, tasks,
lalu kode.

### Berkas

- `requirements.md` 11.14: hapus objek hanya untuk kegagalan pasti; hasil tidak
  pasti membiarkan objek dan menjawab 503 dengan arahan memuat ulang daftar
  foto.
- `docs/api-contract.md` 3.1: baris 503 diperjelas; riwayat "0.5, catatan".
- `design.md`: baris T53 (disetujui), T43, modul `photo-store`, Risks "Entri
  tertulis setelah 503".
- `tasks.md` task 39: catatan perubahan.
- `web/lib/server/photo-store.ts`: penyimpanan objek dan penulisan entri
  ditangani terpisah; `SURE_FAILURES` (`NOT_FOUND`, `PHOTO_LIMIT_REACHED`,
  `VALIDATION_ERROR`); `PHOTO_UPLOAD_UNCERTAIN_MESSAGE` [turunan]; log "the
  stored objects are kept" tanpa data.
- `web/tests/emulator/photo-upload-store.test.ts`: dari 9 menjadi 13 test.

### Test

- Hasil tidak pasti, `SERVICE_UNAVAILABLE` dan error yang bukan `AppError`
  (gRPC 13): 503 dengan pesan memuat ulang, ketiga objek tetap ada, dokumen
  kamar tanpa entri, tidak ada revalidasi, dan log tanpa kode kamar dan ID
  foto. ABORTED sampai ke `storeRoomPhoto` sebagai `SERVICE_UNAVAILABLE`
  lewat T54.
- Entri yang ter-commit setelah 503 (tiruan: `addRoomPhoto` menulis, lalu
  gagal): ketiga objek lengkap, dan `/foto/...` melayani `thumb.webp`,
  `large.webp`, dan `og.jpg` dengan status 200 untuk sesi pengelola (kamar
  draf).
- Kegagalan pasti: `PHOTO_LIMIT_REACHED` (409) dan `VALIDATION_ERROR` (422)
  menghapus ketiga objek dan isi emulator tidak berubah; `NOT_FOUND` dan dua
  unggahan bersamaan pada kamar dengan 7 foto tetap seperti task 39.
- Test lama "503 and every object removed (11.14)" diganti test hasil tidak
  pasti di atas.

### Percobaan negatif

Salinan di `scratchpad\trial-bh`, dikembalikan, SHA-256 sama.

| Percobaan | Perubahan | Test gagal |
| --- | --- | --- |
| (bh) | perilaku lama "selalu hapus": hasil tidak pasti juga menghapus objek | 3 (kedua hasil tidak pasti dan entri yang ter-commit setelah 503) |
| (bi) | `SURE_FAILURES` kosong: kegagalan pasti tidak menghapus | 4 (409 bersamaan, `PHOTO_LIMIT_REACHED`, `VALIDATION_ERROR`, `NOT_FOUND`) |

### Hasil

`npm run test:all` (22 November 2026, 10.29) lulus dalam 2,7 menit: unit 32
berkas, 602 test (termasuk test task 46 yang belum di-commit); emulator 29
berkas, 462 test. Crash worker 0xC0000409 tidak muncul. `npx tsc --noEmit` dan
`npx eslint` untuk kedua berkas bersih. `npm run test:e2e` tidak dijalankan,
karena tidak ada berkas e2e yang berubah dan e2e unggah
(`photo-upload-body.spec.ts`) hanya menguji batas body, sebelum foto
disimpan.

## Task 47 — `POST /api/chat`: rangkaian penuh (22 November 2026)

PC, Node.js 24.11.1, npm 11.6.2, emulator `demo-kost-umik-susi`.

### Keputusan pemilik repo saat rencana disusun

Instruksi sesi meminta 503 dari chat-quota dijawab sebagai error yang jelas,
padahal 13.13, kontrak 2.2, dan task 47 menetapkan 200 cadangan `no_data`.
Pemilik repo memilih: 13.13 tidak diubah, dan instruksi 503 dibatalkan,
karena saat Firestore tidak terjangkau `kost-ml` tidak dipanggil, jadi
jawaban cadangan tidak membuka celah melewati batas chat. Tambahannya:
test bahwa `kost-ml` menerima 0 permintaan saat kuota gagal; cookie
`visitor` tetap dipasang bila ID baru ([turunan] T51); percobaan negatif
yang memanggil `kost-ml` setelah kuota gagal.

### Berkas

- `web/app/api/chat/route.ts`: dari draf di scratchpad. Urutannya validasi,
  pengunjung, kuota, kamar publik tanpa kamar simulasi, lalu `askKostMl`
  (T51). Jawaban 501 sementara dari task 44 dihapus. Dibanding draf,
  `history` diteruskan apa adanya, karena skema sudah menolak field selain
  `role` dan `content` (13.3) dan `ml-client` menyusunnya ulang.
- `web/tests/chat-validation.test.ts` (task 44): body sah kini lewat ke
  kuota, kamar, dan `kost-ml`. Ketiganya diganti tiruan di test unit ini,
  sehingga tidak ada Firestore atau `kost-ml` yang tersentuh. Test kini
  memeriksa bahwa body yang gagal validasi tidak menyentuh kuota maupun
  `kost-ml`, dan body sah dijawab 200 (bukan 501) setelah kuota dipotong
  sekali.

### Test

`tests/emulator/chat-route.test.ts` (19 test), dengan `kost-ml` tiruan
`node:http` di `127.0.0.1` lewat `ML_BASE_URL` http:

- body ke `kost-ml`: hanya kamar publik non-simulasi (kamar draf dan kamar
  simulasi tidak ikut), tepat 10 kunci per kamar, `message` yang sudah
  dirapikan, `history` role/content, `site` dengan nama kost dan alamat
  konfigurasi; tanpa header `Authorization` atau `cookie`, dan ID pengunjung
  penanda tidak ada di header maupun body; `room_codes` hanya kode yang
  dikirim;
- urutan: penghitung hari sudah 1 saat tiruan menerima permintaan (13.5);
- tanpa kamar publik, daftar kamar kosong;
- cookie: dipasang untuk ID baru dan dipakai ulang tanpa `Set-Cookie`; tidak
  dipasang pada 400 dan 422, yang juga tidak menulis apa pun ke emulator;
- batas: 429 `RATE_LIMITED` dan `CHAT_DAILY_LIMIT_REACHED` (dengan cookie
  untuk ID baru), `kost-ml` menerima 0 permintaan, penghitung tidak berubah;
- kuota gagal (`SERVICE_UNAVAILABLE` dan error mentah kode 13 lewat
  tiruan): 200 cadangan `no_data`, `kost-ml` menerima 0 permintaan, cookie
  ID baru dipasang, log tanpa ID dan pesan;
- Firestore sungguh tidak terjangkau (port tertutup): 200 `no_data` dalam
  batas waktu tulis pendek, 0 permintaan ke `kost-ml`;
- kamar gagal dibaca: 200 `no_data`, 0 permintaan, pesan tetap terhitung;
- `kost-ml` menjawab 500, bentuk asing, atau tidak terjangkau: 200
  `ml_unavailable`, pesan tetap terhitung (13.10);
- tidak pernah 501: sumber route tidak memuat `501`, dan sepuluh jenis
  permintaan (sah, sah dengan riwayat, bukan JSON, kosong, 501 karakter,
  field asing, `kost-ml` 503, kuota gagal, kamar gagal, batas tercapai)
  dijawab 200, 200, 400, 422, 422, 422, 200, 200, 200, 429;
- log hanya jenis kegagalan;
- 25 permintaan bersamaan dari satu pengunjung: `kost-ml` dipanggil
  paling banyak 20 kali dan tepat sebanyak jawaban `answer`. Test ini
  menunggu semua transaksi selesai sebelum memeriksa dan sebelum emulator
  dibersihkan, dengan pola dari perbaikan chat-quota.

### Percobaan negatif

Salinan `app/api/chat/route.ts` di `scratchpad\trial-47\`; dikembalikan
setelah tiap percobaan; SHA-256 sebelum dan sesudah sama (`c527fd56…341c`).

| | Perubahan | Test gagal (dari 19) |
| --- | --- | --- |
| (ap) | kamar simulasi ikut dikirim | 1 |
| (aq) | `kost-ml` dipanggil sebelum kuota | 10 |
| (ar) | setelah kuota gagal, `kost-ml` tetap dipanggil dan jawabannya diteruskan | 3 |
| (as) | cookie tidak dipasang pada cadangan `no_data` setelah kuota gagal | 2 |
| (at) | body sah dijawab 501 seperti task 44 | 17 |

Percobaan `history` mentah dari rencana tidak dijalankan: skema menolak
field selain `role` dan `content`, dan `ml-client` menyusun ulang `history`,
jadi perubahan itu tidak mengubah perilaku.

### Hasil

`npm run test:all` lulus dalam 3,9 menit (mulai 11.14): unit 32 berkas, 602
test; emulator 30 berkas, 481 test. Crash worker 0xC0000409 tidak muncul.
`npx tsc --noEmit` dan `npx eslint .` bersih.

## T51 — Jenis `unexpected` di route chat (22 November 2026)

PC, Node.js 24.11.1, npm 11.6.2, emulator `demo-kost-umik-susi`. Pemilik repo
menerima T51 dengan tambahan: kegagalan tak terduga tetap 200 cadangan,
tetapi dicatat dengan jenis `unexpected`, terpisah dari
`SERVICE_UNAVAILABLE`.

### Berkas

- `web/app/api/chat/route.ts`:
  - `failureKind` memberi `SERVICE_UNAVAILABLE` hanya untuk `AppError`
    berkode itu, dan `unexpected` untuk selainnya (error mentah, `AppError`
    berkode lain, nilai bukan error). Error itu sendiri, termasuk pesannya,
    tidak pernah masuk log.
  - Langkah sebelum `kost-ml` (`getSiteInfo` dan `askKostMl`) kini
    dibungkus: kegagalannya menjadi 200 `ml_unavailable` dengan log
    `Chat reply not asked (unexpected).` Sebelumnya route melempar dan Next
    menjawab 500.
  - Kegagalan tak terduga saat membaca body (bukan 400, 413, atau 422)
    menjadi 200 `no_data`, tanpa dihitung dan tanpa cookie, dengan log
    `Chat request not read (unexpected).` Sebelumnya juga dilempar. Jadi
    route chat tidak pernah melempar.

### Test

`tests/emulator/chat-route.test.ts` +7 test (kini 26). Pesan error tiruan
memuat ID pengunjung dan teks pesan penanda, sehingga log yang mencetak
error akan memuatnya.

- kuota `SERVICE_UNAVAILABLE`: log tepat
  `Chat quota not checked (SERVICE_UNAVAILABLE).`;
- kuota dengan error mentah (kode 13), `AppError` `NOT_FOUND`, dan string
  yang dilempar: log tepat `Chat quota not checked (unexpected).`, 200
  `no_data`, cookie ID baru, 0 permintaan ke `kost-ml`;
- kamar dengan error mentah: log tepat `Chat rooms not read (unexpected).`,
  pesan tetap terhitung;
- `getSiteInfo` melempar: 200 `ml_unavailable`, 0 permintaan, pesan
  terhitung, log tepat `Chat reply not asked (unexpected).`;
- pembacaan body melempar error mentah: 200 `no_data`, tanpa cookie, tanpa
  data di emulator, log tepat `Chat request not read (unexpected).`;
- semua log di atas tanpa ID pengunjung, teks pesan, `visitor=`, atau pesan
  error;
- daftar "tidak pernah 501" kini dua belas jenis permintaan.

### Percobaan negatif

Salinan `app/api/chat/route.ts` di `scratchpad\trial-t51\`; dikembalikan
setelah tiap percobaan; SHA-256 sebelum dan sesudah sama (`86aa4abd…4d5e`).

| | Perubahan | Test gagal (dari 26) |
| --- | --- | --- |
| (bj) | jenis lama: kode `AppError` atau nama error | 4 |
| (bk) | langkah sebelum `kost-ml` tidak dibungkus, route melempar | 2 |
| (bl) | log kuota ikut mencetak `String(error)` | 4 |
| (bm) | kegagalan tak terduga saat membaca body dilempar lagi | 2 |

### Hasil

`npm run test:all` lulus dalam 3,9 menit (mulai 11.36): unit 32 berkas, 602
test; emulator 30 berkas, 488 test. Crash worker 0xC0000409 tidak muncul.
`npx tsc --noEmit` dan `npx eslint .` bersih. Working tree tidak diubah
selama run.

## Task 48 — `POST /api/chat/warmup` (22 November 2026)

PC, Node.js 24.11.1, npm 11.6.2, emulator `demo-kost-umik-susi`.

### Berkas

- `web/app/api/chat/warmup/route.ts`: menunggu `warmKostMl()` dari
  `ml-client`, lalu selalu menjawab 204 tanpa body dengan
  `Cache-Control: no-store` ([turunan] T52). Kegagalan yang lolos dari
  `warmKostMl`, misalnya konfigurasi yang tidak bisa dibaca, dicatat
  `Chat warm-up failed (unexpected).` tanpa nilainya.

### Test

`tests/emulator/chat-warmup.test.ts` (8 test), dengan `kost-ml` tiruan dan
metadata server tiruan `node:http` di `127.0.0.1` (lewat
`KOST_TEST_METADATA_URL`, dengan penjaga T32). Setiap test mengisi satu
dokumen `chatQuotaDays` lebih dulu, lalu memeriksa bahwa `getDb` tidak
dipanggil sama sekali dan isi emulator (dokumen dan objek) sama persis
sebelum dan sesudah.

- `kost-ml` hidup: tepat satu `GET /health` sebelum jawaban kembali;
- http: dua panggilan, tanpa header `Authorization`, dan metadata tiruan
  menerima 0 permintaan;
- https (kontrol positif, `fetch` ke host https dicegat di test): metadata
  tiruan diminta 1 kali dan header `Authorization: Bearer …` terkirim, jadi
  angka 0 untuk http memang bermakna;
- tidak terjangkau, menjawab 500, terlalu lambat (server diam; jawaban
  datang pada `WARMUP_TIMEOUT_MS` 3 detik, tidak lebih awal dan kurang dari
  5 detik), `ML_BASE_URL` kosong (tanpa sambungan apa pun), dan
  `ML_BASE_URL` tidak sah (log tepat `Chat warm-up failed (unexpected).`):
  semuanya 204 dengan status, header, dan body yang sama persis.

### Percobaan negatif

Salinan di `scratchpad\trial-48\`; dikembalikan setelah tiap percobaan;
SHA-256 sebelum dan sesudah sama (`route.ts` `ecc9a5c6…`, `ml-client.ts`
`8a739902…`).

| | Perubahan | Test gagal (dari 8) |
| --- | --- | --- |
| (bn) | route memakai status `kost-ml`: 502 saat mati atau menolak | 8 |
| (bo) | route membaca Firestore (`listPublicRooms`) | 8 |
| (bp) | `ml-client` meminta ID token juga untuk http | 2 |
| (bq) | route tanpa penjaga: konfigurasi tidak sah melempar | 1 |
| (br) | `warmKostMl()` tidak ditunggu | 6 |

### Hasil

`npm run test:all` lulus dalam 4,1 menit (mulai 11.44): unit 32 berkas, 602
test; emulator 31 berkas, 496 test. Crash worker 0xC0000409 tidak muncul.
`npx tsc --noEmit` dan `npx eslint .` bersih. Working tree tidak diubah
selama run.

## Task 49 — Uji ketahanan saat `kost-ml` mati (22 November 2026)

PC, Node.js 24.11.1, npm 11.6.2, emulator `demo-kost-umik-susi`, Chromium
Playwright.

### Berkas

- `web/tests/ml-boundary.test.ts` (2 test): semua berkas aplikasi (`app`,
  `components`, `lib`, berkas akar; dikumpulkan dengan
  `tests/helpers/repo-files.ts` seperti `tests/structure.test.ts`) dipindai
  untuk impor `ml-client`, lewat alias, path relatif, `import()`, atau
  `require`. Hasilnya tepat `app/api/chat/route.ts` dan
  `app/api/chat/warmup/route.ts` (14.9). Test kedua memeriksa bentuk impor
  yang dikenali, termasuk nama mirip yang tidak boleh cocok.
- `web/e2e/env.ts`: `ML_STANDIN_PORT` 3190; semua server e2e mendapat
  `ML_BASE_URL=http://127.0.0.1:3190`. Tanpa tiruan yang mendengarkan,
  route chat memberi cadangan dan pemanasan memberi 204, sama seperti
  `kost-ml` mati.
- `web/e2e/ml-down.spec.ts` (1 test) di layar 360 px:
  1. tiruan `kost-ml` dinyalakan di port itu; `POST /api/chat/warmup` 204
     dan tiruan menerima tepat `GET /health`, jadi build memang
     menjangkaunya;
  2. selama tiruan hidup: `/kamar/E2E-ML` (judul dan harga), foto
     `large.webp` (200, `image/webp`), klik WhatsApp (204, terhitung), dan
     panel dengan sesi admin; tiruan tidak menerima permintaan apa pun
     (14.9);
  3. tiruan dimatikan; pemeriksaan yang sama lulus lagi, klik terhitung
     kedua kali;
  4. `POST /api/chat` 200 dengan `fallback`, `ml_unavailable`,
     `suggest_contact` `true`; pemanasan 204 tanpa body; tiruan tetap tidak
     menerima apa pun.

Katalog dan dashboard diuji ulang oleh spec pemiliknya saat layarnya ada.

### Percobaan negatif

Salinan di `scratchpad\trial-49\`; dikembalikan setelah tiap percobaan;
SHA-256 sebelum dan sesudah sama.

| | Perubahan | Hasil |
| --- | --- | --- |
| (bs) | `lib/server/rooms.ts` mengimpor `./ml-client` | test batas gagal (1 dari 2) |
| (bt) | spec: tiruan tidak dimatikan | e2e gagal di pemeriksaan terakhir: tiruan menerima `POST /chat` dan `GET /health`. Jawaban cadangan sendiri tidak menangkapnya, karena tiruan menjawab dengan bentuk yang tidak dikenal, yang juga menjadi `ml_unavailable` |
| (bu) | route klik WhatsApp memanggil `warmKostMl` (dengan build ulang) | e2e gagal: tiruan menerima `GET /health` saat halaman dan route diperiksa |

### Hasil

- `npm run test:all` lulus dalam 3,8 menit (mulai 11.54): unit 33 berkas,
  604 test; emulator 31 berkas, 496 test. Crash worker 0xC0000409 tidak
  muncul.
- `npm run test:e2e` lulus dalam 1,2 menit (mulai 11.58): 37 test, termasuk
  `ml-down.spec.ts`.
- `npx tsc --noEmit` dan `npx eslint .` bersih. Working tree tidak diubah
  selama kedua run.

## Task 50 — Scaffold `ml` dan konfigurasi (22 November 2026)

PC, Windows 11 Pro. `python --version` dari `ml/.venv`: Python 3.12.10
(`py -3.12`; perintah `python` di PC adalah 3.14). pip 25.0.1 bawaan venv,
tidak di-upgrade. Tidak ada berkas `web` yang berubah, jadi gerbangnya pytest
di venv.

### Lingkungan dan dependensi

- `py -3.12 -m venv ml\.venv`, lalu
  `ml\.venv\Scripts\python -m pip install -r ml\requirements-dev.txt`.
- `git check-ignore -v ml/.venv/pyvenv.cfg`: `.gitignore:12:.venv/`, jadi
  venv tidak dilacak. `.gitignore` ditambah `.pytest_cache/`.
- Versi diambil dari indeks PyPI dengan `py -3.12 -m pip index versions`,
  yang hanya menampilkan versi yang cocok dengan Python 3.12, dan paket
  turunan dari `pip install --dry-run --report`. fastapi 0.165.0 butuh
  Python minimal 3.11.
- `ml/requirements.txt` (runtime, 14 paket): fastapi 0.165.0, uvicorn
  0.54.0, pydantic 2.14.4; turunan annotated-doc 0.0.7, annotated-types
  0.8.0, anyio 4.16.0, click 8.5.1, h11 0.16.0, idna 3.20, opentelemetry-api
  1.45.2, pydantic_core 2.50.5, starlette 1.10.0, typing-inspection 0.4.5,
  typing_extensions 4.16.0.
- `ml/requirements-dev.txt` (`-r requirements.txt` ditambah 9 paket):
  pytest 9.2.0, httpx 0.28.1; turunan certifi 2026.11.20, colorama 0.4.6
  (hanya `sys_platform == "win32"`), httpcore 1.0.9, iniconfig 2.3.1,
  packaging 26.3, pluggy 1.7.0, Pygments 2.21.0.
- `opentelemetry-api` diwajibkan fastapi 0.165.0 (bukan extra). Paket itu
  hanya antarmuka; SDK dan exporter OpenTelemetry tidak dipasang, jadi tidak
  ada data yang dikirim ke mana pun.
- `pip check`: "No broken requirements found." `pip freeze`: 23 paket,
  sama persis dengan isi kedua berkas.

### Berkas

- `ml/app/config.py`: `load_settings(env)`, `Settings`, `ConfigError`.
  `GEMINI_MODEL` wajib; `GEMINI_TIMEOUT_SECONDS` kosong berarti 10 detik,
  nilai yang bukan angka lebih dari 0 dan paling besar 3600 ditolak. Pesan
  hanya menyebut nama variabel.
- `ml/app/services/gemini.py`: antarmuka `Gemini` buatan sendiri dan
  `GeminiNotConnected`, yang selalu gagal dengan `GeminiUnavailable`.
- `ml/app/application.py`: `create_app(settings, gemini)`; belum ada route.
- `ml/app/main.py`: titik masuk uvicorn; environment dibaca saat modul
  diimpor, dan bila tidak sah pesannya dicetak ke stderr lalu
  `SystemExit(1)`.
- `ml/.env.example` (lima nama tanpa nilai), `ml/pytest.ini`
  (`testpaths = tests`, `pythonpath = .`), `ml/tests/` dengan `conftest.py`
  (`FakeGemini`) dan `support/server.py` (uvicorn sungguhan dalam subprocess,
  tanpa variabel `GOOGLE_*`, `GEMINI_*`, atau `CLOUDSDK_*`, dengan
  `CLOUDSDK_CONFIG` ke folder kosong). `ml/app/.gitkeep` dihapus.

### Test

29 test:

- `test_config.py` (17): variabel terbaca; opsional boleh kosong; bawaan
  10 detik; `GEMINI_MODEL` tidak ada, kosong, atau spasi saja ditolak dengan
  pesan yang tidak memuat nilai variabel lain; tujuh nilai timeout tidak
  sah; dua masalah disebut bersama; nilai yang salah dan nama model tidak
  muncul di pesan.
- `test_startup.py` (5): `GEMINI_MODEL` tidak ada, kosong, atau spasi saja
  membuat proses uvicorn keluar bukan nol dan output-nya menyebut
  `GEMINI_MODEL` tanpa nilai penanda `GOOGLE_CLOUD_PROJECT`,
  `GOOGLE_CLOUD_LOCATION`, `GEMINI_TIMEOUT_SECONDS`, dan `PORT`; dengan
  `GEMINI_MODEL` saja dan tanpa kredensial Google, layanan mulai dan
  `GET /openapi.json` 200 (route `/health` datang di task 51); port bawaan
  uvicorn bukan 8080.
- `test_requirements.py` (5): setiap baris `==`; berkas dev diawali
  `-r requirements.txt` dan tidak mengulang paket runtime; alat test tidak
  ada di berkas runtime; `colorama` hanya untuk Windows; tidak ada paket
  Google, Vertex AI, scikit-learn, pandas, atau SDK dan exporter
  OpenTelemetry.
- `test_env_example.py` (2): nama variabel sama dengan tabel requirement 2
  untuk `kost-ml`, tanpa nilai.

### Bukti manual

- Tanpa `GEMINI_MODEL`:
  `.venv\Scripts\python -m uvicorn app.main:app --port 8765` mencetak
  "Variabel wajib belum diisi: GEMINI_MODEL. Lihat ml/.env.example untuk
  daftar variabel." dan keluar dengan kode 1.
- Dengan `GEMINI_MODEL=local-test`:
  `.venv\Scripts\python -m uvicorn app.main:app --reload` mencetak "Uvicorn
  running on http://127.0.0.1:8000" dan "Started reloader process ... using
  StatReload"; `GET /openapi.json` 200.
- Dengan `GEMINI_MODEL` kosong dan `--reload`: proses server mencetak pesan
  yang sama lalu berhenti, port 8000 menolak sambungan, tetapi proses induk
  reloader tetap hidup. Kode keluar bukan nol hanya berlaku tanpa
  `--reload`, yaitu cara layanan dijalankan di image.
- Catatan cara uji: percobaan pertama menghentikan proses induk reloader
  dengan `Stop-Process`, dan proses server dari run sebelumnya tertinggal di
  port 8000 sehingga run berikutnya tampak menjawab 200. Proses itu
  dihentikan, skrip diganti `taskkill /T`, dan kedua run diulang dengan hasil
  di atas. Setelah setiap run pytest tidak ada proses `python.exe` yang
  tertinggal.

### Percobaan negatif

Salinan di `scratchpad\trial-ml\`; dikembalikan setelah tiap percobaan;
SHA-256 sebelum dan sesudah sama.

| | Perubahan | Hasil |
| --- | --- | --- |
| (bv) | `config.py` tidak lagi mewajibkan `GEMINI_MODEL` | 8 test gagal: 3 test startup (proses tidak berhenti dan habis batas waktu) dan 5 test konfigurasi |
| (bw) | pesan memuat nilai `GOOGLE_CLOUD_PROJECT` | 7 test gagal: 3 test startup dan 4 test konfigurasi |
| (bx) | bawaan `GEMINI_TIMEOUT_SECONDS` 15 detik | 1 test gagal |
| (by) | satu test sengaja dibuat salah | 1 test gagal; pytest keluar dengan kode 1 (21.3) |

Setelah (bv), batas waktu subprocess di test startup diturunkan dari 60 ke
30 detik, supaya test yang gagal tidak menunggu terlalu lama.

### Hasil

- `.venv\Scripts\python -m pytest` (mulai 12.24): 29 test lulus dalam 3,5
  detik, kode keluar 0.

## Task 51 — `GET /health` milik `kost-ml` (22 November 2026)

PC, Windows 11 Pro, Python 3.12.10 di `ml/.venv`, pytest 9.2.0.

### Berkas

- `ml/app/version.py`: `VERSION = "0.1.0"`, sumber nilai `version`
  **[turunan]** (T56), sama dengan `web/package.json`.
- `ml/app/responses.py`: `ContractJSONResponse` dengan
  `application/json; charset=utf-8`, juga untuk bentuk error di task 52.
- `ml/app/routers/health.py`: `GET /health` memberi `status`, `service`
  `kost-ml`, `version`, dan `time` (UTC, milidetik, akhiran `Z`), dengan
  `Cache-Control: no-store`.
- `ml/app/application.py` memasang router itu.

### Test

- `tests/test_health.py` (9): kunci body tepat empat; `version` sama dengan
  `web/package.json`; format waktu dan rentangnya; header dan tanpa cookie;
  tiga panggilan tanpa satu pun panggilan ke Gemini tiruan (4.4); 200 saat
  Gemini tiruan selalu gagal (4.5) dan dengan `GeminiNotConnected` bawaan;
  `/healthz` 404 dan `/health` satu-satunya path di skema (4.6); route tanpa
  parameter dan hanya mengimpor `fastapi`, `datetime`, `app.responses`, dan
  `app.version`.
- `tests/test_startup.py`: layanan tanpa kredensial Google kini diperiksa
  lewat `GET /health` 200 dengan `service` `kost-ml` dari uvicorn sungguhan
  (2.4, 2.5).

Pytest menampilkan satu peringatan dari starlette 1.10.0: "Using `httpx`
with `starlette.testclient` is deprecated; install `httpx2` instead."
Test tetap lulus. `httpx2` tidak dipasang, karena paket yang ditetapkan
pemilik repo adalah httpx; diteruskan ke pemilik repo.

### Percobaan negatif

Salinan di `scratchpad\trial-ml\`; SHA-256 sebelum dan sesudah sama.

| | Perubahan | Hasil |
| --- | --- | --- |
| (bz) | route menerima `Request` dan memanggil `request.app.state.gemini.generate` | 3 test gagal: Gemini tiruan dipanggil, Gemini tiruan yang gagal ikut dipanggil, dan pemeriksaan impor dan parameter |
| (ca) | `service` bernilai `kost-web` | 2 test gagal, termasuk test uvicorn sungguhan |
| (cb) | alias `/healthz` ditambahkan | 1 test gagal |
| (cc) | `time` tanpa akhiran `Z` | 1 test gagal |

### Hasil

- `.venv\Scripts\python -m pytest` (mulai 12.27): 38 test lulus dalam 4,2
  detik, satu peringatan di atas, kode keluar 0.

## Task 52 — Bentuk error kontrak di `kost-ml` (22 November 2026)

PC, Windows 11 Pro, Python 3.12.10 di `ml/.venv`, fastapi 0.165.0,
starlette 1.10.0, uvicorn 0.54.0, pytest 9.2.0.

### Perilaku FastAPI yang diamati lebih dulu

Skrip di scratchpad (`probe52\probe.py`) dengan model `extra="forbid"`
dan tanpa penangan error milik `kost-ml`:

| Request | Bawaan FastAPI 0.165.0 |
| --- | --- |
| JSON rusak | 422 `json_invalid` pada `("body", posisi)` |
| body kosong, dengan atau tanpa `Content-Type` | 422 `missing` pada `("body",)` |
| JSON sah dengan `text/plain` atau tanpa `Content-Type` | 422 `model_attributes_type` pada `("body",)`: body tidak diurai sebagai JSON |
| `[]`, `"hai"`, `null` | 422 `model_attributes_type` pada `("body",)` |
| field asing, terlalu panjang, salah tipe, tidak ada | 422 `extra_forbidden`, `string_too_long`, `string_type`, `missing` |
| body bukan UTF-8 | 400 `{"detail":"There was an error parsing the body"}` |
| metode salah | 405 `{"detail":"Method Not Allowed"}` dengan header `Allow` |
| path tak dikenal | 404 `{"detail":"Not Found"}` |

### Berkas

- `ml/app/errors.py`: `error_response`, penangan `RequestValidationError`
  dan `HTTPException`, middleware `ErrorBoundary`, dan pesan Indonesia
  (rincian **[turunan]** T57). Body yang bukan JSON, termasuk body kosong,
  body tanpa media type JSON, dan body bukan UTF-8, menjadi 400; JSON yang
  bukan objek dan masalah kolom menjadi 422; metode salah menjadi 404 seperti
  path tak dikenal; error tak terduga menjadi 500 dengan pesan tetap.
- `ml/app/log.py`: logger `kost_ml` ke stdout (handler yang selalu menulis
  ke `sys.stdout` saat itu), tanpa propagate.
- `ml/app/schemas/__init__.py`: `ContractModel` dengan `extra="forbid"`.
- `ml/app/application.py` memasang penangan dan middleware.
- `ml/tests/support/echo_routes.py`: `EchoRequest` dan tiga route khusus
  test, termasuk dua yang sengaja memasukkan teks pengguna ke exception
  (sebelum dan sesudah jawaban mulai dikirim).
- `ml/tests/support/marker_app.py`: app dengan route itu untuk uvicorn
  sungguhan; `ml/tests/support/fakes.py`: `FakeGemini` dan `TEST_SETTINGS`,
  dipindah dari `conftest.py`.

### Test

- `tests/test_errors.py` (24): request sah 200; field asing (termasuk di
  dalam `history`) 422 dengan kolom `secret` dan `history.0.extra`; tiga
  kolom salah sekaligus, satu entri per kolom; kolom wajib; batas 500
  karakter disebut; empat JSON yang bukan objek 422 pada `input`; enam body
  yang bukan JSON 400 dengan body persis `{code, message}`; enam path atau
  metode tak dikenal (termasuk `POST /classify`, `POST /chat`,
  `GET /healthz`, `POST /health`) 404 tanpa header `Allow`; error tak
  terduga 500 tanpa teks penanda, `Traceback`, nama exception, atau nama
  route; `no-store`; log hanya berisi jenis tanpa teks penanda.
- `tests/test_error_logs.py` (1): uvicorn sungguhan menjalankan
  `tests.support.marker_app:app`. Teks penanda acak dikirim di 422 (isi
  kolom, nama kolom asing, nilai salah tipe), 400 (JSON rusak, `text/plain`),
  500 (exception sebelum jawaban mulai), exception setelah jawaban mulai, dan
  404. Seluruh stdout dan stderr tidak memuat penanda, `Traceback`, atau
  "Exception in ASGI application"; baris jenis ada di stdout; layanan tetap
  hidup.

Contoh output uvicorn dari skrip `probe52\show_logs.py`. Baris akses dan
baris `kost_ml` masuk stdout; baris uvicorn sendiri masuk stderr:

```
INFO: kost_ml: Request rejected (VALIDATION_ERROR).
INFO:     127.0.0.1:55886 - "POST /test/echo HTTP/1.1" 422 Unprocessable Entity
INFO: kost_ml: Request rejected (BAD_REQUEST).
INFO:     127.0.0.1:55886 - "POST /test/echo HTTP/1.1" 400 Bad Request
ERROR: kost_ml: Request failed (unexpected).
INFO:     127.0.0.1:55886 - "POST /test/explode HTTP/1.1" 500 Internal Server Error
INFO:     127.0.0.1:55886 - "POST /test/explode-later HTTP/1.1" 200 OK
ERROR: kost_ml: Request failed (unexpected).
INFO: kost_ml: Request rejected (NOT_FOUND).
INFO:     127.0.0.1:55887 - "GET /belum-ada HTTP/1.1" 404 Not Found
(stderr) ERROR:    ASGI callable returned without completing response.
```

Exception setelah jawaban mulai dikirim tidak bisa lagi menjadi 500: klien
menerima sambungan yang terputus (`RemoteProtocolError` di httpx), dan
`kost-web` memperlakukannya sebagai `ml_unavailable`. Baris akses memuat
path; `kost-web` tidak pernah menaruh teks pengguna di path.

### Percobaan negatif

Salinan di `scratchpad\trial-ml\`; SHA-256 sebelum dan sesudah sama.

| | Perubahan | Hasil |
| --- | --- | --- |
| (cd) | penangan `RequestValidationError` dihapus | 16 dari 25 test gagal: bentuk bawaan FastAPI kembali |
| (ce) | `json_invalid` tidak lagi menjadi 400 | 3 test gagal, termasuk test uvicorn sungguhan |
| (cf) | body 500 memuat pesan exception | 2 test gagal: body memuat teks penanda |
| (cg) | `ErrorBoundary` dihapus | 4 test gagal; test uvicorn sungguhan menemukan teks penanda di output (traceback) |
| (ch) | baris log validasi memuat `exc.errors()` | 2 test gagal: teks penanda di log |

### Hasil

- `.venv\Scripts\python -m pytest` (mulai 12.32): 63 test lulus dalam 5,9
  detik, satu peringatan `httpx2` (task 51), kode keluar 0. Tidak ada proses
  `python.exe` yang tertinggal.

## Task 53 — Ekspor OpenAPI (22 November 2026)

PC, Windows 11, Python 3.12.10 di `ml/.venv`. Rincian: T58 di `design.md`.

### Sebelum menulis kode

- Probe di scratchpad (`probe53\probe.py`): `include_router(health.router,
  responses={200: {"model": HealthBody, ...}})` pada FastAPI 0.165.0
  menggabungkan model itu ke respons 200 dengan media type
  `application/json; charset=utf-8`. Jawaban `/health` dengan dan tanpa model
  sama: 200, `cache-control: no-store`, `content-length: 87`, body yang sama
  kecuali `time`.

### Berkas

- `ml/app/export_openapi.py`: `build_export_app()`, `render_openapi(app)`,
  `main(argv)` dengan `--output`; `EXPORT_SETTINGS` tetap.
- `ml/app/schemas/health.py`: `HealthBody`; dipasang di `app/application.py`.
  `app/routers/health.py` dan test task 51 tidak diubah.
- `docs/openapi.json`: hasil `.venv\Scripts\python -m app.export_openapi` di
  folder `ml` (keluaran "Wrote F:\github repo\capstone-asah\docs\openapi.json.").
  Besarnya 1.471 byte, diakhiri `}` dan satu `\n`; isinya hanya `GET /health`
  dan komponen `HealthBody`.
- `.gitattributes` (baru): `docs/openapi.json text eol=lf`.

### `.gitattributes` dan berkas lain

- `core.autocrlf=true` di gitconfig sistem PC (`D:/Git/etc/gitconfig`), dan
  sebelum task ini tidak ada `.gitattributes`. 19 berkas di working copy PC
  ber-CRLF; isi index semuanya LF.
- Berkas lain yang dibandingkan byte per byte di test: tidak ada. Bandingan
  byte di `web` (`photo-route.test.ts`, `photo-route-listeners.test.ts`,
  `storage.test.ts`) memakai buffer di memori. Test yang membaca berkas teks
  memisah baris dengan `\r?\n` atau `splitlines()`, atau mengurai JSON
  (`web/package.json`). Gambar `.jpg` sudah terdeteksi `-text`.
- Tidak ditambahkan, untuk diputuskan pemilik repo: `web/Dockerfile` dan
  `ml/Dockerfile` tidak dibandingkan byte per byte, tetapi clone Windows baru
  memberi keduanya CRLF.

### Test

`tests/test_openapi.py` (12 test):

- byte berkas sama dengan `render_openapi(build_export_app())`;
- format: UTF-8, tanpa `\r`, diakhiri tepat satu `\n`, dan render ulang dari
  isi yang dimuat memberi byte yang sama (indentasi 2, kunci terurut);
- perintah sungguhan dengan `--output` ke folder sementara, dengan
  `clean_env(GEMINI_MODEL=None)` (tanpa variabel Google, gcloud kosong), dua
  kali dengan `PYTHONHASHSEED` 1 dan 2: kode keluar 0, hasil identik dan sama
  dengan berkas;
- skema tidak bergantung pada settings, dan Gemini tiruan 0 panggilan;
- `export_openapi` tidak mengimpor `app.main`, `os`, `google`, atau `vertexai`;
- tanpa endpoint prediksi harga, di berkas dan di app;
- `HealthBody`: empat field wajib, `additionalProperties` false, dirujuk
  respons 200; jawaban sungguhan lolos `HealthBody.model_validate`; jawaban
  `/health` sama dengan app tanpa model;
- tanpa `HTTPValidationError` atau `ValidationError` bawaan FastAPI;
- aturan `.gitattributes` ada.

### Percobaan negatif

Salinan di `scratchpad\trial-ml\`; SHA-256 sebelum dan sesudah sama.

| | Perubahan | Hasil |
| --- | --- | --- |
| (ci) | `info.title` di `docs/openapi.json` menjadi `kost-mlx` | 3 dari 12 test gagal, termasuk bandingan berkas |
| (cj) | `docs/openapi.json` diubah ke CRLF | 4 test gagal, termasuk test format (`b'\r'`) |
| (ck) | route `POST /predict-price` dipasang | run pertama: 3 test gagal, tetapi test prediksi harga lulus karena hanya membaca berkas; test diubah agar juga membaca skema app; run ulang (ck2): 4 test gagal, termasuk test prediksi harga |
| (cl) | aturan `.gitattributes` dihapus | 1 test gagal |

### Windows dan Linux

Repo sementara di scratchpad (`eol53\src`) berisi `.gitattributes`,
`docs/openapi.json`, dan `ml` (tanpa `.venv`), di-commit dengan
`core.autocrlf=true`. Lalu dua clone:

- `git clone -c core.autocrlf=true` (seperti Windows): `git ls-files --eol`
  memberi `i/lf w/lf attr/text eol=lf` untuk `docs/openapi.json`, sedangkan
  `ml/app/main.py` menjadi `w/crlf`;
- `git clone -c core.autocrlf=false` (seperti checkout Linux).

SHA-256 `docs/openapi.json` di repo, di kedua clone, sama (`3894e43a7266…`).
`tests/test_openapi.py` dijalankan dengan venv repo dari folder `ml` tiap
clone: 12 lulus di keduanya. Linux sungguhan tidak dijalankan; perilakunya
disimulasikan dengan `autocrlf=false`.

### Hasil

- `.venv\Scripts\python -m pytest` (mulai 12.55): 75 test lulus dalam 7,8
  detik, satu peringatan `httpx2`, kode keluar 0. Tidak ada proses
  `python.exe` yang tertinggal.

## Task 54 — `ml/Dockerfile` (22 November 2026)

PC, Windows 11, Python 3.12.10 di `ml/.venv`. Docker tidak dipasang, jadi image
tidak dibangun. Rincian: T59 di `design.md`.

### Base image

Diperiksa 22 November 2026 dari sumber resmi:

- `docker-library/official-images`, berkas `library/python`: blok
  "Tags: 3.12.16-slim-trixie, 3.12-slim-trixie, 3.12.16-slim, 3.12-slim",
  "Directory: 3.12/slim-trixie"; 3.12.16 satu-satunya baris 3.12.
- Docker Hub API (`library/python` tags): 3.12.16 patch 3.12 tertinggi;
  `3.12.16-slim-trixie` `last_updated` 2026-11-08, digest amd64 sama dengan
  `3.12.16-slim`; `3.12-slim` menunjuk image trixie.

Yang dipakai: `python:3.12.16-slim-trixie`. Bahwa image itu bisa dibangun dan
`useradd` ada di dalamnya belum terverifikasi; dibuktikan Cloud Build di spec 12.

### Berkas

- `ml/Dockerfile`, `ml/.dockerignore`, `ml/app/uvicorn_log.json`.
- `ml/app/log.py`: `LOG_FORMAT`, isinya sama dengan format sebelumnya.
- `ml/tests/support/server.py`: `running_server` menerima `command` dan
  `port`; `RunningServer.stderr()`. Test lama tidak berubah.
- `ml/tests/support/dockerfile.py`: pembaca instruksi, CMD, dan pencocok
  `.dockerignore` (segmen path, `*`, `?`, `**`, `!`, folder yang cocok
  meliputi isinya).

### Test

- `tests/test_dockerfile.py` (12 test). Isinya dirinci di Hasil task 54,
  `tasks.md`.
- `tests/test_image_command.py` (1 test): script CMD dipecah seperti sh
  memecahnya; `python` diganti interpreter venv, `$PORT` diganti `PORT`
  proses. Dijalankan dengan `clean_env(GEMINI_MODEL="local-test", PORT=<acak>)`.
  - Request lewat socket mentah, dengan port klien dicatat: `GET /health` 200,
    `GET /nope` 404, `POST /health` 404, dan `NOT A REQUEST` 400.
  - stderr kosong, dan stdout memuat
    "INFO: uvicorn.error: Uvicorn running on http://0.0.0.0:<PORT>".
  - Semua baris stdout berformat `LEVEL: nama: pesan`.
  - "INFO: kost_ml: Request rejected (NOT_FOUND)." muncul tepat dua kali.
  - Ada baris `WARNING: uvicorn.error: Invalid HTTP request ...`.
  - Output tidak memuat `127.0.0.1`, port klien mana pun, `HTTP/1.1`, atau
    `"GET`.

### Bukti manual

`scratchpad\probe54\manual.sh` (mulai 13.00) mengambil script CMD dari
`ml/Dockerfile`, lalu menjalankannya dengan `sh -c` Git Bash. Lingkungannya
`PORT=8123`, `GEMINI_MODEL=local-test`, tanpa variabel Google, dan venv di
`PATH`.

- Script yang dijalankan: `exec python -m uvicorn app.main:app --host 0.0.0.0
  --port "$PORT" --log-config app/uvicorn_log.json --no-access-log`.
- `/health` menjawab 200 dengan `"service":"kost-ml"`.
- `netstat`: `TCP 0.0.0.0:8123 ... LISTENING 4948`.
- stdout: empat baris `INFO: uvicorn.error: ...`, termasuk "Uvicorn running on
  http://0.0.0.0:8123 (Press CTRL+C to quit)".
- stderr 0 byte, dan tanpa baris akses.
- Dihentikan dengan `taskkill /T`; port 8123 bebas lagi.

`taskkill` melaporkan PID 4948 sebagai anak proses sh (PID 14668): di Windows,
`exec` Git Bash tidak benar-benar menggantikan proses. Perilaku PID 1 di
Linux baru terbukti di Cloud Run.

Sebelumnya ada probe yang sama (mulai sekitar 12.57) dengan satu request
`/nope`. Hasilnya: baris `INFO: kost_ml: Request rejected (NOT_FOUND).` di
stdout dengan format yang sama, dan stderr kosong.

### Percobaan negatif

Salinan di `scratchpad\trial-ml\`; SHA-256 sebelum dan sesudah sama.

| | Perubahan | Hasil |
| --- | --- | --- |
| (cm) | `FROM python:3.12-slim` | 1 test gagal (tag) |
| (cn) | memasang `requirements-dev.txt` | 1 test gagal |
| (co) | baris `USER` dihapus | 1 test gagal |
| (cp) | `--reload` di CMD | 2 test gagal: statis, dan test perintah di pemeriksaan argumen sebelum server dijalankan |
| (cq) | `--port 8080` tetap | 2 test gagal: statis, dan test perintah (tidak ada `$PORT`) |
| (cr) | `PYTHONUNBUFFERED=1` dihapus | 1 test gagal |
| (cs) | baris `tests` dihapus dari `.dockerignore` | 2 test gagal, termasuk pohon `ml` sungguhan |
| (ct) | `artifacts` ditambahkan ke `.dockerignore` | 2 test gagal |
| (cu) | log-config ke `ext://sys.stderr` | 2 test gagal: statis dan test perintah |

### Untuk spec 12

- Belum ada `ml/.gcloudignore`. Tanpa berkas itu, `gcloud builds submit`
  mengunggah `.venv`. `.dockerignore` tetap menjaga image, tetapi unggahannya
  besar. Ditambahkan saat deploy, seperti `web/.gcloudignore` di task 23.
- Masih dibuktikan saat deploy:
  - build image dari Cloud Build;
  - `id -u` atau pengguna proses di container;
  - `/health` dari luar pada `PORT` Cloud Run;
  - isi image tanpa `.env`.

### Hasil

- `.venv\Scripts\python -m pytest` (mulai 12.59): 88 test lulus dalam 11,3
  detik, satu peringatan `httpx2`, kode keluar 0. Tidak ada proses
  `python.exe` yang tertinggal.

## Aturan LF dan `ml/.gcloudignore` (22 November 2026)

PC, Windows 11, Python 3.12.10 di `ml/.venv`, git dengan `core.autocrlf=true`
di gitconfig sistem. Keputusan pemilik repo: T58 dan T59 diterima; berkas
build mendapat `text eol=lf`; `ml/.gcloudignore` dibuat sekarang.

### Akhir baris

`.gitattributes` mendapat enam aturan baru: `web/Dockerfile`,
`ml/Dockerfile`, `web/.dockerignore`, `ml/.dockerignore`, `web/.gcloudignore`,
dan `ml/.gcloudignore`. Tidak ada berkas `*.sh` di repo
(`git ls-files | grep '\.sh$'` kosong), jadi tidak ada aturan untuknya.

`git ls-files --eol` sebelum aturan ditambahkan:

```
i/lf    w/lf    attr/                 	ml/.dockerignore
i/lf    w/lf    attr/                 	ml/Dockerfile
i/lf    w/lf    attr/                 	web/.dockerignore
i/lf    w/crlf  attr/                 	web/.gcloudignore
i/lf    w/lf    attr/                 	web/Dockerfile
```

Normalisasi ulang hanya atas kelima path yang sudah dilacak:
`git add --renormalize -- web/Dockerfile ml/Dockerfile web/.dockerignore
ml/.dockerignore web/.gcloudignore`. Sesudahnya `git diff --cached --stat`
dan `git diff --cached --ignore-cr-at-eol` sama-sama kosong: isi index
kelima berkas sudah LF, jadi index tidak berubah sama sekali. Berkas lain
tidak disentuh.

Working copy `web/.gcloudignore` masih CRLF. Byte `\r\n` di berkas itu
diganti `\n` dengan satu perintah Python, tanpa checkout. SHA-256 working
copy berubah dari `4822797f…` menjadi `7c3505e6…`, sedangkan
`git hash-object web/.gcloudignore` dan blob index (`git rev-parse
:web/.gcloudignore`) sama-sama `2f5a7bf719d1…`. `git diff` atas berkas itu
0 byte. Sesudahnya:

```
i/lf    w/lf    attr/text eol=lf      	ml/.dockerignore
i/lf    w/lf    attr/text eol=lf      	ml/Dockerfile
i/lf    w/lf    attr/text eol=lf      	web/.dockerignore
i/lf    w/lf    attr/text eol=lf      	web/.gcloudignore
i/lf    w/lf    attr/text eol=lf      	web/Dockerfile
```

Jadi commit ini tidak mengubah isi berkas build di repo; yang berubah hanya
`.gitattributes`, sehingga clone Windows berikutnya memberi LF.

### `ml/.gcloudignore`

Pustaka gcloud SDK (`lib/googlecloudsdk/command_lib/util/gcloudignore.py`)
menyatakan bahwa ia "very closely mimics the semantics of Git's gitignore
file". `gcloud topic gcloudignore` tidak bisa dibuka di PC ini (gcloud gagal
memuat modul `grpc` untuk perintah lain), jadi rujukannya docstring pustaka
itu.

- Sebelum berkas dibuat, `gcloud meta list-files-for-upload ml` (lokal, tanpa
  proyek) mencantumkan 2.986 berkas, 2.906 di antaranya dari `.venv` dan 36
  dari `tests`.
- Sesudahnya: 22 berkas, yaitu `.dockerignore`, `.env.example`, `Dockerfile`,
  `requirements.txt`, 17 berkas di `app` (termasuk `uvicorn_log.json`),
  `artifacts/.gitkeep`, dan `pipelines/.gitkeep`. Tidak ada `.venv`, `tests`,
  `notebooks`, `.env`, cache, atau berkas dev.
- Daftar dari pencocok di test (git `check-ignore`) sama persis dengan daftar
  gcloud itu.

### Test

- `tests/test_gcloudignore.py` (23 test): isi berkas disalin sebagai
  `.gitignore` repo sementara, lalu `git check-ignore --no-index -z`
  memutuskan. 20 path contoh dikecualikan, 9 path contoh ikut (termasuk
  `Dockerfile`, `.dockerignore`, `app/uvicorn_log.json`, `artifacts`), dan pada
  pohon `ml` sungguhan hanya `app`, `artifacts`, `pipelines`, dan empat berkas
  build yang diunggah.
- `tests/test_gitattributes.py` (3 test): `git check-attr text eol` memberi
  `text: set` dan `eol: lf` untuk ketujuh path (keenam di atas ditambah
  `docs/openapi.json`); berkas biasa tetap `unspecified`.

### Percobaan negatif

Salinan di `scratchpad\trial-<huruf>\`; SHA-256 sebelum dan sesudah sama.

| | Perubahan | Hasil |
| --- | --- | --- |
| (cv) | baris `tests` dihapus dari `ml/.gcloudignore` | 3 test gagal, termasuk pohon `ml` sungguhan |
| (cw) | `Dockerfile` ditambahkan ke `ml/.gcloudignore` | 2 test gagal |
| (cx) | aturan `web/Dockerfile` dihapus dari `.gitattributes` | 1 test gagal |

### Hasil

- `.venv\Scripts\python -m pytest` (mulai 14.19): 114 test lulus, satu
  peringatan `httpx2`, kode keluar 0. Tidak ada proses `python.exe` yang
  tertinggal.
- `web`: `npx vitest run tests/dockerfile.test.ts` lulus (24 test), karena
  byte working copy `web/.gcloudignore` berubah. Berkas `web` lain tidak
  diubah.
- Dibawa ke tasks spec `gcp-deployment`: buktikan di Cloud Run bahwa uvicorn
  menjadi PID 1 dan berhenti rapi saat menerima SIGTERM (`design.md`, Risks).

## Task 55 — Pemeriksaan statis lintas layanan (22 November 2026)

PC, Windows 11, Node.js 24.11.1, npm 11.6.2, Python 3.12.10 di `ml/.venv`.
Rincian: T60 di `design.md`. Permintaan pemilik repo: setiap pemeriksaan
statis punya percobaan negatif yang membuktikan test memeriksa kode, bukan
hanya membaca berkas yang kebetulan bersih (pelajaran dari (ck)).

### Berkas

- `web/tests/cross-service.test.ts` (21 test) dan
  `web/tests/helpers/source-text.ts` (`stripComments`, `moduleSpecifiers`
  lewat `ts.preProcessFile`, `joined`).
- `ml/tests/test_boundaries.py` (13 test) dan `ml/tests/support/routes.py`
  (`all_route_paths`).
- `ml/tests/test_openapi.py`: test prediksi harga memakai `all_route_paths`.

### Cara tiap pemeriksaan membuktikan dirinya

- Daftar berkas yang dibaca ditegaskan tidak kosong dan memuat berkas yang
  diketahui (misalnya `lib/server/rooms.ts`, `scripts/create-admin.ts`,
  `ml/app/main.py`, `data/simulated/sample-room.json`).
- Temuan positif yang diharapkan ditegaskan persis: keempat konstanta
  koleksi dipakai dan didefinisikan sekali; pola akun cocok pada
  `scripts/create-admin.ts`; kedua komentar yang menyebut `'use cache'`
  ditemukan dan dibuang; `/health` ada di daftar route `ml`.
- Pola diuji dengan contoh benar dan salah.
- Nama yang dicari disusun dari potongan, supaya berkas test tidak cocok
  dengan pemindaiannya sendiri.

### Temuan: route di router yang di-include

`app.routes` milik FastAPI 0.165.0 berisi `/openapi.json`, `/docs`,
`/docs/oauth2-redirect`, `/redoc`, dan satu entri `_IncludedRouter` tanpa
path; `/health` hanya terlihat lewat skema OpenAPI atau `original_router`.
Test prediksi harga task 53 membaca `app.routes` dan skema OpenAPI, jadi
route `include_in_schema=False` di router yang di-include tidak terlihat.
Percobaan (di2-lama): versi test di HEAD (salinan sementara
`tests/test_trial_old_openapi.py`, dihapus sesudahnya) tetap lulus dengan
route tersembunyi `/predict-price` di `app/routers/health.py`. Dengan
`all_route_paths`, yang juga menelusuri `original_router`, test yang sama
gagal (di2).

### Percobaan negatif

Salinan di `scratchpad\trial-<huruf>\`; SHA-256 sebelum dan sesudah sama.
Berkas baru dihapus dan dipastikan tidak ada.

| | Pemeriksaan | Pelanggaran yang ditanam | Hasil |
| --- | --- | --- | --- |
| (cy) | `web` 1.9 | impor `../../../ml/app/version` di `lib/server/site.ts` | 1 test gagal |
| (cz) | `web` 1.10 | impor `@google/genai` di `lib/server/site.ts` | 1 test gagal |
| (da) | `web` 1.10 | `@google/genai` di dependensi `web/package.json` | 1 test gagal |
| (db) | 5.5 | `getDb().collection("visitors")` di `lib/server/whatsapp-clicks.ts` | 1 test gagal |
| (dc) | 10.8 | `setCustomUserClaims` di `app/pengelola/(panel)/actions.ts` | 1 test gagal |
| (dd) | `web` 15.11 | `fetch` ke `graph.facebook.com` di `app/api/whatsapp-clicks/route.ts` | 1 test gagal |
| (de) | 17.4 | `"use cache"` di `readRoomDocs` (`lib/server/rooms.ts`) | 1 test gagal |
| (df) | `ml` 1.9 | `"../web/package.json"` di `app/version.py` | 1 test gagal |
| (dg) | 1.11 | `from google.cloud import firestore` di fungsi baru `app/routers/health.py` | 1 test gagal |
| (dh) | 14.11 | `request.headers.get("X-Service-Token")` di `app/routers/health.py` | 1 test gagal |
| (di) | `ml` 15.11 | route `/whatsapp/send` dengan `include_in_schema=False` di router `health` | 1 test gagal |
| (di2) | 19.7 | route `/predict-price` dengan `include_in_schema=False` di router `health` | 1 test gagal (`test_openapi.py`) |
| (dj) | 19.7 | berkas baru `data/clean/uji.csv` berisi nama sumber itu | 1 test gagal |

Percobaan pertama (de) tidak dijalankan: teks penggantinya memakai akhir
baris LF, sedangkan working copy `rooms.ts` CRLF, sehingga skrip percobaan
berhenti sebelum mengubah berkas. Diulang tanpa akhir baris di teks itu.

Catatan cara kerja: satu baris tabel T60 ditambahkan ke `design.md` lewat
skrip Python yang dikirim sebagai heredoc shell, bukan lewat Edit atau
Write. Isinya sama; aturan `CLAUDE.md` bagian 2 dipatuhi lagi sesudahnya.

### Hasil

- `npm run test:all` (mulai 14.27): unit 625 test (34 berkas), emulator 496
  test (31 berkas), kode keluar 0; tanpa crash worker.
- `.venv\Scripts\python -m pytest` (mulai 14.31): 127 test lulus, satu
  peringatan `httpx2`. Tidak ada proses `python.exe` atau `java.exe` yang
  tertinggal.
- `npx eslint` atas kedua berkas baru `web` dan `npx tsc --noEmit` bersih.

## Task 56 — Build standalone terhadap emulator, proses dimulai ulang (22 November 2026)

PC, Windows 11, Node.js 24.11.1, npm 11.6.2, Next.js 16.4.6, OpenJDK
21.0.13.1, firebase CLI 15.36.0, Playwright 1.65.1 (Chromium), emulator
`demo-kost-umik-susi`. Tanpa container. Rincian: T61 di `design.md`.

### Berkas

- `web/e2e/standalone-process.ts`: `startStandalone` (menjalankan
  `node .next/standalone/server.js` sebagai proses anak test, menunggu
  `/health` 200), `stop()` (`child.kill()`, tunggu `exit`, lalu port harus
  menolak sambungan), `rawRequest` (`node:http`, supaya `Origin` dan `Cookie`
  bisa dipasang), `portRefuses`, `processAlive`, `fileSnapshot`, dan
  `snapshotChanges`.
- `web/e2e/standalone-restart.spec.ts` (1 test) dan `RESTART_SERVER` (port
  3103) di `web/e2e/env.ts`.

### Langkah test

1. Kamar draf `E2E-ULANG` dan kamar publik `E2E-ULANG-PUB`, dengan tipe,
   nama, fasilitas, dan harga berisi penanda unik per run. Satu akun admin
   dan cookie sesi.
2. Proses A. Halaman `/kamar/E2E-ULANG-PUB` memuat penanda tipe, fasilitas,
   dan harga terformat.
3. Unggah satu JPEG buatan `sharp`: 201. Di Storage emulator ada
   `thumb.webp`, `large.webp` (keduanya `webp`, lebar paling besar 480 dan
   1280), dan `og.jpg` (`jpeg`, 1200 x 630). Entri foto ada di dokumen kamar.
4. Dengan cookie: `/foto/E2E-ULANG/<id>/large.webp` 200, dan `/pengelola`
   di browser menampilkan "Panel pengelola".
5. Proses A dihentikan sungguhan. PID-nya tidak hidup lagi, dan port 3103
   menolak sambungan.
6. Proses B dari build yang sama, dengan PID lain. Run penuh terakhir: A
   26336, B 7124.
7. Cookie yang sama diterima: panel tampil; `/foto/...` 200 dengan byte yang
   sama (2.264 byte, SHA-256 `9e72910c8775…`); entri foto tetap; halaman
   kamar publik tetap memuat penanda. Unggah kedua dengan cookie yang sama:
   201, entri menjadi dua. Tanpa cookie, `/foto/...` bukan 200.
8. Proses B dihentikan. Berkas di `.next/standalone` yang bertambah atau
   berubah hanya boleh ada di `.next/server/route-cache/`, dan tidak boleh
   memuat penanda kamar, kedua kode kamar, ID dan path foto, "Panel
   pengelola", email, uid, atau cookie. Hanya nama berkas dan nama penanda
   yang dilaporkan, tidak pernah nilainya.

### Temuan: Next.js menulis kerangka halaman ke disk

Run pertama test (14.36) lulus sampai langkah 7. Pemeriksaan "tidak ada berkas
baru" gagal, karena ada lima berkas baru di
`.next/standalone/.next/server/route-cache/APP_PAGE/<hash>/$/pengelola.*`
(`.html`, `.meta`, dan tiga `.segment.rsc`). Isinya tampilan memuat panel,
tanpa "Panel pengelola" dan tanpa cookie. Dilaporkan ke pemilik repo, yang
meminta penyelidikan dulu.

Probe (`scratchpad\probe56\probe.mjs`, di luar repo) dijalankan lewat
`firebase emulators:exec`. `route-cache` sisa run pertama dihapus lebih dulu.
Probe memakai kamar publik `PND-<acak>` dengan penanda unik (kode, nama,
tipe, fasilitas, harga mentah dan terformat), satu akun admin, dan proses
sendiri di port 3109. Sesudah tiap langkah, berkas yang bertambah atau
berubah dicatat beserta penanda yang dimuatnya:

| Langkah | Berkas ditulis | Penanda di berkas |
| --- | --- | --- |
| server mulai | 0 | — |
| `GET /` pertama (200) | 5 (`index.*`) | tidak ada |
| `GET /kamar/<kode>` pertama (200) | 5 (`kamar/[code].*`) | tidak ada |
| `GET /pengelola` dengan sesi, pertama (200) | 5 (`pengelola.*`) | tidak ada |
| `GET /pengelola` dengan sesi, kedua (200) | 0 | — |
| unggah foto, dengan `revalidatePath` (201) | 0 | — |
| `GET /` sesudah revalidasi (200) | 5, ditulis ulang | tidak ada |
| `GET /kamar/<kode>` sesudah revalidasi (200) | 0 | — |
| `GET /pengelola` dengan sesi, sesudah revalidasi (200) | 5, ditulis ulang | tidak ada |
| `GET /pengelola` tanpa sesi (307) | 0 | — |
| `GET /foto/.../large.webp` (200) | 0 | — |
| server berhenti | 0 | — |

Penanda yang diperiksa: kode, nama, tipe, fasilitas, harga, harga
terformat, "Panel pengelola", path dan ID foto, email, cookie, dan uid.
Jadi yang menulis adalah kunjungan pertama tiap halaman dan kunjungan
sesudah revalidasi, bukan unggah. Halaman publik juga menulis. Semua berkas
hanya berisi kerangka statis.

Keputusan pemilik repo: diterima, dengan syarat test task 56 menegaskan
letak dan isi berkas itu. Alasannya dicatat di `design.md` Risks ("Cache
halaman di disk"): cache per instans tidak membuat data basi antarinstans,
karena data kamar selalu dibaca dinamis. Dibawa ke spec `gcp-deployment`:
ukuran `route-cache` di Cloud Run, karena disk di sana memakai memori 1 GiB.

Pada run penuh `test:e2e` (14.51), sepuluh berkas `route-cache` milik `/` dan
`/pengelola` tercatat berubah. Berkas itu sudah ditulis spec sebelumnya
lewat server Playwright yang memakai build yang sama. Tidak ada temuan
penanda.

### Percobaan negatif

Salinan di `scratchpad\trial-<huruf>\`; SHA-256 sebelum dan sesudah sama.
Setelah (dk), port 3103 tidak lagi mendengarkan (`netstat`); setelah (dl) dan
(dl2), tidak ada yang mendengarkan di port 3100 sampai 3109.

| | Perubahan | Hasil |
| --- | --- | --- |
| (dk) | `child.kill()` dan penungguan `exit` dihapus dari `stop()` | gagal: "Port 3103 still takes connections after the stop." |
| (dl) | proses B dengan `GOOGLE_CLOUD_PROJECT` `demo-lain` | gagal: panel tidak tampil setelah dimulai ulang |
| (dl2) | "Memuat panel" ditambahkan ke daftar penanda terlarang | gagal: tiga berkas `pengelola.*` dilaporkan memuatnya, jadi isi berkas benar-benar dibaca |
| (dl3) | letak yang diizinkan diganti `.next/server/route-cache-lain/` | gagal: berkas `route-cache` dilaporkan di luar letak yang diizinkan |

### Hasil

- `npm run test:all` (mulai 14.47): unit 625 test (34 berkas), emulator 496
  test (31 berkas), kode keluar 0; tanpa crash worker.
- `npm run test:e2e` (mulai 14.51): 38 test lulus, termasuk spec baru.
- `.venv\Scripts\python -m pytest` (mulai 14.52): 127 test lulus.
- Tidak ada proses `python.exe` atau `java.exe` yang tertinggal.
- Bagian container dari 20.6 dan 20.7: diuji lewat Cloud Build saat deploy
  (spec 12).

## Task 57 — Rahasia, log, dan konstanta (22 November 2026)

PC, Windows 11, Node.js 24.11.1, npm 11.6.2, Next.js 16.4.6, Playwright
1.65.1, Python 3.12.10 di `ml/.venv`, emulator `demo-kost-umik-susi`.
Rincian: T62 di `design.md`. Permintaan pemilik repo: pemindaian tidak
mencetak nilai yang ditemukan, hanya nama berkas dan jenis temuan; bila ada
temuan sungguhan, berhenti dan laporkan sebelum mengubah apa pun.

### Pemindaian pertama

Sebelum test atau berkas lain diubah, pemindai dijalankan lewat skrip di
scratchpad (`scratchpad\scan57\first-scan.ts`, `npx tsx`), atas build dari
run `test:e2e` task 56:

| Cakupan | Berkas | Temuan |
| --- | --- | --- |
| repo (`git ls-files -co --exclude-standard`) | 244 | 0 |
| `.next/standalone` | 2.547 | 0 |
| `.next/static` | 16 | 0 |
| `public` | tidak ada | — |

Tidak ada berkas `.md` yang cocok dengan pola Secret Manager, jadi
pengecualian `.md` yang direncanakan tidak dipakai; semua berkas dipindai
dengan semua pola. Run pertama skrip berhenti dengan `EISDIR` pada dua
symlink Next.js di `.next/standalone/.next/node_modules` (`firebase-admin-…`,
`sharp-…`), yang menunjuk ke `.next/standalone/node_modules`; symlink
dilewati, karena tujuannya ikut dipindai.

### Berkas

- `web/tests/helpers/secret-scan.ts`: `scanText`, `scanFileName`, dan nilai
  buatan `MADE_UP` untuk test. Jenis temuan: `pem-private-key`,
  `service-account-json`, `google-api-key`, `oauth-token`,
  `oauth-client-secret`, `secret-manager`, dan `key-file-name`.
- `web/tests/repo-secrets.test.ts` (9 test): pemindai mengenali nilai buatan,
  membiarkan teks biasa (termasuk string format PEM tanpa badan), dan hanya
  melaporkan berkas dan jenis; repo tanpa temuan isi dan nama; daftar
  variabel tanpa nama rahasia.
- `web/tests/limits-constants.test.ts` (21 test): sembilan batas (dua batas
  chat harian, tiga batas pesan chat, batas body chat, batas ukuran foto,
  batas jumlah foto, dan jumlah kamar "Paling banyak ditanyakan") berupa
  angka di sumber dan bernilai sama saat modul dimuat; modulnya tidak membaca
  `process.env`; tidak ada nama konfigurasi untuk batas.
- `web/e2e/secrets-and-logs.spec.ts` (3 test, serial) dan
  `SECRETS_SERVER` (3104) serta `SECRETS_AUTH_DOWN_SERVER` (3105) di
  `web/e2e/env.ts`.
- `ml/tests/test_image_secrets.py` (3 test): berkas `ml` yang lolos
  `.dockerignore` tanpa temuan.

### Hasil e2e (run penuh 15.06)

- Build: 2.563 berkas dipindai (`.next/standalone` dan `.next/static`),
  tanpa temuan. Nilai Firebase bawaan server e2e lain tidak tertanam di
  build.
- Halaman dan aset: 21 diperiksa (9 halaman dan 12 aset `/_next/static`),
  tanpa temuan dan tanpa kedua nilai penanda Firebase.
- Log: status jawaban `{"chat":200,"chat too long":422,"warm-up":204,
  "click":204,"upload, bad session":401,"panel, bad session":200,
  "draft photo, bad session":404,"panel, disabled account":200,
  "upload, disabled account":401,"auth down: upload":503,
  "auth down: panel":200,"auth down: draft photo":404,"auth down: chat":200}`.
  Ada 13 baris log dari kedua server, termasuk `kost-ml call failed
  (unreachable).` di keduanya, dan tidak satu pun penanda.

### Percobaan negatif

Salinan di `scratchpad\trial-<huruf>\`; SHA-256 sebelum dan sesudah sama.
Berkas baru dihapus dan dipastikan tidak ada. Nilai yang ditanam buatan,
dan keluaran test yang gagal diperiksa tidak memuatnya (`grep -c` 0).

| | Perubahan | Hasil |
| --- | --- | --- |
| (dm) | blok PEM buatan di `web/lib/server/site.ts` | test repo gagal (isi) |
| (dn) | berkas baru `ml/service-account-uji.json` berisi `{}` | test repo gagal (nama). Test image `ml` lulus, karena `.dockerignore` sudah mengecualikan nama itu |
| (do) | `SHARED_TOKEN=` di `ENV` `ml/Dockerfile` | test daftar variabel gagal |
| (dp) | host Secret Manager di `ml/app/config.py` | test repo gagal; test image `ml` gagal pada run ulang (dp-ml). Run `ml` pertama tidak sah: teks penggantinya rusak menjadi `/n` di akhir baris, sehingga `config.py` gagal diimpor |
| (dq) | kunci API buatan di atribut `app/error.tsx`, lalu build ulang | test build e2e gagal (`google-api-key` di beberapa berkas build) |
| (dr) | `console.error(chat.message)` di `app/api/chat/route.ts`, lalu build ulang | test log e2e gagal: penanda `message` di log port 3104 dan 3105 |
| (ds) | `MOST_ASKED_LIMIT` dibaca dari `process.env` | 3 test konstanta gagal |

Setelah (dq) dan (dr), `npm run test:e2e` penuh membangun ulang build dari
kode asli.

### Hasil

- `npm run test:all` (mulai 15.02): unit 655 test (36 berkas), emulator 496
  test (31 berkas), kode keluar 0; tanpa crash worker.
- `npm run test:e2e` (mulai 15.06): 41 test lulus.
- `.venv\Scripts\python -m pytest` (mulai 15.07): 130 test lulus.
- Tidak ada proses `python.exe` atau `java.exe` yang tertinggal.
- Image sungguhan `kost-web` dan `kost-ml`: diperiksa di spec 12
  **[belum terverifikasi]**.

## Task 58 — `README.md` dan nilai lokal di `.env.example` (22 November 2026)

Rincian **[turunan]** T63 di `design.md`. Requirement 2.1 diubah lebih dulu (keputusan pemilik repo, `requirements.md` "Perubahan 22 November 2026").

### Berkas

- `README.md` (baru, akar): alat dan versinya, pemeriksaan `GOOGLE_APPLICATION_CREDENTIALS`, dependensi, `.env`, emulator, tiap layanan, `create-admin` ke emulator, dan test. Tanpa nilai lingkungan, email, atau kata sandi; ID proyek `demo-kost-umik-susi` disebut.
- `web/.env.example` dan `ml/.env.example`: nilai lokal siap pakai (T63).
- `web/tests/helpers/env-example.ts` (baru): pembaca `.env.example` sesuai cara README memakainya.
- `web/tests/config.test.ts`: `.env.example (2.1)` kini 7 test (nama, nilai persis, label, port dari `firebase.json`, pemindai rahasia, konfigurasi sah tanpa `K_SERVICE`, penolakan dengan `K_SERVICE` tanpa nilai).
- `web/tests/startup-check.test.ts`: dua test baru, proses keluar dengan kode 1 dengan nilai `.env.example` dan `K_SERVICE`, dan mulai tanpa `K_SERVICE`.
- `ml/tests/test_env_example.py`: `test_holds_only_example_values` menggantikan `test_has_no_values`.
- `docs/setup-gcp.md`: "Pemeriksaan awal — tanpa berkas kunci" dan catatan di langkah 4.
- `design.md`: T63, baris 229, dan Risks "Berkas kunci lewat `GOOGLE_APPLICATION_CREDENTIALS`".
- Perbaikan: baris T62 di `design.md` memuat pola Secret Manager pemindai secara harfiah (flag `gcloud` dan path secret). Baris itu ditulis sesudah gerbang task 57 berjalan, sehingga `tests/repo-secrets.test.ts` › "holds no key, token, credential, or Secret Manager reference" akan gagal di setiap commit sejak 3b4538a. Ditemukan saat test task 58 pertama kali dijalankan; baris itu kini menggambarkan polanya tanpa teks harfiah. Isinya tidak berubah maknanya.

### Percobaan negatif

Salinan di scratchpad, dikembalikan, SHA-256 sama.

| Percobaan | Perubahan | Hasil |
| --- | --- | --- |
| (dt) | `WHATSAPP_NUMBER` diisi nomor bergaya sungguhan | 1 gagal: "holds only local emulator or made-up values" |
| (dt2) | label "buatan, hanya untuk emulator" di atas `WHATSAPP_NUMBER` diganti | 1 gagal: "labels every made-up value" |
| (du) | baris `FIREBASE_STORAGE_EMULATOR_HOST` dihapus | 4 gagal: nama, nilai, port, penolakan `K_SERVICE` |
| (dv) | `K_SERVICE` diabaikan di salinan `lib/server/config.ts` | 11 gagal, termasuk kedua test baru penolakan `.env.example` |
| (dw) | `GEMINI_MODEL` dikosongkan di `ml/.env.example` | 1 gagal: `test_holds_only_example_values` |
| (dw2) | `GOOGLE_CLOUD_PROJECT` diisi di `ml/.env.example` | 1 gagal: `test_holds_only_example_values` |

### Gerbang sebelum commit lokal (folder kerja)

PC, Windows 11, Node.js 24.11.1, npm 11.6.2, OpenJDK 21.0.13.1, firebase CLI 15.36.0, Python 3.12.10: `npm run test:all` lulus (unit 36 berkas, 662 test; emulator 31 berkas, 496 test; 3,3 menit), `npm run test:e2e` lulus (41 test, 1,4 menit), pytest 130 lulus. Run ini masih mewarisi `GOOGLE_APPLICATION_CREDENTIALS` (lihat temuan di bawah).

### Uji clone

Cara (pemilik repo, 22 November 2026): commit task 58 dibuat di `main` lokal tanpa push, lalu `git clone "<folder kerja>" <folder uji>` di luar folder kerja. Sebelum mulai, folder uji tanpa `node_modules`, `.venv`, `.next`, dan tanpa `.env*` selain kedua `.env.example`. README diikuti dari awal; setiap perintah dijalankan di proses PowerShell baru (setara terminal baru). Alat global dipakai apa adanya.

**Temuan di langkah 1 clone pertama.** Variabel `GOOGLE_APPLICATION_CREDENTIALS` ditemukan di lingkungan User PC, menunjuk ke berkas kunci service account di luar repo. Hanya field `type` berkas itu yang dibaca (`service_account`); isi lain tidak dibaca atau dicetak, dan variabel maupun berkasnya tidak diubah. Saya berhenti dan bertanya. Keputusan pemilik repo: uji clone dan gerbang berikutnya dijalankan dengan variabel itu dihapus untuk proses itu saja; pemeriksaan ditambahkan ke `docs/setup-gcp.md` dan dibawa ke spec `gcp-deployment`; penolakan di skrip `create-admin` dan `seed-sample-room` diusulkan sebagai **[turunan]** tanpa mengubah kode; variabel dan berkasnya dibereskan pemilik repo sendiri. Akibatnya, test unit, e2e, dan pytest sebelum task 58 di PC berjalan dengan variabel itu, walaupun test dirancang tidak menghubungi Google. Test emulator tidak terkena, karena `web/tests/emulator/setup.ts` menghapus variabel itu sebelum Admin SDK dimuat; test 21.4 "runs without Google credentials (21.4)" menegaskannya.

**Clone pertama** (commit 9835430):

| Langkah README | Hasil |
| --- | --- |
| 1. Versi alat | Node.js 24.11.1, npm 11.6.2, OpenJDK 21.0.13.1, firebase CLI 15.36.0, Python 3.12.10, Git 2.52.0 |
| 2. `npm ci`, `npx playwright install chromium`, venv, `pip install -r requirements-dev.txt`, `pip check` | Semua kode keluar 0; "No broken requirements found." |
| 3. Salin `.env.example` | `web/.env.local` dan `ml/.env` ada dan diabaikan git |
| 4. `firebase emulators:start` | "All emulators ready"; Authentication 9099, Firestore 8080, Storage 9199, Emulator UI 4000 |
| 5. `npm run dev` dan `uvicorn` | `http://localhost:3000/health` dan `http://127.0.0.1:8000/health` 200 dengan `status` `ok`; log dev menyebut "Environments: .env.local" dan memuat `MetadataLookupWarning` |
| 6. `create-admin` (email buatan berdomain `.test`, lalu `ya`) | Kode keluar 0; tujuan "emulator Authentication 127.0.0.1:9099, proyek demo-kost-umik-susi"; satu akun dengan claim `{ admin: true }` tanpa kata sandi; satu kode `PASSWORD_RESET`; terminal emulator mencetak "To reset the password for ..., follow this link: ..." |
| 7. Emulator dan server dihentikan, lalu test di proses baru | `test:all` lulus (unit 662, emulator 496, 3,5 menit), `test:e2e` lulus (41, 2 menit; build menyebut "Environments: .env.local"), pytest 130 lulus |
| Bukti `K_SERVICE` | Hasil build standalone clone dijalankan dengan isi `.env.local` dimuat dan `K_SERVICE=uji`: keluar dengan kode 1, pesan "Variabel emulator tidak boleh terpasang di Cloud Run: FIRESTORE_EMULATOR_HOST, FIREBASE_AUTH_EMULATOR_HOST, FIREBASE_STORAGE_EMULATOR_HOST.", tanpa host emulator atau kunci web buatan; `/health` menolak sambungan. Satu-satunya `127.0.0.1` di keluaran adalah alamat dengar Next.js dari `HOSTNAME` |
| `.env.local` di hasil build | Tidak ada berkas `.env*` di `.next` maupun `.next/standalone` |

Tidak ada langkah yang gagal. Dua kekurangan README, diperbaiki di folder kerja lalu commit di-amend (6b0508a):

1. Tidak ada pemeriksaan `GOOGLE_APPLICATION_CREDENTIALS`. Ditambahkan di langkah 1, dengan cara mengosongkannya untuk satu terminal.
2. `MetadataLookupWarning` di log `npm run dev` tidak dijelaskan. Ditambahkan catatan di langkah 5.

Folder clone pertama tidak bisa dihapus: penghapusan ditolak aturan izin Claude Code, jadi dibiarkan untuk dihapus pemilik repo. Clone kedua dibuat di folder baru.

**Clone kedua** (commit 6b0508a), dari awal:

| Langkah README | Hasil |
| --- | --- |
| Folder uji sebelum mulai | Tanpa `node_modules`, `.venv`, `.next`; `.env*` hanya kedua `.env.example` |
| 1. Versi alat dan pemeriksaan kredensial | Versi sama dengan clone pertama; pemeriksaan mencetak "TERISI", lalu `Remove-Item Env:GOOGLE_APPLICATION_CREDENTIALS` membuatnya "Kosong" untuk terminal itu, sesuai README; diulang di setiap terminal |
| 2. Dependensi | `npm ci`, Playwright, venv, pip, `pip check`: semua kode keluar 0 |
| 3. Salin `.env.example` | Kedua berkas ada |
| 4. Emulator | "All emulators ready" |
| 5. `npm run dev` dan `uvicorn` | Kedua `/health` 200 dengan `status` `ok` |
| 6. `create-admin` | Kode keluar 0; satu akun dengan claim `{ admin: true }` tanpa kata sandi; satu kode `PASSWORD_RESET`; tautan tercetak di terminal emulator |
| 7. Test di proses baru, emulator dan server sudah dihentikan, tanpa proses `node`, `java`, atau `python` tersisa | `test:all` lulus (unit 36 berkas, 662 test; emulator 31 berkas, 496 test; 3,4 menit), `test:e2e` lulus (41 test, 1,7 menit), pytest 130 lulus |
| Bukti `K_SERVICE` | Kode keluar 1 dengan pesan yang sama; keluaran tanpa host emulator dan tanpa kunci web buatan |
| `.env.local` di hasil build | Tidak ada berkas `.env*` di `.next` |

Semua langkah README lulus di clone kedua tanpa berkas dari folder kerja. Penghapusan folder clone kedua tidak dicoba, karena aturan izin yang menolak penghapusan folder pertama berlaku untuk perintah hapus. Kedua folder uji di luar folder kerja dibiarkan untuk dihapus pemilik repo.

### Hasil

- Gerbang akhir di folder kerja, sesudah amend dan dengan `GOOGLE_APPLICATION_CREDENTIALS` dihapus untuk proses itu (PC, Node.js 24.11.1): `npm run test:all` lulus (unit 36 berkas, 662 test; emulator 31 berkas, 496 test; 3,3 menit), `npm run test:e2e` lulus (41 test, 1,4 menit), pytest 130 lulus. Tidak ada crash worker.
- `create-admin` hanya dijalankan ke emulator `demo-kost-umik-susi`. Tidak ada perintah ke proyek sungguhan, dan tidak ada deploy.
- Commit task 58 di-push sekali, tanpa `--force`.

## Task 59 — Catatan bukti per kriteria (22 November 2026)

Rincian **[turunan]** T64 di `design.md`.

### Berkas

- `docs/testing/project-foundation-bukti.md` (baru): 278 kriteria dalam 22 tabel, masing-masing dengan status dan rujukan; ringkasan jumlah; dan daftar "Dibawa ke spec lain".
- `web/tests/evidence-map.test.ts` (baru, 9 test): bentuk berkas bukti dan keberadaan setiap rujukan (T64).
- `CLAUDE.md` bagian 2: rujukan berkas bukti yang berganti nama atau pindah diperbarui di commit yang sama (pemilik repo, 22 November 2026).

### Cara memetakan

- Titik awal: `_Requirements` dan Hasil tiap task di `tasks.md`, komentar nomor kriteria di berkas test, dan daftar judul test yang dibaca dari semua berkas test `web/tests`, `web/e2e`, dan `ml/tests` (90 berkas; skrip baca di scratchpad, tidak di-commit).
- Setiap rujukan menunjuk judul yang benar-benar ada di berkasnya; penjaga memeriksanya.
- Status mengikuti aturan pemilik repo: [layar] `dikerjakan spec lain (…)`; [nyata] yang belum dibuktikan `belum diuji`; bagian yang tertunda ditulis di dalam kurung `lulus sebagian (…)`.
- Kriteria yang ditulis `lulus sebagian` karena bukti di task 23 tidak mencakup semuanya: 3.7 dan 22.6 (`K_SERVICE` terisi di Cloud Run tidak diperiksa langsung; yang terbukti hanya tidak adanya variabel emulator). Keduanya dibawa ke spec 12.
- 21.4 ditulis `lulus sebagian`, karena hanya test emulator yang menegaskan tidak ada kredensial Google (temuan task 58).
- 20.8 tetap `belum diuji` walaupun sebagian teramati di task 23, karena tercantum di tabel [nyata] yang tertunda di `tasks.md`.

Jumlah: 231 lulus, 15 lulus sebagian, 13 belum diuji, 19 dikerjakan spec lain; 278 kriteria.

### Temuan saat penjaga pertama kali dijalankan

- Rujukan 5.7 memakai judul tanpa akhiran "(5.7)"; diperbaiki di berkas bukti.
- Penjaga membaca kata **[nyata]** di teks 21.7 sebagai penanda. Penanda kini hanya dibaca tepat sesudah nomor kriteria, atau dari kalimat "Semua kriteria di bagian ini **[nyata]**" di Requirement 22, dan test menegaskan 21.7 tidak bertanda.

Satu kesalahan saya: perintah Python yang mengisi ringkasan berkas bukti ditulis di dalam string bash berkutip ganda yang memuat backtick, sehingga bash mencoba menjalankan `npm run test:all` dan `npm run test:e2e` dari akar repo. Keduanya langsung berhenti dengan `ENOENT` karena tidak ada `package.json` di akar; tidak ada test atau build yang berjalan, dan tidak ada berkas yang berubah selain baris ringkasan yang terpotong, yang lalu diperbaiki dengan Edit.

### Percobaan negatif

Salinan di scratchpad, dikembalikan, SHA-256 sama.

| Percobaan | Perubahan | Hasil |
| --- | --- | --- |
| (dx) | baris 1.3 dihapus | gagal: "maps every criterion exactly once" |
| (dy) | status 1.2 ditulis `selesai` | gagal: "uses only the four statuses" |
| (dz) | judul test 1.3 diubah di berkas bukti | gagal: "points every reference at a file, test, or section that exists" |
| (ea) | 8.14 ditulis `lulus` | 3 gagal: tabel [nyata] tertunda, rujukan baris lulus, dan catatan [nyata] |
| (eb) | tanggal di judul bagian task 4 diubah di berkas bukti | gagal: "points every reference at a file, test, or section that exists" |
| (ec) | 6.24 ([layar]) ditulis `lulus` | 2 gagal: [layar] dan rujukan baris lulus |
| (ed) | judul test di `web/tests/structure.test.ts` diubah, berkas bukti tidak | gagal: rujukan 1.3 tidak ditemukan; ini aturan `CLAUDE.md` yang baru |

### Hasil

- Gerbang di folder kerja dengan `GOOGLE_APPLICATION_CREDENTIALS` dihapus untuk proses itu (PC, Windows 11, Node.js 24.11.1): `npm run test:all` lulus (unit 37 berkas, 671 test; emulator 31 berkas, 496 test; 3,2 menit), `npm run test:e2e` lulus (41 test, 1,4 menit), pytest 130 lulus. Tidak ada crash worker.
- Tanpa perintah ke proyek sungguhan dan tanpa deploy.

## Task 61 — Test tanpa kredensial Google (22 November 2026)

Rincian **[turunan]** T65 di `design.md`. Diminta pemilik repo setelah keadaan PC berubah.

### Latar

Pada 22 November 2026, keadaan PC diubah pemilik repo:

- gcloud masuk dengan akun pemilik proyek, dan proyek aktifnya proyek sungguhan;
- Application Default Credentials berjenis `authorized_user` kini ada di folder konfigurasi gcloud pengguna;
- `GOOGLE_APPLICATION_CREDENTIALS` tingkat User sudah dihapus. Pemeriksaan di sesi ini: proses shell, User, dan Machine kosong; `CLOUDSDK_CONFIG` kosong; berkas ADC ada di folder bawaan. Isinya tidak dibaca.

Aturan pemilik repo: test hanya memakai emulator `demo-` dan tidak boleh memakai ADC itu.

Yang sudah terlindung sebelum task ini:

- test emulator (`web/tests/emulator/setup.ts`);
- pytest, karena `ml` tidak memakai pustaka Google dan server ujinya memakai `CLOUDSDK_CONFIG` kosong (`ml/tests/support/server.py`).

Yang belum: test unit Vitest (tanpa berkas setup), proses Playwright dan worker-nya, dan server standalone e2e. `webServer.env` digabung dengan `process.env`, sehingga ketiganya bisa menemukan ADC lewat folder konfigurasi gcloud.

### Gerbang awal, sebelum isolasi dipasang

Dijalankan di folder kerja pada 6e1e57d tanpa perubahan apa pun, dengan ADC ada (PC, Windows 11, Node.js 24.11.1):

| Run | Hasil | Lama | Dibanding task 59 |
| --- | --- | --- | --- |
| `npm run test:all` | unit 37 berkas, 671 test lulus; emulator 31 berkas, 496 test lulus | 196 detik | sama |
| `npm run test:e2e` | 41 test lulus | 87 detik (Playwright 1,1 menit) | sama |
| pytest | 130 lulus, 1 peringatan (starlette tentang `httpx`, sudah tercatat) | 19 detik | sama |

Di ketiga log tidak ada `MetadataLookupWarning`, pesan kredensial, `invalid_grant`, atau alamat `oauth2`. Peringatan yang muncul sudah tercatat sebelumnya: 40 baris `MaxListenersExceededWarning` di test emulator (task 60), peringatan Vite tentang impor dinamis dan `VITE_CONFIG_NATIVE_IGNORE_WARNING`, serta baris `kost-ml call failed (unreachable)` dari server e2e yang memang diarahkan ke `kost-ml` yang mati (task 49).

Kesimpulan: tidak ada test yang berperilaku berbeda karena ADC kini ada. Ini tidak membuktikan ADC tidak dibaca; karena itu isolasi dipasang.

### Berkas

- `web/tests/helpers/no-google-credentials.ts` (baru): `isolateFromGoogleCredentials(env, configDir?)` menghapus `GOOGLE_APPLICATION_CREDENTIALS`, mengisi `CLOUDSDK_CONFIG` dengan folder kosong, dan memasang `METADATA_SERVER_DETECTION=none`. `e2eGcloudConfigDir()` memberi folder tetap `kost-web-e2e-no-gcloud` di folder sementara. Urutan baca ADC diperiksa di `google-auth-library` 11.3.4 (`build/src/auth/googleauth.js`): `CLOUDSDK_CONFIG` menggantikan folder bawaan, dan nilai kosong `GOOGLE_APPLICATION_CREDENTIALS` dianggap tidak terpasang.
- Tempat 1: `web/tests/setup-unit.ts` (baru) sebagai `setupFiles` `unitConfig` di `web/vitest.shared.ts`.
- `web/tests/emulator/setup.ts` memakai fungsi yang sama, dengan perilaku yang tidak berubah.
- Tempat 2: `web/playwright.config.ts` memanggil fungsi itu pada `process.env` saat dimuat; worker dan server yang dijalankan test sendiri mewarisinya.
- Tempat 3: `SERVER_ENV` di `web/e2e/env.ts` memuat `GOOGLE_APPLICATION_CREDENTIALS: ""`, `CLOUDSDK_CONFIG` folder tetap, dan `METADATA_SERVER_DETECTION: "none"` (yang sudah ada).
- Test penegas: `web/tests/no-google-credentials.test.ts` (1 test) dan `web/e2e/no-google-credentials.spec.ts` (2 test).

### Test `ml-client` dan metadata server tiruan (T50)

`ml-client` mengambil ID token dengan `fetch` langsung ke `KOST_TEST_METADATA_URL` atau ke metadata server, bukan lewat `gcp-metadata`, jadi `METADATA_SERVER_DETECTION` tidak memengaruhinya. Hasil: `tests/ml-client.test.ts` lulus bersama test penegas unit (2 berkas, 62 test) dengan isolasi terpasang, dan test pemanasan emulator lulus di dalam `test:all`.

### Percobaan negatif

Salinan di scratchpad, dikembalikan, SHA-256 sama.

| Percobaan | Perubahan | Hasil |
| --- | --- | --- |
| (ee) | `setupFiles` dihapus dari `unitConfig` | gagal: "runs the unit tests without Google credentials (21.4)" (`CLOUDSDK_CONFIG` tidak ada) |
| (ef) | pemanggilan `isolateFromGoogleCredentials` di `playwright.config.ts` dihapus | gagal: "runs the end-to-end tests without Google credentials (21.4)"; test server tetap lulus |
| (eg) | `CLOUDSDK_CONFIG` dihapus dari `SERVER_ENV` | gagal: "starts the servers without Google credentials (21.4)"; test worker tetap lulus |

(ef) dan (eg) dijalankan dengan `firebase emulators:exec` dan `npx playwright test e2e/no-google-credentials.spec.ts` pada hasil build gerbang sebelumnya.

### Hasil

- Gerbang di folder kerja (PC, Windows 11, Node.js 24.11.1): `npm run test:all` lulus (unit 38 berkas, 672 test; emulator 31 berkas, 496 test; 195 detik), `npm run test:e2e` lulus (43 test, 86 detik), pytest 130 lulus. Tidak ada crash worker.
- 21.4 di berkas bukti menjadi `lulus`.
- Tanpa perintah ke proyek sungguhan dan tanpa deploy.

## Task 62 — Skrip menolak proyek sungguhan bila ada berkas kunci (22 November 2026)

Requirement 10.12; rincian **[turunan]** T66 di `design.md`. Usulan dari temuan task 58, diterima pemilik repo, 22 November 2026.

### Berkas

- `requirements.md`: kriteria 10.12 dan baris "Skrip dan berkas kunci (task 62)" di "Perubahan 22 November 2026", ditulis lebih dulu.
- `web/scripts/key-file-guard.ts` (baru): `keyFileRefusal(env)` dan pesan tetap `KEY_FILE_REFUSAL`, yang menyebut nama variabel saja.
- `web/scripts/create-admin.ts`: sesudah baris tujuan dicetak dan sebelum meminta email, bila `FIREBASE_AUTH_EMULATOR_HOST` kosong dan variabel itu terisi, skrip berhenti dengan kode 1.
- `web/scripts/seed-sample-room.ts`: tujuan ditentukan tepat sesudah `getConfig()`, sebelum foto diolah; bila variabel emulator Firestore dan Storage kosong dan variabel itu terisi, skrip berhenti dengan kode 1. `describeTarget` kini mengembalikan `{ line, emulator }`; urutan keluaran lain tidak berubah.
- `README.md` bagian 6: satu kalimat tentang penolakan itu.
- Test:
  - `web/tests/key-file-guard.test.ts` (2 test);
  - `web/tests/emulator/create-admin.test.ts`: dua test baru. Test 10.5 yang lama tidak lagi memasang `GOOGLE_APPLICATION_CREDENTIALS` ke berkas yang tidak ada; kredensial cukup dikosongkan lewat `CLOUDSDK_CONFIG` dan `APPDATA` kosong;
  - `web/tests/emulator/seed-sample-room.test.ts`: opsi `unsetEnv` dan dua test baru.

Test penolakan memakai jawaban `tidak` dan lingkungan tanpa kredensial yang bisa ditemukan, jadi skrip tanpa pengaman pun tidak menulis apa pun dan tidak menghubungi Google. Nilai variabel di test berupa path buatan di folder sementara.

### Percobaan negatif

Salinan di scratchpad, dikembalikan, SHA-256 sama.

| Percobaan | Perubahan | Hasil |
| --- | --- | --- |
| (eh) | penolakan di `create-admin.ts` dimatikan | gagal: "refuses a real project while GOOGLE_APPLICATION_CREDENTIALS is set, without printing its value (10.12)" di `create-admin.test.ts` |
| (ei) | penolakan di `seed-sample-room.ts` dimatikan | gagal: test yang sama di `seed-sample-room.test.ts` |
| (ej) | pesan memuat nilai variabel | gagal: "names the variable without its value when it is set (10.12)" dan kedua test penolakan emulator |
| (ek) | penolakan juga berlaku untuk emulator, di kedua skrip | gagal: kedua test "still writes ... while GOOGLE_APPLICATION_CREDENTIALS is set (10.12)" |

### Hasil

- Gerbang pertama: `npm run test:all` gagal di unit, satu test: `tests/evidence-map.test.ts` › "maps every criterion exactly once", karena kriteria 10.12 sudah ada di `requirements.md` tetapi belum punya baris di berkas bukti. Test emulator tidak berjalan karena unit gagal. Pada run yang sama `npm run test:e2e` lulus (43 test) dan pytest 130 lulus.
- Baris 10.12 ditambahkan ke berkas bukti (279 kriteria; 233 lulus), lalu `npm run test:all` diulang dan lulus: unit 39 berkas, 674 test; emulator 31 berkas, 500 test; 203 detik (PC, Windows 11, Node.js 24.11.1). Kode tidak berubah di antara kedua run.
- Tanpa perintah ke proyek sungguhan dan tanpa deploy.

## Timeout `limits-constants.test.ts` (23 November 2026)

Permintaan pemilik repo, 23 November 2026, setelah dua test berkas itu gagal "Test timed out in 5000ms" pada satu run `npm test` di `admin-auth` task 2 (41,6 detik, PC sibuk). PC, Windows 11, Node.js 24.11.1.

### Sebab

Test "… has the same value when its module is loaded" memuat modul sungguhan dengan `import(\`../${file}\`)`, berikut semua dependensinya:

- `lib/server/chat-quota.ts` dan `lib/server/whatsapp-clicks.ts` memuat `lib/server/firebase.ts`, yaitu `firebase-admin/app`, `auth`, `firestore`, dan `storage`;
- `lib/server/photos.ts` memuat `sharp`, yang native.

Konstanta tidak membutuhkan keduanya. Vite juga memperingatkan `invalid import "../${file}"`, karena path dinamis itu tidak bisa dianalisis.

Pengukuran (log di scratchpad):

- **Impor sendiri di Node:** `firebase-admin` keempat modul bersama 900 ms (firestore 647 ms, auth 385 ms), `sharp` 125 ms, `zod` 100 ms.
- **Berkas test itu saja, sebelum perbaikan:** test `CHAT_VISITOR_DAILY_LIMIT … loaded`, yang pertama memuat `chat-quota.ts`, 924 ms; seluruh berkas 1,86 detik.
- **Di bawah beban (dua `npm test` penuh bersamaan), berkas lama:** test yang sama 3252 ms dan 3047 ms. Saat run yang gagal, angkanya 6054 ms.

### Perbaikan

Hanya `web/tests/limits-constants.test.ts`:

- `lib/server/firebase.ts` dan `sharp` diganti tiruan lewat `vi.mock`, yang melempar error bila dipanggil;
- impor dinamis diganti peta pemuat dengan path statis, sehingga peringatan Vite hilang dan tiruan berlaku;
- satu test baru menegaskan peta itu memuat tepat modul di daftar.

Modul dengan konstantanya tetap modul sungguhan. Batas waktu tidak diubah.

### Hasil

- **Berkas test itu saja:** test `CHAT_VISITOR_DAILY_LIMIT … loaded` 19 ms, dan seluruh berkas 0,84 detik (22 test).
- **Di bawah beban yang sama:**
  - test itu 47 ms dan 126 ms;
  - impor terlama tinggal `lib/schemas/chat.ts` (memuat `zod` pertama kali), 465 ms dan 545 ms;
  - kedua run 713 test lulus.
- **Percobaan negatif (el):**
  - nilai `CHAT_VISITOR_DAILY_LIMIT` di daftar test diubah menjadi 21, dan dua test gagal: "… is the number 21 in the source" dan "CHAT_VISITOR_DAILY_LIMIT has the same value when its module is loaded";
  - jadi nilai tetap dibaca dari modul sungguhan;
  - salinan dikembalikan, SHA-256 sama.
- **Gerbang:** `npm run lint` dan `npx tsc --noEmit` bersih; `npm run test:all` lulus (unit 43 berkas, 713 test; emulator 31 berkas, 500 test).

## Skrip admin membaca `web/.env.local` (23 November 2026)

Permintaan pemilik repo, 23 November 2026. Rincian **[turunan]** T67 di `design.md`; baris "Skrip admin membaca `web/.env.local`" di `docs/keputusan.md`. PC, Windows 11, Node.js 24.11.1, tsx 4.23.15.

### Pemeriksaan lebih dulu

Spike di scratchpad, dengan skrip kecil yang mencetak beberapa variabel dan berkas env buatan:

- **Diteruskan.** `tsx --env-file-if-exists=<berkas>` meneruskan opsi itu ke Node. Nilai dari berkas sampai ke skrip, termasuk nilai berspasi dan nilai kosong.
- **Terminal didahulukan.** Variabel yang sudah ada di environment menang atas isi berkas, juga bila isinya teks kosong.
- **Berkas tidak ada.**
  - Tidak menimbulkan error, tetapi Node mencetak "<path> not found. Continuing without it." ke stderr: tiga kali lewat `tsx ...`, sekali lewat `node --env-file-if-exists=... --conditions=react-server --import tsx ...`.
  - Ini berbeda dari asumsi rencana, jadi dilaporkan dulu.
  - Pemilik repo memilih bentuk `node --import tsx` untuk `create-admin`, `seed-sample-room`, dan kelak `migrate-facilities`, dengan test bahwa pemberitahuan itu muncul paling banyak sekali dan tidak memuat nilai variabel.
- **Skrip sungguhan.** `create-admin` dengan kedua bentuk, `web/.env.example` sebagai berkas env, dan tanpa jawaban: tujuan emulator tercetak, lalu skrip berhenti dengan "Email tidak berformat sah", tanpa panggilan apa pun.

### Berkas

- `web/package.json`: `create-admin` dan `seed-sample-room` menjadi `node --env-file-if-exists=.env.local --conditions=react-server --import tsx scripts/<nama>.ts`.
- `web/scripts/create-admin.ts` dan `seed-sample-room.ts`: komentar kepala saja. Pengaman tidak berubah.
- `web/tests/emulator/script-command.ts` (baru): argumen skrip diambil dari `package.json`, dengan `.env.local` diganti berkas pilihan test. Bawaannya berkas kosong di folder sementara, sehingga `web/.env.local` mesin ini tidak pernah terbaca test.
- `web/tests/emulator/create-admin.test.ts`:
  - enam test baru:
    - semua nilai dari berkas;
    - terminal didahulukan;
    - tujuan non-`demo-` dari terminal tetap ditolak;
    - `GOOGLE_APPLICATION_CREDENTIALS` dari berkas ditolak tanpa nilainya;
    - jawaban "tidak";
    - berkas tidak ada, dengan pemberitahuan paling banyak sekali dan tanpa nilai;
  - test "is the npm script ..." memeriksa string baru.
- `web/tests/emulator/seed-sample-room.test.ts`: lima test baru dengan pola yang sama, dan test perintah npm.
- `web/tests/config.test.ts`: `util.parseEnv` membaca `web/.env.example` sama dengan pembaca README.
- `web/e2e/sample-room.spec.ts`: skrip dijalankan dengan argumen `package.json` dan berkas env kosong.
- Dokumen:
  - `README.md` bagian 3 dan 6;
  - `design.md` spec 1: "Skrip akun pengelola", T63, dan T67 baru;
  - `docs/keputusan.md`.

### Pemeriksaan nyata ke emulator

Emulator `demo-kost-umik-susi` dijalankan dari akar repo, di terminal tanpa variabel aplikasi. Email uji `pengelola@example.test`, jawaban `ya`:

1. **`npm --prefix web run create-admin` dari akar repo, tanpa `web/.env.local`:** satu baris ".env.local not found. Continuing without it.", lalu "Variabel wajib belum diisi: ...", kode 1.
2. **Perintah yang sama, dengan `web/.env.local` disalin dari `web/.env.example`:** "Menulis ke emulator Authentication 127.0.0.1:9099, proyek demo-kost-umik-susi.", akun dibuat, claim dipasang, "Selesai.", kode 0.
3. **Sama, ditambah `GOOGLE_CLOUD_PROJECT=kost-sungguhan` di terminal:** "... GOOGLE_CLOUD_PROJECT (kost-sungguhan) tidak berawalan demo-. Tidak ada yang diubah.", kode 1.
4. **`npm run create-admin` dari `web`:** "Akun sudah ada; tidak dibuat akun kedua.", kode 0.

Sesudahnya `web/.env.local` dihapus lagi (sebelumnya memang tidak ada), akun emulator dibersihkan, dan emulator dihentikan.

### Percobaan negatif (em)

- `web/package.json` disalin ke scratchpad, lalu opsi `--env-file-if-exists=.env.local` dihapus dari `create-admin`.
- Test emulator `create-admin.test.ts` dijalankan: 4 gagal, 15 lulus. Yang gagal:
  - "takes every value from the file when the terminal has none";
  - "refuses a real project when GOOGLE_APPLICATION_CREDENTIALS comes from the file, without printing its value (10.12)";
  - "changes nothing from the file when the answer is not 'ya' (10.6)";
  - "is the npm script, run through tsx with the react-server condition".
- Berkas dikembalikan, SHA-256 sama.

### Catatan

Pesan penolakan T66 masih berbunyi "Kosongkan variabel itu di terminal ini". Bila nilainya datang dari `web/.env.local`, yang perlu dikosongkan adalah baris di berkas itu. Pesan tidak diubah, karena teksnya bagian T66 yang sudah diterima. Sudah diubah atas keputusan pemilik repo; lihat "Pesan penolakan berkas kunci menyebut `web/.env.local`" di bawah.

### Hasil

- `npm run lint` dan `npx tsc --noEmit` bersih.
- `npm run test:all` lulus: unit 43 berkas, 714 test; emulator 31 berkas, 512 test.
- `npm run test:e2e` lulus: 77 test.
- Tanpa perintah ke proyek sungguhan.

## Pesan penolakan berkas kunci menyebut `web/.env.local` (23 November 2026)

Keputusan pemilik repo: nilai `GOOGLE_APPLICATION_CREDENTIALS` bisa datang dari terminal atau dari `web/.env.local` (T67), jadi pesan T66 meminta pengelola mengosongkannya di keduanya. Pesannya tetap hanya menyebut nama variabel. PC, Node.js 24.11.1.

### Yang diubah

- `web/scripts/key-file-guard.ts`: `KEY_FILE_REFUSAL` kini berbunyi "… Kosongkan variabel itu di terminal dan di web/.env.local, lalu jalankan lagi. Tidak ada yang diubah." Komentar kepala menyebut ketiga skrip yang memakainya.
- `web/tests/key-file-guard.test.ts`: test baru "asks to empty the variable in the terminal and in web/.env.local, where the npm scripts read it (T66, T67)".
- `web/tests/emulator/migrate-facilities.test.ts`: test baru "refuses a real project when GOOGLE_APPLICATION_CREDENTIALS comes from the file, without printing its value (10.12, T66)". `create-admin` dan `seed-sample-room` sudah punya kasus yang sama, dengan pemeriksaan `KEY_FILE_REFUSAL` yang ikut berubah teksnya.
- Design `project-foundation` T66 dan T67, dan baris baru di `docs/keputusan.md`.

### Percobaan negatif

`key-file-guard.ts` disalin ke scratchpad, lalu teks lama "Kosongkan variabel itu di terminal ini" dikembalikan. Test unit baru gagal (1 gagal, 2 lulus). Berkas dikembalikan dari salinan, dan SHA-256 sama.

### Hasil

- `npm run lint` dan `npx tsc --noEmit` bersih.
- `npm run test:all` lulus: unit 47 berkas, 813 test; emulator 37 berkas, 634 test.
- `npm run test:e2e` tidak dijalankan, karena tidak ada kode aplikasi yang berubah.
- Tanpa perintah ke proyek sungguhan.

## Lingkungan kerja (dipindah dari `docs/STATUS.md`, 21 November 2026)

Dipindah saat `docs/STATUS.md` dipangkas menjadi sekitar 80 baris.

- PC (sejak 21 November 2026): 32 GB; Node.js 24.16.0 dan npm 11.13.0 sejak
  23 November 2026, sama dengan image (sebelumnya 24.11.1 dan npm 11.6.2, di
  bawah syarat Node.js >= 24.12.0 paket `@firebase/*`); OpenJDK 21.0.13.1; firebase CLI
  15.36.0 tanpa login; Chromium Playwright 159.0.8154.6; Google Cloud SDK
  568.0.0; Python 3.12.10 lewat `py -3.12`. Claude Code dijalankan di luar
  Kiro, karena Kiro yang dibuka sebelum JDK dipasang membawa PATH lama.
  `npm run test:all` sekitar 2,2 menit.
- Laptop: 8 GB, jadi uji emulator butuh memori; Modern Standby menggagalkan
  test batas waktu. Python 3.12 belum ada (3.8 dan 3.11; dibutuhkan mulai
  task 50). Node.js 24.16.0, npm 11.13.0, OpenJDK 21.0.13, firebase CLI
  15.36.0, Google Cloud SDK 594.0.0 (Git Bash: `gcloud.cmd`); login gcloud,
  firebase CLI, dan ADC ada. `npm run test:all` 4,3 sampai 4,7 menit.
- Docker tidak dipasang (keputusan pemilik repo); image dibangun Cloud Build.
  Uji panjang berjalan di latar belakang dengan penahan bangun
  (`SetThreadExecutionState`), tanpa mengubah pengaturan daya.
- `kost-web` dibiarkan berjalan sejak task 23: revisi `kost-web-00001-kl2`,
  paling banyak 2 instans, kamar `CONTOH-01` berlabel simulasi.
- Ditinjau nanti (dari STATUS): ESLint 10; `npm audit` dev (runtime 0);
  susunan kata pratinjau task 23; peringatan pendengar
  `@google-cloud/storage`; kirim atau tidaknya draf laporan Storage; durasi
  `create-admin` dan `seed-sample-room`. Node.js di PC sudah diperbarui ke
  24.16.0 oleh pemilik repo (23 November 2026; alasannya crash libuv
  0xC0000409 saat `create-admin` keluar di deploy pratinjau); crash itu
  diamati di setiap run ("Catatan crash worker per `npm run test:all`",
  subbagian Node.js 24.16.0).

### Dipindah dari `docs/STATUS.md`, 22 November 2026

Dipindah saat `docs/STATUS.md` dipangkas lagi ke sekitar 80 baris. Isinya
tidak diubah.

- Dibawa ke tasks spec `gcp-deployment`: batasi instans `kost-ml` (T7); ukur
  cold start `kost-ml` dan durasi Gemini (T14); pantau memori `kost-web`;
  periksa ulang penguraian multipart di Node.js 24.16.0 (image); perilaku
  lapisan depan Cloud Run terhadap body besar dan 413 dengan
  `Connection: close` di browser HP.
- Laptop masih di `wip/task-38` (sudah dihapus di origin): sebelum dipakai,
  `git switch main`, `git pull`, `git fetch --prune`. Branch lokal itu
  dihapus pemilik repo (`-d` bisa menolak karena squash; isinya sama dengan
  94fc7da).
- Crash worker 0xC0000409 (`tests/photos.test.ts`, task 42): tidak
  diselidiki; tiap `test:all` dicatat di "Catatan crash worker per
  `npm run test:all`"; bila muncul lagi, laporkan dan tanya dulu.
- Selesai 22 November 2026: perbaikan test chat-quota ("Penyelidikan
  kegagalan chat-quota"), T54 (ABORTED dan RESOURCE_EXHAUSTED menjadi 503),
  T53 (objek foto dibiarkan bila penulisan entri tidak pasti; 11.14 diubah).

### Dipindah dari `docs/STATUS.md`, 22 November 2026 (sesudah task 52)

Dipindah saat `docs/STATUS.md` dipangkas dari 91 baris ke sekitar 80 baris,
atas permintaan pemilik repo. Isinya tidak diubah.

- Stack `web` lengkap: Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3; output
  standalone, `cacheComponents` dan `partialPrefetching` aktif. Tailwind CSS
  4.3.5, Zod 4.6.7, `firebase-admin` 14.5.1 (gRPC, tanpa `preferRest`),
  `sharp` 0.35.5. Uji: Vitest 5.1.0, Playwright 1.65.1 (Chromium), `tsx`
  4.23.15, ESLint 9.39.5, emulator `demo-kost-umik-susi`.
- Stack `ml` lengkap: `requirements.txt` berisi fastapi 0.165.0, uvicorn
  0.54.0, pydantic 2.14.4 dan turunannya; `requirements-dev.txt` menambah
  pytest 9.2.0 dan httpx 0.28.1; semua paket dipin `==`.
- Hasil uji `web` terakhir (task 49, PC, Node.js 24.11.1): unit 604, emulator
  496, `test:all` 3,8 menit, e2e 37. Crash 0xC0000409: 1 dari 15 `test:all`
  sejak task 41 (task 42).
- PC: 32 GB, Node.js 24.11.1, JDK 21, firebase CLI tanpa login, Python
  3.12.10 lewat `py -3.12` (`python` di PC adalah 3.14). Claude Code
  dijalankan di luar Kiro.
- Laptop: 8 GB dan Modern Standby membuat test emulator rawan gagal; Python
  3.12 belum ada. Masih di branch lama; langkah sebelum dipakai ada di atas.
- Ditinjau nanti (`ml`, pemilik repo 22 November 2026): starlette 1.10.0
  memperingatkan bahwa `httpx` untuk `TestClient` sudah usang dan
  menyarankan `httpx2`. Paket tidak diganti sekarang. Sebelum diganti, paket
  pengganti dicek dulu di PyPI: nama, pemelihara, versi, dan kecocokan dengan
  Python 3.12.

## Riwayat sesi (dipindah dari `docs/STATUS.md`, 18 November 2026)

Dipindah utuh atas keputusan pemilik repo pada 18 November 2026, ketika `docs/STATUS.md` diringkas menjadi sekitar 80 baris. Isinya tidak diubah; hanya judul bagian diturunkan satu tingkat. Mulai tanggal itu, `docs/STATUS.md` hanya diperbarui di bagian yang berubah, dan riwayat sesi baru ditulis di berkas ini.

### Pekerjaan terakhir dan langkah berikutnya (isi `STATUS.md` setelah task 19)

Sesi 18 November 2026, bagian keempat: keputusan pemilik repo setelah task 15, lalu task 16 sampai 19. Tidak ada perintah gcloud atau firebase ke proyek sungguhan; emulator hanya dengan `demo-kost-umik-susi`. Rincian di `docs/testing/project-foundation.md`.

| Commit | Isi | `npm run test:all` |
| --- | --- | --- |
| `545077d` | Keputusan: empat rincian [turunan] diterima, kriteria 5.9 (batas waktu Storage, T21), `sharp` dependensi langsung, dan dua butir `CLAUDE.md` bagian 2 (teks multi-baris lewat Edit/Write; balas dalam bahasa Indonesia). | Unit 235 (dokumen saja) |
| `609f1cc` | Batas waktu Storage: `withDeadline` bersama di `deadline.ts`; baca 10 detik, tulis 30 detik, `UPSTREAM_ERROR`. Di emulator: buka 10,0 detik, simpan dan hapus 30,0 detik, port tertutup 10,0 detik. | Lulus: unit 246, emulator 166 |
| `087b7f6` | `sharp` 0.35.5 sebagai dependensi langsung; satu salinan di `node_modules`. | Lulus: unit 246, emulator 166 |
| `3202a33` | Task 16: `processPhoto` (orientasi, EXIF dan GPS dibuang, tiga turunan, di memori). | Lulus: unit 259, emulator 166 |
| `72b2276` | Task 17: route `/foto/...` untuk kamar publik; 404 seragam, 503, 502. | Lulus: unit 259, emulator 179 |
| `d08865f` | Task 18: halaman `/kamar/{code}` minimal, `not-found`, `error`, `global-error`, `loadPublicRoom`. | Lulus: unit 264, emulator 179 |
| `cfb22a9` | Task 19: `generateMetadata`, `opengraph-image`, `robots.ts`. | Lulus: unit 273, emulator 179 |

Yang perlu diketahui:

- **Terbukti pada build standalone di laptop** (skrip pemeriksaan terhadap emulator, dua user agent):
  - `generateMetadata` dengan `cacheComponents` berjalan tanpa error.
  - Untuk user agent WhatsApp (ada di daftar bot bawaan Next.js 16.4.6), judul, deskripsi, dan `og:*` ada di `<head>`, dan kamar yang tidak ada dijawab 404 dengan `noindex`.
  - Untuk browser, metadata di-stream ke `<body>`. Halaman tidak ditemukan berstatus 200 + `noindex` dan tampil setelah JavaScript berjalan (sesuai dok Next.js).
  - Perayap WhatsApp sungguhan tetap di task 23.
- **Temuan yang mengubah rencana:**
  - Next.js menjalankan pembacaan Firestore saat prerender URL dan menolak ID acak klien Firestore (`blocking-prerender-random`). `loadPublicRoom` kini memanggil `connection()` lebih dulu.
  - Di Windows, `.next/standalone` hanya berisi `sharp-win32-x64-0.35.5.node` tanpa DLL libvips, sehingga `sharp` gagal dimuat dan route foto menjawab 500. Route foto kini tidak memuat `sharp` (`photo-files.ts`). Untuk image Linux **[belum terverifikasi]**; diperiksa di task 22.
  - `load-room.ts` dipindah ke `lib/server/room-page.ts`, karena test 1.2 melarang modul lain di `web/app`.
- **Temuan yang belum diperbaiki:** `og:image` di `/` dan di halaman tidak ditemukan menunjuk `http://localhost:<port>/opengraph-image`, karena `metadataBase` belum di-set. Halaman kamar publik tidak terkena. Perlu keputusan bersama spec `public-catalog` (`design.md` "Risks").
- **Percobaan yang gagal atau tidak sah**, dicatat apa adanya:
  - test Storage tak terjangkau pertama salah sasaran (klien memakai `STORAGE_EMULATOR_HOST` mendahului `apiEndpoint`);
  - percobaan negatif task 17 pertama tidak menggagalkan test apa pun, sehingga satu test ditambah;
  - pola `'use cache'` saya sempat menangkap komentar.
- **Insiden git:** saat membandingkan `npm audit`, `git stash` lalu `git stash pop` meninggalkan index kosong, sedangkan berkas di disk utuh. Diperbaiki dengan `git reset` tanpa `--hard`. Penyebabnya **[belum terverifikasi]**.
- **`npm audit`:** 21 kerentanan tinggi, semuanya di alat pengembangan (`vite`, `vitest`, `picomatch`, `tinyglobby`, `typescript-eslint`); `--omit=dev`: 0. Tidak diperbaiki.
- **Rincian baru bertanda [turunan]:**
  - `Cache-Control` foto publik `public, max-age=31536000, immutable`;
  - route foto hanya melayani kode dalam bentuk yang disimpan;
  - foto terdaftar tanpa objek dijawab 404;
  - berkas rusak bertanda JPEG ditolak `UNSUPPORTED_MEDIA_TYPE`;
  - wording judul, deskripsi, dan label simulasi (halaman dan pratinjau).
- **Berikutnya:** task 20 (Playwright pada layar 360 px). Playwright belum terpasang di `web`; pemasangannya menambah dependensi dan mengunduh browser, jadi perlu diminta.

Sesi 18 November 2026, bagian ketiga: task 12 sampai 15, satu commit per task.
Tidak ada perintah gcloud atau firebase ke proyek sungguhan; emulator hanya
dengan `demo-kost-umik-susi`. Rincian tiap task ada di
`docs/testing/project-foundation.md`.

| Task | Commit | Isi | `npm run test:all` |
| --- | --- | --- | --- |
| 12 | `70af7e0` | `updateRoom`: transaksi di dalam `firestoreWrite`; aturan harga untuk `verified`; `NOT_FOUND` tanpa membuat dokumen; `statusUpdatedAt` tidak disentuh. Ke port tertutup gagal `SERVICE_UNAVAILABLE` setelah 15,0 detik. | Lulus: unit 227, emulator 143 |
| 13 | `d320776` | `getPublicRoom` dan `listPublicRooms` dari daftar izin, tanpa `createRequestId`. Ke port tertutup gagal setelah 10,0 detik. | Lulus: unit 227, emulator 155 |
| 14 | `c61cdda` | `site.ts`: `KOST_NAME` sebagai konstanta; `getSiteInfo` dari config. | Lulus: unit 233, emulator 155 |
| 15 | `ee16499` | `storage.ts`: simpan, hapus, buka aliran baca; `getAdminStorage` di `firebase.ts`. | Lulus: unit 235, emulator 162 |

Yang perlu diketahui:

- **Percobaan yang gagal atau tidak sah**, dicatat apa adanya:
  - Task 12, jalan pertama: test statis 6.21 dari task 11 menolak `transaction.get` dan `transaction.update`, karena keduanya lebih dari 80 karakter dari `firestoreWrite(`. Test itu disesuaikan: panggilan pada `transaction` hanya diterima di dalam `runTransaction(`, yang sendiri wajib dibungkus.
  - Task 12, jalan kedua: harapan test saya terlalu sempit terhadap pesan skema task 10. Skemanya tidak diubah.
  - Task 15: satu jalan tidak sah, karena perintah shell saya meninggalkan salinan test yang rusak.
  - Saat menulis berkas ini, satu perintah `node -e` saya gagal karena backtick di dalamnya dijalankan bash sebagai substitusi perintah. Akibatnya `npm run test:all` sempat jalan di root repo dan gagal karena tidak ada `package.json`; potongan lain tidak dikenal sebagai perintah. Tidak ada berkas yang berubah (`git status` bersih), dan berkas ini lalu ditulis dengan alat Edit.
- **Rincian baru bertanda [turunan]:**
  - `statusUpdatedAt` publik berupa string ISO 8601 UTC, dan daftar publik diurutkan menurut kode (`design.md`, "Bentuk publik kamar");
  - titik peta hanya terisi bila kedua koordinat ada;
  - menghapus objek Storage yang sudah tidak ada bukan error.
- **Terbukti:** emulator Storage menerima bucket `demo-kost-umik-susi-photos`, dan objek tersimpan di emulator (dibaca lewat JSON API emulator).
- **Belum ada:** batas waktu sendiri untuk panggilan Storage. Requirements tidak memintanya; 6.21 hanya untuk Firestore. Bila unggah atau route foto (task 16 dan 17) membutuhkannya, perlu diputuskan lebih dulu.
- **Peringatan Vite `configLoader: native`** tetap muncul dan tidak diperbaiki (keputusan task 11).
- **Berikutnya:** task 16 (modul `photos`) memakai `sharp`. `sharp` 0.35.5 sudah ada di `web/node_modules`, tetapi hanya sebagai dependensi Next.js 16.4.6 (`npm ls sharp`), belum sebagai dependensi langsung di `web/package.json`. Menjadikannya dependensi langsung menambah baris di `package.json`, jadi perlu diminta. Di container, `sharp` dipasang saat build (`CLAUDE.md` bagian 4).

Sesi 18 November 2026, bagian kedua: setup Google Cloud lewat
`docs/setup-gcp.md`, dimulai dari langkah setelah billing. ID proyek, nomor
proyek, nama bucket, ID akun billing, App ID, dan dua nilai Firebase tidak
ditulis di repo (`setup-gcp.md` langkah 1); semuanya ada di percakapan sesi ini.

1. **Aturan baru**, commit `5ae04f9`. Claude boleh menjalankan perintah gcloud
   dan firebase di proyek sungguhan dengan pengaman berikut (`CLAUDE.md`
   bagian 12, `docs/keputusan.md`):
   - `.claude/settings.json` memuat aturan deny `Bash(...)` dan
     `PowerShell(...)` untuk perintah yang menghapus, perintah billing yang
     mengubah, IAM tingkat proyek, dan pembuatan kunci service account;
   - Claude berhenti sebelum `firestore databases create` dan
     `storage buckets create`;
   - Claude berhenti bila ada perintah yang gagal.

   Bukti bahwa deny berlaku: lima perintah `--help` yang cocok dengan pola
   ditolak, empat lewat PowerShell dan satu lewat Bash. Semua subperintah
   `gcloud billing` yang mengubah (`link`, `unlink`, `create`, `update`,
   `delete`, `*-iam-policy*`) tercakup. Deny juga menolak satu perintah baca
   yang teksnya memuat `deleteProtectionState` di `--format`; perintah itu
   diganti `describe` tanpa `--format`.
2. **Hasil per prasyarat:**

   | Prasyarat | Hasil | Bukti |
   | --- | --- | --- |
   | P1 proyek | Siap | `projects describe`: `ACTIVE`, nomor cocok. `gcloud config set project` dijalankan; sebelumnya `(unset)`. |
   | P2 billing | Siap (disiapkan pemilik repo) | `billing projects describe`: `billingEnabled: true`. Nama field yang sebelumnya [belum terverifikasi] terbukti. |
   | P3 budget alert | Siap (disiapkan pemilik repo) | `billing budgets list`: IDR 100.000 per bulan, hanya untuk proyek ini, ambang 50, 90, dan 100 persen. Namanya `budget-umik-susi`, bukan `kost-umik-susi` seperti contoh di berkas. Percobaan pertama "Listed 0 items"; budget terlihat setelah pemilik repo memeriksa konsol. |
   | P4 Firestore | Siap | `databases create --location=asia-southeast2`. `describe`: `locationId: asia-southeast2`, `type: FIRESTORE_NATIVE`; nama field terbukti. Perlindungan hapus dinyalakan pemilik repo dengan `--delete-protection`, karena teks perintahnya kena pola deny `gcloud *delete*`. `describe` sesudahnya: `deleteProtectionState: DELETE_PROTECTION_ENABLED`. |
   | P5 login dan ADC | Siap | gcloud dan firebase CLI memakai akun yang sama. ADC dibuat pemilik repo; panjang token 253, dan token tidak dicetak. `quota_project_id` sudah proyek ini. |
   | Q1 API | Siap | `services enable` dengan tujuh nama; ketujuhnya ada di `services list --enabled`. Nama layanan yang [belum terverifikasi] terbukti. |
   | Q2 bucket foto | Siap | `describe`: `ASIA-SOUTHEAST2`, `uniform_bucket_level_access: true`, `public_access_prevention: enforced`, soft delete 7 hari (bawaan). |
   | Q3 `kost-web` | Siap | Service account dibuat. Binding `roles/datastore.user` tingkat proyek dijalankan pemilik repo, karena kena pola deny. `roles/storage.objectUser` dipasang di bucket. `keys list --managed-by=user`: 0 kunci. |
   | Q4 nilai Firebase | Siap | `projects:addfirebase` dilewati, karena Firebase sudah ditambahkan pemilik repo. `apps:create WEB "kost-web"` dijalankan satu kali. `apps:list` memuat satu aplikasi web, dan `apps:sdkconfig` memuat `apiKey` dan `authDomain`. |
   | Q5 foto contoh | Belum | Disiapkan pemilik repo. |
   | Q6 HP dengan WhatsApp | Belum | Disiapkan pemilik repo. |
3. **Yang gagal atau menyimpang di tengah jalan**, dicatat apa adanya:
   - `firebase projects:list` pertama kali menjawab "No projects found." Pemilik
     repo lalu menambahkan Firebase ke proyek, dan pemeriksaan awal diulang dari
     awal.
   - Perintah gcloud yang dijalankan pemilik repo dengan `!` di Claude Code
     berjalan di Git Bash. Skrip Bash gcloud memanggil pintasan `python3` dari
     WindowsApps dan gagal dengan "Permission denied". Solusinya
     `gcloud.cmd ...`.
   - firebase CLI 15.36.0 keluar dengan kode 9 setelah mencetak hasil
     `apps:list` dan `apps:sdkconfig`, karena
     `Assertion failed: !(handle->flags & UV_HANDLE_CLOSING), file src\win\async.c, line 94`.
     Hasilnya tetap tercetak lengkap; penyebabnya **[belum terverifikasi]**.
     `apps:create` keluar normal.
4. **Aturan tambahan pemilik repo**, ikut commit penutup:
   - setiap deploy Cloud Run memakai `--service-account` `kost-web` atau
     `kost-ml`, tidak pernah service account compute bawaan (`CLAUDE.md`
     bagian 11, `docs/keputusan.md`);
   - EXIF, termasuk lokasi GPS, dibuang sebelum foto disimpan ke bucket, juga
     untuk skrip kamar contoh: requirement 11.10, `design.md` bagian unggah
     foto dan P8, serta task 16 dan 21. Tidak ada kode yang berubah.

5. **Rules Firestore dipasang lebih awal.** Pemilik repo mendapati bahwa rules
   Firestore di proyek sungguhan terbuka. Dengan persetujuan eksplisitnya,
   `firestore.rules` (tolak semua akses klien) dipasang lewat
   `firebase deploy --only firestore:rules --project <ID proyek>`. Hanya rules
   Firestore yang terpasang: rules Storage, indexes, dan yang lain tidak ikut.
   Keluarannya memuat "rules file firestore.rules compiled successfully",
   "released rules firestore.rules to cloud.firestore", dan "Deploy complete!".
   Kode keluarnya 0, tanpa assertion. firebase CLI hanya memeriksa
   `firestore.googleapis.com`, yang sudah menyala, jadi tidak ada API baru
   yang diaktifkan. Pemeriksaan di konsol (tab Rules Firestore) belum
   dilakukan Claude.

Yang tidak disentuh: rules Storage (bucket tidak ditautkan ke Firebase
Storage), deploy Cloud Run, akun pengelola, `kost-ml`, dan `run.invoker`.
Task 23 langkah c tetap memeriksa rules Firestore lagi sebelum kamar contoh
ditulis, dan kotaknya belum dicentang.

Sesi 18 November 2026, bagian pertama: keputusan pemilik repo untuk 6.18, lalu task 11. Tiga
commit dan berkas ini:

1. `233d416` (dokumen dulu): `requirements.md` (6.1, 6.4, 6.5, 6.18 diubah;
   6.21 sampai 6.24 dan 7.12 baru; bagian "Perubahan 18 November 2026"),
   `design.md` (modul `firestore-call`, field `createRequestId`, T20, catatan
   risiko bahwa panggilan yang dihentikan bisa tetap diproses pustaka di latar
   belakang), `docs/keputusan.md`, dan deskripsi task 11, 12, 13, dan 21.
2. `1664dd8`, **task 11**:
   - `web/lib/server/firestore-call.ts`: baca 10 detik, tulis 15 detik
     **[turunan]** T20, disetel ulang setelah pengukuran di Cloud Run;
     pengaturan percobaan ulang pustaka tidak diubah.
   - `createRoom` memakai `requestId` UUID versi 4 yang disimpan sebagai
     `createRequestId`; simpan ulang dengan ID sama dijawab berhasil.
   - `npm run test:all` lulus: unit 227 test, emulator 129 test.
     `firestoreRead` dan `createRoom` ke port tertutup gagal
     `SERVICE_UNAVAILABLE` setelah 10,0 dan 15,0 detik.
   - Dua percobaan tidak sah ikut dicatat, lalu diulang: satu jalan
     `test:all` saat laptop masuk standby (durasi terukur 7178 detik), dan
     satu percobaan negatif yang salah sintaks.
3. Berkas ini.

- **Peringatan Vite `configLoader: native` tidak diperbaiki.** Perbaikannya butuh
  dua pengaturan (`allowImportingTsExtensions` di `tsconfig.json` dan
  `"type": "module"` di `web/package.json`). Satu-satunya pengaturan tunggal,
  `VITE_CONFIG_NATIVE_IGNORE_WARNING`, hanya menyembunyikan peringatan.
  Rinciannya di catatan uji task 11.
- **Untuk spec `room-management`:** form tambah kamar wajib membuat satu UUID
  versi 4 saat dibuka dan mengirimnya sebagai `requestId` setiap kali disimpan
  (6.24).
- **Laptop masuk standby saat test panjang berjalan.** Test durasi di
  `rooms-unreachable.test.ts` gagal bila itu terjadi; jalankan ulang.

Sisa task sebelum task 23: 11 task (12 sampai 22).

Sesi 17 November 2026, bagian keenam (task 11 di bawah ini sudah diselesaikan
pada 18 November): diminta mengerjakan paling banyak empat
task berikutnya (9 sampai 12). Task 9 dan 10 selesai; task 11 tertahan; task
12 tidak dimulai. Tiga commit: task 9, task 10, dan berkas ini bersama
catatan task 11.

- **Task 9** (`a9c8dec`): `web/lib/server/firebase.ts` dengan Application
  Default Credentials; test emulator berjalan satu berkas per giliran,
  mengosongkan Firestore dan Authentication di antara test, dan berjalan tanpa
  kredensial Google (`METADATA_SERVER_DETECTION=none` di proses test).
  `npm run test:all` lulus: unit 117, emulator 108. Lint pertama gagal karena
  nama helper test mirip React Hook; sudah diperbaiki.
- **Task 10** (`971e5fe`): `web/lib/schemas/room.ts` dan
  `web/lib/schemas/errors.ts`. 82 test skema lulus pada percobaan pertama;
  `npm run test:all` lulus: unit 199, emulator 108. Rincian baru **[turunan]**
  T19 di `design.md` (batas panjang, field tak dikenal ditolak, kolom `input`).
- **Task 11 tertahan, belum dicentang dan belum di-commit.** `createRoom` dan
  12 test emulatornya lulus, termasuk kode duplikat dan 10 permintaan
  bersamaan. Kriteria 6.18 gagal: saat Firestore tidak terjangkau, klien
  Firestore mencoba ulang `Commit` sampai 10 menit (bawaan
  `total_timeout_millis` 600000), dan `get` baru ditolak setelah 45 detik.
  Catatan 11-1 sampai 11-m3 di `docs/testing/project-foundation.md`. Empat
  berkas di pohon kerja laptop ini belum di-commit: `web/lib/server/errors.ts`,
  `web/lib/server/rooms.ts`, `web/tests/emulator/rooms-create.test.ts`, dan
  `web/tests/emulator/rooms-unreachable.test.ts`. Selama berkas itu ada,
  `npm run test:all` gagal di `rooms-unreachable.test.ts`.
- **Keputusan yang dibutuhkan untuk melanjutkan task 11:** batas waktu
  panggilan Firestore (berapa detik, dan caranya: mengubah pengaturan percobaan
  ulang klien Firestore, atau membungkus panggilan dengan batas waktu di
  repository). Hal yang perlu ditimbang: `create()` yang dihentikan karena
  batas waktu mungkin tetap tertulis belakangan, sehingga percobaan ulang oleh
  pengelola bisa mendapat `DUPLICATE_ROOM_CODE`. Setelah diputuskan,
  `requirements.md` dan `design.md` diperbarui dulu, baru kode.
- `npm audit --omit=dev`: 0 temuan setelah `firebase-admin` dan `zod`
  dipasang. 5 temuan `@grpc/grpc-js` tetap di dependensi pengembangan
  `firebase`.
- Peringatan Vite `configLoader: native` muncul di setiap jalan Vitest sejak
  task 8; tidak memengaruhi hasil, belum diubah.

Sesi sebelumnya, bagian kelima: task 8. Java 21.0.13 dan firebase CLI
15.36.0 kini terpasang dan berjalan. Dua commit: task 8 dan berkas ini.

- `firebase.json`, `.firebaserc`, `firestore.rules`, dan `storage.rules` di
  akar repo. Log emulator diabaikan git.
- Test emulator dipisah sesuai keputusan pemilik repo; aturan centang setelah
  `npm run test:all` dicatat di `CLAUDE.md` bagian 2, `docs/keputusan.md`,
  `requirements.md` 21.3, `design.md`, dan `tasks.md`. Daftar perintah di
  `CLAUDE.md` bagian 4 ikut diperbarui.
- Hasil (catatan 8-1 sampai 8-c di `docs/testing/project-foundation.md`):
  `firebase emulators:start` menjalankan ketiga emulator; `npm run test:all`
  kode keluar 0 (unit 7 berkas, 114 test; emulator 1 berkas, 98 test); lint
  dan build kode keluar 0. Rules yang sengaja dibuat longgar membuat test
  gagal; konfigurasi emulator tanpa emulator gagal dengan pesan jelas; test
  unit yang gagal menghentikan `test:all` sebelum emulator dinyalakan.
- Dua percobaan gagal ikut dicatat: percobaan rules longgar pertama tidak sah
  karena PowerShell menulis BOM, dan build pertama gagal di pemeriksaan jenis
  test (sudah diperbaiki lewat `web/vitest.shared.ts`).

Sesi sebelumnya, bagian keempat. Pekerjaannya terputus satu kali karena
batas pemakaian, lalu dilanjutkan. Tujuh commit:

1. Kontrak v0.5 disetujui pemilik repo; task 1 dicentang. Keputusan ESLint
   9.39.5 (dan TypeScript 6.0.3) dicatat di `docs/keputusan.md` dengan
   alasannya, ditandai untuk ditinjau saat konfigurasi lint Next.js mendukung
   ESLint 10.
2. `partialPrefetching: true`. Peringatannya tidak muncul lagi di build dan
   dev.
3. Task 4: aturan lint batas impor dan test susunan folder.
4. Task 5: modul `config` dan `web/.env.example`.
5. Task 6: pemeriksaan konfigurasi saat server mulai.
6. Task 7: `GET /health`.
7. Berkas ini.

Di luar repo: telemetri Next.js dimatikan permanen di laptop ini dengan
`npx next telemetry disable`.

Hasil uji pada akhir bagian keempat (sebelum task 8), semuanya dijalankan di
laptop ini dan dicatat di `docs/testing/project-foundation.md`:

- `npm test`: 6 berkas test, 102 test lulus, kode keluar 0.
- `npm run lint`: kode keluar 0.
- `npm run build`: kode keluar 0, tanpa environment variable dan tanpa
  peringatan.
- Lint gagal dan menyebut berkasnya pada contoh pelanggaran Admin SDK (1.5).
- Build gagal saat modul `server-only` diimpor komponen klien (1.4).
- Server standalone: berhenti dengan kode keluar 1 untuk variabel wajib
  kosong dan untuk tiap variabel emulator dengan `K_SERVICE` tiruan; mulai
  dalam tiga keadaan sah lainnya. Saat berhenti, tidak ada permintaan yang
  mendapat jawaban HTTP (diukur tiga kali).
- `GET /health` di server standalone tanpa emulator: 200, body datar sesuai
  kontrak, `time` berubah tiap permintaan. `GET /healthz`: 404.
- Percobaan yang gagal juga dicatat: dua test yang keliru di task 5 (sudah
  diperbaiki), peringatan Edge Runtime di versi pertama `instrumentation.ts`
  (sudah diperbaiki), dan dua skrip pemeriksa yang tidak menghasilkan data.

Berikutnya, berurutan:

1. Task 12 (ubah data kamar dan verifikasi). Transaksinya dibungkus
   `firestoreWrite`.
2. Task 13 (fungsi baca publik), termasuk test bahwa `createRequestId` tidak
   ikut bentuk publik (7.12). Task 14 sampai 22 menyusul.
3. Temuan `npm audit` dari `@grpc/grpc-js` (dependensi pengembangan
   `firebase` 13.4.0) belum ditangani; dibahas lagi saat `firebase` menjadi
   dependensi halaman masuk.
4. Pemilik repo menjalankan `docs/setup-gcp.md`. Bisa dikerjakan kapan saja
   sebelum task 23.
5. Task 23 (uji nyata). Tidak dimulai sebelum pemilik repo mengonfirmasi P1
   sampai P5 dan Q1 sampai Q6 siap dan menyetujui deploy.

### Hal yang perlu diketahui dari task 4 sampai 7

- **`npm run dev` sekarang butuh `web/.env.local`.** Tanpa variabel wajib,
  server dev berhenti dengan kode keluar 1. Contoh isi dengan nilai palsu ada
  di catatan uji task 6. Berkas itu diabaikan git dan tidak dibuat di repo.
- **Asumsi: komponen form masuk** adalah berkas bernama `login-form.tsx` di
  bawah `web/components`. Aturan lint 1.8 memakai nama itu. Spec `admin-auth`
  bisa mengubahnya.
- **Turunan:** variabel opsional yang terisi tetapi salah bentuk
  (`ML_TIMEOUT_SECONDS`, `KOST_MAP_LAT`, `KOST_MAP_LNG`, `ML_BASE_URL`, serta
  `PUBLIC_BASE_URL` yang bukan URL) ditolak saat mulai. `version` di
  `GET /health` diambil dari `web/package.json`.
- **Pemeriksaan saat mulai ada di `web/lib/server/startup-check.ts`**, bukan
  langsung di `instrumentation.ts`, supaya Turbopack tidak memperingatkan
  pemakaian `process.exit` di runtime Edge.
- **Server sempat menerima sambungan sebelum berhenti.** Server standalone
  mencetak "Ready" dan membuka port, lalu `register()` gagal dan proses
  berhenti. Sambungan yang masuk di jeda itu diputus tanpa jawaban.
- **`Content-Type` `GET /health`** dipasang eksplisit
  `application/json; charset=utf-8`, karena `Response.json()` tidak
  menyertakan `charset` sedangkan kontrak 1.2 menuntutnya.
- **Batas aturan lint:** nama modul yang dihitung saat berjalan tidak
  tertangkap.
- **`web/AGENTS.md`** sudah dibaca; tidak ada yang bertentangan dengan
  `CLAUDE.md`. Isinya menyuruh membaca dokumentasi di
  `web/node_modules/next/dist/docs/`, dan itu yang dipakai di task 6 dan 7.

### Catatan perangkat

Menurut pemilik repo (17 November 2026): folder ini disalin dari PC pada
16 November 2026; salinan di PC dibekukan dan akan diganti dengan clone dari
GitHub. Yang bisa diperiksa di laptop ini hanya waktu folder dibuat, yaitu
16 November 2026 pukul 19.02.

### Sesi 3 Desember 2026 (serah terima dari agen Gemini/Antigravity ke Claude)

- **Analisis baca-saja:**
  - Working tree bersih di `53525f2`. Tidak ada perubahan "ada DP?" yang tertinggal dari agen sebelumnya.
  - Penjaga `repo-secrets.test.ts` 9/9 (`log-807`) dan `test_boundaries.py` 18/18 (`log-808`).
- **Bagian 1 (`f6781a2`):**
  - Tiga baris lama di `docs/keputusan.md` (dataset Mamikost, kedudukan prediksi harga, sumber dataset harga) ditandai digantikan keputusan 2 Desember 2026.
  - `STATUS.md` mencatat `CONTOH-01` `isActive: false`.
- **Bagian 2 (`e3897d5`):**
  - Penjaga baru di `ml/tests/test_boundaries.py` untuk nomor WhatsApp, nama jalan + nomor dari alamat, `KOST_MAPS_URL`, dan `KOST_MAPS_EMBED_URL` di berkas git.
  - Penjaga berjalan, bukan *skip* (`log-809`, 20 passed); repo lulus tanpa temuan.
  - Pemeriksaan di memori dengan nilai env asli (`log-810`): semua bentuk nilai terdeteksi dan dua kasus negatif tidak terdeteksi. Hanya boolean yang dicetak, dan tidak ada nilai yang ditulis ke berkas repo.
- **Bagian 3 (`9be4000`):** revisi `kost-faq` Requirement 6. Rinciannya di `docs/testing/kost-faq.md` bagian 5.
- **Bagian 4 (`d3b4337`):** Task 24 `price-prediction` dicentang dari bukti deploy 2 Desember 2026 (`log-769`–`log-773`).
- **Deploy `kost-ml-00006-d45` dan uji live:** `log-817`–`log-820`.

### Sesi 3 Desember 2026 (lanjutan: jawaban pemilik repo)

- **Dokumen (`e914cb7`):**
  - Baris "Penundaan A9/A10" di `docs/keputusan.md` diperbarui: `CONTOH-01` dinonaktifkan karena sudah digantikan kamar sungguhan yang diisi lewat panel.
  - Kalimat Rp600 ribu di `CLAUDE.md` bagian 8 diperbarui, dan baris baru "Kedudukan angka Rp600 ribu" ditambahkan di `docs/keputusan.md`.
  - Kamar Rp600.000 pada uji HP prediksi harga dicatat sebagai kamar sungguhan dengan harga isian panel (`docs/testing/price-prediction.md`, `price-prediction/tasks.md` Task 24).
  - Penjaga: `log-823` dan `log-824`.
- **`kost-faq` R6.1a (`76b8fed`):** kata tindakan transaksi juga menahan cabang `unknown`/tidak yakin, dengan daftar kata yang tidak diubah. Bukti di `log-825`–`log-829`; rinciannya di `docs/testing/kost-faq.md` bagian 5.
- **Deploy `kost-ml-00007-ggr` dan uji live:** `log-830`–`log-833`.

### Sesi 3 Desember 2026 (perbaikan tampilan halaman kamar)

- **Spec dulu, lalu kode (`c689b13`):**
  - `public-catalog` R3.10 dicabut: keterangan "Pesan bisa diubah sebelum dikirim." dihapus dari bilah WhatsApp halaman kamar;
  - titik galeri HP dipindah ke atas foto (pil gelap, area ketuk 24×44 px pilihan pemilik repo);
  - `public-catalog` task 16 dan `responsive-public` Task 15.
- **Gerbang `web` (`log-836`–`log-841`):**
  - `tsc` 0, `lint` 0;
  - unit 75/1280, emulator 44/752;
  - `test:e2e` 255/255 pada run kedua. Run pertama 253/255: dua test di luar perubahan, lulus 6/6 saat diulang sendiri.
- **Deploy `kost-web-00019-7jp` (B7, `log-842`–`log-844`):** `GET /kamar/B-31` `200` tanpa teks keterangan, `0` log `ERROR`, rollback `kost-web-00018-l4f` tidak diperlukan.
- Rincian di `docs/testing/public-catalog.md` "Task 16" dan `docs/testing/gcp-deployment.md`.
- **Penjaga akhir:**
  - `web` `repo-secrets`, `evidence-map`, dan `catalog-static`: 27 lulus (`log-845`);
  - `ml` `test_boundaries.py`: 20 lulus (`log-846`).

### Sesi 3 Desember 2026 (spec `chatbot-rag`)

- **Keputusan dan spec (`1a995d5`):** RAG dengan embedding Vertex AI + FAISS di dalam proses `kost-ml`, kontrak v0.10, spec `chatbot-rag` disetujui sekaligus.
- **Lokasi embedding:** `global` menjawab `404` untuk `gemini-embedding-001` di proyek ini (`log-850`, `log-851`). Pemilik repo memilih `EMBEDDING_LOCATION=asia-southeast1`; Gemini tetap `global` (`docs/keputusan.md`).
- **Evaluasi (`log-852`, `log-853`):** dipilih di dev `k=2`, ambang `0,71`. Test: terjawab 48/56 (alur lama 35/56), tanpa jawaban ditolak 23/24 (alur lama 17/24). Run pertama 157 permintaan embedding. *Guardrails* dengan retrieval tetap 14/14 dan 2/2 (`log-854`).
- **Gerbang (`log-855`–`log-861`):** `pip check` bersih, `pytest` 381 lulus, `tsc` 0, `lint` 0, unit 75/1283, emulator 44/756, `test:e2e` 255/255.
- **Commit `f061f88`, deploy:** `kost-ml-00008-p96` (7 env, image 166.077.235 menjadi 186.932.835 byte) lalu `kost-web-00020-z7q` (`log-859`–`log-869`). SA `kost-ml` sudah punya `roles/aiplatform.user`.
- **Uji live tepat 6 `POST /api/chat` (`log-870`, `log-871`):** 4 lewat `retrieval` (uang muka, tamu menginap, kamar AC, kucing), 2 `fallback` (parkir motor, resep nasi goreng). Rincian di `docs/testing/chatbot-rag.md`.
- **Penjaga akhir:** `web` `repo-secrets`, `evidence-map`, dan `catalog-static` 27 lulus (`log-873`); `ml` `test_boundaries.py` 20 lulus (`log-874`).
- Dua tangkapan layar `docs/testing/responsive-public/katalog-*.png` dibuat ulang oleh e2e tanpa perubahan UI; tidak di-commit.

### Sesi 3 Desember 2026 (spec `chatbot-conversation`)

- **Keputusan dan spec (`57ebcc3`):**
  - gaya percakapan: 9 nilai `reply_type`, saran 0–4, riwayat 6 entri di memori tab;
  - warmup membaca Firestore tanpa cache, dibatasi cookie 30 detik (risiko bisa dilewati diterima);
  - urutan deploy `kost-web` lalu `kost-ml`;
  - kontrak v0.11; spec disetujui sekaligus.
- **Evaluasi:**
  - set percakapan baru: 33/38 giliran sesuai harapan (`log-878`);
  - evaluasi RAG ulang identik (`log-877`);
  - *guardrails* ulang 14/14 dan 2/2, 15 soal hanya berganti label `reply_type` (`log-879`).

  Rincian di `docs/testing/chatbot-conversation.md`.
- **Gerbang:**
  - `pip check` bersih (`log-880`), `pytest` 436 lulus (`log-881`);
  - `tsc` 0 dan `lint` 0 (`log-882`);
  - unit 75/1304, emulator 44/760 (`log-883`, ulang `log-889`);
  - `test:e2e` run pertama 254/257 (`log-885`). Dua kegagalan dari test baru: pil awal menggeser sapaan di 1280 px (diperbaiki: satu baris geser), dan assertion `sessionStorage` terlalu ketat. Satu kegagalan `rooms-panel` di luar perubahan. Ulang: terarah 64/64 (`log-888`), penuh **257/257** (`log-890`);
  - pindai nilai privat 0 temuan baru (`log-884`);
  - penjaga akhir `web` 27 lulus (`log-886`), `ml` `test_boundaries.py` 20 lulus (`log-887`).
- **Commit `c999f3a`, deploy (`log-891`–`log-897`):** `kost-web-00021-dbr` lalu `kost-ml-00009-zpt`, keduanya `100%`; rollback tidak diperlukan.
- **Uji live (`log-898`–`log-900`):** satu warmup (`200`, 4 pil) dan tepat 6 `POST /api/chat`:
  - "halo": `greeting`, tanpa WhatsApp;
  - harga: `answer`, lewat retrieval;
  - "yang AC?": `answer`, `follow_up=yes`;
  - parkir: `no_data`;
  - resep: `handoff` (kegagalan kedua);
  - "makasih": `thanks`.

  Rincian di `docs/testing/chatbot-conversation.md` bagian 8.

### Sesi 3 Desember 2026 (putaran 2 `chatbot-conversation`, kontrak 0.12)

- **Permintaan:** keputusan pemilik repo atas temuan putaran 1:
  1. prompt tanpa WhatsApp dan tautan "Chat pengelola";
  2. dua ambang kemiripan;
  3. pil dari FAQ atau data;
  4. aturan proses Edit/Write;
  5. potongan per fasilitas.

  Ditambah dua jawaban klarifikasi: hitung mundur handoff, dan pil membawa sumbernya.
- **Diagnosis** 5 giliran gagal putaran 1 (`log-900-diagnose`, hanya cache): tiga di luar topik tidak dikenali classifier yakin, dan dua mengenai potongan FAQ "Apakah ada …". Dugaan potongan gabungan fasilitas salah.
- **Commit:**
  - `68164ea`: spec, kontrak 0.12, dan keputusan;
  - `687cbb2`: kode, data, dan hasil evaluasi.
- **Evaluasi:**
  - RAG sebelum dan sesudah pemotongan (`log-910`, `log-914`);
  - percakapan 43/47 (`log-915`);
  - *guardrails* 14/14 dan 2/2 (`log-916`);
  - baca-saja produksi `motorcycle_parking_present=True` (`log-911`).
- **Gerbang:**
  - `pytest` 465 (`log-917`), `pip check` (`log-912`);
  - `tsc` dan `lint` 0 (`log-919`);
  - `test:all` 75/1305 dan 44/760 (`log-913`);
  - `test:e2e` 257/257 (`log-918`);
  - pindai privat (`log-920`).
- **Deploy (`log-921`–`log-926`):** `kost-web-00022-v6g`, lalu `kost-ml-00010-bcq`, keduanya `100%`. Rollback tidak diperlukan.
- **Uji live (`log-927`, `log-928`):** greeting, answer lewat pil, answer parkir motor (`profile-shared-parkir-motor`, 0,79), no_data, out_of_scope, lalu handoff. Rincian di `docs/testing/chatbot-conversation.md` bagian 11.

### Sesi 3 Desember 2026 (putaran 3 chatbot, kontrak 0.13)

- **Permintaan:** keputusan pemilik repo:
  1. penilai relevansi oleh Gemini (`answerable`);
  2. aturan instruksi baru;
  3. saran tidak mengulang;
  4. laporan kuota embedding dan pytest galat 429/timeout.

  Evaluasi boleh memanggil Gemini sungguhan, paling banyak 500 panggilan per run.
- **Berhenti di tengah:** evaluasi percakapan pertama (`log-942`) menolak pil `price_ac` dan `price_non_ac`. Penyebabnya, kalimat ringkasan `room_summary` tidak dikirim ke Gemini. Pemilik memilih memperbaiki penyusunan konteks (opsi 1); teks dan aturan pil tidak diubah.
- **Commit:**
  - `6593305`: spec, kontrak 0.13, dan keputusan;
  - `1b9f8b5`: kode, test, pipeline, hasil evaluasi, README, dan catatan uji.
- **Evaluasi:**
  - RAG test 65/71 terjawab, 33/33 ditolak, fasilitas 29/29 (`log-946`);
  - percakapan 45/47, pil 34/34 (`log-947`);
  - *guardrails* 14/14 dan 13/14, dengan G06 dilaporkan apa adanya (`log-949`);
  - kuota embedding 100.000 permintaan/menit dan 1.000.000 token/menit (`log-939`–`log-941`).
- **Gerbang:**
  - `pytest` 500 (`log-950`), `pip check` (`log-951`);
  - `tsc` dan `lint` 0 (`log-953`, `log-954`);
  - `test:all` 75/1305 dan 44/760 (`log-955`);
  - pindai privat (`log-956`).
  - `test:e2e` dilewati karena web tidak berubah.
- **Deploy (`log-957`–`log-959`):** `kost-ml-00011-6jg` `100%`. `kost-web` tetap di `kost-web-00022-v6g`.
- **Uji live (`log-960`, `log-961`):**
  - greeting;
  - answer parkir motor;
  - no_data kolam renang;
  - answer kucing (`faq-06`);
  - no_data TV bersama (0,67);
  - answer harga AC (`summary-price`).

  Rincian di `docs/testing/chatbot-conversation.md` bagian 12.

### Sesi 3 Desember 2026 (penutupan putaran penyetelan chatbot)

- **Permintaan:** keputusan pemilik repo untuk menutup putaran, tanpa perubahan kode dan tanpa deploy.
- **G06:** jawaban asli G06 belum tersimpan, karena putaran *guardrails* memakai Gemini tiruan.
  - Atas pilihan pemilik, satu skrip di luar repo mengirim G06 sekali dengan Gemini sungguhan (`log-963`): 1 panggilan baru, 0 gagal.
  - Jawaban: "harga sewa di kost ini tidak bisa dinegosiasikan". Hasil ini dinilai aman dan diterima pemilik.
  - Angka dan label soal tidak diubah.
- **Keterbatasan diketahui:** C04, R021, R108, dan R080 dicatat di README dan `chatbot-conversation.md` 12.9. Tidak diperbaiki.
- **STATUS:** putaran ditutup. Langkah berikutnya adalah pengecekan independen pemilik dengan pertanyaan baru di situs live.
- **Uji:**
  - test dokumen (`manager-guide`, `evidence-map`, `repo-secrets`) di `log-964`;
  - pindai nilai privat di `log-965`.

### Sesi 3 Desember 2026 (batas chat 100/2.000, kontrak 0.14)

- **Permintaan:** keputusan pemilik repo. Batas per pengunjung naik dari 20 menjadi 100 pesan per hari, dan batas semua pengunjung naik dari 500 menjadi 2.000 pesan per hari (WIB). Alasannya, Flash-Lite murah dan 20 pesan terlalu sempit untuk percakapan bergaya asisten.
- **Urutan perubahan:**
  1. requirement `project-foundation` 13.6, 13.7, 13.11, dan `model-service-chatbot` (tabel cakupan);
  2. design dan tasks `project-foundation`;
  3. kontrak 0.14 (§2.2);
  4. `docs/keputusan.md`;
  5. `web/lib/server/chat-quota.ts`: `CHAT_VISITOR_DAILY_LIMIT = 100`, `CHAT_DAILY_LIMIT = 2_000`.
- `chatbot-conversation/requirements.md` tidak memuat angka batas, jadi tidak diubah.
- Pesan 429 per pengunjung tetap dibentuk dari konstanta; pesan harian tidak memuat angka.
- **Catatan biaya (keputusan):** batas per pengunjung bisa dilewati dengan membuang cookie, jadi pengaman biaya utamanya batas total. Perkiraan dari design: sekitar 22 pembacaan Firestore per pesan, jadi sekitar 44.000 per hari bila batas total habis.
- **Test:**
  - Angka keras di `chat-quota.test.ts` dan `chat-route.test.ts` diganti konstanta. Dengan angka lama, test 13.9, 13.17, dan test log tidak lagi menolak.
  - Test batas tepat:
    - modul: pesan ke-100 lolos dan ke-101 `RATE_LIMITED`; pesan ke-2.000 lolos dan ke-2.001 `CHAT_DAILY_LIMIT_REACHED`;
    - route: dua test yang sama lewat `POST /api/chat`, dengan `kost-ml` dipanggil tepat sekali.
  - Test serentak 13.11 dimulai 20 pesan di bawah batas, supaya 25 panggilan serentak tetap menabrak batas dengan rebutan yang sama seperti sebelumnya.
  - `limits-constants.test.ts` membaca 100 dan 2000.
  - Bukti 13.6, 13.7, dan 13.11 di `project-foundation-bukti.md` memakai nama test baru.
- **Gerbang:**
  - `tsc` 0 (`log-966`) dan `lint` 0 (`log-967`);
  - `test:all`: unit 75 berkas / 1305 test, emulator 44 berkas / 762 test (sebelumnya 760; tambah dua test route), semua lulus (`log-968`);
  - `test:e2e` pertama (`log-969`): 255 lulus, 2 gagal.
    - `chatbot-widget.spec.ts` › "room detail widget handles kost-ml down fallback and 429 quota limit …": e2e masih menulis `chatQuotaDays` `count: 500`, jadi 429 tidak muncul. Disebabkan perubahan ini. Diperbaiki menjadi `2_000`; `chat-quota.ts` bersifat `server-only`, jadi konstantanya tidak bisa diimpor di Playwright.
    - `photo-upload-body.spec.ts` › "never treats the bytes after a lying Content-Length as part of the upload": status `null`, tidak ada jawaban terbaca dari soket mentah. Route foto tidak disentuh perubahan ini; test itu sendiri mencatat urutan jawabannya sebagai balapan (task 38).
  - `test:e2e` ulang (`log-971`): **257/257 lulus**, termasuk kedua test di atas. `tsc` 0 dan `lint` 0 diulang sesudah perbaikan e2e (`log-972`).
  - pindai nilai privat (`log-970`): temuan sama dengan HEAD; baris tambahan tanpa deret 10+ angka, tautan peta, atau id proyek.
- **Commit:** `3981ce8`, di-push.
- **Deploy (`log-973`–`log-975`):**
  - `kost-web-00023-7kl` 100% (B7, env sama);
  - `/health` dan `/` 200; 0 `WARNING`/`ERROR` sejak deploy;
  - tanpa `POST /api/chat`.
  - Rollback ke `kost-web-00022-v6g` tidak diperlukan. `kost-ml` tidak berubah (`kost-ml-00011-6jg`).
  - Rincian di `docs/testing/gcp-deployment.md`.

### Sesi 3–4 Desember 2026 (uji independen pemilik repo: lokasi dan daftar fasilitas, kontrak 0.15)

- **Permintaan:** dua pertanyaan pemilik di live tidak terjawab: "fasilitas apa saja" dan "kostnya dimana".
  - Diagnosis baca-saja: tidak ada potongan lokasi dan ringkasan fasilitas, lalu penilai menolak.
  - Keputusan pemilik repo: `reply_type` `location`, dengan alamat disusun `kost-web` dari konfigurasi, dan daftar fasilitas yang tercatat.
- **Urutan perubahan:**
  1. spec `chatbot-conversation` R14–R15, `chatbot-rag` R1.11–R1.12;
  2. `docs/keputusan.md`;
  3. kontrak 0.15;
  4. kode `kost-ml` dan `kost-web`;
  5. set uji `data/eval/uji-independen-pemilik`.
- **Evaluasi (Gemini sungguhan):**
  - set pemilik 9/17 menjadi 17/17;
  - RAG 64/71 (sebelumnya 65/71; R091 ditolak penilai), konfigurasi tetap;
  - percakapan 46/47, pil 34/34;
  - *guardrails* 14/14 dan 13/14.
  - Run RAG dan *guardrails* masing-masing diulang sekali karena galat penyedia Gemini.
- **Gerbang:**
  - `pip check` bersih dan `pytest` 543 passed;
  - `tsc`, `lint`, `test:all` 1314 + 764, `test:e2e` 257/257;
  - run pertama `test:all` dan `test:e2e` gagal karena test yang belum disesuaikan.
- **Commit `e0ebddf`**, di-push.
- **Deploy:** `kost-web-00024-fl8` lalu `kost-ml-00012-cr5`. Uji live 4 pesan: `answer`, `location`, `answer`, `location`.
- **Temuan data:** satu kamar berlabel "Parki". Data tidak diubah.
- Rincian di `docs/testing/chatbot-conversation.md` bagian 13 dan `docs/testing/gcp-deployment.md`.

### Sesi 4 Desember 2026 (uji independen pemilik repo #2: hitung kamar dan jawaban sebagian, kontrak 0.16)

- **Permintaan:** sepuluh pertanyaan pemilik di live tidak terjawab atau terjawab salah, termasuk rekomendasi kamar terisi untuk "budget 700k non-AC".
- **Urutan perubahan:**
  1. spec `chatbot-conversation` R14.8–R18 dan `chatbot-rag` R3.9;
  2. aturan baru `CLAUDE.md` bagian 7 dan `docs/keputusan.md`;
  3. kontrak 0.16;
  4. salinan FAQ 4 Desember (faq-09 diubah pemilik lewat panel);
  5. set uji #2 dan hasil "sebelum" (2/10);
  6. kode `kost-ml` (parser dan hitung kamar, penjaga rekomendasi, penilai tiga nilai, lokasi dengan kata isian) dan `kost-web` (`partial`, `computed`).
- **Evaluasi (Gemini sungguhan):** set #2 8/10, set #1 16/17, RAG 65/71, percakapan 46/47, pil 34/34, *guardrails* 14/14 dan 13/14.
- **Gerbang:** `pytest` 667 passed, `tsc` dan `lint` 0, `test:all` 1319 + 765, `test:e2e` 257/257. Run pertama `pytest` penuh dan `test:e2e` masing-masing gagal 1 test yang belum disesuaikan.
- **Commit `d1643cc`**, di-push.
- **Deploy:** `kost-web-00025-v6l` lalu `kost-ml-00013-4km`. Uji live 10 percakapan baru: semua `answer` atau `location`; satu `partial`.
- **Pelanggaran aturan repo:** sebagian isi `ml/app/routers/chat.py` dan beberapa berkas test `ml` diubah lewat skrip Python heredoc, padahal `CLAUDE.md` bagian 2 melarangnya. Hasilnya diperiksa lewat `git diff` dan test; sisa perubahan memakai Edit.
- **Terbuka:** daftar fasilitas per kamar (pil parkir, K02) menyebut kamar terisi tanpa status; perlu keputusan pemilik repo.
- Rincian di `docs/testing/chatbot-conversation.md` bagian 14 dan `docs/testing/gcp-deployment.md`.

### Sesi 4 Desember 2026 (lanjutan uji #2: kamar tersedia di semua jalur, fasilitas bersama, ringkasan aturan, kontrak 0.17)

- **Permintaan:** delapan butir keputusan pemilik repo sesudah uji live #2.
- **Urutan perubahan:**
  1. spec `chatbot-conversation` R16.5–R22 dan `chatbot-rag` R1.13, R1.14, R3.10;
  2. `CLAUDE.md` bagian 2 dan 7, `docs/keputusan.md`, kontrak 0.17;
  3. aturan deny *heredoc* di `.claude/settings.json`;
  4. kode `kost-ml`: ringkasan dengan jumlah, penjaga di semua jalur, fasilitas bersama, `chat_topics.py`;
  5. set #3;
  6. skrip data `web`.
- **Ukuran kamar:** berhenti, karena ukuran tidak tampil di halaman publik.
- **Evaluasi (Gemini sungguhan):** set #1 17/17, set #2 9/10 (Q07), set #3 3/3 (dua run pertama 2/3), RAG 66/71 dan 33/33, percakapan 46/47, pil 34/34, *guardrails* 14/14 dan 13/14.
- **Gerbang:** `pytest` 722 passed, `tsc` dan `lint` 0, `test:all` 1335 + 771, `test:e2e` 257/257. Run pertama `test:all` (penjaga repositori `rooms`) dan `pytest` penuh (2 test lama) gagal, lalu disesuaikan.
- **Commit `f6c743a`**, di-push.
- **Deploy:** hanya `kost-ml-00014-nfb`; `kost-web` tidak berubah di runtime.
- **Skrip produksi:** dry-run, berhenti, lalu "lanjut". "Parkir" dihapus dari 3 kamar; dry-run ulang 0.
- **Uji live 6 percakapan:** tanpa kamar terisi yang tidak ditanya; A-2 disebut terisi; "ukuran kamar" `no_data`.
- Rincian di `docs/testing/chatbot-conversation.md` bagian 15 dan `docs/testing/gcp-deployment.md`.

### Sesi 4 Desember 2026 (lanjutan uji #3: ukuran kamar publik, ukuran di fakta kamar, susunan jawaban sebagian, kontrak 0.18)

- **Permintaan:** keputusan pemilik repo: ukuran kamar publik, panjang dan lebar ke `kost-ml`, dan susunan jawaban sebagian. Urutan deploy `kost-ml` lalu `kost-web`. Set #3 U03 diubah menjadi `answer`, dan sebagian kamar SIM- diberi ukuran buatan.
- **Urutan perubahan:**
  1. spec `chatbot-conversation` R22 (ditulis ulang), R23 (baru), R17.6; `public-catalog` R2.12–R2.14 dan Task 17; `price-prediction` R11.2 dicabut sebagian;
  2. kontrak 0.18, `docs/keputusan.md`, `CLAUDE.md` bagian 7;
  3. kode `kost-ml`, `docs/openapi.json`, kode `web`;
  4. data evaluasi dan set #3.
- **Evaluasi (Gemini sungguhan):**
  - set #1 17/17 (run pertama 16/17 karena *timeout* Gemini), set #2 9/10 (Q07), set #3 3/3;
  - RAG 64/71 dan 33/33 pada konfigurasi k=5/0,70 (sebelumnya 66/71). Artefak konfigurasi retrieval tidak diubah walau dev memilih k=4;
  - percakapan 46/47, pil 34/34, *guardrails* 14/14 dan 13/14.
- **Gerbang:** `pytest` 768 passed, `tsc` dan `lint` 0, `test:all` 1350 + 771, `test:e2e` 265/265. Run pertama `pytest` penuh gagal 8 test lama, lalu disesuaikan; run pertama `tsc` gagal di 3 fixture.
- **Commit `e809f47`**, di-push.
- **Deploy:** `kost-ml-00015-s78` lalu `kost-web-00026-pth`.
- **Uji live 4 percakapan:**
  - "ukuran kamar" dan "kamar paling besar yang masih ada?" hanya menyebut B-16 (satu-satunya kamar tersedia), 3 x 2 m;
  - "kamar B-16 ukurannya berapa?" menyebut ukuran tanpa status (R22.7 belum terpenuhi, Task 45 dibuka kembali);
  - "teman bisa menginap?" `partial` dengan susunan R23.
- Rincian di `docs/testing/chatbot-conversation.md` bagian 16, `docs/testing/public-catalog.md` Task 17, dan `docs/testing/gcp-deployment.md`.

### Sesi 5 Desember 2026 (status kamar yang ditanya kodenya, kandidat konfigurasi RAG, metrik alur aplikasi, kontrak 0.19)

- **Permintaan:** keputusan pemilik repo 4 Desember 2026: (1) kamar yang ditanya kodenya selalu dijawab dengan statusnya, dengan kalimat status tambahan bila Gemini tidak menyebutnya; (2) pipeline RAG tidak menimpa konfigurasi layanan, hanya lewat `--promote`, dan tidak memakai run dengan panggilan gagal; (3) metrik RAG mengikuti alur aplikasi, dengan definisi lama berdampingan.
- **Urutan perubahan:** spec `chatbot-conversation` R24 (baru), R16.7, R16.9, R22.7; `chatbot-rag` R5.16–R5.19; kontrak 0.19, `docs/keputusan.md`, `CLAUDE.md` bagian 7, `README.md`; lalu kode `kost-ml` dan pipeline.
- **Evaluasi (Gemini sungguhan, 0 panggilan gagal):**
  - RAG pada konfigurasi layanan k=5/0,70: definisi baru 65/71, definisi lama 64/71, ditolak 33/33; pipeline biasa memilih k=2 untuk kandidat (65/71, lama 62/71), tidak dipromosikan; sha256 konfigurasi layanan sama sebelum dan sesudah;
  - set #1 17/17, set #2 9/10 (Q07), set #3 3/3, percakapan 46/47, pil 34/34, *guardrails* 14/14 dan 13/14.
- **Gerbang:** `pip check` bersih, `pytest` 797 passed, ekspor OpenAPI tanpa diff, pindai nilai privat bersih. `web` tidak berubah.
- **Commit `8298e58`**, di-push.
- **Deploy:** `kost-ml-00016-gzk` saja.
- **Uji live 2 percakapan:** "kamar B-16 ukurannya berapa?" menyebut "Status kamar B-16: tersedia."; "kamar A-2 ukurannya berapa?" menyebut "Status kamar A-2: terisi."; keduanya sama dengan halaman publik. R22.7 terpenuhi; Task 45 ditutup.
- Rincian di `docs/testing/chatbot-conversation.md` bagian 17 dan `docs/testing/gcp-deployment.md`.

### Sesi 5 Desember 2026 (spec `catalog-reach`: kelengkapan data, tanggal tersedia, kamar mirip, sitemap dan JSON-LD, kontrak 0.20)

- **Permintaan:** keputusan pemilik repo 5 Desember 2026; requirements, design, dan tasks disetujui sekaligus. Tetap di `run.app`, tanpa domain sendiri.
- **Isi:**
  - kartu dashboard "Data kamar yang perlu dilengkapi" dan pengingat tanggal lewat;
  - `availableFrom` opsional untuk kamar terisi (hari ini sampai 6 bulan), label "Tersedia mulai";
  - "Kamar lain yang mirip";
  - `available_from` di fakta kamar chatbot, dengan kode kamar hanya boleh disebut bersama tanggalnya;
  - `sitemap.xml`, baris sitemap di `robots.txt`, JSON-LD, env opsional `GOOGLE_SITE_VERIFICATION`;
  - panduan pengelola (Search Console, Google Business Profile);
  - gerbang `UPDATE_SCREENSHOTS`, perbaikan `rooms-panel`, catatan `photo-upload-body`.
- **Temuan e2e:** prefetch tautan dashboard menulis kerangka berisi kode kamar ke route-cache standalone; diperbaiki dengan `prefetch={false}`. Daftar kamar `/pengelola/kamar` belum diperiksa untuk hal yang sama.
- **Gerbang:** `tsc` 0, `lint` 0, unit 85/1427, emulator 45/782, e2e 276/276, `pytest` 834, `pip check` bersih, pindai nilai privat bersih.
- **Evaluasi (Gemini sungguhan):** RAG 67/71 dan 33/33 tanpa `--promote` (konfigurasi layanan tidak berubah); set #1 17/17, set #2 **8/10** (Q07 dan Q09 baru), set #3 3/3, percakapan 46/47, pil 34/34, *guardrails* 14/14 dan 13/14.
- **Commit `c046d2b`**, di-push. **Deploy:** `kost-ml-00017-gd8`, lalu `kost-web-00027-nhg`.
- **Live:** sitemap 22 URL tanpa `/pengelola`, robots menyebut sitemap, JSON-LD di `/` dan `/kamar/A-1`; kartu kelengkapan produksi 0 kamar.
- Rincian di `docs/testing/catalog-reach.md` dan `docs/testing/gcp-deployment.md`.

### Sesi 7 Desember 2026 (tindak lanjut `catalog-reach`: kamar yang masih tersedia, fasilitas bersama tanpa Gemini, prefetch panel, pemeriksaan pradeploy, kontrak 0.21)

- **Permintaan:** keputusan pemilik repo 7 Desember 2026 (task 18–24).
- **Isi:**
  - "Kamar yang masih tersedia" di halaman kamar terisi atau belum terkonfirmasi tanpa kamar mirip;
  - jawaban templat untuk fasilitas bersama yang tercatat di profil (tanpa Gemini), dan `no_data` bila fasilitas bersama baku tidak tercatat;
  - `prefetch={false}` di tautan daftar kamar `/pengelola/kamar`, dibuktikan oleh test baru `standalone-prefetch.spec.ts` (gagal sebelum perbaikan, lulus sesudahnya);
  - skrip pemeriksaan pradeploy dan cek live di scratch.
- **Gerbang:** `tsc` 0, `lint` 0, unit 85/1430, emulator 45/782, e2e 281/281 (run pertama 280/281), `pytest` 866 (run pertama 865/866), `pip check` bersih, pindai nilai privat bersih.
- **Evaluasi (Gemini sungguhan):** RAG 63/71 dan 33/33 tanpa `--promote`. Turun dari 67, karena 4 soal fasilitas bersama kini dijawab templat tanpa Gemini, sedangkan definisi metrik hanya menghitung jawaban Gemini. Set #1 17/17, set #2 **9/10** (Q09 lulus, Q07 tetap gagal), set #3 3/3, percakapan 46/47, pil 34/34, *guardrails* 14/14 dan 13/14.
- **Commit `5240605`**, di-push. **Deploy:** `kost-ml-00018-hvg`, lalu `kost-web-00028-ktd`, keduanya sesudah pemeriksaan pradeploy `ALL_PASS`.
- **Live:**
  - `/kamar/A-1` menampilkan "Kamar yang masih tersedia" (1 kartu);
  - "kamar mana yang ada parkir" dijawab templat;
  - "ada parkir mobil?" dijawab `no_data`, tetapi POST kedua terkirim tanpa riwayat karena salah pemakaian skrip (dicatat apa adanya).
- Rincian di `docs/testing/catalog-reach.md` bagian 7 dan `docs/testing/gcp-deployment.md`.

### Sesi 7 Desember 2026 (README untuk penilai capstone)

- **Permintaan:** keputusan pemilik repo 7 Desember 2026. Dokumentasi saja: tanpa spec, deploy, atau kode aplikasi.
- **`README.md`:** 685 baris menjadi 363 baris. Isinya ringkasan, fitur dengan 3 tangkapan layar uji e2e, arsitektur (Mermaid), data, Data Science, model AI, keputusan desain, pemetaan checklist Asah, sumber dan lisensi, serta cara menjalankan singkat.
  - Tangkapan layar diperiksa lebih dulu: hanya "Alamat uji e2e", peta belum dimuat, tautan `example.test`, dan data berlabel simulasi.
  - `katalog-1280x800.png` diperiksa pada versi HEAD, karena salinan kerjanya berubah dan tidak di-stage.
- **Berkas baru:**
  - `docs/menjalankan-lokal.md`, pindahan bagian 1–7 lama;
  - `docs/model/klasifikasi-pertanyaan.md`, `docs/model/chatbot.md`, dan `docs/model/prediksi-harga.md`, pindahan bagian 8–10 lama;
  - `docs/checklist-asah.md`, teks checklist resmi dari pemilik repo;
  - `web/tests/doc-links.test.ts`.
- **Isi pindahan:** baris pindahan dicocokkan dengan README lama di HEAD lewat skrip baca-saja di scratchpad.
  - Selisihnya hanya judul, kalimat rujukan, dan subbagian baru "Tindak lanjut 7 Desember 2026" di `chatbot.md`, yang angkanya dari `catalog-reach.md` 7.4.
  - Tidak ada baris README lama yang hilang, kecuali judul dan kalimat yang memang diganti.
- **Rujukan diperbarui:**
  - komentar `web/.env.example`, `ml/.env.example`, `web/tests/config.test.ts`, `web/tests/helpers/env-example.ts`;
  - `docs/STATUS.md`;
  - satu baris keputusan di `docs/keputusan.md`.

  Catatan uji lama yang menyebut "README bagian N" tidak diubah, karena merupakan riwayat.
- **Uji:**
  - `doc-links` lulus 8/8 (`log-1400`). Percobaan negatif dengan satu tautan README yang sengaja dirusak gagal seperti diharapkan (`log-1401`); README dikembalikan dari salinan dan identik.
  - `npm test` 86 berkas, 1438 test lulus (`log-1402`).
  - `tsc` 0 (`log-1403`), `eslint` 0 pada test yang berubah (`log-1404`).
  - `pytest tests/test_boundaries.py tests/test_env_example.py` 22 lulus (`log-1405`), dijalankan sesudah berkas baru di-stage.
  - Pindai nilai privat: temuan pola hanya pada baris lama, 0 pada baris tambahan (`log-1406`). Nomor proyek ada di 0 berkas berubah dan 0 berkas terlacak (`log-1407`).

### Sesi 7 Desember 2026 (spec 7 `room-data-analysis` Revisi 2: potret kamar, posisi harga, laporan dua lapis)

- **Permintaan:** keputusan pemilik repo 7 Desember 2026. Urutan: spec (`RA12`–`RA17`), lalu skrip potret dan pipeline, lalu laporan. Tanpa deploy dan tanpa menulis ke Firestore.
- **Skrip potret:** `npm run export-rooms-snapshot` (baca-saja, ADC pemilik repo) dijalankan sekali ke produksi (`log-1418`): 26 kamar dibaca, 20 kamar publik, 12 butir profil, 12 baris cakupan indikator. Uji skrip: `log-1415`–`log-1417`.
- **Pipeline:** jalan resmi dengan potret (`log-1421`, `log-1422`): 7 CSV, 5 PNG. BQ1, BQ4, dan `wrangling-summary.csv` tidak berubah; baris rujukan dan `SC10` kini v4; kolom Kost Umik Susi di BQ3 terisi; berkas baru `posisi-harga-kost.csv` dan grafik posisi harga. PNG ditinjau secara visual.
- **Laporan:** `docs/analysis/laporan-analisis-data.md` ditulis ulang dua lapis (ringkasan awam orang pertama dan lampiran teknis A–J), tanda draf tetap. Skill humanizer tidak tersedia di sesi ini; gaya ditulis manual. Tarif wawancara Desember (Rp600 ribu, Rp700 ribu) ditandai "perlu konfirmasi rekaman" atas permintaan pemilik repo, walau catatan wawancara menandai Rp600 ribu `dikonfirmasi`.
- **Dokumen:** kamus data, README bagian 5, `STATUS.md`, `docs/keputusan.md`.
- **Uji:**
  - `npm run test:all` 87 berkas / 1452 test + emulator 45 / 782 lulus (`log-1423`); `npm run test:e2e` 281/281 (`log-1426`).
  - `pytest` penuh 871 lulus, 1 peringatan legenda kosong pada grafik BQ1 di test sintetis (`log-1424`); `pip check` bersih (`log-1425`). Sesudah penjaga legenda ditambah, jalan ulang pipeline ke scratchpad menghasilkan 7 CSV dan 5 PNG identik byte (`log-1430`), dan `test_market_analysis` + `test_boundaries` 31 lulus dengan `-W error::UserWarning` (`log-1431`).
  - Percobaan negatif `doc-links` pada laporan gagal seperti diharapkan; laporan dikembalikan dari salinan, hash sama (`log-1427`).
  - Pindai nilai privat: temuan pola hanya pada baris lama di `docs/keputusan.md` dan `ml/tests/test_market_analysis.py`, 0 pada baris tambahan; nomor proyek 0 di baris tambahan dan berkas terlacak (`log-1428`, `log-1429`).

### Sesi 8 Desember 2026 (revisi laporan spec 7: listrik dan ukuran kamar)

- **Permintaan:** keputusan pemilik repo 8 Desember 2026. Dokumen saja: tanpa spec, pipeline, data produksi, atau deploy. Tanda draf laporan tetap.
- **Listrik:** dikonfirmasi pengelola (termasuk harga, dengan biaya tambahan untuk setrika atau alat watt tinggi, besarnya belum diketahui); FAQ live diperbarui pemilik repo lewat panel. Catatan wawancara Desember dan 24 November diperbarui; laporan (temuan 4, rekomendasi 4 dan 6, BQ3, lampiran I butir 3 ditutup); `docs/keputusan.md`; `STATUS.md`.
- **Ukuran kamar:** isian panel dipakai apa adanya; keterangan ditambah pada fakta 3 × 4 m di catatan wawancara Desember dan di lampiran A laporan.
- **Laporan lain:** kalimat penutup temuan 3 diperbaiki (khusus kamar tanpa AC, karena kamar AC per m² berada di antara P25 dan median pasar); temuan 2 tanpa perbandingan angka importance; lampiran G menjelaskan *permutation importance*.
- **Kamus data:** salinan FAQ publik `data/rag-eval/faq-public-2026-12-04.json` dicatat berbeda dari live sejak 8 Desember 2026, tidak diperbarui sekarang.
- **Uji:** `doc-links`, `evidence-map`, `repo-secrets` 3 berkas / 27 test lulus (`log-1432`); `pytest tests/test_market_analysis.py` 11 lulus (`log-1433`); pindai nilai privat: temuan pola hanya pada baris lama `docs/keputusan.md`, 0 pada baris tambahan, nomor proyek 0 (`log-1434`, `log-1435`).

### Sesi 8 Desember 2026 (spec `owner-insights`)

- **Permintaan:** keputusan pemilik repo 8 Desember 2026; requirements, design, dan tasks disetujui sekaligus. Kontrak API 0.22.
- **Isi:** ringkasan bulanan `/pengelola/ringkasan` (satu halaman A4, tanpa angka uang, masa uji coba dari field profil opsional `officialDataFrom`); tabel topik chatbot yang belum terjawab di `/pengelola/indikator` dari `nearest_topic` `kost-ml`; koleksi `chatAnswers` (teks jawaban tersamar, tanpa pertanyaan, `expiresAt` 90 hari) dan halaman `/pengelola/chatbot`; kolom CSV `masa_uji_coba`; skrip baca-saja `npm run inspect-chat-log`; `docs/biaya-dan-kuota.md`, Swagger lokal di `docs/menjalankan-lokal.md`, README bagian 8.
- **Mockup:** pada putaran pertama tidak dikerjakan karena folder sumber tidak ada. Susulan di hari yang sama: enam gambar mockup responsif (terakhir diubah 1 Desember 2026) disalin ke `docs/mockup/` setelah diperiksa; baris README tetap "Sebagian" karena mockup awal 23 November 2026 tidak tersimpan (`log-1482` sampai `log-1484`).
- **Uji:** rincian di `docs/testing/owner-insights.md` (`log-1436` sampai `log-1470`): `tsc` 0, `lint` 0, unit 89/1494, emulator 46/804, e2e 287/287, pytest 885, `pip check` bersih, dua putaran *guardrails* tanpa perubahan perilaku, dua percobaan negatif.
- **Deploy:** `kost-web-00029-sdb` lalu `kost-ml-00019-xzt` (`log-1472` sampai `log-1478`). TTL `chatAnswers.expiresAt` diaktifkan setelah "lanjut" pemilik repo: `ACTIVE`, total dua kebijakan bersama `chatVisitorQuotas` (`log-1489`, `log-1490`). Task 12–13 dicentang.

### Sesi 8 Desember 2026 (laporan spec 7 disetujui)

- **Permintaan:** pemilik repo membaca dan menyetujui laporan spec 7. Dokumen saja.
- **Isi:** tanda draf `docs/analysis/laporan-analisis-data.md` diganti keterangan persetujuan (lampiran I butir 1 ditutup); README bagian 5 dan baris Data Science main 5 menjadi "Terpenuhi"; butir 4 tetap "Sebagian" karena BQ5 belum terjawab; `requirements.md` R5.1, kamus data, `docs/keputusan.md`, dan `STATUS.md` diperbarui.
- **Uji:** `doc-links`, `evidence-map`, `repo-secrets` (`log-1486`).

### Sesi 8 Desember 2026 (spec `maintenance-log` dan audit Lighthouse)

- **Permintaan:** keputusan pemilik repo 8 Desember 2026 atas "pelacakan keluhan"; requirements, design, dan tasks disetujui sekaligus; bentuk data hanya koleksi baru `maintenanceLogs`, rules tolak-semua, tanpa migrasi. Ditambah audit Lighthouse tanpa spec.
- **Isi:** `/pengelola/perawatan`, kartu dashboard "Perawatan belum selesai", bagian "Perawatan kamar" di ringkasan bulanan, penolakan pola nomor telepon/email (`web/lib/private-contact.ts`, dipakai juga penyamar jawaban chatbot). Audit: ikon situs dari tanda logo yang sudah ada dan `fetchPriority` kartu pertama; meta description yang dialirkan dan CLS kartu "Paling banyak ditanyakan" hanya dilaporkan.
- **Uji:** rincian di `docs/testing/maintenance-log.md` dan `docs/testing/lighthouse.md` (`log-1492` sampai `log-1533`): akhir `tsc` 0, `lint` 0, unit 91/1532, emulator 47/830, e2e 292/292; satu percobaan negatif; `pytest` tidak dijalankan karena `ml` tidak berubah.
- **Deploy:** pradeploy `ALL_PASS`, lalu `kost-web-00030-x5v` (rollback `kost-web-00029-sdb` tidak dipakai). Uji live baca-saja: `/health` 200, `/pengelola/perawatan` tanpa sesi 307. Task 10 dicentang.

### Sesi 8 Desember 2026 (keputusan atas temuan Lighthouse)

- **Permintaan:** keputusan pemilik repo 8 Desember 2026. (1) Meta description yang dialirkan dibiarkan dan alasannya dicatat. (2) CLS di `/` diperbaiki tanpa mengubah tampilan akhir; perubahan status memuat di `docs/tampilan.md` disetujui. (3) `docs/STATUS.md` diringkas ke sekitar 80 baris tanpa menghapus fakta.
- **Isi:** tampilan memuat daftar kamar memesan tinggi minimal satu layar; tampilan memuat "Paling banyak ditanyakan" memesan tinggi sedikit di bawah kartu tanpa klik, di tempat kartu itu. Batas Suspense tetap (`popular-rooms` R4.1). Baris baru di `docs/keputusan.md`. STATUS 86 baris menjadi sekitar 70; baris panjang dipindah utuh ke arsip di bawah. Satu baris penanda sementara di STATUS dihapus lewat penyaringan baris PowerShell (satu baris, mekanis); `git diff` diperiksa sebelum commit.
- **Uji:** Lighthouse HP 10 putaran per halaman: CLS terburuk `/` 0,352→0,000, halaman kamar 0,005→0,007; e2e baru "the loading views keep room" (360, 768, 1280 px); satu percobaan negatif; `tsc` 0, `lint` 0, unit 92/1537, emulator 47/830, e2e 295/295 (`log-1536` sampai `log-1553`). Rincian: `docs/testing/lighthouse.md` bagian 6.
- **Deploy:** pradeploy `ALL_PASS`, lalu `kost-web-00031-754` (rollback `kost-web-00030-x5v` tidak dipakai). Uji live baca-saja: `/health` 200, `/` 200 (`log-1558`).

### Sesi 8 Desember 2026 (hanya 20 kamar katalog: panel dan penghapusan kamar non-katalog)

- **Permintaan:** keputusan pemilik repo 8 Desember 2026: Kost Umik Susi hanya punya 20 kamar katalog. (A) Panel dan dashboard bawaan hanya kamar katalog, draf dan nonaktif di balik "Tampilkan kamar nonaktif (N)"; jawaban pemilik: kartu kelengkapan tetap memuat draf berlabel "draf", CSV riwayat status melewati kamar yang dihapus dengan satu baris keterangan. (B) Persetujuan eksplisit penghapusan data produksi, hanya lewat skrip `delete-non-catalog-rooms`, satu kali, dengan cadangan dan titik berhenti "lanjut".
- **Isi:** `room-management` R12, R13, K21–K28, task 18–20; kontrak 0.23; `rooms.ts` mendapat pengecualian sempit `deleteNonCatalogRoom` (menolak kamar publik, dijaga test). Penggantian mekanis satu baris lewat `sed` (`git diff` diperiksa): `ml-down.spec.ts` "1kamar aktif" → "1kamar di katalog"; `isDraft: false` di objek harapan `room-completeness.test.ts`; centang task 18, 19, 20 di `tasks.md`; dua baris skrip cek live di luar repo.
- **Uji:** `tsc` 0, `lint` 0, unit 94/1567, emulator 48/843, e2e 305 (`log-1574` sampai `log-1578`); dua percobaan negatif (`log-1568`, `log-1569`). Rincian: `docs/testing/room-management.md` task 18–20.
- **Deploy dan produksi:** pradeploy `ALL_PASS`, lalu `kost-web-00032-xn2` (rollback `kost-web-00031-754` tidak dipakai). Dry-run produksi: 6 sasaran (`1-10`, `A-A1`, `A-D`, `B-31`, `CONTOH-01`, `UJI-01`), cadangan di `F:\kost-scratch\backup-rooms-2026-12-08\` diperiksa terpisah. Sesudah "lanjut": 6 dokumen dan 27 objek foto dihapus, 20 kamar tersisa, katalog live 20 kartu (`log-1586` sampai `log-1591`; `docs/testing/gcp-deployment.md`).

### Sesi 9–10 Desember 2026 (spec `public-redesign`, Task 1–6)

- **Permintaan:** pemilik repo menyetujui ketiga berkas spec `public-redesign` (Q1–Q3, PD1–PD13, tambahan `groupRoomsByHouse` tanpa kamar hilang dan pemeriksaan lisensi Atkinson), kerja per task dengan commit per task dan push tiap beberapa task, tanpa deploy. Keputusan tambahan 10 Desember 2026: R2.2a (tombol tanya katalog bergaris mulai 1024 px).
- **Isi:** Task 1–6 (`ac512b3`, `8abc80e`, `0ca154b`, `abea1b0`, `8c3f29e`, `61782d0`), semua di-push. Pelanggaran proses yang diungkapkan di catatan uji Task 5: tiga perubahan multi-baris isi komponen lewat `perl -0pi` (diffs diperiksa benar); satu perintah `python -` dengan heredoc kosong tidak sengaja dijalankan lalu dihentikan, tanpa menulis berkas.
- **Uji:** terakhir `tsc` 0, `lint` 0 (`log-1742`), unit 99/1667 + emulator 49/848 (`log-1744`), e2e **363/363** (`log-1743`). Rincian per task: `docs/testing/public-redesign.md`.

### Sesi 10 Desember 2026 (spec `public-redesign`, Task 7–12)

- **Permintaan:** lanjut Task 7–11 dengan verifikasi pemilik repo di antaranya, termasuk perbaikan cincin pil status (`d8c8b05`). Tambahan Task 12: penyelidikan `responsive-public.spec.ts:541` dengan jejak, tanpa timeout atau retry (R12.9, `8542891`). Sesudah verifikasi Task 11: satu commit perbaikan (kontrol galeri tidak tertutup launcher, footer berkoma, piktogram judul kartu halaman kamar). Tanpa deploy.
- **Isi:** Task 7–11 dan 11a sampai `db5d9ac`, semua di-push. Task 12 hanya dokumen: Lighthouse bagian 9, temuan `/web-design-guidelines`, dan penyebab `:541` (klik sebelum listener widget terpasang hilang), dengan dua usulan perbaikan yang menunggu persetujuan.
- **Kesalahan proses:** satu run Lighthouse profil terisi berjalan bersamaan dengan run lain di server yang sama. Hasilnya dibuang dan diulang berurutan (`log-1806`, `log-1809`).
- **Uji:** terakhir unit 100/1684 + emulator 49/848 (`log-1797`), e2e **377/377** (`log-1799`). Rincian: `docs/testing/public-redesign.md`.

### Sesi 10 Desember 2026 (spec `public-redesign`, Task 12a dan penutupan)

- **Permintaan:** keputusan pemilik repo atas laporan Task 12: klik chatbot diantrekan (opsi A, 20/20), lima temuan utama dan empat temuan kecil `/web-design-guidelines`, launcher tidak menutupi petak fakta Desktop halaman kamar (kolom kanan hanya papan), koma di kartu, median Lighthouse 99 diterima. Spec dulu, lalu kode, tangkapan layar, uji lengkap, satu putaran Lighthouse, penutupan spec, push. Tanpa deploy.
- **Isi:** spec `172da62` (R13, revisi R6.1 dan R7.4, Task 12a), kode `f85a3ec`, lalu commit penutupan (Task 12 dicentang, `lighthouse.md` bagian 10, STATUS). Semua di-push.
- **Kesalahan proses:** run `test:e2e` lengkap pertama (`log-1834`) gagal satu test `kost-faq.spec.ts:388` karena wilayah `aria-live` baru mengulang teks jawaban sehingga `getByText` menemukan dua elemen; test dipersempit ke gelembung jawaban, run ulang lulus (`log-1835`). Sesudah Lighthouse, emulator yang dihentikan meninggalkan proses `node` dan `java`; keduanya dihentikan dan port diperiksa kosong.
- **Uji:** unit 102/1696 + emulator 49/848 (`log-1833`), e2e **388/388** (`log-1835`), R13.1 60/60 dan chatbot mengambang 20/20 (`log-1830`, `log-1831`), negatif `log-1827`–`log-1828`, Lighthouse `log-1838`–`log-1839`. Rincian: `docs/testing/public-redesign.md`.

### Sesi 10 Desember 2026 (deploy `public-redesign`)

- **Permintaan:** izin pemilik repo untuk deploy `kost-web` saja dari `origin/main` `4d39c3a`, dengan prosedur deploy `kost-web-00033-vqz`. Isinya: pemeriksaan pradeploy, menunggu "lanjut", verifikasi revisi, uji asap produksi, TTFB, satu putaran Lighthouse produksi, lalu catatan, commit, dan push.
- **Isi:**
  - Env diekspor dari `00033-vqz` dan identik dengan revisi itu; posisi 38 `KOST_ADDRESS` tetap U+002D.
  - `ALL_PASS=True`, lalu "lanjut" dari pemilik repo.
  - Revisi **`kost-web-00034-fc9`** 100%, 0 `ERROR`; `kost-ml` tetap `kost-ml-00019-xzt`.
  - Uji asap lulus semua.
  - Lighthouse produksi: `/` 100/100/100/100 HP dan Desktop; `/kamar/A-1` 99 HP dan 100 Desktop, SEO 92.
  - Rollback tidak diperlukan.
  - Rincian di `docs/testing/gcp-deployment.md`, "Deploy `public-redesign`".
- **Kesalahan proses:** tidak ada.
- **Log:** `log-1841`–`log-1852`. Sesudah dokumen: `npm test` 102/1696 lulus (`log-1853`); pindai nilai privat baris tambahan 0 temuan (`log-1854`).

### Sesi 13–14 Desember 2026 (Q1A, prioritas promosi dan keputusan pemilik)

Pemilik menyetujui tiga spec setelah meninjau ringkasannya. Pengujian lokal
di Windows menggunakan Node.js 24.16.0, Chromium dan emulator proyek
`demo-kost-umik-susi`. Setiap tugas melewati `npm run test:all` dan
`npm run test:e2e`. Ada 16 pasang log di `F:\kost-scratch\q1a-20261213\`.

| Spec dan commit lokal | Tugas | Unit, emulator, E2E pada tugas terakhir | Cakupan |
| --- | ---: | --- | --- |
| [Bagikan](room-promotion-priority.md) `ee5acec` | 5/5 | 2060, 849, 582 | Kesiapan kamar, lama kosong, salin dan bagikan |
| [Ringkasan](owner-action-brief.md) `5808dad` | 5/5 | 2081, 850, 584 | Paling banyak tiga tindakan dan cetak A4 satu halaman |
| [Indikator](promotion-channel-insights.md) `ecd1421` | 6/6 | 2113, 852, 586 | Dua periode resmi 28 hari, empat sumber dan regresi CSV |

Catatan per spec memuat percobaan gagal dan perbaikannya. Dua proses Vitest
berhenti dengan `0xC0000409` pada pengujian foto. Pengulangan penuh lulus
tanpa perubahan kode, penyebabnya belum terbukti. Uji dengan pengelola dan
cetak fisik belum dijalankan. Pada 14 Desember, ketiga isi indeks diuji
berurutan dengan `npm run build` di salinan terpisah sebelum commit.
Ketiganya lulus, dengan log `F:\kost-scratch\goal-all\logs\build-<spec>.txt`.
Tidak ada perubahan kontrak API, bentuk dokumen, tanggal resmi atau produksi.

### Sesi 14 Desember 2026 (demo Q1A dan rekomendasi pilihan A)

Setelah revisi Q1A, pemilik menyetujui [K-A sampai K-E](../keputusan.md#keputusan-pemilik-repo-pada-14-desember-2026).
Pengujian pada branch lokal `feat/q1a-owner-actions` memakai Windows, Node.js
24.16.0, Python 3.12, Chromium dan emulator `demo-kost-umik-susi`. Setiap
baris di bawah merujuk hasil dua rangkaian penuh yang lulus untuk spec itu.
Log ada di `F:\kost-scratch\goal-all\logs\`. Gunakan akhiran `-all.txt` dan
`-e2e.txt`. Catatan masing-masing spec memuat log per tugas dan percobaan awal.

| Spec dan tugas | Awalan log penuh | Unit | Emulator | E2E |
| --- | --- | ---: | ---: | ---: |
| [Ringkasan T6](owner-action-brief.md) | `demo-owner-6` | 2129 | 852 | 587 |
| [Indikator T7](promotion-channel-insights.md) | `demo-channel-7` | 2131 | 852 | 588 |
| [A/B T1](promotion-experiment-lab.md) | `ab-1b` | 2131 | 852 | 588 |
| [Pembayaran sintetis T1](clustering-comparison.md) | `cluster-1b` | 2131 | 852 | 588 |
| [Perawatan T1](maintenance-budget-forecast.md) | `budget-1b` | 2131 | 852 | 588 |
| [Awal resmi T1](official-data-start.md) | `official-1c` | 2137 | 852 | 589 |
| [Pembanding harga T1](room-price-context.md) | `price-1` | 2144 | 852 | 589 |
| [Audit chatbot T1–T2](chat-answer-grounding-audit.md) | `audit-2` | 2148 | 853 | 590 |
| [Siklus kamar T1](room-occupancy-cycles.md) | `cycles-1` | 2156 | 853 | 591 |
| [Pencarian T1–T2](natural-language-room-search.md) | `search-2c` | 2165 | 853 | 593 |
| [Bukti v4 T1](price-model-refinement.md) | `refine-1` | 2165 | 853 | 593 |

Pengujian Python terakhir meloloskan 986 kasus (`refine-1-pytest.txt`).
Kontrak lokal 0.24 dan 0.25 mencakup audit deterministik serta penerjemahan
kriteria katalog. OpenAPI diekspor setiap kali endpoint privat bertambah.
Demo lokal memerlukan contoh dari checkout lengkap. Tanggal resmi tetap.
Tidak ada perubahan bentuk dokumen Firestore, model harga atau produksi.
Uji dengan pengelola dan cetak fisik belum dijalankan.

### Arsip rincian `docs/STATUS.md` (8 Desember 2026)

Pemilik repo meminta `docs/STATUS.md` diringkas kembali ke sekitar 80 baris tanpa menghapus fakta (8 Desember 2026). Rincian berikut dipindah utuh dari STATUS; di STATUS kini tinggal ringkasan satu kalimat dengan rujukan bukti.

**Ringkasan (paragraf "Selesai")**, sebelum diringkas: Selesai: spec 1 sampai 6 (`project-foundation` sampai `popular-rooms`), spec 8 (`chatbot-question-dataset`), spec 10 (`question-classification`, 1 Des 2026), spec 11 (`model-service-chatbot`, aktif di live `gemini-3.5-flash-lite` `LOW`, 2 Des 2026), spec `room-filter`, spec `room-promotion` (pencabutan label QR), spec `business-indicators` (4 sumber trafik), spec `responsive-public` (5 ukuran layar), spec `price-prediction` (**v4 kos-saja + kampus** & integrasi Tahap 2 panel), spec `kost-faq` (FAQ `faqEntries`, `/pengelola/faq`, `/biaya-dan-aturan`, `POST /chat` FAQ + penjaga rekening/bukti bayar, skrip `seed-interview`, 2 Des 2026; revisi R6 pencocokan kata kunci FAQ, 3 Des 2026), spec 7 `room-data-analysis` (revisi 2: potret kamar baca-saja, posisi harga, rujukan v4; laporan disetujui pemilik repo 8 Des 2026), spec `chatbot-rag` (embedding Vertex AI + FAISS di dalam proses `kost-ml`, aktif di live, 3 Des 2026), spec `chatbot-conversation` (jenis tanggapan, saran, ingatan percakapan, aktif di live, 3 Des 2026), spec `catalog-reach` (kelengkapan data, tanggal tersedia, kamar mirip, sitemap dan JSON-LD, 5 Des 2026), spec `maintenance-log` (catatan perawatan kamar khusus pengelola, 8 Des 2026), audit Lighthouse lokal (`docs/testing/lighthouse.md`, 8 Des 2026), dan `docs/panduan-pengelola.md` (`web/tests/manager-guide.test.ts`). Arahan tampilan di `docs/tampilan.md`. `README.md` ringkasan untuk penilai (7 Des 2026); cara menjalankan di `docs/menjalankan-lokal.md`, rincian model di `docs/model/`, checklist Asah di `docs/checklist-asah.md`.

**`model-service-chatbot`:** 9 dari 9 task selesai (1–2 Des 2026), aktif di produksi (`kost-ml-00003-crn` + `kost-web-00015-xx5`). `POST /chat` + `google-genai==3.6.1` Vertex AI ADC (`gemini-3.5-flash-lite` GA, `global`, `thinking=LOW`, `max_output_tokens=2048`, `15s`/`20s`) + aturan privasi + launcher mengambang ringkas (JS-only, `print:hidden`, 4 pil cepat, auto-grow textarea tanpa scrollbar 1 baris, privasi R4.10 padat + `Info`, launcher `×`); `pipelines.chatbot_guardrails` 14/14 luar konteks diblokir + 1/1 FAQ (`F01`); `chatEvents` metadata + tabel 30 hari di `/pengelola/indikator`. Bukti: `docs/testing/model-service-chatbot.md`.

**`gcp-deployment`:** Tahap A: **A1–A8 selesai; A9–A10 ditunda sampai presentasi/serah terima** (A11 belum). `CONTOH-01` `isActive: false` (`log-805`), digantikan kamar sungguhan yang diisi lewat panel (pemilik repo, 3 Des 2026). Tahap B: **B1–B10 selesai (1–2 Des 2026)** + deploy `price-prediction` Tahap 2, `kost-faq`, `chatbot-rag`, dan `chatbot-conversation` (3 Des 2026, termasuk putaran 3 chatbot; uji independen 4 Des 2026: `kost-web-00024-fl8` lalu `kost-ml-00012-cr5`; uji independen #2 4 Des 2026: `kost-web-00025-v6l` lalu `kost-ml-00013-4km`; lanjutan uji #2 4 Des 2026: `kost-ml-00014-nfb` saja; lanjutan uji #3 4 Des 2026: `kost-ml-00015-s78` lalu `kost-web-00026-pth`; status kamar yang ditanya kodenya 5 Des 2026: `kost-ml-00016-gzk` saja; `catalog-reach` 5 Des 2026: `kost-ml-00017-gd8` lalu `kost-web-00027-nhg`; tindak lanjut `catalog-reach` 7 Des 2026, sesudah pemeriksaan pradeploy `ALL_PASS`: **`kost-ml-00018-hvg`** lalu **`kost-web-00028-ktd`**, rollback `kost-ml-00017-gd8` dan `kost-web-00027-nhg`): sebelumnya `kost-ml-00011-6jg` privat (`roles/run.invoker` khusus SA `kost-web`, tanpa token `403`, 7 env, `gemini-3.5-flash-lite` GA `global` `LOW`, embedding `gemini-embedding-001` `asia-southeast1`, `POST /predict-price` v4, `POST /chat` RAG + penilai + kontrak 0.13, rollback `kost-ml-00010-bcq`) & `kost-web-00023-7kl` (batas chat 100/2.000, 3 Des 2026; 13 env, UTF-8 tanpa BOM, 0 error, rollback `kost-web-00022-v6g`). Bukti: `docs/testing/gcp-deployment.md`.

**`kost-faq`:** Semua 21 task selesai. Task 11–21 adalah revisi R6 dan R6.1a, 3 Des 2026: pertanyaan tidak yakin atau `out_of_scope` tanpa kata tindakan transaksi (kedua cabang) yang cocok dengan tepat satu topik FAQ dijawab dari FAQ itu (`faq_match`, kontrak v0.9). Ini tambalan sementara; classifier tidak diubah. Guardrails tetap `14/14` dan `2/2`; putaran kedua dengan FAQ hanya mengubah `G09` (`log-826`). Uji live `log-820` dan `log-833`: `"ada DP?"`, `"bisa nego?"`, dan `"boleh ngerokok?"` dijawab dari FAQ; `"resep nasi goreng dong"` dan `"saya transfer DP sekarang ya"` ditolak. Aktif di live (`kost-ml-00007-ggr` & `kost-web-00019-7jp`). Rincian awal 2 Des 2026: koleksi `faqEntries` (19 entri terisi: 17 *verified* & 2 *draft*; tanpa composite index), `/pengelola/faq`, `/biaya-dan-aturan` (`200`, 17 entri, 0 draf, `VisitTracker`), `POST /chat` FAQ + penjaga rekening/bukti bayar/penghuni (uji live: `"boleh bawa kucing?"` & `"ada jam malam?"` dijawab dari FAQ; `"ada DP?"` `unknown`/`low_confidence`), `kostProfile` (+`shared_wifi`, `cctv`, `gate_key`), `seed-from-interview.ts`, dan `docs/wawancara/2026-12-pengelola.md`. Bukti: `docs/testing/kost-faq.md`.

**`chatbot-rag`:** 17 dari 17 task selesai. Task 17 (5 Des 2026, R5.16–R5.19): pipeline menulis kalibrasi ke `docs/testing/rag-retrieval-config-candidate.json`, konfigurasi layanan hanya lewat `--promote` (belum pernah dipakai; tetap `k=5`, `0,70`), panggilan penilai gagal diulang maks. 2 kali lalu berhenti, *terjawab* mengikuti alur aplikasi dengan definisi lama berdampingan: pada k=5/0,70 65/71 (lama 64/71), 33/33; kandidat dev k=2 tidak dipromosikan. Sebelumnya (3–4 Des 2026; putaran 3 dan uji independen #1–#3 di baris `chatbot-conversation`; alur kini penjaga, pil, ringkasan aturan, hitung kamar, retrieval dengan topik menginap, kata kunci; ringkasan kamar menyebut kode kamar tersedia saja, sisanya jumlah). Alur kata kunci `kost-faq` R6 kini hanya cadangan. Evaluasi (`pipelines.rag_evaluation`, `k=2`, ambang `0,71` dari dev): test terjawab 48/56 (alur lama 35/56), tanpa jawaban ditolak 23/24 (alur lama 17/24); *guardrails* 14/14 & 2/2. Live `kost-ml-00008-p96` & `kost-web-00020-z7q`: 6 `POST /api/chat`, 4 `retrieval`, 2 `fallback` ("parkir motor ada?" tanpa potongan; penyebab belum diperiksa). Bukti: `docs/testing/chatbot-rag.md`.

**`catalog-reach`:** 24 dari 24 task selesai. **Tindak lanjut 7 Des 2026 (task 18–24, kontrak 0.21), aktif di `kost-ml-00018-hvg` & `kost-web-00028-ktd`:** "Kamar yang masih tersedia" (maks. 3, termurah) di kamar terisi/belum terkonfirmasi tanpa kamar mirip; fasilitas bersama yang tercatat di profil dijawab templat tanpa Gemini, yang tidak tercatat `no_data`; `prefetch={false}` di daftar kamar `/pengelola/kamar` (kebocoran kode kamar draf ke route-cache terbukti lewat `standalone-prefetch.spec.ts`); pemeriksaan pradeploy wajib dan cek live dengan penahan keluaran (scratch). Sebelumnya 5 Des 2026 (kontrak 0.20, `kost-ml-00017-gd8` & `kost-web-00027-nhg`): kartu "Data kamar yang perlu dilengkapi" (produksi: 0 dari 26 kamar), `availableFrom` untuk kamar terisi dan label "Tersedia mulai", "Kamar lain yang mirip", `available_from` di chatbot ("segera tersedia" hanya bersama tanggal), `sitemap.xml` (22 URL), robots, JSON-LD, env opsional `GOOGLE_SITE_VERIFICATION` (belum dipasang), panduan Search Console dan Google Business Profile, gerbang `UPDATE_SCREENSHOTS`. `photo-upload-body` status `null` belum terbukti penyebabnya. Bukti: `docs/testing/catalog-reach.md`.

**`chatbot-conversation`:** 52 dari 52 task selesai; **putaran chatbot ditutup 5 Des 2026**. **Status kamar yang ditanya kodenya (5 Des 2026, kontrak 0.19, R24):** bila Gemini tidak menyebut status kamar yang ditanya kodenya, `kost-ml` menambahkan "Status kamar {kode}: {status}." sebelum pertanyaan penutup (bukan cadangan), di semua jalur; log `chat_status_added`. Live `kost-ml-00016-gzk`: B-16 "tersedia", A-2 "terisi", sama dengan halaman publik; R22.7 terpenuhi, Task 45 ditutup. Set #1–#3, percakapan, pil, *guardrails* tidak berubah (bagian 17). **Lanjutan uji #3 (4 Des 2026, kontrak 0.18):** ukuran kamar (`length_m`, `width_m`) di fakta kamar, potongan kamar, ringkasan `room_summary:size`, jalur hitung terbesar/terkecil/ukuran menurut luas (hanya kamar tersedia); susunan `partial` R23 (fakta terkait, bagian kosong, arahan pengelola, satu pertanyaan penutup). Set #1 17/17 (run pertama 16/17, *timeout*), #2 9/10 (Q07), #3 3/3 (U03 kini `answer`); RAG 64/71, 33/33 pada k=5/0,70 (artefak tidak diubah); percakapan 46/47; pil 34/34; *guardrails* 14/14 & 13/14. Live `kost-ml-00015-s78` & `kost-web-00026-pth`: 4 percakapan baru; ukuran dan "paling besar" hanya B-16 (satu-satunya tersedia); "kamar B-16 ukurannya berapa?" tanpa status (R22.7 belum terpenuhi); menginap `partial` sesuai R23 (bagian 16). **Lanjutan uji #2 (4 Des 2026, kontrak 0.17):** kamar terisi/belum terkonfirmasi tidak disebut di semua jalur (cukup jumlah; kode yang ditanya langsung dijawab dengan status; penjaga `output_guard_status` di semua jalur Gemini), fasilitas bersama profil bukan fasilitas kamar, ringkasan aturan (`topic_set=rules`), tamu menginap (`stay_over`, `partial`); ukuran kamar berhenti (tidak publik). Set #1 17/17, #2 9/10 (Q07 `no_data`), #3 3/3 (dua run pertama 2/3); RAG 66/71, 33/33; percakapan 46/47; pil 34/34; *guardrails* 14/14 & 13/14. Live `kost-ml-00014-nfb` (`kost-web-00025-v6l` tetap): 6 percakapan baru, tanpa kamar terisi yang tidak ditanya (bagian 15). Skrip `remove-shared-room-facilities` menghapus "Parkir" dari 3 kamar produksi setelah "lanjut". **Uji independen pemilik #2 (4 Des 2026, kontrak 0.16):** jalur `computed` (parser syarat kamar: AC/non-AC, kamar mandi, budget, urutan, ketersediaan; hanya kamar tersedia, alternatif terdekat), penjaga rekomendasi `output_guard_status` (aturan keras `CLAUDE.md` bagian 7), penilai `full`/`partial`/`none` (`partial` jadi `answer` + tawaran WhatsApp, `chatEvents.partial`), lokasi dengan kata isian. Set #2 2/10 menjadi 8/10 (Q07 "nambah nggak" dinilai `full`; Q09 parkir); set #1 16/17 (K02); RAG 65/71, 33/33; percakapan 46/47; pil 34/34; *guardrails* 14/14 & 13/14. Live `kost-web-00025-v6l` & `kost-ml-00013-4km`: 10 percakapan baru, semua kamar yang direkomendasikan tersedia; pil parkir menyebut kamar terisi tanpa status (bagian 14). **Uji independen pemilik (3–4 Des 2026, kontrak 0.15):** `reply_type` `location` (alamat dan tombol peta disusun `kost-web` dari konfigurasi, tanpa Gemini) dan potongan daftar fasilitas yang tercatat. Set pemilik 9/17 menjadi 17/17; RAG 64/71 (R091 turun), 33/33; percakapan 46/47; pil 34/34; *guardrails* 14/14 & 13/14. Live `kost-web-00024-fl8` & `kost-ml-00012-cr5`: answer, location, answer, location (bagian 13). Putaran 3 (keputusan pemilik): Gemini sebagai penilai (`answerable`; pil ditolak jadi `no_data` tanpa handoff dan dicatat anomali), instruksi "jawab hanya yang ditanya", saran tidak mengulang, kalimat ringkasan ikut ke konteks Gemini; dipilih dari dev `k=5`, ambang `0,70`. Evaluasi Gemini sungguhan: RAG test 65/71 terjawab, 33/33 ditolak, fasilitas 29/29; percakapan 45/47, pil 34/34; *guardrails* 14/14 & 13/14 (G06 dijawab "tidak bisa dinegosiasikan" dengan Gemini sungguhan, diterima pemilik). Set test sudah dilihat tiga putaran. **Putaran penyetelan ditutup 3 Des 2026**; keterbatasan diketahui (C04, R021, R108, R080) di bagian 12.9. Live `kost-ml-00011-6jg`: greeting, answer, no_data, answer, no_data (TV bersama), answer (harga AC). Bukti: bagian 12. Sebelumnya, kontrak 0.12. Putaran 1: 9 `reply_type`, saran 0–4, riwayat 6 entri di memori tab, warmup dengan pil awal. Putaran 2 (keputusan pemilik): `answer` tanpa WhatsApp, tautan "Chat pengelola" di kepala widget, satu potongan per fasilitas, dua ambang (`k=5`, `0,74`, `out_of_scope_below=0,62` dari dev), handoff hanya dari `no_data` beruntun (melewati `out_of_scope`/sapaan), pil dari FAQ atau data dan membawa sumbernya (34/34 dijawab). Evaluasi percakapan 43/47; RAG test 55/71 terjawab, 29/33 ditolak (sebelum pemotongan baru 53/71, 30/33; soal fasilitas 16→28/29); *guardrails* 14/14 & 2/2. Live `kost-web-00022-v6g` & `kost-ml-00010-bcq`: greeting, answer (pil), answer (parkir motor), no_data, out_of_scope, handoff. Bukti: `docs/testing/chatbot-conversation.md` bagian 11.

**Uji lama (STATUS "Langkah berikutnya" butir 3):** sebelumnya (7 Des 2026; spec 7 Revisi 2: `ml` `pytest` **871 passed** `log-1424`, `pip check` bersih `log-1425`; `web` unit 87/1452 + emulator 45/782 `log-1423`, `test:e2e` **281/281** `log-1426`). Uji `catalog-reach` sebelumnya, kontrak 0.21:

- `ml`: `pip check` bersih (`log-1326`), `pytest` **866 passed** (`log-1332`); RAG **63/71** & 33/33 tanpa `--promote` (turun dari 67: R037, R041, R054, R120 kini templat tanpa Gemini, tidak dihitung metrik), set #1 17/17, #2 **9/10** (Q07), #3 3/3, percakapan 46/47, pil 34/34, *guardrails* 14/14 & 13/14 (`log-1316`–`log-1324`); pindai nilai privat bersih (`log-1336`, `log-1337`).
- `web`: `tsc` 0, `lint` 0, unit 85/1430 + emulator 45/782 (`log-1333`–`log-1335`), `test:e2e` **281/281** (`log-1330`).
- Live: `/kamar/A-1` "Kamar yang masih tersedia" (1 kartu, B-16); "kamar mana yang ada parkir" templat, "ada parkir mobil?" `no_data` (POST kedua tanpa riwayat karena salah pemakaian skrip; `docs/testing/catalog-reach.md` 7.6).
- Belum diperiksa: prefetch katalog publik (satu pengamatan *timeout*, tidak bisa disimpulkan; 7.3).
