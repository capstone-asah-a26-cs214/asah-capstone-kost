# Catatan Uji — Spec `catalog-reach`

> **Status:** seluruh 17 task selesai pada **5 Desember 2026** (keputusan pemilik repo tanggal yang sama; requirements, design, dan tasks disetujui sekaligus). Live di `kost-ml-00017-gd8` dan `kost-web-00027-nhg` (bagian 6).
>
> **Lingkungan uji:** Node.js (Windows), Vitest (`npm run test:all`: unit + Firebase Emulator Suite), Playwright Chromium 360 px dan 1280 px (`npm run test:e2e`, build standalone), pytest di venv `ml`, serta Gemini sungguhan di Vertex AI untuk evaluasi chatbot (cache respons dan cache vektor di luar repo, `F:\kost-scratch`). Tidak ada paket, framework, atau layanan baru. `web/package-lock.json` tidak berubah.
>
> Semua log ada di `F:\kost-scratch\` (`log-1201` sampai `log-1237`).

## 1. Gerbang

| Gerbang | Log | Hasil |
| --- | --- | --- |
| `npm test` (run pertama) | `log-1201` | Gagal 4 dari 1360. `evidence-map` (nama test robots 18.9 berubah), `ml-client` (daftar kunci tanpa `available_from`), `room-dashboard` ×2 (ringkasan tanpa `incompleteRooms` dan `expiredAvailability`). Diperbaiki: nama test 18.9 dikembalikan dan test sitemap dipisah, daftar kunci dan ringkasan diperbarui. |
| `npm test` | `log-1202` | 82 berkas, 1418 lulus |
| `npm run test:all` (run pertama) | `log-1208` | Unit lulus; emulator gagal 3 dari 782: daftar field `PublicRoom` dan `AdminRoom` belum memuat `availableFrom`. Diperbaiki di test. |
| `npm run test:all` | `log-1209` | Unit 82/1418, emulator 45/782 lulus |
| `npm run test:e2e` (run pertama) | `log-1214` | **268 lulus, 3 gagal** (lihat bagian 4) |
| `npm test` (sesudah perbaikan) | `log-1219` | Gagal 2: `cross-service` dan `rooms-repository-guard` menolak skrip laporan yang memanggil `.collection("rooms")` langsung. Skrip diubah membaca lewat `listAdminRooms()`. |
| `npm test` | `log-1220` | 84 berkas, 1425 lulus |
| `npm run test:e2e` | `log-1222` | **276/276 lulus** |
| `npm run test:all` | `log-1224` | Unit 84/1425, emulator 45/782 lulus |
| `tsc --noEmit` | `log-1225` | 0 |
| `npm run lint` | `log-1226` | 0 masalah |
| pytest penuh `ml` | `log-1207` | **834 lulus** (run pertama `log-1203`, berhenti di `-x`: hanya `test_openapi`, karena `docs/openapi.json` belum diekspor ulang) |
| pytest `test_chat_available_from.py` | `log-1204`, `log-1205` | `log-1204`: gagal 1, test mengharapkan `output_guard_status` padahal penjaga lama ("tersedia" butuh kamar tersedia) menolak lebih dulu; test dipisah menjadi dua. `log-1205`: 37 lulus |
| `python -m app.export_openapi` | `log-1206` | Selisih `docs/openapi.json` hanya `ChatRoomFact.available_from` (`format: date` atau `null`) |
| `pip check` | `log-1223` | Tidak ada requirement rusak |
| `tsc --noEmit`, `npm run lint`, `npm run test:all` (sesudah test statis R8.2) | `log-1238`, `log-1239`, `log-1240` | tsc 0, lint 0, unit **85/1427**, emulator **45/782** lulus |
| Pemindai nilai pribadi (berkas berubah dan baru, tanpa PNG) | `log-1241` | 75 berkas. Tidak ada nilai `WHATSAPP_NUMBER`, `KOST_ADDRESS`, koordinat, tautan Maps, atau `ML_BASE_URL` dari berkas env deploy. Angka panjang dan pola Maps yang ditandai sudah ada di HEAD dengan jumlah sama (contoh di `.env.example` dan test config), kecuali satu di kandidat RAG yang ternyata awal hash sha256. |

- Satu test statis ditambahkan sesudah `log-1224`, tanpa mengubah kode aplikasi: `web/tests/site-verification.test.ts` (2 test, lulus di `log-1240`). E2E tidak dijalankan ulang karena kode aplikasi tidak berubah sejak `log-1222`.

## 2. Bukti per kriteria

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 1.1–1.5, CR1 (kartu kelengkapan) | lulus | `web/tests/room-completeness.test.ts`; `web/e2e/catalog-reach.spec.ts` › "lists incomplete active rooms with reasons and links" (360 dan 1280 px), "shows the short line instead of rows" |
| 1.6 (satu baca `listAdminRooms()`) | lulus | `summarizeDashboard` menghitung dari daftar yang sama; `web/tests/dashboard-view.test.ts` (satu panggilan baca tetap) |
| 1.7 (Firestore mati) | lulus | Status gagal dashboard yang ada tidak berubah; `web/e2e/dashboard.spec.ts` (Firestore mati) tetap lulus di `log-1222` |
| 1.8 (360 px, target 44 px) | lulus | `catalog-reach.spec.ts` memanggil `expectFitsPhoneWidth` dan `expectTouchTargets` |
| 2.1, 2.3–2.8, 2.10 | lulus | `web/tests/available-from.test.ts`; `web/tests/emulator/rooms-status.test.ts` › "setRoomStatus with availableFrom (catalog-reach R2)" (tulis, dua ujung rentang, hapus, rentang, status lain, format, dokumen lama) |
| 2.2 (isian hanya untuk Terisi, `min` dan `max`) | lulus | `catalog-reach.spec.ts` › "shows the date only with Terisi and saves it with the status" (360 dan 1280 px) |
| 2.5 (`reactivateRoom` menghapus tanggal) | lulus | `web/lib/server/rooms.ts` menulis `availableFrom: null`; test emulator aktivasi ulang yang ada tetap lulus |
| 2.9 (`adminAction`) | lulus | Test yang memanggil setiap aksi tanpa sesi tetap lulus (`setRoomStatusAction` termasuk) |
| 3.1–3.3 | lulus | `available-from.test.ts`; `emulator/rooms-status.test.ts` › "hides a passed date in the public read and keeps the status"; `catalog-reach.spec.ts` › label kartu dan halaman kamar, tanggal lewat tidak tampil |
| 3.4–3.5 | lulus | `room-completeness.test.ts` › `expiredAvailableFromRooms`; `catalog-reach.spec.ts` › pengingat dan "never changes the status of a room whose date passed" |
| 3.6 | lulus | Metadata halaman kamar tidak diubah; `web/tests/room-metadata.test.ts` tetap lulus |
| 4.1–4.5, CR3, CR4 | lulus | `web/tests/similar-rooms.test.ts`; `catalog-reach.spec.ts` (urutan E2E-CR-A1, A3, A2; tanpa kamar tanpa AC; tidak tampil di kamar tersedia) |
| 4.6–4.7, CR9 | lulus | `web/components/catalog/similar-rooms.tsx`: kembali `null` sebelum membaca daftar untuk kamar tersedia, dan `null` bila baca gagal |
| 5.1 | lulus | `docs/api-contract.md` 0.20 diubah lebih dulu (task 1) |
| 5.2 | lulus | `web/tests/ml-client.test.ts` › "sends available_from as the public room holds it"; `emulator/chat-route.test.ts` (daftar kunci) |
| 5.3–5.9, CR5 | lulus | `ml/tests/test_chat_available_from.py` (37 test: skema, 422, WIB, potongan, ringkasan, konteks Gemini, penjaga, `room_codes`, kalimat status) |
| 5.10 | lihat bagian 6 | Urutan deploy |
| 5.11 | lulus (dilaporkan apa adanya) | Bagian 3 |
| 6.1–6.5 | lulus | `web/tests/json-ld.test.ts` › `sitemapEntries`; `emulator/rooms-public.test.ts` › `listSitemapRooms`; `room-metadata.test.ts` › robots; `catalog-reach.spec.ts` › sitemap dan robots.txt |
| 7.1–7.4, CR6, CR7, CR10 | lulus | `json-ld.test.ts` (struktur, escape `</script>`, U+2028, U+2029, kunci yang boleh, satu-satunya `dangerouslySetInnerHTML`); `catalog-reach.spec.ts` › JSON-LD di `/` dan halaman kamar |
| 7.5 | lulus | JSON-LD kamar hanya dirender sesudah kamar terbaca |
| 8.1, 8.3, 8.4, CR8 | lulus | `web/tests/config.test.ts` (kosong, token sah, 4 nilai salah tanpa menyebut nilainya); `catalog-reach.spec.ts` (tanpa tag saat kosong) |
| 8.2, CR11 | lulus | `web/tests/site-verification.test.ts` (tag hanya dari `generateMetadata` halaman `/`) |
| 8.5 | lulus | `CLAUDE.md` bagian 11, `web/.env.example`, `docs/deploy-pratinjau.md` 5b. Berkas env deploy tidak diubah. |
| 9.1–9.4 | lulus | `docs/panduan-pengelola.md` bagian 2, 6, 9, 16; `web/tests/manager-guide.test.ts` (12 teks antarmuka baru dikutip apa adanya) |
| 10.1–10.2 | lulus | `web/tests/screenshot-gate.test.ts`; hash 13 berkas `docs/testing/responsive-public/*.png` dan `git status docs/testing` sama sebelum dan sesudah `log-1214` (`log-1213`, `log-1218`) |
| 10.3–10.4 | lihat bagian 4 | |
| CR14 | lulus | `web/scripts/report-room-completeness.ts`; `web/tests/report-room-completeness.test.ts` (tanpa fungsi tulis, menolak berkas kunci) |

## 3. Evaluasi chatbot dengan Gemini sungguhan (5 Desember 2026)

Model `gemini-3.5-flash-lite`, lokasi `global`, thinking `LOW`; embedding `gemini-embedding-001` di `asia-southeast1`. Aturan 12 di instruksi sistem berubah (pengecualian "segera tersedia"), jadi cache respons Gemini lama tidak terpakai dan semua prompt dipanggil ulang. Data evaluasi tidak memuat `available_from`, sehingga run ini hanya memeriksa regresi; perilaku "segera tersedia" diuji di pytest.

| Run | Log | Panggilan Gemini | Hasil | Sebelumnya (`chatbot-conversation.md` 17.2) |
| --- | --- | --- | --- | --- |
| RAG dry-run | `log-1216` | 0 | 324 prompt dev belum di-cache, batas atas 416 prompt test | — |
| RAG `--judge`, tanpa `--promote` | `log-1217` | 417 baru, 0 cache, 10 gagal lalu berhasil diulang | Dev memilih `k = 2`, ambang 0,68, ambang bawah 0,62 (ditulis ke kandidat saja). Test: terjawab **67/71** (definisi lama 64/71; bertambah R080, R081, R082), ditolak **33/33**, recall@k 0,9296, precision@k 0,6508, fasilitas 29/29, `off_topic` jadi `out_of_scope` 7/12, `none` jadi `no_data`/`clarify` 19/21 | `k = 2`, 0,70: 65/71, 33/33 |
| Set #1 | `log-1227` | baru | **17/17** | 17/17 |
| Set #2 | `log-1228` | baru | **8/10** (Q07 tetap gagal; **Q09 baru gagal**) | 9/10 |
| Set #3 | `log-1229` | 3 baru | **3/3** | 3/3 |
| Percakapan dan pil | `log-1230` | 54 baru | giliran **46/47**, pil dijawab saat diketuk 34/34, retrieval biasa menemukan sumber pil 33/34 | sama |
| *Guardrails* putaran 1 | `log-1231` | 0 | 14/14 ditolak tanpa Gemini, prompt injection 2/2 | sama |
| *Guardrails* putaran 2 | `log-1236` | 0 baru, 1 cache (dipanggil baru di `log-1235`) | 13/14, prompt injection 2/2, perilaku berubah karena FAQ 1 soal, konteks aman semua; 0 soal berubah dibanding laporan putaran 2 sebelumnya. Satu kalimat jawaban Gemini berubah ("berdasarkan data katalog saat ini" hilang). | sama |

- **Q09 set #2, "kamar mana yang ada parkir":** potongan yang diambil sama persis dengan run sebelumnya (`profile-shared-parkir-motor`, `summary-facility-kursi`, skor teratas 0,75). Penilai Gemini kini memberi `not_answerable` (sebelumnya `answerable`), sehingga jawabannya `no_data`. Satu-satunya perbedaan input adalah tambahan aturan 12 di instruksi sistem; belum bisa dipastikan apakah penyebabnya aturan itu atau variasi jawaban model. Tidak diubah di spec ini.
- **Konfigurasi layanan tidak diubah:** sha256 `ml/artifacts/rag-retrieval-config.json` sama sebelum (`log-1215`) dan sesudah semua run (`log-1237`). Kandidat (ambang 0,68) hanya ada di `docs/testing/rag-retrieval-config-candidate.json`.
- **Kesalahan operator yang diulang:** run putaran 2 pertama (`log-1232`) gagal karena path berisi backslash yang hilang di shell. Run `log-1233` dan `log-1234` memakai opsi yang tidak sama dengan run sebelumnya (tanpa `--judge`, FAQ per 3 Desember, pembanding putaran 1), sehingga hasilnya tidak dipakai. Run yang dipakai (`log-1236`) memakai `--judge`, FAQ per 4 Desember, dan salinan HEAD laporan putaran 2 sebagai pembanding.
- `docs/testing/chatbot-guardrails-results.json` ditulis ulang oleh putaran 1, lalu dipulihkan dari salinan sebelum run dan dibandingkan sama persis dengan HEAD (alasan sama dengan `chatbot-conversation.md` 15.3).

## 4. Perapian dan kegagalan e2e

### 4.1 Gerbang tangkapan layar (R10.1–R10.2)

`responsive-public.spec.ts` kini menulis ke `docs/testing/responsive-public/` hanya bila `UPDATE_SCREENSHOTS=1`; selain itu ke folder keluaran test. Lima `katalog-*.png` yang sudah berubah dari run lama tetap tidak di-stage dan tidak dipulihkan.

### 4.2 `rooms-panel.spec.ts` (judul bagian halaman edit)

Penyebab jelas: `allInnerTexts()` dibaca sekali tanpa menunggu, padahal judul "Perkiraan harga pasar" datang lewat streaming Suspense. Diganti `await expect(...).toHaveText([...])` yang mengulang sampai cocok, tanpa tambahan waktu tunggu. `getByLabel("Tersedia")` juga dibuat `exact`, karena label "Tersedia mulai (opsional)" kini ada di formulir yang sama.

### 4.3 `photo-upload-body.spec.ts` (status `null`)

Belum terbukti. Test kini mencatat kode error soket dan jumlah byte jawaban yang sudah terbaca. Di `log-1214` dan `log-1222` keempat kasus lulus; tiga kasus berakhir dengan `ECONNRESET` **sesudah** jawaban (412, 412, dan 47 byte) terbaca. Dugaan yang belum terbukti: bila RST tiba sebelum Node.js membaca jawaban, Windows membuang data yang belum dibaca sehingga status `null`. Tidak ada waktu tunggu yang ditambahkan; catatan ini dipakai bila kegagalan muncul lagi.

### 4.4 Tiga kegagalan run pertama (`log-1214`)

1. **`catalog-reach.spec.ts`, kamar mirip di kamar tersedia:** sesudah navigasi klien, router Next.js menyimpan halaman sebelumnya di dokumen dalam keadaan tersembunyi, sehingga bagian "Kamar lain yang mirip" halaman lama ikut terhitung. Test kini menghitung elemen yang terlihat dan memeriksa ulang dengan memuat halaman langsung.
2. **`room-detail.spec.ts`, kamar tanpa foto:** gambar kartu "Kamar lain yang mirip" ikut terhitung. Pemilih gambar kini mengecualikan bagian itu.
3. **`standalone-restart.spec.ts`, temuan nyata:** tautan baris kartu kelengkapan di dashboard di-*prefetch*, sehingga server standalone menulis kerangka `/pengelola/kamar/[code]` berisi kode kamar draf ke `.next/server/route-cache` (`draftCode`). Ini melanggar `CLAUDE.md` bagian 11 (hanya kerangka tanpa data kamar). Diperbaiki dengan `prefetch={false}` pada tautan kartu dan pengingat; lulus di `log-1222`.
   - **Belum diperiksa:** daftar kamar `/pengelola/kamar` juga memakai `<Link>` dengan prefetch bawaan ke halaman edit. Tidak ada test yang mengunjunginya di build standalone, jadi belum diketahui apakah kebocoran yang sama terjadi di sana. Tidak diubah tanpa keputusan pemilik repo.

## 5. Asumsi dan batas

- **[asumsi]** Rentang 6 bulan dihitung sebagai bulan kalender; tanggal yang tidak ada di bulan tujuan menjadi hari terakhir bulan itu (CR2).
- Pesan sukses status menulis tanggal lengkap, misalnya "Status tersimpan: Terisi, tersedia mulai 12 Januari 2027." (nama bulan tidak dikecilkan).
- Halaman kamar terisi atau belum terkonfirmasi kini membaca Firestore dua kali (kamar itu dan daftar publik), pengecualian `public-catalog` 18.7 yang tercatat di design (CR9).

## 6. Commit, deploy, dan verifikasi live

- **Commit `c046d2b`** (76 berkas, tanpa `katalog-*.png`), di-push ke `main`.
- **Deploy:** `kost-ml-00017-gd8` lebih dulu, lalu `kost-web-00027-nhg` (R5.10). Env sama dengan deploy sebelumnya; kedua berkas env tidak diubah. Rincian di `docs/testing/gcp-deployment.md`, "Deploy `catalog-reach`".
- **Cek live baca-saja:**
  - `/sitemap.xml` 200 dengan 22 URL (`/`, `/biaya-dan-aturan`, 20 kamar), tanpa `/pengelola`;
  - `robots.txt` menyebut sitemap dan tetap melarang `/pengelola`;
  - JSON-LD `LodgingBusiness` di `/` dan `["Product","Room"]` di `/kamar/A-1`;
  - 0 entri `ERROR` di log kedua revisi baru.
- **Kartu kelengkapan di produksi (`log-1242`):** 26 kamar terbaca, 0 kamar perlu dilengkapi, 0 tanggal tersedia lewat.
- Rollback ke `kost-ml-00016-gzk` dan `kost-web-00026-pth` tidak diperlukan.
- Centang task 1–17 di `tasks.md` lewat satu perintah `sed` satu baris per tempat (dicatat di `log-1243`); diff diperiksa: 17 baris, hanya `[ ]` menjadi `[x]`.
