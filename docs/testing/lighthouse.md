# Audit Lighthouse — halaman publik

Audit kecil tanpa spec, atas keputusan pemilik repo 8 Desember 2026. Skor di bawah berasal dari build produksi **lokal** dengan Firebase Emulator dan data simulasi, bukan dari layanan live. Skor live bisa berbeda (jaringan, Firestore sungguhan, Cloud Run).

## 1. Cara ukur

- Kode: `main` setelah commit `25ea77f` (sebelum), lalu dengan perbaikan di bagian 3 (sesudah).
- Lighthouse **13.7.0** lewat `npx -y lighthouse@13.7.0`, tidak ditambahkan ke `package.json`. Chrome sistem (HeadlessChrome 158, `--headless=new`), Windows 11, laptop pemilik repo.
- Build: `npm run build` lalu `node e2e/prepare-standalone.mjs`, dijalankan dengan `node .next/standalone/server.js` di `localhost:3200`.
- Data: emulator `demo-kost-umik-susi`, 6 kamar simulasi berkode `CONTOH-01` sampai `CONTOH-06` (3 tersedia, 2 terisi, 1 belum terkonfirmasi), masing-masing 2 foto dari `data/simulated/foto-contoh.jpg`, dan 4 FAQ simulasi. Nilai konfigurasi dummy seperti `web/e2e/env.ts`; `ML_BASE_URL` menunjuk port lokal yang mati.
- Halaman: `/`, `/kamar/CONTOH-01`, `/biaya-dan-aturan`. Mode HP (bawaan Lighthouse, throttling simulasi) dan desktop (`--preset=desktop`), 3 putaran per halaman per mode; tabel memakai median.
- Laporan lengkap (JSON dan HTML) disimpan di luar repo: `F:\kost-scratch\lighthouse\before\`, `after\`, dan `after-extra\`. Skrip pengukuran juga di folder itu. Ringkasan skor: `log-1515` (sebelum), `log-1521` dan `log-1524` (sesudah); daftar audit yang belum lulus: `log-1516` dan `log-1522`.

## 2. Skor (median 3 putaran)

Urutan skor: Performance / Accessibility / Best Practices / SEO. LCP dalam milidetik.

| Halaman | Mode | Sebelum | LCP sebelum | Sesudah | LCP sesudah |
| --- | --- | --- | --- | --- | --- |
| `/` | HP | 99 / 100 / 96 / 92 | 1.688 | 99 / 100 / 100 / 92 | 2.224 |
| `/` | Desktop | 100 / 100 / 96 / 92 | 254 | 100 / 100 / 100 / 92 | 252 |
| `/kamar/CONTOH-01` | HP | 100 / 100 / 96 / 92 | 1.285 | 99 / 100 / 100 / 92 | 2.046 |
| `/kamar/CONTOH-01` | Desktop | 100 / 100 / 96 / 92 | 311 | 100 / 100 / 100 / 92 | 313 |
| `/biaya-dan-aturan` | HP | 100 / 100 / 96 / 91 | 756 | 99 / 100 / 100 / 91 | 757 |
| `/biaya-dan-aturan` | Desktop | 100 / 100 / 96 / 91 | 207 | 100 / 100 / 100 / 91 | 208 |

LCP mode HP untuk `/` dan halaman kamar terbelah dua kelompok di setiap rangkaian: sekitar 1,29 detik atau sekitar 2,0–2,4 detik. Halaman kamar tidak tersentuh perbaikan apa pun, tetapi tetap ikut bergeser, jadi perbedaan median LCP di atas dianggap variasi antarputaran di mesin ini, bukan akibat perbaikan (asumsi; tidak dibuktikan lebih jauh). Lima putaran HP tambahan sesudah perbaikan (`after-extra`, `log-1524`): `/` median Performance 100 dengan LCP 1.286 ms; halaman kamar median 99 dengan LCP 2.063 ms.

## 3. Temuan yang diperbaiki

| Temuan | Halaman | Perbaikan | Bukti |
| --- | --- | --- | --- |
| `errors-in-console`: `/favicon.ico` 404 di setiap halaman (Best Practices 96) | semua | `web/app/icon.svg`: tanda logo kepala katalog yang sudah ada (ikon rumah putih di kotak warna `accent`), tanpa warna atau gambar baru. Next.js menambahkan `<link rel="icon">`. | Best Practices 100 di semua halaman dan mode; `web/tests/site-icon.test.ts` |
| `lcp-discovery-insight`: foto kartu pertama, elemen LCP di HP, tanpa `fetchpriority=high` | `/` | Kartu pertama katalog memakai `fetchPriority="high"`, kartu lain tidak. Pemuatan eager tiga kartu pertama tetap. | Audit lulus sesudah perbaikan; `web/tests/room-card.test.ts` |

Accessibility sudah 100 di semua halaman sebelum perbaikan. Tidak ada temuan label, kontras, atau `alt`.

## 4. Dilaporkan, tidak diperbaiki

- **Meta description tidak terbaca Lighthouse (SEO 91–92).** Deskripsi ada di setiap halaman, tetapi Next.js 16 mengalirkan metadata ke `<body>` untuk agen pengguna yang bukan bot terbatas. Untuk WhatsApp dan Bingbot, deskripsi ada di `<head>` (diperiksa dengan `curl`; e2e pratinjau tautan juga memeriksa WhatsApp). Googlebot juga menerima versi yang dialirkan, karena Next.js menganggapnya menjalankan JavaScript. Memaksa metadata selalu di `<head>` (`htmlLimitedBots`) mengubah cara render untuk semua pengunjung, jadi tidak termasuk perbaikan kecil. Keputusan diserahkan ke pemilik repo.
- **Pergeseran tata letak di `/` (CLS 0,352) pada 2 dari 5 putaran HP tambahan.** Putaran lain CLS 0. Kartu "Paling banyak ditanyakan" sudah tampil di bawah teks memuat katalog yang hanya satu baris, lalu terdorong ke bawah saat daftar kamar selesai dialirkan setelahnya. Urutan selesainya kedua bagian tidak tetap. Perbaikannya butuh status memuat katalog yang menyediakan tinggi kira-kira daftar kamar, atau urutan pengaliran lain. Itu mengubah tampilan status memuat di `docs/tampilan.md`, jadi hanya dilaporkan. Asumsi, belum dibuktikan: pergeseran ini sudah ada sebelum audit, karena perbaikan di bagian 3 tidak mengubah urutan pengaliran. Tiga putaran HP sebelum perbaikan tidak menunjukkannya.
- **JavaScript tidak terpakai (sekitar 50 KiB), JavaScript lama (14 KiB), CSS yang menahan render (9 KiB).** Berasal dari bundel framework dan build Tailwind. Mengubahnya berarti mengubah konfigurasi build, bukan perbaikan kecil.
- **`bf-cache`.** Halaman publik dikirim `Cache-Control: no-store` sesuai rancangan (data kamar selalu terbaru). Lighthouse menandainya "Not actionable".
- **`image-delivery-insight` 9 KiB, halaman kamar desktop.** Thumbnail galeri memakai `thumb.webp` 480 px untuk kotak kecil. Penghematannya kecil dan perlu turunan foto ukuran baru.

## 5. Gerbang `web` sesudah perbaikan

| Langkah | Log | Hasil |
| --- | --- | --- |
| Unit terfokus (`room-card`, `site-icon`, `structure`) | `log-1517` | 34/34 lulus |
| `npm run build`, `prepare-standalone` | `log-1518`, `log-1519` | berhasil |
| `tsc --noEmit` | `log-1525` | 0 error |
| `npm run lint` | `log-1526` | 0 masalah |
| `npm run test:all` | `log-1527` | Unit 91 berkas / 1.532 test, emulator 47 berkas / 830 test, semua lulus |
| `npm run test:e2e` | `log-1528` | 292/292 lulus |
| `npm test` setelah laporan ini ditulis | `log-1529` | 91 berkas / 1.532 test lulus |
