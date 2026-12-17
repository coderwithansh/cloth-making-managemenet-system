import { Router } from 'express';
import { requireAuth, requireAdmin } from '../../middleware/auth';
import {
  createSupplierHandler,
  getSuppliersHandler,
  getSupplierByIdHandler,
  updateSupplierHandler,
  createInventoryItemHandler,
  getInventoryItemsHandler,
  getLowStockItemsHandler,
  getInventoryItemByIdHandler,
  updateInventoryItemHandler,
  recordPurchaseHandler,
  recordStockMovementHandler,
  getStockMovementsHandler,
} from './inventory.controller';

const router = Router();

// All inventory management routes are Admin protected
router.use(requireAuth, requireAdmin);

// Suppliers
router.post('/suppliers', createSupplierHandler);
router.get('/suppliers', getSuppliersHandler);
router.get('/suppliers/:id', getSupplierByIdHandler);
router.patch('/suppliers/:id', updateSupplierHandler);

// Low-stock items route (must be before :id to prevent collision)
router.get('/items/low-stock', getLowStockItemsHandler);

// Inventory items
router.post('/', createInventoryItemHandler);
router.get('/', getInventoryItemsHandler);
router.post('/items', createInventoryItemHandler);
router.get('/items', getInventoryItemsHandler);
router.get('/items/:id', getInventoryItemByIdHandler);
router.patch('/items/:id', updateInventoryItemHandler);

// Purchases
router.post('/purchases', recordPurchaseHandler);

// Stock Movements
router.post('/movements', recordStockMovementHandler);
router.get('/movements', getStockMovementsHandler);

export default router;
