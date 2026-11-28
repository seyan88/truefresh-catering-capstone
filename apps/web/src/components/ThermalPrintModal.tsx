import { useEffect, useRef, useState } from 'react';
import { Download, ExternalLink, Printer, X } from 'lucide-react';
import { useDialogLightDismiss } from '../lib/useDialogLightDismiss';

interface ThermalPrintModalProps {
  open: boolean;
  title: string;
  filename: string;
  widthMm: number;
  heightMm: number;
  pageCount: number;
  pdfBlob: Blob | null;
  onClose: () => void;
}

export function ThermalPrintModal({
  open,
  title,
  filename,
  widthMm,
  heightMm,
  pageCount,
  pdfBlob,
  onClose,
}: ThermalPrintModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  useDialogLightDismiss(dialogRef, open, onClose);

  useEffect(() => {
    if (!pdfBlob) {
      setPdfUrl(null);
      return;
    }
    const url = URL.createObjectURL(pdfBlob);
    setPdfUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [pdfBlob]);

  const handlePrintPdf = () => {
    const win = iframeRef.current?.contentWindow;
    if (win) {
      try {
        win.focus();
        win.print();
        return;
      } catch {
        // Fallback membuka tab PDF langsung jika iframe print diblokir browser
      }
    }
    if (pdfUrl) {
      window.open(pdfUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="thermal-pdf-modal-title"
      data-testid="thermal-pdf-modal"
      className="tf-dialog"
      style={{ maxInlineSize: 'min(95vw, 760px)' }}
    >
      <div className="flex items-center justify-between gap-3 border-b border-[var(--divider-soft)] px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="thermal-pdf-modal-title" className="font-serif text-lg font-bold">
              {title}
            </h2>
            <span
              data-testid="thermal-pdf-badge"
              className="rounded-full bg-[var(--surface-tint-emerald)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[var(--accent-pandan)]"
            >
              {widthMm}x{heightMm} mm · {pageCount} Halaman PDF
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            Siap cetak ke printer thermal atau unduh PDF untuk aplikasi resi Bluetooth/USB.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pratinjau resi"
          className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-step-1)] hover:text-[var(--ink-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-3 p-5">
        {pdfUrl ? (
          <iframe
            ref={iframeRef}
            src={pdfUrl}
            title={title}
            data-testid="thermal-pdf-iframe"
            className="h-[54dvh] w-full rounded-xl border border-[var(--divider-soft)] bg-neutral-200"
          />
        ) : (
          <div className="tone-band flex h-[40dvh] items-center justify-center text-xs text-[var(--ink-muted)]">
            Menyiapkan dokumen resi PDF
          </div>
        )}

        <p className="tone-band px-3.5 py-2.5 text-[11px] leading-relaxed text-[var(--ink-muted)]">
          Dokumen ini dibuat dalam ukuran kertas thermal asli <strong>{widthMm}x{heightMm} mm</strong> tanpa tanggal maupun URL browser. Gunakan <strong>Print Resi Thermal</strong> untuk langsung mencetak, atau <strong>Unduh PDF</strong> untuk dikirim ke driver printer thermal (Xprinter, Blueprint, RawBT).
        </p>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          {pdfUrl && (
            <>
              <a
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="btn-modal-open-pdf-tab"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface-step-1)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--surface-tint-emerald)]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Buka Tab PDF</span>
              </a>
              <a
                href={pdfUrl}
                download={filename}
                data-testid="btn-modal-download-pdf"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface-step-1)] px-3.5 py-2 text-xs font-bold text-[var(--ink-primary)] hover:bg-[var(--surface-tint-emerald)]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Unduh PDF ({widthMm}x{heightMm}mm)</span>
              </a>
            </>
          )}
          <button
            type="button"
            disabled={!pdfUrl}
            data-testid="btn-modal-print-pdf"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-pandan)] px-4 py-2 text-xs font-bold text-[var(--accent-pandan-ink)] disabled:opacity-45"
          >
            <Printer className="h-4 w-4" />
            <span>Print Resi Thermal</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}
