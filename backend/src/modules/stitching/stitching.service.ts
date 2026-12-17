import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import {
  TaskStatus,
  AlterationStatus,
  OrderStatus,
  NotificationType,
  Prisma,
} from '@prisma/client';
import {
  CreateStitchingTaskInput,
  UpdateStitchingTaskInput,
  RecordQualityCheckInput,
  CreateAlterationRequestInput,
  UpdateAlterationStatusInput,
  QueryTasksInput,
  QueryAlterationsInput,
} from './stitching.validator';

// -------------------------------------------------------------
// 1. STITCHING TASKS
// -------------------------------------------------------------
export async function createStitchingTask(input: CreateStitchingTaskInput, actorId?: string) {
  const order = await prisma.order.findUnique({ where: { id: input.orderId } });
  if (!order) {
    throw new AppError('Order not found', 404);
  }

  const task = await prisma.stitchingTask.create({
    data: {
      orderId: input.orderId,
      stage: input.stage,
      assignedTailorName: input.assignedTailorName?.trim() || null,
      estimatedHours: input.estimatedHours !== undefined ? new Prisma.Decimal(input.estimatedHours) : null,
      notes: input.notes?.trim() || null,
      status: TaskStatus.PENDING,
    },
    include: {
      order: { select: { id: true, orderNumber: true, status: true } },
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'STITCHING_TASK_CREATED',
      targetType: 'StitchingTask',
      targetId: task.id,
      metadata: { orderNumber: order.orderNumber, stage: task.stage, assignedTailor: task.assignedTailorName },
    },
  });

  return task;
}

export async function updateStitchingTask(
  taskId: string,
  input: UpdateStitchingTaskInput,
  actorId?: string
) {
  const existing = await prisma.stitchingTask.findUnique({
    where: { id: taskId },
    include: { order: true },
  });

  if (!existing) {
    throw new AppError('Stitching task not found', 404);
  }

  const now = new Date();
  const willBeInProgress = input.status === TaskStatus.IN_PROGRESS;
  const willBeCompleted = input.status === TaskStatus.COMPLETED;

  const updated = await prisma.stitchingTask.update({
    where: { id: taskId },
    data: {
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.assignedTailorName !== undefined
        ? { assignedTailorName: input.assignedTailorName.trim() || null }
        : {}),
      ...(input.estimatedHours !== undefined
        ? { estimatedHours: new Prisma.Decimal(input.estimatedHours) }
        : {}),
      ...(input.notes !== undefined ? { notes: input.notes.trim() || null } : {}),
      ...(willBeInProgress && !existing.startedAt ? { startedAt: now } : {}),
      ...(willBeCompleted ? { completedAt: now } : {}),
    },
    include: {
      order: { select: { id: true, orderNumber: true, status: true } },
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'STITCHING_TASK_UPDATED',
      targetType: 'StitchingTask',
      targetId: taskId,
      metadata: {
        orderNumber: existing.order.orderNumber,
        stage: existing.stage,
        fromStatus: existing.status,
        toStatus: input.status,
      },
    },
  });

  return updated;
}

export async function getStitchingTasks(query: QueryTasksInput) {
  const {
    page = 1,
    limit = 20,
    orderId,
    stage,
    status,
    assignedTailorName,
  } = query;

  const skip = (page - 1) * limit;

  const where: Prisma.StitchingTaskWhereInput = {
    ...(orderId ? { orderId } : {}),
    ...(stage ? { stage } : {}),
    ...(status ? { status } : {}),
    ...(assignedTailorName && assignedTailorName.trim() !== ''
      ? { assignedTailorName: { contains: assignedTailorName.trim(), mode: 'insensitive' } }
      : {}),
  };

  const [total, tasks] = await Promise.all([
    prisma.stitchingTask.count({ where }),
    prisma.stitchingTask.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            expectedCompletionDate: true,
            customer: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
    }),
  ]);

  return {
    tasks,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getOrderStitchingPipeline(orderId: string, userId: string, isAdmin = false) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      stitchingTasks: { orderBy: { createdAt: 'asc' } },
      qualityChecks: {
        orderBy: { createdAt: 'desc' },
        include: {
          checkedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      },
      alterationRequests: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!order) {
    throw new AppError('Order not found', 404);
  }

  if (order.customerId !== userId && !isAdmin) {
    throw new AppError('Access denied: You do not have permission to view this stitching pipeline.', 403);
  }

  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    orderStatus: order.status,
    tasks: order.stitchingTasks,
    qualityChecks: order.qualityChecks,
    alterations: order.alterationRequests,
  };
}

// -------------------------------------------------------------
// 2. QUALITY CHECKS
// -------------------------------------------------------------
export async function recordQualityCheck(input: RecordQualityCheckInput, checkedById: string) {
  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    include: { customer: true },
  });

  if (!order) {
    throw new AppError('Order not found', 404);
  }

  const result = await prisma.$transaction(async (tx) => {
    // 1. Create QualityCheck record
    const qc = await tx.qualityCheck.create({
      data: {
        orderId: input.orderId,
        checkedById,
        checklistResults: input.checklistResults as Prisma.InputJsonValue,
        isPassed: input.isPassed,
        failureReason: !input.isPassed ? input.failureReason?.trim() || null : null,
      },
      include: {
        checkedBy: { select: { id: true, firstName: true, lastName: true, role: true } },
      },
    });

    // 2. If check passed and order is in QUALITY_CHECK status, advance to READY_FOR_DELIVERY
    if (input.isPassed && order.status === OrderStatus.QUALITY_CHECK) {
      await tx.order.update({
        where: { id: order.id },
        data: { status: OrderStatus.READY_FOR_DELIVERY },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: OrderStatus.QUALITY_CHECK,
          toStatus: OrderStatus.READY_FOR_DELIVERY,
          note: 'Passed quality check inspection. Ready for pickup / delivery.',
          changedById: checkedById,
        },
      });

      // Notify customer that order is ready
      await tx.notification.create({
        data: {
          userId: order.customerId,
          title: 'Order Ready for Delivery / Pickup',
          message: `Great news! Your order #${order.orderNumber} has passed all quality checks and is ready for fulfillment.`,
          type: NotificationType.ORDER_STATUS,
          metadata: { orderId: order.id, orderNumber: order.orderNumber },
        },
      });
    }

    // 3. Audit Log
    await tx.auditLog.create({
      data: {
        actorId: checkedById,
        action: input.isPassed ? 'QUALITY_CHECK_PASSED' : 'QUALITY_CHECK_FAILED',
        targetType: 'QualityCheck',
        targetId: qc.id,
        metadata: {
          orderNumber: order.orderNumber,
          isPassed: input.isPassed,
          failureReason: input.failureReason,
        },
      },
    });

    return qc;
  });

  return result;
}

export async function getOrderQualityChecks(orderId: string, userId: string, isAdmin = false) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) {
    throw new AppError('Order not found', 404);
  }

  if (order.customerId !== userId && !isAdmin) {
    throw new AppError('Access denied', 403);
  }

  return prisma.qualityCheck.findMany({
    where: { orderId },
    orderBy: { createdAt: 'desc' },
    include: {
      checkedBy: { select: { id: true, firstName: true, lastName: true } },
    },
  });
}

// -------------------------------------------------------------
// 3. ALTERATION REQUESTS
// -------------------------------------------------------------
export async function createAlterationRequest(
  customerId: string,
  input: CreateAlterationRequestInput,
  isAdmin = false
) {
  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
  });

  if (!order) {
    throw new AppError('Order not found', 404);
  }

  if (order.customerId !== customerId && !isAdmin) {
    throw new AppError('Access denied: You do not own this order.', 403);
  }

  const alteration = await prisma.$transaction(async (tx) => {
    const created = await tx.alterationRequest.create({
      data: {
        orderId: input.orderId,
        requestReason: input.requestReason.trim(),
        status: AlterationStatus.REQUESTED,
      },
      include: {
        order: { select: { id: true, orderNumber: true, status: true } },
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: customerId,
        action: 'ALTERATION_REQUESTED',
        targetType: 'AlterationRequest',
        targetId: created.id,
        metadata: { orderNumber: order.orderNumber, reason: input.requestReason },
      },
    });

    return created;
  });

  return alteration;
}

export async function updateAlterationStatus(
  alterationId: string,
  input: UpdateAlterationStatusInput,
  adminId: string
) {
  const existing = await prisma.alterationRequest.findUnique({
    where: { id: alterationId },
    include: { order: true },
  });

  if (!existing) {
    throw new AppError('Alteration request not found', 404);
  }

  const fee = input.alterationFee !== undefined ? new Prisma.Decimal(input.alterationFee) : null;
  const isCompleted = input.status === AlterationStatus.COMPLETED;

  const result = await prisma.$transaction(async (tx) => {
    // 1. If an alteration fee is charged, update order financial totals
    if (fee && fee.greaterThan(0)) {
      const newAdditionalCharges = existing.order.additionalCharges.plus(fee);
      const newTotalAmount = existing.order.totalAmount.plus(fee);
      const newRemainingBalance = existing.order.remainingBalance.plus(fee);

      await tx.order.update({
        where: { id: existing.orderId },
        data: {
          additionalCharges: newAdditionalCharges,
          totalAmount: newTotalAmount,
          remainingBalance: newRemainingBalance,
        },
      });
    }

    // 2. Update alteration request
    const updated = await tx.alterationRequest.update({
      where: { id: alterationId },
      data: {
        status: input.status,
        ...(fee ? { alterationFee: fee } : {}),
        ...(input.resolutionNotes !== undefined ? { resolutionNotes: input.resolutionNotes.trim() || null } : {}),
        ...(isCompleted ? { completedAt: new Date() } : {}),
      },
      include: {
        order: { select: { id: true, orderNumber: true, customerId: true, status: true } },
      },
    });

    // 3. Notify customer
    await tx.notification.create({
      data: {
        userId: existing.order.customerId,
        title: `Alteration Update: ${input.status}`,
        message: `Your alteration request for Order #${existing.order.orderNumber} is now "${input.status}". ${input.resolutionNotes || ''}`,
        type: NotificationType.ORDER_STATUS,
        metadata: {
          orderId: existing.orderId,
          alterationId,
          status: input.status,
          fee: fee ? fee.toNumber() : 0,
        },
      },
    });

    // 4. Audit Log
    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: `ALTERATION_${input.status}`,
        targetType: 'AlterationRequest',
        targetId: alterationId,
        metadata: {
          orderNumber: existing.order.orderNumber,
          status: input.status,
          fee: fee ? fee.toNumber() : 0,
        },
      },
    });

    return updated;
  });

  return result;
}

export async function getAlterations(
  query: QueryAlterationsInput,
  customerId?: string,
  isAdmin = false
) {
  const { page = 1, limit = 20, orderId, status } = query;
  const skip = (page - 1) * limit;

  const where: Prisma.AlterationRequestWhereInput = {
    ...(orderId ? { orderId } : {}),
    ...(status ? { status } : {}),
    ...(!isAdmin && customerId ? { order: { customerId } } : {}),
  };

  const [total, alterations] = await Promise.all([
    prisma.alterationRequest.count({ where }),
    prisma.alterationRequest.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            customer: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
    }),
  ]);

  return {
    alterations,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}
