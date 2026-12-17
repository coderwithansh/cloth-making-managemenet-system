import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { Prisma } from '@prisma/client';
import {
  CreateExpenseInput,
  UpdateExpenseInput,
  QueryExpensesInput,
} from './expenses.validator';

function generateExpenseNumber(): string {
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(1000 + Math.random() * 9000);
  return `EXP-${timestamp}-${random}`;
}

export async function createExpense(input: CreateExpenseInput, recordedById?: string) {
  const expenseNumber = generateExpenseNumber();
  const expenseAmount = new Prisma.Decimal(input.amount);

  if (input.supplierId && input.supplierId.trim() !== '') {
    const supplier = await prisma.supplier.findUnique({ where: { id: input.supplierId } });
    if (!supplier) {
      throw new AppError('Supplier not found', 404);
    }
  }

  if (input.purchaseId && input.purchaseId.trim() !== '') {
    const purchase = await prisma.purchase.findUnique({ where: { id: input.purchaseId } });
    if (!purchase) {
      throw new AppError('Purchase record not found', 404);
    }
  }

  const expense = await prisma.expense.create({
    data: {
      expenseNumber,
      category: input.category,
      amount: expenseAmount,
      expenseDate: input.expenseDate || new Date(),
      description: input.description.trim(),
      supplierId: input.supplierId && input.supplierId.trim() !== '' ? input.supplierId : null,
      purchaseId: input.purchaseId && input.purchaseId.trim() !== '' ? input.purchaseId : null,
      receiptUrl: input.receiptUrl?.trim() || null,
      recordedById: recordedById || null,
    },
    include: {
      supplier: { select: { id: true, name: true, phone: true } },
      purchase: { select: { id: true, purchaseNumber: true, totalAmount: true } },
      recordedBy: { select: { id: true, firstName: true, lastName: true } },
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: recordedById || null,
      action: 'EXPENSE_RECORDED',
      targetType: 'Expense',
      targetId: expense.id,
      metadata: {
        expenseNumber,
        category: expense.category,
        amount: expenseAmount.toNumber(),
      },
    },
  });

  return expense;
}

export async function updateExpense(
  id: string,
  input: UpdateExpenseInput,
  actorId?: string
) {
  const existing = await prisma.expense.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Expense not found', 404);
  }

  const updated = await prisma.expense.update({
    where: { id },
    data: {
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.amount !== undefined ? { amount: new Prisma.Decimal(input.amount) } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      ...(input.expenseDate !== undefined ? { expenseDate: input.expenseDate } : {}),
      ...(input.supplierId !== undefined
        ? { supplierId: input.supplierId && input.supplierId.trim() !== '' ? input.supplierId : null }
        : {}),
      ...(input.purchaseId !== undefined
        ? { purchaseId: input.purchaseId && input.purchaseId.trim() !== '' ? input.purchaseId : null }
        : {}),
      ...(input.receiptUrl !== undefined ? { receiptUrl: input.receiptUrl.trim() || null } : {}),
    },
    include: {
      supplier: { select: { id: true, name: true } },
      purchase: { select: { id: true, purchaseNumber: true } },
    },
  });

  return updated;
}

export async function deleteExpense(id: string, actorId?: string) {
  const existing = await prisma.expense.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Expense not found', 404);
  }

  await prisma.expense.delete({ where: { id } });

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'EXPENSE_DELETED',
      targetType: 'Expense',
      targetId: id,
      metadata: {
        expenseNumber: existing.expenseNumber,
        amount: Number(existing.amount),
        category: existing.category,
      },
    },
  });

  return { success: true, message: 'Expense deleted successfully' };
}

export async function getExpenses(query: QueryExpensesInput) {
  const {
    page = 1,
    limit = 20,
    category,
    supplierId,
    startDate,
    endDate,
    search,
    sortBy = 'expenseDate',
    sortOrder = 'desc',
  } = query;

  const skip = (page - 1) * limit;

  const where: Prisma.ExpenseWhereInput = {
    ...(category ? { category } : {}),
    ...(supplierId ? { supplierId } : {}),
    ...(startDate || endDate
      ? {
          expenseDate: {
            ...(startDate ? { gte: startDate } : {}),
            ...(endDate ? { lte: endDate } : {}),
          },
        }
      : {}),
    ...(search && search.trim() !== ''
      ? {
          OR: [
            { expenseNumber: { contains: search.trim(), mode: 'insensitive' } },
            { description: { contains: search.trim(), mode: 'insensitive' } },
            { supplier: { name: { contains: search.trim(), mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const [total, expenses, aggregate] = await Promise.all([
    prisma.expense.count({ where }),
    prisma.expense.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        supplier: { select: { id: true, name: true, phone: true } },
        purchase: { select: { id: true, purchaseNumber: true } },
        recordedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    }),
    prisma.expense.aggregate({
      where,
      _sum: { amount: true },
    }),
  ]);

  return {
    expenses,
    totalExpensesAmount: aggregate._sum.amount || new Prisma.Decimal(0),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getExpenseById(id: string) {
  const expense = await prisma.expense.findUnique({
    where: { id },
    include: {
      supplier: true,
      purchase: true,
      recordedBy: { select: { id: true, firstName: true, lastName: true, role: true } },
    },
  });

  if (!expense) {
    throw new AppError('Expense not found', 404);
  }

  return expense;
}
