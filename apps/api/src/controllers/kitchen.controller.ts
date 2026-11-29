import type { Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import {
  DELIVERY_SLOTS,
  KitchenPrepResponseSchema,
  PACKAGE_NAMES,
  type DeliverySlot,
  type PackageName,
} from '@truefresh/shared';
import { BaseController } from '../core/BaseController.js';
import { todayIsoWita } from '../db/seed.js';
import type { TtlSingleflightCache } from '../services/cache.js';

/**
 * OOP Controller untuk modul Dapur (Zero-Finance Isolation).
 */
export class KitchenController extends BaseController {
  constructor(
    private readonly db: DatabaseSync,
    private readonly cache: TtlSingleflightCache,
  ) {
    super();
  }

  readonly getPrep = async (req: Request, res: Response): Promise<void> => {
    const qDate = typeof req.query.date === 'string' ? req.query.date : undefined;
    const qSlot = typeof req.query.slot === 'string' ? req.query.slot : undefined;
    const targetDate = qDate && /^\d{4}-\d{2}-\d{2}$/.test(qDate) ? qDate : todayIsoWita();
    const slot: DeliverySlot = DELIVERY_SLOTS.includes(qSlot as DeliverySlot) ? (qSlot as DeliverySlot) : 'PAGI';

    const data = await this.cache.getOrCompute(`kitchen:${targetDate}:${slot}`, 5_000, () => {
      const rows = this.db
        .prepare(
          `SELECT o.id AS order_id, o.special_notes,
                  c.name AS customer_name, c.permanent_dietary_note,
                  mp.name AS package_name,
                  osd.quantity, osd.day_special_note
           FROM order_schedule_days osd
           JOIN order_items oi ON oi.id = osd.order_item_id
           JOIN orders o ON o.id = oi.order_id
           JOIN customers c ON c.id = o.customer_id
           JOIN menu_packages mp ON mp.id = oi.package_id
           WHERE o.status = 'CONFIRMED'
             AND osd.service_date = ?
             AND o.delivery_slot = ?
             AND osd.is_off = 0
             AND osd.quantity > 0
           ORDER BY c.name ASC`,
        )
        .all(targetDate, slot) as Array<Record<string, unknown>>;

      const counts = new Map<PackageName, number>();
      for (const p of PACKAGE_NAMES) counts.set(p, 0);

      const specialNotesQueue: Array<{
        orderId: string;
        customerName: string;
        packageName: PackageName;
        quantity: number;
        permanentDietaryNote: string;
        daySpecialNote: string;
        generalNote: string;
      }> = [];

      let totalBoxes = 0;
      for (const r of rows) {
        const pkg = String(r.package_name) as PackageName;
        const qty = Number(r.quantity);
        totalBoxes += qty;
        counts.set(pkg, (counts.get(pkg) ?? 0) + qty);

        const perm = String(r.permanent_dietary_note ?? '').trim();
        const dayNote = String(r.day_special_note ?? '').trim();
        const genNote = String(r.special_notes ?? '').trim();
        if (perm || dayNote || genNote) {
          specialNotesQueue.push({
            orderId: String(r.order_id),
            customerName: String(r.customer_name),
            packageName: pkg,
            quantity: qty,
            permanentDietaryNote: perm,
            daySpecialNote: dayNote,
            generalNote: genNote,
          });
        }
      }

      return KitchenPrepResponseSchema.parse({
        date: targetDate,
        slot,
        totalBoxes,
        capacityLimit: 40,
        packageBreakdown: PACKAGE_NAMES.map((packageName) => ({
          packageName,
          totalBoxes: counts.get(packageName) ?? 0,
        })),
        specialNotesQueue,
      });
    });

    this.ok(res, data);
  };
}
