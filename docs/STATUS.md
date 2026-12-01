# Status proyek

Diperbarui 1 Desember 2026. Dibaca di awal sesi; tiap sesi hanya memperbarui
bagian yang berubah (`CLAUDE.md` bagian 2). Riwayat per sesi dan lingkungan
kerja ada di `docs/testing/project-foundation.md`.

## Ringkasan

Katalog online kamar Kost Umik Susi, Surabaya. Repo pribadi sebagai pembanding
versi tim capstone Asah 2026 (A26-CS214). Stack-nya sengaja menyimpang dari
Project Plan (`docs/keputusan.md`, "Penyimpangan dari Project Plan").

Selesai: spec 1 sampai 6 (`project-foundation` sampai `popular-rooms`), spec 8 (`chatbot-question-dataset`), spec `room-filter` (saringan katalog `/`, 1 Des 2026), spec `room-promotion` (bagikan kamar kosong, poster A4, dan label QR cetak di panel pengelola, 1 Des 2026), spec `business-indicators` (riwayat status `roomStatusEvents`, indikator keterisian `/pengelola/indikator`, atribusi `?dari=` & `POST /api/visits`, dan ekspor CSV `/pengelola/indikator/unduh`, 1 Des 2026),
dan `docs/panduan-pengelola.md` (hasil akhir wajib `project-plan` baris 64,
dengan tangkapan layar 360 px di `docs/panduan/` dan penjaga
`web/tests/manager-guide.test.ts`). Arahan tampilan di `docs/tampilan.md`;
cara menjalankan di `README.md`.

## Stack

- `web` (Node.js >= 24.12.0; image 24.16.0): Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3, Tailwind CSS 4.3.5,
  Zod 4.6.7, `firebase-admin` 14.5.1, `firebase` 13.4.0 (hanya halaman masuk),
  `sharp` 0.35.5, `qrcode-generator` 2.0.4; huruf lewat `next/font`. Uji: Vitest (`npm run test:all`) dan Playwright (`npm run test:e2e`), keduanya wajib lulus sebelum centang untuk task `web`.
- `ml`: Python 3.12.10 di venv `ml/.venv` (tidak dilacak); fastapi 0.165.0,
  uvicorn 0.54.0, pydantic 2.14.4; pytest 9.2.0 dan httpx 0.28.1; semua
  dipin `==`. Image `python:3.12.16-slim-trixie`. Perintah di `README.md`.
- Google Cloud: Firestore dan bucket foto privat di `asia-southeast2`; Cloud
  Run dan Cloud Build untuk deploy.

## Status spec

| Spec | Fase | Disetujui |
| --- | --- | --- |
| `project-foundation` | Semua 62 task selesai. Dari 279 kriteria: 241 lulus, 11 lulus sebagian, 8 belum diuji ([nyata], menunggu spec 11 dan 12; `5.8`, `8.14`, `11.21`, `20.7` lulus di Task A6–A7, `17.6` lulus sebagian 1 instans di Task A8, 30 Nov 2026), 19 dikerjakan spec lain ([layar]). Rincian di `docs/testing/project-foundation-bukti.md`. | Requirements, design, tasks: ya, 17–22 Nov 2026 (`docs/keputusan.md`). T1–T67 dan Kontrak v0.5: ya. |
| `admin-auth` | 10 dari 10 task selesai (23 Nov 2026). Lulus kecuali R2.7, R2.9, R3.4, R6.3 (sebagian) dan R3.8, R5.4 ([nyata]). Bukti: `docs/testing/admin-auth.md`. | Semua fase: ya, 22 Nov 2026; A10, A11, K11, dan perubahan A2 diterima |
| `room-management` | 17 dari 17 task selesai (24 Nov 2026). Bukti: `docs/testing/room-management.md` ("Task 15"); R3.4, R3.5, R6.2, R8.6 sebagian; R11.7 [nyata]. | Semua fase: ya, 22 Nov 2026; K12–K15 dan task 17: ya |
| `public-catalog` | 17 dari 17 task selesai (23–24 Nov 2026; Task 14 revisi sematan Google Maps & tautan tempat dan Task 15 tautan publik kamar pada pesan tombol WhatsApp selesai 30 Nov 2026). Lulus kecuali R3.5 (sebagian: tanpa JS, batas diterima) dan R3.8, R4.8, R5.7 ([nyata]). Bukti: `docs/testing/public-catalog.md`. | Semua fase: ya, 22–23 Nov 2026; C11–C24, revisi Jawaban 3 & Jawaban 1 (30 Nov 2026): ya |
| `room-dashboard` | 7 dari 7 task selesai (24 Nov 2026). Semua 31 kriteria lulus; tanpa [nyata]. Bukti: `docs/testing/room-dashboard.md`. | Semua fase: ya, 24 Nov 2026; D1–D5 diterima |
| `popular-rooms` | 7 dari 7 task selesai (24–25 Nov 2026). Semua 32 kriteria lulus (data emulator saja, R3.3). Indikator "Kamar paling diminati" tidak diklaim. Bukti: `docs/testing/popular-rooms.md`. | Semua fase: ya, 24 Nov 2026; P1–P6 diterima |
| `chatbot-question-dataset` | 9 dari 9 task selesai (29 Nov 2026). 248 baris / 76 grup (222 `team_authored` + 26 `interview_informed`; `real_anonymized = 0`; rasio `1,47:1`), 100% `reviewed` oleh `Abhista` (`final_reviewed`, `ready_for_spec_10: true`; audit AI hanya pra-tinjauan; belum ditinjau Andi). `train` 200/61 grup, `test` 48/15 grup, 0 kebocoran (`seed = 42`). Bukti: `docs/testing/chatbot-question-dataset.md`. | Semua fase & revisi: ya, 25–29 Nov 2026 (Jawaban 1–6; Q1–Q12; sesi tinjauan 14 giliran) |
| `question-classification` | Draf requirements selesai (25 Nov 2026); **ditahan menunggu keputusan Andi** (cara klasifikasi, paket `scikit-learn`; `ready_for_spec_10: true` di spec 8 hanya berarti dataset siap). | Belum |
| `model-service-chatbot` | Draf requirements selesai (25 Nov 2026; diperbarui 27 Nov 2026 dengan kandidat fakta `house_rules` `[perlu konfirmasi UMKM]` yang dilarang dipakai sebelum dikonfirmasi); **ditahan menunggu keputusan Andi** (klien Gemini, paket `google-genai`). | Belum |
| `room-data-analysis` & `clustering-comparison` | Belum dibuat; tidak lagi harus menunggu data UMKM (keputusan 29 Nov 2026), tetapi objek clustering dan sumber datasetnya menunggu keputusan pemilik repo. | Belum |
| `gcp-deployment` | Tahap A: **A1–A8 selesai; A9–A10 ditunda sampai presentasi/serah terima** (30 Nov 2026; cukup untuk MVP dengan A1–A8 selesai; revisi aktif **`kost-web-00009-tfk`** 100% pasca deploy ulang revisi sumber `"tautan"` 1 Des 2026, `17.6` lulus sebagian 1 instans, memori 1 GiB stabil 15–20% / puncak ~35%, 11 `MaxListenersExceededWarning` dipantau). Selama penundaan: katalog publik menampilkan `CONTOH-01` berlabel simulasi, belum ada akun pengelola UMKM (panel hanya dipakai akun pemilik repo), dan belum ada kamar asli terverifikasi. Tahap B (`kost-ml`/chatbot) terkunci sampai spec 10–11 selesai. Bukti: `docs/testing/gcp-deployment.md`. | Semua fase: ya (25–27 Nov 2026); Jawaban 1–10, G1–G8, & penundaan A9–A10 (30 Nov 2026) diterima |
| `room-filter` *(tambahan)* | 4 dari 4 task selesai (1 Des 2026) dan terdeploy di `kost-web-00006-7md` (terbawa di `kost-web-00009-tfk`). Saringan server-side di `/` via form GET (`?ac=ya\|tidak&kmd=1&rumah=depan\|belakang&tersedia=1`); R2.2 lulus sebagian (batas streaming `cacheComponents` tanpa JS, `F7`); seluruh invarian terjaga. Bukti: `docs/testing/room-filter.md`. | Semua fase & `F1`–`F8`: ya, 1 Des 2026 (digantikan sebagian oleh keputusan tata kelola 1 Des 2026) |
| `room-promotion` | 5 dari 5 task selesai (1 Des 2026) dan terdeploy di `kost-web-00007-rf2` (terbawa & diperluas `?dari=` di `kost-web-00009-tfk`). `/pengelola/bagikan`, `/pengelola/poster`, dan `/pengelola/poster/label`; seluruh rute tanpa sesi dialihkan `307` ke `/pengelola/masuk`. Bukti: `docs/testing/room-promotion.md`. | Semua fase & `PR1`–`PR8`: ya, 1 Des 2026 |
| `business-indicators` | 8 dari 8 task selesai (1 Des 2026) dan terdeploy di `kost-web-00009-tfk`. Transaksi `roomStatusEvents`, halaman `/pengelola/indikator` (keterisian WIB, kamar kosong terlama, filter GET, tabel 30 hari 5 sumber promosi termasuk `"Tautan dibagikan pengunjung"` & saringan), `?dari=poster\|label\|bagikan\|tautan` (QR & `"Salin tautan"` publik ke `?dari=tautan` tanpa meneruskan `?dari=` lama; kanonis/`og:url`/WA tetap bersih), `POST /api/visits` (`visitDays`), `whatsappClickDays.bySource`, dan CSV UTF-8 `/pengelola/indikator/unduh?jenis=status\|harian` (didokumentasikan di `data/data-dictionary.md`); seluruh rute tanpa sesi `307` ke `/pengelola/masuk`. Bukti: `docs/testing/business-indicators.md`. | Semua fase, skema tambahan, `BI1`–`BI9`, & revisi `"tautan"`: ya, 1 Des 2026 |

## Langkah berikutnya

1. `gcp-deployment` (spec 12) Tahap A: **A1–A8 selesai; A9–A10 ditunda sampai presentasi akhir atau serah terima** (keputusan pemilik repo 30 Nov 2026; cukup untuk MVP; selama penundaan katalog menampilkan `CONTOH-01` berlabel simulasi, belum ada akun pengelola UMKM dan panel hanya dipakai akun pemilik repo, belum ada kamar asli terverifikasi; 11 `MaxListenersExceededWarning` di `[PassThrough]` tetap dipantau; A11 penutup bukti Tahap A menunggu arahan pemilik repo). Tahap B terkunci sampai spec 10–11 selesai (ditahan menunggu Andi; `ready_for_spec_10` di spec 8 hanya berarti dataset siap); spec 7 & 9 menunggu keputusan pemilik repo atas objek clustering dan sumber dataset (tidak lagi harus menunggu data UMKM per keputusan 29 Nov 2026).
2. Deploy pratinjau berhenti sesudah langkah 6 dan 8a.1 (`docs/testing/deploy-pratinjau.md`). Tanpa perintah ke proyek sungguhan tanpa izin spesifik (`GEMINI.md`, `CLAUDE.md` bagian 12).
3. Uji terakhir (Node.js 24.16.0, 1 Des 2026): `web` `tsc` 0 error, `lint` 0 error, unit 72/1223, emulator 41/697 (`log-593`, 0 crash `0xC0000409`), `test:e2e` 242 (`log-594`, 6.4m); `ml` `pytest` 154 (29 Nov 2026). Build Cloud Build dengan `next/font` lulus pada 1 Des 2026 (`kost-web-00009-tfk`).

## Keputusan terbuka

Rincian di `docs/keputusan.md` dan ringkasan wawancara di `docs/wawancara/2026-11-24-pengelola.md`.

- **Ditahan menunggu Andi (spec 10 & 11):** cara klasifikasi (model ringan vs Gemini API), pemisahan endpoint, klien Gemini (`google-genai` vs REST), paket `scikit-learn` & `google-genai` (belum dipasang), letak template prompt, pilihan `GEMINI_MODEL` & region Vertex AI.
- **Spec 7 & 9 (tidak lagi harus menunggu data UMKM — keputusan 29 Nov 2026):** proyek boleh memakai dataset publik berlisensi jelas atau data dummy buatan tim berlabel jelas (tanpa dilaporkan sebagai data usaha/bukti data nyata), **tetapi objek clustering dan sumber datasetnya masih perlu diputuskan pemilik repo** (beserta letak logika cleaning Bondan; sumber dataset harga hanya bila `price-prediction` dibuka). Bila memakai data UMKM, tetap perlu data kamar/foto asli & jawaban UMKM apakah ringkasan hunian per kamar per bulan sejak Agustus–Oktober 2026 tanpa nama/nominal boleh dipakai.
- **Menunggu UMKM (`gcp-deployment` & fitur terkait):** nomor WhatsApp `62...` (diterima 30 Nov 2026), email pengelola (diterima 30 Nov 2026; akun sendiri; akun pemilik untuk uji sampai serah terima), alamat resmi (diterima 30 Nov 2026), titik peta (diterima 30 Nov 2026), daftar fasilitas baku (Bondan), teks WhatsApp, kamar terisi tetap tampil, rincian dashboard, aturan kost untuk FAQ statis, serta **konfirmasi lanjutan dari wawancara 24 Nov 2026:** (1) apakah listrik dan air termasuk harga; (2) besaran pasti biaya alat listrik (batas watt, alat apa saja, nominal, per bulan atau sekali bayar, apakah laptop kena); (3) rincian sekamar berdua (izin dua orang sudah pasti; biaya orang kedua & soal kasur belum); (4) kamar mana saja yang punya kamar mandi dalam dan kamar mana yang ber-AC. Sudah diputuskan untuk `gcp-deployment`: `--max-instances 2` keduanya, `roles/firebaseauth.admin` untuk MVP, persempit API kunci web tanpa referrer + uji HP, TTL `chatVisitorQuotas` di Tahap B, `CONTOH-01` dinonaktifkan setelah kamar asli masuk, `[alamat situs]` boleh ditulis saat deploy, Tahap A & Tahap B.
- Menunggu konfirmasi pemilik repo: perintah `web` dan `ml`, asumsi `project-foundation` task 5 (dan akibat "Docker lokal tidak dipasang").
- Batas yang diterima: tanpa JavaScript, halaman publik hanya menampilkan status memuat; metadata pratinjau tetap di HTML awal.
- PC: gcloud masuk dengan akun pemilik, ADC `authorized_user` ada, `GOOGLE_APPLICATION_CREDENTIALS` kosong; test tidak membacanya (task 61). Folder `F:\readme-uji-58` dan `F:\readme-uji-58-2` diserahkan ke pemilik.
- Dibawa ke spec lain: akhir `docs/testing/project-foundation-bukti.md` dan `.kiro/specs/gcp-deployment/requirements.md`.
- Crash 0xC0000409 (worker task 42, `create-admin`, deploy pratinjau) dipantau di setiap run di Node.js 24.16.0; muncul 1x pada worker `photo-upload-checks.test.ts` di `log-487` (30 Nov 2026; lulus bersih pada ulangan `log-488` & `log-489`).
- Belum terverifikasi: `design.md` "Risks and Open Verification", `docs/setup-gcp.md`, sesi pengelola di proyek sungguhan (8.15; 8.14 & 5.8 lulus di Task A6).

## Belum siap

- Docker tidak dipasang (keputusan pemilik repo); image dibangun Cloud Build.
- PC siap untuk test `web` dan `ml`. Laptop belum: 8 GB, Python 3.12 belum ada, masih di branch lama. Rincian di catatan uji, "Lingkungan kerja".
