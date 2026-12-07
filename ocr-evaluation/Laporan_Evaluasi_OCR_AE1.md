# Hasil Pengujian dan Evaluasi Model OCR

## 1. Dataset Pengujian

Pengujian OCR dilakukan menggunakan dataset sebanyak 143 gambar nota belanja, yang terdiri dari 78 nota printed dan 65 nota handwriting. Dataset digunakan untuk membandingkan kemampuan PaddleOCR dan EasyOCR dalam membaca teks pada nota belanja.

## 2. Metode Evaluasi

Evaluasi dilakukan menggunakan dua metrik, yaitu Character Error Rate (CER) dan Word Error Rate (WER).

CER digunakan untuk mengukur tingkat kesalahan pembacaan karakter, sedangkan WER digunakan untuk mengukur tingkat kesalahan pembacaan kata. Semakin rendah nilai CER dan WER, semakin baik hasil pembacaan OCR.

## 3. Hasil Pengujian

Berdasarkan hasil pengujian terhadap 143 nota, diperoleh hasil sebagai berikut:

| Jenis Nota | Model | CER | WER |
|---|---|---:|---:|
| Keseluruhan | PaddleOCR | 26,17% | 51,25% |
| Keseluruhan | EasyOCR | 47,72% | 84,70% |
| Printed | PaddleOCR | 7,12% | 13,97% |
| Printed | EasyOCR | 30,98% | 72,88% |
| Handwriting | PaddleOCR | 53,23% | 90,71% |
| Handwriting | EasyOCR | 71,48% | 97,22% |

## 4. Analisis dan Pembahasan

Berdasarkan hasil pengujian, PaddleOCR memperoleh nilai CER dan WER yang lebih rendah dibandingkan EasyOCR pada keseluruhan dataset, nota printed, dan nota handwriting.

Pada nota printed, PaddleOCR menunjukkan performa yang lebih baik dengan nilai CER sebesar 7,12% dan WER sebesar 13,97%. Hal ini menunjukkan bahwa PaddleOCR mampu membaca teks pada nota printed dengan tingkat kesalahan yang relatif rendah.

Namun, pada nota handwriting, nilai CER dan WER PaddleOCR masih cukup tinggi. Hal ini menunjukkan bahwa pembacaan tulisan tangan masih menjadi tantangan, terutama pada teks nama barang dan angka transaksi.

## 5. Kesimpulan

Berdasarkan hasil evaluasi menggunakan CER dan WER, PaddleOCR dipilih sebagai model OCR terbaik sementara untuk proyek ini karena memperoleh hasil lebih baik dibandingkan EasyOCR pada seluruh kategori pengujian.

Meskipun demikian, hasil pembacaan pada nota handwriting masih memerlukan validasi lebih lanjut. Oleh karena itu, PaddleOCR direkomendasikan sebagai model yang akan diteruskan ke tahap integrasi, dengan memperhatikan keterbatasan pembacaan tulisan tangan.

## 6. Keterbatasan Model

Keterbatasan yang ditemukan pada pengujian OCR meliputi:

- Pembacaan tulisan tangan masih memiliki tingkat kesalahan tinggi.
- Nama barang yang ditulis dengan bentuk huruf tidak konsisten berpotensi salah terbaca.
- Angka dan harga transaksi perlu diperiksa kembali.
- Hasil OCR belum dapat dianggap sepenuhnya akurat tanpa validasi terhadap nota asli.