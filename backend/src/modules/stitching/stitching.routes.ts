import { Router } from 'express';
import { requireAuth, requireAdmin } from '../../middleware/auth';
import {
  createStitchingTaskHandler,
  updateStitchingTaskHandler,
  getStitchingTasksHandler,
  getOrderStitchingPipelineHandler,
  recordQualityCheckHandler,
  getOrderQualityChecksHandler,
  createAlterationRequestHandler,
  updateAlterationStatusHandler,
  getAlterationsHandler,
} from './stitching.controller';

const router = Router();

// Stitching Tasks (Admin)
router.get('/', requireAuth, requireAdmin, getStitchingTasksHandler);
router.post('/', requireAuth, requireAdmin, createStitchingTaskHandler);
router.post('/tasks', requireAuth, requireAdmin, createStitchingTaskHandler);
router.patch('/tasks/:id', requireAuth, requireAdmin, updateStitchingTaskHandler);
router.get('/tasks', requireAuth, requireAdmin, getStitchingTasksHandler);

// Single order stitching pipeline view (Customer owns or Admin)
router.get('/orders/:orderId/pipeline', requireAuth, getOrderStitchingPipelineHandler);

// Quality Checks (Admin)
router.post('/quality-check', requireAuth, requireAdmin, recordQualityCheckHandler);
router.get('/orders/:orderId/quality-checks', requireAuth, getOrderQualityChecksHandler);

// Alterations
router.post('/alterations', requireAuth, createAlterationRequestHandler);
router.patch('/alterations/:id', requireAuth, requireAdmin, updateAlterationStatusHandler);
router.get('/alterations', requireAuth, getAlterationsHandler);

export default router;
