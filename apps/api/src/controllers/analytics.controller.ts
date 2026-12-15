import type { Request, Response } from 'express';
import { BaseController } from '../core/BaseController.js';
import type { AnalyticsPeriodDays, BaseAnalyticsProvider } from '../integrations/data-science/analytics.provider.js';
import type { TtlSingleflightCache } from '../services/cache.js';

/**
 * OOP Controller untuk modul Analitik Data Science (Cache + Singleflight + Provider Abstrak).
 */
export class AnalyticsController extends BaseController {
  constructor(
    private readonly analyticsProvider: BaseAnalyticsProvider,
    private readonly cache: TtlSingleflightCache,
  ) {
    super();
  }

  readonly getOverview = async (req: Request, res: Response): Promise<void> => {
    const qFrom = typeof req.query.from === 'string' ? req.query.from : undefined;
    const qTo = typeof req.query.to === 'string' ? req.query.to : undefined;
    const periodDays: AnalyticsPeriodDays = req.query.periodDays === '7' ? 7 : 30;
    const fromDate = qFrom && /^\d{4}-\d{2}-\d{2}$/.test(qFrom) ? qFrom : '2026-01-01';
    const toDate = qTo && /^\d{4}-\d{2}-\d{2}$/.test(qTo) ? qTo : '2099-12-31';

    const data = await this.cache.getOrCompute(`analytics:${fromDate}:${toDate}:${periodDays}`, 10_000, () =>
      this.analyticsProvider.computeOverview({ fromDate, toDate, periodDays }),
    );

    this.ok(res, data);
  };
}
