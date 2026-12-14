# Requirements — chat-answer-grounding-audit

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Rancangan](design.md) · [Tugas](tasks.md)

Q8A · Ide 5. Sebagai pengelola, saya ingin menemukan klaim yang perlu diperiksa dalam riwayat chatbot agar dapat meninjau FAQ dan data kamar yang bersangkutan.

## R1 · Pemeriksaan atas permintaan

1. WHEN pengelola memilih pemeriksaan pada riwayat, THE SYSTEM SHALL menilai paling banyak 50 jawaban tersamar terbaru dengan rujukan tersimpan dan menampilkan hasil di dekat jawaban. Membuka riwayat biasa tidak memanggil layanan model.
2. IF sesi atau hak admin tidak sah, THEN THE SYSTEM SHALL menolak akses sebelum membaca riwayat, mengambil fakta atau memanggil layanan model.
3. IF daftar kosong, THEN THE SYSTEM SHALL menampilkan keadaan kosong tanpa permintaan audit. IF pembacaan fakta atau layanan audit gagal, THEN THE SYSTEM SHALL tetap menampilkan riwayat yang berhasil dibaca dan cara mencoba lagi.

## R2 · Bukti dan privasi

1. WHEN semua rujukan tersedia, THE SYSTEM SHALL mencocokkan ID dokumen dengan FAQ atau kamar aktif dan terverifikasi yang belum berubah sejak jawaban dibuat.
2. IF sumber hilang, tidak dapat diverifikasi atau telah diperbarui, THEN THE SYSTEM SHALL menampilkan “Fakta saat jawaban dibuat tidak dapat dipastikan” dan menahan penilaian jawaban tersebut.
3. THE SYSTEM SHALL membatasi masukan pemeriksaan pada teks jawaban tersamar dan fakta relevan. Tidak ada pengiriman pertanyaan, akun, kontak, metadata pengunjung, akses Gemini, penulisan riwayat atau salinan fakta baru.

## R3 · Aturan dan keluaran

1. WHEN ada bukti eksplisit tentang hewan termasuk pengecualian, jam malam, status, harga bulanan atau fasilitas, THE SYSTEM SHALL menampilkan “Sesuai”, “Perlu diperiksa” atau “Bukti tidak cukup”, beserta sumber dan topik untuk klaim yang dibandingkan.
2. IF ada pertentangan jelas, THEN THE SYSTEM SHALL mendahulukan “Perlu diperiksa”. IF konteks ambigu, THEN THE SYSTEM SHALL menghindari kepastian palsu dan mengingatkan bahwa manusia tetap meninjau hasil.
3. IF masukan kosong, rusak, melebihi batas atau memiliki kolom asing, THEN THE SYSTEM SHALL menolak sesuai kontrak tanpa mengungkap isi masukan. IF respons rusak, THEN THE SYSTEM SHALL menahan penilaian.

## R4 · Evaluasi luring

1. WHEN pipeline dijalankan, THE SYSTEM SHALL menghasilkan 180 pasangan simulasi berlabel, membagi pengembangan dan pengujian berdasarkan grup parafrasa, lalu menyimpan jumlah kelas, akurasi, precision, recall, macro-F1, confusion matrix dan cakupan.
2. IF data kosong, grup tumpang tindih atau kelas tidak lengkap, THEN THE SYSTEM SHALL menolak evaluasi. Hasil tidak dipakai sebagai angka mutu produksi.
