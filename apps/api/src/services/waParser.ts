import { unzipSync } from 'node:zlib';
import type { DeliverySlot, OrderDTO, PackageName } from '@truefresh/shared';
import { DEFAULT_PACKAGE_PRICES } from '@truefresh/shared';

function normalizePackageName(raw: string): PackageName {
  const lower = raw.toLowerCase();
  if (lower.includes('keluarga')) return 'Paket Keluarga';
  if (lower.includes('hemat')) return 'Paket Super Hemat';
  return 'Nasi kotak';
}

export function getDummyWaBatchForDate(targetDate: string): OrderDTO[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: `wa-dummy-${targetDate}-1`,
      customerId: `cust-wa-${targetDate}-1`,
      customerName: 'Ibu Putu Maharani',
      phone: '081999234511',
      address: 'Jl. Hang Tuah No. 32, Sanur Kaja (depan apotek)',
      mapLink: 'https://maps.google.com/?q=-8.6789,115.2602',
      permanentDietaryNote: '',
      status: 'DRAFT_PENDING_REVIEW',
      deliveryDate: targetDate,
      deliverySlot: 'PAGI',
      ongkirIdr: 15000,
      totalIdr: 4 * DEFAULT_PACKAGE_PRICES['Paket Keluarga'] + 15000,
      specialNotes: 'Sambal dipisah untuk 2 kotak',
      periodNote: 'Tarikan WA Hari Ini (Pola Form Order)',
      rawWaText:
        `Nama penerima : Ibu Putu Maharani\nAlamat : Jl. Hang Tuah No. 32, Sanur Kaja (depan apotek)\nNo.Tlp : 081999234511\nOrderan : Tanggal ${targetDate} jam 09.30 pagi, 4 Paket Keluarga, sambal dipisah untuk 2 kotak\nongkir sesuai jarak : 15000`,
      isSandbox: true,
      createdAt: nowIso,
      items: [
        {
          id: `wa-item-${targetDate}-1a`,
          packageId: 'pkg-3',
          packageName: 'Paket Keluarga',
          quantity: 4,
          unitPriceIdr: DEFAULT_PACKAGE_PRICES['Paket Keluarga'],
          scheduleDays: [
            {
              id: `wa-day-${targetDate}-1a`,
              serviceDate: targetDate,
              quantity: 4,
              isOff: false,
              daySpecialNote: 'Sambal dipisah untuk 2 kotak',
            },
          ],
        },
      ],
    },
    {
      id: `wa-dummy-${targetDate}-2`,
      customerId: `cust-wa-${targetDate}-2`,
      customerName: 'Kadek Arya (Dinas Pariwisata)',
      phone: '081338445590',
      address: 'Jl. S. Parman No. 14, Niti Mandala Renon',
      mapLink: 'https://maps.google.com/?q=-8.6715,115.2330',
      permanentDietaryNote: 'tanpa udang',
      status: 'DRAFT_PENDING_REVIEW',
      deliveryDate: targetDate,
      deliverySlot: 'SIANG',
      ongkirIdr: 10000,
      totalIdr:
        6 * DEFAULT_PACKAGE_PRICES['Nasi kotak'] +
        2 * DEFAULT_PACKAGE_PRICES['Paket Super Hemat'] +
        10000,
      specialNotes: 'Antar ke pos satpam gedung B',
      periodNote: 'Tarikan WA Hari Ini (Multi-Paket)',
      rawWaText:
        `Siang Kak, saya Kadek Arya dari kantor Renon mau pesan buat ${targetDate} siang:\n- 6 Nasi kotak\n- 2 Paket Super Hemat\nCatatan: tanpa udang ya Kak, antar ke pos satpam gedung B. Alamat Jl. S. Parman No. 14.`,
      isSandbox: true,
      createdAt: nowIso,
      items: [
        {
          id: `wa-item-${targetDate}-2a`,
          packageId: 'pkg-1',
          packageName: 'Nasi kotak',
          quantity: 6,
          unitPriceIdr: DEFAULT_PACKAGE_PRICES['Nasi kotak'],
          scheduleDays: [
            {
              id: `wa-day-${targetDate}-2a`,
              serviceDate: targetDate,
              quantity: 6,
              isOff: false,
              daySpecialNote: '',
            },
          ],
        },
        {
          id: `wa-item-${targetDate}-2b`,
          packageId: 'pkg-2',
          packageName: 'Paket Super Hemat',
          quantity: 2,
          unitPriceIdr: DEFAULT_PACKAGE_PRICES['Paket Super Hemat'],
          scheduleDays: [
            {
              id: `wa-day-${targetDate}-2b`,
              serviceDate: targetDate,
              quantity: 2,
              isOff: false,
              daySpecialNote: '',
            },
          ],
        },
      ],
    },
    {
      id: `wa-dummy-${targetDate}-3`,
      customerId: `cust-wa-${targetDate}-3`,
      customerName: 'Nadine Seminyak',
      phone: '085739001122',
      address: 'Jl. Kayu Aya Gang Villa No. 8, Seminyak',
      mapLink: '',
      permanentDietaryNote: '',
      status: 'CONFIRMED',
      deliveryDate: targetDate,
      deliverySlot: 'PAGI',
      ongkirIdr: 18000,
      totalIdr: 3 * DEFAULT_PACKAGE_PRICES['Paket Super Hemat'] + 18000,
      specialNotes: 'Sudah transfer BCA',
      periodNote: 'Tarikan WA Hari Ini (Sudah Disetujui)',
      rawWaText:
        `Nama penerima : Nadine Seminyak\nAlamat : Jl. Kayu Aya Gang Villa No. 8\nNo.Tlp : 085739001122\nOrderan : Paket Super Hemat 3 box pagi (${targetDate})\nongkir sesuai jarak : 18000`,
      isSandbox: true,
      createdAt: nowIso,
      items: [
        {
          id: `wa-item-${targetDate}-3a`,
          packageId: 'pkg-2',
          packageName: 'Paket Super Hemat',
          quantity: 3,
          unitPriceIdr: DEFAULT_PACKAGE_PRICES['Paket Super Hemat'],
          scheduleDays: [
            {
              id: `wa-day-${targetDate}-3a`,
              serviceDate: targetDate,
              quantity: 3,
              isOff: false,
              daySpecialNote: '',
            },
          ],
        },
      ],
    },
    {
      id: `wa-dummy-${targetDate}-4`,
      customerId: `cust-wa-${targetDate}-4`,
      customerName: 'Bapak Made Suteja',
      phone: '081246778801',
      address: 'Jl. Bypass Ngurah Rai No. 99, Sanur',
      mapLink: '',
      permanentDietaryNote: 'tidak pedas',
      status: 'DRAFT_PENDING_REVIEW',
      deliveryDate: targetDate,
      deliverySlot: 'SORE',
      ongkirIdr: 12000,
      totalIdr: 2 * DEFAULT_PACKAGE_PRICES['Nasi kotak'] + 12000,
      specialNotes: 'Jadwal fleksibel 3 minggu (minggu ke-2 libur)',
      periodNote: 'Pola Chat Multi-Minggu',
      rawWaText:
        `Sore Kak, mau pesan Paket Hemat / Nasi kotak 2 box buat ${targetDate} sore ya, tapi nanti tanggal minggu depan ada libur luar kota 5 hari apakah aman? Nama: Bapak Made Suteja, Jl. Bypass Ngurah Rai No. 99, 081246778801, tidak pedas.`,
      isSandbox: true,
      createdAt: nowIso,
      items: [
        {
          id: `wa-item-${targetDate}-4a`,
          packageId: 'pkg-1',
          packageName: 'Nasi kotak',
          quantity: 2,
          unitPriceIdr: DEFAULT_PACKAGE_PRICES['Nasi kotak'],
          scheduleDays: [
            {
              id: `wa-day-${targetDate}-4a`,
              serviceDate: targetDate,
              quantity: 2,
              isOff: false,
              daySpecialNote: 'Ganti lauk ayam tidak pedas',
            },
          ],
        },
      ],
    },
  ];
}

function isParentheticalHelperLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (/^\([^)]*\)$/.test(trimmed)) return true;
  if (/^\(alamat tolong tulis|\(untuk catering/i.test(trimmed)) return true;
  return /^untuk order,\s*silahkan isi form/i.test(trimmed);
}

type WaSectionKey = 'header' | 'name' | 'address' | 'phone' | 'order' | 'ongkir' | 'notes';

function detectWaSectionHeader(trimmed: string): { key: WaSectionKey; value: string } | null {
  const rules: Array<[RegExp, WaSectionKey]> = [
    [/^nama\s*(?:penerima)?\s*[:\-]?\s*(.*)$/i, 'name'],
    [/^alamat(?:\s+lengkap)?\s*[:\-]?\s*(.*)$/i, 'address'],
    [/^(?:no\.?\s*(?:tlp|telp|hp|wa)|telepon|hp|wa)\s*[:\-]?\s*(.*)$/i, 'phone'],
    [/^orderan\s*[:\-]?\s*(.*)$/i, 'order'],
    [/^ongkir(?:\s+sesuai\s+jarak)?\s*[:\-]?\s*(.*)$/i, 'ongkir'],
    [/^(?:catatan(?:\s+khusus)?|request(?:\s+khusus)?)\s*[:\-]?\s*(.*)$/i, 'notes'],
  ];
  for (const [re, key] of rules) {
    const m = trimmed.match(re);
    if (m) return { key, value: (m[1] ?? '').trim() };
  }
  return null;
}

export function parseRawWaText(rawText: string, fallbackDate: string) {
  const sections: Record<WaSectionKey, string[]> = {
    header: [],
    name: [],
    address: [],
    phone: [],
    order: [],
    ongkir: [],
    notes: [],
  };

  let current: WaSectionKey = 'header';
  for (const rawLine of rawText.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const headerMatch = detectWaSectionHeader(trimmed);
    if (headerMatch) {
      current = headerMatch.key;
      if (headerMatch.value && !isParentheticalHelperLine(headerMatch.value)) {
        sections[current].push(headerMatch.value);
      }
      continue;
    }

    if (isParentheticalHelperLine(trimmed)) continue;
    sections[current].push(trimmed);
  }

  const nameMatch =
    rawText.match(/Nama\s*penerima\s*[:\-]\s*(.+)/i) ||
    rawText.match(/Nama\s*[:\-]\s*(.+)/i) ||
    rawText.match(/saya\s+([A-Z][a-zA-Z\s.]{2,30}?)(?:\s+dari|\s+mau|,)/i);
  const addressFromSection = sections.address.join(', ').trim();
  const phoneSource = sections.phone.join(' ') || rawText;
  const phoneMatch =
    phoneSource.match(/(\+?62\s*8[\d\-\s]{7,15}|08[\d\-\s]{7,15})/) ||
    phoneSource.match(/(?:No\.?\s*Tlp|HP|WA)\s*[:\-]?\s*(\+?0?8[\d\-\s]{7,15})/i);
  const ongkirSource = sections.ongkir.join(' ').trim();
  const ongkirMatch =
    ongkirSource.match(/(?:Rp\.?\s*)?([\d.,]{2,})/) ||
    rawText.match(/ongkir[^:\n]*[:\-]\s*(?:Rp\.?\s*)?([\d.,]{2,})/i);
  const orderText = sections.order.join(' ').trim() || rawText;
  const dateMatch = orderText.match(/(\d{4}-\d{2}-\d{2})/) || rawText.match(/(\d{4}-\d{2}-\d{2})/);
  const qtyPkgMatch =
    orderText.match(/(\d+)\s*(?:x|box|porsi|pax)?\s*(Paket Keluarga|Paket Super Hemat|Nasi kotak|Paket Hemat)/i) ||
    orderText.match(/(Paket Keluarga|Paket Super Hemat|Nasi kotak|Paket Hemat)\s*[:\-]?\s*(\d+)/i);

  let deliverySlot: DeliverySlot = 'PAGI';
  if (/siang/i.test(orderText)) deliverySlot = 'SIANG';
  else if (/sore/i.test(orderText)) deliverySlot = 'SORE';

  let quantity = 1;
  let packageName: PackageName = 'Nasi kotak';
  if (qtyPkgMatch) {
    if (/^\d+$/.test(qtyPkgMatch[1])) {
      quantity = Math.max(1, Number.parseInt(qtyPkgMatch[1], 10));
      packageName = normalizePackageName(qtyPkgMatch[2]);
    } else {
      packageName = normalizePackageName(qtyPkgMatch[1]);
      quantity = Math.max(1, Number.parseInt(qtyPkgMatch[2], 10));
    }
  }

  const ongkirIdr = ongkirMatch
    ? Number.parseInt(ongkirMatch[1].replace(/[^\d]/g, ''), 10) || 0
    : 12000;

  const isMultiWeek = /minggu|libur|off/i.test(rawText);
  const notesFromSection = sections.notes.join(' · ').trim();
  const notesMatch = rawText.match(/Catatan\s*[:\-]\s*(.+)/i);

  return {
    patternDetected: isMultiWeek ? 'MULTI_WEEK_SUBSCRIPTION' : 'ORDER_FORM_TEMPLATE',
    customerName: sections.name.join(' ').trim() || (nameMatch ? nameMatch[1].trim() : 'Pelanggan WA Baru'),
    phone: phoneMatch ? phoneMatch[1].replace(/[^\d+]/g, '') : '',
    address: addressFromSection || 'Denpasar, Bali',
    deliveryDate: dateMatch ? dateMatch[1] : fallbackDate,
    deliverySlot,
    ongkirIdr,
    specialNotes:
      notesFromSection ||
      (notesMatch ? notesMatch[1].trim() : isMultiWeek ? 'Jadwal fleksibel ada jeda libur' : ''),
    items: [
      {
        packageName,
        quantity,
        unitPriceIdr: DEFAULT_PACKAGE_PRICES[packageName],
      },
    ],
  };
}

export interface ExcelPreviewRow {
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

/**
 * Parser ringan ZIP XML tanpa dependensi eksternal untuk membaca struktur aktual pesanan.xlsx
 * beserta komentar sel (xl/comments1.xml).
 */
export function parsePesananXlsxBuffer(buffer: Buffer): { rows: ExcelPreviewRow[]; commentCount: number } {
  // Minimal ZIP local/central reader menggunakan node zlib untuk deflate entries
  const entries = readZipEntries(buffer);
  const sharedStringsXml = entries.get('xl/sharedStrings.xml')?.toString('utf8') ?? '';
  const sheetXml = entries.get('xl/worksheets/sheet1.xml')?.toString('utf8') ?? '';
  const commentsXml = entries.get('xl/comments1.xml')?.toString('utf8') ?? '';

  if (!sheetXml) {
    throw new Error('Berkas .xlsx tidak memiliki sheet1.xml yang valid.');
  }

  const ss: string[] = [];
  for (const siMatch of sharedStringsXml.matchAll(/<si>([\s\S]*?)<\/si>/g)) {
    const texts = [...siMatch[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => decodeXmlEntities(m[1]));
    ss.push(texts.join(''));
  }

  const commentByRef = new Map<string, string>();
  for (const cmMatch of commentsXml.matchAll(/<comment\b[^>]*ref="([^"]+)"[^>]*>([\s\S]*?)<\/comment>/g)) {
    const ref = cmMatch[1];
    const texts = [...cmMatch[2].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => decodeXmlEntities(m[1]));
    commentByRef.set(ref, texts.join('').trim());
  }

  const rows: ExcelPreviewRow[] = [];
  let commentCount = 0;

  for (const rowMatch of sheetXml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const rAttr = rowMatch[1].match(/\br="(\d+)"/);
    const rowBody = rowMatch[2] ?? '';
    if (!rAttr || !rowBody) continue;
    const rowNumber = Number.parseInt(rAttr[1], 10);
    if (rowNumber < 5 || rowNumber > 42) continue;

    const colMap = new Map<string, string>();
    const rowComments: string[] = [];

    for (const cellMatch of rowBody.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cellMatch[1];
      const cellBody = cellMatch[2] ?? '';
      const refMatch = attrs.match(/\br="([A-Z]+)\d+"/);
      if (!refMatch) continue;
      const col = refMatch[1];
      const fullRef = `${col}${rowNumber}`;
      if (commentByRef.has(fullRef)) {
        commentCount += 1;
        rowComments.push(`${fullRef}: ${commentByRef.get(fullRef)}`);
      }
      if (!cellBody) continue;
      const isShared = /\bt="s"/.test(attrs);
      const valMatch = cellBody.match(/<v>([\s\S]*?)<\/v>/);
      if (!valMatch) continue;
      const rawVal = valMatch[1];
      const resolved = isShared ? (ss[Number.parseInt(rawVal, 10)] ?? '') : decodeXmlEntities(rawVal);
      if (resolved.trim()) colMap.set(col, resolved.trim());
    }

    const customerName = colMap.get('B') ?? '';
    const pkgRaw = colMap.get('P') ?? '';
    if (!customerName || !pkgRaw) continue;

    const dailyCounts: Record<string, string> = {};
    for (const col of ['H', 'I', 'J', 'K', 'L', 'M']) {
      if (colMap.has(col)) dailyCounts[col] = colMap.get(col)!;
    }

    rows.push({
      rowNumber,
      customerName,
      address: colMap.get('N') ?? '',
      packageName: normalizePackageName(pkgRaw),
      permanentNote: colMap.get('Q') ?? colMap.get('O') ?? '',
      periodNote: colMap.get('R') ?? '',
      priceIdr: Number.parseInt((colMap.get('T') ?? '0').replace(/[^\d]/g, ''), 10) || 0,
      dailyCounts,
      cellComments: rowComments,
    });
  }

  return { rows, commentCount };
}

function decodeXmlEntities(s: string): string {
  return s
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'");
}

function readZipEntries(buf: Buffer): Map<string, Buffer> {
  // Temukan End of Central Directory (PK\x05\x06)
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('File bukan arsip ZIP/XLSX yang valid.');

  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const out = new Map<string, Buffer>();

  let ptr = cdOffset;
  for (let idx = 0; idx < totalEntries; idx++) {
    if (buf.readUInt32LE(ptr) !== 0x02014b50) break;
    const compression = buf.readUInt16LE(ptr + 10);
    const compSize = buf.readUInt32LE(ptr + 20);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const localOffset = buf.readUInt32LE(ptr + 42);
    const filename = buf.subarray(ptr + 46, ptr + 46 + nameLen).toString('utf8');
    ptr += 46 + nameLen + extraLen + commentLen;

    const lfhNameLen = buf.readUInt16LE(localOffset + 26);
    const lfhExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lfhNameLen + lfhExtraLen;
    const compressed = buf.subarray(dataStart, dataStart + compSize);

    if (compression === 0) {
      out.set(filename, compressed);
    } else if (compression === 8) {
      // Deflate raw via inflateRawSync
      const inflated = unzipSyncRaw(compressed);
      out.set(filename, inflated);
    }
  }
  return out;
}

import { inflateRawSync } from 'node:zlib';
function unzipSyncRaw(buf: Buffer): Buffer {
  try {
    return inflateRawSync(buf);
  } catch {
    return unzipSync(buf);
  }
}
