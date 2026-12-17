import { Router } from 'express';
import {
  handleGetTemplates,
  handleGetTemplateById,
  handleUpdateTemplate,
  handleAddField,
  handleUpdateField,
  handleDeleteField,
} from './templates.controller';
import {
  updateTemplateSchema,
  createFieldSchema,
  updateFieldSchema,
} from './templates.validator';
import { validateBody } from '../../middleware/validate';
import { requireAuth, requireAdmin } from '../../middleware/auth';

const router = Router();

// Public Template Discovery
router.get('/', handleGetTemplates);
router.get('/:id', handleGetTemplateById);

// Admin Template & Field Management
router.patch(
  '/:id',
  requireAuth,
  requireAdmin,
  validateBody(updateTemplateSchema),
  handleUpdateTemplate
);

router.post(
  '/:id/fields',
  requireAuth,
  requireAdmin,
  validateBody(createFieldSchema),
  handleAddField
);

router.patch(
  '/:id/fields/:fieldId',
  requireAuth,
  requireAdmin,
  validateBody(updateFieldSchema),
  handleUpdateField
);

router.delete(
  '/:id/fields/:fieldId',
  requireAuth,
  requireAdmin,
  handleDeleteField
);

export default router;
