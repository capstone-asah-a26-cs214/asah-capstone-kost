# Uji pencarian kamar dengan kalimat

14 Desember 2026, ide 9. [Kebutuhan](../../.kiro/specs/natural-language-room-search/requirements.md), [kontrak 2.7 dan 4.8](../api-contract.md) dan [hasil simulasi](../analysis/natural-language-room-search.md). Windows, Python 3.12, Node.js 24.16.0, Chromium dan emulator lokal `demo-kost-umik-susi`. Log di `F:\kost-scratch\goal-all\logs\`, nama di bawah berakhiran `.txt`.

| Tugas | Log | Hasil |
| --- | --- | --- |
| 1 | `search-1-{openapi,pipeline,target,pytest}` | Skema diekspor, 150 contoh dibuat, 28 uji Python terarah dan 966 pytest penuh lulus |
| 1 | `search-1-{types,lint,unit,build,prepare,focus}` | Tipe, lint, 2156 unit dan 10 Playwright untuk saringan GET lulus |
| 2 | `search-2b-{types,lint,unit,emulator}` | Tipe, lint, 2165 unit dan 853 emulator lulus |
| 2 | `search-2b-{build,prepare,focus}` | 16 Playwright lulus, meliputi `catalog-search`, `room-filter`, `answer-audit` dan `outline-hover` |
| 2 | `search-2c-focus` | Keempat skenario unggah foto lulus secara terpisah |
| 2 | `search-2c-all` | `npm run test:all` lulus dengan 2165 unit dan 853 emulator |
| 2 | `search-2c-e2e` | `npm run test:e2e` lulus dengan 593 skenario |

## Cakupan

- R1. Uji batas yang sama pada parser dan penghitungan kamar chatbot. Di katalog, “toilet dalam di bawah 1 juta” hanya menampilkan kamar uji Rp975.000. “Maksimal 1 juta” juga menyertakan kamar Rp1.000.000. Draf dan kamar tanpa harga tidak lolos. Kamar mandi luar perlu keterangan eksplisit.
- R2. Uji tanpa sesi, asal asing atau kosong, JSON rusak, batas byte dan karakter, kontak pribadi, hasil tidak konsisten dan layanan gagal. Browser pada 360 dan 1280 px mengirim teks hanya lewat POST, menampilkan kriteria, menjaga hasil lama jika ambigu atau gagal dan dapat menerapkan GET biasa, menghapus plafon harga serta menangani hasil kosong. Tidak ada riwayat baru di `chatAnswers` atau `chatEvents`. Browser memakai pengganti layanan lokal. Uji Python memeriksa endpoint privat.
- R3. Dari 30 grup yang dibagi per kelas, enam grup berisi 30 kalimat disisihkan untuk uji. Seluruh kriteria cocok pada 30 kalimat tersebut. Kosakata templat beririsan dengan aturan parser. Pengujian dengan calon penghuni belum dijalankan.

## Kegagalan dan pengulangan

1. `search-2-{types,lint,unit,emulator,build,prepare,focus,all}` lulus termasuk 12 skenario terarah. Di `search-2-e2e`, 591 lulus dan “every outlined button of the public pages has strong blue text under the pointer, and the blue 'Cari kamar' keeps white text (K20, T13-4)” melewati 60 detik. Uji baru “the collapsed sentence search leaves no submit button box over the catalogue” mereproduksi masalah di `search-2-regression-focus`. Saat tertutup, tombol masih terukur selebar 172,671875 px oleh Chromium. Form kini memakai `hidden` dan `group-open:block`. Uji asli tetap sama. Kedua skenario lulus sesudah perbaikan.
2. `search-2b-all` lulus. Di `search-2b-e2e`, 592 lulus dan “answers 413 to an honest Content-Length of 6 MB” di `photo-upload-body.spec.ts` mendapat status null, ECONNRESET dan nol byte jawaban. Gejala ini juga tercatat di [uji sebelumnya](owner-insights.md) pada log-1469. Penyebab putusnya koneksi belum dipastikan. Pada sesi emulator baru, empat skenario unggah dan dua rangkaian penuh lulus. Kode unggah, uji unggah dan ambang waktu tidak diubah.
