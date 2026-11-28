import { useRef, useState } from 'react';
import { Check, Code2, Copy, X } from 'lucide-react';
import { API_CONTRACT_SAMPLES } from '@truefresh/shared';
import { useDialogLightDismiss } from '../lib/useDialogLightDismiss';

type ContractKey = keyof typeof API_CONTRACT_SAMPLES;

interface ApiContractDialogProps {
  contractKey: ContractKey;
  buttonLabel?: string;
}

export function ApiContractDialog({ contractKey, buttonLabel = 'Lihat JSON Contract' }: ApiContractDialogProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  useDialogLightDismiss(dialogRef, open, () => setOpen(false));

  const sample = API_CONTRACT_SAMPLES[contractKey];
  const formattedJson = JSON.stringify(sample, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-1)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] transition hover:border-[var(--accent-pandan)]"
      >
        <Code2 className="h-4 w-4 text-[var(--accent-pandan)]" />
        <span>{buttonLabel}</span>
      </button>

      <dialog
        ref={dialogRef}
        closedby="any"
        aria-labelledby={`contract-title-${contractKey}`}
        className="tf-dialog"
      >
        <div className="flex items-center justify-between border-b border-[var(--divider-soft)] px-5 py-4">
          <div>
            <p className="text-[11px] font-bold tracking-widest uppercase text-[var(--accent-pandan)]">
              {sample.ownerPath}
            </p>
            <h3 id={`contract-title-${contractKey}`} className="font-mono text-sm font-bold">
              {sample.endpoint}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--surface-step-1)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--surface-tint-emerald)]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Disalin' : 'Salin JSON'}</span>
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup dialog kontrak"
              className="rounded-lg p-1.5 hover:bg-[var(--surface-step-1)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="max-h-[68dvh] overflow-y-auto p-5">
          <pre className="overflow-x-auto rounded-xl bg-[var(--surface-step-1)] p-4 font-mono text-xs leading-relaxed text-[var(--ink-primary)]">
            {formattedJson}
          </pre>
        </div>
      </dialog>
    </>
  );
}
