import { z } from 'zod';
import { PaymentMethod, PaymentTransactionType, PaymentVerificationStatus, VerificationDecision } from '@prisma/client';

export const submitUpiPaymentSchema = z.object({
  orderId: z.string().uuid({ message: 'A valid orderId is required' }),
  amount: z.coerce
    .number({ invalid_type_error: 'Amount must be a number' })
    .positive({ message: 'Payment amount must be greater than 0' })
    .max(1000000, { message: 'Payment amount cannot exceed ₹10,00,000' }),
  upiTransactionId: z.string().trim().min(4, { message: 'UPI transaction reference ID must be at least 4 characters' }).optional(),
  referenceNumber: z.string().trim().optional(),
  screenshotUrl: z.string().trim().optional(),
  notes: z.string().trim().max(500, { message: 'Notes cannot exceed 500 characters' }).optional(),
});

export const verifyPaymentSchema = z
  .object({
    decision: z.enum([VerificationDecision.APPROVED, VerificationDecision.REJECTED], {
      errorMap: () => ({ message: 'Decision must be either APPROVED or REJECTED' }),
    }),
    rejectionReason: z.string().trim().optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.decision === VerificationDecision.REJECTED) {
      if (!data.rejectionReason || data.rejectionReason.trim().length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'A rejection reason of at least 3 characters is required when rejecting a payment',
          path: ['rejectionReason'],
        });
      }
    }
  });

export const recordCashPaymentSchema = z.object({
  orderId: z.string().uuid({ message: 'A valid orderId is required' }),
  amount: z.coerce
    .number({ invalid_type_error: 'Amount must be a number' })
    .positive({ message: 'Cash amount must be greater than 0' })
    .max(1000000, { message: 'Cash amount cannot exceed ₹10,00,000' }),
  receiptNumber: z.string().trim().optional(),
  referenceNumber: z.string().trim().optional(),
  notes: z.string().trim().max(500, { message: 'Notes cannot exceed 500 characters' }).optional(),
});

export const createPaymentAdjustmentSchema = z.object({
  orderId: z.string().uuid({ message: 'A valid orderId is required' }),
  type: z.enum([PaymentTransactionType.REFUND, PaymentTransactionType.ADJUSTMENT], {
    errorMap: () => ({ message: 'Type must be either REFUND or ADJUSTMENT' }),
  }),
  amount: z.coerce
    .number({ invalid_type_error: 'Amount must be a number' })
    .positive({ message: 'Adjustment amount must be greater than 0' }),
  reason: z.string().trim().min(3, { message: 'A reason for adjustment of at least 3 characters is required' }),
  originalTransactionId: z.string().uuid().optional(),
  notes: z.string().trim().max(500).optional(),
});

export const updateUpiConfigSchema = z.object({
  upiId: z
    .string()
    .trim()
    .min(3, { message: 'UPI ID must be at least 3 characters' })
    .regex(/^[\w.-]+@[\w.-]+$/, { message: 'Invalid UPI ID format (e.g. tailor@upi)' }),
  payeeName: z.string().trim().min(2, { message: 'Payee name must be at least 2 characters' }),
  qrCodeImageUrl: z.string().trim().optional(),
  accountNotes: z.string().trim().max(500).optional(),
});

export const queryPaymentsSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z
    .preprocess((val) => {
      if (typeof val === 'string') {
        const s = val.trim().toUpperCase();
        if (s === 'UNDER_REVIEW') return PaymentVerificationStatus.PENDING_VERIFICATION;
        if (s === 'APPROVED') return PaymentVerificationStatus.VERIFIED;
        return s === '' ? undefined : s;
      }
      return val;
    }, z.nativeEnum(PaymentVerificationStatus).optional())
    .optional(),
  paymentMethod: z.nativeEnum(PaymentMethod).optional(),
  type: z.nativeEnum(PaymentTransactionType).optional(),
  orderId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  search: z.string().trim().optional(),
  sortBy: z.enum(['createdAt', 'amount', 'updatedAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type SubmitUpiPaymentInput = z.infer<typeof submitUpiPaymentSchema>;
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
export type RecordCashPaymentInput = z.infer<typeof recordCashPaymentSchema>;
export type CreatePaymentAdjustmentInput = z.infer<typeof createPaymentAdjustmentSchema>;
export type UpdateUpiConfigInput = z.infer<typeof updateUpiConfigSchema>;
export type QueryPaymentsInput = z.infer<typeof queryPaymentsSchema>;
