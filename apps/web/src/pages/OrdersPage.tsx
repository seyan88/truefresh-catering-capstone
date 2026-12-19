import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ClipboardPaste,
  DownloadCloud,
  FileSpreadsheet,
  Plus,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_PACKAGE_PRICES,
  DELIVERY_SLOTS,
  PACKAGE_NAMES,
  type DeliverySlot,
  type OrderDTO,
  type PackageName,
} from '@truefresh/shared';
import { apiFetch, formatIdr, todayIsoWitaClient } from '../lib/apiClient';
import { orderToThermalLabels } from '../lib/thermalLabels';
import { generateThermalLabelsPdfBlob } from '../lib/thermalPdf';
import {
  parseWaOrderFormText,
  WA_ORDER_FORM_PLACEHOLDER,
  WA_ORDER_FORM_SAMPLE,
  type ParsedWaFormItem,
} from '../lib/waFormParser';
import { useDialogLightDismiss } from '../lib/useDialogLightDismiss';
import { useUiStore } from '../stores/useUiStore';
import { useWaPullSandboxStore } from '../stores/useWaPullSandboxStore';
import { ApiContractDialog } from '../components/ApiContractDialog';
import { ThermalPrintModal } from '../components/ThermalPrintModal';

type SubTab = 'wa-sandbox' | 'matrix' | 'excel';
type StatusFilter = 'ALL' | 'DRAFT_PENDING_REVIEW' | 'CONFIRMED';

interface ExcelPreviewRow {
  rowNumber: number;
  customerName: string;
  address: string;
  packageName: PackageName;
  permanentNote: string;
  periodNote: string;
  priceIdr: number;
  dailyCounts: Record<string, string>;
  cellComments: string[];
}

interface ThermalCalibrationResp {
  calibration: {
    printerWidthMm: number;
    printerHeightMm: number;
    offsetXMm: number;
    offsetYMm: number;
  };
}

export function OrdersPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useUiStore();
  const [targetDate, setTargetDate] = useState(todayIsoWitaClient());
  const [subTab, setSubTab] = useState<SubTab>('wa-sandbox');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [pdfPreview, setPdfPreview] = useState<{
    open: boolean;
    title: string;
    filename: string;
    pageCount: number;
    blob: Blob | null;
  }>({ open: false, title: '', filename: '', pageCount: 0, blob: null });

  // Ephemeral WA Pull Sandbox
  const {
    isPulled,
    pulledOrders,
    setPulledBatch,
    addManualSandboxOrder,
    updateSandboxOrder,
    addItemToOrder,
    removeItemFromOrder,
    changeItemPackage,
    toggleApproveSandboxOrder,
    deleteSandboxOrder,
    restoreToBaseline,
  } = useWaPullSandboxStore();

  // Baseline DB orders
  const { data: baselineOrders = [] } = useQuery({
    queryKey: ['orders'],
    queryFn: () => apiFetch<OrderDTO[]>('/api/v1/orders'),
  });

  // Saved printer calibration so direct print matches Studio Stiker offset
  const { data: thermalMeta } = useQuery({
    queryKey: ['thermal', 'labels', targetDate],
    queryFn: () => apiFetch<ThermalCalibrationResp>(`/api/v1/thermal/labels?date=${targetDate}`),
  });

  const calWidthMm = (thermalMeta?.calibration?.printerWidthMm ?? 70) >= 95 ? 100 : 70;
  const calHeightMm = calWidthMm === 100 ? 75 : 50;
  const offsetX = Math.max(-6, Math.min(6, thermalMeta?.calibration?.offsetXMm ?? 0));
  const offsetY = Math.max(-6, Math.min(6, thermalMeta?.calibration?.offsetYMm ?? 0));

  const triggerDirectPrint = (order: OrderDTO) => {
    const labels = orderToThermalLabels(order);
    if (labels.length === 0) {
      showToast(`Tidak ada item aktif untuk dicetak pada pesanan ${order.customerName}.`);
      return;
    }
    const blob = generateThermalLabelsPdfBlob(labels, {
      widthMm: calWidthMm,
      heightMm: calHeightMm,
      offsetX,
      offsetY,
    });
    const slug =
      order.customerName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'pesanan';
    setPdfPreview({
      open: true,
      title: `Resi Thermal: ${order.customerName}`,
      filename: `Resi-${slug}-${calWidthMm}x${calHeightMm}mm.pdf`,
      pageCount: labels.length,
      blob,
    });
  };

  // Tarik Data Chat WA Dummy (Date-scoped)
  const pullWaMut = useMutation({
    mutationFn: () =>
      apiFetch<{ targetDate: string; orders: OrderDTO[] }>('/api/v1/orders/pull-wa-dummy', {
        method: 'POST',
        body: JSON.stringify({ targetDate }),
      }),
    onSuccess: (res) => {
      setPulledBatch(res.targetDate, res.orders);
      setSelectedOrderId(res.orders[0]?.id ?? null);
      showToast(`Berhasil menarik ${res.orders.length} chat WA dummy untuk tanggal ${res.targetDate}`);
    },
    onError: (err: Error) => showToast(err.message),
  });

  // Manual Order Modal (Antisipasi chat tidak terbaca + Input Copy/Paste Chat)
  const [manualOpen, setManualOpen] = useState(false);
  const manualDialogRef = useRef<HTMLDialogElement | null>(null);
  useDialogLightDismiss(manualDialogRef, manualOpen, () => setManualOpen(false));
  const [chatPasteText, setChatPasteText] = useState('');
  const [detectedSummary, setDetectedSummary] = useState<string[]>([]);
  const [mName, setMName] = useState('');
  const [mPhone, setMPhone] = useState('');
  const [mAddress, setMAddress] = useState('');
  const [mPkg, setMPkg] = useState<PackageName>('Nasi kotak');
  const [mQty, setMQty] = useState(2);
  const [mExtraItems, setMExtraItems] = useState<ParsedWaFormItem[]>([]);
  const [mDeliveryDate, setMDeliveryDate] = useState('');
  const [mSlot, setMSlot] = useState<DeliverySlot>('PAGI');
  const [mOngkir, setMOngkir] = useState(12000);
  const [mNote, setMNote] = useState('');

  const applyChatPaste = (rawText: string) => {
    setChatPasteText(rawText);
    if (!rawText.trim()) {
      setDetectedSummary([]);
      setMExtraItems([]);
      return;
    }
    const parsed = parseWaOrderFormText(rawText, targetDate);
    if (parsed.customerName) setMName(parsed.customerName);
    if (parsed.phone) setMPhone(parsed.phone);
    if (parsed.address) setMAddress(parsed.address);
    if (parsed.deliveryDate) setMDeliveryDate(parsed.deliveryDate);
    setMSlot(parsed.deliverySlot);
    if (parsed.items.length > 0) {
      setMPkg(parsed.items[0].packageName);
      setMQty(parsed.items[0].quantity);
      setMExtraItems(parsed.items.slice(1));
    } else {
      setMExtraItems([]);
    }
    if (parsed.ongkirIdr !== null) setMOngkir(parsed.ongkirIdr);
    if (parsed.specialNotes) setMNote(parsed.specialNotes);
    setDetectedSummary(parsed.detectedFields);
  };

  // Raw WA Parser Test Box
  const [rawPasteText, setRawPasteText] = useState(
    'Nama penerima : Ibu Wayan Sari\nAlamat : Jl. Sesetan No. 48, Denpasar\nNo.Tlp : 081239887766\nOrderan : Paket Keluarga 3 box pagi\nongkir sesuai jarak : 15000\nCatatan : sambal pisah',
  );

  const parseRawMut = useMutation({
    mutationFn: () =>
      apiFetch<{
        patternDetected: string;
        customerName: string;
        phone: string;
        address: string;
        deliveryDate: string;
        deliverySlot: DeliverySlot;
        ongkirIdr: number;
        specialNotes: string;
        items: Array<{ packageName: PackageName; quantity: number; unitPriceIdr: number }>;
      }>('/api/v1/orders/parse-wa', {
        method: 'POST',
        body: JSON.stringify({ rawText: rawPasteText }),
      }),
    onSuccess: (res) => {
      addManualSandboxOrder({
        customerName: res.customerName,
        phone: res.phone,
        address: res.address,
        mapLink: '',
        permanentDietaryNote: '',
        status: 'DRAFT_PENDING_REVIEW',
        deliveryDate: res.deliveryDate || targetDate,
        deliverySlot: res.deliverySlot,
        ongkirIdr: res.ongkirIdr,
        totalIdr: 0,
        specialNotes: res.specialNotes,
        periodNote: `Ekstrak WA (${res.patternDetected})`,
        rawWaText: rawPasteText,
        items: res.items.map((it, idx) => ({
          id: `parsed-${Date.now()}-${idx}`,
          packageId: 'pkg-1',
          packageName: it.packageName,
          quantity: it.quantity,
          unitPriceIdr: it.unitPriceIdr,
          scheduleDays: [
            {
              id: `pday-${Date.now()}-${idx}`,
              serviceDate: res.deliveryDate || targetDate,
              quantity: it.quantity,
              isOff: false,
              daySpecialNote: res.specialNotes,
            },
          ],
        })),
      });
      setSubTab('wa-sandbox');
      showToast(`Teks WA diekstrak (${res.patternDetected}) dengan status Belum Disetujui.`);
    },
    onError: (err: Error) => showToast(err.message),
  });

  // Schedule Day Toggle (OFF / Override on baseline DB)
  const schedulePatchMut = useMutation({
    mutationFn: (payload: {
      orderId: string;
      orderItemId: string;
      serviceDate: string;
      quantity: number;
      isOff: boolean;
      daySpecialNote: string;
    }) =>
      apiFetch(`/api/v1/orders/${payload.orderId}/schedule-day`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['kitchen'] });
      showToast('Jadwal harian & status OFF diperbarui.');
    },
  });

  // Excel Preview
  const [excelPreview, setExcelPreview] = useState<{ rows: ExcelPreviewRow[]; commentCount: number } | null>(null);
  const excelMut = useMutation({
    mutationFn: async (file?: File) => {
      if (file) {
        const fd = new FormData();
        fd.append('file', file);
        return apiFetch<{ rows: ExcelPreviewRow[]; commentCount: number }>('/api/v1/orders/import-excel-preview', {
          method: 'POST',
          body: fd,
        });
      }
      return apiFetch<{ rows: ExcelPreviewRow[]; commentCount: number }>('/api/v1/orders/import-excel-preview', {
        method: 'POST',
      });
    },
    onSuccess: (res) => {
      setExcelPreview(res);
      showToast(`Berhasil membaca ${res.rows.length} baris dan ${res.commentCount} komentar sel pesanan.xlsx`);
    },
    onError: (err: Error) => showToast(err.message),
  });

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredSandbox = pulledOrders.filter((o) => {
    const matchesStatus = statusFilter === 'ALL' ? true : o.status === statusFilter;
    if (!matchesStatus) return false;
    if (!normalizedQuery) return true;
    const haystack = `${o.customerName} ${o.address} ${o.specialNotes} ${o.phone}`.toLowerCase();
    return haystack.includes(normalizedQuery);
  });
  const draftCount = pulledOrders.filter((o) => o.status === 'DRAFT_PENDING_REVIEW').length;
  const approvedCount = pulledOrders.filter((o) => o.status === 'CONFIRMED').length;

  const activeOrder =
    filteredSandbox.find((o) => o.id === selectedOrderId) ?? filteredSandbox[0] ?? null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveDate = mDeliveryDate || targetDate;
    const allItems = [
      { packageName: mPkg, quantity: mQty, unitPriceIdr: DEFAULT_PACKAGE_PRICES[mPkg] },
      ...mExtraItems,
    ];
    addManualSandboxOrder({
      customerName: mName,
      phone: mPhone,
      address: mAddress,
      mapLink: '',
      permanentDietaryNote: '',
      status: 'DRAFT_PENDING_REVIEW',
      deliveryDate: effectiveDate,
      deliverySlot: mSlot,
      ongkirIdr: mOngkir,
      totalIdr: 0,
      specialNotes: mNote,
      periodNote: chatPasteText.trim() ? 'Input Copy/Paste Chat' : 'Input Manual (Antisipasi WA tak terbaca)',
      rawWaText: chatPasteText.trim() || '(Ditambahkan manual oleh Owner)',
      items: allItems.map((it, idx) => ({
        id: `m-item-${Date.now()}-${idx}`,
        packageId: it.packageName === 'Nasi kotak' ? 'pkg-1' : it.packageName === 'Paket Super Hemat' ? 'pkg-2' : 'pkg-3',
        packageName: it.packageName,
        quantity: it.quantity,
        unitPriceIdr: it.unitPriceIdr || DEFAULT_PACKAGE_PRICES[it.packageName],
        scheduleDays: [
          {
            id: `m-day-${Date.now()}-${idx}`,
            serviceDate: effectiveDate,
            quantity: it.quantity,
            isOff: false,
            daySpecialNote: mNote,
          },
        ],
      })),
    });
    setChatPasteText('');
    setDetectedSummary([]);
    setMExtraItems([]);
    setMDeliveryDate('');
    setMName('');
    setMPhone('');
    setMAddress('');
    setMNote('');
    setManualOpen(false);
    setSubTab('wa-sandbox');
    showToast('Pesanan manual ditambahkan dengan penanda Belum Disetujui.');
  };

  return (
    <>
      <div className="no-print space-y-5">
        {/* Baris 1: Judul Utama di Kiri + Seluruh Kontrol Tarik Data Sementara & Aksi Terkunci di Kanan */}
        <div
          data-testid="orders-header-row"
          className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between"
        >
          <div className="shrink-0">
            <p className="text-xs font-bold tracking-widest uppercase text-[var(--accent-pandan)]">
              Pesanan Harian · WhatsApp &amp; Input Manual
            </p>
            <h1 className="page-headline mt-1 whitespace-nowrap text-3xl">Antrean Pesanan</h1>
          </div>

          <div
            data-testid="orders-right-controls"
            className="ml-auto flex w-full flex-wrap items-center justify-start gap-2 sm:w-auto sm:justify-end lg:flex-nowrap"
          >
            <label className="shrink-0 text-xs font-semibold">
              <span className="sr-only">Tanggal Tarik Chat WA</span>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-2.5 py-2 text-xs font-semibold"
              />
            </label>

            <button
              type="button"
              onClick={() => pullWaMut.mutate()}
              disabled={pullWaMut.isPending}
              data-testid="btn-pull-wa-dummy"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--accent-pandan)] px-3.5 py-2 text-xs font-bold text-[var(--accent-pandan-ink)] transition hover:opacity-95"
            >
              <DownloadCloud className="h-4 w-4" />
              <span>{pullWaMut.isPending ? 'Mengambil Data' : 'Tarik Data Chat WA'}</span>
            </button>

            <button
              type="button"
              onClick={() => setManualOpen(true)}
              data-testid="btn-add-manual-order"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--accent-spice)] px-3 py-2 text-xs font-bold text-[var(--accent-spice-ink)]"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Manual</span>
            </button>

            <button
              type="button"
              disabled={!isPulled}
              onClick={() => {
                restoreToBaseline();
                showToast('Data tarikan WA dikembalikan ke kondisi awal (kosong).');
              }}
              data-testid="btn-restore-empty"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--surface-step-1)] px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Kosongkan</span>
            </button>

            <ApiContractDialog contractKey="waParser" />
          </div>
        </div>

        {/* Baris 2: Tab Utama di Kiri + Filter Status Selalu Terpasang di Kanan */}
        <div
          data-testid="orders-subtab-bar"
          className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--divider-soft)] pb-3"
        >
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'wa-sandbox', label: `Antrean Pesanan (${pulledOrders.length})` },
              { id: 'matrix', label: `Matriks Langganan (${baselineOrders.length})` },
              { id: 'excel', label: 'Import Excel & Parser WA' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id as SubTab)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  subTab === tab.id
                    ? 'bg-[var(--accent-pandan-deep)] text-[#f6e6b4]'
                    : 'bg-[var(--surface-step-1)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div
            className={`ml-auto flex flex-wrap items-center justify-end gap-2 text-xs font-semibold ${
              subTab === 'wa-sandbox' ? '' : 'invisible pointer-events-none'
            }`}
          >
            <input
              type="search"
              data-testid="orders-search-input"
              aria-label="Cari pesanan berdasarkan nama, alamat, atau catatan"
              placeholder="Cari nama / alamat..."
              disabled={!isPulled}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-44 rounded-full border border-[var(--divider-soft)] bg-[var(--surface-step-1)] px-3 py-1 text-xs font-normal text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] disabled:opacity-50"
            />
            <button
              type="button"
              disabled={!isPulled}
              onClick={() => setStatusFilter('ALL')}
              className={`rounded-full px-3 py-1 transition disabled:opacity-50 ${
                statusFilter === 'ALL' ? 'bg-[var(--ink-primary)] text-[var(--surface-canvas)]' : 'bg-[var(--surface-step-1)]'
              }`}
            >
              Semua ({pulledOrders.length})
            </button>
            <button
              type="button"
              disabled={!isPulled}
              onClick={() => setStatusFilter('DRAFT_PENDING_REVIEW')}
              className={`rounded-full px-3 py-1 transition disabled:opacity-50 ${
                statusFilter === 'DRAFT_PENDING_REVIEW'
                  ? 'bg-[var(--accent-spice)] text-[var(--accent-spice-ink)]'
                  : 'bg-[var(--surface-tint-spice)] text-[var(--accent-spice)]'
              }`}
            >
              Belum Disetujui ({draftCount})
            </button>
            <button
              type="button"
              disabled={!isPulled}
              onClick={() => setStatusFilter('CONFIRMED')}
              className={`rounded-full px-3 py-1 transition disabled:opacity-50 ${
                statusFilter === 'CONFIRMED'
                  ? 'bg-[var(--accent-pandan)] text-[var(--accent-pandan-ink)]'
                  : 'bg-[var(--surface-tint-emerald)] text-[var(--accent-pandan)]'
              }`}
            >
              Sudah Disetujui ({approvedCount})
            </button>
          </div>
        </div>

        {/* TAB 1: Antrean Pesanan (Tarik Chat WA Dummy + Edit Multi-Menu + Cetak Langsung) */}
        {subTab === 'wa-sandbox' && (
          <>
            {!isPulled ? (
              <div className="tone-panel border border-dashed border-[var(--divider-soft)] p-10 text-center">
                <p className="font-serif text-2xl font-bold">Antrean Pesanan Masih Kosong</p>
                <p className="mx-auto mt-2 max-w-lg text-sm text-[var(--ink-muted)]">
                  Web hanya menarik chat WhatsApp pada tanggal hari terpilih (<strong>{targetDate}</strong>). Klik tombol{' '}
                  <strong>&ldquo;Tarik Data Chat WA&rdquo;</strong> di kanan atas untuk memuat data simulasi, mengecek penanda persetujuan, mengubah menu, dan langsung mencetak stiker pesanan yang sudah disetujui. Saat berpindah ke halaman non-pesanan (seperti Analitik DS atau Login), data tarikan sementara otomatis kembali kosong.
                </p>
                <button
                  type="button"
                  onClick={() => pullWaMut.mutate()}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--accent-pandan)] px-5 py-2.5 text-sm font-bold text-[var(--accent-pandan-ink)]"
                >
                  <DownloadCloud className="h-4 w-4" />
                  <span>Tarik Data Chat WA ({targetDate})</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Daftar Kartu Antrean Pesanan */}
                <div className="space-y-3 lg:col-span-5">
                  {filteredSandbox.map((ord) => {
                    const isSelected = activeOrder?.id === ord.id;
                    return (
                      <article
                        key={ord.id}
                        className={`rounded-2xl border p-4 transition ${
                          isSelected
                            ? 'border-[var(--accent-pandan)] bg-[var(--surface-step-2)]'
                            : 'border-[var(--divider-soft)] bg-[var(--surface-step-1)] hover:bg-[var(--surface-step-2)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(ord.id)}
                          className="w-full text-left"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-bold">{ord.customerName}</p>
                              <p className="text-xs text-[var(--ink-muted)]">
                                {ord.deliveryDate} · Sesi {ord.deliverySlot}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                ord.status === 'CONFIRMED'
                                  ? 'bg-[var(--surface-tint-emerald)] text-[var(--accent-pandan)]'
                                  : 'bg-[var(--surface-tint-spice)] text-[var(--accent-spice)]'
                              }`}
                            >
                              {ord.status === 'CONFIRMED' ? 'Sudah Disetujui' : 'Belum Disetujui'}
                            </span>
                          </div>
                          <p className="mt-2 text-xs font-medium">
                            {ord.items.map((it) => `${it.quantity}x ${it.packageName}`).join(' + ')}
                          </p>
                        </button>

                        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--divider-soft)] pt-2">
                          <span className="font-mono text-xs font-semibold text-[var(--ink-muted)]">
                            {formatIdr(ord.totalIdr)}
                          </span>

                          {ord.status === 'CONFIRMED' && (
                            <button
                              type="button"
                              data-testid={`btn-print-order-${ord.id}`}
                              onClick={() => triggerDirectPrint(ord)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-pandan-deep)] px-2.5 py-1 text-[11px] font-bold text-[#f6e6b4] transition hover:opacity-90"
                            >
                              <Printer className="h-3 w-3" />
                              <span>Cetak Stiker ({ord.items.length})</span>
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Split-View Kanan: Detail Chat WA + Form CRUD Multi-Menu + Cetak Langsung */}
                {activeOrder && (
                  <div className="tone-panel space-y-5 border border-[var(--divider-soft)] p-5 lg:col-span-7">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--divider-soft)] pb-3">
                      <div>
                        <span
                          className={`inline-block rounded-full px-3 py-0.5 text-xs font-bold ${
                            activeOrder.status === 'CONFIRMED'
                              ? 'bg-[var(--surface-tint-emerald)] text-[var(--accent-pandan)]'
                              : 'bg-[var(--surface-tint-spice)] text-[var(--accent-spice)]'
                          }`}
                        >
                          {activeOrder.status === 'CONFIRMED' ? 'SUDAH DISETUJUI' : 'BELUM DISETUJUI'}
                        </span>
                        <h2 className="mt-1 font-serif text-2xl font-bold">{activeOrder.customerName}</h2>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          data-testid="btn-approve-sandbox-order"
                          onClick={() => {
                            toggleApproveSandboxOrder(activeOrder.id);
                            showToast(
                              activeOrder.status === 'CONFIRMED'
                                ? 'Status dikembalikan ke Belum Disetujui.'
                                : 'Pesanan disetujui! Tombol Cetak Stiker siap digunakan.',
                            );
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-pandan)] px-3.5 py-2 text-xs font-bold text-[var(--accent-pandan-ink)]"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>
                            {activeOrder.status === 'CONFIRMED' ? 'Batalkan Setuju' : 'Setujui Pesanan'}
                          </span>
                        </button>

                        {activeOrder.status === 'CONFIRMED' && (
                          <>
                            <button
                              type="button"
                              data-testid="btn-print-active-order"
                              onClick={() => triggerDirectPrint(activeOrder)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-pandan-deep)] px-3.5 py-2 text-xs font-bold text-[#f6e6b4]"
                            >
                              <Printer className="h-4 w-4" />
                              <span>Cetak Stiker</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                navigate(
                                  `/thermal-studio?orderId=${encodeURIComponent(activeOrder.id)}&date=${encodeURIComponent(activeOrder.deliveryDate)}`,
                                )
                              }
                              className="rounded-xl bg-[var(--surface-step-1)] px-3 py-2 text-xs font-semibold hover:bg-[var(--surface-tint-emerald)]"
                            >
                              Pratinjau 70x50
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            deleteSandboxOrder(activeOrder.id);
                            showToast('Draf pesanan dihapus.');
                          }}
                          aria-label="Hapus pesanan"
                          className="rounded-xl bg-[var(--surface-step-1)] p-2 text-[var(--accent-danger)] hover:opacity-80"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Pesan Chat Asli Pelanggan */}
                    <div className="tone-band p-4">
                      <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                        Teks Chat WA Terdeteksi ({activeOrder.deliveryDate})
                      </p>
                      <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed">
                        {activeOrder.rawWaText}
                      </pre>
                    </div>

                    {/* CRUD Data Pelanggan & Slot */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block text-xs font-semibold">
                        Nama Penerima
                        <input
                          type="text"
                          value={activeOrder.customerName}
                          onChange={(e) =>
                            updateSandboxOrder(activeOrder.id, (o) => ({ ...o, customerName: e.target.value }))
                          }
                          className="mt-1 w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block text-xs font-semibold">
                        No. Tlp / HP
                        <input
                          type="text"
                          value={activeOrder.phone}
                          onChange={(e) =>
                            updateSandboxOrder(activeOrder.id, (o) => ({ ...o, phone: e.target.value }))
                          }
                          className="mt-1 w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block text-xs font-semibold sm:col-span-2">
                        Alamat &amp; Ancer-Ancer
                        <input
                          type="text"
                          value={activeOrder.address}
                          onChange={(e) =>
                            updateSandboxOrder(activeOrder.id, (o) => ({ ...o, address: e.target.value }))
                          }
                          className="mt-1 w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block text-xs font-semibold">
                        Sesi Kirim WITA
                        <select
                          value={activeOrder.deliverySlot}
                          onChange={(e) =>
                            updateSandboxOrder(activeOrder.id, (o) => ({
                              ...o,
                              deliverySlot: e.target.value as DeliverySlot,
                            }))
                          }
                          className="mt-1 w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
                        >
                          {DELIVERY_SLOTS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-xs font-semibold">
                        Ongkir Sesuai Jarak (Rp)
                        <input
                          type="number"
                          min={0}
                          value={activeOrder.ongkirIdr}
                          onChange={(e) =>
                            updateSandboxOrder(activeOrder.id, (o) => ({
                              ...o,
                              ongkirIdr: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="mt-1 w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
                        />
                      </label>
                    </div>

                    {/* CRUD Multi-Menu: Tambah Item, Ganti Paket, Hapus Item */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                          Item Menu &amp; Paket ({activeOrder.items.length})
                        </h3>
                        <button
                          type="button"
                          data-testid="btn-add-order-item"
                          onClick={() => addItemToOrder(activeOrder.id, 'Nasi kotak', 1)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-tint-emerald)] px-2.5 py-1 text-xs font-bold text-[var(--accent-pandan)]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Tambah Item Paket</span>
                        </button>
                      </div>

                      {activeOrder.items.map((item) => (
                        <div
                          key={item.id}
                          className="tone-band flex flex-wrap items-center gap-2.5 p-3"
                        >
                          <select
                            aria-label="Pilih paket"
                            value={item.packageName}
                            onChange={(e) =>
                              changeItemPackage(activeOrder.id, item.id, e.target.value as PackageName)
                            }
                            className="flex-1 rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-3 py-1.5 text-sm font-semibold"
                          >
                            {PACKAGE_NAMES.map((pkg) => (
                              <option key={pkg} value={pkg}>
                                {pkg} ({formatIdr(DEFAULT_PACKAGE_PRICES[pkg])})
                              </option>
                            ))}
                          </select>

                          <input
                            type="number"
                            min={1}
                            aria-label="Jumlah porsi"
                            value={item.quantity}
                            onChange={(e) =>
                              changeItemPackage(
                                activeOrder.id,
                                item.id,
                                item.packageName,
                                Math.max(1, Number(e.target.value) || 1),
                              )
                            }
                            className="w-20 rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-3 py-1.5 text-sm font-bold"
                          />

                          <span className="font-mono text-xs font-semibold">
                            {formatIdr(item.quantity * item.unitPriceIdr)}
                          </span>

                          {activeOrder.items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeItemFromOrder(activeOrder.id, item.id)}
                              aria-label="Hapus item menu"
                              className="rounded-lg p-1.5 text-[var(--accent-danger)] hover:bg-[var(--surface-step-2)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}

                      <div className="flex items-center justify-between pt-2 text-sm font-bold">
                        <span>Total Estimasi (+ Ongkir)</span>
                        <span className="font-mono text-lg text-[var(--accent-pandan)]">
                          {formatIdr(activeOrder.totalIdr)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* TAB 2: Matriks Langganan (Responsive Table + Direct Print Per Order) */}
        {subTab === 'matrix' && (
          <div className="space-y-3">
            <p className="text-xs text-[var(--ink-muted)]">
              Matriks pelanggan x tanggal aktual ala <code className="font-mono">pesanan.xlsx</code>. Klik tombol status hari untuk toggle porsi aktif &harr; <strong>OFF</strong> (otomatis mengecualikan jadwal dari Dapur &amp; Thermal).
            </p>
            <div tabIndex={0} role="region" aria-label="Matriks Jadwal Langganan Pelanggan" className="table-wrapper border border-[var(--divider-soft)]">
              <table className="tf-table">
                <thead>
                  <tr>
                    <th>Pelanggan &amp; Paket</th>
                    <th>Status</th>
                    <th>Jadwal Harian &amp; Catatan Per-Tanggal</th>
                    <th>Total &amp; Cetak</th>
                  </tr>
                </thead>
                <tbody>
                  {baselineOrders.map((ord) => (
                    <tr key={ord.id}>
                      <th>
                        <div>{ord.customerName}</div>
                        <div className="text-[11px] font-normal text-[var(--ink-muted)]">
                          {ord.items.map((it) => `${it.quantity}x ${it.packageName}`).join(' + ')}
                        </div>
                        {ord.permanentDietaryNote && (
                          <span className="mt-1 inline-block rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold">
                            Permanen: {ord.permanentDietaryNote}
                          </span>
                        )}
                      </th>
                      <td data-label="Status">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            ord.status === 'CONFIRMED'
                              ? 'bg-[var(--surface-tint-emerald)] text-[var(--accent-pandan)]'
                              : 'bg-[var(--surface-tint-spice)] text-[var(--accent-spice)]'
                          }`}
                        >
                          {ord.status === 'CONFIRMED' ? 'Sudah Disetujui' : 'Belum Disetujui'}
                        </span>
                      </td>
                      <td data-label="Jadwal Harian">
                        <div className="flex flex-wrap gap-1.5">
                          {ord.items.flatMap((it) =>
                            it.scheduleDays.map((day) => (
                              <button
                                key={day.id}
                                type="button"
                                onClick={() =>
                                  schedulePatchMut.mutate({
                                    orderId: ord.id,
                                    orderItemId: it.id,
                                    serviceDate: day.serviceDate,
                                    quantity: day.isOff ? it.quantity : 0,
                                    isOff: !day.isOff,
                                    daySpecialNote: day.daySpecialNote || '',
                                  })
                                }
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                  day.isOff
                                    ? 'bg-[var(--surface-tint-spice)] text-[var(--accent-spice)] line-through'
                                    : 'bg-[var(--surface-tint-emerald)] text-[var(--accent-pandan)]'
                                }`}
                                title="Klik untuk toggle aktif / OFF"
                              >
                                {day.serviceDate.slice(5)}: {day.isOff ? 'OFF' : `${day.quantity} box`}
                                {day.daySpecialNote ? ` (${day.daySpecialNote})` : ''}
                              </button>
                            )),
                          )}
                        </div>
                      </td>
                      <td data-label="Total & Cetak" className="font-mono text-xs font-bold">
                        <div className="flex flex-col items-start gap-2">
                          <span>{formatIdr(ord.totalIdr)}</span>
                          {ord.status === 'CONFIRMED' && (
                            <button
                              type="button"
                              onClick={() => triggerDirectPrint(ord)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-pandan-deep)] px-2.5 py-1 font-sans text-[11px] font-bold text-[#f6e6b4]"
                            >
                              <Printer className="h-3 w-3" />
                              <span>Cetak</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: Import pesanan.xlsx & Uji Parser 2-Pola */}
        {subTab === 'excel' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="tone-panel space-y-4 border border-[var(--divider-soft)] p-5">
              <h2 className="font-serif text-xl font-bold">Uji Parser Chat WA 2-Pola</h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Tempel pesan order form maupun chat jadwal multi-minggu berjeda libur untuk langsung masuk ke antrean <code className="font-mono">Belum Disetujui</code>.
              </p>
              <textarea
                value={rawPasteText}
                onChange={(e) => setRawPasteText(e.target.value)}
                rows={6}
                style={{ fieldSizing: 'content' } as React.CSSProperties}
                className="w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] p-3 text-xs leading-relaxed"
              />
              <button
                type="button"
                onClick={() => parseRawMut.mutate()}
                disabled={parseRawMut.isPending}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-pandan)] px-4 py-2 text-xs font-bold text-[var(--accent-pandan-ink)]"
              >
                <Sparkles className="h-4 w-4" />
                <span>Ekstrak ke Antrean</span>
              </button>
            </div>

            <div className="tone-panel space-y-4 border border-[var(--divider-soft)] p-5">
              <h2 className="font-serif text-xl font-bold">Pratinjau Import pesanan.xlsx</h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Membaca struktur matriks tanggal, paket aktual, dan komentar sel (<code className="font-mono">xl/comments1.xml</code>) dari berkas Excel mitra.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => excelMut.mutate(undefined)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-pandan-deep)] px-4 py-2 text-xs font-bold text-[#f6e6b4]"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  <span>Baca Sampel pesanan.xlsx</span>
                </button>
                <label className="cursor-pointer rounded-xl bg-[var(--surface-step-1)] px-3.5 py-2 text-xs font-semibold">
                  <span>Unggah .xlsx Lain</span>
                  <input
                    type="file"
                    accept=".xlsx"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) excelMut.mutate(f);
                    }}
                  />
                </label>
              </div>

              {excelPreview && (
                <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl bg-[var(--surface-step-1)] p-3 text-xs">
                  <p className="font-bold">
                    Terbaca {excelPreview.rows.length} baris · {excelPreview.commentCount} cell comments
                  </p>
                  {excelPreview.rows.slice(0, 12).map((r) => (
                    <div key={`${r.rowNumber}-${r.customerName}`} className="rounded-lg bg-[var(--surface-step-2)] p-2.5">
                      <div className="flex justify-between font-bold">
                        <span>{r.customerName} ({r.packageName})</span>
                        <span className="font-mono">{r.priceIdr ? formatIdr(r.priceIdr) : '-'}</span>
                      </div>
                      {r.periodNote && <p className="text-[11px] text-[var(--ink-muted)]">{r.periodNote}</p>}
                      {r.cellComments.length > 0 && (
                        <p className="mt-1 font-semibold text-[var(--accent-spice)]">
                          Komentar Sel: {r.cellComments.join(' | ')}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Modal Tambah Pesanan Manual (Native <dialog closedby="any">) */}
        <dialog ref={manualDialogRef} closedby="any" aria-labelledby="manual-order-title" className="tf-dialog">
          <div className="flex items-center justify-between border-b border-[var(--divider-soft)] px-5 py-4">
            <h2 id="manual-order-title" className="font-serif text-xl font-bold">
              Tambah Pesanan Manual
            </h2>
            <button type="button" onClick={() => setManualOpen(false)} aria-label="Tutup modal" className="p-1.5">
              <X className="h-4 w-4" />
            </button>
          </div>
          <form onSubmit={handleManualSubmit} className="max-h-[78dvh] space-y-3 overflow-y-auto p-5 text-xs font-semibold">
            {/* Fitur Input Copy/Paste Chat: Tempel jawaban format order WA -> Form di bawah langsung terisi */}
            <div className="tone-band space-y-2 border border-[var(--divider-soft)] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-[var(--accent-pandan)]">
                  <ClipboardPaste className="h-4 w-4" />
                  <span>Input Copy/Paste Chat</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="btn-fill-chat-example"
                    onClick={() => applyChatPaste(WA_ORDER_FORM_SAMPLE)}
                    className="rounded-lg bg-[var(--surface-tint-emerald)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent-pandan)] hover:opacity-90"
                  >
                    Isi Contoh Format
                  </button>
                  {chatPasteText && (
                    <button
                      type="button"
                      onClick={() => applyChatPaste('')}
                      className="rounded-lg bg-[var(--surface-step-2)] px-2 py-1 text-[11px] font-semibold text-[var(--ink-muted)]"
                    >
                      Bersihkan
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[11px] font-normal text-[var(--ink-muted)]">
                Tempelkan chat balasan format order WhatsApp dari pelanggan di sini agar seluruh kolom form terisi otomatis.
              </p>
              <textarea
                data-testid="input-copy-paste-chat"
                value={chatPasteText}
                onChange={(e) => applyChatPaste(e.target.value)}
                rows={5}
                placeholder={WA_ORDER_FORM_PLACEHOLDER}
                className="w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] p-3 font-sans text-xs font-normal leading-relaxed"
              />
              {detectedSummary.length > 0 && (
                <p
                  data-testid="copy-paste-detected-badge"
                  className="rounded-lg bg-[var(--surface-tint-emerald)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--accent-pandan)]"
                >
                  Terisi otomatis: {detectedSummary.join(', ')}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                Nama Penerima
                <input
                  type="text"
                  required
                  value={mName}
                  onChange={(e) => setMName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                No. Tlp
                <input
                  type="text"
                  value={mPhone}
                  onChange={(e) => setMPhone(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
                />
              </label>
            </div>
            <label className="block">
              Alamat Lengkap
              <input
                type="text"
                required
                value={mAddress}
                onChange={(e) => setMAddress(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <label className="block sm:col-span-2">
                Paket
                <select
                  value={mPkg}
                  onChange={(e) => setMPkg(e.target.value as PackageName)}
                  className="mt-1 w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
                >
                  {PACKAGE_NAMES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                Porsi
                <input
                  type="number"
                  min={1}
                  value={mQty}
                  onChange={(e) => setMQty(Math.max(1, Number(e.target.value) || 1))}
                  className="mt-1 w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                Sesi
                <select
                  value={mSlot}
                  onChange={(e) => setMSlot(e.target.value as DeliverySlot)}
                  className="mt-1 w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
                >
                  {DELIVERY_SLOTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {mExtraItems.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--surface-tint-emerald)] px-3 py-2 text-[11px] font-bold text-[var(--accent-pandan)]">
                <span>
                  Paket tambahan terdeteksi: {mExtraItems.map((it) => `${it.quantity}x ${it.packageName}`).join(', ')}
                </span>
                <button
                  type="button"
                  onClick={() => setMExtraItems([])}
                  className="underline"
                >
                  Hapus tambahan
                </button>
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                Ongkir (Rp)
                <input
                  type="number"
                  min={0}
                  value={mOngkir}
                  onChange={(e) => setMOngkir(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                Catatan Khusus
                <input
                  type="text"
                  value={mNote}
                  onChange={(e) => setMNote(e.target.value)}
                  placeholder="Mis. sambal dipisah"
                  className="mt-1 w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-3">
              <button type="button" onClick={() => setManualOpen(false)} className="rounded-xl bg-[var(--surface-step-1)] px-4 py-2">
                Batal
              </button>
              <button
                type="submit"
                data-testid="btn-manual-submit"
                className="rounded-xl bg-[var(--accent-pandan)] px-4 py-2 font-bold text-[var(--accent-pandan-ink)]"
              >
                Simpan ke Antrean
              </button>
            </div>
          </form>
        </dialog>
      </div>

      {/* Modal Pratinjau & Cetak PDF Resi Thermal Langsung */}
      <ThermalPrintModal
        open={pdfPreview.open}
        title={pdfPreview.title}
        filename={pdfPreview.filename}
        widthMm={calWidthMm}
        heightMm={calHeightMm}
        pageCount={pdfPreview.pageCount}
        pdfBlob={pdfPreview.blob}
        onClose={() => setPdfPreview((prev) => ({ ...prev, open: false }))}
      />
    </>
  );
}
