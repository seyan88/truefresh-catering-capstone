# Evaluasi dan Perbandingan Model OCR

## 1. Deskripsi Proyek

Proyek ini merupakan bagian dari pengembangan sistem digitalisasi operasional True Fresh Catering Bali. Salah satu kebutuhan dalam sistem ini adalah membantu proses pencatatan pengeluaran bahan baku melalui pembacaan teks pada nota belanja secara otomatis.

Untuk memenuhi kebutuhan tersebut, dilakukan evaluasi dan perbandingan dua model Optical Character Recognition (OCR), yaitu PaddleOCR dan EasyOCR. Evaluasi bertujuan menentukan model yang memiliki performa lebih baik dalam mengenali teks pada nota belanja, baik berupa teks cetak maupun tulisan tangan.

## 2. Tujuan

Tujuan evaluasi OCR ini adalah:

- Membandingkan performa PaddleOCR dan EasyOCR dalam membaca teks pada nota belanja.
- Menguji kemampuan model dalam mengenali nota cetak dan tulisan tangan.
- Mengukur tingkat kesalahan hasil pengenalan teks menggunakan Character Error Rate (CER) dan Word Error Rate (WER).
- Menentukan model OCR yang paling sesuai untuk digunakan dalam layanan FastAPI pada proyek True Fresh Catering Bali.

## 3. Dataset

Dataset yang digunakan terdiri dari 143 gambar nota belanja dengan pembagian sebagai berikut:

| Jenis Nota | Jumlah |
|---|---:|
| Nota cetak (Printed) | 78 |
| Nota tulisan tangan (Handwriting) | 65 |
| **Total** | **143** |

Dataset digunakan sebagai bahan pengujian dan perbandingan performa kedua model OCR.

## 4. Preprocessing Data

Sebelum digunakan dalam proses evaluasi, gambar nota melalui tahap persiapan dan preprocessing citra menggunakan OpenCV.

Tahapan preprocessing dilakukan untuk membantu mempersiapkan gambar agar dapat diproses oleh model OCR. Proses ini merupakan bagian dari pengolahan citra sebelum ekstraksi teks dilakukan.

## 5. Model OCR yang Dibandingkan

Dua model OCR yang digunakan dalam evaluasi ini adalah:

### 5.1 PaddleOCR

PaddleOCR merupakan framework Optical Character Recognition yang digunakan untuk mendeteksi area teks dan mengenali karakter pada gambar. Model ini dievaluasi untuk mengetahui kemampuannya dalam membaca teks pada nota cetak dan tulisan tangan.

### 5.2 EasyOCR

EasyOCR merupakan library OCR berbasis deep learning yang digunakan sebagai model pembanding. Pengujian dilakukan menggunakan dataset dan metrik evaluasi yang sama dengan PaddleOCR agar hasil perbandingan dapat dianalisis secara konsisten.

## 6. Metode Evaluasi

Evaluasi dilakukan menggunakan dua metrik berikut:

- **Character Error Rate (CER):** mengukur tingkat kesalahan karakter antara hasil OCR dan teks referensi (ground truth).
- **Word Error Rate (WER):** mengukur tingkat kesalahan kata antara hasil OCR dan teks referensi (ground truth).

Semakin rendah nilai CER dan WER, semakin kecil tingkat kesalahan pengenalan teks yang dihasilkan model.

## 7. Hasil Perbandingan Model

Berdasarkan hasil evaluasi terhadap kedua model, diperoleh hasil sebagai berikut:

| Model OCR | CER | WER |
|---|---:|---:|
| PaddleOCR | **26,17%** | **51,25%** |
| EasyOCR | 47,72% | 84,70% |

### Analisis Hasil

PaddleOCR memperoleh nilai CER sebesar 26,17% dan WER sebesar 51,25%. Sementara itu, EasyOCR memperoleh CER sebesar 47,72% dan WER sebesar 84,70%.

Hasil tersebut menunjukkan bahwa PaddleOCR memiliki tingkat kesalahan karakter dan kata yang lebih rendah dibandingkan EasyOCR pada dataset pengujian yang digunakan.

Dengan demikian, PaddleOCR dipilih sebagai model OCR untuk diimplementasikan pada layanan FastAPI dalam proyek True Fresh Catering Bali.

## 8. Implementasi FastAPI OCR

Setelah proses evaluasi dan pemilihan model selesai, PaddleOCR digunakan dalam pengembangan layanan REST API menggunakan FastAPI.

Layanan ini bertugas menerima gambar nota dan mengembalikan hasil ekstraksi teks dalam format JSON.

Endpoint yang tersedia:

| Method | Endpoint | Fungsi |
|---|---|---|
| GET | `/` | Memeriksa layanan OCR |
| GET | `/health` | Memeriksa kondisi layanan |
| POST | `/extract-receipt` | Memproses gambar nota dan mengekstrak teks |

Endpoint `/extract-receipt` menerima gambar melalui format `multipart/form-data` dengan field `file`.

Hasil respons menyediakan informasi berupa:

- `rawText`: keseluruhan teks hasil OCR.
- `lines`: daftar teks yang dikenali per baris beserta confidence score.
- `totalLines`: jumlah baris teks yang berhasil dikenali.
- `avgConfidence`: rata-rata confidence score hasil OCR.
- `processingTime`: waktu pemrosesan OCR.

Hasil ekstraksi tersebut digunakan sebagai masukan untuk proses pengolahan data lanjutan oleh layanan GenAI yang dikembangkan oleh anggota tim lainnya.

## 9. Keterbatasan Evaluasi

Meskipun PaddleOCR memberikan hasil lebih baik dibandingkan EasyOCR, proses pengenalan teks masih memiliki beberapa keterbatasan, antara lain:

- Hasil pembacaan tulisan tangan dapat mengalami kesalahan karena bentuk karakter yang tidak konsisten.
- Kualitas gambar nota dapat memengaruhi hasil pengenalan teks.
- Tata letak dan format nota yang berbeda dapat memengaruhi urutan serta kelengkapan teks yang diekstrak.
- Hasil OCR belum secara otomatis menjamin informasi transaksi menjadi data terstruktur seperti nama bahan, jumlah, satuan, dan harga.

Oleh karena itu, hasil OCR masih memerlukan proses pengolahan lanjutan agar dapat digunakan dalam pencatatan pengeluaran pada Buku Kas.

## 10. Kesimpulan

Berdasarkan hasil evaluasi menggunakan Character Error Rate (CER) dan Word Error Rate (WER), PaddleOCR menunjukkan performa yang lebih baik dibandingkan EasyOCR pada dataset sebanyak 143 gambar nota belanja.

PaddleOCR kemudian dipilih dan diimplementasikan ke dalam layanan FastAPI sebagai komponen OCR pada sistem True Fresh Catering Bali. Layanan tersebut menghasilkan teks mentah, daftar teks per baris, serta confidence score yang dapat dimanfaatkan oleh proses pengolahan data selanjutnya.

Dengan adanya evaluasi dan implementasi ini, diharapkan proses pembacaan nota belanja dapat membantu mengurangi kebutuhan pencatatan transaksi secara manual.