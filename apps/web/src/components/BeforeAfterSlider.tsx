import { useState } from 'react';

interface BeforeAfterSliderProps {
  beforeUrl: string;
  afterUrl: string;
  beforeMeta?: string;
  afterMeta?: string;
}

export function BeforeAfterSlider({ beforeUrl, afterUrl, beforeMeta, afterMeta }: BeforeAfterSliderProps) {
  const [splitPct, setSplitPct] = useState(50);

  return (
    <div className="space-y-2">
      <div
        className="relative overflow-hidden rounded-xl border border-[var(--divider-soft)] select-none"
        style={{ aspectRatio: '16 / 10', backgroundColor: 'var(--surface-step-1)' }}
      >
        <img
          src={afterUrl}
          alt="Tampilan After revisi"
          className="absolute inset-0 h-full w-full object-contain"
          loading="lazy"
        />
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
        >
          <img
            src={beforeUrl}
            alt="Tampilan Before revisi"
            className="h-full w-full object-contain"
            loading="lazy"
          />
        </div>
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-[var(--accent-gold)]"
          style={{ left: `${splitPct}%` }}
        />
        <span className="absolute left-2 top-2 rounded-md bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-white">
          BEFORE {beforeMeta ? `(${beforeMeta})` : ''}
        </span>
        <span className="absolute right-2 top-2 rounded-md bg-emerald-900/85 px-2 py-0.5 text-[11px] font-semibold text-amber-100">
          AFTER {afterMeta ? `(${afterMeta})` : ''}
        </span>
      </div>
      <label className="flex items-center gap-3 text-xs text-[var(--ink-muted)]">
        <span>Geser Before / After:</span>
        <input
          type="range"
          min={5}
          max={95}
          value={splitPct}
          onChange={(e) => setSplitPct(Number(e.target.value))}
          aria-label="Geser perbandingan gambar Before dan After"
          className="w-full accent-[var(--accent-pandan)]"
        />
        <span className="w-9 text-right font-mono">{splitPct}%</span>
      </label>
    </div>
  );
}
