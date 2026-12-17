import { z } from 'zod';
import { ExpenseCategory } from '@prisma/client';

export const createExpenseSchema = z.object({
  category: z.nativeEnum(ExpenseCategory, {
    errorMap: () => ({ message: 'Invalid expense category' }),
  }),
  amount: z.coerce.number().positive('Expense amount must be greater than 0'),
  description: z.string().trim().min(3, 'Expense description must be at least 3 characters'),
  expenseDate: z.coerce.date().optional(),
  supplierId: z.string().uuid('Invalid supplier ID').optional().or(z.literal('')),
  purchaseId: z.string().uuid('Invalid purchase ID').optional().or(z.literal('')),
  receiptUrl: z.string().trim().optional(),
});

export const updateExpenseSchema = createExpenseSchema.partial();

export const queryExpensesSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  category: z.nativeEnum(ExpenseCategory).optional(),
  supplierId: z.string().uuid().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  search: z.string().trim().optional(),
  sortBy: z.enum(['expenseDate', 'amount', 'createdAt']).default('expenseDate'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>;
export type QueryExpensesInput = z.infer<typeof queryExpensesSchema>;
