import { Router } from 'express';
import { requireAuth, requireAdmin } from '../../middleware/auth';
import {
  generateInvoiceHandler,
  getInvoiceByOrderIdHandler,
  downloadInvoicePdfHandler,
  downloadInvoicePdfByIdHandler,
  listInvoicesHandler,
} from './invoices.controller';

const router = Router();

// Generate / Refresh invoice (Admin or Owner)
router.post('/generate', requireAuth, generateInvoiceHandler);

// Admin query all invoices
router.get('/', requireAuth, requireAdmin, listInvoicesHandler);

// View invoice details by order ID (Customer who owns order or Admin)
router.get('/order/:orderId', requireAuth, getInvoiceByOrderIdHandler);

// Download PDF invoice by order ID (Customer who owns order or Admin)
router.get('/order/:orderId/pdf', requireAuth, downloadInvoicePdfHandler);

// Download PDF invoice by invoice ID (Customer who owns order or Admin)
router.get('/:id/pdf', requireAuth, downloadInvoicePdfByIdHandler);

export default router;
