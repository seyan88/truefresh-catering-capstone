import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { ReviewStatusPatchSchema, VerifyPinSchema } from '@truefresh/shared';
import type { AppEnv } from '../config/env.js';
import { createReviewsController } from '../controllers/reviews.controller.js';
import { requireReviewerSession } from '../middleware/authRbac.js';
import { uploadReviewImages } from '../middleware/upload.js';
import { validateBody } from '../middleware/validate.js';
import type { TtlSingleflightCache } from '../services/cache.js';

export function createReviewsRouter(db: DatabaseSync, env: AppEnv, cache: TtlSingleflightCache): Router {
  const router = Router();
  const ctrl = createReviewsController(db, env, cache);

  router.get('/api/v1/review-auth/session', ctrl.getSession);
  router.post(
    '/api/v1/review-auth/verify-pin',
    validateBody(VerifyPinSchema, 'Nama reviewer dan PIN wajib valid.'),
    ctrl.verifyPin,
  );

  router.get('/api/v1/reviews', ctrl.listReviews);
  router.get('/api/v1/reviews/summary', ctrl.getSummary);
  router.post('/api/v1/reviews', requireReviewerSession(), uploadReviewImages, ctrl.createReview);
  router.patch(
    '/api/v1/reviews/:id/status',
    requireReviewerSession(),
    validateBody(ReviewStatusPatchSchema, 'Status tidak valid.'),
    ctrl.patchStatus,
  );

  router.get('/uploads/:bucket/:filename', ctrl.serveUpload);

  return router;
}
