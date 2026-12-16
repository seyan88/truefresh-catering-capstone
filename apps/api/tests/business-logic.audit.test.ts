import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp, type BuiltApp } from '../src/app.js';
import type { AppEnv } from '../src/config/env.js';
import { openDatabase } from '../src/db/database.js';
import { SqliteAnalyticsProvider } from '../src/integrations/data-science/analytics.provider.js';

describe('Automated Business-Logic Audit — Orders, Kitchen, Finance, & 4 DS Formulas', () => {
  let built: BuiltApp;
  let tempDir: string;

  beforeAll(async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'truefresh-biz-audit-'));
    const env: AppEnv = {
      PORT: 0,
      NODE_ENV: 'test',
      DATABASE_PATH: join(tempDir, 'audit.db'),
      UPLOAD_DIR: join(tempDir, 'uploads'),
      TEAM_REVIEW_PIN: '202606',
      COOKIE_SECRET: 'test-cookie-secret-key-min-32-characters-long',
      AUTH_MODE: 'hybrid',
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

  it('Rule 1 (Multi-day Order Math): computes totalIdr from active non-OFF scheduleDays + ongkirIdr', async () => {
    const createRes = await request(built.app)
      .post('/api/v1/orders')
      .send({
        customerName: 'Audit Multi Hari',
        phone: '081234560001',
        address: 'Jl. Tukad Yeh Aya No. 99',
        deliveryDate: '2027-06-14',
        deliverySlot: 'PAGI',
        ongkirIdr: 15000,
        status: 'DRAFT_PENDING_REVIEW',
        items: [
          {
            packageName: 'Nasi kotak',
            quantity: 2,
            unitPriceIdr: 32000,
            scheduleDays: [
              { serviceDate: '2027-06-14', quantity: 2, isOff: false, daySpecialNote: '' },
              { serviceDate: '2027-06-15', quantity: 2, isOff: true, daySpecialNote: 'Libur' },
              { serviceDate: '2027-06-16', quantity: 3, isOff: false, daySpecialNote: 'Tambah 1 porsi' },
            ],
          },
        ],
      });

    expect(createRes.status).toBe(201);
    // Active boxes = 2 + 0 (OFF) + 3 = 5 boxes * 32.000 + 15.000 ongkir = 175.000
    expect(createRes.body.data.totalIdr).toBe(175000);

    // DRAFT order MUST NOT appear in kitchen prep yet
    const kitchenBefore = await request(built.app)
      .get('/api/v1/kitchen/prep?date=2027-06-14&slot=PAGI')
      .set('x-tf-role', 'KITCHEN');
    expect(kitchenBefore.status).toBe(200);
    expect(kitchenBefore.body.data.totalBoxes).toBe(0);

    const orderId = createRes.body.data.id as string;
    const orderItemId = createRes.body.data.items[0].id as string;

    // Approve -> enters kitchen & syncs exact 175.000 INCOME
    const finBefore = (await request(built.app).get('/api/v1/finance/summary')).body.data.totalIncomeIdr as number;
    const approveRes = await request(built.app).post(`/api/v1/orders/${orderId}/approve`);
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('CONFIRMED');

    const finAfterApprove = (await request(built.app).get('/api/v1/finance/summary')).body.data.totalIncomeIdr as number;
    expect(finAfterApprove - finBefore).toBe(175000);

    // Kitchen prep now includes 2027-06-14 (2 boxes) & excludes 2027-06-15 (OFF = 0 boxes)
    const kitchenDay1 = await request(built.app)
      .get('/api/v1/kitchen/prep?date=2027-06-14&slot=PAGI')
      .set('x-tf-role', 'KITCHEN');
    expect(kitchenDay1.body.data.totalBoxes).toBe(2);

    const kitchenOffDay = await request(built.app)
      .get('/api/v1/kitchen/prep?date=2027-06-15&slot=PAGI')
      .set('x-tf-role', 'KITCHEN');
    expect(kitchenOffDay.body.data.totalBoxes).toBe(0);

    // Rule 2 (Ongkir-only PATCH): updates orders.total_idr AND syncs CONFIRMED finance_entries.amount_idr
    const patchOngkir = await request(built.app)
      .patch(`/api/v1/orders/${orderId}`)
      .send({ ongkirIdr: 25000 });
    expect(patchOngkir.status).toBe(200);
    expect(patchOngkir.body.data.totalIdr).toBe(185000);

    const finAfterOngkir = (await request(built.app).get('/api/v1/finance/summary')).body.data.totalIncomeIdr as number;
    expect(finAfterOngkir - finBefore).toBe(185000);

    // Rule 3 (Schedule-Day Cross-Order IDOR Guard): wrong orderId MUST return 404
    const crossOrderAttempt = await request(built.app)
      .patch('/api/v1/orders/ord-gya/schedule-day')
      .send({ orderItemId, serviceDate: '2027-06-16', quantity: 0, isOff: true, daySpecialNote: 'Hijack' });
    expect(crossOrderAttempt.status).toBe(404);

    // Rule 4 (Schedule-Day OFF toggle): recalculates total_idr & syncs finance_entries (-3 * 32.000 = -96.000 -> 89.000)
    const toggleOff = await request(built.app)
      .patch(`/api/v1/orders/${orderId}/schedule-day`)
      .send({ orderItemId, serviceDate: '2027-06-16', quantity: 3, isOff: true, daySpecialNote: 'Cancel mendadak' });
    expect(toggleOff.status).toBe(200);

    const finAfterOff = (await request(built.app).get('/api/v1/finance/summary')).body.data.totalIncomeIdr as number;
    expect(finAfterOff - finBefore).toBe(89000);

    // Rule 5 (Atomic DELETE): removes linked INCOME so zero ghost income remains
    const delRes = await request(built.app).delete(`/api/v1/orders/${orderId}`);
    expect(delRes.status).toBe(200);

    const finAfterDelete = (await request(built.app).get('/api/v1/finance/summary')).body.data.totalIncomeIdr as number;
    expect(finAfterDelete).toBe(finBefore);
  });

  it('Rule 6 (Finance Summary Accuracy > 60 rows): aggregates ALL finance_entries without LIMIT 60 truncation', async () => {
    const before = (await request(built.app).get('/api/v1/finance/summary')).body.data;
    const baseExpense = before.totalExpenseIdr as number;

    // Insert 65 expenses directly into DB to exceed the 60-row UI listing limit
    const ins = built.db.prepare(
      "INSERT INTO finance_entries (id, entry_type, order_id, receipt_type, receipt_image_path, title, amount_idr, entry_date) VALUES (?, 'EXPENSE', NULL, 'printed', '', ?, ?, ?)",
    );
    built.db.exec('BEGIN IMMEDIATE');
    for (let i = 1; i <= 65; i++) {
      ins.run(`fin-bulk-${i}`, `Belanja Uji ${i}`, 10000, '2026-10-01');
    }
    built.db.exec('COMMIT');

    const after = (await request(built.app).get('/api/v1/finance/summary')).body.data;
    expect(after.entries.length).toBeLessThanOrEqual(60);
    expect(after.totalExpenseIdr).toBe(baseExpense + 650000);
    expect(after.netMarginIdr).toBe(after.totalIncomeIdr - after.totalExpenseIdr);
  });

  it('Rule 7 (Exact Mathematical Proof for all 4 DS Formulas on isolated ground-truth DB)', async () => {
    const isoDb = openDatabase(':memory:');
    try {
      // Seed 3 menu packages & 4 customers
      isoDb.exec(`
        INSERT INTO menu_packages (id, name, default_price_idr) VALUES
          ('p1', 'Nasi kotak', 32000),
          ('p2', 'Paket Super Hemat', 28000),
          ('p3', 'Paket Keluarga', 46000);
        INSERT INTO customers (id, name) VALUES
          ('c1', 'Andi'), ('c2', 'Budi'), ('c3', 'Citra'), ('c4', 'Dewi');
      `);

      // Week 1 (2026-11-02 Mon .. 2026-11-07 Sat):
      // c1: Nasi kotak 4 (Mon) + 6 (Wed) = 10; c2: Paket Keluarga 10 (Wed) -> Total W1 = 20 (50% NK, 50% PK, 0% PSH)
      // Week 2 (2026-11-09 Mon .. 2026-11-14 Sat):
      // c1: lanjut (Paket Super Hemat 5 Tue); c2: belumLanjut (no record); c3: jedaOff (is_off=1 Thu); c4: baru (Nasi kotak 5 Thu)
      // Week 3 (2026-11-16 Mon .. 2026-11-21 Sat):
      // c1: lanjut (Nasi kotak 4 Sat); c2: kembali! (Paket Keluarga 6 Wed); DRAFT order c4 must be IGNORED!
      isoDb.exec(`
        INSERT INTO orders (id, customer_id, status, delivery_date, delivery_slot, ongkir_idr, total_idr) VALUES
          ('o1', 'c1', 'CONFIRMED', '2026-11-02', 'PAGI', 0, 320000),
          ('o2', 'c2', 'CONFIRMED', '2026-11-04', 'PAGI', 0, 460000),
          ('o3', 'c1', 'CONFIRMED', '2026-11-10', 'PAGI', 0, 140000),
          ('o4', 'c3', 'CONFIRMED', '2026-11-12', 'PAGI', 0, 0),
          ('o5', 'c4', 'CONFIRMED', '2026-11-12', 'PAGI', 0, 160000),
          ('o6', 'c1', 'CONFIRMED', '2026-11-21', 'PAGI', 0, 128000),
          ('o7', 'c2', 'CONFIRMED', '2026-11-18', 'PAGI', 0, 276000),
          ('o_draft', 'c4', 'DRAFT_PENDING_REVIEW', '2026-11-18', 'PAGI', 0, 999000);

        INSERT INTO order_items (id, order_id, package_id, quantity, unit_price_idr) VALUES
          ('i1', 'o1', 'p1', 4, 32000),
          ('i2', 'o2', 'p3', 10, 46000),
          ('i3', 'o3', 'p2', 5, 28000),
          ('i4', 'o4', 'p1', 1, 32000),
          ('i5', 'o5', 'p1', 5, 32000),
          ('i6', 'o6', 'p1', 4, 32000),
          ('i7', 'o7', 'p3', 6, 46000),
          ('i_draft', 'o_draft', 'p3', 50, 46000);

        INSERT INTO order_schedule_days (id, order_item_id, service_date, quantity, is_off) VALUES
          ('d1a', 'i1', '2026-11-02', 4, 0),
          ('d1b', 'i1', '2026-11-04', 6, 0),
          ('d2',  'i2', '2026-11-04', 10, 0),
          ('d3',  'i3', '2026-11-10', 5, 0),
          ('d4',  'i4', '2026-11-12', 0, 1),
          ('d5',  'i5', '2026-11-12', 5, 0),
          ('d6',  'i6', '2026-11-21', 4, 0),
          ('d7',  'i7', '2026-11-18', 6, 0),
          ('d_draft', 'i_draft', '2026-11-18', 50, 0);

        INSERT INTO finance_entries (id, entry_type, order_id, title, amount_idr, entry_date) VALUES
          ('f1', 'INCOME', 'o1', 'W1', 300000, '2026-11-04'),
          ('f2', 'INCOME', 'o3', 'W2', 200000, '2026-11-12'),
          ('f3', 'INCOME', 'o6', 'W3-a', 100000, '2026-11-18'),
          ('f4', 'INCOME', 'o7', 'W3-b', 400000, '2026-11-21'),
          ('fe1', 'EXPENSE', NULL, 'Exp W1', 150000, '2026-11-04'),
          ('fe2', 'EXPENSE', NULL, 'Exp W3', 350000, '2026-11-20');
      `);

      const provider = new SqliteAnalyticsProvider(isoDb);
      const out = await provider.computeOverview({ fromDate: '2026-11-01', toDate: '2026-11-30', periodDays: 30 });
      const { packageCompositionWeekly, dailyProductionLoad, weeklyRetention, paymentContribution } = out.dsCharts;

      // 1. Package Composition Week 1: 10 NK (50%), 10 PK (50%), 0 PSH (0%)
      expect(packageCompositionWeekly.weeks.length).toBe(3);
      const w1Comp = packageCompositionWeekly.weeks[0];
      expect(w1Comp.totalPortions).toBe(20);
      expect(w1Comp.packages.find((p) => p.packageName === 'Nasi kotak')?.sharePct).toBe(50);
      expect(w1Comp.packages.find((p) => p.packageName === 'Paket Keluarga')?.sharePct).toBe(50);
      expect(w1Comp.packages.find((p) => p.packageName === 'Paket Super Hemat')?.sharePct).toBe(0);

      // 2. Daily Production Load: Rabu = 6 + 10 + 6 = 22 (busiest), weekCount = 3 -> avg = 7.3
      expect(dailyProductionLoad.weekCount).toBe(3);
      expect(dailyProductionLoad.busiestDay).toBe('Rabu');
      const rabu = dailyProductionLoad.byDay.find((d) => d.day === 'Rabu')!;
      expect(rabu.totalPortions).toBe(22);
      expect(rabu.avgPortions).toBe(7.3);

      // 3. Weekly Retention exact state transitions
      expect(weeklyRetention.weeks).toEqual([
        expect.objectContaining({ weekStart: '2026-11-02', baru: 2, lanjut: 0, kembali: 0, aktifTotal: 2, jedaOff: 0, belumLanjut: 0 }),
        expect.objectContaining({ weekStart: '2026-11-09', baru: 1, lanjut: 1, kembali: 0, aktifTotal: 2, jedaOff: 1, belumLanjut: 1 }),
        expect.objectContaining({ weekStart: '2026-11-16', baru: 0, lanjut: 1, kembali: 1, aktifTotal: 2, jedaOff: 0, belumLanjut: 1 }),
      ]);

      // 4. Payment Contribution 30d total = 1.000.000 (W1: 30%, W2: 20%, W3: 50%), 7d (Nov 15..21) total = 500.000 (20% + 80%)
      expect(paymentContribution.anchorDate).toBe('2026-11-21');
      expect(paymentContribution.window30.customerPayments.totalIdr).toBe(1000000);
      expect(paymentContribution.window30.customerPayments.slices.map((s) => s.sharePct)).toEqual([30, 20, 50]);
      expect(paymentContribution.window7.customerPayments.totalIdr).toBe(500000);
      expect(paymentContribution.window7.customerPayments.slices.map((s) => s.sharePct)).toEqual([20, 80]);
      expect(paymentContribution.window30.marketExpenses.totalIdr).toBe(500000);
      expect(paymentContribution.window30.marketExpenses.slices.map((s) => s.sharePct)).toEqual([30, 70]);
    } finally {
      isoDb.close();
    }
  });
});
