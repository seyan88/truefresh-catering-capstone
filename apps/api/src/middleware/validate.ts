import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { AppError } from './errorHandler.js';

declare global {
  namespace Express {
    interface Request {
      validatedQuery?: unknown;
      validatedParams?: unknown;
    }
  }
}

export function validateBody(schema: ZodTypeAny, errorMessage = 'Data permintaan tidak valid.'): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      next(new AppError(400, 'ERR_VAL_001', errorMessage, parsed.error.issues));
      return;
    }
    req.body = parsed.data;
    next();
  };
}

export function validateQuery(schema: ZodTypeAny, errorMessage = 'Parameter query tidak valid.'): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      next(new AppError(400, 'ERR_VAL_001', errorMessage, parsed.error.issues));
      return;
    }
    req.validatedQuery = parsed.data;
    next();
  };
}

export function validateParams(schema: ZodTypeAny, errorMessage = 'Parameter URL tidak valid.'): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.params);
    if (!parsed.success) {
      next(new AppError(400, 'ERR_VAL_001', errorMessage, parsed.error.issues));
      return;
    }
    req.validatedParams = parsed.data;
    next();
  };
}
