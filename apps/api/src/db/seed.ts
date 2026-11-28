import type { DatabaseSync } from 'node:sqlite';
import { DEFAULT_PACKAGE_PRICES, PACKAGE_NAMES } from '@truefresh/shared';

export function todayIsoWita(): string {
  // Default tanggal aktif prototipe mengacu pada hari berjalan WITA
  const now = new Date();
  const witaMs = now.getTime() + 8 * 60 * 60 * 1000;
  return new Date(witaMs).toISOString().slice(0, 10);
}

function addDaysIso(baseIso: string, offset: number): string {
  const d = new Date(`${baseIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

export function seedDatabaseIfEmpty(db: DatabaseSync): void {
  const pkgCount = db.prepare('SELECT COUNT(*) AS cnt FROM menu_packages').get() as { cnt: number };
  if (pkgCount.cnt === 0) {
    const insertPkg = db.prepare(
      'INSERT INTO menu_packages (id, name, default_price_idr, description) VALUES (?, ?, ?, ?)',
    );
    const descriptions: Record<(typeof PACKAGE_NAMES)[number], string> = {
      'Nasi kotak': 'Nasi kotak katering harian porsi standar rumahan Bali',
      'Paket Super Hemat': 'Paket ekonomis harian karyawan & mahasiswa',
      'Paket Keluarga': 'Paket porsi besar keluarga & gathering acara',
    };
    PACKAGE_NAMES.forEach((name, idx) => {
      insertPkg.run(`pkg-${idx + 1}`, name, DEFAULT_PACKAGE_PRICES[name], descriptions[name]);
    });
  }

  const calCount = db.prepare('SELECT COUNT(*) AS cnt FROM printer_calibrations').get() as { cnt: number };
  if (calCount.cnt === 0) {
    db.prepare(
      'INSERT INTO printer_calibrations (id, printer_name, printer_width_mm, printer_height_mm, offset_x_mm, offset_y_mm) VALUES (?, ?, 70, 50, 0, 0)',
    ).run('cal-default', 'Thermal Sticker Bali 70x50mm');
  }

  const orderCount = db.prepare('SELECT COUNT(*) AS cnt FROM orders').get() as { cnt: number };
  if (orderCount.cnt > 0) return;

  const baseDate = todayIsoWita();
  const d0 = baseDate;
  const d1 = addDaysIso(baseDate, 1);
  const d2 = addDaysIso(baseDate, 2);
  const d3 = addDaysIso(baseDate, 3);
  const d4 = addDaysIso(baseDate, 4);

  const insertCustomer = db.prepare(
    'INSERT INTO customers (id, name, phone, address, map_link, permanent_dietary_note) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const customers = [
    ['cust-gya', 'Gya', '081236110001', 'Jl. Tukad Yeh Aya No. 18, Renon, Denpasar', 'https://maps.google.com/?q=-8.6725,115.2361', ''],
    ['cust-karina', 'Karina Sunset Garden', '081236110002', 'Perumahan Sunset Garden Blok B No. 3, Pemogan', 'https://maps.google.com/?q=-8.7012,115.1955', ''],
    ['cust-michelle', 'Michelle', '081236110003', 'Jl. Gunung Sari No. A17, Padangsambian', '', ''],
    ['cust-chanda', 'Chanda', '081236110004', 'Jl. Teuku Umar Barat No. 45, Denpasar', '', ''],
    ['cust-genia', 'Genia', '081236110005', 'Jl. Gatot Subroto Timur No. 88', '', 'no seafood'],
    ['cust-mariac', 'Maria C', '081236110006', 'Jl. Raya Puputan No. 12, Denpasar', '', ''],
    ['cust-grace', 'Grace', '081236110007', 'Jl. Tukad Batanghari VI C No. 6, Panjer', '', ''],
    ['cust-yumy', 'Yumy', '081236110008', 'Jl. Hayam Wuruk No. 21, Sumerta', '', ''],
  ];
  for (const c of customers) insertCustomer.run(...c);

  const insertOrder = db.prepare(
    'INSERT INTO orders (id, customer_id, status, delivery_date, delivery_slot, ongkir_idr, total_idr, special_notes, period_note, raw_wa_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  );
  const insertItem = db.prepare(
    'INSERT INTO order_items (id, order_id, package_id, quantity, unit_price_idr) VALUES (?, ?, ?, ?, ?)',
  );
  const insertDay = db.prepare(
    'INSERT INTO order_schedule_days (id, order_item_id, service_date, quantity, is_off, day_special_note) VALUES (?, ?, ?, ?, ?, ?)',
  );

  // 1. Gya: Multi-paket (Paket Keluarga 2 + Nasi kotak 1) — CONFIRMED
  insertOrder.run('ord-gya', 'cust-gya', 'CONFIRMED', d0, 'PAGI', 12000, 276000, 'Sambal dipisah', 'Langganan 3 hari', '');
  insertItem.run('item-gya-1', 'ord-gya', 'pkg-3', 2, 46000);
  insertItem.run('item-gya-2', 'ord-gya', 'pkg-1', 1, 32000);
  for (const [idx, dt] of [d0, d1, d2].entries()) {
    insertDay.run(`day-gya1-${idx}`, 'item-gya-1', dt, 2, 0, '');
    insertDay.run(`day-gya2-${idx}`, 'item-gya-2', dt, 1, 0, '');
  }

  // 2. Karina Sunset Garden: Paket Keluarga 4 box — CONFIRMED
  insertOrder.run('ord-karina', 'cust-karina', 'CONFIRMED', d0, 'PAGI', 15000, 672000, '', '6 s/d 17 Okt (2 Minggu)', '');
  insertItem.run('item-karina-1', 'ord-karina', 'pkg-3', 4, 46000);
  for (const [idx, dt] of [d0, d1, d2, d3, d4].entries()) {
    insertDay.run(`day-karina-${idx}`, 'item-karina-1', dt, 4, 0, '');
  }

  // 3. Chanda: Nasi kotak dengan hari kedua OFF (1, OFF, 1, 1, 1) — CONFIRMED
  insertOrder.run('ord-chanda', 'cust-chanda', 'CONFIRMED', d0, 'SIANG', 10000, 135000, '', 'Sen - Jum (Hari ke-2 OFF)', '');
  insertItem.run('item-chanda-1', 'ord-chanda', 'pkg-1', 1, 32000);
  [d0, d1, d2, d3, d4].forEach((dt, idx) => {
    const isOff = idx === 1 ? 1 : 0;
    insertDay.run(`day-chanda-${idx}`, 'item-chanda-1', dt, isOff ? 0 : 1, isOff, isOff ? 'Libur tengah periode' : '');
  });

  // 4. Maria C: Paket Keluarga dengan override catatan per tanggal Simri — CONFIRMED
  insertOrder.run('ord-mariac', 'cust-mariac', 'CONFIRMED', d0, 'PAGI', 10000, 194000, '', 'Langganan Harian', '');
  insertItem.run('item-mariac-1', 'ord-mariac', 'pkg-3', 1, 46000);
  insertDay.run('day-mariac-0', 'item-mariac-1', d0, 1, 0, 'Tidak Acar Kuning, ganti Sawi Ijo');
  insertDay.run('day-mariac-1', 'item-mariac-1', d1, 1, 0, '');

  // 5. Genia: Paket Super Hemat pantangan permanen "no seafood" — CONFIRMED
  insertOrder.run('ord-genia', 'cust-genia', 'CONFIRMED', d0, 'SIANG', 10000, 122000, 'Alergi seafood permanen', 'Paket bulanan', '');
  insertItem.run('item-genia-1', 'ord-genia', 'pkg-2', 2, 28000);
  insertDay.run('day-genia-0', 'item-genia-1', d0, 2, 0, '');
  insertDay.run('day-genia-1', 'item-genia-1', d1, 2, 0, '');

  // 6. Grace: Multi-paket + cell comment "Ikan suir tidak pedas" — CONFIRMED
  insertOrder.run('ord-grace', 'cust-grace', 'CONFIRMED', d0, 'SORE', 12000, 192000, '', 'Panjer batch sore', '');
  insertItem.run('item-grace-1', 'ord-grace', 'pkg-2', 2, 28000);
  insertItem.run('item-grace-2', 'ord-grace', 'pkg-3', 1, 46000);
  insertDay.run('day-grace-0', 'item-grace-1', d0, 2, 0, 'Ikan suir tidak pedas');
  insertDay.run('day-grace-1', 'item-grace-2', d0, 1, 0, '');

  // 7. Yumy: Nasi kotak dengan komentar "Ayam goreng" — CONFIRMED
  insertOrder.run('ord-yumy', 'cust-yumy', 'CONFIRMED', d1, 'PAGI', 10000, 74000, '', 'Mingguan', '');
  insertItem.run('item-yumy-1', 'ord-yumy', 'pkg-1', 2, 32000);
  insertDay.run('day-yumy-0', 'item-yumy-1', d1, 2, 0, 'Ayam goreng');

  // Master Ingredients (untuk autocomplete & OCR)
  const insertIng = db.prepare(
    'INSERT INTO ingredients (id, normalized_name, display_name, default_unit, last_unit_price_idr) VALUES (?, ?, ?, ?, ?)',
  );
  const ings: Array<[string, string, string, string, number]> = [
    ['ing-1', 'ayam fillet', 'Ayam Fillet', 'kg', 44000],
    ['ing-2', 'beras pulen', 'Beras Pulen', 'kg', 15500],
    ['ing-3', 'bawang merah', 'Bawang Merah', 'kg', 36000],
    ['ing-4', 'sawi ijo', 'Sawi Ijo', 'ikat', 7000],
    ['ing-5', 'ikan tongkol', 'Ikan Tongkol', 'kg', 34000],
    ['ing-6', 'minyak goreng', 'Minyak Goreng', 'liter', 18000],
    ['ing-7', 'cabai rawit', 'Cabai Rawit', 'kg', 52000],
    ['ing-8', 'telur ayam', 'Telur Ayam', 'krat', 54000],
  ];
  for (const ing of ings) insertIng.run(...ing);

  // Finance entries (Pemasukan baseline + 2 Pengeluaran contoh printed & handwriting)
  const insertFin = db.prepare(
    'INSERT INTO finance_entries (id, entry_type, order_id, receipt_type, receipt_image_path, title, amount_idr, entry_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  );
  insertFin.run('fin-in-1', 'INCOME', 'ord-gya', 'printed', '', 'Order Gya (Paket Keluarga + Nasi kotak)', 276000, d0);
  insertFin.run('fin-in-2', 'INCOME', 'ord-karina', 'printed', '', 'Order Karina Sunset Garden (4 box)', 672000, d0);
  insertFin.run('fin-in-3', 'INCOME', 'ord-chanda', 'printed', '', 'Order Chanda (Nasi kotak)', 135000, d0);
  insertFin.run('fin-in-4', 'INCOME', 'ord-mariac', 'printed', '', 'Order Maria C (Paket Keluarga)', 194000, d0);
  insertFin.run('fin-in-5', 'INCOME', 'ord-genia', 'printed', '', 'Order Genia (Paket Super Hemat)', 122000, d0);
  insertFin.run('fin-in-6', 'INCOME', 'ord-grace', 'printed', '', 'Order Grace (Multi-paket)', 192000, d0);

  insertFin.run('fin-out-1', 'EXPENSE', null, 'handwriting', '', 'Belanja Pasar Badung (Nota Tulisan Tangan)', 334000, d0);
  insertFin.run('fin-out-2', 'EXPENSE', null, 'printed', '', 'Belanja Lotte Grosir Denpasar (Struk Cetak)', 271000, d0);

  const insertExpItem = db.prepare(
    'INSERT INTO expense_items (id, finance_entry_id, ingredient_id, qty, unit, unit_price_idr) VALUES (?, ?, ?, ?, ?, ?)',
  );
  insertExpItem.run('exp-1', 'fin-out-1', 'ing-1', 4, 'kg', 44000);
  insertExpItem.run('exp-2', 'fin-out-1', 'ing-3', 2, 'kg', 36000);
  insertExpItem.run('exp-3', 'fin-out-1', 'ing-4', 5, 'ikat', 7000);
  insertExpItem.run('exp-4', 'fin-out-1', 'ing-7', 1, 'kg', 51000);
  insertExpItem.run('exp-5', 'fin-out-2', 'ing-2', 10, 'kg', 15500);
  insertExpItem.run('exp-6', 'fin-out-2', 'ing-6', 4, 'liter', 18000);
  insertExpItem.run('exp-7', 'fin-out-2', 'ing-8', 0.8, 'krat', 55000);

  // Sample team review comments for /review-hub
  const insertReview = db.prepare(
    'INSERT INTO review_threads (id, page_slug, active_role, reviewer_name, category, comment, status, resolution_note, viewport_width) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
  );
  insertReview.run(
    'rev-seed-1',
    '/orders',
    'OWNER',
    'Axel',
    'Perbaikan Alur',
    'Pastikan kolom jadwal pesanan.xlsx menampilkan toggle OFF dan komentar per-tanggal dari Simri agar tim DS mudah mengecek konsistensi data.',
    'SELESAI',
    'Sudah masuk di Subscription Schedule Grid dengan badge OFF & cell comment.',
    1440,
  );
  insertReview.run(
    'rev-seed-2',
    '/finance',
    'OWNER',
    'Widzar',
    'Kontrak API',
    'Untuk upload nota pasar dari folder receipt GDrive, bedakan klasifikasi printed vs handwriting dan jaga resolusi OCR tetap tajam.',
    'DIPROSES',
    'Profil B WebP <= 400 KB @ 1600px dan confidence badge sudah disiapkan.',
    1440,
  );
}
