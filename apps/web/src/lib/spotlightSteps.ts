export interface SpotlightStep {
  id: string;
  selector: string;
  title: string;
  purpose: string;
  requireClick?: boolean;
  insideDialog?: boolean;
}

const SPOTLIGHT_MAP: Record<string, SpotlightStep[]> = {
  '/login': [
    {
      id: 'login-switch-kitchen',
      selector: '[data-testid="switch-to-kitchen-login"]',
      title: 'Coba Pintu Masuk Dapur',
      purpose:
        'Klik tombol ini untuk melihat bagaimana layar login memutar kartu ke portal khusus tim dapur yang hanya berisi porsi masak tanpa angka uang.',
      requireClick: true,
    },
    {
      id: 'login-switch-owner',
      selector: '[data-testid="switch-to-owner-login"]',
      title: 'Kembali ke Mode Pengelola',
      purpose:
        'Klik tombol ini untuk memutar kembali ke form Owner agar kamu bisa membuka seluruh kendali operasional.',
      requireClick: true,
    },
    {
      id: 'login-submit-owner',
      selector: '[data-testid="btn-login-owner-submit"]',
      title: 'Masuk ke Dashboard Utama',
      purpose:
        'Klik tombol ini untuk masuk sebagai Owner True Fresh Catering dan mulai mengelola pesanan serta kas harian.',
      requireClick: true,
    },
  ],
  '/': [
    {
      id: 'overview-go-orders',
      selector: '[data-testid="btn-overview-go-orders"]',
      title: 'Menuju Antrean Pesanan Harian',
      purpose:
        'Klik tombol ini setiap kali ingin memeriksa chat pesanan WhatsApp yang baru masuk dan memutuskan mana yang disetujui untuk dimasak.',
      requireClick: true,
    },
  ],
  '/orders': [
    {
      id: 'orders-pull-wa',
      selector: '[data-testid="btn-pull-wa-dummy"]',
      title: 'Tarik Data Chat WA Hari Ini',
      purpose:
        'Klik tombol ini untuk menarik daftar chat pesanan pada tanggal terpilih. Data tarikan ini sementara dan akan kembali kosong jika pindah ke Analitik.',
      requireClick: true,
    },
    {
      id: 'orders-approve',
      selector: '[data-testid="btn-approve-sandbox-order"]',
      title: 'Setujui Pesanan Pelanggan',
      purpose:
        'Setelah mengecek atau mengedit menu di kanan, klik tombol ini untuk mengubah status dari Belum Disetujui menjadi Sudah Disetujui agar masuk ke Dapur dan Stiker.',
      requireClick: true,
    },
    {
      id: 'orders-print-active',
      selector: '[data-testid="btn-print-active-order"]',
      title: 'Cetak Stiker Resi Langsung',
      purpose:
        'Begitu disetujui, tombol Cetak Stiker langsung muncul di kartu dan panel kanan untuk membuka PDF thermal 70x50 mm siap tempel.',
    },
    {
      id: 'orders-manual',
      selector: '[data-testid="btn-add-manual-order"]',
      title: 'Buka Pop-up Tambah Manual',
      purpose:
        'Klik tombol oranye ini untuk membuka formulir Input Copy/Paste Chat jika ada balasan WhatsApp pelanggan yang perlu ditempel manual.',
      requireClick: true,
    },
    {
      id: 'orders-manual-fill-example',
      selector: '[data-testid="btn-fill-chat-example"]',
      title: 'Coba Input Copy/Paste Chat Otomatis',
      purpose:
        'Di dalam pop-up ini, cukup tempelkan chat format order WhatsApp ke kotak teks di bawahnya. Klik tombol Isi Contoh Format ini untuk melihat Nama, Alamat, No. HP, Paket, Porsi, Ongkir, dan Catatan langsung terisi otomatis.',
      requireClick: true,
      insideDialog: true,
    },
    {
      id: 'orders-manual-submit',
      selector: '[data-testid="btn-manual-submit"]',
      title: 'Simpan Pesanan ke Antrean',
      purpose:
        'Setelah kolom terisi otomatis dan dicek ulang, klik Simpan ke Antrean agar pesanan masuk dengan penanda Belum Disetujui dan siap ditinjau.',
      requireClick: true,
      insideDialog: true,
    },
    {
      id: 'orders-restore',
      selector: '[data-testid="btn-restore-empty"]',
      title: 'Kosongkan Data Tarikan',
      purpose:
        'Gunakan tombol ini kapan saja bila ingin membersihkan daftar tarikan simulasi kembali ke kondisi kosong awal.',
    },
  ],
  '/thermal-studio': [
    {
      id: 'thermal-preset-100',
      selector: '[data-testid="btn-preset-100x75"]',
      title: 'Ubah ke Resi Paket (100x75 mm)',
      purpose:
        'Klik tombol ini jika ingin mencoba ukuran stiker resi paket yang lebih besar dan lega untuk tempelan kotak catering besar.',
      requireClick: true,
    },
    {
      id: 'thermal-preset-70',
      selector: '[data-testid="btn-preset-70x50"]',
      title: 'Kembalikan ke Stiker Box (70x50 mm)',
      purpose:
        'Klik kembali tombol ini untuk memakai standar gulungan stiker thermal box 70x50 mm.',
      requireClick: true,
    },
    {
      id: 'thermal-reset-cal',
      selector: '[data-testid="btn-reset-calibration"]',
      title: 'Reset Posisi Kalibrasi',
      purpose:
        'Biarkan offset di 0.0 mm bila printer sudah pas, atau geser slider di kiri lalu tekan tombol ini jika ingin mengembalikan tinta ke titik normal.',
    },
    {
      id: 'thermal-print-group',
      selector: '[data-testid^="btn-print-group-"]',
      title: 'Buka PDF Resi Per Pesanan',
      purpose:
        'Setiap pesanan dipisah pada panelnya masing-masing. Klik tombol ini untuk membuka pratinjau PDF resi ukuran thermal asli khusus pesanan tersebut.',
      requireClick: true,
    },
    {
      id: 'thermal-modal-download',
      selector: '[data-testid="btn-modal-download-pdf"]',
      title: 'Unduh atau Print PDF Thermal Asli',
      purpose:
        'File PDF di dalam pop-up ini sudah berukuran 70x50 mm atau 100x75 mm tanpa tanggal dan URL browser. Klik Print Resi Thermal di kanan atau Unduh PDF untuk printer Bluetooth/USB.',
      insideDialog: true,
    },
  ],
  '/kitchen': [
    {
      id: 'kitchen-slots',
      selector: '[data-testid="kitchen-slot-switcher"]',
      title: 'Pilih Sesi Masak WITA',
      purpose:
        'Klik Sesi PAGI, SIANG, atau SORE untuk melihat jumlah box matang yang harus disiapkan tim dapur pada jam pengiriman tersebut.',
      requireClick: true,
    },
    {
      id: 'kitchen-capacity',
      selector: '[data-testid="kitchen-capacity-card"]',
      title: 'Pantau Kuota Kompor (Zero Rupiah)',
      purpose:
        'Layar ini sengaja bebas dari angka harga maupun kas agar fokus pada jumlah box aktif dan catatan alergi pelanggan.',
    },
  ],
  '/finance': [
    {
      id: 'finance-ocr',
      selector: '[data-testid="btn-open-ocr-modal"]',
      title: 'Buka Pop-up Scan Struk / Belanja',
      purpose:
        'Klik tombol ini untuk membuka jendela unggah foto nota toko atau nota tulisan tangan pasar tradisional.',
      requireClick: true,
    },
    {
      id: 'finance-ocr-upload',
      selector: '[data-testid="btn-ocr-upload"]',
      title: 'Unggah Foto Nota Belanja',
      purpose:
        'Klik tombol ini untuk mengunggah foto nota toko atau nota tulisan tangan pasar tradisional. Sistem akan mengompres gambar secara otomatis dan mengekstrak daftar bahan beserta harganya.',
      requireClick: true,
      insideDialog: true,
    },
    {
      id: 'finance-ocr-save',
      selector: '[data-testid="btn-ocr-save-expense"]',
      title: 'Simpan Hasil OCR ke Buku Kas',
      purpose:
        'Setelah item bahan dan harganya diperiksa, klik Simpan Pengeluaran untuk mencatat belanja ke buku kas otomatis.',
      requireClick: true,
      insideDialog: true,
    },
    {
      id: 'finance-cards',
      selector: '[data-testid="finance-summary-cards"]',
      title: 'Ringkasan Pemasukan & Margin',
      purpose:
        'Total Pemasukan dan Laba Bersih di sini terhubung langsung dengan pesanan Sudah Disetujui serta catatan belanja bahan harian.',
    },
  ],
  '/analytics': [
    {
      id: 'analytics-margin',
      selector: '[data-testid="analytics-margin-card"]',
      title: 'Kontribusi Paket Aktual',
      purpose:
        'Grafik ini merangkum performa Nasi kotak, Paket Super Hemat, dan Paket Keluarga dari data aktual operasional untuk tim Data Science.',
    },
    {
      id: 'analytics-controls',
      selector: '[data-testid="analytics-controls"]',
      title: 'Filter Periode & Kontrak JSON DS',
      purpose:
        'Atur rentang tanggal analisis atau klik Lihat JSON Contract untuk memeriksa skema integrasi model forecasting tim DS.',
    },
  ],
  '/staff': [
    {
      id: 'staff-form',
      selector: '[data-testid="staff-create-form"]',
      title: 'Formulir Tambah Akun Baru',
      purpose:
        'Isi Nama Lengkap, Username, Kata Sandi (minimal 6 karakter), lalu pilih Peran Dapur (KITCHEN) atau Owner untuk menambah akun operasional baru.',
    },
    {
      id: 'staff-submit',
      selector: '[data-testid="btn-staff-submit"]',
      title: 'Simpan Akun ke Database',
      purpose:
        'Setelah formulir lengkap, klik tombol Simpan Akun Staf ini agar akun langsung tersimpan di SQLite dan siap dipakai di halaman Login.',
    },
    {
      id: 'staff-list',
      selector: '[data-testid="staff-account-list"]',
      title: 'Daftar Akun & Kontrol Akses',
      purpose:
        'Pantau seluruh akun terdaftar, aktifkan atau nonaktifkan akses login staf dapur sewaktu-waktu, atau hapus akun lama tanpa mengganggu akun Owner yang sedang aktif.',
    },
  ],
};

export function getSpotlightStepsForRoute(pathname: string): SpotlightStep[] {
  return SPOTLIGHT_MAP[pathname] ?? [];
}