import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import {
  InventoryCategory,
  StockMovementType,
  Prisma,
  NotificationType,
} from '@prisma/client';
import {
  CreateSupplierInput,
  UpdateSupplierInput,
  CreateInventoryItemInput,
  UpdateInventoryItemInput,
  RecordPurchaseInput,
  RecordStockMovementInput,
  QueryInventoryItemsInput,
  QueryStockMovementsInput,
} from './inventory.validator';

// -------------------------------------------------------------
// HELPER GENERATORS
// -------------------------------------------------------------
function generatePurchaseNumber(): string {
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(1000 + Math.random() * 9000);
  return `PUR-${timestamp}-${random}`;
}

// -------------------------------------------------------------
// 1. SUPPLIERS
// -------------------------------------------------------------
export async function createSupplier(input: CreateSupplierInput, actorId?: string) {
  const supplier = await prisma.supplier.create({
    data: {
      name: input.name.trim(),
      contactPerson: input.contactPerson?.trim() || null,
      phone: input.phone.trim(),
      email: input.email?.trim() || null,
      address: input.address?.trim() || null,
      gstNumber: input.gstNumber?.trim() || null,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'SUPPLIER_CREATED',
      targetType: 'Supplier',
      targetId: supplier.id,
      metadata: { name: supplier.name, phone: supplier.phone },
    },
  });

  return supplier;
}

export async function getSuppliers(search?: string) {
  const where: Prisma.SupplierWhereInput = {
    isActive: true,
    ...(search && search.trim() !== ''
      ? {
          OR: [
            { name: { contains: search.trim(), mode: 'insensitive' } },
            { contactPerson: { contains: search.trim(), mode: 'insensitive' } },
            { phone: { contains: search.trim(), mode: 'insensitive' } },
            { email: { contains: search.trim(), mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  return prisma.supplier.findMany({
    where,
    orderBy: { name: 'asc' },
    include: {
      _count: {
        select: { inventoryItems: true, purchases: true },
      },
    },
  });
}

export async function getSupplierById(id: string) {
  const supplier = await prisma.supplier.findUnique({
    where: { id },
    include: {
      inventoryItems: { where: { isActive: true } },
      purchases: { orderBy: { purchaseDate: 'desc' }, take: 10 },
    },
  });

  if (!supplier) {
    throw new AppError('Supplier not found', 404);
  }

  return supplier;
}

export async function updateSupplier(id: string, input: UpdateSupplierInput, actorId?: string) {
  const existing = await prisma.supplier.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Supplier not found', 404);
  }

  const updated = await prisma.supplier.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.contactPerson !== undefined ? { contactPerson: input.contactPerson?.trim() || null } : {}),
      ...(input.phone !== undefined ? { phone: input.phone.trim() } : {}),
      ...(input.email !== undefined ? { email: input.email?.trim() || null } : {}),
      ...(input.address !== undefined ? { address: input.address?.trim() || null } : {}),
      ...(input.gstNumber !== undefined ? { gstNumber: input.gstNumber?.trim() || null } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });

  return updated;
}

// -------------------------------------------------------------
// 2. INVENTORY ITEMS
// -------------------------------------------------------------
export async function createInventoryItem(input: CreateInventoryItemInput, actorId?: string) {
  const sku = input.sku && input.sku.trim() !== ''
    ? input.sku.trim().toUpperCase()
    : `INV-${Date.now().toString().slice(-6)}`;
  const existingSku = await prisma.inventoryItem.findUnique({ where: { sku } });
  if (existingSku) {
    throw new AppError(`An inventory item with SKU "${sku}" already exists.`, 409);
  }

  const item = await prisma.inventoryItem.create({
    data: {
      name: input.name.trim(),
      sku,
      category: input.category,
      unitOfMeasure: input.unitOfMeasure.trim().toLowerCase(),
      stockQuantity: new Prisma.Decimal(input.stockQuantity),
      minStockLevel: new Prisma.Decimal(input.minStockLevel),
      unitCost: new Prisma.Decimal(input.unitCost),
      supplierId: input.supplierId && input.supplierId.trim() !== '' ? input.supplierId : null,
    },
    include: {
      supplier: { select: { id: true, name: true, phone: true } },
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'INVENTORY_ITEM_CREATED',
      targetType: 'InventoryItem',
      targetId: item.id,
      metadata: { name: item.name, sku: item.sku, initialStock: input.stockQuantity },
    },
  });

  return item;
}

export async function getInventoryItems(query: QueryInventoryItemsInput) {
  const {
    page = 1,
    limit = 20,
    category,
    supplierId,
    lowStockOnly,
    search,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = query;

  const skip = (page - 1) * limit;

  const where: Prisma.InventoryItemWhereInput = {
    isActive: true,
    ...(category ? { category } : {}),
    ...(supplierId ? { supplierId } : {}),
    ...(search && search.trim() !== ''
      ? {
          OR: [
            { name: { contains: search.trim(), mode: 'insensitive' } },
            { sku: { contains: search.trim(), mode: 'insensitive' } },
            { supplier: { name: { contains: search.trim(), mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const [total, items] = await Promise.all([
    prisma.inventoryItem.count({ where }),
    prisma.inventoryItem.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        supplier: { select: { id: true, name: true, phone: true } },
      },
    }),
  ]);

  // If lowStockOnly requested, filter where stockQuantity <= minStockLevel
  const filteredItems = lowStockOnly
    ? items.filter((item) => item.stockQuantity.lessThanOrEqualTo(item.minStockLevel))
    : items;

  const mappedItems = filteredItems.map((item) => ({
    ...item,
    quantityInStock: item.stockQuantity,
    unit: item.unitOfMeasure,
    reorderLevel: item.minStockLevel,
    costPerUnit: item.unitCost,
  }));

  return {
    items: mappedItems,
    pagination: {
      total: lowStockOnly ? filteredItems.length : total,
      page,
      limit,
      totalPages: Math.ceil((lowStockOnly ? filteredItems.length : total) / limit),
    },
  };
}

export async function getLowStockItems() {
  const items = await prisma.inventoryItem.findMany({
    where: { isActive: true },
    include: {
      supplier: { select: { id: true, name: true, phone: true } },
    },
    orderBy: { stockQuantity: 'asc' },
  });

  return items.filter((item) => item.stockQuantity.lessThanOrEqualTo(item.minStockLevel));
}

export async function getInventoryItemById(id: string) {
  const item = await prisma.inventoryItem.findUnique({
    where: { id },
    include: {
      supplier: true,
      stockMovements: {
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: {
          createdBy: { select: { id: true, firstName: true, lastName: true } },
          order: { select: { id: true, orderNumber: true } },
        },
      },
    },
  });

  if (!item) {
    throw new AppError('Inventory item not found', 404);
  }

  return item;
}

export async function updateInventoryItem(
  id: string,
  input: UpdateInventoryItemInput,
  actorId?: string
) {
  const existing = await prisma.inventoryItem.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Inventory item not found', 404);
  }

  if (input.sku && input.sku.trim().toUpperCase() !== existing.sku) {
    const duplicate = await prisma.inventoryItem.findUnique({
      where: { sku: input.sku.trim().toUpperCase() },
    });
    if (duplicate) {
      throw new AppError(`SKU "${input.sku.toUpperCase()}" is already assigned to another item.`, 409);
    }
  }

  const updated = await prisma.inventoryItem.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.sku !== undefined ? { sku: input.sku.trim().toUpperCase() } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.unitOfMeasure !== undefined ? { unitOfMeasure: input.unitOfMeasure.trim().toLowerCase() } : {}),
      ...(input.minStockLevel !== undefined ? { minStockLevel: new Prisma.Decimal(input.minStockLevel) } : {}),
      ...(input.unitCost !== undefined ? { unitCost: new Prisma.Decimal(input.unitCost) } : {}),
      ...(input.supplierId !== undefined
        ? { supplierId: input.supplierId && input.supplierId.trim() !== '' ? input.supplierId : null }
        : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
    include: {
      supplier: { select: { id: true, name: true, phone: true } },
    },
  });

  return updated;
}

// -------------------------------------------------------------
// 3. PURCHASES & INWARD MOVEMENTS
// -------------------------------------------------------------
export async function recordPurchase(input: RecordPurchaseInput, actorId?: string) {
  const supplier = await prisma.supplier.findUnique({ where: { id: input.supplierId } });
  if (!supplier) {
    throw new AppError('Supplier not found', 404);
  }

  // Validate all items exist
  let purchaseTotal = new Prisma.Decimal(0);
  const resolvedItems: {
    inventoryItemId: string;
    quantity: Prisma.Decimal;
    unitPrice: Prisma.Decimal;
    totalPrice: Prisma.Decimal;
  }[] = [];

  for (const item of input.items) {
    const invItem = await prisma.inventoryItem.findUnique({ where: { id: item.inventoryItemId } });
    if (!invItem) {
      throw new AppError(`Inventory item with ID "${item.inventoryItemId}" was not found.`, 404);
    }

    const qty = new Prisma.Decimal(item.quantity);
    const unitPrice = new Prisma.Decimal(item.unitPrice);
    const lineTotal = qty.times(unitPrice);
    purchaseTotal = purchaseTotal.plus(lineTotal);

    resolvedItems.push({
      inventoryItemId: item.inventoryItemId,
      quantity: qty,
      unitPrice,
      totalPrice: lineTotal,
    });
  }

  const purchaseNumber = generatePurchaseNumber();

  const purchase = await prisma.$transaction(async (tx) => {
    // 1. Create Purchase record
    const createdPurchase = await tx.purchase.create({
      data: {
        purchaseNumber,
        supplierId: input.supplierId,
        invoiceNumber: input.invoiceNumber?.trim() || null,
        purchaseDate: input.purchaseDate || new Date(),
        totalAmount: purchaseTotal,
        notes: input.notes?.trim() || null,
        items: {
          create: resolvedItems,
        },
      },
      include: {
        supplier: true,
        items: {
          include: {
            inventoryItem: { select: { id: true, name: true, sku: true, unitOfMeasure: true } },
          },
        },
      },
    });

    // 2. Increment stock quantity and record inward stock movement for each item
    for (const item of resolvedItems) {
      await tx.inventoryItem.update({
        where: { id: item.inventoryItemId },
        data: {
          stockQuantity: { increment: item.quantity },
          unitCost: item.unitPrice, // update latest unit purchase cost
        },
      });

      await tx.stockMovement.create({
        data: {
          inventoryItemId: item.inventoryItemId,
          movementType: StockMovementType.PURCHASE,
          quantity: item.quantity,
          unitCost: item.unitPrice,
          notes: `Purchase #${purchaseNumber} from ${supplier.name}`,
          createdById: actorId || null,
        },
      });
    }

    // 3. Audit Log
    await tx.auditLog.create({
      data: {
        actorId: actorId || null,
        action: 'INVENTORY_PURCHASE_RECORDED',
        targetType: 'Purchase',
        targetId: createdPurchase.id,
        metadata: {
          purchaseNumber,
          supplierName: supplier.name,
          totalAmount: purchaseTotal.toNumber(),
          itemCount: resolvedItems.length,
        },
      },
    });

    return createdPurchase;
  });

  return purchase;
}

// -------------------------------------------------------------
// 4. STOCK MOVEMENTS (ORDER DEDUCTIONS, WASTAGE, ADJUSTMENTS)
// -------------------------------------------------------------
export async function recordStockMovement(input: RecordStockMovementInput, actorId?: string) {
  const item = await prisma.inventoryItem.findUnique({ where: { id: input.inventoryItemId } });
  if (!item) {
    throw new AppError('Inventory item not found', 404);
  }

  const moveQty = new Prisma.Decimal(input.quantity);
  const isDeduction =
    input.movementType === StockMovementType.ORDER_USAGE ||
    input.movementType === StockMovementType.WASTAGE;

  // Prevent invalid stock deductions
  if (isDeduction && item.stockQuantity.lessThan(moveQty)) {
    throw new AppError(
      `Insufficient stock for "${item.name}". Current available: ${item.stockQuantity} ${item.unitOfMeasure}, requested deduction: ${moveQty} ${item.unitOfMeasure}.`,
      400
    );
  }

  if (input.orderId && input.orderId.trim() !== '') {
    const order = await prisma.order.findUnique({ where: { id: input.orderId } });
    if (!order) {
      throw new AppError('Order not found for material usage deduction', 404);
    }
  }

  const movement = await prisma.$transaction(async (tx) => {
    // 1. Update item stock quantity
    let updatedItem;
    if (isDeduction) {
      updatedItem = await tx.inventoryItem.update({
        where: { id: item.id },
        data: { stockQuantity: { decrement: moveQty } },
      });
    } else if (input.movementType === StockMovementType.RETURN) {
      updatedItem = await tx.inventoryItem.update({
        where: { id: item.id },
        data: { stockQuantity: { increment: moveQty } },
      });
    } else {
      // ADJUSTMENT
      updatedItem = await tx.inventoryItem.update({
        where: { id: item.id },
        data: { stockQuantity: moveQty }, // Set directly to reconciled physical count
      });
    }

    // 2. Create StockMovement record
    const createdMovement = await tx.stockMovement.create({
      data: {
        inventoryItemId: item.id,
        orderId: input.orderId && input.orderId.trim() !== '' ? input.orderId : null,
        movementType: input.movementType,
        quantity: moveQty,
        unitCost: item.unitCost,
        notes: input.notes?.trim() || null,
        createdById: actorId || null,
      },
      include: {
        inventoryItem: { select: { id: true, name: true, sku: true, unitOfMeasure: true } },
        order: { select: { id: true, orderNumber: true } },
      },
    });

    // 3. Low stock alert notification if inventory falls to or below minStockLevel
    if (updatedItem.stockQuantity.lessThanOrEqualTo(updatedItem.minStockLevel)) {
      if (actorId) {
        await tx.notification.create({
          data: {
            userId: actorId,
            title: `Low Stock Alert: ${updatedItem.name}`,
            message: `Stock level for "${updatedItem.name}" (${updatedItem.sku}) has reached ${updatedItem.stockQuantity} ${updatedItem.unitOfMeasure} (Minimum: ${updatedItem.minStockLevel}). Please reorder.`,
            type: NotificationType.GENERAL,
            metadata: {
              inventoryItemId: updatedItem.id,
              currentStock: updatedItem.stockQuantity.toNumber(),
              minStockLevel: updatedItem.minStockLevel.toNumber(),
            },
          },
        });
      }
    }

    // 4. Audit Log
    await tx.auditLog.create({
      data: {
        actorId: actorId || null,
        action: `STOCK_MOVEMENT_${input.movementType}`,
        targetType: 'StockMovement',
        targetId: createdMovement.id,
        metadata: {
          itemName: item.name,
          sku: item.sku,
          quantity: moveQty.toNumber(),
          movementType: input.movementType,
          newStock: updatedItem.stockQuantity.toNumber(),
        },
      },
    });

    return createdMovement;
  });

  return movement;
}

export async function getStockMovements(query: QueryStockMovementsInput) {
  const {
    page = 1,
    limit = 20,
    inventoryItemId,
    orderId,
    movementType,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = query;

  const skip = (page - 1) * limit;

  const where: Prisma.StockMovementWhereInput = {
    ...(inventoryItemId ? { inventoryItemId } : {}),
    ...(orderId ? { orderId } : {}),
    ...(movementType ? { movementType } : {}),
  };

  const [total, movements] = await Promise.all([
    prisma.stockMovement.count({ where }),
    prisma.stockMovement.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        inventoryItem: { select: { id: true, name: true, sku: true, unitOfMeasure: true } },
        order: { select: { id: true, orderNumber: true } },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
      },
    }),
  ]);

  return {
    movements,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}
