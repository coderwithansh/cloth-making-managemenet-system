import { Router } from 'express';
import {
  handleRegister,
  handleLogin,
  handleGetProfile,
  handleUpdateProfile,
  handleChangePassword,
  handleLogout,
  handleGetCustomers,
} from './auth.controller';
import {
  registerSchema,
  loginSchema,
  changePasswordSchema,
  updateProfileSchema,
} from './auth.validator';
import { validateBody } from '../../middleware/validate';
import { requireAuth, requireAdmin } from '../../middleware/auth';
import { authLimiter, loginLimiter } from '../../middleware/rateLimiter';

const router = Router();

// Public Authentication Endpoints
router.post('/register', authLimiter, validateBody(registerSchema), handleRegister);
router.post('/login', loginLimiter, validateBody(loginSchema), handleLogin);
router.post('/logout', handleLogout);

// Authenticated User Endpoints
router.get('/me', requireAuth, handleGetProfile);
router.patch('/profile', requireAuth, validateBody(updateProfileSchema), handleUpdateProfile);
router.post(
  '/change-password',
  requireAuth,
  loginLimiter,
  validateBody(changePasswordSchema),
  handleChangePassword
);

// Admin-Only Verification Endpoint
router.get('/customers', requireAuth, requireAdmin, handleGetCustomers);
router.get('/admin-check', requireAuth, requireAdmin, (req, res) => {
  res.json({
    success: true,
    message: 'Welcome Admin: Administrative access verified',
    data: { user: req.user },
  });
});

export default router;
