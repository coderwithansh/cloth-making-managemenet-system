import { Request, Response, NextFunction } from 'express';
import {
  createCouponSchema,
  validateCouponSchema,
  queryCouponsSchema,
  queryNotificationsSchema,
} from './marketing.validator';
import * as marketingService from './marketing.service';

// -------------------------------------------------------------
// COUPONS
// -------------------------------------------------------------
export async function createCouponHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = createCouponSchema.parse(req.body);
    const coupon = await marketingService.createCoupon(validated, req.user?.id);
    res.status(201).json({
      success: true,
      message: 'Coupon created successfully',
      data: coupon,
    });
  } catch (error) {
    next(error);
  }
}

export async function validateCouponHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = validateCouponSchema.parse(req.body);
    const result = await marketingService.validateCoupon(validated);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getCouponsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const query = queryCouponsSchema.parse(req.query);
    const result = await marketingService.getCoupons(query);
    res.status(200).json({
      success: true,
      data: result.coupons,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

export async function deactivateCouponHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const coupon = await marketingService.deactivateCoupon(req.params.id);
    res.status(200).json({
      success: true,
      message: 'Coupon deactivated successfully',
      data: coupon,
    });
  } catch (error) {
    next(error);
  }
}

// -------------------------------------------------------------
// NOTIFICATIONS
// -------------------------------------------------------------
export async function getMyNotificationsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const query = queryNotificationsSchema.parse(req.query);
    const userId = req.user!.id;
    const result = await marketingService.getUserNotifications(userId, query);
    res.status(200).json({
      success: true,
      data: result.notifications,
      unreadCount: result.unreadCount,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

export async function markNotificationAsReadHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const notifId = req.params.id;
    const userId = req.user!.id;
    const result = await marketingService.markNotificationAsRead(notifId, userId);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function markAllNotificationsAsReadHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const result = await marketingService.markAllNotificationsAsRead(userId);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
