# Tasks — price-prediction

> **Status:** disetujui pemilik repo sekaligus bersama `requirements.md` dan `design.md` pada 2 Desember 2026 (`docs/keputusan.md`).
>
> **Aturan centang:** tidak ada task yang dicentang sebelum implementasi dan test terkait lulus dengan log tersimpan di scratchpad (`F:\kost-scratch\`). Tidak ada endpoint baru, tidak ada perubahan `web/`, dan tidak ada deploy.

- [x] **Task 0 — Pembaruan tata kelola & penjaga git (commit tersendiri sebelum kode)** (R1.3, R1.4)
  - Perbarui `CLAUDE.md` bagian 3, 6 (pencabutan batas "tanpa scraping" khusus dataset Mamikos pada `price-prediction`), dan 10.
  - Perbarui `docs/keputusan.md` (menandai baris 16 November digantikan keputusan 2 Desember 2026, sumber data jujur, risiko ToS diterima pemilik repo, tidak dipublikasikan ulang, `PP1`–`PP8`).
  - Tambahkan pola `data/external/*.csv`, `data/external/**/*.csv`, `kos_surabaya*.csv`, dan `surabaya_kos*.csv` ke `.gitignore`.
  - Tambahkan `test_no_mamikos_csv_data_is_tracked_by_git` dan `test_gitignore_blocks_mamikos_csv_patterns` di `ml/tests/test_boundaries.py`.
  - Jalankan `pytest tests/test_boundaries.py` (log `log-725`) dan commit tersendiri (`3a8ebb3`).

- [x] **Task 1 — Dependensi `pandas` dev-only dan kamus data** (R1.5, R7.3)
  - Tambahkan `pandas==3.1.2`, `python-dateutil==4.0.0`, dan `tzdata==2026.6` hanya di `ml/requirements-dev.txt` (`ml/requirements.txt` tidak berubah).
  - Perbarui `ml/tests/test_requirements.py` (tetap melarang `pandas` di `requirements.txt`, izinkan khusus di `requirements-dev.txt`, pertahankan nama `test_no_forbidden_packages`).
  - Pasang di `ml/.venv`, lulus `pip check` dan test penjaga (`log-726`, `log-727`).
  - Lengkapi `data/data-dictionary.md` dengan bagian dataset harga eksternal (sumber, `scraped_at`, baris/kolom, SHA-256, arti kolom, cara mendapatkan, keterbatasan).

- [x] **Task 2 — Tulis spec `.kiro/specs/price-prediction/`** (R1–R7)
  - Tulis `requirements.md` (EARS + kasus gagal), `design.md` (`PP1`–`PP8`, daftar kolom diizinkan & dilarang), dan `tasks.md`.

- [x] **Task 3 — Implementasi pipeline `ml/pipelines/price_prediction/`** (R1.1–R1.2, R2.1–R2.6, R3.1–R3.4, R4.1–R4.3, R5.1–R5.4, R6.1–R6.5, R7.1–R7.2)
  - Buat modul `schema.py`, `data.py`, `models.py`, `training.py`, `__main__.py`, dan `__init__.py`.
  - Pastikan path hanya dari `--data` atau `PRICE_DATA_PATH` tanpa default ke repo, allowlist 82 fitur + denylist keras, `group_id` 4 desimal + `subdistrict`, split 80/20 (`seed=42`), `GroupKFold(5)` di data latih saja, 4 keluarga model × (`raw`, `log`), metrik skala rupiah, galat per rentang harga & `subdistrict`, `permutation_importance`, serta penulisan `price-model.joblib`, `price-model-meta.json`, dan `price-eval.json`.

- [x] **Task 4 — Suite `pytest` sintetis** (R1.2, R1.5, R2.5–R2.6, R3.2–R3.4, R4.3, R7.1–R7.2, R7.4)
  - Tulis `ml/tests/test_price_prediction.py` memakai data sintetis kecil di `tmp_path` (gerbang kolom terlarang, determinisme dua kali run, 0 kebocoran `group_id`, data uji tidak dipakai memilih model, pesan jelas saat `--data` tidak ada, penyaringan baris, pemuatan artefak).
  - Jalankan `pytest -v` penuh di `ml/` dengan log di scratchpad (`log-728`: `230 passed`).

- [x] **Task 5 — Eksekusi pipeline resmi sekali** (R1.1, R2.5, R5.1–R5.4, R6.1–R6.5, R7.1–R7.2)
  - Jalankan `python -m pipelines.price_prediction --data F:\kost-scratch\data\mamikos\kos_surabaya_clean.csv` satu kali dengan log di scratchpad (`log-729`: `EXIT=0`, `218,74 dtk`).
  - Verifikasi `ml/artifacts/price-model.joblib`, `price-model-meta.json`, dan `price-eval.json` terbentuk bersih (tanpa data mentah, sampel baris, URL, judul iklan, atau path lokal absolut).

- [x] **Task 6 — Dokumentasi hasil nyata, verifikasi akhir, commit, dan push** (R1.4–R1.5, R6.2, R6.5, R7.5)
  - Catat hasil lengkap dari `price-eval.json` di `docs/testing/price-prediction.md`.
  - Tambahkan bagian `"Prediksi harga"` di `README.md` (masalah bisnis, sumber jujur, preprocessing, tabel perbandingan CV & uji, alasan pemilihan, keterbatasan; angka hanya dari `price-eval.json`).
  - Perbarui `docs/STATUS.md` (`<= 80` baris, hanya bagian yang berubah) dan centang seluruh task selesai.
  - Jalankan `pytest -v` penuh di `ml/`, `npm test` di `web/` (cek `evidence-map.test.ts` & penjaga lintas layanan), pastikan `git status` bebas berkas CSV Mamikos dan tanpa kebocoran data sensitif, commit, push, dan laporkan tabel hasil.
