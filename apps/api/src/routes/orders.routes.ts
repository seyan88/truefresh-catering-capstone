import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import {
  OrderCreateSchema,
  OrderPatchSchema,
  ParseWaOrderSchema,
  PullWaDummySchema,
  ScheduleDayPatchSchema,
} from '@truefresh/shared';
import { createOrdersController } from '../controllers/orders.controller.js';
import { requireOwnerRole } from '../middleware/authRbac.js';
import { uploadSingleExcel } from '../middleware/upload.js';
import { validateBody } from '../middleware/validate.js';
import type { TtlSingleflightCache } from '../services/cache.js';

export function createOrdersRouter(db: DatabaseSync, cache: TtlSingleflightCache): Router {
  const router = Router();
  const ctrl = createOrdersController(db, cache);

  router.use(requireOwnerRole());

  router.get('/', ctrl.list);
  router.post(
    '/pull-wa-dummy',
    validateBody(PullWaDummySchema, 'Tanggal target tidak valid (YYYY-MM-DD).'),
    ctrl.pullWaDummy,
  );
  router.post(
    '/parse-wa',
    validateBody(ParseWaOrderSchema, 'Teks WA wajib diisi (5-4000 karakter).'),
    ctrl.parseWa,
  );
  router.post('/import-excel-preview', uploadSingleExcel, ctrl.importExcelPreview);
  router.post('/', validateBody(OrderCreateSchema, 'Data pesanan tidak valid.'), ctrl.create);
  router.patch('/:id', validateBody(OrderPatchSchema, 'Perubahan pesanan tidak valid.'), ctrl.patch);
  router.delete('/:id', ctrl.remove);
  router.patch(
    '/:id/schedule-day',
    validateBody(ScheduleDayPatchSchema, 'Data jadwal harian tidak valid.'),
    ctrl.patchScheduleDay,
  );
  router.post('/:id/approve', ctrl.approve);

  return router;
}
