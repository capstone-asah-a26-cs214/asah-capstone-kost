# Design — admin-auth

> **Status:** ditulis 22 November 2026 dan disetujui pemilik repo pada tanggal yang sama, dengan jawaban di bagian akhir. Requirements disetujui pemilik repo pada tanggal yang sama. Tasks ada di `tasks.md`.
>
> **Perubahan 23 November 2026, disetujui pemilik repo pada tanggal yang sama:** bagian "Arahan tampilan", serta A13 dan A14, dari arahan tampilan pemilik repo (`docs/tampilan.md`).
>
> **Judul bagian:** judul tingkat dua memakai nama baku Kiro dalam bahasa Inggris, seperti `project-foundation/design.md`. Isinya berbahasa Indonesia.
>
> **Penanda:**
>
> - **[turunan]**: rincian yang saya tetapkan supaya requirement bisa dikerjakan dan diuji. Nomornya **A1**, **A2**, dan seterusnya, di tabel "Rincian turunan"; awalan A membedakannya dari T1 sampai T66 di spec `project-foundation`. A1 sampai A10 diterima pemilik repo, 22 November 2026 (A10 menyusul pada hari yang sama); A11 dan perubahan A2 ditetapkan pemilik repo, 23 November 2026.
> - **[asumsi]** dan **[belum terverifikasi]**: seperti di `requirements.md` spec ini.
> - "`project-foundation` n.m" menunjuk kriteria spec 1; "Rn.m" menunjuk kriteria `requirements.md` spec ini.
>
> **Yang diperiksa (22 November 2026):** kode di `web` pada commit `1ceba7f`; paket `firebase` 13.4.0 dan `@firebase/auth` 1.13.11 yang terpasang di `web/node_modules`; `project-foundation/design.md`, bagian "Alur login pengelola" dan "`adminAction()`".
>
> **Hasil uji:** 10 dari 10 task selesai (23 November 2026); bukti per kriteria ada di `docs/testing/admin-auth.md`. Bagian "Testing Strategy" tetap rencananya.

## Overview

Spec ini membuat layar di atas mekanisme sesi yang sudah ada di spec 1:

- halaman `/pengelola/masuk` dengan form masuk, form lupa kata sandi, dan tombol tampilkan kata sandi;
- modul Firebase Authentication di browser, `web/lib/firebase-client.ts`;
- tombol "Keluar" dan kepala panel di semua halaman panel;
- separuh `project-foundation` 2.8: nilai Firebase web hanya dikirim ke halaman masuk.

Yang tidak diubah: `exchangeIdToken`, `signOut`, `getSession`, `requireAdmin`, `AdminGate`, `proxy.ts`, cookie `__session`, dan skrip `create-admin`. Tidak ada koleksi Firestore, field, route API, atau Server Action baru.

## Architecture

```mermaid
sequenceDiagram
    participant P as Pengelola (browser)
    participant W as kost-web
    participant A as Firebase Authentication

    P->>W: GET /pengelola/masuk
    W->>W: getSession()
    alt sesi sah
        W-->>P: alihkan ke /pengelola (R1.6)
    else tanpa sesi atau sesi tidak bisa diperiksa
        W-->>P: halaman masuk + konfigurasi klien (hanya di sini)
    end
    P->>A: signInWithEmailAndPassword (status di memori)
    alt ditolak Authentication
        A-->>P: kode error
        P->>A: signOut klien
        P->>P: pesan dari sign-in-messages
    else berhasil
        A-->>P: ID token
        P->>A: signOut klien, sebelum penukaran (A12)
        P->>W: Server Action exchangeIdToken(idToken)
        W-->>P: cookie __session + alihkan ke /pengelola, atau hasil gagal
    end
```

Aturan batas:

- Email dan kata sandi hanya dikirim dari browser ke Firebase Authentication (R2.11). `kost-web` hanya menerima ID token.
- `web/lib/firebase-client.ts` hanya diimpor `web/components/sign-in/login-form.tsx`. Aturan lint spec 1 (1.8) di `web/eslint.config.mjs` sudah mengizinkan tepat pola `components/**/login-form.tsx`, jadi aturan itu tidak diubah.
- SDK Firebase browser hanya dimuat di `/pengelola/masuk`, tidak di halaman publik dan tidak di halaman panel (R1.9; syarat pemilik repo untuk A4). Test hasil build di "Testing Strategy" membuktikannya **[turunan A10]**.
- Halaman masuk tidak membaca Firestore atau Cloud Storage (R1.2). Satu-satunya panggilan server adalah `getSession()`.

## Components and Interfaces

### Arahan tampilan

Ditambahkan 23 November 2026 dari arahan tampilan pemilik repo, dan disetujui pemilik repo pada tanggal yang sama. Warna, huruf, bentuk, ikon, dan susunan layar mengikuti `docs/tampilan.md`. Token, huruf, `web/components/ui/icons.tsx`, dan `web/components/ui/status-pill.tsx` dibuat di `public-catalog` task 4a. Spec ini hanya memakainya, di task 10.

- **Halaman masuk (A14):**
  - ikon rumah di kotak aksen, judul "Masuk pengelola", dan satu kalimat;
  - kartu putih berisi kolom email, kolom kata sandi dengan tombol ikon mata, kotak error, tombol "Masuk" selebar kartu, dan tombol teks "Lupa kata sandi?";
  - di bawah kartu: keterangan "Halaman ini hanya untuk pengelola Kost Umik Susi." **[turunan]** dan tautan "Lihat katalog kamar" ke `/` (R1.10).

  Keterangan dan tautan berada di kerangka halaman, di luar Suspense, sehingga tetap tampil tanpa JavaScript.
- **Kepala panel (A13):** latar gelap berisi tautan ke `/pengelola` dengan label kecil "Pengelola" dan "Kost Umik Susi", tautan "Kamar", dan tombol "Keluar" bergaris.
- Kontras (R6.5) dibuktikan `web/tests/design-tokens.test.ts` dari `public-catalog` task 4a. Target sentuh (R6.6) dibuktikan test e2e spec ini.

### Halaman `/pengelola/masuk`

`web/app/pengelola/masuk/page.tsx`, komponen server. Halaman ini berada di luar route group `(panel)`, jadi tidak memakai `AdminGate` dan tidak ikut test penjaga halaman panel.

- Metadata: `robots: { index: false, follow: false }` (R1.5).
- Kerangka halaman (judul, `<noscript>`) dirender lebih dulu. Bagian yang membaca request (`getSession`, `searchParams`, konfigurasi) berada di dalam `<Suspense>` dengan tampilan memuat, seperti halaman panel.
- `getSession()`:
  - `valid` dan tanpa parameter `keluar`: `redirect(PANEL_PATH)` (R1.6). Karena streaming sudah dimulai, pengalihan ini terjadi di browser, sama seperti `requireAdmin()` di spec 1;
  - `none`: form ditampilkan. Halaman ini tidak menghapus cookie, karena halaman tidak bisa memasang header sesudah streaming dimulai;
  - `unavailable`: form tetap ditampilkan, dengan cookie tidak dihapus (R1.7).
- Parameter `keluar`: teks hanya dari `signOutNoticeFor(searchParams.keluar)` di `web/lib/sign-out-notice.ts` (R1.4). Parameter itu juga mencegah pengalihan, supaya pemberitahuan keluar tetap terbaca.
- `Cache-Control`: halaman dinamis mendapat `no-store` dari Next.js, seperti halaman panel (`project-foundation` design, "Cache halaman panel"). Test e2e memeriksanya (R1.5).

### Konfigurasi klien

`web/lib/server/sign-in-config.ts` (baru, `server-only`):

```ts
export type SignInClientConfig = {
  apiKey: string;            // FIREBASE_WEB_API_KEY
  authDomain: string;        // FIREBASE_AUTH_DOMAIN
  authEmulatorUrl: string | null;
};
export function getSignInClientConfig(env?: Env): SignInClientConfig;
```

- Nilai dibaca dari `getConfig()` saat request (R1.3, `project-foundation` 2.7). Tidak ada `NEXT_PUBLIC_*`.
- `authEmulatorUrl` berisi `http://{FIREBASE_AUTH_EMULATOR_HOST}` hanya bila variabel itu terpasang **[turunan A1]**. Browser butuh alamat emulator untuk test e2e. Di Cloud Run variabel itu tidak pernah ada, karena `startup-check.ts` dan `config.ts` menolak mulai bila ada (`project-foundation` 3.7).
- Objek ini diberikan sebagai props ke form, sehingga hanya muncul di HTML dan payload RSC halaman masuk (R1.3).

### Modul browser `web/lib/firebase-client.ts`

Dibuat di spec ini (`project-foundation` 1.8). Modul ini bukan komponen, jadi tidak memakai direktif `"use client"`; satu-satunya pengimpornya, `login-form.tsx`, adalah komponen klien.

```ts
export function signInAndExchange(config: SignInClientConfig, email: string, password: string): Promise<SignInOutcome>;
export function requestPasswordReset(config: SignInClientConfig, email: string): Promise<ResetOutcome>;
```

- Inisialisasi malas di dalam fungsi, bukan saat modul dimuat, supaya tidak ada yang berjalan saat render di server **[turunan A5]**. App diberi nama sendiri (`kost-admin-auth`), dan dibuat sekali per halaman.
- `initializeAuth(app, { persistence: inMemoryPersistence })`, bukan `getAuth`, supaya status login tidak disimpan di `localStorage`, `sessionStorage`, atau IndexedDB (R2.10, `project-foundation` 8.13). Satu-satunya penyimpanan yang dibuat SDK adalah IndexedDB `firebase-heartbeat-database` milik `@firebase/app`, berisi tanggal dan versi SDK, tanpa token dan data akun; SDK tidak bisa mematikannya. Ditemukan di task 5 (23 November 2026) **[turunan A11]**.
- `connectAuthEmulator(auth, authEmulatorUrl, { disableWarnings: true })` bila `authEmulatorUrl` terisi.
- `signInAndExchange`:
  1. `signInWithEmailAndPassword`;
  2. `user.getIdToken()`;
  3. `signOut(auth)` klien di `finally` blok langkah 1 dan 2, apa pun hasilnya, jadi selalu sebelum penukaran (R2.5, R2.9, R2.10) **[turunan A12]**. Keluar dari klien tidak mencabut ID token, jadi penukaran tetap berjalan;
  4. `exchangeIdToken(idToken)` dari `web/app/pengelola/masuk/actions.ts`. Bila berhasil, aksi itu memasang cookie dan mengalihkan; Next.js menjalankan pengalihan itu di browser.

  Design semula menaruh `signOut` di `finally` sesudah penukaran. Karena pengalihan yang berhasil tidak kembali ke fungsi sebelum halaman berpindah, `signOut` dipindah ke sebelum penukaran, di `finally` blok masuk, sehingga jalur berhasil dan gagal sama-sama keluar dari klien.
- Hasilnya `{ ok: true }` atau `{ ok: false, message, field? }`. Pesan dari Firebase diterjemahkan oleh `sign-in-messages.ts`; pesan dari `exchangeIdToken` dipakai apa adanya (R2.5, R2.9).
- `requestPasswordReset`: `sendPasswordResetEmail(auth, email)` (R3.1). Tidak ada `actionCodeSettings`, jadi tautan memakai halaman bawaan Firebase.

### Pesan `web/lib/sign-in-messages.ts`

Fungsi murni tanpa ketergantungan Firebase, supaya bisa diuji unit:

```ts
export function signInErrorMessage(code: string): { message: string; field?: "email" | "password" };
export function passwordResetResult(code: string | null): { ok: boolean; message: string; field?: "email" };
```

Pemetaan kode dari `@firebase/auth` 1.13.11 (diperiksa di `dist/esm/index-*.js`). Susunan kata pesan **[turunan A6]**:

| Kode | Masuk | Lupa kata sandi |
| --- | --- | --- |
| `auth/invalid-credential`, `auth/user-not-found`, `auth/wrong-password` | Satu pesan: "Email atau kata sandi salah." (R2.3). Proyek sungguhan dengan perlindungan enumerasi menjawab `invalid-credential`; emulator menjawab `EMAIL_NOT_FOUND` atau `INVALID_PASSWORD`, yang menjadi dua kode terakhir. | `user-not-found` dianggap berhasil: pesan tetap yang sama (R3.2). |
| `auth/invalid-email` | Pesan di kolom email (R2.4) | Pesan di kolom email (R3.3) |
| `auth/missing-password` | Pesan di kolom kata sandi (R2.4) | tidak berlaku |
| `auth/too-many-requests` | "Terlalu banyak percobaan. Masuk sedang dibatasi; coba lagi beberapa menit lagi." (R2.7) | Pesan gagal yang sama (R3.4) |
| `auth/user-disabled` | "Akun ini dinonaktifkan. Hubungi pemilik proyek." (R2.8) | Pesan gagal umum |
| `auth/network-request-failed` | "Tidak bisa terhubung ke layanan masuk. Periksa sambungan, lalu coba lagi." (R2.6) | Pesan gagal yang sama (R3.4) |
| Kode lain | "Masuk gagal. Coba lagi." | "Permintaan belum terkirim. Coba lagi." |

Pesan berhasil lupa kata sandi: "Bila email itu terdaftar, tautan untuk mengatur ulang kata sandi sudah dikirim. Periksa kotak masuk dan folder spam." (R3.2). Tidak ada pesan yang memuat email yang diketik (R2.13).

### Komponen `web/components/sign-in/`

- `login-form.tsx` (klien): satu-satunya pengimpor `firebase-client.ts`. Komponen ini memegang status kedua form, memanggil `signInAndExchange` dan `requestPasswordReset`, lalu memberikan hasilnya ke dua komponen tampilan di bawah. Keduanya tidak mengimpor Firebase.
- `sign-in-fields.tsx` (klien, tampilan):
  - kolom email (`type="email"`, `autocomplete="username"`) dan kata sandi (`autocomplete="current-password"`), dengan label terlihat (R2.12);
  - validasi di browser dengan `signInSchema` (`web/lib/schemas/sign-in.ts`, baru): email wajib dan berformat email, setelah spasi tepi dibuang; kata sandi wajib. Bila gagal, pesan per kolom dan tidak ada panggilan ke Firebase (R2.4);
  - status: `idle`, `submitting`, `failed`. Selama `submitting` tombol nonaktif dan berlabel "Memproses…", dan kiriman kedua diabaikan (R2.2);
  - pesan gagal di elemen `role="alert"` (R2.13);
  - isian email dipertahankan setelah gagal; kata sandi dikosongkan **[turunan A7]**.
- `password-field.tsx` (klien): tombol `type="button"` dengan `aria-pressed` dan `aria-controls`, label "Tampilkan kata sandi" atau "Sembunyikan kata sandi", tinggi sentuh paling kecil 44 px (R2.14).
- `password-reset-fields.tsx` (klien, tampilan): dibuka dari tombol "Lupa kata sandi" di halaman yang sama, tanpa route baru **[turunan A8]**. Satu kolom email, `passwordResetSchema`, status memuat, pesan berhasil `role="status"` dan pesan gagal `role="alert"` (R3.1 sampai R3.5).
- Tanpa JavaScript (R1.8) **[turunan A2]**:
  - kolom dan tombol dirender dengan `disabled` di HTML server, lalu diaktifkan setelah hidrasi;
  - `<form>` tidak punya `action` atau `method`, dan karena tombolnya nonaktif, browser tanpa JavaScript tidak bisa mengirim email atau kata sandi ke `kost-web`, termasuk sebagai query GET;
  - `<noscript>` berisi "Masuk membutuhkan JavaScript. Aktifkan JavaScript di browser, lalu muat ulang halaman ini.";
  - diubah setelah task 5 (23 November 2026) **[turunan]**: form berada di dalam Suspense, dan isi Suspense baru tampil dengan JavaScript. Tanpa JavaScript, layar hanya menampilkan kerangka, keterangan `<noscript>`, dan tampilan memuat "Memuat halaman masuk… (membutuhkan JavaScript)"; form tidak terlihat. Kolom yang `disabled` tetap ada di HTML sebagai pengaman kedua.

### Keluar dan kepala panel

- `web/components/panel/sign-out-button.tsx` (klien) memakai `useActionState` dengan aksi `signOut` yang sudah ada di `web/app/pengelola/(panel)/actions.ts` (R4.1).
  - Selama diproses: tombol nonaktif dan berlabel "Keluar…" (R4.2).
  - Bila berhasil, aksi itu mengalihkan ke `/pengelola/masuk`, dengan `?keluar=perangkat-ini` bila hanya perangkat ini yang keluar (R4.3; `project-foundation` T24 sampai T26).
  - Bila hasilnya gagal (`ok: false`), `message` ditampilkan di `role="alert"`, dan tombol bisa ditekan lagi (R4.5).
- `web/components/panel/panel-header.tsx` (server): nama panel, tautan "Kamar" ke `/pengelola/kamar` (dipakai spec `room-management`, R1.9 di sana), dan tombol "Keluar".
- `web/app/pengelola/(panel)/layout.tsx` merender `PanelHeader` di atas `children` **[turunan A3]**:
  - kepala ini tidak memuat data pengelola atau data kamar, jadi aman tampil sebelum `AdminGate` memeriksa sesi;
  - halaman gagal "Sesi belum bisa diperiksa" ikut punya tombol "Keluar", dan `signOut` memang punya opsi `signOutWhenAuthUnavailable` untuk keadaan itu (`project-foundation` T25);
  - layout tetap tidak memeriksa sesi.
- Kembali setelah keluar (R4.4): halaman panel sudah dikirim dengan `no-store` (`project-foundation` 8.19). Dibuktikan ulang lewat layar di Playwright.

### Tanpa pendaftaran

- Tidak ada halaman, aksi, tautan, atau teks pendaftaran (R5.1).
- Test statis baru `web/tests/no-sign-up.test.ts` memindai `web/app`, `web/components`, dan `web/lib` untuk nama fungsi Firebase yang membuat akun: `createUserWithEmailAndPassword`, `signInAnonymously`, `signInWithPopup`, `signInWithRedirect`, `signInWithCredential`, `signInWithCustomToken`, `linkWithCredential`, `signInWithPhoneNumber`, `sendSignInLinkToEmail`, `signInWithEmailLink`. Test gagal dan menyebut berkasnya bila ada (R5.2) **[turunan A9]**.

## Data Models

Tidak ada perubahan. Spec ini tidak menambah koleksi, field, atau bentuk dokumen.

Yang disimpan di browser: tidak ada. Status login Firebase hanya di memori halaman dan dibuang sesudah penukaran (R2.10). Cookie `__session` dipasang server (`project-foundation` 8.1).

## Correctness Properties

| No | Sifat |
| --- | --- |
| AP1 | **Kata sandi.** Untuk setiap kiriman form masuk, kata sandi tidak pernah ada di request ke `kost-web`: tidak di body, URL, header, maupun log. |
| AP2 | **Pesan yang sama.** Untuk email tidak terdaftar dan kata sandi salah, pesan di layar identik, dan untuk lupa kata sandi pesan berhasil identik untuk email terdaftar dan tidak terdaftar. |
| AP3 | **Tanpa jejak di browser.** Setelah masuk selesai, berhasil maupun gagal, dan setelah lupa kata sandi, `localStorage` dan `sessionStorage` kosong, satu-satunya database IndexedDB adalah `firebase-heartbeat-database`, dan tidak ada penyimpanan yang memuat email, kata sandi, ID token, refresh token, atau uid akun (A11). |
| AP4 | **Nilai dan SDK Firebase web.** `FIREBASE_WEB_API_KEY` dan `FIREBASE_AUTH_DOMAIN` hanya ada di jawaban `/pengelola/masuk` dan aset yang dimuatnya, dan setiap chunk JS hasil build yang memuat SDK Firebase Authentication hanya dimuat halaman itu. |
| AP5 | **Tanpa pendaftaran.** Tidak ada kode aplikasi yang memanggil fungsi Firebase pembuat akun. |

## Error Handling

| Keadaan | Perilaku | Kriteria |
| --- | --- | --- |
| Kolom kosong atau email tidak sah | Pesan per kolom; Firebase tidak dihubungi | R2.4, R3.3 |
| Email atau kata sandi salah | Satu pesan tetap; tanpa cookie | R2.3 |
| Akun tanpa claim `admin` | `message` dari `exchangeIdToken` (`NOT_ADMIN_MESSAGE`); status Firebase dibuang | R2.5 |
| Waktu masuk lebih dari 5 menit | `message` `UNAUTHENTICATED` dari `exchangeIdToken`; status Firebase dibuang | R2.9 |
| Firebase Authentication tidak terjangkau di browser | Pesan periksa sambungan; isian email tetap | R2.6, R3.4 |
| Terlalu banyak percobaan | Pesan dibatasi | R2.7, R3.4 |
| Akun dinonaktifkan | Pesan hubungi pemilik proyek | R2.8 |
| `exchangeIdToken` menjawab `SERVICE_UNAVAILABLE` atau `INTERNAL_ERROR` | `message`-nya; tanpa cookie | R2.9 |
| Sesi tidak bisa diperiksa saat halaman masuk dibuka | Form tetap tampil; cookie tidak dihapus | R1.7 |
| Keluar gagal | `message`-nya; tombol aktif lagi | R4.5 |
| JavaScript mati | Keterangan `<noscript>` dan tampilan memuat; form tidak tampil dan tidak bisa dikirim | R1.8 |

Semua pesan memakai `role="alert"` dan tidak memuat isian pengguna.

## Testing Strategy

Rencana; belum ada yang dijalankan.

**Vitest unit (`npm test`):**

- `sign-in-messages`: setiap kode di tabel, termasuk tiga kode email atau kata sandi salah yang memberi pesan identik, dan `user-not-found` pada lupa kata sandi yang memberi pesan berhasil.
- `signInSchema` dan `passwordResetSchema`.
- `getSignInClientConfig`: nilai dari konfigurasi; `authEmulatorUrl` hanya terisi bila `FIREBASE_AUTH_EMULATOR_HOST` ada.
- `no-sign-up.test.ts` (R5.2), dengan percobaan negatif saat task: satu pemanggilan ditambahkan di salinan, test harus gagal.
- Aturan lint `firebase-client.ts` tidak diubah; `lint-boundaries.test.ts` tetap lulus, dan `npm run lint` gagal bila komponen selain `login-form.tsx` mengimpornya.

**Playwright (`npm run test:e2e`, 360 px, build standalone dengan emulator):**

Berkas `web/e2e/sign-in.spec.ts`. Akun dibuat dengan Admin SDK di emulator, berdomain uji; kata sandi acak per run, tidak ditulis di repo (R6.4).

- Masuk berhasil, lalu tiba di `/pengelola` dengan cookie `__session` (R2.1).
- Kata sandi salah dan email tidak terdaftar memberi teks yang sama (R2.3, AP2).
- Akun tanpa claim: pesan dari server, tanpa cookie (R2.5).
- Kolom kosong dan email tidak sah: tanpa request ke host emulator Auth, dicatat lewat `page.on("request")` (R2.4, R3.3).
- Authentication tidak terjangkau: `page.route` membatalkan request ke host emulator Auth (R2.6, R3.4).
- Akun dinonaktifkan lewat Admin SDK (`updateUser(uid, { disabled: true })`): pesan R2.8.
- Kirim ganda: satu request `signInWithPassword` saja (R2.2).
- Penyimpanan browser setelah berhasil, setelah gagal, dan setelah lupa kata sandi (R2.10, AP3, A11): `localStorage` dan `sessionStorage` kosong; `indexedDB.databases()` hanya berisi `firebase-heartbeat-database` atau kosong; isi semua database dibaca dan tidak memuat email, kata sandi, ID token, refresh token, atau uid akun uji. Token dan uid diambil dari jawaban emulator untuk `signInWithPassword` di test.
- Kata sandi tidak ada di request ke server `kost-web` dan di log server (R2.11, AP1).
- Tombol tampilkan kata sandi: `type` berganti, label berganti, form tidak terkirim (R2.14).
- Lupa kata sandi: pesan sama untuk email terdaftar dan tidak; `GET http://{host}/emulator/v1/projects/demo-kost-umik-susi/oobCodes` mencatat tepat satu `PASSWORD_RESET` untuk email terdaftar (R3.1, R3.2, R3.6).
- Sudah bersesi: `/pengelola/masuk` mengalihkan ke `/pengelola`; dengan `?keluar=perangkat-ini` pemberitahuan tampil (R1.4, R1.6).
- Sesi tidak bisa diperiksa: server standalone dengan `FIREBASE_AUTH_EMULATOR_HOST` ke port tertutup (pola `standalone-process.ts`), lalu form tetap tampil dan cookie tetap ada (R1.7).
- `noindex` dan `no-store` di halaman masuk (R1.5).
- JavaScript mati (R1.8, A2 sesudah task 5): HTML mentah halaman memuat keterangan `<noscript>` dan kolom serta tombol `disabled`; di browser dengan `javaScriptEnabled: false` form tidak terlihat, tidak ada POST, tidak ada URL berisi email atau kata sandi, dan tidak ada request ke Firebase Authentication. Playwright tidak merender isi `<noscript>` saat JavaScript dimatikan, jadi keterangan itu diperiksa dari HTML.
- Keluar dari halaman panel, lalu Kembali dan buka ulang `/pengelola`: tiba di halaman masuk, tanpa data panel (R4.1 sampai R4.4).
- Keluar gagal: belum bisa dibuat tanpa mengubah kode aksi. Diuji lewat test komponen dengan aksi tiruan bila memungkinkan; bila tidak, dicatat "lulus sebagian" (R4.5).
- Nilai Firebase web: kedua nilai uji dicari di HTML dan semua aset JS yang dimuat `/`, `/kamar/{code}`, dan `/pengelola` (harus tidak ada), lalu di `/pengelola/masuk` (harus ada) (R1.3, AP4).
- SDK Firebase di hasil build, berkas `web/e2e/firebase-bundle.spec.ts`, berjalan di `npm run test:e2e` sesudah `next build` (R1.9, AP4) **[turunan A10]**:
  1. memindai semua `.next/static/**/*.js` untuk penanda SDK Firebase Authentication. String penandanya dipilih dan dibuktikan saat task, misalnya host `identitytoolkit.googleapis.com`. Test gagal bila tidak ada satu pun chunk berpenanda, supaya tidak lulus karena penandanya salah;
  2. membuka `/`, `/kamar/{code}`, halaman tidak ditemukan, serta `/pengelola` dan `/pengelola/kamar` dengan sesi, lalu mencatat semua aset JS yang dimuat, dari tag `<script>` di HTML dan dari `page.on("response")`. Tidak satu pun boleh berupa chunk berpenanda;
  3. membuka `/pengelola/masuk`, yang harus memuat minimal satu chunk berpenanda.
- Halaman panel tanpa sesi di 360 px tiba di halaman masuk (R5.3).
- Arahan tampilan (task 10; R1.10, R6.5, R6.6):
  - tautan "Lihat katalog kamar" dengan `href` `/` dan keterangan pengelola, juga di HTML tanpa JavaScript;
  - semua kontrol halaman masuk, form lupa kata sandi, dan kepala panel setinggi minimal 44 px (`MIN_TOUCH_TARGET_PX`), dan tombol "Masuk" setinggi 48 sampai 52 px;
  - tanpa gulir mendatar di 360 px;
  - kontras dari `web/tests/design-tokens.test.ts` (`public-catalog` task 4a).
- Lebar 360 px tanpa gulir mendatar di halaman masuk, form lupa kata sandi, dan kepala panel (R6.1).

**Tidak diuji di sini:** R3.8 dan R5.4 (**[nyata]**, spec `gcp-deployment`). Alur utama lengkap R6.3 ditulis di spec `public-catalog`.

## Design Decisions

### Ditetapkan pemilik repo, 22 November 2026

Jawaban atas requirements, lihat `requirements.md` bagian "Jawaban pemilik repo": pengalihan bila sudah bersesi, template email bahasa Indonesia di `gcp-deployment`, satu akun pengelola **[asumsi]**, tombol tampilkan kata sandi, dan letak test alur utama di `public-catalog`.

Jawaban atas design ada di bagian "Jawaban pemilik repo atas design" di akhir berkas ini. Syarat pemilik repo untuk A4 ditulis sebagai R1.9.

### Rincian turunan

A1 sampai A10 diterima pemilik repo, 22 November 2026; A10 diterima sesudah design disetujui. A11 dan perubahan A2 ditetapkan pemilik repo, 23 November 2026, setelah temuan task 5. A12 diterima pemilik repo, 23 November 2026, setelah laporan task 9.

| No | Hal | Rincian |
| --- | --- | --- |
| A1 | Alamat emulator Auth untuk browser | `getSignInClientConfig()` memberi `authEmulatorUrl` hanya bila `FIREBASE_AUTH_EMULATOR_HOST` terpasang. Nilai itu sampai ke HTML halaman masuk di lokal dan test. Di Cloud Run variabel itu ditolak saat mulai, jadi tidak pernah terkirim. |
| A2 | Form tanpa JavaScript | Kolom dan tombol `disabled` sampai hidrasi; `<form>` tanpa `action` dan `method`; keterangan `<noscript>`. Mencegah browser tanpa JavaScript mengirim email dan kata sandi ke `kost-web` sebagai query GET. Diubah 23 November 2026 **[turunan]**: tanpa JavaScript form di dalam Suspense tidak tampil; yang tampil kerangka, `<noscript>`, dan "Memuat halaman masuk… (membutuhkan JavaScript)". |
| A3 | Kepala panel di layout | `PanelHeader` dengan tautan "Kamar" dan tombol "Keluar" di `(panel)/layout.tsx`, tanpa data pengelola. Ikut tampil di halaman gagal sesi. |
| A4 | `firebase` sebagai dependensi runtime | Paket `firebase` (^13.4.0, terpasang 13.4.0) dipindah dari `devDependencies` ke `dependencies`, karena kini dipakai kode halaman. Versinya tidak berubah dan tidak ada paket baru. Build image tetap memasang semua dependensi lewat `npm ci`, jadi pemindahan ini soal kejelasan, bukan syarat build. Disetujui dengan syarat: SDK-nya hanya dimuat di `/pengelola/masuk` (R1.9, A10). |
| A5 | Inisialisasi Firebase di browser | Malas, di dalam fungsi; app bernama `kost-admin-auth`; `initializeAuth` dengan `inMemoryPersistence`. |
| A6 | Susunan kata pesan | Tabel di bagian "Pesan". |
| A7 | Isian setelah gagal | Email dipertahankan, kata sandi dikosongkan. |
| A8 | Letak form lupa kata sandi | Di halaman `/pengelola/masuk`, dibuka dengan tombol, tanpa route baru. |
| A9 | Daftar fungsi pembuat akun | Daftar nama di bagian "Tanpa pendaftaran". |
| A10 | Test SDK Firebase di hasil build | `web/e2e/firebase-bundle.spec.ts`: chunk berpenanda SDK Firebase Authentication dicari di `.next/static`, minimal satu harus ada, tidak satu pun dimuat halaman publik atau halaman panel, dan minimal satu dimuat `/pengelola/masuk`. String penanda dibuktikan saat task. Diterima pemilik repo, 22 November 2026. |
| A11 | IndexedDB heartbeat Firebase | SDK membuat `firebase-heartbeat-database` (tanggal dan versi SDK) walaupun memakai `inMemoryPersistence`, dan tidak bisa dimatikan. Diterima sebagai satu-satunya penyimpanan browser yang boleh ada; test memeriksa isinya dengan penanda email, kata sandi, ID token, refresh token, dan uid. Ditetapkan pemilik repo, 23 November 2026, setelah temuan task 5; rumusan kalimatnya **[turunan]**. |
| A12 | Urutan keluar dari klien saat masuk | `signOut(auth)` klien berada di `finally` blok `signInWithEmailAndPassword` dan `getIdToken`, sehingga selalu berjalan sebelum `exchangeIdToken`, baik masuk berhasil maupun gagal. Keluar dari klien tidak mencabut ID token. Design semula menaruhnya di `finally` sesudah penukaran, yang tidak berjalan sebelum pengalihan. Diterima pemilik repo, 23 November 2026, setelah laporan task 9. |
| A13 | Kepala panel gelap | Latar `panel-bg`. Tautan ke `/pengelola` berisi label kecil "Pengelola" (`panel-label`) dan "Kost Umik Susi" (`panel-ink`). Nama aksesibelnya tetap "Pengelola Kost Umik Susi", yang dicari `web/e2e/sign-out.spec.ts`. Tautan "Kamar" ke `/pengelola/kamar` tetap ada walaupun tidak ada di mockup, karena `room-management` R1.9 mewajibkan tautan ke daftar kamar. Tombol "Keluar" bergaris putih. Semua kontrol setinggi minimal 44 px. Ditambahkan 23 November 2026 dari arahan tampilan; disetujui pemilik repo pada tanggal yang sama. |
| A14 | Halaman masuk | Susunan di bagian "Arahan tampilan". Kalimat di bawah judul: "Masuk untuk memperbarui data dan foto kamar." **[turunan]**, ditulis di task 10. Gaya kolom dan tombol dari `web/components/ui/form-styles.ts`, dipakai juga form kamar (`room-management` K19). Tombol mata hanya berupa ikon (mata atau mata dicoret), dengan `aria-label` "Tampilkan kata sandi" atau "Sembunyikan kata sandi" (R2.14), setinggi dan selebar 44 px. Tombol teks berlabel "Lupa kata sandi?"; `getByRole` Playwright tanpa `exact` mencocokkan sebagian nama, jadi pencarian "Lupa kata sandi" di test yang ada tetap cocok, dan ini diperiksa saat task. Kotak error `error-bg` dan `error-ink` dengan `role="alert"` seperti sekarang (R2.13). Tombol "Masuk" setinggi 48 sampai 52 px. Ditambahkan 23 November 2026 dari arahan tampilan; disetujui pemilik repo pada tanggal yang sama. |

### Perubahan pada `project-foundation`

Dikerjakan di task spec ini, dengan berkas bukti spec 1 diperbarui di commit yang sama:

- `web/package.json`: `firebase` pindah ke `dependencies` (A4).
- Baris berkas bukti untuk 2.8, 8.12, 8.13, 8.18, 10.11, dan bagian 21.8 dari "dikerjakan spec lain" menjadi rujukan test spec ini.

### Dependensi baru

Tidak ada.

## Risks and Open Verification

- Pengalihan `redirect()` dari Server Action yang dipanggil dari komponen klien (`exchangeIdToken`) di Next.js 16.4.6: terbukti berjalan di task 5 (23 November 2026; `web/e2e/sign-in.spec.ts`).
- Perilaku `inMemoryPersistence` terhadap IndexedDB di Chromium Playwright: diperiksa di task 5. Status login tidak disimpan, tetapi `@firebase/app` membuat `firebase-heartbeat-database` (A11).
- **Heartbeat Firebase:** SDK mengirim heartbeat ke API Firebase, berupa tanggal dan versi SDK dalam header `X-Firebase-Client` pada request ke Firebase Authentication, tanpa data akun, dan menyimpannya di IndexedDB itu. Ini bawaan SDK dan tidak bisa dimatikan lewat konfigurasi. Ditetapkan pemilik repo untuk dicatat, 23 November 2026.
- Kode error `auth/too-many-requests` sulit dipicu di emulator. Pemetaannya diuji unit saja.

## Jawaban pemilik repo atas design (22 November 2026)

Nomor mengikuti pertanyaan yang diajukan bersama draf design ini. Design disetujui.

1. A1: setuju. Alamat emulator Auth dikirim ke HTML halaman masuk hanya saat `FIREBASE_AUTH_EMULATOR_HOST` terpasang.
2. A4: setuju, dengan syarat SDK Firebase browser hanya dimuat di `/pengelola/masuk` dan tidak ada di bundle halaman publik, dibuktikan test yang memeriksa hasil build (R1.9, A10).
3. A3: setuju.

Rincian turunan A1 sampai A9 diterima.
