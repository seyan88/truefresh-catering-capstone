import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Request, Response } from 'express';
import { BaseController } from '../core/BaseController.js';
import { todayIsoWita } from '../db/seed.js';
import { AppError } from '../middleware/errorHandler.js';
import type { OrderService } from '../services/order.service.js';
import { getDummyWaBatchForDate, parsePesananXlsxBuffer, parseRawWaText } from '../services/waParser.js';

/**
 * OOP Controller untuk modul Antrean Pesanan, WA Parser, Impor Excel, & Approve Atomic.
 */
export class OrdersController extends BaseController {
  constructor(private readonly orderService: OrderService) {
    super();
  }

  readonly list = (req: Request, res: Response): void => {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const date = typeof req.query.date === 'string' ? req.query.date : undefined;
    this.ok(res, this.orderService.listOrders(status, date));
  };

  readonly pullWaDummy = (req: Request, res: Response): void => {
    const { targetDate } = req.body as { targetDate: string };
    const batch = getDummyWaBatchForDate(targetDate);
    this.ok(res, {
      targetDate,
      pulledCount: batch.length,
      orders: batch,
    });
  };

  readonly parseWa = (req: Request, res: Response): void => {
    const { rawText } = req.body as { rawText: string };
    const extracted = parseRawWaText(rawText, todayIsoWita());
    this.ok(res, extracted);
  };

  readonly importExcelPreview = (req: Request, res: Response): void => {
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
      this.ok(res, preview);
    } catch (err) {
      throw new AppError(400, 'ERR_VAL_001', (err as Error).message);
    }
  };

  readonly create = async (req: Request, res: Response): Promise<void> => {
    const rawKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    const { order, replayed } = await this.orderService.createOrder(req.body, rawKey);
    if (replayed) {
      res.setHeader('X-Idempotent-Replay', 'true');
      this.ok(res, order, 200);
      return;
    }
    this.created(res, order);
  };

  readonly patch = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params.id);
    const updated = await this.orderService.patchOrder(id, req.body);
    if (!updated) {
      throw new AppError(404, 'ERR_VAL_001', 'Pesanan tidak ditemukan.');
    }
    this.ok(res, updated);
  };

  readonly remove = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params.id);
    const ok = await this.orderService.deleteOrder(id);
    if (!ok) {
      throw new AppError(404, 'ERR_VAL_001', 'Pesanan tidak ditemukan.');
    }
    this.ok(res, { deletedId: id });
  };

  readonly patchScheduleDay = (req: Request, res: Response): void => {
    const orderId = String(req.params.id);
    const ok = this.orderService.upsertScheduleDay(orderId, req.body);
    if (!ok) {
      throw new AppError(404, 'ERR_VAL_001', 'Item pesanan tidak ditemukan pada pesanan ini.');
    }
    this.ok(res, req.body);
  };

  readonly approve = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params.id);
    const updated = await this.orderService.approveOrder(id);
    if (!updated) {
      throw new AppError(404, 'ERR_VAL_001', 'Pesanan tidak ditemukan.');
    }
    this.ok(res, updated);
  };
}
