import { Router } from 'express';
import type { AnalyticsController } from '../controllers/analytics.controller.js';
import { requireOwnerRole } from '../middleware/authRbac.js';

export function createAnalyticsRouter(ctrl: AnalyticsController): Router {
  const router = Router();

  router.get('/overview', requireOwnerRole(), ctrl.getOverview);

  return router;
}
