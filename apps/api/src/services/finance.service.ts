import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { z } from 'zod';
import type { ExpenseCreateSchema } from '@truefresh/shared';
import type { TtlSingleflightCache } from './cache.js';

export type ExpenseCreateInput = z.infer<typeof ExpenseCreateSchema>;

export function getFinanceSummary(db: DatabaseSync) {
  const entries = db
    .prepare('SELECT * FROM finance_entries ORDER BY entry_date DESC, created_at DESC LIMIT 60')
    .all() as Array<Record<string, unknown>>;

  let totalIncomeIdr = 0;
  let totalExpenseIdr = 0;
  for (const e of entries) {
    if (e.entry_type === 'INCOME') totalIncomeIdr += Number(e.amount_idr);
    else totalExpenseIdr += Number(e.amount_idr);
  }

  const ingredients = db
    .prepare('SELECT id, display_name, default_unit, last_unit_price_idr FROM ingredients ORDER BY display_name ASC')
    .all() as Array<Record<string, unknown>>;

  return {
    totalIncomeIdr,
    totalExpenseIdr,
    netMarginIdr: totalIncomeIdr - totalExpenseIdr,
    entries: entries.map((e) => ({
      id: String(e.id),
      entryType: String(e.entry_type),
      orderId: e.order_id ? String(e.order_id) : null,
      receiptType: String(e.receipt_type ?? 'printed'),
      receiptImagePath: String(e.receipt_image_path ?? ''),
      title: String(e.title),
      amountIdr: Number(e.amount_idr),
      entryDate: String(e.entry_date),
    })),
    ingredients: ingredients.map((i) => ({
      id: String(i.id),
      displayName: String(i.display_name),
      defaultUnit: String(i.default_unit),
      lastUnitPriceIdr: Number(i.last_unit_price_idr),
    })),
  };
}

export function autocompleteIngredients(db: DatabaseSync, rawQuery: string) {
  const q = rawQuery.trim().toLowerCase();
  const rows = q
    ? (db
        .prepare('SELECT id, display_name, default_unit, last_unit_price_idr FROM ingredients WHERE normalized_name LIKE ? ORDER BY display_name ASC LIMIT 12')
        .all(`%${q}%`) as Array<Record<string, unknown>>)
    : (db
        .prepare('SELECT id, display_name, default_unit, last_unit_price_idr FROM ingredients ORDER BY display_name ASC LIMIT 12')
        .all() as Array<Record<string, unknown>>);

  return rows.map((r) => ({
    id: String(r.id),
    displayName: String(r.display_name),
    defaultUnit: String(r.default_unit),
    lastUnitPriceIdr: Number(r.last_unit_price_idr),
  }));
}

export function createExpense(
  db: DatabaseSync,
  cache: TtlSingleflightCache,
  d: ExpenseCreateInput,
): { id: string; totalIdr: number } {
  const totalIdr = Math.round(d.items.reduce((acc, it) => acc + it.qty * it.unitPriceIdr, 0));
  const entryId = `fin-${randomUUID().slice(0, 8)}`;

  db.exec('BEGIN');
  try {
    db.prepare(
      'INSERT INTO finance_entries (id, entry_type, order_id, receipt_type, receipt_image_path, title, amount_idr, entry_date) VALUES (?, ?, NULL, ?, ?, ?, ?, ?)',
    ).run(entryId, 'EXPENSE', d.receiptType, d.receiptImagePath, d.merchantName, totalIdr, d.receiptDate);

    for (const it of d.items) {
      const norm = it.ingredientName.trim().toLowerCase();
      let ingRow = db.prepare('SELECT id FROM ingredients WHERE normalized_name = ?').get(norm) as { id: string } | undefined;
      if (!ingRow) {
        const ingId = `ing-${randomUUID().slice(0, 8)}`;
        db.prepare(
          'INSERT INTO ingredients (id, normalized_name, display_name, default_unit, last_unit_price_idr) VALUES (?, ?, ?, ?, ?)',
        ).run(ingId, norm, it.ingredientName.trim(), it.unit, it.unitPriceIdr);
        ingRow = { id: ingId };
      } else {
        db.prepare(
          "UPDATE ingredients SET last_unit_price_idr = ?, default_unit = ?, updated_at = datetime('now') WHERE id = ?",
        ).run(it.unitPriceIdr, it.unit, ingRow.id);
      }

      db.prepare(
        'INSERT INTO expense_items (id, finance_entry_id, ingredient_id, qty, unit, unit_price_idr) VALUES (?, ?, ?, ?, ?, ?)',
      ).run(`exp-${randomUUID().slice(0, 8)}`, entryId, ingRow.id, it.qty, it.unit, it.unitPriceIdr);
    }

    db.exec('COMMIT');
    cache.invalidatePrefix('analytics:');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { id: entryId, totalIdr };
}
