export interface GuideStepItem {
  route: string;
  shortLabel: string;
  title: string;
  ownerDivisions: string;
  summary: string;
  umkm: {
    tujuan: string;
    yangAdaDiHalaman: string[];
    caraPakai: string[];
  };
}

export const APP_GUIDE_STEPS: GuideStepItem[] = [
  {
    route: '/login',
    shortLabel: 'Login',
    title: 'Gerbang Masuk (Owner & Dapur)',
    ownerDivisions: 'FS: Auth & RBAC',
    summary: 'Pemisahan pintu masuk pengelola bisnis dan staf dapur agar data keuangan tetap aman.',
    umkm: {
      tujuan:
        'Halaman awal untuk memilih peran sebelum masuk ke aplikasi. Owner dapat mengakses seluruh modul usaha (pesanan, stiker, kas, dan laporan), sedangkan staf dapur hanya melihat jumlah masakan tanpa angka rupiah.',
      yangAdaDiHalaman: [
        'Form Masuk Owner di sisi kiri dengan akses penuh ke seluruh modul operasional dan keuangan.',
        'Tombol "Beralih ke Mode Dapur" yang memutar kartu ke layar Masuk Dapur khusus tablet tim masak.',
        'Kartu sambutan panduan di bagian bawah untuk mempelajari alur aplikasi sebelum mulai.',
      ],
      caraPakai: [
        'Klik "Buka Dashboard Owner" untuk mencoba seluruh fitur sebagai pengelola True Fresh Catering.',
        'Klik "Beralih ke Mode Dapur" lalu masuk untuk menguji bahwa staf dapur hanya melihat porsi masak tanpa data harga atau kas.',
      ],
    },
  },
  {
    route: '/',
    shortLabel: 'Overview',
    title: 'Overview Kendali Harian',
    ownerDivisions: 'FS: Ringkasan Operasional & DS KPI',
    summary: 'Pusat pantau kondisi pesanan belum disetujui, box aktif hari ini, dan proyeksi laba berjalan.',
    umkm: {
      tujuan:
        'Memberi gambaran cepat kepada Owner setiap pagi dan malam mengenai berapa pesanan yang masih menunggu persetujuan, total porsi terkonfirmasi yang harus dimasak, serta estimasi pemasukan bersih hari berjalan.',
      yangAdaDiHalaman: [
        'Kartu ringkasan jumlah order berstatus Belum Disetujui dan total Box Terjadwal Aktif.',
        'Kartu Proyeksi Laba Bersih Berjalan yang langsung bertambah saat pesanan di Antrean disetujui.',
        'Daftar Antrean Pesanan Aktif terbaru beserta tombol pintas menuju Antrean Pesanan dan Studio Stiker.',
      ],
      caraPakai: [
        'Cek apakah masih ada pesanan berstatus Belum Disetujui sebelum dapur mulai memasak.',
        'Klik "Buka Antrean Pesanan" untuk memeriksa chat WhatsApp masuk, atau klik kartu Mode Dapur di atas untuk simulasi tampilan koki.',
      ],
    },
  },
  {
    route: '/orders',
    shortLabel: 'Antrean Pesanan',
    title: 'Antrean Pesanan & Input Chat WA',
    ownerDivisions: 'FS + AE (Parser Chat & Import Excel)',
    summary: 'Tarik chat WhatsApp harian, input copy/paste format chat pelanggan, edit multi-menu, hingga cetak stiker langsung.',
    umkm: {
      tujuan:
        'Tempat utama Owner memeriksa pesanan harian dari WhatsApp, memverifikasi kelengkapan menu sebelum disetujui ke dapur, dan mengantisipasi chat yang gagal terbaca melalui input copy/paste format.',
      yangAdaDiHalaman: [
        'Tombol "Tarik Data Chat WA" di kanan atas untuk menarik daftar pesanan khusus pada tanggal terpilih.',
        'Tombol "Tambah Manual" dilengkapi fitur "Input Copy/Paste Chat": tempelkan balasan form WA pelanggan agar Nama, Alamat, No. HP, Paket, Porsi, Sesi, Ongkir, dan Catatan langsung terisi otomatis.',
        'Panel detail kanan untuk mengubah data penerima, menambah/menghapus paket, serta menyetujui pesanan (Belum Disetujui menjadi Sudah Disetujui).',
        'Tombol "Cetak Stiker" yang langsung muncul pada setiap pesanan yang Sudah Disetujui, serta tab Matriks Langganan (status OFF harian) dan tab Import Excel pesanan.xlsx.',
      ],
      caraPakai: [
        'Klik "Tarik Data Chat WA" untuk memuat contoh tarikan chat hari ini, lalu periksa dan klik "Setujui Pesanan" pada order yang valid.',
        'Jika ada pesanan masuk manual lewat chat, klik "Tambah Manual" lalu tempel format balasan WA pelanggan ke kotak "Input Copy/Paste Chat" dan tekan Simpan ke Antrean.',
        'Data tarikan chat bersifat sementara untuk simulasi: jika kamu berpindah ke halaman lain, daftar tarikan otomatis dikosongkan kembali.',
      ],
    },
  },
  {
    route: '/thermal-studio',
    shortLabel: 'Stiker Thermal',
    title: 'Studio Cetak Stiker Thermal',
    ownerDivisions: 'FS: Generator PDF Thermal Vector',
    summary: 'Cetak resi paket hitam-putih ukuran 70x50 mm atau 100x75 mm yang dipisah rapi per pesanan.',
    umkm: {
      tujuan:
        'Menghasilkan stiker tempel box catering berdesain resi paket monokrom yang siap ditempel kurir, lengkap dengan nama penerima, nomor HP, jumlah box, paket, catatan khusus (misal sambal dipisah), dan barcode.',
      yangAdaDiHalaman: [
        'Pilihan ukuran kertas thermal: Stiker Box (70x50 mm) atau Resi Paket (100x75 mm).',
        'Daftar stiker yang dikelompokkan dan dipisah per pesanan pelanggan, lengkap dengan tombol "Cetak Pesanan Ini".',
        'Slider Geser Kiri/Kanan dan Atas/Bawah plus "Grid Kalibrasi" dan "Reset 0 mm" untuk penyesuaian bila tinta di printer thermal fisik agak bergeser.',
        'Modal pratinjau PDF berukuran kertas thermal asli tanpa tanggal atau URL browser, siap dicetak langsung atau diunduh ke aplikasi printer Bluetooth/USB.',
      ],
      caraPakai: [
        'Biarkan slider kalibrasi di Normal (0.0 mm) bila cetakan printer thermal sudah pas.',
        'Pilih satu pesanan lewat tombol filter atau langsung klik "Cetak Pesanan Ini" pada kotak pelanggan yang diinginkan.',
        'Di jendela PDF yang terbuka, klik "Print Resi Thermal" ke printer thermal, atau klik "Unduh PDF" untuk dikirim lewat HP ke aplikasi seperti RawBT / Blueprint.',
      ],
    },
  },
  {
    route: '/kitchen',
    shortLabel: 'Dapur',
    title: 'Layar Produksi Dapur',
    ownerDivisions: 'FS: Strict Zero-Finance Projection',
    summary: 'Tampilan kerja koki berisi total porsi per paket, sesi kirim WITA, dan daftar pantangan tanpa angka rupiah.',
    umkm: {
      tujuan:
        'Membantu tim dapur fokus memasak dan membungkus pesanan sesuai jam pengiriman (Pagi, Siang, Sore) beserta catatan alergi setiap pelanggan tanpa terganggu informasi harga maupun keuangan.',
      yangAdaDiHalaman: [
        'Ringkasan total porsi tiap paket yang sudah berstatus Sudah Disetujui per sesi pengiriman.',
        'Kartu catatan khusus dan pantangan makanan pelanggan (baik catatan permanen seperti no seafood maupun catatan harian).',
        'Pengurangan otomatis terhadap jadwal langganan yang ditandai OFF di Matriks Langganan.',
      ],
      caraPakai: [
        'Masuk menggunakan akun Staf Dapur pada layar Login (atau klik "Mode Dapur" saat mode preview) untuk membuka tampilan tablet khusus ruang masak.',
        'Saat Owner menekan "Setujui Pesanan" di Antrean Pesanan, porsi masakan langsung bertambah di layar ini.',
      ],
    },
  },
  {
    route: '/finance',
    shortLabel: 'Keuangan & OCR',
    title: 'Keuangan & OCR Nota Pasar',
    ownerDivisions: 'FS + AE (Scan Struk Cetak & Nota Tulis Tangan)',
    summary: 'Rekap arus kas harian, unggah nota belanja untuk ekstraksi OCR, dan master bahan autocomplete.',
    umkm: {
      tujuan:
        'Mengubah tumpukan foto struk toko dan nota tulisan tangan pasar tradisional menjadi catatan pengeluaran yang terhubung dengan pemasukan dari pesanan yang disetujui.',
      yangAdaDiHalaman: [
        'Ringkasan Total Pemasukan, Total Pengeluaran Belanja, dan Margin Bersih.',
        'Modal Unggah Foto Nota dengan pilihan jenis nota Cetak Toko (printed) atau Tulisan Tangan (handwriting) beserta hasil ekstrak item belanja + indikator tingkat keyakinan OCR.',
        'Input pengeluaran manual dengan autocomplete Master Bahan (misal Beras, Ayam Kampung, Kemasan Box) untuk menjaga konsistensi nama bahan.',
      ],
      caraPakai: [
        'Klik tombol pindai nota untuk mengunggah foto nota belanja (otomatis dikompres WebP ringan agar hemat kuota).',
        'Periksa item hasil bacaan OCR, koreksi angka bila tingkat keyakinan rendah, lalu simpan ke buku kas.',
      ],
    },
  },
  {
    route: '/analytics',
    shortLabel: 'Analitik DS',
    title: 'Analitik & Proyeksi DS',
    ownerDivisions: 'FS + DS',
    summary: 'Papan visualisasi kontribusi paket, proyeksi kebutuhan bahan baku, dan distribusi margin periode berjalan.',
    umkm: {
      tujuan:
        'Menyajikan pola pesanan pelanggan True Fresh Catering dalam bentuk grafik yang mudah dibaca sehingga Owner tahu paket mana yang paling diminati dan bahan apa yang perlu dibeli lebih awal.',
      yangAdaDiHalaman: [
        'Peringkat kontribusi tiga paket utama (Nasi kotak, Paket Super Hemat, Paket Keluarga).',
        'Rekomendasi stok bahan baku harian berdasarkan histori porsi aktif.',
        'Ringkasan margin per kategori untuk evaluasi harga jual dan biaya belanja.',
      ],
      caraPakai: [
        'Gunakan halaman ini di akhir pekan atau akhir bulan untuk melihat paket terlaris dan merencanakan belanja stok bahan.',
        'Catatan: membuka Analitik DS otomatis mengembalikan data tarikan chat WA sementara ke kondisi kosong.',
      ],
    },
  },
  {
    route: '/staff',
    shortLabel: 'Manajemen Staf',
    title: 'Manajemen Akun Staf & Owner',
    ownerDivisions: 'FS: Auth & RBAC Management',
    summary: 'Tambah akun staf dapur atau owner baru, nonaktifkan akses sementara, dan kelola daftar akun aktif.',
    umkm: {
      tujuan:
        'Memudahkan Owner membuat akun khusus tablet dapur atau admin tambahan tanpa membagikan sandi utama Owner, sekaligus memutus akses staf yang sudah tidak bertugas.',
      yangAdaDiHalaman: [
        'Formulir Tambah Akun Baru dengan pilihan peran Staf Dapur (KITCHEN) atau Owner (OWNER).',
        'Daftar Akun Terdaftar lengkap dengan penanda status Aktif atau Nonaktif.',
        'Tombol Nonaktifkan/Aktifkan serta Hapus pada akun lain (akun yang sedang login dikunci agar tidak terhapus sendiri).',
      ],
      caraPakai: [
        'Isi Nama Lengkap, Username unik, Kata Sandi (min. 6 karakter), lalu pilih Peran yang sesuai dan klik Simpan Akun Staf.',
        'Gunakan tombol Nonaktifkan bila staf sedang cuti atau berhenti agar login-nya langsung tertolak tanpa menghapus histori akun.',
      ],
    },
  },
];

export function getGuideIndexForRoute(pathname: string): number {
  const idx = APP_GUIDE_STEPS.findIndex((item) => item.route === pathname);
  return idx >= 0 ? idx : 0;
}