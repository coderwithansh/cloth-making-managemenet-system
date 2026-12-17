import { Request, Response, NextFunction } from 'express';
import { dateRangeReportSchema } from './reports.validator';
import * as reportsService from './reports.service';

export async function getDashboardAnalyticsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const analytics = await reportsService.getDashboardAnalytics();
    res.status(200).json({
      success: true,
      data: analytics,
    });
  } catch (error) {
    next(error);
  }
}

export async function getPeriodicReportHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const rawPeriod = (req.params.period || req.query.period || 'monthly') as string;
    const period = ['daily', 'weekly', 'monthly'].includes(rawPeriod)
      ? (rawPeriod as 'daily' | 'weekly' | 'monthly')
      : 'monthly';
    const report = await reportsService.getPeriodicReport(period);
    res.status(200).json({
      success: true,
      data: report,
    });
  } catch (error) {
    next(error);
  }
}

export async function getFinancialReportHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = dateRangeReportSchema.parse(req.query);
    const report = await reportsService.getFinancialReport(validated);
    res.status(200).json({
      success: true,
      data: report,
    });
  } catch (error) {
    next(error);
  }
}

export async function exportSalesReportCSVHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = dateRangeReportSchema.parse(req.query);
    const csvData = await reportsService.exportSalesReportCSV(validated);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="sales-report-${Date.now()}.csv"`
    );
    res.status(200).send(csvData);
  } catch (error) {
    next(error);
  }
}
