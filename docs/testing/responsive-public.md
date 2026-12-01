# Catatan Uji — Spec `responsive-public`

> **Status:** seluruh 10 task selesai (Fase 1 Tasks 1–5 & Fase 2 revisi Tasks 6–10 pada **1–2 Desember 2026**, keputusan pemilik repo tanggal 1 Desember 2026; tercatat di `docs/keputusan.md`).
>
> **Lingkungan uji:** Node.js 24.16.0 (Windows), Vitest (`npm run test:all`: unit + Firebase Emulator Suite), Playwright Chromium pada 5 ukuran layar (`360x800`, `768x1024`, `1024x768`, `1280x800`, `1920x1080`), serta verifikasi pasca-deploy pada revisi Cloud Run **`kost-web-00013-gl5`**. Tidak ada paket npm baru maupun token warna baru yang ditambahkan (1 pasangan warna batas `surface` di atas `accent` `6,40:1` didaftarkan dan dibuktikan di `design-tokens.test.ts`).

## Ringkasan eksekusi per tahap

| Tahap | Commit | Gerbang uji | Hasil | Log scratchpad (`F:\kost-scratch\`) |
| --- | --- | --- | --- | --- |
| Fase 1 — Bagian A (`room-promotion` pencabutan label QR) & Tasks 1–4 (`responsive-public` awal) | `34aec9e`, `a2895b9` | `tsc`, `lint`, `test:all`, `test:e2e` | `tsc` **0**, `lint` **0**, unit **73/73 (1226 lulus)**, emulator **42/42 (711 lulus)**, `test:e2e` **249/249 lulus** (`6.7m`), **0 crash `0xC0000409`** | `log-669`–`log-673` |
| Fase 1 — Task 5 deploy `kost-web` B7 & catatan uji | `f23909f` | Cloud Run B7 + GET-only | Revisi **`kost-web-00012-6km`** (`100%`), `0 POST`, `0` error/kebocoran | `log-674`–`log-676` |
| Fase 2 — Tasks 6–9 (revisi tata letak PC/Tablet/HP + chatbot mengambang `model-service-chatbot` R4 + 13 tangkapan layar) | `7c65f61` | `tsc`, `lint`, `test:all`, `test:e2e` | `tsc` **0 error**, `lint` **0 error / 0 warning**, unit **73/73 (1230 lulus)**, emulator **42/42 (711 lulus)**, `test:e2e` **250/250 lulus** (`6.6m`), **0 crash `0xC0000409`** | `log-689` (`tsc`), `log-690` (`lint`), `log-691` (`test:all`), `log-692` (`test:e2e`) |
| Fase 2 — Task 10 deploy ulang `kost-web` (prosedur B7, 13 env tetap) | — | Cloud Run B7 + GET checks + 1 `POST /api/chat` | Revisi aktif **`kost-web-00013-gl5`** (`100%` trafik, rollback `kost-web-00012-6km` tidak diperlukan); `/health` `200`, `/` `200`, `/kamar/CONTOH-01` `200`, `/pengelola` & `/pengelola/poster/label` `307`, 1 `POST /api/chat` `200` (`11,94 dtk` dingin `kost-ml`, `fallback: low_confidence`, 214 karakter), `0` error/kebocoran log | `log-693-web-deploy.txt`, `log-694-live-checks.txt` |
| Fase 2 — Task 10 catatan uji, `STATUS.md`, & penjaga akhir | *(commit ini)* | `npm test` | Unit **73/73 (1230 lulus)**, pemindaian diff nol kebocoran | `log-695-web-unit-final.txt` |

- **Catatan insiden lokal sebelum gerbang bersih Fase 2:**
  - `log-682` (`lint`): aturan `react-hooks/set-state-in-effect` menolak `setMounted(true)` di dalam `useEffect`; diganti dengan `useSyncExternalStore` idiomatik React 19 di `ChatWidget` dan `OpenChatButton` sehingga `lint` lulus **0 error / 0 warning** (`log-690`).
  - `log-688` (`test:e2e`): `248/250` lulus pada run pertama; 2 kegagalan (`business-indicators.spec.ts:314` masih mencari label tombol WA desktop pada viewport 360 px; `responsive-public.spec.ts:338` menggulir 400 px melewati batas bawah halaman `1024x768`) + perapian `lg:grid-rows-[auto_auto_auto_1fr_auto_auto]` dan `ShareRoom` `lg:flex-nowrap` diperbaiki, lalu run ulang penuh `log-692` lulus bersih **250/250 (0 gagal)**.

## Bukti per kriteria (`requirements.md` revisi)

| Kriteria | Status | Bukti |
| --- | --- | --- |
| **R1.1–R1.5** (Header adaptif Desktop/Tablet/HP sticky, pembuka katalog H1 baru + chip data nyata + CTA `>= 768`, pemberitahuan simulasi 1 baris ringkas, footer + `pb-24`, wadah `480/960/1200 px`, `scrollWidth <= viewportWidth`, `max-w-[70ch]`) | Lulus | `web/e2e/responsive-public.spec.ts` (5 viewport), `web/e2e/catalog.spec.ts`. |
| **R2.1–R2.4** (Desktop Hero 7:5 + Lokasi, sidebar `272 px` radio segmen + `MostAskedRooms` ringkas, kisi 2 kol `1024–1279` & 3 kol `>= 1280`, pita bawah 2 kartu sama tinggi; Tablet kartu horizontal + 2 kol + Lokasi\|Kontak/Bagikan; HP `<details>` `"Saring · N"` + chip hapus tanpa JS) | Lulus | `web/e2e/responsive-public.spec.ts`, `web/e2e/room-filter.spec.ts`, `web/tests/room-filter-view.test.ts`, `web/tests/room-filter.test.ts`, `web/e2e/most-asked.spec.ts`. |
| **R3.1–R3.4** (`/kamar/{code}` Desktop breadcrumb + grid `7:5`, galeri `4:3` + prev/next `44 px` + thumbnail 4 kol, `"Fasilitas kamar"` 3 kol, Lokasi 2 kol, panel kanan sticky 3 petak + WA `52 px` + `"Tanya chatbot soal kamar ini"` + Bagikan QR `88 px`; Tablet `16:10` + kartu info 1 baris + `3fr\|2fr` + bilah bawah; HP full-bleed `270 px` + titik + 3 petak + bilah bawah `"Tanya lewat WhatsApp"`; tepat 1 tautan `wa.me` kamar di `<main>`) | Lulus | `web/e2e/responsive-public.spec.ts`, `web/e2e/room-detail.spec.ts`, `web/e2e/main-flow.spec.ts`, `web/tests/catalog-static.test.ts`. |
| **R4.1–R4.4** (Chatbot mengambang: hilang tanpa `ML_BASE_URL` dan tanpa JS, `print:hidden`, launcher `56 px` pil Desktop / bulat Tablet & HP / naik `barHeight + 12 px` tanpa bertumpuk di `/kamar/{code}` 360 & 768, panel layar penuh `100dvh` + scroll lock `< 768` & mengambang `380 × <= 560` `>= 768`, `Escape` + fokus kembali ke launcher + focus trap, privasi R4.10, semua pemicu membuka panel sama) | Lulus | `web/e2e/responsive-public.spec.ts`, `web/e2e/chatbot-widget.spec.ts`, `web/tests/chat-widget.test.ts`. |
| **R5.1–R5.4** (Foto `sizes` & `srcSet` tanpa peregangan, peta `aspect-[16/10]` opt-in, hover & `:focus-visible`, target sentuh `>= 44 px`, `0` paket baru, `0` token warna baru, `0` emoji, halaman `/pengelola/**` tidak berubah) | Lulus | `web/tests/design-tokens.test.ts` (45 lulus), `web/tests/no-emoji.test.ts` (84 lulus), `web/tests/evidence-map.test.ts` (9 lulus), `web/e2e/responsive-public.spec.ts`. |

## Tangkapan layar verifikasi (13 berkas, data simulasi `CONTOH-01` & `kost-ml` tiruan)

Seluruh tangkapan layar disimpan di `docs/testing/responsive-public/` dan telah diperiksa visual (tanpa data asli UMKM):

- Katalog `/`: `katalog-360x800.png`, `katalog-768x1024.png`, `katalog-1024x768.png`, `katalog-1280x800.png`, `katalog-1920x1080.png`
- Detail kamar `/kamar/CONTOH-01`: `contoh-01-360x800.png`, `contoh-01-768x1024.png`, `contoh-01-1024x768.png`, `contoh-01-1280x800.png`, `contoh-01-1920x1080.png`
- Panel chatbot mengambang terbuka (`kost-ml` tiruan): `chat-open-360x800.png`, `chat-open-768x1024.png`, `chat-open-1280x800.png`
