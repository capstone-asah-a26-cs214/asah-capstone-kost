# Requirements — admin-auth

> **Status:** disetujui pemilik repo, 22 November 2026, dengan jawaban di bagian "Jawaban pemilik repo". Design disetujui pada tanggal yang sama; kriteria 1.9 ditambahkan dari jawaban atas design. Tasks ada di `tasks.md`.
>
> **Perubahan 23 November 2026, disetujui pemilik repo pada tanggal yang sama:** kriteria 1.10, 6.5, dan 6.6 ditambahkan dari arahan tampilan pemilik repo (`docs/tampilan.md`).
>
> **Pemilik spec:** Fawwaz (`CLAUDE.md` bagian 3).
>
> **Sumber:** tabel indikator (bagian B) dan rencana pengujian (bagian F) di `docs/project-plan.md`; `CLAUDE.md` bagian 4, 6, 7, 8, 11, dan 12; `docs/keputusan.md`; `docs/api-contract.md` bagian 1.3; requirements, design, dan berkas bukti spec `project-foundation` (`.kiro/specs/project-foundation/`, `docs/testing/project-foundation-bukti.md`).
>
> **Format:** acceptance criteria memakai EARS. Kata kunci `WHEN`, `IF`, `THEN`, `WHILE`, `WHERE`, dan `SHALL` tetap berbahasa Inggris. Subjek "THE SYSTEM" diganti nama halaman, form, atau aksi yang diuji.
>
> **Penanda:**
>
> - **[turunan]**: rincian yang saya tetapkan supaya kriteria bisa diuji, tidak berasal dari pemilik repo atau UMKM. Berstatus asumsi sampai dikonfirmasi.
> - **[asumsi]**: dugaan tentang keadaan UMKM atau pemakaian, bukan fakta. Diuji saat demo atau dikonfirmasi lewat pertanyaan di akhir berkas.
> - **[belum terverifikasi]**: bergantung pada perilaku pustaka atau layanan yang belum dibuktikan; dibuktikan saat task dikerjakan.
> - **[nyata]**: tidak bisa dibuktikan di Firebase Emulator Suite; spec yang membuktikannya disebut.
> - **(Jawaban n)**: kriteria ini mengikuti jawaban pemilik repo nomor n di akhir berkas.
> - "`project-foundation` n.m" menunjuk kriteria spec 1. Perilaku itu sudah ada dan diuji di sana; spec ini memakainya, tidak menulisnya ulang.
>
> **Hasil uji:** 10 dari 10 task selesai (23 November 2026); bukti per kriteria ada di `docs/testing/admin-auth.md` (R2.7, R2.9, R3.4, dan R6.3 lulus sebagian; R3.8 dan R5.4 **[nyata]** menunggu `gcp-deployment`; alur utama R6.3 selesai di `public-catalog` task 13).

## Cakupan

Termasuk:

- Halaman `/pengelola/masuk`: form masuk dengan email dan kata sandi lewat Firebase Authentication di browser, lalu penukaran ID token menjadi cookie sesi lewat aksi yang sudah ada.
- "Lupa kata sandi" di halaman masuk.
- Tombol "Keluar" di halaman panel.
- Pesan error yang jelas untuk setiap kegagalan masuk, lupa kata sandi, dan keluar.
- Separuh `project-foundation` 2.8 yang tertunda: nilai `FIREBASE_WEB_API_KEY` dan `FIREBASE_AUTH_DOMAIN` hanya dikirim ke `/pengelola/masuk`.
- Halaman yang menampilkan teks `project-foundation` 8.18.

Tidak termasuk:

- Pendaftaran akun. Akun pengelola hanya dibuat lewat `npm run create-admin` (`project-foundation` Requirement 10).
- Mematikan pendaftaran di proyek Firebase sungguhan (`project-foundation` 8.15, **[nyata]**, spec `gcp-deployment`).
- Akun untuk calon penghuni, login media sosial, atau metode masuk lain (`CLAUDE.md` bagian 6; `docs/keputusan.md`, "Metode masuk dan masa sesi").
- Dashboard di `/pengelola` (spec `room-dashboard`) dan halaman kamar pengelola (spec `room-management`).
- Pengelolaan banyak pengguna, peran selain admin, atau pengubahan email dan kata sandi dari aplikasi.
- Pencatatan siapa yang mengubah data. Ada satu akun pengelola **[asumsi]** (Jawaban 3).

## Dibangun di atas `project-foundation`

| Mekanisme | Kriteria `project-foundation` | Dipakai spec ini untuk |
| --- | --- | --- |
| Aksi tukar token `exchangeIdToken` | 8.1 sampai 8.4, 8.16 | Form masuk mengirim ID token ke aksi ini; aturan 5 menit, claim `admin`, dan cookie `__session` tidak diubah. |
| `getSession`, `proxy.ts`, halaman panel | 8.5, 8.8 sampai 8.11, 8.19 | Pengalihan ke halaman masuk dan halaman gagal saat sesi tidak bisa diperiksa sudah ada. |
| Aksi keluar `signOut` | 8.6, 8.7, 8.17, 9.17 | Tombol "Keluar" memanggil aksi ini. |
| `signOutNoticeFor` | 8.18 | Halaman masuk menampilkan hasil fungsi ini saja. |
| `adminAction()` dan test penjaganya | 9.1 sampai 9.19 | Aksi baru di panel, bila ada, otomatis ikut test penjaga. |
| Skrip `create-admin` | 10.1 sampai 10.12 | Satu-satunya cara membuat akun dan claim `admin`. |
| `web/lib/firebase-client.ts` hanya diimpor form masuk | 1.8 | Berkas itu dibuat di spec ini; aturan lint-nya sudah ada. |
| Rahasia, log, dan nilai Firebase web | 2.8, 2.9, 2.11 | Halaman masuk memakai kedua pengenal publik itu; tidak ada nilai lain yang dikirim. |

## Istilah

| Istilah | Arti |
| --- | --- |
| Form masuk | Form email dan kata sandi di `/pengelola/masuk`. |
| Form lupa kata sandi | Form satu kolom email di `/pengelola/masuk` untuk meminta email atur ulang kata sandi. |
| Halaman panel | Halaman di bawah `/pengelola` selain `/pengelola/masuk`. |
| Pesan tetap | Teks milik aplikasi yang sama untuk semua keadaan yang disebut, tanpa isi dari masukan pengguna. |
| Sesi pengelola yang sah, sesi tidak bisa diperiksa | Seperti di `project-foundation`, bagian "Istilah". |

## Requirement 1 — Halaman masuk

**User story:** Sebagai pengelola, saya ingin satu halaman masuk yang jelas di HP saya, supaya saya bisa masuk tanpa bantuan dan tidak tersesat ke pintu pendaftaran.

Kondisi lulus dari Project Plan: baris "Login dan logout pengelola" (bagian B) dan baris "Login, logout dan hak akses" (bagian F).

Acceptance criteria:

- **1.1** WHEN `/pengelola/masuk` diminta, THE halaman SHALL menampilkan form masuk dengan kolom email, kolom kata sandi, tombol masuk, dan tautan atau tombol "Lupa kata sandi", tanpa tautan, tombol, atau teks untuk mendaftar.
- **1.2** THE halaman masuk SHALL bisa dibuka tanpa sesi dan SHALL tidak membaca Firestore, Cloud Storage, atau data pengelola apa pun.
- **1.3** THE nilai `FIREBASE_WEB_API_KEY` dan `FIREBASE_AUTH_DOMAIN` SHALL dibaca dari konfigurasi di server saat request dan SHALL hanya dikirim di HTML dan aset halaman `/pengelola/masuk`. IF halaman publik atau halaman panel memuat salah satu nilai itu, THEN THE test e2e SHALL gagal. Ini menyelesaikan separuh `project-foundation` 2.8 yang tertunda.
- **1.4** WHEN `/pengelola/masuk` diminta dengan parameter `keluar`, THE halaman SHALL menampilkan hanya teks yang dikembalikan `signOutNoticeFor`, dan tidak menampilkan apa pun untuk nilai lain (`project-foundation` 8.18).
- **1.5** THE halaman masuk SHALL dikirim dengan `noindex` dan SHALL tidak disimpan cache bersama. **[turunan]**
- **1.6** WHILE permintaan membawa sesi pengelola yang sah, WHEN `/pengelola/masuk` diminta tanpa parameter `keluar`, THE `kost-web` SHALL mengalihkan ke `/pengelola`. Ditetapkan pemilik repo, 22 November 2026 (Jawaban 1).
- **1.7** IF sesi tidak bisa diperiksa saat `/pengelola/masuk` diminta, THEN THE halaman SHALL tetap menampilkan form masuk dan SHALL tidak menghapus cookie. **[turunan]**
- **1.8** IF JavaScript tidak berjalan di browser, THEN THE halaman masuk SHALL menampilkan keterangan bahwa masuk membutuhkan JavaScript, dan SHALL tidak mengirim email atau kata sandi ke `kost-web`. **[turunan]**
- **1.9** THE SDK Firebase Authentication untuk browser SHALL hanya dimuat di `/pengelola/masuk`. IF halaman publik atau halaman panel memuat chunk JS hasil build yang berisi SDK itu, THEN THE test yang memeriksa hasil build SHALL gagal. Ditetapkan pemilik repo, 22 November 2026, sebagai syarat persetujuan design A4; cara test-nya di design (A10).
- **1.10** THE halaman masuk SHALL menampilkan, di bawah form, keterangan bahwa halaman ini hanya untuk pengelola dan tautan "Lihat katalog kamar" ke `/`, tanpa sesi dan tanpa JavaScript. Dari arahan tampilan (`docs/tampilan.md`); teks keterangannya **[turunan]**.

## Requirement 2 — Masuk dengan email dan kata sandi

**User story:** Sebagai pengelola, saya ingin masuk dengan email dan kata sandi lalu langsung tiba di panel, dan tahu persis apa yang salah bila gagal, supaya saya tidak menebak-nebak.

Kondisi lulus dari Project Plan: baris "Login dan logout pengelola" (bagian B: kredensial valid berhasil masuk; kredensial salah ditolak) dan baris "Login, logout dan hak akses" (bagian F: mencoba akun benar dan salah).

Acceptance criteria:

- **2.1** WHEN pengelola mengirim email dan kata sandi yang benar untuk akun dengan claim `admin`, THE form masuk SHALL masuk lewat Firebase Authentication di browser, mengirim ID token-nya ke `exchangeIdToken`, dan pengelola SHALL tiba di `/pengelola` dengan cookie `__session` terpasang (`project-foundation` 8.1).
- **2.2** WHILE permintaan masuk sedang diproses, THE form masuk SHALL menampilkan status memuat dan SHALL tidak mengirim permintaan kedua bila tombol ditekan lagi.
- **2.3** IF email tidak terdaftar atau kata sandi salah, THEN THE form masuk SHALL menampilkan satu pesan tetap yang sama untuk keduanya, tanpa menyebut bagian mana yang salah, dan tidak ada cookie yang terpasang (`project-foundation` 8.12).
- **2.4** IF kolom email kosong atau tidak berformat email, atau kolom kata sandi kosong, THEN THE form masuk SHALL menampilkan pesan pada kolom itu dan SHALL tidak menghubungi Firebase Authentication.
- **2.5** IF akun berhasil masuk di Firebase Authentication tetapi tidak punya claim `admin`, THEN THE form masuk SHALL menampilkan `message` dari `exchangeIdToken`, tidak ada cookie yang terpasang, dan status login Firebase di browser SHALL dibuang (`project-foundation` 8.4, 8.13).
- **2.6** IF Firebase Authentication di browser tidak terjangkau, THEN THE form masuk SHALL menampilkan pesan untuk memeriksa sambungan dan mencoba lagi, dan isian email SHALL tetap ada.
- **2.7** IF Firebase Authentication menolak karena terlalu banyak percobaan, THEN THE form masuk SHALL menampilkan pesan bahwa masuk sedang dibatasi dan bisa dicoba lagi nanti. **[turunan]**
- **2.8** IF akun dinonaktifkan di Firebase Authentication, THEN THE form masuk SHALL menampilkan pesan untuk menghubungi pemilik proyek. **[turunan]**
- **2.9** IF `exchangeIdToken` mengembalikan hasil gagal, termasuk `SERVICE_UNAVAILABLE` (`project-foundation` 8.16), `UNAUTHENTICATED` karena waktu masuk lebih dari 5 menit (8.3), atau `INTERNAL_ERROR`, THEN THE form masuk SHALL menampilkan `message` dari hasil itu dan status login Firebase di browser SHALL dibuang.
- **2.10** THE form masuk SHALL menyimpan status login Firebase hanya di memori dan SHALL membuangnya setelah cookie terpasang atau setelah gagal (`project-foundation` 8.13). WHEN masuk selesai, berhasil maupun gagal, THE `localStorage`, `sessionStorage`, dan IndexedDB halaman itu SHALL tidak memuat token atau data akun Firebase.
- **2.11** THE kata sandi SHALL hanya dikirim dari browser ke Firebase Authentication, tidak pernah ke `kost-web`, dan THE `kost-web` SHALL tidak menulis email, kata sandi, atau token ke log (`project-foundation` 2.11).
- **2.12** THE kolom email dan kata sandi SHALL punya label yang terlihat dan atribut `autocomplete` yang sesuai (`username` dan `current-password`), sehingga pengelola alat kata sandi di HP bisa mengisinya. **[turunan]**
- **2.13** WHEN pesan gagal ditampilkan, THE pesan SHALL diumumkan sebagai peringatan (`role="alert"`) dan SHALL tidak memuat isi email atau kata sandi yang diketik. **[turunan]**
- **2.14** THE kolom kata sandi SHALL punya tombol "Tampilkan kata sandi" yang bisa ditekan di layar 360 px. WHEN tombol itu ditekan, THE kata sandi SHALL terlihat dan label tombol SHALL berganti menjadi "Sembunyikan kata sandi"; WHEN ditekan lagi, THE kata sandi SHALL tersembunyi kembali. THE tombol SHALL tidak mengirim form. Ditetapkan pemilik repo, 22 November 2026 (Jawaban 4); bentuk tombol dan labelnya **[turunan]**.

## Requirement 3 — Lupa kata sandi

**User story:** Sebagai pengelola yang lupa kata sandi, saya ingin meminta email atur ulang dari halaman masuk, supaya saya tidak bergantung pada pemilik proyek untuk masuk lagi.

Kondisi lulus dari Project Plan: baris "Login dan logout pengelola" (bagian B: pengelola dengan kredensial valid berhasil masuk). Fitur ini wajib menurut `project-foundation` 10.11, karena `create-admin` tidak mengirim ulang email ke akun yang sudah punya kata sandi (10.2).

Acceptance criteria:

- **3.1** WHEN pengelola memilih "Lupa kata sandi", mengetik email berformat sah, lalu mengirim, THE form lupa kata sandi SHALL meminta Firebase Authentication mengirim email atur ulang kata sandi ke alamat itu (`project-foundation` 10.11).
- **3.2** WHEN permintaan itu diterima Firebase Authentication, THE form SHALL menampilkan satu pesan tetap yang sama untuk email terdaftar maupun tidak terdaftar, yang menyatakan bahwa tautan dikirim bila email itu terdaftar. **[turunan]**
- **3.3** IF email kosong atau tidak berformat email, THEN THE form lupa kata sandi SHALL menampilkan pesan pada kolom itu dan SHALL tidak menghubungi Firebase Authentication.
- **3.4** IF Firebase Authentication tidak terjangkau atau menolak karena terlalu banyak percobaan, THEN THE form lupa kata sandi SHALL menampilkan pesan gagal yang menyarankan mencoba lagi, dan SHALL tidak menampilkan pesan berhasil.
- **3.5** WHILE permintaan sedang diproses, THE form lupa kata sandi SHALL menampilkan status memuat dan tidak mengirim permintaan kedua.
- **3.6** WHEN permintaan lupa kata sandi dikirim ke emulator Authentication, THE emulator SHALL mencatat satu kode `PASSWORD_RESET` untuk email terdaftar dan tidak satu pun untuk email yang tidak terdaftar, sementara layar menampilkan pesan yang sama untuk keduanya.
- **3.7** THE form lupa kata sandi SHALL tidak membuat akun, tidak mengubah claim, dan tidak menampilkan atau mencatat kode atau tautan atur ulang.
- **3.8** **[nyata]** WHEN form lupa kata sandi dipakai di proyek sungguhan, THE email SHALL tiba di kotak masuk pengelola, dan tautannya SHALL bisa dipakai untuk mengatur kata sandi baru lalu masuk di `/pengelola/masuk`. Dibuktikan di spec `gcp-deployment` bersama `project-foundation` 10.9. Sebelum itu, template email atur ulang diubah ke bahasa Indonesia di konsol Firebase, juga di spec `gcp-deployment` (Jawaban 2).

## Requirement 4 — Keluar

**User story:** Sebagai pengelola, saya ingin keluar dari panel dengan satu tombol, supaya HP yang dipinjam orang lain tidak bisa membuka halaman pengelola.

Kondisi lulus dari Project Plan: baris "Login dan logout pengelola" (bagian B: logout mengakhiri sesi sehingga halaman terlindungi tidak dapat digunakan kembali tanpa login) dan baris "Login, logout dan hak akses" (bagian F: logout dan membuka kembali halaman yang muncul setelah logout).

Acceptance criteria:

- **4.1** THE setiap halaman panel SHALL menampilkan tombol "Keluar" yang memanggil aksi `signOut` (`project-foundation` 8.6).
- **4.2** WHILE aksi keluar sedang diproses, THE tombol "Keluar" SHALL menampilkan status memuat dan tidak memanggil aksi kedua kali.
- **4.3** WHEN aksi keluar selesai, THE pengelola SHALL tiba di `/pengelola/masuk`, dengan teks `project-foundation` 8.18 bila hanya perangkat ini yang keluar (8.17).
- **4.4** WHEN setelah keluar pengelola menekan tombol Kembali di browser atau membuka lagi alamat halaman panel, THE `kost-web` SHALL mengalihkan ke `/pengelola/masuk` dan THE browser SHALL tidak menampilkan data panel dari cache (`project-foundation` 8.7, 8.19).
- **4.5** IF aksi keluar mengembalikan hasil gagal, THEN THE halaman SHALL menampilkan `message` dari hasil itu dan tombol "Keluar" SHALL bisa ditekan lagi.

## Requirement 5 — Tanpa pendaftaran dan tanpa akses tanpa izin

**User story:** Sebagai pemilik proyek, saya ingin tidak ada jalan membuat akun dari aplikasi dan tidak ada halaman pengelola yang terbuka tanpa masuk, supaya hanya pengelola yang bisa mengubah data kamar.

Kondisi lulus dari Project Plan: baris "Login dan logout pengelola" (bagian B: pengunjung tidak dapat mengakses endpoint pengelolaan tanpa autentikasi), baris "Login, logout dan hak akses" (bagian F: akses endpoint admin tanpa sesi), dan baris risiko "Hosting publik, model gagal atau data yang diakses tanpa izin" (bagian E).

Acceptance criteria:

- **5.1** THE `kost-web` SHALL tidak menyediakan halaman, aksi, tautan, atau tombol untuk mendaftar (`project-foundation` 10.8).
- **5.2** THE kode di `web` SHALL tidak memanggil fungsi Firebase Authentication yang membuat akun, dan IF ada pemanggilan seperti itu, THEN THE test statis SHALL gagal dan menyebut berkasnya. **[turunan]**
- **5.3** WHEN halaman panel dibuka tanpa sesi lewat browser di lebar 360 px, THE pengelola SHALL tiba di `/pengelola/masuk` tanpa melihat data panel (`project-foundation` 8.5, 8.10; diuji ulang lewat layar).
- **5.4** **[nyata]** IF klien mencoba mendaftarkan akun lewat Firebase Authentication di proyek sungguhan, THEN THE proyek SHALL menolaknya (`project-foundation` 8.15). Dibuktikan di spec `gcp-deployment`.

## Requirement 6 — Tampilan dan alur utama

**User story:** Sebagai pengelola yang memakai HP, saya ingin semua layar masuk, lupa kata sandi, dan keluar terbaca di layar kecil dan selalu memberi tahu apa yang sedang terjadi.

Kondisi lulus dari Project Plan: baris "Aplikasi web online" (bagian B: seluruh alur utama dapat digunakan melalui browser HP; status loading, berhasil, dan gagal jelas) dan baris "Serving model dan aplikasi online" (bagian F: admin terlindungi; status memuat, berhasil, atau gagal terlihat jelas).

Acceptance criteria:

- **6.1** THE halaman masuk, form lupa kata sandi, dan tombol keluar SHALL bisa dipakai pada lebar layar 360 px tanpa gulir mendatar, dan diuji dengan Playwright pada lebar itu (`CLAUDE.md` bagian 7).
- **6.2** THE setiap form di spec ini SHALL menampilkan status memuat, berhasil, dan gagal.
- **6.3** THE test Playwright alur utama SHALL berjalan pada lebar 360 px dari masuk, menyimpan kamar, sampai katalog publik menampilkan perubahannya (`project-foundation` 21.8). Bagian spec ini adalah masuk dan keluar; test lengkapnya ditulis di spec `public-catalog` (Jawaban 5).
- **6.4** THE test e2e spec ini SHALL memakai akun buatan di emulator Authentication dengan domain uji, dan SHALL tidak menulis email atau kata sandi sungguhan di repo.
- **6.5** THE halaman masuk, form lupa kata sandi, dan kepala panel SHALL memenuhi kontras teks minimal 4,5:1 dan kontras batas komponen interaktif minimal 3:1 seperti `public-catalog` 7.7 dan 7.8, dengan pasangan warna di `docs/tampilan.md`. Ditetapkan pemilik repo, 23 November 2026.
- **6.6** THE setiap tautan dan tombol mandiri di halaman masuk, form lupa kata sandi, dan kepala panel SHALL setinggi minimal 44 px, dan tombol "Masuk" 48 sampai 52 px. Dari arahan tampilan (`docs/tampilan.md`).

## Kriteria [layar] `project-foundation` yang dipenuhi spec ini

| Kriteria `project-foundation` | Kriteria di sini |
| --- | --- |
| 2.8 (separuh: nilai Firebase web hanya di `/pengelola/masuk`) | 1.3 |
| 8.12 | 2.3 |
| 8.13 | 2.5, 2.9, 2.10 |
| 8.18 (halaman yang menampilkan teksnya) | 1.4, 4.3 |
| 10.11 | 3.1 sampai 3.8 |
| 21.8 (bagian masuk dan keluar) | 6.3 |

## Kasus gagal

| Kategori | Kriteria |
| --- | --- |
| Input salah | 2.3, 2.4, 3.3 |
| Akses tanpa izin | 2.5, 4.4, 5.1 sampai 5.4 |
| Data kosong | 2.4, 3.3 (kolom kosong); 3.2 (email tidak terdaftar) |
| Layanan luar mati | 1.7, 2.6, 2.7, 2.9, 3.4 |
| Lain-lain | 1.8 (JavaScript mati), 2.8 (akun dinonaktifkan), 4.5 (keluar gagal) |

## Keterlacakan

| Requirement | Baris Project Plan | `project-foundation` |
| --- | --- | --- |
| 1 | B "Login dan logout pengelola"; F "Login, logout dan hak akses" | 1.8, 2.8, 8.18; 1.9 dari jawaban pemilik repo atas design |
| 2 | B "Login dan logout pengelola"; F "Login, logout dan hak akses" | 8.1 sampai 8.4, 8.12, 8.13, 8.16, 2.11 |
| 3 | B "Login dan logout pengelola" | 10.2, 10.9, 10.11 |
| 4 | B "Login dan logout pengelola"; F "Login, logout dan hak akses" | 8.6, 8.7, 8.17, 8.18, 8.19 |
| 5 | B "Login dan logout pengelola"; F "Login, logout dan hak akses"; E risiko hosting | 8.5, 8.10, 8.15, 10.8 |
| 6 | B "Aplikasi web online"; F "Serving model dan aplikasi online" | 21.8 |

## Asumsi

- **[asumsi]** Pengelola memakai satu akun pengelola, yang dibuat pemilik proyek dengan `create-admin` (Jawaban 3). Karena itu tidak ada pencatatan siapa yang mengubah data.
- **[asumsi]** Pengelola masuk dari browser HP yang mendukung JavaScript dan cookie.
- **[asumsi]** Pesan dari Firebase Authentication di browser dikenali dari kode error-nya, bukan dari teksnya. Daftar kode yang dipakai **[belum terverifikasi]** untuk versi paket `firebase` di `web/package.json` dan dibuktikan di design.

## Jawaban pemilik repo (22 November 2026)

Nomor mengikuti pertanyaan yang diajukan bersama draf requirements ini.

1. Pengalihan bila sudah masuk: pengelola yang sudah masuk dialihkan dari `/pengelola/masuk` ke `/pengelola` (1.6).
2. Email atur ulang: template email atur ulang diubah ke bahasa Indonesia di konsol Firebase pada spec `gcp-deployment` (3.8). Butir ini masuk daftar yang dibawa ke spec itu di `docs/testing/project-foundation-bukti.md`.
3. Jumlah akun: satu akun pengelola **[asumsi]**; tidak ada pencatatan siapa yang mengubah data (Cakupan, Asumsi).
4. Tombol "tampilkan kata sandi": ada (2.14).
5. Letak test alur utama 21.8: spec `public-catalog` (6.3).
