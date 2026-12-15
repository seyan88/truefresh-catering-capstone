import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { UserRole } from '@truefresh/shared';
import { AppError } from '../middleware/errorHandler.js';

export interface JwtAuthPayload {
  userId: string;
  username: string;
  role: UserRole;
  typ: 'access' | 'refresh';
  iat: number;
  exp: number;
}

export interface TokenPayloadInput {
  userId: string;
  username: string;
  role: UserRole;
}

/**
 * Hash password menggunakan scrypt + random salt 16-byte bawaan Node.js crypto (Zero-Cost, tanpa native addon).
 */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function base64UrlEncodeJson(obj: unknown): string {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
}

function signHs256(signingInput: string, secretKey: string): string {
  return createHmac('sha256', secretKey).update(signingInput).digest('base64url');
}

/**
 * JWT Token Manager (RFC 7519 HS256 Dual-Token: ACCESS_TOKEN_KEY & REFRESH_TOKEN_KEY terpisah).
 * Mengikuti pola Dicoding Back-End Fundamental (Modul 46661 - JWT Token Manager).
 */
export class TokenManager {
  constructor(
    private readonly accessTokenKey: string,
    private readonly refreshTokenKey: string,
    private readonly accessTtlSec = 900,
    private readonly refreshTtlSec = 604800,
  ) {}

  generateAccessToken(payload: TokenPayloadInput, customTtlSec?: number): string {
    const nowSec = Math.floor(Date.now() / 1000);
    const ttl = customTtlSec ?? this.accessTtlSec;
    const claims: JwtAuthPayload = {
      userId: payload.userId,
      username: payload.username,
      role: payload.role,
      typ: 'access',
      iat: nowSec,
      exp: nowSec + ttl,
    };
    return this.signClaims(claims, this.accessTokenKey);
  }

  generateRefreshToken(payload: TokenPayloadInput, customTtlSec?: number): string {
    const nowSec = Math.floor(Date.now() / 1000);
    const ttl = customTtlSec ?? this.refreshTtlSec;
    const claims: JwtAuthPayload = {
      userId: payload.userId,
      username: payload.username,
      role: payload.role,
      typ: 'refresh',
      iat: nowSec,
      exp: nowSec + ttl,
    };
    return this.signClaims(claims, this.refreshTokenKey);
  }

  verifyAccessToken(token: string): JwtAuthPayload {
    const claims = this.verifyWithKey(token, this.accessTokenKey, 'ERR_AUTH_001', 'Access token tidak valid atau kedaluwarsa.');
    if (claims.typ !== 'access') {
      throw new AppError(401, 'ERR_AUTH_001', 'Token yang dikirim bukan access token.');
    }
    return claims;
  }

  verifyRefreshToken(token: string): JwtAuthPayload {
    const claims = this.verifyWithKey(token, this.refreshTokenKey, 'ERR_AUTH_002', 'Refresh token tidak valid atau kedaluwarsa.');
    if (claims.typ !== 'refresh') {
      throw new AppError(401, 'ERR_AUTH_002', 'Token yang dikirim bukan refresh token.');
    }
    return claims;
  }

  private signClaims(claims: JwtAuthPayload, secretKey: string): string {
    const header = base64UrlEncodeJson({ alg: 'HS256', typ: 'JWT' });
    const body = base64UrlEncodeJson(claims);
    const signingInput = `${header}.${body}`;
    const signature = signHs256(signingInput, secretKey);
    return `${signingInput}.${signature}`;
  }

  private verifyWithKey(
    token: string,
    secretKey: string,
    errorCode: string,
    errorMessage: string,
  ): JwtAuthPayload {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new AppError(401, errorCode, errorMessage);
    }
    const [headerB64, payloadB64, sigB64] = parts;
    if (!headerB64 || !payloadB64 || !sigB64) {
      throw new AppError(401, errorCode, errorMessage);
    }

    const expectedSig = signHs256(`${headerB64}.${payloadB64}`, secretKey);
    const a = Buffer.from(sigB64);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new AppError(401, errorCode, errorMessage);
    }

    try {
      const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as { alg?: string };
      if (header.alg !== 'HS256') {
        throw new AppError(401, errorCode, errorMessage);
      }
      const claims = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as Partial<JwtAuthPayload>;
      const nowSec = Math.floor(Date.now() / 1000);
      if (
        typeof claims.userId !== 'string' ||
        typeof claims.username !== 'string' ||
        (claims.role !== 'OWNER' && claims.role !== 'KITCHEN') ||
        (claims.typ !== 'access' && claims.typ !== 'refresh') ||
        typeof claims.exp !== 'number' ||
        claims.exp <= nowSec
      ) {
        throw new AppError(401, errorCode, errorMessage);
      }
      return claims as JwtAuthPayload;
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(401, errorCode, errorMessage);
    }
  }
}
