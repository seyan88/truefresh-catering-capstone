import type { Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { BaseController } from '../core/BaseController.js';
import type { TtlSingleflightCache } from '../services/cache.js';

/**
 * OOP Controller untuk modul Analitik Data Science (Cache + Singleflight).
 */
export class AnalyticsController extends BaseController {
  constructor(
    private readonly db: DatabaseSync,
    private readonly cache: TtlSingleflightCache,
  ) {
    super();
  }

  readonly getOverview = async (req: Request, res: Response): Promise<void> => {
    const qFrom = typeof req.query.from === 'string' ? req.query.from : undefined;
    const qTo = typeof req.query.to === 'string' ? req.query.to : undefined;
    const fromDate = qFrom && /^\d{4}-\d{2}-\d{2}$/.test(qFrom) ? qFrom : '2026-01-01';
    const toDate = qTo && /^\d{4}-\d{2}-\d{2}$/.test(qTo) ? qTo : '2099-12-31';

    const data = await this.cache.getOrCompute(`analytics:${fromDate}:${toDate}`, 10_000, () => {
      const pkgStats = this.db
        .prepare(
          `SELECT mp.name AS package_name,
                  COALESCE(SUM(CASE WHEN o.status = 'CONFIRMED' AND o.delivery_date BETWEEN ? AND ? THEN oi.quantity ELSE 0 END), 0) AS boxes_sold,
                  COALESCE(SUM(CASE WHEN o.status = 'CONFIRMED' AND o.delivery_date BETWEEN ? AND ? THEN oi.quantity * oi.unit_price_idr ELSE 0 END), 0) AS revenue_idr
           FROM menu_packages mp
           LEFT JOIN order_items oi ON oi.package_id = mp.id
           LEFT JOIN orders o ON o.id = oi.order_id
           GROUP BY mp.id, mp.name
           ORDER BY revenue_idr DESC`,
        )
        .all(fromDate, toDate, fromDate, toDate) as Array<Record<string, unknown>>;

      const loyalCustomers = this.db
        .prepare(
          `SELECT c.name AS customer_name,
                  COUNT(DISTINCT osd.service_date) AS active_days,
                  COALESCE(SUM(osd.quantity), 0) AS total_boxes,
                  COALESCE(SUM(o.total_idr), 0) AS lifetime_spend_idr
           FROM customers c
           JOIN orders o ON o.customer_id = c.id
           JOIN order_items oi ON oi.order_id = o.id
           JOIN order_schedule_days osd ON osd.order_item_id = oi.id AND osd.is_off = 0
           WHERE o.status = 'CONFIRMED' AND osd.service_date BETWEEN ? AND ?
           GROUP BY c.id, c.name
           ORDER BY total_boxes DESC
           LIMIT 6`,
        )
        .all(fromDate, toDate) as Array<Record<string, unknown>>;

      const ingredientPrices = this.db
        .prepare('SELECT display_name, default_unit, last_unit_price_idr FROM ingredients ORDER BY last_unit_price_idr DESC LIMIT 6')
        .all() as Array<Record<string, unknown>>;

      const estCostFactor: Record<string, number> = {
        'Paket Keluarga': 0.616,
        'Nasi kotak': 0.658,
        'Paket Super Hemat': 0.682,
      };

      return {
        range: { from: fromDate, to: toDate },
        packageMargins: pkgStats.map((r) => {
          const pkgName = String(r.package_name);
          const rev = Number(r.revenue_idr);
          const marginPct = rev > 0 ? Number(((1 - (estCostFactor[pkgName] ?? 0.65)) * 100).toFixed(1)) : 0;
          return {
            packageName: pkgName,
            boxesSold: Number(r.boxes_sold),
            revenueIdr: rev,
            estMarginPct: marginPct,
          };
        }),
        loyalCustomers: loyalCustomers.map((r) => ({
          customerName: String(r.customer_name),
          activeDays: Number(r.active_days),
          totalBoxes: Number(r.total_boxes),
        })),
        ingredientPriceWatch: ingredientPrices.map((r) => ({
          displayName: String(r.display_name),
          unit: String(r.default_unit),
          lastUnitPriceIdr: Number(r.last_unit_price_idr),
        })),
      };
    });

    this.ok(res, data);
  };
}
