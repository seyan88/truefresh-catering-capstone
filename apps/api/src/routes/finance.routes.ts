import { Router } from 'express';
import { ExpenseCreateSchema } from '@truefresh/shared';
import type { FinanceController } from '../controllers/finance.controller.js';
import { requireOwnerRole } from '../middleware/authRbac.js';
import { uploadSingleReceipt } from '../middleware/upload.js';
import { validateBody } from '../middleware/validate.js';

export function createFinanceRouter(ctrl: FinanceController): Router {
  const router = Router();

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
