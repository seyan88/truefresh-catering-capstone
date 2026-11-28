import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { ExpenseCreateSchema } from '@truefresh/shared';
import type { AppEnv } from '../config/env.js';
import { createFinanceController } from '../controllers/finance.controller.js';
import { requireOwnerRole } from '../middleware/authRbac.js';
import { uploadSingleReceipt } from '../middleware/upload.js';
import { validateBody } from '../middleware/validate.js';
import type { TtlSingleflightCache } from '../services/cache.js';

export function createFinanceRouter(db: DatabaseSync, env: AppEnv, cache: TtlSingleflightCache): Router {
  const router = Router();
  const ctrl = createFinanceController(db, env, cache);

  router.use(requireOwnerRole());

  router.get('/finance/summary', ctrl.getSummary);
  router.get('/ingredients/autocomplete', ctrl.getAutocomplete);
  router.post('/finance/ocr-simulate', uploadSingleReceipt, ctrl.postOcrSimulate);
  router.post(
    '/finance/expenses',
    validateBody(ExpenseCreateSchema, 'Data pengeluaran tidak valid.'),
    ctrl.postExpense,
  );

  return router;
}
