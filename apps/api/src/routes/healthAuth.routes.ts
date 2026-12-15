import { Router } from 'express';
import {
  AuthLoginSchema,
  AuthLoginSimSchema,
  AuthLogoutSchema,
  AuthRefreshSchema,
  AuthSwitchRoleSchema,
  StaffCreateSchema,
  StaffStatusPatchSchema,
} from '@truefresh/shared';
import type { HealthAuthController } from '../controllers/healthAuth.controller.js';
import { requireOwnerRole } from '../middleware/authRbac.js';
import { validateBody } from '../middleware/validate.js';

export function createHealthAuthRouter(ctrl: HealthAuthController): Router {
  const router = Router();

  router.get('/healthz', ctrl.getHealthz);
  router.get('/readyz', ctrl.getReadyz);
  router.get('/api/v1/openapi.json', ctrl.getOpenApi);
  router.get('/api/v1/docs', ctrl.getApiDocs);
  router.get('/api/v1/auth/me', ctrl.getMe);

  // Token-Based Authentication (JWT Access & Refresh Token - Dicoding Back-End Standard)
  router.post(
    '/api/v1/authentications',
    validateBody(AuthLoginSchema, 'Username dan password wajib valid.'),
    ctrl.postAuthentication,
  );
  router.put(
    '/api/v1/authentications',
    validateBody(AuthRefreshSchema, 'Refresh token wajib valid.'),
    ctrl.putAuthentication,
  );
  router.delete(
    '/api/v1/authentications',
    validateBody(AuthLogoutSchema, 'Refresh token wajib valid.'),
    ctrl.deleteAuthentication,
  );

  // Manajemen Akun Staf Khusus OWNER (Non-Self-Register & Instant Revocation)
  router.get('/api/v1/auth/staff', requireOwnerRole(), ctrl.listStaff);
  router.post(
    '/api/v1/auth/staff',
    requireOwnerRole(),
    validateBody(StaffCreateSchema, 'Data akun staf tidak valid.'),
    ctrl.createStaff,
  );
  router.patch(
    '/api/v1/auth/staff/:id/status',
    requireOwnerRole(),
    validateBody(StaffStatusPatchSchema, 'Status aktif staf tidak valid.'),
    ctrl.patchStaffStatus,
  );
  router.delete('/api/v1/auth/staff/:id', requireOwnerRole(), ctrl.deleteStaff);

  // Rute Simulasi Prototipe (kompatibilitas FE mode hybrid)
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
