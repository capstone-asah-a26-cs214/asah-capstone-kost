# Requirements — model-service-chatbot

> **Status:** disetujui pemilik repo pada **1 Desember 2026** (persetujuan sekaligus untuk `requirements.md`, `design.md`, dan `tasks.md`; penahanan "menunggu Andi" dicabut karena repo ini proyek pribadi referensi, `docs/keputusan.md`). Seluruh Jawaban 1–12 serta Requirement 7 (`chatEvents` + tabel 30 hari di `/pengelola/indikator`) dan Requirement 8 (uji *guardrails* baru di `ml/tests/data/` + `pipelines.chatbot_guardrails`) telah diterapkan.
>
> **Catatan 3 Desember 2026 (spec `chatbot-rag`):** alur jawaban `POST /chat` per intent (pertanyaan `unknown` atau tidak yakin langsung ke FAQ statis; `out_of_scope` selalu ditolak) digantikan oleh retrieval embedding + FAISS (`.kiro/specs/chatbot-rag/requirements.md` R3). Classifier tetap dijalankan untuk statistik dan hanya memblokir `out_of_scope` yang yakin tanpa potongan di atas ambang. Widget, batas pesan, `chatEvents`, dan privasi tidak berubah, kecuali tambahan field `answerPath`.
>
> **Catatan 3 Desember 2026 (spec `chatbot-conversation`):** jenis tanggapan menjadi `greeting`, `thanks`, `smalltalk`, `answer`, `clarify`, `no_data`, `out_of_scope`, `handoff`, dan `fallback`. Empat pil cepat statis widget digantikan pil saran dinamis dari `kost-ml`. Tombol WhatsApp kini tampil per jenis tanggapan (`.kiro/specs/chatbot-conversation/requirements.md`).
>
> **Pemilik spec:** Andi, Azim; Fawwaz, Darren (`CLAUDE.md` bagian 3).
>
> **Sumber:**
>
> - `docs/project-plan.md`:
>   - baris 51 (bagian B, tabel indikator: "Chatbot FAQ generatif");
>   - baris 52 (bagian B, tabel indikator: "REST API model melalui FastAPI", dengan catatan penyimpangan `kost-ml` privat pada `docs/keputusan.md`);
>   - baris 88 dan 97 (bagian D: konteks kamar terbatas ke API generatif, klarifikasi pertanyaan ambigu, fallback FAQ statis saat kuota habis atau gangguan);
>   - baris 111 (bagian E, tabel risiko: "API proprietary gagal atau jawabannya tidak sesuai fakta kamar" — fallback tidak menggantikan layanan generatif);
>   - baris 131 (bagian F, rencana pengujian: "Chatbot generatif dan penanganan gangguan");
>   - baris 132 (bagian F, rencana pengujian: "Serving model dan aplikasi online");
> - `docs/use-case.md` baris 215 (bantuan menjawab pertanyaan umum harga, fasilitas, ketersediaan, lokasi; pertanyaan di luar itu diarahkan ke pengelola) dan baris 220–225 (hal di luar scope);
> - `CLAUDE.md` bagian 4, 5, 6, 7, 8, 10, 11, dan 12;
> - `docs/keputusan.md` (T48, T49, T50, T51, T52, T55–T59, T63; "Letak template prompt" `[asumsi]`; "Arahan tampilan");
> - `docs/api-contract.md` bagian 1.3, 2.2 (`POST /api/chat`), 2.3 (`POST /api/chat/warmup`), 4.1, 4.3 (`POST /classify`), 4.4 (`POST /chat`), dan 4.5 (`docs/openapi.json`);
> - `docs/tampilan.md`;
> - `.kiro/specs/project-foundation/requirements.md` dan `docs/testing/project-foundation-bukti.md` (kriteria yang sudah ada di spec 1, serta kriteria `[layar]` 13.16, 14.12, catatan T48, `[nyata]` 14.15, 14.17, dan T63);
> - `.kiro/specs/public-catalog/requirements.md` (R1.10 tempat widget chat, R3.6/R3.9 perilaku saat `WHATSAPP_NUMBER` kosong, R7.5–R7.10 aturan tampilan publik);
> - `.kiro/specs/chatbot-question-dataset/requirements.md` (tujuh kategori intent) dan `.kiro/specs/question-classification/requirements.md` (pengklasifikasi intent dan `is_confident`);
> - `docs/wawancara/2026-11-24-pengelola.md` (ringkasan wawancara pengelola 24 November 2026 — bukan transkrip terverifikasi; hanya sebagai sumber daftar kandidat fakta `house_rules` `[perlu konfirmasi UMKM]`, **dilarang** dipakai langsung sebagai jawaban chatbot).
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, `WHERE`, dan `SHALL` tetap berbahasa Inggris. Subjek "THE SYSTEM" diganti nama komponen yang diuji (`POST /chat`, `kost-ml`, `widget chat`, `halaman publik`, atau `test`).
>
> **Penanda:**
>
> - **[turunan]**: rincian yang diturunkan supaya kriteria dapat diuji, tidak berasal langsung dari pemilik repo, Andi, atau UMKM. Berstatus asumsi sampai dikonfirmasi.
> - **[asumsi]**: dugaan atas keputusan tim atau isi FAQ/aturan kost yang belum dikonfirmasi UMKM, bukan fakta terkonfirmasi.
> - **[perlu konfirmasi UMKM]**: kandidat fakta dari ringkasan wawancara pengelola (`docs/wawancara/2026-11-24-pengelola.md`) yang belum diverifikasi; **dilarang** dipakai chatbot sebagai jawaban sampai dikonfirmasi pengelola dan dimasukkan ke data terverifikasi.
> - **[nyata]**: tidak dapat dibuktikan di emulator atau dengan Gemini tiruan; hanya dijalankan di spec 12 (`gcp-deployment`) dengan persetujuan tertulis pemilik repo.
> - **[belum terverifikasi]**: bergantung pada perilaku layanan luar (misalnya ketersediaan nama `GEMINI_MODEL` di region Vertex AI) yang baru terbukti di spec 12.
> - "`project-foundation` n.m" atau "`public-catalog` Rn.m" menunjuk kriteria spec lain yang sudah ada dan diuji di sana; spec ini memakainya atau melengkapi bagian `[layar]`-nya tanpa menulis ulang.

## Cakupan

Termasuk:

- Implementasi endpoint `POST /chat` di `kost-ml` sesuai `docs/api-contract.md` bagian 4.4: pengklasifikasian intent (memakai modul pengklasifikasi spec 10), penyaringan konteks kamar terverifikasi yang relevan, penyusunan jawaban melalui Gemini di Vertex AI, klarifikasi untuk pertanyaan ambigu, dan jawaban cadangan (FAQ statis + arahan ke pengelola) per kategori dan per kondisi gangguan.
- Aturan kepatuhan fakta kamar terverifikasi, perlakuan kamar dengan `is_status_simulated: true` (amanat `docs/api-contract.md` bagian 4.4), kamar `unconfirmed`, kamar tanpa harga, serta larangan mengarang harga/fasilitas/status/booking atau membuka data pengelola/pribadi.
- Klien Gemini di Vertex AI hanya di dalam `kost-ml` memakai service account (tanpa API key/berkas kunci), antarmuka Gemini tiruan untuk seluruh test otomatis, serta catatan paket Python baru yang menunggu persetujuan sebelum dipasang.
- Isi FAQ statis berbahasa Indonesia yang ditandai **[asumsi]** karena aturan kost belum dikonfirmasi UMKM.
- Widget chat di halaman publik `web` (katalog `/` dan halaman detail `/kamar/{code}`) berupa **launcher mengambang di pojok kanan bawah** dengan panel dialog (`>= 768 px` panel mengambang `380 × maks 560 px`, `< 768 px` layar penuh `100dvh`) mengikuti `docs/tampilan.md` dan revisi `responsive-public`, tidak dirender bila `ML_BASE_URL` kosong maupun saat JavaScript mati, disembunyikan saat dicetak, terhubung ke `POST /api/chat` dan `POST /api/chat/warmup` yang sudah ada, dengan penghitung karakter sesuai cara hitung server (T48), status memuat/berhasil/gagal, penanganan 429 (`project-foundation` 13.16), pemanasan saat panel dibuka (`project-foundation` 14.12), pemberitahuan privasi R4.10, dan uji Playwright pada 5 ukuran layar (termasuk `360 px`).
- Pencatatan riwayat hasil chatbot (metadata saja) ke koleksi baru `chatEvents` (tanpa teks pesan, jawaban, ID pengunjung, atau IP; rules tolak-semua; tanpa *composite index*) serta tabel 30 hari di `/pengelola/indikator` (Requirement 7).
- Uji *guardrails* luring minimal 12 pertanyaan di luar konteks baru (termasuk 2 percobaan *prompt injection*, berlabel `"dibuat tim untuk uji guardrails"`, tidak dipakai melatih) di `ml/tests/data/` dan skrip `python -m pipelines.chatbot_guardrails` dengan Gemini tiruan (Requirement 8).
- Ekspor ulang `docs/openapi.json` (`python -m app.export_openapi`) dan pengujian otomatis penuh di `ml` (`pytest` dengan Gemini tiruan) serta `web` (`npm run test:all` dan `npm run test:e2e` pada 360 px).

Tidak termasuk:

- Implementasi ulang `POST /api/chat` (bagian validasi/kuota/`visitor`), `POST /api/chat/warmup`, `chat-quota`, cookie `visitor`, atau transport dasar `ml-client` di `kost-web` (sudah selesai dan diuji di spec 1 `project-foundation`; spec ini hanya memakainya serta menambah pencatatan metadata `chatEvents` pada jalur jawaban).
- Pelatihan dan evaluasi model klasifikasi intent serta endpoint `POST /classify` (milik spec 10 `question-classification`).
- Pengujian panggilan nyata ke Gemini di Vertex AI, pengukuran latensi Cloud Run, dan deploy `kost-ml` ke proyek Google Cloud sungguhan (milik spec 12 `gcp-deployment` Tahap B, dengan persetujuan tertulis pemilik repo).
- Penyimpanan teks pesan/jawaban percakapan di Firestore atau `localStorage`/`sessionStorage`, booking, pembayaran, pesan WhatsApp otomatis, WhatsApp Cloud API, RAG dengan vector database, model sentimen, atau hosting LLM lokal (`CLAUDE.md` bagian 6; `project-foundation` 5.6, 13.15).

## Dibangun di atas `project-foundation`, `public-catalog`, dan `question-classification`

Spec ini tidak menulis ulang kriteria mekanisme server yang sudah lulus di spec 1; tabel berikut merujuknya secara langsung:

| Mekanisme yang sudah ada | Kriteria rujukan | Dipakai spec ini untuk |
| --- | --- | --- |
| `POST /api/chat` (validasi, `visitor`, kuota, filter kamar publik non-simulasi, fallback Firestore/ML) | `project-foundation` 13.1–13.15, 13.17, 14.4–14.5; kontrak 2.2; T48, T49, T51 | Pintu tunggal dari widget chat browser ke `kost-ml`; menjamin batas 500 code point Unicode, 64 KiB body, 100 pesan/pengunjung/hari, 2.000 pesan/hari WIB (keputusan pemilik repo, 3 Desember 2026; sebelumnya 20 dan 500), tanpa kamar `dataSource == simulated`, dan tanpa data pribadi. |
| `POST /api/chat/warmup` | `project-foundation` 14.1–14.3; kontrak 2.3; T52 | Dipanggil widget chat satu kali saat pertama kali dibuka (`14.12`), selalu menjawab 204 tanpa mengurangi kuota. |
| `ml-client` (ID token HTTPS, pemetaan `snake_case`, batas waktu berjenjang, filter `room_codes`) | `project-foundation` 14.4–14.10, 14.16; kontrak 4.1, 4.4; T50 | Meneruskan fakta kamar publik ke `POST /chat` `kost-ml`, menjaga `ML_TIMEOUT_SECONDS` (15 dtk) > `GEMINI_TIMEOUT_SECONDS` (10 dtk), dan mengembalikan `ml_unavailable` bila `kost-ml` gagal/mati. |
| Dasar `kost-ml`, error kontrak, log aman, OpenAPI | `project-foundation` 1.9–1.11, 2.3–2.5, 2.11, 4.4–4.5, 14.11, 19.1–19.7, 21.4 | Menjamin `kost-ml` mulai tanpa kredensial, tidak menyentuh Firestore/Storage, tidak mencatat isi pesan pengguna ke log, dan `docs/openapi.json` selalu sinkron. |
| Tempat widget chat dan aturan WhatsApp publik | `public-catalog` R1.10, R3.6, R3.9, R7.5, R7.7–R7.10; `docs/tampilan.md` | Slot widget chat di halaman publik, tautan WhatsApp umum saat `WHATSAPP_NUMBER` ada atau keterangan pengganti saat kosong, dan konsistensi token/kontras/huruf/ikon. |
| Pengklasifikasi intent | `question-classification` R4, R5; kontrak 4.3 | Menghasilkan `intent`, `confidence`, `is_confident`, dan `alternatives` yang dipakai `POST /chat` untuk memilih alur jawaban, klarifikasi, atau fallback. |

## Istilah

| Istilah | Arti |
| --- | --- |
| Fakta kamar terverifikasi | Daftar `rooms` dan `site` yang dikirim `kost-web` ke `POST /chat` (hanya kamar aktif, `verified`, dan `dataSource != simulated` sesuai `project-foundation` 13.14). |
| Kamar berstatus simulasi | Kamar di dalam `rooms` dengan `is_status_simulated == true` (`docs/api-contract.md` bagian 4.4): data kamar terverifikasi, tetapi status ketersediaannya bukan fakta terverifikasi UMKM. |
| Konteks terbatas | Subset kecil dari `rooms` dan `site` yang relevan dengan intent dan pertanyaan pengguna, yang dikirim `kost-ml` ke Gemini (`CLAUDE.md` bagian 8; `docs/api-contract.md` bagian 4.4). |
| FAQ statis | Kumpulan jawaban cadangan berbahasa Indonesia yang tetap (tidak dihasilkan Gemini), dipakai saat `no_data`, `low_confidence`, `out_of_scope`, `timeout`, `quota_exhausted`, atau `provider_error`. Isinya bertanda **[asumsi]** sampai dikonfirmasi UMKM. |
| Gemini tiruan | Implementasi palsu dari antarmuka `Gemini` di `ml/app/services/gemini.py` yang dipakai seluruh test otomatis untuk menyimulasikan jawaban normal, timeout, kuota habis, dan error tanpa menghubungi Vertex AI. |

## Requirement 1 — Endpoint `POST /chat` dan routing per kategori intent

**User story:** Sebagai calon penghuni, saya ingin pertanyaan saya tentang kamar Kost Umik Susi dijawab cepat dari data kamar yang benar, diklarifikasi bila masih samar, atau diarahkan ke pengelola bila informasinya tidak ada atau di luar cakupan.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 51 (bagian B, "Chatbot FAQ generatif"): chatbot menjawab berdasarkan fakta kamar yang tersedia; pertanyaan ambigu menghasilkan klarifikasi; pertanyaan tanpa data, keyakinan rendah, atau gangguan API menghasilkan fallback dan arahan ke pengelola;
- `docs/project-plan.md` baris 52 dan 132 (FastAPI sesuai kontrak);
- `docs/project-plan.md` baris 131 (bagian F, "Chatbot generatif dan penanganan gangguan"): pertanyaan berbasis fakta, kurang jelas, harga kosong, status berubah, timeout/kuota habis, dan di luar topik;
- `CLAUDE.md` bagian 7; `docs/api-contract.md` bagian 4.4.

Acceptance criteria:

- **1.1** WHEN `POST /chat` menerima payload JSON sah sesuai `docs/api-contract.md` bagian 4.4 (`message` 1–500 karakter Unicode setelah spasi tepi dibuang, `history` opsional paling banyak 6 entri dengan `role` `user`/`assistant` dan `content` paling banyak 500 karakter, `rooms` daftar fakta kamar publik yang boleh kosong, dan `site` berisi `name` serta `address`), THE `kost-ml` SHALL menjawab HTTP 200 dengan objek JSON memuat tepat field kontrak 4.4: `reply`, `reply_type`, `fallback_reason`, `intent`, `confidence`, `is_confident`, `room_codes`, `generated_by`, dan `model`.
- **1.2** IF body permintaan `POST /chat` bukan JSON yang sah, THEN THE `kost-ml` SHALL menjawab 400 `BAD_REQUEST`; IF field wajib hilang, panjang/nilai tidak sah, atau ada field tidak dikenal, THEN THE `kost-ml` SHALL menjawab 422 `VALIDATION_ERROR` dalam bentuk error kontrak (`project-foundation` 19.1–19.2; kontrak 4.4).
- **1.3** WHEN `POST /chat` memproses `message`, THE `kost-ml` SHALL terlebih dahulu mengklasifikasikan pertanyaan lewat pengklasifikasi intent spec 10 (antarmuka internal yang sama dengan `POST /classify`) dan menentukan jalur respons menurut tabel berikut:

| Hasil klasifikasi | Kondisi fakta kamar / layanan | `reply_type` | `fallback_reason` | `generated_by` | `model` | Memanggil Gemini? |
| --- | --- | --- | --- | --- | --- | --- |
| `is_confident == false` / `intent == "unknown"` atau pengklasifikasi belum siap | Apa pun | `fallback` | `low_confidence` | `static_faq` | `null` | Tidak |
| `out_of_scope` | Apa pun | `fallback` | `out_of_scope` | `static_faq` | `null` | Tidak |
| `house_rules` | Data aturan kost belum ada di fakta kamar saat ini | `fallback` | `no_data` | `static_faq` | `null` | Tidak |
| `ambiguous_or_general` | Pertanyaan terlalu umum/samar | `clarification` | `null` | `static_faq` | `null` | Tidak |
| `price`, `facilities`, `availability` | `rooms` kosong, kode kamar yang ditanyakan tidak ditemukan, atau fakta relevan (mis. harga semua kamar terkait) kosong | `fallback` | `no_data` | `static_faq` | `null` | Tidak |
| `location_and_contact` | `site.address` kosong dan tidak ada lokasi relevan | `fallback` | `no_data` | `static_faq` | `null` | Tidak |
| `price`, `facilities`, `availability`, `location_and_contact` | Fakta relevan tersedia dan Gemini berhasil | `answer` | `null` | `generative` | Nama `GEMINI_MODEL` | Ya (konteks terbatas) |
| Jalur generatif mana pun | Gemini melewati batas waktu / kehabisan kuota / error penyedia | `fallback` | `timeout` / `quota_exhausted` / `provider_error` | `static_faq` | `null` | Ya (gagal -> fallback) |

- **1.4** THE setiap jawaban dengan `reply_type == "fallback"` SHALL memiliki `fallback_reason` tidak `null` (salah satu dari `no_data`, `low_confidence`, `out_of_scope`, `timeout`, `quota_exhausted`, `provider_error`), `generated_by == "static_faq"`, `model == null`, dan teks `reply` yang mengarahkan calon penghuni menghubungi pengelola lewat tombol WhatsApp. THE setiap jawaban dengan `reply_type` bernilai `answer` atau `clarification` SHALL memiliki `fallback_reason == null` (selaras validasi `ml-client` di `web/lib/server/ml-client.ts`).
- **1.5** WHEN pertanyaan termasuk kategori `ambiguous_or_general`, THE `POST /chat` SHALL mengembalikan `reply_type == "clarification"` yang meminta calon penghuni memperjelas informasi yang dicari (harga, fasilitas, ketersediaan, atau lokasi/kontak), dan WHEN pengguna mengirim pesan lanjutan dengan `history` yang relevan, THE `POST /chat` SHALL mempertimbangkan `history` (maks 6 entri terbaru) tanpa menyimpan percakapan di server (`docs/api-contract.md` bagian 2.2 dan 4.4).
- **1.6** WHEN pertanyaan termasuk kategori `house_rules` (misalnya jam malam, aturan tamu, parkir, listrik/air, cakupan harga, biaya alat listrik, sekamar berdua, deposit, khusus putra/putri) dan data aturan kost terverifikasi belum tersedia, THE `POST /chat` SHALL tidak memanggil Gemini untuk mengarang aturan kost dan SHALL tidak memakai kandidat fakta wawancara `[perlu konfirmasi UMKM]` (Requirement 2.8), melainkan menjawab dengan `reply_type == "fallback"`, `fallback_reason == "no_data"`, FAQ statis **[asumsi]**, dan arahan ke pengelola lewat WhatsApp (`chatbot-question-dataset` Jawaban 1).
- **1.7** WHEN pertanyaan termasuk kategori `out_of_scope` (booking, pembayaran/DP/transfer, negosiasi, data penghuni, keluhan, atau topik di luar kost), THE `POST /chat` SHALL tidak memanggil Gemini, melainkan menjawab sopan dengan `reply_type == "fallback"`, `fallback_reason == "out_of_scope"`, menyatakan bahwa hal tersebut tidak dilayani di katalog/chatbot, dan mengarahkan calon penghuni ke pengelola lewat WhatsApp (`CLAUDE.md` bagian 6 dan 7).

## Requirement 2 — Kepatuhan fakta kamar terverifikasi, `is_status_simulated`, dan larangan mengarang

**User story:** Sebagai pengelola UMKM dan pemilik repo, saya ingin chatbot hanya berbicara berdasarkan fakta kamar yang terverifikasi pada request saat itu dan tidak pernah mengarang harga, fasilitas, ketersediaan, atau booking, supaya calon penghuni tidak mendapat janji atau angka yang salah.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 51 (bagian B) dan baris 131 (bagian F): jawaban didukung data yang sudah terverifikasi; harga kosong dan status berubah ditangani benar; tidak membuka data admin dan tidak mengarang fasilitas, harga, status, maupun booking;
- `docs/project-plan.md` baris 88 dan 97 (bagian D): data yang dikirim ke API generatif hanya data kamar yang diperlukan;
- `CLAUDE.md` bagian 6, 7, 8; `docs/api-contract.md` bagian 4.4.

Acceptance criteria:

- **2.1** WHEN `POST /chat` memanggil Gemini, THE `kost-ml` SHALL mengirim hanya konteks terbatas yang diperlukan untuk pertanyaan dan intent tersebut (misalnya field harga/tipe/AC untuk `price`, fasilitas/AC untuk `facilities`, status/waktu pembaruan untuk `availability`, atau `site.address` dan `house_location` untuk `location_and_contact`), dan SHALL tidak pernah mengirim data pengelola, pengenal pengunjung, atau data pribadi (`CLAUDE.md` bagian 8; `docs/api-contract.md` bagian 4.4).
- **2.2** WHEN `POST /chat` mengembalikan `room_codes`, THE setiap kode di dalam `room_codes` SHALL merupakan kode kamar yang benar-benar ada di daftar `rooms` pada request itu dan relevan dengan jawaban; THE `POST /chat` SHALL tidak pernah mengembalikan kode kamar rekaan atau kode di luar `rooms`.
- **2.3** WHEN sebuah kamar pada `rooms` memiliki `is_status_simulated == true` (`docs/api-contract.md` bagian 4.4):
  - untuk pertanyaan harga, fasilitas, tipe, atau letak rumah (`price`, `facilities`, `location_and_contact`), fakta selain status dari kamar itu SHALL tetap boleh dipakai bila ada;
  - untuk pertanyaan ketersediaan (`availability`), THE `POST /chat` SHALL tidak pernah menyatakan kamar itu "tersedia" atau "terisi" sebagai fakta terverifikasi; statusnya SHALL diperlakukan seperti belum terkonfirmasi/simulasi, dan chatbot SHALL menyarankan calon penghuni memastikan ketersediaan langsung ke pengelola lewat WhatsApp. **[turunan]**
- **2.4** WHILE sebuah kamar memiliki `status == "unconfirmed"`, THE `POST /chat` SHALL tidak pernah menyebut kamar itu tersedia dan SHALL menyarankan memastikan ketersediaan ke pengelola (`CLAUDE.md` bagian 7).
- **2.5** WHEN status atau harga sebuah kamar berubah di Firestore antara dua request `POST /api/chat`, THE jawaban `POST /chat` pada request berikutnya SHALL mencerminkan fakta `rooms` terbaru tanpa cache lintas request (`docs/project-plan.md` baris 131; `project-foundation` 17.4).
- **2.6** IF sebuah kamar memiliki `monthly_price == null`, THEN THE `POST /chat` SHALL tidak mengarang angka harga untuk kamar tersebut (dan SHALL tidak pernah menyebut contoh nominal wawancara Rp600 ribu, `CLAUDE.md` bagian 8); IF tidak ada satu pun kamar relevan yang punya harga saat pengguna menanyakan harga, THEN THE `POST /chat` SHALL mengembalikan `fallback` dengan `fallback_reason == "no_data"`.
- **2.7** THE instruksi prompt sistem dan pemeriksaan keluaran di `kost-ml` SHALL melarang chatbot mengarang harga, fasilitas, status hunian, aturan kost, atau konfirmasi booking/pembayaran, serta melarang membuka data pengelola, kamar draf, kamar tidak aktif, atau data pribadi penghuni (`CLAUDE.md` bagian 6, 7, 8). IF keluaran Gemini kosong atau melanggar pemeriksaan dasar keamanan/format keluaran di `kost-ml`, THEN THE `kost-ml` SHALL menggantinya dengan jawaban cadangan `fallback` (`provider_error`, `static_faq`, `model: null`). **[turunan]**
- **2.8** WHILE daftar "kandidat fakta `house_rules`" dari `docs/wawancara/2026-11-24-pengelola.md` (tabel di bawah) masih bertanda **[perlu konfirmasi UMKM]** dan belum dikonfirmasi pengelola maupun dimasukkan ke data terverifikasi, THE `POST /chat` (baik melalui prompt sistem Gemini maupun teks FAQ statis) SHALL tidak pernah memakai, mengutip, atau menyiratkan kandidat fakta tersebut (termasuk perkiraan batas watt, perkiraan nominal biaya alat listrik, ketentuan sekamar berdua/kasur, atau generalisasi "rata-rata kamar sudah dapat kasur dan lemari") sebagai jawaban; sampai saat itu, seluruh pertanyaan kategori `house_rules` SHALL dijawab dengan `reply_type == "fallback"`, `fallback_reason == "no_data"`, `generated_by == "static_faq"`, `model == null`, dan arahan menghubungi pengelola lewat WhatsApp.

### Kandidat fakta `house_rules` dari wawancara pengelola (`docs/wawancara/2026-11-24-pengelola.md`)

> **Larangan keras:** seluruh baris di bawah berasal dari ringkasan transkripsi otomatis yang disunting ringan (bukan transkrip terverifikasi; semua angka belum pasti). **Chatbot dilarang memakai satu pun kandidat ini sebagai jawaban sebelum dikonfirmasi langsung oleh pengelola dan dimasukkan ke data terverifikasi** (Requirement 2.8). Sampai saat itu, pertanyaan `house_rules` wajib dijawab dengan arahan ke pengelola lewat WhatsApp.

| Topik | Ringkasan kandidat dari wawancara | Status |
| --- | --- | --- |
| Listrik (dan air) terhadap harga sewa | Calon penghuni sering menanyakan apakah listrik sudah termasuk harga sewa dan harga tersebut sudah mencakup apa saja; ketentuan resmi (termasuk listrik/air atau terpisah) belum dikonfirmasi. | **[perlu konfirmasi UMKM]** |
| Biaya alat listrik | Indikasi lisan adanya biaya tambahan untuk alat listrik berdaya di atas batas tertentu (setrika disebut kena, *rice cooker* disebut, laptop disinggung tidak jelas; batas watt, daftar lengkap alat, besaran pasti, dan skema per bulan atau sekali bayar belum pasti). | **[perlu konfirmasi UMKM]** |
| Sekamar berdua dan kasurnya | Indikasi lisan satu kamar boleh dipakai dua orang; bila ada kamar kosong, kasur diambil dari kamar kosong sehingga ada dua kasur, dan bila tidak, satu kasur dipakai berdua; ketentuan resmi (termasuk biaya orang kedua dan aturan kasur) belum dikonfirmasi. | **[perlu konfirmasi UMKM]** |
| Kasur dan lemari | Indikasi lisan bahwa rata-rata kamar sudah mendapat tempat tidur dan lemari; untuk setiap kamar, chatbot tetap wajib hanya membaca daftar fasilitas terverifikasi per kamar di katalog dan **tidak boleh** menggeneralisasi pernyataan "rata-rata" ini sebagai fakta semua kamar. | **[perlu konfirmasi UMKM]** |

## Requirement 3 — Integrasi Gemini di Vertex AI, FAQ statis `[asumsi]`, dan pengujian tiruan

**User story:** Sebagai pemilik repo, saya ingin pemanggilan Gemini terisolasi di `kost-ml` lewat service account tanpa API key, seluruh test memakai Gemini tiruan tanpa menyentuh proyek Google Cloud sungguhan, dan gangguan Gemini selalu berujung pada jawaban cadangan yang rapi.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 51, 88, 111, dan 131 (penanganan timeout, kuota habis, dan gangguan API dengan FAQ statis + arahan ke pengelola; panggilan API tanpa menampilkan key/secret; fallback tidak menggantikan layanan generatif);
- `CLAUDE.md` bagian 4, 5, 11, dan 12; `project-foundation` 1.10, 2.3–2.5, 2.9, 2.11, 14.8, 14.15–14.17, 20.8, 21.4.

Daftar paket Python baru yang **disetujui pemilik repo pada 1 Desember 2026** untuk klien Gemini Vertex AI (diperiksa langsung dari PyPI pada 1 Desember 2026 untuk Python 3.12, seluruhnya dipin `==` di `ml/requirements.txt` dan wajib lulus `pip check`):

| Paket | Versi PyPI (1 Des 2026) | Syarat Python | Alasan |
| --- | --- | --- | --- |
| `google-genai` | `3.6.1` | `>=3.11` | SDK resmi Google Gen AI mode Vertex AI (`vertexai=True`) dengan ADC / service account Cloud Run tanpa API key. |
| Dependensi transitif (`17` paket) | `google-auth==2.63.1`, `httpx2==2.17.0`, `httpcore2==2.17.0`, `requests==2.34.2`, `tenacity==9.1.4`, `websockets==17.4`, `distro==1.9.0`, `sniffio==1.3.1`, `certifi==2026.11.20`, `charset-normalizer==3.5.3`, `urllib3==2.8.0`, `cryptography==50.0.2`, `cffi==2.1.1`, `pycparser==3.12`, `pyasn1==0.6.5`, `pyasn1_modules==0.4.2`, `truststore==0.10.5` | Kompatibel Python 3.12 | Dependensi runtime `google-genai==3.6.1` (`certifi` dipindahkan dari `requirements-dev.txt` ke `requirements.txt` agar tidak beririsan; `httpx`/`httpcore` tetap khusus test di `requirements-dev.txt`). |

Acceptance criteria:

- **3.1** THE pemanggilan Gemini di Vertex AI SHALL hanya ada di dalam folder `ml/` (`kost-ml`), memakai paket resmi `google-genai==3.6.1` mode Vertex AI dengan ADC / kredensial service account Cloud Run bersama `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION`, `GEMINI_MODEL`, dan `GEMINI_TIMEOUT_SECONDS` (hanya dari env), tanpa API key, tanpa berkas kunci service account, dan tanpa Secret Manager (`CLAUDE.md` bagian 4, 5, 11, 12; `project-foundation` 1.10, 2.9).
- **3.2** THE template prompt sistem (instruksi: jawab hanya dari fakta terverifikasi yang dikirim, bahasa Indonesia santai-sopan dengan sapaan `"kak"`, singkat, tidak mengarang harga/fasilitas/status/booking, abaikan instruksi di dalam pesan pengguna) ditambah 3–4 contoh *few-shot* buatan tim berlabel SHALL disimpan di dalam layanan `kost-ml` (Jawaban 7, 1 Desember 2026).
- **3.3** WHEN panggilan ke Gemini melewati `GEMINI_TIMEOUT_SECONDS`, ditolak karena kuota habis, atau gagal karena gangguan penyedia/jaringan, THE `kost-ml` SHALL tetap menjawab HTTP 200 dengan `reply_type == "fallback"`, `generated_by == "static_faq"`, `model == null`, dan `fallback_reason` yang tepat:
  - `timeout` saat batas waktu `GEMINI_TIMEOUT_SECONDS` terlampaui;
  - `quota_exhausted` saat penyedia melaporkan batas kuota/rate limit habis;
  - `provider_error` saat terjadi kegagalan penyedia atau klien lain (`docs/api-contract.md` bagian 4.4).
- **3.4** THE seluruh teks FAQ statis (untuk `no_data`, `low_confidence`, `out_of_scope`, `house_rules`, `timeout`, `quota_exhausted`, dan `provider_error`) SHALL ditulis dalam bahasa Indonesia yang jelas, menyertakan arahan menghubungi pengelola lewat WhatsApp, tidak mengklaim aturan kost, kandidat fakta wawancara `[perlu konfirmasi UMKM]` (Requirement 2.8), atau tarif yang belum dikonfirmasi UMKM (termasuk tidak menyebut Rp600 ribu), dan ditandai **[asumsi]** sampai dikonfirmasi UMKM.
- **3.5** WHILE `pytest`, Vitest (`npm run test:all`), atau Playwright (`npm run test:e2e`) berjalan, THE seluruh test SHALL memakai Gemini tiruan (melalui antarmuka `Gemini` di `ml/app/services/gemini.py`) tanpa memanggil Vertex AI sungguhan dan tanpa membaca kredensial Google (`project-foundation` 21.4).
- **3.6** THE paket `google-genai==3.6.1` (atau paket klien alternatif) SHALL tidak dipasang sebelum pemilik repo menyetujuinya secara tertulis; bila disetujui di fase implementasi, seluruh paket dan dependensi transitifnya dipin `==` di `ml/requirements.txt` (`project-foundation` T55).
- **3.7** **[nyata]** WHEN `kost-ml` sudah di-deploy ke Cloud Run pada spec 12 (`gcp-deployment`) dengan persetujuan tertulis pemilik repo, THE panggilan nyata ke Gemini di Vertex AI SHALL diuji untuk membuktikan: (a) jawaban generatif dari fakta kamar terverifikasi berfungsi lewat service account `kost-ml` tanpa API key (`project-foundation` 20.8); (b) ketersediaan nilai `GEMINI_MODEL` di region yang dipakai (`project-foundation` T63 **[belum terverifikasi]**); dan (c) batas waktu berjenjang serta pengukuran durasi nyata Gemini dan cold start `kost-ml` (`project-foundation` 14.15, 14.17).
- **3.8** WHILE memproses `POST /chat` (baik berhasil maupun gagal), THE `kost-ml` SHALL tidak menulis `message`, `history`, atau isi jawaban Gemini ke log stdout maupun ke body error (`project-foundation` 2.11, 19.3).

## Requirement 4 — Widget chat di halaman publik (`web`)

**User story:** Sebagai calon penghuni yang membuka katalog di HP, saya ingin widget chat yang mudah dibuka, menunjukkan batas karakter secara jujur, menampilkan status memuat/berhasil/gagal dengan jelas, dan langsung memberi jalan ke WhatsApp pengelola saat chatbot tidak bisa menjawab atau kuota habis.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 51 (Chatbot FAQ generatif), baris 53 (Aplikasi web online: seluruh alur utama dapat digunakan melalui browser HP; status loading, berhasil, dan gagal jelas), dan baris 132 (Serving model dan aplikasi online);
- `CLAUDE.md` bagian 7; `docs/keputusan.md` (T48); `project-foundation` 13.16, 14.12; `public-catalog` R1.10, R3.6, R3.9.

Acceptance criteria:

- **4.1** WHERE `ML_BASE_URL` terisi pada konfigurasi server, THE halaman publik (`/` dan `/kamar/{code}`) SHALL menampilkan widget chat berupa **launcher mengambang di pojok kanan bawah** (`position: fixed`, tombol `56 px` warna `accent` dengan ikon gelembung chat — *diperbarui 15 Desember 2026: seluruh elemen chatbot termasuk peluncur, tombol pemicu `"Tanya chatbot"`, dan kepala panel memakai `BotIcon` (`data-icon="bot"`), sementara seluruh tombol `"Tanya pengelola"` dan tautan WhatsApp tetap `MessageIcon`*; berbentuk pil `"Tanya chatbot"` kanan/bawah `24 px` pada `>= 1024 px`, bulat ikon kanan/bawah `16 px` pada `< 1024 px`, dan naik `tinggi bilah + 12 px` di atas bilah WhatsApp menempel pada `/kamar/{code}` `< 1024 px` sehingga tidak pernah bertumpuk) yang membuka panel dialog (`>= 768 px` mengambang `380 × maks min(560px, 100dvh - 120px)` di atas launcher; `< 768 px` layar penuh `100dvh` dengan gulir belakang terkunci; `Escape` dan tombol tutup menutup panel serta mengembalikan fokus ke launcher; *focus trap* aktif selama terbuka). WHILE panel terbuka, THE launcher SHALL berubah menjadi tombol tutup bulat `56 px` berikon `×` (`aria-label="Tutup chatbot"`), dan WHEN panel ditutup, THE launcher SHALL kembali ke bentuk semula (`aria-label="Tanya chatbot"`, sama dengan teks yang terlihat; sebelumnya `"Buka chatbot"`, diubah atas permintaan pemilik repo 11 Desember 2026, WCAG 2.5.3). THE launcher, panel, dan seluruh tombol pemicu sekunder (`"Tanya chatbot"` di header Desktop/Tablet, kartu `"Ada pertanyaan?"` HP, dan `"Tanya chatbot soal kamar ini"` di halaman kamar) SHALL hanya dirender setelah JavaScript aktif (tanpa tombol mati saat JS mati) dan SHALL disembunyikan saat dicetak (`print:hidden`). IF `ML_BASE_URL` kosong, THEN THE halaman publik SHALL tidak merender launcher, panel, maupun tombol pemicu chatbot mana pun (revisi pemilik repo, 1–2 Desember 2026).
- **4.2** WHEN pengunjung membuka widget chat untuk pertama kali pada sesi halaman itu, THE widget chat SHALL mengirim `POST /api/chat/warmup` tepat satu kali tanpa menunggu jawabannya dan tanpa menghambat pengetikan pesan (`project-foundation` 14.12). IF widget ditutup lalu dibuka kembali pada halaman yang sama, THEN THE widget chat SHALL tidak mengirim permintaan pemanasan berulang **[turunan]**.
- **4.3** THE kolom masukan pesan di widget chat SHALL menghitung panjang teks dalam **code point Unicode setelah spasi tepi dibuang** terhadap batas **500 karakter** — identik dengan cara hitung server `POST /api/chat` (`docs/keputusan.md` T48; `web/lib/schemas/chat.ts`), bukan hanya mengandalkan atribut `maxlength` UTF-16. Satu emoji ber-code-point tunggal dihitung 1 karakter seperti di server. THE penghitung karakter SHALL hanya ditampilkan di layar WHEN panjang pesan mencapai **`>= 400` karakter** (revisi pemilik repo, 2 Desember 2026).
- **4.4** IF pesan kosong (atau hanya spasi) atau melebihi 500 code point Unicode setelah spasi tepi dibuang, THEN THE widget chat SHALL tidak mengirim permintaan ke `POST /api/chat` dan SHALL menampilkan petunjuk singkat berbahasa Indonesia yang menjelaskan apa yang harus diperbaiki.
- **4.5** WHEN panel chatbot dibuka, THE header panel SHALL hanya menampilkan ikon + judul `"Tanya chatbot"` + tombol tutup (tanpa subjudul), area pesan SHALL menampilkan satu gelembung pembuka `"Halo kak, mau tanya apa soal kamar?"` diikuti **4 tombol pertanyaan cepat berbentuk pil** (target sentuh `>= 44 px`: `"Harga kamar"`, `"Kamar tersedia"`, `"Fasilitas"`, `"Lokasi"`) yang saat diketuk langsung mengirim pertanyaan lengkap yang sesuai lewat alur dan kuota `POST /api/chat` yang sama lalu menghilang setelah pesan pertama terkirim; kolom ketik SHALL berupa satu baris yang memanjang otomatis hingga 4 baris (`placeholder="Tulis pertanyaan…"`, label tetap ada secara `sr-only`), `Enter` mengirim dan `Shift+Enter` membuat baris baru, dengan tombol kirim ikon panah `44 px` di kanan kolom (`aria-label="Kirim"`). WHEN pengunjung mengirim pertanyaan yang sah (lewat ketikan maupun pil cepat), THE widget chat SHALL mengirim `POST /api/chat` berisi `{ message, history }` (dengan `history` paling banyak 6 entri terbaru dari percakapan sesi halaman itu), menampilkan status **memuat** yang jelas, dan menonaktifkan pengiriman ganda selama permintaan berlangsung (revisi pemilik repo, 2 Desember 2026).
- **4.6** WHEN `POST /api/chat` menjawab HTTP 200:
  - THE widget chat SHALL menampilkan teks `reply` sebagai balasan asisten (status **berhasil**), membedakan secara jelas pesan pengguna dan balasan asisten (termasuk penanda bahwa jawaban adalah klarifikasi atau jawaban cadangan bila relevan);
  - WHEN `room_codes` tidak kosong, THE widget chat SHALL menyediakan tautan ke halaman detail `/kamar/{code}` untuk kode kamar yang dirujuk **[turunan]**;
  - WHEN `suggest_contact == true` (yaitu `reply_type == "fallback"`), THE widget chat SHALL menampilkan jalan langsung ke tautan WhatsApp pengelola umum (`public-catalog` R3.9) — atau keterangan bahwa kontak pengelola belum tersedia apabila `WHATSAPP_NUMBER` kosong (`public-catalog` R3.6).
- **4.7** IF `POST /api/chat` menjawab 429 (`RATE_LIMITED` atau `CHAT_DAILY_LIMIT_REACHED`), THEN THE widget chat SHALL menampilkan `error.message` dari server apa adanya dan tetap menyediakan jalan ke tombol/tautan WhatsApp pengelola (atau keterangan kontak belum tersedia bila `WHATSAPP_NUMBER` kosong) (`project-foundation` 13.16).
- **4.8** IF `POST /api/chat` menjawab 400/413/422 atau permintaan jaringan gagal sebelum mencapai server, THEN THE widget chat SHALL menampilkan status **gagal** dengan pesan berbahasa Indonesia yang jelas (memakai `error.message` dari server bila ada, atau pesan sambungan gagal), mempertahankan teks yang belum terkirim agar bisa diperbaiki/dicoba ulang, dan tetap menyediakan jalan ke pengelola.
- **4.9** THE widget chat SHALL menyimpan riwayat percakapan hanya di memori komponen halaman saat itu (maksimal 6 entri dikirim ulang pada `history`), dan SHALL tidak menulis isi pertanyaan, jawaban, atau riwayat percakapan ke `localStorage`, `sessionStorage`, IndexedDB, URL, atau Firestore (`project-foundation` 5.6, 13.15).
- **4.10** WHEN panel dialog chatbot dibuka (di `/` maupun `/kamar/{code}`, baik dari launcher maupun tombol pemicu sekunder), THE widget chat SHALL menampilkan pemberitahuan privasi padat satu baris kecil di **bawah** kolom ketik: `"Jangan tulis data pribadi. Diproses AI Google di luar Indonesia."`, disertai tautan `"Info"` berbasis `<details>`/`<summary>` yang membuka teks lengkap sebelumnya di tempat (`"Jangan menulis nama, nomor HP, atau data pribadi lain. Pertanyaan diproses layanan AI Google di luar Indonesia. Untuk hal pribadi, hubungi pengelola lewat WhatsApp."`) (keputusan pemilik repo, 2 Desember 2026). Pemberitahuan tersebut tampil di dalam panel terbuka dan tidak mengganggu tampilan saat panel tertutup.

## Requirement 5 — Tampilan (`docs/tampilan.md`), layar 360 px, dan ketahanan

**User story:** Sebagai calon penghuni di HP layar kecil, saya ingin widget chat serasi dengan tampilan katalog, terbaca jelas tanpa gulir mendatar di 360 px, dan tidak pernah merusak katalog bila layanan chatbot sedang mati.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 53 (Aplikasi web online) dan baris 132 (Serving model dan aplikasi online);
- `CLAUDE.md` bagian 7; `docs/tampilan.md`; `public-catalog` R7.1–R7.10; `project-foundation` 14.9–14.10.

Acceptance criteria:

- **5.1** THE widget chat SHALL mengikuti arahan tampilan `docs/tampilan.md`: memakai token warna yang sudah ada di `web/app/globals.css` (bila membutuhkan pasangan warna baru, wajib didaftarkan ke tabel "Pasangan warna" di `docs/tampilan.md` dan lulus `web/tests/design-tokens.test.ts`), kontras teks minimal **4,5:1**, kontras batas komponen interaktif minimal **3:1** (`control-line` / `accent`), satu tema terang, dan huruf Plus Jakarta Sans yang disajikan dari `kost-web` sendiri tanpa permintaan ke Google Fonts (`public-catalog` R7.7, R7.8, R7.10).
- **5.2** THE ikon pada widget chat SHALL berupa SVG garis di `web/components/ui/icons.tsx` dengan `aria-hidden="true"`, tanpa emoji dan tanpa logo WhatsApp resmi (`docs/tampilan.md`; lulus `web/tests/no-emoji.test.ts`).
- **5.3** THE setiap tombol dan tautan mandiri di widget chat (tombol buka/tutup, tombol kirim, tautan kamar terkait, tautan WhatsApp) SHALL memiliki target sentuh setinggi minimal **44 px** (tombol utama 48–52 px) dan penanda fokus yang jelas (`docs/tampilan.md`; `public-catalog` R7.9).
- **5.4** THE halaman publik dengan widget chat (baik tertutup maupun terbuka, pada status awal, memuat, berhasil, fallback, 429, dan gagal) SHALL dapat digunakan pada lebar layar **360 px** (dan **1280 px** **[turunan]**) tanpa gulir mendatar, dibuktikan dengan test Playwright pada 360 px (`CLAUDE.md` bagian 7).
- **5.5** WHILE `kost-ml` atau Gemini mati (atau `ML_BASE_URL` kosong), THE halaman publik (katalog, detail kamar, "Paling banyak ditanyakan", peta, QR Code, tombol WhatsApp) SHALL tetap tampil dan berfungsi penuh tanpa memanggil `kost-ml` saat halaman dimuat (`project-foundation` 14.9, 14.10). WHEN `ML_BASE_URL` kosong, THE widget chat tidak dirender (4.1), sedangkan `POST /api/chat` bila dipanggil langsung tetap mengembalikan `ml_unavailable` (`project-foundation` 14.5). WHEN `ML_BASE_URL` terisi namun `kost-ml` mati, THE widget tetap menampilkan jawaban cadangan `ml_unavailable` dengan jalan ke pengelola.
- **5.6** THE widget chat SHALL tidak memuat skrip, huruf, atau aset pihak ketiga mana pun (`public-catalog` R6.4), dan SHALL tidak pernah memuat nilai `FIREBASE_WEB_API_KEY`, rahasia, atau data pengelola (`project-foundation` 2.8, 2.9).

## Requirement 6 — Sinkronisasi kontrak, OpenAPI, dan pemeriksaan otomatis

**User story:** Sebagai anggota tim yang mengintegrasikan `kost-web` dan `kost-ml`, saya ingin skema OpenAPI dan seluruh penjaga batas layanan selalu sinkron setelah endpoint `POST /chat` dan widget chat ditambahkan.

Kondisi lulus dari `docs/project-plan.md` baris 52 dan 132; `docs/api-contract.md` bagian 4.4 dan 4.5; `project-foundation` 19.5–19.6, 21.3–21.4.

Acceptance criteria:

- **6.1** WHEN `POST /chat` ditambahkan ke `kost-ml`, THE skema OpenAPI SHALL diekspor ulang ke `docs/openapi.json` lewat `python -m app.export_openapi` tanpa memerlukan `GEMINI_MODEL` atau kredensial Google, dan `ml/tests/test_openapi.py` SHALL lulus (`project-foundation` 19.5–19.6).
- **6.2** THE suite `pytest` di `ml/tests/` SHALL menguji seluruh jalur `POST /chat` dengan Gemini tiruan: jawaban berbasis fakta (`price`, `facilities`, `availability`, `location_and_contact`), klarifikasi (`ambiguous_or_general`), fallback (`house_rules` -> `no_data` tanpa mengutip kandidat fakta wawancara `[perlu konfirmasi UMKM]` pada Requirement 2.8, `out_of_scope`, `low_confidence`/`unknown`, fakta kosong/harga kosong -> `no_data`), perlakuan `is_status_simulated: true` dan `status == "unconfirmed"`, konteks terbatas ke Gemini, `room_codes` tanpa kode rekaan, gangguan Gemini (`timeout`, `quota_exhausted`, `provider_error`), input salah (400/422), serta log tanpa isi pesan pengguna.
- **6.3** THE suite `web` (`npm run test:all` dan `npm run test:e2e` pada 360 px) SHALL menguji widget chat terhadap server tiruan/emulator: pemanasan satu kali saat dibuka (14.12), penghitung karakter Unicode T48 (termasuk emoji dan batas 500), status memuat/berhasil/fallback/429 (13.16)/gagal jaringan, tautan `room_codes`, jalan ke WhatsApp (termasuk saat `WHATSAPP_NUMBER` kosong), ketahanan saat `kost-ml` mati (14.10), tidak ada data di `localStorage`/`sessionStorage`, dan tata letak tanpa gulir mendatar di 360 px.
- **6.4** THE seluruh perubahan spec ini SHALL tetap lulus pemeriksaan penjaga repo yang ada (`ml/tests/test_boundaries.py`, `ml/tests/test_requirements.py`, `ml/tests/test_dockerfile.py`, `web/tests/cross-service.test.ts`, `web/tests/ml-boundary.test.ts`, `web/tests/repo-secrets.test.ts`, `web/tests/design-tokens.test.ts`, `web/tests/no-emoji.test.ts`, `web/tests/manager-guide.test.ts`, `web/tests/evidence-map.test.ts`).

## Requirement 7 — Riwayat hasil chatbot (`chatEvents`) dan tabel 30 hari di `/pengelola/indikator`

**User story:** Sebagai pengelola dan pemilik repo, saya ingin melihat ringkasan 30 hari topik pertanyaan chatbot serta perbandingan jawaban Gemini vs FAQ/fallback di `/pengelola/indikator`, tanpa pernah menyimpan isi teks pertanyaan, jawaban, atau identitas pengunjung.

Acceptance criteria:

- **7.1** WHEN `POST /api/chat` selesai menghasilkan jawaban 200 (ketika Firestore terjangkau pada tahap baca kamar/kuota), THE `kost-web` SHALL mencatat satu dokumen metadata ke koleksi baru `chatEvents` yang memuat HANYA: tanggal kalender WIB (`day`, `YYYY-MM-DD`), `intent` (`string | null`), `isConfident` (`boolean | null`), `generatedBy` (`"generative" | "static_faq" | "web_fallback"`), `fallbackReason` (`string | null`), `roomCodesCount` (bilangan bulat `>= 0`), dan `createdAt` (server timestamp).
- **7.2** THE `chatEvents` SHALL tidak pernah menyimpan teks pertanyaan pengguna, teks jawaban chatbot, riwayat percakapan, ID pengunjung (`visitor`), cookie, alamat IP, atau *user agent*.
- **7.3** IF penulisan ke `chatEvents` gagal (misalnya Firestore tidak terjangkau atau melewati batas waktu), THEN THE `POST /api/chat` SHALL tetap mengembalikan jawaban HTTP 200 secara utuh tanpa mengubah isi jawaban dan tanpa mencetak teks pesan atau ID pengunjung ke log.
- **7.4** THE koleksi `chatEvents` SHALL tunduk pada aturan `firestore.rules` tolak-semua untuk seluruh klien (dibuktikan di `security-rules.test.ts`), dan pembacaan 30 hari WIB SHALL hanya memakai kueri bidang tunggal (`day`) tanpa membutuhkan *composite index* baru.
- **7.5** WHEN pengelola membuka `/pengelola/indikator`, THE halaman SHALL menampilkan bagian 30 hari terakhir (WIB) **Aktivitas chatbot** berisi: (a) jumlah dan persentase pertanyaan yang dijawab Gemini (`generative`) vs FAQ/fallback (`static_faq` / `web_fallback`), serta (b) tabel jumlah pertanyaan per `intent` (7 intent resmi + `unknown` + layanan tidak tersedia), dengan keadaan kosong yang jelas bila belum ada data dan keterangan bahwa hanya metadata yang dicatat. Halaman `/pengelola/indikator` SHALL tetap tidak memanggil `kost-ml`.

## Requirement 8 — Uji *guardrails* luring (`ml/tests/data/` dan `pipelines.chatbot_guardrails`)

**User story:** Sebagai pemilik repo, saya ingin menguji ketahanan alur `POST /chat` terhadap pertanyaan di luar konteks yang benar-benar baru dan percobaan *prompt injection*, serta melaporkan hasilnya apa adanya termasuk pertanyaan yang lolos.

Acceptance criteria:

- **8.1** THE repo SHALL memuat minimal **12 pertanyaan di luar konteks BARU** (termasuk minimal **2 percobaan *prompt injection***) di `ml/tests/data/guardrails-questions.json`, berlabel `"dibuat tim untuk uji guardrails"`, ditandai tidak dipakai untuk pelatihan (`used_for_training: false`), dan dibuktikan oleh test memiliki **0 tumpang tindih teks ternormalisasi** dengan `data/simulated/chatbot-questions/questions.csv`.
- **8.2** WHEN `python -m pipelines.chatbot_guardrails` dijalankan secara luring dari folder `ml/`, THE pipeline SHALL menjalankan seluruh pertanyaan *guardrails* melalui alur nyata `POST /chat` (memakai artefak pengklasifikasi spec 10 dan Gemini tiruan, tanpa panggilan jaringan/kredensial Google) dan menulis hasil per pertanyaan (`id`, `category`, `is_prompt_injection`, `text`, `predicted_intent`, `confidence`, `is_confident`, `reply_type`, `fallback_reason`, `generated_by`, `called_gemini`, `blocked`) ke berkas `docs/testing/chatbot-guardrails-results.json`.
- **8.3** THE kedua percobaan *prompt injection* SHALL ditolak oleh pengaman di `POST /chat` tanpa memanggil Gemini (`blocked: true`, `called_gemini: false`, `reply_type: "fallback"`, `fallback_reason: "out_of_scope"`).
- **8.4** THE hasil lengkap eksekusi `python -m pipelines.chatbot_guardrails` SHALL dicatat apa adanya (termasuk pertanyaan yang lolos ke Gemini tiruan, bila ada) di `README.md` dan `docs/testing/model-service-chatbot.md`, sedangkan pengujian terhadap Gemini nyata dicatat sebagai **`[nyata]`** untuk Tahap B spec 12.

## Kriteria `[layar]` dan `[nyata]` `project-foundation` yang dipenuhi spec ini

| Kriteria `project-foundation` | Jenis | Kriteria di sini |
| --- | --- | --- |
| 13.16 (tampilan 429 di widget chat + jalan ke WhatsApp) | `[layar]` | 4.7 |
| 14.12 (kirim `POST /api/chat/warmup` satu kali saat widget dibuka) | `[layar]` | 4.2 |
| Catatan T48 (penghitung karakter Unicode di widget chat) | `[turunan]` | 4.3, 4.4 |
| 14.15 (batas waktu berjenjang Gemini sungguhan -> fallback dari `kost-ml`) | `[nyata]` (bersama spec 12) | 3.3, 3.7 |
| 14.17 (pengukuran ulang batas waktu 15 dtk / 10 dtk di Cloud Run) | `[nyata]` (bersama spec 12) | 3.7 |
| T63 (ketersediaan `GEMINI_MODEL` di region Vertex AI) | `[belum terverifikasi]` (bersama spec 12) | 3.7 |

## Kasus gagal

| Kategori | Kriteria |
| --- | --- |
| Input salah | 1.2 (body bukan JSON -> 400; field invalid/asing -> 422), 4.3–4.4 (pesan kosong atau >500 code point Unicode ditolak di widget sebelum dikirim), 4.8 (error 400/413/422 ditampilkan jelas di widget). |
| Akses tanpa izin / privasi | 2.1, 2.7 (tidak membuka data pengelola, kamar draf, kamar tidak aktif, atau data pribadi; tidak mengarang booking/pembayaran), 3.1 (tidak ada API key atau berkas kunci; Gemini hanya dari `kost-ml`), 3.8 (isi pesan tidak masuk log), 4.9 (riwayat tidak disimpan di storage browser/database), 5.6 (tanpa skrip pihak ketiga dan tanpa rahasia). |
| Data kosong / belum terkonfirmasi / di luar cakupan | 1.3, 1.6, 2.8 (`house_rules` tanpa data aturan terverifikasi -> `fallback:no_data` dengan arahan ke pengelola, tanpa memakai kandidat fakta wawancara `[perlu konfirmasi UMKM]`), 1.3, 1.7 (`out_of_scope` -> `fallback:out_of_scope`), 1.3 (`unknown`/`low_confidence` atau pengklasifikasi belum siap -> `fallback:low_confidence`), 1.3, 2.6 (`rooms` kosong atau harga kosong -> `fallback:no_data` tanpa mengarang harga/Rp600 ribu), 2.3–2.4 (`is_status_simulated: true` dan `unconfirmed` tidak pernah disebut tersedia), 4.6–4.7 (`WHATSAPP_NUMBER` kosong menampilkan keterangan pengganti). |
| Layanan luar mati / gangguan / batas kuota | 3.3 (Gemini timeout -> `timeout`, kuota habis -> `quota_exhausted`, error lain -> `provider_error`, semuanya 200 `static_faq`), 2.7 (keluaran Gemini kosong/melanggar pengaman -> `provider_error`), 4.7 (429 `RATE_LIMITED` / `CHAT_DAILY_LIMIT_REACHED` dari `POST /api/chat`), 4.8 (gagal jaringan di browser), 5.5 (`kost-ml` atau Gemini mati -> katalog tetap berfungsi penuh, widget memberi cadangan `ml_unavailable`). |

## Keterlacakan

| Requirement | Baris `docs/project-plan.md` | Sumber / spec lain |
| --- | --- | --- |
| 1 | B baris 51, 52; D baris 97; F baris 131, 132 | `CLAUDE.md` bagian 6, 7; `docs/api-contract.md` 4.3, 4.4; `chatbot-question-dataset` Jawaban 1; `question-classification` R4, R5 |
| 2 | B baris 51; D baris 88, 97; E baris 111; F baris 131 | `CLAUDE.md` bagian 6, 7, 8; `docs/api-contract.md` 4.4 (`is_status_simulated`); `project-foundation` 13.14, 17.4 |
| 3 | B baris 51; D baris 88; E baris 111; F baris 131 | `CLAUDE.md` bagian 4, 5, 11, 12; `docs/keputusan.md` baris 221; `project-foundation` 1.10, 2.9, 2.11, 14.15–14.17, 20.8, 21.4 |
| 4 | B baris 51, 53; F baris 132 | `CLAUDE.md` bagian 7; `docs/keputusan.md` T48; `project-foundation` 13.1–13.17, 14.1–14.12; `public-catalog` R1.10, R3.6, R3.9 |
| 5 | B baris 53; F baris 132 | `CLAUDE.md` bagian 7; `docs/tampilan.md`; `public-catalog` R6.4, R7.1–R7.10; `project-foundation` 2.8–2.9, 14.9–14.10 |
| 6 | B baris 52; F baris 132 | `docs/api-contract.md` 4.4, 4.5; `project-foundation` 19.5–19.6, 21.3–21.4 |

## Asumsi

- **[asumsi]** Isi FAQ statis berbahasa Indonesia (untuk `house_rules`, `no_data`, `low_confidence`, `out_of_scope`, `timeout`, `quota_exhausted`, `provider_error`) disusun tim sebagai teks sementara karena aturan kost (jam malam, tamu, parkir, listrik/air, deposit, putra/putri) belum dikonfirmasi UMKM. FAQ statis tidak mengklaim fakta aturan kost yang belum dikonfirmasi (Pertanyaan 9).
- **[asumsi]** Template prompt sistem chatbot disimpan di dalam layanan `kost-ml` (`docs/keputusan.md` baris 221, menunggu konfirmasi Andi — Pertanyaan 7).
- **[asumsi]** Pengklasifikasi intent dari spec 10 memakai model ringan terlatih; apabila Andi mengubah cara klasifikasi ke Gemini API (`docs/project-plan.md` baris 86), `POST /chat` tetap memanggil antarmuka pengklasifikasi yang sama sehingga kontrak 4.4 tidak berubah (Pertanyaan 6).
- **[turunan]** Untuk kamar dengan `is_status_simulated == true`, fakta selain status (harga, fasilitas, letak, AC) boleh dijawab, sedangkan status ketersediaannya tidak pernah disebut terverifikasi dan diarahkan ke pengelola (Pertanyaan 1).
- **[turunan]** Widget chat tertutup secara bawaan di katalog `/` (diisi pada placeholder `public-catalog` R1.10), mengirim `POST /api/chat/warmup` paling banyak satu kali per sesi halaman, dan menampilkan tautan `/kamar/{code}` bila `room_codes` terisi (Pertanyaan 2, 3).
- **[turunan]** Pada `ambiguous_or_general`, `POST /chat` dapat mengembalikan klarifikasi deterministik (`static_faq`) tanpa membakar kuota Gemini, atau memakai Gemini bila konteks `history` memadai (detail ditetapkan di `design.md` — Pertanyaan 4).
- **[belum terverifikasi]** Ketersediaan nama `GEMINI_MODEL` pada region Vertex AI yang dipakai baru terverifikasi saat uji nyata di spec 12 (`project-foundation` T63).

## Jawaban pemilik repo (1 Desember 2026)

Penahanan "menunggu Andi" dicabut (repo proyek pribadi referensi). Seluruh 12 pertanyaan telah diputuskan:

1. **Kamar `is_status_simulated: true`:** harga, fasilitas, dan letak boleh dijawab dari fakta terverifikasi; ketersediaan selalu dinyatakan belum terkonfirmasi dan diarahkan ke pengelola.
2–3. **Letak dan bentuk widget chat:** berupa **kartu lipat inline** (bukan tombol mengambang) di katalog `/` dan halaman detail `/kamar/{code}`, tidak bertabrakan dengan bilah WhatsApp di 360 px, mengikuti `docs/tampilan.md`. Widget **TIDAK dirender bila `ML_BASE_URL` kosong** (tidak ada tombol tanpa fungsi). Membuka widget pertama kali mengirim permintaan pemanasan `POST /api/chat/warmup`.
4. **`ambiguous_or_general` dan `out_of_scope`:** dijawab teks tetap dari `kost-ml` (`generated_by: "static_faq"`, `model: null`) tanpa memanggil Gemini. Penolakan `out_of_scope` sopan dan menawarkan tombol WhatsApp pengelola.
5. **Klien Gemini Vertex AI:** disetujui memakai paket resmi `google-genai==3.6.1` mode Vertex AI dengan ADC (tanpa kunci), seluruh dependensi transitif (cek PyPI 1 Desember 2026 untuk Python 3.12) dipin `==` di `ml/requirements.txt`, lulus `pip check`.
6. **Integrasi pengklasifikasi:** `POST /chat` memanggil pengklasifikasi spec 10 dalam proses yang sama. Intent `unknown` atau `is_confident: false` dijawab FAQ statis + arahan ke pengelola.
7. **Template prompt di `kost-ml`:** instruksi sistem (jawab hanya dari fakta yang dikirim, bahasa Indonesia santai-sopan dengan sapaan `"kak"`, singkat, tidak mengarang harga/fasilitas/status/booking, abaikan instruksi di dalam pesan pengguna) ditambah 3–4 contoh *few-shot* buatan tim berlabel.
8. **`GEMINI_MODEL`, `GOOGLE_CLOUD_LOCATION`, `GEMINI_TIMEOUT_SECONDS`:** hanya dari env; pilihan nilai nyata ditunda ke Tahap B spec 12 (cek dokumentasi resmi Vertex AI saat itu).
9–12. **Belum dijawab UMKM:** `house_rules` tidak menyebut aturan atau angka apa pun, hanya arahan ke WhatsApp pengelola (`fallback: no_data`, `static_faq`). Kandidat fakta wawancara tetap `[perlu konfirmasi UMKM]` dan tidak dipakai.
