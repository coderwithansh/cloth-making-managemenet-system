import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';
import { Role } from '@prisma/client';
import { requireAuth, requireAdmin } from '../src/middleware/auth';
import { Request, Response } from 'express';

const app = createApp();

describe('Phase 2: Authentication & Access Control', () => {
  const testCustomerEmail = `customer_${Date.now()}@example.com`;
  const testCustomerPassword = 'Password123!';
  let customerToken = '';
  let adminToken = '';

  beforeAll(async () => {
    // Ensure clean state for test email
    await prisma.user.deleteMany({
      where: { email: { in: [testCustomerEmail, 'hacker@example.com'] } },
    });
  });

  describe('1. Customer Registration', () => {
    it('should successfully register a customer and issue JWT', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          email: testCustomerEmail,
          password: testCustomerPassword,
          firstName: 'Priya',
          lastName: 'Sharma',
          phone: '9876543211',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe(testCustomerEmail.toLowerCase());
      expect(res.body.data.user.role).toBe('CUSTOMER');
      expect(res.body.data.token).toBeDefined();

      customerToken = res.body.data.token;
    });

    it('should reject registration when email is already registered (409 Conflict)', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          email: testCustomerEmail,
          password: testCustomerPassword,
          firstName: 'Another',
          lastName: 'Sharma',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('already exists');
    });

    it('should reject registration with weak password (< 8 chars or missing complexity)', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          email: `weak_${Date.now()}@example.com`,
          password: 'weak',
          firstName: 'Test',
          lastName: 'User',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors).toBeDefined();
    });

    it('should strictly reject any attempt to pass role in registration payload', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          email: 'hacker@example.com',
          password: 'HackerPassword123!',
          firstName: 'Fake',
          lastName: 'Admin',
          role: 'ADMIN',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('2. Single-Admin Invariant Enforcement', () => {
    it('should prevent inserting a second administrator at the PostgreSQL constraint level', async () => {
      let threwError = false;
      try {
        await prisma.user.create({
          data: {
            email: `fake_admin_${Date.now()}@test.com`,
            passwordHash: 'dummyhash',
            role: Role.ADMIN,
            adminSlot: 1, // Will violate @@unique([adminSlot]) constraint
            firstName: 'Imposter',
            lastName: 'Admin',
          },
        });
      } catch (err: unknown) {
        threwError = true;
        expect(String(err)).toContain('Unique constraint failed on the fields: (`adminSlot`)');
      }

      expect(threwError).toBe(true);
    });
  });

  describe('3. Login Authentication', () => {
    it('should successfully log in customer with valid credentials', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: testCustomerEmail,
          password: testCustomerPassword,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe(testCustomerEmail.toLowerCase());
      expect(res.body.data.user.role).toBe('CUSTOMER');
      expect(res.body.data.token).toBeDefined();
    });

    it('should successfully log in shop administrator with seeded credentials', async () => {
      const adminEmail = process.env.INITIAL_ADMIN_EMAIL || 'admin@tailorshop.com';
      const adminPassword = process.env.INITIAL_ADMIN_PASSWORD || 'AdminSecurePass@2026!';

      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: adminEmail,
          password: adminPassword,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('ADMIN');
      expect(res.body.data.token).toBeDefined();

      adminToken = res.body.data.token;

      // Verify audit log entry was created
      const auditLog = await prisma.auditLog.findFirst({
        where: { action: 'ADMIN_LOGIN_SUCCESS', actorEmail: adminEmail },
        orderBy: { createdAt: 'desc' },
      });
      expect(auditLog).toBeDefined();
      expect(auditLog?.action).toBe('ADMIN_LOGIN_SUCCESS');
    });

    it('should reject login with wrong password (401 Unauthorized)', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: testCustomerEmail,
          password: 'WrongPassword999!',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Invalid email or password');
    });

    it('should reject login for non-existent email (401 Unauthorized)', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'AnyPassword123!',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Invalid email or password');
    });
  });

  describe('4. Protected Routes & Role-Based Authorization', () => {
    it('should reject access to /api/v1/auth/me without authorization header (401)', async () => {
      const res = await request(app).get('/api/v1/auth/me');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should reject access with malformed token (401)', async () => {
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', 'Bearer invalid.token.payload');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should allow customer to access their profile via /api/v1/auth/me', async () => {
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe(testCustomerEmail.toLowerCase());
      expect(res.body.data.user.firstName).toBe('Priya');
    });

    it('should allow customer to update their profile', async () => {
      const res = await request(app)
        .patch('/api/v1/auth/profile')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          firstName: 'Priyanka',
          phone: '9876543299',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.firstName).toBe('Priyanka');
      expect(res.body.data.user.phone).toBe('9876543299');
    });

    it('should deny customer access to admin-only route (403 Forbidden)', async () => {
      const res = await request(app)
        .get('/api/v1/auth/admin-check')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Administrator privileges required');
    });

    it('should allow admin access to admin-only route (200 OK)', async () => {
      const res = await request(app)
        .get('/api/v1/auth/admin-check')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toContain('Welcome Admin');
    });
  });

  describe('5. Password Change Workflow', () => {
    it('should reject password change when current password is wrong', async () => {
      const res = await request(app)
        .post('/api/v1/auth/change-password')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          currentPassword: 'WrongOldPassword123!',
          newPassword: 'BrandNewPassword123!',
          confirmPassword: 'BrandNewPassword123!',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Current password is incorrect');
    });

    it('should reject password change when confirmPassword does not match', async () => {
      const res = await request(app)
        .post('/api/v1/auth/change-password')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          currentPassword: testCustomerPassword,
          newPassword: 'BrandNewPassword123!',
          confirmPassword: 'MismatchPassword123!',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors).toBeDefined();
    });

    it('should successfully change password with valid current and new password', async () => {
      const newPassword = 'UpdatedPassword123!';
      const res = await request(app)
        .post('/api/v1/auth/change-password')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          currentPassword: testCustomerPassword,
          newPassword: newPassword,
          confirmPassword: newPassword,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toContain('successfully changed');

      // Verify old password no longer works
      const oldLoginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: testCustomerEmail,
          password: testCustomerPassword,
        });
      expect(oldLoginRes.status).toBe(401);

      // Verify new password works
      const newLoginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: testCustomerEmail,
          password: newPassword,
        });
      expect(newLoginRes.status).toBe(200);
      expect(newLoginRes.body.data.token).toBeDefined();
    });
  });

  describe('6. Logout', () => {
    it('should return 200 on logout', async () => {
      const res = await request(app).post('/api/v1/auth/logout');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toContain('Logged out');
    });
  });
});
