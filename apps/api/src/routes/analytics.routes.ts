import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { createAnalyticsController } from '../controllers/analytics.controller.js';
import { requireOwnerRole } from '../middleware/authRbac.js';
import type { TtlSingleflightCache } from '../services/cache.js';

export function createAnalyticsRouter(db: DatabaseSync, cache: TtlSingleflightCache): Router {
  const router = Router();
  const ctrl = createAnalyticsController(db, cache);

  router.get('/overview', requireOwnerRole(), ctrl.getOverview);

  return router;
}
