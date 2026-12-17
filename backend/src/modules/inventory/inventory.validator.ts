import { z } from 'zod';
import { InventoryCategory, StockMovementType } from '@prisma/client';

export const createSupplierSchema = z.object({
  name: z.string().trim().min(2, 'Supplier name must be at least 2 characters'),
  contactPerson: z.string().trim().optional(),
  phone: z.string().trim().min(7, 'Phone number must be at least 7 characters'),
  email: z.string().trim().email('Invalid email address').optional().or(z.literal('')),
  address: z.string().trim().optional(),
  gstNumber: z.string().trim().max(20).optional(),
});

export const updateSupplierSchema = createSupplierSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const baseInventoryItemSchema = z.object({
  name: z.string().trim().min(2, 'Item name must be at least 2 characters'),
  sku: z
    .string()
    .trim()
    .min(2, 'SKU must be at least 2 characters')
    .toUpperCase()
    .optional(),
  category: z.nativeEnum(InventoryCategory).default(InventoryCategory.FABRIC),
  unitOfMeasure: z.string().trim().min(1).default('meter'),
  stockQuantity: z.coerce.number().min(0, 'Initial stock cannot be negative').default(0),
  minStockLevel: z.coerce.number().min(0, 'Minimum stock level cannot be negative').default(5),
  unitCost: z.coerce.number().min(0, 'Unit cost cannot be negative').default(0),
  supplierId: z.string().uuid('Invalid supplier ID').optional().or(z.literal('')),
});

export const createInventoryItemSchema = z.preprocess(
  (val: any) => {
    if (val && typeof val === 'object') {
      return {
        ...val,
        sku: val.sku && String(val.sku).trim() !== '' ? String(val.sku).trim() : undefined,
        unitOfMeasure: val.unitOfMeasure || val.unit || 'meter',
        stockQuantity:
          val.stockQuantity !== undefined && val.stockQuantity !== ''
            ? val.stockQuantity
            : val.quantityInStock !== undefined && val.quantityInStock !== ''
            ? val.quantityInStock
            : 0,
        minStockLevel:
          val.minStockLevel !== undefined && val.minStockLevel !== ''
            ? val.minStockLevel
            : val.reorderLevel !== undefined && val.reorderLevel !== ''
            ? val.reorderLevel
            : 5,
        unitCost:
          val.unitCost !== undefined && val.unitCost !== ''
            ? val.unitCost
            : val.costPerUnit !== undefined && val.costPerUnit !== ''
            ? val.costPerUnit
            : 0,
      };
    }
    return val;
  },
  baseInventoryItemSchema
);

export const updateInventoryItemSchema = baseInventoryItemSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const purchaseItemInputSchema = z.object({
  inventoryItemId: z.string().uuid('Invalid inventory item ID'),
  quantity: z.coerce.number().positive('Purchase quantity must be greater than 0'),
  unitPrice: z.coerce.number().min(0, 'Unit price cannot be negative'),
});

export const recordPurchaseSchema = z.object({
  supplierId: z.string().uuid('Invalid supplier ID'),
  invoiceNumber: z.string().trim().max(100).optional(),
  purchaseDate: z.coerce.date().optional(),
  notes: z.string().trim().max(500).optional(),
  items: z.array(purchaseItemInputSchema).min(1, 'Purchase must include at least one item'),
});

export const recordStockMovementSchema = z.object({
  inventoryItemId: z.string().uuid('Invalid inventory item ID'),
  orderId: z.string().uuid('Invalid order ID').optional().or(z.literal('')),
  movementType: z.enum([
    StockMovementType.ORDER_USAGE,
    StockMovementType.WASTAGE,
    StockMovementType.ADJUSTMENT,
    StockMovementType.RETURN,
  ], {
    errorMap: () => ({ message: 'Movement type must be ORDER_USAGE, WASTAGE, ADJUSTMENT, or RETURN' }),
  }),
  quantity: z.coerce.number().positive('Movement quantity must be greater than 0'),
  notes: z.string().trim().max(500).optional(),
});

export const queryInventoryItemsSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  category: z.nativeEnum(InventoryCategory).optional(),
  supplierId: z.string().uuid().optional(),
  lowStockOnly: z
    .preprocess((val) => val === 'true' || val === true, z.boolean())
    .optional(),
  search: z.string().trim().optional(),
  sortBy: z.enum(['name', 'sku', 'stockQuantity', 'unitCost', 'createdAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const queryStockMovementsSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  inventoryItemId: z.string().uuid().optional(),
  orderId: z.string().uuid().optional(),
  movementType: z.nativeEnum(StockMovementType).optional(),
  sortBy: z.enum(['createdAt', 'quantity']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type CreateSupplierInput = z.infer<typeof createSupplierSchema>;
export type UpdateSupplierInput = z.infer<typeof updateSupplierSchema>;
export type CreateInventoryItemInput = z.infer<typeof createInventoryItemSchema>;
export type UpdateInventoryItemInput = z.infer<typeof updateInventoryItemSchema>;
export type RecordPurchaseInput = z.infer<typeof recordPurchaseSchema>;
export type RecordStockMovementInput = z.infer<typeof recordStockMovementSchema>;
export type QueryInventoryItemsInput = z.infer<typeof queryInventoryItemsSchema>;
export type QueryStockMovementsInput = z.infer<typeof queryStockMovementsSchema>;
