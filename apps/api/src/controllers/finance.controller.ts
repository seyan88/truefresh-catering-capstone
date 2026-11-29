import type { Request, Response } from 'express';
import type { AppEnv } from '../config/env.js';
import { BaseController } from '../core/BaseController.js';
import type { BaseOcrProvider } from '../integrations/ai-ocr/ocr.provider.js';
import type { FinanceService } from '../services/finance.service.js';
import { sanitizeAndStoreWebP } from '../services/imageStorage.js';

/**
 * OOP Controller untuk modul Keuangan, Autocomplete Bahan, & OCR Struk Pasar.
 */
export class FinanceController extends BaseController {
  constructor(
    private readonly financeService: FinanceService,
    private readonly ocrProvider: BaseOcrProvider,
    private readonly env: AppEnv,
  ) {
    super();
  }

  readonly getSummary = (_req: Request, res: Response): void => {
    this.ok(res, this.financeService.getSummary());
  };

  readonly getAutocomplete = (req: Request, res: Response): void => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    this.ok(res, this.financeService.autocompleteIngredients(q));
  };

  readonly postOcrSimulate = async (req: Request, res: Response): Promise<void> => {
    const rawHint = (req.body as { receiptTypeHint?: unknown } | undefined)?.receiptTypeHint;
    const receiptType: 'printed' | 'handwriting' = rawHint === 'handwriting' ? 'handwriting' : 'printed';
    let storedImage = { publicPath: '', byteSize: 0, widthPx: 0, heightPx: 0 };
    let uploadedFile: Express.Multer.File | undefined;

    const files = req.files as Express.Multer.File[] | undefined;
    if (files && files.length > 0 && files[0].buffer.length > 0) {
      uploadedFile = files[0];
      const saved = await sanitizeAndStoreWebP(uploadedFile.buffer, 'receipt', this.env.UPLOAD_DIR, this.env.MAX_UPLOAD_DIR_MB);
      storedImage = {
        publicPath: saved.publicPath,
        byteSize: saved.byteSize,
        widthPx: saved.widthPx,
        heightPx: saved.heightPx,
      };
    }

    const extraction = await this.ocrProvider.extractReceipt({
      receiptType,
      imageBuffer: uploadedFile?.buffer,
      originalFilename: uploadedFile?.originalname,
      publicPath: storedImage.publicPath,
    });

    this.ok(res, {
      receiptType: extraction.receiptType,
      merchantName: extraction.merchantName,
      receiptDate: extraction.receiptDate,
      receiptImagePath: storedImage.publicPath,
      imageStats: {
        byteSize: storedImage.byteSize,
        widthPx: storedImage.widthPx,
        heightPx: storedImage.heightPx,
      },
      items: extraction.items,
      provider: extraction.provider,
    });
  };

  readonly postExpense = (req: Request, res: Response): void => {
    const created = this.financeService.createExpense(req.body);
    this.created(res, created);
  };
}
