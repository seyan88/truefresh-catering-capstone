import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { ReviewCreateFieldsSchema } from '@truefresh/shared';
import type { AppEnv } from '../config/env.js';
import { BaseController } from '../core/BaseController.js';
import {
  constantTimePinMatch,
  makeReviewerCookieValue,
  REVIEWER_COOKIE_NAME,
} from '../middleware/authRbac.js';
import { AppError } from '../middleware/errorHandler.js';
import type { TtlSingleflightCache } from '../services/cache.js';
import { sanitizeAndStoreWebP } from '../services/imageStorage.js';

/**
 * OOP Controller untuk modul Team Review Hub, PIN Auth, & Lampiran WebP.
 */
export class ReviewsController extends BaseController {
  private readonly pinAttemptsByIp = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly db: DatabaseSync,
    private readonly env: AppEnv,
    private readonly cache: TtlSingleflightCache,
  ) {
    super();
  }

  readonly getSession = (req: Request, res: Response): void => {
    this.ok(res, { unlocked: Boolean(req.reviewerName), reviewerName: req.reviewerName });
  };

  readonly verifyPin = (req: Request, res: Response): void => {
    const ip = req.ip || '127.0.0.1';
    const now = Date.now();
    const rec = this.pinAttemptsByIp.get(ip);
    if (rec && rec.resetAt > now && rec.count >= 5) {
      throw new AppError(429, 'ERR_PIN_002', 'Terlalu banyak percobaan PIN salah. Tunggu 1 menit.');
    }

    const { reviewerName, pin } = req.body as { reviewerName: string; pin: string };
    if (!constantTimePinMatch(pin, this.env.TEAM_REVIEW_PIN)) {
      const next =
        !rec || rec.resetAt <= now ? { count: 1, resetAt: now + 60_000 } : { count: rec.count + 1, resetAt: rec.resetAt };
      this.pinAttemptsByIp.set(ip, next);
      throw new AppError(401, 'ERR_PIN_001', 'PIN tim tidak cocok.');
    }

    this.pinAttemptsByIp.delete(ip);
    const cookieVal = makeReviewerCookieValue(reviewerName, this.env.COOKIE_SECRET);
    res.cookie(REVIEWER_COOKIE_NAME, cookieVal, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    this.ok(res, { unlocked: true, reviewerName });
  };

  readonly listReviews = (req: Request, res: Response): void => {
    const pageSlug = typeof req.query.pageSlug === 'string' ? req.query.pageSlug : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const author = typeof req.query.author === 'string' ? req.query.author : undefined;
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;

    const clauses: string[] = [];
    const params: string[] = [];
    if (pageSlug) {
      clauses.push('page_slug = ?');
      params.push(pageSlug);
    }
    if (status) {
      clauses.push('status = ?');
      params.push(status);
    }
    if (author) {
      clauses.push('reviewer_name = ?');
      params.push(author);
    }
    if (category) {
      clauses.push('category = ?');
      params.push(category);
    }
    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const threads = this.db
      .prepare(`SELECT * FROM review_threads ${whereSql} ORDER BY created_at DESC LIMIT 100`)
      .all(...params) as Array<Record<string, unknown>>;

    const attStmt = this.db.prepare(
      'SELECT id, slot_kind, file_path, byte_size, width_px, height_px FROM review_attachments WHERE thread_id = ?',
    );

    this.ok(
      res,
      threads.map((t) => {
        const atts = attStmt.all(String(t.id)) as Array<Record<string, unknown>>;
        return {
          id: String(t.id),
          pageSlug: String(t.page_slug),
          activeRole: String(t.active_role),
          reviewerName: String(t.reviewer_name),
          category: String(t.category),
          comment: String(t.comment),
          status: String(t.status),
          resolutionNote: String(t.resolution_note ?? ''),
          viewportWidth: Number(t.viewport_width),
          createdAt: String(t.created_at),
          attachments: atts.map((a) => ({
            id: String(a.id),
            slotKind: String(a.slot_kind) as 'before' | 'after',
            filePath: String(a.file_path),
            byteSize: Number(a.byte_size),
            widthPx: Number(a.width_px),
            heightPx: Number(a.height_px),
          })),
        };
      }),
    );
  };

  readonly getSummary = async (_req: Request, res: Response): Promise<void> => {
    const data = await this.cache.getOrCompute('reviews:summary', 5_000, () => {
      const byStatus = this.db
        .prepare('SELECT status, COUNT(*) AS cnt FROM review_threads GROUP BY status')
        .all() as Array<{ status: string; cnt: number }>;
      const byPage = this.db
        .prepare('SELECT page_slug, COUNT(*) AS cnt FROM review_threads GROUP BY page_slug')
        .all() as Array<{ page_slug: string; cnt: number }>;
      return {
        byStatus: Object.fromEntries(byStatus.map((r) => [r.status, Number(r.cnt)])),
        byPage: Object.fromEntries(byPage.map((r) => [r.page_slug, Number(r.cnt)])),
      };
    });
    this.ok(res, data);
  };

  readonly createReview = async (req: Request, res: Response): Promise<void> => {
    const reviewerName = req.reviewerName!;
    const parsedFields = ReviewCreateFieldsSchema.safeParse(req.body ?? {});
    if (!parsedFields.success) {
      throw new AppError(400, 'ERR_VAL_001', 'Isian komentar revisi tidak valid.', parsedFields.error.issues);
    }

    const fileMap = req.files as Record<string, Express.Multer.File[]> | undefined;
    const uploadedFiles: Array<{ slotKind: 'before' | 'after'; buffer: Buffer }> = [];
    if (fileMap?.beforeImage?.[0] && fileMap.beforeImage[0].buffer.length > 0) {
      uploadedFiles.push({ slotKind: 'before', buffer: fileMap.beforeImage[0].buffer });
    }
    if (fileMap?.afterImage?.[0] && fileMap.afterImage[0].buffer.length > 0) {
      uploadedFiles.push({ slotKind: 'after', buffer: fileMap.afterImage[0].buffer });
    }

    const storedAttachments: Array<{
      slotKind: 'before' | 'after';
      publicPath: string;
      byteSize: number;
      widthPx: number;
      heightPx: number;
    }> = [];

    for (const f of uploadedFiles) {
      const stored = await sanitizeAndStoreWebP(f.buffer, 'review', this.env.UPLOAD_DIR, this.env.MAX_UPLOAD_DIR_MB);
      storedAttachments.push({
        slotKind: f.slotKind,
        publicPath: stored.publicPath,
        byteSize: stored.byteSize,
        widthPx: stored.widthPx,
        heightPx: stored.heightPx,
      });
    }

    const threadId = `rev-${randomUUID().slice(0, 8)}`;
    const d = parsedFields.data;

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(
          'INSERT INTO review_threads (id, page_slug, active_role, reviewer_name, category, comment, status, viewport_width) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        )
        .run(threadId, d.pageSlug, d.activeRole, reviewerName, d.category, d.comment, 'BARU', d.viewportWidth);

      const insAtt = this.db.prepare(
        'INSERT INTO review_attachments (id, thread_id, slot_kind, file_path, byte_size, width_px, height_px) VALUES (?, ?, ?, ?, ?, ?, ?)',
      );
      for (const att of storedAttachments) {
        insAtt.run(`att-${randomUUID().slice(0, 8)}`, threadId, att.slotKind, att.publicPath, att.byteSize, att.widthPx, att.heightPx);
      }
      this.db.exec('COMMIT');
      this.cache.invalidatePrefix('reviews:');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    this.created(res, {
      id: threadId,
      pageSlug: d.pageSlug,
      activeRole: d.activeRole,
      reviewerName,
      category: d.category,
      comment: d.comment,
      status: 'BARU',
      viewportWidth: d.viewportWidth,
      attachments: storedAttachments.map((a) => ({
        slotKind: a.slotKind,
        filePath: a.publicPath,
        byteSize: a.byteSize,
        widthPx: a.widthPx,
        heightPx: a.heightPx,
      })),
    });
  };

  readonly patchStatus = (req: Request, res: Response): void => {
    const id = String(req.params.id);
    const { status, resolutionNote } = req.body as { status: string; resolutionNote: string };
    const info = this.db
      .prepare("UPDATE review_threads SET status = ?, resolution_note = ?, updated_at = datetime('now') WHERE id = ?")
      .run(status, resolutionNote, id);
    if (info.changes === 0) {
      throw new AppError(404, 'ERR_VAL_001', 'Tiket revisi tidak ditemukan.');
    }
    this.cache.invalidatePrefix('reviews:');
    this.ok(res, { id, status, resolutionNote });
  };

  readonly serveUpload = (req: Request, res: Response): void => {
    const bucket = String(req.params.bucket);
    const filename = String(req.params.filename);
    if ((bucket !== 'reviews' && bucket !== 'receipts') || !/^[a-f0-9-]+\.webp$/i.test(filename)) {
      throw new AppError(404, 'ERR_VAL_001', 'Berkas tidak ditemukan.');
    }
    if (bucket === 'receipts') {
      if (req.authError) {
        throw new AppError(req.authError.status, req.authError.code, req.authError.message);
      }
      if (req.activeRole !== 'OWNER') {
        throw new AppError(
          403,
          'ERR_RBAC_001',
          'Akses ditolak: hanya OWNER yang dapat mengakses arsip struk belanja.',
        );
      }
    }
    const fullPath = join(this.env.UPLOAD_DIR, bucket, filename);
    if (!existsSync(fullPath)) {
      throw new AppError(404, 'ERR_VAL_001', 'Berkas tidak ditemukan.');
    }
    const data = readFileSync(fullPath);
    res
      .setHeader('Content-Type', 'image/webp')
      .setHeader('Cache-Control', bucket === 'receipts' ? 'private, max-age=3600' : 'public, max-age=31536000, immutable')
      .setHeader('X-Content-Type-Options', 'nosniff')
      .setHeader('Content-Security-Policy', "default-src 'none'")
      .send(data);
  };
}
