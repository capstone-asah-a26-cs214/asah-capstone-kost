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
