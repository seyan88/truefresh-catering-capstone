import { Router } from 'express';
import { ExpenseCreateSchema } from '@truefresh/shared';
import type { FinanceController } from '../controllers/finance.controller.js';
import { requireOwnerRole } from '../middleware/authRbac.js';
import { uploadSingleReceipt } from '../middleware/upload.js';
import { validateBody } from '../middleware/validate.js';

export function createFinanceRouter(ctrl: FinanceController): Router {
  const router = Router();

  router.get('/finance/summary', requireOwnerRole(), ctrl.getSummary);
  router.get('/ingredients/autocomplete', requireOwnerRole(), ctrl.getAutocomplete);
  router.post('/finance/ocr-simulate', requireOwnerRole(), uploadSingleReceipt, ctrl.postOcrSimulate);
  router.post(
    '/finance/expenses',
    requireOwnerRole(),
    validateBody(ExpenseCreateSchema, 'Data pengeluaran tidak valid.'),
    ctrl.postExpense,
  );

  return router;
}
