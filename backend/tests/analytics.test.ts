import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';

const app = createApp();

describe('Phase 8: Invoices, Operational Expenses, Reports & Analytics', () => {
  let adminToken = '';
  let customer1Token = '';
  let customer1Id = '';
  let customer2Token = '';

  let testOrderId = '';
  let testInvoiceId = '';
  let testExpenseId = '';
  let testNotificationId = '';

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
    const cust1Email = `analytics_cust1_${Date.now()}@example.com`;
    const cust1Res = await request(app).post('/api/v1/auth/register').send({
      email: cust1Email,
      password: 'CustPass123!',
      firstName: 'Simran',
      lastName: 'Kaur',
      phone: '9855566677',
    });
    customer1Token = cust1Res.body.data.token;
    customer1Id = cust1Res.body.data.user.id;

    // 3. Customer 2 setup
    const cust2Email = `analytics_cust2_${Date.now()}@example.com`;
    const cust2Res = await request(app).post('/api/v1/auth/register').send({
      email: cust2Email,
      password: 'CustPass123!',
      firstName: 'Karan',
      lastName: 'Singh',
      phone: '9866677788',
    });
    customer2Token = cust2Res.body.data.token;

    // 4. Fetch Category to create design and test order
    const category = await prisma.category.findFirst({
      include: { subcategories: true },
    });

    const design = await prisma.design.create({
      data: {
        name: `Boutique Saree Gown ${Date.now()}`,
        sku: `GOWN-ANL-${Date.now()}`,
        categoryId: category!.id,
        subcategoryId: category!.subcategories[0]!.id,
        stitchingPrice: 3500.0,
        estimatedDays: 6,
        isActive: true,
      },
    });

    // 5. Place an order for Customer 1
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
              { fieldKey: 'bust', label: 'Bust', value: 36 },
              { fieldKey: 'waist', label: 'Waist', value: 30 },
            ],
          },
        ],
        orderNotes: 'Designer embroidery with satin lining',
      });
    testOrderId = orderRes.body.data.order.id;

    // 6. Record a verified cash payment on the order
    await request(app)
      .post('/api/v1/payments/cash')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        orderId: testOrderId,
        amount: 2000.0,
        notes: 'Advance booking payment',
      });
  });

  // =========================================================================
  // 1. INVOICES & PDF GENERATION
  // =========================================================================
  describe('1. Invoices & PDF Generation', () => {
    it('should generate a unique invoice with balance due and create a PDF document', async () => {
      const res = await request(app)
        .post('/api/v1/invoices/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: testOrderId,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.invoiceNumber).toMatch(/^INV-/);
      expect(Number(res.body.data.totalAmount)).toBe(3500.0);
      expect(Number(res.body.data.amountPaid)).toBe(2000.0);
      expect(Number(res.body.data.balanceDue)).toBe(1500.0);
      expect(res.body.data.pdfUrl).toMatch(/^\/uploads\/invoices\/INV-.*\.pdf$/);

      testInvoiceId = res.body.data.id;
    });

    it('should allow customer to view invoice for their own order', async () => {
      const res = await request(app)
        .get(`/api/v1/invoices/order/${testOrderId}`)
        .set('Authorization', `Bearer ${customer1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.orderId).toBe(testOrderId);
      expect(res.body.data.invoiceNumber).toBeDefined();
    });

    it('should reject another customer from viewing this invoice (403)', async () => {
      const res = await request(app)
        .get(`/api/v1/invoices/order/${testOrderId}`)
        .set('Authorization', `Bearer ${customer2Token}`);

      expect(res.status).toBe(403);
    });

    it('should download/stream PDF invoice with application/pdf Content-Type', async () => {
      const res = await request(app)
        .get(`/api/v1/invoices/order/${testOrderId}/pdf`)
        .set('Authorization', `Bearer ${customer1Token}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('application/pdf');
      expect(res.headers['content-disposition']).toContain('attachment; filename=');
    });

    it('should allow admin to list all invoices with pagination', async () => {
      const res = await request(app)
        .get('/api/v1/invoices')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.pagination).toBeDefined();
    });
  });

  // =========================================================================
  // 2. OPERATIONAL EXPENSES
  // =========================================================================
  describe('2. Operational Expenses', () => {
    it('should reject non-admin from creating or querying expenses', async () => {
      const res = await request(app)
        .post('/api/v1/expenses')
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          category: 'RENT',
          amount: 25000,
          description: 'Shop monthly rent',
        });

      expect(res.status).toBe(403);
    });

    it('should allow admin to record operational expenses', async () => {
      const resRent = await request(app)
        .post('/api/v1/expenses')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          category: 'RENT',
          amount: 25000.0,
          description: 'Boutique showroom monthly lease',
        });

      expect(resRent.status).toBe(201);
      expect(resRent.body.success).toBe(true);
      expect(resRent.body.data.expenseNumber).toMatch(/^EXP-/);
      expect(Number(resRent.body.data.amount)).toBe(25000.0);

      testExpenseId = resRent.body.data.id;

      const resUtil = await request(app)
        .post('/api/v1/expenses')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          category: 'UTILITIES',
          amount: 3200.0,
          description: 'Electricity and air conditioning bill',
        });

      expect(resUtil.status).toBe(201);
    });

    it('should list expenses with aggregated total amount', async () => {
      const res = await request(app)
        .get('/api/v1/expenses')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(Number(res.body.totalExpensesAmount)).toBeGreaterThanOrEqual(28200.0);
    });

    it('should allow admin to update and delete an expense', async () => {
      const updateRes = await request(app)
        .patch(`/api/v1/expenses/${testExpenseId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          description: 'Updated lease description',
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.description).toBe('Updated lease description');

      const delRes = await request(app)
        .delete(`/api/v1/expenses/${testExpenseId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(delRes.status).toBe(200);
      expect(delRes.body.success).toBe(true);
    });
  });

  // =========================================================================
  // 3. DASHBOARD ANALYTICS & REPORTS
  // =========================================================================
  describe('3. Dashboard Analytics & Reports', () => {
    it('should reject non-admin from accessing dashboard analytics', async () => {
      const res = await request(app)
        .get('/api/v1/reports/dashboard')
        .set('Authorization', `Bearer ${customer1Token}`);

      expect(res.status).toBe(403);
    });

    it('should provide comprehensive command center KPIs and metrics', async () => {
      const res = await request(app)
        .get('/api/v1/reports/dashboard')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const kpis = res.body.data.kpis;
      expect(kpis.totalCustomers).toBeGreaterThanOrEqual(1);
      expect(kpis.totalOrders).toBeGreaterThanOrEqual(1);
      expect(kpis.todayCollections).toBeDefined();
      expect(kpis.monthSalesTotal).toBeDefined();
      expect(kpis.outstandingBalances).toBeDefined();
      expect(Array.isArray(res.body.data.recentOrders)).toBe(true);
      expect(Array.isArray(res.body.data.recentPayments)).toBe(true);
    });

    it('should generate financial report distinguishing sales, collections, expenses, and gross profit', async () => {
      const res = await request(app)
        .get('/api/v1/reports/financial')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const report = res.body.data;
      expect(report.sales.orderCount).toBeGreaterThanOrEqual(1);
      expect(Number(report.sales.totalSales)).toBeGreaterThan(0);
      expect(report.collections.transactionCount).toBeGreaterThanOrEqual(1);
      expect(Number(report.collections.totalCollections)).toBeGreaterThan(0);
      expect(report.expenses.categories).toBeDefined();
      expect(report.profitability.estimatedGrossProfit).toBeDefined();
    });

    it('should export sales report as downloadable CSV text', async () => {
      const res = await request(app)
        .get('/api/v1/reports/sales/export-csv')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.text).toContain('Order Number,Date,Customer Name');
    });
  });

  // =========================================================================
  // 4. COUPONS & IN-APP NOTIFICATIONS
  // =========================================================================
  describe('4. Coupons & In-App Notification Center', () => {
    let couponId = '';

    it('should allow admin to create percentage and fixed discount coupons', async () => {
      const code = `FESTIVE${Date.now().toString().slice(-4)}`;
      const res = await request(app)
        .post('/api/v1/marketing/coupons')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code,
          description: 'Festive Season 10% off',
          discountType: 'PERCENTAGE',
          discountValue: 10.0,
          minOrderAmount: 1000.0,
          maxDiscount: 500.0,
          validTo: new Date(Date.now() + 30 * 86400000).toISOString(),
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.code).toBe(code);

      couponId = res.body.data.id;
    });

    it('should validate coupon and calculate discount accurately', async () => {
      const coupon = await prisma.coupon.findUnique({ where: { id: couponId } });

      const res = await request(app)
        .post('/api/v1/marketing/coupons/validate')
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          code: coupon!.code,
          orderAmount: 3000.0,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      // 10% of 3000 = 300 discount
      expect(Number(res.body.data.discountAmount)).toBe(300.0);
      expect(Number(res.body.data.finalAmount)).toBe(2700.0);
    });

    it('should reject coupon if order amount is below minimum order amount', async () => {
      const coupon = await prisma.coupon.findUnique({ where: { id: couponId } });

      const res = await request(app)
        .post('/api/v1/marketing/coupons/validate')
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          code: coupon!.code,
          orderAmount: 500.0, // min is 1000
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('minimum requirement');
    });

    it('should allow customer to query their in-app notifications and unread count', async () => {
      const res = await request(app)
        .get('/api/v1/marketing/notifications/my-notifications')
        .set('Authorization', `Bearer ${customer1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.unreadCount).toBeDefined();

      if (res.body.data.length > 0) {
        testNotificationId = res.body.data[0].id;
      }
    });

    it('should allow customer to mark a notification as read', async () => {
      if (testNotificationId) {
        const res = await request(app)
          .patch(`/api/v1/marketing/notifications/${testNotificationId}/read`)
          .set('Authorization', `Bearer ${customer1Token}`);

        expect(res.status).toBe(200);
        expect(res.body.data.isRead).toBe(true);
      }
    });

    it('should allow customer to mark all notifications as read', async () => {
      const res = await request(app)
        .post('/api/v1/marketing/notifications/mark-all-read')
        .set('Authorization', `Bearer ${customer1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
