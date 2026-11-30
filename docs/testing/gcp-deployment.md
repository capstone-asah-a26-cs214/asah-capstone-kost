# Catatan Uji — `gcp-deployment` (Spec 12)

Catatan bukti eksekusi nyata dan verifikasi lokal spec 12 (`gcp-deployment`), disusun terpisah menjadi tiga bagian sesuai `design.md` (`G7`): **Bagian A (Tahap A — `kost-web` tanpa chatbot)**, **Bagian B (Tahap B — `kost-ml` & chatbot)**, dan **Bagian C (Demo bersama PIC/pengelola UMKM)**.

Aturan keamanan dokumen (`CLAUDE.md` bagian 12, `design.md` CP2): berkas ini tidak memuat email, kata sandi, nomor proyek, nama bucket, string API key, nomor WhatsApp, alamat resmi, maupun koordinat peta.

---

## Bagian A — Tahap A (`kost-web` Tanpa Chatbot)

Eksekusi Tahap A dimulai pada **30 November 2026** atas keputusan pemilik repo. Task A1–A8 memakai `CONTOH-01` dan tidak menunggu data kamar UMKM; pemasukan data kamar asli dilakukan pengelola sendiri lewat panel pada Task A9.

### Task A1 — Pemeriksaan awal wajib, gerbang lokal `web`, dan verifikasi daftar unggahan Cloud Build (30 November 2026)

- **Commit acuan saat pengujian:** `f87b39544a1bd8d034d93d8bc47292ed2dfb8137` (`HEAD == origin/main`, working tree bersih sebelum pencatatan dokumen).
- **Lingkungan kerja:** Windows 11, Node.js `v24.16.0`, Google Cloud SDK `594.0.1` (`core 2026.11.21`, `bq 2.1.42`, `gcloud-crc32c 1.0.0`, `gsutil 5.38`), Firebase Emulator Suite lokal.
- **Penyimpangan berizin dari `tasks.md` (pemilik repo, 30 November 2026):**
  - Pada `tasks.md` baris 7 dan Task A1, pemindahan `web\.env.local` ditetapkan untuk dijalankan pemilik repo sendiri. Atas izin tertulis pemilik repo pada 30 November 2026, **asisten** memindahkan `web\.env.local` ke `F:\kost-scratch\env-umkm\.env.local` (folder dibuat bila belum ada) tanpa menghapus, membuka, atau mencetak isinya.
  - Verifikasi langsung sesudah pemindahan: `Test-Path web\.env.local` = `False` dan `Test-Path F:\kost-scratch\env-umkm\.env.local` = `True`.
- **Cakupan perintah Google Cloud:** hanya perintah baca-saja/lokal yang disetujui tertulis oleh pemilik repo (`gcloud config list`, `gcloud --version`, dan `gcloud meta list-files-for-upload .` dari folder `web`). Tidak ada perintah mutasi ke proyek `kost-umik-susi` yang dijalankan pada Task A1.

#### Hasil Pemeriksaan Task A1

| No | Pemeriksaan (`tasks.md` Task A1) | Hasil Aktual | Bukti / Log (`F:\kost-scratch\`) | Status |
| --- | --- | --- | --- | --- |
| 1 | Pemindahan `web\.env.local` (penyimpangan berizin) | Dipindahkan ke `F:\kost-scratch\env-umkm\.env.local`; `Test-Path web\.env.local` = `False`, tujuan = `True` | Verifikasi langsung PowerShell | Lulus |
| 2 | `GOOGLE_APPLICATION_CREDENTIALS` | Tercetak `"Kosong. Boleh lanjut."` | Verifikasi langsung PowerShell | Lulus |
| 3 | `gcloud config list` | Konfigurasi aktif `[default]`, `project = kost-umik-susi`, `account` = akun pemilik proyek (email tidak dicatat di repo), `run.region = asia-southeast2` | Verifikasi langsung `gcloud config list` | Lulus |
| 4 | Field `type` ADC (tanpa mencetak isi berkas) | `authorized_user` | Verifikasi langsung field `.type` | Lulus |
| 5 | Folder scratchpad, versi alat, dan status git | `F:\kost-scratch\gcp-deploy` tersedia; `node` `v24.16.0`; `gcloud` `594.0.1`; `HEAD == origin/main` (`f87b395`); `git status --short` kosong; `Test-Path web\.env.local` = `False` | Verifikasi langsung PowerShell | Lulus |
| 6 | Gerbang `web`: `npx tsc --noEmit` | `EXIT=0` (0 error) | `log-464-a1-tsc.txt` | Lulus |
| 7 | Gerbang `web`: `npm run lint` | `EXIT=0` (0 error) | `log-465-a1-lint.txt` | Lulus |
| 8 | Gerbang `web`: `npm run test:all` | `EXIT=0` — unit **65 berkas / 1104 lulus** (7,35 dtk) + emulator **38 berkas / 640 lulus** (213,18 dtk); tanpa crash `0xC0000409` | `log-466-a1-test-all.txt` | Lulus |
| 9 | Gerbang `web`: `npm run test:e2e` | `EXIT=0` — build standalone + Playwright 360 px **213 lulus** (4,9 menit); tanpa crash `0xC0000409` | `log-467-a1-test-e2e.txt` | Lulus |
| 10 | `gcloud meta list-files-for-upload .` (dari folder `web`) | `EXIT=0`, **291 berkas**; berkas `.env*` yang ikut hanya `.env.example` (0 `.env`/`.env.local`); **0 berkas terlarang** (`node_modules`, `.next`, `test-results`, `playwright-report`, `blob-report`, `*.pem`, `*.key`, `*key.json`, `service-account*.json`, `credentials*.json`) | `gcp-deploy\a1-upload-list.txt` | Lulus |

- **Pemantauan crash `0xC0000409`:** tidak muncul pada seluruh gerbang lokal (`tsc`, `lint`, `test:all`, `test:e2e`) di Node.js `v24.16.0`.
- **Titik berhenti:** Task A1 selesai; eksekusi berhenti sebelum Task A2 menunggu persetujuan tertulis pemilik repo untuk perintah baca-saja Task A2.

---

## Bagian B — Tahap B (`kost-ml` & Chatbot)

**Status:** belum diuji — **terkunci** sampai spec 10 (`question-classification`) dan spec 11 (`model-service-chatbot`) selesai serta disetujui pemilik repo (`design.md`, Jawaban 9).

---

## Bagian C — Demo Bersama PIC/Pengelola UMKM

**Status:** belum terlaksana (dijadwalkan setelah Task A9 pada Task A10; dicatat terpisah dari pengujian internal tim sesuai `design.md` `G7`).
