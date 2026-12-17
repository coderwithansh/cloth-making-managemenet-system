import { Router } from 'express';
import { requireAuth, requireAdmin } from '../../middleware/auth';
import {
  getDashboardAnalyticsHandler,
  getFinancialReportHandler,
  exportSalesReportCSVHandler,
  getPeriodicReportHandler,
} from './reports.controller';

const router = Router();

// All analytics and reports are Admin protected
router.use(requireAuth, requireAdmin);

router.get('/dashboard', getDashboardAnalyticsHandler);
router.get('/summary', getDashboardAnalyticsHandler);
router.get('/daily', getPeriodicReportHandler);
router.get('/weekly', getPeriodicReportHandler);
router.get('/monthly', getPeriodicReportHandler);
router.get('/financial', getFinancialReportHandler);
router.get('/sales/export-csv', exportSalesReportCSVHandler);
router.get('/:period', getPeriodicReportHandler);

export default router;
