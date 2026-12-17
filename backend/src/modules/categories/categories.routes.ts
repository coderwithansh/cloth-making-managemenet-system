import { Router } from 'express';
import {
  handleGetCategories,
  handleGetCategoryById,
  handleCreateCategory,
  handleUpdateCategory,
  handleDeleteCategory,
  handleCreateSubcategory,
  handleUpdateSubcategory,
  handleDeleteSubcategory,
} from './categories.controller';
import {
  createCategorySchema,
  updateCategorySchema,
  createSubcategorySchema,
  updateSubcategorySchema,
} from './categories.validator';
import { validateBody } from '../../middleware/validate';
import { requireAuth, requireAdmin } from '../../middleware/auth';

const router = Router();

// Public Category Discovery
router.get('/', handleGetCategories);
router.get('/:id', handleGetCategoryById);

// Admin Category Management
router.post(
  '/',
  requireAuth,
  requireAdmin,
  validateBody(createCategorySchema),
  handleCreateCategory
);
router.patch(
  '/:id',
  requireAuth,
  requireAdmin,
  validateBody(updateCategorySchema),
  handleUpdateCategory
);
router.delete('/:id', requireAuth, requireAdmin, handleDeleteCategory);

// Admin Subcategory Management
router.post(
  '/:id/subcategories',
  requireAuth,
  requireAdmin,
  validateBody(createSubcategorySchema),
  handleCreateSubcategory
);
router.patch(
  '/:id/subcategories/:subId',
  requireAuth,
  requireAdmin,
  validateBody(updateSubcategorySchema),
  handleUpdateSubcategory
);
router.delete(
  '/:id/subcategories/:subId',
  requireAuth,
  requireAdmin,
  handleDeleteSubcategory
);

export default router;
