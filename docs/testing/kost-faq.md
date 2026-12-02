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

## 4. Deploy, Dry-Run Produksi, dan Verifikasi Live

*(Bagian ini akan dilengkapi setelah deploy `kost-ml` & `kost-web`, `dry-run` produksi, dan verifikasi live pasca-`"lanjut"`.)*
