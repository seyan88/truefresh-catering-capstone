import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, BarChart3, Layers, PieChart, TrendingUp, Users } from 'lucide-react';
import { apiFetch, formatIdr } from '../lib/apiClient';
import { ApiContractDialog } from '../components/ApiContractDialog';

interface PaymentSlice {
  label: string;
  dateRange: string;
  amountIdr: number;
  sharePct: number;
}

interface PaymentWindow {
  days: number;
  fromDate: string;
  toDate: string;
  customerPayments: {
    totalIdr: number;
    slices: PaymentSlice[];
  };
  marketExpenses: {
    totalIdr: number;
    slices: PaymentSlice[];
  };
}

interface DsChartsData {
  packageCompositionWeekly: {
    note: string;
    weeks: Array<{
      weekStart: string;
      weekLabel: string;
      totalPortions: number;
      packages: Array<{
        packageName: string;
        portions: number;
        sharePct: number;
      }>;
    }>;
  };
  dailyProductionLoad: {
    weekCount: number;
    busiestDay: string | null;
    lightestDay: string | null;
    byDay: Array<{
      day: string;
      totalPortions: number;
      avgPortions: number;
    }>;
    weeklySeries: Array<{
      weekStart: string;
      weekLabel: string;
      totalPortions: number;
      byDay: Record<string, number>;
    }>;
  };
  weeklyRetention: {
    weeks: Array<{
      weekStart: string;
      weekLabel: string;
      lanjut: number;
      baru: number;
      kembali: number;
      aktifTotal: number;
      jedaOff: number;
      belumLanjut: number;
    }>;
  };
  paymentContribution: {
    activePeriodDays: number;
    anchorDate: string;
    window7: PaymentWindow;
    window30: PaymentWindow;
  };
}

interface AnalyticsOverview {
  range: { from: string; to: string };
  packageMargins: Array<{
    packageName: string;
    boxesSold: number;
    revenueIdr: number;
    estMarginPct: number;
  }>;
  loyalCustomers: Array<{
    customerName: string;
    activeDays: number;
    totalBoxes: number;
  }>;
  ingredientPriceWatch: Array<{
    displayName: string;
    unit: string;
    lastUnitPriceIdr: number;
  }>;
  dsCharts?: DsChartsData;
}

const SLICE_COLORS = [
  '#22c55e',
  '#3b82f6',
  '#f59e0b',
  '#a855f7',
  '#ec4899',
  '#06b6d4',
  '#f97316',
  '#84cc16',
];

const DAY_CONFIG: Array<{ day: string; color: string }> = [
  { day: 'Senin', color: '#3b82f6' },
  { day: 'Selasa', color: '#ef4444' },
  { day: 'Rabu', color: '#84cc16' },
  { day: 'Kamis', color: '#a855f7' },
  { day: 'Jumat', color: '#06b6d4' },
  { day: 'Sabtu', color: '#f97316' },
];

const PACKAGE_COLOR_MAP: Record<string, string> = {
  'Nasi kotak': '#22c55e',
  'Paket Keluarga': '#f59e0b',
  'Paket Super Hemat': '#3b82f6',
};

const FALLBACK_PKG_COLORS = ['#22c55e', '#f59e0b', '#3b82f6', '#a855f7', '#06b6d4'];

function getPackageColor(packageName: string, index: number): string {
  const exact = PACKAGE_COLOR_MAP[packageName];
  if (exact) return exact;
  const lower = packageName.toLowerCase();
  if (lower.includes('nasi kotak')) return '#22c55e';
  if (lower.includes('keluarga')) return '#f59e0b';
  if (lower.includes('super hemat')) return '#3b82f6';
  return FALLBACK_PKG_COLORS[index % FALLBACK_PKG_COLORS.length];
}

export function AnalyticsPage() {
  const [from, setFrom] = useState('2026-01-01');
  const [to, setTo] = useState('2026-12-31');
  const [piePeriod, setPiePeriod] = useState<7 | 30>(30);
  const [pieCategory, setPieCategory] = useState<'income' | 'expense'>('income');

  const { data, isLoading } = useQuery({
    queryKey: ['analytics', 'overview', from, to, piePeriod],
    queryFn: () =>
      apiFetch<AnalyticsOverview>(
        `/api/v1/analytics/overview?from=${from}&to=${to}&periodDays=${piePeriod}`
      ),
  });

  const maxRev = Math.max(1, ...(data?.packageMargins.map((p) => p.revenueIdr) ?? [1]));

  // 1. Data Dinamis Pie Chart (Pemasukan vs Pengeluaran, 7 Hari vs 30 Hari)
  const paymentContribution = data?.dsCharts?.paymentContribution;
  const selectedWindow =
    piePeriod === 7 ? paymentContribution?.window7 : paymentContribution?.window30;
  const activePaymentGroup =
    pieCategory === 'income'
      ? selectedWindow?.customerPayments
      : selectedWindow?.marketExpenses;
  const activePieSlices = activePaymentGroup?.slices ?? [];
  const totalPieAmount = activePaymentGroup?.totalIdr ?? 0;

  const radius = 78;
  const circumference = 2 * Math.PI * radius;
  let cumulativePct = 0;

  // 2. Data Dinamis Multi-Line Beban Produksi
  const prodLoad = data?.dsCharts?.dailyProductionLoad;
  const weeklySeries = prodLoad?.weeklySeries ?? [];
  const byDaySummary = prodLoad?.byDay ?? [];
  const totalAllPortions = byDaySummary.reduce((acc, item) => acc + item.totalPortions, 0);

  const busiestInfo = byDaySummary.find((d) => d.day === prodLoad?.busiestDay);
  const lightestInfo = byDaySummary.find((d) => d.day === prodLoad?.lightestDay);

  const allDailyValues = weeklySeries.flatMap((week) =>
    DAY_CONFIG.map((cfg) => week.byDay[cfg.day] ?? 0)
  );
  const rawMaxDaily = Math.max(10, ...allDailyValues);
  const stepUnit = rawMaxDaily <= 50 ? 10 : rawMaxDaily <= 150 ? 25 : 50;
  const maxY = Math.ceil(rawMaxDaily / stepUnit) * stepUnit;
  const yTicks = Array.from({ length: 6 }, (_, idx) => Math.round((maxY / 5) * idx));

  const svgWidth = 560;
  const svgHeight = 235;
  const padLeft = 38;
  const padRight = 22;
  const padTop = 18;
  const padBottom = 34;

  const getX = (weekIdx: number) => {
    if (weeklySeries.length <= 1) {
      return padLeft + (svgWidth - padLeft - padRight) / 2;
    }
    return (
      padLeft +
      (weekIdx * (svgWidth - padLeft - padRight)) / Math.max(1, weeklySeries.length - 1)
    );
  };

  const getY = (val: number) =>
    svgHeight - padBottom - (val / Math.max(1, maxY)) * (svgHeight - padTop - padBottom);

  const xLabelStep = Math.max(1, Math.ceil(weeklySeries.length / 6));

  // 3. Data Dinamis 100% Stacked Bar Komposisi Paket
  const pkgComposition = data?.dsCharts?.packageCompositionWeekly;
  const compositionWeeks = pkgComposition?.weeks ?? [];
  const uniquePackageNames = Array.from(
    new Set(compositionWeeks.flatMap((w) => w.packages.map((p) => p.packageName)))
  );

  // 4. Data Dinamis Grafik Retensi & Pola OFF Mingguan
  const retentionWeeks = data?.dsCharts?.weeklyRetention?.weeks ?? [];
  const maxRetentionTotal = Math.max(
    1,
    ...retentionWeeks.map((w) => w.lanjut + w.baru + w.kembali + w.jedaOff + w.belumLanjut)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-widest uppercase text-[var(--accent-pandan)]">
            Data Science Insights · Axel & Jihan
          </p>
          <h1 className="page-headline mt-1 text-3xl">Analitik Margin, Produksi & Retensi</h1>
        </div>

        <div data-testid="analytics-controls" className="flex flex-wrap items-center gap-2.5">
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-3 py-2 text-xs font-semibold"
          />
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-3 py-2 text-xs font-semibold"
          />
          <ApiContractDialog contractKey="dsAnalytics" />
        </div>
      </div>

      {/* BARIS 1: PIE CHART PEMASUKAN/PENGELUARAN (7 HARI / 30 HARI) & MULTI-LINE BEBAN PRODUKSI */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 1. Pie Chart Kontribusi Pemasukan vs Pengeluaran */}
        <div className="tone-panel flex flex-col justify-between border border-[var(--divider-soft)] p-6 lg:col-span-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <PieChart className="h-5 w-5 shrink-0 text-[var(--accent-pandan)]" />
                <div>
                  <h2 className="font-serif text-xl font-bold">
                    {pieCategory === 'income' ? 'Kontribusi Pemasukan' : 'Kontribusi Pengeluaran'}
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {selectedWindow
                      ? `${piePeriod} Hari Terakhir (${selectedWindow.fromDate} s.d. ${selectedWindow.toDate})`
                      : piePeriod === 7
                        ? 'Proporsi Harian (7 Hari Terakhir)'
                        : 'Proporsi Mingguan (30 Hari Terakhir)'}
                  </p>
                </div>
              </div>

              {/* Tombol Filter 7 Hari dan 30 Hari */}
              <div
                role="group"
                aria-label="Filter Periode Hari"
                className="inline-flex rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-1)] p-1"
              >
                <button
                  type="button"
                  aria-pressed={piePeriod === 7}
                  onClick={() => setPiePeriod(7)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    piePeriod === 7
                      ? 'bg-[var(--accent-pandan)] text-[var(--accent-pandan-ink)] shadow-sm'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  7 Hari
                </button>
                <button
                  type="button"
                  aria-pressed={piePeriod === 30}
                  onClick={() => setPiePeriod(30)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    piePeriod === 30
                      ? 'bg-[var(--accent-pandan)] text-[var(--accent-pandan-ink)] shadow-sm'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  30 Hari
                </button>
              </div>
            </div>

            {/* Tab Pemilih Pemasukan vs Pengeluaran */}
            <div
              role="group"
              aria-label="Pilih Kategori Arus Kas"
              className="grid grid-cols-2 rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-1)] p-1"
            >
              <button
                type="button"
                aria-pressed={pieCategory === 'income'}
                onClick={() => setPieCategory('income')}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  pieCategory === 'income'
                    ? 'bg-[var(--accent-pandan)] text-[var(--accent-pandan-ink)] shadow-sm'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                Pemasukan Pelanggan
              </button>
              <button
                type="button"
                aria-pressed={pieCategory === 'expense'}
                onClick={() => setPieCategory('expense')}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  pieCategory === 'expense'
                    ? 'bg-[var(--accent-pandan)] text-[var(--accent-pandan-ink)] shadow-sm'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                Belanja Pasar
              </button>
            </div>
          </div>

          {isLoading ? (
            <div className="my-12 text-center text-xs text-[var(--ink-muted)]">
              Memuat proporsi {pieCategory === 'income' ? 'pemasukan' : 'pengeluaran'}...
            </div>
          ) : activePieSlices.length === 0 || totalPieAmount <= 0 ? (
            <div className="my-10 rounded-xl border border-dashed border-[var(--divider-soft)] p-6 text-center text-xs text-[var(--ink-muted)]">
              Belum ada data {pieCategory === 'income' ? 'pemasukan pelanggan' : 'belanja pasar'} pada
              jendela {piePeriod} hari terakhir.
            </div>
          ) : (
            <>
              {/* Pie Chart SVG */}
              <div className="my-3 flex flex-col items-center">
                <div className="relative flex h-52 w-52 items-center justify-center">
                  <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90">
                    <circle
                      cx="100"
                      cy="100"
                      r={radius}
                      fill="transparent"
                      stroke="var(--surface-step-1)"
                      strokeWidth="26"
                    />
                    {activePieSlices.map((slice, idx) => {
                      const sliceColor = SLICE_COLORS[idx % SLICE_COLORS.length];
                      const strokeDasharray = `${(slice.sharePct / 100) * circumference} ${circumference}`;
                      const strokeDashoffset = -((cumulativePct / 100) * circumference);
                      cumulativePct += slice.sharePct;

                      if (slice.sharePct <= 0) return null;
                      return (
                        <circle
                          key={`${slice.label}-${slice.dateRange}`}
                          cx="100"
                          cy="100"
                          r={radius}
                          fill="transparent"
                          stroke={sliceColor}
                          strokeWidth="26"
                          strokeDasharray={strokeDasharray}
                          strokeDashoffset={strokeDashoffset}
                        >
                          <title>
                            {slice.label}: {formatIdr(slice.amountIdr)} ({slice.sharePct.toFixed(1)}%)
                          </title>
                        </circle>
                      );
                    })}
                  </svg>
                  <div className="absolute text-center">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      Total {piePeriod}H
                    </span>
                    <span className="font-mono text-xs font-bold">{formatIdr(totalPieAmount)}</span>
                  </div>
                </div>
              </div>

              {/* Penjelasan warna di bawah Pie Chart */}
              <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {activePieSlices.map((slice, idx) => {
                  const sliceColor = SLICE_COLORS[idx % SLICE_COLORS.length];
                  return (
                    <div
                      key={`${slice.label}-${slice.dateRange}`}
                      title={`${slice.label}: ${formatIdr(slice.amountIdr)}`}
                      className="tone-band flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px]"
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: sliceColor }}
                        />
                        <span className="truncate font-bold">{slice.label}</span>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-[var(--ink-muted)]">
                        {slice.sharePct.toFixed(1)}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* 2. Multi-Line Chart Tren Beban Produksi per Hari */}
        <div className="tone-panel flex flex-col justify-between border border-[var(--divider-soft)] p-6 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-[var(--accent-spice)]" />
              <div>
                <h2 className="font-serif text-xl font-bold">Tren Beban Produksi per Hari</h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  Porsi harian (Senin – Sabtu) dalam {prodLoad?.weekCount ?? weeklySeries.length}{' '}
                  minggu pada rentang terpilih
                </p>
              </div>
            </div>
            <span className="rounded-full bg-[var(--surface-tint-emerald)] px-3 py-1 text-xs font-bold text-[var(--accent-pandan)]">
              Total: {totalAllPortions.toLocaleString('id-ID')} Porsi
            </span>
          </div>

          {/* Legend 6 Hari */}
          <div className="mb-2 flex flex-wrap items-center gap-3 text-xs font-semibold">
            {DAY_CONFIG.map((cfg) => {
              const dayStat = byDaySummary.find((d) => d.day === cfg.day);
              return (
                <span key={cfg.day} className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: cfg.color }}
                  />
                  {cfg.day}
                  {dayStat ? (
                    <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                      ({dayStat.totalPortions})
                    </span>
                  ) : null}
                </span>
              );
            })}
          </div>

          {isLoading ? (
            <div className="my-12 text-center text-xs text-[var(--ink-muted)]">
              Memuat data beban produksi...
            </div>
          ) : weeklySeries.length === 0 ? (
            <div className="my-10 rounded-xl border border-dashed border-[var(--divider-soft)] p-6 text-center text-xs text-[var(--ink-muted)]">
              Belum ada data produksi harian pada rentang tanggal {from} s.d. {to}.
            </div>
          ) : (
            <div className="my-auto w-full overflow-x-auto">
              <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full min-w-[440px]">
                {/* Grid Y Dinamis */}
                {yTicks.map((tick) => {
                  const y = getY(tick);
                  return (
                    <g key={tick}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={svgWidth - padRight}
                        y2={y}
                        stroke="var(--divider-soft)"
                        strokeDasharray={tick === 0 ? undefined : '3 3'}
                        strokeWidth="1"
                      />
                      <text
                        x={padLeft - 6}
                        y={y + 3}
                        textAnchor="end"
                        fill="var(--ink-muted)"
                        className="font-mono text-[9px]"
                      >
                        {tick}
                      </text>
                    </g>
                  );
                })}

                {/* 6 Garis Hari (Senin - Sabtu) */}
                {DAY_CONFIG.map((cfg) => {
                  const points = weeklySeries
                    .map((week, idx) => `${getX(idx)},${getY(week.byDay[cfg.day] ?? 0)}`)
                    .join(' ');
                  return (
                    <g key={cfg.day}>
                      {weeklySeries.length > 1 && (
                        <polyline
                          fill="none"
                          stroke={cfg.color}
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={points}
                        />
                      )}
                      {weeklySeries.map((week, idx) => {
                        const val = week.byDay[cfg.day] ?? 0;
                        return (
                          <circle
                            key={`${cfg.day}-${week.weekStart}`}
                            cx={getX(idx)}
                            cy={getY(val)}
                            r={weeklySeries.length === 1 ? '4.5' : '3'}
                            fill={cfg.color}
                          >
                            <title>
                              {cfg.day} ({week.weekLabel}): {val} porsi
                            </title>
                          </circle>
                        );
                      })}
                    </g>
                  );
                })}

                {/* Label Minggu Berbahasa Indonesia Sumbu X */}
                {weeklySeries.map((week, idx) => {
                  const showLabel =
                    weeklySeries.length <= 8 ||
                    idx % xLabelStep === 0 ||
                    idx === weeklySeries.length - 1;
                  if (!showLabel) return null;
                  return (
                    <text
                      key={week.weekStart}
                      x={getX(idx)}
                      y={svgHeight - 10}
                      textAnchor="middle"
                      fill="var(--ink-muted)"
                      className="text-[9px] font-semibold"
                    >
                      {week.weekLabel}
                    </text>
                  );
                })}
              </svg>
            </div>
          )}

          <p className="mt-2 text-[11px] text-[var(--ink-muted)]">
            {busiestInfo && lightestInfo
              ? `*Puncak beban produksi pada hari ${busiestInfo.day} (${busiestInfo.totalPortions.toLocaleString('id-ID')} porsi, rata-rata ${busiestInfo.avgPortions} porsi/minggu), sedangkan hari paling longgar adalah ${lightestInfo.day} (${lightestInfo.totalPortions.toLocaleString('id-ID')} porsi).`
              : '*Ringkasan hari terpadat dan terlonggar akan muncul otomatis saat data produksi tersedia.'}
          </p>
        </div>
      </section>

      {/* BARIS 2A: 100% STACKED BAR CHART VERTIKAL KOMPOSISI PAKET */}
      <section className="tone-panel border border-[var(--divider-soft)] p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-[var(--accent-pandan)]" />
            <div>
              <h2 className="font-serif text-xl font-bold">
                Tren Komposisi Paket (100% Stacked Bar)
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                {pkgComposition?.note ??
                  'Menunjukkan popularitas relatif per paket berdasarkan porsi terjual, bukan keuntungan.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
            {(uniquePackageNames.length > 0
              ? uniquePackageNames
              : ['Nasi kotak', 'Paket Keluarga', 'Paket Super Hemat']
            ).map((pkgName, idx) => (
              <span key={pkgName} className="flex items-center gap-1.5">
                <span
                  className="h-3 w-3 rounded-sm"
                  style={{ backgroundColor: getPackageColor(pkgName, idx) }}
                />
                {pkgName}
              </span>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="py-10 text-center text-xs text-[var(--ink-muted)]">
            Memuat tren komposisi paket...
          </div>
        ) : compositionWeeks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--divider-soft)] p-6 text-center text-xs text-[var(--ink-muted)]">
            Belum ada data komposisi paket pada rentang tanggal {from} s.d. {to}.
          </div>
        ) : (
          <div className="overflow-x-auto pt-3">
            <div className="flex min-w-max items-end justify-around gap-3 px-2">
              {compositionWeeks.map((week) => {
                const tooltipText = `${week.weekLabel} (${week.totalPortions} porsi): ${week.packages
                  .map((p) => `${p.packageName} ${p.sharePct}% (${p.portions})`)
                  .join(' | ')}`;

                return (
                  <div
                    key={week.weekStart}
                    className="flex min-w-[54px] flex-col items-center gap-1.5"
                  >
                    <div
                      title={tooltipText}
                      className="flex h-44 w-9 flex-col-reverse overflow-hidden rounded-lg border border-[var(--divider-soft)] bg-[var(--surface-step-1)]"
                    >
                      {week.packages.map((pkg) => {
                        const colorIdx = uniquePackageNames.indexOf(pkg.packageName);
                        return (
                          <div
                            key={pkg.packageName}
                            style={{
                              height: `${pkg.sharePct}%`,
                              backgroundColor: getPackageColor(
                                pkg.packageName,
                                colorIdx >= 0 ? colorIdx : 0
                              ),
                            }}
                            className="w-full transition-all"
                          />
                        );
                      })}
                    </div>
                    <span className="text-center text-[10px] font-bold text-[var(--ink-muted)]">
                      {week.weekLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* BARIS 2B: STACKED BAR RETENSI & POLA OFF MINGGUAN (GRAFIK KE-4 DS) */}
      <section className="tone-panel border border-[var(--divider-soft)] p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[var(--accent-pandan)]" />
            <div>
              <h2 className="font-serif text-xl font-bold">
                Retensi Pelanggan & Pola OFF Mingguan
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Status kelanjutan pelanggan tiap minggu: Lanjut, Baru, Kembali, Jeda OFF, dan Belum
                Lanjut.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[#22c55e]" /> Lanjut
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[#3b82f6]" /> Baru
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[#06b6d4]" /> Kembali
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[#f59e0b]" /> Jeda OFF
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[#ef4444]" /> Belum Lanjut
            </span>
          </div>
        </div>

        {isLoading ? (
          <div className="py-10 text-center text-xs text-[var(--ink-muted)]">
            Memuat data retensi mingguan...
          </div>
        ) : retentionWeeks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--divider-soft)] p-6 text-center text-xs text-[var(--ink-muted)]">
            Belum ada data retensi pelanggan pada rentang tanggal {from} s.d. {to}.
          </div>
        ) : (
          <div className="overflow-x-auto pt-3">
            <div className="flex min-w-max items-end justify-around gap-3 px-2">
              {retentionWeeks.map((week) => {
                const totalRow =
                  week.lanjut + week.baru + week.kembali + week.jedaOff + week.belumLanjut;
                const barHeightPct = Math.round((totalRow / maxRetentionTotal) * 100);
                const segments = [
                  { label: 'Lanjut', val: week.lanjut, color: '#22c55e' },
                  { label: 'Baru', val: week.baru, color: '#3b82f6' },
                  { label: 'Kembali', val: week.kembali, color: '#06b6d4' },
                  { label: 'Jeda OFF', val: week.jedaOff, color: '#f59e0b' },
                  { label: 'Belum Lanjut', val: week.belumLanjut, color: '#ef4444' },
                ];

                const tooltipText = `${week.weekLabel} (Aktif: ${week.aktifTotal}): Lanjut ${week.lanjut} | Baru ${week.baru} | Kembali ${week.kembali} | Jeda OFF ${week.jedaOff} | Belum Lanjut ${week.belumLanjut}`;

                return (
                  <div
                    key={week.weekStart}
                    className="flex min-w-[58px] flex-col items-center gap-1.5"
                  >
                    <span className="font-mono text-[10px] font-bold text-[var(--ink-muted)]">
                      {week.aktifTotal} aktif
                    </span>
                    <div className="flex h-44 w-9 items-end">
                      <div
                        title={tooltipText}
                        style={{ height: `${Math.max(12, barHeightPct)}%` }}
                        className="flex w-full flex-col-reverse overflow-hidden rounded-lg border border-[var(--divider-soft)] bg-[var(--surface-step-1)]"
                      >
                        {segments.map((seg) =>
                          seg.val > 0 ? (
                            <div
                              key={seg.label}
                              style={{
                                height: `${(seg.val / Math.max(1, totalRow)) * 100}%`,
                                backgroundColor: seg.color,
                              }}
                              className="w-full transition-all"
                            />
                          ) : null
                        )}
                      </div>
                    </div>
                    <span className="text-center text-[10px] font-bold text-[var(--ink-muted)]">
                      {week.weekLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* BARIS 3: KARTU BAWAAN BACKEND (MARGIN PAKET & PELANGGAN TERATAS) */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div
          data-testid="analytics-margin-card"
          className="tone-panel border border-[var(--divider-soft)] p-6 lg:col-span-7"
        >
          <div className="mb-4 flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-[var(--accent-pandan)]" />
            <h2 className="font-serif text-xl font-bold">Margin & Omset per Paket Aktual</h2>
          </div>

          <div className="space-y-4">
            {(data?.packageMargins ?? []).map((pkg) => {
              const widthPct = Math.round((pkg.revenueIdr / maxRev) * 100);
              return (
                <div key={pkg.packageName} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold">{pkg.packageName}</span>
                    <span className="font-mono text-xs">
                      {pkg.boxesSold} box | {formatIdr(pkg.revenueIdr)} | Margin ~{pkg.estMarginPct}%
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--surface-step-1)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent-pandan)]"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="tone-panel border border-[var(--divider-soft)] p-6 lg:col-span-5">
          <div className="mb-4 flex items-center gap-2">
            <Users className="h-5 w-5 text-[var(--accent-spice)]" />
            <h2 className="font-serif text-xl font-bold">Pelanggan Langganan Teratas</h2>
          </div>

          {(data?.loyalCustomers ?? []).length === 0 ? (
            <p className="text-xs text-[var(--ink-muted)]">
              Belum ada transaksi pada rentang tanggal ini.
            </p>
          ) : (
            <div className="space-y-2.5">
              {(data?.loyalCustomers ?? []).map((cust) => (
                <div
                  key={cust.customerName}
                  className="tone-band flex items-center justify-between px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-bold">{cust.customerName}</p>
                    <p className="text-[var(--ink-muted)]">{cust.activeDays} hari aktif (non-OFF)</p>
                  </div>
                  <span className="rounded-full bg-[var(--surface-tint-emerald)] px-2.5 py-1 font-bold text-[var(--accent-pandan)]">
                    {cust.totalBoxes} box
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="tone-panel border border-[var(--divider-soft)] p-6">
        <div className="mb-4 flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-[var(--accent-pandan)]" />
          <h2 className="font-serif text-xl font-bold">Pemantauan Harga Bahan Pasar Terakhir</h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
          {(data?.ingredientPriceWatch ?? []).map((ing) => (
            <div
              key={ing.displayName}
              className="tone-band flex items-center justify-between p-4 text-sm"
            >
              <span className="font-semibold">{ing.displayName}</span>
              <span className="font-mono text-xs font-bold text-[var(--accent-spice)]">
                {formatIdr(ing.lastUnitPriceIdr)}/{ing.unit}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}