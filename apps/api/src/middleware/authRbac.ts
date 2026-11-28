import { createHmac, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { UserRole } from '@truefresh/shared';

export const REVIEWER_COOKIE_NAME = 'tf_reviewer';
export const ROLE_COOKIE_NAME = 'tf_role';

declare global {
  namespace Express {
    interface Request {
      activeRole: UserRole;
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

/**
 * Menyematkan konteks peran aktif (OWNER/KITCHEN) & sesi reviewer PIN ke setiap request.
 */
export function attachAuthContext(secret: string): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.activeRole = getActiveRoleFromRequest(req, secret);
    req.reviewerName = getReviewerFromRequest(req, secret);
    next();
  };
}

/**
 * Penegakan Role-Based Access Control (RBAC) berbasis middleware Express.
 */
export function requireRole(allowedRoles: UserRole[]): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    const role = req.activeRole ?? 'OWNER';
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
