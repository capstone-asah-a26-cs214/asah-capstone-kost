# Tasks — chatbot-rag

> **Status:** disetujui pemilik repo sekaligus bersama `requirements.md` dan `design.md`, 3 Desember 2026.
>
> **Aturan centang:** task `ml` dicentang setelah `pip check` dan `pytest` lulus. Task `web` dicentang setelah `tsc`, `lint`, `npm run test:all`, dan `npm run test:e2e` lulus. Semua log disimpan di `F:\kost-scratch\`.

- [x] **Task 1 — Keputusan, `CLAUDE.md`, kontrak v0.10, dan spec**
  - Requirement: semua.
  - `docs/keputusan.md`, `CLAUDE.md` bagian 4, 6, 11, `docs/api-contract.md` 2.2 dan 4.4, serta tiga berkas spec ini.

- [x] **Task 2 — Paket dan konfigurasi `kost-ml`**
  - Requirement: R2.1, R2.2.
  - `faiss-cpu==1.16.0` dan `packaging==26.3` (pindah dari dev) di `ml/requirements.txt`; `numpy` tetap `2.5.5`.
  - `EMBEDDING_MODEL` dan `EMBEDDING_LOCATION` (ditambah 3 Desember 2026, keputusan pemilik repo) di `config.py` dan `.env.example`.

- [x] **Task 3 — Embedding, potongan, dan retrieval**
  - Requirement: R1.5–R1.7, R2.3–R2.7.
  - `embeddings.py`, `knowledge_base.py`, `retrieval.py`, beserta test-nya.

- [x] **Task 4 — Alur `POST /chat` baru dan profil**
  - Requirement: R1.4, R3, R4.1, R4.3.
  - Skema, `chat.py`, `chat_legacy.py`, `chat_prompts.py`, `chat_faq.py`, router, dan `application.py`.
  - Test alur, ekspor ulang `docs/openapi.json`.

- [x] **Task 5 — Data uji RAG**
  - Requirement: R5.1, R5.2.
  - Salinan FAQ publik, kamar dan profil sintetis, set pertanyaan, dan entri kamus data.

- [x] **Task 6 — Pipeline `rag_evaluation` dan konfigurasi retrieval**
  - Requirement: R5.3–R5.6, R5.9.
  - Jalankan dengan embedding sungguhan. Tulis `docs/testing/rag-evaluation-results.json` dan `ml/artifacts/rag-retrieval-config.json`.

- [x] **Task 7 — *Guardrails* dua putaran dengan retrieval**
  - Requirement: R5.7.
  - Laporkan perubahan apa adanya.

- [x] **Task 8 — `kost-web`: profil dan `answerPath`**
  - Requirement: R1.1–R1.3, R4.2.
  - `ml-client.ts`, `route.ts`, `chat-events.ts`, dan test unit, emulator, e2e.

- [x] **Task 9 — Dokumentasi dan gerbang**
  - Requirement: R6.
  - `README.md` bagian RAG dan sumber, catatan uji `docs/testing/chatbot-rag.md`.
  - `pip check`, `pytest`, `tsc`, `lint`, `test:all`, `test:e2e` dengan log. Commit dan push.

- [x] **Task 10 — Deploy dan uji live**
  - Requirement: R2, R3, R4 di live.
  - Ukuran image `kost-ml` sebelum dan sesudah.
  - Cek IAM baca-saja.
  - Deploy `kost-ml` (B4, env sama + `EMBEDDING_MODEL` + `EMBEDDING_LOCATION=asia-southeast1`, rollback `kost-ml-00007-ggr`), lalu `kost-web` (B7, rollback `kost-web-00019-7jp`).
  - Tepat 6 `POST /api/chat`.
  - `STATUS.md`, commit, push.

- [x] **Task 11 — Putaran 2: potongan per fasilitas dan evaluasi ulang**
  - Requirement: R1.5, R1.8–R1.10, R5.10–R5.12.
  - Pekerjaannya dilacak di `chatbot-conversation` Task 12 dan Task 16.

- [x] **Task 12 — Putaran 3: kalibrasi ulang dengan penilai Gemini**
  - Requirement: R5.13–R5.15.
  - Pekerjaannya dilacak di `chatbot-conversation` Task 23.

- [x] **Task 13 — Putaran 3: kalimat ringkasan di konteks Gemini dan evaluasi ulang**
  - Requirement: R1.8–R1.10, R3.3, R5.13–R5.15. Rancangan: design §3 dan §7.
  - `build_retrieval_context` mengirim kalimat potongan `room_summary` di `ringkasan`, sebelum `rooms`.
  - pytest:
    - prompt pil harga memuat kalimat ringkasan harga;
    - konteks "fasilitas kamar apa aja?" memuat kalimat ringkasan fasilitas.
  - Evaluasi RAG dan percakapan diulang dengan Gemini sungguhan. `k` dan ambang dipilih ulang dari dev.
  - Laporan tiga kolom. Bila masih ada pil yang ditolak, berhenti.
  - README dan catatan uji mencatat bahwa set test sudah dilihat selama tiga putaran perbaikan, beserta riwayat angka per putaran.

- [x] **Task 14 — Uji independen: potongan lokasi dan ringkasan fasilitas**
  - Requirement: R1.5, R1.11, R1.12. Rancangan: design §3 dan §4.
  - Pekerjaannya dilacak di `chatbot-conversation` Task 25–30.

- [x] **Task 15 — Uji independen #2: jalur hitung kamar dan salinan FAQ 4 Desember**
  - Requirement: R3.9, R4.1, R5. Rancangan: design §4 dan §7.
  - Pekerjaannya dilacak di `chatbot-conversation` Task 31–36.

- [x] **Task 16 — Ringkasan kamar dengan jumlah, fasilitas bersama, ringkasan aturan, topik menginap**
  - Requirement: R1.13, R1.14, R3.10. Rancangan: design §3 dan §4.
  - Pekerjaannya dilacak di `chatbot-conversation` Task 37–43.

- [x] **Task 17 — Kandidat konfigurasi, `--promote`, ulang panggilan gagal, metrik alur aplikasi**
  - Requirement: R5.16–R5.19. Rancangan: design §6 dan §7.
  - `pipelines/rag_evaluation/__init__.py`, `__main__.py`, `pipelines/gemini_cache.py`, pytest, `README.md`.
  - Run ulang tanpa `--promote` dilacak di `chatbot-conversation` Task 51.
