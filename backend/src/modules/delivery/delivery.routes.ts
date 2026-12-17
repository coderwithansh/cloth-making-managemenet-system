import { Router } from 'express';
import { requireAuth, requireAdmin } from '../../middleware/auth';
import {
  getDeliveriesHandler,
  getOverdueOrdersHandler,
  getDeliveryByOrderIdHandler,
  updateDeliveryStatusHandler,
} from './delivery.controller';

const router = Router();

// Admin: Query all deliveries
router.get('/', requireAuth, requireAdmin, getDeliveriesHandler);

// Admin: Query overdue orders
router.get('/overdue', requireAuth, requireAdmin, getOverdueOrdersHandler);

// Customer / Admin: Get delivery details for an order
router.get('/order/:orderId', requireAuth, getDeliveryByOrderIdHandler);

// Admin: Update delivery status
router.patch('/order/:orderId', requireAuth, requireAdmin, updateDeliveryStatusHandler);

export default router;
