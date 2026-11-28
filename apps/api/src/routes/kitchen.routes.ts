import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { createKitchenController } from '../controllers/kitchen.controller.js';
import { requireRole } from '../middleware/authRbac.js';
import type { TtlSingleflightCache } from '../services/cache.js';

export function createKitchenRouter(db: DatabaseSync, cache: TtlSingleflightCache): Router {
  const router = Router();
  const ctrl = createKitchenController(db, cache);

  router.get('/prep', requireRole(['OWNER', 'KITCHEN']), ctrl.getPrep);

  return router;
}
