# Uji audit fakta jawaban

14 Desember 2026, Q8A. [Kebutuhan](../../.kiro/specs/chat-answer-grounding-audit/requirements.md), [kontrak 4.7](../api-contract.md), [evaluasi](../analysis/chat-answer-grounding-audit.md). Log lokal di `F:\kost-scratch\goal-all\logs\`, nama berikut berakhiran `.txt`. Windows, Python 3.12, Node.js 24.16.0, Chromium, emulator `demo-kost-umik-susi`.

| Tugas | Log | Hasil |
| --- | --- | --- |
| 1 | `audit-1-openapi`, `audit-1-pipeline` | Ekspor OpenAPI dan pengukuran awal pada 180 pasangan |
| 1 | `audit-1b-pipeline`, `audit-1b-target`, `audit-1b-pytest` | Pengulangan, 24 uji Python terarah, 935 pytest lulus |
| 1 | `audit-1b-{types,lint,unit,build,prepare,focus}` | Tipe, lint, 2144 unit dan 11 Playwright `owner-insights` lulus |
| 2 | `audit-2-{types,lint,unit,emulator}` | Tipe, lint, 2148 unit dan 853 emulator lulus |
| 2 | `audit-2-{build,prepare,focus}` | 12 Playwright `answer-audit` dan `owner-insights` lulus |
| 2 | `audit-2-all` | `npm run test:all` lulus, 2148 unit dan 853 emulator |
| 2 | `audit-2-e2e` | `npm run test:e2e` lulus, 590 skenario |

- R1 dan R2. Tanpa sesi mendapat 307. Riwayat kosong atau permintaan biasa tidak mengirim audit. Uji emulator memeriksa muatan persis dan penyamaran, rujukan draf, nonaktif, tidak didukung, simulasi, hilang atau berubah dan dokumen yang tetap sama sesudah pemeriksaan. Uji pada 360 dan 1280 px memakai pengganti layanan lokal. Riwayat tetap tersedia saat pemeriksaan gagal.
- R3. Uji endpoint memeriksa skema tertutup, privasi, negasi, pengecualian hewan, waktu, angka, kode dan fasilitas eksplisit. Respons dengan jumlah, rujukan atau topik yang salah ditolak. Tidak ada panggilan Gemini.
- R4. Tiga kesalahan pengembangan dan satu kesalahan uji berasal dari ajakan klarifikasi tentang jam malam. Arsip `first-run.json` menyimpan hasil awal. Setelah penanganan ajakan klarifikasi, seluruh pasangan cocok dalam pengulangan dengan sampel yang sama. Evaluasi ini hanya untuk simulasi dan tidak independen setelah peninjauan.
