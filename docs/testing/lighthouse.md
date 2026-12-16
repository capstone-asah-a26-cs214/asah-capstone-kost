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

## 4. Temuan lain

- **Meta description tidak terbaca Lighthouse (SEO 91–92). Diputuskan pemilik repo 8 Desember 2026: dibiarkan** (`docs/keputusan.md`, baris "Meta description dialirkan"). Deskripsi ada di setiap halaman, tetapi Next.js 16 mengalirkan metadata ke `<body>` untuk agen pengguna yang bukan bot terbatas. Untuk WhatsApp dan Bingbot, deskripsi ada di `<head>` (diperiksa dengan `curl`; e2e pratinjau tautan juga memeriksa WhatsApp). Googlebot juga menerima versi yang dialirkan, karena Next.js menganggapnya menjalankan JavaScript. Memaksa metadata selalu di `<head>` (`htmlLimitedBots`) mengubah cara render untuk semua pengunjung. Skor SEO Lighthouse 91–92 adalah akibat keputusan ini: Lighthouse hanya membaca `<head>`.
- **Pergeseran tata letak di `/` (CLS 0,352) pada 2 dari 5 putaran HP tambahan. Diperbaiki atas keputusan pemilik repo 8 Desember 2026**, lihat bagian 6. Penyebabnya: kartu "Paling banyak ditanyakan" (dan bagian kontak) sudah tampil di bawah teks memuat katalog yang hanya satu baris, lalu terdorong ke bawah saat daftar kamar selesai dialirkan setelahnya. Urutan selesainya bagian-bagian itu tidak tetap.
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

Revisi ini dideploy sebagai `kost-web-00030-x5v` (`docs/testing/maintenance-log.md` bagian 6).

## 6. Perbaikan CLS di `/` (8 Desember 2026)

Keputusan pemilik repo 8 Desember 2026: bagian yang dimuat belakangan diberi ruang atau urutan yang tidak menggeser isi di atasnya, tanpa mengubah tampilan akhir; perubahan status memuat di `docs/tampilan.md` disetujui. Target: CLS terburuk di bawah 0,1.

**Perbaikan.** Batas Suspense tidak diubah: "Paling banyak ditanyakan" tetap punya batas sendiri (`popular-rooms` R4.1), dan kedua kueri tetap berjalan bersamaan. Yang diubah hanya tampilan memuat:

- `"Memuat daftar kamar…"` memesan tinggi minimal satu layar (`min-h-[100svh]`) di tempat daftar (Desktop: baris grid 3, selebar 4 kolom). Bagian di bawahnya tetap di luar layar selama daftar dimuat; saat daftar tiba, geserannya terjadi di luar layar dan tidak dihitung CLS.
- `"Memuat daftar paling banyak ditanyakan…"` diletakkan di tempat kartu akhir dan memesan tinggi sedikit di bawah kartu tanpa klik. Tinggi kartu tanpa klik diukur di build lokal (`log-1541`): 173 px di HP (360 dan 412 px), 130 px di tablet (768 px), 193 px di panel samping desktop (1280 px). Tinggi yang dipesan: 160, 128, dan 176 px.
- Uji: `web/tests/catalog-loading.test.ts`, `web/tests/most-asked-view.test.ts`, dan e2e `web/e2e/most-asked.spec.ts` "the loading views keep room". E2e membaca kelas tampilan memuat dari HTML pertama, lalu di 360, 768, dan 1280 px memeriksa: tinggi tampilan memuat daftar ≥ tinggi layar, dan tinggi tampilan memuat bagian ini ≤ kartu tanpa klik.

**Pengukuran.** Build produksi lokal, emulator, dan 6 kamar simulasi yang sama dengan bagian 1. Lighthouse 13.7.0 mode HP, 10 putaran per halaman. "Sebelum" memakai kode `7675f17`. Ringkasan: `log-1540` (sebelum), `log-1546` (sesudah); laporan di `F:\kost-scratch\lighthouse\cls-before\` dan `cls-after\`.

| Halaman (HP, 10 putaran) | CLS median sebelum | CLS terburuk sebelum | CLS median sesudah | CLS terburuk sesudah | LCP median sebelum | LCP terburuk sebelum | LCP median sesudah | LCP terburuk sesudah |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | 0,000 | **0,352** (1 dari 10 putaran) | 0,000 | **0,000** | 2.210 ms | 2.390 ms | 1.298 ms | 2.244 ms |
| `/kamar/CONTOH-01` | 0,005 | 0,005 | 0,003 | 0,007 | 1.287 ms | 2.144 ms | 2.021 ms | 2.164 ms |

Desktop `/`, 3 putaran sesudah perbaikan (cek regresi): CLS 0,001 di setiap putaran, LCP 248–268 ms, Performance 100.

**Catatan.**

- Target CLS terburuk di bawah 0,1 tercapai pada 10 putaran ini untuk kedua halaman.
- Sebelum perbaikan, pergeseran hanya muncul di 1 dari 10 putaran, jadi 10 putaran tanpa pergeseran saja belum membuktikannya. Bukti yang tidak bergantung pada kebetulan adalah uji e2e di atas: bagian di bawah daftar tidak mungkin terlihat selama daftar dimuat.
- LCP HP tetap terbelah dua kelompok (sekitar 1,29 detik atau sekitar 2,0–2,4 detik), seperti di bagian 2. Median halaman kamar sesudah perbaikan jatuh di kelompok atas, padahal halaman itu tidak diubah. Ini dianggap variasi antarputaran (asumsi, sama dengan bagian 2).
- Batas yang diketahui: bila hasil akhir lebih pendek dari satu layar (katalog kosong, gagal, atau saringan dengan sedikit kamar), bagian di bawahnya naik ke layar setelah daftar tiba. Katalog bawaan yang diukur tidak termasuk keadaan ini.

**Percobaan negatif.** `web/components/catalog/catalog-rooms.tsx` disalin ke `F:\kost-scratch\neg-catalog-rooms.tsx.bak`, lalu `min-h-[100svh]` dihapus dari `CATALOG_LOADING_CLASS`. `tests/catalog-loading.test.ts` gagal 1 test: "is the same status message, keeping at least one screen for the list" (`log-1552`). Berkas dikembalikan dari salinan, hash SHA-256 sama, dan test lulus lagi (`log-1553`).

**Gerbang `web`.**

| Langkah | Log | Hasil |
| --- | --- | --- |
| Unit terfokus | `log-1542` | 50/50 lulus |
| `npm run build`, `prepare-standalone` (sesudah perbaikan) | `log-1543`, `log-1544` | berhasil |
| `tsc --noEmit` | `log-1547` | 0 error |
| `npm run lint` | `log-1548` | 0 masalah |
| `npm run test:all` | `log-1549` | Unit 92 berkas / 1.537 test, emulator 47 berkas / 830 test, semua lulus |
| `npm run test:e2e` | `log-1550` | 295/295 lulus, termasuk 3 test "the loading views keep room" |
| `doc-links`, `evidence-map`, `repo-secrets`, `catalog-loading` setelah dokumen diperbarui | `log-1551` | lulus |

**Deploy dan uji live.**

| Langkah | Log | Hasil |
| --- | --- | --- |
| Pindai nilai privat | `log-1554` | Baris tambahan bersih (0 deret 10 digit, 0 tautan Maps, 0 URL); temuan hanya pada baris lama `docs/keputusan.md` dan `project-foundation.md` |
| Commit dan push | — | `2921730` |
| Pemeriksaan pradeploy `kost-web` | `log-1555` | `ALL_PASS=True` (13 env, 0 variabel emulator, 417 berkas unggahan, 0 terlarang) |
| Deploy B7 `kost-web` (env yang sama, `--service-account` `kost-web`) | `log-1556` | Revisi **`kost-web-00031-754`**, 100% trafik; rollback `kost-web-00030-x5v` tidak dipakai. `kost-ml` tidak berubah. |
| Uji live baca-saja (tanpa POST) | `log-1558` | `/health` 200; `/` 200, dengan kelas tampilan memuat baru di HTML pertama dan daftar kamar ada (percobaan pertama `log-1557` gagal karena nama variabel `$home` di skrip pemeriksa bentrok dengan variabel bawaan PowerShell; `/health` sudah 200) |

## 7. Sesudah `public-refresh` (9 Desember 2026)

Spec `public-refresh` (`.kiro/specs/public-refresh/`, R7.1) mensyaratkan skor `/` dan `/kamar/CONTOH-01` tidak turun dari kolom "Sesudah" bagian 2. Pengukuran ini juga mencakup `/biaya-dan-aturan`.

**Cara ukur.** Sama dengan bagian 1, kecuali kodenya: commit `0898440` (setelah Task 9 spec itu), dengan build `log-1637`. Datanya pun sama: seed `log-1638`, 6 kamar simulasi, profil kost kosong. Karena profilnya kosong, judul pembuka adalah judul umum dan butir listrik tidak tampil.

Laporan tersimpan di `F:\kost-scratch\lighthouse\public-refresh\` (3 putaran per halaman per mode, `log-1639`) dan `public-refresh-cls\` (10 putaran HP `/` dan halaman kamar, `log-1640`). Ringkasan ada di `log-1641` (skor) dan `log-1642` (CLS).

**Skor (median 3 putaran).** Urutan: Performance / Accessibility / Best Practices / SEO.

| Halaman | Mode | Dasar (bagian 2, sesudah) | `public-refresh` | LCP dasar | LCP `public-refresh` |
| --- | --- | --- | --- | --- | --- |
| `/` | HP | 99 / 100 / 100 / 92 | 100 / 100 / 100 / 92 | 2.224 | 930 |
| `/` | Desktop | 100 / 100 / 100 / 92 | 100 / 100 / 100 / 92 | 252 | 377 |
| `/kamar/CONTOH-01` | HP | 99 / 100 / 100 / 92 | 99 / 100 / 100 / 92 | 2.046 | 1.287 |
| `/kamar/CONTOH-01` | Desktop | 100 / 100 / 100 / 92 | 100 / 100 / 100 / 92 | 313 | 312 |
| `/biaya-dan-aturan` | HP | 99 / 100 / 100 / 91 | 99 / 100 / 100 / 91 | 757 | 755 |
| `/biaya-dan-aturan` | Desktop | 100 / 100 / 100 / 91 | 100 / 100 / 100 / 91 | 208 | 570 |

Tidak ada skor yang turun dari dasar.

**CLS dan LCP HP (10 putaran).**

| Halaman | CLS median | CLS terburuk | LCP median | LCP terburuk | Performance median / terendah |
| --- | --- | --- | --- | --- | --- |
| `/` | 0,000 | **0,000** | 914 ms | 923 ms | 100 / 93 |
| `/kamar/CONTOH-01` | 0,000 | 0,005 | 1.285 ms | 2.157 ms | 99,5 / 98 |

**Catatan.**

- **Elemen LCP `/` di HP berganti.** Sebelumnya foto kartu pertama (2.224 ms); kini paragraf pembuka (930 ms; 906–923 ms pada 10 putaran). Pembuka kini memakai bidang belakang dan judul besar, sehingga teks pembuka menjadi elemen terbesar di layar pertama HP.
- **Elemen LCP `/` di Desktop berganti.** Sebelumnya H1 (252 ms); kini foto kartu kedua (377 ms). Judul baru lebih pendek daripada judul lama, jadi foto kartu menjadi elemen terbesar. Skor Performance tetap 100.
- **`/biaya-dan-aturan` Desktop.** LCP 570 ms di dua putaran dan 208 ms di satu putaran; Performance tetap 100. Halaman ini hanya berubah warna (Task 7). Perbedaan ini dianggap variasi antarputaran (asumsi, tidak dibuktikan lebih jauh).
- **Satu putaran HP `/` dengan Performance 93** (putaran ke-10 dari 10). LCP-nya 923 ms dan CLS 0,000, sama dengan putaran lain. Median tetap 100.
- **CLS halaman kamar Desktop 0,017** di setiap putaran, sama dengan dasar (bagian 2, `after`). Sumbernya kartu "Bagikan kamar ini", yang tidak diubah spec ini.

## 8. Sesudah `public-refresh` Revisi 1: pembuka di HTML pertama (9 Desember 2026)

`public-refresh` Task 11 membuat route `/` blocking (`instant = false`). Judul dan butir fakta kini dirender sebelum HTML dikirim, tanpa ruang cadangan (`docs/keputusan.md`, baris "Pembuka katalog `/` di HTML pertama"). R7.1a meminta `/` diukur dengan profil kost kosong dan dengan profil terisi.

**Cara ukur.** Sama dengan bagian 1, dengan kode commit `b6c6063` dan build `log-1656` (route `/` = `ƒ`). Datanya pun sama: seed `log-1657`, 6 kamar simulasi, 4 FAQ.

- **Profil kosong:** 3 halaman × 2 mode × 3 putaran (`log-1658`), laporan di `F:\kost-scratch\lighthouse\public-refresh-r1\empty\`.
- **Profil terisi:** `gender` `putra` dan `electricityIncluded` `termasuk` diisi lewat skrip emulator `set-profile.mjs` (`log-1659`; HTML `/` sesudahnya memuat "Kost putra dekat kampus UPN Surabaya"). Lalu `/` diukur 2 mode × 3 putaran (`log-1660`), laporan di `...\public-refresh-r1\filled\`.
- Ringkasan skor, LCP, elemen LCP, CLS, dan TTFB: `log-1662`.

**`/` (median 3 putaran).** Urutan skor: Performance / Accessibility / Best Practices / SEO.

| Keadaan profil | Mode | Skor | LCP | Elemen LCP | CLS terburuk | TTFB |
| --- | --- | --- | --- | --- | --- | --- |
| Kosong | HP | 100 / 100 / 100 / 100 | 813 ms | paragraf pembuka (`p.max-w-[60ch]`) | 0,000 | 4 ms |
| Kosong | Desktop | 100 / 100 / 100 / 100 | 356 ms | foto kartu kedua (`CONTOH-02`, `img.block`) | 0,001 | 2 ms |
| `putra` + `termasuk` | HP | 100 / 100 / 100 / 100 | 849 ms | paragraf pembuka (`p.max-w-[60ch]`) | 0,000 | 2 ms |
| `putra` + `termasuk` | Desktop | 100 / 100 / 100 / 100 | 222 ms | H1 (`h1#catalog-hero-title`) | 0,001 | 2 ms |

**Halaman lain, profil kosong (median 3 putaran).**

| Halaman | Mode | Skor | LCP | CLS terburuk |
| --- | --- | --- | --- | --- |
| `/kamar/CONTOH-01` | HP | 99 / 100 / 100 / 92 | 1.964 ms | 0,005 |
| `/kamar/CONTOH-01` | Desktop | 100 / 100 / 100 / 92 | 316 ms | 0,017 |
| `/biaya-dan-aturan` | HP | 99 / 100 / 100 / 91 | 757 ms | 0,000 |
| `/biaya-dan-aturan` | Desktop | 100 / 100 / 100 / 91 | 207 ms | 0,001 |

**Catatan.**

- **Tidak ada skor yang turun** dari dasar bagian 2 maupun dari bagian 7.
- **SEO `/` naik dari 92 ke 100** pada kedua keadaan profil: audit `meta-description` kini lulus (skor 1; sebelumnya 0).
  - Penyebabnya: karena route `/` kini menunggu data sebelum mengirim HTML, Next.js menaruh metadata di `<head>`, tidak lagi dialirkan ke `<body>`. Pada HTML yang disimpan, `<meta name="description">` berada di byte 1.013 dan `</head>` di byte 2.221.
  - Halaman kamar dan `/biaya-dan-aturan` tidak berubah: SEO 92 dan 91, `meta-description` tetap 0. Keputusan "Meta description dialirkan" tetap berlaku untuk keduanya.
- **TTFB lokal 2–7 ms.** Firestore di sini adalah emulator lokal. Di Cloud Run, byte pertama `/` kini ikut menunggu pembacaan Firestore sungguhan, sebanyak yang belum diukur di sini. *Diukur live sesudah deploy `kost-web-00033-vqz` (9 Desember 2026, `docs/testing/gcp-deployment.md`): `/` median 146–163 ms hangat, `/biaya-dan-aturan` 98–99 ms; Lighthouse live tidak dijalankan.*
- **Elemen LCP.**
  - Desktop dengan profil terisi: H1 berjenis lebih panjang, sehingga menjadi elemen terbesar (222 ms).
  - Desktop dengan profil kosong: foto kartu kedua, seperti di bagian 7.
  - HP: paragraf pembuka pada kedua keadaan.
- **LCP HP halaman kamar** kembali jatuh di kelompok atas (1.964 ms; putaran: 1.964, 1.282, 2.114). Halaman itu tidak diubah Revisi 1. Ini variasi antarputaran yang sama dengan bagian 2 dan 6 (asumsi).
- **Performance 97** pada satu putaran HP profil terisi (putaran ke-3). LCP-nya 850 ms dan CLS 0,000, sama dengan putaran lain; median tetap 100.

## 9. Sesudah `public-redesign` (10 Desember 2026)

`public-redesign` Task 12 (R12.5). Tampilan publik Arah 2: papan `sign`, huruf Atkinson Hyperlegible khusus publik, jalur rumah dengan garis yang bergerak saat digulir, halaman kamar dan `/biaya-dan-aturan` baru, widget chat `sign`.

**Cara ukur.** Sama dengan bagian 1 dan 8:

- Kode: commit `db5d9ac` (sesudah Task 11a).
- Build: build `test:e2e` `log-1799` (route `/` tetap `ƒ`), standalone di `localhost:3200` (`start-server.ps1`).
- Data: seed `log-1804`, 6 kamar simulasi dan 4 FAQ.
- Lighthouse 13.7.0 lewat `npx -y`, HeadlessChrome 159.
- Profil kosong: 3 halaman × 2 mode × 3 putaran (`log-1805`, laporan di `F:\kost-scratch\lighthouse\public-redesign\empty\`), ringkasan `log-1807`.
- Profil terisi: `putra` + `termasuk` lewat `set-profile.mjs`; HTML `/` memuat "Kost putra dekat kampus UPN Surabaya". `/` diukur 2 mode × 3 putaran (`log-1809`, `...\public-redesign\filled\`), ringkasan `log-1810`.
- Run pertama profil terisi (`log-1806`) dibuang. Run itu berjalan bersamaan dengan tiga run Lighthouse lain di server yang sama, jadi waktunya tidak bisa dipercaya. Foldernya diberi nama `discarded-overlap-*` dan tidak dipakai di tabel.
- 10 putaran HP `/` profil kosong untuk CLS dan sebaran skor (`run-home-mobile-cls.ps1`, `log-1811`, `...\public-redesign\cls\`). Ditambah 3 putaran HP `/` dengan trace tersimpan (`--save-assets`, `...\public-redesign\trace-home\`). Analisis keduanya di `log-1808` dan `log-1812`.

**`/` (median 3 putaran).** Urutan skor: Performance / Accessibility / Best Practices / SEO.

| Keadaan profil | Mode | Skor | LCP | Elemen LCP | CLS terburuk | TTFB |
| --- | --- | --- | --- | --- | --- | --- |
| Kosong | HP | **99** / 100 / 100 / 100 | 826 ms | paragraf papan pembuka (`p.max-w-[44ch]`) | 0,000 | 4 ms |
| Kosong | Desktop | 100 / 100 / 100 / 100 | 295 ms | H1 (`h1#catalog-hero-title`) | 0,001 | 2 ms |
| `putra` + `termasuk` | HP | 100 / 100 / 100 / 100 | 830 ms | H1 (`h1#catalog-hero-title`) | 0,000 | 2 ms |
| `putra` + `termasuk` | Desktop | 100 / 100 / 100 / 100 | 224 ms | H1 (`h1#catalog-hero-title`) | 0,001 | 3 ms |

**Halaman lain, profil kosong (median 3 putaran).**

| Halaman | Mode | Skor | LCP | CLS terburuk |
| --- | --- | --- | --- | --- |
| `/kamar/CONTOH-01` | HP | 100 / 100 / 100 / 92 | 1.367 ms | 0,000 |
| `/kamar/CONTOH-01` | Desktop | 100 / 100 / 100 / 92 | 316 ms | 0,015 |
| `/biaya-dan-aturan` | HP | 100 / 100 / 100 / 91 | 906 ms | 0,000 |
| `/biaya-dan-aturan` | Desktop | 100 / 100 / 100 / 91 | 255 ms | 0,006 |

**Dibanding bagian 8.**

- **Satu penurunan median: Performance HP `/` profil kosong, 100 menjadi 99.**
  - Ketiga putarannya 100, 95, dan 99. LCP 800–830 ms dan CLS 0,000, sama dengan bagian 8.
  - Yang berbeda hanya TBT: 61, 253, dan 110 ms, sedangkan di bagian 8 75, 59, dan 39 ms.
  - Di putaran 95 dan 99, Lighthouse mencatat long task tanpa atribusi script ("Unattributable", 256 ms dan 191 ms) dekat FCP. Kategori "Other" di main thread naik menjadi 419–510 ms dari ±190 ms (`log-1808`).
- **Pengukuran tambahan dengan profil kosong yang sama.** 13 putaran HP `/` lagi (10 putaran CLS dan 3 putaran trace): Performance 100 di 11 putaran dan 99 di 2 putaran, TBT 23–130 ms, CLS 0,000 di semua putaran, LCP 793–1.074 ms (`log-1812`). Dari 16 putaran HP `/` profil kosong, mediannya 100 dan nilai terendahnya 95.
- **Penyebab long task belum terbukti.** Trace yang tersimpan diambil tanpa perlambatan, karena Lighthouse HP memakai throttling simulasi. Di trace itu tidak ada task utama di atas 50 ms; task terbesar 37 ms, dan yang lain berisi `EvaluateScript` chunk Next.js (30 ms) serta `Layout` dan `UpdateLayoutTree` (17–21 ms). Long task "Unattributable" tidak muncul di 3 putaran trace. Dugaan yang belum diuji: kerja gaya dan tata letak tambahan (huruf baru, papan, garis jalur). Ini dicatat sebagai variasi antarputaran yang lebih lebar daripada di bagian 8, bukan penurunan yang terbukti. Pemilik repo yang memutuskan apakah perlu diselidiki lebih jauh.
- **Naik atau sama.**
  - HP `/` profil terisi 100.
  - `/kamar/CONTOH-01` HP 99 menjadi 100, LCP 1.964 menjadi 1.367 ms, CLS 0,005 menjadi 0,000.
  - `/biaya-dan-aturan` HP 99 menjadi 100.
  - Accessibility 100 di semua halaman. SEO tetap 100, 92, dan 91 (`meta-description` halaman kamar dan biaya tetap dialirkan, seperti bagian 8).
- **Elemen LCP berubah.**
  - HP `/` profil terisi: H1, sebelumnya paragraf pembuka, karena judul "Kost putra dekat kampus UPN Surabaya" lebih panjang.
  - Desktop `/` profil kosong: H1, sebelumnya foto kartu kedua, karena daftar kini berupa baris dengan foto 176 px.
  - `/biaya-dan-aturan`: paragraf di papan `sign`. LCP HP naik 757 menjadi 906 ms, tetap skor 100.
- **CLS terburuk Desktop halaman kamar** 0,015 (bagian 8: 0,017).
- **Keputusan pemilik repo (10 Desember 2026):** median 99 Performance HP `/` profil kosong diterima seperti dicatat di atas.

## 10. Sesudah `public-redesign` Task 12a (10 Desember 2026)

Satu putaran sesuai keputusan pemilik repo, sesudah perbaikan Task 12a: klik chatbot diantrekan, tautan lewati, wilayah `aria-live`, `scroll-padding`, `theme-color`, dan kolom kanan Desktop halaman kamar yang tinggal papan.

**Cara ukur.** Sama dengan bagian 9, kecuali jumlah putaran:

- Kode: commit `f85a3ec`.
- Build: build `test:e2e` `log-1835`, standalone di `localhost:3200` (`start-server.ps1`).
- Data: seed `log-1837`, 6 kamar simulasi dan 4 FAQ, profil kosong.
- Lighthouse 13.7.0 lewat `npx -y`, HeadlessChrome 159. `/` dan `/kamar/CONTOH-01`, HP dan Desktop, 1 putaran masing-masing, berurutan tanpa run lain di server yang sama (`run-lighthouse-12a.ps1`, `log-1838`, laporan di `F:\kost-scratch\lighthouse\public-redesign\task-12a\`). Ringkasan `log-1839`.

Urutan skor: Performance / Accessibility / Best Practices / SEO.

| Halaman | Mode | Skor | LCP | Elemen LCP | CLS | TBT |
| --- | --- | --- | --- | --- | --- | --- |
| `/` | HP | 100 / 100 / 100 / 100 | 809 ms | paragraf papan pembuka (`p.max-w-[44ch]`) | 0,000 | 28 ms |
| `/` | Desktop | 100 / 100 / 100 / 100 | 214 ms | H1 (`h1#catalog-hero-title`) | 0,001 | 0 ms |
| `/kamar/CONTOH-01` | HP | 99 / 100 / 100 / 92 | 2.059 ms | foto pertama galeri | 0,000 | 46 ms |
| `/kamar/CONTOH-01` | Desktop | 100 / 100 / 100 / 92 | 316 ms | foto pertama galeri | 0,001 | 1 ms |

**Dibanding bagian 9.**

- Ini satu putaran, bukan median tiga putaran, jadi hanya dibandingkan dengan rentang putaran bagian 9.
- `/` HP 100 (bagian 9: median 99 dari 100, 95, 99). `/` Desktop 100, sama.
- `/kamar/CONTOH-01` HP 99 dengan LCP 2.059 ms. Di bagian 9 ketiga putarannya 99 (LCP 2.047 ms), 100 (1.367 ms), dan 100 (1.362 ms), jadi putaran ini berada di dalam rentang itu, bukan penurunan yang terbukti.
- Desktop halaman kamar: CLS 0,001 (bagian 9 terburuk 0,015), sesudah petak fakta dan `"Bagikan kamar ini"` pindah ke kolom kiri.
- Accessibility 100 di keempat run. SEO halaman kamar tetap 92 (`meta-description` dialirkan, seperti bagian 8 dan 9).

## 11. Sesudah `public-figma-v4` Task 1–19 (11 Desember 2026)

`public-figma-v4` Task 20 (R16.7). Tampilan publik v4 Biru: Poppins, banner biru, kartu "Cari kamar", kartu kamar, grid status, halaman kamar dan `/biaya-dan-aturan` v4, widget chat v4, lebar 768/1024/1920 (Task 16).

**Cara ukur.** Sama dengan bagian 9:

- Kode: commit `8b7feef`.
- Build: `npm run build` dan `node e2e/prepare-standalone.mjs` (`log-2008`, route `/` tetap `ƒ`), standalone di `localhost:3200` (`start-server.ps1`).
- Data: seed `log-2009`, 6 kamar simulasi dan 4 FAQ, profil kosong.
- Lighthouse 13.7.0 lewat `npx -y`. `/`, `/kamar/CONTOH-01`, `/biaya-dan-aturan`, HP dan Desktop, 3 putaran masing-masing, berurutan tanpa run lain di server yang sama (`run-lighthouse.ps1`, `log-2010`, laporan di `F:\kost-scratch\lighthouse\public-figma-v4\`). Ringkasan dan elemen LCP `log-2011`, audit yang belum lulus `log-2012`, long task `log-2013`.

Urutan skor: Performance / Accessibility / Best Practices / SEO. Median 3 putaran.

| Halaman | Mode | Skor | Putaran Performance | LCP | Elemen LCP | CLS terburuk | TBT per putaran |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | HP | **99** / **99** / 100 / 100 | 86, 100, 99 | 864 ms | H1 (`h1#catalog-hero-title`) | 0,000 | 552, 25, 95 ms |
| `/` | Desktop | 100 / **99** / 100 / 100 | 100, 100, 100 | 227 ms | H1 (`h1#catalog-hero-title`) | 0,003 | — |
| `/kamar/CONTOH-01` | HP | 99 / 100 / 100 / 92 | 100, 99, 99 | 2.045 ms | foto pertama galeri | 0,000 | — |
| `/kamar/CONTOH-01` | Desktop | 100 / 100 / 100 / 92 | 100, 100, 100 | 315 ms | foto pertama galeri | 0,003 | — |
| `/biaya-dan-aturan` | HP | 100 / 100 / 100 / 91 | 100, 100, 100 | 1.056 ms | paragraf kepala (`p.max-w-[60ch]`) | 0,000 | — |
| `/biaya-dan-aturan` | Desktop | 100 / 100 / 100 / 91 | 100, 100, 100 | 285 ms | paragraf kepala (`p.max-w-[60ch]`) | 0,003 | — |

**Dibanding angka terakhir (bagian 10 untuk `/` dan halaman kamar, bagian 9 untuk `/biaya-dan-aturan`).**

- **Turun: Accessibility `/` 100 menjadi 99, HP dan Desktop, di keenam putaran.** Audit yang gagal hanya `heading-order`: judul `h3.sr-only` "Cari kamar" (`FILTER_FORM_TITLE`; laporan awal keliru menyebutnya "Saring kamar", dikoreksi di Task 21) di dalam form kartu "Cari kamar" (`web/components/catalog/room-filter-form.tsx`) langsung mengikuti H1 banner tanpa H2 di antaranya. Sejak kartu "Cari kamar" berdiri di bawah banner (Task 6–7), judul itu tidak lagi berada di bagian berjudul H2. Diperbaiki di Task 21 (bagian 12).
- **Turun: Performance HP `/` 100 (satu putaran bagian 10) menjadi median 99.** Putaran 86, 100, 99. LCP 799–1.085 ms dan CLS 0,000 di semua putaran; yang berbeda TBT. Putaran 86 punya long task "Unattributable" 534 ms dekat FCP, kategori "Other" 789 ms (putaran 2: 163 ms). Pola ini sama dengan bagian 9 (long task tanpa atribusi script, median 99 diterima pemilik repo 10 Desember 2026). Penyebabnya belum terbukti; dicatat sebagai variasi antarputaran, bukan penurunan yang terbukti.
- **Sama:** `/` Desktop Performance 100; `/kamar/CONTOH-01` HP 99 dan Desktop 100 (SEO 92, `meta-description` dialirkan); `/biaya-dan-aturan` 100/100/100/91 di kedua mode. Best Practices 100 di semua halaman.
- CLS terburuk 0,003 di Desktop ketiga halaman (bagian 10: 0,001).
- Sesuai arahan pemilik repo, Task 21 tidak dimulai sebelum penurunan ini dilaporkan.
- Keputusan pemilik repo (11 Desember 2026): `heading-order` diperbaiki dan diukur ulang (bagian 12). Performance HP `/` median 99 diterima seperti bagian 9, dengan putaran 86 dicatat apa adanya; angka akhir diukur ulang di produksi setelah deploy.

## 12. Ukur ulang sesudah `public-figma-v4` Task 21 (11 Desember 2026)

`public-figma-v4` Task 21. Perubahan sejak bagian 11:

- judul tersembunyi kartu "Cari kamar" menjadi `h2`;
- kotak piktogram kepala panel menjadi `primary-soft` dengan ikon `primary-strong`;
- token papan navy lama dihapus;
- warna sorot ketuk menjadi `primary` 15%;
- `translate="no"` pada kode kamar dan nama kost.

**Cara ukur.** Sama dengan bagian 11:

- Kode: pohon kerja Task 21 sebelum commit, yang sama dengan commit `chore(web): close public-figma-v4`.
- Build: dari `npm run test:e2e` (`log-2023`; build produksi dan `prepare-standalone`), standalone di `localhost:3200`.
- Data: seed `log-2025`, 6 kamar simulasi dan 4 FAQ, profil kosong.
- Lighthouse 13.7.0. Laporan di `F:\kost-scratch\lighthouse\public-figma-v4-task21\`:
  - putaran: `log-2026`, 18 putaran, semuanya exit 0;
  - ringkasan dan elemen LCP: `log-2027`;
  - audit yang belum lulus: `log-2028`.

Urutan skor: Performance / Accessibility / Best Practices / SEO. Median 3 putaran.

| Halaman | Mode | Skor | Putaran Performance | LCP | Elemen LCP | CLS terburuk | TBT per putaran |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | HP | 100 / 100 / 100 / 100 | 100, 100, 100 | 851 ms | H1 (`h1#catalog-hero-title`) | 0,000 | 68, 22, 41 ms |
| `/` | Desktop | 100 / 100 / 100 / 100 | 100, 100, 100 | 294 ms | H1 (`h1#catalog-hero-title`) | 0,003 | 0, 0, 0 ms |
| `/kamar/CONTOH-01` | HP | 100 / 100 / 100 / 92 | 99, 100, 100 | 1.438 ms | foto pertama galeri | 0,000 | 83, 47, 41 ms |
| `/kamar/CONTOH-01` | Desktop | 100 / 100 / 100 / 92 | 100, 100, 100 | 332 ms | foto pertama galeri | 0,003 | 0, 0, 0 ms |
| `/biaya-dan-aturan` | HP | 100 / 100 / 100 / 91 | **95**, 100, 100 | 1.059 ms | paragraf kepala (`p.max-w-[60ch]`) | 0,000 | 39, 75, 45 ms |
| `/biaya-dan-aturan` | Desktop | 100 / 100 / 100 / 91 | 100, 100, 100 | 286 ms | paragraf kepala (`p.max-w-[60ch]`) | 0,003 | 0, 0, 0 ms |

**Dibanding bagian 11:**

- **Accessibility `/` kembali 100** di HP dan Desktop, pada keenam putaran. Tidak ada audit Accessibility yang gagal di halaman mana pun (`log-2028`).
- **Performance HP `/` median 100** (putaran 100, 100, 100; bagian 11: 86, 100, 99). Long task panjang seperti bagian 11 tidak muncul di putaran ini. Penyebab putaran 86 di bagian 11 tetap belum terbukti, jadi angka ini juga variasi antarputaran, bukan bukti perbaikan.
- **`/kamar/CONTOH-01` HP median naik dari 99 ke 100** (putaran 99, 100, 100). Penyebab kenaikan tidak diteliti.
- **Satu putaran rendah: `/biaya-dan-aturan` HP putaran 1 Performance 95.** Datanya: LCP 2.862 ms, FCP 1.056 ms, Speed Index 1.249 ms, TBT 39 ms, waktu respons server 2 ms. Elemen LCP sama dengan dua putaran lain (1.055 dan 1.059 ms), dan putaran 2 dan 3 bernilai 100. Penyebabnya belum terbukti, jadi dicatat sebagai variasi antarputaran. Mediannya tetap 100.
- **Sama:** SEO `/kamar/CONTOH-01` 92 (`meta-description` dialirkan) dan `/biaya-dan-aturan` 91, seperti bagian 9–11. Best Practices 100 di semua halaman. CLS terburuk 0,003.

## 13. Produksi sesudah deploy `public-figma-v4` (11 Desember 2026)

Ukur ulang di produksi yang diminta keputusan pemilik repo di bagian 11. Deploy: `docs/testing/gcp-deployment.md`, "Deploy `public-figma-v4`".

**Cara ukur.**

- Kode: commit `ba014b7`, revisi `kost-web-00035-qb4`.
- Data: produksi, 20 kamar dan profil `putra`. Kamar yang diukur adalah kamar pertama di `/`, yaitu `B-16`, bukan `CONTOH-01` emulator.
- Lighthouse 13.7.0 lewat `npx -y`, dari PC pemilik repo (jaringan rumah). Tiga halaman × HP dan Desktop × 3 putaran, bergiliran per putaran (`run-lighthouse-prod-v4.ps1`, `log-2040`, 18 putaran, semuanya exit 0).
- Laporan memuat URL layanan, jadi disimpan di `F:\kost-scratch\lighthouse\prod-ba014b7\`, tidak di repo.
- Ringkasan dan elemen LCP: `log-2041`. Audit yang belum lulus, hanya nama: `log-2041b`.

Urutan skor: Performance / Accessibility / Best Practices / SEO. Median 3 putaran.

| Halaman | Mode | Skor | Putaran Performance | LCP | Elemen LCP | CLS terburuk | TBT per putaran |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | HP | 99 / 100 / 100 / 100 | 100, 99, 99 | 1.043 ms | H1 (`h1#catalog-hero-title`) | 0,000 | 66, 59, 51 ms |
| `/` | Desktop | 100 / 100 / 100 / 100 | 99, 100, 100 | 430 ms | foto kartu kamar pertama | 0,004 | 0, 0, 0 ms |
| `/kamar/B-16` | HP | 97 / 100 / 100 / 92 | 97, 98, 97 | 2.228 ms | foto pertama galeri | 0,000 | 40, 49, 57 ms |
| `/kamar/B-16` | Desktop | 99 / 100 / 100 / 92 | 99, 99, 98 | 512 ms | foto pertama galeri | **0,068** | 0, 0, 0 ms |
| `/biaya-dan-aturan` | HP | 98 / 100 / 100 / 91 | 98, 98, 97 | 2.135 ms | paragraf kepala (`p.max-w-[60ch]`) | 0,000 | 98, 80, 123 ms |
| `/biaya-dan-aturan` | Desktop | 100 / 100 / 100 / 91 | 100, 99, 100 | 421 ms | jawaban di bagian topik FAQ (`dd.max-w-[70ch]`) | **0,068** | 0, 0, 0 ms |

**Dibanding bagian 12 (lokal, emulator) dan produksi `public-redesign` (`gcp-deployment.md`, satu putaran):**

- **Performance HP lebih rendah daripada lokal.** `/` median 99 (lokal 100; diterima pemilik repo seperti bagian 9 dan 11). `/kamar/B-16` 97 (lokal `CONTOH-01` 100; produksi `public-redesign` `A-1` 99). `/biaya-dan-aturan` 98 (lokal 100).
  - Yang berbeda dari lokal terutama LCP: halaman kamar HP 2.222–2.263 ms (lokal 1.438 ms) dan `/biaya-dan-aturan` HP 2.134–2.142 ms (lokal 1.055–1.059 ms di dua putaran normal). Speed Index halaman kamar HP 2.981–3.626 ms; audit `speed-index` belum lulus di putaran 1 dan 3.
  - Waktu respons server 26–49 ms di semua putaran, jadi selisihnya tidak berasal dari server.
  - Dugaan penyebab, belum diukur terpisah: jaringan sungguhan, data produksi (20 kamar, foto asli), dan kamar `B-16` sebagai ganti `CONTOH-01`. Tidak diperbaiki di deploy ini; dicatat apa adanya.
- **Accessibility 100 di semua halaman dan semua putaran**, Best Practices 100, SEO sama dengan lokal (`/` 100, halaman kamar 92, `/biaya-dan-aturan` 91; `meta-description` dialirkan, keputusan yang sudah tercatat).
- **CLS 0,068 di dua putaran Desktop:** `/biaya-dan-aturan` putaran 2 dan `/kamar/B-16` putaran 3. Putaran lain 0,003–0,004. Penyebabnya belum diteliti. Skor kedua putaran itu 99 dan 98.
- **Temuan baru, sudah ada sejak sebelum deploy ini: `label-content-name-mismatch` (WCAG 2.5.3, Label in Name) gagal di Desktop** `/` dan `/biaya-dan-aturan`. Elemennya peluncur chat (`data-testid="chat-widget-toggle"`): teks yang terlihat "Tanya chatbot", tetapi `aria-label` "Buka chatbot". Bobot audit ini 0 di Lighthouse 13.7.0, jadi skor Accessibility tetap 100. Audit yang sama juga gagal di laporan lokal bagian 12 (Desktop `/` dan `/biaya-dan-aturan`) dan di produksi `public-redesign` (Desktop `/` dan halaman kamar), tetapi tidak tercatat di sana. Bagian 12 menulis "tidak ada audit Accessibility yang gagal"; itu keliru untuk audit berbobot 0 ini. Di HP lulus, karena peluncur tanpa teks terlihat. Belum diperbaiki; menunggu keputusan pemilik repo.
- Audit Performance lain yang belum lulus bersifat saran: JavaScript tak terpakai, JavaScript lama, permintaan pemblokir render, pohon ketergantungan jaringan, pengiriman gambar, dan `max-potential-fid` di sebagian putaran HP.

## 14. Produksi sesudah deploy `panel-figma-v4` (13 Desember 2026)

Ukur ulang di produksi sesudah deploy `panel-figma-v4` (mencakup perbaikan kecil pasca-deploy `public-figma-v4` dan Temuan 2–3). Deploy: `docs/testing/gcp-deployment.md`, "Deploy `panel-figma-v4`".

**Cara ukur.**

- Kode: commit `088f49f`, revisi `kost-web-00036-nkt`.
- Data: produksi, 20 kamar dan profil `putra`. Kamar yang diukur adalah kamar pertama di `/`, yaitu `B-16`.
- Lighthouse 13.7.0 lewat `npx -y`, dari PC pemilik repo (jaringan rumah). Tiga halaman × HP dan Desktop × 3 putaran, bergiliran per putaran (`run-lighthouse-prod-v4.ps1`, `log-2254`, 18 putaran, semuanya exit 0).
- Laporan memuat URL layanan, jadi disimpan di `F:\kost-scratch\lighthouse\prod-088f49f\`, tidak di repo.
- Ringkasan dan elemen LCP: `log-2255`. Audit yang belum lulus, hanya nama: `log-2256`.

Urutan skor: Performance / Accessibility / Best Practices / SEO. Median 3 putaran.

| Halaman | Mode | Skor | Putaran Performance | LCP | Elemen LCP | CLS terburuk | TBT per putaran |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | HP | 100 / 100 / 100 / 100 | 100, 100, 100 | 1.057 ms | H1 (`h1#catalog-hero-title`) | 0,000 | 55, 45, 59 ms |
| `/` | Desktop | 100 / 100 / 100 / 100 | 100, 100, 100 | 342 ms | H1 (`h1#catalog-hero-title`) | 0,003 | 0, 0, 0 ms |
| `/kamar/B-16` | HP | 98 / 100 / 100 / 92 | 98, 98, 99 | 2.167 ms | foto pertama galeri | 0,000 | 47, 90, 61 ms |
| `/kamar/B-16` | Desktop | 99 / 100 / 100 / 92 | 99, 99, 99 | 529 ms | foto pertama galeri | **0,068** | 0, 0, 0 ms |
| `/biaya-dan-aturan` | HP | 98 / 100 / 100 / 91 | 98, 98, 98 | 2.168 ms | paragraf kepala (`p.max-w-[60ch]`) | 0,000 | 116, 80, 103 ms |
| `/biaya-dan-aturan` | Desktop | 100 / 100 / 100 / 91 | 100, 99, 100 | 348 ms | jawaban di bagian topik FAQ (`dd.max-w-[70ch]`) | **0,068** | 0, 0, 0 ms |

**Dibanding bagian 13 (`kost-web-00035-qb4`):**

- **`label-content-name-mismatch` kini lulus di seluruh 18 putaran** (0 audit Accessibility gagal di semua halaman dan mode, termasuk audit berbobot 0). Perbaikan nama peluncur chat "Tanya chatbot" dari perubahan kecil pasca-deploy `public-figma-v4` kini aktif di produksi.
- **Performance tidak turun** pada halaman mana pun: `/` HP median 100 (bagian 13: 99), `/kamar/B-16` HP median 98 (bagian 13: 97), dan halaman lain tetap sama. Waktu respons server 50–120 ms di semua putaran.
- **Sama dengan bagian 13:** Best Practices 100 di semua halaman; SEO `/` 100, `/kamar/B-16` 92, `/biaya-dan-aturan` 91 (`meta-description` dialirkan, keputusan tercatat); CLS Desktop `0,068` pada `/kamar/B-16` (3 putaran) dan `/biaya-dan-aturan` (putaran 2); audit Performance saran yang belum lulus sama (JavaScript tak terpakai, JavaScript lama, permintaan pemblokir render, pohon ketergantungan jaringan, pengiriman gambar, dan `max-potential-fid` di sebagian putaran HP).

---

## 15. Gerak dan interaksi (16 Desember 2026)

Keputusan M-A sampai M-E dan [rancangan](../../.kiro/specs/motion-interactions/design.md). Lighthouse 13.7.0, tiga putaran per halaman dan mode, Chrome baru dengan profil kosong setiap kali. P/A/BP/SEO berarti Performance, Accessibility, Best Practices dan SEO. Tiap nilai adalah median sebelum → sesudah. Angka tunggal berarti sama. Kolom paling kanan mencatat CLS tertinggi sesudah perubahan. Selisih dihitung sebelum pembulatan.

Batasnya penurunan Performance maksimal 2 poin, tiga kategori lain tidak turun, CLS ≤ 0,01, kenaikan TBT ≤ 50 ms, LCP ≤ 100 ms dan JS awal per rute ≤ 5.000 byte gzip.

### Lokal

Build produksi standalone, data emulator yang sama, enam kamar simulasi dengan foto dan empat FAQ. Acuan `060b4ec`. Pengukuran awal sesudah enam tugas (`eaaa432`) ditolak karena TBT HP detail kamar naik dari 41,5 menjadi 157 ms. Dua tugas panjang tidak teratribusi ke skrip tertentu. Efek masuk otomatis dan pengamat bagian di halaman itu dihapus. Foto tetap dipilih manual. Semua 18 pengukuran diulang pada `3729103` dengan metode yang sama. Keenam kombinasi lulus. TBT HP detail menjadi 45,5 ms.

| Rute | Mode | P/A/BP/SEO | LCP ms (Δ) | TBT ms (Δ) | CLS | CLS maks. sesudah |
| --- | --- | --- | --- | --- | --- | --- |
| `/` | HP | 100/100/100/100 | 846,93 → 843,86 (-3,07) | 80,00 → 77,00 (-3,00) | 0,000000 | 0,000000 |
| `/` | Desktop | 100/100/100/100 | 234,62 → 258,39 (+23,77) | 0,00 (0,00) | 0,006399 → 0,004504 | 0,004504 |
| `/kamar/CONTOH-01` | HP | 100/100/100/92 → 100/100/100/100 | 1287,32 → 1210,51 (-76,81) | 41,50 → 45,50 (+4,00) | 0,000000 | 0,000000 |
| `/kamar/CONTOH-01` | Desktop | 100/100/100/92 → 100/100/100/100 | 309,35 → 308,91 (-0,44) | 0,00 (0,00) | 0,003649 | 0,003649 |
| `/biaya-dan-aturan` | HP | 99/100/100/91 → 100/100/100/100 | 905,67 → 646,65 (-259,02) | 97,00 → 38,50 (-58,50) | 0,000000 | 0,000000 |
| `/biaya-dan-aturan` | Desktop | 100/100/100/91 → 100/100/100/100 | 246,29 → 185,73 (-60,56) | 0,00 (0,00) | 0,003649 | 0,003649 |

Pada HP, TBT Beranda sesudah perubahan 201,5, 77 dan 31,5 ms. Semua sampel masuk perhitungan. Elemen LCP sesudah perubahan adalah H1 Beranda, foto detail dan paragraf di Biaya dan aturan. Verifikasi konfigurasi dan berkas ada di `F:\kost-scratch\goal-motion\logs\` dalam `after2-settings.log`, `after2-full3-build.log`, `before-metrics.log`, `after-metrics.log` dan `after2-metrics.log`.

### JavaScript awal

**[asumsi]** Next.js 16.4.6 tidak mencetak kolom First Load JS di terminal. Dari hasil `npm run build`, jumlahkan gzip tiap skrip awal unik pada HTML dan periksa juga manifes rute. Dengan cara yang sama pada kedua build, seluruh 22 pemeriksaan lulus. Kenaikan terbesar 597 byte.

| Halaman | `060b4ec` byte gzip | `3729103` byte gzip | Selisih |
| --- | ---: | ---: | ---: |
| Beranda | 196.310 | 187.981 | −8.329 |
| Detail | 190.229 | 190.250 | +21 |
| Biaya dan aturan | 184.031 | 184.628 | +597 |

**[asumsi]** Bagian 14 tidak memiliki ukuran JS. Build ulang kode produksi `088f49f` memakai lockfile identik. Dibandingkan dengan acuan itu, HTML Beranda bertambah 3.013 byte dan detail bertambah 485 byte pada data simulasi yang sama. Bukti di `reference-088f49f/first-load.log` dan `release-js-after2.log`. Ukuran JS dihitung dari build lokal. Metrik produksi di bawah diukur pada layanan live.


### Produksi HP

Sesuai arahan pemilik pada 16 Desember 2026, pengukuran produksi mencakup Beranda dan satu detail kamar pada HP. Acuan terakhir dengan laporan lengkap adalah bagian 14 (`088f49f`, `kost-web-00036-nkt`). Revisi tepat sebelum rilis adalah `kost-web-00042-9db`. Revisi yang diukur sesudah rilis adalah [`kost-web-00043-5tj`](gcp-deployment.md#rilis-motion-interactions-untuk-kost-web-16-desember-2026), commit `3729103`.

**[asumsi]** Jalankan Lighthouse 13.7.0 melalui API agar pemblokiran sudah aktif sebelum navigasi. Pada setiap dokumen, cegah beacon kunjungan. Di tingkat jaringan hanya GET dan HEAD yang diteruskan. Keenam putaran mencegah masing-masing satu beacon. Uji kirim POST tiruan hanya dilakukan di emulator. Seluruh enam pasangan laporan cocok dalam versi, mode, simulasi layar dan jaringan, serta pengaturan pengukuran.

| Rute | Mode | P/A/BP/SEO | LCP ms (Δ) | TBT ms (Δ) | CLS | CLS maks. sesudah |
| --- | --- | --- | --- | --- | --- | --- |
| `/` | HP | 100/100/100/100 | 1056,60 → 1027,41 (-29,19) | 55,00 → 61,00 (+6,00) | 0,000000 | 0,000000 |
| `/kamar/B-16` | HP | 98/100/100/92 → 99/100/100/100 | 2167,10 → 2139,47 (-27,62) | 61,00 → 53,50 (-7,50) | 0,000000 | 0,000000 |

**Kedua rute lulus.** Ketiga skor Performance Beranda 97, 100, 100 dengan TBT 163, 42, 61 ms. Pada kamar B-16 skornya 99, 99, 98 dengan TBT 53,5, 37,5, 75,5 ms. Semua sampel dihitung. H1 Beranda dan gambar detail tetap menjadi elemen LCP pada ketiga putaran. Laporan HTML dan JSON disimpan di `F:\kost-scratch\goal-motion\logs\prod-live\`. Log lain di direktori induknya meliputi `guard-proof-b.log`, `prod-live-lh.log`, `prod-settings.log` dan `prod-live-metrics.log`.

## 16. Gerak dan interaksi revisi 2 (16 Desember 2026)

### Hasil lokal

Bandingkan `0e622de` (kode web sama dengan `3729103`) dengan revisi kedua. Lighthouse 13.7.0 memakai enam kamar simulasi dan empat FAQ di emulator. Ketiga putaran untuk setiap kombinasi rute dan layar masuk perhitungan median. Konfigurasi 18 pasang laporan cocok. Batas R6 tetap sama dengan bagian 15.

Pada `c41446c`, median LCP detail kamar di HP naik dari 1.209,18 menjadi 2.046,53 ms. Hasil itu melampaui batas 100 ms. Pada `7f9fe76` CSS khusus panel dimuat bersama layout pengelola dan animasi awal gambar mini galeri dilepas. Pengukuran ulang seluruh kombinasi lulus. Judul Beranda, foto detail dan paragraf Biaya dan aturan tetap menjadi elemen LCP.

| Rute | Layar | Performance | LCP (ms) | TBT (ms) | CLS sesudah, median dan maksimum |
| --- | --- | --- | --- | --- | --- |
| `/` | HP | 98 → 100 | 867,79 → 854,11 | 157,50 → 40,50 | 0 |
| `/` | Desktop | 100 → 100 | 253,01 → 254,72 | 0 → 0 | 0,004504 |
| `/kamar/CONTOH-01` | HP | 100 → 100 | 1.209,18 → 1.210,03 | 62,00 → 52,50 | 0 |
| `/kamar/CONTOH-01` | Desktop | 100 → 100 | 294,34 → 308,14 | 0 → 0 | 0,003649 |
| `/biaya-dan-aturan` | HP | 98 → 99 | 674,40 → 670,54 | 153,50 → 97,00 | 0 |
| `/biaya-dan-aturan` | Desktop | 100 → 100 | 183,33 → 182,22 | 0 → 1,00 | 0,003649 |

Accessibility, Best Practices dan SEO di semua kombinasi tetap 100. Setelah pengukuran, commit rilis `1ecacb1` hanya mengubah dua berkas uji Playwright. Seluruh 33 berkas JS dan CSS dari kedua build penuh memiliki SHA-256 yang sama. Ukuran 22 entri skrip awal pada build rilis juga cocok dengan build yang diukur.

### JavaScript awal

Seperti pada bagian 15, ukuran dihitung dari gzip tiap skrip unik pada HTML dan diperiksa terhadap manifes rute. Seluruh 22 pemeriksaan memenuhi batas kenaikan 5.000 byte. Kenaikan terbesar 337 byte.

| Rute | Sebelum (byte gzip) | Sesudah (byte gzip) | Selisih |
| --- | ---: | ---: | ---: |
| Beranda | 187.981 | 187.947 | −34 |
| Detail | 190.250 | 190.587 | +337 |
| Biaya dan aturan | 184.628 | 184.383 | −245 |

Laporan lokal ada di `F:\kost-scratch\motion-v2\logs\` dalam `before`, `after` dan `after2`. Ringkasan dan perbandingan ada di `after-metrics.log`, `after2-metrics.log`, `after2-settings.log`, `after2-full2-build.log` dan `release-js-after2.log`.

### Produksi HP

Bandingkan rilis di bagian 15 dengan [revisi `kost-web-00044-m4v`](gcp-deployment.md#rilis-motion-interactions-revisi-2-untuk-kost-web-16-desember-2026). Keenam pasang laporan cocok dalam versi dan konfigurasi. Pembatasan permintaan sudah diuji pada emulator untuk empat kombinasi halaman dan layar. Di produksi hanya GET dan HEAD diteruskan. Setiap putaran memblokir satu beacon.

| Rute | P/A/BP/SEO | LCP (ms) | TBT (ms) | CLS sesudah | CLS maks. sesudah |
| --- | --- | --- | --- | --- | --- |
| `/` | 100/100/100/100 → 100/100/100/100 | 1027,41 → 1160,85 | 61,00 → 62,00 | 0,000000 | 0,000000 |
| `/kamar/B-16` | 99/100/100/100 → 99/100/100/100 | 2139,47 → 2144,98 | 53,50 → 59,00 | 0,000000 | 0,000000 |

**Hasil menurut batas lama.** Ketiga nilai LCP Beranda adalah 1.291,42, 1.160,85 dan 1.127,32 ms. Berdasarkan nilai sebelum pembulatan, median naik 133,43 ms dengan batas 100 ms. Detail kamar lulus dengan kenaikan 5,51 ms. Seluruh ambang lain lulus. Trafik dikembalikan ke `kost-web-00043-5tj`.

Pada semua putaran Beranda, H1 tetap menjadi elemen LCP dan tampil bersamaan dengan FCP. Waktu penyelesaian unduhan dokumen yang teramati pada putaran kedua dan ketiga berubah dari 216 dan 199 ms menjadi 313 dan 286 ms. Ini memberi petunjuk untuk meninjau pemuatan awal. Laporan belum mengisolasi penyebab perubahan LCP simulasi. Laporan produksi tersedia di `prod-live` serta `guard-proof-b.log`, `prod-live-lh.log`, `prod-live-metrics.log`, `prod-settings.log` dan `prod-breakdown.log` di direktori log yang sama.

**Kedua rute lulus gerbang M-G.** Pada 16 Desember 2026 pemilik mencabut batas kenaikan LCP 100 ms. Median tiga putaran HP per rute di atas memenuhi LCP ≤ 2,5 detik, Performance ≥ 95 dan CLS ≤ 0,1. Skor Performance Beranda 92, 100 dan 100 menghasilkan median 100. Detail B-16 mencatat 98, 99 dan 99 dengan median 99. Revisi `kost-web-00044-m4v` kembali menerima 100% trafik pada 15.18 WIB berdasarkan pengukuran yang sama.
