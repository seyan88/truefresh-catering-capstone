import type { Request, Response } from 'express';
import type { AppEnv } from '../config/env.js';
import { BaseController } from '../core/BaseController.js';
import { todayIsoWita } from '../db/seed.js';
import type { FinanceService } from '../services/finance.service.js';
import { sanitizeAndStoreWebP } from '../services/imageStorage.js';

/**
 * OOP Controller untuk modul Keuangan, Autocomplete Bahan, & OCR Struk Pasar.
 */
export class FinanceController extends BaseController {
  constructor(
    private readonly financeService: FinanceService,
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

    const files = req.files as Express.Multer.File[] | undefined;
    if (files && files.length > 0 && files[0].buffer.length > 0) {
      const saved = await sanitizeAndStoreWebP(files[0].buffer, 'receipt', this.env.UPLOAD_DIR, this.env.MAX_UPLOAD_DIR_MB);
      storedImage = {
        publicPath: saved.publicPath,
        byteSize: saved.byteSize,
        widthPx: saved.widthPx,
        heightPx: saved.heightPx,
      };
    }

    const simulatedItems =
      receiptType === 'handwriting'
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

    this.ok(res, {
      receiptType,
      merchantName: receiptType === 'handwriting' ? 'Pasar Badung - Lapak Ibu Komang' : 'Lotte Grosir Denpasar',
      receiptDate: todayIsoWita(),
      receiptImagePath: storedImage.publicPath,
      imageStats: {
        byteSize: storedImage.byteSize,
        widthPx: storedImage.widthPx,
        heightPx: storedImage.heightPx,
      },
      items: simulatedItems,
    });
  };

  readonly postExpense = (req: Request, res: Response): void => {
    const created = this.financeService.createExpense(req.body);
    this.created(res, created);
  };
}
