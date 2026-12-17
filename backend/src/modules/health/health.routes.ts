import { Router } from 'express';
import { getHealthStatus, getReadinessStatus } from './health.controller';

const router = Router();

// Liveness probe
router.get('/health', getHealthStatus);

// Readiness probe (verifies database connectivity)
router.get('/ready', getReadinessStatus);

export default router;
