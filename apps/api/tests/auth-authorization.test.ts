import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp, type BuiltApp } from '../src/app.js';
import type { AppEnv } from '../src/config/env.js';
import { TokenManager } from '../src/security/tokenManager.js';

const ACCESS_KEY = 'a'.repeat(64);
const REFRESH_KEY = 'b'.repeat(64);

function makeEnv(dbPath: string, uploadDir: string, authMode: 'strict' | 'hybrid'): AppEnv {
  return {
    PORT: 0,
    NODE_ENV: 'test',
    DATABASE_PATH: dbPath,
    UPLOAD_DIR: uploadDir,
    TEAM_REVIEW_PIN: '202606',
    COOKIE_SECRET: 'test-cookie-secret-key-min-32-characters-long',
    ACCESS_TOKEN_KEY: ACCESS_KEY,
    REFRESH_TOKEN_KEY: REFRESH_KEY,
    ACCESS_TOKEN_TTL_SEC: 900,
    REFRESH_TOKEN_TTL_SEC: 604800,
    AUTH_MODE: authMode,
    DEFAULT_OWNER_PASSWORD: 'TrueFreshOwner2026!',
    DEFAULT_KITCHEN_PASSWORD: 'DapurTrueFresh2026!',
    MAX_UPLOAD_DIR_MB: 100,
    PUBLIC_ORIGIN: 'http://localhost:3090',
    INTEGRATION_TIMEOUT_MS: 8000,
  };
}

describe('Dicoding Back-End Authentication & Authorization (AUTH_MODE=strict)', () => {
  let built: BuiltApp;
  let tempDir: string;
  let ownerAccessToken = '';
  let ownerRefreshToken = '';
  let kitchenAccessToken = '';

  beforeAll(async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'truefresh-auth-strict-'));
    built = await buildApp(
      makeEnv(join(tempDir, 'strict.db'), join(tempDir, 'uploads'), 'strict'),
      { enableRateLimit: false, logger: false },
    );
  });

  afterAll(async () => {
    await built.close();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('stores user passwords hashed with salted scrypt (never plaintext) and rejects wrong credentials with 401', async () => {
    const row = built.db
      .prepare("SELECT password_hash FROM users WHERE username = 'owner'")
      .get() as { password_hash: string };
    expect(row.password_hash).toMatch(/^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
    expect(row.password_hash).not.toContain('TrueFreshOwner2026!');

    const badPass = await request(built.app)
      .post('/api/v1/authentications')
      .send({ username: 'owner', password: 'WrongPassword999!' });
    expect(badPass.status).toBe(401);
    expect(badPass.body.error.code).toBe('ERR_AUTH_001');
  });

  it('blocks unauthenticated and spoofed x-tf-role requests with 401 ERR_AUTH_001 across all protected routes', async () => {
    const protectedEndpoints = [
      '/api/v1/auth/me',
      '/api/v1/auth/staff',
      '/api/v1/orders',
      '/api/v1/thermal/labels',
      '/api/v1/kitchen/prep',
      '/api/v1/finance/summary',
      '/api/v1/analytics/overview',
    ];
    for (const ep of protectedEndpoints) {
      const res = await request(built.app).get(ep).set('x-tf-role', 'OWNER');
      expect(res.status, `Expected 401 on ${ep} without JWT`).toBe(401);
      expect(res.body.error.code).toBe('ERR_AUTH_001');
    }

    const simBlocked = await request(built.app)
      .post('/api/v1/auth/login-sim')
      .send({ role: 'OWNER', name: 'Attacker' });
    expect(simBlocked.status).toBe(403);
    expect(simBlocked.body.error.code).toBe('ERR_AUTH_STRICT');
  });

  it('issues dual JWT tokens on login, rotates access token via refresh token, and revokes on logout', async () => {
    const loginRes = await request(built.app)
      .post('/api/v1/authentications')
      .send({ username: 'owner', password: 'TrueFreshOwner2026!' });
    expect(loginRes.status).toBe(201);
    expect(loginRes.body.data.accessToken).toBeTruthy();
    expect(loginRes.body.data.refreshToken).toBeTruthy();
    expect(loginRes.body.data.user.role).toBe('OWNER');
    expect(loginRes.body.data.user.passwordHash).toBeUndefined();
    expect(loginRes.body.data.user.password_hash).toBeUndefined();

    ownerAccessToken = loginRes.body.data.accessToken;
    ownerRefreshToken = loginRes.body.data.refreshToken;

    const meRes = await request(built.app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${ownerAccessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.username).toBe('owner');
    expect(meRes.body.data.authMode).toBe('jwt');

    // Refresh token must NOT be accepted as an Access Token (separate keys & typ check)
    const wrongUse = await request(built.app)
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${ownerRefreshToken}`);
    expect(wrongUse.status).toBe(401);

    // Valid refresh generates new access token
    const refRes = await request(built.app)
      .put('/api/v1/authentications')
      .send({ refreshToken: ownerRefreshToken });
    expect(refRes.status).toBe(200);
    expect(refRes.body.data.accessToken).toBeTruthy();

    // Logout removes refresh token from authentications table
    const logoutRes = await request(built.app)
      .delete('/api/v1/authentications')
      .send({ refreshToken: ownerRefreshToken });
    expect(logoutRes.status).toBe(200);

    // Refresh after logout must fail with 401
    const refAfterLogout = await request(built.app)
      .put('/api/v1/authentications')
      .send({ refreshToken: ownerRefreshToken });
    expect(refAfterLogout.status).toBe(401);
    expect(refAfterLogout.body.error.code).toBe('ERR_AUTH_002');
  });

  it('rejects expired and tampered JWT access tokens with 401', async () => {
    const tm = new TokenManager(ACCESS_KEY, REFRESH_KEY, 900, 604800);
    const expiredToken = tm.generateAccessToken(
      { userId: 'usr-owner-simri', username: 'owner', role: 'OWNER' },
      -10,
    );
    const expRes = await request(built.app)
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expRes.status).toBe(401);
    expect(expRes.body.error.code).toBe('ERR_AUTH_001');

    const tampered = `${ownerAccessToken.slice(0, -4)}AAAA`;
    const tampRes = await request(built.app)
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${tampered}`);
    expect(tampRes.status).toBe(401);
  });

  it('prevents KITCHEN JWT from escalating privilege via spoofed x-tf-role: OWNER header (strict RBAC 403)', async () => {
    const kitchenLogin = await request(built.app)
      .post('/api/v1/authentications')
      .send({ username: 'dapur', password: 'DapurTrueFresh2026!' });
    expect(kitchenLogin.status).toBe(201);
    kitchenAccessToken = kitchenLogin.body.data.accessToken;

    // Even with spoofed x-tf-role: OWNER, JWT role KITCHEN must win and return 403!
    const ownerOnlyRoutes = [
      '/api/v1/finance/summary',
      '/api/v1/analytics/overview',
      '/api/v1/orders',
      '/api/v1/thermal/labels',
      '/api/v1/auth/staff',
    ];
    for (const ep of ownerOnlyRoutes) {
      const res = await request(built.app)
        .get(ep)
        .set('Authorization', `Bearer ${kitchenAccessToken}`)
        .set('x-tf-role', 'OWNER');
      expect(res.status, `KITCHEN must be blocked with 403 on ${ep}`).toBe(403);
      expect(res.body.error.code).toBe('ERR_RBAC_001');
    }

    // KITCHEN CAN access /api/v1/kitchen/prep with zero finance leak
    const kitchenPrep = await request(built.app)
      .get('/api/v1/kitchen/prep')
      .set('Authorization', `Bearer ${kitchenAccessToken}`);
    expect(kitchenPrep.status).toBe(200);
    expect(kitchenPrep.text.toLowerCase()).not.toContain('total_idr');
  });

  it('enforces OWNER-only staff creation and instant token revocation when ex-staff is deactivated (Advisor Felicia rule)', async () => {
    // KITCHEN cannot create staff
    const kitchenCreate = await request(built.app)
      .post('/api/v1/auth/staff')
      .set('Authorization', `Bearer ${kitchenAccessToken}`)
      .send({ username: 'rogue_staff', fullname: 'Rogue', password: 'Password123!', role: 'OWNER' });
    expect(kitchenCreate.status).toBe(403);

    // OWNER creates new kitchen staff
    const created = await request(built.app)
      .post('/api/v1/auth/staff')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({ username: 'chef_wayan', fullname: 'Wayan Dapur', password: 'PasswordWayan2026!', role: 'KITCHEN' });
    expect(created.status).toBe(201);
    const staffId = created.body.data.id as string;

    // Staff logs in & accesses kitchen prep
    const staffLogin = await request(built.app)
      .post('/api/v1/authentications')
      .send({ username: 'chef_wayan', password: 'PasswordWayan2026!' });
    expect(staffLogin.status).toBe(201);
    const staffAccess = staffLogin.body.data.accessToken as string;
    const staffRefresh = staffLogin.body.data.refreshToken as string;

    const beforeRevoke = await request(built.app)
      .get('/api/v1/kitchen/prep')
      .set('Authorization', `Bearer ${staffAccess}`);
    expect(beforeRevoke.status).toBe(200);

    // OWNER deactivates ex-staff -> immediate access & refresh revocation!
    const deact = await request(built.app)
      .patch(`/api/v1/auth/staff/${staffId}/status`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({ isActive: false });
    expect(deact.status).toBe(200);
    expect(deact.body.data.isActive).toBe(false);

    // Still-unexpired access token MUST be rejected immediately with 401 ERR_AUTH_REVOKED
    const afterRevoke = await request(built.app)
      .get('/api/v1/kitchen/prep')
      .set('Authorization', `Bearer ${staffAccess}`);
    expect(afterRevoke.status).toBe(401);
    expect(afterRevoke.body.error.code).toBe('ERR_AUTH_REVOKED');

    // Refresh token also revoked
    const refreshAfterRevoke = await request(built.app)
      .put('/api/v1/authentications')
      .send({ refreshToken: staffRefresh });
    expect(refreshAfterRevoke.status).toBe(401);

    // OWNER cannot deactivate or delete self
    const selfDeact = await request(built.app)
      .patch('/api/v1/auth/staff/usr-owner-simri/status')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({ isActive: false });
    expect(selfDeact.status).toBe(400);

    // OWNER can permanently delete deactivated staff
    const delStaff = await request(built.app)
      .delete(`/api/v1/auth/staff/${staffId}`)
      .set('Authorization', `Bearer ${ownerAccessToken}`);
    expect(delStaff.status).toBe(200);
    expect(delStaff.body.data.deletedId).toBe(staffId);
  });

  it('blocks ALL business endpoints & receipt uploads with 401 (zero data) when unauthenticated, while keeping /api/v1/reviews accessible', async () => {
    const receiptsDir = join(tempDir, 'uploads', 'receipts');
    mkdirSync(receiptsDir, { recursive: true });
    const receiptFile = '00000000-0000-4000-8000-000000000001.webp';
    writeFileSync(join(receiptsDir, receiptFile), Buffer.from('RIFF....WEBP'));

    const protectedPaths = [
      '/api/v1/orders',
      '/api/v1/thermal/labels',
      '/api/v1/kitchen/prep',
      '/api/v1/finance/summary',
      '/api/v1/analytics/overview',
      '/api/v1/auth/staff',
      `/uploads/receipts/${receiptFile}`,
    ];

    for (const path of protectedPaths) {
      const res = await request(built.app).get(path).set('x-tf-role', 'OWNER');
      expect(res.status, `Expected 401 on ${path}`).toBe(401);
      expect(res.body?.data).toBeUndefined();
    }

    // KITCHEN JWT cannot access receipt uploads (403)
    const kitchenLogin = await request(built.app)
      .post('/api/v1/authentications')
      .send({ username: 'dapur', password: 'DapurTrueFresh2026!' });
    const kitchenToken = kitchenLogin.body.data.accessToken as string;
    const kitchenReceipt = await request(built.app)
      .get(`/uploads/receipts/${receiptFile}`)
      .set('Authorization', `Bearer ${kitchenToken}`);
    expect(kitchenReceipt.status).toBe(403);
    expect(kitchenReceipt.body.error.code).toBe('ERR_RBAC_001');

    // OWNER JWT CAN access receipt uploads (200)
    const ownerReceipt = await request(built.app)
      .get(`/uploads/receipts/${receiptFile}`)
      .set('Authorization', `Bearer ${ownerAccessToken}`);
    expect(ownerReceipt.status).toBe(200);

    // financeRouter MUST NOT intercept public review endpoints in strict mode
    const revList = await request(built.app).get('/api/v1/reviews');
    expect(revList.status).toBe(200);
    const revSummary = await request(built.app).get('/api/v1/reviews/summary');
    expect(revSummary.status).toBe(200);
    const revSession = await request(built.app).get('/api/v1/review-auth/session');
    expect(revSession.status).toBe(200);
  });
});

describe('Hybrid Mode Compatibility & Strict Bearer Rejection', () => {
  let built: BuiltApp;
  let tempDir: string;

  beforeAll(async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'truefresh-auth-hybrid-'));
    built = await buildApp(
      makeEnv(join(tempDir, 'hybrid.db'), join(tempDir, 'uploads'), 'hybrid'),
      { enableRateLimit: false, logger: false },
    );
  });

  afterAll(async () => {
    await built.close();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('rejects invalid Bearer token with 401 even in hybrid mode (never falls back to OWNER)', async () => {
    const res = await request(built.app)
      .get('/api/v1/finance/summary')
      .set('Authorization', 'Bearer invalid.jwt.token')
      .set('x-tf-role', 'OWNER');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('ERR_AUTH_001');
  });
});
