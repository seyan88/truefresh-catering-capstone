import type { AppEnv } from '../../config/env.js';
import { todayIsoWita } from '../../db/seed.js';

export interface OcrReceiptItem {
  ingredientName: string;
  qty: number;
  unit: string;
  unitPriceIdr: number;
  confidence: number;
}

export interface OcrExtractionInput {
  receiptType: 'printed' | 'handwriting';
  imageBuffer?: Buffer;
  originalFilename?: string;
  publicPath: string;
}

export interface OcrExtractionOutput {
  receiptType: 'printed' | 'handwriting';
  merchantName: string;
  receiptDate: string;
  items: OcrReceiptItem[];
  provider: string;
}

/**
 * Kontrak OOP untuk kamar integrasi AI/OCR (Widzar & Ilyasa).
 * Tim AI dapat mengimplementasikan kelas turunan baru secara lokal di TypeScript,
 * atau menjalankan service eksternal (misal Python FastAPI) via AI_OCR_SERVICE_URL.
 */
export abstract class BaseOcrProvider {
  abstract readonly providerName: string;

  abstract extractReceipt(input: OcrExtractionInput): Promise<OcrExtractionOutput>;
}

/**
 * Provider simulasi deterministik bawaan ketika model AI/OCR eksternal belum disambungkan.
 */
export class SimulatedOcrProvider extends BaseOcrProvider {
  readonly providerName: string;

  constructor(providerName = 'simulated-builtin') {
    super();
    this.providerName = providerName;
  }

  async extractReceipt(input: OcrExtractionInput): Promise<OcrExtractionOutput> {
    const items: OcrReceiptItem[] =
      input.receiptType === 'handwriting'
        ? [
            { ingredientName: 'Ayam Fillet', qty: 4, unit: 'kg', unitPriceIdr: 44000, confidence: 0.93 },
            { ingredientName: 'Sawi Ijo', qty: 3, unit: 'ikat', unitPriceIdr: 7000, confidence: 0.67 },
            { ingredientName: 'Bawang Merah', qty: 1.5, unit: 'kg', unitPriceIdr: 36000, confidence: 0.72 },
          ]
        : [
            { ingredientName: 'Beras Pulen', qty: 10, unit: 'kg', unitPriceIdr: 15500, confidence: 0.98 },
            { ingredientName: 'Minyak Goreng', qty: 4, unit: 'liter', unitPriceIdr: 18000, confidence: 0.97 },
            { ingredientName: 'Telur Ayam', qty: 1, unit: 'krat', unitPriceIdr: 54000, confidence: 0.95 },
          ];

    return {
      receiptType: input.receiptType,
      merchantName: input.receiptType === 'handwriting' ? 'Pasar Badung - Lapak Ibu Komang' : 'Lotte Grosir Denpasar',
      receiptDate: todayIsoWita(),
      items,
      provider: this.providerName,
    };
  }
}

/**
 * Bridge HTTP menuju microservice AI/OCR eksternal (misal Python FastAPI / PaddleOCR / VLM).
 * Jika endpoint eksternal sedang mati/timeout, otomatis fallback ke SimulatedOcrProvider agar UI tetap berjalan.
 */
export class HttpOcrProvider extends BaseOcrProvider {
  readonly providerName = 'http-ai-ocr';
  private readonly fallback = new SimulatedOcrProvider('simulated-fallback');

  constructor(
    private readonly baseUrl: string,
    private readonly timeoutMs: number,
  ) {
    super();
  }

  async extractReceipt(input: OcrExtractionInput): Promise<OcrExtractionOutput> {
    const endpoint = `${this.baseUrl.replace(/\/+$/, '')}/extract-receipt`;
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receiptType: input.receiptType,
          originalFilename: input.originalFilename ?? null,
          publicPath: input.publicPath || null,
          imageBase64: input.imageBuffer ? input.imageBuffer.toString('base64') : null,
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });

      if (!response.ok) {
        return this.fallback.extractReceipt(input);
      }

      const body = (await response.json()) as Partial<OcrExtractionOutput>;
      if (!Array.isArray(body.items) || typeof body.merchantName !== 'string') {
        return this.fallback.extractReceipt(input);
      }

      return {
        receiptType: body.receiptType === 'handwriting' ? 'handwriting' : input.receiptType,
        merchantName: body.merchantName,
        receiptDate: typeof body.receiptDate === 'string' && body.receiptDate ? body.receiptDate : todayIsoWita(),
        items: body.items.map((item) => ({
          ingredientName: String(item.ingredientName ?? 'Bahan'),
          qty: Number(item.qty ?? 1),
          unit: String(item.unit ?? 'kg'),
          unitPriceIdr: Number(item.unitPriceIdr ?? 0),
          confidence: Number(item.confidence ?? 0.5),
        })),
        provider: this.providerName,
      };
    } catch {
      return this.fallback.extractReceipt(input);
    }
  }
}

export function createOcrProvider(env: AppEnv): BaseOcrProvider {
  if (env.AI_OCR_SERVICE_URL) {
    return new HttpOcrProvider(env.AI_OCR_SERVICE_URL, env.INTEGRATION_TIMEOUT_MS);
  }
  return new SimulatedOcrProvider();
}
