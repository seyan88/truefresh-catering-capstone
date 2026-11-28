import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Clock, Flame, MessageSquareText } from 'lucide-react';
import type { OrderDTO } from '@truefresh/shared';
import { apiFetch, formatIdr, todayIsoWitaClient } from '../lib/apiClient';
import { useWaPullSandboxStore } from '../stores/useWaPullSandboxStore';

interface FinanceSummaryDTO {
  totalIncomeIdr: number;
  totalExpenseIdr: number;
  netMarginIdr: number;
}

export function OverviewPage() {
  const today = todayIsoWitaClient();
  const { isPulled, pulledOrders } = useWaPullSandboxStore();

  const { data: baselineOrders = [] } = useQuery({
    queryKey: ['orders'],
    queryFn: () => apiFetch<OrderDTO[]>('/api/v1/orders'),
  });

  const { data: finance } = useQuery({
    queryKey: ['finance', 'summary'],
    queryFn: () => apiFetch<FinanceSummaryDTO>('/api/v1/finance/summary'),
  });

  const { data: reviewSummary } = useQuery({
    queryKey: ['reviews', 'summary'],
    queryFn: () => apiFetch<{ byStatus: Record<string, number> }>('/api/v1/reviews/summary'),
  });

  const allOrders = isPulled ? [...pulledOrders, ...baselineOrders] : baselineOrders;
  const draftCount = allOrders.filter((o) => o.status === 'DRAFT_PENDING_REVIEW').length;
  const confirmedOrders = allOrders.filter((o) => o.status === 'CONFIRMED');
  const todayBoxes = confirmedOrders.reduce(
    (sum, o) => sum + o.items.reduce((s, it) => s + it.quantity, 0),
    0,
  );
  const sandboxIncome = isPulled
    ? pulledOrders.filter((o) => o.status === 'CONFIRMED').reduce((s, o) => s + o.totalIdr, 0)
    : 0;

  return (
    <div className="space-y-6">
      {/* Asymmetric Editorial Command Hero (Taste-Skill: No generic 4-card uniform grid) */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="tone-panel flex flex-col justify-between p-6 lg:col-span-7">
          <div className="space-y-3">
            <p className="text-xs font-bold tracking-widest uppercase text-[var(--accent-pandan)]">
              Kendali Harian · {today} WITA
            </p>
            <h1 className="page-headline text-3xl sm:text-4xl">
              Rekap Dapur &amp; Kas Hari Ini
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-[var(--ink-muted)]">
              Pantau draf pesanan dari WhatsApp, pastikan seluruh box tersinkron ke jadwal masak &amp; stiker thermal 70x50mm, serta jaga margin bersih harian.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              to="/orders"
              data-testid="btn-overview-go-orders"
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-pandan)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-pandan-ink)] transition hover:opacity-95"
            >
              <MessageSquareText className="h-4 w-4" />
              <span>Buka Antrean Pesanan</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/thermal-studio"
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--surface-step-1)] px-4 py-2.5 text-sm font-semibold text-[var(--ink-primary)]"
            >
              <span>Studio Cetak 70x50mm</span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5">
          <div className="tone-band flex flex-col justify-between p-5">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[var(--surface-tint-spice)] px-3 py-1 text-xs font-bold text-[var(--accent-spice)]">
              <Clock className="h-3.5 w-3.5" />
              Belum Disetujui
            </span>
            <div className="mt-4">
              <p className="font-serif text-4xl font-bold">{draftCount}</p>
              <p className="text-xs text-[var(--ink-muted)]">
                {isPulled ? 'Termasuk tarikan WA dummy hari ini' : 'Klik Tarik Data Chat WA di menu Order'}
              </p>
            </div>
          </div>

          <div className="tone-band flex flex-col justify-between p-5">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[var(--surface-tint-emerald)] px-3 py-1 text-xs font-bold text-[var(--accent-pandan)]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Box Terjadwal Aktif
            </span>
            <div className="mt-4">
              <p className="font-serif text-4xl font-bold">{todayBoxes}</p>
              <p className="text-xs text-[var(--ink-muted)]">Porsi terkonfirmasi siap produksi</p>
            </div>
          </div>

          <div className="tone-panel border border-[var(--divider-soft)] p-5 sm:col-span-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                Proyeksi Laba Bersih Berjalan
              </span>
              <Flame className="h-4 w-4 text-[var(--accent-spice)]" />
            </div>
            <p className="mt-2 font-serif text-3xl font-bold text-[var(--accent-pandan)]">
              {formatIdr((finance?.netMarginIdr ?? 0) + sandboxIncome)}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Pemasukan {formatIdr((finance?.totalIncomeIdr ?? 0) + sandboxIncome)} · Pengeluaran{' '}
              {formatIdr(finance?.totalExpenseIdr ?? 0)}
            </p>
          </div>
        </div>
      </section>

      {/* Antrean Prioritas + Status Kolaborasi Review Tim */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="tone-panel p-6 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold">Antrean Pesanan Aktif</h2>
            <Link to="/orders" className="text-xs font-semibold text-[var(--accent-pandan)] underline">
              Kelola Semua &rarr;
            </Link>
          </div>
          <div className="space-y-3">
            {allOrders.slice(0, 5).map((ord) => (
              <div
                key={ord.id}
                className="tone-band flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{ord.customerName}</span>
                    {ord.isSandbox && (
                      <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800 dark:text-amber-200">
                        WA Dummy
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {ord.items.map((it) => `${it.quantity}x ${it.packageName}`).join(' + ')} · Sesi {ord.deliverySlot}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-semibold">{formatIdr(ord.totalIdr)}</span>
                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                      ord.status === 'CONFIRMED'
                        ? 'bg-[var(--surface-tint-emerald)] text-[var(--accent-pandan)]'
                        : 'bg-[var(--surface-tint-spice)] text-[var(--accent-spice)]'
                    }`}
                  >
                    {ord.status === 'CONFIRMED' ? 'Sudah Disetujui' : 'Belum Disetujui'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="tone-band flex flex-col justify-between border-2 border-amber-500/45 p-6 lg:col-span-4">
          <div className="space-y-3">
            <span className="inline-block rounded bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold tracking-widest uppercase text-[#161c26]">
              Alat Internal Tim (Bukan Fitur Web)
            </span>
            <h2 className="font-serif text-xl font-bold">Papan Revisi Before / After</h2>
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
              Sulastian, Vani, Axel, Jihan, Widzar, Ilyasa, dan Owner dapat mengomentari halaman mana pun lewat tombol mengambang di pojok kanan bawah.
            </p>
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between rounded-xl bg-[var(--surface-step-2)] px-4 py-2.5 text-xs">
                <span className="font-semibold text-[var(--accent-spice)]">Tiket Baru &amp; Diproses</span>
                <span className="font-serif text-xl font-bold">
                  {(reviewSummary?.byStatus?.BARU ?? 0) + (reviewSummary?.byStatus?.DIPROSES ?? 0)}
                </span>
              </div>
              <div className="flex items-center justify-between px-1 text-xs text-[var(--ink-muted)]">
                <span>Tiket Selesai Dikerjakan</span>
                <span className="font-mono font-bold text-[var(--accent-pandan)]">
                  {reviewSummary?.byStatus?.SELESAI ?? 0} selesai
                </span>
              </div>
            </div>
          </div>
          <Link
            to="/review-hub"
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--surface-step-2)] px-4 py-2.5 text-xs font-bold hover:bg-[var(--surface-tint-emerald)]"
          >
            <span>Buka /review-hub</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
}
