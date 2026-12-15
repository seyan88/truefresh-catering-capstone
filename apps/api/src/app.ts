import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { AppEnv } from './config/env.js';
import { createLogger } from './config/logger.js';
import { openDatabase } from './db/database.js';
import { seedDatabaseIfEmpty } from './db/seed.js';
import { attachAuthContext } from './middleware/authRbac.js';
import { createErrorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createRequestContextMiddlewares } from './middleware/requestContext.js';
import {
  createCorsMiddleware,
  createGlobalRateLimiter,
  createHelmetMiddleware,
} from './middleware/security.js';
import { registerRoutes } from './routes/index.js';
import { TokenManager } from './security/tokenManager.js';
import { TtlSingleflightCache } from './services/cache.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

export interface BuiltApp {
  app: Express;
  db: DatabaseSync;
  cache: TtlSingleflightCache;
  close: () => Promise<void>;
}

export async function buildApp(
  env: AppEnv,
  opts?: { enableRateLimit?: boolean; logger?: boolean },
): Promise<BuiltApp> {
  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');

  const logger = createLogger(env, opts?.logger !== false);
  const db = openDatabase(env.DATABASE_PATH);
  seedDatabaseIfEmpty(db, {
    ownerPassword: env.DEFAULT_OWNER_PASSWORD,
    kitchenPassword: env.DEFAULT_KITCHEN_PASSWORD,
  });
  const cache = new TtlSingleflightCache();

  const accessKey =
    env.ACCESS_TOKEN_KEY ?? createHash('sha256').update(`${env.COOKIE_SECRET}:access`).digest('hex');
  const refreshKey =
    env.REFRESH_TOKEN_KEY ?? createHash('sha256').update(`${env.COOKIE_SECRET}:refresh`).digest('hex');
  const tokenManager = new TokenManager(
    accessKey,
    refreshKey,
    env.ACCESS_TOKEN_TTL_SEC ?? 900,
    env.REFRESH_TOKEN_TTL_SEC ?? 604800,
  );

  // 1. Request ID tracking & structured Pino HTTP logging
  app.use(createRequestContextMiddlewares(logger, opts?.logger !== false));

  // 2. Security headers, CORS, Gzip/Brotli compression, Cookies, Body parsers
  app.use(createHelmetMiddleware());
  app.use(createCorsMiddleware());
  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // 3. Global rate-limiting guard
  if (opts?.enableRateLimit !== false) {
    app.use(createGlobalRateLimiter());
  }

  // 4. Auth context resolution (JWT Bearer/HttpOnly cookie + hybrid fallback + reviewer PIN)
  app.use(attachAuthContext(env, db, tokenManager));

  // 5. Layered API, OpenAPI Docs, & sanitized upload routes
  registerRoutes(app, db, env, cache, tokenManager);

  // 6. Static React frontend bundle (single-port production serving)
  const webDistCandidates = [
    resolve(__dirname, '../../web/dist'),
    resolve(process.cwd(), 'apps/web/dist'),
    resolve(process.cwd(), '../web/dist'),
  ];
  const webDistDir = webDistCandidates.find((p) => existsSync(resolve(p, 'index.html')));

  if (webDistDir) {
    app.use(
      express.static(webDistDir, {
        index: false,
        setHeaders(res, filePath) {
          if (filePath.includes('/assets/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );

    // Express v5 SPA history fallback (avoids path-to-regexp '*' removal)
    app.use((req, res, next) => {
      if (
        (req.method === 'GET' || req.method === 'HEAD') &&
        !req.path.startsWith('/api/') &&
        !req.path.startsWith('/uploads/') &&
        req.path !== '/healthz' &&
        req.path !== '/readyz'
      ) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(join(webDistDir, 'index.html'));
        return;
      }
      next();
    });
  }

  // 7. 404 & centralized error handler
  app.use(notFoundHandler);
  app.use(createErrorHandler(env.NODE_ENV === 'production'));

  const close = async (): Promise<void> => {
    db.close();
  };

  return { app, db, cache, close };
}
