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
