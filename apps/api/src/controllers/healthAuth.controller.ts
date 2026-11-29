import type { Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { AppEnv } from '../config/env.js';
import { buildOpenApiSpec, renderApiDocsHtml } from '../contracts/openapi.js';
import { BaseController } from '../core/BaseController.js';
import { ROLE_COOKIE_NAME, signValue } from '../middleware/authRbac.js';

/**
 * OOP Controller untuk Health Probe, OpenAPI Docs, & Simulasi Auth/RBAC.
 */
export class HealthAuthController extends BaseController {
  constructor(
    private readonly db: DatabaseSync,
    private readonly env: AppEnv,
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
    const role = req.activeRole;
    this.ok(res, {
      role,
      name: role === 'OWNER' ? 'Simri - Owner UMKM' : 'Tim Masak Dapur',
    });
  };

  readonly postLoginSim = (req: Request, res: Response): void => {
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
