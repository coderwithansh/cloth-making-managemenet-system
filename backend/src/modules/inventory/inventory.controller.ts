import { Request, Response, NextFunction } from 'express';
import {
  createSupplierSchema,
  updateSupplierSchema,
  createInventoryItemSchema,
  updateInventoryItemSchema,
  recordPurchaseSchema,
  recordStockMovementSchema,
  queryInventoryItemsSchema,
  queryStockMovementsSchema,
} from './inventory.validator';
import * as inventoryService from './inventory.service';

// -------------------------------------------------------------
// SUPPLIERS CONTROLLERS
// -------------------------------------------------------------
export async function createSupplierHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = createSupplierSchema.parse(req.body);
    const supplier = await inventoryService.createSupplier(validated, req.user?.id);
    res.status(201).json({
      success: true,
      message: 'Supplier created successfully',
      data: supplier,
    });
  } catch (error) {
    next(error);
  }
}

export async function getSuppliersHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const search = req.query.search as string | undefined;
    const suppliers = await inventoryService.getSuppliers(search);
    res.status(200).json({
      success: true,
      data: suppliers,
    });
  } catch (error) {
    next(error);
  }
}

export async function getSupplierByIdHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const supplier = await inventoryService.getSupplierById(req.params.id);
    res.status(200).json({
      success: true,
      data: supplier,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateSupplierHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = updateSupplierSchema.parse(req.body);
    const updated = await inventoryService.updateSupplier(req.params.id, validated, req.user?.id);
    res.status(200).json({
      success: true,
      message: 'Supplier updated successfully',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

// -------------------------------------------------------------
// INVENTORY ITEMS CONTROLLERS
// -------------------------------------------------------------
export async function createInventoryItemHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = createInventoryItemSchema.parse(req.body);
    const item = await inventoryService.createInventoryItem(validated, req.user?.id);
    res.status(201).json({
      success: true,
      message: 'Inventory item created successfully',
      data: item,
    });
  } catch (error) {
    next(error);
  }
}

export async function getInventoryItemsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const query = queryInventoryItemsSchema.parse(req.query);
    const result = await inventoryService.getInventoryItems(query);
    res.status(200).json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

export async function getLowStockItemsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const lowStockItems = await inventoryService.getLowStockItems();
    res.status(200).json({
      success: true,
      data: lowStockItems,
    });
  } catch (error) {
    next(error);
  }
}

export async function getInventoryItemByIdHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const item = await inventoryService.getInventoryItemById(req.params.id);
    res.status(200).json({
      success: true,
      data: item,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateInventoryItemHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = updateInventoryItemSchema.parse(req.body);
    const updated = await inventoryService.updateInventoryItem(req.params.id, validated, req.user?.id);
    res.status(200).json({
      success: true,
      message: 'Inventory item updated successfully',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

// -------------------------------------------------------------
// PURCHASES CONTROLLERS
// -------------------------------------------------------------
export async function recordPurchaseHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = recordPurchaseSchema.parse(req.body);
    const purchase = await inventoryService.recordPurchase(validated, req.user?.id);
    res.status(201).json({
      success: true,
      message: 'Stock purchase recorded successfully',
      data: purchase,
    });
  } catch (error) {
    next(error);
  }
}

// -------------------------------------------------------------
// STOCK MOVEMENTS CONTROLLERS
// -------------------------------------------------------------
export async function recordStockMovementHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = recordStockMovementSchema.parse(req.body);
    const movement = await inventoryService.recordStockMovement(validated, req.user?.id);
    res.status(201).json({
      success: true,
      message: 'Stock movement recorded successfully',
      data: movement,
    });
  } catch (error) {
    next(error);
  }
}

export async function getStockMovementsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const query = queryStockMovementsSchema.parse(req.query);
    const result = await inventoryService.getStockMovements(query);
    res.status(200).json({
      success: true,
      data: result.movements,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}
