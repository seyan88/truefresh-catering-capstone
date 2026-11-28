import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
    }
  }
}

export function createRequestContextMiddlewares(logger: Logger, enableHttpLogging = true): RequestHandler[] {
  const assignRequestId: RequestHandler = (req: Request, res: Response, next: NextFunction): void => {
    const incoming = req.headers['x-request-id'];
    const id = typeof incoming === 'string' && incoming.trim().length > 0 ? incoming.trim().slice(0, 64) : randomUUID();
    req.requestId = id;
    res.setHeader('X-Request-Id', id);
    next();
  };

  if (!enableHttpLogging) {
    return [assignRequestId];
  }

  const httpLogger = pinoHttp({
    logger,
    genReqId: (req) => (req as Request).requestId || randomUUID(),
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';
      return 'info';
    },
    autoLogging: {
      ignore: (req) => req.url === '/healthz',
    },
  });

  return [assignRequestId, httpLogger];
}
