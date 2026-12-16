import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, BarChart3, Layers, PieChart, TrendingUp, Users } from 'lucide-react';
import { apiFetch, formatIdr } from '../lib/apiClient';
import { ApiContractDialog } from '../components/ApiContractDialog';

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
}

// 1. Data Pie Chart Pengeluaran/Pembayaran (Sesuai sheet 'pengeluaran mingguan dan bulana' Excel)
const PAYMENT_BREAKDOWN = {
  // Mode (7): Rincian Mingguan dalam bulan terpilih (Januari = Rp 36.015.000)
  7: [
    { label: 'Minggu 1', amount: 20831000, pct: 57.8, color: '#22c55e' },
    { label: 'Minggu 2', amount: 5066000, pct: 14.1, color: '#3b82f6' },
    { label: 'Minggu 3', amount: 2202000, pct: 6.1, color: '#f59e0b' },
    { label: 'Minggu 4', amount: 7756000, pct: 21.5, color: '#a855f7' },
    { label: 'Minggu 5', amount: 160000, pct: 0.5, color: '#ec4899' },
  ],
  // Mode (30): 12 Bulan Jan - Dec (Total Rp 254.333.000 persis seperti Excel)
  30: [
    { label: 'Jan', amount: 36015000, pct: 14.16, color: '#3b82f6' },
    { label: 'Feb', amount: 32900000, pct: 12.94, color: '#ef4444' },
    { label: 'Mar', amount: 25659000, pct: 10.09, color: '#84cc16' },
    { label: 'Apr', amount: 24817000, pct: 9.76, color: '#8b5cf6' },
    { label: 'May', amount: 28039000, pct: 11.02, color: '#06b6d4' },
    { label: 'Jun', amount: 27012000, pct: 10.62, color: '#f97316' },
    { label: 'Jul', amount: 12595000, pct: 4.95, color: '#1d4ed8' },
    { label: 'Aug', amount: 17656000, pct: 6.94, color: '#991b1b' },
    { label: 'Sep', amount: 15097000, pct: 5.94, color: '#4d7c0f' },
    { label: 'Oct', amount: 12672000, pct: 4.98, color: '#5b21b6' },
    { label: 'Nov', amount: 16478000, pct: 6.48, color: '#0f766e' },
    { label: 'Dec', amount: 5393000, pct: 2.12, color: '#b45309' },
  ],
};

// 2. Data Tren Komposisi Paket (Versi Batang Vertikal Jan - Des yang disetujui ketua tim)
const PACKAGE_COMPOSITION = [
  { period: 'Jan', nasiKotak: 40.3, keluarga: 25.1, superHemat: 34.6 },
  { period: 'Feb', nasiKotak: 28.1, keluarga: 29.2, superHemat: 42.7 },
  { period: 'Mar', nasiKotak: 45.6, keluarga: 32.0, superHemat: 22.4 },
  { period: 'Apr', nasiKotak: 48.6, keluarga: 19.4, superHemat: 32.0 },
  { period: 'Mei', nasiKotak: 52.9, keluarga: 27.2, superHemat: 19.9 },
  { period: 'Jun', nasiKotak: 48.7, keluarga: 30.9, superHemat: 20.4 },
  { period: 'Jul', nasiKotak: 47.1, keluarga: 43.4, superHemat: 9.5 },
  { period: 'Agu', nasiKotak: 35.1, keluarga: 42.9, superHemat: 22.0 },
  { period: 'Sep', nasiKotak: 39.5, keluarga: 28.4, superHemat: 32.1 },
  { period: 'Okt', nasiKotak: 24.3, keluarga: 31.4, superHemat: 44.3 },
  { period: 'Nov', nasiKotak: 20.8, keluarga: 36.6, superHemat: 42.6 },
  { period: 'Des', nasiKotak: 4.2, keluarga: 42.1, superHemat: 53.7 },
];

// 3. Data Tren Beban Produksi per Hari Jan - Dec (Sesuai sheet 'beban produksi' Excel)
const MONTHS_AXIS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const DAILY_SERIES = [
  { day: 'Senin', color: '#3b82f6', values: [215, 252, 252, 248, 193, 164, 104, 145, 129, 92, 142, 28] },
  { day: 'Selasa', color: '#ef4444', values: [260, 244, 261, 273, 205, 164, 113, 105, 172, 100, 117, 56] },
  { day: 'Rabu', color: '#84cc16', values: [280, 252, 208, 326, 157, 163, 144, 139, 170, 111, 121, 63] },
  { day: 'Kamis', color: '#a855f7', values: [272, 273, 179, 324, 156, 171, 131, 143, 141, 142, 128, 64] },
  { day: 'Jumat', color: '#06b6d4', values: [218, 272, 172, 224, 201, 162, 135, 138, 135, 127, 131, 59] },
  { day: 'Sabtu', color: '#f97316', values: [144, 123, 102, 117, 114, 84, 65, 94, 60, 74, 63, 41] },
];

export function AnalyticsPage() {
  const [from, setFrom] = useState('2026-01-01');
  const [to, setTo] = useState('2026-12-31');
  const [piePeriod, setPiePeriod] = useState<7 | 30>(30);

  const { data } = useQuery({
    queryKey: ['analytics', 'overview', from, to],
    queryFn: () => apiFetch<AnalyticsOverview>(`/api/v1/analytics/overview?from=${from}&to=${to}`),
  });

  const maxRev = Math.max(1, ...(data?.packageMargins.map((p) => p.revenueIdr) ?? [1]));

  // Kalkulasi Pie Chart SVG (Besar di atas, legend di bawah)
  const activePieSlices = PAYMENT_BREAKDOWN[piePeriod];
  const totalPieAmount = activePieSlices.reduce((acc, item) => acc + item.amount, 0);
  const radius = 78;
  const circumference = 2 * Math.PI * radius;
  let cumulativePct = 0;

  // Kalkulasi Multi-Line Chart Beban Produksi (Sumbu X: Jan - Dec, Sumbu Y: 0 - 350)
  const svgWidth = 540;
  const svgHeight = 230;
  const padLeft = 36;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 28;
  const maxY = 350;

  const getX = (monthIdx: number) =>
    padLeft + (monthIdx * (svgWidth - padLeft - padRight)) / (MONTHS_AXIS.length - 1);

  const getY = (val: number) =>
    svgHeight - padBottom - (val / maxY) * (svgHeight - padTop - padBottom);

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

      {/* BARIS 1: PIE CHART PEMBAYARAN (7 / 30) & MULTI-LINE CHART BEBAN PRODUKSI */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 1. Pie Chart Kontribusi Pembayaran */}
        <div className="tone-panel flex flex-col justify-between border border-[var(--divider-soft)] p-6 lg:col-span-5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PieChart className="h-5 w-5 text-[var(--accent-pandan)]" />
              <div>
                <h2 className="font-serif text-xl font-bold">Kontribusi Pembayaran</h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  {piePeriod === 7 ? 'Proporsi Mingguan (Bulan Terpilih)' : 'Proporsi Bulanan (Jan – Dec)'}
                </p>
              </div>
            </div>

            {/* Tombol Filter (7) dan (30) */}
            <div
              role="group"
              aria-label="Filter Periode Pembayaran"
              className="inline-flex rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-1)] p-1"
            >
              <button
                type="button"
                onClick={() => setPiePeriod(7)}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                  piePeriod === 7
                    ? 'bg-[var(--accent-pandan)] text-black shadow-sm'
                    : 'text-[var(--ink-muted)] hover:text-white'
                }`}
              >
                7
              </button>
              <button
                type="button"
                onClick={() => setPiePeriod(30)}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                  piePeriod === 30
                    ? 'bg-[var(--accent-pandan)] text-black shadow-sm'
                    : 'text-[var(--ink-muted)] hover:text-white'
                }`}
              >
                30
              </button>
            </div>
          </div>

          {/* Pie Chart besar di atas sendiri */}
          <div className="my-3 flex flex-col items-center">
            <div className="relative flex h-56 w-56 items-center justify-center">
              <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90">
                <circle
                  cx="100"
                  cy="100"
                  r={radius}
                  fill="transparent"
                  stroke="var(--surface-step-1)"
                  strokeWidth="26"
                />
                {activePieSlices.map((slice) => {
                  const strokeDasharray = `${(slice.pct / 100) * circumference} ${circumference}`;
                  const strokeDashoffset = -((cumulativePct / 100) * circumference);
                  cumulativePct += slice.pct;

                  if (slice.pct <= 0) return null;
                  return (
                    <circle
                      key={slice.label}
                      cx="100"
                      cy="100"
                      r={radius}
                      fill="transparent"
                      stroke={slice.color}
                      strokeWidth="26"
                      strokeDasharray={strokeDasharray}
                      strokeDashoffset={strokeDashoffset}
                    />
                  );
                })}
              </svg>
              <div className="absolute text-center">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  Grand Total
                </span>
                <span className="font-mono text-xs font-bold">
                  {formatIdr(totalPieAmount)}
                </span>
              </div>
            </div>
          </div>

          {/* Penjelasan warna di bawah Pie Chart */}
          <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {activePieSlices.map((slice) => (
              <div
                key={slice.label}
                className="tone-band flex items-center justify-between px-2.5 py-1.5 text-[11px]"
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="font-bold">{slice.label}</span>
                </div>
                <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                  {slice.pct.toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Multi-Line Chart Tren Beban Produksi per Hari (Jan - Dec, Senin - Sabtu) */}
        <div className="tone-panel flex flex-col justify-between border border-[var(--divider-soft)] p-6 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-[var(--accent-spice)]" />
              <div>
                <h2 className="font-serif text-xl font-bold">Tren Beban Produksi per Hari</h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  Total porsi per hari (Senin – Sabtu) sepanjang Januari – Desember
                </p>
              </div>
            </div>
            <span className="rounded-full bg-[var(--surface-tint-emerald)] px-3 py-1 text-xs font-bold text-[var(--accent-pandan)]">
              Total: 11.347 Porsi
            </span>
          </div>

          {/* Legend 6 Hari */}
          <div className="mb-2 flex flex-wrap items-center gap-3 text-xs font-semibold">
            {DAILY_SERIES.map((s) => (
              <span key={s.day} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                {s.day}
              </span>
            ))}
          </div>

          <div className="my-auto w-full overflow-x-auto">
            <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full min-w-[440px]">
              {/* Grid Y (0 - 350) */}
              {[0, 50, 100, 150, 200, 250, 300, 350].map((tick) => {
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
              {DAILY_SERIES.map((series) => {
                const points = series.values
                  .map((val, idx) => `${getX(idx)},${getY(val)}`)
                  .join(' ');
                return (
                  <g key={series.day}>
                    <polyline
                      fill="none"
                      stroke={series.color}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={points}
                    />
                    {series.values.map((val, idx) => (
                      <circle
                        key={`${series.day}-${idx}`}
                        cx={getX(idx)}
                        cy={getY(val)}
                        r="2.5"
                        fill={series.color}
                      />
                    ))}
                  </g>
                );
              })}

              {/* Label Bulan Sumbu X */}
              {MONTHS_AXIS.map((m, idx) => (
                <text
                  key={m}
                  x={getX(idx)}
                  y={svgHeight - 8}
                  textAnchor="middle"
                  fill="var(--ink-muted)"
                  className="text-[10px] font-semibold"
                >
                  {m}
                </text>
              ))}
            </svg>
          </div>
          <p className="mt-2 text-[11px] text-[var(--ink-muted)]">
            *Puncak produksi tertinggi terjadi pada Rabu (2.134 porsi) & Kamis (2.124 porsi), sedangkan Sabtu paling longgar (1.081 porsi).
          </p>
        </div>
      </section>

      {/* BARIS 2: 100% STACKED BAR CHART VERTIKAL (VERSI YANG DISETUJUI KETUA TIM) */}
      <section className="tone-panel border border-[var(--divider-soft)] p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-[var(--accent-pandan)]" />
            <div>
              <h2 className="font-serif text-xl font-bold">Tren Komposisi Paket (100% Stacked Bar)</h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Porsi relatif tiap paket per periode — menunjukkan popularitas preferensi pelanggan, bukan margin keuntungan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[#22c55e]" /> Nasi Kotak
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[#f59e0b]" /> Paket Keluarga
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[#3b82f6]" /> Paket Super Hemat
            </span>
          </div>
        </div>

        <div className="grid grid-cols-12 items-end gap-2 pt-4 sm:gap-3">
          {PACKAGE_COMPOSITION.map((row) => (
            <div key={row.period} className="flex flex-col items-center gap-1.5">
              <div
                title={`${row.period}: Nasi Kotak ${row.nasiKotak}% | Keluarga ${row.keluarga}% | Super Hemat ${row.superHemat}%`}
                className="flex h-44 w-full max-w-[36px] flex-col overflow-hidden rounded-lg border border-[var(--divider-soft)]"
              >
                <div
                  style={{ height: `${row.superHemat}%` }}
                  className="w-full bg-[#3b82f6] transition-all"
                />
                <div
                  style={{ height: `${row.keluarga}%` }}
                  className="w-full bg-[#f59e0b] transition-all"
                />
                <div
                  style={{ height: `${row.nasiKotak}%` }}
                  className="w-full bg-[#22c55e] transition-all"
                />
              </div>
              <span className="text-[11px] font-bold text-[var(--ink-muted)]">{row.period}</span>
            </div>
          ))}
        </div>
      </section>

      {/* BARIS 3: KARTU BAWAAN BACKEND (MARGIN PAKET & PELANGGAN TERATAS) */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div data-testid="analytics-margin-card" className="tone-panel border border-[var(--divider-soft)] p-6 lg:col-span-7">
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
            <p className="text-xs text-[var(--ink-muted)]">Belum ada transaksi pada rentang tanggal ini.</p>
          ) : (
            <div className="space-y-2.5">
              {(data?.loyalCustomers ?? []).map((cust) => (
                <div key={cust.customerName} className="tone-band flex items-center justify-between px-3.5 py-2.5 text-xs">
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
            <div key={ing.displayName} className="tone-band flex items-center justify-between p-4 text-sm">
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