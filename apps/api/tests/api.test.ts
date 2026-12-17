import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp, type BuiltApp } from '../src/app.js';
import type { AppEnv } from '../src/config/env.js';
import { sanitizeAndStoreWebP, UploadValidationError } from '../src/services/imageStorage.js';
import { todayIsoWita } from '../src/db/seed.js';

let built: BuiltApp;
let tempDir: string;

async function makeLargeNoisyPng(width = 1800, height = 1200): Promise<Buffer> {
  const channels = 3;
  const raw = Buffer.alloc(width * height * channels);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 3;
      const band = ((x >> 5) + (y >> 5)) % 2 === 0 ? 18 : 0;
      raw[idx] = (Math.floor((x / width) * 180) + band + ((x ^ y) & 7)) % 255;
      raw[idx + 1] = (Math.floor((y / height) * 190) + band + ((x + y) & 7)) % 255;
      raw[idx + 2] = (120 + band + ((x * 3 + y) & 15)) % 255;
    }
  }
  return sharp(raw, { raw: { width, height, channels } }).png({ compressionLevel: 1 }).toBuffer();
}

beforeAll(async () => {
  tempDir = mkdtempSync(join(tmpdir(), 'truefresh-express-test-'));
  const env: AppEnv = {
    PORT: 0,
    NODE_ENV: 'test',
    DATABASE_PATH: join(tempDir, 'test.db'),
    UPLOAD_DIR: join(tempDir, 'uploads'),
    TEAM_REVIEW_PIN: '202606',
    COOKIE_SECRET: 'test-cookie-secret-key-min-32-characters-long',
    MAX_UPLOAD_DIR_MB: 100,
    PUBLIC_ORIGIN: 'http://localhost:3090',
    INTEGRATION_TIMEOUT_MS: 8000,
  };
  built = await buildApp(env, { enableRateLimit: false, logger: false });
});

afterAll(async () => {
  await built.close();
  rmSync(tempDir, { recursive: true, force: true });
});

describe('Express v5 Middleware Controls, OpenAPI Contract & Health Probes', () => {
  it('exposes /healthz and /readyz with X-Request-Id and Helmet nosniff headers', async () => {
    const hz = await request(built.app).get('/healthz');
    expect(hz.status).toBe(200);
    expect(hz.body.status).toBe('ok');
    expect(hz.body.engine).toBe('express@5');
    expect(hz.headers['x-request-id']).toBeTruthy();
    expect(hz.headers['x-content-type-options']).toBe('nosniff');

    const rz = await request(built.app).get('/readyz');
    expect(rz.status).toBe(200);
    expect(rz.body.sqliteWal).toBe(true);
  });

  it('serves OpenAPI 3.1.0 contract JSON with Request/Response JSON examples and interactive Zero-CDN HTML docs', async () => {
    const specRes = await request(built.app).get('/api/v1/openapi.json');
    expect(specRes.status).toBe(200);
    expect(specRes.body.openapi).toBe('3.1.0');
    expect(specRes.body.paths['/api/v1/orders/parse-wa']).toBeDefined();
    expect(specRes.body.paths['/api/v1/finance/ocr-simulate']).toBeDefined();
    expect(specRes.body.paths['/api/v1/analytics/overview']).toBeDefined();
    expect(specRes.body.components.securitySchemes.RoleCookie).toBeDefined();
    expect(specRes.body.components.securitySchemes.ReviewerPinCookie).toBeDefined();

    // Every JSON endpoint under /api/v1/ must expose concrete 2xx response examples,
    // and write endpoints must expose concrete requestBody examples
    for (const [pathKey, ops] of Object.entries(specRes.body.paths as Record<string, Record<string, Record<string, unknown>>>)) {
      if (pathKey === '/api/v1/docs' || pathKey === '/api/v1/openapi.json' || pathKey.startsWith('/uploads/')) {
        continue;
      }
      for (const [method, op] of Object.entries(ops)) {
        const responses = (op.responses ?? {}) as Record<string, { content?: Record<string, { example?: unknown }> }>;
        const okEntry = Object.entries(responses).find(([code]) => code.startsWith('2'));
        expect(okEntry, `Missing 2xx response for ${method.toUpperCase()} ${pathKey}`).toBeDefined();
        expect(okEntry?.[1]?.content?.['application/json']?.example, `Missing response example on ${method.toUpperCase()} ${pathKey}`).toBeDefined();

        if (method === 'post' || method === 'put' || method === 'patch') {
          const reqBody = op.requestBody as { content?: Record<string, { example?: unknown }> } | undefined;
          const hasReqExample = Boolean(
            reqBody?.content?.['application/json']?.example ?? reqBody?.content?.['multipart/form-data']?.example,
          );
          expect(hasReqExample, `Missing requestBody example on ${method.toUpperCase()} ${pathKey}`).toBe(true);
        }
      }
    }

    const docsRes = await request(built.app).get('/api/v1/docs');
    expect(docsRes.status).toBe(200);
    expect(docsRes.headers['content-type']).toContain('text/html');
    expect(docsRes.text).toContain('Express v5 API Contract');
    expect(docsRes.text).toContain('Format Request');
    expect(docsRes.text).toContain('Format Response');
    expect(docsRes.text).toContain('feature-group');
    expect(docsRes.text).toContain('METHOD_ORDER');
    expect(docsRes.text).toContain('data-method-filter');
    expect(docsRes.text).toContain('Mode Ringkas');

    const scriptMatch = docsRes.text.match(/<script>([\s\S]*?)<\/script>/);
    expect(scriptMatch?.[1]).toBeTruthy();
    expect(() => new vm.Script(scriptMatch![1])).not.toThrow();
  });

  it('validates both 70x50 and 100x75 thermal presets and rejects out-of-range offsets', async () => {
    const p100 = await request(built.app)
      .put('/api/v1/thermal/calibration')
      .send({ offsetXMm: 2.5, offsetYMm: -1.5, printerWidthMm: 100, printerHeightMm: 75 });
    expect(p100.status).toBe(200);
    expect(p100.body.data.printerWidthMm).toBe(100);

    const p70 = await request(built.app)
      .put('/api/v1/thermal/calibration')
      .send({ offsetXMm: 0, offsetYMm: 0, printerWidthMm: 70, printerHeightMm: 50 });
    expect(p70.status).toBe(200);

    const bad = await request(built.app)
      .put('/api/v1/thermal/calibration')
      .send({ offsetXMm: 25, offsetYMm: 0, printerWidthMm: 70, printerHeightMm: 50 });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('ERR_VAL_001');
  });
});

describe('Image Compression & Upload Hardening (2 Profiles)', () => {
  it('compresses large PNG to <= 150 KB WebP (review profile) and <= 400 KB WebP (receipt profile)', async () => {
    const bigPng = await makeLargeNoisyPng(1800, 1200);
    expect(bigPng.length).toBeGreaterThan(200_000);

    const revRes = await sanitizeAndStoreWebP(bigPng, 'review', join(tempDir, 'uploads'), 100);
    expect(revRes.byteSize).toBeLessThanOrEqual(150 * 1024);
    expect(revRes.widthPx).toBeLessThanOrEqual(1280);
    expect(revRes.publicPath).toMatch(/^\/uploads\/reviews\/[a-f0-9-]+\.webp$/);

    const ocrRes = await sanitizeAndStoreWebP(bigPng, 'receipt', join(tempDir, 'uploads'), 100);
    expect(ocrRes.byteSize).toBeLessThanOrEqual(400 * 1024);
    expect(ocrRes.widthPx).toBeLessThanOrEqual(1600);
    expect(ocrRes.publicPath).toMatch(/^\/uploads\/receipts\/[a-f0-9-]+\.webp$/);
  });

  it('rejects SVG and spoofed non-bitmap files with ERR_UPLOAD_002', async () => {
    const svgBuf = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    await expect(sanitizeAndStoreWebP(svgBuf, 'review', join(tempDir, 'uploads'), 100)).rejects.toThrow(
      UploadValidationError,
    );

    const spoofPng = Buffer.from('MZ\x90\x00This is not a real PNG image');
    await expect(sanitizeAndStoreWebP(spoofPng, 'review', join(tempDir, 'uploads'), 100)).rejects.toThrow(
      UploadValidationError,
    );
  });
});

describe('RBAC Strict Zero-Finance Isolation (KITCHEN vs OWNER)', () => {
  it('blocks /api/v1/finance/summary for KITCHEN role with 403 ERR_RBAC_001', async () => {
    const res = await request(built.app).get('/api/v1/finance/summary').set('x-tf-role', 'KITCHEN');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ERR_RBAC_001');
  });

  it('returns zero financial fields on /api/v1/kitchen/prep and excludes OFF schedules', async () => {
    const today = todayIsoWita();
    const res = await request(built.app)
      .get(`/api/v1/kitchen/prep?date=${today}&slot=PAGI`)
      .set('x-tf-role', 'KITCHEN');
    expect(res.status).toBe(200);
    const raw = res.text.toLowerCase();
    expect(raw).not.toContain('price');
    expect(raw).not.toContain('ongkir');
    expect(raw).not.toContain('margin');
    expect(raw).not.toContain('total_idr');
    expect(res.body.data.totalBoxes).toBeGreaterThan(0);
    expect(res.body.data.specialNotesQueue.some((n: { daySpecialNote: string }) => n.daySpecialNote.includes('Sawi Ijo'))).toBe(true);
  });
});

describe('Date-Scoped WA Dummy Pull, Multi-Item CRUD & Atomic Approve', () => {
  it('pulls dummy WA batch for targetDate without mutating baseline DB', async () => {
    const before = await request(built.app).get('/api/v1/orders');
    const baselineCount = before.body.data.length;

    const today = todayIsoWita();
    const pull = await request(built.app)
      .post('/api/v1/orders/pull-wa-dummy')
      .send({ targetDate: today });
    expect(pull.status).toBe(200);
    expect(pull.body.data.orders.length).toBe(4);
    expect(pull.body.data.orders[0].deliveryDate).toBe(today);

    const after = await request(built.app).get('/api/v1/orders');
    expect(after.body.data.length).toBe(baselineCount);
  });

  it('supports manual create, multi-item package update, and atomic approve syncing finance', async () => {
    const today = todayIsoWita();
    const created = await request(built.app)
      .post('/api/v1/orders')
      .send({
        customerName: 'Uji CRUD Pelanggan',
        phone: '081200001111',
        address: 'Jl. Diponegoro No. 10, Denpasar',
        deliveryDate: today,
        deliverySlot: 'PAGI',
        ongkirIdr: 10000,
        items: [{ packageName: 'Nasi kotak', quantity: 2 }],
      });
    expect(created.status).toBe(201);
    const orderId = created.body.data.id;
    expect(created.body.data.status).toBe('DRAFT_PENDING_REVIEW');

    const patched = await request(built.app)
      .patch(`/api/v1/orders/${orderId}`)
      .send({
        items: [
          { packageName: 'Paket Keluarga', quantity: 1 },
          { packageName: 'Nasi kotak', quantity: 3 },
        ],
      });
    expect(patched.status).toBe(200);
    expect(patched.body.data.items.length).toBe(2);

    const finBefore = (await request(built.app).get('/api/v1/finance/summary')).body.data.totalIncomeIdr;

    const approved = await request(built.app).post(`/api/v1/orders/${orderId}/approve`);
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe('CONFIRMED');

    const finAfter = (await request(built.app).get('/api/v1/finance/summary')).body.data.totalIncomeIdr;
    expect(finAfter).toBeGreaterThan(finBefore);
  });
});

describe('Public Review PIN Gate, Multipart WebP Upload & Status Update', () => {
  it('blocks unauthenticated review submit, unlocks via valid PIN, rate-limits brute force, and stores compressed WebP', async () => {
    const unauth = await request(built.app)
      .post('/api/v1/reviews')
      .send({
        pageSlug: '/orders',
        activeRole: 'OWNER',
        category: 'Bug UI',
        comment: 'Tes tanpa PIN harus ditolak',
      });
    expect(unauth.status).toBe(401);

    for (let i = 0; i < 5; i++) {
      const bad = await request(built.app)
        .post('/api/v1/review-auth/verify-pin')
        .send({ reviewerName: 'Widzar', pin: '000000' });
      expect(bad.status).toBe(401);
    }
    const locked = await request(built.app)
      .post('/api/v1/review-auth/verify-pin')
      .send({ reviewerName: 'Widzar', pin: '000000' });
    expect(locked.status).toBe(429);

    const ok = await request(built.app)
      .post('/api/v1/review-auth/verify-pin')
      .set('x-forwarded-for', '10.10.10.22')
      .send({ reviewerName: 'Vani', pin: '202606' });
    expect(ok.status).toBe(200);
    const rawCookie = ok.headers['set-cookie'];
    const cookieHeader = Array.isArray(rawCookie) ? rawCookie[0].split(';')[0] : String(rawCookie).split(';')[0];

    const png = await makeLargeNoisyPng(800, 600);
    const createRes = await request(built.app)
      .post('/api/v1/reviews')
      .set('Cookie', cookieHeader)
      .field('pageSlug', '/orders')
      .field('activeRole', 'OWNER')
      .field('category', 'Tambah Fitur')
      .field('comment', 'Tolong perjelas tombol Tarik Data Chat WA dan badge Belum Disetujui')
      .field('viewportWidth', '1440')
      .attach('beforeImage', png, 'before.png')
      .attach('afterImage', png, 'after.png');

    expect(createRes.status).toBe(201);
    const revData = createRes.body.data;
    expect(revData.attachments.length).toBe(2);
    for (const att of revData.attachments) {
      expect(att.byteSize).toBeLessThanOrEqual(150 * 1024);
      expect(att.filePath).toMatch(/\.webp$/);
    }

    const patchStatus = await request(built.app)
      .patch(`/api/v1/reviews/${revData.id}/status`)
      .set('Cookie', cookieHeader)
      .send({ status: 'SELESAI', resolutionNote: 'Sudah diperbaiki di OrdersPage' });
    expect(patchStatus.status).toBe(200);
    expect(patchStatus.body.data.status).toBe('SELESAI');
  });

  it('parses bundled pesanan.xlsx sample with >= 30 rows and 3 cell comments', async () => {
    const excelRes = await request(built.app).post('/api/v1/orders/import-excel-preview');
    expect(excelRes.status).toBe(200);
    expect(excelRes.body.data.rows.length).toBeGreaterThanOrEqual(30);
    expect(excelRes.body.data.commentCount).toBe(3);
  });

  it('parses multiline WhatsApp order form template while skipping parenthetical instructions', async () => {
    const res = await request(built.app)
      .post('/api/v1/orders/parse-wa')
      .send({
        rawText: [
          'Untuk Order, Silahkan Isi Form Order Berikut Kak..',
          'Nama penerima : Putu Mahendra',
          'Alamat :',
          '(Alamat Tolong Tulis Dengan Lengkap, No.Rumah, Ancer2, dan share lokasi)',
          'Jl. Puputan Renon No. 12, Denpasar (samping bank)',
          'No.Tlp : 081234567899',
          'Orderan :',
          '(untuk catering, silahkan isi tanggal pengiriman dan jumlah porsi dan paket yg dipilih)',
          '2026-11-29 siang 5 Paket Keluarga',
          'ongkir sesuai jarak : 18000',
        ].join('\n'),
      });
    expect(res.status).toBe(200);
    const parsed = res.body.data;
    expect(parsed.customerName).toBe('Putu Mahendra');
    expect(parsed.address).toContain('Jl. Puputan Renon No. 12');
    expect(parsed.address).not.toContain('Alamat Tolong Tulis');
    expect(parsed.phone).toBe('081234567899');
    expect(parsed.deliverySlot).toBe('SIANG');
    expect(parsed.ongkirIdr).toBe(18000);
    expect(parsed.items[0].packageName).toBe('Paket Keluarga');
    expect(parsed.items[0].quantity).toBe(5);
  });
});

describe('High-Concurrency >= 100 CCU Load Check', () => {
  it('handles 100 parallel reads across kitchen/prep and analytics/overview with 0 errors', async () => {
    const today = todayIsoWita();
    const jobs = Array.from({ length: 100 }, (_, i) =>
      i % 2 === 0
        ? request(built.app).get(`/api/v1/kitchen/prep?date=${today}&slot=PAGI`).set('x-tf-role', 'KITCHEN')
        : request(built.app).get('/api/v1/analytics/overview').set('x-tf-role', 'OWNER'),
    );
    const responses = await Promise.all(jobs);
    for (const r of responses) {
      expect(r.status).toBe(200);
      expect(r.body.success).toBe(true);
    }
  });
});

describe('Race-Condition & Anti-Duplicate Order Protection', () => {
  it('replays identical order cleanly when 20 concurrent POST /api/v1/orders share one Idempotency-Key', async () => {
    const beforeCount = (await request(built.app).get('/api/v1/orders')).body.data.length;
    const idemKey = 'test-race-idem-key-001';
    const payload = {
      customerName: 'Uji Race Idempotent',
      phone: '081900001122',
      address: 'Jl. Raya Kerobokan No. 5, Badung',
      deliveryDate: todayIsoWita(),
      deliverySlot: 'PAGI',
      ongkirIdr: 12000,
      items: [{ packageName: 'Paket Keluarga', quantity: 2 }],
    };

    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        request(built.app).post('/api/v1/orders').set('Idempotency-Key', idemKey).send(payload),
      ),
    );

    const createdCount = results.filter((r) => r.status === 201).length;
    const replayCount = results.filter((r) => r.status === 200 && r.headers['x-idempotent-replay'] === 'true').length;
    expect(createdCount).toBe(1);
    expect(replayCount).toBe(19);

    const uniqueOrderIds = new Set(results.map((r) => r.body.data.id));
    expect(uniqueOrderIds.size).toBe(1);

    const afterCount = (await request(built.app).get('/api/v1/orders')).body.data.length;
    expect(afterCount).toBe(beforeCount + 1);
  });

  it('rejects concurrent duplicate orders without Idempotency-Key using 409 ERR_DUPLICATE_001', async () => {
    const beforeCount = (await request(built.app).get('/api/v1/orders')).body.data.length;
    const payload = {
      customerName: 'Uji Race Fingerprint',
      phone: '081900003344',
      address: 'Jl. Sunset Road No. 99, Kuta',
      deliveryDate: todayIsoWita(),
      deliverySlot: 'SORE',
      ongkirIdr: 15000,
      items: [{ packageName: 'Nasi kotak', quantity: 4 }],
    };

    const results = await Promise.all(
      Array.from({ length: 10 }, () => request(built.app).post('/api/v1/orders').send(payload)),
    );

    const created = results.filter((r) => r.status === 201);
    const rejected = results.filter((r) => r.status === 409);
    expect(created.length).toBe(1);
    expect(rejected.length).toBe(9);
    for (const r of rejected) {
      expect(r.body.error.code).toBe('ERR_DUPLICATE_001');
    }

    const afterCount = (await request(built.app).get('/api/v1/orders')).body.data.length;
    expect(afterCount).toBe(beforeCount + 1);
  });

  it('prevents duplicate finance_entries INCOME rows under 20 concurrent approve calls', async () => {
    const createRes = await request(built.app)
      .post('/api/v1/orders')
      .send({
        customerName: 'Uji Concurrent Approve',
        phone: '081900005566',
        address: 'Jl. Gatot Subroto Tengah No. 7, Denpasar',
        deliveryDate: todayIsoWita(),
        deliverySlot: 'SIANG',
        ongkirIdr: 10000,
        items: [{ packageName: 'Paket Super Hemat', quantity: 3 }],
      });
    expect(createRes.status).toBe(201);
    const orderId = createRes.body.data.id as string;

    const approvals = await Promise.all(
      Array.from({ length: 20 }, () => request(built.app).post(`/api/v1/orders/${orderId}/approve`)),
    );
    for (const r of approvals) {
      expect(r.status).toBe(200);
      expect(r.body.data.status).toBe('CONFIRMED');
    }

    const finRes = await request(built.app).get('/api/v1/finance/summary');
    const incomeRowsForOrder = (finRes.body.data.entries as Array<{ orderId: string | null; entryType: string }>).filter(
      (e) => e.orderId === orderId && e.entryType === 'INCOME',
    );
    expect(incomeRowsForOrder.length).toBe(1);
  });
});

describe('Division Integration Rooms (AI/OCR & Data Science OOP Providers)', () => {
  it('routes POST /api/v1/finance/ocr-simulate through BaseOcrProvider for printed and handwriting hints', async () => {
    const handwriting = await request(built.app)
      .post('/api/v1/finance/ocr-simulate')
      .set('x-tf-role', 'OWNER')
      .field('receiptTypeHint', 'handwriting')
      .attach(
        'receipt',
        Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l2sAAAAASUVORK5CYII=',
          'base64',
        ),
        {
          filename: 'receipt.png',
          contentType: 'image/png',
        },
      );
    expect(handwriting.status).toBe(200);
    expect(handwriting.body.data.receiptType).toBe('handwriting');
    expect(handwriting.body.data.provider).toBe('simulated-builtin');
    expect(handwriting.body.data.items.length).toBe(3);

    const printed = await request(built.app)
      .post('/api/v1/finance/ocr-simulate')
      .set('x-tf-role', 'OWNER')
      .field('receiptTypeHint', 'printed')
      .attach(
        'receipt',
        Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l2sAAAAASUVORK5CYII=',
          'base64',
        ),
        {
          filename: 'receipt.png',
          contentType: 'image/png',
        },
      );
    expect(printed.status).toBe(200);
    expect(printed.body.data.receiptType).toBe('printed');
    expect(printed.body.data.merchantName).toContain('Lotte');
  });

  it('routes GET /api/v1/analytics/overview through BaseAnalyticsProvider with provider metadata and 4 DS charts', async () => {
    const res30 = await request(built.app)
      .get('/api/v1/analytics/overview?periodDays=30')
      .set('x-tf-role', 'OWNER');
    expect(res30.status).toBe(200);
    expect(res30.body.data.provider).toBe('sqlite-builtin');
    expect(Array.isArray(res30.body.data.packageMargins)).toBe(true);
    expect(Array.isArray(res30.body.data.loyalCustomers)).toBe(true);
    expect(Array.isArray(res30.body.data.ingredientPriceWatch)).toBe(true);

    const ds = res30.body.data.dsCharts;
    expect(ds).toBeDefined();

    // 1. Tren Komposisi Paket (100% Stacked Bar)
    expect(ds.packageCompositionWeekly.weeks.length).toBeGreaterThanOrEqual(3);
    for (const wk of ds.packageCompositionWeekly.weeks) {
      const shareSum = wk.packages.reduce((acc: number, p: { sharePct: number }) => acc + p.sharePct, 0);
      expect(shareSum).toBeGreaterThanOrEqual(99.5);
      expect(shareSum).toBeLessThanOrEqual(100.5);
    }

    // 2. Tren Beban Produksi per Hari (Senin - Sabtu)
    expect(ds.dailyProductionLoad.byDay.length).toBe(6);
    const wc = ds.dailyProductionLoad.weekCount;
    expect(wc).toBeGreaterThanOrEqual(3);
    for (const d of ds.dailyProductionLoad.byDay) {
      expect(d.avgPortions).toBe(Number((d.totalPortions / wc).toFixed(1)));
    }

    // 3. Tren Retensi & Pola OFF (Aktif = Lanjut + Baru + Kembali)
    expect(ds.weeklyRetention.weeks.length).toBeGreaterThanOrEqual(3);
    let sawJedaOff = false;
    let sawKembali = false;
    let sawBelumLanjut = false;
    for (const rw of ds.weeklyRetention.weeks) {
      expect(rw.aktifTotal).toBe(rw.lanjut + rw.baru + rw.kembali);
      if (rw.jedaOff > 0) sawJedaOff = true;
      if (rw.kembali > 0) sawKembali = true;
      if (rw.belumLanjut > 0) sawBelumLanjut = true;
    }
    expect(sawJedaOff).toBe(true);
    expect(sawKembali).toBe(true);
    expect(sawBelumLanjut).toBe(true);

    // 4. Pie Chart Mingguan (7) & Bulanan (30)
    expect(ds.paymentContribution.activePeriodDays).toBe(30);
    for (const win of [ds.paymentContribution.window7, ds.paymentContribution.window30]) {
      expect(win.customerPayments.totalIdr).toBeGreaterThan(0);
      expect(win.marketExpenses.totalIdr).toBeGreaterThan(0);
      const custPctSum = win.customerPayments.slices.reduce((a: number, s: { sharePct: number }) => a + s.sharePct, 0);
      const expPctSum = win.marketExpenses.slices.reduce((a: number, s: { sharePct: number }) => a + s.sharePct, 0);
      expect(custPctSum).toBeGreaterThanOrEqual(99.5);
      expect(custPctSum).toBeLessThanOrEqual(100.5);
      expect(expPctSum).toBeGreaterThanOrEqual(99.5);
      expect(expPctSum).toBeLessThanOrEqual(100.5);
    }

    const res7 = await request(built.app)
      .get('/api/v1/analytics/overview?periodDays=7')
      .set('x-tf-role', 'OWNER');
    expect(res7.status).toBe(200);
    expect(res7.body.data.dsCharts.paymentContribution.activePeriodDays).toBe(7);

    const blockedKitchen = await request(built.app)
      .get('/api/v1/analytics/overview')
      .set('x-tf-role', 'KITCHEN');
    expect(blockedKitchen.status).toBe(403);
    expect(blockedKitchen.body.error.code).toBe('ERR_RBAC_001');
  });
});
