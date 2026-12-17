import { Router } from 'express';
import {
  handleGetDesigns,
  handleGetDesignById,
  handleCreateDesign,
  handleUpdateDesign,
  handleDeleteDesign,
  handleAddImages,
  handleDeleteImage,
  handleSetPrimaryImage,
} from './designs.controller';
import { requireAuth, requireAdmin } from '../../middleware/auth';
import { uploadLimiter } from '../../middleware/rateLimiter';
import { uploadDesignImages } from '../../utils/fileUpload';

const router = Router();

// Public Catalog Discovery
router.get('/', handleGetDesigns);
router.get('/:id', handleGetDesignById);

// Admin Design Management
router.post(
  '/',
  requireAuth,
  requireAdmin,
  uploadLimiter,
  uploadDesignImages.array('images', 10),
  handleCreateDesign
);

router.patch('/:id', requireAuth, requireAdmin, handleUpdateDesign);
router.delete('/:id', requireAuth, requireAdmin, handleDeleteDesign);

// Media Gallery Operations
router.post(
  '/:id/images',
  requireAuth,
  requireAdmin,
  uploadLimiter,
  uploadDesignImages.array('images', 10),
  handleAddImages
);

router.delete('/:id/images/:imageId', requireAuth, requireAdmin, handleDeleteImage);
router.patch(
  '/:id/images/:imageId/primary',
  requireAuth,
  requireAdmin,
  handleSetPrimaryImage
);

export default router;
