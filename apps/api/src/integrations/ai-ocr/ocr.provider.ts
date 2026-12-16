
import type { AppEnv } from '../../config/env.js';
import { todayIsoWita } from '../../db/seed.js';

// Data item hasil ekstraksi OCR atau Gemini
export interface OcrReceiptItem {
  ingredientName: string;
  qty: number;
  unit: string;
  unitPriceIdr: number;
  confidence: number;
}

// Data teks OCR per baris dari PaddleOCR
export interface OcrLine {
  text: string;
  confidence: number;
}

// Input untuk proses OCR
export interface OcrExtractionInput {
  receiptType: 'printed' | 'handwriting';
  imageBuffer?: Buffer;
  originalFilename?: string;
  publicPath: string;
}

// Output hasil OCR
export interface OcrExtractionOutput {
  receiptType: 'printed' | 'handwriting';
  merchantName: string;
  receiptDate: string;
  items: OcrReceiptItem[];
  rawText?: string;
  lines?: OcrLine[];
  avgConfidence?: number;
  processingTime?: number;
  provider: string;
}

// Kontrak dasar provider OCR
export abstract class BaseOcrProvider {
  abstract readonly providerName: string;

  abstract extractReceipt(
    input: OcrExtractionInput,
  ): Promise<OcrExtractionOutput>;
}

// Provider simulasi ketika FastAPI belum tersedia
export class SimulatedOcrProvider extends BaseOcrProvider {
  readonly providerName: string;

  constructor(providerName = 'simulated-builtin') {
    super();
    this.providerName = providerName;
  }

  async extractReceipt(
    input: OcrExtractionInput,
  ): Promise<OcrExtractionOutput> {
    const items: OcrReceiptItem[] =
      input.receiptType === 'handwriting'
        ? [
            {
              ingredientName: 'Ayam Fillet',
              qty: 4,
              unit: 'kg',
              unitPriceIdr: 44000,
              confidence: 0.93,
            },
            {
              ingredientName: 'Sawi Ijo',
              qty: 3,
              unit: 'ikat',
              unitPriceIdr: 7000,
              confidence: 0.67,
            },
            {
              ingredientName: 'Bawang Merah',
              qty: 1.5,
              unit: 'kg',
              unitPriceIdr: 36000,
              confidence: 0.72,
            },
          ]
        : [
            {
              ingredientName: 'Beras Pulen',
              qty: 10,
              unit: 'kg',
              unitPriceIdr: 15500,
              confidence: 0.98,
            },
            {
              ingredientName: 'Minyak Goreng',
              qty: 4,
              unit: 'liter',
              unitPriceIdr: 18000,
              confidence: 0.97,
            },
            {
              ingredientName: 'Telur Ayam',
              qty: 1,
              unit: 'krat',
              unitPriceIdr: 54000,
              confidence: 0.95,
            },
          ];

    return {
      receiptType: input.receiptType,
      merchantName:
        input.receiptType === 'handwriting'
          ? 'Pasar Badung - Lapak Ibu Komang'
          : 'Lotte Grosir Denpasar',
      receiptDate: todayIsoWita(),
      items,
      provider: this.providerName,
    };
  }
}

// Struktur respons FastAPI Widzar
interface FastApiOcrResponse {
  success?: boolean;
  filename?: string;
  data?: {
    rawText?: string;
    totalLines?: number;
    lines?: Array<{
      text?: string;
      confidence?: number;
    }>;
    avgConfidence?: number;
    processingTime?: number;
  };
}

// Provider HTTP untuk menghubungkan Express dengan FastAPI PaddleOCR
export class HttpOcrProvider extends BaseOcrProvider {
  readonly providerName = 'http-ai-ocr';

  private readonly fallback = new SimulatedOcrProvider(
    'simulated-fallback',
  );

  constructor(
    private readonly baseUrl: string,
    private readonly timeoutMs: number,
  ) {
    super();
  }

  async extractReceipt(
    input: OcrExtractionInput,
  ): Promise<OcrExtractionOutput> {
    const endpoint = `${this.baseUrl.replace(/\/+$/, '')}/extract-receipt`;

    // Foto wajib tersedia untuk proses OCR asli
    if (!input.imageBuffer || input.imageBuffer.length === 0) {
      throw new Error('Foto nota tidak ditemukan. Silakan unggah foto terlebih dahulu.');
    }

    try {
      // Membuat multipart/form-data
      const formData = new FormData();

      const imageBlob = new Blob(
        [new Uint8Array(input.imageBuffer)],
        {
          type: 'image/webp',
        },
      );

      // Nama field harus sesuai dengan FastAPI Widzar
      formData.append(
        'file',
        imageBlob,
        input.originalFilename ?? 'nota.webp',
      );

      // Mengirim foto ke FastAPI
      // Jangan mengatur Content-Type secara manual.
      const response = await fetch(endpoint, {
        method: 'POST',
        body: formData,
        signal: AbortSignal.timeout(this.timeoutMs),
      });

      if (!response.ok) {
        const errorBody = await response.text();

        throw new Error(
          `OCR service error ${response.status}: ${errorBody}`,
        );
      }

      const body = (await response.json()) as FastApiOcrResponse;
      const data = body.data;

      // Validasi hasil OCR
      if (
        body.success !== true ||
        !data ||
        typeof data.rawText !== 'string' ||
        !data.rawText.trim()
      ) {
        throw new Error('Format respons OCR tidak valid atau rawText kosong.');
      }

      // Mengubah hasil lines menjadi interface OcrLine
      const lines: OcrLine[] = (data.lines ?? [])
        .filter(
          (line) =>
            typeof line.text === 'string' &&
            typeof line.confidence === 'number' &&
            Number.isFinite(line.confidence),
        )
        .map((line) => ({
          text: line.text as string,
          confidence: line.confidence as number,
        }));

      // Mengambil baris pertama sebagai nama merchant sementara
      const firstLine = data.rawText
        .split('\n')
        .map((line) => line.trim())
        .find((line) => line.length > 0);

      return {
        receiptType: input.receiptType,
        merchantName: firstLine ?? 'Tidak diketahui',
        receiptDate: todayIsoWita(),
        items: [],
        rawText: data.rawText,
        lines,
        avgConfidence:
          typeof data.avgConfidence === 'number' &&
          Number.isFinite(data.avgConfidence)
            ? data.avgConfidence
            : undefined,
        processingTime:
          typeof data.processingTime === 'number' &&
          Number.isFinite(data.processingTime)
            ? data.processingTime
            : undefined,
        provider: this.providerName,
      };
    } catch (error) {
  console.error('GAGAL PROSES OCR FASTAPI:', error);

  throw new Error(
    `OCR FastAPI gagal: ${
      error instanceof Error ? error.message : String(error)
    }`,
  );
    }
  }
}

// Memilih provider berdasarkan konfigurasi environment
export function createOcrProvider(env: AppEnv): BaseOcrProvider {
  if (env.AI_OCR_SERVICE_URL) {
    return new HttpOcrProvider(
      env.AI_OCR_SERVICE_URL,
      env.INTEGRATION_TIMEOUT_MS,
    );
  }

  return new SimulatedOcrProvider();
}
