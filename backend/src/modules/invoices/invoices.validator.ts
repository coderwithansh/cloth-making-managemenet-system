import { z } from 'zod';

export const generateInvoiceSchema = z.object({
  orderId: z.string().uuid('Invalid order ID'),
});

export const queryInvoicesSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().trim().optional(),
  sortBy: z.enum(['invoiceDate', 'totalAmount', 'createdAt']).default('invoiceDate'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type GenerateInvoiceInput = z.infer<typeof generateInvoiceSchema>;
export type QueryInvoicesInput = z.infer<typeof queryInvoicesSchema>;
