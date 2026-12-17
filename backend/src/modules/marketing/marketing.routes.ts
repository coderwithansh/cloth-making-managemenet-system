import { Router } from 'express';
import { requireAuth, requireAdmin } from '../../middleware/auth';
import {
  createCouponHandler,
  validateCouponHandler,
  getCouponsHandler,
  deactivateCouponHandler,
  getMyNotificationsHandler,
  markNotificationAsReadHandler,
  markAllNotificationsAsReadHandler,
} from './marketing.controller';

const router = Router();

// Coupons
router.post('/coupons', requireAuth, requireAdmin, createCouponHandler);
router.post('/coupons/validate', requireAuth, validateCouponHandler);
router.get('/coupons', requireAuth, requireAdmin, getCouponsHandler);
router.patch('/coupons/:id/deactivate', requireAuth, requireAdmin, deactivateCouponHandler);
router.delete('/coupons/:id', requireAuth, requireAdmin, deactivateCouponHandler);

// Notifications
router.get('/notifications/my-notifications', requireAuth, getMyNotificationsHandler);
router.patch('/notifications/:id/read', requireAuth, markNotificationAsReadHandler);
router.post('/notifications/mark-all-read', requireAuth, markAllNotificationsAsReadHandler);

export default router;
