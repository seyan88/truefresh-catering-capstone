
import type { Request, Response } from 'express';
import { unlinkSync } from 'node:fs';
import { join } from 'node:path';
import type { AppEnv } from '../config/env.js';
import { BaseController } from '../core/BaseController.js';
import type { BaseOcrProvider } from '../integrations/ai-ocr/ocr.provider.js';
import type { ReceiptExtractor } from '../services/gemini/receipt-extractor.js';
import type { FinanceService } from '../services/finance.service.js';
import { sanitizeAndStoreWebP } from '../services/imageStorage.js';
import { AppError } from '../middleware/errorHandler.js';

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
    const files = req.files as Express.Multer.File[] | undefined;

    if (!files?.length || !files[0]?.buffer?.length) {
      throw new AppError(
        400,
        'ERR_UPLOAD_001',
        'Foto nota wajib diunggah untuk proses OCR.',
      );
    }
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
    let storedImageFilePath: string | undefined;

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

      storedImageFilePath = join(
        this.env.UPLOAD_DIR,
        'receipts',
        saved.filename,
      );
    }
    try {
      // TAHAP 1: OCR menggunakan FastAPI + PaddleOCR.
    const extraction = await this.ocrProvider.extractReceipt({
      receiptType,
      imageBuffer: uploadedFile?.buffer,
      originalFilename: uploadedFile?.originalname,
      mimeType: uploadedFile?.mimetype,
      publicPath: storedImage.publicPath,
    });


    // Default untuk mode simulasi.
    let items = extraction.items;
    let geminiStatus: 'success' | 'skipped' = 'skipped';

    // TAHAP 2: Ekstraksi data terstruktur menggunakan Gemini.
    if (extraction.provider === 'http-ai-ocr') {
      if (!uploadedFile) {
        throw new AppError(
          400,
          'ERR_UPLOAD_001',
          'Foto nota tidak ditemukan untuk proses OCR.',
        );
      }

      if (!extraction.rawText?.trim()) {
        throw new AppError(
          502,
          'ERR_OCR_EMPTY',
          'FastAPI tidak menghasilkan teks OCR. Periksa respons PaddleOCR.',
        );
      }

      const geminiResult = await this.receiptExtractor.extract(
        extraction.rawText,
      );

      items = geminiResult.items;
      geminiStatus = 'success';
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

    this.ok(res, result);
  } catch (error) {
    if (storedImageFilePath) {
      try {
        unlinkSync(storedImageFilePath);
      } catch (cleanupError) {
        console.error('Gagal menghapus file nota sementara:', cleanupError);
      }
    }

    throw error;
  }
};

  /**
   * Menyimpan pengeluaran ke database.
   */
  readonly postExpense = (req: Request, res: Response): void => {
    const created = this.financeService.createExpense(req.body);

    this.created(res, created);
  };
}
