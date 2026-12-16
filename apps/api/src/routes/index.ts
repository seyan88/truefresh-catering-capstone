
import type { Express } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { AppEnv } from '../config/env.js';

import { AnalyticsController } from '../controllers/analytics.controller.js';
import { FinanceController } from '../controllers/finance.controller.js';
import { HealthAuthController } from '../controllers/healthAuth.controller.js';
import { KitchenController } from '../controllers/kitchen.controller.js';
import { OrdersController } from '../controllers/orders.controller.js';
import { ReviewsController } from '../controllers/reviews.controller.js';
import { ThermalController } from '../controllers/thermal.controller.js';

import { createOcrProvider } from '../integrations/ai-ocr/ocr.provider.js';
import { createAnalyticsProvider } from '../integrations/data-science/analytics.provider.js';

import type { TtlSingleflightCache } from '../services/cache.js';
import { AsyncKeyMutex } from '../services/concurrencyLock.js';
import { FinanceRepository, FinanceService } from '../services/finance.service.js';
import { OrderRepository, OrderService } from '../services/order.service.js';
import { ReceiptExtractor } from '../services/gemini/receipt-extractor.js';

import { createAnalyticsRouter } from './analytics.routes.js';
import { createFinanceRouter } from './finance.routes.js';
import { createHealthAuthRouter } from './healthAuth.routes.js';
import { createKitchenRouter } from './kitchen.routes.js';
import { createOrdersRouter } from './orders.routes.js';
import { createReviewsRouter } from './reviews.routes.js';
import { createThermalRouter } from './thermal.routes.js';

export function registerRoutes(
  app: Express,
  db: DatabaseSync,
  env: AppEnv,
  cache: TtlSingleflightCache,
): void {
  const mutex = new AsyncKeyMutex();

  // Repositories & Services
  const orderRepo = new OrderRepository(db);
  const orderService = new OrderService(orderRepo, cache, mutex);

  const financeRepo = new FinanceRepository(db);
  const financeService = new FinanceService(financeRepo, cache);

  // Integrasi AI/OCR
  const ocrProvider = createOcrProvider(env);
  const receiptExtractor = new ReceiptExtractor(env);
  const analyticsProvider = createAnalyticsProvider(db, env);

  // Domain Controllers
  const healthAuthCtrl = new HealthAuthController(db, env);
  const ordersCtrl = new OrdersController(orderService);
  const thermalCtrl = new ThermalController(db);
  const kitchenCtrl = new KitchenController(db, cache);

  const financeCtrl = new FinanceController(
    financeService,
    ocrProvider,
    receiptExtractor,
    env,
  );

  const analyticsCtrl = new AnalyticsController(analyticsProvider, cache);
  const reviewsCtrl = new ReviewsController(db, env, cache);

  // Routes
  app.use('/', createHealthAuthRouter(healthAuthCtrl));
  app.use('/api/v1/orders', createOrdersRouter(ordersCtrl));
  app.use('/api/v1/thermal', createThermalRouter(thermalCtrl));
  app.use('/api/v1/kitchen', createKitchenRouter(kitchenCtrl));
  app.use('/api/v1', createFinanceRouter(financeCtrl));
  app.use('/api/v1/analytics', createAnalyticsRouter(analyticsCtrl));
  app.use('/', createReviewsRouter(reviewsCtrl));
}
