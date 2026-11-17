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
