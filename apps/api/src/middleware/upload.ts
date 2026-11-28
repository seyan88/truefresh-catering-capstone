import type { NextFunction, Request, RequestHandler, Response } from 'express';
import multer from 'multer';

const memoryMulter = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 6 * 1024 * 1024,
    files: 2,
  },
});

const excelMulter = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
});

function wrapOptionalMultipart(mw: RequestHandler): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.is('multipart/form-data')) {
      next();
      return;
    }
    mw(req, res, next);
  };
}

export const uploadSingleExcel: RequestHandler = wrapOptionalMultipart(excelMulter.any());
export const uploadSingleReceipt: RequestHandler = wrapOptionalMultipart(memoryMulter.any());
export const uploadReviewImages: RequestHandler = wrapOptionalMultipart(
  memoryMulter.fields([
    { name: 'beforeImage', maxCount: 1 },
    { name: 'afterImage', maxCount: 1 },
  ]),
);
