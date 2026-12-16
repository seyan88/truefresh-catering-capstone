
import type { Request, Response } from 'express';
import type { AppEnv } from '../config/env.js';
import { BaseController } from '../core/BaseController.js';
import type { BaseOcrProvider } from '../integrations/ai-ocr/ocr.provider.js';
import type { ReceiptExtractor } from '../services/gemini/receipt-extractor.js';
import type { FinanceService } from '../services/finance.service.js';
import { sanitizeAndStoreWebP } from '../services/imageStorage.js';

/**
 * Controller untuk modul Keuangan, Autocomplete Bahan, dan OCR Struk.
 *
 * Alur:
 * 1. Foto nota diterima oleh Express.
 * 2. FastAPI + PaddleOCR membaca teks nota.
 * 3. Gemini mengubah teks OCR menjadi data terstruktur.
 * 4. Hasil dikirim ke frontend untuk dikoreksi pengguna.
 * 5. Pengeluaran disimpan melalui FinanceService.
 */
export class FinanceController extends BaseController {
  constructor(
    private readonly financeService: FinanceService,
    private readonly ocrProvider: BaseOcrProvider,
    private readonly receiptExtractor: ReceiptExtractor,
    private readonly env: AppEnv,
  ) {
    super();
  }

  /**
   * Mengambil ringkasan keuangan.
   */
  readonly getSummary = (_req: Request, res: Response): void => {
    this.ok(res, this.financeService.getSummary());
  };

  /**
   * Mengambil rekomendasi nama bahan.
   */
  readonly getAutocomplete = (req: Request, res: Response): void => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';

    this.ok(res, this.financeService.autocompleteIngredients(q));
  };

  /**
   * Memproses foto nota menggunakan FastAPI dan Gemini.
   */
  readonly postOcrSimulate = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const rawHint = (
      req.body as { receiptTypeHint?: unknown } | undefined
    )?.receiptTypeHint;

    const receiptType: 'printed' | 'handwriting' =
      rawHint === 'handwriting' ? 'handwriting' : 'printed';

    let storedImage = {
      publicPath: '',
      byteSize: 0,
      widthPx: 0,
      heightPx: 0,
    };

    let uploadedFile: Express.Multer.File | undefined;

    const files = req.files as Express.Multer.File[] | undefined;

    if (files && files.length > 0 && files[0].buffer.length > 0) {
      uploadedFile = files[0];

      // Simpan foto nota yang sudah divalidasi dan dikompresi.
      const saved = await sanitizeAndStoreWebP(
        uploadedFile.buffer,
        'receipt',
        this.env.UPLOAD_DIR,
        this.env.MAX_UPLOAD_DIR_MB,
      );

      storedImage = {
        publicPath: saved.publicPath,
        byteSize: saved.byteSize,
        widthPx: saved.widthPx,
        heightPx: saved.heightPx,
      };
    }

    console.log('[FINANCE OCR] Memulai proses ekstraksi.');
    console.log(
      '[FINANCE OCR] Jenis nota:',
      receiptType,
    );
    console.log(
      '[FINANCE OCR] Foto diterima:',
      Boolean(uploadedFile),
    );

    // TAHAP 1: OCR menggunakan FastAPI + PaddleOCR.
    const extraction = await this.ocrProvider.extractReceipt({
      receiptType,
      imageBuffer: uploadedFile?.buffer,
      originalFilename: uploadedFile?.originalname,
      publicPath: storedImage.publicPath,
    });

    console.log(
      '[FINANCE OCR] Provider:',
      extraction.provider,
    );

    console.log(
      '[FINANCE OCR] Jumlah karakter rawText:',
      extraction.rawText?.length ?? 0,
    );

    // Default untuk mode simulasi.
    let items = extraction.items;
    let geminiStatus: 'success' | 'skipped' = 'skipped';

    // TAHAP 2: Ekstraksi data terstruktur menggunakan Gemini.
    if (extraction.provider === 'http-ai-ocr') {
      if (!uploadedFile) {
        throw new Error(
          'Foto nota tidak ditemukan untuk proses OCR.',
        );
      }

      if (!extraction.rawText?.trim()) {
        throw new Error(
          'FastAPI tidak menghasilkan teks OCR. Periksa respons PaddleOCR.',
        );
      }

      console.log(
        '[FINANCE GEMINI] Mengirim rawText ke Gemini...',
      );

      const geminiResult = await this.receiptExtractor.extract(
        extraction.rawText,
      );

      items = geminiResult.items;
      geminiStatus = 'success';

      console.log(
        '[FINANCE GEMINI] Berhasil dipanggil.',
      );

      console.log(
        '[FINANCE GEMINI] Jumlah item:',
        items.length,
      );

      console.log(
        '[FINANCE GEMINI] Hasil JSON:',
        JSON.stringify(geminiResult, null, 2),
      );
    } else {
      console.log(
        '[FINANCE GEMINI] Dilewati karena provider menggunakan mode simulasi.',
      );
    }

    // TAHAP 3: Kirim hasil ke frontend.
    const result = {
      receiptType: extraction.receiptType,

      merchantName: extraction.merchantName,
      receiptDate: extraction.receiptDate,

      receiptImagePath: storedImage.publicPath,

      imageStats: {
        byteSize: storedImage.byteSize,
        widthPx: storedImage.widthPx,
        heightPx: storedImage.heightPx,
      },

      items,

      rawText: extraction.rawText ?? null,
      lines: extraction.lines ?? [],

      avgConfidence: extraction.avgConfidence ?? null,
      processingTime: extraction.processingTime ?? null,

      provider: extraction.provider,
      geminiStatus,
    };

    console.log(
      '[FINANCE OCR] Proses selesai.',
    );

    this.ok(res, result);
  };

  /**
   * Menyimpan pengeluaran ke database.
   */
  readonly postExpense = (req: Request, res: Response): void => {
    const created = this.financeService.createExpense(req.body);

    this.created(res, created);
  };
}
