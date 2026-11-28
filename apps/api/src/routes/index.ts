import type { Express } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { AppEnv } from '../config/env.js';
import type { TtlSingleflightCache } from '../services/cache.js';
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
  app.use('/', createHealthAuthRouter(db, env));
  app.use('/api/v1/orders', createOrdersRouter(db, cache));
  app.use('/api/v1/thermal', createThermalRouter(db));
  app.use('/api/v1/kitchen', createKitchenRouter(db, cache));
  app.use('/api/v1', createFinanceRouter(db, env, cache));
  app.use('/api/v1/analytics', createAnalyticsRouter(db, cache));
  app.use('/', createReviewsRouter(db, env, cache));
}
