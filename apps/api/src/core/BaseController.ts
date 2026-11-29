import type { Response } from 'express';

/**
 * Kelas dasar OOP untuk seluruh Express Controller per modul fitur.
 * Menyeragamkan envelope respons JSON (`{ success: true, data }`).
 */
export abstract class BaseController {
  protected ok<T>(res: Response, data: T, statusCode = 200): void {
    res.status(statusCode).json({ success: true, data });
  }

  protected created<T>(res: Response, data: T): void {
    this.ok(res, data, 201);
  }
}
