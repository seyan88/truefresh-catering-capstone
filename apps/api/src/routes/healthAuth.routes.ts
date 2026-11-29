import { Router } from 'express';
import { AuthLoginSimSchema, AuthSwitchRoleSchema } from '@truefresh/shared';
import type { HealthAuthController } from '../controllers/healthAuth.controller.js';
import { validateBody } from '../middleware/validate.js';

export function createHealthAuthRouter(ctrl: HealthAuthController): Router {
  const router = Router();

  router.get('/healthz', ctrl.getHealthz);
  router.get('/readyz', ctrl.getReadyz);
  router.get('/api/v1/openapi.json', ctrl.getOpenApi);
  router.get('/api/v1/docs', ctrl.getApiDocs);
  router.get('/api/v1/auth/me', ctrl.getMe);
  router.post(
    '/api/v1/auth/login-sim',
    validateBody(AuthLoginSimSchema, 'Data login simulasi tidak valid.'),
    ctrl.postLoginSim,
  );
  router.post(
    '/api/v1/auth/switch-role',
    validateBody(AuthSwitchRoleSchema, 'Peran tidak valid.'),
    ctrl.postSwitchRole,
  );

  return router;
}
