# Pencarian dan panel pengelola di Figma v5

Pengujian lokal pada 15 Desember 2026. [Kebutuhan](../../.kiro/specs/figma-pencarian-dan-panel/requirements.md) · [Layar dan komponen di Figma](../../.kiro/specs/figma-pencarian-dan-panel/design.md#layar-figma-v5) · [Tugas](../../.kiro/specs/figma-pencarian-dan-panel/tasks.md)

## Hasil per tugas

Log, tangkapan layar dan PDF tersimpan di `F:\kost-scratch\figma-fitur-baru\`. Setiap baris di bawah memakai `npm run test:all` (unit dan emulator) serta `npm run test:e2e` di `web/`. Semua uji panel menggunakan sesi dan data sintetis pada emulator lokal `demo-kost-umik-susi`. Setiap tugas dicentang sesudah kedua perintah lulus.

| Tugas dan commit | Unit | Emulator | E2E | Log akhir |
| --- | ---: | ---: | ---: | --- |
| 2 · Pencarian · `410e2b2` | 2.165 | 853 | 593 | `t2-all-2.log`, `t2-e2e-2.log`, `t2-preview-3.log` |
| 3 · Bagikan · `a7eb2ce` | 2.165 | 853 | 593 | `t3-all-1.log`, `t3-e2e-1.log`, `t3-preview-1.log` |
| 4 · Ringkasan · `d303fd8` | 2.165 | 853 | 593 | `t4-all-1.log`, `t4-e2e-1.log`, `t4-preview-2.log` |
| 5 · Indikator · `113b314` | 2.165 | 853 | 593 | `t5-all-1.log`, `t5-e2e-1.log`, `t5-preview-1.log` |

## Perbandingan dengan Figma

Versi `2432905073689465805` memuat 18 frame baru yang dapat diedit, termasuk papan komponen. Layar v4 tetap ada. Pemeriksaan visual membandingkan susunan, ukuran, hierarki dan keadaan dengan Figma. Jumlah hari, harga, kode kamar dan pemenggalan baris mengikuti isi web. Tangkapan `web-search-*`, `web-empty-*`, `web-share-*`, `web-summary-*` dan `web-channels-*` mencakup lebar 360, 768, 1024 dan 1280 piksel.

- **Pencarian (R1, R5).** Isian langsung terlihat di atas saringan GET. Contoh hanya mengisi isian dan memindahkan fokus. Enter mengirim satu permintaan. Uji mencakup input pribadi, batas 200 karakter, ambiguitas, layanan mati, harga maksimum dan di bawah batas, tanpa JavaScript, serta hasil kosong. Agar tombol chat tidak menutupi kontrol, saat kartu terlihat peluncur tertutup memakai ikon 44 piksel pada HP dan 56 piksel pada layar 768 hingga 1439 piksel. Setelah kartu keluar dari layar, tampilan biasa kembali.
- **Bagikan (R2, R5).** Tiga kelompok menampilkan jumlah dan alasan masing-masing. Tautan ke pratinjau memindahkan fokus. Uji salin, berbagi, data simulasi dan data kosong memastikan alasan internal tidak ikut dalam pesan publik. Pesan tetap dikirim manual.
- **Ringkasan (R3, R5).** Periode dan tombol bulan dikelompokkan di atas daftar tindakan bernomor. Pemeriksaan meliputi tanggal resmi kosong, masa uji coba, bulan parsial dan padat, navigasi serta isolasi demo. `web-trial.png` dan `web-summary-a4.pdf` memperlihatkan masa uji coba dan hasil cetak satu halaman A4.
- **Indikator (R4, R5).** Tautan promosi memindahkan fokus ke perbandingan. Dua rentang 28 hari WIB, empat tabel, selisih dan rasio kosong terbaca pada keempat ukuran. Hari ke-55 masih menunggu. Setelah 56 hari lengkap, tabel tersedia termasuk saat aktivitas nol. Rekap 30 hari dan ekspor CSV tetap berfungsi. `web-channels-unset.png` dan `web-channels-waiting.png` mendokumentasikan dua keadaan sebelum data siap.

### Temuan dan pengujian ulang

- Di putaran pertama E2E pencarian, 592 uji lulus dan satu gagal. Uji `public-refresh.spec.ts` “at 360 px the launcher is outlined and turns navy when open” masih mengharapkan 56 piksel saat kartu pencarian terlihat. Uji sekarang memeriksa kedua ukuran dan kembalinya ukuran semula setelah gulir. Tiga uji peluncur lulus di `t2-launcher.log`, lalu seluruh 593 uji lulus di `t2-e2e-2.log`.
- Di scratchpad, perintah daftar uji pertama belum memiliki konfigurasi emulator (`t2-visual-list.log`). Pemeriksaan visual “review the catalogue search on local emulators” menunggu ikon yang disembunyikan di HP (`t2-preview-1.log`). Skrip kini memeriksa visibilitas sesuai ukuran layar dan pemuatan ikon saat terlihat. “review owner actions, waiting for official data and A4” sempat mengukur posisi sebelum kartu muncul (`t4-preview-1.log`). Skrip sekarang menunggu kartu terlihat. Semua pemeriksaan visual akhir lulus.

## Build mandiri (R5.3, R6.1)

`npm run lint` lulus (`t6-lint.log`). Salinan terpisah berisi 557 berkas terlacak dari `web/` setelah pengecualian unggah. Hash setiap salinan cocok. Dependensi disalin dari instalasi lokal. Tidak ada folder data di sebelahnya. `npm run build` menghasilkan keluaran standalone. Kedua konstanta demo kosong, tidak ada berkas data demo, lima ikon SVG hasil build identik dengan sumbernya dan konversi gambar dengan Sharp berhasil. Bukti ada di `t6-sources.log`, `t6-standalone-build.log`, `t6-prepare.log` dan `t6-check-context.log`.

Tiga uji tambahan pada build ini lulus (`t6-standalone-e2e-1.log`). Ringkasan dan Indikator dengan sesi emulator memberi HTTP 200 tanpa tautan demo. Akses langsung dengan `?demo=1` juga memberi HTTP 200 dengan pesan bahwa contoh belum tersedia, tanpa data, tombol cetak demo atau galat halaman. Dua simulasi uji asap dengan parser lokal memeriksa hasil kosong dan satu kamar yang cocok, kriteria yang terlihat serta nomor, templat dan URL kamar pada tautan WhatsApp. Tidak ada pesan yang dikirim.
