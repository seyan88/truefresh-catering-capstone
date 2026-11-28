import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ChefHat, ShieldCheck } from 'lucide-react';
import { DELIVERY_SLOTS, type DeliverySlot, type KitchenPrepResponse } from '@truefresh/shared';
import { apiFetch, todayIsoWitaClient } from '../lib/apiClient';
import { useWaPullSandboxStore } from '../stores/useWaPullSandboxStore';

export function KitchenPage() {
  const [date, setDate] = useState(todayIsoWitaClient());
  const [slot, setSlot] = useState<DeliverySlot>('PAGI');
  const { isPulled, pulledOrders } = useWaPullSandboxStore();

  const { data, isLoading } = useQuery({
    queryKey: ['kitchen', 'prep', date, slot],
    queryFn: () => apiFetch<KitchenPrepResponse>(`/api/v1/kitchen/prep?date=${date}&slot=${slot}`),
  });

  // Gabungkan porsi sandbox yang Sudah Disetujui (CONFIRMED) dan aktif (non-OFF) — 100% BEBAS ANGKA RUPIAH
  const sandboxActiveOrders = isPulled
    ? pulledOrders.filter(
        (o) => o.status === 'CONFIRMED' && o.deliveryDate === date && o.deliverySlot === slot,
      )
    : [];

  const breakdownMap = new Map<string, number>();
  for (const row of data?.packageBreakdown ?? []) {
    breakdownMap.set(row.packageName, row.totalBoxes);
  }
  for (const ord of sandboxActiveOrders) {
    for (const it of ord.items) {
      const off = it.scheduleDays[0]?.isOff ?? false;
      if (!off) {
        breakdownMap.set(it.packageName, (breakdownMap.get(it.packageName) ?? 0) + it.quantity);
      }
    }
  }

  const combinedBreakdown = Array.from(breakdownMap.entries()).map(([packageName, totalBoxes]) => ({
    packageName,
    totalBoxes,
  }));
  const totalBoxes = combinedBreakdown.reduce((s, r) => s + r.totalBoxes, 0);
  const capacityLimit = data?.capacityLimit ?? 40;
  const capacityPct = Math.min(100, Math.round((totalBoxes / capacityLimit) * 100));

  const sandboxNotes = sandboxActiveOrders.flatMap((ord) =>
    ord.items
      .filter((it) => ord.permanentDietaryNote || ord.specialNotes || it.scheduleDays[0]?.daySpecialNote)
      .map((it) => ({
        orderId: ord.id,
        customerName: ord.customerName,
        packageName: it.packageName,
        quantity: it.quantity,
        permanentDietaryNote: ord.permanentDietaryNote,
        daySpecialNote: it.scheduleDays[0]?.daySpecialNote ?? '',
        generalNote: ord.specialNotes,
      })),
  );

  const allNotes = [...sandboxNotes, ...(data?.specialNotesQueue ?? [])];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold tracking-widest uppercase text-[var(--accent-pandan)]">
            <ShieldCheck className="h-4 w-4" />
            Layar Produksi Dapur · Tanpa Data Finansial
          </p>
          <h1 className="page-headline mt-1 text-3xl">Prep List &amp; Kuota Kompor</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-3 py-2 text-xs font-semibold"
          />
          <div data-testid="kitchen-slot-switcher" className="inline-flex rounded-xl bg-[var(--surface-step-1)] p-1 text-xs font-bold">
            {DELIVERY_SLOTS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSlot(s)}
                className={`rounded-lg px-3 py-1.5 transition ${
                  slot === s ? 'bg-[var(--accent-pandan)] text-[var(--accent-pandan-ink)]' : 'text-[var(--ink-muted)]'
                }`}
              >
                Sesi {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Progress Bar Kapasitas Kompor */}
      <section data-testid="kitchen-capacity-card" className="tone-panel border border-[var(--divider-soft)] p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ChefHat className="h-5 w-5 text-[var(--accent-pandan)]" />
            <span className="font-serif text-xl font-bold">
              {totalBoxes} / {capacityLimit} Box (Sesi {slot} WITA)
            </span>
          </div>
          {totalBoxes > capacityLimit && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-tint-spice)] px-3 py-1 text-xs font-bold text-[var(--accent-spice)]">
              <AlertTriangle className="h-3.5 w-3.5" />
              Melebihi Kapasitas Kompor!
            </span>
          )}
        </div>
        <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[var(--surface-step-1)]">
          <div
            className="h-full rounded-full bg-[var(--accent-pandan)] transition-all"
            style={{ width: `${capacityPct}%` }}
          />
        </div>
      </section>

      {/* Agregasi Porsi Per Paket Aktual */}
      {isLoading ? (
        <p className="text-sm text-[var(--ink-muted)]">Memuat jadwal masak...</p>
      ) : totalBoxes === 0 ? (
        <div className="tone-band p-8 text-center text-sm text-[var(--ink-muted)]">
          Belum ada jadwal masak aktif pada tanggal {date} sesi {slot} (hari OFF otomatis dikecualikan).
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {combinedBreakdown.map((row) => (
            <div key={row.packageName} className="tone-panel border border-[var(--divider-soft)] p-6">
              <p className="text-xs font-bold tracking-wider uppercase text-[var(--ink-muted)]">
                Varian Paket
              </p>
              <h2 className="mt-1 font-serif text-2xl font-bold">{row.packageName}</h2>
              <p className="mt-4 font-serif text-5xl font-bold text-[var(--accent-pandan)]">
                {row.totalBoxes}
                <span className="ml-2 font-sans text-sm font-semibold text-[var(--ink-muted)]">box</span>
              </p>
            </div>
          ))}
        </section>
      )}

      {/* Sorotan Request Khusus 2-Lapis */}
      <section className="tone-panel border border-[var(--divider-soft)] p-6">
        <h2 className="font-serif text-xl font-bold">
          Sorotan Request Khusus &amp; Alergi ({allNotes.length})
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {allNotes.map((n, i) => (
            <div key={`${n.orderId}-${i}`} className="tone-band space-y-1.5 border-l-4 border-[var(--accent-spice)] p-4">
              <div className="flex items-center justify-between text-sm font-bold">
                <span>{n.customerName}</span>
                <span>{n.quantity}x {n.packageName}</span>
              </div>
              {n.permanentDietaryNote && (
                <p className="text-xs font-bold text-[var(--accent-danger)]">
                  Pantangan Permanen: {n.permanentDietaryNote}
                </p>
              )}
              {n.daySpecialNote && (
                <p className="text-xs font-bold text-[var(--accent-spice)]">
                  Override Hari Ini: {n.daySpecialNote}
                </p>
              )}
              {n.generalNote && <p className="text-xs text-[var(--ink-muted)]">Catatan: {n.generalNote}</p>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
