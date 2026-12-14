# Rancangan pencarian dan panel

Disetujui pemilik repo pada 15 Desember 2026 bersama spesifikasi, implementasi, pengujian dan rilis kost-web. [Kebutuhan](requirements.md) · [Tugas](tasks.md) · [Fondasi Figma](https://www.figma.com/design/v7vCY4ltGngOpNmjpXhWK8/?node-id=22-39)

## Layar Figma v5

Versi `2432905073689465805` tersimpan di file asal. [Komponen](https://www.figma.com/design/v7vCY4ltGngOpNmjpXhWK8/?node-id=105-69) memakai gaya Poppins, variabel dan instans v4. Layar menampilkan area yang berubah. Pada desktop, area isi panel selebar 960 piksel di samping navigasi. Semua kode kamar, harga, tanggal dan angka di contoh layar bersifat ilustratif.

| Alur | HP 360 | Desktop | Keadaan tambahan |
| --- | --- | --- | --- |
| Cari dengan kalimat | [Awal](https://www.figma.com/design/v7vCY4ltGngOpNmjpXhWK8/?node-id=106-239) | [Awal](https://www.figma.com/design/v7vCY4ltGngOpNmjpXhWK8/?node-id=106-701) | [Kosong](https://www.figma.com/design/v7vCY4ltGngOpNmjpXhWK8/?node-id=106-341), [layanan mati](https://www.figma.com/design/v7vCY4ltGngOpNmjpXhWK8/?node-id=106-402), [ambigu](https://www.figma.com/design/v7vCY4ltGngOpNmjpXhWK8/?node-id=106-481) |
| Bagikan | [Prioritas](https://www.figma.com/design/v7vCY4ltGngOpNmjpXhWK8/?node-id=107-900) | [Dua kolom](https://www.figma.com/design/v7vCY4ltGngOpNmjpXhWK8/?node-id=107-991) | [Tidak ada kamar](https://www.figma.com/design/v7vCY4ltGngOpNmjpXhWK8/?node-id=108-1310) |
| Ringkasan | [Tindakan](https://www.figma.com/design/v7vCY4ltGngOpNmjpXhWK8/?node-id=107-1083) | [Tindakan](https://www.figma.com/design/v7vCY4ltGngOpNmjpXhWK8/?node-id=107-1139) | [Data belum resmi](https://www.figma.com/design/v7vCY4ltGngOpNmjpXhWK8/?node-id=108-1297) |
| Indikator | [Promosi](https://www.figma.com/design/v7vCY4ltGngOpNmjpXhWK8/?node-id=108-987) | [Promosi](https://www.figma.com/design/v7vCY4ltGngOpNmjpXhWK8/?node-id=108-1118) | [Tautan](https://www.figma.com/design/v7vCY4ltGngOpNmjpXhWK8/?node-id=108-1251), [tanggal kosong](https://www.figma.com/design/v7vCY4ltGngOpNmjpXhWK8/?node-id=108-1259), [belum cukup hari](https://www.figma.com/design/v7vCY4ltGngOpNmjpXhWK8/?node-id=108-1274), [gagal](https://www.figma.com/design/v7vCY4ltGngOpNmjpXhWK8/?node-id=108-1282) |

## Keputusan tampilan yang diusulkan

Asumsi desain untuk ditinjau pemilik. Gunakan Poppins, latar `page`, permukaan putih, teks `ink`, aksi `primary`, aksen lembut `primary-soft` dengan teks `primary-strong` dan batas kontrol `control-line` dari v4. Ikon garis mendampingi teks. Biru penuh tetap terbatas pada satu aksi per layar. Utamakan HTML semantik dan tautan biasa. Komponen Figma memakai variabel dan gaya v4. Data dalam desain hanya contoh.

### Katalog

- `catalog-rooms.tsx` menempatkan dua formulir bersaudara dalam satu kartu putih di tepi bawah banner. `catalog-search.tsx` menampilkan kolom kalimat sejak awal, contoh untuk mengisi kolom, pesan privasi dan tombol Cari. Pengguna dapat mengedit contoh sebelum mengirim. Tombol Cari bergaris pada HP dan tablet, biru mulai 1024 piksel. Pencarian biasa memakai tombol bergaris.
- `room-filter-form.tsx` mempertahankan GET tanpa JavaScript, buka tutup bawaan HP, pilihan manual, isian tersembunyi batas harga dan tautan pelepas. Pisahkan formulir dengan garis dan beri judul saringan yang mudah dikenali. Saat ada saringan, ringkas pilihan HP. Jaga penjelasan kriteria, jumlah dan pemulihan saat kosong di `#kamar`.
- `POST /api/parse-room-query` hanya setelah pengiriman. Gunakan skema dan batas 200 karakter, tanpa kredensial, tanpa cache, batas waktu 15 detik, masukan tanpa atribut nama. Tetap gunakan `catalogSearchHref` dengan kriteria terstruktur. Kesalahan tampil dekat isian tanpa memindahkan halaman. Pertahankan daftar dan alur GET tanpa menunggu ML.

### Bagikan

- `promotion-priority-view.tsx` menampilkan tiga kelompok berdasarkan data yang sudah ada, dengan ikon, jumlah dan alasan per kamar. Perawatan menggunakan warna peringatan, kelengkapan biru dan siap hijau. Kondisi gagal atau belum diketahui tetap eksplisit.
- `share-available-rooms.tsx` menempatkan prioritas dan pratinjau secara berurutan di HP dan berdampingan di layar lebar yang memadai. Tautan “Ke teks bagikan” menuju `#teks-bagikan`. Dekatkan jumlah dan catatan cakupan ke pratinjau. Pertahankan textarea hanya baca, pilihan teks, status salin, Web Share bila didukung dan pengiriman manual.

### Ringkasan

- `owner-summary-view.tsx` mengelompokkan bulan dan kontrol navigasi, lalu kartu “Bahan pertimbangan pemilik” dengan rentang resmi dan daftar bernomor yang mudah dipindai. Gunakan `ownerActionText` tanpa menghitung ulang. Sediakan penjelasan bagi periode parsial, masa uji coba, tanggal kosong dan tanpa saran.
- Gunakan gaya cetak ringkas yang menjaga urutan, satu lembar A4 dan seluruh catatan. Jangan menyembunyikan isi untuk mengejar satu halaman.

### Indikator

- `indicators-view.tsx` memberi tautan ke bagian promosi dari kepala halaman. `promotion-channel-insights.tsx` membedakan keadaan tanggal belum diisi, menunggu 56 hari selesai, kegagalan dan data siap. Tampilkan dua rentang berlabel, lalu tabel per sumber. Tegaskan kolom terbaru beserta selisih tertulis. Pertahankan keterangan rasio, hari tercatat, batas interpretasi, dan tindakan yang memang tersedia.
- Satu kolom pada HP, dua saat lebar cukup. Urutan sumber, angka, kondisi saran dan nilai kosong tetap berasal dari model saat ini. Layar siklus, audit chatbot dan konteks harga di luar lingkup.

## Batas data dan pengujian

Tidak ada perubahan kontrak, endpoint, skema data, kuota, izin, model atau dependensi. Periksa kembali [kontrak](../../../docs/api-contract.md) sebelum kode bila ada kebutuhan baru. Tiga halaman privat tetap melalui `AdminGate`. Pertahankan komponen server dan batas data yang diterima klien. Jangan memasukkan catatan privat ke pesan publik. Seluruh contoh dan uji panel memakai data sintetis lokal.

Periksa struktur dan gambar Figma, lalu bandingkan dengan render web. Uji fokus, Enter, pengiriman ganda, tanpa JavaScript, input salah, layanan mati, urutan dan teks salin, ringkasan resmi dan cetak padat, keempat sumber dan status tanggal. Periksa akses anonim, tampilan sempit dan lebar, kontrol sentuh, tampilan memuat, kosong, gagal dan teks panjang. Jalankan lint, uji unit dan emulator, E2E lengkap serta build dari konteks web tanpa demo. Simpan log dan tangkapan layar di luar repo dalam `F:\kost-scratch\figma-fitur-baru\`.

## Usulan rilis setelah persetujuan

1. Tinjau diff dan isi commit tanpa rahasia, berkas lingkungan atau data mentah. Commit terarah, sinkronisasi fast-forward saja dan push main bila diizinkan. Pastikan pohon bersih dan konteks sumber lengkap.
2. Baca revisi aktif dan kebijakan invoker kost-web di `kost-umik-susi`, region `asia-southeast2`. Salin env revisi aktif apa adanya ke scratchpad sesuai [5a–5b](../../../docs/deploy-pratinjau.md), UTF-8 tanpa BOM. Pastikan tanpa emulator dan `predeploy-check.ps1 -Service web` lulus dengan env tersebut.
3. Jalankan langkah 5c dari `web` dengan sumber lokal, SA kost-web, memori 1 GiB dan maksimum dua instans. Pertahankan IAM. Periksa revisi siap, konfigurasi, IAM dan log. Bila trafik masih terikat ke revisi sebelumnya, pindahkan 100% ke revisi siap dengan `update-traffic` sesuai izin.
4. Periksa kesehatan 200, panel anonim 307, pencarian “kamar AC kamar mandi dalam” menghasilkan kriteria AC dan kamar mandi dalam, serta tautan WhatsApp tanpa mengirim. Blokir beacon dan POST lain termasuk chat, tanpa menulis ke basis data produksi. Jika terjadi kegagalan, hentikan proses dan laporkan. Jika revisi baru sudah menerima trafik, kembalikan trafik web ke revisi lama dan periksa kesehatan sesuai izin.
5. Catat hasil aktual, target rollback dan uji yang perlu pengelola di [catatan deploy](../../../docs/testing/gcp-deployment.md) dan bagian terkait [STATUS](../../../docs/STATUS.md). Commit dan push catatan bila diizinkan. Tidak ada perubahan kost-ml, IAM, billing, Firestore, Storage atau deploy layanan lain.
