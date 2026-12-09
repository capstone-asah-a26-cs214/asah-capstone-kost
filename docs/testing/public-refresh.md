# Catatan uji — public-refresh

Spec `.kiro/specs/public-refresh/` (disetujui pemilik repo dengan catatan, 9 Desember 2026). Semua hasil di bawah berasal dari eksekusi nyata di PC pemilik repo; log di `F:\kost-scratch\` (di luar repo). Tidak ada deploy.

Data uji: emulator `demo-kost-umik-susi` dengan kamar buatan (kode `E2E-...` dan `CONTOH-0x`); tidak ada nilai produksi.

## Task 1 — Token publik: dokumen, timpaan di layout `(public)`, dan test token

Perubahan:

- `docs/tampilan.md`: token baru `backdrop` (#E3E8EF) di "Token warna"; tabel baru "Token timpaan halaman publik" (`page` #F2F3EF, `accent` #1F3A7A, `accent-hover` #172C5E) dan "Pasangan warna halaman publik" (22 pasangan); arah 60-30-10 dan bayangan lapisan depan.
- `docs/keputusan.md`: tiga baris baru (spec, dua isian profil di `/`, aksen Nila terpisah dari panel dan keterbatasan poster/kartu bagikan teal, satu huruf).
- `web/lib/public-theme.ts` (`PUBLIC_THEME_OVERRIDES`, `publicThemeStyle`), `web/app/(public)/layout.tsx` (pembungkus `data-theme="public"`), `web/app/globals.css` (`--color-backdrop`, `--shadow-front`).
- `web/tests/design-tokens.test.ts`: tabel timpaan sama persis dengan `PUBLIC_THEME_OVERRIDES` dan dipakai layout; setiap pasangan publik memenuhi minimumnya dengan nilai timpaan dan kontras hitungannya benar; pasangan wajib (tautan Nila di atas `page`, `surface`, `backdrop`; teks `surface` di atas Nila; garis isian dan fokus di atas `page`) ada.
- `web/e2e/public-refresh.spec.ts`: latar Kapur dan `--color-accent` Nila di `/`, `/kamar/E2E-R-01`, `/biaya-dan-aturan`; tautan "Buka di Google Maps" dan garis fokusnya Nila; tombol "Tambah kamar" panel tetap teal dan panel tanpa pembungkus publik.

| Langkah | Log | Hasil |
| --- | --- | --- |
| `design-tokens.test.ts` | — | 75/75 lulus (dijalankan sebelum gerbang) |
| `npx tsc --noEmit`, `npm run lint` | `log-1600` | 0 error, 0 masalah |
| `npm run test:all` | `log-1601` | Unit 94 berkas / 1.598 test, emulator 48 berkas / 843 test, semua lulus |
| `npm run test:e2e` | `log-1602` | 307/307 lulus |

Catatan: e2e panel yang memeriksa warna (`rooms-panel.spec.ts`, `sign-out.spec.ts`) lulus tanpa diubah (R2.5).

Skrip penggantian satu baris (diizinkan `CLAUDE.md` bagian 2, `git diff` diperiksa sebelum commit): saat menulis spec, `sed -i` dipakai di `.kiro/specs/public-refresh/requirements.md` untuk mengganti nama token `sky` menjadi `backdrop` dan satu baris penanda pertanyaan.

## Task 2 — Pembaca fakta profil kost dan judul pembuka

Perubahan:

- `web/lib/server/public-kost-facts.ts`: `toPublicKostFacts`, `readPublicKostFacts`, dan `loadPublicKostFacts` (per permintaan, `connection()` dan `React.cache`). Hanya `gender` dan `electricityIncluded === "termasuk"` yang keluar. Profil tidak ada, nilai tidak sah, atau Firestore gagal memberi `{ gender: null, electricityIncluded: false }`; log hanya berisi nama jenis error.
- `web/lib/catalog-hero-text.ts`: `heroTitle(gender)` (koreksi 1 pemilik repo), paragraf pembuka (15 kata), teks butir listrik, dan label tombol utama.
- `web/lib/server/revalidate.ts`: `revalidateAfterKostProfileChange` kini juga me-revalidate `/` (R1.11). Komentar `web/lib/server/kost-profile.ts` diperbarui.
- Test unit `web/tests/public-kost-facts.test.ts` (judul untuk `putra`, `putri`, `campur`, `null`; paragraf paling banyak 20 kata; tanpa kata biaya atau watt; hanya dua kunci; `tidak` dan `tidak_diketahui` tanpa butir listrik; profil kosong; Firestore gagal) dan `web/tests/revalidate.test.ts` (diperbarui).
- Test emulator `web/tests/emulator/public-kost-facts.test.ts`: sebelum profil disimpan, `putra` + `termasuk`, `putri` + `tidak` / `tidak_diketahui`, `campur`, dan dokumen dengan `gender` tidak sah.

| Langkah | Log | Hasil |
| --- | --- | --- |
| `npx tsc --noEmit`, `npm run lint` | `log-1603` | 0 error, 0 masalah |
| `npm run test:all` | `log-1604` | Unit 95 berkas / 1.608 test, emulator 49 berkas / 848 test, semua lulus |
| `npm run test:e2e` | `log-1605` | 307/307 lulus |

Catatan: pembuka katalog belum memakai pembaca ini; itu Task 3.
