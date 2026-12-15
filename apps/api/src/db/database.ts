import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function openDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    mkdirSync(dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
  `);
  migrateSchema(db);
  return db;
}

export function migrateSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      map_link TEXT NOT NULL DEFAULT '',
      permanent_dietary_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS menu_packages (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      default_price_idr INTEGER NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK (status IN ('DRAFT_PENDING_REVIEW', 'CONFIRMED')),
      delivery_date TEXT NOT NULL,
      delivery_slot TEXT NOT NULL CHECK (delivery_slot IN ('PAGI', 'SIANG', 'SORE')),
      ongkir_idr INTEGER NOT NULL DEFAULT 0,
      total_idr INTEGER NOT NULL DEFAULT 0,
      special_notes TEXT NOT NULL DEFAULT '',
      period_note TEXT NOT NULL DEFAULT '',
      raw_wa_text TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      package_id TEXT NOT NULL REFERENCES menu_packages(id),
      quantity INTEGER NOT NULL CHECK (quantity >= 1),
      unit_price_idr INTEGER NOT NULL CHECK (unit_price_idr >= 0)
    );

    CREATE TABLE IF NOT EXISTS order_schedule_days (
      id TEXT PRIMARY KEY,
      order_item_id TEXT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
      service_date TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
      is_off INTEGER NOT NULL DEFAULT 0 CHECK (is_off IN (0, 1)),
      day_special_note TEXT NOT NULL DEFAULT '',
      UNIQUE(order_item_id, service_date)
    );

    CREATE TABLE IF NOT EXISTS ingredients (
      id TEXT PRIMARY KEY,
      normalized_name TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      default_unit TEXT NOT NULL DEFAULT 'kg',
      last_unit_price_idr INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS finance_entries (
      id TEXT PRIMARY KEY,
      entry_type TEXT NOT NULL CHECK (entry_type IN ('INCOME', 'EXPENSE')),
      order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
      receipt_type TEXT NOT NULL DEFAULT 'printed' CHECK (receipt_type IN ('printed', 'handwriting')),
      receipt_image_path TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      amount_idr INTEGER NOT NULL CHECK (amount_idr >= 0),
      entry_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS expense_items (
      id TEXT PRIMARY KEY,
      finance_entry_id TEXT NOT NULL REFERENCES finance_entries(id) ON DELETE CASCADE,
      ingredient_id TEXT NOT NULL REFERENCES ingredients(id),
      qty REAL NOT NULL CHECK (qty > 0),
      unit TEXT NOT NULL,
      unit_price_idr INTEGER NOT NULL CHECK (unit_price_idr >= 0)
    );

    CREATE TABLE IF NOT EXISTS printer_calibrations (
      id TEXT PRIMARY KEY,
      printer_name TEXT NOT NULL,
      printer_width_mm INTEGER NOT NULL DEFAULT 70,
      printer_height_mm INTEGER NOT NULL DEFAULT 50,
      offset_x_mm REAL NOT NULL DEFAULT 0,
      offset_y_mm REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS review_threads (
      id TEXT PRIMARY KEY,
      page_slug TEXT NOT NULL,
      active_role TEXT NOT NULL CHECK (active_role IN ('OWNER', 'KITCHEN')),
      reviewer_name TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('Bug UI', 'Tambah Fitur', 'Perbaikan Alur', 'Kontrak API')),
      comment TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'BARU' CHECK (status IN ('BARU', 'DIPROSES', 'SELESAI')),
      resolution_note TEXT NOT NULL DEFAULT '',
      viewport_width INTEGER NOT NULL DEFAULT 1440,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS review_attachments (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL REFERENCES review_threads(id) ON DELETE CASCADE,
      slot_kind TEXT NOT NULL CHECK (slot_kind IN ('before', 'after')),
      file_path TEXT NOT NULL,
      byte_size INTEGER NOT NULL,
      width_px INTEGER NOT NULL,
      height_px INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_orders_date_status ON orders(delivery_date, status, delivery_slot);
    CREATE INDEX IF NOT EXISTS idx_schedule_date_off ON order_schedule_days(service_date, is_off);
    CREATE INDEX IF NOT EXISTS idx_ingredients_norm ON ingredients(normalized_name);
    CREATE INDEX IF NOT EXISTS idx_finance_date_type ON finance_entries(entry_date, entry_type);
    CREATE INDEX IF NOT EXISTS idx_reviews_page_status ON review_threads(page_slug, status, created_at DESC);

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      fullname TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('OWNER', 'KITCHEN')),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS authentications (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
    CREATE INDEX IF NOT EXISTS idx_auth_user_id ON authentications(user_id);
  `);

  // Migrasi idempoten untuk DB lama (memastikan anti-duplikasi & race-condition constraint aktif)
  const orderCols = db.prepare('PRAGMA table_info(orders)').all() as Array<{ name: string }>;
  const colNames = new Set(orderCols.map((c) => c.name));
  if (!colNames.has('idempotency_key')) {
    db.exec('ALTER TABLE orders ADD COLUMN idempotency_key TEXT;');
  }
  if (!colNames.has('fingerprint')) {
    db.exec('ALTER TABLE orders ADD COLUMN fingerprint TEXT;');
  }

  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_idempotency
      ON orders(idempotency_key)
      WHERE idempotency_key IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_orders_fingerprint
      ON orders(fingerprint, created_at DESC);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_finance_order_income
      ON finance_entries(order_id)
      WHERE order_id IS NOT NULL AND entry_type = 'INCOME';
  `);
}
