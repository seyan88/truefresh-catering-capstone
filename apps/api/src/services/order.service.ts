import { createHash, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  DEFAULT_PACKAGE_PRICES,
  type OrderDTO,
  type OrderItemDTO,
  type OrderScheduleDayDTO,
  type PackageName,
} from '@truefresh/shared';
import type { z } from 'zod';
import type { OrderCreateSchema, OrderPatchSchema, ScheduleDayPatchSchema } from '@truefresh/shared';
import { AppError } from '../middleware/errorHandler.js';
import type { TtlSingleflightCache } from './cache.js';
import type { AsyncKeyMutex } from './concurrencyLock.js';

export type OrderCreateInput = z.infer<typeof OrderCreateSchema>;
export type OrderPatchInput = z.infer<typeof OrderPatchSchema>;
export type ScheduleDayPatchInput = z.infer<typeof ScheduleDayPatchSchema>;

export interface OrderInsertMeta {
  idempotencyKey: string | null;
  fingerprint: string;
}

export interface CreateOrderResult {
  order: OrderDTO;
  replayed: boolean;
}

function computeItemSubtotal(
  unitPrice: number,
  quantity: number,
  scheduleDays: Array<{ quantity: number; isOff?: boolean }>,
): number {
  if (scheduleDays.length > 0) {
    const activeBoxes = scheduleDays.reduce((acc, day) => acc + (day.isOff ? 0 : day.quantity), 0);
    return unitPrice * activeBoxes;
  }
  return unitPrice * quantity;
}

/**
 * Repository Layer OOP untuk enkapsulasi seluruh query & transaksi SQLite modul Pesanan.
 */
export class OrderRepository {
  constructor(private readonly db: DatabaseSync) {}

  findAll(statusFilter?: string, dateFilter?: string): OrderDTO[] {
    const clauses: string[] = [];
    const params: string[] = [];
    if (statusFilter === 'DRAFT_PENDING_REVIEW' || statusFilter === 'CONFIRMED') {
      clauses.push('o.status = ?');
      params.push(statusFilter);
    }
    if (dateFilter && /^\d{4}-\d{2}-\d{2}$/.test(dateFilter)) {
      clauses.push('o.delivery_date = ?');
      params.push(dateFilter);
    }
    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const orderRows = this.db
      .prepare(
        `SELECT o.*, c.name AS customer_name, c.phone, c.address, c.map_link, c.permanent_dietary_note
         FROM orders o
         JOIN customers c ON c.id = o.customer_id
         ${whereSql}
         ORDER BY o.delivery_date DESC, o.created_at DESC`,
      )
      .all(...params) as Array<Record<string, unknown>>;

    return this.hydrateOrders(orderRows);
  }

  findById(id: string): OrderDTO | null {
    const row = this.db
      .prepare(
        `SELECT o.*, c.name AS customer_name, c.phone, c.address, c.map_link, c.permanent_dietary_note
         FROM orders o
         JOIN customers c ON c.id = o.customer_id
         WHERE o.id = ?
         LIMIT 1`,
      )
      .get(id) as Record<string, unknown> | undefined;
    if (!row) return null;
    return this.hydrateOrders([row])[0] ?? null;
  }

  findByIdempotencyKey(idempotencyKey: string): OrderDTO | null {
    const row = this.db
      .prepare(
        `SELECT o.*, c.name AS customer_name, c.phone, c.address, c.map_link, c.permanent_dietary_note
         FROM orders o
         JOIN customers c ON c.id = o.customer_id
         WHERE o.idempotency_key = ?
         LIMIT 1`,
      )
      .get(idempotencyKey) as Record<string, unknown> | undefined;
    if (!row) return null;
    return this.hydrateOrders([row])[0] ?? null;
  }

  findRecentByFingerprint(fingerprint: string, windowSeconds: number): OrderDTO | null {
    const row = this.db
      .prepare(
        `SELECT o.*, c.name AS customer_name, c.phone, c.address, c.map_link, c.permanent_dietary_note
         FROM orders o
         JOIN customers c ON c.id = o.customer_id
         WHERE o.fingerprint = ?
           AND o.created_at >= datetime('now', ?)
         ORDER BY o.created_at DESC
         LIMIT 1`,
      )
      .get(fingerprint, `-${Math.max(1, Math.floor(windowSeconds))} seconds`) as Record<string, unknown> | undefined;
    if (!row) return null;
    return this.hydrateOrders([row])[0] ?? null;
  }

  insertAtomic(d: OrderCreateInput, meta: OrderInsertMeta): OrderDTO {
    const orderId = `ord-${randomUUID().slice(0, 8)}`;
    const customerId = `cust-${randomUUID().slice(0, 8)}`;

    let totalItemsIdr = 0;
    const preparedItems = d.items.map((it) => {
      const pkg = this.getPackageRow(it.packageName);
      const unitPrice = it.unitPriceIdr ?? pkg.default_price_idr;
      totalItemsIdr += computeItemSubtotal(unitPrice, it.quantity, it.scheduleDays);
      return { ...it, packageId: pkg.id, unitPrice };
    });
    const totalIdr = totalItemsIdr + d.ongkirIdr;

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(
          'INSERT INTO customers (id, name, phone, address, map_link, permanent_dietary_note) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(customerId, d.customerName, d.phone, d.address, d.mapLink, d.permanentDietaryNote);

      this.db
        .prepare(
          `INSERT INTO orders
            (id, customer_id, status, delivery_date, delivery_slot, ongkir_idr, total_idr, special_notes, period_note, raw_wa_text, idempotency_key, fingerprint)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          orderId,
          customerId,
          d.status,
          d.deliveryDate,
          d.deliverySlot,
          d.ongkirIdr,
          totalIdr,
          d.specialNotes,
          d.periodNote,
          d.rawWaText,
          meta.idempotencyKey,
          meta.fingerprint,
        );

      const insItem = this.db.prepare(
        'INSERT INTO order_items (id, order_id, package_id, quantity, unit_price_idr) VALUES (?, ?, ?, ?, ?)',
      );
      const insDay = this.db.prepare(
        'INSERT INTO order_schedule_days (id, order_item_id, service_date, quantity, is_off, day_special_note) VALUES (?, ?, ?, ?, ?, ?)',
      );

      for (const it of preparedItems) {
        const itemId = `item-${randomUUID().slice(0, 8)}`;
        insItem.run(itemId, orderId, it.packageId, it.quantity, it.unitPrice);
        const days =
          it.scheduleDays.length > 0
            ? it.scheduleDays
            : [{ serviceDate: d.deliveryDate, quantity: it.quantity, isOff: false, daySpecialNote: d.specialNotes }];
        for (const day of days) {
          insDay.run(
            `day-${randomUUID().slice(0, 8)}`,
            itemId,
            day.serviceDate,
            day.isOff ? 0 : day.quantity,
            day.isOff ? 1 : 0,
            day.daySpecialNote ?? '',
          );
        }
      }

      if (d.status === 'CONFIRMED') {
        this.db
          .prepare(
            'INSERT OR IGNORE INTO finance_entries (id, entry_type, order_id, receipt_type, receipt_image_path, title, amount_idr, entry_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          )
          .run(`fin-${randomUUID().slice(0, 8)}`, 'INCOME', orderId, 'printed', '', `Order ${d.customerName}`, totalIdr, d.deliveryDate);
      }

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    const created = this.findById(orderId);
    if (!created) {
      throw new Error('Gagal membaca ulang pesanan baru.');
    }
    return created;
  }

  updateAtomic(id: string, d: OrderPatchInput): OrderDTO | null {
    const existing = this.db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!existing) return null;

    this.db.exec('BEGIN IMMEDIATE');
    try {
      if (
        d.customerName !== undefined ||
        d.phone !== undefined ||
        d.address !== undefined ||
        d.permanentDietaryNote !== undefined ||
        d.mapLink !== undefined
      ) {
        this.db
          .prepare(
            `UPDATE customers
             SET name = COALESCE(?, name),
                 phone = COALESCE(?, phone),
                 address = COALESCE(?, address),
                 map_link = COALESCE(?, map_link),
                 permanent_dietary_note = COALESCE(?, permanent_dietary_note),
                 updated_at = datetime('now')
             WHERE id = ?`,
          )
          .run(
            d.customerName ?? null,
            d.phone ?? null,
            d.address ?? null,
            d.mapLink ?? null,
            d.permanentDietaryNote ?? null,
            String(existing.customer_id),
          );
      }

      let newTotal = Number(existing.total_idr);
      const ongkir = d.ongkirIdr ?? Number(existing.ongkir_idr);
      const deliveryDate = d.deliveryDate ?? String(existing.delivery_date);

      if (d.items) {
        this.db.prepare('DELETE FROM order_items WHERE order_id = ?').run(id);
        let itemsSubtotal = 0;
        const insItem = this.db.prepare(
          'INSERT INTO order_items (id, order_id, package_id, quantity, unit_price_idr) VALUES (?, ?, ?, ?, ?)',
        );
        const insDay = this.db.prepare(
          'INSERT INTO order_schedule_days (id, order_item_id, service_date, quantity, is_off, day_special_note) VALUES (?, ?, ?, ?, ?, ?)',
        );
        for (const it of d.items) {
          const pkg = this.getPackageRow(it.packageName);
          const unitPrice = it.unitPriceIdr ?? pkg.default_price_idr;
          itemsSubtotal += computeItemSubtotal(unitPrice, it.quantity, it.scheduleDays);
          const itemId = `item-${randomUUID().slice(0, 8)}`;
          insItem.run(itemId, id, pkg.id, it.quantity, unitPrice);
          const days =
            it.scheduleDays.length > 0
              ? it.scheduleDays
              : [{ serviceDate: deliveryDate, quantity: it.quantity, isOff: false, daySpecialNote: '' }];
          for (const day of days) {
            insDay.run(
              `day-${randomUUID().slice(0, 8)}`,
              itemId,
              day.serviceDate,
              day.isOff ? 0 : day.quantity,
              day.isOff ? 1 : 0,
              day.daySpecialNote ?? '',
            );
          }
        }
        newTotal = itemsSubtotal + ongkir;
      } else if (d.ongkirIdr !== undefined) {
        newTotal = this.computePersistedOrderSubtotal(id) + ongkir;
      }

      this.db
        .prepare(
          `UPDATE orders
           SET delivery_date = COALESCE(?, delivery_date),
               delivery_slot = COALESCE(?, delivery_slot),
               ongkir_idr = ?,
               total_idr = ?,
               special_notes = COALESCE(?, special_notes),
               period_note = COALESCE(?, period_note),
               updated_at = datetime('now')
           WHERE id = ?`,
        )
        .run(
          d.deliveryDate ?? null,
          d.deliverySlot ?? null,
          ongkir,
          newTotal,
          d.specialNotes ?? null,
          d.periodNote ?? null,
          id,
        );

      if (String(existing.status) === 'CONFIRMED') {
        this.db
          .prepare(
            "UPDATE finance_entries SET amount_idr = ?, updated_at = datetime('now') WHERE order_id = ? AND entry_type = 'INCOME'",
          )
          .run(newTotal, id);
      }

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return this.findById(id);
  }

  deleteById(id: string): boolean {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.prepare("DELETE FROM finance_entries WHERE order_id = ? AND entry_type = 'INCOME'").run(id);
      const info = this.db.prepare('DELETE FROM orders WHERE id = ?').run(id);
      this.db.exec('COMMIT');
      return info.changes > 0;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  upsertScheduleDay(orderId: string, d: ScheduleDayPatchInput): boolean {
    const ownedItem = this.db
      .prepare(
        `SELECT oi.id, o.status, o.ongkir_idr
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         WHERE oi.id = ? AND oi.order_id = ?
         LIMIT 1`,
      )
      .get(d.orderItemId, orderId) as { id: string; status: string; ongkir_idr: number } | undefined;
    if (!ownedItem) return false;

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(
          `INSERT INTO order_schedule_days (id, order_item_id, service_date, quantity, is_off, day_special_note)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(order_item_id, service_date)
           DO UPDATE SET quantity = excluded.quantity, is_off = excluded.is_off, day_special_note = excluded.day_special_note`,
        )
        .run(
          `day-${randomUUID().slice(0, 8)}`,
          d.orderItemId,
          d.serviceDate,
          d.isOff ? 0 : d.quantity,
          d.isOff ? 1 : 0,
          d.daySpecialNote,
        );

      const newTotal = this.computePersistedOrderSubtotal(orderId) + Number(ownedItem.ongkir_idr);
      this.db
        .prepare("UPDATE orders SET total_idr = ?, updated_at = datetime('now') WHERE id = ?")
        .run(newTotal, orderId);

      if (ownedItem.status === 'CONFIRMED') {
        this.db
          .prepare(
            "UPDATE finance_entries SET amount_idr = ?, updated_at = datetime('now') WHERE order_id = ? AND entry_type = 'INCOME'",
          )
          .run(newTotal, orderId);
      }

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return true;
  }

  private computePersistedOrderSubtotal(orderId: string): number {
    const row = this.db
      .prepare(
        `SELECT COALESCE(SUM(CASE WHEN osd.is_off = 0 THEN osd.quantity * oi.unit_price_idr ELSE 0 END), 0) AS subtotal
         FROM order_items oi
         JOIN order_schedule_days osd ON osd.order_item_id = oi.id
         WHERE oi.order_id = ?`,
      )
      .get(orderId) as { subtotal: number } | undefined;
    return Number(row?.subtotal ?? 0);
  }

  approveAtomic(id: string): OrderDTO | null {
    const order = this.db
      .prepare(
        `SELECT o.*, c.name AS customer_name
         FROM orders o JOIN customers c ON c.id = o.customer_id
         WHERE o.id = ?`,
      )
      .get(id) as Record<string, unknown> | undefined;
    if (!order) return null;

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.prepare("UPDATE orders SET status = 'CONFIRMED', updated_at = datetime('now') WHERE id = ?").run(id);
      this.db
        .prepare(
          'INSERT OR IGNORE INTO finance_entries (id, entry_type, order_id, receipt_type, receipt_image_path, title, amount_idr, entry_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        )
        .run(
          `fin-${randomUUID().slice(0, 8)}`,
          'INCOME',
          id,
          'printed',
          '',
          `Order ${String(order.customer_name)}`,
          Number(order.total_idr),
          String(order.delivery_date),
        );
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return this.findById(id);
  }

  private getPackageRow(pkgName: PackageName): { id: string; default_price_idr: number } {
    const row = this.db.prepare('SELECT id, default_price_idr FROM menu_packages WHERE name = ?').get(pkgName) as
      | { id: string; default_price_idr: number }
      | undefined;
    if (row) return row;
    return { id: 'pkg-1', default_price_idr: DEFAULT_PACKAGE_PRICES[pkgName] };
  }

  private hydrateOrders(orderRows: Array<Record<string, unknown>>): OrderDTO[] {
    const itemStmt = this.db.prepare(
      `SELECT oi.*, mp.name AS package_name
       FROM order_items oi
       JOIN menu_packages mp ON mp.id = oi.package_id
       WHERE oi.order_id = ?`,
    );
    const dayStmt = this.db.prepare(
      `SELECT id, service_date, quantity, is_off, day_special_note
       FROM order_schedule_days
       WHERE order_item_id = ?
       ORDER BY service_date ASC`,
    );

    return orderRows.map((o) => {
      const rawItems = itemStmt.all(String(o.id)) as Array<Record<string, unknown>>;
      const items: OrderItemDTO[] = rawItems.map((it) => {
        const daysRaw = dayStmt.all(String(it.id)) as Array<Record<string, unknown>>;
        const scheduleDays: OrderScheduleDayDTO[] = daysRaw.map((d) => ({
          id: String(d.id),
          serviceDate: String(d.service_date),
          quantity: Number(d.quantity),
          isOff: Number(d.is_off) === 1,
          daySpecialNote: String(d.day_special_note ?? ''),
        }));
        return {
          id: String(it.id),
          packageId: String(it.package_id),
          packageName: String(it.package_name) as PackageName,
          quantity: Number(it.quantity),
          unitPriceIdr: Number(it.unit_price_idr),
          scheduleDays,
        };
      });

      return {
        id: String(o.id),
        customerId: String(o.customer_id),
        customerName: String(o.customer_name),
        phone: String(o.phone ?? ''),
        address: String(o.address ?? ''),
        mapLink: String(o.map_link ?? ''),
        permanentDietaryNote: String(o.permanent_dietary_note ?? ''),
        status: o.status as OrderDTO['status'],
        deliveryDate: String(o.delivery_date),
        deliverySlot: o.delivery_slot as OrderDTO['deliverySlot'],
        ongkirIdr: Number(o.ongkir_idr),
        totalIdr: Number(o.total_idr),
        specialNotes: String(o.special_notes ?? ''),
        periodNote: String(o.period_note ?? ''),
        rawWaText: String(o.raw_wa_text ?? ''),
        createdAt: String(o.created_at),
        items,
      };
    });
  }
}

/**
 * Service Layer OOP untuk bisnis logic pesanan dan proteksi Race Condition / Anti-Duplikat.
 */
export class OrderService {
  constructor(
    private readonly repo: OrderRepository,
    private readonly cache: TtlSingleflightCache,
    private readonly mutex: AsyncKeyMutex,
  ) {}

  listOrders(statusFilter?: string, dateFilter?: string): OrderDTO[] {
    return this.repo.findAll(statusFilter, dateFilter);
  }

  computeFingerprint(d: OrderCreateInput): string {
    const normalizedItems = [...d.items]
      .map((it) => `${it.packageName}:${it.quantity}`)
      .sort()
      .join(',');
    const signature = [
      d.customerName.trim().toLowerCase(),
      d.phone.trim(),
      d.deliveryDate,
      d.deliverySlot,
      String(d.ongkirIdr),
      normalizedItems,
    ].join('|');
    return createHash('sha256').update(signature).digest('hex');
  }

  async createOrder(d: OrderCreateInput, rawIdempotencyKey?: string): Promise<CreateOrderResult> {
    const idempotencyKey = rawIdempotencyKey?.trim().slice(0, 128) || null;
    const fingerprint = this.computeFingerprint(d);
    const lockKey = idempotencyKey ? `order:idem:${idempotencyKey}` : `order:fp:${fingerprint}`;

    return this.mutex.runExclusive(lockKey, () => {
      if (idempotencyKey) {
        const existing = this.repo.findByIdempotencyKey(idempotencyKey);
        if (existing) {
          return { order: existing, replayed: true };
        }
      } else {
        const recentDup = this.repo.findRecentByFingerprint(fingerprint, 30);
        if (recentDup) {
          throw new AppError(
            409,
            'ERR_DUPLICATE_001',
            'Pesanan identik baru saja dibuat dalam 30 detik terakhir. Permintaan ganda dicegah.',
          );
        }
      }

      try {
        const created = this.repo.insertAtomic(d, { idempotencyKey, fingerprint });
        this.invalidateOperationalCaches();
        return { order: created, replayed: false };
      } catch (err) {
        if (
          idempotencyKey &&
          err instanceof Error &&
          err.message.toLowerCase().includes('unique constraint')
        ) {
          const replay = this.repo.findByIdempotencyKey(idempotencyKey);
          if (replay) return { order: replay, replayed: true };
        }
        throw err;
      }
    });
  }

  async patchOrder(id: string, d: OrderPatchInput): Promise<OrderDTO | null> {
    return this.mutex.runExclusive(`order:write:${id}`, () => {
      const updated = this.repo.updateAtomic(id, d);
      if (updated) this.invalidateOperationalCaches();
      return updated;
    });
  }

  async deleteOrder(id: string): Promise<boolean> {
    return this.mutex.runExclusive(`order:write:${id}`, () => {
      const ok = this.repo.deleteById(id);
      if (ok) this.invalidateOperationalCaches();
      return ok;
    });
  }

  upsertScheduleDay(orderId: string, d: ScheduleDayPatchInput): boolean {
    const ok = this.repo.upsertScheduleDay(orderId, d);
    if (ok) this.invalidateOperationalCaches();
    return ok;
  }

  async approveOrder(id: string): Promise<OrderDTO | null> {
    return this.mutex.runExclusive(`order:approve:${id}`, () => {
      const updated = this.repo.approveAtomic(id);
      if (updated) this.invalidateOperationalCaches();
      return updated;
    });
  }

  private invalidateOperationalCaches(): void {
    this.cache.invalidatePrefix('kitchen:');
    this.cache.invalidatePrefix('analytics:');
  }
}

export function queryOrders(db: DatabaseSync, statusFilter?: string, dateFilter?: string): OrderDTO[] {
  return new OrderRepository(db).findAll(statusFilter, dateFilter);
}
