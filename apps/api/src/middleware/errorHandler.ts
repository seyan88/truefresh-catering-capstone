import type { ErrorRequestHandler, Request, RequestHandler, Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { UploadValidationError } from '../services/imageStorage.js';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const notFoundHandler: RequestHandler = (req: Request, res: Response): void => {
  res.status(404).json({
    success: false,
    error: {
      code: 'ERR_VAL_001',
      message: 'Endpoint atau berkas tidak ditemukan.',
      requestId: req.requestId,
    },
  });
};

export function createErrorHandler(isProduction: boolean): ErrorRequestHandler {
  return (err: unknown, req: Request, res: Response, _next): void => {
    const requestId = req.requestId;

    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        success: false,
        error: {
          code: err.code,
          message: err.message,
          ...(err.details !== undefined ? { details: err.details } : {}),
          requestId,
        },
      });
      return;
    }

    if (err instanceof UploadValidationError) {
      res.status(err.statusCode).json({
        success: false,
        error: {
          code: err.code,
          message: err.message,
          requestId,
        },
      });
      return;
    }

    if (err instanceof multer.MulterError) {
      const isLimitSize = err.code === 'LIMIT_FILE_SIZE';
      res.status(isLimitSize ? 413 : 400).json({
        success: false,
        error: {
          code: isLimitSize ? 'ERR_UPLOAD_001' : 'ERR_UPLOAD_002',
          message: isLimitSize
            ? 'Ukuran berkas melebihi batas maksimal 6 MB.'
            : `Unggahan multipart tidak valid (${err.code}).`,
          requestId,
        },
      });
      return;
    }

    if (err instanceof ZodError) {
      res.status(400).json({
        success: false,
        error: {
          code: 'ERR_VAL_001',
          message: 'Payload permintaan tidak memenuhi kontrak skema.',
          details: err.issues,
          requestId,
        },
      });
      return;
    }

    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({
        success: false,
        error: {
          code: 'ERR_VAL_001',
          message: 'Format JSON pada body permintaan tidak valid.',
          requestId,
        },
      });
      return;
    }

    req.log?.error({ err, requestId }, 'Unhandled Express error');
    res.status(500).json({
      success: false,
      error: {
        code: 'ERR_INTERNAL_001',
        message: isProduction
          ? 'Terjadi kesalahan internal pada server.'
          : err instanceof Error
            ? err.message
            : 'Terjadi kesalahan internal pada server.',
        requestId,
      },
    });
  };
}
