# Checklist Tech Stack Asah 2026

Sumber: "[Asah 2026] Checklist Tech Stack - 3 LP", Dicoding. Teks resmi
disalin dari berkas pemilik repo (7 Desember 2026). Hanya format markdown
(judul dan daftar) yang ditambahkan; kata-katanya tidak diubah. Pemetaan
status dan bukti per butir ada di [README](../README.md), bagian
"Pemetaan checklist Asah".

## FULL-STACK — Main Quest

1. Menyelesaikan satu masalah UMKM yang jelas untuk pengguna yang spesifik.
2. Memiliki minimal 2 fitur utama yang menjawab masalah tersebut.
3. Memberikan hasil yang sesuai dengan aksi atau input pengguna.
4. Memberi tanda yang jelas saat aksi berhasil, gagal, atau sedang diproses.
5. Mudah digunakan pelaku UMKM dengan panduan yang jelas.
6. Dapat diakses publik secara online melalui browser, termasuk di ponsel.

## FULL-STACK — Side Quest

Arsitektur & Teknologi:

- Front-end dan Back-end dibangun terpisah (decoupled) dan saling terhubung melalui networking call.
- Front-end dibangun dengan module bundler (seperti Vite atau Webpack).
- Back-end dibangun dengan Express dan URL API sesuai konvensi (misal: /api/v1/resource).
- Antarmuka menggunakan CSS framework dan UI component modern.
- Networking calls menggunakan Axios.

Integrasi & Data:

- Data tersimpan secara persisten.
- Layanan Gen AI diakses melalui Backend, bukan langsung dari Frontend.
- Hasil tim Data Science (dasbor, prediksi, atau rekomendasi) tampil pada fitur yang relevan.
- Riwayat hasil layanan Gen AI tersimpan di database.

Keandalan:

- Backend memvalidasi data menggunakan schema validation (seperti Joi).
- Menangani kegagalan aplikasi maupun layanan Gen AI dan Data Science dengan pesan yang jelas.

Pengalaman Pengguna:

- Mockup dibuat sebelum pengembangan.
- Antarmuka responsif dengan keputusan desain yang jelas, bukan sekadar mengikuti template umum.

Kolaborasi & Distribusi:

- Riwayat kode dikelola dengan Git dan GitHub (atau layanan sejenis).
- Kontrak API atau format data disepakati dengan tim Gen AI dan Data Science sebelum pengembangan.
- Aplikasi di-deploy ke layanan gratis atau free tier (seperti Netlify, Render, Neon, atau Cloudflare Pages).

## GEN AI — Main Quest

1. Menjelaskan permasalahan yang mau diselesaikan oleh model yang akan dibuat di README.
2. Membangun model AI yang disesuaikan dengan keadaan data yang disediakan oleh tim Data Science.
3. Menerapkan tahapan preprocessing data sebelum digunakan oleh model AI.
4. Diperbolehkan menggunakan API data publik, sumber data, dataset, library, maupun data pribadi apa pun, dengan mencantumkan sumber setiap item yang digunakan di README.
5. Membangun fitur tambahan generatif AI yang memanfaatkan API model proprietary seperti ChatGPT, Gemini, dll.
6. Membandingkan minimal 2 model atau konfigurasi dengan metrik yang sama, lalu menuliskan tabel perbandingan dan alasan pemilihan model terbaik di README.
7. Bekerja sama dengan anggota tim dari Full-stack dalam mengembangkan REST API menggunakan FastAPI atau Flask untuk melakukan serving model AI yang dapat diakses secara online oleh back-end aplikasi.

## GEN AI — Side Quest

Pengembangan Model AI:

- Memeriksa keseimbangan jumlah data antarkelas pada dataset dari tim Data Science dan menanganinya JIKA tidak seimbang, lalu menjelaskan penanganannya di README.
- Menerapkan teknik untuk meningkatkan kinerja model, seperti augmentasi data atau penyetelan hyperparameter, lalu menuliskan pengaruhnya terhadap hasil model di README.
- Menguji model menggunakan data uji yang disisihkan dengan metrik yang sesuai dengan jenis tugasnya, seperti F1-score untuk klasifikasi atau precision@k untuk rekomendasi, lalu menuliskan hasilnya di README.
- Melatih model tambahan yang melengkapi solusi, misalnya model klasifikasi sentimen ulasan pelanggan dengan minimal 2 kelas, yaitu positif dan negatif. Hasilnya dapat ditampilkan di aplikasi web tim atau di dasbor tim Data Science.

Fitur AI Generatif dan Model Pendukung:

- Membangun sistem RAG yang terdiri dari model generation (API proprietary atau SLM/LLM open-source yang di-host lokal), model embedding, dan vector database (ChromaDB, FAISS, Pinecone, Weaviate).
- Menjadikan model AI yang dilatih di Main Quest sebagai model klasifikasi intent dengan minimal 4 intent, seperti tanya produk, pemesanan, keluhan, dan lainnya. Hasil klasifikasi dipakai untuk mengarahkan pertanyaan ke alur yang sesuai, misalnya pertanyaan produk dijawab oleh sistem RAG dan keluhan diteruskan ke pemilik usaha.
- Menyusun prompt terstruktur (template, few-shot) agar hasil konsisten dengan gaya bahasa usaha.
- Membatasi chatbot agar menolak pertanyaan di luar konteks usaha dengan sopan, lalu mengujinya menggunakan minimal 10 pertanyaan di luar konteks dan menuliskan hasilnya di README.
- Note: Menggunakan SLM/LLM open-source yang di-host secara lokal sebagai komponen generation mendapat nilai tambah, selama model dapat diakses oleh tim Web (Fullstack).

Penyajian dan Integrasi Model:

- Menyepakati kontrak API bersama tim Full-stack, meliputi endpoint, format request/response, dan kode error, sebelum pengembangan dimulai.
- Menangani input yang tidak valid dan kegagalan layanan AI, termasuk saat API model generatif lambat atau mencapai batas kuota gratis, dengan pesan yang jelas bagi pengguna.
- Mengintegrasikan solusi ke kanal yang dipakai UMKM, seperti Telegram atau WhatsApp. Untuk WhatsApp, tim dapat menggunakan nomor uji gratis dari WhatsApp Cloud API.
- Menyediakan dokumentasi API yang dapat dicoba langsung, seperti Swagger atau OpenAPI.

## DATA SCIENCE — Main Quest

1. Mengidentifikasi dan menganalisis bersama tim masalah UMKM yang akan diselesaikan dan menjelaskan peran data dalam solusi tersebut.
2. Merumuskan pertanyaan bisnis yang dapat dijawab melalui analisis data.
3. Melakukan seluruh tahapan pengolahan data (data wrangling).
4. Mengolah dan menganalisis data untuk menjawab pertanyaan bisnis, disertai penjelasan proses dan hasilnya.
5. Menyajikan temuan dan rekomendasi yang mudah dipahami serta relevan dengan solusi tim.
6. Menyediakan data atau hasil analisis dalam bentuk yang dapat digunakan oleh anggota tim lain, disertai penjelasan cara penggunaannya.
7. Memeriksa ketepatan data dan hasil analisis sebelum digunakan dalam solusi akhir.

## DATA SCIENCE — Side Quest

Dasbor untuk Memantau Bisnis:

- Mengembangkan dasbor interaktif menggunakan Streamlit atau teknologi visualisasi lain yang sesuai.
- Menampilkan indikator bisnis dan menyediakan filter yang relevan untuk membantu pengguna memahami kondisi bisnis.
- Menyediakan pembaruan data melalui unggahan file atau koneksi ke sumber data.
- Memprioritaskan penggunaan data primer yang diperoleh langsung dari UMKM. Jika data primer tidak tersedia atau belum mencukupi, boleh menggunakan data dummy atau data publik yang sesuai dengan karakteristik data asli.
- Mengintegrasikan dasbor ke aplikasi web bersama tim Full-stack.

Penyediaan Data untuk Model AI:

- Menyepakati kebutuhan dan format data bersama tim Gen AI. Jika data primer tidak mencukupi, boleh menggunakan data dummy atau data publik. Penggunaan data dummy atau data publik harus diberi label yang jelas, disertai penjelasan sumber atau cara pembuatannya serta keterbatasan penggunaannya.
- Melakukan pelabelan, transformasi, atau feature engineering sesuai kebutuhan model.
- Menyusun kamus data (data dictionary) atau penjelasan isi dataset agar mudah digunakan.
- Menyiapkan pembagian data yang sesuai untuk training dan testing model serta mencegah kebocoran data.

Model Prediksi untuk Fitur Aplikasi:

- Mengembangkan model classification, regression, forecasting, dan model lain yang sesuai kebutuhan fitur.
- Melakukan feature engineering dan mengevaluasi pengaruhnya terhadap kinerja model.
- Menguji model pada data yang tidak digunakan untuk training dengan pembagian data dan metrik evaluasi yang sesuai.
- Membandingkan hasil model dan menjelaskan keterbatasannya jika menguji lebih dari satu model.
- Mengintegrasikan hasil prediksi ke aplikasi web bersama tim Full-stack.
