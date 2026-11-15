# Keputusan Tim — Katalog Online Kamar Kost Umik Susi (A26-CS214)

Disusun dari `CLAUDE.md` bagian 4 (Stack) dan bagian 10 (Keputusan tim) pada 15 November 2026, lalu diperbarui pada tanggal yang sama dengan keputusan atas pertentangan antara PDF sumber dan `CLAUDE.md`. Status memakai tiga nilai: dikonfirmasi, asumsi, terbuka. Baris berstatus dikonfirmasi mencantumkan sumbernya di kolom terakhir. "Belum ditetapkan" berarti belum ada nama yang ditunjuk untuk mengonfirmasi; pemilik spec dari `CLAUDE.md` bagian 3 dicantumkan hanya sebagai petunjuk.

| Keputusan | Pilihan saat ini | Status | Siapa yang harus mengonfirmasi |
| --- | --- | --- | --- |
| Frontend (`web`) | React dengan Vite | asumsi | Seluruh tim; cocokkan dengan Checklist Tech Stack Asah |
| Backend (`api`) | Node.js dengan Express | asumsi | Seluruh tim; cocokkan dengan Checklist Tech Stack Asah |
| Validasi skema di sisi server | Zod | asumsi | Seluruh tim; cocokkan dengan Checklist Tech Stack Asah |
| Layanan model (`ml`) | Python, FastAPI, scikit-learn, pandas | asumsi | Seluruh tim; cocokkan dengan Checklist Tech Stack Asah |
| Database | PostgreSQL di Supabase | asumsi | Seluruh tim; cocokkan dengan Checklist Tech Stack Asah |
| Penyimpanan foto | Supabase Storage | asumsi | Seluruh tim; cocokkan dengan Checklist Tech Stack Asah |
| Model generatif | Gemini lewat API key, dipanggil hanya dari layanan `ml` | asumsi | Seluruh tim; cocokkan dengan Checklist Tech Stack Asah |
| Sesi login | Tabel sesi di PostgreSQL dengan cookie httpOnly bertanda tangan | asumsi | Seluruh tim; cocokkan dengan Checklist Tech Stack Asah |
| Hosting | Google Cloud Run, tiga layanan | asumsi | Seluruh tim; cocokkan dengan Checklist Tech Stack Asah |
| Bahasa `web` dan `api` | JavaScript | asumsi | Fawwaz dan Darren |
| Login pengelola | Masuk dengan username; kata sandi di-hash dengan argon2id; sesi berlaku 7 hari | asumsi | Fawwaz dan Darren |
| Perintah `web` (dev, build, test) | Uji dengan Vitest. dev: `npm run dev`; build: `npm run build`; test: `npm test`. `<ISI>` di CLAUDE.md belum diganti. | asumsi | Fawwaz dan Darren |
| Perintah `api` (dev, test) | Uji dengan Vitest dan Supertest. dev: `npm run dev`; test: `npm test`. `<ISI>` di CLAUDE.md belum diganti. | asumsi | Fawwaz dan Darren |
| Perintah `ml` (dev, test, pipeline) | Uji dengan pytest. dev: `uvicorn app.main:app --reload`; test: `pytest`; pipeline: `python -m pipelines.<nama>`. `<ISI>` di CLAUDE.md belum diganti. | asumsi | Fawwaz dan Darren |
| Cara klasifikasi pertanyaan | Model ringan yang dilatih untuk intent dengan data latih dan uji terpisah. Gemini hanya menyusun jawaban. | asumsi | Andi |
| Pemisahan endpoint klasifikasi dan chatbot | Endpoint klasifikasi dan chatbot terpisah | asumsi | Andi dan checklist Asah |
| Sumber kamar paling diminati | Tabel data acuan yang diisi pengelola. Definisi dan periodenya belum ditentukan. | asumsi | PIC |
| Nilai status kamar | Tiga nilai: tersedia, terisi, belum terkonfirmasi | dikonfirmasi | Sudah dikonfirmasi; sumber: Project Plan, tabel fitur dan rencana pengujian |
| Identitas kamar | Kamar diidentifikasi dengan kode unik. Nama kamar opsional sebagai label. | asumsi | Belum ditetapkan; pemilik spec `room-management`: Fawwaz; data Bondan |
| Sumber dataset harga | Belum dipilih. Batasnya: hanya dataset publik berlisensi jelas; tanpa scraping. | terbuka | Belum ditetapkan; pemilik spec `price-prediction`: Andi |
| Objek clustering | Belum dipilih: data primer kamar atau dataset pembanding. Satu dataset untuk kedua konfigurasi. | terbuka | Belum ditetapkan; pemilik spec `clustering-comparison`: Andi, Abhista, Bondan |
| Kedudukan prediksi harga | Tetap fitur tambahan. Pekerjaan dataset harga di jadwal hanya berjalan bila spec tambahan `price-prediction` dibuka; endpoint-nya juga hanya dibuat saat itu. | asumsi | Andi |
| Letak logika cleaning | Ditulis sebagai skrip di `ml/pipelines` dan dipanggil dari notebook, sehingga notebook tetap bisa dijalankan ulang. | asumsi | Bondan |
| Letak template prompt | Disimpan di layanan `ml`. Kata "backend" di Project Plan dibaca sebagai sisi server. | asumsi | Andi |
| Porsi AI | Project Plan yang mengikat: chatbot, klasifikasi pertanyaan, clustering, dan layanan FastAPI adalah pekerjaan wajib. Syarat: katalog tetap berjalan tanpa layanan model. | dikonfirmasi | Sudah dikonfirmasi; sumber: Project Plan |
