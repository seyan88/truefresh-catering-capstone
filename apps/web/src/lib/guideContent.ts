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
  tim: {
    sudahDibuat: string[];
    kontrakDanAturan: string[];
    aksiReview: string;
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
    tim: {
      sudahDibuat: [
        'UI dual-panel diagonal bergaya Emerald dan Gold dengan proteksi aksesibilitas inert untuk layar yang tersembunyi.',
        'Simulasi endpoint POST /api/v1/auth/login-sim untuk mengatur peran aktif OWNER atau KITCHEN.',
      ],
      kontrakDanAturan: [
        'Pada upgrade backend Express produksi nanti, simulasi login akan diganti autentikasi password ter-hash (argon2/bcrypt) serta cookie HttpOnly.',
        'Role KITCHEN diblokir keras oleh middleware RBAC pada endpoint /api/v1/finance/* dan proyeksi DTO /api/v1/kitchen/prep.',
      ],
      aksiReview:
        'Buka laci Review Halaman (PIN Tim: 202606) melalui bilah atas INTERNAL TIM CAPSTONE bila ada masukan terkait keterbacaan atau alur login.',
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
    tim: {
      sudahDibuat: [
        'Agregasi real-time menggabungkan pesanan permanen SQLite dengan sandbox tarikan chat WA sementara di frontend.',
        'Kartu pendamping Papan Revisi Before/After diberi penanda kuning khusus Internal Tim agar tidak tertukar dengan metrik UMKM.',
      ],
      kontrakDanAturan: [
        'Mengambil GET /api/v1/orders, GET /api/v1/finance/summary, dan GET /api/v1/reviews/summary.',
        'Semua angka pada sandbox WA otomatis ikut terhitung pada KPI box aktif saat tombol Setujui Pesanan ditekan.',
      ],
      aksiReview:
        'Cek apakah kartu ringkasan dan kontras tipografi sudah cukup nyaman dibaca Owner saat malam hari (Mode Malam Lembut tersedia di pojok kanan atas).',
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
        'Data tarikan chat bersifat sementara untuk simulasi: jika kamu berpindah ke Analitik DS atau Papan Review Tim, daftar tarikan otomatis dikosongkan kembali.',
      ],
    },
    tim: {
      sudahDibuat: [
        'Parser 2-pola backend (POST /api/v1/orders/parse-wa) serta parser client-side multiline yang mengabaikan baris petunjuk dalam kurung seperti (Alamat Tolong Tulis...).',
        'Parser Excel pesanan.xlsx native Node.js (POST /api/v1/orders/import-excel-preview) membaca seluruh baris langganan serta komentar sel xl/comments1.xml.',
        'State sementara terisolasi di useWaPullSandboxStore dan di-reset otomatis oleh RouteAutoRestoreGuard di halaman non-pesanan.',
      ],
      kontrakDanAturan: [
        'Klik "Lihat JSON Contract" di kanan atas halaman ini untuk menyalin format DTO Order WA, Paket, dan ScheduleDay.',
        'Tim AE dapat menyambungkan ekstraktor LLM/NLP ke kontrak POST /api/v1/orders/parse-wa tanpa mengubah UI.',
      ],
      aksiReview:
        'Uji menempelkan chat 1 paket maupun multi-paket ke "Input Copy/Paste Chat", lalu laporkan di Review Halaman jika ada variasi format chat pelanggan di Bali yang belum tertangkap.',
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
    tim: {
      sudahDibuat: [
        'Generator PDF 1.4 vector client-side murni (thermalPdf.ts) dengan MediaBox eksak dalam satuan points dan 1 stiker per halaman PDF.',
        'Kalibrasi offset (X, Y) dan dimensi kertas tersimpan permanen di SQLite lewat PUT /api/v1/thermal/calibration.',
      ],
      kontrakDanAturan: [
        'Stiker otomatis melewati jadwal pelanggan yang berstatus OFF pada tanggal bersangkutan.',
        'Jika satu pelanggan memesan 2 paket berbeda, sistem memecah menjadi Stiker 1/2 dan Stiker 2/2 dalam 1 berkas PDF khusus pesanan tersebut.',
      ],
      aksiReview:
        'Unduh salah satu PDF resi dan periksa keterbacaan nama, alamat, dan catatan alergi agar kurir di lapangan tidak salah antar.',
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
        'Klik "Mode Dapur" di bagian atas kapan saja untuk melihat layar persis seperti tablet di ruang masak.',
        'Saat Owner menekan "Setujui Pesanan" di Antrean Pesanan, porsi masakan langsung bertambah di layar ini.',
      ],
    },
    tim: {
      sudahDibuat: [
        'Endpoint GET /api/v1/kitchen/prep menerapkan pemetaan DTO bersih di server tanpa kolom harga, ongkir, ataupun margin.',
        'Diperkuat oleh unit test Vitest yang memverifikasi nol kemunculan data finansial pada layar dapur.',
      ],
      kontrakDanAturan: [
        'Peran KITCHEN di AppShell otomatis menyembunyikan tab Keuangan, Antrean Harga, Analitik, dan Overview.',
        'Seluruh teks rupiah pada DOM dicek bernilai nol oleh pengujian otomatis.',
      ],
      aksiReview:
        'Pastikan tim dapur (Owner Simri) nyaman dengan ukuran huruf ringkasan paket dan penekanan warna pada catatan pantangan.',
    },
  },
  {
    route: '/finance',
    shortLabel: 'Keuangan & OCR',
    title: 'Keuangan & OCR Nota Pasar',
    ownerDivisions: 'FS + AE (Scan Struk Cetak & Nota Tulis Tangan)',
    summary: 'Rekap arus kas harian, unggah nota belanja untuk simulasi ekstraksi OCR, dan master bahan autocomplete.',
    umkm: {
      tujuan:
        'Mengubah tumpukan foto struk toko dan nota tulisan tangan pasar tradisional menjadi catatan pengeluaran yang terhubung dengan pemasukan dari pesanan yang disetujui.',
      yangAdaDiHalaman: [
        'Ringkasan Total Pemasukan, Total Pengeluaran Belanja, dan Margin Bersih.',
        'Modal Unggah Foto Nota dengan pilihan jenis nota Cetak Toko (printed) atau Tulisan Tangan (handwriting) beserta hasil ekstrak item belanja + indikator tingkat keyakinan OCR.',
        'Input pengeluaran manual dengan autocomplete Master Bahan (misal Beras, Ayam Kampung, Kemasan Box) untuk menjaga konsistensi nama bahan.',
      ],
      caraPakai: [
        'Klik tombol pindai nota untuk mengunggah foto nota belanja (otomatis dikompres WebP ringan di bawah 400 KB agar hemat kuota).',
        'Periksa item hasil bacaan OCR, koreksi angka bila tingkat keyakinan rendah, lalu simpan ke buku kas.',
      ],
    },
    tim: {
      sudahDibuat: [
        'Kompresi 2 profil WebP (Profil OCR Nota maks 1600px <= 400 KB) di browser + re-encode Sharp di backend dengan penghapusan metadata EXIF dan blokir berkas SVG.',
        'Integrasi 46 dataset nota lapangan (printed dan handwriting) ke dalam skema POST /api/v1/finance/ocr-simulate.',
      ],
      kontrakDanAturan: [
        'Klik "Lihat JSON Contract" di halaman ini untuk menyamakan format input/output layanan OCR buatan tim AE.',
        'Akses endpoint keuangan ditolak dengan status 403 ERR_RBAC_001 bila diakses oleh sesi KITCHEN.',
      ],
      aksiReview:
        'Tim AE dapat menguji foto nota pasar tulisan tangan asli dari folder Google Drive dan mengecek kesesuaian skema item OCR.',
    },
  },
  {
    route: '/analytics',
    shortLabel: 'Analitik DS',
    title: 'Analitik & Proyeksi DS',
    ownerDivisions: 'FS + DS (Axel & Jihan)',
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
    tim: {
      sudahDibuat: [
        'Endpoint GET /api/v1/analytics/overview dengan cache in-memory TTL anti-stampede serta dialog JSON Contract untuk tim Data Science.',
      ],
      kontrakDanAturan: [
        'Axel dan Jihan dapat menyuplai hasil model forecasting kebutuhan bahan dan tren margin ke format payload analytics/overview.',
        'Rute /analytics termasuk non-pesanan dalam RouteAutoRestoreGuard sehingga sandbox WA reset otomatis saat halaman ini dibuka.',
      ],
      aksiReview:
        'Tim DS silakan buka "Lihat JSON Contract" di halaman Analitik DS untuk memastikan seluruh metrik model prediksi sudah terwakili.',
    },
  },
  {
    route: '/review-hub',
    shortLabel: 'Review Tim',
    title: 'Zona Review Internal Tim Capstone',
    ownerDivisions: 'Internal Tim (FS, DS, AE, Owner)',
    summary: 'Ruang kolaborasi terpisah untuk mencatat bug, saran UI, dan foto Before/After di setiap halaman.',
    umkm: {
      tujuan:
        'Alat bantu khusus selama masa pengembangan prototipe agar Owner Simri dan tim pengembang bisa menandai bagian layar yang masih membingungkan langsung sambil menyertakan tangkapan layar.',
      yangAdaDiHalaman: [
        'Bilah gelap berlabel INTERNAL TIM CAPSTONE di paling atas layar dan tombol melayang TIM Review Halaman di pojok kanan bawah.',
        'Fitur Auto-Capture Layar (mengambil tangkapan layar halaman aktif secara otomatis) atau unggah/tempel foto Ctrl+V.',
        'Papan Rekap /review-hub berisi slider perbandingan Before/After serta filter per halaman, pembuat catatan, dan status tiket.',
      ],
      caraPakai: [
        'Saat menemukan tombol atau tulisan yang kurang jelas di halaman mana pun, klik "Review Halaman Ini" di pojok kanan atas atau bawah.',
        'Masukkan PIN Tim (202606), pilih nama kamu (misal Simri - Owner UMKM), tulis catatan singkat lalu kirim.',
      ],
    },
    tim: {
      sudahDibuat: [
        'Dipisahkan secara visual dari modul catering True Fresh Catering menggunakan palet gelap navy-amber dan dikeluarkan dari tab navigasi UMKM.',
        'Mendukung upload 2 slot foto WebP terkompresi <= 150 KB (Before dan After) yang tersimpan permanen di server Docker meskipun sandbox pesanan di-reset.',
      ],
      kontrakDanAturan: [
        'Autentikasi PIN Tim diverifikasi di server dengan cookie bertanda tangan serta rate-limiter 5 kali percobaan gagal per IP.',
        'Semua foto revisi disimpan di disk (/uploads/reviews/*.webp) dengan nama acak dan nol BLOB di SQLite.',
      ],
      aksiReview:
        'Gunakan halaman ini setelah meninjau seluruh modul untuk menyepakati tiket revisi sebelum tim FS memulai migrasi backend produksi Express.',
    },
  },
];

export function getGuideIndexForRoute(pathname: string): number {
  const idx = APP_GUIDE_STEPS.findIndex((item) => item.route === pathname);
  return idx >= 0 ? idx : 0;
}
