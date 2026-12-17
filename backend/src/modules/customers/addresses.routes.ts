import { Router } from 'express';
import {
  handleGetAddresses,
  handleGetAddressById,
  handleCreateAddress,
  handleUpdateAddress,
  handleDeleteAddress,
} from './addresses.controller';
import { createAddressSchema, updateAddressSchema } from './addresses.validator';
import { validateBody } from '../../middleware/validate';
import { requireAuth } from '../../middleware/auth';

const router = Router();

router.get('/', requireAuth, handleGetAddresses);
router.get('/:id', requireAuth, handleGetAddressById);
router.post('/', requireAuth, validateBody(createAddressSchema), handleCreateAddress);
router.patch('/:id', requireAuth, validateBody(updateAddressSchema), handleUpdateAddress);
router.delete('/:id', requireAuth, handleDeleteAddress);

export default router;
