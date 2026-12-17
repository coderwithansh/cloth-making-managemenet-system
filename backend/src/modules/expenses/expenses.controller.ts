import { Request, Response, NextFunction } from 'express';
import {
  createExpenseSchema,
  updateExpenseSchema,
  queryExpensesSchema,
} from './expenses.validator';
import * as expenseService from './expenses.service';

export async function createExpenseHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = createExpenseSchema.parse(req.body);
    const expense = await expenseService.createExpense(validated, req.user?.id);
    res.status(201).json({
      success: true,
      message: 'Expense recorded successfully',
      data: expense,
    });
  } catch (error) {
    next(error);
  }
}

export async function getExpensesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const query = queryExpensesSchema.parse(req.query);
    const result = await expenseService.getExpenses(query);
    res.status(200).json({
      success: true,
      data: result.expenses,
      totalExpensesAmount: result.totalExpensesAmount,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

export async function getExpenseByIdHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const expense = await expenseService.getExpenseById(req.params.id);
    res.status(200).json({
      success: true,
      data: expense,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateExpenseHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = updateExpenseSchema.parse(req.body);
    const updated = await expenseService.updateExpense(req.params.id, validated, req.user?.id);
    res.status(200).json({
      success: true,
      message: 'Expense updated successfully',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteExpenseHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await expenseService.deleteExpense(req.params.id, req.user?.id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
