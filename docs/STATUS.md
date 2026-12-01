# Status proyek

Diperbarui 1 Desember 2026. Dibaca di awal sesi; tiap sesi hanya memperbarui
bagian yang berubah (`CLAUDE.md` bagian 2). Riwayat per sesi dan lingkungan
kerja ada di `docs/testing/project-foundation.md`.

## Ringkasan

Katalog online kamar Kost Umik Susi, Surabaya. Repo pribadi sebagai pembanding
versi tim capstone Asah 2026 (A26-CS214). Stack-nya sengaja menyimpang dari
Project Plan (`docs/keputusan.md`, "Penyimpangan dari Project Plan").

Selesai: spec 1 sampai 6 (`project-foundation` sampai `popular-rooms`), spec 8
(`chatbot-question-dataset`), spec 10 (`question-classification`, 1 Des 2026),
spec `room-filter` (saringan katalog `/`, 1 Des 2026), spec `room-promotion`
(bagikan kamar kosong, poster A4, dan label QR cetak, 1 Des 2026), spec
`business-indicators` (`roomStatusEvents`, `/pengelola/indikator`, atribusi
`?dari=` & `POST /api/visits`, ekspor CSV, 1 Des 2026), dan
`docs/panduan-pengelola.md` (tangkapan layar 360 px di `docs/panduan/`,
penjaga `web/tests/manager-guide.test.ts`). Arahan tampilan di
`docs/tampilan.md`; cara menjalankan di `README.md`.

## Stack

- `web` (Node.js >= 24.12.0; image 24.16.0): Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3, Tailwind CSS 4.3.5,
  Zod 4.6.7, `firebase-admin` 14.5.1, `firebase` 13.4.0 (hanya halaman masuk),
  `sharp` 0.35.5, `qrcode-generator` 2.0.4; huruf lewat `next/font`. Uji: Vitest (`npm run test:all`) dan Playwright (`npm run test:e2e`), keduanya wajib lulus sebelum centang untuk task `web`.
- `ml`: Python 3.12.10 di venv `ml/.venv` (tidak dilacak); fastapi 0.165.0,
  uvicorn 0.54.0, pydantic 2.14.4, scikit-learn 1.9.1 (numpy 2.5.5, scipy 1.18.1,
  joblib 1.6.0, cloudpickle 3.1.3, narwhals 2.30.0, threadpoolctl 3.8.0; cek PyPI 1 Des 2026);
  pytest 9.2.0 dan httpx 0.28.1; semua dipin `==`. Image `python:3.12.16-slim-trixie`. Perintah di `README.md`.
- Google Cloud: Firestore dan bucket foto privat di `asia-southeast2`; Cloud
  Run dan Cloud Build untuk deploy.

## Status spec

| Spec | Fase | Disetujui |
| --- | --- | --- |
| `project-foundation` | Semua 62 task selesai. Dari 279 kriteria: 241 lulus, 11 lulus sebagian, 8 belum diuji ([nyata], menunggu spec 11 dan 12; `5.8`, `8.14`, `11.21`, `20.7` lulus di Task A6–A7, `17.6` lulus sebagian 1 instans di Task A8, 30 Nov 2026), 19 dikerjakan spec lain ([layar]). Bukti: `docs/testing/project-foundation-bukti.md`. | Requirements, design, tasks: ya, 17–22 Nov 2026 (`docs/keputusan.md`). T1–T67 dan Kontrak v0.5: ya. |
| `admin-auth` | 10 dari 10 task selesai (23 Nov 2026). Lulus kecuali R2.7, R2.9, R3.4, R6.3 (sebagian) dan R3.8, R5.4 ([nyata]). Bukti: `docs/testing/admin-auth.md`. | Semua fase: ya, 22 Nov 2026; A10, A11, K11, dan perubahan A2 diterima |
| `room-management` | 17 dari 17 task selesai (24 Nov 2026). Bukti: `docs/testing/room-management.md` ("Task 15"); R3.4, R3.5, R6.2, R8.6 sebagian; R11.7 [nyata]. | Semua fase: ya, 22 Nov 2026; K12–K15 dan task 17: ya |
| `public-catalog` | 17 dari 17 task selesai (23–24 Nov 2026; Task 14 Google Maps & Task 15 tautan kamar di pesan WA selesai 30 Nov 2026). Lulus kecuali R3.5 (sebagian) dan R3.8, R4.8, R5.7 ([nyata]). Bukti: `docs/testing/public-catalog.md`. | Semua fase: ya, 22–23 Nov 2026; C11–C24, revisi 30 Nov 2026: ya |
| `room-dashboard` | 7 dari 7 task selesai (24 Nov 2026). Semua 31 kriteria lulus; tanpa [nyata]. Bukti: `docs/testing/room-dashboard.md`. | Semua fase: ya, 24 Nov 2026; D1–D5 diterima |
| `popular-rooms` | 7 dari 7 task selesai (24–25 Nov 2026). Semua 32 kriteria lulus (data emulator saja, R3.3). Indikator "Kamar paling diminati" tidak diklaim. Bukti: `docs/testing/popular-rooms.md`. | Semua fase: ya, 24 Nov 2026; P1–P6 diterima |
| `chatbot-question-dataset` | 9 dari 9 task selesai (29 Nov 2026). 248 baris / 76 grup (222 `team_authored` + 26 `interview_informed`; `real_anonymized = 0`; rasio `1,47:1`), 100% `reviewed` oleh `Abhista` (`final_reviewed`, `ready_for_spec_10: true`). `train` 200/61 grup, `test` 48/15 grup, 0 kebocoran (`seed = 42`). Bukti: `docs/testing/chatbot-question-dataset.md`. | Semua fase & revisi: ya, 25–29 Nov 2026 (Jawaban 1–6; Q1–Q12; sesi tinjauan) |
| `question-classification` | 7 dari 7 task selesai + perbaikan pasca-tinjauan (1 Des 2026, luring, tanpa deploy `kost-ml`). `pipelines.question_classification` (`seed = 42`): terpilih `char_wb_tfidf_logreg` (`C=2.0`, `balanced`, CV `0,6557 ± 0,0862` vs A `0,5611`, baseline `0,0435`; ambang OOF `0,30`; *learning curve* masih naik `0,4824 -> 0,6557`); `test.csv` (48/15 grup, `simulated_only`): acc `0,8125`, macro-F1 `0,8139`. `POST /classify` (termasuk cek `package_versions` sebelum `joblib.load`) + `docs/openapi.json` + artefak tunggal di `ml/artifacts/`. Bukti: `docs/testing/question-classification.md`. | Semua fase, Jawaban 1–6, R7, `QC1`–`QC5`, & perbaikan pasca-tinjauan: ya, 1 Des 2026 (penahanan menunggu Andi dicabut) |
| `model-service-chatbot` | Draf requirements selesai (25 Nov 2026; diperbarui 27 Nov 2026 dengan kandidat fakta `house_rules` `[perlu konfirmasi UMKM]` yang dilarang dipakai sebelum dikonfirmasi); **belum disetujui / ditahan** (klien Gemini, paket `google-genai`). | Belum |
| `room-data-analysis` & `clustering-comparison` | Belum dibuat; tidak lagi harus menunggu data UMKM (keputusan 29 Nov 2026), tetapi objek clustering dan sumber datasetnya menunggu keputusan pemilik repo. | Belum |
| `gcp-deployment` | Tahap A: **A1–A8 selesai; A9–A10 ditunda sampai presentasi/serah terima** (30 Nov 2026; revisi aktif **`kost-web-00009-tfk`** 100% pasca revisi `"tautan"` 1 Des 2026, memori 1 GiB stabil 15–20% / puncak ~35%, 11 `MaxListenersExceededWarning` dipantau). Selama penundaan: `CONTOH-01` simulasi tampil, belum ada akun pengelola UMKM maupun kamar asli terverifikasi. Tahap B (`kost-ml`/chatbot) terkunci sampai spec 11 selesai. Bukti: `docs/testing/gcp-deployment.md`. | Semua fase: ya (25–27 Nov 2026); Jawaban 1–10, G1–G8, & penundaan A9–A10 (30 Nov 2026) diterima |
| `room-filter` | 4 dari 4 task selesai (1 Des 2026), terdeploy di `kost-web-00009-tfk`. Saringan server-side `/` via form GET; R2.2 lulus sebagian (tanpa JS, `F7`). Bukti: `docs/testing/room-filter.md`. | Semua fase & `F1`–`F8`: ya, 1 Des 2026 |
| `room-promotion` | 5 dari 5 task selesai (1 Des 2026), terdeploy di `kost-web-00009-tfk`. `/pengelola/bagikan`, `/pengelola/poster`, `/pengelola/poster/label`; tanpa sesi dialihkan `307`. Bukti: `docs/testing/room-promotion.md`. | Semua fase & `PR1`–`PR8`: ya, 1 Des 2026 |
| `business-indicators` | 8 dari 8 task selesai (1 Des 2026), terdeploy di `kost-web-00009-tfk`. `roomStatusEvents`, `/pengelola/indikator`, `?dari=poster\|label\|bagikan\|tautan`, `POST /api/visits` (`visitDays`), `whatsappClickDays.bySource`, CSV `/pengelola/indikator/unduh?jenis=status\|harian`. Bukti: `docs/testing/business-indicators.md`. | Semua fase, skema tambahan, `BI1`–`BI9`, & revisi `"tautan"`: ya, 1 Des 2026 |

## Langkah berikutnya

1. `gcp-deployment` (spec 12) Tahap A: **A1–A8 selesai; A9–A10 ditunda sampai presentasi/serah terima** (A11 penutup bukti Tahap A menunggu arahan pemilik repo). Tahap B (`kost-ml`/chatbot) tetap terkunci sampai spec 11 (`model-service-chatbot`) selesai; spec 7 & 9 menunggu keputusan pemilik repo atas objek clustering dan sumber dataset.
2. Deploy pratinjau berhenti sesudah langkah 6 dan 8a.1 (`docs/testing/deploy-pratinjau.md`). Tanpa perintah ke proyek sungguhan tanpa izin spesifik (`GEMINI.md`, `CLAUDE.md` bagian 12).
3. Uji terakhir (1 Des 2026): `web` `tsc` 0 error, `lint` 0 error, unit 72/1223 (`log-611`), emulator 41/697 (`log-593`, 0 crash `0xC0000409`), `test:e2e` 242 (`log-594`, 6.4m); `ml` `pytest` **189 passed** (`log-610`, `pip check` bersih `log-598`).

## Keputusan terbuka

Rincian di `docs/keputusan.md` dan `docs/wawancara/2026-11-24-pengelola.md`.

- **Spec 11 (`model-service-chatbot`, belum dibuka):** klien Gemini (`google-genai` vs REST), paket `google-genai` (belum dipasang), letak template prompt, pilihan `GEMINI_MODEL` & region Vertex AI.
- **Spec 7 & 9:** boleh memakai dataset publik berlisensi jelas atau data dummy berlabel jelas (29 Nov 2026), tetapi objek clustering dan sumber datasetnya menunggu keputusan pemilik repo (beserta letak logika cleaning Bondan; sumber dataset harga hanya bila `price-prediction` dibuka).
- **Menunggu UMKM:** daftar fasilitas baku (Bondan), teks WhatsApp, kamar terisi tetap tampil, rincian dashboard, aturan kost untuk FAQ statis, serta konfirmasi lanjutan wawancara 24 Nov 2026 (listrik/air, biaya alat listrik, sekamar berdua, daftar kamar KMD & AC). Nomor WA, email pengelola, alamat resmi, dan titik peta sudah diterima 30 Nov 2026.
- Batas diterima: tanpa JavaScript halaman publik hanya menampilkan status memuat; metadata pratinjau tetap di HTML awal.
- PC: gcloud masuk akun pemilik, ADC `authorized_user` ada, `GOOGLE_APPLICATION_CREDENTIALS` kosong; test tidak membacanya (task 61). Crash `0xC0000409` dipantau di tiap run Node.js 24.16.0. Belum terverifikasi: `design.md` "Risks and Open Verification", `docs/setup-gcp.md`, sesi pengelola di proyek sungguhan (8.15).

## Belum siap

- Docker tidak dipasang (keputusan pemilik repo); image dibangun Cloud Build.
- PC siap untuk test `web` dan `ml`. Laptop belum: 8 GB, Python 3.12 belum ada, masih di branch lama.
