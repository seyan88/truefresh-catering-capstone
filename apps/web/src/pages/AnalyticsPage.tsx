import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, TrendingUp, Users } from 'lucide-react';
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

export function AnalyticsPage() {
  const [from, setFrom] = useState('2026-01-01');
  const [to, setTo] = useState('2026-12-31');

  const { data } = useQuery({
    queryKey: ['analytics', 'overview', from, to],
    queryFn: () => apiFetch<AnalyticsOverview>(`/api/v1/analytics/overview?from=${from}&to=${to}`),
  });

  const maxRev = Math.max(1, ...(data?.packageMargins.map((p) => p.revenueIdr) ?? [1]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-widest uppercase text-[var(--accent-pandan)]">
            Data Science Insights · Axel &amp; Jihan
          </p>
          <h1 className="page-headline mt-1 text-3xl">Analitik Margin &amp; Retensi</h1>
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

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div data-testid="analytics-margin-card" className="tone-panel border border-[var(--divider-soft)] p-6 lg:col-span-7">
          <div className="mb-4 flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-[var(--accent-pandan)]" />
            <h2 className="font-serif text-xl font-bold">Margin &amp; Omset per Paket Aktual</h2>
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
