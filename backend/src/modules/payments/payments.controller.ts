import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import {
  submitUpiPaymentSchema,
  verifyPaymentSchema,
  recordCashPaymentSchema,
  createPaymentAdjustmentSchema,
  updateUpiConfigSchema,
  queryPaymentsSchema,
} from './payments.validator';
import * as paymentService from './payments.service';

/**
 * GET /api/v1/payments/upi-config
 * Retrieves shop UPI details and QR code URI.
 */
export async function getUpiConfigHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const config = paymentService.getUpiConfig();
    res.status(200).json({
      success: true,
      data: config,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/v1/payments/upi-config
 * Updates shop UPI configuration (Admin only).
 */
export async function updateUpiConfigHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = updateUpiConfigSchema.parse(req.body);
    const updated = await paymentService.updateUpiConfig(validated, req.user?.id);
    res.status(200).json({
      success: true,
      message: 'UPI configuration updated successfully',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/payments/submit
 * Customer submits manual UPI payment with optional screenshot.
 */
export async function submitUpiPaymentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    if (req.body.transactionId && !req.body.upiTransactionId) {
      req.body.upiTransactionId = req.body.transactionId;
    }
    const validated = submitUpiPaymentSchema.parse(req.body);
    const isAdmin = req.user?.role === Role.ADMIN;
    const customerId = req.user!.id;

    const transaction = await paymentService.submitUpiPayment(
      customerId,
      validated,
      req.file,
      isAdmin
    );

    res.status(201).json({
      success: true,
      message: 'UPI payment submitted successfully. Pending admin verification.',
      data: transaction,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/payments/:id/verify
 * Admin approves or rejects a submitted payment.
 */
export async function verifyPaymentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const transactionId = req.params.id;
    const validated = verifyPaymentSchema.parse(req.body);
    const adminId = req.user!.id;

    const result = await paymentService.verifyPayment(transactionId, adminId, validated);

    res.status(200).json({
      success: true,
      message: `Payment ${validated.decision === 'APPROVED' ? 'approved and balance updated' : 'rejected'} successfully`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/payments/cash
 * Admin records immediate counter cash receipt.
 */
export async function recordCashPaymentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = recordCashPaymentSchema.parse(req.body);
    const adminId = req.user!.id;

    const result = await paymentService.recordCashPayment(adminId, validated);

    res.status(201).json({
      success: true,
      message: 'Cash payment recorded and order balance updated successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/payments/adjustments
 * Admin records a financial adjustment or refund.
 */
export async function createAdjustmentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = createPaymentAdjustmentSchema.parse(req.body);
    const adminId = req.user!.id;

    const result = await paymentService.createPaymentAdjustment(adminId, validated);

    res.status(201).json({
      success: true,
      message: `${validated.type} recorded and balances recalculated successfully`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/payments
 * Admin lists all payment transactions with filters and search.
 */
export async function getAllPaymentsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const query = queryPaymentsSchema.parse(req.query);
    const result = await paymentService.getAllPayments(query);

    res.status(200).json({
      success: true,
      data: result.transactions,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/payments/my-payments
 * Customer retrieves their submitted payments across their orders.
 */
export async function getMyPaymentsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const query = queryPaymentsSchema.parse(req.query);
    const customerId = req.user!.id;
    const result = await paymentService.getCustomerPayments(customerId, query);

    res.status(200).json({
      success: true,
      data: result.transactions,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/payments/:id
 * Retrieves single transaction details with ownership check.
 */
export async function getPaymentByIdHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const paymentId = req.params.id;
    const userId = req.user!.id;
    const isAdmin = req.user?.role === Role.ADMIN;

    const transaction = await paymentService.getPaymentById(paymentId, userId, isAdmin);

    res.status(200).json({
      success: true,
      data: transaction,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/payments/orders/:orderId/summary
 * Retrieves order payment summary and remaining balance.
 */
export async function getOrderPaymentSummaryHandler(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const orderId = req.params.orderId;
    const userId = req.user!.id;
    const isAdmin = req.user?.role === Role.ADMIN;

    const summary = await paymentService.getOrderPaymentSummary(orderId, userId, isAdmin);

    res.status(200).json({
      success: true,
      data: summary,
    });
  } catch (error) {
    next(error);
  }
}
