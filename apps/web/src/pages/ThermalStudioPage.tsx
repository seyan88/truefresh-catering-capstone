import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Info, Printer, RotateCcw, Ruler, Save } from 'lucide-react';
import { apiFetch, todayIsoWitaClient } from '../lib/apiClient';
import { groupLabelsByOrder, orderToThermalLabels, type ThermalLabelItem } from '../lib/thermalLabels';
import { generateCalibrationGridPdfBlob, generateThermalLabelsPdfBlob } from '../lib/thermalPdf';
import { useUiStore } from '../stores/useUiStore';
import { useWaPullSandboxStore } from '../stores/useWaPullSandboxStore';
import { ThermalStickerCard } from '../components/ThermalStickerCard';
import { ThermalPrintModal } from '../components/ThermalPrintModal';

type PaperPreset = '70x50' | '100x75';

interface ThermalData {
  date: string;
  calibration: {
    printerName: string;
    printerWidthMm: number;
    printerHeightMm: number;
    offsetXMm: number;
    offsetYMm: number;
  };
  labels: Array<{
    orderId: string;
    customerName: string;
    phone?: string;
    address: string;
    deliverySlot: string;
    packageName: string;
    quantity: number;
    serviceDate: string;
    permanentDietaryNote: string;
    daySpecialNote: string;
    generalNote: string;
  }>;
}

interface PdfModalState {
  open: boolean;
  title: string;
  filename: string;
  pageCount: number;
  blob: Blob | null;
}

function clampCalOffset(val: number): number {
  return Math.max(-6, Math.min(6, val));
}

function formatOffsetHorizontal(val: number): string {
  if (val === 0) return 'Normal (0.0 mm)';
  return val < 0 ? `Kiri ${Math.abs(val).toFixed(1)} mm` : `Kanan ${val.toFixed(1)} mm`;
}

function formatOffsetVertical(val: number): string {
  if (val === 0) return 'Normal (0.0 mm)';
  return val < 0 ? `Naik ${Math.abs(val).toFixed(1)} mm` : `Turun ${val.toFixed(1)} mm`;
}

function slugifyFile(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'pesanan';
}

export function ThermalStudioPage() {
  const { showToast } = useUiStore();
  const [searchParams] = useSearchParams();
  const initialDate = searchParams.get('date');
  const initialOrderId = searchParams.get('orderId');

  const [date, setDate] = useState(
    initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate) ? initialDate : todayIsoWitaClient(),
  );
  const [selectedOrderFilter, setSelectedOrderFilter] = useState<string>(initialOrderId || 'ALL');
  const [paperPreset, setPaperPreset] = useState<PaperPreset>('70x50');
  const [pdfModal, setPdfModal] = useState<PdfModalState>({
    open: false,
    title: '',
    filename: '',
    pageCount: 0,
    blob: null,
  });
  const { isPulled, pulledOrders } = useWaPullSandboxStore();

  const { data } = useQuery({
    queryKey: ['thermal', 'labels', date],
    queryFn: () => apiFetch<ThermalData>(`/api/v1/thermal/labels?date=${date}`),
  });

  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [showGridRuler, setShowGridRuler] = useState(false);

  useEffect(() => {
    if (data?.calibration) {
      setOffsetX(clampCalOffset(data.calibration.offsetXMm));
      setOffsetY(clampCalOffset(data.calibration.offsetYMm));
      setPaperPreset(data.calibration.printerWidthMm >= 95 ? '100x75' : '70x50');
    }
  }, [data?.calibration]);

  const widthMm = paperPreset === '100x75' ? 100 : 70;
  const heightMm = paperPreset === '100x75' ? 75 : 50;

  const saveCalMut = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/thermal/calibration', {
        method: 'PUT',
        body: JSON.stringify({
          offsetXMm: offsetX,
          offsetYMm: offsetY,
          printerWidthMm: widthMm,
          printerHeightMm: heightMm,
        }),
      }),
    onSuccess: () =>
      showToast(`Kalibrasi kertas ${widthMm}x${heightMm}mm (${offsetX}mm, ${offsetY}mm) tersimpan.`),
    onError: (err: Error) => showToast(err.message),
  });

  // Gabungkan stiker sandbox (Sudah Disetujui) + stiker baseline DB, lalu kelompokkan per pesanan
  const orderGroups = useMemo(() => {
    const sandboxLabels: ThermalLabelItem[] = isPulled
      ? pulledOrders
          .filter((o) => o.status === 'CONFIRMED' && o.deliveryDate === date)
          .flatMap((o) => orderToThermalLabels(o, date))
      : [];

    const dbLabels: ThermalLabelItem[] = (data?.labels ?? []).map((lbl) => ({
      ...lbl,
      itemIndex: 1,
      itemTotal: 1,
    }));

    return groupLabelsByOrder([...sandboxLabels, ...dbLabels]);
  }, [isPulled, pulledOrders, date, data?.labels]);

  const visibleGroups = useMemo(() => {
    if (selectedOrderFilter === 'ALL') return orderGroups;
    const matched = orderGroups.filter((g) => g.orderId === selectedOrderFilter);
    return matched.length > 0 ? matched : orderGroups;
  }, [orderGroups, selectedOrderFilter]);

  const allVisibleLabels = useMemo(
    () => visibleGroups.flatMap((g) => g.labels),
    [visibleGroups],
  );

  const openPrintPreviewForOrder = (orderId: string | null) => {
    if (showGridRuler) {
      const blob = generateCalibrationGridPdfBlob({ widthMm, heightMm, offsetX, offsetY });
      setPdfModal({
        open: true,
        title: `Kalibrasi Kertas Thermal ${widthMm}x${heightMm} mm`,
        filename: `Kalibrasi-Thermal-${widthMm}x${heightMm}mm.pdf`,
        pageCount: 1,
        blob,
      });
      return;
    }

    const targetGroup = orderId ? orderGroups.find((g) => g.orderId === orderId) : null;
    const labels = targetGroup ? targetGroup.labels : allVisibleLabels;
    if (labels.length === 0) {
      showToast('Tidak ada stiker aktif yang siap dicetak.');
      return;
    }

    const blob = generateThermalLabelsPdfBlob(labels, { widthMm, heightMm, offsetX, offsetY });
    const title = targetGroup
      ? `Resi Thermal: ${targetGroup.customerName}`
      : `Batch Resi Thermal (${visibleGroups.length} Pesanan)`;
    const baseSlug = targetGroup ? slugifyFile(targetGroup.customerName) : `batch-${date}`;
    setPdfModal({
      open: true,
      title,
      filename: `Resi-${baseSlug}-${widthMm}x${heightMm}mm.pdf`,
      pageCount: labels.length,
      blob,
    });
  };

  return (
    <>
      <div className="no-print space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-widest uppercase text-[var(--accent-pandan)]">
              PDF Resi Thermal {widthMm}x{heightMm} mm · Dipisah Per Pesanan
            </p>
            <h1 className="page-headline mt-1 text-3xl">Studio Cetak Stiker Thermal</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Pilih Ukuran Kertas Thermal */}
            <div
              role="group"
              aria-label="Ukuran Kertas Thermal"
              className="inline-flex rounded-xl bg-[var(--surface-step-1)] p-1 text-xs font-bold"
            >
              <button
                type="button"
                data-testid="btn-preset-70x50"
                onClick={() => setPaperPreset('70x50')}
                aria-pressed={paperPreset === '70x50'}
                className={`rounded-lg px-2.5 py-1.5 transition ${
                  paperPreset === '70x50'
                    ? 'bg-[var(--accent-pandan-deep)] text-[#f6e6b4]'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                Stiker Box (70x50 mm)
              </button>
              <button
                type="button"
                data-testid="btn-preset-100x75"
                onClick={() => setPaperPreset('100x75')}
                aria-pressed={paperPreset === '100x75'}
                className={`rounded-lg px-2.5 py-1.5 transition ${
                  paperPreset === '100x75'
                    ? 'bg-[var(--accent-pandan-deep)] text-[#f6e6b4]'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                Resi Paket (100x75 mm)
              </button>
            </div>

            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setSelectedOrderFilter('ALL');
              }}
              className="rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-3 py-2 text-xs font-semibold"
            />
            <button
              type="button"
              onClick={() => setShowGridRuler((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface-step-1)] px-3.5 py-2 text-xs font-semibold"
            >
              <Ruler className="h-4 w-4" />
              <span>{showGridRuler ? 'Tampilkan Resi' : 'Grid Kalibrasi'}</span>
            </button>
            <button
              type="button"
              disabled={!showGridRuler && allVisibleLabels.length === 0}
              onClick={() => openPrintPreviewForOrder(null)}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--surface-step-1)] px-4 py-2 text-xs font-bold text-[var(--ink-primary)] disabled:opacity-45"
            >
              <Printer className="h-4 w-4" />
              <span>
                {showGridRuler
                  ? 'Cetak Grid Kalibrasi'
                  : `Cetak Semua (${allVisibleLabels.length} Stiker)`}
              </span>
            </button>
          </div>
        </div>

        {/* Panduan Penggunaan Singkat */}
        <section className="tone-band flex items-start gap-3 border border-[var(--divider-soft)] px-4 py-3 text-xs">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-pandan)]" />
          <div className="space-y-0.5 text-[var(--ink-muted)]">
            <p className="font-bold text-[var(--ink-primary)]">Cara Pakai Studio Thermal</p>
            <p>
              Biarkan slider kalibrasi di <strong>0.0 mm</strong> jika printer sudah pas (geser hanya bila hasil tinta di kertas stiker fisik sedikit meleset). Klik <strong>Cetak Pesanan Ini</strong> untuk menghasilkan file <strong>PDF ukuran thermal asli ({widthMm}x{heightMm} mm)</strong> tanpa tanggal maupun URL browser, siap dicetak langsung atau diunduh ke aplikasi printer Bluetooth/USB.
            </p>
          </div>
        </section>

        {/* Kalibrasi Posisi Cetak X/Y */}
        <section className="tone-panel grid grid-cols-1 gap-4 border border-[var(--divider-soft)] p-5 lg:grid-cols-12">
          <label className="text-xs font-semibold lg:col-span-4">
            <div className="flex items-center justify-between">
              <span>Geser Kiri / Kanan</span>
              <span data-testid="readout-offset-x" className="font-mono font-bold text-[var(--accent-pandan)]">
                {formatOffsetHorizontal(offsetX)}
              </span>
            </div>
            <input
              type="range"
              aria-label="Geser Kiri atau Kanan"
              data-testid="slider-offset-x"
              min={-6}
              max={6}
              step={0.5}
              value={offsetX}
              onChange={(e) => setOffsetX(Number(e.target.value))}
              className="mt-2 w-full accent-[var(--accent-pandan)]"
            />
            <div className="mt-1 flex justify-between text-[10px] text-[var(--ink-muted)]">
              <span>Kiri (-6 mm)</span>
              <span>0 mm</span>
              <span>Kanan (+6 mm)</span>
            </div>
          </label>

          <label className="text-xs font-semibold lg:col-span-4">
            <div className="flex items-center justify-between">
              <span>Geser Atas / Bawah</span>
              <span data-testid="readout-offset-y" className="font-mono font-bold text-[var(--accent-pandan)]">
                {formatOffsetVertical(offsetY)}
              </span>
            </div>
            <input
              type="range"
              aria-label="Geser Atas atau Bawah"
              data-testid="slider-offset-y"
              min={-6}
              max={6}
              step={0.5}
              value={offsetY}
              onChange={(e) => setOffsetY(Number(e.target.value))}
              className="mt-2 w-full accent-[var(--accent-pandan)]"
            />
            <div className="mt-1 flex justify-between text-[10px] text-[var(--ink-muted)]">
              <span>Naik (-6 mm)</span>
              <span>0 mm</span>
              <span>Turun (+6 mm)</span>
            </div>
          </label>

          <div className="flex flex-wrap items-center gap-2 lg:col-span-4 lg:justify-end">
            <button
              type="button"
              data-testid="btn-reset-calibration"
              onClick={() => {
                setOffsetX(0);
                setOffsetY(0);
                showToast('Posisi kalibrasi dikembalikan ke Normal (0.0 mm).');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface-step-1)] px-3.5 py-2.5 text-xs font-bold hover:bg-[var(--surface-tint-emerald)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset 0 mm</span>
            </button>
            <button
              type="button"
              onClick={() => saveCalMut.mutate()}
              disabled={saveCalMut.isPending}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent-pandan-deep)] px-4 py-2.5 text-xs font-bold text-[#f6e6b4] lg:flex-initial"
            >
              <Save className="h-4 w-4" />
              <span>Simpan Profil Printer</span>
            </button>
          </div>
        </section>

        {/* Filter Pilih Per Pesanan */}
        {!showGridRuler && orderGroups.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedOrderFilter('ALL')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                selectedOrderFilter === 'ALL'
                  ? 'bg-[var(--accent-pandan-deep)] text-[#f6e6b4]'
                  : 'bg-[var(--surface-step-1)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Semua Pesanan ({orderGroups.length})
            </button>
            {orderGroups.map((g) => (
              <button
                key={g.orderId}
                type="button"
                onClick={() => setSelectedOrderFilter(g.orderId)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedOrderFilter === g.orderId
                    ? 'bg-[var(--accent-pandan)] text-[var(--accent-pandan-ink)]'
                    : 'bg-[var(--surface-step-1)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {g.customerName} ({g.labels.length})
              </button>
            ))}
          </div>
        )}

        {/* Pratinjau Terpisah Per Pesanan */}
        {showGridRuler ? (
          <section className="tone-panel border border-[var(--divider-soft)] p-6">
            <div
              className="relative mx-auto overflow-hidden rounded-sm border border-neutral-400 bg-white text-black"
              style={{
                width: `${widthMm}mm`,
                height: `${heightMm}mm`,
              }}
            >
              <div
                className="h-full w-full p-2"
                style={{ transform: `translate(${offsetX}mm, ${offsetY}mm)` }}
              >
                <div className="flex h-full w-full flex-col items-center justify-center border-2 border-dashed border-black text-center text-[10px]">
                  <p className="font-bold">TRUE FRESH KALIBRASI {widthMm} x {heightMm} mm</p>
                  <p className="font-mono">X={offsetX}mm | Y={offsetY}mm</p>
                  <p className="mt-1 text-[9px]">Cetak 1 lembar untuk uji batas tepi stiker</p>
                </div>
              </div>
            </div>
          </section>
        ) : visibleGroups.length === 0 ? (
          <div className="tone-band p-8 text-center text-sm text-[var(--ink-muted)]">
            Belum ada pesanan aktif berstatus <strong>Sudah Disetujui</strong> untuk tanggal {date}.
          </div>
        ) : (
          <div className="space-y-5">
            {visibleGroups.map((group) => (
              <section
                key={group.orderId}
                data-testid={`thermal-order-group-${group.orderId}`}
                className="tone-panel space-y-4 border border-[var(--divider-soft)] p-5"
              >
                <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--divider-soft)] pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-serif text-xl font-bold">{group.customerName}</h2>
                      <span className="rounded-full bg-[var(--surface-tint-emerald)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-pandan)]">
                        {group.totalBoxes} BOX · {group.labels.length} Stiker
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                      {group.serviceDate}, Sesi {group.deliverySlot} - {group.address || 'Denpasar, Bali'}
                    </p>
                  </div>

                  <button
                    type="button"
                    data-testid={`btn-print-group-${group.orderId}`}
                    onClick={() => openPrintPreviewForOrder(group.orderId)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-pandan)] px-4 py-2 text-xs font-bold text-[var(--accent-pandan-ink)] transition hover:opacity-95"
                  >
                    <Printer className="h-4 w-4" />
                    <span>Cetak Pesanan Ini ({group.labels.length})</span>
                  </button>
                </header>

                <div className="flex flex-wrap gap-4 overflow-x-auto pb-1">
                  {group.labels.map((lbl, idx) => (
                    <ThermalStickerCard
                      key={`${group.orderId}-${lbl.packageName}-${idx}`}
                      label={lbl}
                      offsetX={offsetX}
                      offsetY={offsetY}
                      widthMm={widthMm}
                      heightMm={heightMm}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      <ThermalPrintModal
        open={pdfModal.open}
        title={pdfModal.title}
        filename={pdfModal.filename}
        widthMm={widthMm}
        heightMm={heightMm}
        pageCount={pdfModal.pageCount}
        pdfBlob={pdfModal.blob}
        onClose={() => setPdfModal((prev) => ({ ...prev, open: false }))}
      />
    </>
  );
}
