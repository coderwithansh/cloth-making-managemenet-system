import { z } from 'zod';
import { DiscountType } from '@prisma/client';

export const createCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, 'Coupon code must be at least 3 characters')
    .toUpperCase(),
  description: z.string().trim().optional(),
  discountType: z.nativeEnum(DiscountType, {
    errorMap: () => ({ message: 'Discount type must be PERCENTAGE or FIXED' }),
  }),
  discountValue: z.coerce.number().positive('Discount value must be greater than 0'),
  minOrderAmount: z.coerce.number().min(0).default(0),
  maxDiscount: z.coerce.number().positive().optional(),
  validFrom: z.coerce.date().optional(),
  validTo: z.coerce.date(),
  usageLimit: z.coerce.number().int().positive().optional(),
});

export const validateCouponSchema = z.object({
  code: z.string().trim().toUpperCase(),
  orderAmount: z.coerce.number().positive('Order amount must be greater than 0'),
});

export const queryCouponsSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  activeOnly: z
    .preprocess((val) => val === 'true' || val === true, z.boolean())
    .optional(),
});

export const queryNotificationsSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  unreadOnly: z
    .preprocess((val) => val === 'true' || val === true, z.boolean())
    .optional(),
});

export type CreateCouponInput = z.infer<typeof createCouponSchema>;
export type ValidateCouponInput = z.infer<typeof validateCouponSchema>;
export type QueryCouponsInput = z.infer<typeof queryCouponsSchema>;
export type QueryNotificationsInput = z.infer<typeof queryNotificationsSchema>;
