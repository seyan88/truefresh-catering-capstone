import type { DatabaseSync } from 'node:sqlite';
import type { AppEnv } from '../../config/env.js';

export interface AnalyticsOverviewInput {
  fromDate: string;
  toDate: string;
}

export interface AnalyticsPackageMargin {
  packageName: string;
  boxesSold: number;
  revenueIdr: number;
  estMarginPct: number;
}

export interface AnalyticsLoyalCustomer {
  customerName: string;
  activeDays: number;
  totalBoxes: number;
}

export interface AnalyticsIngredientWatch {
  displayName: string;
  unit: string;
  lastUnitPriceIdr: number;
}

export interface AnalyticsOverviewOutput {
  range: { from: string; to: string };
  packageMargins: AnalyticsPackageMargin[];
  loyalCustomers: AnalyticsLoyalCustomer[];
  ingredientPriceWatch: AnalyticsIngredientWatch[];
  provider?: string;
}

/**
 * Kontrak OOP untuk kamar integrasi Data Science (Axel & Jihan).
 * Tim DS dapat memodifikasi query/pemodelan langsung di TypeScript atau
 * menghubungkan service Python (FastAPI/Pandas/scikit-learn) melalui DS_ANALYTICS_SERVICE_URL.
 */
export abstract class BaseAnalyticsProvider {
  abstract readonly providerName: string;

  abstract computeOverview(input: AnalyticsOverviewInput): Promise<AnalyticsOverviewOutput>;
}

/**
 * Implementasi SQLite WAL bawaan untuk menghitung margin paket, pelanggan loyal, dan pantauan harga bahan.
 */
export class SqliteAnalyticsProvider extends BaseAnalyticsProvider {
  readonly providerName: string;

  constructor(
    private readonly db: DatabaseSync,
    providerName = 'sqlite-builtin',
  ) {
    super();
    this.providerName = providerName;
  }

  async computeOverview(input: AnalyticsOverviewInput): Promise<AnalyticsOverviewOutput> {
    const { fromDate, toDate } = input;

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
      provider: this.providerName,
    };
  }
}

/**
 * Bridge HTTP menuju service Data Science eksternal (misal Python FastAPI).
 * Otomatis fallback ke SqliteAnalyticsProvider bila service eksternal sedang tidak aktif.
 */
export class HttpAnalyticsProvider extends BaseAnalyticsProvider {
  readonly providerName = 'http-data-science';
  private readonly fallback: SqliteAnalyticsProvider;

  constructor(
    db: DatabaseSync,
    private readonly baseUrl: string,
    private readonly timeoutMs: number,
  ) {
    super();
    this.fallback = new SqliteAnalyticsProvider(db, 'sqlite-fallback');
  }

  async computeOverview(input: AnalyticsOverviewInput): Promise<AnalyticsOverviewOutput> {
    const base = this.baseUrl.replace(/\/+$/, '');
    const url = `${base}/analytics/overview?from=${encodeURIComponent(input.fromDate)}&to=${encodeURIComponent(input.toDate)}`;
    try {
      const response = await fetch(url, {
        method: 'GET',
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (!response.ok) {
        return this.fallback.computeOverview(input);
      }
      const body = (await response.json()) as Partial<AnalyticsOverviewOutput>;
      if (!Array.isArray(body.packageMargins) || !Array.isArray(body.loyalCustomers)) {
        return this.fallback.computeOverview(input);
      }
      return {
        range: body.range ?? { from: input.fromDate, to: input.toDate },
        packageMargins: body.packageMargins,
        loyalCustomers: body.loyalCustomers,
        ingredientPriceWatch: Array.isArray(body.ingredientPriceWatch) ? body.ingredientPriceWatch : [],
        provider: this.providerName,
      };
    } catch {
      return this.fallback.computeOverview(input);
    }
  }
}

export function createAnalyticsProvider(db: DatabaseSync, env: AppEnv): BaseAnalyticsProvider {
  if (env.DS_ANALYTICS_SERVICE_URL) {
    return new HttpAnalyticsProvider(db, env.DS_ANALYTICS_SERVICE_URL, env.INTEGRATION_TIMEOUT_MS);
  }
  return new SqliteAnalyticsProvider(db);
}
