import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Loader2, Plus, ScanLine, Trash2, Upload, X } from 'lucide-react';
import type { ReceiptType } from '@truefresh/shared';
import { apiFetch, formatIdr, todayIsoWitaClient } from '../lib/apiClient';
import { compressImageToWebP, formatBytesCompact } from '../lib/imageCompressor';
import { useDialogLightDismiss } from '../lib/useDialogLightDismiss';
import { useUiStore } from '../stores/useUiStore';
import { useWaPullSandboxStore } from '../stores/useWaPullSandboxStore';
import { ApiContractDialog } from '../components/ApiContractDialog';

interface FinanceSummaryDTO {
  totalIncomeIdr: number;
  totalExpenseIdr: number;
  netMarginIdr: number;
  entries: Array<{
    id: string;
    entryType: 'INCOME' | 'EXPENSE';
    receiptType: ReceiptType;
    receiptImagePath: string;
    title: string;
    amountIdr: number;
    entryDate: string;
  }>;
  ingredients: Array<{
    id: string;
    displayName: string;
    defaultUnit: string;
    lastUnitPriceIdr: number;
  }>;
}

interface EditableOcrRow {
  ingredientName: string;
  qty: number;
  unit: string;
  unitPriceIdr: number;
  confidence: number;
}

const EMPTY_ROW: EditableOcrRow = {
  ingredientName: '',
  qty: 1,
  unit: 'kg',
  unitPriceIdr: 0,
  confidence: 1,
};

export function FinancePage() {
  const queryClient = useQueryClient();
  const { showToast } = useUiStore();
  const { isPulled, pulledOrders } = useWaPullSandboxStore();

  const { data } = useQuery({
    queryKey: ['finance', 'summary'],
    queryFn: () => apiFetch<FinanceSummaryDTO>('/api/v1/finance/summary'),
  });

  // OCR Modal <dialog closedby="any">
  const [ocrOpen, setOcrOpen] = useState(false);
  const ocrDialogRef = useRef<HTMLDialogElement | null>(null);
  const ocrAbortRef = useRef<AbortController | null>(null);

  const [receiptType, setReceiptType] = useState<ReceiptType>('handwriting');
  const [merchantName, setMerchantName] = useState('');
  const [receiptDate, setReceiptDate] = useState(todayIsoWitaClient());
  const [receiptImagePath, setReceiptImagePath] = useState('');
  const [compressNote, setCompressNote] = useState('');
  const [items, setItems] = useState<EditableOcrRow[]>([{ ...EMPTY_ROW }]);

  const ocrMut = useMutation({
    mutationFn: async (file: File) => {
      ocrAbortRef.current?.abort();
      const controller = new AbortController();
      ocrAbortRef.current = controller;

      // Reset state foto sebelumnya agar tidak menempel jika scan ke-2 gagal
      setReceiptImagePath('');
      setCompressNote('');
      try {
        // Profil B (OCR Receipt): <= 400 KB @ sisi terpanjang max 1600px
        const compressed = await compressImageToWebP(file, 'receipt', 'ocr-nota');
        if (controller.signal.aborted) {
          if (compressed.previewUrl) URL.revokeObjectURL(compressed.previewUrl);
          throw new DOMException('Scan OCR dibatalkan.', 'AbortError');
        }
        setCompressNote(
          `${formatBytesCompact(compressed.originalBytes)} -> ${formatBytesCompact(compressed.compressedBytes)} (${compressed.width}×${compressed.height}px WebP)`,
        );
        const fd = new FormData();
        fd.append('receiptTypeHint', receiptType);
        fd.append('receiptImage', compressed.file);
        if (compressed.previewUrl) {
          URL.revokeObjectURL(compressed.previewUrl);
        }
        return await apiFetch<{
          receiptType: ReceiptType;
          merchantName: string;
          receiptDate: string;
          receiptImagePath: string;
          items: EditableOcrRow[];
        }>('/api/v1/finance/ocr-simulate', {
          method: 'POST',
          body: fd,
          signal: controller.signal,
        });
      } finally {
        if (ocrAbortRef.current === controller) {
          ocrAbortRef.current = null;
        }
      }
    },
    onSuccess: (res) => {
      setReceiptType(res.receiptType);
      setMerchantName(res.merchantName);
      setReceiptDate(res.receiptDate);
      setReceiptImagePath(res.receiptImagePath);
      setItems(res.items.length > 0 ? res.items : [{ ...EMPTY_ROW }]);
      showToast(`Scan OCR (${res.receiptType}) berhasil mengekstrak ${res.items.length} item.`);
    },
    onError: (err: Error) => {
      if (err.name === 'AbortError') return;
      setReceiptImagePath('');
      setCompressNote('');
      showToast(err.message || 'Scan OCR otomatis gagal. Silakan isi nota secara manual.');
    },
  });

  const saveExpenseMut = useMutation({
    mutationFn: async () => {
      const cleanMerchant = merchantName.trim();
      if (cleanMerchant.length < 2) {
        throw new Error('Nama toko / lapak wajib diisi (minimal 2 karakter).');
      }
      if (!receiptDate) {
        throw new Error('Tanggal belanja wajib diisi.');
      }
      if (items.length === 0) {
        throw new Error('Minimal harus ada 1 baris item belanja.');
      }
      const normalizedItems = items.map((row, idx) => {
        const name = row.ingredientName.trim();
        const unit = row.unit.trim();
        if (!name) {
          throw new Error(`Nama bahan pada baris #${idx + 1} belum diisi.`);
        }
        if (!(row.qty > 0) || !Number.isFinite(row.qty)) {
          throw new Error(`Qty pada baris #${idx + 1} harus lebih dari 0.`);
        }
        if (!unit) {
          throw new Error(`Satuan pada baris #${idx + 1} belum diisi.`);
        }
        if (row.unitPriceIdr < 0 || !Number.isFinite(row.unitPriceIdr)) {
          throw new Error(`Harga satuan pada baris #${idx + 1} tidak boleh negatif.`);
        }
        return {
          ...row,
          ingredientName: name,
          unit,
          unitPriceIdr: Math.round(row.unitPriceIdr),
        };
      });

      return apiFetch('/api/v1/finance/expenses', {
        method: 'POST',
        body: JSON.stringify({
          receiptDate,
          merchantName: cleanMerchant,
          receiptType,
          receiptImagePath,
          items: normalizedItems,
        }),
      });
    },
    onSuccess: () => {
      closeOcrModal();
      queryClient.invalidateQueries({ queryKey: ['finance'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      showToast('Pengeluaran belanja & master bahan autocomplete berhasil disimpan!');
    },
    onError: (err: Error) => showToast(err.message),
  });

  const closeOcrModal = () => {
    ocrAbortRef.current?.abort();
    ocrAbortRef.current = null;
    setOcrOpen(false);
    ocrMut.reset();
    saveExpenseMut.reset();
    setCompressNote('');
    setReceiptImagePath('');
    setMerchantName('');
    setReceiptDate(todayIsoWitaClient());
    setItems([{ ...EMPTY_ROW }]);
  };

  useDialogLightDismiss(ocrDialogRef, ocrOpen, closeOcrModal);

  const sandboxIncome = isPulled
    ? pulledOrders.filter((o) => o.status === 'CONFIRMED').reduce((s, o) => s + o.totalIdr, 0)
    : 0;
  const totalIncome = (data?.totalIncomeIdr ?? 0) + sandboxIncome;
  const totalExpense = data?.totalExpenseIdr ?? 0;
  const netMargin = totalIncome - totalExpense;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-widest uppercase text-[var(--accent-pandan)]">
            Buku Kas, Bahan Reusable & OCR Nota
          </p>
          <h1 className="page-headline mt-1 text-3xl">Keuangan & Scan Struk Pasar</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-testid="btn-open-ocr-modal"
            onClick={() => setOcrOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-pandan)] px-4 py-2 text-xs font-bold text-[var(--accent-pandan-ink)]"
          >
            <ScanLine className="h-4 w-4" />
            <span>Scan Struk / Catat Belanja</span>
          </button>
          <ApiContractDialog contractKey="ocrReceipt" />
        </div>
      </div>

      {/* Ringkasan Laba Bersih */}
      <section data-testid="finance-summary-cards" className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="tone-panel border border-[var(--divider-soft)] p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">Total Pemasukan</p>
          <p className="mt-2 font-serif text-3xl font-bold text-[var(--accent-pandan)]">{formatIdr(totalIncome)}</p>
        </div>
        <div className="tone-panel border border-[var(--divider-soft)] p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">Total Belanja Pasar</p>
          <p className="mt-2 font-serif text-3xl font-bold text-[var(--accent-spice)]">{formatIdr(totalExpense)}</p>
        </div>
        <div className="tone-band border border-[var(--divider-soft)] p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">Laba Bersih (Net Margin)</p>
          <p className="mt-2 font-serif text-3xl font-bold">{formatIdr(netMargin)}</p>
        </div>
      </section>

      {/* Riwayat Transaksi + Master Bahan Reusable */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="tone-panel border border-[var(--divider-soft)] p-5 lg:col-span-8">
          <h2 className="mb-4 font-serif text-xl font-bold">Arus Kas Terpadu</h2>
          <div className="space-y-2.5">
            {(data?.entries ?? []).map((entry) => (
              <div key={entry.id} className="tone-band flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <div>
                  <p className="font-semibold">{entry.title}</p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {entry.entryDate} · {entry.entryType === 'EXPENSE' ? `Nota ${entry.receiptType}` : 'Pesanan Disetujui'}
                  </p>
                </div>
                <span
                  className={`font-mono font-bold ${
                    entry.entryType === 'INCOME' ? 'text-[var(--accent-pandan)]' : 'text-[var(--accent-spice)]'
                  }`}
                >
                  {entry.entryType === 'INCOME' ? '+' : '-'} {formatIdr(entry.amountIdr)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="tone-panel border border-[var(--divider-soft)] p-5 lg:col-span-4">
          <h2 className="mb-2 font-serif text-xl font-bold">Master Bahan Autocomplete</h2>
          <p className="mb-4 text-xs text-[var(--ink-muted)]">
            Riwayat bahan baku reusable agar owner tidak mengetik ulang nama bahan setiap subuh.
          </p>
          <div className="space-y-2">
            {(data?.ingredients ?? []).map((ing) => (
              <div key={ing.id} className="tone-band flex items-center justify-between px-3 py-2 text-xs">
                <span className="font-semibold">{ing.displayName}</span>
                <span className="font-mono text-[var(--ink-muted)]">
                  {formatIdr(ing.lastUnitPriceIdr)}/{ing.defaultUnit}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Modal Scan Struk Pasar AI OCR (printed vs handwriting + Profil B <= 400 KB) */}
      <dialog ref={ocrDialogRef} closedby="any" aria-labelledby="ocr-modal-title" className="tf-dialog">
        <div className="flex items-center justify-between border-b border-[var(--divider-soft)] px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--accent-pandan)]">
              Profil WebP OCR ≤ 400 KB @ sisi terpanjang 1600px
            </p>
            <h2 id="ocr-modal-title" className="font-serif text-xl font-bold">
              Scan Nota Belanja & Koreksi Cepat
            </h2>
          </div>
          <button type="button" onClick={closeOcrModal} aria-label="Tutup modal OCR" className="p-1.5">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75dvh] space-y-4 overflow-y-auto p-5 text-xs" data-lenis-prevent="true">
          <div className="tone-band space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl bg-[var(--surface-step-2)] p-1 font-semibold">
                <button
                  type="button"
                  onClick={() => setReceiptType('handwriting')}
                  className={`rounded-lg px-3 py-1 ${
                    receiptType === 'handwriting' ? 'bg-[var(--accent-spice)] text-[var(--accent-spice-ink)]' : ''
                  }`}
                >
                  Nota Tulisan Tangan (handwriting)
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptType('printed')}
                  className={`rounded-lg px-3 py-1 ${
                    receiptType === 'printed' ? 'bg-[var(--accent-pandan)] text-[var(--accent-pandan-ink)]' : ''
                  }`}
                >
                  Struk Cetak (printed)
                </button>
              </div>

              <div className="flex items-center gap-2">
                <label
                  data-testid="btn-ocr-upload"
                  className={`inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-pandan-deep)] px-3 py-2 font-bold text-[#f6e6b4] transition ${
                    ocrMut.isPending ? 'cursor-wait opacity-75' : 'cursor-pointer hover:opacity-95'
                  }`}
                >
                  {ocrMut.isPending ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Memproses OCR...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-3.5 w-3.5" />
                      <span>Unggah Foto Nota</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={ocrMut.isPending}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) ocrMut.mutate(f);
                    }}
                  />
                </label>
              </div>
            </div>

            {compressNote && (
              <p className="font-semibold text-[var(--accent-pandan)]">
                Kompresi OCR aktif: {compressNote}
              </p>
            )}

            {ocrMut.isPending && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-2 rounded-xl border border-[var(--accent-pandan)]/30 bg-[var(--surface-tint-emerald)] px-3 py-2 text-[11px] font-semibold text-[var(--accent-pandan)]"
              >
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                <span>Sedang membaca foto nota dengan AI OCR, mohon tunggu sebentar...</span>
              </div>
            )}

            {ocrMut.isError && (
              <div
                role="alert"
                data-testid="ocr-error-banner"
                className="flex items-start gap-2.5 rounded-xl border border-amber-500/50 bg-[var(--surface-tint-spice)] p-3 text-[11px] text-[var(--ink-primary)]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-spice)]" />
                <div className="space-y-1">
                  <p className="font-bold text-[var(--accent-spice)]">
                    Layanan scan OCR otomatis sedang tidak dapat digunakan
                  </p>
                  <p className="text-[var(--ink-muted)]">
                    Detail: {ocrMut.error?.message || 'Gagal menghubungi layanan OCR / AI.'}
                  </p>
                  <p className="font-semibold">
                    Silakan langsung isi nota secara manual pada form belanja di bawah ini (Nama Toko,
                    Tanggal Belanja, dan baris item + Tambah Baris → Simpan Pengeluaran).
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="font-semibold">
              Nama Toko / Lapak Pasar
              <input
                type="text"
                value={merchantName}
                onChange={(e) => setMerchantName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
              />
            </label>
            <label className="font-semibold">
              Tanggal Belanja
              <input
                type="date"
                value={receiptDate}
                onChange={(e) => setReceiptDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
              />
            </label>
          </div>

          <datalist id="tf-ingredients-datalist">
            {(data?.ingredients ?? []).map((ing) => (
              <option key={ing.id} value={ing.displayName} />
            ))}
          </datalist>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                Baris Item Belanja (Editable)
              </span>
              <button
                type="button"
                onClick={() => setItems([...items, { ...EMPTY_ROW }])}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-tint-emerald)] px-2.5 py-1 font-bold text-[var(--accent-pandan)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Baris</span>
              </button>
            </div>

            {items.map((row, idx) => (
              <div key={idx} className="tone-band grid grid-cols-12 items-center gap-2 p-2.5">
                <input
                  type="text"
                  list="tf-ingredients-datalist"
                  placeholder="Nama bahan"
                  value={row.ingredientName}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...row, ingredientName: e.target.value };
                    setItems(next);
                  }}
                  className="col-span-4 rounded-lg border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-2 py-1.5 text-xs font-semibold"
                />
                <input
                  type="number"
                  min={0.1}
                  step={0.1}
                  value={row.qty}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...row, qty: Number(e.target.value) || 0 };
                    setItems(next);
                  }}
                  className="col-span-2 rounded-lg border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-2 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={row.unit}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...row, unit: e.target.value };
                    setItems(next);
                  }}
                  className="col-span-2 rounded-lg border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-2 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  value={row.unitPriceIdr}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...row, unitPriceIdr: Number(e.target.value) || 0 };
                    setItems(next);
                  }}
                  className="col-span-2 rounded-lg border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-2 py-1.5 text-xs font-mono"
                />
                <div className="col-span-2 flex items-center justify-end gap-1">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      row.confidence < 0.8
                        ? 'bg-[var(--surface-tint-spice)] text-[var(--accent-spice)]'
                        : 'bg-[var(--surface-tint-emerald)] text-[var(--accent-pandan)]'
                    }`}
                    title="Skor Kepercayaan OCR"
                  >
                    {Math.round(row.confidence * 100)}%
                  </span>
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setItems(items.filter((_, i) => i !== idx))}
                      className="p-1 text-[var(--accent-danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {saveExpenseMut.isError && (
            <div
              role="alert"
              data-testid="save-expense-error-banner"
              className="flex items-start gap-2 rounded-xl border border-rose-500/50 bg-rose-500/10 p-3 text-[11px] font-semibold text-[var(--accent-danger)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Gagal menyimpan pengeluaran:{' '}
                {saveExpenseMut.error?.message || 'Periksa kembali isian form belanja.'}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-[var(--divider-soft)] pt-3">
            <span className="text-sm font-bold">
              Total Nota: {formatIdr(items.reduce((s, it) => s + it.qty * it.unitPriceIdr, 0))}
            </span>
            <button
              type="button"
              data-testid="btn-ocr-save-expense"
              onClick={() => saveExpenseMut.mutate()}
              disabled={saveExpenseMut.isPending}
              className="rounded-xl bg-[var(--accent-pandan)] px-4 py-2 text-xs font-bold text-[var(--accent-pandan-ink)]"
            >
              {saveExpenseMut.isPending ? 'Menyimpan...' : 'Simpan Pengeluaran'}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}