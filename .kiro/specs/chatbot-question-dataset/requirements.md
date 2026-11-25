# Requirements — chatbot-question-dataset

> **Status:** draf fase requirements, 25 November 2026, menunggu persetujuan pemilik repo sebelum fase `design`.
>
> **Pemilik spec:** Abhista; ditinjau Andi (`CLAUDE.md` bagian 3).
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
> - `docs/api-contract.md`: bagian 2.2 (`POST /api/chat`), 4.3 (`POST /classify`), dan 4.4 (`POST /chat`).
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, dan `SHALL` tetap berbahasa Inggris. Subjek "THE SYSTEM" diganti nama artefak atau komponen yang diuji (`dataset`, `pipeline`, `kamus data`, atau `pemeriksaan otomatis`).
>
> **Penanda:**
>
> - **[turunan]**: rincian yang saya tetapkan supaya kriteria bisa diuji, tidak berasal dari pemilik repo, Andi, atau UMKM. Berstatus asumsi sampai dikonfirmasi.
> - **[asumsi]**: dugaan tentang keputusan tim atau keadaan UMKM, bukan fakta yang sudah dikonfirmasi.
> - "`project-foundation` n.m" menunjuk kriteria spec lain yang sudah ada dan diuji di sana; spec ini mematuhinya, tidak menulisnya ulang.
>
> **Catatan cara klasifikasi [asumsi]:** spec ini mengikuti bawaan `CLAUDE.md` bagian 10 dan `docs/keputusan.md` baris "Cara klasifikasi pertanyaan", yaitu model ringan yang dilatih untuk mengenali kategori intent dengan data latih dan data uji terpisah (Gemini hanya menyusun jawaban di spec 11). Pendekatan ini bertanda **[asumsi]** sampai Andi mengonfirmasi, karena `docs/project-plan.md` baris 86 memuat pernyataan yang bertentangan dengan baris 49, 60, 97, 99, 110, dan 130 di berkas yang sama. Kontradiksi itu dicatat di bagian "Pertanyaan untuk pemilik repo, Andi, dan UMKM".

## Cakupan

Termasuk:

- Skema daftar kategori intent (minimal empat kategori), definisi batas antar-kategori, dan aturan pelabelan tunggal (*single-label*), termasuk kategori untuk pertanyaan yang datanya tidak tersedia di katalog dan pertanyaan di luar cakupan aplikasi.
- Format berkas dataset pertanyaan calon penghuni berbahasa Indonesia, kolom pengelompokan parafrasa, status keterjawaban dari fakta kamar, penanda sumber, dan metadata peninjauan label.
- Jumlah contoh dan jumlah grup parafrasa minimal per kategori serta keseimbangan distribusi antar-kategori.
- Pipeline pemisahan data latih (`train`) dan data uji (`test`) per grup parafrasa di `ml/pipelines/` dengan satu perintah dan seed tetap agar tidak ada kebocoran parafrasa atau duplikat ke data uji.
- Mekanisme pemeriksaan label oleh orang kedua dan pelaporan status peninjauan secara jujur.
- Aturan privasi dan izin sumber pertanyaan, serta pemeriksaan otomatis (`pytest`) untuk validasi skema, anti-kebocoran, dan privasi.
- Pencatatan sumber, lisensi/izin, tanggal, kamus kolom, definisi kategori, dan metode pembagian di `data/data-dictionary.md`.

Tidak termasuk:

- Pelatihan model klasifikasi, pemilihan fitur/algoritma, penentuan ambang keyakinan (`is_confident`), evaluasi metrik (`accuracy`, `precision`, `recall`, `macro-F1`, `confusion matrix`), dan endpoint `POST /classify` (semuanya milik spec 10 `question-classification`).
- Integrasi Gemini, penyusunan jawaban chatbot, FAQ statis, endpoint `POST /chat`, dan widget chat (milik spec 11 `model-service-chatbot`).
- Pembaruan `docs/api-contract.md` bagian 4.3 sebelum daftar kategori disepakati pemilik repo dan Andi (`docs/api-contract.md` baris 362).
- Pengambilan data atau scraping dari platform properti, data dari Mamikost (`CLAUDE.md` bagian 6 dan 10; `project-foundation` 19.7), serta pemakaian harga contoh Rp600 ribu (`CLAUDE.md` bagian 8).
- Fitur booking, pembayaran, data penghuni, atau pelacakan keluhan (`CLAUDE.md` bagian 6). Pertanyaan tentang topik-topik itu tetap dimasukkan ke dataset **hanya** sebagai contoh negatif pada kategori di luar cakupan (`out_of_scope`) agar sistem dapat menolaknya dan mengarahkan pengguna ke pengelola.

## Hubungan dengan spec lain

| Spec / dokumen | Kaitan dengan spec ini |
| --- | --- |
| `project-foundation` (1.9, 1.11, 2.9, 19.7) | `ml` tidak mengimpor `web`, tidak menyentuh Firestore/Storage, tidak menyimpan rahasia, dan folder `data/` serta `ml/` tidak memuat data dari platform yang dikecualikan (`ml/tests/test_boundaries.py`, `web/tests/repo-secrets.test.ts`). |
| `docs/api-contract.md` (2.2, 4.3, 4.4) | Panjang teks pertanyaan `POST /classify` dan `POST /api/chat` adalah 1–500 karakter Unicode; `POST /classify` mengembalikan salah satu kategori yang disepakati atau `unknown`; `POST /chat` mengenal `reply_type` (`answer`, `clarification`, `fallback`) dan `fallback_reason` (`no_data`, `out_of_scope`, `low_confidence`, dll.). |
| `question-classification` (spec 10) | Memakai berkas `train` dan `test` hasil pemisahan spec ini untuk melatih dan mengevaluasi model klasifikasi tanpa menyentuh atau menyesuaikan data uji. |
| `model-service-chatbot` (spec 11) | Memakai hasil `intent` dari spec 10 untuk memilih fakta kamar terverifikasi yang dikirim ke Gemini, meminta klarifikasi, atau mengembalikan fallback (`no_data` / `out_of_scope`) dengan arahan ke pengelola. |

## Istilah

| Istilah | Arti |
| --- | --- |
| Pertanyaan / contoh | Satu baris kalimat pertanyaan calon penghuni berbahasa Indonesia di dalam dataset. |
| Kategori intent (`intent`) | Label tujuan pertanyaan yang disepakati untuk mengelompokkan pertanyaan calon penghuni. |
| Grup parafrasa (`paraphrase_group`) | Pengenal kelompok untuk dua atau lebih kalimat yang bermakna sama atau merupakan parafrasa satu sama lain (misalnya *"Harga kamar AC berapa?"* dan *"Berapa sewa bulanan kamar yang ada AC-nya?"*). |
| Kebocoran data (*data leakage*) | Keadaan ketika dua kalimat dari grup parafrasa yang sama (atau teks duplikat) masuk ke `train` sekaligus `test`, sehingga skor uji menjadi terlalu tinggi dan tidak mencerminkan kemampuan generalisasi. |
| Teks ternormalisasi | Teks pertanyaan setelah huruf diubah ke huruf kecil, spasi beruntun diringkas menjadi satu spasi, dan spasi serta tanda baca tepi dibuang, dipakai untuk memeriksa duplikat persis. **[turunan]** |
| Pertanyaan buatan tim (`team_authored`) | Pertanyaan yang ditulis sendiri oleh anggota tim untuk mencerminkan variasi pertanyaan calon penghuni, bukan diambil dari rekaman percakapan nyata UMKM. |
| Pertanyaan sungguhan teranonimkan (`real_anonymized`) | Pertanyaan yang terinspirasi dari percakapan nyata calon penghuni dengan izin eksplisit pengelola, lalu ditulis ulang tanpa identitas atau rincian pribadi. |
| Orang kedua (peninjau) | Anggota tim yang berbeda dari penyusun baris pertanyaan (secara peran: Andi meninjau susunan Abhista, sesuai `docs/project-plan.md` baris 49 dan 130). |

## Requirement 1 — Skema kategori intent dan batas antar-kategori

**User story:** Sebagai anggota tim AI dan Data Science, saya ingin daftar kategori intent yang jelas batasnya beserta pemetaan keterjawabannya dari data kamar, supaya pelabelan konsisten dan chatbot bisa membedakan pertanyaan yang bisa dijawab, butuh klarifikasi, datanya tidak ada, atau di luar cakupan.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 49 (bagian B, "Dataset pertanyaan Chatbot"): dataset memiliki kategori intent yang jelas serta contoh pertanyaan yang dapat dan tidak dapat dijawab berdasarkan data kamar;
- `docs/project-plan.md` baris 130 (bagian F, "Dataset dan klasifikasi pertanyaan"): kategorinya mengikuti dataset yang sudah disepakati;
- `docs/use-case.md` baris 215 dan 220–225; `CLAUDE.md` bagian 6 dan 7.

Usulan daftar kategori intent (**[turunan]**, 7 kategori — memenuhi syarat minimal 4 kategori):

| `intent` | `answerable` | Cakupan inklusi (yang masuk kategori ini) | Batas eksklusi (yang tidak masuk) | Kaitan ke alur chatbot (`docs/api-contract.md` 4.4) |
| --- | --- | --- | --- | --- |
| `price` | `yes` | Harga sewa kamar bulanan, kisaran harga, kamar termurah/termahal, perbandingan harga kamar AC vs non-AC atau rumah depan vs belakang. | Negosiasi/tawar harga, diskon, DP, cicilan, atau cara bayar/transfer (masuk `out_of_scope`); biaya listrik/air/sampah tambahan yang tidak tercatat di data kamar (masuk `unavailable_info`). | `answer` dari `monthly_price`, `room_type`, `has_ac` |
| `facilities` | `yes` | Fasilitas kamar yang tercatat di katalog: AC (`has_ac`), kasur, lemari, meja, kamar mandi, Wi-Fi, atau rincian fasilitas kode/tipe kamar tertentu. | Ukuran kamar (m²), parkir mobil, boleh bawa hewan/memasak, jam malam, atau fasilitas lingkungan yang tidak ada di data kamar (masuk `unavailable_info`). | `answer` dari `facilities`, `has_ac`, `room_type` |
| `availability` | `yes` | Ketersediaan kamar saat ini (kamar kosong/tersedia, terisi, jumlah kamar tersedia, kamar AC atau rumah depan/belakang yang masih kosong, kapan status diperbarui). | Permintaan pesan/booking/tahan kamar atau daftar tunggu (masuk `out_of_scope`). | `answer` dari `status`, `status_updated_at`, `has_ac`, `house_location` |
| `location_and_contact` | `yes` | Alamat kost, pembagian rumah depan/belakang, cara melihat peta/tautan lokasi, dan cara menghubungi pengelola lewat WhatsApp. | Jarak tempuh menit pasti ke tempat tertentu atau kondisi gang/banjir yang tidak ada di data (masuk `unavailable_info`); permintaan nomor HP pribadi penghuni/pemilik (masuk `out_of_scope`). | `answer` dari `site.address`, `house_location`, dan arahan tombol WhatsApp |
| `ambiguous_or_general` | `clarify` | Pertanyaan terlalu umum, samar, atau merujuk kamar tanpa kejelasan atribut (misalnya *"Kamarnya gimana kak?"*, *"Ada rekomendasi kamar yang enak?"*, *"Info kost dong"*, *"Yang bagus yang mana?"*). | Pertanyaan yang sudah menyebut topik spesifik (harga, fasilitas, kosong/tidaknya, atau alamat). | `clarification` (meminta penjelasan lebih spesifik) |
| `unavailable_info` | `no` | Pertanyaan relevan tentang Kost Umik Susi tetapi datanya **tidak tersedia** di katalog/database: ukuran kamar, jam malam, aturan tamu/lawan jenis, biaya listrik/air tambahan, parkir mobil, boleh bawa hewan/elektronik, keamanan/CCTV, jarak tempuh menit ke kampus UPN, atau riwayat hunian. | Pertanyaan yang meminta transaksi/layanan di luar cakupan aplikasi (booking, pembayaran, keluhan) masuk `out_of_scope`. | `fallback` dengan `fallback_reason: "no_data"` dan arahan ke pengelola |
| `out_of_scope` | `no` | Permintaan atau pertanyaan **di luar cakupan** (`CLAUDE.md` bagian 6): booking/pesan kamar di chat, pembayaran/transfer/DP/cicilan/kwitansi, tawar-menawar harga, penjadwalan survei otomatis, pelacakan keluhan penghuni, permintaan data pribadi penghuni/keluarga/pengelola, atau topik sama sekali di luar kost. | Pertanyaan informasi umum tentang aturan/kondisi kost yang belum tercatat di data kamar (masuk `unavailable_info`). | `fallback` dengan `fallback_reason: "out_of_scope"` dan arahan ke pengelola |

Acceptance criteria:

- **1.1** THE dataset SHALL memiliki minimal empat kategori intent yang disepakati sebelum pelabelan penuh dilakukan; usulan awal adalah tujuh kategori pada tabel di atas (`price`, `facilities`, `availability`, `location_and_contact`, `ambiguous_or_general`, `unavailable_info`, `out_of_scope`). **[turunan]**
- **1.2** THE dataset SHALL selalu menyertakan satu kategori khusus untuk pertanyaan yang datanya tidak tersedia pada data kamar (`unavailable_info`) dan satu kategori khusus untuk pertanyaan di luar cakupan aplikasi seperti booking dan pembayaran (`out_of_scope`) (`docs/project-plan.md` baris 49; `CLAUDE.md` bagian 6 dan 7). **[turunan]**
- **1.3** THE setiap kategori SHALL memiliki definisi inklusi, batas eksklusi, nilai `answerable` (`yes`, `clarify`, atau `no`), dan aturan penentuan label untuk pertanyaan yang menyinggung dua topik sekaligus (aturan prioritas atau fokus kalimat utama) yang tertulis di `data/data-dictionary.md`. **[turunan]**
- **1.4** THE setiap baris pertanyaan SHALL memakai tepat satu label `intent` (*single-label*) dari daftar kategori resmi dalam format `snake_case` berbahasa Inggris (`CLAUDE.md` bagian 2).
- **1.5** THE label `unknown` dari `docs/api-contract.md` bagian 4.3 SHALL tidak digunakan sebagai label kelas di dalam dataset, karena `unknown` adalah keluaran saat runtime ketika keyakinan model di bawah ambang batas di spec 10. **[turunan]**

## Requirement 2 — Format berkas dataset, kolom grup parafrasa, dan variasi bahasa

**User story:** Sebagai penyusun dataset dan peninjau, saya ingin struktur berkas dataset yang baku, mudah dibaca manusia dan mesin, serta memuat kolom grup parafrasa, supaya setiap variasi kalimat dapat diperiksa dan dipisahkan tanpa kebocoran.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 49 (bagian B): variasi pertanyaan dan contoh pertanyaan yang dapat dan tidak dapat dijawab;
- `docs/project-plan.md` baris 110 (bagian E): pertanyaan yang sama atau bermakna serupa dikelompokkan sebelum data dibagi;
- `docs/project-plan.md` baris 130 (bagian F): memeriksa label, variasi pertanyaan, dan kelompok kalimat yang artinya sama (parafrasa).

Acceptance criteria:

- **2.1** THE berkas dataset sumber, data latih, dan data uji SHALL disimpan dalam format CSV berenkode UTF-8 (tanpa BOM), pemisah koma (`,`), baris header eksplisit, dan akhiran baris LF (`\n`). **[turunan]**
- **2.2** THE lokasi berkas dataset SHALL ditempatkan di bawah folder `data/` pada jalur yang disepakati di fase design (usulan awal: `data/chatbot/` atau `data/simulated/chatbot-questions/` tergantung keputusan apakah dataset buatan tim masuk `data/simulated/`, dengan tiga berkas: dataset utuh, `train.csv`, dan `test.csv`). **[turunan]**
- **2.3** THE setiap baris pada berkas dataset sumber SHALL memuat tepat delapan kolom wajib berikut, tanpa kolom asing dan tanpa kolom wajib yang kosong (kecuali `reviewed_by` saat `review_status` bernilai `pending`) **[turunan]**:
  - `id`: pengenal unik baris (misalnya `Q001`);
  - `text`: teks pertanyaan berbahasa Indonesia sepanjang 1 sampai 500 karakter Unicode setelah spasi tepi dibuang (sesuai batas `POST /classify` dan `POST /api/chat` di `docs/api-contract.md` bagian 2.2 dan 4.3);
  - `intent`: salah satu kategori intent resmi pada Requirement 1;
  - `paraphrase_group`: pengenal grup parafrasa (misalnya `PG_PRICE_01`) yang menyatukan seluruh variasi kalimat bermakna sama;
  - `answerable`: `yes`, `clarify`, atau `no`, selaras dengan kategori `intent`-nya;
  - `source_type`: `team_authored` (buatan tim / simulasi) atau `real_anonymized` (dari chat sungguhan dengan izin dan ditulis ulang tanpa identitas);
  - `review_status`: `pending`, `approved`, atau `revised`;
  - `reviewed_by`: nama panggilan atau inisial peninjau kedua (wajib terisi bila `review_status` bernilai `approved` atau `revised`; kosong bila `pending`).
- **2.4** THE seluruh baris dengan `paraphrase_group` yang sama SHALL memiliki nilai `intent` dan `answerable` yang identik. IF sebuah `paraphrase_group` memuat lebih dari satu `intent` atau lebih dari satu `answerable`, THEN THE pemeriksaan otomatis SHALL gagal dan menyebutkan pengenal grup yang bermasalah.
- **2.5** THE setiap kategori SHALL memuat variasi gaya bahasa calon penghuni berbahasa Indonesia, meliputi pertanyaan formal, santai/bahasa chat sehari-hari (misalnya singkatan umum seperti `yg`, `msh`, `kmr`, `hrg`, `ac`, `dkt`), pertanyaan pendek maupun kalimat lengkap, serta variasi tanda tanya. **[asumsi]**
- **2.6** THE dataset SHALL tidak memuat dua baris dengan teks ternormalisasi yang sama, baik pada kategori yang sama maupun berbeda.
- **2.7** THE teks pertanyaan di dataset SHALL tidak menyebut nominal harga contoh `Rp600 ribu` (termasuk variasi `600rb`, `600.000`, `600 ribu`) sebagai tarif kost (`CLAUDE.md` bagian 8) dan SHALL tidak menyebut nama platform properti yang dikecualikan (`CLAUDE.md` bagian 10; `project-foundation` 19.7).

## Requirement 3 — Jumlah contoh dan keseimbangan per kategori

**User story:** Sebagai pembuat model klasifikasi (spec 10), saya ingin jumlah contoh dan jumlah grup parafrasa per kategori cukup dan relatif seimbang, supaya pelatihan tidak bias ke satu kategori dan evaluasi per kelas pada data uji bermakna.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 49 (bagian B): variasi pertanyaan serta contoh pertanyaan yang dapat dan tidak dapat dijawab;
- `docs/project-plan.md` baris 130 (bagian F): evaluasi melaporkan hasil lengkap dengan jumlah data di tiap kategori.

Acceptance criteria:

- **3.1** THE setiap kategori intent pada dataset utuh SHALL memiliki minimal **30 contoh** (dengan 7 kategori, total minimal **210 contoh**). **[turunan]**
- **3.2** THE setiap kategori intent SHALL memiliki minimal **10 grup parafrasa unik**, dengan mayoritas grup berisi 2 sampai 4 variasi parafrasa sehingga variasi kalimat terwakili tanpa membuat satu grup mendominasi kategori. **[turunan]**
- **3.3** THE distribusi jumlah contoh antar-kategori SHALL relatif seimbang: rasio jumlah contoh kategori terbanyak terhadap kategori tersedikit paling besar **1,5 : 1**. **[turunan]**
- **3.4** THE dataset SHALL memuat contoh yang dapat dijawab dari data kamar (`answerable = yes`), contoh ambigu (`answerable = clarify`), dan contoh tidak dapat dijawab (`answerable = no`, mencakup `unavailable_info` dan `out_of_scope`) (`docs/project-plan.md` baris 49).

## Requirement 4 — Pemisahan data latih dan uji per grup parafrasa dengan seed tetap

**User story:** Sebagai peninjau model, saya ingin data latih dan data uji dipisahkan secara otomatis berdasarkan grup parafrasa dengan seed tetap, supaya tidak ada parafrasa yang bocor ke data uji dan hasil pemisahan selalu bisa diulang siapa pun.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 49 (bagian B): dataset dipisahkan untuk pelatihan dan pengujian;
- `docs/project-plan.md` baris 60 (bagian B) dan baris 99 (bagian D): data latih dan uji terpisah tanpa kebocoran data;
- `docs/project-plan.md` baris 110 (bagian E, risiko "Parafrasa atau duplikat bocor ke data uji klasifikasi"): pertanyaan yang sama atau bermakna serupa dikelompokkan sebelum data dibagi;
- `docs/project-plan.md` baris 130 (bagian F): memeriksa kelompok kalimat yang artinya sama (parafrasa) serta pembagian data latih dan data uji.

Catatan asumsi cara klasifikasi: sesuai `CLAUDE.md` bagian 10 dan `docs/keputusan.md`, pemisahan data latih dan uji ini dibuat untuk bawaan model klasifikasi ringan terlatih (**[asumsi]**, menunggu konfirmasi Andi). Kontradiksi dengan `docs/project-plan.md` baris 86 (yang menyebut klasifikasi langsung lewat Gemini API tanpa pemisahan data latih/uji) dicatat sebagai pertanyaan terbuka untuk Andi.

Acceptance criteria:

- **4.1** WHEN perintah pipeline pembagian di `ml/pipelines/` dijalankan dengan seed tetap (usulan nilai bawaan: `seed = 42` **[turunan]**), THE pipeline SHALL memvalidasi dataset utuh lalu menulis berkas `train.csv`, berkas `test.csv`, dan berkas ringkasan pembagian (jumlah baris, jumlah grup, distribusi per kategori di `train` dan `test`, serta nilai seed) (`CLAUDE.md` bagian 5 dan 9).
- **4.2** THE pipeline SHALL menempatkan seluruh baris dari satu `paraphrase_group` secara utuh di `train.csv` ATAU secara utuh di `test.csv`. Irisan himpunan `paraphrase_group` antara `train.csv` dan `test.csv` SHALL selalu kosong (`0` grup bocor) (`docs/project-plan.md` baris 110).
- **4.3** THE irisan himpunan teks ternormalisasi antara `train.csv` dan `test.csv` SHALL selalu kosong (`0` duplikat teks bocor), dan jumlah baris `train.csv` ditambah `test.csv` SHALL sama persis dengan jumlah baris dataset utuh (tidak ada baris hilang atau ganda).
- **4.4** THE pembagian SHALL dilakukan terstratifikasi menurut `intent` dengan target rasio sekitar **80% latih dan 20% uji** berdasarkan grup parafrasa, sehingga setiap kategori intent wajib muncul di `train.csv` maupun `test.csv`, dengan minimal **2 grup parafrasa** dan minimal **5 contoh** per kategori di `test.csv`. **[turunan]**
- **4.5** WHEN pipeline dijalankan ulang pada berkas sumber dan seed yang sama, THE isi `train.csv` dan `test.csv` yang dihasilkan SHALL identik byte-per-byte (deterministik) (`CLAUDE.md` bagian 9).
- **4.6** IF validasi dataset sumber gagal (misalnya ada kolom kosong, `intent` tidak sah, duplikat teks, `paraphrase_group` bercampur label, atau ukuran kategori di bawah ambang minimum), THEN THE pipeline SHALL berhenti dengan kode keluar bukan nol, menjelaskan baris/grup yang salah, dan SHALL tidak menulis atau menimpa `train.csv` dan `test.csv`.
- **4.7** IF di kemudian hari Andi mengonfirmasi pendekatan `docs/project-plan.md` baris 86 (klasifikasi langsung lewat Gemini API tanpa pelatihan model lokal), THEN THE berkas `test.csv` hasil pemisahan per grup ini SHALL tetap dapat dipakai sebagai himpunan uji (*benchmark*) tanpa mengubah isi data uji, dan `requirements.md` spec ini serta spec 10 SHALL diperbarui lebih dulu sebelum kode berubah (`CLAUDE.md` bagian 2 dan 9). **[asumsi]**

## Requirement 5 — Pemeriksaan label oleh orang kedua

**User story:** Sebagai pemilik proyek, saya ingin label setiap pertanyaan diperiksa oleh orang kedua dan status pemeriksaannya terlihat jelas, supaya kesalahan pelabelan ketahuan sebelum model dilatih dan status bukti dilaporkan apa adanya.

Kondisi lulus dari Project Plan:

- `docs/project-plan.md` baris 49 (bagian B): "label yang diperiksa" (penanggung jawab: Abhista; ditinjau Andi);
- `docs/project-plan.md` baris 110 (bagian E): "Tim juga memeriksa kembali ketepatan label pertanyaan";
- `docs/project-plan.md` baris 130 (bagian F): "Memeriksa label dan variasi pertanyaan... Abhista; Andi untuk peninjauan".

Acceptance criteria:

- **5.1** THE setiap baris dataset SHALL mencatat status peninjauannya pada kolom `review_status` (`pending`, `approved`, atau `revised`) dan peninjau pada kolom `reviewed_by` (nama panggilan atau inisial, tanpa email atau nomor telepon). **[turunan]**
- **5.2** WHEN seorang peninjau kedua (secara peran: Andi atas susunan Abhista; atau di repo pribadi pembanding ini, pemilik repo — lihat pertanyaan terbuka **[asumsi]**) mengubah label suatu baris, THE perubahan SHALL diterapkan konsisten ke seluruh baris pada `paraphrase_group` yang sama, `review_status` diubah menjadi `revised`, dan ringkasan perubahan beserta alasannya dicatat di catatan uji/tinjauan.
- **5.3** WHILE masih ada baris dengan `review_status = pending` (atau `reviewed_by` kosong), THE ringkasan pipeline dan laporan spec ini SHALL menampilkan jumlah baris `pending` secara eksplisit dan SHALL tidak menyatakan indikator "label yang diperiksa" pada `docs/project-plan.md` baris 49 sudah terpenuhi sepenuhnya (`CLAUDE.md` bagian 12).
- **5.4** WHEN 100% baris berstatus `approved` atau `revised` dengan `reviewed_by` terisi (dan berbeda dari penyusun), THE pemeriksaan kelengkapan tinjauan SHALL melaporkannya sebagai tertinjau penuh.

## Requirement 6 — Privasi dan izin sumber pertanyaan

**User story:** Sebagai pengelola UMKM dan pemilik repo, saya ingin dataset pertanyaan benar-benar bebas dari data pribadi dan hanya memakai contoh dari percakapan sungguhan dengan izin, supaya tidak ada kebocoran privasi penghuni atau calon penghuni di repo.

Kondisi lulus dari `CLAUDE.md` bagian 8 ("Tidak ada data pribadi penghuni di database, dataset, log, atau repo") dan bagian 12 ("Jangan commit secret, kredensial, atau data pribadi").

Acceptance criteria:

- **6.1** THE dataset, catatan tinjauan, dan log pipeline SHALL tidak memuat data pribadi siapa pun: nama asli penghuni/calon penghuni, nomor HP/WhatsApp, alamat email, nomor rekening bank, nomor identitas (NIK/KTP/NIM), alamat pribadi, atau tangkapan layar percakapan pribadi (`CLAUDE.md` bagian 8 dan 12).
- **6.2** WHEN pertanyaan diambil atau terinspirasi dari chat WhatsApp sungguhan, THE pertanyaan itu SHALL hanya dimasukkan bila ada izin eksplisit dari pengelola/pemilik percakapan, ditulis ulang menjadi kalimat generik tanpa nama, nomor, waktu spesifik, atau identitas apa pun, dan diberi nilai `source_type = real_anonymized`.
- **6.3** WHEN pertanyaan ditulis sendiri oleh tim untuk membentuk variasi, THE pertanyaan itu SHALL diberi nilai `source_type = team_authored` dan dicatat jelas sebagai pertanyaan buatan tim (simulasi), bukan rekaman chat nyata Kost Umik Susi (`CLAUDE.md` bagian 8).
- **6.4** THE pemeriksaan otomatis (`pytest`) SHALL memindai seluruh isi berkas dataset terhadap pola nomor telepon/WhatsApp (misalnya deretan 9–15 digit atau awalan `08`/`+62`/`628`), pola alamat email (`@`), kata kunci data sensitif tertentu (seperti `rekening`, `no rek`, `ktp`, `nik`), harga contoh terlarang (`600rb` / `600.000` / `600 ribu`), dan nama platform terlarang, serta SHALL gagal bila ada temuan. **[turunan]**

## Requirement 7 — Kamus data (`data/data-dictionary.md`) dan validasi otomatis

**User story:** Sebagai anggota tim yang akan melatih model atau meninjau proyek, saya ingin dokumentasi sumber dan arti setiap kolom dataset tersimpan di `data/data-dictionary.md` serta dilindungi test otomatis, supaya dataset selalu bisa diaudit dan dipakai ulang tanpa salah tafsir.

Kondisi lulus dari `CLAUDE.md` bagian 8 ("Catat sumber, lisensi, dan tanggal unduh setiap dataset di `data/data-dictionary.md`") dan bagian 9 ("Setiap pipeline bisa dijalankan ulang dengan satu perintah dan seed tetap, dan menulis hasilnya ke berkas").

Acceptance criteria:

- **7.1** THE `data/data-dictionary.md` SHALL memuat bagian tersendiri untuk dataset pertanyaan chatbot yang menjelaskan:
  - jenis data (buatan tim / gabungan dengan pertanyaan teranonimkan berizin) dan penegasan bahwa baris `team_authored` bukan log chat nyata UMKM;
  - sumber data, izin/lisensi penggunaan, dan tanggal dibuat/diperbarui;
  - daftar kategori intent lengkap beserta definisi inklusi, eksklusi, aturan pertanyaan campuran, dan nilai `answerable`;
  - arti dan tipe setiap kolom CSV;
  - metode pemisahan per `paraphrase_group`, rasio target, nilai seed tetap, dan perintah `python -m pipelines.<nama>` untuk menjalankannya ulang;
  - ringkasan jumlah baris, jumlah grup, dan status peninjauan orang kedua.
- **7.2** THE suite `pytest` di `ml/tests/` SHALL menguji seluruh aturan validasi dan pemisahan pada data nyata di repo maupun pada kasus uji buatan yang sengaja salah (kolom hilang/asing, teks kosong atau >500 karakter, `intent` tidak sah, `paraphrase_group` bercampur label, duplikat teks ternormalisasi, kebocoran grup antara `train` dan `test`, kategori hilang di `train`/`test`, jumlah di bawah minimum, dan pelanggaran privasi/Rp600 ribu).
- **7.3** THE pipeline dan test spec ini SHALL berjalan sepenuhnya luring (*offline*): tidak memanggil Gemini, Firestore, Cloud Storage, atau jaringan luar, tidak memerlukan kredensial Google, dan tidak mengimpor apa pun dari `web/` (`project-foundation` 1.9, 1.11, 21.4).
- **7.4** THE seluruh berkas baru yang dihasilkan spec ini SHALL tetap lulus pemeriksaan penjaga yang sudah ada: `ml/tests/test_boundaries.py` dan `web/tests/repo-secrets.test.ts`.

## Kasus gagal

| Kategori | Kriteria |
| --- | --- |
| Input salah | 2.3 (kolom hilang/asing, `text` kosong atau >500 karakter Unicode, `intent`/`answerable`/`source_type`/`review_status` tidak sah), 2.4 (`paraphrase_group` punya lebih dari satu `intent` atau `answerable`), 2.6 (duplikat teks ternormalisasi), 2.7 (Rp600 ribu atau platform terlarang), 4.6 (pipeline menolak menimpa keluaran saat validasi gagal). |
| Akses tanpa izin / privasi | 6.1 (data pribadi di dataset/log), 6.2 (pertanyaan chat sungguhan tanpa izin atau belum dianonimkan), 6.4 (pemindaian otomatis nomor HP, email, rekening/KTP/NIK), 7.4 (`repo-secrets.test.ts`, `test_boundaries.py`). |
| Data kosong / tidak cukup | 3.1 (kategori di bawah 30 contoh), 3.2 (kategori di bawah 10 grup parafrasa), 3.3 (ketidakseimbangan > 1,5:1), 4.4 (kategori tidak muncul atau < 2 grup / < 5 contoh di `test`), 5.3 (baris masih `pending` dilaporkan jujur). |
| Layanan luar mati | 7.3 (pipeline dan test berjalan sepenuhnya luring tanpa Firestore, Cloud Storage, Gemini, atau jaringan luar). |

## Keterlacakan

| Requirement | Baris `docs/project-plan.md` | Sumber / spec lain |
| --- | --- | --- |
| 1 | B baris 49; F baris 130 | `docs/use-case.md` baris 215, 220–225; `docs/api-contract.md` 4.3, 4.4; `CLAUDE.md` bagian 6, 7 |
| 2 | B baris 49; E baris 110; F baris 130 | `docs/api-contract.md` 2.2, 4.3; `CLAUDE.md` bagian 8, 10; `project-foundation` 19.7 |
| 3 | B baris 49; F baris 130 | `CLAUDE.md` bagian 9; spec 10 `question-classification` |
| 4 | B baris 49, 60; D baris 86 (kontradiksi), 97, 99; E baris 110; F baris 130 | `CLAUDE.md` bagian 5, 9, 10; `docs/keputusan.md` |
| 5 | B baris 49; E baris 110; F baris 130 | `CLAUDE.md` bagian 12 |
| 6 | — (aturan privasi dan data) | `CLAUDE.md` bagian 8, 12; `web/tests/repo-secrets.test.ts` |
| 7 | B baris 49; F baris 130 | `CLAUDE.md` bagian 8, 9; `project-foundation` 1.9, 1.11, 19.7, 21.4 |

## Asumsi

- **[asumsi]** Cara klasifikasi memakai bawaan `CLAUDE.md` bagian 10: model ringan yang dilatih untuk intent dengan data latih dan uji terpisah, sedangkan Gemini hanya menyusun jawaban di spec 11. Menunggu konfirmasi Andi atas kontradiksi `docs/project-plan.md` baris 86.
- **[asumsi]** Belum tersedia kumpulan log chat WhatsApp nyata dari UMKM yang sudah berizin, sehingga tahap awal dataset berisi pertanyaan buatan tim (`team_authored`) yang mencerminkan variasi bahasa calon penghuni mahasiswa/pekerja di sekitar kampus UPN Surabaya (`docs/use-case.md` baris 124).
- **[asumsi]** Calon penghuni mengetik pertanyaan dengan campuran bahasa formal dan bahasa chat informal Indonesia beserta singkatan umum (`yg`, `msh`, `kmr`, `hrg`, `ac`, `dkt`).
- **[asumsi]** Di repo pribadi pembanding ini, peninjauan orang kedua dilakukan oleh pemilik repo (atau menunggu tinjauan Andi di versi tim). Sebelum ditinjau orang kedua, status `pending` dicatat apa adanya tanpa mengklaim kriteria baris 49 lulus penuh.

## Pertanyaan untuk pemilik repo, Andi, dan UMKM

### Untuk pemilik repo

1. **Daftar 7 kategori intent dan batasnya (Requirement 1.1–1.3).** Apakah ketujuh kategori usulan (`price`, `facilities`, `availability`, `location_and_contact`, `ambiguous_or_general`, `unavailable_info`, `out_of_scope`) beserta pemetaannya ke `answerable` (`yes`/`clarify`/`no`) disetujui? Ataukah ada kategori yang sebaiknya digabung (misalnya menggabungkan `ambiguous_or_general` ke pendekatan ambang keyakinan) atau dipecah (misalnya memisahkan `location` dan `contact`)?
2. **Aturan pertanyaan campuran (Requirement 1.3).** Untuk pertanyaan yang menyinggung dua topik sekaligus (misalnya *"Kamar AC yang kosong harganya berapa?"*), apakah cukup memakai pelabelan tunggal (*single-label*) berdasarkan pertanyaan inti/prioritas yang terdokumentasi di `data/data-dictionary.md`? (Contoh urutan prioritas: `out_of_scope` > `unavailable_info` > pertanyaan inti kalimat antara `price`/`availability`/`facilities`/`location_and_contact` > `ambiguous_or_general`.)
3. **Lokasi folder berkas dataset (Requirement 2.2).** Karena di repo pembanding ini seluruh contoh awalnya kemungkinan buatan tim (`team_authored`), apakah berkas dataset diletakkan di `data/simulated/chatbot-questions/` (mengikuti aturan `CLAUDE.md` bagian 8 bahwa data simulasi berada di `data/simulated/`), atau di `data/clean/chatbot-questions/` / `data/chatbot/` dengan penanda eksplisit di kolom `source_type` dan `data/data-dictionary.md`?
4. **Target jumlah contoh dan rasio pembagian (Requirement 3.1–3.3, 4.4).** Apakah target minimal 30 contoh dan 10 grup parafrasa per kategori (total ≥210 contoh), rasio keseimbangan maks 1,5:1, rasio pembagian 80/20 per grup, dan `seed = 42` sudah memadai?
5. **Pemeriksaan label oleh orang kedua di repo ini (Requirement 5.2–5.4).** Untuk repo pembanding pribadi ini, apakah pemilik repo yang akan bertindak sebagai peninjau kedua terhadap label yang disusun, atau semua baris dibiarkan `pending` sampai ada tinjauan Andi?
6. **Waktu pembaruan `docs/api-contract.md` bagian 4.3.** Sesuai `docs/api-contract.md` baris 362 (*"Daftar kategori berasal dari spec `chatbot-question-dataset` dan ditambahkan ke berkas ini setelah disepakati"*), apakah daftar kategori langsung ditambahkan ke `docs/api-contract.md` pada fase implementasi spec 8 setelah disetujui, atau baru di spec 10?

### Untuk Andi (pemilik spec 10 dan 11, peninjau spec 8)

7. **Kontradiksi cara klasifikasi di `docs/project-plan.md` baris 86 (Requirement 4).** `docs/project-plan.md` baris 86–87 menulis klasifikasi pertanyaan ditangani langsung oleh Gemini API tanpa pemisahan data latih/uji dan tanpa pelatihan model klasifikasi lokal, sedangkan baris 49, 60, 97, 99, 110, dan 130 di berkas yang sama mewajibkan data latih dan uji terpisah, anti-kebocoran parafrasa, serta evaluasi `accuracy`, `precision`, `recall`, `macro-F1`, dan `confusion matrix`. Mana yang menjadi keputusan final tim: model ringan terlatih dengan data latih/uji terpisah (bawaan `CLAUDE.md` bagian 10), atau klasifikasi lewat Gemini dengan dataset ini sebagai *benchmark* uji?
8. **Kesesuaian 7 kategori dengan spec 10 dan spec 11.** Apakah daftar 7 kategori (`price`, `facilities`, `availability`, `location_and_contact`, `ambiguous_or_general`, `unavailable_info`, `out_of_scope`) dan pemetaannya ke `reply_type` (`answer`, `clarification`, `fallback`) serta `fallback_reason` (`no_data`, `out_of_scope`) sudah cocok dengan rencana pipeline `POST /classify` dan `POST /chat`?
9. **Kecukupan ukuran dataset untuk pelatihan dan evaluasi.** Apakah minimal 30 contoh dan 10 grup parafrasa per kategori (dengan minimal 2 grup / 5 contoh per kategori di `test.csv`) cukup untuk menghasilkan evaluasi klasifikasi yang stabil di spec 10?

### Untuk UMKM / pengelola (lewat pemilik repo)

10. **Topik pertanyaan nyata calon penghuni.** Pertanyaan apa saja yang paling sering diajukan calon penghuni di WhatsApp selain harga, fasilitas, ketersediaan, dan alamat (misalnya aturan jam malam, tamu, parkir, listrik/air, boleh membawa peralatan elektronik, atau jarak ke kampus UPN), agar variasi di kategori `unavailable_info` dan `out_of_scope` mencerminkan kebutuhan nyata?
11. **Izin pemakaian contoh pertanyaan nyata (Requirement 6.2).** Jika pengelola bersedia berbagi beberapa contoh pertanyaan umum yang sering masuk di WhatsApp, apakah ada izin untuk memasukkannya ke dataset dalam bentuk yang sudah ditulis ulang tanpa nama, nomor, atau identitas pribadi?
