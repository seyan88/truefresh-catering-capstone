import { Router } from 'express';
import type { KitchenController } from '../controllers/kitchen.controller.js';
import { requireRole } from '../middleware/authRbac.js';

export function createKitchenRouter(ctrl: KitchenController): Router {
  const router = Router();

  router.get('/prep', requireRole(['OWNER', 'KITCHEN']), ctrl.getPrep);

  return router;
}
