import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { z } from 'zod';
import type { ExpenseCreateSchema } from '@truefresh/shared';
import type { TtlSingleflightCache } from './cache.js';

export type ExpenseCreateInput = z.infer<typeof ExpenseCreateSchema>;

/**
 * Repository Layer OOP untuk query & transaksi kas serta master bahan baku.
 */
export class FinanceRepository {
  constructor(private readonly db: DatabaseSync) {}

  findSummary() {
    const entries = this.db
      .prepare('SELECT * FROM finance_entries ORDER BY entry_date DESC, created_at DESC LIMIT 60')
      .all() as Array<Record<string, unknown>>;

    const totals = this.db
      .prepare('SELECT entry_type, COALESCE(SUM(amount_idr), 0) AS total FROM finance_entries GROUP BY entry_type')
      .all() as Array<{ entry_type: string; total: number }>;

    let totalIncomeIdr = 0;
    let totalExpenseIdr = 0;
    for (const row of totals) {
      if (row.entry_type === 'INCOME') totalIncomeIdr = Number(row.total);
      else if (row.entry_type === 'EXPENSE') totalExpenseIdr = Number(row.total);
    }

    const ingredients = this.db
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

  autocompleteIngredients(rawQuery: string) {
    const q = rawQuery.trim().toLowerCase();
    const rows = q
      ? (this.db
          .prepare('SELECT id, display_name, default_unit, last_unit_price_idr FROM ingredients WHERE normalized_name LIKE ? ORDER BY display_name ASC LIMIT 12')
          .all(`%${q}%`) as Array<Record<string, unknown>>)
      : (this.db
          .prepare('SELECT id, display_name, default_unit, last_unit_price_idr FROM ingredients ORDER BY display_name ASC LIMIT 12')
          .all() as Array<Record<string, unknown>>);

    return rows.map((r) => ({
      id: String(r.id),
      displayName: String(r.display_name),
      defaultUnit: String(r.default_unit),
      lastUnitPriceIdr: Number(r.last_unit_price_idr),
    }));
  }

  insertExpenseAtomic(d: ExpenseCreateInput): { id: string; totalIdr: number } {
    const totalIdr = Math.round(d.items.reduce((acc, it) => acc + it.qty * it.unitPriceIdr, 0));
    const entryId = `fin-${randomUUID().slice(0, 8)}`;

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(
          'INSERT INTO finance_entries (id, entry_type, order_id, receipt_type, receipt_image_path, title, amount_idr, entry_date) VALUES (?, ?, NULL, ?, ?, ?, ?, ?)',
        )
        .run(entryId, 'EXPENSE', d.receiptType, d.receiptImagePath, d.merchantName, totalIdr, d.receiptDate);

      for (const it of d.items) {
        const norm = it.ingredientName.trim().toLowerCase();
        let ingRow = this.db.prepare('SELECT id FROM ingredients WHERE normalized_name = ?').get(norm) as
          | { id: string }
          | undefined;
        if (!ingRow) {
          const ingId = `ing-${randomUUID().slice(0, 8)}`;
          this.db
            .prepare(
              'INSERT INTO ingredients (id, normalized_name, display_name, default_unit, last_unit_price_idr) VALUES (?, ?, ?, ?, ?)',
            )
            .run(ingId, norm, it.ingredientName.trim(), it.unit, it.unitPriceIdr);
          ingRow = { id: ingId };
        } else {
          this.db
            .prepare(
              "UPDATE ingredients SET last_unit_price_idr = ?, default_unit = ?, updated_at = datetime('now') WHERE id = ?",
            )
            .run(it.unitPriceIdr, it.unit, ingRow.id);
        }

        this.db
          .prepare(
            'INSERT INTO expense_items (id, finance_entry_id, ingredient_id, qty, unit, unit_price_idr) VALUES (?, ?, ?, ?, ?, ?)',
          )
          .run(`exp-${randomUUID().slice(0, 8)}`, entryId, ingRow.id, it.qty, it.unit, it.unitPriceIdr);
      }

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return { id: entryId, totalIdr };
  }
}

/**
 * Service Layer OOP untuk modul Keuangan & Belanja Pasar.
 */
export class FinanceService {
  constructor(
    private readonly repo: FinanceRepository,
    private readonly cache: TtlSingleflightCache,
  ) {}

  getSummary() {
    return this.repo.findSummary();
  }

  autocompleteIngredients(query: string) {
    return this.repo.autocompleteIngredients(query);
  }

  createExpense(d: ExpenseCreateInput): { id: string; totalIdr: number } {
    const created = this.repo.insertExpenseAtomic(d);
    this.cache.invalidatePrefix('analytics:');
    return created;
  }
}
