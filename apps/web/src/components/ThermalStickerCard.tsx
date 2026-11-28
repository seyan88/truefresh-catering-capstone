import type { ThermalLabelItem } from '../lib/thermalLabels';

interface ThermalStickerCardProps {
  label: ThermalLabelItem;
  offsetX?: number;
  offsetY?: number;
  widthMm?: number;
  heightMm?: number;
}

function buildDeterministicBars(seed: string): Array<{ x: number; w: number }> {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: Array<{ x: number; w: number }> = [];
  let cursor = 0;
  for (let i = 0; i < 20; i++) {
    hash = Math.imul(hash ^ (i + 7), 16777619);
    const barW = ((hash >>> 0) % 2) === 0 ? 2 : 1;
    const gap = (((hash >>> 3) % 2) === 0 ? 1 : 2);
    bars.push({ x: cursor, w: barW });
    cursor += barW + gap;
  }
  return bars;
}

export function ThermalStickerCard({
  label,
  offsetX = 0,
  offsetY = 0,
  widthMm = 70,
  heightMm = 50,
}: ThermalStickerCardProps) {
  const notes = [label.permanentDietaryNote, label.daySpecialNote, label.generalNote]
    .filter(Boolean)
    .join(', ');
  const isLarge = widthMm >= 95;
  const seed = `${label.orderId}-${label.itemIndex}`;
  const bars = buildDeterministicBars(seed);
  const shortCode = seed.replace(/[^a-zA-Z0-9]/g, '').slice(-8).toUpperCase() || 'TFC001';
  const svgWidth = (bars[bars.length - 1]?.x ?? 46) + 3;

  return (
    <article
      className="thermal-sticker-page shrink-0 overflow-hidden rounded-sm border border-neutral-400 bg-white text-black print:rounded-none print:border-none"
      style={{
        width: `${widthMm}mm`,
        height: `${heightMm}mm`,
      }}
    >
      {/* Wrapper isi stiker: hanya bagian ini yang bergeser oleh kalibrasi, kertas luar tetap diam & terpotong rapi */}
      <div
        className="h-full w-full p-[2mm]"
        style={{
          transform: `translate(${offsetX}mm, ${offsetY}mm)`,
        }}
      >
        <div className="flex h-full w-full flex-col border-[1.5px] border-black bg-white text-black">
          {/* Baris 1: Header Resi Monokrom */}
          <div className="flex items-center justify-between gap-1 bg-black px-2 py-0.5 text-white">
            <span className={isLarge ? 'text-[10.5px] font-extrabold tracking-wide uppercase' : 'text-[8.5px] font-extrabold tracking-wide uppercase'}>
              TRUE FRESH CATERING
            </span>
            <span className={isLarge ? 'font-mono text-[9.5px] font-bold' : 'font-mono text-[8px] font-bold'}>
              SESI {label.deliverySlot} | {label.serviceDate}
            </span>
          </div>

          {/* Baris 2: Penerima & Kotak Jumlah Porsi */}
          <div className="grid grid-cols-[1fr_auto] border-b border-black">
            <div className="min-w-0 px-1.5 py-1">
              <p className="text-[7.5px] font-bold tracking-wider text-neutral-600 uppercase">Penerima</p>
              <p className={isLarge ? 'truncate text-[13px] font-extrabold leading-tight uppercase' : 'truncate text-[10.5px] font-extrabold leading-tight uppercase'}>
                {label.customerName}
              </p>
              {label.phone && (
                <p className={isLarge ? 'font-mono text-[10px] font-semibold' : 'font-mono text-[8px] font-semibold'}>
                  HP: {label.phone}
                </p>
              )}
            </div>
            <div className="flex min-w-[16mm] flex-col items-center justify-center border-l border-black bg-black px-2 py-1 text-white">
              <span className={isLarge ? 'font-mono text-[13px] font-extrabold leading-none' : 'font-mono text-[10.5px] font-extrabold leading-none'}>
                {label.quantity} BOX
              </span>
              {label.itemTotal > 1 && (
                <span className="mt-0.5 font-mono text-[7.5px] font-bold text-neutral-200">
                  Stiker {label.itemIndex}/{label.itemTotal}
                </span>
              )}
            </div>
          </div>

          {/* Baris 3: Paket & Alamat Pengiriman */}
          <div className="flex-1 border-b border-dashed border-black px-1.5 py-1">
            <p className={isLarge ? 'text-[12px] font-extrabold leading-snug' : 'text-[10px] font-extrabold leading-snug'}>
              PAKET: {label.packageName}
            </p>
            <p className={isLarge ? 'mt-0.5 line-clamp-3 text-[10px] leading-tight text-neutral-800' : 'mt-0.5 line-clamp-2 text-[8.5px] leading-tight text-neutral-800'}>
              ALAMAT: {label.address || 'Denpasar, Bali'}
            </p>
          </div>

          {/* Baris 4: Catatan & Barcode Monokrom */}
          <div className="flex items-end justify-between gap-2 px-1.5 py-1">
            <div className="min-w-0 flex-1">
              <p className={isLarge ? 'line-clamp-2 text-[9.5px] leading-tight' : 'line-clamp-2 text-[8px] leading-tight'}>
                <span className="font-extrabold uppercase">Catatan: </span>
                <span>{notes || 'Standar paket'}</span>
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end">
              <svg
                aria-hidden="true"
                width={isLarge ? 72 : 54}
                height={isLarge ? 18 : 14}
                viewBox={`0 0 ${svgWidth} 14`}
                className="block"
              >
                {bars.map((b, idx) => (
                  <rect key={idx} x={b.x} y={0} width={b.w} height={14} fill="#000000" />
                ))}
              </svg>
              <span className="font-mono text-[7px] font-bold tracking-wider">#{shortCode}</span>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
