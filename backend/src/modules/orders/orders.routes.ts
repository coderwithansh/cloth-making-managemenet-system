import { Router } from 'express';
import {
  handleCreateOrder,
  handleGetMyOrders,
  handleGetAllOrders,
  handleGetOrderById,
  handleUpdateOrderStatus,
  handleCancelOrder,
  handleDownloadCuttingSlip,
} from './orders.controller';
import {
  createOrderSchema,
  updateOrderStatusSchema,
  cancelOrderSchema,
} from './orders.validator';
import { validateBody } from '../../middleware/validate';
import { requireAuth, requireAdmin } from '../../middleware/auth';

const router = Router();

// Customer Order Placement & History
router.post('/', requireAuth, validateBody(createOrderSchema), handleCreateOrder);
router.get('/my', requireAuth, handleGetMyOrders);
router.get('/my-orders', requireAuth, handleGetMyOrders);

// Admin Order Queue & Lifecycle Progression
router.get('/', requireAuth, requireAdmin, handleGetAllOrders);
router.patch(
  '/:id/status',
  requireAuth,
  requireAdmin,
  validateBody(updateOrderStatusSchema),
  handleUpdateOrderStatus
);

// Single Order Details
router.get('/:id', requireAuth, handleGetOrderById);

// Cutting & Measurement Slip PDF (Admin workshop & Customer)
router.get('/:id/cutting-slip/pdf', requireAuth, handleDownloadCuttingSlip);
router.get('/:id/measurements/pdf', requireAuth, handleDownloadCuttingSlip);

// Order Cancellation
router.post('/:id/cancel', requireAuth, validateBody(cancelOrderSchema), handleCancelOrder);

export default router;
