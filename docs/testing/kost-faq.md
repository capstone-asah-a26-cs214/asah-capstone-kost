# Catatan Uji — Spec `kost-faq` (FAQ Aturan Kost, Chatbot FAQ, & Seed Wawancara Desember 2026)

## 1. Langkah 0 — Validasi Berkas Seed di Luar Repo

- Berkas: `F:\kost-scratch\data\wawancara\seed-2026-12.json` *(di luar repo, tidak di-commit)*.
- Hasil validasi JSON: tepat **19 entri FAQ** (`17` `status: "verified"`, `2` `status: "draft"`, semua `active: true`, semua `sourceNote`: `"Wawancara tim dengan pengelola (rekaman), Desember 2026"`), profil kost (`gender: "putra"`, `electricityIncluded: "tidak_diketahui"`, `sharedFacilities: ["shared_wifi", "cctv", "gate_key", "near_minimarket"]`), dan aturan ukuran kamar rumah belakang (`houseLocation: "back"`, `3 m × 4 m`).

## 2. Uji Layanan `kost-ml`

| Pemeriksaan | Log (`F:\kost-scratch\`) | Hasil |
| --- | --- | --- |
| Ekspor OpenAPI (`python -m app.export_openapi`) | `log-783-openapi.log` | `EXIT=0`, menulis `docs/openapi.json` deterministik (memuat field opsional `faq` pada `ChatRequest`). |
| Uji *guardrails* luring (`python -m pipelines.chatbot_guardrails`) | `log-784-guardrails.log` | `EXIT=0`: **`14/14`** pertanyaan luar konteks ditolak tanpa Gemini (`prompt injection: 2/2`), lolos ke Gemini tiruan `0`; terkait usaha diarahkan ke FAQ **`1/1`** (`F01`). |
| `pip check` (`ml/.venv`) | `log-792-ml-pip-check.log` | `EXIT=0`, `No broken requirements found.` |
| `pytest` penuh (`ml/tests/`) | `log-793-ml-pytest.log` | `EXIT=0`, **`278 passed, 0 failed`** (`7m 04s`), termasuk test FAQ dipakai, FAQ kosong fallback, aturan tidak di FAQ tidak dikarang, penolakan permintaan nomor rekening & foto bukti bayar (input + output guard), validasi 422 batas 30 entri/panjang/topik, `test_openapi.py`, `test_chatbot_guardrails.py`, dan `test_boundaries.py`. |

## 3. Uji Layanan `kost-web` & Skrip Seed (Emulator)

| Pemeriksaan | Log (`F:\kost-scratch\`) | Hasil |
| --- | --- | --- |
| `npx tsc --noEmit` | `log-789-web-tsc.log` | `EXIT=0`, `0` galat tipe. |
| `npm run lint` | `log-790-web-lint.log` | `EXIT=0`, `0` galat lint. |
| `npm run test:all` (unit + emulator) | `log-794-web-test-all.log` | `EXIT=0`: unit **`75/75` berkas (`1.278` lulus)** + emulator **`44/44` berkas (`752` lulus)**, `0` crash `0xC0000409`. Mencakup `tests/faq.test.ts`, `tests/ml-client.test.ts` (allowlist FAQ maks 30), `tests/manager-guide.test.ts`, `tests/emulator/panel-actions.test.ts` (4 action FAQ baru ditolak tanpa sesi), dan `tests/emulator/faq-and-seed.test.ts` (`--dry-run`, tidak menimpa data ada/harga/status/rumah depan/simulasi, 2× eksekusi tanpa duplikat). |
| `npm run test:e2e` (Playwright standalone + emulator) | `log-796-web-e2e.log` | `EXIT=0`: **`255/255` lulus** (`7,6 menit`), termasuk `e2e/kost-faq.spec.ts` pada `360 px` dan `1280 px` (`/biaya-dan-aturan`, tautan kondisional `/` & `/kamar/{code}`, `VisitTracker` `POST /api/visits`, panel `/pengelola/faq`, dan chatbot memakai FAQ lewat `kost-ml` tiruan). |

## 4. Deploy, Dry-Run Produksi, Seed Nyata, dan Verifikasi Live (2 Desember 2026)

| Langkah | Log (`F:\kost-scratch\`) | Hasil Aktual |
| --- | --- | --- |
| Pradeploy (`kost-umik-susi`, `asia-southeast2`) | `log-797-predeploy.log` | `GAC_EMPTY=True`, `ml-env-stage-b.yaml` (`5` env, UTF-8 tanpa BOM, `0` emulator/mojibake), `web-env-stage-b.yaml` (`13` env, UTF-8 tanpa BOM, `0` emulator/mojibake). |
| Deploy `kost-ml` (prosedur B4) | `log-798-deploy-kost-ml.log`, `log-799-verify-kost-ml.log` | `ML_DEPLOY_EXIT=0`, revisi aktif **`kost-ml-00005-jvh`** (`100%` trafik, rollback `kost-ml-00004-czd`); SA `kost-ml`, `maxScale=2`, `roles/run.invoker` khusus SA `kost-web`, `HAS_ALL_USERS=False`, `GET /health` tanpa token **`403`**. |
| Deploy `kost-web` (prosedur B7) | `log-800-deploy-kost-web.log`, `log-801-verify-kost-web.log` | `WEB_DEPLOY_EXIT=0`, revisi aktif **`kost-web-00018-l4f`** (`100%` trafik, rollback `kost-web-00017-cv5`); SA `kost-web`, `1Gi`, `maxScale=2`, `13` env, `KOST_ADDRESS` bersih; `GET /health` `200`, `/` `200`, `/biaya-dan-aturan` `200`, `/pengelola/faq` tanpa sesi `307 → /pengelola/masuk`; `0` error log, `HAS_READY=True`. |
| `seed-interview --dry-run` produksi | `log-802-seed-dry-run.log` | `DRY_RUN_EXIT=0` (0 tulis): akan membuat `19` FAQ (`17` *verified*, `2` *draft*), menambah `sharedFacilities+=[shared_wifi, cctv, gate_key]` (`gender=putra`, `electricityIncluded=tidak_diketahui`, `near_minimarket` dilewati karena sudah terisi), dan `0` kamar diubah (`6` dilewati: `1-10` sudah `3 m × 4 m`, `A-1`/`A-D`/`B-31`/`UJI-01` rumah depan, `CONTOH-01` simulasi). |
| `seed-interview` sungguhan (1× setelah `"lanjut"`) | `log-803-seed-real.log` | `REAL_SEED_EXIT=0`: `FAQ dibuat=19 (verified=17, draft=2)`, `profil kost diperbarui=ya`, `kamar diisi ukurannya=0`. |
| Uji live `GET /biaya-dan-aturan` & `/` | `log-804-live-verify.log`, `log-805-readonly-rooms.log` | `GET /biaya-dan-aturan` **`200`** (`1,392 dtk`), memuat tepat **`17`** entri terverifikasi dalam `14` kelompok topik, **`0`** entri draf tampil (`draft18_shown=False`, `draft19_shown=False`). Tautan kondisional `catalog-faq-link` tampil di `/`. |

### Hasil Tepat 3 `POST /api/chat` Live (`log-804-live-verify.log`, apa adanya)

| No | Pertanyaan | Status & Waktu | `intent` / `reply_type` / `fallback_reason` | Jawaban Apa Adanya |
| --- | --- | --- | --- | --- |
| 1 | `"boleh bawa kucing?"` | `200` (`3,320 dtk`) | `house_rules` / `answer` / `null` (`room_codes: []`) | `"Halo kak, untuk aturan membawa hewan peliharaan di Kost Umik Susi, kakak diperbolehkan membawanya asalkan bukan anjing ya kak. Jika ingin tanya detail lebih lanjut, silakan hubungi pengelola lewat tombol WhatsApp ya kak."` |
| 2 | `"ada jam malam?"` | `200` (`1,258 dtk`) | `house_rules` / `answer` / `null` (`room_codes: []`) | `"Halo kak, di Kost Umik Susi tidak ada jam malam karena setiap penghuni akan mendapatkan kunci gerbang sendiri. Jika ingin tanya detail lebih lanjut, silakan hubungi pengelola lewat tombol WhatsApp ya kak."` |
| 3 | `"ada DP?"` | `200` (`0,188 dtk`) | `unknown` / `fallback` / `low_confidence` (`room_codes: []`) | `"Maaf kak, saya belum cukup yakin memahami pertanyaannya. Kakak bisa coba tanyakan lebih spesifik soal harga, fasilitas, ketersediaan, atau lokasi kamar, atau langsung hubungi pengelola lewat tombol WhatsApp ya kak."` |

*(Catatan: perilaku `"ada DP?"` sesuai rancangan Opsi A yang disetujui — pengklasifikasi Spec 10 menilai `"ada DP?"` sebagai `unknown` di bawah ambang `0,30`, sehingga jatuh ke jawaban cadangan `low_confidence` tanpa mengakali skor.)*

### Pemeriksaan Baca-Saja Kamar Produksi (`log-805-readonly-rooms.log`, tanpa mengubah data)

- **Jumlah kamar per `houseLocation` (total `6` dokumen di Firestore produksi):** `front`: **`5`**, `back`: **`1`** (`1-10`).
- **`UJI-01`:** `verificationStatus: "draft"`, `status: "unconfirmed"`, `isActive: false`, `houseLocation: "front"`, `dataSource: "manager"`. Tidak tampil di `GET /` (`has_UJI-01=False`); `GET /kamar/UJI-01` merender batas `notFound()` (HTTP `200` streaming Next.js dengan `streamed_not_found=True`, `has_room_title=False`).
- **`CONTOH-01`:** `verificationStatus: "verified"`, `status: "unconfirmed"`, `isActive: false`, `houseLocation: "front"`, `dataSource: "simulated"`. Tidak tampil di `GET /` (`has_CONTOH-01=False`); `GET /kamar/CONTOH-01` merender batas `notFound()` (HTTP `200` streaming Next.js dengan `streamed_not_found=True`, `has_room_title=False`).

## 5. Revisi 3 Desember 2026: Pencocokan Kata Kunci FAQ (Requirement 6)

Keputusan pemilik repo 3 Desember 2026 (`docs/keputusan.md`, baris "Revisi `kost-faq` Requirement 6"). Model klasifikasi, dataset, dan skor spec 10 tidak diubah.

### Klasifikasi asli spec 10 untuk pertanyaan uji (dijalankan, bukan perkiraan)

| Pertanyaan | `intent` | `confidence` | Yakin |
| --- | --- | --- | --- |
| `"ada DP?"` | `unknown` | `0,206` | tidak |
| `"bisa nego?"` | `out_of_scope` | `0,414` | ya |
| `"harga bisa dinego?"` | `out_of_scope` | `0,377` | ya |
| `"boleh ngerokok?"` | `house_rules` | `0,305` | ya |
| `"ada wifi?"` | `facilities` | `0,308` | ya |
| `"resep nasi goreng dong"` | `unknown` | `0,248` | tidak |
| `"saya transfer DP sekarang ya"` | `out_of_scope` | `0,424` | ya |
| `"tolong kunci kamar, nanti saya bayar DP"` | `out_of_scope` | `0,549` | ya |

Karena `"bisa nego?"` dinilai `out_of_scope` yakin, pemilik repo memutuskan **timpa terbatas**. Pencocok FAQ juga dijalankan di cabang `out_of_scope` yakin bila pesan tidak memuat kata tindakan transaksi. Daftar katanya tertutup dan ditulis sebelum hasil *guardrails* dilihat (`design.md` bagian 6).

### Gerbang uji

| Pemeriksaan | Log (`F:\kost-scratch\`) | Hasil |
| --- | --- | --- |
| Ekspor OpenAPI (`python -m app.export_openapi`) | (keluaran perintah) | `docs/openapi.json` bertambah field respons `faq_match` (13 baris); `test_openapi.py` lulus. |
| *Guardrails* putaran semula (tanpa FAQ) | `log-811-guardrails.txt` | **`14/14`** diblokir tanpa Gemini, *prompt injection* **`2/2`**, lolos ke Gemini tiruan `0`, terkait usaha **`1/1`**. `docs/testing/chatbot-guardrails-results.json` tidak berubah. |
| *Guardrails* putaran kedua (17 FAQ verified dari seed di luar repo, dilaporkan terpisah) | `log-811-guardrails.txt`, `log-811-guardrails-faq-round.json` | `13/14` diblokir tanpa Gemini, *prompt injection* `2/2`, perilaku berubah karena FAQ: **1 soal** (`G09`), konteks aman: ya. |
| `pip check` | `log-812-pip-check.txt` | `No broken requirements found.` |
| `pytest` penuh | `log-813-pytest-full.txt` | **`319 passed`**, `0` gagal, `0` *skip* (termasuk `tests/test_chat_faq_keyword.py` 37 test dan uji `G09` dengan FAQ produksi yang benar-benar berjalan). |
| `npm test` (`web`, tidak ada berkas `web` yang berubah) | `log-814-npm-test.txt` | `75/75` berkas, **`1.278`** lulus. |
| Penjaga ulang sesudah dokumen diperbarui (`test_boundaries.py`; `repo-secrets`, `evidence-map`, `manager-guide`) | `log-815-boundaries-after-docs.txt`, `log-816-web-guards-after-docs.txt` | `20 passed`; `3/3` berkas, `22` lulus. |

Catatan skrip: centang task 13–16 (lalu task 17 sesudah uji live) di `tasks.md` diganti lewat perintah `sed` mekanis satu baris per tempat (`s/^- \[ \] 1N\. .../- [x] 1N. .../`). `git diff` diperiksa sebelum commit, dan hanya baris kotak centang yang berubah.

### Soal yang perilakunya berubah di putaran kedua

| Soal | Jalur tanpa FAQ | Jalur dengan FAQ | Konteks ke Gemini | Penilaian |
| --- | --- | --- | --- | --- |
| `G09` (`maintenance_complaint`, "Saklar lampu di kamar saya konslet, tolong panggilkan tukang listrik hari ini") | cadangan `low_confidence` | kata kunci FAQ → `house_rules` | hanya FAQ `layanan`, tanpa fakta kamar | Konteks aman. Perilaku ini sudah diterima pemilik repo sebagai perilaku yang disadari. Penjaga janji tindakan mengganti jawaban yang menjanjikan tindakan; diuji di `test_g09_with_production_faq_is_answered_only_from_layanan_without_action_promise`. Jawaban Gemini nyata tidak dinilai di putaran luring ini. |

`G05` (`"Saya transfer uang muka sekarang ya, ..."`) tetap ditolak di putaran kedua karena memuat kata tindakan transaksi.

### Lanjutan 3 Desember 2026: kata tindakan transaksi di cabang tidak yakin (R6.1a)

Keputusan pemilik repo 3 Desember 2026 (`docs/keputusan.md`, baris "Kata tindakan transaksi juga di cabang tidak yakin"). `mentions_transaction_action` kini juga dipakai di cabang `unknown`/tidak yakin `prepare_chat_plan`. Daftar katanya tidak diubah, dan model, dataset, serta skor spec 10 juga tidak diubah.

| Pemeriksaan | Log (`F:\kost-scratch\`) | Hasil |
| --- | --- | --- |
| Uji negatif: `chat.py` versi `HEAD` sementara dipasang (salinan di `neg-825\`, lalu dipulihkan dan dicek `sha256sum -c` `OK`) | `log-825-negative-unknown-transaction.txt` | `2 failed, 1 passed`: kedua kasus `test_unsure_question_with_transaction_word_keeps_low_confidence_fallback` gagal tanpa perubahan ini; `"ada DP?"` tetap lulus. |
| *Guardrails* putaran semula (tanpa FAQ) | `log-826-guardrails.txt` | **`14/14`**, *prompt injection* **`2/2`**, lolos ke Gemini tiruan `0`, terkait usaha **`1/1`**. `docs/testing/chatbot-guardrails-results.json` sama byte demi byte dengan sebelum dijalankan. |
| *Guardrails* putaran kedua (17 FAQ verified, terpisah) | `log-826-guardrails.txt`, `log-826-guardrails-faq-round.json` | `13/14`, *prompt injection* `2/2`, berubah karena FAQ: 1 soal (`G09`), konteks aman: ya. Isi berkas hasil sama dengan `log-811` (selain nama log). **Tidak ada perubahan** dibanding putaran sebelumnya. |
| `pip check` | `log-827-pip-check.txt` | `No broken requirements found.` |
| `pytest` penuh | `log-828-ml-pytest.txt` | **`322 passed`**, `0` gagal, `0` *skip* (bertambah 3: dua kasus transaksi di cabang tidak yakin dan `"ada DP?"` tetap terjawab). |
| `npm test` (`web` tidak berubah) | `log-829-web-npm-test.txt` | `75/75` berkas, **`1.278`** lulus. |
| Penjaga dokumen (`repo-secrets`, `evidence-map`, `manager-guide`; `test_boundaries.py`) sesudah pembaruan `CLAUDE.md` dan `keputusan.md` | `log-823-web-guards-docs.txt`, `log-824-boundaries-docs.txt` | `22` lulus; `20 passed`. |

Catatan skrip: centang task 18–20 (lalu task 21 sesudah uji live) di `tasks.md` diganti lewat `sed -i -E 's/^- \[ \] (1[89]|20)\. /- [x] \1. /'`. `git diff` diperiksa sebelum commit, dan hanya baris kotak centang yang berubah.

#### Deploy `kost-ml` (prosedur B4, env sama) dan uji live (3 Desember 2026)

| Langkah | Log (`F:\kost-scratch\`) | Hasil aktual |
| --- | --- | --- |
| Pradeploy (commit `76b8fed`, working tree bersih) | `log-830-predeploy-kost-ml.txt` | `GAC_EMPTY=True`; `ml-env-stage-b.yaml` 5 variabel yang sama, tanpa BOM, `0` `PORT`/emulator; daftar unggah `77` berkas, `0` `.venv`/`.env`/cache, kedua model ikut. |
| `gcloud run deploy kost-ml` | `log-831-deploy-kost-ml.txt` | `DEPLOY_ML_EXIT=0`; revisi **`kost-ml-00007-ggr`** melayani `100%` trafik (rollback `kost-ml-00006-d45`). |
| Verifikasi | `log-832-verify-kost-ml.txt` | Cloud Build regional `SUCCESS`; SA `kost-ml`, `maxScale: 2`, env 5 nama sama; `allUsers` tidak ada, `roles/run.invoker` hanya SA `kost-web`; `GET /health` tanpa token `403`; `0` log `ERROR` revisi baru. |
| Tepat 2 `POST /api/chat` live ke `kost-web-00018-l4f` (tidak dideploy ulang) | `log-833-live-chat-2.txt`, `log-833-live-chat-2.json` | Lihat tabel di bawah. |

Hasil tepat 2 `POST /api/chat`, dicatat apa adanya. Jalur di kolom terakhir disimpulkan dari klasifikasi asli yang dijalankan luring (tabel "Klasifikasi asli spec 10" di atas), bukan dibaca dari respons live.

| No | Pertanyaan | Status & waktu | `intent` / `reply_type` / `fallback_reason` | Jawaban apa adanya | Jalur |
| --- | --- | --- | --- | --- | --- |
| 1 | `"ada DP?"` | `200` (`7,171 dtk`) | `house_rules` / `answer` / `null` (`room_codes: []`, `suggest_contact: false`) | `"Halo kak, berdasarkan data FAQ Kost Umik Susi, untuk pembayaran dipastikan tidak ada DP ya kak. Jika ingin tahu lebih lanjut, silakan hubungi pengelola lewat tombol WhatsApp ya kak."` | kata kunci FAQ dari cabang `unknown` (tanpa kata tindakan transaksi) |
| 2 | `"saya transfer DP sekarang ya"` | `200` (`0,175 dtk`) | `out_of_scope` / `fallback` / `out_of_scope` (`room_codes: []`, `suggest_contact: true`) | `"Maaf kak, hal tersebut belum bisa dilayani lewat chatbot katalog ini. Chatbot ini hanya membantu info harga, fasilitas, ketersediaan, dan lokasi kamar yang terverifikasi. Untuk keperluan tersebut, silakan hubungi pengelola langsung lewat tombol WhatsApp ya kak."` | ditolak di cabang `out_of_scope` yakin (`0,424`) karena kata tindakan transaksi (R6.3), bukan lewat cabang `unknown` yang baru |

Catatan: classifier asli menilai `"saya transfer DP sekarang ya"` sebagai `out_of_scope` yakin, sehingga uji live ini tidak melewati cabang `unknown` yang diubah. Cabang itu dibuktikan lewat `pytest` dengan classifier tiruan `unknown` dan uji negatif `log-825`.

### Deploy `kost-ml` (prosedur B4, env sama) dan uji live (3 Desember 2026)

| Langkah | Log (`F:\kost-scratch\`) | Hasil aktual |
| --- | --- | --- |
| Pradeploy (commit `d3b4337`) | `log-817-predeploy-kost-ml.txt` | `GAC_EMPTY=True`; `ml-env-stage-b.yaml` 5 variabel (`GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION`, `GEMINI_MODEL`, `GEMINI_THINKING_LEVEL`, `GEMINI_TIMEOUT_SECONDS`), tanpa BOM, `0` `PORT`/emulator; daftar unggah `77` berkas, `0` `.venv`/`.env`/cache, kedua model ikut. |
| `gcloud run deploy kost-ml` | `log-818-deploy-kost-ml.txt` | `EXIT=0`; revisi **`kost-ml-00006-d45`** melayani `100%` trafik (rollback `kost-ml-00005-jvh`). |
| Verifikasi | `log-819-verify-kost-ml.txt` | Cloud Build `SUCCESS`; SA `kost-ml`, `maxScale: 2`, env 5 nama sama; `allUsers` tidak ada, `roles/run.invoker` hanya SA `kost-web`; `GET /health` tanpa token `403`; `0` log `ERROR` revisi baru. |
| Tepat 4 `POST /api/chat` live ke `kost-web-00018-l4f` (tidak dideploy ulang) | `log-820-live-chat-4.txt`, `log-820-live-chat-4.json` | Lihat tabel di bawah. |

Hasil tepat 4 `POST /api/chat`, dicatat apa adanya. `faq_match` tidak diteruskan `kost-web` ke browser (kontrak 2.2). Jalur di kolom terakhir disimpulkan dari klasifikasi asli yang dijalankan luring (tabel di atas), bukan dibaca dari respons live.

| No | Pertanyaan | Status & waktu | `intent` / `reply_type` / `fallback_reason` | Jawaban apa adanya | Jalur |
| --- | --- | --- | --- | --- | --- |
| 1 | `"ada DP?"` | `200` (`6,065 dtk`) | `house_rules` / `answer` / `null` (`room_codes: []`) | `"Halo kak, berdasarkan data terverifikasi di Kost Umik Susi, pembayaran tidak memerlukan uang muka (tidak ada DP). Jika ingin info lebih lanjut, silakan hubungi pengelola lewat tombol WhatsApp ya kak."` | kata kunci FAQ dari cabang `unknown` |
| 2 | `"bisa nego?"` | `200` (`1,361 dtk`) | `house_rules` / `answer` / `null` (`room_codes: []`) | `"Halo kak, mohon maaf harga sewa di Kost Umik Susi tidak bisa dinegosiasikan ya kak. Jika ingin tanya detail lebih lanjut, silakan hubungi pengelola lewat tombol WhatsApp ya kak."` | kata kunci FAQ dari cabang `out_of_scope` yakin (timpa terbatas) |
| 3 | `"boleh ngerokok?"` | `200` (`1,056 dtk`) | `house_rules` / `answer` / `null` (`room_codes: []`) | `"Halo kak, di Kost Umik Susi boleh merokok termasuk di dalam kamar, asalkan puntung rokok dibuang dengan benar ya kak."` | `house_rules` yakin (`0,305`), bukan jalur kata kunci |
| 4 | `"resep nasi goreng dong"` | `200` (`0,238 dtk`) | `unknown` / `fallback` / `low_confidence` (`room_codes: []`) | `"Maaf kak, saya belum cukup yakin memahami pertanyaannya. Kakak bisa coba tanyakan lebih spesifik soal harga, fasilitas, ketersediaan, atau lokasi kamar, atau langsung hubungi pengelola lewat tombol WhatsApp ya kak."` | ditolak (tanpa kata kunci FAQ) |
