import { createHmac, timingSafeEqual } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { UserRole } from '@truefresh/shared';
import type { AppEnv } from '../config/env.js';
import type { TokenManager } from '../security/tokenManager.js';

export const REVIEWER_COOKIE_NAME = 'tf_reviewer';
export const ROLE_COOKIE_NAME = 'tf_role';
export const ACCESS_COOKIE_NAME = 'tf_access';

export interface AuthenticatedUserContext {
  userId: string;
  username: string;
  fullname: string;
  role: UserRole;
}

export interface AuthErrorContext {
  status: number;
  code: string;
  message: string;
}

declare global {
  namespace Express {
    interface Request {
      activeRole: UserRole;
      authUser: AuthenticatedUserContext | null;
      authError: AuthErrorContext | null;
      reviewerName: string | null;
    }
  }
}

export function signValue(payload: string, secret: string): string {
  const sig = createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySignedValue(token: string, secret: string): string | null {
  const idx = token.lastIndexOf('.');
  if (idx <= 0) return null;
  const payload = token.slice(0, idx);
  const expected = signValue(payload, secret);
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return null;
  return timingSafeEqual(a, b) ? payload : null;
}

export function constantTimePinMatch(inputPin: string, expectedPin: string): boolean {
  const a = Buffer.from(inputPin);
  const b = Buffer.from(expectedPin);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function getActiveRoleFromRequest(req: Request, secret: string): UserRole {
  const headerRole = req.headers['x-tf-role'];
  if (headerRole === 'KITCHEN' || headerRole === 'OWNER') {
    return headerRole;
  }
  const cookieVal = typeof req.cookies?.[ROLE_COOKIE_NAME] === 'string' ? req.cookies[ROLE_COOKIE_NAME] : undefined;
  if (cookieVal) {
    const verified = verifySignedValue(cookieVal, secret);
    if (verified === 'KITCHEN' || verified === 'OWNER') {
      return verified;
    }
  }
  return 'OWNER';
}

export function getReviewerFromRequest(req: Request, secret: string): string | null {
  const cookieVal =
    typeof req.cookies?.[REVIEWER_COOKIE_NAME] === 'string' ? req.cookies[REVIEWER_COOKIE_NAME] : undefined;
  if (!cookieVal) return null;
  const payload = verifySignedValue(cookieVal, secret);
  if (!payload) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { name?: string };
    return parsed.name ?? null;
  } catch {
    return null;
  }
}

export function makeReviewerCookieValue(reviewerName: string, secret: string): string {
  const payload = Buffer.from(JSON.stringify({ name: reviewerName, iat: Date.now() })).toString('base64url');
  return signValue(payload, secret);
}

function extractBearerOrAccessCookie(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.trim().length > 0) {
    if (authHeader.toLowerCase().startsWith('bearer ')) {
      return authHeader.slice(7).trim();
    }
    return '__MALFORMED__';
  }
  const accessCookie =
    typeof req.cookies?.[ACCESS_COOKIE_NAME] === 'string' ? req.cookies[ACCESS_COOKIE_NAME].trim() : '';
  return accessCookie.length > 0 ? accessCookie : null;
}

/**
 * Menyematkan konteks autentikasi JWT (Bearer/HttpOnly cookie), validasi status aktif staf di SQLite,
 * fallback simulasi hybrid (bila AUTH_MODE=hybrid), serta sesi reviewer PIN ke setiap request.
 */
export function attachAuthContext(
  env: AppEnv,
  db: DatabaseSync,
  tokenManager: TokenManager,
): RequestHandler {
  const isStrict = env.AUTH_MODE === 'strict';
  const findUserStmt = db.prepare(
    'SELECT id, username, fullname, role, is_active FROM users WHERE id = ? LIMIT 1',
  );

  return (req: Request, _res: Response, next: NextFunction): void => {
    req.reviewerName = getReviewerFromRequest(req, env.COOKIE_SECRET);
    req.authUser = null;
    req.authError = null;

    const rawToken = extractBearerOrAccessCookie(req);
    if (rawToken !== null) {
      if (rawToken === '__MALFORMED__' || rawToken.length === 0) {
        req.authError = {
          status: 401,
          code: 'ERR_AUTH_001',
          message: 'Format header Authorization Bearer tidak valid.',
        };
        req.activeRole = 'KITCHEN';
        next();
        return;
      }

      try {
        const claims = tokenManager.verifyAccessToken(rawToken);
        const userRow = findUserStmt.get(claims.userId) as
          | { id: string; username: string; fullname: string; role: UserRole; is_active: number }
          | undefined;

        if (!userRow || Number(userRow.is_active) !== 1) {
          req.authError = {
            status: 401,
            code: 'ERR_AUTH_REVOKED',
            message: 'Akun telah dinonaktifkan atau dihapus oleh Owner.',
          };
          req.activeRole = 'KITCHEN';
          next();
          return;
        }

        // Peran selalu diambil dari database & JWT terverifikasi — mengabaikan spoof header x-tf-role
        req.authUser = {
          userId: userRow.id,
          username: userRow.username,
          fullname: userRow.fullname,
          role: userRow.role,
        };
        req.activeRole = userRow.role;
        next();
        return;
      } catch {
        req.authError = {
          status: 401,
          code: 'ERR_AUTH_001',
          message: 'Access token tidak valid atau kedaluwarsa.',
        };
        req.activeRole = 'KITCHEN';
        next();
        return;
      }
    }

    if (isStrict) {
      req.authError = {
        status: 401,
        code: 'ERR_AUTH_001',
        message: 'Autentikasi Bearer JWT wajib disertakan pada mode ketat.',
      };
      req.activeRole = 'KITCHEN';
      next();
      return;
    }

    // Mode hybrid (prototipe interaktif): fallback ke header/cookie peran selama FE belum migrasi penuh
    req.activeRole = getActiveRoleFromRequest(req, env.COOKIE_SECRET);
    next();
  };
}

/**
 * Penegakan Authentication (401) diikuti Role-Based Access Control / Authorization (403).
 */
export function requireRole(allowedRoles: UserRole[]): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.authError) {
      res.status(req.authError.status).json({
        success: false,
        error: {
          code: req.authError.code,
          message: req.authError.message,
          requestId: req.requestId,
        },
      });
      return;
    }

    const role = req.activeRole;
    if (!allowedRoles.includes(role)) {
      const message =
        role === 'KITCHEN' && !allowedRoles.includes('KITCHEN')
          ? 'Akses ditolak: peran KITCHEN dilarang membaca atau mengubah data finansial/admin.'
          : 'Akses ditolak: peran tidak diizinkan mengakses resource ini.';
      res.status(403).json({
        success: false,
        error: {
          code: 'ERR_RBAC_001',
          message,
          requestId: req.requestId,
        },
      });
      return;
    }
    next();
  };
}

export function requireOwnerRole(): RequestHandler {
  return requireRole(['OWNER']);
}

export function requireReviewerSession(): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.reviewerName) {
      res.status(401).json({
        success: false,
        error: {
          code: 'ERR_PIN_001',
          message: 'Verifikasi nama tim & PIN terlebih dahulu sebelum memperbarui atau mengirim revisi.',
          requestId: req.requestId,
        },
      });
      return;
    }
    next();
  };
}
