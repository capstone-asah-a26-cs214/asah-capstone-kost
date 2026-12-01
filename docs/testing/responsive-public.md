# Catatan Uji — Spec `responsive-public`

> **Status:** seluruh 5 task selesai pada **1 Desember 2026** (keputusan pemilik repo tanggal 1 Desember 2026; tercatat di `docs/keputusan.md`).
>
> **Lingkungan uji:** Node.js 24.16.0 (Windows), Vitest (`npm run test:all`: unit + Firebase Emulator Suite), Playwright Chromium pada 5 ukuran layar (`360x800`, `768x1024`, `1024x768`, `1280x800`, `1920x1080`), serta verifikasi baca-saja pasca-deploy pada revisi Cloud Run **`kost-web-00012-6km`** (`0 POST`). Tidak ada paket npm baru maupun token warna baru yang ditambahkan.

## Ringkasan eksekusi per tahap

| Tahap | Commit | Gerbang uji | Hasil | Log scratchpad (`F:\kost-scratch\`) |
| --- | --- | --- | --- | --- |
| Bagian A — Pencabutan label QR (`/pengelola/poster/label` & sumber `"label"`) | `34aec9e` | `tsc`, `lint`, `test:all`, `test:e2e` | Diverifikasi penuh bersama Bagian B pada gerbang akhir | `log-657` s.d. `log-673` |
| Bagian B — Tasks 1–4 (`responsive-public`: spec, katalog `/`, `/kamar/{code}`, E2E 5 ukuran, 10 tangkapan layar) | `a2895b9` | `tsc`, `lint`, `test:all`, `test:e2e` | `tsc` **0 error**, `lint` **0 error**, unit **73/73 (1226 lulus)**, emulator **42/42 (711 lulus)**, `test:e2e` **249/249 lulus** (`6.7m`), **0 crash `0xC0000409`** | `log-669` (`tsc`), `log-670` (`lint`), `log-672` (`test:all`), `log-673` (`test:e2e`) |
| Task 5 — Deploy ulang `kost-web` (prosedur B7, 13 variabel env tetap) | — | Deploy Cloud Run & cek GET-only | Revisi aktif **`kost-web-00012-6km`** (`100%` trafik, Cloud Build `8b839d04-fa08-48fb-82cd-d328d11cb679` `SUCCESS`), rollback `kost-web-00011-98c` tidak diperlukan; `/` `200`, `/kamar/CONTOH-01` `200`, `/pengelola` & `/pengelola/poster/label` tanpa sesi `307`, `/health` `200`, `0` error/kebocoran log | `log-674-web-deploy.txt`, `log-675-live-checks.txt` |
| Task 5 — Catatan uji, `STATUS.md`, & uji penjaga akhir | *(commit ini)* | `npm test` | Unit **73/73 (1226 lulus)**, pemindaian diff nol kebocoran | `log-676-web-unit-final.txt` |

- **Catatan insiden lokal sebelum gerbang bersih:**
  - `log-667`: uji awal `responsive-public.spec.ts` membaca koordinat kartu sebelum `<Suspense>` selesai keluar dari `<div hidden>` dan menekan `Tab` sesudah tombol peta diganti `<iframe>`; diperbaiki dengan menunggu kartu terlihat dan menguji fokus `Tab` sebelum klik peta.
  - `log-668`: pada `768x1024`, tombol `"Terapkan"` di `RoomFilterForm` sempat turun ke baris kedua (`~52 px`); dirapikan lewat lebar/padding `md:` di `web/components/catalog/room-filter-form.tsx`.
  - `log-671`: 1 kegagalan sesaat `e2e/photo-upload-body.spec.ts:156` (balapan TCP `Connection: close` di Windows); run ulang penuh `log-673` lulus bersih **249/249 (0 gagal)** tanpa mengubah test tersebut.
- **Penyesuaian 2 selektor E2E yang disetujui pemilik repo (1 Desember 2026):**
  - `web/e2e/catalog.spec.ts` (uji `1280x800` saja): menyesuaikan batas lebar maksimal wadah publik dari `480 px` ke `1200 px`.
  - `web/e2e/room-detail.spec.ts` (baris 596, kasus `360 px` tanpa mengubah ekspektasi): mengganti selektor anak langsung `article > *` agar mengikuti pembungkus `room-summary-panel` sambil tetap membuktikan urutan dan posisi bilah WhatsApp di bawah `SiteLocation` dan `ChatWidget` pada `360 px`.

## Bukti per kriteria (`requirements.md`)

| Kriteria | Status | Bukti |
| --- | --- | --- |
| **R1.1–R1.4** (HP `< 640 px` tanpa regresi; wadah tablet `<= 960 px` / `<= 768 px`; desktop `<= 1200 px` terpusat; `scrollWidth <= viewportWidth` di 5 ukuran) | Lulus | `web/e2e/responsive-public.spec.ts` (kelima viewport), `web/e2e/catalog.spec.ts`, `web/e2e/room-detail.spec.ts`, `web/e2e/site-location.spec.ts`, `web/e2e/room-filter.spec.ts`, `web/e2e/most-asked.spec.ts`, `web/e2e/chatbot-widget.spec.ts`. |
| **R1.5** (Paragraf penjelasan dibatasi `~70ch` pada layar lebar) | Lulus | Kelas `max-w-[70ch]` pada komponen publik (`web/components/catalog/*`); diperiksa di `web/e2e/responsive-public.spec.ts` pada `1280x800` dan `1920x1080`. |
| **R2.1–R2.4** (Kartu kamar 1/2/3 kolom, saringan 1 baris di `>= 768 px` tetap form GET server-side, Lokasi berdampingan Kontak/Bagikan di `>= 768 px`, "Paling banyak ditanyakan" horizontal di `>= 768 px`) | Lulus | `web/e2e/responsive-public.spec.ts`, `web/e2e/room-filter.spec.ts`, `web/e2e/most-asked.spec.ts`. |
| **R3.1–R3.4** (`/kamar/{code}` 2 kolom di `>= 1024 px` dengan `room-summary-panel` sticky kanan; bilah WA menempel bawah hanya `< 1024 px`; tepat 1 tautan `a[href*="wa.me"]` di DOM & fallback saat `WHATSAPP_NUMBER` kosong) | Lulus | `web/e2e/responsive-public.spec.ts`, `web/e2e/room-detail.spec.ts`. |
| **R4.1–R4.4** (Atribut `sizes` + `srcSet` di `PhotoWithFallback` tanpa peregangan melebihi resolusi unggah & rasio tetap; `MapPreview` `aspect-[16/10]` di `>= 768 px` tanpa muat host sebelum klik; widget chat berfungsi bila `ML_BASE_URL` terisi & tersembunyi bila kosong) | Lulus | `web/tests/room-card.test.ts`, `web/e2e/responsive-public.spec.ts`, `web/e2e/site-location.spec.ts`, `web/e2e/chatbot-widget.spec.ts`. |
| **R5.1–R5.4** (Hover & `:focus-visible` jelas, target sentuh `>= 44 px`, 0 paket baru, 0 token warna baru, 0 emoji, halaman `/pengelola/**` tidak berubah, seluruh test `360 px` yang ada tetap lulus) | Lulus | `web/tests/design-tokens.test.ts`, `web/tests/no-emoji.test.ts`, `web/e2e/responsive-public.spec.ts`, serta seluruh suite E2E `360 px` (`log-673`: 249/249 lulus). |

## Tangkapan layar verifikasi (10 berkas, data simulasi `CONTOH-01`)

Seluruh tangkapan layar disimpan di `docs/testing/responsive-public/` dan telah diperiksa visual (tanpa data asli UMKM):

- Katalog `/`: `katalog-360x800.png`, `katalog-768x1024.png`, `katalog-1024x768.png`, `katalog-1280x800.png`, `katalog-1920x1080.png`
- Detail kamar `/kamar/CONTOH-01`: `contoh-01-360x800.png`, `contoh-01-768x1024.png`, `contoh-01-1024x768.png`, `contoh-01-1280x800.png`, `contoh-01-1920x1080.png`
