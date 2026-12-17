import { z } from 'zod';
import { DeliveryMode, OrderStatus } from '@prisma/client';

export const orderItemInputSchema = z
  .object({
    designId: z.string({ required_error: 'designId is required' }).uuid('Invalid design ID'),
    quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').default(1),
    customerMeasurementId: z.string().uuid('Invalid measurement profile ID').optional(),
    customMeasurementValues: z
      .array(
        z.object({
          fieldKey: z.string(),
          label: z.string(),
          value: z.number(),
          unit: z.string().optional(),
        })
      )
      .optional(),
    customInstructions: z.string().max(1000).optional(),
  })
  .strict()
  .refine(
    (item) => item.customerMeasurementId || (item.customMeasurementValues && item.customMeasurementValues.length > 0),
    {
      message: 'Either a saved customerMeasurementId or customMeasurementValues must be provided for each order item',
      path: ['customerMeasurementId'],
    }
  );

export const createOrderSchema = z
  .object({
    deliveryMode: z.nativeEnum(DeliveryMode).default(DeliveryMode.STORE_PICKUP),
    deliveryAddressId: z.string().uuid('Invalid delivery address ID').optional(),
    orderNotes: z.string().max(1000).optional(),
    items: z
      .array(orderItemInputSchema)
      .min(1, 'Order must contain at least one garment item'),
  })
  .strict()
  .refine(
    (order) => {
      if (order.deliveryMode === DeliveryMode.HOME_DELIVERY) {
        return !!order.deliveryAddressId;
      }
      return true;
    },
    {
      message: 'deliveryAddressId is required when deliveryMode is HOME_DELIVERY',
      path: ['deliveryAddressId'],
    }
  );

export const updateOrderStatusSchema = z
  .object({
    status: z.nativeEnum(OrderStatus, { required_error: 'status is required' }),
    note: z.string().max(500).optional(),
  })
  .strict();

export const cancelOrderSchema = z
  .object({
    reason: z.string().max(500).optional(),
  })
  .strict();

export const queryOrdersSchema = z.object({
  status: z.nativeEnum(OrderStatus).optional(),
  deliveryMode: z.nativeEnum(DeliveryMode).optional(),
  customerId: z.string().uuid().optional(),
  unpaidOnly: z
    .preprocess((val) => val === 'true' || val === true, z.boolean())
    .optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.enum(['createdAt', 'totalAmount', 'orderNumber']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type OrderItemInput = z.infer<typeof orderItemInputSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
export type QueryOrdersInput = z.infer<typeof queryOrdersSchema>;
