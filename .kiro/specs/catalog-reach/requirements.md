# Requirements — catalog-reach

> **Status:** disetujui pemilik repo, 5 Desember 2026. Requirements, design, dan tasks disetujui sekaligus berdasarkan rincian pemilik repo; keputusannya tercatat di `docs/keputusan.md`.
>
> **Pemilik spec:** Abhista (pemilik repo). Spec tambahan, `CLAUDE.md` bagian 3.
>
> **Sumber:**
>
> - Keputusan dan rincian pemilik repo, 5 Desember 2026 (`docs/keputusan.md`);
> - `CLAUDE.md` bagian 2, 6, 7, 8, dan 11;
> - requirements dan design spec `project-foundation`, `room-management`, `public-catalog`, `room-dashboard`, `chatbot-conversation`, dan `responsive-public`.
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, dan `SHALL` tetap berbahasa Inggris. Subjek "THE SYSTEM" diganti dengan nama bagian aplikasi yang diuji.
>
> **Penanda:**
>
> - **[turunan]**: rincian yang ditetapkan supaya kriteria bisa diuji. Tercatat sebagai `CR1`–`CR14` di `design.md` dan diterima pemilik repo bersama rencana implementasi, 5 Desember 2026. `CR15`–`CR17` ditambahkan untuk tindak lanjut 7 Desember 2026 dan diterima bersama rencananya.
>
> **Tindak lanjut 7 Desember 2026:** R4.8–R4.12 (kamar yang masih tersedia), R10.5–R10.6 (prefetch), R11 (fasilitas bersama tanpa Gemini, kontrak 0.21), dan R12 (pemeriksaan deploy).
> - **[asumsi]**: dugaan tentang pemakaian atau konteks UMKM, bukan fakta usaha.

## Cakupan

Spec ini punya tiga tujuan:
- data kamar terjaga lengkap;
- kamar terisi tetap bisa dipasarkan;
- situs bisa ditemukan di Google.

Situs tetap memakai alamat `run.app`, tanpa domain sendiri.

Termasuk:

- **A. Kualitas data kamar.** Dashboard punya kartu "Data kamar yang perlu dilengkapi".
- **B. Kamar terisi tetap memasarkan:**
  - field opsional baru `availableFrom` di dokumen kamar;
  - label "Tersedia mulai" di halaman publik;
  - pengingat di dashboard bila tanggalnya sudah lewat;
  - bagian "Kamar lain yang mirip" di halaman detail;
  - fakta "tersedia mulai" untuk chatbot (kontrak 0.20).
- **C. Bisa ditemukan di Google:**
  - `sitemap.xml` dan `robots.txt` yang menyebut sitemap;
  - data terstruktur JSON-LD schema.org;
  - env opsional `GOOGLE_SITE_VERIFICATION`;
  - panduan Search Console dan Google Business Profile di `docs/panduan-pengelola.md`.
- **D. Perapian:**
  - tangkapan layar di `docs/testing/` hanya ditulis ulang bila `UPDATE_SCREENSHOTS=1`;
  - penyelidikan dua test e2e yang kadang gagal.

Tidak termasuk:

- Domain sendiri, pengelolaan akun Google milik UMKM (Search Console, Google Business Profile), dan pendaftaran situs ke Search Console. Pendaftaran dilakukan pemilik repo sendiri.
- Perubahan status kamar secara otomatis. Status tetap tiga nilai.
- Rekomendasi personal (`CLAUDE.md` bagian 6). "Kamar lain yang mirip" adalah aturan tetap yang sama untuk semua pengunjung.
- Field baru di profil kost, migrasi dokumen, atau perubahan pada dokumen selain `rooms/{code}`.
- Perubahan pada berkas env deploy.

## Dibangun di atas spec lain

| Mekanisme | Kriteria | Dipakai spec ini untuk |
| --- | --- | --- |
| `listAdminRooms`, `summarizeDashboard` | `room-dashboard` R1, R3 | Satu kali baca data per request untuk kartu kelengkapan dan pengingat. |
| `setRoomStatus`, `adminAction()` | `room-management` R4; `project-foundation` 6.13 | Menyimpan `availableFrom` bersama status. |
| `toPublicRoom` (daftar izin) | `project-foundation` 7.2 | Menambahkan `availableFrom` ke bentuk publik. |
| `loadPublicRoom`, `loadPublicRooms` | `public-catalog` R2; `project-foundation` 18 | Halaman detail dan "Kamar lain yang mirip". |
| Penjaga status chatbot | `chatbot-conversation` R16, R24 | Pengecualian "segera tersedia". |
| `getConfig()` | `project-foundation` 2.7 | `PUBLIC_BASE_URL`, `KOST_ADDRESS`, dan `GOOGLE_SITE_VERIFICATION` dibaca saat request. |

## Istilah

| Istilah | Arti |
| --- | --- |
| Hari ini (WIB) | Tanggal kalender WIB (UTC+7 tetap), `YYYY-MM-DD`, dari `wibDate()`. |
| Tanggal tersedia | `availableFrom`: tanggal `YYYY-MM-DD` saat kamar terisi diperkirakan kosong lagi. Diisi pengelola. |
| Tanggal tersedia yang berlaku | Tanggal tersedia milik kamar berstatus `occupied` dengan sumber status bukan simulasi, yang tidak lebih awal dari hari ini (WIB). |
| Kamar simulasi | Kamar dengan `dataSource` atau `statusSource` `simulated` (`isSimulatedRoom`). |
| Kamar publik | Kamar `isActive === true` dan `verificationStatus === "verified"`. |

## Requirement 1 — Kartu "Data kamar yang perlu dilengkapi"

**User story:** Sebagai pengelola, saya ingin dashboard menunjukkan kamar yang datanya belum lengkap, supaya katalog tetap berisi foto, ukuran, dan fasilitas yang benar.

Acceptance criteria:

- **1.1** WHEN pengelola membuka `/pengelola`, THE dashboard SHALL menampilkan kartu berjudul "Data kamar yang perlu dilengkapi".
- **1.2** THE kartu SHALL mendaftar setiap kamar aktif yang bukan kamar simulasi, draf maupun terverifikasi **[turunan CR1]**, bila memenuhi minimal satu alasan berikut:
  - tanpa foto (`photos` kosong);
  - tanpa ukuran (`roomLengthM` atau `roomWidthM` kosong);
  - tanpa fasilitas (`facilities` kosong dan `otherFacilities` kosong);
  - belum diperbarui lebih dari 30 hari (`updatedAt` lebih dari 30 × 24 jam sebelum waktu hitung, atau tidak ada).
- **1.3** THE setiap baris SHALL menampilkan kode kamar dan semua alasannya sebagai teks, serta menaut ke halaman edit kamar itu (`/pengelola/kamar/{kode}`). Barisnya diurutkan menurut kode.
- **1.4** WHEN tidak ada kamar yang memenuhi alasan di 1.2, THE kartu SHALL menampilkan keterangan singkat "Semua data kamar aktif sudah lengkap.", tanpa daftar.
- **1.5** THE kamar simulasi dan kamar tidak aktif SHALL NOT dihitung di kartu ini.
- **1.6** THE kartu SHALL dihitung dari satu kali baca `listAdminRooms()` yang sama dengan bagian dashboard lain (`room-dashboard` R3.1). Tidak ada baca Firestore tambahan dan tidak ada field baru di profil kost.
- **1.7** IF Firestore tidak bisa dihubungi, THEN THE dashboard SHALL menampilkan pesan gagal yang sudah ada (`room-dashboard` R5.3), bukan kartu kosong atau keterangan "sudah lengkap".
- **1.8** WHILE layar 360 px, THE kartu SHALL muat tanpa geser ke samping, dan setiap tautan baris SHALL punya target sentuh minimal 44 px.

## Requirement 2 — Tanggal tersedia untuk kamar terisi

**User story:** Sebagai pengelola, saya ingin mencatat kapan kamar terisi akan kosong lagi, supaya calon penghuni bisa merencanakan.

Acceptance criteria:

- **2.1** THE dokumen kamar SHALL mendapat satu field opsional baru, `availableFrom`: teks tanggal `YYYY-MM-DD`, atau `null`.
  - Tanpa migrasi. Dokumen lama tanpa field ini dibaca sebagai `null`.
  - Tanpa perubahan pada dokumen atau koleksi lain.
  - Status tetap tiga nilai: `available`, `occupied`, `unconfirmed`.
- **2.2** WHEN pengelola memilih status "Terisi" di bagian Status halaman edit kamar, THE panel SHALL menampilkan isian tanggal opsional "Tersedia mulai (opsional)".
  - Isian ini tidak tampil untuk status lain.
  - Batas `min` isian adalah hari ini (WIB), batas `max` hari ini + 6 bulan kalender.
- **2.3** WHEN status disimpan bersama tanggal yang sah, THE sistem SHALL menulis `status` dan `availableFrom` dalam satu transaksi, sesuai `setRoomStatus`: `statusUpdatedAt`, `updatedAt`, dan peristiwa status tetap seperti sebelumnya.
- **2.4** WHEN status disimpan tanpa tanggal, atau status selain `occupied` disimpan, THE sistem SHALL menulis `availableFrom: null`.
- **2.5** WHEN kamar diaktifkan kembali (`reactivateRoom`, status kembali `unconfirmed`), THE sistem SHALL menulis `availableFrom: null`.
- **2.6** IF tanggal tidak berformat `YYYY-MM-DD` atau bukan tanggal kalender yang ada, THEN THE sistem SHALL menolak tanpa menulis apa pun, dengan pesan "Tanggal tersedia harus berupa tanggal yang sah (tahun-bulan-tanggal)."
- **2.7** IF tanggal lebih awal dari hari ini (WIB) atau lebih lambat dari hari ini + 6 bulan kalender **[turunan CR2]**, THEN THE sistem SHALL menolak tanpa menulis apa pun, dengan pesan yang menyebut rentang yang boleh.
- **2.8** IF tanggal dikirim bersama status selain `occupied`, THEN THE sistem SHALL menolak tanpa menulis apa pun, dengan pesan "Tanggal tersedia hanya boleh diisi untuk kamar berstatus terisi."
- **2.9** IF permintaan datang tanpa sesi pengelola atau tanpa claim admin, THEN THE aksi SHALL ditolak oleh `adminAction()` seperti aksi status lainnya.
- **2.10** WHEN gagal menyimpan, THE panel SHALL menampilkan pesan gagal, dan status serta tanggal yang tersimpan tetap tampil.

## Requirement 3 — Label "Tersedia mulai" dan pengingat tanggal lewat

**User story:** Sebagai calon penghuni, saya ingin tahu kapan kamar yang sedang terisi akan kosong.

Acceptance criteria:

- **3.1** WHEN sebuah kamar publik punya tanggal tersedia yang berlaku, THE kartu katalog dan halaman detail kamar SHALL menampilkan "Tersedia mulai {tanggal}", misalnya "Tersedia mulai 12 Januari 2027".
  - Status kamar tetap tampil sebagai "Terisi".
  - Kartu menampilkan tanggal pendek, misalnya "Tersedia mulai 12 Jan 2027".
- **3.2** IF tanggal tersedia sudah lewat (lebih awal dari hari ini WIB), status bukan `occupied`, atau status kamar simulasi, THEN THE halaman publik SHALL NOT menampilkan tanggal itu.
- **3.3** THE `PublicRoom.availableFrom` SHALL berisi tanggal tersedia yang berlaku, atau `null`, dihitung di server saat request. Halaman publik, chatbot, dan JSON-LD memakai satu aturan yang sama.
- **3.4** WHEN sebuah kamar aktif yang bukan simulasi berstatus `occupied` dan tanggal tersedianya sudah lewat, THE dashboard SHALL menampilkan pengingat "Tanggal tersedia sudah lewat, perbarui status" berisi kode kamar dan tautan ke halaman editnya.
- **3.5** THE sistem SHALL NOT mengubah status kamar secara otomatis karena tanggal tersedia.
- **3.6** THE metadata pratinjau tautan kamar SHALL NOT memuat tanggal tersedia (sama dengan `public-catalog` 18.2 untuk status).

## Requirement 4 — "Kamar lain yang mirip"

**User story:** Sebagai calon penghuni yang membuka kamar terisi, saya ingin melihat kamar tersedia yang serupa.

Acceptance criteria:

- **4.1** WHEN halaman detail kamar berstatus `occupied` atau `unconfirmed` dibuka, THE halaman SHALL menampilkan bagian "Kamar lain yang mirip" berisi paling banyak 3 kamar.
- **4.2** THE kamar yang ditampilkan SHALL memenuhi semua syarat berikut:
  - berstatus `available`;
  - kamar publik (aktif dan terverifikasi);
  - bukan kamar simulasi (data dan status);
  - bukan kamar itu sendiri;
  - `hasAc` sama dengan kamar yang dibuka;
  - punya atau tidak punya kamar mandi dalam (`private_bathroom`), sama dengan kamar yang dibuka **[turunan CR3]**.
- **4.3** THE urutan SHALL:
  1. kamar di rumah yang sama (`houseLocation`) lebih dulu;
  2. lalu selisih harga terkecil terhadap kamar yang dibuka;
  3. lalu kode kamar.

  Kamar tanpa harga diletakkan sesudah kamar berharga **[turunan CR4]**.
- **4.4** THE aturan ini SHALL sama untuk semua pengunjung, tanpa data pengunjung. Ini bukan rekomendasi personal.
- **4.5** IF tidak ada kamar yang memenuhi syarat, THEN THE bagian ini SHALL NOT tampil sama sekali.
- **4.6** IF daftar kamar gagal dibaca, THEN THE bagian ini SHALL NOT tampil, dan bagian lain halaman tetap tampil.
- **4.7** WHEN kamar yang dibuka berstatus `available`, THE halaman SHALL NOT membaca daftar kamar untuk bagian ini.

Tindak lanjut (keputusan pemilik repo, 7 Desember 2026):

- **4.8** WHEN halaman detail kamar berstatus `occupied` atau `unconfirmed` tidak punya kamar yang memenuhi 4.2, THE halaman SHALL menampilkan bagian "Kamar yang masih tersedia" sebagai gantinya, berisi paling banyak 3 kamar.
- **4.9** THE kamar di bagian "Kamar yang masih tersedia" SHALL memenuhi semua syarat berikut:
  - berstatus `available`;
  - kamar publik (aktif dan terverifikasi);
  - bukan kamar simulasi (data dan status);
  - bukan kamar itu sendiri.

  Tidak ada syarat AC atau kamar mandi.
- **4.10** THE urutan bagian "Kamar yang masih tersedia" SHALL termurah lebih dulu, lalu kode kamar. Kamar tanpa harga diletakkan sesudah kamar berharga **[turunan CR15]**.
- **4.11** IF tidak ada kamar tersedia sama sekali, atau daftar kamar gagal dibaca, THEN THE bagian "Kamar yang masih tersedia" SHALL NOT tampil, dan bagian lain halaman tetap tampil.
- **4.12** THE bagian "Kamar lain yang mirip" dan "Kamar yang masih tersedia" SHALL NOT tampil bersamaan, dan keduanya diuji e2e pada lebar 360 px dan 1280 px.

## Requirement 5 — Chatbot: fakta "tersedia mulai" (kontrak 0.20)

**User story:** Sebagai calon penghuni, saya ingin chatbot bisa menyebut kamar yang segera tersedia, tanpa menyebutnya tersedia sekarang.

Acceptance criteria:

- **5.1** THE `docs/api-contract.md` SHALL diperbarui lebih dulu, ke versi 0.20, dengan field opsional `available_from` (`YYYY-MM-DD` atau `null`) di `rooms` `POST /chat` dan `POST /chat/suggestions`.
- **5.2** THE `kost-web` SHALL mengirim `available_from` sama dengan `PublicRoom.availableFrom` (R3.3), dan `null` bila tidak ada tanggal yang berlaku.
- **5.3** THE `kost-ml` SHALL memakai `available_from` hanya untuk kamar berstatus `occupied` yang statusnya bukan simulasi, dengan tanggal tidak lebih awal dari hari ini (WIB, UTC+7 tetap). Selain itu field ini diabaikan.
- **5.4** IF `available_from` tidak berformat tanggal, THEN THE `kost-ml` SHALL menjawab 422 seperti field lain yang salah.
- **5.5** THE basis pengetahuan SHALL menyusun kalimat "Kamar {kode} tersedia mulai {tanggal}." dengan tanggal berbahasa Indonesia, misalnya "12 Januari 2027":
  - di potongan kamar itu;
  - di ringkasan ketersediaan, sebagai bagian "Segera tersedia".

  Jumlah kamar terisi tetap dihitung seperti sebelumnya.
- **5.6** THE kamar terisi dengan tanggal tersedia yang berlaku SHALL boleh disebut kodenya hanya bersama tanggal itu, sebagai kamar yang segera tersedia, dan SHALL NOT disebut tersedia sekarang.
- **5.7** IF jawaban Gemini menyebut kode kamar seperti itu tanpa tanggalnya di kalimat yang sama, atau dengan frasa "masih tersedia", "sedang tersedia", "masih kosong", atau "tersedia sekarang", THEN THE `kost-ml` SHALL mengganti jawaban dengan cadangan (`output_guard_status`), kecuali kamar itu ditanya langsung dengan kodenya (R24 tetap berlaku).
- **5.8** WHEN kamar seperti itu ditanya langsung dan Gemini tidak menyebut statusnya, THE kalimat status R24 SHALL berbunyi "Status kamar {kode}: terisi, tersedia mulai {tanggal}."
- **5.9** THE jalur hitung (`computed`) SHALL tetap hanya memakai kamar tersedia sekarang **[turunan CR5]**.
- **5.10** THE `kost-ml` SHALL di-deploy lebih dulu (penerima field baru), lalu `kost-web`. `docs/openapi.json` diekspor ulang.
- **5.11** THE evaluasi SHALL dijalankan ulang dengan Gemini sungguhan dan dilaporkan apa adanya:
  - RAG tanpa `--promote`;
  - set #1–#3;
  - percakapan dan pil;
  - kedua putaran *guardrails*.

## Requirement 6 — `sitemap.xml` dan `robots.txt`

**User story:** Sebagai pemilik repo, saya ingin Google menemukan semua halaman publik.

Acceptance criteria:

- **6.1** WHEN `GET /sitemap.xml` diminta, THE `kost-web` SHALL menjawab 200 dengan sitemap XML yang memuat:
  - `/`;
  - `/biaya-dan-aturan`, bila ada minimal satu entri FAQ publik;
  - `/kamar/{kode}` untuk setiap kamar publik yang datanya bukan simulasi, dengan `lastModified` dari `updatedAt` kamar.
- **6.2** THE semua URL di sitemap SHALL dibentuk dari `PUBLIC_BASE_URL` yang dibaca saat request.
- **6.3** THE sitemap SHALL NOT pernah memuat `/pengelola` atau halaman di bawahnya, kamar draf, kamar tidak aktif, atau kamar dengan data simulasi.
- **6.4** IF Firestore tidak bisa dihubungi, THEN THE sitemap SHALL tetap menjawab 200 dengan URL yang bisa dipastikan (minimal `/`), dan mencatat satu baris log tanpa nilai rahasia atau data kamar.
- **6.5** THE `robots.txt` SHALL tetap melarang `/pengelola` dan SHALL menyebut `Sitemap: {PUBLIC_BASE_URL}/sitemap.xml`.

## Requirement 7 — Data terstruktur JSON-LD

**User story:** Sebagai pemilik repo, saya ingin hasil pencarian Google memahami usaha dan kamar kost ini.

Acceptance criteria:

- **7.1** THE halaman utama `/` SHALL memuat satu `<script type="application/ld+json">` schema.org `LodgingBusiness` berisi:
  - nama kost;
  - URL situs;
  - alamat `PostalAddress` dengan `streetAddress` dari `KOST_ADDRESS` (dibaca saat request), `addressLocality` "Surabaya", dan `addressCountry` "ID".

  Tanpa nomor telepon, koordinat, atau tautan peta **[turunan CR6]**.
- **7.2** THE halaman kamar `/kamar/{kode}` SHALL memuat satu JSON-LD `Product` dan `Room` **[turunan CR7]** berisi nama, URL, gambar sampul bila ada, `floorSize` dalam m² bila ukuran tercatat, dan `offers`:
  - harga IDR per bulan (`UnitPriceSpecification` dengan `unitCode` `MON`);
  - ketersediaan:
    - `InStock` untuk kamar tersedia;
    - `OutOfStock` untuk kamar terisi, dengan `availabilityStarts` bila ada tanggal tersedia yang berlaku;
    - tanpa `availability` untuk kamar belum terkonfirmasi atau berstatus simulasi.
- **7.3** THE JSON-LD SHALL dibuat di server dan di-escape dengan aman. Karakter `<`, `>`, `&`, U+2028, dan U+2029 ditulis sebagai escape `\uXXXX`, sehingga teks seperti `</script>` di alamat atau nama kamar tidak bisa menutup elemen script.
- **7.4** THE JSON-LD SHALL NOT memuat data penghuni, data pengelola, kamar draf, sumber data, atau field selain yang disebut di 7.1 dan 7.2.
- **7.5** IF data kamar gagal dibaca, THEN THE halaman SHALL NOT memuat JSON-LD kamar, dan halaman gagal yang sudah ada tetap tampil.

## Requirement 8 — `GOOGLE_SITE_VERIFICATION`

**User story:** Sebagai pemilik repo, saya ingin memverifikasi situs di Google Search Console tanpa domain sendiri.

Acceptance criteria:

- **8.1** THE `kost-web` SHALL menerima env opsional `GOOGLE_SITE_VERIFICATION`. Ini token publik Search Console, bukan kunci rahasia.
- **8.2** WHEN env itu diisi, THE halaman utama `/` SHALL memuat `<meta name="google-site-verification" content="{token}">`. Halaman lain tidak memuatnya.
- **8.3** WHEN env itu kosong atau tidak ada, THE halaman utama SHALL NOT memuat tag itu.
- **8.4** IF nilainya tidak cocok dengan `^[A-Za-z0-9_-]{10,100}$` **[turunan CR8]**, THEN THE konfigurasi SHALL ditolak dengan pesan yang menyebut nama variabelnya saja, tanpa nilainya.
- **8.5** THE `CLAUDE.md` bagian 11, `web/.env.example`, dan daftar periksa env pradeploy (`docs/deploy-pratinjau.md` 5b) SHALL menyebut variabel ini sebagai opsional. Berkas env deploy tidak diubah di spec ini.

## Requirement 9 — Panduan pengelola

**User story:** Sebagai pengelola dan pemilik repo, saya ingin panduan tertulis untuk fitur baru dan langkah Google.

Acceptance criteria:

- **9.1** THE `docs/panduan-pengelola.md` SHALL menjelaskan:
  - kartu kelengkapan data;
  - isian tanggal tersedia dan pengingatnya;
  - bagian "Kamar lain yang mirip".
- **9.2** THE panduan SHALL menjelaskan cara pemilik repo mendaftarkan situs di Google Search Console: verifikasi lewat tag meta dari env, lalu kirim sitemap `[alamat situs]/sitemap.xml`.
- **9.3** THE panduan SHALL menjelaskan cara pengelola mengklaim dan mengelola sendiri Google Business Profile "Kos Umi", lalu menautkan situs. Aplikasi tidak mengelola akun Google milik UMKM.
- **9.4** THE panduan SHALL tetap lulus `web/tests/manager-guide.test.ts`:
  - teks antarmuka baru dikutip apa adanya;
  - tanpa `http(s)://`, `run.app`, email, atau nomor telepon.

## Requirement 10 — Perapian tangkapan layar dan test e2e

Acceptance criteria:

- **10.1** WHEN `npm run test:e2e` dijalankan tanpa `UPDATE_SCREENSHOTS=1`, THE test SHALL NOT menulis atau mengubah berkas di repo. Tangkapan layar ditulis ke folder keluaran test.
- **10.2** WHEN `UPDATE_SCREENSHOTS=1`, THE `web/e2e/responsive-public.spec.ts` SHALL menulis tangkapan layar ke `docs/testing/responsive-public/` seperti sebelumnya.
- **10.3** THE penyebab kegagalan sesekali dua test e2e SHALL diselidiki dan dilaporkan:
  - `photo-upload-body.spec.ts` (status `null`, `Content-Length` palsu);
  - `rooms-panel.spec.ts` (judul bagian halaman edit kamar).
- **10.4** IF penyebabnya jelas, THEN THE test SHALL diperbaiki pada penyebab itu, bukan dengan sekadar menambah waktu tunggu. Bila belum jelas, penyebab yang diketahui dicatat di catatan uji.
- **10.5** (Tindak lanjut, 7 Desember 2026.) WHEN halaman pengelola dibuka di build standalone dengan sesi pengelola dan tautannya masuk viewport, THE `kost-web` SHALL NOT menulis kode kamar, data kamar, atau data sesi ke `.next/server/route-cache` (`CLAUDE.md` bagian 11). Halaman yang diperiksa: dashboard, daftar kamar, halaman edit kamar, profil kost, FAQ, indikator, dan dua halaman promosi.
- **10.6** IF pemeriksaan 10.5 menemukan tautan yang menyebabkan penulisan seperti itu, THEN THE tautan itu SHALL memakai `prefetch={false}`, seperti tautan kartu dashboard. Buktinya berupa test e2e build standalone yang gagal sebelum perbaikan dan lulus sesudahnya.

## Requirement 11 — Chatbot: fasilitas bersama dijawab tanpa Gemini

Keputusan pemilik repo, 7 Desember 2026.

**User story:** Sebagai calon penghuni yang bertanya "kamar mana yang ada parkir", saya ingin jawaban pasti bahwa parkir adalah fasilitas bersama, bukan jawaban "belum ada info".

Acceptance criteria:

- **11.1** WHEN pesan dipetakan ke satu atau lebih fasilitas bersama yang tercatat di profil kost, THE `kost-ml` SHALL menjawab dengan templat tanpa memanggil Gemini, misalnya "Parkir motor tersedia sebagai fasilitas bersama untuk semua penghuni." Tanggapannya `reply_type: "answer"`, `generated_by: "static_faq"`, `answer_path: "fallback"`, dan `room_codes: []` **[turunan CR17]**.
- **11.2** THE pemetaan SHALL memakai aturan yang sudah ada di `chatbot-conversation` R19.1: nama fasilitas di pesan, ditulis tanpa spasi dan tanda baca, sama dengan kata-kata awal label fasilitas bersama. Contoh: "parkir" untuk "Parkir motor", "wifi" untuk "Wi-Fi bersama".
- **11.3** IF pesan menyebut seluruh kata sebuah fasilitas bersama baku yang tidak tercatat di profil, misalnya "parkir mobil" padahal yang tercatat hanya "Parkir motor", THEN THE `kost-ml` SHALL menjawab `no_data` seperti sebelumnya, termasuk aturan `no_data` beruntun yang menjadi `handoff`. Fasilitas itu SHALL NOT dicocokkan ke fasilitas bersama lain yang kata awalnya sama.
- **11.4** THE jalur ini SHALL NOT dipakai, dan alur yang sudah ada tetap berlaku, bila:
  - pesan menyebut kode kamar yang dikenal;
  - pesan memuat syarat AC, kamar mandi, harga, atau budget;
  - pesan menyebut fasilitas kamar lain atau topik lain, misalnya aturan atau biaya;
  - pesan memuat kata selain nama fasilitas dan kata pengisi tetap **[turunan CR16]**;
  - profil kost tidak ada atau tidak punya fasilitas bersama.
- **11.5** THE pil SHALL tetap memakai jalurnya sendiri. Langkah ini berjalan sesudah pil dan sebelum ringkasan aturan **[turunan CR16]**.
- **11.6** THE `docs/api-contract.md` SHALL diperbarui lebih dulu ke versi 0.21. Ini perubahan dokumen saja, skema tidak berubah.
- **11.7** THE evaluasi SHALL dijalankan ulang dengan Gemini sungguhan dan dilaporkan apa adanya:
  - set #1–#3;
  - RAG tanpa `--promote`;
  - percakapan dan pil;
  - kedua putaran *guardrails*.

## Requirement 12 — Pemeriksaan deploy

Keputusan pemilik repo, 7 Desember 2026.

Acceptance criteria:

- **12.1** WHEN `kost-web` atau `kost-ml` akan di-deploy, THE pemeriksaan pradeploy SHALL dijalankan, dan deploy hanya berjalan bila pemeriksaan itu lulus.
  - Nama dan jumlah env sesuai.
  - Tanpa BOM, variabel emulator, `PORT`, atau `GOOGLE_APPLICATION_CREDENTIALS`.
  - Daftar berkas unggahan (`gcloud meta list-files-for-upload`) tanpa:
    - `.env*` selain `.env.example`;
    - `.venv`, `node_modules`, atau `.next`;
    - berkas kunci atau kredensial;
    - data Mamikos, yaitu nama berisi `mamikos` atau `kos_surabaya`, atau berkas `.csv` yang SHA-256-nya sama dengan dataset yang tercatat di `data/data-dictionary.md`.
- **12.2** THE skrip cek live SHALL membuang `\r` dan spasi di akhir setiap nilai yang dibaca sebelum menyamarkannya.
- **12.3** THE skrip cek live SHALL memeriksa setiap keluaran sebelum dicetak. IF keluaran memuat nomor proyek, nomor WhatsApp, alamat, koordinat, atau tautan Maps, THEN THE skrip SHALL hanya mencetak penanda bahwa keluaran ditahan, dengan nama jenis nilainya, tanpa nilainya.
- **12.4** THE hasil pemeriksaan pradeploy dan cek live SHALL dilaporkan di `docs/testing/gcp-deployment.md`, tanpa nilai env.
