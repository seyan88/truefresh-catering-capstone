import {
  DEFAULT_PACKAGE_PRICES,
  type DeliverySlot,
  type PackageName,
} from '@truefresh/shared';

export interface ParsedWaFormItem {
  packageName: PackageName;
  quantity: number;
  unitPriceIdr: number;
}

export interface ParsedWaFormResult {
  customerName: string;
  phone: string;
  address: string;
  deliveryDate: string;
  deliverySlot: DeliverySlot;
  ongkirIdr: number | null;
  specialNotes: string;
  items: ParsedWaFormItem[];
  detectedFields: string[];
}

export const WA_ORDER_FORM_PLACEHOLDER = `Untuk Order, Silahkan Isi Form Order Berikut Kak.. 🙏

Nama penerima : Budi Santoso
Alamat :
(Alamat Tolong Tulis Dengan Lengkap, No.Rumah, Ancer2, dan share lokasi)
Jl. Teuku Umar Barat No. 88, Denpasar (depan minimarket)

No.Tlp : 081234567890

Orderan :
(untuk catering, silahkan isi tanggal pengiriman dan jumlah porsi dan paket yg dipilih)
2026-11-29 siang 4 Paket Keluarga sambal pisah

ongkir sesuai jarak : 15000`;

export const WA_ORDER_FORM_SAMPLE = `Untuk Order, Silahkan Isi Form Order Berikut Kak.. 🙏

Nama penerima : Ibu Dewi Lestari

Alamat :
(Alamat Tolong Tulis Dengan Lengkap, No.Rumah, Ancer2, dan share lokasi)
Jl. Tukad Yeh Aya No. 105, Panjer, Denpasar Selatan (pagar hitam sebelah apotek)

No.Tlp : 081337908812

Orderan :
(untuk catering, silahkan isi tanggal pengiriman dan jumlah porsi dan paket yg dipilih)
Tanggal 2026-11-29 siang, 3 Paket Keluarga + 2 Nasi kotak, sambal dipisah

ongkir sesuai jarak : 15000`;

type SectionKey = 'header' | 'name' | 'address' | 'phone' | 'order' | 'ongkir' | 'notes';

function normalizePackageName(raw: string): PackageName {
  const lower = raw.toLowerCase();
  if (lower.includes('keluarga')) return 'Paket Keluarga';
  if (lower.includes('hemat')) return 'Paket Super Hemat';
  return 'Nasi kotak';
}

function isParentheticalHelperLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (/^\([^)]*\)$/.test(trimmed)) return true;
  if (/^\(alamat tolong tulis|\(untuk catering/i.test(trimmed)) return true;
  if (/^untuk order,\s*silahkan isi form/i.test(trimmed)) return true;
  return false;
}

function detectSlotFromText(text: string): DeliverySlot {
  if (/\bsore\b/i.test(text)) return 'SORE';
  if (/\bsiang\b/i.test(text)) return 'SIANG';
  if (/\bpagi\b/i.test(text)) return 'PAGI';
  const timeMatch = text.match(/(?:jam|pukul)\s*(\d{1,2})/i);
  if (timeMatch) {
    const hour = Number.parseInt(timeMatch[1], 10);
    if (hour >= 15) return 'SORE';
    if (hour >= 11) return 'SIANG';
  }
  return 'PAGI';
}

function normalizeDateString(text: string, fallbackDate: string): string {
  const isoMatch = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];

  const dmyMatch = text.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})\b/);
  if (dmyMatch) {
    const dd = dmyMatch[1].padStart(2, '0');
    const mm = dmyMatch[2].padStart(2, '0');
    return `${dmyMatch[3]}-${mm}-${dd}`;
  }
  return fallbackDate;
}

function extractItemsFromOrderBlock(orderText: string): ParsedWaFormItem[] {
  const found: ParsedWaFormItem[] = [];
  const consumedSpans: Array<[number, number]> = [];

  const pkgPattern = /(Paket\s+Keluarga|Paket\s+Super\s+Hemat|Nasi\s+kotak|Paket\s+Hemat)/gi;
  const beforeRe = /(\d+)\s*(?:x|box|porsi|pax)?\s*(Paket\s+Keluarga|Paket\s+Super\s+Hemat|Nasi\s+kotak|Paket\s+Hemat)/gi;
  let m: RegExpExecArray | null;

  while ((m = beforeRe.exec(orderText)) !== null) {
    const qty = Math.max(1, Number.parseInt(m[1], 10));
    const pkg = normalizePackageName(m[2]);
    found.push({
      packageName: pkg,
      quantity: qty,
      unitPriceIdr: DEFAULT_PACKAGE_PRICES[pkg],
    });
    consumedSpans.push([m.index, m.index + m[0].length]);
  }

  const afterRe = /(Paket\s+Keluarga|Paket\s+Super\s+Hemat|Nasi\s+kotak|Paket\s+Hemat)\s*[:\-]?\s*(\d+)\s*(?:x|box|porsi|pax)?/gi;
  while ((m = afterRe.exec(orderText)) !== null) {
    const start = m.index;
    const end = start + m[0].length;
    const overlaps = consumedSpans.some(([s, e]) => start < e && end > s);
    if (overlaps) continue;
    const pkg = normalizePackageName(m[1]);
    const qty = Math.max(1, Number.parseInt(m[2], 10));
    found.push({
      packageName: pkg,
      quantity: qty,
      unitPriceIdr: DEFAULT_PACKAGE_PRICES[pkg],
    });
    consumedSpans.push([start, end]);
  }

  if (found.length === 0) {
    const pkgOnly = orderText.match(pkgPattern);
    const qtyOnly = orderText.match(/(\d+)\s*(?:box|porsi|pax)\b/i);
    if (pkgOnly || qtyOnly) {
      const pkg = pkgOnly ? normalizePackageName(pkgOnly[0]) : 'Nasi kotak';
      const qty = qtyOnly ? Math.max(1, Number.parseInt(qtyOnly[1], 10)) : 1;
      found.push({
        packageName: pkg,
        quantity: qty,
        unitPriceIdr: DEFAULT_PACKAGE_PRICES[pkg],
      });
    }
  }

  return found;
}

function detectSectionHeader(trimmed: string): { key: SectionKey; value: string } | null {
  const rules: Array<[RegExp, SectionKey]> = [
    [/^nama\s*(?:penerima)?\s*[:\-]?\s*(.*)$/i, 'name'],
    [/^alamat(?:\s+lengkap)?\s*[:\-]?\s*(.*)$/i, 'address'],
    [/^(?:no\.?\s*(?:tlp|telp|hp|wa)|telepon|hp|wa)\s*[:\-]?\s*(.*)$/i, 'phone'],
    [/^orderan\s*[:\-]?\s*(.*)$/i, 'order'],
    [/^ongkir(?:\s+sesuai\s+jarak)?\s*[:\-]?\s*(.*)$/i, 'ongkir'],
    [/^(?:catatan(?:\s+khusus)?|request(?:\s+khusus)?)\s*[:\-]?\s*(.*)$/i, 'notes'],
  ];
  for (const [re, key] of rules) {
    const match = trimmed.match(re);
    if (match) return { key, value: (match[1] ?? '').trim() };
  }
  return null;
}

/**
 * Mengurai teks form order WhatsApp (baik satu baris maupun multi-baris dengan baris petunjuk di dalam tanda kurung)
 * agar otomatis mengisi form Tambah Pesanan Manual.
 */
export function parseWaOrderFormText(rawText: string, fallbackDate: string): ParsedWaFormResult {
  const sections: Record<SectionKey, string[]> = {
    header: [],
    name: [],
    address: [],
    phone: [],
    order: [],
    ongkir: [],
    notes: [],
  };

  let current: SectionKey = 'header';
  const lines = rawText.split(/\r?\n/);

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const headerMatch = detectSectionHeader(trimmed);
    if (headerMatch) {
      current = headerMatch.key;
      if (headerMatch.value && !isParentheticalHelperLine(headerMatch.value)) {
        sections[current].push(headerMatch.value);
      }
      continue;
    }

    if (isParentheticalHelperLine(trimmed)) {
      continue;
    }

    sections[current].push(trimmed);
  }

  const nameRaw = sections.name.join(' ').trim();
  const fallbackNameMatch = rawText.match(/saya\s+([A-Z][a-zA-Z\s.]{2,30}?)(?:\s+dari|\s+mau|,)/i);
  const customerName = nameRaw || (fallbackNameMatch ? fallbackNameMatch[1].trim() : '');

  const address = sections.address.join(', ').trim();

  const phoneSource = sections.phone.join(' ') || rawText;
  const phoneMatch =
    phoneSource.match(/(\+?62\s*8[\d\-\s]{7,15}|08[\d\-\s]{7,15})/) ||
    phoneSource.match(/(\d{9,14})/);
  const phone = phoneMatch ? phoneMatch[1].replace(/[^\d+]/g, '') : '';

  const orderBlock = sections.order.join(' ').trim() || rawText;
  const deliveryDate = normalizeDateString(orderBlock, normalizeDateString(rawText, fallbackDate));
  const deliverySlot = detectSlotFromText(orderBlock || rawText);
  const items = extractItemsFromOrderBlock(orderBlock);

  const ongkirText = sections.ongkir.join(' ').trim();
  let ongkirIdr: number | null = null;
  if (ongkirText) {
    const numMatch = ongkirText.match(/(?:Rp\.?\s*)?([\d.,]{2,})/);
    if (numMatch) {
      const parsed = Number.parseInt(numMatch[1].replace(/[^\d]/g, ''), 10);
      if (!Number.isNaN(parsed) && parsed >= 0) {
        ongkirIdr = parsed;
      }
    }
  } else {
    const looseOngkir = rawText.match(/ongkir[^:\n]*[:\-]\s*(?:Rp\.?\s*)?([\d.,]{2,})/i);
    if (looseOngkir) {
      const parsed = Number.parseInt(looseOngkir[1].replace(/[^\d]/g, ''), 10);
      if (!Number.isNaN(parsed) && parsed >= 0) {
        ongkirIdr = parsed;
      }
    }
  }

  // Ekstrak catatan khusus dari bagian Catatan atau sisa frase instruksi pada Orderan
  let specialNotes = sections.notes.join(' · ').trim();
  if (!specialNotes && sections.order.length > 0) {
    const cleanedOrder = sections.order
      .join(', ')
      .replace(/\btanggal\s*\d{4}-\d{2}-\d{2}\b/gi, '')
      .replace(/\b\d{4}-\d{2}-\d{2}\b/g, '')
      .replace(/\b\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}\b/g, '')
      .replace(/(\d+)\s*(?:x|box|porsi|pax)?\s*(Paket\s+Keluarga|Paket\s+Super\s+Hemat|Nasi\s+kotak|Paket\s+Hemat)/gi, '')
      .replace(/(Paket\s+Keluarga|Paket\s+Super\s+Hemat|Nasi\s+kotak|Paket\s+Hemat)\s*[:\-]?\s*(\d+)\s*(?:x|box|porsi|pax)?/gi, '')
      .replace(/\b(pagi|siang|sore)\b/gi, '')
      .replace(/[+,]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleanedOrder.length >= 3) {
      specialNotes = cleanedOrder;
    }
  }

  const detectedFields: string[] = [];
  if (customerName) detectedFields.push('Nama');
  if (address) detectedFields.push('Alamat');
  if (phone) detectedFields.push('No. Tlp');
  if (items.length > 0) {
    detectedFields.push(items.map((it) => `${it.quantity}x ${it.packageName}`).join(' + '));
  }
  if (deliverySlot) detectedFields.push(`Sesi ${deliverySlot}`);
  if (ongkirIdr !== null) detectedFields.push(`Ongkir Rp ${ongkirIdr.toLocaleString('id-ID')}`);

  return {
    customerName,
    phone,
    address,
    deliveryDate,
    deliverySlot,
    ongkirIdr,
    specialNotes,
    items,
    detectedFields,
  };
}
