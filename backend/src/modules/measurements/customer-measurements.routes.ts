import { Router } from 'express';
import {
  handleCreateCustomerMeasurement,
  handleGetMyMeasurements,
  handleGetCustomerMeasurementById,
  handleUpdateCustomerMeasurement,
  handleDeleteCustomerMeasurement,
} from './customer-measurements.controller';
import {
  saveMeasurementSchema,
  updateMeasurementSchema,
} from './customer-measurements.validator';
import { validateBody } from '../../middleware/validate';
import { requireAuth } from '../../middleware/auth';

const router = Router();

router.post(
  '/',
  requireAuth,
  validateBody(saveMeasurementSchema),
  handleCreateCustomerMeasurement
);

router.get('/', requireAuth, handleGetMyMeasurements);
router.get('/my', requireAuth, handleGetMyMeasurements);
router.get('/:id', requireAuth, handleGetCustomerMeasurementById);
router.patch(
  '/:id',
  requireAuth,
  validateBody(updateMeasurementSchema),
  handleUpdateCustomerMeasurement
);
router.patch('/:id/deactivate', requireAuth, handleDeleteCustomerMeasurement);
router.delete('/:id', requireAuth, handleDeleteCustomerMeasurement);

export default router;
