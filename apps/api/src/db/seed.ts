import type { DatabaseSync } from 'node:sqlite';
import { DEFAULT_PACKAGE_PRICES, PACKAGE_NAMES } from '@truefresh/shared';
import { hashPassword } from '../security/tokenManager.js';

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

function mondayOfWeekIso(baseIso: string): string {
  const d = new Date(`${baseIso}T00:00:00Z`);
  const day = d.getUTCDay();
  const delta = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function seedDefaultUsersIfEmpty(
  db: DatabaseSync,
  opts?: { ownerPassword?: string; kitchenPassword?: string },
): void {
  const userCount = db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number };
  if (userCount.cnt > 0) return;

  const ownerPass = opts?.ownerPassword || 'TrueFreshOwner2026!';
  const kitchenPass = opts?.kitchenPassword || 'DapurTrueFresh2026!';
  const insUser = db.prepare(
    'INSERT INTO users (id, username, fullname, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?, 1)',
  );
  insUser.run('usr-owner-simri', 'owner', 'Simri - Owner UMKM', hashPassword(ownerPass), 'OWNER');
  insUser.run('usr-kitchen-tim', 'dapur', 'Tim Masak Dapur', hashPassword(kitchenPass), 'KITCHEN');
}

export function seedDatabaseIfEmpty(
  db: DatabaseSync,
  opts?: { ownerPassword?: string; kitchenPassword?: string },
): void {
  seedDefaultUsersIfEmpty(db, opts);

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
    ['cust-b1', 'B One Consultant', '081236110009', 'Jl. Raya Puputan No. 108, Renon, Denpasar', '', ''],
    ['cust-cokis', 'Cok Is', '081236110010', 'Jl. Tukad Pakerisan No. 22, Panjer, Denpasar', '', ''],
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

  // Histori 3 minggu sebelumnya (untuk Tren Komposisi Paket, Beban Senin-Sabtu, Retensi/OFF, & Pie 7/30 hari)
  const w0Mon = mondayOfWeekIso(baseDate);
  const w3Mon = addDaysIso(w0Mon, -21);
  const w2Mon = addDaysIso(w0Mon, -14);
  const w1Mon = addDaysIso(w0Mon, -7);

  // Minggu -3: cust-b1 (Keluarga), cust-gya (Nasi kotak), cust-michelle (Super Hemat)
  insertOrder.run('ord-hist-w3-b1', 'cust-b1', 'CONFIRMED', w3Mon, 'PAGI', 15000, 1495000, '', 'Histori W-3', '');
  insertItem.run('item-hist-w3-b1', 'ord-hist-w3-b1', 'pkg-3', 6, 46000);
  [6, 6, 8, 8, 5, 3].forEach((q, i) => insertDay.run(`day-hw3-b1-${i}`, 'item-hist-w3-b1', addDaysIso(w3Mon, i), q, 0, ''));
  insertFin.run('fin-hw3-in-1', 'INCOME', 'ord-hist-w3-b1', 'printed', '', 'Order B One Consultant (W-3)', 1495000, addDaysIso(w3Mon, 4));

  insertOrder.run('ord-hist-w3-gya', 'cust-gya', 'CONFIRMED', w3Mon, 'PAGI', 10000, 394000, '', 'Histori W-3', '');
  insertItem.run('item-hist-w3-gya', 'ord-hist-w3-gya', 'pkg-1', 3, 32000);
  [3, 3, 4, 3, 2].forEach((q, i) => insertDay.run(`day-hw3-gya-${i}`, 'item-hist-w3-gya', addDaysIso(w3Mon, i), q, 0, ''));
  insertFin.run('fin-hw3-in-2', 'INCOME', 'ord-hist-w3-gya', 'printed', '', 'Order Gya (W-3)', 394000, addDaysIso(w3Mon, 3));

  insertOrder.run('ord-hist-w3-mic', 'cust-michelle', 'CONFIRMED', w3Mon, 'SIANG', 10000, 514000, '', 'Histori W-3', '');
  insertItem.run('item-hist-w3-mic', 'ord-hist-w3-mic', 'pkg-2', 4, 28000);
  [4, 4, 4, 4, 2].forEach((q, i) => insertDay.run(`day-hw3-mic-${i}`, 'item-hist-w3-mic', addDaysIso(w3Mon, i), q, 0, ''));
  insertFin.run('fin-hw3-in-3', 'INCOME', 'ord-hist-w3-mic', 'printed', '', 'Order Michelle (W-3)', 514000, addDaysIso(w3Mon, 4));
  insertFin.run('fin-hw3-out-1', 'EXPENSE', null, 'printed', '', 'Belanja Lotte Grosir (W-3)', 685000, addDaysIso(w3Mon, 2));

  // Minggu -2: cust-b1 (lanjut), cust-cokis (baru), cust-chanda (Jeda OFF penuh di minggu ini); Gya & Michelle berhenti -> belumLanjut
  insertOrder.run('ord-hist-w2-b1', 'cust-b1', 'CONFIRMED', w2Mon, 'PAGI', 15000, 1625000, '', 'Histori W-2', '');
  insertItem.run('item-hist-w2-b1', 'ord-hist-w2-b1', 'pkg-3', 7, 46000);
  [6, 7, 9, 8, 6, 3].forEach((q, i) => insertDay.run(`day-hw2-b1-${i}`, 'item-hist-w2-b1', addDaysIso(w2Mon, i), q, 0, ''));
  insertFin.run('fin-hw2-in-1', 'INCOME', 'ord-hist-w2-b1', 'printed', '', 'Order B One Consultant (W-2)', 1625000, addDaysIso(w2Mon, 4));

  insertOrder.run('ord-hist-w2-cok', 'cust-cokis', 'CONFIRMED', w2Mon, 'SIANG', 10000, 394000, '', 'Histori W-2', '');
  insertItem.run('item-hist-w2-cok', 'ord-hist-w2-cok', 'pkg-1', 3, 32000);
  [2, 3, 4, 3].forEach((q, i) => insertDay.run(`day-hw2-cok-${i}`, 'item-hist-w2-cok', addDaysIso(w2Mon, i), q, 0, ''));
  insertFin.run('fin-hw2-in-2', 'INCOME', 'ord-hist-w2-cok', 'printed', '', 'Order Cok Is (W-2)', 394000, addDaysIso(w2Mon, 3));

  insertOrder.run('ord-hist-w2-cha-off', 'cust-chanda', 'CONFIRMED', w2Mon, 'SIANG', 0, 0, '', 'Jeda OFF penuh W-2', '');
  insertItem.run('item-hist-w2-cha-off', 'ord-hist-w2-cha-off', 'pkg-1', 1, 32000);
  [0, 1, 2].forEach((i) => insertDay.run(`day-hw2-cha-${i}`, 'item-hist-w2-cha-off', addDaysIso(w2Mon, i), 0, 1, 'Libur mingguan'));
  insertFin.run('fin-hw2-out-1', 'EXPENSE', null, 'handwriting', '', 'Belanja Pasar Badung (W-2)', 540000, addDaysIso(w2Mon, 1));
  insertFin.run('fin-hw2-out-2', 'EXPENSE', null, 'printed', '', 'Belanja Bahan Kering (W-2)', 310000, addDaysIso(w2Mon, 5));

  // Minggu -1: cust-b1 (lanjut), cust-cokis (lanjut), cust-gya (kembali!), cust-karina (baru)
  insertOrder.run('ord-hist-w1-b1', 'cust-b1', 'CONFIRMED', w1Mon, 'PAGI', 15000, 1395000, '', 'Histori W-1', '');
  insertItem.run('item-hist-w1-b1', 'ord-hist-w1-b1', 'pkg-3', 5, 46000);
  [5, 6, 7, 7, 5, 2].forEach((q, i) => insertDay.run(`day-hw1-b1-${i}`, 'item-hist-w1-b1', addDaysIso(w1Mon, i), q, 0, ''));
  insertFin.run('fin-hw1-in-1', 'INCOME', 'ord-hist-w1-b1', 'printed', '', 'Order B One Consultant (W-1)', 1395000, addDaysIso(w1Mon, 4));

  insertOrder.run('ord-hist-w1-cok', 'cust-cokis', 'CONFIRMED', w1Mon, 'SIANG', 10000, 522000, '', 'Histori W-1', '');
  insertItem.run('item-hist-w1-cok', 'ord-hist-w1-cok', 'pkg-1', 4, 32000);
  [3, 4, 4, 3, 2].forEach((q, i) => insertDay.run(`day-hw1-cok-${i}`, 'item-hist-w1-cok', addDaysIso(w1Mon, i), q, 0, ''));
  insertFin.run('fin-hw1-in-2', 'INCOME', 'ord-hist-w1-cok', 'printed', '', 'Order Cok Is (W-1)', 522000, addDaysIso(w1Mon, 3));

  insertOrder.run('ord-hist-w1-gya', 'cust-gya', 'CONFIRMED', w1Mon, 'PAGI', 10000, 346000, '', 'Histori W-1 (Kembali)', '');
  insertItem.run('item-hist-w1-gya', 'ord-hist-w1-gya', 'pkg-2', 4, 28000);
  [0, 4, 4, 4].forEach((q, i) => {
    if (q > 0) insertDay.run(`day-hw1-gya-${i}`, 'item-hist-w1-gya', addDaysIso(w1Mon, i), q, 0, '');
  });
  insertFin.run('fin-hw1-in-3', 'INCOME', 'ord-hist-w1-gya', 'printed', '', 'Order Gya (W-1)', 346000, addDaysIso(w1Mon, 2));

  insertOrder.run('ord-hist-w1-kar', 'cust-karina', 'CONFIRMED', w1Mon, 'PAGI', 15000, 935000, '', 'Histori W-1', '');
  insertItem.run('item-hist-w1-kar', 'ord-hist-w1-kar', 'pkg-3', 4, 46000);
  [4, 4, 5, 4, 3].forEach((q, i) => insertDay.run(`day-hw1-kar-${i}`, 'item-hist-w1-kar', addDaysIso(w1Mon, i), q, 0, ''));
  insertFin.run('fin-hw1-in-4', 'INCOME', 'ord-hist-w1-kar', 'printed', '', 'Order Karina (W-1)', 935000, addDaysIso(w1Mon, 4));

  // Tambahan finance dalam 7 hari terakhir agar pie chart (7) memiliki >= 2 tanggal aktif
  const recentMinus2 = addDaysIso(baseDate, -2);
  insertOrder.run('ord-hist-recent-cok', 'cust-cokis', 'CONFIRMED', recentMinus2, 'SORE', 10000, 122000, '', 'Order 2 hari lalu', '');
  insertItem.run('item-hist-recent-cok', 'ord-hist-recent-cok', 'pkg-2', 2, 28000);
  insertDay.run('day-hrec-cok-0', 'item-hist-recent-cok', recentMinus2, 4, 0, '');
  insertFin.run('fin-hrec-in-1', 'INCOME', 'ord-hist-recent-cok', 'printed', '', 'Order Cok Is (2 hari lalu)', 122000, recentMinus2);
  insertFin.run('fin-hw1-out-1', 'EXPENSE', null, 'printed', '', 'Belanja Sayur & Bumbu (2 hari lalu)', 189000, recentMinus2);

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
