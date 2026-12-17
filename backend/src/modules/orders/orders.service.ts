import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import {
  OrderStatus,
  DeliveryMode,
  DeliveryStatus,
  Prisma,
  NotificationType,
} from '@prisma/client';
import {
  CreateOrderInput,
  QueryOrdersInput,
} from './orders.validator';

// -------------------------------------------------------------
// STRICT ORDER LIFECYCLE STATE MACHINE
// -------------------------------------------------------------
const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [OrderStatus.CUTTING, OrderStatus.CANCELLED],
  [OrderStatus.CUTTING]: [OrderStatus.IN_STITCHING],
  [OrderStatus.IN_STITCHING]: [OrderStatus.FINISHING],
  [OrderStatus.FINISHING]: [OrderStatus.QUALITY_CHECK],
  [OrderStatus.QUALITY_CHECK]: [OrderStatus.READY_FOR_DELIVERY],
  [OrderStatus.READY_FOR_DELIVERY]: [OrderStatus.DELIVERED],
  [OrderStatus.DELIVERED]: [],
  [OrderStatus.CANCELLED]: [],
};

function generateOrderNumber(): string {
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(1000 + Math.random() * 9000);
  return `ORD-${timestamp}-${random}`;
}

/**
 * Places a custom tailoring order within a database transaction.
 * Creates frozen measurement snapshots and immutable financial totals.
 */
export async function createOrder(customerId: string, input: CreateOrderInput) {
  // 1. Validate delivery address if Home Delivery
  let deliveryChargeAmount = 0.0;
  if (input.deliveryMode === DeliveryMode.HOME_DELIVERY) {
    if (!input.deliveryAddressId) {
      throw new AppError('Delivery address is required for Home Delivery', 400);
    }
    const address = await prisma.deliveryAddress.findUnique({
      where: { id: input.deliveryAddressId },
    });
    if (!address || address.customerId !== customerId) {
      throw new AppError('Invalid delivery address: Address not found or does not belong to you.', 400);
    }
    deliveryChargeAmount = 150.0; // Standard flat delivery fee
  }

  // 2. Validate designs & construct frozen measurement snapshots
  let maxTurnaroundDays = 3;
  let stitchingSubtotal = 0.0;

  const resolvedItems: {
    designId: string;
    categoryId: string;
    quantity: number;
    unitStitchingPrice: Prisma.Decimal;
    additionalCharges: Prisma.Decimal;
    itemTotal: Prisma.Decimal;
    customInstructions?: string | null;
    measurementSnapshot: Prisma.InputJsonValue;
  }[] = [];

  for (const item of input.items) {
    const design = await prisma.design.findUnique({
      where: { id: item.designId },
    });

    if (!design || !design.isActive) {
      throw new AppError(`Design with ID "${item.designId}" is not available for ordering.`, 400);
    }

    if (design.estimatedDays > maxTurnaroundDays) {
      maxTurnaroundDays = design.estimatedDays;
    }

    const unitPrice = Number(design.stitchingPrice);
    const itemSubtotal = unitPrice * item.quantity;
    stitchingSubtotal += itemSubtotal;

    // Build immutable measurement snapshot
    let snapshot: Prisma.InputJsonValue;

    if (item.customerMeasurementId) {
      const savedMeasurement = await prisma.customerMeasurement.findUnique({
        where: { id: item.customerMeasurementId },
        include: {
          template: { select: { name: true } },
          values: { include: { field: true } },
        },
      });

      if (!savedMeasurement || savedMeasurement.customerId !== customerId) {
        throw new AppError('Selected measurement profile was not found or is inaccessible.', 400);
      }

      snapshot = {
        source: 'SAVED_PROFILE',
        profileId: savedMeasurement.id,
        profileName: savedMeasurement.profileName,
        templateName: savedMeasurement.template.name,
        unit: savedMeasurement.unit,
        values: savedMeasurement.values.map((v) => ({
          fieldKey: v.field.fieldKey,
          label: v.field.label,
          value: Number(v.value),
          notes: v.notes,
        })),
        capturedAt: new Date().toISOString(),
      };
    } else {
      snapshot = {
        source: 'CUSTOM_SUBMISSION',
        values: item.customMeasurementValues,
        capturedAt: new Date().toISOString(),
      };
    }

    resolvedItems.push({
      designId: design.id,
      categoryId: design.categoryId,
      quantity: item.quantity,
      unitStitchingPrice: design.stitchingPrice,
      additionalCharges: new Prisma.Decimal(0.0),
      itemTotal: new Prisma.Decimal(itemSubtotal),
      customInstructions: item.customInstructions?.trim() || null,
      measurementSnapshot: snapshot,
    });
  }

  // 3. Compute final order financial amounts
  const totalAmount = stitchingSubtotal + deliveryChargeAmount;
  const orderNumber = generateOrderNumber();

  const completionDate = new Date();
  completionDate.setDate(completionDate.getDate() + maxTurnaroundDays);

  // 4. Execute atomic transaction
  const order = await prisma.$transaction(async (tx) => {
    const createdOrder = await tx.order.create({
      data: {
        orderNumber,
        customerId,
        deliveryAddressId: input.deliveryAddressId || null,
        deliveryMode: input.deliveryMode,
        status: OrderStatus.PENDING,
        stitchingSubtotal: new Prisma.Decimal(stitchingSubtotal),
        additionalCharges: new Prisma.Decimal(0.0),
        discountAmount: new Prisma.Decimal(0.0),
        deliveryCharge: new Prisma.Decimal(deliveryChargeAmount),
        taxAmount: new Prisma.Decimal(0.0),
        totalAmount: new Prisma.Decimal(totalAmount),
        verifiedAmountPaid: new Prisma.Decimal(0.0),
        remainingBalance: new Prisma.Decimal(totalAmount),
        expectedCompletionDate: completionDate,
        orderNotes: input.orderNotes?.trim() || null,
        items: {
          create: resolvedItems,
        },
        statusHistory: {
          create: {
            fromStatus: OrderStatus.PENDING,
            toStatus: OrderStatus.PENDING,
            note: 'Order placed by customer',
            changedById: customerId,
          },
        },
        deliveryRecord: {
          create: {
            deliveryAddressId: input.deliveryAddressId || null,
            deliveryMode: input.deliveryMode,
            deliveryCharge: new Prisma.Decimal(deliveryChargeAmount),
            status: DeliveryStatus.PENDING,
          },
        },
      },
      include: {
        items: {
          include: {
            design: { select: { id: true, name: true, sku: true } },
            category: { select: { id: true, name: true } },
          },
        },
        deliveryAddress: true,
        deliveryRecord: true,
        statusHistory: true,
      },
    });

    // Create in-app notification for the customer
    await tx.notification.create({
      data: {
        userId: customerId,
        title: 'Order Placed Successfully',
        message: `Your order #${createdOrder.orderNumber} has been received. Expected completion by ${completionDate.toDateString()}.`,
        type: NotificationType.ORDER_STATUS,
        metadata: { orderId: createdOrder.id, orderNumber: createdOrder.orderNumber },
      },
    });

    // Notify Boutique Admin of the new order
    const adminUser = await tx.user.findFirst({ where: { adminSlot: 1 }, select: { id: true } });
    if (adminUser && adminUser.id !== customerId) {
      await tx.notification.create({
        data: {
          userId: adminUser.id,
          title: 'New Order Received',
          message: `Order #${createdOrder.orderNumber} placed (${resolvedItems.length} item(s), Total: ₹${totalAmount.toLocaleString()}).`,
          type: NotificationType.ORDER_STATUS,
          metadata: { orderId: createdOrder.id, orderNumber: createdOrder.orderNumber },
        },
      });
    }

    // Record audit log
    await tx.auditLog.create({
      data: {
        actorId: customerId,
        action: 'ORDER_PLACED',
        targetType: 'Order',
        targetId: createdOrder.id,
        metadata: {
          orderNumber: createdOrder.orderNumber,
          totalAmount,
          itemCount: resolvedItems.length,
        },
      },
    });

    return createdOrder;
  });

  // 5. Automatically generate invoice for the order upon creation
  try {
    const { generateInvoice } = await import('../invoices/invoices.service');
    await generateInvoice(order.id, customerId);
  } catch (invErr) {
    console.error('Invoice auto-generation error on order placement:', invErr);
  }

  return order;
}

/**
 * Transitions order lifecycle status according to the strict state machine.
 */
export async function updateOrderStatus(
  orderId: string,
  nextStatus: OrderStatus,
  note?: string,
  actorId?: string
) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { customer: true },
  });

  if (!order) {
    throw new AppError('Order not found', 404);
  }

  const currentStatus = order.status;

  // Validate state machine rule
  const allowed = ALLOWED_TRANSITIONS[currentStatus];
  if (!allowed || !allowed.includes(nextStatus)) {
    throw new AppError(
      `Invalid order status transition from "${currentStatus}" to "${nextStatus}". Allowed next steps: [${allowed.join(
        ', '
      )}]`,
      400
    );
  }

  const isDelivered = nextStatus === OrderStatus.DELIVERED;

  const updatedOrder = await prisma.$transaction(async (tx) => {
    const updated = await tx.order.update({
      where: { id: orderId },
      data: {
        status: nextStatus,
        ...(isDelivered ? { deliveredAt: new Date() } : {}),
      },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: 'desc' } },
        deliveryRecord: true,
      },
    });

    // Log status change history
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: currentStatus,
        toStatus: nextStatus,
        note: note?.trim() || `Status advanced from ${currentStatus} to ${nextStatus}`,
        changedById: actorId || null,
      },
    });

    // Update delivery record if delivered
    if (isDelivered) {
      await tx.deliveryRecord.updateMany({
        where: { orderId },
        data: {
          status:
            order.deliveryMode === DeliveryMode.HOME_DELIVERY
              ? DeliveryStatus.DELIVERED
              : DeliveryStatus.PICKED_UP,
          deliveredAt: new Date(),
        },
      });
    }

    // Customer In-App Notification
    await tx.notification.create({
      data: {
        userId: order.customerId,
        title: `Order Status Updated: ${nextStatus.replace(/_/g, ' ')}`,
        message: `Your order #${order.orderNumber} is now ${nextStatus.replace(/_/g, ' ')}. ${note || ''}`,
        type: NotificationType.ORDER_STATUS,
        metadata: { orderId: order.id, status: nextStatus },
      },
    });

    // Audit log
    await tx.auditLog.create({
      data: {
        actorId: actorId || null,
        action: 'ORDER_STATUS_CHANGED',
        targetType: 'Order',
        targetId: orderId,
        metadata: { fromStatus: currentStatus, toStatus: nextStatus, note },
      },
    });

    return updated;
  });

  return updatedOrder;
}

/**
 * Customer cancels their own pending order.
 */
export async function cancelCustomerOrder(
  orderId: string,
  customerId: string,
  reason?: string
) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) {
    throw new AppError('Order not found', 404);
  }

  if (order.customerId !== customerId) {
    throw new AppError('Access denied: You do not own this order.', 403);
  }

  if (order.status !== OrderStatus.PENDING && order.status !== OrderStatus.CONFIRMED) {
    throw new AppError(
      `Order cannot be cancelled because it has already progressed to "${order.status}". Please contact the shop owner.`,
      400
    );
  }

  return updateOrderStatus(
    orderId,
    OrderStatus.CANCELLED,
    reason || 'Cancelled by customer',
    customerId
  );
}

/**
 * Retrieves orders for the authenticated customer.
 */
export async function getCustomerOrders(customerId: string, query: QueryOrdersInput) {
  const { page = 1, limit = 20, status, sortBy = 'createdAt', sortOrder = 'desc' } = query;
  const skip = (page - 1) * limit;

  const where: Prisma.OrderWhereInput = {
    customerId,
    ...(status ? { status } : {}),
  };

  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        items: {
          include: {
            design: { select: { id: true, name: true, sku: true, images: true } },
            category: { select: { id: true, name: true } },
          },
        },
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            pdfUrl: true,
          },
        },
        deliveryRecord: true,
        paymentTransactions: {
          select: {
            id: true,
            amount: true,
            paymentMethod: true,
            status: true,
            createdAt: true,
          },
        },
      },
    }),
  ]);

  const mappedOrders = orders.map((o) => ({
    ...o,
    items: o.items.map((item) => ({
      ...item,
      unitPrice: Number(item.unitStitchingPrice),
      itemTotal: Number(item.itemTotal),
    })),
  }));

  return {
    orders: mappedOrders,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Retrieves all shop orders (Admin only) with search, filtering, and pagination.
 */
export async function getAllOrders(query: QueryOrdersInput) {
  const {
    page = 1,
    limit = 20,
    status,
    deliveryMode,
    customerId,
    unpaidOnly,
    search,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = query;

  const skip = (page - 1) * limit;

  const where: Prisma.OrderWhereInput = {
    ...(status ? { status } : {}),
    ...(deliveryMode ? { deliveryMode } : {}),
    ...(customerId ? { customerId } : {}),
    ...(unpaidOnly
      ? {
          remainingBalance: { gt: 0 },
          ...(status ? {} : { status: { not: OrderStatus.CANCELLED } }),
        }
      : {}),
    ...(search && search.trim() !== ''
      ? {
          OR: [
            { orderNumber: { contains: search.trim(), mode: 'insensitive' } },
            { orderNotes: { contains: search.trim(), mode: 'insensitive' } },
            { customer: { firstName: { contains: search.trim(), mode: 'insensitive' } } },
            { customer: { lastName: { contains: search.trim(), mode: 'insensitive' } } },
            { customer: { phone: { contains: search.trim(), mode: 'insensitive' } } },
            { customer: { email: { contains: search.trim(), mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        customer: {
          select: { id: true, firstName: true, lastName: true, email: true, phone: true },
        },
        items: {
          include: {
            design: { select: { id: true, name: true, sku: true } },
            category: { select: { id: true, name: true } },
          },
        },
        invoice: {
          select: { id: true, invoiceNumber: true, pdfUrl: true },
        },
        paymentTransactions: {
          orderBy: { createdAt: 'desc' },
          include: {
            verification: true,
          },
        },
        deliveryRecord: true,
      },
    }),
  ]);

  const mappedOrders = orders.map((o) => ({
    ...o,
    customer: o.customer
      ? {
          ...o.customer,
          name: `${o.customer.firstName || ''} ${o.customer.lastName || ''}`.trim() || o.customer.email,
        }
      : null,
    items: o.items.map((item) => ({
      ...item,
      unitPrice: Number(item.unitStitchingPrice),
      itemTotal: Number(item.itemTotal),
    })),
  }));

  return {
    orders: mappedOrders,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Retrieves single order details with ownership verification.
 */
export async function getOrderById(orderId: string, userId: string, isAdmin = false) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      customer: {
        select: { id: true, firstName: true, lastName: true, email: true, phone: true },
      },
      invoice: true,
      items: {
        include: {
          design: { select: { id: true, name: true, sku: true, images: true } },
          category: { select: { id: true, name: true } },
        },
      },
      deliveryAddress: true,
      deliveryRecord: true,
      statusHistory: {
        orderBy: { createdAt: 'asc' },
        include: {
          changedBy: { select: { id: true, firstName: true, lastName: true, role: true } },
        },
      },
      paymentTransactions: {
        include: {
          verification: true,
        },
      },
    },
  });

  if (!order) {
    throw new AppError('Order not found', 404);
  }

  if (order.customerId !== userId && !isAdmin) {
    throw new AppError('Access denied: You cannot view this order.', 403);
  }

  return {
    ...order,
    customer: order.customer
      ? {
          ...order.customer,
          name: `${order.customer.firstName || ''} ${order.customer.lastName || ''}`.trim() || order.customer.email,
        }
      : null,
    items: order.items.map((item) => ({
      ...item,
      unitPrice: Number(item.unitStitchingPrice),
      itemTotal: Number(item.itemTotal),
    })),
  };
}
