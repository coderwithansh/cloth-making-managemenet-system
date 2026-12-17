import fs from 'fs';
import path from 'path';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import {
  PaymentMethod,
  PaymentTransactionType,
  PaymentVerificationStatus,
  VerificationDecision,
  OrderStatus,
  NotificationType,
  Prisma,
} from '@prisma/client';
import {
  SubmitUpiPaymentInput,
  VerifyPaymentInput,
  RecordCashPaymentInput,
  CreatePaymentAdjustmentInput,
  UpdateUpiConfigInput,
  QueryPaymentsInput,
} from './payments.validator';

// -------------------------------------------------------------
// UPI SHOP CONFIGURATION PERSISTENCE
// -------------------------------------------------------------
export interface ShopUpiConfig {
  upiId: string;
  payeeName: string;
  qrCodeImageUrl?: string | null;
  accountNotes?: string | null;
  updatedAt: string;
}

const DEFAULT_UPI_CONFIG: ShopUpiConfig = {
  upiId: 'mastertailor@upi',
  payeeName: 'Master Tailor Boutique',
  qrCodeImageUrl: null,
  accountNotes: 'Please include your Order Number in UPI transaction remarks and upload the receipt screenshot.',
  updatedAt: new Date().toISOString(),
};

const upiConfigFile = path.resolve(__dirname, '../../../../uploads/shop-upi-config.json');

export function getUpiConfig(): ShopUpiConfig & { upiUri: string } {
  try {
    if (fs.existsSync(upiConfigFile)) {
      const data = JSON.parse(fs.readFileSync(upiConfigFile, 'utf-8'));
      const config: ShopUpiConfig = { ...DEFAULT_UPI_CONFIG, ...data };
      const upiUri = `upi://pay?pa=${config.upiId}&pn=${encodeURIComponent(config.payeeName)}&cu=INR`;
      return { ...config, upiUri };
    }
  } catch (err) {
    console.error('Failed to read UPI config file, falling back to default:', err);
  }

  const upiUri = `upi://pay?pa=${DEFAULT_UPI_CONFIG.upiId}&pn=${encodeURIComponent(
    DEFAULT_UPI_CONFIG.payeeName
  )}&cu=INR`;
  return { ...DEFAULT_UPI_CONFIG, upiUri };
}

export async function updateUpiConfig(input: UpdateUpiConfigInput, actorId?: string) {
  const newConfig: ShopUpiConfig = {
    upiId: input.upiId.trim(),
    payeeName: input.payeeName.trim(),
    qrCodeImageUrl: input.qrCodeImageUrl?.trim() || null,
    accountNotes: input.accountNotes?.trim() || null,
    updatedAt: new Date().toISOString(),
  };

  const uploadDir = path.dirname(upiConfigFile);
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  fs.writeFileSync(upiConfigFile, JSON.stringify(newConfig, null, 2), 'utf-8');

  // Record Audit Log
  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'UPDATE_UPI_CONFIG',
      targetType: 'ShopUpiConfig',
      metadata: { upiId: newConfig.upiId, payeeName: newConfig.payeeName },
    },
  });

  const upiUri = `upi://pay?pa=${newConfig.upiId}&pn=${encodeURIComponent(newConfig.payeeName)}&cu=INR`;
  return { ...newConfig, upiUri };
}

// -------------------------------------------------------------
// HELPER GENERATORS
// -------------------------------------------------------------
function generateTransactionNumber(prefix = 'TXN'): string {
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${timestamp}-${random}`;
}

function generateReceiptNumber(prefix = 'REC'): string {
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${timestamp}-${random}`;
}

// -------------------------------------------------------------
// 1. SUBMIT MANUAL UPI PAYMENT (CUSTOMER)
// -------------------------------------------------------------
export async function submitUpiPayment(
  customerId: string,
  input: SubmitUpiPaymentInput,
  screenshotFile?: Express.Multer.File,
  isAdmin = false
) {
  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    include: { customer: true },
  });

  if (!order) {
    throw new AppError('Order not found', 404);
  }

  if (order.customerId !== customerId && !isAdmin) {
    throw new AppError('Access denied: You do not own this order.', 403);
  }

  if (order.status === OrderStatus.CANCELLED) {
    throw new AppError('Cannot submit payments for a cancelled order.', 400);
  }

  const paymentAmount = new Prisma.Decimal(input.amount);
  if (paymentAmount.lessThanOrEqualTo(0)) {
    throw new AppError('Payment amount must be greater than zero.', 400);
  }

  if (order.remainingBalance.lessThanOrEqualTo(0)) {
    throw new AppError(`Order #${order.orderNumber} is already fully paid.`, 400);
  }

  if (paymentAmount.greaterThan(order.remainingBalance)) {
    throw new AppError(
      `Payment amount of ₹${paymentAmount} exceeds the remaining order balance of ₹${order.remainingBalance}.`,
      400
    );
  }

  // Deduplication check for UPI Transaction Reference
  if (input.upiTransactionId) {
    const existingVerif = await prisma.paymentVerification.findFirst({
      where: {
        upiTransactionId: input.upiTransactionId.trim(),
        status: { in: [VerificationDecision.PENDING, VerificationDecision.APPROVED] },
      },
    });

    if (existingVerif) {
      throw new AppError(
        `A payment with UPI reference "${input.upiTransactionId}" has already been submitted or approved.`,
        400
      );
    }
  }

  // Determine screenshot URL
  let screenshotUrl: string | null = null;
  if (screenshotFile) {
    screenshotUrl = `/uploads/payment-proof/${screenshotFile.filename}`;
  } else if (input.screenshotUrl) {
    screenshotUrl = input.screenshotUrl.trim();
  }

  const transactionNumber = generateTransactionNumber('TXN-UPI');

  const result = await prisma.$transaction(async (tx) => {
    // Create payment transaction
    const transaction = await tx.paymentTransaction.create({
      data: {
        orderId: order.id,
        transactionNumber,
        paymentMethod: PaymentMethod.UPI,
        type: PaymentTransactionType.PAYMENT,
        amount: paymentAmount,
        status: PaymentVerificationStatus.PENDING_VERIFICATION,
        referenceNumber: input.upiTransactionId?.trim() || input.referenceNumber?.trim() || null,
        notes: input.notes?.trim() || null,
        recordedById: customerId,
        verification: {
          create: {
            screenshotUrl,
            upiTransactionId: input.upiTransactionId?.trim() || null,
            status: VerificationDecision.PENDING,
          },
        },
      },
      include: {
        verification: true,
        order: {
          select: {
            id: true,
            orderNumber: true,
            totalAmount: true,
            verifiedAmountPaid: true,
            remainingBalance: true,
            status: true,
          },
        },
      },
    });

    // Notify Customer
    await tx.notification.create({
      data: {
        userId: customerId,
        title: 'UPI Payment Submitted',
        message: `Your payment of ₹${paymentAmount} for Order #${order.orderNumber} was submitted and is pending verification.`,
        type: NotificationType.PAYMENT,
        metadata: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          transactionId: transaction.id,
          transactionNumber: transaction.transactionNumber,
        },
      },
    });

    // Notify Boutique Admin of the pending UPI verification
    const adminUser = await tx.user.findFirst({ where: { adminSlot: 1 }, select: { id: true } });
    if (adminUser && adminUser.id !== customerId) {
      await tx.notification.create({
        data: {
          userId: adminUser.id,
          title: 'UPI Payment Needs Review',
          message: `${order.customer.firstName || 'Customer'} submitted ₹${paymentAmount} UPI payment for Order #${order.orderNumber}.`,
          type: NotificationType.PAYMENT,
          metadata: {
            orderId: order.id,
            orderNumber: order.orderNumber,
            transactionId: transaction.id,
            transactionNumber: transaction.transactionNumber,
          },
        },
      });
    }

    // Audit Log
    await tx.auditLog.create({
      data: {
        actorId: customerId,
        action: 'UPI_PAYMENT_SUBMITTED',
        targetType: 'PaymentTransaction',
        targetId: transaction.id,
        metadata: {
          orderNumber: order.orderNumber,
          amount: paymentAmount.toNumber(),
          upiTransactionId: input.upiTransactionId,
        },
      },
    });

    return transaction;
  });

  return result;
}

// -------------------------------------------------------------
// 2. ADMIN VERIFY MANUAL PAYMENT (APPROVE / REJECT)
// -------------------------------------------------------------
export async function verifyPayment(
  transactionId: string,
  adminId: string,
  input: VerifyPaymentInput
) {
  const transaction = await prisma.paymentTransaction.findUnique({
    where: { id: transactionId },
    include: {
      verification: true,
      order: {
        select: {
          id: true,
          orderNumber: true,
          customerId: true,
          status: true,
          totalAmount: true,
          verifiedAmountPaid: true,
          remainingBalance: true,
        },
      },
    },
  });

  if (!transaction) {
    throw new AppError('Payment transaction not found', 404);
  }

  if (transaction.status !== PaymentVerificationStatus.PENDING_VERIFICATION) {
    throw new AppError(
      `Transaction is already finalized with status "${transaction.status}". Cannot be re-verified.`,
      400
    );
  }

  const { decision, rejectionReason, notes } = input;

  if (decision === VerificationDecision.REJECTED && (!rejectionReason || rejectionReason.trim().length < 3)) {
    throw new AppError('A valid rejection reason of at least 3 characters is required.', 400);
  }

  const result = await prisma.$transaction(async (tx) => {
    if (decision === VerificationDecision.APPROVED) {
      const receiptNumber = generateReceiptNumber('REC-UPI');

      // 1. Update verification record
      await tx.paymentVerification.update({
        where: { paymentTransactionId: transaction.id },
        data: {
          status: VerificationDecision.APPROVED,
          verifiedById: adminId,
          verifiedAt: new Date(),
        },
      });

      // 2. Update payment transaction
      const updatedTxn = await tx.paymentTransaction.update({
        where: { id: transaction.id },
        data: {
          status: PaymentVerificationStatus.VERIFIED,
          receiptNumber,
          notes: notes?.trim() ? `${transaction.notes ? transaction.notes + ' | ' : ''}${notes.trim()}` : transaction.notes,
        },
        include: { verification: true },
      });

      // 3. Pure Decimal financial recalculation
      const newVerifiedPaid = transaction.order.verifiedAmountPaid.plus(transaction.amount);
      const computedBalance = transaction.order.totalAmount.minus(newVerifiedPaid);
      const newRemainingBalance = Prisma.Decimal.max(new Prisma.Decimal(0), computedBalance);

      // Check if order should be auto-confirmed from PENDING
      const shouldAutoConfirm = transaction.order.status === OrderStatus.PENDING;

      await tx.order.update({
        where: { id: transaction.orderId },
        data: {
          verifiedAmountPaid: newVerifiedPaid,
          remainingBalance: newRemainingBalance,
          ...(shouldAutoConfirm ? { status: OrderStatus.CONFIRMED } : {}),
        },
      });

      if (shouldAutoConfirm) {
        await tx.orderStatusHistory.create({
          data: {
            orderId: transaction.orderId,
            fromStatus: OrderStatus.PENDING,
            toStatus: OrderStatus.CONFIRMED,
            note: `Order automatically confirmed upon verified advance payment of ₹${transaction.amount}`,
            changedById: adminId,
          },
        });
      }

      // 4. Notify customer
      await tx.notification.create({
        data: {
          userId: transaction.order.customerId,
          title: 'Payment Approved',
          message: `Your payment of ₹${transaction.amount} for Order #${transaction.order.orderNumber} has been verified and approved. Receipt #${receiptNumber}.`,
          type: NotificationType.PAYMENT,
          metadata: {
            orderId: transaction.orderId,
            transactionId: transaction.id,
            receiptNumber,
          },
        },
      });

      // 5. Audit log
      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: 'PAYMENT_VERIFIED_APPROVED',
          targetType: 'PaymentTransaction',
          targetId: transaction.id,
          metadata: {
            orderNumber: transaction.order.orderNumber,
            amount: transaction.amount.toNumber(),
            receiptNumber,
            newRemainingBalance: newRemainingBalance.toNumber(),
          },
        },
      });

      return updatedTxn;
    } else {
      // REJECTED
      await tx.paymentVerification.update({
        where: { paymentTransactionId: transaction.id },
        data: {
          status: VerificationDecision.REJECTED,
          rejectionReason: rejectionReason!.trim(),
          verifiedById: adminId,
          verifiedAt: new Date(),
        },
      });

      const updatedTxn = await tx.paymentTransaction.update({
        where: { id: transaction.id },
        data: {
          status: PaymentVerificationStatus.REJECTED,
          notes: notes?.trim() ? `${transaction.notes ? transaction.notes + ' | ' : ''}${notes.trim()}` : transaction.notes,
        },
        include: { verification: true },
      });

      // Notify customer
      await tx.notification.create({
        data: {
          userId: transaction.order.customerId,
          title: 'Payment Verification Rejected',
          message: `Your payment submission of ₹${transaction.amount} for Order #${transaction.order.orderNumber} was rejected: ${rejectionReason!.trim()}`,
          type: NotificationType.PAYMENT,
          metadata: {
            orderId: transaction.orderId,
            transactionId: transaction.id,
            rejectionReason,
          },
        },
      });

      // Audit log
      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: 'PAYMENT_VERIFIED_REJECTED',
          targetType: 'PaymentTransaction',
          targetId: transaction.id,
          metadata: {
            orderNumber: transaction.order.orderNumber,
            amount: transaction.amount.toNumber(),
            rejectionReason,
          },
        },
      });

      return updatedTxn;
    }
  });

  if (decision === VerificationDecision.APPROVED) {
    try {
      const { generateInvoice } = await import('../invoices/invoices.service');
      await generateInvoice(transaction.orderId, adminId);
    } catch (invErr) {
      console.error('Invoice sync error after payment approval:', invErr);
    }
  }

  return result;
}

// -------------------------------------------------------------
// 3. RECORD COUNTER CASH PAYMENT (ADMIN ONLY)
// -------------------------------------------------------------
export async function recordCashPayment(adminId: string, input: RecordCashPaymentInput) {
  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    include: { customer: true },
  });

  if (!order) {
    throw new AppError('Order not found', 404);
  }

  if (order.status === OrderStatus.CANCELLED) {
    throw new AppError('Cannot record cash payments for a cancelled order.', 400);
  }

  const cashAmount = new Prisma.Decimal(input.amount);
  if (cashAmount.lessThanOrEqualTo(0)) {
    throw new AppError('Cash payment amount must be greater than zero.', 400);
  }

  if (order.remainingBalance.lessThanOrEqualTo(0)) {
    throw new AppError(`Order #${order.orderNumber} is already fully paid.`, 400);
  }

  if (cashAmount.greaterThan(order.remainingBalance)) {
    throw new AppError(
      `Cash payment of ₹${cashAmount} exceeds the remaining order balance of ₹${order.remainingBalance}.`,
      400
    );
  }

  const transactionNumber = generateTransactionNumber('TXN-CSH');
  const receiptNumber = input.receiptNumber?.trim() || generateReceiptNumber('REC-CSH');

  const result = await prisma.$transaction(async (tx) => {
    // 1. Create immediate verified payment transaction
    const transaction = await tx.paymentTransaction.create({
      data: {
        orderId: order.id,
        transactionNumber,
        paymentMethod: PaymentMethod.CASH,
        type: PaymentTransactionType.PAYMENT,
        amount: cashAmount,
        status: PaymentVerificationStatus.VERIFIED,
        receiptNumber,
        referenceNumber: input.referenceNumber?.trim() || null,
        notes: input.notes?.trim() || null,
        recordedById: adminId,
        verification: {
          create: {
            status: VerificationDecision.APPROVED,
            verifiedById: adminId,
            verifiedAt: new Date(),
          },
        },
      },
      include: {
        verification: true,
      },
    });

    // 2. Pure Decimal financial recalculation
    const newVerifiedPaid = order.verifiedAmountPaid.plus(cashAmount);
    const computedBalance = order.totalAmount.minus(newVerifiedPaid);
    const newRemainingBalance = Prisma.Decimal.max(new Prisma.Decimal(0), computedBalance);

    const shouldAutoConfirm = order.status === OrderStatus.PENDING;

    await tx.order.update({
      where: { id: order.id },
      data: {
        verifiedAmountPaid: newVerifiedPaid,
        remainingBalance: newRemainingBalance,
        ...(shouldAutoConfirm ? { status: OrderStatus.CONFIRMED } : {}),
      },
    });

    if (shouldAutoConfirm) {
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: OrderStatus.PENDING,
          toStatus: OrderStatus.CONFIRMED,
          note: `Order automatically confirmed upon counter cash payment of ₹${cashAmount}`,
          changedById: adminId,
        },
      });
    }

    // 3. Notify customer
    await tx.notification.create({
      data: {
        userId: order.customerId,
        title: 'Cash Payment Recorded',
        message: `Cash payment of ₹${cashAmount} received at counter for Order #${order.orderNumber}. Receipt #${receiptNumber}.`,
        type: NotificationType.PAYMENT,
        metadata: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          transactionId: transaction.id,
          receiptNumber,
        },
      },
    });

    // 4. Audit Log
    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: 'CASH_PAYMENT_RECORDED',
        targetType: 'PaymentTransaction',
        targetId: transaction.id,
        metadata: {
          orderNumber: order.orderNumber,
          amount: cashAmount.toNumber(),
          receiptNumber,
          newRemainingBalance: newRemainingBalance.toNumber(),
        },
      },
    });

    return transaction;
  });

  try {
    const { generateInvoice } = await import('../invoices/invoices.service');
    await generateInvoice(order.id, adminId);
  } catch (invErr) {
    console.error('Invoice sync error after cash payment:', invErr);
  }

  return result;
}

// -------------------------------------------------------------
// 4. FINANCIAL ADJUSTMENT / REFUND ENTRY (IMMUTABLE CORRECTION)
// -------------------------------------------------------------
export async function createPaymentAdjustment(
  adminId: string,
  input: CreatePaymentAdjustmentInput
) {
  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    include: { customer: true },
  });

  if (!order) {
    throw new AppError('Order not found', 404);
  }

  const adjAmount = new Prisma.Decimal(input.amount);
  if (adjAmount.lessThanOrEqualTo(0)) {
    throw new AppError('Adjustment amount must be greater than zero.', 400);
  }

  if (input.type === PaymentTransactionType.REFUND) {
    if (adjAmount.greaterThan(order.verifiedAmountPaid)) {
      throw new AppError(
        `Refund amount of ₹${adjAmount} cannot exceed total verified amount paid (₹${order.verifiedAmountPaid}).`,
        400
      );
    }
  }

  const transactionNumber = generateTransactionNumber('TXN-ADJ');
  const receiptNumber = generateReceiptNumber('REC-ADJ');

  const result = await prisma.$transaction(async (tx) => {
    const transaction = await tx.paymentTransaction.create({
      data: {
        orderId: order.id,
        transactionNumber,
        paymentMethod: PaymentMethod.CASH,
        type: input.type,
        amount: adjAmount,
        status: PaymentVerificationStatus.VERIFIED,
        receiptNumber,
        referenceNumber: input.originalTransactionId || null,
        notes: `Reason: ${input.reason}${input.notes ? ' | ' + input.notes : ''}`,
        recordedById: adminId,
        verification: {
          create: {
            status: VerificationDecision.APPROVED,
            verifiedById: adminId,
            verifiedAt: new Date(),
          },
        },
      },
      include: {
        verification: true,
      },
    });

    // Recalculate balances
    let newVerifiedPaid = order.verifiedAmountPaid;
    let newRemainingBalance = order.remainingBalance;

    if (input.type === PaymentTransactionType.REFUND) {
      newVerifiedPaid = order.verifiedAmountPaid.minus(adjAmount);
      newRemainingBalance = order.totalAmount.minus(newVerifiedPaid);
    } else {
      // General balance adjustment reduces remaining balance
      newRemainingBalance = Prisma.Decimal.max(new Prisma.Decimal(0), order.remainingBalance.minus(adjAmount));
    }

    await tx.order.update({
      where: { id: order.id },
      data: {
        verifiedAmountPaid: newVerifiedPaid,
        remainingBalance: newRemainingBalance,
      },
    });

    // Notify customer
    await tx.notification.create({
      data: {
        userId: order.customerId,
        title: `${input.type} Recorded`,
        message: `${input.type} of ₹${adjAmount} recorded for Order #${order.orderNumber}. Reason: ${input.reason}`,
        type: NotificationType.PAYMENT,
        metadata: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          transactionId: transaction.id,
          receiptNumber,
        },
      },
    });

    // Audit log
    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: `PAYMENT_${input.type}_RECORDED`,
        targetType: 'PaymentTransaction',
        targetId: transaction.id,
        metadata: {
          orderNumber: order.orderNumber,
          amount: adjAmount.toNumber(),
          reason: input.reason,
          newRemainingBalance: newRemainingBalance.toNumber(),
        },
      },
    });

    return transaction;
  });

  try {
    const { generateInvoice } = await import('../invoices/invoices.service');
    await generateInvoice(order.id, adminId);
  } catch (invErr) {
    console.error('Invoice sync error after cash payment:', invErr);
  }

  return result;
}

// -------------------------------------------------------------
// 5. QUERIES & REPORTS
// -------------------------------------------------------------
export async function getAllPayments(query: QueryPaymentsInput) {
  const {
    page = 1,
    limit = 20,
    status,
    paymentMethod,
    type,
    orderId,
    customerId,
    search,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = query;

  const skip = (page - 1) * limit;

  const where: Prisma.PaymentTransactionWhereInput = {
    ...(status ? { status } : {}),
    ...(paymentMethod ? { paymentMethod } : {}),
    ...(type ? { type } : {}),
    ...(orderId ? { orderId } : {}),
    ...(customerId ? { order: { customerId } } : {}),
    ...(search && search.trim() !== ''
      ? {
          OR: [
            { transactionNumber: { contains: search.trim(), mode: 'insensitive' } },
            { receiptNumber: { contains: search.trim(), mode: 'insensitive' } },
            { referenceNumber: { contains: search.trim(), mode: 'insensitive' } },
            { order: { orderNumber: { contains: search.trim(), mode: 'insensitive' } } },
            { order: { customer: { firstName: { contains: search.trim(), mode: 'insensitive' } } } },
            { order: { customer: { lastName: { contains: search.trim(), mode: 'insensitive' } } } },
            { order: { customer: { email: { contains: search.trim(), mode: 'insensitive' } } } },
            { order: { customer: { phone: { contains: search.trim(), mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };

  const [total, transactions] = await Promise.all([
    prisma.paymentTransaction.count({ where }),
    prisma.paymentTransaction.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        verification: {
          include: {
            verifiedBy: { select: { id: true, firstName: true, lastName: true, role: true } },
          },
        },
        recordedBy: { select: { id: true, firstName: true, lastName: true, role: true } },
        order: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            totalAmount: true,
            verifiedAmountPaid: true,
            remainingBalance: true,
            customer: {
              select: { id: true, firstName: true, lastName: true, email: true, phone: true },
            },
          },
        },
      },
    }),
  ]);

  const mappedTransactions = transactions.map((t) => {
    const cust = t.order?.customer;
    const customerName = cust ? `${cust.firstName} ${cust.lastName}`.trim() : 'Customer';
    return {
      ...t,
      screenshotUrl: t.verification?.screenshotUrl || null,
      upiTransactionId: t.verification?.upiTransactionId || null,
      rejectionReason: t.verification?.rejectionReason || null,
      transactionId: t.verification?.upiTransactionId || t.referenceNumber || t.transactionNumber || null,
      order: t.order
        ? {
            ...t.order,
            customer: cust ? { ...cust, name: customerName } : null,
          }
        : null,
    };
  });

  return {
    transactions: mappedTransactions,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getCustomerPayments(customerId: string, query: QueryPaymentsInput) {
  return getAllPayments({
    ...query,
    customerId,
  });
}

export async function getPaymentById(paymentId: string, userId: string, isAdmin = false) {
  const transaction = await prisma.paymentTransaction.findUnique({
    where: { id: paymentId },
    include: {
      verification: {
        include: {
          verifiedBy: { select: { id: true, firstName: true, lastName: true, role: true } },
        },
      },
      recordedBy: { select: { id: true, firstName: true, lastName: true, role: true } },
      order: {
        include: {
          customer: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
          deliveryAddress: true,
        },
      },
    },
  });

  if (!transaction) {
    throw new AppError('Payment transaction not found', 404);
  }

  if (transaction.order.customerId !== userId && !isAdmin) {
    throw new AppError('Access denied: You do not have permission to view this transaction.', 403);
  }

  return transaction;
}

export async function getOrderPaymentSummary(orderId: string, userId: string, isAdmin = false) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      customer: { select: { id: true, firstName: true, lastName: true, email: true } },
      paymentTransactions: {
        include: {
          verification: true,
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!order) {
    throw new AppError('Order not found', 404);
  }

  if (order.customerId !== userId && !isAdmin) {
    throw new AppError('Access denied: You do not have permission to view this order summary.', 403);
  }

  const pendingAmount = order.paymentTransactions
    .filter((t) => t.status === PaymentVerificationStatus.PENDING_VERIFICATION)
    .reduce((acc, t) => acc.plus(t.amount), new Prisma.Decimal(0));

  const isFullyPaid = order.remainingBalance.lessThanOrEqualTo(0);

  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    orderStatus: order.status,
    totalAmount: order.totalAmount,
    verifiedAmountPaid: order.verifiedAmountPaid,
    pendingAmount,
    remainingBalance: order.remainingBalance,
    isFullyPaid,
    transactions: order.paymentTransactions,
  };
}
