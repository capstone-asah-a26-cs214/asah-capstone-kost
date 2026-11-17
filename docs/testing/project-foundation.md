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
