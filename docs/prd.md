---
project: Project-Capstone
partner: True Fresh Catering Bali (@truefreshcatering.bali)
title: "Product Requirements Document (PRD) — True Fresh Catering Bali Interactive Prototype & Team Review Hub"
version: "1.0.0"
date: 2026-11-28
standards:
  - "PRD-Spec-Kit-SDD"
  - "ADR-001 Modern Toolchain 2026"
  - "RFC 2119 (SHALL / MUST)"
---

# Product Requirements Document (PRD)
## Prototipe Web Interaktif Operasional & Sistem Revisi Tim — True Fresh Catering Bali

---

## 1. Project Constitution & Prinsip Non-Negosiasi

1. **Zero-Cost Mandate (`Rp 0,-`):** Seluruh pustaka, basis data, pipeline kompresi gambar, alat pengujian, hingga metode publikasi prototipe ke internet **WAJIB** 100% gratis dan bebas biaya lisensi maupun layanan berbayar tersembunyi.
2. **Modern Toolchain 2026 (ADR-001):** Mengadopsi pola arsitektur modern dengan stack bersih: Vite, React 19, Tailwind CSS, TanStack Query, Zustand, Node.js Pure ESM, Fastify, Zod, SQLite WAL, Pino, Vitest, dan Playwright.
3. **Human-in-the-Loop & Presisi Batasan UMKM:** Sistem **TIDAK BOLEH** memaksa pelanggan akhir mengisi web form e-commerce kaku dan **TIDAK BOLEH** membalas chat WhatsApp pelanggan secara otomatis layaknya bot kaku. Interaksi personal Owner <-> Pelanggan tetap berlangsung alami di WhatsApp.
4. **Data Ringan Anti-Bloat:** Seluruh bukti gambar revisi (*Before/After*) wajib dikompresi ke format WebP ringan sebelum mencapai database; database hanya menyimpan metadata terstruktur dan path berkas.
5. **Spec & TDD-First:** Setiap fitur fungsional di bawah ini dapat diuji ulang secara otomatis menggunakan skenario *Given-When-Then*.

---

## 2. Ringkasan Eksekutif & Tujuan Ganda Web

Web ini dibangun pada **Fase Prototipe Publik Tahap 1** untuk memenuhi **dua tujuan yang berjalan beriringan**:

1. **Tujuan Operasional UMKM (*True Fresh Catering Bali*):** Menyediakan prototipe interaktif penuh untuk mengatasi *Midnight Sorting Fatigue* (kelelahan rekap order malam pukul 20:00–22:00 WITA), menggantikan penulisan manual stiker box `70x50mm`, mempercepat input nota belanja pasar subuh melalui bantuan AI/OCR, memisahkan tampilan produksi dapur dari data finansial, serta menampilkan analitik laba-rugi (*net margin*) dan retensi pelanggan.
2. **Tujuan Kolaborasi Tim Capstone (6 Anggota + Owner):** Menjadikan prototipe yang dapat diakses secara publik lewat URL ini sebagai **ruang uji dan ruang kritik visual langsung**, tempat seluruh anggota tim (**FS:** Sulastian, Vani; **DS:** Axel, Jihan; **AE:** Widzar, Ilyasa) dan Owner UMKM dapat mencoba setiap halaman secara interaktif, memberi komentar spesifik per halaman, melampirkan foto revisi **Before & After** yang terkompresi otomatis, serta memeriksa kontrak JSON integrasi antar-path.

---

## 3. Problem Statement & SMART Measurable Goals

### Problem Statement
Tim Capstone Asah Dicoding 2026 (6 anggota lintas jalur FS, DS, dan AE) membutuhkan sebuah prototipe web fungsional *True Fresh Catering Bali* yang dapat ditinjau bersama secara publik sebelum integrasi penuh model AI dan pipeline Data Science dimulai. Tanpa wadah prototipe yang terhubung langsung dengan mekanisme komentar dan perbandingan visual *Before/After* per halaman, masukan tim berisiko tercecer di chat WhatsApp/Discord, tidak terlacak status pengerjaannya, atau membebani database jika anggota tim mengirim tangkapan layar beresolusi mentah secara berulang.

### SMART Goals
| ID | Sasaran Terukur | Baseline Saat Ini | Target Terukur |
| :--- | :--- | :--- | :--- |
| **G-01** | Efisiensi Rekap Pesanan Malam Owner | `> 60 menit` baca chat WA & tulis label manual | Simulasi alur rekap WA -> Approve -> siap cetak thermal dalam **`< 5 menit`** |
| **G-02** | Efisiensi Pencatatan Belanja Pasar | Ketik manual seluruh baris nota kertas | Simulasi OCR nota + *autocomplete* bahan memangkas langkah input hingga **`70%`** |
| **G-03** | Zero Financial Leak ke Role Dapur | Data bercampur di buku/catatan Excel | **`0` field nominal rupiah/ongkir/margin** bocor ke payload API & UI role `KITCHEN` |
| **G-04** | Efisiensi Penyimpanan Foto Revisi | Tangkapan layar mentah `2–8 MB` di chat WA | **`100%` gambar Before/After** terkompresi otomatis ke WebP **`<= 150 KB`** (`<= 1280px`) di luar DB |
| **G-05** | Keterlacakan Revisi Lintas Tim | Komentar tersebar di WA tanpa konteks halaman | **`100%` masukan tim** terikat ke rute halaman aktif dengan status tiket terlacak di `/review-hub` |

---

## 4. User Personas & Core Journeys

| Persona | Peran | Kebutuhan Utama di Prototipe Ini |
| :--- | :--- | :--- |
| **Owner UMKM** (*True Fresh Catering Bali*) | Pengelola Utama (`OWNER`) | Melihat ringkasan order harian, menyetujui draf chat WA, mencetak stiker thermal `70x50mm`, memindai nota pasar, memantau laba bersih, dan memberi masukan UI via PIN tim. |
| **Tim Masak Dapur** | Produksi Internal (`KITCHEN`) | Melihat kalender kuota kompor (Pagi/Siang/Sore WITA), total porsi/kebutuhan masak, dan catatan khusus (*sambal pisah*, *alergi*) dengan huruf besar tanpa melihat data uang. |
| **Sulastian & Vani** | Fullstack Web (`FS`) | Menjamin alur CRUD lintas modul berjalan konsisten, memvalidasi hasil cetak thermal, memantau papan `/review-hub`, dan mengeksekusi revisi UI/backend. |
| **Axel & Jihan** | Lead & Data Science (`DS`) | Meninjau kesesuaian format `pesanan.xlsx`, menguji modul Analitik Margin & Fluktuasi Harga Bahan, dan memvalidasi kontrak JSON untuk pipeline DS. |
| **Widzar & Ilyasa** | AI Engineer (`AE`) | Menguji simulasi *WA Draft Parser* & *OCR Struk Pasar*, lalu memeriksa dan mengomentari struktur JSON Request/Response di *API Contract Preview*. |

### Journey Utama Prototipe
1. **Akses Publik & Eksplorasi:** Reviewer membuka link publik -> memilih masuk lewat Halaman Login Simulasi atau langsung menekan *Quick Role Switcher* di topbar (`Owner` <-> `Tim Dapur`).
2. **Uji Alur Lintas Modul:** Reviewer menempel teks chat WA format mitra -> klik *Ekstrak Draf* -> koreksi/klik *Approve* -> cek apakah pesanan langsung muncul di *Prep List Dapur*, *Studio Cetak Thermal 70x50mm*, dan *Buku Kas Pemasukan*.
3. **Kirim Komentar & Foto Before/After:** Saat menemukan hal yang perlu diubah pada halaman aktif, reviewer membuka tombol mengambang **"Revisi Halaman Ini"** -> memilih nama & memasukkan PIN Tim (sekali per browser) -> mengambil tangkapan layar otomatis sebagai *Before* dan menempel (*Ctrl+V*) gambar sketsa/perbaikan sebagai *After* -> kirim. Gambar otomatis terkompresi ke WebP ringan (`<= 150 KB`).

---

## 5. Cakupan 6 Modul Operasional + Modul 7 Kolaborasi Revisi

### Modul 1 — Owner Command Overview (`/`)
- Kartu KPI harian: Total Box Terjadwal Hari Ini, Draf WA Menunggu Review, Kuota Kompor (Pagi/Siang/Sore WITA), dan Ringkasan Laba Bersih Hari/Bulan Berjalan.
- Daftar antrean prioritas: pesanan mendesak berikutnya beserta status persetujuan dan status cetak label.

### Modul 2 — Kotak Masuk Draf Pesanan WA, Matriks Langganan & Import Excel (`/orders`)
- **Penarikan Data Chat WA Terbatas Hari Tersebut (*Date-Scoped Dummy WA Pull*):**
  - Sebelum tombol **"Tarik Data Chat WA (Hari Ini)"** diklik, antrean tarikan WA baru dalam kondisi **kosong (*baseline*)**.
  - Saat diklik, web hanya menarik pesan chat WA untuk **tanggal hari berjalan / tanggal terpilih** dari **pool data dummy WA realistis** (pada fase prototipe sebelum koneksi Baileys live).
- **Penanda Status Persetujuan yang Tegas:** Setiap pesanan wajib menampilkan badge status **`Belum Disetujui`** (*Rempah/Terakota*) atau **`Sudah Disetujui`** (*Hijau Pandan*), lengkap dengan filter status (`Semua` | `Belum Disetujui` | `Sudah Disetujui`) dan ringkasan hitungan di header.
- **Split-View Human-in-the-Loop:** Sisi kiri menampilkan pesan teks chat WA mentah pelanggan; sisi kanan menampilkan formulir terstruktur siap koreksi sesuai format resmi mitra:
  - `Nama penerima` (`Nama Pemesan`)
  - `Alamat` (lengkap dengan ancer-ancer dan tautan *share lokasi*)
  - `No.Tlp` (`HP`)
  - `Orderan` (tanggal kirim, slot waktu Pagi/Siang/Sore WITA, jumlah porsi, jenis paket aktual: **`Nasi kotak`**, **`Paket Super Hemat`**, **`Paket Keluarga`** — mendukung multi-paket dalam satu pelanggan)
  - `Ongkir sesuai jarak` (`Ongkir`) + `Harga` + `REQUEST KHUSUS` permanen + `Keterangan` periode.
- **CRUD Penuh (Antisipasi Tak Terbaca & Edit Menu/Paket):**
  - **Create (`+ Tambah Pesanan Manual`):** Antisipasi apabila chat pelanggan tidak terbaca oleh parser/AI atau masuk lewat telepon.
  - **Update Multi-Menu (`order_items`):** Dalam satu pesanan yang sama, owner dapat **menambah item menu/paket baru**, **menghapus item menu tertentu**, **mengganti jenis paket** (`Nasi kotak` <-> `Paket Super Hemat` <-> `Paket Keluarga`), mengubah porsi, toggle status `OFF`, serta mengedit catatan khusus.
  - **Delete (`Hapus Pesanan`):** Menghapus draf salah baca atau pesanan yang dibatalkan.
- **Auto-Restore saat Pindah Halaman Tidak Terkait:**
  - Selama reviewer berpindah antar halaman operasional terkait (`/` Overview, `/orders`, `/thermal-studio`, `/kitchen`, `/finance`), data hasil tarikan WA dummy dan perubahannya tetap aktif agar sinkronisasi lintas modul bisa diuji.
  - Begitu reviewer berpindah ke halaman **tidak terkait** (`/analytics`, `/review-hub`, `/login`), sistem **otomatis me-*restore* data tarikan WA kembali ke kondisi *baseline* awal (kosong sebelum tombol tarik diklik)**. Auto-restore ini **tidak pernah** menghapus komentar atau foto revisi *Before/After* tim.
- **Tampilan Matriks Jadwal Langganan (*Subscription Schedule Grid* ala `pesanan.xlsx`):** Tabel matriks Pelanggan × Tanggal harian yang mendukung input porsi (`1`, `2`, `4`, `8`) atau toggle status **`OFF`** (libur di tengah periode), serta catatan *override* khusus per sel tanggal (`day_special_note`, seperti *"Tidak Acar Kuning, ganti Sawi Ijo"* atau *"Ikan suir tidak pedas"*).
- **Parser WA 2-Pola:** Mendukung ekstraksi baik dari **template form order tunggal** maupun **chat jadwal langganan multi-minggu berjeda libur** (seperti daftar tanggal aktif + tanggal libur luar kota).
- **Import / Export Format `pesanan.xlsx`:** Mengunggah atau mempratinjau pemetaan kolom aktual Excel (`No`, `Nama Pemesan`, kolom matriks tanggal harian, `Alamat`, `HP`, `PAKET`, `REQUEST KHUSUS`, `Keterangan`, `Ongkir`, `Harga`) termasuk membaca *cell comments* (`xl/comments1.xml`) per tanggal.
- **Tombol Aksi:** `Setujui Pesanan` (`Belum Disetujui` -> `Sudah Disetujui`), `Simpan Perubahan`, `Hapus Pesanan`, dan `+ Tambah Pesanan Manual`.
- **API Contract Preview (untuk AE):** Panel geser menampilkan kontrak JSON `POST /api/v1/ai/parse-wa-order`.

### Modul 3 — Studio Cetak Label Stiker Thermal `70x50mm` (`/thermal-studio`)
- **Pratinjau Stiker Real-Size:** Menampilkan stiker ukuran presisi `70mm x 50mm` (Nama Penerima, Paket & Porsi, Jam Kirim WITA, gabungan pantangan permanen + *override* menu tanggal tersebut, Alamat/Patokan singkat, Nomor Urut Box `1/10`).
- **Batch Print per Sesi (Otomatis Mengecualikan `OFF`):** Filter daftar pesanan `CONFIRMED` per tanggal dan sesi kirim — hari berstatus `OFF` otomatis tidak dicetak; centang pesanan aktif yang siap ditempel ke box Grab Express, lalu cetak massal via CSS `@media print` (`@page { size: 70mm 50mm; margin: 0; }`).
- **Panel Kalibrasi Jarak Jauh:** Penggeser `--print-offset-x` dan `--print-offset-y` (mm) + tombol cetak 1 lembar **Calibration Grid Ruler** untuk pengujian bersama owner di Bali.

### Modul 4 — Layar Produksi Dapur (`/kitchen`)
- **Pemblokiran Finansial Total:** Hanya menampilkan informasi produksi (tidak ada harga paket, ongkir, total rupiah, maupun margin).
- **Kalender & Kuota Harian (Otomatis Mengecualikan `OFF`):** Tab slot Pagi, Siang, dan Sore WITA lengkap dengan indikator kapasitas kompor/wajan dan peringatan *overcapacity*, hanya menghitung jadwal aktif (non-`OFF`).
- **Prep List Teragregasi & Request 2-Lapis:** Penjumlahan otomatis total box per varian paket aktual (`Nasi kotak`, `Paket Super Hemat`, `Paket Keluarga`) dari jadwal aktif + sorotan gabungan pantangan permanen pelanggan (mis. *"no seafood"*) dan *override* harian (mis. *"Tidak Acar Kuning, ganti Sawi Ijo"*).

### Modul 5 — Buku Kas Keuangan, Master Bahan & OCR Struk (`/finance`)
- **Arus Kas Terpadu:** Pemasukan otomatis terisi saat pesanan di-*Approve* (omset + ongkir), disandingkan dengan daftar pengeluaran belanja pasar dan operasional.
- **Simulasi AI OCR Nota Pasar (`printed` vs `handwriting`):** Unggah foto nota/struk belanja (menggunakan **Profil Kompresi OCR `<= 400 KB @ 1600px WebP`** agar ketajaman tulisan tangan tetap terjaga) -> pilih atau deteksi jenis nota (**Struk Cetak `printed`** vs **Nota Tulisan Tangan `handwriting`**) -> sistem menampilkan hasil ekstraksi baris item (*Nama Bahan*, *Qty*, *Satuan*, *Harga Satuan*, *Subtotal*) lengkap dengan **OCR Confidence Badge** untuk menyorot baris angka/tulisan tangan yang perlu koreksi manual sebelum disimpan.
- **Master Data Bahan Reusable:** Input nama bahan dilengkapi *autocomplete* dari riwayat bahan sebelumnya (mis. `Ayam Fillet`, `Beras Pulen`, `Bawang Merah`) beserta opsi tambah bahan baru secara instan.
- **Ringkasan Laba Bersih:** Kalkulasi real-time `Laba Bersih = Total Pemasukan Terkonfirmasi - (Total Belanja Bahan + Biaya Operasional)`.
- **API Contract Preview (untuk AE):** Panel JSON `POST /api/v1/ai/ocr-receipt`.

### Modul 6 — Analitik & Insight Bisnis DS (`/analytics`)
- Visualisasi tren omset vs pengeluaran harian/mingguan, margin keuntungan bersih per varian paket aktual (`Nasi kotak`, `Paket Super Hemat`, `Paket Keluarga`), fluktuasi harga bahan pasar utama, dan peringkat pelanggan loyal (*repeat orders* termasuk pola langganan multi-minggu).
- **API Contract Preview (untuk DS):** Panel JSON skema dataset & agregasi untuk Axel dan Jihan.

### Modul 7 — Sistem Komentar & Revisi *Before/After* Lintas Halaman
- **Floating Review Drawer:** Tersedia di seluruh rute halaman (`/`, `/orders`, `/thermal-studio`, `/kitchen`, `/finance`, `/analytics`, `/login`). Otomatis mencatat `page_slug` dan `active_role` saat komentar dibuat.
- **Input Gambar Before/After Terkompresi:** Mendukung pilih file, *drag-and-drop*, tempel langsung dari clipboard (`Ctrl+V`), serta tombol **"Tangkap Layar Aktif (Before)"** yang langsung memotret tampilan halaman saat itu. Seluruh gambar otomatis dikompresi ke WebP (`<= 1280px`, target `<= 150 KB`) di browser sebelum dikirim.
- **Before/After Interactive Slider:** Setiap kartu komentar yang memiliki pasangan foto menampilkan penggeser perbandingan visual *Before* vs *After* secara langsung.
- **Halaman Rekap `/review-hub`:** Papan pusat untuk memfilter seluruh masukan berdasarkan halaman, pengirim (Axel, Jihan, Vani, Widzar, Ilyasa, Sulastian, Owner), kategori (`Bug UI`, `Tambah Fitur`, `Perbaikan Alur`, `Kontrak API`), dan status (`Baru`, `Diproses`, `Selesai`).

---

## 6. Art Direction & UX Requirements (*Warm Balinese Kitchen Craft*)

1. **Palet Warna (OKLCH Tone-Step Depth):**
   - **Mode Terang Utama (Warm Alabaster):** Permukaan dasar krem hangat anti-silau (menghindari putih `#FFFFFF` menyilaukan), kartu dibedakan dengan kedalaman *tone-step* lembut tanpa *drop-shadow* berat saat diam dan tanpa garis border tipis berlebihan (*no hairline clutter*).
   - **Aksen Primer — Hijau Pandan:** Untuk status terkonfirmasi, tombol *Approve*, dan indikator kesegaran bahan.
   - **Aksen Sekunder — Rempah Terakota / Kunyit:** Untuk peringatan *draft* menunggu review, catatan alergi/sambal pisah, dan *CTA* utama.
   - **Toggle Mode Malam Lembut (Warm Charcoal):** Disediakan di topbar khusus untuk kenyamanan mata *owner* saat melakukan rekapitulasi malam hari pukul 20:00–22:00 WITA.
2. **Tipografi & Hierarki Layar:**
   - **Strict 2-Line Headline (`<= 32` karakter)** pada judul utama tiap halaman agar ringkas dan bebas bungkus teks berantakan.
   - **One Live Thing:** Setiap halaman memiliki minimal satu interaksi nyata (*live WA parser*, *interactive thermal offset preview*, *live Before/After comparison slider*, *autocomplete bahan*).
3. **Smooth Motion & Responsiveness:**
   - Navigasi menu menggunakan `document.startViewTransition` dengan proteksi klik cepat (`activeViewTransition?.skipTransition?.()`) dan indikator tab aktif `aria-selected="true"`.
   - Smooth scroll lokal menggunakan vendor `lenis.min.js` tanpa mengganggu kontainer gulir internal maupun modal.
   - Teruji bersih pada 3 ukuran layar: Desktop (`1440px`), Tablet Dapur (`768px`), dan Ponsel (`390px`).

---

## 7. Functional Requirement Specifications (FRS)

#### `FR-AUTH-01`: Simulasi Login & Quick Role Switcher RBAC
Sistem `SHALL` menyediakan halaman login simulasi (`OWNER` vs `KITCHEN`) beserta tombol *Quick Role Switcher* di topbar prototipe yang membatasi akses dan data sesuai peran aktif.
- **Skenario 1 (Sukses — Beralih ke Mode Dapur):**
  - **GIVEN** pengguna berada di dashboard prototipe pada mode `OWNER`,
  - **WHEN** pengguna menekan *Quick Role Switcher* menjadi `KITCHEN`,
  - **THEN** sistem `SHALL` mengarahkan tampilan ke `/kitchen`, menyembunyikan menu Keuangan/Analitik, dan memblokir seluruh data nominal rupiah dari response API `/api/v1/kitchen/*`.
- **Skenario 2 (Gagal — Akses Endpoint Keuangan oleh Role Dapur):**
  - **GIVEN** sesi aktif pengguna memiliki peran `KITCHEN`,
  - **WHEN** pengguna atau klien mengirim permintaan ke `GET /api/v1/finance/summary`,
  - **THEN** sistem `SHALL` menolak permintaan dengan status `403 Forbidden` dan kode galat `ERR_RBAC_001`.

#### `FR-ORD-01`: Tarik Data Chat WA Dummy (Per-Hari), Penanda Status & Auto-Restore
Sistem `SHALL` menarik chat WA dummy khusus untuk tanggal hari terpilih saat tombol *"Tarik Data Chat WA (Hari Ini)"* ditekan, menampilkan penanda `Belum Disetujui` vs `Sudah Disetujui`, dan otomatis me-*restore* antrean tarikan ke kondisi kosong (*baseline*) saat berpindah ke halaman tidak terkait.
- **Skenario 1 (Sukses — Tarik Chat WA Tanggal Terpilih & Auto-Restore saat Pindah Rute):**
  - **GIVEN** reviewer membuka `/orders` dengan kondisi awal antrean tarikan WA kosong (*baseline*),
  - **WHEN** reviewer menekan `Tarik Data Chat WA (Hari Ini)` lalu berpindah ke `/kitchen` dan setelahnya berpindah ke `/analytics`,
  - **THEN** sistem `SHALL` memuat batch dummy tanggal terpilih dengan badge `Belum Disetujui` / `Sudah Disetujui`, menjaga data tetap sinkron selama di `/kitchen`, dan otomatis me-*restore* antrean tarikan ke *baseline* kosong saat memasuki `/analytics` (tanpa menghapus data komentar di `/review-hub`).
- **Skenario 2 (Gagal — Teks Chat Manual Kosong atau Terlalu Panjang pada Parser):**
  - **GIVEN** kolom teks chat WA pada panel ekstraksi manual kosong atau melebihi 4.000 karakter,
  - **WHEN** reviewer menekan tombol `Ekstrak ke Draf`,
  - **THEN** sistem `SHALL` menampilkan pesan validasi `400 Bad Request` (`ERR_VAL_001`) tanpa membuat entri draf baru.

#### `FR-ORD-02`: CRUD Penuh Multi-Menu, Approval & Import `pesanan.xlsx`
Sistem `SHALL` menyediakan CRUD penuh pesanan (tambah manual antisipasi chat tak terbaca, tambah/hapus item menu, ganti paket, hapus pesanan), menyinkronkan jadwal aktif (`is_off = 0`) ke Dapur/Thermal/Kas saat status berubah ke `Sudah Disetujui`, serta mendukung import `pesanan.xlsx`.
- **Skenario 1 (Sukses — Edit Multi-Menu & Setujui Pesanan dengan 1 Tanggal `OFF`):**
  - **GIVEN** terdapat pesanan berstatus `Belum Disetujui` (`DRAFT_PENDING_REVIEW`) dengan `Paket Keluarga` dan 1 tanggal ditandai `OFF`,
  - **WHEN** owner menambah 1 item `Nasi kotak`, mengganti atau menyesuaikan porsi, lalu menekan `Setujui Pesanan`,
  - **THEN** sistem `SHALL` mengubah penanda menjadi `Sudah Disetujui` (`CONFIRMED`), hanya menjadwalkan hari aktif ke `/kitchen` dan `/thermal-studio` (hari `OFF` dikecualikan), serta mencatat pemasukan di `/finance`.
- **Skenario 2 (Gagal — Kuantitas Nol atau Negatif):**
  - **GIVEN** formulir pesanan memiliki nilai `quantity <= 0` pada hari aktif atau item menu kosong saat simpan,
  - **WHEN** owner mencoba menyimpan atau menyetujui pesanan,
  - **THEN** sistem `SHALL` membatalkan penyimpanan dan mengembalikan error validasi Zod `400 Bad Request`.

#### `FR-PRT-01`: Studio Cetak Label Thermal `70x50mm` & Kalibrasi Offset
Sistem `SHALL` merender pratinjau serta layout cetak `@media print` berukuran `70mm x 50mm` per label dengan pengaturan kalibrasi X/Y tersimpan.
- **Skenario 1 (Sukses — Simpan Kalibrasi & Cetak Batch):**
  - **GIVEN** terdapat minimal 1 pesanan `CONFIRMED` di daftar antrean label,
  - **WHEN** owner menggeser kalibrasi ke `offsetX: 1.5mm`, `offsetY: -1.0mm`, menyimpan profil, lalu memilih cetak batch,
  - **THEN** sistem `SHALL` menyimpan pengaturan ke tabel `printer_calibrations` dan merender elemen cetak dengan `@page { size: 70mm 50mm; margin: 0; }` serta `break-after: page`.
- **Skenario 2 (Gagal — Offset Di Luar Batas Wajar):**
  - **GIVEN** pengguna memasukkan nilai offset di luar rentang `-15mm` sampai `+15mm`,
  - **WHEN** request simpan dikirim ke server,
  - **THEN** sistem `SHALL` menolak input dengan status `400 Bad Request` agar layout cetak tidak hilang dari area stiker.

#### `FR-KIT-01`: Layar Produksi Dapur Bebas Finansial
Sistem `SHALL` menyajikan agregasi jumlah porsi jadwal aktif (`is_off = 0`) per paket aktual, takaran bahan persiapan, kuota sesi WITA, serta gabungan catatan permanen dan *override* per-tanggal tanpa menyertakan atribut harga maupun uang.
- **Skenario 1 (Sukses — Agregasi Prep List & Gabungan Request 2-Lapis):**
  - **GIVEN** terdapat pesanan `CONFIRMED` aktif untuk sesi Pagi termasuk pelanggan berpantangan `no seafood` dan *override* tanggal tersebut `Tidak Acar Kuning, ganti Sawi Ijo`,
  - **WHEN** staf dapur membuka `/kitchen`,
  - **THEN** sistem `SHALL` menampilkan total porsi teragregasi per varian paket (`Nasi kotak`, `Paket Super Hemat`, `Paket Keluarga`), mengecualikan jadwal `OFF`, dan menyorot catatan 2-lapis tersebut dengan payload JSON 100% bebas field finansial.
- **Skenario 2 (Edge Case — Tidak Ada Pesanan di Sesi Terpilih):**
  - **GIVEN** sesi Sore belum memiliki pesanan `CONFIRMED` aktif,
  - **WHEN** staf dapur memilih filter sesi Sore,
  - **THEN** sistem `SHALL` menampilkan status kosong yang informatif (*"Belum ada jadwal masak pada sesi ini"*) tanpa error.

#### `FR-FIN-01`: Pembukuan Kas, Master Bahan Autocomplete & Simulasi OCR (`printed` vs `handwriting`)
Sistem `SHALL` mencatat pengeluaran belanja pasar dengan dukungan *autocomplete* bahan baku dan ekstraksi simulasi foto nota `printed` maupun `handwriting` (Profil Kompresi OCR `<= 400 KB @ 1600px`) yang dapat diedit.
- **Skenario 1 (Sukses — Simpan Pengeluaran dari Simulasi OCR Nota Tulisan Tangan):**
  - **GIVEN** owner mengunggah foto nota pasar `handwriting` pada modal OCR di `/finance`,
  - **WHEN** sistem mengompresi foto ke WebP (`<= 400 KB @ 1600px`), menampilkan item simulasi OCR beserta *OCR Confidence Badge*, dan owner mengoreksi item berkeyakinan rendah lalu menekan `Simpan Pengeluaran`,
  - **THEN** sistem `SHALL` menyimpan transaksi debit beserta `receipt_type` dan path WebP nota, memperbarui total `Net Margin`, dan mendaftarkan nama bahan baru ke master `ingredients`.
- **Skenario 2 (Gagal — Nominal Harga Negatif atau Kosong):**
  - **GIVEN** salah satu baris pengeluaran memiliki harga satuan `< 0` atau nama bahan kosong,
  - **WHEN** owner menekan `Simpan Pengeluaran`,
  - **THEN** sistem `SHALL` menahan form dan menyorot baris yang tidak valid.

#### `FR-DS-01`: Dasbor Analitik DS & API Contract Preview
Sistem `SHALL` menampilkan grafik analitik margin per paket, tren harga bahan, dan retensi pelanggan beserta panel pratinjau JSON Contract AE/DS.
- **Skenario 1 (Sukses — Tampilkan Analitik & Kontrak JSON):**
  - **GIVEN** terdapat data transaksi seed dan pesanan terkonfirmasi di SQLite,
  - **WHEN** anggota tim DS/AE membuka `/analytics` atau menekan tombol `Lihat JSON Contract`,
  - **THEN** sistem `SHALL` menampilkan grafik agregasi terhitung dari database serta menampilkan skema JSON request/response terstandar yang dapat disalin.
- **Skenario 2 (Edge Case — Rentang Tanggal Kosong):**
  - **GIVEN** pengguna memilih rentang tanggal yang belum memiliki transaksi,
  - **WHEN** filter tanggal diterapkan,
  - **THEN** sistem `SHALL` menampilkan nilai agregat `0` dan status grafik kosong yang rapi tanpa `NaN` atau crash.

#### `FR-REV-01`: Verifikasi Identitas Tim & PIN Publik
Sistem `SHALL` mengizinkan tampilan prototipe dibaca secara publik, tetapi `MUST` memverifikasi identitas anggota tim dan PIN tim di server sebelum mengizinkan pengiriman komentar atau unggah foto.
- **Skenario 1 (Sukses — Verifikasi PIN Tim):**
  - **GIVEN** reviewer membuka *Floating Review Drawer* dan belum terverifikasi di browser saat ini,
  - **WHEN** reviewer memilih nama anggota (mis. `Widzar`) dan memasukkan `TEAM_REVIEW_PIN` yang valid ke `POST /api/v1/review-auth/verify-pin`,
  - **THEN** sistem `SHALL` menerbitkan cookie sesi `HttpOnly` bertanda tangan sehingga reviewer dapat langsung mengirim komentar dan foto.
- **Skenario 2 (Gagal — Brute-Force PIN Salah):**
  - **GIVEN** pengguna memasukkan PIN salah sebanyak 5 kali dalam 1 menit dari IP yang sama,
  - **WHEN** percobaan ke-6 dikirim,
  - **THEN** sistem `SHALL` memblokir sementara dengan HTTP `429 Too Many Requests` (`ERR_PIN_002`).

#### `FR-REV-02`: Kompresi Gambar 2-Profil (`Before/After <= 150 KB` & `OCR <= 400 KB`)
Sistem `SHALL` menerapkan Profil A (`WebP <= 1280px`, `<= 150 KB`) untuk setiap foto revisi `Before/After` dan Profil B (`WebP <= 1600px`, `<= 400 KB`) untuk foto nota OCR di browser maupun server, lalu menyimpan berkas di disk server (bukan BLOB DB).
- **Skenario 1 (Sukses — Unggah Foto Beresolusi Besar 5 MB):**
  - **GIVEN** reviewer memilih atau menempel (`Ctrl+V`) foto PNG/JPEG berukuran `5 MB` untuk slot `Before` dan `After`,
  - **WHEN** gambar diproses di browser sebelum submit,
  - **THEN** sistem `SHALL` mengecilkan dimensi maksimal ke `1280px` dan mengonversinya menjadi `image/webp` berukuran `<= 150 KB`, menampilkannya di pratinjau beserta indikator penghematan ukuran (mis. `4.8 MB -> 92 KB`), lalu server menyimpan versi sanitasi `sharp` di disk.
- **Skenario 2 (Gagal — Berkas Bukan Gambar / Polyglot / SVG):**
  - **GIVEN** pengguna mencoba mengunggah berkas `.svg`, `.html`, atau berkas `.exe` yang diganti ekstensi menjadi `.png`,
  - **WHEN** request masuk ke backend,
  - **THEN** sistem `SHALL` mendeteksi ketidakcocokan *magic bytes* dan menolak dengan `400 Bad Request` (`ERR_UPLOAD_002`) sebelum menulis ke disk.

#### `FR-REV-03`: Pengiriman Komentar Page-Aware & Slider *Before/After*
Sistem `SHALL` mengaitkan setiap komentar revisi ke `page_slug` aktif dan merender pasangan gambar *Before/After* dalam slider perbandingan interaktif.
- **Skenario 1 (Sukses — Kirim Komentar dengan Foto Before/After):**
  - **GIVEN** reviewer sudah terverifikasi PIN pada halaman `/orders`,
  - **WHEN** reviewer memilih kategori `Tambah Fitur`, menulis catatan revisi, menyertakan gambar *Before* dan *After*, lalu menekan `Kirim Revisi`,
  - **THEN** sistem `SHALL` menyimpan metadata ke tabel `review_threads` & `review_attachments` dan langsung menampilkan kartu komentar baru lengkap dengan slider geser *Before/After* pada drawer `/orders`.
- **Skenario 2 (Edge Case — Komentar Teks Saja Tanpa Foto):**
  - **GIVEN** reviewer hanya ingin menyampaikan catatan teks tanpa foto *Before/After*,
  - **WHEN** reviewer mengirim komentar valid minimal 5 karakter,
  - **THEN** sistem `SHALL` tetap menerima dan menyimpan komentar teks tersebut pada thread halaman aktif.

#### `FR-REV-04`: Papan Rekap Revisi Terpusat (`/review-hub`)
Sistem `SHALL` menyediakan halaman `/review-hub` untuk memantau, memfilter, dan memperbarui status penyelesaian seluruh masukan dari semua halaman.
- **Skenario 1 (Sukses — Filter & Update Status Tiket):**
  - **GIVEN** terdapat 6 masukan revisi dari berbagai halaman di `/review-hub`,
  - **WHEN** Vani atau Sulastian memfilter berdasarkan halaman `/thermal-studio` dan mengubah status salah satu tiket dari `Baru` menjadi `Selesai`,
  - **THEN** sistem `SHALL` memperbarui status di database dan menyinkronkan perubahan status tersebut ketika halaman `/thermal-studio` dibuka.
- **Skenario 2 (Gagal — Ubah Status Tanpa Verifikasi PIN):**
  - **GIVEN** pengunjung publik tanpa sesi PIN mencoba mengirim `PATCH /api/v1/reviews/:id/status`,
  - **WHEN** permintaan mencapai backend,
  - **THEN** sistem `SHALL` menolak dengan `401 Unauthorized` (`ERR_PIN_001`).

---

## 8. Non-Functional Requirement Specifications (nFRS Matrix)

| ID | Kategori | Batasan / Target Kuantitatif | Kriteria Pengujian & Verifikasi |
| :--- | :--- | :--- | :--- |
| **NFR-COMP-01** | Kompresi Media (2 Profil) | **Profil A (Review UI):** WebP `<= 1280px`, `<= 150 KB`. **Profil B (OCR Receipt):** WebP `<= 1600px`, `<= 400 KB`, keduanya tanpa metadata EXIF | Uji unit & integrasi memverifikasi ukuran byte hasil upload (`<= 153600` / `<= 409600` bytes) dan header EXIF kosong |
| **NFR-SEC-01** | Keamanan Input & Upload | 100% payload tervalidasi Zod; upload gambar wajib cek *magic bytes*, tolak SVG/HTML, UUID filename, `nosniff`, & rate-limit IP | Uji integrasi mengirim payload SQLi/XSS & file `.svg`/`.html` palsu harus mengembalikan `400` |
| **NFR-SEC-02** | Isolasi RBAC Dapur | `0` properti finansial pada response API maupun DOM role `KITCHEN` | Uji integrasi mem-assert `JSON.stringify(res)` pada `/api/v1/kitchen/*` tidak mengandung `price`, `revenue`, `margin`, atau `ongkir` |
| **NFR-PERF-01** | Latensi API & DB | P95 Response time `< 150ms` untuk endpoint baca/list pada beban normal; DB SQLite menggunakan mode WAL | Uji benchmark API & inspeksi header Pino response time |
| **NFR-PERF-02** | Skala Konkuren | Mampu melayani `>= 100` pengguna konkuren (*CCU*) pada endpoint baca utama & aset statis lokal dengan `0` error `5xx` | Uji beban (`autocannon` / `hey`) `>= 100 CCU` dengan cache TTL + singleflight |
| **NFR-PERF-03** | Core Web Vitals | `LCP < 1.8s`, `INP < 100ms`, `CLS < 0.05` pada build produksi | Audit Playwright / Lighthouse pada 3 viewport (`1440px`, `768px`, `390px`) |
| **NFR-A11Y-01** | Aksesibilitas & Scan | Mematuhi label ARIA, navigasi keyboard, kontras WCAG AA, dan `0 findings` pada `modern-web-guidance legacy-scan` | Jalankan `npx modern-web-guidance@latest legacy-scan .` sebelum PR |
| **NFR-COST-01** | Anggaran Finansial | Biaya infrastruktur, DB, storage gambar, dan dependensi pihak ketiga = **`Rp 0,-`** | Audit `package.json`, `.env.example`, dan target deploy Docker/Tunnel/Dokploy |

---

## 9. Scope Boundary (Batas Ruang Lingkup)

| Kategori | In-Scope (Fase 1 — Prototipe Publik & Review Hub) | Out-of-Scope / Fase 2 (Integrasi Produksi) |
| :--- | :--- | :--- |
| **Operasional UMKM** | 6 modul interaktif lengkap berbasis SQLite WAL + seed data realistis True Fresh Catering + import pratinjau Excel + cetak `@media print` `70x50mm`. | Koneksi langsung ke nomor WhatsApp Business aktif milik owner via Baileys live di produksi. |
| **AI & Data Science** | Simulasi cerdas *WA Order Parser*, simulasi *OCR Struk Pasar* editable, kalkulasi analitik DS dari DB lokal, plus **API Contract Preview Drawer**. | Inference model ML/VLM live milik tim AE (Widzar/Ilyasa) & notebook prediksi eksternal tim DS (Axel/Jihan) yang baru akan dihubungkan lewat kontrak API tersebut. |
| **Review & Revisi Tim** | *Floating Review Drawer* per halaman, auto-capture *Before*, kompresi WebP 2-lapis (`<= 150 KB`), slider *Before/After*, PIN Tim, & `/review-hub`. | Notifikasi push otomatis ke grup WA/Discord atau integrasi OAuth Google login eksternal. |
| **Infrastruktur** | Multi-stage Docker non-root siap ekspos via Cloudflare Tunnel / Tailscale Funnel / VPS Dokploy (`Rp 0,-`). | Deploy ke platform berbayar atau platform serverless tanpa disk persisten (seperti Vercel free-tier non-stateful). |
