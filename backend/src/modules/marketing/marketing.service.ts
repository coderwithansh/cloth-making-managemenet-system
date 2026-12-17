import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { DiscountType, Prisma } from '@prisma/client';
import {
  CreateCouponInput,
  ValidateCouponInput,
  QueryCouponsInput,
  QueryNotificationsInput,
} from './marketing.validator';

// -------------------------------------------------------------
// 1. COUPONS
// -------------------------------------------------------------
export async function createCoupon(input: CreateCouponInput, actorId?: string) {
  const code = input.code.trim().toUpperCase();
  const existing = await prisma.coupon.findUnique({ where: { code } });
  if (existing) {
    throw new AppError(`Coupon code "${code}" already exists.`, 409);
  }

  const coupon = await prisma.coupon.create({
    data: {
      code,
      description: input.description?.trim() || null,
      discountType: input.discountType,
      discountValue: new Prisma.Decimal(input.discountValue),
      minOrderAmount: new Prisma.Decimal(input.minOrderAmount),
      maxDiscount: input.maxDiscount ? new Prisma.Decimal(input.maxDiscount) : null,
      validFrom: input.validFrom || new Date(),
      validTo: input.validTo,
      usageLimit: input.usageLimit || null,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'COUPON_CREATED',
      targetType: 'Coupon',
      targetId: coupon.id,
      metadata: { code, discountType: coupon.discountType, discountValue: input.discountValue },
    },
  });

  return coupon;
}

export async function validateCoupon(input: ValidateCouponInput) {
  const code = input.code.trim().toUpperCase();
  const coupon = await prisma.coupon.findUnique({ where: { code } });

  if (!coupon || !coupon.isActive) {
    throw new AppError('Invalid or inactive coupon code.', 400);
  }

  const now = new Date();
  if (now < coupon.validFrom) {
    throw new AppError('This coupon is not yet active.', 400);
  }

  if (now > coupon.validTo) {
    throw new AppError('This coupon has expired.', 400);
  }

  if (coupon.usageLimit && coupon.timesUsed >= coupon.usageLimit) {
    throw new AppError('This coupon has reached its maximum usage limit.', 400);
  }

  const orderAmount = new Prisma.Decimal(input.orderAmount);
  if (orderAmount.lessThan(coupon.minOrderAmount)) {
    throw new AppError(
      `Order amount of ₹${orderAmount} does not meet the minimum requirement of ₹${coupon.minOrderAmount} for this coupon.`,
      400
    );
  }

  let discountAmount: Prisma.Decimal;
  if (coupon.discountType === DiscountType.PERCENTAGE) {
    const rawDiscount = orderAmount.times(coupon.discountValue).dividedBy(100);
    if (coupon.maxDiscount && rawDiscount.greaterThan(coupon.maxDiscount)) {
      discountAmount = coupon.maxDiscount;
    } else {
      discountAmount = rawDiscount;
    }
  } else {
    // FIXED
    discountAmount = Prisma.Decimal.min(orderAmount, coupon.discountValue);
  }

  const finalAmount = orderAmount.minus(discountAmount);

  return {
    valid: true,
    code: coupon.code,
    description: coupon.description,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    discountAmount,
    orderAmount,
    finalAmount,
  };
}

export async function getCoupons(query: QueryCouponsInput) {
  const { page = 1, limit = 20, activeOnly } = query;
  const skip = (page - 1) * limit;

  const where: Prisma.CouponWhereInput = {
    ...(activeOnly ? { isActive: true, validTo: { gte: new Date() } } : {}),
  };

  const [total, coupons] = await Promise.all([
    prisma.coupon.count({ where }),
    prisma.coupon.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  return {
    coupons,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function deactivateCoupon(id: string) {
  const coupon = await prisma.coupon.update({
    where: { id },
    data: { isActive: false },
  });
  return coupon;
}

// -------------------------------------------------------------
// 2. IN-APP NOTIFICATIONS
// -------------------------------------------------------------
export async function getUserNotifications(userId: string, query: QueryNotificationsInput) {
  const { page = 1, limit = 20, unreadOnly } = query;
  const skip = (page - 1) * limit;

  const where: Prisma.NotificationWhereInput = {
    userId,
    ...(unreadOnly ? { isRead: false } : {}),
  };

  const [total, unreadCount, notifications] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId, isRead: false } }),
    prisma.notification.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  return {
    notifications,
    unreadCount,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function markNotificationAsRead(id: string, userId: string) {
  const notif = await prisma.notification.findUnique({ where: { id } });
  if (!notif) {
    throw new AppError('Notification not found', 404);
  }

  if (notif.userId !== userId) {
    throw new AppError('Access denied', 403);
  }

  const updated = await prisma.notification.update({
    where: { id },
    data: { isRead: true },
  });

  return updated;
}

export async function markAllNotificationsAsRead(userId: string) {
  await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });

  return { success: true, message: 'All notifications marked as read' };
}
