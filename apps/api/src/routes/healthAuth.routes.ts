import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { AuthLoginSimSchema, AuthSwitchRoleSchema } from '@truefresh/shared';
import type { AppEnv } from '../config/env.js';
import { createHealthAuthController } from '../controllers/healthAuth.controller.js';
import { validateBody } from '../middleware/validate.js';

export function createHealthAuthRouter(db: DatabaseSync, env: AppEnv): Router {
  const router = Router();
  const ctrl = createHealthAuthController(db, env);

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
