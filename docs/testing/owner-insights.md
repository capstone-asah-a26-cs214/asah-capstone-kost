# Catatan Uji — Spec `owner-insights`

> **Status:** requirements, design, dan tasks disetujui sekaligus oleh pemilik repo, 8 Desember 2026. Kontrak API 0.22.
>
> **Lingkungan uji:** Node.js (Windows), Vitest (`npm run test:all`: unit + Firebase Emulator Suite), Playwright Chromium 360 px dan 1280 px (`npm run test:e2e`, build standalone), pytest di venv `ml`. Tidak ada paket, framework, atau layanan baru. `web/package-lock.json` tidak berubah (`web/package.json` hanya menambah skrip `inspect-chat-log`).
>
> Semua log ada di `F:\kost-scratch\` (`log-1436` sampai `log-1470`), di luar repo.

## 1. Gerbang

| Gerbang | Log | Hasil |
| --- | --- | --- |
| `tsc --noEmit` (run pertama) | `log-1436` | Gagal 5: literal `StoredKostProfile` di `scripts/interview-seed.ts` dan tiga test belum memuat `officialDataFrom`. Diperbaiki. |
| `tsc --noEmit` | `log-1437`, `log-1443` (gagal 4: `answerPath` hilang di test emulator baru, diperbaiki), `log-1445`, `log-1458` | 0 |
| `npm run lint` | `log-1438`, `log-1444`, `log-1459` | 0 masalah |
| `npm test` (run pertama) | `log-1439` | Gagal 13 dari 1458. `business-indicators` ×2 (kolom CSV baru), `chat-validation` ×5 (`sourceIds` tidak ada pada meta tiruan), `cross-service` ×2 (koleksi `chatAnswers`), `dashboard-view` (tautan baru), `manager-guide` (keterangan privasi lama di panduan), `ml-boundary` (`chat-answers.ts` mengimpor `ml-client`), `ml-client` (meta baru). Diperbaiki: test diperbarui, panduan diperbarui, `chat-answers.ts` memakai konstanta sendiri dan menerima `sourceIds` kosong. |
| `tests/owner-insights.test.ts` (run pertama) | `log-1440` | Gagal 5 dari 31: tautan yang diikuti koma ikut tersamar bersama komanya (diperbaiki di penyamar), dan empat kesalahan di test (field profil wajib, nama field `vacantRooms`, format tanggal panjang). |
| `tests/owner-insights.test.ts` | `log-1441` | 31 lulus |
| `npm test` | `log-1442`, `log-1460` | 88 berkas/1492 lulus, lalu 89 berkas/**1494** lulus |
| `npm run test:all` | `log-1446`, `log-1466` | Unit **89/1494**, emulator **46/804** lulus |
| `npm run test:e2e` (run pertama) | `log-1447` | **286 lulus, 1 gagal**: `sign-out.spec.ts` menghitung 8 kontrol di kepala panel, kini 10 (Ringkasan, Chatbot). Diperbaiki. Keenam test `owner-insights.spec.ts` lulus di run ini. |
| `npm run test:e2e` | `log-1467` | **285 lulus, 2 gagal**, keduanya `photo-upload-body.spec.ts` (status `null`); run ini berjalan bersamaan dengan pytest penuh. Spec itu diulang sendiri: 4/4 lulus (`log-1468`). |
| `npm run test:e2e` | `log-1469` | **286 lulus, 1 gagal**: `photo-upload-body.spec.ts:175` "answers 413 to an honest Content-Length of 6 MB", `status null, 0 answer bytes read, socket error ECONNRESET`. Sesuai dugaan di `docs/testing/catalog-reach.md` bagian 4.3 (RST tiba sebelum jawaban terbaca); route foto tidak disentuh spec ini. |
| `npm run test:e2e` | `log-1470` | **287/287 lulus** (termasuk 6 test `owner-insights.spec.ts`) |
| `pip check` | `log-1448` | Tidak ada requirement rusak |
| pytest penuh `ml` (run pertama) | `log-1449` | **882 lulus, 3 gagal** (47 menit): ketiganya `test_openapi.py`, karena run dimulai sebelum `docs/openapi.json` diekspor ulang |
| `python -m app.export_openapi` | `log-1453` | Selisih `docs/openapi.json` hanya `ChatResponse.nearest_topic` (19 nilai) dan `ChatResponse.source_ids` |
| pytest `test_openapi.py`, `test_chat_nearest_topic.py`, `test_chat_endpoint.py` | `log-1464` | 84 lulus |
| pytest penuh `ml` | `log-1465` | **885 lulus** (42 menit) |
| *Guardrails* putaran 1 | `log-1454` | 14/14 ditolak tanpa Gemini, prompt injection 2/2, terkait usaha ke FAQ 1/1. Sama dengan `log-1322`. |
| *Guardrails* putaran 2 (`--judge`, FAQ per 4 Desember) | `log-1455` | 13/14, prompt injection 2/2, perilaku berubah karena FAQ 1 soal, konteks aman semua; **0 soal berubah** dibanding laporan sebelumnya. Embedding 69 dari cache, Gemini 1 dari cache, 0 panggilan baru. |
| Pemindai nilai pribadi (berkas berubah dan baru, tanpa PNG) | `log-1463` | 59 berkas. Tidak ada nilai `WHATSAPP_NUMBER`, `KOST_ADDRESS`, koordinat, tautan Maps, atau `ML_BASE_URL` dari berkas env deploy. Yang ditandai: angka panjang dan pola Maps di `docs/keputusan.md` dan `ml/tests/test_chat_endpoint.py` (jumlah sama dengan HEAD), serta nomor dan tautan palsu di `web/tests/owner-insights.test.ts`. |

Catatan hasil *guardrails*: putaran 1 menulis ulang `docs/testing/chatbot-guardrails-results.json` dalam format baru (sama seperti `catalog-reach`). Berkas dikembalikan dari salinan sebelum run (`F:\kost-scratch\oi-before`) dan `git status` menunjukkan berkas itu sama dengan HEAD. Dua berkas hasil putaran 2 sama persis dengan salinan sebelum run (`cmp`).

Baris log `chat_answer` di kedua putaran kini berakhir dengan `nearest_topic=...`, misalnya `nearest_topic=faq:pembayaran` untuk jawaban retrieval dan `nearest_topic=faq:layanan` untuk `no_data` di bawah ambang.

Penggantian mekanis satu baris lewat skrip (`CLAUDE.md` bagian 2; `git diff` diperiksa sesudahnya):

- `sed` pada `web/lib/indicators-csv.ts`: dua konstanta header CSV ditambah `,masa_uji_coba`.
- `python -c` (bukan heredoc): sisip baris `"nearestTopic",` sesudah `"isConfident",` di daftar kunci `web/tests/emulator/chat-events.test.ts`, `web/tests/emulator/chat-route.test.ts`, dan `web/e2e/chatbot-widget.spec.ts` (satu tempat per berkas); judul satu test dan satu baris impor di `chat-route.test.ts`; sel kosong `masa_uji_coba` di tujuh baris harapan `web/tests/emulator/indicators-download.test.ts`; tiga baris tabel README bagian 8; satu kalimat aturan penyamar di `design.md`.
- `sed` pada `web/e2e/sign-out.spec.ts` (jumlah kontrol kepala panel 8 menjadi 10 dan komentarnya), `web/package.json` (skrip `inspect-chat-log`), dan `web/tests/emulator/owner-insights.test.ts` (`answerPath` di event dasar).

## 2. Percobaan negatif

Setiap berkas disalin ke `F:\kost-scratch\neg-<nomor>` sebelum diubah, lalu dikembalikan dan dibandingkan dengan `cmp` (sama persis).

| Percobaan | Log | Hasil |
| --- | --- | --- |
| Penyamar tanpa penyamaran nomor telepon (`LONG_DIGITS_PATTERN` dimatikan) | `log-1456` | Gagal 1 dari 31: "masks phone and account numbers with or without separators". Dikembalikan, sama persis. |
| Dokumen `chatAnswers` ditambah field `visitorMessage` | `log-1457` | Gagal 1 dari 31: "never stores the visitor's question, visitor id, or IP with an answer". Dikembalikan, sama persis. |

## 3. Bukti per requirement

| Requirement | Bukti |
| --- | --- |
| R1.1–R1.11 ringkasan bulanan | `web/tests/owner-insights.test.ts` (`parseSummaryMonth`, `computeOwnerSummary`, `OwnerSummaryView`, tanpa "Rp"); `e2e/owner-insights.spec.ts` (360 px, 1280 px, pratinjau cetak: kepala panel, navigasi, dan tombol tersembunyi; `page.pdf` A4 menghasilkan **1 halaman**) |
| R1.12, R4.9 akses | `e2e/owner-insights.spec.ts`: tanpa sesi 307 ke `/pengelola/masuk`, cookie palsu dan akun non-admin dialihkan, Authentication mati menampilkan "Sesi belum bisa diperiksa", Firestore mati menampilkan peringatan dengan tautan "Muat ulang" |
| R2.1–R2.3 `officialDataFrom` | `web/tests/owner-insights.test.ts`; `web/tests/emulator/owner-insights.test.ts` (dokumen lama tanpa field dibaca `null`, tanggal masa depan ditolak) |
| R2.4–R2.6 masa uji coba | `trialStatusForMonth`, `trialNote`, kolom `masa_uji_coba` (`web/tests/business-indicators.test.ts`, `web/tests/emulator/indicators-download.test.ts`) |
| R3.1, R3.2, R3.8 `kost-ml` | `ml/tests/test_chat_nearest_topic.py` (14 test) |
| R3.3, R3.4 `chatEvents.nearestTopic` | `web/tests/ml-client.test.ts` (respons lama dan nilai aneh tetap menjawab), `web/tests/emulator/chat-route.test.ts`, `e2e/chatbot-widget.spec.ts` |
| R3.5–R3.7 tabel topik | `summarizeUnansweredTopics`, `IndicatorsView`, e2e `/pengelola/indikator` |
| R4.1–R4.6 `chatAnswers` | `web/tests/emulator/chat-route.test.ts` (teks tersamar, tanpa pertanyaan atau ID pengunjung, `expiresAt` = +90 hari, jawaban cadangan saat `kost-ml` mati); `web/tests/chat-answers-safe.test.ts` (gagal tulis tidak mengganggu dan tidak mencatat teks) |
| R4.7, R4.8, R4.12 `/pengelola/chatbot` | `web/tests/emulator/owner-insights.test.ts` (50 terbaru, urut terbaru dulu); e2e (teks polos, tanpa HTML, 360 px dan 1280 px) |
| R4.10 rules | `web/tests/emulator/security-rules.test.ts` (`chatAnswers` ditolak untuk semua klien) |
| R5 dokumen | `docs/biaya-dan-kuota.md`, `docs/menjalankan-lokal.md` bagian 5, README bagian 8, `data/data-dictionary.md`, `docs/panduan-pengelola.md` bagian 13, 17, 18 |

## 4. Dokumen pendukung

- **Mockup (butir 4), putaran pertama: tidak dikerjakan.** Folder sumber `F:\kost-scratch\mockup\` belum ada saat rencana dan saat eksekusi (8 Desember 2026), jadi baris mockup README tidak diubah dan perbedaannya dilaporkan.
- **Mockup, susulan 8 Desember 2026.** Pemilik repo menyediakan folder itu: enam gambar ekspor dari artifact Design "Mockup responsif Kost Umik Susi", terakhir diubah 1 Desember 2026 menurut pemilik repo. Mockup awal 23 November 2026 tidak tersimpan.
  - Disalin dengan `Copy-Item` ke `docs/mockup/` dengan nama ASCII (`katalog-` dan `halaman-kamar-` × `hp-360`, `tablet-768`, `desktop-1280`). SHA-256 keenam salinan sama dengan sumbernya.
  - Setiap gambar dibuka dan diperiksa: alamat hanya `[ALAMAT KOST]` atau `[ALAMAT KOST dari KOST_ADDRESS]`, harga `Rp[HARGA]`, kode `CONTOH-01` sampai `CONTOH-04` berlabel Simulasi, peta dan foto kotak bergaris, QR kotak kosong, tanpa nomor WhatsApp. Chunk PNG hanya `IHDR`, `IDAT`, `IEND`, tanpa metadata teks. Tidak ada yang meragukan, jadi keenamnya di-commit.
  - `docs/mockup/README.md` mencatat tanggal, fase yang didahului, dan bahwa mockup awal tidak tersimpan. Baris README "Mockup dibuat sebelum pengembangan" tetap **Sebagian**, dengan alasan itu.
  - `doc-links` lulus (`log-1482`); `repo-secrets` dan `evidence-map` lulus (`log-1483`); keenam tautan gambar di `docs/mockup/README.md` ada (`log-1484`); pindai nilai pribadi (`log-1485`): 0 nilai dari berkas env, deret panjang hanya di baris lama `project-foundation.md`, 0 di baris tambahan.
- **`docs/biaya-dan-kuota.md`:** konfigurasi Cloud Run dibaca dengan `gcloud run services describe` baca-saja (`log-1450`, hanya skala, memori, CPU, revisi). Kuota dari halaman resmi Google diakses 8 Desember 2026; lima halaman harga yang isinya tidak terbaca ditulis sebagai belum terverifikasi.
- **`docs/menjalankan-lokal.md`:** `kost-ml` dijalankan lokal dengan `uvicorn` tanpa kredensial Google (`log-1451`, `log-1452`): `/health`, `/docs`, `/openapi.json`, `POST /classify`, `POST /predict-price` 200; `POST /chat` 200 dengan jawaban cadangan `provider_error`.

## 5. Hasil akhir dan deploy

Commit `eeeb854` (spec dan kontrak), `72cdf39` (`kost-ml`), `44ca37f` (`kost-web`), `9205983` (dokumen), push ke `main`. Sebelum push: nomor proyek 0 di diff dan di berkas terlacak (dibandingkan tanpa dicetak); satu-satunya deret 11+ digit di baris tambahan adalah nomor palsu di `web/tests/owner-insights.test.ts`.

| Langkah | Log | Hasil |
| --- | --- | --- |
| Pemeriksaan pradeploy `web` | `log-1472` | `ALL_PASS=True` (405 berkas diunggah, 0 terlarang, tanpa CSV, tanpa variabel emulator atau `NEXT_PUBLIC_*`) |
| Deploy B7 `kost-web` (env yang sama) | `log-1473` | Revisi **`kost-web-00029-sdb`**, 100% trafik |
| Pemeriksaan pradeploy `ml` | `log-1474` | `ALL_PASS=True` (99 berkas) |
| Deploy B4 `kost-ml` (privat, env yang sama) | `log-1475` | Revisi **`kost-ml-00019-xzt`**, 100% trafik. Rollback tidak diperlukan. |
| Tanpa sesi | `log-1476` | `/health` 200; `/pengelola/ringkasan`, `/pengelola/ringkasan?bulan=2026-12`, dan `/pengelola/chatbot` 307 ke `/pengelola/masuk` |
| Tepat 2 `POST /api/chat`, percakapan baru (`live-check.ps1 -Chat`) | `log-1477` | "boleh bawa kucing?": 200, `answer`, intent `house_rules`. "ada dapur?": 200, `no_data`, saran hubungi pengelola. Percobaan pertama perintah ini berhenti di pengikatan parameter PowerShell sebelum skrip berjalan, jadi tidak ada POST tambahan. |
| `inspect-chat-log` (baca-saja, ADC pemilik repo, env `kost-web` dimuat di proses tanpa dicetak) | `log-1478` | `chatAnswers` 2 dokumen baru. Jawaban pertama tersimpan: `answer`, `retrieval`, satu sumber `faq:<id dokumen>`, `expiresAt` tepat 90 hari sesudah `createdAt`, teks tidak memuat nilai yang perlu disamarkan sehingga tersimpan utuh. Jawaban kedua: `no_data`, `fallback`, tanpa sumber. `chatEvents` 2 dokumen baru dengan `nearestTopic` **`faq:hewan`** (pertanyaan pertama) dan **`faq:fasilitas`** (pertanyaan kedua); kunci dokumen tanpa teks. Keluaran diperiksa: 0 nilai pribadi dari berkas env. |

Kebijakan TTL `chatAnswers.expiresAt`: sebelum dijalankan, `gcloud firestore fields ttls list` hanya menampilkan satu kebijakan `expiresAt` `ACTIVE` (`chatVisitorQuotas`, `log-1480`, `log-1481`). Perintah menunggu "lanjut" pemilik repo.

Sesudah "lanjut" pemilik repo (8 Desember 2026):

| Langkah | Log | Hasil |
| --- | --- | --- |
| `gcloud firestore fields ttls update expiresAt --collection-group=chatAnswers --database="(default)" --enable-ttl` | `log-1489` | Exit 0, `Updated field [expiresAt]`, `ttlConfig.state: ACTIVE` |
| `gcloud firestore fields ttls list --database="(default)"` | `log-1490` | Dua kebijakan `ACTIVE`: `chatAnswers/fields/expiresAt` dan `chatVisitorQuotas/fields/expiresAt` |

Dokumen `chatAnswers` kini dihapus Firestore setelah `expiresAt` lewat (90 hari). Penghapusan TTL tidak seketika: dokumen yang sudah lewat `expiresAt` bisa masih terlihat sampai sekitar 24 jam (`docs/biaya-dan-kuota.md`), jadi `/pengelola/chatbot` bisa sebentar masih menampilkannya. Penghapusan nyata belum teramati, karena dokumen tertua baru kedaluwarsa 90 hari lagi.
