import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';
import { OrderStatus } from '@prisma/client';

const app = createApp();

describe('Phase 6: Manual UPI & Cash Payment System', () => {
  let adminToken = '';
  let customer1Token = '';
  let customer1Id = '';
  let customer2Token = '';

  let testOrderId = '';
  let testOrderTotal = 1500; // 1500 total amount
  let testUpiTxnId = '';

  beforeAll(async () => {
    // 1. Admin Login
    const adminEmail = process.env.INITIAL_ADMIN_EMAIL || 'admin@tailorshop.com';
    const adminPassword = process.env.INITIAL_ADMIN_PASSWORD || 'AdminSecurePass@2026!';
    const adminRes = await request(app).post('/api/v1/auth/login').send({
      email: adminEmail,
      password: adminPassword,
    });
    adminToken = adminRes.body.data.token;

    // 2. Customer 1 Setup
    const cust1Email = `pay_cust1_${Date.now()}@example.com`;
    const cust1Res = await request(app).post('/api/v1/auth/register').send({
      email: cust1Email,
      password: 'CustPass123!',
      firstName: 'Ananya',
      lastName: 'Sharma',
      phone: '9811122233',
    });
    customer1Token = cust1Res.body.data.token;
    customer1Id = cust1Res.body.data.user.id;

    // 3. Customer 2 Setup (for ownership / access control check)
    const cust2Email = `pay_cust2_${Date.now()}@example.com`;
    const cust2Res = await request(app).post('/api/v1/auth/register').send({
      email: cust2Email,
      password: 'CustPass123!',
      firstName: 'Pooja',
      lastName: 'Mehta',
      phone: '9844455566',
    });
    customer2Token = cust2Res.body.data.token;

    // 4. Fetch Category & Subcategory to create design and test order
    const category = await prisma.category.findFirst({
      include: { subcategories: true },
    });

    const design = await prisma.design.create({
      data: {
        name: `Test Lehenga ${Date.now()}`,
        sku: `LEH-PAY-${Date.now()}`,
        categoryId: category!.id,
        subcategoryId: category!.subcategories[0]!.id,
        stitchingPrice: 1500.0,
        estimatedDays: 7,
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
              { fieldKey: 'waist', label: 'Waist', value: 28 },
              { fieldKey: 'length', label: 'Length', value: 42 },
            ],
          },
        ],
        orderNotes: 'Need it for family function',
      });

    testOrderId = orderRes.body.data.order.id;
    testOrderTotal = Number(orderRes.body.data.order.totalAmount);
  });

  describe('1. Shop UPI Configuration & QR Code', () => {
    it('should allow public/customers to retrieve shop UPI configuration and dynamic payment URI', async () => {
      const res = await request(app).get('/api/v1/payments/upi-config');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.upiId).toBeDefined();
      expect(res.body.data.payeeName).toBeDefined();
      expect(res.body.data.upiUri).toContain('upi://pay?pa=');
    });

    it('should reject non-admin from updating UPI configuration', async () => {
      const res = await request(app)
        .put('/api/v1/payments/upi-config')
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          upiId: 'hacker@fakeupi',
          payeeName: 'Fake Name',
        });

      expect(res.status).toBe(403);
    });

    it('should allow admin to update shop UPI configuration', async () => {
      const res = await request(app)
        .put('/api/v1/payments/upi-config')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          upiId: 'boutique.admin@icici',
          payeeName: 'Boutique Master Tailor',
          accountNotes: 'Please add order number in remark',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.upiId).toBe('boutique.admin@icici');
      expect(res.body.data.payeeName).toBe('Boutique Master Tailor');
      expect(res.body.data.upiUri).toContain('boutique.admin@icici');
    });
  });

  describe('2. Customer Manual UPI Payment Submission', () => {
    it('should reject payment submission without authentication', async () => {
      const res = await request(app).post('/api/v1/payments/submit').send({
        orderId: testOrderId,
        amount: 500,
      });

      expect(res.status).toBe(401);
    });

    it('should reject payment submission if customer does not own the order', async () => {
      const res = await request(app)
        .post('/api/v1/payments/submit')
        .set('Authorization', `Bearer ${customer2Token}`)
        .send({
          orderId: testOrderId,
          amount: 500,
          upiTransactionId: 'UPI-REF-001',
        });

      expect(res.status).toBe(403);
      expect(res.body.message).toContain('Access denied');
    });

    it('should reject payment submission with zero or negative amount', async () => {
      const res = await request(app)
        .post('/api/v1/payments/submit')
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          orderId: testOrderId,
          amount: 0,
          upiTransactionId: 'UPI-REF-002',
        });

      expect(res.status).toBe(400);
    });

    it('should reject payment submission exceeding the order remaining balance', async () => {
      const res = await request(app)
        .post('/api/v1/payments/submit')
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          orderId: testOrderId,
          amount: testOrderTotal + 1000,
          upiTransactionId: 'UPI-REF-EXCEED',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('exceeds the remaining');
    });

    it('should successfully submit UPI payment with reference and screenshot reference', async () => {
      const upiRef = `UPI${Date.now()}`;
      const res = await request(app)
        .post('/api/v1/payments/submit')
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          orderId: testOrderId,
          amount: 500.0,
          upiTransactionId: upiRef,
          screenshotUrl: '/uploads/sample-screenshot.png',
          notes: 'Advance UPI payment via Google Pay',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('PENDING_VERIFICATION');
      expect(res.body.data.paymentMethod).toBe('UPI');
      expect(Number(res.body.data.amount)).toBe(500.0);
      expect(res.body.data.verification.status).toBe('PENDING');
      expect(res.body.data.verification.upiTransactionId).toBe(upiRef);

      testUpiTxnId = res.body.data.id;
    });

    it('should prevent duplicate payment submission with the same UPI reference', async () => {
      const existingTxn = await prisma.paymentVerification.findUnique({
        where: { paymentTransactionId: testUpiTxnId },
      });

      const res = await request(app)
        .post('/api/v1/payments/submit')
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          orderId: testOrderId,
          amount: 200.0,
          upiTransactionId: existingTxn!.upiTransactionId!,
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('already been submitted');
    });
  });

  describe('3. Admin Payment Verification Workflow', () => {
    it('should reject customer from verifying payment', async () => {
      const res = await request(app)
        .post(`/api/v1/payments/${testUpiTxnId}/verify`)
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          decision: 'APPROVED',
        });

      expect(res.status).toBe(403);
    });

    it('should reject payment rejection if rejectionReason is missing or too short', async () => {
      const res = await request(app)
        .post(`/api/v1/payments/${testUpiTxnId}/verify`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          decision: 'REJECTED',
          rejectionReason: 'no',
        });

      expect(res.status).toBe(400);
    });

    it('should allow admin to reject a fake payment submission with a clear reason', async () => {
      // First submit a second transaction to reject
      const fakeRef = `FAKE${Date.now()}`;
      const fakeSubmit = await request(app)
        .post('/api/v1/payments/submit')
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          orderId: testOrderId,
          amount: 100.0,
          upiTransactionId: fakeRef,
        });

      const fakeTxnId = fakeSubmit.body.data.id;

      const res = await request(app)
        .post(`/api/v1/payments/${fakeTxnId}/verify`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          decision: 'REJECTED',
          rejectionReason: 'Bank statement shows no credit for this transaction ID.',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('REJECTED');
      expect(res.body.data.verification.status).toBe('REJECTED');
      expect(res.body.data.verification.rejectionReason).toContain('Bank statement shows no credit');
    });

    it('should allow admin to approve a valid UPI payment, auto-confirm order, and update balances', async () => {
      const res = await request(app)
        .post(`/api/v1/payments/${testUpiTxnId}/verify`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          decision: 'APPROVED',
          notes: 'Credit verified in ICICI current account',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('VERIFIED');
      expect(res.body.data.receiptNumber).toMatch(/^REC-UPI-/);
      expect(res.body.data.verification.status).toBe('APPROVED');

      // Check that order financial balances are updated and status auto-advanced to CONFIRMED
      const order = await prisma.order.findUnique({ where: { id: testOrderId } });
      expect(Number(order!.verifiedAmountPaid)).toBe(500.0);
      expect(Number(order!.remainingBalance)).toBe(1000.0);
      expect(order!.status).toBe(OrderStatus.CONFIRMED);
    });

    it('should reject re-verifying an already approved payment', async () => {
      const res = await request(app)
        .post(`/api/v1/payments/${testUpiTxnId}/verify`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          decision: 'APPROVED',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('already finalized');
    });
  });

  describe('4. Counter Cash Payment Recording (Admin Only)', () => {
    it('should reject customer from recording cash payments', async () => {
      const res = await request(app)
        .post('/api/v1/payments/cash')
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          orderId: testOrderId,
          amount: 300,
        });

      expect(res.status).toBe(403);
    });

    it('should allow admin to record counter cash payment with immediate verification', async () => {
      const res = await request(app)
        .post('/api/v1/payments/cash')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: testOrderId,
          amount: 300.0,
          notes: 'Received cash at boutique counter',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.paymentMethod).toBe('CASH');
      expect(res.body.data.status).toBe('VERIFIED');
      expect(res.body.data.receiptNumber).toMatch(/^REC-CSH-/);

      // Verify order financials: 500 (UPI) + 300 (Cash) = 800 paid, 700 remaining
      const order = await prisma.order.findUnique({ where: { id: testOrderId } });
      expect(Number(order!.verifiedAmountPaid)).toBe(800.0);
      expect(Number(order!.remainingBalance)).toBe(700.0);
    });

    it('should reject cash payment that exceeds the remaining balance', async () => {
      const res = await request(app)
        .post('/api/v1/payments/cash')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: testOrderId,
          amount: 9999.0,
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('exceeds the remaining order balance');
    });
  });

  describe('5. Payment Adjustments & Refunds (Immutable Corrections)', () => {
    it('should allow admin to record a partial refund and recalculate order balance', async () => {
      const res = await request(app)
        .post('/api/v1/payments/adjustments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: testOrderId,
          type: 'REFUND',
          amount: 100.0,
          reason: 'Customer returned accessory lining material',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.type).toBe('REFUND');
      expect(res.body.data.status).toBe('VERIFIED');

      // Previously 800 paid - 100 refund = 700 paid, 800 remaining
      const order = await prisma.order.findUnique({ where: { id: testOrderId } });
      expect(Number(order!.verifiedAmountPaid)).toBe(700.0);
      expect(Number(order!.remainingBalance)).toBe(800.0);
    });

    it('should reject refund exceeding total verified paid amount', async () => {
      const res = await request(app)
        .post('/api/v1/payments/adjustments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: testOrderId,
          type: 'REFUND',
          amount: 10000.0,
          reason: 'Excess refund test',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('cannot exceed total verified amount paid');
    });
  });

  describe('6. Payment Queries & Order Summary', () => {
    it('should return accurate order payment summary including breakdown and remaining balance', async () => {
      const res = await request(app)
        .get(`/api/v1/payments/orders/${testOrderId}/summary`)
        .set('Authorization', `Bearer ${customer1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Number(res.body.data.totalAmount)).toBe(1500.0);
      expect(Number(res.body.data.verifiedAmountPaid)).toBe(700.0);
      expect(Number(res.body.data.remainingBalance)).toBe(800.0);
      expect(res.body.data.isFullyPaid).toBe(false);
      expect(Array.isArray(res.body.data.transactions)).toBe(true);
    });

    it('should allow customer to view their submitted payments via /my-payments', async () => {
      const res = await request(app)
        .get('/api/v1/payments/my-payments')
        .set('Authorization', `Bearer ${customer1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    });

    it('should allow admin to list all payments with search and filtering', async () => {
      const res = await request(app)
        .get('/api/v1/payments?status=VERIFIED')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.pagination).toBeDefined();
    });
  });
});
