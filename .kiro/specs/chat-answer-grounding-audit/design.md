# Design — chat-answer-grounding-audit

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Kebutuhan](requirements.md) · [Tugas](tasks.md)

## Batas dan aliran

- **[asumsi]** Permintaan eksplisit melalui `/pengelola/chatbot?audit=1` setelah AdminGate. Tautan tanpa pramuat. Pemuatan ulang membaca ulang paling banyak 50 entri. Tidak ada aksi tulis. Jika riwayat gagal, gunakan tampilan galat lama. Jika hanya audit gagal, riwayat tetap terbaca.
- Gunakan daftar admin yang ada dan petakan `faq:<id>` serta kode kamar di server. Tolak sumber hilang, simulasi, draf, nonaktif, waktu kosong dan pembaruan setelah jawaban. **[asumsi]** Bila satu rujukan tidak bisa dipastikan, tahan seluruh jawaban, termasuk ringkasan atau profil tanpa versi. Teks FAQ di luar dua topik tidak dikirim. Pertahankan bukti terbatas untuk tinjauan manusia. Tanpa skema data baru.
- `POST /audit-answer` privat sesuai [kontrak](../../../docs/api-contract.md), satu kumpulan melalui klien server. Kosong atau tak didukung ditangani lokal. Isi dan ID dokumen tidak dicatat. Web memeriksa jumlah, indeks dan kategori sebelum menyajikan hasil. Sumber dijelaskan melalui data lokal yang sudah disaring.
- Pencocokan deterministik per pernyataan eksplisit, termasuk bentuk negasi, kata pengecualian, jam, nominal rupiah dan kode kamar. **[asumsi]** Tanpa penyebutan kode kamar yang sesuai, tanpa harga pasti, dengan konteks masa depan atau dengan fasilitas yang tidak dicentang, tahan kesimpulan terkait. AC punya nilai ya/tidak sendiri. Prioritas pertentangan, lalu klaim sesuai yang dapat dibandingkan. Hasil berlaku untuk klaim terdeteksi saja.
- **[asumsi]** Seed 42, lima topik × tiga kelas × empat grup × tiga parafrasa. Satu grup per kelas dan topik ditahan untuk uji. Data dummy dibuat dengan templat dan label acuan terpisah dari aturan. Kasus sumber berubah harus ditahan sebelum dibandingkan. Catat cakupan keputusan selain bukti tidak cukup. Tanpa pelatihan atau panggilan luar.

## Strategi uji

Uji kontrak, aturan, batas angka, pengecualian, kontradiksi, pemisahan grup dan ekspor. Periksa sumber historis dan batas akses dengan unit, emulator serta Playwright di 360 dan 1280 px. Pastikan riwayat biasa tetap bebas panggilan model.
