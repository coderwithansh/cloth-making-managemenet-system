import { z } from 'zod';
import { DeliveryMode, DeliveryStatus } from '@prisma/client';

export const updateDeliveryStatusSchema = z.object({
  status: z.nativeEnum(DeliveryStatus, {
    errorMap: () => ({ message: 'Invalid delivery status' }),
  }),
  trackingNumber: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const queryDeliveriesSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.nativeEnum(DeliveryStatus).optional(),
  deliveryMode: z.nativeEnum(DeliveryMode).optional(),
  overdueOnly: z
    .preprocess((val) => val === 'true' || val === true, z.boolean())
    .optional(),
  search: z.string().trim().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'deliveredAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type UpdateDeliveryStatusInput = z.infer<typeof updateDeliveryStatusSchema>;
export type QueryDeliveriesInput = z.infer<typeof queryDeliveriesSchema>;
