import { Router } from 'express';
import { requireAuth, requireAdmin } from '../../middleware/auth';
import {
  createExpenseHandler,
  getExpensesHandler,
  getExpenseByIdHandler,
  updateExpenseHandler,
  deleteExpenseHandler,
} from './expenses.controller';

const router = Router();

// All expense routes are restricted to Admin
router.use(requireAuth, requireAdmin);

router.post('/', createExpenseHandler);
router.get('/', getExpensesHandler);
router.get('/:id', getExpenseByIdHandler);
router.patch('/:id', updateExpenseHandler);
router.delete('/:id', deleteExpenseHandler);

export default router;
