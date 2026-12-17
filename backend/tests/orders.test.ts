import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';

const app = createApp();

describe('Phase 5: Customer Measurements & Order Lifecycle', () => {
  let adminToken = '';
  let customer1Token = '';
  let customer1Id = '';
  let customer2Token = '';

  let blouseCategoryId = '';
  let blouseTemplate: { id: string; fields: { id: string; fieldKey: string; label: string }[] };
  let testDesign: { id: string; stitchingPrice: number };
  let testAddressId = '';
  let testMeasurementProfileId = '';
  let testOrderId = '';

  beforeAll(async () => {
    // 1. Admin login
    const adminEmail = process.env.INITIAL_ADMIN_EMAIL || 'admin@tailorshop.com';
    const adminPassword = process.env.INITIAL_ADMIN_PASSWORD || 'AdminSecurePass@2026!';
    const adminRes = await request(app).post('/api/v1/auth/login').send({
      email: adminEmail,
      password: adminPassword,
    });
    adminToken = adminRes.body.data.token;

    // 2. Customer 1 setup
    const cust1Email = `order_cust1_${Date.now()}@example.com`;
    const cust1Res = await request(app).post('/api/v1/auth/register').send({
      email: cust1Email,
      password: 'CustPass123!',
      firstName: 'Kavita',
      lastName: 'Patel',
      phone: '9876500111',
    });
    customer1Token = cust1Res.body.data.token;
    customer1Id = cust1Res.body.data.user.id;

    // 3. Customer 2 setup (for access control checks)
    const cust2Email = `order_cust2_${Date.now()}@example.com`;
    const cust2Res = await request(app).post('/api/v1/auth/register').send({
      email: cust2Email,
      password: 'CustPass123!',
      firstName: 'Sneha',
      lastName: 'Verma',
      phone: '9876500222',
    });
    customer2Token = cust2Res.body.data.token;

    // 4. Fetch seeded Blouse category and template
    const blouse = await prisma.category.findUnique({
      where: { name: 'Blouse' },
      include: {
        measurementTemplate: {
          include: { fields: true },
        },
        subcategories: true,
      },
    });

    blouseCategoryId = blouse!.id;
    blouseTemplate = blouse!.measurementTemplate!;

    // 5. Create a test design for ordering
    const design = await prisma.design.create({
      data: {
        name: `Test Silk Blouse ${Date.now()}`,
        sku: `BLOUSE-ORD-${Date.now()}`,
        categoryId: blouseCategoryId,
        subcategoryId: blouse!.subcategories[0].id,
        stitchingPrice: 1200.0,
        estimatedDays: 4,
        isActive: true,
      },
    });
    testDesign = { id: design.id, stitchingPrice: Number(design.stitchingPrice) };
  });

  describe('1. Customer Delivery Addresses', () => {
    it('should allow customer to save a new delivery address and set as default', async () => {
      const res = await request(app)
        .post('/api/v1/addresses')
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          recipient: 'Kavita Patel',
          phone: '9876500111',
          addressLine1: 'Boutique Apartment 402, Ring Road',
          city: 'Raipur',
          state: 'Chhattisgarh',
          postalCode: '492001',
          landmark: 'Near City Mall',
          isDefault: true,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.address.isDefault).toBe(true);
      expect(res.body.data.address.city).toBe('Raipur');

      testAddressId = res.body.data.address.id;
    });

    it('should list saved addresses for the customer', async () => {
      const res = await request(app)
        .get('/api/v1/addresses')
        .set('Authorization', `Bearer ${customer1Token}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.addresses)).toBe(true);
      expect(res.body.data.addresses.length).toBe(1);
    });

    it('should deny another customer from viewing or updating this address (403)', async () => {
      const res = await request(app)
        .get(`/api/v1/addresses/${testAddressId}`)
        .set('Authorization', `Bearer ${customer2Token}`);

      expect(res.status).toBe(403);
    });
  });

  describe('2. Customer Measurement Profiles & History', () => {
    it('should reject profile creation if required fields are missing', async () => {
      const res = await request(app)
        .post('/api/v1/measurements')
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          templateId: blouseTemplate.id,
          profileName: 'Incomplete Blouse',
          values: [
            { fieldId: blouseTemplate.fields[0].id, value: 36.0 }, // Only 1 field provided
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Missing required measurement field');
    });

    it('should successfully create a complete customer measurement profile with history', async () => {
      const fieldValues = blouseTemplate.fields.map((f) => {
        let val = 32.0;
        if (f.fieldKey === 'front_neck_depth') val = 7.0;
        else if (f.fieldKey === 'back_neck_depth') val = 8.0;
        else if (f.fieldKey === 'shoulder') val = 14.0;
        else if (f.fieldKey === 'sleeve_length') val = 10.0;
        else if (f.fieldKey === 'blouse_length') val = 15.0;
        else if (f.fieldKey === 'waist') val = 28.0;
        else if (f.fieldKey === 'bust') val = 34.0;
        return {
          fieldId: f.id,
          value: val,
          notes: `Sample value for ${f.label}`,
        };
      });

      const res = await request(app)
        .post('/api/v1/measurements')
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          templateId: blouseTemplate.id,
          profileName: 'Festive Saree Blouse 2026',
          unit: 'INCHES',
          notes: 'Prefer padded cups with deep back cut',
          values: fieldValues,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.profile.profileName).toBe('Festive Saree Blouse 2026');
      expect(res.body.data.profile.values.length).toBe(blouseTemplate.fields.length);

      testMeasurementProfileId = res.body.data.profile.id;
    });

    it('should prevent another customer from viewing this profile (403)', async () => {
      const res = await request(app)
        .get(`/api/v1/measurements/${testMeasurementProfileId}`)
        .set('Authorization', `Bearer ${customer2Token}`);

      expect(res.status).toBe(403);
    });

    it('should allow customer to update profile values and record immutable history', async () => {
      const res = await request(app)
        .patch(`/api/v1/measurements/${testMeasurementProfileId}`)
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          profileName: 'Updated Festive Saree Blouse',
          values: [{ fieldId: blouseTemplate.fields[0].id, value: 35.5 }],
        });

      expect(res.status).toBe(200);
      expect(res.body.data.profile.profileName).toBe('Updated Festive Saree Blouse');

      // Check history records
      const fullRes = await request(app)
        .get(`/api/v1/measurements/${testMeasurementProfileId}`)
        .set('Authorization', `Bearer ${customer1Token}`);

      expect(fullRes.body.data.profile.history.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('3. Order Placement & Financial Precision', () => {
    it('should place an order with frozen measurement snapshot and Home Delivery fee', async () => {
      const res = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          deliveryMode: 'HOME_DELIVERY',
          deliveryAddressId: testAddressId,
          orderNotes: 'Please ensure extra margin inside the seams',
          items: [
            {
              designId: testDesign.id,
              quantity: 2,
              customerMeasurementId: testMeasurementProfileId,
              customInstructions: 'Golden latkan tassels on back tie-up',
            },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);

      const order = res.body.data.order;
      expect(order.orderNumber).toBeDefined();
      expect(order.status).toBe('PENDING');

      // Financial validation: 1200 * 2 = 2400 stitching subtotal + 150 delivery = 2550 total
      expect(Number(order.stitchingSubtotal)).toBe(2400.0);
      expect(Number(order.deliveryCharge)).toBe(150.0);
      expect(Number(order.totalAmount)).toBe(2550.0);
      expect(Number(order.verifiedAmountPaid)).toBe(0.0);
      expect(Number(order.remainingBalance)).toBe(2550.0);

      // Verify immutable measurement snapshot captured
      expect(order.items.length).toBe(1);
      const snapshot = order.items[0].measurementSnapshot;
      expect(snapshot).toBeDefined();
      expect(snapshot.source).toBe('SAVED_PROFILE');
      expect(snapshot.profileName).toContain('Blouse');
      expect(Array.isArray(snapshot.values)).toBe(true);

      testOrderId = order.id;
    });

    it('should guarantee that subsequent measurement updates do not alter existing order snapshot', async () => {
      // 1. Update customer profile again
      await request(app)
        .patch(`/api/v1/measurements/${testMeasurementProfileId}`)
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          profileName: 'Completely Changed Profile Name',
        });

      // 2. Fetch the placed order and verify snapshot retains original name
      const orderRes = await request(app)
        .get(`/api/v1/orders/${testOrderId}`)
        .set('Authorization', `Bearer ${customer1Token}`);

      const frozenSnapshot = orderRes.body.data.order.items[0].measurementSnapshot;
      expect(frozenSnapshot.profileName).not.toBe('Completely Changed Profile Name');
    });

    it('should deny another customer from viewing this order (403)', async () => {
      const res = await request(app)
        .get(`/api/v1/orders/${testOrderId}`)
        .set('Authorization', `Bearer ${customer2Token}`);

      expect(res.status).toBe(403);
    });
  });

  describe('4. Order Lifecycle State Transitions', () => {
    it('should reject invalid transition jumping from PENDING to READY_FOR_DELIVERY (400)', async () => {
      const res = await request(app)
        .patch(`/api/v1/orders/${testOrderId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'READY_FOR_DELIVERY',
          note: 'Skipping workshop stages',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Invalid order status transition');
    });

    it('should sequentially advance order through production stages', async () => {
      const stages = [
        'CONFIRMED',
        'CUTTING',
        'IN_STITCHING',
        'FINISHING',
        'QUALITY_CHECK',
        'READY_FOR_DELIVERY',
        'DELIVERED',
      ];

      for (const nextStage of stages) {
        const res = await request(app)
          .patch(`/api/v1/orders/${testOrderId}/status`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            status: nextStage,
            note: `Advanced to ${nextStage}`,
          });

        expect(res.status).toBe(200);
        expect(res.body.data.order.status).toBe(nextStage);
      }

      // Verify delivered order has deliveredAt timestamp
      const finalOrder = await request(app)
        .get(`/api/v1/orders/${testOrderId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(finalOrder.body.data.order.deliveredAt).toBeDefined();
      expect(finalOrder.body.data.order.statusHistory.length).toBe(8); // Initial + 7 transitions
    });
  });

  describe('5. Order Cancellation', () => {
    it('should allow customer to cancel a pending order', async () => {
      // Place a new order
      const newOrderRes = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          deliveryMode: 'STORE_PICKUP',
          items: [
            {
              designId: testDesign.id,
              quantity: 1,
              customerMeasurementId: testMeasurementProfileId,
            },
          ],
        });

      const newOrderId = newOrderRes.body.data.order.id;

      // Cancel order
      const cancelRes = await request(app)
        .post(`/api/v1/orders/${newOrderId}/cancel`)
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          reason: 'Changed event date',
        });

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.data.order.status).toBe('CANCELLED');
    });
  });
});
