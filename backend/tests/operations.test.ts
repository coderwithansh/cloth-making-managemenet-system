import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';
import { OrderStatus, DeliveryMode, DeliveryStatus, StitchingStage, TaskStatus, AlterationStatus } from '@prisma/client';

const app = createApp();

describe('Phase 7: Delivery, Inventory & Stitching Operations', () => {
  let adminToken = '';
  let adminId = '';
  let customer1Token = '';
  let customer1Id = '';
  let customer2Token = '';

  let testOrderId = '';
  let testHomeOrderId = '';
  let testAddressId = '';
  let testSupplierId = '';
  let testFabricItemId = '';
  let testLaceItemId = '';

  beforeAll(async () => {
    // 1. Admin login
    const adminEmail = process.env.INITIAL_ADMIN_EMAIL || 'admin@tailorshop.com';
    const adminPassword = process.env.INITIAL_ADMIN_PASSWORD || 'AdminSecurePass@2026!';
    const adminRes = await request(app).post('/api/v1/auth/login').send({
      email: adminEmail,
      password: adminPassword,
    });
    adminToken = adminRes.body.data.token;
    adminId = adminRes.body.data.user.id;

    // 2. Customer 1
    const cust1Email = `ops_cust1_${Date.now()}@example.com`;
    const cust1Res = await request(app).post('/api/v1/auth/register').send({
      email: cust1Email,
      password: 'CustPass123!',
      firstName: 'Roshni',
      lastName: 'Dewangan',
      phone: '9822233344',
    });
    customer1Token = cust1Res.body.data.token;
    customer1Id = cust1Res.body.data.user.id;

    // 3. Customer 2
    const cust2Email = `ops_cust2_${Date.now()}@example.com`;
    const cust2Res = await request(app).post('/api/v1/auth/register').send({
      email: cust2Email,
      password: 'CustPass123!',
      firstName: 'Meena',
      lastName: 'Kumari',
      phone: '9833344455',
    });
    customer2Token = cust2Res.body.data.token;

    // 4. Save delivery address for Customer 1
    const addrRes = await request(app)
      .post('/api/v1/addresses')
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({
        recipient: 'Roshni Dewangan',
        phone: '9822233344',
        addressLine1: 'Flat 101, Silk Garden',
        city: 'Raipur',
        state: 'Chhattisgarh',
        postalCode: '492001',
      });
    testAddressId = addrRes.body.data.address.id;

    // 5. Fetch Category to create design
    const category = await prisma.category.findFirst({
      include: { subcategories: true },
    });

    const design = await prisma.design.create({
      data: {
        name: `Operations Sherwani ${Date.now()}`,
        sku: `SHER-OPS-${Date.now()}`,
        categoryId: category!.id,
        subcategoryId: category!.subcategories[0]!.id,
        stitchingPrice: 2200.0,
        estimatedDays: 5,
        isActive: true,
      },
    });

    // 6. Create Store Pickup Order for Customer 1
    const orderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({
        deliveryMode: 'STORE_PICKUP',
        items: [
          {
            designId: design.id,
            quantity: 1,
            customMeasurementValues: [
              { fieldKey: 'chest', label: 'Chest', value: 40 },
              { fieldKey: 'length', label: 'Length', value: 44 },
            ],
          },
        ],
        orderNotes: 'Urgent event wear',
      });
    testOrderId = orderRes.body.data.order.id;

    // 7. Create Home Delivery Order for Customer 1
    const homeOrderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({
        deliveryMode: 'HOME_DELIVERY',
        deliveryAddressId: testAddressId,
        items: [
          {
            designId: design.id,
            quantity: 1,
            customMeasurementValues: [
              { fieldKey: 'chest', label: 'Chest', value: 38 },
            ],
          },
        ],
      });
    testHomeOrderId = homeOrderRes.body.data.order.id;
  });

  // =========================================================================
  // 1. DELIVERY OPERATIONS
  // =========================================================================
  describe('1. Delivery Operations & Tracking', () => {
    it('should reject non-admin from querying all delivery records', async () => {
      const res = await request(app)
        .get('/api/v1/delivery')
        .set('Authorization', `Bearer ${customer1Token}`);

      expect(res.status).toBe(403);
    });

    it('should allow admin to list all deliveries with filters and pagination', async () => {
      const res = await request(app)
        .get('/api/v1/delivery?deliveryMode=STORE_PICKUP')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.pagination).toBeDefined();
    });

    it('should allow customer to get delivery details for their own order', async () => {
      const res = await request(app)
        .get(`/api/v1/delivery/order/${testOrderId}`)
        .set('Authorization', `Bearer ${customer1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.orderId).toBe(testOrderId);
      expect(res.body.data.deliveryMode).toBe(DeliveryMode.STORE_PICKUP);
      expect(res.body.data.status).toBe(DeliveryStatus.PENDING);
    });

    it('should reject another customer from viewing delivery details (403)', async () => {
      const res = await request(app)
        .get(`/api/v1/delivery/order/${testOrderId}`)
        .set('Authorization', `Bearer ${customer2Token}`);

      expect(res.status).toBe(403);
    });

    it('should reject invalid delivery status for STORE_PICKUP (e.g. OUT_FOR_DELIVERY)', async () => {
      const res = await request(app)
        .patch(`/api/v1/delivery/order/${testOrderId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'OUT_FOR_DELIVERY',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Store Pickup orders cannot be set to OUT_FOR_DELIVERY');
    });

    it('should allow admin to fulfill Store Pickup order and sync order status to DELIVERED', async () => {
      const res = await request(app)
        .patch(`/api/v1/delivery/order/${testOrderId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'PICKED_UP',
          notes: 'Customer collected package at store counter',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe(DeliveryStatus.PICKED_UP);
      expect(res.body.data.deliveredAt).toBeDefined();

      // Check order status synchronized
      const order = await prisma.order.findUnique({ where: { id: testOrderId } });
      expect(order!.status).toBe(OrderStatus.DELIVERED);
      expect(order!.deliveredAt).toBeDefined();
    });

    it('should allow admin to update tracking details for Home Delivery order', async () => {
      const res = await request(app)
        .patch(`/api/v1/delivery/order/${testHomeOrderId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'OUT_FOR_DELIVERY',
          trackingNumber: 'DTDC-77889900',
          notes: 'Dispatched with local courier partner',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe(DeliveryStatus.OUT_FOR_DELIVERY);
      expect(res.body.data.trackingNumber).toBe('DTDC-77889900');
    });

    it('should allow admin to check overdue orders', async () => {
      const res = await request(app)
        .get('/api/v1/delivery/overdue')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });
  });

  // =========================================================================
  // 2. INVENTORY & SUPPLIER MANAGEMENT
  // =========================================================================
  describe('2. Inventory & Supplier Management', () => {
    it('should allow admin to create a supplier', async () => {
      const res = await request(app)
        .post('/api/v1/inventory/suppliers')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: `Varanasi Silk Mills ${Date.now()}`,
          contactPerson: 'Ramesh Sharma',
          phone: '9822334455',
          email: 'ramesh@varanasisilk.com',
          address: 'Ghat Road, Varanasi, UP',
          gstNumber: '09AAAAA0000A1Z5',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toContain('Varanasi Silk Mills');

      testSupplierId = res.body.data.id;
    });

    it('should allow admin to create inventory items with categories and unit of measure', async () => {
      const skuFabric = `FAB-SILK-${Date.now()}`;
      const resFabric = await request(app)
        .post('/api/v1/inventory/items')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Pure Banarasi Raw Silk',
          sku: skuFabric,
          category: 'FABRIC',
          unitOfMeasure: 'meter',
          stockQuantity: 50.0,
          minStockLevel: 10.0,
          unitCost: 450.0,
          supplierId: testSupplierId,
        });

      expect(resFabric.status).toBe(201);
      expect(resFabric.body.success).toBe(true);
      expect(Number(resFabric.body.data.stockQuantity)).toBe(50.0);
      testFabricItemId = resFabric.body.data.id;

      const skuLace = `LACE-ZARI-${Date.now()}`;
      const resLace = await request(app)
        .post('/api/v1/inventory/items')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Golden Zari Embroidery Border',
          sku: skuLace,
          category: 'LACE',
          unitOfMeasure: 'meter',
          stockQuantity: 4.0, // Below minStockLevel (5.0) to test low-stock detection!
          minStockLevel: 5.0,
          unitCost: 80.0,
          supplierId: testSupplierId,
        });

      expect(resLace.status).toBe(201);
      testLaceItemId = resLace.body.data.id;
    });

    it('should reject creating an inventory item with duplicate SKU (409)', async () => {
      const existing = await prisma.inventoryItem.findUnique({ where: { id: testFabricItemId } });
      const res = await request(app)
        .post('/api/v1/inventory/items')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Duplicate Item',
          sku: existing!.sku,
          category: 'FABRIC',
          unitOfMeasure: 'meter',
        });

      expect(res.status).toBe(409);
    });

    it('should list low-stock items where stockQuantity <= minStockLevel', async () => {
      const res = await request(app)
        .get('/api/v1/inventory/items/low-stock')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const foundLace = res.body.data.find((i: { id: string }) => i.id === testLaceItemId);
      expect(foundLace).toBeDefined();
    });

    it('should record an inward stock purchase and increment stock quantity', async () => {
      const res = await request(app)
        .post('/api/v1/inventory/purchases')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          supplierId: testSupplierId,
          invoiceNumber: 'INV-VSM-2026-01',
          items: [
            {
              inventoryItemId: testFabricItemId,
              quantity: 20.0,
              unitPrice: 420.0,
            },
          ],
          notes: 'Festive season bulk replenishment',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(Number(res.body.data.totalAmount)).toBe(8400.0); // 20 * 420

      // Stock should have incremented from 50 to 70
      const fabric = await prisma.inventoryItem.findUnique({ where: { id: testFabricItemId } });
      expect(Number(fabric!.stockQuantity)).toBe(70.0);
    });

    it('should record material stock deduction for order usage', async () => {
      const res = await request(app)
        .post('/api/v1/inventory/movements')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          inventoryItemId: testFabricItemId,
          orderId: testOrderId,
          movementType: 'ORDER_USAGE',
          quantity: 3.5,
          notes: 'Cut 3.5 meters for sherwani body',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(Number(res.body.data.quantity)).toBe(3.5);

      // Stock should have decremented from 70 to 66.5
      const fabric = await prisma.inventoryItem.findUnique({ where: { id: testFabricItemId } });
      expect(Number(fabric!.stockQuantity)).toBe(66.5);
    });

    it('should reject stock deduction when requested quantity exceeds available stock (400)', async () => {
      const res = await request(app)
        .post('/api/v1/inventory/movements')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          inventoryItemId: testFabricItemId,
          movementType: 'ORDER_USAGE',
          quantity: 9999.0,
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Insufficient stock');
    });
  });

  // =========================================================================
  // 3. STITCHING TASKS, QUALITY CHECKS & ALTERATIONS
  // =========================================================================
  describe('3. Stitching Tasks, Quality Checks & Alterations', () => {
    let cuttingTaskId = '';
    let alterationId = '';

    it('should allow admin to assign a stitching task to a tailor', async () => {
      const res = await request(app)
        .post('/api/v1/stitching/tasks')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: testHomeOrderId,
          stage: 'CUTTING',
          assignedTailorName: 'Master Salim',
          estimatedHours: 2.5,
          notes: 'Cut pattern with 1.5 inch side margin',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.stage).toBe('CUTTING');
      expect(res.body.data.status).toBe('PENDING');

      cuttingTaskId = res.body.data.id;
    });

    it('should update task status to IN_PROGRESS and then COMPLETED, logging timestamps', async () => {
      // 1. Advance to IN_PROGRESS
      const inProgRes = await request(app)
        .patch(`/api/v1/stitching/tasks/${cuttingTaskId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'IN_PROGRESS',
        });

      expect(inProgRes.status).toBe(200);
      expect(inProgRes.body.data.status).toBe('IN_PROGRESS');
      expect(inProgRes.body.data.startedAt).toBeDefined();

      // 2. Advance to COMPLETED
      const compRes = await request(app)
        .patch(`/api/v1/stitching/tasks/${cuttingTaskId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'COMPLETED',
          notes: 'Cutting finished and pattern handed over to stitching master',
        });

      expect(compRes.status).toBe(200);
      expect(compRes.body.data.status).toBe('COMPLETED');
      expect(compRes.body.data.completedAt).toBeDefined();
    });

    it('should reject recording a failed quality check without failureReason', async () => {
      const res = await request(app)
        .post('/api/v1/stitching/quality-check')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: testHomeOrderId,
          isPassed: false,
          checklistResults: {
            measurementAccuracy: false,
            stitchingFinish: true,
          },
        });

      expect(res.status).toBe(400);
      expect(JSON.stringify(res.body)).toContain('failure reason of at least 3 characters is required');
    });

    it('should allow admin to record a passed quality check and auto-advance order in QUALITY_CHECK stage', async () => {
      // Put home order in QUALITY_CHECK state first for the test
      await prisma.order.update({
        where: { id: testHomeOrderId },
        data: { status: OrderStatus.QUALITY_CHECK },
      });

      const res = await request(app)
        .post('/api/v1/stitching/quality-check')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: testHomeOrderId,
          isPassed: true,
          checklistResults: {
            measurementAccuracy: true,
            stitchingFinish: true,
            seamStrength: true,
            ironingAndCreasing: true,
          },
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isPassed).toBe(true);

      // Order should auto-advance to READY_FOR_DELIVERY
      const order = await prisma.order.findUnique({ where: { id: testHomeOrderId } });
      expect(order!.status).toBe(OrderStatus.READY_FOR_DELIVERY);
    });

    it('should allow customer to view stitching pipeline for their order', async () => {
      const res = await request(app)
        .get(`/api/v1/stitching/orders/${testHomeOrderId}/pipeline`)
        .set('Authorization', `Bearer ${customer1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.tasks)).toBe(true);
      expect(Array.isArray(res.body.data.qualityChecks)).toBe(true);
    });

    it('should allow customer to submit an alteration request for their order', async () => {
      const res = await request(app)
        .post('/api/v1/stitching/alterations')
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          orderId: testOrderId, // testOrderId was delivered in previous step
          requestReason: 'Please tighten waist by 0.5 inches and shorten sleeves by 1 inch',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe(AlterationStatus.REQUESTED);

      alterationId = res.body.data.id;
    });

    it('should allow admin to accept alteration, add alteration fee, and update financial balances', async () => {
      const orderBefore = await prisma.order.findUnique({ where: { id: testOrderId } });
      const balanceBefore = Number(orderBefore!.remainingBalance);

      const res = await request(app)
        .patch(`/api/v1/stitching/alterations/${alterationId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'COMPLETED',
          alterationFee: 150.0,
          resolutionNotes: 'Waist altered and sleeve hem redone as requested',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe(AlterationStatus.COMPLETED);
      expect(Number(res.body.data.alterationFee)).toBe(150.0);

      // Balance should increase by 150.0
      const orderAfter = await prisma.order.findUnique({ where: { id: testOrderId } });
      expect(Number(orderAfter!.remainingBalance)).toBe(balanceBefore + 150.0);
      expect(Number(orderAfter!.additionalCharges)).toBe(150.0);
    });
  });
});
