import { Router } from 'express';
import { requireAuth, requireAdmin } from '../../middleware/auth';
import { uploadLimiter } from '../../middleware/rateLimiter';
import { uploadPaymentScreenshot } from '../../utils/fileUpload';
import {
  getUpiConfigHandler,
  updateUpiConfigHandler,
  submitUpiPaymentHandler,
  verifyPaymentHandler,
  recordCashPaymentHandler,
  createAdjustmentHandler,
  getAllPaymentsHandler,
  getMyPaymentsHandler,
  getPaymentByIdHandler,
  getOrderPaymentSummaryHandler,
} from './payments.controller';

const router = Router();

// Public / Authenticated: Get shop UPI config
router.get('/upi-config', getUpiConfigHandler);

// Admin: Update shop UPI config
router.put('/upi-config', requireAuth, requireAdmin, updateUpiConfigHandler);

// Customer / Admin: Submit manual UPI payment with optional screenshot upload
router.post(
  '/submit',
  requireAuth,
  uploadLimiter,
  uploadPaymentScreenshot.single('screenshot'),
  submitUpiPaymentHandler
);
router.post(
  '/upi',
  requireAuth,
  uploadLimiter,
  uploadPaymentScreenshot.single('screenshot'),
  submitUpiPaymentHandler
);

// Admin: Verify manual UPI payment (approve / reject)
router.post('/:id/verify', requireAuth, requireAdmin, verifyPaymentHandler);
router.patch('/:id/approve', requireAuth, requireAdmin, (req, res, next) => {
  req.body = { ...req.body, decision: 'APPROVED' };
  return verifyPaymentHandler(req, res, next);
});
router.patch('/:id/reject', requireAuth, requireAdmin, (req, res, next) => {
  req.body = { ...req.body, decision: 'REJECTED' };
  return verifyPaymentHandler(req, res, next);
});

// Admin: Record counter cash payment
router.post('/cash', requireAuth, requireAdmin, recordCashPaymentHandler);

// Admin: Record payment adjustment / refund
router.post('/adjustments', requireAuth, requireAdmin, createAdjustmentHandler);

// Admin: Query all payments
router.get('/', requireAuth, requireAdmin, getAllPaymentsHandler);

// Customer: Query own payments
router.get('/my', requireAuth, getMyPaymentsHandler);
router.get('/my-payments', requireAuth, getMyPaymentsHandler);

// Order payment breakdown summary
router.get('/orders/:orderId/summary', requireAuth, getOrderPaymentSummaryHandler);

// Single transaction details
router.get('/:id', requireAuth, getPaymentByIdHandler);

export default router;
