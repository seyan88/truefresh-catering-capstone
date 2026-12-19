import type { DatabaseSync } from 'node:sqlite';
import type { AppEnv } from '../../config/env.js';

export type AnalyticsPeriodDays = 7 | 30;
export type WorkDayName = 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu';

const PACKAGE_ORDER = ['Nasi kotak', 'Paket Keluarga', 'Paket Super Hemat'] as const;
const WORK_DAYS: readonly WorkDayName[] = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTH_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'] as const;
const DAY_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

export interface AnalyticsOverviewInput {
  fromDate: string;
  toDate: string;
  periodDays?: AnalyticsPeriodDays;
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

export interface DsPackageShare {
  packageName: string;
  portions: number;
  sharePct: number;
}

export interface DsPackageCompositionWeek {
  weekStart: string;
  weekLabel: string;
  totalPortions: number;
  packages: DsPackageShare[];
}

export interface DsDailyLoadPoint {
  day: WorkDayName;
  totalPortions: number;
  avgPortions: number;
}

export interface DsDailyLoadWeekRow {
  weekStart: string;
  weekLabel: string;
  totalPortions: number;
  byDay: Record<WorkDayName, number>;
}

export interface DsRetentionWeek {
  weekStart: string;
  weekLabel: string;
  lanjut: number;
  baru: number;
  kembali: number;
  aktifTotal: number;
  jedaOff: number;
  belumLanjut: number;
}

export interface DsPaymentSlice {
  label: string;
  dateRange: string;
  amountIdr: number;
  sharePct: number;
}

export interface DsPaymentSeries {
  totalIdr: number;
  slices: DsPaymentSlice[];
}

export interface DsPaymentWindow {
  days: AnalyticsPeriodDays;
  fromDate: string;
  toDate: string;
  customerPayments: DsPaymentSeries;
  marketExpenses: DsPaymentSeries;
}

export interface DsChartsPayload {
  packageCompositionWeekly: {
    note: string;
    weeks: DsPackageCompositionWeek[];
  };
  dailyProductionLoad: {
    weekCount: number;
    busiestDay: WorkDayName;
    lightestDay: WorkDayName;
    byDay: DsDailyLoadPoint[];
    weeklySeries: DsDailyLoadWeekRow[];
  };
  weeklyRetention: {
    weeks: DsRetentionWeek[];
  };
  paymentContribution: {
    activePeriodDays: AnalyticsPeriodDays;
    anchorDate: string;
    window7: DsPaymentWindow;
    window30: DsPaymentWindow;
  };
}

export interface AnalyticsOverviewOutput {
  range: { from: string; to: string };
  packageMargins: AnalyticsPackageMargin[];
  loyalCustomers: AnalyticsLoyalCustomer[];
  ingredientPriceWatch: AnalyticsIngredientWatch[];
  dsCharts: DsChartsPayload;
  provider?: string;
}

function parseUtcDate(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addUtcDays(iso: string, offset: number): string {
  const d = parseUtcDate(iso);
  d.setUTCDate(d.getUTCDate() + offset);
  return toIsoDate(d);
}

function getIsoWeekMonday(iso: string): string {
  const d = parseUtcDate(iso);
  const day = d.getUTCDay();
  const delta = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + delta);
  return toIsoDate(d);
}

function getWorkDayName(iso: string): WorkDayName | null {
  const day = parseUtcDate(iso).getUTCDay();
  if (day >= 1 && day <= 6) {
    return WORK_DAYS[day - 1] ?? null;
  }
  return null;
}

function formatDayMonth(iso: string): string {
  const d = parseUtcDate(iso);
  return `${d.getUTCDate()} ${MONTH_SHORT_ID[d.getUTCMonth()]}`;
}

function formatWeekRangeLabel(weekStartIso: string): string {
  const start = parseUtcDate(weekStartIso);
  const end = parseUtcDate(addUtcDays(weekStartIso, 5));
  const sm = MONTH_SHORT_ID[start.getUTCMonth()];
  const em = MONTH_SHORT_ID[end.getUTCMonth()];
  if (sm === em) {
    return `${start.getUTCDate()}–${end.getUTCDate()} ${sm}`;
  }
  return `${start.getUTCDate()} ${sm}–${end.getUTCDate()} ${em}`;
}

function todayIsoWita(): string {
  const witaMs = Date.now() + 8 * 60 * 60 * 1000;
  return new Date(witaMs).toISOString().slice(0, 10);
}

interface ScheduleJoinRow {
  service_date: string;
  customer_id: string;
  package_name: string;
  quantity: number;
  is_off: number;
}

interface FinanceWindowRow {
  entry_type: string;
  amount_idr: number;
  entry_date: string;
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
 * Implementasi SQLite WAL bawaan untuk menghitung margin paket, pelanggan loyal,
 * pantauan harga bahan, serta 4 metrik visual resmi tim Data Science.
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
    const periodDays: AnalyticsPeriodDays = input.periodDays === 7 ? 7 : 30;

    const pkgStats = this.db
      .prepare(
        `SELECT mp.name AS package_name,
                COALESCE(SUM(CASE WHEN o.status = 'CONFIRMED' AND osd.is_off = 0 AND osd.service_date BETWEEN ? AND ? THEN osd.quantity ELSE 0 END), 0) AS boxes_sold,
                COALESCE(SUM(CASE WHEN o.status = 'CONFIRMED' AND osd.is_off = 0 AND osd.service_date BETWEEN ? AND ? THEN osd.quantity * oi.unit_price_idr ELSE 0 END), 0) AS revenue_idr
         FROM menu_packages mp
         LEFT JOIN order_items oi ON oi.package_id = mp.id
         LEFT JOIN orders o ON o.id = oi.order_id
         LEFT JOIN order_schedule_days osd ON osd.order_item_id = oi.id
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

    const scheduleRows = this.db
      .prepare(
        `SELECT osd.service_date AS service_date,
                o.customer_id AS customer_id,
                mp.name AS package_name,
                osd.quantity AS quantity,
                osd.is_off AS is_off
         FROM order_schedule_days osd
         JOIN order_items oi ON oi.id = osd.order_item_id
         JOIN orders o ON o.id = oi.order_id
         JOIN menu_packages mp ON mp.id = oi.package_id
         WHERE o.status = 'CONFIRMED' AND osd.service_date BETWEEN ? AND ?
         ORDER BY osd.service_date ASC`,
      )
      .all(fromDate, toDate) as unknown as ScheduleJoinRow[];

    const dsCharts = this.computeDsCharts(scheduleRows, fromDate, toDate, periodDays);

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
      dsCharts,
      provider: this.providerName,
    };
  }

  private computeDsCharts(
    scheduleRows: ScheduleJoinRow[],
    fromDate: string,
    toDate: string,
    activePeriodDays: AnalyticsPeriodDays,
  ): DsChartsPayload {
    const compByWeek = new Map<string, Map<string, number>>();
    const loadByDay = new Map<WorkDayName, number>(WORK_DAYS.map((d) => [d, 0]));
    const loadByWeekDay = new Map<string, Record<WorkDayName, number>>();
    const retentionWeekCustomer = new Map<string, Map<string, { activePortions: number; offDays: number }>>();
    const allWeeks = new Set<string>();

    for (const row of scheduleRows) {
      const dateStr = String(row.service_date);
      const weekStart = getIsoWeekMonday(dateStr);
      allWeeks.add(weekStart);

      const qty = Number(row.quantity) || 0;
      const isOff = Number(row.is_off) === 1;
      const cid = String(row.customer_id);

      let custMap = retentionWeekCustomer.get(weekStart);
      if (!custMap) {
        custMap = new Map();
        retentionWeekCustomer.set(weekStart, custMap);
      }
      const prevStat = custMap.get(cid) ?? { activePortions: 0, offDays: 0 };
      if (isOff) {
        prevStat.offDays += 1;
      } else if (qty > 0) {
        prevStat.activePortions += qty;
      }
      custMap.set(cid, prevStat);

      if (!isOff && qty > 0) {
        let pkgMap = compByWeek.get(weekStart);
        if (!pkgMap) {
          pkgMap = new Map();
          compByWeek.set(weekStart, pkgMap);
        }
        pkgMap.set(row.package_name, (pkgMap.get(row.package_name) ?? 0) + qty);

        const dayName = getWorkDayName(dateStr);
        if (dayName) {
          loadByDay.set(dayName, (loadByDay.get(dayName) ?? 0) + qty);
          let weekDays = loadByWeekDay.get(weekStart);
          if (!weekDays) {
            weekDays = { Senin: 0, Selasa: 0, Rabu: 0, Kamis: 0, Jumat: 0, Sabtu: 0 };
            loadByWeekDay.set(weekStart, weekDays);
          }
          weekDays[dayName] += qty;
        }
      }
    }

    const sortedWeeks = Array.from(allWeeks).sort();

    // 1. Tren Komposisi Paket (100% Stacked Bar)
    const packageCompositionWeeks: DsPackageCompositionWeek[] = sortedWeeks
      .filter((ws) => compByWeek.has(ws))
      .map((ws) => {
        const pkgMap = compByWeek.get(ws)!;
        const totalPortions = Array.from(pkgMap.values()).reduce((sum, n) => sum + n, 0);
        const packages: DsPackageShare[] = PACKAGE_ORDER.map((pkgName) => {
          const portions = pkgMap.get(pkgName) ?? 0;
          const sharePct = totalPortions > 0 ? Number(((portions / totalPortions) * 100).toFixed(1)) : 0;
          return { packageName: pkgName, portions, sharePct };
        });
        return {
          weekStart: ws,
          weekLabel: formatWeekRangeLabel(ws),
          totalPortions,
          packages,
        };
      });

    // 2. Tren Beban Produksi per Hari (Senin - Sabtu)
    const weekCount = Math.max(1, loadByWeekDay.size);
    const byDay: DsDailyLoadPoint[] = WORK_DAYS.map((day) => {
      const totalPortions = loadByDay.get(day) ?? 0;
      return {
        day,
        totalPortions,
        avgPortions: Number((totalPortions / weekCount).toFixed(1)),
      };
    });

    let busiestDay: WorkDayName = 'Senin';
    let lightestDay: WorkDayName = 'Sabtu';
    for (const pt of byDay) {
      if (pt.totalPortions > (loadByDay.get(busiestDay) ?? 0)) busiestDay = pt.day;
      if (pt.totalPortions < (loadByDay.get(lightestDay) ?? Number.MAX_SAFE_INTEGER)) lightestDay = pt.day;
    }

    const weeklySeries: DsDailyLoadWeekRow[] = sortedWeeks
      .filter((ws) => loadByWeekDay.has(ws))
      .map((ws) => {
        const days = loadByWeekDay.get(ws)!;
        const totalPortions = WORK_DAYS.reduce((acc, d) => acc + days[d], 0);
        return {
          weekStart: ws,
          weekLabel: formatWeekRangeLabel(ws),
          totalPortions,
          byDay: { ...days },
        };
      });

    // 3. Tren Retensi & Pola OFF (Stacked Column)
    const everActive = new Set<string>();
    let prevActive = new Set<string>();
    const retentionWeeks: DsRetentionWeek[] = [];

    for (const ws of sortedWeeks) {
      const custMap = retentionWeekCustomer.get(ws) ?? new Map();
      const currActive = new Set<string>();
      let lanjut = 0;
      let baru = 0;
      let kembali = 0;
      let jedaOff = 0;
      let belumLanjut = 0;

      for (const [cid, stat] of custMap.entries()) {
        if (stat.activePortions > 0) {
          currActive.add(cid);
          if (prevActive.has(cid)) {
            lanjut += 1;
          } else if (everActive.has(cid)) {
            kembali += 1;
          } else {
            baru += 1;
          }
        } else if (stat.offDays > 0) {
          jedaOff += 1;
        }
      }

      for (const prevCid of prevActive) {
        if (!currActive.has(prevCid)) {
          const stat = custMap.get(prevCid);
          if (!stat || stat.offDays === 0) {
            belumLanjut += 1;
          }
        }
      }

      retentionWeeks.push({
        weekStart: ws,
        weekLabel: formatWeekRangeLabel(ws),
        lanjut,
        baru,
        kembali,
        aktifTotal: lanjut + baru + kembali,
        jedaOff,
        belumLanjut,
      });

      for (const cid of currActive) everActive.add(cid);
      prevActive = currActive;
    }

    // 4. Pie Chart Kontribusi Pembayaran & Pengeluaran (7 & 30 Hari)
    const anchorRow = this.db
      .prepare(
        `SELECT MAX(d) AS max_date FROM (
           SELECT entry_date AS d FROM finance_entries WHERE entry_date BETWEEN ? AND ?
           UNION ALL
           SELECT osd.service_date AS d
           FROM order_schedule_days osd
           JOIN order_items oi ON oi.id = osd.order_item_id
           JOIN orders o ON o.id = oi.order_id
           WHERE o.status = 'CONFIRMED' AND osd.service_date BETWEEN ? AND ?
         )`,
      )
      .get(fromDate, toDate, fromDate, toDate) as { max_date: string | null } | undefined;

    const anchorDate =
      anchorRow?.max_date ?? (toDate <= '2050-01-01' ? toDate : todayIsoWita());
    const minFetchDate = addUtcDays(anchorDate, -29) > fromDate ? addUtcDays(anchorDate, -29) : fromDate;

    const financeRows = this.db
      .prepare(
        `SELECT entry_type, amount_idr, entry_date
         FROM finance_entries
         WHERE entry_date BETWEEN ? AND ?
         ORDER BY entry_date ASC`,
      )
      .all(minFetchDate, anchorDate) as unknown as FinanceWindowRow[];

    const window7 = this.buildContributionWindow(financeRows, anchorDate, 7, fromDate);
    const window30 = this.buildContributionWindow(financeRows, anchorDate, 30, fromDate);

    return {
      packageCompositionWeekly: {
        note: 'Menunjukkan popularitas relatif per paket berdasarkan porsi terjual, bukan margin keuntungan.',
        weeks: packageCompositionWeeks,
      },
      dailyProductionLoad: {
        weekCount,
        busiestDay,
        lightestDay,
        byDay,
        weeklySeries,
      },
      weeklyRetention: {
        weeks: retentionWeeks,
      },
      paymentContribution: {
        activePeriodDays,
        anchorDate,
        window7,
        window30,
      },
    };
  }

  private buildContributionWindow(
    rows: FinanceWindowRow[],
    anchorDate: string,
    days: AnalyticsPeriodDays,
    minBoundDate: string,
  ): DsPaymentWindow {
    const rawStart = addUtcDays(anchorDate, -(days - 1));
    const fromDate = rawStart > minBoundDate ? rawStart : minBoundDate;
    const inWindow = rows.filter((r) => r.entry_date >= fromDate && r.entry_date <= anchorDate);

    const buildSeries = (entryType: 'INCOME' | 'EXPENSE'): DsPaymentSeries => {
      const buckets = new Map<string, { label: string; dateRange: string; amountIdr: number }>();

      for (const r of inWindow) {
        if (r.entry_type !== entryType) continue;
        const amt = Number(r.amount_idr) || 0;
        if (amt <= 0) continue;

        if (days === 7) {
          const d = parseUtcDate(r.entry_date);
          const dayShort = DAY_SHORT_ID[d.getUTCDay()];
          const dm = formatDayMonth(r.entry_date);
          const key = r.entry_date;
          const prev = buckets.get(key) ?? { label: `${dayShort}, ${dm}`, dateRange: r.entry_date, amountIdr: 0 };
          prev.amountIdr += amt;
          buckets.set(key, prev);
        } else {
          const weekStart = getIsoWeekMonday(r.entry_date);
          const weekRange = formatWeekRangeLabel(weekStart);
          const prev = buckets.get(weekStart) ?? { label: weekRange, dateRange: weekRange, amountIdr: 0 };
          prev.amountIdr += amt;
          buckets.set(weekStart, prev);
        }
      }

      const weekNumberMap = new Map<string, number>();
      if (days === 30) {
        let cursorWeek = getIsoWeekMonday(fromDate);
        const endWeek = getIsoWeekMonday(anchorDate);
        let wk = 1;
        while (cursorWeek <= endWeek) {
          weekNumberMap.set(cursorWeek, wk);
          cursorWeek = addUtcDays(cursorWeek, 7);
          wk += 1;
        }
      }

      const sortedKeys = Array.from(buckets.keys()).sort();
      const totalIdr = sortedKeys.reduce((sum, k) => sum + (buckets.get(k)?.amountIdr ?? 0), 0);
      const slices: DsPaymentSlice[] = sortedKeys.map((k, idx) => {
        const b = buckets.get(k)!;
        const weekNum = weekNumberMap.get(k) ?? idx + 1;
        const label = days === 30 ? `Minggu ${weekNum} (${b.label})` : b.label;
        const sharePct = totalIdr > 0 ? Number(((b.amountIdr / totalIdr) * 100).toFixed(1)) : 0;
        return {
          label,
          dateRange: b.dateRange,
          amountIdr: b.amountIdr,
          sharePct,
        };
      });

      return { totalIdr, slices };
    };

    return {
      days,
      fromDate,
      toDate: anchorDate,
      customerPayments: buildSeries('INCOME'),
      marketExpenses: buildSeries('EXPENSE'),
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
    const periodDays: AnalyticsPeriodDays = input.periodDays === 7 ? 7 : 30;
    const url = `${base}/analytics/overview?from=${encodeURIComponent(input.fromDate)}&to=${encodeURIComponent(input.toDate)}&periodDays=${periodDays}`;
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
      const fallbackCharts = body.dsCharts
        ? body.dsCharts
        : (await this.fallback.computeOverview(input)).dsCharts;
      return {
        range: body.range ?? { from: input.fromDate, to: input.toDate },
        packageMargins: body.packageMargins,
        loyalCustomers: body.loyalCustomers,
        ingredientPriceWatch: Array.isArray(body.ingredientPriceWatch) ? body.ingredientPriceWatch : [],
        dsCharts: fallbackCharts,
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
