import type { ThermalLabelItem } from './thermalLabels';

const MM_TO_PT = 72 / 25.4;

function mm(val: number): number {
  return Number((val * MM_TO_PT).toFixed(2));
}

function sanitizePdfText(raw: string): string {
  const asciiOnly = raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return asciiOnly.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrapLines(raw: string, maxCharsPerLine: number, maxLines: number): string[] {
  const clean = raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return [];

  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
      continue;
    }
    if (current) {
      lines.push(current);
      current = word.slice(0, maxCharsPerLine);
    } else {
      lines.push(word.slice(0, maxCharsPerLine));
      current = '';
    }
    if (lines.length >= maxLines) {
      return lines.slice(0, maxLines);
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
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
    const barW = ((hash >>> 0) % 2) === 0 ? 1.8 : 0.9;
    const gap = ((hash >>> 3) % 2) === 0 ? 1.0 : 1.7;
    bars.push({ x: Number(cursor.toFixed(2)), w: barW });
    cursor += barW + gap;
  }
  return bars;
}

function drawTextCmd(
  font: 'F1' | 'F2' | 'F3',
  sizePt: number,
  xPt: number,
  yPt: number,
  text: string,
  rgb: '0 0 0' | '1 1 1' = '0 0 0',
): string {
  return `BT /${font} ${sizePt} Tf ${rgb} rg 1 0 0 1 ${xPt.toFixed(2)} ${yPt.toFixed(2)} Tm (${sanitizePdfText(text)}) Tj ET`;
}

function buildStickerPageStream(
  label: ThermalLabelItem,
  opts: { widthMm: number; heightMm: number; offsetX: number; offsetY: number },
): string {
  const { widthMm, heightMm, offsetX, offsetY } = opts;
  const isLarge = widthMm >= 95;
  const pageW = mm(widthMm);
  const pageH = mm(heightMm);
  const pad = mm(2);
  const innerW = pageW - pad * 2;
  const innerH = pageH - pad * 2;
  const dxPt = mm(offsetX);
  const dyPt = -mm(offsetY);

  const headerH = isLarge ? mm(7) : mm(5.2);
  const recipientRowH = isLarge ? mm(17) : mm(11.5);
  const footerH = isLarge ? mm(14.5) : mm(10.2);

  const left = pad;
  const bottom = pad;
  const top = bottom + innerH;
  const headerBottom = top - headerH;
  const recipientBottom = headerBottom - recipientRowH;
  const footerTop = bottom + footerH;

  const boxColW = isLarge ? mm(25) : mm(18);
  const boxColX = left + innerW - boxColW;

  const cmds: string[] = [];
  cmds.push('q');
  cmds.push(`0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)} re W n`);
  if (dxPt !== 0 || dyPt !== 0) {
    cmds.push(`1 0 0 1 ${dxPt.toFixed(2)} ${dyPt.toFixed(2)} cm`);
  }

  // Outer Resi border (1.2pt solid black) + white fill
  cmds.push(`1 1 1 rg 0 0 0 RG 1.2 w ${left.toFixed(2)} ${bottom.toFixed(2)} ${innerW.toFixed(2)} ${innerH.toFixed(2)} re B`);

  // Header hitam brand
  cmds.push(`0 0 0 rg ${left.toFixed(2)} ${headerBottom.toFixed(2)} ${innerW.toFixed(2)} ${headerH.toFixed(2)} re f`);
  const headerFontSize = isLarge ? 9.5 : 7.2;
  const headerTextY = headerBottom + (headerH - headerFontSize) / 2 + 1;
  cmds.push(drawTextCmd('F2', headerFontSize, left + 5, headerTextY, 'TRUE FRESH CATERING', '1 1 1'));

  const slotDateText = `SESI ${label.deliverySlot} | ${label.serviceDate}`;
  const slotFontSize = isLarge ? 8 : 6.2;
  const estSlotWidth = slotDateText.length * slotFontSize * 0.6;
  cmds.push(
    drawTextCmd(
      'F3',
      slotFontSize,
      Math.max(left + innerW * 0.48, left + innerW - estSlotWidth - 5),
      headerTextY,
      slotDateText,
      '1 1 1',
    ),
  );

  // Baris Penerima + Kotak Jumlah BOX
  cmds.push(`0 0 0 RG 0.8 w ${left.toFixed(2)} ${recipientBottom.toFixed(2)} m ${(left + innerW).toFixed(2)} ${recipientBottom.toFixed(2)} l S`);
  cmds.push(`0 0 0 rg ${boxColX.toFixed(2)} ${recipientBottom.toFixed(2)} ${boxColW.toFixed(2)} ${recipientRowH.toFixed(2)} re f`);

  cmds.push(drawTextCmd('F2', isLarge ? 6.8 : 5.4, left + 5, headerBottom - (isLarge ? 9 : 7), 'PENERIMA', '0 0 0'));
  const maxNameChars = isLarge ? 30 : 22;
  const nameText = label.customerName.toUpperCase().slice(0, maxNameChars);
  cmds.push(
    drawTextCmd(
      'F2',
      isLarge ? 11.5 : 9,
      left + 5,
      headerBottom - (isLarge ? 22 : 17),
      nameText,
      '0 0 0',
    ),
  );
  if (label.phone) {
    cmds.push(
      drawTextCmd(
        'F3',
        isLarge ? 8.2 : 6.4,
        left + 5,
        recipientBottom + (isLarge ? 5 : 3.5),
        `HP: ${label.phone.slice(0, 18)}`,
        '0 0 0',
      ),
    );
  }

  // Teks jumlah BOX di kotak hitam kanan
  const boxText = `${label.quantity} BOX`;
  const boxFont = isLarge ? 11.5 : 9.2;
  const boxEstW = boxText.length * boxFont * 0.6;
  const boxTextX = boxColX + Math.max(3, (boxColW - boxEstW) / 2);
  const boxTextY = label.itemTotal > 1 ? recipientBottom + recipientRowH * 0.52 : recipientBottom + recipientRowH * 0.36;
  cmds.push(drawTextCmd('F3', boxFont, boxTextX, boxTextY, boxText, '1 1 1'));

  if (label.itemTotal > 1) {
    const stikerSeq = `Stiker ${label.itemIndex}/${label.itemTotal}`;
    const seqFont = isLarge ? 7 : 5.8;
    const seqEstW = stikerSeq.length * seqFont * 0.6;
    cmds.push(
      drawTextCmd(
        'F3',
        seqFont,
        boxColX + Math.max(2, (boxColW - seqEstW) / 2),
        recipientBottom + (isLarge ? 6 : 4),
        stikerSeq,
        '1 1 1',
      ),
    );
  }

  // Baris Paket & Alamat
  const pkgY = recipientBottom - (isLarge ? 14 : 11);
  cmds.push(drawTextCmd('F2', isLarge ? 10.5 : 8.5, left + 5, pkgY, `PAKET: ${label.packageName}`, '0 0 0'));

  const addrLines = wrapLines(
    `ALAMAT: ${label.address || 'Denpasar, Bali'}`,
    isLarge ? 54 : 39,
    isLarge ? 3 : 2,
  );
  const addrFont = isLarge ? 8.5 : 6.8;
  const addrLead = isLarge ? 10.5 : 8.2;
  addrLines.forEach((line, idx) => {
    const y = pkgY - (isLarge ? 12 : 9.5) - idx * addrLead;
    if (y > footerTop + 4) {
      cmds.push(drawTextCmd('F1', addrFont, left + 5, y, line, '0 0 0'));
    }
  });

  // Garis pemisah putus-putus sebelum Catatan & Barcode
  cmds.push(`0 0 0 RG 0.7 w [2 2] 0 d ${left.toFixed(2)} ${footerTop.toFixed(2)} m ${(left + innerW).toFixed(2)} ${footerTop.toFixed(2)} l S [] 0 d`);

  // Catatan di sisi kiri bawah
  const notes = [label.permanentDietaryNote, label.daySpecialNote, label.generalNote]
    .filter(Boolean)
    .join(', ');
  const noteLines = wrapLines(
    `CATATAN: ${notes || 'Standar paket'}`,
    isLarge ? 36 : 26,
    2,
  );
  const noteFont = isLarge ? 8 : 6.4;
  const noteLead = isLarge ? 9.5 : 7.5;
  noteLines.forEach((line, idx) => {
    cmds.push(drawTextCmd(idx === 0 ? 'F2' : 'F1', noteFont, left + 5, footerTop - 10 - idx * noteLead, line, '0 0 0'));
  });

  // Barcode monokrom + kode pendek di pojok kanan bawah
  const seed = `${label.orderId}-${label.itemIndex}`;
  const bars = buildDeterministicBars(seed);
  const shortCode = `#${seed.replace(/[^a-zA-Z0-9]/g, '').slice(-8).toUpperCase() || 'TFC001'}`;
  const barScale = isLarge ? 1.25 : 0.92;
  const totalBarW = ((bars[bars.length - 1]?.x ?? 42) + 2) * barScale;
  const barStartX = left + innerW - 5 - totalBarW;
  const barY = bottom + (isLarge ? 10.5 : 8.5);
  const barH = isLarge ? 16 : 12;

  for (const b of bars) {
    const bx = barStartX + b.x * barScale;
    const bw = b.w * barScale;
    cmds.push(`0 0 0 rg ${bx.toFixed(2)} ${barY.toFixed(2)} ${bw.toFixed(2)} ${barH.toFixed(2)} re f`);
  }
  cmds.push(drawTextCmd('F3', isLarge ? 6.5 : 5.4, barStartX, bottom + 2.8, shortCode, '0 0 0'));

  cmds.push('Q');
  return cmds.join('\n');
}

function buildCalibrationPageStream(opts: {
  widthMm: number;
  heightMm: number;
  offsetX: number;
  offsetY: number;
}): string {
  const { widthMm, heightMm, offsetX, offsetY } = opts;
  const pageW = mm(widthMm);
  const pageH = mm(heightMm);
  const pad = mm(2.5);
  const dxPt = mm(offsetX);
  const dyPt = -mm(offsetY);

  const cmds: string[] = [];
  cmds.push('q');
  cmds.push(`0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)} re W n`);
  if (dxPt !== 0 || dyPt !== 0) {
    cmds.push(`1 0 0 1 ${dxPt.toFixed(2)} ${dyPt.toFixed(2)} cm`);
  }

  cmds.push(
    `1 1 1 rg 0 0 0 RG 1 w [3 2] 0 d ${pad.toFixed(2)} ${pad.toFixed(2)} ${(pageW - pad * 2).toFixed(2)} ${(pageH - pad * 2).toFixed(2)} re B [] 0 d`,
  );
  cmds.push(`0 0 0 RG 0.5 w ${pad.toFixed(2)} ${(pageH / 2).toFixed(2)} m ${(pageW - pad).toFixed(2)} ${(pageH / 2).toFixed(2)} l S`);
  cmds.push(`0 0 0 RG 0.5 w ${(pageW / 2).toFixed(2)} ${pad.toFixed(2)} m ${(pageW / 2).toFixed(2)} ${(pageH - pad).toFixed(2)} l S`);

  cmds.push(drawTextCmd('F2', 8.5, pad + 10, pageH / 2 + 12, `TRUE FRESH KALIBRASI ${widthMm} x ${heightMm} mm`, '0 0 0'));
  cmds.push(drawTextCmd('F3', 7.5, pad + 10, pageH / 2 - 14, `Offset X=${offsetX.toFixed(1)}mm | Y=${offsetY.toFixed(1)}mm`, '0 0 0'));
  cmds.push('Q');
  return cmds.join('\n');
}

function assemblePdfBytes(pageStreams: string[], widthMm: number, heightMm: number): Uint8Array {
  const pageW = mm(widthMm).toFixed(2);
  const pageH = mm(heightMm).toFixed(2);
  const encoder = new TextEncoder();

  const objects: string[] = [];
  const pageCount = Math.max(1, pageStreams.length);
  // 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold, 5: F3 Courier-Bold
  // Pages start at obj 6: (pageObj, contentObj) pairs -> page index i => pageObj = 6 + i*2, contentObj = 7 + i*2
  const pageIds: number[] = [];
  for (let i = 0; i < pageCount; i++) {
    pageIds.push(6 + i * 2);
  }

  objects[1] = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>\nendobj\n`;
  objects[3] = '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n';
  objects[4] = '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n';
  objects[5] = '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>\nendobj\n';

  for (let i = 0; i < pageCount; i++) {
    const pageObjId = 6 + i * 2;
    const contentObjId = 7 + i * 2;
    const stream = pageStreams[i] ?? '';
    const streamByteLen = encoder.encode(stream).length;
    objects[pageObjId] =
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`;
    objects[contentObjId] =
      `${contentObjId} 0 obj\n<< /Length ${streamByteLen} >>\nstream\n${stream}\nendstream\nendobj\n`;
  }

  const header = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const chunks: Uint8Array[] = [encoder.encode(header)];
  let byteOffset = chunks[0].length;
  const offsets: number[] = [0];

  for (let id = 1; id < objects.length; id++) {
    offsets[id] = byteOffset;
    const bytes = encoder.encode(objects[id]);
    chunks.push(bytes);
    byteOffset += bytes.length;
  }

  const xrefOffset = byteOffset;
  let xref = `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) {
    xref += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(encoder.encode(xref + trailer));

  const totalLen = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}

/**
 * Menghasilkan Blob PDF 1.4 berukuran eksak kertas thermal (70x50 mm atau 100x75 mm),
 * 1 stiker per halaman PDF, tanpa header URL/tanggal browser.
 */
export function generateThermalLabelsPdfBlob(
  labels: ThermalLabelItem[],
  opts: { widthMm: number; heightMm: number; offsetX: number; offsetY: number },
): Blob {
  const streams = labels.map((lbl) => buildStickerPageStream(lbl, opts));
  const bytes = assemblePdfBytes(streams, opts.widthMm, opts.heightMm);
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}

export function generateCalibrationGridPdfBlob(opts: {
  widthMm: number;
  heightMm: number;
  offsetX: number;
  offsetY: number;
}): Blob {
  const bytes = assemblePdfBytes([buildCalibrationPageStream(opts)], opts.widthMm, opts.heightMm);
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}
