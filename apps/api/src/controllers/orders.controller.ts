import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { TtlSingleflightCache } from '../services/cache.js';
import { todayIsoWita } from '../db/seed.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  approveOrder,
  createOrder,
  deleteOrder,
  patchOrder,
  queryOrders,
  upsertScheduleDay,
} from '../services/order.service.js';
import { getDummyWaBatchForDate, parsePesananXlsxBuffer, parseRawWaText } from '../services/waParser.js';

export function createOrdersController(db: DatabaseSync, cache: TtlSingleflightCache) {
  return {
    list(req: Request, res: Response): void {
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const date = typeof req.query.date === 'string' ? req.query.date : undefined;
      res.json({ success: true, data: queryOrders(db, status, date) });
    },

    pullWaDummy(req: Request, res: Response): void {
      const { targetDate } = req.body as { targetDate: string };
      const batch = getDummyWaBatchForDate(targetDate);
      res.json({
        success: true,
        data: {
          targetDate,
          pulledCount: batch.length,
          orders: batch,
        },
      });
    },

    parseWa(req: Request, res: Response): void {
      const { rawText } = req.body as { rawText: string };
      const extracted = parseRawWaText(rawText, todayIsoWita());
      res.json({ success: true, data: extracted });
    },

    importExcelPreview(req: Request, res: Response): void {
      const files = req.files as Express.Multer.File[] | undefined;
      let fileBuffer: Buffer | null = files && files.length > 0 ? files[0].buffer : null;

      if (!fileBuffer) {
        const localSamplePaths = [
          resolve(process.cwd(), 'apps/api/samples/pesanan.xlsx'),
          resolve(process.cwd(), 'samples/pesanan.xlsx'),
          resolve(process.cwd(), 'data/pesanan.xlsx'),
          '/mnt/e/PC/Bootcamp/Decoding/Captsone-Project/Data/pesanan.xlsx',
        ];
        for (const candidate of localSamplePaths) {
          if (existsSync(candidate)) {
            fileBuffer = readFileSync(candidate);
            break;
          }
        }
      }

      if (!fileBuffer) {
        throw new AppError(400, 'ERR_VAL_001', 'Mohon unggah file .xlsx (pesanan.xlsx) untuk dipratinjau.');
      }

      try {
        const preview = parsePesananXlsxBuffer(fileBuffer);
        res.json({ success: true, data: preview });
      } catch (err) {
        throw new AppError(400, 'ERR_VAL_001', (err as Error).message);
      }
    },

    create(req: Request, res: Response): void {
      const created = createOrder(db, cache, req.body);
      res.status(201).json({ success: true, data: created });
    },

    patch(req: Request, res: Response): void {
      const id = String(req.params.id);
      const updated = patchOrder(db, cache, id, req.body);
      if (!updated) {
        throw new AppError(404, 'ERR_VAL_001', 'Pesanan tidak ditemukan.');
      }
      res.json({ success: true, data: updated });
    },

    remove(req: Request, res: Response): void {
      const id = String(req.params.id);
      const ok = deleteOrder(db, cache, id);
      if (!ok) {
        throw new AppError(404, 'ERR_VAL_001', 'Pesanan tidak ditemukan.');
      }
      res.json({ success: true, data: { deletedId: id } });
    },

    patchScheduleDay(req: Request, res: Response): void {
      const ok = upsertScheduleDay(db, cache, req.body);
      if (!ok) {
        throw new AppError(404, 'ERR_VAL_001', 'Item pesanan tidak ditemukan.');
      }
      res.json({ success: true, data: req.body });
    },

    approve(req: Request, res: Response): void {
      const id = String(req.params.id);
      const updated = approveOrder(db, cache, id);
      if (!updated) {
        throw new AppError(404, 'ERR_VAL_001', 'Pesanan tidak ditemukan.');
      }
      res.json({ success: true, data: updated });
    },
  };
}
