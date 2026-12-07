# Tasks — Spec 7 `room-data-analysis`

Persetujuan sekaligus untuk `requirements.md`, `design.md`, `tasks.md`, dan rincian turunan `RA1`–`RA8` oleh pemilik repo (2 Desember 2026). Seluruh log uji disimpan di scratchpad `F:\kost-scratch\`. Tanpa perubahan `web/`, tanpa perubahan `ml/requirements.txt`, dan tanpa deploy GCP.

- [x] **Task 1 — Tata kelola & dependensi `matplotlib` di `requirements-dev.txt`** *(Req 1, Req 4.3; `RA1`, `RA6`)*
  - Perbarui `CLAUDE.md` bagian 3 (pemilik Spec 7: Abhista), bagian 6, dan bagian 10 serta `docs/keputusan.md` (pembukaan Spec 7 `room-data-analysis`, `RA1`–`RA8`).
  - Pasang `matplotlib` di `ml/.venv`, pin `matplotlib==<versi>` beserta seluruh dependensi transitif barunya **hanya** di `ml/requirements-dev.txt` (biarkan `ml/requirements.txt` tetap utuh), dan pastikan `pip check` lulus.

- [x] **Task 2 — Modul skema, wrangling 4 tahap, dan penentuan wilayah aman privasi** *(Req 1, Req 2, Req 6; `RA3`, `RA4`)*
  - Buat `ml/pipelines/market_analysis/schema.py`, `location_lookup.py`, dan `wrangling.py`.
  - Pakai ulang aturan `resolve_data_path`, `build_group_ids`, dan penyaringan baris dari `pipelines.price_prediction.data` serta `haversine_km` dari `pipelines.price_prediction.location`.
  - Pastikan `KOST_MAP_LAT`/`KOST_MAP_LNG` hanya dibaca di memori dan tidak pernah tertulis ke keluaran atau pesan error.

- [x] **Task 3 — Modul analisis BQ1–BQ4, referensi `price-eval.json`, dan aturan `n >= 10`** *(Req 3, Req 4.1–4.2, Req 6; `RA2`, `RA4`, `RA5`, `RA7`)*
  - Buat `ml/pipelines/market_analysis/analysis.py` untuk menghasilkan seluruh data agregat BQ1, BQ2 (termasuk pembacaan baca-saja `price-eval.json`), BQ3 (dengan `kost_umik_susi = "[perlu data pengelola]"`), dan BQ4 (memakai `pipelines.chatbot_dataset.validate.load_sources`).
  - Tegakkan aturan `n >= 10` (kelompok `n < 10` ditandai `"data terlalu sedikit"` dengan statistik kosong) dan penulis CSV deterministik UTF-8 tanpa BOM berakhiran LF.

- [x] **Task 4 — Modul grafik PNG polos berbahasa Indonesia & CLI pipeline** *(Req 1, Req 4, Req 6; `RA6`, `RA7`)*
  - Buat `ml/pipelines/market_analysis/charts.py` (4 grafik PNG `matplotlib` backend `Agg`, polos, judul & label bahasa Indonesia, sumber data di keterangan bawah, metadata PNG kosong untuk determinisme).
  - Buat `ml/pipelines/market_analysis/__init__.py` dan `__main__.py` (`python -m pipelines.market_analysis --data <path>`).

- [x] **Task 5 — Notebook tipis & suite `pytest` sintetis** *(Req 1–6; `RA7`, `RA8`)*
  - Buat `ml/notebooks/analisis-pasar.ipynb` (`nbformat` 4.5 valid, hanya memanggil `pipelines.market_analysis` dan menampilkan hasil).
  - Buat `ml/tests/test_market_analysis.py` dengan data sintetis yang memverifikasi: bebas baris iklan/koordinat, aturan `n >= 10`, determinisme 2 kali run (CSV & PNG), bebas alamat/koordinat Kost Umik Susi, pesan error jelas saat `--data` tidak ada & kasus gagal lain, validasi notebook, serta konsistensi BQ3/BQ4.
  - Jalankan `pytest -v` penuh di `ml/` dengan log di scratchpad.

- [x] **Task 6 — Eksekusi pipeline resmi, draf laporan pemilik, kamus data, audit, dan push** *(Req 1–5)*
  - Jalankan `python -m pipelines.market_analysis --data F:\kost-scratch\data\mamikos\kos_surabaya_clean.csv --kost-env F:\kost-scratch\gcp-deploy\web-env-stage-b.yaml --seed 42` tepat sekali (log di scratchpad).
  - Tinjau visual 4 grafik PNG di `docs/analysis/figures/`.
  - Tulis draf `docs/analysis/laporan-analisis-data.md` bertanda **"Draf — menunggu tinjauan pemilik repo"** dengan 5 temuan utama, wrangling, BQ1–BQ5 (BQ5 `BELUM DAPAT DIJAWAB` tanpa angka), dan rekomendasi sebagai bahan pertimbangan (seluruh angka dari keluaran pipeline & `price-eval.json`).
  - Perbarui `data/data-dictionary.md` (sumber data & kamus 6 CSV agregat) dan `docs/STATUS.md` (`<= 80` baris).
  - Audit privasi & `git status` (0 CSV Mamikos, 0 alamat/koordinat/WA/Maps/nomor proyek, 0 perubahan `web/` dan `ml/requirements.txt`), jalankan `pytest -v` akhir (log di scratchpad), centang semua task, commit, dan push.

### Revisi 1 — Keluarkan `kontrakan`, Rujukan Model v3, Definisi BQ2 & Pemecahan Listrik (`RA9`–`RA11`, 2 Desember 2026)

- [x] **Task 7 — Perbarui spec & pipeline Spec 7 (`wrangling`, `analysis`, `charts`)** *(Req 2.3–2.4, Req 3.2; `RA9`–`RA11`)*
  - Perbarui `.kiro/specs/room-data-analysis/{requirements.md, design.md, tasks.md}` (`RA9`–`RA11`).
  - Perbarui `schema.py`, `wrangling.py` (Tahap 1 buang `kontrakan`, `SC10` v3, `SC11` 0 kontrakan), `analysis.py` (rumus `RA10` pada `strata_fasilitas_serupa`, dua lapis `wilayah_listrik` & `wilayah_listrik_kmd` dengan gerbang kedua sisi `n >= 10`, rujukan `PriceModelReference` ke model v3), `__init__.py`, dan `charts.py` (keterangan kos-saja & rujukan model v3).

- [x] **Task 8 — Perluas uji sintetis & jalankan pipeline resmi Spec 7 sekali** *(Req 2–4)*
  - Perluas `ml/tests/test_market_analysis.py` (gerbang 0 `kontrakan`, verifikasi rumus `RA10`, uji `wilayah_listrik` & `wilayah_listrik_kmd` termasuk sel `data terlalu sedikit`, rujukan `rujukan_model_v3`).
  - Jalankan `pytest -v` penuh pra-run resmi di `ml/` (`log-744`: `241 passed`), lalu jalankan pipeline resmi `python -m pipelines.market_analysis --data F:\kost-scratch\data\mamikos\kos_surabaya_clean.csv --kost-env F:\kost-scratch\gcp-deploy\web-env-stage-b.yaml --seed 42` sekali (`log-745`: `EXIT=0`, `9.500 → 9.309` baris / `8.429` grup) dan tinjau visual keempat PNG.

- [x] **Task 9 — Pembaruan draf laporan, kamus data, `STATUS.md`, audit, commit Bagian B, & push** *(Req 5)*
  - Perbarui `docs/analysis/laporan-analisis-data.md` (tetap bertanda `"Draf — menunggu tinjauan pemilik repo"`): angka kos-saja & rujukan v3, definisi persis metrik BQ2, tabel pemecahan `electricity_included` (termasuk sel tidak cukup data apa adanya), pengamatan hati-hati selisih AC di Rungkut vs kecamatan tetangga, dan rekomendasi AC dibandingkan biaya pemasangan, tagihan listrik, serta kebijakan listrik kost tanpa angka biaya karangan.
  - Perbarui `data/data-dictionary.md` (definisi persis rumus & kolom BQ2 serta jumlah baris baru) dan `docs/STATUS.md` (`73` baris, `<= 80`).
  - Audit privasi & `git status` (`PRIVACY_HITS=0`, `UNTOUCHED_VIOLATIONS=0`), jalankan `pytest -v` akhir di `ml/` (`log-746`: `241 passed`), centang Task 7–9, commit Bagian B, push ke `origin/main`, dan laporkan tabel v1/v2/v3 serta perbandingan Spec 7 sebelum vs sesudah revisi.

### Revisi 2 — Potret Kost Umik Susi, Posisi Harga, Model v4, Laporan Dua Lapis (`RA12`–`RA17`, 7 Desember 2026)

Disetujui pemilik repo sekaligus (requirements, design, tasks) pada 7 Desember 2026. Tanpa deploy, tanpa menulis ke Firestore.

- [x] **Task 10 — Perbarui spec 7 dan `docs/keputusan.md`** *(Req 3.2–3.6, 4.1, 5.3, 6.5, 7; `RA12`–`RA17`)*
- [x] **Task 11 — Skrip potret baca-saja dan test-nya** *(Req 7.1–7.6; `RA13`)*
  - `web/scripts/rooms-snapshot.ts` (fungsi murni), `web/scripts/export-rooms-snapshot.ts` (I/O), entri `export-rooms-snapshot` di `web/package.json`, `web/tests/export-rooms-snapshot.test.ts`.
  - `npx tsc --noEmit`, `eslint`, `npm run test:all`, `npm run test:e2e` lulus dengan log.
- [x] **Task 12 — Jalankan skrip potret ke produksi sekali** *(Req 7; `RA13`)*
  - Baca-saja, ADC pemilik repo, tanpa `.env.local`; log di scratchpad; laporkan jumlah baris; pemindaian privasi pada 3 CSV.
- [x] **Task 13 — Pipeline: potret, BQ3 Kost Umik Susi, posisi harga, grafik ke-5** *(Req 3.3, 3.6, 4.1, 6.5; `RA14`, `RA15`, `RA17`)*
  - `snapshot.py`, perluasan `schema.py`, `analysis.py`, `charts.py`, `__init__.py`, `__main__.py`; perluas `ml/tests/test_market_analysis.py`.
- [x] **Task 14 — Jalankan pipeline resmi sekali dengan potret** *(Req 2–4)*
  - Tinjau 5 PNG; `git diff` CSV lama hanya berubah pada rujukan model, `SC10`, dan kolom `kost_umik_susi`.
- [x] **Task 15 — Tulis ulang laporan dua lapis, kamus data, README bagian 5, `STATUS.md`** *(Req 3.4, 3.5, 5.1–5.3; `RA16`, `RA17`)*
- [x] **Task 16 — Uji akhir, audit privasi, commit, push** *(Req 1.3, 7.4)*
  - `pytest` (`test_market_analysis`, `test_boundaries`, penuh), `pip check`, test dokumen (`doc-links`, `evidence-map`, `repo-secrets`), pemindaian privasi; log di scratchpad.
  - Hasil (7 Desember 2026): `npm run test:all` 87 berkas / 1452 test + emulator 45 / 782 lulus (`log-1423`); `npm run test:e2e` 281/281 (`log-1426`); `pytest` penuh 871 lulus (`log-1424`); `pip check` bersih (`log-1425`); `doc-links` negatif pada laporan gagal seperti diharapkan, laporan dikembalikan identik (`log-1427`); pemindaian privasi 0 temuan pada baris tambahan, nomor proyek 0 (`log-1428`, `log-1429`); jalan ulang pipeline sesudah penjaga legenda kosong di grafik BQ1 menghasilkan 7 CSV dan 5 PNG identik byte (`log-1430`); `test_market_analysis` + `test_boundaries` 31 lulus dengan `-W error::UserWarning` (`log-1431`).
