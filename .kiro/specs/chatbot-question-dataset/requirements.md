# Requirements — chatbot-question-dataset

> **Status:** disetujui pemilik repo, 25 November 2026, dengan jawaban di bagian "Jawaban pemilik repo" (Jawaban 1 sampai 6). Jawaban itu mengganti kategori `unavailable_info` menjadi `house_rules`, menetapkan dua folder sumber (`data/simulated/chatbot-questions/` dan `data/clean/chatbot-questions/`), menetapkan peninjau kedua adalah pemilik repo dengan nilai `review_status` `"pending"`/`"reviewed"`, serta menambahkan pembaruan `docs/api-contract.md` bagian 4.3 di fase implementasi spec ini. Diperbarui 27 November 2026 atas persetujuan pemilik repo (selama task 8 masih ditunda, seluruh baris tetap `pending`): menambahkan nilai `source_type = interview_informed` di folder `simulated` untuk pertanyaan buatan tim yang terinspirasi ringkasan wawancara pengelola (`docs/wawancara/2026-11-24-pengelola.md`), tanpa menyebut angka dari wawancara, serta menambahkan contoh aturan prioritas untuk grup *"harga itu sudah termasuk apa saja"*. Diperbarui 28 November 2026 (Jawaban 5a): sempat menetapkan penerapan tinjauan `Gemini-Antigravity` pada 67 grup hasil audit 77 grup. **Diperbarui 29 November 2026 (Revisi pemilik repo — menggantikan ketentuan `Gemini-Antigravity` pada Jawaban 5a):** (1) bentuk *"harga segitu dapat apa aja"* tanpa menanyakan angka harga dan tanpa menyinggung listrik/biaya tambahan dilabeli `facilities`; (2) penggabungan grup dan teks Q215 dari keadaan `c39de68` tetap dipakai, ditambah 7 baris `interview_informed` baru (`PG_FACILITIES_01` +2, `PG_FACILITIES_04` +2, grup baru `PG_AVAILABILITY_12` +3; `house_rules` tidak ditambah agar rasio tidak tepat di 1,5:1); (3) penjaga angka wawancara dan nominal terlarang diperluas ke seluruh baris dataset serta bentuk huruf (R2.7, R6.4, R6.5); (4) status `reviewed` dengan `reviewed_by = "Gemini-Antigravity"` dinyatakan tidak berlaku sebagai tinjauan — seluruh baris dikembalikan ke `pending` lalu ditinjau ulang dalam sesi tinjauan interaktif bersama pemilik repo, asisten hanya menuliskan hasil atas keputusan eksplisit pemilik repo per grup memakai inisial pemilik repo (`reviewed_by` tidak pernah nama asisten), dan hasil audit AI sebelumnya dicatat di catatan uji sebagai pra-tinjauan (R5.1, R5.2, R5.5); (5) selama sesi tinjauan 29 November 2026, aturan `ambiguous_or_general` pada tabel Requirement 1 dan R1.3 diperjelas: pesan potongan yang hanya menyebut atribut kamar (`AC`, `non-AC`, `rumah depan`/`belakang`) tanpa menanyakan harga, fasilitas, ketersediaan, atau lokasi berlabel `ambiguous_or_general`. Pertanyaan 7 sampai 11 untuk Andi dan UMKM tetap terbuka dengan bawaan **[asumsi]**.
>
> **Pemilik spec:** Abhista; ditinjau Andi (`CLAUDE.md` bagian 3). Di repo pembanding pribadi ini, peninjau kedua adalah pemilik repo (Jawaban 5; ditegaskan kembali 29 November 2026).
>
> **Sumber:**
>
> - `docs/project-plan.md`:
>   - baris 49 (bagian B, tabel indikator: "Dataset pertanyaan Chatbot");
>   - baris 60 (bagian B, tabel indikator: "Model klasifikasi pertanyaan calon penghuni");
>   - baris 86–87 (bagian D, tabel sumber daya: kontradiksi cara klasifikasi yang menulis klasifikasi langsung lewat Gemini API tanpa pemisahan data latih/uji);
>   - baris 97 dan 99 (bagian D, uraian alur dan evaluasi klasifikasi dengan data uji terpisah);
>   - baris 110 (bagian E, tabel risiko: "Parafrasa atau duplikat bocor ke data uji klasifikasi");
>   - baris 130 (bagian F, rencana pengujian: "Dataset dan klasifikasi pertanyaan");
> - `docs/use-case.md`: baris 215 (cakupan pertanyaan umum: harga, fasilitas, ketersediaan, lokasi; pertanyaan di luar itu diarahkan ke pengelola) dan baris 220–225 (di luar scope: booking, pembayaran, data penghuni, keluhan, dll.);
> - `CLAUDE.md` bagian 5, 6, 7, 8, 9, 10, dan 12;
> - `docs/keputusan.md`: baris "Dokumen tim (`docs/project-plan.md` dan `docs/use-case.md`)" dan bagian "Fitur, data, dan model" baris "Cara klasifikasi pertanyaan" (`asumsi`, menunggu konfirmasi Andi);
> - `docs/api-contract.md`: bagian 2.2 (`POST /api/chat`), 4.3 (`POST /classify`), dan 4.4 (`POST /chat`);
> - `docs/wawancara/2026-11-24-pengelola.md`: ringkasan wawancara pengelola 24 November 2026 (bukan transkrip terverifikasi; hanya dipakai sebagai sumber topik variasi pertanyaan `interview_informed`, tanpa memakai angka dari wawancara).
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, dan `SHALL` tetap berbahasa Inggris. Subjek "THE SYSTEM" diganti nama artefak atau komponen yang diuji (`dataset`, `pipeline`, `kamus data`, atau `pemeriksaan otomatis`).
>
> **Penanda:**
>
> - **[turunan]**: rincian yang saya tetapkan supaya kriteria bisa diuji, tidak berasal dari pemilik repo, Andi, atau UMKM. Berstatus asumsi sampai dikonfirmasi.
> - **[asumsi]**: dugaan tentang keputusan tim atau keadaan UMKM, bukan fakta yang sudah dikonfirmasi.
> - **(Jawaban n)**: kriteria ini ditetapkan oleh jawaban pemilik repo nomor n di akhir berkas. Rincian **[turunan]** yang dijawab di sana sudah diterima.
> - "`project-foundation` n.m" menunjuk kriteria spec lain yang sudah ada dan diuji di sana; spec ini mematuhinya, tidak menulisnya ulang.
>
> **Catatan cara klasifikasi [asumsi]:** spec ini mengikuti bawaan `CLAUDE.md` bagian 10 dan `docs/keputusan.md` baris "Cara klasifikasi pertanyaan", yaitu model ringan yang dilatih untuk mengenali kategori intent dengan data latih dan data uji terpisah (Gemini hanya menyusun jawaban di spec 11). Pendekatan ini bertanda **[asumsi]** sampai Andi mengonfirmasi, karena `docs/project-plan.md` baris 86 memuat pernyataan yang bertentangan dengan baris 49, 60, 97, 99, 110, dan 130 di berkas yang sama. Kontradiksi itu dicatat di bagian "Pertanyaan untuk pemilik repo, Andi, dan UMKM".

## Cakupan

Termasuk:

- Skema tujuh kategori intent yang disetujui pemilik repo (`price`, `facilities`, `availability`, `location_and_contact`, `ambiguous_or_general`, `house_rules`, `out_of_scope`), definisi batas antar-kategori, dan aturan pelabelan tunggal (*single-label*) dengan urutan prioritas (Jawaban 1, Jawaban 2).
- Pembaruan daftar kategori pada `docs/api-contract.md` bagian 4.3 di fase implementasi spec ini, sebelum kode yang memakainya ditulis (Jawaban 6; `CLAUDE.md` bagian 5).
- Format berkas dataset pertanyaan calon penghuni berbahasa Indonesia di `data/simulated/chatbot-questions/` (buatan tim) dan `data/clean/chatbot-questions/` (nyata berizin bila ada), kolom pengelompokan parafrasa, status keterjawaban saat dataset dibuat (`answerable`), penanda sumber (`source_type`), dan metadata peninjauan label (Jawaban 3, Jawaban 5).
- Batas minimum jumlah contoh (30) dan jumlah grup parafrasa (10) per kategori serta keseimbangan distribusi antar-kategori (maks 1,5:1) (Jawaban 4).
- Pipeline penggabungan sumber, validasi, dan pemisahan data latih (`train`) dan data uji (`test`) per grup parafrasa (80/20, `seed = 42`) di `ml/pipelines/` dengan satu perintah agar tidak ada kebocoran parafrasa atau duplikat ke data uji (Jawaban 3, Jawaban 4).
- Mekanisme pemeriksaan label oleh pemilik repo sebagai peninjau kedua (berkas tinjauan yang mudah dibaca dan diisi), pelarangan asisten mengisi status `reviewed` sendiri, dan pelaporan status peninjauan secara jujur (Jawaban 5).
- Aturan privasi dan izin sumber pertanyaan, serta pemeriksaan otomatis (`pytest`) untuk validasi skema, anti-kebocoran, dan privasi.
- Pencatatan sumber (termasuk fakta bahwa pertanyaan disusun dengan bantuan asisten AI lalu ditinjau pemilik repo, bukan dikumpulkan dari calon penghuni), lisensi/izin, tanggal, kamus kolom, definisi kategori, sifat `answerable` yang bisa berubah bila UMKM menambah data, dan metode pembagian di `data/data-dictionary.md` (Jawaban 1, Jawaban 5).

Tidak termasuk:

- Pelatihan model klasifikasi, pemilihan fitur/algoritma, penentuan ambang keyakinan (`is_confident`), evaluasi metrik (`accuracy`, `precision`, `recall`, `macro-F1`, `confusion matrix`), dan endpoint `POST /classify` (semuanya milik spec 10 `question-classification`).
- Integrasi Gemini, penyusunan jawaban chatbot, FAQ statis, endpoint `POST /chat`, dan widget chat (milik spec 11 `model-service-chatbot`).
- Pengambilan data atau scraping dari platform properti, data dari Mamikost (`CLAUDE.md` bagian 6 dan 10; `project-foundation` 19.7), serta pemakaian harga contoh Rp600 ribu (`CLAUDE.md` bagian 8).
- Fitur booking, pembayaran, data penghuni, atau pelacakan keluhan (`CLAUDE.md` bagian 6). Pertanyaan tentang topik-topik itu tetap dimasukkan ke dataset **hanya** sebagai contoh kategori di luar cakupan (`out_of_scope`) agar sistem dapat menolaknya dan mengarahkan pengguna ke pengelola.

## Hubungan dengan spec lain

| Spec / dokumen | Kaitan dengan spec ini |
| --- | --- |
| `project-foundation` (1.9, 1.11, 2.9, 19.7) | `ml` tidak mengimpor `web`, tidak menyentuh Firestore/Storage, tidak menyimpan rahasia, dan folder `data/` serta `ml/` tidak memuat data dari platform yang dikecualikan (`ml/tests/test_boundaries.py`, `web/tests/repo-secrets.test.ts`). |
| `docs/api-contract.md` (2.2, 4.3, 4.4) | Panjang teks pertanyaan `POST /classify` dan `POST /api/chat` adalah 1–500 karakter Unicode; daftar tujuh kategori intent ditambahkan ke bagian 4.3 di fase implementasi spec ini (Jawaban 6); `POST /classify` mengembalikan salah satu kategori itu atau `unknown`; `POST /chat` menentukan `reply_type` (`answer`, `clarification`, `fallback`) dan `fallback_reason` (`no_data`, `out_of_scope`, `low_confidence`, dll.) saat berjalan dari fakta yang tersedia. |
| `question-classification` (spec 10) | Memakai berkas `train` dan `test` hasil pemisahan spec ini untuk melatih dan mengevaluasi model klasifikasi tanpa menyentuh atau menyesuaikan data uji. |
| `model-service-chatbot` (spec 11) | Memakai hasil `intent` dari spec 10 untuk memilih fakta kamar terverifikasi yang dikirim ke Gemini, meminta klarifikasi, atau mengembalikan fallback (`no_data` / `out_of_scope`) dengan arahan ke pengelola berdasarkan ketersediaan fakta saat berjalan (Jawaban 1). |

## Istilah

| Istilah | Arti |
| --- | --- |
| Pertanyaan / contoh | Satu baris kalimat pertanyaan calon penghuni berbahasa Indonesia di dalam dataset. |
| Kategori intent (`intent`) | Label topik/tujuan pertanyaan yang disepakati untuk mengelompokkan pertanyaan calon penghuni. Model hanya menebak topik; bisa atau tidaknya dijawab ditentukan chatbot saat berjalan dari fakta yang ada (Jawaban 1). |
| Grup parafrasa (`paraphrase_group`) | Pengenal kelompok untuk dua atau lebih kalimat yang bermakna sama atau merupakan parafrasa satu sama lain (misalnya *"Harga kamar AC berapa?"* dan *"Berapa sewa bulanan kamar yang ada AC-nya?"*). |
| Kebocoran data (*data leakage*) | Keadaan ketika dua kalimat dari grup parafrasa yang sama (atau teks duplikat) masuk ke `train` sekaligus `test`, sehingga skor uji menjadi terlalu tinggi dan tidak mencerminkan kemampuan generalisasi. |
| Teks ternormalisasi | Teks pertanyaan setelah huruf diubah ke huruf kecil, spasi beruntun diringkas menjadi satu spasi, dan spasi serta tanda baca tepi dibuang, dipakai untuk memeriksa duplikat persis. **[turunan]** |
| Pertanyaan buatan tim (`team_authored`) | Pertanyaan yang disusun tim dengan bantuan asisten AI untuk mencerminkan variasi pertanyaan calon penghuni, bukan dikumpulkan dari calon penghuni atau rekaman chat nyata UMKM (Jawaban 3, Jawaban 5). Disimpan di `data/simulated/chatbot-questions/`. |
| Pertanyaan buatan tim berbasis wawancara (`interview_informed`) | Pertanyaan yang ditulis tim dengan bantuan asisten AI berdasarkan topik pertanyaan yang disebut pengelola pada ringkasan wawancara (`docs/wawancara/2026-11-24-pengelola.md`), **bukan** rekaman chat calon penghuni, tanpa menyebut angka yang belum terkonfirmasi dari wawancara. Disimpan di `data/simulated/chatbot-questions/`. |
| Pertanyaan sungguhan teranonimkan (`real_anonymized`) | Pertanyaan yang terinspirasi dari percakapan nyata calon penghuni dengan izin eksplisit pengelola, lalu ditulis ulang tanpa identitas atau rincian pribadi (Jawaban 3). Disimpan di `data/clean/chatbot-questions/`. |
| Peninjau kedua | Pemilik repo pada repo pembanding pribadi ini (Jawaban 5; secara peran tim: Andi meninjau susunan Abhista sesuai `docs/project-plan.md` baris 49 dan 130). Sesuai revisi 29 November 2026 (menggantikan bagian `Gemini-Antigravity` pada Jawaban 5a), pemilik repo memutuskan setiap grup secara eksplisit dalam sesi tinjauan, sedangkan asisten hanya membantu menuliskan hasilnya lewat `review-export`/`review-apply` memakai inisial pemilik repo (`reviewed_by` tidak pernah diisi nama asisten). Hasil audit AI sebelumnya dicatat di catatan uji sebagai pra-tinjauan, bukan tinjauan resmi; keterbatasan bahwa dataset belum ditinjau Andi tetap dilaporkan jujur. |

## Requirement 1 — Skema kategori intent dan batas antar-kategori

**User story:** Sebagai anggota tim AI dan Data Science, saya ingin daftar kategori intent berbasis topik yang jelas batasnya beserta catatan keterjawabannya pada data saat ini, supaya pelabelan konsisten dan chatbot bisa memutuskan jawaban, klarifikasi, atau fallback dari fakta yang tersedia saat berjalan.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 49 (bagian B, "Dataset pertanyaan Chatbot"): dataset memiliki kategori intent yang jelas serta contoh pertanyaan yang dapat dan tidak dapat dijawab berdasarkan data kamar;
- `docs/project-plan.md` baris 130 (bagian F, "Dataset dan klasifikasi pertanyaan"): kategorinya mengikuti dataset yang sudah disepakati;
- `docs/use-case.md` baris 215 dan 220–225; `CLAUDE.md` bagian 6 dan 7.

Daftar kategori intent yang disetujui (Jawaban 1, 7 kategori — memenuhi syarat minimal 4 kategori):

| `intent` | `answerable` (saat dataset dibuat) | Cakupan inklusi (yang masuk kategori ini) | Batas eksklusi (yang tidak masuk) | Kaitan ke alur chatbot saat berjalan (`docs/api-contract.md` 4.4) |
| --- | --- | --- | --- | --- |
| `price` | `yes` | Harga sewa kamar bulanan, kisaran harga, kamar termurah/termahal, perbandingan harga kamar AC vs non-AC atau rumah depan vs belakang, serta pertanyaan *"harga itu sudah dapat apa saja"* bila intinya menanyakan **angka harga** sewa bulanan (misalnya *"Harga kamar per bulan di sini berapa dan harga segitu sudah dapat apa saja?"*). | Negosiasi/tawar harga, diskon, cicilan, atau cara bayar/transfer (masuk `out_of_scope`); biaya listrik/air tambahan, cakupan biaya tambahan di luar sewa, dan uang jaminan/deposit (masuk `house_rules`); pertanyaan *"harga segitu sudah dapat apa saja"* yang tidak menanyakan angka harga dan tidak menyinggung listrik/biaya tambahan (masuk `facilities`). | `answer` dari `monthly_price`, `room_type`, `has_ac` (atau `fallback:no_data` bila harga kamar kosong) |
| `facilities` | `yes` | Fasilitas kamar yang tercatat di katalog: AC (`has_ac`), kasur/tempat tidur, lemari, meja, kamar mandi (termasuk kamar mandi dalam), Wi-Fi, rincian fasilitas kode/tipe kamar tertentu, serta pertanyaan *"harga segitu sudah dapat apa saja"* bila harga sudah dianggap diketahui, tidak menanyakan angka harga, dan tidak menyinggung listrik/biaya tambahan (misalnya *"Harga segitu udah dapat apa aja kak?"* atau *"Dengan harga sewa itu, kamarnya sudah dapat fasilitas apa saja?"*). | Parkir kendaraan, aturan membawa hewan/elektronik, listrik/air, biaya tambahan di luar sewa, atau aturan rumah umum (masuk `house_rules`); pertanyaan yang menanyakan angka harga sewa (masuk `price`); pertanyaan yang menanyakan apakah kamar berfasilitas tertentu masih kosong saat ini (masuk `availability`). | `answer` dari `facilities`, `has_ac`, `room_type` |
| `availability` | `yes` | Ketersediaan kamar saat ini (kamar kosong/tersedia, terisi, jumlah kamar tersedia, kamar AC, kamar mandi dalam, atau rumah depan/belakang yang masih kosong, status kamar tertentu, kapan status diperbarui). | Permintaan pesan/booking/tahan kamar atau daftar tunggu (masuk `out_of_scope`); pertanyaan sekadar menanyakan apakah kost memiliki fasilitas tertentu tanpa menanyakan kamar kosong (masuk `facilities`). | `answer` dari `status`, `status_updated_at`, `has_ac`, `facilities`, `house_location` |
| `location_and_contact` | `yes` | Alamat kost, pembagian rumah depan/belakang, cara melihat peta/tautan lokasi, dan cara menghubungi pengelola lewat WhatsApp. | Permintaan nomor HP pribadi penghuni/pemilik (masuk `out_of_scope`); aturan parkir atau jam malam lingkungan (masuk `house_rules`). | `answer` dari `site.address`, `house_location`, dan arahan tombol WhatsApp |
| `ambiguous_or_general` | `clarify` | Pertanyaan terlalu umum, samar, merujuk kamar tanpa kejelasan atribut (misalnya *"Kamarnya gimana kak?"*, *"Ada rekomendasi kamar yang enak?"*, *"Info kost dong"*, *"Yang bagus yang mana?"*), atau pesan potongan yang hanya menyebut atribut kamar (`AC`, `non-AC`, `rumah depan`/`belakang`) tanpa menanyakan harga, fasilitas, ketersediaan, atau lokasi (misalnya *"Yang AC kak?"*, *"Kalau yang non-AC kak?"*, *"Nek sing rumah ngarep piye kak?"*; revisi 29 November 2026). | Pertanyaan yang sudah menanyakan topik spesifik (harga, fasilitas, kosong/tidaknya, alamat/lokasi, aturan kost, atau transaksi). | `clarification` (meminta penjelasan lebih spesifik) |
| `house_rules` | `no` | Aturan dan info umum kost: jam malam, aturan tamu/lawan jenis, parkir (motor/mobil), listrik dan air (termasuk/token/tambahan), cakupan *"harga itu sudah termasuk apa saja"* bila intinya listrik atau biaya tambahan, biaya tambahan alat listrik (batas watt, setrika, *rice cooker*, laptop), sekamar berdua (boleh/tidak, satu atau dua kasur, biaya orang kedua), deposit/uang jaminan, khusus putra/putri/campur, aturan membawa hewan atau memasak, keamanan/CCTV, dan info umum lingkungan kost yang belum ada di data kamar. | Permintaan transaksi/layanan di luar cakupan aplikasi (booking, pembayaran, keluhan, data pribadi penghuni) masuk `out_of_scope`. | Saat data aturan kost belum ada: `fallback` dengan `fallback_reason: "no_data"` dan arahan ke pengelola; dapat dijawab bila UMKM menambah data aturan kost di masa depan (Jawaban 1) |
| `out_of_scope` | `no` | Permintaan atau pertanyaan **di luar cakupan** (`CLAUDE.md` bagian 6): booking/pesan kamar di chat, pembayaran/transfer/DP/cicilan/kwitansi, tawar-menawar harga, penjadwalan survei otomatis, pelacakan keluhan penghuni, permintaan data pribadi penghuni/keluarga/pengelola, atau topik sama sekali di luar kost. | Pertanyaan informasi umum tentang aturan/ketentuan kost (masuk `house_rules`). | `fallback` dengan `fallback_reason: "out_of_scope"` dan arahan ke pengelola |

Acceptance criteria:

- **1.1** THE dataset SHALL memakai tepat tujuh kategori intent yang disetujui pemilik repo: `price`, `facilities`, `availability`, `location_and_contact`, `ambiguous_or_general`, `house_rules`, dan `out_of_scope`. (Jawaban 1)
- **1.2** THE dataset SHALL menyertakan kategori `house_rules` (aturan dan info umum kost yang datanya saat ini belum tersedia di katalog) dan kategori `out_of_scope` (pertanyaan di luar cakupan seperti booking dan pembayaran), sehingga dataset memuat contoh pertanyaan yang dapat dan tidak dapat dijawab berdasarkan data kamar (`docs/project-plan.md` baris 49; `CLAUDE.md` bagian 6 dan 7). (Jawaban 1)
- **1.3** THE setiap kategori SHALL memiliki definisi inklusi, batas eksklusi, nilai `answerable` (`yes`, `clarify`, atau `no`) sebagai keadaan data saat dataset dibuat (dengan catatan tertulis bahwa nilainya bisa berubah bila UMKM menambah data), dan aturan urutan prioritas pelabelan tunggal untuk pertanyaan yang menyinggung dua topik sekaligus yang tertulis di `data/data-dictionary.md`, termasuk pemisahan tiga bentuk *"harga itu sudah dapat/termasuk apa saja"*: menyinggung listrik atau biaya tambahan -> `house_rules` (contoh: *"Harga sewa kamar itu sudah termasuk apa saja, apakah listrik ikut atau masih ada biaya tambahan?"*); menanyakan angka harga -> `price` (contoh: *"Harga kamar per bulan di sini berapa dan harga segitu sudah dapat apa saja?"*); tidak menanyakan angka harga dan tidak menyinggung listrik/biaya tambahan -> `facilities` (contoh: *"Harga segitu udah dapat apa aja kak?"*, *"Dengan harga sewa itu, kamarnya sudah dapat fasilitas apa saja?"*); serta penegasan bahwa pesan potongan yang hanya menyebut atribut kamar (`AC`, `non-AC`, `rumah depan`/`belakang`) tanpa menanyakan harga, fasilitas, ketersediaan, atau lokasi berlabel `ambiguous_or_general` (contoh: *"Yang AC kak?"*, *"Nek sing rumah ngarep piye kak?"*). (Jawaban 1, Jawaban 2; revisi 27 dan 29 November 2026)
- **1.4** THE setiap baris pertanyaan SHALL memakai tepat satu label `intent` (*single-label*) dari daftar tujuh kategori resmi dalam format `snake_case` berbahasa Inggris (`CLAUDE.md` bagian 2). (Jawaban 2)
- **1.5** THE label `unknown` dari `docs/api-contract.md` bagian 4.3 SHALL tidak digunakan sebagai label kelas di dalam dataset, karena `unknown` adalah keluaran saat runtime ketika keyakinan model di bawah ambang batas di spec 10. **[turunan]**

## Requirement 2 — Format berkas dataset, kolom grup parafrasa, dan variasi bahasa

**User story:** Sebagai penyusun dataset dan peninjau, saya ingin struktur berkas dataset yang baku, memisahkan pertanyaan buatan tim dari pertanyaan nyata berizin, serta memuat kolom grup parafrasa, supaya setiap variasi kalimat dapat diperiksa dan dipisahkan tanpa kebocoran.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 49 (bagian B): variasi pertanyaan dan contoh pertanyaan yang dapat dan tidak dapat dijawab;
- `docs/project-plan.md` baris 110 (bagian E): pertanyaan yang sama atau bermakna serupa dikelompokkan sebelum data dibagi;
- `docs/project-plan.md` baris 130 (bagian F): memeriksa label, variasi pertanyaan, dan kelompok kalimat yang artinya sama (parafrasa).

Acceptance criteria:

- **2.1** THE berkas dataset sumber, data latih, dan data uji SHALL disimpan dalam format CSV berenkode UTF-8 (tanpa BOM), pemisah koma (`,`), baris header eksplisit, dan akhiran baris LF (`\n`). **[turunan]**
- **2.2** THE berkas pertanyaan buatan tim (baik `team_authored` maupun `interview_informed` yang ditulis tim berdasarkan ringkasan wawancara pengelola) SHALL disimpan di `data/simulated/chatbot-questions/`, dan THE berkas pertanyaan nyata berizin (`real_anonymized`, bila tersedia kemudian) SHALL disimpan di `data/clean/chatbot-questions/`. Pipeline SHALL menggabungkan keduanya dan membedakannya melalui kolom `source_type`, sambil menolak bila sebuah berkas memuat `source_type` yang tidak cocok dengan foldernya. (Jawaban 3; pembaruan 27 November 2026)
- **2.3** THE setiap baris pada berkas dataset sumber SHALL memuat tepat delapan kolom wajib berikut, tanpa kolom asing dan tanpa kolom wajib yang kosong (kecuali `reviewed_by` saat `review_status` bernilai `pending`):
  - `id`: pengenal unik baris (misalnya `Q001`);
  - `text`: teks pertanyaan berbahasa Indonesia sepanjang 1 sampai 500 karakter Unicode setelah spasi tepi dibuang (sesuai batas `POST /classify` dan `POST /api/chat` di `docs/api-contract.md` bagian 2.2 dan 4.3);
  - `intent`: salah satu dari tujuh kategori intent resmi pada Requirement 1;
  - `paraphrase_group`: pengenal grup parafrasa (misalnya `PG_PRICE_01`) yang menyatukan seluruh variasi kalimat bermakna sama;
  - `answerable`: `yes`, `clarify`, atau `no`, mencerminkan keadaan ketersediaan data saat dataset dibuat dan selaras dengan kategori `intent`-nya (Jawaban 1);
  - `source_type`: `team_authored` (buatan tim / simulasi) atau `interview_informed` (ditulis tim berdasarkan ringkasan wawancara pengelola, bukan chat calon penghuni) — keduanya wajib di `data/simulated/chatbot-questions/`; atau `real_anonymized` (dari chat sungguhan dengan izin dan ditulis ulang tanpa identitas, wajib di `data/clean/chatbot-questions/`) (Jawaban 3; pembaruan 27 November 2026);
  - `review_status`: `pending` atau `reviewed` (Jawaban 5);
  - `reviewed_by`: nama panggilan atau inisial pemilik repo / peninjau kedua (wajib terisi bila `review_status` bernilai `reviewed`; wajib kosong bila `pending`) (Jawaban 5).
- **2.4** THE seluruh baris dengan `paraphrase_group` yang sama SHALL memiliki nilai `intent` dan `answerable` yang identik. IF sebuah `paraphrase_group` memuat lebih dari satu `intent` atau lebih dari satu `answerable`, THEN THE pemeriksaan otomatis SHALL gagal dan menyebutkan pengenal grup yang bermasalah.
- **2.5** THE setiap kategori SHALL memuat variasi gaya bahasa calon penghuni berbahasa Indonesia, meliputi pertanyaan formal, santai/bahasa chat sehari-hari (misalnya singkatan umum seperti `yg`, `msh`, `kmr`, `hrg`, `ac`, `dkt`), pertanyaan pendek maupun kalimat lengkap, serta variasi tanda tanya. **[asumsi]**
- **2.6** THE dataset gabungan SHALL tidak memuat dua baris dengan teks ternormalisasi yang sama, baik di dalam satu berkas maupun lintas berkas sumber, dan baik pada kategori yang sama maupun berbeda.
- **2.7** THE teks pertanyaan di seluruh dataset (semua `source_type`) SHALL tidak menyebut nominal harga contoh `Rp600 ribu` sebagai tarif kost (`CLAUDE.md` bagian 8) maupun angka belum pasti dari ringkasan wawancara pengelola (perkiraan batas watt, daya alat listrik, dan perkiraan nominal biaya tambahan alat listrik) sesuai daftar tertutup bentuk angka, huruf, dan satuannya di `design.md` (rincian turunan Q12), serta SHALL tidak menyebut nama platform properti yang dikecualikan (`CLAUDE.md` bagian 10; `project-foundation` 19.7). (Diperbarui 27 dan 29 November 2026)

## Requirement 3 — Jumlah contoh dan keseimbangan per kategori

**User story:** Sebagai pembuat model klasifikasi (spec 10), saya ingin jumlah contoh dan jumlah grup parafrasa per kategori memenuhi batas minimum yang cukup dan relatif seimbang, supaya pelatihan tidak bias ke satu kategori dan evaluasi per kelas pada data uji bermakna.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 49 (bagian B): variasi pertanyaan serta contoh pertanyaan yang dapat dan tidak dapat dijawab;
- `docs/project-plan.md` baris 130 (bagian F): evaluasi melaporkan hasil lengkap dengan jumlah data di tiap kategori.

Acceptance criteria:

- **3.1** THE setiap kategori intent pada dataset gabungan SHALL memiliki minimal **30 contoh** (dengan 7 kategori, total minimal **210 contoh**) sebagai batas minimum. (Jawaban 4)
- **3.2** THE setiap kategori intent SHALL memiliki minimal **10 grup parafrasa unik**, dengan mayoritas grup berisi 2 sampai 4 variasi parafrasa sehingga variasi kalimat terwakili tanpa membuat satu grup mendominasi kategori. (Jawaban 4)
- **3.3** THE distribusi jumlah contoh antar-kategori SHALL relatif seimbang: rasio jumlah contoh kategori terbanyak terhadap kategori tersedikit paling besar **1,5 : 1**. (Jawaban 4)
- **3.4** THE dataset SHALL memuat contoh yang dapat dijawab dari data kamar saat ini (`answerable = yes`), contoh ambigu (`answerable = clarify`), dan contoh yang saat ini tidak dapat dijawab (`answerable = no`, mencakup `house_rules` dan `out_of_scope`) (`docs/project-plan.md` baris 49). (Jawaban 1)
- **3.5** WHILE ukuran data uji per kategori relatif kecil (misalnya 6 sampai 8 contoh per kategori pada batas minimum 30 contoh), THE laporan dataset dan evaluasi spec 10 SHALL melaporkan ukuran dan hasilnya apa adanya beserta keterbatasan ukuran sampelnya (`CLAUDE.md` bagian 9 dan 12). (Jawaban 4)

## Requirement 4 — Pemisahan data latih dan uji per grup parafrasa dengan seed tetap

**User story:** Sebagai peninjau model, saya ingin data latih dan data uji dipisahkan secara otomatis berdasarkan grup parafrasa dengan seed tetap, supaya tidak ada parafrasa yang bocor ke data uji dan hasil pemisahan selalu bisa diulang siapa pun.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 49 (bagian B): dataset dipisahkan untuk pelatihan dan pengujian;
- `docs/project-plan.md` baris 60 (bagian B) dan baris 99 (bagian D): data latih dan uji terpisah tanpa kebocoran data;
- `docs/project-plan.md` baris 110 (bagian E, risiko "Parafrasa atau duplikat bocor ke data uji klasifikasi"): pertanyaan yang sama atau bermakna serupa dikelompokkan sebelum data dibagi;
- `docs/project-plan.md` baris 130 (bagian F): memeriksa kelompok kalimat yang artinya sama (parafrasa) serta pembagian data latih dan data uji.

Catatan asumsi cara klasifikasi: sesuai `CLAUDE.md` bagian 10 dan `docs/keputusan.md`, pemisahan data latih dan uji ini dibuat untuk bawaan model klasifikasi ringan terlatih (**[asumsi]**, menunggu konfirmasi Andi). Kontradiksi dengan `docs/project-plan.md` baris 86 (yang menyebut klasifikasi langsung lewat Gemini API tanpa pemisahan data latih/uji) dicatat sebagai pertanyaan terbuka untuk Andi.

Acceptance criteria:

- **4.1** WHEN perintah pipeline pembagian di `ml/pipelines/` dijalankan dengan seed tetap (`seed = 42`, Jawaban 4), THE pipeline SHALL menggabungkan sumber `simulated` dan `clean` (bila ada), memvalidasi seluruh baris, lalu menulis berkas `train.csv`, berkas `test.csv`, dan berkas ringkasan pembagian (jumlah baris, jumlah grup, distribusi per kategori dan per `source_type` di `train` dan `test`, jumlah baris `reviewed`/`pending`, serta nilai seed) (`CLAUDE.md` bagian 5 dan 9).
- **4.2** THE pipeline SHALL menempatkan seluruh baris dari satu `paraphrase_group` secara utuh di `train.csv` ATAU secara utuh di `test.csv`. Irisan himpunan `paraphrase_group` antara `train.csv` dan `test.csv` SHALL selalu kosong (`0` grup bocor) (`docs/project-plan.md` baris 110).
- **4.3** THE irisan himpunan teks ternormalisasi antara `train.csv` dan `test.csv` SHALL selalu kosong (`0` duplikat teks bocor), dan jumlah baris `train.csv` ditambah `test.csv` SHALL sama persis dengan jumlah baris dataset gabungan (tidak ada baris hilang atau ganda).
- **4.4** THE pembagian SHALL dilakukan terstratifikasi menurut `intent` dengan target rasio sekitar **80% latih dan 20% uji** berdasarkan grup parafrasa, sehingga setiap kategori intent wajib muncul di `train.csv` maupun `test.csv`, dengan minimal **2 grup parafrasa** dan minimal **5 contoh** per kategori di `test.csv`. (Jawaban 4)
- **4.5** WHEN pipeline dijalankan ulang pada berkas sumber dan seed yang sama, THE isi `train.csv` dan `test.csv` yang dihasilkan SHALL identik byte-per-byte (deterministik) (`CLAUDE.md` bagian 9).
- **4.6** IF validasi dataset sumber gagal (misalnya ada kolom kosong, `intent` tidak sah, `source_type` salah folder, duplikat teks, `paraphrase_group` bercampur label, atau ukuran kategori di bawah ambang minimum), THEN THE pipeline SHALL berhenti dengan kode keluar bukan nol, menjelaskan berkas/baris/grup yang salah, dan SHALL tidak menulis atau menimpa `train.csv` dan `test.csv`.
- **4.7** IF di kemudian hari Andi mengonfirmasi pendekatan `docs/project-plan.md` baris 86 (klasifikasi langsung lewat Gemini API tanpa pelatihan model lokal), THEN THE berkas `test.csv` hasil pemisahan per grup ini SHALL tetap dapat dipakai sebagai himpunan uji (*benchmark*) tanpa mengubah isi data uji, dan `requirements.md` spec ini serta spec 10 SHALL diperbarui lebih dulu sebelum kode berubah (`CLAUDE.md` bagian 2 dan 9). **[asumsi]**

## Requirement 5 — Pemeriksaan label oleh pemilik repo (orang kedua)

**User story:** Sebagai pemilik proyek, saya ingin label setiap pertanyaan diperiksa secara nyata oleh pemilik repo melalui berkas tinjauan yang mudah dibaca dan diisi, serta status pemeriksaannya dilaporkan apa adanya tanpa pernah diisi sendiri oleh asisten.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 49 (bagian B): "label yang diperiksa" (penanggung jawab: Abhista; ditinjau Andi);
- `docs/project-plan.md` baris 110 (bagian E): "Tim juga memeriksa kembali ketepatan label pertanyaan";
- `docs/project-plan.md` baris 130 (bagian F): "Memeriksa label dan variasi pertanyaan... Abhista; Andi untuk peninjauan".

Acceptance criteria:

- **5.1** THE setiap baris dataset SHALL mencatat status peninjauannya pada kolom `review_status` (`pending` atau `reviewed`) dan identitas peninjaunya pada kolom `reviewed_by` yang selalu berupa nama panggilan atau inisial pemilik repo (tanpa email, tanpa nomor telepon, dan tidak pernah nama asisten AI). (Jawaban 5; revisi 29 November 2026)
- **5.2** THE asisten SHALL dilarang mengisi `review_status = reviewed` atas penilaiannya sendiri dan SHALL tidak pernah menulis nama asisten pada `reviewed_by` (status `reviewed` dengan `reviewed_by = "Gemini-Antigravity"` dari 28 November 2026 dinyatakan tidak berlaku sebagai tinjauan). WHEN pemilik repo memberikan keputusan persetujuan secara eksplisit per grup dalam sesi tinjauan (misalnya *"setuju"* atau *"setuju semua"* untuk grup yang ditampilkan pada giliran tersebut), THE asisten SHALL diperbolehkan menuliskan hasil keputusan tersebut ke berkas tinjauan dan menerapkannya lewat `review-apply` memakai inisial pemilik repo; jawaban yang tidak jelas (diam, *"oke"*, *"lanjut"*, atau ambigu) SHALL tidak dianggap persetujuan dan wajib ditanyakan ulang. Semua baris baru atau baris yang direvisi tetap mulai dengan `review_status = pending` dan `reviewed_by` kosong sampai disetujui ulang oleh pemilik repo, sedangkan hasil audit AI sebelumnya hanya dicatat di catatan uji sebagai pra-tinjauan. (Jawaban 5; revisi 29 November 2026 menggantikan ketentuan `Gemini-Antigravity` pada Jawaban 5a)
- **5.3** WHEN peninjau mengubah label atau teks suatu grup saat peninjauan, THE perubahan SHALL diterapkan konsisten ke seluruh baris pada `paraphrase_group` yang sama, dicatat di catatan revisi terpisah agar jejak pemeriksaan tetap terlihat, diperiksa kembali terhadap R2.4, R2.6, R2.7, dan R3.1–R3.3 sebelum diterapkan, dan grup yang berubah kembali ke status `pending` untuk ditinjau ulang sesuai mekanisme `group_hash`. (Diperbarui 29 November 2026)
- **5.4** WHILE masih ada baris dengan `review_status = pending` (atau `reviewed_by` kosong), THE ringkasan pipeline, `data/data-dictionary.md`, dan laporan spec ini SHALL menampilkan jumlah baris `pending` dan `reviewed` secara eksplisit dan SHALL tidak menyatakan indikator "label yang diperiksa" pada `docs/project-plan.md` baris 49 sudah terpenuhi sepenuhnya (`CLAUDE.md` bagian 12).
- **5.5** WHEN 100% baris berstatus `reviewed` dengan `reviewed_by` berisi inisial pemilik repo berdasarkan persetujuan eksplisit pemilik repo pada setiap grup, THE pemeriksaan kelengkapan tinjauan SHALL melaporkannya sebagai `final_reviewed` (`ready_for_spec_10: true`), sambil tetap mencatat secara jujur pada berkas bukti bahwa di repo pembanding pribadi ini peninjau kedua adalah pemilik repo (hasil audit AI hanya pra-tinjauan) dan belum ditinjau Andi sesuai peran tim pada `docs/project-plan.md` baris 49 dan 130 (`CLAUDE.md` bagian 12). (Jawaban 5; revisi 29 November 2026)

## Requirement 6 — Privasi dan izin sumber pertanyaan

**User story:** Sebagai pengelola UMKM dan pemilik repo, saya ingin dataset pertanyaan benar-benar bebas dari data pribadi dan hanya memakai contoh dari percakapan sungguhan dengan izin, supaya tidak ada kebocoran privasi penghuni atau calon penghuni di repo.

Kondisi lulus dari `CLAUDE.md` bagian 8 ("Tidak ada data pribadi penghuni di database, dataset, log, atau repo") dan bagian 12 ("Jangan commit secret, kredensial, atau data pribadi").

Acceptance criteria:

- **6.1** THE dataset, berkas tinjauan, catatan tinjauan, dan log pipeline SHALL tidak memuat data pribadi siapa pun: nama asli penghuni/calon penghuni, nomor HP/WhatsApp, alamat email, nomor rekening bank, nomor identitas (NIK/KTP/NIM), alamat pribadi, atau tangkapan layar percakapan pribadi (`CLAUDE.md` bagian 8 dan 12).
- **6.2** WHEN pertanyaan diambil atau terinspirasi dari chat WhatsApp sungguhan, THE pertanyaan itu SHALL hanya dimasukkan bila ada izin eksplisit dari pengelola/pemilik percakapan, ditulis ulang menjadi kalimat generik tanpa nama, nomor, waktu spesifik, atau identitas apa pun, disimpan di `data/clean/chatbot-questions/`, dan diberi nilai `source_type = real_anonymized`. (Jawaban 3)
- **6.3** WHEN pertanyaan disusun tim dengan bantuan asisten AI untuk membentuk variasi (baik `team_authored` maupun `interview_informed` yang terinspirasi topik wawancara pengelola), THE pertanyaan itu SHALL disimpan di `data/simulated/chatbot-questions/`, diberi nilai `source_type` yang sesuai (`team_authored` atau `interview_informed`), dan dicatat jelas sebagai pertanyaan buatan tim/simulasi yang ditinjau pemilik repo (dengan audit AI dicatat hanya sebagai pra-tinjauan), bukan rekaman chat nyata calon penghuni Kost Umik Susi (`CLAUDE.md` bagian 8). (Jawaban 3, Jawaban 5; pembaruan 27 dan 29 November 2026)
- **6.4** THE pemeriksaan otomatis (`privacy.py` dan `pytest`) SHALL memindai seluruh isi berkas dataset terhadap pola nomor telepon/WhatsApp (misalnya awalan `08`/`+62`/`628` atau deretan 9 digit atau lebih yang mencakup nomor rekening/NIK/KTP/NIM), pola alamat email (`@`), tautan chat/media sosial pribadi, harga contoh terlarang `Rp600 ribu` baik dalam bentuk angka (`600rb` / `600.000` / `600 ribu` / `600k`) maupun bentuk huruf (`enam ratus`, `enam ratus ribu`, `enam ratus rb`), dan nama platform terlarang, serta SHALL gagal bila ada temuan. **[turunan]** (Diperbarui 29 November 2026)
- **6.5** THE pemeriksaan otomatis (`pytest`) SHALL memindai **seluruh baris dataset** (semua `source_type`, bukan hanya `interview_informed`) terhadap daftar tertutup angka terlarang wawancara yang ditetapkan di `design.md` (rincian turunan Q12: nilai `100`, `350`, `50`, `600` dalam bentuk angka, bentuk huruf, dan bentuk satuannya dengan pencocokan batas kata) tanpa memicu *false positive* pada kasus negatif yang wajib lolos (`750rb`, `900rb`, `1 juta`), serta SHALL gagal bila ada temuan. (Revisi 29 November 2026)

## Requirement 7 — Kamus data (`data/data-dictionary.md`), kontrak API, dan validasi otomatis

**User story:** Sebagai anggota tim yang akan melatih model atau meninjau proyek, saya ingin dokumentasi sumber dan arti setiap kolom dataset tersimpan jujur di `data/data-dictionary.md`, daftar kategori tertulis di `docs/api-contract.md`, serta seluruh aturan dilindungi test otomatis, supaya dataset selalu bisa diaudit dan dipakai ulang tanpa salah tafsir.

Kondisi lulus dari `CLAUDE.md` bagian 5 ("Ubah `docs/api-contract.md` lebih dulu, baru kode yang memakainya"), bagian 8 ("Catat sumber, lisensi, dan tanggal unduh setiap dataset di `data/data-dictionary.md`"), dan bagian 9 ("Setiap pipeline bisa dijalankan ulang dengan satu perintah dan seed tetap, dan menulis hasilnya ke berkas").

Acceptance criteria:

- **7.1** THE `data/data-dictionary.md` SHALL memuat bagian tersendiri untuk dataset pertanyaan chatbot yang menjelaskan:
  - jenis data dan pernyataan jujur bahwa pertanyaan buatan tim disusun dengan bantuan asisten AI lalu ditinjau pemilik repo per grup (bukan dikumpulkan dari calon penghuni), catatan bahwa hasil audit AI sebelumnya hanyalah pra-tinjauan, serta keterbatasan bahwa dataset belum ditinjau Andi (Jawaban 5; revisi 29 November 2026);
  - lokasi kedua sumber (`data/simulated/chatbot-questions/` untuk `team_authored` dan `interview_informed`, serta `data/clean/chatbot-questions/` untuk `real_anonymized`), izin/lisensi penggunaan, dan tanggal dibuat/diperbarui (Jawaban 3; pembaruan 27 November 2026);
  - daftar tujuh kategori intent lengkap beserta definisi inklusi, eksklusi, aturan urutan prioritas pertanyaan campuran (termasuk pemisahan tiga bentuk *"harga itu sudah dapat/termasuk apa saja"* untuk `house_rules`, `price`, dan `facilities`), nilai `answerable` saat dataset dibuat, dan penjelasan bahwa `answerable` dapat berubah bila UMKM menambah data di kemudian hari (Jawaban 1, Jawaban 2; revisi 27 dan 29 November 2026);
  - arti dan tipe setiap kolom CSV;
  - metode pemisahan per `paraphrase_group`, rasio target 80/20, nilai `seed = 42`, dan perintah `python -m pipelines.<nama>` untuk menjalankannya ulang (Jawaban 4);
  - ringkasan jumlah baris, jumlah grup, dan status peninjauan (`reviewed` vs `pending`) apa adanya (Jawaban 5).
- **7.2** THE suite `pytest` di `ml/tests/` SHALL menguji seluruh aturan validasi, privasi, penjaga angka wawancara & bentuk huruf (R2.7, R6.4, R6.5), tinjauan, dan pemisahan pada data nyata di repo maupun pada kasus uji buatan yang sengaja salah (kolom hilang/asing, teks kosong atau >500 karakter, `intent` tidak sah, `source_type` salah folder, `paraphrase_group` bercampur label, duplikat teks ternormalisasi, kebocoran grup antara `train` dan `test`, kategori hilang di `train`/`test`, jumlah di bawah minimum, pelanggaran privasi/Rp600 ribu bentuk angka dan huruf/angka wawancara, anti-*false positive* seperti `750rb`, dan penolakan centang tinjauan bila isi grup berubah).
- **7.3** THE pipeline dan test spec ini SHALL berjalan sepenuhnya luring (*offline*): tidak memanggil Gemini, Firestore, Cloud Storage, atau jaringan luar, tidak memerlukan kredensial Google, dan tidak mengimpor apa pun dari `web/` (`project-foundation` 1.9, 1.11, 21.4).
- **7.4** THE seluruh berkas baru yang dihasilkan spec ini SHALL tetap lulus pemeriksaan penjaga yang sudah ada: `ml/tests/test_boundaries.py` dan `web/tests/repo-secrets.test.ts`.
- **7.5** WHEN implementasi spec ini dimulai, THE daftar tujuh kategori intent yang disetujui SHALL ditambahkan lebih dulu ke `docs/api-contract.md` bagian 4.3 (beserta riwayat perubahannya di bagian 6), sebelum kode yang memakainya ditulis (`CLAUDE.md` bagian 5). (Jawaban 6)

## Kasus gagal

| Kategori | Kriteria |
| --- | --- |
| Input salah | 2.2 (`source_type` tidak cocok dengan folder `simulated`/`clean`), 2.3 (kolom hilang/asing, `text` kosong atau >500 karakter Unicode, `intent`/`answerable`/`source_type`/`review_status` tidak sah, `reviewed_by` tidak selaras dengan `review_status`), 2.4 (`paraphrase_group` punya lebih dari satu `intent` atau `answerable`), 2.6 (duplikat teks ternormalisasi), 2.7 (daftar tertutup nominal Rp600 ribu dan angka wawancara bentuk angka/huruf/satuan di `design.md` Q12, atau platform terlarang), 4.6 (pipeline menolak menimpa keluaran saat validasi gagal). |
| Akses tanpa izin / privasi | 5.2 (asisten tidak boleh mengisi `reviewed` atas penilaiannya sendiri atau memakai nama asisten di `reviewed_by`), 6.1 (data pribadi di dataset/tinjauan/log), 6.2 (pertanyaan chat sungguhan tanpa izin atau belum dianonimkan), 6.4 (pemindaian otomatis nomor HP, email, deretan ≥9 digit, tautan pribadi, Rp600 ribu angka/huruf), 6.5 (pemindaian seluruh baris dataset terhadap daftar tertutup angka terlarang wawancara di `design.md` Q12 dengan batas kata, serta kasus negatif wajib lolos `750rb`, `900rb`, `1 juta`), 7.4 (`repo-secrets.test.ts`, `test_boundaries.py`). |
| Data kosong / tidak cukup | 3.1 (kategori di bawah 30 contoh), 3.2 (kategori di bawah 10 grup parafrasa), 3.3 (ketidakseimbangan > 1,5:1), 4.4 (kategori tidak muncul atau < 2 grup / < 5 contoh di `test`), 5.4 (baris masih `pending` dilaporkan jujur). |
| Layanan luar mati | 7.3 (pipeline dan test berjalan sepenuhnya luring tanpa Firestore, Cloud Storage, Gemini, atau jaringan luar). |

## Keterlacakan

| Requirement | Baris `docs/project-plan.md` | Sumber / spec lain |
| --- | --- | --- |
| 1 | B baris 49; F baris 130 | `docs/use-case.md` baris 215, 220–225; `docs/api-contract.md` 4.3, 4.4; `CLAUDE.md` bagian 6, 7; Jawaban 1, 2; Revisi 27 dan 29 November 2026 |
| 2 | B baris 49; E baris 110; F baris 130 | `docs/api-contract.md` 2.2, 4.3; `CLAUDE.md` bagian 8, 10; `project-foundation` 19.7; `docs/wawancara/2026-11-24-pengelola.md`; Jawaban 1, 3, 5; Revisi 27 dan 29 November 2026 |
| 3 | B baris 49; F baris 130 | `CLAUDE.md` bagian 9, 12; spec 10 `question-classification`; Jawaban 1, 4 |
| 4 | B baris 49, 60; D baris 86 (kontradiksi), 97, 99; E baris 110; F baris 130 | `CLAUDE.md` bagian 5, 9, 10; `docs/keputusan.md`; Jawaban 3, 4 |
| 5 | B baris 49; E baris 110; F baris 130 | `CLAUDE.md` bagian 12; Jawaban 5; Revisi 29 November 2026 (menggantikan ketentuan `Gemini-Antigravity` pada Jawaban 5a) |
| 6 (6.1–6.4) | — (aturan privasi dan data) | `CLAUDE.md` bagian 8, 12; `web/tests/repo-secrets.test.ts`; Jawaban 3, 5; Revisi 29 November 2026 |
| 6.5 | — (aturan privasi dan larangan angka wawancara belum pasti) | `CLAUDE.md` bagian 8, 12; `docs/wawancara/2026-11-24-pengelola.md`; `design.md` rincian turunan Q12; Revisi 29 November 2026 |
| 7 | B baris 49; F baris 130 | `CLAUDE.md` bagian 5, 8, 9; `project-foundation` 1.9, 1.11, 19.7, 21.4; Jawaban 1, 2, 3, 4, 5, 6; Revisi 29 November 2026 |

## Asumsi

- **[asumsi]** Cara klasifikasi memakai bawaan `CLAUDE.md` bagian 10: model ringan yang dilatih untuk intent dengan data latih dan uji terpisah, sedangkan Gemini hanya menyusun jawaban di spec 11. Menunggu konfirmasi Andi atas kontradiksi `docs/project-plan.md` baris 86 (Pertanyaan 7).
- **[asumsi]** Belum tersedia kumpulan log chat WhatsApp nyata dari UMKM yang sudah berizin, sehingga tahap awal dataset berisi pertanyaan buatan tim (`team_authored`) di `data/simulated/chatbot-questions/` yang mencerminkan variasi bahasa calon penghuni mahasiswa/pekerja di sekitar kampus UPN Surabaya (`docs/use-case.md` baris 124) (Pertanyaan 10, 11).
- **[asumsi]** Calon penghuni mengetik pertanyaan dengan campuran bahasa formal dan bahasa chat informal Indonesia beserta singkatan umum (`yg`, `msh`, `kmr`, `hrg`, `ac`, `dkt`).
- **[asumsi]** Tujuh kategori yang disetujui pemilik repo dan ukuran batas minimum (30 contoh / 10 grup per kategori) cukup untuk pipeline `POST /classify` dan `POST /chat` di spec 10 dan 11; menunggu konfirmasi Andi (Pertanyaan 8, 9).

## Pertanyaan untuk pemilik repo, Andi, dan UMKM

### Untuk pemilik repo (sudah dijawab, lihat bagian "Jawaban pemilik repo")

1. **Daftar 7 kategori intent dan batasnya (Requirement 1.1–1.3).** Apakah ketujuh kategori usulan (`price`, `facilities`, `availability`, `location_and_contact`, `ambiguous_or_general`, `unavailable_info`, `out_of_scope`) beserta pemetaannya ke `answerable` (`yes`/`clarify`/`no`) disetujui? Ataukah ada kategori yang sebaiknya digabung atau dipecah?
2. **Aturan pertanyaan campuran (Requirement 1.3).** Untuk pertanyaan yang menyinggung dua topik sekaligus (misalnya *"Kamar AC yang kosong harganya berapa?"*), apakah cukup memakai pelabelan tunggal (*single-label*) berdasarkan pertanyaan inti/prioritas yang terdokumentasi di `data/data-dictionary.md`?
3. **Lokasi folder berkas dataset (Requirement 2.2).** Apakah berkas dataset diletakkan di `data/simulated/chatbot-questions/` atau di `data/clean/chatbot-questions/`?
4. **Target jumlah contoh dan rasio pembagian (Requirement 3.1–3.3, 4.4).** Apakah target minimal 30 contoh dan 10 grup parafrasa per kategori (total ≥210 contoh), rasio keseimbangan maks 1,5:1, rasio pembagian 80/20 per grup, dan `seed = 42` sudah memadai?
5. **Pemeriksaan label oleh orang kedua di repo ini (Requirement 5.2–5.4).** Untuk repo pembanding pribadi ini, apakah pemilik repo yang akan bertindak sebagai peninjau kedua terhadap label yang disusun, atau semua baris dibiarkan `pending` sampai ada tinjauan Andi?
6. **Waktu pembaruan `docs/api-contract.md` bagian 4.3.** Apakah daftar kategori langsung ditambahkan ke `docs/api-contract.md` pada fase implementasi spec 8 setelah disetujui, atau baru di spec 10?

### Untuk Andi (pemilik spec 10 dan 11, peninjau spec 8) — masih terbuka [asumsi]

7. **Kontradiksi cara klasifikasi di `docs/project-plan.md` baris 86 (Requirement 4).** `docs/project-plan.md` baris 86–87 menulis klasifikasi pertanyaan ditangani langsung oleh Gemini API tanpa pemisahan data latih/uji dan tanpa pelatihan model klasifikasi lokal, sedangkan baris 49, 60, 97, 99, 110, dan 130 di berkas yang sama mewajibkan data latih dan uji terpisah, anti-kebocoran parafrasa, serta evaluasi `accuracy`, `precision`, `recall`, `macro-F1`, dan `confusion matrix`. Mana yang menjadi keputusan final tim: model ringan terlatih dengan data latih/uji terpisah (bawaan `CLAUDE.md` bagian 10), atau klasifikasi lewat Gemini dengan dataset ini sebagai *benchmark* uji?
8. **Kesesuaian 7 kategori dengan spec 10 dan spec 11.** Apakah daftar 7 kategori (`price`, `facilities`, `availability`, `location_and_contact`, `ambiguous_or_general`, `house_rules`, `out_of_scope`) dan pemetaannya ke alur chatbot saat berjalan sudah cocok dengan rencana pipeline `POST /classify` dan `POST /chat`?
9. **Kecukupan ukuran dataset untuk pelatihan dan evaluasi.** Apakah minimal 30 contoh dan 10 grup parafrasa per kategori (dengan minimal 2 grup / 5 contoh per kategori di `test.csv`) cukup untuk menghasilkan evaluasi klasifikasi yang stabil di spec 10?

### Untuk UMKM / pengelola (lewat pemilik repo) — masih terbuka [asumsi]

10. **Topik pertanyaan nyata calon penghuni (diperbarui 27 November 2026).** Dari ringkasan wawancara `docs/wawancara/2026-11-24-pengelola.md`, topik yang sering ditanyakan meliputi fasilitas (kasur, lemari, AC, kamar mandi dalam), apakah listrik dan air termasuk harga serta cakupan harga, biaya alat listrik (batas watt, setrika, *rice cooker*, laptop), dan aturan sekamar berdua (kasur dan biaya orang kedua). Pertanyaan apa lagi yang paling sering diajukan calon penghuni di WhatsApp (misalnya jam malam, tamu, parkir, deposit, khusus putra/putri, atau jarak ke kampus UPN), dan bagaimana konfirmasi resmi UMKM atas pertanyaan aturan kost tersebut (daftar konfirmasi UMKM dicatat di `docs/STATUS.md` dan spec 11)?
11. **Izin pemakaian contoh pertanyaan nyata (Requirement 6.2).** Jika pengelola bersedia berbagi beberapa contoh pertanyaan umum yang sering masuk di WhatsApp, apakah ada izin untuk memasukkannya ke dataset di `data/clean/chatbot-questions/` dalam bentuk yang sudah ditulis ulang tanpa nama, nomor, atau identitas pribadi?

## Jawaban pemilik repo (25 November 2026)

Nomor 1 sampai 6 mengikuti pertanyaan di atas; Pertanyaan 7 sampai 11 tetap terbuka dengan bawaan **[asumsi]**.

1. Enam kategori disetujui (`price`, `facilities`, `availability`, `location_and_contact`, `ambiguous_or_general`, `out_of_scope`). Kategori `unavailable_info` diganti `house_rules` (aturan dan info umum kost: jam malam, tamu, parkir, listrik dan air, deposit, khusus putra/putri). Alasannya: model hanya menebak topik; bisa atau tidaknya dijawab ditentukan chatbot saat berjalan dari fakta yang ada. Kolom `answerable` tetap ada sebagai keadaan data saat dataset dibuat, dan didokumentasikan bahwa nilainya bisa berubah bila UMKM menambah data (R1.1–R1.3, R2.3, R3.4, R7.1).
2. Satu label per pertanyaan dengan urutan prioritas disetujui (R1.3, R1.4).
3. Pertanyaan buatan tim disimpan di `data/simulated/chatbot-questions/`; pertanyaan nyata berizin (bila ada nanti) disimpan di `data/clean/chatbot-questions/`. Pipeline menggabungkan keduanya dan `source_type` membedakannya (R2.2, R2.3, R6.2, R6.3).
4. Minimal 30 contoh dan 10 grup per kategori, rasio maks 1,5:1, pembagian 80/20 per grup, dan `seed = 42` disetujui sebagai batas minimum. Hasil evaluasi pada data uji yang kecil dilaporkan apa adanya (R3.1–R3.3, R3.5, R4.1, R4.4).
5. Peninjau kedua adalah pemilik repo. Di `data/data-dictionary.md` wajib tertulis bahwa pertanyaan disusun dengan bantuan asisten AI lalu ditinjau pemilik repo, bukan dikumpulkan dari calon penghuni. Nilai `review_status` hanya boleh `"reviewed"` setelah pemilik repo benar-benar meninjau; asisten tidak boleh mengisinya sendiri (R2.3, R5.1–R5.5, R6.3, R7.1).
6. Daftar kategori ditambahkan ke `docs/api-contract.md` bagian 4.3 di fase implementasi spec 8, sebelum kode yang memakainya ditulis (R7.5).

### Jawaban 5a (28 November 2026) — Pelengkap Jawaban 5 *(digantikan sebagian oleh Revisi 29 November 2026)*

Atas persetujuan pemilik repo (28 November 2026), aturan peninjauan pada Jawaban 5 sempat dilengkapi tanpa menghapus catatan 25 November 2026 *(catatan: pada 29 November 2026, pemilik repo menetapkan bahwa status `reviewed` dengan `reviewed_by = "Gemini-Antigravity"` tidak berlaku sebagai tinjauan dan seluruh grup ditinjau ulang lewat sesi tinjauan pemilik repo; lihat subbagian berikutnya)*:

1. **Peninjauan 67 grup vs 8 grup revisi (`1a`):** revisi hasil audit 77 grup (6 penggabungan, 2 pemindahan, 4 penulisan ulang, 4 grup baru -> 242 baris / 75 grup) dan penerapan tinjauan pada 67 grup (220 baris) dikerjakan oleh Gemini (Antigravity) dengan penanda jujur `reviewed_by = "Gemini-Antigravity"` (tidak memakai nama/inisial pemilik repo). Delapan grup berisi kalimat baru/ubah (22 baris) tetap dibiarkan `pending` untuk ditinjau langsung oleh pemilik repo sebelum pembagian final.
2. **Penanda pembagian (`2a`):** `split-summary.json` tetap memakai `split_status: "final_reviewed"` dan `ready_for_spec_10: true` saat 100% baris `reviewed`, ditambah field `review.reviewers` (jumlah baris per `reviewed_by`) dan catatan `review.note` yang netral.
3. **Pelaporan jujur indikator (`3b`):** indikator `docs/project-plan.md` baris 49 (*"label yang diperiksa"*) dilaporkan sebagai **`sebagian`** di berkas bukti karena mayoritas grup ditinjau oleh asisten AI (`Gemini-Antigravity`, model yang sama dengan penyusun draf awal, mengadopsi temuan audit 77 grup), 8 grup revisi ditinjau pemilik repo, dan belum ditinjau Andi; pengungkapan jujur ini dicatat eksplisit di `data/data-dictionary.md` dan `docs/testing/chatbot-question-dataset.md`.

### Revisi pemilik repo (29 November 2026) — Analisis wawancara, penjaga angka, dan sesi tinjauan pemilik repo

Berdasarkan verifikasi temuan analisis transkrip wawancara pengelola 24 November 2026 terhadap keadaan repo `c39de68`, pemilik repo menetapkan lima keputusan berikut:

1. **Pelabelan *"harga segitu dapat apa aja"* tanpa angka dan tanpa listrik -> `facilities`:** bentuk pertanyaan ketika harga sudah dianggap diketahui, tidak menanyakan angka harga, dan tidak menyinggung listrik/biaya tambahan dilabeli `facilities` (bukan `price` dan bukan `house_rules`) dan dimasukkan ke `PG_FACILITIES_01` agar tidak terjadi kebocoran parafrasa antargrup (R1.3, tabel Requirement 1).
2. **Keadaan `c39de68` tetap dipakai untuk penggabungan grup dan teks Q215:** penggabungan `PG_RULES_11` ke `PG_RULES_02`, penggabungan `PG_RULES_13` ke `PG_RULES_12`, serta penulisan ulang Q215 dari commit `89db373` dipertahankan dan tidak diulang.
3. **Tambahan 7 baris baru `interview_informed` (`pending`, `reviewed_by` kosong, mulai `Q243`):** disetujui usulan A (`PG_FACILITIES_01` +2), B (`PG_FACILITIES_04` +2), dan C (grup baru `PG_AVAILABILITY_12` +3 untuk ketersediaan kamar mandi dalam). Usulan D (+1 baris `house_rules`) **tidak ditambahkan** agar rasio `house_rules` terhadap `out_of_scope` tetap 44:30 (1,47:1) dan tidak menyentuh tepat batas 1,5:1.
4. **Penutupan celah penjaga angka (R2.7, R6.4, R6.5, R7.2):** pemindaian angka belum pasti dari wawancara diperluas ke **seluruh baris dataset** (bukan hanya `interview_informed`) memakai daftar tertutup di `design.md` (rincian turunan Q12: nilai `100`, `350`, `50`, `600` dalam bentuk angka, bentuk huruf `seratus`, `tiga ratus lima puluh`, `lima puluh`, `enam ratus`, dan bentuk satuannya `rb`, `ribu`, `k`, `watt`, `w`, dicocokkan dengan batas kata, termasuk kasus negatif yang wajib lolos `750rb`, `900rb`, `1 juta`), dan `_PRICE_600K_PATTERN` di `privacy.py` diperluas untuk menangkap bentuk huruf (`enam ratus`).
5. **Tinjauan label oleh pemilik repo (menggantikan ketentuan `Gemini-Antigravity` pada Jawaban 5a; R5.1, R5.2, R5.3, R5.5, R6.3, R7.1):** status `reviewed` dengan `reviewed_by = "Gemini-Antigravity"` dinyatakan tidak berlaku sebagai tinjauan. Seluruh baris tersebut dikembalikan ke `pending` (`reviewed_by` kosong), lalu semua grup ditinjau ulang dalam sesi tinjauan interaktif per kategori (maks 10 grup per giliran) menggunakan `review-export`/`review-apply`. Pemilik repo memutuskan setiap grup secara eksplisit, asisten hanya menuliskan hasil keputusan eksplisit pemilik repo memakai **inisial pemilik repo** (`reviewed_by` tidak pernah berisi nama asisten), dan hasil audit AI sebelumnya dicatat di catatan uji sebagai pra-tinjauan.
