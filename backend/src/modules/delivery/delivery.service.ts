import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import {
  DeliveryMode,
  DeliveryStatus,
  OrderStatus,
  NotificationType,
  Prisma,
} from '@prisma/client';
import {
  UpdateDeliveryStatusInput,
  QueryDeliveriesInput,
} from './delivery.validator';

/**
 * Retrieves delivery records with search, mode filtering, status filtering, and overdue checks.
 */
export async function getDeliveries(query: QueryDeliveriesInput) {
  const {
    page = 1,
    limit = 20,
    status,
    deliveryMode,
    overdueOnly,
    search,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = query;

  const skip = (page - 1) * limit;

  const where: Prisma.DeliveryRecordWhereInput = {
    ...(status ? { status } : {}),
    ...(deliveryMode ? { deliveryMode } : {}),
    ...(overdueOnly
      ? {
          order: {
            expectedCompletionDate: { lt: new Date() },
            status: { notIn: [OrderStatus.DELIVERED, OrderStatus.CANCELLED] },
          },
        }
      : {}),
    ...(search && search.trim() !== ''
      ? {
          OR: [
            { trackingNumber: { contains: search.trim(), mode: 'insensitive' } },
            { order: { orderNumber: { contains: search.trim(), mode: 'insensitive' } } },
            { order: { customer: { firstName: { contains: search.trim(), mode: 'insensitive' } } } },
            { order: { customer: { lastName: { contains: search.trim(), mode: 'insensitive' } } } },
            { order: { customer: { phone: { contains: search.trim(), mode: 'insensitive' } } } },
            { order: { customer: { email: { contains: search.trim(), mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };

  const [total, records] = await Promise.all([
    prisma.deliveryRecord.count({ where }),
    prisma.deliveryRecord.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            expectedCompletionDate: true,
            deliveredAt: true,
            totalAmount: true,
            verifiedAmountPaid: true,
            remainingBalance: true,
            customer: {
              select: { id: true, firstName: true, lastName: true, phone: true, email: true },
            },
          },
        },
        deliveryAddress: true,
      },
    }),
  ]);

  return {
    deliveries: records,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Retrieves all orders that have passed their expected completion date and remain undelivered.
 */
export async function getOverdueOrders() {
  const now = new Date();
  const overdueOrders = await prisma.order.findMany({
    where: {
      expectedCompletionDate: { lt: now },
      status: { notIn: [OrderStatus.DELIVERED, OrderStatus.CANCELLED] },
    },
    include: {
      customer: { select: { id: true, firstName: true, lastName: true, phone: true, email: true } },
      deliveryRecord: { include: { deliveryAddress: true } },
    },
    orderBy: { expectedCompletionDate: 'asc' },
  });

  return overdueOrders;
}

/**
 * Retrieves delivery record for a single order with ownership check.
 */
export async function getDeliveryByOrderId(orderId: string, userId: string, isAdmin = false) {
  const delivery = await prisma.deliveryRecord.findUnique({
    where: { orderId },
    include: {
      order: {
        include: {
          customer: { select: { id: true, firstName: true, lastName: true, phone: true, email: true } },
        },
      },
      deliveryAddress: true,
    },
  });

  if (!delivery) {
    throw new AppError('Delivery record not found for this order', 404);
  }

  if (delivery.order.customerId !== userId && !isAdmin) {
    throw new AppError('Access denied: You do not have permission to view this delivery record.', 403);
  }

  return delivery;
}

/**
 * Admin updates delivery record status and fulfillment details.
 */
export async function updateDeliveryStatus(
  orderId: string,
  input: UpdateDeliveryStatusInput,
  adminId: string
) {
  const delivery = await prisma.deliveryRecord.findUnique({
    where: { orderId },
    include: { order: true },
  });

  if (!delivery) {
    throw new AppError('Delivery record not found for this order', 404);
  }

  const { status, trackingNumber, notes } = input;

  // Validate status transition constraints
  if (delivery.deliveryMode === DeliveryMode.STORE_PICKUP && status === DeliveryStatus.OUT_FOR_DELIVERY) {
    throw new AppError('Store Pickup orders cannot be set to OUT_FOR_DELIVERY.', 400);
  }

  if (delivery.deliveryMode === DeliveryMode.HOME_DELIVERY && status === DeliveryStatus.PICKED_UP) {
    throw new AppError('Home Delivery orders cannot be set to PICKED_UP.', 400);
  }

  const isFinalDelivery = status === DeliveryStatus.DELIVERED || status === DeliveryStatus.PICKED_UP;
  const now = new Date();

  const updatedRecord = await prisma.$transaction(async (tx) => {
    // 1. Update delivery record
    const updated = await tx.deliveryRecord.update({
      where: { orderId },
      data: {
        status,
        trackingNumber: trackingNumber !== undefined ? trackingNumber : delivery.trackingNumber,
        notes: notes !== undefined ? notes : delivery.notes,
        ...(isFinalDelivery ? { deliveredAt: now } : {}),
      },
      include: {
        order: { select: { id: true, orderNumber: true, customerId: true, status: true } },
        deliveryAddress: true,
      },
    });

    // 2. If delivered or picked up, ensure order status is synchronized to DELIVERED
    if (isFinalDelivery && delivery.order.status !== OrderStatus.DELIVERED) {
      await tx.order.update({
        where: { id: orderId },
        data: {
          status: OrderStatus.DELIVERED,
          deliveredAt: now,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: delivery.order.status,
          toStatus: OrderStatus.DELIVERED,
          note: notes || `Order fulfilled via ${delivery.deliveryMode} (${status})`,
          changedById: adminId,
        },
      });
    }

    // 3. Notify customer
    await tx.notification.create({
      data: {
        userId: delivery.order.customerId,
        title: `Delivery Update: ${status.replace(/_/g, ' ')}`,
        message: `Your order #${delivery.order.orderNumber} status has been updated to "${status.replace(/_/g, ' ')}". ${notes || ''}`,
        type: NotificationType.DELIVERY,
        metadata: {
          orderId,
          deliveryStatus: status,
          trackingNumber: trackingNumber || delivery.trackingNumber,
        },
      },
    });

    // 4. Audit Log
    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: 'DELIVERY_STATUS_UPDATED',
        targetType: 'DeliveryRecord',
        targetId: delivery.id,
        metadata: {
          orderId,
          orderNumber: delivery.order.orderNumber,
          fromStatus: delivery.status,
          toStatus: status,
          trackingNumber,
        },
      },
    });

    return updated;
  });

  return updatedRecord;
}
