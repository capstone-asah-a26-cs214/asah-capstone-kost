# Design — owner-insights

> **Status:** disetujui pemilik repo sekaligus dengan requirements dan tasks, 8 Desember 2026. Kontrak: `docs/api-contract.md` 0.22.

## 1. Komponen yang disentuh

| Bagian | Berkas | Isi |
| --- | --- | --- |
| `kost-ml` retrieval | `ml/app/services/retrieval.py` | `RetrievalResult.nearest: Hit \| None = None`, diisi `search()` dengan potongan teratas apa pun skornya. `rank()`, `scored()`, dan `hits_from_index()` tetap mengembalikan bentuk lama (dipakai `pipelines.rag_evaluation`). |
| `kost-ml` topik | `ml/app/services/chat_nearest_topic.py` (baru) | `NearestTopic` (19 nilai), `topic_for_chunk`, `topic_for_pill`, `nearest_topic_for`. |
| `kost-ml` skema | `ml/app/schemas/chat.py` | `ChatResponse.nearest_topic` (bawaan `None`) dan `source_ids` (bawaan `[]`, paling banyak 10). |
| `kost-ml` router | `ml/app/routers/chat.py` | Helper `reply()` menambah kedua field menurut tahap (`early`, `guard`, `shared`, `plan`) dan menulis `nearest_topic=` di akhir log `chat_answer`. |
| `kost-web` klien | `web/lib/server/ml-client.ts` | `nearest_topic` dan `source_ids` dibaca longgar (`z.unknown().optional()`), dinormalisasi; masuk `MlChatMeta` (`nearestTopic`, `sourceIds`). Tidak masuk `ChatReply` (browser). |
| `kost-web` topik | `web/lib/chat-topics.ts` (baru, murni) | `NEAREST_TOPICS`, `normalizeNearestTopic`, `nearestTopicLabel`, `REPLY_TYPE_LABELS`, `ANSWER_PATH_LABELS`. |
| `kost-web` penyamar | `web/lib/chat-answer-redact.ts` (baru, murni) | `redactChatAnswer(text, address)`, `MAX_CHAT_ANSWER_LENGTH = 2000`. |
| `kost-web` repositori | `web/lib/server/chat-events.ts` | Field `nearestTopic`; pembaca `listChatEventsForDays(start, end)`. |
| | `web/lib/server/chat-answers.ts` (baru) | `CHAT_ANSWERS_COLLECTION`, `chatAnswerSourceIds`, `recordChatAnswerSafe`, `listRecentChatAnswers(limit)`. |
| | `web/lib/server/kost-profile.ts`, `web/lib/schemas/kost-profile.ts`, `web/components/panel/kost-profile-form.tsx` | Field opsional `officialDataFrom`. |
| `kost-web` route | `web/app/api/chat/route.ts` | Setelah `withLocation`: `recordChatEventSafe` (+`nearestTopic`) lalu `recordChatAnswerSafe`. |
| | `web/app/pengelola/(panel)/indikator/unduh/route.ts`, `web/lib/indicators-csv.ts` | Kolom `masa_uji_coba`. |
| `kost-web` logika murni | `web/lib/owner-summary.ts` (baru) | `parseSummaryMonth`, `computeOwnerSummary`, `trialStatusForMonth`. |
| | `web/lib/business-indicators.ts` | Ekspor `roomStateOn` dan `vacantSinceOn` (logika putar ulang event yang sudah ada, tanpa ubah perilaku `computeOccupancyIndicators`); `summarizeUnansweredTopics`; teks privasi chatbot diperbarui. |
| `kost-web` halaman | `web/app/pengelola/(panel)/ringkasan/page.tsx`, `web/app/pengelola/(panel)/chatbot/page.tsx` | `<Suspense><AdminGate>`; tanpa `use cache`. |
| `kost-web` tampilan | `web/components/owner-summary/owner-summary-view.tsx`, `web/components/chat-answers/chat-answers-view.tsx`, `web/components/indicators/indicators-view.tsx`, `web/components/dashboard/dashboard-view.tsx`, `web/components/panel/panel-header.tsx` | Tampilan baru, tabel topik, dan tautan. |
| Skrip baca-saja | `web/scripts/inspect-chat-log.ts` + `npm run inspect-chat-log` | Membaca N dokumen terbaru `chatAnswers` dan `chatEvents` untuk verifikasi live; tidak menulis. |

`web` dan `ml` tetap tidak saling mengimpor. `ml` tetap tidak menyentuh database.

## 2. Model data

`siteSettings/kostProfile` (ditambah):

| Field | Tipe | Arti |
| --- | --- | --- |
| `officialDataFrom` | string `YYYY-MM-DD` atau `null` | Tanggal mulai data resmi (WIB). Dokumen lama tanpa field ini dibaca `null`. |

`chatEvents/{auto}` (ditambah): `nearestTopic` (string dari daftar tertutup atau `null`). Event lama dibaca `null`.

`chatAnswers/{auto}` (baru, rules tolak-semua):

| Field | Tipe | Arti |
| --- | --- | --- |
| `text` | string | Teks jawaban yang sudah disamarkan, paling banyak 2.000 karakter. |
| `replyType` | string atau `null` | `reply_type` jawaban (daftar tertutup kontrak 2.2). |
| `answerPath` | string atau `null` | `retrieval`, `keyword`, `computed`, `fallback`. |
| `sourceIds` | array string | Paling banyak 10. `faq:{id dokumen}`, kode kamar, `profile-{id}`, `summary-{id}`. |
| `day` | string | Tanggal WIB `YYYY-MM-DD`. |
| `createdAt` | Timestamp | Waktu server. |
| `expiresAt` | Timestamp | `createdAt` + 90 hari (dihitung dari jam proses saat menulis). Kebijakan TTL Firestore menghapus dokumen sesudahnya; penghapusan TTL bisa terlambat sampai sekitar satu hari menurut dokumentasi Firestore. |

Daftar `nearest_topic` (sama di `ml` dan `web`): `faq:jenis_kost`, `faq:sekamar_berdua`, `faq:jam_malam`, `faq:tamu`, `faq:merokok`, `faq:hewan`, `faq:survei`, `faq:akses`, `faq:pembayaran`, `faq:jaminan`, `faq:fasilitas`, `faq:keamanan`, `faq:layanan`, `faq:listrik`, `faq:lainnya`, `shared_facility`, `room`, `location`, `other`.

## 3. Penentuan topik terdekat di `kost-ml`

Urutan di `nearest_topic_for(request, response, retrieval, stage, computed, keyword)`:

1. `stage == "early"` (injeksi, obrolan ringan): `None`.
2. `response.reply_type == "location"`: `location`.
3. `stage == "guard"`: `no_data` (kode kamar tidak dikenal) menjadi `room`; penjaga lain (`out_of_scope`, `handoff`) `None`.
4. `stage == "shared"` (langkah 4e): `shared_facility`.
5. Jalur hitung kamar: `room`.
6. Jalur kata kunci FAQ: `faq:{topik}` dari `match_faq_by_keyword`.
7. Dari `RetrievalResult`: pil memakai `pill_key` (`faq:{t}` tetap, `shared:*` → `shared_facility`, `nearest_campus` → `location`, `gender` → `other`, sisanya → `room`); `topic_set == "rules"` → `other`; ada hit → potongan pertama; tidak ada hit tetapi `nearest` ada → potongan itu; selain itu `None`.

Potongan → topik: `faq` → `faq:{request.faq[NN-1].topic}`; `room`, `room_summary` → `room`; `profile:location`, `profile:nearest_campus` → `location`; `profile:shared-*` → `shared_facility`; `profile:gender` → `other`.

`source_ids` hanya diisi pada jalur Gemini (tahap `plan` yang tidak `immediate`): id potongan konteks yang dipakai (`plan.retrieval_used` atau hasil pencarian), unik, paling banyak 10, memakai `chunk_log_id` yang sudah ada.

Topik dihitung dari data yang sudah ada di proses; tidak ada panggilan embedding atau Gemini tambahan.

## 4. Ringkasan bulanan

- `parseSummaryMonth(raw, now)`: `YYYY-MM` sah dan tidak sesudah bulan berjalan WIB; selain itu bulan berjalan dengan `invalidRequested: true`.
- Hari acuan: hari terakhir bulan, atau hari ini untuk bulan berjalan.
- Status akhir bulan: per kamar asli (`isRealRoom`), event non-simulasi diurutkan, `roomStateOn(room, events, day)` memutar ulang event sampai hari acuan dari keadaan awal `inferInitialStateBeforeEvents`; kamar dihitung bila catatan pertamanya tidak sesudah hari acuan dan keadaannya aktif dan terverifikasi.
- Masuk/keluar: event `status` non-simulasi kamar asli di bulan itu; masuk bila `shownStatus(to) === "occupied"` dan `shownStatus(from) !== "occupied"`; keluar sebaliknya. Dihitung per kejadian.
- Paling lama kosong: kamar yang tersedia pada hari acuan; `vacantSinceOn` mencari awal deret tersedia terakhir sampai hari acuan (atau catatan pertama); urut lama kosong lalu kode; maksimal 3.
- Kunjungan dan klik: `listAllVisitDays()` dan `listAllWhatsappClickDays()` disaring `day` di bulan itu, dijumlah dengan `summarizeTrafficWindow`.
- Chatbot: `listChatEventsForDays(awal, akhir)` (range satu field `day`), dikelompokkan per `replyType` dengan label Indonesia.
- Masa uji coba: `trialStatusForMonth(month, officialDataFrom)` → `unset`, `trial` (akhir bulan sebelum tanggal), `partial` (tanggal di dalam bulan, bukan tanggal 1), `official`.
- Tampilan: kartu angka besar (`text-4xl`, cetak lebih kecil), kalimat sederhana, satu kolom di HP, dua kolom di layar lebar dan cetak. `PrintButton` dari `components/promotion/print-button.tsx`. Kepala panel sudah `print:hidden`; navigasi bulan dan tombol cetak diberi `print:hidden`.
- Status: `Suspense` fallback "Memuat ringkasan…", kosong per bagian, gagal (Firestore) dengan tautan muat ulang.

## 5. Topik belum terjawab di indikator

`summarizeUnansweredTopics(records)`: hanya event dengan `replyType` `no_data`, `handoff`, atau `answer` dengan `partial === true`. Baris per `nearestTopic` (normalisasi; `null` → "Tidak tercatat"), kolom tiga jumlah dan total, urut total menurun lalu label. Data dari `listChatEventsWindow` yang sudah dibaca halaman.

## 6. Riwayat jawaban

- `redactChatAnswer`: (1) alamat dari konfigurasi: dicocokkan tanpa beda huruf besar dan dengan spasi apa pun di antara kata, diganti `[alamat]`; alamat kosong dilewati; (2) URL `http(s)://` yang memuat `maps`, `goo.gl`, `g.page`, atau `wa.me`, serta tautan tanpa skema `wa.me/...`, `goo.gl/...`, `maps.app.goo.gl/...`, `g.page/...`, dan `maps.google.*/...` → `[disamarkan]` (tanda baca kalimat di ujung tautan tidak ikut disamarkan); (3) email → `[disamarkan]`; (4) deret digit dengan pemisah spasi, titik, atau strip yang memuat paling sedikit 9 digit, boleh diawali `+` → `[disamarkan]`; (5) potong 2.000 code point dengan `…`. Harga seperti `Rp700.000` (6 digit) tidak tersentuh.
- `recordChatAnswerSafe`: dipanggil di route setelah `recordChatEventSafe`, dalam `try/catch`, log hanya "Chat answer not recorded.".
- `/pengelola/chatbot`: `listRecentChatAnswers(50)` = `orderBy("createdAt", "desc").limit(50)` (indeks satu field otomatis). Kartu per jawaban: tanggal-jam WIB, label jenis, label jalur, sumber (`font-mono`, kecil), teks `whitespace-pre-wrap break-words`.

## 7. Penanganan error dan jalur cadangan

| Keadaan | Perilaku |
| --- | --- |
| `kost-ml` mati | Pengunjung mendapat jawaban cadangan seperti sebelumnya; `chatEvents.nearestTopic = null`; `chatAnswers` menyimpan teks cadangan dengan `answerPath: "fallback"`, `sourceIds: []`. |
| `kost-ml` sebelum 0.22 | Field tidak ada → `null` dan `[]`. Nilai `nearest_topic` asing → `null`; `source_ids` bukan array string → `[]`. |
| Firestore mati saat tulis | Jawaban tetap 200; log tanpa teks. |
| Firestore mati saat baca halaman | Pesan gagal + tautan muat ulang. |
| Firebase Auth mati | `AdminGate` menampilkan "Sesi belum bisa diperiksa". |
| `bulan` salah | Bulan berjalan + keterangan. |

## 8. Strategi uji

- `ml` pytest: `tests/test_chat_nearest_topic.py` (setiap tahap dan pemetaan, di bawah ambang, pil, kata kunci, hitung kamar, `source_ids` paling banyak 10, log diakhiri `nearest_topic=`); `RESPONSE_KEYS` diperbarui; `tests/test_retrieval.py` untuk `nearest`; `docs/openapi.json` diekspor ulang.
- `web` unit: `chat-topics`, `chat-answer-redact` (nomor palsu, email palsu, alamat palsu dari test, tautan palsu, harga tetap utuh, batas panjang), `owner-summary` (bulan tidak sah, masuk/keluar, akhir bulan lampau, simulasi dikeluarkan, tanpa "Rp", masa uji coba), `summarizeUnansweredTopics`, `ml-client` (respons lama/baru/asing), `kost-profile` (field opsional), CSV kolom `masa_uji_coba`, `dashboard-view` (urutan tautan), `cross-service` (konstanta koleksi).
- `web` emulator: `chat-route` (`chatAnswers` tersimpan tersamar, tanpa pertanyaan; tidak ada tulis pada 4xx; `nearestTopic`), `security-rules` (`chatAnswers`), `kost-profile`, `indicators-download`, `panel-actions`.
- `web` e2e `owner-insights.spec.ts`: ringkasan dan riwayat chatbot pada 360 px dan 1280 px (muat pas lebar, target sentuh), tanpa sesi 307, kosong, Firestore mati, `bulan` salah, pratinjau cetak (`emulateMedia print`, elemen tersembunyi, tinggi isi muat satu A4), tabel topik di indikator, `chatEvents` dan `chatAnswers` dari widget.
- Percobaan negatif: penyamar dimatikan sementara (salinan di scratch) harus membuat test redaksi gagal; penjaga `nearest_topic` di `ml-client` dilonggarkan harus membuat test gagal; dikembalikan dan dicek sama persis.

## 9. Deploy

`kost-web` dulu (B7), lalu `kost-ml` (B4), env sama, masing-masing setelah `predeploy-check.ps1` lulus. Rollback disetujui: `kost-ml-00018-hvg` lalu `kost-web-00028-ktd`. TTL `chatAnswers.expiresAt`: perintah ditampilkan, berhenti, dijalankan hanya setelah "lanjut".

## 10. Asumsi

- **Asumsi:** "kamar masuk/keluar" dihitung dari perubahan status di panel, bukan dari data penghuni; bisa berbeda dari kejadian sebenarnya bila status tidak diperbarui tepat waktu. Ditulis di layar.
- **Asumsi:** 90 hari dihitung dari jam proses `kost-web`, bukan waktu server Firestore; selisihnya detik.
