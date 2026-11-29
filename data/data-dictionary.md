# Kamus data

Setiap berkas data di `data/` dicatat di sini: sumber, lisensi, tanggal dibuat atau diunduh, dan arti tiap kolom (`CLAUDE.md` bagian 8). Data simulasi disimpan di `data/simulated`, diberi label di dalam berkas dan di tampilan, dan tidak dilaporkan sebagai data usaha.

## `data/simulated/sample-room.json`

| Hal | Isi |
| --- | --- |
| Jenis | **Data simulasi.** Bukan data Kost Umik Susi. |
| Sumber | Dibuat tim di repo ini pada 19 November 2026 untuk uji nyata pratinjau tautan (task 21 dan 23, spec `project-foundation`, requirement 22.9). |
| Lisensi | Tidak berlaku; tidak diambil dari pihak lain. |
| Dipakai oleh | `web/scripts/seed-sample-room.ts` (`npm run seed-sample-room`). |
| Foto | Path foto diberikan saat skrip dijalankan; foto hanya yang diizinkan pemilik repo (Q5). Skrip membuang EXIF dan lokasi GPS dan tidak mengunggah berkas asli. Untuk task 23 dipakai gambar buatan `data/simulated/foto-contoh.jpg` (lihat di bawah). |

Kolom:

| Kolom | Tipe | Arti |
| --- | --- | --- |
| `label` | teks | Label simulasi. Skrip berhenti bila tidak diawali "DATA SIMULASI". |
| `createdOn` | tanggal (YYYY-MM-DD) | Tanggal berkas dibuat. |
| `room.code` | teks | Kode kamar contoh: `CONTOH-01`. |
| `room.name` | teks atau null | Nama kamar; tidak diisi. |
| `room.roomType` | teks | Tipe kamar: "Standar". Dipilih tim untuk uji **[asumsi, bukan fakta UMKM]**. |
| `room.monthlyPrice` | bilangan bulat rupiah | 750000. Ditetapkan pemilik repo sebagai data simulasi, bukan tarif Kost Umik Susi. |
| `room.facilities` | daftar kunci fasilitas baku | `bed`, `wardrobe`, `desk`, yang tampil sebagai "Kasur", "Lemari", "Meja belajar". Dipilih tim untuk uji **[asumsi, bukan fakta UMKM]**. Sejak 23 November 2026 berupa kunci dari daftar baku `web/lib/schemas/facilities.ts`, bukan teks bebas (spec `room-management`). |
| `room.otherFacilities` | daftar teks | Kosong. Fasilitas di luar daftar baku, tanpa "AC" (AC ada di `room.hasAc`). |
| `room.houseLocation` | `front` atau `back` | `front` (rumah depan). Dipilih tim untuk uji **[asumsi, bukan fakta UMKM]**. |
| `room.hasAc` | boolean | `false`. Dipilih tim untuk uji **[asumsi, bukan fakta UMKM]**. |
| `room.dataSource` | `simulated` | Sumber data kamar. Menjadi penanda "Data simulasi" di halaman dan pratinjau (7.5, 18.4). |
| `room.statusSource` | `simulated` | Sumber status hunian. Menjadi penanda "Status hunian simulasi.". |
| `photo.altText` | teks | Teks alternatif foto contoh. |

Status hunian tidak ada di berkas: kamar baru selalu "belum terkonfirmasi" (`unconfirmed`), dan kamar ditandai `verified` oleh skrip setelah fotonya tersimpan.

## `data/simulated/foto-contoh.jpg`

| Hal | Isi |
| --- | --- |
| Jenis | **Gambar buatan untuk data simulasi.** Bukan foto kamar Kost Umik Susi. |
| Sumber | Dibuat di repo ini pada 19 November 2026 dengan `sharp` dari SVG (Q5, task 23; keputusan pemilik repo). Isi SVG dan perintahnya ada di `docs/testing/project-foundation.md`, bagian task 23. |
| Lisensi | Tidak berlaku; buatan sendiri. |
| Isi | JPEG 1600 × 1200, latar abu-abu muda polos, tulisan "FOTO CONTOH" dan "Bukan foto kamar asli - data simulasi". Tanpa orang, tempat, atau data pribadi. |
| Dipakai oleh | `npm run seed-sample-room -- --photo ..\data\simulated\foto-contoh.jpg` di task 23; diperiksa lolos `processPhoto` oleh `web/tests/sample-room.test.ts`. |

## Dataset pertanyaan chatbot

| Hal | Isi |
| --- | --- |
| Jenis & pengungkapan sumber | **Pertanyaan buatan tim (`team_authored` dan `interview_informed` / simulasi).** Pertanyaan di `data/simulated/chatbot-questions/questions.csv` **disusun dengan bantuan asisten AI lalu ditinjau pemilik repo, bukan dikumpulkan dari calon penghuni** dan bukan rekaman chat WhatsApp nyata Kost Umik Susi (spec `chatbot-question-dataset`, Jawaban 5). Baris `interview_informed` ditulis tim berdasarkan topik yang disebut pengelola pada ringkasan wawancara `docs/wawancara/2026-11-24-pengelola.md`, tanpa menyebut angka belum pasti dari wawancara. |
| Lokasi sumber | 1. `data/simulated/chatbot-questions/questions.csv` — khusus pertanyaan buatan tim (`source_type = team_authored` atau `interview_informed`).<br>2. `data/clean/chatbot-questions/questions.csv` — opsional (saat ini baru `.gitkeep`); khusus pertanyaan nyata berizin pengelola yang sudah ditulis ulang tanpa identitas (`source_type = real_anonymized`). Pipeline menggabungkan keduanya dan menolak ketidakcocokan folder terhadap `source_type`. |
| Berkas turunan & tinjauan | `data/simulated/chatbot-questions/train.csv`, `test.csv`, `split-summary.json` (hasil pipeline `split`, tetap di folder `simulated` selama ada baris `team_authored`/`interview_informed`), serta 7 berkas tinjauan pemilik repo di `data/simulated/chatbot-questions/review/<intent>.md`. |
| Lisensi / izin | Buatan sendiri di repo ini; tidak diambil atau di-scrape dari pihak lain maupun platform properti yang dikecualikan (`CLAUDE.md` bagian 6, 8, 10). Pertanyaan nyata (jika kelak ditambahkan ke `data/clean/chatbot-questions/`) hanya boleh masuk dengan izin eksplisit pengelola dan anonimisasi penuh. |
| Tanggal dibuat / diperbarui | 25 November 2026; direvisi 27 November 2026 (+20 baris `interview_informed`), 28 November 2026 (pra-tinjauan audit struktur grup & +12 baris `team_authored`), dan 29 November 2026 (pengembalian seluruh baris ke `pending`, +7 baris `interview_informed` `Q243`–`Q249`, dan perluasan penjaga angka wawancara Q12 sebelum sesi tinjauan pemilik repo pada task 8). |
| Format berkas | CSV berenkode UTF-8 tanpa BOM, pemisah koma (`,`), header eksplisit 8 kolom, akhiran baris LF (`\n`, dijaga `.gitattributes`). |
| Kebersihan data | Bebas data pribadi (nama asli, nomor HP/WA, email, deretan ≥9 digit rekening/NIK/KTP/NIM, tautan chat/sosmed pribadi), bebas nominal harga contoh wawancara dan daftar tertutup angka wawancara terlarang (Q12, `CLAUDE.md` bagian 8) pada seluruh baris dataset, serta bebas nama platform properti yang dikecualikan. |

### Kategori intent dan aturan pelabelan tunggal

Model klasifikasi hanya menebak **topik** pertanyaan; bisa atau tidaknya pertanyaan dijawab ditentukan oleh chatbot saat berjalan dari fakta yang tersedia (Jawaban 1). Kolom `answerable` mencatat potret ketersediaan data pada katalog **saat dataset dibuat** dan **nilainya dapat berubah bila UMKM menambah data di kemudian hari** (misalnya bila data aturan kost ditambahkan untuk `house_rules`). Nilai `unknown` pada `docs/api-contract.md` bagian 4.3 hanya keluaran runtime saat keyakinan rendah dan **bukan** label kelas dataset.

| `intent` | `answerable` (saat dibuat) | Cakupan inklusi | Batas eksklusi |
| --- | --- | --- | --- |
| `price` | `yes` | Harga sewa bulanan, kisaran harga, kamar termurah/termahal, perbandingan harga AC vs non-AC atau rumah depan vs belakang, serta pertanyaan *"harga itu sudah dapat apa saja"* bila intinya menanyakan **angka harga**. | Negosiasi/diskon/cicilan/cara bayar (`out_of_scope`); biaya listrik/air, biaya tambahan alat listrik, atau deposit (`house_rules`); pertanyaan *"harga segitu dapat apa aja"* bila harga sudah dianggap diketahui dan menanyakan isi fasilitas (`facilities`). |
| `facilities` | `yes` | Fasilitas kamar yang tercatat di katalog: AC, Wi-Fi, kasur, lemari, meja belajar, kamar mandi (termasuk kombinasi AC + kamar mandi dalam), kipas angin, rincian fasilitas tipe kamar, serta pertanyaan *"harga segitu dapat apa aja"* bila harga sudah dianggap diketahui, tidak menanyakan angka harga, dan tidak menyinggung listrik/biaya tambahan (`PG_FACILITIES_01`). | Parkir, hewan peliharaan, memasak, listrik/air, biaya tambahan alat listrik, keamanan umum (`house_rules`); pertanyaan yang menanyakan angka harga (`price`). |
| `availability` | `yes` | Ketersediaan kamar saat ini (kosong/tersedia, terisi, sisa kamar, kamar AC/non-AC, kamar dengan kamar mandi dalam termasuk untuk keluarga, kamar nomor tertentu, atau rumah depan/belakang yang kosong, waktu pembaruan status). | Permintaan booking/tahan kamar atau daftar tunggu (`out_of_scope`). |
| `location_and_contact` | `yes` | Alamat kost, jarak ke kampus UPN Surabaya, pembagian rumah depan/belakang, tautan peta, cara menghubungi pengelola via WhatsApp, berbagi tautan/QR katalog. | Permintaan kontak pribadi penghuni (`out_of_scope`); parkir/jam malam (`house_rules`). |
| `ambiguous_or_general` | `clarify` | Pertanyaan terlalu umum, samar, sapaan tanpa topik spesifik, merujuk kamar tanpa atribut yang jelas, atau pesan potongan yang hanya menyebut atribut kamar (`AC`, `non-AC`, `rumah depan`/`belakang`) tanpa menanyakan harga, fasilitas, ketersediaan, atau lokasi (misalnya *"Yang AC kak?"*, *"Kalau yang non-AC kak?"*, *"Nek sing rumah ngarep piye kak?"*). | Pertanyaan yang sudah menanyakan topik spesifik (harga, fasilitas, ketersediaan, lokasi, aturan kost, atau transaksi). |
| `house_rules` | `no` | Aturan dan info umum kost yang saat ini belum tercatat di data kamar: jam malam, listrik/air, *"harga itu sudah termasuk apa saja"* bila intinya listrik atau biaya tambahan, biaya alat listrik (batas watt, setrika, *rice cooker*, laptop), tamu, parkir, khusus putra/putri/campur, deposit, hewan peliharaan, memasak, keamanan/CCTV, sekamar berdua (boleh/tidak, satu atau dua kasur, biaya orang kedua). | Permintaan transaksi/layanan di luar cakupan aplikasi (`out_of_scope`). |
| `out_of_scope` | `no` | Permintaan di luar cakupan (`CLAUDE.md` bagian 6): booking/pesan kamar, pembayaran/DP/transfer/QRIS/e-wallet, negosiasi/cicilan, data pribadi penghuni, keluhan perbaikan, penjadwalan survei otomatis, kwitansi/pembukuan, pendaftaran akun, notifikasi WA otomatis, atau topik di luar kost. | Pertanyaan informasi aturan kost (`house_rules`). |

**Urutan prioritas pelabelan tunggal (pertanyaan campuran, Q1):**

1. `out_of_scope` — jika kalimat meminta transaksi atau layanan di luar cakupan (misalnya *"Kamar AC yang kosong bisa langsung saya booking dan bayar DP sekarang?"* -> `out_of_scope`).
2. `house_rules` — jika fokus utama menanyakan aturan/ketentuan umum kost, termasuk pertanyaan *"harga itu sudah termasuk apa saja"* bila intinya menanyakan listrik atau biaya tambahan (misalnya *"Kamar yang tersedia harganya sudah termasuk listrik dan air belum?"* atau *"Harga sewa kamar itu sudah termasuk apa saja, apakah listrik ikut atau masih ada biaya tambahan?"* -> **`house_rules`**).
3. **Pertanyaan inti** di antara empat kategori fakta kamar (`price`, `availability`, `facilities`, `location_and_contact`). Untuk bentuk *"harga itu sudah dapat/termasuk apa saja"* yang tidak menyinggung listrik atau biaya tambahan, label mengikuti inti pertanyaannya:
   - bila menanyakan angka harga -> **`price`** (contoh: *"Kamar AC yang kosong harganya berapa?"* dan *"Harga kamar per bulan di sini berapa dan harga segitu sudah dapat apa saja?"* -> **`price`**);
   - bila harga sudah dianggap diketahui, tidak menanyakan angka harga, dan tidak menyinggung listrik/biaya tambahan -> **`facilities`** (contoh: *"Harga segitu udah dapat apa aja kak?"* -> **`facilities`**, grup `PG_FACILITIES_01`).
   Pemecah seri tetap (`availability` > `price` > `facilities` > `location_and_contact`) **hanya** dipakai apabila inti pertanyaan benar-benar tidak jelas.
4. `ambiguous_or_general` — bila tidak menanyakan topik spesifik mana pun, termasuk pesan yang hanya menyebut atribut kamar (`AC`, `non-AC`, `rumah depan`/`belakang`) tanpa menanyakan harga, fasilitas, ketersediaan, atau lokasi (misalnya *"Yang AC kak?"*, *"Nek sing rumah ngarep piye kak?"*).

### Kolom CSV (`questions.csv`, `train.csv`, `test.csv`)

| Urutan | Kolom | Tipe / format | Arti & aturan |
| --- | --- | --- | --- |
| 1 | `id` | teks `^[A-Z][A-Z0-9_-]{2,31}$` | Pengenal unik baris lintas sumber gabungan (mis. `Q001`–`Q249` di `simulated`, `R001` dst. di `clean`). |
| 2 | `text` | teks UTF-8 (1–500 code point) | Kalimat pertanyaan calon penghuni berbahasa Indonesia (tanpa spasi tepi atau baris baru); teks ternormalisasi unik di seluruh gabungan. |
| 3 | `intent` | enum 7 nilai | Salah satu dari tujuh kategori intent resmi pada tabel di atas (`unknown` ditolak). |
| 4 | `paraphrase_group` | teks `^PG_[A-Z0-9_]+$` | Pengenal kelompok parafrasa bermakna sama. Semua baris pada satu grup wajib punya `intent` dan `answerable` identik serta selalu ditempatkan utuh di `train.csv` atau utuh di `test.csv`. |
| 5 | `answerable` | `yes` \| `clarify` \| `no` | Keadaan keterjawaban terhadap data katalog saat dataset dibuat (dapat berubah bila UMKM menambah data). |
| 6 | `source_type` | `team_authored` \| `interview_informed` \| `real_anonymized` | Penanda asal pertanyaan; wajib cocok dengan folder (`team_authored` atau `interview_informed` di `simulated`; `real_anonymized` di `clean`). `interview_informed` berarti ditulis tim berdasarkan ringkasan wawancara pengelola, bukan chat calon penghuni. |
| 7 | `review_status` | `pending` \| `reviewed` | Status peninjauan pemilik repo. Baris baru/revisi selalu `pending`; `reviewed` hanya diisi lewat `review-apply` sesudah keputusan eksplisit pemilik repo per grup dalam sesi tinjauan. |
| 8 | `reviewed_by` | teks (2–40 karakter) atau kosong | Inisial pemilik repo tanpa `@` dan tanpa deretan ≥6 digit (tidak pernah nama asisten); wajib kosong saat `pending` dan wajib terisi saat `reviewed`. |

### Metode pembagian, perintah pipeline, dan keterbatasan sampel

- **Pemisahan data latih dan uji:** terstratifikasi menurut `intent` berdasarkan `paraphrase_group` dengan rasio target 80% latih / 20% uji, `seed = 42` (`random.Random(42)`), minimal 2 grup dan minimal 5 contoh uji per kategori, dengan 0 kebocoran grup parafrasa dan 0 kebocoran teks ternormalisasi. Seluruh 8 kolom dipertahankan di `train.csv` dan `test.csv`.
- **Perintah pipeline (dijalankan dari folder `ml/` dengan `ml/.venv`):**
  - Validasi sumber gabungan: `python -m pipelines.chatbot_dataset validate`
  - Ekspor 7 berkas tinjauan pemilik repo: `python -m pipelines.chatbot_dataset review-export`
  - Terapkan hasil tinjauan pemilik repo: `python -m pipelines.chatbot_dataset review-apply --reviewer "<inisial>"`
  - Pembagian deterministik latih/uji: `python -m pipelines.chatbot_dataset split` (bawaan `--seed 42 --test-ratio 0.2`)
- **Keterbatasan ukuran sampel uji (R3.5; Jawaban 4):** pada ukuran 30–44 contoh (10–13 grup) per kategori dan rasio 80/20, setiap kategori di `test.csv` hanya memuat 6–8 contoh (**sekitar 2 grup per kategori**, atau 3 grup untuk `house_rules`). Satu kesalahan prediksi menggeser recall kelas tersebut sekitar 12,5–17 poin persentase. Hasil evaluasi spec 10 wajib dilaporkan apa adanya beserta keterbatasan ini.

### Ringkasan keadaan dataset saat ini (29 November 2026 — sebelum sesi tinjauan task 8)

> **Status pembagian: BELUM FINAL (`preliminary_unreviewed`, `ready_for_spec_10: false`).** Berkas `train.csv`, `test.csv`, dan `split-summary.json` hanya membuktikan bahwa pipeline berjalan tanpa kebocoran parafrasa sebelum sesi tinjauan pemilik repo. **Jangan dipakai untuk melatih atau mengevaluasi spec 10 (`question-classification`)** sebelum task 8 selesai (sesi tinjauan pemilik repo pada `review/*.md`, `review-apply --reviewer "<inisial>"`, lalu `split` ulang hingga 100% `reviewed` dan `split_status: "final_reviewed"`).

- **Total sumber gabungan:** 249 baris, 76 grup parafrasa (`price` 33 / 11 grup, `facilities` 37 / 11 grup, `availability` 36 / 11 grup, `location_and_contact` 36 / 10 grup, `ambiguous_or_general` 33 / 10 grup, `house_rules` 44 / 13 grup, `out_of_scope` 30 / 10 grup; rasio maks/min `44 / 30 = 1,47 : 1` ≤ `1,5 : 1`; seluruh grup berukuran 2–7 variasi).
- **Berdasarkan `source_type`:** `team_authored = 222`, `interview_informed = 27`, `real_anonymized = 0` (`dataset_kind = "simulated_only"`).
- **Status peninjauan label:** `reviewed = 0`, `pending = 249` (`fully_reviewed = false`, `reviewers = {}`). Hasil audit Gemini sebelumnya (`Gemini-Antigravity`) **tidak berlaku sebagai tinjauan resmi** dan hanya berstatus **pra-tinjauan** sebelum sesi tinjauan pemilik repo (`docs/keputusan.md`, 29 November 2026). Indikator "label yang diperiksa" di `docs/project-plan.md` baris 49 belum terpenuhi penuh (menunggu task 8).
- **Pembagian sementara (`seed = 42`, belum final):** `train.csv` = 202 baris (61 grup), `test.csv` = 47 baris (15 grup; `price` 6 / 2 grup, `facilities` 8 / 2 grup, `availability` 7 / 2 grup, `location_and_contact` 6 / 2 grup, `ambiguous_or_general` 6 / 2 grup, `house_rules` 7 / 3 grup, `out_of_scope` 7 / 2 grup), kebocoran grup = `0`, kebocoran teks ternormalisasi = `0`.
