import { Router } from 'express';
import {
  handleGetTemplate,
  handlePreviewImport,
  handleCommitImport,
  handleGetImportHistory,
  handleGetImportErrors,
} from './catalog-import.controller';
import { requireAuth, requireAdmin } from '../../middleware/auth';
import { uploadLimiter } from '../../middleware/rateLimiter';
import { uploadSpreadsheet } from '../../utils/fileUpload';

const router = Router();

// 1. Download sample CSV or XLSX templates
router.get('/template/:format', handleGetTemplate);

// 2. Upload and preview spreadsheet (dry-run validation)
router.post(
  '/preview',
  requireAuth,
  requireAdmin,
  uploadLimiter,
  uploadSpreadsheet.single('file'),
  handlePreviewImport
);

// 3. Commit validated records (all-or-nothing or partial mode)
router.post('/commit', requireAuth, requireAdmin, handleCommitImport);

// 4. Import history & error reports
router.get('/history', requireAuth, requireAdmin, handleGetImportHistory);
router.get('/:id/errors', requireAuth, requireAdmin, handleGetImportErrors);

export default router;
