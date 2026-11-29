import { Router } from 'express';
import { ReviewStatusPatchSchema, VerifyPinSchema } from '@truefresh/shared';
import type { ReviewsController } from '../controllers/reviews.controller.js';
import { requireReviewerSession } from '../middleware/authRbac.js';
import { uploadReviewImages } from '../middleware/upload.js';
import { validateBody } from '../middleware/validate.js';

export function createReviewsRouter(ctrl: ReviewsController): Router {
  const router = Router();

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
