import { randomUUID } from 'node:crypto';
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
import type { TtlSingleflightCache } from './cache.js';

export type OrderCreateInput = z.infer<typeof OrderCreateSchema>;
export type OrderPatchInput = z.infer<typeof OrderPatchSchema>;
export type ScheduleDayPatchInput = z.infer<typeof ScheduleDayPatchSchema>;

export function queryOrders(db: DatabaseSync, statusFilter?: string, dateFilter?: string): OrderDTO[] {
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
  const orderRows = db
    .prepare(
      `SELECT o.*, c.name AS customer_name, c.phone, c.address, c.map_link, c.permanent_dietary_note
       FROM orders o
       JOIN customers c ON c.id = o.customer_id
       ${whereSql}
       ORDER BY o.delivery_date DESC, o.created_at DESC`,
    )
    .all(...params) as Array<Record<string, unknown>>;

  const itemStmt = db.prepare(
    `SELECT oi.*, mp.name AS package_name
     FROM order_items oi
     JOIN menu_packages mp ON mp.id = oi.package_id
     WHERE oi.order_id = ?`,
  );
  const dayStmt = db.prepare(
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

function getPackageRow(db: DatabaseSync, pkgName: PackageName): { id: string; default_price_idr: number } {
  const row = db.prepare('SELECT id, default_price_idr FROM menu_packages WHERE name = ?').get(pkgName) as
    | { id: string; default_price_idr: number }
    | undefined;
  if (row) return row;
  return { id: 'pkg-1', default_price_idr: DEFAULT_PACKAGE_PRICES[pkgName] };
}

function invalidateOperationalCaches(cache: TtlSingleflightCache): void {
  cache.invalidatePrefix('kitchen:');
  cache.invalidatePrefix('analytics:');
}

export function createOrder(db: DatabaseSync, cache: TtlSingleflightCache, d: OrderCreateInput): OrderDTO {
  const orderId = `ord-${randomUUID().slice(0, 8)}`;
  const customerId = `cust-${randomUUID().slice(0, 8)}`;

  let totalItemsIdr = 0;
  const preparedItems = d.items.map((it) => {
    const pkg = getPackageRow(db, it.packageName);
    const unitPrice = it.unitPriceIdr ?? pkg.default_price_idr;
    totalItemsIdr += unitPrice * it.quantity;
    return { ...it, packageId: pkg.id, unitPrice };
  });
  const totalIdr = totalItemsIdr + d.ongkirIdr;

  db.exec('BEGIN');
  try {
    db.prepare(
      'INSERT INTO customers (id, name, phone, address, map_link, permanent_dietary_note) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(customerId, d.customerName, d.phone, d.address, d.mapLink, d.permanentDietaryNote);

    db.prepare(
      'INSERT INTO orders (id, customer_id, status, delivery_date, delivery_slot, ongkir_idr, total_idr, special_notes, period_note, raw_wa_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).run(orderId, customerId, d.status, d.deliveryDate, d.deliverySlot, d.ongkirIdr, totalIdr, d.specialNotes, d.periodNote, d.rawWaText);

    const insItem = db.prepare(
      'INSERT INTO order_items (id, order_id, package_id, quantity, unit_price_idr) VALUES (?, ?, ?, ?, ?)',
    );
    const insDay = db.prepare(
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
      db.prepare(
        'INSERT INTO finance_entries (id, entry_type, order_id, receipt_type, receipt_image_path, title, amount_idr, entry_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ).run(`fin-${randomUUID().slice(0, 8)}`, 'INCOME', orderId, 'printed', '', `Order ${d.customerName}`, totalIdr, d.deliveryDate);
    }

    db.exec('COMMIT');
    invalidateOperationalCaches(cache);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const created = queryOrders(db).find((o) => o.id === orderId);
  if (!created) {
    throw new Error('Gagal membaca ulang pesanan baru.');
  }
  return created;
}

export function patchOrder(
  db: DatabaseSync,
  cache: TtlSingleflightCache,
  id: string,
  d: OrderPatchInput,
): OrderDTO | null {
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return null;

  db.exec('BEGIN');
  try {
    if (d.customerName !== undefined || d.phone !== undefined || d.address !== undefined || d.permanentDietaryNote !== undefined || d.mapLink !== undefined) {
      db.prepare(
        `UPDATE customers
         SET name = COALESCE(?, name),
             phone = COALESCE(?, phone),
             address = COALESCE(?, address),
             map_link = COALESCE(?, map_link),
             permanent_dietary_note = COALESCE(?, permanent_dietary_note),
             updated_at = datetime('now')
         WHERE id = ?`,
      ).run(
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
      db.prepare('DELETE FROM order_items WHERE order_id = ?').run(id);
      let itemsSubtotal = 0;
      const insItem = db.prepare(
        'INSERT INTO order_items (id, order_id, package_id, quantity, unit_price_idr) VALUES (?, ?, ?, ?, ?)',
      );
      const insDay = db.prepare(
        'INSERT INTO order_schedule_days (id, order_item_id, service_date, quantity, is_off, day_special_note) VALUES (?, ?, ?, ?, ?, ?)',
      );
      for (const it of d.items) {
        const pkg = getPackageRow(db, it.packageName);
        const unitPrice = it.unitPriceIdr ?? pkg.default_price_idr;
        itemsSubtotal += unitPrice * it.quantity;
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
    }

    db.prepare(
      `UPDATE orders
       SET delivery_date = COALESCE(?, delivery_date),
           delivery_slot = COALESCE(?, delivery_slot),
           ongkir_idr = ?,
           total_idr = ?,
           special_notes = COALESCE(?, special_notes),
           period_note = COALESCE(?, period_note),
           updated_at = datetime('now')
       WHERE id = ?`,
    ).run(
      d.deliveryDate ?? null,
      d.deliverySlot ?? null,
      ongkir,
      newTotal,
      d.specialNotes ?? null,
      d.periodNote ?? null,
      id,
    );

    db.exec('COMMIT');
    invalidateOperationalCaches(cache);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return queryOrders(db).find((o) => o.id === id) ?? null;
}

export function deleteOrder(db: DatabaseSync, cache: TtlSingleflightCache, id: string): boolean {
  const info = db.prepare('DELETE FROM orders WHERE id = ?').run(id);
  if (info.changes === 0) return false;
  invalidateOperationalCaches(cache);
  return true;
}

export function upsertScheduleDay(
  db: DatabaseSync,
  cache: TtlSingleflightCache,
  d: ScheduleDayPatchInput,
): boolean {
  const itemExists = db.prepare('SELECT id FROM order_items WHERE id = ?').get(d.orderItemId);
  if (!itemExists) return false;

  db.prepare(
    `INSERT INTO order_schedule_days (id, order_item_id, service_date, quantity, is_off, day_special_note)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(order_item_id, service_date)
     DO UPDATE SET quantity = excluded.quantity, is_off = excluded.is_off, day_special_note = excluded.day_special_note`,
  ).run(`day-${randomUUID().slice(0, 8)}`, d.orderItemId, d.serviceDate, d.isOff ? 0 : d.quantity, d.isOff ? 1 : 0, d.daySpecialNote);

  invalidateOperationalCaches(cache);
  return true;
}

export function approveOrder(db: DatabaseSync, cache: TtlSingleflightCache, id: string): OrderDTO | null {
  const order = db
    .prepare(
      `SELECT o.*, c.name AS customer_name
       FROM orders o JOIN customers c ON c.id = o.customer_id
       WHERE o.id = ?`,
    )
    .get(id) as Record<string, unknown> | undefined;
  if (!order) return null;

  db.exec('BEGIN');
  try {
    db.prepare("UPDATE orders SET status = 'CONFIRMED', updated_at = datetime('now') WHERE id = ?").run(id);
    const existingFin = db.prepare('SELECT id FROM finance_entries WHERE order_id = ?').get(id);
    if (!existingFin) {
      db.prepare(
        'INSERT INTO finance_entries (id, entry_type, order_id, receipt_type, receipt_image_path, title, amount_idr, entry_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ).run(
        `fin-${randomUUID().slice(0, 8)}`,
        'INCOME',
        id,
        'printed',
        '',
        `Order ${String(order.customer_name)}`,
        Number(order.total_idr),
        String(order.delivery_date),
      );
    }
    db.exec('COMMIT');
    invalidateOperationalCaches(cache);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return queryOrders(db).find((o) => o.id === id) ?? null;
}
