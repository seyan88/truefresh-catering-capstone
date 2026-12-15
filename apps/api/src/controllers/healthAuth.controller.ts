import type { Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { UserRole } from '@truefresh/shared';
import type { AppEnv } from '../config/env.js';
import { buildOpenApiSpec, renderApiDocsHtml } from '../contracts/openapi.js';
import { BaseController } from '../core/BaseController.js';
import { ACCESS_COOKIE_NAME, ROLE_COOKIE_NAME, signValue } from '../middleware/authRbac.js';
import { AppError } from '../middleware/errorHandler.js';
import type { AuthService } from '../services/auth.service.js';

/**
 * OOP Controller untuk Health Probe, OpenAPI Docs, Dual-Token JWT Authentications (Dicoding),
 * Manajemen Staf Khusus OWNER, & Simulasi Auth/RBAC Hybrid.
 */
export class HealthAuthController extends BaseController {
  constructor(
    private readonly db: DatabaseSync,
    private readonly env: AppEnv,
    private readonly authService: AuthService,
  ) {
    super();
  }

  readonly getHealthz = (_req: Request, res: Response): void => {
    res.json({
      status: 'ok',
      service: 'truefresh-capstone-api',
      engine: 'express@5',
      time: new Date().toISOString(),
    });
  };

  readonly getReadyz = (_req: Request, res: Response): void => {
    try {
      const row = this.db.prepare('SELECT 1 AS ok').get() as { ok: number } | undefined;
      if (row?.ok === 1) {
        res.json({ status: 'ready', sqliteWal: true });
        return;
      }
      res.status(503).json({ status: 'not_ready' });
    } catch {
      res.status(503).json({ status: 'not_ready' });
    }
  };

  readonly getOpenApi = (_req: Request, res: Response): void => {
    res.json(buildOpenApiSpec(this.env.PUBLIC_ORIGIN));
  };

  readonly getApiDocs = (_req: Request, res: Response): void => {
    res.type('text/html; charset=utf-8').send(renderApiDocsHtml());
  };

  readonly getMe = (req: Request, res: Response): void => {
    if (req.authError) {
      throw new AppError(req.authError.status, req.authError.code, req.authError.message);
    }
    if (req.authUser) {
      this.ok(res, {
        userId: req.authUser.userId,
        username: req.authUser.username,
        role: req.authUser.role,
        name: req.authUser.fullname,
        authMode: 'jwt',
      });
      return;
    }
    const role = req.activeRole;
    this.ok(res, {
      role,
      name: role === 'OWNER' ? 'Simri - Owner UMKM' : 'Tim Masak Dapur',
      authMode: 'hybrid',
    });
  };

  // --- Dicoding Token-Based Authentication (JWT Access + Refresh Token) ---
  readonly postAuthentication = (req: Request, res: Response): void => {
    const { username, password } = req.body as { username: string; password: string };
    const result = this.authService.login(username, password);
    const accessTtlMs = (this.env.ACCESS_TOKEN_TTL_SEC ?? 900) * 1000;
    res.cookie(ACCESS_COOKIE_NAME, result.accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: accessTtlMs,
    });
    this.created(res, result);
  };

  readonly putAuthentication = (req: Request, res: Response): void => {
    const { refreshToken } = req.body as { refreshToken: string };
    const result = this.authService.refreshAccessToken(refreshToken);
    const accessTtlMs = (this.env.ACCESS_TOKEN_TTL_SEC ?? 900) * 1000;
    res.cookie(ACCESS_COOKIE_NAME, result.accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: accessTtlMs,
    });
    this.ok(res, result);
  };

  readonly deleteAuthentication = (req: Request, res: Response): void => {
    const { refreshToken } = req.body as { refreshToken: string };
    this.authService.logout(refreshToken);
    res.clearCookie(ACCESS_COOKIE_NAME, { path: '/' });
    this.ok(res, { loggedOut: true });
  };

  // --- Manajemen Akun Staf Khusus OWNER (Non-Self-Register + Instant Revocation) ---
  readonly listStaff = (_req: Request, res: Response): void => {
    this.ok(res, this.authService.listStaff());
  };

  readonly createStaff = (req: Request, res: Response): void => {
    const body = req.body as { username: string; fullname: string; password: string; role: UserRole };
    const created = this.authService.createStaff(body);
    this.created(res, created);
  };

  readonly patchStaffStatus = (req: Request, res: Response): void => {
    const targetId = String(req.params.id);
    const { isActive } = req.body as { isActive: boolean };
    const updated = this.authService.setStaffStatus(targetId, isActive, req.authUser?.userId);
    this.ok(res, updated);
  };

  readonly deleteStaff = (req: Request, res: Response): void => {
    const targetId = String(req.params.id);
    const deleted = this.authService.deleteStaff(targetId, req.authUser?.userId);
    this.ok(res, deleted);
  };

  // --- Legacy Prototype Simulation Routes (hanya untuk mode hybrid) ---
  readonly postLoginSim = (req: Request, res: Response): void => {
    if (this.env.AUTH_MODE === 'strict') {
      throw new AppError(403, 'ERR_AUTH_STRICT', 'Mode login simulasi dinonaktifkan pada AUTH_MODE=strict. Gunakan POST /api/v1/authentications.');
    }
    const data = req.body as { role: 'OWNER' | 'KITCHEN'; name: string };
    res.cookie(ROLE_COOKIE_NAME, signValue(data.role, this.env.COOKIE_SECRET), {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 24 * 60 * 60 * 1000,
    });
    this.ok(res, data);
  };

  readonly postSwitchRole = (req: Request, res: Response): void => {
    if (this.env.AUTH_MODE === 'strict') {
      throw new AppError(403, 'ERR_AUTH_STRICT', 'Switch role simulasi dinonaktifkan pada AUTH_MODE=strict.');
    }
    const data = req.body as { role: 'OWNER' | 'KITCHEN' };
    res.cookie(ROLE_COOKIE_NAME, signValue(data.role, this.env.COOKIE_SECRET), {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 24 * 60 * 60 * 1000,
    });
    this.ok(res, { role: data.role });
  };
}
