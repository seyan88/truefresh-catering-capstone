import type { Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { AppEnv } from '../config/env.js';
import type { TtlSingleflightCache } from '../services/cache.js';
import { todayIsoWita } from '../db/seed.js';
import { sanitizeAndStoreWebP } from '../services/imageStorage.js';
import { autocompleteIngredients, createExpense, getFinanceSummary } from '../services/finance.service.js';

export function createFinanceController(db: DatabaseSync, env: AppEnv, cache: TtlSingleflightCache) {
  return {
    getSummary(_req: Request, res: Response): void {
      res.json({ success: true, data: getFinanceSummary(db) });
    },

    getAutocomplete(req: Request, res: Response): void {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      res.json({ success: true, data: autocompleteIngredients(db, q) });
    },

    async postOcrSimulate(req: Request, res: Response): Promise<void> {
      const rawHint = (req.body as { receiptTypeHint?: unknown } | undefined)?.receiptTypeHint;
      const receiptType: 'printed' | 'handwriting' = rawHint === 'handwriting' ? 'handwriting' : 'printed';
      let storedImage = { publicPath: '', byteSize: 0, widthPx: 0, heightPx: 0 };

      const files = req.files as Express.Multer.File[] | undefined;
      if (files && files.length > 0 && files[0].buffer.length > 0) {
        const saved = await sanitizeAndStoreWebP(files[0].buffer, 'receipt', env.UPLOAD_DIR, env.MAX_UPLOAD_DIR_MB);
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

      res.json({
        success: true,
        data: {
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
        },
      });
    },

    postExpense(req: Request, res: Response): void {
      const created = createExpense(db, cache, req.body);
      res.status(201).json({ success: true, data: created });
    },
  };
}
